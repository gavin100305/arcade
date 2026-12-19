import type { Match } from "./rules";

// Sample the same simulation time on each screen. No additional network
// payload, and the replay never writes into the live scoreboard.
export function highlights() {
  const frames: { at: number; frame: Match }[] = [];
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
        if (m.age > 0.75) return;
      }
      const last = frames.at(-1);
      if (!last || at - last.at >= 1 / 65)
        frames.push({ at, frame: structuredClone(m) });
      while (frames.length && frames[0].at < at - 1.65) frames.shift();
    } else if (m.phase === "replay") {
      if (
        downAt === undefined ||
        !frames.some((f) => f.frame.phase === "fight")
      )
        return;
      const target = downAt - 0.77 + m.age * 0.45;
      return (frames.find((f) => f.at >= target) ?? frames.at(-1))?.frame;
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
