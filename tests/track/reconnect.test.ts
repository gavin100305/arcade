import assert from "node:assert/strict";
import { test } from "node:test";
import { reconnectCountdown } from "../../app/couch/reconnect";

test("only live interruptions count down and a second loss restarts the full hold", () => {
  const gate = reconnectCountdown();
  assert.equal(gate("Connecting", false, 0), "Connecting");
  assert.equal(gate("", false, 100), "");
  assert.equal(gate("", true, 200), "");
  assert.equal(gate("Offline", true, 300), "Offline");
  assert.equal(gate("", true, 800), "Ready in 3");
  assert.equal(gate("", true, 1800), "Ready in 2");
  assert.equal(gate("Offline", true, 2600), "Offline");
  assert.equal(gate("", true, 2900), "Ready in 3");
  assert.equal(gate("", true, 5899), "Ready in 1");
  assert.equal(gate("", true, 5900), "");
  assert.equal(gate("", true, 6900), "");
});
