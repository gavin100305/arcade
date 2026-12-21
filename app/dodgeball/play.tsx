"use client";
import { useRef, useEffect } from "react";
import { stage } from "./stage";
import { clock, rally, step } from "./rally";
import { drill, keyboard } from "./drill";
import "./play.css";
export default function Play({ exit }: { exit: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null),
    hud = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const view = stage(canvas.current!, { length: 20, formation: "Rush", classic: false }, overlay.current!);
    const keys = keyboard(),
      advance = clock();
    let s = rally(),
      frame = 0,
      last = 0,
      done = 0;
    function draw(now: number) {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      advance(dt, (behind) => {
        if (done) {
          if (!--done) s = rally();
          return;
        }
        step(s, [keys.sample(now - behind), drill(s, 1), drill(s, 2), drill(s, 3)]);
        if ([0, 2].some((i) => s.players[i].out && s.players[i + 1].out)) done = 120;
      });
      view.draw(0, 0, "Broadcast", true, dt, s);
      hud.current!.textContent = done
        ? "Next rally"
        : s.tick - s.at < 44 && s.event
          ? s.event
          : "P1   →   P" + (s.players[0].target + 1);
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      keys.dispose();
      view.dispose();
    };
  }, []);
  return (
    <main className="db-play">
      <canvas ref={canvas} />
      <canvas ref={overlay} />
      <button onClick={exit}>Exit</button>
      <div className="db-score" ref={hud} />
      <small>WASD Move · Space Throw · F Catch · G Duck / dodge</small>
    </main>
  );
}
