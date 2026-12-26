import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { PairingRooms } from "../../lib/pairing/rooms";
import { MemoryRoomStore } from "../../lib/pairing/storage";
import { hostProfile } from "../../lib/pairing/lobby";

const origin = "http://localhost:3000";
function fixture() { return new PairingRooms(new MemoryRoomStore(Date.now), Date.now); }

test("phone and laptop can rename their seat, but not an opponent or the stored profile", async () => {
  const service = fixture();
  const host = hostProfile({ username:"Ari" });
  const { room, hostToken, invite } = await service.create(4, origin, "Online", host, true);
  const guest = await service.connectDisplay(invite.laptopCode!, "friend", origin);
  const [a,b] = guest.room.players;
  const rename = (id:string, auth:string, name:unknown, laptop=true) =>
    service.playerLobby(room.id, id, auth, { action:"rename", name }, laptop);
  for (const name of ["  ", "aa\nbb", "x".repeat(25), null])
    await assert.rejects(rename(a.id, hostToken, name), { code:"invalid_name" });
  await assert.rejects(rename(a.id, guest.displayToken, "Other"), { code:"wrong_screen" });
  const changed = await rename(b.id, guest.displayToken, " Jo ");
  assert.equal(changed.players[1].name, "Jo");
  const phone = randomBytes(32).toString("base64url");
  await service.join(room.id, (await service.resolveCode(invite.code, "phone")).invite, phone, "Ari");
  await assert.rejects(rename(b.id, phone, "Other", false));
  await rename(a.id, phone, "Nova", false);
  const view = await service.display(room.id, guest.displayToken);
  assert.equal(view.host.name, "Nova");
  assert.equal(view.players[0].name, "Nova");
  assert.equal(host.name, "Ari");
});

test("boxing length is host-only, survives a rematch, and freezes at start", async () => {
  const service = fixture();
  const { room, hostToken } = await service.create(2, origin, "Online", undefined, true, "Boxing");
  const format = (rounds:unknown, auth=hostToken) => service.race(room.id, auth, {action:"rounds",rounds});
  assert.equal(room.boxingRounds,3);
  await assert.rejects(format(5,"guest"));
  for (const invalid of [0,2,4,10,11,3.5,"5",null])
    await assert.rejects(format(invalid), {code:"invalid_rounds"});
  for (const rounds of [1,3,5,7,9]) assert.equal((await format(rounds)).boxingRounds,rounds);
  const [player] = room.players;
  await service.playerLobby(room.id,player.id,hostToken,{game:"Boxing",bot:player.bot,ready:true},true);
  const race = (await service.race(room.id,hostToken,{action:"start"})).race!;
  assert.equal(race.boxingRounds,9);
  await assert.rejects(format(3), {code:"race_active"});
  await assert.rejects(service.playerLobby(room.id,player.id,hostToken,{action:"rename",name:"New"},true),{code:"race_active"});
  await service.race(room.id,hostToken,{action:"decision",race:race.id});
  const next=await service.playerLobby(room.id,player.id,hostToken,{action:"vote",yes:true,race:race.id},true);
  assert.equal(next.race?.boxingRounds,9);
  assert.notEqual(next.race?.id,race.id);
});
