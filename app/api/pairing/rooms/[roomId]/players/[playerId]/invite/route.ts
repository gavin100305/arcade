import { bearerToken, handlePairing, json, pairingOrigin, requireId, rooms } from "@/lib/pairing/http";

type Context = { params: Promise<{ roomId: string; playerId: string }> };

export function POST(request: Request, { params }: Context) {
  return handlePairing(async () => {
    const { roomId, playerId } = await params;
    const invite = await rooms().renewSeatInvite(
      requireId(roomId), bearerToken(request), requireId(playerId), pairingOrigin(request),
    );
    return json({ invite });
  });
}
