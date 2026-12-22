import { useResumeCountdown, ResumeCount } from "../couch/resume";
import { duration } from "./pickups";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { motorAudio } from "./motor";
import { setSoundEnabled, soundEnabled, subscribeToSound } from "../ui-sound";
import {
  Zap,
  Shield,
  Disc3,
  Volume2,
  VolumeX,
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import type { createTour } from "./scene";
import { idle } from "./physics";
import type { Telemetry } from "./drive";
import "./driver.css";

type Tour = ReturnType<typeof createTour>;
const bindings: Record<string, string> = {
  KeyW: "gas",
  ArrowUp: "gas",
  KeyS: "brake",
  ArrowDown: "brake",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  Space: "drift",
};
const buttons = [
  ["left", <ArrowLeft key="left" />],
  ["right", <ArrowRight key="right" />],
  ["drift", "Drift"],
  ["brake", "Brake"],
  ["gas", "Gas"],
] as const;
export function DriverPanel({ tour, exit }: { tour: Tour; exit: () => void }) {
  const [paused, setPaused] = useState(false);
  const beat = useResumeCountdown(paused);
  const [stats, setStats] = useState<Telemetry>({
    stage: 0,
    power: null,
    seconds: 0,
    kmh: 0,
    lap: 1,
    position: 4,
    reverse: false,
    drift: false,
  });

  const pressed = useRef(new Map<string, string>());
  const input = useRef({ ...idle });
  const [sound, setSound] = useState(soundEnabled);
  const audio = useRef<ReturnType<typeof motorAudio> | null>(null);
  const [burst, setBurst] = useState({ word: "", side: 0, id: 0 });
  const pause = useRef(false);
  function press(id: string, action?: string) {
    const keys = pressed.current;
    if (action && !pause.current) keys.set(id, action);
    else keys.delete(id);
    const down = new Set(keys.values());
    Object.assign(input.current, {
      gas: down.has("gas"),
      brake: down.has("brake"),
      steer: Number(down.has("right")) - Number(down.has("left")),
      drift: down.has("drift"),
    });
    if (input.current.gas || input.current.brake) {
      audio.current?.enable(true);
    }
  }
  const toggle = useCallback(
    (value: boolean) => {
      pressed.current.clear();
      Object.assign(input.current, idle);
      if (value) {
        pause.current = true;
        audio.current?.enable(false);
        tour.update("Kart", false);
      }
      setPaused(value);

    },
    [tour],
  );
  useEffect(() => {
    if (paused || beat || !pause.current) return;
    pause.current = false;
    audio.current?.enable(true);
    tour.update("Kart", true);
  }, [paused, beat, tour]);
  useEffect(() => {
    const keys = pressed.current,
      controls = input.current;
    const synth = motorAudio();
    audio.current = synth;
    const unsubscribe = subscribeToSound(() => {
      setSound(soundEnabled());
      synth.enable(!pause.current);
    });
    let stage = 0;
    tour.drive({
      input: controls,
      report: (data) => {
        if (data.stage !== stage) {
          stage = data.stage;
          synth.signal(stage === 6);
        }
        synth.update(data.kmh, data.drift, controls.gas);
        setStats((prev) =>
          prev.stage === data.stage &&
          prev.power === data.power &&
          prev.seconds === data.seconds &&
          prev.kmh === data.kmh &&
          prev.lap === data.lap &&
          prev.position === data.position &&
          prev.drift === data.drift &&
          prev.reverse === data.reverse
            ? prev
            : data,
        );
      },
      impact: (hit) => {
        synth.hit(hit);
        if (hit.strength < 3.3) return;
        const word =
          hit.kind === "kart"
            ? Math.abs(hit.side) > 0.55
              ? "DASH!"
              : "BAM!"
            : hit.kind === "rail"
              ? "SKRR!"
              : "WHAM!";
        setBurst((prev) => ({ word, id: prev.id + 1, side: hit.side < 0 ? -1 : 1 }));
      },
    });
    function key(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (bindings[e.code]) {
        e.preventDefault();
        if (!e.repeat) press(e.code, e.type === "keydown" ? bindings[e.code] : undefined);
      } else if (e.type === "keydown" && !e.repeat) {
        if (e.code === "Escape" || e.code === "KeyP") toggle(!pause.current);
        if (e.code === "KeyR" && !pause.current) tour.recover();
      }
    }
    function blur() {
      toggle(true);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      window.removeEventListener("blur", blur);
      unsubscribe();
      synth.dispose();
      audio.current = null;
      keys.clear();
      Object.assign(controls, idle);
      tour.drive();
    };
  }, [tour, toggle]);
  function release(e: PointerEvent) {
    press(String(e.pointerId));
  }
  return (
    <div className="drive-panel">
      {burst.word && (
        <div key={burst.id} aria-hidden className="collision" data-side={burst.side}>
          <strong>{burst.word}</strong>
        </div>
      )}
      <div className="drive-actions">
        <button aria-label="Exit practice" onClick={exit}>
          <X size={19} />
        </button>
        <button aria-label={paused ? "Resume" : "Pause"} onClick={() => toggle(!paused)}>
          {paused ? <Play size={18} /> : <Pause size={18} />}
        </button>
        <button aria-label="Recover kart" disabled={paused || !!beat || stats.stage < 6} onClick={() => tour.recover()}>
          <RotateCcw size={18} />
        </button>
        <button
          data-sound="manual"
          aria-label={sound ? "Mute sound" : "Enable sound"}
          onClick={() => setSoundEnabled(!sound)}
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </div>
      <div className="race-order">
        P{stats.position} / 4 <span>Lap {stats.lap}</span>
      </div>
      {stats.power && (
        <div className="active-power" data-kind={stats.power}>
          {stats.power === "Boost" ? (
            <Zap fill="currentColor" />
          ) : stats.power === "Shield" ? (
            <Shield fill="currentColor" />
          ) : (
            <Disc3 />
          )}
          <b>{stats.power}</b>
          <span>{stats.seconds.toFixed(1)}s</span>
          <div>
            <i style={{ width: (100 * stats.seconds) / duration[stats.power] + "%" }} />
          </div>
        </div>
      )}
      <div className="speedo">
        <strong>{stats.kmh}</strong> km/h {stats.reverse ? "· R" : stats.drift ? "· Drift" : ""}
        <div>
          <i style={{ width: Math.min(100, stats.kmh / 1.65) + "%" }} />
        </div>
      </div>
      <div className="driver-hints">
        <b>WASD / ↑ ↓ ← →</b> Drive &nbsp; <b>Space</b> Drift &nbsp; <b>R</b> Recover &nbsp; <b>Esc</b> Pause
      </div>
      <div className="pedals" data-sound="manual">
        {buttons.map(([action, label]) => (
          <button
            key={action}
            aria-label={action}
            disabled={paused || !!beat}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              press(String(e.pointerId), action);
            }}
            onPointerUp={release}
            onLostPointerCapture={release}
            onPointerCancel={release}
          >
            {label}
          </button>
        ))}
      </div>
      {beat ? <ResumeCount beat={beat} /> : paused ? (
        <div className="drive-prompt">
          <button onClick={() => toggle(false)}>Resume drive</button>
        </div>
      ) : stats.stage === 0 ? (
        <div className="grid-hint">
          Hold <kbd>W</kbd>
          <b>Gas</b> to launch
        </div>
      ) : (
        stats.stage === 6 && (
          <div className="launch-go" aria-live="polite">
            GO!
          </div>
        )
      )}
    </div>
  );
}
