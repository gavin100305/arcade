import { arenaSound } from "../arena-sound";
import type { Rally } from "./rally";
import { shotAt } from "./intro";

export function courtSound() {
  const { sound, crowd, dispose } = arenaSound();
  let serial = -1,
    peak = 0;
  const velocity = [0, 0];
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
      if (s.phase === "play") {
        if (serial !== s.serial) {
          if (s.event === "Throw") sound(450, 1800, 0.12, 0.12, 0, true);
          if (
            s.event === "Blocked" ||
            s.event.includes("out") ||
            s.event.includes("caught") ||
            s.event.includes("returns")
          ) {
            thump();
            peak = 0.95;
            if (s.event.includes("returns") || s.event.includes("caught")) sound(510, 1050, 0.08, 0.26);
          }
        }
        s.balls.forEach((b, i) => {
          if (velocity[i] < -1.5 && b.vy >= 0 && b.y < 0.4) thump();
          velocity[i] = b.vy;
        });
        peak *= 0.96;
        crowd(0.1 + peak);
      }
      if ((s.phase === "finished" || s.phase === "break") && s.phase !== prev) {
        crowd(1);
        sound(580, 340, 0.2, 1, 0, true);
        if (s.phase === "finished")
          [294, 370, 440, 587, 880].forEach((hz, i) => sound(hz, hz, 0.075, 0.85, 0.18 * i));
      }
      serial = s.serial;
      prev = s.phase;
    },
  };
}
