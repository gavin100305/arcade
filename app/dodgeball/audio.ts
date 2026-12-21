import { arenaSound } from "../arena-sound";
import type { Rally } from "./rally";
import { shotAt } from "./intro";

export function courtSound() {
  const { sound, crowd, dispose } = arenaSound();
  let last = -1,
    beat = -1,
    prev = "";
  const thump = () => {
    sound(184, 58, 0.19, 0.21);
    sound(930, 300, 0.11, 0.13, 0, true);
  };
  return {
    dispose,
    update(s: Rally, paused: boolean) {
      if (paused) {
        crowd(0);
        return;
      }
      const t = s.age / 60;
      if (s.phase === "intro") {
        const shot = shotAt(t);
        if (shot !== last) {
          sound(160, 42, 0.18, 0.43);
          sound(470, 1200, 0.085, 0.41, 0, true);
          last = shot;
        }
        if (!shot) {
          const n = [0.7, 1.7, 2.35, 2.75].filter((x) => t >= x).length;
          if (n && beat !== n) thump();
          beat = n;
        }
        crowd(Math.min(1, t / 3) * (0.55 + 0.25 * Math.cos(Math.PI * t)));
      } else if (s.phase === "ready") {
        const n = Math.floor(t);
        if (prev !== "ready" || beat !== n) sound(480, 460, 0.09, 0.19);
        beat = n;
        crowd(0.32);
      } else if (s.phase === "play" && prev === "ready") {
        sound(1770, 1870, 0.065, 0.37);
        sound(1940, 1800, 0.055, 0.35);
        crowd(0.15);
      }
      prev = s.phase;
    },
  };
}
