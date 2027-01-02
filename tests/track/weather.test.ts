import assert from "node:assert/strict";
import { test } from "node:test";
import { selectCircuit, length } from "../../app/track/circuit";
import { idle, vehicle, tick } from "../../app/track/physics";
import { standingWater } from "../../app/track/puddles";
import type { RaceMode } from "../../lib/pairing/lobby";

test("changing weather on the same track alters stopping distance and slide recovery", () => {
  function stop(mode: RaceMode) {
    selectCircuit("keys", mode);
    const car = vehicle(0, 0);
    car.speed = 24;
    car.slide = 4;
    const brake = { ...idle, brake: true };
    for (let i = 0; i < 24; i++) tick([car], brake);
    const slide = car.slide;
    for (let i = 0; i < 600 && car.speed > 0.1; i++) tick([car], brake);
    assert.ok(car.speed <= 0.1);
    return { distance: car.d, slide };
  }
  try {
    const dry = stop("day");
    const wet = stop("rain");
    assert.ok(wet.distance > dry.distance * 1.15);
    assert.ok(wet.slide > dry.slide * 1.25);
    assert.deepEqual(stop("night"), dry);
  } finally {
    selectCircuit("keys");
  }
});

test("puddles stay in place across laps and the two rear tyres sample independently", () => {
  try {
    for (const track of ["keys", "canyon", "kitsune"] as const) {
      selectCircuit(track, "rain");
      let isolated = 0;
      for (let d = -35; d < 250; d += 0.5) {
        const left = standingWater(d, -1.28);
        const right = standingWater(d, 1.28);
        assert.ok(left >= 0 && left <= 1);
        assert.ok(Math.abs(left - standingWater(d + length, -1.28)) < 1e-8);
        if (left > 0.8 && right < 0.1) isolated++;
      }
      assert.ok(isolated > 0, track);
    }
  } finally {
    selectCircuit("keys");
  }
});

test("Grip cancels puddle pull while braking in the wet", () => {
  try {
    selectCircuit("city", "rain");
    let d = 0;
    while (d < 200 && !(standingWater(d + 1, -1.28) > 0.9 && standingWater(d + 1, 1.28) < 0.05)) d += 0.2;
    assert.ok(d < 200);
    const car = vehicle(d, 0);
    car.speed = 30;
    const grippy = { ...car, power: "Grip" as const, remaining: 5 };
    tick([car], { ...idle, brake: true });
    tick([grippy], { ...idle, brake: true });
    assert.ok(car.slide < grippy.slide - 0.02);
    assert.ok(grippy.speed < car.speed);
  } finally {
    selectCircuit("keys");
  }
});
