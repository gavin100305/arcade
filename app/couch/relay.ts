import { validFrame } from "./steering";
import { socketRelay, type Frames } from "./socket-relay";

// Coalesce input while a request is in flight. On long routes, overlap at
// most one more exchange so a single slow response cannot stall the game.
export function raceRelay(
  endpoint: string,
  bearer: string,
  race: string,
  sample: () => unknown,
  receive: (frames: Frames) => void,
  required: () => number[] = () => [0],
) {
  const url = endpoint.replace(/\/lobby(?=\?|$)/, "/relay");
  const realtime = typeof window !== "undefined" && window.WebSocket
    ? socketRelay(url, bearer, race, receive, required)
    : undefined;
  const active = new Set<AbortController>();
  let latest = -Infinity;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let last = -Infinity;
  let retryAt = 0, failures = 0;
  let latency: number | undefined;
  let dirty = false;
  let disposed = false;
  // Limit sustained traffic on the fallback. Healthy peer connections do
  // not poll the relay. A fresh press can use the free slot immediately.
  const interval = () => active.size ? 100 : 50;
  // Recover is a one-shot edge consumed by sample(). Keep it for the
  // HTTP exchange too while both transports are warming up.
  let recovery = false;
  function sendSocket(urgent: boolean) {
    if (!realtime) return false;
    const served = realtime.send(() => {
      const data = sample();
      if (validFrame(data) && data[4]) recovery = true;
      return data;
    }, urgent);
    if (served) recovery = false;
    return served;
  }
  function httpSample() {
    const data = sample();
    if (!recovery || !validFrame(data)) return data;
    recovery = false;
    const frame = [...data];
    frame[4] = true;
    return frame;
  }
  function changed() {
    if (disposed) return;
    if (sendSocket(true)) return;
    queue();
  }
  function queue() {
    if (disposed) return;
    dirty = true;
    if (active.size >= 2 || pending !== undefined) return;
    const delay = Math.max(last + interval(), retryAt) - performance.now();
    if (delay <= 0) void exchange(0);
    else pending = setTimeout(() => {
      pending = undefined;
      queue();
    }, Math.ceil(delay));
  }
  async function tick(period: number) {
    if (disposed || sendSocket(false)) return;
    await exchange(period);
  }
  async function exchange(period: number) {
    const start = performance.now();
    if (disposed || active.size >= 2 || start < retryAt || start - last < Math.max(period, interval())) return;
    clearTimeout(pending);
    pending = undefined;
    dirty = false;
    last = start;
    const request = new AbortController();
    active.add(request);
    // Only compare order values from the same sender. The server uses
    // its own clock, never a client's clock, for expiry and liveness.
    const order = Math.floor(performance.timeOrigin + start);
    const timeout = setTimeout(() => request.abort(), 950);
    try {
      const response = await fetch(url, {
        method: "POST",
        signal: request.signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + bearer },
        body: JSON.stringify({ race, data: httpSample(), order }),
      });
      // A rematch can retire this ID before the lobby update arrives. Give
      // the lobby time to replace this relay, without delaying the new ID.
      if (response.status === 403) {
        const error = await response.json();
        if (error?.error?.code === "invalid_relay") {
          if (!disposed && start > latest) {
            latest = start;
            latency = undefined;
            retryAt = performance.now() + 2500;
          }
          return;
        }
      }
      if (!response.ok) throw Error();
      const result = await response.json();
      if (disposed || start <= latest || performance.now() - start >= 900 || !Array.isArray(result)) return;
      latest = start;
      retryAt = failures = 0;
      latency = performance.now() - start;
      receive(realtime ? result.map((packet, i) => realtime.fresh(i) ? null : packet) : result);
    } catch {
      if (disposed || start <= latest) return;
      latency = undefined;
      retryAt = Math.max(retryAt, performance.now() + Math.min(1200, 80 * 2 ** failures++));
    } finally {
      clearTimeout(timeout);
      active.delete(request);
      if (dirty) {
        clearTimeout(pending);
        pending = undefined;
        queue();
      }
    }
  }
  return {
    timing: () => realtime?.live() ? "Live relay" : performance.now()-last < 1800 && latency !== undefined ? "Server · "+Math.round(latency)+" ms" : "Waiting",
    tick,
    changed,
    dispose() {
      disposed = true;
      realtime?.dispose();
      clearTimeout(pending);
      active.forEach(request => request.abort());
    },
  };
}
