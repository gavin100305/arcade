import type { Pad } from "./shared";

export type Key = "left" | "right" | "gas" | "drift" | "brake" | "recover";
export type Sensitivity = "Smooth" | "Normal" | "Quick";
export const ranges = { Smooth: 42, Normal: 31, Quick: 22 };

// Project vertical onto the phone's glass. The neutral sample cancels the
// screen orientation, including the rotated layout on portrait-locked phones.
export function roll(beta: number | null, gamma: number | null) {
  if (beta === null || gamma === null || !Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  const rad = Math.PI / 180;
  const x = Math.cos(beta * rad) * Math.sin(gamma * rad),
    y = Math.sin(beta * rad);
  if (Math.hypot(x, y) < 0.24) return null;
  return Math.atan2(x, y) / rad;
}
export function steering(angle: number, neutral: number, response: Sensitivity) {
  const delta = ((angle - neutral + 540) % 360) - 180;
  const amount = Math.max(0, Math.abs(delta) - 3);
  return amount === 0 ? 0 : Math.sign(delta) * Math.min(1, amount / (ranges[response] - 3));
}

// Follow deliberate motion quickly, damp small fluctuations around a held
// position, and use elapsed time so 30 Hz and 60 Hz samples feel alike.
export function filterTilt(current: number, target: number, elapsed: number) {
  const delta = target - current;
  const motion = Math.min(1, Math.abs(delta) / 0.16);
  const tau = target === 0 ? 12 : 42 - motion * 30;
  const next = current + delta * -Math.expm1(-Math.min(40, Math.max(0, elapsed)) / tau);
  return Math.abs(next - target) < 0.009 ? target : next;
}

export function controls(held: Iterable<Key>, tilt: number | null, automatic: boolean): Pad {
  const keys = new Set(held);
  const brake = keys.has("brake");
  const drift = keys.has("drift") && !brake;
  return {
    ...(tilt !== null && { tilt: true }),
    steer: tilt ?? Number(keys.has("right")) - Number(keys.has("left")),
    gas: !brake && (automatic || keys.has("gas") || drift),
    brake,
    drift,
    recover: keys.has("recover"),
  };
}
export type ControlFrame = [number, boolean, boolean, boolean, boolean, boolean, true?];
export function validFrame(v: unknown): v is ControlFrame {
  return (
    Array.isArray(v) &&
    (v.length === 6 || (v.length === 7 && v[6] === true)) &&
    Number.isFinite(v[0]) &&
    Math.abs(v[0]) <= 1 &&
    v.slice(1).every((b) => typeof b === "boolean")
  );
}
