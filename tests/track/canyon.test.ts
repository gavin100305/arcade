import { spans } from "../../app/track/canyon";
import assert from "node:assert/strict";
import { test } from "node:test";
import { selectCircuit, frame, samples, length } from "../../app/track/circuit";
import { lanes, laneLength, onSpeedLane } from "../../app/track/speed-lanes";
import { idle, tick, vehicle, grid, step } from "../../app/track/physics";
import { spawn, collect } from "../../app/track/pickups";
import { seeded } from "../../app/track/snapshot";

test("Ember Canyon is a banked loop with three separated crossings and steep elevation changes", () => {
  selectCircuit("canyon");
  try {
    assert.ok(length > 3800 && length < 3900);
    const heights = samples.map((s) => s.point.y);
    assert.ok(Math.max(...heights) - Math.min(...heights) > 70);
    assert.ok(samples.every((s) => Math.abs(s.forward.y) < 0.2));
    const crossings = new Set<number>();
    assert.ok(frame(-0.01).forward.dot(frame(0.01).forward) > 0.999);
    assert.ok(samples.some((s) => Math.abs(s.right.y) > 0.19));
    for (const [i, f] of samples.entries()) {
      const next = samples[(i + 1) % samples.length];
      for (const edge of [-11.6, 11.6]) assert.ok(next.at(edge).sub(f.at(edge)).dot(f.forward) > 0);
      for (let j = i + 24; j < Math.min(samples.length, i + samples.length - 24); j++) {
        const a = f.point,
          b = samples[j].point;
        if (Math.hypot(a.x - b.x, a.z - b.z) > 24) continue;
        assert.ok(Math.abs(a.y - b.y) > 20);
        const upper = ((a.y > b.y ? i : j) * length) / samples.length;
        const span = spans.find((s) => Math.abs(upper - s.center) < s.half);
        assert.ok(span, "Missing bridge at " + upper);
        crossings.add(span.center);
      }
    }
    assert.equal(crossings.size, 3);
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
  assert.ok(!onSpeedLane(lanes[0].d, 4.5));
});

test("Ember Canyon rewards steering over wall riding and keeps all rivals moving", () => {
  selectCircuit("canyon");
  try {
    const cars = grid(),
      rand = seeded("gate"),
      items = spawn(rand);
    const gas = { ...idle, gas: true };
    for (let i = 0; i < 170 / step && cars[0].d < length; i++) {
      tick(cars, gas);
      collect(items, cars, step, rand);
      if (cars.slice(1).every((c) => c.d >= length)) break;
    }
    assert.ok(cars.slice(1).every((c) => c.d >= length));
    assert.ok(cars[0].d < length);
  } finally {
    selectCircuit("keys");
  }
});

test("braking for Ember's bends beats the same steering line at full throttle", () => {
  selectCircuit("canyon");
  try {
    // A driver looks 90 m ahead and limits speed for the tightest upcoming bend.
    // Both runs use the same steering controller, without pickups or traffic.
    const limits = Array.from({ length: Math.ceil(length) }, (_, d) => {
      const bend = Math.abs(frame(d).right.dot(frame(d + 1).forward));
      return 14 / (bend + 0.0001);
    });
    function lap(plan: boolean) {
      const car = vehicle(-34, 0);
      let hits = 0,
        time = 0;
      while (time < 180 && car.d < length) {
        let limit = 55;
        if (plan)
          for (let i = 0; i < 92; i += 5) {
            const d = Math.floor((car.d + i + length) % length);
            limit = Math.min(limit, Math.sqrt(limits[d] + 19 * i));
          }
        const steer = Math.max(-1, Math.min(1, -car.x * 0.38 - car.slide * 0.11));
        if (tick([car], { ...idle, steer, gas: car.speed <= limit, brake: car.speed > limit + 0.7 })) hits++;
        time += step;
      }
      assert.ok(car.d >= length);
      return { hits, time };
    }
    const clean = lap(true),
      flatOut = lap(false);
    assert.equal(clean.hits, 0);
    assert.ok(clean.time < flatOut.time && flatOut.hits > 0);
  } finally {
    selectCircuit("keys");
  }
});
