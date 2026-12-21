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

test("each laptop exchanges only its own input with the host snapshot", async () => {
  const digest = (value: string) => createHash("sha256").update(value).digest("hex");
  const store = new MemoryRoomStore(() => 1);
  const state = {
    status: "open",
    race: { id: "race" },
    expiresAt: 10000,
    hostHash: digest("host"),
    screens: [{ number: 2, tokenHash: digest("guest") }],
    players: [{ screen: 1 }, { screen: 2 }, { screen: 2 }],
  };
  await store.write("room", null, JSON.stringify(state), 10000);
  const send = (screen: string, token: string, data: unknown) =>
    relay(store, "room", "race", screen, token, data, 1);
  const { vehicle } = await import("../../app/track/physics");
  const frame = {
    time: 0,
    post: 0,
    paused: false,
    waiting: true,
    left: null,
    items: [],
    cars: state.players.map(() => vehicle(0, 0)),
    times: [null, null, null],
    completed: [0, 0, 0],
    hits: [
      [0, ""],
      [0, ""],
      [0, ""],
    ],
  };
  const keys = [0, true, false, false, false, true];
  await assert.rejects(send("@1", "guest", frame));
  await assert.rejects(send("@2", "host", keys));
  await assert.rejects(send("@3", "guest", keys));
  await assert.rejects(send("@1", "host", { ...frame, cars: [{}] }));
  assert.deepEqual(await send("@1", "host", frame), [null, null, null]);
  assert.deepEqual(await send("@2", "guest", keys), [[1, frame]]);
  assert.deepEqual(await send("@1", "host", frame), [null, [1, keys], [1, keys]]);
  const { match } = await import("../../app/boxing/rules");
  const old = JSON.parse(JSON.stringify(match()));
  for (const player of old.players) {
    delete player.connected;
    delete player.countering;
    delete player.counterWindow;
  }
  const snapshot = { boxing: old, seq: 5, epoch: 1, waiting: "" };
  await send("@1", "host", snapshot);
  assert.deepEqual(await send("@2", "guest", keys), [[1, snapshot]]);
});

test("overlapping writes keep the newest input and never refresh stale controls", async () => {
  const digest = (value: string) => createHash("sha256").update(value).digest("hex");
  let time = 1000;
  const store = new MemoryRoomStore(() => time);
  await store.write("room", null, JSON.stringify({
    status: "open", race: { id: "race" }, expiresAt: 10000, hostHash: digest("host"),
    players: ["a", "b"].map(id => ({ id, tokenHash: digest(id), paired: true })),
  }), 10000);
  const host = () => relay(store, "room", "race", "", "host", [idleDisplay("a"), idleDisplay("b")], time);
  const send = (order: unknown, gas: boolean) =>
    relay(store, "room", "race", "a", "a", [0, gas, false, false, false, true], time, order);
  await send(2, false);
  time += 300;
  await send(1, true);
  assert.deepEqual((await host())[0], [1000, [0, false, false, false, false, true]]);
  await assert.rejects(send("oops", true), { code: "invalid_frame" });
  time += 601;
  assert.equal((await host())[0], null);
  await send(1, true);
  assert.deepEqual((await host())[0], [1901, [0, true, false, false, false, true]]);
});
