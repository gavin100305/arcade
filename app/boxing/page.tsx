"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Pause, Play, Rotate3D } from "lucide-react";
import "./boxing.css";

export default function Boxing() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, pause] = useState(false),
    [error, fail] = useState(false);
  const playback = useRef({ paused: false });
  useEffect(() => {
    let disposed = false,
      dispose: (() => void) | undefined;
    import("./view")
      .then(({ mount }) => {
        if (!disposed) dispose = mount(canvas.current!, playback.current);
      })
      .catch(() => fail(true));
    return () => {
      disposed = true;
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
        <button
          aria-label={paused ? "Resume" : "Pause"}
          onClick={() => {
            playback.current.paused = !paused;
            pause(!paused);
          }}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      </nav>
      {error ? (
        <p>Unable to load the arena. Enable WebGL and reload.</p>
      ) : (
        <footer>
          <Rotate3D /> Drag to look around
        </footer>
      )}
    </main>
  );
}
