/* What there is to try on the egg-drop page. See assets/try.js. */
tryIt(({ near, times, t }) => {
  const drop = (mode, height) => ({
    name: () => t("tryImpactFrom", { on: t(`material${mode[0].toUpperCase()}${mode.slice(1)}`), h: height < 1 ? `${height * 100} cm` : `${height} m` }),
    mode, set: { "drop-height": height }, go: "drop-btn",
  });
  const landed = () => {
    if (__impact.phase() !== "done") return null;
    const { vIn, peak, broken, impulse, tc } = __impact.record();
    return { vIn, peak, broken, impulse, tc };
  };

  return [
    {
      ask: "tryImpactSpeed",
      pick: [times(2), times(4), times(16)],
      runs: [drop("soft", 1), drop("soft", 4)],
      read: () => landed()?.vIn ?? null,
      show: (v) => `${v.toFixed(2)} m/s`,
      say: ([a, b]) => near(b / a, [2, 4, 16]),
      tell: "tryImpactSpeedWhy",
    },
    {
      ask: "tryImpactWhich",
      pick: ["tryImpactLow", "tryImpactHigh", "tryImpactBoth"],
      runs: [drop("hard", 0.04), drop("soft", 4)],
      read: landed,
      show: ({ peak, broken }) => `${t(broken ? "tryImpactBroken" : "tryImpactWhole")}, ${peak.toFixed(0)} N`,
      say: ([a, b]) => (a.broken && b.broken ? 2 : a.broken ? 0 : b.broken ? 1 : -1),
      tell: "tryImpactWhichWhy",
      fill: ([a, b]) => ({ a: a.peak.toFixed(0), b: b.peak.toFixed(0), limit: __impact.BREAK_THRESHOLD }),
    },
    {
      ask: "tryImpactImpulse",
      pick: ["tryEqual", "tryHalf", "tryTenth"],
      runs: [drop("hard", 1), drop("soft", 1)],
      read: landed,
      show: (r) => `${r.impulse.toFixed(2)} N·s`,
      say: ([a, b]) => near(b.impulse / a.impulse, [1, 1 / 2, 1 / 10]),
      tell: "tryImpactImpulseWhy",
      fill: ([a, b]) => ({ a: a.peak.toFixed(0), b: b.peak.toFixed(0), k: (b.tc / a.tc).toFixed(0) }),
    },
  ];
});
