import { hostProfile } from "@/lib/pairing/lobby";
import { handlePairing, json, pairingOrigin, readJson, rooms } from "@/lib/pairing/http";

export function POST(request: Request) {
  return handlePairing(async () => {
    const { code, display, profile } = await readJson(request);
    const source = process.env.VERCEL === "1"
      ? request.headers.get("x-real-ip") || "unknown"
      : "local";
    const digits = typeof code === "string" ? code : "";
    return json(display === true
      ? await rooms().connectDisplay(digits, source, pairingOrigin(request), profile ? hostProfile(profile) : undefined)
      : await rooms().resolveCode(digits, source));
  });
}
