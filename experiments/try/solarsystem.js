/* What there is to try on the solar system tour. See assets/try.js. */
tryIt(({ near, trend, times, t }) => {
  const visit = (id) => () => document.querySelector(`.chip[data-id="${id}"]`).click();
  const days = (n) => t("tryDays", { n: Math.round(n).toLocaleString("en-US") });

  // How long a planet takes to come round, off where the tour draws it.
  const lap = (id) => (run) => {
    const at = __ss.positions()[id], now = __ss.days(), angle = Math.atan2(-at.z, at.x);
    if (run.last === undefined) Object.assign(run, { turned: 0, begun: now });
    else {
      const step = Math.atan2(Math.sin(angle - run.last), Math.cos(angle - run.last));
      if (run.turned + step >= 2 * Math.PI) {
        return run.at + (2 * Math.PI - run.turned) / step * (now - run.at) - run.begun;
      }
      run.turned += step;
    }
    Object.assign(run, { last: angle, at: now });
    return null;
  };

  return [
    {
      ask: "tryTourVenus",
      pick: ["tryTourYear", "tryTourAlike", "tryTourDay"],
      runs: [
        { name: "tryTourOrbit", go: visit("venus") },
        { name: "tryTourSpin", go: visit("venus"), keep: true },
      ],
      // Off the card of the planet that is open.
      read: (k) => {
        const row = [...document.querySelectorAll("#pGrid .property")]
          .find((r) => r.firstElementChild.textContent === t(k ? "ssLabRotation" : "ssLabOrbit"));
        return row ? parseFloat(row.lastElementChild.textContent) : null;
      },
      show: days,
      say: ([orbit, spin]) => trend(orbit, spin, 1),
      tell: "tryTourVenusWhy",
    },
    {
      ask: "tryTourJupiter",
      pick: [times(5), times(12), times(25)],
      runs: [
        { name: "ssEarth", set: { speed: 75 }, go: visit("earth") },
        { name: "ssJupiter", set: { speed: 100 }, go: visit("jupiter") },
      ],
      read: (k, run) => [lap("earth"), lap("jupiter")][k](run),
      show: days,
      say: ([a, b]) => near(b / a, [5, 12, 25]),
      tell: "tryTourJupiterWhy",
    },
  ];
});
