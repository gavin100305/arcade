import { weather, circuit, halfWidthAt, length } from "./circuit";
import { avoidTraffic } from "./traffic";
import { obstacles } from "./obstacles";
import { lanes } from "./speed-lanes";
import { surface, step, type Vehicle } from "./physics";
import type { Pickup } from "./pickups";
import type { Pad } from "../couch/shared";

export const levels = ["Rookie", "Pro", "Champion"] as const;
export type Difficulty = (typeof levels)[number];
const limits = {
  Rookie: { pace: 28, corner: 10.5, braking: 7.5, apex: 0.8 },
  Pro: { pace: 35.5, corner: 12.9, braking: 8.8, apex: 1.8 },
  Champion: { pace: 40, corner: 15, braking: 10, apex: 2.8 },
};
const gap = (d: number) => d - Math.round(d / length) * length;
const clamp = (n: number, limit: number) =>
  Math.max(-limit, Math.min(limit, n));

// The rivals only write driver inputs. Their top speed, brakes, grip and
// collisions use the same integrator as the player, regardless of race order.
// Deal different lines and braking limits each race, independent of grid slot.
export function opponents(level: Difficulty, rand: () => number) {
  const styles = [-0.65, 0, 0.65];
  return [1, 2, 3].map((index) => {
    const [style] = styles.splice(Math.floor(rand() * styles.length), 1);
    return opponent(level, index, style + (rand() - 0.5) * 0.5);
  });
}

function opponent(level: Difficulty, index: number, style: number) {
  const tune = limits[level];
  let cooldown = 0,
    stalled = 0,
    passing = 0,
    hold = 0;
  return (
    cars: Vehicle[],
    finished: (number | null)[],
    items: Pickup[],
    input: Pad,
    seconds = 0,
  ) => {
    const car = cars[index];
    stalled = car.speed < 1 ? stalled + step : 0;
    if (stalled > 1.6) {
      input.recover = true;
      stalled = 0;
    }
    if (--cooldown > 0) return;
    cooldown = 6;
    const { d, x, speed: v } = car;
    const boost = car.power === "Boost";
    const traction = weather === "rain" && car.power !== "Grip" ? .63 : 1;
    let limit = tune.pace + style * 1.2 + (boost ? 10 : 0);
    for (let ahead = 0; ahead <= 96; ahead += 4) {
      const bend = Math.abs(surface(d + ahead).curve);
      const grip = tune.corner + style * 0.45 + (car.power === "Grip" ? 1 : 0);
      limit = Math.min(
        limit,
        Math.sqrt(traction * (grip / (bend + 0.0001) + 2 * tune.braking * ahead)),
      );
    }
    const look = surface(d + Math.max(7, v * 0.39)).curve;
    const edge = halfWidthAt(d + 24) - 2;
    let target = clamp(look * 105, tune.apex) + style * 0.75;
    let best = 0;
    for (const item of items) {
      const ahead = gap(item.d - d);
      if (item.cooldown > 0 || ahead < 0 || ahead > 45) continue;
      const score =
        (item.kind === "Boost" ? 8 : item.kind === "Grip" ? 5 : 3) -
        Math.abs(item.x - x) * 0.86;
      if (score > best && Math.abs(item.x - x) < 1.8 + ahead * 0.16) {
        target = item.x;
        best = score;
      }
    }
    if (circuit === "canyon")
      for (const lane of lanes) {
        const ahead = gap(lane.d - d);
        if (
          ahead >= -24 &&
          ahead < 56 &&
          Math.abs(lane.x - x) < 3 + Math.max(0, ahead) * 0.18
        )
          target = lane.x;
      }
    // Commit to a side while passing instead of swapping lanes on every tick.
    let nearest = 18;
    hold -= cooldown * step;
    for (const [i, other] of cars.entries()) {
      if (i === index || finished[i] !== null) continue;
      const ahead = gap(other.d - d);
      if (
        ahead < -2 ||
        ahead >= nearest ||
        (Math.abs(other.x - x) > 3.4 && Math.abs(other.x - target) > 3.4)
      )
        continue;
      if (hold <= 0) {
        passing =
          Math.abs(other.x) > edge - 3
            ? -Math.sign(other.x)
            : Math.abs(x - other.x) > 0.45
              ? Math.sign(x - other.x)
              : index === 1
                ? -1
                : 1;
        hold = 0.58;
      }
      nearest = ahead;
      target = other.x + passing * 3.5;
      if (ahead > 2 && ahead < 7 && Math.abs(x - other.x) < 2.6)
        limit = Math.min(limit, other.speed + 1);
    }
    for (const wall of obstacles().barriers) {
      const ahead = gap(wall.distance - d);
      if (ahead >= -9 && ahead < 47) {
        target = wall.side * Math.min(wall.side * target, -0.65);
      }
    }
    target = avoidTraffic(d, target, seconds);
    input.steer = clamp(
      (clamp(target, edge) - x) * 0.31 - car.slide * 0.115,
      1,
    );
    input.tilt = true;
    input.gas = v < limit;
    input.brake = v > limit + 0.65;
  };
}
