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

test("a single laptop view fills the screen and follows the host through a DNF", async () => {
  const { seeded, validSnapshot } = await import("../../app/track/snapshot");
  assert.deepEqual(viewport(1, 0), { x: 0, y: 0, w: 1, h: 1 });
  const host = round(4, 2, seeded("round"));
  const guest = round(4, 2, seeded("round"));
  assert.deepEqual(guest.items, host.items);
  host.items[0].cooldown = 6;
  host.cars[2].d = length * 2;
  const frame: import("../../app/track/snapshot").Snapshot = {
    time: 200,
    post: 1,
    left: 0,
    paused: false,
    waiting: false,
    cars: host.cars,
    times: [null, null, 158, null],
    completed: [0, 0, 2, 0],
    hits: host.cars.map(() => [0, ""]),
    items: host.items.map((p) => [p.x, p.kind, p.cooldown]),
  };
  assert.ok(validSnapshot(frame));
  assert.ok(JSON.stringify({ race: "a".repeat(22), data: frame }).length < 4096);
  guest.follow(frame, 0.016, 0);
  assert.equal(guest.done, true);
  assert.equal(guest.order()[0], 2);
  assert.equal(guest.completed[2], 2);
  assert.deepEqual(guest.items, host.items);
  assert.deepEqual(guest.times, frame.times);
});

test("guest controls move only the local kart before the host update, then yield to a pause or finish", () => {
  const host = round(2),
    guest = round(2);
  const inputs = [pad(), pad()];
  inputs[1].gas = true;
  inputs[1].steer = 1;
  const frame: import("../../app/track/snapshot").Snapshot = {
    time: green + 1,
    post: 0,
    left: null,
    paused: false,
    waiting: false,
    cars: host.cars,
    completed: [0, 0],
    times: [null, null],
    items: [],
    hits: [
      [0, ""],
      [0, ""],
    ],
  };
  const local = new Set([1]);
  for (let i = 0; i < 8; i++) guest.follow(frame, 1 / 60, i / 60, inputs, local);
  assert.ok(guest.cars[1].speed > 0.5);
  assert.ok(guest.cars[1].steer > 0);
  assert.equal(guest.cars[0].speed, 0);
  assert.equal(host.cars[1].speed, 0);
  assert.equal(guest.times[1], null);
  guest.follow(frame, 1 / 60, 0.4, inputs, local);
  assert.equal(guest.cars[1].speed, 0);
  guest.follow({ ...frame, paused: true }, 1 / 60, 0, inputs, local);
  assert.deepEqual(guest.cars[1], host.cars[1]);
  guest.follow({ ...frame, times: [null, 73], completed: [0, 1] }, 1 / 60, 0, inputs, local);
  assert.equal(guest.times[1], 73);
  assert.equal(guest.cars[1].speed, 0);
});

test("compact direct packets retain driver state and results and reject invalid items", async () => {
  const { packFrame, unpackFrame, seeded } = await import("../../app/track/snapshot");
  const host = round(4, 5, seeded("packet"));
  host.advance(
    green + 2,
    host.cars.map(() => ({ ...pad(), gas: true })),
    noop,
    noop,
  );
  host.items[0].cooldown = 4;
  const frame: import("../../app/track/snapshot").Snapshot = {
    time: host.time,
    post: 0,
    left: 24,
    paused: false,
    waiting: false,
    cars: host.cars,
    completed: [5, 4, 4, 3],
    times: [342.123456, null, null, null],
    items: host.items.map((p) => [p.x, p.kind, p.cooldown]),
    hits: host.cars.map(() => [0, ""]),
  };
  const data = packFrame(frame);
  const countdown = { ...data, paused: true, countdown: 3 };
  assert.equal(unpackFrame(countdown)?.countdown, 3);
  assert.equal(unpackFrame({ ...countdown, paused: false }), undefined);
  assert.equal(unpackFrame({ ...countdown, countdown: 4 }), undefined);
  assert.ok(JSON.stringify(data).length < 1100);
  const result = unpackFrame(JSON.parse(JSON.stringify(data)))!;
  assert.deepEqual(result.times, frame.times);
  assert.deepEqual(
    result.items,
    frame.items.map(([x, k, c]) => [x, k, Number(c > 0)]),
  );
  assert.ok(Math.abs(result.cars[2].speed - frame.cars[2].speed) < 0.001);
  assert.equal(unpackFrame({ ...data, items: [1099] }), undefined);
  assert.equal(unpackFrame({ ...data, cars: [[]] }), undefined);
});
