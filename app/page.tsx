"use client";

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
      <div className="console-frame" />
      <div className="crew">
        {["boxing", "wave", "football"].map(id => (
          <div className={`actor ${id}`} key={id}><div><Athlete id={id} /></div></div>
        ))}
      </div>
      <div className="race">
        <div className="tiny-track"><i /><i /></div>
      </div>
      {[1, 2].map(player => (
        <div className={`controller player-${player}`} key={player}>
          <ArrowLeft /><b>P{player}</b><ArrowRight />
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
        <div className="laptop">
          <div className="screen">
            {index === 0 && <><span className="bot-mark"><i /></span>Arcade</>}
            {index === 1 && <><div className="portrait"><Athlete id="wave" /></div><b>Player 07 joined!</b></>}
            {index === 2 && <div className="tiny-track"><i /><i /></div>}
          </div>
        </div>
        <div className="handset"><div className="phone" key={index}>
          {index === 0 ? <Gamepad2 /> : index === 1 ? <strong>07</strong> : <><ArrowLeft /><ArrowRight /></>}
        </div></div>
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

  function toggleTheme() {
    const classes = document.documentElement.classList;
    classes.toggle("dark", !dark);
    classes.toggle("light", dark);
    setDark(!dark);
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

      gsap.from(".laptop", { rotation: 12, yPercent: 30, scale: .72, scrollTrigger: {
        trigger: ".setup", start: "top bottom", end: "center 68%", scrub: .4,
      } });
      gsap.from(".handset", { xPercent: 75, rotation: -18, yPercent: 40, scrollTrigger: {
        trigger: ".setup", start: "top 90%", end: "center 60%", scrub: .45,
      } });
      gsap.from(".closing > *", { y: 45, opacity: 0, stagger: .1, scrollTrigger: {
        trigger: ".closing", start: "top 85%",
      } });
    }, root);

    motion.add("(min-height: 540px) and (prefers-reduced-motion: no-preference)", () => {
      const story = gsap.timeline({ defaults: { ease: "power2.inOut" }, scrollTrigger: {
        trigger: ".story", start: "top top", end: "bottom bottom", scrub: .28,
      } });
      story.to(".opening", { yPercent: -60, opacity: 0, duration: .46 }, 0)
        .to(".crew", { scale: .72, duration: .78 }, 0)
        .fromTo(".console-frame", { opacity: 0, scale: 1.9 }, { opacity: 1, scale: 1, duration: .78 }, 0)
        .to(".chapter-one", { opacity: 1, y: 0, duration: .45 }, .34)
        .to(".chapter-one", { opacity: 0, y: -24, duration: .35 }, 1.12)
        .to(".chapter-two", { opacity: 1, y: 0, duration: .38 }, 1.42)
        .fromTo(".player-1", { xPercent: -160, rotation: -42 }, { xPercent: 0, rotation: -10, opacity: 1, duration: .72 }, 1.1)
        .fromTo(".player-2", { xPercent: 160, rotation: 42 }, { xPercent: 0, rotation: 10, opacity: 1, duration: .72 }, 1.2)
        .to(".chapter-two", { opacity: 0, y: -24, duration: .32 }, 2.18)
        .to(".crew", { scale: .25, opacity: 0, duration: .45 }, 2.1)
        .to(".race", { opacity: 1, scale: 1, duration: .42 }, 2.36)
        .to(".chapter-three", { opacity: 1, y: 0, duration: .38 }, 2.48)
        .to(".controller", { rotation: 0, duration: .45 }, 2.45)
        .to(".race i:first-child", { top: "8%", duration: .74 }, 2.68)
        .to(".race i:last-child", { top: "43%", duration: .74 }, 2.68);
      story.to(".first-line", { opacity: 0, duration: .24 }, .09)
        .to(".room-line", { opacity: 1, duration: .3 }, .34)
        .to(".room-line", { opacity: 0, duration: .28 }, 1.12)
        .to(".join-line", { opacity: 1, duration: .32 }, 1.42)
        .to(".join-line", { opacity: 0, duration: .28 }, 2.18)
        .to(".play-line", { opacity: 1, duration: .32 }, 2.48);
      gsap.to(".story-progress", { scaleX: 1, ease: "none", scrollTrigger: {
        trigger: ".story", start: "top top", end: "bottom bottom", scrub: true,
      } });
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
              <p className="chapter chapter-one">One laptop.</p>
              <p className="chapter chapter-two">Two phones.</p>
              <p className="chapter chapter-three">Race your friends!</p>
            </div>
            <StoryStage />
            <div className="story-foot">
              <div className="intro">
                <p className="first-line">Your laptop is the console. Your phones are the controllers.</p>
                <p className="room-line">Open a room in your browser and share the screen.</p>
                <p className="join-line">Scan the room code to join. No app to install.</p>
                <p className="play-line">Steer from your phone. Watch the race on the laptop.</p>
              </div>
              <div className="hero-actions">
                <button className="play" onClick={playDemo}><Gamepad2 aria-hidden />Play a demo</button>
                <a href="#games">See the games <ArrowDown aria-hidden /></a>
              </div>
            </div>
            <div className="story-progress" />
          </div>
        </section>
        <section className="games" id="games" aria-label="Upcoming games">
          <div className="showcase">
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
                    <span>0{i + 1}</span><Athlete id={item.id} />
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
          <h2>Ready to steer?</h2>
          <p>Dodge ten barriers in a quick solo race.</p>
          <button className="play" onClick={playDemo}>Try the racing demo <ArrowRight aria-hidden /></button>
        </section>
      </main>
      <footer className="wrap"><Wordmark /><a href="#home">Back to top <ArrowUp /></a></footer>
      {demo && <RoadDemo onClose={() => setDemo(false)} />}
    </div>
  );
}
