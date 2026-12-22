/* What there is to try on the gene expression page. See assets/try.js. */
tryIt(({ num }) => {
  const cells = (set, name) => ({ name, set: { ...set, cells: 2000, speed: 40 }, go: "start-btn" });
  const counted = () => (num("out-time") > 20 ? { mean: num("out-mean"), spread: Math.sqrt(num("out-variance")) } : null);
  const show = ({ mean, spread }) => `${mean.toFixed(0)} ± ${spread.toFixed(0)}`;
  const steady = cells({}, "tryGeneSteady");

  return [
    {
      ask: "tryGeneTwins",
      pick: ["tryGeneAlike", "tryGeneSome", "tryGeneWild"],
      runs: [steady],
      read: counted,
      show,
      say: ([{ mean, spread }]) => (spread < 0.02 * mean ? 0 : spread < 0.6 * mean ? 1 : 2),
      tell: "tryGeneTwinsWhy",
    },
    {
      ask: "tryGeneBlink",
      pick: ["tryWeaker", "trySame", "tryStronger"],
      runs: [steady, cells({ kon: 0.3, koff: 0.6, rate: 60 }, "tryGeneBlinking")],
      read: counted,
      show,
      say: ([a, b]) => (b.spread > 1.3 * a.spread ? 2 : b.spread < 0.7 * a.spread ? 0 : 1),
      tell: "tryGeneBlinkWhy",
    },
  ];
});
