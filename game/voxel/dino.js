// ==========================================================================
//  Kraina 7, Podróż w Czasie: dżungla dinozaurów i droga do domu. Krowa na dinozaurze, drapieżniki i lawa są w dino-cast.js.
//
//  Układ obrazu (trzymaj się go, gdy coś dokładasz):
//  - Słońce stoi nisko po lewej i złoci mgłę; skośne snopy światła kładą się gromadkami na wzgórzach, za żywymi olbrzymami.
//    Najjaśniejsza ciągła linia to trawa na ścieżce; zaraz za nią jest zielononiebieski cień, a im dalej, tym wszystko bledsze i cieplejsze.
//    Wzgórza za wysokimi platformami są spokojne i o ton ciemniejsze od ścieżki: stoi na ich tle bohater. Jasne i ciepłe jest dopiero niebo.
//  - Cztery rzeczy do zapamiętania: w ścianie pod startem cały szkielet długoszyjego dinozaura (x 1-10), a daleko za ścieżką dwa takie
//    same, żywe (x 12 i 47), które obskubują palmy, żują i czasem się rozglądają; dymiący wulkan, zawsze na lewo od środka; na końcu
//    biała chata z niebieskimi okiennicami i bocianem przed okrągłym oknem w czasie (x 47), przez które widać dzisiejsze niebo i pola.
//    Nad dżunglą niebo jest brzoskwiniowe i turkusowe, więc ten czysty błękit rzuca się w oczy od razu.
//  - Trzy olbrzymie, ciemne pnie (x 3, 25 i 36) dzielą obraz na polany. Stoją tak, żeby żadnego nie było widać przez dół.
//  - Ściana: czarna ziemia pod trawą, jasna smuga piasku, czerwone i brązowe warstwy, głazy, omszała stopa nad wodą. W każdym kawałku
//    jedno znalezisko: szkielet, gniazdo z jajami (x 16), amonity (25), bursztyn z muchą (37), a pod chatą zwykła podkowa.
//  - Doły są ciemne od krawędzi ścieżki w dół: na dnie rzeka, a za nią gładka skała z wodospadem, bez jednej półki. Potok, który
//    do wodospadu płynie, przy krawędzi też jest ciemny.
//  - Mocne czerwone i pomarańczowe światło ma tylko lawa na ścieżce; ziemia dokoła niej jest zwęglona. W głębi czerwienią się najwyżej
//    drobne kwiaty, a krater wulkanu ledwie się żarzy.
//  - Do odkrycia: oczy w dziuplach dwóch pni, które chowają się przed krową, mały pływak w rzece (x 40-44), ważki, pterozaury, dżdżownice.
//  - W głąb: grzbiet, wąwóz z rzeką (z -3 .. -9), nad nim dno dżungli z potokami (-9 .. -26), blade rzędy wzgórz (-36 .. -58),
//    góry o płaskich szczytach (-66), wulkan (-75), niebo.
// ==========================================================================
"use strict";
(() => {
  const { clamp, lerp, smoothstep, hash, noise } = VX, N = VX.TEXELS, PX = 1 / N, W = VX.WATER;
  const { brush } = VX.tex, paint = VX.tex.painter("dino"), { variants, grain, wave, spot, rock } = brush, flat = { dither: 0 }, shut = { dither: 0, flat: true };
  const mural = (name, w, h, draw) => VX.tex.mural(name, w, h, draw, { lands: "dino", dither: 0 });

  // ==========================================================================
  //  Obrazki ziemi
  // ==========================================================================
  const LAND = brush.ramps({
    grass: ["#1d5238", "#2b6e3a", "#41893c", "#619f40", "#87ba48", "#b0d256", "#dcec7c"],
    leaf:  ["#123c34", "#1b5239", "#2a6b3f", "#418546", "#64a04c", "#8fbc58"],
    humus: ["#24171b", "#332122", "#452d29", "#5a3b30", "#704c3a", "#896148"],
    sand:  ["#8f5f3e", "#ad7a4a", "#c9965c", "#dfb478", "#f0d099"],
    red:   ["#4a2620", "#632f25", "#7e3c2d", "#985038", "#b06746", "#c8835a"],
    clay:  ["#3d2220", "#532f28", "#6a3f31", "#82513c", "#99674a", "#b2805c"],
    deep:  ["#21161a", "#302023", "#412c2c", "#543a35", "#694b41", "#805f4f"],
    wet:   ["#10181a", "#182323", "#22302d", "#2e3f37", "#3e5243", "#546a50"],
    moss:  ["#1a4133", "#265639", "#386f3f", "#558b47", "#7ba852", "#a6c565"],
    stone: ["#3b4a4a", "#4f605c", "#67796f", "#829384", "#a1ae99", "#c5ccb3"],
    slate: ["#4a3a3a", "#604c48", "#786059", "#92786b", "#ae9381"],
    bone:  ["#7d5c48", "#a37f60", "#c6a37b", "#e0c49b", "#f2dfbb", "#fdf4dc"],
    root:  ["#38271f", "#523a2b", "#70523a", "#91704d", "#b39165", "#d3b688"],
    char:  ["#120d0f", "#1d1516", "#2c201f", "#3f2e2a", "#564038", "#75594b"],
    amber: ["#8a4a14", "#b96f1c", "#dd962c", "#f3b944", "#fcd873", "#fff3bf"],
    nacre: ["#4d3a3c", "#735650", "#9d7a68", "#c7a286", "#e8cdab", "#fcf0d6"],
    worm:  ["#8f4c4a", "#bc6d64", "#dd9380", "#f3b8a0"],
    egg:   ["#8f9a86", "#b6bfa2", "#d7dabb", "#f0eed3", "#fffbe8"],
  });
  // Szum, który pasuje na brzegach klocków tak jak brush.grain, ale na dużym obrazie każdy klocek ma inny środek. rows = 1: falista linia
  const fade = (f) => f * f * (3 - 2 * f), plots = new Map(); let plotsOf = null;
  function plot(t, bx, by, cols, rows, salt) {
    if (plotsOf !== t) { plotsOf = t; plots.clear(); }
    const key = ((((bx * 8 + by) * 64 + cols) * 64) + rows) * 64 + salt; let f = plots.get(key); if (f) return f;
    plots.set(key, f = new Float32Array(N * N));
    const knots = new Float32Array(cols * rows), seed = t.seed + bx * 131 + by * 977;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) knots[j * cols + i] = hash(i, j, i && (j || rows === 1) ? seed : 411, salt);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const gx = x / N * cols, gy = y / N * rows, i = Math.floor(gx), j = Math.floor(gy), k = (i + 1) % cols, u = fade(gx - i), r0 = j * cols, r1 = (j + 1) % rows * cols;
      f[y * N + x] = lerp(lerp(knots[r0 + i], knots[r0 + k], u), lerp(knots[r1 + i], knots[r1 + k], u), fade(gy - j));
    }
    return f;
  }
  const dust = (t, x, y, cols, rows, salt) => plot(t, x >> 5, y >> 5, cols, rows, salt)[(y & 31) * N + (x & 31)];
  const drift = (t, x, cells, salt) => plot(t, x >> 5, 0, cells, 1, salt)[x & 31] - 0.5;

  // ---------- warstwy ----------
  // Ściana ma pięć rzędów klocków, czyli 160 pikseli od trawy w dół. Granica dwóch warstw ma na brzegu klocka zawsze tę samą wysokość,
  // a w środku faluje, więc pasują do siebie wszystkie obrazy. Warstwa = [od, rampa, jasność, ile wystaje, o ile faluje jej wierzch].
  const BEDS = [
    [-9, "humus", 0.42, 0, 0], [21, "sand", 0.66, 2, 5], [26, "red", 0.7, 1, 3], [45, "red", 0.36, 0, 4], [49, "red", 0.58, 1, 4], [68, "sand", 0.34, 2, 5], [72, "clay", 0.6, 1, 4],
    [86, "clay", 0.3, 0, 3], [90, "clay", 0.44, 1, 4], [103, "deep", 0.5, 0, 6], [130, "wet", 0.4, 0, 7],
  ];
  const SLACK = 2;                                                  // w pikselach; tego nie widać nawet z bliska, a ściana ma o jedną piątą trójkątów mniej
  function strata(t, from, { calm = 1 } = {}) {
    const low = new Int16Array(t.W), at = new Uint8Array(t.W);
    BEDS.forEach(([top, ramp, tone, out, amp], i) => {
      const next = BEDS[i + 1], line = (x, [y, , , , a], n) => Math.round(y + (drift(t, x, 5, 60 + n) + drift(t, x, 13, 80 + n) * 0.4) * a * 1.5) - from;
      if (top - from > t.H + 8 || (next && next[0] - from < -8)) return;
      for (let x = 0; x < t.W; x++) {
        const a = Math.max(0, line(x, BEDS[i], i)), b = next ? Math.min(t.H, line(x, next, i + 1)) : t.H;
        for (let y = a; y < b; y++) {
          const layer = dust(t, x, y, 2, 13, i) - 0.5, lump = dust(t, x, y, 7, 8, i + 20) - 0.5;
          t.put(x, y, LAND[ramp], tone + (layer * 0.34 + lump * 0.26) * calm - (y - a < 1 && !out ? 0.16 : 0) + (y - a < 1 && out ? 0.14 : 0));
        }
        if (!t.flat || !out) { if (b < t.H && out) { t.add(x, b, -0.1); } } else if (b < t.H) { t.add(x, b, -0.26); t.add(x, b + 1, -0.12); }
        low[x] = a; at[x] = b;
      }
      if (out && !t.flat) for (let x = 0, to; x < t.W; x = to) {                 // wystaje całymi odcinkami, łamiąc się na granicach klocków
        let a = low[x], b = at[x], a0 = a, b1 = b;                               // bryła ma prosty brzeg, a linia faluje obok niej najwyżej o SLACK
        for (to = x + 1; to < t.W && to % N; to++) {
          const y0 = Math.max(a, low[to]), y1 = Math.min(b, at[to]), top = Math.min(a0, low[to]), foot = Math.max(b1, at[to]); if (y0 - top > SLACK || foot - y1 > SLACK) break;
          a = y0; b = y1; a0 = top; b1 = foot;
        }
        if (b > a) t.raise(x, a, to - 1, b - 1, out);
      }
    });
  }
  const embed = (t, list, tone = 0.45) => {
    for (const [x, y, rx, ry, kind = "slate", v = tone] of list) rock(t, x, y, rx, ry, LAND[kind], v, kind === "red" || kind === "clay" ? brush.CLOD : brush.bodyOf(rx));
  };
  // grube korzenie drzew: [x, y, [[krok w bok, długość, grubość, ile wystaje]...]]
  const limbs = (t, list) => { for (const [x, y, parts] of list) brush.limb(t, LAND.root, x, y, parts); };

  // ---------- pod trawą: czarna ziemia, korzenie, na dole jasna smuga piasku ----------
  const IN_SIDE = [[[22, 15, 3.4, 2.4, "stone"]], [[8, 14, 2.6, 2, "slate"]], [], [[25, 13, 2.6, 2, "slate"], [9, 17, 3.4, 2.2, "stone"]], [[16, 16, 4.4, 2.8, "slate"]], []];
  const UNDER = [[[9, 6, [[0, 7, 4, 3], [2, 6, 3, 3], [-1, 6, 2, 2]]]], [[23, 5, [[0, 6, 3, 2], [-2, 7, 3, 3], [-2, 5, 2, 2]]]], [[14, 6, [[0, 8, 5, 4], [2, 7, 4, 3], [2, 8, 3, 2]]]], [], [],
    [[20, 5, [[0, 7, 4, 3], [-3, 6, 3, 3], [-2, 6, 2, 2]]]]];
  function side(t, i) {
    strata(t, 0); brush.seam(t); embed(t, IN_SIDE[i] || [], 0.42); limbs(t, UNDER[i] || []);
    for (let k = 0; k < 3; k++) brush.root(t, LAND.root, Math.floor(t.rand() * N), 6 + Math.floor(t.rand() * 5), 6 + t.rand() * 8, 1);
    for (let x = 0; x < N; x++) {
      const d = 4 + Math.floor(wave(t, x, 7, 3) * 3 + wave(t, x, 15, 4) * 3);
      for (let y = 0; y < d; y++) t.put(x, y, LAND.grass, 0.6 - y / d * 0.5 + (wave(t, x, 15, 6) - 0.5) * 0.3);
      t.add(x, d, -0.3); t.add(x, d + 1, -0.18);
    }
  }
  variants("dinoSide", 6).forEach((id, i) => paint(id, (t) => side(t, i), flat));
  variants("dinoFlatSide", 2).forEach((id, i) => paint(id, (t) => side(t, i * 3), shut));

  // ---------- dwa rzędy pod nią: czerwone i brązowe warstwy, obrazy 2 × 2 ----------
  const RESTS = [
    (t) => { embed(t, [[16, 46, 6, 4, "slate"], [48, 20, 3.4, 2.4, "clay"], [27, 50, 3, 2.2, "stone"]]); limbs(t, [[44, 0, [[0, 7, 4, 3], [-3, 9, 4, 4], [-3, 8, 3, 3], [2, 9, 2, 2]]]]); },
    (t) => { embed(t, [[46, 47, 5, 3.4, "stone"], [12, 18, 4, 2.6, "clay"]]); limbs(t, [[16, 0, [[0, 6, 3, 2], [2, 8, 3, 3], [3, 7, 2, 2]]]]); worm(t, 34, 27, 0); },
    (t) => { embed(t, [[34, 22, 4.4, 3, "slate"], [10, 50, 3.4, 2.4, "stone"], [54, 45, 3, 2, "slate"]]);
      limbs(t, [[8, 0, [[0, 9, 4, 3], [3, 8, 4, 4], [4, 8, 3, 3], [4, 7, 3, 2], [4, 6, 2, 2]]]]); },
  ];
  // dżdżownica w korytarzyku
  function worm(t, x, y, k) {
    for (let i = 0; i < 17; i++) { const v = y + Math.round(Math.sin(i * 0.42 + k) * 2.4); for (let j = -2; j < 4; j++) t.put(x + i, v + j, LAND.deep, 0.2 + j * 0.03); }
    for (let i = 2; i < 15; i++) { const v = y + Math.round(Math.sin(i * 0.42 + k) * 2.4), ring = i % 4 === 3 ? -0.2 : 0; t.put(x + i, v, LAND.worm, 0.9 + ring);
      t.put(x + i, v + 1, LAND.worm, 0.55 + ring); t.raise(x + i, v, x + i, v + 1, 3); }
    t.put(x + 14, y + Math.round(Math.sin(14 * 0.42 + k) * 2.4), LAND.char, 0.1);
  }
  const REST = RESTS.map((draw, i) => mural("dinoRest" + i, 2, 2, (t) => { strata(t, 32); brush.seam(t); draw(t); }));
  const IN_FLAT = [[[10, 14, 3, 2.2, "slate"], [22, 22, 4, 2.6, "stone"]], [[20, 12, 4, 2.8, "slate"]]];
  variants("dinoFlatBody", 2).forEach((id, i) => paint(id, (t) => { strata(t, 32 + i * 32); embed(t, IN_FLAT[i]); }, shut));

  // ---------- głazy: jeden wielki, dwa średnie, reszta drobna, obraz 2 × 1 ----------
  const COURSES = [
    [[16, 15, 12, 8, "stone"], [41, 20, 7, 5, "slate"], [56, 12, 4.6, 3.4, "stone"], [33, 9, 3, 2.2, "slate"], [52, 26, 3, 2, "stone"]],
    [[45, 15, 11.5, 7.6, "slate"], [23, 22, 7.6, 5, "stone"], [9, 11, 4, 3, "slate"], [30, 10, 3, 2.2, "stone"]],
    [[12, 21, 4.6, 3.2, "slate"], [38, 11, 3.4, 2.4, "stone"], [50, 22, 5.4, 3.6, "stone"]],
  ];
  const STONES = COURSES.map((list, i) => mural("dinoStones" + i, 2, 1, (t) => { strata(t, 96); brush.seam(t); embed(t, list, 0.36); }));
  const FLAT_STONES = [[[16, 14, 8, 5.6, "stone"]], [[11, 18, 5, 3.6, "slate"], [24, 10, 3.4, 2.4, "stone"]]];
  variants("dinoFlatStones", 2).forEach((id, i) => paint(id, (t) => { strata(t, 96); embed(t, FLAT_STONES[i], 0.36); }, shut));

  // ---------- nad samą wodą: ciemno, mokro, u stóp ściany wał mchu ----------
  const IN_WET = [[], [[9, 8, 4, 2.8, "stone"]], [[23, 9, 3, 2.2, "slate"]], [], [[14, 9, 3.6, 2.6, "stone"]]];
  function wet(t, i) {
    strata(t, 128); brush.seam(t); embed(t, IN_WET[i], 0.34);
    const lush = [0.95, 0.35, 0.65, 1, 0.45][i], toe = brush.stairs((x) => 21 - clamp(wave(t, x, 4, 14) * 13 * (x > 3 && x < 28 ? lush : 0.55) + wave(t, x, 15, 15) * 4 - 3, 0, 10));
    for (let x = 0; x < N; x++) {
      for (let y = toe[x], top = y; y < 23; y++) {
        const speck = grain(t, x, y, 14, 12, 12) - 0.5;
        t.put(x, y, top < 21 && (y < 21 || speck > 0) ? LAND.moss : LAND.wet, top < 21 ? (y - top < 2 ? 0.6 : 0.34 - (y - top) * 0.03) + speck * 0.5 : 0.5 + speck * 0.4);
      }
      for (let y = 23; y < N; y++) t.add(x, y, -0.14);
      t.raise(x, toe[x], x, 24, toe[x] < 19 ? VX.FOOT + 1 : VX.FOOT);
    }
  }
  variants("dinoWet", 5).forEach((id, i) => paint(id, (t) => wet(t, i), flat));
  variants("dinoFlatWet", 2).forEach((id, i) => paint(id, (t) => wet(t, i * 2), shut));

  // ==========================================================================
  //  Znaleziska w ścianie
  // ==========================================================================
  // Rzeźba na dużym polu: tone = jasność (0 = nic tu nie ma), out = o ile wystaje, ramp = barwy. Najpierw układamy bryły, potem finish()
  // dodaje światło z lewej góry i cień, a lay() przenosi kawałek pola na obrazek.
  function field(w, h) {
    const tone = new Float32Array(w * h), out = new Uint8Array(w * h), ramp = new Array(w * h).fill(null);
    const F = { w, h, tone, out, ramp, put(x, y, r, v, o) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; tone[i] = Math.max(0.02, v);
      out[i] = o; ramp[i] = r; } };
    const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tone[y * w + x] > 0;
    // gruba kreska z zaokrągleniem: jaśniejsza od strony światła; na końcach mogą być zgrubienia (k0, k1)
    F.bone = (x0, y0, x1, y1, r0, r1, r, v, o, k0 = 0, k1 = 0) => {
      const l = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / l, uy = (y1 - y0) / l, m = Math.max(r0, r1, k0, k1) + 1;
      for (let y = Math.floor(Math.min(y0, y1) - m); y <= Math.max(y0, y1) + m; y++) for (let x = Math.floor(Math.min(x0, x1) - m); x <= Math.max(x0, x1) + m; x++) {
        const q = clamp((x - x0) * ux + (y - y0) * uy, 0, l), dx = x - x0 - ux * q, dy = y - y0 - uy * q, d = Math.hypot(dx, dy), e = q / l;
        const wide = Math.max(lerp(r0, r1, e), k0 && q < k0 * 1.2 ? k0 : 0, k1 && l - q < k1 * 1.2 ? k1 : 0);
        if (d <= wide) F.put(x, y, r, v - (dx * 0.5 + dy * 0.8) / wide * 0.22, o);
      }
    };
    F.blob = (cx, cy, rx, ry, r, v, o, turn = 0) => {
      const c = Math.cos(turn), s = Math.sin(turn), m = Math.max(rx, ry) + 1;
      for (let y = Math.floor(cy - m); y <= cy + m; y++) for (let x = Math.floor(cx - m); x <= cx + m; x++) {
        const dx = x - cx, dy = y - cy, a = (dx * c + dy * s) / rx, b = (dy * c - dx * s) / ry; if (a * a + b * b <= 1) F.put(x, y, r, v - (dx / rx * 0.4 + dy / ry * 0.7) * 0.2, o);
      }
    };
    // krzywa [x, y] przez trzy punkty
    F.arc = (p, q, s, r0, r1, r, v, o) => {
      const many = Math.ceil((Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.hypot(s[0] - q[0], s[1] - q[1])) / 3); let last = p;
      for (let i = 1; i <= many; i++) {
        const e = i / many, x = (1 - e) ** 2 * p[0] + 2 * e * (1 - e) * q[0] + e * e * s[0], y = (1 - e) ** 2 * p[1] + 2 * e * (1 - e) * q[1] + e * e * s[1], a = lerp(r0, r1, e);
        F.bone(last[0], last[1], x, y, a, a, r, v, o); last = [x, y];
      }
    };
    F.finish = () => { const old = tone.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!old[i]) continue;
      if (!has(x, y - 1) || !has(x - 1, y)) tone[i] += 0.14; if (!has(x, y + 1) || !has(x + 1, y)) tone[i] -= 0.22; } return F; };
    // ox, oy = który punkt pola wypada w lewym górnym rogu obrazka; halo = jak ciemna jest ziemia tuż przy bryłach
    F.lay = (t, ox, oy, { halo = 0.26, reach = 4 } = {}) => {
      for (let y = 0; y < t.H; y++) for (let x = 0; x < t.W; x++) {
        const fx = x + ox, fy = y + oy;
        if (has(fx, fy)) { const i = fy * w + fx; t.put(x, y, ramp[i], tone[i] + (hash(fx, fy, 3) - 0.5) * 0.06); continue; }
        let best = 99; for (let j = -reach; j <= reach; j++) for (let k = -reach; k <= reach; k++) if (has(fx + k, fy + j)) best = Math.min(best,
          Math.hypot(k + (k > 0 ? 1 : 0), j + (j > 0 ? 1 : 0)));
        if (best < reach + 1) t.add(x, y, -halo * (1 - (best - 1) / (reach + 1)));
      }
      for (let y = 0; y < t.H; y++) for (let x = 0; x < t.W; x++) if (has(x + ox, y + oy)) t.raise(x, y, x, y, out[(y + oy) * w + x + ox]);
    };
    return F;
  }
  const once = (make) => { let it = null; return () => it || (it = make()); };

  // ---------- szkielet długoszyjego dinozaura, 10 × 3 klocki, idzie w prawo ----------
  const SPINE = [[7, 86], [24, 80], [42, 71], [60, 60], [78, 50], [96, 42], [112, 37], [128, 34], [146, 31], [164, 31], [180, 34], [194, 37], [207, 36], [218, 30], [228, 21], [240, 13], [254, 9],
    [268, 11], [280, 18]];
  const GIRTH = [1.2, 1.7, 2.3, 2.9, 3.5, 4.1, 4.7, 5.2, 5.4, 5.4, 5.2, 4.8, 4.3, 3.9, 3.6, 3.4, 3.2, 3.1, 3];
  const skeleton = once(() => {
    const F = field(320, 96), B = LAND.bone, FAR = 0.34, NEAR = 0.72;
    const along = (u) => { const i = Math.min(SPINE.length - 2, Math.floor(u)), e = u - i;
      return [lerp(SPINE[i][0], SPINE[i + 1][0], e), lerp(SPINE[i][1], SPINE[i + 1][1], e), lerp(GIRTH[i], GIRTH[i + 1], e)]; };
    // nogi: dalsze ciemniejsze; udo, goleń, stopa z palcami
    const leg = (p, v, o, k) => {
      F.bone(...p[1], ...p[2], 2.5 * k, 2.2 * k, B, v - 0.04, o, 3.6 * k, 3.2 * k); F.bone(...p[0], ...p[1], 3 * k, 2.8 * k, B, v, o + 1, 4.6 * k, 4.2 * k);
      const [x, y] = p[2]; F.blob(x + 1, y + 2, 4.4 * k, 2.6 * k, B, v, o);
      for (const [a, b] of [[8, 5], [4, 6.4], [-1, 6.4]]) F.bone(x + 1, y + 2, x + a * k, y + b * k, 1.7 * k, 1.1 * k, B, v + 0.04, o);
    };
    leg([[116, 46], [106, 65], [114, 83]], FAR, 2, 0.82); leg([[196, 50], [207, 67], [200, 83]], FAR, 2, 0.78);
    // żebra: od kręgosłupa łukiem w dół i lekko do tyłu, w środku najdłuższe
    for (let i = 0; i < 9; i++) {
      const x = 137 + i * 6.4, q = Math.sin((i + 1.4) / 10.6 * Math.PI), top = 34 + Math.abs(i - 3) * 0.7, l = 18 + q * 21;
      F.arc([x, top], [x - 7, top + l * 0.55], [x + 5 - i * 0.7, top + l], 1.9, 1.3, B, 0.66, 3);
    }
    // miednica i łopatka
    F.blob(121, 41, 11, 7, B, 0.74, 4, 0.2); F.bone(118, 45, 107, 60, 2.6, 1.6, B, 0.62, 3); F.bone(126, 45, 137, 60, 2.6, 1.8, B, 0.62, 3); F.blob(121, 41, 3, 2.4, LAND.deep, 0.1, 2);
    F.bone(181, 28, 193, 52, 4.4, 3, B, 0.76, 5, 0, 4.6);
    // kręgi, na każdym wyrostek; na ogonie są też od spodu
    for (let u = 0; u < SPINE.length - 1;) {
      const [x, y, r] = along(u), [a, b] = along(Math.min(u + 0.1, SPINE.length - 1.01)), l = Math.hypot(a - x, b - y) || 1, nx = (b - y) / l, ny = -(a - x) / l, back = x > 112 && x < 196,
        high = r * (back ? 2.1 : 1.6);
      F.bone(x, y, x + nx * high - ny * r * 0.3, y + ny * high, r * 0.42, r * 0.3, B, 0.68, 3); if (x < 108) F.bone(x, y, x - nx * r * 1.7, y - ny * r * 1.7, r * 0.34, r * 0.24, B, 0.56, 2);
      F.blob(x, y, r * 0.86, r, B, 0.8, 4 + (r > 4 ? 1 : 0), Math.atan2(b - y, a - x));
      const here = SPINE[Math.floor(u)], next = SPINE[Math.min(SPINE.length - 1, Math.floor(u) + 1)]; u += (r * 1.72 + 1.5) / Math.hypot(next[0] - here[0], next[1] - here[1]);
    }
    leg([[122, 46], [134, 66], [124, 85]], NEAR, 4, 1); leg([[193, 52], [183, 69], [192, 85]], NEAR, 4, 0.92);
    // czaszka patrzy w prawo i trochę w dół: garb z nozdrzami, wielki oczodół, zęby jak grabie, otwarta żuchwa
    F.bone(287, 33, 305, 45, 2.4, 1.9, B, 0.62, 3, 3.4, 2.4); for (let i = 0; i < 5; i++) F.bone(296 + i * 3, 36 + i * 1.7, 295.4 + i * 3, 39.5 + i * 1.8, 0.6, 0.5, B, 0.98, 3);
    F.blob(290, 24, 9.4, 7.6, B, 0.82, 5, 0.3); F.blob(302, 31, 9.6, 5, B, 0.82, 5, 0.45); F.blob(296, 19.6, 5, 3.6, B, 0.9, 5, 0.6);
    for (let i = 0; i < 6; i++) F.bone(297 + i * 2.5, 35 + i * 1.1, 296.6 + i * 2.5, 38.6 + i * 1.2, 0.6, 0.5, B, 1, 4);
    F.finish();
    F.blob(290.5, 25, 3.6, 3.4, LAND.deep, 0.12, 2); F.blob(290, 24.4, 1, 1, LAND.deep, 0.5, 2); F.blob(302, 27.6, 1.8, 1.2, LAND.deep, 0.14, 3, 0.4);
    F.blob(281, 28, 1.8, 2.6, LAND.deep, 0.14, 2);
    return F;
  });
  // Pole ma 10 × 3 klocki, ale w rogach nic nie ma: tam zostają zwykłe warstwy. [klocki pola od, do (x), od, do (y)]
  const BONES = { tail: [0, 3, 1, 3], hips: [3, 7, 0, 3], neck: [7, 10, 0, 2] };
  const bones = Object.fromEntries(Object.entries(BONES).map(([name, [x0, x1, y0, y1]]) => [name, mural("dinoBones" + name, x1 - x0, y1 - y0, (t) => {
    strata(t, 32 + y0 * 32, { calm: 0.7 }); brush.seam(t); skeleton().lay(t, x0 * 32, y0 * 32);
  })]));

  // ---------- gniazdo: jama wysłana liśćmi, cztery jaja; w pękniętym śpi mały dinozaur ----------
  const hollow = (t, cx, cy, rx, ry) => {
    for (let y = Math.floor(cy - ry * 1.2); y <= cy + ry * 1.2; y++) for (let x = Math.floor(cx - rx * 1.15); x <= cx + rx * 1.15; x++) {
      const a = Math.atan2(y - cy, x - cx), d = Math.hypot((x - cx) / rx, (y - cy) / ry) * (1 + 0.05 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 11));
      if (d < 1) t.put(x, y, LAND.deep, 0.1 + (y > cy ? d * 0.16 : 0.04)); else if (d < 1.1) t.add(x, y, y > cy ? 0.16 : -0.14);
    }
  };
  const BABY = ["....eee...............", "...eEEEe..............", "..eEEEEEe.............", ".e.eEe.eEeggggg.......", "...gGGGGGGGGGGgg......", "..gGGGGGGGGGGGGgg.....",
    "..gGGGkkGGGGGGGGGgg...",
    "..gGGkkkkGGGGGGGGGGg..", "..gGGkwkkGGGGGGGGnGgg.", "..gGGkkkkGGGGGGGGGGGg.", "..ggGGkkGGGGGGGGGGGgg.", "..dgGGGGGGGGmmmmmmmgd.", "..ddggGGyyyyyyyyyygd..", "...ddgggyyyyyyyyydd...",
      "....ddggyyyyddddd.....", "....ddggyyyyd.........", "....ddggyyyyd.........", "....ddggyyyyd.........",
    "....ddggyyyyd.........", "....ddggyyyyd.........", "....ddggyyyyd.........", "....ddggyyyyd........."];
  const BABY_INK = { e: [LAND.egg, 0.55], E: [LAND.egg, 0.9], g: [LAND.moss, 0.62], G: [LAND.moss, 0.82], d: [LAND.moss, 0.34], y: [LAND.grass, 0.98], k: [LAND.char, 0.08], w: [LAND.egg, 1],
    n: [LAND.moss, 0.2], m: [LAND.moss, 0.24] };
  const nest = mural("dinoNest", 3, 2, (t) => {
    strata(t, 32); brush.seam(t); hollow(t, 48, 33, 38, 23);
    const F = field(96, 64), egg = (x, y, rx, ry, turn, v, o) => {
      F.blob(x, y, rx, ry, LAND.egg, v, o, turn);
      for (let k = 0; k < 9; k++) { const a = hash(k, x, 5) * 6.3, d = Math.sqrt(hash(k, x, 6)) * 0.72;
        F.blob(x + Math.cos(a) * d * rx, y + Math.sin(a) * d * ry, 1.1 + hash(k, x, 7), 1, LAND.moss, 0.5, o); }
    };
    // liście i gałązki pod jajami
    for (let i = 0; i < 30; i++) { const x = 14 + i * 2.35, y = 53 - Math.sin((x - 12) / 72 * 3.14) * -1.5 + hash(i, 4) * 3, a = -1.57 + (x - 48) * 0.02 + (hash(i, 9) - 0.5) * 1.5;
      F.bone(x, y, x + Math.cos(a) * 8, y + Math.sin(a) * 7, 1.5, 0.7, i % 3 ? LAND.leaf : LAND.grass, 0.35 + hash(i, 8) * 0.4, 2); }
    egg(26, 41, 8.6, 11, -0.24, 0.62, 4); egg(72, 42, 8.4, 10.6, 0.28, 0.6, 4); egg(58, 39, 8.8, 12, 0.06, 0.74, 4);
    // pęknięte jajo: z dolnej połowy skorupki wygląda mały dinozaur, na głowie ma jeszcze jej czubek
    F.blob(40, 44, 9.6, 11, LAND.egg, 0.24, 3);
    for (let y = 43; y <= 55; y++) for (let x = 29; x <= 51; x++) { const d = Math.hypot((x - 40) / 10.4, (y - 44) / 11.6), k = (x + 1) % 6, lip = 45 + (k < 3 ? k : 6 - k);
      if (d <= 1 && y >= lip) F.put(x, y, LAND.egg, 0.86 - (x - 35) * 0.018 - (y - 46) * 0.02, 6); }
    for (let i = 0; i < 26; i++) { const x = 13 + i * 2.8, a = -1.57 + (x - 48) * 0.035 + (hash(i, 19) - 0.5) * 1.2;
      F.bone(x, 57 + hash(i, 14) * 2, x + Math.cos(a) * 7, 56 + Math.sin(a) * 6, 1.5, 0.7, i % 4 ? LAND.leaf : LAND.grass, 0.45 + hash(i, 18) * 0.4, 5); }
    F.finish();
    BABY.forEach((row, j) => [...row].forEach((ch, i) => { const ink = BABY_INK[ch]; if (ink) F.put(30 + i, 24 + j, ink[0], ink[1], 5); }));
    F.lay(t, 0, 0, { halo: 0.1, reach: 2 });
  });

  // ---------- amonity: spirala z żeberkami ----------
  function snail(F, cx, cy, R, o, turn = 0) {
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const r = Math.hypot(x, y); if (r > R) continue;
      const a = Math.atan2(y, x) + turn, coil = (Math.log(r / R + 0.02) / Math.log(0.52) + a / 6.283 + 9) % 1;
      const rib = Math.sin((a * 9 + Math.log(r + 1) * 5) * (R > 14 ? 1.6 : 1.1)) > 0.35 ? -0.16 : 0.04;
      F.put(cx + x, cy + y, LAND.nacre, coil < 0.13 || r < 1.2 ? 0.06 : 0.7 - (x + y * 1.4) / R * 0.17 + rib - (coil > 0.82 ? 0.16 : 0), r > R - 1.4 ? o - 1 : r < R * 0.42 ? o + 1 : o);
    }
  }
  const shells = mural("dinoShells", 3, 2, (t) => {
    strata(t, 32); brush.seam(t); limbs(t, [[70, 0, [[0, 6, 3, 2], [-2, 6, 2, 2]]]]);
    const F = field(96, 64); snail(F, 32, 32, 21, 5, 0.6); snail(F, 70, 42, 13, 4, 2.4); snail(F, 63, 17, 7, 3, 4); F.finish(); F.lay(t, 0, 0);
    embed(t, [[88, 22, 3, 2.2, "slate"], [6, 54, 3.4, 2.4, "stone"]]);
  });

  // ---------- bursztyn wielki jak głowa, a w nim mucha sprzed wieków ----------
  const FLY = ["..w.......w..", ".www.....www.", ".wwww.k.wwww.", "..wwwkkkwww..", "...wwkkkww...", ".....kkk.....", "...kkkkkkk...", "..k..kkk..k..", ".....kkk.....", "...kkkkkkk...",
    "..k...k...k.."];
  const amber = mural("dinoAmber", 2, 2, (t) => {
    strata(t, 32); brush.seam(t);
    const F = field(64, 64), cx = 32, cy = 33;
    for (let y = -21; y <= 21; y++) for (let x = -23; x <= 23; x++) {
      const a = Math.atan2(y, x), d = Math.hypot(x / 21.5, y / 18.5) * (1 + 0.05 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5)); if (d > 1) continue;
      const lit = 0.62 - (x * 0.5 + y * 0.8) / 21 * 0.24 - (d > 0.84 ? 0.24 : 0) + (dust(t, x + 32, y + 32, 5, 4, 90) - 0.5) * 0.16;
      F.put(cx + x, cy + y, LAND.amber, lit, d > 0.86 ? 3 : d > 0.6 ? 5 : 6);
    }
    for (const [x, y, w] of [[19, 22, 5], [18, 24, 3], [25, 19, 6], [44, 46, 4]]) for (let k = 0; k < w; k++) F.put(x + k, y, LAND.amber, 0.99, 6);
    FLY.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") F.put(26 + i, 28 + j, ch === "k" ? LAND.char : LAND.amber, ch === "k" ? 0.42 : 0.94, 6); }));
    for (const [x, y] of [[17, 36], [43, 25], [45, 38], [23, 45]]) { F.put(x, y, LAND.amber, 1, 6); F.put(x + 1, y + 1, LAND.amber, 0.2, 6); }
    F.lay(t, 0, 0, { halo: 0.3 });
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot((x - cx) / 21, (y - cy) / 18); if (d < 0.86) t.shine(x, y, x, y, 0.3); }
    embed(t, [[7, 14, 3, 2.2, "slate"], [57, 56, 3.4, 2.4, "stone"]]);
  });

  // ---------- pod chatą: podkowa, znak, że to już dzisiejsze czasy ----------
  const home = mural("dinoHomeSoil", 2, 2, (t) => {
    strata(t, 32); brush.seam(t); embed(t, [[9, 46, 4, 2.8, "stone"], [56, 12, 3, 2.2, "slate"]]); limbs(t, [[6, 0, [[0, 8, 3, 2], [2, 6, 2, 2]]], [57, 30, [[0, 7, 3, 3], [-2, 8, 2, 2]]]]);
    const F = field(64, 64), at = (a) => [33 + Math.cos(a) * 12.5, 30 + Math.sin(a) * 13.5 * (Math.sin(a) > 0 ? 1.16 : 1)];                     // otwarta u dołu, trochę przekrzywiona
    for (let a = -3.98; a < 0.72; a += 0.06) { const [x, y] = at(a), [u, v] = at(a + 0.06); F.bone(x, y, u, v, 3.4, 3.4, LAND.stone, 0.7, 5); }
    for (const a of [-3.98, 0.72]) { const [x, y] = at(a); F.bone(x - 1.4, y, x + 1.4, y, 3.4, 3.4, LAND.stone, 0.62, 5); }
    F.finish(); for (const a of [-3.7, -3.1, -2.5, -0.64, -0.04, 0.5]) { const [x, y] = at(a); F.blob(x, y, 1.3, 1.3, LAND.char, 0.1, 3); }
    F.lay(t, 0, 0);
  });

  // ---------- zwęglona ziemia wokół lawy (sama lawa jest w dino-cast.js) ----------
  const ember = (t, x, y) => 0.4 + (dust(t, x, y, 4, 4, 1) - 0.5) * 0.5 + (dust(t, x, y, 13, 13, 2) - 0.5) * 0.34;
  function burnt(t, heat) {                                                    // heat(x) = 0..1, jak głęboko w tej kolumnie sięga żar
    side(t, 2);
    for (let x = 0; x < N; x++) {
      const deep = Math.round((9 + wave(t, x, 5, 21) * 10 + wave(t, x, 14, 22) * 4) * heat(x));
      for (let y = 0; y < deep; y++) t.put(x, y, LAND.char, ember(t, x, y) * (0.5 + y / deep * 0.7));
      if (deep) { t.add(x, deep, -0.2); t.add(x, deep + 1, -0.1); }
    }
    for (let i = 0; i < 3; i++) { const x = spot(t, 3, 28); if (heat(x) > 0.7) for (let k = 0, u = x; k < 9; k++) { t.put(u, 3 + k * 1.5, LAND.char, 0.02); t.put(u, 4 + k * 1.5, LAND.char, 0.02);
      u += hash(k, i, t.seed) < 0.4 ? 1 : hash(k, i, t.seed) > 0.6 ? -1 : 0; } }
  }
  paint("dinoBurnt0", (t) => burnt(t, () => 1), flat); paint("dinoBurnt1", (t) => burnt(t, () => 0.85), flat);
  paint("dinoSingeL", (t) => burnt(t, (x) => clamp((x - 15) / 14, 0, 1)), flat); paint("dinoSingeR", (t) => burnt(t, (x) => clamp((17 - x) / 14, 0, 1)), flat);

  // ---------- trawa z góry; kamera widzi ją w dużym skrócie, więc wszystko jest wydłużone wzdłuż osi z ----------
  function turf(t, mid, tufts) {
    t.fill(LAND.grass, (x, y) => mid + (grain(t, x, y, 4, 2, 1) - 0.5) * 0.24 + (grain(t, x, y, 11, 4, 2) - 0.5) * 0.24);
    for (let i = 0; i < tufts; i++) {
      const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N), l = 3 + Math.floor(t.rand() * 5);
      for (let k = 0; k < l; k++) t.add(x, y - k, 0.06 + 0.16 * k / l); t.add(x + 1, y, -0.14); t.add(x + 1, y - 1, -0.12);
    }
  }
  variants("dinoTop", 4).forEach((id) => paint(id, (t) => turf(t, 0.56, 30), flat));
  variants("dinoPath", 5).forEach((id, i) => paint(id, (t) => {                 // ścieżka: jaśniejsza, wydeptana; na co drugim klocku opadły liść albo płaski kamień
    turf(t, 0.82, 14);
    if (i % 2) for (let y = -6; y <= 6; y++) for (let x = -7; x <= 7; x++) {
      const d = Math.abs(x) / 7 + Math.abs(y) / 6.4; if (d > 1.02) continue; const a = 10 + i * 4, b = 9 + i * 4;
      if (i === 1) t.put(a + x, b + y, LAND.sand, Math.abs(x) < 1 ? 0.5 : 0.9 - d * 0.2); else t.put(a + x, b + y, LAND.stone, y > 4 ? 0.3 : 0.92 - (d > 0.8 ? 0.18 : 0));
    }
  }, flat));
  variants("dinoAsh", 2).forEach((id) => paint(id, (t) => {                    // spalona ziemia: płyty z popiołu, między nimi czarne szczeliny
    const { of, edge } = brush.plates(t, 3, 3, 1.6);
    t.fill(LAND.char, (x, y) => {
      const i = y * N + x; if (edge[i] < 1.4) return 0.04;
      return 0.5 + (hash(of[i], t.seed) - 0.5) * 0.24 + (grain(t, x, y, 9, 9, 2) - 0.5) * 0.3 + (edge[i] < 2.6 ? 0.14 : 0);
    });
  }, flat));
  // boki kępek zwiniętych przez krawędź i źdźbła, które przed nimi wiszą
  variants("dinoSod", 3).forEach((id) => paint(id,
    (t) => t.fill(LAND.grass, (x, y) => (y ? 0.84 : 0.99) - y / 13 * 0.56 + (wave(t, x, 16, 1) - 0.5) * 0.3 + (grain(t, x, y, 16, 5, 2) - 0.5) * 0.16), flat));
  variants("dinoEdge", 4).forEach((id) => paint(id, (t) => {
    t.clear();
    for (let x = 0; x < N; x++) if (t.rand() < 0.7) t.put(x, 0, LAND.grass, 0.96);
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(t.rand() * N), l = 4 + Math.floor(t.rand() * t.rand() * 13), lean = t.rand() < 0.5 ? 1 : -1;
      for (let y = 0; y < l; y++) { const u = x + (y > l * 0.6 ? lean : 0); t.put(u, y, LAND.grass, 0.95 - y / l * 0.36); if (y < l * 0.5) t.put(u + 1, y, LAND.grass, 0.7 - y / l * 0.3); }
    }
  }, flat));

  // ---------- platformy: 4 × 1 klocek, trzy różne ----------
  // 0: kawał ziemi z korzeniami, 1: omszały głaz, 2: spękany piaskowiec z odciskiem paproci i muszlą
  const print = (t, x, y, l) => {
    for (let i = 0; i < l; i++) {
      const v = y + Math.round(Math.sin(i / l * 2) * -3); t.put(x + i, v, LAND.clay, 0.12); if (i % 2 === 0 || i >= l - 2) continue;
      for (let k = 1; k <= Math.round((1 - i / l) * 6); k++) for (const s of [-k, k]) t.put(x + i + k * 0.5, v + s, LAND.clay, 0.2);
    }
  };
  const lip = (t, ramp) => {
    for (let x = 0; x < t.W; x++) {
      const d = 5 + Math.floor((drift(t, x, 7, 3) + 0.5) * 4 + (drift(t, x, 15, 4) + 0.5) * 3); for (let y = 0; y < d; y++) t.put(x, y, ramp, 0.6 - y / d * 0.5 + drift(t, x, 15, 6) * 0.3);
      t.add(x, d, -0.32); t.add(x, d + 1, -0.18);
    }
  };
  const shelf = (t, ramp, v, o = 1) => {
    for (let y = 0; y < t.H; y++) for (let x = 0; x < t.W; x++) {
      const lump = (dust(t, x, y, 3, 4, 1) - 0.5) * 0.34 * o + (dust(t, x, y, 9, 9, 2) - 0.5) * 0.24 * o; t.put(x, y, ramp, v + lump - (y > 22 ? (y - 22) * 0.018 : 0));
    }
  };
  const DECKS = [
    (t) => { shelf(t, LAND.humus, 0.56);
      limbs(t, [[20, 4, [[0, 7, 5, 4], [3, 6, 5, 4], [4, 6, 4, 3], [4, 6, 3, 3]]], [62, 4, [[0, 8, 4, 4], [-3, 7, 4, 3], [-3, 8, 3, 3]]], [98, 4, [[0, 9, 5, 4], [2, 8, 4, 4], [3, 7, 3, 3]]]]);
      embed(t, [[46, 18, 5, 3.4, "stone"], [82, 21, 4.4, 3, "slate"], [9, 21, 3.4, 2.4, "stone"], [118, 18, 3.6, 2.6, "slate"]], 0.55); },
    (t) => { shelf(t, LAND.stone, 0.42, 0.7); embed(t, [[17, 18, 14, 10, "stone"], [47, 17, 13, 9.4, "stone"], [80, 18, 15, 10, "stone"], [111, 17, 13, 9.6, "stone"]], 0.52);
      for (const [x, y, rx, ry] of [[32, 12, 7, 4], [62, 25, 8, 4], [97, 11, 8, 4], [6, 26, 6, 4], [122, 27, 6, 4]]) t.blob(x, y, rx, ry, LAND.moss, 0.6, 0.3); },
    (t) => { shelf(t, LAND.sand, 0.44, 0.8); for (let x = 0; x < t.W; x++) for (const [y, n] of [[13, 1], [22, 2]]) { const v = y + Math.round(drift(t, x, 4, 40 + n) * 5);
      t.put(x, v, LAND.clay, 0.5); t.put(x, v + 1, LAND.sand, 0.8); }
      print(t, 12, 19, 30); print(t, 84, 18, 24); const F = field(128, 32); snail(F, 62, 18, 8, 3, 1); F.finish(); F.lay(t, 0, 0); },
  ].map((draw, i) => mural("dinoDeck" + i, 4, 1, (t) => { draw(t); lip(t, LAND.grass); }));
  paint("dinoDeckEnd", (t) => { shelf(t, LAND.humus, 0.5); embed(t, [[17, 18, 5, 3.4, "stone"]]); lip(t, LAND.grass); }, shut);

  // ---------- wycinki: to, co zwisa z krawędzi, i drobne rośliny ----------
  const dot = (t, u, v, ramp, tone) => { if (u >= 0 && u < N && v >= 0 && v < N) t.put(u, v, ramp, tone); };
  // paproć: łukowate pióropusze z jednego miejsca, tylne ciemniejsze; na każdym listki co dwa piksele, coraz krótsze ku końcowi
  const fern = (ramp, fronds) => (t, x, w, h) => {
    const mid = x + (w - 1) / 2;
    fronds.forEach(([side, high, long], i) => {
      const tone = 0.3 + 0.36 * i / fronds.length, steep = Math.abs(side) < 0.25;
      for (let q = 0, last = -9; q <= 1; q += 0.02) {
        const u = Math.round(mid + side * w * 0.5 * q * long), v = Math.round(N - 1 - h * high * Math.sin(Math.min(1, q * 1.05) * 2.1) * (1 - 0.1 * q)), step = steep ? v : u;
        dot(t, u, v, ramp, tone + q * 0.2); if (Math.abs(step - last) < 2 || q < 0.12) continue;
        last = step; const l = Math.max(1, Math.round((1 - q) * 5 + 0.6)), d = side < 0 ? -1 : 1;
        for (let k = 1; k <= l; k++) {
          dot(t, u + (steep ? k : Math.round(k * 0.3) * d), v + (steep ? Math.round(k * 0.4) : k), ramp, tone - 0.06 - k * 0.03 + q * 0.16);
          dot(t, u - (steep ? k : -Math.round(k * 0.5) * d), v - (steep ? -Math.round(k * 0.4) : k * 0.8), ramp, tone + 0.16 - k * 0.02 + q * 0.16);
        }
      }
    });
  };
  const FRONDS = [[[-0.5, 0.96, 0.8], [0.55, 0.9, 0.85], [-0.1, 1, 0.5], [0.95, 0.62, 1], [-0.95, 0.66, 1], [0.3, 0.74, 0.9], [-0.7, 0.42, 0.9], [0.75, 0.36, 0.9]],
    [[0.4, 1, 0.8], [-0.62, 0.8, 0.9], [0.9, 0.7, 1], [-0.95, 0.5, 1], [0.1, 0.72, 0.6], [0.6, 0.38, 0.9], [-0.4, 0.4, 0.8]]];
  FRONDS.forEach((f, i) => brush.sheet("dinoFern" + i, [["dinoFern" + i, 32, 28 - i * 7, fern(LAND.leaf, f)]], { lands: "dino" }));
  // paproć, która zwisa przez krawędź: pióropusze opadają od góry wycinka na boki
  const weep = (ramp, n) => (t, x, w, h) => {
    for (let i = 0; i < n; i++) {
      const side = n > 1 ? i / (n - 1) * 2 - 1 : 0.2, long = h * (1 - Math.abs(side) * 0.3) * spot(t, 0.8, 1), tone = 0.3 + ((i * 0.618) % 1) * 0.34;
      for (let j = 0; j < long; j++) {
        const q = j / long, u = Math.round(x + w / 2 + side * w * 0.44 * Math.sin(q * 1.5)), v = N - h + j; dot(t, u, v, ramp, tone + 0.24);
        if (j % 2) { const l = Math.round((1 - q) * 3.4 + 0.8); for (let k = 1; k <= l; k++) { dot(t, u - k, v + (k >> 1), ramp, tone + 0.12 - k * 0.03);
          dot(t, u + k, v + (k >> 1), ramp, tone - 0.04 - k * 0.03); } }
      }
    }
  };
  // wielki liść z wcięciami (monstera), zwisa na ogonku: środek w (cx, cy)
  const swiss = (ramp, tone) => (t, x, w, h) => {
    const mid = x + w / 2 - 0.5, top = N - h;
    for (let j = 0; j < h; j++) {
      const q = j / h, half = (w / 2 - 0.5) * (q < 0.16 ? 0.5 + q * 3.1 : Math.sqrt(Math.max(0, 1 - ((q - 0.16) / 0.84) ** 1.7)));
      for (let i = -Math.floor(half); i <= half; i++) {
        const a = Math.abs(i), slot = (j + a * 0.7) % 6; if (a > half * 0.42 && slot < 1.4 && j > h * 0.16) continue;
        const vein = a < 1 ? 0.3 : (j + a * 0.7) % 6 > 3 && (j + a * 0.7) % 6 < 4.2 ? 0.14 : 0; dot(t, Math.round(mid + i), top + j, ramp, tone + vein + (i < 0 ? 0.12 : -0.08) - q * 0.16);
      }
    }
  };
  brush.sheet("dinoHang0", [["dinoWeep0", 15, 26, weep(LAND.leaf, 5)], ["dinoWeep1", 15, 17, weep(LAND.leaf, 4)]], { lands: "dino" });
  brush.sheet("dinoHang1", [["dinoSwiss0", 17, 20, swiss(LAND.leaf, 0.5)], ["dinoSwiss1", 13, 15, swiss(LAND.leaf, 0.64)]], { lands: "dino" });
  brush.sheet("dinoBits", [["dinoLow0", 9, 5, brush.tuft(LAND.grass.slice(1, 6), 6)], ["dinoLow1", 6, 4, brush.tuft(LAND.grass.slice(1, 6), 5)],
    ["dinoThread0", 6, 22, brush.strands(LAND.root, 2)], ["dinoThread1", 5, 13, brush.strands(LAND.root, 1)]], { lands: "dino" });
  variants("dinoHem", 2).forEach((id) => paint(id, (t) => brush.hem(t, LAND.leaf, 13), flat));

  // ==========================================================================
  //  Wygląd gruntu (pola opisane w terrain.js)
  // ==========================================================================
  // Co jest w dwóch górnych rzędach ściany (y = 3 i 2), od której kolumny. Reszta to zwykłe warstwy, zawsze parami kolumn od lewej.
  const FINDS = [["nest", nest, 15, 3], ["shells", shells, 24, 3], ["amber", amber, 36, 3], ["home", home, 46, 3], ["tail", bones.tail, 1, 2], ["hips", bones.hips, 4, 3],
    ["neck", bones.neck, 8, 3]];
  const FOUND = new Map(); for (const [, tiles, c, y] of FINDS) tiles.forEach((row, j) => row.forEach((name, i) => FOUND.set(c + i + (y - j) * 100, name)));
  // odmiana warstw (REST) dla każdej pary kolumn od -6 i głazów pod nimi
  const PAIRS = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 0, 2, 1, 0, 2, 1, 0, 2, 0, 0, 2, 0, 2, 1, 0, 2, 1, 0, 1, 2];
  const COURSE = [0, 2, 1, 0, 2, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 0, 2, 1, 2, 0, 1, 2, 0, 2, 1, 2, 0, 1, 2, 0];
  const DECK = { 11: 0, 16: 1, 24: 2, 30: 0, 36: 1 };                          // platforma zaczynająca się w tej kolumnie → jej wygląd
  // Skarpy na końcach krainy (terrain.js, bank). Z lewej ściana dżungli od samego brzegu mapy; z prawej najpierw kolumna ogrodu przy
  // chacie, dalej dżungla: wysokość w połówkach klocka co pół klocka, wiersze od przodu w głąb, znaki od brzegu mapy na zewnątrz
  const BANK = { left: ["07778888", "07788899", "07788999", "77888999", "77889999", "78899999"], right: ["00778888", "00778899", "00778899", "00788999", "00788999", "00788999"] };
  // Co stoi na tylnych rzędach: [rodzaj, x, z, ...]. Zawsze w grupach, a między nimi oddech.
  const DECOR = [
    ["fern", 0.7, -1.9, 0], ["fern", 1.5, -2.2, 1], ["stone", 4.2, -2, 1.1], ["fern", 4.9, -1.7, 1], ["cycad", 8.7, -1.9, 1], ["fern", 9.6, -2.1, 1],
    ["fern", 11.2, -2.2, 0], ["horse", 14.4, -1.8, 5], ["fern", 15.1, -2.2, 1], ["stone", 18.6, -1.9, 0.9], ["fern", 19.3, -2.1, 0],
    ["cycad", 22.5, -2, 0.9], ["fern", 23.4, -1.8, 1], ["horse", 25.6, -2, 6], ["fern", 26.4, -2.3, 0], ["fern", 29.6, -2, 0], ["stone", 30.4, -2.1, 1],
    ["fern", 33.5, -1.9, 1], ["horse", 34.3, -2.1, 5], ["cycad", 37.7, -2, 1], ["fern", 38.6, -2.2, 0], ["stone", 41.6, -1.8, 1.2], ["fern", 42.4, -2.1, 0], ["fern", 43.3, -1.8, 1],
  ];
  // Co zwisa z trawy przed ścianą: [wycinek, x]. W gromadkach, z dala od środka znalezisk
  const OVER = [["dinoWeep0", 0.4], ["dinoSwiss0", 0.75], ["dinoWeep1", 3.1], ["dinoSwiss1", 4.5], ["dinoWeep1", 9.4], ["dinoWeep0", 10.9], ["dinoSwiss0", 11.4], ["dinoSwiss1", 11.75],
    ["dinoWeep0", 14.4], ["dinoSwiss1", 14.9], ["dinoWeep1", 18.4], ["dinoWeep0", 19.2], ["dinoSwiss0", 19.6], ["dinoSwiss0", 22.4], ["dinoWeep0", 22.9], ["dinoWeep1", 26.4], ["dinoSwiss1", 29.4],
    ["dinoWeep0", 30.1], ["dinoSwiss0", 30.6], ["dinoWeep0", 33.4], ["dinoSwiss1", 33.9], ["dinoWeep1", 35.1], ["dinoWeep1", 38.4], ["dinoWeep0", 41.5], ["dinoSwiss0", 42.1], ["dinoWeep1", 42.6],
      ["dinoWeep0", 43.5]];

  // Dla programów karty graficznej: chance(kratka) = stała liczba losowa 0..1 dla każdej kratki; na liczbach całkowitych, więc na każdej karcie taka sama
  const CHANCE = `
float chance( vec2 c ) {
  uvec2 h = uvec2( ivec2( c ) + 8192 ) * uvec2( 1664525u, 22695477u ) + 1013904223u;
  h.x += h.y * 1597334677u; h.y ^= h.x >> 15u; h.y *= 2246822519u; h ^= h >> 13u;
  return float( ( h.x ^ h.y ) & 65535u ) / 65535.0;
}`;

  // Chata w ostatnich kolumnach: x = lewy róg ściany, z = jej przód (tuż za ścieżką), w = szerokość, wall = wysokość ścian, door = [od, do, wysokość], sill = próg
  const HOUSE = { x: 46.06, z: -0.84, w: 2.26, wall: 1.62, door: [0.14, 0.14 + 22 / 32, 1.25], sill: 0.09 }, NEST = [0.52, -0.92];

  function ground(g) {
    const { SIDE, BACK, was, trail, pick, topY, plant, dangle, lump, dome } = g, UNSEEN = { bottom: null, back: null };
    const underBank = (c, z) => z < 0 ? c < 0 || c >= g.cols : c < -1 || c > g.cols;                 // tu na gruncie leży skarpa
    const lava = (c) => c >= 0 && c < g.cols && g.map[g.floorRow - 1][c] === "V";
    const sods = { tuft: ["dinoSod", 3], top: ["dinoTop", 4], blades: ["dinoEdge", 4] }, thin = g.sod({ ...sods, tapers: true }), full = g.sod(sods);
    const sod = (b, p, c, ...rest) => (c === g.cols ? full : thin)(b, p, c, ...rest);               // przy chacie trawa ciągnie się jeszcze kolumnę za mapę
    const deckOf = (c, r) => { while (was(c - 1, r)) c--; return DECK[c] || 0; }, startOf = (c, r) => { while (was(c - 1, r)) c--; return c; };

    function picture(x, y, z, face) {
      const { cols, floorRow } = g, r = g.rows - 1 - y, turn = face === "left" ? 3 : face === "right" ? 5 : 0;
      if (r < floorRow) return face === "top" ? pick("dinoPath", 5, x, y, z) : turn ? "dinoDeckEnd" : DECKS[deckOf(x, r)][0][x - startOf(x, r)];
      const covered = was(x, r - 1, z) || (r === floorRow && underBank(x, z));
      if (face === "top") return covered ? "dinoFlatBody0" : lava(x) ? pick("dinoAsh", 2, x, y, z) : z === 0 && trail(x) ? pick("dinoPath", 5, x, y, z) : pick("dinoTop", 4, x, y, z);
      const next = turn === 3 ? x - 1 : turn ? x + 1 : x;
      if (next < -SIDE || next >= cols + SIDE) return null;                                          // koniec gruntu daleko poza kadrem
      if (was(next, r, turn ? z : z + 1)) return "dinoFlatBody0";                                      // ściana między dwoma klockami: nigdy jej nie widać, bo nikt tu nie kopie
      if (turn && covered && y > 1) return "dinoFlatBody" + (3 - y & 1);
      if (turn) return pick(!covered ? "dinoFlatSide" : y ? "dinoFlatStones" : "dinoFlatWet", 2, x, y, z, turn);
      if (!covered) return lava(x) ? "dinoBurnt" + (lava(x + 1) ? 0 : 1) : lava(x + 1) ? "dinoSingeL" : lava(x - 1) ? "dinoSingeR" : pick("dinoSide", 6, x, y, z);
      if (y > 3) return "dinoFlatBody0";                                                               // tylko pod skarpą na końcu krainy
      const found = FOUND.get(x + y * 100); if (found) return found;
      const i = x + 6 >> 1, part = x + 6 & 1;
      return y > 1 ? REST[PAIRS[i]][3 - y][part] : y ? STONES[COURSE[i]][0][part] : pick("dinoWet", 5, x, y, z);
    }

    // Spód platformy: grudy tego samego, z czego jest zrobiona, i zwisające korzenie. W przejściu na jeden klocek wystają tylko ich
    // końce, żeby nie wisiały bohaterowi przed twarzą
    const CLUMP = ["dinoDeckEnd", "dinoFlatStones0", "dinoFlatBody1"];
    function under(b, p, c, y) {
      if (lava(c) && y < g.floorY + 2) return;                                                       // nad lawą wszystko się wypaliło
      const rnd = (i) => hash(c, y, 3, i), low = y < g.floorY + 2, kind = deckOf(c, g.rows - 1 - y);
      for (let i = 0; i < 3; i++) if (rnd(i) < 0.9) lump(b, c + 0.2 + i * 0.3 + (rnd(i + 4) - 0.5) * 0.15, y + (i + c % 2 * 3) * 0.006, 0.1 + (rnd(i + 8) - 0.5) * 0.35,
        7 + Math.floor(rnd(i + 12) * 7),
        3 + Math.floor(rnd(i + 16) * 5), 9, CLUMP[kind], { hang: true, ao: [0.85, 0.55] });
      for (let i = 0; i < 2; i++) dangle(p, "dinoThread" + (rnd(i + 20) < 0.5 ? 0 : 1), c + 0.22 + i * 0.48 + (rnd(i + 24) - 0.5) * 0.2, y + (low ? 0.26 : 0.02), 0.352 - i * 0.24);
      if (!low && rnd(40) < 0.55) dangle(p, "dinoWeep1", c + 0.3 + rnd(41) * 0.4, y + 0.12, 0.42);
    }
    // niskie kępki na przednim brzegu: zasłaniają najwyżej racice
    function top(b, p, c, y) {
      for (let i = 0, many = Math.floor(hash(c, y, 1, 50) * 2.6); i < many; i++) plant(p, "dinoLow" + Math.floor(hash(c, y, i, 52) * 2), c + 0.15 + hash(c, y, i, 53) * 0.7, y + 1,
        0.42 + hash(c, y, i, 54) * 0.07, { flip: i % 2 > 0, sway: 0.3 });
    }

    // ---------- tylne rzędy ----------
    const decor = {
      fern: (b, p, x, y, z, i) => plant(p, "dinoFern" + i, x, y - 0.03, z, { turn: (hash(x * 10, 5) - 0.5) * 0.5, flip: hash(x * 10, 6) < 0.5, sway: 0.5 }),
      stone(b, p, x, y, z, s) { dome(b, x, y - 0.05, z, 22 * s, 13 * s, "dinoSlab", "dinoTop1"); dome(b, x + 0.42 * s, y - 0.06, z + 0.16, 12 * s, 7 * s, "dinoSlab"); },
      // sagowiec: beczułkowaty pień i korona pióropuszy
      cycad(b, p, x, y, z, s) {
        VX.shapes.round(b, x, z, 0.2 * s, y - 0.1, y + 0.2 * s, "dinoBark0", { under: false }); VX.shapes.round(b, x, z, 0.16 * s, y + 0.2 * s, y + 0.42 * s, "dinoBark0", { under: false });
        for (let i = 0; i < 5; i++) plant(p, "dinoCrown", x + (i - 2) * 0.05, y + 0.36 * s, z + 0.06 - Math.abs(i - 2) * 0.05, { turn: (i - 2) * 0.62, flip: i % 2 > 0, sway: 0.4 });
      },
      horse(b, p, x, y, z, many) { for (let i = 0; i < many; i++) plant(p, "dinoHorse" + (hash(x * 9, i, 4) < 0.5 ? 0 : 1), x + (i - many / 2) * 0.17 + hash(i, x, 5) * 0.1, y - 0.02,
        z - hash(i, x * 3, 6) * 0.4, { sway: 0.5, flip: i % 2 > 0 }); },
    };
    // liana z góry obrazu: skręcony sznur z odcinków po klocku, przesuniętych o piksel, a na nim gdzieniegdzie liście
    function liana(b, p, x, y, z) {
      b.box(x - 0.11, y - 0.24, z - 0.1, x + 0.11, y, -0.5, "dinoRope");                                // węzeł na tylnej krawędzi platformy
      for (let h = y - 0.2, i = 0; h < g.floorY + ROOF; i++) {
        const dx = Math.round(Math.sin(i * 1.7 + x) * 1.5) * PX, w = 2 * PX, long = h < g.floorY + EDGE ? 1.25 : 5;
        b.box(x + dx - w, h, z - w, x + dx + w, h + long + 0.05, z + w, { all: "dinoRope", ...UNSEEN });
        if (h > y + 1.4 && hash(x * 8, i, 3) < 0.6) dangle(p, hash(x, i, 4) < 0.5 ? "dinoSwiss1" : "dinoWeep1", x + dx + (i % 2 ? 0.12 : -0.12), h + 0.8, z + 0.07);
        h += long;
      }
    }

    // ---------- chata (jej drzwi, zegary i okno w czasie: dinoHome) ----------
    function cottage(b, p) {
      const { x: X, z: Z, w, wall, door: [d0, d1, high], sill } = HOUSE, F = g.floorY, box = (x0, y0, z0, x1, y1, z1, skin, o) => b.box(X + x0, F + y0, Z + z0, X + x1, F + y1, Z + z1, skin, o);
      const lime = (x0, y0) => ({ all: ["dinoLime", x0, y0], back: null, bottom: null }), shadow = { ao: [0.62, 1] };
      // ściany z otworem na drzwi, kamienna podmurówka, próg
      box(0, 0, -1.6, d0, wall, 0, lime(0, 0), shadow); box(d1, 0, -1.6, w, wall, 0, lime(d1, 0), shadow); box(d0, sill + high, -1.6, d1, wall, 0, lime(d0, 0), { ao: [0.62, 0.8] });
      box(-0.04, 0, -1.6, d0 - 0.06, 0.16, 0.04, { all: "dinoSlab", back: null }); box(d1 + 0.06, 0, -1.6, w + 0.04, 0.16, 0.04, { all: ["dinoSlab", 0.4, 0], back: null });
      box(d0 - 0.1, 0, -0.1, d1 + 0.1, sill, 0.2, { all: "dinoSlab", back: null }, { tint: [1.2, 1.14, 1.06] });
      // wnętrze: widać je dopiero przez otwarte drzwi
      box(d0, sill, -0.95, d1, sill + 0.02, 0, "dinoStalk", { tint: [1.5, 1.2, 0.9] }); box(d0, sill, -0.97, d1, sill + 1, -0.93, { front: ["dinoHearth", 0, 0] }, { glow: 0.7 });
      box(d0, sill + 1, -0.97, d1, sill + high, -0.93, { front: ["dinoHearth", 0, 0.6] }, { glow: 0.5 });
      for (const [x0, x1, face] of [[d0 - 0.02, d0 + 0.005, "right"], [d1 - 0.005, d1 + 0.02, "left"]]) box(x0, sill, -0.95, x1, sill + high, -0.1, { [face]: ["dinoHearth", 0, 0] },
        { glow: 0.2 });
      // niebieskie obramowanie drzwi, okno z okiennicami, skrzynka z pelargoniami
      const blue = { all: ["dinoPane", 0, 0.82], back: null };
      box(d0 - 0.07, sill, 0, d0, sill + high + 0.07, 0.05, blue); box(d1, sill, 0, d1 + 0.07, sill + high + 0.07, 0.05, blue);
      box(d0 - 0.07, sill + high, 0, d1 + 0.07, sill + high + 0.08, 0.055, blue);
      const u = 1.27, v = 0.56, n = 20 * PX, m = 10 * PX;
      box(u, v, 0, u + n, v + n, 0.04, { all: ["dinoPane", 0, 0], back: null });
      for (const x of [u - m - 0.01, u + n + 0.01]) box(x, v, 0, x + m, v + n, 0.07, { all: ["dinoPane", 22 * PX, 0], back: null });
      box(u - 0.03, v - 0.13, 0, u + n + 0.03, v - 0.01, 0.17, { all: ["dinoPane", 0, 0.8], back: null }); plant(p, "dinoPots", X + u + n / 2, F + v - 0.04, Z + 0.13, { sway: 0.1 });
      plant(p, "dinoPots", X + u + n / 2, F + v - 0.05, Z + 0.19, { sway: 0.1, flip: true });
      // Strzecha: warstwy po cztery piksele, każda trochę węższa, czterospadowa; na kalenicy skrzyżowane kołki
      const E = 0.125, many = 11, at = (j) => [-0.2 + j * 0.052, wall - 0.12 + j * E, 0.2 - j * 0.096, w + 0.2 - j * 0.052, -1.8 + j * 0.096];
      for (let j = 0; j < many; j++) { const [x0, y, z1, x1, z0] = at(j); box(x0, y, z0, x1, y + E, z1, { all: ["dinoThatch", (j * 0.37) % 1, y], back: null }, { ao: [1, j ? 0.86 : 0.6] }); }
      const [r0, ry, rz, r1] = at(many); box(r0 - 0.02, ry - 0.04, rz - 0.3, r1 + 0.02, ry + 0.1, rz + 0.06, { all: ["dinoThatch", 0.2, 0.1], back: null }, { tint: [0.82, 0.78, 0.72] });
      for (let x = r0 + 0.12, i = 0; x < r1; x += 0.24, i++) for (const s of [-1, 1]) { const q = b.m;
        b.transform(new THREE.Matrix4().makeRotationZ(s * 0.5).setPosition(X + x, F + ry + 0.06, Z + rz + 0.06 + s * 0.012));
        b.box(-0.022, -0.14, -0.02, 0.022, 0.14, 0.02, "dinoStalk", { tint: [1.5, 1.35, 1.1] }); b.transform(q); }
      // komin i gniazdo bocianów na kalenicy (bocian: dinoHome)
      box(1.62, 1.9, -1.05, 1.96, 3.02, -0.71, { all: ["dinoLime", 0.3, 0], back: null });
      for (const [e, y0, y1] of [[0.03, 2.98, 3.1], [0.06, 3.1, 3.2]]) box(1.62 - e, y0, -1.05 - e, 1.96 + e, y1, -0.71 + e, "dinoBrick");
      for (const [e, y0, y1] of [[0.2, 0, 0.07], [0.27, 0.07, 0.15]]) VX.shapes.round(b, X + NEST[0], Z + NEST[1], e, F + ry + y0 + 0.06, F + ry + y1 + 0.06, "dinoStalk", { tint: [1.2, 1, 0.8] });
      // ogródek z prawej: płotek, słoneczniki i malwy
      for (let i = 0, x = w + 0.1; x < 3.4; i++, x += 0.15) box(x, 0, 0.12, x + 0.09, 0.46 + (i % 2) * 0.04, 0.16, { all: ["dinoPicket", i * 0.13, 0], back: null });
      for (const y of [0.14, 0.33]) box(w + 0.06, y, 0.08, 3.4, y + 0.06, 0.12, { all: ["dinoPicket", 0, y], back: null }, { tint: [0.9, 0.9, 0.92] });
      for (const [cut, x, z, s] of [["dinoSun0", w + 0.26, -0.12, 1], ["dinoSun1", w + 0.5, 0.02, 0], ["dinoSun0", w + 0.76, -0.2, 1], ["dinoMallow", w + 0.95, -0.02, 0],
        ["dinoSun1", 1.02, 0.1, 0], ["dinoMallow", w - 0.12, 0.09, 0]]) plant(p, cut, X + x, F - 0.02 + s * 0.18, Z + z, { sway: 0.3, flip: s > 0 });
    }

    const SLOPE = {
      heights: BANK, top: ["dinoTop", 4], side: ["dinoSide", 6], body: ["dinoFlatBody", 2], flatSide: ["dinoFlatSide", 2], blades: ["dinoEdge", 4],
      grow: (p, x, y, z, n, i, k) => { if (hash(i, k, n, 15) < 0.55) plant(p, "dinoFern" + (n ? 1 : 0), x, y, z, { flip: n > 0, sway: 0.4 }); },
    };
    function still(b, p) {
      const { rows, cols } = g;
      for (let c = -SIDE; c < cols + SIDE; c++) for (let z = -1; z >= -BACK; z--) {
        const y = topY(c, z) - 1, r = rows - 1 - y;
        if (y < 0 || underBank(c, z)) continue;
        if (!was(c - 1, r, z)) sod(b, p, c, y, z, "left"); if (!was(c + 1, r, z)) sod(b, p, c, y, z, "right");
        if (lava(c)) continue;
        const rich = smoothstep(0.35, 0.7, noise(c * 0.45, 3, 77));
        for (const [at, high] of z === -1 ? [[-0.66, 4], [-1.24, 5 + rich * 6]] : [[-1.66, 5 + rich * 8], [-2.3, 7 + rich * 9]]) {
          if (at === -0.66 && c === Math.floor(HOUSE.x)) continue;                 // przed drzwiami chaty trawa jest wydeptana
          const H = Math.round(high) * PX, tile = VX.tex.layer(pick("dinoHem", 2, c, y, z, Math.floor(-at * 4)));
          p.quad([[c, y + 1, at], [c + 1, y + 1, at], [c + 1, y + 1 + H, at], [c, y + 1 + H, at]], [0, 0.8, 0.6], [[0, 0], [1, 0], [1, H], [0, H]], tile,
            { ao: [0.7, 0.7, 1, 1], wave: [0, 0, 0.25, 0.25] });
        }
      }
      for (const [kind, x, z, ...more] of DECOR) decor[kind](b, p, x, topY(Math.floor(x), z > -1.5 ? -1 : -2), z, ...more);
      for (const [cut, x] of OVER) dangle(p, cut, x, g.floorY + 0.06 + hash(x * 9, 3) * 0.06, 0.66 + hash(x * 9, 4) * 0.05);
      for (let r = 0; r < g.floorRow; r++) for (let c = 0; c < cols; c++) if (was(c, r) && !was(c - 1, r)) {
        let e = c; while (was(e, r)) e++; const y = rows - r;
        liana(b, p, c + 0.34, y - 0.04, -0.7); liana(b, p, e - 0.34, y - 0.04, -0.7);
      }
      g.bank(b, p, -1, SLOPE); g.bank(b, p, 1, SLOPE); cottage(b, p);
    }
    return { picture, edge: sod, top, under, still, mass: underBank, lawn: (c, r) => !(r === g.floorRow && lava(c)), lift: true };
  }

  // ---------- chata: bielona ściana, strzecha, niebieska stolarka, ogródek ----------
  const HUT = brush.ramps({
    lime:   ["#a9a7ae", "#c4c0c0", "#dad5cf", "#ebe6dc", "#f7f3e8", "#fffdf4"],
    thatch: ["#6b5434", "#8a6c40", "#a88650", "#c4a163", "#dcbd7e", "#f0d99f"],
    blue:   ["#1c4a86", "#2a62a8", "#3f7dc6", "#629de0", "#94c3f2", "#cbe5fc"],
    glass:  ["#2f4358", "#48627a", "#6b8ba3", "#9dbccb", "#dcecea"],
    brick:  ["#6e3328", "#8e4333", "#ab5740", "#c67355", "#dd9a78"],
    wood:   ["#a59f94", "#c2bdb0", "#dbd7ca", "#efece0", "#fffef5"],
    cotton: ["#c9ced6", "#e4e6e6", "#f8f8f2", "#ffffff"],
    sun:    ["#a8650f", "#d48f14", "#f3b71f", "#ffd84a", "#fff09a"],
    seed:   ["#3a2316", "#573822", "#7a5230"],
    stalk:  ["#2f6a34", "#458a3c", "#63a746", "#8cc658"],
    pink:   ["#a83a62", "#d25a80", "#f0859f", "#ffc0c8"],
    fire:   ["#c8752a", "#eba23c", "#ffcb5e", "#ffe596", "#fff7d2"],
  });
  paint("dinoLime", (t) => t.fill(HUT.lime, (x, y) => 0.72 + (grain(t, x, y, 5, 7, 1) - 0.5) * 0.22 + (grain(t, x, y, 14, 9, 2) - 0.5) * 0.12), flat);
  // strzecha: długie źdźbła ułożone w dół
  paint("dinoThatch", (t) => {
    t.fill(HUT.thatch, (x, y) => 0.56 + (grain(t, x, y, 6, 4, 1) - 0.5) * 0.2 + (hash(x, 9) - 0.5) * 0.3 );
    for (let i = 0; i < 70; i++) { const x = t.rand() * N, y = t.rand() * N, l = 7 + t.rand() * 12, v = 0.32 + t.rand() * 0.52; for (let k = 0; k < l; k++) t.put(x, y + k, HUT.thatch, v); }
  }, flat);
  // Jeden obrazek na okno 20 × 20 (lewy dolny róg), okiennicę 10 × 20 (prawy dolny) i górę drzwi 22 × 8 (lewy górny)
  const boards = (t, x0, y0, x1, y1, w) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = (x - x0) % w;
    t.put(x, y, HUT.blue, (k === w - 1 ? 0.22 : k === 0 ? 0.72 : 0.54) + (hash(x, y >> 2, 4) - 0.5) * 0.1); } };
  paint("dinoPane", (t) => {
    t.fill(HUT.blue, 0.3); t.rect(0, 12, 19, 31, HUT.blue, (x, y) => x === 0 || y === 12 ? 0.92 : x === 19 || y === 31 ? 0.3 : 0.66);
    t.rect(2, 14, 17, 29, HUT.glass, (x, y) => (x + y) % 15 < 4 ? 0.74 : 0.4 - (y - 14) * 0.012);
    for (let y = 14; y < 28; y++) { const w = y < 20 ? 5 - (y - 14 >> 1) : 2 + (y - 20 >> 1);
      for (let k = 0; k < w; k++) { t.put(2 + k, y, HUT.cotton, k % 2 ? 0.45 : 0.85); t.put(17 - k, y, HUT.cotton, k % 2 ? 0.45 : 0.8); } }
    t.rect(9, 13, 10, 30, HUT.blue, (x) => x === 9 ? 0.8 : 0.5); t.rect(1, 20, 18, 21, HUT.blue, (x, y) => y === 20 ? 0.8 : 0.45);
    boards(t, 22, 12, 31, 31, 5); for (const y of [15, 28]) t.rect(22, y, 31, y + 1, HUT.blue, (x, b) => b === y ? 0.9 : 0.4);
    brush.stamp(t, 24, 19, [".w.w.", "wwwww", "wwwww", ".www.", "..w.."], { w: "#f4faff" });
    boards(t, 0, 0, 21, 7, 6); t.rect(0, 0, 21, 0, HUT.blue, 0.9); t.rect(3, 3, 18, 7, HUT.glass, (x, y) => (x + y) % 9 < 3 ? 0.8 : 0.42); t.rect(10, 3, 11, 7, HUT.blue, 0.75);
  }, flat);
  // drzwi od progu na wysokość klocka: deski, dwie listwy, żelazna klamka, kocia dziura
  paint("dinoDoor", (t) => {
    boards(t, 0, 0, 31, 31, 6); t.rect(3, 0, 18, 3, HUT.glass, (x, y) => (x + y) % 9 < 3 ? 0.8 : 0.4); t.rect(10, 0, 11, 3, HUT.blue, 0.75);
    for (const y of [6, 25]) t.rect(0, y, 21, y + 2, HUT.blue, (x, b) => b === y ? 0.95 : b === y + 2 ? 0.24 : 0.7);
    for (let i = 0; i < 15; i++) { t.put(3 + i, 23 - i, HUT.blue, 0.94); t.put(4 + i, 23 - i, HUT.blue, 0.7); t.put(5 + i, 23 - i, HUT.blue, 0.28); }
    t.rect(17, 15, 18, 18, LAND.char, 0.3); t.rect(15, 15, 18, 15, LAND.char, 0.5);
  }, flat);
  paint("dinoBrick", (t) => t.fill(HUT.brick,
    (x, y) => { const r = y >> 2, k = (x + (r % 2) * 4) % 8; return y % 4 === 3 || k === 7 ? 0.98 : 0.44 + (hash((x + (r % 2) * 4) >> 3, r, 2) - 0.5) * 0.4; }), flat);
  paint("dinoPicket", (t) => t.fill(HUT.wood, (x, y) => 0.7 + (grain(t, x, y, 13, 2, 1) - 0.5) * 0.4), flat);
  // w środku: ciepłe światło od pieca, a na półce kubek
  paint("dinoHearth", (t) => {
    t.fill(HUT.fire, (x, y) => 0.98 - Math.hypot(x - 11, y - 20) * 0.03); t.rect(0, 9, 21, 10, HUT.seed, 0.9);
    brush.stamp(t, 4, 5, ["rrrr.", "rwrrr", "rrrr."], { r: "#c0453a", w: "#ffffff" }); brush.stamp(t, 13, 4, ["bbbb", "bwwb", "bbbb", "bbbb"], { b: "#3f7dc6", w: "#ffffff" });
  }, flat);
  // słonecznik: tall = wysokość łodygi, r = promień kwiatu
  const sunflower = (r) => (t, x, w, h) => {
    const cx = x + (w >> 1), cy = N - h + r;
    for (let y = cy; y < N; y++) { t.put(cx, y, HUT.stalk, 0.8); t.put(cx + 1, y, HUT.stalk, 0.4); }
    for (const [side, y, v] of [[-1, N - Math.round(h * 0.34), 0.8], [1, N - Math.round(h * 0.5), 0.6], [1, N - 4, 0.55]]) for (let k = 1; k < w / 2 - 1; k++) {
      for (let j = 0; j < (k < 3 ? 2 : 3); j++) t.put(cx + side * k, y - (k > 3 ? 1 : 0) + j - (k >> 1) + 1, HUT.stalk, v - j * 0.2);
    }
    for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283;
      for (let s = r * 0.45; s < r + 0.4; s += 0.4) { t.put(cx + Math.cos(a) * s, cy + Math.sin(a) * s, HUT.sun, 0.86 - Math.sin(a) * 0.22 - s * 0.02);
        if (s < r * 0.8) t.put(cx + 0.8 + Math.cos(a) * s, cy + Math.sin(a) * s, HUT.sun, 0.6 - Math.sin(a) * 0.2); } }
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j < (r * 0.56) ** 2) t.put(cx + i, cy + j, HUT.seed, (i + j) % 2 ? 0.75 : 0.25 - (i + j) * 0.03);
  };
  // malwa: różowe kwiaty jeden nad drugim; pelargonie w skrzynce
  const mallow = (t, x, w, h) => {
    const cx = x + (w >> 1); for (let y = N - h + 1; y < N; y++) t.put(cx, y, HUT.stalk, 0.5);
    for (const [dx, y, v] of [[-2, 3, 0.6], [3, 5, 0.5], [-3, 9, 0.7]]) t.blob(cx + dx, N - y, 2.6, 1.8, HUT.stalk, v, 0, 0);
    for (const [dx, y, r] of [[-1, 12, 2.4], [2, 16, 2.4], [-1, 20, 2.1], [1, 24, 1.7], [0, 27, 1.2]]) if (y < h) { t.blob(cx + dx, N - y, r, r, HUT.pink, 0.5, 0, 0);
      t.blob(cx + dx - 0.6, N - y - 0.6, r - 0.9, r - 0.9, HUT.pink, 0.9, 0, 0); t.put(cx + dx, N - y, HUT.sun, 0.8); }
  };
  const pots = (t, x, w, h) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const r = hash(i >> 1, j >> 1, 77);
    if (j > h - 3 || hash(i, j, 78) < 0.8) t.put(x + i, N - 1 - j, j > 1 && r < 0.45 ? HUT.pink : HUT.stalk, j > 1 && r < 0.45 ? 0.3 + r * 1.4 : 0.25 + r * 0.7); } };
  brush.sheet("dinoGarden", [["dinoSun0", 15, 31, sunflower(7)], ["dinoMallow", 9, 29, mallow]], { lands: "dino" });
  brush.sheet("dinoGarden1", [["dinoSun1", 11, 23, sunflower(5)], ["dinoPots", 19, 6, pots]], { lands: "dino" });
  // dwie tarcze zegarów po 16 pikseli: mosiężny brzeg, biała emalia, kreski godzin
  paint("dinoDial", (t) => {
    t.fill(LAND.amber, 0.5);
    for (let k = 0; k < 2; k++) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) / 6.2831853 * 12 + 12.5, hour = Math.abs(a % 1 - 0.5) < 0.17, big = Math.floor(a) % 3 === 0;
      if (d > 6.4) t.put(k * 16 + x, y, LAND.amber, 0.58 - (dx + dy) * 0.045);
      else t.put(k * 16 + x, y, hour && d > (big ? 4.2 : 5.2) ? LAND.char : HUT.cotton, hour && d > (big ? 4.2 : 5.2) ? 0.2 : 0.95 - d * 0.03);
    }
  }, flat);

  // ==========================================================================
  //  Obrazki dżungli
  // ==========================================================================
  const TREE = brush.ramps({
    floor: ["#17453b", "#205643", "#2b684a", "#3b7c50", "#549156", "#78a95f"],
    glade: ["#2a6446", "#39784b", "#4e8d50", "#6ca558", "#94bd63", "#c2d880"],
    mound: ["#2a2c2a", "#3a3b32", "#4c4a3a", "#625c45", "#7b7053"],
    cliff: ["#14272a", "#1b3334", "#24403e", "#2f4e48", "#3e5f53"],
    bark:  ["#1c211f", "#2a2f29", "#3b3d31", "#50503c", "#686549", "#85805b"],
    frond: ["#0f3a33", "#17503c", "#236745", "#37814b", "#5a9d50", "#8aba5b", "#bdd672"],
    far:   ["#447564", "#52846d", "#639477", "#77a380", "#8fb48d", "#a9c49b"],
    rock:  ["#5d6a68", "#707c76", "#858e85", "#9ca196", "#b5b6a8", "#cfcbba"],
    rope:  ["#2c2a1c", "#454126", "#625c33", "#837b45", "#a69c5e"],
    hide:  ["#1f4a52", "#2c5c62", "#3d7072", "#558780", "#74a08c", "#9dbd98"],
  });
  // Mech dna dżungli. Kamera widzi go w wielkim skrócie, więc poduszki są na obrazku wydłużone w głąb (w pionie)
  const cushions = (t, ramp, mid, k = 1) => {
    t.fill(ramp, (x, y) => mid + (grain(t, x, y, 5, 1, 1) - 0.5) * 0.36 * k + (grain(t, x, y, 11, 2, 2) - 0.5) * 0.18 * k);
    for (let i = 0; i < 7 * k; i++) { const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N);
      for (let j = 0; j < 9; j++) { t.add(x, y + j, 0.14); t.add(x + 1, y + j, 0.14); t.add(x + 2, y + j, -0.12); } }
  };
  variants("dinoFloor", 2).forEach((id) => paint(id, (t) => cushions(t, TREE.floor, 0.44), flat));
  paint("dinoGlade", (t) => cushions(t, TREE.glade, 0.42), flat);
  paint("dinoPlain", (t) => t.fill(TREE.far, (x, y) => 0.45 + (grain(t, x, y, 2, 1, 1) - 0.5) * 0.3), flat);           // daleko w dolinie: gładko
  paint("dinoMound", (t) => {                                                    // skarpa stopnia: mech zwisa z niej prawie do połowy
    brush.soil(t, TREE.mound, 0.4); brush.root(t, LAND.root, spot(t, 6, 24), 14, 9, 1);
    for (let x = 0; x < N; x++) {
      const d = 13 + Math.floor(wave(t, x, 6, 1) * 6 + wave(t, x, 14, 2) * 5); t.add(x, d, -0.2);
      for (let y = 0; y < d; y++) t.put(x, y, TREE.floor, 0.78 - y / d * 0.6 + (wave(t, x, 16, 3) - 0.5) * 0.26);
    }
  }, flat);
  // urwisko za dołami: ciemna, mokra skała w pionowych słupach; nic w niej nie biegnie w poprzek, więc nie wygląda na schodki
  variants("dinoCliff", 2).forEach((id) => paint(id, (t) => {
    t.fill(TREE.cliff, (x, y) => 0.5 + (grain(t, x, y, 5, 1, 1) - 0.5) * 0.6 + (grain(t, x, y, 14, 1, 2) - 0.5) * 0.24);
    for (let i = 0; i < 3; i++) { const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N), l = spot(t, 12, 26); for (let k = 0; k < l; k++) t.add(x, y + k, -0.2); }
  }, flat));
  // kora olbrzymów: długie pionowe bruzdy różnej głębokości; osobny obrazek to gruby mech, który kładzie się na garbach pnia
  variants("dinoBark", 2).forEach((id) => paint(id, (t) => {
    t.fill(TREE.bark, (x, y) => 0.5 + (grain(t, x, y, 6, 1, 1) - 0.5) * 0.44 + (grain(t, x, y, 13, 2, 2) - 0.5) * 0.4);
    for (let i = 0; i < 4; i++) { let x = Math.floor(t.rand() * N); const y = Math.floor(t.rand() * N), l = 14 + t.rand() * 16;
      for (let k = 0; k < l; k++) { t.add(x, y + k, -0.36); t.add(x + 1, y + k, -0.18); t.add(x + 2, y + k, 0.14); if (hash(k, i, t.seed) < 0.16) x += 1; } }
  }, flat));
  paint("dinoBarkMoss", (t) => t.fill(LAND.moss, (x, y) => 0.36 + (grain(t, x, y, 6, 5, 1) - 0.5) * 0.44 + (grain(t, x, y, 15, 15, 2) - 0.5) * 0.34), flat);
  // pień palmy: blizny po liściach
  paint("dinoStalk", (t) => t.fill(TREE.bark, (x, y) => [0.98, 0.84, 0.72, 0.6, 0.5, 0.42, 0.3, 0.14][y & 7] + (grain(t, x, y, 9, 9, 1) - 0.5) * 0.3), flat);
  paint("dinoSlab", (t) => t.fill(LAND.stone, (x, y) => 0.46 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.5 + (grain(t, x, y, 14, 14, 2) - 0.5) * 0.16), flat);
  paint("dinoRope", (t) => t.fill(TREE.rope, (x, y) => [0.86, 0.6, 0.42, 0.24][(x + y) & 3] + (hash(x >> 1, y >> 1, 7) - 0.5) * 0.2), flat);
  // korony drzew na dalekich wzgórzach: pęki oświetlone z lewej góry
  paint("dinoHill", (t) => { brush.leaves(t, TREE.far); for (let i = 0; i < t.v.length; i++) t.v[i] = 0.5 + (t.v[i] - 0.5) * 0.55; }, flat);

  // ---------- liście i pióropusze ----------
  // Liść palmy, 3 × 1 klocek: nerw środkiem, od niego gęste, skośne listki, u nasady dłuższe. Kładzie go się w kilku odcinkach, które się gną.
  const frond = mural("dinoFrond", 3, 1, (t) => {
    t.clear();
    for (let x = 0; x < 96; x++) {
      const q = x / 95, long = Math.round((q < 0.12 ? 3 + q * 90 : 14.4 * (1 - ((q - 0.12) / 0.88) ** 2.2)) + (hash(x, 3) - 0.5) * 3);
      for (const side of [-1, 1]) for (let k = 0; k <= long; k++) {
        const u = x - Math.round(k * 0.55), v = 15 + side * k; if (u < 0 || (x + (side > 0 ? 1 : 0)) % 3 === 2) continue;
        t.put(u, v, TREE.frond, (side < 0 ? 0.7 : 0.42) + (x % 3 ? 0 : 0.12) - k / 18 * 0.24 + (k > long - 2 ? 0.16 : 0));
      }
      t.put(x, 15, TREE.frond, 0.98 - q * 0.2); if (q < 0.7) t.put(x, 16, TREE.frond, 0.72 - q * 0.2);
    }
  });
  // szeroki liść bananowca, 3 × 1 klocek, z nacięciami od brzegu
  const blade = mural("dinoBlade", 3, 1, (t) => {
    t.clear();
    for (let x = 0; x < 96; x++) {
      const q = x / 95, half = 14.6 * Math.sin(Math.min(1, q * 1.5 + 0.1) * 1.57) * (q > 0.6 ? Math.sqrt(Math.max(0, 1 - ((q - 0.6) / 0.41) ** 2)) : 1);
      for (let k = -Math.floor(half); k <= half; k++) {
        const a = Math.abs(k), slot = Math.floor(x + a * 0.5), cut = hash(slot >> 1, k > 0 ? 1 : 0, 31) < 0.12 && a > half * (0.3 + hash(slot >> 1, 32) * 0.4); if (cut) continue;
        t.put(x, 15 + k, TREE.frond, a < 1 ? 0.99 : (k < 0 ? 0.66 : 0.44) + (slot % 5 === 0 ? 0.13 : 0) - a / 15 * 0.1 + (hash(x >> 2, k >> 1, 9) - 0.5) * 0.08);
      }
    }
  });
  // Małe rośliny ery dinozaurów: skrzypy (łodyga w paski z okółkami igieł) i pióropusz sagowca
  const horse = (t, x, w, h) => {
    const mid = x + (w >> 1);
    for (let j = 0; j < h; j++) { const y = N - 1 - j, ring = j % 5 === 4, q = j / h; t.put(mid, y, TREE.frond, ring ? 0.2 : 0.86); t.put(mid + 1, y, TREE.frond, ring ? 0.12 : 0.6);
      if (ring && j > 5) for (let k = 1, l = Math.round((1 - q) * (w / 2 - 1) + 1); k <= l; k++) { dot(t, mid - k, y - Math.round(k * 0.7), TREE.frond, 0.74 - k * 0.04);
        dot(t, mid + 1 + k, y - Math.round(k * 0.7), TREE.frond, 0.56 - k * 0.04); } }
    t.put(mid, N - h, LAND.sand, 0.7); t.put(mid + 1, N - h, LAND.sand, 0.5);
  };
  brush.sheet("dinoOld", [["dinoHorse0", 9, 30, horse], ["dinoHorse1", 7, 21, horse]], { lands: "dino" });
  brush.sheet("dinoCrown", [["dinoCrown", 31, 18, fern(TREE.frond, [[-0.62, 1, 0.9], [0.58, 1, 0.9], [-0.98, 0.78, 1], [0.98, 0.78, 1], [0.05, 0.9, 0.5]])]], { lands: "dino" });
  // drzewa na dalekich grzbietach
  const farPalm = (t, x, w, h) => {
    const mid = x + (w >> 1); for (let j = 0; j < h - 7; j++) dot(t, mid + Math.round(Math.sin(j * 0.1) * 2 - 1), N - 1 - j, TREE.far, 0.3);
    for (const [dx, lift, drop] of [[-9, 3, 6], [9, 3, 6], [-7, 5, 1], [7, 5, 1], [-4, 5, -2], [4, 5, -2], [-8, 1, 9], [8, 1, 9]]) for (let q = 0; q <= 1; q += 0.06) for (let k = 0; k < 2; k++)
      dot(t, mid + dx * q + 1, N - h + 7 - Math.sin(q * 3.1) * lift * 0.8 + q * q * drop + k, TREE.far, (dx < 0 ? 0.6 : 0.34) - k * 0.14);
  };
  const farTree = (t, x, w, h) => {
    const mid = x + (w >> 1); for (let j = 0; j < h - 6; j++) dot(t, mid, N - 1 - j, TREE.far, 0.26);
    for (const [dx, y, rx, ry] of [[-4, 8, 5, 3], [4, 7, 5, 3], [0, 4, 5.4, 3.4]]) for (let b = -ry; b <= ry; b++) for (let a = -rx; a <= rx; a++) if ((a / rx) ** 2 + (b / ry) ** 2 < 1) dot(t,
      mid + dx + a, N - h + y + b, TREE.far, 0.5 - (a / rx * 0.4 + b / ry) * 0.24);
  };
  paint("dinoFarPalm", (t) => { t.clear(); farPalm(t, 4, 24, 30); }, flat); paint("dinoFarTree", (t) => { t.clear(); farTree(t, 5, 20, 20); }, flat);
  // skóra dużych dinozaurów w oddali: bok w ciemniejsze plamy, brzuch, grzbiet w słońcu
  const hide = (name, mid, spots) => paint(name, (t) => t.fill(TREE.hide, (x, y) => {
    const fold = grain(t, x, y, 16, 16, 2) - 0.5, patch = grain(t, x, y, 5, 4, 1) > 0.6 ? spots : 0; return mid + fold * 0.12 - patch + (grain(t, x, y, 7, 6, 3) - 0.5) * 0.14;
  }), flat);
  hide("dinoHide0", 0.5, 0.11); hide("dinoHide1", 0.5, 0.11); hide("dinoHidePale", 0.86, 0.04); hide("dinoHideLit0", 0.74, 0.1); hide("dinoHideLit1", 0.74, 0.1);
  paint("dinoInk", (t) => t.fill(LAND.char, () => 0.1), flat);
  // kępa wielkich liści na grubych ogonkach (taro): tylne ciemne i wysokie, przednie jasne i niskie
  const taro = (t, x, w, h) => {
    const mid = x + w / 2, foot = N - 1;
    for (const [dx, y, r, v] of [[-7, 24, 6, 0.2], [8, 25, 6, 0.16], [0, 27, 6.4, 0.3], [-11, 14, 6, 0.42], [11, 15, 6, 0.36], [-4, 16, 6.6, 0.56], [6, 11, 6, 0.62], [-8, 7, 5, 0.6]]) {
      const cx = mid + dx, cy = N - Math.min(h - 5, y);
      for (let k = 0; k < 24; k++) { const q = k / 24; dot(t, Math.round(lerp(mid + dx * 0.2, cx, q)), Math.round(lerp(foot, cy, q)), TREE.frond, v * 0.7); }
      for (let j = -r; j <= r * 1.2; j++) for (let i = -r; i <= r; i++) {
        const q = (j + r) / (r * 2.2), half = q < 0.24 ? 2 + q * 16 : r * Math.sqrt(Math.max(0, 1 - ((q - 0.24) / 0.76) ** 1.8)); if (Math.abs(i) > half || (q < 0.12 && Math.abs(i) < 1)) continue;
        dot(t, Math.round(cx + i + j * dx * 0.03), Math.round(cy + j), TREE.frond, v + (i < 0 ? 0.14 : -0.04) + (Math.abs(i) < 0.6 ? 0.26 : 0) + (Math.abs(i) > half - 1 ? 0.1 : 0) - q * 0.1);
      }
    }
  };
  brush.sheet("dinoTaro", [["dinoTaro", 32, 31, taro]], { lands: "dino" });
  // pierwsze kwiaty na ziemi: krzak o ciemnych liściach z białoróżowymi kielichami
  const bush = (t, x, w, h) => {
    const mid = x + w / 2; for (let k = 0; k < 90; k++) { const a = 3.3 + hash(k, 2) * 2.8, d = Math.sqrt(hash(k, 3)), u = mid + Math.cos(a) * d * (w / 2 - 2),
      v = N - 2 + Math.sin(a) * d * (h - 5), tone = 0.16 + d * 0.3 + (Math.cos(a) < 0 ? 0.14 : 0);
      for (const [i, j] of [[0, 0], [1, 0], [2, 0], [1, 1], [1, -1]]) dot(t, Math.round(u + i), Math.round(v + j), TREE.frond, tone + (j < 0 ? 0.12 : 0)); }
    for (const [dx, y] of [[-8, 11], [1, 16], [8, 9], [-2, 6]]) brush.stamp(t, Math.round(mid + dx - 3), N - y - 3, [".a.b.c.", "aabbbcc", ".abybc.", "..byb..", "...b..."],
      { a: "#fff2ee", b: "#f7c6cf", c: "#dc8ea8", y: "#ffd34a" });
  };
  brush.sheet("dinoBush", [["dinoBush", 28, 23, bush]], { lands: "dino" });
  // helikonie: czerwone zygzaki na wysokich łodygach, jedyne ciepłe plamki w głębi lasu
  const CLAW = ["#7d1f2a", "#b5302f", "#e0513a", "#f58a4a", "#ffc45e"];
  paint("dinoHelic", (t) => {
    t.clear();
    for (const [foot, lean, high, v] of [[19, 6, 26, 0.3], [11, -4, 24, 0.42], [16, 1, 31, 0.56]]) {
      for (let k = 0; k < 15; k++) for (const s of [-1, 1]) { const u = foot + s * k * 0.42, y = 31 - Math.sin(Math.min(1, k / 15) * 2.4) * 13 * (0.7 + v * 0.4);
        for (let i = 0; i < 3; i++) dot(t, Math.round(u + i), Math.round(y), TREE.frond, v + (s < 0 ? 0.16 : 0) - i * 0.06); }
      const at = (q) => Math.round(foot + lean * q * q); for (let j = 0; j < high; j++) dot(t, at(j / high), 31 - j, TREE.frond, v + 0.2);
      for (let j = high, s = 1, n = 0; n < 5; j -= 3, s = -s, n++) for (let k = 0; k < (n < 1 ? 4 : 6); k++) for (let i = 0; i < (k < 3 ? 3 : 2); i++) {
        dot(t, at(j / high) + s * (k + 1) + (s < 0 ? 1 : 0), 31 - j - Math.round(k * 0.6) + i, CLAW, 0.3 + v * 0.4 + k * 0.1 - i * 0.16);
      }
    }
  }, flat);
  // lotos: okrągłe liście na wodzie, wywinięte na brzegu, i wielki różowy kwiat (rósł tu już wtedy)
  variants("dinoPad", 2).forEach((id, k) => paint(id, (t) => {
    t.clear(); const r = k ? 10.6 : 14.6;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), rim = r + Math.sin(a * 7 + k) * 0.7; if (d > rim || (Math.abs(a - 0.6) < 0.16 && d > 3)) continue;
      const vein = Math.abs((a / 6.283 * 11 + 11) % 1 - 0.5) < 0.09 && d > 2;
      t.put(x, y, TREE.frond, d > rim - 1.6 ? 0.8 - dy * 0.012 : vein ? 0.66 : 0.44 + (grain(t, x, y, 7, 7, 1) - 0.5) * 0.24 - dy * 0.006);
    }
  }, flat));
  const PETAL = ["#b85a86", "#df86a6", "#f6b4c4", "#ffdfe2"];
  paint("dinoLotus", (t) => {
    t.clear();
    for (const [a, l, v] of [[-1.35, 11, 0.3], [1.35, 11, 0.2], [-0.8, 13, 0.5], [0.8, 13, 0.36], [-0.32, 14, 0.62], [0.34, 14, 0.52], [0, 12, 0.86]])
      for (let k = 0; k <= l; k += 0.4) { const w = Math.sin(Math.min(1, k / l) * 2.6 + 0.3) * 2.7;
        for (let s = -w; s <= w; s += 0.5) t.put(16 + Math.sin(a) * k + Math.cos(a) * s, 30 - Math.cos(a) * k * 0.9 + Math.sin(a) * s, PETAL, v + k / l * 0.24 - (s > w - 1 ? 0.14 : 0)); }
    t.rect(14, 27, 17, 28, HUT.sun, 0.8);
  }, flat);

  // ==========================================================================
  //  Dżungla za ścieżką
  // ==========================================================================
  // Miejsca wspólne dla lasu, wody i światła (y względem ścieżki F)
  const BRINK = -9;                                                 // pierwszy rząd dna dżungli nad urwiskiem
  // Pnie i liany idą w górę aż za brzeg obrazu. EDGE: tyle klocków nad ścieżką widać na leżącym i na stojącym iPadzie, ROOF: w najwęższym oknie
  // obok innego programu (320 × 1366), także gdy bohater skacze z najwyższej platformy
  const EDGE = 15, ROOF = 44;
  const VOLCANO = { x: 6, z: -75, top: 14.8, crater: 2.4 };
  const FALLS = [[13, 2.2], [21, 2.1], [32, 2.2], [45.7, 2.3]];     // wodospady za dołami: [środek x, pół szerokości]; do każdego płynie potok
  const brook = (x, z) => {                                         // odległość od środka najbliższego potoku
    let best = 9; for (const [cx] of FALLS) best = Math.min(best, Math.abs(x - cx - Math.sin((z - BRINK) * 0.27 + cx) * 1.7 * smoothstep(BRINK, BRINK - 5, z)));
    return best;
  };
  // Olbrzymie pnie: [x, z, promień, promień u nasady, pochylenie]. Stoją w wąwozie za pełnym gruntem: przez żaden dół nie widać ich z żadnego
  // miejsca, bo ciemny dół z pniem w środku nie wygląda jak dół. Drugi i trzeci dają ciemne tło wysokim platformom
  const TRUNKS = [[2.7, -4.9, 1.05, 2, 0.7], [24.9, -4.7, 0.86, 1.4, -0.6], [36.3, -4.7, 0.9, 1.2, -0.9], [-3.6, -4.6, 0.9, 1.6, 0.2]];
  // Palmy: [x, z, wysokość, długość pióropuszy, ile, pochylenie]. Przy dwóch pierwszych stoją długoszyje dinozaury (dinoLife)
  const PALMS = [[21.2, -26.4, 9, 3.6, 10, 0.5], [37.4, -27.4, 9.4, 3.6, 10, -0.5], [-5, -12, 9, 4, 10, 1.4], [7.4, -11.5, 9.6, 4, 11, 1.2], [15.6, -18, 7, 3.4, 9, -1],
    [31.2, -12.4, 9.2, 4, 11, -1.4], [52.4, -13, 8.6, 4, 10, -1.3], [58, -16, 9.6, 4, 10, -1]];
  const FERNS = [[0.2, -11, 3.4, 3, 9], [10.6, -14, 4.2, 3.2, 10], [18.6, -11.4, 3, 2.8, 9], [27.4, -13.6, 3.2, 3, 10], [38.6, -11.4, 3, 2.8, 10], [42.6, -14.6, 3.6, 3, 10], [50, -11, 3.6, 3, 9]];
  const BOULDERS = [[5.2, -10, 0.9], [6.5, -9.8, 0.5], [17, -10.2, 1], [27, -10.4, 0.8], [36.6, -10, 0.7], [39.4, -10.3, 1.1], [40.8, -9.9, 0.55], [49, -10.4, 1]];      // x, z, promień
  // Dalekie rzędy wzgórz: [z, od ilu do ilu stopni nad horyzontem sięga grzbiet, szerokość pasa, barwnik grzbietu]
  const ROWS = [[-36, -4, -2, 0.5, [0.24, 0.52, 0.6]], [-46, -2.4, -0.9, 0.75, [0.42, 0.7, 0.78]], [-58, -1.3, 0.4, 1, [0.7, 0.92, 0.96]]];
  // góry o płaskich szczytach: [x od, do, stopnie nad horyzontem]
  const MESAS = [[26, 40, 2.3], [37, 49, 1.5], [60, 76, 2.5], [-40, -26, 1.9]];
  const HAZE = [2.05, 1.7, 1.45];                                   // barwnik podnóży: toną w złotej mgle

  VX.add("dino", (env) => {
    const { scene, own, world } = env, F = world.floor, layer = VX.tex.layer, layers = (base, n) => variants(base, n).map(layer);
    const EYE = F + 5.74, rise = (deg, z) => EYE + (24.5 - z) * Math.tan(deg * Math.PI / 180);        // wysokość w świecie dla kąta nad horyzontem
    VX.sky(env, {
      ramp: ["#fff0c4", "#ffe6b2", "#f8dfb2", "#dcdcb8", "#b6d4be", "#93c9c1", "#7cc0be"],
      inks: { puff: "#fff7de", under: "#fbdcae", low: "#efc6a0", smoke: "#c2b3a6", lit: "#f6dfb8", dark: "#97908f", ember: "#ff9a50" },
      uniforms: { uEye: { value: env.camera.position } },
      code: `
uniform vec3 uEye;
vec3 sky( vec2 p, vec2 c ) {
  float west = smoothstep( 16.0, - 22.0, p.x ), v = p.y * mix( 0.98, 0.72, west ) - west * 0.7;
  // Długie, płaskie od spodu obłoki, podświetlone od lewej: są tam, gdzie szum jest gęsty, a jasne tam, gdzie obok robi się rzadszy.
  // Szum obok czytamy tylko w obłoku, a barwę nieba tylko poza nim: każde czytanie kosztuje
  vec2 w = p * vec2( 0.062, 0.24 ) + vec2( uTime * 0.003, 0.0 ); float a = cloudy( w ) - max( 0.0, 3.6 - p.y ) * 0.09; vec3 s;
  if ( a > 0.56 ) { float d = a - cloudy( w + vec2( 0.05, - 0.09 ) ); s = d > 0.02 ? puff : d > - 0.07 ? under : low; }
  else { s = ramp( v + ( noise( p * vec2( 0.12, 0.5 ) ) - 0.5 ) * 0.6, c ); if ( a > 0.535 ) s = mix( s, under, 0.5 ); }
  // dym z wulkanu: kłęby rosną w górę i skręcają z wiatrem w prawo; u dołu oświetla je żar
  vec2 q = ( vec2( ${VOLCANO.x.toFixed(1)}, ${(F + VOLCANO.top).toFixed(1)} ) - uEye.xy ) / ${(24.5 - VOLCANO.z).toFixed(1)} * 57.2958, d = p - q;
  float heat = max( 0.0, 1.0 - length( d * vec2( 0.8, 1.0 ) ) / 2.4 ) * ( 0.86 + 0.14 * sin( uTime * 0.7 ) * sin( uTime * 0.31 + 1.0 ) );
  s = mix( s, ember, floor( heat * 6.0 ) / 6.0 * 0.9 );
  float up = d.y + 0.3, bend = d.x - up * up * 0.13 - up * 0.22, wide = 1.25 + up * 0.62;
  if ( up > 0.0 && abs( bend ) < wide * 1.6 ) {
    float roll = cloudy( vec2( bend * 0.5, up * 0.56 - uTime * 0.05 ) + 9.0 ) - ( bend * bend ) / ( wide * wide ) * 0.5 - up * 0.02;
    if ( roll > 0.25 ) s = mix( s, mix( bend < - wide * 0.22 + roll * 0.4 ? lit : roll > 0.52 ? dark : smoke, ember, floor( heat * 5.0 ) / 5.0 * 0.75 ), clamp( 1.0 - up * 0.07, 0.0, 1.0 ) );
  }
  return s;
}` });

    // ---------- grunt za grzbietem ----------
    // Do grzbietu podchodzi rzeka, za nią stoi ciemne urwisko, a dopiero na nim leży faliste dno dżungli z potokami.
    const X0 = -24, X1 = 74, Z0 = -31, Z1 = -7, WIDE = X1 - X0, DEEP = Z1 - Z0 + 1, END = F - 0.5;
    const heights = new Float32Array(WIDE * DEEP), stamped = (x, z) => GIANTS.some(([gx, gz]) => Math.hypot((x - gx) / 3.6, (z - gz) / 2.4) < 1);      // pod olbrzymami jest równo
    for (let k = 0; k < DEEP; k++) for (let i = 0; i < WIDE; i++) {
      const x = X0 + i + 0.5, z = Math.min(Z0 + k, BRINK), wet = brook(x, z) < 1;
      let y = F - 1 + (BRINK - z) * 0.05 + (noise(x * 0.13, z * 0.16, 6) - 0.5) * smoothstep(BRINK + 1, BRINK - 4, z) * 1.8;
      if (z === BRINK) y = clamp(y, F - 1.5, F - 1);
      if (stamped(x, z)) { heights[k * WIDE + i] = F - 1; continue; }
      heights[k * WIDE + i] = Math.round(lerp(END, wet ? F - 1.5 + (BRINK - z) * 0.03 : y, smoothstep(Z0 + 1, Z0 + 5, z)) * 2) / 2;
    }
    const floor = (x, z) => heights[clamp(Math.round(z - Z0), 0, DEEP - 1) * WIDE + clamp(Math.floor(x - X0), 0, WIDE - 1)];
    const carve = VX.shapes.sculptor(env), S = VX.scenery({ x: [X0, X1], y: [0, 24], z: [Z0, Z1] });
    const shade = [1, 1, 1], dye = (r, g, b) => { shade[0] = r; shade[1] = g; shade[2] = b; return shade; };

    // Olbrzymi pień: odcinki po dwa klocki, każdy trochę inny, więc obrys jest nierówny. U nasady rozchodzi się w skrzydła, które
    // skręcają się wokół pnia i ku górze zanikają; z lewej ma złoty brzeg, na garbach mech. Od EDGE idzie dalej w wielkich odcinkach, bez cieni.
    const BARK = [{ tiles: layers("dinoBark", 2) }, { tiles: [layer("dinoBarkMoss")] }], ROCKS = [{ tiles: [layer("dinoSlab")] }, { tiles: [layer("dinoGlade")] }];
    // Dla każdego takiego odcinka zwraca funkcję: kierunek wokół pnia (0 = w prawo, dalej ku widzowi) → punkt na korze
    function trunk(K, { x, z, r, foot, lean }) {
      const s = 0.25, ground = F - 0.6, bend = (y) => x + lean * clamp((y - ground) / 17.6, 0, 1) ** 1.4, perches = [];
      for (let y = 0, j = 0, tall; y < F + ROOF; y += tall, j++) {
        const far = y >= F + EDGE, up = far ? 6 : 0.5; tall = far ? up : 2;
        const mid = y + tall / 2, flare = Math.exp(-Math.max(0, mid - ground - 1) / 1.5), rnd = (i) => hash(x * 9, j, i, 17) - 0.5;
        const cx = bend(mid) + rnd(1) * 0.14, cz = z + rnd(2) * 0.16, R = lerp(r, foot, flare) * (1 + rnd(3) * 0.1), twist = x + j * 0.35;
        const m = Math.ceil(R * 1.36 / s), ox = Math.round(cx / s) * s, oz = Math.round(cz / s) * s;
        const edge = (a) => R * (1 + (0.07 + 0.2 * flare) * Math.sin(a * 5 + twist) + 0.05 * Math.sin(a * 3 - twist * 2));
        const inside = (px, pz) => { const dx = px - cx, dz = pz - cz; return dx * dx + dz * dz < edge(Math.atan2(dz, dx)) ** 2; };
        carve(K, [ox - m * s, y, oz - m * s], [m * 2, Math.round(tall / up), m * 2], s, up, (px, pz) => inside(px, pz) ? [y, y + tall] : null, {
          skins: BARK, skin: (id, px, py, pz) => {                                                      // 1 = mech: płatami, częściej na korzeniach i od strony słońca
            if (far) return noise(px * 1.1 + 30, j * 1.7 + x, 51) > 0.56 ? 1 : 0;
            const patch = noise(px * 0.6 + 30, py * 0.4 + x, 51) * 0.6 + noise(px * 2.2, py * 1.2, 53) * 0.3 + hash(Math.round(px * 4), Math.round(py), Math.round(pz * 4), 52) * 0.22;
            return patch + (id === "top" ? 0.5 : 0) + flare * 0.1 - (px - cx) / R * 0.08 > 0.66 ? 1 : 0;
          },
          round: (px, py, pz) => [(px - cx) / R, 0.1, (pz - cz) / R],
          tint: (px, py) => { const e = (px - cx) / R, gold = e < -0.55, v = (0.9 - e * 0.22) * lerp(0.22, 1, smoothstep(F - 0.9, F + 0.9, py));
            return dye(v * (gold ? 1.5 : 1), v * (gold ? 1.36 : 1), v * 1.04); }, plain: far, mark: !far,
        });
        if (far) perches.push((a) => {                                          // od zewnątrz do pierwszego słupka, z którego pień jest zbudowany
          const cell = (v) => (Math.floor(v / s) + 0.5) * s; let d = edge(a) + s, px, pz;
          do { d -= s / 4; px = cell(cx + Math.cos(a) * d); pz = cell(cz + Math.sin(a) * d); } while (!inside(px, pz));
          return [px, y + 1.4 + hash(x, j, 18) * 2.8, pz];
        });
      }
      return perches;
    }
    // Pióropusz: obrazek 3 × 1 z odcinków, które opadają coraz bardziej. a = kierunek wokół pnia, rise = jak stromo startuje, droop = jak mocno opada;
    // parts = ile odcinków, wielokrotność trzech, bo każdy musi się zmieścić na jednym z trzech obrazków
    const NAMES = { frond: frond[0].map(layer), blade: blade[0].map(layer) };
    function plume(b, [x, y, z], a, long, wide, rise, droop, { kind = "frond", tint = [1, 1, 1], wave = 0.5, parts = 6 } = {}) {
      const cx = Math.cos(a), cz = Math.sin(a), step = long / parts, at = []; let r = 0, h = 0, e = rise;
      for (let i = 0; i <= parts; i++) { at.push([r, h]); r += Math.cos(e) * step; h += Math.sin(e) * step; e -= droop / parts; }
      const nx = -cz * wide / 2, nz = cx * wide / 2, tip = wide * 0.24 * (nz >= 0 ? 1 : -1);        // przechylony ku widzowi, żeby z boku nie był kreską
      const P = ([rr, hh], s) => [x + cx * rr + nx * s, y + hh - s * tip, z + cz * rr + nz * s];
      for (let i = 0; i < parts; i++) {
        const q0 = i / parts, q1 = (i + 1) / parts, tile = NAMES[kind][Math.floor((q0 + q1) / 2 * 3)], u0 = q0 * 3 % 1, u1 = (q1 * 3 - 0.001) % 1, v = 0.82 + 0.3 * q0;
        b.quad([P(at[i], 1), P(at[i + 1], 1), P(at[i + 1], -1), P(at[i], -1)], [0, 0.86, 0.5], [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], tile,
          { tint: [tint[0] * v, tint[1] * v, tint[2] * v], wave: [wave * q0, wave * q1, wave * q1, wave * q0] });
      }
    }
    const crownOf = (b, at, long, many, { turn = 0.3, wide = 1, tint = [1, 1, 1], ...o } = {}) => {
      for (let i = 0; i < many; i++) {
        const a = i / many * 6.283 + turn, r = hash(i, at[0] * 7, 11), v = Math.sin(a) < 0 ? 0.72 : 1;
        plume(b, at, a, long * (0.84 + r * 0.3), wide, 0.75 + (i % 2) * 0.35, 1.9 + r * 0.6, { ...o, tint: [tint[0] * v, tint[1] * v, tint[2] * v] });
      }
    };
    // cienki, wygięty pień palmy: pierścienie coraz węższe ku górze, dwa dolne to szersza i ciemniejsza nasada. Zwraca czubek
    function stalk(s, x, z, y0, high, lean, r, tint) {
      const H = 0.5, many = Math.ceil(high / H), at = (q) => Math.round((x + lean * q * q) * N) * PX;
      for (let j = 0; j < many; j++) {
        const q = (j + 0.5) / many, w = Math.round(r * (1.3 - q * 0.5 + (j < 2 ? 0.5 - j * 0.25 : 0)) * N) * PX, v = (j % 2 ? 1 : 1.14) * (j < 2 ? 0.7 + j * 0.16 : 1);
        s.box(at(q) - w, y0 + j * H - 0.02, z - w, at(q) + w, y0 + (j + 1) * H, z + w, { all: "dinoStalk", back: null }, { tint: [tint[0] * v, tint[1] * v, tint[2] * v] });
      }
      return [at(1), y0 + many * H, z];
    }
    const PLAIN = 1.001;                                              // światło „nie dziel tej ściany” (kit.js): daleko i tak nie widać cienia
    const draw = (K) => {
      // wielkie paprocie na korze, na przemian z obu stron: widać je tylko w wąskich, wysokich oknach
      TRUNKS.forEach(([x, z, r, foot, lean], i) => trunk(K, { x, z, r, foot, lean }).forEach((bark, k) => {
        const right = (i + k) % 2 > 0;
        crownOf(K.l, bark(right ? 0.64 : 2.5), 3 + hash(i, k, 72), 6, { turn: right ? -1.2 : 1.9, wide: 1.3, tint: [0.62, 0.8, 0.76], parts: 3 });
      }));
      for (const [x, z, high, long, many, lean] of PALMS) {
        const t = z < -22 ? [1.06, 1.16, 1.16] : z < -15 ? [1.1, 1.08, 1.06] : [1, 1, 1];
        crownOf(K.l, stalk(K.s, x, z, floor(x, z) - 0.3, high, lean, 0.22, t), long, many, { turn: x, wide: 1.25, tint: t });
      }
      // omszałe głazy: nierówny obrys, wierzch garbaty; każdy o włos przesunięty, żeby jego ściany nie leżały w płaszczyznach gruntu
      BOULDERS.forEach(([x, z, r], i) => {
        const off = 0.05 + i * 0.012, y = Math.round(floor(x, z) * 4) / 4 - 0.25 + off, m = Math.ceil(r * 1.3 * 4), ox = Math.round(x * 4) / 4 + off, oz = Math.round(z * 4) / 4 + off;
        carve(K, [ox - m / 4, y, oz - m / 4], [m * 2, Math.ceil(r * 1.2 * 4) + 1, m * 2], 0.25, 0.25, (px, pz) => {
          const d = Math.hypot((px - x) * 0.86, pz - z) / r + (noise(px * 1.3, pz * 1.3, 91) - 0.5) * 0.5;
          return d < 1 ? [y, y + 0.3 + r * 1.05 * Math.sqrt(1 - d * d) * (0.8 + noise(px * 0.9, pz * 0.9, 92) * 0.4)] : null;
        }, { skins: ROCKS, skin: (id, px, py, pz) => id === "top" && noise(px * 1.1, pz * 1.4, 93) > 0.36 ? 1 : 0, round: (px, py, pz) => [(px - x) / r * 0.7, 0.3, (pz - z) / r * 0.7],
          tint: (px, py) => { const v = 0.72 + clamp((py - y) / r, 0, 1) * 0.3; return dye(v * 0.94, v, v * 0.94); } });
      });
      for (const [x, z, high, long, many] of FERNS) crownOf(K.l, stalk(K.s, x, z, floor(x, z) - 0.3, high, 0.2, 0.17, [0.8, 0.78, 0.74]), long, many,
        { turn: x, wide: 1.1, tint: [0.92, 1, 0.94] });
    };
    const BARE = [[29.5, 3.5], [40.5, 6]];                                          // tu szum zostawiłby pusty grunt: [środek, pół szerokości]
    const ground = (solid, leafy, light) => {
      const soil = (top, side = "dinoMound") => ({ top, side: [layer(side)], turf: true, fixed: true });
      const FLOOR = soil(layers("dinoFloor", 2)), GLADE = soil([layer("dinoGlade")]), PALE = soil([layer("dinoPlain")], "dinoPlain");
      const look = (a, x, z) => {
        const sunny = noise(x * 0.14, z * 0.2, 12) - smoothstep(-15, -9, z) * 0.26 + smoothstep(-13, -21, z) * 0.3 + (hash(x, z, 13) - 0.5) * 0.12;
        return z > BRINK ? null : z < -21 + (hash(x, z, 14) - 0.5) * 3 ? PALE : sunny > 0.6 ? GLADE : FLOOR;
      };
      S.terraces(solid, light, { heights, look, each: (a, i, k, x, y, z, sunny) => {
        // kępy: paprocie, wielkie liście, tu i ówdzie krzak z kwiatami; nad potokami i na skraju urwiska najgęściej
        const wet = brook(x + 0.5, z), rnd = (n) => hash(x, z, n); if (wet < 1) return;
        if (z < -24) {                                                   // blada łąka: tu i ówdzie kępa, a przy każdej palmie wieniec paproci, żeby jej pień nie kończył się na gołej trawie
          const palm = PALMS.some(([px, pz]) => Math.hypot(x + 0.5 - px, (z - pz) * 0.8) < 1.7), v = palm ? 0.86 : 1.02, big = 0.9 + rnd(33) * (palm ? 0.9 : 0.6);
          if (rnd(31) < (palm ? 0.85 : 0.13) && !stamped(x + 0.5, z)) leafy.card(x + 0.2 + rnd(34) * 0.6, y - 0.05, z + (rnd(35) - 0.5) * 0.6, big, big, rnd(32) < 0.6 ? "dinoFern0" : "dinoTaro",
            { rot: (rnd(36) - 0.5) * 0.8, wave: 0.25, tint: [1.02 * v, 1.06 * v, 1.02 * v] });
          return;
        }
        const bare = Math.max(...BARE.map(([at, half]) => 1 - Math.abs(x + 0.5 - at) / half), 0);
        const thick = noise(x * 0.23, z * 0.3, 21) + (wet < 2.2 ? 0.16 : 0) + (z > -11 ? 0.16 : 0) + bare * 0.24; if (thick < 0.49 || rnd(22) > 0.14 + thick * 0.5) return;
        const kind = rnd(26), v = 0.86 + sunny * 0.26, far = smoothstep(-9, -20, z), tint = [lerp(0.5, 1.02, far) * v, lerp(0.68, 1.04, far) * v, lerp(0.74, 0.98, far) * v],
          size = 0.95 + rnd(23) * 0.8, px = x + 0.2 + rnd(24) * 0.6, pz = z + (rnd(25) - 0.5) * 0.6;
        if (kind < 0.3) {                                                // bananowiec: tylne liście stoją, boczne się kładą
          const many = rnd(28) < 0.4 ? 5 : 4, long = 1.2 + rnd(29) ** 2 * 1.7;
          for (let j = 0; j < many; j++) {
            const side = j / (many - 1) * 2 - 1, out = Math.abs(side), w = 0.9 + (side < 0 ? 0.16 : 0);
            plume(leafy, [px, y - 0.1, pz + (j % 2 ? 0.08 : -0.08)], -Math.PI / 2 + side * 1.4 + (hash(x, j, z) - 0.5) * 0.4, long * (0.86 + hash(z, j, x) * 0.28), long * 0.36, 1.5 - out * 0.24,
              0.5 + out * 0.9, { kind: "blade", tint: tint.map((c) => c * w), wave: 0.3, parts: 3 });
          }
          return;
        }
        const cut = kind < 0.54 ? "dinoFern0" : kind < 0.7 ? "dinoFern1" : kind < 0.86 ? "dinoTaro" : kind < 0.94 ? "dinoHelic" : "dinoBush", bright = kind >= 0.86,
          big = cut === "dinoBush" ? size * 0.85 : cut === "dinoHelic" ? size * 1.15 : size;
        leafy.card(px, y - 0.05, pz, big, big, cut, { rot: (rnd(27) - 0.5) * 0.8, wave: cut === "dinoTaro" ? 0.2 : 0.3, tint: bright ? [v, v, v] : tint });
      } });
      // Urwisko: gładka ściana od skraju dna do wody, ku wodzie coraz ciemniejsza i chłodniejsza
      const ROCK = layers("dinoCliff", 2), TOP = [1.1, 1.1, 1.05], DEPTH = [0.42, 0.6, 0.62], front = BRINK + 0.5;
      for (let x = X0 + 1; x < X1 - 1; x++) {
        const y = floor(x, BRINK), tile = ROCK[Math.floor(hash(x, 5) * 2)];
        for (const [px, h, tint] of [[x, -0.5, DEPTH], [x + 1, -0.5, DEPTH], [x + 1, y, TOP], [x, y, TOP]]) solid.corner(px, h, front, 0, 0, 1, px, h, tint, 1, tile, 1, 0, 0);
        solid.face();
      }
      // dalszy grunt w wielkich płatach
      const plain = layer("dinoPlain"), canopy = layer("dinoHill"), stone = layer("dinoSlab");
      for (const [z0, z1] of [[Z0 + 0.5, -60], [-60, -96]]) for (let x = -64; x < 112; x += 16)
        solid.quad([[x, END, z0], [x + 16, END, z0], [x + 16, END, z1], [x, END, z1]], [0, 1, 0], [[x, -z0], [x + 16, -z0], [x + 16, -z1], [x, -z1]], plain,
          { sun: [PLAIN, PLAIN, PLAIN, PLAIN], tint: [1.2, 1.16, 1.04] });
      // Pionowy pas daleko w tle: parts = [y, barwnik]... od dołu; tile powtarza się co k klocków
      const strip = (x0, x1, z, parts, tile, k) => {
        for (let i = 1; i < parts.length; i++) {
          const [lo, dark] = parts[i - 1], [hi, lit] = parts[i]; if (hi - lo < 0.01) continue;
          for (const [px, h, t] of [[x0, lo, dark], [x1, lo, dark], [x1, hi, lit], [x0, hi, lit]]) solid.corner(px, h, z, 0, 0.5, 0.86, px / k, h / k, t, 1, tile, 1, PLAIN, 0);
          solid.face();
        }
      };
      const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
      // wzgórza porośnięte dżunglą: grzbiet z koron drzew, podnóża giną we mgle; na grzbietach pojedyncze palmy
      ROWS.forEach(([z, low, high, step, tint], j) => {
        const from = -40 - j * 12, to = 88 + j * 12;
        const crest = (x) => {
          const c = Math.floor(x / 2.6), q = x / 2.6 - c - 0.5, r = hash(c, j, 41);
          return rise(lerp(low, high, clamp(noise(x * 0.045, j * 9, 43) * 1.7 - 0.35, 0, 1)), z) + Math.sqrt(Math.max(0, 0.28 - q * q)) * (1.4 + r * 1.8) + (r > 0.8 ? 0.8 : 0);
        };
        const ridge = (x) => Math.round(crest(from + (Math.floor((x - from) / step) + 0.5) * step) / 0.25) * 0.25;      // wierzch pasa, w którym leży x
        for (let x = from; x < to; x += step) {
          const y = ridge(x + step / 2);
          strip(x, x + step, z, [[END - 1, HAZE], [y - 3, blend(tint, HAZE, 0.86)], [y - 1.1, blend(tint, HAZE, 0.22)], [y, blend(tint, [1.5, 1.36, 1], 0.24)]], canopy, 4);
        }
        for (let i = 0, x = from; x < to; i++, x += 4 + hash(i, j, 45) * 7) {
          const size = 3 + hash(i, j, 46) * 1.6, palm = hash(i, j, 47) < 0.6;
          leafy.card(x, ridge(x) - 0.25, z + 0.05, size, size, palm ? "dinoFarPalm" : "dinoFarTree", { glow: PLAIN - 1, tint: blend(tint, HAZE, 0.12) });
        }
      });
      // góry o płaskich szczytach; każda o włos dalej, bo zachodzą na siebie
      MESAS.forEach(([x0, x1, deg], i) => {
        const z = -66 - i * 0.3;
        for (let x = x0; x < x1; x++) {
          const edge = Math.min(x - x0, x1 - 1 - x), ragged = edge < 5 ? Math.max(0, 1.6 - edge) * 1.6 : hash(x >> 1, 3, 5) * 0.9, y = Math.round((rise(deg, -66) - ragged) * 2) / 2;
          const v = 1.16 - (x - x0) / (x1 - x0) * 0.24 + (hash(x, 6) - 0.5) * 0.08;
          strip(x, x + 1, z, [[END - 1, HAZE], [rise(-0.6, -66), [1.5, 1.46, 1.36]], [y - 0.6, [1.12 * v, 1.24 * v, 1.24 * v]], [y, [0.98, 1.24, 1.02]]], stone, 5);
        }
      });
      // wulkan: zbocza coraz bardziej strome, bruzdy spływają od krateru; z lewej słońce
      const V = VOLCANO, peak = F + V.top;
      for (let x = V.x - 30; x < V.x + 30; x++) {
        const d = Math.abs(x + 0.5 - V.x), slope = d < V.crater ? peak - 0.8 + (hash(x, 7) < 0.4 ? 0.5 : 0) : peak - (1 - Math.exp(-(d - V.crater) / 9)) * 14,
          y = Math.round((slope + (d < V.crater + 1.4 && d >= V.crater - 1 ? 0.6 : 0)) * 2) / 2; if (y < END) continue;
        const v = (x < V.x ? 1.24 : 0.82) + (noise(x * 0.5, 4, 61) - 0.5) * 0.3, low = rise(-0.8, V.z);
        strip(x, x + 1, V.z, [[END - 1, HAZE], [Math.min(y - 0.5, low), [0.7 * v, 0.72 * v, 0.96 * v]], [y - 0.5, [0.34 * v, 0.3 * v, 0.62 * v]],
          [y, d < V.crater + 0.5 ? [2.2, 0.9, 0.4] : [0.5 * v, 0.44 * v, 0.72 * v]]], stone, 5);
      }
    };
    const { solid, leafy } = S.build(env, { floor, ground, draw, quads: [30000, 9000] });
    const mat = own(VX.tex.material({ key: "dino" })), add = (geometry, material, name) => { const m = new THREE.Mesh(own(geometry), material); m.name = name; scene.add(m); return m; };
    add(solid.geometry(), mat, "dino jungle"); add(leafy.geometry(), own(VX.tex.material({ alpha: 0.5, wind: true, key: "dino" })), "dino leaves");
    VX.mist(env, [
      { z: -29.2, y: F - 0.6, high: 2.2, color: "#f2e2a6", power: 0.5, size: 4, speed: 0.05 }, { z: -34, y: F, high: 3, color: "#ffe6ac", power: 0.6, size: 5, speed: 0.04 },
      { z: -44, y: F + 0.6, high: 3.6, color: "#ffe9b6", power: 0.6, size: 7, speed: 0.04 }, { z: -56, y: F + 1.6, high: 4.6, color: "#ffecc0", power: 0.6, size: 9, speed: 0.03 },
    ]);
    return { floor, plume };
  }, "dino");

  // ==========================================================================
  //  Wodospady i potoki. Jedna siatka, jeden shader: woda spływa w wąskich smugach, każda ma swoją prędkość.
  // ==========================================================================
  VX.add("dinoFalls", (env) => {
    const { scene, own, world } = env, F = world.floor, { floor } = env.parts.dino, at = [], flow = [], look = [], index = [];
    // czworokąt: rogi od lewego dolnego; flow = [w poprzek, wzdłuż] w klockach (rośnie z prądem), look = [jasność, ile mgły, ile piany]
    const quad = (pts, uv, looks) => { const n = at.length / 3; pts.forEach((p, i) => { at.push(...p); flow.push(...uv[i]); look.push(...looks[i]); });
      index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const Z = BRINK + 0.53, LIP = 0.35;                              // LIP: tyle jasnej wody widać pod krawędzią
    // Potok widać przez dół tuż nad ścieżką, więc przy krawędzi jest ciemny: jasny wyglądał jak kładka od brzegu do brzegu
    const stream = (z) => { const back = smoothstep(BRINK - 1, BRINK - 8, z); return [lerp(0.56, 1.05, back), 0.05 * back, 0]; };
    for (const [cx, half] of FALLS) {
      for (let x = Math.floor(cx - half); x < cx + half; x++) {                    // kurtyna: przelewa się jasna przez krawędź i zaraz ciemnieje, bo doły mają być ciemne
        const a = Math.max(x, cx - half), b = Math.min(x + 1, cx + half), y = floor(x + 0.5, BRINK) + 0.02; if (b - a <= 0.05) continue;
        for (const [y0, y1, low, top] of [[y - LIP, y, [0.34, 0, 0], [0.62, 0, 0]], [W - 0.2, y - LIP, [0.12, 0, 0.4], [0.34, 0, 0]]]) quad([[a, y0, Z], [b, y0, Z], [b, y1, Z], [a, y1, Z]],
          [[a, y - y0], [b, y - y0], [b, y - y1], [a, y - y1]], [low, low, top, top]);
      }
      for (let z = BRINK; z > -21; z--) for (let x = Math.floor(cx - 6); x < cx + 6; x++) if (brook(x + 0.5, z) < 1 && Math.abs(x + 0.5 - cx) < 3.4) {
        const y = floor(x + 0.5, z) + 0.03, near = stream(z + 0.5), deep = stream(z - 0.5);
        quad([[x, y, z + 0.5], [x + 1, y, z + 0.5], [x + 1, y, z - 0.5], [x, y, z - 0.5]], [[x, z + 0.5], [x + 1, z + 0.5], [x + 1, z - 0.5], [x, z - 0.5]], [near, near, deep, deep]);
      }
    }
    // dalekie wodospady z płaskich gór
    const EYE = F + 5.74; for (const [x, w, z, deg, low] of [[30.5, 1.4, -65.9, 1.9, -1.6], [35, 0.8, -65.9, 2.1, -1.6], [66, 1.6, -65.9, 2.1, -1.6], [-33, 1.4, -65.9, 1.5, -1.6]]) {
      const y1 = EYE + (24.5 - z) * Math.tan(deg * Math.PI / 180), y0 = EYE + (24.5 - z) * Math.tan(low * Math.PI / 180), A = [1, 0.75, 0], B = [1, 0.35, 0];
      quad([[x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z], [x - w / 2, y1, z]], [[x, (y1 - y0) * 0.4], [x + w * 0.4, (y1 - y0) * 0.4], [x + w * 0.4, 0], [x, 0]], [A, A, B, B]);
    }
    const g = own(new THREE.BufferGeometry()); g.setIndex(index);
    g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setAttribute("flow", new THREE.Float32BufferAttribute(flow, 2));
    g.setAttribute("look", new THREE.Float32BufferAttribute(look, 3));
    const inks = ["#10292a", "#1b403f", "#2f635e", "#5b9a8c", "#a3d0b6", "#f2f8dc"].map((c) => new THREE.Color(c));
    const mat = own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime, uInks: { value: inks }, uHaze: { value: new THREE.Color("#ffe9b8") } },
      vertexShader: `
attribute vec2 flow;
attribute vec3 look;
varying vec2 vFlow;
varying vec3 vLook;
void main() { vFlow = flow; vLook = look; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: `
varying vec2 vFlow;
varying vec3 vLook;
uniform float uTime;
uniform vec3 uInks[ 6 ], uHaze;
${CHANCE}
void main() {
  vec2 px = floor( vFlow * 16.0 ); float lane = floor( px.x / 2.0 ), lot = chance( vec2( lane, 3.0 ) ), speed = 30.0 + 26.0 * lot;
  // smuga: kawałki różnej długości spływają swoim pasem; co trzeci pas jest pusty
  float run = ( px.y - uTime * speed ) / ( 9.0 + 14.0 * lot ), piece = chance( vec2( lane, floor( run ) ) ), head = fract( run );
  float v = vLook.x * ( 0.52 + ( chance( vec2( lane, 9.0 ) ) - 0.5 ) * 0.34 ) + ( piece > 0.62 ? ( 0.42 - head * 0.3 ) * vLook.x : 0.0 );
  float foam = vLook.z * vLook.z * step( 0.55, chance( vec2( px.x, px.y - floor( uTime * 9.0 ) ) ) ) * 1.6; v += foam;
  vec3 s = uInks[ int( clamp( v * 5.0 + 0.5, 0.0, 5.0 ) ) ];
  gl_FragColor = vec4( mix( s, uHaze, vLook.y ), 1.0 );
  #include <colorspace_fragment>
}` }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = "dino falls"; scene.add(mesh);
    return {};
  }, "dino");

  // ==========================================================================
  //  Ruchome figurki. Cała kraina ma je w jednej siatce (LIFE): długoszyje dinozaury, pterozaury, ważki, oczy w dziuplach, pływak
  //  w rzece (rusza nim dinoRiver), a przy chacie drzwi, zegary i bocian (dinoHome).
  // ==========================================================================
  const LIFE = VX.puppet("dinoLife", "dino");
  // rysuje w klockach zamiast w pikselach
  const inBlocks = (draw) => (b) => { const old = b.m, big = new THREE.Matrix4().makeScale(N, N, N); b.transform(old ? old.clone().multiply(big) : big); draw(b); b.transform(old); };
  // część z pudełek w pikselach: [[barwnik, [pudełko, ...], obrazek], ...]
  const made = (...layers) => inBlocks((b) => { for (const [tint, list, tile = "dinoLime", more] of layers) for (const p of list) b.box(...p.map((v) => v * PX), tile, { tint, ...more }); });
  const WHITE = [1, 1, 1], BLACK = [0.13, 0.13, 0.17], CORAL = [0.88, 0.27, 0.17], BRASS = [0.98, 0.7, 0.26], GOLD = [1.1, 0.95, 0.52];

  // ---------- długoszyje dinozaury ----------
  // [x, z, w którą stronę patrzy, wielkość, ziarno]. Barwy jak w oddali: są tłem, a nie kimś, kogo można spotkać
  const GIANTS = [[12.4, -26, 1, 1, 0], [46.6, -27, -1, 1.04, 3.4]];
  const NECK = [[0.86, 1.3], [0.74, 1.2], [0.64, 1.15], [0.56, 1.1], [0.49, 1.05], [0.43, 1], [0.38, 0.9]];      // ogniwa szyi od karku: [promień, długość]
  const TAIL = [[0.92, 1.5], [0.7, 1.5], [0.5, 1.4], [0.34, 1.4], [0.2, 1.3]];
  // Pozy: o ile każde ogniwo jest pochylone do przodu (radiany od pionu), na końcu głowa (0 = pysk poziomo, dodatni w dół); wynik to
  // obroty stawów. Je liście z palmy, żuje z głową wyżej, czasem podnosi głowę i rozgląda się.
  const joints = (list) => Float32Array.from(list, (v, i) => (i ? list[i - 1] : 0) - v);
  const EAT = joints([0.98, 0.84, 0.56, 0.3, 0.2, 0.42, 0.86, 0.36]), CHEW = joints([0.86, 0.72, 0.46, 0.2, 0.06, 0.24, 0.62, 0.12]);
  const GAZE = joints([0.62, 0.5, 0.3, 0.08, -0.06, 0.04, 0.34, -0.2]);
  // Profil głowy co jedną komórkę s od potylicy (x) do końca pyska: wierzch, spód i pół szerokości; kark jest w punkcie (0, 0). W klockach
  const SKULL = {
    x: -0.625, s: 0.125, top: [0.5, 0.75, 1, 1.125, 1.25, 1.25, 1.25, 1.125, 1, 0.875, 0.875, 0.875, 1, 1, 0.875, 0.875, 0.75, 0.625],
    low: [0, -0.25, -0.25, -0.25, -0.125, 0, 0.125, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.375],
    wide: [0.25, 0.375, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.375, 0.375, 0.375, 0.375, 0.375, 0.375, 0.375, 0.375, 0.375, 0.25],
  };

  // ---------- pływak: mały długoszyi w rzece; płynie w lewo, znad wody widać garb, szyję i głowę ----------
  const SWIM_NECK = [[0.27, 0.46], [0.24, 0.44], [0.21, 0.42], [0.19, 0.4], [0.17, 0.36]];
  const SWIM_SKULL = {
    x: -0.25, s: 0.0625, top: [0.25, 0.375, 0.4375, 0.5, 0.5, 0.5, 0.4375, 0.375, 0.3125, 0.3125, 0.375, 0.375, 0.3125, 0.25, 0.1875],
    low: [0, -0.0625, -0.125, -0.125, -0.0625, 0, 0.0625, 0.0625, 0.0625, 0.0625, 0.0625, 0.0625, 0.0625, 0.0625, 0.125],
    wide: [0.125, 0.1875, 0.25, 0.25, 0.25, 0.25, 0.25, 0.1875, 0.1875, 0.1875, 0.1875, 0.1875, 0.1875, 0.1875, 0.125],
  };

  // ---------- pterozaur: rozpiętość sześciu klocków, przelatuje wysoko i daleko ----------
  const RUST = [0.3, 0.13, 0.17], SAIL = [0.66, 0.25, 0.17], FOLD = [0.5, 0.18, 0.15], DUSK = [0.2, 0.1, 0.14];
  // błona skrzydła z pasków po osiem pikseli: z od nasady do końca, [x u nasady, x na końcu] przodu i tyłu; z przodu grubsza kość
  const sail = (side, y, z0, z1, front, back) => {
    const bone = [], skin = [], fold = [];
    for (let z = z0, i = 0; z < z1; z += 8, i++) {
      const q = (z + 4 - z0) / (z1 - z0), x1 = Math.round(lerp(...front, q)), x0 = Math.min(x1 - 6, Math.round(lerp(...back, Math.sqrt(q)))), a = side > 0 ? z : -z - 8;
      (i % 3 === 2 ? fold : skin).push([x0, y - 1, a, x1 - 4, y + 1, a + 8]); bone.push([x1 - 4, y - 2, a, x1, y + 2, a + 8]);
    }
    return made([RUST, bone], [SAIL, skin], [FOLD, fold]);
  };
  const FLIER = {
    body: { at: [0, 0, 0], draw: made([RUST, [[-26, -5, -5, 16, 6, 5], [16, -2, -3, 30, 7, 3], [-34, -3, -3, -26, 2, 3]]], [SAIL, [[-20, -7, -4, 14, -5, 4]]],
      [DUSK, [[-46, -2, -4, -34, 0, -2], [-46, -2, 2, -34, 0, 4]]]) },
    head: { at: [29, 3, 0], parent: "body", draw: made([RUST, [[28, -1, -4, 42, 11, 4], [42, 1, -3, 54, 8, 3], [54, 2, -2, 66, 6, 2], [66, 3, -1, 76, 5, 1]]],
      [CORAL, [[16, 9, -1.5, 30, 14, 1.5], [6, 13, -1.5, 20, 18, 1.5]]], [BLACK, [[36, 6, 4, 39, 9, 4.6], [36, 6, -4.6, 39, 9, -4]]]) },
    armL: { at: [4, 3, -5], parent: "body", draw: sail(-1, 3, 5, 45, [14, 26], [-24, -10]) }, handL: { at: [20, 3, -45], parent: "armL", draw: sail(-1, 3, 45, 93, [26, -14], [-10, -24]) },
    armR: { at: [4, 3, 5], parent: "body", draw: sail(1, 3, 5, 45, [14, 26], [-24, -10]) }, handR: { at: [20, 3, 45], parent: "armR", draw: sail(1, 3, 45, 93, [26, -14], [-10, -24]) },
  };
  // przeloty: [sekunda startu, x od, x do, z od, z do, ile stopni nad horyzontem]; nad głowami długoszyich, a jeszcze w leżącym oknie.
  // Cała runda trwa SKY_ROUND sekund, jeden przelot CROSSING
  const CROSSING = 23, SKY_ROUND = 44, FLIGHTS = [[0, -36, 88, -72, -38, 5.1], [1.5, -40, 84, -75, -41, 5.7], [22, 88, -40, -68, -44, 5.3]];

  // ---------- ważki: wiszą w miejscu, a potem przeskakują do następnego ----------
  const dart = (tint, ring) => ({
    body: { at: [0, 0, 0], draw: made([tint, [[6, -2, -2, 9, 1.6, 2], [1.6, -1.8, -1.6, 6, 2, 1.6], [-4, -0.8, -0.8, 1.6, 1, 0.8]]], [ring, [[-7, -0.8, -0.8, -4, 1, 0.8]]],
      [tint, [[-11, -0.7, -0.7, -7, 0.8, 0.7]]], [BLACK, [[7, -0.6, 2, 9.4, 1.4, 2.8], [7, -0.6, -2.8, 9.4, 1.4, -2]]]) },
    wingL: { at: [3, 2, 0], parent: "body", draw: made([WHITE, [[3.4, 2, -12, 5.6, 2.4, -0.6], [0.4, 2, -10.4, 2.8, 2.4, -0.6]]]) },
    wingR: { at: [3, 2, 0], parent: "body", draw: made([WHITE, [[3.4, 2, 0.6, 5.6, 2.4, 12], [0.4, 2, 0.6, 2.8, 2.4, 10.4]]]) },
  });
  // cztery przystanki każdej: x, y i z; y nad ścieżką, a przed ścianą (z > 0) ujemne
  const DARTS = [[5.2, 2.1, -2, 7.6, 2.7, -2.6, 6.4, 1.5, -1.6, 4, 3.1, -2.3], [11.7, 1.7, -1.7, 13.3, 2.3, -2.5, 14.7, 1.4, -1.5, 12.8, 1.2, -2.1],
    [19.7, -2.3, 1.4, 21.7, -1.6, 1.2, 22.9, -2.8, 1.5, 20.8, -3.4, 1.4],
    [30.4, -2.7, 1.3, 32.3, -3.2, 1.5, 33.5, -2, 1.2, 31.6, -1.4, 1.3], [42.5, 1.9, -1.8, 44.3, 1.3, -2.3, 45.3, 2.3, -2.6, 43.5, 2.8, -1.7]];

  // ---------- oczy w dziuplach: patrzą za krową, a gdy podejdzie blisko, chowają się ----------
  // [x, y nad ścieżką, z]: dziupla wystaje przed korę pnia
  const HOLES = [[2.6, 4.4, -3.3], [36.05, 6.3, -3.45]];
  // okrągłe rzeczy z wierszy pudełek: promień w bok i w górę, z od-do
  const oval = (rx, ry, z0, z1, step = 2) => { const rows = []; for (let y = -ry; y < ry; y += step) { const w = Math.round(rx * Math.sqrt(1 - ((y + step / 2) / ry) ** 2));
    rows.push([-w, y, z0, w, y + step, z1]); } return rows; };
  const eyes = (rows) => rows.flatMap(([x0, y0, z0, x1, y1, z1]) => [[x0 - 5, y0, z0, x1 - 5, y1, z1], [x0 + 5, y0, z0, x1 + 5, y1, z1]]);
  const HOLE = {
    knot: { at: [0, 0, 0], draw: made([[0.9, 0.86, 0.78], oval(16, 14, -14, 0), "dinoBark1"], [WHITE, oval(12, 10, -14, 0.6), "dinoInk"]) },
    pair: { at: [0, 0, 0], parent: "knot", looks: {
      open: made([[1.3, 1.08, 0.46], eyes(oval(4, 4, 0.6, 1.2, 1)), "dinoLime", { glow: 0.3 }]),
      shut: made([[0.62, 0.5, 0.26], [[-8, -1, 0.6, -2, 0, 1.2], [2, -1, 0.6, 8, 0, 1.2]]]),
    } },
    pupils: { at: [0, 0, 0], parent: "knot", draw: made([WHITE, eyes(oval(1.6, 2, 1.2, 1.6, 1)), "dinoInk"]) },
  };

  // ---------- bocian i zegary przy chacie ----------
  const BIRD = {
    legs: { at: [0, 0, 0], draw: made([CORAL, [[-0.6, 0, 0.6, 0.4, 7, 1.6], [-0.6, 3, -1.6, 0.4, 7, -0.6], [0.4, 3, -1.5, 2.4, 4, -0.7], [-1.6, 0, 0.5, 1.8, 0.8, 1.7]]]) },
    body: { at: [0, 7, 0], draw: made([WHITE, [[-5, 6.4, -2.6, 4, 11, 2.6], [-3.6, 6, -2, 3, 12, 2], [3, 8, -1.8, 5, 12.2, 1.8]]],
      [BLACK, [[-9, 6.6, -2.2, -4, 9, 2.2], [-6, 7, 2.5, -1, 10, 3.2], [-6, 7, -3.2, -1, 10, -2.5]]]) },
    neck: { at: [4, 11, 0], parent: "body", draw: made([WHITE, [[3, 10.4, -1.2, 5.2, 16, 1.2]]]) },
    head: { at: [4, 16, 0], parent: "neck", draw: made([WHITE, [[2.4, 15.4, -1.8, 6.2, 18.8, 1.8]]], [CORAL, [[6, 16.6, -0.6, 13, 17.8, 0.6]]],
      [BLACK, [[4, 16.9, 1.7, 5.1, 18, 2.1], [4, 16.9, -2.1, 5.1, 18, -1.7]]]) },
    beak: { at: [6, 16.5, 0], parent: "head", draw: made([[0.7, 0.2, 0.13], [[6, 15.8, -0.5, 12, 16.6, 0.5]]]) },
  };
  // Zegar: mosiężna koperta z wierszy o szerokości wziętej z koła, przed nią tarcza z obrazka. kind 0 to budzik, 1 zegarek na kółku
  const EXTRAS = [[[-8, 6, -1.6, -3, 10, 1.6], [3, 6, -1.6, 8, 10, 1.6], [-0.8, 8, -0.8, 0.8, 10.6, 0.8], [-6.4, -10, -1, -4.6, -6, 1], [4.6, -10, -1, 6.4, -6, 1]],
    [[-1, 7.6, -0.8, 1, 10, 0.8], [-2.6, 10, -0.6, 2.6, 11, 0.6], [-2.6, 13, -0.6, 2.6, 14, 0.6], [-3.4, 10.6, -0.5, -2.4, 13.4, 0.5], [2.4, 10.6, -0.5, 3.4, 13.4, 0.5]]];
  const CLOCKS = [2.4, 1.6].map((deep, kind) => ({
    case: { at: [0, 0, 0], draw(b) {
      made([GOLD, EXTRAS[kind]])(b);
      inBlocks((s) => {
        for (let y = -8; y < 8; y += 2) {
          const w = Math.round(Math.sqrt(64 - (y + 1) ** 2)), at = [-w * PX, y * PX, -deep * PX, w * PX, (y + 2) * PX, deep * PX];
          s.box(...at, { all: "dinoLime", front: null }, { tint: BRASS }); s.box(...at, { front: ["dinoDial", (8 + kind * 16 - w) * PX, (24 + y) * PX] });
        }
      })(b);
    } },
    short: { at: [0, 0, 0], parent: "case", draw: made([WHITE, [[-0.8, -1, deep + 0.1, 0.8, 3.6, deep + 0.5]], "dinoInk"]) },
    long: { at: [0, 0, 0], parent: "case", draw: made([WHITE, [[-0.6, -1, deep + 0.6, 0.6, 5, deep + 1]], "dinoInk"]) },
  }));

  VX.add("dinoLife", (env) => {
    const { world, scene } = env, F = world.floor, { floor } = env.parts.dino, carve = VX.shapes.sculptor(env);
    // Bryła z sześcianów w układzie części: range(x, z) → [y od, do]; dir = -1 odbija ją w lewo. Rzeźbiarz odrzuca ściany odwrócone od
    // kamery, więc rzeźbimy w środku krainy (MID), a potem przesuwamy z powrotem. tone → 0 bok, 1 pysk, plamy i pazury, 2 w słońcu, 3 w cieniu
    const hides = (...names) => ({ tiles: names.map(VX.tex.layer) }), FLANK = hides("dinoHide0", "dinoHide1"), COAT = [FLANK, hides("dinoHidePale"), hides("dinoHideLit0", "dinoHideLit1"), FLANK];
    const MID = [24, F + 2, -20], SHADE = [0.72, 0.8, 0.9], SKIN = [1, 1, 1], flatly = () => [0, 0, 0];
    const body = (dir, [ax, ay], [x0, y0, z0], [x1, y1, z1], range, tone, { s = 0.25, h = s, round = null } = {}) => (b) => {
      const n = [Math.round((x1 - x0) / s), Math.round((y1 - y0) / h), Math.round((z1 - z0) / s)], from = [MID[0] + (dir > 0 ? x0 : -x1), MID[1] + y0, MID[2] + z0];
      const at = (x, z) => { const r = range((x - MID[0]) * dir, z - MID[2]); return r && [r[0] + MID[1], r[1] + MID[1]]; };
      const local = (f) => (x, y, z, id) => f((x - MID[0]) * dir, y - MID[1], z - MID[2], id), look = local(tone), out = round && local(round);
      const o = { skins: COAT, skin: (id, x, y, z) => look(x, y, z, id), tint: (x, y, z) => look(x, y, z) === 3 ? SHADE : SKIN,
        round: out ? (x, y, z) => { const v = out(x, y, z); return [v[0] * dir, v[1], v[2]]; } : flatly }, old = b.m;
      const big = new THREE.Matrix4().makeScale(N, N, N), back = new THREE.Matrix4().makeTranslation(ax - MID[0], ay - MID[1], -MID[2]);
      b.transform((old ? old.clone() : new THREE.Matrix4()).multiply(big).multiply(back));
      carve({ s: { box() {} } }, from, n, s, h, at, o); carve({ s: b }, from, n, s, h, at, o); b.transform(old);
    };
    const P = (x, y, z = 0) => [x * N, y * N, z * N];
    // szyja z ogniw, które stoją pionowo jedno na drugim (pozę nadają obroty). Zwraca koniec: [x, y]
    function neckOf(parts, dir, [x, y], parent, list, s) {
      list.forEach(([r, long], i) => {
        const at = [x, y], thin = list[i + 1] ? list[i + 1][0] : r * 0.92;           // zwęża się do grubości następnego ogniwa, więc na stawie nie ma progu
        parts["neck" + i] = { at: P(...at), parent: i ? "neck" + (i - 1) : parent, draw: body(dir, at, [-1, -0.75, -1], [1, Math.ceil((long + r) * 4) / 4, 1], (px, pz) => {
          const d = Math.hypot(px, pz); if (d >= r) return null;
          return [-0.6 * Math.sqrt(r * r - d * d), d < thin ? long + 0.6 * Math.sqrt(thin * thin - d * d) : long * (r - d) / (r - thin)];
        }, (px) => px * dir < -r * 0.45 ? 2 : px * dir > r * 0.5 ? 3 : 0, { s, h: s * 2, round: (px, py, pz) => [px / r, 0, pz / r] }) };
        y += long;
      });
      return [x, y];
    }
    // Głowa według profilu: ruchoma żuchwa, a na niej i na oczach miny. eye = [x, y, pół szerokości] oka
    function headOf(parts, dir, [hx, hy], parent, k, [ex, ey, er], gape) {
      const last = k.top.length - 1, col = (x) => clamp(Math.floor((x - k.x) / k.s), 0, last), long = (last + 1) * k.s, half = Math.max(...k.wide),
        high = Math.ceil(Math.max(...k.top) / k.s) * k.s, low = Math.min(...k.low);
      parts.head = { at: P(hx, hy), parent, draw: body(dir, [hx, hy], [k.x, low, -half], [k.x + long, high, half], (x, z) => {
        const i = col(x), w = k.wide[i]; return Math.abs(z) > w ? null : [k.low[i], k.top[i] - (Math.abs(z) > w - k.s ? k.s * 2 : 0)];
      }, (x, y, z, id) => id === "top" || y > k.top[col(x)] - k.s * 2.1 ? 2 : (x > ex + er && y < high * 0.42) || y < 0 ? 1 : 0, { s: k.s }) };
      if (gape) parts.jaw = { at: P(hx + 0.05 * dir, hy + 0.2), parent: "head", draw: body(dir, [hx + 0.05 * dir, hy + 0.2], [0, -0.25, -0.375], [1.375, 0, 0.375],
        (x, z) => Math.abs(z) > (x > 1.2 ? 0.2 : 0.32) ? null : [x > 1 ? -0.125 : -0.25, 0], () => 1, { s: k.s }) };
      const box = (b, x0, y0, x1, y1, z, tile, tint = WHITE) => b.box(...P(hx + (dir > 0 ? x0 : -x1), hy + y0, half - 0.1), ...P(hx + (dir > 0 ? x1 : -x0), hy + y1, half + z), tile, { tint });
      const nose = (b) => box(b, k.x + long - er * 1.9, high * 0.56, k.x + long - er * 1.3, high * 0.56 + er * 0.5, 0.02, "dinoInk"),
        lid = (b, tile) => box(b, ex - er, ey - er, ex + er, ey + er, 0.03, tile);
      parts.eyes = { at: P(hx, hy), parent: "head", looks: {
        open(b) { nose(b); lid(b, "dinoHidePale"); box(b, ex - er * 0.6, ey - er * 0.9, ex + er * 0.86, ey + er * 0.78, 0.05, "dinoInk");
          box(b, ex + er * 0.18, ey + er * 0.1, ex + er * 0.66, ey + er * 0.6, 0.07, "dinoLime"); },
        shut(b) { nose(b); lid(b, "dinoHide0"); box(b, ex - er, ey - er * 0.5, ex + er, ey - er * 0.16, 0.05, "dinoInk"); },
      } };
    }

    // Tułów z profilu co pół klocka od zadu (x = -3) do piersi: grzbiet, brzuch i pół szerokości; w przekroju jest owalny
    const BACK = [4, 4.5, 4.85, 5.1, 5.25, 5.3, 5.25, 5.15, 5.05, 5, 4.9, 4.65, 4.1], BELLY = [3.5, 3, 2.5, 2.15, 1.95, 1.85, 1.85, 1.9, 2, 2.15, 2.4, 2.9, 3.6];
    const WIDTH = [0.3, 0.8, 1.05, 1.2, 1.3, 1.35, 1.35, 1.3, 1.25, 1.15, 1, 0.75, 0.4];
    // jasne plamy na boku: [x, ile nad środkiem boku, promień]
    const DAPPLES = [[-1.75, 0.2, 0.3], [-0.75, -0.05, 0.42], [0.35, 0.1, 0.36], [1.35, -0.1, 0.26]];
    const along = (list, x) => { const u = clamp((x + 3) * 2, 0, 11.999), i = Math.floor(u); return lerp(list[i], list[i + 1], u - i); };
    const LEGS = [[1.5, 0.74], [-1.6, 0.78], [0.95, -0.72], [-1, -0.72]], THIGH = 0.8, ANKLE = 0.44;              // nogi: [x, z]; u góry grubsze niż przy ziemi
    const giant = (dir) => {
      const mid = (x) => lerp(along(BELLY, x), along(BACK, x), 0.56), legAt = (x, z) => LEGS.find(([lx, lz]) => Math.hypot(x - lx, z - lz) < THIGH);
      const parts = {
        body: { at: P(0, 0), draw: body(dir, [0, 0], [-3, 0, -1.75], [3, 5.5, 1.75], (x, z) => {
          const m = mid(x), r = 1 - (z / along(WIDTH, x)) ** 2, e = r > 0 ? Math.sqrt(r) : 0, leg = legAt(x, z), d = leg ? Math.hypot(x - leg[0], z - leg[1]) : 0;
          const top = e ? m + (along(BACK, x) - m) * e : 0; if (!leg) return e ? [m - (m - along(BELLY, x)) * e, top] : null;
          return [Math.max(0, d - ANKLE) / (THIGH - ANKLE) * 2.6, Math.max(top, 3.1 + 0.5 * Math.sqrt(1 - (d / THIGH) ** 2))];
        }, (x, y, z, id) => {
          const m = mid(x), low = along(BELLY, x); if (y < low + 0.1 && z < 0) return 3;                    // nogi z drugiej strony
          if (id === "top" || y > lerp(m, along(BACK, x), 0.62)) return 2;
          if (y < 0.26) return 1; if (y < lerp(m, low, 0.6) && !(legAt(x, z) && z > 0.8)) return 3;
          return z > 0.4 && DAPPLES.some(([sx, up, r]) => Math.hypot(x - sx, y - m - up) < r) ? 2 : 0;
        }, { h: 0.125, round: (x, y, z) => {
          const leg = y < along(BELLY, x) && legAt(x, z); if (leg) return [(x - leg[0]) / THIGH, 0, (z - leg[1]) / THIGH]; return [x / 5, (y - mid(x)) / 1.6, z / 1.4];
        } }) },
      };
      headOf(parts, dir, neckOf(parts, dir, [2.2 * dir, 4.35], "body", NECK, 0.125), "neck" + (NECK.length - 1), SKULL, [0.25, 0.78, 0.22], true);
      let x = -2.4 * dir;
      TAIL.forEach(([r, long], i) => {
        const next = TAIL[i + 1] ? TAIL[i + 1][0] : 0.08, at = [x, 3.7];
        parts["tail" + i] = { at: P(...at), parent: i ? "tail" + (i - 1) : "body", draw: body(dir, at, [-long - 0.5, -1, -1], [0.75, 1, 1], (px, pz) => {
          const e = px > 0 ? r * Math.sqrt(Math.max(0, 1 - (px / 0.6) ** 2)) : px < -long ? next * Math.sqrt(Math.max(0, 1 - ((px + long) / 0.4) ** 2)) : lerp(r, next, -px / long);
          return e * e > pz * pz ? [-Math.sqrt(e * e - pz * pz), Math.sqrt(e * e - pz * pz)] : null;
        }, (px, py, pz, id) => id === "top" || py > r * 0.35 ? 2 : py < -r * 0.4 ? 3 : 0, { h: 0.125, round: (px, py, pz) => [0, py / r, pz / r] }) };
        x -= long * dir;
      });
      return parts;
    };
    // pływak ma początek na powierzchni wody; pod nią kończy się tak, żeby nic nie wystawało, gdy się kołysze
    const swimmer = () => {
      const hump = (cx, rx, high, deep) => (x, z) => { const r = 1 - ((x - cx) / rx) ** 2 - (z / 0.5) ** 2; return r > 0 ? [-deep * Math.sqrt(r) - 0.1, high * Math.sqrt(r)] : null; },
        tone = (high) => (x, y, z, id) => id === "top" || y > high * 0.6 ? 2 : 0;
      const parts = { body: { at: P(0, 0), draw: body(-1, [0, 0], [-1, -0.75, -0.5], [1, 0.75, 0.5], hump(0, 1, 0.52, 0.6), tone(0.52), { s: 0.0625 }) } };
      parts.tail = { at: P(0, 0), parent: "body", draw: body(-1, [0, 0], [-2, -0.5, -0.5], [-1.25, 0.5, 0.5], hump(-1.62, 0.36, 0.24, 0.3), tone(0.24), { s: 0.0625 }) };
      headOf(parts, -1, neckOf(parts, -1, [-0.72, 0], "body", SWIM_NECK, 0.0625), "neck" + (SWIM_NECK.length - 1), SWIM_SKULL, [0.12, 0.3, 0.09], false);
      return parts;
    };
    const { dolls, mat } = LIFE.troupe(env,
      [...GIANTS.map(([, , dir]) => giant(dir)), ...FLIGHTS.map(() => FLIER),
        ...DARTS.map((d, i) => dart(d[2] > 0 ? [0.22, 0.86, 0.84] : [0.95, 0.34, 0.5], d[2] > 0 ? [0.12, 0.5, 0.62] : [0.62, 0.16, 0.36])),
      ...HOLES.map(() => HOLE), swimmer(), DOOR, BIRD, ...SPOTS.map(([, , kind]) => CLOCKS[kind])], { name: "dino life", shadow: false });
    const take = (n) => dolls.splice(0, n),
      giants = take(GIANTS.length).map((d, i) => ({ d, dir: GIANTS[i][2], seed: GIANTS[i][4], neck: NECK.map((_, j) => d["neck" + j]), tail: TAIL.map((_, j) => d["tail" + j]) }));
    const fliers = take(FLIGHTS.length), darts = take(DARTS.length), holes = take(HOLES.length), [swim, door, bird] = take(3), clocks = dolls;
    giants.forEach(({ d }, i) => { const [x, z, , size] = GIANTS[i]; d.root.position.set(x, floor(x, z) - 0.05, z); d.root.scale.setScalar(size / N); });
    holes.forEach((d, i) => { const [x, y, z] = HOLES[i]; d.root.position.set(x, F + y, z); });

    const pose = new Float32Array(8), ROUND = 24;                                  // tyle sekund trwa skubanie, żucie i rozglądanie się
    function moveGiant({ d, dir, seed, neck, tail }, t) {
      const q = ((t + seed * 3.1) % ROUND) / ROUND, chew = smoothstep(0.3, 0.38, q) - smoothstep(0.9, 1, q), gaze = smoothstep(0.62, 0.7, q) - smoothstep(0.86, 0.94, q);
      for (let i = 0; i < 8; i++) pose[i] = lerp(lerp(EAT[i], CHEW[i], chew), GAZE[i], gaze) + Math.sin(t * 0.5 + seed - i * 0.4) * 0.012;
      const bite = q < 0.3 ? Math.max(0, Math.sin(q / 0.3 * Math.PI * 6)) : 0;       // sześć kęsów
      for (let i = 0; i < 7; i++) { neck[i].rotation.z = pose[i] * dir; neck[i].rotation.y = -gaze * 0.09 * dir * Math.sin(t * 0.35 + seed); }
      d.head.rotation.z = (pose[7] - bite * 0.12) * dir; d.jaw.rotation.z = -(bite * 0.4 + (chew > 0.5 && gaze < 0.5 ? (0.5 + 0.5 * Math.sin(t * 5)) * 0.24 : 0)) * dir;
      for (let i = 0; i < 5; i++) { tail[i].rotation.z = (0.2 - i * 0.03 + Math.sin(t * 0.55 + seed - i * 0.5) * 0.05) * dir; tail[i].rotation.y = Math.sin(t * 0.42 + seed - i * 0.6) * 0.1; }
      d.body.scale.y = 1 + Math.sin(t * 0.9 + seed) * 0.006; d.look("eyes", (t + seed * 7) % 5.3 < 0.16 ? "shut" : "open");
    }
    // szybuje, a co parę sekund macha skrzydłami; leci tam, gdzie patrzy
    function moveFlier(d, i, t) {
      const [start, x0, x1, z0, z1, deg] = FLIGHTS[i], q = ((t + SKY_ROUND - start) % SKY_ROUND) / CROSSING; if (q >= 1) { d.root.position.y = -60; return; }      // odpoczywa pod wodą
      const beat = (t * 0.24 + i * 0.4) % 1, power = smoothstep(0.4, 0.5, beat) - smoothstep(0.9, 1, beat), a = t * 6.6 + i, lift = Math.sin(a) * power;
      const z = lerp(z0, z1, q), y = 5.74 + (24.5 - z) * Math.tan(deg * Math.PI / 180);
      d.root.position.set(lerp(x0, x1, q), F + y + Math.sin(t * 0.6 + i) * 0.3 - lift * 0.12, z); d.root.scale.setScalar(1.5 * PX);
      d.root.rotation.y = Math.atan2(z0 - z1, x1 - x0) - (x1 > x0 ? 0.12 : -0.12); d.body.rotation.x = Math.sin(t * 0.5 + i) * 0.08;
      const up = 0.2 + lift * 0.62, tip = -0.16 + Math.sin(a - 1) * power * 0.5; d.armL.rotation.x = up; d.armR.rotation.x = -up; d.handL.rotation.x = tip; d.handR.rotation.x = -tip;
      d.head.rotation.z = -0.06 - lift * 0.08;
    }
    const facing = (way) => way > 0 ? -0.55 : 0.55 - Math.PI;                       // trochę do widza, żeby było widać skrzydła
    function moveDart(d, i, t) {
      const stops = DARTS[i], k = t / 2.7 + i * 1.37, n = Math.floor(k), u = k - n, a = n % 4 * 3, b = (n + 1) % 4 * 3, was = (n + 3) % 4 * 3, dash = smoothstep(0.8, 1, u),
        low = stops[2] > 0 ? -1 : 1;
      d.root.position.set(lerp(stops[a], stops[b], dash), F + lerp(stops[a + 1], stops[b + 1], dash) + Math.sin(t * 2.7 + i) * 0.04,
        lerp(stops[a + 2], stops[b + 2], dash) + Math.sin(t * 1.9 + i * 2) * 0.03 * low);
      d.root.rotation.y = lerp(facing(stops[a] - stops[was]), facing(stops[b] - stops[a]), smoothstep(0.2, 0.46, u)); d.root.rotation.z = -0.3 * Math.sin(Math.PI * dash);
      const flap = Math.sin(t * 41 + i * 2) * 0.5; d.wingL.rotation.x = 0.16 + flap; d.wingR.rotation.x = -d.wingL.rotation.x;
    }
    function moveHole(d, i, t) {
      const [x, y] = HOLES[i], dx = env.hero.x - x, blink = (t + i * 1.7) % 4.1, near = Math.abs(dx) < 2 && Math.abs(env.hero.y - F - y) < 3;
      const shut = near || blink < 0.14 || (blink > 0.3 && blink < 0.4); d.look("pair", shut ? "shut" : "open"); d.show("pupils", !shut);
      d.pupils.position.set(clamp(dx * 0.2, -1.5, 1.5), clamp((env.hero.y - F - y) * 0.2, -1, 1), 0);
    }
    function move() {
      const { t } = VX.clock;
      for (const g of giants) moveGiant(g, t); for (let i = 0; i < fliers.length; i++) moveFlier(fliers[i], i, t);
      for (let i = 0; i < darts.length; i++) moveDart(darts[i], i, t); for (let i = 0; i < holes.length; i++) moveHole(holes[i], i, t);
    }
    return { giants, fliers, darts, holes, swim, door, bird, clocks, reset: move, update: move };
  }, "dino");

  // ==========================================================================
  //  Droga do domu: okno w czasie za chatą, drzwi, zegary i bocian. Po dojściu do domu (env.world.won) drzwi się otwierają, bije z nich
  //  ciepłe światło, sypie się konfetti, a obręcz i wskazówki zegarów kręcą się coraz szybciej.
  // ==========================================================================
  const RING = { x: 47.05, y: 3.02, z: -2.74, r: 2.86 };                          // środek (y względem ścieżki) i promień okna
  // zegary wokół okna: [x od środka, y nad ścieżką, który, wielkość]
  const SPOTS = [[-2.3, 5.15, 0, 1.16], [-1.15, 6.12, 1, 0.92], [0.35, 6.4, 0, 0.8], [1.75, 5.85, 1, 1.04], [2.85, 4.75, 0, 0.9]];
  const DOOR = (() => {
    const { door: [d0, d1, high], sill } = HOUSE, side = (tile, y) => ({ front: [tile, 0, y], right: [tile, 0, y], back: [tile, 0, y] });
    return { leaf: { at: [d0 * N, sill * N, -0.03 * N],
      draw: inBlocks((b) => { b.box(d0, sill, -0.05, d1, sill + 1, 0, side("dinoDoor", 0)); b.box(d0, sill + 1, -0.05, d1, sill + high, 0, side("dinoPane", 0.75)); }) } };
  })();

  VX.add("dinoHome", (env) => {
    const { scene, own, world } = env, F = world.floor, CX = RING.x, CY = F + RING.y, wide = RING.r + 0.9;
    // ---------- okno w czasie ----------
    // Koło, a w nim dzisiejszy dzień: niebo z obłokami, pola i wiatrak z krainy 1. Bliższe rzeczy przesuwają się w nim mniej niż dalekie,
    // jak w prawdziwym oknie. Dokoła złota obręcz zegara z dwunastoma kreskami (uTurn = jej obrót) i pasma światła.
    const uniforms = { uTime: VX.tex.uniforms.uTime, uTurn: { value: 0 }, uJoy: { value: 0 }, uEye: { value: env.camera.position } };
    const mat = own(new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: `
varying vec2 vAt;
uniform float uTime, uTurn, uJoy;
uniform vec3 uEye;
${CHANCE}
float noise( vec2 p ) { vec2 i = floor( p ), f = p - i; f *= f * ( 3.0 - 2.0 * f );
  return mix( mix( chance( i ), chance( i + vec2( 1, 0 ) ), f.x ), mix( chance( i + vec2( 0, 1 ) ), chance( i + vec2( 1, 1 ) ), f.x ), f.y ); }
vec3 ink( int hex ) { vec3 c = vec3( float( hex >> 16 & 255 ), float( hex >> 8 & 255 ), float( hex & 255 ) ) / 255.0;
  return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, c ) ); }
vec3 view( vec2 p ) {
  float move = uEye.x - ${CX.toFixed(2)}, y = p.y; vec2 c = floor( ( p - vec2( move * 0.86 - uTime * 0.03, 0.0 ) ) * 32.0 ) / 32.0;
  float v = y * 0.9 + 0.7 + ( noise( c * 2.0 ) - 0.5 ) * 0.3;                       // niebo: jaśniejsze nad polami
  vec3 s = v < 0.3 ? ink( 0xe4f5ff ) : v < 0.9 ? ink( 0xc4e8ff ) : v < 1.6 ? ink( 0x9dd5fb ) : v < 2.4 ? ink( 0x78c0f5 ) : ink( 0x5cabec );
  float puff = noise( c * vec2( 0.9, 1.7 ) + 5.0 ) * 0.7 + noise( c * vec2( 2.6, 4.4 ) ) * 0.3;
  if ( puff > 0.56 && y > - 0.4 ) s = puff > 0.62 || noise( ( c + vec2( - 0.06, 0.09 ) ) * vec2( 0.9, 1.7 ) + 5.0 ) < 0.55 ? ink( 0xffffff ) : ink( 0xdcebf8 );
  float x = floor( ( p.x - move * 0.5 ) * 32.0 ) / 32.0, hill = - 0.62 + 0.2 * sin( x * 0.9 + 1.0 ) + 0.06 * floor( noise( vec2( x * 3.0, 1.0 ) ) * 3.0 );
  if ( y < hill ) s = y > hill - 0.07 ? ink( 0xb7d98a ) : ink( 0x8fbf74 );
  // pole rzepaku i łąka; na skraju wiatrak, śmigła się kręcą
  x = floor( ( p.x - move * 0.2 ) * 32.0 ) / 32.0; hill = - 1.02 + 0.16 * sin( x * 0.7 + 4.4 );
  if ( y < hill ) s = y > hill - 0.3 ? ( mod( floor( x * 32.0 + y * 40.0 ), 5.0 ) < 1.0 ? ink( 0xe0b92c ) : ink( 0xf7dc4c ) ) : ink( 0x7fc24e );
  vec2 m = vec2( floor( ( p.x - move * 0.07 ) * 32.0 ) / 32.0 + 1.86, y + 0.36 );       // środek śmigieł
  float body = 0.16 - m.y * 0.1; if ( m.y < 0.12 && m.y > - 0.72 && abs( m.x ) < body ) s = m.x < - body * 0.3 ? ink( 0xfffaf0 ) : ink( 0xdccfc4 );
  if ( m.y >= 0.0 && m.y < 0.24 && abs( m.x ) < 0.2 - m.y * 0.6 ) s = ink( 0xb5523f );
  float a = atan( m.y, m.x ) + uTime * ( 0.5 + uJoy * 2.0 ), r = length( m ), arm = abs( fract( a / 1.5708 + 0.5 ) - 0.5 ) * 1.5708 * r;
  if ( r < 0.56 && arm < ( r > 0.16 ? 0.055 : 0.02 ) ) s = arm < 0.02 ? ink( 0x7a5230 ) : ink( 0xfff2d8 );
  if ( y < - 1.5 + 0.1 * sin( x * 1.3 ) ) s = noise( vec2( x * 14.0, y * 9.0 ) ) > 0.74 ? ink( 0xfff2f2 ) : ink( 0x67b043 );
  return s;
}
void main() {
  vec2 p = ( floor( vAt * 32.0 ) + 0.5 ) / 32.0; float r = length( p ), a = atan( p.y, p.x ), R = ${RING.r.toFixed(2)};
  if ( p.y < ${(0.03 - RING.y).toFixed(3)} ) discard;                               // nie schodzi do dołu przed progiem
  if ( r < R - 0.4 ) { float edge = smoothstep( R - 1.1, R - 0.4, r ); gl_FragColor = vec4( mix( view( p ), ink( 0xfffbe6 ), floor( edge * edge * 5.0 ) / 5.0 * 0.8 ), 1.0 ); }
  else if ( r < R - 0.3 ) gl_FragColor = vec4( ink( 0xfffdf0 ), 1.0 );
  else if ( r < R ) {
    float k = ( a + uTurn ) * 1.909859, tick = abs( fract( k ) - 0.5 ), mark = mod( floor( k ) + 12.0, 3.0 ) < 1.0 ? 0.13 : 0.06, light = dot( p / r, vec2( - 0.5, 0.86 ) ) * 0.3 + 0.6;
    vec3 gold = light > 0.76 ? ink( 0xffe89a ) : light > 0.5 ? ink( 0xf2bb3a ) : ink( 0xc9862a ); if ( r > R - 0.05 || r < R - 0.26 ) gold = light > 0.6 ? ink( 0xd99a2e ) : ink( 0x93571f );
    if ( r > R - 0.23 && r < R - 0.07 && tick > 0.5 - mark ) gold = ink( 0x6b3a16 );
    gl_FragColor = vec4( gold, 1.0 );
  } else {
    float rays = 0.6 + 0.4 * sin( a * 14.0 + uTurn * 5.0 ) * sin( a * 5.0 - uTurn * 3.0 ),
      l = floor( pow( max( 0.0, 1.0 - ( r - R ) / ( 0.55 + rays * 0.35 ) ), 1.5 ) * ( 0.6 + 0.3 * uJoy ) * 6.0 ) / 6.0;
    if ( l <= 0.0 ) discard; gl_FragColor = vec4( ink( 0xfff3b8 ), l );
  }
  #include <colorspace_fragment>
}` }));
    // po mgle i snopach słońca, które są za nim
    const ring = new THREE.Mesh(own(new THREE.PlaneGeometry(wide * 2, wide * 2)), mat); ring.position.set(CX, CY, RING.z); ring.name = "dino ring"; ring.renderOrder = 2.5; scene.add(ring);

    // ---------- drzwi, zegary, bocian ----------
    const { door: [d0, d1], x: X, z: Z } = HOUSE, { door, bird, clocks } = env.parts.dinoLife;
    door.root.position.set(X, F, Z); bird.root.position.set(X + NEST[0], F + HOUSE.wall + 1.42, Z + NEST[1]); bird.root.rotation.y = -0.35; bird.root.scale.setScalar(1.2 * PX);
    clocks.forEach((c, i) => { const [x, y, , size] = SPOTS[i]; c.root.position.set(CX + x, F + y, RING.z + 0.35); c.root.scale.setScalar(size * PX); });

    // światło z drzwi i z okna, konfetti: jedno rysowanie każde
    // x, y nad ścieżką, z, promień, barwa, moc, o ile bliżej widza
    const mid = X + (d0 + d1) / 2, LAMPS = [[mid, 0.72, Z + 0.06, 1.25, "#ffb94e", 0.8, 0.1], [mid, 0.12, Z + 0.6, 0.95, "#ffd88a", 0.6, 0],
      [X + 1.58, 0.88, Z + 0.06, 0.55, "#ffc860", 0.5, 0.05]];
    const lamp = VX.halos(env, LAMPS.map(([x, y, z, size, color, , pull]) => ({ at: [x, F + y, z], r: size, color, power: 0, pull, beat: 0.12, speed: 0.4 })));
    const COLORS = ["#ff5a7a", "#ffd23c", "#4ecbff", "#8be04e", "#ffffff", "#c78bff"];
    const party = VX.motes(env, { count: 150, x: 13, y: [F - 0.2, F + 8], z: [-1.6, 1.6], size: [0.1, 0.17], colors: COLORS, drift: [0.1, -1.4, 0], sway: 0.4, flutter: true, seed: 5 });
    const SMOKE = [X + 1.79, F + 3.24, Z - 0.88], DYE = VX.dye("#fdf6e6"), GOLD = VX.dye("#ffd860"); let step = 0;
    let since = 0, turn = 0, speed = 0.1, hands = 0, call = 0;
    function show(dt) {
      const t = VX.clock.t, won = world.won; since = won ? since + dt : 0;
      const open = smoothstep(0.35, 1.25, since), joy = smoothstep(0.4, 1.6, since);
      // Domem jest tylko kolumna drzwi. Kto przeskoczył ją i stoi pod oknem, w ostatniej kolumnie, tego drzwi wołają:
      // uchylają się, ich światło pulsuje, a od krowy lecą ku nim złote iskierki (niżej, w tick)
      if (!won) call = VX.approach(call, env.hero.x > world.cols - 1 ? 1 : 0, 3, dt);
      const pulse = Math.sin(t * 3.4), ajar = call * (0.75 + pulse * 0.2), beam = call * (0.65 + pulse * 0.35);
      // 80 pi: wszystkie wzory w obręczy wracają do początku
      speed = won ? VX.approach(speed, 1.5, 1.4, dt) : 0.1; turn = (turn + speed * dt) % 251.32741; hands += dt * (won ? 1 + joy * 9 : 1);
      uniforms.uTurn.value = turn; uniforms.uJoy.value = joy;
      door.leaf.rotation.y = Math.max(ajar, open * 1.9) + Math.sin(Math.min(1, Math.max(0, since - 1.2) / 0.8) * 9) * 0.05 * (since > 1.2 && since < 2 ? 1 : 0);
      for (let i = 0; i < 3; i++) lamp.power(i, Math.round(Math.max(open, i < 2 ? beam : 0) * 20) / 20 * LAMPS[i][5]);      // trzecia lampa świeci w oknie
      party.mesh.visible = since > 0.6;
      clocks.forEach(tickClock);
      // bocian rozgląda się, czasem drapie się dziobem po piersi; gdy wróci krowa, klekocze z zadartą głową
      const look = Math.sin(t * 0.31) > 0.2 ? 0.5 : -0.2, clap = joy * (Math.sin(t * 1.1) > -0.4 ? 1 : 0); bird.head.rotation.y = VX.approach(bird.head.rotation.y, look * (1 - clap), 3, dt);
      bird.neck.rotation.z = VX.approach(bird.neck.rotation.z, clap * 0.34, 7, dt);
      bird.head.rotation.z = VX.approach(bird.head.rotation.z, clap * 0.1 - (Math.sin(t * 0.23 + 1) > 0.86 ? 0.8 : 0) * (1 - clap), 5, dt);
      bird.beak.rotation.z = clap > 0.5 ? -Math.abs(Math.sin(t * 21)) * 0.24 : 0;
    }
    function tickClock(c, i) {
      const t = VX.clock.t; c.root.position.y = F + SPOTS[i][1] + Math.sin(t * 0.8 + i * 1.9) * 0.09; c.root.rotation.z = Math.sin(t * 0.6 + i * 2.3) * 0.14;
      c.root.rotation.y = Math.sin(t * 0.45 + i) * 0.3;
      c.long.rotation.z = -(hands * (0.5 + i * 0.07) + i) % 6.2831853; c.short.rotation.z = -(hands * (0.5 + i * 0.07) / 12 + i * 2.1) % 6.2831853;
    }
    return {
      party, door, ring, clocks,
      reset() { since = call = 0; speed = 0.1; door.leaf.rotation.y = 0; bird.neck.rotation.z = bird.head.rotation.z = bird.head.rotation.y = bird.beak.rotation.z = 0; show(0); },
      tick() {
        const { spawn } = env.parts.fx, k = hash(++step, 7) - 0.5, h = hash(step, 8), q = hash(step, 9);
        if (step % 13 === 0) spawn(VX.bits.SMOKE, SMOKE[0] + k * 0.18, SMOKE[1], SMOKE[2] + h * 0.12, 0.006 + k * 0.006, 0.012, 0, 0.17 + q * 0.12, 130, DYE, 0.35);      // powolny dym z komina
        if (call < 0.5 || world.won || step % 7) return;
        const x = env.hero.x - 0.3, y = env.hero.y + 0.7 + h * 0.7;             // iskierki zwalniają i gasną w drzwiach: każda przelatuje około dwunastu swoich prędkości
        spawn(VX.bits.TWINK, x, y, 0.3, (mid + k * 0.3 - x) / 12, (F + 0.75 - y) / 14 + 0.012, -0.045, 0.1 + q * 0.07, 44, GOLD, 1);
      },
      update: show,
    };
  }, "dino");

  // ==========================================================================
  //  Rzeka przed ścianą: wielkie liście, skrzypy i lotosy w kępach, mgiełka i pływak. U dołu ściany drży światło odbite od wody.
  // ==========================================================================
  // Kępy wielkich liści: [x, z, ile, długość]. Przy ścianie stoją z dala od znalezisk i dołów; od z = 3 widać je tylko w wysokich oknach
  const CLUMPS = [[-0.9, 1.25, 6, 2.5], [10.9, 1.3, 4, 1.7], [18.6, 1.3, 5, 1.7], [23.35, 1.3, 4, 1.7], [28.9, 1.25, 4, 1.7], [34.4, 1.3, 5, 1.8], [42.7, 1.3, 4, 1.6], [49.6, 1.3, 6, 2.5],
    [2.2, 5.6, 6, 3], [13, 4.4, 5, 2.6], [25.4, 6.2, 6, 3.2], [37.2, 4.8, 5, 2.8], [48.4, 6, 6, 3]];
  // skrzypy: x, z, ile
  const RUSHES = [[0.4, 1.15, 5], [10.3, 1.2, 4], [14.5, 1.15, 4], [23.8, 1.15, 4], [29.7, 1.2, 5], [33.1, 1.15, 3], [39.6, 1.15, 5], [43.7, 1.2, 3], [3.6, 5.2, 6], [26.6, 5.8, 6], [36, 4.6, 5]];
  // lotosy: x, z, ile liści, ile kwiatów
  const PADS = [[6.6, 1.5, 3, 1], [16.4, 1.55, 3, 1], [26.6, 1.5, 3, 1], [36.4, 1.55, 3, 0], [47, 1.5, 3, 1], [8.8, 3.6, 5, 2], [19.4, 3.8, 5, 1], [31.6, 3.5, 5, 2], [42.6, 6.6, 6, 2],
    [16.6, 7, 6, 2], [-2, 3.6, 4, 1]];
  const LOG = [21, 2.7];                                                          // pień, który płynął rzeką i utknął; widać go w wysokich oknach
  const SHAFTS = [[-19, 5], [-6, 4.6], [7.6, 5], [25.4, 5.2], [35.4, 3.8], [55, 4.8], [68, 5]];      // snopy słońca: [x pięć klocków nad ścieżką, pół szerokości]
  const SWIM_LANE = { z: 2.1, from: 44.4, to: 39.9, round: 36 };                // pływak: skąd i dokąd płynie, ile sekund trwa runda

  // wycinek z arkusza postawiony w wodzie: k = ile razy większy niż w skali klocków
  function cutOut(b, name, x, y, z, k, { flip = false, wave = 0.4, tint } = {}) {
    const { tile, x: u, w, h } = VX.tex.cuts[name], dx = w / 2 * PX * k, H = h * PX, a = (flip ? u + w : u) * PX, c = (flip ? u : u + w) * PX;
    b.quad([[x - dx, y, z], [x + dx, y, z], [x + dx, y + H * k, z], [x - dx, y + H * k, z]], [0, 0.8, 0.6], [[a, 0], [c, 0], [c, H], [a, H]], VX.tex.layer(tile),
      { ao: [0.6, 0.6, 1, 1], wave: [0, 0, wave, wave], tint });
  }

  VX.add("dinoRiver", (env) => {
    const { scene, own, world } = env, F = world.floor, { plume } = env.parts.dino, { swim } = env.parts.dinoLife, b = new VX.Builder(), things = [];
    const add = (geometry, material, name, order = 0) => { const m = new THREE.Mesh(own(geometry), material); m.name = name; m.renderOrder = order; scene.add(m); return m; };
    // im bliżej widza, tym ciemniej: rośliny na pierwszym planie tylko obramowują obraz
    // boczne liście kładą się na boki, środkowe stoją i odchylają się od widza, więc widać je z wierzchu
    for (const [x, z, many, long] of CLUMPS) {
      for (let i = 0; i < many; i++) {
        const side = many > 1 ? i / (many - 1) * 2 - 1 : 0, out = Math.abs(side), r = hash(x * 7, i, 21), v = (z > 3 ? 0.62 : 0.76) + (1 - out) * 0.12 + (side < 0 ? 0.12 : 0);
        plume(b, [x + side * 0.26, W - 0.12, z + (i % 2 ? 0.12 : -0.06)], -Math.PI / 2 + side * 1.42 + (r - 0.5) * 0.24, long * (1 - out * 0.2 + (r - 0.5) * 0.24), 0.62 + r * 0.2, 1.5 - out * 0.2,
          0.3 + out * 0.86 + r * 0.3, { kind: "blade", tint: [v * 0.84, v * 0.92, v], wave: 0.35, parts: 6 });
      }
      things.push({ x, z, rx: 0.4, rz: 0.16, shade: 0.8 });
    }
    for (const [x, z, many] of RUSHES) {
      for (let i = 0; i < many; i++) {
        const r = hash(x * 5, i, 23), v = z > 3 ? 0.7 : 0.86; cutOut(b, "dinoHorse" + (i % 2), x + (i - (many - 1) / 2) * 0.2 + (r - 0.5) * 0.1, W - 0.06, z + (i % 2 ? 0.1 : -0.08),
          1.1 + r * 0.7, { flip: r > 0.5, tint: [v, v, v] });
      }
      things.push({ x, z, rx: many * 0.1, rz: 0.12, shade: 0.7 });
    }
    const TURNED = [0, 1, 2, 3].map((n) => [[0, 0], [1, 0], [1, 1], [0, 1]].map((_, i, all) => all[(i + n) % 4]));      // obrazek liścia w czterech obrotach
    const leaf = (x, y, z, turn, k, tint) => b.quad([[x - 0.5, y, z + 0.5], [x + 0.5, y, z + 0.5], [x + 0.5, y, z - 0.5], [x - 0.5, y, z - 0.5]], [0, 1, 0], TURNED[turn],
      VX.tex.layer("dinoPad" + k), { tint });
    for (const [x, z, many, blooms] of PADS) for (let i = 0; i < many; i++) {      // każdy liść na swojej wysokości, bo zachodzą na siebie
      const a = i * 2.4 + x, d = Math.sqrt(i) * 0.64, y = W + 0.03 + i * 0.006, k = i % 2, r = [0.47, 0.34][k];
      const px = Math.round((x + Math.cos(a) * d * 1.3) * N) * PX, pz = Math.max(1.1, Math.round((z + Math.sin(a) * d * 0.8) * N) * PX);
      leaf(px, y - 0.02, pz + PX * 2, i % 4, k, [0.2, 0.26, 0.24]); leaf(px, y, pz, i % 4, k, WHITE);
      if (i > 0 && i <= blooms) b.card(px + 0.05, y, pz + 0.05, 1, 1, "dinoLotus", { wave: 0.12, ao: [1, 0.85] });
      things.push({ x: px, z: pz, rx: r * 0.8, rz: r * 0.8, shade: 0.6 });
    }
    // Utopiony pień: walec położony na boku, z jasnymi ułamanymi końcami, sękiem, mchem i paprocią, która na nim wyrosła
    const [lx, lz] = LOG, along = (x, y, lean) => new THREE.Matrix4().makeRotationZ(lean).setPosition(lx + x, W + y, lz),
      log = (x, y, lean, ...drum) => { b.transform(along(x, y, lean)); VX.shapes.drum(b, "y", 0, 0, ...drum); b.transform(null); };
    log(0, 0, -Math.PI / 2 - 0.03, 0.36, -2, 1.9, "dinoBark0", { ao: [1, 0.8] }); log(0, 0, -Math.PI / 2 - 0.03, 0.27, -2.08, 1.97, "dinoLime", { tint: [0.86, 0.64, 0.4] });
    log(1, 0.24, -0.5, 0.11, 0, 0.5, "dinoBark1"); log(1, 0.24, -0.5, 0.07, 0.4, 0.53, "dinoLime", { tint: [0.86, 0.64, 0.4] });
    for (const [x, w, d, y] of [[-1.1, 0.42, 0.2, 0.4], [-0.5, 0.3, 0.15, 0.385], [0.4, 0.26, 0.17, 0.37]]) b.box(lx + x - w, W + 0.2, lz - d, lx + x + w, W + y, lz + d, "dinoGlade",
      { ao: [0.7, 1] });
    cutOut(b, "dinoFern1", lx - 0.95, W + 0.36, lz - 0.05, 0.9, { tint: [0.9, 0.9, 0.9] }); cutOut(b, "dinoFern0", lx - 0.6, W + 0.34, lz + 0.08, 0.7, { flip: true, tint: [0.84, 0.86, 0.84] });
    things.push({ x: lx - 0.1, z: lz, rx: 2, rz: 0.4, foam: true, shade: 0.8 });
    add(b.geometry(), own(VX.tex.material({ alpha: 0.5, wind: true, key: "dino" })), "dino river");

    const sea = VX.water(env, {
      things, ramp: ["#1b2d28", "#254134", "#33583f", "#446f4a", "#5b8756", "#789f66", "#98b67a", "#bed093"], shade: ["#1f3a35", "#2a4c42", "#386152", "#4b7a63", "#649678"],
      glint: "#fff0b8", lamp: "#5a3a18", flow: 0.35, back: -10,
    });

    // ---------- światło na ścianie ----------
    // Siatka światła odbitego od fal, tuż przed dołem ściany i tylko tam, gdzie jest ziemia (nigdy w dołach). Dodaje się do obrazu, więc
    // niczego nie zasłania. Wyżej ściana jest spokojna: to tło dla znalezisk. WET = tak wysoko nad wodę sięga odbicie
    const at = [], index = [], WET = 1.9, top = W + WET;
    for (let c = -10; c < world.cols + 10; c++) {
      const land = (k) => k < 0 || k >= world.cols || world.block(k, world.floorRow); if (!land(c)) continue;
      let e = c; while (e < world.cols + 10 && land(e)) e++;
      const n = at.length / 3; for (const [x, y] of [[c, W], [e, W], [e, top], [c, top]]) at.push(x, y, 0.79); index.push(n, n + 1, n + 2, n, n + 2, n + 3); c = e;
    }
    const wall = new THREE.BufferGeometry(); wall.setIndex(index); wall.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    const NOISE = { uTime: VX.tex.uniforms.uTime, uNoise: { value: own(VX.water.waves()) } },
      VERTEX = "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }";
    add(wall, own(new THREE.ShaderMaterial({
      uniforms: { ...NOISE, uRipple: { value: new THREE.Color("#b9e0a0") } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: VERTEX, fragmentShader: `
varying vec3 vAt;
uniform float uTime;
uniform vec3 uRipple;
uniform sampler2D uNoise;
void main() {
  // cienkie jasne nitki tam, gdzie dwa płynące szumy mają tę samą wartość
  vec2 p = ( floor( vAt.xy * 16.0 ) + 0.5 ) / 16.0;
  float a = textureLod( uNoise, vec2( p.x * 0.9 + uTime * 0.09, p.y * 1.7 - uTime * 0.05 ) / 8.0, 0.0 ).r,
    c = textureLod( uNoise, vec2( p.x * 0.8 - uTime * 0.08, p.y * 1.5 + 3.0 ) / 8.0, 0.0 ).g, fade = clamp( 1.0 - ( p.y - ${W.toFixed(2)} ) / ${WET}, 0.0, 1.0 );
  float web = floor( clamp( 1.0 - abs( a - c ) * 9.0, 0.0, 1.0 ) * fade * 4.0 ) / 4.0; if ( web <= 0.0 ) discard;
  gl_FragColor = vec4( uRipple * web * 0.16, 1.0 );
}` })), "dino light", 1);

    // ---------- snopy słońca ----------
    // Skośne pasy przed wzgórzami, a za olbrzymami, więc tamci zostają ciemni i wyraźni: padają gromadkami z lewej góry na polany,
    // mają twarde brzegi, powoli bledną i wracają. Gasną, zanim dojdą do nieba i do ziemi
    const lit = [], glade = [], order = [], LEAN = 0.62, HIGH = 9.2, DEEP = -30;    // LEAN: o ile klocków w lewo na każdy klocek w górę
    SHAFTS.forEach(([x, half], i) => {
      const s = x + 5 * LEAN; for (const [side, up] of [[-1, 0], [1, 0], [1, HIGH], [-1, HIGH]]) { lit.push(s + side * half - up * LEAN, F + up, DEEP); glade.push(s, half); }
      order.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
    });
    const shafts = new THREE.BufferGeometry(); shafts.setIndex(order); shafts.setAttribute("position", new THREE.Float32BufferAttribute(lit, 3));
    shafts.setAttribute("glade", new THREE.Float32BufferAttribute(glade, 2));
    add(shafts, own(new THREE.ShaderMaterial({
      uniforms: { uTime: NOISE.uTime, uSun: { value: new THREE.Color("#ffdf86") } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: "attribute vec2 glade;\nvarying vec2 vGlade;\n" + VX.swap(VERTEX, "vAt = position;", "vAt = position; vGlade = glade;"), fragmentShader: `
varying vec3 vAt;
varying vec2 vGlade;
uniform float uTime;
uniform vec3 uSun;
void main() {
  vec2 p = ( floor( vAt.xy * 8.0 ) + 0.5 ) / 8.0; float up = p.y - ${F.toFixed(1)}, s = p.x + up * ${LEAN}, a = ( s - vGlade.x ) / vGlade.y;
  // trzy pasy różnej szerokości, środkowy ma jaśniejszy rdzeń; każdy oddycha w swoim tempie
  vec3 wake = 0.82 + 0.18 * sin( uTime * vec3( 0.21, 0.17, 0.26 ) + vGlade.x + vec3( 0.0, 2.1, 4.0 ) );
  float l = step( abs( a + 0.68 ), 0.22 ) * 0.8 * wake.x + step( abs( a - 0.04 ), 0.34 ) * ( abs( a - 0.02 ) < 0.24 ? 1.0 : 0.7 ) * wake.y + step( abs( a - 0.76 ), 0.15 ) * 0.7 * wake.z;
  l *= floor( smoothstep( 0.5, 4.0, up ) * smoothstep( ${HIGH}, 5.6, up ) * 6.0 + 0.5 ) / 6.0; if ( l <= 0.0 ) discard;
  gl_FragColor = vec4( uSun * l * 0.22, 1.0 );
}` })), "dino shafts", 1);

    // ---------- mgiełka: cienkie smugi nad wodą; w dole ledwie widoczna ----------
    const VEILS = [[-7.6, 1.1, 0.12], [1.6, 1, 0.3]], points = [], veil = [];         // z, wysokość, krycie
    for (const [z, high, power] of VEILS) for (const [x, y] of [[-13, 0], [62, 0], [62, high], [-13, high]]) { points.push(x, W + y, z); veil.push(high, power); }
    const sheet = new THREE.BufferGeometry(); sheet.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    sheet.setAttribute("position", new THREE.Float32BufferAttribute(points, 3)); sheet.setAttribute("veil", new THREE.Float32BufferAttribute(veil, 2));
    add(sheet, own(new THREE.ShaderMaterial({
      uniforms: { ...NOISE, uInk: { value: new THREE.Color("#dfe6b4") } }, transparent: true, premultipliedAlpha: true, depthWrite: false,
      vertexShader: "attribute vec2 veil;\nvarying vec2 vVeil;\n" + VX.swap(VERTEX, "vAt = position;", "vAt = position; vVeil = veil;"), fragmentShader: `
varying vec3 vAt;
varying vec2 vVeil;
uniform float uTime;
uniform vec3 uInk;
uniform sampler2D uNoise;
void main() {
  vec2 p = ( floor( vAt.xy * 16.0 ) + 0.5 ) / 16.0; float up = ( p.y - ${W.toFixed(2)} ) / vVeil.x;
  float n = textureLod( uNoise, vec2( p.x * 0.5 - uTime * 0.05, p.y * 3.0 + vAt.z ) / 8.0, 0.0 ).r * 0.6 + textureLod( uNoise, vec2( p.x * 1.1 + uTime * 0.03, p.y * 7.0 + vAt.z * 3.0 ) / 8.0,
    0.0 ).g * 0.4;
  float l = floor( clamp( n * 2.4 - 0.5 - abs( up - 0.35 ) * 1.9, 0.0, 1.0 ) * 5.0 ) / 5.0 * vVeil.y; if ( l <= 0.0 ) discard;
  gl_FragColor = vec4( uInk, 1.0 );
  #include <colorspace_fragment>
  gl_FragColor *= l;
}` })), "dino veil", 2);

    // ---------- pływak ----------
    // Wynurza się głową w górę, płynie w lewo, rozgląda się, na końcu nurkuje; pod wodą wraca na początek drogi
    const GLIDE = [0.72, 0.4, 0.06, -0.04, 0.4, 0.02], RISE = [0.2, 0.06, 0, 0, 0.1, -0.3], DIVE = [1.1, 1.35, 1.6, 1.75, 1.9, 1.75], trail = sea.uniforms.uSwim.value[0]; let wet = 0;
    function moveSwimmer() {
      const t = VX.clock.t, k = t / SWIM_LANE.round, turn = Math.floor(k), u = (k - turn) * SWIM_LANE.round, up = smoothstep(0, 2.4, u), down = smoothstep(27.5, 30.5, u),
        q = clamp((u - 1.5) / 28, 0, 1);
      const x = lerp(SWIM_LANE.from, SWIM_LANE.to, q), ease = smoothstep(2, 4.6, u), gaze = smoothstep(11, 13, u) - smoothstep(17, 19, u);
      swim.root.position.set(x, W - 2.9 * (1 - up) - 3.2 * down * down + Math.sin(t * 1.1) * 0.03, SWIM_LANE.z);
      let last = 0;
      for (let i = 0; i < 6; i++) {
        const v = lerp(lerp(RISE[i], GLIDE[i], ease), DIVE[i], down) + Math.sin(t * 1.1 - i * 0.5) * 0.03, part = i < 5 ? swim["neck" + i] : swim.head;
        part.rotation.z = v - last; last = v;                                   // tablice podają pochylenie w świecie, a część obraca się względem poprzedniej
      }
      swim.neck2.rotation.y = gaze * 0.35; swim.head.rotation.y = gaze * 0.5; swim.body.rotation.z = Math.sin(t * 0.9) * 0.03 + down * 0.3;
      swim.look("eyes", (t + 2) % 4.7 < 0.15 ? "shut" : "open");
      const moving = u > 2 && u < 29 ? 0.3 : 0; trail.set(x - 0.7, SWIM_LANE.z, -moving, 0);
      const phase = turn * 4 + (u > 0.7 ? 1 : 0) + (u > 28.6 ? 1 : 0) + (u > 30 ? 1 : 0);
      if (phase !== wet) { wet = phase; if (u > 0.5 && u < 32) sea.small(x - (u > 20 ? 1 : 0.8), SWIM_LANE.z, 0.9); }
    }
    return {
      reset() { sea.reset(); moveSwimmer(); }, on(type) { if (type === "break" || type === "restore") sea.changed(); },
      update() { sea.update(); moveSwimmer(); },
    };
  }, "dino");

  VX.theme("dino", {
    light: { sun: [-0.52, 0.9, 0.62], sunColor: "#ffedc0", sunPower: 2.8, sky: "#c8ecd8", ground: "#8f8a50", ambient: 1.65, haze: "#ffe2a8", hazeFrom: 8, hazeTo: 165 },
    water: 0.35, ground, matter: { top: ["dinoSide0", "dinoTop0"], body: ["dinoFlatBody0"], deep: ["dinoFlatStones0"],
      hurt: ["#ffffff", "#ffd13a", "#3f7fe0", "#e8343c"] },      // przy trafieniu: barwy czapraka
  });
})();
