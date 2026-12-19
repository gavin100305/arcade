import { circuit, length } from "./circuit";

// Metres from the line and lateral centre. The paint and the fixed-step
// simulation use the same boundaries, including after the lap seam.
export const lanes = [
  { d: 145, x: 4.5 },
  { d: 565, x: -4.5 },
  { d: 1220, x: 4.5 },
  { d: 1770, x: -4.5 },
  { d: 2500, x: 4.5 },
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
