import { test } from "node:test";
import assert from "node:assert/strict";
import { combat, moves, contactTime } from "../../app/boxing/combat";
import { advance, match } from "../../app/boxing/rules";
import { extension, strikePhase } from "../../app/boxing/striking";

test("contact is the first fully extended frame and survives a 30 Hz draw", () => {
  for (const move of ["Jab", "Cross", "Uppercut", "Kick", "Slam"] as const) {
    const m = match();
    advance(m, 3);
    for (let i = 1; i <= moves[move][3]; i++) {
      combat(m, [move, null], 1 / 60);
      const landed = m.stats[0].landed === 1;
      assert.equal(landed, i === moves[move][3], move);
      assert.equal(
        extension(move, m.players[0].elapsed) > 0.99999,
        landed,
        move,
      );
    }
    const contact = contactTime(move);
    assert.equal(
      strikePhase(move, contact + 1 / 60),
      strikePhase(move, contact),
    );
    assert.equal(extension(move, contact + 1 / 60), 1);
    assert.equal(extension(move, moves[move][0]), 0);
  }
});
