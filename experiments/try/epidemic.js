/* What there is to try on the epidemic page. See assets/try.js. */
tryIt(({ num }) => {
  // Over when nobody is infectious any more, and not before it has begun.
  const caught = () => {
    const s = __epi.state();
    return s.t > 0 && s.nI === 0 ? { f: num("out-final"), r: num("out-r0") } : null;
  };
  const percent = ({ f }) => `${f.toFixed(0)} %`;

  return [
    {
      ask: "tryEpiTwo",
      pick: ["tryEpiHalf", "tryEpiMost", "tryEpiAll"],
      runs: [{ name: "tryEpiRun", set: { pop: 3000, speed: 10 }, go: "start-btn" }],
      read: caught,
      show: percent,
      say: ([{ f }]) => (f < 65 ? 0 : f < 95 ? 1 : 2),
      tell: "tryEpiTwoWhy",
    },
    {
      ask: "tryEpiStop",
      from: { set: { pop: 3000, speed: 10 } },
      read: caught,
      show: percent,
      aim: () => "< 10 %",
      goal: ({ f }) => f < 10,
      way: { keep: true, set: { pop: 3000, speed: 10, contact: 1 }, go: "start-btn" },
      tell: "tryEpiStopWhy",
      fill: ([{ r }]) => ({ r: r.toFixed(1) }),
    },
  ];
});
