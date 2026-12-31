/*
 * From one experiment to the next, and what has been done so far.
 *
 * That the links are the right ones and lead everywhere is held in smoke.mjs,
 * without a browser. This is about what a reader sees of them: that each is
 * drawn in its own subject's colour, that a question done is remembered and said
 * the same way wherever experiments are listed, that the last question leads on
 * to the links, and that all of it can be forgotten and had back.
 */
import path from "node:path";
import { ROOT, browser, url, serveCdn, chk, lang, finish } from "./lib/harness.mjs";

const { EXPERIMENTS, PLATE } = await import(path.join(ROOT, "assets/index/experiments.js"));
const ASKS = EXPERIMENTS.reduce((n, e) => n + e.tasks, 0);

/** A reader, with the record they come with, and the errors their pages throw. */
async function reader({ record, lang: code = "en", shut = false, ...rest } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...rest });
  await serveCdn(ctx);
  await ctx.addInitScript(([l, r, s]) => {
    if (location.protocol === "about:") return;           // a tab before its page, which has no storage
    if (s) { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("shut", "SecurityError"); } }); return; }
    if (localStorage.getItem("lang")) return;             // the first page only: after that it is the reader's own
    for (const [k, v] of Object.entries({ lang: l, "sfx-muted": "1", "ui-mode": "table", ...(r && { tried: r }) })) localStorage.setItem(k, v);
  }, [code, record, shut]);
  const errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  return { ctx, errors, page: await ctx.newPage() };
}
const go = async (p, rel) => { await p.goto(url(rel), { waitUntil: "load" }); await p.waitForFunction(() => window.i18n.t("triedMark")); };
const quiz = async (p, name) => { await go(p, `experiments/${name}.html`); await p.waitForSelector(".try[data-ready]"); };
const cards = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll(".card")].map((c) =>
  [c.getAttribute("href").replace(/^.*\/|\.html$/g, ""), (c.querySelector(".card-tried") || {}).textContent || ""])));
const said = (all) => Object.entries(all).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(", ");

/* ── The links as they look ───────────────────────────────────────────── */
{
  const { ctx, page: p, errors } = await reader();
  const plain = [];
  let seen = 0;
  // One of each subject, and the two whose text is a column beside the scene.
  for (const name of ["redox", "epidemic", "photoelectric", "blackhole", "solarsystem"]) {
    await go(p, `experiments/${name}.html`);
    const found = await p.evaluate(() => [...document.querySelectorAll(".onward .card")].map((c) => {
      const plate = c.querySelector(".plate"), at = plate && plate.getContext("2d").getImageData(0, 0, plate.width, plate.height).data;
      let ink = 0;
      for (let i = 3; at && i < at.length; i += 4) if (at[i] > 200) ink += 1;
      const box = plate && plate.getBoundingClientRect(), under = getComputedStyle(c, "::before");
      return { to: c.getAttribute("href"), ink, subject: c.dataset.subject, ground: under.backgroundColor,
               over: box && Math.round(box.width) === parseInt(under.width, 10) && Math.round(box.height) === parseInt(under.height, 10) };
    }));
    seen += found.length;
    for (const c of found) {
      const [cat] = Object.keys(PLATE).filter((k) => k.toLowerCase() === c.subject);
      const want = PLATE[cat].match(/\w\w/g).map((h) => parseInt(h, 16)).join(", ");
      if (c.ink < 60 || !c.over || c.ground !== `rgb(${want})`) plain.push(`${name} → ${JSON.stringify(c)}`);
    }
  }
  chk(`every link has its experiment's drawing on its own subject's colour — ${seen} links`, seen >= 10 && plain.length === 0, plain.slice(0, 3).join("; "));
  chk("and none of it throws", errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}
{
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1100, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(url("experiments/redox.html"));
  const seen = await p.locator(".onward .card").evaluateAll((all) => all.map((c) => c.innerText.split("\n").filter(Boolean)));
  chk("with scripts off they are there to read and to follow", seen.length === 3 && seen.every((t) => t.length === 3 && t[1].length > 40)
    && seen[0][0] === "Electrolysis of Water", JSON.stringify(seen).slice(0, 160));
  await ctx.close();
}

/* ── A question done is remembered ────────────────────────────────────── */
{
  const { ctx, page: p, errors } = await reader();
  const numbers = () => p.evaluate(() => [...document.querySelectorAll(".try-nav button")].map((b) =>
    ("done" in b.dataset ? "done" : "") + (b.hasAttribute("aria-current") ? " open" : "")).join("|"));
  const tick = () => p.evaluate(() => getComputedStyle(document.querySelector(".try-nav button"), "::after").content);

  await go(p, "physics.html");
  chk("nobody is told of a record they do not have", said(await cards(p)) === "" && await p.locator(".card-meta").count() === 0, said(await cards(p)));
  await quiz(p, "lens");
  chk("the first visit opens at the first question", (await numbers()) === " open|", await numbers());
  await p.locator(".try-pick").first().click();
  for (let k = 0; k < 2; k++) {
    await p.locator(".try-runs .property").nth(k).locator("button").click();
    await p.waitForFunction((i) => window.__try.done[0].got[i] !== undefined, k, { timeout: 20000 });
  }
  chk("a question worked through is marked as done, and not by colour alone", (await numbers()) === "done open|" && /✓/.test(await tick())
    && /done/i.test(await p.locator(".try-nav button").first().getAttribute("aria-label")), `${await numbers()} ${await tick()}`);
  chk("and kept under the name of its words", (await p.evaluate(() => localStorage.getItem("tried"))) === '{"lens":["tryLensClose"]}',
    String(await p.evaluate(() => localStorage.getItem("tried"))));
  chk("the button that comes with it goes to the next", (await p.locator(".try-foot button").first().innerText()) === "Next question", await p.innerText(".try-foot"));

  await p.reload({ waitUntil: "load" });
  await p.waitForSelector(".try[data-ready]");
  chk("the next visit opens at the one still to do", (await numbers()) === "done| open", await numbers());

  // The second is a target. Its way there is a button too, and counts.
  await p.locator(".try-foot button").first().click();
  await p.locator(".try-foot button").first().click();
  await p.waitForFunction(() => window.__try.done[1].got.length === 1, null, { timeout: 20000 });
  const on = p.locator(".try-foot button").first();
  chk("and with all of them done the button is the way on from the page", (await on.innerText()) === "Where to go next", await p.innerText(".try-foot"));
  await on.focus();
  await p.keyboard.press("Enter");
  const top = () => p.evaluate(() => Math.round(document.querySelector("#onward").getBoundingClientRect().top));
  await p.waitForFunction(() => Math.abs(document.querySelector("#onward").getBoundingClientRect().top) < 5
    || innerHeight + scrollY >= document.documentElement.scrollHeight - 2, null, { timeout: 5000 }).catch(() => {});
  chk("which goes to the links, and takes the keyboard along", (await top()) < 700
    && await p.evaluate(() => document.activeElement.id === "onward-title"), `at ${await top()}px, focus on ${await p.evaluate(() => document.activeElement.outerHTML.slice(0, 60))}`);
  await p.keyboard.press("Tab");
  chk("so that one more Tab is on the first of them", await p.evaluate(() => document.activeElement === document.querySelector(".onward .card")),
    await p.evaluate(() => document.activeElement.outerHTML.slice(0, 60)));

  /* ── And said the same way everywhere ── */
  await go(p, "physics.html");
  chk("the card on its hub says how many have been done, and no other card says anything", said(await cards(p)) === "lens: Tried 2 of 2", said(await cards(p)));
  await lang(p, "ko");
  chk("in the reader's language", said(await cards(p)) === "lens: 과제 2/2", said(await cards(p)));
  await go(p, "experiments/refraction.html");
  const under = (await p.locator('.card[href="lens.html"] .card-meta span').allInnerTexts()).join(" · ");
  chk("so does the link to it from another page, after the subject", under === "물리 · 과제 2/2", under);
  await lang(p, "en");
  chk("nothing on the way threw", errors.length === 0, errors.slice(0, 2).join(" | "));

  /* ── The table, and forgetting it ── */
  await go(p, "index.html");
  const row = () => p.locator('.tv-table tr:has(a[href="experiments/lens.html"]) .tv-tried').allInnerTexts();
  const line = () => p.locator(".tv-tally").innerText();
  chk("the table says it in its row", (await row()).join() === "Tried 2 of 2" && await p.locator(".tv-tried").count() === 1, (await row()).join());
  chk("and over the rows how many of all of them that is", (await line()).startsWith(`You have done 2 of the ${ASKS} things to try.`), await line());
  await p.locator(".tv-tally button").focus();
  await p.keyboard.press("Enter");
  chk("the record can be cleared, and says that it has been", /cleared/.test(await line()) && (await p.locator(".tv-tried").count()) === 0
    && (await p.evaluate(() => localStorage.getItem("tried"))) === null, await line());
  chk("with the keyboard on the way back", await p.evaluate(() => document.activeElement.matches(".tv-tally button") && document.activeElement.textContent) === "Undo",
    await p.evaluate(() => document.activeElement.outerHTML.slice(0, 80)));
  await p.keyboard.press("Enter");
  chk("which has it all back", (await row()).join() === "Tried 2 of 2" && (await line()).startsWith("You have done 2"), await line());

  /* ── Another tab, and the Back button ── */
  await go(p, "physics.html");
  const other = await ctx.newPage();
  await go(other, "biology.html");
  await other.evaluate(() => window.Tried.add("experiments/wave.html", "one"));
  await p.waitForFunction(() => document.querySelectorAll(".card-tried").length === 2, null, { timeout: 5000 }).catch(() => {});
  chk("what is done in another tab shows here without a reload", said(await cards(p)) === "wave: Tried 1 of 2, lens: Tried 2 of 2", said(await cards(p)));
  // A page put up again as it was left hears of nothing that was done meanwhile,
  // and a test's browser keeps no such pages, so it is told that it is one.
  await p.evaluate(() => {
    localStorage.setItem("tried", '{"lens":["a"]}');
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  chk("nor does coming back to a page show what it was left with", said(await cards(p)) === "lens: Tried 1 of 2", said(await cards(p)));
  await ctx.close();
}

/* ── The wall ─────────────────────────────────────────────────────────── */
{
  // The cards are bitmaps, so it is the picture that is asked. Everything gets a
  // question done: which card stands in the middle is the wall's own business.
  const { ctx, page: p, errors } = await reader();
  await go(p, "index.html");
  await p.locator('#uiSwitch [data-ui="wall"]').click();
  await p.waitForFunction(() => window.__wall, null, { timeout: 30000 });
  await p.waitForFunction(() => window.__wall.still(), null, { timeout: 60000 });
  const look = async () => (await p.locator("#scene").screenshot()).toString("base64");
  // At rest is when two pictures are the same. The typeface may come late, and
  // then the cards are drawn again on their own account.
  let before = await look(), rest = false;
  for (let k = 0; k < 20 && !rest; k++) {
    await p.waitForTimeout(250);
    const now = await look();
    rest = now === before;
    before = now;
  }
  await p.evaluate((urls) => { for (const u of urls) window.Tried.add(u, "one"); }, EXPERIMENTS.map((e) => e.url));
  await p.waitForFunction(() => window.__wall.still(), null, { timeout: 60000 });
  chk("the wall is drawn again when something has been done", rest && (await look()) !== before, rest ? "the picture did not change" : "it never came to rest");
  const ink = await p.evaluate(async (exp) => {
    const { makeCard } = await import("/assets/index/card-texture.js");
    const count = () => {
      const c = makeCard(exp, window.i18n.t), at = c.getContext("2d").getImageData(300, 34, 212, 36).data;
      let n = 0;
      for (let i = 0; i < at.length; i += 4) if (at[i] > 180) n += 1;
      return n;
    };
    const done = count();
    window.Tried.clear();
    return { done, none: count() };
  }, EXPERIMENTS[0]);
  chk("each card with its number in the corner across from the subject, if it has one", ink.done > 200 && ink.none === 0, JSON.stringify(ink));
  chk("and the wall throws nothing", errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}

/* ── Storage that is shut, or holds something else ────────────────────── */
{
  const { ctx, page: p, errors } = await reader({ shut: true, locale: "en-US" });
  await go(p, "physics.html");
  chk("with storage shut off the cards are drawn all the same", (await p.locator(".card .plate").count()) === EXPERIMENTS.filter((e) => e.cat === "Physics").length
    && said(await cards(p)) === "", said(await cards(p)));
  await quiz(p, "lens");
  await p.locator(".try-pick").first().click();
  for (let k = 0; k < 2; k++) {
    await p.locator(".try-runs .property").nth(k).locator("button").click();
    await p.waitForFunction((i) => window.__try.done[0].got[i] !== undefined, k, { timeout: 20000 });
  }
  chk("and a question is done for as long as the page is open", await p.evaluate(() => "done" in document.querySelector(".try-nav button").dataset), "not marked");
  chk("without a word in the console", errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}
{
  const wrong = [];
  for (const [record, want] of [["5", ""], ["null", ""], ["{", ""], ['["lens"]', ""], ['{"lens":"yes"}', ""], ['{"lens":["a","b","c","d"]}', "lens: Tried 2 of 2"]]) {
    const { ctx, page: p, errors } = await reader({ record });
    await go(p, "physics.html");
    const now = said(await cards(p));
    await p.evaluate(() => window.Tried.add("wave", "one"));
    const then = said(await cards(p));
    if (now !== want || !then.startsWith("wave: Tried 1 of 2") || errors.length) wrong.push(`${record} → "${now}", then "${then}" ${errors[0] || ""}`);
    await ctx.close();
  }
  chk("a record that makes no sense is no record, and is written over; one with too many says no more than there are", wrong.length === 0, wrong.join("; "));
}

await finish("from one experiment to the next");
