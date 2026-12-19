import { lanes as speedLanes, laneLength } from "./speed-lanes";
import { circuit, length, halfWidthAt } from "./circuit";
import { obstacles } from "./obstacles";
import type { Vehicle } from "./physics";

export const colors = { Boost: "#ffbf12", Shield: "#35ceff", Grip: "#64ed91" };
export const duration = { Boost: 3, Shield: 8, Grip: 6 } as const;
export type Power = keyof typeof duration;
export const powers = Object.keys(duration) as Power[];
export type Pickup = { d: number; x: number; kind: Power; cooldown: number };
function lanes(d: number) {
  const gap = Math.min(2.2, (halfWidthAt(d) - 1.6) / 3);
  return [-3, -1, 1, 3].map(i => Math.round(i * gap * 10) / 10);
}
function randomItem<T>(items: T[], rand: () => number) {
  return items.splice(Math.floor(rand() * items.length), 1)[0];
}
export function spawn(rand = Math.random) {
  const pickups: Pickup[] = [];
  const first = 32 + rand() * 22;
  const minGap = 220;
  // Leave room for the opening row on the next lap, too.
  for (let d = first; d <= length + first - minGap; d += minGap + rand() * 280) {
    // Move past nearby roadblocks without skipping an entire stretch.
    for (const { distance } of obstacles().barriers) {
      if (Math.abs(d - distance) < 39) d = distance + 39;
    }
    if (circuit === "canyon") {
      for (const lane of speedLanes)
        if (d >= lane.d - 15 && d <= lane.d + laneLength + 15) d = lane.d + laneLength + 16;
    }
    if (d > length + first - minGap) break;
    const available = lanes(d).slice(0, pickups.length ? 4 : 3),
      items = powers.slice();
    for (let i = 0; i < 3; i++)
      pickups.push({ d, x: randomItem(available, rand), kind: randomItem(items, rand), cooldown: 0 });
  }
  return pickups;
}
export function collect(items: Pickup[], cars: Vehicle[], dt: number, rand = Math.random) {
  for (const item of items) {
    if (item.cooldown > 0) {
      item.cooldown = Math.max(0, item.cooldown - dt);
      if (!item.cooldown) {
        const free = lanes(item.d).filter(
          (x) => !items.some((other) => other !== item && other.d === item.d && other.x === x),
        );
        item.x = randomItem(free, rand);
        item.kind = randomItem(powers.slice(), rand);
      }
      continue;
    }
    for (const car of cars) {
      if (Math.abs((((car.d % length) + length) % length) - item.d) > 2.1 || Math.abs(car.x - item.x) > 1.86)
        continue;
      if (car.speed < 0) continue;
      car.power = item.kind;
      car.remaining = duration[item.kind];
      if (item.kind === "Boost") car.speed = Math.min(55, Math.max(0, car.speed) + 9);
      item.cooldown = 5 + rand() * 3;
      break;
    }
  }
}
