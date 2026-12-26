import type { Difficulty } from "../track/opponents";
import { input, carrying, side, distance, clamp, type Rally } from "./rally";

const skills = {
  Rookie: { reaction: 20, defense: 0.32, spread: 0.54, lead: 0.16, speed: 0.76 },
  Pro: { reaction: 13, defense: 0.61, spread: 0.31, lead: 0.46, speed: 0.9 },
  Champion: { reaction: 9, defense: 0.84, spread: 0.14, lead: 0.68, speed: 1 },
};
// Stable per possession/shot. A missed read doesn't turn into sixty retries per second.
function roll(seed: number) {
  let n = Math.imul(seed ^ (seed >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function cpu(s: Rally, i: number, level: Difficulty, seed: number, humanMate = false) {
  const u = input(),
    p = s.players[i],
    mate = s.players[i ^ 1];
  if (p.out || s.phase !== "play") return u;
  const skill = skills[level],
    dir = side(i),
    held = carrying(s, i);
  const key = seed + 193 * i + 397 * s.round;
  function run(x: number, z: number) {
    const m = Math.max(0.58, Math.hypot(x - p.x, z - p.z));
    u.x = ((x - p.x) / m) * skill.speed;
    u.z = ((z - p.z) / m) * skill.speed;
    return u;
  }
  const rivals = s.players.filter((q) => !q.out && side(q.i) !== dir);
  if (!rivals.length) return u;
  const t = rivals.sort((a, b) => distance(p, a) - distance(p, b))[0];
  u.target = t.i;
  if (!p.recovery && !p.left)
    for (const b of s.balls) {
      if (b.from < 0 || side(b.from) === dir || s.tick - b.released < skill.reaction) continue;
      const eta = (p.x - b.x) / b.vx;
      if (!(eta > 0 && eta < 0.235)) continue;
      const miss = b.z + eta * b.vz + 0.5 * b.spin * eta * eta - p.z;
      if (Math.abs(miss) > 1.1) continue;
      const read = key + b.released * 17 + b.id;
      if (roll(read) > skill.defense) continue;
      const low = b.y + b.vy * eta - 4.9 * eta * eta < 1;
      u.target = b.from;
      if (!low && roll(read + 97) < 0.7) {
        if (eta < 0.18) u.catch = true;
        return u;
      }
      u.defend = true;
      if (low || Math.abs(miss) > 0.3) u.z = Math.abs(p.z) > 3 ? -Math.sign(p.z) : miss < 0 ? 1 : -1;
      return u;
    }
  // Cover the unoccupied wing when a human crosses the court. In the
  // center band, keep the current wing instead of switching on every step.
  const supporting = humanMate && !mate.out;
  const mateZ = mate.z + 0.18 * mate.vz;
  const lane = supporting && Math.abs(mateZ) > 1
    ? -Math.sign(mateZ)
    : supporting && Math.abs(p.z) > 0.5 ? Math.sign(p.z) : i % 2 ? 1 : -1;
  if (held) {
    const k = key + held.deadline * 31 + held.id;
    const age = s.tick + 300 - held.deadline;
    const laneZ = lane * (1.6 + roll(k + 2) * 2);
    if (age < skill.reaction + 15 && !p.power) return run(dir * 3.4, laneZ);
    if (
      age < 80 &&
      !mate.out &&
      (!humanMate || (!mate.left && !mate.recovery && Math.hypot(mate.vx, mate.vz) > 1)) &&
      !carrying(s, mate.i) &&
      distance(mate, t) + 1 < distance(p, t) &&
      roll(k) < 0.35
    ) {
      u.pass = true;
      return u;
    }
    u.style = Math.floor(roll(k + 1) * 4);
    u.aim = clamp(
      (((t.vz * distance(p, t)) / 19) * skill.lead) / 3 + (2 * roll(k + 3) - 1) * skill.spread,
      -1,
      1,
    );
    u.fire = p.power > 0.18 + roll(k + 4) * 0.78 || age >= 270;
    u.charge = !u.fire;
    // Keep edging into space during the wind-up. The normal movement
    // integrator caps speed while charging, just as it does for humans.
    if (supporting && u.charge) return run(dir * (2.7 + roll(k + 5)), laneZ);
    return u;
  }
  const loose = s.balls
    .filter((b) => !b.dead && b.owner < 0 && b.from < 0 && b.passTo < 0 && dir * b.x >= 0)
    .sort((a, b) => distance(a, p) - distance(b, p));
  for (const b of loose) {
    const yieldToMate =
      !mate.out &&
      !carrying(s, mate.i) &&
      (!humanMate || (b.x - mate.x) * mate.vx + (b.z - mate.z) * mate.vz > 0) &&
      distance(mate, b) < distance(p, b) &&
      (loose.length === 1 || distance(mate, b) <= distance(mate, loose.find((other) => other !== b)!));
    if (!yieldToMate) return run(b.x, b.z);
  }
  return run(dir * (4.1 + Math.cos(s.tick / 45 + i)), lane * 2.35 + 1.35 * Math.sin(s.tick / 33 + (key % 11)));
}
