// Keep at most one request in flight. Sample the latest controls when a
// request starts so a slow network never queues a backlog of steering.
export function raceRelay(
  endpoint: string,
  bearer: string,
  race: string,
  sample: () => unknown,
  receive: (frames: ([number, unknown] | null)[]) => void,
) {
  const url = endpoint.replace(/\/lobby(?=\?|$)/, "/relay");
  let active: AbortController | undefined;
  let next = 0;
  let disposed = false;
  return {
    async tick(interval: number) {
      if (disposed || active || performance.now() < next) return;
      const request = (active = new AbortController());
      const start = performance.now();
      next = start + interval;
      const timeout = setTimeout(() => request.abort(), 1500);
      try {
        const response = await fetch(url, {
          method: "POST",
          signal: request.signal,
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + bearer },
          body: JSON.stringify({ race, data: sample() }),
        });
        if (!response.ok) throw Error();
        const result = await response.json();
        if (!disposed && performance.now() - start < 900 && Array.isArray(result)) receive(result);
      } catch {
        next = performance.now() + 500;
      } finally {
        clearTimeout(timeout);
        active = undefined;
      }
    },
    dispose() {
      disposed = true;
      active?.abort();
    },
  };
}
