/* What there is to try on the generator page. See assets/try.js. */
tryIt(({ num, near, times }) => {
  // The wheel takes a couple of seconds to come up to speed.
  const turning = () => __gen.state().simT > 4;

  return [
    {
      ask: "tryGenCoil",
      pick: ["trySame", times(2), times(4)],
      runs: [{ set: { loops: 4 } }, { set: { loops: 8 } }],
      read: () => (turning() ? num("out-peak") : null),
      show: (V) => `${V.toFixed(2)} V`,
      say: ([a, b]) => near(b / a, [1, 2, 4]),
      tell: "tryGenCoilWhy",
    },
    {
      ask: "tryGenFast",
      pick: ["tryGenVolts", "tryGenBeat", "tryGenBoth"],
      runs: [{ set: { flow: 40 } }, { set: { flow: 80 } }],
      read: () => (turning() && num("out-peak") ? { V: num("out-peak"), f: num("out-freq") } : null),
      show: ({ V, f }) => `${V.toFixed(2)} V, ${f.toFixed(2)} Hz`,
      say: ([a, b]) => { const V = b.V > 1.2 * a.V, f = b.f > 1.2 * a.f; return V && f ? 2 : V ? 0 : f ? 1 : -1; },
      tell: "tryGenFastWhy",
    },
  ];
});
