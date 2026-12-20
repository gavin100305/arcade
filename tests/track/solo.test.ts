import assert from "node:assert/strict";
import { test } from "node:test";
import { pad } from "../../app/couch/shared";
import { selectCircuit, length } from "../../app/track/circuit";
import { step } from "../../app/track/physics";
import { round } from "../../app/track/round";
import { seeded } from "../../app/track/snapshot";
import type { Difficulty } from "../../app/track/opponents";

function race(level: Difficulty, steer = false, gas = true) {
  const r = round(4, 1, seeded("green"), level);
  const inputs = r.cars.map(pad);
  r.skipIntro();
  for (let i = 0; i < 200 / step && !r.done; i++) {
    const player = r.cars[0];
    inputs[0].gas = gas;
    if (steer)
      inputs[0].steer = Math.max(
        -1,
        Math.min(1, -player.x * 0.38 - player.slide * 0.11),
      );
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
  test(
    track + " rewards steering and all three Pro drivers beat a gas-only kart",
    () => {
      selectCircuit(track);
      try {
        const pro = race("Pro");
        assert.equal(pro.order()[3], 0);
        assert.ok(pro.times.slice(1).every((t) => t !== null));
        const rookie = race("Rookie", true);
        assert.ok(rookie.done);
        assert.equal(rookie.order()[0], 0);
        assert.ok(rookie.cars[0].d >= length);
        assert.equal(rookie.left, null);
      } finally {
        selectCircuit("keys");
      }
    },
  );
}

test("Champion sets a faster pace, and the last driver can still finish without a timeout", () => {
  const r = race("Champion", false, false);
  const rookie = race("Rookie", false, false);
  assert.ok(
    r.times.slice(1).every((t, i) => t !== null && t < rookie.times[i + 1]!),
  );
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
