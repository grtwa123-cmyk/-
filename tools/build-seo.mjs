/*
 * Regenerate sitemap.xml and the social card.
 *
 *     node tools/build-seo.mjs
 *
 * Both are derived from assets/index/experiments.js rather than written by
 * hand, because a catalogue that grows and a sitemap that does not is the
 * normal way these end up lying. tests/smoke.mjs fails if they drift, so this
 * is the thing to run when it does.
 *
 * The card is a raster image because the social crawlers do not render SVG.
 * It is
 * drawn by the site's own motif glyphs, so it cannot show experiments the
 * catalogue no longer has.
 */

import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = "https://grtwa123-cmyk.github.io/-";

const { EXPERIMENTS, PLATE } = await import(
  pathToFileURL(path.join(ROOT, "assets/index/experiments.js")).href
);

// ── sitemap.xml ───────────────────────────────────────────────────────────
const pages = ["", "physics.html", "chemistry.html", "biology.html",
  ...EXPERIMENTS.map((e) => e.url)];

const today = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemap.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url>
    <loc>${SITE}/${p}</loc>
    <lastmod>${today}</lastmod>
    <priority>${p === "" ? "1.0" : p.includes("/") ? "0.7" : "0.8"}</priority>
  </url>`).join("\n")}
</urlset>
`.replace("www.sitemap.org", "www.sitemaps.org");

fs.writeFileSync(path.join(ROOT, "sitemap.xml"), sitemap);
console.log(`sitemap.xml — ${pages.length} URLs`);

// ── robots.txt ────────────────────────────────────────────────────────────
fs.writeFileSync(path.join(ROOT, "robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log("robots.txt");

// ── every place that states how many experiments there are ────────────────
// Six sentences across three files open by counting the catalogue. All six
// were written by hand and all six went stale the moment it grew: the
// epidemic page made it 37 while the meta tags said 36, the README said 36
// twice, package.json said 36 and the social card — a number baked into a
// JPEG, where no check can read it — said 32. Nothing noticed, because
// nothing was looking.
//
// So the count is generated, from the same array the sitemap comes from.
// Each site is a pattern with the digits as the only variable part, and the
// expected number of hits is declared so that a reworded sentence stops the
// build rather than quietly going unwritten. tests/smoke.mjs fails if any
// file on disk disagrees with the catalogue.
const COUNTED = [
  ["index.html",
   /(<meta (?:name|property)="(?:[a-z:]*)description" content=")\d+( physics, chemistry and biology)/g, 3],
  ["package.json",
   /("description": "Browser-based science sandbox: )\d+( hands-on)/g, 1],
  ["README.md", /(\*\*)\d+( hands-on physics)/g, 1],
  ["README.md", /(anchor links to all )\d+( experiments)/g, 1],
  ["README.md", /(badge\/experiments-)\d+(-)/g, 1],
];

{
  const touched = new Map();
  for (const [file, re, want] of COUNTED) {
    const abs = path.join(ROOT, file);
    const before = touched.get(file) ?? fs.readFileSync(abs, "utf8");
    const hits = (before.match(re) || []).length;
    if (hits !== want) {
      console.error(`${file}: expected ${want} counted phrase(s) for ${re}, found ${hits}`
        + " — the pattern in tools/build-seo.mjs no longer matches the file");
      process.exit(1);
    }
    touched.set(file, before.replace(re, `$1${EXPERIMENTS.length}$2`));
  }
  const changed = [];
  for (const [file, text] of touched) {
    const abs = path.join(ROOT, file);
    if (text !== fs.readFileSync(abs, "utf8")) { fs.writeFileSync(abs, text); changed.push(file); }
  }
  console.log(`the count says ${EXPERIMENTS.length} in ${touched.size} files`
    + `${changed.length ? ` (updated ${changed.join(", ")})` : ""}`);
}

// ── and how many are in each category ─────────────────────────────────────
// The same lesson one level down. README.md heads each category section with
// its own count, three more numbers nobody was going to remember: it said
// Chemistry (11) with twelve in the catalogue and Biology (5) with seven.
// They come from the same array now, and a renamed heading stops the build
// rather than going quietly stale.
{
  const file = "README.md";
  const abs = path.join(ROOT, file);
  let text = fs.readFileSync(abs, "utf8");
  const cats = {};
  for (const e of EXPERIMENTS) cats[e.cat] = (cats[e.cat] || 0) + 1;
  const shown = [];
  for (const [cat, n] of Object.entries(cats)) {
    const re = new RegExp(`(^### ${cat} \\()\\d+(\\))`, "m");
    if (!re.test(text)) {
      console.error(`${file}: no "### ${cat} (n)" heading to count into`
        + " — the pattern in tools/build-seo.mjs no longer matches the file");
      process.exit(1);
    }
    text = text.replace(re, `$1${n}$2`);
    shown.push(`${cat} ${n}`);
  }
  // And the table of badges, whose five counts still added up to thirty-six
  // when there were forty-three pages.
  const METHOD = { measured: "Measured", integrated: "Integrated", model: "Real data",
    solved: "Solved" };
  const rowless = EXPERIMENTS.filter((e) => !METHOD[e.method]);
  if (rowless.length) {
    console.error(`${file}: ${rowless[0].url} is badged "${rowless[0].method}", which has no row in the table of badges`);
    process.exit(1);
  }
  for (const [method, label] of Object.entries(METHOD)) {
    const re = new RegExp(`(^\\| \\*\\*${label}\\*\\* \\|.*\\| )\\d+( \\|$)`, "m");
    if (!re.test(text)) {
      console.error(`${file}: no "| **${label}** | … | n |" row to count into`);
      process.exit(1);
    }
    text = text.replace(re, `$1${EXPERIMENTS.filter((e) => e.method === method).length}$2`);
  }
  if (text !== fs.readFileSync(abs, "utf8")) fs.writeFileSync(abs, text);
  console.log(`per category: ${shown.join(", ")}`);
}

// ── The social card ───────────────────────────────────────────────────────
const chromiumPath = process.env.CHROMIUM_PATH;
if (!chromiumPath || !fs.existsSync(chromiumPath)) {
  console.error("CHROMIUM_PATH unset — skipping the social card.");
  process.exit(0);
}

const motifSrc = fs.readFileSync(path.join(ROOT, "assets/index/motifs.js"), "utf8");

/*
 * The card is a corner of the wall: plates in the three subjects' colours,
 * running off the edge on the right, and the name beside them. Dealt out from
 * the catalogue, so it cannot show an experiment that is not there or a colour
 * the site does not use.
 */
const seen = {}, total = {};
for (const e of EXPERIMENTS) total[e.cat] = (total[e.cat] || 0) + 1;
const shelf = EXPERIMENTS
  .map((e) => ({ e, at: ((seen[e.cat] = (seen[e.cat] || 0) + 1) - 0.5) / total[e.cat] }))
  .sort((a, b) => a.at - b.at)
  .slice(0, 20)
  .map(({ e }) => ({ motif: e.motif, plate: PLATE[e.cat] }));

const html = `<!doctype html><meta charset="utf-8">
<style>
  @font-face { font-family: Pretendard; font-weight: 45 920;
    src: url("assets/fonts/PretendardVariable.latin.woff2") format("woff2-variations"); }
  html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  body { background: #f4f5f3; color: #1b211f; font-family: Pretendard, system-ui, sans-serif; }
  canvas { position: absolute; inset: 0; }
  .text { position: absolute; left: 72px; top: 0; height: 630px; width: 480px;
          display: flex; flex-direction: column; justify-content: center; }
  h1 { margin: 0; font-size: 84px; line-height: 1.05; letter-spacing: -0.035em; font-weight: 700; }
  p { margin: 26px 0 0; font-size: 33px; line-height: 1.42; letter-spacing: -0.01em; color: #56615c; }
</style>
<canvas id="bg" width="1200" height="630"></canvas>
<div class="text">
  <h1>Science Lab</h1>
  <p>${EXPERIMENTS.length} physics, chemistry and biology experiments that run in your browser</p>
</div>
<script type="module">
${motifSrc.replace(/^export\s+/gm, "")}
const ctx = document.getElementById("bg").getContext("2d");
const shelf = ${JSON.stringify(shelf)};
const W = 168, H = 132, GAP = 14;
shelf.forEach(({ motif, plate }, i) => {
  const x = 604 + Math.floor(i / 5) * (W + GAP), y = -43 + (i % 5) * (H + GAP);
  ctx.fillStyle = plate;
  ctx.beginPath(); ctx.roundRect(x, y, W, H, 5); ctx.fill();
  drawMotif(ctx, motif, x + W / 2, y + H / 2, W / 3.8);
});
document.fonts.load("700 84px Pretendard").then(() => { window.__drawn = true; });
</script>`;

const tmp = path.join(ROOT, "og-card.tmp.html");
fs.writeFileSync(tmp, html);
try {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch({
    executablePath: chromiumPath,
    args: ["--no-sandbox", "--disable-dev-shm-usage",
           "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(pathToFileURL(tmp).href, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__drawn === true, { timeout: 15000 });
  // JPEG because the address is already in every page's meta tags, and in
  // whatever has cached them.
  await page.screenshot({ path: path.join(ROOT, "assets/og-cover.jpg"),
                          type: "jpeg", quality: 92 });
  await browser.close();
  const size = fs.statSync(path.join(ROOT, "assets/og-cover.jpg")).size;
  console.log(`assets/og-cover.jpg — 1200×630, ${(size / 1024).toFixed(0)} KB`);
} finally {
  fs.rmSync(tmp, { force: true });
}
