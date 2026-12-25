"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, CarFront, Goal, Trophy, Volleyball } from "lucide-react";
import type { ReactNode } from "react";
import { Preferences } from "../preferences";
import { games, isPlayable } from "./catalogue";
import "../landing.css";
import "./[slug]/game.css";

const icons = { racing: CarFront, boxing: Trophy, football: Goal, dodgeball: Volleyball };

// Keep the console bar mounted while the scene and game guide change underneath it.
export default function GameLayout({ children }: { children: ReactNode }) {
  const current = usePathname().split("/")[2];
  if (!isPlayable(current)) return children;
  return (
    <div className="landing game-hub" data-sport={current} id="top">
      <header className="hub-bar hub-width">
        <Link className="wordmark" href="/" aria-label="Arcade home">
          <span className="bot-mark">
            <i />
          </span>
          Arcade
        </Link>
        <Link href="/games" aria-label="Game library">
          <ArrowLeft size={17} />
          <span>Game library</span>
        </Link>
        <nav className="hub-switch" aria-label="Switch game">
          {games.map(({ id, title }) => {
            if (!isPlayable(id)) return null;
            const Icon = icons[id];
            return (
              <Link
                key={id}
                aria-current={id === current ? "page" : undefined}
                href={"/games/" + id}
                aria-label={title}
                title={title}
              >
                <Icon size={18} />
                <span>{id === "racing" ? "Racing" : title}</span>
              </Link>
            );
          })}
        </nav>
        <div className="tools">
          <Preferences />
        </div>
      </header>
      {children}
    </div>
  );
}
