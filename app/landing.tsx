"use client";

import { ArcadeLoader } from "./arcade-loader";
import { InstallButton } from "./install";
import { Preferences } from "./preferences";
import { games, isPlayable } from "./games/catalogue";
import { Athlete, Crew } from "./crew";
import { Playfield } from "./playfield";
import { revealSections } from "./reveals";
import { followPhone } from "./phone-motion";
import { KartPreview } from "./cockpit";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, Gamepad2, Play, ScanLine } from "lucide-react";
import type { ScrollTrigger } from "gsap/ScrollTrigger";
import { RoadDemo } from "./road-demo";
import { useRouter } from "next/navigation";
import { loadGuest } from "./profile/guest";
import { Profile } from "./profile/profile";
import "./landing.css";

const steps = [
  ["Open a room", "One player opens Arcade on a laptop. Everyone gathers around that screen."],
  ["Scan to join", "Each friend scans the room code with their phone camera and picks a robot in the browser."],
  ["Pick a game", "The laptop shows the action. Every phone gets controls for the game you picked."],
];

const phoneSteps = [
  ["Find your code", "Ask the host to open Pair phone on the laptop and choose your player."],
  ["Join the room", "Tap Join room, then scan your QR or enter the 8-digit phone code."],
  ["Ready up", "Pick your character and tap Ready up. When the host starts, your controls appear here."],
];

function Wordmark() {
  return <a className="wordmark" href="#home" aria-label="Arcade home"><span className="bot-mark dock" aria-hidden="true"><i /></span>Arcade</a>;
}

function Footer({ phone }: { phone: boolean }) {
  return (
    <footer>
      <div className="miniatures wrap" aria-hidden="true">
        {["tank", "orbit", "dash"].map(id => (
          <span key={id}><Athlete id={id} /></span>
        ))}
      </div>
      <div className="footer-content wrap">
        <div className="footer-main">
          <Wordmark />
          <nav className="footer-links" aria-label="Footer">
            {phone ? <Link href="/join">Join room</Link> : <Link href="/games">Games</Link>}
            <a href="#how">How to play</a>
            <InstallButton />
            <a href="https://github.com/gavin100305" target="_blank" rel="noopener noreferrer">
              GitHub <ArrowUpRight aria-hidden />
            </a>
          </nav>
          <a className="return-home" href="#home" aria-label="Back to top" title="Back to top">
            <ArrowUp aria-hidden />
          </a>
        </div>
        <div className="footer-credits">
          <p>Built by Gavin Soares</p>
          <p>Phone controls inspired by{" "}
            <a href="https://codex-24-tt.vercel.app/" target="_blank" rel="noopener noreferrer">
              SPIN Tennis <ArrowUpRight aria-hidden />
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

function StoryStage() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="lobby"><span className="bot-mark dock"><i /></span>Room 07</div>
      <b className="versus">VS</b>
      <Crew />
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

function HowToPlay({ phone }: { phone: boolean }) {
  const [lane, setLane] = useState(1);
  return (
    <section className="how wrap" id="how">
      <div className="instructions">
        <h2><span className="bot-mark dock how-dock" aria-hidden="true"><i /></span>How to play</h2>
        <ol>
          {(phone ? phoneSteps : steps).map(([title, copy], i) => (
            <li key={title}>
              <span>{i + 1}</span>
              <div><h3>{title}</h3><p>{copy}</p></div>
            </li>
          ))}
        </ol>
      </div>
      <div className="practice" id="practice">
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

export function Landing({ phone = false }: { phone?: boolean }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [demo, setDemo] = useState(false);
  const swipe = useRef<Pick<Touch, "clientX" | "clientY"> | null>(null);
  const carousel = useRef<ScrollTrigger | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const game = games[index];
  useEffect(() => {
    const node = root.current;
    if (!node || !document.documentElement.hasAttribute("data-boot")) return;
    // Use the existing entrance window. The head script still dismisses on
    // input or timeout if assets or hydration stall.
    let cancelled = false;
    const crew = Array.from(node.querySelectorAll<HTMLImageElement>(".crew img"));
    const timer = window.setTimeout(async () => {
      await Promise.allSettled([document.fonts.ready, ...crew.map(img => img.decode())]);
      if (!cancelled) node.classList.add("boot-release");
    }, Math.max(0, 850 - (performance.now() - (performance.getEntriesByName("arcade-boot")[0]?.startTime ?? performance.now()))));
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (!phone && new URLSearchParams(location.search).get("play") === "1" && loadGuest()?.confirmed) {
      const frame = requestAnimationFrame(() => {
        setDemo(true);
        window.history.replaceState(null, "", "/");
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [phone]);

  function pick(next: number) {
    const selected = (next + games.length) % games.length;
    const cycle = carousel.current;
    if (cycle) {
      const top = cycle.start + (cycle.end - cycle.start) * selected / (games.length - 1);
      window.scrollTo({ top, behavior: "instant" });
    }
    setIndex(selected);
  }

  useLayoutEffect(() => {
    const desktop = matchMedia("(min-width: 761px) and (min-height: 540px), (min-width: 761px) and (pointer: fine)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup: (() => void) | undefined;
    let stopReveals: (() => void) | undefined;
    function updateReveals() {
      stopReveals?.();
      stopReveals = reduced.matches ? undefined : revealSections(root.current!);
    }
    updateReveals();
    reduced.addEventListener("change", updateReveals);
    let revision = 0;
    function setup() {
      const current = ++revision;
      cleanup?.();
      cleanup = undefined;
      if (reduced.matches) return;
      if (!desktop.matches) {
        cleanup = followPhone(root.current!);
        return;
      }
      void import("./desktop-motion").then(({ desktopMotion }) => {
        if (revision === current) cleanup = desktopMotion(root, carousel, setIndex, games.length);
      });
    }
    setup();
    desktop.addEventListener("change", setup);
    reduced.addEventListener("change", setup);
    return () => {
      revision++;
      stopReveals?.();
      reduced.removeEventListener("change", updateReveals);
      desktop.removeEventListener("change", setup);
      reduced.removeEventListener("change", setup);
      cleanup?.();
    };
  }, []);

  function startPlaying() {
    if (loadGuest()?.confirmed) router.push("/games");
    else router.push("/profile?play=1");
  }

  function playDemo() {
    setDemo(true);
  }

  return (
    <div className="landing" ref={root} id="home">
      <ArcadeLoader variant="boot"/>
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
              <nav aria-label="Main">{phone ? <Link href="/join">Join room</Link> : <Link href="/games">Games</Link>}<a href="#how">How to play</a></nav>
              <div className="tools">
                <InstallButton />
                <Preferences />
                {!phone && <Profile />}
              </div>
            </header>
            <div className="story-title">
              <div className="opening"><h1 className="headline"><span>Game</span> <span>night</span><span>.</span></h1></div>
              <p className="chapter chapter-one">{phone ? "Scan your code." : "Open a room."}</p>
              <p className="chapter chapter-two">{phone ? "Ready up." : "Friends join."}</p>
              <p className="chapter chapter-three">Race your friends!</p>
            </div>
            <StoryStage />
            <div className="story-foot">
              <div className="intro">
                <p className="first-line">{phone ? "This phone is your controller. Scan the QR or type the code shown on the laptop." : "Your laptop is the console. Your phones are the controllers."}</p>
                <p className="room-line">{phone ? "Use the QR or phone code beside your name." : "Start Arcade on one laptop and gather around."}</p>
                <p className="join-line">{phone ? "Pick your character and tap Ready up." : "Scan the room code to join. Installation is optional."}</p>
                <p className="play-line">Steer from your phone. Watch the race on the laptop.</p>
              </div>
              <div className="hero-actions">
                {phone ? <>
                  <Link className="play" href="/join"><ScanLine aria-hidden />Join room</Link>
                  <a className="controller-help" href="#how">How to play <ArrowDown aria-hidden /></a>
                  <Link prefetch={false} className="library-shortcut console-switch" href="/games?console=1">Game library <ArrowUpRight aria-hidden /></Link>
                </> : <>
                  <button className="play" onClick={startPlaying}><Gamepad2 aria-hidden />Let’s play</button>
                  <Link className="library-shortcut" href="/games">Game library <ArrowUpRight aria-hidden /></Link>
                </>}
              </div>
            </div>

          </div>
        </section>
        <section className="games" id="games" aria-label="Games">
          <div className="showcase">
            <div className="phone-games wrap">
              <h2><span className="bot-mark dock" aria-hidden="true"><i /></span>Games</h2>
              <span className="game-position" aria-hidden="true">
                {games.map((item, i) => <i key={item.id} data-current={i === index} />)}
              </span>
            </div>
            <div className="arena-number" aria-hidden="true" key={game.id}>0{index+1}</div>
            <div className="deck" role="group" aria-label="Choose a game"
              onTouchStart={event => { swipe.current = event.touches.length === 1 ? event.touches[0] : null; }}
              onTouchCancel={() => { swipe.current = null; }}
              onTouchEnd={event => {
                if (swipe.current === null) return;
                const distance = swipe.current.clientX - event.changedTouches[0].clientX;
                const vertical = swipe.current.clientY - event.changedTouches[0].clientY;
                if (Math.abs(distance) > Math.max(42, Math.abs(vertical) * 1.4)) pick(index + Math.sign(distance));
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
              <div className="availability"><span className="bot-mark dock game-dock" aria-hidden="true"><i /></span> {game.players} players <span>{isPlayable(game.id) ? "Solo or multiplayer" : "In development"}</span></div>
              <p key={game.id}>{game.copy}</p>
              <Link className="browse-library" href={phone ? "/join" : isPlayable(game.id) ? "/games/" + game.id : "/games"}>{phone ? "Join a room" : isPlayable(game.id) ? "Explore " + game.title : "Open game library"} <ArrowRight size={19}/></Link>
            </div>
          </div>
        </section>
        <HowToPlay phone={phone} />
        <section className="closing" aria-labelledby="race-title">
          <div className="wrap">
            {phone ? <>
              <h2 id="race-title">Ready to join?</h2>
              <p>Have your QR or 8-digit phone code handy.</p>
              <Link className="play" href="/join"><ScanLine aria-hidden />Join room</Link>
            </> : <>
            <h2 id="race-title">Ready to steer?</h2>
            <p>One solo run. Ten barriers to dodge.</p>
            <button className="play" onClick={playDemo}>
              <Play fill="currentColor" aria-hidden />Try the racing demo
            </button>
            </>}
          </div>
        </section>
      </main>
      <Footer phone={phone} />
      {demo && <RoadDemo onClose={() => setDemo(false)} />}
    </div>
  );
}
