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
  [206, 33, -140],
  [228, 37, -173],
  [190, 40, -200],
  [86, 44, -224],
  [-25, 37, -211],
  [-87, 18, -147],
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
  [-165, 26, -156],
  [-186, 28, -116],
  [-145, 30, -86],
  [-166, 32, -55],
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
export const path = new CatmullRomCurve3(controls, true);
path.arcLengthDivisions = 4096;
export const length = path.getLength();
export const halfWidth = 10;
export function frame(metres: number) {
  const u = (((metres / length) % 1) + 1) % 1;
  const point = path.getPointAt(u);
  const forward = path.getTangentAt(u);
  const right = new Vector3(-forward.z, 0, forward.x).normalize();
  const turn = path.getTangentAt((u + 0.004) % 1).sub(path.getTangentAt((u + 0.996) % 1));
  right.applyAxisAngle(forward, Math.max(-0.14, Math.min(0.14, turn.dot(right) * 0.29)));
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
