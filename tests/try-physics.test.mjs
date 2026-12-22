/*
 * What there is to try on the physics pages, worked through.
 *
 * The answers here are the textbook's. The pages do not have them: each page
 * comes to its own from what it measures, and tests/lib/try.mjs says how the
 * two are compared.
 */
import { finish } from "./lib/harness.mjs";
import { workThrough, TARGET } from "./lib/try.mjs";

await workThrough({
  projectile: ["Both land in the same place", "Below 45°", TARGET],
  pendulum: ["2×", "80° is slower", "Two balls"],
  wave: ["Wider", "It goes dark"],
  doppler: ["2×", "Two thirds", "Narrower"],
  orbit: ["Half", "The same", TARGET],
  cannon: ["About 1.4 times", TARGET],
  impact: ["2×", "The one from 4 cm", "The same"],
  solar: ["It goes on just as before", TARGET],
  semiconductor: ["About ten times", "Opposite signs"],
  diode: ["About ten times", "Current flows the backward way", TARGET],
  refraction: ["Less than twice", TARGET],
  generator: ["2×", "Both"],
  photoelectric: ["The dim violet light", "The same", TARGET],
  diffraction: ["2×", "The same stripes as before", "The same"],
  lens: ["A big image, the right way up", TARGET],
  resonance: ["2×", "The opposite way", TARGET],
  circuit: ["Smaller", "The same", TARGET],
  string: ["2×", "1.4×", TARGET],
  reactor: ["It rises a little and settles", "A few per cent of full power", TARGET],
  // solarsystem and blackhole are in try-scenes.
});

await finish("What there is to try: physics");
