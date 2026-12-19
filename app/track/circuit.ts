import type { TrackId } from "../../lib/pairing/lobby";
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
const pass = [
  [-145, 10, 110],
  [-68, 10, 110],
  [5, 14, 110],
  [80, 23, 112],
  [119, 27, 50],
  [164, 33, -12],
  [237, 40, -6],
  [235, 45, 65],
  [159, 51, 99],
  [195, 57, 154],
  [278, 52, 97],
  [347, 46, 88],
  [335, 48, 187],
  [230, 54, 239],
  [121, 63, 193],
  [36, 71, 223],
  [-70, 79, 258],
  [-218, 74, 219],
  [-365, 64, 120],
  [-384, 54, -15],
  [-315, 54, -75],
  [-229, 60, -35],
  [-158, 68, -88],
  [-241, 72, -143],
  [-338, 70, -183],
  [-289, 64, -257],
  [-154, 60, -271],
  [-34, 50, -184],
  [60, 46, -257],
  [198, 38, -253],
  [334, 32, -190],
  [358, 24, -92],
  [282, 17, -59],
  [183, 16, -116],
  [104, 22, -120],
  [23, 30, -55],
  [76, 31, 21],
  [-25, 26, 36],
  [-98, 18, -15],
  [-215, 10, 35],
  [-261, 9, 102],
];

// A flat-out start, high outside horseshoe, then a low canyon slalom.
const canyon = [
  [-130, 8, 192],
  [-10, 8, 192],
  [140, 10, 192],
  [270, 18, 192],
  [366, 28, 116],
  [370, 34, 0],
  [315, 39, -150],
  [221, 32, -241],
  [114, 25, -218],
  [34, 14, -96],
  [-74, 9, -101],
  [-166, 7, -233],
  [-301, 10, -236],
  [-389, 20, -121],
  [-351, 27, 1],
  [-226, 22, 45],
  [-105, 14, -4],
  [50, 10, 48],
  [191, 9, -46],
  [228, 10, 54],
  [127, 13, 105],
  [-10, 16, 110],
  [-184, 20, 73],
  [-312, 15, 115],
  [-300, 10, 194],
  [-218, 8, 192],
];
const routes = { keys: knots, kitsune: pass, canyon };
export function buildPath(id: TrackId) {
  const knots = routes[id];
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
  const radius = knots === pass ? 20 : 7;
  const weights = Array.from({ length: 2 * radius + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - radius) / (knots === pass ? 7 : 2.2)) ** 2),
  );
  const total = weights.reduce((sum, w) => sum + w, 0);
  const smooth = stations.map((_, i) =>
    weights.reduce(
      (p, w, j) => p.addScaledVector(stations[(i + j - radius + count) % count], w / total),
      new Vector3(),
    ),
  );
  const path = new CatmullRomCurve3(smooth, true);
  path.arcLengthDivisions = count * 6;
  return path;
}
// One active race per tab. Rendering, pickups and fixed-step physics all read
// the same bindings, including after a rematch on a different route.
export let circuit: TrackId = "keys";
export let path = buildPath(circuit);
export let length = path.getLength();
// The grid always fits four karts. Taper the approaches over 60 m so
// neither a rail nor an AI target jumps when entering a narrow section.
export function halfWidthAt(d: number) {
  if (circuit !== "kitsune") return 10;
  const m = ((d % length) + length) % length;
  const t = Math.max(
    0,
    Math.min(
      1,
      Math.max(Math.min(m - 65, 785 - m), Math.min(m - 1450, 2210 - m), Math.min(m - 2850, length - 80 - m)) /
        60,
    ),
  );
  return 10 - 3 * t * t * (3 - 2 * t);
}
export function frame(metres: number) {
  const u = (((metres / length) % 1) + 1) % 1;
  const point = path.getPointAt(u);
  const forward = path.getTangentAt(u);
  const right = new Vector3(-forward.z, 0, forward.x).normalize();
  const turn = path.getTangentAt((u + 0.004) % 1).sub(path.getTangentAt((u + 0.996) % 1));
  right.applyAxisAngle(
    forward,
    (circuit === "kitsune" ? 0.065 : circuit === "canyon" ? 0.32 : 0.14) * Math.tanh(turn.dot(right) * 2.1),
  );
  const up = right.clone().cross(forward);
  const at = (lateral = 0, height = 0) =>
    point.clone().addScaledVector(right, lateral).addScaledVector(up, height);
  return { point, forward, right, up, at };
}
function samplePath() {
  return Array.from({ length: Math.ceil(length / 2) }, (_, i) => frame((i * length) / Math.ceil(length / 2)));
}
export let samples = samplePath();
export function selectCircuit(next: TrackId) {
  if (circuit === next) return;
  circuit = next;
  path = buildPath(next);
  length = path.getLength();
  samples = samplePath();
}
export function clearance(x: number, z: number) {
  let min = Infinity;
  for (let i = 0; i < samples.length; i += 2) {
    const p = samples[i].point;
    min = Math.min(min, (x - p.x) ** 2 + (z - p.z) ** 2);
  }
  return Math.sqrt(min);
}
