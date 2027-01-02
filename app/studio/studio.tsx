"use client";
import "../profile/kart-cards.css";
import { Dropdown } from "../dropdown";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  Focus,
  Minus,
  Move3d,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Users,
} from "lucide-react";
import { celebrations } from "../characters/celebrations";
import { defaults, type Angles, type Settings } from "../characters/pose";
import { fighters, isFighter, moves, arcadeMoves, neutralStance } from "../characters/boxing";
import { isPlayer, isKeeper, shots, saves, squad, type Penalty } from "../characters/penalties";
import { court, defenses, throws, isCourtPlayer } from "../characters/dodgeball";
import { bowlers, isBowler, deliveries } from "../characters/bowling";
import { isKart, karts } from "../characters/kart";
import { roster, sports, forRoster, type Sport } from "../characters/robot";
import type { createStage, View } from "./stage";
import "./studio.css";

const initial: View = {
  players: forRoster(defaults),
  pair: ["dash", "ember"],
  selected: "dash",
  duo: false,
  paused: false,
  light: "Studio",
};
const groups = {
  Characters: sports.filter((s) => !isKart(s) && !isFighter(s) && !isPlayer(s) && !isBowler(s) && !isCourtPlayer(s)),
  Garage: sports.filter(isKart),
  Penalties: [...sports.filter(isPlayer), "football" as const],
  Bowling: [...sports.filter(isBowler), "bowling" as const],
  Dodgeball: [...sports.filter(isCourtPlayer), "dodgeball" as const],
  Boxing: [...sports.filter(isFighter), "boxing" as const],
};
type Mode = keyof typeof groups;
const courtColors = {
  Lemon: court.dash.color,
  Flame: court.ember.color,
  Pearl: court.orbit.color,
  Graphite: court.tank.color,
  Sand: roster.dodgeball.color,
};
const bowlingColors = {
  Crimson: bowlers.cherry.color,
  Ink: bowlers.vinyl.color,
  Porcelain: bowlers.pinny.color,
  Amber: bowlers.ace.color,
  Peach: roster.bowling.color,
};
const penaltyColors = {
  Scarlet: squad.flare.color,
  Yellow: squad.volley.color,
  Orange: squad.mitts.color,
  Charcoal: squad.onyx.color,
  Chalk: roster.football.color,
};
const boxingColors = {
  Gold: fighters.king.color,
  Graphite: fighters.bandit.color,
  Ivory: fighters.lucky.color,
  Tangerine: fighters.rumble.color,
  Red: roster.boxing.color,
};
const kartColors = {
  Gold: karts.bolt.color,
  "Cherry red": karts.inferno.color,
  Pearl: karts.ghost.color,
  Jade: karts.diesel.color,
  Indigo: karts.carbon.color,
  "Burnt orange": karts.copper.color,
};
const colors = {
  Gold: "#ffb800",
  "Signal red": "#ff302e",
  Chalk: "#fff8ee",
  Apricot: "#ffa85a",
  Sand: "#d6ad89",
};

function Choices<T extends string>({
  label,
  values,
  value,
  onChange,
}: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="options" role="group" aria-label={label}>
      {values.map((option) => (
        <button key={option} aria-pressed={value === option} onClick={() => onChange(option)}>
          {option}
        </button>
      ))}
    </div>
  );
}
export default function Studio() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<ReturnType<typeof createStage> | null>(null);
  const [view, setView] = useState(initial);
  const [mode, setMode] = useState<Mode>("Dodgeball");
  const [joints, setJoints] = useState<string[]>([]);
  const [joint, setJoint] = useState("Head");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const { selected, duo, players, pair } = view;
  function choose(s: Sport) {
    // Keep the current selection alongside a newly chosen teammate.
    if (pair.includes(s)) setView({ ...view, selected: s });
    else setView({ ...view, selected: s, pair: pair[0] === selected ? [selected, s] : [s, selected] });
  }
  const garage = isKart(selected);
  const current = players[selected];
  const signaturePlay = isCourtPlayer(selected) ? court[selected].play : "Overhand";
  const signatureRoll = isBowler(selected) ? bowlers[selected].roll : "Straight";
  const palette = {
    Characters: colors,
    Garage: kartColors,
    Penalties: penaltyColors,
    Bowling: bowlingColors,
    Dodgeball: courtColors,
    Boxing: boxingColors,
  }[mode];
  function playMotion(motion: Settings["motion"], move: Settings["move"] = "Signature") {
    setView({
      ...view,
      paused: false,
      players: { ...players, [selected]: { ...current, motion, move } },
    });
  }
  function playSport(action: { penalty: Penalty } | { delivery: Settings["delivery"] } | { courtMove: Settings["courtMove"] }) {
    setView({
      ...view,
      paused: false,
      players: { ...players, [selected]: { ...current, motion: "Action", ...action } },
    });
  }
  function switchMode(next: Mode) {
    if (mode === next) return;
    const [first, second] = groups[next];
    const original = {
      Characters: null, Garage: null, Penalties: "football", Boxing: "boxing",
      Bowling: "bowling", Dodgeball: "dodgeball",
    }[next] as Sport | null;
    setMode(next);
    setView({
      ...view,
      selected: first,
      pair: [first, second],
      duo: false,
      players: original ? { ...players, [original]: { ...players[original], gear: original } } : players,
    });
  }
  function edit(delta: Partial<Settings>) {
    setView({ ...view, players: { ...players, [selected]: { ...current, ...delta } } });
  }
  useEffect(() => {
    let active = true;
    import("./stage")
      .then(({ createStage }) => {
        if (!active) return;
        let instance: ReturnType<typeof createStage>;
        try {
          instance = createStage(canvas.current!, initial);
        } catch {
          setError("The 3D viewer needs WebGL 2. Try enabling hardware acceleration and reload.");
          return;
        }
        stage.current = instance;
        setJoints(instance.joints);
      })
      .catch(() => {
        if (active) setError("Could not load the studio. Please reload.");
      });
    return () => {
      active = false;
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);
  useEffect(() => {
    stage.current?.update(view);
  }, [view, joints]);
  const angles = current.offsets[joint] ?? [0, 0, 0];
  async function download() {
    setSaving(true);
    try {
      await stage.current?.download();
    } catch {
      setError("Could not export the model. Please retry.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <main className="studio" data-mode={mode}>
      <header>
        <Link href="/" aria-label="Arcade home">
          <i />
          Arcade
        </Link>
        <h1>Character studio</h1>
        <div className="modes" role="group" aria-label="Studio">
          {(Object.keys(groups) as Mode[]).map((group) => (
            <button key={group} aria-pressed={mode === group} onClick={() => switchMode(group)}>
              {group}
            </button>
          ))}
        </div>
        <button
          className="save"
          title="Export the selected robot and its current motion"
          disabled={!joints.length || saving}
          onClick={download}
        >
          <Download size={17} />
          {saving ? "Saving…" : "Export GLB"}
        </button>
      </header>
      <div className="workbench">
        <section className="viewer" aria-label="3D preview">
          <div className="tools3d">
            <button aria-pressed={duo} onClick={() => setView({ ...view, duo: !duo })}>
              <Users size={17} /> Compare
            </button>
            <div>
              {garage && (
                <button title="Chase view" aria-label="Chase view" onClick={() => stage.current?.reset(true)}>
                  <Move3d />
                </button>
              )}
              <button aria-label="Zoom out" onClick={() => stage.current?.zoom(1.15)}>
                <Minus />
              </button>
              <button aria-label="Reset camera" onClick={() => stage.current?.reset()}>
                <Focus />
              </button>
              <button aria-label="Zoom in" onClick={() => stage.current?.zoom(0.85)}>
                <Plus />
              </button>
            </div>
          </div>
          <div className="render">
            <strong className={duo ? "pair" : ""} aria-hidden="true">
              {duo ? pair.map((s) => players[s].number).join(" ") : current.number}
            </strong>
            <canvas
              ref={canvas}
              data-loaded={joints.length > 0 || undefined}
              aria-label={duo ? pair.map((s) => players[s].name).join(" and ") : current.name}
            />
            {error && <p role="alert">{error}</p>}
          </div>
          <p className="hint">
            <Move3d size={17} /> Drag to orbit · Scroll or pinch to zoom
          </p>
          <div className={garage ? "roster grid-karts" : "roster"}>
            {groups[mode].map((s) => (
              <button
                key={s}
                data-kart={garage ? s : undefined}
                aria-label={roster[s].name + " #" + players[s].number}
                title={roster[s].name + " #" + players[s].number}
                aria-pressed={s === selected}
                data-partner={duo && pair.includes(s) && s !== selected}
                onClick={() => choose(s)}
              >
                <Image unoptimized={garage} alt="" src={(garage ? "/karts/" : "/players/") + s + ".webp"} width={68} height={72} />
                <span>
                  {roster[s].name}
                  <small>#{players[s].number}</small>
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className="editor" aria-label="Edit selected character">
          <div className="title">
            <h2>
              {current.name} <span>#{current.number}</span>
            </h2>
            <button
              onClick={() => edit(defaults(selected))}
              title="Reset character"
              aria-label="Reset character"
            >
              <RotateCcw size={18} />
            </button>
          </div>
          <fieldset>
            <legend>Shell colour</legend>
            <div className="palette">
              {Object.entries(palette).map(
                ([name, hex]) => (
                  <button
                    key={hex}
                    style={{ background: hex }}
                    aria-label={name}
                    title={name}
                    aria-pressed={current.color === hex}
                    onClick={() => edit({ color: hex })}
                  >
                    {current.color === hex && (
                      <Check
                        size={18}
                        color={
                          hex === karts.carbon.color || hex === fighters.bandit.color ? "white" : undefined
                        }
                      />
                    )}
                  </button>
                ),
              )}
              <label title="Custom colour">
                <Plus size={17} />
                <input
                  aria-label="Custom colour"
                  type="color"
                  value={current.color}
                  onChange={(e) => edit({ color: e.target.value })}
                />
              </label>
            </div>
          </fieldset>
          <div className="fields">
            <label>
              Number
              <input
                type="text"
                inputMode="numeric"
                maxLength={2}
                value={current.number}
                onChange={(e) => edit({ number: e.target.value.replace(/\D/g, "") })}
                onBlur={() => edit({ number: current.number.padStart(2, "0") })}
              />
            </label>
            {mode === "Dodgeball" ? (
              <label>
                Signature play
                <button className="signature" onClick={() => playSport({ courtMove: signaturePlay })}>
                  <Play size={14} /> {signaturePlay}
                </button>
              </label>
            ) : mode === "Bowling" ? (
              <label>
                Signature roll
                <button className="signature" onClick={() => playSport({ delivery: signatureRoll })}>
                  <Play size={14} /> {signatureRoll}
                </button>
              </label>
            ) : mode === "Penalties" ? (
              <label>
                Position
                <input type="text" readOnly value={isKeeper(selected) ? "Goalkeeper" : "Striker"} />
              </label>
            ) : mode === "Boxing" ? (
              <label>
                Signature move
                <button className="signature" onClick={() => playMotion("Action")}>
                  <Play size={14} /> {isFighter(selected) ? fighters[selected].move : "Jab"}
                </button>
              </label>
            ) : garage ? (
              <label>
                Kart
                <input type="text" readOnly value={karts[selected].style} />
              </label>
            ) : (
              <label>
                Equipment
                <Dropdown<Sport | "none">
                  label="Equipment"
                  value={current.gear}
                  onChange={gear => edit({ gear })}
                  options={[
                    { value: "racing", label: "Steering wheel" },
                    { value: "boxing", label: "Boxing gloves" },
                    { value: "football", label: "Football" },
                    { value: "bowling", label: "Bowling ball" },
                    { value: "dodgeball", label: "Dodgeball" },
                    { value: "wave", label: "Open hand" },
                    { value: "none", label: "No gear" },
                  ]}
                />
              </label>
            )}
          </div>
          <fieldset>
            <legend>Expression</legend>
            <Choices
              label="Expression"
              values={["Calm", "Focused", "Happy", "Surprised"] as const}
              value={current.face}
              onChange={(face) => edit({ face })}
            />
          </fieldset>
          <fieldset>
            <legend>Motion</legend>
            <button className="pause" onClick={() => setView({ ...view, paused: !view.paused })}>
              {view.paused ? <Play /> : <Pause />}
              {view.paused ? "Resume" : "Pause"}
            </button>
            <Choices
              label="Motion"
              values={["Portrait", "Idle", "Action", "Wave"] as const}
              value={current.motion}
              onChange={(motion) => playMotion(motion)}
            />
            <fieldset className="victory-moves">
              <legend>Victory celebrations</legend>
              <Choices
                label="Victory celebrations"
                values={celebrations}
                value={current.motion}
                onChange={(motion) => playMotion(motion)}
              />
            </fieldset>
            {mode === "Dodgeball" && (
              <div className="fight-controls">
                {([["Throws", throws], ["Defense", defenses]] as const).map(([label, list]) => (
                  <fieldset key={label}>
                    <legend>{label}</legend>
                    <Choices
                      label={label}
                      values={list}
                      value={current.courtMove}
                      onChange={(courtMove) => playSport({ courtMove })}
                    />
                  </fieldset>
                ))}
              </div>
            )}
            {mode === "Bowling" && (
              <div className="fight-controls">
                <fieldset>
                  <legend>Delivery</legend>
                  <Choices
                    label="Bowling delivery"
                    values={deliveries}
                    value={current.delivery}
                    onChange={(delivery) => playSport({ delivery })}
                  />
                </fieldset>
              </div>
            )}
            {mode === "Penalties" && (
              <div className="fight-controls">
                <fieldset>
                  <legend>{isKeeper(selected) ? "Save" : "Penalty style"}</legend>
                  <Choices
                    label="Penalty action"
                    values={isKeeper(selected) ? saves : shots}
                    value={current.penalty ?? "Power"}
                    onChange={(penalty) => playSport({ penalty })}
                  />
                </fieldset>
              </div>
            )}
            {mode === "Boxing" && (
              <div className="fight-controls">
                {([["Boxing moves", moves], ["Arcade moves", arcadeMoves]] as const).map(([label, list]) => (
                  <fieldset key={label}>
                    <legend>{label}</legend>
                    <Choices
                      label={label}
                      values={list}
                      value={current.motion === "Action" ? current.move : "Signature"}
                      onChange={(move) => playMotion("Action", move)}
                    />
                  </fieldset>
                ))}
                <div className="stance-title">
                  Stance
                  <button onClick={() => edit({ stance: { ...neutralStance } })}>Reset stance</button>
                </div>
                {(["lean", "twist", "crouch"] as const).map((key) => {
                  const limit = key === "lean" ? 20 : key === "twist" ? 30 : 100;
                  return (
                    <label key={key}>
                      {key}
                      <input
                        type="range"
                        min={key === "crouch" ? 0 : -limit}
                        max={limit}
                        value={current.stance[key]}
                        onChange={(e) => edit({
                          motion: current.motion === "Action" ? "Action" : "Idle",
                          stance: { ...current.stance, [key]: e.target.valueAsNumber },
                        })}
                      />
                      <output>{current.stance[key]}{key === "crouch" ? "%" : "°"}</output>
                    </label>
                  );
                })}
              </div>
            )}
            {garage && (
              <div className="steer">
                <label htmlFor="steering">Steer</label>
                <input
                  id="steering"
                  type="range"
                  min="-100"
                  max="100"
                  value={-current.steering * 100}
                  onChange={(e) =>
                    edit({
                      steering: -Number(e.target.value) / 100,
                      motion: current.motion === "Action" ? "Portrait" : current.motion,
                    })
                  }
                />
                <button onClick={() => edit({ steering: 0, motion: "Portrait" })}>Centre</button>
              </div>
            )}
            {current.motion === "Wave" && current.gear === "racing" && (
              <small>Wheel hidden while waving</small>
            )}
          </fieldset>
          <fieldset>
            <legend>Lighting</legend>
            <Choices
              label="Lighting"
              values={["Studio", "Soft", "Rim"] as const}
              value={view.light}
              onChange={(light) => setView({ ...view, light })}
            />
          </fieldset>
          <details>
            <summary>
              Adjust joints <ChevronDown size={16} />
            </summary>
            <Dropdown label="Joint" value={joint} onChange={setJoint}
              options={joints.map(value => ({ value, label: value.replace(/([a-z])([A-Z])/g, "$1 $2") }))} />
            {["X", "Y", "Z"].map((axis, i) => (
              <label key={axis}>
                {axis}
                <input
                  type="range"
                  min="-180"
                  max="180"
                  value={angles[i]}
                  onChange={(e) => {
                    const change: Angles = [...angles];
                    change[i] = +e.target.value;
                    edit({ offsets: { ...current.offsets, [joint]: change } });
                  }}
                />
                <output>{angles[i]}°</output>
              </label>
            ))}
            <button onClick={() => edit({ offsets: {} })}>Reset all joints</button>
          </details>
        </section>
      </div>
    </main>
  );
}
