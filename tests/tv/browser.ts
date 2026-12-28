// Run against a local dev server. Never create test rooms on the hosted site.
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { PNG } from "pngjs";
import jsQR from "jsqr";

const site = new URL(process.env.ARCADE_PAIRING_TEST_ORIGIN ?? "http://localhost:3000");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(site.hostname));
const button=(page:Page,name:string)=>page.getByRole("button",{name,exact:true});

async function smoke() {
  const browser = await chromium.launch({args:["--enable-unsafe-swiftshader"]});
  const errors:string[]=[];
  try {
    const screen = await browser.newPage({colorScheme:"dark"});
    const phone = await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
    for (const page of [screen,phone]) {
      page.setDefaultTimeout(25000);
      page.on("pageerror",error=>errors.push(error.message));
    }
    await screen.goto(site.origin+"/tv");
    await button(screen,"Open TV room").waitFor();
    await screen.keyboard.press("Enter");
    await screen.locator(".tv-code").waitFor();
    await screen.locator("[data-greeters][data-ready]").waitFor();
    let hash="";
    for (const [width,height] of [[960,540],[1280,720],[1920,1080],[3840,2160],[1440,700]]) {
      await screen.setViewportSize({width,height});
      const capture=await screen.locator(".tv-ticket img").screenshot({animations:"disabled"});
      const image=PNG.sync.read(capture);
      const qr=jsQR(new Uint8ClampedArray(image.data),image.width,image.height);
      assert.ok(qr,"Unreadable QR at "+width);
      hash=new URL(qr.data).hash;
      assert.ok(hash.startsWith("#room="));
      assert.ok(await screen.evaluate(()=>document.body.scrollHeight<=innerHeight && document.body.scrollWidth<=innerWidth));
    }
    await screen.setViewportSize({width:1280,height:720});
    await phone.goto(site.origin+"/join"+hash);
    await phone.locator("#player-name").fill("LuckyBandit");
    await button(phone,"Join room").click();
    await screen.getByText("LuckyBandit",{exact:true}).waitFor();
    await screen.reload();
    await screen.getByText("LuckyBandit",{exact:true}).waitFor();

    for (const [game,pad,scene] of [
      ["Boxing",".boxing-controller",".bout"],
      ["Penalty Shootout",".pk-phone",".pk-match"],
      ["Dodgeball",".db-pad",".db-play"],
      ["Car Racing",".race-pad",".couch-race"],
    ]) {
      await button(phone,game).click();
      await button(phone,"Ready up").click();
      await button(phone,"Start on TV").click();
      await phone.locator(pad).waitFor();
      await screen.locator(scene+" canvas").first().waitFor();
      await screen.locator(".tv-links").waitFor({state:"detached"});
      await button(phone,"TV menu").click();
      await button(phone,"End match").click();
      await screen.locator(".tv-roster").waitFor();
    }

    await screen.keyboard.press("Escape");
    await button(screen,"Keep playing").waitFor();
    await screen.keyboard.press("ArrowRight");
    await screen.keyboard.press("Enter");
    await button(screen,"Open TV room").waitFor();
    const basic = await browser.newPage();
    await basic.addInitScript({content:"HTMLCanvasElement.prototype.getContext = function () { return null; }"});
    await basic.goto(site.origin+"/tv");
    await basic.getByText("Check again").waitFor();
    assert.equal(await button(basic,"Open TV room").count(),0);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
}

void smoke();
