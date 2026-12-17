import { useEffect, useMemo, useRef, useState } from "react";
import type { Lobby, Seat } from "@/lib/pairing/lobby";
import { Portrait } from "../profile/profile";
import { Scenery } from "../games/scene";
import "./lineup.css";
import type { createLineup } from "./stage";

const scenery = { Racing:"racing", Boxing:"boxing", Bowling:"bowling", Penalties:"football", Dodgeball:"dodgeball" } as const;

export function Lineup({ room }: { room: Lobby }) {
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
  return <div className="lineup" aria-hidden="true">
    <div className={`game-scene ${id}`} key={id}><Scenery id={id}/></div>
    <div className="podiums">{seats.map(p => <div key={p.id}>
      {!loaded && <Portrait id={p.profile?.avatar ?? "wave"}/>}
      <i className={p.ready ? "is-ready" : ""}/>
    </div>)}</div>
    <canvas ref={canvas}/>
    <div className="tags">{seats.map(p => <span key={p.id}><b data-ready={!!p.ready}>{p.ready && "✓ "}{p.name}</b></span>)}</div>
  </div>;
}
