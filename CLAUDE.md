# Working on Science Lab

Notes for anyone — human or agent — picking this repository up. Everything
here was learned by getting it wrong first; each entry says what the rule is
and what happened without it, because a rule with no scar attached tends to
get optimised away.

---

## 1. The one principle

**The physics has to emerge from the mechanism. It is never asserted.**

A page may run particles, integrate an equation, or step a rate law. What it
must not do is compute the textbook answer and print it. The test for whether
a page obeys this is simple: *if you deleted the closed form from the file,
would the page still produce the right number?*

Three things follow, and they are not negotiable:

- **Every check must be proven capable of failing.** Plant a deliberate
  defect, watch the check go red, then take the defect out. A check nobody
  has seen fail is a decoration. The galvanic cell's suite passed 28/28 with
  the Nernst equation typed in place of the kinetics — until a Tafel check
  and a source check were added that could tell the difference.
- **Claims the data does not support are withdrawn, not loosened.** The
  phases page lost a solid-phase claim; the solar system lost its
  "Integrated" badge; a diode check about back-and-forth traffic was deleted
  because counting the crossings showed there is no such traffic to average.
  Deleting a check is a legitimate result. Widening it to pass is not.
- **When a measurement is noisy, improve the measurement.** `gas` failed
  P ∝ N at 2.9σ. The fix was forty averaging windows instead of eighteen
  (0.995 ± 0.052 → 1.006 ± 0.039), not a wider bound.

**Verify numerically in node against the closed form *before* building the
page.** Every simulation here was checked in a throwaway script first. The
galvanic cell's Butler–Volmer reproduces Nernst to 1e-16 V; that was known
before a line of HTML existed.

---

## 2. Method badges

Each experiment carries exactly one, and the words mean what they say:

| badge | means |
|---|---|
| `measured` | The mechanism runs and the textbook result is read back out of it. Nothing on the page types the answer in. |
| `model` ("Real data") | A three-dimensional structure built from measured constants — geometry rather than simulation. |
| `integrated` | The equations of motion are stepped forward in time. What you see is where they go. |
| `solved` | The governing equation is solved numerically, rather than pieced together from special cases. |
| `illustrated` ("Illustration") | An animation of the idea. There is no quantitative model behind it. No page carries it since v1.68.0; a new one that did would have to say so. |
| `verified` | An automated suite holds this page's physics against its closed form on every commit. |

`verified` is an invariant, not a label: it is true iff
`tests/experiments/<name>.test.mjs` exists, the page carries a
`.method-verified` span, **and** its row in `assets/index/experiments.js`
says `verified: true`. `tests/method-badges.test.mjs` enforces all three, and
also that the page's badge matches the `method` field of the same row —
change one and it will tell you about the other.

`illustrated` does not license illustrating the wrong thing. The diode was
badged an illustration and still conducted more freely in reverse than
forward; that was a bug, and the badge was no defence.

---

## 3. House conventions

**No build step.** Vanilla HTML, CSS, Canvas 2D and WebGL. Three.js is loaded
from a CDN, and only by `solarsystem`, `blackhole` and the landing page's
wall.

**The page is quiet and the picture is not.** Surfaces are flat, edges are
hairlines, corners are 6 px, labels are in sentence case. No gradients, no
glass, no blur, no glow, no pills, no emoji: the site once had all of them and
looked like every other page that does. Colour outside a canvas is the
subject's one accent — blue for physics, ochre for chemistry, green for
biology — and every colour is a token in `styles.css` with a light and a dark
value. What identifies an experiment is its line drawing in
`assets/index/motifs.js`, white on the subject's `PLATE`, shared by the wall,
the table, the hubs and the social card. A new page needs one that shows what
the page does, not what subject it belongs to.

**Canvas colours are fixed and opaque — never the theme's.** The stages paint
their own ground, `#121716`, in both themes, so ink taken from `--text`,
`--muted`, `--line` or `--accent` is dark-on-dark for a light-theme reader.
This shipped twice (the galvanic cell, then the orbit page's Kepler plot at
1.16:1 where 4.5:1 is the floor for text). `tests/lint.mjs` refuses the
pattern outright now. Opaque, not translucent: some checks count pixels at
alpha ≥ 200, and 55% ink is 140.

**And a canvas's inks stay on the canvas.** They were chosen against a dark
ground, so a readout in the page painted in one is light-on-light: "stable" in
the nuclide chart's own mint stood at 1.2:1 on a light page, and five other
pages did the same. A readout that takes a side — passed, failed, warmer, cooler — says so with `data-tone`, and the
stylesheet has a value for each theme.

**A canvas is drawn at the size it is shown.** Width from `clientWidth`,
height chosen by the page and written to `style.height`, the buffer both of
them times `devicePixelRatio`, and all of it again on `resize`. Every page
used to paint one 860 px picture for the stylesheet to stretch, which on a
phone was the same drawing at 41% of its width and 91% of its height,
lettering and all. Under about 560 px the apparatus stands above its graph
instead of beside it. Lettering is 11 px or more, and a sentence goes through
`window.i18n.wrap()`, because `fillText` does not wrap.

**A time step is never negative.** The timestamp a frame is handed is when the
frame began, and that can be earlier than the `performance.now()` read in
`start()` just before it. Eleven pages took a small step backwards on that
frame. Ten got away with it; on Doppler a wavefront came out younger than
nothing, `arc()` threw on its negative radius, and the frame was abandoned
half drawn. Write `Math.max(0, …)`; lint insists.

**Deferred scripts execute at `readyState === "interactive"`, not
`"loading"`.** Parsing is finished and `DOMContentLoaded` has *not* fired.
A guard written as `if (readyState === "loading") wait; else init()` runs
immediately, before the page's own script has touched anything. Wait on
`DOMContentLoaded`.

**Reduced motion.** `assets/reduced-motion.js` gates animation by freezing
the timestamp handed to `requestAnimationFrame`. That stops any loop taking
its `dt` from that timestamp. It does **not** stop:

- a loop that reads `performance.now()` itself — ask
  `window.ReducedMotion.clock()` instead (`electrolysis.js`,
  `refraction.js`, `solarsystem.js` do);
- a loop that steps a fixed count per callback and never reads the clock;
- a CSS animation on a page that does not link `styles.css`;
- **a step of zero duration that still does work.** `kinetics` held its
  particles still and went on counting collisions into its Boltzmann tally,
  and the bars drawn from that tally moved. Guard with `if (dt > 0)`.

The notice goes at the head of `.stage`, or of `.scene-side` on the two pages
whose scene fills the window. Prepending it to `body` pushed a viewport-height
canvas down an `overflow:hidden` page and cut the bottom off the scene.

**i18n.** `i18n.js` plus `i18n/{en,ko,zh}.js`, split per page into
`i18n/pages/<lang>/<page>.js` by `tools/split-i18n.py`, which also writes the
dictionary's English into the markup (`data-i18n`, `data-i18n-aria`,
`data-i18n-title`), so edit the dictionary and rerun it. All three
dictionaries must have **exact key parity**. The event is `langchange` on
`document` — not `i18n:change` on `window`. Keys built dynamically
(`"series_" + k`) still have to exist; a sweep for that is worth repeating.

**Korean is written, not translated.** It used to be the English one sentence at
a time and it read like it: dashes in the middle of sentences, values that
"settle" on curves and are "read out" of graphs, things that do what only people
do. The owner of the site said so, and 1138 of the 2252 strings were written
again. Say what the page does as you would to a pupil across the table: one
thought to a sentence, no dash, 합니다, the words of a Korean textbook (저마늄,
양공, 정지 전압). A formula is a 공식 or gives an 이론값, never a "closed solution".
The word on a button and the word in the note about it are the same word, and
the same thing has one name on every page: 재생 속도, 측정값 / 이론값, 설명,
살펴볼 점. Lint refuses the dash and the worst of the calques. The rest wants
somebody to read it aloud.

**Counts are generated, never typed.** `tools/build-seo.mjs` owns every
sentence that states how many experiments there are — in `index.html`,
`package.json`, `README.md`, the per-category headings, and the social card.
A reworded sentence stops the build rather than going quietly stale. The
social card is the one that had been wrong longest: a number baked into a
JPEG, where no check can read it.

**`index.html`'s list of links is hand-written.** It is the landing page for a
crawler, for a screen reader and for a reader with no JavaScript, and tabbing
through it is how the wall is turned from a keyboard. A new experiment needs a
row there, a card on its hub, a row in the README's tables, its pairs in
`tools/build-links.mjs`, and `tasks` in its row of the catalogue;
`tests/smoke.mjs` will say which is missing.

**Experiments are joined in pairs, not listed per page.** `tools/build-links.mjs`
has the one list, and the sentence for a pair is `link<A><B>` in the dictionaries.
It stands at both ends, so it has to read as well from either: "a cell gets
electricity from a reaction, electrolysis spends it on one", never "this page".
The tool writes the links into the pages and stamps every card with what
`assets/index/cards.js` needs. Run it after a pair, a title or a question has
changed, and `split-i18n.py` after that, which looks in the pages for the
sentences they need.

**An experiment page never loads the catalogue.** The splitter gives a page every
key its scripts name, so one `import` of `experiments.js` puts 88 titles and
descriptions into the page's dictionary. That is what the stamps on the cards are
for, and why `assets/find.js` fetches it with `import()` when it is first opened.

**What else people call it is written down for the search**, as `<x>Words` beside
`<x>Title`. The search looks through what the pages say, and that was not enough:
for 139 of 378 words a Korean pupil might type, the right page was not among the
first three, because no page on epidemics said 전염병. Only names for what the page
shows: there is no transistor here, and a search for one has to say so.

**Every page asks two or three questions, and none of them knows its answer.**
`assets/try.js` is the box, `experiments/try/<page>.js` the questions. One
carries its settings, a function that reads the page, and `say`, from the
readings to one of the answers on offer. Never write the answer into it: the
textbook's is in `tests/try-<subject>.test.mjs`, which is the only place it may
be. A new page needs the box in its markup, a file of questions, their strings
in three languages (keys begin with `try`) and a row in that table. Predictions
come first and the target to reach comes last.

**The picture stays where it can be seen.** The questions and the dials together
are taller than a laptop's window, so `.stage` is sticky: without that, 1% of the
pendulum was left on the screen by the time the last of its dials was. A picture
taller than the window is let up to its foot, which is what `--rest` is. It is
held by the box it stands in and **not by its grid row**: with the notes in the
same grid it slid 450 px over them, and on a phone over the dials, while every
check that looked only at the top of the page was green. Hence `.bench`, which
ends where the notes begin.

**What is on the page just after a dial has moved belongs to the dial before.**
The gas read 1.7 times the pressure at half the volume, because the gas was
still on its way there, and a page's own counters go on counting from the last
run. A question gets a clean sheet for every run (`since`, `average`), and
where a page needs time to forget it has a hook that starts it afresh.

---

**A dictionary value is text, not markup.** `i18n.js` paints with
`el.textContent = val`, so `&mdash;` in a string reaches the reader as those
seven characters. Two pages shipped that way — the chemotaxis and coalescent
titles, in all three languages — and nothing noticed, because the key
resolves, parity passes and the switch works. `tests/lint.mjs` refuses an
HTML entity in any dictionary or chunk. The two `ssDiameter` keys are the
exception that proves it: they carry `<b>` on purpose and are painted with
`innerHTML`, never through `data-i18n`.

**Anything hand-maintained beside the catalogue drifts, so hold it to the
catalogue in a test.** Three copies were found stale or unchecked in one pass:
a 42-URL `VERIFIED` set in `table-view.js`, the hub cards and screen-reader
nav, and the `<noscript>` list on the landing page, which was missing the five
newest experiments. A fourth turned up a month later: the README's tables,
seven experiments short under headings whose counts were generated and so
quite right. Counts are not enough — the hubs had the right *number* of cards
while nothing checked they were the right ones. Add the copy to `smoke.mjs` in
both directions the same day you add the copy.

## 3b. What is already the way it should be

Written down so a later pass does not spend a day rediscovering it, or worse,
"improves" it.

- **Model and UI are already separable.** Every experiment script exposes a
  `window.__x` hook, and the suites drive the model through it rather than
  through the page. Splitting each file into model/renderer/ui would make
  eighty new files, a script-ordering problem, and no testability that is not
  already there.
- **There is one stylesheet, and it is tokenised.** 1122 lines, four
  `!important` — all inside `prefers-reduced-motion`, which is what that is
  for — and no z-index. The landing page links it like every other page;
  `assets/index/index.css` holds only the wall and the table. Splitting it
  under a no-build site costs requests and buys nothing at this size. Thirty-one
  hex values stand outside the token blocks: twenty-four are in legend dots
  deliberately mirroring the fixed canvas colours they explain, two are the
  accents of the two subjects that are not the first, and five belong
  to the two 3D scenes, whose ground is dark in both themes. Count before
  writing "zero".
- **i18n key parity is enforced both ways** across all three dictionaries,
  2457 keys, in `tests/smoke.mjs`. It searched them for keys at the start of a
  line for a long time, and so passed over the seven that share one; it runs
  them now.
- **Every canvas says what it shows**, `role="img"` with a label in three
  languages, no page allocates inside `resize`, and `AudioContext` is gated
  behind a gesture with a check to prove it.

## 4. Tests

`npm test` runs everything: `tests/run.mjs` walks `tests/*.test.mjs`,
`tests/smoke.mjs` and `tests/experiments/*.test.mjs`. Useful flags:

```
node tests/run.mjs --list              # what would run
node tests/run.mjs --shard 2/4         # every 4th suite
node tests/experiments/gas.test.mjs    # one suite, on its own
```

`tests/lib/harness.mjs` gives every suite a server, a browser and
`chk/rows/finish`. It also exports `serveCdn(ctx)`, which fulfils CDN
requests from a disk cache filled by curl — the two 3D pages need it here,
and it means neither suite can be turned red by someone else's outage.

`tests/layout.test.mjs` takes page names, `SHIFT=1` or `2` to walk each page in
another language, and `ALL=1` to list every fault instead of the first six.

**CI runs four shards on four runners** with `fail-fast: false`, triggered by
`pull_request` (and pushes to `main`) — one run per push, not two. The job
ceiling is 25 minutes and it is a ceiling, not a target: the suite once grew
past it and four commits landed while every run was being killed and
reported as **"cancelled"**, the same word GitHub uses for a superseded run.
If a run says cancelled, check the duration before believing it.

**A new page can put a character outside the font subset.** The site self-hosts
a Pretendard subset built from the text it actually contains, so writing `ℓ`
or `∮` for the first time makes `fonts.test.mjs` fail with the character
named. The fix is `python3 tools/build-font.py` (needs `fonttools` and
`brotli`, and network access to jsdelivr) — it is a manual step `npm test`
never runs. Korean is usually safe: the Hangul half carries all 2 350 KS X
1001 syllables. It is the mathematics that catches you out. Run the `fonts`
suite before shipping any page with new prose in it.

**The Hangul half of the font is 400 KB, and one word can fetch it.** The
language button reads `한국어` on every page. The day it was first set in the
site's own face, every English and Chinese visit downloaded a font it never
otherwise used. That button takes a system face unless the page is in Korean,
and the `fonts` suite, which weighs a first visit, is what noticed.

**The picture can be tested, and nothing was testing it.** The pages' suites
read the model through its hook, so a label could run off the canvas, land on
another or shrink past reading with everything green, and on most pages one
did. `tests/layout.test.mjs` hooks `fillText`, records the box each string
really covered, and asks of the whole frame. Three things it took to make that
worth having: compare slanted labels as the quadrilaterals they are and not by
their bounding boxes; take every control to both ends, since a label that is
clear at the default is printed on its neighbour at the maximum; and wind the
page forward by running its frames on a clock of the test's own, because the
half-life marks do not collide until about the tenth half-life.

**On a phone, `innerWidth` is not the width of the phone.** It grows to
whatever overflowed, so `scrollWidth > innerWidth` cannot fail there. Measure
against `document.documentElement.clientWidth`. This was found by planting a
420 px tab bar on a 390 px page and watching the check pass.

**Size every bound against measured scatter, not against a round number.** A
stochastic check has a standard error, and the bound has to be several of
them clear of it or the suite is a coin toss. Measure the scatter — repeat
the same measurement five or six times and take the spread — before writing
the number down. On `chemotaxis` a flatness bound of |W/ℓ| < 0.15 turned out
to be *one* sigma: a histogram is worth n·T/(W²/D) independent looks, not
n·T/Δt, because a cell tells you nothing new about where it is until it has
had time to cross the dish. Three passes went green and then it flagged a
defect that only changed a readout's text.

**The defect worth planting is the formula in place of the measurement.** A
page that quietly reports its own prediction passes every tolerance a
stochastic check can afford — on `coalescent`, substituting 2N(1 − 1/n) for
the walk's answer went through all thirty-four checks, because the textbook
value is within 1.7% of the truth and nothing was allowed to be tighter than
3%. No tolerance catches this. Two questions do: is the reported mean the
mean of the very samples the page kept, and do two runs of the same size
disagree? Measurements differ from each other; formulas do not.

**A flake that will not reproduce locally is usually a race, and load is how
you make it show.** CI runners are slow two-core machines; this container is
not. Run the suite four-up on four cores —
`for r in 1 2 3 4 5 6; do for j in 1 2 3 4; do (node tests/run.mjs <suite> | grep ^FAIL) & done; wait; done | sort | uniq -c`
— and timing races surface immediately. Twenty-two idle runs of `expression`
were clean; the first twenty-four under contention produced two failures, one
of them a pattern repeated in 111 places across 38 suites.

**Never wait a fixed number of milliseconds for something the page signals.**
The 111 sites above were sleeping 300–600 ms after clicking a language button.
`i18n.js` fetches the page's chunk and only then paints, and painting is what
sets `<html lang>` — so the attribute is the completion signal and the sleep
was a guess. `tests/lib/harness.mjs` now exports `lang(page, code)`, which
waits for it. Look for the same shape wherever a test sleeps after an action:
if the page changes something observable when it is done, wait for that.

A window's new size is another. The styles follow it at once and the `resize`
event comes with the next frame, and in between a canvas has its new width and
its old buffer. The layout suite looked for two seconds, and on a loaded runner
no frame came in two seconds. `resize(page, w, h)` waits for the event. It was
made to happen here by stopping the browser's drawing process (`SIGSTOP`) for
four seconds, which is worth knowing: throttling the processor slows the
scripts and still lets the frames through.

**The page that failed is not always the one at fault.** Two pages ran out of
time opening on CI, and it was their neighbour: suites take three pages at a
time, and the black hole at 2× traces three million rays a frame on whatever
processor there is. `taskset -c 0,1` gives a suite the two cores CI has, and
beside the black hole a page that opens in half a second took ten. Look at what
was running next to it before looking at the page.

**Hunt flakes locally in bulk, not one CI round-trip at a time.** A suite
that fails CI on a page nothing touched has a flaky check in it, and the way
to find it is `for i in $(seq 1 30); do node tests/run.mjs <suite> | grep
^FAIL; done | sort | uniq -c`. Thirty runs of a twelve-second suite is six
minutes and it enumerates *every* flaky check at once with its rate attached;
chasing them through CI is twenty minutes each and finds one. `diffusion` had
three, all found this way, and all three were bounds sitting between one and
two sigma of their own noise.

**Two mechanisms enforcing one rule will hide a bug in each other.** The same
page had a fresh-tally guard in two places, so a defect planted in either one
walked past both and neither was ever exercised. When a planted defect is not
caught, check whether the code has a second path doing the same job before
adding a check — usually the right fix is to delete one of them.

**That is the cheap way to find a flaky check: plant a defect that cannot
possibly matter.** Rewire one panel readout to display the wrong quantity and
run the suite. Exactly one check should fail. Anything else that fails is
flaking, and it flakes at whatever rate it just demonstrated.

**When the scatter is too wide, buy more data — do not widen the bound.** The
fix is nearly always more replicates, a longer window, or a parameter choice
that decorrelates the samples faster. On `chemotaxis` the tumble-rate fit
scattered 1.4% against a 4% bound at 24 replicates; at 48 it scatters 0.76%,
and the bound was **tightened** to 3%.

**A bound is sized from the scatter of the statistic the check computes, over
at least thirty trials.** Two chemotaxis bounds went red in consecutive CI
runs and both had the same cause: the sizing runs were too short, and the
number written down was the mean of |error| rather than its sigma. For a
zero-mean scatter those differ by 0.8, which turns four sigma into 2.7. And
if the check takes the WORST of n settings, size the max of n — not one
setting: four folded normals at 2.2 sigma each clear their bound once in
forty runs, which is a red CI every other day.

**Work out how often a suite fails with nothing wrong with the page.** The decay
suite had five random checks at about three sigma each, sized over twelve runs
that had put the scatter at 4.0% where counting puts it at 4.5%. Drawing the whole
suite 40 000 times in node takes fifteen seconds and says that it is red once in
66. Every such suite has its share, and with thirty of them a pull request that
touches nothing is red every few pushes. The cure was the page's own step behind
the hook, `advance(dt)`: 1200 samples in two seconds in place of one in twenty,
bounds of 1% in place of 14%, and a minute off the suite.

**A check that fails by chance can be pointing at something all the same.** On a
change that had nothing to do with it, CI found the mean of the gene expression
page 8.6% too high against a bound of 8%. Run again it would have been green.
Seven of those per cent were luck. The other 1.2 were there every time, and 2.4
at the ends of the dials: the odds that a gene turns were worked out for one
turn, and a step has room for two. Before pressing re-run, measure the one
setting that failed with a hundred times the data, and see whether it comes to
rest on the theory or beside it.

**A number divided by "however long you have been watching" is not a constant.**
`phases` reported D as ⟨r²⟩/4t from a single reference — which is exactly what
the label ⟨r²⟩ = 4Dt says, and is right wherever that law is right. In a solid
it is not: the walk is caged, ⟨r²⟩ plateaus, and the readout became the plateau
divided by the age of the page — 1.4e-2 at half a time unit, 1.8e-4 at a
hundred. Two readers of the same crystal got different numbers. Wherever a
quantity is a ratio to elapsed time, ask what it does as the elapsed time
grows; if the answer is "shrinks forever", it is a chord and the thing wanted
is a slope over a trailing window.

**Where a magnitude bound cannot separate two estimators, the sign often can.**
Both the chord and the slope read ~1e-4 for a solid against a liquid's 4e-2,
so "much smaller than a liquid" passes either way. But a plateau divided by t
is positive every single time, and a slope through a plateau is as often below
zero as above: 0 of 16 crystals against 8 of 16. Under "the true value is
zero" the count below zero is Binomial(n, ½), which needs no tolerance to be
chosen and no scatter to be measured.

**A readout whose band is narrower than its own noise is a defect in the
readout.** equilibrium called the mixture "at equilibrium" when Q was within
10% of K, and Q — a ratio of three small integer counts — scatters by 17.5%
of K at equilibrium. The label flickered between three contradictory
statements several times a second, and the check that asked once had been
landing right. Before widening a bound in a test that reads a *label*, ask
whether the label's own threshold is inside the noise; if it is, the fix is
on the page.

**An exception granted to a check must be held to its reason.** blackhole
renders at 0.8 of the device ratio on purpose — every pixel is a ray-marched
geodesic — so the 2× sweep has to let it through. Putting it on an allowed
list would let a genuinely lost devicePixelRatio hide behind the same number
forever, so the check asserts the reason instead: Medium is dpr × 0.8, High
is the full dpr, Ultra exceeds High. An exception you cannot state as a
positive claim is a hole.

**A suite that drives the hook does not see what the reader sees.** The Doppler
page never showed its measurement: the frame drew the picture and left the
readouts to the sliders, and a slider that has just moved has no waves yet. Its
suite was green for months, because `advance()` updates the readouts and the
frame did not. The pendulum, badged Measured, printed 2π√(L/g) as its period
whatever the swing was. Both came out the first time anything pressed the
page's own buttons and read the page's own numbers. Let at least one check in
every suite do that.

**And a reader is not as tidy as a suite.** The questions were all worked through
in order, from a page just opened, and all came out right. With the dials spun,
the page paused and the last row pressed first, two of them waited for ever.

**There is no property of a number that says whether it is a count.** Twice
the Reset sweep tried to infer which readouts are tallies — "opens empty and
fills" lets in a fit, "climbs" lets in an r², "opens at a literal 0" lets in
a hopeless fit printing 0.000 — and twice chemotaxis found the hole. Name
them. Five pages carry a real count, the elements are listed, and a second
check requires each to have been climbing before the Reset so that a page
which stops carrying one is named rather than dropping out of the coverage.

**This container's browser cannot reach a CDN and CI's can.** Any sweep that
walks every page without `serveCdn(ctx)` from the harness therefore covers two
fewer here than there, and the two missing are blackhole and solarsystem — the
heaviest and least ordinary renderers on the site. If a whole-catalogue check
passes here three times and fails on CI naming a 3D page, this is why.

**A sigma is not enough — look at the shape of the tail.** `epidemic` held R₀
to 6% on four replicates whose per-run scatter is 2.6%, which reads like four
sigma and is not. 25,000 runs at R₀ = 1.5 put 116 of them under half the
population, a left tail about ten times fatter than a Gaussian, and one of
those in a batch of four moves the average by 3%. When a check sits near a
threshold, a critical point, or anywhere the answer is steep in what is being
measured, sample the distribution before trusting its standard deviation.

**A filter is a claim, so check what it threw away.** The same sweep kept runs
that reached 2% of the population, while a note in the same file had already
measured that a *subcritical* chain reaches 3.8% — so dead runs were being
averaged in as epidemics. Every `if (…) keep` in a test is an assertion about
the mechanism and should be written as one: the sweep now fails unless nine
of every ten runs took off.

**An automatic recovery is not a preference.** `index.html` gives up on the
3D wall after eight seconds and recovers by calling `.click()` on the table
button — which ran the same handler a person's click runs and wrote "table"
into `localStorage`. One slow load and the wall was off permanently: the
stored choice outlived the outage that caused it, and the next visit went
straight to the table with the network working perfectly. `ev.isTrusted` is
exactly this distinction — true for a person, false for `element.click()` —
and Playwright's own clicks are trusted, so tests still exercise the real
path. Wherever a fallback drives the UI through the same code a reader does,
ask what it writes down — and what it takes away: the same handler hid the
line that says the wall could not load, so a reader on a hanging connection
was moved to a table without a word about why.

**A blocked request and a hanging one are different failures, and a test that
aborts cannot see the second.** `route.abort()` rejects the script's `onerror`
at once, so `boot.js`'s own catch runs — and that path never persisted
anything, so the check passed against the bug. A captive portal or a throttled
tunnel does not refuse, it hangs; then nothing rejects, and the eight-second
timeout wins the race. `route(() => new Promise(() => {}))` reproduces it. If
a defect only shows on real network trouble and not under `abort()`, this is
why.

**Finite steps give a random process an equilibrium of its own.** The
germanium crowd ran 2% hot with nothing pushing it, because collisions came at
the end of a step; pairs sat 3% too thick while two could leave one cell at
once, and 1% too thin while both were born at one point. A smaller step hides
all three. What cures them is a step whose forward and backward moves undo each
other exactly at the equilibrium you claim. Run the crowd at rest first, for
long enough: everything read off it in motion inherits the error.

**Ask for nothing where there is least of it.** With no wire on the diode the
current must be zero. Asked for at the end of the crystal, that was the
difference of two streams a billion times its size, and at 260 K the rounding
in them was larger than the leakage: 63 cold starts of 300 ended in NaN. The
total current is the same all the way along, so ask where carriers are fewest.

**A budget in milliseconds is a different amount of physics on every machine.**
The semiconductor page gives each stop of its heating run so many milliseconds,
and on a slow machine the crowded hot stops came out with too little in them to
plot. Spend the time, but do not stop until there is enough. A suite sees this
with `Emulation.setCPUThrottlingRate` over CDP.

**Test a Korean search one key at a time.** Whole words were all found and the
box looked finished. Then the suite typed every title through a model of a Korean
keyboard. On the way to 포물선 the field holds 폼, which the molecule page has in
폼알데하이드, so the parabola was gone from the list just as it was being spelt.
Whatever answers a half-typed syllable has to be asked beside the whole ones, not
after them.

**The service worker asks the network itself.** `page.route` does not see what a
worker fetches, and after the first load the worker is in charge. A search whose
files were "blocked" found four experiments. Open the context with
`serviceWorkers: "block"` when a request has to fail.

**Two counts can agree by chance.** "No two runs give the same number" was
asked of a count near 1200 that scatters by 40, and one suite in twenty-five
would have failed on it. Ask it of something with more digits.

**Nothing is slower than almost nothing.** The heart's voltage falls towards
rest by a fixed share each step, and a sheet gone quiet was soon full of
numbers below 1e-308, over each of which the processor takes a hundred times as
long. A page that froze when nothing was happening was the sign of it. Add a
floor nobody can see (1e-40) to whatever only ever decays.

**A stable step is not yet a right one.** The limit everybody quotes for an
explicit step is the diffusion's. The reaction pulls as well, at its own rate,
and a step that kept to the first and not to the two together ran without a
murmur and drew the crest of every wave in light and dark squares.

**What was measured before the last change was measured on another model.** That
a longer time on puts a spiral out was true fourteen times of sixteen while the
tissue jumped with its dial. Then the tissue was made to follow it in a third of
a second, and it was true five times of sixteen. The sentence was already
written in three languages. Go back over the claims after the model, not only
after the page.

**Look at the picture for what is too tidy.** The pacemaker and the extra beat
both stood on the middle row, so the lower half of the sheet was the upper half
in a mirror, and the arithmetic kept it so through three seconds of what was
meant to be chaos. Sixty-four checks were green. It showed in a picture taken
for the report. A symmetrical start is a special case and what is measured on it
is too: in the mirror, five starts of twelve were over by themselves within ten
seconds, and with the beat a centimetre off the line, one. That took twelve
starts to see. No chance in a model does not mean that one run of it is enough.

**A bound can be wide enough for a number that never moves.** The heart's
readouts were held to the closed forms at two settings, and 1.89 τ typed in
place of the time a cell stays on passed at both: the closed form errs one way,
the constant the other. Ask how far the answer moves between the two settings
and hold the page to that, and to a second reading of the same thing by the
suite.

**A step that is longer than a frame makes the clock run fast.** The zebra page
asked its loop for one second of the gel's time each frame and stepped until it
had it, and a step was three quarters of one. So every frame did two, and the
page that said 60 seconds a second gave 94. No suite saw it, because `advance()`
does not go through frames. What a frame did too much has to be counted against
the next one. The limit on flashing had the same hole: held to in every frame, it
was broken by 40% in every second.

**A better step for one half of a pair can be a worse one for the pair.** Iodide
stepped forward as it stands and chlorite solved for, both of the first order,
gave growth to 1%: the two errors lean opposite ways. A midpoint rule for the
iodide alone, better on every drop it was tried on, made it 4%. Judge a scheme by
the number the page prints, not by its order.

**Count things, not crossings.** The stripes on the zebra were counted along one
line through it, and when it had grown to twice the size, with twice the stripes
on it to see, the count went from nine to eight. They had turned to run along the
line. What is counted now is separate stripes, over the whole body.

**What a front lays down is not what comes out of noise.** With little iodine the
gel makes spots, and the question that asks for spots could not be answered: a
pattern let in from one end comes as stripes first, and they take an hour or two
to break. Where a state can be come to in more than one way, try them all before
a sentence says what it is.

**A safeguard has a price, and somebody has to read the bill.** The zebra's gel
lies on a net of triangles, and a corner with next to no skin of its own is lent
some, or it would hold up every other. That came to 0.3% of the whole. Then the
leopard was given a thinner tail, two corners of its net came to lie 0.004 of a
side apart, and each was lent two hundred shares: 6% more gel than there was skin,
in four spots, with every pattern looking as it should. The suite found it on the
day it added up the triangles for itself.

**Before mending the ruler, look at what was drawn for it to measure.** Stripes
drawn by hand round a rod were found 2.5% too far apart, and two repairs to the
page's ruler were written before anybody asked about the round ends of the rod,
where stripes evenly spaced along it are farther apart along the skin. With the
ends left bare the ruler had been right to 1% all the time.

**The words come first.** Making the figure takes a slow telephone three seconds,
and a script that does it at once holds up the language as well: a Korean reader
looked at English all that while. `turing.js` waits for `i18n.ready()` and one
frame, makes the figure then, and does what was pressed in the meantime
afterwards.

**What a vertex attribute was set to, it stays.** The plate a figure stands on was
gone after the first change of figure, because an array left switched on by the
last thing drawn belonged to a net that had been thrown away. Switch every
attribute on or off for everything that is drawn.

**Look at a figure from where it is first seen.** The zebra had four legs in the
model and two on the page: at the angle it opens on the far pair stood exactly
behind the near one.

**"It fails by construction" is a statement about how much was measured.**
`kinetics` stood here for a long time as a flake not to be chased: red in 1.24%
of runs, and its bounds could not be widened without losing the defect they were
for, which they caught 4 times in 7. Both were true of one run a setting in real
time. The page's own step behind the hook does sixty times that in half the
time, and the same defect is now more than ten standard errors out. Before
writing a rate of false alarms down as a price, ask whether the page has an
`advance(dt)`. More counting also shows what was under the noise: the gas had
read up to 3% low, by the frame rate, behind a bound of 15%.

**Let the numbers wait on nothing that chance can keep from coming.** The
epidemic's live check waited for an outbreak of six seeds, which die out by
themselves once in 300 runs, and then the suite did not fail a check, it ran out
of time. A run of `kinetics` can be left with two particles that never meet. Ask
of every `waitForFunction` in a suite with chance in it what happens on the day
it does not come.

---

## 5. This environment

- **The container filesystem rewinds without warning.** It happened four
  times in one session, twice discarding uncommitted work, once dropping two
  already-merged commits out of the local object database. **The remote is
  the only durable store.** Commit early, push often, and check
  `git log --oneline -1` before trusting the tree.
- **The dev container's headless browser cannot reach CDNs.** `curl` can.
  This was recorded backwards for a long time as "CI cannot reach the CDN",
  which cost two pages their suites; CI reaches it perfectly well. Use
  `serveCdn` rather than concluding a page is untestable.
- **Background `sleep` does not consume wall time between turns.** To wait,
  use `end=$(( $(date +%s) + N )); until [ $(date +%s) -ge $end ]; do :; done`.
- **How GitHub is reached has changed more than once.** It has been the
  `mcp__github__*` tools with REST blocked, and it has been `gh api` with REST
  only, where GraphQL, and with it `gh pr`, is refused. Go by what the session
  says. With `gh`, the state of a commit is
  `gh api repos/{owner}/{repo}/commits/{sha}/check-runs` and a log is
  `gh api repos/{owner}/{repo}/actions/jobs/{id}/logs`.
- Environment: `NODE_PATH=/opt/node22/lib/node_modules`,
  `CHROMIUM_PATH=/opt/pw-browsers/chromium`,
  `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`.

---

## 6. Git

Work lands through pull requests, which are **squash-merged**. After a merge
the branch must be restarted from the new `main` rather than built on:

```
git fetch origin main
git checkout -B <branch> origin/main
git push -u origin <branch> --force-with-lease
```

Bump `version` in `package.json` and `VERSION` in `sw.js` together whenever
anything the site ships changes — the service worker uses it to decide what
to re-fetch. Page-level `version-tag` spans bump with their own page.

Commit messages say what was wrong, what the measurement was, and what was
proven — not just what changed. Do not put a model identifier in anything
that gets pushed.
