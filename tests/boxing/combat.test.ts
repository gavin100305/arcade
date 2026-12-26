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
  assert.equal(b.hp, 96);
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
    [96, 96],
  );
  const m = match();
  advance(m, 3);
  m.players.forEach((p) => (p.hp = 4));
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
    assert.equal(m.players[0].hp, delay ? 93 : 91);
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

test("a jab, cross and uppercut land exactly at 100, 150 and 200 ms", () => {
  for (const [move, tick] of [
    ["Jab", 6],
    ["Cross", 9],
    ["Uppercut", 12],
  ] as const) {
    const m = match();
    advance(m, 3);
    for (let n = 1; n <= tick + 4; n++) {
      combat(m, [n === 1 ? move : null], 1 / 60);
      assert.equal(m.stats[0].landed, Number(n >= tick));
    }
  }
});
test("a single held button never adds a phantom attack after release", () => {
  const m = match();
  advance(m, 3);
  for (let i = 0; i < 42; i++) combat(m, [i < 18 ? "Jab" : null], 1 / 60);
  assert.equal(m.stats[0].thrown, 1);
});
test("a quick one-two links at opening distance and repeating the same hand costs more", () => {
  const m = match();
  advance(m, 3);
  for (let i = 0; i < 26; i++)
    combat(m, [i === 0 ? "Jab" : i === 7 ? "Cross" : null], 1 / 60);
  assert.equal(m.stats[0].landed, 2);
  assert.equal(m.players[0].energy, 76);
  const repeated = match();
  advance(repeated, 3);
  for (let i = 0; i < 25; i++) combat(repeated, ["Jab"], 1 / 60);
  assert.equal(repeated.players[0].energy, 78);
});
test("a lateral step beats a committed uppercut but not a fast jab", () => {
  for (const a of ["Jab", "Uppercut"] as const) {
    const m = match();
    advance(m, 3);
    m.players[1].x = 0.73;
    m.players[1].vz = 3;
    for (let i = 0; i < 13; i++)
      combat(m, [i === 0 ? a : null], 1 / 60, [
        { x: 0, z: 0 },
        { x: 0, z: 1 },
      ]);
    assert.equal(m.stats[0].landed, a === "Jab" ? 1 : 0);
  }
});
test("the end of a dodge leaves the fighter vulnerable", () => {
  const m = match();
  advance(m, 3);
  for (let i = 0; i < 20; i++)
    combat(m, [i === 13 ? "Jab" : null, i === 0 ? "Dodge" : null], 1 / 60, [
      { x: 1, z: 0 },
    ]);
  assert.equal(m.stats[0].landed, 1);
});
test("slipping out of the strike line still earns a counter within reach", () => {
  const m = match();
  advance(m, 3);
  m.players[1].x = 0.68;
  for (let i = 0; i < 12; i++)
    combat(m, i === 0 ? ["Uppercut", "Dodge"] : [], 1 / 60, [
      { x: 0, z: 0 },
      { x: 0, z: 1 },
    ]);
  assert.ok(m.players[1].counterWindow > 0);
  assert.equal(m.players[1].hp, 100);
});
test("guard tapping cannot cancel a missed slam into another strike", () => {
  const m = match();
  advance(m, 3);
  m.players[1].x = 3;
  for (let i = 0; i < 51; i++) combat(m, [i === 47 ? "Block" : "Slam"], 1 / 60);
  assert.equal(m.stats[0].thrown, 1);
});

test("the decisive cross follows through during the count without a second hit", () => {
  const m = match();
  advance(m, 3);
  m.players[1].hp = 7;
  for (let n = 0; n < 9; n++) combat(m, ["Cross"], 1 / 60);
  assert.equal(m.phase, "count");
  for (let n = 0; n < 8; n++) combat(m, ["Jab", "Kick"], 1 / 60);
  assert.equal(m.players[0].action, "Cross");
  assert.ok(m.players[0].elapsed > 0.27);
  for (let n = 0; n < 26; n++) combat(m, ["Jab", "Kick"], 1 / 60);
  assert.equal(m.players[0].action, null);
  assert.deepEqual(m.stats.map(s => s.thrown), [1, 0]);
});
