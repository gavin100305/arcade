import Link from "next/link";
import { ArrowUpRight, Rotate3D } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Athlete } from "../crew";
import { avatarName } from "../profile/guest";
import { useStage } from "./use-stage";
import { cast, moves } from "./cast";
import "./locker.css";

const load = () => import("./turntable");
const slots = [-2, -1, 0, 1, 2];

export function Locker({ phone }: { phone: boolean }) {
  const canvas = useStage(load);
  const [index, setIndex] = useState(2);
  const [move, setMove] = useState(0);
  const [smile, setSmile] = useState(true);
  const drag = useRef({ x: 0, angle: 0, dragged: false });
  const player = cast[index];
  const name = avatarName(player);

  useEffect(() => {
    canvas.current?.dispatchEvent(new Event("redraw"));
  }, [canvas, index, move, smile]);

  function select(slot: number) {
    setIndex((index + slot + cast.length) % cast.length);
    setMove(0);
    setSmile(true);
    canvas.current?.setAttribute("data-yaw", "0");
  }

  return <section id="players" className="night-locker wrap" aria-label="Meet the players">
    <h2 data-reveal>Pick your <em>player.</em></h2>
    <div className="bot-lineup" role="group" aria-label="Choose a bot">
      <canvas ref={canvas} aria-hidden data-index={index} data-player={player}
        data-move={move} data-smile={smile} data-yaw="0" />
      {slots.map(slot => {
        const id = cast[(index + slot + cast.length) % cast.length];
        const label = avatarName(id);
        return slot ? <button key={slot} className="bot-slot" data-distance={Math.abs(slot)}
          aria-label={label} onClick={() => select(slot)}>
          <span className="bot-still"><Athlete id={id} /></span>
          <span className="bot-name" key={id}>{label}</span>
        </button> : <button key={slot} className="bot-slot bot-focus"
          aria-label={name + " · Next celebration"} aria-describedby="lineup-tip"
          onPointerDown={e => {
            drag.current = { x: e.clientX, angle: Number(canvas.current?.dataset.yaw), dragged: false };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            if (!canvas.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const dx = e.clientX - drag.current.x;
            if (Math.abs(dx) > 5) drag.current.dragged = true;
            if (drag.current.dragged) rotate(canvas.current, drag.current.angle + dx * .02);
          }}
          onClick={e => {
            if (e.detail && drag.current.dragged) return;
            const bounds = e.currentTarget.getBoundingClientRect();
            if (e.detail && e.clientY - bounds.top < bounds.height * .36) setSmile(value => !value);
            setMove(value => (value + 1) % moves.length);
          }}
          onKeyDown={e => {
            if (!canvas.current) return;
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              rotate(canvas.current, Number(canvas.current.dataset.yaw) + (e.key === "ArrowRight" ? .4 : -.4));
            }
          }}>
          <span className="bot-still"><Athlete id={id} /></span>
          <span className="bot-name" key={id} aria-live="polite">{name}</span>
        </button>;
      })}
    </div>
    <div className="lineup-foot">
      <span id="lineup-tip"><Rotate3D aria-hidden /> Drag to spin · Tap to celebrate</span>
      {!phone && <Link href={`/profile?avatar=${player}`}>Use {name} on my profile <ArrowUpRight aria-hidden /></Link>}
    </div>
  </section>;
}

function rotate(canvas: HTMLCanvasElement, angle: number) {
  canvas.dataset.yaw = String(angle);
  canvas.dispatchEvent(new Event("redraw"));
}
