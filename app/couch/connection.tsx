import { onTV } from "../tv/graphics";
import { TVLinks } from "../tv/links";
import { Check, Laptop, Radio, Smartphone } from "lucide-react";
import type { Seat } from "@/lib/pairing/lobby";
import { Portrait } from "../profile/profile";
import { ResumeCount } from "./resume";
import "./board.css";
import "./connection.css";

type Participant = Pick<Seat,"name" | "bot" | "id" | "screen">;

export function LinkRows({ players, stages }: { players: Participant[]; stages: string[] }) {
  return <div className="link-rows">
    {players.map((player,i) => {
      const stage = stages[i];
      const ready = stage === "Connected" || stage === "Via server";
      return <div key={player.id} data-linked={ready}>
        <span>{player.bot ? <Portrait id={player.bot}/> : <Smartphone/>}</span>
        <strong>{player.name}</strong>
        <b>{ready ? <Check/> : <Radio/>}{stage}</b>
      </div>;
    })}
  </div>;
}

// The host reports the first missing input. Don't imply that every other player is connected.
export function Connection({ reason, players, game, stages }: { stages?:string[]; reason: string; players: Seat[]; game: string }) {
  const count = /^Ready in ([123])$/.exec(reason);
  if (count) return <ResumeCount beat={Number(count[1])}/>;
  if (onTV()) return <div className="link-curtain"><TVLinks game={game} players={players} stages={stages ?? []}/></div>;
  const phone = /^Waiting for phone (\d+)$/.exec(reason);
  const screen = /^Waiting for screen (\d+)$/.exec(reason);
  const missing = phone ? players[Number(phone[1])-1] : undefined;
  const group = screen ? players.filter(p => !p.cpu && (p.screen ?? 1) === Number(screen[1])) : [];
  const affected = missing ? [missing] : group;
  return <div className="link-curtain">
    <section className="link-panel game-board" role="status" aria-atomic="true">
      <div className="link-kicker">{screen ? <Laptop/> : <Smartphone/>}{game}</div>
      <h2>{missing ? "Waiting for a phone" : screen ? reason : "Connecting players"}</h2>
      <p>{screen ? "Keep the game open on that laptop. Play continues automatically when it reconnects."
        : missing ? "Open the controller on this phone. If it’s offline, tap Retry there."
        : "Keep Arcade open on each device while we check the connection."}</p>
      {affected.length > 0 && <LinkRows players={affected} stages={affected.map(() => "Linking")}/>}
    </section>
  </div>;
}
