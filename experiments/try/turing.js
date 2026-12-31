/* What there is to try on the page of the zebra's stripes. See assets/try.js. */
tryIt(({ t }) => {
  const NAMES = { even: "tuEven", stripes: "tuStripes", dark: "tuDark", light: "tuLight", mixed: "tuMixed", turning: "tuTurning", blink: "tuBlink" };
  const state = () => __turing.state();
  const everywhere = () => document.querySelector('[data-key="all"]').click();

  return [
    {
      ask: "tryTuringGrow",
      pick: ["tryTuringThick", "tryTuringMore", "tryTuringFewer"],
      runs: [
        { name: "tryTuringYoung", mode: "zebra", set: { size: 50, speed: 4 }, go: "again-btn" },
        { name: "tryTuringGrown", mode: "zebra", keep: true, set: { size: 100, speed: 4 } },
      ],
      read: () => { const s = state(); return s.settled ? { mm: s.spacing, n: s.count } : null; },
      show: ({ mm, n }) => t("tryTuringLines", { mm: mm.toFixed(3), n }),
      say: ([young, grown]) => { const wider = grown.mm / young.mm; return wider > 1.5 ? 0 : wider < 0.75 ? 2 : 1; },
      tell: "tryTuringGrowWhy",
    },
    {
      ask: "tryTuringNone",
      pick: ["tryTuringFiner", "tryTuringStays", "tryTuringTurns"],
      runs: [{ name: "tryTuringNoStarch", mode: "zebra", set: { starch: 1 }, go: "again-btn" }],
      // Even for a quarter of an hour is even: a pattern that was going to come would have.
      read: () => { const s = state(); return s.beat || s.settled || s.t > 900 ? { beat: s.beat || 0, mm: s.spacing || 0 } : null; },
      show: ({ beat, mm }) => (beat > 0 ? t("tryTuringEvery", { k: t("tuBlink"), s: beat.toFixed(1) }) : mm > 0 ? `${mm.toFixed(2)} mm` : t("tuEven")),
      say: ([{ beat, mm }]) => (beat > 0 ? 2 : mm > 0 ? 0 : 1),
      tell: "tryTuringNoneWhy",
    },
    {
      ask: "tryTuringSpots",
      from: { mode: "zebra", set: { speed: 3 }, go: everywhere },
      read: () => { const s = state(); return s.kind === "even" ? null : s; },
      show: ({ kind }) => t(NAMES[kind]),
      aim: () => t("tuDark"),
      goal: ({ kind }) => kind === "dark",
      way: { mode: "zebra", set: { iodine: 0.08, speed: 4 }, go: everywhere },
      tell: "tryTuringSpotsWhy",
      fill: ([{ dials }]) => ({ i: dials.iodine.toFixed(2) }),
    },
  ];
});
