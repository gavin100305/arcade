import { circuit, length } from "./circuit";

// Constant spacing prevents overtakes from closing all four lanes.
// Reconstruct the same positions from race time on every screen.
export const flow = 15;
// Reserve clearance on both sides, even between traffic and the rail.
export const trafficWidth = 3.05;
export const trafficLength = 4.95;
export const lanes = [
  -2.6, 6.4, 2.6, -6.4, 6.4, -2.6, -6.4, 2.6, -2.6, 2.6, 6.4, -6.4, 2.6, -6.4, -2.6, 6.4, 0, 6.3, -3.1, 2.8,
  -6.3, 1.2, 6.4, -2.8, 4.8, -6.2, -1.1, 6.3, -3.4, 2.8,
];
export function trafficDistance(index: number, seconds: number) {
  return 78 + (index * length) / lanes.length - flow * Math.max(0, seconds);
}

// The closest vehicle may already be behind. Look to the next row
// as soon as the previous one clears the back bumper.
export function nearestTraffic(d: number, seconds: number, behind = 6) {
  const spacing = length / lanes.length;
  const n = Math.ceil((d - behind - trafficDistance(0, seconds)) / spacing);
  const index = ((n % lanes.length) + lanes.length) % lanes.length;
  return { x: lanes[index], gap: trafficDistance(n, seconds) - d };
}

export function avoidTraffic(d: number, target: number, seconds: number) {
  if (circuit !== "city") return target;
  const { x, gap } = nearestTraffic(d, seconds);
  if (gap < -6 || gap > 83 || Math.abs(target - x) > 3.65) return target;
  return x - (Math.sign(x) || 1) * 4.6;
}

// Scripted cameras can scrub or loop without stepping the physics engine.
// Ease out before the noses meet and return only after both tails clear.
export function tourLane(d: number, seconds: number) {
  if (circuit !== "city") return 0;
  const { x, gap } = nearestTraffic(d, seconds, 42);
  const clearance = Math.max(0, trafficWidth + .85 - Math.abs(x));
  const u = Math.min(1, Math.max(0, (Math.abs(gap) - 9) / 33));
  return -(Math.sign(x) || 1) * clearance * (1 - u * u * (3 - 2 * u));
}
