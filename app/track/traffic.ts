import { circuit, length } from "./circuit";

// Constant spacing prevents overtakes from closing all four lanes.
// Reconstruct the same positions from race time on every screen.
export const flow = 15;
export const lanes = [-2.6, 7.3, 2.6, -7.3, 7.3, -2.6, -7.3, 2.6, -2.6, 2.6, 7.3, -7.3, 2.6, -7.3, -2.6, 7.3];
export function trafficDistance(index: number, seconds: number) {
  return 78 + (index * length) / lanes.length - flow * Math.max(0, seconds);
}

export function nearestTraffic(d: number, seconds: number) {
  const spacing = length / lanes.length;
  const n = Math.round((d - trafficDistance(0, seconds)) / spacing);
  const index = ((n % lanes.length) + lanes.length) % lanes.length;
  return { x: lanes[index], gap: trafficDistance(n, seconds) - d };
}

export function avoidTraffic(d: number, target: number, seconds: number) {
  if (circuit !== "city") return target;
  const { x, gap } = nearestTraffic(d, seconds);
  if (gap < -6 || gap > 83 || Math.abs(target - x) > 3.65) return target;
  return x - Math.sign(x) * 4.6;
}
