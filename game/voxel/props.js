// ==========================================================================
//  Przedmioty: kolce (przewrócona brona), portal (krowia brama z wirem) oraz diamenty i kilof,
//  które wyskakują z rozbitych bloków. Modele do użycia także gdzie indziej: VX.models.
//
//  Miary w tym pliku są w pikselach tekstury (32 na klocek), chyba że napisano inaczej.
//
//  Kraina (VX.theme) może je oprawić po swojemu. Stalowe zęby i kamienna brama z fioletowym wirem zostają wszędzie takie
//  same, żeby dziecko od razu wiedziało, co boli, a co jest wyjściem.
//    spikes(b, k)   rysuje rząd kolców zamiast brony. Lewy koniec rzędu, poziom ziemi i płaszczyzna gry to (0, 0, 0).
//                   k = { n: ile kafelków, W: szerokość w pikselach, c, r: kafelek z lewej, ground: [czy pod kafelkiem jest klocek],
//                         TOP: wysokość czubków, tooth(x, y, z, top): ząb o podstawie na wysokości y,
//                         brick(pudełko, skóra, opcje), mark }; mark w opcjach brick = stal, po której biegnie odblask
//    gate: VX.gate("mush", { stone, moss, draw(b, k) })    barwy bramy i jej ozdoby. Środek kafelka na ziemi to (0, 0, 0), przednia
//                   ściana bramy z = -15, wir jest między x -27..27 i y 7..74: tam niczego nie rysuj.
//                   k = { brick, shine }; shine w opcjach brick (mark: k.shine) = fioletowe światło wiru na tej rzeczy.
//                   Barwa bramy, w której błękit (liniowo) przewyższa zieleń × 1.6 o ponad 0.06, świeci jak wykute znaki.
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N;
  const { clamp, smoothstep, hash, noise } = VX;

  // ---------- kolory, od cienia do światła ----------
  const STEEL = ["#2b3148", "#4a5673", "#6f7f9f", "#97a8c2", "#c0cfdf", "#e2ecf4", "#ffffff"];
  const RUST = ["#2f1a1d", "#4c2a24", "#6e3b27", "#96502b", "#c0692f", "#e39a52"];
  const STONE = ["#37344b", "#524f67", "#6f6c83", "#8d8a9b", "#a9a7b2", "#c6c4c9", "#e1dfde"];
  const MOSS = ["#31501e", "#496f27", "#689232", "#8cb442", "#b3d463"];
  const RUNE = ["#4a14a8", "#7a30ea", "#a552ff", "#c98aff"];
  const WOOD = ["#4a2a1a", "#6b3f24", "#8d5832", "#ae7443", "#cc935a", "#e3b27a"];
  const BRASS = ["#7c4a10", "#b57718", "#e3a52c", "#f9cf55", "#fff0a0"];
  const GEM = ["#0f4488", "#1c6fc2", "#319fe9", "#62cbfb", "#a5e9ff", "#e2faff", "#ffffff"];
  const MAGIC = ["#180a3a", "#33117a", "#5a20c4", "#8638f2", "#b35dff", "#dc9fff", "#fff0ff"];

  const { picture, pack } = VX.tex.sheets("props");                // małe obrazki: props0, props1...
  const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
  // ściana skóry: obrazek z arkusza albo cała powtarzana tekstura (nazwa)
  const uvOf = (s, i, j) => typeof s === "string" ? [i / N, j / N] : [(s.x + i) / N, 1 - (s.y + s.h - j) / N];
  const layerOf = (s) => VX.tex.layer(typeof s === "string" ? s : s.tile);

  // Prostopadłościan [x0, y0, z0, x1, y1, z1]; skin jak w Builder.box. mark(x, y, z, normalna) = siła światła
  // portalu na wierzchołku albo faza błysku (block.w); ao: [góra, dół].
  function brick(b, [x0, y0, z0, x1, y1, z1], skin, { ao = [1, 1], tint, mark = null } = {}) {
    const lo = [x0, y0, z0], hi = [x1, y1, z1];
    for (const { id, n, u, v } of VX.FACES) {
      const s = typeof skin === "string" || skin.at ? skin : skin[id] !== undefined ? skin[id] : skin.all;
      if (!s) continue;
      const p = [], t = [], shade = [], wave = [];
      for (const [cu, cv] of CORNERS) {
        const q = [0, 1, 2].map((a) => n[a] ? (n[a] > 0 ? hi[a] : lo[a]) : u[a] ? ((u[a] > 0) === (cu > 0) ? hi[a] : lo[a]) : ((v[a] > 0) === (cv > 0) ? hi[a] : lo[a]));
        const w = Math.abs(u[0] * (x1 - x0) + u[1] * (y1 - y0) + u[2] * (z1 - z0)), h = Math.abs(v[0] * (x1 - x0) + v[1] * (y1 - y0) + v[2] * (z1 - z0));
        p.push(q); t.push(uvOf(s, cu * w, cv * h));
        shade.push(ao[1] + (ao[0] - ao[1]) * (y1 > y0 ? (q[1] - y0) / (y1 - y0) : 1));
        wave.push(mark ? mark(q[0], q[1], q[2], n) : 0);
      }
      b.quad(p, n, t, layerOf(s), { ao: shade, wave, tint });
    }
    return b;
  }

  // ==========================================================================
  //  Kolce: brona przewrócona zębami do góry
  // ==========================================================================
  const TOP = 23.6;                                                // wierzchołek zęba: 0.74 klocka
  const TOOTH = { r: 4.9, foot: 5 };                               // pół przekątnej podstawy, wysokość podstawy nad ziemią
  // Ścianka zęba: x od lewej krawędzi, y od czubka; lit = strona od słońca. Polerowana stal: ostra granica między
  // odbitym niebem a ziemią, ukośna smuga i jasny grzbiet (krawędź do widza), który widać z daleka.
  const toothFace = (lit) => (x, y) => {
    const h = 20, half = 3.55 * clamp((y + 1) / h, 0.08, 1), u = (x + 0.5 - 4) / half * (lit ? 1 : -1);      // u: -1 = krawędź zewnętrzna, 1 = grzbiet
    const low = y > h - 7 + (x & 3) * 0.7, streak = Math.abs(y - 10 + (lit ? x : 7 - x) * 0.9 - 3) < 1.1;
    if (y < 2 || u > 0.5 && lit) return [STEEL, 0.99];
    if (u > 0.5) return [STEEL, 0.65];
    if (lit) return [STEEL, u < -0.55 ? 0.5 : low ? 0.52 : streak ? 0.9 : 0.68];
    return [STEEL, u < -0.55 ? 0.5 : low ? 0.18 : streak ? 0.5 : 0.36];
  };
  const toothL = picture(8, 21, toothFace(true)), toothR = picture(8, 21, toothFace(false));
  // Zardzewiałe płaskowniki. Dolne 4 rzędy to bok: jasna krawędź u góry, cień przy ziemi, stalowe nity między zębami.
  VX.tex.paint("propsRust", (t) => {
    const IRON = ["#33303f", "#55525f", "#83828d", "#b9bac0"];
    t.fill(RUST, (x, y) => 0.5 + (t.noise(x, y, 4) - 0.5) * 0.5 + (t.noise(x, y, 16, 3) - 0.5) * 0.12);
    for (let x = 0; x < N; x++) { t.add(x, N - 4, 0.24); t.put(x, N - 1, RUST, 0.1); }
    for (const x of [0, 11, 21]) { t.put(x, N - 3, IRON, 0.8); t.put(x + 1, N - 3, IRON, 0.55); t.put(x, N - 2, IRON, 0.55); t.put(x + 1, N - 2, IRON, 0.1); }
  }, { dither: 0 });

  // jeden ząb: dwie ścianki zwrócone krawędzią do widza; mark = faza błysku
  function tooth(b, x, y, z, top, mark) {
    const { r } = TOOTH, h = top - y, side = r * Math.SQRT2, slant = Math.hypot(h, r * Math.SQRT1_2), tip = 0.35;
    const face = (from, to, n, pic) => b.quad([from, to, [x + tip * (n[0] < 0 ? 0 : 1), top, z + tip], [x - tip * (n[0] < 0 ? 1 : 0), top, z + tip]], n,
      [uvOf(pic, 4 - side / 2, 21 - slant), uvOf(pic, 4 + side / 2, 21 - slant), uvOf(pic, 4.3, 21), uvOf(pic, 3.7, 21)], layerOf(pic),
      { ao: [0.5, 0.5, 1, 1], wave: [mark(x, y), mark(x, y), mark(x, top), mark(x, top)] });
    const n = r / h;
    face([x - r, y, z], [x, y, z + r], [-0.7, n, 0.7], toothL);
    face([x, y, z + r], [x + r, y, z], [0.7, n, 0.7], toothR);
  }
  // rząd kolców na n sąsiednich kafelkach: wspólna rama, zęby w dwóch rzędach na przemian; tips zbiera czubki
  const sheen = (W) => (x, y) => 0.08 + 0.9 * (x + y * 0.8) / (W + TOP);
  function harrow(b, n, tips) {
    const W = n * N, step = N / 3, ROW = 7.6, bar = { ao: [1, 0.6] }, mark = sheen(W);
    for (const z of [-ROW, ROW]) brick(b, [0, 0, z - 2.4, W, 4, z + 2.4], "propsRust", bar);
    for (let i = 0; i <= n * 2; i++) { const x = clamp(i * N / 2 - 1.8, 0, W - 3.6); brick(b, [x, 0.6, -ROW + 2.4, x + 3.6, 3.4, ROW - 2.4], { all: "propsRust", front: null }, bar); }
    const one = (x, z, k) => {
      const top = TOP - hash(Math.round(x), Math.round(z), n) * 1.1;
      brick(b, [x - 3.4, 4, z - 3.4, x + 3.4, 5.4, z + 3.4], { all: "propsRust", bottom: null }, { ao: [1, 0.7], tint: [0.75, 0.75, 0.8] });
      tooth(b, x, 5, z, top, mark);
      if (k) tips.push([x * PX, top * PX, z * PX]);
    };
    for (let i = 1; i < n * 3; i++) one(i * step, -ROW, false);
    for (let i = 0; i < n * 3; i++) one((i + 0.5) * step, ROW, true);
  }

  // ==========================================================================
  //  Portal: krowia brama
  // ==========================================================================
  const SIGNS = {
    cow:    ["##.........##", "###.......###", ".##.#####.##.", "..#########..", "#############", "##.##.#.##.##", "...##.#.##...", "...#######...", "..#########..", "..##.###.##..", "..#########..", "...#######..."],
    bell:   ["....#####....", "....#...#....", "....#...#....", "...#######...", "..#########..", "..#########..", "..#########..", ".###########.", ".###########.", "#############", ".............", ".....###.....", ".....###....."],
    clover: ["....##.##....", "...#######...", "...#######...", "....#####....", ".##..###..##.", "#####.#.#####", "#############", "######.######", "#####.#.#####", ".###..#..###.", "......##.....", ".......##...."],
    star:   ["...#...", "...#...", "#######", ".##.##.", ".#...#."],
    drop:   ["..#..", ".###.", "#####", "#####", ".###."],
    cloud:  ["...##..", ".#####.", "#######", ".#.#.#."],
  };
  // Kamień ciosany w × h: jasna krawędź od słońca, ciemna z drugiej strony, plamy, dziury po deszczu i ubite rogi.
  // sign = wykuty znak (old: już nie świeci), moss = ile pikseli mchu może zwisać z góry
  // look = barwy: stone, moss (rampy) i sheets (arkusz małych obrazków)
  function ashlar(look, seed, w, h, { sign = null, old = false, moss = 0, tone = 0.6 } = {}) {
    const { stone: STONE, moss: MOSS } = look;
    const rows = sign && SIGNS[sign], sx = rows ? Math.floor((w - rows[0].length) / 2) : 0, sy = rows ? Math.floor((h - rows.length) / 2) + 1 : 0;
    const cut = (x, y) => !!rows && rows[y - sy] !== undefined && rows[y - sy][x - sx] === "#";
    return look.sheets.picture(w, h, (x, y) => {
      const hang = moss ? Math.floor(noise(x * 0.35 + seed, 4, seed) * (moss + 1.4) + (hash(x, seed, 8) - 0.5) * 2) : 0;
      if (y < hang) return [MOSS, 0.86 - y / Math.max(3, hang) * 0.5 + (hash(x, y, seed) - 0.5) * 0.3];
      if (cut(x, y)) return old ? [STONE, cut(x, y - 1) ? 0.2 : 0.05] : [RUNE, !cut(x, y - 1) && cut(x, y + 2) && cut(x, y + 1) ? 0.3 : !cut(x, y + 1) && cut(x, y - 2) ? 0.9 : 0.6];
      let v = tone + (noise(x * 0.2 + seed * 5.1, y * 0.3 + seed, seed) - 0.5) * 0.34;
      if (hash(x, y, seed, 5) < 0.014) v -= 0.2;
      if (y === hang) v += hang ? -0.2 : 0.2; else if (x === 0) v += 0.13;
      if (y === h - 1) v -= 0.3; else if (x === w - 1) v -= 0.17;
      const c = Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y);
      if (c < 1 + Math.floor(hash(x > w / 2 ? 1 : 0, y > h / 2 ? 1 : 0, seed, 6) * 2.4)) v -= 0.3;          // ubity róg
      if (cut(x - 1, y - 1) || cut(x, y - 1)) v += 0.16; else if (cut(x + 1, y) || cut(x, y + 1)) v -= 0.2;   // brzeg znaku
      return [STONE, clamp(v, 0, 0.98)];
    });
  }
  // Środek kafelka na ziemi = (0, 0). Brama stoi za krową: przednia ściana na z = -15, wir na z = -31.
  const GATE = { swirl: -31, x: 27, y0: 7, y1: 74, mid: 39 }, HORN_H = 24;
  // Kamienie bramy w barwach krainy: { stones, horns, hornPic, slab }. prefix = początek nazw obrazków
  function masonry(look, prefix, lands) {
    const { stone: STONE, moss: MOSS } = look, slab = prefix + "Slab", mossy = prefix + "Moss";
    VX.tex.paint(slab, (t) => {                                      // wierzchy kamieni: jaśniejsze, z mchem w zagłębieniach
      t.fill(STONE, (x, y) => 0.72 + (t.noise(x, y, 5) - 0.5) * 0.4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (t.noise(x, y, 5, 2) + t.noise(x, y, 14, 4) * 0.3 > 0.86) t.put(x, y, MOSS, 0.5 + (t.noise(x, y, 16, 5) - 0.5) * 0.7);
    }, { dither: 0, lands });
    VX.tex.paint(mossy, (t) => t.fill(MOSS, (x, y) => 0.55 + (t.noise(x, y, 7) - 0.5) * 0.6 + (t.noise(x, y, 16, 3) - 0.5) * 0.4), { dither: 0, lands });
    const stones = [];
    const sides = new Map();                                                      // boki: po dwa obrazki na każdą wysokość kamienia
    const sideOf = (h, grown) => { const k = h * 2 + (grown ? 1 : 0); if (!sides.has(k)) sides.set(k, ashlar(look, 300 + k, 30, h, { moss: grown ? 3 : 0 })); return sides.get(k); };
    function stone(x0, y0, z0, x1, y1, z1, opts = {}) {
      const seed = stones.length * 7 + 3, w = x1 - x0, h = y1 - y0, side = sideOf(h, opts.moss > 2);
      stones.push({ box: [x0, y0, z0, x1, y1, z1], skin: { front: ashlar(look, seed, w, h, opts), left: side, right: side, top: opts.moss ? mossy : slab, bottom: null, back: null }, ao: opts.ao || [1, 0.8] });
    }
    for (const s of [-1, 1]) {
      const put = (a, y0, z0, b, y1, z1, o) => s < 0 ? stone(-b, y0, z0, -a, y1, z1, o) : stone(a, y0, z0, b, y1, z1, o);
      put(25, 0, -47, 49, 9, -15, { moss: 3, ao: [1, 0.55] });                   // cokół
      put(28, 9, -46, 47 - (s > 0 ? 1 : 0), 21, -17, { tone: 0.55, sign: s < 0 ? "star" : null, old: true });
      put(27, 21, -46, 48, 44, -16, { tone: 0.66, sign: s < 0 ? "bell" : "clover" });
      put(28, 44, -46, 46 + (s < 0 ? 1 : 0), 57, -17, { tone: 0.56, moss: s > 0 ? 3 : 0, sign: s > 0 ? "drop" : null, old: true });
      put(24, 57, -47, 50, 64, -15, { moss: 4 });                                // głowica
      put(32, 64, -46, 48, 78, -17, { tone: 0.54, sign: s < 0 ? "cloud" : null, old: true });
      put(16, 64, -46, 32, 71, -18, { ao: [1, 0.65] });                          // schodkowy łuk
      put(9, 71, -46, 32, 78, -17, { ao: [1, 0.65] });
    }
    stone(-50, 78, -47, -20, 91, -16, { moss: 6, tone: 0.62 });
    stone(-20, 78, -46, -8, 90, -17, { moss: 3 });
    stone(8, 78, -46, 21, 90, -17, { moss: 2 });
    stone(21, 78, -47, 50, 91, -16, { moss: 6, tone: 0.62 });
    stone(-10, 69, -47, 10, 95, -14.6, { sign: "cow", tone: 0.68 });             // zwornik
    // Rogi wyrastają z końców nadproża: łuk na zewnątrz i w górę, co dwa piksele wysokości nowy krążek.
    // Jeden obrazek na cały róg, krążki biorą z niego kolejne rzędy.
    const hornPic = look.sheets.picture(28, HORN_H, (x, y) => [STONE, 0.8 - smoothstep(0, 0.7, y / HORN_H) * 0.38 + (noise(x * 0.3, y * 0.5, 91) - 0.5) * 0.2 - (y % 6 === 5 ? 0.17 : 0)]);
    const horns = [];
    for (let i = 0; i < HORN_H / 2; i++) {
      const t = i / (HORN_H / 2 - 1), mid = 34 + 13 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) - 3.4 * Math.max(0, t - 0.55) * 2.2, half = 7.5 * (1 - t) ** 0.8 + 1.4;
      for (const s of [-1, 1]) horns.push([s * mid - half, 91 + i * 2, -31 - half, s * mid + half, 93 + i * 2, -31 + half, i]);
    }
    // dwa schody pod wirem
    stone(-25, 0, -46, 0, 4, -15.5, { tone: 0.7, ao: [1, 0.6] }); stone(0, 0, -46, 25, 4, -15.5, { tone: 0.64, ao: [1, 0.6] });
    stone(-27, 4, -46, -5, 8, -23, { tone: 0.7, ao: [1, 0.6] }); stone(-5, 4, -46, 27, 8, -23, { tone: 0.74, ao: [1, 0.6] });
    return { stones, horns, hornPic, slab };
  }
  const oldGate = masonry({ stone: STONE, moss: MOSS, sheets: { picture } }, "props");
  VX.gate = (prefix, { stone = STONE, moss = MOSS, draw = null } = {}) => {
    const sheets = VX.tex.sheets(prefix + "Gate", prefix), look = masonry({ stone, moss, sheets }, prefix + "Gate", prefix);
    sheets.pack();
    return { ...look, draw };
  };
  // Ścianki diamentu: jasne i ciemne na przemian, każda z dwóch płaskich barw, jasna kreska na rondyście.
  const facet = (left, right) => picture(8, 11, (x, y) => [GEM, y === 0 ? 0.8 : x < 4 ? (left > 0.5 && x === 2 && y > 1 && y < 5 ? 0.99 : left) : right]);
  const crown = (v) => picture(8, 5, (x, y) => [GEM, y === 0 || x === 0 ? 0.99 : v + (x + y < 5 ? 0.14 : 0)]);
  const gemCut = { low: [facet(0.62, 0.5), facet(0.36, 0.2)], high: [crown(0.72), crown(0.46)], table: picture(10, 10, (x, y) => [GEM, (x + y) % 9 < 3 ? 0.99 : 0.78]) };
  pack();

  // ile światła wiru pada na punkt (px) o normalnej n: wir to świecący prostokąt, liczymy go kilkoma punktami
  function shine(x, y, z, n) {
    let sum = 0;
    for (let i = 0; i < 5; i++) {
      const dx = -x * (Math.abs(x) > 30 ? 0.9 : 1), dy = 14 + i * 14 - y, dz = GATE.swirl - z, d = Math.hypot(dx, dy, dz) + 4;
      const face = (dx * n[0] + dy * n[1] + dz * n[2]) / d;
      sum += Math.max(0, face) * (26 / d) ** 2 + (n[2] > 0.5 && Math.abs(x) < 34 ? 0.05 : 0);
    }
    return clamp(sum * 0.42, 0, 1);
  }
  function gate(b, { stones, horns, hornPic, slab, draw } = oldGate) {
    for (const { box, skin, ao } of stones) brick(b, box, skin, { ao, mark: shine });
    for (const [x0, y0, z0, x1, y1, z1, i] of horns) {
      const row = { ...hornPic, y: hornPic.y + HORN_H - i * 2 - 2, h: 2 };
      brick(b, [x0, y0, z0, x1, y1, z1], { all: row, back: null, bottom: null, top: slab });
    }
    if (draw) draw(b, { brick: (...a) => brick(b, ...a), shine });
  }

  // ==========================================================================
  //  Modele: kilof i diament. Rysują się do Buildera wokół punktu (0, 0, 0); jednostka = 1 klocek
  // ==========================================================================
  VX.tex.paint("propsWood", (t) => t.fill(WOOD, (x, y) => 0.55 + (t.noise(x, y * 0.25, 12) - 0.5) * 0.7 - (x % 4 === 3 ? 0.14 : 0)), { dither: 0 });
  VX.tex.paint("propsSteel", (t) => t.fill(STEEL, (x, y) => 0.62 + ((x + y) % 11 < 2 ? 0.25 : 0) + (t.noise(x, y, 6) - 0.5) * 0.3), { dither: 0 });
  VX.tex.paint("propsBrass", (t) => t.fill(BRASS, (x, y) => 0.62 + (t.noise(x, y, 7) - 0.5) * 0.5 + (y % 8 === 1 ? 0.25 : 0)), { dither: 0 });
  // rysowanie w pikselach na macierzy, którą ustawił wołający
  function inPixels(b, draw) {
    const m = b.m, s = new THREE.Matrix4().makeScale(PX, PX, PX);
    b.transform(m ? m.clone().multiply(s) : s); draw(b); b.transform(m);
    return b;
  }
  VX.models = {
    // trzonek pionowo, ostrze u góry; wysokość ok. 0.65
    pickaxe: (b) => inPixels(b, (b) => {
      const mark = (x, y) => 0.1 + clamp((x + 12) / 24 * 0.6 + (y + 11) / 22 * 0.25, 0, 0.88);
      brick(b, [-1.6, -10.5, -1.6, 1.6, 9, 1.6], "propsWood", { ao: [1, 0.85] });
      brick(b, [-2.1, -10.8, -2.1, 2.1, -8.6, 2.1], "propsBrass");
      brick(b, [-2.8, 4.4, -2.5, 2.8, 6.4, 2.5], "propsBrass");
      const steel = (x0, y0, x1, y1, d, tint) => brick(b, [x0, y0, -d, x1, y1, d], "propsSteel", { mark, tint });
      steel(-4.4, 6.2, 4.4, 10.8, 2.3);
      for (const s of [-1, 1]) {
        const arm = (a, y0, c, y1, d) => s < 0 ? steel(-c, y0, -a, y1, d) : steel(a, y0, c, y1, d);
        arm(4.4, 6.0, 7.4, 10, 1.9); arm(7.4, 4.6, 9.4, 8.6, 1.6); arm(9.4, 2.6, 10.8, 6.8, 1.2);
      }
    }),
    // Środek kryształu w (0, 0, 0), wysokość ok. 0.4. Normalne dolnych ścianek celowo patrzą trochę w górę:
    // od spodu świeci tylko brązowawe odbicie ziemi i błękit robił się bury.
    diamond: (b) => inPixels(b, (b) => {
      const R = 7.4, T = 4.6, top = 5.6, girdle = 2.2, tip = -6.8, K = 8;
      const at = (r, y, i) => [Math.cos((i + 0.5) / K * Math.PI * 2) * r, y, Math.sin((i + 0.5) / K * Math.PI * 2) * r];
      const uv = (pic, list) => list.map(([i, j]) => uvOf(pic, i * pic.w, j * pic.h));
      for (let i = 0; i < K; i++) {
        const a = (i + 1) / K * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), low = gemCut.low[i % 2], high = gemCut.high[(i + 1) % 2];
        const wave = [0.3, 0.4, 0.6, 0.5].map((w) => w + (c + 1) * 0.15);
        b.quad([at(R, girdle, i + 1), at(R, girdle, i), at(T, top, i), at(T, top, i + 1)], [c * 0.6, 0.8, s * 0.6], uv(high, [[0, 0], [1, 0], [0.8, 1], [0.2, 1]]), layerOf(high), { wave });
        b.quad([at(0, tip, i + 1), at(0, tip, i), at(R, girdle, i), at(R, girdle, i + 1)], [c * 0.8, 0.45, s * 0.8], uv(low, [[0.5, 0], [0.5, 0], [1, 1], [0, 1]]), layerOf(low), { wave });
        const flat = [at(T, top, i + 1), at(T, top, i)], pic = gemCut.table;
        b.quad([[0, top, 0], [0, top, 0], ...flat], [0, 1, 0], [[5, 5], [5, 5], ...flat.map(([x, , z]) => [5 + x, 5 - z])].map(([x, y]) => uvOf(pic, x, y)), layerOf(pic), { wave });
      }
    }),
  };

  // ==========================================================================
  //  Blask: wir, światło na ziemi, iskry, promienie za przedmiotem i błysk na czubku kolca.
  //  Jedna siatka i jeden shader; kolor już przemnożony przez krycie, więc krycie 0 = samo światło.
  // ==========================================================================
  const SWIRL = 0, FLOOR = 1, SPARK = 2, RAYS = 3, STAR = 4;
  const GLOW_VERTEX = `
attribute vec2 part;      // rodzaj, jasność ściany iskry
attribute vec4 info;
attribute vec3 corner;
uniform float uPhase;
uniform vec4 uRays, uStar;
uniform float uBehind;    // na jakiej głębokości (z) świecą promienie
varying vec2 vPart, vAt;  // vAt: piksele obrazka
varying vec3 vRay;
varying vec4 vInfo;
void main() {
  vec3 p = position; vAt = info.xy; vPart = part; vInfo = info;
  if ( part.x == ${SPARK}.0 ) {                                    // iskra: spirala sprzed bramy do środka wiru
    float u = fract( uPhase * info.x * 0.35 + info.y ), r = info.z * pow( 1.0 - u, 0.85 ), a = info.w + u * u * 8.0;
    float s = smoothstep( 0.0, 0.12, u ) * ( 1.0 - smoothstep( 0.88, 1.0, u ) );
    p += vec3( cos( a ) * r, sin( a ) * r * 1.15, mix( 0.55 + 0.5 * sin( info.w * 7.0 ), 0.05, smoothstep( 0.0, 0.9, u ) ) ) + corner * s * ( 0.035 + 0.045 * fract( info.w * 3.7 ) );
    vInfo.x = u;
  }
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  if ( part.x == ${RAYS}.0 ) {                                     // przesunięte po linii wzroku: na ekranie zawsze dokładnie za przedmiotem
    vec3 sight = uRays.xyz - cameraPosition;
    mv = viewMatrix * vec4( cameraPosition + sight * ( ( uBehind - cameraPosition.z ) / sight.z ) + vec3( corner.xy * 1.2, 0.0 ), 1.0 ); vAt = corner.xy * 38.4;
  }
  if ( part.x == ${STAR}.0 ) { mv = viewMatrix * vec4( uStar.xyz, 1.0 ); mv.xy += corner.xy * 0.3; vAt = corner.xy * 9.6; }
  vRay = p - cameraPosition;
  gl_Position = projectionMatrix * mv;
}`;
  const GLOW_FRAGMENT = `
uniform vec3 uRamp[ 7 ];
uniform float uPhase, uTime, uPower, uGround[ 3 ];
uniform vec4 uRays, uStar;
uniform vec3 uTone;
varying vec2 vPart, vAt;
varying vec3 vRay;
varying vec4 vInfo;
float chance( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float grid( vec2 p ) {                                             // próg 0..1 w szachownicy 4 × 4
  vec2 a = mod( p, 2.0 ), b = mod( floor( p / 2.0 ), 2.0 );
  return ( abs( a.x - a.y ) * 2.0 + a.y ) / 4.0 + ( abs( b.x - b.y ) * 2.0 + b.y ) / 16.0 + 0.03;
}
void main() {
  vec3 c = vec3( 0.0 ); float cover = 0.0;
  int part = int( vPart.x + 0.5 );
  if ( part == ${SWIRL} ) {
    // Lej: im bliżej środka, tym głębiej za płaszczyzną bramy. Piksel p leży w tej płaszczyźnie, a q to miejsce
    // leja, które w nim widać, więc przy ruchu kamery oko wiru przesuwa się jak prawdziwe dno.
    vec2 p = floor( vAt ) + 0.5; vec3 ray = vRay + vec3( ( p - vAt ) / ${N}.0, 0.0 );
    vec2 slope = ray.xy / -ray.z * 34.0, q = p;
    for ( int i = 0; i < 3; i ++ ) q = p + slope * pow( max( 0.0, 1.0 - length( q * vec2( 1.0, 0.82 ) ) / 30.0 ), 1.4 );
    float r = length( q * vec2( 1.0, 0.82 ) ), turn = atan( q.y * 0.82, q.x ) / 6.2831853, deep = log( r + 3.0 );
    // trzy ramiona: jasna krawędź natarcia i coraz ciemniejszy ogon; cieńsze, szybsze smugi między nimi
    float f = fract( turn * 3.0 + deep * 1.35 + uPhase ), g = fract( turn * 4.0 + deep * 1.9 + uPhase * 1.6 + 0.4 );
    float k = 0.35 + ( 1.0 - f ) * 3.0 + smoothstep( 22.0, 3.0, r ) * 2.2;
    if ( f < 0.1 ) k += 1.1;
    if ( g < 0.13 && f > 0.3 ) k += 1.3;
    k = max( k, 7.4 - r * 0.75 + sin( uPhase * 12.0 ) * 0.4 );                       // jasne oko
    float edge = 1.0 - length( p / vec2( 27.0, 34.5 ) ) + ( chance( floor( p / 2.0 ) + floor( uPhase * 7.0 ) ) - 0.5 ) * 0.1;
    c = uRamp[ int( clamp( k * mix( 0.9, 1.04, uPower ), 0.0, 6.0 ) ) ]; cover = 1.0;
    if ( edge < 0.045 ) c = uRamp[ 4 ];
    if ( edge < 0.0 ) { cover = 0.86; c = uRamp[ grid( p ) < 0.3 - edge * 1.6 ? 1 : 0 ] * cover; }     // rogi bramy: noc, przez którą ledwie prześwituje drugi brzeg
  } else if ( part == ${FLOOR} ) {
    // plama światła: przy schodach pełna, dalej coraz rzadsza szachownica pikseli
    vec2 q = floor( vAt ); float d = length( ( q + 0.5 ) * vec2( 0.62, 1.0 ) ), l = 1.3 - smoothstep( 16.0, 52.0, d + sin( q.x * 0.3 + uPhase * 9.0 ) * 1.5 ) * 1.4;
    cover = grid( q ) < l ? 0.58 * min( 1.0, uPower ) * uGround[ int( vInfo.z + 0.5 ) ] : 0.0; c = uRamp[ 3 ] * cover;
  } else if ( part == ${SPARK} ) {
    c = uRamp[ 4 + int( fract( vInfo.w * 5.3 ) * 3.0 ) ] * vPart.y; cover = 1.0;
  } else if ( part == ${RAYS} ) {
    // Krąg i na przemian dłuższe i krótsze promienie; ku końcom coraz rzadsze piksele. Kryją tło, a nie tylko je
    // rozjaśniają, bo złote światło dodane do niebieskiej wody robi się zimne. uRays.w: jak daleko sięgają.
    vec2 q = floor( vAt ); float r = length( q + 0.5 ), a = ( atan( q.y + 0.5, q.x + 0.5 ) / 6.2831853 + uTime * 0.02 ) * 12.0;
    float reach = ( 37.0 - 9.0 * mod( floor( a ), 2.0 ) ) * uRays.w, disc = 13.0 * uRays.w;
    float l = r < disc ? 1.0 : step( abs( fract( a ) - 0.5 ), 0.25 ) * 1.9 * ( 1.0 - r / max( reach, 0.1 ) );
    cover = grid( q ) < l ? r < disc ? 0.64 : 0.48 : 0.0; c = uTone * cover;
  } else {
    vec2 q = abs( floor( vAt ) + 0.5 ); float l = uStar.w * 7.5 - max( q.x, q.y ) - min( q.x, q.y ) * 2.4;      // pękata czteroramienna gwiazdka, nie krzyżyk
    if ( l < 0.0 ) discard;
    c = vec3( 1.0, 0.98, 0.9 ); cover = 1.0;
  }
  gl_FragColor = vec4( c, cover );
  #include <colorspace_fragment>
}`;

  class Glow {
    constructor() { this.pos = []; this.part = []; this.info = []; this.corner = []; this.idx = []; this.n = 0; }
    quad(kind, points, info, { corners = null, shade = 1 } = {}) {
      points.forEach((p, i) => { this.pos.push(...p); this.part.push(kind, shade); this.info.push(...info[i]); this.corner.push(...(corners ? corners[i] : [0, 0, 0])); });
      this.idx.push(this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3); this.n += 4;
    }
    geometry() {
      const g = new THREE.BufferGeometry(), f = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      f("position", this.pos, 3); f("part", this.part, 2); f("info", this.info, 4); f("corner", this.corner, 3); g.setIndex(this.idx);
      return g;
    }
  }

  // ==========================================================================
  VX.add("props", (env) => {
    const { own } = env, group = new THREE.Group();
    group.name = "props";
    env.scene.add(group);
    // Wspólny materiał z dwoma dodatkami. uGlow: światło portalu tam, gdzie block.w > 0. uGlint: pas odblasku
    // wędrujący po fazie zapisanej w block.w. Fioletowe piksele znaków świecą same.
    const EXTRA = `
  outgoingLight = mix( outgoingLight, diffuseColor.rgb * uGlow.rgb, min( vxLight.z * 0.85, 0.8 ) * uGlow.w );
  outgoingLight = mix( outgoingLight, diffuseColor.rgb * uRune, step( 0.06, diffuseColor.b - diffuseColor.g * 1.6 ) * uGlow.w );
  outgoingLight += vec3( 0.95, 0.93, 0.85 ) * ( 1.0 - smoothstep( 0.016, 0.03, abs( vxLight.z - uGlint ) ) ) * step( 0.05, vxLight.z ) * ( 1.0 - uGlow.w );
  outgoingLight = mix( outgoingLight, uFlash.rgb, uFlash.a );`;
    function polished() {
      const u = { uGlow: { value: new THREE.Vector4(0, 0, 0, 0) }, uGlint: { value: -1 }, uRune: { value: 0 } };
      const m = own(VX.tex.material({ key: "props", extra(s) {
        Object.assign(s.uniforms, u);
        s.fragmentShader = "uniform vec4 uGlow;\nuniform float uGlint, uRune;\n" + VX.swap(s.fragmentShader, "outgoingLight = mix( outgoingLight, uFlash.rgb, uFlash.a );", EXTRA);
      } }));
      m.userData.u = u;
      return m;
    }
    const spikeMat = polished(), gateMat = polished(), itemMat = polished();
    const glowUniforms = {
      uRamp: { value: MAGIC.map((c) => new THREE.Color(c)) }, uPhase: { value: 0 }, uTime: VX.tex.uniforms.uTime, uPower: { value: 1 },
      uRays: { value: new THREE.Vector4(0, 0, 0, 0) }, uStar: { value: new THREE.Vector4(0, 0, 0, 0) }, uTone: { value: new THREE.Color() }, uBehind: { value: 0 }, uGround: { value: [1, 1, 1] },
    };
    const glowMat = own(new THREE.ShaderMaterial({
      uniforms: glowUniforms, vertexShader: GLOW_VERTEX, fragmentShader: GLOW_FRAGMENT, transparent: true, premultipliedAlpha: true, depthWrite: false,
    }));

    let built = "", portal = null, tips = [], made = [], glow = null;
    function solidMesh(b, mat, name) {
      const m = new THREE.Mesh(b.geometry(), mat); m.name = name; m.castShadow = m.receiveShadow = true;
      group.add(m); made.push(m);
      return m;
    }
    function clear() { for (const m of made) { group.remove(m); m.geometry.dispose(); } made = []; tips = []; portal = null; }

    function build() {
      clear();
      const w = env.world, place = new THREE.Matrix4(), g = new Glow();
      for (let r = 0; r < w.rows; r++) for (let c = 0; c < w.cols; c++) {
        const type = w.cell(c, r).type, y = w.rows - 1 - r;
        if (type === "spike" && !(c && w.cell(c - 1, r).type === "spike")) {
          let n = 1; while (c + n < w.cols && w.cell(c + n, r).type === "spike") n++;
          const b = new VX.Builder(), ends = [];
          b.transform(place.makeScale(PX, PX, PX).setPosition(c, y, 0));
          if (env.style.spikes) {
            const W = n * N, mark = sheen(W), ground = Array.from({ length: n }, (_, i) => w.block(c + i, r + 1));
            const spike = (x, y, z, top = TOP) => { tooth(b, x, y, z, top, mark); if (z > 0) ends.push([x * PX, top * PX, z * PX]); };
            env.style.spikes(b, { n, W, c, r, ground, TOP, mark, tooth: spike, brick: (...a) => brick(b, ...a) });
          } else harrow(b, n, ends);
          for (const [x, h, z] of ends) tips.push(new THREE.Vector3(c + x, y + h, z));
          solidMesh(b, spikeMat, "spikes");
        } else if (type === "portal") {
          const b = new VX.Builder(), x = c + 0.5;
          b.transform(place.makeScale(PX, PX, PX).setPosition(x, y, 0));
          gate(b, env.style.gate); solidMesh(b, gateMat, "gate");
          portal = { x, y, c, r };
          magic(g, x, y);
        }
      }
      for (const kind of [RAYS, STAR]) g.quad(kind, CORNERS.map(() => [0, 0, 0]), CORNERS.map(() => [0, 0, 0, 0]), { corners: CORNERS.map(([i, j]) => [i * 2 - 1, j * 2 - 1, 0]) });
      glow = new THREE.Mesh(g.geometry(), glowMat);
      glow.name = "glow"; glow.frustumCulled = false; glow.renderOrder = 2;
      group.add(glow); made.push(glow);
    }
    // wir w bramie, światło przed nią i iskry
    function magic(g, x, y) {
      const { x: hw, y0, y1, mid, swirl } = GATE, at = (px, py, pz) => [x + px * PX, y + py * PX, pz * PX];
      const box = [[-hw - 1, y0], [hw + 1, y0], [hw + 1, y1], [-hw - 1, y1]];
      g.quad(SWIRL, box.map(([a, b]) => at(a, b, swirl)), box.map(([a, b]) => [a, b - mid, 0, 0]));
      for (let i = 0; i < 3; i++) {
        const x0 = (i - 1.5) * N, q = [[x0, 16], [x0 + N, 16], [x0 + N, -15], [x0, -15]];
        g.quad(FLOOR, q.map(([a, z]) => at(a, 0.3, z)), q.map(([a, z]) => [a, z - swirl, i, 0]));
      }
      const rnd = VX.rng(46), H = 0.5, faces = [[VX.FACES[4], 1], [VX.FACES[2], 1.12], [VX.FACES[1], 0.75], [VX.FACES[0], 0.6]];
      for (let i = 0; i < 16; i++) {
        const info = [0.7 + rnd() * 0.6, rnd(), 0.9 + rnd() * 0.9, rnd() * 6.28], home = at(0, mid, swirl);
        for (const [f, shade] of faces) g.quad(SPARK, CORNERS.map(() => home), CORNERS.map(() => info), { shade, corners: CORNERS.map(([cu, cv]) => [0, 1, 2].map((a) => (f.n[a] + f.u[a] * (cu * 2 - 1) + f.v[a] * (cv * 2 - 1)) * H)) });
      }
    }

    // ---------- diamenty i kilof w powietrzu ----------
    const FLOAT = 24, FLY = 3, ARRIVE = 60;                          // miejsca na pływające i na lecące; czas lotu w krokach gry
    const axe = new THREE.Mesh(own(VX.models.pickaxe(new VX.Builder()).geometry()), itemMat);
    const gems = own(new THREE.InstancedMesh(own(VX.models.diamond(new VX.Builder()).geometry()), itemMat, FLOAT + FLY));
    axe.name = "axe"; gems.name = "gems"; gems.count = 0; gems.frustumCulled = false;
    for (const m of [axe, gems]) { m.castShadow = m.receiveShadow = true; m.visible = false; group.add(m); }
    const flights = Array.from({ length: FLY }, () => ({ on: false, gem: false, float: false, buried: false, age: 0, x: 0, y: 0 }));
    let nextFlight = 0;
    const ICY = new THREE.Color("#c4ecff"), WARM = new THREE.Color("#ffd768");      // barwa promieni za diamentem i za kilofem
    const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, "YZX"), size = new THREE.Vector3();
    const put = (x, y, z, turn, lean, s) => m4.compose(pos.set(x, y, z), quat.setFromEuler(tilt.set(0, turn, lean)), size.set(s, s, s));

    function moveItems() {
      const w = env.world, t = VX.clock.t, rays = glowUniforms.uRays.value;
      let n = 0;
      rays.w = 0; axe.visible = false;
      for (let i = 0; i < w.pickups.length && n < FLOAT; i++) {
        const p = w.pickups[i];
        if (p.taken) continue;
        gems.setMatrixAt(n++, put(w.x(p.x + p.w / 2), w.y(p.y + p.h / 2) + Math.sin(t * 2.2 + i) * 0.07, 0, t * 1.6 + i, 0.12, 1.25));
      }
      for (const f of flights) {
        if (!f.on) continue;
        const u = clamp((f.age + env.step - 1) / ARRIVE, 0, 1);
        // przedmiot z bloku wyskakuje wysoko i rośnie; pływający diament tylko się unosi, a potem oba lecą do krowy
        // (spod innego klocka najpierw wychodzi przed ścianę, a dopiero potem w górę)
        const up = f.buried ? smoothstep(0.1, 0.45, u) : 1 - (1 - smoothstep(0, 0.42, u)) ** 2, out = f.buried ? smoothstep(0, 0.14, u) : up, go = smoothstep(0.62, 1, u) ** 1.5;
        const x = f.x + (env.hero.x - f.x) * go, y = f.y + up * (f.float ? 0.6 : 1.15) * (1 - go) + (env.hero.y + 0.5 - f.y) * go, z = out * (f.buried ? 1 : 0.8) * (1 - go) + 0.3 * go;
        const s = (f.float ? 1.25 + up * 0.2 : 0.4 + up * 1.05) * (1 - go * 0.7), turn = u * 13;
        put(x, y, z, turn, f.gem ? 0.1 : -0.6, s);
        if (f.gem) gems.setMatrixAt(n++, m4); else { axe.visible = true; axe.matrixAutoUpdate = false; axe.matrix.copy(m4); }
        // światło jest za krową, żeby jej nie zasłaniać; tylko gdy nad przedmiotem stoi klocek, mniejsze przed ścianą
        glowUniforms.uBehind.value = f.buried ? 0.51 + VX.RELIEF * PX : -0.42;
        rays.set(x, y, z, f.buried ? smoothstep(0.14, 0.28, u) * (1 - smoothstep(0.5, 0.7, u)) * 0.6 : smoothstep(0, 0.15, u) * (1 - smoothstep(0.6, 0.85, u)));
        glowUniforms.uTone.value.copy(f.gem ? ICY : WARM);
      }
      gems.count = n; gems.visible = n > 0;
      if (n) gems.instanceMatrix.needsUpdate = true;
      itemMat.userData.u.uGlint.value = (t * 0.9) % 1.6;
    }

    // ---------- odblask na kolcach ----------
    const EVERY = 4.2;                                              // co tyle sekund pas światła przebiega po kolcach
    const seen = (tip) => Math.abs(tip.x - env.look.x) < env.frame.cols / 2;      // błyska któryś z czubków widocznych na ekranie
    function moveGlint() {
      const t = VX.clock.t, slot = Math.floor(t / EVERY), u = (t / EVERY - slot) * EVERY / 1.1, star = glowUniforms.uStar.value;
      spikeMat.userData.u.uGlint.value = u < 1 ? u * 1.1 - 0.05 : -1;
      star.w = 0;
      const s = (u - 0.55) / 0.4;
      if (s <= 0 || s >= 1) return;
      let n = 0;
      for (const tip of tips) if (seen(tip)) n++;
      n = Math.floor(hash(slot, 9) * n);
      for (const tip of tips) if (seen(tip) && n-- === 0) star.set(tip.x, tip.y, tip.z + 0.05, Math.sin(s * Math.PI));
    }

    // kafelek pod światłem bramy zniknął albo wrócił
    function moveGround() { if (portal) for (let i = 0; i < 3; i++) { const c = clamp(portal.c + i - 1, 0, env.world.cols - 1); glowUniforms.uGround.value[i] = env.world.block(c, portal.r + 1) && !env.world.block(c, portal.r) ? 1 : 0; } }      // za mapą grunt biegnie dalej
    let power = 0.8;
    function movePortal(dt) {
      if (!portal) return;
      const near = env.world.menu ? 0 : 1 - smoothstep(1.5, 7, Math.abs(env.hero.x - portal.x)), beat = 0.94 + 0.06 * Math.sin(VX.clock.t * 2.3);
      power = VX.approach(power, 0.8 + near * 0.5, 3, dt);
      glowUniforms.uPhase.value += dt * (0.16 + near * 0.12);
      glowUniforms.uPower.value = power * beat;
      gateMat.userData.u.uGlow.value.set(1.15 * power * beat, 0.42 * power * beat, 2.7 * power * beat, 1);
      gateMat.userData.u.uRune.value = 0.95 + near * 0.55 * beat;
    }

    return {
      reset() {
        let key = "" + env.world.cols;                              // ta sama mapa (np. restart): siatki zostają
        for (let r = 0; r < env.world.rows; r++) for (let c = 0; c < env.world.cols; c++) { const k = env.world.cell(c, r).type; if (k === "spike" || k === "portal") key += "|" + k + c + "," + r; }
        if (key !== built) { build(); built = key; }
        for (const f of flights) f.on = false;
        moveGround();
      },
      on(type, data) {
        if (type === "break" || type === "restore") moveGround();
        if (type !== "pickup") return;
        const f = flights[nextFlight]; nextFlight = (nextFlight + 1) % FLY;
        f.on = true; f.age = 0; f.gem = data.item !== "pickaxe"; f.float = data.item === "floatingDiamond"; f.x = env.world.x(data.x); f.y = env.world.y(data.y);
        f.buried = !f.float && env.world.block(Math.floor(f.x), env.world.rows - 2 - Math.floor(f.y));
      },
      tick() {
        for (const f of flights) if (f.on && ++f.age > ARRIVE) {
          f.on = false;
          if (env.parts.fx && env.parts.fx.sparkle) env.parts.fx.sparkle(env.hero.x, env.hero.y + 0.5, 0.45, f.gem);      // przedmiot dotarł do krowy
        }
      },
      update(dt) {
        movePortal(dt); moveGlint(); moveItems();
        const inView = portal && Math.abs(portal.x - env.look.x) < env.frame.cols / 2 + 3;
        glow.visible = !!inView || glowUniforms.uRays.value.w > 0 || glowUniforms.uStar.value.w > 0;      // poza kadrem: bez rysowania
      },
      // środek wiru w świecie albo null; stąd na ekranie rozchodzi się przejście do następnej krainy
      get gate() { return portal && { x: portal.x, y: portal.y + GATE.mid * PX, z: GATE.swirl * PX }; },
      get bringing() { return flights.some((f) => f.on && !f.gem); },      // kilof leci do krowy: jeszcze go nie nosi
      dispose() { clear(); },
    };
  });
})();
