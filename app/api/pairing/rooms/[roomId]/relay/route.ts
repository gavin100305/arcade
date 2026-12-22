import { PairingError } from "@/lib/pairing/errors";
import { socketTicket } from "@/lib/pairing/socket-ticket";
import { noContent, rooms, bearerToken, handlePairing, json, readJson, requireId } from "@/lib/pairing/http";
import { relay } from "@/lib/pairing/relay";
import { getRoomStore } from "@/lib/pairing/storage";

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    const room = requireId((await params).roomId);
    const query = new URL(request.url).searchParams;
    const player = query.get("player");
    const screen = query.get("screen");
    const { race, data, order, action } = await readJson(request);
    const match = requireId(typeof race === "string" ? race : "");
    const sender = player !== null ? requireId(player) : screen === null ? ""
      : /^[1-8]$/.test(screen) ? "@" + screen : requireId("");
    const token = bearerToken(request);
    if (action === "socket" && !process.env.ARCADE_RELAY_URL) return noContent();
    try {
      if (action === "socket") return json(await socketTicket(rooms(), room, match, sender, token));
      try {
        return json(await relay(getRoomStore(), room, match, sender, token, data, Date.now(), order));
      } catch (error) {
        // The atomic exchange deliberately gives no reason for a rejection.
        // Recheck the seat only on failure, before signaling a retired match.
        if (error instanceof PairingError && error.code === "invalid_relay")
          await rooms().relayGrant(room, match, sender, token);
        throw error;
      }
    } catch (error) {
      if (!(error instanceof PairingError) || error.code !== "retired_match") throw error;
      const response = noContent();
      response.headers.set("X-Arcade-Match", "retired");
      return response;
    }
  });
}
