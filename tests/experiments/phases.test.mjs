import { browser, chk, rows, url, finish, lang } from '../lib/harness.mjs';

const B = url('experiments/phases.html');
const page = await browser.newPage({ viewport: { width: 1200, height: 1100 } });
const errs = [];
page.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
page.on('pageerror', e => errs.push('PE: '+e.message));
await page.goto(B, { waitUntil:'networkidle' });
await page.waitForTimeout(600);
chk('page loads without console errors', errs.length===0, errs.slice(0,2).join(' | '));

const setV = (id,v) => page.$eval('#'+id,(el,val)=>{el.value=String(val);
  el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},v);
const txt = id => page.evaluate(i=>document.getElementById(i)?.textContent.trim(), id);

const MK = `const M = window.__md;
  const mk = (o={}) => ({ n:o.n??10, N:(o.n??10)**2, rho:o.rho??0.8, T:o.T??0.3,
    steps:1, thermostat:o.thermostat!==false });`;

// ── The potential itself ──────────────────────────────────────────────
{
  const r = await page.evaluate(new Function(`${MK}
    // V(r) = 4[(1/r)^12 − (1/r)^6] − shift, and the force is −dV/dr.
    const V = (r) => 4*(Math.pow(r,-12)-Math.pow(r,-6)) - M.SHIFT;
    const num = (r,h=1e-6) => -(V(r+h)-V(r-h))/(2*h);
    const ana = (r) => { const i2=1/(r*r), i6=i2*i2*i2, i12=i6*i6;
      return 24*(2*i12-i6)*i2*r; };
    const pts = [0.95,1.0,1.1,1.2,1.5,2.0,2.4];
    return {
      atCut: V(M.RC),
      minAt: (()=>{ let lo=1.0,hi=1.5;
        for(let i=0;i<80;i++){const m=(lo+hi)/2; num(m)>0?lo=m:hi=m;} return (lo+hi)/2; })(),
      minV: V(Math.pow(2,1/6)),
      force: pts.map(r=>({ r, num:num(r), ana:ana(r) })),
    };`));
  chk('the potential is shifted to exactly zero at the cutoff',
      Math.abs(r.atCut) < 1e-15, r.atCut.toExponential(1));
  chk('its minimum is at r = 2^(1/6) σ, where the force changes sign',
      Math.abs(r.minAt - Math.pow(2,1/6)) < 1e-4,
      `${r.minAt.toFixed(6)} vs ${Math.pow(2,1/6).toFixed(6)}`);
  chk('the force used by the integrator is −dV/dr',
      r.force.every((x) => Math.abs(x.num - x.ana) / Math.max(Math.abs(x.ana),1e-6) < 1e-4),
      r.force.map(x=>`r${x.r}:${(Math.abs(x.num-x.ana)).toExponential(1)}`).join(' '));
}

// ── Velocity Verlet conserves energy with the thermostat off ──────────
{
  const r = await page.evaluate(new Function(`${MK}
    const p = mk({ T:0.8, rho:0.8 });
    M.build(p);
    for (let i=0;i<4000;i++){ M.step(); if(i%10===0) M.setTemperature(0.8); }
    const e0 = M.totalEnergy();
    let mn=e0, mx=e0;
    for (let i=0;i<20000;i++){ M.step(); const e=M.totalEnergy();
      mn=Math.min(mn,e); mx=Math.max(mx,e); }
    return { e0, drift:(mx-mn)/Math.abs(e0) };`));
  chk('with the thermostat off the total energy holds to 0.5% over 20000 steps',
      r.drift < 0.005, `${(r.drift*100).toFixed(3)}%  (E₀ = ${r.e0.toFixed(1)})`);
}

// ── One potential, three phases ───────────────────────────────────────
{
  const r = await page.evaluate(new Function(`${MK}
    // measure() reports the *measured* temperature, so the target is kept
    // under its own name rather than being overwritten by the spread.
    // 6000 steps of equilibration was not always enough for the cold run to
    // finish crystallising: CI caught it at rms/a 0.367 with psi6 already at
    // 0.87 — an ordered lattice that had not yet stopped settling, which is
    // the transient and not the plateau the check is about. The solid is the
    // slowest thing here to reach equilibrium, so it gets the longest run.
    return [0.15, 0.30, 0.45, 0.80, 1.50, 3.00].map(T =>
      ({ target: T, ...M.measure(mk({ T, rho:0.8 }),
                                 { equil: T < 0.5 ? 20000 : 6000, sample: 8000 }) }));`));
  const at = (T) => r.find((x) => x.target === T);
  /*
   * "No diffusion" is asked as bounded displacement, not as a small D. In a
   * solid the mean-square displacement plateaus, so D = msd/4t is that plateau
   * divided by however long you happened to watch — it decays as 1/t and is
   * not a transport coefficient at all.
   *
   * Held against the liquid rather than against a fixed line, for the reason
   * #78 withdrew the same claim from the phase badge: rms/a < 0.35 is the
   * Lindemann criterion, and a hundred-particle crystal breaks it a few
   * percent of the time by nucleating a dislocation and gliding it — a row
   * lands one lattice vector over, ψ₆ never notices, and displacement from the
   * original sites jumps. CI caught exactly that here, rms/a 0.357 with ψ₆ at
   * 0.868, after the equilibration had already been tripled once for it.
   *
   * The separation is what survives. Fourteen replicates of this measurement:
   * cold 0.15–0.196, hot 1.65–2.19, a factor of 8. Asking for 3 leaves room
   * for the defect events, whose worst seen anywhere was 0.462 — still 3.6
   * times below the gentlest liquid.
   */
  chk('cold: the particles hold a lattice — ψ₆ near 0.9, displacement far below the liquid',
      at(0.15).psi > 0.75 && at(0.80).rmsOverA > 3 * at(0.15).rmsOverA,
      `ψ₆ ${at(0.15).psi.toFixed(3)}, rms/a ${at(0.15).rmsOverA.toFixed(3)} `
      + `vs liquid ${at(0.80).rmsOverA.toFixed(3)} `
      + `(${(at(0.80).rmsOverA / at(0.15).rmsOverA).toFixed(1)}x)`);
  chk('hot: the order is gone and the particles diffuse freely',
      at(1.50).psi < 0.35 && at(1.50).D > 2e-2,
      `ψ₆ ${at(1.50).psi.toFixed(3)}, D ${at(1.50).D.toExponential(1)}`);
  chk('ψ₆ falls as the system is heated',
      at(0.15).psi > at(0.45).psi && at(0.45).psi > at(1.50).psi,
      r.map(x=>`T${x.target}:${x.psi.toFixed(2)}`).join(' '));
  /*
   * Through the crystal, the liquid and the hot liquid — not through 0.45.
   * A hundred particles at T* = 0.45 almost always carry a defect that
   * diffuses: thirty replicates gave D from 4.6e-4 to 2.7e-2, never below
   * zero. But now and then they form a clean crystal, and since #101 the
   * readout is a slope, which in a clean crystal is zero with noise of either
   * sign — CI caught D(0.45) = −1.4e-4 against D(0.15) = 1.3e-5. Asking
   * D(0.15) < D(0.45) then compares two zeros, and it only ever held because
   * the old chord was positive by construction. The three links kept here
   * held thirty times in thirty with the narrowest margin a factor of 1.6
   * (D(0.8) at most 0.091, D(3.0) at least 0.149).
   */
  chk('diffusion rises as the system is heated',
      at(0.15).D < at(0.80).D && at(0.80).D < at(3.00).D,
      r.map(x=>`T${x.target}:${x.D.toExponential(1)}`).join(' '));
  /*
   * The two cold ones count as one. A hundred and fifty crystals at T* = 0.15
   * gave −2.08 ± 0.02, but one in twenty had a flaw in it and stood near −1.1,
   * which is where 0.30 is anyway (−0.92 ± 0.20, down to −1.05). CI drew two
   * such, −1.01 against −1.02. From there up nothing came near its neighbour:
   * 0.30 at most −0.22 in 230, 0.45 at least −0.05 in 96, 0.80 at 2.7 ± 0.05.
   */
  chk('pressure rises with temperature at fixed density',
      Math.max(at(0.15).P, at(0.30).P) < at(0.45).P
        && [0.45, 0.80, 1.50, 3.00].every((T, i, a) => i === 0 || at(T).P > at(a[i-1]).P),
      r.map(x=>`T${x.target}:${x.P.toFixed(2)}`).join(' '));
}

// ── D is zero in a solid, and zero is a claim about its sign ─────────────
/*
 * The readout used to be the chord, ⟨r²⟩/4t, which is exactly what the label
 * ⟨r²⟩ = 4Dt says — and is right wherever that law is right. In a solid it is
 * not: the particles are caged, ⟨r²⟩ plateaus, and the chord is that plateau
 * divided by however long the page has been open. Measured at T* = 0.15,
 * ρ = 0.8: 1.4e-2 half a time unit after the reference, 5.0e-3 at t = 2,
 * 7.4e-4 at t = 10, 1.8e-4 at t = 100 — a factor of 23, with the first
 * readings within a factor of three of a real liquid's 4e-2.
 *
 * A magnitude bound cannot catch that. By t = 30 the chord is already down to
 * 4.6e-4 against the liquid's 4.5e-2, so "much smaller than a liquid" passes
 * either way. What separates them is the sign. A plateau divided by t is
 * positive every single time; a slope through a plateau is as often below
 * zero as above it. Sixteen independently built crystals:
 *
 *              mean        sd        t = mean/(sd/√16)   below zero
 *   chord     4.57e-4   5.70e-4           3.21             0 / 16
 *   slope     2.60e-4   1.01e-3           1.04             8 / 16
 *
 * The bound is distribution-free: under "D is zero" the count below zero is
 * Binomial(16, ½), so 2 through 14 is a one-in-nineteen-hundred failure and
 * the chord's nought is a one-in-sixty-five-thousand event. The slope's mean
 * is pulled up by one crystal in the sixteen reading 4.0e-3 — a dislocation
 * nucleating and gliding, which is the same event tests already document for
 * the Lindemann ratio — so the magnitude below is stated as a median.
 */
{
  const t0 = Date.now();
  const d = await page.evaluate(new Function(`${MK}
    const solid = [], wandered = [];
    for (let r = 0; r < 16; r++) {
      M.build(mk({ T: 0.15, rho: 0.8 }));
      for (let i = 0; i < 20000; i++) { M.step(); if (i % 10 === 0) M.setTemperature(0.15); }
      M.takeMsdReference();
      for (let i = 0; i < 7500; i++) M.step();
      solid.push(M.diffusion()); wandered.push(Math.sqrt(M.msd()) / M.system().a);
    }
    const { D: liquid, rmsOverA: flowed } = M.measure(mk({ T: 0.80, rho: 0.8 }), { equil: 6000, sample: 7500 });
    return { solid, liquid, wandered, flowed };`));
  const below = d.solid.filter((x) => x < 0).length;
  const med = [...d.solid].map(Math.abs).sort((a, b) => a - b)[8];
  chk('a solid does not diffuse: D is as often below zero as above it',
      below >= 2 && below <= 14,
      `${below}/16 crystals read below zero, median |D| ${med.toExponential(2)} `
      + `(${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  chk('and it is far below the liquid measured the same way',
      med < 0.005 * d.liquid,
      `median |D| ${med.toExponential(2)} vs liquid ${d.liquid.toExponential(2)} `
      + `— ${(100 * med / d.liquid).toFixed(2)}%`);
  /*
   * How far the particles got in the same time, so a ratio of two things
   * measured the same way and not of a transport coefficient against a
   * plateau. It was asked of one crystal, and a crystal now and then has a
   * flaw in it that glides: a row or two land one lattice vector over, rms/a
   * is 0.45 and not 0.16, and the check was red in 2 runs of 36. The middle
   * one of sixteen does not mind. Over 160 crystals and 160 liquids that is
   * 0.161 against 1.99 ± 0.19, and the ratio is below 8.9 once in ten thousand.
   */
  const middle = [...d.wandered].sort((a, b) => a - b)[8];
  chk('melting is a transition, not a slope: displacement jumps by an order of magnitude',
      d.flowed > 7 * middle && middle > 0,
      `rms/a ${middle.toFixed(3)} → ${d.flowed.toFixed(3)} (${(d.flowed / middle).toFixed(1)}×)`);
}

// ── The thermostat delivers the temperature it is asked for ───────────
{
  const r = await page.evaluate(new Function(`${MK}
    return [0.2, 0.6, 1.2, 2.5].map(T => {
      const s = M.measure(mk({ T, rho:0.8 }), { equil:5000, sample:5000 });
      return { want:T, got:s.T };
    });`));
  // Averaged over the sampling window, not read off the last step. A single
  // instantaneous reading is off by 1–14% — with a hundred particles the
  // temperature swings by about 1/√N and the thermostat only corrects every
  // tenth step — so the old 12% bound sat inside its own noise and failed
  // roughly one run in three. The time average lands within 0.1%, which is a
  // far stronger statement as well as a reliable one.
  chk('the measured temperature is the mean kinetic energy, and it matches the target',
      r.every((x) => Math.abs(x.got - x.want)/x.want < 0.01),
      r.map(x=>`${x.want}→${x.got.toFixed(4)}`).join(' '));
}

// ── g(r) is the structural fingerprint ────────────────────────────────
{
  const r = await page.evaluate(new Function(`${MK}
    const sample = (T, rho) => {
      M.build(mk({ T, rho }));
      for (let i=0;i<6000;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
      // accumulate g(r) over a stretch of the run
      const acc = new Array(M.GR_BINS).fill(0); let frames = 0;
      for (let k=0;k<40;k++){
        for (let i=0;i<200;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
      }
      return { T, rho };
    };
    // The page's own accumulator is easier to read out: run it and ask.
    const grOf = (T, rho, steps=12000) => {
      M.build(mk({ T, rho }));
      for (let i=0;i<steps;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
      return null;
    };
    // Count peaks directly from a fresh accumulation instead.
    const measureGr = (T, rho) => {
      M.build(mk({ T, rho }));
      for (let i=0;i<6000;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
      const bins = M.GR_BINS, max = M.GR_MAX, acc = new Array(bins).fill(0);
      let frames = 0;
      const S = M.system();
      for (let f=0; f<60; f++) {
        for (let i=0;i<120;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
        const hist = new Array(bins).fill(0);
        for (let i=0;i<S.N-1;i++) for (let j=i+1;j<S.N;j++){
          let dx=S.x[i]-S.x[j], dy=S.y[i]-S.y[j];
          dx-=S.Lx*Math.round(dx/S.Lx); dy-=S.Ly*Math.round(dy/S.Ly);
          const rr=Math.hypot(dx,dy);
          if(rr<max) hist[Math.floor(rr/(max/bins))]+=2;
        }
        const dens=S.N/(S.Lx*S.Ly);
        for(let b=0;b<bins;b++){
          const r0=b*(max/bins), r1=r0+(max/bins);
          const ideal=Math.PI*(r1*r1-r0*r0)*dens*S.N;
          acc[b]+=ideal>0?hist[b]/ideal:0;
        }
        frames++;
      }
      const g = acc.map(v=>v/frames);
      // first peak, and how much structure survives past r = 2.5
      const firstPeak = Math.max(...g.slice(0, Math.floor(bins*1.6/max)));
      const far = g.slice(Math.floor(bins*2.5/max));
      const farSpread = Math.max(...far) - Math.min(...far);
      const nearZero = g.slice(0, Math.floor(bins*0.8/max));
      return { firstPeak, farSpread, maxNearZero: Math.max(...nearZero) };
    };
    return { solid: measureGr(0.15, 0.8), liquid: measureGr(0.9, 0.8),
             gas: measureGr(2.5, 0.10) };`));
  chk('g(r) is zero inside the core — particles never overlap',
      r.solid.maxNearZero < 0.05 && r.liquid.maxNearZero < 0.05,
      `solid ${r.solid.maxNearZero.toFixed(3)}, liquid ${r.liquid.maxNearZero.toFixed(3)}`);
  chk('a solid keeps structure out to the far shells; a liquid does not',
      r.solid.farSpread > r.liquid.farSpread * 1.5,
      `solid ${r.solid.farSpread.toFixed(3)} vs liquid ${r.liquid.farSpread.toFixed(3)}`);
  chk('a dilute gas has almost no structure at all',
      r.gas.farSpread < r.liquid.farSpread,
      `gas ${r.gas.farSpread.toFixed(3)}`);
  chk('every phase still has a first neighbour peak above 1',
      r.solid.firstPeak > 1.5 && r.liquid.firstPeak > 1.2,
      `solid ${r.solid.firstPeak.toFixed(2)}, liquid ${r.liquid.firstPeak.toFixed(2)}`);
}

// ── Condensation: a droplet is not put there ──────────────────────────
// Two observables, because they answer different questions. The condensed
// fraction asks whether the particles have gathered at all — thermodynamics,
// and reproducible run to run. The largest blob asks whether the droplets have
// finished merging, which is kinetics: nucleation happily leaves two drops
// that meet much later, so that one is averaged over replicates.
{
  const r = await page.evaluate(new Function(`${MK}
    const run = (T) => {
      M.build(mk({ T, rho:0.12 }));
      for (let i=0;i<66000;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
      for (let i=0;i<8000;i++){ M.step(); if(i%20===0) M.setTemperature(T); }
      return { lc: M.largestCluster(), cf: M.condensedFraction() };
    };
    const mean = (a) => a.reduce((s,x)=>s+x,0)/a.length;
    // Five. One in thirty is still two drops of half the size when time is up,
    // and with two runs that was enough to bring the mean near the bound.
    const cold = [0,1,2,3,4].map(() => run(0.35));
    return { coldCf: mean(cold.map(c=>c.cf)), coldLc: mean(cold.map(c=>c.lc)),
             hot: run(1.5) };`));
  chk('cooled and dilute, the particles gather into a condensed phase',
      r.coldCf > 0.6, `${(r.coldCf*100).toFixed(0)}% of particles have neighbours`);
  chk('heated, the same system is a dispersed gas',
      r.hot.cf < 0.2, `${(r.hot.cf*100).toFixed(0)}%`);
  chk('and that condensed phase collects into essentially one droplet',
      r.coldLc > 0.6, `${(r.coldLc*100).toFixed(0)}% in the largest cluster`);
  chk('the difference is large — this is a transition, not a trend',
      r.coldLc > r.hot.lc * 2.5,
      `${(r.coldLc*100).toFixed(0)}% vs ${(r.hot.lc*100).toFixed(0)}%`);
}

// ── Maxwell–Boltzmann emerges from a single starting speed ────────────
//
// Every particle is seeded at exactly speed 1, so at t = 0 the distribution is
// a spike where Maxwell and Boltzmann want a spread. χ² against the 2D form is
// the obvious way to say so, but it is a poor statistic here: build() also
// subtracts the centre-of-mass drift, a random vector of size ~1/√N, which
// smears the spike by a random amount. Over 60 builds χ² came out 120–778,
// mean 356, sd 138 — so the old "> 100" bound sat under two sigma from the
// mean and duly went red on CI at 88.
//
// The width of the spike is the thing actually being claimed, so measure that
// instead: the coefficient of variation of the speeds. It separates cleanly —
// 0.002–0.173 at t = 0 against 0.438 once relaxed, next to √(4/π − 1) = 0.523
// for a true 2D Maxwell–Boltzmann — and it says "every particle gets the same
// one" directly rather than through a goodness-of-fit proxy.
{
  const r = await page.evaluate(new Function(`${MK}
    const T = 1.0;
    const cv = (v) => { const m = v.reduce((a,b)=>a+b,0)/v.length;
      return Math.sqrt(v.reduce((s,x)=>s+(x-m)**2,0)/v.length)/m; };
    // Five fresh builds, so the claim is about the seeding and not about one
    // lucky draw of the drift that gets subtracted out of it.
    const cvSeeded = [];
    for (let k=0;k<5;k++){ M.build(mk({ T, rho:0.5 }));
      cvSeeded.push(cv(Array.from(M.speeds()))); }

    M.build(mk({ T, rho:0.5 }));
    const before = Array.from(M.speeds());
    for (let i=0;i<20000;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
    // Chi-square-ish comparison against P(v) ∝ v·exp(−v²/2T) in 2D.
    const compare = (v, Tm) => {
      const bins = 14, vMax = 3.2*Math.sqrt(Tm);
      const obs = new Array(bins).fill(0);
      for (const s of v) { const b=Math.floor(s/vMax*bins); if(b>=0&&b<bins) obs[b]++; }
      const exp = [];
      for (let b=0;b<bins;b++){
        const a=b*vMax/bins, c=(b+1)*vMax/bins;
        // integral of (v/T)exp(-v^2/2T) is -exp(-v^2/2T)
        exp.push(Math.exp(-a*a/(2*Tm)) - Math.exp(-c*c/(2*Tm)));
      }
      const n = v.length, se = exp.reduce((s,x)=>s+x,0);
      let chi = 0;
      for (let b=0;b<bins;b++){ const e=n*exp[b]/se; if(e>3) chi += (obs[b]-e)**2/e; }
      return chi;
    };
    // Twenty looks, a thousand steps apart. One look at a hundred particles
    // gives χ² = 8.5 ± 4.2 with a tail past 30, and failed once in 760 runs.
    let chiAfter = 0, cvAfter = 0;
    for (let k=0;k<20;k++){
      for (let i=0;i<1000;i++){ M.step(); if(i%10===0) M.setTemperature(T); }
      const v = Array.from(M.speeds());
      chiAfter += compare(v, M.temperature())/20; cvAfter += cv(v)/20;
    }
    const Tm = M.temperature();
    return { chiBefore: compare(before, 1.0), chiAfter, Tm,
             cvSeeded, cvAfter,
             meanKE: M.kinetic()/M.system().N };`));
  const MB_CV = Math.sqrt(4 / Math.PI - 1);          // 0.5227 in two dimensions
  const worstSeeded = Math.max(...r.cvSeeded);
  chk('the speeds start off *not* Maxwell–Boltzmann (every particle gets the same one)',
      worstSeeded < 0.25,
      `spread/mean ≤ ${worstSeeded.toFixed(4)} across 5 builds, against ${MB_CV.toFixed(4)} for Maxwell–Boltzmann`);
  chk('collisions drive them onto the Maxwell–Boltzmann distribution',
      Math.abs(r.cvAfter - MB_CV) < 0.06 && r.cvAfter > worstSeeded * 2
      && r.chiAfter < r.chiBefore / 5 && r.chiAfter < 15,
      `spread/mean ${worstSeeded.toFixed(4)} → ${r.cvAfter.toFixed(4)} (want ${MB_CV.toFixed(4)}), `
      + `χ² ${r.chiBefore.toFixed(1)} → ${r.chiAfter.toFixed(1)}`);
  chk('T* really is the mean kinetic energy per particle',
      Math.abs(r.meanKE - r.Tm) < 1e-9, `${r.meanKE.toFixed(6)} vs ${r.Tm.toFixed(6)}`);
}

// ── The live page ─────────────────────────────────────────────────────
{
  // A clean page, not a reload: the controls now live in the query string,
  // so reloading would bring back whatever the last section left set.
  await page.goto(B, { waitUntil:'networkidle' }); await page.waitForTimeout(500);
  await setV('speed', 40);
  await page.click('#preset-list .mol-btn[data-key="solid"]');
  await page.waitForFunction(() => {
    const t = document.getElementById('out-psi').textContent;
    return /^[\d.]+$/.test(t) && parseFloat(t) > 0;
  }, { timeout: 40000 }).catch(()=>{});
  // Wait on simulated time, not wall-clock: on a loaded runner the same
  // number of milliseconds buys far fewer frames, and what the readout is
  // reporting on is how far the run has got, not how long you waited.
  await page.waitForFunction(() => window.__md.time() > 12, null, { timeout: 60000 });
  const psiSolid = parseFloat(await txt('out-psi'));
  chk('the solid preset settles at high order', psiSolid > 0.6, String(psiSolid));

  // Report the two quantities the classification is made of, so a failure
  // says which one moved instead of leaving it to be guessed at.
  const solidState = await page.evaluate(() => {
    const M = window.__md, S = M.system();
    return { phase: document.getElementById('out-phase').textContent.trim(),
      psi: M.psi6(), rmsOverA: Math.sqrt(M.msd()) / S.a,
      T: M.temperature(), t: M.time() };
  });
  /*
   * "Says solid" is what this used to assert, and the data does not support
   * it. Measured over 40 runs of this preset: at t = 12 the ratio ran
   * 0.158-0.332 and every run read solid, but at t = 30 it ran 0.151-0.462 and
   * four had crossed the 0.35 Lindemann line — median 0.180 at both times, so
   * it is the tail that grows, not the baseline. CI caught one at t = 12.2
   * with ψ₆ 0.929, an unusually *well* ordered crystal.
   *
   * That is a dislocation gliding through a hundred-particle crystal: a row
   * ends up one lattice vector over, ψ₆ never notices, and displacement from
   * the original sites jumps by about a lattice spacing. Real behaviour of the
   * model, and the note in phases.js explains why the badge is left to report
   * it. Raising the threshold is not on offer either — 0.35 is the Lindemann
   * criterion, and a "solid" that tolerates 0.5 is not claiming anything.
   *
   * So the claim is withdrawn down to what holds every time: this preset is
   * a condensed, ordered phase, never a liquid and never a gas. Across 60
   * runs the readout was only ever solid or melting.
   *
   * What that costs is worth naming. Disabling the classifier's solid branch
   * outright makes it fall through to melting, and this check accepts that —
   * planted and confirmed. Nothing here can tell a defective crystal from a
   * broken classifier, because the readout gives them the same word. The
   * displacement check below is the compensation: it holds the quantity the
   * classifier decides on, and separates the two presets by 8x.
   */
  chk('and the phase readout is a condensed ordered phase, never liquid or gas',
      /solid|고체|固体|melt|융해|熔/.test(solidState.phase),
      `${solidState.phase} — ψ₆ ${solidState.psi.toFixed(3)} (needs > 0.5), `
      + `rms/a ${solidState.rmsOverA.toFixed(3)} (0.35 splits solid from melting), `
      + `T* ${solidState.T.toFixed(3)}, t ${solidState.t.toFixed(1)}`);

  // Twelve units of its own time, as the solid was given. Four seconds of the
  // clock were as many as the machine could make of them.
  const poured = await page.evaluate(() => {
    document.querySelector('#preset-list .mol-btn[data-key="liquid"]').click();
    return window.__md.time();
  });
  await page.waitForFunction((t) => window.__md.time() > t + 12, poured, { timeout: 90000 });
  const psiLiquid = parseFloat(await txt('out-psi'));
  chk('the liquid preset drops the order well below the solid',
      psiLiquid < psiSolid * 0.7, `${psiSolid} → ${psiLiquid}`);
  chk('and the phase readout no longer says solid',
      !/^solid|^고체|^固体/.test(await txt('out-phase')), await txt('out-phase'));

  /*
   * And the displacement the classifier actually decides on, held between the
   * two presets rather than against a fixed line. A solid vibrates about its
   * sites and stays there; a liquid's displacement runs away without bound, so
   * the gap widens the longer either runs and no threshold has to be tuned.
   *
   * Measured over 8 pairs: solid 0.164-0.198, liquid 1.54-1.94, a ratio of at
   * least 8. Asking for 3 leaves room for the defect events described above —
   * the worst solid seen anywhere was 0.462, which is still a factor of 3.3
   * below the gentlest liquid.
   */
  const rmsLiquid = await page.evaluate(() => {
    const M = window.__md, S = M.system();
    return Math.sqrt(M.msd()) / S.a;
  });
  chk('and its particles have travelled far further than the solid ever does',
      rmsLiquid > 3 * solidState.rmsOverA && rmsLiquid > 1,
      `rms/a ${solidState.rmsOverA.toFixed(3)} → ${rmsLiquid.toFixed(3)}, `
      + `ratio ${(rmsLiquid / solidState.rmsOverA).toFixed(1)}x (needs 3x and > 1)`);
}
{
  await page.click('#preset-list .mol-btn[data-key="gas"]');
  await page.waitForTimeout(2500);
  const t = parseFloat(await txt('out-t'));
  chk('the gas preset holds its temperature near 1.5',
      Math.abs(t - 1.5) / 1.5 < 0.2, String(t));
  chk('the energy readout is finite everywhere',
      /^-?[\d.]+$/.test(await txt('out-e')), await txt('out-e'));
}
{
  await page.click('#pause-btn'); await page.waitForTimeout(300);
  const a = await page.evaluate(()=>window.__md.time());
  await page.waitForTimeout(600);
  const b = await page.evaluate(()=>window.__md.time());
  chk('Pause stops the integrator', Math.abs(b-a) < 1e-9, `${a} → ${b}`);
  await page.click('#pause-btn'); await page.waitForTimeout(400);
  chk('Resume starts it again', (await page.evaluate(()=>window.__md.time())) > b);
}
{
  // With the integrator live the canvas differs every frame, so comparing
  // pixels would pass whatever the control did — including nothing. Each one is
  // held to the thing it is supposed to change in the model instead.
  //
  // Freezing matters as much as the signature: the measured temperature is in
  // there so that Quench (which changes velocities and nothing else) can be
  // seen, and while the integrator runs that value drifts on its own. Planting
  // a deliberately dead entry in this list still passed until the clock was
  // stopped.
  await page.evaluate(() => window.__md.setRunning(false));
  const sig = async () => {
    await page.waitForTimeout(320);
    return page.evaluate(() => {
      const p = window.__md.params(), S = window.__md.system();
      return JSON.stringify([p.T, p.rho, p.n, p.steps, p.thermostat, p.trails,
        S.N, S.Lx.toFixed(6), window.__md.temperature().toFixed(6)]);
    });
  };
  const dead = [];
  const acts = [
    ['temp', () => setV('temp', 2.2)],
    ['density', () => setV('density', 0.5)],
    ['count', () => setV('count', 12)],
    ['speed', () => setV('speed', 25)],
    ['preset melting', () => page.click('#preset-list .mol-btn[data-key="melting"]')],
    ['quench', () => page.click('#quench-btn')],
    ['thermostat', () => page.click('#thermostat')],
    ['trails', () => page.click('#trails')],
  ];
  let before = await sig();
  for (const [name, act] of acts) {
    await act();
    const after = await sig();
    if (after === before) dead.push(name);
    before = after;
  }
  chk('every control changes the model it claims to', dead.length===0, dead.join(','));
  await page.evaluate(() => window.__md.setRunning(true));

  // `trails` is the one control that is purely a drawing choice, so it is the
  // one that has to be checked in pixels — on a frozen frame, where the only
  // thing that can differ is the overlay itself.
  await page.click('#trails');                 // back off
  await page.waitForTimeout(700);
  await page.click('#pause-btn'); await page.waitForTimeout(250);
  const off = (await page.locator('#stage').screenshot()).toString('base64');
  await page.click('#trails'); await page.waitForTimeout(250);
  const on = (await page.locator('#stage').screenshot()).toString('base64');
  chk('Show paths actually draws the paths', off !== on,
      `${off.length} vs ${on.length} bytes, frozen frame`);
  await page.click('#pause-btn');
  await page.click('#reset-btn'); await page.waitForTimeout(400);
}
{
  const h1 = () => page.evaluate(()=>document.querySelector('h1').textContent.trim());
  const en = await h1();
  await lang(page, 'ko');
  const ko = await h1();
  await lang(page, 'zh');
  const zh = await h1();
  await lang(page, 'en');
  chk('title translates en/ko/zh and returns', ko!==en && zh!==en && zh!==ko && (await h1())===en,
      `${en} | ${ko} | ${zh}`);
  const bad = await page.evaluate(()=>{ const b=[];
    document.querySelectorAll('[data-i18n]').forEach(el=>{ if(!window.i18n.t(el.dataset.i18n)) b.push(el.dataset.i18n); });
    return b; });
  chk('every data-i18n key resolves', bad.length===0, bad.join(','));
}
{
  const shot = async () => (await page.locator('#stage').screenshot()).toString('base64');
  const a = await shot(); await page.waitForTimeout(700); const b = await shot();
  chk('canvas animates', a!==b && a.length>3000, `len ${a.length}`);
}
chk('no console errors after the whole run', errs.length===0, errs.slice(0,3).join(' | '));
await page.close();

for (const w of [320, 390, 768]) {
  const p = await browser.newPage({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2 });
  await p.goto(B, { waitUntil:'networkidle' });
  await p.waitForTimeout(600);
  const o = await p.evaluate(()=>({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
  chk(`no horizontal overflow at ${w}px`, o.doc <= o.win+1, `doc=${o.doc} win=${o.win}`);
  await p.close();
}

await finish('States of matter');
