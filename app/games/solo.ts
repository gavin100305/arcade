import type { SoloGame, TrackId } from "@/lib/pairing/lobby";
import { teams } from "../profile/guest";

const routes = {
  Racing: ["/track/solo","kart"],
  Boxing: ["/boxing/solo","fighter"],
  Penalties: ["/penalties/solo","bot"],
  Dodgeball: ["/dodgeball/solo","bot"],
} as const satisfies Record<SoloGame, readonly [string,string]>;

export function soloHref(game: SoloGame, bot?: string | null, track?: TrackId) {
  const [path, key] = routes[game];
  const params = new URLSearchParams();
  if (bot && teams[game].some(id => id === bot)) params.set(key, bot);
  if (game === "Racing" && track) params.set("track",track);
  return params.size ? path + "?" + params : path;
}
