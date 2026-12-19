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
import { crowdResponse } from "../../app/boxing/ringside";
test("counter cues fire once and audience intensity decays between exchanges", () => {
  const m = match(),
    read = calls(),
    react = crowdResponse();
  advance(m, 3);
  read(m);
  m.stats[0].counters++;
  m.players[1].hp -= 13;
  const event = read(m);
  assert.equal(event, "counter");
  const peak = react(m, 1, event);
  assert.ok(peak > 0.8);
  assert.equal(read(m), undefined);
  assert.ok(react(m, 3, undefined) < 0.1);
  m.players[1].hp = 20;
  assert.ok(react(m, 4, undefined) > 0.2);
});

test("wind-up, guard and clean contact give separate cues even with practice health resets", () => {
  const m = match(),
    cue = calls();
  advance(m, 3);
  cue(m);
  m.stats[0].thrown++;
  assert.equal(cue(m), "swing");
  m.stats[1].blocks++;
  assert.equal(cue(m), "guard");
  assert.equal(cue(m), undefined);
  m.stats[0].thrown++;
  m.stats[0].landed++;
  assert.equal(cue(m), "hit");
  assert.equal(cue(m), undefined);
});
