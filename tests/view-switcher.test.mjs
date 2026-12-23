import { browser, chk, rows, BASE, url, finish, lang } from './lib/harness.mjs';
import { installCdnCache } from './lib/cdn-cache.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

// Counts come from the catalogue, not from a number typed here. Hard-coding
// them means every new experiment turns this suite red for no reason, which
// is exactly what happened when the 33rd was added.
const { EXPERIMENTS } = await import(
  pathToFileURL(path.resolve(import.meta.dirname, '..', 'assets/index/experiments.js')).href);
const TOTAL = EXPERIMENTS.length;
const CATS = EXPERIMENTS.reduce((a, e) => ((a[e.cat] = (a[e.cat] || 0) + 1), a), {});

const B = url('index.html');

/** The wall, up and still: its canvas is there and the loader has gone. */
const wallUp = (p) => p.waitForFunction(
  () => document.getElementById('loader').classList.contains('gone')
    && document.querySelector('#scene canvas'), null, { timeout: 30000 });
/** The arrival, or a turn, has finished and the frame loop has gone to sleep. */
const settle = (p) => p.waitForFunction(() => window.__wall.still(), null, { timeout: 30000 });

// ── 1. Default is still the wall, and it still boots ──────────────────
{
  const p = await browser.newPage({ viewport:{width:1280,height:860} });
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  p.on('console',m=>{ if(m.type()==='error') errs.push('C:'+m.text()); });
  await installCdnCache(p);
  await p.goto(B, { waitUntil:'domcontentloaded' });
  await wallUp(p).catch(()=>{});
  const st = await p.evaluate(()=>({
    gone: document.getElementById('loader')?.classList.contains('gone'),
    canvas: !!document.querySelector('#scene canvas'),
    tableHidden: document.getElementById('tableView').hidden,
    active: document.querySelector('#uiSwitch .ui-btn.active')?.dataset.ui }));
  chk('the default view is the wall, and it boots',
      st.gone && st.canvas && st.tableHidden && st.active==='wall',
      JSON.stringify(st));
  chk('wall boots with no errors', errs.length===0, errs.slice(0,2).join(' | '));
  await p.close();
}

// ── 1b. A card is a link: which presses open it, and which do not ─────
{
  const ctx = await browser.newContext({ viewport:{width:1280,height:860} });
  const p = await ctx.newPage();
  await installCdnCache(p);
  await p.goto(B, { waitUntil:'domcontentloaded' });
  await wallUp(p); await settle(p);
  const box = await p.locator('#scene canvas').boundingBox();
  // The upper card of the middle column. The last press below is the proof
  // that there is one here; until then every check could pass on bare wall.
  const x = box.x + box.width / 2, y = box.y + box.height * 0.3;
  const home = p.url();

  // A right click used to open the context menu and the experiment both.
  await p.mouse.click(x, y, { button: 'right' });
  await p.waitForTimeout(900);
  chk('a right click on a card opens nothing', p.url() === home, p.url());

  await p.mouse.move(x, y); await p.mouse.down();
  // Two moves and no more. A press this quick is a tap by the clock, so the
  // distance it covered is all that can tell it from one.
  await p.mouse.move(x - 160, y); await p.mouse.move(x, y);
  await p.mouse.up();
  await p.waitForTimeout(900);
  chk('nor does a drag that ends where it started', p.url() === home, p.url());

  await settle(p);
  await p.keyboard.down('Control');
  const [tab] = await Promise.all([
    ctx.waitForEvent('page', { timeout: 15000 }).catch(() => null),
    p.mouse.click(x, y),
  ]);
  await p.keyboard.up('Control');
  const opened = tab ? (await tab.waitForLoadState('domcontentloaded'), tab.url()) : 'no tab';
  chk('a click with Ctrl held opens it in a new tab and leaves the wall alone',
      /experiments\/\w+\.html$/.test(opened) && p.url() === home, `${opened}, wall at ${p.url()}`);
  if (tab) await tab.close();

  await p.bringToFront();
  await p.mouse.click(x, y);
  await p.waitForURL(/experiments\//, { timeout: 15000 }).catch(() => {});
  chk('and a plain click opens it here', p.url() === opened, `${p.url()} vs ${opened}`);
  await ctx.close();
}

// ── 1c. The wall from the keyboard ────────────────────────────────────
/*
 * The wall is a picture; what a keyboard and a screen reader use is the list
 * of links after the header. Moving through the list turns the wall to the
 * card the focus is on, so the two have to agree: press where that card
 * should now be, and the page that opens has to be the one that had focus.
 */
{
  const ctx = await browser.newContext({ viewport:{width:1280,height:860} });
  const p = await ctx.newPage();
  await installCdnCache(p);
  await p.goto(B, { waitUntil:'domcontentloaded' });
  await wallUp(p); await settle(p);
  const links = await p.$$eval('#wallLinks a', (as) => as.length);
  const names = [];
  let href = '', row = 0;
  for (const i of [0, 11, 30]) {
    row = i % 2;
    const f = await p.evaluate((n) => {
      const a = document.querySelectorAll('#wallLinks a')[n];
      a.focus();
      return { t: a.textContent.trim(), hint: document.getElementById('hint').textContent.trim(),
               href: a.getAttribute('href') };
    }, i);
    href = f.href;
    names.push(f.hint === f.t ? '' : `${f.t} → ${f.hint}`);
  }
  chk(`the wall names the card the keyboard is on — ${links} links`,
      links === TOTAL && names.every((n) => !n), names.filter(Boolean).join(' | '));
  await settle(p);
  const box = await p.locator('#scene canvas').boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height * (row ? 0.7 : 0.3));
  await p.waitForURL(/experiments\//, { timeout: 15000 }).catch(() => {});
  chk('and has turned to it: the card in the middle is the one that had focus',
      p.url().endsWith(href), `${p.url()} vs ${href}`);
  await ctx.close();
}

// ── 1d. Before the words are here ─────────────────────────────────────
/*
 * The table is built by a script, so what it says before the dictionary has
 * come is up to it, and it said projectileTitle, pendulumTitle, waveTitle down
 * all of its rows. On a quick connection nobody sees it. Here the dictionary is
 * held back, and then not sent at all.
 */
{
  const ctx = await browser.newContext({ serviceWorkers: 'block', locale: 'ko-KR' });
  await ctx.addInitScript(() => { localStorage.setItem('ui-mode', 'table'); });
  const p = await ctx.newPage();
  let send;
  const held = new Promise((ok) => { send = ok; });
  await p.route('**/i18n/**', async (r) => { if (await held) r.continue(); else r.abort(); });
  await p.goto(B, { waitUntil:'domcontentloaded' });      // the page is not loaded while a word of it is missing
  await p.waitForFunction(() => document.body.classList.contains('ui-table'));
  const inside = () => p.evaluate(() => document.getElementById('tableView').innerText);
  const early = await inside();
  chk('the table does not show the names of its words while they are on their way', !/[a-z][A-Z]\w/.test(early), early.slice(0, 80));
  send(true);
  await p.waitForSelector('.tv-table tbody tr', { timeout: 15000 }).catch(() => {});
  chk('and is there when they come', /포물선 운동/.test(await inside()), (await inside()).slice(0, 80));
  await p.close();

  const q = await ctx.newPage();
  await q.route('**/i18n/**', (r) => r.abort());
  await q.goto(B, { waitUntil:'load' });
  await q.waitForSelector('.tv-table tbody tr', { timeout: 15000 }).catch(() => {});
  const none = await q.evaluate(() => ({ text: document.getElementById('tableView').innerText, rows: document.querySelectorAll('.tv-table tbody tr').length }));
  chk('and with no dictionary to be had it is in the English of the page', none.rows === TOTAL && /Projectile Motion/.test(none.text) && !/[a-z][A-Z]\w/.test(none.text),
      (none.text.match(/\w*[a-z][A-Z]\w*/g) || [none.text]).slice(0, 6).join(' '));
  await ctx.close();
}

// ── 2. Switching to the table, and it sticks across a reload ──────────
{
  const ctx = await browser.newContext({ viewport:{width:1280,height:900} });
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await installCdnCache(p);
  await p.goto(B, { waitUntil:'domcontentloaded' });
  await wallUp(p);
  await p.click('#uiSwitch [data-ui="table"]');
  await p.waitForSelector('.tv-table tbody tr');
  const st = await p.evaluate(()=>({
    tableShown: !document.getElementById('tableView').hidden,
    sceneHidden: document.getElementById('scene').hidden,
    rows: document.querySelectorAll('.tv-table tbody tr').length,
    links: [...document.querySelectorAll('.tv-link')].map(a=>a.getAttribute('href')),
    bodyClass: document.body.className,
    saved: localStorage.getItem('ui-mode') }));
  chk('switching shows the table and hides the scene',
      st.tableShown && st.sceneHidden && st.bodyClass.includes('ui-table'), JSON.stringify(st.bodyClass));
  chk('and a reader who pressed the button is not told that the wall failed',
      await p.locator('#uiFallbackNote').isHidden());
  chk('table lists every experiment', st.rows === TOTAL, `${st.rows} rows`);
  chk('every row links to a real experiment page',
      st.links.length===TOTAL && st.links.every(h=>/^experiments\/.+\.html$/.test(h)), st.links.slice(0,2).join(','));
  chk('choice is persisted', st.saved === 'table', String(st.saved));

  // reload: table must come back WITHOUT touching the CDN
  const cdnHits = [];
  const p2 = await ctx.newPage();
  p2.on('request', r => { if (/cdn\.jsdelivr|cdnjs\./.test(r.url())) cdnHits.push(r.url()); });
  await p2.goto(B, { waitUntil:'networkidle' });
  await p2.waitForTimeout(1500);
  const st2 = await p2.evaluate(()=>({
    tableShown: !document.getElementById('tableView').hidden,
    active: document.querySelector('#uiSwitch .ui-btn.active')?.dataset.ui,
    rows: document.querySelectorAll('.tv-table tbody tr').length,
    canvas: !!document.querySelector('#scene canvas') }));
  chk('reload restores the table view', st2.tableShown && st2.active==='table' && st2.rows===TOTAL,
      JSON.stringify(st2));
  chk('table mode requests NO CDN scripts at all', cdnHits.length===0,
      cdnHits.slice(0,2).join(' | '));
  chk('table mode never creates a WebGL canvas', !st2.canvas, String(st2.canvas));
  await p2.close();
  await ctx.close();
}

// ── 3. Filters ────────────────────────────────────────────────────────
{
  const ctx = await browser.newContext({ viewport:{width:1280,height:900} });
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('ui-mode','table'); }catch(e){} });
  const p = await ctx.newPage();
  await p.goto(B, { waitUntil:'networkidle' });
  await p.waitForTimeout(800);
  const all = await p.evaluate(()=>document.querySelectorAll('.tv-table tbody tr').length);
  const counts = {};
  for (const cat of ['Physics','Chemistry','Biology']) {
    await p.click(`.tv-filter[data-cat="${cat}"]`);
    await p.waitForTimeout(250);
    counts[cat] = await p.evaluate(()=>document.querySelectorAll('.tv-table tbody tr').length);
  }
  chk('category filters split the catalogue exactly',
      all===TOTAL && counts.Physics===CATS.Physics && counts.Chemistry===CATS.Chemistry && counts.Biology===CATS.Biology &&
      counts.Physics+counts.Chemistry+counts.Biology===all,
      `all=${all} ${JSON.stringify(counts)}`);
  await p.click('.tv-filter[data-cat="All"]'); await p.waitForTimeout(250);
  chk('"All" restores the full list',
      (await p.evaluate(()=>document.querySelectorAll('.tv-table tbody tr').length))===TOTAL);
  await ctx.close();
}

// ── 4. The real prize: CDN blocked lands on the table, not a dead spinner ──
{
  const p = await browser.newPage({ viewport:{width:1280,height:900} });
  await p.route('**/cdnjs.cloudflare.com/**', r => r.abort());
  await p.route('**/cdn.jsdelivr.net/**', r => r.abort());
  await p.goto(B, { waitUntil:'domcontentloaded' });
  await p.waitForFunction(() => !document.getElementById('tableView').hidden, null,
                          { timeout: 20000 }).catch(() => {});
  const st = await p.evaluate(()=>({
    tableShown: !document.getElementById('tableView').hidden,
    rows: document.querySelectorAll('.tv-table tbody tr').length,
    note: !document.getElementById('uiFallbackNote').hidden,
    stuck: !document.getElementById('loader').classList.contains('gone') }));
  chk('CDN blocked: lands on the full table and says why, not on a dead spinner',
      st.tableShown && st.rows===TOTAL && st.note && !st.stuck, JSON.stringify(st));

  await p.close();
}

// ── 4a. The page's own script never arrives ───────────────────────────────
/*
 * Everything above needs boot.js. Without it the button for the table is a
 * button nobody is listening to, so the timer finds the table still hidden
 * and uncovers the list of links the page was served with.
 */
{
  const p = await browser.newPage({ viewport:{width:1280,height:900} });
  await p.route('**/assets/index/boot.js', r => r.abort());
  await p.goto(B, { waitUntil:'domcontentloaded' });
  await p.waitForFunction(() => document.body.classList.contains('plain'), null,
                          { timeout: 20000 }).catch(() => {});
  const seen = await p.evaluate(() => {
    // Found under the point where it is drawn: a clipped link has a size too.
    const seen = (a) => { a.scrollIntoView({ block: 'center' }); const b = a.getClientRects()[0];
      return b && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === a; };
    return { shown: [...document.querySelectorAll('#wallLinks a')].filter(seen).length,
             loading: document.getElementById('loader').getClientRects().length > 0 };
  });
  chk('without the page\'s own script it falls back to the plain list of every experiment',
      seen.shown === TOTAL && !seen.loading, JSON.stringify(seen));
  await p.close();
}

// ── 4b. A CDN that HANGS, which is the one that used to stick ─────────────
/*
 * Aborting is the easy half. A refused request rejects the script's onerror
 * straight away, boot.js catches it, and its own recovery does not write
 * anything down — so a test that aborts cannot see this defect at all, and
 * one written that way passed against the bug.
 *
 * A captive portal, a throttled tunnel or a proxy holding the connection does
 * not refuse: it hangs. Then nothing rejects, and the eight-second timeout in
 * index.html wins the race — and it recovers by calling .click() on the table
 * button, which ran the same handler a person's click runs and wrote "table"
 * into localStorage. One slow load and the wall was off for good: the stored
 * choice outlived the outage that caused it, so the next visit went straight
 * to the table with the network working perfectly.
 *
 * `ev.isTrusted` separates a person from element.click(). The fallback still
 * switches the view; it just no longer claims the reader asked for it.
 */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  const hang = () => new Promise(() => {});          // never fulfils, never aborts
  await p.route('**/cdnjs.cloudflare.com/**', hang);
  await p.route('**/cdn.jsdelivr.net/**', hang);
  await p.goto(B, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !document.getElementById('tableView').hidden, null,
                          { timeout: 20000 }).catch(() => {});
  const stalled = await p.evaluate(() => ({
    table: !document.getElementById('tableView').hidden,
    told: !document.getElementById('uiFallbackNote').hidden,
    saved: (() => { try { return localStorage.getItem('ui-mode'); } catch (e) { return 'unreadable'; } })(),
  }));
  chk('a CDN that hangs still lands on the table, and is not remembered as a choice',
      stalled.table && stalled.saved === null,
      `table=${stalled.table}, ui-mode=${JSON.stringify(stalled.saved)}`);
  // The recovery runs through the button's own handler, which hid the note on
  // every press: the wall turned into a table and nothing said why.
  chk('and says that the wall could not load', stalled.told);
  const blocked = stalled.table;

  // The network is fine again. Same profile, same storage, just a reload.
  await p.unroute('**/cdnjs.cloudflare.com/**', hang);
  await p.unroute('**/cdn.jsdelivr.net/**', hang);
  await installCdnCache(p);
  await p.goto(B, { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.querySelectorAll('#scene canvas').length > 0,
                          null, { timeout: 30000 }).catch(() => {});
  const back = await p.evaluate(() => ({
    wall: !document.getElementById('scene').hidden,
    canvas: document.querySelectorAll('#scene canvas').length,
    saved: (() => { try { return localStorage.getItem('ui-mode'); } catch (e) { return 'unreadable'; } })(),
  }));
  chk('one unreachable visit does not turn the wall off for good',
      blocked && back.wall && back.canvas > 0 && back.saved === null,
      `blocked→table ${blocked}, then wall=${back.wall} canvas=${back.canvas} `
      + `ui-mode=${JSON.stringify(back.saved)}`);
  await ctx.close();
}

// ── 5. i18n + keyboard + mobile ───────────────────────────────────────
{
  const ctx = await browser.newContext({ viewport:{width:1280,height:900} });
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('ui-mode','table'); }catch(e){} });
  const p = await ctx.newPage();
  await p.goto(B, { waitUntil:'networkidle' });
  await p.waitForTimeout(700);
  const en = await p.evaluate(()=>document.querySelector('.tv-link').textContent.trim());
  const enCol = await p.evaluate(()=>document.querySelector('.tv-table th:nth-child(2)').textContent.trim());
  await lang(p, 'ko');
  const ko = await p.evaluate(()=>document.querySelector('.tv-link').textContent.trim());
  const koCol = await p.evaluate(()=>document.querySelector('.tv-table th:nth-child(2)').textContent.trim());
  const koBtn = await p.evaluate(()=>document.querySelector('#uiSwitch [data-ui="table"]').textContent.trim());
  chk('table re-renders in Korean (titles, headers and the switcher)',
      ko!==en && koCol!==enCol && /[가-힣]/.test(ko+koCol+koBtn), `${en}/${ko} · ${enCol}/${koCol} · ${koBtn}`);
  await lang(p, 'en');
  // keyboard: the first row link must be reachable and be a real anchor
  const focusable = await p.evaluate(()=>{
    const a = document.querySelector('.tv-link'); a.focus();
    return { tag: document.activeElement.tagName, href: document.activeElement.getAttribute('href') }; });
  chk('rows expose real keyboard-reachable links',
      focusable.tag==='A' && /experiments\//.test(focusable.href||''), JSON.stringify(focusable));
  await ctx.close();
}
for (const w of [320, 390, 768]) {
  const ctx = await browser.newContext({ viewport:{width:w,height:820}, deviceScaleFactor:2 });
  await ctx.addInitScript(()=>{ try{ localStorage.setItem('ui-mode','table'); }catch(e){} });
  const p = await ctx.newPage();
  await p.goto(B, { waitUntil:'networkidle' });
  await p.waitForTimeout(700);
  /*
   * The document cannot overflow: index.css puts overflow:hidden on html and
   * body so the wall can own the viewport, and the scrolling happens inside
   * .table-view. That made the document-level measurement below unable to
   * fail — it read 390 = 390 while the method column's nowrap header was
   * being sliced off at the right edge. So measure the scroller itself, and
   * the table inside it, which is where the overflow actually lands.
   */
  const o = await p.evaluate(() => {
    const view = document.querySelector('.table-view');
    const table = document.querySelector('.tv-table');
    return { doc: document.documentElement.scrollWidth, win: window.innerWidth,
             view: view.scrollWidth, viewClient: view.clientWidth,
             table: Math.ceil(table.getBoundingClientRect().width) };
  });
  chk(`table: no horizontal overflow at ${w}px`, o.doc <= o.win + 1, `doc=${o.doc} win=${o.win}`);
  chk(`and the table itself fits the column it is in at ${w}px`,
      o.view <= o.viewClient + 1 && o.table <= o.viewClient + 1,
      `table=${o.table} scroller=${o.view}/${o.viewClient}`);
  await ctx.close();
}

// ── The method legend ────────────────────────────────────────────────
{
  /*
   * The six badges used to explain themselves only through a title tooltip,
   * which never opens on a touchscreen — on a phone they were six words with
   * no way to find out what any of them claimed. The legend puts the same
   * text on the page, and its counts come from the catalogue rather than
   * being written down, so it cannot drift away from the table above it.
   */
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 1000 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { localStorage.setItem('ui-mode', 'table'); } catch (e) { /* */ } });
  await page.goto(B, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.tv-legend dt', { timeout: 20000 });

  const seen = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.tv-legend dt')].map((dt, i) => ({
      label: dt.textContent.replace(/\d+$/, '').trim(),
      count: Number((dt.querySelector('.tv-legend-n') || {}).textContent),
      why: (document.querySelectorAll('.tv-legend dd')[i] || {}).textContent || '',
    }));
    // What the table itself shows, to hold the legend against.
    const tally = {};
    for (const tag of document.querySelectorAll('.tv-table .method-tag')) {
      const k = tag.dataset.method;
      tally[k] = (tally[k] || 0) + 1;
    }
    return {
      rows,
      tally,
      verifiedRows: document.querySelectorAll('.tv-table .method-verified').length,
      principle: (document.querySelector('.tv-principle') || {}).textContent || '',
    };
  });

  chk('the plain view carries a legend for the badges',
      seen.rows.length >= 5, `${seen.rows.length} entries`);
  chk('and every entry explains itself in a full sentence, not a key',
      seen.rows.every((r) => r.why.length > 30 && !/^[a-z]+[A-Z]/.test(r.why)),
      seen.rows.map((r) => `${r.label}:${r.why.length}`).join(' '));

  // The whole point of computing them: legend and table cannot disagree.
  const legendTotal = seen.rows.slice(0, -1).reduce((a, r) => a + r.count, 0);
  const tableTotal = Object.values(seen.tally).reduce((a, n) => a + n, 0);
  chk('the legend counts add up to the catalogue it is describing',
      legendTotal === tableTotal, `legend ${legendTotal} vs table ${tableTotal}`);
  chk('and the Verified count is the number of rows carrying the mark',
      seen.rows[seen.rows.length - 1].count === seen.verifiedRows,
      `legend ${seen.rows[seen.rows.length - 1].count} vs ${seen.verifiedRows} rows`);

  // A method with no pages would be a category describing nothing.
  chk('no method is listed that no experiment uses',
      seen.rows.slice(0, -1).every((r) => r.count > 0),
      seen.rows.map((r) => `${r.label}=${r.count}`).join(' '));

  chk('and the page states the principle the badges exist for',
      seen.principle.length > 60 && /measure/i.test(seen.principle),
      seen.principle.slice(0, 60));

  // Korean too — the legend is built in JS, which is where translations get
  // forgotten, and the counts must survive the rebuild.
  await lang(page, 'ko');
  await page.waitForFunction(() => {
    const dd = document.querySelector('.tv-legend dd');
    return dd && /[가-힣]/.test(dd.textContent);
  }, { timeout: 20000 }).catch(() => {});
  const ko = await page.evaluate(() => ({
    why: (document.querySelector('.tv-legend dd') || {}).textContent || '',
    principle: (document.querySelector('.tv-principle') || {}).textContent || '',
    counts: [...document.querySelectorAll('.tv-legend-n')].map((n) => Number(n.textContent)),
  }));
  chk('the legend translates', /[가-힣]/.test(ko.why), ko.why.slice(0, 40));
  chk('and so does the principle', /[가-힣]/.test(ko.principle), ko.principle.slice(0, 40));
  chk('and the counts survive the re-render',
      ko.counts.length === seen.rows.length
        && ko.counts.every((n, i) => n === seen.rows[i].count),
      `${ko.counts.join(',')} vs ${seen.rows.map((r) => r.count).join(',')}`);
  await ctx.close();
}

console.log('\n=== view switcher verification ===');

await finish('View switcher');
