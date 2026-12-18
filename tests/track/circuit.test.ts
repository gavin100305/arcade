import { test } from "node:test";
import assert from "node:assert/strict";
import { frame, length, samples, halfWidth, selectCircuit } from "../../app/track/circuit";
import { barriers } from "../../app/track/obstacles";

test("Sunburst Keys loops continuously, with room for both outer rails at the tightest bends", () => {
  assert.ok(length > 3000);
  assert.equal(halfWidth * 2, 20);
  assert.ok(frame(length).point.distanceTo(frame(0).point) < 1e-6);
  assert.ok(frame(-0.01).forward.dot(frame(0.01).forward) > 0.999);
  for (const [i, f] of samples.entries()) {
    const next = samples[(i + 1) % samples.length];
    assert.ok(f.up.y > 0.95);
    for (const side of [-11.6, 11.6]) {
      assert.ok(next.at(side).sub(f.at(side)).dot(f.forward) > 0, "Folded rail at sample " + i);
    }
  }
});

test("all three crossings clear the lower road and the camera", () => {
  const crossings: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i].point;
    for (let j = i + 24; j < Math.min(samples.length, i + samples.length - 24); j++) {
      const b = samples[j].point;
      const distance = Math.hypot(a.x - b.x, a.z - b.z);
      if (distance < 23) assert.ok(Math.abs(a.y - b.y) > 8, "Insufficient deck separation");
      if (distance < 2 && crossings.every((prev) => i - prev > 10)) crossings.push(i);
    }
  }
  assert.equal(crossings.length, 3);
});
test("successive roadblocks leave a recovery straight", () => {
  for (const [i, block] of barriers.entries()) {
    const next = barriers[(i + 1) % barriers.length];
    assert.ok((next.distance - block.distance + length) % length >= 60);
  }
});

test("apex radii and elevation changes stay gradual through the switchbacks", () => {
  for (let d = 0; d < length; d++) {
    const f = frame(d);
    const yaw = Math.abs(f.right.dot(frame(d + 2).forward));
    assert.ok(yaw < 2 / 19, "Sharp bend at " + d);
    assert.ok(Math.abs(f.forward.y) < 0.18, "Steep gradient at " + d);
  }
});

test("Kitsune Pass has continuous rails, a clear route and a reversible circuit selection", () => {
  const coast = length;
  try {
    selectCircuit(true);
    assert.ok(length > 3500 && length !== coast);
    assert.ok(frame(-0.01).forward.dot(frame(0.01).forward) > 0.999);
    for (const [i, f] of samples.entries()) {
      const next = samples[(i + 1) % samples.length];
      assert.ok(Math.abs(f.forward.y) < 0.17);
      for (const side of [-11.6, 11.6]) assert.ok(next.at(side).sub(f.at(side)).dot(f.forward) > 0);
      for (let j = i + 24; j < Math.min(samples.length, i + samples.length - 24); j++) {
        assert.ok(f.point.distanceToSquared(samples[j].point) > 24 ** 2);
      }
    }
  } finally {
    selectCircuit(false);
  }
  assert.equal(length, coast);
});
