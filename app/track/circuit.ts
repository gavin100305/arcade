import { CatmullRomCurve3, Vector3 } from "three";

// Metres, Y up. The three crossings have independent upper and lower decks.
const knots = [
  [-145, 6, 110],
  [-48, 6, 110],
  [55, 6, 110],
  [106, 9, 105],
  [139, 13, 84],
  [172, 18, 112],
  [194, 24, 165],
  [279, 32, 145],
  [320, 26, 60],
  [264, 12, 0],
  [213, 9, -18],
  [177, 7, 35],
  [101, 8, 0],
  [85, 22, -92],
  [140, 28, -125],
  [203, 33, -133],
  [231, 37, -174],
  [190, 40, -209],
  [86, 44, -224],
  [-25, 34, -211],
  [-87, 21, -147],
  [-40, 12, -65],
  [12, 23, 0],
  [12, 34, 110],
  [-45, 28, 205],
  [-168, 15, 215],
  [-252, 9, 172],
  [-310, 6, 80],
  [-272, 7, -10],
  [-304, 15, -78],
  [-282, 19, -121],
  [-230, 24, -183],
  [-164, 26, -158],
  [-176, 28, -115],
  [-150, 30, -83],
  [-175, 32, -48],
  [-240, 35, -32],
  [-331, 28, 0],
  [-367, 23, 75],
  [-315, 22, 110],
  [-225, 11, 110],
];
// Round the control polygon before sampling. This keeps the inside kerb from folding at the apex.
let controls = knots.map((p) => new Vector3(...p));
for (let i = 0; i < 3; i++)
  controls = controls.flatMap((p, j) => {
    const next = controls[(j + 1) % controls.length];
    return [p.clone().lerp(next, 0.25), p.clone().lerp(next, 0.75)];
  });
// Smooth in metres instead of control-point space so varying knot spacing does
// not produce a sudden steering change between the esses and the long straights.
const guide = new CatmullRomCurve3(controls, true);
guide.arcLengthDivisions = 8192;
const count = Math.ceil(guide.getLength() / 2);
const stations = guide.getSpacedPoints(count).slice(0, -1);
const weights = Array.from({ length: 15 }, (_, i) => Math.exp(-0.5 * ((i - 7) / 2.2) ** 2));
const total = weights.reduce((sum, w) => sum + w, 0);
const smooth = stations.map((_, i) =>
  weights.reduce((p, w, j) => p.addScaledVector(stations[(i + j - 7 + count) % count], w / total), new Vector3()),
);
export const path = new CatmullRomCurve3(smooth, true);
path.arcLengthDivisions = count * 6;
export const length = path.getLength();
export const halfWidth = 10;
export function frame(metres: number) {
  const u = (((metres / length) % 1) + 1) % 1;
  const point = path.getPointAt(u);
  const forward = path.getTangentAt(u);
  const right = new Vector3(-forward.z, 0, forward.x).normalize();
  const turn = path.getTangentAt((u + 0.004) % 1).sub(path.getTangentAt((u + 0.996) % 1));
  right.applyAxisAngle(forward, 0.14 * Math.tanh(turn.dot(right) * 2.1));
  const up = right.clone().cross(forward);
  const at = (lateral = 0, height = 0) =>
    point.clone().addScaledVector(right, lateral).addScaledVector(up, height);
  return { point, forward, right, up, at };
}
export const samples = Array.from({ length: Math.ceil(length / 2) }, (_, i) =>
  frame((i * length) / Math.ceil(length / 2)),
);
export function clearance(x: number, z: number) {
  let min = Infinity;
  for (let i = 0; i < samples.length; i += 2) {
    const p = samples[i].point;
    min = Math.min(min, (x - p.x) ** 2 + (z - p.z) ** 2);
  }
  return Math.sqrt(min);
}
