"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Keyboard, Gauge, Smartphone } from "lucide-react";
import { validTrack, type TrackId } from "@/lib/pairing/lobby";
import { CouchHost } from "../../couch/host";
import type { Racer } from "../../couch/shared";
import { Playfield } from "../../playfield";
import { avatarName, teams } from "../../profile/guest";
import { useGuest } from "../../profile/profile";
import { CircuitOptions } from "../circuit-picker";
import { levels, type Difficulty } from "../opponents";
import "../../landing.css";
import "./solo.css";

function makeGrid(driver: Racer["bot"]): Racer[] {
  const others = teams.Racing.filter((id) => id !== driver);
  const grid = [{ id: driver, bot: driver, name: "You" }];
  while (grid.length < 4) {
    const [bot] = others.splice(Math.floor(Math.random() * others.length), 1);
    grid.push({ id: bot, bot, name: avatarName(bot) });
  }
  return grid;
}

const hints = {
  Rookie: "Learn the lines against drivers who brake early.",
  Pro: "Watch for overtakes and race for the boosts.",
  Champion: "Late braking and tight apexes. Make every corner count.",
};

function Setup() {
  const router = useRouter();
  const params = useSearchParams();
  const guest = useGuest();
  const course = params.get("track");
  const [track, setTrack] = useState<TrackId>(
    validTrack(course) ? course : "keys",
  );
  const [laps, setLaps] = useState(1);
  const [pick, setPick] = useState(
    teams.Racing.find((id) => id === params.get("kart")),
  );
  const driver = pick ?? guest?.favourites.Racing ?? "bolt";
  const [level, setLevel] = useState<Difficulty>("Pro");
  const [grid, setGrid] = useState<Racer[]>();

  if (grid)
    return (
      <CouchHost
        race={{ id: "solo", track, laps }}
        grid={grid}
        solo={level}
        exit={() => setGrid(undefined)}
      />
    );
  return (
    <main className="landing solo-paddock">
      <Playfield />
      <div className="circuit-dialog solo-setup">
        <CircuitOptions
          track={track}
          laps={laps}
          close={() => router.push(matchMedia("(pointer: coarse)").matches ? "/" : "/games")}
          onConfirm={(id, count) => {
            setTrack(id);
            setLaps(count);
            setGrid(makeGrid(driver));
          }}
          solo={{
            garage: (
              <div className="solo-garage">
                <div>
                  Choose your kart <span>{avatarName(driver)}</span>
                </div>
                <div role="group" aria-label="Kart">
                  {teams.Racing.map((id) => (
                    <button
                      key={id}
                      title={avatarName(id)}
                      aria-label={avatarName(id)}
                      aria-pressed={driver === id}
                      onClick={() => setPick(id)}
                    >
                      <Image
                        src={"/karts/" + id + ".webp"}
                        alt=""
                        unoptimized
                        width={100}
                        height={85}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ),
            difficulty: (
              <div className="solo-difficulty">
                <div>
                  <Gauge size={16} />3 CPU rivals
                </div>
                <div role="group" aria-label="Rival difficulty">
                  {levels.map((option) => (
                    <button
                      key={option}
                      aria-pressed={level === option}
                      onClick={() => setLevel(option)}
                    >
                      {option}
                    </button>
                  ))}
                </div>
                <p aria-live="polite">{hints[level]}</p>
              </div>
            ),
          }}
        />
      </div>
      <p className="solo-keys solo-touch-hint">
        <Smartphone size={18} /> Turn sideways for the best view. Steer on the left and use the pedals on the right.
      </p>
      <p className="solo-keys solo-keyboard-hint">
        <Keyboard size={19} /> WASD or arrow keys to drive · Space to drift · R
        to recover
      </p>
    </main>
  );
}

export default function Solo() {
  return (
    <Suspense>
      <Setup />
    </Suspense>
  );
}
