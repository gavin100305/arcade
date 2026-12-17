import { MathUtils, Vector3 } from "three";
import type { Robot } from "./robot";

export const celebrations = ["Air Guitar", "Hip Roll", "Head Bounce", "Swing Turn"] as const;
export type Celebration = (typeof celebrations)[number];
export function isCelebration(value: string): value is Celebration {
  return celebrations.some(name => name === value);
}

// Round the clip lengths to whole beats so the last pose rejoins the first.
export const duration: Record<Celebration, number> = {
  "Air Guitar": 7, "Hip Roll": 8, "Head Bounce": 6.8, "Swing Turn": 8,
};

type Reach = (arm: Robot["left"], target: Vector3, pole?: Vector3) => void;

export function celebrate(bot: Robot, move: Celebration, time: number, reach: Reach) {
  const { athlete, body, head, right, left } = bot;
  const cycle = time % duration[move];
  const phase = cycle / duration[move] * 2 * Math.PI;
  const guitar = move === "Air Guitar";
  if (move === "Hip Roll") return hipRoll(bot, phase * 10);
  const bounce = move === "Head Bounce";
  const profile = !guitar;
  const beat = guitar ? 14 * phase - 3.45 : bounce ? 12 * phase - 1.25 : 16 * phase - 2.95;
  const dip = (1 - Math.cos(beat)) / 2;
  const weight = Math.sin(beat / 2);
  const bend = 0.11 + dip * (bounce ? 0.49 : 0.36);

  // Two half-turns through front, one across the loop seam.
  const turn = profile ? MathUtils.clamp(Math.sin(phase - (bounce ? 0 : 0.18)) * 3.3, -1, 1) : 0;
  const facing = Math.sin(turn * Math.PI / 2);
  const pivot = profile ? 1 - facing ** 2 : 0;
  const shift = profile ? 0 : weight * 0.085;
  athlete.rotation.y = facing * 1.38;
  const shin = Math.asin(0.5 / 0.431 * Math.sin(bend));
  const height = 0.5 * Math.cos(bend) + 0.431 * Math.cos(shin);
  athlete.position.set(facing * 0.32 + shift, 0.183 + Math.hypot(height, shift), 0);
  body.rotation.set(profile ? -dip * 0.2 : dip * 0.1, weight * 0.09, shift * 1.65);
  head.rotation.set(0.21 * dip - 0.08, -0.16 * facing - weight * 0.13, -shift * 1.1);

  for (const leg of [right, left]) {
    const { side, upper, lower, foot } = leg;
    const step = pivot * (0.5 + side * turn) ** 2 + (profile ? 0 : Math.max(0, -side * weight) ** 3 * 0.48);
    // Match the shin and thigh projections to keep the ankle under the hip.
    const roll = Math.atan2(side * 0.045 - shift, height);
    upper.rotation.set(0, 0, roll);
    upper.rotateX(-bend - 0.4 * step);
    lower.rotation.x = bend + shin + 0.6 * step;
    foot.quaternion.copy(upper.quaternion).multiply(lower.quaternion).invert();
    foot.rotateX(0.23 * step);
  }
  if (guitar) {
    const strum = Math.cos(beat - 0.32);
    reach(right, new Vector3(-0.26 - 0.12 * strum, -0.05 + 0.24 * strum, 0.43));
    reach(left, new Vector3(0.88, -0.04 + 0.055 * weight, 0.45));
    right.hand.rotation.z = -0.46 * strum;
    left.hand.rotation.y = -1.25;
  } else {
    for (const arm of [right, left]) {
      const { side, shoulder, elbow, hand } = arm;
      if (bounce) {
        // The bot's helmet is wider than its chest. Cup the back of each ear.
        reach(arm, new Vector3(side * 0.54, 0.73, -0.29), new Vector3(side, 0.15, 0.28));
      } else {
        const swing = Math.cos(beat - 0.32);
        shoulder.rotation.set(-0.75 * swing, 0, side * (0.18 + 0.36 * pivot));
        elbow.rotation.x = -0.21 - 0.16 * swing;
        hand.rotation.x = 0.44 * swing;
      }
    }
  }
}

// One circle per beat. The pelvis travels in depth while the chest counters it.
function hipRoll({ athlete, body, head, left, right }: Robot, angle: number) {
  const across = Math.sin(angle);
  const forward = -Math.cos(angle);
  const x = 0.18 * across;
  const z = 0.155 * forward;
  const y = 1.021 - 0.043 * forward;
  athlete.position.set(x, y, z);
  athlete.rotation.y = 0.17 * across;
  body.rotation.set(-0.24 * forward, -0.24 * across, 0.29 * across);
  head.rotation.set(0.19 * forward, 0.07 * across, -0.21 * across);

  for (const limb of [left, right]) {
    const { side, upper, lower, foot, shoulder, elbow, hand } = limb;
    // Solve from each rotating hip socket to a fixed ankle in model space.
    const hip = upper.position.clone().applyQuaternion(athlete.quaternion).add(athlete.position);
    const dx = side * 0.19 - hip.x;
    const dy = hip.y - 0.083;
    const dz = -hip.z;
    const thigh = -lower.position.y;
    const shin = -foot.position.y;
    const distance = Math.hypot(dx, dy, dz);
    const knee = Math.acos(MathUtils.clamp((distance ** 2 - thigh ** 2 - shin ** 2) / (2 * thigh * shin), -1, 1));
    const flex = Math.atan2(shin * Math.sin(knee), thigh + shin * Math.cos(knee));
    upper.rotation.set(0, 0, Math.atan2(dx, dy));
    upper.rotateX(-Math.atan2(dz, Math.hypot(dx, dy)) - flex);
    lower.rotation.x = knee;
    foot.quaternion.copy(upper.quaternion).multiply(lower.quaternion).invert();
    upper.quaternion.premultiply(athlete.quaternion.clone().invert());

    shoulder.rotation.set(0.18 * forward, 0, side * 0.35 - 0.22 * across);
    elbow.rotation.x = -0.12;
    hand.rotation.set(-0.18, side * 1.25, side * 0.2);
  }
}
