"use client";
import { Coach, useTraining, type Training } from "../training/coach";
import { catchCue } from "../training/lessons";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { CircleDot, Move, Shield, Undo2, ArrowRightLeft, Target } from "lucide-react";
import { phoneLink } from "../couch/link";
import { idleDisplay, type Readout } from "../couch/shared";
import { previewCourt } from "@/lib/pairing/dodgeball";
import type { Race, Seat } from "@/lib/pairing/lobby";
import { encoder, lineup } from "./wire";
import { input, clamp, type Input } from "./rally";
import { useScreenAwake } from "../use-screen-awake";
import "./controller.css";

export const styles = ["Overhand", "Sidearm", "Jump", "Curve"];
type Props = {
  players: Seat[];
  index: number;
  info: Readout;
  send: (u: Input) => void;
  close?: () => void;
  compact?: boolean;
  lesson?: Training;
};
export function Controls({ players, index, info, send, close, compact, lesson }: Props) {
  const [technique, pick] = useState(0);
  const state = useRef(input()),
    stick = useRef(-1),
    aim = useRef(-1);
  const pad = useRef<HTMLDivElement>(null);
  const [cue, show] = useState("");
  const order = players.map((p) => ({ p }));
  function emit(patch: Partial<Input> = {}) {
    send({ ...state.current, ...patch });
  }
  function targetPlayer(i: number) {
    lesson?.record("target");
    state.current.target = i;
    emit();
  }
  function coords(e: PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    return !compact && innerHeight > innerWidth ? [dy, -dx] : [dx, dy];
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    if (e.type === "pointerdown") {
      stick.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (e.pointerId !== stick.current) return;
    const [x, z] = coords(e),
      r = Math.max(26, e.currentTarget.offsetWidth * 0.34, Math.hypot(x, z));
    const u = state.current;
    u.x = x / r;
    u.z = z / r;
    if (e.type === "lostpointercapture") {
      u.x = u.z = 0;
      stick.current = -1;
    }
    if (Math.hypot(u.x, u.z) > 0.25) lesson?.record("move");
    e.currentTarget.style.setProperty("--sx", u.x * 34 + "%");
    e.currentTarget.style.setProperty("--sz", u.z * 34 + "%");
    emit();
  }
  function shot(e: PointerEvent<HTMLButtonElement>) {
    const u = state.current;
    if (e.type === "pointerdown") {
      aim.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      u.charge = true;
    }
    if (e.pointerId !== aim.current) return;
    const [x, z] = coords(e),
      cancel = x < -e.currentTarget.offsetWidth * 0.65;
    u.aim = clamp(z / (e.currentTarget.offsetHeight * 0.65), -1, 1);
    if (e.type === "pointerup" || e.type === "lostpointercapture") {
      aim.current = -1;
      u.charge = false;
      emit(cancel || e.type !== "pointerup" ? { cancel: true } : { fire: true });
      u.aim = 0;
      show("");
      return;
    }
    show(cancel ? "Cancel" : Math.abs(u.aim) > 0.19 ? (u.aim > 0 ? "Lead ↓" : "Lead ↑") : "Release");
    emit();
  }
  useEffect(() => {
    const reset = () => {
      state.current = input();
      stick.current = aim.current = -1;
      show("");
      pick(0);
      send({ ...input(), cancel: true });
    };
    window.addEventListener("blur", reset);
    return () => window.removeEventListener("blur", reset);
  }, [send]);
  return (
    <div className="db-pad" data-small={compact || undefined} data-red={index > 1} ref={pad}>
      {!compact && info.phase === "finished" && (
        <div className="db-phone-result">
          <b>{info.label}</b>
          <span>Results on the big screen</span>
        </div>
      )}
      <header>
        {close && <button onClick={close}>Done</button>}
        {lesson ? (
          <Coach
            close={close}
            lesson={lesson}
            bot={players[index]?.bot ?? "dash"}
            hint={lesson.skill === "catch" || lesson.step < 0 ? info.label : cue || undefined}
          />
        ) : (
          <>
            <strong>
              P{index + 1} · {players[index]?.name ?? "Practice"}
            </strong>
            <span role="status">{info.label}</span>
          </>
        )}
        {order.map(
          ({ p }, i) =>
            Math.floor(i / 2) !== Math.floor(index / 2) && (
              <button
                key={p.id}
                data-train={lesson?.skill === "target" || undefined}
                aria-label={"Target " + p.name}
                aria-pressed={i + 1 === info.speed}
                onPointerDown={(e) => {
                  if (e.button === 0) targetPlayer(i);
                }}
                onClick={(e) => {
                  if (e.detail === 0) targetPlayer(i);
                }}
              >
                <Target size={16} /> P{i + 1}
              </button>
            ),
        )}
      </header>
      <button
        className="db-stick"
        data-train={lesson?.skill === "move" || undefined}
        aria-label="Move"
        onPointerDown={move}
        onPointerMove={move}
        onLostPointerCapture={move}
      >
        <i>
          <Move />
        </i>
      </button>
      <div className="db-tech">
        {styles.map((style, i) => (
          <button
            key={style}
            data-train={(lesson?.skill === "style" && i === 3) || undefined}
            aria-pressed={technique === i}
            onClick={() => {
              if (i === 3) lesson?.record("style");
              state.current.style = i;
              pick(i);
              emit();
            }}
          >
            {style}
          </button>
        ))}
      </div>
      <button
        className="db-fire"
        data-train={lesson?.skill === "throw" || undefined}
        onPointerDown={shot}
        onPointerMove={shot}
        onPointerUp={shot}
        onLostPointerCapture={shot}
      >
        <CircleDot />
        {cue || "Throw"}
        {info.remaining > 0 && " · " + info.remaining}
      </button>
      {lesson?.skill === "catch" && (
        <div className="catch-lane" aria-hidden>
          <i />
        </div>
      )}
      <div className="db-defense">
        <button
          data-train={
            lesson?.skill === "block" ||
            (lesson?.skill === "catch" && info.label === "Catch now!") ||
            undefined
          }
          onPointerDown={() => emit({ catch: true })}
        >
          <Shield />
          {info.power === "Block" || info.power === "Guard" ? "Block" : "Catch"}
        </button>
        <button
          data-train={lesson?.skill === "dodge" || undefined}
          onPointerDown={() => emit({ defend: true })}
        >
          <Undo2 />
          Duck / dodge
        </button>
        <button
          data-train={lesson?.skill === "pass" || undefined}
          disabled={!close && info.power !== "Block"}
          onPointerDown={() => emit({ pass: true })}
        >
          <ArrowRightLeft />
          Pass
        </button>
      </div>
    </div>
  );
}
export function PhoneCourt({
  endpoint,
  bearer,
  race,
  players,
  id,
  close,
}: {
  endpoint: string;
  bearer: string;
  race?: Race;
  players: Seat[];
  id: string;
  close: () => void;
}) {
  useScreenAwake();
  const [info, update] = useState(() => idleDisplay(race ? "Connecting" : "Try the controls"));
  const ref = useRef<ReturnType<typeof phoneLink> | null>(null);
  const [encode] = useState(() => {
    let previous = 0;
    try {
      const cursor = JSON.parse(sessionStorage.getItem("arcade.db.cursor") ?? "null");
      if (cursor?.id === race?.id && cursor?.word >= 0.5 && cursor.word < 1) previous = cursor.word;
    } catch {}
    return encoder(previous);
  });
  const word = useRef(0);
  useEffect(() => {
    function remember() {
      if (race?.id)
        try {
          sessionStorage.setItem("arcade.db.cursor", JSON.stringify({ id: race.id, word: word.current }));
        } catch {}
    }
    window.addEventListener("pagehide", remember);
    return () => window.removeEventListener("pagehide", remember);
  }, [race?.id]);
  const order = lineup(race ? players : previewCourt(players)),
    index = order.findIndex((a) => a.p.id === id),
    remote = (order[index]?.p.screen ?? 1) > 1;
  const rid = race?.id;
  useEffect(() => {
    if (!rid) return;
    const link = (ref.current = phoneLink(endpoint, bearer, rid, update, "boxing", remote));
    const neutral = encode(input());
    word.current = neutral.steer;
    link.drive(neutral);
    return () => {
      link.dispose();
      ref.current = null;
    };
  }, [endpoint, bearer, rid, remote, encode]);
  useEffect(() => {
    void ref.current?.answer(race?.answer);
  }, [race?.answer]);
  const [send] = useState(() => (u: Input) => {
    if (ref.current) {
      const next = encode(u);
      word.current = next.steer;
      ref.current.drive(next, u.fire || u.catch || u.defend || u.pass);
    }
  });
  if (!race)
    return createPortal(
      <CourtTraining players={order.map((o) => o.p)} index={index} close={close} />,
      document.body,
    );
  return createPortal(
    <Controls send={send} players={order.map((o) => o.p)} index={index} info={info} />,
    document.body,
  );
}

function CourtTraining({ players, index, close }: Pick<Props, "players" | "index" | "close">) {
  const lesson = useTraining("Dodgeball");
  const { skill, record, step } = lesson;
  const [info, update] = useState(() => idleDisplay("Try the controls"));
  const deadline = useRef(0);
  const free = step < 0;
  const catching = skill === "catch" || free;
  useEffect(() => {
    if (!catching) return;
    let signal: number, missed: number;
    function serve() {
      deadline.current = performance.now() + 1800;
      update((prev) => ({
        ...prev,
        label:
          free || matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "Wait for Catch now!"
            : "Catch when the ball hits gold",
      }));
      signal = window.setTimeout(() => {
        if (deadline.current) update((prev) => ({ ...prev, label: "Catch now!" }));
      }, 1584);
      missed = window.setTimeout(() => {
        if (deadline.current) update((prev) => ({ ...prev, label: "Missed · try again" }));
        deadline.current = 0;
      }, 1801);
    }
    serve();
    const loop = setInterval(serve, 2800);
    return () => {
      clearInterval(loop);
      clearTimeout(signal);
      clearTimeout(missed);
      deadline.current = 0;
    };
  }, [catching, free]);
  const blocking = skill === "block" || skill === "pass";
  function send(u: Input) {
    let label = "Move";
    if (u.catch && blocking) {
      record("block");
      label = "Blocked!";
    } else if (u.catch) {
      label = catchCue(deadline.current - performance.now());
      if (deadline.current) deadline.current = 0;
      if (label === "Caught!") {
        record("catch");
      }
    } else if (u.fire) {
      record("throw");
      label = "Thrown!";
    } else if (u.pass) {
      record("pass");
      label = "Passed!";
    } else if (u.defend) {
      record("dodge");
      label = "Dodged!";
    } else if (u.charge) label = "Charging";
    else if (u.cancel) label = "Cancelled";
    update((prev) => ({
      ...prev,
      label: skill === "catch" && !u.catch ? prev.label : label,
      speed: u.target + 1,
    }));
  }
  // Fill empty positions locally so the first player in the lobby can aim.
  const roster = Array.from(
    { length: 4 },
    (_, i) => players[i] ?? { id: "practice-" + i, name: "P" + (i + 1), color: "" },
  );
  return (
    <Controls
      players={roster}
      index={index}
      send={send}
      info={{ ...info, power: blocking ? "Block" : "" }}
      lesson={lesson}
      close={close}
    />
  );
}
