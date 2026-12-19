import { test } from "node:test";
import assert from "node:assert/strict";
import { levels, partner } from "../../app/boxing/partner";
import { advance, match } from "../../app/boxing/rules";
import { combat } from "../../app/boxing/combat";
import { still } from "../../app/boxing/footwork";
import { validBout } from "../../app/boxing/wire";

test("difficulty changes reaction time and never grants free shots", () => {
  const m = match();
  advance(m, 3);
  const first = levels.map((level) => {
    const think = partner(level, () => 0.1);
    for (let tick = 0; tick < 60; tick++) {
      m.age = tick / 60;
      if (think(m).action) return tick;
    }
    throw Error("CPU did not respond");
  });
  assert.ok(first[0] > first[1] && first[1] > first[2]);
  assert.equal(m.players[0].hp, 100);
  assert.equal(m.stats[1].thrown, 0);
});
test("tired fighters disengage, reset during breaks, then close the distance", () => {
  const m = match();
  advance(m, 3);
  const think = partner("Pro", () => 0.1);
  m.age = 1;
  m.players[1].energy = 7;
  const tired = think(m);
  assert.ok(tired.direction.x > 0);
  assert.equal(tired.action, null);
  m.phase = "break";
  assert.deepEqual(think(m), { action: null, direction: still });
  advance(m, 4);
  advance(m, 3);
  m.players[1].x = 3;
  m.age = 1;
  const far = think(m);
  assert.ok(far.direction.x < 0);
  assert.equal(far.action, null);
});
test("active exchanges stay in bounds and fit relay snapshots at all difficulties", () => {
  for (const level of levels) {
    const m = match();
    const think = partner(level, () => 0.15);
    advance(m, 3);
    for (let i = 0; i < 480; i++) {
      const cpu = think(m);
      combat(m, [i % 85 < 22 ? "Jab" : null, cpu.action], 1 / 60, [
        still,
        cpu.direction,
      ]);
      assert.ok(
        validBout({
          boxing: m,
          seq: i,
          epoch: Date.now(),
          waiting: "Waiting for screen 2",
        }),
      );
      assert.ok(m.players.every((p) => p.energy >= 0 && p.energy <= 100));
    }
    assert.ok(m.stats[1].thrown > 0);
  }
});
