import assert from "node:assert/strict";
import { test } from "node:test";
import { phoneLink } from "../../app/couch/link";

test("a phone with no LAN candidates retries with discovery and ignores late answers", async (t) => {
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
  const relayed: unknown[] = [];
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
    assert.deepEqual(relayed, [{ race: "race", data: [0, false, false, false, false, true] }]);
    assert.match(offers[0].nonce, /^stun_/);
    await link.answer({ nonce: "stale", sdp: "old" });
    await link.answer({ nonce: offers[0].nonce, sdp: "new" });
    assert.deepEqual(answers, ["new"]);
  } finally {
    link.dispose();
  }
});
