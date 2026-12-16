import { bearerToken, handlePairing, json, noContent, requireId, rooms } from "@/lib/pairing/http";

type Context = { params: Promise<{ roomId: string; playerId: string }> };

export function GET(request: Request, { params }: Context) {
  return handlePairing(async () => {
    const { roomId, playerId } = await params;
    const token = bearerToken(request);
    return json({ player: await rooms().reconnect(requireId(roomId), requireId(playerId), token) });
  });
}

export function DELETE(request: Request, { params }: Context) {
  return handlePairing(async () => {
    const { roomId, playerId } = await params;
    const token = bearerToken(request);
    await rooms().leave(requireId(roomId), requireId(playerId), token);
    return noContent();
  });
}
