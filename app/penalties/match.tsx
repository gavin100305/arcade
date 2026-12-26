"use client";
import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { ArrowLeft, FastForward, RotateCcw, Play, Pause, Shield, Trophy } from "lucide-react";
import type { Seat } from "@/lib/pairing/lobby";
import { Portrait } from "../profile/profile";
import { arenaSound } from "../arena-sound";
import { Preferences } from "../preferences";
import { score, simulate, type Aim, type Shootout } from "./kick";
import { enqueue, type ScreenTurn } from "./playback";
import { Pad } from "./pad";
import { createMatch, replayTime, strike, type Phase } from "./scene";
import "./match.css";

type Props = {
  id?: string;
  players: Seat[];
  board: Shootout;
  host: boolean;
  short?: boolean;
  practice?: boolean;
  screen: number;
  busy: boolean;
  error: string;
  send: (action: "penalty" | "finish" | "nextKick" | "rematch", seatId?: string, aim?: Aim) => void;
};
export default function Match(props: Props) {
  if (props.host) return <Playback key={props.id} {...props} />;
  return <Guest {...props} />;
}
function Guest(props: Props) {
  const [queue, setQueue] = useState<ScreenTurn[]>(() => [{ id: props.id, board: props.board }]);
  if (queue[queue.length - 1].board !== props.board) {
    setQueue(enqueue(queue, { id: props.id, board: props.board }));
  }
  const front = queue[0];
  const advance = useCallback(() => setQueue((q) => (q.length > 1 ? q.slice(1) : q)), []);
  return (
    <Playback key={front.id} {...props} board={front.board} pending={queue.length > 1} advance={advance} />
  );
}
function Playback(props: Props & { pending?: boolean; advance?: () => void }) {
  const { board, players, host, short, screen, busy, error, send, practice } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const [reduced] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<Phase>(() =>
    short || reduced || board.last || board.turn ? "choose" : "intro",
  );
  const [caption, setCaption] = useState(0),
    [shown, show] = useState(false);
  const current = useRef(props),
    clock = useRef({ t: 0, age: 0, turn: board.turn, paused: false, phase, hit: false });
  const flight = useMemo(
    () => (board.last ? simulate(board.last.shot, board.last.dive) : undefined),
    [board.last],
  );
  const timing = useRef(flight);
  useEffect(() => {
    current.current = props;
    timing.current = flight;
  }, [props, flight]);
  function cut(next: Phase) {
    Object.assign(clock.current, { phase: next, age: 0, hit: false });
    setPhase(next);
  }
  useEffect(() => {
    const state = clock.current;
    let stage: ReturnType<typeof createMatch>;
    try {
      stage = createMatch(
        canvas.current!,
        current.current.players.map((p) => p.bot ?? "football"),
      );
    } catch {
      const notice = requestAnimationFrame(() => setFailed(true));
      return () => cancelAnimationFrame(notice);
    }
    const audio = arenaSound();
    let raf = 0,
      previous = 0;
    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      const dt = previous ? Math.min(0.1, (now - previous) / 1000) : 0;
      previous = now;
      const { board: b } = current.current;
      if (b.turn !== state.turn) {
        state.turn = b.turn;
        cut("choose");
        show(false);
        state.paused = false;
        setPaused(false);
      }
      if (state.paused) return;
      state.t += dt;
      state.age += dt;
      const f = timing.current;
      if (state.phase === "result" && state.age === dt) audio.crowd(0.16);
      if (state.phase === "intro") {
        setCaption(state.age < 2.15 ? 0 : state.age < 4 ? 1 : 2);
        if (state.age >= 8.35) cut("choose");
      }
      if (state.phase === "choose" && f) {
        cut("live");
        audio.sound(1940, 2230, 0.046, 0.24);
      }
      if (f && (state.phase === "live" || state.phase === "replay")) {
        const replay = state.phase === "replay";
        const at = replay ? replayTime(state.age, f.impact) : state.age - strike;
        if (at >= 0 && at - dt * (replay ? 0.34 : 1) < 0) {
          audio.sound(142, 43, 0.3, 0.22);
          audio.sound(3300, 240, 0.21, 0.12, 0, true);
        }
        if (!state.hit && at >= f.impact) {
          state.hit = true;
          show(true);
          audio.crowd(1);
          if (f.result === "Goal") audio.sound(710, 1120, 0.36, 1.55, 0, true);
          else if (f.result === "Post" || f.result === "Crossbar") audio.sound(830, 610, 0.12, 0.45);
          else audio.sound(225, 50, 0.25, 0.25);
        }
        if (at >= f.impact + (replay ? 0.46 : 1.03)) {
          audio.crowd(0.16);
          if (!replay && !reduced) cut("replay");
          else cut("result");
        }
      }
      stage.draw({ board: b, phase: state.phase, t: state.t, age: state.age, reduced });
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      stage.dispose();
      audio.dispose();
    };
  }, [reduced]);
  const turn = board.turn,
    shooter = turn % 2;
  const local = players.findIndex((p) => !p.cpu && !p.paired && (p.screen ?? 1) === screen);
  const finished = phase === "result",
    winner = board.winner;
  const { pending, advance } = props;
  useEffect(() => {
    if (!finished || !pending || !advance) return;
    const timer = setTimeout(advance, 1100);
    return () => clearTimeout(timer);
  }, [finished, pending, advance]);
  const results = board.results.slice(0, turn + Number(shown)),
    goals = score(results);
  const locked = board.locked;
  function skip() {
    clock.current.paused = false;
    setPaused(false);
    cut(phase === "intro" ? "choose" : "result");
    if (phase === "replay") show(true);
  }
  const first = Math.max(0, Math.floor(turn / 2) - 4);
  return (
    <div className="pk-match">
      <canvas ref={canvas} aria-label="Aurora Park penalty shootout" />
      <div className="pk-bar">
        {host && (
          <button
            aria-label={practice ? "Back to Penalty Shootout" : "Back to lobby"}
            disabled={busy}
            onClick={() => send("finish")}
          >
            <ArrowLeft />
          </button>
        )}
        <div className="tools">
          <Preferences />
        </div>
        {!failed && phase !== "choose" && phase !== "result" && (
          <button
            aria-label={paused ? "Resume playback" : "Pause playback"}
            onClick={() => {
              clock.current.paused = !paused;
              setPaused(!paused);
            }}
          >
            {paused ? <Play /> : <Pause />}
          </button>
        )}
      </div>
      {failed ? (
        <div className="pk-title">3D is unavailable. Enable WebGL and reopen the match.</div>
      ) : (
        <>
          {phase === "intro" ? (
            <>
              <div className="pk-intro" key={caption}>
                <small>{["ARCADE FOOTBALL", "PENALTY SHOOTOUT", "THE LINEUP"][caption]}</small>
                <h1>{["Aurora Park", "Five each.", players.map((p) => p.name).join("  vs  ")][caption]}</h1>
              </div>
              <button className="pk-skip" onClick={skip}>
                Skip intro <FastForward size={16} />
              </button>
            </>
          ) : (
            <>
              <div className="pk-score" aria-live="polite">
                {players.map((p, i) => (
                  <div key={p.id}>
                    <Portrait id={p.bot ?? "football"}/>
                    <strong title={p.name}>{p.name}</strong>
                    <b>{goals[i]}</b>
                    <div>
                      {Array.from({ length: 5 }, (_, j) => {
                        const value = results[2 * (j + first) + i];
                        return (
                          <i
                            key={j}
                            title={value}
                            aria-label={`Kick ${j+first+1} · ${value ?? "Pending"}`}
                            data-current={!value && 2 * (j + first) + i === turn}
                            data-goal={value ? (value === "Goal" ? "yes" : "no") : undefined}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
                <small>
                  {practice
                    ? "PRACTICE"
                    : turn >= 10
                      ? "SUDDEN DEATH"
                      : "ROUND " + (1 + Math.floor(turn / 2)) + " / 5"}
                </small>
              </div>
              {phase === "choose" && (
                <>
                  {local >= 0 && !locked[local] && !busy ? (
                    <div className="pk-console">
                      <strong>{local === shooter ? "Take the kick" : "Defend the goal"}</strong>
                      <Pad
                        key={turn}
                        shoot={local === shooter}
                        send={(a) => send("penalty", players[local].id, a)}
                      />
                      <small>
                        Arrows aim · W/S power{local === shooter ? " · A/D curl" : ""} · Space locks in
                      </small>
                    </div>
                  ) : (
                    <div className="pk-status">
                      {players.map((p, i) => (
                        <span key={p.id}>
                          {p.name} · {locked[i] ? "Ready" : i === shooter ? "Shooting" : "Saving"}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
              {phase === "live" && shown && <strong className="pk-title">{flight?.result}!</strong>}
              {phase === "replay" && (
                <>
                  <div className="pk-replay">● REPLAY　0.34×　{flight?.kmh} km/h</div>
                  <button className="pk-skip" onClick={skip}>
                    Skip replay <FastForward size={16} />
                  </button>
                </>
              )}
              {finished && (
                <div className="pk-result">
                  <small>
                    {winner !== undefined ? (
                      <>
                        <Trophy size={18} /> SHOOTOUT WINNER
                      </>
                    ) : (
                      <>
                        <Shield size={17} />{" "}
                        {players[board.last?.result === "Saved" ? 1 - shooter : shooter].name} · {flight?.kmh}{" "}
                        km/h
                      </>
                    )}
                  </small>
                  <h1>{winner !== undefined ? players[winner].name : board.last?.result}</h1>
                  {winner !== undefined && <p className="pk-tally">
                    {goals[winner]} – {goals[1-winner]} · {turn >= 10 ? "Sudden death" : "Final score"}
                  </p>}
                  <div>
                    <button onClick={() => cut("replay")}>
                      <RotateCcw size={17} /> Replay
                    </button>
                    {host ? (
                      <button
                        className="pk-go"
                        disabled={busy}
                        onClick={() => send(winner !== undefined ? "rematch" : "nextKick")}
                      >
                        {winner !== undefined ? "Rematch" : "Next kick"}
                      </button>
                    ) : pending ? (
                      <button className="pk-go" onClick={advance}>
                        Continue
                      </button>
                    ) : (
                      <small>Waiting for host</small>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
          {paused && <div className="pk-title">Paused</div>}
        </>
      )}
      {error && (
        <div className="pk-warning" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
