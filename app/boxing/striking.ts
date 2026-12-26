import { MathUtils, Quaternion, Vector3 } from "three";
import { grip } from "../characters/pose";
import type { Robot } from "../characters/robot";
import { leg } from "./entry";
import { inLine, moves, contactTime, punchHand, type Action } from "./combat";
import { relative } from "./footwork";
import type { Match } from "./rules";

type Fighter = Match["players"][number];
const { smoothstep, lerp, clamp } = MathUtils;

// Reach the contact pose exactly when the simulation tests for a hit.
// Retain it for two frames so even a 30 Hz panel can show the connection.
export function strikePhase(move: Action, elapsed: number) {
  const contact = contactTime(move);
  if (!contact) return elapsed / moves[move][0];
  const peak = punchHand(move) ? 0.38 : 0.49;
  if (elapsed <= contact) return peak * (elapsed / contact);
  return (
    peak +
    ((1 - peak) * Math.max(0, elapsed - contact - 1 / 30)) /
      (moves[move][0] - contact - 1 / 30)
  );
}

export function extension(move: Action, elapsed: number) {
  const contact = contactTime(move);
  if (!contact) return 0;
  const recover =
    move === "Jab"
      ? 0.115
      : move === "Cross"
        ? 0.16
        : move === "Uppercut"
          ? 0.19
          : 0.23;
  return (
    smoothstep(elapsed, 0, contact) -
    smoothstep(elapsed, contact + 0.03, contact + recover)
  );
}

// Work in the boxer's local frame (+Z towards the opponent). The shoulder
// leads the glove, the rear heel unloads and the other hand stays by the chin.
export function striking(
  bot: Robot,
  p: Fighter,
  other: Fighter,
  time: number,
  index: number,
) {
  const a = p.action;
  const line = relative(p, other);
  const yaw = Math.atan2(line.x, line.z);
  const reach = a ? extension(a, p.elapsed) : 0;
  // Follow through toward the chin inside the committed punch corridor.
  // A slip outside it leaves the glove on its original line.
  const difference = Math.atan2(Math.sin(p.aim - yaw), Math.cos(p.aim - yaw));
  const tracking = a && punchHand(a) && (
    p.connected || p.blocked ||
    (p.elapsed < contactTime(a) && inLine(p.aim, other.x - p.x, other.z - p.z, a))
  );
  const delta = tracking ? 0 : difference;
  bot.root.rotation.y = yaw - index * Math.PI + delta * reach;
  if (a === "Kick" || a === "Slam" || a === "Dodge") {
    // Blend the full-body clips into the same stance used for boxing.
    const weight = smoothstep(
      Math.min(p.elapsed, moves[a][0] - p.elapsed),
      0,
      0.09,
    );
    if (weight >= 1) return;
    const nodes = [bot.athlete, ...bot.joints];
    const rotations = nodes.map((n) => n.quaternion.clone());
    const position = bot.athlete.position.clone();
    bot.athlete.position.set(0, 0, 0);
    bot.athlete.rotation.set(0, 0, 0);
    stance(bot, { ...p, action: null }, other, time, index, 0);
    bot.athlete.position.lerp(position, weight);
    nodes.forEach((n, i) => n.quaternion.slerp(rotations[i], weight));
    return;
  }
  stance(bot, p, other, time, index, reach);
}
function stance(
  bot: Robot,
  p: Fighter,
  other: Fighter,
  time: number,
  index: number,
  reach: number,
) {
  const a = p.action;
  const line = relative(p, other);
  const { athlete, body, head } = bot;
  const hand = a ? punchHand(a) : 0;
  const upper = a === "Uppercut";
  const rear = a === "Cross";
  const guard = a === "Block";
  const progress = a && hand ? p.elapsed / contactTime(a) : 0;
  const load =
    rear || upper ? Math.sin(Math.PI * Math.min(progress, 1)) ** 2 : 0;
  const speed = Math.min(1, Math.hypot(p.vx, p.vz) / 2.8);
  const phase = p.travel * 5.6;
  const tempo = time * (index ? 6.8 : 6.2) + index * 2;
  const breath = Math.sin(tempo);
  const loose = (1 - reach) * (1 - speed * 0.7) * (guard ? 0.25 : 1) *
    (1 - smoothstep(p.stun, 0, 0.08));
  const bounce = loose * Math.sin(tempo * 1.84);
  const weave = loose * Math.sin(tempo * 0.57);
  const incoming = other.action;
  const since = incoming ? other.elapsed - contactTime(incoming) : -1;
  const strikingNow = incoming && moves[incoming][2] && since >= -1e-8;
  const guarded = guard && strikingNow && p.counterWindow > 0.31;
  const recoil =
    (p.stun || guarded) && strikingNow
      ? (smoothstep(since + 0.016, 0, 0.065) -
          smoothstep(since, 0.065, guarded ? 0.11 : moves[incoming][5])) *
        (guarded ? 0.3 : incoming === "Jab" ? 0.63 : 1)
      : 0.65 * smoothstep(p.stun, 0, 0.17);
  const recoilSide = incoming === "Cross" ? -1 : 1;
  const span = clamp(
    line.d - (other.action === "Block" ? 1.83 : 1.56),
    0,
    0.69,
  );
  const transfer = reach * span;
  // Drive the hips behind the glove at full range. The IK arm cannot
  // close this distance by itself without stretching the forearm.
  const shift = transfer * (a === "Jab" ? 0.97 : 0.87) - load * 0.055 - recoil * 0.07;
  const turn =
    lerp(-0.19, -hand * (rear ? 1.01 : 0.98), reach) + hand * load * 0.22;
  const dip = (upper ? 0.19 : 0.05) * load + (guard ? 0.05 : 0);
  // Keep the feet still while the hips and hands work independently.
  athlete.position.x = 0.047 * weave;
  athlete.position.y =
    1.045 +
    0.016 * breath + 0.031 * bounce -
    dip -
    0.045 * speed * Math.abs(Math.sin(phase)) -
    transfer * 0.075;
  athlete.position.z = shift + 0.028 * weave;
  athlete.rotation.y = turn * 0.27;
  body.rotation.set(
    0.055 + transfer * 0.24 + dip * 0.8 - recoil * 0.26,
    turn * 0.73 + 0.091 * weave + recoilSide * 0.16 * recoil,
    0.03 * breath + 0.028 * weave - hand * reach * 0.1 + recoilSide * 0.12 * recoil,
  );
  head.rotation.set(
    0.025 - recoil * (incoming === "Uppercut" ? 0.47 : 0.26),
    -turn * 0.94 + (index ? 1 : -1) * 0.16 + recoilSide * 0.39 * recoil,
    hand * 0.07 * reach - recoilSide * 0.15 * recoil,
  );
  const hipsInv = athlete.quaternion.clone().invert();
  const torsoInv = body.quaternion.clone().invert();
  const advance = (p.vx * line.x + p.vz * line.z) / 3;
  const lateral = (p.vx * line.z - p.vz * line.x) / 3;
  for (const limb of [bot.left, bot.right]) {
    const side = limb.side;
    const stride = Math.sin(phase) * side;
    const pivot = side < 0 ? reach * (rear ? 1 : 0.4) : 0;
    const lift =
      Math.max(0, Math.cos(phase) * side) * speed * 0.13 + 0.065 * pivot;
    const foot = new Vector3(
      side * 0.31 + 0.17 * stride * lateral,
      0.083 + lift,
      side * 0.18 +
        stride * advance * 0.21 +
        transfer * (side > 0 ? 0.97 : 0.58),
    );
    foot
      .sub(athlete.position)
      .applyQuaternion(hipsInv)
      .sub(limb.upper.position);
    leg(limb, foot.y, foot.z, foot.x);
    limb.foot.quaternion.multiply(hipsInv);
    limb.foot.rotation.x += pivot * 0.26;
    const active = side === hand;
    const extend = active ? reach : 0;
    const high = guard ? 1 : active ? 0 : reach * 0.41;
    // Solve a wrist target rather than scaling the arms. Short-range punches
    // keep a bent elbow. The uppercut dips below the guard before rising.
    const wrist = new Vector3(
      side * (guard ? 0.24 : 0.39) + 0.055 * weave,
      1.76 +
        0.39 * high -
        dip +
        breath * 0.024 + bounce * 0.031 + side * weave * 0.032 +
        (guard ? 0 : side * 0.05) -
        recoil * 0.13,
      (side > 0 ? 0.64 : 0.55) + high * 0.06 + 0.04 * side * bounce - recoil * 0.16,
    );
    if (active && a) {
      wrist.y -= load * (upper ? 0.34 : 0.045);
      wrist.z -= load * 0.08;
      wrist.x = lerp(wrist.x, side * 0.09, extend);
      wrist.y = lerp(wrist.y, upper ? 2.02 : 2.245, extend);
      // The leading glove sits closer than the rear glove. Let the
      // elbow fold at close range instead of punching through a block.
      const blocked = other.action === "Block";
      const offset = blocked
        ? upper ? 1.17 : rear ? 1.3 : 1.24
        : upper ? 0.64 : 0.72;
      const depth = Math.min(line.d, moves[a][4]) - offset;
      wrist.z = lerp(wrist.z, Math.max(blocked ? 0.32 : 0.62, depth), extend);
    }
    wrist
      .sub(athlete.position)
      .applyQuaternion(hipsInv)
      .sub(body.position)
      .applyQuaternion(torsoInv);
    grip(limb, wrist);
    // Keep the striking surface forward even with a tucked elbow.
    const direction = new Vector3(
      -side * 0.13,
      lerp(1, upper ? 0.83 : 0.08, extend),
      lerp(0.22, 1, extend),
    )
      .normalize()
      .applyQuaternion(hipsInv)
      .applyQuaternion(torsoInv);
    const palm = new Quaternion().setFromUnitVectors(
      new Vector3(0, -1, 0),
      direction,
    );
    limb.hand.quaternion
      .copy(limb.shoulder.quaternion)
      .multiply(limb.elbow.quaternion)
      .invert()
      .multiply(palm);
  }
}
