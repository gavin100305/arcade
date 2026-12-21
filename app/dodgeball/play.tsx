"use client";
import { createPortal } from "react-dom";
import { useRef, useEffect, useState, useCallback } from "react";
import type { Network } from "../boxing/network";
import { display } from "./display";
import { clock, rally, step, input, carrying, type Input } from "./rally";
import { drill, keyboard } from "./drill";
import { connect } from "./network";
import { lineup } from "./wire";
import { Controls } from "./controller";
import { idleDisplay } from "../couch/shared";
import "./play.css";
export default function Play({ exit, network }: { exit: () => void; network?: Network }) {
  const canvas = useRef<HTMLDivElement>(null),
    overlay = useRef<HTMLCanvasElement>(null),
    hud = useRef<HTMLDivElement>(null);
  const initial = useRef(network),
    link = useRef<ReturnType<typeof connect> | null>(null);
  const touch = useRef<Input | undefined>(undefined);
  const send = useCallback((u: Input) => {
    touch.current = u;
  }, []);
  const [tablet, show] = useState(-1),
    [info, update] = useState(() => idleDisplay("Ready"));
  useEffect(() => {
    const n = initial.current;
    const view = display(canvas.current!, overlay.current!);
    const s = rally(),
      advance = clock();
    const net = (link.current = n
      ? connect(n, s, () => {
          const u = touch.current;
          if (u)
            touch.current = {
              ...input(),
              x: u.x,
              z: u.z,
              aim: u.aim,
              charge: u.charge,
              style: u.style,
              target: u.target,
            };
          return u;
        })
      : null);
    const keys = net ? null : keyboard();
    let frame = 0,
      last = 0,
      done = 0,
      waiting = "",
      lastInfo = "";
    const index = net?.localIndex ?? 0;
    function draw(now: number) {
      if (!last && matchMedia("(pointer:coarse)").matches && index >= 0) show(index);
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      advance(dt, (behind) => {
        const data = net?.inputs(now - behind);
        waiting = data?.waiting ?? "";
        if (net?.remote || waiting) return;
        if (done) {
          if (!--done) Object.assign(s, rally());
          return;
        }
        step(s, data?.inputs ?? [keys!.sample(now - behind), drill(s, 1), drill(s, 2), drill(s, 3)]);
        if ([0, 2].some((i) => s.players[i].out && s.players[i + 1].out)) done = 120;
      });
      view.draw(s, dt);
      const p = s.players[index];
      const caption =
        waiting ||
        (done
          ? "Next rally"
          : s.tick - s.at < 44 && s.event
            ? s.event
            : p
              ? "P" + (index + 1) + " → P" + (p.target + 1)
              : "Dodgeball");
      hud.current!.textContent = caption;
      if (process.env.NODE_ENV === "development") hud.current!.dataset.target = String(s.players[0].target);
      if (p) {
        const power = carrying(s, index) ? "Block" : "Catch";
        if (lastInfo !== power + p.target) {
          lastInfo = power + p.target;
          update({ ...idleDisplay(""), power, speed: p.target + 1 });
        }
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      net?.dispose();
      link.current = null;
      keys?.dispose();
      view.dispose();
    };
  }, []);
  useEffect(() => {
    if (network) link.current?.sync(network.race);
  }, [network]);
  return createPortal(
    <main className="db-play">
      <div ref={canvas} />
      <canvas ref={overlay} />
      {!network?.screen || network.screen === 1 ? <button onClick={exit}>Exit</button> : null}
      <div className="db-score" ref={hud} />
      {tablet >= 0 ? (
        <Controls
          compact
          players={lineup(network?.players ?? []).map((o) => o.p)}
          info={info}
          index={tablet}
          send={send}
        />
      ) : (
        <small>
          WASD Move · Space Throw · Z/X Aim · F Catch · G Dodge · R Cancel · Q Pass · E Target · T Style
        </small>
      )}
    </main>,
    document.body,
  );
}
