import { useCallback, useEffect, useState } from "react";
import { Check, FastForward, RotateCcw } from "lucide-react";
import { playUiSound } from "../ui-sound";
import { advance, lessons, progressKey, type Game, type Skill } from "./lessons";
import "./coach.css";

export function useTraining(game: Game) {
  const [step, setStep] = useState(0);
  const drills = lessons[game];
  const done = step === drills.length;
  const record = useCallback((action: Skill) => {
    setStep(previous => advance(game, previous, action));
  }, [game]);
  useEffect(() => {
    if (step <= 0) return;
    playUiSound(done ? "confirm" : "select");
    if (done) {
      try { localStorage.setItem(progressKey(game), "complete"); } catch { /* Private session */ }
    }
  }, [game, step, done]);
  return {
    game, step, done, record, drills,
    skill: drills[step]?.[0],
    toggle: () => setStep(step < 0 || done ? 0 : -1),
  };
}

export type Training = ReturnType<typeof useTraining>;

export function Coach({ lesson, bot, hint }: { lesson: Training; bot: string; hint?: string }) {
  const { step, drills, done, toggle, game } = lesson;
  const free = step < 0;
  const replay = free || done;
  return (
    <div className="training-coach" data-complete={done}>
      <i aria-hidden style={{ backgroundImage: "url(/avatars/" + bot + (done ? "-happy" : "-focused") + ".webp)" }} />
      <div role="status" aria-atomic="true">
        <small>{done ? <><Check size={13}/> Training complete</> : free ? game + " · Free play" :
          game + " · " + (step + 1) + " / " + drills.length}</small>
        <b key={step}>{done ? "All set! Keep practising or tap Done" : free ? hint || "Try any control" : hint || drills[step][1]}</b>
        {!free && <div className="training-progress" aria-hidden>
          {drills.map(([key], i) => <i key={key} data-state={i < step ? "won" : i === step ? "next" : undefined} />)}
        </div>}
      </div>
      <button type="button" onClick={toggle} aria-label={replay ? "Restart training" : "Skip to free practice"}
        title={replay ? "Restart training" : "Skip to free practice"}>
        {replay ? <RotateCcw size={18}/> : <FastForward size={18}/>}
      </button>
    </div>
  );
}
