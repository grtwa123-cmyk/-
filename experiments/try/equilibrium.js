/* What there is to try on the equilibrium page. See assets/try.js. */
tryIt(({ average, trend, t }) => {
  const run = (set) => ({ set: { ...set, speed: 8 } });
  // The mixture never stops reacting, so C is the mean of forty looks at it,
  // one for each second of its own time after the first twelve.
  const amount = (k, sheet) => {
    const { t: now, C } = __eq.state();
    return now > 12 ? average(sheet, Math.floor(now), C, 40) : null;
  };
  // Both keys written out: the page's strings are cut from what its scripts name.
  const question = (ask, tell, ...runs) => ({
    ask,
    pick: ["tryEqLess", "trySame", "tryEqMore"],
    runs: runs.map(run),
    read: amount,
    show: (C) => t("tryEqC", { n: C.toFixed(0) }),
    say: ([a, b]) => trend(a, b, 10),
    tell,
  });

  return [
    question("tryEqSqueeze", "tryEqSqueezeWhy", { volume: 200 }, { volume: 60 }),
    question("tryEqCatalyst", "tryEqCatalystWhy", { catalyst: 0 }, { catalyst: 14 }),
    question("tryEqHeat", "tryEqHeatWhy", { temp: 300 }, { temp: 400 }),
  ];
});
