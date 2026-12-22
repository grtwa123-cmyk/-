/* What there is to try on the projectile page. See assets/try.js. */
tryIt(({ num, trend }) => {
  const metres = (r) => `${r.toFixed(1)} m`;

  return [
    {
      ask: "tryProjTwin",
      pick: ["tryProjTwinLow", "tryProjTwinSame", "tryProjTwinHigh"],
      runs: [30, 60].map((angle) => ({ set: { angle }, go: "launch-btn" })),
      read: () => (__proj.isFlying() ? null : num("out-range")),
      show: metres,
      say: ([a, b]) => trend(a, b, 1),
      tell: "tryProjTwinWhy",
    },
    {
      ask: "tryProjDrag",
      pick: ["tryProjDragLess", "tryProjDragSame", "tryProjDragMore"],
      runs: [0, 0.02].map((drag) => ({ set: { drag, velocity: 60 }, go: "sweep-btn" })),
      read: () => (__proj.best() ? num("out-best") : null),
      show: (a) => `${a.toFixed(1)}°`,
      say: ([a, b]) => trend(a, b, 1),
      tell: "tryProjDragWhy",
    },
    {
      ask: "tryProjAim",
      from: { set: { drag: 0.005 } },
      // A ball has to have been thrown since the dials last moved, and be down.
      read: (k, run) => {
        if (__proj.isFlying()) run.thrown = true;
        return run.thrown && !__proj.isFlying() ? num("out-range") : null;
      },
      show: metres,
      aim: () => "60 ± 1 m",
      goal: (r) => Math.abs(r - 60) <= 1,
      way: { keep: true, set: { drag: 0.005, angle: 27 }, go: "launch-btn" },
      tell: "tryProjAimWhy",
    },
  ];
});
