/* What there is to try on the cannon page. See assets/try.js. */
tryIt(({ t }) => {
  const shoot = (velocity) => ({ set: { velocity, "time-scale": 100 }, go: "fire-btn" });

  return [
    {
      ask: "tryCannonLeave",
      pick: ["tryCannonLeaveLittle", "tryCannonLeaveRoot", "tryCannonLeaveTwice"],
      runs: [1.2, 1.44, 2].map((times) => ({
        name: () => t("tryCannonTimes", { n: times }), ...shoot(+(5.822 * times).toFixed(2)),
      })),
      read: () => {
        const shot = __cannon.active();
        if (!shot) return null;
        if (shot.r < 0.97 * shot.rMax) return "tryCannonBack";
        return shot.r > 1000 && shot.outcome === "outcomeEscapes" ? "tryCannonGone" : null;
      },
      show: (key) => t(key),
      say: (got) => got.indexOf("tryCannonGone"),
      tell: "tryCannonLeaveWhy",
    },
    {
      ask: "tryCannonRound",
      from: { set: { "time-scale": 40 } },
      // Down is down at once; round is only round when it has been round.
      read: () => {
        const shot = __cannon.active();
        if (!shot || !(shot.hit || shot.escaped || shot.far || shot.revT)) return null;
        return { v: shot.v0, round: Boolean(shot.revT) };
      },
      show: ({ v, round }) => t(round ? "tryCannonRoundIs" : "tryCannonNotRound", { v: v.toFixed(2) }),
      aim: "tryCannonRoundAim",
      goal: ({ round }) => round,
      way: { keep: true, set: { velocity: 5.8, "time-scale": 40 }, go: "fire-btn" },
      tell: "tryCannonRoundWhy",
    },
  ];
});
