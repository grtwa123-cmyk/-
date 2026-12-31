/*
 * The whole catalogue, one invariant at a time.
 *
 * Six behaviours are promised on every page — theme, language, URL state,
 * reduced motion, fonts, audio — and each was verified on a handful of sample
 * pages: reduced motion on 14 of 38, CSV on 4, URL state on 3, theme, fonts
 * and audio on 2 apiece. Sampling leaks, and we know the rate: a one-off sweep
 * of all 38 found four reduced-motion violations the 14-page list had never
 * touched — phases and electrolysis animating at rest, epidemic and expression
 * animating after Start, each behind a notice reading "paused".
 *
 * So this asks one cheap question per page per guarantee, and leaves the
 * thorough interrogation to the suites that already do it well. The split is
 * deliberate: a sweep that tried to be thorough would cost more minutes than
 * anyone will spend, and the failure it exists to catch — a page that opted
 * out of a site-wide behaviour entirely — is visible from one question.
 *
 * What is NOT claimed here. The theme pass asserts the page repaints, not that
 * its contrast is sound; tests/theme.test.mjs measures that, on every page.
 */
import fs from 'node:fs';
import path from 'node:path';
import { browser, chk, url, serveCdn, finish, ROOT } from './lib/harness.mjs';

const PAGES = fs.readdirSync(path.join(ROOT, 'experiments'))
  .filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5)).sort();

/**
 * Take the catalogue three pages at a time, each worker in a context of its
 * own. Nothing here depends on the order the pages are visited in, and one
 * page at a time the passes below spent six minutes mostly waiting.
 */
async function eachPage(options, visit, setup) {
  const queue = PAGES.slice();
  await Promise.all(Array.from({ length: 3 }, async () => {
    const ctx = await browser.newContext(options);
    if (setup) await setup(ctx);
    const page = await ctx.newPage();
    while (queue.length) await visit(page, queue.shift());
    await ctx.close();
  }));
}

/**
 * A legal, non-default value for the first range control on a page, read out
 * of the markup rather than the browser: the URL pass needs it before the page
 * loads, and parsing four attributes is cheaper than a round trip.
 */
function urlProbe(name) {
  const html = fs.readFileSync(path.join(ROOT, 'experiments', `${name}.html`), 'utf8');
  for (const tag of html.match(/<input[^>]*type="range"[^>]*>/g) || []) {
    const at = (k) => (tag.match(new RegExp(`${k}="([^"]*)"`)) || [])[1];
    const id = at('id'), min = Number(at('min')), max = Number(at('max'));
    const step = Number(at('step')) || 1, value = Number(at('value'));
    if (!id || !Number.isFinite(min) || !Number.isFinite(max)) continue;
    if (tag.includes('data-url="skip"')) continue;
    // A step off the default, staying inside the range and on the grid.
    const up = value + step, down = value - step;
    const want = up <= max ? up : down >= min ? down : null;
    if (want === null) continue;
    return { id, want: Number(want.toFixed(6)) };
  }
  return null;
}

// ── Pass A: two loads per page — clean, then with a control in the URL ──
{
  // Before any page script runs: record whether an AudioContext is ever
  // constructed. A page that opens one on load rather than on a gesture is
  // blocked by every browser's autoplay policy and silent thereafter.
  const countAudio = (ctx) => ctx.addInitScript(() => {
    window.__audioOpened = 0;
    for (const k of ['AudioContext', 'webkitAudioContext']) {
      const Real = window[k];
      if (!Real) continue;
      window[k] = function (...a) { window.__audioOpened++; return new Real(...a); };
      window[k].prototype = Real.prototype;
    }
  });

  const noRestore = [], audio = [], fonts = [], flat = [], drifted = [], errs = [];
  const kept = [], notClimbing = [], nameless = [];
  let probed = 0, resettable = 0, watched = 0;

  /*
   * Every readout that is currently empty. Restricting the Reset check to
   * these is what makes it decisive: a readout showing a live noisy quantity
   * reads differently every time it is looked at and can say nothing, but one
   * that opened at zero, filled up, and did not go back to zero is a tally
   * that survived a Reset. The existing check compares controls only, so a
   * chart of recorded points or a running tally could sail through it.
   */
  /*
   * Which readouts are cumulative tallies is named here, not inferred.
   *
   * Inferring it was tried twice and failed twice, both times on chemotaxis.
   * "Opens empty and fills" describes a fit as well as a count, and a fit
   * does not behave like one: ℓ off a nearly-flat histogram opens at 24312,
   * comes down through 7269, 3818, 2829 towards 1000, and starts high again
   * after a Reset — read as a tally, a Reset that did nothing. Requiring it
   * to climb only swapped which readout slipped through, because the r²
   * beside it climbs. Requiring it to open at a literal 0 only swapped it
   * back, because a hopeless fit prints 0.000.
   *
   * There is no property of the numbers that separates a count from a
   * statistic, so the pages say which is which. Five of them carry one, and
   * a page that stops carrying one is named by the coverage check below
   * rather than quietly dropping out of it.
   */
  const TALLIES = {
    decay: ['out-decayed', 'out-halves', 'out-elapsed'],
    epidemic: ['out-r', 'out-time'],
    expression: ['out-time'],
    kinetics: ['out-c', 'out-collisions'],
    titration: ['out-pct'],
  };
  const tallies = (page, ids) => page.evaluate((keys) => Object.fromEntries(keys.map((id) => {
    const n = parseFloat((document.getElementById(id)?.textContent || '')
      .replace(/[^0-9.eE+-]/g, ''));
    return [id, Number.isFinite(n) ? n : null];
  })), ids);

  /** Every addressable control's value, as the page currently has it. */
  const controlState = (page) => page.evaluate(() => Object.fromEntries(
    [...document.querySelectorAll('input[id], select[id]')]
      .filter((e) => !['button', 'submit', 'reset', 'file', 'hidden'].includes(e.type))
      .map((e) => [e.id, e.type === 'checkbox' ? String(e.checked) : e.value])));

  await eachPage({ viewport: { width: 1100, height: 900 } }, async (page, name) => {
    // Reset means "the state this page opened in" — not the raw markup. A
    // page that adjusts its own controls at start-up (phases picks a preset)
    // must come back to what the reader first saw, or Reset is a control that
    // moves you somewhere new.
    try {
      await page.goto(url(`experiments/${name}.html`),
                      { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(450);
      const opened = await controlState(page);
      const btn = page.locator('#reset-btn, #reset').first();
      if (await btn.count() === 1 && await btn.isEnabled()) {
        resettable++;
        // Let it accumulate something first, so Reset has work to do.
        const start = page.locator('#start-btn, #launch-btn, #excite-btn').first();
        if (await start.count() === 1 && await start.isEnabled()) await start.click();
        /*
         * Two waits on conditions, no wall clock. First until every named
         * tally has started, then until every one of them has moved past
         * where it was — because "started" is not "climbing", and 600 ms of
         * head start is a property of the machine. CI caught that: kinetics
         * counts one molecule of C, and six hundred milliseconds later on a
         * two-core runner it had still counted one.
         */
        const ids = TALLIES[name] || [];
        const climbed = (before) => page.waitForFunction(([keys, was]) => keys.every((id) => {
          const n = parseFloat((document.getElementById(id)?.textContent || '')
            .replace(/[^0-9.eE+-]/g, ''));
          return Number.isFinite(n) && n > (was ? was[id] : 0);
        }), [ids, before], { timeout: 30000 }).catch(() => {});
        if (ids.length) await climbed(null);
        const mid = await tallies(page, ids);
        if (ids.length) await climbed(mid);
        const filled = await tallies(page, ids);
        await btn.click();
        // The counts are written with the next frame, and on a busy machine that
        // can be more than the 300 ms this used to give it: decay once read 13,
        // the last thing it had counted before the press.
        if (ids.length) {
          await page.waitForFunction(([keys, was]) => keys.every((id) =>
            !(parseFloat(document.getElementById(id).textContent.replace(/[^0-9.eE+-]/g, '')) >= was[id])),
            [ids, filled], { timeout: 8000 }).catch(() => {});
        }
        await page.waitForTimeout(300);
        const after = await controlState(page);
        const moved = Object.keys(opened).filter((k) => opened[k] !== after[k]);
        if (moved.length) {
          drifted.push(`${name} ${moved.slice(0, 2)
            .map((k) => `#${k} ${opened[k]}→${after[k]}`).join(', ')}`);
        }
        const back = await tallies(page, ids);
        for (const id of ids) {
          const a = mid[id], b = filled[id], c = back[id];
          if (!(a > 0) || !(b > a)) { notClimbing.push(`${name} #${id} ${a} → ${b}`); continue; }
          watched++;
          if (!(c < b)) kept.push(`${name} #${id} ${a} → ${b} → ${c}`);
        }
      }
    } catch (e) { errs.push(`${name}: ${e.message.slice(0, 50)}`); return; }

    const probe = urlProbe(name);
    const q = probe ? `?${probe.id}=${probe.want}` : '';
    try {
      await page.goto(url(`experiments/${name}.html${q}`),
                      { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(500);
    } catch (e) { errs.push(`${name}: ${e.message.slice(0, 50)}`); return; }

    if (probe) {
      probed++;
      const got = await page.evaluate((id) => document.getElementById(id)?.value, probe.id);
      if (Number(got) !== probe.want) noRestore.push(`${name} #${probe.id}: ${got} ≠ ${probe.want}`);
    }

    const state = await page.evaluate(async () => {
      await document.fonts.ready;
      return { opened: window.__audioOpened, hasFont: document.fonts.check('16px Pretendard') };
    });
    if (state.opened > 0) audio.push(`${name} (${state.opened})`);
    if (!state.hasFont) fonts.push(name);

    // Repaint on theme: a static strip of chrome, so an animating canvas
    // cannot make two themes differ for the wrong reason.
    const clip = { x: 0, y: 0, width: 900, height: 150 };
    const shot = async (m) => {
      await page.evaluate((t) => window.Theme.set(t), m);
      await page.waitForTimeout(120);
      return (await page.screenshot({ clip })).toString('base64');
    };
    const light = await shot('light'), dark = await shot('dark');
    if (light === dark) flat.push(name);
    await page.evaluate(() => window.Theme.set('auto'));

    /*
     * Everything a reader can operate has to have a name they can hear.
     *
     * Two did not, both on the pages that then carried their own chrome: the
     * quality select on blackhole and the time-rate slider on solarsystem,
     * which a screen reader announced as an unnamed combo box and an unnamed
     * slider. The slider's name was in all three dictionaries already and
     * wired to nothing, so this is the check that would have said so.
     */
    const unnamed = await page.evaluate(() => {
      const seen = (el) => (el.getAttribute('aria-label') || '').trim()
        || (el.getAttribute('title') || '').trim()
        || (document.getElementById(el.getAttribute('aria-labelledby') || '')?.textContent || '').trim()
        || el.textContent.trim();
      const bad = [];
      for (const el of document.querySelectorAll('button, a[href], [role="tab"], [role="button"]')) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (!seen(el)) bad.push(`${el.tagName.toLowerCase()}#${el.id || '?'} has no name`);
      }
      for (const el of document.querySelectorAll('input, select, textarea')) {
        if (el.type === 'hidden') continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const lab = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`))
          || el.closest('label') || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
        if (!lab) bad.push(`${el.tagName.toLowerCase()}#${el.id || '?'} has no label`);
      }
      return bad;
    });
    for (const u of unnamed) nameless.push(`${name} ${u}`);
  }, countAudio);

  chk(`every page loads (${PAGES.length} experiments)`, errs.length === 0, errs.slice(0, 3).join(' | '));
  chk(`a control set from the query string is restored — ${probed} pages with a slider`,
      noRestore.length === 0, noRestore.slice(0, 4).join(' | '));
  chk('no page opens an AudioContext before a gesture',
      audio.length === 0, audio.slice(0, 4).join(', '));
  chk('every page has its own typeface, not a system fallback',
      fonts.length === 0, fonts.slice(0, 4).join(', '));
  chk('every page repaints when the theme changes',
      flat.length === 0, flat.slice(0, 4).join(', '));
  chk('every control a reader can operate has a name they can hear',
      nameless.length === 0, nameless.slice(0, 5).join(' | '));
  chk(`and empties what the page had counted up — ${watched} tallies watched`,
      kept.length === 0, kept.slice(0, 4).join(' | '));
  chk('and every tally the pages are supposed to keep was climbing before it',
      notClimbing.length === 0, notClimbing.slice(0, 4).join(' | '));
  chk(`Reset returns a page to the state it opened in — ${resettable} pages with the button`,
      drifted.length === 0, drifted.slice(0, 4).join(' | '));
}

// ── The sliders are big enough to hit ────────────────────────────────────
/*
 * 158 range inputs across the catalogue, and the box they lived in was 4px
 * tall. The real hit height was 16 — the UA thumb overhangs by six either
 * side — measured by clicking at each vertical offset from the track centre
 * and watching for the value to move. WCAG 2.5.8 asks for 24, and the hit
 * height follows the box exactly once the box is taller than the thumb.
 *
 * So the box is what is checked here: it is the thing that regressed, it is
 * one property, and reading it costs nothing. The click-by-click measurement
 * that ties it to the real target is in the note beside the rule.
 */
{
  const thin = [];
  let sliders = 0;
  await eachPage({ viewport: { width: 390, height: 844 } }, async (page, name) => {
    await page.goto(url(`experiments/${name}.html`),
                    { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => [...document.querySelectorAll('input[type="range"]')]
      .map((el) => ({ id: el.id, h: Math.round(el.getBoundingClientRect().height) }))
      .filter((x) => x.h > 0));
    sliders += r.length;
    for (const x of r) if (x.h < 24) thin.push(`${name} #${x.id} ${x.h}px`);
  });
  chk(`every slider is at least 24px tall — ${sliders} of them`,
      thin.length === 0 && sliders > 140, thin.slice(0, 5).join(', ') || `only ${sliders} found`);
}

// ── Every keyboard stop is visible ───────────────────────────────────────
/*
 * `:focus { outline: none }` with a list of selectors that get a ring back
 * leaves anything off the list invisible, and the checkboxes and redox's two
 * metal selects both were.
 *
 * Four pages rather than all forty-seven — the rule is now universal, so this
 * is here to prove the ring renders rather than to enumerate the site, and
 * `tests/lint.mjs` refuses the blanket removal that caused it. redox carries
 * the selects, atom and circuit the checkboxes, and the landing page the links
 * nobody sees, whose ring is drawn round the card instead. What was reached is
 * asserted by kind: a walk that stopped at the header would find no fault.
 */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await ctx.newPage();
  const dark = [], kinds = new Set();
  let stops = 0;
  for (const name of ['index.html', 'experiments/redox.html',
                      'experiments/atom.html', 'experiments/circuit.html']) {
    await page.goto(url(name), { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(400);
    const seen = new Set();
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const r = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const kind = el.tagName.toLowerCase() + (el.type ? `[${el.type}]` : '');
        return {
          kind, key: `${kind} ${el.id || el.getAttribute('href') || el.textContent.trim().slice(0, 20)}`,
          visible: el.matches(':focus-visible'),
          ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0,
        };
      });
      if (!r) break;
      if (seen.has(r.key) || !r.visible) continue;
      seen.add(r.key);
      kinds.add(r.kind);
      stops++;
      if (!r.ring) dark.push(`${name} ${r.key}`);
    }
  }
  const missed = ['a', 'button[button]', 'select[select-one]', 'input[checkbox]', 'input[range]']
    .filter((k) => !kinds.has(k));
  chk(`every keyboard stop draws a focus ring — ${stops} distinct stops over four pages`,
      dark.length === 0 && missed.length === 0,
      dark.slice(0, 5).join(', ') || `never reached ${missed.join(', ')}`);
  await ctx.close();
}

// ── Pass B: the same catalogue under prefers-reduced-motion ──────────────
{
  const atRest = [], afterStart = [], noNotice = [], broke = [];
  let started = 0;

  // With the CDN served from disk, or the two 3D pages are photographed
  // showing their "could not load" notice, which holds still very well.
  await eachPage({ reducedMotion: 'reduce', viewport: { width: 1100, height: 900 } },
  async (page, name) => {
    try {
      // Quality is chosen, or the black hole would lower it by itself between
      // one photograph and the next, and that is no animation.
      const still = name === 'blackhole' ? '?ui-quality=low' : '';
      await page.goto(url(`experiments/${name}.html${still}`),
                      { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(700);
    } catch (e) { broke.push(`${name}: ${String(e.message || e).split('\n')[0]}`); return; }

    /*
     * Everything from here is inside a catch that records the page, because
     * a sweep of thirty-eight pages that dies on one of them and names none
     * is no use. It happened: a screenshot hung on "waiting for element to
     * be stable" until Playwright's timeout, and the stack pointed at this
     * function, which every page goes through. The run reported no failing
     * check and exit 1.
     *
     * The screenshot also gets its own short deadline. The default is
     * thirty seconds of a single page refusing to settle, which is long
     * enough to threaten the job's own ceiling.
     */
    try {
      const stage = page.locator('#stage, canvas').first();
      if (await stage.count() === 0) return;
      /*
       * A viewport screenshot clipped to the stage, rather than an element
       * screenshot of it. The element path also waits for the element to be
       * stable and scrollable into view, and on blackhole that wait once never
       * ended.
       *
       * The deadline is twenty-five seconds because blackhole needs it. Its
       * shader integrates a photon geodesic per pixel, and under the software
       * GL that both CI and this container use one frame, and so one
       * screenshot, takes several seconds.
       */
      // Bring it into view before measuring — on orbit the stage sits below
      // the fold, and a clip taken from where it was is empty.
      await stage.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      const box = await stage.boundingBox();
      const vp = page.viewportSize();
      if (!box) return;
      const x = Math.max(0, Math.min(box.x, vp.width));
      const y = Math.max(0, Math.min(box.y, vp.height));
      const clip = {
        x, y,
        width: Math.min(box.width, vp.width - x),
        height: Math.min(box.height, vp.height - y),
      };
      if (clip.width < 1 || clip.height < 1) return;
      const shot = async () =>
        (await page.screenshot({ clip, timeout: 25000 })).toString('base64');

      if (await page.locator('.motion-notice').count() !== 1) noNotice.push(name);

      const a = await shot();
      await page.waitForTimeout(900);
      if (a !== (await shot())) atRest.push(name);

      // And after the reader presses the page's own Start: the gate freezes
      // the rAF timestamp, which does nothing for a loop that steps a fixed
      // count per callback and never reads the clock.
      const start = page.locator('#start-btn, #launch-btn, #excite-btn').first();
      if (await start.count() === 1 && await start.isEnabled()) {
        started++;
        await start.click();
        await page.waitForTimeout(400);
        const c = await shot();
        await page.waitForTimeout(900);
        if (c !== (await shot())) afterStart.push(name);
      }
    } catch (e) {
      broke.push(`${name}: ${String(e.message || e).split('\n')[0]}`);
    }
  }, serveCdn);

  chk('under reduced motion no page animates at rest',
      atRest.length === 0, atRest.slice(0, 5).join(', '));
  chk(`nor after its own Start is pressed — ${started} pages with one`,
      afterStart.length === 0, afterStart.slice(0, 5).join(', '));
  chk('and every one of them says so, with the notice that offers Play',
      noNotice.length === 0, noNotice.slice(0, 5).join(', '));
  chk('and every page could be photographed at all',
      broke.length === 0, broke.slice(0, 3).join(' | '));
}

/*
 * Pause has to stop the picture, not just the model.
 *
 * Two pages were gating their arithmetic on the pause flag and letting the
 * drawing run on regardless. On equilibrium the dots kept drifting round the
 * box — six per cent of the canvas changing while paused against six and a
 * half while running, so the button looked broken. On electrolysis the water
 * went on rippling off performance.now(), which the reduced-motion gate can
 * freeze but Pause cannot. Neither had a check: the pages' own suites asked
 * whether the simulation *clock* stopped, and it did.
 *
 * Worse, equilibrium's "canvas animates" check was passing because of it —
 * the block before it left the page frozen, and the ungated dots supplied the
 * motion. A bug was holding a check up.
 */
{
  const moving = [], broke = [], mute = [];
  let checked = 0;
  await eachPage({ viewport: { width: 1280, height: 1000 } }, async (page, name) => {
    try {
      await page.goto(url(`experiments/${name}.html`), { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(700);
      const btn = page.locator('#pause-btn');
      if (await btn.count() !== 1) return;
      // Some pages sit idle until their own Start.
      const start = page.locator('#start-btn, #launch-btn, #excite-btn').first();
      if (await start.count() === 1 && await start.isEnabled()) {
        await start.click();
        await page.waitForTimeout(500);
      }
      const stage = page.locator('#stage, canvas').first();
      if (await stage.count() === 0) return;
      await stage.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      const box = await stage.boundingBox();
      const vp = page.viewportSize();
      if (!box) return;
      const x = Math.max(0, Math.min(box.x, vp.width));
      const y = Math.max(0, Math.min(box.y, vp.height));
      const clip = { x, y, width: Math.min(box.width, vp.width - x),
                     height: Math.min(box.height, vp.height - y) };
      if (clip.width < 1 || clip.height < 1) return;
      const shot = async () =>
        (await page.screenshot({ clip, timeout: 25000 })).toString('base64');

      await btn.click();
      if (await btn.evaluate((b) => b.textContent.trim() !== window.i18n.t('waveResumeBtn'))) mute.push(name);
      await page.waitForTimeout(500);
      checked++;
      const a = await shot();
      await page.waitForTimeout(1000);
      if (a !== (await shot())) moving.push(name);
    } catch (e) {
      broke.push(`${name}: ${String(e.message || e).split('\n')[0]}`);
    }
  });
  chk(`Pause stops the picture, not only the clock — ${checked} pages with the button`,
      moving.length === 0, moving.slice(0, 5).join(', '));
  // A question that is run on a paused page looks for this word (assets/try.js).
  chk('and the button then offers to go on', mute.length === 0, mute.join(', '));
  chk('and every one of them could be photographed paused',
      broke.length === 0, broke.slice(0, 3).join(' | '));
}

/*
 * Every stage has to hand the display as many pixels as the display has.
 *
 * A canvas whose backing store is smaller than its CSS box times the device
 * pixel ratio is upscaled by the compositor: soft edges, blurred text, and
 * nothing in the page to say so. epidemic was doing it — 860 px of store
 * stretched over a 658 px box on a 2× screen, 1.31× where the other
 * forty-one pages are 2.00× or better — because it sized its canvas from the
 * width attribute in the markup and never looked at devicePixelRatio.
 *
 * Checked at 2×, because at 1× an under-sized store is indistinguishable
 * from a correct one.
 */
{
  /*
   * The two 3D pages fetch three.js from a CDN, which this container's browser
   * cannot reach and CI can — so without this the sweep measured 40 canvases
   * here and 42 there, and the two it dropped were the only ones on the site
   * whose backing store is not simply width × dpr. The check went green here
   * three times and red on CI on a page that had never been looked at locally.
   */
  const retina = { viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 2 };
  const soft = [], broke = [], exceptions = [];
  let measured = 0;
  /*
   * Pages that hand the display fewer pixels than it has, on purpose, with
   * the fraction they were built to use. blackhole ray-marches a geodesic per
   * pixel — up to 240 integration steps at Medium — so its preset renders at
   * 0.8 of the device ratio and offers High and Ultra to anyone who would
   * rather have the pixels than the frame rate. That is a different thing
   * from forgetting devicePixelRatio, and the check below proves which it is.
   */
  const BELOW_ON_PURPOSE = { blackhole: 0.8 };
  /*
   * It traces those rays on the processor here, there being no graphics card.
   * In a full window at 2× that starved whatever was opening beside it: crystal
   * took ten seconds on two cores where others take half of one, and on CI two
   * pages ran out their twenty-five. It hands the display the same share of a
   * small window.
   */
  const small = { width: 560, height: 420 };
  await eachPage(retina, async (page, name) => {
    try {
      await page.setViewportSize(name in BELOW_ON_PURPOSE ? small : retina.viewport);
      // Medium by choice: left to itself the page goes down to Low here, there
      // being no graphics card. That it opens at Medium is for its own suite.
      const fixed = name in BELOW_ON_PURPOSE ? '?ui-quality=medium' : '';
      await page.goto(url(`experiments/${name}.html${fixed}`),
                      { waitUntil: 'domcontentloaded', timeout: 25000 });
      /*
       * Wait for a canvas that has been laid out and sized, rather than half
       * a second. A page still booting reports a zero-width box and drops out
       * of the count, and on a slower runner enough of them dropped out to
       * take the coverage floor below its minimum — this check went red on CI
       * while passing here three times running. The two 3D pages need seconds,
       * not milliseconds, before their canvas exists at its real size.
       */
      await page.waitForFunction(() => {
        const c = document.querySelector('canvas');
        return c && c.width > 2 && c.getBoundingClientRect().width > 2;
      }, null, { timeout: 20000 }).catch(() => {});
      // Every one of them. Only the first was measured, and orbit's second,
      // its chart, was a 280 px picture enlarged to whatever width it had.
      const all = await page.$$eval('canvas', (cs) => cs.map((c) => {
        const box = c.getBoundingClientRect();
        return { id: c.id, store: c.width, css: Math.round(box.width),
                 dpr: window.devicePixelRatio, ratio: c.width / box.width };
      }).filter((r) => r.css >= 2 && r.store >= 2));
      for (const r of all) {
        measured++;
        const want = (BELOW_ON_PURPOSE[name] ?? 1) * r.dpr;
        // Allow a little slack for rounding, not for a halved store.
        if (r.ratio < want * 0.95) {
          soft.push(`${name} #${r.id} (${r.store} px store for a ${r.css} px box at ${r.dpr}× — `
            + `${r.ratio.toFixed(2)}×, wanted ${want.toFixed(2)}×)`);
        }
        if (name in BELOW_ON_PURPOSE) exceptions.push({ name, ...r });
      }
    } catch (e) {
      broke.push(`${name}: ${String(e.message || e).split('\n')[0]}`);
    }
  }, serveCdn);
  chk(`no stage is upscaled on a 2× display — ${measured} canvases measured`,
      soft.length === 0 && measured >= PAGES.length, soft.slice(0, 4).join(' | ') || `only ${measured} measured`);
  chk('and every one of them could be measured', broke.length === 0, broke.slice(0, 3).join(' | '));

  /*
   * The exception, held to the reason it was granted.
   *
   * Allowing blackhole to sit at 1.6× on a list would let a genuinely lost
   * devicePixelRatio hide behind the same number for ever. So the claim is
   * that the shortfall is the quality preset and nothing else: at Medium the
   * store is dpr × 0.8, and asking for High has to move it to the full dpr on
   * the same page in the same box. A page that had dropped the pixel ratio
   * would not move.
   */
  if (exceptions.some((e) => e.name === 'blackhole')) {
    const ctx = await browser.newContext({ ...retina, viewport: small });
    await serveCdn(ctx);
    const page = await ctx.newPage();
    await page.goto(url('experiments/blackhole.html'), { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__bh && document.querySelector('canvas')?.width > 2,
                               null, { timeout: 30000 }).catch(() => {});
    const seen = {};
    for (const q of ['medium', 'high', 'ultra']) {
      await page.evaluate((n) => window.__bh.preset(n), q);
      await page.waitForTimeout(300);
      seen[q] = await page.evaluate(() => {
        const c = document.querySelector('canvas');
        return c.width / c.getBoundingClientRect().width;
      });
    }
    const ok = Math.abs(seen.medium / (2 * 0.8) - 1) < 0.05
      && Math.abs(seen.high / 2 - 1) < 0.05
      && seen.ultra > seen.high * 1.1;
    chk('and the one stage below 2× is the quality preset saying so, not a lost ratio',
        ok, Object.entries(seen).map(([q, v]) => `${q} ${v.toFixed(2)}×`).join(', '));
    await ctx.close();
  }
}

await finish('sweep');
