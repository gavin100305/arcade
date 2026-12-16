"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Crown, Dices, Flame, Gamepad2, Star, Zap } from "lucide-react";
import { Dropdown } from "../dropdown";
import { Badge, Portrait, useGuest } from "./profile";
import {
  avatarName, colours, createGuest, emptyDraft, faces, frames, games, loadGuest,
  nickname, ready, saveGuest, scenes, teams, titles, validName, type Avatar, type Draft, type Guest,
} from "./guest";
import { readRuns } from "./runs";
import { Playfield } from "../playfield";
import "../landing.css";
import "./profile.css";

const titleIcons = { Rookie: Star, Speedster: Zap, Hotshot: Flame, Wildcard: Dices, Captain: Crown };
const titleOptions = titles.map(value => ({ value, label: value, icon: titleIcons[value] }));

const steps = ["Player", "Style", "Game picks"];
const headings = ["Who’s playing?", "Make it yours.", "Pick your team."];

const collections = {
  Featured: ["wave", "bolt", "lucky", "volley", "pinny", "orbit"],
  ...teams,
} as const;
const categories = ["Featured", ...games] as const;

function AvatarPicker({ selected, choose }: { selected?: Avatar; choose: (id: Avatar) => void }) {
  const [active, setActive] = useState(() => {
    const index = categories.findIndex(category => collections[category].some(id => id === selected));
    return Math.max(0, index);
  });

  return (
    <div className="avatar-picker">
      <div className="avatar-tabs" role="tablist" aria-label="Avatar collections">
        {categories.map((category, i) => (
          <button key={category} role="tab" id={`tab-${category}`} aria-controls={`panel-${category}`}
            aria-selected={active === i} tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={event => {
              const count = categories.length;
              let next;
              switch (event.key) {
                case "ArrowRight": next = (i + 1) % count; break;
                case "ArrowLeft": next = (i + count - 1) % count; break;
                case "Home": next = 0; break;
                case "End": next = count - 1; break;
                default: return;
              }
              event.preventDefault();
              setActive(next);
              document.getElementById(`tab-${categories[next]}`)?.focus();
            }}>
            {category}
          </button>
        ))}
      </div>
      {categories.map((category, i) => (
        <div key={category} role="tabpanel" id={`panel-${category}`} aria-labelledby={`tab-${category}`} hidden={active !== i}>
          {active === i && <div className="avatar-grid">
            {collections[category].map(id => (
              <button key={id} aria-pressed={id === selected} onClick={() => choose(id)}>
                <span className="avatar-tile">
                  <Portrait id={id} />
                  {id === selected && <Check size={19} aria-hidden />}
                </span>
                {avatarName(id)}
              </button>
            ))}
          </div>}
        </div>
      ))}
    </div>
  );
}

function Editor({ guest }: { guest: Guest | null }) {
  const router = useRouter();
  const [original] = useState(guest);
  const [draft, setDraft] = useState<Draft>(() => original?.confirmed ? original : emptyDraft());
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [play] = useState(() => new URLSearchParams(location.search).get("play") === "1");
  const [runs] = useState(() => original && readRuns(original.id));
  const stale = JSON.stringify(guest) !== JSON.stringify(original);
  const named = validName(draft.username);
  const identity = named && !!draft.avatar;
  const complete = ready(draft);
  const change = (patch: Partial<Draft>) => setDraft(current => ({ ...current, ...patch }));
  function go(index: number) {
    setStep(index);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function save() {
    if (!complete || stale) return;
    if (JSON.stringify(loadGuest()) !== JSON.stringify(original)) {
      setError("Your profile changed. Reload this page to edit the latest version.");
      return;
    }
    if (!saveGuest(createGuest(draft, original))) {
      setError("Couldn’t save on this browser. Allow local storage and try again.");
      return;
    }
    router.replace(play ? "/?play=1" : "/");
  }
  function roster(ids: readonly Avatar[], selected: Avatar | undefined, choose: (id: Avatar) => void) {
    return <div className="bot-picker">
      {ids.map(id => <button key={id} aria-label={avatarName(id)} title={avatarName(id)}
        aria-pressed={id === selected} onClick={() => choose(id)}>
        <Portrait id={id} />
        {id === selected && <Check size={17} aria-hidden />}
      </button>)}
    </div>;
  }
  const missing = !named ? "Enter a name" : !draft.avatar ? "Choose a bot" : !draft.background ? "Pick a background"
    : !draft.expression ? "Choose an expression" : !draft.frame ? "Pick a frame" : !draft.color ? "Pick a colour"
    : !draft.title ? "Pick a title" : "";
  return <>
    <nav className="setup-steps" aria-label="Profile sections">
      {steps.map((label, i) => <button key={label} aria-current={i === step ? "step" : undefined}
        disabled={i === 1 ? !identity : i === 2 && !complete} onClick={() => go(i)}>
        <span>{i < step ? <Check size={16} /> : i + 1}</span>{label}
      </button>)}
    </nav>
    <main className="setup-content">
      <aside className="player-preview">
        <Badge guest={draft} />
        <div>
          <strong>{draft.color && <i style={{ background: colours[draft.color] }} />}{draft.username.trim() || "Your name"}</strong>
          <p>{[draft.title, draft.avatar ? avatarName(draft.avatar) : "Choose a bot"].filter(Boolean).join(" · ")}</p>
          {original?.confirmed && <small>#{String(parseInt(original.id.slice(-6), 16) % 10000).padStart(4,"0")} · Joined {new Date(original.createdAt).toLocaleDateString(undefined,{month:"short",year:"numeric"})}</small>}
        </div>
        {!!runs?.total && <details>
          <summary>Lane dodge · {runs.total} {runs.total === 1 ? "run" : "runs"}</summary>
          <p>Best {runs.best}/10 · Wins {runs.wins} · Streak {runs.streak}</p>
          <small>Last scores · {runs.recent.join(" · ")}</small>
        </details>}
      </aside>
      <section className="setup-form">
        <h1>{headings[step]}</h1>
        {step === 0 && <>
          {original && !original.confirmed && !draft.id &&
            <button className="recover" onClick={() => setDraft(original)}>Use previous profile · {original.username}</button>}
          <label htmlFor="guest-name">Username</label>
          <div className="name-field">
            <input id="guest-name" placeholder="Enter your name" autoComplete="off" spellCheck={false}
              aria-invalid={!!draft.username && !named} value={draft.username}
              onChange={e => change({ username: e.target.value })}
              onKeyDown={e => { if (identity && e.key === "Enter" && !e.nativeEvent.isComposing) go(1); }} />
            <button title="Suggest a name" aria-label="Suggest a name" onClick={() => change({ username: nickname() })}><Dices /></button>
          </div>
          {!!draft.username && !named && <p role="alert">Use 1–24 characters for your name.</p>}
          <h3>Choose your avatar <span>{draft.avatar && avatarName(draft.avatar)}</span></h3>
          <AvatarPicker key={draft.id} selected={draft.avatar} choose={avatar => change({ avatar })} />
        </>}
        {step === 1 && <>
          <h3>Background</h3>
          <div className="scene-choices">
            {scenes.map(background => <button key={background} aria-pressed={background === draft.background}
              onClick={() => change({ background })}>
              <span data-scene={background}>{draft.avatar && <Portrait id={draft.avatar} face={draft.expression} />}</span>
              {background}
            </button>)}
          </div>
          <div className="style-row">
            <div>
              <h3>Expression</h3>
              <div className="face-choices">
                {faces.map(expression => <button key={expression} aria-pressed={expression === draft.expression}
                  onClick={() => change({ expression })}>
                  {draft.avatar && <Portrait id={draft.avatar} face={expression} />}{expression}
                </button>)}
              </div>
            </div>
            <div>
              <h3>Frame</h3>
              <div className="frame-choices">
                {frames.map(frame => <button key={frame} aria-pressed={frame === draft.frame}
                  onClick={() => change({ frame })}><Badge guest={{...draft, frame}} />{frame}</button>)}
              </div>
            </div>
          </div>
          <div className="style-row">
            <div><h3>Player colour</h3>
              <div className="colour-choices">
                {(Object.keys(colours) as Guest["color"][]).map(color => <button key={color}
                  style={{ background: colours[color] }} aria-pressed={color === draft.color} aria-label={color}
                  onClick={() => change({ color })}>{color === draft.color && <Check size={18} />}</button>)}
              </div>
            </div>
            <label>Title
              <Dropdown label="Title" placeholder="Choose title" options={titleOptions}
                value={draft.title} onChange={title => change({ title })} />
            </label>
          </div>
        </>}
        {step === 2 && <>
          <p>Optional favourites for each game. Your profile avatar stays the same.</p>
          {games.map(game => <div className="game-pick" key={game}>
            <h3>{game}<span>{draft.favourites[game] ? avatarName(draft.favourites[game]) : "No pick"}</span></h3>
            {roster(teams[game], draft.favourites[game], id => change({
              favourites: { ...draft.favourites, [game]: draft.favourites[game] === id ? undefined : id },
            }))}
          </div>)}
        </>}
        {(error || stale) && <p role="alert">{stale ? "Profile changed in another tab. Reload to continue." : error}</p>}
        <div className="setup-actions">
          {step > 0 ? <button onClick={() => go(step - 1)}><ArrowLeft size={17} /> Back</button> : <Link href="/">Cancel</Link>}
          {step < 2 && (!original?.confirmed || !complete) && <small>{step === 0 && identity ? "" : missing}</small>}
          {original?.confirmed && step < 2 && <button disabled={!complete || stale} onClick={save}>Save profile</button>}
          {step < 2 ? <button className="play" disabled={step === 0 ? !identity : !complete} onClick={() => go(step + 1)}>
            Next <ArrowRight /></button> :
            <button className="play" disabled={!complete || stale} onClick={save}>
              {play && <Gamepad2 />}{play ? "Save & play" : "Save profile"}
            </button>}
        </div>
      </section>
    </main>
  </>;
}

export default function ProfilePage() {
  const guest = useGuest();
  return <div className="landing setup">
    <Playfield />
    <header className="setup-header">
      <Link href="/" className="wordmark"><span className="bot-mark" aria-hidden><i /></span>Arcade</Link>
      <Link href="/"><ArrowLeft size={17} /> Back home</Link>
    </header>
    {guest !== undefined && <Editor guest={guest} />}
  </div>;
}
