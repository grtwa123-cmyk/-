/*
 * What there is to try on the biology pages, worked through. The answers here
 * are the textbook's; tests/lib/try.mjs says how they are used.
 */
import { finish } from "./lib/harness.mjs";
import { workThrough, TARGET } from "./lib/try.mjs";

await workThrough({
  dna: ["The G–C one", TARGET],
  enzyme: ["About twice", "One that takes the substrate's place"],
  diffusion: ["They cross both ways, equally often", "4×"],
  neuron: ["About the same", "It does not answer", TARGET],
  expression: ["They differ by a few", "Greater"],
  lotka: ["The predators", "After the prey do"],
  epidemic: ["About 80 %", TARGET],
  selection: ["Both starts meet in the middle", "One of them is lost by chance", "A few per cent"],
  chemotaxis: ["Nowhere in particular", "It swims longer when things improve"],
  coalescent: ["2×", "4×"],
  heart: ["Both vanish", "In the one short of oxygen", TARGET],
});

await finish("What there is to try: biology");
