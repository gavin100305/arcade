import type { Lobby, SoloGame } from "@/lib/pairing/lobby";
import { validId, validToken } from "../join/invite";

type Invite = { laptopCode?: string; code: string; qrCode: string; joinUrl: string; expiresAt: number };
export type SeatInvite = Invite & { seatId: string };
export type Session = { room: Lobby; invite: Invite } & (
  { hostToken: string; screen?: never } | { displayToken: string; screen: number }
);
export const api = "/api/pairing/rooms";
const key = "arcade.host.v1";

export function restore(game?: SoloGame): Session | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(game ? key + "." + game : key) ?? "null");
    if (saved?.room?.host && Array.isArray(saved.room.screens) && validId(saved.room.id) && validToken(saved.hostToken ?? saved.displayToken)
      && saved.invite?.qrCode?.startsWith("data:image/png;")) return saved;
  } catch { /* No session to resume. */ }
}

export function remember(next?: Session, game?: SoloGame) {
  const solo = next?.room.solo ? next.room.game : game;
  const storageKey = solo ? key + "." + solo : key;
  try {
    if (next) sessionStorage.setItem(storageKey, JSON.stringify(next));
    else sessionStorage.removeItem(storageKey);
  } catch { /* Session remains available until navigation. */ }
}

export function auth(session: Session) {
  return { Authorization: "Bearer " + ("hostToken" in session ? session.hostToken : session.displayToken) };
}

export function endpoint(session: Session) {
  return api + "/" + session.room.id + (session.screen ? "/display" : "");
}
