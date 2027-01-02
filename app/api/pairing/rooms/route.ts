import { hostProfile, modes, validRaceMode, validTrack } from "@/lib/pairing/lobby";
import { PairingError } from "@/lib/pairing/errors";
import { handlePairing, json, pairingOrigin, readJson, roomCapacity, rooms } from "@/lib/pairing/http";

export function POST(request: Request) {
  return handlePairing(async () => {
    const body = await readJson(request);
    if (body.tv === true) return json(await rooms().createTV(pairingOrigin(request)), 201);
    if (body.solo !== undefined) {
      if (body.solo !== true && body.solo !== "Penalties" && body.solo !== "Racing" && body.solo !== "Boxing" && body.solo !== "Dodgeball")
        throw new PairingError(400, "invalid_game", "Choose a supported solo game.");
      const track = body.solo === "Racing" && validTrack(body.track) ? body.track : undefined;
      const size = body.solo === "Boxing" || body.solo === "Penalties" ? 2 : 4;
      return json(await rooms().create(size, pairingOrigin(request), "Online", hostProfile(body.host), true, body.solo, track, undefined, false,
        body.solo === "Racing" && validRaceMode(body.weather) ? body.weather : undefined), 201);
    }
    const capacity = roomCapacity(body);
    const mode = modes.find(value => value === (body.mode ?? "Hybrid"));
    if (!mode) throw new PairingError(400, "invalid_mode", "Choose a room setup.");
    const game = body.initialGame;
    if (game !== undefined && (body.seated !== true || (game !== "Penalties" && game !== "Racing" && game !== "Boxing" && game !== "Dodgeball")))
      throw new PairingError(400, "invalid_game", "Choose a playable room game.");
    const track = game === "Racing" && validTrack(body.track) ? body.track : undefined;
    return json(await rooms().create(capacity, pairingOrigin(request), mode, hostProfile(body.host),
      body.seated === true, undefined, track, game), 201);
  });
}
