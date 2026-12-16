export const validId = (value: unknown): value is string => typeof value === "string" && /^[\w-]{22}$/.test(value);
export const validToken = (value: unknown): value is string => typeof value === "string" && /^[\w-]{43}$/.test(value);

export function parseInvite(raw: string, origin: string) {
  if (raw.length > 2048) return null;
  try {
    const url = new URL(raw);
    if (url.origin !== origin || !["https:", "http:"].includes(url.protocol) ||
        url.username || url.password || url.pathname !== "/join" || url.search) return null;
    const fields = new URLSearchParams(url.hash.slice(1));
    const room = fields.get("room");
    const invite = fields.get("invite");
    if (Array.from(fields).length !== 2 || !validId(room) || !validToken(invite)) return null;
    return { room, invite };
  } catch { return null; }
}

export type Membership = { room: string; bearer: string; playerId?: string };
const prefix = "arcade.join.v1.";
export function readMembership(room?: string): Membership | null {
  try {
    const id = room ?? sessionStorage.getItem(prefix + "active");
    if (!validId(id)) return null;
    const entry = JSON.parse(sessionStorage.getItem(prefix + id) ?? "null");
    return entry?.room === id && validToken(entry.bearer) && (entry.playerId === undefined || validId(entry.playerId)) ? entry : null;
  } catch { return null; }
}

export function saveMembership(entry: Membership) {
  sessionStorage.setItem(prefix + entry.room, JSON.stringify(entry));
  sessionStorage.setItem(prefix + "active", entry.room);
}

export function forgetMembership(room: string) {
  sessionStorage.removeItem(prefix + room);
  if (sessionStorage.getItem(prefix + "active") === room) sessionStorage.removeItem(prefix + "active");
}

export function newBearer() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
