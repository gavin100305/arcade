import type { CourtMove } from "./dodgeball";
import type { Delivery } from "./bowling";
import { MathUtils, Quaternion, Matrix4, Vector3 } from "three";
import type { Robot } from "./robot";

// Keep both balls in the model's coordinate system even when the grip opens.
// This gives the exported animation a single continuous translation track.
function follow(bot: Robot, ball: Robot["football"], offset: Vector3, anchor: Robot["athlete"]) {
  anchor.updateWorldMatrix(true, false);
  const local = new Matrix4().copy(bot.root.matrixWorld).invert().multiply(anchor.matrixWorld);
  ball.position.copy(offset).applyMatrix4(local);
  ball.quaternion.setFromRotationMatrix(local);
}
const smooth = MathUtils.smoothstep;
const cycle = (time: number) => (time % Math.PI) / Math.PI;

export function footballPose(bot: Robot, portrait: boolean, t: number) {
  const { athlete, right: a, left: b, body, head } = bot;
  if (portrait) {
    athlete.rotation.set(-0.02, -0.34, 0.24);
    a.shoulder.rotation.set(-0.29, 0, -1.15);
    b.shoulder.rotation.set(0.2, 0, 1.18);
    a.elbow.rotation.x = -0.33;
    b.elbow.rotation.x = -0.3;
    a.upper.rotation.set(0.21, 0, -0.28);
    a.lower.rotation.x = 0.24;
    b.upper.rotation.set(-1.41, 0, 0.29);
    b.lower.rotation.x = 0.16;
    return;
  }
  const wind = smooth(t, 0.08, 0.29) - smooth(t, 0.29, 0.44);
  const strike = smooth(t, 0.34, 0.49) - smooth(t, 0.54, 0.8);
  const balance = wind + strike;
  body.rotation.z = 0.19 * balance;
  body.rotation.y = 0.25 * wind - 0.32 * strike;
  head.rotation.x = 0.24 * (1 - strike);
  a.shoulder.rotation.z -= 0.95 * balance;
  b.shoulder.rotation.z += 0.92 * balance;
  a.shoulder.rotation.x -= wind * 0.6 - strike * 0.45;
  b.shoulder.rotation.x += wind * 0.35 - strike * 0.4;
  b.upper.rotation.x = 0.65 * wind - 1.4 * strike;
  b.lower.rotation.x = 0.81 * wind + 0.12 * strike;
  b.foot.rotation.x += 0.27 * strike;
}

export function bowlingPose(bot: Robot, portrait: boolean, t: number, delivery: Delivery) {
  const { athlete, right: a, left: b, head, body } = bot;
  if (portrait) {
    athlete.rotation.set(0, 0.4, -0.18);
    a.shoulder.rotation.set(-0.35, 0, -0.45);
    b.shoulder.rotation.set(-0.25, 0, 0.98);
    a.elbow.rotation.x = -1.57;
    b.elbow.rotation.x = -0.3;
    a.upper.rotation.set(-0.4, 0, -0.2);
    a.lower.rotation.x = 0.36;
    b.upper.rotation.set(0.23, 0, 0.22);
    b.lower.rotation.x = 0.61;
    switch (bot.bowler) {
      case "cherry":
        athlete.rotation.set(0, 0.1, -0.18);
        a.shoulder.rotation.z = -0.76;
        b.shoulder.rotation.z = 1.51;
        b.elbow.rotation.z = 0.65;
        b.upper.rotation.x = 0.6;
        b.lower.rotation.x = 0.9;
        break;
      case "vinyl":
        athlete.rotation.set(0.02, -0.29, 0.08);
        a.elbow.rotation.x = -1.28;
        a.shoulder.rotation.z = -0.72;
        b.shoulder.rotation.set(0, 0, 1.31);
        b.elbow.rotation.z = 1.74;
        a.upper.rotation.z = -0.42;
        b.upper.rotation.z = 0.47;
        break;
      case "pinny":
        athlete.rotation.set(-0.04, 0.36, -0.12);
        a.shoulder.rotation.x = 0.16;
        b.shoulder.rotation.z = 2.2;
        b.elbow.rotation.z = 0.32;
        a.upper.rotation.x = -0.83;
        break;
      case "ace":
        athlete.rotation.set(0.11, 0.19, 0.22);
        a.shoulder.rotation.set(0.28, 0, -1.18);
        a.elbow.rotation.x = -0.59;
        b.shoulder.rotation.z = 1.39;
        a.lower.rotation.x = 0.91;
        b.upper.rotation.set(-0.82, 0, 0.4);
        break;
    }
    return;
  }
  const swing = smooth(t, 0.06, 0.28) - smooth(t, 0.28, 0.46);
  const followThrough = smooth(t, 0.46, 0.62) - smooth(t, 0.68, 0.91);
  const reach = smooth(t, 0.09, 0.4) - smooth(t, 0.64, 0.91);
  const hook = hookSide(delivery);
  const power = delivery === "Power roll";
  const loft = delivery === "Loft";
  const bend = (loft ? 0.88 : 1.105) * reach;
  // Fold both legs while keeping the soles down for the release.
  athlete.position.y = 1.114 - 0.931 * (1 - Math.cos(bend));
  for (const leg of [a, b]) {
    leg.upper.rotation.x = -bend;
    leg.lower.rotation.x = 2 * bend;
    leg.foot.rotation.x = -bend;
  }
  body.rotation.x = 0.5 * reach;
  body.rotation.z = -0.12 * reach + hook * 0.025 * reach;
  body.rotation.y = 0.26 * swing - hook * 0.26 * followThrough;
  head.rotation.x = -0.38 * reach;
  b.shoulder.rotation.z += 1.1 * reach;
  a.shoulder.rotation.set(-0.32 + 1.35 * swing - 1.92 * followThrough, 0, -0.42 + 0.2 * reach);
  a.elbow.rotation.x = -1.38 * (1 - reach) - 0.22 * reach;
  a.hand.rotation.x = 0.94 * reach;
  a.hand.rotation.z = hook * 0.53 * reach;
  a.shoulder.rotation.z += hook * 0.29 * followThrough;
  a.shoulder.rotation.x += power ? 0.48 * swing - 0.27 * followThrough : loft ? -0.46 * followThrough : 0;
  b.shoulder.rotation.z += power ? 0.33 * swing : 0;
}

export function dodgeballPose(bot: Robot, portrait: boolean, t: number) {
  const { athlete, body, head, right: a, left: b } = bot;
  if (portrait) {
    athlete.rotation.set(0, -0.27, -0.18);
    a.shoulder.rotation.set(-0.45, 0, -1.05);
    a.elbow.rotation.x = -1.19;
    b.shoulder.rotation.set(0.23, 0, 0.47);
    b.elbow.rotation.x = -0.3;
    a.upper.rotation.set(-0.6, 0, -0.48);
    a.lower.rotation.x = 0.37;
    b.upper.rotation.set(0.48, 0, 0.44);
    b.lower.rotation.x = 0.52;
    return;
  }
  const wind = smooth(t, 0.06, 0.31) - smooth(t, 0.31, 0.46);
  const throwArm = smooth(t, 0.3, 0.46) - smooth(t, 0.5, 0.82);
  const finish = smooth(t, 0.46, 0.6) - smooth(t, 0.6, 0.82);
  body.rotation.y = -0.55 * wind + 0.43 * throwArm;
  body.rotation.x = -0.1 * wind + 0.23 * finish;
  head.rotation.y = -body.rotation.y * 0.8;
  a.shoulder.rotation.set(
    -0.45 + 0.92 * wind - 1.08 * throwArm + 0.63 * finish,
    0,
    -0.62 - 0.75 * wind + 0.53 * throwArm,
  );
  a.elbow.rotation.x = -1.19 - 0.36 * wind + 1.11 * throwArm;
  a.hand.rotation.x = 1.08 * throwArm + 1.1 * wind;
  b.shoulder.rotation.set(-0.18 - 1.07 * wind + 0.65 * throwArm, 0, 0.4 + 0.53 * wind);
}

function hookSide(delivery: Delivery) {
  return delivery === "Hook left" ? -1 : delivery === "Hook right" ? 1 : 0;
}

export function placeBall(bot: Robot, portrait: boolean, t: number, delivery: Delivery, move: CourtMove) {
  const { football, bowling, dodgeball } = bot;
  if (dodgeball.visible) {
    if (t <= 0.46 || t >= 0.75) {
      follow(bot, dodgeball, new Vector3(0, -0.14, 0.34), bot.right.hand);
      dodgeball.scale.setScalar(t < 0.75 ? 1 : Math.max(0.0001, smooth(t, 0.8, 0.92)));
    } else {
      const flight = (Math.min(t, 0.62) - 0.46) * Math.PI;
      const curve = move === "Curve";
      dodgeball.position.x += curve ? flight * (4.4 - 10 * flight) : (move === "Sidearm" ? 1.6 : 0.32) * flight;
      dodgeball.position.y += flight * (1.2 - 4.9 * flight);
      dodgeball.position.z += 6 * flight;
      dodgeball.rotateX(-flight * 8);
      if (curve) dodgeball.rotateY(flight * 12);
      dodgeball.scale.setScalar(Math.max(0.0001, 1 - smooth(t, 0.55, 0.62)));
    }
  }

  if (football.visible) {
    football.scale.setScalar(1);
    if (portrait) {
      follow(bot, football, new Vector3(0.32, -0.02, 1.58), bot.athlete);
      return;
    }
    const u = Math.max(0, t - 0.392);
    const travel = Math.min(1, u / 0.15);
    football.position.set(0.3 + 0.28 * travel, 0.34 + travel * (1.2 - 0.56 * travel), 0.71 + 3 * travel);
    football.rotation.set(-travel * 5, travel * 1.4, 0);
    football.scale.setScalar(Math.max(0.0001, 1 - smooth(t, 0.49, 0.542) + smooth(t, 0.81, 0.93)));
  }
  if (bowling.visible) {
    bowling.scale.setScalar(1);
    if (t <= 0.46 || t >= 0.75) {
      follow(bot, bowling, new Vector3(0, -0.14, 0.34), bot.right.hand);
      if (t >= 0.75) bowling.scale.setScalar(Math.max(0.0001, smooth(t, 0.81, 0.93)));
      return;
    }
    const flight = (t - 0.46) * Math.PI;
    const distance = Math.min(2.6, flight * (delivery === "Power roll" ? 4.4 : 2.9));
    const side = hookSide(delivery);
    const turn = side * smooth(distance, 0.45, 2.6);
    const lift = delivery === "Loft" ? 1.68 : 0;
    bowling.position.y = Math.max(0.35, bowling.position.y + flight * (lift - 4.905 * flight));
    bowling.position.x += 0.85 * turn;
    bowling.position.z += distance;
    const axis = new Vector3(1, side * 0.38, -turn * 0.45).normalize();
    bowling.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis, distance / 0.35));
    bowling.scale.setScalar(Math.max(0.0001, 1 - smooth(distance, 1.94, 2.6)));
  }
}
export { cycle };
