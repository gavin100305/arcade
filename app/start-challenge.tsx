import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight, Flag, Timer } from "lucide-react";
import { games } from "./games/catalogue";
import { Scene } from "./games/scene";

const racing = games.find(game => game.id === "racing")!;
const recordKey = "arcade.lights-out.best.v1";
type Phase = "idle" | "waiting" | "go" | "early" | "finished" | "late";

export function StartChallenge() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [lights, setLights] = useState(0);
  const [best, setBest] = useState<number>();
  const [score, setScore] = useState(0);
  const cue = useRef(0);
  const running = phase === "waiting" || phase === "go";

  useEffect(() => {
    const sync = () => {
      try {
        const value = Number(localStorage.getItem(recordKey));
        if (Number.isSafeInteger(value) && value > 0 && value <= 5000) setBest(value);
      } catch { /* Private browsing can block storage. */ }
    };
    sync();
    window.addEventListener("pageshow", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useLayoutEffect(() => {
    if (phase === "go") {
      // Clock the displayed cue, never the intended timeout on a busy device.
      cue.current = performance.now();
      const timer = setTimeout(() => setPhase("late"), 5000);
      return () => clearTimeout(timer);
    }
    if (phase !== "waiting") return;
    const timers = [2,3,4,5].map(n => setTimeout(() => setLights(n), (n-1)*420));
    timers.push(setTimeout(() => setPhase("go"), 2200 + Math.random()*1600));
    return () => timers.forEach(clearTimeout);
  }, [phase]);

  useEffect(() => {
    if (!running) return;
    const cancel = () => setPhase("idle");
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
    };
  }, [running]);

  function press() {
    if (phase === "waiting") return setPhase("early");
    if (phase !== "go") {
      setLights(1);
      setPhase("waiting");
      return;
    }
    const ms = Math.max(1, Math.round(performance.now() - cue.current));
    setScore(ms);
    setPhase("finished");
    if (!best || ms < best) {
      setBest(ms);
      try { localStorage.setItem(recordKey, String(ms)); } catch { /* Session best only. */ }
    }
  }

  const title = { idle:"Lights out", waiting:"Get ready", go:"Go!", early:"Jump start", late:"Missed it", finished:score+" ms" }[phase];
  return <div className="wrap start-challenge" data-phase={phase}>
    <div className="start-shot"><Scene game={racing} covered={running}/></div>
    <div className="start-copy">
      <strong><Flag size={16} fill="currentColor"/>Sunburst Keys</strong>
      <h2 id="race-title" aria-live="polite">{title}</h2>
      <p>Hit the gas as soon as all five red lights go out.</p>
      <div className="start-bank" aria-hidden="true">
        {[1,2,3,4,5].map(n => <i key={n} data-lit={phase==="waiting" && lights>=n}/>)}
      </div>
      <div className="start-row">
        <button className="play" onBlur={()=>{if(running)setPhase("idle");}}
          onPointerDown={e=>{if(e.button===0 && e.isPrimary)press();}}
          onKeyDown={e=>{
            if (e.key===" " || e.key==="Enter") {
              e.preventDefault();
              if (!e.repeat) press();
            }
          }}
          onClick={e=>{if(e.detail===0) press();}}>
          {running ? "Gas" : phase==="idle" ? "Test your start" : "Try again"}
        </button>
        <Link href="/track/solo" prefetch={false}>Race solo <ArrowUpRight size={19}/></Link>
      </div>
      <span><Timer size={16}/>{best ? "Personal best · "+best+" ms" : "Use Space or tap the button"}</span>
    </div>
  </div>;
}
