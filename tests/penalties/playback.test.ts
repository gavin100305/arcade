import assert from "node:assert/strict";
import { test } from "node:test";
import { enqueue, type ScreenTurn } from "../../app/penalties/playback";
import { flick } from "../../app/penalties/gesture";
import { centre, validAim } from "../../app/penalties/kick";
import { startDuel, submit, nextKick } from "../../lib/pairing/shootout";

test("a paused guest retains each reveal through polls, host advances and a rematch", () => {
  const d = startDuel(false, "Pro");
  const view = () => ({ id: "one", board: structuredClone(d.board) });
  let q: ScreenTurn[] = [view()];
  const initial = view();
  for (let i = 0; i < 3; i++) {
    submit(d, 0, i, centre);
    q = enqueue(q, view());
    submit(d, 1, i, { ...centre, x: 2 });
    q = enqueue(q, view());
    q = enqueue(q, view());
    nextKick(d, i, false);
    q = enqueue(q, view());
  }
  assert.equal(q.length, 4);
  assert.deepEqual(
    q.map((item) => item.board.last?.result),
    ["Goal", "Goal", "Goal", undefined],
  );
  const recovered = enqueue([initial], view());
  assert.deepEqual(
    recovered.map((item) => item.board.results),
    q.map((item) => item.board.results),
  );
  assert.equal(recovered[0].board.last?.shot.x, 0);
  assert.equal(recovered[1].board.last?.shot.x, 2);
  const fresh = enqueue(q, { id: "two", board: startDuel(false, "Rookie").board });
  assert.deepEqual(
    fresh.map((item) => item.id),
    ["one", "one", "one", "two"],
  );
});

test("flick velocity changes power, curved shots add spin and keepers can dive low", () => {
  const start = { x: 0.5, y: 1.32, t: 5 },
    end = { x: 0.9, y: 0.4, t: 210 };
  assert.equal(flick([start, start], true), undefined);
  assert.equal(flick([start, { ...start, x: 1 }], true), undefined);
  const fast = flick([start, end], true)!;
  assert.ok(fast.power > flick([start, { ...end, t: 700 }], true)!.power);
  assert.equal(fast.spin, 0);
  assert.ok(flick([start, { x: 0.52, y: 0.86, t: 105 }, end], true)!.spin > 0);
  const dive = flick([start, { x: 0.1, y: 1, t: 86 }], false)!;
  assert.ok(validAim(dive) && dive.x < 0 && dive.y === 0 && dive.spin === 0);
});
