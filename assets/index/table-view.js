/*
 * The plain view.
 *
 * The curved wall is the front door, but it costs a WebGL context, two CDN
 * downloads and a drag gesture before you can read a single title. This is
 * the other option: one ordinary table of every experiment, filterable by
 * subject, keyboard-navigable, and readable by anything that can render HTML.
 *
 * It imports the catalogue and the drawings and nothing else — no Three.js,
 * no gsap, no WebGL — which is why it can also stand in when the CDN is
 * unreachable.
 */

import { EXPERIMENTS, PLATE } from "./experiments.js";
import { drawPlate } from "./motifs.js";

const CATS = ["Physics", "Chemistry", "Biology"];

const METHOD_KEY = {
  measured: "methodMeasured", integrated: "methodIntegrated", solved: "methodSolved",
  formula: "methodFormula", model: "methodModel", illustrated: "methodIllustrated",
};

/*
 * A marker beside each method label. The shape carries the distinction, so
 * the column reads the same to a reader who cannot tell the colours of six
 * pills apart: a filled dot for a measurement, an integral sign for something
 * stepped forward in time, an approximation sign for a numerical solve, an
 * equals sign for a closed form, a solid diamond for a built structure, an
 * empty circle for an illustration.
 *
 * Every glyph here is one upstream Pretendard actually has, and
 * tests/fonts.test.mjs walks the rendered table and fails on one that is not.
 * That walk reads textContent, which is also why these live in a <span> and
 * not a CSS ::before — a pseudo-element's glyph is invisible to it, and the
 * theme toggle already shipped two missing icons that way once.
 */
const METHOD_MARK = {
  measured: "●", integrated: "∫", solved: "≈",
  formula: "=", model: "◆", illustrated: "○",
};

const CAT_KEY = {
  Physics: "categoryPhysics",
  Chemistry: "categoryChemistry",
  Biology: "categoryBiology",
};

const tr = (key, fallback = "") => (window.i18n && window.i18n.t(key)) || fallback;

/*
 * The order the legend lists them in: most of the site first, least of it
 * last. `formula` has no pages at the moment and the legend leaves it out
 * rather than printing a category with nothing in it — add one and it
 * reappears on its own.
 */
const METHOD_ORDER = ["measured", "integrated", "solved", "formula", "model", "illustrated"];

/** An element with a class and some children, which is most of what this does. */
function make(tag, className, ...children) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.append(...children.filter(Boolean));
  return el;
}

/** A badge's shape marker: decorative, so the label is what gets read out. */
function mark(glyph) {
  const s = make("span", "method-mark", glyph || "");
  s.setAttribute("aria-hidden", "true");
  return s;
}

let filter = "All";
let root = null;
let plates = [];
let undo = null;     // has the record back, from when it is cleared until it is written in again

function buildFilters() {
  const bar = make("div", "tv-filters");
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", tr("tvFilterLabel", "Filter by subject"));
  for (const cat of ["All", ...CATS]) {
    const n = cat === "All" ? EXPERIMENTS.length : EXPERIMENTS.filter((e) => e.cat === cat).length;
    const b = make("button", "tv-filter" + (cat === filter ? " active" : ""),
      make("span", "", cat === "All" ? tr("tvAll", "All") : tr(CAT_KEY[cat], cat)),
      " ", make("small", "", String(n)));
    b.type = "button";
    b.dataset.cat = cat;
    b.setAttribute("aria-pressed", String(cat === filter));
    b.addEventListener("click", () => {
      filter = cat;
      render();
      // The buttons are built again with the table, so put the focus back on
      // the one that was pressed rather than dropping it to the page.
      root.querySelector(`.tv-filter[data-cat="${cat}"]`).focus();
    });
    bar.append(b);
  }
  return bar;
}

/**
 * How much of what the pages give to try has been done, for a reader who has
 * done some of it. Anyone else is not told about a record they do not have.
 */
function buildTally() {
  const done = EXPERIMENTS.reduce((n, e) => n + window.Tried.count(e.url, e.tasks), 0);
  if (done) undo = null;
  else if (!undo) return null;
  const all = EXPERIMENTS.reduce((n, e) => n + e.tasks, 0);
  const b = make("button", "text-btn", tr(done ? "triedClear" : "triedBack"));
  b.type = "button";
  b.addEventListener("click", () => {
    if (done) undo = window.Tried.clear(); else undo();
    render();
    root.querySelector(".tv-tally button").focus();
  });
  // The keyboard is on the button, so what it is about is read out with it.
  const said = make("span", "", done
    ? tr("triedSum").replace("{a}", done).replace("{b}", all) : tr("triedGone"));
  said.id = "tv-tally";
  b.setAttribute("aria-describedby", said.id);
  return make("p", "tv-tally", said, " ", b);
}

function buildRow(e) {
  const plate = make("canvas", "tv-plate");
  plate.style.background = PLATE[e.cat];
  plate.setAttribute("aria-hidden", "true");
  plates.push([plate, e.motif]);

  const subject = tr(CAT_KEY[e.cat], e.cat);
  const method = tr(METHOD_KEY[e.method], e.method);

  // The whole row is clickable, but the anchor is what carries the
  // semantics — keyboard and screen readers get a real link, not a
  // click handler bolted onto a <tr>.
  // Its English is in the markup, for a day when no dictionary can be had.
  const link = make("a", "tv-link", tr(e.titleKey, document.querySelector(`#wallLinks a[href="${e.url}"]`).textContent));
  link.href = e.url;
  const done = window.Tried.mark(e.url, e.tasks);
  // A phone has no room for the two columns to the right, so they are said
  // again under the title there and hidden here.
  const meta = make("div", "tv-meta", `${subject} · ${method}`);
  meta.setAttribute("aria-hidden", "true");
  const name = make("td", "tv-name", make("div", "tv-exp", plate, make("div", "",
    link, done && make("span", "tv-tried", done), meta,
    make("div", "tv-desc", tr(e.titleKey.replace(/Title$/, "Desc"), " ")))));

  // How the page produces its numbers, and whether a suite checks it.
  const tag = make("span", "method-tag", mark(METHOD_MARK[e.method]), method);
  tag.dataset.method = e.method;
  tag.title = tr(METHOD_KEY[e.method] + "Why");
  const how = make("td", "tv-method", tag);
  if (e.verified) {
    const v = make("span", "method-verified", mark("✓"), tr("methodVerified", "Verified"));
    v.title = tr("methodVerifiedWhy");
    how.append(v);
  }

  const row = make("tr", "", name, make("td", "tv-cat", subject), how);
  row.addEventListener("click", (ev) => {
    if (ev.target.closest("a")) return;      // let the real link win
    location.href = e.url;
  });
  return row;
}

function buildTable() {
  const head = make("tr", "",
    make("th", "", tr("tvColExperiment", "Experiment")),
    make("th", "tv-cat", tr("tvColCategory", "Subject")),
    make("th", "tv-method", tr("tvColMethod", "Numbers")));
  for (const th of head.children) th.scope = "col";
  return make("table", "tv-table", make("thead", "", head),
    make("tbody", "", ...EXPERIMENTS
      .filter((e) => filter === "All" || e.cat === filter).map(buildRow)));
}

/*
 * What the marks in the method column mean, spelled out on the page.
 *
 * They already carried an explanation, in a `title` tooltip — which is to say
 * they carried one for readers with a mouse and nobody else. A tooltip never
 * opens on a touchscreen, so on a phone they were six words with no way to
 * find out what any of them claimed.
 *
 * The counts are taken from the catalogue rather than written down, so the
 * legend cannot come to disagree with the table above it, and a method with
 * no pages simply does not appear.
 */
function buildLegend() {
  const tally = {};
  for (const e of EXPERIMENTS) tally[e.method] = (tally[e.method] || 0) + 1;

  const dl = make("dl", "");
  const row = (glyph, label, count, why) => {
    dl.append(
      make("dt", "", mark(glyph), label, " ", make("span", "tv-legend-n", String(count))),
      make("dd", "", why));
  };
  for (const m of METHOD_ORDER) {
    if (!tally[m]) continue;
    row(METHOD_MARK[m], tr(METHOD_KEY[m], m), tally[m], tr(METHOD_KEY[m] + "Why"));
  }
  // Verified is not a method but a second, independent claim, so it comes
  // after them and is counted the same way the rows are marked.
  row("✓", tr("methodVerified", "Verified"),
    EXPERIMENTS.filter((e) => e.verified).length, tr("methodVerifiedWhy"));

  // What the marks are for, said where they are explained rather than between
  // the reader and the list.
  return make("section", "tv-legend",
    make("h2", "", tr("methodLegend", "How the numbers are produced")),
    make("p", "tv-principle", tr("tvPrinciple")), dl);
}

const paint = () => { for (const [canvas, motif] of plates) drawPlate(canvas, motif); };

function render() {
  plates = [];
  root.replaceChildren(
    make("header", "tv-head",
      make("h2", "", tr("tvHeading", "Every experiment")),
      make("p", "", tr("indexTagline"))),
    ...[buildFilters(), buildTally(), buildTable(), buildLegend()].filter(Boolean));
  paint();
}

/**
 * Mount the plain view into `el` and keep it in step with the language.
 *
 * Not before there is one. Drawn while the dictionary was on its way, it said
 * projectileTitle, pendulumTitle, waveTitle down forty-four rows. ready() is also
 * over when no dictionary is to be had, and then it is drawn in English.
 */
export async function mountTable(el) {
  root = el;
  if (window.i18n) await window.i18n.ready();
  render();
  for (const kind of ["langchange", "tried"]) document.addEventListener(kind, render);
  addEventListener("resize", paint);
}
