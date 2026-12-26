import { useEffect, useRef } from "react";
import { preload } from "react-dom";
import type { Game } from "./catalogue";
import "./scene.css";

type Props = { game: Game; player?: string; covered?: boolean; priority?: boolean };

// A library of independent WebGL contexts would keep every stadium in memory.
// Instead these short, silent shots were rendered from the game's own 3D rigs.
export function Scene({ game, player, covered, priority }: Props) {
  const film = useRef<HTMLVideoElement>(null);
  const clip = game.id === "bowling" && player && player !== "pinny" ? "bowling-" + player : game.id;
  const url = "/previews/" + clip;

  // Let the first row paint before any of the heavier clips start.
  if (priority) preload(url + ".jpg", { as: "image", fetchPriority: "high" });

  useEffect(() => {
    if (covered) return;
    const video = film.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let visible = false;
    function sync() {
      if (motion.matches || saver?.saveData || !visible || document.hidden) {
        video.pause();
        return;
      }
      if (!video.hasAttribute("src")) video.src = url + ".mp4";
      // A blocked autoplay leaves the poster visible. Never gate game entry on playback.
      void video.play().catch(() => {});
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.15;
      sync();
    }, { threshold: 0.15 });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      video.pause();
    };
  }, [covered, url]);

  return (
    <video key={url} ref={film} className="game-scene" aria-hidden="true"
      poster={url + ".jpg"} preload="none" muted loop playsInline disablePictureInPicture />
  );
}
