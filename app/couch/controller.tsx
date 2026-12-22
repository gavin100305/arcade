import { Coach, useTraining } from "../training/coach";
import { useScreenAwake } from "../use-screen-awake";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeftRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  RotateCcw,
  Settings2,
  Smartphone,
  Wifi,
  X,
} from "lucide-react";
import type { Race } from "@/lib/pairing/lobby";
import { phoneLink } from "./link";
import { controls, ranges, type Key, type Sensitivity } from "./steering";
import { useTilt } from "./use-tilt";
import { idleDisplay, pad, paintwork, type Racer, type Pad } from "./shared";
import { Instruments } from "./instruments";
import "./controller.css";

type Props = {
  mirror?: boolean;
  race?: Race;
  endpoint: string;
  bearer: string;
  index: number;
  racer: Racer;
  close?: () => void;
};
export function Controller({ mirror, race, endpoint, bearer, index, racer, close }: Props) {
  const local = useRef<ReturnType<typeof phoneLink> | null>(null);
  const link = useRef<ReturnType<typeof phoneLink> | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const held = useRef(new Map<number, Key>());
  const current = useRef<Pad>(pad());
  const steering = useRef<number | null>(null);
  const [settings, setSettings] = useState(false);
  const [automatic, setAutomatic] = useState(() => {
    try {
      return sessionStorage.getItem("arcade.gas") === "auto";
    } catch {
      return false;
    }
  });
  const [feedback, setFeedback] = useState(() => {
    try {
      return navigator.vibrate !== undefined && sessionStorage.getItem("arcade.vibration") !== "off";
    } catch {
      return false;
    }
  });
  const haptics = useRef(feedback);
  const auto = useRef(automatic);
  const blocked = useRef(false);
  const [status, setStatus] = useState(() => idleDisplay("Connecting"));
  const [practice, setPractice] = useState(() => idleDisplay("Try the pedals"));
  const raceId = race?.id;
  const lesson = useTraining("Racing");
  const { record } = lesson;
  const sync = useCallback(() => {
    const next =
      blocked.current || document.hidden
        ? pad()
        : controls(held.current.values(), steering.current, auto.current);
    const prev = current.current;
    if (
      next.tilt === prev.tilt &&
      next.steer === prev.steer &&
      next.gas === prev.gas &&
      next.drift === prev.drift &&
      next.brake === prev.brake &&
      next.recover === prev.recover
    )
      return;
    current.current = next;
    if (!raceId && !blocked.current && !document.hidden) {
      if (next.recover) record("recover");
      else if (next.brake) record("brake");
      else if (Math.abs(next.steer) > 0.22) record(next.drift ? "drift" : next.steer < 0 ? "left" : "right");
    }
    link.current?.drive(next);
    local.current?.drive(next);
    const node = root.current;
    node?.style.setProperty("--turn", String(next.steer));
    if (
      node &&
      (prev.gas !== next.gas ||
        prev.brake !== next.brake ||
        prev.drift !== next.drift ||
        prev.steer !== next.steer)
    ) {
      node.dataset.pedal = next.brake ? "brake" : next.drift ? "drift" : next.gas ? "gas" : "";
      if (steering.current === null)
        node.dataset.direction = next.steer < -0.03 ? "left" : next.steer > 0.03 ? "right" : "";
    }
  }, [raceId, record]);
  const steer = useCallback(
    (value: number | null) => {
      steering.current = value;
      sync();
    },
    [sync],
  );
  const tilt = useTilt(steer);
  const clear = useCallback(() => {
    held.current.clear();
    steering.current = null;
    sync();
  }, [sync]);
  useEffect(() => {
    function blur() {
      blocked.current = true;
      clear();
    }
    function focus() {
      blocked.current = !!root.current?.querySelector(".pad-options");
      sync();
    }
    function visibility() {
      if (document.hidden) blur();
      else focus();
    }
    window.addEventListener("blur", blur);
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("orientationchange", clear);
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("orientationchange", clear);
    };
  }, [sync, clear]);
  useEffect(() => {
    sync();
    if (!raceId) {
      let speed = 0,
        last = performance.now();
      const id = window.setInterval(() => {
        const now = performance.now(),
          dt = Math.min(100, now - last) / 1000;
        last = now;
        const p = current.current;
        speed = p.recover ? 0 : Math.max(0, Math.min(200, speed + dt * (p.brake ? -145 : p.gas ? 68 : -50)));
        const label = p.recover
          ? "Reset"
          : p.brake
            ? "Braking"
            : p.drift
              ? "Drifting"
              : p.gas
                ? "Accelerating"
                : Math.abs(p.steer) > 0.04
                  ? p.steer > 0
                    ? "Turning right"
                    : "Turning left"
                  : "Try the pedals";
        const kmh = Math.round(speed);
        if (
          kmh >= 30 &&
          !blocked.current &&
          !document.hidden &&
          Array.from(held.current.values()).includes("gas") &&
          p.gas &&
          !p.drift
        )
          record("gas");
        setPractice((prev) =>
          prev.speed === kmh && prev.label === label ? prev : { ...idleDisplay(label), speed: kmh },
        );
      }, 50);
      return () => clearInterval(id);
    }
    let connected = false;
    let previous = idleDisplay("");
    const connection = (link.current = phoneLink(
      endpoint,
      bearer,
      raceId,
      (data) => {
        if (data.phase === "link") {
          connected = false;
          clear();
        } else if (!connected) {
          connected = true;
          link.current?.drive(current.current);
        }
        if (haptics.current && data.phase === "drive" && !document.hidden) {
          if (data.hit && !previous.hit) navigator.vibrate?.(40);
          else if (data.power && data.power !== previous.power) navigator.vibrate?.([14, 32, 14]);
        }
        previous = data;
        setStatus(data);
      },
      "race",
      mirror,
    ));
    return () => {
      connection.dispose();
      link.current = null;
    };
  }, [endpoint, bearer, raceId, sync, clear, mirror, record]);
  // Mirror a guest's controls over the LAN. The host connection remains
  // independent and is the sole source of results and phone feedback.
  useEffect(() => {
    if (!mirror || !raceId || !window.RTCPeerConnection) return;
    const connection = (local.current = phoneLink(endpoint, bearer, raceId, () => {}, "local"));
    connection.drive(current.current);
    return () => {
      connection.dispose();
      local.current = null;
    };
  }, [mirror, raceId, endpoint, bearer]);
  useEffect(() => {
    void local.current?.answer(race?.localAnswer);
  }, [race?.localAnswer]);
  useEffect(() => {
    void link.current?.answer(race?.answer);
  }, [race?.answer]);
  useScreenAwake();
  function configure(open: boolean) {
    blocked.current = open;
    clear();
    setSettings(open);
  }
  function press(pointer: number, key?: Key) {
    if (key && held.current.get(pointer) !== key && haptics.current) navigator.vibrate?.(8);
    if (key) held.current.set(pointer, key);
    else held.current.delete(pointer);
    sync();
  }
  function key(id: Key, content: ReactNode) {
    return (
      <button
        key={id}
        type="button"
        aria-label={id}
        data-key={id}
        data-train={(!race && lesson.skill === id) || undefined}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          press(e.pointerId, id);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const over = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-key]")
            ?.dataset.key as Key | undefined;
          if (over && over !== "recover" && id !== "recover") press(e.pointerId, over);
        }}
        onPointerUp={(e) => press(e.pointerId)}
        onPointerCancel={(e) => press(e.pointerId)}
        onLostPointerCapture={(e) => press(e.pointerId)}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") press(-1, id);
        }}
        onKeyUp={() => press(-1)}
      >
        {content}
      </button>
    );
  }
  return createPortal(
    <div
      ref={root}
      className="race-pad"
      data-sound="manual"
      data-mode={tilt.phase}
      data-power={race && status.phase === "drive" ? status.power : undefined}
      style={{ "--paint": paintwork[racer.bot] } as CSSProperties}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="pad-shell">
        <header inert={settings}>
          {!race ? (
            <Coach
              close={close}
              lesson={lesson}
              bot={racer.bot}
              hint={lesson.skill === "gas" && automatic ? "Hold Auto to try the gas pedal" : undefined}
            />
          ) : (
            <div className="driver-tag">
              <i style={{ backgroundImage: "url(/avatars/" + racer.bot + "-focused.webp)" }} />
              <div>
                <strong>{racer.name}</strong>
                <span>
                  Screen {index + 1} · {racer.bot}
                </span>
              </div>
            </div>
          )}
          <div className="steering-select">
            <button
              aria-pressed={tilt.phase === "arrows"}
              onClick={() => {
                clear();
                tilt.arrows();
              }}
            >
              <ArrowLeftRight /> Arrows
            </button>
            <button
              aria-pressed={tilt.phase !== "arrows"}
              onClick={() => {
                clear();
                void tilt.start();
              }}
            >
              <Smartphone /> Tilt
            </button>
          </div>
          <div className="pad-tools">
            {race ? (
              status.phase === "link" ? (
                <button
                  className="done-test signal"
                  aria-label="Retry connection"
                  onClick={() => link.current?.retry()}
                >
                  Retry
                </button>
              ) : (
                <span className="signal" data-live="true" aria-label="Connected" role="img">
                  <Wifi />
                </span>
              )
            ) : null}
            <button aria-label="Controller settings" onClick={() => configure(true)}>
              <Settings2 />
            </button>
            {key("recover", <RotateCcw />)}
            {!race && (
              <button className="done-test" onClick={close}>
                <Check /> Done
              </button>
            )}
          </div>
        </header>
        <div className="pad-deck" inert={settings}>
          <div className="steering-side">
            {tilt.phase === "arrows" ? (
              <>
                {key("left", <ChevronLeft />)}
                {key("right", <ChevronRight />)}
              </>
            ) : (
              <div
                className="tilt-compass"
                data-train={(!race && (lesson.skill === "left" || lesson.skill === "right")) || undefined}
              >
                <div className="tilt-wheel">
                  <i />
                  <Smartphone />
                </div>
                <button onClick={() => void tilt.start()}>
                  <Crosshair /> Recenter
                </button>
              </div>
            )}
          </div>
          <Instruments data={race ? status : practice} practice={!race} />
          <div className="pedal-side">
            {key(
              "drift",
              <>
                <i />
                Drift
              </>,
            )}
            {key(
              "brake",
              <>
                <i />
                Brake
              </>,
            )}
            {key(
              "gas",
              <>
                <i />
                {automatic ? "Auto" : "Gas"}
              </>,
            )}
          </div>
        </div>
        {tilt.notice && (
          <div className="pad-notice" role="status">
            {tilt.notice}
          </div>
        )}
        {settings && (
          <div className="pad-options" role="dialog" aria-label="Controller settings">
            <section>
              <h2>
                Driving controls
                <button aria-label="Close settings" onClick={() => configure(false)}>
                  <X />
                </button>
              </h2>
              <label>Tilt sensitivity</label>
              <div>
                {Object.keys(ranges).map((v) => (
                  <button
                    key={v}
                    aria-pressed={tilt.response === v}
                    onClick={() => tilt.adjust(v as Sensitivity)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <button
                className="auto-gas"
                role="switch"
                aria-checked={automatic}
                onClick={() => {
                  auto.current = !automatic;
                  setAutomatic(!automatic);
                  try {
                    sessionStorage.setItem("arcade.gas", automatic ? "manual" : "auto");
                  } catch {}
                }}
              >
                Auto acceleration <b>{automatic ? "On" : "Off"}</b>
              </button>
              {typeof navigator.vibrate === "function" && (
                <button
                  className="auto-gas"
                  role="switch"
                  aria-checked={feedback}
                  onClick={() => {
                    haptics.current = !feedback;
                    setFeedback(!feedback);
                    navigator.vibrate(feedback ? 0 : 14);
                    try {
                      sessionStorage.setItem("arcade.vibration", feedback ? "off" : "on");
                    } catch {}
                  }}
                >
                  Vibration <b>{feedback ? "On" : "Off"}</b>
                </button>
              )}
              <p>
                Brake overrides gas. Hold Drift while steering to slide. Tap the reset arrow to recover your
                kart.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
