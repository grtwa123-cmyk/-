/*
 * What there is to try in the two scenes that fill the window, worked through.
 *
 * Apart from the other physics pages, because a machine without a graphics
 * card works out every pixel of these by hand and has nothing left over for
 * anything beside them: one at a time, in a small window, and with patience.
 */
import { finish } from "./lib/harness.mjs";
import { workThrough } from "./lib/try.mjs";

await workThrough({
  solarsystem: ["The day", "12×"],
  blackhole: ["2×", "The half coming towards us"],
}, { abreast: 1, limit: 150000, view: { width: 900, height: 560 } });

await finish("What there is to try: the two scenes");
