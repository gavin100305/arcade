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
