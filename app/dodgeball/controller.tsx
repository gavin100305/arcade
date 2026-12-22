"use client";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { CircleDot, Move, Shield, Undo2, ArrowRightLeft, Target } from "lucide-react";
import { phoneLink } from "../couch/link";
import { idleDisplay, type Readout } from "../couch/shared";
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
};
export function Controls({ players, index, info, send, close, compact }: Props) {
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
        <strong>
          P{index + 1} · {players[index]?.name ?? "Practice"}
        </strong>
        <span role="status">{info.label}</span>
        {order.map(
          ({ p }, i) =>
            Math.floor(i / 2) !== Math.floor(index / 2) && (
              <button
                key={p.id}
                aria-label={"Target " + p.name}
                aria-pressed={i + 1 === info.speed}
                onPointerDown={e => { if (e.button === 0) targetPlayer(i); }}
                onClick={e => { if (e.detail === 0) targetPlayer(i); }}
              >
                <Target size={16} /> P{i + 1}
              </button>
            ),
        )}
      </header>
      <button
        className="db-stick"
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
            aria-pressed={technique === i}
            onClick={() => {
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
        onPointerDown={shot}
        onPointerMove={shot}
        onPointerUp={shot}
        onLostPointerCapture={shot}
      >
        <CircleDot />
        {cue || "Throw"}
        {info.remaining > 0 && " · " + info.remaining}
      </button>
      <div className="db-defense">
        <button onPointerDown={() => emit({ catch: true })}>
          <Shield />
          {info.power === "Block" || info.power === "Guard" ? "Block" : "Catch"}
        </button>
        <button onPointerDown={() => emit({ defend: true })}>
          <Undo2 />
          Duck / dodge
        </button>
        <button disabled={!close && info.power !== "Block"} onPointerDown={() => emit({ pass: true })}>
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
  const order = lineup(players),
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
  const next = useRef(0);
  useEffect(() => {
    if (rid) return;
    const cue = () => {
      next.current = performance.now() + 1900;
      update(idleDisplay("Watch for the catch"));
    };
    cue();
    const loop = setInterval(cue, 3500);
    const step = setInterval(() => {
      const diff = next.current - performance.now();
      if (diff > 0 && diff < 212) update(idleDisplay("Catch now!"));
      if (diff <= 0 && diff > -38)
        update((prev) => (prev.label === "Catch now!" ? idleDisplay("Too late") : prev));
    }, 30);
    return () => {
      clearInterval(loop);
      clearInterval(step);
    };
  }, [rid]);
  const [send] = useState(() => (u: Input) => {
    if (ref.current) {
      const next = encode(u);
      word.current = next.steer;
      ref.current.drive(next, u.fire || u.catch || u.defend || u.pass);
    } else {
      const lead = next.current - performance.now();
      if (u.catch && lead >= 0 && lead <= 217) next.current = -1;
      update({
        ...idleDisplay(
          u.catch
            ? lead > 217
              ? "Too early"
              : lead < 0
                ? "Too late"
                : "Caught!"
            : u.defend
              ? "Defense"
              : u.pass
                ? "Pass"
                : u.fire
                  ? "Throw"
                  : u.charge
                    ? "Charging"
                    : u.cancel
                      ? "Cancelled"
                      : "Move",
        ),
        speed: u.target + 1,
      });
    }
  });
  return createPortal(
    <Controls
      send={send}
      players={order.map((o) => o.p)}
      index={index}
      info={info}
      close={race ? undefined : close}
    />,
    document.body,
  );
}
