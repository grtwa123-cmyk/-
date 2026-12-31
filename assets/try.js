/*
 * Something to try.
 *
 * A page is a picture and a set of dials, and a reader who has not met the
 * subject cannot tell which of the dials is the interesting one. So each page
 * asks two or three questions it can answer itself. The reader says what they
 * expect, the experiment is run at the settings the question is about, and
 * what those runs measured says which answer it was.
 *
 * No question knows its answer. It carries the settings, a function that reads
 * the page, and a function from the readings to one of the answers on offer.
 * Break a simulation and the conclusion printed here breaks with it, which is
 * what tests/try-*.test.mjs lean on: they feed that function other readings
 * and want to see it change its mind.
 *
 * The questions are in experiments/try/<page>.js, and there are two kinds.
 *
 *   A prediction    ask    the question, always a key: it is remembered by it
 *                   pick   the answers on offer
 *                   runs   the settings to measure at, one row each
 *                   read   what the page has measured, or null until it has
 *                   show   that reading, as text
 *                   say    from all the readings to the number of an answer
 *                   tell   why it came out so, with {1}, {2}… for the readings
 *                   fill   what else is quoted there, from the readings alone:
 *                          by the time it is read again the page has moved on
 *
 *   A target        ask, read, show, tell as above, and
 *                   from   the settings it starts at
 *                   goal   whether a reading is on target
 *                   aim    the target, as text
 *                   way    settings that reach it, for a reader who gives up
 *
 * Words are dictionary keys, or functions where a key alone will not do. A set
 * of settings is { set: { dial: value } }, with `mode` for a preset button,
 * `go` for a button to press afterwards (or a function), and `keep` to carry on
 * from the run before instead of pressing Reset. All of it goes through the
 * page's own dials and buttons, so a reader sees them move and could have done
 * the same by hand.
 */
(() => {
  const box = document.querySelector(".try");
  if (!box) return;

  const LOOK = 100;    // ms from one look at the page to the next
  const HOLD = 700;    // ms a target has to be held before it counts
  const HINT = 1200;   // ms of nothing measured before saying why

  const el = (id) => document.getElementById(id);
  const fold = box.querySelector("details");
  const div = (className) => Object.assign(document.createElement("div"), { className });
  const ask = Object.assign(document.createElement("span"), { className: "try-ask" });
  const nav = div("try-nav"), body = div("try-body"), lines = div("try-lines"), news = div("try-news"), foot = div("try-foot");
  nav.setAttribute("role", "group");
  // What came of a run is said aloud, which a screen reader does for a region
  // that was already there and is written into, and not for one put in whole.
  // The reading that ticks over while a dial is being moved is outside it.
  news.setAttribute("role", "status");
  body.append(lines, news, foot);

  let tasks = [];
  let done = [];       // per question: { pick, got, live, shown }
  let at = 0;
  let now = null;      // the arrangement being looked at, if any
  let down = false;    // a finger or a mouse button is on something
  let next = null;     // the button a keyboard goes to when its own is gone

  const t = (key, fill = {}) => ((window.i18n && window.i18n.t(key)) || "")
    .replace(/\{(\w+)\}/g, (blank, k) => (k in fill ? fill[k] : blank));
  const words = (x) => (typeof x === "function" ? x() : t(x));

  /* ── What a question may use ──────────────────────────────────────── */

  /**
   * The number in a readout, or null while it shows none. A readout that gives
   * a measurement beside its formula is asked for one part of it by place: "— /
   * 2.46" has not measured anything yet, and its first number is the formula.
   */
  function num(id, place = 0) {
    const part = el(id).textContent.replace(/−/g, "-").split(/ [/·] /)[place] || "";
    const found = part.match(/-?\d[\d,]*(?:\.\d+)?(?:e[-+]?\d+)?/);
    return found && Number(found[0].replace(/,/g, ""));
  }

  /** What a dial is set to, as it is written on it. */
  const dial = (id) => el(id).value;

  /*
   * What a page counts it has usually been counting since before this run, and
   * what it averages may still hold the last setting. `run` is a clean sheet
   * for every arrangement of the dials, and these two write on it.
   */

  /** How far one of the page's own counters has come since the run began. */
  function since(run, counter) {
    if (run.from === undefined) run.from = counter;
    return counter - run.from;
  }

  /** The mean of this many readings, one each time that counter moves on. */
  function average(run, counter, value, many) {
    if (counter !== run.counter) (run.seen = run.seen || []).push(value);
    run.counter = counter;
    return run.seen.length < many ? null : run.seen.reduce((a, b) => a + b) / run.seen.length;
  }

  /**
   * Which of these factors a ratio is, or -1 for none of them. The nearest one,
   * on a scale where equal steps are equal ratios; past the last of them only
   * as far as half way to the one before it.
   */
  function near(ratio, among) {
    const x = Math.log(ratio), marks = among.map(Math.log);
    const off = marks.map((m) => Math.abs(m - x)), k = off.indexOf(Math.min(...off));
    const step = Math.min(...marks.filter((_, i) => i !== k).map((m) => Math.abs(m - marks[k])));
    const between = x >= Math.min(...marks) && x <= Math.max(...marks);
    return between || off[k] <= step / 2 ? k : -1;
  }

  /** 0 when b is below a, 1 when they agree to within the slack, 2 above. */
  const trend = (a, b, slack) => (Math.abs(b - a) <= slack ? 1 : b < a ? 0 : 2);

  const times = (n) => () => t("tryTimes", { n });

  /* ── Working the page ─────────────────────────────────────────────── */

  function turn(d, value) {
    const tick = d.type === "checkbox";
    if (tick ? d.checked === value : d.value === String(value)) return;
    if (tick) d.checked = value; else d.value = value;
    for (const kind of ["input", "change"]) d.dispatchEvent(new Event(kind, { bubbles: true }));
  }

  /** Whether a reader has pressed the page's own Pause, which its label tells. */
  const paused = () => Boolean(el("pause-btn")) && el("pause-btn").textContent.trim() === t("waveResumeBtn");

  function arrange({ keep, mode, set = {}, go }) {
    const { controls, defaults } = window.__urlState;
    for (const d of controls()) {
      if (d.id in set) continue;
      const first = defaults.get(d.id);
      turn(d, d.type === "checkbox" ? first === "1" : first);
    }
    if (!keep && el("reset-btn")) el("reset-btn").click();
    if (paused()) el("pause-btn").click();
    if (mode) {
      const btn = document.querySelector(`.mol-btn[data-key="${mode}"]`);
      if (!btn.classList.contains("active")) btn.click();
    }
    for (const [id, value] of Object.entries(set)) turn(el(id), value);
    if (typeof go === "function") go();
    else if (go) el(go).click();
  }

  /** Every dial and every preset as it stands, to notice when one is moved. */
  const stand = () => [
    ...window.__urlState.controls().map((d) => window.__urlState.read(d)),
    ...[...document.querySelectorAll(".mol-btn")].map((b) => b.classList.contains("active")),
  ].join("|");

  function stop() {
    if (now) clearInterval(now.timer);
    now = null;
  }

  /** Arrange the page, let it draw what it now is, and then keep looking. */
  function begin(settings, each) {
    stop();
    arrange(settings);
    const mine = now = { sheet: {} };
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (now !== mine) return;
      mine.at = stand();
      mine.since = mine.held = performance.now();
      mine.timer = setInterval(() => each(mine), LOOK);
    }));
  }

  const settled = (v) => v !== null && !Number.isNaN(v);

  /* Nothing can be measured off a page that holds still: for a reader who asked
     for less motion, until they press Play, or for one who has pressed Pause. */
  function waiting(mine) {
    const press = window.ReducedMotion && window.ReducedMotion.active ? "motionPlay" : paused() && "waveResumeBtn";
    if (!press) news.replaceChildren();
    else if (!news.firstChild && performance.now() - mine.since > HINT) tellNews("tryHeld", { b: t(press) });
  }

  function keep(own, k, v) {
    if (v !== undefined) own.got[k] = v;
    own.live = null;
    stop();
    if (solved(at)) window.Tried.add(location.pathname, tasks[at].ask);
    paint();
  }

  function measure(k) {
    const task = tasks[at], own = done[at];
    own.live = k;
    begin(task.runs[k], (mine) => {
      // A dial moved in the middle: what is on the page is no longer the run
      // this row is about, and the row goes back to not having been measured.
      if (stand() !== mine.at) return keep(own, k, undefined);
      const v = task.read(k, mine.sheet);
      if (settled(v)) keep(own, k, v); else waiting(mine);
    });
    paint();
  }

  function aimFor() {
    const task = tasks[at], own = done[at];
    own.live = 0;
    own.shown = false;
    begin(task.from, (mine) => {
      const here = stand();
      if (here !== mine.at) mine.sheet = {};
      const v = task.read(0, mine.sheet);
      body.querySelector(".try-now").textContent = settled(v) ? task.show(v) : "—";
      // On target with the dials at rest and nobody holding one: the answer
      // opens under the reader's hand otherwise, and moves what they hold.
      if (here !== mine.at || down || !settled(v) || !task.goal(v)) mine.held = performance.now();
      mine.at = here;
      if (!settled(v)) return waiting(mine);
      news.replaceChildren();
      if (performance.now() - mine.held > HOLD) keep(own, 0, v);
    });
    paint();
  }

  /* ── Drawing the block ────────────────────────────────────────────── */

  const make = (tag, props = {}, ...inside) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...inside.filter(Boolean));
    return e;
  };
  const button = (label, act, className = "") =>
    make("button", { type: "button", className, textContent: label, onclick: act });
  const go = (b) => (next = b);

  const tellNews = (key, fill) => news.replaceChildren(make("p", { textContent: t(key, fill) }));

  /** "Length L = 0.5 m", in the words the dial itself carries. */
  function called({ name, set }) {
    if (name) return words(name);
    const [id, value] = Object.entries(set)[0];
    const shown = el(id).closest(".control").querySelector(".value");
    const unit = shown && shown.children.length
      ? [...shown.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") : "";
    return `${document.querySelector(`label[for="${id}"]`).textContent.trim()} = ${value}${unit.trimEnd()}`;
  }

  /** The explanation, its blanks filled with what was measured. */
  function why(task, got) {
    const fill = Object.fromEntries(got.map((v, k) => [String(k + 1), task.show(v, k)]));
    return make("p", { textContent: t(task.tell, { ...fill, ...(task.fill ? task.fill(got) : {}) }) });
  }

  const measured = (own, k) => own.got[k] !== undefined;
  const solved = (k) => (tasks[k].runs || [0]).every((_, i) => measured(done[k], i));
  /** Done on this visit, or on an earlier one by the record (assets/tried.js). */
  const tried = (k) => solved(k) || window.Tried.on(location.pathname).includes(tasks[k].ask);

  /** To the experiments this one has to do with, and the keyboard with it. */
  function onward() {
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el("onward-title").focus({ preventScroll: true });
    el("onward").scrollIntoView({ behavior: smooth ? "smooth" : "auto" });
  }

  function after() {
    const again = button(t("tryAgain"), () => { done[at] = { got: [], live: null }; paint(); }, "secondary");
    // The next one not done yet, going round from here, and after the last of
    // them the way on from this page.
    const left = tasks.map((_, k) => (at + 1 + k) % tasks.length).find((k) => !tried(k));
    const on = left === undefined ? button(t("onwardTitle"), onward) : button(t("tryNext"), () => open(left));
    return make("div", { className: "buttons" }, go(on), again);
  }

  function verdict(task, own) {
    const k = task.say(own.got);
    if (!(k in task.pick)) return tellNews("tryNone");
    tellNews(k === own.pick ? "tryRight" : "tryWrong", { v: words(task.pick[k]) });
    if (k === own.pick) news.firstChild.dataset.tone = "good";
    news.append(why(task, own.got));
  }

  function prediction(task, own) {
    if (own.pick === undefined) {
      const picks = task.pick.map((p, k) => button(words(p), () => { own.pick = k; paint(); }, "try-pick"));
      go(picks[0]);
      const group = make("div", { className: "try-picks" }, ...picks);
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", words(task.ask));
      return lines.append(group);
    }
    const over = solved(at);
    const first = task.runs.findIndex((_, k) => !measured(own, k));
    const row = (run, k) => {
      let value = measured(own, k) && task.show(own.got[k], k);
      if (!value && own.live === k) {
        // Still a button, so that a keyboard has somewhere to be meanwhile.
        value = go(button(t("tryMeasuring"), null, "secondary"));
        value.setAttribute("aria-disabled", "true");
      } else if (!value) {
        value = button(t("tryMeasure"), () => measure(k), k === first ? "" : "secondary");
        if (k === first && own.live === null) go(value);
      }
      return make("div", { className: "property" },
        make("span", { className: "property-label", textContent: called(run) }),
        make("span", { className: "property-value" }, value));
    };
    const change = !over && button(t("tryChange"), () => { stop(); done[at] = { got: [], live: null }; paint(); }, "text-btn");
    lines.append(
      make("p", { className: "try-guess" }, t("tryGuess", { v: words(task.pick[own.pick]) }), change),
      make("div", { className: "try-runs" }, ...task.runs.map(row)));
    if (over) { verdict(task, own); foot.append(after()); }
    else if (first === 0 && own.live === null) tellNews("tryCheck");
  }

  function target(task, own) {
    if (own.live === null && !measured(own, 0)) {
      return foot.append(make("div", { className: "buttons" }, go(button(t("tryStart"), aimFor))));
    }
    const line = (label, inside) => make("div", { className: "property" },
      make("span", { className: "property-label", textContent: label }),
      make("span", { className: "property-value" }, inside));
    lines.append(make("div", { className: "try-runs" }, line(t("tryAim"), words(task.aim)),
      line(t("tryNow"), make("span", { className: "try-now", textContent: measured(own, 0) ? task.show(own.got[0]) : "—" }))));
    if (measured(own, 0)) {
      tellNews(own.shown ? "tryShown" : "tryReached");
      if (!own.shown) news.firstChild.dataset.tone = "good";
      news.append(why(task, own.got));
      return foot.append(after());
    }
    foot.append(make("div", { className: "buttons" },
      go(button(t("tryShow"), () => { own.shown = true; arrange(task.way); }, "secondary")),
      button(t("tryAgain"), aimFor, "secondary")));
  }

  function paint() {
    if (!tasks.length || !t("tryTitle")) return;      // the dictionary is on its way
    const task = tasks[at];
    // The button that was pressed is about to go, and the keyboard is on it.
    const here = document.activeElement, inside = body.contains(here), numbered = nav.contains(here);
    ask.textContent = words(task.ask);
    nav.setAttribute("aria-label", t("tryTitle"));
    nav.replaceChildren(...tasks.map((_, k) => {
      const b = button(String(k + 1), () => { fold.open = true; open(k); });
      b.setAttribute("aria-label", t(tried(k) ? "tryNumberDone" : "tryNumber", { n: k + 1 }));
      if (k === at) b.setAttribute("aria-current", "true");
      if (tried(k)) b.dataset.done = "";
      return b;
    }));
    next = null;
    for (const part of [lines, news, foot]) part.replaceChildren();
    (task.goal ? target : prediction)(task, done[at]);
    if (numbered) next = nav.children[at];
    if ((inside || numbered) && next) next.focus({ preventScroll: true });
    box.dataset.ready = "";
  }

  function open(k) {
    stop();
    done[at].live = null;
    at = k;
    paint();
  }

  /* ── Folding it away ──────────────────────────────────────────────── */

  // Open beside the picture, where there is an empty column for it; on a phone
  // folded to its question, since what is unfolded there pushes the picture off
  // the first screen. Either way a reader's own choice is the one that is kept:
  // only a real press is written down, never what is set here.
  let choice = null;
  try { choice = localStorage.getItem("try"); } catch (_) {}
  fold.open = choice === null ? matchMedia("(min-width: 861px)").matches : choice === "open";
  const summary = fold.querySelector("summary");
  summary.addEventListener("click", (ev) => {
    if (!ev.isTrusted) return;
    try { localStorage.setItem("try", fold.open ? "folded" : "open"); } catch (_) {}
  });

  summary.append(ask);
  fold.append(body);
  box.append(nav);

  // The picture stands still while this column is worked down (styles.css), 16px
  // from the top of the window, or as far above it as shows the foot of it.
  const stage = document.querySelector(".bench > .stage");
  if (stage) {
    const rest = () => stage.style.setProperty("--rest", `${Math.min(16, innerHeight - stage.offsetHeight - 16)}px`);
    new ResizeObserver(rest).observe(stage);
    addEventListener("resize", rest);
  }

  addEventListener("pointerdown", () => { down = true; }, true);
  for (const kind of ["pointerup", "pointercancel"]) addEventListener(kind, () => { down = false; }, true);
  // The window's own blur, let go of outside it. Not captured: every element
  // that loses the focus to the dial being pressed would let go of it as well.
  addEventListener("blur", () => { down = false; });
  // Without a dictionary there is no question to put, so there is no box.
  document.addEventListener("langchange", () => { box.hidden = !t("tryTitle"); paint(); });

  window.tryIt = (questions) => {
    tasks = questions({ num, dial, since, average, near, trend, times, t });
    done = tasks.map(() => ({ got: [], live: null }));
    at = Math.max(0, tasks.findIndex((_, k) => !tried(k)));
    paint();
  };

  // For the suites, as every page has.
  window.__try = { get tasks() { return tasks; }, get done() { return done; }, get at() { return at; }, open, near, trend, num };
})();
