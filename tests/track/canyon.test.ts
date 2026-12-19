import assert from "node:assert/strict";
import { test } from "node:test";
import { selectCircuit, frame, samples, length } from "../../app/track/circuit";
import { lanes, laneLength, onSpeedLane } from "../../app/track/speed-lanes";
import { idle, tick, vehicle } from "../../app/track/physics";
import { spawn } from "../../app/track/pickups";
import { seeded } from "../../app/track/snapshot";

test("Ember Canyon is a banked continuous loop without road overlaps", () => {
  selectCircuit("canyon");
  try {
    assert.ok(length > 3100 && length < 3200);
    assert.ok(frame(-0.01).forward.dot(frame(0.01).forward) > 0.999);
    assert.ok(samples.some((s) => Math.abs(s.right.y) > 0.22));
    for (const [i, f] of samples.entries()) {
      const next = samples[(i + 1) % samples.length];
      for (const edge of [-11.6, 11.6]) assert.ok(next.at(edge).sub(f.at(edge)).dot(f.forward) > 0);
      for (let j = i + 24; j < Math.min(samples.length, i + samples.length - 24); j++)
        assert.ok(f.point.distanceToSquared(samples[j].point) > 24 ** 2);
    }
  } finally {
    selectCircuit("keys");
  }
});

test("speed lanes accelerate only under throttle, repeat each lap and keep pickups clear", () => {
  selectCircuit("canyon");
  try {
    for (const { d, x } of lanes) {
      assert.ok(onSpeedLane(d + length + 1, x));
      assert.ok(!onSpeedLane(d - 1, x));
      assert.ok(!onSpeedLane(d + laneLength, x));
      assert.ok(!onSpeedLane(d, 0));
    }
    const speed = (x: number, gas: boolean) => {
      const car = vehicle(lanes[0].d, x);
      car.speed = 30;
      for (let i = 0; i < 90; i++) tick([car], { ...idle, gas });
      return car.speed;
    };
    assert.ok(speed(4.5, true) > speed(0, true) + 8);
    assert.ok(speed(4.5, false) < 30);
    for (let i = 0; i < 50; i++) for (const p of spawn(seeded("lane" + i))) assert.ok(!onSpeedLane(p.d, p.x));
  } finally {
    selectCircuit("keys");
  }
  assert.ok(!onSpeedLane(145, 4.5));
});
