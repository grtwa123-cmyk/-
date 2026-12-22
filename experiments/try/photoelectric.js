/* What there is to try on the photoelectric page. See assets/try.js. */
tryIt(({ num, dial, trend, t }) => {
  const current = () => num("out-current") ?? 0;      // it says "none" rather than 0
  const percent = (I) => (I ? `${I} %` : t("peNone"));

  return [
    {
      ask: "tryPhotoRed",
      pick: ["tryPhotoRedOnly", "tryPhotoVioletOnly", "tryPhotoBoth"],
      runs: [
        { name: "tryPhotoRedRun", set: { wavelength: 650, intensity: 100 } },
        { name: "tryPhotoVioletRun", set: { wavelength: 400, intensity: 5 } },
      ],
      read: current,
      show: percent,
      say: ([red, violet]) => (red && violet ? 2 : red ? 0 : violet ? 1 : -1),
      tell: "tryPhotoRedWhy",
    },
    {
      ask: "tryPhotoBright",
      pick: ["tryWeaker", "trySame", "tryStronger"],
      runs: [{ set: { intensity: 20 } }, { set: { intensity: 100 } }],
      read: () => num("out-stopping"),
      show: (V) => `${V.toFixed(2)} eV`,
      say: ([a, b]) => trend(a, b, 0.02),
      tell: "tryPhotoBrightWhy",
    },
    {
      ask: "tryPhotoCopper",
      from: { mode: "Cu", set: { wavelength: 400 } },
      read: () => ({ nm: dial("wavelength"), I: current(), limit: num("out-threshold") }),
      show: ({ I }) => percent(I),
      aim: () => "> 0 %",
      goal: ({ I }) => I > 0,
      way: { keep: true, mode: "Cu", set: { wavelength: 250 } },
      tell: "tryPhotoCopperWhy",
      fill: ([{ nm, limit }]) => ({ nm, limit }),
    },
  ];
});
