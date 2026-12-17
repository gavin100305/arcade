"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Copy, Check, Smartphone, Users, ChevronLeft, ChevronRight, Crown, Monitor, RefreshCw, X } from "lucide-react";
import { games } from "../profile/guest";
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
  const [copied,setCopied] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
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
  const laptopCode = host && room.mode !== "Couch";
  const digits = invite.code.slice(0,4)+" "+invite.code.slice(4);
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(invite.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false),1800);
    } catch {
      window.prompt("Copy this laptop room code", invite.code);
    }
  }
  const invitePlayers = () => dialog.current?.showModal();
  return <section className="arena" aria-label="Game lobby">
    <Lineup room={room} invite={invitePlayers} remove={host && !busy ? player => {
      if (confirm("Remove "+player.name+" from this room?")) void change("manage",{ remove:player.id });
    } : undefined}/>
    <div className="arena-top">
      <div className="host-id">
        <Portrait id={room.host.avatar} face={room.host.expression}/>
        <div><small><Crown size={16}/>Host</small><strong>{room.host.name}</strong></div>
      </div>
      <div className="room-info">
        <div className="screen-id"><Monitor size={15}/>{room.mode} · Screen {here}<span> · {room.screens.length} linked</span></div>
        {laptopCode && (seconds > 0 ?
          <button className="laptop-code" onClick={copyCode} aria-label={"Copy laptop code "+digits}>
            <span>{copied ? "Copied!" : "Laptop code"}<strong>{digits}</strong></span>
            {copied ? <Check size={18}/> : <Copy size={18}/>}
          </button> :
          <button disabled={busy} onClick={() => change("renew")}><RefreshCw size={18}/>New laptop code</button>)}
      </div>
      <div className="room-actions">
        <Link href="/games"><ArrowLeft size={16}/>Library</Link>
        <button disabled={busy} onClick={() => change("end")}><X size={16}/>{host?"End room":"Leave screen"}</button>
      </div>
    </div>
    <div className="arena-bottom">
      <div className="game-step">
        {host && <button disabled={busy} aria-label="Previous game" onClick={() => step(-1)}><ChevronLeft/></button>}
        <div><small>{host ? "Choose game" : "Selected game"}</small>
          <h2>{room.game === "Penalties" ? "Penalty Shootout" : room.game === "Racing" ? "Car Racing" : room.game}</h2></div>
        {host && <button disabled={busy} aria-label="Next game" onClick={() => step(1)}><ChevronRight/></button>}
      </div>
      <div className="party-count" aria-live="polite">
        <strong><Users size={17}/>{room.players.length}/{room.capacity} players · {count} ready</strong>
        <small>{offline ? "Reconnecting…" : error || (room.players.length ? "Ready up on your phone · Lobby preview" : laptopCode ? "Friends enter the laptop code under Join room" : "Pair a phone to join this screen")}</small>
      </div>
      <button className="invite-open" onClick={invitePlayers}><Smartphone size={19}/>Pair phone</button>
    </div>
    <dialog ref={dialog} className="invite-ticket" aria-label="Invite players">
        <button className="close-ticket" aria-label="Close invitation" onClick={() => dialog.current?.close()}><X/></button>
        <h2>Pair phone</h2>
        <p>Scan with your phone for screen {here}.</p>
        {/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(invite.joinUrl) && <p>For phone access, open this site using the laptop’s Wi-Fi address and create a room there.</p>}
        {seconds > 0 ? <>
          <Image src={invite.qrCode} unoptimized alt="Room invitation QR code" width={306} height={306}/>
          <small>Phone pairing code</small>
          <strong className="room-digits">{digits}</strong>
        </> : <p>Invite expired. Get a fresh code below.</p>}
        <button disabled={busy} onClick={() => change("renew")}><RefreshCw size={16}/>New code {seconds>0 && `· ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`}</button>
        <div className="ticket-stub">
          No camera? Open /join on your phone and enter the code above.
          {laptopCode && " Refreshing also changes the laptop code."}
        </div>
        {error && <p role="alert">{error}</p>}
    </dialog>
  </section>;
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
    {!session && <header><Link href="/" className="wordmark"><span className="bot-mark"><i/></span>Arcade</Link>
      <Link href="/games"><ArrowLeft size={18}/>Game library</Link>
    </header>}
    <main>
      {notice && <p role="status">{notice}</p>}
      {session ? <Room initial={session} exit={exit}/> : session === null &&
        <Setup enter={next => { remember(next); setSession(next); setNotice(""); }} local={setLocal}/>}
    </main>
    {local===1 && <RoadDemo onClose={() => setLocal(0)}/>}
    {local===2 && <Duel close={() => setLocal(0)}/>}
  </div>;
}
