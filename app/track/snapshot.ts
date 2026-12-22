import type { Vehicle } from "./physics";
import type { Pickup } from "./pickups";

export type Snapshot = {
  time: number;
  post: number;
  left: number | null;
  paused: boolean;
  countdown?: number;
  waiting: boolean;
  cars: Vehicle[];
  times: (number | null)[];
  completed: number[];
  items: [number, Pickup["kind"], number][];
  hits: [number, string][];
};
export type Feed = {
  remote: boolean;
  localInputs?: Set<number>;
  frame?: Snapshot;
  capture?: () => Snapshot;
  loaded: boolean;
  results?: boolean;
  paused: boolean;
  countdown?: number;
  waiting: boolean;
};
const fields = [
  "d",
  "x",
  "speed",
  "slide",
  "steer",
  "heading",
  "drift",
  "roll",
  "acceleration",
  "spin",
  "reverseDelay",
  "remaining",
] as const;
const finite = (value: unknown) => typeof value === "number" && Math.abs(value) < 1e7;
const power = (value: unknown) => value === "Boost" || value === "Grip" || value === "Shield";
export function validSnapshot(value: unknown): value is Snapshot {
  if (!value || typeof value !== "object") return false;
  const s = value as Snapshot;
  if (!Array.isArray(s.cars) || s.cars.length < 2 || s.cars.length > 4) return false;
  const n = s.cars.length;
  return (
    finite(s.time) &&
    finite(s.post) &&
    (s.left === null || finite(s.left)) &&
    typeof s.paused === "boolean" &&
    (s.countdown === undefined || s.countdown === 0 ||
      (s.paused && [1, 2, 3].includes(s.countdown))) &&
    typeof s.waiting === "boolean" &&
    s.cars.every((c) => c && fields.every((k) => finite(c[k])) && (c.power === null || power(c.power))) &&
    Array.isArray(s.times) &&
    s.times.length === n &&
    s.times.every((t) => t === null || finite(t)) &&
    (s.left !== 0 || s.times.some((t) => t !== null)) &&
    Array.isArray(s.completed) &&
    s.completed.length === n &&
    s.completed.every(finite) &&
    Array.isArray(s.hits) &&
    s.hits.length === n &&
    s.hits.every((h) => Array.isArray(h) && finite(h[0]) && typeof h[1] === "string") &&
    Array.isArray(s.items) &&
    s.items.every((p) => Array.isArray(p) && finite(p[0]) && power(p[1]) && finite(p[2]))
  );
}

// A common starting layout keeps fixed pickup locations out of the wire format.
export function seeded(id: string) {
  let state = 1;
  for (const ch of id) state = (Math.imul(31, state) + ch.charCodeAt(0)) | 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Keep the frequent peer updates small enough to avoid fragmenting a typical
// race frame. Positions use millimetres. Finish times retain full precision.
const kinds = ["Boost", "Grip", "Shield"] as const;
export function packFrame(frame: Snapshot) {
  return {
    ...frame,
    cars: frame.cars.map((car) => [car.power, ...fields.map((key) => Math.round(car[key] * 1000))]),
    // Guest renderers need only the lane, power and whether the pickup is live.
    items: frame.items.map(
      ([x, kind, cooldown]) => (Math.round(x * 10) + 100) * 10 + kinds.indexOf(kind) * 2 + Number(cooldown > 0),
    ),
  };
}

export function unpackFrame(value: unknown): Snapshot | undefined {
  if (!value || typeof value !== "object") return;
  const packed = value as ReturnType<typeof packFrame>;
  if (!Array.isArray(packed.cars) || packed.cars.length > 4 || !Array.isArray(packed.items)) return;
  const cars: Vehicle[] = [];
  for (const row of packed.cars) {
    if (!Array.isArray(row) || row.length !== fields.length + 1) return;
    const car = {} as Vehicle;
    const kind = row[0];
    if (kind !== null && !power(kind)) return;
    car.power = kind;
    for (const [i, key] of fields.entries()) {
      const num = row[i + 1];
      if (typeof num !== "number" || !Number.isSafeInteger(num)) return;
      car[key] = num / 1000;
    }
    cars.push(car);
  }
  const items: Snapshot["items"] = [];
  for (const code of packed.items) {
    if (!Number.isInteger(code) || code < 0 || code > 2005 || code % 10 > 5) return;
    items.push([(Math.floor(code / 10) - 100) / 10, kinds[Math.floor((code % 10) / 2)], code % 2]);
  }
  const frame = { ...packed, cars, items };
  return validSnapshot(frame) ? frame : undefined;
}
