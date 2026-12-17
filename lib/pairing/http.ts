import { networkInterfaces } from "node:os";
import { PairingError } from "./errors";
import { COLORS, DEFAULT_CAPACITY, PairingRooms, type Color } from "./rooms";
import { getRoomStore } from "./storage";

const responseHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const idPattern = /^[A-Za-z0-9_-]{22}$/;
const maxBodyBytes = 4_096;

export function json(data: unknown, status = 200) {
  const headers = new Headers(responseHeaders);
  if (status === 401) headers.set("WWW-Authenticate", 'Bearer realm="arcade-pairing"');
  return Response.json(data, { status, headers });
}

export function noContent() {
  return new Response(null, { status: 204, headers: responseHeaders });
}

export async function handlePairing(run: () => Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof PairingError) {
      return json({ error: { code: error.code, message: error.message } }, error.status);
    }
    // Errors from parsing, QR generation or providers can contain request data.
    console.error("Unexpected pairing API error");
    return json({ error: { code: "internal_error", message: "Pairing failed. Try again." } }, 500);
  }
}

export function rooms() {
  return new PairingRooms(getRoomStore());
}

export function requireId(id: string) {
  if (!idPattern.test(id)) throw new PairingError(404, "not_found", "This pairing resource could not be found.");
  return id;
}

export function bearerToken(request: Request) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(request.headers.get("authorization") ?? "");
  if (!match) throw new PairingError(401, "credential_required", "A Bearer credential is required.");
  return match[1];
}

export function pairingOrigin(request: Request) {
  const origin = new URL(process.env.ARCADE_PAIRING_ORIGIN || request.url);
  if (!["http:", "https:"].includes(origin.protocol) || origin.username || origin.password) {
    throw new Error("Invalid pairing origin");
  }
  // Next dev may report its bind address instead of the address used by the laptop.
  // Only advertise a local interface, never an arbitrary Host header.
  if (process.env.NODE_ENV === "development" && !process.env.ARCADE_PAIRING_ORIGIN) {
    const address = request.headers.get("host")?.split(":")[0];
    const local = Object.values(networkInterfaces()).flatMap(entries =>
      (entries ?? []).filter(entry => entry.family === "IPv4" && !entry.internal).map(entry => entry.address)
    );
    if (address && local.includes(address)) origin.hostname = address;
    else if (["0.0.0.0","localhost","127.0.0.1","[::]","[::1]"].includes(origin.hostname)) {
      const lan = local.filter(ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip));
      origin.hostname = lan.length === 1 ? lan[0] : "localhost";
    }
  }
  return origin.origin;
}

class InvalidJson extends PairingError {
  constructor() {
    super(400, "invalid_json", "Send a valid JSON object.");
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new PairingError(415, "unsupported_media_type", "Send an application/json request body.");
  }

  const tooLarge = new PairingError(413, "body_too_large", "The JSON body must be at most 4096 bytes.");
  if (Number(request.headers.get("content-length")) > maxBodyBytes) throw tooLarge;
  const reader = request.body?.getReader();
  if (!reader) throw new InvalidJson();

  const buffer = new Uint8Array(maxBodyBytes);
  let bytesRead = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (bytesRead + value.byteLength > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        throw tooLarge;
      }
      buffer.set(value, bytesRead);
      bytesRead += value.byteLength;
    }

    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, bytesRead));
    const value: unknown = JSON.parse(text);
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch (error) {
    if (error === tooLarge) throw tooLarge;
  } finally {
    reader.releaseLock();
  }
  throw new InvalidJson();
}

export function roomCapacity({ capacity = DEFAULT_CAPACITY }: Record<string, unknown>) {
  if (typeof capacity !== "number" || !Number.isInteger(capacity) || capacity < 1 || capacity > COLORS.length) {
    throw new PairingError(400, "invalid_capacity", `Capacity must be an integer from 1 to ${COLORS.length}.`);
  }
  return capacity;
}

export function joinDetails({ inviteToken, name, color }: Record<string, unknown>) {
  if (typeof inviteToken !== "string" || !tokenPattern.test(inviteToken)) {
    throw new PairingError(400, "invalid_invite", "A valid invite token is required.");
  }

  const cleanName = typeof name === "string" ? name.trim().normalize("NFC") : "";
  if (!cleanName || [...cleanName].length > 24 || /[\p{Cc}\p{Cs}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(cleanName)) {
    throw new PairingError(400, "invalid_name", "Enter a name of 1 to 24 characters on one line.");
  }
  if (color !== undefined && !COLORS.some((choice) => choice === color)) {
    throw new PairingError(400, "invalid_color", "Choose a color from the pairing palette.");
  }
  return { inviteToken, name: cleanName, color: color as Color | undefined };
}
