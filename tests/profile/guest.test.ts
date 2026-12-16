import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { avatars, createGuest, faces, parseGuest, validName } from "../../app/profile/guest";

test("every bot has all profile expressions", () => {
  assert.equal(new Set(avatars).size, 27);
  for (const id of avatars) for (const face of faces) {
    assert(existsSync(`public/avatars/${id}-${face.toLowerCase()}.webp`), id);
  }
});

test("guest identity survives renames and independent character choices", () => {
  const guest = createGuest();
  assert.notEqual(createGuest().id, guest.id);
  guest.username = "Turbo Toast";
  guest.avatar = "king";
  guest.favourites.Boxing = "bandit";
  assert.deepEqual(parseGuest(JSON.stringify(guest)), guest);
});

test("repair invalid options while retaining the original guest ID", () => {
  const guest = createGuest();
  const recovered = parseGuest(JSON.stringify({ ...guest, avatar: "../oops", favourites: { Racing: "king" } }));
  assert.equal(recovered?.id, guest.id);
  assert.equal(recovered?.avatar, "wave");
  assert.equal(recovered?.favourites.Racing, "bolt");
  assert.equal(parseGuest("{"), null);
  assert.equal(parseGuest("null"), null);
  assert(!validName("  "));
  assert(!validName("a\nb"));
  assert(!validName("a".repeat(25)));
});

test("solo runs keep five scores and reset the win streak after a crash", async () => {
  const { addRun } = await import("../../app/profile/runs");
  const runs = [3, 6, 7, 10, 10, 4].reduce(addRun, { total: 0, wins: 0, best: 0, streak: 0, recent: [] });
  assert.deepEqual(runs, { total: 6, wins: 2, best: 10, streak: 0, recent: [4, 10, 10, 7, 6] });
});
