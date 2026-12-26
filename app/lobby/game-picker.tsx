import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { Check, ChevronUp, Gamepad2, LayoutGrid, Timer, Users, X } from "lucide-react";
import { boutLengths, type BoutLength } from "@/lib/pairing/lobby";
import type { Game } from "../profile/guest";
import "./game-picker.css";

const cards = {
  Racing: { title: "Car Racing", clip: "racing", image: "racing", color: "#ffd547", detail: "2–4 players · 3 circuits" },
  Boxing: { title: "Boxing", clip: "boxing", image: "king", color: "#ff786a", detail: "2 players · 1–9 rounds" },
  Penalties: { title: "Penalty Shootout", clip: "football", image: "volley", color: "#82dfb1", detail: "2 players · 5 kicks each" },
  Dodgeball: { title: "Dodgeball", clip: "dodgeball", image: "dash", color: "#87ceff", detail: "2–4 players · CPU fill" },
  Bowling: { title: "Bowling", clip: "bowling", image: "pinny", color: "#c5acff", detail: "Preview only" },
} satisfies Record<Game, { title:string; clip:string; image:string; color:string; detail:string }>;

function format(n: BoutLength) {
  return n === 1 ? "1 round" : "Best of " + n;
}

function RoundCards({ rounds, choose, busy }: { rounds: BoutLength; choose: (n: BoutLength) => void; busy: boolean }) {
  const [preview, setPreview] = useState(rounds);
  const wins = Math.ceil(preview / 2);
  return <>
    <div className="fight-bill">
      <Image src="/avatars/king-focused.webp" alt="" unoptimized width={112} height={112} loading="eager"/>
      <div><span>Fight night</span><b key={preview}>{format(preview)}</b>
        <p>{wins === 1 ? "One round decides it" : "First to win " + wins + " rounds"}</p>
      </div>
      <Image src="/avatars/bandit-focused.webp" alt="" unoptimized width={112} height={112} loading="eager"/>
    </div>
    <div className="round-cards" onPointerLeave={() => setPreview(rounds)}>
      {boutLengths.map(n => <button key={n} aria-label={format(n)} aria-pressed={rounds === n} disabled={busy}
        onPointerEnter={() => setPreview(n)} onFocus={() => setPreview(n)} onClick={() => choose(n)}>
        {n}<small>{n === 1 ? "Round" : "Rounds"}</small>
      </button>)}
    </div>
  </>;
}

type Panel = "games" | "rounds";

export function GamePicker({ game, host, solo, busy, select, rounds, setRounds }: {
  game: Game | null; host: boolean; solo: boolean; busy: boolean; select: (game: Game) => void;
  rounds: BoutLength; setRounds: (n: BoutLength) => void;
}) {
  const [open, setOpen] = useState<Panel | null>(solo && !game ? "games" : null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const length = useRef<HTMLButtonElement>(null);
  const canSwitch = host;
  const card = game && cards[game];

  useEffect(() => {
    if (!open) return;
    const selected = popup.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?? popup.current?.querySelector<HTMLButtonElement>('[aria-pressed]');
    selected?.focus({ preventScroll: true });
    selected?.scrollIntoView({ block: "nearest", behavior: "instant" });
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() {
    (open === "rounds" ? length : trigger).current?.focus({ preventScroll: true });
    setOpen(null);
  }

  function navigate(e: KeyboardEvent<HTMLDivElement>) {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    const items = Array.from(popup.current!.querySelectorAll<HTMLButtonElement>("button[aria-pressed]:enabled"));
    if (!items.length) return;
    const index = items.indexOf(e.target as HTMLButtonElement);
    const next = { ArrowUp: index-1, ArrowLeft: index-1, ArrowDown: index+1, ArrowRight: index+1,
      Home: 0, End: items.length-1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items[(next + items.length) % items.length].focus();
  }

  const label = <>
    <span className="game-art" style={{ backgroundColor:card?.color }}>
      {card ? <Image src={`/players/${card.image}.webp`} alt="" width={100} height={100} unoptimized/> : <Gamepad2 size={23}/>}
    </span>
    <span><small>{canSwitch ? game ? "Change game" : "Host controls" : "Selected game"}</small>
      <b>{card?.title ?? (canSwitch ? "Choose game" : "Waiting for host")}</b></span>
  </>;
  const bout = <><span><small>Rounds</small><b>{format(rounds)}</b></span>{host && <ChevronUp size={16}/>}</>;

  return <div className="game-picker" ref={root} onKeyDown={navigate}
    onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(null); }}>
    <div className="game-dock">
      {canSwitch ? <button ref={trigger} className="game-trigger" aria-expanded={open === "games"}
        aria-controls={open === "games" ? id : undefined} disabled={busy}
        onClick={() => setOpen(open === "games" ? null : "games")}>
        {label}<LayoutGrid size={17}/>
      </button> : <div className="game-trigger">{label}</div>}
      {game === "Boxing" && (host ?
        <button className="bout-trigger" ref={length} aria-label={"Boxing rounds, " + format(rounds)}
          aria-expanded={open === "rounds"} aria-controls={open === "rounds" ? id : undefined}
          disabled={busy} onClick={() => setOpen(open === "rounds" ? null : "rounds")}>{bout}</button>
        : <div className="bout-trigger">{bout}</div>)}
    </div>
    {open && <div className="game-popover" key={open} ref={popup} role="group" id={id}
      aria-label={open === "games" ? "Choose game" : "Boxing rounds"}>
      <div className="picker-heading">
        {open === "games" ? <LayoutGrid size={18}/> : <Timer size={19}/>}
        {open === "games" ? "Choose a game" : "Boxing rounds"}
        <button aria-label="Close menu" onClick={close}><X size={17}/></button>
      </div>
      {open === "games" ? <div className="game-options">
        {(Object.keys(cards) as Game[]).map(key => {
          if (solo && key === "Bowling") return null;
          const item = cards[key];
          return <button key={key} aria-pressed={game === key} disabled={busy}
            onClick={() => { close(); if (key !== game) select(key); }}>
            <Image src={`/previews/${item.clip}.jpg`} width={160} height={90} loading="eager" unoptimized alt=""/>
            <span><b>{item.title}</b><small>{key !== "Bowling" && <Users size={13}/>}{solo ? key === "Racing" ? "Race three CPU drivers" : key === "Dodgeball" ? "Team up with a CPU" : "One-on-one vs CPU" : item.detail}</small></span>
            {game === key && <Check size={20} strokeWidth={3}/>}
          </button>;
        })}
      </div> : <RoundCards rounds={rounds} busy={busy} choose={n => { close(); if (n !== rounds) setRounds(n); }}/>}
    </div>}
  </div>;
}
