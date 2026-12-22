/* What there is to try on the reaction rates page. See assets/try.js. */
tryIt(() => {
  const mix = (temp) => ({ set: { temp, ea: 800, count: 120 }, go: "start-btn" });
  const percent = (f) => `${(100 * f).toFixed(1)} %`;
  const share = (many) => () => (__kin.collisions() >= many ? __kin.measuredFraction() : null);

  return [
    {
      ask: "tryKinEvery",
      pick: ["tryKinAlways", "tryKinHalf", "tryKinRarely"],
      runs: [mix(300)],
      read: share(500),
      show: percent,
      say: ([f]) => (f > 0.8 ? 0 : f > 0.25 ? 1 : 2),
      tell: "tryKinEveryWhy",
    },
    {
      ask: "tryKinHot",
      pick: ["tryAboutSame", "tryKinTwice", "tryKinMore"],
      runs: [mix(200), mix(400)],
      read: share(1500),
      show: percent,
      say: ([a, b]) => (b < 1.4 * a ? 0 : b < 2.6 * a ? 1 : 2),
      tell: "tryKinHotWhy",
    },
  ];
});
