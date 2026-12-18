import { positions } from "../track/race-map";
import { useState, useRef, useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Pause, Play, Volume2, VolumeX, Flag, Wifi, Check } from "lucide-react";
import type { Race, Seat } from "@/lib/pairing/lobby";
import { teams } from "../profile/guest";
import { idleDisplay, pad, paintwork, type Racer, type Readout } from "./shared";
import { intro, green } from "../track/round";
import { samples } from "../track/circuit";
import type { Board } from "../track/split";
import type { createTour } from "../track/scene";
import { laptopLink, type LinkStage } from "./link";
import { motorAudio } from "../track/motor";
import { soundEnabled, setSoundEnabled } from "../ui-sound";
import "./host.css";

const route = samples
  .filter((_, i) => i % 4 === 0)
  .map(({ point }) => point.x + "," + point.z)
  .join(" ");
function paint(r: Racer) {
  return { "--kart": paintwork[r.bot] } as CSSProperties;
}
function clock(t: number) {
  const ticks = Math.round(t * 100);
  return Math.floor(ticks / 6000) + ":" + ((ticks % 6000) / 100).toFixed(2).padStart(5, "0");
}
function CircuitMap({ board, racers }: { board: Board; racers: Racer[] }) {
  return (
    <svg className="race-circuit" viewBox="-435 -320 865 640" aria-label="Live circuit map">
      <polygon points={route} stroke="#101627" strokeWidth={39} fill="none" strokeLinejoin="round" />
      <polygon points={route} stroke="white" strokeWidth={17} fill="none" strokeLinejoin="round" />
      {positions(board.rows).map((pin, i) => (
        <g key={i}>
          <line x1={pin.x} y1={pin.y} x2={pin.anchorX} y2={pin.anchorY} stroke="#101627" strokeWidth={9} />
          <circle cx={pin.x} cy={pin.y} r="36" stroke="#101627" strokeWidth="9" fill={paintwork[racers[i].bot]} />
          <text x={pin.x} y={pin.y + 17} fontSize={49} fill="#101627" fontWeight="1000" textAnchor="middle">
            {board.order.indexOf(i) + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
function Standings({ racers, board }: { racers: Racer[]; board: Board }) {
  return (
    <ol>
      {board.order.map((i) => (
        <li key={i} style={paint(racers[i])}>
          <i />
          {racers[i].name}
          <b>
            {board.rows[i].finish !== null
              ? clock(board.rows[i].finish!)
              : board.done
                ? "DNF"
                : board.rows[i].speed + " km/h"}
          </b>
        </li>
      ))}
    </ol>
  );
}
type Props = {
  race: Race;
  players: Seat[];
  endpoint: string;
  bearer: string;
  exit: () => void;
  error: string;
  busy: boolean;
};
export function CouchHost({ race, players, endpoint, bearer, exit, error, busy }: Props) {
  const [racers] = useState(() =>
    players.map((p) => ({ id: p.id, name: p.name, bot: teams.Racing.find((b) => b === p.bot)! })),
  );
  const [pads] = useState(() => players.map(pad));
  const [online, setOnline] = useState<LinkStage[]>(() => players.map(() => "Waiting for phone"));
  const [board, setBoard] = useState<Board>();
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const restart = useRef<() => void>(() => {});
  const [sound, setSound] = useState(soundEnabled);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tour = useRef<ReturnType<typeof createTour> | null>(null);
  const link = useRef<ReturnType<typeof laptopLink> | null>(null);
  const audio = useRef<ReturnType<typeof motorAudio> | null>(null);
  const statuses = useRef<Readout[]>([]);
  const ready = online.every((stage) => stage === "Connected" || stage === "Via server");
  const running = ready && !paused && !board?.done;
  const loaded = !!board;
  useEffect(() => {
    const current = (link.current = laptopLink(
      endpoint,
      bearer,
      race.id,
      racers.map((r) => r.id),
      pads,
      (i) => statuses.current[i] ?? idleDisplay("On the grid"),
      setOnline,
    ));
    return () => {
      current.dispose();
      link.current = null;
    };
  }, [endpoint, bearer, race.id, racers, pads]);
  useEffect(() => {
    link.current?.sync(race.offers);
  }, [race.offers]);
  useEffect(() => {
    statuses.current = racers.map((_, i) => {
      const row = board?.rows[i];
      if (!board || !row || !ready) return { ...idleDisplay("Waiting for drivers"), phase: "waiting" };
      const phase =
        board.done || row.finish !== null ? "finished" : paused ? "paused" : board.time < green ? "grid" : "drive";
      const label =
        phase === "finished"
          ? row.finish === null
            ? "DNF"
            : clock(row.finish)
          : phase === "paused"
            ? "Paused"
            : phase === "grid"
              ? "Hold gas"
              : "";
      return {
        phase,
        label,
        rank: board.order.indexOf(i) + 1,
        speed: row.speed,
        power: row.power,
        remaining: row.remaining,
        hit: !!row.hit,
      };
    });
  }, [board, online, racers, paused, ready]);
  useEffect(() => {
    let closed = false;
    const synth = (audio.current = motorAudio());
    let stage = 0;
    void import("../track/scene")
      .then(({ createTour }) => {
        if (closed) return;
        const t = (tour.current = createTour(canvas.current!, () => {}));
        restart.current = () => {
          stage = 0;
          for (const p of pads) Object.assign(p, pad());
          t.couch({
            racers,
            pads,
            impact: synth.hit,
            report: (data) => {
              if (data.stage !== stage) {
                stage = data.stage;
                synth.signal(stage === 6);
              }
              synth.update(
                Math.max(...data.rows.map((r) => r.speed)),
                pads.some((p) => p.drift),
                pads.some((p) => p.gas),
              );
              setBoard(data);
            },
          });
        };
        restart.current();
      })
      .catch(() => {
        if (!closed) setFailed(true);
      });
    function visibility() {
      if (document.hidden) setPaused(true);
    }
    document.addEventListener("visibilitychange", visibility);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", visibility);
      tour.current?.dispose();
      tour.current = null;
      synth.dispose();
      audio.current = null;
    };
  }, [racers, pads]);
  useEffect(() => {
    if (loaded) tour.current?.update("Kart", running);
    audio.current?.enable(running && sound);
  }, [running, loaded, sound]);
  const split = board && board.time >= intro - 0.65;
  return createPortal(
    <div className="couch-race" data-count={racers.length}>
      <canvas ref={canvas} aria-label="Sunburst Keys couch race" />
      {board && split && (
        <div className="race-views">
          {racers.map((r, i) => {
            const row = board.rows[i];
            return (
              <section key={r.id} style={paint(r)} aria-label={r.name + " race view"}>
                <div className="kart-id">
                  <b>{i + 1}</b>
                  <strong>{r.name}</strong>
                  <span>P{board.order.indexOf(i) + 1}</span>
                </div>
                <div className="kart-speed">
                  <b>{row.speed}</b> km/h
                </div>
                {row.power && (
                  <div className="kart-power">
                    {row.power} · {row.remaining}s
                  </div>
                )}
                {row.finish !== null ? (
                  <em>Finished · {clock(row.finish)}</em>
                ) : row.hit ? (
                  <em>{row.hit}</em>
                ) : board.time >= green && board.time < green + 0.85 ? (
                  <em>GO!</em>
                ) : null}
              </section>
            );
          })}
          {racers.length !== 3 && <CircuitMap board={board} racers={racers} />}
          {racers.length === 3 && (
            <aside>
              <CircuitMap board={board} racers={racers} />
              <Standings racers={racers} board={board} />
            </aside>
          )}
        </div>
      )}
      {!split && running && board && (
        <div className="race-intro">
          <b>ARCADE RACING &nbsp; / &nbsp; 01</b>
          <h1>Sunburst Keys</h1>1 lap &nbsp; · &nbsp; {racers.length} drivers
        </div>
      )}
      {board?.left !== null && board?.left !== undefined && !board.done && (
        <div className="race-time">{board.left}s to finish</div>
      )}
      {(!ready || paused || !board || board.done || failed) && (
        <div className="race-cover">
          <div>
            <small>
              <Flag size={16} /> SUNBURST KEYS
            </small>
            <h1>
              {failed
                ? "WebGL unavailable"
                : board?.done
                  ? racers[board.order[0]].name + " wins!"
                  : paused
                    ? "Race paused"
                    : !board
                      ? "Preparing track…"
                      : board.time > 0
                        ? "Controller disconnected"
                        : "Connecting phones"}
            </h1>
            {board?.done ? (
              <>
                <Standings board={board} racers={racers} />
                <button
                  disabled={!ready}
                  onClick={() => {
                    setBoard(undefined);
                    setPaused(false);
                    restart.current();
                  }}
                >
                  Race again
                </button>
              </>
            ) : (
              <>
                {!ready && (
                  <>
                    <p>
                      {online.includes("Server retry")
                        ? "Retrying through the server. Keep each phone awake with Arcade open."
                        : online.includes("Waiting for phone")
                          ? "Keep Arcade open on each phone and check that the controller appears."
                          : "Keep the controllers open. If a phone stays offline, tap Retry on that phone."}
                    </p>
                    <ol>
                      {racers.map((r, i) => (
                        <li key={r.id} style={paint(r)}>
                          <i />
                          <span className="link-name">{r.name}</span>
                          <b>
                            {online[i] === "Connected" || online[i] === "Via server" ? <Check /> : <Wifi />}
                            {online[i]}
                          </b>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
                {paused && <button onClick={() => setPaused(false)}>Resume race</button>}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="race-back" disabled={busy} onClick={exit}>
              Back to lobby
            </button>
          </div>
        </div>
      )}
      <nav>
        <button
          aria-label={sound ? "Mute" : "Enable sound"}
          onClick={() => {
            setSoundEnabled(!sound);
            setSound(!sound);
            audio.current?.enable(!sound && running);
          }}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        {!board?.done && (
          <button aria-label={paused ? "Resume" : "Pause"} onClick={() => setPaused(!paused)}>
            {paused ? <Play /> : <Pause />}
          </button>
        )}
      </nav>
    </div>,
    document.body,
  );
}
