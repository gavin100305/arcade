"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SoloRoom } from "../lobby/console";
import {
  ArrowLeft,
  Pause,
  Play,
  Rotate3D,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { soundEnabled, setSoundEnabled, subscribeToSound } from "../ui-sound";
import "./boxing.css";
import { levels, type Level } from "./partner";
import { Bout } from "./bout";
import type { Boxer } from "./walkout";
import { filmLength } from "./timing";

export default function Boxing() {
  const [solo, setSolo] = useState(false);
  const [ids, start] = useState<Boxer[]>();
  const [level, choose] = useState<Level>("Pro");
  const [practice, test] = useState(false);
  if (solo) return <SoloRoom game="Boxing" difficulty={level} />;
  return ids ? (
    <Bout
      level={level}
      practice={practice}
      ids={ids}
      exit={() => start(undefined)}
    />
  ) : (
    <Tour
      level={level}
      choose={choose}
      start={(ids, isTest) => {
        if (!isTest) return setSolo(true);
        test(isTest);
        start(ids);
      }}
    />
  );
}
function Tour({
  start,
  level,
  choose,
}: {
  level: Level;
  choose: (level: Level) => void;
  start: (ids: Boxer[], test: boolean) => void;
}) {
  async function enter(test: boolean) {
    start(
      (await import("./walkout")).matchup(
        new URLSearchParams(location.search).get("fighter"),
      ),
      test,
    );
  }
  const canvas = useRef<HTMLCanvasElement>(null),
    scrubber = useRef<HTMLInputElement>(null);
  const [paused, pause] = useState(false),
    [error, fail] = useState(false),
    [name, setName] = useState(""),
    [done, finish] = useState(false),
    [sound, setSound] = useState(false);
  const playback = useRef({
    paused: false,
    seek: null as number | null,
    progress(t: number, id: string) {
      if (scrubber.current) scrubber.current.value = String(t);
      setName(id);
      finish(t >= filmLength);
    },
  });
  function toggle(value: boolean) {
    playback.current.paused = value;
    pause(value);
  }
  useEffect(() => {
    let disposed = false,
      dispose: (() => void) | undefined;
    const sync = () => setSound(soundEnabled());
    sync();
    const off = subscribeToSound(sync);
    import("./view")
      .then(({ mount }) => {
        if (!disposed) dispose = mount(canvas.current!, playback.current);
      })
      .catch(() => fail(true));
    return () => {
      disposed = true;
      off();
      dispose?.();
    };
  }, []);
  return (
    <main className="fight-night">
      <canvas ref={canvas} aria-label="Arcade boxing arena" />
      <nav>
        <Link href="/games">
          <ArrowLeft />
          Library
        </Link>
        <button className="practice-open" onClick={() => enter(true)}>
          Test controls
        </button>
        <button
          aria-label={sound ? "Mute" : "Enable sound"}
          onClick={() => setSoundEnabled(!sound)}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button
          aria-label={paused ? "Resume" : "Pause"}
          onClick={() => toggle(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      </nav>
      {error ? (
        <p>Unable to load the arena. Enable WebGL and reload.</p>
      ) : name ? (
        <section className="walkout-hud">
          <strong>{name === "boxing" ? "Boxer" : name}</strong>
          <input
            ref={scrubber}
            aria-label="Entrance timeline"
            type="range"
            min="0"
            max={filmLength}
            step=".01"
            defaultValue="0"
            onChange={(e) => {
              playback.current.seek = e.target.valueAsNumber;
            }}
          />
          <button
            onClick={() => {
              playback.current.seek = filmLength;
              toggle(false);
            }}
          >
            Skip <SkipForward />
          </button>
        </section>
      ) : (
        <>
          <div className="sparring">
            <div role="group" aria-label="CPU difficulty">
              {levels.map((l) => (
                <button
                  key={l}
                  onClick={() => choose(l)}
                  aria-pressed={level === l}
                >
                  {l}
                </button>
              ))}
            </div>
            <button className="box-now" onClick={() => enter(false)}>
              Fight CPU
            </button>
          </div>
          <span className="orbit-hint">
            <Rotate3D />
            Drag to look around
          </span>
          <button
            className="walkout-start"
            onClick={() => {
              playback.current.seek = 0;
              toggle(false);
            }}
          >
            <Play fill="currentColor" />
            {done ? "Replay" : "Watch"} entrances
          </button>
        </>
      )}
    </main>
  );
}
