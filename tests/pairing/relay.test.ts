import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { MemoryRoomStore } from "../../lib/pairing/storage";
import { relay } from "../../lib/pairing/relay";
import { idleDisplay } from "../../app/couch/shared";

test("relay isolates seats, rejects invalid controls and expires old input", async () => {
  const digest = (value: string) => createHash("sha256").update(value).digest("hex");
  let time = 1500;
  const store = new MemoryRoomStore(() => time);
  const state = {
    status: "open",
    race: { id: "race" },
    expiresAt: 10000,
    hostHash: digest("laptop"),
    players: ["a", "b"].map((id) => ({ id, tokenHash: digest("phone-" + id), paired: true })),
  };
  await store.write("room", null, JSON.stringify(state), state.expiresAt);
  const dashboards = [idleDisplay("A"), idleDisplay("B")];
  const input = [-0.54, true, false, false, false, true];
  const exchange = (player: string, token: string, payload: unknown) =>
    relay(store, "room", "race", player, token, payload, time);
  const host = () => exchange("", "laptop", dashboards);
  assert.deepEqual(await host(), [null, null]);
  assert.deepEqual(await exchange("b", "phone-b", input), [[time, dashboards[1]]]);
  assert.deepEqual(await host(), [null, [time, input]]);
  await assert.rejects(exchange("b", "phone-a", input), { code: "invalid_relay" });
  await assert.rejects(exchange("", "phone-b", dashboards), { code: "invalid_relay" });
  await assert.rejects(exchange("a", "phone-a", [2, ...input.slice(1)]), { code: "invalid_frame" });
  await assert.rejects(relay(store, "room", "old", "b", "phone-b", input, time), { code: "invalid_relay" });
  time += 901;
  assert.deepEqual(await host(), [null, null]);
  await store.write("room", JSON.stringify(state), JSON.stringify({ ...state, race: undefined }), state.expiresAt);
  await assert.rejects(host(), { code: "invalid_relay" });
});
