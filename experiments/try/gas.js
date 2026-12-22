/* What there is to try on the ideal gas page. See assets/try.js. */
tryIt(({ num, since, near, average, times }) => {
  // Without this the first seconds of a row are the last setting's gas, still
  // finding its way to the new walls and the new temperature.
  const at = (set) => ({ set, go: () => __gas.fresh() });

  return [
    {
      ask: "tryGasHalf",
      pick: ["tryHalf", "trySame", times(2), times(4)],
      runs: [at({ volume: 100, count: 160 }), at({ volume: 50, count: 160 })],
      // The gauge swings with every handful of impacts, so the row is the mean
      // of fifteen of its windows.
      read: (k, run) => {
        const n = __gas.windows();
        return since(run, n) ? average(run, n, __gas.measuredPressure(), 15) : null;
      },
      show: (p) => `${p.toFixed(2)} u`,
      say: ([a, b]) => near(b / a, [0.5, 1, 2, 4]),
      tell: "tryGasHalfWhy",
    },
    {
      ask: "tryGasHot",
      pick: ["trySame", times(2), times(4)],
      runs: [at({ temp: 150, count: 240 }), at({ temp: 600, count: 240 })],
      read: (k, run) => (since(run, __gas.windows()) > 3 ? num("out-vrms") : null),
      show: (v) => `${v.toFixed(1)} u`,
      say: ([a, b]) => near(b / a, [1, 2, 4]),
      tell: "tryGasHotWhy",
    },
  ];
});
