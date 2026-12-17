import { identity } from "@/lib/pairing/lobby";
import { bearerToken, handlePairing, joinDetails, json, readJson, requireId, rooms } from "@/lib/pairing/http";

export function GET(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => json({
    seats: await rooms().pairingSeats(requireId((await params).roomId), bearerToken(request)),
  }));
}

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    const id = requireId((await params).roomId);
    const token = bearerToken(request);
    const body = await readJson(request);
    const { inviteToken, name, color } = joinDetails(body);
    const { player, created } = await rooms().join(id, inviteToken, token, name, color, identity(body.profile), typeof body.seatId === "string" ? requireId(body.seatId) : undefined);
    return json({ player }, created ? 201 : 200);
  });
}
