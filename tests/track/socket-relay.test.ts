import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { raceRelay } from "../../app/couch/relay";

function setup(t: TestContext, enabled = true, blocked: boolean | "missing" = false) {
  let now = 0, tickets = 0, recover = false;
  const http: unknown[] = [], seen: unknown[] = [];
  const sockets: Pipe[] = [];
  const edge: unknown[] = [];
  let offline = false;
  class Pipe {
    readyState = 1;
    bufferedAmount = 0;
    sent: string[] = [];
    static OPEN = 1;
    constructor() { if (blocked) throw Error("blocked"); sockets.push(this); }
    send(message: string) { this.sent.push(message); }
    close() { this.readyState = 3; }
    onmessage?: (event: { data: string }) => void;
    emit(data: unknown) { this.onmessage?.({ data: JSON.stringify(data) }); }
  }
  const old = Object.getOwnPropertyDescriptors(globalThis);
  const WebSocket = blocked === "missing" ? undefined : Pipe;
  const window = {WebSocket, location: {protocol: "https:"}};
  for (const [key, value] of Object.entries({ window, WebSocket, document: { hidden: false } })) {
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (old[key]) Object.defineProperty(globalThis, key, old[key]);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (body.action === "socket") {
      tickets++;
      return enabled ? Response.json({ url: "wss://example.test", ticket: "key", ttl: 120000 })
        : new Response(null, { status: 204 });
    }
    if (_url === "https://example.test/exchange") {
      assert.equal(new Headers(init.headers).get("Authorization"), "Bearer key");
      assert.equal(init.credentials, "omit");
      assert.equal(init.redirect, "error");
      edge.push(body.data);
      if (offline) throw Error("offline");
      return Response.json([null, null]);
    }
    http.push(body.data);
    return Response.json([[now, "slow"], [now, "other"]]);
  });
  const relay = raceRelay("/lobby", "secret", "race", () => {
    const frame = [0, true, false, false, recover, true];
    recover = false;
    return frame;
  }, frames => seen.push(frames), () => [0, 1]);
  t.after(() => relay.dispose());
  return {
    relay, sockets, http, seen, edge, blockEdge() { offline = true; }, tickets: () => tickets,
    async tick(time: number, recovery = false) {
      now = time;
      recover = recovery;
      await relay.tick(0);
      await new Promise<void>(resolve => setImmediate(resolve));
    },
  };
}

test("mixed seats keep HTTPS for missing peers and preserve the recovery press on both paths", async t => {
  const { tick, sockets, http, seen, edge } = setup(t);
  await tick(0);
  const pipe = sockets[0];
  pipe.emit([[0, "fast"], null]);
  await tick(100, true);
  assert.deepEqual(seen.at(-1), [null, [100, "other"]]);
  assert.equal(JSON.parse(pipe.sent[0])[4], true);
  assert.deepEqual(http[1], JSON.parse(pipe.sent[0]));
  pipe.emit([null, [100, "fast2"]]);
  await tick(200);
  assert.equal(http.length, 2);
  assert.equal(JSON.parse(pipe.sent[1])[4], false);
  await tick(600);
  assert.equal(http.length, 3);
  const count = seen.length;
  pipe.emit([[100, "stalled"], null]);
  assert.equal(seen.length, count);
  pipe.bufferedAmount = 20000;
  await tick(700);
  assert.equal(pipe.readyState, 3);
  assert.equal(http.length, 3);
  assert.equal(edge.length, 1);
  await tick(1600);
  assert.equal(sockets.length, 2);
});

test("renewal retains the same connection across the original expiry", async t => {
  const { tick, sockets, tickets } = setup(t);
  await tick(0);
  await tick(106000);
  const pipe = sockets[0];
  assert.ok(pipe.sent.includes("renew:key"));
  pipe.onmessage?.({ data: "renewed" });
  await tick(125000);
  assert.equal(tickets(), 2);
  assert.equal(sockets.length, 1);
  assert.equal(pipe.readyState, 1);
});

test("an unconfigured relay is probed once and never blocks HTTPS", async t => {
  const { tick, tickets, http, sockets } = setup(t, false);
  for (const time of [0, 150, 2000, 45000]) await tick(time);
  assert.equal(tickets(), 1);
  assert.equal(http.length, 4);
  assert.equal(sockets.length, 0);
});

test("a retired match backs off without delaying a rematch or retrying an older response", async t => {
  let now = 0;
  const requests: string[] = [];
  const seen: string[] = [];
  const first = Promise.withResolvers<Response>();
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const { race } = JSON.parse(String(init.body));
    requests.push(race);
    if (requests.length === 1) return first.promise;
    if (requests.length === 2) return Response.json({error:{code:"invalid_relay"}}, {status:403});
    return Response.json([]);
  });
  const connect = (id: string) => raceRelay("/lobby","token",id,()=>[],()=>seen.push(id));
  const old = connect("old"), next = connect("next");
  t.after(() => { old.dispose(); next.dispose(); });
  const pending = old.tick(0);
  now = 110;
  await old.tick(0);
  first.resolve(Response.json([]));
  await pending;
  now = 300;
  await old.tick(0);
  await next.tick(0);
  assert.deepEqual(requests, ["old","old","next"]);
  assert.deepEqual(seen, ["next"]);
  now = 2700;
  await old.tick(0);
  assert.deepEqual(seen, ["next","old"]);
});

test("a concurrent transient failure cannot shorten the retired match cooldown", async t => {
  let now = 0;
  const pending: ReturnType<typeof Promise.withResolvers<Response>>[] = [];
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "fetch", () => {
    const request = Promise.withResolvers<Response>();
    pending.push(request);
    return request.promise;
  });
  const relay = raceRelay("/lobby", "token", "old", () => [], () => {});
  t.after(() => relay.dispose());
  const first = relay.tick(0);
  now = 110;
  const second = relay.tick(0);
  pending[0].resolve(Response.json({ error: { code: "invalid_relay" } }, { status: 403 }));
  await first;
  pending[1].resolve(new Response(null, { status: 500 }));
  await second;
  now = 500;
  const retry = relay.tick(0);
  pending[2]?.resolve(Response.json([]));
  await retry;
  assert.equal(pending.length, 2);
});

test("slow heartbeats keep trying the Worker after probing legacy peers", async t => {
  const {tick, edge, http} = setup(t, true, true);
  for (let time = 0; time <= 1750; time += 250) await tick(time);
  assert.equal(edge.length, 5);
  assert.equal(http.length, 3);
  await tick(2000, true);
  assert.equal((edge.at(-1) as boolean[])[4], true);
  assert.equal((http.at(-1) as boolean[])[4], true);
});

test("a blocked Worker falls back with the same frame and backs off", async t => {
  const {tick, edge, http, blockEdge} = setup(t, true, true);
  await tick(0);
  blockEdge();
  await tick(250, true);
  assert.deepEqual(edge[0], http[1]);
  await tick(500);
  assert.equal(edge.length, 1);
  assert.equal(http.length, 3);
  assert.equal((http[2] as boolean[])[4], false);
});

test("HTTPS-only clients exchange frames without a WebSocket constructor", async t => {
  const {tick, http, edge, tickets} = setup(t, true, "missing");
  await tick(0);
  await tick(500);
  assert.equal(http.length, 1);
  assert.equal(edge.length, 1);
  assert.equal(tickets(), 1);
});

test("retirement stops the old stream and requests one immediate lobby refresh", async t => {
  let now = 0;
  const events: string[] = [], requests: string[] = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", { configurable: true, value: {
    dispatchEvent(event: Event) { events.push(event.type); },
  } });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  });
  t.mock.method(performance, "now", () => now);
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const {race} = JSON.parse(String(init.body));
    requests.push(race);
    return race === "old" ? new Response(null, {status: 204, headers: {"X-Arcade-Match":"retired"}})
      : Response.json([]);
  });
  const old = raceRelay("/lobby","token","old",()=>[],()=>assert.fail());
  const next = raceRelay("/lobby","token","new",()=>[],()=>{});
  await old.tick(0);
  now = 5000;
  old.changed();
  await old.tick(0);
  await next.tick(0);
  assert.deepEqual(requests, ["old","new"]);
  assert.deepEqual(events, ["arcade:match-retired"]);
  next.dispose();
});

test("an HTTPS press and release can bypass a heartbeat without speeding up sustained traffic", async t => {
  const {tick, edge, relay} = setup(t, true, "missing");
  await tick(0);
  await tick(100);
  await tick(117);
  assert.equal(edge.length, 1);
  relay.changed();
  assert.equal(edge.length, 2);
  await tick(135);
  relay.changed();
  assert.equal(edge.length, 3);
  await tick(152);
  relay.changed();
  assert.equal(edge.length, 3);
});
