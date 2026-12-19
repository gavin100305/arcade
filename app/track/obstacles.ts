import { circuit } from "./circuit";

// Obstacles are measured along the centreline. Keep the racing line clear through blind bends.
const barriers = [
  { distance: 188, side: 1 },
  { distance: 276, side: -1 },
  { distance: 866, side: 1 },
  { distance: 935, side: -1 },
  { distance: 1230, side: 1 },
  { distance: 1300, side: -1 },
  { distance: 1840, side: -1 },
  { distance: 1920, side: 1 },
  { distance: 2510, side: 1 },
  { distance: 2570, side: -1 },
];

const blocks = barriers.flatMap(({ distance, side }) =>
  Array.from({ length: 4 }, (_, i) => ({
    d: distance + i * 1.2,
    x: side * (9 - i * 1.33),
    side,
    index: i,
  })),
);

const coast = { barriers, blocks };
const clear = { barriers: [], blocks: [] };
export function obstacles() {
  return circuit === "keys" ? coast : clear;
}
