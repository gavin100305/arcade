import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useChapter } from "./chapter";
import { games, isPlayable } from "../games/catalogue";
import "./reel.css";

const highlights = games.filter(g => isPlayable(g.id));
const calls = ["Take the inside line", "Beat the bell", "Pick your corner", "Catch or duck"];

function Film({ id, active }: { id: string; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    function sync() {
      if (!active || !visible || reduced.matches || document.hidden) video.pause();
      else void video.play().catch(() => {});
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(video);
    document.addEventListener("visibilitychange", sync);
    reduced.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [active]);
  return <video aria-hidden ref={ref} playsInline muted loop preload="none" data-on={active}
    src={`/previews/${id}.mp4`} poster={`/previews/${id}.jpg`} />;
}

export function Reel({ phone }: { phone: boolean }) {
  const { ref, index, select } = useChapter(highlights.length);
  return <section id="games" ref={ref} className="night-beat night-reel" aria-label="Game highlights">
    <div className="night-frame">
      <div className="night-film">
        {highlights.map((game, i) => <Film key={game.id} id={game.id} active={i === index} />)}
        <i key={index} data-wipe={highlights[index].id} />
      </div>
      <div className="wrap night-broadcast">
        <div className="night-question">What are we playing tonight?</div>
        <div className="night-call" key={index}>
          <h2>{calls[index]}<em>.</em></h2>
        </div>
        <div className="night-choices">
          <div role="group" aria-label="Select highlight">
            {highlights.map((game, i) => <button key={game.id} aria-pressed={index === i} onClick={() => select(i)}>
              {game.title}
            </button>)}
          </div>
          <Link className="play" href={phone ? "/join" : "/games"}>{phone ? "Join room" : "Explore games"}<ArrowUpRight /></Link>
        </div>
      </div>
    </div>
  </section>;
}
