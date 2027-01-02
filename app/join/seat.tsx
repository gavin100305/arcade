import { TVExit } from "./tv-exit";
import { TVPanel } from "./tv-panel";
import { RoomName } from "../lobby/room-name";
import { Pencil } from "lucide-react";
import {PhonePenalties} from "../penalties/pad";
import { progressKey, type Game } from "../training/lessons";
import {PhoneCourt} from "../dodgeball/controller";
import {ControlTest} from "../boxing/control-test";
import {BoxingController} from "../boxing/controller";
import { raceModes, trackNames } from "@/lib/pairing/lobby";
import { watchLobby } from "./lobby-watch";
import {Controller} from "../couch/controller";
import { useEffect, useRef, useState } from "react";
import { Check, Hand,Gamepad2 } from "lucide-react";
import { teams, avatarName, type Avatar } from "../profile/guest";
import { useLandscapeController } from "./orientation";
import { Lineup } from "../lobby/lineup";
import { Portrait } from "../profile/profile";
import type { Lobby } from "@/lib/pairing/lobby";
import type { Membership } from "./invite";

function TrainingButton({ game, start }: { game: Game; start: () => void }) {
  // The button remounts on a game switch and on return from the tutorial.
  const [trained] = useState(() => {
    try {
      return localStorage.getItem(progressKey(game)) === "complete";
    } catch {
      return false;
    }
  });
  return <button className="join-back training-start" onClick={start}
    aria-label={trained ? "Tutorial complete · Practise again" : "Controller tutorial"}>
    {trained ? <Check size={18}/> : <Gamepad2 size={18}/>} Tutorial
  </button>;
}

export function Seat({ membership, disconnected, initial }: { initial?: Lobby; membership: Membership; disconnected: () => void }) {
  useLandscapeController();
  const [remote,showRemote]=useState(true);
  const [renaming, rename] = useState(false);
  const [testing,setTesting]=useState<Lobby["game"]>(null);
  const [room, setRoom] = useState<Lobby | undefined>(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const endpoint = `/api/pairing/rooms/${membership.room}/lobby?player=${membership.playerId}`;
  const me = room?.players.find(p => p.id === membership.playerId);

  const watcher = useRef<ReturnType<typeof watchLobby> | null>(null);
  const pendingFinish = useRef(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    const current = watcher.current = watchLobby(endpoint, membership.bearer, data => {
      if (data.race) {
        // Never let a late pick response replace a running controller.
        if (pending.current && !pendingFinish.current) {
          pending.current.abort();
          pending.current = null;
          setBusy(false);
        }
        showRemote(true);
        rename(false);
        setTesting(null);
        if (!pendingFinish.current) setError("");
      } else setTesting(prev=>prev===data.game?prev:null);
      setRoom(previous => JSON.stringify(previous) === JSON.stringify(data) ? previous : data);
      setError(prev => prev === "Reconnecting…" ? "" : prev);
    }, disconnected, () => setError("Reconnecting…"));
    return () => {
      current.dispose();
      watcher.current = null;
      pending.current?.abort();
      pending.current = null;
    };
  }, [disconnected, endpoint, membership.bearer]);

  async function choose(bot?: Avatar, ready?: boolean, name?: string, command?:Record<string,unknown>) {
    if (busy || pending.current || !room) return;
    pendingFinish.current = command?.action==="finish";
    const request = pending.current = new AbortController();
    const timeout = window.setTimeout(() => request.abort(), 6000);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST", signal: request.signal, headers: { Authorization: "Bearer " + membership.bearer, "Content-Type": "application/json" },
        body: JSON.stringify(command ?? (name ? { action:"rename", name } : bot ? { game: room.game, bot, ready } : { action: "wave" })),
      });
      const data = await response.json();
      if (request !== pending.current) return;
      if (response.ok) { setRoom(data); return true; }
      else setError(data.error.message);
    } catch {
      if (request === pending.current) setError("Reconnecting…");
    } finally {
      clearTimeout(timeout);
      if (request === pending.current) {
        pending.current = null;
        setBusy(false);
        watcher.current?.refresh();
      }
    }
  }

  const host = !!room?.tv && me?.seat==="host";
  function send(action:string,options?:Record<string,unknown>) {
    void choose(undefined,undefined,undefined,{tv:true,game:room?.game,action,...options});
  }
  if (host && room && me && remote && !room.race && !testing)
    return <TVPanel {...{room,me,error,busy,send}} pick={choose} close={()=>showRemote(false)}/>;
  const menu = host && room?.race && <TVExit key={"tv-"+room.race.id} race={room.race.id} {...{send,busy,error}}/>;
  if(room?.game==="Penalties"&&me&&(room.race?.shootout||testing==="Penalties"))return <>{menu}<PhonePenalties
    offline={error==="Reconnecting…"} key={room.race?.id??"tutorial"} board={room.race?.shootout} race={room.race?.id} endpoint={endpoint} bearer={membership.bearer}
    index={room.players.indexOf(me)} name={me.name} refresh={()=>watcher.current?.refresh()} close={()=>setTesting(null)}/></>;
  if(room?.game==="Dodgeball"&&me&&(room.race||testing==="Dodgeball"))return <>{menu}<PhoneCourt key={room.race?.id??"test"} race={room.race} players={room.players} id={me.id} endpoint={endpoint} bearer={membership.bearer} close={()=>setTesting(null)}/></>;
  if(room?.game==="Boxing"&&room.race&&me)return <>{menu}<BoxingController remote={(me.screen ?? 1)>1} seat={me.id} bot={me.bot ?? "boxing"} key={room.race.id} race={room.race} name={me.name} index={room.players.indexOf(me)} endpoint={endpoint} bearer={membership.bearer}/></>;
  if(room?.game==="Boxing"&&testing==="Boxing"&&me)return <ControlTest bot={me.bot ?? "boxing"} close={()=>setTesting(null)} index={room.players.indexOf(me)}/>;
  const kart=teams.Racing.find(bot=>bot===me?.bot);
  if(room?.game==="Racing"&&(room.race||testing==="Racing")&&me&&(kart||!room.race))return <>{menu}<Controller mirror={(me.screen ?? 1)>1} key={room.race?.id??"demo"} close={()=>setTesting(null)} endpoint={endpoint} bearer={membership.bearer} race={room.race} index={room.players.indexOf(me)} racer={{id:me.id,name:me.name,bot:kart ?? teams.Racing[0]}}/></>;
  const gameName = room?.game==="Racing" ? "Car Racing" : room?.game==="Penalties" ? "Penalty Shootout" : room?.game;
  return <>
    {me && <strong><button className="phone-rename" aria-label={"Edit name for "+me.name} onClick={()=>rename(true)}>
      <span>{me.name}</span><Pencil size={14}/></button></strong>}
    {me && renaming && <NameDialog name={me.name} busy={busy} error={error}
      save={name=>choose(undefined,undefined,name)} cancel={()=>rename(false)}/>}
    <div className="seat">
    {!room && <p className="seat-pending" role="status"><Gamepad2 size={22}/>{error || "Connecting to the lobby…"}</p>}
    {room && <>
      {host ? <button className="tv-open" onClick={()=>showRemote(true)}>TV menu</button> :
      <div className="controller-game">
        <strong>{room.game==="Racing" ? trackNames[room.track ?? "keys"] : gameName ?? "Waiting for host"}{room.game==="Racing" && ` · ${raceModes[room.weather ?? "day"]} · ${room.laps ?? 1} ${(room.laps ?? 1)===1?"lap":"laps"}`}{room.game==="Boxing" && (room.boxingRounds===1 ? " · 1 round" : " · Best of "+(room.boxingRounds ?? 3))}{me?.team && <> · Team {me.team}</>}</strong>
        <span aria-live="polite">{room.players.filter(p=>p.ready).length}/{room.players.length} ready</span>
      </div>}
      <Lineup room={room} focusId={membership.playerId}/>
      <div className="seat-controls">
        {room.game ? <>
        <div className="bot-strip">
          <h3>{me?.bot ? (room.game==="Racing" ? "Your kart · " : "Your pick · ")+avatarName(me.bot) : "Pick a bot"}</h3>
          <div className="seat-bots">
            {teams[room.game].map(bot => <button key={bot} aria-label={avatarName(bot)}
              aria-pressed={me?.bot === bot} disabled={busy || room.players.some(p => !p.cpu && p.id !== me?.id && p.bot === bot)}
              onClick={() => me?.bot !== bot && choose(bot, false)}><Portrait id={bot}/></button>)}
        </div>
        </div>
        <button className="join-primary" disabled={busy || !me?.bot} aria-pressed={!!me?.ready}
          onClick={() => me?.bot && choose(me.bot,!me.ready)}>{me?.ready ? <><Check/>Ready · Undo</> : "Ready up"}</button>
        </> : <p>The host is choosing a game.</p>}
        {room.game==="Penalties"?<button className="join-back training-start" onClick={()=>setTesting("Penalties")}><Gamepad2 size={18}/> Tutorial</button>:room.game==="Racing"||room.game==="Boxing"||room.game==="Dodgeball" ? <TrainingButton key={room.game} game={room.game} start={()=>setTesting(room.game)}/> : <button className="join-back" aria-label="Wave to everyone" disabled={busy} onClick={() => choose()}><Hand size={18}/>Wave<span> to everyone</span></button>}
      </div>
    </>}
    {room && !renaming && error && <p role="alert">{error}</p>}
  </div></>;
}

function NameDialog({error, ...props}: React.ComponentProps<typeof RoomName> & {error:string}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const node=ref.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={ref} className="phone-name-dialog" aria-label="Edit player name"
    onCancel={event=>{event.preventDefault(); if (!props.busy) props.cancel?.();}}>
    <RoomName {...props}/>
    {error && <p role="alert">{error}</p>}
  </dialog>;
}
