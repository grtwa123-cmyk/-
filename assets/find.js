/*
 * Finding an experiment, from any page.
 *
 * A button in the bar, and a box that opens under it. What is looked through is
 * the whole dictionary, the catalogue and the list of what each page says, and
 * none of that is fetched until the box is opened: a page nobody searches from
 * pays for this file and no more. How a word is looked for, in three languages
 * and while a syllable is still being typed, is in assets/index/search.js.
 *
 * What is found is shown on the same cards as on the hubs.
 */
(() => {
  // Opened straight from the disk a page may load neither modules nor data.
  if (location.protocol === "file:") return;

  const SHOWN = 8;
  const HERE = document.currentScript.src.replace(/[^/]*$/, "");
  const ROOT = new URL("..", HERE).href;
  const GLASS = '<circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2L14 14"/>';

  const t = (key) => window.i18n.t(key) || "";
  const make = (tag, props, ...inside) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...inside);
    return e;
  };

  /* ── What is looked through ───────────────────────────────────────── */

  const books = {};

  /** Everything the search needs, in the language the page is in now. */
  function book() {
    const lang = window.i18n.getLang();
    return (books[lang] = books[lang] || Promise.all([
      import(`${HERE}index/search.js`), import(`${HERE}index/cards.js`), import(`${HERE}index/experiments.js`),
      fetch(`${ROOT}i18n/pages/manifest.json`).then((r) => r.json()), window.i18n.whole(),
    ]).then(([{ buildIndex, search }, { dress }, { EXPERIMENTS: experiments }, { pages, shared }, dict]) => {
      const index = buildIndex({ experiments, pages, shared, dict });
      return { dress, find: (query) => search(index, query) };
    }).catch((err) => { delete books[lang]; throw err; }));
  }

  /* ── The box ──────────────────────────────────────────────────────── */

  const field = make("input", { type: "search", autocomplete: "off", spellcheck: false });
  const close = make("button", { type: "button", className: "secondary", onclick: () => box.close() });
  const news = make("p", { className: "find-news" });
  const list = make("div", { className: "find-list" });
  const box = make("dialog", { className: "find" }, make("form", {}, field, close), news, list);
  news.setAttribute("role", "status");

  /** A text with some of it marked, given as [from, to) in order. */
  function marked(text, places) {
    const out = [];
    let at = 0;
    for (const [from, to] of places) {
      if (from < at) continue;
      out.push(text.slice(at, from), make("mark", { textContent: text.slice(from, to) }));
      at = to;
    }
    return [...out, text.slice(at)];
  }

  function card({ exp, title, line, inTitle, inLine }) {
    const a = make("a", { className: "card", href: ROOT + exp.url },
      make("h3", {}, ...marked(title, inTitle)), make("p", {}, ...marked(line, inLine)),
      make("p", { className: "card-meta" }, make("span", { textContent: t(`category${exp.cat}`) })));
    Object.assign(a.dataset, { subject: exp.cat.toLowerCase(), motif: exp.motif, tasks: exp.tasks });
    return a;
  }

  // Several may be waiting for the same book. They go on in the order they were
  // asked, so what is shown in the end is what was typed last.
  async function look() {
    const query = field.value.trim();
    news.textContent = t(query ? "wallLoading" : "findHint");
    const ready = await book().catch(console.error);
    const hits = ready && query ? ready.find(query) : [];
    const said = !ready ? "findFail" : !query ? "findHint"
      : !hits.length ? "findNone" : hits.length > SHOWN ? "findSome" : "findCount";
    news.textContent = t(said).replace("{n}", hits.length).replace("{m}", SHOWN);
    list.replaceChildren(...hits.slice(0, SHOWN).map(card));
    list.scrollTop = 0;
    if (ready) ready.dress();
  }

  function open() {
    box.setAttribute("aria-label", t("findTitle"));
    field.setAttribute("aria-label", t("findTitle"));
    field.placeholder = t("findTitle");
    close.textContent = t("findClose");
    if (!box.isConnected) document.body.append(box);
    box.showModal();
    field.select();
    look();
  }

  // Hangul is looked for as each letter arrives. What a Chinese keyboard shows
  // until a word is chosen is its spelling, and that is no word to look for.
  field.addEventListener("input", (ev) => { if (!ev.isComposing || window.i18n.getLang() === "ko") look(); });
  field.addEventListener("compositionend", look);
  box.querySelector("form").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (list.firstChild) list.firstChild.click();
  });
  box.addEventListener("keydown", (ev) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[ev.key], stops = [field, ...list.children];
    const at = stops.indexOf(document.activeElement);
    if (!step || ev.isComposing || at < 0) return;
    ev.preventDefault();
    stops[Math.min(Math.max(at + step, 0), stops.length - 1)].focus();
  });
  // A press beside the box lands on the dialog itself.
  box.addEventListener("click", (ev) => { if (ev.target === box) box.close(); });

  /* ── The button ───────────────────────────────────────────────────── */

  const icon = make("span", { className: "theme-icon", innerHTML: window.Theme.icon(GLASS) });
  icon.setAttribute("aria-hidden", "true");
  const word = make("span", { className: "find-word", textContent: "Find" });
  const button = make("button", { type: "button", className: "find-btn", onclick: open }, icon, word);
  const name = () => {
    word.textContent = t("findOpen") || "Find";
    button.setAttribute("aria-label", t("findTitle") || "Find an experiment");
  };
  name();
  document.addEventListener("langchange", name);
  document.querySelector(".hub-tabs").after(button);
})();
