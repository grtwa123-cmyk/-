/* What there is to try on the galvanic cell page. See assets/try.js. */
tryIt(({ num, dial }) => {
  const volts = (V) => `${V.toFixed(V < 1 ? 3 : 2)} V`;
  const copper = (c, name) => ({ name, set: { anode: "Cu", cathode: "Cu", "c-anode": c } });

  return [
    {
      ask: "tryCellTwins",
      pick: ["tryCellNothing", "tryCellSmall", "tryCellBig"],
      runs: [copper(0, "tryCellAlike"), copper(-3, "tryCellThin")],
      read: () => num("out-voltage"),
      show: volts,
      say: ([, V]) => (V < 0.01 ? 0 : V < 0.5 ? 1 : 2),
      tell: "tryCellTwinsWhy",
    },
    {
      ask: "tryCellStrong",
      from: { set: {} },
      read: () => ({ V: num("out-voltage"), a: dial("anode"), b: dial("cathode") }),
      show: ({ V }) => volts(V),
      aim: () => "> 1.50 V",
      goal: ({ V }) => V > 1.5,
      way: { keep: true, set: { anode: "Mg", cathode: "Cu" } },
      tell: "tryCellStrongWhy",
      fill: ([{ a, b }]) => ({ a, b }),
    },
  ];
});
