import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { avatars, createGuest, emptyDraft, faces, parseGuest, profileDraft, validName } from "../../app/profile/guest";

const draft = { username: "Mango", avatar: "orbit", background: "Sunset", color: "yellow",
  expression: "Happy", title: "Rookie", frame: "Simple", favourites: {} } as const;

test("setup requires a name and a manually selected avatar", () => {
  assert.equal(emptyDraft().avatar, undefined);
  assert.throws(() => createGuest({ ...emptyDraft(), username: "Mango" }));
  assert.throws(() => createGuest({ ...emptyDraft(), avatar: "orbit" }));
  assert.throws(() => createGuest(emptyDraft()));
  const first = createGuest(draft);
  const legacy = parseGuest(JSON.stringify({ ...first, confirmed: undefined }));
  assert.equal(legacy?.confirmed, false);
  const saved = createGuest(draft, legacy);
  assert.equal(saved.id, first.id);
  assert.equal(saved.confirmed, true);
});

test("every bot has all profile expressions", () => {
  assert.equal(new Set(avatars).size, 27);
  for (const id of avatars) for (const face of faces) {
    assert(existsSync(`public/avatars/${id}-${face.toLowerCase()}.webp`), id);
  }
});

test("guest identity survives renames and independent character choices", () => {
  const guest = createGuest(draft);
  assert.notEqual(createGuest(draft).id, guest.id);
  guest.username = "Turbo Toast";
  guest.avatar = "king";
  guest.favourites.Boxing = "bandit";
  assert.deepEqual(parseGuest(JSON.stringify(guest)), guest);
});

test("repair invalid options while retaining the original guest ID", () => {
  const guest = createGuest(draft);
  const recovered = parseGuest(JSON.stringify({ ...guest, favourites: { Racing: "king" } }));
  assert.equal(recovered?.id, guest.id);
  assert.equal(parseGuest(JSON.stringify({ ...guest, avatar: "../oops" })), null);
  assert.equal(recovered?.favourites.Racing, undefined);
  assert.equal(parseGuest("{"), null);
  assert.equal(parseGuest("null"), null);
  assert(!validName("  "));
  assert(!validName("a\nb"));
  assert(!validName("a".repeat(25)));
});

test("style and game picks can be skipped or partially customized", () => {
  const minimal = { username: "Mango", avatar: "orbit", favourites: {} } as const;
  const guest = createGuest(minimal);
  assert.deepEqual(guest, { ...guest, ...emptyDraft(), ...minimal });
  assert.deepEqual(parseGuest(JSON.stringify(guest)), guest);
  const custom = createGuest({ ...minimal, expression: "Happy" });
  assert.equal(custom.expression, "Happy");
  assert.equal(custom.background, "Classic");
});

test("lineup picks prefill the editor without editing a saved profile", () => {
  const guest = createGuest(draft);
  assert.deepEqual(profileDraft(guest, "king"), { ...guest, avatar: "king" });
  assert.equal(guest.avatar, "orbit");
  assert.deepEqual(profileDraft(guest, "unknown"), guest);
  assert.deepEqual(profileDraft(null, null), emptyDraft());
  assert.deepEqual(profileDraft(null, "ember"), { ...emptyDraft(), avatar: "ember" });
});
