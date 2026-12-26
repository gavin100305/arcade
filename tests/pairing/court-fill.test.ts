import assert from "node:assert/strict";
import { test } from "node:test";
import { courtReserves, previewCourt } from "../../lib/pairing/dodgeball";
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
    // Phone tutorials must aim at the same opposing pair as the live match.
    assert.deepEqual(lineup(previewCourt(before)).map(({ p }) => p.bot), lineup(players).map(({ p }) => p.bot));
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

test("hosting CPUs requires consent, valid difficulty, and two or three ready humans", async () => {
  const single = await fixture("Online",[1]);
  await single.ready();
  await assert.rejects(single.start("Pro"),{code:"invalid_roster"});
  const {start,ready,read,keys,service,id,hostToken} = await fixture("Online",[1,1]);
  await assert.rejects(start("Pro"),{code:"not_ready"});
  await ready();
  await assert.rejects(service.race(id,hostToken,{action:"start"}),{code:"not_ready"});
  await assert.rejects(start("Unfair"),{code:"invalid_level"});
  await assert.rejects(start("Rookie",1),{code:"invalid_roster"});
  await assert.rejects(service.race(id,keys[1],{action:"start",cpuLevel:"Pro",cpuCount:2}));
  assert.equal((await read()).players.length,2);
  const results = await Promise.allSettled([start("Champion"),start("Rookie")]);
  assert.equal(results.filter(r => r.status === "fulfilled").length,1);
  assert.equal((await read()).players.filter(p => p.cpu).length,2);
});

test("one phone plus two keyboard players can field a CPU without keeping it after a disconnect", async () => {
  const {service,id,read,hostToken,start,ready} = await fixture("Couch",[3]);
  const id3 = (await read()).players[2].id;
  const ticket = await service.renewSeatInvite(id,hostToken,id3,origin);
  const code = new URLSearchParams(new URL(ticket.joinUrl).hash.slice(1)).get("invite")!;
  const token = "a".repeat(43);
  await service.join(id,code,token,"Guest");
  await ready();
  const view = await start("Champion");
  assert.deepEqual((await service.playerLobby(id,id3,token)).players,view.players);
  assert.equal((await service.relayGrant(id,view.race!.id,id3,token)).role,"p2");
  await service.leave(id,id3,token);
  const room = await read();
  assert.equal(room.players.length,3);
  assert.ok(!room.race && !room.players.some(p => p.cpu));
  assert.ok(!(await service.addGuest(id,hostToken,profile)).room.players.some(p => p.cpu));
});
