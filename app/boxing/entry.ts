import * as T from "three";
import { grip } from "../characters/pose";
import type { Robot } from "../characters/robot";
import { boundary, strands } from "./ropes";

const ease = T.MathUtils.smoothstep;
type Key = [number, number, number];
// Heights and distances from the rope plane. Keep soles planted during each
// weight transfer. Sampling by film time also makes replay and seeking stable.
function path(t: number, keys: Key[]) {
  let [, height, z] = keys[0];
  for (let i = 1; i < keys.length; i++) {
    const [time, y, d] = keys[i],
      weight = ease(t, keys[i - 1][0], time);
    height = T.MathUtils.lerp(height, y, weight);
    z = T.MathUtils.lerp(z, d, weight);
    if (t <= time) break;
  }
  return { height, z };
}
export function climbPose(t: number) {
  const brace = ease(t, 7.84, 8.46) - ease(t, 9.34, 9.64);
  const push = ease(t, 8.39, 8.82) - ease(t, 8.91, 9.34);
  const load = ease(t, 8, 8.27) - ease(t, 8.48, 8.76);
  const spring = (release: number) => {
    const u = Math.max(0, t - release);
    return Math.sin(20 * u) * Math.exp(-6 * u);
  };
  const sag = [
    -0.1 * load + 0.036 * spring(8.64),
    -0.17 * push + 0.053 * spring(9.01),
    -0.15 * brace + 0.032 * spring(9.43),
    -0.31 * brace - 0.08 * push + 0.082 * spring(9.5),
  ];
  const hips = path(t, [
    [7.54, 1.1, -0.54],
    [8.04, 0.91, -0.46],
    [8.45, 1.32, -0.42],
    [8.82, 1.58, -0.31],
    [9.12, 1.93, -0.14],
    [9.38, 1.89, 0.11],
    [9.59, 1.72, 0.6],
    [9.91, 0.88, 1.03],
    [10.02, 0.77, 1.1],
    [10.32, 1.09, 1.21],
  ]);
  const front = path(t, [
    [7.6, 0, -0.57],
    [7.88, 0.49, -0.21],
    [8.02, 0.445 + sag[0], 0],
    [8.49, 0.445 + sag[0], 0],
    [8.8, 1.43, -0.19],
    [9.08, 1.67, 0.38],
    [9.38, 1.25, 0.67],
    [9.9, 0, 1.2],
  ]);
  const back = path(t, [
    [8.21, 0, -0.54],
    [8.48, 0.94, -0.16],
    [8.65, 0.865 + sag[1], 0],
    [8.91, 0.865 + sag[1], 0],
    [9.11, 1.23, -0.49],
    [9.31, 1.71, -0.06],
    [9.54, 1.72, 0.35],
    [9.98, 0, 0.92],
  ]);
  return { sag, hips, front, back };
}
export function leg(limb: Robot["left"], height: number, z: number, side: number) {
  const delta = new T.Vector3(side, height, z),
    d = T.MathUtils.clamp(delta.length(), 0.09, 0.93);
  const axis = delta.normalize(),
    pole = new T.Vector3(limb.side * 0.52, 0, 1);
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (0.5 ** 2 - 0.431 ** 2 + d * d) / (2 * d);
  const thigh = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, 0.25 - along ** 2)));
  const shin = axis.multiplyScalar(d).sub(thigh);
  const down = new T.Vector3(0, -1, 0);
  limb.upper.quaternion.setFromUnitVectors(down, thigh.normalize());
  limb.lower.quaternion.setFromUnitVectors(down, shin.normalize());
  limb.foot.quaternion.copy(limb.lower.quaternion).invert();
  limb.lower.quaternion.premultiply(limb.upper.quaternion.clone().invert());
}
export function entry(ropes: T.Mesh[]) {
  const lines = strands(ropes);
  return (bot: Robot, t: number) => {
    const { sag, hips, front, back } = climbPose(t);
    lines.forEach((line, i) => line(t < 7.5 || t > 11 ? 0 : sag[i]));
    bot.body.position.y = 0.52;
    if (t < 7.5 || t > 10.35) return;
    const weight = ease(t, 7.5, 7.77) - ease(t, 10, 10.35);
    bot.root.position.z = T.MathUtils.lerp(
      bot.root.position.z,
      hips.z - boundary,
      weight,
    );
    bot.athlete.position.y = T.MathUtils.lerp(
      bot.athlete.position.y,
      hips.height,
      weight,
    );
    bot.athlete.rotation.set(0, 0, 0);
    const vault = ease(t, 8.14, 9.02) - ease(t, 9.32, 9.95);
    bot.body.position.y -= 0.24 * vault;
    bot.body.rotation.set(0.45 * weight + 1.13 * vault, 0, -0.17 * vault);
    bot.head.rotation.x = -0.52 * vault;
    bot.head.rotation.y = 0;
    for (const arm of [bot.left, bot.right]) {
      const foot = arm.side < 0 ? front : back;
      const upper = arm.upper.quaternion.clone(),
        lower = arm.lower.quaternion.clone(),
        ankle = arm.foot.quaternion.clone();
      leg(
        arm,
        foot.height + 0.183 - hips.height,
        foot.z - hips.z,
        arm.side *
          (0.075 +
            0.13 * vault +
            (arm.side > 0 ? 0.58 : 0) *
              Math.sin(Math.PI * ease(t, 9.01, 9.82))),
      );
      arm.upper.quaternion.slerp(upper, 1 - weight);
      arm.lower.quaternion.slerp(lower, 1 - weight);
      arm.foot.quaternion.slerp(ankle, 1 - weight);
      const hold =
        ease(t, 7.5, 7.84) -
        ease(t, 9.12 - arm.side * 0.22, 9.39 - arm.side * 0.21);
      if (arm.side > 0) {
        const spread = ease(t, 8.88, 9.23) - ease(t, 9.62, 10.18);
        arm.shoulder.rotation.set(-0.35, 0, 0.33 + 1.88 * spread);
        arm.elbow.rotation.set(-0.35, 0, 0);
      }
      if (!hold) continue;
      const shoulder = arm.shoulder.quaternion.clone(),
        elbow = arm.elbow.quaternion.clone();
      const target = new T.Vector3(
        arm.side * 0.71,
        1.66 + sag[3] + 0.4,
        -boundary,
      );
      bot.root.parent!.localToWorld(target);
      bot.body.worldToLocal(target);
      grip(arm, target, new T.Vector3(arm.side, -0.45, -0.5));
      arm.shoulder.quaternion.slerp(shoulder, 1 - hold);
      arm.elbow.quaternion.slerp(elbow, 1 - hold);
    }
  };
}
