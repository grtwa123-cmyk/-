/* What there is to try on the circuit page. See assets/try.js. */
tryIt(({ num, trend, t }) => {
  const ohms = (R) => `${R.toFixed(1)} Ω`;

  return [
    {
      ask: "tryCircuitAdd",
      pick: ["trySmaller", "trySame", "tryLarger"],
      runs: [
        { name: "tryCircuitTwo", mode: "parallel", set: { "r3-on": false } },
        { name: "tryCircuitThree", mode: "parallel", set: { "r3-on": true } },
      ],
      read: () => num("out-rtotal"),
      show: ohms,
      say: ([a, b]) => trend(a, b, 0.5),
      tell: "tryCircuitAddWhy",
    },
    {
      ask: "tryCircuitUsed",
      pick: ["trySmaller", "trySame", "tryLarger"],
      runs: [
        { name: () => t("tryCircuitThrough", { r: "R₁" }), mode: "series", set: {} },
        { name: () => t("tryCircuitThrough", { r: "R₃" }), mode: "series", keep: true },
      ],
      read: (k) => num(k ? "out-r3" : "out-r1"),
      show: (I) => `${I.toFixed(1)} mA`,
      say: ([a, b]) => trend(a, b, 0.05),
      tell: "tryCircuitUsedWhy",
    },
    {
      ask: "tryCircuitFifty",
      from: { mode: "series", set: {} },
      read: () => num("out-rtotal"),
      show: ohms,
      aim: () => "50 ± 1 Ω",
      goal: (R) => Math.abs(R - 50) <= 1,
      way: { keep: true, mode: "parallel", set: { r1: 80 } },
      tell: "tryCircuitFiftyWhy",
    },
  ];
});
