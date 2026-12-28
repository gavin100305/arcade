import assert from "node:assert/strict";
import { test } from "node:test";
import { PairingRooms } from "../../lib/pairing/rooms";
import { MemoryRoomStore } from "../../lib/pairing/storage";
import type { SoloGame } from "../../lib/pairing/lobby";

const origin = "https://arcade.example";
async function tv() {
  const rooms = new PairingRooms(new MemoryRoomStore());
  const {room:{id}, hostToken, invite} = await rooms.createTV(origin);
  const key = new URLSearchParams(new URL(invite.joinUrl).hash.slice(1)).get("invite")!;
  const join = (name: string) => rooms.join(id, key, name, name);
  const read = () => rooms.roster(id, hostToken);
  return {rooms, id, key, join, read, hostToken};
}

test("concurrent TV joins elect one host, reconnect reuses the seat and departure transfers control", async () => {
  const {rooms,id,key,join,read} = await tv();
  assert.equal(await rooms.pairingSeats(id,key), null);
  await Promise.all([join("Ada"),join("Bob")]);
  const [a,b] = (await read()).players;
  assert.equal(a.seat, "host");
  assert.equal(b.seat, "guest");
  assert.equal((await join(a.name)).created, false);
  await assert.rejects(rooms.manage(id,b.name,"Boxing",null,undefined,b.id), {code:"not_tv_host"});
  await rooms.leave(id,a.id,a.name);
  assert.equal((await read()).host.name,b.name);
  await rooms.manage(id,b.name,"Boxing",null,undefined,b.id);
  await rooms.leave(id,b.id,b.name);
  assert.equal((await read()).game,null);
});
