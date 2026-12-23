/* What there is to try on the molecule viewer. See assets/try.js. */
tryIt(() => {
  // The angle between the first two bonds of the middle atom, off the model on
  // the screen and not off the label beside it.
  function angle() {
    const { atoms, bonds } = __molecule.molecule(__molecule.current());
    const middle = atoms.findIndex((_, k) => bonds.filter((b) => b[0] === k || b[1] === k).length > 1);
    const arms = bonds.filter((b) => b[0] === middle || b[1] === middle).map((b) => {
      const end = atoms[b[0] === middle ? b[1] : b[0]], at = atoms[middle];
      const v = [end.x - at.x, end.y - at.y, end.z - at.z], long = Math.hypot(...v);
      return v.map((q) => q / long);
    });
    return Math.acos(Math.max(-1, arms[0].reduce((s, q, i) => s + q * arms[1][i], 0))) * 180 / Math.PI;
  }
  const degrees = (a) => `${a.toFixed(1)}°`;

  return [
    {
      ask: "tryMolAngle",
      pick: ["molMethane", "molAmmonia", "molWater"],
      runs: ["methane", "ammonia", "water"].map((mode, k) => ({ name: ["molMethane", "molAmmonia", "molWater"][k], mode })),
      read: angle,
      show: degrees,
      say: (got) => got.indexOf(Math.min(...got)),
      tell: "tryMolAngleWhy",
    },
    {
      ask: "tryMolStraight",
      pick: ["tryMolBothBent", "tryMolOneStraight", "tryMolBothStraight"],
      runs: [{ name: "molWater", mode: "water" }, { name: "molCO2", mode: "co2" }],
      read: angle,
      show: degrees,
      say: (got) => got.filter((a) => a > 175).length,
      tell: "tryMolStraightWhy",
    },
  ];
});
