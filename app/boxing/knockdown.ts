import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { Robot } from "../characters/robot";
import { leg } from "./entry";
import { boundary, relative } from "./footwork";
import type { Match } from "./rules";

const { smoothstep, lerp, clamp } = MathUtils;
type Fighter = Match["players"][number];

// Work in the fighter's frame. At the ropes there isn't space to land
// flat, so the back slides against the strands into a seated position.
function roomBehind(p: Fighter, other: Fighter) {
  const { x, z } = relative(p, other);
  const edge = (pos: number, dir: number) =>
    Math.abs(dir) < 0.001 ? Infinity : (boundary + pos * Math.sign(dir)) / Math.abs(dir);
  return smoothstep(Math.min(edge(p.x, x), edge(p.z, z)), 0.45, 2.18);
}

// This is a function of count time, including on replay. The hips hit the
// mat first, then the shoulders and gloves. The first fall has a get-up.
export function knockdownPose(bot: Robot, p: Fighter, other: Fighter, age: number) {
  const recover = p.downs === 1;
  const step = (start: number, end: number) => smoothstep(age, start, end);
  const weight = step(0, 0.16) * (recover ? 1 - step(5.08, 5.72) : 1);
  if (!weight) return;
  const behind = roomBehind(p, other);
  const sit = recover ? step(3.45, 4.42) : 0;
  const rise = recover ? step(4.39, 5.45) : 0;
  const drop = step(0.085, 0.56) * (1 - rise);
  const roll = step(0.12, 0.69) * (1 - sit);
  const land = Math.max(0, age - 0.56);
  const rebound = Math.sin(land * 23) * Math.exp(-land * 9);
  const snap = step(0, 0.1) - step(0.1, 0.29);
  const push = sit * (1 - rise);
  const side = Math.sin(other.aim) < 0 ? -1 : 1;
  const sway = Math.sin(age * 3.8);
  const hips = bot.athlete;
  const rotate = (node: Object3D, x: number, y: number, z: number) => {
    node.quaternion.slerp(new Quaternion().setFromEuler(new Euler(x, y, z)), weight);
  };
  const recline = roll * lerp(0.32, 1.394, behind);
  const height = 1.045 - 0.74 * drop + 0.06 * Math.max(0, rebound) + 0.054 * snap + 0.062 * push;
  const slide = -behind * (0.15 * snap + 0.43 * drop) + (1 - behind) * drop * 0.13;
  hips.position.lerp(new Vector3(side * 0.055 * drop, height, slide), weight);
  rotate(hips, -recline - 0.18 * snap + 0.21 * push, 0, 0);
  rotate(bot.body, -0.23 * snap + 0.12 * rebound + 0.18 * push + 0.012 * sway,
    side * (0.23 * snap + 0.043 * drop), 0.1 * side * (drop - roll));
  rotate(bot.head, -0.36 * snap + 0.17 * drop + 0.21 * push + 0.032 * sway,
    side * (0.38 * drop + 0.14 * snap), -side * 0.12 * drop);

  const hipsInverse = hips.quaternion.clone().invert();
  for (const limb of [bot.left, bot.right]) {
    const s = limb.side;
    const lead = s === side;
    const release = step(lead ? 0.16 : 0.23, lead ? 0.69 : 0.79);
    const brace = release * (1 - rise);
    rotate(limb.shoulder, -0.81 * (1 - brace) - 0.24 * snap - 0.1 * brace + recline * 0.18 * brace,
      0, s * (0.23 + (lead ? 0.93 : 0.69) * brace + 0.16 * rebound));
    rotate(limb.elbow, -1.41 + (lead ? 1.07 : 0.84) * brace, 0, 0);
    rotate(limb.hand, 0, 0, 0);
    // Solve each knee against a separate heel target. The near leg tucks
    // under the body before the other leg drives the fighter up.
    const slideFoot = step(0.12, lead ? 0.58 : 0.71) * (1 - sit);
    const foot = new Vector3(
      s * (0.29 + 0.14 * drop), 0.084 + 0.106 * slideFoot,
      slide + lerp(s * 0.15, lead ? 0.67 : 0.86, slideFoot) + (lead ? 0.32 : 0.42) * push,
    );
    foot.sub(hips.position).applyQuaternion(hipsInverse).sub(limb.upper.position);
    leg(limb, foot.y, foot.z, foot.x);
    limb.foot.quaternion.multiply(hipsInverse);
    limb.foot.rotation.x -= 0.91 * slideFoot;
  }
}

export function withdraw(bot: Robot, p: Fighter, age: number, reset: boolean) {
  const back = smoothstep(age, 0.32, 1.78) * (reset ? 1 - smoothstep(age, 4.45, 5.72) : 1);
  const raise = smoothstep(age, 1.53, 2.21) * (reset ? 1 - smoothstep(age, 3.89, 4.61) : 1);
  if (!back) return;
  const limit = boundary - 0.19;
  const start = bot.root.position.clone();
  bot.root.translateZ(-1.14 * back);
  bot.root.position.x = clamp(bot.root.position.x, Math.min(start.x, -limit), Math.max(start.x, limit));
  bot.root.position.z = clamp(bot.root.position.z, Math.min(start.z, -limit), Math.max(start.z, limit));
  const stride = Math.sin(back * Math.PI * 3);
  const lift = Math.sin(back * Math.PI);
  bot.athlete.position.y += 0.06 * Math.abs(stride) * lift;
  for (const limb of [bot.left, bot.right]) {
    limb.upper.rotation.x += limb.side * stride * lift * 0.29;
    if (limb.side !== (p.aim < 0 ? -1 : 1)) continue;
    limb.shoulder.quaternion.slerp(new Quaternion().setFromEuler(
      new Euler(-0.2, 0, limb.side * (2.69 + 0.08 * Math.sin(age * 4))),
    ), raise);
    limb.elbow.quaternion.slerp(new Quaternion().setFromEuler(new Euler(-0.42, 0, 0)), raise);
  }
}
