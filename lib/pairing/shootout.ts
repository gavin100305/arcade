import { opponent, simulate, validAim, victor, type Aim, type Shootout } from "../../app/penalties/kick";
import { PairingError } from "./errors";

export type Duel = { board: Shootout; choices: (Aim | null)[]; level: string };
export function startDuel(solo: boolean, level: unknown): Duel {
  const difficulty = level === "Rookie" || level === "Champion" ? level : "Pro";
  return {
    board: { turn: 0, results: [], locked: [false, solo] },
    choices: [null, solo ? opponent(false, difficulty) : null],
    level: difficulty,
  };
}
export function nextKick(duel: Duel, turn: unknown, solo: boolean) {
  const b = duel.board;
  if (!b.last || b.winner !== undefined || turn !== b.turn)
    throw new PairingError(409, "wrong_turn", "Wait for the current kick to finish.");
  duel.board = {
    turn: b.turn + 1,
    past: [...(b.past ?? []), b.last].slice(-12),
    results: [...b.results],
    locked: [false, solo],
  };
  duel.choices = [null, solo ? opponent(duel.board.turn % 2 === 1, duel.level) : null];
}
export function submit(duel: Duel, seat: number, turn: unknown, aim: unknown) {
  const b = duel.board;
  if (turn !== b.turn || b.last || b.locked[seat] || seat < 0 || seat > 1)
    throw new PairingError(409, "wrong_turn", "That move has already closed.");
  if (!validAim(aim)) throw new PairingError(400, "invalid_aim", "Choose a target in the goal area.");
  const { x, y, power, spin } = aim;
  duel.choices[seat] = { x, y, power, spin };
  b.locked[seat] = true;
  const shot = duel.choices[b.turn % 2],
    dive = duel.choices[1 - (b.turn % 2)];
  if (!shot || !dive) return;
  const { result } = simulate(shot, dive);
  b.results.push(result);
  b.last = { shot, dive, result };
  b.winner = victor(b.results);
}
