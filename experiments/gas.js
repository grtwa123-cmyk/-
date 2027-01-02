/*
 * Ideal gas & kinetic theory — particles in a piston chamber.
 *
 * The point of this sim: pressure is not a formula, it is bookkeeping.
 * Every wall bounce deposits an impulse 2m|v⊥|; summing those over a
 * rolling window and dividing by (time × wall length) IS the measured
 * pressure. Displayed next to it, the ideal-gas prediction for a 2D box:
 *
 *   P·A = N·k·T      (area A, k = 1 in sim units)
 *
 * The two agree to within statistical fluctuation — visibly tighter as
 * N grows — with no calibration constant anywhere: both are computed in
 * the same units from the same trajectories.
 *
 * Faithful to "ideal": particles do not interact with each other (only
 * with walls), and a weak thermostat rescales speeds toward the set
 * temperature so compression stays isothermal. Speeds are initialised
 * Maxwell–Boltzmann (⟨½v²⟩ = T per axis via Box–Muller gaussians).
 *
 * Units: T in arbitrary units u; SPEED2 converts u → px²/s² so the
 * motion reads well on screen. Pressures are reported in u of N·T/A.
 */

(() => {
  const stage = document.getElementById("stage");
  const ctx = stage.getContext("2d");
  // Logical (CSS-pixel) coordinates; backing store scaled by dpr.
  let W = stage.width;
  let H = stage.height;

  const inputs = {
    temp:   document.getElementById("temp"),
    volume: document.getElementById("volume"),
    count:  document.getElementById("count"),
  };
  const inputValues = {
    temp:   document.getElementById("temp-value"),
    volume: document.getElementById("volume-value"),
    count:  document.getElementById("count-value"),
  };
  const out = {
    pmeas:  document.getElementById("out-pmeas"),
    pideal: document.getElementById("out-pideal"),
    temp:   document.getElementById("out-temp"),
    volume: document.getElementById("out-volume"),
    vrms:   document.getElementById("out-vrms"),
    n:      document.getElementById("out-n"),
  };
  const pauseBtn = document.getElementById("pause-btn");
  const resetBtn = document.getElementById("reset-btn");

  const i18nText = (key, fallback) =>
    (window.i18n && window.i18n.t(key)) || fallback;

  // ── Chamber geometry (logical px) ──────────────────────────────────────
  const BOX = { x0: 44, y0: 74, fullW: 200, y1: 442 };
  const boxH = () => BOX.y1 - BOX.y0;
  const PISTON_W = 10;
  const ROD_LEN = 34;
  const R = 3;                              // particle radius (drawing + walls)

  /*
   * Where the two halves are shown. The chamber is the same 200 by 368 units
   * on every screen, because the pressure read off its walls is per unit of
   * them; a phone shows it smaller, with the graph underneath. The canvas used
   * to have a floor of 520 pixels and a phone showed the left 350 of them: the
   * graph this page is about was off the edge of the screen.
   */
  const view = { k: 1, ox: 0, oy: 0, graph: null };
  function layout(width) {
    if (width >= 560) {
      Object.assign(view, { k: 1, ox: 0, oy: 0 });
      view.graph = { x0: 336, y0: 40, x1: width - 24, y1: 464 };
      return 520;
    }
    const k = 0.7;
    Object.assign(view, { k, ox: width / 2 - 165 * k, oy: 14 - BOX.y0 * k });
    const top = 14 + boxH() * k + 72;
    view.graph = { x0: 46, y0: top, x1: width - 18, y1: top + 200 };
    return Math.round(top + 200 + 42);
  }

  // ── Sim units ──────────────────────────────────────────────────────────
  const SPEED2 = 25;                        // px²/s² per unit temperature
  const FR_MIN = 0.30, FR_MAX = 1.0;

  function readParams() {
    return {
      T: parseFloat(inputs.temp.value),
      fr: parseFloat(inputs.volume.value) / 100,
      N: parseInt(inputs.count.value, 10),
    };
  }

  const pistonX = (fr) => BOX.x0 + fr * BOX.fullW;

  /*
   * The chamber the particles are actually in.
   *
   * A particle turns around when its *centre* reaches R from a wall, so the
   * box its centres occupy is 2R narrower and 2R shorter than the one drawn.
   * That matters, because pressure is compared against N·T/A: measuring the
   * impulse against the drawn perimeter while the gas occupies the smaller
   * box made the measurement read 2.6% high at full volume and 10% high at
   * the stop, and the discrepancy moved with the piston — which reads exactly
   * like a physical effect and is not one. Both the area and the perimeter
   * now describe the same box, so the comparison is like with like.
   */
  const innerW = (fr) => fr * BOX.fullW - 2 * R;
  const innerH = () => boxH() - 2 * R;
  const areaPx = (fr) => innerW(fr) * innerH();
  const perimeterPx = (fr) => 2 * (innerW(fr) + innerH());
  const idealP = (p) => (p.N * p.T) / areaPx(p.fr) * SPEED2; // px units
  const toU = (pPx) => pPx / SPEED2;                          // display units

  // ── Particles ──────────────────────────────────────────────────────────
  const parts = [];                         // { x, y, vx, vy }
  let gaussSpare = null;
  function gauss() {
    if (gaussSpare !== null) { const g = gaussSpare; gaussSpare = null; return g; }
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    v = Math.random();
    const m = Math.sqrt(-2 * Math.log(u));
    gaussSpare = m * Math.sin(2 * Math.PI * v);
    return m * Math.cos(2 * Math.PI * v);
  }
  function maxwellV(T) { return gauss() * Math.sqrt(T * SPEED2); }

  /*
   * The speed a wall sends back along its own normal. Not a Gaussian: the
   * particles arriving at a wall in a given time are already weighted by how
   * fast they are going, so what leaves it is v·exp(−v²/2σ²), whose inverse
   * transform is σ√(−2 ln U). Drawing this from a Gaussian instead would
   * under-supply the fast tail and quietly run the gas cool.
   */
  const rayleigh = (sig) => sig * Math.sqrt(-2 * Math.log(1 - Math.random()));

  function spawn(p) {
    const px = pistonX(p.fr);
    return {
      x: BOX.x0 + R + Math.random() * (px - BOX.x0 - 2 * R),
      y: BOX.y0 + R + Math.random() * (boxH() - 2 * R),
      vx: maxwellV(p.T),
      vy: maxwellV(p.T),
    };
  }

  function syncCount(p) {
    while (parts.length < p.N) parts.push(spawn(p));
    if (parts.length > p.N) parts.length = p.N;
  }

  function reseed() {
    parts.length = 0;
    syncCount(readParams());
  }

  // ── Pressure bookkeeping ───────────────────────────────────────────────
  let impulseAcc = 0;                       // Σ 2|v⊥| since window start
  let windowT = 0;
  let pMeas = 0;                            // px units, smoothed per window
  /*
   * How many pressure windows have closed since the gas was last disturbed.
   * The pressure is a rolling average over PWINDOW, so this is the honest
   * measure of how much evidence is behind the number on screen — and the
   * only one a test can wait on that does not depend on how fast the machine
   * is. tests/experiments/gas.test.mjs samples against it rather than against
   * a stopwatch.
   */
  let nWindows = 0;
  const PWINDOW = 0.4;                      // s

  // ── State ──────────────────────────────────────────────────────────────
  let paused = false;
  let lastTs = performance.now();
  let raf = 0;

  // ── Step ───────────────────────────────────────────────────────────────
  function step(dt, p) {
    const px = pistonX(p.fr);

    /*
     * Diffuse thermal walls. A particle that reaches a wall is re-emitted
     * with a fresh draw at the wall's temperature: the normal component from
     * the flux-weighted Rayleigh distribution, the tangential one Gaussian,
     * both with σ² = kT/m. This is what a real container does, and it is the
     * only thing in here that couples the two axes.
     *
     * It replaces a global thermostat that rescaled every speed by one
     * factor. That held the *total* kinetic energy at T and did nothing about
     * how it was split, and nothing else in an ideal gas can move energy
     * between x and y — particles do not meet each other. So whatever
     * imbalance the initial draw happened to produce was frozen in for the
     * life of the run: at 200 particles the two axes were seen 24% apart, and
     * since the pressure on a wall answers to the component normal to it, the
     * reading sat a stable 11% off N·T/A and looked like a real effect.
     * Equipartition is now something the walls produce rather than something
     * the initial draw has to get right by luck.
     */
    let wallHits = 0;
    const sig = Math.sqrt(p.T * SPEED2);
    const left = BOX.x0 + R, right = px - R, top = BOX.y0 + R, bottom = BOX.y1 - R;
    /*
     * A particle meets a wall in the middle of a step, and the rest of the step
     * belongs to the speed it leaves with. Setting it down on the wall until
     * the next step lost that time at every bounce, so it bounced too seldom:
     * at the stop, where the walls are closest, the pressure read 1.5% low at
     * sixty frames a second and 2.9% low at thirty. The same gas pushed less on
     * a slower screen.
     */
    const since = (past, v) => Math.min(dt, Math.max(0, past / v));
    for (const q of parts) {
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      // The impulse a bounce delivers is |v_in| + |v_out| along the normal —
      // with a fresh draw on the way out, the two are no longer the same.
      if (q.x < left || q.x > right) {
        const wall = q.x < left ? left : right, away = q.x < left ? 1 : -1;
        const t = since(q.x - wall, q.vx), out = rayleigh(sig), along = gauss() * sig;
        impulseAcc += Math.abs(q.vx) + out;
        q.x = wall + away * out * t; q.y += (along - q.vy) * t;
        q.vx = away * out; q.vy = along; wallHits++;
      }
      if (q.y < top || q.y > bottom) {
        const wall = q.y < top ? top : bottom, away = q.y < top ? 1 : -1;
        const t = since(q.y - wall, q.vy), out = rayleigh(sig), along = gauss() * sig;
        impulseAcc += Math.abs(q.vy) + out;
        q.y = wall + away * out * t;
        q.x = Math.min(right, Math.max(left, q.x + (along - q.vx) * t));
        q.vy = away * out; q.vx = along; wallHits++;
      }
    }
    // A faint patter of wall hits — more collisions (hotter / more crowded)
    // makes a busier sizzle. Capped so it stays a texture, not a roar.
    if (wallHits > 0) {
      const ticks = Math.min(2, Math.ceil(wallHits / 3));
      for (let i = 0; i < ticks; i++) {
        if (Math.random() < 0.6) {
          window.SFX?.noise({ dur: 0.02, gain: 0.025, color: "white", filter: "highpass", freq: 2600 + Math.random() * 1800, q: 0.7 });
        }
      }
    }

    windowT += dt;
    if (windowT >= PWINDOW) {
      const perimeter = perimeterPx(p.fr);
      const sample = impulseAcc / (windowT * perimeter);
      pMeas = pMeas === 0 ? sample : pMeas * 0.45 + sample * 0.55;
      impulseAcc = 0;
      windowT = 0;
      nWindows++;
    }
  }

  // ── Drawing ────────────────────────────────────────────────────────────
  function drawChamber(p) {
    ctx.fillStyle = "#121716";
    ctx.fillRect(0, 0, W, H);

    const px = pistonX(p.fr);
    ctx.save();
    ctx.translate(view.ox, view.oy);
    ctx.scale(view.k, view.k);

    // Gas fill — brightness hints at density
    const dens = Math.min(p.N / areaPx(p.fr) * 900, 0.3);
    ctx.fillStyle = `rgba(237, 177, 110, ${0.05 + dens * 0.35})`;
    ctx.fillRect(BOX.x0, BOX.y0, px - BOX.x0, boxH());

    // Chamber walls (open on the right where the piston slides)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(BOX.x0 + BOX.fullW + PISTON_W + 4, BOX.y0);
    ctx.lineTo(BOX.x0, BOX.y0);
    ctx.lineTo(BOX.x0, BOX.y1);
    ctx.lineTo(BOX.x0 + BOX.fullW + PISTON_W + 4, BOX.y1);
    ctx.stroke();

    // Particles, coloured by speed (blue slow → amber fast)
    const vRef = 2 * Math.sqrt(2 * p.T * SPEED2);
    for (const q of parts) {
      const sp = Math.hypot(q.vx, q.vy);
      const t = Math.min(sp / vRef, 1);
      ctx.fillStyle = `hsl(${212 - 172 * t}, 48%, ${60 + 10 * t}%)`;
      ctx.beginPath();
      ctx.arc(q.x, q.y, R, 0, Math.PI * 2);
      ctx.fill();
    }

    // Piston plate + rod + handle
    ctx.fillStyle = "rgba(237, 241, 239, 0.85)";
    ctx.fillRect(px, BOX.y0 + 2, PISTON_W, boxH() - 4);
    ctx.strokeStyle = "rgba(237, 241, 239, 0.7)";
    ctx.lineWidth = 4;
    const midY = (BOX.y0 + BOX.y1) / 2;
    ctx.beginPath();
    ctx.moveTo(px + PISTON_W, midY);
    ctx.lineTo(px + PISTON_W + ROD_LEN, midY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px + PISTON_W + ROD_LEN, midY - 16);
    ctx.lineTo(px + PISTON_W + ROD_LEN, midY + 16);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(237, 241, 239, 0.7)";
    ctx.font = "600 12px Pretendard Variable, Pretendard, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`V = ${(p.fr * 100).toFixed(0)}%`, view.ox + ((BOX.x0 + px) / 2) * view.k,
                 view.oy + BOX.y1 * view.k + 20);
    ctx.textAlign = "left";
  }

  function drawGraph(p) {
    const g = view.graph;
    const pMaxU = 1.15 * toU((p.N * p.T) / areaPx(FR_MIN) * SPEED2);
    const vToX = (fr) => g.x0 + ((fr - 0.25) / (1.05 - 0.25)) * (g.x1 - g.x0);
    const pToY = (u) => g.y1 - (u / pMaxU) * (g.y1 - g.y0);

    // Grid + labels
    ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
    ctx.lineWidth = 1;
    ctx.font = "11px Pretendard Variable, Pretendard, system-ui, sans-serif";
    for (let v = 30; v <= 100; v += 10) {
      const x = vToX(v / 100);
      ctx.beginPath(); ctx.moveTo(x, g.y0); ctx.lineTo(x, g.y1); ctx.stroke();
      ctx.fillStyle = "rgba(237, 241, 239, 0.5)";
      ctx.textAlign = "center";
      ctx.fillText(String(v), x, g.y1 + 14);
    }
    const pTick = pMaxU > 2 ? 1 : 0.5;
    for (let u = 0; u <= pMaxU; u += pTick) {
      const y = pToY(u);
      ctx.beginPath(); ctx.moveTo(g.x0, y); ctx.lineTo(g.x1, y); ctx.stroke();
      ctx.fillStyle = "rgba(237, 241, 239, 0.5)";
      ctx.textAlign = "right";
      ctx.fillText(u.toFixed(pTick < 1 ? 1 : 0), g.x0 - 6, y + 3);
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(237, 241, 239, 0.6)";
    ctx.fillText("P (u)", g.x0 - 24, g.y0 - 8);
    ctx.fillText("V (%)", g.x1 - 34, g.y1 + 28);

    // Isotherm P(V) = N·T/A at the current T
    ctx.strokeStyle = "rgba(170, 150, 215, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 80; i++) {
      const fr = FR_MIN + (i / 80) * (FR_MAX - FR_MIN);
      const u = toU((p.N * p.T) / areaPx(fr) * SPEED2);
      const x = vToX(fr), y = pToY(Math.min(u, pMaxU));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Measured point — real impulse bookkeeping, wobbling on the curve
    ctx.fillStyle = "#ffd8af";
    ctx.beginPath();
    ctx.arc(vToX(p.fr), pToY(Math.min(toU(pMeas), pMaxU)), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 216, 175, 0.35)";
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(vToX(p.fr), g.y1);
    ctx.lineTo(vToX(p.fr), pToY(Math.min(toU(pMeas), pMaxU)));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function updateReadouts(p) {
    let ke = 0;
    for (const q of parts) ke += q.vx * q.vx + q.vy * q.vy;
    const Tnow = parts.length ? ke / (2 * parts.length * SPEED2) : p.T;
    out.pmeas.textContent = toU(pMeas).toFixed(2);
    out.pideal.textContent = toU(idealP(p)).toFixed(2);
    out.temp.textContent = String(Math.round(Tnow));
    out.volume.textContent = String(Math.round(p.fr * 100));
    out.vrms.textContent = Math.sqrt(2 * Math.max(Tnow, 0)).toFixed(1);
    out.n.textContent = String(parts.length);
  }

  function updateLabels(p) {
    inputValues.temp.textContent = String(Math.round(p.T));
    inputValues.volume.textContent = String(Math.round(p.fr * 100));
    inputValues.count.textContent = String(p.N);
  }

  // ── Main loop ──────────────────────────────────────────────────────────
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    // Clamp below at 0 too — a first rAF timestamp can precede the
    // performance.now() captured in start(), and a negative dt would
    // run accumulators (charge, time, volume) backwards.
    const dt = Math.max(0, Math.min((ts - lastTs) / 1000, 0.033));
    lastTs = ts;
    const p = readParams();
    syncCount(p);
    if (!paused) step(dt, p);
    drawChamber(p);
    drawGraph(p);
    updateReadouts(p);
  }

  function start() {
    cancelAnimationFrame(raf);
    lastTs = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // ── Piston drag ────────────────────────────────────────────────────────
  let draggingPiston = false;
  function canvasX(clientX) {
    const rect = stage.getBoundingClientRect();
    return (((clientX - rect.left) / rect.width) * W - view.ox) / view.k;
  }
  function onPiston(e) {
    const x = canvasX(e.clientX);
    const rect = stage.getBoundingClientRect();
    const y = (((e.clientY - rect.top) / rect.height) * H - view.oy) / view.k;
    const px = pistonX(readParams().fr);
    return Math.abs(x - (px + PISTON_W / 2)) < 26 + ROD_LEN && y > BOX.y0 - 10 && y < BOX.y1 + 10;
  }
  stage.addEventListener("pointerdown", (e) => {
    if (!onPiston(e)) return;
    draggingPiston = true;
    stage.setPointerCapture(e.pointerId);
  });
  // A finger on the piston moves it; anywhere else it is scrolling the page.
  stage.addEventListener("touchstart", (e) => {
    if (onPiston(e.touches[0])) e.preventDefault();
  }, { passive: false });
  // Keep every particle inside the (possibly smaller) chamber. step()
  // normally handles this, but it doesn't run while paused — without an
  // explicit confine, dragging the piston inward while paused leaves
  // particles stranded outside the chamber.
  function confineParticles() {
    const px = pistonX(readParams().fr);
    for (const q of parts) {
      if (q.x > px - R) { q.x = px - R; if (q.vx > 0) q.vx = -q.vx; }
      if (q.x < BOX.x0 + R) q.x = BOX.x0 + R;
    }
  }

  stage.addEventListener("pointermove", (e) => {
    if (!draggingPiston) return;
    const fr = Math.min(Math.max((canvasX(e.clientX) - BOX.x0) / BOX.fullW, FR_MIN), FR_MAX);
    inputs.volume.value = String(Math.round(fr * 100));
    updateLabels(readParams());
    confineParticles();
  });
  const endDrag = () => { draggingPiston = false; };
  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  // ── Wiring ─────────────────────────────────────────────────────────────
  Object.values(inputs).forEach((el) =>
    el.addEventListener("input", () => {
      updateLabels(readParams());
      confineParticles();
    }));

  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    window.SFX?.tone({ freq: paused ? 300 : 420, dur: 0.08, type: "sine", gain: 0.12 });
    pauseBtn.textContent = paused
      ? i18nText("waveResumeBtn", "Resume")
      : i18nText("wavePauseBtn", "Pause");
  });

  resetBtn.addEventListener("click", () => {
    inputs.temp.value = "300";
    inputs.volume.value = "70";
    inputs.count.value = "80";
    paused = false;
    pauseBtn.textContent = i18nText("wavePauseBtn", "Pause");
    pMeas = 0; impulseAcc = 0; windowT = 0;
    updateLabels(readParams());
    reseed();
  });

  document.addEventListener("langchange", () => {
    pauseBtn.textContent = paused
      ? i18nText("waveResumeBtn", "Resume")
      : i18nText("wavePauseBtn", "Pause");
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else start();
  });

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    W = stage.clientWidth || 640;
    H = layout(W);
    stage.width = Math.round(W * dpr);
    stage.height = Math.round(H * dpr);
    stage.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resizeCanvas);

  resizeCanvas();
  updateLabels(readParams());
  reseed();
  start();

  // Exposed so a harness can read the measurement out. The pressure here is
  // bookkeeping over real wall impulses, not PV = NkT rearranged, and this is
  // what lets that be checked rather than asserted.
  window.__gas = {
    params: readParams,
    /** Σ2m|v⊥| over the rolling window ÷ (time × wall length), display units. */
    measuredPressure: () => toU(pMeas),
    /** The ideal-gas prediction for the same box, in the same units. */
    predictedPressure: () => toU(idealP(readParams())),
    area: () => areaPx(readParams().fr),
    count: () => parts.length,
    /** Closed pressure windows — simulated progress, not elapsed seconds. */
    windows: () => nWindows,
    particles: () => parts,
    /** A gas already at home at these settings, rather than on its way there. */
    fresh: () => { pMeas = 0; impulseAcc = 0; windowT = 0; reseed(); },
    setRunning: (v) => { paused = !v; },
    /** The page's own step, for as many seconds as one frame would give it. */
    advance: (dt) => { const p = readParams(); syncCount(p); step(dt, p); },
  };
})();
