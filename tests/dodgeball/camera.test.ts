import { test } from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { lengths, formations, marks, gameCamera, depth, ballRadius } from "../../app/dodgeball/court";

for (const length of lengths)
  test(length + " m court fits the camera and leaves room for the score", () => {
    for (const [width, height] of [
      [1440, 810],
      [1024, 600],
      [1024, 768],
      [820, 1180],
      [1920, 800],
    ]) {
      const camera = new PerspectiveCamera();
      gameCamera(camera, length, width / height);
      for (const side of [-1, 1])
        for (const row of [-1, 1]) {
          for (const h of [0, 2.85]) {
            const p = new Vector3((side * length) / 2, h, (row * depth) / 2).project(camera);
            assert.ok(Math.abs(p.x) < 0.98 && p.y < 0.8 && p.y > -0.92, JSON.stringify({ width, height, p }));
          }
        }
      for (const formation of formations) {
        for (const p of marks(length, formation)) {
          const point = p.clone().project(camera);
          assert.equal(Math.sign(p.x), Math.sign(point.x));
          assert.equal(Math.sign(p.z), -Math.sign(point.y));
        }
      }
      const farBall = new Vector3(ballRadius, ballRadius, -depth / 2).project(camera);
      assert.ok(farBall.x * width >= 12);
    }
  });

import { craneCamera } from "../../app/dodgeball/court";
import { labels, overlaps } from "../../app/dodgeball/tags";

for (const length of lengths) {
  test(length + " m crossfire labels clear all four bodies and both loaded balls", () => {
    for (const [w, h] of [
      [1024, 600],
      [1024, 768],
      [1440, 810],
      [820, 1180],
      [1920, 800],
    ]) {
      const camera = new PerspectiveCamera();
      gameCamera(camera, length, w / h);
      const feet = marks(length, "Crossfire");
      const balls = [-1, 1].map((side) => new Vector3(side * 2.18, 1.83, -1.32));
      const { tags, bodies } = labels(camera, w, h, feet, balls);
      for (const tag of tags) {
        assert.ok(tag);
        for (const b of bodies) assert.ok(!overlaps(tag.bounds, b));
        for (const other of tags) if (other && other !== tag) assert.ok(!overlaps(tag.bounds, other.bounds));
        for (const p of balls) {
          const q = p.clone().project(camera);
          const x = ((1 + q.x) * w) / 2,
            y = ((1 - q.y) * h) / 2;
          const r =
            (p
              .clone()
              .add(new Vector3(ballRadius, 0, 0))
              .project(camera).x -
              q.x) *
            w *
            0.65;
          assert.ok(!overlaps(tag.bounds, { left: x - r, right: x + r, top: y - r, bottom: y + r }));
        }
      }
    }
  });
  test(length + " m opening lift keeps athletes in frame and settles without a final zoom", () => {
    for (const aspect of [4 / 3, 16 / 9, 2.4]) {
      const end = new PerspectiveCamera(),
        camera = new PerspectiveCamera();
      gameCamera(end, length, aspect);
      let last = Infinity;
      for (let i = 0; i <= 60; i++) {
        craneCamera(camera, end, length, i / 60);
        const edge = new Vector3(length / 2, 2.35, 4.5).project(camera);
        assert.ok(edge.x <= last + 1e-6);
        last = edge.x;
        for (const p of marks(length, "Corners")) {
          for (const y of [0, 2.48]) {
            const v = p.clone().setY(y).project(camera);
            assert.ok(Math.abs(v.y) < 1 && Math.abs(v.x) < 1, JSON.stringify({ aspect, i, v }));
          }
        }
      }
      const p = new Vector3(3, 1, 4);
      assert.ok(p.clone().project(camera).distanceTo(p.clone().project(end)) < 1e-6);
    }
  });
}
