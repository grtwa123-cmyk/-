/* What there is to try on the semiconductor page. See assets/try.js. */
tryIt(({ near, t }) => {
  // The three pieces of the page: pure, N and P. A reading waits until it is
  // known well enough, which the page works out from how much it scatters.
  const piece = (k) => __semi.read().twins[k];

  return [
    {
      ask: "trySemiHeat",
      pick: ["tryHalf", "tryAboutSame", "tryTenfold"],
      runs: [{ set: { temperature: 300 } }, { set: { temperature: 350 } }],
      read: () => { const { I, dI } = piece(0); return dI < 0.05 * Math.abs(I) ? I * 1e6 : null; },
      show: (I) => `${I.toFixed(3)} µA`,
      say: ([a, b]) => near(b / a, [1 / 2, 1, 10]),
      tell: "trySemiHeatWhy",
      fill: ([a, b]) => ({ r: (b / a).toFixed(0) }),
    },
    {
      ask: "trySemiHall",
      pick: ["trySemiHallSame", "trySemiHallOpposite", "trySemiHallNone"],
      runs: [
        { name: "trySemiN", set: { magnet: 0.5, voltage: 0.4 } },
        { name: "trySemiP", set: { magnet: 0.5, voltage: 0.4 }, keep: true },
      ],
      read: (k) => { const { hall, dhall } = piece(k + 1); return dhall < 0.15 * Math.abs(hall) ? hall * 1000 : null; },
      show: (v) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(1)} mV`,
      say: ([n, p]) => (n * p < 0 ? 1 : 0),
      tell: "trySemiHallWhy",
    },
  ];
});
