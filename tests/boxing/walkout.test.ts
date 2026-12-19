import { test } from "node:test";
import assert from "node:assert/strict";
import { teams } from "../../app/profile/guest";
import { matchup } from "../../app/boxing/walkout";

test("every library boxer gets a distinct opponent", () => {
  for (const boxer of teams.Boxing) {
    const [lead, rival] = matchup(boxer);
    assert.equal(lead, boxer);
    assert.notEqual(lead, rival);
    assert.ok(teams.Boxing.includes(rival));
  }
});

test("direct links and invalid roster picks use the featured matchup", () => {
  for (const value of [null, "", "bolt", "constructor"])
    assert.deepEqual(matchup(value), ["king", "bandit"]);
});

import { climbPose } from "../../app/boxing/entry";
test("sequential boot loads, top strand compression, landing and recoil", () => {
  const plant = climbPose(8.28),
    brace = climbPose(8.83),
    apex = climbPose(9.11);
  assert.ok(plant.sag[0] < -0.09 && brace.sag[1] < -0.15);
  assert.ok(apex.front.z > 0 && apex.back.z < 0 && apex.hips.height > 1.85);
  assert.ok(apex.sag[3] < -0.3);
  for (let t = 8.8; t < 9.72; t += 0.005) {
    const { front, back, sag } = climbPose(t);
    for (const foot of [front, back])
      if (Math.abs(foot.z) < 0.1 && foot.height > 1)
        assert.ok(foot.height > 1.66 + sag[3] + 0.045);
  }
  assert.equal(climbPose(10).front.height, 0);
  assert.equal(climbPose(10).back.height, 0);
  assert.ok(climbPose(9.89).sag[3] > 0);
  assert.ok(climbPose(11).sag.every((y) => Math.abs(y) < 0.001));
});
