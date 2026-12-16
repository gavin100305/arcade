import assert from "node:assert/strict";
import { test } from "node:test";
import { newBearer, parseInvite, validToken } from "../../app/join/invite";

const origin = "https://arcade.example";
const room = "r".repeat(22);
const invite = newBearer();
const link = `${origin}/join#room=${room}&invite=${invite}`;

test("join links require one same-origin room and invite in the fragment", () => {
  assert.deepEqual(parseInvite(link, origin), { room, invite });
  for (const input of [
    link.replace("https:", "http:"), link.replace("arcade.", "other."),
    link.replace("arcade.", "guest@arcade."), link.replace("/join", "/play"),
    link.replace("#", "?"), link.replace("#", "?track=1#"), link + "&extra=x",
    link + "&room=" + room, link.replace(room, "../"), link.slice(0, -1),
    "javascript:alert(1)", "x".repeat(2049),
  ]) assert.equal(parseInvite(input, origin), null);
});

test("player bearers are fresh URL-safe 32-byte credentials", () => {
  assert.ok(validToken(invite));
  assert.equal(Buffer.from(invite, "base64url").length, 32);
  assert.notEqual(newBearer(), invite);
});
