/* What there is to try on the DNA page. See assets/try.js. */
tryIt(({ num, trend }) => {
  const strand = (seq, name) => ({ name, set: { seq } });
  const degrees = (T) => `${T.toFixed(0)} °C`;

  return [
    {
      ask: "tryDnaMelt",
      pick: ["tryDnaAT", "tryDnaEqual", "tryDnaGC"],
      runs: [strand("ATATTAATTATAATATTAAT", "tryDnaOnlyAT"), strand("GCGCCGGCCGCGGCGCCGGC", "tryDnaOnlyGC")],
      read: () => num("out-tm"),
      show: degrees,
      say: ([a, b]) => trend(a, b, 1),
      tell: "tryDnaMeltWhy",
    },
    {
      ask: "tryDnaAim",
      from: { set: {} },
      read: () => ({ T: num("out-tm"), n: num("out-length"), gc: num("out-gc") }),
      show: ({ T }) => degrees(T),
      aim: () => "> 60 °C",
      goal: ({ T, n }) => T > 60 && n <= 21,
      way: { keep: true, set: { seq: "GGCGCATCTGAGCGCCAGCGC" } },
      tell: "tryDnaAimWhy",
      fill: ([{ gc }]) => ({ g: `${gc.toFixed(0)} %` }),
    },
  ];
});
