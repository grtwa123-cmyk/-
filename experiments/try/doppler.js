/* What there is to try on the Doppler page. See assets/try.js. */
tryIt(({ num, near, trend, times }) => {
  const at = (velocity) => ({ set: { velocity } });
  const hertz = (f) => `${f.toFixed(2)} Hz`;

  return [
    {
      ask: "tryDopplerAhead",
      pick: [times(1.5), times(2), times(3)],
      runs: [at(0), at(0.5)],
      read: () => num("out-forward"),
      show: hertz,
      say: ([a, b]) => near(b / a, [1.5, 2, 3]),
      tell: "tryDopplerAheadWhy",
    },
    {
      ask: "tryDopplerBehind",
      pick: ["tryHalf", "tryTwoThirds", "trySame"],
      runs: [at(0), at(0.5)],
      read: () => num("out-backward"),
      show: hertz,
      say: ([a, b]) => near(b / a, [1 / 2, 2 / 3, 1]),
      tell: "tryDopplerBehindWhy",
    },
    {
      ask: "tryDopplerCone",
      pick: ["tryNarrower", "trySame", "tryWider"],
      runs: [at(1.2), at(2)],
      read: () => num("out-cone"),
      show: (a) => `${a.toFixed(0)}°`,
      say: ([a, b]) => trend(a, b, 2),
      tell: "tryDopplerConeWhy",
    },
  ];
});
