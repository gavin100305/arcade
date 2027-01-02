import { standingWater } from "./water-depth";
import { nearestTraffic, flow, avoidTraffic, trafficLength, trafficWidth } from "./traffic";
import { onSpeedLane } from "./speed-lanes";
import { slots } from "./start";
import type { Power } from "./pickups";
import { weather, circuit, length, samples, halfWidthAt } from "./circuit";
import { obstacles } from "./obstacles";

export const step = 1 / 120;
export type Input = { tilt?: boolean; steer: number; gas: boolean; brake: boolean; drift: boolean };
export type Impact = {
  kind: "kart" | "rail" | "block";
  d: number;
  x: number;
  strength: number;
  side: number;
};
export const idle: Input = { steer: 0, gas: false, brake: false, drift: false };
export function vehicle(d: number, x: number) {
  return {
    d,
    x,
    speed: 0,
    slide: 0,
    steer: 0,
    heading: 0,
    drift: 0,
    roll: 0,
    acceleration: 0,
    spin: 0,
    reverseDelay: 0,
    power: null as Power | null,
    remaining: 0,
  };
}
export type Vehicle = ReturnType<typeof vehicle>;
export function grid() {
  return slots.map(({ d, x }) => vehicle(d, x));
}
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
const approach = (v: number, target: number, rate: number) => v + (target - v) * (1 - Math.exp(-rate * step));
const wrap = (d: number) => d - Math.round(d / length) * length;

// Frenet coordinates keep the two decks of a crossing physically separate.
// Cache signed curvature, incline and bank at each station for fixed-step updates.
const profile = () =>
  samples.map((s, i) => {
    const ahead = samples[(i + 1) % samples.length],
      behind = samples[(i + samples.length - 1) % samples.length];
    return {
      curve: (s.right.dot(ahead.forward.clone().sub(behind.forward)) * samples.length) / (2 * length),
      grade: s.forward.y,
      bank: s.right.y,
    };
  });
let stations = samples,
  road = profile();
export function surface(d: number) {
  if (stations !== samples) {
    stations = samples;
    road = profile();
  }
  const t = ((((d % length) + length) % length) * road.length) / length;
  const i = Math.floor(t),
    a = road[i],
    b = road[(i + 1) % road.length],
    u = t - i;
  return {
    curve: a.curve + (b.curve - a.curve) * u,
    grade: a.grade + (b.grade - a.grade) * u,
    bank: a.bank + (b.bank - a.bank) * u,
  };
}
function rival(car: Vehicle, id: number, seconds: number) {
  let target = (slots[id].x * halfWidthAt(car.d + 26)) / 10,
    speed = 31 + id * 2 + (car.power === "Boost" ? 8 : 0);
  if (circuit === "canyon") {
    speed += 6;
    if (onSpeedLane(car.d, car.x)) speed += 13;
  }
  const traction = weather === "rain" && car.power !== "Grip" ? .63 : 1;
  for (let ahead = 0; ahead <= 72; ahead += 6) {
    const bend = Math.abs(surface(car.d + ahead).curve);
    speed = Math.min(speed, Math.sqrt(traction * ((circuit === "canyon" ? 16 : 13) / (bend + 0.0001) + 2 * 10 * ahead)));
  }
  for (const barrier of obstacles().barriers) {
    const ahead = wrap(barrier.distance - car.d);
    if (ahead > -10 && ahead < 50 && target * barrier.side > 0) target *= Math.max(0, (ahead - 14) / 36);
  }
  return { target: avoidTraffic(car.d, target, seconds), speed };
}
function integrate(car: Vehicle, input: Input, id: number, seconds: number) {
  car.remaining = Math.max(0, car.remaining - step);
  if (!car.remaining) car.power = null;
  const boost = car.power === "Boost",
    grippy = car.power === "Grip";
  const { curve, grade, bank } = surface(car.d);
  const ai = id ? rival(car, id, seconds) : null;
  const v = car.speed,
    abs = Math.abs(v);
  const steer = ai ? clamp((ai.target - car.x) * 0.32 - car.slide * 0.12, 1) : input.steer;
  // Tilt is already progressive and filtered on the phone. Keep the longer
  // ramp for digital arrows without applying it twice to analog corrections.
  const steeringRate =
    !ai && input.tilt
      ? steer
        ? 20
        : 26
      : !steer
        ? 15
        : steer * car.steer < 0
          ? 16
          : 10 - Math.min(3, abs * 0.1);
  car.steer = approach(car.steer, steer, steeringRate);
  const handbrake = !ai && input.drift && abs > 7;
  car.drift = approach(car.drift, handbrake ? 1 : 0, handbrake ? 7 : 4.5);
  const margin = halfWidthAt(car.d) - Math.abs(car.x);
  // Leave low-speed manoeuvres predictable. Wet tyres lose lateral grip
  // progressively, and the Grip pickup restores dry handling.
  const wet = weather === "rain" && !grippy ? Math.min(1, abs / 16) : 0;
  const lift = wet * Math.min(1, Math.max(0, (abs - 10) / 18));
  const left = lift && standingWater(car.d + 1, car.x - 1.28) * lift;
  const right = lift && standingWater(car.d + 1, car.x + 1.28) * lift;
  const film = (left + right) * .5;
  const grip = (margin < 1 ? 0.74 : 1) * (grippy ? 1.35 : 1);
  const drag = 0.0048 * v * abs;
  let thrust = 0;
  if (ai) thrust = Math.max(-14, Math.min(5.5 + id * 0.47, (ai.speed - v) * 2.4));
  else if (input.brake) {
    car.reverseDelay = v > 0.1 ? 0 : car.reverseDelay + step;
    thrust = v > 0.1 ? -Math.min(18, 13 + v * 0.25) : car.reverseDelay > 0.35 ? -5 : 0;
  } else {
    car.reverseDelay = 0;
    if (input.gas) thrust = v < 0 ? 16 : 10.8 - abs * 0.068;
  }
  if (thrust > 0 && v > 0 && onSpeedLane(car.d, car.x)) thrust += 19;
  if (boost && thrust > 0) thrust += 9;
  if (thrust * v < 0) thrust *= 1 - .34 * wet - .22 * film;
  const resistance = drag + v * film * .115 + Math.sign(v) * (0.8 + car.drift * 3.7 + Math.abs(car.steer) * abs * 0.045);
  let acceleration = thrust * Math.min(1, grip) - resistance - 9.81 * grade;
  // The painted shoulders on the pass are rough. Drag scales with speed
  // and tyre overlap, so a sustained wall ride costs more than a brief touch.
  if (circuit === "kitsune" && !grippy) acceleration -= v * Math.max(0, 1.65 - margin) * 0.3;
  if (circuit === "city" && !grippy) acceleration -= v * Math.max(0, 1.35 - margin) * .43;
  if (circuit === "canyon" && !grippy) acceleration -= v * Math.max(0, 1.4 - margin) * 0.24;
  if (!boost && v > 45) acceleration -= 6;
  if (!thrust && abs < 0.12) acceleration = 0;
  car.speed = Math.min(56, Math.max(-7, v + acceleration * step));
  if ((!thrust && abs < 0.12) || (input.brake && !ai && v > 0 && car.speed < 0.12)) car.speed = 0;
  car.acceleration = approach(car.acceleration, acceleration, 9);
  // Steering requests a slip angle. A finite lateral force budget must both
  // turn the kart around the bend and change its velocity across the road.
  const radiusScale = Math.max(0.43, 1 - curve * car.x);
  const centrifugal = (v * v * curve) / radiusScale + 9.81 * bank * Math.min(1, abs);
  const desired = car.steer * Math.min(10, abs * 0.56) * Math.sign(v);
  const available =
    (19.5 - 5.5 * car.drift) * grip * (1 - .32 * wet - .23 * film) * (1 - 0.17 * Math.min(1, Math.max(0, -acceleration - 6) / 12));
  const force = clamp(
    (desired - car.slide) * (7 - 4.5 * car.drift) * (1 - .53 * wet - .22 * film) +
      centrifugal * (ai ? 1 : grippy ? 0.9 : circuit === "keys" ? 0.64 : 0.38),
    available,
  );
  car.slide = clamp(car.slide + (force - centrifugal + (right - left) * 5.5) * step, Math.min(14, abs * 0.72 + 2));
  car.roll = approach(car.roll, force / available, 8);
  car.heading = approach(
    car.heading,
    clamp(Math.atan2(car.slide * Math.sign(v), abs + 4), 0.45) + car.steer * (0.09 + .14 * wet + .12 * film + car.drift * 0.44),
    10,
  );
  const travel = v * step * Math.cos(car.heading * 0.75);
  car.spin += travel;
  car.d += travel / radiusScale;
  car.x += car.slide * step;
}
function absorb(car: Vehicle, strength: number) {
  if (car.power !== "Shield" || strength < 2.1) return false;
  car.power = null;
  car.remaining = 0;
  return true;
}
function contact(a: Vehicle, b: Vehicle) {
  const gap = wrap(b.d - a.d),
    dx = b.x - a.x;
  // Rounded chassis ends allow glancing blows to become side-by-side contact.
  const dz = gap - clamp(gap, 1.38);
  const distance = Math.hypot(dx, dz);
  if (distance >= 2.58) return;
  const nx = distance ? dx / distance : 1,
    nz = distance ? dz / distance : 0;
  const overlap = (2.58 - distance) * 0.5;
  a.x -= overlap * nx;
  b.x += overlap * nx;
  a.d -= overlap * nz;
  b.d += overlap * nz;
  const closing = (a.slide - b.slide) * nx + (a.speed - b.speed) * nz;
  if (closing <= 0) return;
  const shieldA = absorb(a, closing),
    shieldB = absorb(b, closing);
  const impulse = closing * 0.68;
  const pushA = shieldA ? 0 : impulse * (shieldB ? 1.6 : 1);
  const pushB = shieldB ? 0 : impulse * (shieldA ? 1.6 : 1);
  a.speed -= pushA * nz;
  b.speed += pushB * nz;
  a.slide -= pushA * nx;
  b.slide += pushB * nx;
  return { d: a.d + gap * 0.5, x: (a.x + b.x) * 0.5, strength: closing, side: nx, kind: "kart" as const };
}
function boundaries(c: Vehicle, seconds: number) {
  let hit: Impact | undefined;
  if (circuit === "city") {
    const { x, gap } = nearestTraffic(c.d, seconds);
    const offset = c.x - x;
    if (Math.abs(gap) < trafficLength && Math.abs(offset) < trafficWidth) {
      // Preserve the side of contact. Only a perfectly centred strike
      // needs a tie-break towards the middle of the road.
      const side = Math.sign(offset) || -Math.sign(x) || 1;
      const strength = Math.max(0, c.speed + flow);
      const saved = absorb(c, strength);
      c.x = x + side * (trafficWidth + .04);
      c.slide = side * (saved ? 3 : 6);
      if (!saved) c.speed *= .35;
      hit = { kind: "block", d: c.d + gap, x, strength, side: -side };
    }
  }
  for (const block of obstacles().blocks) {
    const dz = wrap(c.d - block.d),
      dx = c.x - block.x;
    if (Math.abs(dz) > 3.2 || Math.abs(dx) > 2.13) continue;
    const rx = dx - clamp(dx, 0.775),
      rz = dz - clamp(dz, 1.85);
    const r = Math.hypot(rx, rz);
    if (r >= 1.29) continue;
    const nx = r ? rx / r : -block.side,
      nz = r ? rz / r : 0;
    c.x += (1.29 - r) * nx;
    c.d += (1.29 - r) * nz;
    const closing = -(c.speed * nz + c.slide * nx);
    if (closing <= 0) continue;
    // A shield redirects a block strike toward the open lane. Solid objects stay solid.
    const saved = absorb(c, closing);
    c.speed += closing * (saved ? 1 : 1.24) * nz;
    c.slide += closing * 1.24 * nx;
    if (saved) c.slide = -block.side * Math.max(8, Math.abs(c.slide));
    if (!hit || closing > hit.strength)
      hit = { kind: "block", d: block.d, x: block.x, strength: closing, side: block.side };
  }
  const side = Math.sign(c.x);
  const edge = halfWidthAt(c.d);
  if (Math.abs(c.x) > edge - 0.24) {
    c.x = side * (edge - 0.24);
    const closing = c.slide * side;
    if (closing > 0) {
      c.slide *= -0.42;
      // A hard strike against the pass walls scrubs forward momentum.
      // Keep glancing touches gentle so a small correction is enough.
      if (!absorb(c, closing)) {
        const loss =
          circuit !== "keys"
            ? Math.min(0.84, closing * 0.04 + Math.max(0, closing - 1.5) * 0.09)
            : Math.min(0.35, closing * 0.033);
        c.speed *= 1 - loss;
      }
      hit = { kind: "rail", d: c.d, x: side * (edge + 1), strength: closing, side };
    }
  }
  return hit;
}
export function tick(cars: Vehicle[], input: Input | Input[], impact?: (i: number, hit: Impact) => void, seconds = 0) {
  cars.forEach((car, i) => (Array.isArray(input) ? integrate(car, input[i], 0, seconds) : integrate(car, input, i, seconds)));
  let hit: Impact | undefined;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const bump = contact(cars[i], cars[j]);
      if (bump && impact) {
        impact(i, bump);
        impact(j, { ...bump, side: -bump.side });
      }
      if (i === 0 && bump && bump.strength > (hit?.strength ?? 0)) hit = bump;
    }
  }
  cars.forEach((car, i) => {
    const bump = boundaries(car, seconds);
    if (bump) impact?.(i, bump);
    if (i === 0 && bump && bump.strength > (hit?.strength ?? 0)) hit = bump;
  });
  return hit;
}

// Return to a clear stretch behind the last contact without advancing a lap.
export function recover(cars: Vehicle[], index = 0) {
  const player = cars[index];
  for (let back = 0; back < 100; back += 6) {
    const d = player.d - back;
    if (cars.every((c) => c === player || Math.abs(wrap(c.d - d)) > 5)) {
      Object.assign(player, vehicle(d, 0));
      return;
    }
  }
}
