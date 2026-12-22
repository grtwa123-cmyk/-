/* What there is to try on the planets and black holes page. See assets/try.js. */
tryIt(({ t }) => {
  // One turn of the Earth about whatever is in the middle, timed in days, or
  // 0 for an Earth that did not come round.
  function year(k, run) {
    const { planets, sun, holes, days } = __solar.state();
    const earth = planets.find((p) => p.key === "earth");
    if (!earth.alive) return 0;
    const middle = holes[0] || sun;
    const angle = Math.atan2(earth.y - middle.y, earth.x - middle.x);
    if (run.last === undefined) Object.assign(run, { turned: 0, begun: days });
    else {
      const step = Math.atan2(Math.sin(angle - run.last), Math.cos(angle - run.last));
      if (run.turned + step >= 2 * Math.PI) {
        const part = (2 * Math.PI - run.turned) / step;
        return run.at + part * (days - run.at) - run.begun;
      }
      run.turned += step;
      if (days - run.begun > 900) return 0;
    }
    Object.assign(run, { last: angle, at: days });
    return null;
  }

  return [
    {
      ask: "trySolarCrush",
      pick: ["trySolarSwallow", "trySolarSame", "trySolarFly"],
      runs: [
        { name: "trySolarAsIs", set: { "time-scale": 120 } },
        { name: "trySolarCrushed", set: { "time-scale": 120 }, go: "crush-btn" },
      ],
      read: year,
      show: (T) => (T ? t("tryYears", { n: (T / 365.25).toFixed(2) }) : t("trySolarGone")),
      say: ([a, b]) => (b === 0 ? 0 : Math.abs(b / a - 1) < 0.03 ? 1 : 2),
      tell: "trySolarCrushWhy",
    },
    {
      ask: "trySolarClear",
      from: { mode: "blackhole", set: { "bh-mass": 8 } },
      read: () => __solar.state().planets.filter((p) => p.alive).length,
      show: (n) => t("trySolarLeft", { n }),
      aim: () => t("trySolarLeftAim", { n: 4 }),
      goal: (n) => n <= 4,
      way: {
        keep: true, set: { "bh-mass": 20, "time-scale": 120 },
        go: () => { const { sun } = __solar.state(); __solar.place(sun.x + 90, sun.y, 20); },
      },
      tell: "trySolarClearWhy",
    },
  ];
});
