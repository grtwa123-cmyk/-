/*
 * Which of the things to try have been tried.
 *
 * Written by the box on an experiment's page (assets/try.js) and read wherever
 * experiments are listed. It is kept in the browser as { page: [question, …] },
 * a question being the key of its words, so that one that is moved about or
 * worded better is still the same question. Nothing leaves the machine.
 *
 * Where storage is shut off, or holds something else under this name, nothing
 * has been done yet. Whoever asks need not know why.
 *
 * A page is asked for by any address of it: "redox.html" on a card beside it,
 * "experiments/redox.html" in the catalogue, the path the reader is at.
 */
(() => {
  const KEY = "tried";
  const read = () => { try { return localStorage.getItem(KEY); } catch (_) { return null; } };
  const write = (text) => {
    try { if (text === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, text); } catch (_) {}
  };
  const nameOf = (url) => url.replace(/^.*\/|\.html$/g, "");

  function all() {
    try { return Object(JSON.parse(read())); } catch (_) { return {}; }
  }

  // Whoever shows the record draws it again when it is not what it was: after
  // a question done here or in another tab, and on a page the Back button has
  // put up again exactly as it was left.
  let known = read();
  function look() {
    const now = read();
    if (now === known) return;
    known = now;
    document.dispatchEvent(new CustomEvent("tried"));
  }
  addEventListener("storage", look);
  addEventListener("pageshow", look);

  /** The questions done on a page, by the key of their words. */
  function on(url) {
    const done = all()[nameOf(url)];
    return Array.isArray(done) ? done : [];
  }

  /** How many of a page's `total` that is: a question may have gone since. */
  const count = (url, total) => Math.min(on(url).length, total);

  window.Tried = {
    on, count,

    /** "Tried 1 of 3" in the reader's language, or nothing where nothing has been. */
    mark(url, total) {
      const done = count(url, total);
      return done ? (window.i18n.t("triedMark") || "").replace("{a}", done).replace("{b}", total) : "";
    },

    add(url, question) {
      if (on(url).includes(question)) return;
      write(JSON.stringify({ ...all(), [nameOf(url)]: [...on(url), question] }));
      look();
    },

    /** Forget all of it. What comes back is a way to have it again. */
    clear() {
      const was = read();
      write(null);
      look();
      return () => { write(was); look(); };
    },
  };
})();
