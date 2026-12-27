"use client";

import { Night } from "./night/night";
import { InstallButton } from "./install";
import { Preferences } from "./preferences";
import { Crew } from "./crew";
import { Playfield } from "./playfield";
import { revealSections } from "./reveals";
import { GridView } from "./night/grid-view";
import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { ArrowDown, ArrowUp, ArrowUpRight, Gamepad2, ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { loadGuest } from "./profile/guest";
import { Profile } from "./profile/profile";
import "./landing.css";

function Wordmark() {
  return <a className="wordmark" href="#home" aria-label="Arcade home"><span className="bot-mark dock" aria-hidden="true"><i /></span>Arcade</a>;
}

function Footer({ phone }: { phone: boolean }) {
  return (
    <footer
      onPointerMove={event => {
        if (event.pointerType === "touch") return;
        const footer = event.currentTarget;
        const face = footer.querySelector(".bot-mark")?.getBoundingClientRect();
        if (!face) return;
        const dx = event.clientX - face.left - face.width / 2;
        const dy = event.clientY - face.top - face.height / 2;
        const radius = Math.max(100, Math.hypot(dx, dy));
        footer.style.setProperty("--look-x", (dx / radius) * 95 + "%");
        footer.style.setProperty("--look-y", (dy / radius) * 33 + "%");
      }}
      onPointerLeave={event => {
        event.currentTarget.style.removeProperty("--look-x");
        event.currentTarget.style.removeProperty("--look-y");
      }}
    >
      <div className="footer-content wrap">
        <div className="footer-main">
          <Wordmark />
          <nav className="footer-links" aria-label="Footer">
            <div>
              <h3>Play</h3>
              {phone ? <Link href="/join">Join room</Link> : <Link href="/games">Game library</Link>}
              <a href="#how">Try the controls</a>
              <a href="#games">Game highlights</a>
            </div>
            <div>
              <h3>Arcade</h3>
              {phone ? <a href="#players">Meet the bots</a> : <Link href="/profile">My profile</Link>}
              <InstallButton />
              <a href="https://github.com/gavin100305" target="_blank" rel="noopener noreferrer">
                GitHub <ArrowUpRight aria-hidden />
              </a>
            </div>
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
      <GridView />
      {[1, 2].map(player => (
        <div className={`controller player-${player}`} key={player}>
          <span className={player === 1 ? "bot-mark dock" : "bot-mark"}><i /></span><b>Player {player}</b>
        </div>
      ))}
    </div>
  );
}

export function Landing({ phone = false }: { phone?: boolean }) {
  const router = useRouter();
  const root = useRef<HTMLDivElement>(null);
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
      if (reduced.matches || !desktop.matches) return;
      void import("./desktop-motion").then(({ desktopMotion }) => {
        if (revision === current) cleanup = desktopMotion(root);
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
        <Night phone={phone} />
      </main>
      <Footer phone={phone} />
    </div>
  );
}
