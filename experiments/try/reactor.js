/* What there is to try on the reactor page. See assets/try.js. */
tryIt(({ t }) => {
  const el = (id) => document.getElementById(id);
  const start = () => { if (!__reactor.isRunning()) el("start-btn").click(); };
  const turn = (id, v) => { el(id).value = v; el(id).dispatchEvent(new Event("input", { bubbles: true })); };
  // The blackout button runs the clock faster than anyone could act in.
  const blackout = (speed, eccs) => () => { start(); el("sbo-btn").click(); turn("eccs", eccs); turn("speed", speed); };
  const oxidised = () => __reactor.state().zr / __reactor.K.M_ZR;

  return [
    {
      ask: "tryReactorRod",
      pick: ["tryReactorRunaway", "tryReactorSettles", "trySame"],
      runs: [
        { name: "tryReactorRodStay", set: { rod: 0, speed: 100 }, go: start },
        { name: "tryReactorRodOut", set: { rod: 100, speed: 100 }, go: start },
      ],
      read: () => { const s = __reactor.state(); return s.t >= 600 ? 100 * s.n : null; },
      show: (p) => `${p.toFixed(1)} %`,
      say: ([a, b]) => (b > 3 * a ? 0 : b > 1.02 * a ? 1 : 2),
      tell: "tryReactorRodWhy",
    },
    {
      ask: "tryReactorHeat",
      pick: ["tryReactorHeatNone", "tryReactorHeatFew", "tryReactorHeatHalf"],
      runs: [
        { name: "tryReactorRunning", set: { speed: 100 }, go: start },
        { name: "tryReactorStopped", set: { speed: 100 }, go: () => { start(); el("scram-btn").click(); } },
      ],
      read: () => {
        const s = __reactor.state();
        return s.t >= 600 ? { fission: 100 * s.n, decay: 100 * s.pDec / __reactor.K.P0 } : null;
      },
      show: ({ fission, decay }) => `${fission.toFixed(1)} / ${decay.toFixed(1)} %`,
      say: ([, { decay }]) => (decay < 0.1 ? 0 : decay < 15 ? 1 : 2),
      tell: "tryReactorHeatWhy",
      fill: ([, { decay }]) => ({ a: decay.toFixed(1), b: (decay / 100 * __reactor.K.P0 / 1e6).toFixed(0) }),
    },
    {
      ask: "tryReactorSave",
      from: { go: blackout(100, 0) },
      read: () => {
        const s = __reactor.state();
        return { minutes: s.t / 60, hot: s.TL, lost: oxidised() > 0.01 };
      },
      show: ({ minutes, hot, lost }) => (lost ? t("tryReactorLost") : t("tryReactorAt", { n: Math.floor(minutes), k: hot.toFixed(0) })),
      aim: "tryReactorSaveAim",
      goal: ({ minutes, lost }) => minutes >= 120 && !lost,
      way: { go: blackout(1000, 40) },
      tell: "tryReactorSaveWhy",
    },
  ];
});
