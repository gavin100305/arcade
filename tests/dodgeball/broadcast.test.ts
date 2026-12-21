import { test } from "node:test";
import assert from "node:assert/strict";
import { lastPlay } from "../../app/dodgeball/broadcast";
import { rally } from "../../app/dodgeball/rally";
test("no replay before whistle, after a gap or on a late restore", () => {
  for (const gap of [0, 24, 300]) {
    const s = rally(),
      clip = lastPlay();
    s.balls[0].from = 2;
    for (; s.tick < 80; s.tick++) clip.record(s);
    assert.equal(clip.available(), false);
    s.tick += gap;
    s.phase = "finished";
    clip.record(s);
    assert.equal(clip.available(), !gap);
    if (!gap) {
      assert.equal(clip.frame(1000)?.tick, 30);
      assert.equal(clip.frame(1000)?.phase, "play");
      assert.equal(clip.frame(5000), undefined);
    }
  }
});
