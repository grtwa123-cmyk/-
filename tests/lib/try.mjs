/*
 * Working through what there is to try.
 *
 * Each page asks two or three questions and answers them from its own
 * measurements (assets/try.js). The three suites that use this go through every
 * question the way a reader does, one real click after another: predict, press
 * Measure on each row, read the conclusion. They hold the conclusion to a table
 * of textbook answers, which is written here in the tests and nowhere on the
 * site, so the two can disagree.
 *
 * A right conclusion is not enough, because one that had been typed in would
 * be right as well. So the function that draws it is then handed readings the
 * page did not measure, and has to come to something else for some of them.
 */
import { browser, url, serveCdn, chk, lang } from "./harness.mjs";

/** The question is a target to reach rather than a prediction. */
export const TARGET = Symbol("a target to reach");

const HANGUL = /[가-힣]/, HAN = /[一-鿿]/;

/**
 * A page the way a reader may have left it: every dial somewhere else, another
 * preset chosen, started, and paused. Every second question is asked of one, its
 * rows measured from the last to the first, and has to come to the same thing.
 * Two of them used to wait for ever for a page that was paused.
 *
 * The black hole's quality is the exception: it is moved to Low and not to the
 * last option. That is Ultra, at which one frame costs four times what it does
 * at Medium, and a click waits for about eleven of them. With no graphics card
 * to draw it, a click on CI ran past its thirty seconds.
 */
const untidy = () => {
  for (const d of window.__urlState.controls()) {
    if (d.type === "checkbox") d.checked = !d.checked;
    else if (d.type === "range") d.value = d.max;
    else if (d.id === "ui-quality") d.value = "low";
    else if (d.options) d.selectedIndex = d.options.length - 1;
    for (const kind of ["input", "change"]) d.dispatchEvent(new Event(kind, { bubbles: true }));
  }
  [...document.querySelectorAll(".mol-btn")].at(-1)?.click();
  for (const id of ["start-btn", "pause-btn"]) {
    const b = document.getElementById(id);
    if (b && !b.disabled) b.click();
  }
};

/** Every reading bent out of shape in turn, and where that takes the conclusion. */
const elsewhere = (k) => {
  const { say } = window.__try.tasks[k], got = window.__try.done[k].got;
  const bend = (v, f) => (typeof v === "number" ? f(v)
    : typeof v === "boolean" ? !v
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([n, q]) => [n, bend(q, f)])) : v);
  const ways = [(v) => v * 0.1, (v) => v * 0.6, (v) => v * 2, (v) => v * 10, (v) => -v, () => 0];
  const sets = [[...got].reverse(), got.map(() => got[0]), got.map(() => got[got.length - 1])];
  got.forEach((v, i) => ways.forEach((f) => sets.push(got.map((q, j) => (i === j ? bend(q, f) : q)))));
  return [...new Set(sets.map((s) => say(s)))];
};

async function page(name, answers, limit, view) {
  const ctx = await browser.newContext({ viewport: view });
  await serveCdn(ctx);
  await ctx.addInitScript(() => { try { localStorage.setItem("lang", "en"); localStorage.setItem("sfx-muted", "1"); } catch (_) {} });
  const p = await ctx.newPage();
  const errors = [], stuck = [], wrong = [], fixed = [], blank = [], drifted = [];
  const conclusion = () => p.locator(".try-news").innerText();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url(`experiments/${name}.html`));
  await p.waitForFunction(() => window.__try && document.querySelector(".try[data-ready]"), null, { timeout: 60000 });
  const body = p.locator(".try-body");
  const count = await p.evaluate(() => window.__try.tasks.length);
  const told = [];                        // each conclusion, as it was first put

  for (let k = 0; k < count; k++) {
    await p.locator(".try-nav button").nth(k).click();
    const answer = answers[k];

    if (answer === TARGET) {
      await body.locator(".buttons button").first().click();
      // Long enough for the target to be hit by doing nothing at all.
      await p.waitForTimeout(1500);
      if (await p.evaluate((i) => window.__try.done[i].got.length, k)) { wrong.push(`#${k + 1} is on target before anything is moved`); continue; }
      await p.evaluate(untidy);
      await body.locator(".buttons button").first().click();
      try {
        await p.waitForFunction((i) => window.__try.done[i].got.length, k, { timeout: limit });
      } catch (_) { stuck.push(`#${k + 1}: ${(await body.innerText()).replace(/\s+/g, " ")}`); continue; }
      const news = await p.locator(".try-news p").first().innerText();
      if (news !== "This is one way to do it.") wrong.push(`#${k + 1} says “${news}”`);
      told[k] = await conclusion();
      continue;
    }

    // Right on the odd ones and wrong on the even ones, so both are heard.
    const offered = await body.locator(".try-pick").allInnerTexts();
    const right = offered.indexOf(answer);
    if (right === -1) { wrong.push(`#${k + 1} does not offer “${answer}” but ${offered.join(" | ")}`); continue; }
    const pick = k % 2 ? right : (right + 1) % offered.length;
    await body.locator(".try-pick").nth(pick).click();

    const rows = [...Array(await body.locator(".try-runs .property").count()).keys()];
    if (k % 2) rows.reverse();
    let measured = true;
    for (const r of rows) {
      if (!measured) break;
      if (k % 2) await p.evaluate(untidy);
      await body.locator(".try-runs .property").nth(r).locator("button").click();
      try {
        await p.waitForFunction(([i, j]) => window.__try.done[i].got[j] !== undefined || window.__try.done[i].live === null, [k, r], { timeout: limit });
      } catch (_) { /* told below */ }
      measured = await p.evaluate(([i, j]) => window.__try.done[i].got[j] !== undefined, [k, r]);
    }
    if (!measured) { stuck.push(`#${k + 1}: ${(await body.innerText()).replace(/\s+/g, " ")}`); continue; }

    const said = await p.locator(".try-news p").first().innerText();
    const want = `Measured: ${answer}. ${pick === right ? "Just as you predicted." : "Not what you predicted."}`;
    if (said !== want) wrong.push(`#${k + 1} says “${said}”, not “${want}”, from ${JSON.stringify(await p.evaluate((i) => window.__try.done[i].got, k)).slice(0, 160)}`);
    told[k] = await conclusion();
    const reached = await p.evaluate(elsewhere, k);
    if (reached.length < 2) fixed.push(`#${k + 1} is ${reached} whatever was measured`);
  }

  // The page goes back to where it opened, and a conclusion read again is still
  // about its own run: some of them used to quote whatever the dials said now.
  await p.evaluate(() => {
    const { controls, defaults } = window.__urlState;
    document.getElementById("reset-btn")?.click();
    for (const d of controls()) if (d.type !== "checkbox" && d.value !== defaults.get(d.id)) { d.value = defaults.get(d.id); d.dispatchEvent(new Event("input", { bubbles: true })); }
  });
  await p.waitForTimeout(150);
  for (let k = 0; k < count; k++) {
    if (!told[k]) continue;
    await p.locator(".try-nav button").nth(k).click();
    if (await conclusion() !== told[k]) drifted.push(`#${k + 1}: “${await conclusion()}” was “${told[k]}”`);
  }

  // Answered, in every language: no blank unfilled, no word missing.
  const seen = {};
  for (const code of ["en", "ko", "zh"]) {
    await lang(p, code);
    seen[code] = await p.evaluate(() => window.__try.tasks.map((_, i) => {
      window.__try.open(i);
      return [...document.querySelectorAll(".try summary, .try-body p, .try-body .property span, .try-body button")].map((e) => e.innerText);
    }));
    seen[code].forEach((lines, i) => {
      const text = lines.join(" ");
      if (/\{\w+\}|undefined|NaN|null|\[object/.test(text)) blank.push(`${code} #${i + 1}: ${text.slice(0, 160)}`);
      if (lines.some((l) => !l.trim())) blank.push(`${code} #${i + 1} has an empty line`);
      if (code === "en" && (HANGUL.test(text) || HAN.test(text))) blank.push(`en #${i + 1} is not all in English: ${text.slice(0, 160)}`);
      if (code === "ko" && !HANGUL.test(lines[0])) blank.push(`ko #${i + 1} is not in Korean`);
      if (code === "zh" && (!HAN.test(lines[0]) || HANGUL.test(text))) blank.push(`zh #${i + 1} is not in Chinese`);
    });
  }
  const missed = await p.evaluate(() => window.__i18nMisses || []);
  if (missed.length) blank.push(`not in the page's own strings: ${missed}`);

  chk(`${name}: ${answers.length} questions, and every one can be worked through`,
      count === answers.length && stuck.length === 0, `${count} questions; ${stuck.join(" ; ")}`);
  chk(`${name}: what it measures leads to the textbook's answers`, wrong.length === 0, wrong.join(" ; "));
  chk(`${name}: and different readings would have led somewhere else`, fixed.length === 0, fixed.join(" ; "));
  chk(`${name}: and a conclusion goes on quoting its own run`, drifted.length === 0, drifted.join(" ; ").slice(0, 400));
  chk(`${name}: nothing is left out of the text in three languages`, blank.length === 0, blank.slice(0, 3).join(" ; "));
  chk(`${name}: no page errors on the way`, errors.length === 0, errors.slice(0, 2).join(" ; "));
  await ctx.close();
}

/** Every page of the table, a few at a time, or only those named on the command line. */
export async function workThrough(table, { abreast = 3, limit = 60000, view = { width: 1280, height: 900 } } = {}) {
  const only = process.argv.slice(2);
  const queue = Object.entries(table).filter(([name]) => !only.length || only.includes(name));
  await Promise.all(Array.from({ length: abreast }, async () => {
    while (queue.length) {
      const [name, answers] = queue.shift();
      try { await page(name, answers, limit, view); } catch (e) { chk(`${name}: could be opened and worked through`, false, String(e.message || e).split("\n")[0]); }
    }
  }));
}
