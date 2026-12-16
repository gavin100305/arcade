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

const poses = ["wave", "boxing", "football", "bowling"];

function Stage({ onChange }: { onChange: () => void }) {
  const [pose, setPose] = useState(poses[0]);
  return (
    <div className="stage">
      <div className="cast" aria-hidden="true">
        <div className="orbit" />
        <i className="orb sun" /><i className="orb cherry" /><i className="orb pearl" />
        <div className="platform" />
        <div className="flight">
          <div className="mascot">
            <div className="float"><div className="pose" key={pose}><Athlete id={pose} /></div></div>
          </div>
        </div>
      </div>
      <div className="picker" role="group" aria-label="Choose a robot pose">
        {poses.map(id => (
          <button key={id} aria-label={`Show ${id} pose`} aria-pressed={pose === id}
            onClick={() => { setPose(id); onChange(); }}>
            <Athlete id={id} />
          </button>
        ))}
      </div>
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
      const entry = gsap.timeline({ defaults: { ease: "power3.out" } });
      entry.from(".headline > span", { opacity: 0, yPercent: 35, stagger: 0.09, duration: 0.62 })
        .from(".mascot", { scale: 0.48, y: 95, opacity: 0, stagger: 0.11, ease: "back.out(1.6)", duration: 0.78 }, 0.15)
        .from(".intro, .hero-actions", { y: 20, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.38)
        .from(".orb, .picker", { scale: 0, stagger: 0.05, duration: 0.35, ease: "back.out(2)" }, 0.7);
      gsap.to(".atmosphere.playfield", { opacity: 1, ease: "none", scrollTrigger: {
        trigger: ".games", start: "top bottom", end: "top top", scrub: true,
      } });
      gsap.to(".atmosphere.finish", { opacity: 1, ease: "none", scrollTrigger: {
        trigger: ".how", start: "top bottom", end: "center 60%", scrub: true,
      } });
      gsap.to(".stage .orbit", { rotation: 35, scale: 1.25, scrollTrigger: {
        trigger: ".hero", start: "top top", end: "bottom top", scrub: true,
      } });
      gsap.from(".game-copy", { y: 65, opacity: 0, scrollTrigger: {
        trigger: ".game-copy", start: "top 98%", end: "top 55%", scrub: true,
      } });
      gsap.from(".laptop", { rotation: 12, yPercent: 30, scale: .72, scrollTrigger: {
        trigger: ".setup", start: "top bottom", end: "center 68%", scrub: .4,
      } });
      gsap.from(".handset", { xPercent: 75, rotation: -18, yPercent: 40, scrollTrigger: {
        trigger: ".setup", start: "top 90%", end: "center 60%", scrub: .45,
      } });
      gsap.from(".step", { opacity: 0, y: 26, stagger: 0.11, scrollTrigger: { trigger: ".how", start: "top 85%" } });
    }, root);

    motion.add({
      moving: "(prefers-reduced-motion: no-preference)",
      wide: "(min-width: 761px) and (min-height: 660px)",
    }, ({ conditions }) => {
      if (!conditions?.moving) return;
      if (!conditions.wide) {
        gsap.from(".poster", { scale: .65, rotation: -16, y: 65, scrollTrigger: {
          trigger: ".games", start: "top bottom", end: "top 36%", scrub: .3,
        } });
        gsap.to(".stage .sun, .stage .pearl", { y: -125, stagger: .12, scrollTrigger: {
          trigger: ".hero", start: "top top", end: "bottom top", scrub: true,
        } });
        gsap.to(".stage .cherry", {
          x: () => root.current!.clientWidth * -.055,
          y: () => root.current!.querySelector(".hero")!.clientHeight * .55,
          scale: .65, ease: "power2.inOut",
          scrollTrigger: {
            trigger: ".games", start: "top 110%", end: "top 30%", scrub: .35, invalidateOnRefresh: true,
          },
        });
        return;
      }

      const stage = root.current!.querySelector<HTMLElement>(".stage")!;
      const gallery = root.current!.querySelector<HTMLElement>(".games")!;
      const poster = gallery.querySelector<HTMLElement>(".poster")!;
      // Measure the two resting positions, independent of the animated artwork.
      const journey = gsap.timeline({ scrollTrigger: {
        trigger: gallery, start: "clamp(top bottom)", end: "top top", scrub: .2, invalidateOnRefresh: true,
      } });
      journey.to(".picker, .platform, .stage .orb", { opacity: 0, scale: .8, duration: .26 }, 0)
        .to(".flight", {
          x: () => poster.getBoundingClientRect().left + poster.offsetWidth / 2 - stage.getBoundingClientRect().left - stage.offsetWidth / 2,
          y: () => gallery.getBoundingClientRect().top - stage.getBoundingClientRect().top + poster.offsetTop + poster.offsetHeight / 2 - stage.offsetHeight * .38,
          duration: .72, ease: "power1.inOut",
        }, 0)
        .to(".flight", { rotation: -20, scale: .66, duration: .48 }, 0)
        .to(".flight", { rotation: 0, scale: .5, duration: .24 }, .48)
        .to(".flight", { opacity: 0, duration: .11 }, .65)
        .from(".poster-art", { scale: .5, rotation: 12, opacity: 0, duration: .32, ease: "back.out(1.3)" }, .68)
        .from(".poster .orb", { scale: 0, stagger: .055, duration: .22 }, .65);

      const cycle = ScrollTrigger.create({
        trigger: gallery, start: "top top", end: "bottom bottom",
        onUpdate: ({ progress }) => setIndex(Math.round(progress * (games.length - 1))),
      });
      carousel.current = cycle;
      gsap.to(".poster .orbit", { rotation: 150, ease: "none", scrollTrigger: {
        trigger: gallery, start: "top top", end: "bottom bottom", scrub: .4,
      } });
      gsap.to(".playfield", { xPercent: 12, scale: 1.34, ease: "none", scrollTrigger: {
        trigger: gallery, start: "top top", end: "bottom bottom", scrub: true,
      } });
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
      <div className="atmosphere playfield" aria-hidden="true" />
      <div className="atmosphere finish" aria-hidden="true" />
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
      <main>
        <section className="hero wrap">
          <Stage onChange={() => { if (sound) chime(); }} />
          <div className="hero-copy">
            <h1 className="headline"><span>Game night,</span> <span>anywhere.</span></h1>
            <p className="intro">Turn your laptop into a multiplayer console.<br />Every phone becomes a controller.</p>
            <div className="hero-actions">
              <button className="play" onClick={playDemo}><Gamepad2 aria-hidden />Play a demo</button>
              <a href="#games">See the games <ArrowDown aria-hidden /></a>
            </div>
          </div>
        </section>
        <section className="games" id="games" aria-label="Upcoming games">
          <div className="showcase wrap">
            <div className="poster" aria-hidden="true">
              <div className="orbit" />
              <i className="orb sun" /><i className="orb cherry" /><i className="orb pearl" />
              <div className="poster-art"><div className="game-pose" key={game.id}><Athlete id={game.id} /></div></div>
            </div>
            <div className="game-copy">
              <div className="game-list">
                {games.map((item, i) => <button key={item.id} aria-pressed={i === index} onClick={() => pick(i)}>{item.title}</button>)}
              </div>
              <div aria-live="polite" className="game-details" key={game.id}>
                <h2>{game.title}</h2>
                <div className="availability"><UsersRound size={19} aria-hidden /> {game.players} players <span>In development</span></div>
                <p>{game.copy}</p>
              </div>
              <div className="arrows">
                <button aria-label="Previous game" onClick={() => pick(index - 1)}><ArrowLeft /></button>
                <button aria-label="Next game" onClick={() => pick(index + 1)}><ArrowRight /></button>
              </div>
            </div>
          </div>
        </section>
        <HowToPlay />
      </main>
      <footer className="wrap"><Wordmark /><button onClick={playDemo}>Play a demo <Gamepad2 /></button><a href="#home">Back to top <ArrowUp /></a></footer>
      {demo && <RoadDemo onClose={() => setDemo(false)} />}
    </div>
  );
}
