import { filmLength } from "./timing";
import type { Action } from "./combat";
export type Side = 0 | 1;
export type Phase =
  | "walkout"
  | "replay"
  | "intro"
  | "fight"
  | "count"
  | "break"
  | "winner";
export function round(x = -1.01) {
  return {
    x,
    z: 0,
    vx: 0,
    vz: 0,
    travel: 0,
    slip: 0,
    hp: 100,
    downs: 0,
    energy: 100,
    queued: null as Action | null,
    buffer: 0,
    stun: 0,
    action: null as Action | null,
    held: null as Action | null,
    aim: 0,
    hand: 0,
    fatigue: 0,
    elapsed: 0,
    combo: 0,
    chain: 0,
    connected: false,
    blocked: false,
    counterWindow: 0,
    countering: false,
  };
}
function totals() {
  return { thrown: 0, landed: 0, blocks: 0, downs: 0, counters: 0, best: 0 };
}
export { boutLengths as formats } from "../../lib/pairing/lobby";
export type Format = import("../../lib/pairing/lobby").BoutLength;

export function match(bestOf: Format = 3) {
  return {
    phase: "intro" as Phase,
    age: 0,
    round: 1,
    bestOf,
    seconds: 60,
    points: [0, 0],
    stats: [totals(), totals()],
    players: [round(), round(1.01)],
    down: 0 as Side,
    winner: -1,
  };
}
export type Match = ReturnType<typeof match>;
export function knockdown(m: Match, side: Side) {
  if (m.phase !== "fight") return;
  m.down = side;
  m.players[side].downs++;
  m.stats[1 - side].downs++;
  m.players[side].hp = 0;
  m.phase = "count";
  m.age = 0;
}
export function award(m: Match, side: number) {
  m.winner = side;
  if (side !== -1) m.points[side]++;
  m.phase = side !== -1 && m.points[side] > m.bestOf / 2 ? "winner" : "break";
  m.age = 0;
}
export function advance(m: Match, dt: number) {
  m.age += dt;
  if (m.phase === "walkout" && m.age >= filmLength) {
    m.phase = "intro";
    m.age = 0;
  } else if (m.phase === "replay" && m.age >= 3.25) {
    award(m, 1 - m.down);
  } else if (m.phase === "intro" && m.age >= 3) {
    m.phase = "fight";
    m.age = 0;
  } else if (m.phase === "fight") {
    m.seconds = Math.max(0, m.seconds - dt);
    if (!m.seconds) {
      const [a, b] = m.players.map((p) => p.hp - 101 * p.downs);
      award(m, a === b ? -1 : a > b ? 0 : 1);
    }
  } else if (m.phase === "count") {
    const p = m.players[m.down];
    if (p.downs === 1 && m.age >= 5.75) {
      p.hp = 52;
      p.energy = 70;
      m.phase = "fight";
      m.age = 0;
    } else if (m.age >= 10.5) {
      m.phase = "replay";
      m.age = 0;
    }
  } else if (m.phase === "break" && m.age >= 4) {
    if (m.winner !== -1) m.round++;
    m.players = [round(), round(1.01)];
    m.seconds = 60;
    m.age = 0;
    m.phase = "intro";
    m.winner = -1;
  }
}
