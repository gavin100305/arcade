import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { buildRobot } from "../../app/characters/robot";
import { pose, defaults } from "../../app/characters/pose";
import { teams } from "../../app/profile/guest";
import { positionKeeper, saveOffset } from "../../app/penalties/scene";
import { centre, radius, simulate, sample } from "../../app/penalties/kick";

// Only the jersey decal needs a canvas. The real geometry and pose run in Node.
test("a recorded save touches a visible triangle on every keeper kit", (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "OffscreenCanvas");
  if (!original) {
    Object.defineProperty(globalThis, "OffscreenCanvas", {
      configurable: true,
      value: class {
        getContext() {
          return { fillText() {}, clearRect() {} };
        }
      },
    });
    t.after(() => Reflect.deleteProperty(globalThis, "OffscreenCanvas"));
  }
  for (const id of teams.Penalties) {
    const bot = buildRobot(id);
    bot.root.scale.setScalar(0.73);
    for (const [x, y, dx, dy] of [
      [3, 0, 3, 0],
      [0, 1.5, 0.35, 1.75],
      [-2, 2, -2.2, 2.15],
    ]) {
      const dive = { ...centre, x: dx, y: dy };
      const flight = simulate({ ...centre, x, y }, dive);
      assert.equal(flight.result, "Saved");
      bot.root.position.set(0, 0.016, 0.19);
      pose(bot, { ...defaults(id), gear: "none", motion: "Idle", face: "Focused" }, flight.impact);
      positionKeeper(bot, dive, flight.impact, flight.impact);
      const { x: px, y: py, z: pz } = sample(flight.path, flight.impact);
      const ball = new T.Vector3(px, py, pz);
      bot.root.position.add(saveOffset(bot.root, ball));
      bot.root.updateMatrixWorld(true);
      // Independently intersect the ball with the posed triangles in world space.
      let touched = false;
      const triangle = new T.Triangle(),
        point = new T.Vector3();
      bot.root.traverseVisible((part) => {
        if (touched || !(part instanceof T.Mesh) || part.material.transparent) return;
        const {
          index,
          attributes: { position },
        } = part.geometry;
        for (let i = 0; i < (index?.count ?? position.count); i += 3) {
          triangle.setFromAttributeAndIndices(
            position,
            index ? index.getX(i) : i,
            index ? index.getX(i + 1) : i + 1,
            index ? index.getX(i + 2) : i + 2,
          );
          triangle.a.applyMatrix4(part.matrixWorld);
          triangle.b.applyMatrix4(part.matrixWorld);
          triangle.c.applyMatrix4(part.matrixWorld);
          if (triangle.closestPointToPoint(ball, point).distanceTo(ball) <= radius) {
            touched = true;
            break;
          }
        }
      });
      assert.ok(touched, id + " at " + x + "," + y);
    }
    bot.dispose();
  }
});
