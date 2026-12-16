import { handlePairing, json, pairingOrigin, readJson, roomCapacity, rooms } from "@/lib/pairing/http";

export function POST(request: Request) {
  return handlePairing(async () => {
    const capacity = roomCapacity(await readJson(request));
    return json(await rooms().create(capacity, pairingOrigin(request)), 201);
  });
}
