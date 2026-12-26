import { useEffect, useMemo, useRef, useState } from "react";
import type { Lobby, Seat } from "@/lib/pairing/lobby";
import { Crown, Pencil, Monitor, Plus, Rotate3D, X } from "lucide-react";
import { avatarName } from "../profile/guest";
import { Portrait } from "../profile/profile";
import "./lineup.css";
import type { createLineup } from "./stage";

function Turntable({name,rotate}:{ name:string; rotate:(angle:number)=>void }) {
  const [angle,setAngle] = useState(0);
  const drag = useRef<{pointer:number; origin:number; sideways:boolean; start:number} | null>(null);
  function turn(value:number) {
    const next = ((Math.round(value)%360)+360)%360;
    setAngle(next);
    rotate(next);
  }
  return <div className="turntable" role="slider" tabIndex={0} aria-label={"Rotate "+name}
    aria-valuemin={0} aria-valuemax={359} aria-valuenow={angle} aria-valuetext={angle+" degrees"}
    title="Drag to rotate · Double-click to reset"
    onKeyDown={e=>{
      const steps:Record<string,number> = {ArrowLeft:angle-15,ArrowRight:angle+15,ArrowUp:angle+15,ArrowDown:angle-15,Home:0,End:359};
      if (!Object.hasOwn(steps,e.key)) return;
      e.preventDefault();
      turn(steps[e.key]);
    }}
    onPointerDown={e=>{
      if (e.button!==0 || drag.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const sideways = getComputedStyle(e.currentTarget).getPropertyValue("--sideways").trim()==="1";
      drag.current = {pointer:e.pointerId,sideways,origin:sideways ? e.clientY : e.clientX,start:angle};
    }}
    onPointerMove={e=>{
      const from = drag.current;
      if (from?.pointer!==e.pointerId) return;
      const position = from.sideways ? e.clientY : e.clientX;
      turn(from.start+(position-from.origin)*360/Math.max(200,e.currentTarget.clientWidth));
    }}
    onLostPointerCapture={()=>{drag.current=null;}}
    onDoubleClick={()=>turn(0)}>
    <Rotate3D size={18} aria-hidden="true"/>
  </div>;
}

export function Lineup({ room, focusId, invite, remove, screen, edit, canRemove }: { room: Lobby; focusId?:string; screen?:number; edit?:(player:Seat)=>void; invite?: () => void; remove?: (player: Seat) => void; canRemove?: (player: Seat) => boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<ReturnType<typeof createLineup> | null>(null);
  const people = useRef<Seat[]>([]);
  const [loaded,setLoaded] = useState(false);
  const grouped = !focusId && room.mode === "Hybrid" && invite !== undefined && room.players.length > 0;
  const seats = useMemo<Seat[]>(() => {
    if (focusId) return room.players.filter(p => p.id === focusId);
    if (!room.players.length) return [{ id:"host", name:room.host.name, profile:room.host, color:"yellow" }];
    return grouped ? [...room.players].sort((a, b) => (a.screen ?? 1) - (b.screen ?? 1)) : room.players;
  }, [room, grouped, focusId]);
  const groups = new Map<number, number>();
  if (grouped) for (const player of seats) {
    const number = player.screen ?? 1;
    groups.set(number, (groups.get(number) ?? 0) + 1);
  }
  const individualTickets = room.seatPairing ?? room.mode === "Couch";
  useEffect(() => {
    let disposed = false;
    void import("./stage").then(({ createLineup }) => {
      if (disposed) return;
      stage.current = createLineup(canvas.current!);
      stage.current.update(people.current);
      setLoaded(true);
    }).catch(() => { /* Portraits also work on machines without WebGL. */ });
    return () => { disposed = true; stage.current?.dispose(); stage.current = null; };
  }, []);
  useEffect(() => {
    if (JSON.stringify(people.current) === JSON.stringify(seats)) return;
    people.current = seats;
    stage.current?.update(seats);
  }, [seats]);
  return <div className="lineup">
    <div className="formation" data-size={seats.length}>
      {grouped && <div className="laptop-groups" aria-label="Laptop groups"
        style={{ gridTemplateColumns: [...groups.values()].map(count => `minmax(0, ${count}fr)`).join(" ") }}>
        {[...groups].map(([number, count]) => <div key={number} data-current={number === screen}>
          <Monitor size={15} aria-hidden />
          <span>{number === screen ? "This laptop" : number === 1 ? "Host laptop" : `Laptop ${number}`}</span>
          <small>{count} {count === 1 ? "player" : "players"}</small>
        </div>)}
      </div>}
      {!loaded && <div className="podiums">{seats.map(p => <div key={p.id}>
        <Portrait key={p.bot ?? "profile"} id={p.bot ?? p.profile?.avatar ?? "wave"} face={p.profile?.expression}/>
        <i className={p.ready ? "is-ready" : ""}/>
      </div>)}</div>}
      <canvas ref={canvas} aria-hidden="true"/>
      <div className="tags">{seats.map(p => <span key={p.id}>
        {loaded && <Turntable key={p.bot ?? "profile"} name={p.name} rotate={degrees=>stage.current?.rotate(p.id,degrees)}/>}
        {invite && <em data-ready={!!p.ready && (!individualTickets || !!p.paired || !!p.keyboard)}>{individualTickets && p.seat && !p.paired && !p.keyboard ? room.game==="Dodgeball" ? "Choose controls" : "Waiting for phone" : p.ready ? "✓ Ready" : p.id==="host" || p.seat==="host" ? "Host" : p.paired ? (p.bot ? "Choosing" : "Connected") : "Joined"}</em>}
        <b data-ready={!!p.ready}>{!invite && p.seat==="host" && <Crown size={13} aria-label="Host"/>}{p.ready && !invite && "✓ "}{edit && p.seat && (p.screen ?? 1)===screen ?
            <button className="seat-name" aria-label={(individualTickets && !p.paired && !p.keyboard ? "Pair phone for " : room.game ? "Edit pick for " : "Controls for ")+p.name} onClick={()=>edit(p)}><span>{p.name}</span>
              <i>{individualTickets && !p.paired && !p.keyboard ? room.game==="Dodgeball" ? "Controls" : "Pair" : room.game ? <><Pencil size={12}/>{room.game === "Racing" ? "Edit kart" : "Edit bot"}</> : <><Pencil size={12}/>Edit</>}</i>
            </button>
            : <span>{p.name}</span>}
          {remove && p.seat!=="host" && p.id!=="host" && (canRemove?.(p) ?? true) && <button aria-label={"Remove "+p.name} onClick={() => remove(p)}><X size={14}/></button>}
        </b>
        {invite && p.id!=="host" && <small className="seat-detail">
          {p.team && <span className="team-marker" data-team={p.team}>{p.team}</span>}
          {!room.solo && !grouped && !focusId && <>Screen {p.screen ?? 1}{p.bot && " · " + avatarName(p.bot)}</>}
          {(room.solo || grouped || focusId) && !p.team && p.bot && avatarName(p.bot)}
        </small>}
      </span>)}</div>
    </div>
    {invite && room.mode !== "Hybrid" && room.players.length < room.capacity && <button className="add-seat" onClick={invite} aria-label="Add player"><Plus/></button>}
  </div>;
}
