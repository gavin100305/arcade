import { json } from "@/lib/pairing/http";
import { COLORS } from "@/lib/pairing/rooms";

export function GET() {
  return json({
    message: "Arcade pairing link",
    roomApi: "/api/pairing/rooms",
    colors: COLORS,
  });
}
