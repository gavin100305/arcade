import { createHmac } from "node:crypto";
import { PairingError } from "./errors";
import type { PairingRooms } from "./rooms";

export async function socketTicket(
  rooms: PairingRooms, room: string, race: string, sender: string, token: string,
) {
  const url = process.env.ARCADE_RELAY_URL;
  const key = process.env.ARCADE_RELAY_SECRET;
  if (!key || key.length < 32 || !url || !URL.canParse(url) ||
      !(url.startsWith("wss://") || (process.env.NODE_ENV !== "production" && url.startsWith("ws://") && new URL(url).hostname === "127.0.0.1")))
    throw new PairingError(503, "relay_unavailable", "Use the HTTP relay.");
  const grant = await rooms.relayGrant(room, race, sender, token);
  const body = Buffer.from(JSON.stringify(grant)).toString("base64url");
  const signature = createHmac("sha256", key).update(body).digest("base64url");
  return { url, ticket: body + "." + signature, ttl: grant.expires - Date.now() };
}
