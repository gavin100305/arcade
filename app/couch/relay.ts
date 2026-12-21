// Keep one request in flight. During a turn, coalesce sensor changes into
// one pending send that samples the newest position when the link is free.
export function raceRelay(
  endpoint: string,
  bearer: string,
  race: string,
  sample: () => unknown,
  receive: (frames: ([number, unknown] | null)[]) => void,
) {
  const url = endpoint.replace(/\/lobby(?=\?|$)/, "/relay");
  let active: AbortController | undefined;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let last = -Infinity;
  let retryAt = 0, failures = 0;
  let latency: number | undefined;
  let dirty = false;
  let disposed = false;
  const minInterval = 50;
  function changed() {
    if (disposed) return;
    dirty = true;
    if (active || pending !== undefined) return;
    const delay = Math.max(last + minInterval, retryAt) - performance.now();
    if (delay <= 0) void tick(0);
    else pending = setTimeout(() => {
      pending = undefined;
      changed();
    }, Math.ceil(delay));
  }
  async function tick(interval: number) {
    const start = performance.now();
    if (disposed || active || start < retryAt || start - last < interval) return;
    clearTimeout(pending);
    pending = undefined;
    dirty = false;
    last = start;
    const request = (active = new AbortController());
    const timeout = setTimeout(() => request.abort(), 950);
    try {
      const response = await fetch(url, {
        method: "POST",
        signal: request.signal,
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + bearer },
        body: JSON.stringify({ race, data: sample() }),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      failures = 0;
      latency = performance.now() - start;
      if (!disposed && performance.now() - start < 900 && Array.isArray(result)) receive(result);
    } catch {
      latency = undefined;
      retryAt = performance.now() + Math.min(1200, 80 * 2 ** failures++);
    } finally {
      clearTimeout(timeout);
      active = undefined;
      if (dirty) changed();
    }
  }
  return {
    timing: () => performance.now()-last < 1800 && latency !== undefined ? "Server · "+Math.round(latency)+" ms" : "Waiting",
    tick,
    changed,
    dispose() {
      disposed = true;
      clearTimeout(pending);
      active?.abort();
    },
  };
}
