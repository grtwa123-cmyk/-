/*
 * Whether each page fits, on a phone and on a desk.
 *
 * Most of what a page here says is painted on a canvas, where the browser
 * checks nothing: a label that runs off the edge, or lands on another one, or
 * is shrunk to seven pixels, is as valid as any other pixels. Every picture
 * was once drawn for one width and stretched to the rest, and the pages'
 * suites, which read the model and not the picture, passed throughout.
 *
 * So this puts a hook under fillText. Every string is recorded with the box it
 * really covered on the screen, after whatever the page did to the transform,
 * and three questions are asked of the frame: is each one inside its canvas,
 * is it big enough to read, and is it on top of another. A label that only
 * goes wrong at the end of a slider goes wrong there, so every control is
 * taken to both ends, every preset pressed and every option chosen: seven of
 * the pages this found fault with were faultless as they opened.
 *
 * Each page is opened twice, at 390 px and at 1280, and shown in all three
 * languages at each, since the same label is a third longer in one than in
 * another. The walk is done in one of the three, a different one from page to
 * page.
 */
import fs from "node:fs";
import path from "node:path";
import { browser, chk, url, finish, ROOT } from "./lib/harness.mjs";

/*
 * The two 3D pages carry their words in the document, and draw with WebGL.
 * They are measured here all the same, without three.js: what they show then
 * is a notice, and the page around it has to fit too.
 */
const ONLY = process.argv.slice(2);
const PAGES = fs.readdirSync(path.join(ROOT, "experiments"))
  .filter((f) => f.endsWith(".html")).map((f) => f.slice(0, -5))
  .filter((f) => !ONLY.length || ONLY.includes(f)).sort();
const LANGS = ["en", "ko", "zh"];
// SHIFT=1 and SHIFT=2 walk each page in the languages the plain run did not.
const SHIFT = Number(process.env.SHIFT || 0);

/** The smallest type a canvas may carry, in CSS pixels. */
const FLOOR = 10.9;

/** Runs before the page's own scripts. */
function hook() {
  const proto = CanvasRenderingContext2D.prototype, real = proto.fillText;
  let frame = [];
  window.__texts = [];
  proto.fillText = function (text, x, y, max) {
    const label = String(text);
    if (label.trim() && this.globalAlpha > 0.05 && this.canvas.isConnected) {
      const m = this.getTransform(), k = this.measureText(label), dpr = devicePixelRatio || 1;
      const s = max && k.width > max ? max / k.width : 1;
      const xs = [], ys = [];
      for (const a of [x - k.actualBoundingBoxLeft * s, x + k.actualBoundingBoxRight * s]) {
        for (const b of [y - k.actualBoundingBoxAscent, y + k.actualBoundingBoxDescent]) {
          xs.push((m.a * a + m.c * b + m.e) / dpr);
          ys.push((m.b * a + m.d * b + m.f) / dpr);
        }
      }
      frame.push({
        t: label, on: this.canvas, w: this.canvas.clientWidth, h: this.canvas.clientHeight,
        px: parseFloat((this.font.match(/([\d.]+)px/) || [0, 0])[1]) * Math.hypot(m.a, m.b) / dpr,
        x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys),
      });
    }
    return real.apply(this, arguments);
  };
  // The strings of one frame are the picture. A frame that painted no text at
  // all leaves the last picture standing, as the canvas itself does.
  const raf = window.requestAnimationFrame.bind(window);
  const roll = () => { if (frame.length) window.__texts = frame; frame = []; raf(roll); };
  raf(roll);

  window.__look = (floor) => {
    const bad = [], all = window.__texts, name = (a) => `"${a.t.slice(0, 28)}"`;
    for (const a of all) {
      const over = Math.max(-a.x0, -a.y0, a.x1 - a.w, a.y1 - a.h);
      if (over > 1.5) bad.push(`clipped ${name(a)} by ${over.toFixed(0)} px`);
      // A single character is a symbol: a charge, an exponent, an arrow.
      if (a.px < floor && a.t.length > 1) bad.push(`small ${name(a)} at ${a.px.toFixed(1)} px`);
    }
    for (let i = 0; i < all.length; i++) {
      for (let j = i + 1; j < all.length; j++) {
        const a = all[i], b = all[j];
        if (a.on !== b.on || a.t.length < 2 || b.t.length < 2) continue;
        const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
        const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
        if (w <= 1.5 || h <= 1.5) continue;
        const least = Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0));
        // The same words in the same place are an outline under a fill.
        if (a.t === b.t && w * h > least * 0.9) continue;
        if (w * h > least * 0.06) bad.push(`overlap ${name(a)} and ${name(b)}`);
      }
    }
    return { bad, n: all.length };
  };

  /** Every preset, both ends of every slider, every checkbox and option. */
  window.__walk = async (floor) => {
    const found = [];
    const settle = () => new Promise((ok) => raf(() => raf(() => setTimeout(ok, 30))));
    const look = (when) => { for (const b of window.__look(floor).bad) found.push(`${b} (${when})`); };
    const tell = (el) => { for (const type of ["input", "change"]) el.dispatchEvent(new Event(type, { bubbles: true })); };
    const usable = (el) => !el.disabled && el.offsetParent;
    let steps = 0;
    const act = async (when, fn) => { fn(); steps++; await settle(); look(when); };
    for (const b of document.querySelectorAll(".molecule-list button")) {
      if (usable(b)) await act(b.textContent.trim().slice(0, 18), () => b.click());
    }
    for (const c of document.querySelectorAll(".panel input[type=checkbox]")) {
      if (usable(c)) for (const _ of [0, 1]) await act(`#${c.id} ${c.checked ? "off" : "on"}`, () => c.click());
    }
    for (const r of document.querySelectorAll(".panel input[type=range]")) {
      if (!usable(r)) continue;
      const home = r.value;
      for (const v of [r.min, r.max, home]) await act(`#${r.id} at ${v}`, () => { r.value = v; tell(r); });
    }
    for (const s of document.querySelectorAll(".panel select")) {
      if (!usable(s)) continue;
      for (const o of [...s.options]) await act(`#${s.id} = ${o.value}`, () => { s.value = o.value; tell(s); });
    }
    return { found, steps };
  };

  /** Shapes, edges, and words that ought to be on one line. */
  window.__fit = () => {
    const bad = [];
    const page = document.documentElement;
    if (page.scrollWidth > innerWidth + 1) bad.push(`the page is ${page.scrollWidth} px wide in ${innerWidth}`);
    for (const c of document.querySelectorAll("canvas")) {
      const b = c.getBoundingClientRect();
      if (b.width < 2 || c.width < 2) continue;
      const stretch = (b.width / b.height) / (c.width / c.height);
      if (Math.abs(stretch - 1) > 0.01) bad.push(`#${c.id || "canvas"} is drawn at ${stretch.toFixed(3)} of its own shape`);
      const room = c.parentElement.getBoundingClientRect();
      if (b.right > room.right + 1 || b.left < room.left - 1) bad.push(`#${c.id || "canvas"} is wider than its place`);
    }
    for (const el of document.querySelectorAll("button, .hub-tab, .crumbs a, .method-tag, .method-verified, .version-tag, .panel label")) {
      if (!el.offsetParent || el.matches(".lang-btn")) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1);
      const words = el.textContent.trim().slice(0, 24);
      if (!rects.length) continue;
      const mids = rects.map((r) => r.top + r.height / 2);
      // A preset is a name, and a long one may take two lines. A command, a tab
      // or a badge that does has run out of room.
      const spread = Math.max(...mids) - Math.min(...mids);
      if (spread > (el.matches(".mol-btn") ? 30 : 9) && el.matches("button, .hub-tab, .method-tag, .method-verified, .version-tag") && !el.querySelector("small, br")) {
        bad.push(`"${words}" breaks over too many lines`);
      }
      const box = el.getBoundingClientRect();
      if (rects.some((r) => r.right > box.right + 1.5 || r.left < box.left - 1.5)) bad.push(`"${words}" runs out of its button`);
      if (box.right > innerWidth + 1) bad.push(`"${words}" runs off the page`);
    }
    return bad;
  };
}

const START = "#start-btn, #launch-btn, #excite-btn, #fire-btn, #drop-btn, #system-btn, #sweep-btn";
const texts = [], shapes = [], nameless = [], broke = [];
let painted = 0, moves = 0;

const visits = PAGES.flatMap((name, i) => [
  { name, lang: LANGS[(i + SHIFT) % 3], w: 390, h: 844 },
  { name, lang: LANGS[(i + SHIFT + 1) % 3], w: 1280, h: 900 },
]);

await Promise.all(Array.from({ length: 3 }, async () => {
  while (visits.length) {
    const { name, lang, w, h } = visits.shift();
    const at = `${name} ${w} ${lang}`;
    const phone = w < 600;
    const ctx = await browser.newContext({
      viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone,
    });
    await ctx.route("**://{cdn.jsdelivr.net,cdnjs.cloudflare.com}/**", (r) => r.abort());
    await ctx.addInitScript((l) => {
      try { localStorage.setItem("lang", l); localStorage.setItem("sfx-muted", "1"); } catch (e) { /* */ }
    }, lang);
    await ctx.addInitScript(hook);
    try {
      const page = await ctx.newPage();
      await page.goto(url(`experiments/${name}.html`));
      await page.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const look = async (when) => {
        const r = await page.evaluate((f) => window.__look(f), FLOOR);
        painted += r.n;
        for (const b of r.bad) texts.push(`${at}: ${b} (${when})`);
      };
      const fit = async (when) => {
        for (const b of await page.evaluate(() => window.__fit())) shapes.push(`${at}: ${b}${when}`);
      };
      await look("as it opens");
      await fit("");

      // What a screen reader is told the picture is, in the reader's language.
      for (const c of await page.$$eval("canvas", (cs) => cs.map((c) => ({
        role: c.getAttribute("role"), says: (c.getAttribute("aria-label") || "").trim(),
        key: c.dataset.i18nAria, want: window.i18n.t(c.dataset.i18nAria || ""),
        hidden: c.closest("[aria-hidden=true]") !== null })))) {
        if (c.hidden) continue;
        if (c.role !== "img" || c.says.length < 12 || c.says !== c.want) nameless.push(`${at}: "${c.says.slice(0, 40)}"`);
      }

      const start = page.locator(START).first();
      if (await start.count() && await start.isEnabled()) await start.click();
      await page.waitForTimeout(phone ? 1100 : 700);
      await look("running");
      const walk = await page.evaluate((f) => window.__walk(f), FLOOR);
      moves += walk.steps;
      for (const b of walk.found) texts.push(`${at}: ${b}`);

      for (const l of LANGS.filter((x) => x !== lang)) {
        await page.evaluate((x) => window.i18n.applyLang(x), l);
        await page.waitForFunction((x) => document.documentElement.lang === x, l, { timeout: 15000 });
        await page.waitForTimeout(150);
        await look(`in ${l}`);
        await fit(` in ${l}`);
      }

      // And again at another width on the same page. A canvas sized once, or
      // sized from itself, is right until the window changes.
      await page.setViewportSize(phone ? { width: 320, height: 700 } : { width: 1000, height: 800 });
      await page.waitForTimeout(300);
      await fit(` after a resize to ${phone ? 320 : 1000}`);
    } catch (e) {
      broke.push(`${at}: ${String(e.message || e).split("\n")[0]}`);
    }
    await ctx.close();
  }
}));

/** One line per fault, however many control positions showed it. */
const brief = (list) => {
  const once = [...new Map(list.map((l) => [l.replace(/ \([^)]*\)$/, "").replace(/ by \d+ px/, ""), l])).values()];
  return `${once.length}: ${once.slice(0, process.env.ALL ? 99 : 6).join(" | ")}`;
};
const of = (kind) => texts.filter((t) => t.includes(`: ${kind} `));

chk(`every page could be opened, started and walked — ${moves} settings tried`,
    broke.length === 0 && (ONLY.length > 0 || moves > 1000), broke.slice(0, 3).join(" | ") || `only ${moves}`);
chk(`no canvas text runs off its canvas — ${painted} strings seen at rest and running`,
    of("clipped").length === 0 && (ONLY.length > 0 || painted > 1200), brief(of("clipped")));
chk("no two canvas labels are printed on top of each other",
    of("overlap").length === 0, brief(of("overlap")));
chk(`and none is smaller than ${Math.ceil(FLOOR)} px`,
    of("small").length === 0, brief(of("small")));
chk("every canvas is shown in the shape it was drawn, and every page and button fits its column",
    shapes.length === 0, brief(shapes));
chk("and every canvas says what it shows, in the reader's own language",
    nameless.length === 0, nameless.slice(0, 5).join(" | "));

await finish("Layout");
