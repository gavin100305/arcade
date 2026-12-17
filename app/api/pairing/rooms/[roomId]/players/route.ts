import { identity } from "@/lib/pairing/lobby";
import { bearerToken, handlePairing, joinDetails, json, readJson, requireId, rooms } from "@/lib/pairing/http";

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    const id = requireId((await params).roomId);
    const token = bearerToken(request);
    const body = await readJson(request);
    const { inviteToken, name, color } = joinDetails(body);
    const { player, created } = await rooms().join(id, inviteToken, token, name, color, identity(body.profile));
    return json({ player }, created ? 201 : 200);
  });
}
