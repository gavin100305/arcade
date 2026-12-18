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
