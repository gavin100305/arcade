import type { Match } from "./rules";

// Cross the decisive frame at 0.18x and accelerate naturally on either
// side. The last frame includes the second shoulder settling on the mat.
export function replayOffset(age: number) {
  const t = age - 1.55;
  return t * (0.18 + 0.2 * Math.abs(t));
}

type Sample = { at: number; frame: Match };
function between(a: Sample, b: Sample, target: number) {
  if (a.at === b.at) return a.frame;
  const k = Math.max(0, Math.min(1, (target - a.at) / (b.at - a.at)));
  // Only blend kinematics. The stats, action and phase change precisely on
  // the recorded tick, even if a guest recorded fewer samples than the host.
  if (k === 1) return b.frame;
  const frame = structuredClone(a.frame);
  const mix = (x: number, y: number) => x + k * (y - x);
  if (a.frame.phase === b.frame.phase) frame.age = mix(frame.age, b.frame.age);
  frame.seconds = mix(frame.seconds, b.frame.seconds);
  frame.players.forEach((p, i) => {
    const next = b.frame.players[i];
    for (const key of ["x", "z", "vx", "vz", "travel"] as const)
      p[key] = mix(p[key], next[key]);
    if (p.action && p.action === next.action && next.elapsed >= p.elapsed)
      p.elapsed = mix(p.elapsed, next.elapsed);
  });
  return frame;
}

// Sample the same simulation time on each screen. No additional network
// payload, and the replay never writes into the live scoreboard.
export function highlights() {
  const frames: Sample[] = [];
  let downAt: number | undefined;
  return (m: Match) => {
    if (m.phase === "fight" || m.phase === "count") {
      const at = 60 - m.seconds + (m.phase === "count" ? m.age : 0);
      if (m.phase === "fight" && downAt !== undefined) {
        frames.length = 0;
        downAt = undefined;
      }
      if (m.phase === "count") {
        downAt = 60 - m.seconds;
        if (m.age > 0.96) return;
      }
      const last = frames.at(-1);
      if (!last || at - last.at >= 1 / 65)
        frames.push({ at, frame: structuredClone(m) });
      while (frames.length && frames[0].at < at - 1.85) frames.shift();
    } else if (m.phase === "replay") {
      if (
        downAt === undefined ||
        !frames.some((f) => f.frame.phase === "fight")
      )
        return;
      const target = downAt + replayOffset(m.age);
      const i = frames.findIndex((f) => f.at >= target);
      if (i < 0) return frames.at(-1)?.frame;
      return i ? between(frames[i - 1], frames[i], target) : frames[0].frame;
    } else {
      downAt = undefined;
      frames.length = 0;
    }
  };
}
export function advice(m: Match, side: number) {
  const p = m.players[side],
    score = m.stats[side];
  if (p.downs) return "Slip to the side when they wind up.";
  if (p.energy < 28) return "Ease off the guard to refill stamina.";
  if (score.thrown > 3 && score.landed / score.thrown < 0.4)
    return "Step closer before you throw.";
  if (m.winner === side) return "Keep your distance. Lead with the jab.";
  return "Block the jab, then answer with a cross.";
}
