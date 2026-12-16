"use client";

import { flushSync } from "react-dom";
import { Cockpit } from "./cockpit";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Gamepad2, Moon, Sun, Volume2, VolumeX, UsersRound } from "lucide-react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { RoadDemo } from "./road-demo";
import "./landing.css";

const games = [
  { id: "racing", title: "Car Racing", players: "2–4", copy: "Take the wheel in split-screen races. Steer from your phone and chase your friends through the final turn." },
  { id: "boxing", title: "Boxing", players: "2", copy: "Read the windup, slip past a punch and land your counter. Two players, one ring, best of three." },
  { id: "football", title: "Penalty Shootout", players: "2", copy: "Pick a corner on your phone while the keeper chooses where to dive. Both choices stay secret until the kick." },
  { id: "bowling", title: "Bowling", players: "2–4", copy: "Swipe to roll, curve your shot and watch the pins scatter. Everyone gets a lane on the same screen." },
  { id: "dodgeball", title: "Dodgeball", players: "4", copy: "Pair up for two against two. Duck a throw or catch the ball to bring your teammate back onto the court." },
];

const steps = [
  ["Open a room", "One player opens Arcade on a laptop. Everyone gathers around that screen."],
  ["Scan to join", "Each friend scans the room code with their phone camera and picks a robot in the browser."],
  ["Pick a game", "The laptop shows the action. Every phone gets controls for the game you picked."],
];

function Wordmark() {
  return <a className="wordmark" href="#home" aria-label="Arcade home"><span className="bot-mark" aria-hidden="true"><i /></span>Arcade</a>;
}

function Athlete({ id }: { id: string }) {
  return <Image unoptimized fill src={`/players/${id}.webp`} alt="" draggable={false} priority={id === "wave" || id === "boxing"} />;
}

function StoryStage() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="lobby"><span className="bot-mark"><i /></span>Room 07</div>
      <b className="versus">VS</b>
      <div className="crew">
        {["boxing", "wave", "football"].map(id => (
          <div className={`actor ${id}`} key={id}><div><Athlete id={id} /></div></div>
        ))}
      </div>
      <div className="race">
        <Cockpit story />
      </div>
      {[1, 2].map(player => (
        <div className={`controller player-${player}`} key={player}>
          <span className="bot-mark"><i /></span><b>Player {player}</b>
        </div>
      ))}
    </div>
  );
}

function HowToPlay() {
  const [index, setIndex] = useState(0);
  return (
    <section className="how wrap" id="how">
      <div className="instructions">
        <h2>How to play</h2>
        {steps.map(([title, copy], i) => (
          <div className="step" key={title}>
            <button aria-expanded={i === index} aria-controls={`step-${i}`} onClick={() => setIndex(i)}>
              <span>{i + 1}</span>{title}<ArrowRight aria-hidden />
            </button>
            <p id={`step-${i}`} hidden={i !== index}>{copy}</p>
          </div>
        ))}
      </div>
      <div className="setup" aria-hidden="true" data-step={index}>
        <div className="setup-art" key={index}>
          <Athlete id={["wave", "boxing", "racing"][index]} />
          <strong>{["Room 07", "Player 2 joined!", "Ready!"][index]}</strong>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const [index, setIndex] = useState(0);
  const [sound, setSound] = useState(false);
  const [dark, setDark] = useState(false);
  const [demo, setDemo] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const swipe = useRef<number | null>(null);
  const carousel = useRef<ScrollTrigger | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const game = games[index];

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function syncTheme() {
      const classes = document.documentElement.classList;
      setDark(classes.contains("dark") || (!classes.contains("light") && media.matches));
    }
    syncTheme();
    media.addEventListener("change", syncTheme);
    return () => {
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
  }

  function toggleTheme() {
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyTheme();
      return;
    }
    const change = document.startViewTransition(() => flushSync(applyTheme));
    // A staggered sweep of pixel columns, starting at the theme switch.
    const columns = 22;
    const frames = Array.from({ length: 32 }, (_, step) => {
      const edge = Array.from({ length: columns }, (_, i) => {
        const height = Math.max(0, Math.min(100, (step - (columns - i) * .57 - i % 3) * 7));
        return `${i * 100 / columns}% ${height}%, ${(i + 1) * 100 / columns}% ${height}%`;
      });
      return { clipPath: `polygon(0 0, ${edge.join(",")}, 100% 0)` };
    });
    void change.ready.then(() => document.documentElement.animate(frames, {
      duration: 820, easing: "cubic-bezier(.35,0,.2,1)", pseudoElement: "::view-transition-new(root)",
    }), () => {});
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

      gsap.from(".setup", { rotation: 12, scale: .65, scrollTrigger: {
        trigger: ".how", start: "top bottom", end: "center 62%", scrub: .4,
      } });
      const guide = gsap.timeline({ scrollTrigger: {
        trigger: ".games", start: "top bottom", end: "max", scrub: .35,
      } });
      guide.fromTo(".guide", { opacity: 0, x: "50vw", y: "35svh", scale: .4 },
        { opacity: 1, x: "90vw", y: "12svh", scale: 1, rotation: 20, duration: 1 })
        .to(".guide", { x: "95vw", y: "78svh", rotation: -10, duration: 1.9 })
        .to(".guide", { x: "94vw", y: "8svh", rotation: -15, duration: .85 })
        .to(".guide", { x: "6vw", y: "8svh", rotation: -25, duration: .65 })
        .to(".guide", { x: "5vw", y: "75svh", rotation: 15, duration: .65 })
        .to(".guide", { x: "22vw", y: "88svh", opacity: 0, duration: .4 });
      gsap.from(".closing > *", { y: 45, opacity: 0, stagger: .1, scrollTrigger: {
        trigger: ".closing", start: "top 85%",
      } });
    }, root);

    motion.add("(min-height: 540px) and (prefers-reduced-motion: no-preference)", () => {
      const story = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: {
        trigger: ".story", start: "top top", end: "bottom bottom", scrub: .28,
      } });
      story.to(".opening", { yPercent: -60, opacity: 0, duration: .46 }, 0)
        .to(".actor.wave", { yPercent: 12, scale: .82, duration: .7 }, 0)
        .to(".actor.boxing", { xPercent: 8, rotation: 15, duration: .72 }, 0)
        .to(".actor.football", { xPercent: -8, rotation: -18, duration: .72 }, 0)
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

  function playDemo() {
    if (sound) chime();
    setDemo(true);
  }

  return (
    <div className="landing" ref={root} id="home">
      <div className="playfield" aria-hidden="true" />
      <div className="guide" aria-hidden="true"><span className="bot-mark"><i /></span></div>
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
                <button className="play" onClick={playDemo}><Gamepad2 aria-hidden />Play a demo</button>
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
                    <Athlete id={item.id} /><span>{item.title}</span>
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
              <div className="availability"><UsersRound size={19} aria-hidden /> {game.players} players <span>In development</span></div>
              <p key={game.id}>{game.copy}</p>
            </div>
          </div>
        </section>
        <HowToPlay />
        <section className="closing">
          <div className="finish-art" aria-hidden="true"><Cockpit /></div>
          <div className="finish-copy">
            <h2>Ready to steer?</h2>
            <p>Dodge ten barriers in a quick solo race.</p>
            <button className="play" onClick={playDemo}>Try the racing demo <ArrowRight aria-hidden /></button>
          </div>
        </section>
      </main>
      <footer className="wrap"><Wordmark /><a href="#home">Back to top <ArrowUp /></a></footer>
      {demo && <RoadDemo onClose={() => setDemo(false)} />}
    </div>
  );
}
