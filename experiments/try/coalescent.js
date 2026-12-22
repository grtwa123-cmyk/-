/* What there is to try on the coalescent page. See assets/try.js. */
tryIt(({ near, times, t }) => {
  // One tree says next to nothing: the last two lines alone take anything from
  // one generation to several times the average.
  const MANY = 1000;
  const trees = (set) => ({ set, go: () => __coal.runTrees(MANY) });
  const depth = {
    read: () => { const s = __coal.read(); return s.trees >= MANY ? s.meanT : null; },
    show: (n) => t("tryKinDepth", { n: n.toFixed(1) }),
  };

  return [
    {
      ask: "tryKinSample",
      pick: ["tryAboutSame", times(2), times(6)],
      runs: [trees({ sample: 2 }), trees({ sample: 12 })],
      ...depth,
      say: ([a, b]) => near(b / a, [1, 2, 6]),
      tell: "tryKinSampleWhy",
    },
    {
      ask: "tryKinPeople",
      pick: [times(2), times(4), times(16)],
      runs: [trees({ pop: 10 }), trees({ pop: 40 })],
      ...depth,
      say: ([a, b]) => near(b / a, [2, 4, 16]),
      tell: "tryKinPeopleWhy",
    },
  ];
});
