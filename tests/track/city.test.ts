import assert from "node:assert/strict";
import { test } from "node:test";
import { length, selectCircuit } from "../../app/track/circuit";
import { vehicle, tick, idle } from "../../app/track/physics";
import { lanes, nearestTraffic, trafficDistance, avoidTraffic, tourLane, trafficWidth } from "../../app/track/traffic";
import { round, green } from "../../app/track/round";
import { pad } from "../../app/couch/shared";
import { seeded } from "../../app/track/snapshot";

test("oncoming cars wrap continuously and leave an escape lane", () => {
  selectCircuit("city");
  for (const time of [0, 5, 100, 500]) {
    for (const [i, x] of lanes.entries()) {
      const d = trafficDistance(i, time);
      assert.ok(trafficDistance(i, time + 0.1) < d);
      const obstacle = nearestTraffic(d + length, time);
      assert.equal(obstacle.x, x);
      assert.ok(Math.abs(obstacle.gap) < 1e-8);
      const target = avoidTraffic(d - 60, x, time);
      assert.ok(Math.abs(target - x) > 3 && Math.abs(target) < 9);
    }
  }
});

test("traffic hits once, respects Shield and has no effect off the city track", () => {
  selectCircuit("city", "night");
  const time = 3;
  const car = vehicle(trafficDistance(0, time) - 4, lanes[0]);
  car.speed = 30;
  const protectedCar = { ...car, power: "Shield" as const, remaining: 3 };
  assert.equal(tick([car], idle, undefined, time)?.kind, "block");
  assert.equal(tick([car], idle, undefined, time), undefined);
  tick([protectedCar], idle, undefined, time);
  assert.ok(car.speed < 13 && protectedCar.speed > 28);
  assert.equal(protectedCar.power, null);
  selectCircuit("keys");
  assert.equal(tick([vehicle(29, lanes[0])], idle, undefined, time), undefined);
});

test("host traffic follows race time after skipping the opening", () => {
  selectCircuit("city");
  const race = round(2, 1, seeded("city"));
  race.skipIntro();
  race.cars[0].x = lanes[0];
  const pads = race.cars.map(pad);
  let first = 0;
  for (let i = 0; i < 200 && !first; i++)
    race.advance(
      0.1,
      pads,
      (index) => {
        if (!index) first = race.time - green;
      },
      () => {},
    );
  assert.ok(first > 7 && first < 7.5);
});

test("a centred head-on impact clears the oncoming car instead of locking the kart", () => {
  selectCircuit("city");
  const d = trafficDistance(lanes.indexOf(0), 0);
  const car = vehicle(d - 4, 0);
  car.speed = 32;
  assert.equal(tick([car], idle)?.kind, "block");
  assert.ok(Math.abs(car.x) > 2.63);
  assert.equal(tick([car], idle), undefined);
});

test("Pro rivals complete the technical city lap ahead of a throttle-only kart", () => {
  for (const weather of ["day", "rain"] as const) {
    selectCircuit("city", weather);
    const race = round(4, 1, seeded("meridian"), "Pro");
    const pads = race.cars.map(pad);
    pads[0].gas = true;
    race.skipIntro();
    for (let i = 0; i < 2000 && !race.done; i++) race.advance(.1, pads, () => {}, () => {});
    for (const finish of race.times.slice(1)) {
      assert.ok(finish !== null && finish < (race.times[0] ?? Infinity));
    }
  }
  selectCircuit("keys");
});

test("sideswipes never eject a kart through traffic, including against either rail", () => {
  selectCircuit("city");
  for (const [i, lane] of lanes.entries()) {
    for (const side of [-1, 1]) {
      const car = vehicle(trafficDistance(i, 0), lane + side * 2.9);
      car.speed = 20;
      const start = car.x;
      assert.equal(tick([car], idle)?.kind, "block");
      assert.ok((car.x - lane) * side >= trafficWidth);
      assert.ok(Math.abs(car.x - start) < .25);
      assert.ok(Math.abs(car.x) <= 9.76);
      assert.equal(tick([car], idle), undefined);
    }
  }
});

test("scripted tours stay clear of every passing vehicle even after a lap wrap", () => {
  selectCircuit("city");
  for (const seconds of [0, 9, 300]) {
    for (const [i, lane] of lanes.entries()) {
      for (let gap = -6; gap <= 6; gap += .5) {
        const d = trafficDistance(i, seconds) + length - gap;
        assert.ok(Math.abs(tourLane(d, seconds) - lane) > trafficWidth);
      }
    }
  }
});
