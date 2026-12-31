#!/usr/bin/env node
/**
 * Where to go next: the links from each experiment to the ones it has to do with.
 *
 * Forty-four pages used to end at their last formula. The galvanic cell's notes
 * said "that is what the electrolysis page is for" and there was no way there
 * but back to the front and down the list.
 *
 * What is written down is pairs, not a list per page, so that a link always
 * goes both ways and says the same thing at either end. The sentence for a pair
 * is in the dictionaries under link<A><B>, in the order the pair is in here, and
 * is about the two of them: it has to read as well from one page as from the
 * other. A page shows its pairs in the order they stand in, so what is next door
 * comes before what is only surprising.
 *
 * This writes them into the pages as markup, for a crawler and for a reader with
 * scripts off, like the cards on the hubs. It also stamps the hubs' cards with
 * the drawing and the number of questions that assets/index/cards.js needs, so
 * that a page of links does not have to load the whole catalogue to draw them.
 *
 *     node tools/build-links.mjs
 *
 * Run it after adding an experiment, a pair or a question. tests/smoke.mjs holds
 * the pages to what this would write, wants two to four links on every page, and
 * wants a way from every experiment to every other.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { pathToFileURL } from "node:url";
import { EXPERIMENTS } from "../assets/index/experiments.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const HUBS = { Physics: "physics.html", Chemistry: "chemistry.html", Biology: "biology.html" };

export const PAIRS = [
  // Next door: the same subject, one step on.
  ["projectile", "cannon"], ["projectile", "impact"], ["cannon", "orbit"],
  ["orbit", "solarsystem"], ["orbit", "solar"], ["solar", "solarsystem"], ["solar", "blackhole"],
  ["refraction", "lens"], ["wave", "doppler"], ["wave", "diffraction"],
  ["refraction", "diffraction"], ["wave", "string"], ["string", "resonance"],
  ["resonance", "pendulum"], ["pendulum", "impact"], ["diffraction", "photoelectric"],
  ["photoelectric", "spectra"], ["spectra", "atom"], ["atom", "molecule"], ["atom", "decay"],
  ["decay", "reactor"], ["reactor", "generator"], ["generator", "circuit"], ["circuit", "diode"],
  ["diode", "semiconductor"], ["crystal", "molecule"], ["crystal", "phases"], ["phases", "gas"],
  ["gas", "kinetics"], ["kinetics", "equilibrium"], ["redox", "electrolysis"],
  ["equilibrium", "redox"], ["equilibrium", "titration"], ["redox", "titration"],
  ["electrolysis", "molecule"], ["gas", "diffusion"], ["kinetics", "enzyme"],
  ["dna", "expression"], ["dna", "coalescent"], ["coalescent", "selection"],
  ["selection", "lotka"], ["lotka", "epidemic"], ["heart", "neuron"], ["neuron", "diffusion"],
  ["diffusion", "chemotaxis"], ["expression", "enzyme"], ["semiconductor", "crystal"],
  ["photoelectric", "diode"],

  // Farther off: the same idea where nobody would look for it.
  ["blackhole", "lens"], ["blackhole", "doppler"], ["orbit", "doppler"], ["spectra", "string"],
  ["spectra", "solarsystem"], ["generator", "semiconductor"], ["circuit", "neuron"],
  ["gas", "impact"], ["molecule", "dna"], ["decay", "expression"], ["reactor", "epidemic"],
  ["coalescent", "epidemic"], ["epidemic", "heart"], ["wave", "heart"], ["lotka", "pendulum"],
  ["chemotaxis", "expression"], ["diffusion", "turing"], ["heart", "turing"], ["lotka", "turing"],
];

export const nameOf = (e) => path.basename(e.url, ".html");
const byName = new Map(EXPERIMENTS.map((e) => [nameOf(e), e]));
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** What a page links to, in order: the experiment, and the key of the sentence. */
export const linksOf = (page) => PAIRS.filter((p) => p.includes(page)).map((p) => ({
  to: byName.get(p[0] === page ? p[1] : p[0]),
  why: `link${cap(p[0])}${cap(p[1])}`,
}));

const text = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The section as it stands in a page, `pad` spaces in. */
export function section(page, en, pad) {
  const say = (tag, key) => `<${tag} data-i18n="${key}">${text(en[key])}</${tag}>`;
  const cards = linksOf(page).map(({ to, why }) => [
    `    <a class="card" href="${nameOf(to)}.html" ${stamp(to)}>`,
    `      ${say("h3", to.titleKey)}`,
    `      ${say("p", why)}`,
    `      <p class="card-meta">${say("span", `category${to.cat}`)}</p>`,
    "    </a>",
  ].join("\n"));
  return [
    '<section class="onward" id="onward" aria-labelledby="onward-title">',
    `  <h2 id="onward-title" tabindex="-1" data-i18n="onwardTitle">${text(en.onwardTitle)}</h2>`,
    '  <div class="card-grid">',
    ...cards,
    "  </div>",
    "</section>",
  ].join("\n").replace(/^/gm, " ".repeat(pad));
}

/** What the stylesheet and assets/index/cards.js need to know of a card's experiment. */
export const stamp = (e) => `data-subject="${e.cat.toLowerCase()}" data-motif="${e.motif}" data-tasks="${e.tasks}"`;

export const SECTION = /^ *<section class="onward"[\s\S]*?\n *<\/section>\n/m;

/** A page with its section in it: over the old one, or at the foot of its column. */
export function withLinks(html, page, en) {
  const old = html.match(SECTION);
  if (old) return html.replace(SECTION, () => `${section(page, en, old[0].search(/\S/))}\n`);
  // The two pages whose scene fills the window have one column of text, and it
  // is a section of its own inside <main>.
  const foot = html.includes("scene-side") ? /\n    <\/section>\n  <\/main>/ : /\n    <\/main>/;
  if (!foot.test(html)) throw new Error(`${page}: nowhere to put the links`);
  return html.replace(foot, (end) => `\n\n${section(page, en, 6)}${end}`);
}

/** A hub with every card stamped. */
export const withStamps = (html) => html.replace(
  /(<a class="card" href="(experiments\/[a-z0-9]+\.html)")[^>]*>/g,
  (_, head, url) => `${head} ${stamp(EXPERIMENTS.find((e) => e.url === url))}>`);

export function english() {
  let en;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "i18n/en.js"), "utf8"),
    { window: { i18nRegister: (_, d) => { en = d; } } });
  return en;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const en = english();
  let changed = 0;
  const write = (rel, make) => {
    const file = path.join(ROOT, rel), before = fs.readFileSync(file, "utf8"), after = make(before);
    if (after !== before) { fs.writeFileSync(file, after); changed += 1; }
  };
  for (const e of EXPERIMENTS) write(e.url, (html) => withLinks(html, nameOf(e), en));
  for (const hub of Object.values(HUBS)) write(hub, withStamps);
  console.log(`${PAIRS.length} pairs, ${EXPERIMENTS.length} pages and ${Object.keys(HUBS).length} hubs, ${changed} changed`);
}
