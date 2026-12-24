// ==========================================================================
//  Dotyk: palce na przyciskach dają te same kody klawiszy co klawiatura
//  (pressKey / releaseKey), więc zasady gry są jedne dla obu sposobów grania.
//  Przyciski widać po dotknięciu ekranu; klawisz na klawiaturze je chowa.
// ==========================================================================
"use strict";
const Touch = (() => {
  const $ = (id) => document.getElementById(id);
  const PADS = [
    { id: "pad-left",  buttons: { ArrowLeft: "key-left", ArrowRight: "key-right" } },
    { id: "pad-right", buttons: { ArrowDown: "key-down", ArrowUp: "key-up" } },
  ];
  const STICK = 12;                 // px: o tyle bliżej musi być sąsiedni przycisk, żeby palec na niego przeszedł
  const fingers = new Map();        // pointerId → { pad, code }
  let mode = navigator.maxTouchPoints > 0 ? "touch" : "keys";

  // przycisk najbliższy palcowi; ten już wciśnięty ma przewagę STICK, więc na granicy nic nie miga
  function nearest(pad, x, y, current) {
    let best = null, bestD = Infinity;
    for (const [code, id] of Object.entries(pad.buttons)) {
      const r = $(id).getBoundingClientRect();
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)) - (code === current ? STICK : 0);
      if (d < bestD) { best = code; bestD = d; }
    }
    return best;
  }

  // Dotknięcie krótsze niż klatka: klawisz trzymamy do najbliższego kroku gry, żeby skok nie przepadł
  const fresh = new Set(), late = new Set();
  onTick(() => {
    fresh.clear();
    for (const code of late) releaseKey(code);
    late.clear();
  });
  const isHeld = (code) => [...fingers.values()].some((f) => f.code === code);
  function paint() {
    for (const pad of PADS) for (const [code, id] of Object.entries(pad.buttons)) $(id).classList.toggle("on", isHeld(code));
  }
  function put(pointerId, pad, code) {
    const old = fingers.get(pointerId);
    if (old && old.code === code) return;
    const first = !isHeld(code);
    fingers.set(pointerId, { pad, code });
    if (old) letGo(old.code);
    late.delete(code);
    if (first) { pressKey(code); fresh.add(code); }
    paint();
  }
  function letGo(code) {
    if (isHeld(code)) return;                       // trzyma go jeszcze inny palec
    if (fresh.has(code)) late.add(code); else releaseKey(code);
  }
  function lift(pointerId) {
    const f = fingers.get(pointerId);
    if (!f) return;
    fingers.delete(pointerId);
    letGo(f.code);
    paint();
  }
  // przyciski zniknęły, aplikacja w tle albo bez fokusu: żaden klawisz nie zostaje wciśnięty
  function clear() {
    const codes = new Set([...fingers.values()].map((f) => f.code).concat([...late]));
    fingers.clear(); fresh.clear(); late.clear();
    for (const code of codes) releaseKey(code);
    paint();
  }

  for (const pad of PADS) {
    $(pad.id).addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      put(e.pointerId, pad, nearest(pad, e.clientX, e.clientY, null));
    });
    // bez lupy, zaznaczania i powiększania przy przytrzymaniu przycisku
    $(pad.id).addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  }
  // ruch i koniec dotyku łapie okno: palec może zjechać z przycisku, a przycisk może zniknąć
  window.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (f) put(e.pointerId, f.pad, nearest(f.pad, e.clientX, e.clientY, f.code));
  });
  window.addEventListener("pointerup", (e) => lift(e.pointerId));
  window.addEventListener("pointercancel", (e) => lift(e.pointerId));
  // Gdy palec zabierze gest systemu, Safari potrafi nie przysłać żadnego z tych dwóch, a bohater biegłby sam.
  // Po ostatnim palcu podniesionym ze szkła nic nie jest więc wciśnięte
  for (const type of ["touchend", "touchcancel"]) window.addEventListener(type, (e) => { if (!e.touches.length) for (const id of [...fingers.keys()]) lift(id); });
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", () => { if (document.hidden) clear(); });
  // do nowej krainy wpada się z wciśniętą →: kciuk leżący na szkle nie wbiega sam w jej pierwszą przeszkodę
  onFx((type, data) => { if (type === "portal" || (type === "cutscene" && data.phase === "done")) clear(); });

  window.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") mode = "touch"; });
  window.addEventListener("keydown", () => { mode = "keys"; });

  return { mode: () => mode, clear };
})();
