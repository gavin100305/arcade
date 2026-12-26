import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { INVITE_TTL, PairingRooms, ROOM_TTL } from "../../lib/pairing/rooms";
import { MemoryRoomStore } from "../../lib/pairing/storage";

const origin = "http://192.168.1.12:3000";

function fixture() {
  let time = Date.now();
  const now = () => time;
  const store = new MemoryRoomStore(now);
  return { store, rooms: new PairingRooms(store, now), advance: (ms: number) => { time += ms; } };
}

function inviteFrom(joinUrl: string) {
  return new URLSearchParams(new URL(joinUrl).hash.slice(1)).get("invite")!;
}

function token() {
  return randomBytes(32).toString("base64url");
}

test("the PNG decodes to the scan link, and room storage keeps only credential hashes", async () => {
  const { rooms, store } = fixture();
  const { room, invite, hostToken } = await rooms.create(4, origin);
  const url = new URL(invite.joinUrl);
  assert.equal(url.origin, origin);
  assert.equal(url.pathname, "/join");
  assert.equal(url.search, "");
  assert.equal(new URLSearchParams(url.hash.slice(1)).get("room"), room.id);
  assert.ok(!invite.joinUrl.includes(hostToken));

  const prefix = "data:image/png;base64,";
  assert.ok(invite.qrCode.startsWith(prefix));
  const image = PNG.sync.read(Buffer.from(invite.qrCode.slice(prefix.length), "base64"));
  const decoded = jsQR(new Uint8ClampedArray(image.data), image.width, image.height);
  assert.equal(decoded?.data, invite.joinUrl);

  const inviteToken = inviteFrom(invite.joinUrl);
  const playerToken = token();
  const { player } = await rooms.join(room.id, inviteToken, playerToken, "Kai", "blue");
  const snapshot = (await store.read(room.id))!;
  for (const secret of [hostToken, inviteToken, playerToken]) {
    assert.ok(!snapshot.includes(secret));
  }
  assert.deepEqual((await rooms.roster(room.id, hostToken)).players, [player]);
});

test("concurrent joins respect capacity, color uniqueness and retry identity", async () => {
  const { rooms } = fixture();
  const { room, invite, hostToken } = await rooms.create(2, origin);
  const inviteToken = inviteFrom(invite.joinUrl);
  const playerToken = token();

  const retries = await Promise.all([
    rooms.join(room.id, inviteToken, playerToken, "Kai", "blue"),
    rooms.join(room.id, inviteToken, playerToken, "Kai", "blue"),
  ]);
  assert.deepEqual(retries.map((result) => result.created).sort(), [false, true]);
  assert.deepEqual(retries[0].player, retries[1].player);
  await assert.rejects(rooms.join(room.id, inviteToken, token(), "Jules", "blue"), { code: "color_taken" });

  const results = await Promise.allSettled([
    rooms.join(room.id, inviteToken, token(), "Jules"),
    rooms.join(room.id, inviteToken, token(), "Robin"),
    rooms.join(room.id, inviteToken, token(), "Alex"),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  for (const result of results) {
    if (result.status === "rejected") assert.equal(result.reason.code, "room_full");
  }
  assert.equal((await rooms.roster(room.id, hostToken)).players.length, 2);

  await rooms.leave(room.id, retries[0].player.id, playerToken);
  await assert.rejects(rooms.reconnect(room.id, retries[0].player.id, playerToken), { code: "invalid_player" });
  const replacement = await rooms.join(room.id, inviteToken, token(), "Sam", "blue");
  assert.equal(replacement.player.color, "blue");
  assert.notEqual(replacement.player.id, retries[0].player.id);
});

test("invite expiry and rotation preserve memberships, and room expiry ends them", async () => {
  const { rooms, store, advance } = fixture();
  const { room, invite, hostToken } = await rooms.create(4, origin);
  const playerToken = token();
  const inviteToken = inviteFrom(invite.joinUrl);
  const { player } = await rooms.join(room.id, inviteToken, playerToken, "Kai");

  advance(INVITE_TTL);
  await assert.rejects(rooms.join(room.id, inviteToken, token(), "Sam"), { code: "invite_expired" });
  assert.deepEqual(await rooms.reconnect(room.id, player.id, playerToken), player);

  const refreshed = await rooms.renewInvite(room.id, hostToken, origin);
  await assert.rejects(rooms.join(room.id, inviteToken, token(), "Sam"), { code: "invite_expired" });
  assert.equal((await rooms.join(room.id, inviteFrom(refreshed.joinUrl), token(), "Sam")).created, true);

  advance(ROOM_TTL - 2 * INVITE_TTL);
  assert.equal((await rooms.renewInvite(room.id, hostToken, origin)).expiresAt, room.expiresAt);

  advance(INVITE_TTL);
  await assert.rejects(rooms.reconnect(room.id, player.id, playerToken), { code: "room_not_found" });
  assert.equal(await store.read(room.id), null);
});

test("close requires the host and leaves no player data in storage", async () => {
  const { rooms, store } = fixture();
  const { room, invite, hostToken } = await rooms.create(4, origin);
  const playerToken = token();
  const inviteToken = inviteFrom(invite.joinUrl);
  const { player } = await rooms.join(room.id, inviteToken, playerToken, "Kai");

  await assert.rejects(rooms.roster(room.id, inviteToken), { code: "invalid_host" });
  await assert.rejects(rooms.close(room.id, playerToken), { code: "invalid_host" });
  await assert.rejects(rooms.reconnect(room.id, player.id, hostToken), { code: "invalid_player" });
  await Promise.all([rooms.close(room.id, hostToken), rooms.close(room.id, hostToken)]);
  await assert.rejects(rooms.join(room.id, inviteToken, token(), "Sam"), { code: "room_closed" });
  await assert.rejects(rooms.reconnect(room.id, player.id, playerToken), { code: "room_closed" });
  await assert.rejects(rooms.roster(room.id, hostToken), { code: "room_closed" });
  assert.deepEqual(Object.keys(JSON.parse((await store.read(room.id))!)).sort(), [
    "expiresAt", "hostHash", "id", "status",
  ]);
});

test("numeric room codes share the QR lifetime and rotate without disconnecting players", async () => {
  const { rooms, advance } = fixture();
  const { room, invite, hostToken } = await rooms.create(4, origin);
  assert.match(invite.code, /^\d{8}$/);
  const manual = await rooms.resolveCode(invite.code, "phone");
  assert.deepEqual(manual, { room: room.id, invite: inviteFrom(invite.joinUrl) });
  const { player } = await rooms.join(manual.room, manual.invite, token(), "Gavin");
  const next = await rooms.renewInvite(room.id, hostToken, origin);
  await assert.rejects(rooms.resolveCode(invite.code, "phone"), { code: "invalid_code" });
  assert.equal((await rooms.resolveCode(next.code, "phone")).room, room.id);
  assert.deepEqual((await rooms.roster(room.id, hostToken)).players, [player]);
  advance(INVITE_TTL);
  await assert.rejects(rooms.resolveCode(next.code, "phone"), { code: "invalid_code" });
  const last = await rooms.renewInvite(room.id, hostToken, origin);
  await rooms.close(room.id, hostToken);
  await assert.rejects(rooms.resolveCode(last.code, "phone"), { code: "invalid_code" });
});

test("room code lookups throttle repeated guesses and reset after a minute", async () => {
  const { rooms, advance } = fixture();
  for (let i = 0; i < 20; i++) await assert.rejects(rooms.resolveCode("00000000", "client"), { code: "invalid_code" });
  await assert.rejects(rooms.resolveCode("00000000", "client"), { status: 429 });
  advance(60_000);
  await assert.rejects(rooms.resolveCode("00000000", "client"), { code: "invalid_code" });
});

test("lobby authenticates seats, prevents duplicate bots and clears readiness on game changes", async () => {
  const { rooms } = fixture();
  const { room, invite, hostToken } = await rooms.create(4, origin);
  const a = token(), b = token();
  const first = (await rooms.join(room.id, inviteFrom(invite.joinUrl), a, "A")).player;
  const second = (await rooms.join(room.id, inviteFrom(invite.joinUrl), b, "B")).player;
  const pick = { bot: "bolt", ready: true, game: "Racing" };
  await assert.rejects(rooms.playerLobby(room.id, first.id, b, pick), { status: 401 });
  assert.equal(room.game, null);
  await assert.rejects(rooms.playerLobby(room.id, first.id, a, pick), { code: "invalid_pick" });
  await rooms.manage(room.id, hostToken, "Racing", undefined);
  await rooms.playerLobby(room.id, first.id, a, pick);
  await assert.rejects(rooms.playerLobby(room.id, second.id, b, pick), { code: "taken" });
  assert.equal((await rooms.roster(room.id, hostToken)).players[0].ready, true);
  await assert.rejects(rooms.manage(room.id, a, "Boxing", undefined), { status: 401 });
  const changed = await rooms.manage(room.id, hostToken, "Boxing", undefined);
  assert.equal(changed.players[0].bot, "king");
  assert.equal(changed.players[0].ready, false);
  await assert.rejects(rooms.playerLobby(room.id, first.id, a, pick), { code: "invalid_pick" });
  await rooms.manage(room.id, hostToken, undefined, first.id);
  await assert.rejects(rooms.playerLobby(room.id, first.id, a), { status: 401 });
});

test("remote displays are read-only and consume no seat, even across invite rotation", async () => {
  const { rooms } = fixture();
  const { room, invite, hostToken } = await rooms.create(1, origin);
  const { displayToken } = await rooms.connectDisplay(invite.code, "remote", origin);
  await assert.rejects(rooms.manage(room.id, displayToken, "Boxing", undefined), { status: 401 });
  await assert.rejects(rooms.close(room.id, displayToken), { status: 401 });
  await assert.rejects(rooms.display(room.id, token()), { status: 401 });
  await rooms.join(room.id, inviteFrom(invite.joinUrl), token(), "Guest");
  await rooms.renewInvite(room.id, hostToken, origin);
  assert.equal((await rooms.display(room.id, displayToken)).players.length, 1);
  await rooms.close(room.id, hostToken);
  await assert.rejects(rooms.display(room.id, displayToken), { status: 410 });
});

test("Couch rooms pair phones on one display, Online and Hybrid support additional displays", async () => {
  const { rooms } = fixture();
  for (const mode of ["Couch","Online","Hybrid"] as const) {
    const { room, invite } = await rooms.create(4, origin, mode);
    assert.equal(room.mode, mode);
    await rooms.join(room.id, inviteFrom(invite.joinUrl), token(), "Guest");
    const display = rooms.connectDisplay(invite.code, "second-screen", origin);
    if (mode === "Couch") await assert.rejects(display, { code: "single_screen" });
    else assert.equal((await display).room.mode, mode);
  }
});

test("screen QR and code pair to their own laptop, rotate independently and disconnect together", async () => {
  const { rooms } = fixture();
  const { room, invite, hostToken } = await rooms.create(4, origin, "Online");
  const [a,b] = await Promise.all(["a","b"].map(ip => rooms.connectDisplay(invite.code, ip, origin)));
  assert.notEqual(a.screen, b.screen);
  assert.notEqual(a.invite.code, b.invite.code);
  await assert.rejects(rooms.connectDisplay(a.invite.code, "c", origin), { code: "host_code" });
  await rooms.join(room.id, inviteFrom(a.invite.joinUrl), token(), "Alex");
  await assert.rejects(rooms.join(room.id, inviteFrom(a.invite.joinUrl), token(), "Cam"), { code: "screen_full" });
  await rooms.renewScreen(room.id, a.displayToken, origin);
  await assert.rejects(rooms.resolveCode(a.invite.code, "a"), { code: "invalid_code" });
  await rooms.join(room.id, (await rooms.resolveCode(b.invite.code, "b")).invite, token(), "Jo");
  assert.deepEqual((await rooms.roster(room.id, hostToken)).players.map(p => p.screen), [a.screen,b.screen]);
  await rooms.leaveScreen(room.id, a.displayToken);
  assert.deepEqual((await rooms.display(room.id,b.displayToken)).players.map(p => p.name), ["Jo"]);
  await assert.rejects(rooms.display(room.id,a.displayToken), { status: 401 });
});

test("waves preserve the profile avatar, game pick and ready state across screens", async () => {
  const { rooms } = fixture();
  const host = { name: "Jo", avatar: "wave", expression: "Calm" } as const;
  const profile = { avatar: "king", expression: "Happy" } as const;
  const { room, invite, hostToken } = await rooms.create(4, origin, "Hybrid", host);
  await rooms.manage(room.id, hostToken, "Racing", undefined);
  const laptop = await rooms.connectDisplay(invite.code, "remote", origin);
  const bearer = token();
  const { player } = await rooms.join(room.id, inviteFrom(laptop.invite.joinUrl), bearer, "Cam", undefined, profile);
  await rooms.playerLobby(room.id, player.id, bearer, { game:"Racing", bot:"bolt", ready:true });
  await rooms.playerLobby(room.id, player.id, bearer, { action:"wave" });
  const view = await rooms.display(room.id, laptop.displayToken);
  assert.deepEqual(view.host, host);
  const [seat] = view.players;
  assert.deepEqual(seat.profile, profile);
  assert.equal(seat.bot, "bolt");
  assert.equal(seat.wave, 1);
  assert.equal(seat.ready, true);
});

test("laptop seats exist before phones, with separate phone credentials and capacity", async () => {
  const { rooms } = fixture();
  const {room,hostToken,invite} = await rooms.create(2,origin,"Online",undefined,true);
  assert.equal(room.players[0].seat,"host");
  await assert.rejects(rooms.resolveCode(invite.laptopCode!, "phone"), {code:"invalid_code"});
  await assert.rejects(rooms.connectDisplay(invite.code,"wrong",origin), {code:"invalid_code"});
  const profile = {name:"Rae", avatar:"king", expression:"Happy"} as const;
  const laptop = await rooms.connectDisplay(invite.laptopCode!,"remote",origin,profile);
  const seat = laptop.room.players[1];
  assert.equal(seat.name,profile.name);
  await assert.rejects(rooms.connectDisplay(invite.laptopCode!,"extra",origin), {code:"room_full"});
  await assert.rejects(rooms.addGuest(room.id,hostToken,profile), {code:"online_only"});
  const phone = token();
  const {player} = await rooms.join(room.id,inviteFrom(laptop.invite.joinUrl),phone,"Other");
  assert.equal(player.id,seat.id);
  assert.equal(player.name,"Rae");
  await rooms.leave(room.id,player.id,phone);
  await assert.rejects(rooms.reconnect(room.id,player.id,phone), {status:401});
  assert.deepEqual((await rooms.roster(room.id,hostToken)).players[1],seat);
  await rooms.manage(room.id,hostToken,undefined,seat.id);
  await assert.rejects(rooms.display(room.id,laptop.displayToken), {status:401});
});

test("adding local guests respects capacity and keeps the host", async () => {
  const {rooms} = fixture();
  const {room,hostToken} = await rooms.create(2,origin,"Couch",undefined,true);
  const add = () => rooms.addGuest(room.id,hostToken,{name:"Jo",avatar:"dash",expression:"Calm"});
  const results = await Promise.allSettled([add(),add()]);
  assert.equal(results.filter(r=>r.status==="fulfilled").length,1);
  assert.equal((await rooms.roster(room.id,hostToken)).players[1].name,"Jo");
  await assert.rejects(rooms.manage(room.id,hostToken,undefined,room.players[0].id),{code:"host_seat"});
});

test("Hybrid separates laptop room codes from private player tickets across two screens", async () => {
  const { rooms } = fixture();
  const { room, hostToken, invite } = await rooms.create(4, origin, "Hybrid", undefined, true);
  const remote = await rooms.connectDisplay(invite.laptopCode!, "friend", origin);
  const [host, friend] = remote.room.players;
  const here = await rooms.addGuest(room.id, hostToken, { name: "Jo", avatar: "king", expression: "Happy" }, origin);
  const there = await rooms.addGuest(room.id, remote.displayToken, { name: "Lee", avatar: "dash", expression: "Calm" }, origin);
  assert.equal(there.room.players.length, 4);
  const ticket = there.invite!;
  assert.equal(there.room.players.find(p => p.id === ticket.seatId)?.screen, remote.screen);
  assert.notEqual(here.invite!.code, ticket.code);

  await rooms.manage(room.id, hostToken, "Racing", undefined);
  const pick = { game: "Racing", bot: "copper", ready: true };
  await assert.rejects(rooms.playerLobby(room.id, host.id, remote.displayToken, pick, true), { code: "wrong_screen" });
  await assert.rejects(rooms.playerLobby(room.id, friend.id, remote.displayToken, pick, true), { code: "phone_required" });
  await assert.rejects(rooms.renewSeatInvite(room.id, remote.displayToken, host.id, origin), { code: "seat_not_found" });
  await assert.rejects(rooms.renewSeatInvite(room.id, hostToken, friend.id, origin), { code: "seat_not_found" });
  await assert.rejects(rooms.resolveCode(invite.laptopCode!, "phone"), { code: "invalid_code" });
  await assert.rejects(rooms.connectDisplay(ticket.code, "laptop", origin), { code: "invalid_code" });
  await assert.rejects(rooms.pairingSeats(room.id, inviteFrom(remote.invite.joinUrl)), { code: "invite_expired" });

  const refresh = await rooms.renewInvite(room.id, hostToken, origin);
  assert.notEqual(refresh.laptopCode, invite.laptopCode);
  const key = (await rooms.resolveCode(ticket.code, "phone")).invite;
  assert.deepEqual((await rooms.pairingSeats(room.id, key))?.map(p => p.id), [ticket.seatId]);
  const phone = token();
  const { player } = await rooms.join(room.id, key, phone, "Lee");
  assert.equal(player.id, ticket.seatId);
  const ready = await rooms.playerLobby(room.id, player.id, phone, pick);
  assert.equal(ready.players.find(p => p.id === player.id)?.ready, true);

  const friendTicket = await rooms.renewSeatInvite(room.id, remote.displayToken, friend.id, origin);
  await assert.rejects(rooms.manage(room.id, remote.displayToken, undefined, here.invite!.seatId), { code: "wrong_screen" });
  await rooms.manage(room.id, remote.displayToken, undefined, player.id);
  await assert.rejects(rooms.reconnect(room.id, player.id, phone), { code: "invalid_player" });
  await rooms.leaveScreen(room.id, remote.displayToken);
  assert.deepEqual((await rooms.roster(room.id, hostToken)).players.map(p => p.name), ["Player one", "Jo"]);
  await assert.rejects(rooms.resolveCode(friendTicket.code, "phone"), {code: "invalid_code"});
  await assert.rejects(rooms.reconnect(room.id, player.id, phone), { code: "invalid_player" });
});

test("Hybrid Dodgeball keeps laptop groups together until the host shuffles", async () => {
  const { rooms } = fixture();
  const { room, hostToken, invite } = await rooms.create(4, origin, "Hybrid", undefined, true);
  const remote = await rooms.connectDisplay(invite.laptopCode!, "friend", origin);
  await rooms.addGuest(room.id, hostToken, { name: "Jo", avatar: "wave", expression: "Calm" });
  await rooms.addGuest(room.id, remote.displayToken, { name: "Lee", avatar: "wave", expression: "Calm" });
  assert.ok((await rooms.roster(room.id, hostToken)).players.every(p => !p.team));
  const grouped = await rooms.manage(room.id, hostToken, "Dodgeball", undefined);
  assert.deepEqual(grouped.players.map(p => p.team), ["Gold", "Crimson", "Gold", "Crimson"]);
  await assert.rejects(rooms.manage(room.id, remote.displayToken, undefined, undefined, "mixed"), { code: "invalid_host" });
  const mixed = await rooms.manage(room.id, hostToken, undefined, undefined, "mixed");
  assert.equal(mixed.mixedTeams, true);
  assert.equal(mixed.players.filter(p => p.team === "Gold").length, 2);
  assert.equal(mixed.players.filter(p => p.team === "Crimson").length, 2);
  assert.notEqual(mixed.players[0].team, mixed.players[2].team);
  assert.deepEqual((await rooms.display(room.id, remote.displayToken)).players, mixed.players);
  const restored = await rooms.manage(room.id, hostToken, undefined, undefined, "laptops");
  assert.deepEqual(restored.players, grouped.players);
  const racing = await rooms.manage(room.id, hostToken, "Racing", undefined);
  assert.ok(racing.players.every(p => !p.team));
});

test("Couch phone tickets only claim their own seat and waiting players cannot ready up", async () => {
  const { rooms } = fixture();
  const { room, hostToken, invite: legacy } = await rooms.create(4, origin, "Couch", undefined, true);
  const host = room.players[0];
  const guest = await rooms.addGuest(room.id, hostToken, { name: "Jo", avatar: "dash", expression: "Calm" }, origin);
  const guestTicket = guest.invite!;
  const hostTicket = await rooms.renewSeatInvite(room.id, hostToken, host.id, origin);
  const guestKey = inviteFrom(guestTicket.joinUrl);
  const hostKey = inviteFrom(hostTicket.joinUrl);
  assert.notEqual(guestTicket.code, hostTicket.code);
  assert.deepEqual(await rooms.resolveCode(guestTicket.code, "phone"), { room: room.id, invite: guestKey });
  await assert.rejects(rooms.resolveCode(guestTicket.code, "phone", true), { code: "invalid_code" });
  await assert.rejects(rooms.resolveCode(legacy.code, "phone"), { code: "invalid_code" });
  await assert.rejects(rooms.join(room.id, inviteFrom(legacy.joinUrl), token(), "Jo"), { code: "invite_expired" });
  assert.deepEqual((await rooms.pairingSeats(room.id, guestKey))?.map(p => p.id), [guestTicket.seatId]);
  await assert.rejects(rooms.join(room.id, guestKey, token(), "Jo", undefined, undefined, host.id), { code: "invite_expired" });
  await assert.rejects(rooms.renewSeatInvite(room.id, token(), host.id, origin), { code: "invalid_display" });

  await rooms.manage(room.id, hostToken, "Racing", undefined);
  const pick = { game: "Racing", bot: "copper", ready: true };
  await assert.rejects(rooms.playerLobby(room.id, guestTicket.seatId, hostToken, pick, true), { code: "phone_required" });
  const phones = [token(), token()];
  const attempts = await Promise.allSettled(phones.map(phone => rooms.join(room.id, guestKey, phone, "Jo")));
  const winner = attempts.findIndex(result => result.status === "fulfilled");
  assert.ok(winner !== -1);
  assert.equal(attempts.filter(r => r.status === "fulfilled").length, 1);
  const paired = await rooms.join(room.id, guestKey, phones[winner], "Jo");
  assert.equal(paired.created, false);
  assert.equal(paired.player.id, guestTicket.seatId);
  await assert.rejects(rooms.join(room.id, hostKey, phones[winner], "Host"), { code: "phone_already_paired" });
  await assert.rejects(rooms.resolveCode(guestTicket.code, "phone"), { code: "invalid_code" });
  await assert.rejects(rooms.renewSeatInvite(room.id, hostToken, paired.player.id, origin), { code: "seat_paired" });
  await rooms.playerLobby(room.id, paired.player.id, phones[winner], pick);
  await rooms.leave(room.id, paired.player.id, phones[winner]);
  const waiting = (await rooms.roster(room.id, hostToken)).players.find(p => p.id === paired.player.id);
  assert.equal(waiting?.paired, false);
  assert.ok(!waiting?.ready);
  assert.equal(waiting?.bot, "inferno");
  await assert.rejects(rooms.join(room.id, guestKey, token(), "Jo"), { code: "invite_expired" });
});

test("Couch tickets stop resolving after refresh, seat removal or expiry", async () => {
  const { rooms, advance } = fixture();
  const { room, hostToken } = await rooms.create(3, origin, "Couch", undefined, true);
  const { invite } = await rooms.addGuest(room.id, hostToken, { name: "Jo", avatar: "dash", expression: "Calm" }, origin);
  const updated = await rooms.renewSeatInvite(room.id, hostToken, invite!.seatId, origin);
  await assert.rejects(rooms.resolveCode(invite!.code, "phone"), { code: "invalid_code" });
  await assert.rejects(rooms.pairingSeats(room.id, inviteFrom(invite!.joinUrl)), { code: "invite_expired" });
  await rooms.manage(room.id, hostToken, undefined, updated.seatId);
  await assert.rejects(rooms.resolveCode(updated.code, "phone"), { code: "invalid_code" });
  const hostTicket = await rooms.renewSeatInvite(room.id, hostToken, room.players[0].id, origin);
  advance(INVITE_TTL);
  await assert.rejects(rooms.pairingSeats(room.id, inviteFrom(hostTicket.joinUrl)), { code: "invite_expired" });
});

test("game selection reserves favourites before defaults and preserves manual choices until the next game", async () => {
  const { rooms } = fixture();
  const host = { name: "Jo", avatar: "wave", expression: "Calm" } as const;
  const { room, hostToken, invite } = await rooms.create(4, origin, "Online", host, true);
  assert.equal(room.game, null);
  assert.equal(room.players[0].bot, undefined);
  const friend = { ...host, name: "Sam", favourites: { Bowling: "cherry", Racing: "ghost" } } as const;
  const laptop = await rooms.connectDisplay(invite.laptopCode!, "friend", origin, friend);
  const selected = await rooms.manage(room.id, hostToken, "Bowling", undefined);
  assert.deepEqual(selected.players.map(p => p.bot), ["vinyl", "cherry"]);
  assert.equal(selected.players[1].profile?.avatar, "wave");
  assert.ok(!("favourites" in selected.players[1].profile!));
  const edited = await rooms.playerLobby(room.id, room.players[0].id, hostToken, { game:"Bowling", bot:"ace", ready:true }, true);
  assert.deepEqual((await rooms.manage(room.id, hostToken, "Bowling", undefined)).players, edited.players);
  const racing = await rooms.manage(room.id, hostToken, "Racing", undefined);
  assert.deepEqual(racing.players.map(p => p.bot), ["bolt", "ghost"]);
  assert.deepEqual((await rooms.display(room.id, laptop.displayToken)).players, racing.players);
  const late = await rooms.connectDisplay(invite.laptopCode!, "late", origin, friend);
  assert.deepEqual(late.room.players.map(p => p.bot), ["bolt", "ghost", "inferno"]);
});

test("paired phones can supply game favourites without replacing the seat profile or a confirmed pick", async () => {
  const { rooms } = fixture();
  const { room, hostToken } = await rooms.create(4, origin, "Couch", undefined, true);
  const guest = await rooms.addGuest(room.id, hostToken, {name:"Lee", avatar:"wave", expression:"Happy"}, origin);
  await rooms.manage(room.id, hostToken, "Racing", undefined);
  const phone = token();
  const { player } = await rooms.join(room.id, inviteFrom(guest.invite!.joinUrl), phone, "Lee", undefined,
    {avatar:"king", expression:"Calm", favourites:{Racing:"bolt", Boxing:"rumble"}});
  const view = await rooms.playerLobby(room.id, player.id, phone);
  assert.deepEqual(view.players.map(p => p.bot), ["inferno", "bolt"]);
  assert.deepEqual(view.players[1].profile, { avatar:"wave", expression:"Happy" });
  await rooms.playerLobby(room.id, player.id, phone, {game:"Racing", bot:"ghost", ready:true});
  const host = await rooms.renewSeatInvite(room.id, hostToken, room.players[0].id, origin);
  await rooms.join(room.id, inviteFrom(host.joinUrl), token(), "Host", undefined,
    {avatar:"wave", expression:"Calm", favourites:{Racing:"ghost"}});
  const current = await rooms.roster(room.id, hostToken);
  assert.equal(current.players[1].bot, "ghost");
  assert.equal(current.players[1].ready, true);
  const changed = await rooms.manage(room.id, hostToken, "Boxing", undefined);
  assert.equal(changed.players[1].bot, "rumble");
});

test("Couch race locks ready drivers and scopes signaling to a single host and phone", async () => {
  const { rooms } = fixture();
  const { room, hostToken } = await rooms.create(4, origin, "Couch", undefined, true);
  const id = room.id;
  const guest = await rooms.addGuest(id, hostToken, { name: "Jo", avatar: "wave", expression: "Calm" }, origin);
  const keys = [token(), token()];
  const players = (await rooms.manage(id, hostToken, "Racing", undefined)).players;
  const start = () => rooms.race(id, hostToken, { action: "start" });
  await assert.rejects(start(), { code: "not_ready" });
  for (const [i, p] of players.entries()) {
    const ticket = i ? guest.invite! : await rooms.renewSeatInvite(id, hostToken, p.id, origin);
    await rooms.join(id, inviteFrom(ticket.joinUrl), keys[i], p.name);
    await rooms.playerLobby(id, p.id, keys[i], { game: "Racing", bot: p.bot, ready: true });
  }
  await assert.rejects(rooms.race(id, keys[0], { action: "start" }));
  const distance = (laps:number,auth=hostToken) => rooms.race(id,auth,{action:"laps",laps});
  for (const laps of [0,1.5,6]) await assert.rejects(distance(laps),{code:"invalid_laps"});
  await assert.rejects(distance(3,keys[0]),{code:"invalid_host"});
  await distance(3);
  assert.equal((await rooms.playerLobby(id,players[1].id,keys[1])).laps,3);
  const race = (await start()).race!.id;
  assert.equal((await rooms.roster(id,hostToken)).race?.laps,3);
  await assert.rejects(distance(2),{code:"race_active"});
  await assert.rejects(rooms.manage(id, hostToken, "Bowling", undefined), { code: "race_active" });
  const offer = {
    action: "offer",
    race,
    nonce: "1234567890abcdef",
    sdp: "m=application 9 UDP/DTLS/SCTP webrtc-datachannel",
  };
  await rooms.playerLobby(id, players[0].id, keys[0], offer);
  assert.equal((await rooms.roster(id, hostToken)).race?.offers?.[players[0].id].nonce, offer.nonce);
  const answer = { ...offer, action: "answer", player: players[0].id };
  await assert.rejects(rooms.race(id, hostToken, { ...answer, nonce: "0000000000000000" }), {
    code: "stale_offer",
  });
  await rooms.race(id, hostToken, answer);
  assert.equal((await rooms.playerLobby(id, players[0].id, keys[0])).race?.answer?.nonce, offer.nonce);
  assert.equal(JSON.stringify(await rooms.playerLobby(id, players[1].id, keys[1])).includes(offer.nonce), false);
  await rooms.race(id, hostToken, { action: "finish", race });
  await assert.rejects(rooms.playerLobby(id, players[0].id, keys[0], offer), { code: "stale_race" });
  await assert.rejects(start(), { code: "not_ready" });
});

test("Online laptops ready without phones and share host laps, race and rematch", async () => {
  const { rooms } = fixture();
  const { room, hostToken, invite } = await rooms.create(4, origin, "Online", undefined, true);
  const { id } = room;
  const guest = await rooms.connectDisplay(invite.laptopCode!, "friend", origin);
  const { players } = await rooms.manage(id, hostToken, "Racing", undefined);
  const start = () => rooms.race(id, hostToken, { action: "start" });
  const circuit = (track:string, token=hostToken) => rooms.race(id,token,{action:"track",track});
  await assert.rejects(circuit("unknown"), {code:"invalid_track"});
  await assert.rejects(circuit("kitsune",guest.displayToken));
  await assert.rejects(circuit("toString"), {code:"invalid_track"});
  await circuit("kitsune");
  assert.equal((await rooms.display(id,guest.displayToken)).track,"kitsune");
  await assert.rejects(rooms.race(id,hostToken,{action:"track",track:"canyon",laps:6}),{code:"invalid_laps"});
  assert.equal((await rooms.display(id,guest.displayToken)).track,"kitsune");
  await rooms.race(id,hostToken,{action:"track",track:"canyon",laps:3});
  assert.equal((await rooms.display(id,guest.displayToken)).track,"canyon");
  assert.equal((await rooms.display(id,guest.displayToken)).laps,3);
  for (const [i, p] of players.entries()) {
    await assert.rejects(start(), { code: "not_ready" });
    await rooms.playerLobby(id, p.id, i ? guest.displayToken : hostToken,
      { game: "Racing", bot: p.bot, ready: true }, true);
  }
  await assert.rejects(rooms.race(id, guest.displayToken, { action: "start" }));
  const race = (await start()).race!.id;
  const display = () => rooms.display(id, guest.displayToken);
  assert.deepEqual((await display()).race, { id: race, laps: 3, track:"canyon" });
  await assert.rejects(circuit("keys"));
  const offer = { race, nonce: "screen_1234567890", sdp: "m=application screen" };
  await assert.rejects(rooms.screenOffer(id, hostToken, offer));
  await rooms.screenOffer(id, guest.displayToken, { ...offer, player: "@3" });
  assert.equal((await rooms.roster(id,hostToken)).race?.offers?.["@2"].nonce,offer.nonce);
  const answer = { ...offer, action:"answer", player:"@2", sdp:"m=application host" };
  await assert.rejects(rooms.race(id,guest.displayToken,answer));
  await rooms.race(id,hostToken,answer);
  assert.equal((await display()).race?.answer?.sdp,answer.sdp);
  assert.equal((await display()).race?.offers,undefined);
  await assert.rejects(rooms.leaveScreen(id, guest.displayToken), { code: "race_active" });
  await assert.rejects(rooms.connectDisplay(invite.laptopCode!, "late", origin), { code: "race_active" });
  await assert.rejects(rooms.join(id, inviteFrom(invite.joinUrl), token(), "late"), { code: "race_active" });
  const next = await rooms.race(id, hostToken, { action: "rematch", race });
  assert.notEqual(next.race!.id, race);
  assert.equal(next.race!.track, "canyon");
  await assert.rejects(rooms.screenOffer(id,guest.displayToken,offer), { code:"stale_race" });
  assert.equal((await display()).race?.answer,undefined);
  assert.equal((await display()).race!.id, next.race!.id);
  await rooms.race(id, hostToken, { action: "finish", race: next.race!.id });
  assert.ok((await display()).players.every(p => !p.ready));
});

test("a guest phone can mirror controls only to its own screen, independently of the host", async () => {
  const { rooms } = fixture();
  const { room, hostToken, invite } = await rooms.create(4, origin, "Online", undefined, true);
  const { id } = room;
  const guest = await rooms.connectDisplay(invite.laptopCode!, "friend", origin);
  const other = await rooms.connectDisplay(invite.laptopCode!, "other", origin);
  const phone = token();
  const { player } = await rooms.join(id, inviteFrom(guest.invite.joinUrl), phone, "Guest");
  const { players } = await rooms.manage(id, hostToken, "Racing", undefined);
  for (const [i, p] of players.entries()) {
    await rooms.playerLobby(id, p.id, [hostToken, guest.displayToken, other.displayToken][i],
      { game: "Racing", bot: p.bot, ready: true }, true);
  }
  const race = (await rooms.race(id, hostToken, {action:"start"})).race!.id;
  const offer = {race, action:"localOffer", nonce:"mirror_1234567890", sdp:"m=application local"};
  await rooms.playerLobby(id, player.id, phone, offer);
  assert.equal((await rooms.display(id, guest.displayToken)).race?.offers?.[player.id].nonce, offer.nonce);
  assert.equal((await rooms.display(id, other.displayToken)).race?.offers, undefined);
  assert.deepEqual((await rooms.roster(id, hostToken)).race?.offers, {});
  const answer = {...offer, player:player.id, sdp:"m=application answer"};
  await assert.rejects(rooms.localAnswer(id,other.displayToken,answer), {code:"wrong_screen"});
  await assert.rejects(rooms.localAnswer(id,guest.displayToken,{...answer,nonce:"stale_1234567890"}), {code:"stale_offer"});
  await rooms.localAnswer(id, guest.displayToken, answer);
  const view = await rooms.playerLobby(id,player.id,phone);
  assert.equal(view.race?.localAnswer?.sdp, answer.sdp);
  assert.equal(view.race?.answer, undefined);
});

test("Boxing requires exactly two ready fighters and both votes for a rematch", async () => {
  const { rooms } = fixture();
  const { room: {id}, hostToken, invite } = await rooms.create(4, origin, "Online", undefined, true);
  const start = () => rooms.race(id, hostToken, {action:"start"});
  await rooms.manage(id, hostToken, "Boxing", undefined);
  await assert.rejects(start(), {code:"not_ready"});
  const guest = await rooms.connectDisplay(invite.laptopCode!, "friend", origin);
  for(const [i,p] of guest.room.players.entries()){
    await assert.rejects(start(), {code:"not_ready"});
    await rooms.playerLobby(id,p.id,i?guest.displayToken:hostToken,{game:"Boxing",bot:p.bot,ready:true},true);
  }
  const race=(await start()).race!.id;
  assert.equal((await rooms.display(id,guest.displayToken)).race?.id,race);
  await assert.rejects(rooms.race(id,guest.displayToken,{action:"rematch",race}));
  await assert.rejects(rooms.race(id,hostToken,{action:"rematch",race}),{code:"votes_required"});
  const [red,blue]=guest.room.players;
  const vote=(seat:string,key:string,yes=true)=>rooms.playerLobby(id,seat,key,{action:"vote",race,yes},true);
  await assert.rejects(vote(red.id,hostToken),{code:"vote_closed"});
  await rooms.race(id,hostToken,{action:"decision",race});
  await assert.rejects(vote(blue.id,hostToken),{code:"wrong_screen"});
  await vote(red.id,hostToken);
  assert.deepEqual((await vote(red.id,hostToken)).race?.votes,[red.id]);
  assert.deepEqual((await vote(red.id,hostToken,false)).race?.votes,[]);
  await Promise.all([vote(red.id,hostToken),vote(blue.id,guest.displayToken)]);
  const next=(await rooms.roster(id,hostToken)).race!.id;
  await assert.rejects(vote(blue.id,guest.displayToken),{code:"vote_closed"});
  assert.notEqual(next,race);
  await rooms.race(id,hostToken,{action:"finish",race:next});
  await rooms.connectDisplay(invite.laptopCode!, "third", origin);
  await assert.rejects(start(), {code:"not_ready"});
});

test("a paired boxer owns their vote even when the host controls that screen", async () => {
  const { rooms } = fixture();
  const { room: {id}, hostToken, invite } = await rooms.create(4, origin, "Online", undefined, true);
  const guest = await rooms.connectDisplay(invite.laptopCode!, "friend", origin);
  const phone = token();
  const {player} = await rooms.join(id, inviteFrom(invite.joinUrl), phone, "Kai");
  const { players } = await rooms.manage(id,hostToken,"Boxing",undefined);
  for(const [i,p] of players.entries()){
    await rooms.playerLobby(id,p.id,i?guest.displayToken:hostToken,{game:"Boxing",bot:p.bot,ready:true},true);
  }
  const race=(await rooms.race(id,hostToken,{action:"start"})).race!.id;
  await rooms.race(id,hostToken,{action:"decision",race});
  const vote = {action:"vote",race,yes:true};
  await assert.rejects(rooms.playerLobby(id,player.id,hostToken,vote,true),{code:"phone_vote"});
  await rooms.playerLobby(id,player.id,phone,vote);
  await rooms.race(id,hostToken,{action:"decision",race});
  assert.deepEqual((await rooms.display(id,guest.displayToken)).race?.votes,[player.id]);
  const next=await rooms.playerLobby(id,players[1].id,guest.displayToken,vote,true);
  assert.notEqual(next.race?.id,race);
  assert.equal(next.race?.votes,undefined);
});

test("solo uses online ready checks, phone pairing and automatic CPU rematches", async () => {
  const { rooms } = fixture();
  for (const game of ["Boxing", "Racing"] as const) {
    const size = game === "Boxing" ? 2 : 4;
    const { room, hostToken, invite } = await rooms.create(size, origin, "Online", undefined, true, game);
    const [host, rival] = room.players;
    assert.equal(room.players.length, size);
    assert.ok(room.players.slice(1).every(p => p.cpu && p.ready));
    assert.equal(invite.laptopCode, undefined);
    const start = () => rooms.race(room.id, hostToken, { action: "start" });
    await assert.rejects(start(), { code: "not_ready" });
    const phone = token();
    const resolved = await rooms.resolveCode(invite.code, "phone");
    assert.equal((await rooms.pairingSeats(room.id, resolved.invite))?.length, 1);
    await rooms.join(room.id, resolved.invite, phone, "Driver");
    await assert.rejects(rooms.join(room.id, resolved.invite, token(), "Other"), { code: "screen_full" });
    await rooms.playerLobby(room.id, host.id, phone, { game, bot: rival.bot, ready: true });
    const started = await start();
    assert.equal(started.players[0].bot, rival.bot);
    assert.equal(started.players[1].bot, host.bot);
    assert.ok(started.race?.solo);
    const race = started.race.id;
    if (game === "Boxing") {
      await rooms.race(room.id, hostToken, { action: "decision", race });
      const next = await rooms.playerLobby(room.id, host.id, phone, { action: "vote", race, yes: true });
      assert.notEqual(next.race?.id, race);
    } else {
      const lobby = await rooms.race(room.id, hostToken, { action: "finish", race });
      assert.ok(lobby.players.slice(1).every(p => p.ready));
      assert.equal(lobby.players[0].ready, false);
    }
  }
});

test("Dodgeball balances each hybrid ordering, alternating online and mixed keyboard/phone couch seats", async () => {
  for (const groups of [[4], [2,2], [1,1,2], [1,2,1], [2,1,1], [1,3], [3,1], [1,1,1,1]]) {
    const { rooms } = fixture();
    const mode = groups.length===1 ? "Couch" : groups.length===4 ? "Online" : "Hybrid";
    const { room: { id }, hostToken, invite } = await rooms.create(4, origin, mode, undefined, true);
    const keys = [hostToken];
    for (let i=1;i<groups.length;i++) keys.push((await rooms.connectDisplay(invite.laptopCode!, "Jo"+i, origin)).displayToken);
    for (let i=0;i<groups.length;i++) for(let j=1;j<groups[i];j++)
      await rooms.addGuest(id,keys[i],{name:"Extra"+i+j,avatar:"wave",expression:"Calm"});
    let view = await rooms.manage(id,hostToken,"Dodgeball",undefined);
    const start = () => rooms.race(id,hostToken,{action:"start"});
    if (groups.includes(3)) {
      await assert.rejects(start(),{code:"invalid_teams"});
      view=await rooms.manage(id,hostToken,undefined,undefined,"mixed");
    }
    assert.equal(view.players.filter(p=>p.team==="Gold").length,2);
    const used = groups.map(()=>0);
    for(const p of view.players) {
      const index=(p.screen??1)-1;
      const key=keys[index];
      const keyboard=()=>rooms.playerLobby(id,p.id,key,{action:"keyboard"},true);
      if(mode!=="Online"){
        if(used[index]++<2) await keyboard();
        else {
          await assert.rejects(keyboard(),{code:"keyboard_full"});
          const ticket=await rooms.renewSeatInvite(id,key,p.id,origin);
          await rooms.join(id,inviteFrom(ticket.joinUrl),token(),p.name);
        }
      }
      await rooms.playerLobby(id,p.id,key,{game:"Dodgeball",bot:p.bot,ready:true},true);
    }
    const started=await start();
    assert.deepEqual(started.players.map(p=>p.team),view.players.map(p=>p.team));
    let race=started.race!.id;
    for(let n=0;n<2;n++){
      const next=await rooms.race(id,hostToken,{action:"rematch",race});
      assert.notEqual(next.race?.id,race);
      race=next.race!.id;
      for(const key of keys.slice(1))assert.equal((await rooms.display(id,key)).race?.id,race);
    }
    await rooms.close(id,hostToken);
    await assert.rejects(start());
  }
});

test("game pages seed the host pick and circuit without changing ordinary room creation", async () => {
  const { rooms } = fixture();
  const normal = await rooms.create(4, origin, "Couch", undefined, true);
  assert.equal(normal.room.game, null);
  for (const mode of ["Couch", "Online", "Hybrid"] as const) {
    const {room} = await rooms.create(4, origin, mode, {
      name: "Jo", avatar: "wave", expression: "Calm", favourites: { Racing: "ghost" },
    }, true, undefined, "kitsune", "Racing");
    assert.equal(room.game, "Racing");
    assert.equal(room.track, "kitsune");
    assert.equal(room.players[0].bot, "ghost");
    assert.equal(room.players.length, 1);
    assert.ok(!room.solo && !room.race);
  }
});

test("Solo starts with a profile, keeps its phone and resizes the CPU roster in place", async () => {
  const { rooms } = fixture();
  const { room, hostToken, invite } = await rooms.create(4, origin, "Online", undefined, true, true);
  const host = room.players[0];
  assert.equal(room.game, null);
  assert.equal(room.players.length, 1);
  assert.equal(host.bot, undefined);
  assert.equal(invite.laptopCode, undefined);
  const phone = token();
  const resolved = await rooms.resolveCode(invite.code, "solo");
  await rooms.join(room.id, resolved.invite, phone, "Player");
  const switchTo = (game: string) => rooms.manage(room.id,hostToken,game,undefined);
  await assert.rejects(switchTo("Bowling"), {code:"invalid_game"});
  await assert.rejects(rooms.race(room.id,hostToken,{action:"start"}), {code:"not_ready"});
  for (const game of ["Racing","Boxing","Dodgeball","Penalties","Racing"]) {
    const next = await switchTo(game);
    assert.equal(next.players.length, game === "Racing" || game === "Dodgeball" ? 4 : 2);
    assert.equal(next.capacity, next.players.length);
    assert.equal(next.players[0].id,host.id);
    assert.ok(next.players[0].paired && !next.players[0].ready);
    assert.ok(next.players.slice(1).every(p => p.cpu && p.ready));
    assert.equal(new Set(next.players.map(p=>p.bot)).size,next.capacity);
    const view = await rooms.playerLobby(room.id,host.id,phone,{game,bot:next.players[0].bot,ready:true});
    assert.equal(view.game,game);
    assert.ok(view.players.every(p=>p.ready));
  }
  await rooms.race(room.id,hostToken,{action:"start"});
  await assert.rejects(switchTo("Boxing"),{code:"race_active"});
});
