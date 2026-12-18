import {Controller} from "../couch/controller";
import { useEffect, useRef, useState } from "react";
import { Check, Hand,Gamepad2 } from "lucide-react";
import { teams, avatarName, type Avatar } from "../profile/guest";
import { useLandscapeController } from "./orientation";
import { Lineup } from "../lobby/lineup";
import { Portrait } from "../profile/profile";
import type { Lobby } from "@/lib/pairing/lobby";
import type { Membership } from "./invite";

export function Seat({ membership, disconnected }: { membership: Membership; disconnected: () => void }) {
  useLandscapeController();
  const [testing,setTesting]=useState(false);
  const [room, setRoom] = useState<Lobby>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const endpoint = `/api/pairing/rooms/${membership.room}/lobby?player=${membership.playerId}`;
  const me = room?.players.find(p => p.id === membership.playerId);

  useEffect(() => {
    if (busy) return;
    let controller: AbortController;
    let disposed = false;
    let timer: number;
    let quickUntil=0;
    async function sync() {
      const current = revision.current;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(endpoint, {
          signal: controller.signal, cache: "no-store", headers: { Authorization: "Bearer " + membership.bearer },
        });
        if (disposed || current !== revision.current) return;
        if ([401,404,410].includes(response.status)) return disconnected();
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (disposed || current !== revision.current) return;
        if(data.race||data.game!=="Racing")setTesting(false);
        if(data.race&&!data.race.answer&&!quickUntil)quickUntil=Date.now()+9000;
        if(!data.race||data.race.answer)quickUntil=0;
        setRoom(data);
        setError(prev => prev === "Reconnecting…" ? "" : prev);
      } catch {
        if (!disposed) setError("Reconnecting…");
      } finally {
        clearTimeout(timeout);
      }
      if (!disposed) timer = window.setTimeout(sync, Date.now()<quickUntil ? 350 : 1500);
    }
    void sync();
    return () => { disposed = true; clearTimeout(timer); controller.abort(); };
  }, [busy, disconnected, endpoint, membership.bearer]);

  async function choose(bot?: Avatar, ready?: boolean) {
    if (busy || !room) return;
    revision.current++;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { Authorization: "Bearer " + membership.bearer, "Content-Type": "application/json" },
        body: JSON.stringify(bot ? { game: room.game, bot, ready } : { action: "wave" }),
      });
      const data = await response.json();
      if (response.ok) setRoom(data);
      else setError(data.error.message);
    } catch { setError("Couldn't update your pick. Try again."); }
    finally { setBusy(false); }
  }

  const kart=teams.Racing.find(bot=>bot===me?.bot);
  if(room?.mode==="Couch"&&room.game==="Racing"&&(room.race||testing)&&me&&kart)return <Controller key={room.race?.id??"demo"} close={()=>setTesting(false)} endpoint={endpoint} bearer={membership.bearer} race={room.race} index={room.players.indexOf(me)} racer={{id:me.id,name:me.name,bot:kart}}/>;
  const gameName = room?.game==="Racing" ? "Car Racing" : room?.game==="Penalties" ? "Penalty Shootout" : room?.game;
  return <div className="seat">
    {!room && <p className="seat-pending" role="status"><Gamepad2 size={22}/>{error || "Connecting to the lobby…"}</p>}
    {room && <>
      <div className="controller-game">
        <strong>{gameName ?? "Waiting for host"}{room.mode==="Couch" && room.game==="Racing" && ` · ${room.laps ?? 1} ${(room.laps ?? 1)===1?"lap":"laps"}`}{me?.team && <> · Team {me.team}</>}</strong>
        <span aria-live="polite">{room.players.filter(p=>p.ready).length}/{room.players.length} ready</span>
      </div>
      <Lineup room={room} focusId={membership.playerId}/>
      <div className="seat-controls">
        {room.game ? <>
        <div className="bot-strip">
          <h3>{me?.bot ? (room.game==="Racing" ? "Your kart · " : "Your pick · ")+avatarName(me.bot) : "Pick a bot"}</h3>
          <div className="seat-bots">
            {teams[room.game].map(bot => <button key={bot} aria-label={avatarName(bot)}
              aria-pressed={me?.bot === bot} disabled={busy || room.players.some(p => p.id !== me?.id && p.bot === bot)}
              onClick={() => me?.bot !== bot && choose(bot, false)}><Portrait id={bot}/></button>)}
        </div>
        </div>
        <button className="join-primary" disabled={busy || !me?.bot} aria-pressed={!!me?.ready}
          onClick={() => me?.bot && choose(me.bot,!me.ready)}>{me?.ready ? <><Check/>Ready · Undo</> : "Ready up"}</button>
        </> : <p>The host is choosing a game.</p>}
        {room.game==="Racing"&&room.mode==="Couch" ? <button className="join-back" onClick={()=>setTesting(true)}><Gamepad2 size={18}/>Controls</button> : <button className="join-back" aria-label="Wave to everyone" disabled={busy} onClick={() => choose()}><Hand size={18}/>Wave<span> to everyone</span></button>}
      </div>
    </>}
    {room && error && <p role="alert">{error}</p>}
  </div>;
}
