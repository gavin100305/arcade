import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import type { Race } from "@/lib/pairing/lobby";
import { phoneLink } from "./link";
import { controls, type Key } from "./steering";
import { idleDisplay, paintwork, type Racer } from "./shared";
import "./controller.css";

export function Controller({
  race,
  endpoint,
  bearer,
  index,
  racer,
}: {
  race: Race;
  endpoint: string;
  bearer: string;
  index: number;
  racer: Racer;
}) {
  const link = useRef<ReturnType<typeof phoneLink> | null>(null);
  const [status, setStatus] = useState(idleDisplay("Connecting"));
  useEffect(() => {
    const current = (link.current = phoneLink(endpoint, bearer, race.id, setStatus));
    return () => {
      current.dispose();
      link.current = null;
    };
  }, [endpoint, bearer, race.id]);
  useEffect(() => {
    void link.current?.answer(race.answer);
  }, [race.answer]);
  useEffect(() => {
    if (!navigator.wakeLock) return;
    let lock: WakeLockSentinel | undefined,
      closed = false;
    async function stayAwake() {
      if (document.hidden) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (closed) await next.release();
        else lock = next;
      } catch {
        /* Battery saver or an insecure LAN origin may prevent a wake lock. */
      }
    }
    void stayAwake();
    document.addEventListener("visibilitychange", stayAwake);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", stayAwake);
      void lock?.release();
    };
  }, []);
  const held = useRef(new Map<number, Key>());
  function press(pointer: number, key?: Key) {
    if (key) held.current.set(pointer, key);
    else held.current.delete(pointer);
    link.current?.drive(controls(held.current.values(), null, false));
  }
  const key = (id: Key, content: React.ReactNode) => (
    <button
      type="button"
      aria-label={id}
      data-key={id}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        press(e.pointerId, id);
      }}
      onLostPointerCapture={(e) => press(e.pointerId)}
      onPointerCancel={(e) => press(e.pointerId)}
      onPointerUp={(e) => press(e.pointerId)}
    >
      {content}
    </button>
  );
  return createPortal(
    <div
      className="race-pad"
      style={{ "--paint": paintwork[racer.bot] } as React.CSSProperties}
      onContextMenu={(e) => e.preventDefault()}
    >
      <header>
        <b>SCREEN {index + 1}</b>
        <strong>{racer.name}</strong>
        <span>{racer.bot}</span>
        {key(
          "recover",
          <>
            <RotateCcw size={18} /> Recover
          </>,
        )}
      </header>
      <output>{status.label || "P" + status.rank + " · " + status.speed + " km/h " + status.power}</output>
      <div className="race-buttons">
        {key("left", <ChevronLeft />)}
        {key("right", <ChevronRight />)}
        {key("drift", "Drift")}
        {key("brake", "Brake")}
        {key("gas", "Gas")}
      </div>
    </div>,
    document.body,
  );
}
