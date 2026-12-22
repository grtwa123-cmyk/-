/* What there is to try on the states of matter page. See assets/try.js. */
tryIt(({ average }) => {
  const at = (mode, name) => ({ name, mode, set: { speed: 40 } });
  const spread = (D) => Math.max(0, D).toFixed(3);
  // Long enough for a wandering atom to have wandered, by the page's own clock.
  // The order in a liquid comes and goes, so it is the mean of twenty looks.
  const seen = (k, run) => {
    const now = __md.time(), D = __md.diffusion();
    if (now < 8) return null;
    const psi = average(run, Math.floor(now), __md.psi6(), 20);
    return psi !== null && Number.isFinite(D) ? { T: __md.temperature(), psi, D, rho: __md.params().rho } : null;
  };

  return [
    {
      ask: "tryPhaseStill",
      pick: ["tryPhaseFrozen", "tryPhaseShake", "tryPhaseRoam"],
      runs: [at("solid", "tryPhaseMoves")],
      read: seen,
      show: ({ T, D }) => `${T.toFixed(2)} / ${spread(D)}`,
      say: ([{ T, D }]) => (T < 0.01 ? 0 : D < 0.005 ? 1 : 2),
      tell: "tryPhaseStillWhy",
      fill: ([{ T, D }]) => ({ a: T.toFixed(2), b: spread(D) }),
    },
    {
      ask: "tryPhaseMelt",
      pick: ["tryPhaseOrder", "tryPhaseNothing", "tryPhaseLoose"],
      runs: [at("solid", "tryPhaseSolid"), at("liquid", "tryPhaseLiquid")],
      read: seen,
      show: ({ psi, D }) => `${psi.toFixed(2)} / ${spread(D)}`,
      say: ([a, b]) => (b.rho < 0.9 * a.rho ? 2 : b.psi < 0.7 * a.psi ? 0 : 1),
      tell: "tryPhaseMeltWhy",
      fill: ([a, b]) => ({ a: a.psi.toFixed(2), b: b.psi.toFixed(2), c: spread(a.D), d: spread(b.D) }),
    },
  ];
});
