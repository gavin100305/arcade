import { test } from "node:test";
import assert from "node:assert/strict";
import { pad } from "../../app/couch/shared";
import { green, round, viewport } from "../../app/track/round";
import { length } from "../../app/track/circuit";
const noop = () => {};
test("every couch driver has independent input after a shared launch", () => {
  for (const n of [2, 3, 4]) {
    const r = round(n),
      pads = r.cars.map(pad);
    pads[n - 1].gas = true;
    pads[0].recover = true;
    r.advance(green - 0.1, pads, noop, noop);
    assert.ok(r.cars.every((c) => !c.speed));
    assert.equal(pads[0].recover, false);
    r.advance(1, pads, noop, noop);
    assert.ok(r.cars[n - 1].speed > 7);
    assert.equal(r.cars[0].speed, 0);
    assert.equal(new Set(r.cars.map((_, i) => JSON.stringify(viewport(n, i)))).size, n);
  }
});
test("finish order locks, remaining drivers can finish and the round times out", () => {
  const r = round(3),
    pads = r.cars.map(pad);
  r.cars[1].d = length - 0.1;
  r.cars[1].speed = 20;
  r.advance(green + 0.2, pads, noop, noop);
  assert.ok(r.times[1]);
  assert.equal(r.left, 30);
  r.cars[0].d = length - 0.1;
  r.cars[0].speed = 20;
  r.advance(31, pads, noop, noop);
  assert.ok(r.done);
  assert.deepEqual(r.order(), [1, 0, 2]);
  assert.equal(r.times[2], null);
});

test("two independently steered karts can finish two full laps", () => {
  const r = round(2, 2),
    pads = r.cars.map(pad);
  for (let i = 0; i < 620 * 30 && !r.done; i++) {
    r.cars.forEach((car, j) => {
      pads[j].gas = car.speed < 13 + j * 0.25;
      pads[j].brake = car.speed > 14 + j * 0.25;
      pads[j].steer = Math.max(-1, Math.min(1, ((j ? 2 : -2) - car.x) * 0.4 - car.slide * 0.12));
    });
    r.advance(1 / 30, pads, noop, noop);
  }
  assert.ok(r.done);
  assert.deepEqual(r.completed, [2, 2]);
  assert.ok(r.times.every((t) => t !== null && t > 200));
});

test("laps count once per crossing, even after reversing, and only the final lap starts the timeout", () => {
  const race = round(2, 3),
    pads = race.cars.map(pad);
  race.skipIntro();
  assert.equal(race.stage, 1);
  for (const lap of [1, 1, 2, 3]) {
    race.cars[0].d = length * lap - 0.05;
    race.cars[0].speed = 12;
    race.advance(lap === 1 ? 2.3 : 0.1, pads, noop, noop);
    assert.equal(race.completed[0], lap);
    assert.equal(race.left, lap === 3 ? 30 : null);
  }
});
