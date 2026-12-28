import { hostProfile } from "@/lib/pairing/lobby";
import { bearerToken, handlePairing, json, pairingOrigin, readJson, requireId, rooms } from "@/lib/pairing/http";

type Context = { params: Promise<{ roomId: string }> };

export function PATCH(request: Request, { params }: Context) {
  return handlePairing(async () => {
    const body = await readJson(request);
    const { game, remove, guest, seatId, teamLayout } = body;
    if (body.action === "localAnswer")
      return json(await rooms().localAnswer(requireId((await params).roomId), bearerToken(request), body));
    if (body.action === "screenOffer")
      return json(await rooms().screenOffer(requireId((await params).roomId), bearerToken(request), body));
    if (body.action === "rounds" || body.action === "nextKick" || body.action === "decision" || body.action === "track" || body.action === "laps" || body.action === "start" || body.action === "rematch" || body.action === "finish" || body.action === "answer")
      return json(await rooms().race(requireId((await params).roomId), bearerToken(request), body));
    if (typeof seatId === "string") return json(await rooms().playerLobby(
      requireId((await params).roomId), requireId(seatId), bearerToken(request), body, true,
    ));
    if (guest) {
      const { room, invite } = await rooms().addGuest(
        requireId((await params).roomId), bearerToken(request), hostProfile(guest), pairingOrigin(request),
      );
      return json({ ...room, ...(invite && { seatInvite: invite }) });
    }
    return json(await rooms().manage(requireId((await params).roomId), bearerToken(request), game, remove, teamLayout));
  });
}

async function player(request: Request, { params }: Context) {
  return handlePairing(async () => {
    const room = requireId((await params).roomId);
    const id = requireId(new URL(request.url).searchParams.get("player") ?? "");
    const patch = request.method === "POST" ? await readJson(request) : undefined;
    if (patch?.tv === true) {
      const token = bearerToken(request);
      if (patch.action === "select" || patch.action === "remove")
        return json(await rooms().manage(room, token, patch.action === "select" ? patch.game : undefined,
          patch.action === "remove" ? patch.remove : undefined, undefined, id));
      return json(await rooms().race(room, token, patch, id));
    }
    return json(await rooms().playerLobby(room, id, bearerToken(request), patch));
  });
}
export { player as GET, player as POST };
