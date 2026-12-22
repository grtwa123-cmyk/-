/* What there is to try on the titration page. See assets/try.js. */
tryIt(({ num, trend }) => {
  const drip = (mode, name) => ({ name, mode, set: { "acid-vol": 10, rate: 3 }, go: "start-btn" });
  const runs = [drip("hcl", "tryAcidStrong"), drip("acetic", "tryAcidWeak")];
  // Read when the burette has gone past the point it is read for.
  const past = (id) => () => (__titration.volume() > num("out-veq") + 0.5 ? num(id) : null);

  return [
    {
      ask: "tryAcidNeeds",
      pick: ["tryAcidStrongMore", "tryAcidEqual", "tryAcidWeakMore"],
      runs,
      read: past("out-veq"),
      show: (v) => `${v.toFixed(2)} mL`,
      say: ([a, b]) => trend(a, b, 0.1),
      tell: "tryAcidNeedsWhy",
    },
    {
      ask: "tryAcidEnd",
      pick: ["tryAcidBelow", "tryAcidSeven", "tryAcidAbove"],
      runs,
      read: past("out-eq-ph"),
      show: (pH) => `pH ${pH.toFixed(1)}`,
      say: ([, pH]) => trend(7, pH, 0.2),
      tell: "tryAcidEndWhy",
    },
  ];
});
