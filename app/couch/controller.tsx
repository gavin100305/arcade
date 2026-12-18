import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import type { Race } from "@/lib/pairing/lobby";
import { phoneLink } from "./link";
import { paintwork, type Racer } from "../track/round";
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
  const [status, setStatus] = useState("Connecting");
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
  const key = (id: string, content: React.ReactNode) => (
    <button
      type="button"
      aria-label={id}
      data-key={id}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        link.current?.press(e.pointerId, id);
      }}
      onLostPointerCapture={(e) => link.current?.press(e.pointerId)}
      onPointerCancel={(e) => link.current?.press(e.pointerId)}
      onPointerUp={(e) => link.current?.press(e.pointerId)}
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
      <output>{status}</output>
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
