import assert from "node:assert/strict";
import { test } from "node:test";
import { raceRelay } from "../../app/couch/relay";
import { phoneLink } from "../../app/couch/link";

test("a phone with no LAN candidates retries with discovery and ignores late answers", async (t) => {
  // Exercise the explicit retry without racing the periodic heartbeat on busy runners.
  t.mock.timers.enable({ apis: ["setInterval"] });
  const routes: number[] = [];
  const answers: string[] = [];
  const offers: { nonce: string }[] = [];
  class Peer {
    iceGatheringState = "complete";
    signalingState = "have-local-offer";
    localDescription: { sdp: string };
    constructor(config: RTCConfiguration) {
      const servers = config.iceServers?.length ?? 0;
      routes.push(servers);
      this.localDescription = { sdp: servers ? "a=candidate:1" : "" };
    }
    createDataChannel() {
      return { readyState: "connecting" };
    }
    createOffer() {}
    setLocalDescription() {}
    setRemoteDescription({ sdp }: { sdp: string }) {
      answers.push(sdp);
    }
    close() {}
  }

  const browser = Object.assign(new EventTarget(), { RTCPeerConnection: Peer });
  const globals = { window: browser, document: new EventTarget(), RTCPeerConnection: Peer };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const relayed: {order: number; race: string; data: unknown}[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url === "/relay") {
      relayed.push(JSON.parse(String(init.body)));
      return Response.json([null]);
    }
    offers.push(JSON.parse(String(init.body)));
    return new Response();
  });
  const link = phoneLink("/lobby", "token", "race", () => {});
  try {
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.equal(offers.length, 0);
    assert.equal(relayed.length, 0);
    link.retry();
    await new Promise<void>((resolve) => setImmediate(resolve));
    assert.deepEqual(routes, [0, 1]);
    assert.equal(relayed.length, 1);
    assert.ok(Number.isSafeInteger(relayed[0].order));
    assert.equal(relayed[0].race, "race");
    assert.deepEqual(relayed[0].data, [0, false, false, false, false, true]);
    assert.match(offers[0].nonce, /^stun_/);
    await link.answer({ nonce: "stale", sdp: "old" });
    await link.answer({ nonce: offers[0].nonce, sdp: "new" });
    assert.deepEqual(answers, ["new"]);
  } finally {
    link.dispose();
  }
});

test("a delayed heartbeat sends the latest tilt correction as soon as it finishes", async (t) => {
  const samples: number[] = [];
  const blocked = Promise.withResolvers<void>();
  const received = Promise.withResolvers<void>();
  let turn = 0.5;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    samples.push(JSON.parse(String(init.body)).data);
    if (samples.length === 1) await blocked.promise;
    else received.resolve();
    return Response.json([]);
  });
  const relay = raceRelay(
    "/lobby",
    "token",
    "race",
    () => turn,
    () => {},
  );
  try {
    const first = relay.tick(170);
    turn = 0.8;
    relay.changed();
    turn = -0.4;
    relay.changed();
    assert.deepEqual(samples, [0.5]);
    blocked.resolve();
    await first;
    await received.promise;
    assert.deepEqual(samples, [0.5, -0.4]);
  } finally {
    relay.dispose();
  }
});

test("a direct phone outage starts backup before pausing and releases stale controls", async (t) => {
  const { laptopLink } = await import("../../app/couch/link");
  const { pad, idleDisplay } = await import("../../app/couch/shared");
  const { encoder, decoder, releaseInput } = await import("../../app/boxing/wire");
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const advance = async (ms: number) => {
    for (let n = 0; n < ms; n += 10) {
      now += 10;
      t.mock.timers.tick(10);
      await new Promise<void>((resolve) => setImmediate(resolve));
    }
  };
  const pipe = () => ({
    readyState: "open", label: "kart", bufferedAmount: 0,
    onmessage: (event: { data: string }) => void event,
    send: (data: string) => void data,
  });
  const phone = pipe(), laptop = pipe();
  let drop = false, blackout = false;
  phone.send = data => { if (!drop) laptop.onmessage({ data }); };
  laptop.send = data => phone.onmessage({ data });
  class Peer {
    iceGatheringState = "complete";
    localDescription = { sdp: "a=candidate:1" };
    ondatachannel = (event: { channel: typeof laptop }) => void event;
    createDataChannel() { return phone; }
    createOffer() {}
    createAnswer() {}
    setLocalDescription() {}
    setRemoteDescription() { this.ondatachannel({ channel: laptop }); }
    close() {}
  }
  const browser = Object.assign(new EventTarget(), { RTCPeerConnection: Peer });
  const globals = { window: browser, document: new EventTarget(), RTCPeerConnection: Peer };
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const calls: string[] = [];
  const packets = new Map<string, [number, unknown]>();
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (!url.includes("/relay")) return new Response();
    calls.push(url);
    const data = JSON.parse(String(init.body)).data;
    const host = url === "/host/relay";
    if (!blackout) packets.set(url, [now, host ? data[0] : data]);
    return Response.json([packets.get(host ? "/phone/relay" : "/host/relay")]);
  });
  const input = pad(), buttons = encoder(), read = decoder();
  const stages: string[] = [], messages: string[] = [];
  const host = laptopLink("/host/lobby", "token", "race", ["p"], [input],
    () => ({ ...idleDisplay("Round"), phase: "drive" }), ([stage]) => stages.push(stage),
    [], undefined, () => true, releaseInput);
  const link = phoneLink("/phone/lobby", "token", "race", s => messages.push(s.label), "boxing");
  try {
    host.sync({ p: { nonce: "offer", sdp: "offer" } });
    buttons.press("Jab");
    link.drive(buttons.sample());
    assert.equal(read(input.steer, input.gas), "Jab");
    buttons.press(null);
    buttons.move({ x: 1, z: 0 });
    link.drive(buttons.sample());
    await advance(1200);
    assert.equal(calls.length, 0);
    assert.equal(stages.at(-1), "Connected");
    drop = true;
    await advance(600);
    assert.ok(calls.includes("/phone/relay") && calls.includes("/host/relay"));
    assert.equal(stages.at(-1), "Via server");
    await advance(1700);
    assert.deepEqual(stages, ["Connected", "Via server"]);
    assert.equal(messages.at(-1), "Round");
    blackout = true;
    await advance(700);
    assert.ok(input.steer < 0.001);
    assert.equal(read(input.steer, input.gas), null);
    assert.equal(stages.at(-1), "Via server");
    drop = false;
    await advance(300);
    assert.equal(read(input.steer, input.gas), null, "recovery must not replay Jab");
    assert.equal(stages.at(-1), "Connected");
    drop = true;
    await advance(1900);
    assert.equal(stages.at(-1), "Server retry");
    assert.equal(messages.at(-1), "Reconnecting");
    drop = false;
    await advance(300);
    assert.equal(stages.at(-1), "Connected");
  } finally {
    link.dispose();
    host.dispose();
  }
});

test("a stalled exchange cannot block or roll back a fresh controller sample", async t => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const requests: ReturnType<typeof Promise.withResolvers<Response>>[] = [];
  t.mock.method(globalThis, "fetch", async () => {
    const pending = Promise.withResolvers<Response>();
    requests.push(pending);
    return pending.promise;
  });
  const seen: number[] = [];
  const relay = raceRelay("/lobby", "key", "r", () => now, ([packet]) => seen.push(packet![0]));
  try {
    const first = relay.tick(0);
    now = 120;
    const second = relay.tick(0);
    now = 280;
    await relay.tick(0);
    assert.equal(requests.length, 2);
    requests[1].resolve(Response.json([[2, "new"]]));
    await second;
    requests[0].resolve(Response.json([[1, "late"]]));
    await first;
    assert.deepEqual(seen, [2]);
  } finally {
    relay.dispose();
  }
});
