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
import "./controller.css";

export function BoxingController({
  endpoint,
  bearer,
  race,
  bot,
  name,
  index,
}: {
  endpoint: string;
  bearer: string;
  race: Race;
  bot: string;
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
  useEffect(() => {
    if (info.hit) navigator.vibrate?.(35);
  }, [info.hit]);
  const linked = info.phase !== "link";
  return createPortal(
    <div
      className="fight-night boxing-controller"
      data-side={index}
      data-hit={info.hit}
    >
      <header>
        <div className="pad-corner">
          <span
            style={{
              backgroundImage: "url(/avatars/" + bot + "-focused.webp)",
            }}
          />
          <div>
            <small>{index ? "Blue" : "Red"} corner</small>
            <b>{name}</b>
          </div>
        </div>
        <div className="pad-stats">
          {(
            [
              ["HP", info.speed],
              ["Stamina", info.remaining],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <strong>{label}</strong>
              <span>
                <i style={{ transform: "scaleX(" + value / 100 + ")" }} />
              </span>
              <b>{linked ? Math.ceil(value) : "–"}</b>
            </div>
          ))}
        </div>
        <div className="pad-round">
          <small>Round {info.rank || 1}</small>
          <b role="status">{info.power || info.label}</b>
        </div>
      </header>
      <Pad move={move} send={send} energy={linked ? info.remaining : 100} />
    </div>,
    document.body,
  );
}
