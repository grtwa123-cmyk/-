/* What there is to try on the lens page. See assets/try.js. */
tryIt(({ num, dial }) => {
  const size = (m) => `${m < 0 ? "−" : "+"}${Math.abs(m).toFixed(2)}×`;

  return [
    {
      ask: "tryLensClose",
      pick: ["tryLensDown", "tryLensUp", "tryLensNone"],
      runs: [{ set: { objdist: 30 } }, { set: { objdist: 5 } }],
      read: () => num("out-m"),
      show: size,
      say: ([, m]) => (m === null ? 2 : m < 0 ? 0 : 1),
      tell: "tryLensCloseWhy",
    },
    {
      ask: "tryLensLifeSize",
      from: { mode: "convex", set: { objdist: 45 } },
      read: () => ({ m: num("out-m"), d: dial("objdist"), f: dial("focal") }),
      show: ({ m }) => size(m),
      aim: () => "1.00×",
      goal: ({ m }) => Math.abs(Math.abs(m) - 1) < 0.03,
      way: { keep: true, mode: "convex", set: { objdist: 20 } },
      tell: "tryLensLifeSizeWhy",
      fill: ([{ d, f }]) => ({ d, f }),
    },
  ];
});
