// Run pnpm exec tsx tests/landing/footer.ts against a local Arcade server.
import assert from "node:assert/strict";
import { chromium, devices } from "playwright";

const site = new URL(process.env.ARCADE_TEST_ORIGIN ?? "http://localhost:3000");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(site.hostname));

async function smoke() {
  const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
  const errors: string[] = [];
  try {
    for (const phone of [false, true]) {
      const page = await browser.newPage({
        ...(phone ? devices["iPhone 13"] : {}),
        colorScheme: phone ? "light" : "dark",
        reducedMotion: "no-preference",
      });
      page.on("pageerror", error => errors.push(error.message));
      page.setDefaultTimeout(15000);
      await page.goto(site.href);
      const footer = page.getByRole("contentinfo");
      const nav = footer.getByRole("navigation");
      const logo = footer.getByRole("button", { name: "Move the Arcade mascot" });
      const letters = logo.locator(".footer-letter");
      const guide = logo.locator(".footer-guide");
      await footer.scrollIntoViewIfNeeded();
      await guide.waitFor({ state: "visible" });
      const landed = (index: number) => page.waitForFunction(i => {
        const bot = document.querySelector(".footer-guide")!;
        const glyph = document.querySelectorAll(".footer-letter")[i].getBoundingClientRect();
        const rect = bot.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        return !bot.getAnimations().length && x > glyph.left && x < glyph.right
          && Math.abs(rect.bottom - glyph.top) < glyph.height * .21;
      }, index);
      await landed(2);

      const park = footer.locator(".footer-park canvas[data-ready]");
      await park.waitFor();
      // Sample just the track so that an animated mascot cannot mask a frozen ride.
      const trackFrame = async () => {
        const { x, y, width, height } = (await park.boundingBox())!;
        return page.screenshot({ clip: { x, y: y + height * .67, width, height: height * .28 } });
      };
      const first = await trackFrame();
      await page.waitForTimeout(350);
      assert.ok(!first.equals(await trackFrame()), "The karts did not move");
      assert.deepEqual(await nav.locator("a").evaluateAll(links => links.map(link => link.getAttribute("href"))),
        phone ? ["/join", "#how", "#games", "#players", "#home"] : ["/games", "#how", "/tv", "/profile", "#home"]);

      if (phone) {
        await letters.nth(5).tap();
      } else {
        // Rapid pointer changes should land on the last requested letter.
        for (const i of [0, 3, 5]) await letters.nth(i).hover();
      }
      await landed(5);
      await logo.focus();
      await page.keyboard.press("Enter");
      await logo.locator("[data-flying]").waitFor();
      await landed(0);

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => getComputedStyle(document.documentElement).scrollBehavior === "auto");
      await page.keyboard.press("Space");
      await landed(1);
      assert.equal(await logo.evaluate(el => el.getAnimations({ subtree: true }).length), 0);

      const stopped = await trackFrame();
      await page.waitForTimeout(350);
      assert.ok(stopped.equals(await trackFrame()), "The track moved under reduced motion");

      for (const width of phone ? [320, 390, 568] : [681, 768, 1366, 1920]) {
        await page.setViewportSize({ width, height: 844 });
        await nav.scrollIntoViewIfNeeded();
        await landed(1);
        assert.ok(await park.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth;
        }), "Park clipped at " + width);
        assert.ok(await logo.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth;
        }), "Wordmark clipped at " + width);
        assert.ok(await nav.evaluate(el => Array.from(el.querySelectorAll("a, button")).every(control => {
          const rect = control.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth && rect.height >= 44 && rect.width >= 44;
        })), "Dock target clipped or too small at " + width);
      }
      await nav.getByRole("button", { name: "Install Arcade" }).click();
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await nav.getByRole("link", { name: "Back to top" }).click();
      await page.waitForFunction(() => scrollY === 0);
      await page.close();
    }
    assert.deepEqual(errors, []);
    console.log("Desktop and phone footer checks passed");
  } finally {
    await browser.close();
  }
}
void smoke();
