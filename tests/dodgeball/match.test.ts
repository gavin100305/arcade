import { test } from "node:test";
import assert from "node:assert/strict";
import { rally, step, input, possess, carrying, point } from "../../app/dodgeball/rally";
import { judge, match } from "../../app/dodgeball/match";
test("a pass preserves the possession deadline even on expiry in flight", () => {
  for (const age of [0, 296]) {
    const s = rally();
    possess(s, s.balls[0], s.players[0]);
    s.tick = age;
    step(s, [{ ...input(), pass: true }]);
    for (let n = 0; n < 33; n++) step(s, []);
    if (!age) assert.equal(carrying(s, 1)?.deadline, 300);
    else {
      assert.equal(s.balls[0].owner, -1);
      assert.ok(s.balls[0].x > 0);
    }
  }
});
test("frontal block costs both balls, shooter earns only one shot", () => {
  const s = rally(),
    p = s.players[0];
  possess(s, s.balls[0], p);
  Object.assign(s.balls[1], point(p.x + 1.45, 1.36, p.z), { vx: -26, from: 2 });
  step(s, [{ ...input(), catch: true }]);
  assert.ok(!p.out);
  assert.equal(s.players[2].shots, 1);
  assert.ok(s.balls.every((b) => b.owner < 0 && b.from < 0));
});
test("a double wipe goes to a single survivor per side, subsequent resets never extend overtime", () => {
  const s = rally();
  s.players.forEach((p) => (p.out = true));
  judge(s);
  assert.equal(s.remaining, 1200);
  assert.deepEqual(
    s.players.map((p) => p.out),
    [false, true, false, true],
  );
  s.remaining = 4;
  s.players.forEach((p) => (p.out = true));
  judge(s);
  assert.equal(s.remaining, 4);
  s.players[0].catches = 1;
  s.remaining = 0;
  judge(s);
  assert.deepEqual(s.score, [1, 0]);
});
test("five drawn rounds end the match", () => {
  const s = rally();
  for (let n = 0; n < 27000 && s.phase !== "finished"; n++) match(s, []);
  assert.equal(s.phase, "finished");
  assert.equal(s.round, 5);
  assert.equal(s.winner, -1);
});
test("a second round win ends the match and freezes stats", () => {
  const s = rally();
  for (let i = 0; i < 2; i++) {
    s.players[2].out = s.players[3].out = true;
    match(s, []);
    for (let j = 0; j < 330; j++) match(s, []);
  }
  assert.equal(s.phase, "finished");
  assert.equal(s.winner, 0);
  assert.deepEqual(s.score, [2, 0]);
});
test("all techniques release with distinct trajectories", () => {
  const velocities = [];
  for (let style = 0; style < 4; style++) {
    const s = rally();
    possess(s, s.balls[0], s.players[0]);
    step(s, [{ ...input(), style, fire: true }]);
    for (let i = 0; i < 7; i++) step(s, []);
    const b = s.balls[0];
    assert.equal(b.from, 0);
    velocities.push(b.vy + ":" + b.spin);
  }
  assert.equal(new Set(velocities).size, 4);
});
