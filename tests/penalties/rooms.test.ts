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
