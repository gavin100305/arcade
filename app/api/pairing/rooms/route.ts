import { hostProfile, modes, validTrack } from "@/lib/pairing/lobby";
import { PairingError } from "@/lib/pairing/errors";
import { handlePairing, json, pairingOrigin, readJson, roomCapacity, rooms } from "@/lib/pairing/http";

export function POST(request: Request) {
  return handlePairing(async () => {
    const body = await readJson(request);
    if (body.solo !== undefined) {
      if (body.solo !== "Racing" && body.solo !== "Boxing")
        throw new PairingError(400, "invalid_game", "Choose racing or boxing.");
      const track = body.solo === "Racing" && validTrack(body.track) ? body.track : undefined;
      const size = body.solo === "Racing" ? 4 : 2;
      return json(await rooms().create(size, pairingOrigin(request), "Online", hostProfile(body.host), true, body.solo, track), 201);
    }
    const capacity = roomCapacity(body);
    const mode = modes.find(value => value === (body.mode ?? "Hybrid"));
    if (!mode) throw new PairingError(400, "invalid_mode", "Choose a room setup.");
    return json(await rooms().create(capacity, pairingOrigin(request), mode, hostProfile(body.host), body.seated === true), 201);
  });
}
