/* What there is to try on the pendulum page. See assets/try.js. */
tryIt(({ num, near, trend, times, t }) => {
  const seconds = (T) => `${T.toFixed(2)} s`;
  // Timed off the swing, by the page: the first of the two numbers it prints.
  const period = () => num("out-period");
  const one = (set) => ({ set: { ...set, count: 1 }, go: "start-btn" });

  return [
    {
      ask: "tryPendulumLength",
      pick: ["trySame", times(2), times(4)],
      runs: [one({ length: 0.5, angle: 20 }), one({ length: 2, angle: 20 })],
      read: period,
      show: seconds,
      say: ([a, b]) => near(b / a, [1, 2, 4]),
      tell: "tryPendulumLengthWhy",
    },
    {
      ask: "tryPendulumWide",
      pick: ["tryPendulumWideLess", "tryPendulumWideSame", "tryPendulumWideMore"],
      runs: [one({ angle: 10, length: 1 }), one({ angle: 80, length: 1 })],
      read: period,
      show: seconds,
      say: ([a, b]) => trend(a, b, 0.03),
      tell: "tryPendulumWideWhy",
    },
    {
      ask: "tryPendulumCradle",
      pick: ["tryPendulumCradleOne", "tryPendulumCradleTwo", "tryPendulumCradleAll"],
      runs: [1, 2].map((n) => ({
        name: () => t("tryPendulumPulled", { n }), mode: "newton", set: { pulled: n }, go: "start-btn",
      })),
      // The far side, counted when its last ball is nearly as high as the first was pulled.
      read: () => {
        const balls = __pen.cradleState().map((b) => b.theta);
        return balls.at(-1) > 0.4 ? balls.filter((a) => a > 0.2).length : null;
      },
      show: (n) => t("tryPendulumOut", { n }),
      say: ([, n]) => [1, 2, 3].indexOf(n),
      tell: "tryPendulumCradleWhy",
    },
  ];
});
