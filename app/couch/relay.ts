// Coalesce input while a request is in flight. On long routes, overlap at
// most one more exchange so a single slow response cannot stall the game.
export function raceRelay(
  endpoint: string,
  bearer: string,
  race: string,
  sample: () => unknown,
  receive: (frames: ([number, unknown] | null)[]) => void,
) {
  const url = endpoint.replace(/\/lobby(?=\?|$)/, "/relay");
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
  function changed() {
    if (disposed) return;
    dirty = true;
    if (active.size >= 2 || pending !== undefined) return;
    const delay = Math.max(last + interval(), retryAt) - performance.now();
    if (delay <= 0) void tick(0);
    else pending = setTimeout(() => {
      pending = undefined;
      changed();
    }, Math.ceil(delay));
  }
  async function tick(period: number) {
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
        body: JSON.stringify({ race, data: sample(), order }),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (disposed || start <= latest || performance.now() - start >= 900 || !Array.isArray(result)) return;
      latest = start;
      retryAt = failures = 0;
      latency = performance.now() - start;
      receive(result);
    } catch {
      if (disposed || start <= latest) return;
      latency = undefined;
      retryAt = performance.now() + Math.min(1200, 80 * 2 ** failures++);
    } finally {
      clearTimeout(timeout);
      active.delete(request);
      if (dirty) {
        clearTimeout(pending);
        pending = undefined;
        changed();
      }
    }
  }
  return {
    timing: () => performance.now()-last < 1800 && latency !== undefined ? "Server · "+Math.round(latency)+" ms" : "Waiting",
    tick,
    changed,
    dispose() {
      disposed = true;
      clearTimeout(pending);
      active.forEach(request => request.abort());
    },
  };
}
