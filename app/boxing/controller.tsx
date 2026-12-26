import { useScreenAwake } from "../use-screen-awake";
import { Vote } from "./rematch";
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
  seat,
  remote,
}: {
  endpoint: string;
  bearer: string;
  race: Race;
  bot: string;
  name: string;
  index: number;
  seat: string;
  remote: boolean;
}) {
  useScreenAwake();
  const [info, update] = useState(() => idleDisplay("Connecting"));
  const ref = useRef<ReturnType<typeof phoneLink> | null>(null);
  const buttons = useRef(encoder());
  useEffect(() => {
    const link = (ref.current = phoneLink(
      endpoint,
      bearer,
      race.id,
      update,
      "boxing",
      remote,
    ));
    return () => {
      ref.current = null;
      link.dispose();
    };
  }, [endpoint, bearer, race.id, remote]);
  useEffect(() => {
    void ref.current?.answer(race.answer);
  }, [race.answer]);
  const move = useCallback((d: Direction) => {
    buttons.current.move(d);
    ref.current?.drive(buttons.current.sample());
  }, []);
  const send = useCallback((a: Action | null, resume = false) => {
    buttons.current.press(a, resume);
    ref.current?.drive(buttons.current.sample(), !!a);
  }, []);
  useEffect(() => {
    if (info.hit) navigator.vibrate?.(35);
  }, [info.hit]);
  const landed = info.power === "Landed";
  useEffect(() => {
    if (landed) navigator.vibrate?.(18);
  }, [landed]);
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
          <small>Round {info.rank || 1}/{race.boxingRounds ?? 3}</small>
          <b role="status" data-landed={landed}>
            {info.phase === "finished"
              ? "Final"
              : info.phase === "paused"
                ? "Break"
                : info.power || info.label}
          </b>
        </div>
      </header>
      {info.phase === "finished" || race.votes ? (
        <div className="pad-finish">
          <strong>{info.power || "Bout complete"}</strong>
          <Vote seat={seat} access={{ endpoint, bearer, race }} />
        </div>
      ) : info.phase === "paused" ? (
        <div className="pad-finish pad-coach" role="status">
          <small>From your corner</small>
          {info.label}
        </div>
      ) : (
        <Pad move={move} send={send} energy={linked ? info.remaining : 100} />
      )}
    </div>,
    document.body,
  );
}
