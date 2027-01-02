import { onTV } from "../tv/graphics";
import { TVLinks } from "../tv/links";
import { Portrait } from "../profile/profile";
import { LinkRows } from "./connection";
import { useResumeCountdown, ResumeCount } from "./resume";
import { trackNames, raceModes } from "@/lib/pairing/lobby";
import type { Difficulty } from "../track/opponents";
import { SoloControls } from "../track/solo/controls";
import { bindKeyboard, screens } from "./screens";
import type { Feed } from "../track/snapshot";
import { positions } from "../track/race-map";
import { useState, useRef, useEffect, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Activity, Pause, Play, Volume2, VolumeX, Flag } from "lucide-react";
import type { Race, Seat } from "@/lib/pairing/lobby";
import { teams } from "../profile/guest";
import { idleDisplay, pad, paintwork, type Racer, type Readout } from "./shared";
import { intro, green } from "../track/round";
import { length, samples, selectCircuit } from "../track/circuit";
import type { Board } from "../track/split";
import type { createTour } from "../track/scene";
import { laptopLink, type LinkStage } from "./link";
import { motorAudio } from "../track/motor";
import { soundEnabled, setSoundEnabled } from "../ui-sound";
import "./host.css";
import "../track/solo/solo.css";

const mapRoute = () => samples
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
  const [route] = useState(mapRoute);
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
function Standings({ racers, board, solo }: { racers: Racer[]; board: Board; solo?: Difficulty }) {
  return (
    <ol className="driver-order" aria-label={board.done ? "Final standings" : "Race order"}>
      {board.order.map((i, rank) => (
        <li key={i} style={paint(racers[i])} data-rank={rank+1}>
          <i><Portrait id={racers[i].bot}/></i>
          <span title={racers[i].name}>{racers[i].name}</span>
          <b className={board.done ? "result-time" : undefined}>
            {board.done && board.rows[i].finish !== null && i !== board.order[0] && (
              <small>+{(board.rows[i].finish! - board.rows[board.order[0]].finish!).toFixed(2)}s</small>
            )}
            {board.rows[i].finish !== null
              ? clock(board.rows[i].finish!)
              : board.done
                ? solo ? Math.ceil(board.laps * length - board.rows[i].d) + " m left" : "DNF"
                : board.rows[i].speed + " km/h"}
          </b>
        </li>
      ))}
    </ol>
  );
}
type Props = {
  difficulty: Difficulty;
  screen: number;
  rematch: () => void;
  race: Race;
  players: Seat[];
  endpoint: string;
  bearer: string;
  exit: () => void;
  error: string;
  busy: boolean;
};
export function CouchHost(props: Props) {
  const { race, exit, screen, endpoint, bearer, error, busy, rematch } = props;
  const solo = race.solo ? props.difficulty : undefined;
  const course = trackNames[race.track ?? "keys"] + " · " + raceModes[race.weather ?? "day"];
  const [racers] = useState(() =>
    props.players.map((p) => ({
      screen: p.screen ?? 1,
      keyboard: !!p.seat && !p.paired,
      cpu: !!p.cpu,
      id: p.id,
      name: p.name,
      bot: teams.Racing.find((b) => b === p.bot)!,
    })),
  );
  const host = screen === 1;
  const multi = racers.some((r) => r.screen !== 1);
  const [views] = useState(() => solo ? [0] : racers.flatMap((r, i) => (r.screen === screen ? [i] : [])));
  const feed = useRef<Feed>({
    localInputs: new Set(views.filter((i) => racers[i].keyboard)),
    remote: !host,
    loaded: false,
    paused: false,
    waiting: true,
  });
  const [missing, setMissing] = useState(() => racers.flatMap((r, i) => (r.screen !== 1 ? [i] : [])));
  const [pads] = useState(() => racers.map(pad));
  const [phones, setOnline] = useState<LinkStage[]>(() => racers.map(r => r.cpu || r.keyboard ? "Connected" : "Waiting for phone"));
  const [board, setBoard] = useState<Board>();
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const restart = useRef<() => void>(() => {});
  const [sound, setSound] = useState(soundEnabled);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tour = useRef<ReturnType<typeof createTour> | null>(null);
  const network = useRef<ReturnType<typeof screens> | null>(null);
  const link = useRef<ReturnType<typeof laptopLink> | null>(null);
  const audio = useRef<ReturnType<typeof motorAudio> | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [stats, setStats] = useState<string[]>([]);
  useEffect(() => {
    if (!showStats) return;
    let closed = false, timer: ReturnType<typeof setTimeout>;
    async function read() {
      const [phones, screens] = await Promise.all([link.current?.metrics(), network.current?.metrics()]);
      if (closed) return;
      setStats([(tour.current?.fps || "–")+" FPS", ...phones ?? [], ...screens ?? []]);
      timer = setTimeout(read, 1000);
    }
    void read();
    return () => { closed = true; clearTimeout(timer); };
  }, [showStats]);
  const statuses = useRef<Readout[]>([]);
  const online = phones.map((stage, i) => (missing.includes(i) ? "Waiting for screen" : stage));
  const ready = online.every((stage) => stage === "Connected" || stage === "Via server");
  const racingReady = !host
    ? !missing.length
    : online.every(
        (stage, i) => stage === "Connected" || stage === "Via server" || board?.rows[i]?.finish != null,
      );
  const [guestBeat, setGuestBeat] = useState(0);
  const hostBeat = useResumeCountdown(paused || !racingReady,
    host && !!board && !board.done && !board.finale && (paused || board.time > 0 || racingReady));
  const beat = host ? hostBeat : guestBeat;
  const stopped = paused || beat > 0;
  const running = (racingReady || !!board?.finale) && !stopped && !board?.done;
  const loaded = !!board;
  useEffect(() => {
    if (!solo || board?.done) return;
    function pause(event: KeyboardEvent) {
      if (event.code === "Escape" && !event.repeat) setPaused(value => !value);
    }
    window.addEventListener("keydown", pause);
    return () => window.removeEventListener("keydown", pause);
  }, [solo, board?.done]);
  useEffect(() => {
    if (solo && racers[0].keyboard) return bindKeyboard(pads[0], feed.current);
    if (endpoint === undefined || bearer === undefined) return;
    if (!host && views.every((i) => racers[i].keyboard)) return;
    const inputs = feed.current.localInputs;
    const current = (link.current = laptopLink(
      endpoint,
      bearer,
      race.id,
      racers.map((r) => r.id),
      pads,
      (i) => statuses.current[i] ?? idleDisplay("On the grid"),
      host ? setOnline : () => {},
      racers.map((r) => r.cpu || r.keyboard || (!host && r.screen !== screen)),
      host
        ? undefined
        : (i, live) => {
            if (live) inputs?.add(i);
            else inputs?.delete(i);
          },
    ));
    return () => {
      current.dispose();
      link.current = null;
    };
  }, [solo, host, endpoint, bearer, race.id, racers, pads, views, screen]);
  useEffect(() => {
    feed.current.loaded = loaded;
    feed.current.results = board?.done;
    feed.current.paused = stopped;
    feed.current.countdown = beat;
    feed.current.waiting = !racingReady && !board?.finale;
  }, [feed, loaded, stopped, beat, racingReady, board?.finale, board?.done]);
  useEffect(() => {
    if (!multi || endpoint === undefined || bearer === undefined) return;
    const connection = (network.current = screens(
      endpoint,
      bearer,
      race.id,
      screen,
      racers,
      pads,
      feed.current,
      (lost, stopped, countdown) => {
        setMissing(lost);
        if (!host) { setPaused(stopped); setGuestBeat(countdown); }
      },
    ));
    return () => {
      connection.dispose();
      network.current = null;
    };
  }, [multi, endpoint, bearer, race.id, screen, racers, pads, feed, host]);
  useEffect(() => {
    link.current?.sync(race.offers);
    network.current?.sync(race);
  }, [race]);
  useEffect(() => {
    statuses.current = racers.map((_, i) => {
      const row = board?.rows[i];
      if (!board || !row || !racingReady) return { ...idleDisplay("Waiting for drivers"), phase: "waiting" };
      const phase =
        board.finale || row.finish !== null
          ? "finished"
          : stopped
            ? "paused"
            : board.time < green
              ? "grid"
              : "drive";
      const label =
        phase === "finished"
          ? row.finish === null
            ? "DNF"
            : clock(row.finish)
          : phase === "paused"
            ? beat ? "Ready in " + beat : "Paused"
            : phase === "grid"
              ? "Hold gas"
              : `Lap ${row.lap}/${board.laps}`;
      return {
        phase,
        label,
        rank: board.order.indexOf(i) + 1,
        speed: phase === "finished" ? 0 : row.speed,
        power: row.power,
        remaining: row.remaining,
        hit: !!row.hit,
      };
    });
  }, [solo, board, racers, stopped, beat, racingReady]);
  useEffect(() => {
    let closed = false;
    const synth = (audio.current = motorAudio());
    let stage = 0;
    let lastFinale: Board["finale"] = null;
    void import("../track/scene")
      .then(({ createTour }) => {
        if (closed) return;
        selectCircuit(race.track ?? "keys", race.weather);
        const t = (tour.current = createTour(canvas.current!, () => {}));
        restart.current = () => {
          stage = 0;
          for (const p of pads) Object.assign(p, pad());
          t.couch({
            solo,
            feed: feed.current,
            views,
            id: multi ? race.id : undefined,
            laps: race.laps ?? 1,
            racers,
            pads,
            impact: synth.hit,
            report: (data) => {
              if (data.stage !== stage) {
                stage = data.stage;
                synth.signal(stage === 6);
              }
              if (data.finale !== lastFinale) {
                lastFinale = data.finale;
                if (data.finale === "winner" || data.finale === "podium") synth.victory();
              }
              if (!data.finale)
                synth.update(
                  Math.max(0, ...views.map(i => data.rows[i].speed)),
                  Math.max(0, ...views.map(i => data.rows[i].slip)),
                  views.some(i => pads[i].gas),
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
      if (host && document.hidden) setPaused(true);
    }
    document.addEventListener("visibilitychange", visibility);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", visibility);
      tour.current?.dispose();
      tour.current = null;
      selectCircuit("keys");
      synth.dispose();
      audio.current = null;
    };
  }, [solo, racers, pads, race.track, race.weather, race.laps, race.id, views, feed, host, multi]);
  useEffect(() => {
    if (loaded) tour.current?.update("Kart", running);
    audio.current?.enable(running && sound);
  }, [running, loaded, sound]);
  const split = board && board.time >= intro - 0.65;
  return createPortal(
    <div className="couch-race" data-solo={solo} data-count={views.length}>
      <canvas ref={canvas} aria-label={course+" race"} />
      {board && split && !board.finale && (
        <div className="race-views">
          {views.map((i) => {
            const r = racers[i];
            const row = board.rows[i];
            return (
              <section key={r.id} style={paint(r)} aria-label={r.name + " race view"}>
                <div className="kart-id">
                  <b>{i + 1}</b>
                  <strong>{r.name}</strong>
                  <span>P{board.order.indexOf(i) + 1}</span>
                  <small>
                    Lap {row.lap}/{board.laps}
                  </small>
                </div>
                {solo && (
                  <ol className="solo-order" aria-label="Race order">
                    {board.order.map((id) => (
                      <li key={id} style={paint(racers[id])} aria-current={id === 0}>
                        <i /><span>{racers[id].name}</span>
                        <b>{board.rows[id].finish !== null ? <Flag size={13} /> : id === 0 ? clock(Math.max(0, board.time - green)) : "CPU"}</b>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="kart-speed">
                  <b>{row.speed}</b> km/h
                </div>
                {row.power && (
                  <div className="kart-power">
                    {row.power} · {row.remaining}s
                  </div>
                )}
                {row.finish !== null ? (
                  <em>
                    {i === board.order[0] ? "Winner" : "Finished"} · {clock(row.finish)}
                  </em>
                ) : row.hit ? (
                  <em>{row.hit}</em>
                ) : board.time >= green && board.time < green + 0.85 ? (
                  <em>GO!</em>
                ) : null}
              </section>
            );
          })}
          {views.length !== 3 && <CircuitMap board={board} racers={racers} />}
          {views.length === 3 && (
            <aside>
              <CircuitMap board={board} racers={racers} />
              <Standings racers={racers} board={board} />
            </aside>
          )}
        </div>
      )}
      {solo && racers[0].keyboard && running && split && !board.finale && <SoloControls input={pads[0]} />}
      {running && !board?.finale && views.some((i) => racers[i].keyboard) && (
        <div className="race-keys">↑ Gas · ↓ Brake · ← → Steer · Space Drift · R Recover</div>
      )}
      {!split && running && board && (
        <div className="race-intro">
          <b>
            <Flag size={16} /> {solo ? "Solo race · " + solo : "ARCADE RACING"}
          </b>
          <h1>{course}</h1>
          {board.laps} {board.laps === 1 ? "lap" : "laps"} &nbsp; · &nbsp; {racers.length} drivers
        </div>
      )}
      {board?.finale && !board.done && running && (
        <div className="race-victory" key={board.finale} style={paint(racers[board.order[0]])}>
          <b>
            {board.finale === "podium"
              ? course
              : board.finale === "winner"
                ? "Race winner"
                : "Victory dance"}
          </b>
          <h1>{board.finale === "podium" ? "Podium" : racers[board.order[0]].name}</h1>
        </div>
      )}
      {board?.left !== null && board?.left !== undefined && !board.finale && (
        <div className="race-time">{board.left}s to finish</div>
      )}
      {!!beat && racingReady && <ResumeCount beat={beat} />}
      {((!racingReady && !board?.finale) || (paused && !beat) || !board || board.done || failed) && (
        <div className="race-cover" data-results={!!board?.done}>
          {onTV() && !failed && !board?.done && !paused && !racingReady ?
            <section className="tv-race-link">
              <TVLinks players={racers} stages={online} game={course}/>
              {error && <p role="alert">{error}</p>}
              <button className="race-back" disabled={busy} onClick={exit}>Back to lobby</button>
            </section> :
          <div className="game-board">
            <small>
              <Flag size={16} /> {course.toUpperCase()}
            </small>
            <h1>
              {failed
                ? "WebGL unavailable"
                : board?.done
                  ? solo && board.order[0] === 0 ? "You win!" : racers[board.order[0]].name + " wins!"
                  : paused
                    ? "Race paused"
                    : !board
                      ? "Preparing track…"
                      : !host
                        ? "Waiting for host"
                        : missing.length
                          ? "Connecting screens"
                          : board.time > 0
                            ? "Controller disconnected"
                            : "Connecting phones"}
            </h1>
            {board?.done ? (
              <>
                <p>
                  {board.laps} {board.laps === 1 ? "lap" : "laps"} · {solo ? solo + " · Standings at your finish" : "Final standings"}
                </p>
                <Standings board={board} racers={racers} solo={solo} />
                {host && (
                  <>
                    {!ready && <p>Reconnect all drivers to race again.</p>}
                    <button
                      disabled={!ready || busy}
                      onClick={() => {
                        if (multi || solo) return rematch();
                        setBoard(undefined);
                        setPaused(false);
                        restart.current();
                      }}
                    >
                      Race again
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                {host && !racingReady && !board?.finale && (
                  <>
                    <p>
                      {missing.length
                        ? "Keep Arcade open on each laptop while the track loads."
                        : online.includes("Server retry")
                          ? "Retrying through the server. Keep each phone awake with Arcade open."
                          : online.includes("Waiting for phone")
                            ? "Keep Arcade open on each phone and check that the controller appears."
                            : "Keep the controllers open. If a phone stays offline, tap Retry on that phone."}
                    </p>
                    <div className="driver-check">
                      <span>Controllers ready</span>
                      <b>{online.filter(stage=>stage==="Connected" || stage==="Via server").length} / {racers.length}</b>
                    </div>
                    <LinkRows players={racers} stages={online}/>
                  </>
                )}
                {host && paused && <button onClick={() => setPaused(false)}>Resume race</button>}
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {host ? (
              <button className="race-back" disabled={busy} onClick={exit}>
                Back to lobby
              </button>
            ) : (
              <p>Keep this screen open. The host controls the race.</p>
            )}
          </div>}
        </div>
      )}
      {showStats && <aside className="race-stats">
        <strong>Performance</strong>
        {stats.map(line => <span key={line}>{line}</span>)}
        <small>Round trip to peer or relay server</small>
      </aside>}
      <nav>
        {!solo && <button aria-label="Performance" aria-pressed={showStats} onClick={()=>setShowStats(!showStats)}><Activity /></button>}
        {host && running && board && (!split || board.finale) && (
          <button className="skip-show" onClick={() => tour.current?.skip()}>
            {board.finale ? "Show results" : "Skip intro"}
          </button>
        )}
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
        {host && !board?.done && (
          <button aria-label={paused ? "Resume" : "Pause"} onClick={() => setPaused(!paused)}>
            {paused ? <Play /> : <Pause />}
          </button>
        )}
      </nav>
    </div>,
    document.body,
  );
}
