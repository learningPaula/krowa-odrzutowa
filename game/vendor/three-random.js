// Własne źródło liczb losowych biblioteki. three.js nadaje każdemu obiektowi identyfikator z Math.random();
// bez tej podmiany widok 3D zużywałby liczby losowe gry i np. kilof leżałby gdzie indziej niż bez 3D.
let a = 0x3d;
export function threeRandom() {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
