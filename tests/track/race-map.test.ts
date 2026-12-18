import { test } from "node:test";
import assert from "node:assert/strict";
import { positions } from "../../app/track/race-map";
import { grid } from "../../app/track/physics";
import { length } from "../../app/track/circuit";

test("all four pins remain legible at the start and when a rival is lapped", () => {
  const cars = grid();
  assert.deepEqual(
    positions(cars).map((p) => p.rank),
    [4, 2, 3, 1],
  );
  cars.forEach((car, i) => (car.d = -3 + i * length));
  const pins = positions(cars);
  assert.deepEqual(
    pins.map((p) => p.rank),
    [4, 3, 2, 1],
  );
  for (const a of pins)
    for (const b of pins)
      if (a !== b) {
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 76);
        assert.ok(Math.abs(a.anchorX - b.anchorX) < 3);
      }
});
