import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Vector3 } from "three";
import { buildRobot } from "../../app/characters/robot";
import { defaults, pose } from "../../app/characters/pose";
import { contactTime, moves } from "../../app/boxing/combat";
import { match } from "../../app/boxing/rules";
import { striking } from "../../app/boxing/striking";
import { knockdownPose } from "../../app/boxing/knockdown";
import { boundary } from "../../app/boxing/footwork";

// Only the jersey artwork needs a canvas. Keep actual joint transforms.
if (typeof OffscreenCanvas === "undefined") {
  Object.defineProperty(globalThis, "OffscreenCanvas", {
    configurable: true,
    value: class { getContext() { return { fillText() {}, clearRect() {} }; } },
  });
}

test("all punch types reach the opponent's rounded helmet on the damage tick", () => {
  const attacker = buildRobot("king");
  const defender = buildRobot("bandit");
  for (const action of ["Jab", "Cross", "Uppercut"] as const) {
    for (const range of [1.58, 1.95, moves[action][4]]) {
      const [p, q] = match().players;
      p.x = 0;
      q.x = range;
      p.aim = Math.PI / 2;
      p.action = action;
      p.connected = true;
      p.elapsed = contactTime(action);
      q.stun = moves[action][5];
      for (let t = 0; t < 6; t += 0.37) {
        pose(attacker, { ...defaults("king"), motion: "Idle" }, t);
        pose(defender, { ...defaults("bandit"), motion: "Idle" }, t);
        defender.root.position.x = range;
        striking(attacker, p, q, t, 0);
        striking(defender, q, p, t, 0);
        const arm = action === "Cross" ? attacker.right : attacker.left;
        const glove = arm.glove.localToWorld(new Vector3(0, -0.15, 0));
        const center = defender.head.worldToLocal(glove);
        // Rounded helmet = inner box + 0.198 fillet. The glove contains a
        // sphere of radius 0.23. Both distances must be in helmet space.
        const closest = center.clone().clamp(
          new Vector3(-0.217, -0.103, -0.14), new Vector3(0.217, 0.103, 0.14),
        );
        const gap = (center.distanceTo(closest) - 0.198) * defender.head.scale.x - 0.23;
        assert.ok(gap <= 0 && gap > -0.18, `${action} at ${range} has gap ${gap}`);
      }
    }
  }
});

test("knockdowns stay above the mat and sit up before the ropes", () => {
  const bot = buildRobot("lucky");
  const [p, q] = match().players;
  p.downs = 1;
  for (const x of [1, 2.2, 2.5, 2.9, 3.45, 3.95, 4.12]) {
    p.x = x;
    q.x = x - 2;
    bot.root.position.x = x;
    for (const age of [0, 0.27, 0.52, 0.65, 0.75, 1.2, 3, 4.4, 5.68]) {
      pose(bot, { ...defaults("lucky"), motion: "Idle" }, age);
      striking(bot, p, q, age, 0);
      knockdownPose(bot, p, q, age);
      bot.root.updateMatrixWorld();
      const bounds = new Box3().setFromObject(bot.head, true);
      assert.ok(bounds.min.y >= -0.01, `head at ${bounds.min.y}`);
      if (age === 0.75) {
        assert.ok(bounds.max.x < boundary, `head at ${bounds.max.x} near x=${x}`);
        if (x === 1) assert.ok(bounds.min.y < 0.08);
        if (x > 3.9) assert.ok(bounds.min.y > 0.85);
      }
      if (age === 5.68) assert.ok(bounds.min.y > 1.8);
    }
  }
});
