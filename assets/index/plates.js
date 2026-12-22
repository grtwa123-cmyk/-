/**
 * The drawings on the hub pages.
 *
 * A hub's cards are plain links written into the page, so that the list is
 * there for a crawler and for a reader with scripts off. This finds each
 * card's experiment in the catalogue by its address and draws that
 * experiment's figure onto the plate the stylesheet has already painted. If
 * it never runs, the plate is a flat colour and nothing is missing.
 */
import { EXPERIMENTS } from "./experiments.js";
import { drawPlate } from "./motifs.js";

const byUrl = new Map(EXPERIMENTS.map((e) => [e.url, e]));

const plates = [];
for (const card of document.querySelectorAll(".card[href]")) {
  const exp = byUrl.get(card.getAttribute("href"));
  if (!exp) continue;
  const canvas = document.createElement("canvas");
  canvas.className = "plate";
  canvas.setAttribute("aria-hidden", "true");
  card.prepend(canvas);
  plates.push([canvas, exp.motif]);
}

const paint = () => { for (const [canvas, motif] of plates) drawPlate(canvas, motif); };
paint();
// The plate changes size at the phone breakpoint, and the pixel ratio changes
// when a window moves between displays or the page is zoomed.
addEventListener("resize", paint);
