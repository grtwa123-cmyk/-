/**
 * Looking for an experiment by what a reader would call it.
 *
 * What is looked through is what the pages already say: the title, the sentence
 * under it, the notes, the questions and the labels. So "Chernobyl" finds the
 * reactor, and a note that is worded again is found by its new words with nobody
 * having to remember to. That was not enough: for 139 of 378 words a Korean pupil
 * might type, the right page was not among the first three, because the page on
 * epidemics never says flu, nor the one on cells battery. So what else a thing is
 * called is written down beside it, in the dictionaries under <x>Words next to
 * <x>Title. Only what the page really shows: there is no transistor here, and
 * whoever asks for one is told so.
 *
 * Korean is typed a letter at a time. On the way to 도플러 the field holds 도,
 * 돞, 도프, 도플 and 도플ㄹ, and a search for whole syllables goes blank at every
 * second key; on the way to 포물선 it holds 폼, which finds formaldehyde among the
 * molecules and loses the parabola. So a title is looked for by the keys as well:
 * ㄷㅗㅍㅡㄹㄹ is where ㄷㅗㅍㅡㄹㄹㅓ begins. And consonants alone, ㄷㅍㄹ, are taken
 * as the first letters of a title, the way a phone book is searched there.
 *
 * 태양전지 is 태양 전지 and half-life is half life, so spaces and hyphens in a
 * text do not count; but a word found across one has to begin where a word does
 * and, in Latin letters, to end where one does. Without that "solar" was found
 * in "so larger" and 유전, a gene, in 비공유 전자쌍, a lone pair. Several words
 * have to be there all of them.
 *
 * No DOM and nothing imported, so that tests/find.test.mjs can put its questions
 * to it straight.
 */

/* ── Letters ───────────────────────────────────────────────────────── */

const INITIAL = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
// In the order of the syllable blocks, each as the keys that are pressed for it.
const VOWEL = "ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅗㅏ ㅗㅐ ㅗㅣ ㅛ ㅜ ㅜㅓ ㅜㅔ ㅜㅣ ㅠ ㅡ ㅡㅣ ㅣ".split(" ");
const FINAL = ["", ..."ㄱ ㄲ ㄱㅅ ㄴ ㄴㅈ ㄴㅎ ㄷ ㄹ ㄹㄱ ㄹㅁ ㄹㅂ ㄹㅅ ㄹㅌ ㄹㅍ ㄹㅎ ㅁ ㅂ ㅂㅅ ㅅ ㅆ ㅇ ㅈ ㅊ ㅋ ㅌ ㅍ ㅎ".split(" ")];
// Two consonants typed in a row leave the keyboard as one of these.
const PAIR = { ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ" };

/** Where a syllable is among all there are, or -1 for any other character. */
const syllable = (c) => { const n = c.charCodeAt(0) - 0xac00; return n >= 0 && n < 11172 ? n : -1; };

/** The keys pressed for one character. */
function keys(c) {
  const n = syllable(c);
  if (n < 0) return PAIR[c] || c;
  return INITIAL[Math.floor(n / 588)] + VOWEL[Math.floor((n % 588) / 28)] + FINAL[n % 28];
}

const first = (c) => { const n = syllable(c); return n < 0 ? c : INITIAL[Math.floor(n / 588)]; };

const spelt = (text) => Array.from(text, keys).join("");

// Small and raised figures are figures, R₀ is R0, and a capital is a letter. The
// consonants on their own stay what the keyboard makes of them.
const plain = (c) => (/[\u3130-\u318f]/.test(c) ? c : c.normalize("NFKC").toLowerCase());
// What a text is looked through without.
const GAP = /[\s\-\u2010-\u2015'’·]/;
/** A word as it is looked for in each reading of a text. */
const ASKED = { whole: (term) => term, typed: spelt, initials: spelt };

/**
 * A text in three readings: as it is, as the keys pressed for it, and as first
 * letters. Each with the place in the text that every one of its letters is from.
 */
function field(text, weight) {
  const whole = { low: "", at: [] };
  for (let i = 0; i < text.length; i++) {
    if (GAP.test(text[i])) continue;
    for (const c of plain(text[i])) { whole.low += c; whole.at.push(i); }
  }
  const reading = (of) => {
    const out = { low: "", at: [] };
    for (let k = 0; k < whole.low.length; k++) {
      for (const c of of(whole.low[k])) { out.low += c; out.at.push(whole.at[k]); }
    }
    return out;
  };
  let typed, initials;
  return {
    text, weight, whole,
    get typed() { return (typed = typed || reading(keys)); },
    get initials() { return (initials = initials || reading(first)); },
  };
}

const letter = (c) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
const latin = (c) => c !== undefined && /[a-z0-9]/i.test(c);

/**
 * Where a word is in a text, and how much of the text's own word it is: all of
 * pH in "pH 7" and two letters of thirteen in "photoelectric". In the middle of
 * a word counts for half, 물 in 포물선 being no water. The best place of them
 * all, or null.
 */
function place(f, term, way) {
  const { text, [way]: { low, at } } = f, want = ASKED[way](term);
  let best = null;
  for (let i = low.indexOf(want); i >= 0; i = low.indexOf(want, i + 1)) {
    const from = at[i], to = at[i + want.length - 1] + 1;
    if (i > 0 && at[i - 1] === from) continue;            // the middle of a syllable
    let a = from, b = to;
    while (letter(text[a - 1])) a -= 1;
    while (letter(text[b])) b += 1;
    if (GAP.test(text.slice(from, to)) && (a < from || (latin(text[to - 1]) && latin(text[to])))) continue;
    const share = ((to - from) / (b - a)) * (a === from ? 1 : 0.5);
    if (!best || share > best.share) best = { from, to, share };
  }
  return best;
}

/* ── What there is to look through ─────────────────────────────────── */

const TITLE = 100, NAME = 60, SENTENCE = 30, PROSE = 10, LABEL = 4;

const nameOf = (e) => e.url.replace(/^.*\/|\.html$/g, "");
const beside = (e, what) => e.titleKey.replace(/Title$/, what);

/**
 * @param experiments the catalogue
 * @param pages       which dictionary keys each page carries (i18n/pages/manifest.json)
 * @param shared      the ones that belong to the site and not to a page
 * @param dict        the whole dictionary of one language
 */
export function buildIndex({ experiments, pages, shared, dict }) {
  // A page carries the titles of the ones it links to, which are not its own.
  const passed = new Set([...shared, ...experiments.flatMap((e) => [e.titleKey, beside(e, "Desc")])]);
  // What more than two pages say, "Pause" or "half", says nothing about any.
  const on = {};
  for (const e of experiments) for (const k of pages[nameOf(e)]) on[k] = (on[k] || 0) + 1;

  return experiments.map((exp) => {
    const own = pages[nameOf(exp)].filter((k) => !passed.has(k) && on[k] <= 2 && !/^link[A-Z]|PageTitle$/.test(k));
    return { exp, fields: [
      field(dict[exp.titleKey], TITLE), field(dict[beside(exp, "Desc")], SENTENCE),
      // The name of the file, for "diode" on a page that is not in English.
      field(`${nameOf(exp)} ${dict[beside(exp, "Words")] || ""}`, NAME),
      ...own.map((k) => dict[k].replace(/<[^>]*>/g, "").replace(/\{\w+\}/g, "…"))
        .map((text) => field(text, /[.?!。？！]$/.test(text) ? PROSE : LABEL)),
    ] };
  });
}

/* ── Looking ───────────────────────────────────────────────────────── */

/**
 * How well one experiment answers, or null. `ways` are the readings a word may
 * be found in, each with the least a field has to weigh to be looked at so.
 */
function weigh({ exp, fields }, terms, ways) {
  let score = 0, hard = null;
  for (const term of terms) {
    let best = null, many = 0;
    for (const [way, least] of ways) {
      for (const f of fields) {
        const at = f.weight >= least && place(f, term, way);
        if (!at) continue;
        many += 1;
        // A title that begins with it is what a word half typed is most likely to be.
        const worth = (f.weight * at.share + (f.weight === TITLE && at.from === 0 ? 20 : 0)) * (way === "typed" ? 0.5 : 1);
        if (!best || worth > best.worth) best = { f, term, worth };
      }
    }
    if (!best) return null;
    score += best.worth + Math.min(many, 6);
    // Of several words the one that is hardest to find here is the one to show.
    if (!hard || best.worth < hard.worth) hard = best;
  }
  return { exp, fields, score, hard };
}

/** The sentence that a place in a text is in, begun later if the place is far into it. */
function sentence(text, from) {
  const ends = [...text.matchAll(/[.?!](?=\s)|[。？！]/g)].map((m) => m.index + 1);
  const begin = ends.filter((i) => i <= from).pop() || 0, end = ends.find((i) => i > from) || text.length;
  if (from - begin <= 60) return text.slice(begin, end).trim();
  const word = text.indexOf(" ", from - 45);
  return `…${text.slice(word >= 0 && word < from ? word + 1 : from - 25, end)}`;
}

const singular = (term) => term.replace(/ies$/, "y").replace(/([sx]|[cs]h)es$/, "$1").replace(/([^s])s$/, "$1");

/**
 * The experiments that answer, best first: { exp, title, line } with the places
 * to mark in either as [from, to). The line is the sentence that has the word, out
 * of what the page is about if it is there, and otherwise out of its notes.
 */
export function search(index, query) {
  const terms = Array.from(query.normalize("NFC"), plain).join("").split(/\s+/)
    .map((term) => term.replace(new RegExp(GAP, "g"), "")).filter(Boolean);
  if (!terms.length) return [];
  const letters = [...terms.join("")].every((c) => INITIAL.includes(c) || c in PAIR);
  const tries = letters ? [[terms, [["initials", TITLE]]]] : [
    [terms, [["whole", 0], ["typed", NAME]]],
    [terms.map(singular), [["whole", 0]]],
    [terms, [["typed", 0]]],
  ];
  for (const [asked, ways] of tries) {
    const hits = index.map((entry) => weigh(entry, asked, ways)).filter(Boolean);
    if (!hits.length) continue;
    const spot = (f, term) => ways.reduce((at, [way]) => at || place(f, term, way), null);
    const marks = (text) => asked.map((term) => spot(field(text), term)).filter(Boolean)
      .map(({ from, to }) => [from, to]).sort((a, b) => a[0] - b[0]);
    return hits.sort((a, b) => b.score - a.score).map(({ exp, fields: [title, about], hard: { f, term } }) => {
      const from = f.weight === PROSE ? f : about, at = spot(from, term);
      const line = sentence(from.text, at ? at.from : 0);
      return { exp, title: title.text, line, inTitle: marks(title.text), inLine: marks(line) };
    });
  }
  return [];
}
