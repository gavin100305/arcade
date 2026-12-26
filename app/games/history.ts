import { isPlayable, playable, type Slug } from "./catalogue";
import { loadGuest, type Game } from "../profile/guest";

type Visit = { slug: Slug; match: string; count: number };
const key = () => "arcade.play-history.v1." + (loadGuest()?.id ?? "guest");

export function visits(): Visit[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key()) ?? "[]");
    return Array.isArray(raw) ? raw.filter(v => v && isPlayable(v.slug) && typeof v.match === "string" &&
      Number.isSafeInteger(v.count) && v.count > 0).slice(0,4) : [];
  } catch { return []; }
}

export function recordMatch(game: Game | null, match: string) {
  const slug = (Object.keys(playable) as Slug[]).find(id => playable[id] === game);
  if (!slug) return;
  const list = visits();
  const last = list.find(v => v.slug === slug);
  if (last?.match === match) return;
  try {
    localStorage.setItem(key(),JSON.stringify([{ slug, match, count:(last?.count ?? 0)+1 }, ...list.filter(v => v.slug !== slug)]));
  } catch { /* Playing never requires persistent storage. */ }
}
