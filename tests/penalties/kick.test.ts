import { test } from "node:test";
import assert from "node:assert/strict";
import { centre, simulate, victor, sample, type Outcome } from "../../app/penalties/kick";
import { startDuel, nextKick, submit } from "../../lib/pairing/shootout";

test("a keeper covers the centre, dives to the corner and cannot reach the opposite side", () => {
  const shot = { ...centre, x: 2.55 };
  assert.equal(simulate(centre, centre).result, "Saved");
  assert.equal(simulate(shot, shot).result, "Saved");
  assert.equal(simulate(shot, { ...shot, x: -3 }).result, "Goal");
  assert.equal(simulate({ ...shot, x: 4.3 }, centre).result, "Wide");
  assert.equal(simulate({ ...shot, x: 3.72 }, centre).result, "Post");
  assert.equal(simulate({ ...shot, y: 3 }, centre).result, "Over");
  assert.equal(simulate({ ...shot, y: 2.56 }, centre).result, "Crossbar");
});
test("replay samples the original flight, with gravity, curl, net and turf", () => {
  const a = simulate({ ...centre, x: 2.2, spin: 0.6 }, centre),
    b = simulate({ ...centre, x: 2.2, spin: -0.6 }, centre);
  assert.ok(a.net > a.impact && a.impact > 0);
  assert.ok(sample(a.path, 0.35).x > sample(b.path, 0.35).x);
  assert.deepEqual(sample(a.path, -1), a.path[0]);
  assert.ok(a.path.every((p) => p.y >= 0.11 && p.z >= -1.55));
});
test("clinch early, then only after equal attempts in sudden death", () => {
  const pair: Outcome[] = ["Goal", "Saved"];
  assert.equal(victor([...pair, ...pair, ...pair]), 0);
  const level: Outcome[] = Array(10).fill("Goal");
  assert.equal(victor([...level, "Goal"]), undefined);
  assert.equal(victor([...level, "Saved", "Goal"]), 1);
});
test("sealed choices, duplicate and stale input, same-turn reveal and role swap", () => {
  const d = startDuel(false, "Pro");
  assert.throws(() => submit(d, 0, 0, { ...centre, x: Infinity }));
  submit(d, 1, 0, centre);
  assert.equal(d.board.last, undefined);
  assert.throws(() => submit(d, 1, 0, centre));
  assert.throws(() => nextKick(d, 0, false));
  submit(d, 0, 0, { ...centre, x: 2 });
  assert.deepEqual(d.board.results, ["Goal"]);
  const previous = d.board;
  nextKick(d, 0, false);
  assert.throws(() => submit(d, 0, 0, centre));
  submit(d, 0, 1, centre);
  submit(d, 1, 1, { ...centre, x: -2 });
  assert.deepEqual(d.board.results, ["Goal", "Goal"]);
  assert.deepEqual(previous.results, ["Goal"]);
});
test("slow rebounds, grazing keeper contact and the welded top corner", () => {
  assert.equal(simulate({ ...centre, x: 1, y: 2.304, power: 0 }, centre).result, "Goal");
  assert.equal(simulate({ ...centre, x: 0.586, power: 1 }, centre).result, "Saved");
  assert.equal(simulate({ ...centre, x: 3.8, y: 2.5 }, centre).result, "Post");
});
test("a slow rebound still counts if it crosses the line", () => {
  assert.equal(simulate({ ...centre, x: 0.91, y: 2.305, power: 0 }, centre).result, "Goal");
});
test("rebounding off the bar then the post settles short without a frozen replay", () => {
  const flight = simulate({ ...centre, x: 1.021, y: 2.305, power: 0 }, centre);
  assert.equal(flight.result, "Post");
  assert.ok(flight.impact < 4.5);
  assert.ok(flight.path.every((p) => p.z > -0.11));
});
