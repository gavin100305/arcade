import {arenaSound} from "../arena-sound";
import type { Match } from "./rules";

// Derive cues from the displayed state so repeated network snapshots stay silent.
export function calls() {
  let last: Match["phase"] | undefined,
    counters = 0,
    landed = 0,
    blocks = 0,
    thrown = 0,
    hp = [100, 100];
  return (m: Match) => {
    const previous = last;
    last = m.phase;
    const total = m.stats[0].counters + m.stats[1].counters;
    const counter = total > counters;
    counters = total;
    const count = (field: "landed" | "blocks" | "thrown") =>
      m.stats[0][field] + m.stats[1][field];
    // Practice restores health each tick. The counters still preserve contact
    // when the GPU skips a frame or a relay coalesces updates.
    const clean = count("landed") > landed;
    const guarded = count("blocks") > blocks;
    const launch = count("thrown") > thrown;
    landed = count("landed");
    blocks = count("blocks");
    thrown = count("thrown");
    const damage = m.players.map((p, i) => hp[i] - p.hp);
    hp = m.players.map((p) => p.hp);
    if (previous !== last) {
      if (last === "winner") return "victory";
      if (last === "break") return "bell";
      if (last === "fight") return previous === "count" ? "recovery" : "bell";
      if (last === "count") return "down";
    }
    if (last !== "fight") return;
    const hit = Math.max(...damage);
    if (hit <= 0 && !clean) {
      if (guarded) return "guard";
      if (launch) return "swing";
      return;
    }
    if (damage.every((d) => d > 0)) return "trade";
    if (counter) return "counter";
    if (m.players.some((p) => p.combo >= 3)) return "combo";
    if (hit >= 21) return "heavy";
    return "hit";
  };
}
const captions = {
  combo: "Combination!",
  counter: "Counter!",
  trade: "Both land!",
  heavy: "Big shot!",
  recovery: "Back on their feet!",
};
// One decaying response drives both the audio bed and the physical stands.
export function crowdResponse() {
  let peak = 0,
    last = 0;
  return (m: Match, t: number, event: ReturnType<ReturnType<typeof calls>>) => {
    peak *= Math.exp(-Math.max(0, t - last) * 1.5);
    last = t;
    if (event === "down" || event === "victory") peak = 1;
    else if (event === "combo" || event === "counter" || event === "trade")
      peak = Math.max(peak, 0.86);
    else if (event === "heavy") peak = Math.max(peak, 0.68);
    else if (event === "hit") peak = Math.min(1, peak + 0.32);
    const danger = m.phase === "fight" && m.players.some((p) => p.hp < 25);
    return Math.max(
      peak,
      m.phase === "winner"
        ? 0.7
        : m.phase === "count"
          ? 0.45
          : danger
            ? 0.26
            : 0,
    );
  };
}
export function ringside() {
  const react = crowdResponse();
  const {sound,crowd,dispose}=arenaSound();
  let intensity=0;
  const detect = calls();
  let until = 0,
    text = "";
  return {
    get intensity() {
      return intensity;
    },
    update(m: Match, t: number) {
      const event = detect(m);
      intensity = react(m, t, event);
      crowd(intensity);
      if (event === "bell" || event === "victory") {
        for (const offset of event === "victory" ? [0, 0.27, 0.54] : [0]) {
          [805, 1262, 1850, 2910].forEach((f, i) =>
            sound(f, f * 0.997, 0.105 / (1 + i), 1.65 - i * 0.24, offset),
          );
        }
        if (event === "victory") {
          sound(920, 390, 0.42, 6, 0, true);
          [392, 494, 587, 784].forEach((f, i) =>
            sound(f, f, 0.1, 0.85, 0.9 + i * 0.15),
          );
        }
      } else if (event === "swing") {
        sound(480, 1900, 0.085, 0.105, 0, true);
      } else if (event === "guard") {
        sound(118, 58, 0.16, 0.09);
        sound(660, 220, 0.19, 0.095, 0, true);
      } else if (event) {
        if (event !== "recovery") {
          sound(165, 45, 0.26, 0.21);
          sound(1500, 300, 0.33, 0.14, 0, true);
        }
        if (event !== "hit")
          sound(800, 380, 0.28, event === "down" ? 3.6 : 1.7, 0, true);
        if (
          event in captions &&
          (t > until || event === "counter" || event === "combo")
        ) {
          text = captions[event as keyof typeof captions];
          until = t + 1.05;
        }
      }
      if (m.phase !== "fight") until = 0;
      return t < until ? text : "";
    },
    dispose,
  };
}
