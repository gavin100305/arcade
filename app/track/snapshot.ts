import type { Vehicle } from "./physics";
import type { Pickup } from "./pickups";

export type Snapshot = {
  time: number;
  post: number;
  left: number | null;
  paused: boolean;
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
