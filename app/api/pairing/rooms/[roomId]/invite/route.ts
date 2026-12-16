import { bearerToken, handlePairing, json, pairingOrigin, requireId, rooms } from "@/lib/pairing/http";

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    const id = requireId((await params).roomId);
    const token = bearerToken(request);
    return json({ invite: await rooms().renewInvite(id, token, pairingOrigin(request)) });
  });
}
