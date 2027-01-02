# Science Lab

> A browser-based science sandbox — **45 hands-on physics, chemistry, and biology simulations** rendered with **vanilla HTML, CSS, Canvas, and WebGL**. Molecules, crystals, and DNA are real 3D models you can orbit; every simulation has procedural Web Audio sound tied to its own physics. No build step, no runtime dependencies. The UI ships in English, 한국어, and 中文.

<p>
  <a href="https://grtwa123-cmyk.github.io/-/">
    <img alt="Live demo" src="https://img.shields.io/badge/demo-live-2ea44f?style=flat-square" />
  </a>
  <img alt="Experiments" src="https://img.shields.io/badge/experiments-45-8957e5?style=flat-square" />
  <img alt="Dependencies" src="https://img.shields.io/badge/runtime%20deps-0-blue?style=flat-square" />
  <img alt="No build" src="https://img.shields.io/badge/build-none-lightgrey?style=flat-square" />
  <img alt="Languages" src="https://img.shields.io/badge/i18n-EN%20%C2%B7%20KO%20%C2%B7%20ZH-orange?style=flat-square" />
</p>

**Live demo:** https://grtwa123-cmyk.github.io/-/

Every experiment's controls live in its URL, so a setup is a link: move a
slider and the address bar follows, paste that address somewhere and the page
comes back running it. Only the settings you changed are in there, so a link
carries the point and nothing else.

And every experiment asks two or three questions, for a reader who does not yet
know which slider is the interesting one. Say what you expect, press *Measure*,
and the page is run at the settings the question is about. Its answer is
whatever those runs measured: the questions do not carry one. Which of them you
have done is remembered in your browser and nowhere else, and shown wherever the
experiments are listed.

At the foot of each experiment are two to four others it has to do with, and why:
electrolysis after the galvanic cell, because one is the other run backwards, and
the epidemic after the reactor, because both turn on how many each one makes.
**Find**, in the bar of every page, looks through what all of them say, in the
language you are reading, and keeps up with a Korean word while it is being typed.

The landing page offers two ways in, remembered between visits. **Wall** hangs every experiment as a card on the inside of a cylinder: drag, swipe or turn the wheel to go round it, press a card to open it, or tab through them. **Table** is one ordinary table of every experiment, filterable by subject: no WebGL, no CDN, no gesture, and it doubles as the fallback if the wall cannot start. Each experiment has one line drawing of what it does, in white on its subject's colour, and the wall, the table, the three subject pages and the social card all draw from the same set. Each row also says how its numbers are produced, with a mark that differs in **shape** (`●` measured, `∫` integrated, `≈` solved, `◆` real data) so that nobody has to tell colours apart.

---

## Table of contents

- [Experiments](#experiments)
- [Running locally](#running-locally)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Browser support](#browser-support)
- [Accessibility & i18n](#accessibility--i18n)
- [Contributing](#contributing)

---

## Experiments

Every experiment says on its own page how its numbers are produced, and the
same badge appears in the table view. The point of most of this site is that
the textbook result is *measured out of a running mechanism* rather than typed
in — which is invisible unless it is said. Saying it honestly also means saying
so where it is **not** true, and two more rows used to do that. **Closed form**
went in v1.29.0, when `diffraction` began to sum its aperture instead of
evaluating the pattern, and **Illustration** in v1.68.0, when `diode` and
`semiconductor` stopped being drawings of an idea.

| Badge | What it means | Count |
| --- | --- | --- |
| **Measured** | The mechanism runs and the textbook result is read back out of it. Nothing on the page types the answer in. | 36 |
| **Integrated** | The equations of motion are stepped forward in time. What you see is where they go. | 2 |
| **Real data** | A three-dimensional structure built from measured constants — geometry rather than simulation. | 5 |
| **Solved** | The governing equation is solved numerically, rather than pieced together from special cases. | 2 |

A separate **✓ Verified** mark means a dedicated suite holds that page's physics
against its closed form on every commit. `tests/method-badges.test.mjs` compares
it with what is actually in `tests/experiments/`, and fails if a page claims it
without one. The same suite
requires any page badged **Measured** to expose a `window.__*` hook, because a
page that cannot be interrogated cannot support the claim.

### Physics (21)

| Experiment | Description |
| --- | --- |
| [**Projectile Motion**](https://grtwa123-cmyk.github.io/-/experiments/projectile.html) | Newton's second law with quadratic air drag, ẍ = −b\|v\|vₓ and ÿ = −g − b\|v\|v_y, integrated with RK4. Range, apex and flight time are *measured* off the trajectory — the landing point is where y actually crosses zero, found by bisection on the final step. With the drag at zero those measurements reproduce v₀²sin2θ/g to one part in 10¹³, which is the integrator proving itself where the answer is known exactly. Turn it up and the arc goes lopsided: fired at 45° the ball lands at 61°. Nowhere in the file is the number 45 written down — *Find best angle* flies 91 launches and reports the peak, which is 45.00° in vacuum and 39.5° at b = 0.01. |
| [**Pendulums**](https://grtwa123-cmyk.github.io/-/experiments/pendulum.html) | Three of them. A wave pendulum whose row of slightly different periods drifts in and out of step; Foucault's pendulum, solved in the rotating frame so the plane precesses at Ω·sin φ — 23.93 h at the pole, 31.8 h in Paris, never at the equator; and Newton's cradle, where k balls in gives exactly k out because equal-mass elastic collisions leave no other option. |
| [**Wave Interference**](https://grtwa123-cmyk.github.io/-/experiments/wave.html) | Two point sources add, and that is the whole input. The intensity is averaged over a cycle, scanned down a screen, and the fringes are *located* as peaks in that scan — the ticks are drawn next to the profile they came out of, not where a formula says. So the spacing is a measurement, and it lands on the exact crossing of the hyperbola r₁ − r₂ = qλ to a part in 10⁶, which is what makes Δy = λL/d worth printing beside it. The textbook line is low by exactly √(1 − (λ/d)²) ⁄ √(1 + (d² − λ²)/4L²): obliquity times a near-screen term. Stand the scan ten times further back and the second one fades — 11.8% down to 0.4% at λ/d = 0.075 — while the first will not move, sticking at 6.1% at λ/d = 0.343 however far the screen goes. The envelope tells the two kinds of fringe apart: it tilts the bright ones by a few parts in a thousand and leaves the dark ones, pinned by phase rather than amplitude, ten to seventy times tighter. |
| [**Doppler Effect**](https://grtwa123-cmyk.github.io/-/experiments/doppler.html) | The shift is read off the picture rather than evaluated: where consecutive rings cross the line of travel is where the wavefronts are, and the gap between those crossings is the wavelength — **(c − v)/f** ahead and **(c + v)/f** behind, to a part in 10¹³ across ten settings, with every pair of rings agreeing with every other to 10⁻¹³. Past Mach 1 the rings become tangent to a cone and the measured half-angle is **arcsin(1/M)** to the same precision; the spread *across* rings is reported too, because "every ring gives the same angle" is what makes it a cone rather than a coincidence. The forward readouts are then withdrawn, because a source that has outrun its own waves has nothing ahead of it to have a wavelength — the closed form says so by going negative. This page was built and reverted three times. Two things finally made it work, and both are asserted: retiring every ring in flight when a control moves (they belong to the old setting) and when the source bounces (they belong to the other leg); and recording each ring at the instant it left rather than at the end of the integration step, which misplaced every centre by up to v·dt — invisible below Mach 1, and at Mach 2 the difference between rings tangent to one cone and a half-angle 1.7% out with 4% scatter. |
| [**Newton's Cannon**](https://grtwa123-cmyk.github.io/-/experiments/cannon.html) | One law is written down, a = −GM·r̂/r², and the two speeds the thought experiment is about are *extrapolated from five ordinary shots* rather than evaluated. Fire five cannonballs that all stay in orbit, measure how high each gets, and plot 1/r_apogee against 1/v₀²: the points fall on a straight line, residual 3×10⁻⁸. Where the line reaches zero the apogee is unreachable — escape speed, 8.2339. Where it reaches 1/r₀ the apogee is back at the muzzle — a circle, 5.8222. √(2GM/r₀) and √(GM/r₀) agree to 0.02 ppm, and √ is written nowhere in the derivation. Fired at the measured circular speed the radius then holds to four parts in 10⁸ for a whole orbit. The apsides are found by watching r turn around and fitting a parabola through the bracketing samples — worth doing for the *time*, not the radius, since r is flat at a turn but the period is twice that time. Velocity Verlet at a fixed step keeps the energy bounded at a few parts in 10⁸ and the angular momentum exact, so equal areas take equal times to fifteen digits. |
| [**Gravity & Orbits**](https://grtwa123-cmyk.github.io/-/experiments/orbit.html) | Kepler's three laws, fitted to planets you launch by hand. Each planet's semi-major axis comes from its own two turning points and its period from the gap between them; every orbit that closes drops a point on a log–log chart, and a least-squares line through them comes out at slope **1.4999999** with the points 3×10⁻⁷ from it in log. The intercept is worth as much as the slope: it is 2π/√GM, and it gives back the star's GM to about a part per million at every mass from 0.2× to 20× — twenty times the mass really does measure twenty times the GM. Kepler's first law is held in its sharp form, that the ellipse does not *turn*: the measured perihelion drift stays under 10⁻⁵ rad per orbit, and changing the exponent by a thousandth is what moves it first. The reachable orbits span a factor of 300 in period and no single step serves them — at a fixed 10 ms the tight fast corner gets 171 steps per orbit and precesses a hundredth of a radian per turn under an inverse-square force — so each planet carries its own fixed step, sized at launch from the periapsis its conserved E and L imply. |
| [**Impulse & Force (Egg Drop)**](https://grtwa123-cmyk.github.io/-/experiments/impact.html) | The old version of this page drew its answer: it set the collision time per material, took the impulse to be mv, and drew a half-sine of height πmv/2t. Now the cushion is a real contact — F = k·u·(1 + a·u̇), Hunt–Crossley so the force starts at zero instead of jumping and can never pull the egg back down — integrated with RK4. The force curve is produced, and the impulse is the trapezoidal area swept out under it as it happens. That area equals the momentum removed to **under a part per million** across three cushions and the whole slider, with the weight the cushion worked against for the duration counted on the other side. Switch the damping off and the integrator reproduces the two exact answers a spring under gravity has — contact time (2/ω₀)(π − arctan(v₀ω₀/g)) and peak mg + √((mg)² + kmv₀²) — to the same precision. The lesson is then measured rather than asserted: the same 50 cm drop onto the three floors removes 0.305, 0.314 and 0.345 N·s, but peaks at 121 N, 22.9 N and 7.2 N. And the old page's peak ≈ (π/2)·average turns out to hold only in the gentle limit: the measured ratio is 1.60 from 2 cm and 4.53 from 12 m. |
| [**Solar System & Black Holes**](https://grtwa123-cmyk.github.io/-/experiments/solar.html) | Eight planets at real size ratios; summon dynamic black holes that drain the Sun via an accretion stream. |
| [**Solar System Tour (3D)**](https://grtwa123-cmyk.github.io/-/experiments/solarsystem.html) | Cinematic 3D tour: procedural planet surfaces, atmospheric glow, Saturn / Uranus rings, asteroid belt, tap-to-inspect cards. |
| [**Black Hole Lensing (WebGL)**](https://grtwa123-cmyk.github.io/-/experiments/blackhole.html) | Real-time Schwarzschild ray tracer: GPU integrates photon geodesics per pixel, Doppler-boosted accretion disk. |
| [**Semiconductors & Battery**](https://grtwa123-cmyk.github.io/-/experiments/semiconductor.html) | Three pieces of germanium across one battery, pure, N and P, with every electron and hole in them followed one at a time: straight flight, a collision after a constant mean free path, a pair wherever heat breaks a bond, and a pair less wherever two meet. The masses, the mean free paths and the pair rate go in; everything else is counted. With nothing pushing them the carriers hold 3/2 kT each and wander at μkT/q, both to half a percent. np comes out at nᵢ² in the doped pieces as in the pure one, whose resistivity is germanium's 47 Ω·cm. Heat that one from 280 to 370 K and its current grows fifty times over; the slope gives a gap of **0.788 ± 0.002 eV**, where 0.785 went in. The three thousandths are real, because the battery warms the carriers and warms the cold ones more; at 1 V the current is a seventh short of Ohm's law for the same reason. N and P carry the same current the same way round, and a magnet then piles charge of opposite sign on their edges, as much as the integral over the Maxwellian says. |
| [**PN Junction Diode**](https://grtwa123-cmyk.github.io/-/experiments/diode.html) | Poisson's equation and the two continuity equations, solved together by Newton's method at 229 points along four micrometres of silicon. Put two neutral halves together with no wire and the step that grows between them stops at (kT/q) ln(NₐN_d/nᵢ²) **to the last digit**; since no measurement could then tell a solution from a formula, a check slices the solver out of the source and finds no logarithm in it. The depletion layer is the dopants that have lost their carriers, added up, and is the textbook's to half a percent. The current is Shockley's to 3% around half a volt and stops being so where a real diode's does: 2.4 times more at 0.2 V, where pairs meet inside the layer, and half as much at 0.7 V, where the crystal floods. Six tenths of a volt drives thirty million times more one way than the other. Turn up the light at 0 V and it is a solar cell. The dots are walkers in the solved field, and counted across the junction they carry the solver's current. |
| [**Refraction & TIR**](https://grtwa123-cmyk.github.io/-/experiments/refraction.html) | Snell's law is never applied. The incoming wavefront sweeps the interface, every point struck starts a Huygens wavelet spreading into the second medium at c/n₂, and the refracted wavefront is *found* — a search for the one straight line those wavelets are all tangent to. θ₂ is what the search returns, so n₁ sin θ₁ = n₂ sin θ₂ is a measurement, exact to 8 parts in 10¹⁶ over 2562 geometries. `arcsin((n₁/n₂)·sin θ₁)` appears nowhere in the file, and a check greps the source to keep it that way. Total internal reflection is that tangent line ceasing to exist: past critical the wavelets outrun the sweep, the search closes on nothing, and the leftover disagreement is exactly (n₁/n₂)sin θ₁ − 1. The critical angle is bisected on that failure. Fermat's least-time path, run independently, picks out the same geometry to one part in 10⁷. |
| [**Electromagnetic Generator**](https://grtwa123-cmyk.github.io/-/experiments/generator.html) | A water wheel spins a bar magnet inside a pickup coil, and no sine is written anywhere on the path from field to voltage — a check slices those functions out of the source and greps them to prove it. What goes in is a bore field pointing along the magnet and fading away from the axis; the flux through a turn is its surface integral over the coil face on a 32×64 polar grid, converging at the second order a midpoint rule should (the error quarters each time the cell halves). The EMF is that flux differenced in time with Faraday's minus sign. Out comes a sinusoid carrying no harmonic above 1 part in 10⁹, rms exactly peak/√2, lagging the flux by 90.000°, its sign never once agreeing with dΦ/dt. The peak is linear in N, B and ω to nine figures — but **A^0.57**, not A: the textbook Φ = N·B·A·cos θ assumes a field that is the same everywhere across the coil, and a wider loop instead reaches into weaker field. The page reports the exponent it measures. The peak on screen is not predicted either; it is the largest EMF the machine actually produced in its last complete turn. |
| [**Photoelectric Effect**](https://grtwa123-cmyk.github.io/-/experiments/photoelectric.html) | Nothing here is handed KEₘₐₓ. Each photon frees one electron, which pays the work function and gives up a random share of the rest on the way out, so the population fills [0, hf − φ] without that ceiling ever being written down — and the current is *counted*, not evaluated. That makes the stopping voltage a measurement: bisect on where the count first reads zero and it lands on hf − φ to five parts in a million. Which is the point, because it is Millikan's experiment. **Measure h** takes stopping voltages at nine wavelengths and fits the line: slope 4.1356×10⁻¹⁵ eV·s against a true 4.1357×10⁻¹⁵, and an intercept that returns the work function to three decimals — from counting electrons. |
| [**Double-Slit Interference & Diffraction**](https://grtwa123-cmyk.github.io/-/experiments/diffraction.html) | No formula does any of it. Every point of every open slit is a source in phase, and the amplitude toward a direction is the sum of all of them — a sum that separates, because the slits are alike, into one slit interfering with itself times the slits interfering with each other. Neither `sin α/α` nor `sin Nβ/sin β` is in the file and a check greps for both. The fringes are then *located* in that sum, so d·sinθ = mλ is a measurement — and the peak you can see is not quite on it: the envelope leans on each maximum and drags it toward the axis, putting the fourth order at m = 3.90 with two slits. The pull dies as 1/N², down to three parts in a thousand by ten, which is why a grating is a measuring instrument and a double slit is not. Orders go missing where the *measured* envelope is dark, which catches d/a = 3.03 as well as d/a = 3. The N−2 subsidiary maxima between neighbours are counted; N × the measured half-height width settles at 0.886 λL/d. And the far field is an assumption with a price tag: the same aperture summed with true path lengths disagrees by 0.003% at the defaults and by most of the picture at ten slits 400 µm apart, and the page prints the number. |
| [**Lenses & Image Formation**](https://grtwa123-cmyk.github.io/-/experiments/lens.html) | A fan of rays leaves the object and each is bent by the one rule a thin lens has, θ′ = θ − y/f. The image is wherever they cross — and that they cross at all *is* 1/v − 1/u = 1/f falling out of the algebra. Newton's x·x′ = f² agrees independently, and the readout reports how far any traced ray misses the image point by: 1e-14 cm. |
| [**Driven Oscillation & Resonance**](https://grtwa123-cmyk.github.io/-/experiments/resonance.html) | The mass is integrated from ẍ + 2ζω₀ẋ + ω₀²x = X₀ω₀²cos ωt with RK4, transient and all, and the amplitude and phase it settles into are then *measured back out* of the motion by Fourier component and compared with the closed form — agreeing to a few parts in 10⁴. Amplitude peaks at √(1−2ζ²), the phase lag is exactly 90° at f₀ for every damping, and past ζ = 1/√2 there is no peak at all. |
| [**Standing Waves & Harmonics**](https://grtwa123-cmyk.github.io/-/experiments/string.html) | 720 points obeying ∂²y/∂t² = c²∂²y/∂x², with nothing added but two fixed ends. No harmonic is written down: a Fourier transform of the shape finds the frequencies at exact whole-number multiples of c/2L, because those are the only wavelengths that fit. Where you pluck decides which harmonics exist at all — at the midpoint every even one vanishes to one part in 10¹⁶, at a third every third goes, and the surviving amplitudes follow sin(nπp)/n² to 0.01%. Four times the tension is exactly one octave, and additive synthesis from the measured spectrum lets you hear the pluck position change the timbre. |
| [**Ohm's Law — Series & Parallel**](https://grtwa123-cmyk.github.io/-/experiments/circuit.html) | Three resistors wired end to end or side by side, solved from the closed forms. Carriers move at the real current in each wire, so a parallel rail visibly slows as every branch taps its share; bodies warm with dissipated power, and both Kirchhoff residuals stay printed at zero. |
| [**Nuclear Reactor**](https://grtwa123-cmyk.github.io/-/experiments/reactor.html) | A 3000 MW pressurised-water core, from criticality to meltdown. Six delayed-neutron groups, feedback from the fuel and the coolant, thirteen decay-heat groups, the iodine–xenon chain, cladding that burns in steam, and a water inventory that boils away. The period is measured off the slope of ln n and held to the inhour equation, the heat after a scram to Way–Wigner, the xenon pit to its peak of 1.88× about 8.3 h after shutdown. Cut the power and nothing is told what to do next: the level falls, the cladding bursts and burns, and what is left of the core ends up in the lower head. |

### Chemistry (13)

| Experiment | Description |
| --- | --- |
| [**Molecule Viewer**](https://grtwa123-cmyk.github.io/-/experiments/molecule.html) | A real 3D ball-and-stick model of H₂O, CH₄, NH₃, C₆H₆, … — orbit it freely, with CPK colours, split-colour bonds, bond orders, and hybridization info. |
| [**Crystal Lattice**](https://grtwa123-cmyk.github.io/-/experiments/crystal.html) | SC, BCC, FCC, NaCl, CsCl, and diamond as true 3D unit cells you can turn in any direction, with the cell drawn as real edge geometry and optional 2×2×2 expansion. |
| [**Acid–Base Titration**](https://grtwa123-cmyk.github.io/-/experiments/titration.html) | The pH was already honest — one exact charge balance bisected at every point, no regime special-cased. What the panel *printed* was Cₐ·Vₐ/C_b labelled "the equivalence volume", which is the answer rather than a measurement of it. It is now **located** the way a chemist locates it, as the steepest point of the curve by golden section on |dpH/dV|, and lands on Cₐ·Vₐ/C_b to a fraction of a part per million across both acids and every setting — with a fine scan confirming nowhere on the curve is steeper. Two more results come off the same curve: the pH halfway there is **pKa** to 7×10⁻⁴ while the concentrations move fourfold, and the pH at it is 7.000 for the strong acid and 7 + ½pKa + ½log C for the weak one. Henderson–Hasselbalch holds across the plateau and is shown failing where it should — the error is 47× larger a tenth of the way in than nine tenths, because it neglects the acid's own dissociation. The one readout that could not have come from a formula is the steepness itself: 4 300 pH/mL for the strong acid against 82 for the weak, which is what decides whether an indicator can find the endpoint at all. |
| [**Ideal Gas & Kinetic Theory**](https://grtwa123-cmyk.github.io/-/experiments/gas.html) | Particles in a piston chamber: pressure measured from real wall impacts tracks PV = NkT; drag the piston and ride the isotherm. |
| [**Radioactive Decay**](https://grtwa123-cmyk.github.io/-/experiments/decay.html) | A grid of nuclei decays by pure per-nucleus chance and traces the exact exponential half-life curve N = N₀·2^(−t/T½); live activity and half-life markers. |
| [**Electrolysis of Water**](https://grtwa123-cmyk.github.io/-/experiments/electrolysis.html) | Nothing divides the charge by 2F or 4F. Q = ∫I dt becomes moles of electrons, and then the half-reactions spend them — two at the cathode buy one H₂, four at the anode buy one O₂ — with the molecules counted as they are made, one bubble at a time. So the bubbles *are* the gas, the cathode visibly fizzing twice as fast, and 2 : 1 is a measurement that comes out at 2.000 rather than an consequence of the arithmetic. The counted moles track Q/2F to within one bubble. Faraday's first law is checkable too: the same 120 C makes the same gas whether it took 30 s or 240 s. |
| [**Reaction Rates & Collision Theory**](https://grtwa123-cmyk.github.io/-/experiments/kinetics.html) | A+B→C only when the line-of-centres collision energy beats Ea; the measured per-collision success converges exactly to e^(−Ea/kT). |
| [**Chemical Equilibrium & Le Chatelier**](https://grtwa123-cmyk.github.io/-/experiments/equilibrium.html) | A + B ⇌ C by exact stochastic simulation, one reaction event at a time. K is never entered: it is measured from the counts once they settle and lands on k₊/k₋, because at equilibrium the two channels fire equally often — the derivation run forwards rather than asserted. The event counters show equilibrium is not the reaction stopping. Injecting A, moving the piston and heating all shift the position, and only temperature moves K itself; van 't Hoff comes out exact, slope −ΔH°/R and intercept ΔS°/R. The catalyst is the honest test: lower both barriers and equilibrium arrives over 50× sooner with K unchanged to twelve decimals. |
| [**Build an Atom**](https://grtwa123-cmyk.github.io/-/experiments/atom.html) | Drag protons, neutrons, and electrons onto an atom: proton count names the element (H–Ne), electrons set the charge, neutrons make isotopes, with a real stable/unstable nuclide readout. |
| [**Hydrogen Spectrum**](https://grtwa123-cmyk.github.io/-/experiments/spectra.html) | The levels are the model, Eₙ = −E₁/n², and everything else follows: a jump releases the difference, one photon carries it, λ = hc/ΔE. Written that way round the Rydberg formula is a *consequence*, which is what makes it worth measuring — **Measure R** fits 1/λ against (1/n₁² − 1/n₂²) over the lines this atom actually emitted and recovers R_H. Which lines exist at all is decided by the cascade: from n = 2 there is only one, from n = 5 there are ten, and the first hop is uniform over the rungs below. Fixing this turned up a real inconsistency — the ladder was drawn from R_∞ (13.605693 eV) while the wavelengths came from R_H, so the page drew one hydrogen and emitted from another, 0.055% apart. |
| [**Zebra Stripes from a Reaction**](https://grtwa123-cmyk.github.io/-/experiments/turing.html) | Small figures of a zebra, a leopard, a sika deer and a ball in a thin coat of gel: some thirteen thousand corners on the curved skin of each, with the reaction of chlorine dioxide, iodine and malonic acid on them as Lengyel and Epstein wrote it down, its rate constants as measured, and equal diffusion for the two substances that change. Nothing knows of a pattern. Starch holds on to one of the two, and stripes come out, and close into rings round the tail. A faint ripple on the ball grows as the larger root of the two rate equations with l(l + 1)/R² for k², to 4%, and on a flat strip of the same gel to 1%. A front of stripes moves at the marginal-stability speed less 3/2κt, to 1%. Iodide averages a/5k₂ in any pattern, which is exact, and over one blink of a gel without starch, which has no pattern and turns dark and pale instead. Less iodine makes a leopard of it and more a spotted deer, and where the leopard's tail is less far round than from one spot to the next, its spots turn into rings. A body that grows to twice its size keeps its spacing and gets more stripes. The figures are modelled in code; drag beside one to turn it, and rub it to stir its gel. |
| [**States of Matter**](https://grtwa123-cmyk.github.io/-/experiments/phases.html) | One Lennard-Jones potential and Newton's second law, integrated with velocity Verlet. Nowhere does the code know what a solid is: cool it and the particles hold a triangular lattice with ψ₆ ≈ 0.9 and no diffusion, warm it past T\* ≈ 0.4 and ψ₆ collapses while D jumps by more than 50×. g(r) shows sharp shells, then one broad peak, then nothing. Speeds start as a single spike — every particle at the same speed — and collisions alone carry them onto Maxwell–Boltzmann. Thin the gas and cool it and it pulls itself into a droplet with a surface nobody drew. Thermostat off, the total energy holds to a tenth of a percent. |
| [**Galvanic Cell**](https://grtwa123-cmyk.github.io/-/experiments/redox.html) | Two metals in solutions of their own ions, a wire and a salt bridge. Each electrode is given Butler–Volmer kinetics, and the voltmeter reads whatever potential makes the two directions of its reaction run at the same speed. That turns out to be Nernst's: the Daniell cell reads 1.10 V, and a decade of concentration moves a two-electron half-cell by 30 mV and a one-electron one by 59. Driven hard, the same expression gives Tafel's slope, which is twice as steep. |

### Biology (11)

| Experiment | Description |
| --- | --- |
| [**DNA Double Helix**](https://grtwa123-cmyk.github.io/-/experiments/dna.html) | Type a 5'→3' sequence and a true 3D B-form duplex builds itself — real 3.4 Å rise, 20 Å diameter, 10.5 bp/turn, and a 120° strand offset that opens genuine major and minor grooves. GC content, melting temperature, and an mRNA transcript update live. |
| [**Predator & Prey**](https://grtwa123-cmyk.github.io/-/experiments/lotka.html) | The Lotka–Volterra equations integrated with RK4, and then *measured* — the page used to print γ/δ as "the equilibrium" and 2π/√(αγ) as "the period", and neither survived being checked. The equilibrium is not where the populations sit, because they never sit anywhere; it is what they **average to**. Volterra's theorem says the time average of the prey over one whole cycle is exactly γ/δ and of the predators α/β, and accumulating ∫x dt between two prey peaks reproduces that to a part in 10⁴ on cycles from a whisper around the fixed point out to five times its size, across parameter sets spanning 1 to 40 in x*. The period is not the linearised one either: measured against 2π/√(αγ) the gap is 0.01% for a tiny swing and 28% for a large one, and it closes **quadratically** — halve the amplitude and the gap quarters, which is checked as a scaling law rather than at a point. "A quarter-cycle behind" goes the same way: 0.2498 of a cycle at the smallest swing, 0.10 at the largest. V = δx − γ ln x + βy − α ln y is conserved, so its drift is a readout of integration error and nothing else — a part in 10⁸ at the step the page runs. |
| [**Natural Selection & Genetic Drift**](https://grtwa123-cmyk.github.io/-/experiments/selection.html) | One locus, two alleles, three tunable fitnesses. A finite Wright–Fisher population runs against the infinite-population recursion, so selection shows as the trend and drift as the wobble. Recessive lethals decay as qₜ = q₀/(1 + tq₀), heterozygote advantage holds a balanced polymorphism at p*, and mean fitness never falls. |
| [**Nerve Impulse — Hodgkin–Huxley**](https://grtwa123-cmyk.github.io/-/experiments/neuron.html) | Four coupled ODEs integrated exactly as Hodgkin and Huxley wrote them in 1952. No line of code compares the voltage against a threshold, yet one is there and it is sharp: bisecting the model itself brackets it to three decimals, and 1% under it the membrane merely sags while 1% over it fires a full spike — a 90 mV difference from a 2% change in stimulus. Above threshold the peak varies by under 4 mV across a 6.7× range of current. The refractory period (~10 ms) is h needing time to reopen; firing under sustained current switches on abruptly at ~50 Hz rather than easing up from zero, and stops again past ~80 µA/cm² as depolarisation block sets in. |
| [**Waves in the Heart**](https://grtwa123-cmyk.github.io/-/experiments/heart.html) | A sheet of heart muscle, 160 × 120 cells with two currents each (Mitchell and Schaeffer's, as amended by Corrado and Niederer), joined to their neighbours, and nothing put in about waves. With the gate held still a front goes at the exact speed, √(D/2τ_in)(1 − 2a), to 1%, and a ring of radius r is slower by D/r. Two waves that meet put each other out. Behind a wave there is a moment, 2r/c long, when an extra beat can leave one way only; its loose ends curl up and go round by themselves, 300 times a minute against the pacemaker's 75. Where waves are long, as in healthy muscle, that never lasts. Where cells switch off sooner it does, and round a scar it does at once, one lap taking what the closed form says to 7%. Let the cells recover fast and the spiral breaks into many. One shock ends it. |
| [**Enzyme Kinetics — Michaelis–Menten**](https://grtwa123-cmyk.github.io/-/experiments/enzyme.html) | No line of code evaluates the rate law. Every enzyme molecule is its own continuous-time Markov chain over free / ES / EI / ESI, jumping with the mechanism's own constants and exponential waiting times; the products are counted and divided by the elapsed time. The hyperbola that the counts land on is v = Vₘₐₓ[S]/(Kₘ+[S]) to better than 1%, and each of the three inhibitors moves exactly the constant it should — competitive shares the Lineweaver–Burk y-intercept, non-competitive the x-intercept, uncompetitive the slope. |
| [**Diffusion Across a Membrane**](https://grtwa123-cmyk.github.io/-/experiments/diffusion.html) | A box with a few holes in the wall across it, and a few hundred walkers taking fixed steps in random directions. Fick's first law is counted at the holes: the net flow is proportional to the difference in number, while the traffic itself is heavy both ways. ⟨r²⟩ grows as 4Dt with the D the step size implies, the gap closes exponentially, and a hole eight times as wide passes only about three times the flow. |
| [**Epidemic**](https://grtwa123-cmyk.github.io/-/experiments/epidemic.html) | Individuals meet at random, sometimes pass it on, and recover. R₀ is counted afterwards, from the transmissions and the time spent infectious, and two results the simulation has never heard of follow from it: the share ever infected solves r = 1 − e^(−R₀r), and the peak is 1 − (1 + ln R₀)/R₀. Below R₀ = 1 nothing takes off. |
| [**Gene Expression Noise**](https://grtwa123-cmyk.github.io/-/experiments/expression.html) | Identical cells with one gene each, which switches on and off, transcribes while it is on, and whose messages decay one at a time. With the gene always on, the variance of the counts equals their mean: a Poisson nobody wrote down. Let it switch and the spread widens by exactly the factor that says how large the bursts were. |
| [**Chemotaxis**](https://grtwa123-cmyk.github.io/-/experiments/chemotaxis.html) | Bacteria that cannot steer. Each swims straight, tumbles at random, and waits a little longer when the concentration has risen since a moment ago. The tumble rate comes out as a straight line in cos θ though nothing computes an angle, ⟨r²⟩ runs from ballistic to diffusive along one curve, and the crowd settles into an exponential pile whose length does not depend on how fast the cells swim. |
| [**The Coalescent**](https://grtwa123-cmyk.github.io/-/experiments/coalescent.html) | A population of fixed size in which everybody picks a parent at random, and a handful of lines followed back until they meet. The depth of the tree, its total length and the time spent at each number of lineages are measured off the pedigree and averaged over many trees, against 2N(1 − 1/n) and 2N/(k(k − 1)). A small population departs from those limits, by what the exact chain says it should. |

---

## Running locally

The site is fully static — open `index.html` in any modern browser:

```bash
git clone https://github.com/grtwa123-cmyk/-.git science-lab
cd science-lab
open index.html         # macOS
# xdg-open index.html   # Linux
# start index.html      # Windows
```

For consistent `fetch` / module / DPR behaviour, prefer a local server:

```bash
npm run serve            # python3 -m http.server 8000
# then visit http://localhost:8000
```

Any static-file server works (`npx http-server`, `caddy file-server`, `python3 -m http.server`, etc.). There is nothing to install — `package.json` declares no dependencies.

### Checks

Both run on Node's standard library alone, so there is still nothing to install:

```bash
npm run lint             # syntax + .editorconfig, every tracked file
npm test                 # every suite
npm test -- enzyme lens  # just the suites whose path matches
```

`npm run lint` parses every JavaScript file and checks the whole tree against
`.editorconfig`. ES modules are copied to a `.mjs` temporary first, because
`node --check` reports success without fully parsing a `.js` file that contains
`export`.

`npm test` runs every suite in its own process, each serving the repo on an
ephemeral port for as long as it needs — nothing to start first, and no fixed
port to collide with `npm run serve`.

| Suite | What it holds to |
| --- | --- |
| `lint` | Every tracked `.js` file parses, and so does every inline `<script>`. Blocks are picked by type, so the black hole's GLSL shader and import map are left alone. Plus `.editorconfig` conformance, and four patterns that have each shipped as a defect: a theme colour on a canvas that stays dark, an HTML entity in a dictionary, a focus ring removed from everything, and a time step that can be negative. |
| `smoke` | Catalogue entries resolve to real files and defined title keys, `en`/`ko`/`zh` key sets are identical, every experiment is linked from its hub, from the landing page and from the tables above, the links between experiments are the ones `tools/build-links.mjs` writes and lead from any of them to every other, the landing page still lists them all with JavaScript off, and the landing page, hubs and one experiment per category load with no console error. |
| `offline` | The worker installs and takes control, a visited experiment still loads with its stylesheet and simulation once the server is stopped, a page never visited gets the offline notice, an older version's cache is deleted on activate, and nothing cross-origin is stored. Also the half that would fail silently: a file the worker has cached is still fetched fresh while online. The outage is a real one — the suite runs its own server and closes it, because `setOffline` does not reach a service worker's own `fetch()` and every check passed without a worker at all until it did. |
| `i18n` | Each locale fetches exactly one dictionary, switching loads on demand without refetching, subdirectory pages resolve the path, and no element ever shows a raw key. Also that the per-page chunks on disk, and the English in the markup, are what `tools/split-i18n.py` writes, that no page needs the full-dictionary fallback, that the fallback works when a key is cut out of a served chunk, and that a hint broken over lines on a canvas loses nothing. |
| `reduced-motion` | Ten simulations hold still under `prefers-reduced-motion`, stay painted and responsive, and resume on Play — and are untouched without the preference. |
| `view-switcher` | Wall and table, persistence, category filters, and that table mode requests no CDN and creates no WebGL context. What opens a card on the wall and what does not: a click does, a right click and a drag do not, and a click with Ctrl held opens a tab. That moving through the list of links turns the wall to the card that has the focus. And the ways down when something is missing: a CDN that refuses, one that hangs, and the page's own script never arriving. |
| `tests/experiments/*` | The physics, a suite to a page. Each simulation is checked against its closed form — Ohm's law and Kirchhoff residuals, the N-slit intensity and its missing orders, Michaelis–Menten from counted turnovers, equilibrium constants from counted reaction events against k₊/k₋ and van 't Hoff, the thin-lens equation from traced rays, Hodgkin–Huxley threshold and refractory period, Foucault precession at Ω·sin φ, a projectile's measured range against v₀²sin2θ/g and the optimal launch angle found by sweep, Planck's constant fitted from counted stopping voltages, the Rydberg constant fitted from emitted lines, Faraday's 2 : 1 counted out of the bubbles, Snell's law read off a Huygens wavelet envelope and cross-checked against Fermat's least-time path, an AC waveform and its quarter-turn phase produced by differentiating an integrated flux, Lennard-Jones melting, condensation and Maxwell–Boltzmann relaxation, the resonant amplitude and phase measured back out of the motion, Wright–Fisher against the infinite-population recursion, counted survivors held to N₀·2^(−t/T½) against the binomial spread of the count itself, the gas laws read off an impulse tally rather than evaluated, the Boltzmann factor counted out of hard-disc collisions and compared at the temperature the gas actually reaches rather than the one on the dial, harmonics found by transforming a plucked string rather than written down, located interference fringes held to the hyperbola they sit on rather than to the small-angle form of it, a diffraction pattern summed over the aperture and then searched, with the grating equation read off the peaks the search returned, Kepler's 3/2 and the star's GM both fitted to hand-launched planets rather than printed beside them, the impulse of a collision taken as the area swept under a produced force curve and held against the momentum it removed, a predator-prey cycle whose measured time averages land on the fixed point neither population ever sits at, and the circular and escape speeds extrapolated from five measured apogees rather than evaluated — the fit is recomputed inside the suite from the page's own measured points, so a hard-coded constant does not survive it. Where a check is statistical the bound is derived from the run's own counts, not picked. Where an approximation is on screen it is held to its own error term, not waved through: `wave` fails if λL/d is out by anything other than √(1 − (λ/d)²) ⁄ √(1 + (d² − λ²)/4L²), and `diffraction` fails if the aperture sum has not converged — each doubling of the sample count has to quarter the change, because a sum that has not converged is a formula with extra steps. |
| `theme` | Light and dark. That the preference is stamped before the first paint (a deferred script would mean a flash on every navigation), that auto follows the OS while an explicit choice ignores it, that the choice survives a reload and a change of directory, and that **every piece of text on every page clears WCAG AA against what it sits on**, in both themes, with the experiment started first: the colours that went wrong were ones a running page puts on. |
| `layout` | Whether each page fits. A hook under `fillText` records the box every canvas label really covered, and the suite asks whether it is inside its canvas, at least 11 px, and clear of the other labels: on a phone and on a desktop, in three languages, at both ends of every slider, and after the page has been wound a minute forward. Also that no canvas is stretched, no page is wider than the screen, no button breaks its label, and every canvas says in the reader's language what it shows. |
| `sweep` | One cheap question per promise, asked of every page: a control in the address is restored, Reset returns to the state the page opened in and empties what it had counted, sliders are tall enough to hit, every keyboard stop draws a ring, reduced motion and Pause both stop the picture, and no canvas is upscaled on a 2× display. |
| `fonts` | The self-hosted Pretendard subset. Every Korean syllable, Latin character and symbol the three dictionaries can put on screen must be in the shipped font, or the check names the ones that fell out and points at `tools/build-font.py`. It also holds the site to `assets/fonts/coverage.json` — the characters Pretendard genuinely lacks and that therefore fall back — in both directions, so neither the font nor the note about it can drift. It also takes the non-ASCII glyphs off the *rendered* chrome rather than out of the dictionaries — the theme toggle picks its icon in JavaScript, so no dictionary ever sees it — and confirms the font costs no third-party request. |
| `touch` | That a finger drawn up the picture scrolls the page on a phone, and that what can be held in a picture still can be. |
| `audio`, `quality`, `csv-export` | That no page opens an `AudioContext` before a gesture and that a hidden one falls silent; that the finer time step changes the sampling and no answer; and that an exported file says what the page does, value for value and at full precision. |
| `method-badges` | The badge each page shows about itself. The method on the page must match the catalogue, **Verified** must match what is actually in `tests/experiments/`, and anything badged **Measured** must expose a hook a measurement can be read from — so the claim can never outrun the evidence. |
| `try-*` | The questions every page asks. `try-physics`, `try-scenes`, `try-chemistry` and `try-biology` work through all of them as a reader does, click by click, and hold what each page concluded to the textbook's answer, which is written in the suites and nowhere on the site. Then they hand the page readings it did not take and want a different conclusion, because one that was typed in would have passed too. `try` is about the box itself: that a run moves the page's own dials and is dropped when a reader moves one, that it works from a keyboard, folds on a phone, and never opens under a hand that is holding a slider. |
| `onward` | From one experiment to the next, and what has been done so far: each link with its drawing on its own subject's colour, a question done remembered and said the same way on a card, in the table and on the wall, the last question leading on to the links, the record cleared and had back, and all of it with storage shut off or holding nonsense. |
| `find` | The search. Every title finds its experiment first in three languages, and so within the first three does every other name a thing is known by. Each Korean title is typed key by key through a model of a Korean keyboard, and its experiment has to be in the list at every key. Then the box: the keyboard, what is fetched and when, a word still being composed, and what a reader is told when the files do not come. |
| `url-state` | That a link carries a setup. A moved slider appears in the query string and a default one does not, a shared URL brings the *model* back and not merely the slider positions, Reset empties it, and eight slider moves add nothing to the back button. Every button of every row of presets, materials and apparatus is pressed, and the link it leaves in the address opens the page as it was. And that the query string is treated as the untrusted input it is: out of range, off the step grid, not a number, longer than any real value, an id that is not a control — nine malformed values, all refused, none of them reaching the page. |
| `bespoke3d` | The two pages that draw with Three.js, the Solar System tour and the black-hole renderer, each checked both with three.js delivered and with the CDN blocked — because a reader behind a corporate proxy gets the second one. |

The browser suites need `CHROMIUM_PATH`. In
[Claude Code on the web](https://code.claude.com/docs/en/claude-code-on-the-web),
`.claude/hooks/session-start.sh` exports it automatically; CI resolves it from
Playwright. `smoke` alone will skip its browser section and still run the rest
(`npm run test:smoke`).

---

## Project structure

```
.
├── index.html                  Landing page: the wall and the table
├── physics.html                Physics hub (grid view)
├── chemistry.html              Chemistry hub (grid view)
├── biology.html                Biology hub (grid view)
├── 404.html                    Graceful not-found fallback
├── offline.html                Shown for a page never visited, with no network
├── sw.js                       Service worker — network first, cache as fallback
├── styles.css                  The stylesheet: tokens, bar, controls, both themes
├── i18n.js                     Loader + data-i18n binding; fetches one page's chunk
├── i18n/
│   ├── en.js ko.js zh.js       Full dictionaries — the source, and the fallback
│   └── pages/<lang>/<page>.js  Per-page chunks, generated
├── tools/
│   ├── build-font.py           Regenerates the Pretendard subsets (manual, rare)
│   ├── build-links.mjs         Which experiments lead to which; writes the links
│   ├── build-seo.mjs           Sitemap, social card and every count of experiments
│   └── split-i18n.py           Recuts the per-page dictionary chunks
├── assets/
│   ├── fonts/                  Self-hosted Pretendard subset + OFL licence
│   ├── theme.js                Light / dark, stamped before first paint
│   ├── gl3d.js                 WebGL ball-and-stick 3D viewer (orbit + lighting)
│   ├── figurine.js             Small bodies modelled in code: nets of their skin, and WebGL to draw them
│   ├── animals.js              The zebra, the leopard, the deer and the ball it is used for
│   ├── sfx.js                  Procedural Web Audio SFX engine + mute toggle
│   ├── reset-defaults.js       One meaning for Reset, snapshotted per page
│   ├── url-state.js            The query string mirrors the controls
│   ├── try.js                  Something to try: asks, runs the page, reads it
│   ├── tried.js                Which of those have been done, kept in the browser
│   ├── find.js                 The search in the bar, and the box it opens
│   └── index/                  Landing-page modules, and what other pages share
│       ├── index.css           What only the landing page has
│       ├── main.js             Scene, camera, input, scroll, transitions
│       ├── card-texture.js     One card: subject, title, drawing
│       ├── boot.js            Picks wall vs table, loads the CDN only for the wall
│       ├── table-view.js      Plain table of the catalogue (no dependencies)
│       ├── motifs.js           The drawings, one per experiment
│       ├── cards.js            Puts them on the cards of every other page
│       ├── search.js           Looks for an experiment by a reader's words
│       └── experiments.js      Frozen catalogue of experiments
└── experiments/                <name>.html and <name>.js for each experiment;
    │                           blackhole.html carries its own script and shader
    └── try/<name>.js           The questions that page asks
```

---

## Architecture

- **No build step.** Every page is `<script>`-includes only. Three.js loads as an ES module from the jsDelivr CDN; GSAP loads as a classic deferred script.
- **Modules where they pay off.** The landing page is split into `boot.js` (picks the view), `main.js` (scene / input / loop), `card-texture.js` (one card, drawn on a canvas), `motifs.js` (one line drawing per experiment), `table-view.js` (the plain view), and `experiments.js` (the catalogue). `table-view.js` imports only the catalogue and the drawings, so choosing Table means Three.js and gsap are never requested at all. Each experiment ships its own `.js` because the simulations don't share more than a canvas and a slider.
- **One stylesheet, one set of tokens.** Surfaces are flat, edges are hairlines, and the only colour outside a simulation is the subject's own: blue for physics, ochre for chemistry, green for biology. `:root` defines the colours and `body[data-theme="chemistry"]` swaps three of them, in light and in dark.
- **i18n** is one loader file. `data-i18n="key"` on any element + `i18n.applyLang('ko')` walks the DOM, replaces text content, updates `<html lang>`, and emits a `langchange` event the landing page listens for to re-render its canvas cards. A page uses less than a tenth of the dictionary, so it fetches only its own chunk — a few KB. The chunks are cut from source by `tools/split-i18n.py`, which also writes the dictionary's English back into the markup so that a page read before its script has run says the same thing, and a key that misses one pulls the whole dictionary in behind it and repaints, so getting a chunk wrong costs a request rather than showing a raw key.
- **Numerical integration.** RK4, leapfrog, and sub-stepped Euler depending on the experiment. Mass and momentum are conserved where the physics calls for it.
- **Real 3D where the science is 3D.** `assets/gl3d.js` is a small ball-and-stick viewer written straight on WebGL — perspective camera, depth buffer, Blinn–Phong shading, and orbit on both axes — with no runtime dependency, so the molecule, crystal, and DNA models keep working offline. Scenes are just lists of spheres and cylinders; a 2D overlay canvas carries the labels, positioned by projecting world points back to CSS pixels. `assets/figurine.js` does the same for a body with a skin: a few limbs of round cones run into each other like clay, a closed net of even triangles is laid over them, and what is computed on that net is painted on it, with the edge between two colours settled for every pixel. The loop redraws only when something actually changed, so a model sitting still costs no frames at all.
- **Light and dark.** A three-state toggle — auto, light, dark — with auto following the operating system, so a reader who has already told their machine which they want is not asked twice. `assets/theme.js` is loaded *blocking* from `<head>` and stamps the resolved theme on `<html>` before the first paint, because the alternative is a flash of the wrong theme on every navigation; the stylesheets then have exactly two cases to style and never an "auto" to reason about. Every colour is a token with a light and a dark value. The simulation canvases stay dark in both — their colours are data, chosen against a dark field — and all sit on one ground, `#121716`. The landing wall is WebGL and cannot be styled, so the page colour is handed to the renderer.
- **One font, pinned.** The site self-hosts a 458 KB subset of [Pretendard](https://github.com/orioncactus/pretendard) (SIL OFL 1.1) rather than naming a stack of system faces. That is not decoration: the landing wall draws each card title into a canvas and wraps it by *measuring* it, so when `-apple-system` / `Segoe UI` / `Apple SD Gothic Neo` resolved to a different Korean face on every platform, the same card could break onto a different number of lines depending on who was looking. `tools/build-font.py` cuts the upstream variable font down to KS X 1001 — the 2 350-syllable national standard, which already contains every syllable the three dictionaries use — plus the Latin and the Greek and mathematical symbols the copy actually contains, found by scanning the source rather than by keeping a list. Pretendard carries no CJK ideographs, so Chinese still falls through to the system stack; `assets/fonts/coverage.json` records exactly which characters do, and the `fonts` suite fails if that ever stops being true.
- **Procedural sound.** `assets/sfx.js` is a tiny Web Audio engine — every effect is synthesised from oscillators and noise buffers (no audio files, nothing to download), tied to each experiment's real events: a Geiger crackle per radioactive decay, the generator's hum rising with the wheel speed, a Doppler-shifted tone, electrolysis fizz, titration drips, and more. Audio unlocks on the first gesture, and a button in the bar at the top (remembered in `localStorage`) mutes the whole site.
- **WebGL black hole.** Vector Binet equation `a = −3Mh²x/r⁵` integrated with leapfrog (adaptive steps) for the exact photon-sphere shadow; Novikov–Thorne emissivity for the disk; bolometric beaming `I ∝ g⁴`.

---

## Browser support

| Browser | Minimum | Notes |
| --- | --- | --- |
| Chrome / Edge | 111+ | Reference target. |
| Firefox | 113+ | All experiments render. |
| Safari | 16.4+ | `ctx.roundRect` and `color-mix()` set the floor. |

The site requires WebGL 1.0 for the landing page and the WebGL experiments. Touch is fully supported (Pointer Events, `touch-action: none` where appropriate, pinch zoom on the index).

---

## Accessibility & i18n

- **Keyboard reachable everywhere.** Every interactive element is a real `<a>`, `<button>`, or `<input>`. The landing wall is a canvas, so its page carries a list with anchor links to all 45 experiments right after the header: a screen reader and a crawler read it, tabbing through it turns the wall to each card, and with JavaScript off it is the page. The 3D models take focus and are fully operable from the keyboard: **arrow keys** orbit (hold <kbd>Shift</kbd> for bigger steps), <kbd>+</kbd> / <kbd>−</kbd> zoom, and <kbd>0</kbd> restores the starting view.
- **`prefers-reduced-motion`** is honoured across the whole site: the landing wall appears in place and opens a card without the zoom, CSS animations are short-circuited via a media query in `styles.css`, and the 3D viewers start held still — a JS animation loop can't be reached by the media query, so `gl3d.js` checks the preference itself and the on-screen control reflects it, leaving the reader free to start the rotation.
- **Focus rings** use `:focus-visible` so mouse users don't see them on click but keyboard users always do.
- **Three languages.** Switching language re-walks the DOM and repaints the canvas cards on the index. The chosen language is persisted to `localStorage`.

---

## Contributing

Issues and PRs are welcome. The codebase is small enough to read end-to-end — start at `index.html` for the landing wall or `experiments/<name>.html` + `<name>.js` for an individual simulation.

A few conventions:

- **No build tooling.** Anything that requires `npm run build` is out of scope.
- **No runtime dependencies** for the existing experiments. Three.js / GSAP are loaded from CDNs and only on pages that need them.
- **Theming through tokens.** New experiments should use the existing CSS custom properties (`--accent`, `--panel`, `--muted`, etc.).
- **i18n every user-visible string.** Add the key to all three of `i18n/en.js`, `i18n/ko.js`, `i18n/zh.js`, reference it with `data-i18n` on the element, and rerun `python3 tools/split-i18n.py` so it reaches the page's chunk. A key your code assembles at runtime rather than writing out needs a line in that script's `DYNAMIC_PREFIXES`.
