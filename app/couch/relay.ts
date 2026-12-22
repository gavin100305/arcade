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
  const realtime = typeof window !== "undefined" && (window.WebSocket || window.location?.protocol === "https:")
    ? socketRelay(url, bearer, race, receive, required, retire)
    : undefined;
  const active = new Set<AbortController>();
  let latest = -Infinity;
  const delivered: number[] = [];
  function deliver(result: Frames, start: number) {
    // A faster Worker response for one seat must not suppress a slower
    // legacy response for another. Only advance seats with real packets.
    const packets = result.map((packet, i) => {
      if (!packet || realtime?.fresh(i) || start <= (delivered[i] ?? -Infinity)) return null;
      delivered[i] = start;
      return packet;
    });
    if (start === latest || packets.some(Boolean)) receive(packets);
  }
  let retired = -Infinity;
  let probedLast = false;
  let edgeRetry = 0, edgeMisses = 0, lastProbe = -Infinity;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let last = -Infinity;
  let retryAt = 0, failures = 0;
  let latency: number | undefined;
  let dirty = false;
  let disposed = false;
  function dispose() {
    disposed = true;
    realtime?.dispose();
    clearTimeout(pending);
    active.forEach(request => request.abort());
  }
  function retire() {
    if (disposed) return;
    dispose();
    window.dispatchEvent(new Event("arcade:match-retired"));
  }
  // Limit sustained traffic on the fallback. Healthy peer connections do
  // not poll the relay. A fresh press can use the free slot immediately.
  const interval = () => active.size ? 100 : 50;
  // Allow an action and its release to cut ahead of the polling clock.
  // Refill slowly so a continuous tilt stream cannot spend a burst per tick.
  let credits = 2, creditedAt = 0;
  function spacing(now: number) {
    credits = Math.min(2, credits + (now - creditedAt) / 500);
    creditedAt = now;
    if (!priority || credits < 1 || now < edgeRetry || !realtime?.exchange()) return interval();
    return 16;
  }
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
  function changed(urgent = true) {
    if (disposed) return;
    if (sendSocket(urgent)) return;
    queue(urgent);
  }
  let priority = false;
  function queue(urgent = false) {
    if (disposed) return;
    dirty = true;
    if (urgent && !priority) {
      priority = true;
      clearTimeout(pending);
      pending = undefined;
    }
    if (active.size >= 2 || pending !== undefined) return;
    const now = performance.now();
    const delay = Math.max(last + spacing(now), retryAt) - now;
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
    if (disposed || active.size >= 2 || start < retryAt || start - last < Math.max(period, spacing(start))) return;
    if (start - last < interval()) credits--;
    clearTimeout(pending);
    pending = undefined;
    dirty = priority = false;
    last = start;
    const request = new AbortController();
    active.add(request);
    // Only compare order values from the same sender. The server uses
    // its own clock, never a client's clock, for expiry and liveness.
    const order = Math.floor(performance.timeOrigin + start);
    const timeout = setTimeout(() => request.abort(), 950);
    try {
      const data = httpSample();
      const edge = start >= edgeRetry && realtime?.exchange();
      // Keep probing the original route for peers unable to reach the Worker.
      // Share the existing two-request budget across both routes.
      const legacy = async () => {
        const response = await fetch(url, {
          method: "POST",
          signal: request.signal,
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + bearer },
          body: JSON.stringify({ race, data, order }),
        });
        if (response.headers.get("X-Arcade-Match") === "retired") retire();
        return response;
      };
      const recover = validFrame(data) && data[4];
      probedLast = !!edge && !recover && !probedLast && edgeMisses >= 3 && start - lastProbe >= 200;
      if (probedLast) lastProbe = start;
      // The kart reset is a single frame. During path discovery mirror that
      // frame with the same order ID. The simulation enforces a 2 s cooldown.
      const mirror = edge && recover ? legacy().catch(() => null) : null;
      if (edge && !probedLast && realtime) {
        try {
          const response = await fetch(edge.url, {
            method: "POST",
            signal: request.signal,
            credentials: "omit",
            redirect: "error",
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + edge.ticket },
            body: JSON.stringify({ data, order }),
          });
          if (!response.ok) throw Error();
          const result: Frames = await response.json();
          if (!Array.isArray(result)) throw Error();
          if (disposed || start <= retired || performance.now() - start >= 900) return;
          if (start <= latest) return deliver(result, start);
          const complete = required().every(i => result[i] || realtime.fresh(i));
          edgeMisses = complete ? 0 : edgeMisses + 1;
          latest = start;
          retryAt = failures = 0;
          latency = performance.now() - start;
          deliver(result, start);
          return;
        } catch {
          edgeRetry = performance.now() + 15000;
          if (disposed || request.signal.aborted || start <= latest) return;
        }
      }
      const response = mirror ? await mirror : await legacy();
      if (disposed) return;
      if (!response) throw Error();
      // A rematch can retire this ID before the lobby update arrives. Give
      // the lobby time to replace this relay, without delaying the new ID.
      if (response.status === 403) {
        const error = await response.json();
        if (error?.error?.code === "invalid_relay") {
          if (!disposed && start > latest) {
            latest = start;
            retired = start;
            latency = undefined;
            retryAt = performance.now() + 2500;
          }
          return;
        }
      }
      if (!response.ok) throw Error();
      const result = await response.json();
      if (disposed || start <= retired || performance.now() - start >= 900 || !Array.isArray(result)) return;
      if (start <= latest) return deliver(result, start);
      latest = start;
      retryAt = failures = 0;
      latency = performance.now() - start;
      deliver(result, start);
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
    dispose,
  };
}
