"use client";
import { Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import { soundEnabled, subscribeToSound, setSoundEnabled } from "../ui-sound";
import { partner, type Level } from "./partner";
import { Vote } from "./rematch";
import { score } from "./score";
import { onTV } from "../tv/graphics";
import { Connection } from "../couch/connection";
import { Broadcast } from "./broadcast";
import { highlights } from "./highlights";
import { ringside } from "./ringside";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import { connect, type Network } from "./network";
import { onCanvas, still, pursuit, type Direction } from "./footwork";
import { Pad } from "./pad";
import { combat, latch, fixedClock, type Action } from "./combat";
import { match, type Match } from "./rules";
import type { Boxer } from "./walkout";
import "./boxing.css";

function cue(m: Match) {
  if (m.phase === "intro") return m.age < 2 ? "Round " + m.round : "Box!";
  if (m.phase === "count")
    return "Count " + String(Math.min(10, Math.floor(m.age) + 1));
  if (m.phase === "break")
    return m.winner === -1
      ? "Draw"
      : m.winner === 0
        ? "Red takes the round"
        : "Blue takes the round";
  return "";
}
export function Bout({
  practice = false,
  level = "Pro",
  ids: lineup,
  exit,
  network,
}: {
  practice?: boolean;
  level?: Level;
  ids: Boxer[];
  exit: () => void;
  network?: Network;
}) {
  const [ids] = useState(lineup),
    [initial] = useState(network),
    [waiting, wait] = useState(network ? "Connecting" : "");
  const [stages,setStages]=useState<string[]>([]);
  const link = useRef<ReturnType<typeof connect> | null>(null);
  const canControl =
    !initial ||
    initial.players.some(
      (p) => p.seat && !p.paired && (p.screen ?? 1) === initial.screen,
    );
  const skip = useRef(false);
  const names = ids.map(
    (id, i) => initial?.players[i].name ?? (id === "boxing" ? "Boxer" : id),
  );
  const keyboard = initial?.players.find(
    (p) => p.seat && !p.paired && (p.screen ?? 1) === initial.screen,
  );
  const host = !initial || initial.screen === 1;
  useEffect(() => {
    if (network) link.current?.sync(network.race);
  }, [network]);
  const canvas = useRef<HTMLDivElement>(null);
  const [m, set] = useState(() => match(initial?.race.boxingRounds)),
    [serial, replay] = useState(0);
  const input = useRef(latch());
  const heading = useRef(still);
  const move = useCallback((d: Direction) => {
    heading.current = d;
    link.current?.move(d);
  }, []);
  const send = useCallback((a: Action | null, resume = false) => {
    if (link.current) link.current.press(a, resume);
    else input.current.press(a, resume);
  }, []);
  const audio = useSyncExternalStore(
    subscribeToSound,
    soundEnabled,
    () => false,
  );
  const [hasClip, setHasClip] = useState(false);
  const [call, caption] = useState("");
  const [error, fail] = useState(false);
  useEffect(() => {
    const clip = highlights();
    const music = score();
    if (initial) {
      music.unlock();
      window.addEventListener("pointerdown", music.unlock);
    }
    const sound = ringside(),
      controls = input.current;
    let disposed = false,
      frame = 0,
      dispose: (() => void) | undefined;
    const life = new AbortController();
    import("./display")
      .then(({ display }) =>
        display(canvas.current, ids, life.signal, () => fail(true)),
      )
      .then((display) => {
        if (!display || disposed) return;
        const view = display;
        dispose = view.dispose;
        const think = partner(level),
          state = match(initial?.race.boxingRounds),
          step = fixedClock();
        if (practice) state.phase = "fight";
        if (initial) state.phase = "walkout";
        const session = (link.current = initial
          ? connect(initial, state, onTV() ? setStages : undefined)
          : null);
        let last = performance.now(),
          clock = 0,
          impacts = 0,
          throws = 0,
          lastDraw = -Infinity,
          nextHud = 0,
          nextFrame = 0;
        // A busy GPU can delay animation frames for much longer than a jab.
        // Keep one monotonic simulation clock for both timer and render callbacks.
        function simulate() {
          const now = performance.now();
          const dt = Math.max(0, Math.min(0.25, (now - last) / 1000));
          last = now;
          clock += dt;
          const blocked = session?.tick() ?? "";
          wait(blocked);
          if (state.phase === "walkout" && skip.current && !session?.remote) {
            state.phase = "intro";
            state.age = 0;
          }
          if (!document.hidden && !blocked && !session?.remote)
            step(dt, (dt) => {
              if (practice) {
                state.seconds = 60;
                for (const p of state.players) {
                  p.energy = 100;
                  p.hp = 100;
                }
              }
              const cpu = practice || (session && !initial?.race.solo) ? null : think(state);
              const inputs = session
                ? session.inputs()
                : [controls.read(), cpu?.action ?? null];
              const directions = session
                ? session.directions().map((d) => onCanvas(d, view.yaw))
                : [onCanvas(heading.current, view.yaw), pursuit(state)];
              if (cpu) {
                inputs[1] = cpu.action;
                directions[1] = cpu.direction;
              }
              const fresh = cpu ? [session?.fresh[0] ?? controls.fresh] : session?.fresh ?? [controls.fresh];
              combat(state, inputs, dt, directions, fresh);
              session?.feedback();
              if (!practice && state.phase !== "replay") clip(state);
            });
          if (session?.remote && state.phase !== "replay") clip(state);
          return blocked;
        }
        const timer =
          session && !session.remote
            ? window.setInterval(() => {
                const blocked = simulate();
                // A punch can start or land on the timer between two paints.
                // Submit its pose now and skip redundant work at the next paint.
                if (!blocked && state.phase === "fight") {
                  const [a, b] = state.stats;
                  if (
                    a.thrown + b.thrown !== throws ||
                    a.landed + b.landed + a.blocks + b.blocks !== impacts
                  )
                    present(performance.now(), blocked);
                }
              }, 1000 / 60)
            : undefined;
        dispose = () => {
          clearInterval(timer);
          view.dispose();
        };
        function present(now: number, blocked: string) {
          if (state.phase === "walkout") music.update(state.age, !!blocked);
          caption(blocked ? "" : sound.update(state, clock));
          const [red, blue] = state.stats;
          const launched = throws !== red.thrown + blue.thrown;
          throws = red.thrown + blue.thrown;
          const contacts = red.landed + blue.landed + red.blocks + blue.blocks;
          const contact = contacts !== impacts;
          if (contact) {
            impacts = contacts;
            nextHud = 0;
          }
          if (
            (!blocked || now >= nextFrame) &&
            (launched || contact || clock - lastDraw >= 0.004)
          ) {
            lastDraw = clock;
            const slow = state.phase === "replay" ? clip(state) : undefined;
            if (now >= nextHud) setHasClip(!!slow);
            view.render(slow ?? state, clock, slow ? state.age : -1, sound.intensity, contact);
            nextFrame = now + 500;
          }
          if (now >= nextHud) {
            set(structuredClone(state));
            nextHud = now + 1000 / 30;
          }
        }
        function tick() {
          const blocked = simulate();
          present(performance.now(), blocked);
          frame = requestAnimationFrame(tick);
        }
        frame = requestAnimationFrame(tick);
      })
      .catch(() => {
        if (!disposed) fail(true);
      });
    return () => {
      disposed = true;
      life.abort();
      window.removeEventListener("pointerdown", music.unlock);
      music.dispose();
      sound.dispose();
      controls.clear();
      link.current?.dispose();
      link.current = null;
      cancelAnimationFrame(frame);
      dispose?.();
    };
  }, [ids, serial, initial, practice, level]);
  return createPortal(
    <main className="fight-night bout">
      <div style={{ position: "absolute", inset: 0 }} ref={canvas} />
      <button
        className="bout-sound"
        aria-label={audio ? "Mute arena" : "Enable arena sound"}
        aria-pressed={audio}
        onClick={() => setSoundEnabled(!audio)}
      >
        {audio ? <Volume2 size={18} /> : <VolumeX size={18} />}
      </button>
      {call && <span className="bout-call">{call}</span>}
      {practice && (
        <div className="practice-status">
          <small>Free practice</small>
          <b>
            {m.players[0].action ??
              (Math.hypot(m.players[0].vx, m.players[0].vz) > 0.2
                ? "Footwork"
                : "Try the controls below")}
          </b>
        </div>
      )}
      {!waiting && !error && (
        <Broadcast
          m={m}
          hasClip={hasClip}
          names={names}
          ids={ids}
          skip={
            host
              ? () => {
                  skip.current = true;
                }
              : undefined
          }
        />
      )}
      {!practice && !["walkout", "replay", "winner"].includes(m.phase) && (
        <header className="round-strip">
          {ids.map((id, i) => (
            <div key={i}>
              <strong>
                {initial?.players[i].name ?? (id === "boxing" ? "Boxer" : id)}
              </strong>
              <b aria-label={m.points[i]+" rounds won"}>{m.points[i]}</b>
              <label>
                HP <meter max={100} value={m.players[i].hp} /><span>{Math.ceil(m.players[i].hp)}</span>
              </label>
              <label>
                STA{" "}
                <progress
                  max="100"
                  aria-label="Stamina"
                  value={m.players[i].energy}
                />
              </label>
            </div>
          ))}
          <time>
            <span>Round {m.round} / {m.bestOf}</span>
            <b>{Math.floor(Math.ceil(m.seconds)/60)}:{String(Math.ceil(m.seconds)%60).padStart(2,"0")}</b>
          </time>
        </header>
      )}
      {waiting && !error ? (
        <Connection stages={stages} game="Boxing" players={initial?.players ?? []} reason={waiting}/>
      ) : (
        cue(m) && <output key={cue(m)}>{cue(m)}</output>
      )}
      {waiting && !error ? null : error ? (
        <output>WebGL unavailable</output>
      ) : m.phase === "winner" ? (
        <output className="bout-result">
          <small>
            {m.winner === 0 ? "Red" : "Blue"} corner · {m.points[m.winner]} –{" "}
            {m.points[1 - m.winner]}
          </small>
          <strong>
            {initial?.players[m.winner].name ??
              (ids[m.winner] === "boxing" ? "Boxer" : ids[m.winner])}{" "}
            wins
          </strong>{" "}
          {network ? (
            <Vote access={network} host={host} seat={keyboard?.id} />
          ) : (
            <button onClick={() => replay((n) => n + 1)}>Rematch</button>
          )}
        </output>
      ) : m.phase === "fight" && canControl ? (
        <Pad move={move} send={send} />
      ) : null}
      {host && (
        <button className="quit-bout" onClick={exit}>
          Exit
        </button>
      )}
    </main>,
    document.body,
  );
}
