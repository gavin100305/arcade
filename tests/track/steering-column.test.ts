import assert from "node:assert/strict";
import test from "node:test";
import { CylinderGeometry, Mesh, Vector3 } from "three";
import { karts, type KartId } from "../../app/characters/kart";
import { buildRobot } from "../../app/characters/robot";
import { defaults, pose } from "../../app/characters/pose";

if (typeof OffscreenCanvas === "undefined") {
  Object.defineProperty(globalThis, "OffscreenCanvas", {
    configurable: true,
    value: class { getContext() { return { fillText() {}, clearRect() {} }; } },
  });
}

test("the steering shaft meets its joint throughout steering and suspension travel", () => {
  for (const id of Object.keys(karts) as KartId[]) {
    const bot = buildRobot(id);
    const shaft = bot.root.getObjectByName("HubShaft") as Mesh<CylinderGeometry>;
    const column = bot.root.getObjectByName("SteeringColumn")!;
    const lower = bot.root.getObjectByName("LowerShaft") as Mesh<CylinderGeometry>;
    const rack = bot.root.getObjectByName("Rack")!;
    const length = lower.geometry.parameters.height;
    const half = shaft.geometry.parameters.height / 2;
    for (const steering of [-1, -0.45, 0, 0.45, 1]) {
      pose(bot, { ...defaults(id), steering, motion: "Idle" }, 1);
      bot.kart!.chassis.rotation.set(0.05, 0, steering * 0.08);
      const start = shaft.localToWorld(new Vector3(0, -half, 0));
      const end = shaft.localToWorld(new Vector3(0, half, 0));
      const top = lower.localToWorld(new Vector3(0, -length / 2, 0));
      const bottom = lower.localToWorld(new Vector3(0, length / 2, 0));
      assert.ok(top.distanceTo(end) < 1e-6, id);
      assert.ok(bottom.distanceTo(rack.getWorldPosition(new Vector3())) < 1e-6, id);
      assert.ok(start.distanceTo(bot.wheel.getWorldPosition(new Vector3())) < 1e-6, id);
      assert.ok(end.distanceTo(column.getWorldPosition(new Vector3())) < 1e-6, id);
    }
    bot.dispose();
  }
});
