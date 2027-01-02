"use client";
import { Lounge } from "../tv/lounge";
import { ArcadeLoader } from "../arcade-loader";
import { soloHref } from "../games/solo";
import { recordMatch } from "../games/history";

import { useScreenAwake } from "../use-screen-awake";
import { raceModes, trackNames, type SoloGame } from "@/lib/pairing/lobby";
import { useEffect, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Share2, Copy, Check, Smartphone, Users, Crown, Monitor, RefreshCw, Shuffle, Gamepad2, Zap, Trophy, UserPlus, X, type LucideIcon } from "lucide-react";
import { Dropdown } from "../dropdown";
import dynamic from "next/dynamic";
const PenaltyMatch=dynamic(()=>import("../penalties/match"),{ssr:false,loading:()=> <ArcadeLoader label="Opening the pitch…"/>});
const Court=dynamic(()=>import("../dodgeball/play"),{ssr:false,loading:()=> <ArcadeLoader label="Opening the court…"/>});
import { Bout } from "../boxing/bout";
import { CouchHost } from "../couch/host";
import { CourtStart } from "./court-start";
import { CircuitPicker } from "../track/circuit-picker";
import { GamePicker } from "./game-picker";
import { teams, avatarName, loadGuest } from "../profile/guest";
import { PickArt, Portrait } from "../profile/profile";
import { Playfield } from "../playfield";
import { copyText } from "./clipboard";
import { Invitation } from "./invitation";
import { RoomName } from "./room-name";
import { Setup } from "./setup";
import { Modal, NewPlayer, Toast } from "./feedback";
import type { Seat } from "@/lib/pairing/lobby";
import { PlayerTicket } from "./player-ticket";
import { Lineup } from "./lineup";
import { api, auth, endpoint, remember, restore, type SeatInvite, type Session } from "./session";
import "../landing.css";
import "./lobby.css";
import { levels, type Difficulty } from "../track/opponents";

const compactQuery = "(max-width: 760px), (pointer: coarse) and (max-height: 500px)";

const difficultyDetails = {
  Rookie: { icon: Gamepad2, penalties: "Gentler kicks and shorter dives", dodgeball: "Slower reads and wider throws", racing: "Slower pace and gentler corners", boxing: "Slower reactions and fewer combos" },
  Pro: { icon: Zap, penalties: "Varied shots and decisive saves", dodgeball: "Active lanes and quicker catches", racing: "Quicker laps and tighter corners", boxing: "Faster reactions and more combos" },
  Champion: { icon: Trophy, penalties: "Harder shots into the corners", dodgeball: "Lead throws and sharp defense", racing: "Fastest pace and latest braking", boxing: "Tight defense and relentless combos" },
} satisfies Record<Difficulty, { icon: LucideIcon; racing: string; boxing: string; dodgeball: string; penalties: string }>;

export function Room({ initial, exit, initialDifficulty = "Pro" }: {initial: Session; initialDifficulty?: Difficulty; exit: (message?:string) => void}) {
  const [session,setSession] = useState(initial);
  const [localDifficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [room,setRoom] = useState(initial.room);
  const difficulty = room.tv?.level ?? localDifficulty;
  const playing = !!room.race;
  useEffect(() => { if (room.race?.id) recordMatch(room.game, room.race.id); }, [room.game, room.race?.id]);
  useScreenAwake(playing || !!room.tv);
  const [seconds,setSeconds] = useState(0);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [offline,setOffline] = useState(false);
  const [copied,setCopied] = useState(false);
  const [editing,setEditing] = useState("");
  const active = room.players.find(p=>p.id===editing);
  const [panel,setPanel] = useState<"add"|"copy"|"share"|"end"|"phones"|"players"|Seat>();
  const [seatPair,setSeatPair] = useState<{ seatId: string; invite?: SeatInvite }>();
  const pairingPlayer = room.players.find(p => p.id === seatPair?.seatId);
  const [toast,setToast] = useState({message:"", id:0});
  const notify = (message:string) => setToast(t=>({message,id:t.id+1}));
  const dialog = useRef<HTMLDialogElement>(null);
  const version = useRef(0);
  const pendingCircuit = useRef<{track: unknown; laps: unknown; weather: unknown} | null>(null);
  const {invite,screen} = session;
  const host = !screen;
  const url = endpoint(session);
  const gameLabel = room.game === "Penalties" ? "Penalty Shootout" : room.game === "Racing" ? "Car Racing" : room.game;
  const here = screen ?? 1;
  const target = room.players.find(p => (p.screen ?? 1) === here && p.seat && !p.paired);
  const hybrid = room.mode === "Hybrid";
  const individualTickets = room.seatPairing ?? (room.mode === "Couch" && room.players.some(p => p.seat));
  const localPlayers = room.players.filter(p => !p.cpu && (p.screen ?? 1) === here);
  const [compact, setCompact] = useState(() => matchMedia(compactQuery).matches);
  useEffect(() => {
    const query = matchMedia(compactQuery);
    const update = () => setCompact(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const primary = localPlayers.find(p => p.seat === (host ? "host" : "laptop")) ?? localPlayers[0];
  const paired = !!primary?.paired;
  useEffect(() => {
    if (room.mode === "Online" && paired && dialog.current?.open) {
      dialog.current.close();
      setToast(t => ({message:"Phone connected",id:t.id+1}));
    }
  }, [paired,room.mode]);
  const canRemove = (p: Seat) => p.cpu ? false : host ? p.seat !== "host" : hybrid && p.seat === "guest" && p.screen === here;
  const count = room.players.filter(p => p.ready && (!individualTickets || p.paired || p.keyboard)).length;
  const waiting = individualTickets ? room.players.filter(p => !p.paired && !p.keyboard).length : 0;
  const teamGame = hybrid && room.game === "Dodgeball";
  const uneven = teamGame && room.players.some(player => room.players.filter(p => p.team === player.team).length > 2);

  useEffect(() => {
    if (playing) return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((invite.expiresAt-Date.now())/1000)));
    tick();
    const id = setInterval(tick,1000);
    return () => clearInterval(id);
  },[invite, playing]);

  useEffect(() => {
    if (busy) return;
    let controller: AbortController;
    let disposed = false;
    let timer: number;
    let connectingUntil=0;
    async function sync() {
      const rev = version.current;
      const request = controller = new AbortController();
      const current = () => !disposed && request === controller && rev === version.current;
      const timeout = window.setTimeout(() => request.abort(), 5000);
      try {
        const res = await fetch(url, {headers:auth(session),signal:request.signal,cache:"no-store"});
        if (!current()) return;
        if ([401,403,404,410].includes(res.status)) return exit("This room is no longer active.");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!current()) return;
        if(data.room.race&&!connectingUntil)connectingUntil=Date.now()+8000;
        if(!data.room.race)connectingUntil=0;
        setRoom(previous => JSON.stringify(previous) === JSON.stringify(data.room) ? previous : data.room);
        const pending = pendingCircuit.current;
        if (pending) {
          pendingCircuit.current = null;
          if (data.room.track !== pending.track || data.room.laps !== pending.laps || data.room.weather !== pending.weather)
            setError("Circuit settings weren’t saved. Try again.");
        }
        setOffline(false);
      } catch { if (current()) setOffline(true); }
      finally { clearTimeout(timeout); }
      if (current()) timer = window.setTimeout(sync,document.hidden ? 5000 : Date.now()<connectingUntil ? 350 : 1200);
    }
    function resume() {
      if (document.hidden || disposed) return;
      clearTimeout(timer);
      controller.abort();
      void sync();
    }
    void sync();
    window.addEventListener("online", resume);
    window.addEventListener("arcade:match-retired", resume);
    window.addEventListener("pageshow", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timer);
      window.removeEventListener("online", resume);
      window.removeEventListener("arcade:match-retired", resume);
      window.removeEventListener("pageshow", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [session,busy,exit,url]);

  async function change(action:"renew"|"end"|"manage"|"add"|"pair", patch?:Record<string, unknown>, success?:string) {
    if (busy) return;
    version.current++;
    setBusy(true); setError("");
    try {
      const editingRoom = action === "manage" || action === "add";
      const path = editingRoom ? "/lobby" : action === "pair" ? `/players/${patch?.seatId}/invite` : action === "renew" && host ? "/invite" : "";
      const roomPath = editingRoom || action === "pair" ? url.replace(/\/display$/, "") : url;
      const res = await fetch(roomPath + path, { method: editingRoom ? "PATCH" : action==="end" ? "DELETE" : "POST",
        signal: room.tv || patch?.action === "track" || patch?.action === "rounds" || patch?.action === "rename" || room.game === "Penalties" ? AbortSignal.timeout(8000) : undefined,
        headers: { ...auth(session), "Content-Type":"application/json" }, body:action === "pair" ? undefined : JSON.stringify(patch) });
      if (!res.ok) {
        const result = await res.json();
        setError(result.error?.message ?? "Couldn’t update this room.");
        return;
      }
      if (action==="end") return exit(host ? "Room ended" : "Screen disconnected");
      const data = await res.json();
      if (success && action !== "add") { setPanel(undefined); notify(success); }
      if (action==="manage") {
        if (room.solo && patch?.game && data.game !== room.game) {
          remember({...session,room:data});
          window.history.replaceState(null, "", soloHref(data.game));
        }
        setRoom(data);
      }
      else if (action === "add") {
        const { seatInvite, ...updatedRoom } = data;
        setRoom(updatedRoom);
        setPanel(undefined);
        if (seatInvite) setSeatPair({ seatId: seatInvite.seatId, invite: seatInvite });
        else if (success) notify(success);
      } else if (action === "pair") {
        setSeatPair({ seatId: data.invite.seatId, invite: data.invite });
      } else {
        const next = {...session,room,invite:data.invite};
        remember(next); setSession(next);
      }
      return true;
    } catch {
      if (patch?.action === "track") {
        // The server may have saved the settings before the response was lost.
        // The normal room poll resumes as soon as busy clears.
        pendingCircuit.current = {track:patch.track, laps:patch.laps, weather:patch.weather};
        setOffline(true);
      } else setError("Couldn’t update this room. Try again.");
    }
    finally { setBusy(false); }
  }

  const laptopCode = !room.solo && host && room.mode !== "Couch";
  const code = invite.laptopCode ?? invite.code;
  const roomCodeLabel = hybrid ? "Room code" : "Laptop code";
  const link = new URL("/lobby",invite.joinUrl);
  link.hash = "join="+code;
  const digits = code.slice(0,4)+" "+code.slice(4);
  const close = () => { setEditing(""); setPanel(undefined); setError(""); };
  function pairPlayer(player: Seat) {
    if (busy || player.paired || (player.screen ?? 1) !== here) return;
    close();
    setSeatPair({ seatId: player.id });
    void change("pair", { seatId: player.id });
  }
  async function copyCode() {
    if (await copyText(code)) {
      setCopied(true);
      setPanel(undefined);
      notify(roomCodeLabel + " copied");
      window.setTimeout(() => setCopied(false),1800);
    } else { setPanel("copy"); }
  }
  function editPlayer(player: Seat) {
    setPanel(undefined);
    if (individualTickets && !player.paired && !player.keyboard) pairPlayer(player);
    else setEditing(player.id);
  }
  const duel = room.game === "Boxing" || room.game === "Penalties";
  const needsPair = duel && room.players.length !== 2;
  const capacity = duel && room.players.length <= 2 ? 2 : room.capacity;
  const totals = room.solo && !room.game ? <><Gamepad2 size={18}/> Solo lobby</> : <><Users size={17}/>{room.players.length}/{capacity} players · {count} ready</>;
  const invitation = seconds>0 ? <Invitation host={room.host.name} game={gameLabel ?? ""} key={code} seconds={seconds} url={link.href}
    done={()=>{ close(); notify("Invitation link copied"); }}/> :
    <button disabled={busy} className="play" onClick={()=>change("renew")}>Refresh invitation</button>;
  const removing = typeof panel === "object" ? panel : undefined;
  const decision = removing ? "Remove player" : host ? "End room" : "Leave screen";
  if(room.game==="Penalties"&&room.race?.shootout)return <PenaltyMatch id={room.race.id} players={room.players}
    board={room.race.shootout} short={room.race.short} host={host} screen={here} busy={busy} error={offline?"Reconnecting…":error}
    send={(action,seatId,aim)=>void change("manage",{action,seatId,aim,race:room.race?.id,turn:room.race?.shootout?.turn})}/>;
  if(room.race&&room.game==="Dodgeball")return <Court level={difficulty} busy={busy} error={error} rematch={()=>void change("manage",{action:"rematch",race:room.race?.id})} key={room.race.id}
    network={{screen:here,players:room.players,race:room.race,endpoint:url.replace(/\/display$/, "")+"/lobby",bearer:"hostToken" in session?session.hostToken:session.displayToken}}
    exit={()=>void change("manage",{action:"finish",race:room.race?.id})}/>;
  if(room.race&&room.game==="Boxing")return <Bout level={difficulty} key={room.race.id} ids={room.players.map(p=>teams.Boxing.find(id=>id===p.bot)??"boxing")}
    network={{screen:here,players:room.players,race:room.race,endpoint:url.replace(/\/display$/, "")+"/lobby",bearer:"hostToken" in session?session.hostToken:session.displayToken}}
    exit={()=>void change("manage",{action:"finish",race:room.race?.id})}/>;
  if(room.race)return <CouchHost difficulty={difficulty} screen={here} key={room.race.id} race={room.race} players={room.players}
    endpoint={url.replace(/\/display$/, "")+"/lobby"} bearer={"hostToken" in session ? session.hostToken : session.displayToken}
    rematch={()=>void change("manage",{action:"rematch",race:room.race?.id})} error={error} busy={busy}
    exit={()=>void change("manage",{action:"finish",race:room.race?.id})}/>;
  if (room.tv) return <Lounge {...{room,invite,seconds,busy,error,offline}}
    renew={()=>void change("renew")} end={()=>void change("end")}/>;
  return <section className="arena" data-hybrid={hybrid || undefined} aria-label="Game lobby">
    <Lineup room={room} screen={here} focusId={compact ? primary?.id : undefined}
      edit={editPlayer} invite={()=>setPanel("add")} remove={!busy ? setPanel : undefined} canRemove={canRemove}/>
    {toast.message && <Toast key={toast.id} message={toast.message}/>}
    {pairingPlayer && <PlayerTicket player={pairingPlayer} invite={seatPair?.invite} busy={busy} error={error}
      keyboard={room.game==="Dodgeball" && !pairingPlayer.keyboard ? async ()=>{
        if(await change("manage",{seatId:pairingPlayer.id,action:"keyboard"})){
          setSeatPair(undefined);
          setEditing(pairingPlayer.id);
        }
      }:undefined}
      renew={() => change("pair", { seatId: pairingPlayer.id })} close={() => { setSeatPair(undefined); setError(""); }}/>}
    {active && (!individualTickets || active.paired || active.keyboard) && <Modal title={active.name} busy={busy} close={close}>
      <RoomName key={active.id} name={active.name} busy={busy}
        save={name=>change("manage",{seatId:active.id,action:"rename",name})}/>
      {room.game ? <>
      <p>{gameLabel} · {active.bot ? avatarName(active.bot) : "Choose a character"}{active.team && ` · Team ${active.team}`}</p>
      <div className="local-picks">
        {teams[room.game].map(bot=><button key={bot} aria-label={avatarName(bot)}
          aria-pressed={active.bot===bot} disabled={busy || room.players.some(p=>!p.cpu && p.id!==active.id && p.bot===bot)}
          onClick={async () => {
            if (bot === active.bot || await change("manage",{seatId:active.id,game:room.game,bot,ready:false})) close();
          }}>
          <PickArt id={bot}/><span>{avatarName(bot)}</span>
        </button>)}
      </div>
      <button className="play" disabled={busy || !active.bot} onClick={async ()=>{
        if (await change("manage",{seatId:active.id,game:room.game,bot:active.bot,ready:!active.ready})) close();
      }}>{active.ready ? "Undo ready" : "Ready up"}</button>
      </> : <p>{host ? "Choose a game to unlock character picks." : "Waiting for the host to choose a game."}</p>}
      <button className="wave" disabled={busy} onClick={async ()=>{
        if (await change("manage",{seatId:active.id,action:"wave"})) close();
      }}>Wave to everyone</button>
      {error && <p role="alert">{error}</p>}
    </Modal>}
    {panel && <Modal close={close} busy={busy} title={panel==="players" ? "Room players" : panel==="share" ? "Invite a friend" : panel==="copy" ? roomCodeLabel : panel==="phones" ? "Pair a player’s phone" : panel==="add" ?
      room.mode==="Online" ? "Invite a player" : "Add a player" : decision+"?"}>
      {panel==="share" ? invitation : panel==="copy" ? <>
        <p>Select this code to share it with a friend joining on another laptop.</p>
        <input className="copy-field" aria-label={roomCodeLabel} value={code} readOnly onFocus={e=>e.target.select()} onClick={e=>e.currentTarget.select()}/>
        <button className="play" onClick={close}>Done</button>
      </> : panel === "players" ? <div className="room-players">
        {room.players.map(player => <div key={player.id}>
          <span>{player.name}</span>
          {player.seat && (player.screen ?? 1) === here &&
            <button disabled={busy} onClick={() => editPlayer(player)}>
              {individualTickets && !player.paired && !player.keyboard ? "Pair" : "Edit"}
            </button>}
          {canRemove(player) && <button disabled={busy} aria-label={"Remove "+player.name} onClick={() => setPanel(player)}><X size={16}/></button>}
        </div>)}
      </div> : panel === "phones" ? <div className="phone-seats">
        {localPlayers.map(player => <button key={player.id} disabled={busy || player.paired} onClick={() => pairPlayer(player)}>
          <Smartphone size={16} /> {player.name} <small>{player.paired ? "Connected" : "Pair phone"}</small>
        </button>)}
      </div> : panel==="add" ? <>
        {room.mode!=="Online" && <NewPlayer busy={busy} add={profile=>change("add",{guest:{...profile,username:profile.name}},profile.name+" joined")}/>}
        {laptopCode && !hybrid && <>
          {seconds>0 && <button className="play" onClick={copyCode}><Copy size={17}/>{digits}</button>}
          {invitation}
        </>}
        {!host && room.mode==="Online" && <p>Ask the host to share their laptop code. Your friend can enter it under Join room.</p>}
      </> : <>
        <Portrait id={removing?.bot ?? removing?.profile?.avatar ?? room.host.avatar}/>
        <p>{removing ? removing.seat==="laptop" ? "Disconnect "+removing.name+" and everyone on their laptop?" :
          "Remove "+removing.name+" from this room?" : host ? "Everyone will be disconnected and the room code will expire." :
          "Everyone playing on this laptop will leave the room."}</p>
        <div className="decision">
          <button className="cancel" disabled={busy} onClick={close}>Cancel</button>
          <button className="danger" disabled={busy} onClick={()=>removing ? change("manage",{remove:removing.id},removing.name+" removed") : change("end")}>{decision}</button>
        </div>
      </>}
      {error && <p role="alert">{error}</p>}
    </Modal>}
    <div className="arena-top">
      <div className="host-id">
        <Portrait id={room.host.avatar} face={room.host.expression}/>
        <div><small><Crown size={16}/>Host</small><strong>{room.host.name}</strong></div>
      </div>
      <div className="room-info">
        {room.solo ? room.game && <Dropdown label="CPU difficulty" caption="Solo difficulty" value={difficulty}
          options={levels.map(level => ({
            value: level,
            label: level,
            icon: difficultyDetails[level].icon,
            description: difficultyDetails[level][room.game === "Penalties" ? "penalties" : room.game === "Dodgeball" ? "dodgeball" : room.game === "Boxing" ? "boxing" : "racing"],
          }))}
          onChange={setDifficulty}
        /> : <div className="screen-id"><Monitor size={15}/>{room.mode} · Screen {here}<span> · {room.screens.length} linked</span></div>}
        {laptopCode && (seconds > 0 ?
          <button className="laptop-code" onClick={copyCode} aria-label={"Copy " + roomCodeLabel.toLowerCase() + " " + digits}>
            <span>{copied ? "Copied!" : roomCodeLabel}<strong>{digits}</strong></span>
            {copied ? <Check size={18}/> : <Copy size={18}/>}
          </button> :
          <button disabled={busy} onClick={() => change("renew")}><RefreshCw size={18}/>New laptop code</button>)}
        {laptopCode && <button className="share-room" title="Share room link" aria-label="Share room link" onClick={()=>setPanel("share")}><Share2 size={17}/></button>}
      </div>
      <div className="room-actions">
        <Link href="/games"><ArrowLeft size={16}/>Library</Link>
        <button disabled={busy} onClick={() => setPanel("end")}><X size={16}/>{host?"End room":"Leave screen"}</button>
      </div>
    </div>
    <div className="arena-bottom">
      <GamePicker key={room.game} game={room.game} host={host} solo={!!room.solo} busy={busy || offline}
        select={game => change("manage", { game })} rounds={room.boxingRounds ?? 3}
        setRounds={rounds => change("manage", { action:"rounds", rounds })}/>
      <div className="party-count" aria-live="polite">
        {compact && room.players.length > 1
          ? <button className="room-total" onClick={() => setPanel("players")}>{totals}</button>
          : <strong>{totals}</strong>}
        {(offline || error || !(host && room.game==="Racing" && count===room.players.length && count>=2)) && <small>{offline ? "Reconnecting…" : error || (!room.game ? room.solo ? "Choose a game to bring in your CPU opponents" : host ? "Choose a game to unlock character picks" : "Waiting for the host to choose a game" : needsPair ?
          (room.players.length<2 ? (room.game === "Boxing" ? "Add a second boxer to fight" : "Add a second player for the shootout") : gameLabel+" needs exactly two players") : waiting ? room.game==="Dodgeball" ? `${waiting} choosing controls` : `${waiting} waiting for a phone` :
          room.game==="Racing" && room.players.length<2 ? "Add a second driver to race" :
          count > 0 && count === room.players.length ? (!host && room.game==="Racing" ? "Waiting for host to start" : "Everyone is ready") :
          room.players.length ? "Edit your pick or ready up" : "Pair a phone to join this screen")}</small>}
        <div className="course-actions">
        {room.game==="Racing" && host && <CircuitPicker track={room.track ?? "keys"} weather={room.weather}
          laps={room.laps ?? 1} busy={busy} offline={offline} error={error}
          onSelect={(track,laps,weather)=>change("manage",{action:"track",track,laps,weather},trackNames[track]+" · "+raceModes[weather]+" · "+laps+(laps===1?" lap":" laps"))}/>}
        {room.game==="Racing" && !host && <small>{trackNames[room.track ?? "keys"]} · {raceModes[room.weather ?? "day"]} · {room.laps ?? 1} {(room.laps ?? 1)===1?"lap":"laps"}</small>}
        {room.game==="Dodgeball"&&host&&!uneven&&<CourtStart key={room.players.length}
          players={room.players} ready={count} busy={busy} offline={offline} error={error}
          start={(cpuLevel,cpuCount)=>void change("manage",{action:"start",cpuLevel,cpuCount})}/>}
        {room.game==="Penalties" && !needsPair && host && count===2 && <button className="start-race" disabled={busy||offline} onClick={()=>change("manage",{action:"start",level:difficulty})}>Start shootout</button>}
        {room.game==="Boxing" && !needsPair && host && count===2 && <button className="start-race" disabled={busy||offline} onClick={()=>change("manage",{action:"start"})}>Start bout</button>}
        {host && room.game==="Racing" && count===room.players.length && count>=2 &&
          <button className="start-race" disabled={busy||offline} onClick={()=>change("manage",{action:"start"})}>Start race</button>}
        </div>
        {teamGame && <div className="hybrid-teams">
          <span>{uneven ? "Uneven teams · Shuffle to play" : room.mixedTeams ? "Mixed teams" : "Teams by laptop"}</span>
          {host && <>
            <button disabled={busy || room.players.length < 3} onClick={() => change("manage", { teamLayout: "mixed" })}>
              <Shuffle size={14} /> Shuffle teams
            </button>
            {room.mixedTeams && <button disabled={busy} onClick={() => change("manage", { teamLayout: "laptops" })}>Group by laptop</button>}
          </>}
        </div>}
      </div>
      <div className="lobby-pair-actions">
        {hybrid && <button className="add-local" aria-label="Add player here" title="Add player here" disabled={busy || room.players.length >= room.capacity} onClick={() => setPanel("add")}>
          <UserPlus size={17} /> Add player here
        </button>}
        <button className="invite-open" aria-label="Pair phone" title="Pair phone" onClick={()=>individualTickets ? setPanel("phones") : dialog.current?.showModal()}><Smartphone size={19}/>Pair phone</button>
      </div>
    </div>
    <dialog ref={dialog} className="invite-ticket" aria-label="Pair phone">
        <button className="close-ticket" aria-label="Close invitation" onClick={() => dialog.current?.close()}><X/></button>
        <h2>Pair phone</h2>
        <p>{target ? "Scan to choose a player on screen "+here+"." : "Screen "+here}</p>
        {!target && room.players.some(p=>p.seat) ? <p>All players on this screen have a phone connected.</p> : <>
        {/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(invite.joinUrl) && <p>For phone access, open this site using the laptop’s Wi-Fi address and create a room there.</p>}
        {seconds > 0 ? <>
          <Image src={invite.qrCode} unoptimized alt="Room invitation QR code" width={306} height={306}/>
          <small>Phone pairing code</small>
          <strong className="room-digits">{invite.code.slice(0,4)} {invite.code.slice(4)}</strong>
        </> : <p>Invite expired. Get a fresh code below.</p>}
        <button disabled={busy} onClick={() => change("renew")}><RefreshCw size={16}/>New code {seconds>0 && `· ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`}</button>
        <div className="ticket-stub">
          No camera? Open /join on your phone and enter the code above.
          {laptopCode && " Refreshing also changes the laptop code."}
        </div>
        {error && <p role="alert">{error}</p>}
        </>}
    </dialog>
  </section>;
}

export function SoloRoom({game, difficulty}: {game?: SoloGame; difficulty?: Difficulty}) {
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const guest = loadGuest();
    const pick = game && teams[game].find(id => id === params.get(game === "Racing" ? "kart" : game === "Dodgeball" || game === "Penalties" ? "bot" : "fighter"));
    const host = {
      username: guest?.username, avatar: guest?.avatar ?? "wave", expression: guest?.expression,
      favourites: game && pick ? { ...guest?.favourites, [game]: pick } : guest?.favourites,
    };
    const abort = new AbortController();
    async function open() {
      const saved = restore(true);
      if (saved && (saved.room.expiresAt ?? 0) > Date.now() && saved.room.game === (game ?? null) && (!pick || saved.room.players[0]?.bot === pick) &&
          (!params.has("track") || saved.room.track === params.get("track")) &&
          (!params.has("weather") || (saved.room.weather ?? "day") === params.get("weather"))) {
        setSession(saved);
        return;
      }
      try {
        const response = await fetch(api, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ solo: game ?? true, host, track: params.get("track"), weather: params.get("weather") }),
          signal: AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]),
        });
        const data = await response.json();
        if (abort.signal.aborted) return;
        if (!response.ok) throw new Error(data.error?.message);
        remember(data);
        setSession(data);
      } catch {
        if (!abort.signal.aborted) setError("Couldn’t open the room.");
      }
    }
    const timer = setTimeout(open, 0);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [game, attempt]);

  return <div className="landing lobby-page">
    <Playfield/>
    <main>
      {session ? <Room initial={session} initialDifficulty={difficulty} exit={() => {
        remember(undefined, true);
        location.replace("/games");
      }}/> : <section className="setup-lobby">
        {error ? <p role="alert">{error}</p> : <ArcadeLoader variant="inline" label="Opening room…"/>}
        {error && <button className="play" onClick={() => { setError(""); retry(n => n + 1); }}>Try again</button>}
        <Link href="/games">Game library</Link>
      </section>}
    </main>
  </div>;
}

export default function LobbyPage() {
  const [session,setSession] = useState<Session | null>();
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
      {notice && <Toast message={notice}/>}
      {session ? <Room initial={session} exit={exit}/> : session === undefined ? <ArcadeLoader variant="inline" label="Restoring lobby…"/> :
        <Setup enter={next => { remember(next); setSession(next); setNotice(""); }}/>}
    </main>
  </div>;
}
