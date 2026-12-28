"use client";
import { createPortal } from "react-dom";
import { useRef, useEffect, useState } from "react";
import type { Network } from "../boxing/network";
import { lastPlay } from "./last-play";
import { Results } from "./broadcast";
import { courtSound } from "./audio";
import { Entrance } from "./lineup";
import { introTime, shotAt } from "./intro";
import { cpu } from "./ai";
import type { Difficulty } from "../track/opponents";
import { match } from "./match";
import type { Athlete } from "./stage";
import { avatarName, teams } from "../profile/guest";
import { display } from "./display";
import { clock, rally, step, carrying, type Rally } from "./rally";
import { drill, keyboard, touchInput } from "./drill";
import { onTV } from "../tv/graphics";
import { Connection } from "../couch/connection";
import { connect } from "./network";
import { lineup } from "./wire";
import { Controls } from "./controller";
import { idleDisplay } from "../couch/shared";
import "./play.css";
export default function Play({
  exit,
  network,
  practiceBot,
  level = "Pro",
  rematch,
  busy,
  error,
}: {
  level?: Difficulty;
  rematch?: () => void;
  busy?: boolean;
  error?: string;
  exit: () => void;
  network?: Network;
  practiceBot?: string | null;
}) {
  const canvas = useRef<HTMLDivElement>(null),
    overlay = useRef<HTMLCanvasElement>(null),
    hud = useRef<HTMLDivElement>(null);
  const initial = useRef(network),
    link = useRef<ReturnType<typeof connect> | null>(null);
  const skip = useRef(false),
    replay = useRef(false);
  const [stages,setStages]=useState<string[]>([]);
  const [linkStatus, showLink] = useState(network ? "Connecting" : "");
  const [shot, cut] = useState(network ? 0 : -1);
  const [finished, finish] = useState<Rally>();
  const [watching, watch] = useState(false);
  const playback = useRef<number | null>(null);
  const [clip] = useState(lastPlay);
  const [touch] = useState(touchInput);
  const [tablet, show] = useState(-1),
    [info, update] = useState(() => idleDisplay("Ready"));
  const [practice] = useState(() => {
    const pick = teams.Dodgeball.find((id) => id === practiceBot) ?? "dash";
    const squad: Athlete[] = ["dash", "orbit", "ember", "tank"];
    const other = squad.indexOf(pick);
    if (other > 0) squad[other] = "dash";
    squad[0] = pick;
    return squad;
  });
  useEffect(() => {
    const n = initial.current;
    const order = lineup(n?.players ?? []);
    // A multiplayer teammate should have the same skill as a rival, even after a host reload.
    const difficulty = n?.race.cpuLevel ?? level;
    const seed = Array.from(n?.race.id ?? "").reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0), 1);
    const view = display(
      canvas.current!,
      overlay.current!,
      n ? order.map(({ p }) => teams.Dodgeball.find((id) => id === p.bot) ?? "dash") : practice,
    );
    const s = rally(),
      advance = clock();
    if (n) {
      s.phase = "intro";
      if (n.race.short) s.age = 660;
    }
    const sound = courtSound();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let current = -2;

    const net = (link.current = n ? connect(n, s, touch.sample, onTV() ? setStages : undefined) : null);
    const keys = net ? null : keyboard();
    let frame = 0,
      last = 0,
      done = 0,
      waiting = n ? "Connecting" : "",
      lastInfo = "",
      lastCatch = -100,
      tip = "";
    const index = net?.localIndex ?? 0;
    function draw(now: number) {
      const panel = hud.current;
      if (!panel) return;
      if (!last && matchMedia("(pointer:coarse)").matches && index >= 0) show(index);
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      advance(dt, (behind) => {
        const data = net?.inputs(now - behind);
        const next = data?.waiting ?? "";
        if (next !== waiting) showLink(next);
        waiting = next;
        if (net?.remote || waiting) return;
        if (data?.inputs) {
          if (s.phase === "intro" && skip.current) {
            s.age = 959;
            skip.current = false;
          }
          if (s.phase === "intro" && replay.current) {
            s.age = 0;
            replay.current = false;
          }
          match(
            s,
            data.inputs.map((u, i) =>
              order[i].p.cpu
                ? cpu(s, i, n?.race.solo && i === 1 && difficulty === "Champion" ? "Pro" : difficulty, seed, !order[i ^ 1].p.cpu)
                : u,
            ),
          );
          return;
        }
        if (done) {
          if (!--done) Object.assign(s, rally());
          return;
        }
        const command = touch.sample(keys!.sample(now - behind));
        const trainee = s.players[0];
        const wasOut = trainee.out;
        const catches = trainee.catches;
        step(s, [command, drill(s, 1), drill(s, 2), drill(s, 3)]);
        if (s.tick === 1 || trainee.catches !== catches || wasOut) lastCatch = -100;
        if (trainee.action === "catch") lastCatch = s.tick;
        if (!wasOut && trainee.out) {
          tip =
            s.tick - lastCatch > 1 && s.tick - lastCatch < 25
              ? "Catch expired · try a little later"
              : "Face the throw · catch just before impact";
        }
        if ([0, 2].some((i) => s.players[i].out && s.players[i + 1].out)) done = 120;
      });
      net?.flush();
      if (n) clip.record(s);
      if (s.phase === "finished" && !done) {
        done = 1;
        finish(structuredClone(s));
      }
      sound.update(s, !!waiting);
      const cue = s.phase === "intro" ? shotAt(introTime(s.age, reduced)) : -1;
      if (current !== cue) {
        current = cue;
        cut(cue);
      }
      const highlight = playback.current === null ? undefined : clip.frame(now - playback.current);
      if (!highlight && playback.current !== null) {
        playback.current = null;
        watch(false);
      }
      view.draw(highlight ?? s, dt);
      const p = s.players[index];
      const caption = done
        ? s.players[0].out
          ? tip
          : "Next rally"
        : s.tick - s.at < 44 && s.event
          ? s.event
          : p
            ? "P" + (index + 1) + " → P" + (p.target + 1)
            : "Dodgeball";
      const time = Math.ceil(s.remaining / 60);
      const count = s.balls
        .filter((b) => b.owner >= 0)
        .map((b) => "P" + (b.owner + 1) + " · " + Math.ceil((b.deadline - s.tick) / 60) + "s")
        .join("  ");
      const live =
        s.phase === "finished"
          ? s.winner < 0
            ? "Draw"
            : s.winner
              ? "Crimson win"
              : "Gold win"
          : s.phase === "ready"
            ? (s.sudden ? "Sudden death" : "Round " + s.round) + " · " + Math.ceil((180 - s.age) / 60)
            : s.phase === "break"
              ? s.event
              : (s.sudden ? "OT " : "") + Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
      let title =
        s.phase === "intro"
          ? waiting
          : n
            ? waiting || live
            : caption;
      let note = !n || s.phase !== "play" ? "" : (s.tick - s.at < 40 ? s.event + "  " : "") + count;

      if (n) {
        const live = String(s.phase !== "intro");
        if (panel.dataset.live !== live) panel.dataset.live = live;
        if (s.phase === "finished") {
          title = highlight ? "Last play · ½×" : "";
          note = "";
        } else if (s.phase === "play") {
          const safe = s.players.filter((p) => p.safe).map((p) => "P" + (p.i + 1) + " shield");
          const aims = order.flatMap(({ p }, i) =>
            !p.cpu && !p.paired && (p.screen ?? 1) === n.screen && !s.players[i].out
              ? ["P" + (i + 1) + " → P" + (s.players[i].target + 1)]
              : [],
          );
          const dead = s.balls.some((b) => b.dead) ? "Ball returning" : "";
          note = [...aims, note, ...safe, dead].filter(Boolean).join("   ");
        }
      }
      const scores = n && !waiting && s.phase !== "intro" && s.phase !== "finished";
      const middle = panel.children[1];
      const left = scores ? "Gold  " + s.score[0] : "";
      const right = scores ? s.score[1] + "  Crimson" : "";
      if (panel.children[0].textContent !== left) panel.children[0].textContent = left;
      if (middle.textContent !== title) middle.textContent = title;
      if (panel.children[2].textContent !== right) panel.children[2].textContent = right;
      panel.hidden = !title || !!waiting;
      if (panel.dataset.note !== note) panel.dataset.note = note;
      const target = String(s.players[0].target);
      if (panel.dataset.target !== target) panel.dataset.target = target;
      if (p) {
        const power = carrying(s, index)
          ? s.players[index ^ 1].out || carrying(s, index ^ 1)
            ? "Guard"
            : "Block"
          : "Catch";
        if (lastInfo !== power + p.target) {
          lastInfo = power + p.target;
          update({ ...idleDisplay(""), power, speed: p.target + 1 });
        }
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      net?.dispose();
      link.current = null;
      keys?.dispose();
      view.dispose();
      sound.dispose();
    };
  }, [touch, level, clip, practice]);
  useEffect(() => {
    if (network) link.current?.sync(network.race);
  }, [network]);
  return createPortal(
    <main className="db-play">
      <div ref={canvas} />
      <canvas ref={overlay} />
      {!network?.screen || network.screen === 1 ? <button onClick={exit}>Exit</button> : null}
      <div className="db-score" ref={hud} aria-label="Match score"><b/><span/><b/></div>
      {linkStatus && network && <Connection stages={stages} game="Dodgeball" players={network.players} reason={linkStatus}/>}
      {error && <small role="alert">{error}</small>}
      {linkStatus ? null : shot >= 0 ? (
        <>
          <Entrance shot={shot} players={lineup(network?.players ?? []).map((a) => a.p)} />
          {network?.screen === 1 && (
            <button
              className="db-skip"
              onClick={() => {
                skip.current = true;
              }}
            >
              Skip intro
            </button>
          )}
          {network?.screen === 1 && network.race.short && shot >= 5 && (
            <button
              style={{ top: "13%", left: "auto", right: "2%" }}
              onClick={() => {
                replay.current = true;
              }}
            >
              Full intro
            </button>
          )}
        </>
      ) : watching ? (
        <button
          className="db-end-replay"
          onClick={() => {
            playback.current = null;
            watch(false);
          }}
        >
          Back to results
        </button>
      ) : finished ? (
        <Results
          s={finished}
          players={lineup(network?.players ?? []).map((a) => a.p)}
          busy={busy}
          rematch={network?.screen === 1 ? rematch : undefined}
          replay={
            clip.available()
              ? () => {
                  playback.current = performance.now();
                  watch(true);
                }
              : undefined
          }
        />
      ) : tablet >= 0 ? (
        <Controls
          compact
          players={
            network
              ? lineup(network.players).map((o) => o.p)
              : practice.map((id) => ({ name: avatarName(id), id, color: "" }))
          }
          info={info}
          index={tablet}
          send={touch.send}
        />
      ) : (
        <small>
          {network && network.players.every((p) => p.cpu || p.paired || (p.screen ?? 1) !== network.screen) ? (
            "Controls on your phone"
          ) : (
            <>
              WASD Move · Space Throw · Z/X Aim · F Catch · G Dodge · R Cancel · Q Pass · E Target · T Style
              {network &&
                network.players.filter((p) => !p.cpu && !p.paired && (p.screen ?? 1) === network.screen)
                  .length > 1 && (
                  <>
                    <br />
                    Arrows Move · / Throw · [ ] Aim · . Catch · , Dodge · M Cancel · ; Pass · ’ Target · L Style
                  </>
                )}
            </>
          )}
        </small>
      )}
    </main>,
    document.body,
  );
}
