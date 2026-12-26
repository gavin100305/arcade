import { test } from "node:test";
import assert from "node:assert/strict";
import { match, advance, knockdown } from "../../app/boxing/rules";

test("clock stops during recovery and the second fall loses the round", () => {
  const m = match();
  for (let i = 0; i < 2; i++) {
    advance(m, 3);
    advance(m, 2);
    knockdown(m, 1);
    advance(m, 5.8);
    assert.equal(m.seconds, 58);
    assert.equal(m.players[1].hp, 52);
    knockdown(m, 1);
    advance(m, 10.6);
    assert.equal(m.phase, "replay");
    advance(m, 3.3);
    assert.equal(m.points[0], i + 1);
    advance(m, 4);
  }
  assert.equal(m.phase, "winner");
});
test("ties replay the round and decisions favour fewer falls", () => {
  const m = match();
  advance(m, 3);
  advance(m, 60);
  advance(m, 4);
  assert.equal(m.round, 1);
  advance(m, 3);
  m.players[0].downs = 1;
  m.players[1].hp = 1;
  advance(m, 60);
  assert.equal(m.winner, 1);
});

test("only decisive rounds count towards a best-of series", () => {
  for (const limit of [1, 3, 5, 7, 9] as const) {
    const m = match(limit);
    for (let n = 1; n <= limit; n++) {
      advance(m, 3);
      advance(m, 60);
      advance(m, 4);
      assert.equal(m.round, n);
      advance(m, 3);
      m.players[n % 2].hp--;
      advance(m, 60);
      assert.equal(m.phase, n < limit ? "break" : "winner");
      advance(m, 4);
    }
    assert.equal(m.winner, 0);
    assert.equal(m.points[0], Math.ceil(limit / 2));
    assert.equal(m.bestOf, limit);
  }
});
