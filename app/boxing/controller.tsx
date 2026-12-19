import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Race } from "@/lib/pairing/lobby";
import { phoneLink } from "../couch/link";
import { idleDisplay } from "../couch/shared";
import { encoder } from "./wire";
import type { Direction } from "./footwork";
import { Pad } from "./pad";
import type { Action } from "./combat";
import "./boxing.css";

export function BoxingController({
  endpoint,
  bearer,
  race,
  name,
  index,
}: {
  endpoint: string;
  bearer: string;
  race: Race;
  name: string;
  index: number;
}) {
  const [info, update] = useState(() => idleDisplay("Connecting"));
  const ref = useRef<ReturnType<typeof phoneLink> | null>(null);
  const buttons = useRef(encoder());
  useEffect(() => {
    const link = (ref.current = phoneLink(endpoint, bearer, race.id, update));
    return () => {
      ref.current = null;
      link.dispose();
    };
  }, [endpoint, bearer, race.id]);
  useEffect(() => {
    void ref.current?.answer(race.answer);
  }, [race.answer]);
  const move = useCallback((d: Direction) => {
    buttons.current.move(d);
    ref.current?.drive(buttons.current.sample());
  }, []);
  const send = useCallback((a: Action | null) => {
    buttons.current.press(a);
    ref.current?.drive(buttons.current.sample());
  }, []);
  return createPortal(
    <div className="fight-night boxing-controller" data-side={index}>
      <header>
        <b>{name}</b>
        <strong>{info.power || info.label}</strong>
        <span>Round {info.rank || 1}</span>
      </header>
      <div className="pad-stats">
        HP {Math.ceil(info.speed)} · Stamina {Math.ceil(info.remaining)}
      </div>
      <Pad move={move} send={send} />
    </div>,
    document.body,
  );
}
