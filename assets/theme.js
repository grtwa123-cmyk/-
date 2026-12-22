/*
 * Light / dark theme.
 *
 * Three states, not two: "auto" follows the operating system, and the two
 * explicit settings override it. Auto is the default, so a reader who has told
 * their machine they want light pages gets light pages without asking twice.
 *
 * This file is loaded *blocking* from <head>, before any stylesheet has
 * painted, because the alternative is a flash of the wrong theme on every
 * navigation. It is a few hundred bytes and does no layout work, so the cost
 * of blocking is smaller than the cost of the flash. Everything that needs the
 * DOM — the toggle button — waits for DOMContentLoaded.
 *
 * What it settles on is stamped as data-theme-mode on <html>, so CSS never has
 * to reason about "auto": there are exactly two cases to style. The stylesheets
 * also carry a prefers-color-scheme fallback for the case where this script
 * fails to load at all.
 *
 * The simulation canvases stay dark in both themes, on purpose: their colours
 * are data — a spectral line, a pole of a magnet, a species in a population —
 * chosen against a dark field. `themechange` is dispatched for anything that
 * does want to follow the theme, which today is the landing page's wall.
 */

(() => {
  const KEY = "theme";
  const MODES = ["auto", "light", "dark"];
  const root = document.documentElement;
  const media = window.matchMedia("(prefers-color-scheme: light)");

  let mode = "auto";
  try {
    const saved = localStorage.getItem(KEY);
    if (MODES.includes(saved)) mode = saved;
  } catch { /* private mode: fall back to auto */ }

  const resolve = (m) => (m === "auto" ? (media.matches ? "light" : "dark") : m);

  function apply(next, { save = true, announce = true } = {}) {
    mode = MODES.includes(next) ? next : "auto";
    const resolved = resolve(mode);
    root.dataset.themeMode = resolved;
    root.dataset.themePref = mode;
    // Lets the browser theme scrollbars, form controls and the caret to match.
    root.style.colorScheme = resolved;
    if (save) {
      try { localStorage.setItem(KEY, mode); } catch { /* nothing to do */ }
    }
    if (announce) {
      document.dispatchEvent(new CustomEvent("themechange", {
        detail: { mode, resolved },
      }));
    }
    return resolved;
  }

  // Stamp before first paint. No event yet — nothing is listening this early.
  apply(mode, { save: false, announce: false });

  // Following the system only means anything if it keeps following it.
  const onSystemChange = () => { if (mode === "auto") apply("auto", { save: false }); };
  if (media.addEventListener) media.addEventListener("change", onSystemChange);
  else if (media.addListener) media.addListener(onSystemChange);

  const Theme = {
    get: () => mode,
    resolved: () => resolve(mode),
    icon: (paths) => svg(paths),
    isLight: () => resolve(mode) === "light",
    set: (m) => apply(m),
    /** auto → light → dark → auto. */
    cycle: () => apply(MODES[(MODES.indexOf(mode) + 1) % MODES.length]),
  };
  window.Theme = Theme;

  // ── The toggle ───────────────────────────────────────────────────────────
  // Injected next to the language switcher rather than written into every page
  // by hand, so there is one definition of what the control is and no page can
  // drift from it.
  const LABEL = { auto: "Auto", light: "Light", dark: "Dark" };
  /*
   * The icon shows what the theme currently *is*, and the word shows what was
   * asked for, so in auto you can see which way it resolved.
   *
   * Drawn rather than typed. A glyph is only as good as the font it lands in:
   * the first version used three characters, Pretendard had one of them, and
   * the other two came out in whatever face the machine substituted.
   */
  const ICON = {
    light: '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6'
      + 'M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/>',
    dark: '<path d="M13.4 9.6A5.8 5.8 0 0 1 6.4 2.6a5.8 5.8 0 1 0 7 7z"/>',
  };

  /** A 16px line icon in the button's own colour. sfx.js and quality.js use it too. */
  const svg = (paths) => '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor"'
    + ' stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'
    + `${paths}</svg>`;

  function label(m) {
    const t = window.i18n && window.i18n.t;
    return (t && (t("theme" + m[0].toUpperCase() + m.slice(1)))) || LABEL[m];
  }

  function mount() {
    const anchor = document.querySelector(".lang-switch");
    if (!anchor || document.querySelector(".theme-btn")) return;

    // Wrap the language group and the new button in one row rather than
    // floating the button over the top of it. Pulling an absolutely- or
    // negatively-positioned control onto someone else's line only holds until
    // the line changes height.
    const row = document.createElement("div");
    row.className = "chrome-row";
    anchor.parentNode.insertBefore(row, anchor);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-btn";
    const icon = document.createElement("span");
    icon.className = "theme-icon";
    icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "theme-label";
    btn.append(icon, text);

    const paint = () => {
      icon.innerHTML = svg(ICON[resolve(mode)]);
      text.textContent = label(mode);
      const t = window.i18n && window.i18n.t;
      const name = (t && t("themeLabel")) || "Theme";
      btn.setAttribute("aria-label", `${name}: ${label(mode)}`);
      btn.title = `${name}: ${label(mode)}`;
    };

    btn.addEventListener("click", () => {
      Theme.cycle();
      paint();
      window.SFX?.tone({ freq: 520, dur: 0.06, type: "triangle", gain: 0.09 });
    });
    // Repaint on themechange, not only on click: the preference also moves
    // when the operating system flips while we are following it, and the label
    // would otherwise sit there claiming the old setting.
    document.addEventListener("themechange", paint);
    document.addEventListener("langchange", paint);
    paint();

    row.append(btn, anchor);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
