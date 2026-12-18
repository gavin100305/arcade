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
