import { DurableObject } from "cloudflare:workers";
import { validRelayData } from "../lib/pairing/relay-data";

const protocol = "arcade.v1";
const decode = value => atob(value.replaceAll("-", "+").replaceAll("_", "/"));

async function verify(header, secret) {
  if (!secret || secret.length < 32) return;
  const parts = /^arcade\.v1,\s*([\w-]{1,512})\.([\w-]{43})$/.exec(header);
  if (!parts) return;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const signature = Uint8Array.from(decode(parts[2]), c => c.charCodeAt(0));
  if (!await crypto.subtle.verify("HMAC", key, signature, encoder.encode(parts[1]))) return;
  const grant = JSON.parse(decode(parts[1]));
  if (grant.expires > Date.now()) return grant;
}

const worker = {
  async fetch(request, env) {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response("WebSocket required", { status: 426 });
    const grant = await verify(request.headers.get("Sec-WebSocket-Protocol"), env.ARCADE_RELAY_SECRET).catch(() => null);
    if (!grant) return new Response("Invalid or expired ticket", { status: 401 });
    const match = env.MATCHES.get(env.MATCHES.idFromName(grant.race));
    // Replace all client headers. Only the verified claims reach the object.
    return match.fetch("https://match.internal/", {
      headers: { Upgrade: "websocket", "X-Grant": JSON.stringify(grant) },
    });
  },
};

export default worker;

export class ArcadeMatch extends DurableObject {
  fetch(request) {
    const grant = JSON.parse(request.headers.get("X-Grant"));
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    for (const old of this.ctx.getWebSockets(grant.role)) old.close(4001, "Replaced");
    this.ctx.acceptWebSocket(server, [grant.role]);
    server.serializeAttachment(grant);
    return new Response(null, {
      status: 101, webSocket: client, headers: { "Sec-WebSocket-Protocol": protocol },
    });
  }

  webSocketClose(socket) {
    socket.close();
  }

  async webSocketMessage(socket, message) {
    const now = Date.now();
    const grant = socket.deserializeAttachment();
    const { role, screens, expires } = grant;
    if (now >= expires) return socket.close(4002, "Expired");
    if (typeof message !== "string" || message.length > 8192) return socket.close(1009, "Too large");
    if (grant.second !== Math.floor(now / 1000)) {
      grant.second = Math.floor(now / 1000);
      grant.count = 0;
    }
    if (++grant.count > 120) return socket.close(1008, "Too many frames");
    socket.serializeAttachment(grant);
    if (message.startsWith("renew:")) {
      const next = await verify(protocol + "," + message.slice(6), this.env.ARCADE_RELAY_SECRET).catch(() => null);
      if (!next || next.race !== grant.race || next.role !== role || next.expires <= expires)
        return socket.close(1008, "Invalid renewal");
      socket.serializeAttachment(next);
      socket.send("renewed");
      return;
    }
    let data;
    try {
      data = JSON.parse(message);
      if (!validRelayData(role === "pads" ? "" : role, data)) throw Error();
    } catch {
      return socket.close(1008, "Invalid frame");
    }
    // Format the same sparse seat array as the HTTPS fallback. A phone
    // sees only its own dashboard, a laptop only its host's game state.
    const send = (to, packets) => {
      for (const peer of this.ctx.getWebSockets(to)) {
        if (peer.readyState !== WebSocket.OPEN) continue;
        if (peer.deserializeAttachment().expires <= now) peer.close(4002, "Expired");
        else peer.send(JSON.stringify(packets));
      }
    };
    if (role === "pads") {
      if (data.length !== screens.length) return socket.close(1008, "Wrong roster");
      data.forEach((frame, i) => send("p" + i, [[now, frame]]));
    } else if (role === "@1") {
      for (const screen of new Set(screens)) if (screen !== 1) send("@" + screen, [[now, data]]);
    } else if (role.startsWith("@")) {
      send("@1", screens.map(screen => "@" + screen === role ? [now, data] : null));
    } else {
      send("pads", screens.map((_, i) => "p" + i === role ? [now, data] : null));
    }
  }
}
