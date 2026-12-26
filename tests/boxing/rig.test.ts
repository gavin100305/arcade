import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import { buildRobot } from "../../app/characters/robot";
import { defaults, pose } from "../../app/characters/pose";
import { contactTime, moves } from "../../app/boxing/combat";
import { match } from "../../app/boxing/rules";
import { striking } from "../../app/boxing/striking";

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
