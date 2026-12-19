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

test("linked punches shorten recovery only on clean contact", () => {
  for (const guard of [null, "Block"] as const) {
    const m = match();
    advance(m, 3);
    for (let i = 0; i < 19; i++) combat(m, ["Jab", guard], 1 / 60);
    combat(m, ["Cross", null], 1 / 60);
    assert.equal(m.players[0].action, guard ? "Jab" : "Cross");
    assert.equal(m.players[0].energy, guard ? 91 : 76);
  }
});
test("a clean block earns one timed counter, then expires", () => {
  for (const delay of [0, 30]) {
    const m = match();
    advance(m, 3);
    for (let i = 0; i < 12; i++) combat(m, ["Jab", "Block"], 1 / 60);
    for (let i = 0; i < delay; i++) combat(m, [], 1 / 60);
    for (let i = 0; i < 18; i++) combat(m, [null, "Cross"], 1 / 60);
    assert.equal(m.players[0].hp, delay ? 85 : 81);
    assert.equal(m.stats[1].counters, delay ? 0 : 1);
    assert.equal(m.players[1].counterWindow, 0);
  }
});
test("a dodge must evade an in-range strike to earn a counter", () => {
  for (const x of [0.85, 3]) {
    const m = match();
    advance(m, 3);
    m.players[1].x = x;
    for (let i = 0; i < 12; i++) combat(m, ["Jab", "Dodge"], 1 / 60);
    assert.equal(m.players[1].counterWindow > 0, x < 1);
  }
});
