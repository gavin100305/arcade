import assert from "node:assert/strict";
import { test } from "node:test";
import { calls } from "../../app/boxing/ringside";
import { advance, award, knockdown, match } from "../../app/boxing/rules";

test("ringside reacts once per impact and phase, including a recovery and final decision", () => {
  const m = match(),
    cue = calls();
  advance(m, 3);
  assert.equal(cue(m), "bell");
  assert.equal(cue(m), undefined);
  m.players[1].hp -= 23;
  assert.equal(cue(m), "heavy");
  assert.equal(cue(structuredClone(m)), undefined);
  knockdown(m, 1);
  assert.equal(cue(m), "down");
  advance(m, 5.8);
  assert.equal(cue(m), "recovery");
  award(m, 0);
  assert.equal(cue(m), "bell");
  advance(m, 4);
  cue(m);
  advance(m, 3);
  cue(m);
  award(m, 0);
  assert.equal(cue(m), "victory");
  assert.equal(cue(m), undefined);
});
