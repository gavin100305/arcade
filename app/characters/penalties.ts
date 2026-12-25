import { MathUtils, Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import type { Robot } from "./robot";

export const squad = {
  flare: { name: "Flare", number: "09", color: "#f33625", suit: 0x382421, style: "Power" },
  volley: { name: "Volley", number: "11", color: "#ffcb25", suit: 0xfffaf0, style: "Hop" },
  mitts: { name: "Mitts", number: "01", color: "#ff8934", suit: 0x423531, style: "High catch" },
  onyx: { name: "Onyx", number: "13", color: "#373538", suit: 0xbeb8af, style: "Low save" },
} as const;
export type Player = keyof typeof squad;
export const shots = ["Power", "Hop", "Stutter", "Chip", "Curve"] as const;
const dives = {
  "Dive left": -1, "Dive right": 1,
  "Low dive left": -1, "Low dive right": 1,
  "Jump save": 0,
} as const;
type Dive = keyof typeof dives;
export function isDive(move: string | null): move is Dive {
  return move !== null && Object.hasOwn(dives, move);
}
export function diveSide(move: Dive) {
  return dives[move];
}
export const saves = [...Object.keys(dives) as Dive[], "High catch", "Low save", "Reach left", "Reach right"] as const;
export type Penalty = (typeof shots)[number] | (typeof saves)[number];
export function isPlayer(id: string): id is Player {
  return Object.hasOwn(squad, id);
}
export function isKeeper(id: string | null) {
  return id === "mitts" || id === "onyx";
}

type XYZ = [number, number, number];
type Limb = Pick<Robot["left"], "hand" | "lower" | "foot" | "shoulder" | "side">;
type Shell = (parent: Group, size: XYZ, at: XYZ, material: number | MeshStandardMaterial, bevel?: number) => Mesh;

export function kit(id: Player, head: Group, body: Group, legs: Limb[], accent: MeshStandardMaterial, shell: Shell) {
  const ivory = 0xfff7e9, ink = 0x252224;
  const trim = { flare: 0xffac28, volley: 0x352723, mitts: 0xfff6eb, onyx: 0xff4430 }[id];
  for (const { side: s, shoulder, hand, lower, foot } of legs) {
    shell(shoulder, [0.251, 0.085, 0.26], [0, -0.24, 0], accent, 0.026);
    shell(body, [0.07, 0.32, 0.038], [s * 0.337, -0.067, 0.25], trim, 0.018).rotation.z = -s * 0.22;
    shell(lower, [0.275, 0.073, 0.295], [0, -0.125, 0.02], accent, 0.018);
    shell(foot, [0.31, 0.11, 0.195], [0, 0.038, 0.235], accent, 0.045);
    for (const z of [0.12, 0.18]) shell(foot, [0.19, 0.022, 0.024], [0, 0.122, z], trim, 0.01);
    if (isKeeper(id)) {
      shell(hand, [0.28, 0.29, 0.3], [0, -0.08, 0], ivory, 0.076);
      shell(hand, [0.292, 0.095, 0.31], [0, 0.05, 0], accent, 0.033);
      for (let i = -1; i <= 1; i++)
        shell(hand, [0.24, 0.19 - Math.abs(i) * 0.04, 0.09], [0, -0.246, i * 0.099], ivory, 0.042);
      shell(hand, [0.105, 0.17, 0.115], [-s * 0.12, -0.085, 0.12], trim, 0.044);
      shell(lower, [0.28, 0.19, 0.14], [0, -0.034, 0.125], ink, 0.05);
    }
    if (id === "volley") {
      for (let i = 0; i < 3; i++)
        shell(head, [0.082, 0.085, 0.36 - i * 0.053], [s * 0.435, 0.105 - 0.085 * i, -0.125], i === 1 ? accent : ivory, 0.034).rotation.x = 0.54;
    }
    if (id === "onyx") {
      shell(head, [0.135, 0.44, 0.31], [s * 0.402, 0, -0.03], ink, 0.066);
      shell(head, [0.14, 0.074, 0.24], [s * 0.407, -0.028, -0.03], trim, 0.023);
      shell(head, [0.117, 0.102, 0.54], [s * 0.16, 0.296, 0], ink, 0.05);
    }
  }
  if (id === "flare") {
    for (let i = 0; i < 5; i++)
      shell(head, [0.175, 0.32 - i * 0.029, 0.122], [0, 0.348 - i * 0.023, 0.18 - i * 0.118], i % 2 ? trim : accent, 0.045).rotation.x = -0.39;
  } else if (id === "mitts") {
    shell(head, [0.878, 0.25, 0.705], [0, 0.24, 0], ink, 0.122);
    shell(head, [0.788, 0.066, 0.356], [0, 0.179, 0.365], accent, 0.032);
    shell(head, [0.14, 0.107, 0.05], [0, 0.265, 0.348], ivory, 0.025).rotation.z = 0.78;
  } else if (id === "volley") {
    shell(head, [0.784, 0.065, 0.6], [0, 0.181, 0.042], trim, 0.032);
  } else {
    shell(head, [0.078, 0.065, 0.59], [0, 0.294, 0], trim, 0.028);
  }
}

const smooth = MathUtils.smoothstep;
export function penaltyDuration(style: Penalty) {
  return style === "Stutter" ? Math.PI + 2 : Math.PI;
}

// Stretch only the approach. Contact, flight and recovery keep their normal speed.
export function penaltyPhase(style: Penalty, time: number) {
  const elapsed = time % penaltyDuration(style);
  if (style !== "Stutter") return elapsed / Math.PI;
  const end = 0.42 * Math.PI + 2;
  return elapsed < end ? 0.42 * elapsed / end : (elapsed - 2) / Math.PI;
}

// The hips carry the whole skeleton. Keep take-off, contact and landing on
// the same timeline so scrubbing and GLB sampling give identical results.
function divePose(bot: Robot, move: Dive, t: number) {
  const { athlete, left, right, head, body } = bot;
  const side = dives[move];
  const low = move.startsWith("Low");
  const step = (a: number, b: number) => smooth(t, a, b);
  const load = step(0, 0.13) - step(0.13, 0.21);
  const flight = MathUtils.clamp((t - 0.21) / 0.34, 0, 1);
  const air = 4 * flight * (1 - flight);
  const roll = step(0.16, low ? 0.38 : 0.53) - step(0.63, 0.83);
  const stretch = step(0.13, 0.35) - step(0.44, 0.64);
  const gather = step(0.44, 0.64) - step(0.72, 0.91);
  const landed = step(0.55, 0.61) - step(0.61, 0.83);
  const recovery = step(0.66, 0.78) - step(0.78, 0.95);
  const bend = 0.23 + 0.53 * load + 0.56 * recovery + (side ? 0 : 0.49 * landed);
  const standing = 1.114 - 0.931 * (1 - Math.cos(bend));
  const drop = side ? step(0.21, 0.55) - step(0.61, 0.84) : 0;
  athlete.position.x = side * (0.14 * load + 1.52 * (step(0.13, 0.62) - step(0.71, 0.99)));
  athlete.position.y = MathUtils.lerp(standing, 0.75, drop) + air * (low ? 0.07 : side ? 0.65 : 0.78);
  athlete.rotation.z = -side * (1.46 * roll + 0.17 * load);
  body.rotation.set(0.21 * load + 0.19 * gather, 0, -side * 0.09 * roll);
  head.rotation.set(-0.48 * stretch, 0, side * 0.21 * roll);
  for (const leg of [left, right]) {
    const trail = leg.side !== side ? 1 : 0.4;
    leg.upper.rotation.set(-bend + air * trail * 0.58, 0, leg.side * (0.16 - 0.13 * roll));
    leg.lower.rotation.x = 2 * bend + trail * air * 0.48;
    leg.foot.rotation.x = -bend;
    leg.shoulder.rotation.set(-0.64 - 2.25 * stretch - 0.61 * gather,
      -leg.side * 0.12, leg.side * 0.69 * (1 - stretch - gather));
    leg.elbow.rotation.x = -0.57 + 0.48 * stretch - 0.29 * gather;
  }
}

function palms(bot: Robot) {
  const middle = bot.left.hand.localToWorld(new Vector3(0, -0.155, 0));
  middle.lerp(bot.right.hand.localToWorld(new Vector3(0, -0.155, 0)), 0.5);
  return bot.root.worldToLocal(middle);
}

const contact = 0.4;
function dive(bot: Robot, move: Dive, t: number) {
  const ball = bot.football;
  // Aim the incoming ball at the future interception point, not the moving hands.
  if (t < contact) {
    divePose(bot, move, contact);
    const target = palms(bot);
    const u = MathUtils.clamp((t - 0.14) / (contact - 0.14), 0, 1);
    ball.position.set(target.x * u, MathUtils.lerp(0.65, target.y, u) + 0.38 * u * (1 - u),
      target.z + 3.1 * (1 - u));
    ball.rotation.set((1 - u) * 5, 0, 0);
  } else ball.rotation.set(0, 0, 0);
  divePose(bot, move, t);
  if (t >= contact) ball.position.copy(palms(bot));
  ball.position.z += 0.06;
  ball.scale.setScalar(Math.max(0.0001, smooth(t, 0.14, 0.22) - smooth(t, 0.67, 0.78)));
}

export function penaltyPose(bot: Robot, style: Penalty, t: number, portrait: boolean, keeper = isKeeper(bot.player)) {
  const { athlete, body, head, left, right, football } = bot;
  const pulse = (a: number, b: number, c: number) => smooth(t, a, b) - smooth(t, b, c);
  const arc = (a: number, b: number) => {
    const u = MathUtils.clamp((t - a) / (b - a), 0, 1);
    return 4 * u * (1 - u);
  };
  football.scale.setScalar(1);
  if (keeper) {
    if (isDive(style) && !portrait) return dive(bot, style, t);
    const high = style === "High catch" && !portrait;
    if (portrait) athlete.rotation.y = style === "Low save" ? -0.36 : 0.41;
    const side = style === "Reach left" ? -1 : style === "Reach right" ? 1 : 0;
    const catchPose = portrait ? 1 : smooth(t, 0.14, 0.39) - smooth(t, 0.55, 0.84);
    const bend = 0.25 + (style === "Low save" ? 0.61 : -0.14) * catchPose + 0.24 * pulse(0, 0.13, 0.26);
    athlete.position.y = 1.114 - 0.931 * (1 - Math.cos(bend)) + (high && !portrait ? 0.32 * arc(0.2, 0.6) : 0);
    body.rotation.z = -side * 0.69 * catchPose;
    body.rotation.x = style === "Low save" ? 0.34 * catchPose : 0;
    head.rotation.x = high ? -0.32 * catchPose : 0.16;
    head.rotation.z = -body.rotation.z * 0.5;
    for (const leg of [left, right]) {
      leg.upper.rotation.set(-bend, 0, leg.side * 0.22);
      leg.lower.rotation.x = 2 * bend;
      leg.foot.rotation.x = -bend;
      leg.shoulder.rotation.set(-0.64 - (high ? 1.91 : side ? 0.91 : portrait && style !== "Low save" ? 0.56 : 0.25) * catchPose, -leg.side * 0.12, leg.side * 0.69 * (1 - catchPose));
      leg.elbow.rotation.x = -0.57;
    }
    // Catch between the palms in model space, including in side-by-side previews.
    football.position.copy(palms(bot));
    const incoming = portrait ? 0 : 1 - smooth(t, 0.14, 0.39);
    football.position.z += 0.06 + 2.6 * incoming;
    football.rotation.set(4 * incoming, 0.2, 0);
    football.scale.setScalar(portrait ? 1 : Math.max(0.0001, smooth(t, 0.13, 0.21) - smooth(t, 0.63, 0.78)));
    return;
  }
  const hop = style === "Hop";
  const slow = style === "Stutter";
  const power = style === "Power";
  const curve = style === "Curve";
  const chip = style === "Chip";
  const steps = MathUtils.clamp((t - 0.02) / 0.5, 0, 1) * 8;
  const approach = slow
    ? (Math.floor(steps) + smooth(steps % 1, 0, 0.83)) / 8
    : smooth(t, 0.16, 0.54);
  const returnStep = smooth(t, 0.78, 1);
  const stride = Math.sin(2 * Math.PI * (approach * (slow ? 4 : 1.5) + returnStep)) * (slow ? 0.18 : 0.42);
  const jump = hop ? arc(0.31, 0.51) : 0;
  const wind = pulse(0.38, 0.505, 0.58);
  const kick = smooth(t, 0.51, 0.61) - smooth(t, 0.64, 0.82);
  const spread = 1 - approach + returnStep;
  athlete.position.z = -(power ? 1.65 : 1.08) * spread;
  athlete.position.y += 0.27 * jump + 0.046 * Math.abs(stride);
  body.rotation.set(0.18 * wind - 0.17 * kick, 0.29 * wind - (curve ? 0.62 : 0.31) * kick, 0.2 * kick);
  head.rotation.x = 0.18 * (1 - kick);
  for (const leg of [left, right]) {
    leg.upper.rotation.set(leg.side * stride - 0.39 * jump, 0, leg.side * (0.08 + (power ? 0.28 * spread : 0)));
    leg.lower.rotation.x = Math.max(0, leg.side * stride) + 0.92 * jump;
    leg.shoulder.rotation.set(-leg.side * stride, 0, leg.side * (0.25 + 0.89 * (wind + kick) + 0.34 * jump));
    leg.elbow.rotation.x = -0.38;
  }
  left.upper.rotation.x += (power ? 1 : 0.62) * wind - (chip ? 0.88 : 1.43) * kick;
  left.upper.rotation.z += curve ? 0.44 * wind - 0.43 * kick : 0;
  left.lower.rotation.x += 0.83 * wind;
  left.foot.rotation.x = chip ? -0.26 * kick : 0.23 * kick;
  const travel = MathUtils.clamp((t - 0.568) / (power ? 0.11 : chip ? 0.23 : 0.16), 0, 1);
  football.position.set(0.3 + (curve ? 1.36 * travel - 2.4 * travel ** 2 : 0.28 * travel),
    0.34 + travel * (chip ? 4.8 - 3.6 * travel : 1.25 - 0.56 * travel), 0.71 + 3 * travel);
  football.rotation.set(-travel * 5, travel * (curve ? 6 : 1.4), 0);
  football.scale.setScalar(Math.max(0.0001, 1 - smooth(travel, 0.65, 1) + smooth(t, 0.84, 0.96)));
}
