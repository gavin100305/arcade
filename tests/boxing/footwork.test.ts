import { test } from "node:test";
import assert from "node:assert/strict";
import { combat } from "../../app/boxing/combat";
import { match, advance } from "../../app/boxing/rules";
import { encoder, decoder, direction } from "../../app/boxing/wire";
import {
  footwork,
  contactEdge,
  boundary,
  still,
  pursuit,
  relative,
  onCanvas,
  ringsideYaw,
} from "../../app/boxing/footwork";
test("a retreat beats the jab and a distant punch cannot score", () => {
  const m = match();
  advance(m, 3);
  for (let i = 0; i < 60; i++)
    combat(m, ["Jab", null], 1 / 60, [still, { x: 1, z: 0 }]);
  assert.equal(m.players[1].hp, 100);
});
test("inertia compresses the rope and rebounds into play", () => {
  const m = match(),
    p = m.players[0];
  p.x = -contactEdge;
  p.vx = -5;
  let peak = 0;
  for (let i = 0; i < 25; i++) {
    footwork(m, [], 1 / 60);
    peak = Math.max(-p.x, peak);
  }
  assert.ok(peak > contactEdge + 0.25 && peak < boundary);
  assert.ok(p.vx > 0 && p.x > -contactEdge);
});
test("corner pressure keeps both fighters in bounds and separated", () => {
  const m = match();
  for (let i = 0; i < 480; i++)
    footwork(
      m,
      [
        { x: 1, z: 1 },
        { x: 1, z: 1 },
      ],
      1 / 60,
    );
  assert.ok(
    m.players.every((p) => Math.max(Math.abs(p.x), Math.abs(p.z)) < boundary),
  );
  assert.ok(relative(m.players[0], m.players[1]).d > 1.54);
});
test("CPU pursues from across the canvas and circles in range", () => {
  const m = match();
  m.players[0].x = -3.3;
  m.players[1].x = 3.4;
  for (let i = 0; i < 180; i++) {
    m.age += 1 / 60;
    footwork(m, [still, pursuit(m)], 1 / 60);
  }
  assert.ok(relative(m.players[0], m.players[1]).d < 2.3);
  assert.ok(Math.abs(m.players[1].z) > 0.04);
});
test("movement and strike are independent on the wire", () => {
  const pad = encoder(),
    read = decoder();
  pad.press("Cross");
  pad.press(null);
  pad.move({ x: 1, z: -1 });
  const p = pad.sample();
  assert.ok(direction(p.steer).z < -0.7);
  assert.equal(read(p.steer, p.gas), "Cross");
  pad.move({ x: -1, z: 0 });
  assert.equal(read(pad.sample().steer, false), null);
  assert.equal(direction(pad.sample().steer).x, -1);
});

import { strandProfile } from "../../app/boxing/ropes";
test("paired stick preserves small inputs and the release dead zone", () => {
  const pad = encoder();
  pad.move({ x: 0.3, z: -0.15 });
  const d = direction(pad.sample().steer);
  assert.ok(Math.abs(d.x - 0.3) < 0.005 && Math.abs(d.z + 0.15) < 0.005);
  pad.move(still);
  assert.deepEqual(direction(pad.sample().steer), still);
});
test("two separated contacts deform one strand independently and damp after release", () => {
  const s = strandProfile(),
    left = { at: -2, depth: 0.32 },
    right = { at: 2, depth: 0.31 };
  s.step([left, right], 1 / 60);
  assert.ok(s.read(-2) > 0.3 && s.read(2) > 0.3);
  s.step([right], 1 / 60);
  assert.ok(s.read(-2) > 0.28);
  for (let i = 0; i < 140; i++) s.step([right], 1 / 60);
  assert.ok(s.read(-2) < 0.12 && s.read(2) > 0.3);
  assert.equal(s.read(3.94), 0);
});

test("screen-relative input keeps speed while the camera orbits", () => {
  const d = onCanvas({ x: 0.3, z: 0 }, Math.PI / 2);
  assert.ok(Math.abs(d.x) < 1e-6);
  assert.equal(d.z, -0.3);
});
test("a directional dodge commits to a side, while neutral dodge steps back", () => {
  for (const z of [-1, 0, 1]) {
    const m = match();
    advance(m, 3);
    const [p] = m.players;
    combat(m, ["Dodge", null], 1 / 60, [{ x: 0, z }]);
    for (let i = 0; i < 15; i++) combat(m, [null, null], 1 / 60);
    if (z) {
      assert.ok(p.z * z > 0.34);
      assert.equal(p.slip, -z);
    } else {
      assert.ok(p.x < -1.21);
      assert.equal(p.slip, 0);
    }
  }
});

test("both guards stay separated as fighters circle, stop or skip a snapshot", () => {
  let yaw = 0;
  for (const sign of [1, -1]) {
    for (let n = 0; n <= 360; n++) {
      const angle = (sign * n * Math.PI) / 90;
      const b = { x: 1.65 * Math.cos(angle), z: 1.65 * Math.sin(angle) };
      yaw = ringsideYaw(still, b, yaw, 1 / 60);
      assert.ok(onCanvas(b, -yaw).x > 1.45);
    }
  }
  const b = { x: -1, z: 1.32 };
  for (let n = 0; n < 120; n++) {
    yaw = ringsideYaw(still, b, yaw, 1 / 60);
    assert.ok(onCanvas(b, -yaw).x > 1.45);
  }
});
test("fighters leaning into one another plant their feet and can still circle", () => {
  const m = match();
  const [a, b] = m.players;
  a.x = -0.79;
  b.x = 0.79;
  const forward = { x: 1, z: 0 },
    back = { x: -1, z: 0 };
  for (let i = 0; i < 60; i++) footwork(m, [forward, back], 1 / 60);
  assert.ok(a.travel + b.travel < 1e-6);
  assert.ok(Math.abs(a.vx - b.vx) < 1e-6);
  footwork(m, [{ x: 0, z: 1 }, back], 1 / 60);
  assert.ok(a.vz > 0.5);
});
test("a jab carries forward more than a committed power shot", () => {
  const speed = (action: "Jab" | "Uppercut") => {
    const m = match();
    m.players[0].action = action;
    for (let i = 0; i < 6; i++) footwork(m, [{ x: 1, z: 0 }], 1 / 60);
    return m.players[0].vx;
  };
  assert.ok(speed("Jab") > 2 * speed("Uppercut"));
});
