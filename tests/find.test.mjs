/*
 * Finding an experiment.
 *
 * The first half puts words to the search straight, with no browser: every title
 * and every other name in three languages, and every Korean title one key at a
 * time, because that is how a Korean one arrives. The second half is the box: the
 * button in the bar, the keyboard, what is fetched and when, and what a reader is
 * told when it does not come.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { pathToFileURL } from "node:url";
import { ROOT, browser, url, serveCdn, chk, lang, finish } from "./lib/harness.mjs";

const { EXPERIMENTS } = await import(path.join(ROOT, "assets/index/experiments.js"));
const { buildIndex, search } = await import(path.join(ROOT, "assets/index/search.js"));
const { pages, shared } = JSON.parse(fs.readFileSync(path.join(ROOT, "i18n/pages/manifest.json"), "utf8"));
const nameOf = (e) => path.basename(e.url, ".html");

const LANGS = ["en", "ko", "zh"], dict = {}, index = {};
for (const l of LANGS) {
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, `i18n/${l}.js`), "utf8"), { window: { i18nRegister: (_, d) => { dict[l] = d; } } });
  index[l] = buildIndex({ experiments: EXPERIMENTS, pages, shared, dict: dict[l] });
}
const answers = (l, query) => search(index[l], query);
const found = (l, query) => answers(l, query).map((h) => nameOf(h.exp));

/* ── What is asked for is what comes ──────────────────────────────────── */
{
  const wrong = [];
  for (const l of LANGS) for (const e of EXPERIMENTS) {
    const [first] = found(l, dict[l][e.titleKey]);
    if (first !== nameOf(e)) wrong.push(`${l} "${dict[l][e.titleKey]}" → ${first}`);
  }
  chk(`every experiment is the first to answer to its own title — ${EXPERIMENTS.length} in three languages`, wrong.length === 0, wrong.slice(0, 5).join("; "));
}
{
  const wrong = [];
  let asked = 0;
  for (const l of LANGS) for (const e of EXPERIMENTS) {
    for (const word of dict[l][e.titleKey.replace(/Title$/, "Words")].split(", ")) {
      asked += 1;
      const at = found(l, word).indexOf(nameOf(e));
      if (at < 0 || at > 2) wrong.push(`${l} "${word}" → ${nameOf(e)} ${at < 0 ? "not at all" : `${at + 1}th`}`);
    }
  }
  chk(`and is among the first three for whatever else it is called — ${asked} names`, asked > 500 && wrong.length === 0, wrong.slice(0, 5).join("; "));
}
{
  // Out of the notes, where no title and no other name has the word.
  const said = { en: ["Chernobyl", "reactor"], ko: ["체르노빌", "reactor"], zh: ["切尔诺贝利", "reactor"] };
  const wrong = Object.entries(said).filter(([l, [word, page]]) => {
    const [first, second] = answers(l, word);
    return !first || second || nameOf(first.exp) !== page || first.line.slice(...first.inLine[0]) !== word;
  });
  chk("what only a note says is found by it, and that sentence is shown with the word marked", wrong.length === 0, JSON.stringify(wrong));
}

/* ── However it is written ────────────────────────────────────────────── */
{
  const same = [["ko", "태양전지", "태양 전지"], ["ko", "산염기", "산-염기"], ["ko", "dna", "ＤＮＡ"], ["ko", "r0", "R₀"],
    ["en", "half life", "half-life"], ["en", "newtons cradle", "Newton's cradle"], ["en", "MAGNETS", "magnet"], ["en", "batteries", "battery"], ["zh", "dna", "DNA"]];
  const wrong = same.filter(([l, a, b]) => !found(l, a).length || found(l, a)[0] !== found(l, b)[0]);
  chk("spaces, hyphens, capitals, small figures and an English plural make no difference", wrong.length === 0,
    wrong.map(([l, a, b]) => `${a}: ${found(l, a).slice(0, 3)} / ${b}: ${found(l, b).slice(0, 3)}`).join("; "));
}
{
  // Letters that only meet across a space. A gene was found in a lone pair.
  const never = [["ko", "유전", "molecule"], ["en", "solar", "circuit"], ["en", "magnets", "crystal"]];
  const wrong = never.filter(([l, word, page]) => !found(l, word).length || found(l, word).includes(page));
  chk("no word is put together out of the end of one and the start of the next", wrong.length === 0, wrong.map(([, w, p]) => `${w} in ${p}`).join(", "));
  const none = [["en", "transistor"], ["ko", "트랜지스터"], ["zh", "晶体管"], ["ko", "삼투"], ["en", "  "], ["ko", ""], ["en", "-"]];
  const some = none.filter(([l, word]) => found(l, word).length);
  chk("and what the site does not have is not made up", some.length === 0, some.map(([l, w]) => `${w}: ${found(l, w)}`).join("; "));
}

/* ── Korean, a key at a time ──────────────────────────────────────────── */
const I = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"], V = [..."ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"];
const F = ["", ..."ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"];
const TWO = { ㅗㅏ: "ㅘ", ㅗㅐ: "ㅙ", ㅗㅣ: "ㅚ", ㅜㅓ: "ㅝ", ㅜㅔ: "ㅞ", ㅜㅣ: "ㅟ", ㅡㅣ: "ㅢ", ㄱㅅ: "ㄳ", ㄴㅈ: "ㄵ", ㄴㅎ: "ㄶ", ㄹㄱ: "ㄺ", ㄹㅁ: "ㄻ",
  ㄹㅂ: "ㄼ", ㄹㅅ: "ㄽ", ㄹㅌ: "ㄾ", ㄹㅍ: "ㄿ", ㄹㅎ: "ㅀ", ㅂㅅ: "ㅄ" };
const ONE = Object.fromEntries(Object.entries(TWO).map(([two, one]) => [one, two]));
const apart = (c) => [...(ONE[c] || c)];
/** The keys a syllable is typed with. */
const keysOf = (c) => {
  const n = c.charCodeAt(0) - 0xac00;
  return n < 0 || n > 11171 ? [c] : [I[Math.floor(n / 588)], ...apart(V[Math.floor((n % 588) / 28)]), ...(n % 28 ? apart(F[n % 28]) : [])];
};
/** What stands in the field after each of these keys, as a Korean keyboard writes it. */
function typing(text) {
  const out = [];
  let done = "", i = "", v = "", f = "";
  const now = () => (v ? String.fromCharCode(0xac00 + I.indexOf(i) * 588 + V.indexOf(v) * 28 + F.indexOf(f)) : i);
  for (const key of [...text].flatMap(keysOf)) {
    if (V.includes(key)) {
      if (f) {                                             // the last consonant was the start of this one
        const [a, b] = apart(f);
        f = b ? a : "";
        done += now();
        [i, v, f] = [b || a, key, ""];
      } else if (v && TWO[v + key]) v = TWO[v + key];
      else if (v || !i) throw new Error(`${text}: a vowel on its own`);
      else v = key;
    } else if (I.includes(key)) {
      if (v && !f && F.includes(key)) f = key;
      else if (f && TWO[f + key]) f = TWO[f + key];
      else { done += now(); [i, v, f] = [key, "", ""]; }
    } else { done += now() + key; [i, v, f] = ["", "", ""]; }
    out.push(done + now());
  }
  return out;
}
{
  const typed = ["도플러", "값이", "갑시"].map((w) => typing(w).join(" ")).join(" / ");
  chk("this suite types as a keyboard does", typed === "ㄷ 도 돞 도프 도플 도플ㄹ 도플러 / ㄱ 가 갑 값 값ㅇ 값이 / ㄱ 가 갑 값 갑시", typed);
  const blank = [];
  let keys = 0;
  for (const e of EXPERIMENTS) {
    for (const now of typing(dict.ko[e.titleKey].replace(/[^가-힣a-z ].*/i, ""))) {
      keys += 1;
      if (!found("ko", now).includes(nameOf(e))) blank.push(`${dict.ko[e.titleKey]} at "${now}"`);
    }
  }
  chk(`at none of the keys on the way to a Korean title is its experiment lost — ${keys} keys`, keys > 700 && blank.length === 0, blank.slice(0, 5).join("; "));
}
{
  // ㄷㅍㄹ, the way a name is looked for in a phone.
  const first = (text) => [...text].map((c) => keysOf(c)[0]).join("");
  const asked = EXPERIMENTS.map((e) => [nameOf(e), dict.ko[e.titleKey].match(/^[가-힣]+(?: [가-힣]+)?/)]).filter(([, m]) => m)
    .map(([name, [words]]) => [name, first(words.replace(" ", ""))]);
  const wrong = asked.filter(([name, by]) => { const at = found("ko", by).indexOf(name); return at < 0 || at > 2; });
  chk(`a title is found by the first consonants of its syllables — ${asked.length} titles`, asked.length > 38 && wrong.length === 0, wrong.map((w) => w.join(" by ")).join(", "));
}

/* ── The box ──────────────────────────────────────────────────────────── */
async function reader({ lang: code = "ko", store = {}, ...rest } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...rest });
  await serveCdn(ctx);
  await ctx.addInitScript((s) => {
    if (location.protocol === "about:") return;
    for (const [k, v] of Object.entries(s)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
  }, { lang: code, "sfx-muted": "1", "ui-mode": "table", ...store });
  const p = await ctx.newPage(), errors = [], asked = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => asked.push(new URL(r.url()).pathname));
  return { ctx, p, errors, asked };
}
const go = async (p, rel) => { await p.goto(url(rel), { waitUntil: "load" }); await p.waitForFunction(() => window.i18n.t("findOpen")); };
const titles = (p) => p.locator(".find-list h3").allInnerTexts();
const news = (p) => p.locator(".find-news").innerText();
/** Until the box says this. If it never does, the check that comes next says what it said instead. */
const heard = (p, want) => p.waitForFunction((w) => new RegExp(w).test(document.querySelector(".find-news").textContent), want, { timeout: 15000 }).catch(() => {});
const focus = (p) => p.evaluate(() => { const a = document.activeElement, all = [...document.querySelectorAll(".find-list a")];
  return a.matches(".find input") ? "field" : a.matches(".find-btn") ? "button" : all.includes(a) ? all.indexOf(a) : a.tagName; });
const isOpen = (p) => p.evaluate(() => Boolean(document.querySelector("dialog.find[open]")));

{
  // offline.html is what there is when nothing can be fetched, so it has none.
  const all = ["", "experiments/"].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith(".html")).map((f) => d + f)).filter((f) => f !== "offline.html");
  const bare = all.filter((f) => {
    const html = fs.readFileSync(path.join(ROOT, f), "utf8"), at = (s) => html.indexOf(`assets/${s}" defer`);
    return !(at("tried.js") > html.indexOf("i18n.js") && at("find.js") > at("tried.js"));
  });
  chk(`all ${all.length} pages load the search and the record it shows`, bare.length === 0, bare.slice(0, 5).join(", "));

  const { ctx, p, errors } = await reader();
  const off = [];
  for (const rel of ["index.html", "biology.html", "experiments/epidemic.html", "experiments/blackhole.html", "404.html"]) {
    for (const width of [1280, 390]) {
      await p.setViewportSize({ width, height: 860 });
      await go(p, rel);
      const b = await p.evaluate(() => { const all = [...document.querySelectorAll(".site-bar .find-btn")], r = all[0].getBoundingClientRect();
        return { n: all.length, w: r.width, h: r.height, right: r.right, name: all[0].getAttribute("aria-label"), on: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).closest("button") === all[0] }; });
      if (b.n !== 1 || b.w < 40 * (width < 760) || b.h < (width < 760 ? 40 : 30) || b.right > width || b.name !== "실험 찾기" || !b.on) off.push(`${rel} at ${width}: ${JSON.stringify(b)}`);
    }
  }
  chk("the button is in the bar, named and big enough to press, on a desk and on a phone", off.length === 0, off.slice(0, 3).join("; "));
  chk("and nothing threw", errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}

{
  const { ctx, p, errors, asked } = await reader({ store: { tried: '{"redox":["a"]}' } });
  const HEAVY = /\/i18n\/(ko\.js|pages\/manifest\.json)$|index\/(search|experiments)\.js$/;
  await go(p, "experiments/heart.html");
  await p.waitForLoadState("networkidle");
  chk("a page nobody searches from fetches nothing for it", !asked.some((a) => HEAVY.test(a)), asked.filter((a) => HEAVY.test(a)).join(", "));

  await p.locator(".find-btn").focus();
  await p.keyboard.press("Enter");
  chk("the button opens the box with the keyboard in the field", (await isOpen(p)) && (await focus(p)) === "field", String(await focus(p)));
  await heard(p, "궁금한");
  chk("which says what to do with it", (await titles(p)).length === 0 && /예: 자석/.test(await news(p)), await news(p));
  await p.keyboard.type("건전지");
  await heard(p, "찾았습니다");
  chk("a word brings its experiment", (await titles(p))[0] === "갈바니 전지" && /^\d개를 찾았습니다/.test(await news(p)), `${await titles(p)}, ${await news(p)}`);
  const card = await p.evaluate(() => { const c = document.querySelector(".find-list .card"), plate = c.querySelector(".plate"), at = plate.getContext("2d").getImageData(0, 0, plate.width, plate.height).data;
    let ink = 0; for (let i = 3; i < at.length; i += 4) if (at[i] > 200) ink += 1;
    return { ink, meta: [...c.querySelectorAll(".card-meta span")].map((s) => s.textContent).join(" · ") }; });
  chk("on a card like any other, with its drawing and how much of it has been done", card.ink > 60 && card.meta === "화학 · 과제 1/2", JSON.stringify(card));
  chk("the address keeps nothing of it, and neither does the page's own list of dials", !(await p.evaluate(() => location.search)) &&
    await p.evaluate(() => window.__urlState.controls().every((d) => !d.closest(".find"))), await p.evaluate(() => location.search));

  await p.locator(".find input").fill("물");
  await heard(p, "가운데 가까운 것부터 8개");
  chk("many are cut to the closest eight, and it says so", (await titles(p)).length === 8, `${(await titles(p)).length}, ${await news(p)}`);
  const steps = [];
  for (const key of ["ArrowDown", "ArrowDown", "ArrowUp", "ArrowUp", "ArrowUp"]) { await p.keyboard.press(key); steps.push(await focus(p)); }
  chk("the arrows go down the list and back up to the field", steps.join() === "0,1,0,field,field", steps.join());
  await p.locator(".find input").fill("트랜지스터");
  await heard(p, "없습니다");
  chk("and none is said to be none", (await titles(p)).length === 0, (await titles(p)).join());

  for (let k = 0; k < 2 && await isOpen(p); k++) await p.keyboard.press("Escape");      // the first may only empty the field
  chk("Escape closes it and gives the keyboard back to the button", !(await isOpen(p)) && (await focus(p)) === "button", String(await focus(p)));
  await p.locator(".find-btn").click();
  await p.locator(".find .secondary").click();
  const shut = !(await isOpen(p));
  await p.locator(".find-btn").click();
  await p.mouse.click(30, 700);
  chk("so do its own button and a press beside it", shut && !(await isOpen(p)), `button ${shut}`);
  const fetched = asked.filter((a) => HEAVY.test(a)).length;
  await p.locator(".find-btn").click();
  await p.locator(".find input").fill("체르노빌");
  await heard(p, "찾았습니다");
  chk("it is all fetched once", fetched === 4 && asked.filter((a) => HEAVY.test(a)).length === 4, `${fetched}, then ${asked.filter((a) => HEAVY.test(a)).length}`);
  await p.locator(".find input").press("Enter");
  await p.waitForURL("**/experiments/reactor.html", { timeout: 15000 }).catch(() => {});
  chk("Enter in the field goes to the first of them", p.url().endsWith("/experiments/reactor.html"), p.url());

  /* ── In another language ── */
  await p.waitForFunction(() => window.i18n.t("findOpen"));
  await p.locator(".find-btn").click();
  await p.locator(".find input").fill("건전지");
  await heard(p, "찾았습니다");
  await p.locator(".find .secondary").click();
  await lang(p, "en");
  await p.locator(".find-btn").click();
  chk("a page put into another language is searched in it", (await p.locator(".find").getAttribute("aria-label")) === "Find an experiment"
    && (await p.locator(".find .secondary").innerText()) === "Close", await p.locator(".find").getAttribute("aria-label"));
  await p.locator(".find input").fill("battery");
  await heard(p, "found");
  chk("and answers in it", (await titles(p))[0] === "Semiconductors & Battery", (await titles(p)).join());
  chk("no page threw", errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();
}

/* ── While a word is being put together ───────────────────────────────── */
{
  const { ctx, p } = await reader();
  await go(p, "physics.html");
  await p.locator(".find-btn").click();
  const keyboard = await ctx.newCDPSession(p);
  const compose = (text) => keyboard.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
  const lost = [];
  for (const now of typing("도플러")) {
    await compose(now);
    await p.waitForFunction(() => /\d/.test(document.querySelector(".find-news").textContent), null, { timeout: 5000 }).catch(() => {});
    if (!(await titles(p)).includes("도플러 효과")) lost.push(now);
  }
  chk("the list follows a Korean word that is still being typed", lost.length === 0, `lost at ${lost.join(" ")}`);
  await ctx.close();

  const zh = await reader({ lang: "zh" });
  await go(zh.p, "physics.html");
  await zh.p.locator(".find-btn").click();
  await zh.p.locator(".find input").fill("磁铁");
  await heard(zh.p, "找到");
  const before = (await titles(zh.p)).join();
  const pinyin = await zh.ctx.newCDPSession(zh.p);
  await zh.p.locator(".find input").selectText();
  await pinyin.send("Input.imeSetComposition", { text: "shen'jing", selectionStart: 9, selectionEnd: 9 });
  await zh.p.waitForTimeout(300);
  const during = (await titles(zh.p)).join();
  await pinyin.send("Input.insertText", { text: "神经" });
  await zh.p.waitForFunction(() => document.querySelector(".find-list h3")?.textContent.startsWith("神经"), null, { timeout: 5000 }).catch(() => {});
  chk("and waits for a Chinese one to be chosen from its spelling", during === before && (await titles(zh.p))[0].startsWith("神经"), `${before} / ${during} / ${await titles(zh.p)}`);
  await zh.ctx.close();
}

/* ── When it is slow, and when it does not come ───────────────────────── */
{
  const { ctx, p } = await reader({ lang: "en", serviceWorkers: "block" });
  let send;
  const held = new Promise((ok) => { send = ok; });
  await p.route("**/i18n/pages/manifest.json", async (r) => { await held; r.continue(); });
  await go(p, "chemistry.html");
  await p.locator(".find-btn").click();
  for (const word of ["battery", "heart", "rainbow"]) await p.locator(".find input").fill(word);
  const meanwhile = await news(p);
  send();
  await heard(p, "found");
  await p.waitForTimeout(200);
  chk("while it is on its way it says so, and answers the word that was typed last", /^Loading/.test(meanwhile) && (await titles(p)).join() === "Hydrogen Spectrum",
    `"${meanwhile}", then ${await titles(p)}`);
  await ctx.close();
}
{
  // The worker asks the network itself, out of reach of what is planted here.
  const { ctx, p, errors } = await reader({ lang: "en", serviceWorkers: "block" });
  let down = true;
  for (const what of ["**/i18n/pages/manifest.json", "**/i18n/en.js"]) await p.route(what, (r) => (down ? r.abort() : r.continue()));
  await go(p, "chemistry.html");
  await p.locator(".find-btn").click();
  await p.locator(".find input").fill("battery");
  await heard(p, "did not arrive");
  chk("a search that did not load says so", /did not arrive/.test(await news(p)) && (await titles(p)).length === 0, await news(p));
  down = false;
  await p.locator(".find input").fill("batter");
  await heard(p, "found");
  chk("and tries again at the next letter", (await titles(p)).length > 0, await news(p));
  chk("with nothing thrown at the page", errors.length === 0, errors.slice(0, 2).join(" | "));
  await ctx.close();

  // Opened from the disk a page may fetch neither, so it does not offer to.
  const q = await browser.newPage();
  await q.goto(pathToFileURL(path.join(ROOT, "physics.html")).href, { waitUntil: "load" });
  chk("a page opened from the disk has no button that could not work", (await q.locator(".theme-btn").count()) === 1 && (await q.locator(".find-btn").count()) === 0,
    `${await q.locator(".find-btn").count()} buttons`);
  await q.close();
}

/* ── On a phone ───────────────────────────────────────────────────────── */
{
  const { ctx, p } = await reader({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true });
  const bad = [];
  for (const l of LANGS) {
    await go(p, "experiments/gas.html");
    await lang(p, l);
    await p.locator(".find-btn").click();
    await p.locator(".find input").fill({ en: "light", ko: "빛", zh: "光" }[l]);
    await heard(p, "8");
    const at = await p.evaluate(() => { const box = document.querySelector(".find").getBoundingClientRect(), list = document.querySelector(".find-list");
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, wide: list.scrollWidth - list.clientWidth, long: list.scrollHeight > list.clientHeight,
        text: parseFloat(getComputedStyle(document.querySelector(".find input")).fontSize), w: document.documentElement.clientWidth }; });
    if (at.left < 0 || at.right > at.w || at.top < 0 || at.bottom > 640 || at.wide > 0 || !at.long || at.text < 16) bad.push(`${l}: ${JSON.stringify(at)}`);
    await p.locator(".find .secondary").click();
  }
  // Under 16 px a phone zooms the page in on the field, and leaves it there.
  chk("on the smallest phone the box fits, its list scrolls by itself and its letters are 16 px", bad.length === 0, bad.join("; "));
  await ctx.close();
}

await finish("finding an experiment");
