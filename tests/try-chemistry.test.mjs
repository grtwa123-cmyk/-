/*
 * What there is to try on the chemistry pages, worked through. The answers
 * here are the textbook's; tests/lib/try.mjs says how they are used.
 */
import { finish } from "./lib/harness.mjs";
import { workThrough, TARGET } from "./lib/try.mjs";

await workThrough({
  gas: ["2×", "2×"],
  phases: ["They tremble, each in its place", "The neat rows are lost"],
  kinetics: ["Few of them", "Far more than twice"],
  equilibrium: ["More of it", "The same", "Less of it"],
  spectra: ["3", "Shell 3"],
  titration: ["Both the same", "Above 7"],
  redox: ["A small one, about 0.1 V", TARGET],
  electrolysis: ["2 : 1", "They stop altogether"],
  decay: ["A quarter", "The same"],
  atom: ["Carbon still, but heavier", TARGET],
  molecule: ["Water", "One is straight, one is bent"],
  crystal: ["Face-centered cubic", "Looser"],
  turing: ["Same width, more of them", "It turns dark and pale over and over", TARGET],
});

await finish("What there is to try: chemistry");
