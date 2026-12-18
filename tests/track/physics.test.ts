import { launch } from "../../app/track/start";
import { spawn, collect, duration, type Pickup } from "../../app/track/pickups";
import { test } from "node:test";
import assert from "node:assert/strict";
import { length } from "../../app/track/circuit";
import { grid, idle, step, tick, vehicle, recover, type Input } from "../../app/track/physics";

function run(car: ReturnType<typeof vehicle>, seconds: number, controls: Partial<Input>) {
  for (let i = 0; i < seconds / step; i++) tick([car], { ...idle, ...controls });
}
test("progressive throttle, braking to a halt and reversing", () => {
  const car = vehicle(-34, 0);
  run(car, 2, { gas: true });
  assert.ok(car.speed > 16 && car.speed < 21);
  run(car, 1.2, { brake: true });
  assert.ok(Math.abs(car.speed) < 1);
  run(car, 1, { brake: true });
  assert.ok(car.speed < -2);
});
test("grade affects coasting, parking on a bank holds still", () => {
  const climb = vehicle(300, 0),
    descent = vehicle(1300, 0);
  run(climb, 1, {});
  assert.equal(climb.x, 0);
  climb.speed = descent.speed = 20;
  run(climb, 0.5, {});
  run(descent, 0.5, {});
  assert.ok(climb.speed < descent.speed);
});
test("drift retains sideways momentum while normal tyres regain grip", () => {
  const car = vehicle(0, 0);
  car.speed = 25;
  run(car, 0.44, { steer: 1 });
  const slide = { ...car };
  run(slide, 0.3, { drift: true });
  run(car, 0.3, {});
  assert.ok(slide.slide > car.slide && slide.speed < car.speed);
});
test("rear impacts transfer momentum even across the lap seam", () => {
  const a = vehicle(length - 2, 0),
    b = vehicle(2, 0);
  a.speed = 22;
  b.speed = 10;
  const hit = tick([a, b], idle);
  assert.equal(hit?.kind, "kart");
  assert.ok(a.speed < 16 && b.speed > 16);
  assert.ok(Math.abs(a.speed + b.speed - 32) < 0.2);
});
test("side contact pushes the rival and separate overpass decks do not collide", () => {
  const a = vehicle(5, -1.29),
    b = vehicle(5, 1.29);
  a.speed = b.speed = 20;
  a.slide = 9;
  assert.equal(tick([a, b], idle)?.kind, "kart");
  assert.ok(b.slide > 4);
  assert.equal(tick([vehicle(106, 0), vehicle(1626, 0)], idle), undefined);
});
test("walls rebound, blocks stop the car and recovery avoids opponents", () => {
  const a = vehicle(0, 9.75);
  a.speed = 30;
  a.slide = 10;
  assert.equal(tick([a], idle)?.kind, "rail");
  assert.ok(a.slide < 0 && a.x <= 9.76);
  const b = vehicle(184.8, 9);
  b.speed = 40;
  assert.equal(tick([b], idle)?.kind, "block");
  assert.ok(b.speed < 0);
  const start = b.d;
  recover([b, vehicle(b.d, 0)]);
  assert.ok(b.d < start && b.x === 0 && b.speed === 0);
});
test("rivals can complete the circuit without escaping the barriers", () => {
  const cars = grid();
  for (let i = 0; i < 145 / step; i++) {
    tick(cars, idle);
    assert.ok(cars.every((car) => Math.abs(car.x) <= 9.76));
  }
  assert.ok(cars.slice(1).every((car) => car.d > length));
});

test("random pickup rows are safe, distinct and available to any kart once", () => {
  const items = spawn(() => 0.37);
  assert.ok(items.length > 0);
  for (let i = 0; i < items.length; i += 3) {
    const row = items.slice(i, i + 3);
    assert.equal(new Set(row.map((p) => p.x)).size, 3);
    assert.equal(new Set(row.map((p) => p.kind)).size, 3);
  }
  const item = items[0],
    a = vehicle(item.d, item.x),
    b = vehicle(item.d, item.x);
  collect(items, [vehicle(0, 0), a, b], step);
  assert.equal(a.power, item.kind);
  assert.equal(b.power, null);
  collect(items, [], 10, () => 0.8);
  assert.equal(item.cooldown, 0);
  assert.equal(new Set(items.slice(0, 3).map((p) => p.x)).size, 3);
});
test("boost is temporary, shield absorbs one strike, grip resists sliding out", () => {
  const car = vehicle(0, 0),
    item: Pickup = { x: 0, d: 0, kind: "Boost", cooldown: 0 };
  collect([item], [car], step);
  assert.ok(car.speed > 0);
  run(car, duration.Boost + 0.1, { gas: true });
  assert.equal(car.power, null);
  const rival = vehicle(3.95, 0);
  car.d = 0;
  car.speed = 24;
  car.power = "Shield";
  car.remaining = 8;
  tick([car, rival], idle);
  assert.equal(car.power, null);
  assert.ok(car.speed > 23 && rival.speed > 20);
  const normal = vehicle(1000, 0);
  normal.speed = 22;
  const extra = { ...normal, power: "Grip" as const, remaining: 3 };
  run(normal, 0.4, {});
  run(extra, 0.4, {});
  assert.ok(Math.abs(extra.x) < Math.abs(normal.x));
});
test("rivals finish with random power-ups in play", () => {
  for (let seed = 1; seed <= 3; seed++) {
    let state = seed;
    const rand = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    const items = spawn(rand),
      cars = grid();
    for (let i = 0; i < 150 / step; i++) {
      tick(cars, idle);
      collect(items, cars, step, rand);
    }
    assert.ok(cars.slice(1).every((c) => c.d > length));
  }
});
test("grid holds until green and only advances by time after the signal", () => {
  const lights = launch();
  assert.equal(lights.advance(10, false), 0);
  assert.equal(lights.stage, 0);
  for (let i = 1; i <= 5; i++) {
    assert.equal(lights.advance(0.4, true), 0);
    assert.equal(lights.stage, i);
    assert.equal(lights.advance(0, false), 0);
    assert.equal(lights.stage, i);
  }
  assert.ok(Math.abs(lights.advance(0.12, true) - 0.02) < 1e-6);
  assert.equal(lights.stage, 6);
  assert.equal(lights.advance(0.2, false), 0.2);
});
test("straight launch clears the other karts and reaches a pickup", () => {
  const cars = grid(),
    items = spawn(() => 0.5);
  for (let i = 0; i < 5 / step; i++) {
    assert.equal(tick(cars, { ...idle, gas: true }), undefined);
    collect(items, cars, step);
  }
  assert.ok(cars[0].power);
});

test("pickup rows vary in spacing and leave a clear run across the lap seam", () => {
  let seed = 42;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let lap = 0; lap < 100; lap++) {
    const rows = spawn(random).filter((_, i) => i % 3 === 0);
    const gaps = rows.map((row, i) => (rows[i + 1]?.d ?? rows[0].d + length) - row.d);
    assert.ok(rows.length >= 5 && rows.length <= 13);
    assert.ok(Math.min(...gaps) >= 220);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) > 60);
  }
});

test("analog steering reacts faster without changing digital steering or grip", () => {
  const analog = vehicle(0, 0),
    arrows = vehicle(0, 0);
  analog.speed = arrows.speed = 20;
  run(analog, 0.05, { steer: 0.6, tilt: true });
  run(arrows, 0.05, { steer: 0.6 });
  assert.ok(analog.steer > 0.36 && analog.steer < 0.6);
  assert.ok(Math.abs(arrows.steer - 0.6 * (1 - Math.exp(-0.4))) < 0.001);
  run(analog, 0.05, { steer: -0.6, tilt: true });
  assert.ok(analog.steer < 0);
});
