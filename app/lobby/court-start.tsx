import { useState } from "react";
import { Bot, Check, Gamepad2, Trophy, Zap } from "lucide-react";
import { courtReserves } from "@/lib/pairing/dodgeball";
import { teamNames, type Seat } from "@/lib/pairing/lobby";
import { Portrait } from "../profile/profile";
import { levels, type Difficulty } from "../track/opponents";
import { Modal } from "./feedback";
import "./court-start.css";

const styles = {
  Rookie: { icon: Gamepad2, text: "Slower reactions and wider throws" },
  Pro: { icon: Zap, text: "Quick catches and active passing" },
  Champion: { icon: Trophy, text: "Sharp defense and throws that lead the target" },
};

type Props = {
  players: Seat[];
  ready: number;
  busy: boolean;
  offline: boolean;
  error: string;
  start: (cpuLevel?: Difficulty, cpuCount?: number) => void;
};

export function CourtStart({ players, ready, busy, offline, error, start }: Props) {
  const [show, setShow] = useState(false);
  const [level, choose] = useState<Difficulty>("Pro");
  if (players.length < 2) return <small>Add one more player to play with CPUs</small>;
  if (players.length === 4) return ready === 4 ? (
    <button className="start-race" disabled={busy || offline} onClick={() => start()}>Start match</button>
  ) : null;

  const reserves = courtReserves(players);
  if (!reserves.length) return null;
  const lineup: Seat[] = [...players, ...reserves.map(p => ({...p, id: p.bot, color: "", cpu: true}))];
  const missing = players.length - ready;
  return <>
    <button className="start-race" disabled={busy || offline} aria-haspopup="dialog" onClick={() => setShow(true)}>
      <Bot size={18}/> Play with {reserves.length === 1 ? "1 CPU" : "2 CPUs"}
    </button>
    {show && <Modal title="Complete the teams" busy={busy} close={() => setShow(false)}>
      <div className="court-reserves">
        <div className="court-pairs">
          {teamNames.map(team => <section key={team} data-team={team}>
            <h3>{team}</h3>
            {lineup.filter(p => p.team === team).map(p => <div key={p.id}>
              <Portrait id={p.bot ?? "wave"} />
              <span title={p.name}>{p.name}</span>
              {p.cpu ? <Bot aria-label="CPU"/> : p.ready ? <Check aria-label="Ready"/> : null}
            </div>)}
          </section>)}
        </div>
        <fieldset disabled={busy}>
          <legend>CPU difficulty</legend>
          {levels.map(option => {
            const Icon = styles[option].icon;
            return <button key={option} aria-pressed={level === option} onClick={() => choose(option)}>
              <Icon size={19}/>{option}
            </button>;
          })}
        </fieldset>
        <p>{styles[level].text}</p>
        <button className="play" disabled={busy || offline || missing > 0} onClick={() => start(level, reserves.length)}>
          {offline ? "Reconnecting…" : missing ? `Waiting for ${missing} to ready up` : "Start match"}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </Modal>}
  </>;
}
