import { circuit, length } from "./circuit";

// Constant spacing prevents overtakes from closing all four lanes.
// Reconstruct the same positions from race time on every screen.
export const flow = 15;
export const lanes = [
  -2.6, 7.3, 2.6, -7.3, 7.3, -2.6, -7.3, 2.6, -2.6, 2.6, 7.3, -7.3, 2.6, -7.3, -2.6, 7.3, 0, 6.9, -3.1, 2.8,
  -6.9, 1.2, 7, -2.8, 4.8, -6.2, -1.1, 6.8, -3.4, 2.8,
];
export function trafficDistance(index: number, seconds: number) {
  return 78 + (index * length) / lanes.length - flow * Math.max(0, seconds);
}

// The closest vehicle may already be behind. Look to the next row
// as soon as the previous one clears the back bumper.
export function nearestTraffic(d: number, seconds: number) {
  const spacing = length / lanes.length;
  const n = Math.ceil((d - 6 - trafficDistance(0, seconds)) / spacing);
  const index = ((n % lanes.length) + lanes.length) % lanes.length;
  return { x: lanes[index], gap: trafficDistance(n, seconds) - d };
}

export function avoidTraffic(d: number, target: number, seconds: number) {
  if (circuit !== "city") return target;
  const { x, gap } = nearestTraffic(d, seconds);
  if (gap < -6 || gap > 83 || Math.abs(target - x) > 3.65) return target;
  return x - (Math.sign(x) || 1) * 4.6;
}
