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
 * the pages this found fault with were faultless as they opened. And a page
 * that fills up as it runs says its last words late, so each is then started
 * and wound forward: the frames are run one after another on a clock of our
 * own, which is a minute of the page's time in a second or two of ours.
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
  /*
   * What is written on each canvas at the moment. The list starts again with
   * the first string of a new frame, and whenever the canvas is wiped: by
   * being given a size, or by a fill or a clear that covers the whole of it.
   */
  const written = new Map();
  let frame = 0;
  const context = CanvasRenderingContext2D.prototype;
  for (const how of ["fillRect", "clearRect"]) {
    const real = context[how];
    context[how] = function (x, y, w, h) {
      const c = this.canvas;
      if (written.has(c) && w * devicePixelRatio * 1.2 >= c.width) {
        const m = this.getTransform();
        const covers = m.a * x + m.e <= 1 && m.d * y + m.f <= 1
          && m.a * (x + w) + m.e >= c.width - 1 && m.d * (y + h) + m.f >= c.height - 1;
        // A colour with any alpha in it reads back as "rgba(…)".
        if (covers && (how === "clearRect" || String(this.fillStyle)[0] === "#")) written.delete(c);
      }
      return real.apply(this, arguments);
    };
  }
  for (const side of ["width", "height"]) {
    const own = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, side);
    Object.defineProperty(HTMLCanvasElement.prototype, side, {
      ...own, set(v) { written.delete(this); own.set.call(this, v); },
    });
  }
  const real = context.fillText;
  context.fillText = function (text, x, y, max) {
    const label = String(text), c = this.canvas;
    if (label.trim() && this.globalAlpha > 0.05 && c.isConnected) {
      let on = written.get(c);
      if (!on || on.frame !== frame) written.set(c, on = { frame, list: [] });
      const m = this.getTransform(), k = this.measureText(label);
      // From the canvas's own pixels to the ones it is shown at.
      const across = c.clientWidth / c.width, down = c.clientHeight / c.height;
      const s = max && k.width > max ? max / k.width : 1;
      const l = x - k.actualBoundingBoxLeft * s, r = x + k.actualBoundingBoxRight * s;
      const t = y - k.actualBoundingBoxAscent, b = y + k.actualBoundingBoxDescent;
      const q = [[l, t], [r, t], [r, b], [l, b]]
        .map(([u, v]) => [(m.a * u + m.c * v + m.e) * across, (m.b * u + m.d * v + m.f) * down]);
      const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
      on.list.push({
        t: label, q, w: c.clientWidth, h: c.clientHeight,
        px: parseFloat((this.font.match(/([\d.]+)px/) || [0, 0])[1]) * Math.hypot(m.a, m.b) * across,
        x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys),
      });
    }
    return real.apply(this, arguments);
  };

  // The page asks this for its frames, so that they can be run by hand as well
  // as by the display.
  const raf = window.requestAnimationFrame.bind(window);
  const waiting = new Map();
  let ids = 0, ahead = 0;
  window.requestAnimationFrame = (fn) => { waiting.set(++ids, fn); return ids; };
  window.cancelAnimationFrame = (id) => { waiting.delete(id); };
  const beat = (ts) => {
    frame++;
    // As the browser does it: one callback's exception is its own.
    for (const [id, fn] of [...waiting]) if (waiting.delete(id)) try { fn(ts + ahead); } catch (e) { reportError(e); }
  };
  raf(function show(ts) { beat(ts); raf(show); });
  /** Run up to n frames, a thirtieth of a second apart, letting the tab breathe. */
  const wind = async (n) => {
    const from = performance.now();
    let k = 0;
    for (; k < n && performance.now() - from < 2500; k++) {
      ahead += 33;
      beat(performance.now());
      if (k % 60 === 59) await new Promise((ok) => setTimeout(ok));
    }
    return k;
  };

  const area = (p) => Math.abs(p.reduce((sum, [x, y], i) => {
    const [u, v] = p[(i + 1) % p.length];
    return sum + x * v - u * y;
  }, 0)) / 2;
  /** What two labels' boxes share: one cut down by each side of the other, so
      that the slanted ones are compared as they stand and not by their shadows. */
  const shared = (p, q) => {
    let left = p;
    for (let i = 0; i < 4 && left.length; i++) {
      const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4];
      const inside = ([x, y]) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
      left = left.flatMap((c, j) => {
        const d = left[(j + 1) % left.length], u = inside(c), v = inside(d), k = u / (u - v);
        return [...(u >= 0 ? [c] : []), ...(u * v < 0 ? [[c[0] + k * (d[0] - c[0]), c[1] + k * (d[1] - c[1])]] : [])];
      });
    }
    return left.length ? area(left) : 0;
  };

  window.__look = (floor) => {
    const bad = [], name = (a) => `"${a.t.slice(0, 28)}"`;
    let n = 0;
    for (const [canvas, { list }] of written) {
      if (!canvas.isConnected) continue;
      n += list.length;
      for (const a of list) {
        const over = Math.max(-a.x0, -a.y0, a.x1 - a.w, a.y1 - a.h);
        if (over > 1.5) bad.push(`clipped ${name(a)} by ${over.toFixed(0)} px`);
        // A single character is a symbol: a charge, an exponent, an arrow.
        if (a.px < floor && a.t.length > 1) bad.push(`small ${name(a)} at ${a.px.toFixed(1)} px`);
      }
      list.forEach((a, i) => {
        for (const b of list.slice(i + 1)) {
          if (a.t.length < 2 || b.t.length < 2) continue;
          if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) <= 1.5) continue;
          if (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) <= 1.5) continue;
          const both = shared(a.q, b.q), least = Math.min(area(a.q), area(b.q));
          // The same words in the same place are an outline under a fill.
          if (a.t === b.t && both > least * 0.9) continue;
          if (both > least * 0.06) bad.push(`overlap ${name(a)} and ${name(b)}`);
        }
      });
    }
    return { bad, n };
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

  /** Everything the panel offers to do, done, and then left to run. */
  window.__run = async (floor) => {
    const found = [];
    const look = (when) => { for (const b of window.__look(floor).bad) found.push(`${b} (${when})`); };
    const reset = document.querySelector("#reset-btn");
    if (reset) reset.click();
    for (const b of document.querySelectorAll(".panel .buttons button")) {
      if (/reset|clear|pause|csv/.test(b.id) || b.disabled || !b.offsetParent) continue;
      b.click();
      await wind(40);
      look(`after #${b.id}`);
    }
    const frames = await wind(1800);
    look(`${frames} frames on`);
    return { found, frames };
  };

  /** Shapes, edges, and words that ought to be on one line. */
  window.__fit = () => {
    const bad = [];
    // Not innerWidth, which on a phone grows to whatever overflowed.
    const page = document.documentElement, wide = page.clientWidth;
    if (page.scrollWidth > wide + 1) bad.push(`the page is ${page.scrollWidth} px wide in ${wide}`);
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
      if (box.right > wide + 1) bad.push(`"${words}" runs off the page`);
    }
    // And in the panel nothing stands against what is above it.
    for (const panel of document.querySelectorAll(".panel")) {
      const rows = [...panel.children].filter((e) => e.offsetParent && e.offsetHeight > 1);
      rows.slice(1).forEach((e, i) => {
        const gap = e.getBoundingClientRect().top - rows[i].getBoundingClientRect().bottom;
        if (gap > -1 && gap < 4) bad.push(`"${e.textContent.trim().slice(0, 24)}" touches what is above it`);
      });
    }
    return bad;
  };
}

/*
 * States a page reaches only by luck, brought about. The decay run ends with
 * its last nucleus, so how far the time axis has to stretch is chance, and it
 * is a long run whose marks crowd: one visit in six would have shown it.
 */
const LUCK = { decay: () => { Math.random = () => 1 - 1e-12; } };

const START = "#start-btn, #launch-btn, #excite-btn, #fire-btn, #drop-btn, #system-btn, #sweep-btn";
const texts = [], shapes = [], nameless = [], broke = [], wound = [];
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
      page.on("pageerror", (e) => broke.push(`${at}: ${e.message.slice(0, 120)}`));
      await page.goto(url(`experiments/${name}.html`));
      await page.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 15000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(250);
      const look = async (when) => {
        const r = await page.evaluate((f) => window.__look(f), FLOOR);
        painted += r.n;
        for (const b of r.bad) texts.push(`${at}: ${b} (${when})`);
      };
      // Asked until it is right or a while has gone by: a page is told of a new
      // width when the browser gets round to it, which on a busy machine is late.
      const fit = async (when) => {
        let bad = [];
        for (let i = 0; i < 12; i++) {
          bad = await page.evaluate(() => window.__fit());
          if (!bad.length) return;
          await page.waitForTimeout(150);
        }
        for (const b of bad) shapes.push(`${at}: ${b}${when}`);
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
      if (LUCK[name]) await page.evaluate(LUCK[name]);
      const run = await page.evaluate((f) => window.__run(f), FLOOR);
      wound.push([name, run.frames]);
      for (const b of [...walk.found, ...run.found]) texts.push(`${at}: ${b}`);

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
      await page.waitForTimeout(200);
      await fit(` after a resize to ${phone ? 320 : 1000}`);
      await page.waitForTimeout(100);
      await look(`after a resize to ${phone ? 320 : 1000}`);
    } catch (e) {
      broke.push(`${at}: ${String(e.message || e).split("\n")[0]}`);
    }
    await ctx.close();
  }
}));

// ── The pages that are only words ────────────────────────────────────────
/*
 * The landing page's table, the three hubs and the two pages nobody means to
 * visit. Nothing is painted on them, but the names they list are the longest
 * strings on the site, in cards two to a row on a phone.
 */
if (!ONLY.length) {
  const queue = ["index.html", "physics.html", "chemistry.html", "biology.html", "404.html", "offline.html"];
  await Promise.all(Array.from({ length: 3 }, async () => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 700 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => { try { localStorage.setItem("ui-mode", "table"); } catch (e) { /* */ } });
    await ctx.addInitScript(hook);
    const page = await ctx.newPage();
    while (queue.length) {
      const file = queue.shift();
      await page.goto(url(file));
      for (const lang of LANGS) {
        await page.evaluate((x) => window.i18n.applyLang(x), lang);
        await page.waitForFunction((x) => document.documentElement.lang === x, lang, { timeout: 15000 });
        for (const width of [320, 390, 760, 1280]) {
          await page.setViewportSize({ width, height: 800 });
          await page.waitForTimeout(60);
          for (const b of await page.evaluate(() => window.__fit())) shapes.push(`${file} ${width} ${lang}: ${b}`);
        }
      }
    }
    await ctx.close();
  }));
}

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
chk("every canvas keeps its shape, and every page, panel and button has room for what is in it",
    shapes.length === 0, brief(shapes));
chk("and every canvas says what it shows, in the reader's own language",
    nameless.length === 0, nameless.slice(0, 5).join(" | "));

if (process.env.ALL) console.log("wound", wound.filter((w) => w[1] < 1800).map((w) => w.join(" ")).join(", "));
await finish("Layout");
