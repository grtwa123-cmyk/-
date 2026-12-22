/* What there is to try on the hydrogen spectrum page. See assets/try.js. */
tryIt(({ t }) => {
  const lift = (level) => ({ name: () => t("trySpecTo", { n: level }), set: { level, speed: 3 } });
  // How often the electron has been sent up and come down again from there.
  const drops = (level) => __spectra.lines().filter((l) => l.n2 === level).reduce((n, l) => n + l.count, 0);
  const visible = () => __spectra.lines().map((l) => l.nm).filter((nm) => nm > 380 && nm < 750);

  return [
    {
      ask: "trySpecCount",
      pick: [1, 2, 3].map((n) => () => t("trySpecKinds", { n })),
      runs: [lift(2), lift(3)],
      read: (k) => (drops(k + 2) >= 12 ? __spectra.lines().length : null),
      show: (n) => t("trySpecKinds", { n }),
      say: ([, n]) => [1, 2, 3].indexOf(n),
      tell: "trySpecCountWhy",
    },
    {
      ask: "trySpecRed",
      pick: [2, 3, 4].map((n) => () => t("trySpecShell", { n })),
      runs: [lift(2), lift(3)],
      read: (k) => (visible().length ? visible()[0] : drops(k + 2) >= 12 ? 0 : null),
      show: (nm) => (nm ? `${nm.toFixed(0)} nm` : t("trySpecNoColour")),
      say: ([a, b]) => (a ? 0 : b ? 1 : 2),
      tell: "trySpecRedWhy",
    },
  ];
});
