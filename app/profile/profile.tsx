"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Dices, UserRound, X } from "lucide-react";
import {
  avatarName, avatars, colours, faces, frames, games, loadGuest, nickname, parseGuest, saveGuest,
  scenes, storageKey, teams, titles, validName, type Avatar, type Game, type Guest,
} from "./guest";
import { readRuns } from "./runs";
import "./profile.css";

function Portrait({ id, face = "Calm" }: { id: Avatar; face?: Guest["expression"] }) {
  return <Image unoptimized width={384} height={384} draggable={false} alt=""
    src={`/avatars/${id}-${face.toLowerCase()}.webp`} />;
}

function Badge({ guest }: { guest: Guest }) {
  return (
    <span className="guest-badge" data-frame={guest.frame} aria-hidden="true">
      <span data-scene={guest.background}>
        <Portrait key={guest.avatar + guest.expression} id={guest.avatar} face={guest.expression} />
      </span>
    </span>
  );
}

const sections = ["Avatar", "Style", "Game picks"] as const;
function Editor({ guest, persisted, dismiss, save, tick }: {
  guest: Guest; persisted: boolean; dismiss: () => void; save: (profile: Guest) => void; tick: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(guest);
  const [runs] = useState(() => readRuns(guest.id));
  const [original] = useState(guest);
  const stale = original !== guest;
  const [section, setSection] = useState<(typeof sections)[number]>("Avatar");
  const [game, setGame] = useState<Game>("Racing");
  const valid = validName(draft.username);
  const tag = String(parseInt(draft.id.slice(-6), 16) % 10000).padStart(4, "0");
  const change = (patch: Partial<Guest>) => {
    setDraft({ ...draft, ...patch });
    tick();
  };

  useEffect(() => {
    const dialog = panel.current!;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);

  function roster(ids: readonly Avatar[], selected: Avatar, choose: (id: Avatar) => void) {
    return <div className="guest-grid">
      {ids.map(id => (
        <button key={id} aria-label={avatarName(id)} title={avatarName(id)} aria-pressed={id === selected}
          onClick={() => choose(id)}>
          <Portrait id={id} />
          {id === selected && <Check size={16} aria-hidden />}
        </button>
      ))}
    </div>;
  }

  return (
    <dialog ref={panel} className="guest-editor" aria-labelledby="profile-heading" onCancel={dismiss}
      onClick={event => { if (event.target === panel.current) dismiss(); }}>
      <div className="guest-layout">
        <div className="guest-heading">
          <h2 id="profile-heading">Player profile</h2>
          <button aria-label="Close profile" onClick={dismiss}><X size={21} /></button>
        </div>
        <div className="guest-body">
          <div className="guest-info">
            <div className="guest-preview">
              <Badge guest={draft} />
              <div>
                <strong><i style={{ background: colours[draft.color] }} />{draft.username.trim() || "Guest"}</strong>
                <p>{draft.title} · #{tag}</p>
                <small>Joined {new Date(draft.createdAt).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</small>
              </div>
            </div>
            <label htmlFor="guest-name">Username</label>
            <div className="guest-name">
              <input id="guest-name" value={draft.username} autoComplete="off" spellCheck={false}
                aria-invalid={!valid} onChange={e => setDraft({ ...draft, username: e.target.value })}
                onKeyDown={e => { if (valid && !stale && e.key === "Enter" && !e.nativeEvent.isComposing) save(draft); }} />
              <button title="Random name" aria-label="Random name" onClick={() => {
                let username = nickname();
                if (username === draft.username) username = username === "TurboToast" ? "MiniRocket" : "TurboToast";
                change({ username });
              }}><Dices size={21} /></button>
            </div>
            {!valid && <p role="alert">Enter a name with 1–24 characters.</p>}
          </div>
          <div className="guest-custom">
            <div className="guest-options" role="group" aria-label="Profile sections">
              {sections.map(label => <button key={label} aria-pressed={label === section} onClick={() => {
                setSection(label); tick();
              }}>{label}</button>)}
            </div>
            {section === "Avatar" && <>
              <h3>Choose your avatar <span>{avatarName(draft.avatar)}</span></h3>
              {roster(avatars, draft.avatar, avatar => change({ avatar }))}
              <h3>Expression</h3>
              <div className="guest-options">
                {faces.map(expression => <button key={expression} aria-pressed={expression === draft.expression}
                  onClick={() => change({ expression })}>{expression}</button>)}
              </div>
            </>}
            {section === "Style" && <>
              <h3>Background</h3>
              <div className="guest-scenes">
                {scenes.map(background => <button key={background} aria-pressed={background === draft.background}
                  onClick={() => change({ background })}><span data-scene={background} />{background}</button>)}
              </div>
              <h3>Frame</h3>
              <div className="guest-options">
                {frames.map(frame => <button key={frame} aria-pressed={frame === draft.frame}
                  onClick={() => change({ frame })}>{frame}</button>)}
              </div>
              <div className="guest-style">
                <div>
                  <h3>Player colour</h3>
                  <div className="guest-colours">
                    {(Object.keys(colours) as Guest["color"][]).map(color => <button key={color}
                      style={{ background: colours[color] }} aria-pressed={color === draft.color} aria-label={color}
                      onClick={() => change({ color })}>{color === draft.color && <Check size={16} />}</button>)}
                  </div>
                </div>
                <label>Title
                  <select value={draft.title} onChange={e => change({ title: e.target.value as Guest["title"] })}>
                    {titles.map(title => <option key={title}>{title}</option>)}
                  </select>
                </label>
              </div>
            </>}
            {section === "Game picks" && <>
              <h3>Favourite characters</h3>
              <p>Pick a favourite for each game. Your profile avatar stays the same.</p>
              <div className="guest-games">
                {games.map(item => <button key={item} aria-pressed={game === item} onClick={() => setGame(item)}>
                  <Portrait id={draft.favourites[item]} />
                  {item}<span>{avatarName(draft.favourites[item])}</span><ChevronDown size={16} />
                </button>)}
              </div>
              <h3>{game}</h3>
              {roster(teams[game], draft.favourites[game], id => change({ favourites: { ...draft.favourites, [game]: id } }))}
            </>}
          </div>
          <details className="guest-record">
            <summary>Lane dodge <span>{runs.total} {runs.total === 1 ? "run" : "runs"}</span></summary>
            {runs.total ? <>
              <dl>
                <div><dt>Best</dt><dd>{runs.best}/10</dd></div>
                <div><dt>Wins</dt><dd>{runs.wins}</dd></div>
                <div><dt>Streak</dt><dd>{runs.streak}</dd></div>
              </dl>
              <small>Last scores · {runs.recent.join(" · ")}</small>
            </> : <p>Finish a solo run to see your scores here.</p>}
          </details>
        </div>
        <div className="guest-bottom">
          <small role="status">{!persisted ? "Storage blocked. Changes last only on this page." :
            stale ? "Profile changed in another tab. Reopen to edit." : "Guest profile · Saved on this browser"}</small>
          <button className="guest-cancel" onClick={dismiss}>Cancel</button>
          <button className="play" disabled={!valid || stale} onClick={() => save(draft)}>Save profile</button>
        </div>
      </div>
    </dialog>
  );
}

export function Profile({ tick }: { tick: () => void }) {
  const [state, setState] = useState<ReturnType<typeof loadGuest> | null>(null);
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    function sync() { setState(loadGuest()); }
    function update(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== null) return;
      const guest = parseGuest(event.newValue);
      if (guest) setState({ guest, persisted: true });
      else sync();
    }
    sync();
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);
  return <>
    <span role="status" className="sr-only">{notice}</span>
    <button className="guest-trigger" aria-label="Player profile" aria-haspopup="dialog" disabled={!state}
      title={state?.guest.username} onClick={() => { tick(); setOpen(true); }}>
      {state ? <Badge guest={state.guest} /> : <UserRound />}
    </button>
    {open && state && <Editor {...state} tick={tick} dismiss={() => setOpen(false)} save={draft => {
      const guest = { ...draft, username: draft.username.trim() };
      const persisted = saveGuest(guest);
      setState({ guest, persisted });
      setNotice(persisted ? "Profile saved" : "Profile updated for this page only");
      setOpen(false);
      tick();
    }} />}
  </>;
}
