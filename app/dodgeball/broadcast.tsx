import { Portrait } from "../profile/profile";
import { RotateCcw, Play } from "lucide-react";
import type { Seat } from "@/lib/pairing/lobby";
import type { Rally } from "./rally";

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
