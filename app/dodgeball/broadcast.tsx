import { Portrait } from "../profile/profile";
import { RotateCcw, Play } from "lucide-react";
import type { Seat } from "@/lib/pairing/lobby";
import type { Rally } from "./rally";

export function lastPlay() {
  const clip: Rally[] = [];
  let final = false;
  return {
    record(s: Rally) {
      if (final) return;
      if (s.phase === "finished") final = true;
      else if (s.phase !== "play") {
        clip.length = 0;
        return;
      }
      const prev = clip.at(-1);
      if (prev && (s.round !== prev.round || s.sudden !== prev.sudden || s.tick - prev.tick > 12))
        clip.length = 0;
      else if (prev && !final && s.tick - prev.tick < 2) return;
      clip.push({ ...structuredClone(s), phase: "play" });
      while (clip.length > 90 || s.tick - clip[0].tick > 168) clip.shift();
    },
    available() {
      return final && clip.length >= 5 && clip.some((f) => f.balls.some((b) => b.from >= 0));
    },
    frame(ms: number) {
      if (!clip.length || !final) return;
      const target = clip[0].tick + ms * 0.03;
      if (target > clip.at(-1)!.tick + 12) return;
      return clip.findLast((f) => f.tick <= target);
    },
  };
}

export function Results({
  s,
  players,
  rematch,
  busy,
  replay,
}: {
  s: Rally;
  players: Seat[];
  rematch?: () => void;
  busy?: boolean;
  replay?: () => void;
}) {
  return (
    <section className="db-results" data-winner={s.winner}>
      <header>
        Final score{" "}
        <b><span>Gold {s.score[0]}</span> · <span>Crimson {s.score[1]}</span></b>
      </header>
      <h1>{s.winner < 0 ? "Match drawn" : s.winner ? "Crimson win" : "Gold win"}</h1>
      <table>
        <thead>
          <tr>
            <th>Player</th>
            <th>Hits</th>
            <th>Catches</th>
            <th>Saves</th>
          </tr>
        </thead>
        <tbody>
          {s.players.map((p, i) => (
            <tr key={i}>
              <th scope="row">
                <div className="db-athlete">
                  <Portrait id={players[i]?.bot ?? "dodgeball"}/>
                  <span title={players[i]?.name}>{players[i]?.name ?? "Player " + (i + 1)}</span>
                  <i>{players[i]?.cpu ? "CPU" : "P"+(i+1)}</i>
                </div>
              </th>
              <td>{p.hits}</td>
              <td>{p.catches}</td>
              <td>{p.saves}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer>
        {replay && (
          <button onClick={replay}>
            <Play size={17} />
            Last play
          </button>
        )}
        {rematch ? (
          <button disabled={busy} onClick={rematch}>
            <RotateCcw size={17} />
            Rematch
          </button>
        ) : (
          <span>Waiting for host</span>
        )}
      </footer>
    </section>
  );
}
