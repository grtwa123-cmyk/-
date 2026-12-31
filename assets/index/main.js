/**
 * The wall: every experiment as a card on the inside of a cylinder.
 *
 * Drag, wheel or swipe turns it, endlessly in both directions. A press that
 * stays put opens the card under it; anything that travels further than
 * TAP_MOVE_THRESHOLD was a drag and opens nothing, so a flick never navigates
 * by accident. Tabbing through the page's hidden list of links turns the wall
 * to each one, which is what makes it usable without a pointer.
 *
 * Public globals expected on window:
 *   - gsap   (loaded as a classic script by boot.js)
 *   - i18n   (loaded as a classic script, see index.html)
 */

import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { EXPERIMENTS } from "./experiments.js";
import { makeCard, titleFontReady } from "./card-texture.js";

const gsap = window.gsap;
const i18n = window.i18n;

// ── Tuning ─────────────────────────────────────────────────────────────────
const Rc = 13;               // Cylinder radius (how much the wall curves)
const ROWS = 2;              // Two rows, recycled horizontally.
                             // Columns are derived from the catalogue rather
                             // than hard-coded: a hard-coded count silently
                             // drops every card past COLS × ROWS, so adding an
                             // experiment used to mean remembering to widen the
                             // wall by hand. Deriving it makes that impossible.
const COLS = Math.ceil(EXPERIMENTS.length / ROWS);
const SPARE = COLS * ROWS - EXPERIMENTS.length;   // 0 or 1 for an odd catalogue
const CARD_W = 3.0;          // Card width in world units
const CARD_H = 3.62;         // Card height in world units (matches canvas ratio)
const D_ANG = 3.42 / Rc;     // Angular gap between columns (radians)
const ROW_Y = [1.93, -1.93]; // Vertical positions of the two rows
const WALL_H = 8.2;          // Both rows and a margin: what the camera must see
const WALL_W = 4.5;          // One card and enough of each neighbour to show
                             // that there is one, for a screen this narrow
const FOV = 56;

const DRAG_X = 0.0042;       // Horizontal drag → scroll sensitivity
const DRAG_Y = 0.0055;       // Vertical drag → row shift sensitivity
const EASE = 0.11;
const FRICTION = 0.93;

// Tap = short, mostly-stationary pointer press. Anything more becomes scroll.
const TAP_MOVE_THRESHOLD = 10;   // px of accumulated motion before the tap is downgraded
const TAP_TIME_THRESHOLD = 600;  // ms — longer than this it stops being a tap

const hasFineHover = matchMedia("(hover: hover) and (pointer: fine)").matches;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ── Helpers ────────────────────────────────────────────────────────────────
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mod   = (a, n)    => ((a % n) + n) % n;
// A card says nothing until the dictionary has loaded, and is drawn again then.
const tr = (key) => (i18n && i18n.t(key)) || "";

// ── DOM refs ──────────────────────────────────────────────────────────────
const host = document.getElementById("scene");
const hint = document.getElementById("hint");
const links = document.getElementById("wallLinks");
const loader = document.getElementById("loader");
const navFade = document.getElementById("navFade");

/*
 * The frame loop draws while something is moving and stops when it is not.
 * A still wall used to be rendered sixty times a second for as long as the
 * tab was open. Everything that can change the picture calls stir().
 */
let awakeUntil = 0;
const stir = (ms = 900) => { awakeUntil = Math.max(awakeUntil, performance.now() + ms); };

// ── Renderer / scene / camera ─────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
host.appendChild(renderer.domElement);
const el = renderer.domElement;
el.setAttribute("aria-hidden", "true");

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
let zoom = 1;

/** WebGL cannot be styled, so the page's own colours are handed to it. */
function applySceneTheme() {
  const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  renderer.setClearColor(new THREE.Color(token("--bg") || "#141817"), 1);
  ring.material.color.set(token("--accent") || "#8bb8dc");
  stir();
}

/**
 * The scene fills the space between the two bars, not the window: the cards
 * used to run under the header, the hint and both sets of buttons.
 *
 * The camera stands as close as it can while both rows and a useful width
 * still fit. A phone used to get the wall from almost twice as far away and
 * titles nine pixels tall. Pinch zoom is a persistent multiplier on top, so
 * turning the phone never discards the reader's own.
 */
const tan = Math.tan((FOV / 2) * Math.PI / 180);
let W = 1, H = 1;
function fit() {
  W = host.clientWidth || innerWidth;
  H = host.clientHeight || innerHeight;
  renderer.setSize(W, H);
  camera.aspect = W / H;
  camera.fov = clamp(FOV / zoom, 30, 80);
  const dist = Math.max(WALL_H / 2 / tan, WALL_W / 2 / (tan * camera.aspect));
  camera.position.set(0, 0, -Rc + dist);
  camera.lookAt(0, 0, -Rc);
  camera.updateProjectionMatrix();
  stir();
}

/** How far the rows may be shifted: only what is out of view can be looked for. */
function yRoom() {
  const seen = Math.tan((camera.fov / 2) * Math.PI / 180) * (camera.position.z + Rc);
  return Math.max(0, WALL_H / 2 - seen);
}

const group = new THREE.Group();
scene.add(group);

// The keyboard's focus ring: a plate a little larger than the card, standing
// just behind it.
const ring = new THREE.Mesh(
  new THREE.PlaneGeometry(CARD_W + 0.16, CARD_H + 0.16),
  new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true }),
);
ring.visible = false;
group.add(ring);

// ── Cards ─────────────────────────────────────────────────────────────────
const geo = new THREE.PlaneGeometry(CARD_W, CARD_H);
const cards = [];
const MAXANISO = renderer.capabilities.getMaxAnisotropy();

/*
 * The subjects are dealt out evenly along the wall. In catalogue order the
 * first seven cards are all physics, so the first screen was one colour and
 * said nothing about the other two subjects.
 */
const seen = {}, total = {};
for (const e of EXPERIMENTS) total[e.cat] = (total[e.cat] || 0) + 1;
const HUNG = EXPERIMENTS
  .map((exp) => ({ exp, at: ((seen[exp.cat] = (seen[exp.cat] || 0) + 1) - 0.5) / total[exp.cat] }))
  .sort((a, b) => a.at - b.at)
  .map((e) => e.exp);

// Tab order follows the wall, or each press would throw it to the far side.
for (const e of HUNG) {
  const a = links.querySelector(`a[href="${e.url}"]`);
  if (a) a.closest("ul").append(a.closest("li"));
}

HUNG.forEach((exp, index) => {
  const col = Math.floor(index / ROWS), row = index % ROWS;
  const map = new THREE.CanvasTexture(makeCard(exp, tr));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = MAXANISO;
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    map, side: THREE.DoubleSide, transparent: true,
  }));
  // An odd catalogue leaves one slot over. Rather than a hole in the wall,
  // the card left alone in its column sits centred between the two rows.
  const solo = SPARE > 0 && col === COLS - 1;
  mesh.userData = { exp, col, y: solo ? 0 : ROW_Y[row], theta: 0, hover: 0 };
  group.add(mesh);
  cards.push(mesh);
});

function repaint() {
  for (const m of cards) {
    m.material.map.image = makeCard(m.userData.exp, tr);
    m.material.map.needsUpdate = true;
  }
  stir();
}
/** Every card title as one string — what the next repaint will actually draw. */
const titleText = () => EXPERIMENTS.map((e) => tr(e.titleKey)).join("");

/*
 * The cards are bitmaps. If Pretendard is still in flight when they are first
 * drawn they bake in a fallback face and would keep it forever, so repaint
 * once it lands. Resolves immediately when the font is already cached.
 *
 * A language change needs both halves of this. The copy should swap over at
 * once, in whatever face is already here — but Pretendard is split by
 * unicode-range, so switching to Korean asks for a 400 KB face that has not
 * been fetched yet, and the immediate repaint would bake a system fallback
 * into every card. Hence the second repaint when the face for the new titles
 * arrives.
 */
function repaintWhenFontReady() {
  titleFontReady(titleText()).then(repaint);
}
document.addEventListener("langchange", () => { repaint(); repaintWhenFontReady(); });
document.addEventListener("tried", repaint);
document.addEventListener("themechange", applySceneTheme);
repaintWhenFontReady();

// ── Scroll state ──────────────────────────────────────────────────────────
// s is the column at the centre; ts is where it is heading, vs the throw left
// over from a drag. y is the same for the rows, when they do not both fit.
const st = { s: 0, ts: 0, vs: 0, y: 0, ty: 0, vy: 0 };

/**
 * Place each card on the cylinder, wrapping its column index so the row
 * scrolls infinitely. We keep relative col in [-COLS/2, COLS/2) so the
 * recycled cards always sit on the opposite side of the visible arc.
 */
function layout() {
  for (const m of cards) {
    const rel = mod(m.userData.col - st.s + COLS / 2, COLS) - COLS / 2;
    const th = rel * D_ANG;
    const yy = m.userData.y + st.y;
    m.position.set(Math.sin(th) * Rc, yy, -Math.cos(th) * Rc);
    m.lookAt(0, yy, 0);
    m.userData.theta = th;
  }
}

// ── Picking ───────────────────────────────────────────────────────────────
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pickAt(px, py) {
  const box = el.getBoundingClientRect();
  ndc.set(((px - box.left) / box.width) * 2 - 1, -((py - box.top) / box.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(cards)[0]?.object || null;
}

// ── Pointers ──────────────────────────────────────────────────────────────
// A single-pointer press that stays within TAP_MOVE_THRESHOLD of its origin
// and releases inside TAP_TIME_THRESHOLD opens the picked card. A second
// pointer (pinch zoom) or any drag past the threshold downgrades the gesture
// and the release does nothing.
let tap = null;                 // { mesh, t, moved } | null
let locked = false;             // a card has been opened; the page is leaving
let dragging = false, pinch = 0;
let at = null;                  // where the mouse is, or null while it is elsewhere
let hovered = null;
const pointers = new Map();
const cancelTap = () => { tap = null; };

el.addEventListener("pointerdown", (e) => {
  // The other buttons belong to the browser. A right click used to open the
  // context menu and the experiment underneath it both.
  if (locked || e.button !== 0) return;
  el.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    dragging = true;
    tap = { mesh: pickAt(e.clientX, e.clientY), t: performance.now(), moved: 0 };
  }
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = Math.hypot(a.x - b.x, a.y - b.y);
    cancelTap();
  }
  stir();
});

el.addEventListener("pointermove", (e) => {
  if (hasFineHover) at = { x: e.clientX, y: e.clientY };
  stir();
  const pt = pointers.get(e.pointerId);
  if (!pt) return;
  const dx = e.clientX - pt.x, dy = e.clientY - pt.y;
  pt.x = e.clientX; pt.y = e.clientY;
  if (pointers.size === 1 && dragging) {
    if (tap) {
      tap.moved += Math.abs(dx) + Math.abs(dy);
      if (tap.moved > TAP_MOVE_THRESHOLD) cancelTap();
    }
    st.ts -= dx * DRAG_X; st.vs = -dx * DRAG_X;
    st.ty -= dy * DRAG_Y; st.vy = -dy * DRAG_Y;
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dd = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch > 0) { zoom = clamp((zoom * dd) / pinch, 0.7, 1.9); fit(); }
    pinch = dd;
  }
});

el.addEventListener("pointerleave", () => { at = null; stir(); });

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = 0;
  if (pointers.size) return;
  dragging = false;
  if (tap && tap.mesh && !locked && e.type === "pointerup" &&
      performance.now() - tap.t < TAP_TIME_THRESHOLD) {
    // The same modifiers that open a link in a new tab, since a card is one.
    if (e.ctrlKey || e.metaKey) window.open(tap.mesh.userData.exp.url, "_blank", "noopener");
    else open(tap.mesh);
  }
  cancelTap();
}
el.addEventListener("pointerup", endPointer);
el.addEventListener("pointercancel", endPointer);

// OS-level interruptions must also drop any pending tap so navigation does
// not fire after we return to focus.
addEventListener("visibilitychange", () => { if (document.hidden) cancelTap(); });
addEventListener("blur", cancelTap);

el.addEventListener("wheel", (e) => {
  e.preventDefault();
  cancelTap();
  // Most mice only turn one way, and the wall mostly goes the other.
  const turn = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  st.ts += clamp(turn, -160, 160) * DRAG_X;
  stir();
}, { passive: false });

// ── The keyboard ──────────────────────────────────────────────────────────
// The list of links after the header is what a keyboard and a screen reader
// use. It is out of sight, so the wall shows where in it the focus is.
let focused = null;
links.addEventListener("focusin", (e) => {
  const href = e.target.getAttribute("href");
  focused = cards.find((m) => m.userData.exp.url === href) || null;
  if (!focused) return;
  st.vs = 0;
  st.ts += mod(focused.userData.col - st.ts + COLS / 2, COLS) - COLS / 2;
  st.ty = -focused.userData.y;
  hint.textContent = tr(focused.userData.exp.titleKey);
  stir();
});
links.addEventListener("focusout", () => {
  focused = null;
  hint.textContent = tr("indexHint");
  stir();
});

// ── Opening a card ────────────────────────────────────────────────────────
const leaving = { mesh: null, t: 0 };

function open(mesh) {
  locked = true;
  const go = () => { location.href = mesh.userData.exp.url; };
  if (reduced) { go(); return; }
  leaving.mesh = mesh;
  stir(5000);
  const ease = "power2.in", duration = 0.32;
  gsap.to(leaving, { t: 1, duration, ease });
  gsap.to(camera.position, {
    x: mesh.position.x * 0.45, y: mesh.position.y * 0.45,
    z: camera.position.z + (mesh.position.z - camera.position.z) * 0.45,
    duration, ease,
  });
  gsap.to(navFade, { opacity: 1, duration, ease, onComplete: go });
}

// ── Main loop ─────────────────────────────────────────────────────────────
const shown = { a: 0 };          // the fade the wall arrives with
const still = () => !dragging && Math.abs(st.vs) <= 1e-4 && Math.abs(st.ts - st.s) <= 1e-4
  && Math.abs(st.ty - st.y) <= 1e-4 && performance.now() > awakeUntil;
window.__wall = { still };       // the tests wait on this rather than on a clock

function tick() {
  requestAnimationFrame(tick);
  if (still()) return;

  if (!locked) {
    const room = yRoom();
    if (!dragging) {
      st.ts += st.vs; st.vs *= FRICTION;
      st.ty += st.vy; st.vy *= FRICTION;
      // Come to rest on a column once the throw has died.
      if (Math.abs(st.vs) < 0.0009) { st.vs = 0; st.ts += (Math.round(st.ts) - st.ts) * 0.06; }
      if (Math.abs(Math.round(st.ts) - st.ts) < 1e-4) st.ts = Math.round(st.ts);
    }
    st.ty = clamp(st.ty, -room, room);
    st.s += (st.ts - st.s) * EASE;
    st.y += (st.ty - st.y) * EASE;
    layout();
  }

  if (hasFineHover && !locked) {
    const m = at && !dragging ? pickAt(at.x, at.y) : null;
    if (m !== hovered) {
      if (hovered) gsap.to(hovered.userData, { hover: 0, duration: 0.18, overwrite: true });
      if (m) gsap.to(m.userData, { hover: 1, duration: 0.18, overwrite: true });
      hovered = m;
      stir();
    }
    el.style.cursor = dragging ? "grabbing" : hovered ? "pointer" : "grab";
  }

  // The further a card is turned from the reader the more of the page shows
  // through it, which is what makes the row read as going round a corner.
  for (const m of cards) {
    const facing = Math.cos(m.userData.theta);
    let a = clamp((facing - 0.55) / 0.33, 0, 1) * shown.a;
    if (leaving.mesh && m !== leaving.mesh) a *= 1 - leaving.t;
    m.material.opacity = a;
    m.visible = a > 0.01;
    const lift = m === focused ? 1 : m.userData.hover;
    m.scale.setScalar(1 + 0.03 * lift);
  }
  ring.visible = Boolean(focused) && !locked;
  if (focused) {
    ring.position.copy(focused.position).multiplyScalar(1.004);
    ring.quaternion.copy(focused.quaternion);
    ring.scale.copy(focused.scale);
    ring.material.opacity = focused.material.opacity;
  }

  renderer.render(scene, camera);
}

addEventListener("resize", fit);
// The two bars change height with the language and the phone's own chrome.
if (window.ResizeObserver) new ResizeObserver(fit).observe(host);

// ── Arrival ───────────────────────────────────────────────────────────────
// Three columns along, so that the one column with a single card in it, which
// comes last and so stands next to the first, is not on the first screen.
st.s = st.ts = 3;
applySceneTheme();
fit();
layout();
loader.classList.add("gone");
if (reduced) shown.a = 1;
else {
  // It slides in by less than a column, which is enough to say that it moves.
  st.s -= 0.7;
  gsap.to(shown, { a: 1, duration: 0.5, ease: "power1.out" });
}
stir(1500);
requestAnimationFrame(tick);

// ── bfcache restore ───────────────────────────────────────────────────────
// open() leaves the page locked and faded right before it changes location.
// If the browser serves the page back from bfcache that exact state is
// restored, so put everything back when pageshow says it was.
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  gsap.killTweensOf([navFade, camera.position, leaving]);
  leaving.mesh = null; leaving.t = 0;
  navFade.style.opacity = 0;
  hovered = null; at = null; focused = null;
  cards.forEach((c) => { gsap.killTweensOf(c.userData); c.userData.hover = 0; });
  cancelTap();
  pointers.clear();
  dragging = false; pinch = 0;
  st.vs = 0; st.vy = 0; st.ts = st.s; st.ty = st.y;
  zoom = 1;
  locked = false;
  fit();
});
