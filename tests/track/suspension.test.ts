import assert from "node:assert/strict";
import test from "node:test";
import { suspension } from "../../app/track/suspension";

test("suspension follows braking and cornering consistently across render rates", () => {
  const load = { roll: 1, acceleration: -12 };
  function simulate(fps: number) {
    const lean = suspension("bolt");
    lean(0, { roll: 0, acceleration: 0 });
    for (let i = 1; i < fps; i++) lean(i / fps, load);
    const tilt = { ...lean(1, load) };
    assert.ok(tilt.roll < 0 && tilt.pitch > 0);
    assert.deepEqual(lean(1, { roll: 0, acceleration: 0 }), tilt);
    return tilt.pitch;
  }
  assert.ok(Math.abs(simulate(30) - simulate(120)) < 0.0001);
  assert.ok(suspension("diesel")(0, load).pitch > suspension("carbon")(0, load).pitch);
});
