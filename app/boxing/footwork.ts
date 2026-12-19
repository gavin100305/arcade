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
// Track the perpendicular to the line between the two fighters. Use the
// shortest turn through +/- pi, keeping red on screen left. Limit lag so a
// skipped frame or late snapshot cannot put one guard behind the other.
export function ringsideYaw(
  a: Direction,
  b: Direction,
  previous: number,
  dt: number,
) {
  const goal = Math.atan2(a.z - b.z, b.x - a.x);
  const error = Math.atan2(
    Math.sin(goal - previous),
    Math.cos(goal - previous),
  );
  const lag = Math.max(-0.48, Math.min(0.48, error * Math.exp(-8 * dt)));
  return goal - lag;
}

// Stick input is relative to the broadcast camera, even in a corner.
export function onCanvas({ x, z }: Direction, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { x: c * x + s * z, z: c * z - s * x };
}

export function evade(p: Fighter, opponent: Fighter, dir: Direction = still) {
  const toward = relative(p, opponent);
  const lateral = dir.x * toward.z - dir.z * toward.x;
  // Latch the side at takeoff. Letting go mid-step must not flip the pose.
  p.slip = Math.abs(lateral) > 0.25 ? Math.sign(lateral) : 0;
  if (p.slip) {
    p.vx += toward.z * p.slip * 4.8;
    p.vz -= toward.x * p.slip * 4.8;
  } else pushAway(p, opponent, 3.2);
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
  response: number,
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
  } else speed += (desired - speed) * (1 - Math.exp(-response * dt));
  return speed;
}
export function footwork(m: Match, dirs: Direction[], dt: number) {
  const [a, b] = m.players;
  const origins = m.players.map((p) => ({ x: p.x, z: p.z }));
  for (const [i, p] of m.players.entries()) {
    const dir = dirs[i] ?? still;
    const line = relative(origins[i], origins[1 - i]);
    const magnitude = Math.hypot(dir.x, dir.z);
    const advance = magnitude
      ? (dir.x * line.x + dir.z * line.z) / magnitude
      : 0;
    // A light lead step can carry a jab forward. Power shots need a planted rear foot.
    const pace = !p.action
      ? 2.8 + 0.25 * Math.max(0, advance)
      : p.action === "Block"
        ? 1.37
        : p.action === "Jab"
          ? 1.28
          : p.action === "Dodge"
            ? 1
            : p.action === "Cross"
              ? 0.8
              : 0.46;
    const speed = p.stun ? 0 : pace / Math.max(1, magnitude);
    const response = p.stun ? 3 : p.action === "Dodge" ? 11 : 15;
    p.vx = axis(p.x, p.vx, speed * dir.x, dt, response);
    p.vz = axis(p.z, p.vz, speed * dir.z, dt, response);
    p.x += dt * p.vx;
    p.z += dt * p.vz;
  }
  // Resolve body contact symmetrically. A cornered boxer cannot be pushed through a post.
  for (let pass = 0; pass < 4; pass++) {
    const { x, z, d } = relative(a, b);
    if (d < 1.58) {
      // Inelastic contact cancels closing speed while leaving tangential
      // footwork free, so the fighters can pivot around one another.
      const impulse = Math.max(0, (a.vx - b.vx) * x + (a.vz - b.vz) * z) / 2;
      a.vx -= impulse * x;
      a.vz -= impulse * z;
      b.vx += impulse * x;
      b.vz += impulse * z;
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
  m.players.forEach((p, i) => (p.travel += relative(origins[i], p).d));
}
export function pushAway(target: Fighter, from: Fighter, force: number) {
  const { x, z } = relative(from, target);
  target.vx += force * x;
  target.vz += force * z;
}
