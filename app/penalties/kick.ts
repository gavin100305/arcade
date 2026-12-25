// Metres, seconds. Both controllers see the goal from the spot (+Z).
export type Aim = { x: number; y: number; power: number; spin: number };
export type Outcome = "Goal" | "Saved" | "Wide" | "Over" | "Post" | "Crossbar";
export type Point = { x: number; y: number; z: number };
export type Play = { shot: Aim; dive: Aim; result: Outcome };
export type Shootout = {
  turn: number;
  locked: boolean[];
  results: Outcome[];
  last?: Play;
  past?: Play[];
  winner?: number;
};
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(n, hi));
export const centre: Aim = { x: 0, y: 1.12, power: 0.64, spin: 0 };
export const radius = 0.11,
  step = 1 / 480;
export function validAim(a: unknown): a is Aim {
  if (!a || typeof a !== "object") return false;
  const { x, y, power, spin } = a as Aim;
  return (
    [x, y, power, spin].every(Number.isFinite) &&
    Math.abs(x) <= 4.5 &&
    y >= 0 &&
    y <= 3.1 &&
    power >= 0 &&
    power <= 1 &&
    Math.abs(spin) <= 1
  );
}
export function score(results: Outcome[]) {
  const goals = [0, 0];
  results.forEach((r, i) => {
    if (r === "Goal") goals[i % 2]++;
  });
  return goals;
}
export function victor(results: Outcome[]) {
  const [a, b] = score(results),
    n = results.length;
  if (n >= 10) return n % 2 || a === b ? undefined : a > b ? 0 : 1;
  if (a > b + 5 - Math.floor(n / 2)) return 0;
  if (b > a + 5 - Math.ceil(n / 2)) return 1;
}
export function opponent(shooting: boolean, level: string, rand = Math.random): Aim {
  const skill = level === "Champion" ? 1 : level === "Pro" ? 0.65 : 0.25;
  const side = rand() < 0.5 ? -1 : 1;
  return shooting
    ? {
        x: side * (0.5 + skill * 1.6 + rand() * (3.9 - skill * 2.55)),
        y: 0.17 + rand() * (2.65 - skill * 0.74),
        power: 0.38 + skill * 0.32 + rand() * 0.22,
        spin: (rand() - 0.5) * 0.7,
      }
    : { x: side * rand() * (2.9 + skill * 0.52), y: 0.28 + rand() * 1.84, power: skill, spin: 0 };
}
// The contact volumes travel with the dive. A faster strike leaves less
// time to reach a corner. Standing still protects the centre with the body.
export function reach(dive: Aim, t: number) {
  const u = clamp((t + 0.085) / (0.59 - 0.115 * dive.power));
  const f = u * u * (3 - 2 * u);
  return { x: clamp(dive.x, -3.42, 3.42) * f, y: 1.08 + (clamp(dive.y, 0.22, 2.32) - 1.08) * f };
}
export function simulate(shot: Aim, dive: Aim) {
  const speed = 15 + shot.power * 17;
  const duration = (11 / speed) * 1.066;
  let vx = (shot.x / 11) * speed,
    vy = ((shot.y - radius + 4.905 * duration ** 2) * speed) / 11,
    vz = -speed;
  const kmh = Math.round(Math.hypot(vx, vy, vz) * 3.6);
  let x = 0,
    y = radius,
    z = 11;
  const path: Point[] = [{ x, y, z }];
  let frame: "Post" | "Crossbar" | undefined;
  const friction = 0.985;
  let result: Outcome | undefined,
    impact = 0,
    net = 0;
  function decide(value: Outcome, t: number) {
    result = value;
    impact = t;
  }
  for (let i = 1; i <= 3840 && (!result || i <= 960 || i * step < impact + 1); i++) {
    const t = i * step;
    const drag = 0.012 * Math.hypot(vx, vy, vz);
    vx += (-drag * vx + 0.019 * shot.spin * vz * vz) * step;
    vy += (-9.81 - drag * vy) * step;
    vz -= drag * vz * step;
    const prev = { x, y, z };
    x += vx * step;
    y += vy * step;
    z += vz * step;
    if (y < radius) {
      y = radius;
      vy = Math.abs(vy) * 0.49;
      vx *= friction;
      vz *= friction;
    }
    if (!result && z <= 0.88 && prev.z >= 0.24) {
      // Include both faces of the interception zone, even at maximum speed.
      const from = clamp((prev.z - 0.88) / (prev.z - z)),
        to = clamp((prev.z - 0.24) / (prev.z - z));
      for (const u of [from, (from + to) / 2, to]) {
        const px = prev.x + (x - prev.x) * u,
          py = prev.y + (y - prev.y) * u;
        const hand = reach(dive, t - step * (1 - u));
        const stretch = Math.min(1, Math.abs(hand.x) / 1.4);
        const torso = hand.x * 0.64;
        const chest = 1 + (hand.y - 1) * 0.68;
        const hands = Math.hypot((px - hand.x) / 0.54, (py - hand.y) / 0.48);
        const body = Math.hypot(
          (px - torso) / (0.48 + stretch * 0.44),
          (py - chest) / (0.99 - stretch * 0.52),
        );
        if (Math.min(hands, body) <= 1) {
          x = px;
          y = py;
          z = prev.z + (z - prev.z) * u;
          decide("Saved", t - step * (1 - u));
          vz = Math.abs(vz) * 0.37;
          vy = 2.7 + Math.abs(vy) * 0.3;
          vx += Math.sign(x - hand.x) * 3;
          break;
        }
      }
    }
    if (!result && Math.abs(z) <= 0.17) {
      const joint = Math.abs(x) > 3.72 && y > 2.5 && Math.hypot(Math.abs(x) - 3.72, y - 2.5, z) <= 0.17;
      if (joint) {
        decide("Post", t);
        vz = Math.abs(vz) * 0.55;
        vx *= 1.2;
        vy *= 0.72;
      }
      const post = Math.hypot(Math.abs(x) - 3.72, z) <= 0.17 && y <= 2.5;
      const bar = Math.hypot(y - 2.5, z) <= 0.17 && Math.abs(x) <= 3.72;
      if (post || bar) {
        frame = post ? "Post" : "Crossbar";
        // Resolve the normal component against the cylindrical frame.
        const offset = post ? x - Math.sign(x) * 3.72 : y - 2.5;
        const normal = Math.hypot(offset, z) || 1;
        const impulse = 1.68 * Math.min(0, ((post ? vx : vy) * offset + vz * z) / normal);
        if (post) vx -= (impulse * offset) / normal;
        else vy -= (impulse * offset) / normal;
        vz -= (impulse * z) / normal;
        if (vz >= 0 || (post ? Math.abs(x) > 3.72 : y > 2.5)) decide(post ? "Post" : "Crossbar", t);
      }
    }
    if (!result && z <= -radius) decide(Math.abs(x) > 3.66 ? "Wide" : y > 2.44 ? "Over" : "Goal", t);
    if (!result && frame && y === radius && vy < 9.81 * step) {
      // From now on every step touches turf. Bound the entire remaining
      // travel, including curl, so even a last millimetre over the line counts.
      const speed = Math.hypot(vx, vz);
      const decay = friction * (1 + 0.019 * speed * step);
      if (decay < 1 && (speed * step) / (1 - decay) < z + radius) decide(frame, t);
    }
    if (result === "Goal") {
      if (z < -1.55) {
        if (!net) net = t;
        z = -1.55;
        vz = Math.abs(vz) * 0.14;
        vx *= 0.4;
        vy *= 0.32;
      }
      if (Math.abs(x) > 3.59) {
        x = Math.sign(x) * 3.59;
        vx *= -0.24;
      }
      if (y > 2.33) {
        y = 2.33;
        vy = -Math.abs(vy) * 0.3;
      }
    }

    path.push({ x, y, z });
  }
  return { result: result ?? frame ?? "Wide", path, kmh, impact: impact || (path.length - 1) * step, net };
}
export function sample(path: Point[], time: number) {
  const i = clamp(time / step, 0, path.length - 1),
    a = path[Math.floor(i)],
    b = path[Math.ceil(i)],
    u = i % 1;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u };
}
