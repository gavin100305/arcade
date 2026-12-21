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
