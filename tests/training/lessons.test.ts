import assert from "node:assert/strict";
import { test } from "node:test";
import { advance, catchCue, lessons, progressKey, type Game } from "../../app/training/lessons";

const games = Object.keys(lessons) as Game[];
test("each game has independent progress and accepts only the current drill", () => {
  assert.equal(new Set(games.map(progressKey)).size, games.length);
  for (const game of games) {
    let index = 0;
    for (const [action] of lessons[game]) {
      assert.equal(advance(game, index, game === "Racing" ? "Move" : "gas"), index);
      assert.equal(advance(game, index, action), index + 1);
      index++;
      assert.equal(advance(game, index, action), index);
    }
    assert.equal(index, lessons[game].length);
  }
});
test("catch timing uses the practice window and gives early and late feedback", () => {
  assert.deepEqual([218, 217, 0, -1].map(catchCue), ["Too early", "Caught!", "Caught!", "Too late"]);
});
