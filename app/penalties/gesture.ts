import { clamp, type Aim } from "./kick";
export type Stroke = { x: number; y: number; t: number };
// Normalized goal coordinates make a flick independent of pixel density.
export function flick(points: Stroke[], shoot: boolean): Aim | undefined {
  const a = points[0],
    b = points.at(-1);
  if (!b || !a || points.length < 2) return;
  const dy = a.y - b.y,
    dx = b.x - a.x;
  if (dy < 0.1 && Math.abs(dx) < 0.12) return;
  if (shoot && dy < 0.14) return;
  let arc = 0;
  for (const p of points) {
    const offset = p.x - a.x - dx * clamp((a.y - p.y) / Math.max(0.01, dy));
    if (Math.abs(offset) > Math.abs(arc)) arc = offset;
  }
  const speed = Math.hypot(dx * 1.9, dy) / Math.max(65, b.t - a.t);
  return {
    x: clamp((b.x - 0.5) * 7.44, -4.5, 4.5),
    y: clamp((1 - b.y) * 2.5, 0, 3.1),
    power: clamp(speed * 210, 0.2, 1),
    spin: shoot && Math.abs(arc) > 0.018 ? clamp(-arc * 4, -1, 1) : 0,
  };
}
