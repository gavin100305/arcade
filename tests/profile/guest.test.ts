import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { avatars, createGuest, emptyDraft, faces, parseGuest, validName } from "../../app/profile/guest";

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

test("solo runs keep five scores and reset the win streak after a crash", async () => {
  const { addRun } = await import("../../app/profile/runs");
  const runs = [3, 6, 7, 10, 10, 4].reduce(addRun, { total: 0, wins: 0, best: 0, streak: 0, recent: [] });
  assert.deepEqual(runs, { total: 6, wins: 2, best: 10, streak: 0, recent: [4, 10, 10, 7, 6] });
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
