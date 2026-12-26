import { test } from "node:test";
import assert from "node:assert/strict";
import { highlights } from "../../app/boxing/highlights";
import { match, advance, knockdown } from "../../app/boxing/rules";
import { combat, moves } from "../../app/boxing/combat";
import { filmLength } from "../../app/boxing/timing";
import { validBout } from "../../app/boxing/wire";
test("entrances do not run down a round or accept an attack", () => {
  const m = match();
  m.phase = "walkout";
  combat(m, ["Slam"], filmLength - 0.2);
  assert.equal(m.seconds, 60);
  assert.equal(m.players[0].action, null);
  advance(m, 0.3);
  assert.equal(m.phase, "intro");
});
test("replay uses recorded pre-impact poses and cannot alter the decision", () => {
  const record = highlights(),
    m = match();
  advance(m, 3);
  m.players[1].downs = 1;
  for (let i = 0; i < 60; i++) {
    combat(m, [null, null], 1 / 60);
    record(m);
  }
  knockdown(m, 1);
  for (let i = 0; i < 640; i++) {
    advance(m, 1 / 60);
    if (m.phase === "count") record(m);
  }
  assert.equal(m.phase, "replay");
  assert.equal(record(m)?.phase, "fight");
  advance(m, 2);
  assert.equal(record(m)?.phase, "count");
  assert.deepEqual(m.points, [0, 0]);
  advance(m, 1.3);
  assert.deepEqual(m.points, [1, 0]);
});
test("post-bout totals distinguish thrown, guarded and landed punches", () => {
  const m = match();
  advance(m, 3);
  for (let i = 0; i < 2 * Math.round(moves.Jab[0] * 60); i++)
    combat(m, ["Jab", i < 24 ? "Block" : null], 1 / 60);
  assert.equal(m.stats[0].thrown, 2);
  assert.equal(m.stats[1].blocks, 1);
  assert.equal(m.stats[0].landed, 1);
  assert.ok(validBout({ boxing: m, waiting: "", epoch: 1, seq: 1 }));
});
test("a screen joining during the count has no replay", () => {
  const clip = highlights(),
    m = match();
  advance(m, 3);
  m.players[1].downs = 1;
  knockdown(m, 1);
  clip(m);
  advance(m, 11);
  assert.equal(m.phase, "replay");
  assert.equal(clip(m), undefined);
});
test("the scorecard counts a full streak while damage stops scaling after four", () => {
  const m = match();
  advance(m, 3);
  for (let i = 0; i < 5 * Math.round(moves.Jab[0] * 60); i++)
    combat(m, ["Jab", null], 1 / 60, [{ x: 1, z: 0 }]);
  assert.equal(m.stats[0].landed, 5);
  assert.equal(m.stats[0].best, 5);
  assert.equal(m.players[1].hp, 100 - 4 - 5 - 6 - 7 - 7);
});

test("the replay advances between recorded ticks and slows into the contact frame", () => {
  const clip = highlights();
  const m = match();
  advance(m, 3);
  m.players[1].downs = 1;
  m.players[1].hp = 4;
  for (let n = 0; n < 66; n++) {
    combat(m, [n === 60 ? "Jab" : null], 1 / 60);
    clip(m);
  }
  for (let n = 0; n < 60; n++) {
    combat(m, [], 1 / 60);
    clip(m);
  }
  advance(m, 10);
  assert.equal(m.phase, "replay");
  m.age = 1.55;
  assert.equal(clip(m)?.phase, "count");
  assert.equal(clip(m)?.players[0].action, "Jab");
  m.age += 1 / 60;
  const next = clip(m)!;
  assert.ok(next.age > 0 && next.age < 1 / 180);
  assert.equal(m.phase, "replay");
});
