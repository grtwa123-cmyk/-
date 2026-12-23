/* What there is to try on the orbits page. See assets/try.js. */
tryIt(({ num, near, trend }) => {
  const system = (mass) => ({ set: { "star-mass": mass, "time-scale": 100 }, go: "system-btn" });

  return [
    {
      ask: "tryOrbitHeavy",
      pick: ["tryQuarter", "tryHalf", "trySame"],
      runs: [system(1), system(4)],
      // The outermost planet starts at the same distance whatever the star
      // weighs; the inner ones are moved out to clear a bigger star.
      read: () => __orbit.planets()[5].period ?? null,
      show: (T) => T.toFixed(0),
      say: ([a, b]) => near(b / a, [1 / 4, 1 / 2, 1]),
      tell: "tryOrbitHeavyWhy",
    },
    {
      ask: "tryOrbitSlope",
      pick: ["tryFlatter", "trySame", "trySteeper"],
      runs: [system(1), system(10)],
      read: () => (__orbit.points().length > 3 ? num("prop-slope") : null),
      show: (s) => s.toFixed(3),
      say: ([a, b]) => trend(a, b, 0.02),
      tell: "tryOrbitSlopeWhy",
    },
    {
      ask: "tryOrbitLong",
      from: { set: { "time-scale": 40 } },
      read: () => __orbit.planets().filter((p) => p.alive && p.e > 0).at(-1)?.e ?? null,
      show: (e) => e.toFixed(2),
      aim: () => "> 0.50",
      goal: (e) => e > 0.5,
      way: {
        keep: true, set: { "time-scale": 40 },
        go: () => __orbit.launch(220, 0, 0, 0.62 * Math.sqrt(__orbit.params().gm / 220)),
      },
      tell: "tryOrbitLongWhy",
    },
  ];
});
