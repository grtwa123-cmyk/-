/**
 * What a card shows that its markup cannot.
 *
 * The cards on the hubs and at the foot of every experiment are plain links
 * written into the page, so that they are there for a crawler and for a reader
 * with scripts off. This draws the experiment's figure on the plate the
 * stylesheet has already painted, and says how many of its questions this
 * reader has done, if any. Without it the plate is a flat colour and nothing is
 * missing.
 *
 * What it needs to know of an experiment is stamped on the card by
 * tools/build-links.mjs. It used to be looked up in the catalogue, and a page
 * that loads the catalogue is given every title on the site in its dictionary.
 */
import { drawPlate } from "./motifs.js";

const make = (tag, className) => Object.assign(document.createElement(tag), { className });

/** How many of its questions have been done, after the subject where the card names one. */
function mark(card) {
  const words = window.Tried.mark(card.getAttribute("href"), Number(card.dataset.tasks));
  let note = card.querySelector(".card-tried");
  if (!words) { if (note) note.remove(); return; }
  if (!note) {
    let meta = card.querySelector(".card-meta");
    if (!meta) card.append(meta = make("p", "card-meta"));
    meta.append(note = make("span", "card-tried"));
  }
  note.textContent = words;
}

/** Every card on the page as it now is, whether or not it has been here before. */
export function dress() {
  for (const card of document.querySelectorAll(".card[data-motif]")) {
    let plate = card.querySelector(".plate");
    if (!plate) {
      card.prepend(plate = make("canvas", "plate"));
      plate.setAttribute("aria-hidden", "true");
    }
    drawPlate(plate, card.dataset.motif);
    mark(card);
  }
}

dress();
// A resize is also what a page gets when it is zoomed, or its window is moved
// to a screen of another pixel ratio.
addEventListener("resize", dress);
for (const kind of ["tried", "langchange"]) document.addEventListener(kind, dress);
