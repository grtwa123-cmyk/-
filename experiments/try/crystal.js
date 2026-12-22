/* What there is to try on the crystal page. See assets/try.js. */
tryIt(({ num, trend }) => {
  const look = (key, name) => ({ name, mode: key });
  const filled = () => 100 * num("prop-apf");
  const percent = (f) => `${f.toFixed(0)} %`;

  return [
    {
      ask: "tryCrystalPack",
      pick: ["latticeSC", "latticeBCC", "latticeFCC"],
      runs: [look("sc", "latticeSC"), look("bcc", "latticeBCC"), look("fcc", "latticeFCC")],
      read: filled,
      show: percent,
      say: (got) => got.indexOf(Math.max(...got)),
      tell: "tryCrystalPackWhy",
    },
    {
      ask: "tryCrystalDiamond",
      pick: ["tryCrystalLooser", "tryEqual", "tryCrystalTighter"],
      runs: [look("fcc", "latticeFCC"), look("diamond", "latticeDiamond")],
      read: filled,
      show: percent,
      say: ([a, b]) => trend(a, b, 1),
      tell: "tryCrystalDiamondWhy",
    },
  ];
});
