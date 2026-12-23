/* What there is to try on the heart page. See assets/try.js. */
tryIt(({ num, t }) => {
  const NAMES = { blocked: "hwBlocked", stays: "hwStays", gone: "hwGone" };
  const last = () => __heart.state().tries.at(-1) || null;

  // How many times each side has fired by the time the sheet is quiet again: the
  // last time a cell did is written on it, and its own wave set out at nothing.
  const sides = () => {
    const { live } = __heart;
    if (!__heart.state().quiet || live.t < 100) return null;
    const [left, right] = [0.4, 11.6].map((x) => (live.T[live.at(x, 4.5)] > 100 ? 2 : 1));
    return { left, right };
  };

  return [
    {
      ask: "tryHeartMeet",
      pick: ["tryHeartPass", "tryHeartVanish", "tryHeartWins"],
      runs: [{ name: "tryHeartSides", set: { rate: 25 }, go: () => __heart.collide() }],
      read: sides,
      show: ({ left, right }) => `${left} / ${right}`,
      say: ([{ left, right }]) => (left === 1 && right === 1 ? 1 : left === 2 && right === 2 ? 0 : 2),
      tell: "tryHeartMeetWhy",
    },
    {
      ask: "tryHeartRoom",
      pick: ["tryHeartHealthy", "tryHeartShort", "tryHeartBoth"],
      runs: [
        { name: "tryHeartHealthyRun", mode: "healthy", set: { speed: 300 }, go: "extra-btn" },
        { name: "tryHeartShortRun", mode: "short", set: { speed: 300 }, go: "extra-btn" },
      ],
      read: () => last()?.what ?? null,
      show: (what) => t(NAMES[what]),
      say: ([a, b]) => (a === "stays" ? (b === "stays" ? 2 : 0) : b === "stays" ? 1 : -1),
      tell: "tryHeartRoomWhy",
    },
    {
      ask: "tryHeartMoment",
      from: { set: { delay: 100, speed: 300 } },
      read: last,
      show: (q) => `${q.delay.toFixed(0)} ms, ${t(NAMES[q.what])}`,
      aim: () => t("hwStays"),
      goal: (q) => q.what === "stays",
      way: { set: { delay: 190, speed: 300 }, go: "extra-btn" },
      tell: "tryHeartMomentWhy",
      fill: ([q]) => ({ ms: q.delay.toFixed(0) }),
    },
  ];
});
