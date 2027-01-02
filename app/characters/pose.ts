import { celebrate, isCelebration, type Celebration } from "./celebrations";
import { court, courtPortrait, isCourtPlayer, isDefense, evade, incoming, throwStyle, type CourtMove } from "./dodgeball";
import { bowlers, isBowler, type Delivery } from "./bowling";
import { isPlayer, isKeeper, squad, penaltyPhase, penaltyPose, type Penalty } from "./penalties";
import { isFighter, boxingMotion, neutralStance, adjustStance, arcadeMotion, fight, type Move } from "./boxing";
import { footballPose, bowlingPose, dodgeballPose, placeBall, cycle } from "./ball-sports";
import { MathUtils, Vector3 } from "three";
import { roster, type Robot, type Sport } from "./robot";

export type Motion = "Portrait" | "Idle" | "Action" | "Wave" | Celebration;
export type Expression = "Calm" | "Focused" | "Happy" | "Surprised";
export type Angles = [number, number, number];
export function defaults(sport: Sport) {
  return {
    ...roster[sport],
    steering: 0,
    courtMove: (isCourtPlayer(sport) ? court[sport].play : "Overhand") as CourtMove,
    delivery: (isBowler(sport) ? bowlers[sport].roll : "Straight") as Delivery,
    penalty: (isPlayer(sport) ? squad[sport].style : sport === "football" ? "Power" : null) as Penalty | null,
    move: "Signature" as Move,
    stance: { ...neutralStance },
    motion: "Portrait" as Motion,
    face: "Calm" as Expression,
    gear: (isCourtPlayer(sport) ? "dodgeball" : isBowler(sport) ? "bowling" : isPlayer(sport) ? "football" : isFighter(sport) ? "boxing" : sport) as Sport | "none",
    offsets: {} as Record<string, Angles>,
  };
}
export type Settings = ReturnType<typeof defaults>;

// Solve the two arm segments in torso space with the elbow pointing down and out.
export function grip(limb: Robot["left"], target: Vector3, pole = new Vector3(limb.side * 0.3, -1, 0)) {
  const { shoulder, elbow } = limb;
  const delta = target.sub(shoulder.position);
  const distance = delta.length();
  const axis = delta.normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const along = (0.344 ** 2 - 0.347 ** 2 + distance ** 2) / (2 * distance);
  const upper = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, 0.344 ** 2 - along ** 2)));
  const lower = axis.multiplyScalar(distance).sub(upper);
  const down = new Vector3(0, -1, 0);
  shoulder.quaternion.setFromUnitVectors(down, upper.normalize());
  elbow.quaternion
    .setFromUnitVectors(down, lower.normalize())
    .premultiply(shoulder.quaternion.clone().invert());
}

export function pose(bot: Robot, settings: Settings, time: number) {
  const { gear, motion } = settings;
  const action = motion === "Action";
  const phase = action ? cycle(time) : 0;
  const dancing = isCelebration(motion);
  bot.equipBall(dancing ? "none" : gear);
  if (bot.kart) {
    const parent = dancing ? bot.root : bot.kart.chassis;
    if (bot.athlete.parent !== parent) parent.add(bot.athlete);
    bot.kart.chassis.visible = !dancing;
    for (const { pivot } of bot.kart.axles) pivot.visible = !dancing;
  }
  // Sample the exact release frame before the follow-through, even when seeking.
  if ((gear === "bowling" || (gear === "dodgeball" && !isDefense(settings.courtMove))) && phase > 0.46 && phase < 0.75)
    samplePose(bot, settings, 0.46 * Math.PI, 0.46);
  samplePose(bot, settings, time, phase);
}
function samplePose(bot: Robot, settings: Settings, time: number, phase: number) {
  const { athlete, body, head, eyes, right: a, left: b, wheel } = bot;
  const { motion, face, offsets } = settings;
  const dancing = isCelebration(motion);
  const gear = dancing ? "none" : settings.gear;
  const portrait = motion === "Portrait";
  const wave = motion === "Wave";
  const action = motion === "Action";
  const boxing = gear === "boxing";
  const defense = gear === "dodgeball" && action && isDefense(settings.courtMove) ? settings.courtMove : null;
  const penalty = gear === "football" && (action || isKeeper(bot.player)) ? settings.penalty : null;
  bot.fingers.visible = gear === "wave";
  a.hand.scale.setScalar(bot.fingers.visible ? 1.27 : 1);
  const beat = Math.sin(time * 3);
  const swing = Math.sin(time * 2);
  for (const joint of bot.joints) joint.rotation.set(0, 0, 0);
  athlete.rotation.set(0, 0, 0);
  athlete.position.x = 0;
  athlete.position.z = 0;
  athlete.position.y = portrait ? 1.055 : 1.114;
  body.rotation.z = portrait ? 0.021 : beat * 0.02;
  head.rotation.set(0.005, portrait ? 0.12 : swing * 0.14, portrait ? -0.045 : beat * 0.035);
  wheel.visible = gear === "racing" && !wave;
  if (!bot.kart) wheel.position.z = portrait ? 0.66 : 0.56;
  wheel.rotation.z = portrait ? 0 : swing * (action ? 0.36 : 0.055);
  for (const limb of [a, b]) {
    const { side, shoulder, elbow, glove, palm, upper, lower, foot } = limb;
    glove.visible = boxing;
    palm.visible = !boxing;
    shoulder.rotation.set(-0.07, 0, side * 0.22);
    elbow.rotation.x = -0.26;
    upper.rotation.z = side * 0.08;
    foot.rotation.z = -side * 0.08;
    if (portrait) {
      upper.rotation.set(
        ...((side < 0
          ? boxing
            ? [-0.89, 0.04, -0.39]
            : [-0.5, 0.2, -0.15]
          : boxing
            ? [0.37, 0, 0.38]
            : [0.1, 0, 0.17]) as Angles),
      );
      lower.rotation.x = side < 0 ? (boxing ? 0.77 : 0.46) : boxing ? 0.3 : 0.33;
      foot.rotation.set(side < 0 ? -0.069 : -0.126, 0, 0);
    }
    if (wheel.visible) {
      if (portrait) {
        shoulder.rotation.x = -0.74;
        shoulder.rotation.z = 0;
        elbow.rotation.x = -1.06;
      } else
        grip(
          limb,
          new Vector3(
            side * 0.52 * Math.cos(wheel.rotation.z),
            0.02 + side * 0.52 * Math.sin(wheel.rotation.z),
            0.56,
          ),
        );
    } else if (boxing) {
      shoulder.rotation.set(-0.58 + 0.045 * beat, -side * 0.32, side * 0.39);
      elbow.rotation.x = -1.78;
    }
  }
  if (dancing) {
    celebrate(bot, motion, time, grip);
  } else if (bot.kart) {
    drive(bot, settings, time);
  } else if (penalty) {
    penaltyPose(bot, penalty, action ? penaltyPhase(penalty, time) : 0, portrait);
    if (wave) a.shoulder.rotation.z = -2.2 + 0.32 * Math.sin(time * 7);
  } else if (gear === "football" && !wave) {
    footballPose(bot, portrait, phase);
    if (portrait && bot.player === "flare") {
      athlete.rotation.y = -0.12;
      a.upper.rotation.z = -0.55;
      b.upper.rotation.z = 0.54;
    }
    if (portrait && bot.player === "volley") {
      athlete.rotation.set(0.04, 0.43, -0.21);
      b.upper.rotation.set(-1.26, 0.11, 0.62);
      a.shoulder.rotation.z = -1.96;
    }
  } else if (gear === "bowling" || gear === "dodgeball") {
    if (gear === "bowling") bowlingPose(bot, portrait, phase, settings.delivery);
    else if (defense) evade(bot, defense, phase);
    else {
      dodgeballPose(bot, portrait, phase);
      if (portrait) courtPortrait(bot);
      if (action) throwStyle(bot, settings.courtMove, phase);
    }
    if (wave) {
      b.shoulder.rotation.set(-0.38, 0, 2.2);
      b.elbow.rotation.set(-0.19, 0, 0.57 + 0.48 * Math.sin(time * 7));
      head.rotation.z = -0.13;
    }
  } else if (gear === "wave" && !wave) {
    mascotPose(bot, portrait, phase, time);
  } else if (boxing && action && settings.move !== "Signature") {
    fight(bot, settings.move, time);
  } else if (bot.fighter && boxing && !wave) {
    boxingMotion(bot, bot.fighter, portrait, action, time);
  } else if (portrait && boxing) {
    athlete.rotation.set(-0.03, -0.46, 0.25);
    body.rotation.y = -0.35;
    head.rotation.set(0.09, 0.25, -0.09);
    a.shoulder.rotation.set(-1.19, 0.23, -0.3);
    a.elbow.rotation.x = -0.53;
    b.shoulder.rotation.set(-0.72, -0.31, 0.59);
    b.elbow.rotation.x = -1.88;
  } else if (portrait) {
    athlete.rotation.set(0.05, 0.38, -0.14);
  } else if (wave) {
    a.shoulder.rotation.set(-0.38, 0, -2.2);
    a.elbow.rotation.set(-0.19, 0, -0.57 + 0.48 * Math.sin(time * 7));
    head.rotation.z = 0.13;
  } else if (action && boxing) {
    const jab = Math.max(0, Math.sin(time * 4)) ** 5;
    body.rotation.y = 0.42 * jab;
    a.shoulder.rotation.set(-0.58 - 0.94 * jab, 0.32 * (1 - jab), -0.39 * (1 - jab));
    a.elbow.rotation.x = -1.78 + 1.72 * jab;
    head.rotation.y = -0.26 * jab;
  } else if (action && !wheel.visible) {
    body.rotation.y = 0.18 * swing;
    a.shoulder.rotation.x = -0.85 * swing;
    b.shoulder.rotation.x = 0.85 * swing;
    a.elbow.rotation.x = b.elbow.rotation.x = -1;
    a.upper.rotation.x = 0.52 * swing;
    b.upper.rotation.x = -0.52 * swing;
    a.lower.rotation.x = 0.62 * Math.max(0, -Math.cos(time * 2));
    b.lower.rotation.x = 0.62 * Math.max(0, Math.cos(time * 2));
  } else if (action && wheel.visible) {
    body.rotation.z = swing * 0.09;
    head.rotation.y = -swing * 0.34;
  }
  if (boxing && !portrait && !wave) adjustStance(bot, settings.stance);
  if (boxing && action) arcadeMotion(bot, settings.move, time);
  const blink = portrait ? 1 : Math.min(1, Math.abs((time % 3.8) - 3.6) * 13 + 0.06);
  eyes.forEach((eye, i) => {
    const direction = i ? 1 : -1;
    eye.rotation.z = direction * (face === "Focused" ? 0.4 : face === "Happy" ? -0.48 : 0);
    eye.scale.set(
      face === "Surprised" ? 1.38 : 1,
      blink * { Calm: 1, Focused: 0.48, Happy: 0.6, Surprised: 1.25 }[face],
      1,
    );
  });
  for (const joint of bot.joints) {
    const angles = offsets[joint.name];
    if (!angles) continue;
    joint.rotateX(MathUtils.degToRad(angles[0]));
    joint.rotateY(MathUtils.degToRad(angles[1]));
    joint.rotateZ(MathUtils.degToRad(angles[2]));
  }
  if (defense) incoming(bot, defense, phase);
  else if (!dancing && !penalty) placeBall(bot, portrait, phase, settings.delivery, settings.courtMove);
}

// The mascot springs into its familiar one-handed greeting and settles back on both feet.
function mascotPose(bot: Robot, portrait: boolean, t: number, time: number) {
  const { athlete, body, head, right: a, left: b } = bot;
  if (portrait) {
    athlete.rotation.set(-0.05, 0.47, -0.23);
    head.rotation.set(0.02, -0.1, 0.13);
    a.shoulder.rotation.set(-0.38, 0, -2.2);
    a.elbow.rotation.set(-0.19, 0, -0.57);
    b.shoulder.rotation.set(0.45, 0, 0.92);
    b.elbow.rotation.x = -0.65;
    a.upper.rotation.set(-1, 0.1, -0.44);
    a.lower.rotation.x = 0.45;
    b.upper.rotation.set(0.76, -0.31, 0.32);
    b.lower.rotation.x = 0.72;
    return;
  }
  const smooth = MathUtils.smoothstep;
  const bend =
    0.58 * (smooth(t, 0.02, 0.14) - smooth(t, 0.14, 0.22) + smooth(t, 0.42, 0.51) - smooth(t, 0.51, 0.64));
  const air = MathUtils.clamp((t - 0.22) / 0.2, 0, 1);
  const jump = 4 * air * (1 - air);
  const greet = smooth(t, 0.13, 0.3) - smooth(t, 0.73, 0.94);
  athlete.position.y = 1.114 - 0.931 * (1 - Math.cos(bend)) + 0.38 * jump;
  for (const leg of [a, b]) {
    leg.upper.rotation.x = -bend + leg.side * 0.58 * jump;
    leg.lower.rotation.x = 2 * bend + 0.35 * jump;
    leg.foot.rotation.x = -bend;
  }
  body.rotation.z -= 0.12 * greet;
  head.rotation.z += 0.15 * greet;
  a.shoulder.rotation.set(-0.33 * greet, 0, -0.3 - 1.9 * greet);
  a.elbow.rotation.set(-0.24, 0, greet * (-0.57 + 0.39 * Math.sin(time * 12)));
  a.hand.rotation.z = 0.23 * greet * Math.sin(time * 12 + 0.45);
  b.shoulder.rotation.z += 0.67 * greet;
}

// The chassis owns the wheel, so the hands must follow its rim in torso space.
function drive(bot: Robot, settings: Settings, time: number) {
  const { body, head, athlete, wheel, kart } = bot;
  if (!kart) return;
  const action = settings.motion === "Action";
  const waving = settings.motion === "Wave";
  const idle = settings.motion === "Idle";
  const turn = action ? Math.sin(time * 2) : settings.steering;
  const bounce = action ? 0.014 * Math.sin(12 * time) : idle ? 0.005 * Math.sin(time * 8) : 0;
  if (kart.turbine) kart.turbine.rotation.z = time * (action ? 9 : idle || waving ? 4 : 0);
  kart.chassis.position.y = bounce;
  kart.chassis.rotation.z = turn * 0.025;
  athlete.position.set(0, 0.77, -0.39);
  body.rotation.set(-0.035, 0, -turn * 0.078);
  head.rotation.set(0.04, turn * 0.38 + (idle ? 0.23 * Math.sin(time * 2) : 0), -turn * 0.065);
  wheel.visible = true;
  wheel.rotation.set(0.34, 0, -turn * 0.55);
  wheel.updateMatrix();
  body.updateMatrix();
  athlete.updateMatrix();
  const toTorso = athlete.matrix.clone().multiply(body.matrix).invert().multiply(wheel.matrix);
  for (const limb of [bot.left, bot.right]) {
    const { side, upper, lower, foot } = limb;
    upper.rotation.set(-1.68, 0, side * 0.105);
    lower.rotation.x = 0.67;
    foot.rotation.set(-0.27, 0, 0);
    grip(limb, new Vector3(side * 0.52, 0, 0).applyMatrix4(toTorso));
  }
  if (waving) {
    bot.fingers.visible = true;
    bot.right.shoulder.rotation.set(-0.38, 0, -2.2);
    bot.right.elbow.rotation.set(-0.19, 0, -0.57 + 0.48 * Math.sin(time * 7));
    head.rotation.z = 0.13;
  }
  for (const { front, pivot, spin, side, radius } of kart.axles) {
    pivot.rotation.y = front ? turn * (0.33 + side * turn * 0.04) : 0;
    spin.rotation.x = action ? time * Math.round(5.376 / radius) : 0;
  }
}
