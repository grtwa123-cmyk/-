/* What there is to try on the build-an-atom page. See assets/try.js. */
tryIt(({ t }) => {
  const build = (parts) => () => __atom.build(parts);
  // The element by its key, not its name: the language may change afterwards.
  const seen = () => {
    const { p, n, e } = __atom.state();
    return { p, n, e, name: __atom.nameKey(p), q: document.getElementById("out-charge").textContent };
  };

  return [
    {
      ask: "tryAtomNeutron",
      pick: ["tryAtomChanged", "tryAtomHeavier", "tryAtomCharged"],
      runs: [
        { name: () => t("tryAtomNucleus", { p: 6, n: 6 }), go: build({ p: 6, n: 6, e: 6 }) },
        { name: () => t("tryAtomNucleus", { p: 6, n: 7 }), go: build({ p: 6, n: 7, e: 6 }) },
      ],
      read: seen,
      show: ({ name, p, n }) => t("tryAtomMass", { v: t(name), a: p + n }),
      say: ([a, b]) => (a.name !== b.name ? 0 : a.q !== b.q ? 2 : b.p + b.n > a.p + a.n ? 1 : -1),
      tell: "tryAtomNeutronWhy",
    },
    {
      ask: "tryAtomIon",
      from: {},
      read: seen,
      show: ({ name, q }) => (name ? `${t(name)}, ${q}` : "—"),
      aim: "tryAtomIonAim",
      goal: ({ p, e }) => p === 8 && e === 10,
      way: { go: build({ p: 8, n: 8, e: 10 }) },
      tell: "tryAtomIonWhy",
    },
  ];
});
