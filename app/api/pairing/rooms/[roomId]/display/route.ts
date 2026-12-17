import { bearerToken, handlePairing, json, noContent, pairingOrigin, requireId, rooms } from "@/lib/pairing/http";

export function GET(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => json({
    room: await rooms().display(requireId((await params).roomId), bearerToken(request)),
  }));
}

export function POST(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => json({
    invite: await rooms().renewScreen(requireId((await params).roomId), bearerToken(request), pairingOrigin(request)),
  }));
}

export function DELETE(request: Request, { params }: { params: Promise<{ roomId: string }> }) {
  return handlePairing(async () => {
    await rooms().leaveScreen(requireId((await params).roomId), bearerToken(request));
    return noContent();
  });
}
