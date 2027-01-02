import type { RaceMode, TrackId } from "../../lib/pairing/lobby";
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

// The first valley passes below the ridge straight. The final chicane
// doubles back across the west bowl on two separate decks.
const canyon = [
  [-185, 11, 62],
  [-110, 11, 62],
  [-15, 11, 62],
  [82, 5, 62],
  [156, 4, 67],
  [215, 16, 142],
  [187, 28, 223],
  [278, 41, 257],
  [367, 58, 179],
  [372, 72, 69],
  [281, 78, 1],
  [158, 70, 14],
  [114, 62, -78],
  [246, 46, -98],
  [368, 31, -169],
  [307, 16, -260],
  [180, 7, -256],
  [75, 10, -206],
  [42, 27, -101],
  [7, 45, 0],
  [-24, 59, 110],
  [-66, 68, 232],
  [-175, 62, 252],
  [-162, 50, 140],
  [-246, 39, 144],
  [-319, 23, 232],
  [-388, 15, 156],
  [-337, 7, 49],
  [-350, 8, -95],
  [-320, 26, -210],
  [-205, 44, -260],
  [-84, 53, -223],
  [-135, 62, -114],
  [-282, 65, -92],
  [-399, 55, -94],
  [-413, 46, 17],
  [-334, 35, 18],
  [-261, 23, -33],
  [-226, 14, 61],
];
// Broadway chicane, paired switchbacks, harbour crossing and the depot esses.
const city = [
  [-150,4,260],[120,4,260],[160,4,260],[214,5,172],[284,6,275],
  [390,7,260],[390,8,101],[285,9,96],[170,11,118],[164,12,16],
  [306,14,25],[386,15,-30],[347,19,-139],[175,20,-93],[122,20,-184],
  [311,19,-225],[333,16,-314],[205,15,-314],[-212,15,-314],
  [-363,11,-314],[-360,7,-193],[-232,4,-198],[-170,4,-113],
  [-293,4,-52],[-385,4,-103],[-406,4,55],[-300,4,114],
  [-181,4,42],[-119,4,132],[-288,4,187],[-294,4,260],
];
const routes = { keys: knots, kitsune: pass, canyon, city };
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
  const radius = id === "keys" ? 7 : 20;
  const weights = Array.from({ length: 2 * radius + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - radius) / (id === "keys" ? 2.2 : 7)) ** 2),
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
  if (circuit === "keys" || circuit === "city") return 10;
  const m = ((d % length) + length) % length;
  if (circuit === "canyon") {
    // Flare out for overtaking on the straights and pinch into the esses.
    const t = Math.max(
      0,
      Math.min(
        1,
        Math.max(
          Math.min(m - 930, 1410 - m),
          Math.min(m - 2030, 2580 - m),
          Math.min(m - 3020, length - 70 - m),
        ) / 55,
      ),
    );
    return 10 - 2 * t * t * (3 - 2 * t);
  }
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
    (circuit === "city" ? 0 : circuit === "kitsune" ? 0.065 : circuit === "canyon" ? 0.245 : 0.14) * Math.tanh(turn.dot(right) * 2.1),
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
export let weather: RaceMode = "day";
export function selectCircuit(next: TrackId, mode: RaceMode = "day") {
  weather = mode;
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
