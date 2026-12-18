import { test } from "node:test";
import assert from "node:assert/strict";
import { match, advance } from "../../app/boxing/rules";
import {
  combat,
  latch,
  fixedClock,
  type Action,
} from "../../app/boxing/combat";
function exchange(guard: Action | null = null, move: Action = "Jab") {
  const m = match();
  advance(m, 3);
  for (let i = 0; i < 16; i++) combat(m, [move, guard], 1 / 60);
  return m.players;
}
test("jabs land once, cost energy and interrupt a slower strike", () => {
  const [a, b] = exchange("Uppercut");
  assert.equal(a.hp, 100);
  assert.equal(b.hp, 91);
  assert.equal(a.energy, 91);
  assert.equal(b.action, null);
});
test("blocking costs stamina, dodges avoid contact", () => {
  for (const d of ["Dodge", "Block"] as const) {
    const [, b] = exchange(d);
    assert.equal(b.hp, 100);
    assert.ok(b.energy < 100);
  }
});
test("cannot attack while exhausted or between rounds", () => {
  const m = match();
  combat(m, ["Jab", "Slam"], 0.1);
  assert.equal(m.players[0].action, null);
  advance(m, 3);
  m.players[0].energy = 1;
  combat(m, ["Slam", null], 0.01);
  assert.equal(m.players[0].action, null);
});
test("synchronized jabs trade and a double knockout replays the round", () => {
  const players = exchange("Jab");
  assert.deepEqual(
    players.map((p) => p.hp),
    [91, 91],
  );
  const m = match();
  advance(m, 3);
  m.players.forEach((p) => (p.hp = 5));
  for (let i = 0; i < 12; i++) combat(m, ["Jab", "Jab"], 1 / 60);
  assert.equal(m.phase, "break");
  assert.equal(m.winner, -1);
});
test("brief input during late recovery is consumed exactly once", () => {
  const m = match();
  advance(m, 3);
  combat(m, ["Jab", null], 0.35);
  combat(m, ["Cross", null], 0.01);
  for (let i = 0; i < 8; i++) combat(m, [null, null], 1 / 60);
  assert.equal(m.players[0].action, "Cross");
  assert.equal(m.players[0].queued, null);
});
test("a press and release between ticks registers once on a slow frame", () => {
  const pad = latch(),
    ticks = fixedClock(),
    seen: (Action | null)[] = [];
  pad.press("Kick");
  pad.press(null);
  ticks(0.1, () => seen.push(pad.read()));
  assert.deepEqual(seen, ["Kick", null, null, null, null, null]);
});
