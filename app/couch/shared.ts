import type { Input } from "../track/physics";
import type { teams } from "../profile/guest";

export type Racer = { id: string; name: string; bot: (typeof teams.Racing)[number] };
export const paintwork = {
  bolt: "#ffe133",
  inferno: "#ff5345",
  ghost: "#fafafa",
  carbon: "#ff942e",
  diesel: "#60d4fd",
  copper: "#e4a072",
};
export type Pad = Input & { recover: boolean };
export function pad(): Pad {
  return { steer: 0, gas: false, brake: false, drift: false, recover: false };
}
