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
    if (action === "socket") return json(await socketTicket(rooms(), room, match, sender, token));
    return json(await relay(getRoomStore(), room, match, sender, token, data, Date.now(), order));
  });
}
