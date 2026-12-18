import { test } from "node:test";
import assert from "node:assert/strict";
import { filterTilt, controls, steering, roll, validFrame } from "../../app/couch/steering";

test("both landscape grips steer clockwise to the right and ignore flat sensors", () => {
  for (const side of [-1, 1]) {
    const neutral = roll(0, side * 70)!;
    assert.ok(steering(roll(-side * 15, side * 70)!, neutral, "Normal") > 0);
    assert.ok(steering(roll(side * 15, side * 70)!, neutral, "Normal") < 0);
  }
  assert.equal(roll(null, 40), null);
  assert.equal(roll(0, 0), null);
  assert.equal(roll(NaN, 80), null);
});
test("tilt dead zone, wrap, scaling and limits", () => {
  assert.equal(steering(-179, 179, "Quick"), 0);
  assert.equal(steering(17, 0, "Normal"), 0.5);
  assert.ok(steering(17, 0, "Smooth") < 0.5);
  assert.equal(steering(48, 0, "Quick"), 1);
  assert.equal(steering(-60, 0, "Quick"), -1);
});
test("brake overrides auto gas and drift, either input can steer independently", () => {
  assert.deepEqual(controls(["right", "gas"], null, false), {
    steer: 1,
    gas: true,
    brake: false,
    drift: false,
    recover: false,
  });
  assert.deepEqual(controls(["drift", "brake"], -0.35, true), {
    tilt: true,
    steer: -0.35,
    gas: false,
    brake: true,
    drift: false,
    recover: false,
  });
  assert.ok(controls(["drift"], null, false).gas);
  assert.equal(controls(["left", "right"], null, false).steer, 0);
});
test("controller frames only accept bounded analog input and boolean buttons", () => {
  for (const value of [-1, 0, 0.27, 1, 1.2, NaN, ".5", null, Infinity]) {
    assert.equal(
      validFrame([value, false, true, false, false, true]),
      typeof value === "number" && Math.abs(value) <= 1,
    );
  }
  assert.equal(validFrame([0, 1, false, false, false, true]), false);
});

test("tilt follows a turn on the first sample and damps hand tremor", () => {
  assert.ok(filterTilt(0, 0.5, 16) > 0.35);
  assert.ok(filterTilt(0.5, 0.52, 16) < 0.51);
  assert.ok(filterTilt(0.6, -0.5, 16) < 0);
  assert.equal(filterTilt(0.1, 0, 33), 0);
  for (const hz of [30, 60, 120]) {
    let value = 0;
    for (let i = 0; i < hz / 10; i++) value = filterTilt(value, 0.8, 1000 / hz);
    assert.ok(value > 0.77 && value <= 0.8);
  }
});
test("optional tilt marker leaves legacy arrow frames compatible", () => {
  const base = [0.4, true, false, false, false, true];
  assert.ok(validFrame(base));
  assert.ok(validFrame([...base, true]));
  assert.equal(validFrame([...base, 1]), false);
  assert.equal(validFrame([...base, true, true]), false);
});
