import { bearerToken, handlePairing, json, noContent, requireId, rooms } from "@/lib/pairing/http";

type Context = { params: Promise<{ roomId: string }> };

export function GET(request: Request, { params }: Context) {
  return handlePairing(async () => {
    const id = requireId((await params).roomId);
    const token = bearerToken(request);
    return json({ room: await rooms().roster(id, token) });
  });
}

export function DELETE(request: Request, { params }: Context) {
  return handlePairing(async () => {
    const id = requireId((await params).roomId);
    const token = bearerToken(request);
    await rooms().close(id, token);
    return noContent();
  });
}
