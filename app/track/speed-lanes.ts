import { circuit, length } from "./circuit";

// Metres from the line and lateral centre. The paint and the fixed-step
// simulation use the same boundaries, including after the lap seam.
export const lanes = [
  { d: 105, x: 4.5 },
  { d: 540, x: -4.5 },
  { d: 1520, x: 4.5 },
  { d: 1815, x: -4.5 },
  { d: 2660, x: 4.5 },
];
export const laneLength = 36;
export const laneWidth = 5;

export function onSpeedLane(d: number, x: number) {
  if (circuit !== "canyon") return false;
  const m = Math.round((d - Math.floor(d / length) * length) * 1000) / 1000;
  return lanes.some(
    (lane) => m >= lane.d && m < lane.d + laneLength && Math.abs(x - lane.x) <= laneWidth / 2,
  );
}
