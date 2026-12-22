import assert from "node:assert/strict";
import { test } from "node:test";
import { createHash, randomBytes } from "node:crypto";
import { PairingRooms } from "../../lib/pairing/rooms";
import { MemoryRoomStore } from "../../lib/pairing/storage";
import { socketTicket } from "../../lib/pairing/socket-ticket";
import { idleDisplay } from "../../app/couch/shared";
import { match } from "../../app/boxing/rules";

async function fixture(full = false) {
  const id = randomBytes(16).toString("base64url");
  const hash = (key: string) => createHash("sha256").update(key).digest("hex");
  const store = new MemoryRoomStore();
  const state = {
    id, status: "open", hostHash: hash("host"), expiresAt: Date.now() + 600_000,
    race: { id }, screens: [{ number: 2, tokenHash: hash("guest") }],
    players: (full ? ["a", "b", "c", "d"] : ["a", "b", "c"]).map((name, i) => ({
      id: name, screen: i === 0 ? 1 : 2, tokenHash: hash(name), paired: full || i !== 2,
    })),
  };
  await store.write(id, null, JSON.stringify(state), state.expiresAt);
  return { rooms: new PairingRooms(store), id };
}

test("live relay tickets are bound to the match, paired seat and screen", async () => {
  const { rooms, id } = await fixture();
  const grant = (sender: string, token: string) => rooms.relayGrant(id, id, sender, token);
  assert.equal((await grant("b", "b")).role, "p1");
  assert.equal((await grant("@2", "guest")).role, "@2");
  assert.equal((await grant("", "host")).role, "pads");
  const claims = await grant("@1", "host");
  assert.deepEqual(claims.screens, [1, 2, 2]);
  assert.ok(claims.expires <= Date.now() + 120000);
  assert.deepEqual(Object.keys(claims).sort(), ["expires", "race", "role", "screens"]);
  await assert.rejects(grant("a", "b"));
  await assert.rejects(grant("c", "c"));
  await assert.rejects(grant("@3", "guest"));
  await assert.rejects(grant("@1", "guest"));
  await assert.rejects(grant("", "guest"));
  for (const [sender, token] of [["", "host"], ["@2", "guest"], ["a", "a"]]) {
    await assert.rejects(rooms.relayGrant(id, "another", sender, token), { code: "retired_match" });
    await assert.rejects(rooms.relayGrant(id, "another", sender, "bad"),
      (error: Error & {code?: string}) => error.code !== "retired_match");
  }
  await rooms.close(id, "host");
  await assert.rejects(grant("", "host"));
});

const live = process.env.ARCADE_RELAY_URL?.startsWith("ws://127.0.0.1:") && process.env.ARCADE_RELAY_SECRET;
test("local relay routes live inputs and separates matches, roles and dashboards", {
  skip: !live && "requires the local relay and a test key", timeout: 10000,
}, async t => {
  const { rooms, id } = await fixture();
  async function connect(sender: string, token: string, alternate = false, tamper = false) {
    const f = alternate ? await fixture() : { rooms, id };
    const { url, ticket } = await socketTicket(f.rooms, f.id, f.id, sender, token);
    t.signal.throwIfAborted();
    const ws = new WebSocket(url, ["arcade.v1", tamper ? "x" + ticket.slice(1) : ticket]);
    t.signal.addEventListener("abort", () => ws.close(), { once: true });
    t.after(() => ws.close());
    await new Promise<void>((resolve, reject) => {
      ws.onopen = () => resolve();
      ws.onerror = () => reject(Error("socket rejected"));
    });
    return ws;
  }
  const message = (ws: WebSocket) => new Promise<unknown[]>(resolve => {
    ws.onmessage = event => resolve(JSON.parse(event.data).map((p: [number, unknown] | null) => p?.[1] ?? null));
  });
  await assert.rejects(connect("a", "a", false, true));
  const [host, a, b, screen, guest, other] = await Promise.all([
    connect("", "host"), connect("a", "a"), connect("b", "b"),
    connect("@1", "host"), connect("@2", "guest"), connect("", "host", true),
  ]);
  const input = [0, true, false, false, false, true];
  let crossed = false;
  other.onmessage = () => { crossed = true; };
  const press = message(host);
  b.send(JSON.stringify(input));
  assert.deepEqual(await press, [null, input, null]);
  const dashboards = [idleDisplay("one"), idleDisplay("two"), idleDisplay("three")];
  const replies = [message(a), message(b)];
  host.send(JSON.stringify(dashboards));
  assert.deepEqual(await Promise.all(replies), [[dashboards[0]], [dashboards[1]]]);
  const keys = message(screen);
  guest.send(JSON.stringify(input));
  assert.deepEqual(await keys, [null, input, input]);
  const snapshot = { boxing: match(), seq: 1, epoch: 1, waiting: "" };
  const bout = message(guest);
  screen.send(JSON.stringify(snapshot));
  assert.deepEqual(await bout, [snapshot]);
  const renewal = await socketTicket(rooms, id, id, "b", "b");
  const ack = new Promise<string>(resolve => { b.onmessage = e => resolve(e.data); });
  b.send("renew:" + renewal.ticket);
  assert.equal(await ack, "renewed");
  const after = message(host);
  b.send(JSON.stringify(input));
  assert.deepEqual(await after, [null, input, null]);
  const invalid = new Promise<number>(resolve => { b.onclose = e => resolve(e.code); });
  b.send("renew:" + (await socketTicket(rooms, id, id, "a", "a")).ticket);
  assert.equal(await invalid, 1008);
  const closed = new Promise<number>(resolve => { a.onclose = e => resolve(e.code); });
  a.send(JSON.stringify(snapshot));
  assert.equal(await closed, 1008);
  assert.equal(crossed, false);
});

test("edge HTTPS shares the live match with sockets and isolates seat feedback", {
  skip: !live && "requires local worker", timeout: 10000,
}, async t => {
  const {rooms, id} = await fixture();
  const grant = (role: string, token: string) => socketTicket(rooms, id, id, role, token);
  const [host, a, b, guest, primary] = await Promise.all([
    grant("", "host"), grant("a", "a"), grant("b", "b"), grant("@2", "guest"), grant("@1", "host"),
  ]);
  const url = new URL("/exchange", host.url.replace("ws:", "http:"));
  const post = (ticket: string, data: unknown, order = 1) => fetch(url, {
    method: "POST", headers: { Authorization: "Bearer " + ticket }, body: JSON.stringify({data,order}),
  });
  const input = [0,true,false,false,false,true];
  assert.equal((await post("bad", input)).status, 401);
  assert.equal((await post(host.ticket, [idleDisplay("short")])).status, 400);
  assert.equal((await post(a.ticket, {boxing:match()})).status, 400);
  const dashboards = ["one","two","three"].map(name => idleDisplay(name));
  await post(host.ticket, dashboards);
  const response = await post(a.ticket, input, 2);
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  assert.deepEqual((await response.json())[0][1], dashboards[0]);
  await post(a.ticket, [0,false,false,false,false,true], 1);
  const frames = await (await post(host.ticket, dashboards, 2)).json();
  assert.deepEqual(frames[0][1], input);
  assert.equal(frames[1], null);
  const ws = new WebSocket(b.url, ["arcade.v1", b.ticket]);
  t.after(() => ws.close());
  await new Promise<void>(resolve => { ws.onopen = () => resolve(); });
  const received = new Promise<string>(resolve => { ws.onmessage = e => resolve(e.data); });
  await post(host.ticket, dashboards, 3);
  assert.deepEqual(JSON.parse(await received)[0][1], dashboards[1]);
  ws.send(JSON.stringify(input));
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.deepEqual((await (await post(host.ticket,dashboards,4)).json())[1][1],input);
  const closed = new Promise<void>(resolve => { ws.onclose = () => resolve(); });
  ws.close();
  await closed;
  const release = [0,false,false,false,false,true];
  await post(b.ticket,release);
  assert.deepEqual((await (await post(host.ticket,dashboards,5)).json())[1][1],release);
  const snapshot = {boxing:match(),seq:1,epoch:1,waiting:""};
  await post(primary.ticket,snapshot);
  assert.deepEqual((await (await post(guest.ticket,input)).json())[0][1],snapshot);
  assert.deepEqual((await (await post(primary.ticket,snapshot,2)).json())[1][1], input);
});

test("six full rooms keep ordered inputs and private feedback through simultaneous reconnects", {
  skip: !live && "requires local worker", timeout: 20000,
}, async t => {
  const seats = ["a", "b", "c", "d"];
  const samples: number[] = [];
  const batches = await Promise.all(Array.from({length: 6}, async (_, room) => {
    const { rooms, id } = await fixture(true);
    const sent: number[] = [];
    const inputs = seats.map(() => [] as number[]);
    const labels = seats.map(() => [] as string[]);
    const errors: string[] = [];
    async function connect(seat: number) {
      const name = seats[seat] ?? "";
      const { url, ticket } = await socketTicket(rooms, id, id, name, name || "host");
      t.signal.throwIfAborted();
      const ws = new WebSocket(url, ["arcade.v1", ticket]);
      t.after(() => ws.close());
      ws.onmessage = event => {
        const packets = JSON.parse(event.data);
        if (seat >= 0) {
          if (packets.length !== 1) errors.push("unexpected dashboard");
          labels[seat].push(packets[0][1].label);
        } else {
          const index = packets.findIndex(Boolean);
          if (packets.length !== 4 || packets.filter(Boolean).length !== 1 || index < 0) {
            errors.push("unexpected seat routing");
            return;
          }
          samples.push(performance.now() - sent[inputs[index].length]);
          inputs[index].push(packets[index][1][0]);
        }
      };
      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => resolve();
        ws.onerror = () => reject(Error("local connection failed"));
      });
      return ws;
    }
    const [host, ...pads] = await Promise.all([-1, 0, 1, 2, 3].map(connect));
    const steer = (seat: number, tick: number) => (room * 1000 + seat * 100 + tick) / 6000;
    const label = (seat: number, tick: number) => [room, seat, tick].join("-");
    return {
      send(tick: number) {
        sent.push(performance.now());
        pads.forEach((pad, i) => pad.send(JSON.stringify([steer(i, tick), !!(tick % 2), false, false, false, true])));
        host.send(JSON.stringify(seats.map((_, i) => idleDisplay(label(i, tick)))));
      },
      async reconnect() {
        const old = pads[0];
        const closed = new Promise<void>(resolve => { old.onclose = () => resolve(); });
        old.close();
        await closed;
        pads[0] = await connect(0);
      },
      async verify(count: number) {
        const deadline = performance.now() + 3000;
        while ([...labels, ...inputs].some(frames => frames.length < count) && performance.now() < deadline)
          await new Promise(resolve => setTimeout(resolve, 10));
        assert.deepEqual(errors, []);
        seats.forEach((_, i) => {
          assert.deepEqual(inputs[i], Array.from({length: count}, (_, n) => steer(i, n)));
          assert.deepEqual(labels[i], Array.from({length: count}, (_, n) => label(i, n)));
        });
      },
    };
  }));
  for (let tick = 0; tick < 60; tick++) {
    if (tick === 30) {
      await Promise.all(batches.map(b => b.verify(tick)));
      await Promise.all(batches.map(b => b.reconnect()));
    }
    batches.forEach(b => b.send(tick));
    await new Promise(resolve => setTimeout(resolve, 17));
  }
  await Promise.all(batches.map(b => b.verify(60)));
  samples.sort((a, b) => a - b);
  t.diagnostic(`${samples.length} local inputs, p95 send to host ${samples[Math.floor(samples.length * .95)].toFixed(1)} ms`);
});
