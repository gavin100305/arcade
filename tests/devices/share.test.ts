import assert from "node:assert/strict";
import { test } from "node:test";

const origin = process.env.ARCADE_PAIRING_TEST_ORIGIN;

test("shared pages have a light large card and the lobby keeps its invitation", { skip: !origin }, async () => {
  for (const path of ["/", "/games", "/games/boxing", "/lobby"]) {
    const response = await fetch(new URL(path, origin), { headers: { "user-agent": "Twitterbot/1.0" } });
    const head = (await response.text()).split("</head>")[0];
    const expected = path === "/lobby" ? "/arcade-invite.png" : "/arcade-game-night-light.jpg";
    for (const key of ["og:image", "twitter:image"]) {
      const tag = head.split("<meta ").find(tag => tag.split(">")[0].includes('="' + key + '"'));
      const url = tag?.match(/content="([^"]+)"/)?.[1];
      assert.ok(url, path + " " + key);
      assert.equal(new URL(url).pathname, expected, path);
    }
    assert.ok(head.includes("summary_large_image"));
  }
});
