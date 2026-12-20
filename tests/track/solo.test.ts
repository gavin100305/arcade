import assert from "node:assert/strict";
import { test } from "node:test";
import { pad } from "../../app/couch/shared";
import { selectCircuit, length } from "../../app/track/circuit";
import { step, surface } from "../../app/track/physics";
import { round } from "../../app/track/round";
import { seeded } from "../../app/track/snapshot";
import type { Difficulty } from "../../app/track/opponents";

function race(level: Difficulty, mode: "park" | "gas" | "drive", seed = "green") {
  const r = round(4, 1, seeded(seed), level);
  const inputs = r.cars.map(pad);
  r.skipIntro();
  for (let i = 0; i < 200 / step && !r.done; i++) {
    const player = r.cars[0];
    // Make a keyboard decision every 150 ms using only full key presses.
    if (mode === "gas") inputs[0].gas = true;
    if (mode === "drive" && i % 18 === 0) {
      const target = Math.min(2, Math.max(-2, surface(player.d + player.speed * 0.45).curve * 84));
      const correction = (target - player.x) * 0.54 - player.slide * 0.17;
      inputs[0].steer = Math.abs(correction) < 0.4 ? 0 : Math.sign(correction);
      let limit = 55;
      for (let d = 0; d < 92; d += 5) {
        const curve = Math.abs(surface(player.d + d).curve);
        limit = Math.min(limit, Math.sqrt(15.5 / (curve + 0.0001) + d * 21));
      }
      inputs[0].gas = player.speed <= limit;
      inputs[0].brake = player.speed > limit + 0.7;
    }
    r.advance(
      step,
      inputs,
      () => {},
      () => {},
    );
  }
  return r;
}

for (const track of ["keys", "kitsune", "canyon"] as const) {
  test(track + " rewards steering and all three Pro drivers beat a gas-only kart", () => {
    selectCircuit(track);
    try {
      const pro = race("Pro", "gas");
      assert.equal(pro.order()[3], 0);
      assert.ok(pro.times.slice(1).every((t) => t !== null));
      const rookie = race("Rookie", "drive");
      assert.ok(rookie.done);
      assert.equal(rookie.order()[0], 0);
      assert.ok(rookie.cars[0].d >= length);
      assert.equal(rookie.left, null);
    } finally {
      selectCircuit("keys");
    }
  });
}

test("Champion sets a faster pace, and the last driver can still finish without a timeout", () => {
  const r = race("Champion", "park");
  const rookie = race("Rookie", "park");
  assert.ok(r.times.slice(1).every((t, i) => t !== null && t < rookie.times[i + 1]!));
  assert.equal(r.done, false);
  assert.equal(r.left, null);
  r.cars[0].d = length - 0.01;
  r.cars[0].speed = 10;
  const inputs = r.cars.map(pad);
  r.advance(
    step,
    inputs,
    () => {},
    () => {},
  );
  assert.ok(r.done);
  assert.equal(r.order()[3], 0);
  const time = r.time;
  r.advance(
    1,
    inputs,
    () => {},
    () => {},
  );
  assert.equal(r.time, time);
});

test("the same keyboard driver can win or lose a Pro race on different grids", () => {
  selectCircuit("canyon");
  try {
    const results = ["green", "palm", "rally", "red"].map((seed) => race("Pro", "drive", seed));
    assert.ok(results.every((r) => r.done));
    assert.ok(results.some((r) => r.order()[0] === 0));
    assert.ok(results.some((r) => r.order()[0] !== 0));
  } finally {
    selectCircuit("keys");
  }
});

test("rivals wait for green and complete the selected number of laps", () => {
  const r = round(4, 3, seeded("laps"), "Pro");
  const inputs = r.cars.map(pad);
  const start = r.cars.map((c) => c.d);
  r.advance(
    12,
    inputs,
    () => {},
    () => {},
  );
  assert.deepEqual(
    r.cars.map((c) => c.d),
    start,
  );
  r.advance(
    400,
    inputs,
    () => {},
    () => {},
  );
  assert.deepEqual(r.completed, [0, 3, 3, 3]);
  assert.equal(r.done, false);
});
