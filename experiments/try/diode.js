/* What there is to try on the diode page. See assets/try.js. */
tryIt(({ num, near, t }) => {
  // In mA/cm², where the page's own readout changes its unit as it goes.
  const current = () => __diode.read().J * 1000;
  const milliamps = (J) => (Math.abs(J) < 1e-4 ? "0" : `${J < 0 ? "−" : ""}${Math.abs(J).toFixed(1)}`) + " mA/cm²";

  return [
    {
      ask: "tryDiodeStep",
      pick: ["tryDiodeTenth", "tryDiodeTwice", "tryTenfold"],
      runs: [{ set: { voltage: 0.5 } }, { set: { voltage: 0.56 } }],
      read: current,
      show: milliamps,
      say: ([a, b]) => near(b / a, [1.1, 2, 10]),
      tell: "tryDiodeStepWhy",
    },
    {
      ask: "tryDiodeSun",
      pick: ["tryDiodeNoFlow", "tryDiodeForward", "tryDiodeBackward"],
      runs: [
        { name: "tryDiodeDark", set: { voltage: 0, light: 0 } },
        { name: "tryDiodeLit", set: { voltage: 0, light: 1 } },
      ],
      read: current,
      show: milliamps,
      say: ([, J]) => (J > 0.1 ? 1 : J < -0.1 ? 2 : 0),
      tell: "tryDiodeSunWhy",
    },
    {
      ask: "tryDiodeWide",
      from: { set: { voltage: 0 } },
      read: () => num("out-width"),
      show: (w) => `${w.toFixed(2)} µm`,
      aim: () => "> 1.50 µm",
      goal: (w) => w > 1.5,
      way: { keep: true, set: { voltage: -3, na: 15.5, nd: 15.5 } },
      tell: "tryDiodeWideWhy",
    },
  ];
});
