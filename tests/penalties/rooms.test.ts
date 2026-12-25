import assert from "node:assert/strict";
import { test } from "node:test";
import { PairingRooms } from "../../lib/pairing/rooms";
import { MemoryRoomStore } from "../../lib/pairing/storage";
import { centre } from "../../app/penalties/kick";
test("two laptops lock privately, advance and retire old turns on rematch", async () => {
  const rooms = new PairingRooms(new MemoryRoomStore()),
    origin = "http://localhost:3000";
  const {
    room: { id },
    hostToken,
    invite,
  } = await rooms.create(4, origin, "Online", undefined, true, undefined, undefined, "Penalties");
  const start = () => rooms.race(id, hostToken, { action: "start" });
  await assert.rejects(start(), { code: "not_ready" });
  const guest = await rooms.connectDisplay(invite.laptopCode!, "friend", origin);
  const keys = [hostToken, guest.displayToken],
    players = guest.room.players;
  for (const [i, p] of players.entries())
    await rooms.playerLobby(id, p.id, keys[i], { game: "Penalties", bot: p.bot, ready: true }, true);
  const race = (await start()).race!.id;
  const kick = (seat: number, x: number, turn = 0, token = keys[seat]) =>
    rooms.playerLobby(
      id,
      players[seat].id,
      token,
      { action: "penalty", turn, race, aim: { ...centre, x } },
      true,
    );
  await assert.rejects(kick(1, 2, 0, hostToken), { code: "wrong_screen" });
  const first = await kick(0, 2.525);
  assert.deepEqual(first.race?.shootout, { turn: 0, results: [], locked: [true, false] });
  assert.ok(!JSON.stringify(await rooms.roster(id, hostToken)).includes("2.525"));
  await assert.rejects(kick(0, 1), { code: "wrong_turn" });
  assert.equal((await kick(1, 0)).race?.shootout?.last?.result, "Goal");
  await rooms.race(id, hostToken, { action: "nextKick", race, turn: 0 });
  await assert.rejects(kick(1, -1), { code: "wrong_turn" });
  await Promise.all([kick(0, 0, 1), kick(1, 0, 1)]);
  assert.deepEqual((await rooms.roster(id, hostToken)).race?.shootout?.results, ["Goal", "Saved"]);
  await rooms.race(id, hostToken, { action: "rematch", race });
  await assert.rejects(kick(0, 0), { code: "stale_race" });
});

for (const mode of ["Couch", "Hybrid"] as const) {
  test(mode + " pairs both phones, keeps choices private and completes a shootout and rematch", async () => {
    const origin = "http://localhost:3000",
      rooms = new PairingRooms(new MemoryRoomStore());
    const {
      room: { id },
      hostToken,
      invite,
    } = await rooms.create(4, origin, mode, undefined, true, undefined, undefined, "Penalties");
    const other =
      mode === "Hybrid"
        ? (await rooms.connectDisplay(invite.laptopCode!, "friend", origin)).displayToken
        : hostToken;
    if (mode === "Couch")
      await rooms.addGuest(id, hostToken, { name: "Jo", avatar: "wave", expression: "Calm" }, origin);
    const phones = ["a".repeat(43), "b".repeat(43)];
    const { players } = await rooms.roster(id, hostToken);
    for (const [i, p] of players.entries()) {
      const ticket = await rooms.renewSeatInvite(id, i ? other : hostToken, p.id, origin);
      const key = new URLSearchParams(new URL(ticket.joinUrl).hash.slice(1)).get("invite")!;
      await rooms.join(id, key, phones[i], p.name);
      await rooms.playerLobby(id, p.id, phones[i], { game: "Penalties", bot: p.bot, ready: true });
    }
    const race = (await rooms.race(id, hostToken, { action: "start" })).race!.id;
    for (let turn = 0; turn < 6; turn++) {
      const patch = { action: "penalty", turn, race, aim: { ...centre, x: turn % 2 ? 0 : 2.2 } };
      await assert.rejects(rooms.playerLobby(id, players[0].id, hostToken, patch, true), {
        code: "wrong_device",
      });
      const first = await rooms.playerLobby(id, players[0].id, phones[0], patch);
      assert.equal(first.race!.shootout!.last, undefined);
      const end = await rooms.playerLobby(id, players[1].id, phones[1], { ...patch, aim: centre });
      assert.equal(end.race!.shootout!.last!.result, turn % 2 ? "Saved" : "Goal");
      if (turn < 5) await rooms.race(id, hostToken, { action: "nextKick", turn, race });
      else assert.equal(end.race!.shootout!.winner, 0);
    }
    const fresh = (await rooms.race(id, hostToken, { action: "rematch", race })).race!;
    assert.notEqual(fresh.id, race);
    assert.deepEqual(fresh.shootout, { turn: 0, results: [], locked: [false, false] });
  });
}
