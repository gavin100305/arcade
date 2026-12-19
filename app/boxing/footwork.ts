import type { Match } from "./rules";
export const ringScale = 1.16,
  boundary = 3.95 * ringScale;
export const contactEdge = boundary - 0.48;
export type Direction = { x: number; z: number };
export const still = { x: 0, z: 0 };
type Fighter = Match["players"][number];
export function relative(a: Direction, b: Direction) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz);
  return { x: d ? dx / d : 1, z: d ? dz / d : 0, d };
}
export function pursuit(m: Match) {
  const [rival, cpu] = m.players;
  const { x, z, d } = relative(cpu, rival);
  const cycle = m.age % 6;
  const close =
    d > 2.05 ? 1 : d < 1.58 ? -0.7 : cycle > 1.8 && cycle < 2.45 ? -0.45 : 0;
  const circle = d > 2.45 ? 0.1 : 0.45 * Math.sin(m.age * 2.2 + m.round);
  return { x: x * close - z * circle, z: z * close + x * circle };
}
function axis(
  position: number,
  speed: number,
  desired: number,
  dt: number,
  stunned: boolean,
) {
  const edge = Math.sign(position),
    stretch = Math.abs(position) - contactEdge;
  // Cut outward drive on rope contact. Spring energy returns the boxer to the mat.
  if (stretch > 0) {
    speed +=
      (-edge * stretch * 124 -
        speed * 4.8 +
        Math.min(0, desired * edge) * edge * 6) *
      dt;
  } else speed += (desired - speed) * (1 - Math.exp(-(stunned ? 3 : 11) * dt));
  return speed;
}
export function footwork(m: Match, dirs: Direction[], dt: number) {
  const [a, b] = m.players;
  for (const [i, p] of m.players.entries()) {
    const dir = dirs[i] ?? still;
    const speed =
      (p.stun ? 0 : p.action === "Block" ? 1.37 : p.action ? 1 : 3.05) /
      Math.max(1, Math.hypot(dir.x, dir.z));
    p.vx = axis(p.x, p.vx, speed * dir.x, dt, p.stun > 0);
    p.vz = axis(p.z, p.vz, speed * dir.z, dt, p.stun > 0);
    p.x += dt * p.vx;
    p.z += dt * p.vz;
    p.travel += Math.hypot(p.vx, p.vz) * dt;
  }
  // Resolve body contact symmetrically. A cornered boxer cannot be pushed through a post.
  for (let pass = 0; pass < 4; pass++) {
    const { x, z, d } = relative(a, b);
    if (d < 1.58) {
      const push = (1.58 - d) / 2;
      a.x -= push * x;
      a.z -= push * z;
      b.x += push * x;
      b.z += push * z;
    }
    for (const p of [a, b]) {
      const limit = boundary - 0.045;
      p.x = Math.max(-limit, Math.min(limit, p.x));
      p.z = Math.max(-limit, Math.min(limit, p.z));
      const r = Math.hypot(p.x, p.z),
        max = boundary * Math.SQRT2 - 1.02;
      if (r > max) {
        p.x *= max / r;
        p.z *= max / r;
      }
    }
  }
}
export function pushAway(target: Fighter, from: Fighter, force: number) {
  const { x, z } = relative(from, target);
  target.vx += force * x;
  target.vz += force * z;
}
