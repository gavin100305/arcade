import { useEffect, useMemo, useRef, useState } from "react";
import type { Lobby, Seat } from "@/lib/pairing/lobby";
import { Plus, X } from "lucide-react";
import { avatarName } from "../profile/guest";
import { Portrait } from "../profile/profile";
import { Scenery } from "../games/scene";
import "./lineup.css";
import type { createLineup } from "./stage";

const scenery = { Racing:"racing", Boxing:"boxing", Bowling:"bowling", Penalties:"football", Dodgeball:"dodgeball" } as const;

export function Lineup({ room, invite, remove, screen, edit }: { room: Lobby; screen?:number; edit?:(player:Seat)=>void; invite?: () => void; remove?: (player: Seat) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<ReturnType<typeof createLineup> | null>(null);
  const people = useRef<Seat[]>([]);
  const [loaded,setLoaded] = useState(false);
  const seats = useMemo<Seat[]>(() => room.players.length ? room.players : [
    { id:"host", name:room.host.name, profile:room.host, color:"yellow" },
  ], [room]);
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
  const id = scenery[room.game];
  return <div className="lineup" aria-hidden={!invite}>
    {!invite && <div className={`game-scene ${id}`} key={id} aria-hidden="true"><Scenery id={id}/></div>}
    <div className="formation" data-size={seats.length}>
      {!loaded && <div className="podiums">{seats.map(p => <div key={p.id}>
        <Portrait id={p.profile?.avatar ?? "wave"}/>
        <i className={p.ready ? "is-ready" : ""}/>
      </div>)}</div>}
      <canvas ref={canvas} aria-hidden="true"/>
      <div className="tags">{seats.map(p => <span key={p.id}>
        {invite && <em data-ready={!!p.ready}>{p.ready ? "✓ Ready" : p.id==="host" || p.seat==="host" ? "Host" : p.paired ? "Choosing" : "Joined"}</em>}
        <b data-ready={!!p.ready}>{p.ready && !invite && "✓ "}{edit && p.seat && (p.screen ?? 1)===screen ?
            <button className="seat-name" aria-label={"Controls for "+p.name} onClick={()=>edit(p)}><span>{p.name}</span></button>
            : <span>{p.name}</span>}
          {remove && p.seat!=="host" && p.id!=="host" && <button aria-label={"Remove "+p.name} onClick={() => remove(p)}><X size={14}/></button>}
        </b>
        {invite && p.id!=="host" && <small>Screen {p.screen ?? 1}{p.bot && " · "+avatarName(p.bot)}</small>}
      </span>)}</div>
    </div>
    {invite && room.players.length < room.capacity && <button className="add-seat" onClick={invite} aria-label="Add player"><Plus/></button>}
  </div>;
}
