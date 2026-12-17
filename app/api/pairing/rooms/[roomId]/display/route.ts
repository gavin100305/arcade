import { bearerToken, handlePairing, json, requireId, rooms } from "@/lib/pairing/http";

export function GET(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => json({
    room: await rooms().display(requireId((await params).roomId), bearerToken(request)),
  }));
}
