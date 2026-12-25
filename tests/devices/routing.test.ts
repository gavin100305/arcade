import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { proxy, config } from "../../proxy";

const base = "https://arcade.example";
const pages = ["/games", "/lobby?join=1", "/track", "/track/solo?kart=ghost", "/boxing?fighter=lucky",
  "/games/football", "/penalties", "/penalties/solo?bot=flare", "/dodgeball", "/dodgeball/solo?bot=ember", "/dodgeball/practice?bot=tank"];

function visit(url: string, userAgent: string, mobile?: string) {
  const headers = new Headers({ "user-agent": userAgent });
  if (mobile) headers.set("sec-ch-ua-mobile", mobile);
  assert.ok(unstable_doesMiddlewareMatch({ config, url }), url);
  return proxy(new NextRequest(new URL(url, base), { headers }));
}

test("phones get the phone landing and direct game links lead to joining", () => {
  for (const [agent, hint] of [
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)"],
    ["Mozilla/5.0 (Linux; Android 14) Chrome Mobile Safari"],
    ["Chromium", "?1"],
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
