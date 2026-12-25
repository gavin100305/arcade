"use client";
import { useState, useRef, useEffect, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { Check, RotateCcw } from "lucide-react";
import { centre, clamp, type Aim, type Shootout } from "./kick";
import { flick, type Stroke } from "./gesture";
import "./pad.css";

export function Pad({
  shoot,
  send,
  phone = false,
}: {
  shoot: boolean;
  send: (aim: Aim) => void;
  phone?: boolean;
}) {
  const [target, setAim] = useState<Aim>(centre);
  const [trail, setTrail] = useState<Stroke[]>([]);
  const aim = flick(trail, shoot) ?? target;
  const active = useRef<{ id: number; points: Stroke[] } | null>(null);
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  function commit(a: Aim) {
    if (busy) return;
    setBusy(true);
    send(a);
  }
  useEffect(() => {
    if (phone) return;
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || busy) return;
      const letter = e.key.toLowerCase();
      if (letter === "w" || letter === "s") {
        e.preventDefault();
        setAim((v) => ({ ...v, power: clamp(v.power + (letter === "w" ? 0.08 : -0.08)) }));
      }
      if (shoot && (letter === "a" || letter === "d")) {
        e.preventDefault();
        setAim((v) => ({ ...v, spin: clamp(v.spin + (letter === "d" ? 0.2 : -0.2), -1, 1) }));
      }
      const moves: Record<string, number[]> = {
        ArrowUp: [0, 0.25],
        ArrowDown: [0, -0.25],
        ArrowLeft: [-0.4, 0],
        ArrowRight: [0.4, 0],
      };
      const move = moves[e.key];
      if (move) {
        e.preventDefault();
        setAim((v) => ({ ...v, x: clamp(v.x + move[0], -4.4, 4.4), y: clamp(v.y + move[1], 0, 3.1) }));
      }
      if (e.code === "Space" && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        commit(aim);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function point(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width - 0.085) / 0.83,
      y: ((e.clientY - r.top) / r.height - 0.12) / 0.56,
      t: e.timeStamp,
    };
  }
  function cancel() {
    active.current = null;
    setTrail([]);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const drag = active.current;
    if (!drag || drag.id !== e.pointerId) return;
    const p = point(e);
    drag.points.push(p);
    setTrail([...drag.points]);
  }
  const tx = 50 + (83 * aim.x) / 7.44,
    ty = 68 - (56 * aim.y) / 2.5;
  return (
    <div className="pk-pad">
      <div className="pk-instruction">
        {hint || (shoot ? "Swipe up from the ball to shoot" : "Swipe to dive or hold centre")}
      </div>
      <div
        className="pk-touch"
        onPointerDown={(e) => {
          if (active.current || busy || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setHint("");
          active.current = { id: e.pointerId, points: [point(e)] };
        }}
        onPointerMove={move}
        onPointerCancel={(e) => {
          if (active.current?.id === e.pointerId) cancel();
        }}
        onLostPointerCapture={(e) => {
          if (active.current?.id === e.pointerId) cancel();
        }}
        onPointerUp={(e) => {
          const drag = active.current;
          if (!drag || drag.id !== e.pointerId) return;
          const p = point(e);
          drag.points.push(p);
          const a = flick(drag.points, shoot);
          cancel();
          if (p.y < -0.35 || p.y > 1.65 || p.x < -0.18 || p.x > 1.18) {
            setHint("Cancelled · swipe again");
            return;
          }
          if (a) {
            commit(a);
            return;
          }
          if (p.y <= 1 && p.y >= 0 && p.x >= 0 && p.x <= 1) {
            setAim({ ...target, x: (p.x - 0.5) * 7.44, y: (1 - p.y) * 2.5, spin: 0 });
            setHint("Target set · confirm below");
          } else setHint(shoot ? "Swipe upwards to the net" : "Swipe towards a corner");
        }}
      >
        <div className="pk-grid">
          <span style={{ left: (aim.x / 7.44 + 0.5) * 100 + "%", top: (1 - aim.y / 2.5) * 100 + "%" }} />
        </div>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {!trail.length && (
            <path
              d={`M50 86 Q${(50 + tx) / 2 - aim.spin * 20} ${(86 + ty) / 2} ${tx} ${ty}`}
              stroke="#fff9bc"
              opacity=".72"
              strokeWidth="2.4"
              vectorEffect="non-scaling-stroke"
              fill="none"
              strokeLinecap="round"
              strokeDasharray="1 7"
            />
          )}
          <polyline
            points={trail.map((p) => [8.5 + p.x * 83, 12 + p.y * 56].join(",")).join(" ")}
            fill="none"
            stroke="#fff66b"
            strokeWidth="4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className="pk-puck" aria-hidden="true">
          {shoot ? (
            <svg viewBox="0 0 64 64" fill="#121d35">
              <circle cx="32" cy="32" r="31" fill="#f5fafc" />
              <path d="M32 20 44 29 39 43H25L20 29ZM23 3Q32 0 41 3L32 10ZM3 23 11 25 9 35 1 38ZM61 23 53 25 55 35 63 38ZM11 55 20 52 26 62ZM53 55 44 52 38 62Z" />
              <path
                stroke="#121d35"
                strokeWidth="2.6"
                fill="none"
                d="M32 7V22M8 28 22 30M56 28 43 30M25 42 18 55M39 42 46 55"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 64 64" fill="#ffcf43" stroke="#0e2037" strokeWidth="2.4">
              <path d="M19 51 5 32Q1 21 10 25L18 32V12Q20 4 26 10V7Q30 0 35 7V10Q41 4 44 12V17Q50 9 53 18V35Q53 42 46 51Z" />
              <path d="M26 10V23M35 10V23M44 17V26M21 43Q32 32 45 41" fill="none" />
              <rect x="18" y="49" width="30" height="12" rx="4" fill="#fff" />
            </svg>
          )}
        </div>
      </div>
      <div className="pk-confirm">
        <button
          onClick={() => {
            setAim(centre);
            setHint("");
          }}
          aria-label="Reset target"
        >
          <RotateCcw size={17} />
        </button>
        <button className="pk-go" disabled={busy} onClick={() => commit(aim)}>
          {shoot ? "Shoot" : aim.x === 0 ? "Hold centre" : "Dive"}
        </button>
        <b>
          <span className="pk-meter" aria-hidden="true">
            <i style={{ transform: "scaleX(" + aim.power + ")" }} />
          </span>
          {Math.round(aim.power * 100)}%
          {shoot && Math.abs(aim.spin) > 0.01 ? <small>{aim.spin > 0 ? " ↷" : " ↶"}</small> : null}
        </b>
      </div>
    </div>
  );
}
export function PhonePenalties({
  board,
  index,
  race,
  endpoint,
  bearer,
  refresh,
  close,
  name,
  offline,
}: {
  offline: boolean;
  board?: Shootout;
  index: number;
  race?: string;
  endpoint: string;
  bearer: string;
  refresh: () => void;
  close: () => void;
  name: string;
}) {
  const [attempt, setAttempt] = useState(0),
    [message, setMessage] = useState(""),
    [sent, setSent] = useState(-1);
  const turn = board?.turn ?? attempt,
    shoot = turn % 2 === index,
    locked = board?.locked[index] || sent === turn;
  async function send(aim: Aim) {
    if (!board) {
      setMessage(shoot ? "Shot locked · now try saving" : "Dive locked · now try shooting");
      setAttempt((n) => n + 1);
      return;
    }
    setSent(turn);
    setMessage("");
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: "Bearer " + bearer, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "penalty", turn, race, aim }),
        signal: AbortSignal.timeout(6500),
      });
      if (!res.ok) throw Error();
      if (navigator.vibrate) navigator.vibrate(22);
    } catch {
      setMessage("Check the connection and try again.");
      setSent(-1);
    } finally {
      refresh();
    }
  }
  return createPortal(
    <div className="pk-phone">
      <div className="pk-private">
        <strong>{name}</strong>
        <small>{board ? "KICK " + (turn + 1) : "TUTORIAL"}</small>
        <h1>{locked ? "Locked in" : shoot ? "Shoot" : "Save"}</h1>
        <p>
          {message ||
            (locked
              ? "Watch the stadium screen."
              : shoot
                ? "Bend your swipe for curl. A quicker flick adds power."
                : "Use the same left and right as the big screen. Swipe faster for more reach.")}
        </p>
        {offline && (
          <button aria-live="polite" onClick={refresh}>
            Reconnecting… Tap to retry
          </button>
        )}
        {!board && <button onClick={close}>Back to lobby</button>}
      </div>
      {locked ? (
        <div className="pk-seal">
          <Check size={64} />
          {board?.last ? "Watch the kick" : "Waiting for your rival"}
        </div>
      ) : (
        <Pad key={turn} shoot={shoot} send={send} phone />
      )}
    </div>,
    document.body,
  );
}
