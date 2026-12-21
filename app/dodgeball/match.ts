import { cue, possess, rally, side, step, type Input, type Rally } from "./rally";

const names = ["Gold", "Crimson"];
function difference(s: Rally, k: "shots" | "catches") {
  return s.players.reduce((sum, p) => sum - side(p.i) * p[k], 0);
}
function reset(s: Rally, tiebreak: boolean, double = false) {
  const next = rally();
  next.players.forEach((p, i) => {
    const before = s.players[i];
    Object.assign(p, {
      hits: before.hits,
      catches: before.catches,
      saves: before.saves,
      shots: before.shots,
      out: tiebreak && (double ? i % 2 === 1 : before.out),
    });
  });
  s.players = next.players;
  s.balls = next.balls;
  s.sudden = tiebreak;
  if (tiebreak) {
    for (const b of s.balls) possess(s, b, s.players.find((p) => !p.out && Math.floor(p.i / 2) === b.id)!);
  } else {
    s.round++;
    s.remaining = 3600;
    s.baseline = [difference(s, "catches"), difference(s, "shots")];
  }
  s.phase = "ready";
  s.age = 0;
  cue(s, tiebreak ? "Sudden death" : "Round " + s.round);
}
export function judge(s: Rally) {
  const [a, b] = [0, 2].map((i) => +!s.players[i].out + +!s.players[i + 1].out);
  if (a && b && s.remaining > 0 && (!s.sudden || a === b)) return;
  if (a === b && !s.sudden) {
    s.remaining = 1200;
    reset(s, true, !a);
    return;
  }
  if (!a && !b && s.remaining > 0) {
    reset(s, true, true);
    return;
  }
  const delta = a - b || difference(s, "catches") - s.baseline[0] || difference(s, "shots") - s.baseline[1];
  const winner = delta === 0 ? -1 : delta > 0 ? 0 : 1;
  if (winner !== -1) s.score[winner]++;
  s.age = 0;
  s.phase = "break";
  cue(s, winner < 0 ? "Draw" : names[winner] + " take the round");
  if (s.score.includes(2) || s.round === 5) {
    s.phase = "finished";
    s.winner = s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
  }
}
export function match(s: Rally, u: Input[]) {
  s.age++;
  if (s.phase === "finished") return;
  if (s.phase === "break") {
    if (s.age >= 150) reset(s, false);
    return;
  }
  if (s.phase === "intro") {
    if (s.age >= 960) {
      s.phase = "ready";
      s.age = 0;
      cue(s, "Round 1");
    }
    return;
  }
  if (s.phase === "ready") {
    if (s.age >= 180) {
      s.phase = "play";
      s.age = 0;
      cue(s, "Play!");
    }
    return;
  }
  step(s, u);
  s.remaining--;
  judge(s);
}
