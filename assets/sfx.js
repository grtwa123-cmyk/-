/*
 * Shared procedural sound effects — Web Audio API, no audio files, no deps.
 *
 * Every experiment page includes this script. It:
 *   • lazily creates one AudioContext and unlocks it on the first user
 *     gesture (browsers block audio until then),
 *   • adds a mute toggle to the settings row at the top of the page, whose
 *     state persists in localStorage, so a muted visitor stays muted,
 *   • exposes a tiny synth API on window.SFX that the simulations call at
 *     their own event points (a launch, a collision, a decay, …).
 *
 * All sound is synthesised from oscillators and noise buffers, so it works
 * offline and adds nothing to download. Continuous sounds (a generator hum,
 * gas pressure) use SFX.Drone; one-shots use tone / sweep / noise / click.
 *
 * Nothing here throws if Web Audio is missing — every entry point degrades
 * to a no-op, so callers never need to guard beyond `window.SFX?.`.
 */
(() => {
  const KEY = "sfx-muted";
  let muted = false;
  try { muted = localStorage.getItem(KEY) === "1"; } catch (_) {}

  const MASTER = 0.85;
  let ctx = null;
  let master = null;
  let updateButton = () => {};

  /*
   * Nothing exists before the reader has touched the page.
   *
   * The header above always claimed the context was created on the first
   * gesture; it was really created on the first *sound*, whichever came
   * first, and simulations start making sounds immediately. A gas page
   * playing a click per wall bounce opened a context on load and produced
   * fifty-five "The AudioContext was not allowed to start" warnings before
   * anyone had clicked anything — and not one audible sound, because a
   * context blocked by the autoplay policy is silent regardless.
   *
   * So sound requests before the first gesture are dropped, which is what
   * was audibly happening anyway, minus the console full of warnings and the
   * context nobody could hear.
   */
  let gestured = false;
  // Drones built before that first gesture, waiting to be wired up. Four
  // pages construct one at load time and keep a handle for the life of the
  // page, so they cannot simply be refused — they are built late instead.
  const waiting = [];

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended" && !document.hidden) ctx.resume();
      return ctx;
    }
    if (!gestured) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (_) {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(ctx.destination);
    return ctx;
  }

  // Unlock / resume on any gesture (also recovers after a tab switch).
  const unlock = () => {
    gestured = true;
    const c = ensure();
    if (c && c.state === "suspended") c.resume();
    if (c && waiting.length) for (const d of waiting.splice(0)) d.build();
  };
  ["pointerdown", "keydown", "touchstart"].forEach((ev) =>
    window.addEventListener(ev, unlock, { passive: true }));
  // A page in the background stops drawing, and with that stops telling its drone
  // anything: six of them went on humming from a tab nobody was looking at. Coming
  // back is no gesture, so a page opened in the background stays without a context.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) { if (gestured) unlock(); } else if (ctx) ctx.suspend();
  });

  const now = () => ctx.currentTime;
  const clampF = (f) => Math.max(1, Math.min(f, 20000));

  // ── One-shot: an enveloped oscillator tone ────────────────────────────
  function tone(opts = {}) {
    if (muted || !ensure()) return;
    const { freq = 440, dur = 0.15, type = "sine", gain = 0.2,
            attack = 0.005, release = 0.09, detune = 0, glideTo = 0 } = opts;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(clampF(freq), t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(clampF(glideTo), t + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + release + 0.03);
  }

  // ── One-shot: a pitch sweep (launches, whooshes, zaps) ────────────────
  function sweep(opts = {}) {
    if (muted || !ensure()) return;
    const { from = 600, to = 180, dur = 0.25, type = "sawtooth", gain = 0.18 } = opts;
    const t = now();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(clampF(from), t);
    o.frequency.exponentialRampToValueAtTime(clampF(to), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.03);
  }

  // ── One-shot: a filtered noise burst (impacts, bubbles, hiss) ─────────
  function noise(opts = {}) {
    if (muted || !ensure()) return;
    const { dur = 0.2, gain = 0.2, color = "white",
            filter = "bandpass", freq = 1000, q = 1 } = opts;
    const t = now();
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      if (color === "pink") { last = 0.97 * last + 0.03 * w; d[i] = last * 3.2; }
      else d[i] = w;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = src;
    if (filter && filter !== "none") {
      const f = ctx.createBiquadFilter();
      f.type = filter;
      f.frequency.value = clampF(freq);
      f.Q.value = q;
      src.connect(f);
      node = f;
    }
    node.connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  // ── One-shot: a short Geiger-style click ──────────────────────────────
  function click(opts = {}) {
    const { freq = 2200, gain = 0.3, q = 9 } = opts;
    noise({ dur: 0.028, gain, color: "white", filter: "bandpass", freq, q });
  }

  // ── Continuous drone with settable pitch/level (hum, pressure) ────────
  class Drone {
    constructor(opts = {}) {
      this.opts = { type: "sine", freq: 120, gain: 0, partials: 0, ...opts };
      this.ok = false;
      if (ensure()) this.build();
      else waiting.push(this);          // built on the first gesture instead
    }
    /*
     * Wiring, split out of the constructor so a drone can be asked for before
     * there is a context to hang it on. Whatever the page set in the meantime
     * is carried across: a page that constructs a drone at load and then
     * tracks a slider would otherwise come up at its construction pitch.
     */
    build() {
      if (this.ok || !ensure()) return;
      const { type, partials } = this.opts;
      const freq = this.wantFreq === undefined ? this.opts.freq : this.wantFreq;
      const gain = this.wantGain === undefined ? this.opts.gain : this.wantGain;
      this.ok = true;
      const t = now();
      this.o = ctx.createOscillator();
      this.g = ctx.createGain();
      this.o.type = type;
      this.o.frequency.setValueAtTime(clampF(freq), t);
      this.g.gain.setValueAtTime(gain, t);
      this.o.connect(this.g).connect(master);
      this.o.start(t);
      // Optional detuned octave for a richer machine hum.
      if (partials) {
        this.o2 = ctx.createOscillator();
        this.o2.type = type;
        this.o2.frequency.setValueAtTime(clampF(freq * 2), t);
        this.o2.detune.value = 6;
        this.g2 = ctx.createGain();
        this.g2.gain.setValueAtTime(gain * 0.4, t);
        this.o2.connect(this.g2).connect(master);
        this.o2.start(t);
      }
    }
    setFreq(f) {
      this.wantFreq = f;                // remembered even before there is sound
      if (!this.ok) return;
      this.o.frequency.setTargetAtTime(clampF(f), now(), 0.05);
      if (this.o2) this.o2.frequency.setTargetAtTime(clampF(f * 2), now(), 0.05);
    }
    setGain(v) {
      this.wantGain = v;
      if (!this.ok) return;
      const g = Math.max(0, v);
      this.g.gain.setTargetAtTime(g, now(), 0.06);
      if (this.g2) this.g2.gain.setTargetAtTime(g * 0.4, now(), 0.06);
    }
    stop() {
      const i = waiting.indexOf(this);
      if (i >= 0) waiting.splice(i, 1);
      if (!this.ok) return;
      try { this.o.stop(); if (this.o2) this.o2.stop(); } catch (_) {}
      this.ok = false;
    }
  }

  // ── Mute state ────────────────────────────────────────────────────────
  function setMuted(m) {
    muted = m;
    try { localStorage.setItem(KEY, m ? "1" : "0"); } catch (_) {}
    if (master) master.gain.setTargetAtTime(m ? 0 : MASTER, ctx.currentTime, 0.02);
    updateButton();
  }

  // ── The toggle ────────────────────────────────────────────────────────
  /*
   * It sits with the other settings. It used to float over the bottom right
   * corner of every page as a 46px disc, which on a phone is where a checkbox
   * or a slider's thumb is: on the semiconductor page it covered the battery
   * switch outright.
   */
  const ICON_BODY = '<path d="M2.5 6v4h2.6L8.6 13V3L5.1 6z"/>';
  const ICON = {
    on: `${ICON_BODY}<path d="M10.8 6a2.8 2.8 0 0 1 0 4M12.6 4.2a5.4 5.4 0 0 1 0 7.6"/>`,
    off: `${ICON_BODY}<path d="M11 6.2l3.4 3.6M14.4 6.2L11 9.8"/>`,
  };

  function mountButton() {
    const row = document.querySelector(".chrome-row") ||
                document.querySelector(".lang-switch")?.parentNode;
    if (!row || document.querySelector(".sfx-toggle")) return;

    const b = document.createElement("button");
    b.type = "button";
    b.className = "theme-btn sfx-toggle";
    const icon = document.createElement("span");
    icon.className = "theme-icon";
    icon.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.className = "theme-label";
    b.append(icon, text);

    const t = (k, fb) => (window.i18n && window.i18n.t(k)) || fb;
    updateButton = () => {
      icon.innerHTML = window.Theme ? window.Theme.icon(muted ? ICON.off : ICON.on) : "";
      text.textContent = muted ? t("sfxOff", "Sound off") : t("sfxOn", "Sound on");
      b.setAttribute("aria-label", t("sfxLabel", "Sound"));
      b.title = text.textContent;
      b.setAttribute("aria-pressed", String(!muted));
    };
    b.addEventListener("click", () => {
      ensure();
      setMuted(!muted);
    });
    document.addEventListener("langchange", () => updateButton());
    updateButton();

    const lang = row.querySelector(".lang-switch");
    row.insertBefore(b, lang && lang.parentNode === row ? lang : null);
  }

  // theme.js builds the row on DOMContentLoaded and registered first, so by
  // the time this listener runs the row is there — see the same note in
  // assets/quality.js.
  if (document.readyState === "complete") mountButton();
  else document.addEventListener("DOMContentLoaded", mountButton);

  window.SFX = {
    tone, sweep, noise, click, Drone,
    setMuted, toggle: () => setMuted(!muted),
    isMuted: () => muted,
  };
})();
