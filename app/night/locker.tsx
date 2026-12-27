import Link from "next/link";
import { ArrowUpRight, Rotate3D, Smile } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Athlete } from "../crew";
import { avatarName } from "../profile/guest";
import { useStage } from "./use-stage";
import { Switch } from "./switch";
import "./locker.css";

const cast = ["wave", "king", "volley", "ember", "lucky"] as const;
const moves = ["Wave","Air Guitar","Hip Roll","Swing Turn"] as const;
const load = () => import("./turntable");

export function Locker({ phone }: { phone: boolean }) {
  const canvas = useStage(load);
  const [player,setPlayer] = useState<typeof cast[number]>("king");
  const [move,setMove] = useState(0);
  const [smile,setSmile] = useState(true);
  const drag = useRef({ x: 0, angle: 0 });
  useEffect(() => {
    canvas.current?.dispatchEvent(new Event("redraw"));
  }, [canvas,player,move,smile]);
  return <section className="night-locker wrap" aria-label="Meet the players">
    <div className="night-dressing" data-reveal>
      <h2>Meet your<br />alter <em>ego.</em></h2>
      <p>Pick your kit. Practise your victory dance. You can work on winning later.</p>
      <div className="night-cast" role="group" aria-label="Pick a character">
        {cast.map(id => <button key={id} aria-label={avatarName(id)} title={avatarName(id)}
          style={{backgroundImage: `url(/avatars/${id}-happy.webp)`}}
          aria-pressed={player === id} onClick={() => {
            setPlayer(id);
            if (canvas.current) canvas.current.dataset.yaw = "0";
          }} />)}
      </div>
      <Switch label="Pick a celebration" items={moves} index={move} select={setMove} />
      <Link href={phone ? "/join" : "/profile"}>{phone ? "Join a room" : "Set up your profile"} <ArrowUpRight /></Link>
    </div>
    <div className="night-toy">
      <div className="night-model">
        <canvas ref={canvas} tabIndex={0} role="slider" aria-label="Rotate character" aria-valuemin={-180} aria-valuemax={180} aria-valuenow={0}
          data-player={player} data-move={moves[move]} data-smile={smile} data-yaw="0"
          onPointerDown={e => {
            drag.current = { x: e.clientX, angle: Number(e.currentTarget.dataset.yaw) };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={e => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) rotate(e.currentTarget, drag.current.angle+(e.clientX-drag.current.x)*.016);
          }}
          onPointerUp={e => {
            if (Math.abs(e.clientX-drag.current.x)>6) return;
            const box = e.currentTarget.getBoundingClientRect();
            if (e.clientY-box.top<box.height*.44) setSmile(v=>!v);
            else setMove(v=>(v+1)%moves.length);
          }}
          onKeyDown={e => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              rotate(e.currentTarget,Number(e.currentTarget.dataset.yaw)+(e.key === "ArrowRight" ? .4 : -.4));
            }
          }} />
        <span><Athlete id={player} /></span>
      </div>
      <div className="night-spin"><Rotate3D /> Drag to spin <button aria-pressed={smile} aria-label="Smile" onClick={() => setSmile(v=>!v)}><Smile /></button></div>
    </div>
  </section>;
}

function rotate(canvas: HTMLCanvasElement, angle: number) {
  canvas.dataset.yaw = String(angle);
  canvas.setAttribute("aria-valuenow", String(Math.round(Math.atan2(Math.sin(angle),Math.cos(angle))*180/Math.PI)));
  canvas.dispatchEvent(new Event("redraw"));
}
