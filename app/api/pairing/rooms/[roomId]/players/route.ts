import { bearerToken, handlePairing, joinDetails, json, readJson, requireId, rooms } from "@/lib/pairing/http";

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    const id = requireId((await params).roomId);
    const token = bearerToken(request);
    const { inviteToken, name, color } = joinDetails(await readJson(request));
    const { player, created } = await rooms().join(id, inviteToken, token, name, color);
    return json({ player }, created ? 201 : 200);
  });
}
