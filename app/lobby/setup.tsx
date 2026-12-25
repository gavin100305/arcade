import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Check, Globe, Keyboard, Monitor, Network, Sofa } from "lucide-react";
import { modes, trackNames, validTrack, type Mode } from "@/lib/pairing/lobby";
import { loadGuest, teams } from "../profile/guest";
import { api, type Session } from "./session";

const setups = {
  Couch: { icon: Sofa, bots: ["wave","lucky"], copy: "Share one laptop. Pair phones or play on one keyboard." },
  Online: { icon: Globe, bots: ["dash","ember"], copy: "One laptop per player. Use a keyboard or pair a phone." },
  Hybrid: { icon: Network, bots: ["pinny","king","orbit"], copy: "Mix groups in different places. Share each laptop with friends." },
};

export function Setup({ enter, local }: { enter: (session: Session) => void; local: (players: number) => void }) {
  const [params] = useState(() => new URLSearchParams(location.search));
  const game = params.get("game");
  const initialGame = game === "Penalties" || game === "Racing" || game === "Boxing" || game === "Dodgeball" ? game : undefined;
  const circuit = params.get("track");
  const track = initialGame === "Racing" && validTrack(circuit) ? circuit : undefined;
  const [mode, setMode] = useState<Mode | undefined>(() => modes.find(m => m === params.get("mode")));
  const [invitation] = useState(() => /^#join=([0-9]{8})$/.exec(location.hash)?.[1] ?? "");
  const [joining, setJoining] = useState(() => !!invitation || new URLSearchParams(location.search).get("join") === "1");
  const [digits,setDigits] = useState(invitation);
  function clearInvitation() {
    if (location.hash.startsWith("#join=")) history.replaceState(history.state,"",location.pathname);
  }
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  async function connect() {
    if (busy || (joining ? digits.length !== 8 : !mode)) return;
    setBusy(true);
    setError("");
    try {
      const profile = loadGuest();
      const bot = !joining && initialGame && teams[initialGame].find(id => id === params.get("bot"));
      const host = profile || bot ? {
        username: profile?.username, avatar: profile?.avatar ?? "wave", expression: profile?.expression,
        favourites: bot && initialGame ? { ...profile?.favourites, [initialGame]: bot } : profile?.favourites,
      } : undefined;
      const response = await fetch(joining ? "/api/pairing/code" : api, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(joining ? { code: digits, display: true, profile:host } : { mode, host, seated:true, initialGame, track }),
      });
      const data = await response.json();
      if (!response.ok) setError(data.error.message);
      else { clearInvitation(); enter(data); }
    } catch { setError("Couldn’t reach Arcade. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  if (joining) return <form className="screen-entry" onSubmit={event => { event.preventDefault(); void connect(); }}>
    <Monitor size={52}/>
    <h1>Join a room<span>.</span></h1>
    <label htmlFor="host-code">{invitation && digits===invitation ? "Your invitation is ready. Connect this laptop to join the lineup." : "Enter the host’s eight-digit room code. Pair a phone anytime."}</label>
    <input id="host-code" inputMode="numeric" autoComplete="off" placeholder="0000 0000" value={digits.replace(/^(\d{4})(\d+)/,"$1 $2")}
      onChange={event => setDigits(event.target.value.replace(/\D/g,"").slice(0,8))}/>
    {error && <p role="alert">{error}</p>}
    <button className="play" disabled={busy || digits.length !== 8}>Connect laptop <ArrowRight/></button>
    <button type="button" disabled={busy} onClick={() => {clearInvitation();setJoining(false);setDigits("");setError("");}}><ArrowLeft size={17}/>Back to setup</button>
  </form>;

  return <section className="setup-lobby">
    <h1>How are you playing<span>?</span></h1>
    <p>{initialGame==="Penalties"?"Penalty Shootout":initialGame ? initialGame + (track ? " · " + trackNames[track] : "") : "Choose a setup for your room."}</p>
    <div className="mode-list" role="group" aria-label="Room setup">
      {modes.map(name => {
        const {icon: Icon,bots,copy} = setups[name];
        return <button key={name} data-mode={name} disabled={busy} aria-pressed={mode===name}
          onClick={() => { setMode(name); setError(""); }}>
          <span className="mode-art" aria-hidden="true">
            {bots.map(id => <Image key={id} src={`/players/${id}.webp`} width={260} height={260} unoptimized alt=""/>)}
            <i>{mode === name && <Check size={18}/>}</i>
          </span>
          <strong><Icon />{name}</strong>
          <span>{initialGame==="Penalties" && name!=="Online" ? name==="Couch" ? "Share one screen. Each player needs a phone for private shots and saves." : "Use two laptops with a paired phone for each player." : copy}</span>
        </button>;
      })}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="mode-actions">
      <button className="play" disabled={busy || !mode} onClick={connect}>{busy ? "Opening…" : mode === "Couch" ? "Open phone lobby" : "Create room"}<ArrowRight/></button>
      {mode === "Couch" && !initialGame ? <div className="local-actions"><Keyboard/>{!busy && <Link href="/track/solo">Race vs CPU</Link>} Lane Dodge
        <button disabled={busy} onClick={() => local(1)}>Solo</button>
        <button disabled={busy} onClick={() => local(2)}>2 players</button>
      </div> : <button disabled={busy} onClick={() => {setJoining(true);setError("");}}><Monitor size={19}/>Join as a laptop</button>}
    </div>
    <small>You can change the game and pair controllers in the lobby.</small>
  </section>;
}
