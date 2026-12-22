/* What there is to try on the enzyme page. See assets/try.js. */
tryIt(({ near }) => {
  const run = (mode, substrate, name) => ({ name, mode, set: { substrate, enzymes: 24, iratio: 1 } });
  // Counted turnovers: seven hundred of them put the rate within a few per cent.
  const rate = () => (__mm.stats().turnovers >= 700 ? __mm.measuredRate() : null);
  const speed = (v) => `${v.toFixed(1)} µM/s`;

  return [
    {
      ask: "tryEnzMore",
      pick: ["tryAboutSame", "tryEnzTwice", "tryTenfold"],
      runs: [run("none", 25), run("none", 250)],
      read: rate,
      show: speed,
      say: ([a, b]) => near(b / a, [1, 2, 10]),
      tell: "tryEnzMoreWhy",
    },
    {
      ask: "tryEnzBeat",
      pick: ["tryEnzCompetitive", "tryEnzOther", "tryEnzBoth"],
      runs: [
        run("none", 250, "tryEnzFree"),
        run("competitive", 250, "tryEnzCompetitive"),
        run("noncompetitive", 250, "tryEnzOther"),
      ],
      read: rate,
      show: speed,
      say: ([free, ...held]) => { const [c, n] = held.map((v) => v > 0.72 * free); return c && n ? 2 : c ? 0 : n ? 1 : -1; },
      tell: "tryEnzBeatWhy",
    },
  ];
});
