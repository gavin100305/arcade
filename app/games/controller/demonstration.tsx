"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, ChevronLeft, ChevronRight, RotateCcw, Settings2, Smartphone, Wifi } from "lucide-react";
import { Instruments } from "../../couch/instruments";
import { idleDisplay } from "../../couch/shared";
import { Pad as Gloves } from "../../boxing/pad";
import { Pad as Goal } from "../../penalties/pad";
import { Controls as Court } from "../../dodgeball/controller";
import type { Slug } from "../catalogue";
import "../../couch/controller.css";
import "../../boxing/boxing.css";
import "../../boxing/controller.css";
import "./demonstration.css";

const players = ["Ember", "Dash", "Orbit", "Tank"].map((name, id) => ({ name, id: String(id), color: "" }));
const ignore = () => {};

// Run only the display layer. There is no room, input transport, microphone,
// motion permission or wake lock involved in the demonstration.
export function Demonstration({ game }: { game: Slug }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function sync() {
      clearInterval(timer);
      if (!motion.matches && !document.hidden) {
        timer = window.setInterval(() => setTick((n) => (n + 1) % 60), 100);
      }
    }
    sync();
    motion.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      motion.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return <div className="controller-demo" inert>
    {game === "racing" ? <Driving tick={tick} /> : game === "boxing" ? <Boxing tick={tick} />
      : game === "football" ? <Penalties shoot={tick < 30} /> : <Dodgeball tick={tick} />}
  </div>;
}

function Driving({ tick }: { tick: number }) {
  const turn = tick >= 19 && tick < 35;
  const speed = Math.round(105 - 52 * Math.cos(tick * Math.PI / 30));
  return <div className="race-pad" data-mode="arrows" data-direction={turn ? "right" : undefined}
    data-pedal={tick < 30 ? "gas" : tick < 35 ? "drift" : tick < 51 ? "brake" : undefined}>
    <div className="pad-shell">
      <header>
        <div className="driver-tag">
          <i style={{ backgroundImage: "url(/avatars/bolt-focused.webp)" }} />
          <div><strong>Bolt</strong><span>Screen 1 · Bolt</span></div>
        </div>
        <div className="steering-select">
          <button aria-pressed><ArrowLeftRight /> Arrows</button>
          <button aria-pressed={false}><Smartphone /> Tilt</button>
        </div>
        <div className="pad-tools">
          <span className="signal" data-live="true"><Wifi /></span>
          <button><Settings2 /></button><button data-key="recover"><RotateCcw /></button>
        </div>
      </header>
      <div className="pad-deck">
        <div className="steering-side">
          <button data-key="left"><ChevronLeft /></button>
          <button data-key="right"><ChevronRight /></button>
        </div>
        <Instruments data={{ ...idleDisplay("Sunburst Keys"), rank: 1, speed, phase: "drive" }} practice={false} />
        <div className="pedal-side">
          <button data-key="drift"><i />Drift</button>
          <button data-key="brake"><i />Brake</button>
          <button data-key="gas"><i />Gas</button>
        </div>
      </div>
    </div>
  </div>;
}

function Boxing({ tick }: { tick: number }) {
  const action = tick < 8 ? "Move" : tick < 14 ? "Jab" : tick < 22 ? "Cross" : tick < 40 ? "Block" : "Dodge";
  const energy = tick < 9 ? 100 : tick < 15 ? 92 : Math.min(100, 80 + Math.max(0, tick - 20));
  return <div className="fight-night boxing-controller" data-side="0">
    <header>
      <div className="pad-corner">
        <span style={{ backgroundImage: "url(/avatars/king-focused.webp)" }} />
        <div><small>Red corner</small><b>King</b></div>
      </div>
      <div className="pad-stats">
        {[98, energy].map((value, i) => <div key={i}>
          <strong>{i ? "Stamina" : "HP"}</strong>
          <span><i style={{ transform: "scaleX(" + value / 100 + ")" }} /></span>
          <b>{value}</b>
        </div>)}
      </div>
      <div className="pad-round"><small>Round 1/3</small><b>{action}</b></div>
    </header>
    <Gloves move={ignore} send={ignore} energy={energy} focus={action} />
  </div>;
}

function Dodgeball({ tick }: { tick: number }) {
  const holding = tick < 29;
  return <div data-throw={tick >= 15 && holding} data-catch={tick >= 51}>
    <Court players={players} index={0} send={ignore} info={{
      ...idleDisplay(holding ? "Aim and release" : "Get ready to catch"),
      phase: "drive", remaining: holding ? 5 - Math.floor(tick / 10) : 0,
      power: holding ? "Block" : "", speed: 3,
    }} />
  </div>;
}

function Penalties({ shoot }: { shoot: boolean }) {
  return <div className="pk-phone" key={String(shoot)}>
    <div className="pk-private">
      <strong>Volley</strong><small>KICK {shoot ? 1 : 2}</small>
      <h1>{shoot ? "Shoot" : "Save"}</h1>
      <p>{shoot ? "Bend your swipe for curl. A quicker flick adds power." :
        "Use the same left and right as the big screen. Swipe faster for more reach."}</p>
    </div>
    <Goal shoot={shoot} send={ignore} phone />
  </div>;
}
