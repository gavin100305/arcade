import { test } from "node:test";
import assert from "node:assert/strict";
import { renderScale } from "../../app/render-scale";

test("3D resolution reacts to sustained load and recovers only after stable frames", () => {
  const scale = renderScale();
  const ratio = () => scale.ratio(3840, 2160, 2, 1920 * 1080);
  assert.equal(ratio(), 0.5);
  assert.equal(scale.ratio(640, 480, 1, 1920 * 1080), 1);
  for (let i = 0; i < 60; i++) scale.sample(1 / 60);
  scale.sample(1);
  assert.equal(ratio(), 0.5);
  for (let i = 0; i < 150; i++) scale.sample(1 / 30);
  assert.equal(ratio(), 0.34);
  for (let i = 0; i < 120; i++) scale.sample(1 / 60);
  assert.equal(ratio(), 0.34);
  for (let i = 0; i < 1300; i++) scale.sample(1 / 60);
  assert.equal(ratio(), 0.5);
});
