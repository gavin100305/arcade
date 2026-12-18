import { length } from "./circuit";
import { vehicle, tick, recover, step, type Impact } from "./physics";
import { spawn, collect } from "./pickups";
import type { Pad } from "../couch/shared";
export const intro = 10;
export const green = intro + 2.1;
export function viewport(n: number, i: number) {
  const w = n === 2 ? 1 : 0.5;
  return { x: n === 2 ? 0 : (i % 2) * w, y: (n === 2 ? i : Math.floor(i / 2)) * 0.5, w, h: 0.5 };
}
export function round(n: number, laps = 1) {
  if (!Number.isInteger(laps) || laps < 1 || laps > 5) throw new RangeError("Choose one to five laps");
  const cars = Array.from({ length: n }, (_, i) => vehicle(-34, (i - (n - 1) / 2) * 4.4));
  const items = spawn();
  const times: (number | null)[] = cars.map(() => null);
  const completed = cars.map(() => 0);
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
    completed,
    skipIntro() {
      if (elapsed < intro) elapsed = intro;
    },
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
        if (elapsed < green) {
          // Pedals may be held on the grid. Never queue a recovery for launch.
          for (const input of pads) input.recover = false;
          continue;
        }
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
          if (cars[i].d >= (completed[i] + 1) * length) {
            if (++completed[i] < laps) continue;
            times[i] = elapsed - green;
            deadline = Math.min(deadline, elapsed + 30);
          }
      }
    },
  };
}
