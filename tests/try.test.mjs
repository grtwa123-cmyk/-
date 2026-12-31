/*
 * What there is to try: the box itself.
 *
 * try-physics, try-scenes, try-chemistry and try-biology work through the
 * questions. This one is about what surrounds them: that every page has some,
 * that a run moves the page's own dials and is dropped when a reader moves one,
 * that the box can be used from a keyboard, folds out of the way on a phone,
 * does not push the dials about while somebody is holding one, and leaves the
 * picture in view however far down the column beside it a reader has gone.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT, browser, url, serveCdn, chk, lang, finish } from "./lib/harness.mjs";

const { EXPERIMENTS } = await import(path.join(ROOT, "assets/index/experiments.js"));

/* ── Every page asks something ─────────────────────────────────────────── */
{
  const names = EXPERIMENTS.map((e) => path.basename(e.url, ".html"));
  const read = (rel) => (fs.existsSync(path.join(ROOT, rel)) ? fs.readFileSync(path.join(ROOT, rel), "utf8") : "");
  const none = names.filter((n) => {
    const html = read(`experiments/${n}.html`);
    const box = html.split('<section class="try"').length === 2;
    const engine = html.indexOf('src="../assets/try.js" defer'), own = html.indexOf(`src="try/${n}.js" defer`);
    return !(box && engine > html.indexOf("url-state.js") && own > engine && read(`experiments/try/${n}.js`));
  });
  chk(`all ${names.length} pages have the box, the script and questions of their own`, none.length === 0, none.join(", "));
  const spare = fs.readdirSync(path.join(ROOT, "experiments/try")).map((f) => path.basename(f, ".js")).filter((n) => !names.includes(n));
  chk("and there are no questions for a page that is not there", spare.length === 0, spare.join(", "));
}

async function open(name, { width = 1280, height = 900, store = {}, ...rest } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, ...rest });
  await serveCdn(ctx);
  await ctx.addInitScript((s) => { try { for (const [k, v] of Object.entries({ lang: "en", "sfx-muted": "1", ...s })) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch (_) {} }, store);
  const p = await ctx.newPage();
  await p.goto(url(`experiments/${name}.html`));
  await p.waitForFunction(() => document.querySelector(".try[data-ready]"), null, { timeout: 60000 });
  return p;
}
const news = (p) => p.locator(".try-news").innerText();
const focused = (p) => p.evaluate(() => document.activeElement.textContent.trim());
const live = (p) => p.evaluate(() => window.__try.done[window.__try.at].live);
const got = (p) => p.evaluate(() => window.__try.done[window.__try.at].got);
const row = (p, k) => p.locator(".try-runs .property").nth(k);
/** Whatever the picture lies over, on the way from the top of the page to the bottom. */
const covered = (p) => p.evaluate(async () => {
  const stage = document.querySelector(".stage"), over = [];
  for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 3) {
    scrollTo(0, y);
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const a = stage.getBoundingClientRect();
    for (const other of document.querySelectorAll(".try, .panel, .notes")) {
      const b = other.getBoundingClientRect();
      const wide = Math.min(a.right, b.right) - Math.max(a.left, b.left), high = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (wide > 1 && high > 1) over.push(`${other.className} by ${Math.round(high)}px, ${Math.round(scrollY)}px down`);
    }
  }
  return over;
});

/* ── One question, by keyboard alone ───────────────────────────────────── */
{
  const p = await open("pendulum");
  chk("it opens beside the picture where there is a column for it",
      await p.evaluate(() => document.querySelector(".try details").open), "folded");
  await p.locator(".try-pick").first().focus();
  await p.keyboard.press("ArrowDown");          // nothing: these are buttons
  await p.keyboard.press("Enter");
  chk("a prediction made from the keyboard leaves it on the first run", (await focused(p)) === "Measure", await focused(p));
  chk("and says what the button does", /experiment runs at that setting/.test(await news(p)), await news(p));

  await p.evaluate(() => { window.__region = document.querySelector(".try [role=status]"); });
  await p.keyboard.press("Enter");
  chk("a run moves the page's own dials", (await p.inputValue("#length")) === "0.5" && (await p.inputValue("#count")) === "1",
      `${await p.inputValue("#length")} m, ${await p.inputValue("#count")} bobs`);
  chk("and starts the page", (await p.innerText("#start-btn")) === "Pause", await p.innerText("#start-btn"));
  chk("the keyboard stays on the run while it is measured", (await focused(p)) === "measuring…", await focused(p));
  await p.waitForFunction(() => window.__try.done[0].got.length === 1, null, { timeout: 30000 }).catch(() => {});
  chk("and goes on to the next one", (await focused(p)) === "Measure" && await p.evaluate(() =>
    document.activeElement.closest(".property") === document.querySelectorAll(".try-runs .property")[1]), await focused(p));

  /* Halfway through, in another language. */
  await p.keyboard.press("Enter");
  await lang(p, "ko");
  await p.waitForFunction(() => window.__try.done[0].got.length === 2, null, { timeout: 30000 }).catch(() => {});
  chk("changing the language does not lose the run", (await got(p)).length === 2, JSON.stringify(await got(p)));
  chk("and the conclusion is in that language", /측정 결과: 2배/.test(await news(p)), await news(p));
  await lang(p, "en");

  chk("what came of it is written into the region that was there all along",
      await p.evaluate(() => window.__region.isConnected && window.__region.textContent.includes("Measured:")), "a new region, which is not read out");
  const why = await p.locator(".try-news p").nth(1).innerText();
  const [a, b] = await got(p);
  chk("the explanation quotes the readings", why.includes(`${a.toFixed(2)} s`) && why.includes(`${b.toFixed(2)} s`), why.slice(0, 80));
  chk("a wrong prediction is told so, and not in red", (await p.locator(".try-news p").first().getAttribute("data-tone")) === null
    && /Not what you predicted/.test(await news(p)), await news(p));

  await p.locator(".try-body .buttons button.secondary").click();
  chk("Start over asks again", (await p.locator(".try-pick").count()) === 3 && (await got(p)).length === 0, await p.innerText(".try-body"));
  await p.locator(".try-pick").nth(1).click();
  await p.locator(".try-guess .text-btn").click();
  chk("a prediction can be taken back", (await p.locator(".try-pick").count()) === 3, await p.innerText(".try-body"));

  /* ── A dial moved in the middle ── */
  await p.locator(".try-pick").first().click();
  await row(p, 1).locator("button").click();
  await p.waitForTimeout(500);
  await p.focus("#length");
  await p.keyboard.press("ArrowLeft");
  await p.waitForFunction(() => window.__try.done[0].live === null, null, { timeout: 5000 }).catch(() => {});
  chk("a run is dropped when a dial is moved in the middle of it",
      (await live(p)) === null && (await got(p)).length === 0 && (await row(p, 1).innerText()).includes("Measure"),
      `live ${await live(p)}, ${JSON.stringify(await got(p))}`);
  chk("and the dial stays where it was put", (await p.inputValue("#length")) === "1.99", await p.inputValue("#length"));

  /* ── Going to another question in the middle ── */
  await row(p, 0).locator("button").click();
  await p.locator(".try-nav button").nth(1).click();
  await p.waitForTimeout(2600);
  chk("nor does a run go on behind another question", await p.evaluate(() => window.__try.done.every((d) => d.live === null && !d.got.length)),
      JSON.stringify(await p.evaluate(() => window.__try.done)));
  await p.locator(".try-nav button").nth(1).focus();
  await p.keyboard.press("Enter");
  chk("the keyboard stays on the number it pressed", await p.evaluate(() => document.activeElement === document.querySelectorAll(".try-nav button")[1]), await focused(p));
  chk("the answers are a group that is called by its question",
      (await p.locator(".try-picks[role=group]").getAttribute("aria-label")) === (await p.innerText(".try-ask")), await p.innerText(".try-ask"));
  chk("the numbers say which question is open and which are done",
      await p.evaluate(() => [...document.querySelectorAll(".try-nav button")].map((b) => b.getAttribute("aria-current")).join()) === ",true,",
      await p.evaluate(() => document.querySelector(".try-nav").outerHTML.slice(0, 200)));
  await p.context().close();
}

/* ── A target, by hand ─────────────────────────────────────────────────── */
{
  const p = await open("lens");
  await p.locator(".try-nav button").nth(1).click();
  const said = () => p.locator(".try-now").innerText();
  await p.locator(".try-body .buttons button").first().click();
  await p.waitForTimeout(400);
  const before = await said();
  await p.focus("#objdist");
  for (let k = 0; k < 20; k++) await p.keyboard.press("ArrowLeft");
  await p.waitForTimeout(300);
  chk("a target shows the reading as the dial moves", (await said()) !== before && /−0\.\d\d×/.test(await said()), `${before} → ${await said()}`);

  /* Held on target with the mouse down: the answer would open under the hand.
     The focus is elsewhere first, as it is for anyone who has just read. */
  await p.locator(".try-foot button").last().focus();
  const dial = await p.locator("#objdist").boundingBox();
  const at = (v) => dial.x + 8 + (dial.width - 16) * (v - 1) / 79;
  await p.mouse.move(at(35), dial.y + dial.height / 2);
  await p.mouse.down();
  await p.mouse.move(at(20), dial.y + dial.height / 2, { steps: 6 });
  await p.waitForTimeout(1500);
  const held = await got(p), where = await p.inputValue("#objdist");
  const top = (await p.locator(".panel").boundingBox()).y;
  chk("nothing opens while the dial is still held", held.length === 0 && where === "20", `at ${where}: ${JSON.stringify(held)}`);
  await p.mouse.up();
  await p.waitForFunction(() => window.__try.done[1].got.length === 1, null, { timeout: 5000 }).catch(() => {});
  chk("and it counts once it is let go", (await got(p)).length === 1 && /^You did it/.test(await news(p)), await news(p));
  chk("which is when the dials below may move", (await p.locator(".panel").boundingBox()).y > top, "the explanation took no room");
  await p.context().close();
}

/* ── On a phone ────────────────────────────────────────────────────────── */
{
  const p = await open("gas", { width: 390, height: 844, isMobile: true, hasTouch: true });
  const seen = await p.evaluate(() => {
    const box = document.querySelector(".try").getBoundingClientRect(), stage = document.querySelector(".stage canvas").getBoundingClientRect();
    return { open: document.querySelector(".try details").open, ask: document.querySelector(".try-ask").getBoundingClientRect().height,
             gap: stage.top - box.bottom, stage: stage.top, tall: box.height };
  });
  chk("on a phone it is folded to its question", !seen.open && seen.ask > 20, JSON.stringify(seen));
  chk("just above the picture, which is still on the first screen", seen.gap >= 0 && seen.gap < 40 && seen.stage < 700, JSON.stringify(seen));
  chk("being folded by the page is not a choice", (await p.evaluate(() => localStorage.getItem("try"))) === null, "it was written down");
  await p.locator(".try summary").click();
  chk("a press opens it", (await p.locator(".try-pick").count()) === 4 && await p.locator(".try-pick").first().isVisible(), "no answers");
  await p.reload();
  await p.waitForFunction(() => document.querySelector(".try[data-ready]"));
  chk("and that is remembered", await p.evaluate(() => document.querySelector(".try details").open), "folded again");
  const small = await p.evaluate(() => [...document.querySelectorAll(".try button")].map((b) => b.getBoundingClientRect())
    .filter((r) => r.width < 24 || r.height < 24).length);
  chk("every button in it is big enough for a finger", small === 0, `${small} under 24px`);
  const over = await covered(p);
  chk("and here the picture scrolls away, rather than over the dials", over.length === 0, over.slice(0, 3).join("; "));
  await p.context().close();
}

/* ── The picture stays while the column beside it is worked down ───────── */
{
  // The questions and the dials together are taller than a laptop's window, and
  // a dial is no use to anybody who cannot see what it does.
  const p = await open("pendulum", { height: 720 });
  await p.locator(".panel button").last().evaluate((b) => b.scrollIntoView({ block: "end" }));
  const seen = await p.evaluate(() => { const r = document.querySelector(".stage canvas").getBoundingClientRect(); return { down: scrollY, top: r.top, bottom: r.bottom }; });
  chk("the picture is still there at the last of the dials", seen.down > 300 && seen.top >= 0 && seen.bottom <= 720, JSON.stringify(seen));
  // It is held by the bench it stands on. Held by the page, it lay over the notes.
  const over = await covered(p);
  chk("and it leaves with them, before the notes come", over.length === 0, over.slice(0, 3).join("; "));
  await p.context().close();

  const q = await open("selection", { height: 720 });
  const long = await q.evaluate(() => {
    const stage = document.querySelector(".stage"), at = () => stage.getBoundingClientRect();
    const tall = at().height, column = document.querySelector(".panel").getBoundingClientRect().bottom - document.querySelector(".try").getBoundingClientRect().top;
    scrollTo(0, at().top + (tall + column) / 2 - innerHeight);       // well before the column ends
    return { tall, column, bottom: at().bottom };
  });
  chk("and one taller than the window has been let up to its foot by then", long.tall > 720 && long.column > long.tall + 60 && long.bottom <= 720, JSON.stringify(long));
  await q.context().close();
}

/* ── The box arrives without shoving the dials ─────────────────────────── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => {
    try { localStorage.setItem("lang", "en"); } catch (_) {}
    document.addEventListener("DOMContentLoaded", () => { window.__early = document.querySelector(".panel").getBoundingClientRect().top; });
  });
  const moved = [];
  for (const name of ["selection", "gas", "lens", "phases", "pendulum"]) {
    const p = await ctx.newPage();
    await p.goto(url(`experiments/${name}.html`));
    await p.waitForFunction(() => document.querySelector(".try[data-ready]"));
    const by = await p.evaluate(() => Math.round(document.querySelector(".panel").getBoundingClientRect().top - window.__early));
    if (Math.abs(by) > 70) moved.push(`${name} ${by}px`);
    await p.close();
  }
  chk("room is kept for the question before it arrives", moved.length === 0, moved.join(", "));
  await ctx.close();
}

/* ── A reader who asked for less motion ────────────────────────────────── */
{
  const p = await open("pendulum", { reducedMotion: "reduce" });
  await p.locator(".try-pick").first().click();
  await row(p, 0).locator("button").click();
  await p.waitForFunction(() => document.querySelector(".try-news p"), null, { timeout: 8000 }).catch(() => {});
  chk("with the page held still, it says why there is no reading", /Press Play/.test(await news(p)), await news(p));
  await p.locator(".motion-notice-btn").click();
  await p.waitForFunction(() => window.__try.done[0].got.length === 1, null, { timeout: 30000 }).catch(() => {});
  chk("and measures once Play is pressed", (await got(p)).length === 1, JSON.stringify(await got(p)));
  await p.context().close();
}

/* ── A page that has been paused ───────────────────────────────────────── */
{
  // Reset lets go of Pause, but a run that carries on from the one before does
  // not press Reset, and it used to wait for ever for a page that stood still.
  const p = await open("resonance");
  await p.locator(".try-nav button").nth(2).click();
  await p.locator(".try-body .buttons button").first().click();
  await p.locator("#pause-btn").click();
  await p.waitForFunction(() => document.querySelector(".try-news p"), null, { timeout: 8000 }).catch(() => {});
  chk("paused in the middle, it says what the reading is waiting for", /Press Resume/.test(await news(p)), await news(p));
  await p.locator(".try-body .buttons button").first().click();
  chk("and to show the way, it lets the page go on", (await p.innerText("#pause-btn")) === "Pause", await p.innerText("#pause-btn"));
  await p.waitForFunction(() => window.__try.done[2].got.length === 1, null, { timeout: 40000 }).catch(() => {});
  chk("so that the target is reached", (await got(p)).length === 1, await p.innerText(".try-body"));
  await p.context().close();
}

/* ── Without scripts there is nothing to try ───────────────────────────── */
{
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto(url("experiments/gas.html"));
  chk("with scripts off the empty box is not shown", !(await p.locator(".try").isVisible()), "it is there");
  await ctx.close();
}

await finish("What there is to try");
