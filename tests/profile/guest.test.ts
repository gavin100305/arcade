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
