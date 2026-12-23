/* What there is to try on the natural selection page. See assets/try.js. */
tryIt(({ t }) => {
  const after = (gens) => () => (__ns.state().gen >= gens ? 100 * __ns.state().p : null);
  const share = (key) => (p) => t(key, { n: p.toFixed(0) });

  return [
    {
      ask: "trySelMiddle",
      pick: ["trySelMajority", "trySelMeet", "trySelLost"],
      runs: [0.1, 0.9].map((p0) => ({ mode: "over", set: { p0, popn: 500, speed: 30 } })),
      read: after(80),
      show: share("trySelA"),
      say: ([a, b]) => ([a, b].some((p) => p <= 0 || p >= 100) ? 2 : Math.abs(a - b) < 25 ? 1 : 0),
      tell: "trySelMiddleWhy",
    },
    {
      ask: "trySelLuck",
      pick: ["trySelBothStay", "trySelOneGone"],
      runs: [500, 10].map((popn) => ({ mode: "neutral", set: { popn, speed: 30 } })),
      read: after(150),
      show: share("trySelA"),
      say: ([, p]) => (p <= 0 || p >= 100 ? 1 : 0),
      tell: "trySelLuckWhy",
    },
    {
      ask: "trySelHidden",
      pick: ["trySelHiddenGone", "trySelHiddenFew", "trySelHiddenHalf"],
      runs: [{ name: "trySelHiddenRun", mode: "recessive", set: { popn: 500 } }],
      read: () => (__ns.state().gen >= 10 ? 100 * (1 - __ns.state().p) : null),
      show: share("trySelAllele"),
      say: ([q]) => (q < 0.5 ? 0 : q < 30 ? 1 : 2),
      tell: "trySelHiddenWhy",
    },
  ];
});
