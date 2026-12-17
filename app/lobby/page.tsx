"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Crown, Monitor, RefreshCw, X } from "lucide-react";
import { games, avatarName } from "../profile/guest";
import { Portrait } from "../profile/profile";
import { Playfield } from "../playfield";
import { RoadDemo } from "../road-demo";
import { Setup } from "./setup";
import { Duel } from "./duel";
import { Lineup } from "./lineup";
import { auth, endpoint, remember, restore, type Session } from "./session";
import "../landing.css";
import "./lobby.css";

function Room({ initial, exit }: {initial: Session; exit: (message?:string) => void}) {
  const [session,setSession] = useState(initial);
  const [room,setRoom] = useState(initial.room);
  const [seconds,setSeconds] = useState(0);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [offline,setOffline] = useState(false);
  const version = useRef(0);
  const {invite,screen} = session;
  const host = !screen;
  const url = endpoint(session);
  const game = games.indexOf(room.game);
  const here = screen ?? 1;
  const count = room.players.filter(p => p.ready).length;

  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((invite.expiresAt-Date.now())/1000)));
    tick();
    const id = setInterval(tick,1000);
    return () => clearInterval(id);
  },[invite]);

  useEffect(() => {
    if (busy) return;
    const controller = new AbortController();
    let timer: number;
    async function sync() {
      const rev = version.current;
      try {
        const res = await fetch(url, {headers:auth(session),signal:controller.signal,cache:"no-store"});
        if (controller.signal.aborted || rev !== version.current) return;
        if ([401,403,404,410].includes(res.status)) return exit("This room is no longer active.");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (controller.signal.aborted || rev !== version.current) return;
        setRoom(data.room);
        setOffline(false);
      } catch { if (!controller.signal.aborted) setOffline(true); }
      if (!controller.signal.aborted) timer = window.setTimeout(sync,document.hidden ? 5000 : 1200);
    }
    void sync();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [session,busy,exit,url]);

  async function change(action:"renew"|"end"|"manage", patch?:object) {
    if (busy) return;
    if (action==="end" && !confirm(host ? "End the room for everyone?" : "Disconnect this laptop and its players?")) return;
    version.current++;
    setBusy(true); setError("");
    try {
      const path = action==="manage" ? "/lobby" : action==="renew" && host ? "/invite" : "";
      const res = await fetch(url+path, { method: action==="manage" ? "PATCH" : action==="end" ? "DELETE" : "POST",
        headers: { ...auth(session), "Content-Type":"application/json" }, body:JSON.stringify(patch) });
      if (!res.ok) throw new Error();
      if (action==="end") return exit();
      const data = await res.json();
      if (action==="manage") setRoom(data);
      else {
        const next = {...session,room,invite:data.invite};
        remember(next); setSession(next);
      }
    } catch { setError("Couldn’t update this room. Try again."); }
    finally { setBusy(false); }
  }

  const step = (by:number) => change("manage",{game:games[(game+by+games.length)%games.length]});
  return <>
    <div className="lobby-title">
      <h1>Game lobby<span>.</span></h1>
      <div><Monitor size={19}/>{room.mode} · Screen {here} · {room.screens.length} linked</div>
      <button disabled={busy} onClick={() => change("end")}>{host?"End room":"Leave screen"}</button>
    </div>
    {offline && <p role="status">Reconnecting…</p>}
    {error && <p role="alert">{error}</p>}
    <div className="lobby-columns">
      <section className="crew-panel">
        <div className="stage-case">
          <div className="game-step">
            {host && <button disabled={busy} aria-label="Previous game" onClick={() => step(-1)}><ChevronLeft/></button>}
            <h2>{room.game === "Penalties" ? "Penalty Shootout" : room.game === "Racing" ? "Car Racing" : room.game}</h2>
            {host && <button disabled={busy} aria-label="Next game" onClick={() => step(1)}><ChevronRight/></button>}
          </div>
          <Lineup room={room}/>
        </div>
        <div className="roster-heading">
          <strong><Crown size={19}/>Host · {room.host.name}</strong>
          <span aria-live="polite">{room.players.length}/{room.capacity} players · {count} ready</span>
        </div>
        <div className="lobby-roster">
          {Array.from({length:room.capacity},(_,i) => {
            const p = room.players[i];
            return p ? <div className="occupied" key={p.id}>
              <Portrait id={p.profile?.avatar ?? "wave"} face={p.profile?.expression}/>
              <div><strong>{p.name}</strong><small>Screen {p.screen ?? 1} · {p.bot ? avatarName(p.bot) : "Picking"}</small></div>
              <b data-ready={!!p.ready}>{p.ready && <Check size={13}/>}{p.ready?"Ready":"Waiting"}</b>
              {host && <button disabled={busy} aria-label={"Remove "+p.name} onClick={() => {
                if (confirm("Remove "+p.name+" from this room?")) void change("manage",{ remove:p.id });
              }}><X size={16}/></button>}
            </div> : <div className="vacant" key={i}>P{i+1} · Open slot</div>;
          })}
        </div>
        <p>Multiplayer rounds are in development. Pick a bot and ready up on your phone.</p>
      </section>
      <aside className="invite-ticket">
        <h2>Scan to join</h2>
        <p>Pair a phone with screen {here}.</p>
        {seconds > 0 ? <>
          <Image src={invite.qrCode} unoptimized alt="Room invitation QR code" width={306} height={306}/>
          <small>Room code</small>
          <strong className="room-digits">{invite.code.slice(0,4)} {invite.code.slice(4)}</strong>
        </> : <p>Invite expired. Get a fresh code below.</p>}
        <button disabled={busy} onClick={() => change("renew")}><RefreshCw size={16}/>New code {seconds>0 && `· ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`}</button>
        <div className="ticket-stub">
          {host && room.mode!=="Couch" ? "Friends on laptops can enter this code under “Join as a laptop”, then scan their own QR." :
          "No camera? Open Arcade on your phone, choose Join room and enter this code."}
        </div>
      </aside>
    </div>
  </>;
}

export default function LobbyPage() {
  const [session,setSession] = useState<Session | null>();
  const [local,setLocal] = useState(0);
  const [notice,setNotice] = useState("");
  useEffect(() => {
    function resume() { setSession(restore() ?? null); }
    resume();
    window.addEventListener("pageshow",resume);
    return () => window.removeEventListener("pageshow",resume);
  },[]);
  function exit(message="") { remember(); setSession(null); setNotice(message); }
  return <div className="landing lobby-page">
    <Playfield/>
    <header><Link href="/" className="wordmark"><span className="bot-mark"><i/></span>Arcade</Link>
      <Link href="/games"><ArrowLeft size={18}/>Game library</Link>
    </header>
    <main>
      {notice && <p role="status">{notice}</p>}
      {session ? <Room initial={session} exit={exit}/> : session === null &&
        <Setup enter={next => { remember(next); setSession(next); setNotice(""); }} local={setLocal}/>}
    </main>
    {local===1 && <RoadDemo onClose={() => setLocal(0)}/>}
    {local===2 && <Duel close={() => setLocal(0)}/>}
  </div>;
}
