import assert from "node:assert/strict";
import { test } from "node:test";
import { courtReserves } from "../../lib/pairing/dodgeball";
import { PairingRooms } from "../../lib/pairing/rooms";
import { MemoryRoomStore } from "../../lib/pairing/storage";
import { lineup } from "../../app/dodgeball/wire";

const origin = "http://localhost:3000";
const profile = { name: "Ada", avatar: "wave", expression: "Calm" } as const;

async function fixture(mode: "Couch" | "Online" | "Hybrid", groups: number[]) {
  const service = new PairingRooms(new MemoryRoomStore());
  const {room: {id}, invite, hostToken} = await service.create(4, origin, mode, undefined, true, undefined, undefined, "Dodgeball");
  const keys = [hostToken];
  for (const [i, count] of groups.entries()) {
    if (i) keys.push((await service.connectDisplay(invite.laptopCode!, "Screen" + i, origin)).displayToken);
    for (let j = 1; j < count; j++) await service.addGuest(id, keys[i], profile);
  }
  const read = () => service.roster(id, hostToken);
  const start = (cpuLevel: string, cpuCount = 4 - groups.reduce((a,b) => a+b, 0)) =>
    service.race(id, hostToken, { action: "start", cpuLevel, cpuCount });
  async function ready() {
    const { players } = await read();
    for (const p of players) {
      const key = keys[(p.screen ?? 1) - 1];
      if (mode !== "Online" && !p.paired) await service.playerLobby(id,p.id,key,{action:"keyboard"},true);
      await service.playerLobby(id,p.id,key,{game:"Dodgeball",bot:p.bot,ready:true},true);
    }
    return players;
  }
  return { service, keys, id, hostToken, read, start, ready };
}

test("Dodgeball keeps human relay slots, avatar picks and teams through CPU starts, rematches and exit", async () => {
  for (const [mode, groups, level] of [
    ["Couch",[2],"Rookie"], ["Online",[1,1],"Champion"], ["Online",[1,1,1],"Pro"],
    ["Hybrid",[2],"Pro"], ["Hybrid",[1,2],"Champion"], ["Hybrid",[2,1],"Rookie"], ["Hybrid",[1,1,1],"Pro"],
  ] as const) {
    const {service, keys, id, hostToken, read, start, ready} = await fixture(mode, [...groups]);
    const before = await ready();
    const view = await start(level);
    const { players, race } = view;
    assert.equal(race?.cpuLevel, level);
    assert.deepEqual(players.map(p => p.id).slice(0, before.length), before.map(p => p.id));
    assert.deepEqual(players.map(p => p.bot), [...before, ...courtReserves(before)].map(p => p.bot));
    assert.deepEqual(players.map(p => p.team), [...before, ...courtReserves(before)].map(p => p.team));
    assert.equal(new Set(players.map(p => p.bot)).size, 4);
    assert.ok(players.every(p => p.ready));
    assert.ok(players.slice(before.length).every(p => p.cpu && !p.seat && !p.paired && !p.keyboard));
    assert.deepEqual(lineup(players).map(p => p.team), ["Gold","Gold","Crimson","Crimson"]);
    assert.deepEqual((await service.relayGrant(id,race!.id,"",hostToken)).screens, players.map(p => p.screen ?? 1));
    for (const key of keys.slice(1)) assert.deepEqual((await service.display(id,key)).players, players);
    const next = await service.race(id,hostToken,{action:"rematch",race:race!.id});
    assert.equal(next.race?.cpuLevel,level);
    assert.deepEqual(next.players,players);
    await service.race(id,hostToken,{action:"finish",race:next.race!.id});
    const reset = await read();
    assert.deepEqual(reset.players.map(p => p.id),before.map(p => p.id));
    assert.ok(reset.players.every(p => !p.ready));
    assert.ok(!reset.race);
  }
});
