import { length } from "./circuit";
import { idle, vehicle, tick, recover, step, type Impact, type Input } from "./physics";
import { spawn, collect } from "./pickups";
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
  return { ...idle, recover: false };
}
export const intro = 5;
export const green = intro + 2.1;
export function viewport(n: number, i: number) {
  const w = n === 2 ? 1 : 0.5;
  return { x: ((i % 2) * w) % 1, y: (n === 2 ? i : Math.floor(i / 2)) * 0.5, w, h: 0.5 };
}
export function round(n: number) {
  const cars = Array.from({ length: n }, (_, i) => vehicle(-34, (i - (n - 1) / 2) * 4.4));
  const items = spawn();
  const times: (number | null)[] = cars.map(() => null);
  const cooldown = cars.map(() => 0);
  let elapsed = 0,
    carry = 0,
    deadline = Infinity;
  const order = () =>
    cars.map((_, i) => i).sort((a, b) => (times[a] ?? Infinity) - (times[b] ?? Infinity) || cars[b].d - cars[a].d);
  return {
    cars,
    items,
    times,
    order,
    get time() {
      return elapsed;
    },
    get done() {
      return times.every((t) => t !== null) || elapsed >= deadline;
    },
    get left() {
      return Number.isFinite(deadline) ? Math.max(0, Math.ceil(deadline - elapsed)) : null;
    },
    get stage() {
      return elapsed < intro ? 0 : elapsed >= green ? 6 : 1 + Math.floor((elapsed - intro) / 0.42);
    },
    advance(dt: number, pads: Pad[], hit: (index: number, h: Impact) => void, sample: () => void) {
      carry += dt;
      while (carry >= step && !this.done) {
        carry -= step;
        elapsed += step;
        if (elapsed < green) continue;
        const indices = cars.map((_, i) => i).filter((i) => times[i] === null);
        const live = indices.map((i) => cars[i]);
        for (const i of indices) {
          if (pads[i].recover && elapsed >= cooldown[i]) {
            recover(cars, i);
            cooldown[i] = elapsed + 2;
          }
          pads[i].recover = false;
        }
        tick(
          live,
          indices.map((i) => pads[i]),
          (i, h) => hit(indices[i], h),
        );
        collect(items, live, step);
        sample();
        for (const i of indices)
          if (cars[i].d >= length) {
            times[i] = elapsed - green;
            deadline = Math.min(deadline, elapsed + 30);
          }
      }
    },
  };
}
