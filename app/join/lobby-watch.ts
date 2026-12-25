import type { Lobby } from "@/lib/pairing/lobby";

// A phone may be waiting on a Ready response even after the room has
// accepted it. Keep watching for the start independently of mutations.
export function watchLobby(
  endpoint: string,
  bearer: string,
  receive: (data: Lobby) => void,
  disconnected: () => void,
  reconnecting: () => void,
) {
  let active: AbortController | undefined;
  let timer: number;
  let closed = false;
  let failures = 0;
  let fastUntil = 0;
  let ready = false;
  let raceId: string | undefined;

  function schedule(delay: number) {
    clearTimeout(timer);
    if (!closed) timer = window.setTimeout(poll, delay);
  }

  async function poll() {
    if (closed) return;
    if (active) {
      failures++;
      reconnecting();
      active.abort();
    }
    const request = (active = new AbortController());
    // Schedule recovery outside fetch. A suspended browser may never
    // deliver the aborted request's rejection when it resumes.
    schedule(Math.min(8000, 2200 * 2 ** failures));
    try {
      const response = await fetch(endpoint + "&sync=" + Date.now(), {
        signal: request.signal,
        cache: "no-store",
        headers: { Authorization: "Bearer " + bearer },
      });
      if (closed || active !== request) return;
      if ([401, 404, 410].includes(response.status)) {
        clearTimeout(timer);
        disconnected();
        return;
      }
      if (!response.ok) throw Error();
      const data: Lobby = await response.json();
      if (closed || active !== request) return;
      active = undefined;
      failures = 0;
      const waiting =
        (data.game === "Penalties" || data.game === "Racing" || data.game === "Boxing" || data.game === "Dodgeball") && !data.race && data.players.length >= 2 && data.players.every((p) => p.ready);
      if ((waiting && !ready) || (data.race && data.race.id !== raceId)) fastUntil = Date.now() + 15000;
      ready = waiting;
      raceId = data.race?.id;
      receive(data);
      const fast = Date.now() < fastUntil && (waiting || (data.race && !data.race.answer));
      schedule(document.hidden ? 3500 : fast ? 350 : waiting ? 850 : 1500);
    } catch {
      if (closed || active !== request) return;
      active = undefined;
      failures++;
      reconnecting();
      schedule(Math.min(3000, 350 * failures));
    }
  }
  function refresh() {
    if (closed || document.hidden) return;
    active?.abort();
    active = undefined;
    schedule(0);
  }
  window.addEventListener("online", refresh);
  window.addEventListener("arcade:match-retired", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  void poll();
  return {
    refresh,
    dispose() {
      closed = true;
      clearTimeout(timer);
      active?.abort();
      window.removeEventListener("online", refresh);
      window.removeEventListener("arcade:match-retired", refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    },
  };
}
