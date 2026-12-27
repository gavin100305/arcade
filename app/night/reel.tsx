import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useChapter } from "./chapter";
import type { Slug } from "../games/catalogue";
import "./reel.css";

// A short programme, independent of the order and size of the game library.
const highlights = [
  { id: "boxing", title: "Boxing" },
  { id: "dodgeball", title: "Dodgeball" },
  { id: "racing", title: "Car Racing" },
] as const satisfies readonly { id: Slug; title: string }[];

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
      <h2 data-reveal>What’s on <em>tonight?</em></h2>
      <div className="night-tv">
        <div className="tv-shell">
          <div className="night-film">
            {highlights.map((game, i) => <Film key={game.id} id={game.id} active={i === index} />)}
            <span className="tv-id" key={index}><small>CH 0{index+1}</small>{highlights[index].title}</span>
          </div>
          <div className="tv-panel">
            <div className="tv-badge"><i />Arcade</div>
            <div role="group" aria-label="TV channels" className="tv-buttons">
              {highlights.map((game,i) => <button key={game.id} aria-label={game.title} title={game.title}
                aria-pressed={index === i} onClick={() => select(i)}>0{i+1}</button>)}
            </div>
            <div className="tv-tuner">
              <div className="tv-speaker" />
              <button className="tv-dial" aria-label="Tune to the next game" onClick={() => select((index+1)%highlights.length)}>
                <i style={{transform: "rotate(" + (index-1)*65 + "deg)"}} />
              </button>
            </div>
          </div>
        </div>
      </div>
      <Link className="tv-link" href={phone ? "/join" : "/games"}>{phone ? "Join room" : "Explore all games"} <ArrowUpRight /></Link>
    </div>
  </section>;
}
