"use client";

import { InstallButton } from "../install";
import { Flag, Monitor, Keyboard, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Heart, Pause, Play, Search, Smartphone, Users, X } from "lucide-react";
import { Preferences } from "../preferences";
import { Playfield } from "../playfield";
import { Portrait, Profile, useGuest } from "../profile/profile";
import { avatarName, teams, type Avatar } from "../profile/guest";
import { RoadDemo } from "../road-demo";
import { Scene } from "./scene";
import { controls, games, type Game } from "./catalogue";
import { QrCode } from "lucide-react";
import "../landing.css";
import "./games.css";

const squads = { racing: "Racing", boxing: "Boxing", football: "Penalties", bowling: "Bowling", dodgeball: "Dodgeball" } as const;
const supportsSolo = (game: Game) => game.id === "boxing" || game.id === "racing" || game.id === "dodgeball";
const savedKey = "arcade.saved-games.v1";

function Preview({ game, close, race }: { game: Game; close: () => void; race: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const guest = useGuest();
  const squad = squads[game.id];
  const [pick, setPick] = useState<Avatar>();
  const player = pick ?? guest?.favourites[squad] ?? game.athlete ?? "bolt";
  const [running, setRunning] = useState(true);
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return <dialog ref={dialog} className="game-dialog" aria-labelledby="preview-title" onCancel={close}
    onClick={event => { if (event.target === event.currentTarget) close(); }}>
    <div className="preview-inner">
      <button className="close-game" aria-label="Close preview" onClick={close}><X /></button>
      <div className={running ? "preview-running" : ""}>
        <Scene game={game} player={player}/>
        <button className="pause-preview" aria-label={running ? "Pause preview" : "Resume preview"}
          onClick={() => setRunning(!running)}>{running ? <Pause size={17}/> : <Play size={17}/>}</button>
      </div>
      <div className="game-details">
        <h2 id="preview-title">{game.title}</h2>
        <small><Users size={16}/>{game.players} players · {game.id === "boxing" ? "Fight the CPU or host a room" : game.id === "racing" ? "3 circuits · Solo or multiplayer" : game.id==="dodgeball" ? "2 vs 2 · Solo or multiplayer" : "Multiplayer in development"}</small>
        <p>{game.copy}</p>
        <p className="game-input">{supportsSolo(game) ? <Keyboard size={18}/> : <Smartphone size={18}/>}{controls[game.id]}</p>
        <h3>{supportsSolo(game) ? "Choose your bot" : "Preview a bot"} <span aria-live="polite">{avatarName(player)}</span></h3>
        <div className="preview-team">
          {teams[squad].map(id => <button key={id} aria-pressed={id === player} aria-label={avatarName(id)}
            title={avatarName(id)} onClick={() => setPick(id)}><Portrait id={id}/></button>)}
        </div>
        {game.id === "dodgeball" && <div className="race-options">
          <Link className="play" href={`/dodgeball/solo?bot=${player}`}><Play size={18} fill="currentColor"/>Solo match</Link>
          <Link href={`/dodgeball/practice?bot=${player}`}>Practice</Link>
        </div>}
        {game.id === "boxing" && <Link className="play" href={`/boxing/solo?fighter=${player}`}><Play size={18} fill="currentColor"/>Solo fight</Link>}
        {game.id === "racing" && <div className="race-options">
          <Link className="play" href={`/track/solo?kart=${player}`}><Flag size={18} fill="currentColor"/>Solo race</Link>
          <Link href="/track">Practice</Link>
          <button onClick={race}>Lane Dodge</button>
        </div>}
      </div>
    </div>
  </dialog>;
}

export default function Library() {
  const [selected, setSelected] = useState<Game>();
  const [demo, setDemo] = useState(false);
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const [solo, setSolo] = useState(false);
  const [onlySaved, setOnlySaved] = useState(false);
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function sync() {
      try {
        const ids: unknown = JSON.parse(localStorage.getItem(savedKey) ?? "[]");
        if (Array.isArray(ids)) setSaved(games.filter(g => ids.includes(g.id)).map(g => g.id));
      } catch { /* Storage may be blocked. */ }
    }
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.target === search.current || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      search.current?.focus();
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("keydown", shortcut);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("keydown", shortcut);
    };
  }, []);
  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
    setSaved(next);
    try { localStorage.setItem(savedKey, JSON.stringify(next)); } catch { /* Keep session picks. */ }
  }
  const results = games.filter(game => (!solo || supportsSolo(game)) && (!onlySaved || saved.includes(game.id)) &&
    [game.title, game.id, squads[game.id], ...teams[squads[game.id]].map(avatarName)]
      .some(text => text.toLowerCase().includes(query.trim().toLowerCase())));
  return <div className="landing library">
    <Playfield/>
    <header className="library-bar">
      <Link className="wordmark" href="/" aria-label="Arcade home"><span className="bot-mark"><i/></span>Arcade</Link>
      <div className="tools">
        <Link className="join-link" href="/lobby?join=1"><Monitor size={20}/>Join room</Link>
        <Link href="/lobby" className="host-button"><QrCode size={19}/>Host room</Link>
        <div className="library-utilities">
          <InstallButton />
          <Preferences />
          <Profile />
        </div>
      </div>
    </header>
    <main>
      <div className="shelf-heading">
        <h1>Game library<span>.</span></h1>
        <div className="library-filters">
          <label><Search size={20}/><input type="search" ref={search} aria-label="Search games or bots"
            placeholder="Search games or bots" value={query} onChange={event => setQuery(event.target.value)}/>
            {!query && <kbd>/</kbd>}
          </label>
          <button aria-pressed={solo} onClick={() => setSolo(!solo)}>
            <UserRound size={18}/>Solo
          </button>
          <button aria-pressed={onlySaved} onClick={() => setOnlySaved(!onlySaved)}>
            <Heart size={18} fill={onlySaved ? "currentColor" : "none"}/>Saved
          </button>
        </div>
      </div>
      <div className="library-grid">
        {results.map(game => {
          const favourite = saved.includes(game.id);
          return <article key={game.id} className="cartridge" data-game={game.id}>
            <button className="open-game" onClick={() => setSelected(game)} aria-label={`Preview ${game.title}`}>
              <span className="case-top" aria-hidden="true"><i/>ARCADE · 0{games.indexOf(game)+1}<b/></span>
              <div className="screen"><Scene game={game}/></div>
              <span className="case-base">
                <span><strong>{game.title}</strong>
                  <small><Users size={15}/>{game.players} players <i/> {game.id === "racing" ? "Solo or versus" : supportsSolo(game) ? "CPU or versus" : "Preview"}</small>
                </span>
                <span className="launch"><ArrowUpRight/></span>
              </span>
            </button>
            <button className="save-game" aria-label={`Save ${game.title}`} aria-pressed={favourite} onClick={() => toggle(game.id)}>
              <Heart size={20} fill={favourite ? "currentColor" : "none"}/>
            </button>
          </article>;
        })}
      </div>
      {!results.length && <div className="empty-shelf" role="status">
        <span className="bot-mark"><i/></span>
        <h2>{onlySaved && !saved.length ? "No saved games yet" : "No matches"}</h2>
        <p>{onlySaved && !saved.length ? "Tap the heart on a game to keep it here." : "Try another game or bot name."}</p>
        <button className="play" onClick={() => {setQuery(""); setOnlySaved(false); setSolo(false);}}>Show all games</button>
      </div>}
    </main>
    {selected && <Preview game={selected} close={() => setSelected(undefined)} race={() => {setSelected(undefined); setDemo(true);}}/>}
    {demo && <RoadDemo onClose={() => setDemo(false)}/>}
  </div>;
}
