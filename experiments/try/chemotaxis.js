/* What there is to try on the chemotaxis page. See assets/try.js. */
tryIt(({ t }) => {
  const swarm = (beta) => ({ set: { beta, count: 600, "sim-speed": 16 } });

  return [
    {
      ask: "tryChemoForget",
      pick: ["tryChemoStill", "tryChemoStray", "tryChemoAway"],
      runs: [swarm(4), swarm(0)],
      // Where the average cell is, on the way from the empty side to the food.
      read: () => { const s = __chemo.read(); return s.t > 60 ? 100 * s.meanX / __chemo.constants().DISH.w : null; },
      show: (x) => t("tryChemoAt", { n: x.toFixed(0) }),
      say: ([, x]) => (x > 60 ? 0 : x > 40 ? 1 : 2),
      tell: "tryChemoForgetWhy",
    },
    {
      ask: "tryChemoHow",
      pick: ["tryChemoTurn", "tryChemoLonger", "tryChemoEqual"],
      runs: [{ name: "tryChemoRuns", ...swarm(4) }],
      // Steps swum and tumbles made while heading for the food, and away from it.
      read: () => {
        const { t: now, cosSteps, cosTumbles } = __chemo.read(), { NCOS, H_STEP } = __chemo.constants();
        if (now < 30) return null;
        const mean = (part) => {
          const sum = (a) => a.filter((_, k) => (k >= NCOS / 2) === part).reduce((x, y) => x + y, 0);
          return sum(cosSteps) * H_STEP / sum(cosTumbles);
        };
        return { away: mean(false), towards: mean(true) };
      },
      show: ({ towards, away }) => `${towards.toFixed(2)} / ${away.toFixed(2)} s`,
      say: ([{ towards, away }]) => (towards > 1.15 * away ? 1 : 2),
      tell: "tryChemoHowWhy",
      fill: ([{ towards, away }]) => ({ a: towards.toFixed(2), b: away.toFixed(2) }),
    },
  ];
});
