/*
 * A finger on the picture, on a phone.
 *
 * The picture is as wide as the phone, up to 700 px of its 844 and, being
 * sticky, stays there. Seventeen pages told the browser that no touch on it was
 * for scrolling, and thirteen of those had nothing in the picture to drag: the
 * finger did nothing at all. So every page is swiped, with real touches, and the
 * page has to go along. Where something in the picture can be held, holding it
 * has to go on working.
 */
import fs from "node:fs";
import path from "node:path";
import { browser, chk, url, finish, serveCdn, ROOT } from "./lib/harness.mjs";

/*
 * Pages where a swipe in any direction does something to the picture, wherever
 * it starts. Each has to show that it does, or it is not an exception.
 */
const HELD = {
  orbit: (p) => p.evaluate(() => window.__orbit.planets().length),
  solar: (p) => p.evaluate(() => { const s = window.__solar.state(); return s.planets.length + s.holes.length; }),
  crystal: picture, dna: picture, molecule: picture,
};
const SCENES = ["blackhole", "solarsystem"];       // the scene, not a page with a picture in it

// What is seen of it, not the buffer: WebGL has thrown that away by the time it is asked for.
async function picture(p) {
  return (await p.locator(".stage-3d").screenshot()).toString("base64");
}

async function open(name) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", locale: "en-US" });
  await serveCdn(ctx);
  const page = await ctx.newPage();
  await page.goto(url(`experiments/${name}.html`), { waitUntil: "load" });
  await page.waitForFunction(() => window.__urlState);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
  return {
    page, close: () => ctx.close(),
    box: () => page.evaluate(() => {
      const e = document.querySelector(".stage canvas, .stage-3d canvas");
      const b = e.getBoundingClientRect();
      if (b.bottom > innerHeight || b.top < 0) scrollBy(0, b.top - 20);
      const q = e.getBoundingClientRect();
      return { x: q.x, y: q.y, w: q.width, h: q.height };
    }),
    /** One finger from a to b; how far the page went with it. */
    async swipe(a, b) {
      const from = await page.evaluate(() => scrollY);
      await touch("touchStart", ...a);
      for (let i = 1; i <= 10; i++) await touch("touchMove", a[0] + ((b[0] - a[0]) * i) / 10, a[1] + ((b[1] - a[1]) * i) / 10);
      await touch("touchEnd");
      // A page let go of in motion runs on for a while: wait until it lies still.
      await page.evaluate(() => new Promise((done) => {
        let last = scrollY, same = 0;
        const look = () => {
          same = scrollY === last ? same + 1 : 0;
          last = scrollY;
          if (same > 12) done(); else requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      }));
      return (await page.evaluate(() => scrollY)) - from;
    },
    async tap(x, y) { await touch("touchStart", x, y); await touch("touchEnd"); },
  };
}

// ── Every page goes along with a finger on its picture ───────────────
{
  const all = fs.readdirSync(path.join(ROOT, "experiments")).filter((f) => f.endsWith(".html"))
    .map((f) => f.slice(0, -5)).filter((n) => !SCENES.includes(n));
  const stuck = [], idle = [];
  let swiped = 0;
  const queue = all.slice();
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) {
      const name = queue.shift();
      const t = await open(name);
      const b = await t.box();
      const at = [b.x + b.w * 0.3, Math.min(b.y + b.h * 0.45, 700)];
      const to = [at[0], at[1] - 200];
      if (HELD[name]) {
        const before = await HELD[name](t.page);
        const still = await HELD[name](t.page);
        await t.swipe(at, to);
        const after = await HELD[name](t.page);
        if (before !== still || after === before) idle.push(name);
      } else {
        const went = await t.swipe(at, to);
        swiped++;
        if (went < 100) stuck.push(`${name} ${Math.round(went)}`);
      }
      await t.close();
    }
  }));
  chk(`a finger drawn up the picture scrolls the page — ${swiped} pages`, swiped > 30 && stuck.length === 0, stuck.join(", "));
  chk("and where it does not, it moves what is in the picture", idle.length === 0, idle.join(", "));
}

// ── What can be held can still be held ───────────────────────────────
{
  const t = await open("gas");
  const b = await t.box();
  const volume = () => t.page.$eval("#volume", (e) => +e.value);
  // Look for the piston as a finger would: by pulling on the picture.
  const was = await volume();
  let moved = 0, went = 0;
  for (let f = 0.95; f > 0.3 && !moved; f -= 0.08) {
    const y = b.y + b.h * 0.25;
    went = await t.swipe([b.x + b.w * f, y], [b.x + b.w * f - 60, y - 60]);
    moved = was - (await volume());
    if (!moved) await t.page.evaluate(() => scrollTo(0, 0)), Object.assign(b, await t.box());
  }
  chk("the piston of the gas goes with a finger, even a slanting one, and the page stays", moved > 5 && went === 0, `volume down ${moved}, page ${went}`);
  await t.close();
}
{
  const t = await open("atom");
  const b = await t.box();
  const count = () => t.page.evaluate(() => { const s = window.__atom.state(); return s.p + s.n + s.e; });
  const c = await t.page.evaluate(() => window.__atom.state().centre);
  const was = await count();
  const went = await t.swipe([b.x + b.w * 0.5, b.y + b.h - 70], [b.x + c.x, b.y + c.y]);
  chk("a particle is carried out of its bucket, straight up", (await count()) === was + 1 && went === 0, `${was} to ${await count()}, page ${went}`);
  await t.close();
}
{
  const t = await open("refraction");
  let b = await t.box();
  const angle = () => t.page.$eval("#angle", (e) => +e.value);
  const spot = (deg, r = 110) => [b.x + b.w / 2 - r * Math.sin((deg * Math.PI) / 180), b.y + b.h / 2 - r * Math.cos((deg * Math.PI) / 180)];
  const was = await angle();
  const went = await t.swipe(spot(was), spot(75));
  const turned = await angle();
  chk("the ray turns with the finger that took hold of it", Math.abs(turned - 75) <= 1 && went === 0, `${was} to ${turned}, page ${went}`);
  await t.swipe([b.x + b.w * 0.75, b.y + b.h * 0.8], [b.x + b.w * 0.75, b.y + b.h * 0.8 - 200]);
  chk("and is left alone by one that was scrolling", (await angle()) === turned, String(await angle()));
  b = await t.box();
  await t.tap(...spot(20));
  chk("a tap points it where it was made", Math.abs((await angle()) - 20) <= 1, String(await angle()));
  await t.close();
}
{
  const t = await open("titration");
  const b = await t.box();
  const vb = () => t.page.$eval("#out-vb", (e) => parseFloat(e.textContent));
  const y = b.y + b.h * 0.8;
  await t.swipe([b.x + b.w * 0.3, y], [b.x + b.w * 0.3, y - 200]);
  const scrolled = await vb();
  const c = await t.box();
  const went = await t.swipe([c.x + c.w * 0.3, c.y + c.h * 0.8], [c.x + c.w * 0.7, c.y + c.h * 0.8]);
  await t.page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const slid = await vb();
  chk("the titration curve is read by sliding along it, and not by scrolling past it", scrolled === 0 && slid > 20 && went === 0, `${scrolled} then ${slid} mL, page ${went}`);
  await t.close();
}

await finish("touch");
