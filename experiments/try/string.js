/* What there is to try on the vibrating string page. See assets/try.js. */
tryIt(({ num, near, times }) => {
  const pitch = () => num("out-measured");           // "measuring…" until three swings are in
  const hertz = (f) => `${f.toFixed(1)} Hz`;
  const quick = (set) => ({ set: { ...set, slow: 100 } });

  return [
    {
      ask: "tryStringHalf",
      pick: ["tryHalf", "trySame", times(2)],
      runs: [quick({ length: 0.8 }), quick({ length: 0.4 })],
      read: pitch,
      show: hertz,
      say: ([a, b]) => near(b / a, [1 / 2, 1, 2]),
      tell: "tryStringHalfWhy",
    },
    {
      ask: "tryStringTight",
      pick: [times(1.4), times(2), times(4)],
      runs: [quick({ tension: 50 }), quick({ tension: 100 })],
      read: pitch,
      show: hertz,
      say: ([a, b]) => near(b / a, [Math.SQRT2, 2, 4]),
      tell: "tryStringTightWhy",
    },
    {
      ask: "tryStringTune",
      from: quick({}),
      read: pitch,
      show: hertz,
      aim: () => "220 ± 2 Hz",
      goal: (f) => Math.abs(f - 220) <= 2,
      way: { keep: true, ...quick({ tension: 98 }) },
      tell: "tryStringTuneWhy",
    },
  ];
});
