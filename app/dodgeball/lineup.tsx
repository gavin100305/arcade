import { court, isCourtPlayer } from "../characters/dodgeball";
import type { Seat } from "@/lib/pairing/lobby";

export function Entrance({ shot, players }: { shot: number; players: Seat[] }) {
  const red = shot % 2 === 0;
  function name(i: number) {
    const p = players[i],
      bot = p?.bot;
    const number = bot && isCourtPlayer(bot) ? court[bot].number : "24";
    return (
      <span key={i} data-red={i >= 2}>
        <b>{number}</b>
        <strong>{p?.name ?? "Player " + (i + 1)}</strong>
        <i>P{i + 1}</i>
      </span>
    );
  }
  return (
    <aside className="db-intro" key={shot} data-red={red}>
      {shot === 0 ? (
        <h1>
          Arcade <em>Dodgeball</em>
        </h1>
      ) : shot < 3 ? (
        <h2>{red ? "Crimson" : "Gold"}</h2>
      ) : shot < 5 ? (
        <div>{(red ? [2, 3] : [1, 0]).map(name)}</div>
      ) : shot < 8 ? (
        <div className="db-vs">
          {name(shot === 7 ? 1 : 0)}
          <em>VS</em>
          {name(shot === 7 ? 3 : 2)}
        </div>
      ) : null}
    </aside>
  );
}
