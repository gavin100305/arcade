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

for (const game of ["Racing","Boxing","Dodgeball","Penalties"] satisfies SoloGame[]) {
  for (const count of game === "Boxing" || game === "Penalties" ? [1,2] : [1,2,3,4]) {
    test(game+" on TV with "+count+" phones", async () => {
      const {rooms,id,join,read} = await tv();
      for (let i=0;i<count;i++) await join("Phone"+i);
      const [host] = (await read()).players;
      const command = (action:string, body = {}) => rooms.race(id,host.name,{game,action,count,...body},host.id);
      const lobby = await rooms.manage(id,host.name,game,null,undefined,host.id);
      await command("level",{level:"Champion"});
      await assert.rejects(command("start"), {code:"not_ready"});
      for (const p of lobby.players) await rooms.playerLobby(id,p.id,p.name,{game,bot:p.bot,ready:true});
      const playing = await command("start");
      assert.ok(playing.race);
      assert.equal(playing.race.offers,undefined);
      assert.equal(playing.players.length, game==="Racing" && count>1 ? count : game==="Dodgeball" || game==="Racing" ? 4 : 2);
      assert.equal(playing.players.filter(p=>p.paired).length,count);
      assert.equal(playing.race.solo, count===1 ? true : undefined);
      const after = await command("finish",{race:playing.race.id});
      assert.equal(after.players.length,count);
      assert.equal(after.capacity,4);
      assert.equal(after.tv?.level,"Champion");
      assert.ok(after.players.every(p=>!p.ready && !p.cpu));
    });
  }
}

test("TV commands refuse stale rosters, guests, display actions and incompatible picks",async ()=>{
  const {rooms,id,join} = await tv();
  const {player:a}=await join("Ada");
  const select=(game:string)=>rooms.manage(id,a.name,game,null,undefined,a.id);
  await assert.rejects(select("Bowling"),{code:"invalid_game"});
  await select("Boxing");
  const {player:b}=await join("Bob");
  await assert.rejects(join("Cal"),{code:"room_full"});
  await assert.rejects(rooms.race(id,a.name,{action:"start",count:1,game:"Boxing"},a.id),{code:"invalid_roster"});
  await assert.rejects(rooms.race(id,a.name,{action:"answer"},a.id),{code:"invalid_command"});
  await assert.rejects(rooms.race(id,b.name,{action:"finish"},b.id),{code:"not_tv_host"});
  await select("Racing");
  await join("Cal");
  await assert.rejects(select("Penalties"),{code:"too_many_players"});
  await assert.rejects(rooms.race(id,a.name,{action:"start",game:"Boxing"},a.id),{code:"game_changed"});
});
