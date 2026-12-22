/* What there is to try on the refraction page. See assets/try.js. */
tryIt(({ num, dial, trend }) => [
  {
    ask: "tryRefractTwice",
    pick: ["tryLessTwice", "tryExactTwice", "tryMoreTwice"],
    runs: [{ set: { angle: 30 } }, { set: { angle: 60 } }],
    read: () => num("out-theta2"),
    show: (a) => `${a.toFixed(1)}°`,
    say: ([a, b]) => trend(2 * a, b, 0.05 * a),
    tell: "tryRefractTwiceWhy",
    fill: ([a, b]) => ({ r: (b / a).toFixed(1) }),
  },
  {
    ask: "tryRefractTrap",
    from: { mode: "glassAir", set: { angle: 20 } },
    read: () => ({ angle: dial("angle"), back: num("out-reflect"), edge: num("out-critical") }),
    show: ({ back }) => `${back.toFixed(0)} %`,
    aim: () => "100 %",
    goal: ({ back }) => back > 99.9,
    way: { keep: true, mode: "glassAir", set: { angle: 45 } },
    tell: "tryRefractTrapWhy",
    fill: ([{ angle, edge }]) => ({ a: angle, c: edge.toFixed(1) }),
  },
]);
