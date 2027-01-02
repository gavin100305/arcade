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
      // Reproduce the two visibility entries delivered together during a fast
      // scroll to the footer, including the initial lazy-load observation.
      if (phone) await page.addInitScript(() => {
        window.IntersectionObserver = class extends IntersectionObserver {
          constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
            super((entries, observer) => {
              const last = entries[entries.length - 1];
              if (last.isIntersecting && last.target.matches(".footer-park canvas")) {
                const exit: IntersectionObserverEntry = {
                  target: last.target, time: last.time - 1, isIntersecting: false,
                  intersectionRatio: 0, intersectionRect: new DOMRect(),
                  boundingClientRect: last.boundingClientRect, rootBounds: last.rootBounds,
                };
                callback([exit, last], observer);
              } else callback(entries, observer);
            }, options);
          }
        };
      });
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
        phone ? ["/join", "#how", "#games", "#players"] : ["/games", "#how", "/tv", "/profile"]);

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

      for (const width of phone ? [320, 360, 390, 490, 491, 568, 650] : [651, 768, 800, 801, 900, 901, 1130, 1131, 1366, 1920]) {
        await page.setViewportSize({ width, height: 844 });
        await nav.scrollIntoViewIfNeeded();
        await landed(1);
        assert.ok(await park.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth;
        }), "Park clipped at " + width);
        assert.ok(await footer.evaluate(el => {
          const stage = el.querySelector("canvas")!.getBoundingClientRect();
          const controls = el.querySelectorAll("nav a");
          return Array.from(controls).every(control => {
            const r = control.getBoundingClientRect();
            // Keep every target above the back straight and clear of both rides.
            return r.bottom < stage.bottom - .23 * stage.width &&
              (r.bottom <= stage.top + .075 * stage.width ||
                (r.left >= stage.left + .25 * stage.width && r.right <= stage.right - .23 * stage.width));
          });
        }), "A footer link enters the track or ride area at " + width);
        if (phone) assert.ok(await footer.evaluate(el => {
          const park = el.querySelector(".footer-park")!.getBoundingClientRect();
          const canvas = el.querySelector(".footer-park canvas")!.getBoundingClientRect();
          const letters = el.querySelectorAll(".footer-letter, .footer-stop");
          return Math.abs(canvas.top - park.top) <= 1 && canvas.bottom >= park.bottom &&
            Array.from(letters).every(letter => {
              const r = letter.getBoundingClientRect();
              return r.left >= canvas.left + .25 * canvas.width && r.right <= canvas.right - .23 * canvas.width;
            });
        }), "Mobile wordmark leaves the ride-free area at " + width);
        assert.ok(await footer.evaluate(el => {
          const park = el.querySelector(".footer-park")!.getBoundingClientRect();
          const base = el.querySelector(".footer-base")!.getBoundingClientRect();
          const credits = el.querySelector(".footer-credits")!.getBoundingClientRect();
          const tools = el.querySelector(".footer-tools")!.getBoundingClientRect();
          return Math.abs(park.bottom - base.top) < 1 && credits.left >= 0 && credits.right < tools.left &&
            tools.right <= innerWidth && Math.abs(base.bottom - el.getBoundingClientRect().bottom) < 1;
        }), "Footer base detached or crowded at " + width);
        assert.ok(await logo.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth;
        }), "Wordmark clipped at " + width);
        assert.ok(await footer.evaluate(el => Array.from(el.querySelectorAll("nav a, .footer-tools a, .footer-tools button")).every(control => {
          const rect = control.getBoundingClientRect();
          return rect.left >= 0 && rect.right <= innerWidth && rect.height >= 44 && rect.width >= 44;
        })), "Dock target clipped or too small at " + width);
      }
      await footer.getByRole("button", { name: "Install Arcade" }).click();
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await footer.getByRole("link", { name: "Back to top" }).click();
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
