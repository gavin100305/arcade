import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { proxy, config } from "../../proxy";
import { playable } from "../../app/games/catalogue";

const base = "https://arcade.example";
const pages = ["/games", "/lobby/solo", "/lobby?join=1", "/track", "/track/solo?kart=ghost", "/boxing?fighter=lucky",
  "/games/football", "/penalties", "/penalties/solo?bot=flare", "/dodgeball", "/dodgeball/solo?bot=ember", "/dodgeball/practice?bot=tank"];

function visit(url: string, userAgent: string, mobile?: string, cookie?: string) {
  const headers = new Headers({ "user-agent": userAgent });
  if (cookie) headers.set("cookie", cookie);
  if (mobile) headers.set("sec-ch-ua-mobile", mobile);
  assert.ok(unstable_doesMiddlewareMatch({ config, url }), url);
  return proxy(new NextRequest(new URL(url, base), { headers }));
}

test("phones get the phone landing and direct game links lead to joining", () => {
  for (const [agent, hint] of [
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome Mobile Safari"],
    ["Mozilla/5.0 (Linux; Android 15; Pixel) AppleWebKit Chrome Mobile", "?1"],
  ]) {
    assert.equal(visit("/", agent, hint).headers.get("x-middleware-rewrite"), base + "/phone");
    for (const page of pages) {
      const res = visit(page, agent, hint);
      assert.equal(res.status, 307);
      assert.equal(new URL(res.headers.get("location")!).pathname, "/join");
      assert.match(res.headers.get("cache-control")!, /no-store/);
    }
  }
});

test("tablets and computers retain the library and direct games at any window size", () => {
  for (const [agent, hint] of [
    ["iPad Mobile Safari", "?1"],
    ["Android 14; Pixel Tablet Chrome Safari", "?0"],
    ["Mozilla/5.0 (Linux; Android 14; SM-X710) Chrome/161 Safari/537.36", "?1"],
    ["Macintosh Safari", "?0"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome Safari", "?1"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome", "?1"],
    ["Mozilla/5.0 (X11; Linux x86_64) Chrome", "?1"],
    ["Chromium", "?1"],
    ["", "?1"],
  ]) {
    for (const page of ["/", ...pages]) {
      assert.equal(visit(page, agent, hint).headers.get("x-middleware-next"), "1");
    }
  }
});

test("pairing links and controller traffic bypass device routing", () => {
  for (const url of ["/join", "/join?code=12345678", "/api/pairing/code", "/api/pairing/rooms/demo/relay"]) {
    assert.equal(unstable_doesMiddlewareMatch({ config, url }), false);
  }
});

test("visiting the phone landing directly on desktop goes back to the console", () => {
  assert.equal(visit("/phone", "Macintosh Safari", "?1").headers.get("location"), base + "/");
  assert.equal(visit("/phone", "iPhone Safari").headers.get("x-middleware-next"), "1");
});

test("an explicit library choice survives navigation when a browser presents a phone identity", () => {
  const agent = "Mozilla/5.0 (Linux; Android 14) Chrome Mobile Safari";
  const choice = visit("/games?console=1", agent, "?1");
  assert.equal(choice.headers.get("location"), base + "/games");
  assert.match(choice.headers.get("cache-control")!, /no-store/);
  const cookie = choice.headers.get("set-cookie")!.split(";")[0];
  for (const page of ["/", "/profile", ...pages]) {
    assert.equal(visit(page, agent, "?1", cookie).headers.get("x-middleware-next"), "1", page);
  }
  assert.equal(visit("/games", agent, "?1").status, 307);
  assert.equal(visit("/games?console=1", "Macintosh Safari").headers.has("set-cookie"), false);
});

test("embedded pads bypass phone routing while their game guides still use it", () => {
  for (const slug of Object.keys(playable)) {
    assert.ok(unstable_doesMiddlewareMatch({ config, url: "/games/" + slug }));
    assert.equal(unstable_doesMiddlewareMatch({ config, url: "/games/controller/" + slug }), false);
  }
});

const origin = process.env.ARCADE_PAIRING_TEST_ORIGIN;
test("game previews show their pad under a phone identity without a pairing redirect", { skip: !origin }, async () => {
  for (const [slug, pad] of Object.entries({
    racing: "race-pad", boxing: "boxing-pad", football: "pk-phone", dodgeball: "db-stick",
  })) {
    const response = await fetch(new URL("/games/controller/" + slug, origin), {
      headers: { "user-agent": "iPhone Mobile Safari", "sec-ch-ua-mobile": "?1", "sec-fetch-dest": "iframe" },
      redirect: "manual",
    });
    assert.equal(response.status, 200, slug);
    const html = await response.text();
    assert.ok(html.includes("controller-demo") && html.includes(pad), slug);
    assert.ok(!html.includes("Scan QR code"), slug);
  }
});

test("unknown pages return the Arcade 404 with both recovery paths", { skip: !origin }, async () => {
  const response = await fetch(new URL("/missing-arcade-page", origin), { redirect: "manual" });
  assert.equal(response.status, 404);
  const html = await response.text();
  assert.ok(html.includes("Page not found"));
  assert.ok(html.includes('href="/games?console=1"'));
  assert.ok(html.includes('href="/join"'));
});
