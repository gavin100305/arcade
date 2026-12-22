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

// Tickets are short-lived, signed per role and sent only in headers.
// No cookies or lobby credentials are used on this cross-origin endpoint.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "3600",
  "Cache-Control": "no-store",
};
const reject = status => new Response(null, { status, headers: cors });

const worker = {
  async fetch(request, env) {
    const exchange = new URL(request.url).pathname === "/exchange";
    if (exchange && request.method === "OPTIONS") return reject(204);
    if (exchange && request.method !== "POST") return reject(405);
    if (!exchange && request.headers.get("Upgrade")?.toLowerCase() !== "websocket")
      return new Response("WebSocket required", { status: 426 });
    const header = exchange
      ? request.headers.get("Authorization")?.replace(/^Bearer /, protocol + ",")
      : request.headers.get("Sec-WebSocket-Protocol");
    const grant = await verify(header, env.ARCADE_RELAY_SECRET).catch(() => null);
    if (!grant) return reject(401);
    const match = env.MATCHES.get(env.MATCHES.idFromName(grant.race));
    if (exchange) {
      const size = Number(request.headers.get("Content-Length"));
      if (!size || size > 16384) return reject(413);
      const body = await request.text();
      if (body.length > 8300) return reject(413);
      return match.fetch("https://match.internal/exchange", {
        method: "POST", headers: { "X-Grant": JSON.stringify(grant) }, body,
      });
    }
    // Replace all client headers. Only the verified claims reach the object.
    return match.fetch("https://match.internal/", {
      headers: { Upgrade: "websocket", "X-Grant": JSON.stringify(grant) },
    });
  },
};

export default worker;

export class ArcadeMatch extends DurableObject {
  // One current frame per authenticated role. No persistent storage or polling
  // jobs. An idle object may discard the cache and refill on the next frame.
  frames = new Map();
  rates = new Map();

  async exchange(request, grant) {
    const {role, screens, expires} = grant;
    const body = await request.json().catch(() => null);
    const now = Date.now();
    if (now >= expires) return reject(401);
    const rate = this.rates.get(role);
    if (!rate || now - rate.start >= 1000) this.rates.set(role, { start: now, count: 1 });
    else if (++rate.count > 30) return reject(429);
    const {order, data} = body ?? {};
    if (!Number.isSafeInteger(order) || order <= 0 ||
        !validRelayData(role === "pads" ? "" : role, data) ||
        (role === "pads" && data.length !== screens.length)) return reject(400);
    const read = key => {
      const frame = this.frames.get(key);
      return frame && now - frame.at < 900 && frame.expires > now ? frame : null;
    };
    const prev = read(role);
    // An older overlapping poll must not undo a release or supersede a
    // socket that has already taken over the same stream.
    const activeSocket = prev?.order === 0 && now - prev.at < 400 &&
      this.ctx.getWebSockets(role).some(peer => peer.readyState === WebSocket.OPEN);
    if (!activeSocket && (!prev || order > prev.order)) this.publish(grant, data, now, order);
    const packet = (key, index) => {
      const f = read(key);
      return f ? [f.at, index === undefined ? f.data : f.data[index]] : null;
    };
    const result = role === "pads" ? screens.map((_, i) => packet("p" + i))
      : role === "@1" ? screens.map(n => n === 1 ? null : packet("@" + n))
      : role.startsWith("@") ? [packet("@1")] : [packet("pads", Number(role.slice(1)))];
    return Response.json(result, { headers: cors });
  }

  fetch(request) {
    const grant = JSON.parse(request.headers.get("X-Grant"));
    if (request.method === "POST") return this.exchange(request, grant);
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
    if (role === "pads" && data.length !== screens.length) return socket.close(1008, "Wrong roster");
    this.publish(grant, data, now, 0);
  }

  publish({role, screens, expires}, data, now, order) {
    this.frames.set(role, {at: now, expires, order, data});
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
