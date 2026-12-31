/**
 * One card of the wall, drawn on a canvas that Three.js takes as a texture.
 *
 * The subject, the title, and the experiment's own drawing in white on the
 * subject's colour, and once a reader has done some of what the page gives to
 * try, how many. That is the whole card. It used to be a pane of glass:
 * a two-colour gradient, a vignette, grain, a gloss line, a glow behind the
 * figure, an index number, two English tags and "OPEN →", forty-three times
 * over, and the one thing that tells an experiment from its neighbour, the
 * picture of what it does, was a third of the height and faint.
 */

import { PLATE } from "./experiments.js";
import { drawMotif } from "./motifs.js";

const CARD_W = 540;
const CARD_H = 652;
const CARD_R = 14;
const EDGE = 36;

// Pretendard first, for the reason given in styles.css: this file wraps the
// title by measuring it, so the face has to be the same one everywhere or the
// line count changes from machine to machine. Chinese has no Pretendard
// coverage and falls through to the system CJK faces.
const STACK = '"Pretendard Variable",Pretendard,system-ui,-apple-system,'
  + '"Segoe UI","Apple SD Gothic Neo","Noto Sans KR","Noto Sans SC","PingFang SC",'
  + '"Microsoft YaHei",sans-serif';
const titleFont = (px) => `650 ${px}px ${STACK}`;
const SUBJECT_FONT = `500 24px ${STACK}`;

const CAT_KEY = {
  Physics: "categoryPhysics",
  Chemistry: "categoryChemistry",
  Biology: "categoryBiology",
};

/**
 * Canvas text does not reflow when a webfont arrives — whatever face was
 * available at draw time is baked into the bitmap. Callers await this before
 * their first paint, and the wall repaints again if it resolves late.
 *
 * `text` is what the cards are about to draw, and passing it is what keeps the
 * request honest. Pretendard ships as two files split by unicode-range
 * (styles.css), and a face is fetched only when a character it declares is
 * used — but drawing into a canvas does not count as usage, so on this page
 * nothing would ask for either of them. Priming with a fixed sample instead
 * would have to contain a Hangul character to cover the Korean wall, and then
 * every English reader would pay 400 KB for a face their titles never touch.
 * Ask for the actual titles and each language fetches exactly its own halves.
 */
export function titleFontReady(text = "A") {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  return document.fonts.load(titleFont(50), text).catch(() => {});
}

export const CARD_SIZE = Object.freeze({ w: CARD_W, h: CARD_H });

/** `text` broken into lines no wider than `maxW` in the context's font. */
function linesOf(ctx, text, maxW) {
  // Split on spaces first; any single token wider than the card (Chinese
  // titles contain no spaces at all) falls back to character-level
  // wrapping so "理想气体与分子运动论" can't overflow the edge.
  const words = [];
  for (const w of (text || "").split(/\s+/)) {
    if (ctx.measureText(w).width <= maxW) { words.push(w); continue; }
    let chunk = "";
    for (const ch of w) {
      if (chunk && ctx.measureText(chunk + ch).width > maxW) { words.push(chunk); chunk = ch; }
      else chunk += ch;
    }
    if (chunk) words.push(chunk);
  }
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * @param {object} exp a row of the catalogue
 * @param {(key:string)=>string} t
 * @returns {HTMLCanvasElement}
 */
export function makeCard(exp, t) {
  const c = document.createElement("canvas");
  c.width = CARD_W;
  c.height = CARD_H;
  const x = c.getContext("2d");

  // Transparent outside the corners, so the page shows there.
  x.beginPath();
  x.roundRect(0, 0, CARD_W, CARD_H, CARD_R);
  x.fillStyle = PLATE[exp.cat];
  x.fill();

  x.textAlign = "left";
  x.textBaseline = "alphabetic";
  x.font = SUBJECT_FONT;
  x.fillStyle = "rgba(255, 255, 255, 0.82)";
  x.fillText(t(CAT_KEY[exp.cat]), EDGE, 62);
  x.textAlign = "right";
  x.fillText(window.Tried.mark(exp.url, exp.tasks), CARD_W - EDGE, 62);
  x.textAlign = "left";

  // Three lines at most: a longer title is set smaller, not taller, so the
  // drawing under it stands in the same place on every card.
  const title = t(exp.titleKey);
  let px = 50, lines;
  do {
    x.font = titleFont(px);
    lines = linesOf(x, title, CARD_W - EDGE * 2);
  } while (lines.length > 3 && (px -= 4) > 34);
  x.fillStyle = "#ffffff";
  lines.forEach((line, i) => x.fillText(line, EDGE, 126 + i * px * 1.16));

  // The figure spans three units by two and a bit, across the card's width.
  drawMotif(x, exp.motif, CARD_W / 2, 446, (CARD_W - EDGE * 2) / 3.15);
  return c;
}
