"use client";
import { useEffect, useRef, useState } from "react";
import { lengths, formations, type Length, type Formation } from "../../dodgeball/court";
import { stage, shots, type Shot } from "../../dodgeball/stage";
import "./study.css";
import Play from "../../dodgeball/play";

export default function CourtStudy() {
  const [playing, set] = useState(false);
  return playing ? <Play exit={() => set(false)} /> : <Study start={() => set(true)} />;
}
function Study({ start }: { start: () => void }) {
  const overlay = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [length, size] = useState<Length>(20);
  const [formation, place] = useState<Formation>("Rush");
  const [classic, swap] = useState(false);
  const [effects, shade] = useState(true);
  const [shot, view] = useState<Shot>("Broadcast");
  const [paused, pause] = useState(false);
  const [run, replay] = useState(0);
  const warning = useRef<HTMLParagraphElement>(null);
  const [end, settle] = useState(false);
  const playhead = useRef({ run, t: 0 });
  const current = useRef<ReturnType<typeof stage> | null>(null);
  useEffect(() => {
    try {
      const scene = stage(canvas.current!, { length, formation: "Rush", classic: false }, overlay.current!);
      warning.current!.hidden = true;
      current.current = scene;
      return () => {
        current.current = null;
        scene.dispose();
      };
    } catch (e) {
      console.error(e);
      warning.current!.hidden = false;
    }
  }, [length]);
  useEffect(() => {
    const scene = current.current;
    if (!scene) return;
    scene.restage(formation, classic);
    if (playhead.current.run !== run) playhead.current = { run, t: 0 };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0;
    function draw(now: number) {
      const dt = last ? Math.min((now - last) / 1000, 0.16) : 0;
      last = now;
      if (!paused && !motion.matches) playhead.current.t += dt;
      const t = playhead.current.t;
      const done = shot === "Crane" && (motion.matches || t >= 3.6);
      scene!.draw(t, motion.matches ? 4 : t, shot, effects, dt);
      if (shot === "Crane" && done) settle(true);
      if (!paused && !motion.matches) frame = requestAnimationFrame(draw);
    }
    const refresh = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden) frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(canvas.current!);
    motion.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    refresh();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [length, formation, classic, effects, paused, shot, run]);
  return (
    <main className="court-study">
      <canvas ref={canvas} aria-label="Dodgeball court with Gold and Crimson teams" />
      <canvas className="court-tags" ref={overlay} aria-hidden="true" />
      <p ref={warning} role="alert" hidden>
        The court needs WebGL 2. Enable hardware acceleration and reload.
      </p>
      {(shot === "Broadcast" || end) && (
        <div className="court-score" aria-label="Round one. Gold zero, Crimson zero. One minute.">
          <b>Gold</b>
          <strong>0</strong>
          <div>
            <small>ROUND 1</small>1:00
          </div>
          <strong>0</strong>
          <b>Crimson</b>
        </div>
      )}
      <details className="court-tools">
        <summary>Studio · {length} m</summary>
        <button onClick={start}>Play rally</button>
        <fieldset>
          <legend>Court length</legend>
          {lengths.map((v) => (
            <button key={v} aria-pressed={length === v} onClick={() => size(v)}>
              {v} m
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend>Formation</legend>
          {formations.map((v) => (
            <button key={v} aria-pressed={formation === v} onClick={() => place(v)}>
              {v}
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend>Camera</legend>
          {shots.map((v) => (
            <button
              key={v}
              aria-pressed={shot === v}
              onClick={() => {
                settle(false);
                view(v);
                replay((n) => n + 1);
              }}
            >
              {v}
            </button>
          ))}
        </fieldset>
        <button aria-pressed={classic} onClick={() => swap((v) => !v)}>
          Classic
        </button>
        <button aria-pressed={effects} onClick={() => shade((v) => !v)}>
          Full detail
        </button>
        <button onClick={() => pause((v) => !v)}>{paused ? "Resume" : "Pause"}</button>
      </details>
    </main>
  );
}
