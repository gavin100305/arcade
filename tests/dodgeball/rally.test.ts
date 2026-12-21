import { test } from "node:test";
import assert from "node:assert/strict";
import { clock, step, rally, input, possess, point, sweep, carrying, hand } from "../../app/dodgeball/rally";
function lane() {
  const s = rally();
  s.players.forEach((p, i) => {
    p.x = i < 2 ? -4 : 4;
    p.z = i % 2 ? 3 : 0;
  });
  Object.assign(s.balls[0], point(-2.52, 1.36, 0), { vx: -30, from: 2 });
  return s;
}
const grab = { ...input(), catch: true };
test("sweep finds a fast crossing and respects a near miss", () => {
  assert.equal(sweep(point(-3), point(3), point(1), point(-1), 1), 3 / 8);
  assert.equal(sweep(point(-3, 1.01), point(3, 1.01), point(), point(), 1), Infinity);
});
test("two balls compete for one catch, only an earlier out can return", () => {
  const s = lane();
  s.players[1].out = true;
  Object.assign(s.balls[1], s.balls[0], { id: 1, from: 3 });
  step(s, [grab]);
  assert.equal(s.players[0].catches, 1);
  assert.ok(s.players[0].out);
  assert.ok(s.players[2].out);
  assert.ok(!s.players[1].out);
  assert.equal(carrying(s, 0), undefined);
  const a = lane();
  Object.assign(a.balls[1], a.balls[0], { id: 1, z: 3, from: 3, vx: -100 });
  step(a, [grab]);
  assert.ok(a.players[1].out);
  assert.equal(a.players[0].saves, 0);
});
test("catch changes ownership and eliminates the thrower, turning 1v2 into 2v1", () => {
  const s = lane();
  s.players[1].out = true;
  step(s, [grab]);
  assert.equal(s.balls[0].owner, 0);
  assert.deepEqual(
    s.players.map((p) => p.out),
    [false, false, true, false],
  );
  assert.ok(s.players[1].safe);
});
test("backwards and late catches fail, hits drop possession", () => {
  const s = lane();
  s.players[0].yaw = -Math.PI / 2;
  s.balls[0].vx = -120;
  step(s, [grab]);
  assert.ok(s.players[0].out);
  const a = lane();
  possess(a, a.balls[1], a.players[0]);
  a.balls[0].vx = -120;
  step(a, [grab]);
  assert.equal(a.balls[1].owner, -1);
});
test("floor before contact neutralizes a shot and the ball continues rolling", () => {
  const s = lane();
  Object.assign(s.balls[0], { y: 0.24, vy: -5, vx: -85 });
  step(s, []);
  assert.ok(!s.players[0].out);
  assert.equal(s.balls[0].from, -1);
  Object.assign(s.balls[0], { y: 0.23, vy: 0 });
  const x = s.balls[0].x;
  step(s, []);
  assert.ok(s.balls[0].x < x);
});
test("contested pickups use distance then stable tie break", () => {
  const s = lane();
  Object.assign(s.balls[0], point(-4, 0.23, 0.4), { from: -1, vx: 0 });
  s.players[1].z = 0.6;
  step(s, []);
  assert.equal(s.balls[0].owner, 1);
});
test("same outcome at 30, 60 and 120 Hz, release follows the grip", () => {
  function run(fps: number) {
    const s = lane();
    possess(s, s.balls[0], s.players[0]);
    const advance = clock();
    for (let i = 0; i < fps; i++)
      advance(1 / fps, () => {
        step(s, [{ ...input(), fire: !s.tick }]);
        const b = s.balls[0];
        if (b.owner === 0) assert.equal(b.x, hand(s.players[0]).x);
      });
    assert.ok(s.players[2].out);
    return s;
  }
  assert.deepEqual(run(30), run(60));
  assert.deepEqual(run(120), run(60));
});

test("opening rush to 1v2 to catch-and-return without editing match state", async () => {
  const { drill } = await import("../../app/dodgeball/drill");
  const s = rally();
  let outnumbered = false;
  while (s.tick < 480 && !s.players[0].saves) {
    const u = s.players.map((p, i) => drill(s, i));
    u[0] = input();

    if (s.players[1].out && s.balls.some((b) => b.from >= 2 && Math.abs(s.players[0].x - b.x) < 3.4))
      u[0].catch = true;
    step(s, u);
    if (s.players.map((p) => +!p.out).join("") === "1011") outnumbered = true;
  }
  assert.ok(outnumbered);
  assert.equal(s.players.map((p) => +!p.out).join(""), "1101");
});

import { keyboard, drill } from "../../app/dodgeball/drill";
function fakeKeys() {
  const source = new EventTarget();
  function emit(code: string, time: number, up = false, ctrlKey = false) {
    const event = Object.assign(new Event(up ? "keyup" : "keydown"), { code, ctrlKey });
    Object.defineProperty(event, "timeStamp", { value: time });
    source.dispatchEvent(event);
  }
  return { keys: keyboard(false, source as Window), emit };
}
test("the stock keyboard drill samples F at the same simulation boundary on every display", () => {
  for (const fps of [30, 60, 120]) {
    const { keys, emit } = fakeKeys(),
      advance = clock(),
      s = rally();
    emit("KeyF", 4551);
    emit("KeyF", 4552, true);
    for (let n = 1; n <= 5 * fps; n++)
      advance(1 / fps, (behind) => {
        const u = keys.sample((n * 1000) / fps - behind);
        if (u.catch) assert.equal(s.tick + 1, 274);
        step(s, [u, drill(s, 1), drill(s, 2), drill(s, 3)]);
      });
    assert.equal(s.players[0].saves, 1);
    keys.dispose();
  }
});
test("modified key releases clear movement and charge", () => {
  const { keys, emit } = fakeKeys();
  for (const key of ["KeyD", "Space"]) emit(key, 1);
  for (const key of ["KeyD", "Space"]) emit(key, 3, true, true);
  assert.ok(keys.sample(2).charge);
  const u = keys.sample();
  assert.equal(u.x, 0);
  assert.ok(!u.charge);
  keys.dispose();
});
test("catch expires before a late impact", () => {
  const s = lane();
  s.balls[0].vx = 0;
  s.balls[0].x = 0;
  step(s, [grab]);
  for (let i = 0; i < 14; i++) step(s, []);
  Object.assign(s.balls[0], point(-2.5, 1.36, 0), { vx: -110, from: 2 });
  step(s, []);
  assert.ok(s.players[0].out);
});
