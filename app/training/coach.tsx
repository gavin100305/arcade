import { useCallback, useEffect, useRef, useState } from "react";
import { Check, FastForward, RotateCcw, Trophy } from "lucide-react";
import { playUiSound } from "../ui-sound";
import { advance, lessons, progressKey, type Game, type Skill } from "./lessons";
import "./coach.css";

export function useTraining(game: Game) {
  const [step, setStep] = useState(0);
  const drills = lessons[game];
  const done = step === drills.length;
  const record = useCallback(
    (action: Skill) => {
      setStep((previous) => advance(game, previous, action));
    },
    [game],
  );
  useEffect(() => {
    if (step <= 0) return;
    playUiSound(done ? "confirm" : "select");
    if (done) {
      try {
        localStorage.setItem(progressKey(game), "complete");
      } catch {
        /* Private session */
      }
    }
  }, [game, step, done]);
  return {
    game,
    step,
    done,
    record,
    drills,
    skill: drills[step]?.[0],
    practice: () => setStep(-1),
    toggle: () => setStep(step < 0 || done ? 0 : -1),
  };
}

export type Training = ReturnType<typeof useTraining>;

export function Coach({
  lesson,
  bot,
  hint,
  close,
}: {
  lesson: Training;
  bot: string;
  hint?: string;
  close?: () => void;
}) {
  const { step, drills, done, toggle, game } = lesson;
  const free = step < 0;
  const replay = free || done;
  return (
    <>
      {done && <Graduation lesson={lesson} bot={bot} close={close} />}
      <div className="training-coach" data-complete={done}>
        <i
          aria-hidden
          style={{ backgroundImage: "url(/avatars/" + bot + (done ? "-happy" : "-focused") + ".webp)" }}
        />
        <div role="status" aria-atomic="true">
          <small>
            {done ? (
              <>
                <Check size={13} /> Tutorial complete
              </>
            ) : free ? (
              game + " · Free play"
            ) : (
              game + " · " + (step + 1) + " / " + drills.length
            )}
          </small>
          <b key={step}>
            {done
              ? "All set! Keep practising or tap Done"
              : free
                ? hint || "Try any control"
                : hint || drills[step][1]}
          </b>
          {!free && (
            <div className="training-progress" aria-hidden>
              {drills.map(([key], i) => (
                <i key={key} data-state={i < step ? "won" : i === step ? "next" : undefined} />
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={replay ? "Restart tutorial" : "Skip to free practice"}
          title={replay ? "Restart tutorial" : "Skip to free practice"}
        >
          {replay ? <RotateCcw size={18} /> : <FastForward size={18} />}
        </button>
      </div>
    </>
  );
}

function Graduation({ lesson, bot, close }: { lesson: Training; bot: string; close?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [games] = useState(() =>
    (Object.keys(lessons) as Game[]).map((game) => {
      let earned = game === lesson.game;
      try {
        earned ||= localStorage.getItem(progressKey(game)) === "complete";
      } catch {
        /* Session only */
      }
      return { game, earned };
    }),
  );
  useEffect(() => {
    const panel = dialog.current!;
    // Touch browsers can synthesize a click after the winning pointerdown.
    // Keep it on the old surface until that gesture has settled.
    const timer = window.setTimeout(() => panel.showModal(), 250);
    return () => {
      clearTimeout(timer);
      panel.close();
    };
  }, []);
  return (
    <dialog
      className="training-win"
      aria-labelledby="training-title"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        lesson.practice();
      }}
    >
      <section>
        <div className="training-portrait" aria-hidden>
          <i style={{ backgroundImage: "url(/avatars/" + bot + "-happy.webp)" }} />
          <Trophy />
        </div>
        <div>
          <small>
            {lesson.game} · {lesson.drills.length} moves learned
          </small>
          <h2 id="training-title">Tutorial complete!</h2>
          <ul aria-label="Tutorials on this device">
            {games.map(({ game, earned }) => (
              <li key={game} data-earned={earned} aria-label={game + (earned ? " complete" : " tutorial incomplete")}>
                {earned ? <Check size={15} /> : <i />}
                {game}
              </li>
            ))}
          </ul>
          <div className="training-actions">
            <button onClick={close}>Back to lobby</button>
            <button onClick={lesson.practice}>Free play</button>
            <button onClick={lesson.toggle} aria-label="Restart tutorial">
              <RotateCcw size={18} />
            </button>
          </div>
        </div>
      </section>
    </dialog>
  );
}
