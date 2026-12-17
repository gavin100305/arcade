import { hostProfile, modes } from "@/lib/pairing/lobby";
import { PairingError } from "@/lib/pairing/errors";
import { handlePairing, json, pairingOrigin, readJson, roomCapacity, rooms } from "@/lib/pairing/http";

export function POST(request: Request) {
  return handlePairing(async () => {
    const body = await readJson(request);
    const capacity = roomCapacity(body);
    const mode = modes.find(value => value === (body.mode ?? "Hybrid"));
    if (!mode) throw new PairingError(400, "invalid_mode", "Choose a room setup.");
    return json(await rooms().create(capacity, pairingOrigin(request), mode, hostProfile(body.host), body.seated === true), 201);
  });
}
