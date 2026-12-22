export type Frames = ([number, unknown] | null)[];

// Open a socket only after WebRTC needs help. A socket is a viable
// replacement for HTTPS only while every required peer is sending data.
export function socketRelay(
  endpoint: string, bearer: string, race: string,
  receive: (frames: Frames) => void,
  required: () => number[],
  retire: () => void,
) {
  let edge: { url: string; ticket: string; until: number } | undefined;
  let socket: WebSocket | undefined;
  let request: AbortController | undefined;
  let nextAttempt = 0, expires = 0, renewal = 0, failures = 0;
  let lastSend = -Infinity, opened = 0, lastReceive = -Infinity;
  let clockOffset = Infinity;
  let trailing: ReturnType<typeof setTimeout> | undefined;
  let budget = 8, replenished = 0;
  let recent: number[] = [];
  let disposed = false;
  const fresh = (i: number) => performance.now() - (recent[i] ?? -Infinity) < 400;

  function retry() {
    nextAttempt = performance.now() + Math.min(30_000, 800 * 2 ** failures++);
  }

  function reset() {
    clearTimeout(trailing);
    trailing = undefined;
    const previous = socket;
    socket = undefined;
    previous?.close();
    recent = [];
    renewal = 0;
    clockOffset = Infinity;
    lastReceive = lastSend = -Infinity;
    retry();
  }

  async function authorize(pipe?: WebSocket) {
    const start = performance.now();
    if (request || disposed || start < nextAttempt) return;
    const current = request = new AbortController();
    const timeout = setTimeout(() => current.abort(), 4000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "socket", race }),
        signal: current.signal,
      });
      if (response.status === 204) {
        if (!disposed && response.headers.get("X-Arcade-Match") === "retired") retire();
        nextAttempt = Infinity;
        return;
      }
      if (!response.ok) throw Error();
      const { url, ticket, ttl } = await response.json();
      if (disposed || pipe !== socket) return;
      // Only the short-lived seat grant may leave the app origin. Keep it
      // available even if the browser or network refuses the socket upgrade.
      if (typeof url === "string" && (url.startsWith("wss://") || url.startsWith("ws://127.0.0.1:"))) {
        edge = { url: new URL("/exchange", url.replace(/^ws/, "http")).href, ticket, until: start + ttl };
      }
      if (pipe) {
        // Refresh the grant in place, keeping the input stream alive
        // while the pairing service rechecks the seat.
        renewal = start + ttl;
        pipe.send("renew:" + ticket);
        nextAttempt = performance.now() + 5000;
        return;
      }
      if (typeof WebSocket === "undefined") {
        nextAttempt = Math.max(start + 5000, start + ttl - 15000);
        return;
      }
      const channel = socket = new WebSocket(url, ["arcade.v1", ticket]);
      opened = performance.now();
      expires = start + ttl;
      channel.onclose = () => { if (socket === channel) reset(); };
      channel.onmessage = event => {
        if (socket !== channel || typeof event.data !== "string") return;
        if (event.data === "renewed" && renewal) {
          expires = renewal;
          renewal = 0;
          return;
        }
        if (document.hidden) return;
        try {
          const packets: Frames = JSON.parse(event.data);
          const now = performance.now();
          const packet = packets.find(Boolean);
          if (!packet) return;
          // Discard a backlog after a radio stall without assuming that
          // the device clock and the relay clock are synchronized.
          const offset = now - packet[0];
          clockOffset = Math.min(clockOffset, offset);
          if (offset - clockOffset > 350) return;
          packets.forEach((frame, i) => {
            if (frame) recent[i] = now;
          });
          lastReceive = now;
          failures = 0;
          receive(packets);
        } catch {
          reset();
        }
      };
    } catch {
      if (!disposed && socket === pipe) retry();
    } finally {
      clearTimeout(timeout);
      request = undefined;
    }
  }

  function send(sample: () => unknown, urgent: boolean) {
    const now = performance.now();
    if (disposed) return false;
    if (socket && now >= expires) reset();
    if (!socket) {
      if (edge && edge.until - now < 15000 && nextAttempt > now + 15000)
        nextAttempt = now + 1000;
      void authorize();
      return false;
    }
    if (socket.readyState !== WebSocket.OPEN) {
      if (now - opened > 4000) reset();
      return false;
    }
    if (socket.bufferedAmount > 8192) {
      reset();
      return false;
    }
    if (expires - now < 15_000 && !renewal) void authorize(socket);
    // Pass small press/release bursts immediately, then coalesce high
    // frequency touch/tilt events at 60 Hz, retaining the final position.
    budget = Math.min(8, budget + (now - replenished) * 0.06);
    replenished = now;
    if (urgent && budget < 1 && trailing === undefined) {
      trailing = setTimeout(() => {
        trailing = undefined;
        send(sample, true);
      }, Math.ceil((1 - budget) / 0.06));
    }
    if (budget >= 1 && now - lastSend >= (urgent ? 0 : 32)) {
      budget--;
      clearTimeout(trailing);
      trailing = undefined;
      try {
        socket.send(JSON.stringify(sample()));
        if (now - lastSend > 1000) opened = now;
        lastSend = now;
      } catch {
        reset();
        return false;
      }
    }
    const needed = required();
    if (needed.length && needed.every(fresh)) return true;
    if (now - Math.max(opened, lastReceive) > 2500) reset();
    return false;
  }

  return {
    send, fresh,
    exchange() {
      // An open socket already pushes to the Worker, including HTTP peers.
      // Poll the original service for any old clients still missing there.
      if ((socket && socket.readyState === WebSocket.OPEN) || !edge || performance.now() >= edge.until) return;
      return edge;
    },
    live: () => performance.now() - lastReceive < 400,
    dispose() {
      disposed = true;
      request?.abort();
      reset();
    },
  };
}
