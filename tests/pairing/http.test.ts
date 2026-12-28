import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

const origin = process.env.ARCADE_PAIRING_TEST_ORIGIN;

function request(path: string, method: string, bearer?: string, body?: object) {
  return fetch(new URL(path, origin), {
    method,
    headers: {
      ...(bearer && { Authorization: `Bearer ${bearer}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
  });
}

async function expectError(response: Response, status: number, code: string) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal((await response.json()).error.code, code);
}

test("pairing HTTP routes support create, scan, join, roster, reconnect, leave and close", {
  skip: !origin && "set ARCADE_PAIRING_TEST_ORIGIN to a running Arcade server",
}, async () => {
  const base = "/api/pairing/rooms";
  await expectError(await request(base, "POST", undefined, { capacity: 9 }), 400, "invalid_capacity");
  await expectError(await request(base, "POST", undefined, { oversized: "x".repeat(4_096) }), 413, "body_too_large");

  const created = await request(base, "POST", undefined, { capacity: 1 });
  assert.equal(created.status, 201);
  assert.equal(created.headers.get("cache-control"), "no-store");
  assert.equal(created.headers.get("referrer-policy"), "no-referrer");
  const { room, invite, hostToken } = await created.json();
  const roomPath = `${base}/${room.id}`;

  try {
    const scan = new URL(invite.joinUrl);
    assert.equal(scan.pathname, "/join");
    assert.equal(scan.search, "");
    const fragment = new URLSearchParams(scan.hash.slice(1));
    const inviteToken = fragment.get("invite");
    assert.equal(fragment.get("room"), room.id);
    assert.ok(inviteToken);
    assert.match(invite.code, /^\d{8}$/);
    const lookup = await request("/api/pairing/code", "POST", undefined, { code: invite.code });
    assert.equal(lookup.status, 200);
    assert.equal(lookup.headers.get("cache-control"), "no-store");
    assert.deepEqual(await lookup.json(), { room: room.id, invite: inviteToken });
    await expectError(await request("/api/pairing/code", "POST", undefined, { code: "123" }), 404, "invalid_code");
    const bootstrap = await request(scan.pathname, "GET");
    assert.equal(bootstrap.status, 200);
    assert.match(bootstrap.headers.get("content-type") ?? "", /^text\/html/);
    const joinPage = await bootstrap.text();
    assert.match(joinPage, /Scan QR code/);
    assert.match(joinPage, /Enter phone code/);

    const playerToken = randomBytes(32).toString("base64url");
    const otherToken = randomBytes(32).toString("base64url");
    const playersPath = `${roomPath}/players`;
    const playerInfo = { inviteToken, name: "  Jo  ", color: "purple" };
    await expectError(await request(roomPath, "GET"), 401, "credential_required");
    await expectError(await request(playersPath, "POST", playerToken, { ...playerInfo, name: " " }), 400, "invalid_name");

    const joined = await request(playersPath, "POST", playerToken, playerInfo);
    assert.equal(joined.status, 201);
    const { player } = await joined.json();
    assert.deepEqual(Object.keys(player).sort(), ["color", "id", "joinedAt", "name"]);
    assert.equal(player.name, "Jo");
    await expectError(await request(playersPath, "POST", otherToken, playerInfo), 409, "room_full");
    await expectError(await request(roomPath, "GET", playerToken), 401, "invalid_host");

    const roster = await request(roomPath, "GET", hostToken);
    assert.equal(roster.status, 200);
    assert.deepEqual(await roster.json(), { room: { ...room, players: [player] } });

    const renewed = await request(`${roomPath}/invite`, "POST", hostToken);
    assert.equal(renewed.status, 200);
    const updatedInvite = (await renewed.json()).invite;
    assert.notEqual(updatedInvite.joinUrl, invite.joinUrl);

    const retry = await request(playersPath, "POST", playerToken, playerInfo);
    assert.equal(retry.status, 200);
    assert.deepEqual(await retry.json(), { player });
    const playerPath = `${playersPath}/${player.id}`;
    assert.deepEqual(await (await request(playerPath, "GET", playerToken)).json(), { player });
    await expectError(await request(playerPath, "DELETE", otherToken), 401, "invalid_player");
    assert.equal((await request(playerPath, "DELETE", playerToken)).status, 204);
    await expectError(await request(playerPath, "GET", playerToken), 401, "invalid_player");
    await expectError(await request(playersPath, "POST", otherToken, playerInfo), 410, "invite_expired");
  } finally {
    assert.equal((await request(roomPath, "DELETE", hostToken)).status, 204);
  }

  assert.equal((await request(roomPath, "DELETE", hostToken)).status, 204);
  await expectError(await request(roomPath, "GET", hostToken), 410, "room_closed");
});

test("Couch add-player response issues a phone code and exposes only that player to the phone", {
  skip: !origin && "set ARCADE_PAIRING_TEST_ORIGIN to a running Arcade server",
}, async () => {
  const base = "/api/pairing/rooms";
  const created = await request(base, "POST", undefined, { mode: "Couch", seated: true });
  assert.equal(created.status, 201);
  const { room, hostToken } = await created.json();
  const path = `${base}/${room.id}`;

  try {
    const added = await request(`${path}/lobby`, "PATCH", hostToken, {
      guest: { username: "Jo", avatar: "wave", expression: "Calm" },
    });
    assert.equal(added.status, 200);
    const { players, seatInvite } = await added.json();
    const guest = players.find((p: { id: string }) => p.id === seatInvite.seatId);
    assert.equal(guest.name, "Jo");
    assert.equal(guest.paired, false);
    const lookup = await request("/api/pairing/code", "POST", undefined, { code: seatInvite.code });
    assert.equal(lookup.status, 200);
    const { invite } = await lookup.json();
    assert.equal(invite, new URLSearchParams(new URL(seatInvite.joinUrl).hash.slice(1)).get("invite"));
    assert.ok(invite);

    const allowed = await request(`${path}/players`, "GET", invite);
    assert.equal(allowed.status, 200);
    assert.deepEqual((await allowed.json()).seats.map((p: { id: string }) => p.id), [guest.id]);

    const phone = randomBytes(32).toString("base64url");
    const joined = await request(`${path}/players`, "POST", phone, { inviteToken: invite, name: "Jo", seatId: guest.id });
    assert.equal(joined.status, 201);
    const paired = await joined.json();
    assert.equal(paired.player.id, guest.id);
    assert.equal(paired.lobby.players.find((p: { id: string }) => p.id === guest.id).paired, true);
    assert.equal(JSON.stringify(paired.lobby).includes(hostToken), false);
    const renewed = await request(`${path}/players/${room.players[0].id}/invite`, "POST", hostToken);
    assert.equal(renewed.status, 200);
    assert.notEqual((await renewed.json()).invite.code, seatInvite.code);
  } finally {
    assert.equal((await request(path, "DELETE", hostToken)).status, 204);
  }
});

test("TV phones manage matches through player credentials without a display token", {
  skip: !origin && "set ARCADE_PAIRING_TEST_ORIGIN to a running Arcade server",
}, async () => {
  const base = "/api/pairing/rooms";
  const created = await request(base, "POST", undefined, {tv:true});
  assert.equal(created.status,201);
  const {room,hostToken,invite} = await created.json();
  const url = base+"/"+room.id;
  const phone = randomBytes(32).toString("base64url");
  try {
    const inviteToken = new URLSearchParams(new URL(invite.joinUrl).hash.slice(1)).get("invite");
    const joined = await request(url+"/players","POST",phone,{inviteToken,name:"Ada"});
    assert.equal(joined.status,201);
    const {player,lobby} = await joined.json();
    assert.equal(lobby.players[0].seat,"host");
    assert.ok(!JSON.stringify(lobby).includes(hostToken));
    const command = (body:object) => request(url+"/lobby?player="+player.id,"POST",phone,{tv:true,game:"Boxing",...body});
    const game = await (await command({action:"select"})).json();
    assert.equal(game.game,"Boxing");
    await expectError(await command({action:"answer"}),403,"invalid_command");
    assert.equal((await request(url,"GET",phone)).status,401);
    await command({tv:false,bot:game.players[0].bot,ready:true});
    const match=await (await command({action:"start",count:1})).json();
    assert.equal(match.race.solo,true);
    assert.equal(match.race.offers,undefined);
    const ended=await command({action:"finish",race:match.race.id});
    assert.equal((await ended.json()).players.length,1);
  } finally {
    await request(url,"DELETE",hostToken);
  }
});
