import type { Snapshot } from "./snapshot";
import { length } from "./circuit";
import { opponents, type Difficulty } from "./opponents";
import { grid, vehicle, tick, recover, step, type Impact } from "./physics";
import { spawn, collect } from "./pickups";
import type { Pad } from "../couch/shared";
export const intro = 10;
export const green = intro + 2.1;
export function viewport(n: number, i: number) {
  if (n === 1) return { x: 0, y: 0, w: 1, h: 1 };
  const w = n === 2 ? 1 : 0.5;
  return { x: n === 2 ? 0 : (i % 2) * w, y: (n === 2 ? i : Math.floor(i / 2)) * 0.5, w, h: 0.5 };
}
export function round(n: number, laps = 1, rand = Math.random, solo?: Difficulty) {
  if (!Number.isInteger(laps) || laps < 1 || laps > 5) throw new RangeError("Choose one to five laps");
  if (solo && n !== 4) throw new RangeError("Solo races need four karts");
  const cars = solo ? grid() : Array.from({ length: n }, (_, i) => vehicle(-34, (i - (n - 1) / 2) * 4.4));
  const rivals = solo ? opponents(solo, rand) : [];
  const items = spawn(rand);
  const times: (number | null)[] = cars.map(() => null);
  const completed = cars.map(() => 0);
  const predictionTime = cars.map(() => 0);
  const cooldown = cars.map(() => 0);
  let elapsed = 0,
    carry = 0,
    deadline = Infinity;
  const order = (positions = cars) =>
    cars
      .map((_, i) => i)
      .sort((a, b) => (times[a] ?? Infinity) - (times[b] ?? Infinity) || positions[b].d - positions[a].d);
  return {
    cars,
    items,
    times,
    completed,
    // Guest screens follow the host clock. Only the host runs collisions,
    // pickup rolls and finish detection.
    follow(frame: Snapshot, dt: number, age: number, pads?: Pad[], local?: Set<number>) {
      elapsed = frame.time;
      deadline = frame.left === null ? Infinity : elapsed + frame.left;
      for (const [i, source] of frame.cars.entries()) {
        times[i] = frame.times[i];
        completed[i] = frame.completed[i];
        const car = cars[i];
        const snap =
          !dt ||
          frame.paused ||
          frame.waiting ||
          times[i] !== null ||
          frame.left === 0 ||
          Math.abs(car.d - source.d) > 12;
        // Predict only the local kart, never contacts with other drivers,
        // pickups or lap crossings. Stop extrapolating on a stalled link.
        if (!snap && local?.has(i) && pads?.[i] && elapsed >= green && age < 0.25) {
          predictionTime[i] += Math.min(dt, 0.1);
          while (predictionTime[i] >= step) {
            tick([car], [pads[i]], undefined, elapsed + age - green);
            predictionTime[i] -= step;
          }
          // Large errors indicate a collision or a recovery. Correct these
          // faster than ordinary differences caused by network jitter.
          const lead = Math.min(age, 0.18);
          const dx = source.x + source.slide * lead - car.x;
          const dd = source.d + source.speed * lead - car.d;
          const hard = Math.abs(dx) > 2 || Math.abs(dd) > 5 || Math.abs(source.speed - car.speed) > 8;
          const weight = 1 - Math.exp(-(hard ? 28 : 6) * dt);
          car.d += dd * weight;
          car.x += dx * weight;
          car.speed += (source.speed - car.speed) * weight;
          car.slide += (source.slide - car.slide) * weight;
          car.spin += (source.spin + source.speed * lead - car.spin) * weight;
          car.power = source.power;
          car.remaining = source.remaining;
          continue;
        }
        predictionTime[i] = 0;
        // Carry velocity between updates and damp only the correction. This
        // keeps steering responsive without changing the host's finish order.
        const weight = snap ? 1 : 1 - Math.exp(-32 * dt);
        const lead = snap ? 0 : Math.min(age, 0.14);
        const travel = snap || age > 0.14 ? 0 : Math.min(dt, 0.05);
        const predictedD = car.d + car.speed * travel;
        const predictedX = car.x + car.slide * travel;
        const d = predictedD + (source.d + source.speed * lead - predictedD) * weight;
        const x = predictedX + (source.x + source.slide * lead - predictedX) * weight;
        for (const key of Object.keys(car) as (keyof typeof car)[]) {
          if (key === "power") car.power = source.power;
          else car[key] = source[key];
        }
        car.d = d;
        car.x = x;
      }
      items.forEach((item, i) => {
        if (frame.items[i]) [item.x, item.kind, item.cooldown] = frame.items[i];
      });
    },
    skipIntro() {
      if (elapsed < intro) elapsed = intro;
    },
    order,
    get time() {
      return elapsed;
    },
    get done() {
      if (solo) return times[0] !== null;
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
        rivals.forEach((drive, i) => {
          if (times[i + 1] === null) drive(cars, times, items, pads[i + 1], elapsed - green);
        });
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
          elapsed - green,
        );
        collect(items, live, step, solo ? rand : Math.random);
        sample();
        for (const i of indices)
          if (cars[i].d >= (completed[i] + 1) * length) {
            if (++completed[i] < laps) continue;
            times[i] = elapsed - green;
            if (!solo) deadline = Math.min(deadline, elapsed + 30);
          }
      }
    },
  };
}
