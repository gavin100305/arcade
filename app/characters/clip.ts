import { AnimationClip, QuaternionKeyframeTrack, VectorKeyframeTrack } from "three";
import { pose, type Settings } from "./pose";
import type { Robot } from "./robot";

// Sample the same joint transforms as the live preview. Portrait is a still.
export function motionClip(bot: Robot, settings: Settings) {
  if (settings.motion === "Portrait") return [];
  const duration = 2 * Math.PI;
  const frames = Math.ceil(duration * 30);
  const times = Array.from({ length: frames + 1 }, (_, i) => (duration * i) / frames);
  const parts = [...bot.joints, ...(bot.wheel.visible ? [bot.wheel] : [])];
  const rotations = parts.map(() => [] as number[]);
  const scales = bot.eyes.map(() => [] as number[]);
  for (const t of times) {
    pose(bot, settings, t);
    parts.forEach((part, i) => rotations[i].push(...part.quaternion.toArray()));
    bot.eyes.forEach((eye, i) => scales[i].push(...eye.scale.toArray()));
  }
  const tracks = [
    ...parts.map((part, i) => new QuaternionKeyframeTrack(part.name + ".quaternion", times, rotations[i])),
    ...bot.eyes.map((eye, i) => new VectorKeyframeTrack(eye.name + ".scale", times, scales[i])),
  ];
  return [new AnimationClip(settings.motion, duration, tracks).optimize()];
}
