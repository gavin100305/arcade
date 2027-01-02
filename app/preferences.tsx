"use client";

import { Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { setSoundEnabled, soundEnabled, subscribeToSound } from "./ui-sound";

export function Preferences({ music = false }: { music?: boolean }) {
  const sound = useSyncExternalStore(subscribeToSound, soundEnabled, () => false);
  const [dark, setDark] = useState(false);
  const transition = useRef<{ effect: ViewTransition; applied: boolean } | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const html = document.documentElement;
    function syncTheme() {
      setDark(html.classList.contains("dark") || (!html.classList.contains("light") && media.matches));
    }
    syncTheme();
    media.addEventListener("change", syncTheme);
    return () => {
      media.removeEventListener("change", syncTheme);
      transition.current?.effect.skipTransition();
      html.classList.remove("switching");
    };
  }, []);

  function applyTheme() {
    const classes = document.documentElement.classList;
    classes.toggle("dark", !dark);
    classes.toggle("light", dark);
    setDark(!dark);
    try {
      localStorage.setItem("arcade.theme", dark ? "light" : "dark");
    } catch {
      // The switch still works when browser storage is disabled.
    }
  }

  function toggleTheme() {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyTheme();
      return;
    }

    // A second tap should immediately reverse a switch in progress.
    if (transition.current) {
      const interrupted = transition.current;
      interrupted.effect.skipTransition();
      transition.current = null;
      const classes = document.documentElement.classList;
      classes.remove("switching");
      if (interrupted.applied) applyTheme();
      return;
    }

    const html = document.documentElement;
    html.classList.add("switching");
    const change = document.startViewTransition(() => {
      if (transition.current?.effect !== change) return;
      transition.current.applied = true;
      flushSync(applyTheme);
    });
    transition.current = { effect: change, applied: false };
    // Skipping before the first frame rejects ready with AbortError.
    void change.ready.then(() => {
      const frames = Array.from({ length: 41 }, (_, step) => {
        const edge = Array.from({ length: 4 }, (_, column) => {
          const progress = Math.max(0, Math.min(1, (step - (3 - column) * 5) / 25));
          const height = 100 * progress * progress * (3 - 2 * progress);
          return `${column * 25}% ${height}%, ${(column + 1) * 25}% ${height}%`;
        });
        return { clipPath: `polygon(0 0, ${edge.join(",")}, 100% 0)` };
      });
      html.animate(frames, { duration: 820, pseudoElement: "::view-transition-new(root)" });
    }, () => change.skipTransition());
    void change.finished.finally(() => {
      if (transition.current?.effect === change) {
        transition.current = null;
        html.classList.remove("switching");
      }
    });
  }

  return <>
    <button type="button" aria-label={music ? "Music and sound effects" : "Sound effects"}
      title={sound ? "Mute" : music ? "Enable music and sound" : "Enable sound"}
      aria-pressed={sound} data-sound="manual" onClick={() => setSoundEnabled(!sound)}>
      {sound ? <Volume2 /> : <VolumeX />}
    </button>
    <button type="button" aria-label="Dark mode" title="Switch theme" aria-pressed={dark} onClick={toggleTheme}>
      {dark ? <Sun /> : <Moon />}
    </button>
  </>;
}
