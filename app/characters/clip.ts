import { duration as danceDuration, isCelebration } from "./celebrations";
import { isDive, penaltyDuration } from "./penalties";
import { moveDuration } from "./boxing";
import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack } from "three";
import { pose, type Settings } from "./pose";
import type { Robot } from "./robot";

// Sample the same joint transforms as the live preview. Portrait is a still.
export function motionClip(bot: Robot, settings: Settings) {
  if (settings.motion === "Portrait") return [];
  const custom = settings.gear === "boxing" && settings.motion === "Action" && settings.move !== "Signature";
  const penalty = settings.gear === "football" && settings.motion === "Action" ? settings.penalty : null;
  const delivery = settings.gear === "bowling" && settings.motion === "Action" ? settings.delivery : null;
  const courtMove = settings.gear === "dodgeball" && settings.motion === "Action" ? settings.courtMove : null;
  const dance = isCelebration(settings.motion) ? settings.motion : null;
  const duration = dance ? danceDuration[dance] : custom ? moveDuration : penalty ? penaltyDuration(penalty) : delivery || courtMove ? Math.PI : 2 * Math.PI;
  const frames = Math.ceil(duration * 30);
  const times = Array.from({ length: frames + 1 }, (_, i) => (duration * i) / frames);
  const balls = [bot.football, bot.bowling, bot.dodgeball].filter((b) => b.visible);
  const parts = [...bot.joints, ...(bot.wheel.visible ? [bot.wheel] : []), ...balls];
  if (dance || isDive(penalty)) parts.push(bot.athlete);
  const moving = [bot.athlete, ...balls];
  if (bot.kart && !dance) {
    parts.push(bot.kart.chassis, ...bot.kart.axles.flatMap(({ pivot, spin }) => [pivot, spin]));
    if (bot.kart.turbine) parts.push(bot.kart.turbine);
    moving.push(bot.kart.chassis);
  }
  const positions = moving.map(() => [] as number[]);
  const scalable = [...bot.eyes, ...balls];
  const rotations = parts.map(() => [] as number[]);
  const scales = scalable.map(() => [] as number[]);
  for (const t of times) {
    pose(bot, settings, t);
    parts.forEach((part, i) => rotations[i].push(...part.quaternion.toArray()));
    moving.forEach((part, i) => positions[i].push(...part.position.toArray()));
    scalable.forEach((eye, i) => scales[i].push(...eye.scale.toArray()));
  }
  const tracks = [
    ...parts.map((part, i) => new QuaternionKeyframeTrack(part.name + ".quaternion", times, rotations[i])),
    ...moving.map((part, i) => new VectorKeyframeTrack(part.name + ".position", times, positions[i])),
    ...scalable.map((eye, i) => new VectorKeyframeTrack(eye.name + ".scale", times, scales[i])),
  ];
  return [new AnimationClip(custom ? settings.move : penalty ?? delivery ?? courtMove ?? settings.motion, duration, tracks).optimize()];
}
