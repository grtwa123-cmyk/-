/* What there is to try on the nerve impulse page. See assets/try.js. */
tryIt(({ near, t }) => {
  const REST = -65;
  const height = () => { const s = __hh.state(); return s.t > 6 ? s.lastPeak - REST : null; };

  return [
    {
      ask: "tryNerveHard",
      pick: ["tryNerveTwice", "tryAboutSame", "tryNerveHalf"],
      runs: [20, 40].map((amp) => ({ mode: "pulse", set: { amp, speed: 20 }, go: "fire-btn" })),
      read: height,
      show: (h) => `${h.toFixed(0)} mV`,
      say: ([a, b]) => near(b / a, [2, 1, 1 / 2]),
      tell: "tryNerveHardWhy",
    },
    {
      ask: "tryNerveAgain",
      pick: ["tryNerveNothing", "tryNerveSecond"],
      runs: [25, 5].map((gap) => ({ mode: "pair", set: { gap }, go: "fire-btn" })),
      read: (k) => { const s = __hh.state(); return s.t > [25, 5][k] + 15 ? s.spikes : null; },
      show: (n) => t("tryNerveSignals", { n }),
      say: ([, n]) => (n > 1 ? 1 : 0),
      tell: "tryNerveAgainWhy",
    },
    {
      ask: "tryNerveLeast",
      from: { mode: "pulse", set: { amp: 40 } },
      // The page forgets its last shot when a dial moves, so a clock that has
      // got this far belongs to the strength on the dial.
      read: () => { const s = __hh.state(); return s.t > 12 ? { amp: __hh.params().amp, fired: s.spikes > 0 } : null; },
      show: ({ amp, fired }) => t(fired ? "tryNerveYes" : "tryNerveNo", { n: `${amp} µA/cm²` }),
      aim: () => t("tryNerveYes", { n: "< 15 µA/cm²" }),
      goal: ({ amp, fired }) => fired && amp < 15,
      way: { keep: true, mode: "pulse", set: { amp: 13.5 }, go: "fire-btn" },
      tell: "tryNerveLeastWhy",
    },
  ];
});
