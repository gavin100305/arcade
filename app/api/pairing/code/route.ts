import { handlePairing, json, readJson, rooms } from "@/lib/pairing/http";

export function POST(request: Request) {
  return handlePairing(async () => {
    const { code } = await readJson(request);
    const source = process.env.VERCEL === "1"
      ? request.headers.get("x-real-ip") || "unknown"
      : "local";
    return json(await rooms().resolveCode(typeof code === "string" ? code : "", source));
  });
}
