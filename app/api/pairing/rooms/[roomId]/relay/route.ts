import { bearerToken, handlePairing, json, readJson, requireId } from "@/lib/pairing/http";
import { relay } from "@/lib/pairing/relay";
import { getRoomStore } from "@/lib/pairing/storage";

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    const room = requireId((await params).roomId);
    const query = new URL(request.url).searchParams;
    const player = query.get("player");
    const screen = query.get("screen");
    const { race, data, order } = await readJson(request);
    return json(
      await relay(
        getRoomStore(),
        room,
        requireId(typeof race === "string" ? race : ""),
        player !== null
          ? requireId(player)
          : screen === null
            ? ""
            : /^[1-8]$/.test(screen)
              ? "@" + screen
              : requireId(""),
        bearerToken(request),
        data,
        Date.now(),
        order,
      ),
    );
  });
}
