import { bearerToken, handlePairing, json, readJson, requireId } from "@/lib/pairing/http";
import { relay } from "@/lib/pairing/relay";
import { getRoomStore } from "@/lib/pairing/storage";

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    const room = requireId((await params).roomId);
    const player = new URL(request.url).searchParams.get("player");
    const { race, data } = await readJson(request);
    return json(
      await relay(
        getRoomStore(),
        room,
        requireId(typeof race === "string" ? race : ""),
        player === null ? "" : requireId(player),
        bearerToken(request),
        data,
      ),
    );
  });
}
