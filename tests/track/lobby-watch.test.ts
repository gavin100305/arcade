import assert from "node:assert/strict";
import { test } from "node:test";
import { watchLobby } from "../../app/join/lobby-watch";

test("a stalled phone poll recovers, ignores a late lobby response and refreshes on wake", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const browser = Object.assign(new EventTarget(), { setTimeout });
  const document = new EventTarget();
  for (const [name, value] of Object.entries({ window: browser, document })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const stalled = Promise.withResolvers<Response>();
  const received: string[] = [];
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    if (++calls === 1) return stalled.promise;
    return Response.json({ game: "Racing", race: { id: "race-" + calls } });
  });
  const watcher = watchLobby(
    "/lobby?player=a",
    "phone",
    (data) => received.push(data.race?.id ?? "lobby"),
    () => assert.fail("lost membership"),
    () => {},
  );
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(2200);
  await flush();
  stalled.resolve(Response.json({ game: "Racing", players: [] }));
  await flush();
  assert.deepEqual(received, ["race-2"]);
  document.dispatchEvent(new Event("visibilitychange"));
  browser.dispatchEvent(new Event("pageshow"));
  t.mock.timers.tick(1);
  await flush();
  assert.deepEqual(received, ["race-2", "race-3"]);
  watcher.dispose();
  t.mock.timers.tick(10000);
  assert.equal(calls, 3);
});
