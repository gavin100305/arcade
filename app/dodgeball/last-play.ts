import type { Rally } from "./rally";

export function lastPlay() {
  const clip: Rally[] = [];
  let final = false;
  return {
    record(s: Rally) {
      if (final) return;
      if (s.phase === "finished") final = true;
      else if (s.phase !== "play") {
        clip.length = 0;
        return;
      }
      const prev = clip.at(-1);
      if (prev && (s.round !== prev.round || s.sudden !== prev.sudden || s.tick - prev.tick > 12))
        clip.length = 0;
      else if (prev && !final && s.tick - prev.tick < 2) return;
      clip.push({ ...structuredClone(s), phase: "play" });
      while (clip.length > 90 || s.tick - clip[0].tick > 168) clip.shift();
    },
    available() {
      return final && clip.length >= 5 && clip.some((f) => f.balls.some((b) => b.from >= 0));
    },
    frame(ms: number) {
      if (!clip.length || !final) return;
      const target = clip[0].tick + ms * 0.03;
      if (target > clip.at(-1)!.tick + 12) return;
      return clip.findLast((f) => f.tick <= target);
    },
  };
}
