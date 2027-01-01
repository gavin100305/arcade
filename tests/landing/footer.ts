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
      const canvas = footer.locator("canvas");
      await footer.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => {
        const el = document.querySelector("footer canvas") as HTMLCanvasElement;
        return el.width > 300 && el.getContext("2d")!.getImageData(1, el.height - 1, 1, 1).data[3] > 0;
      });
      assert.deepEqual(await nav.locator("a").evaluateAll(links => links.map(link => link.getAttribute("href"))),
        phone ? ["/join", "#how", "#games", "#players", "#home"] : ["/games", "#how", "/tv", "/profile", "#home"]);

      // Compare only the crowd so the neighbouring 3D scene cannot skew the result.
      const sample = () => canvas.evaluate(el => {
        const c = el as HTMLCanvasElement;
        return c.getContext("2d")!.getImageData(0, Math.floor(c.height * .61), c.width, 1).data.join();
      });
      const before = await sample();
      await page.waitForTimeout(270);
      assert.ok((await sample()) !== before, "Crowd did not animate");
      const cheer = () => footer.evaluate(el => {
        el.dispatchEvent(new PointerEvent("pointerdown", { clientX: innerWidth / 2 }));
        return el.querySelector(".footer-title")!.getAnimations({ subtree: true }).length;
      });
      assert.equal(await cheer(), 6);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.waitForFunction(() => !document.querySelector(".footer-title")!.getAnimations({ subtree: true }).length);
      await page.waitForFunction(() => getComputedStyle(document.documentElement).scrollBehavior === "auto");
      assert.equal(await cheer(), 0);
      const still = await sample();
      await page.waitForTimeout(350);
      assert.equal((await sample()) === still, true, "Crowd moved under reduced motion");

      for (const width of phone ? [320, 390, 568] : [681, 768, 1366, 1920]) {
        await page.setViewportSize({ width, height: 844 });
        await nav.scrollIntoViewIfNeeded();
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
