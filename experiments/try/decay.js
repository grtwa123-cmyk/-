/* What there is to try on the radioactive decay page. See assets/try.js. */
tryIt(({ near, times, t }) => {
  const HALF = 2;
  const sample = (count, name) => ({ name, set: { count, halflife: HALF }, go: "start-btn" });

  return [
    {
      ask: "tryDecayTwo",
      pick: ["tryDecayNone", "tryQuarter", "tryHalf"],
      runs: [1, 2].map((n) => sample(600, () => t("tryDecayAfter", { n }))),
      read: (k) => (__decay.time() >= (k + 1) * HALF ? 100 * __decay.alive() / __decay.total() : null),
      show: (f) => `${f.toFixed(0)} %`,
      say: ([, f]) => (f < 8 ? 0 : f < 36 ? 1 : 2),
      tell: "tryDecayTwoWhy",
    },
    {
      ask: "tryDecayMore",
      pick: ["tryDecayThird", "trySame", times(3)],
      runs: [200, 600].map((n) => sample(n, () => t("tryDecayFrom", { n }))),
      read: () => (__decay.alive() <= __decay.total() / 2 ? __decay.time() : null),
      show: (s) => `${s.toFixed(1)} s`,
      say: ([a, b]) => near(b / a, [1 / 3, 1, 3]),
      tell: "tryDecayMoreWhy",
    },
  ];
});
