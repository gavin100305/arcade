"use client";

import { flushSync } from "react-dom";
import { Playfield } from "./playfield";
import { followPage } from "./mascot";
import { KartPreview } from "./cockpit";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Gamepad2, Moon, Play, Sun, Volume2, VolumeX } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { RoadDemo } from "./road-demo";
import { useRouter } from "next/navigation";
import { loadGuest } from "./profile/guest";
import { Profile } from "./profile/profile";
import "./landing.css";

const games = [
  { id: "racing", title: "Car Racing", players: "2–4", copy: "Take the wheel in split-screen races. Steer from your phone and chase your friends through the final turn." },
  { id: "boxing", athlete: "king", title: "Boxing", players: "2", copy: "Read the windup, slip past a punch and land your counter. Two players, one ring, best of three." },
  { id: "football", athlete: "volley", title: "Penalty Shootout", players: "2", copy: "Pick a corner on your phone while the keeper chooses where to dive. Both choices stay secret until the kick." },
  { id: "bowling", athlete: "pinny", title: "Bowling", players: "2–4", copy: "Swipe to roll, curve your shot and watch the pins scatter. Everyone gets a lane on the same screen." },
  { id: "dodgeball", athlete: "ember", title: "Dodgeball", players: "4", copy: "Pair up for two against two. Duck a throw or catch the ball to bring your teammate back onto the court." },
];

const steps = [
  ["Open a room", "One player opens Arcade on a laptop. Everyone gathers around that screen."],
  ["Scan to join", "Each friend scans the room code with their phone camera and picks a robot in the browser."],
  ["Pick a game", "The laptop shows the action. Every phone gets controls for the game you picked."],
];

function Wordmark() {
  return <a className="wordmark" href="#home" aria-label="Arcade home"><span className="bot-mark dock" aria-hidden="true"><i /></span>Arcade</a>;
}

function Footer() {
  return (
    <footer>
      <div className="miniatures wrap" aria-hidden="true">
        {["tank", "orbit", "dash"].map(id => (
          <span key={id}><Athlete id={id} /></span>
        ))}
      </div>
      <div className="footer-content wrap">
        <div>
          <Wordmark />
          <p>Built by Gavin Soares</p>
        </div>
        <div className="footer-links">
          <nav aria-label="Footer">
            <a href="#games">Games</a>
            <a href="#how">How to play</a>
            <a href="https://github.com/gavin100305" target="_blank" rel="noopener noreferrer">
              GitHub <ArrowUpRight aria-hidden />
            </a>
          </nav>
          <p>Phone controls inspired by{" "}
            <a href="https://codex-24-tt.vercel.app/" target="_blank" rel="noopener noreferrer">
              SPIN Tennis <ArrowUpRight aria-hidden />
            </a>
          </p>
        </div>
        <a className="return-home" href="#home" aria-label="Back to top" title="Back to top">
          <ArrowUp aria-hidden />
        </a>
      </div>
    </footer>
  );
}

function Athlete({ id, preload = false }: { id: string; preload?: boolean }) {
  return <Image unoptimized fill src={`/players/${id}.webp`} alt="" draggable={false} preload={preload} />;
}

function StoryStage() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="lobby"><span className="bot-mark dock"><i /></span>Room 07</div>
      <b className="versus">VS</b>
      <div className="crew">
        {[["boxing", "rumble"], ["wave", "wave"], ["football", "flare"]].map(([role, id]) => (
          <div className={`actor ${role}`} key={role}><div><Athlete id={id} preload /></div></div>
        ))}
      </div>
      <div className="race">
        <KartPreview story />
        <span className="bot-mark dock race-dock"><i /></span>
      </div>
      {[1, 2].map(player => (
        <div className={`controller player-${player}`} key={player}>
          <span className={player === 1 ? "bot-mark dock" : "bot-mark"}><i /></span><b>Player {player}</b>
        </div>
      ))}
    </div>
  );
}

function HowToPlay() {
  const [lane, setLane] = useState(1);
  return (
    <section className="how wrap" id="how">
      <div className="instructions">
        <h2><span className="bot-mark dock how-dock" aria-hidden="true"><i /></span>How to play</h2>
        <ol>
          {steps.map(([title, copy], i) => (
            <li key={title}>
              <span>{i + 1}</span>
              <div><h3>{title}</h3><p>{copy}</p></div>
            </li>
          ))}
        </ol>
      </div>
      <div className="practice">
        <KartPreview lane={lane} />
        <div className="practice-controls">
          <button aria-label="Practice steering left" disabled={lane === 0} onClick={() => setLane(lane - 1)}><ArrowLeft /></button>
          <span aria-live="polite">{["Left lane", "Try steering", "Right lane"][lane]}</span>
          <button aria-label="Practice steering right" disabled={lane === 2} onClick={() => setLane(lane + 1)}><ArrowRight /></button>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [sound, setSound] = useState(false);
  const [dark, setDark] = useState(false);
  const [demo, setDemo] = useState(false);
  const transition = useRef<{ effect: ViewTransition; applied: boolean } | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const swipe = useRef<number | null>(null);
  const carousel = useRef<ScrollTrigger | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const game = games[index];

  useEffect(() => {
    if (new URLSearchParams(location.search).get("play") === "1" && loadGuest()?.confirmed) {
      const frame = requestAnimationFrame(() => {
        setDemo(true);
        window.history.replaceState(null, "", "/");
      });
      return () => cancelAnimationFrame(frame);
    }
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function syncTheme() {
      const classes = document.documentElement.classList;
      setDark(classes.contains("dark") || (!classes.contains("light") && media.matches));
    }
    syncTheme();
    media.addEventListener("change", syncTheme);
    return () => {
      transition.current?.effect.skipTransition();
      media.removeEventListener("change", syncTheme);
      void audio.current?.close();
      audio.current = null;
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
    if (sound) chime();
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

  function chime() {
    if (!window.AudioContext) return;
    const context = audio.current ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    [392, 523, 784].forEach((frequency, i) => {
      const note = context.createOscillator();
      const gain = context.createGain();
      const time = context.currentTime + i * 0.055;
      note.type = "triangle";
      note.frequency.value = frequency;
      gain.gain.setValueAtTime(0.075, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
      note.connect(gain).connect(context.destination);
      note.start(time);
      note.stop(time + 0.14);
    });
  }

  function pick(next: number) {
    const selected = (next + games.length) % games.length;
    const cycle = carousel.current;
    if (cycle) {
      const top = cycle.start + (cycle.end - cycle.start) * selected / (games.length - 1);
      window.scrollTo({ top, behavior: "instant" });
    }
    setIndex(selected);
    if (sound) chime();
  }

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const motion = gsap.matchMedia();
    motion.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(".headline", { y: 42, opacity: 0, duration: .65 })
        .from(".actor", { scale: .5, y: 80, opacity: 0, stagger: .09, duration: .72, ease: "back.out(1.6)" }, .12)
        .from(".intro, .hero-actions", { opacity: 0, y: 18, stagger: .08, duration: .45 }, .48);

      gsap.from(".instructions li", { y: 22, opacity: 0, stagger: .12, scrollTrigger: {
        trigger: ".how", start: "top 88%",
      } });
      return followPage(root.current!);
    }, root);

    motion.add("(min-height: 540px) and (prefers-reduced-motion: no-preference)", () => {
      const story = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: {
        trigger: ".story", start: "top top", end: "bottom bottom", scrub: true,
      } });
      story.to(".opening", { yPercent: -60, opacity: 0, duration: .46 }, 0)
        .to(".actor.wave", { yPercent: 12, scale: .82, duration: .7 }, 0)
        .to(".actor.boxing", { xPercent: -4, rotation: 15, duration: .72 }, 0)
        .to(".actor.football", { xPercent: 4, rotation: -18, duration: .72 }, 0)
        .fromTo(".lobby", { opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .55 }, .32)
        .to(".lobby, .actor.wave", { scale: .2, opacity: 0, duration: .45 }, 1.06)
        .to(".versus", { opacity: 1, scale: 1, duration: .44 }, 1.47)
        .to(".versus, .controller", { opacity: 0, scale: .5, duration: .35 }, 2.15)
        .to(".chapter-one", { opacity: 1, y: 0, duration: .45 }, .34)
        .to(".chapter-one", { opacity: 0, y: -24, duration: .35 }, 1.12)
        .to(".chapter-two", { opacity: 1, y: 0, duration: .38 }, 1.42)
        .fromTo(".player-1", { xPercent: -160, rotation: -42 }, { xPercent: 0, rotation: -10, opacity: 1, duration: .72 }, 1.1)
        .fromTo(".player-2", { xPercent: 160, rotation: 42 }, { xPercent: 0, rotation: 10, opacity: 1, duration: .72 }, 1.2)
        .to(".chapter-two", { opacity: 0, y: -24, duration: .32 }, 2.18)
        .to(".crew", { scale: .25, opacity: 0, duration: .45 }, 2.1)
        .to(".race", { opacity: 1, scale: 1, duration: .42 }, 2.36)
        .to(".chapter-three", { opacity: 1, y: 0, duration: .38 }, 2.48)
        .to(".race", { scale: 1.08, duration: .74 }, 2.68);
      story.to(".first-line", { opacity: 0, duration: .24 }, .09)
        .to(".room-line", { opacity: 1, duration: .3 }, .34)
        .to(".room-line", { opacity: 0, duration: .28 }, 1.12)
        .to(".join-line", { opacity: 1, duration: .32 }, 1.42)
        .to(".join-line", { opacity: 0, duration: .28 }, 2.18)
        .to(".play-line", { opacity: 1, duration: .32 }, 2.48);
    }, root);

    motion.add("(min-width: 761px) and (min-height: 660px) and (prefers-reduced-motion: no-preference)", () => {
      carousel.current = ScrollTrigger.create({
        trigger: ".games", start: "top top", end: "bottom bottom",
        onUpdate: ({ progress }) => setIndex(Math.round(progress * (games.length - 1))),
      });
      return () => { carousel.current = null; };
    }, root);
    return () => motion.revert();
  }, []);

  function startPlaying() {
    if (loadGuest()?.confirmed) playDemo();
    else router.push("/profile?play=1");
  }

  function playDemo() {
    if (sound) chime();
    setDemo(true);
  }

  return (
    <div className="landing" ref={root} id="home">
      <Playfield />
      <div className="guide" aria-hidden="true">
        <span className="bot-mark"><i /></span>
        <span className="fins" /><span className="antenna" />
      </div>
      <main>
        <section className="story" aria-label="Arcade introduction">
          <div className="hero">
            <header className="navigation wrap">
              <Wordmark />
              <nav aria-label="Main"><a href="#games">Games</a><a href="#how">How to play</a></nav>
              <div className="tools">
                <button aria-label="Sound effects" title={sound ? "Mute" : "Enable sound"} aria-pressed={sound} onClick={() => {
                  if (!sound) chime();
                  setSound(!sound);
                }}>{sound ? <Volume2 /> : <VolumeX />}</button>
                <button aria-label="Dark mode" title="Switch theme" aria-pressed={dark} onClick={toggleTheme}>{dark ? <Sun /> : <Moon />}</button>
                <Profile tick={() => { if (sound) chime(); }} />
              </div>
            </header>
            <div className="story-title">
              <div className="opening"><h1 className="headline">Game night<span>.</span></h1></div>
              <p className="chapter chapter-one">Open a room.</p>
              <p className="chapter chapter-two">Friends join.</p>
              <p className="chapter chapter-three">Race your friends!</p>
            </div>
            <StoryStage />
            <div className="story-foot">
              <div className="intro">
                <p className="first-line">Your laptop is the console. Your phones are the controllers.</p>
                <p className="room-line">Start Arcade on one laptop and gather around.</p>
                <p className="join-line">Scan the room code to join. No app to install.</p>
                <p className="play-line">Steer from your phone. Watch the race on the laptop.</p>
              </div>
              <div className="hero-actions">
                <button className="play" onClick={startPlaying}><Gamepad2 aria-hidden />Let’s play</button>
                <a href="#games">See the games <ArrowDown aria-hidden /></a>
              </div>
            </div>

          </div>
        </section>
        <section className="games" id="games" aria-label="Upcoming games">
          <div className="showcase">
            <div className="arena-number" aria-hidden="true" key={game.id}>0{index+1}</div>
            <div className="deck" role="group" aria-label="Choose a game"
              onTouchStart={event => { swipe.current = event.touches[0].clientX; }}
              onTouchCancel={() => { swipe.current = null; }}
              onTouchEnd={event => {
                if (swipe.current === null) return;
                const distance = swipe.current - event.changedTouches[0].clientX;
                if (Math.abs(distance) > 42) pick(index + Math.sign(distance));
                swipe.current = null;
              }}>
              {games.map((item, i) => {
                const slot = (i - index + games.length + 2) % games.length - 2;
                return (
                  <button className={`cover ${item.id}`} key={item.id} data-slot={slot}
                    aria-label={item.title} aria-pressed={i === index} onClick={() => pick(i)}>
                    {item.athlete ? <Athlete id={item.athlete} /> : (
                      <Image unoptimized src="/karts/bolt.webp" width={320} height={282} alt="" draggable={false} />
                    )}
                    <span>{item.title}</span>
                  </button>
                );
              })}
            </div>
            <div className="game-copy">
              <div className="arrows">
                <button aria-label="Previous game" onClick={() => pick(index - 1)}><ArrowLeft /></button>
                <h2 aria-live="polite">{game.title}</h2>
                <button aria-label="Next game" onClick={() => pick(index + 1)}><ArrowRight /></button>
              </div>
              <div className="availability"><span className="bot-mark dock game-dock" aria-hidden="true"><i /></span> {game.players} players <span>In development</span></div>
              <p key={game.id}>{game.copy}</p>
            </div>
          </div>
        </section>
        <HowToPlay />
        <section className="closing" aria-labelledby="race-title">
          <div className="wrap">
            <h2 id="race-title">Ready to steer?</h2>
            <p>One solo run. Ten barriers to dodge.</p>
            <button className="play" onClick={playDemo}>
              <Play fill="currentColor" aria-hidden />Try the racing demo
            </button>
          </div>
        </section>
      </main>
      <Footer />
      {demo && <RoadDemo onClose={() => setDemo(false)} />}
    </div>
  );
}
