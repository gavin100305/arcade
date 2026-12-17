import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Gamepad2, LayoutGrid, X } from "lucide-react";
import { games, type Game } from "../profile/guest";

const cards = {
  Racing: ["Car Racing", "Race to the finish", "racing", "#ffd547"],
  Boxing: ["Boxing", "Step into the ring", "king", "#ff786a"],
  Penalties: ["Penalty Shootout", "Shoot or save", "volley", "#82dfb1"],
  Bowling: ["Bowling", "Aim for a strike", "pinny", "#c5acff"],
  Dodgeball: ["Dodgeball", "Dodge, catch, throw", "dash", "#87ceff"],
} as const;

function Artwork({ game }: { game: Game }) {
  const [, , image, color] = cards[game];
  return <span className="game-art" style={{ backgroundColor:color }}>
    <Image src={`/players/${image}.webp`} alt="" width={112} height={112} unoptimized/>
  </span>;
}

export function GamePicker({ game, host, busy, select }: {
  game: Game | null; host: boolean; busy: boolean; select: (game: Game) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const label = <>
    {game ? <Artwork game={game}/> : <span className="game-art"><Gamepad2 size={24}/></span>}
    <span><small>{host ? game ? "Change game" : "Host controls" : "Selected game"}</small>
      <b>{game ? cards[game][0] : host ? "Choose game" : "Waiting for host"}</b></span>
  </>;
  return <div className="game-picker" ref={root} data-open={open}
    onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    onKeyDown={e => {
      if (open && e.key === "Escape") { setOpen(false); trigger.current?.focus(); }
    }}>
    {host ? <button ref={trigger} className="game-trigger" aria-expanded={open}
      disabled={busy} onClick={() => setOpen(!open)}>
      {label}{open ? <X size={19}/> : <LayoutGrid size={18}/>}
    </button> : <div className="game-trigger">{label}</div>}
    {open && <div className="game-options" role="group" aria-label="Choose game">
      {games.map(id => <button key={id} aria-pressed={game === id} disabled={busy}
        onClick={() => {
          trigger.current?.focus();
          setOpen(false);
          if (id !== game) select(id);
        }}>
        <Artwork game={id}/>
        <span><b>{cards[id][0]}</b><small>{cards[id][1]}</small></span>
        {game === id && <Check size={18}/>}
      </button>)}
    </div>}
  </div>;
}
