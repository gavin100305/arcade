import { useState } from "react";
import Link from "next/link";
import { ModeArt } from "./mode-art";
import { ArrowLeft, ArrowRight, Globe, Monitor, Network, Sofa, UserRound } from "lucide-react";
import { modes, trackNames, validTrack, type Mode, type SoloGame } from "@/lib/pairing/lobby";
import { loadGuest, teams } from "../profile/guest";
import { Portrait, useGuest } from "../profile/profile";
import { soloGames, soloHref } from "../games/solo";
import { api, type Session } from "./session";

const choices = ["Solo", ...modes] as const;
const setups = {
  Solo: { icon: UserRound, copy: "Play against the CPU. Pick a game and set your difficulty." },
  Couch: { icon: Sofa, copy: "Share a screen. Use phones or a shared keyboard where supported." },
  Online: { icon: Globe, copy: "One laptop per player. Use a keyboard or pair a phone." },
  Hybrid: { icon: Network, copy: "Link two or more screens. Friends can share each one." },
};

export function Setup({ enter }: { enter: (session: Session) => void }) {
  const [params] = useState(() => new URLSearchParams(location.search));
  const game = params.get("game");
  const initialGame = game === "Penalties" || game === "Racing" || game === "Boxing" || game === "Dodgeball" ? game : undefined;
  const circuit = params.get("track");
  const track = initialGame === "Racing" && validTrack(circuit) ? circuit : undefined;
  const guest = useGuest();
  const [single, choose] = useState<SoloGame | undefined>(initialGame);
  const [mode, setMode] = useState<Mode | "Solo" | undefined>(() => choices.find(m => m === params.get("mode")));
  const [invitation] = useState(() => /^#join=([0-9]{8})$/.exec(location.hash)?.[1] ?? "");
  const [joining, setJoining] = useState(() => !!invitation || new URLSearchParams(location.search).get("join") === "1");
  const [digits,setDigits] = useState(invitation);
  function clearInvitation() {
    if (location.hash.startsWith("#join=")) history.replaceState(history.state,"",location.pathname);
  }
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");

  async function connect() {
    if (busy || (joining ? digits.length !== 8 : !mode || mode === "Solo")) return;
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

  const solo = mode === "Solo";
  const selected = soloGames.find(item=>item.game===single);
  function character(id:SoloGame) {
    const fromGuide = id === initialGame && teams[id].find(bot => bot === params.get("bot"));
    return fromGuide || guest?.favourites[id] || soloGames.find(item=>item.game===id)!.avatar;
  }
  return <section className="setup-lobby">
    <h1>How will you play<span>?</span></h1>
    <p>{solo ? "Choose your solo game." : initialGame==="Penalties"?"Penalty Shootout":initialGame ? (initialGame === "Racing" ? "Car Racing" : initialGame) + (track ? " · " + trackNames[track] : "") : "Play on your own or bring friends."}</p>
    <div className="mode-list" role="group" aria-label="Room setup">
      {choices.map(name => {
        const {icon: Icon,copy} = setups[name];
        return <button key={name} data-mode={name} disabled={busy} aria-pressed={mode===name}
          onClick={() => { setMode(name); setError(""); }}>
          <ModeArt mode={name} chosen={mode===name}/>
          <strong><Icon />{name}</strong>
          <span>{initialGame==="Penalties" && (name==="Couch" || name==="Hybrid") ? name==="Couch" ? "Share one screen. Each player needs a phone for private shots and saves." : "Use two laptops with a paired phone for each player." : copy}</span>
        </button>;
      })}
    </div>
    {error && <p role="alert">{error}</p>}
    {solo && <div className="solo-options" role="group" aria-label="Solo game">
      {soloGames.map(({game:id,title}) => <button key={id} aria-pressed={single===id} onClick={()=>choose(id)}>
        <Portrait id={character(id)} face={single===id?"Happy":"Focused"}/>{title}
      </button>)}
    </div>}
    <div className="mode-actions">
      {solo ? selected ?
        <Link className="play" prefetch={false} href={soloHref(selected.game, character(selected.game), track)}>
          Play {selected.title}<ArrowRight/>
        </Link> : <button className="play" disabled>Play solo<ArrowRight/></button>
        : <button className="play" disabled={busy || !mode} onClick={connect}>{busy ? "Opening…" : mode === "Couch" ? "Open phone lobby" : "Create room"}<ArrowRight/></button>}
      <button disabled={busy} onClick={() => {setJoining(true);setError("");}}><Monitor size={19}/>Join as a laptop</button>
    </div>
    <small>{solo ? single==="Racing" && track ? trackNames[track] : "You can use your keyboard or pair a phone." : "You can change the game and pair controllers in the lobby."}</small>
  </section>;
}
