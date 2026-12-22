"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  Check,
  Flag,
  Globe,
  Keyboard,
  Monitor,
  Network,
  Play,
  Smartphone,
  Sofa,
  Users,
} from "lucide-react";
import { modes, type Mode } from "@/lib/pairing/lobby";
import { restore } from "../../lobby/session";
import { Preferences } from "../../preferences";
import { Portrait, useGuest } from "../../profile/profile";
import { teams, avatarName, type Avatar } from "../../profile/guest";
import { RoadDemo } from "../../road-demo";
import { revealSections } from "../../reveals";
import { games, playable, type Slug } from "../catalogue";
import { guides, circuits } from "./guide";
import "../../landing.css";
import "./game.css";

const rooms = {
  Couch: [Sofa, "Share one laptop and pair your phones as controllers."],
  Online: [Globe, "Play on separate laptops. Share the laptop code with friends."],
  Hybrid: [Network, "Connect laptops in different places. Friends can share a screen."],
} as const;

function subscribe(resume: () => void) {
  window.addEventListener("pageshow", resume);
  return () => window.removeEventListener("pageshow", resume);
}
const hasRoom = () => Boolean(restore());

export function GamePage({ slug, routes }: { slug: Slug; routes?: { line: string; km: string }[] }) {
  const active = useSyncExternalStore(subscribe, hasRoom, () => false);

  const page = useRef<HTMLDivElement>(null);
  const guest = useGuest();
  const [pick, setPick] = useState<Avatar>();
  const [view, setView] = useState(0);
  const [phone, setPhone] = useState(false);
  const [aerial, setAerial] = useState(false);
  const [demo, setDemo] = useState(false);
  const game = playable[slug];
  const data = guides[slug];
  const entry = games.find((g) => g.id === slug)!;
  const racing = slug === "racing";
  const boxing = slug === "boxing";
  const player = pick ?? guest?.favourites[game] ?? entry.athlete ?? "bolt";
  const name = avatarName(player);
  const track = circuits[view];
  const route = routes?.[view];
  const [place, photo, description] = data.views[view];
  const solo = racing
    ? `/track/solo?kart=${player}&track=${track}`
    : boxing
      ? `/boxing/solo?fighter=${player}`
      : `/dodgeball/solo?bot=${player}`;
  const practice = racing
    ? "/track?track=" + track
    : boxing
      ? "/boxing?fighter=" + player
      : "/dodgeball/practice?bot=" + player;
  const room = (mode: Mode) =>
    `/lobby?game=${game}&bot=${player}&mode=${mode}` + (racing ? "&track=" + track : "");
  const background = racing
    ? `/circuits/${track}-aerial.webp`
    : boxing
      ? "/venues/ring.webp"
      : "/venues/rush.webp";
  useEffect(() => {
    const root = page.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup: (() => void) | undefined;
    function sync() {
      cleanup?.();
      cleanup = motion.matches ? undefined : revealSections(root);
    }
    sync();
    motion.addEventListener("change", sync);
    return () => {
      cleanup?.();
      motion.removeEventListener("change", sync);
    };
  }, []);
  return (
    <div className="landing game-hub" data-sport={slug} ref={page} id="top">
      <header className="hub-bar hub-width">
        <Link className="wordmark" href="/" aria-label="Arcade home">
          <span className="bot-mark">
            <i />
          </span>
          Arcade
        </Link>
        <Link href="/games">
          <ArrowLeft size={17} />
          Game library
        </Link>
        <div className="tools">
          <Preferences />
        </div>
      </header>
      <main>
        <section className="hub-stage" aria-labelledby="game-title">
          <Image className="hub-backdrop" src={background} alt="" fill unoptimized loading="eager" />
          <div className="hub-width hub-poster">
            <div className="hub-copy">
              <h1 id="game-title" aria-label={entry.title}>
                {racing ? (
                  <>
                    Car <em>Racing</em>
                  </>
                ) : boxing ? (
                  <>
                    Box<em>ing</em>
                  </>
                ) : (
                  <>
                    Dodge<em>ball</em>
                  </>
                )}
              </h1>
              <div className="hub-spec">
                <Users size={18} />
                {entry.players} players <i /> {racing ? "3 circuits" : boxing ? "Best of three" : "2 vs 2"}
              </div>
            </div>
            <div className="hub-art" aria-hidden="true">
              <div className="hub-motif" />
              <Image
                className="hub-star"
                width={720}
                height={720}
                unoptimized
                loading="eager"
                key={player}
                alt=""
                src={`/${racing ? "karts" : "players"}/${player}.webp`}
              />
            </div>
            <div className="hub-picker">
              <div>
                Choose your {data.role}
                <b aria-live="polite">{name}</b>
              </div>
              <div role="group" aria-label={"Choose your " + data.role}>
                {teams[game].map((id) => (
                  <button
                    key={id}
                    aria-label={avatarName(id)}
                    title={avatarName(id)}
                    aria-pressed={player === id}
                    onClick={() => setPick(id)}
                  >
                    <Portrait id={id} face={player === id ? "Happy" : "Focused"} />
                    {id === player && <Check size={16} />}
                  </button>
                ))}
              </div>
            </div>
            <div className="hub-details">
              <p>{data.pitch}</p>
              <div className="hub-actions">
                <Link href={solo} className="hub-primary">
                  <Play size={18} fill="currentColor" />
                  {data.solo}
                </Link>
                <a href="#modes">
                  {active ? "Current room" : "Play with friends"} <ArrowDown size={18} />
                </a>
              </div>
              <a href="#venue" className="hub-location">
                <Flag size={17} />
                {racing ? place : data.heading} <ArrowRight size={16} />
              </a>
            </div>
          </div>
        </section>
        <section className="hub-width hub-section" id="venue">
          <h2 data-reveal>
            {data.heading}
            <em>.</em>
          </h2>
          <div className="hub-venue" data-reveal>
            <figure>
              <Image
                key={photo + String(aerial)}
                fill
                unoptimized
                src={aerial ? `/circuits/${track}-aerial.webp` : photo}
                alt={
                  place +
                  (racing ? (aerial ? " from above" : " from the starting grid") : " in " + entry.title)
                }
              />
              {route && (
                <div className="hub-route">
                  <svg viewBox="-6 -6 212 142" aria-hidden="true">
                    <polyline key={track} pathLength="1" points={route.line} />
                  </svg>
                  {route.km} km
                </div>
              )}
              {racing && (
                <button onClick={() => setAerial(!aerial)}>{aerial ? "Grid view" : "Aerial view"}</button>
              )}
            </figure>
            <div className="hub-views" role="group" aria-label={racing ? "Circuit" : "Arena view"}>
              {data.views.map(([title, src], i) => (
                <button key={title} aria-pressed={i === view} onClick={() => setView(i)}>
                  <Image width={100} height={60} src={src} unoptimized alt="" />
                  {title}
                  {view === i ? <Check size={20} /> : <ArrowRight size={20} />}
                </button>
              ))}
              <p aria-live="polite">{description}</p>
              <Link className="hub-text-link" href={practice}>
                {racing ? "Test drive " + place : boxing ? "Explore the arena" : "Practise on court"}
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        </section>
        <section id="modes" className="hub-modes">
          <div className="hub-width hub-section hub-columns">
            <div data-reveal>
              <h2>
                {data.headline}
                <em>.</em>
              </h2>
              <p>{data.challenge}</p>
              <Link className="hub-primary" href={solo}>
                <Play size={18} fill="currentColor" />
                {data.solo} with {name}
              </Link>
              {racing && (
                <button className="hub-text-link" onClick={() => setDemo(true)}>
                  Play Lane Dodge <ArrowRight size={17} />
                </button>
              )}
            </div>
            <div data-reveal>
              {active ? (
                <>
                  <h3>Room in progress</h3>
                  <p>
                    Return to your room to play. Leave or end it there before hosting or joining another room.
                  </p>
                  <Link className="hub-primary" href="/lobby">
                    Return to room <ArrowRight />
                  </Link>
                </>
              ) : (
                <>
                  <h3>
                    Host a room <span>{data.rooms}</span>
                  </h3>
                  {modes.map((mode) => {
                    const [Icon, info] = rooms[mode];
                    return (
                      <Link href={room(mode)} key={mode} className="hub-mode">
                        <Icon />
                        <span>
                          <b>{mode}</b>
                          {info}
                        </span>
                        <ArrowRight />
                      </Link>
                    );
                  })}
                  <Link className="hub-text-link" href="/lobby?join=1">
                    <Monitor size={17} />
                    Join with a laptop code
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
        <section className="hub-width hub-section hub-columns hub-controls">
          <div data-reveal>
            <h2>
              Controls<em>.</em>
            </h2>
            <div role="group" aria-label="Control device">
              <button aria-pressed={!phone} onClick={() => setPhone(false)}>
                <Keyboard size={19} /> Keyboard
              </button>
              <button aria-pressed={phone} onClick={() => setPhone(true)}>
                <Smartphone size={18} /> Phone
              </button>
            </div>
            <p>
              {phone
                ? "Pair your phone in the lobby, then tap Tutorial to practise before the host starts."
                : data.tip}
            </p>
          </div>
          <dl key={String(phone)}>
            {(phone ? data.phone : data.keyboard).map(([action, key]) => (
              <div key={action}>
                <dt>{action}</dt>
                <dd>{key}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <footer className="hub-width">
        <Link href="/games">
          <ArrowLeft size={17} /> Game library
        </Link>
        <a href="#top">Back to {entry.title} ↑</a>
      </footer>
      {demo && <RoadDemo onClose={() => setDemo(false)} />}
    </div>
  );
}
