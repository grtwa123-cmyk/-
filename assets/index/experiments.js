/**
 * Experiment catalogue rendered on the curved index wall.
 *
 * Kept in its own module so the catalogue can grow without touching the
 * scene/input/loop code, and so other surfaces (hub pages, hidden a11y
 * nav, sitemap generation) can import the same data later.
 *
 * Schema:
 *   titleKey  – i18n key for the card title
 *   url       – relative URL from the project root
 *   cat       – "Physics" | "Chemistry" | "Biology"
 *   method    – how the numbers on the page are produced. One of:
 *                 measured    the mechanism runs and the textbook result is
 *                             read back out of it, never typed in
 *                 integrated  equations of motion stepped forward in time
 *                 solved      the governing equation solved numerically
 *                 formula     a closed-form expression evaluated and drawn
 *                 model       a 3D structure built from measured constants
 *                 illustrated an animation of the idea, no quantitative model
 *               The site has no `formula` and no `illustrated` page any more.
 *               Both words stay, for a page that would have to own up to one.
 *   verified  – true when tests/experiments/<name>.test.mjs holds the page's
 *               numbers against their closed forms. Stored here rather than
 *               derived at runtime, because the surfaces that show it are
 *               static; tests/method-badges.test.mjs holds the field to the
 *               suites actually on disk, in both directions, so the claim
 *               still cannot drift away from the evidence.
 *   motif     – key handled by motifs.js (the experiment's line drawing)
 */

/*
 * The flat colour each subject's drawings stand on: the wall's cards, the
 * table's thumbnails and the social card. The hubs take the same three from
 * --plate in styles.css, and tests/theme.test.mjs holds the two together.
 */
export const PLATE = Object.freeze({
  Physics: "#2c5675",
  Chemistry: "#8a5a1c",
  Biology: "#3a6847",
});

export const EXPERIMENTS = Object.freeze([
  { titleKey: "projectileTitle",  url: "experiments/projectile.html",    cat: "Physics", method: "measured", verified: true, motif: "projectile" },
  { titleKey: "pendulumTitle",    url: "experiments/pendulum.html",      cat: "Physics", method: "measured", verified: true, motif: "pendulum" },
  { titleKey: "waveTitle",        url: "experiments/wave.html",          cat: "Physics", method: "measured", verified: true, motif: "wave" },
  { titleKey: "dopplerTitle",     url: "experiments/doppler.html",       cat: "Physics", method: "measured", verified: true, motif: "doppler" },
  { titleKey: "cannonTitle",      url: "experiments/cannon.html",        cat: "Physics", method: "measured", verified: true, motif: "cannon" },
  { titleKey: "orbitsTitle",      url: "experiments/orbit.html",         cat: "Physics", method: "measured", verified: true, motif: "orbit" },
  { titleKey: "impactTitle",      url: "experiments/impact.html",        cat: "Physics", method: "measured", verified: true, motif: "impact" },
  { titleKey: "dnaTitle",         url: "experiments/dna.html",           cat: "Biology", method: "model", verified: true, motif: "dna" },
  { titleKey: "solarSystemTitle", url: "experiments/solarsystem.html",   cat: "Physics", method: "model", verified: true, motif: "solarsystem" },
  { titleKey: "bhTitle",          url: "experiments/blackhole.html",     cat: "Physics", method: "integrated", verified: true, motif: "blackhole" },
  { titleKey: "semiTitle",        url: "experiments/semiconductor.html", cat: "Physics", method: "measured", verified: true, motif: "semi" },
  { titleKey: "diodeTitle",       url: "experiments/diode.html",         cat: "Physics", method: "solved", verified: true, motif: "diode" },
  { titleKey: "refractionTitle",  url: "experiments/refraction.html",    cat: "Physics", method: "measured", verified: true, motif: "refraction" },
  { titleKey: "generatorTitle",   url: "experiments/generator.html",     cat: "Physics", method: "measured", verified: true, motif: "generator" },
  { titleKey: "peTitle",          url: "experiments/photoelectric.html", cat: "Physics", method: "measured", verified: true, motif: "photoelectric" },
  { titleKey: "circuitTitle",     url: "experiments/circuit.html",       cat: "Physics", method: "solved", verified: true, motif: "circuit" },
  { titleKey: "diffTitle",        url: "experiments/diffraction.html",   cat: "Physics", method: "measured", verified: true, motif: "diffraction" },
  { titleKey: "lensTitle",        url: "experiments/lens.html",          cat: "Physics", method: "measured", verified: true, motif: "lens" },
  { titleKey: "resTitle",         url: "experiments/resonance.html",     cat: "Physics", method: "measured", verified: true, motif: "resonance" },
  { titleKey: "solarTitle",       url: "experiments/solar.html",         cat: "Physics", method: "integrated", verified: true, motif: "solar" },
  { titleKey: "moleculeTitle",    url: "experiments/molecule.html",      cat: "Chemistry", method: "model", verified: true, motif: "molecule" },
  { titleKey: "crystalTitle",     url: "experiments/crystal.html",       cat: "Chemistry", method: "model", verified: true, motif: "crystal" },
  { titleKey: "titrationTitle",   url: "experiments/titration.html",     cat: "Chemistry", method: "measured", verified: true, motif: "titration" },
  { titleKey: "gasTitle",         url: "experiments/gas.html",           cat: "Chemistry", method: "measured", verified: true, motif: "gas" },
  { titleKey: "decayTitle",       url: "experiments/decay.html",         cat: "Chemistry", method: "measured", verified: true, motif: "decay" },
  { titleKey: "elTitle",          url: "experiments/electrolysis.html",  cat: "Chemistry", method: "measured", verified: true, motif: "electrolysis" },
  { titleKey: "rxTitle",          url: "experiments/redox.html",         cat: "Chemistry", method: "measured", verified: true, motif: "redox" },
  { titleKey: "kinTitle",         url: "experiments/kinetics.html",      cat: "Chemistry", method: "measured", verified: true, motif: "kinetics" },
  { titleKey: "atomTitle",        url: "experiments/atom.html",          cat: "Chemistry", method: "model", verified: true, motif: "atom" },
  { titleKey: "spectraTitle",     url: "experiments/spectra.html",       cat: "Chemistry", method: "measured", verified: true, motif: "spectra" },
  { titleKey: "lotkaTitle",       url: "experiments/lotka.html",         cat: "Biology", method: "measured", verified: true, motif: "lotka" },
  { titleKey: "epidemicTitle",  url: "experiments/epidemic.html",      cat: "Biology", method: "measured", verified: true, motif: "epidemic" },
  { titleKey: "expressionTitle", url: "experiments/expression.html",   cat: "Biology", method: "measured", verified: true, motif: "expression" },
  { titleKey: "dfTitle",          url: "experiments/diffusion.html",     cat: "Biology", method: "measured", verified: true, motif: "diffusion" },
  { titleKey: "ctTitle",          url: "experiments/chemotaxis.html",    cat: "Biology", method: "measured", verified: true, motif: "chemotaxis" },
  { titleKey: "clTitle",          url: "experiments/coalescent.html",    cat: "Biology", method: "measured", verified: true, motif: "coalescent" },
  { titleKey: "nsTitle",          url: "experiments/selection.html",     cat: "Biology", method: "measured", verified: true, motif: "selection" },
  { titleKey: "mmTitle",          url: "experiments/enzyme.html",        cat: "Biology", method: "measured", verified: true, motif: "enzyme" },
  { titleKey: "hhTitle",         url: "experiments/neuron.html",        cat: "Biology", method: "measured", verified: true, motif: "neuron" },
  { titleKey: "heartTitle",       url: "experiments/heart.html",         cat: "Biology", method: "measured", verified: true, motif: "heart" },
  { titleKey: "eqTitle",          url: "experiments/equilibrium.html",   cat: "Chemistry", method: "measured", verified: true, motif: "equilibrium" },
  { titleKey: "swTitle",          url: "experiments/string.html",        cat: "Physics", method: "measured", verified: true, motif: "standing" },
  { titleKey: "mdTitle",          url: "experiments/phases.html",        cat: "Chemistry", method: "measured", verified: true, motif: "phases" },
  { titleKey: "reactorTitle",    url: "experiments/reactor.html",       cat: "Physics", method: "measured", verified: true, motif: "reactor" },
]);
