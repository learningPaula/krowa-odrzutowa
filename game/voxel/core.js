// ==========================================================================
//  Widok 3D z klocków: wspólne podstawy. Moduły z tego folderu dokładają się do obiektu VX.
//
//  Skala: 1 klocek = 1 jednostka = TILE px gry. Oś x w prawo, y w górę, z do widza.
//  Gra toczy się w płaszczyźnie z = 0. Kafelek (c, r) zajmuje x ∈ [c, c+1], y ∈ [rows-1-r, rows-r],
//  z ∈ [-0.5, 0.5]; dół mapy to y = 0, a woda sięga do y = VX.WATER.
//
//  Widok 3D tylko czyta stan gry. Niczego w nim nie zmienia i nie woła Math.random(),
//  żeby gra przebiegała tak samo z widokiem 3D i bez niego (testy to sprawdzają).
// ==========================================================================
"use strict";
const VX = (() => {
  const TEXELS = 32;                // tyle pikseli tekstury na jednostkę, na każdej powierzchni
  const WATER = 0.35;               // poziom rzeki nad dołem mapy
  // Przednia ściana gruntu jest wypukła (terrain.js); w pikselach tekstury przed płaszczyznę z = 0.5:
  const RELIEF = 7;                 // najdalej tyle wystają kamienie i korzenie; co ma być widać przed ścianą, zaczyna się dalej
  const FOOT = 2;                   // tyle wystaje jej podnóże na poziomie wody

  // ---------- liczby ----------
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  // dogonienie celu z tempem `rate` na sekundę, tak samo przy 60 i 120 klatkach na sekundę
  const approach = (cur, target, rate, dt) => target + (cur - target) * Math.exp(-rate * dt);

  // stała "losowa" liczba 0..1 dla liczb całkowitych (np. dla kafelka); nie zależy od kolejności wywołań
  function hash(a, b = 0, c = 0, d = 0) {
    let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1) ^ Math.imul(d | 0, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
  // ciąg liczb 0..1 z ziarna (mulberry32)
  function rng(seed) {
    let a = seed | 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // gładki szum 0..1; period > 0 = wzór powtarza się co tyle komórek (bezszwowe tekstury)
  function noise(x, y, seed = 0, period = 0) {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const w = (v) => period ? ((v % period) + period) % period : v;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(w(x0), w(y0), seed), b = hash(w(x0 + 1), w(y0), seed);
    const c = hash(w(x0), w(y0 + 1), seed), d = hash(w(x0 + 1), w(y0 + 1), seed);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }

  // "#rrggbb" → [r, g, b] 0..255
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  // sRGB 0..255 → jasność liniowa 0..1 (kolory wierzchołków mnożą teksturę już po zdekodowaniu)
  const linear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  // "#rrggbb" → barwnik [r, g, b] liniowo, do pola tint i do cząstek; k = ile razy jaśniejszy
  const dye = (hex, k = 1) => rgb(hex).map((v) => linear(v) * k);

  // ---------- shadery ----------
  // Podmienia w tekście shadera pierwsze miejsce `from`. Gdy go tam nie ma (literówka, zmiana w innym module, nowa wersja
  // biblioteki), zgłasza błąd; zwykłe replace() nic by nie zrobiło i nikt by tego nie zauważył.
  function swap(text, from, to) {
    const at = text.indexOf(from);
    if (at < 0) throw new Error("VX.swap: w shaderze nie ma miejsca do podmiany: " + from);
    return text.slice(0, at) + to + text.slice(at + from.length);
  }

  // ---------- zegar ----------
  // t = sekundy od startu widoku; przesuwa go view.js raz na narysowaną klatkę
  const clock = { t: 0, dt: 0 };

  // ---------- krainy ----------
  // VX.theme(nazwa, opis): wygląd krainy o polu theme = nazwa (LANDS w index.html). Obowiązkowe są ground i matter:
  //   light                  światło i powietrze: tylko to, co inne niż LIGHT w view.js
  //   water                  poziom wody pod dołami (jak VX.WATER); bez tego pola wody nie ma
  //   ground(g)              wygląd gruntu i platform (terrain.js)
  //   matter                 obrazki, z których biorą się barwy okruchów i kurzu (fx.js)
  //   spikes, gate           oprawa kolców i ozdoby bramy portalu (props.js)
  //   warp                   { uniforms, code }: GLSL z funkcją vec3 warp( vec3 p ), która przesuwa każdy punkt świata tuż przed narysowaniem
  //                          (grunt, scenografia, postacie, cząstki); tak cały świat naraz może wpaść do czarnej dziury. Niebo, woda i poświaty zostają
  //   ride(env, cow)         to, na czym krowa jedzie, co nosi i jak leży na plecach (hero.js)
  // Opis może powstawać w kilku plikach (świat krainy i jej postacie): każde wywołanie dokłada swoje pola.
  const themes = {};
  function theme(name, spec) {
    const all = themes[name] || (themes[name] = {});
    for (const field in spec) { if (field in all) throw new Error(`VX: kraina ${name} ma już pole ${field}`); all[field] = spec[field]; }
  }

  // ---------- moduły ----------
  // VX.add(nazwa, twórca, krainy): twórca(env) zwraca { reset, on, tick, update, dispose } (wszystko nieobowiązkowe):
  //   reset()          nowa mapa: początek krainy, restart, przejście między menu a grą
  //   on(typ, dane)    zdarzenie gry (fx() w index.html)
  //   tick()           stały krok gry, 1/60 s
  //   update(dt)       raz na narysowaną klatkę, dt w sekundach
  //   dispose()        sprzątanie tego, czego nie oddano do env.own()
  // krainy = nazwa albo lista nazw; bez nich moduł powstaje w każdej krainie
  const makers = [];
  const listed = (lands) => lands === undefined ? null : Array.isArray(lands) ? lands : [lands];
  function add(name, make, lands) { makers.push({ name, make, lands: listed(lands) }); }
  const belongs = (entry, land) => !entry.lands || entry.lands.includes(land);
  const makersOf = (land) => makers.filter((m) => belongs(m, land));

  // czy ten znak mapy to klocek, na którym można stanąć
  const isBlock = (ch) => ch === "#" || ch === "X" || ch === "D";

  return { TEXELS, WATER, RELIEF, FOOT, clamp, lerp, smoothstep, approach, hash, rng, noise, rgb, linear, dye, swap, clock, themes, theme, add, makers, makersOf, listed, belongs, isBlock };
})();
