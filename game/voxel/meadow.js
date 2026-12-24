// ==========================================================================
//  Kraina 1, Zwykła Krowa: obrazki ziemi, trawy, kwiatów i drzew oraz wygląd gruntu (łąka, darń, skarpy na końcach).
//  Resztę tej krainy robią air.js (niebo i wzgórza), farm.js (gospodarstwo) i river.js (rzeka).
// ==========================================================================
"use strict";
(() => {
  const { clamp, hash } = VX, N = VX.TEXELS, PX = 1 / N, { RAMP, brush } = VX.tex, paint = VX.tex.painter("cow");
  const { variants, spot, grains, grain, wave, stairs, soil, rock, seam, plates, stamp, leaves, leafRag, timber } = brush;

  // ==========================================================================
  //  Obrazki
  // ==========================================================================
  const LAND = {
    grass: RAMP.grass,
    dirt:  ["#43271f", "#583324", "#6d422b", "#835335", "#996741", "#af7c51", "#c69567"],
    deep:  ["#2a1c21", "#392628", "#49322f", "#5c4239", "#715446", "#886957"],
    wet:   ["#17181f", "#211f26", "#2d282c", "#3b3433", "#4b423d", "#5e534a"],
    fresh: ["#2b1916", "#3d241c", "#513124", "#67412d", "#7f5339", "#996a49"],
    humus: ["#1d1512", "#291e19", "#372921", "#47362a", "#594537"],
    moss:  ["#1c3a28", "#285032", "#3a6a39", "#548743", "#78a64f"],
    rock:  ["#474a54", "#5d6069", "#757980", "#8f9396", "#a9acaa", "#c5c6bf"],
    flint: ["#50423f", "#68564d", "#82705f", "#9d8b74", "#b8a88d"],
    root:  ["#5f4330", "#8a6747", "#b08a60", "#cfae82"],
    sod:   ["#2a6a2f", "#3a8233", "#4e9a38", "#65b13e", "#7ec546", "#98d755", "#b6e76f"],   // na pionowej ścianie światło jest żółtsze
    path:  ["#7c5a3a", "#93704a", "#a9855a", "#bc996b", "#cdac7d", "#dcbf92"],
    leaf:  ["#1d4a2f", "#2a6138", "#3b7a40", "#529448", "#70ad53", "#93c566"],
    stalk: RAMP.leaf,
    birch: ["#3b7436", "#52913d", "#6fae46", "#8fc654", "#b0da6a", "#d0ea8c"],
    bark:  ["#3a2c28", "#4d3b33", "#634c3f", "#7b604e", "#937763"],
    old:   ["#43372f", "#5d4e43", "#786757", "#93816d", "#ad9b84", "#c6b69d"],              // poszarzałe drewno
    plank: ["#8a5f38", "#a87645", "#c39157", "#d8aa6d", "#e9c58a"],
    ring:  ["#6d4b31", "#8f6743", "#b0875a", "#cba675", "#dfc393"],
    cap:   ["#46251b", "#5f3321", "#7c4527", "#9a5c31", "#b87a44", "#d49d64"],
    stem:  ["#cdb285", "#e2cda4", "#f2e5c6", "#fdf7e6"],
    bone:  ["#9c8768", "#c4b18f", "#e2d5b6", "#f5ecd6"],
    iron:  ["#33282b", "#54403c", "#785a4c", "#9f7b62", "#c7a183"],
    shell: ["#5c3a2a", "#8d5e3e", "#c0915f", "#e6c795", "#f9e8c6"],
    dry:   ["#4f8a34", "#6c9f3b", "#88b145", "#a5c052", "#bfcd66"],
  };
  brush.ramps(LAND);
  // Kamienie i bryły w ścianie: [środek x, y, pół szerokości, pół wysokości, rodzaj]; e = ta sama ziemia, r = skała, f = krzemień
  function embed(t, list, tone) {
    for (const [cx, cy, rx, ry, kind] of list) rock(t, cx, cy, rx, ry, kind === "e" ? LAND.dirt : kind === "f" ? LAND.flint : LAND.rock, kind === "e" ? 0.52 : tone, kind === "e" ? brush.CLOD : brush.bodyOf(rx));
  }
  const limb = (t, x, y, parts) => brush.limb(t, LAND.root, x, y, parts), root = (t, x, y, len, thick) => brush.root(t, LAND.root, x, y, len, thick);

  // Brązowa warstwa wystaje przed ciemną, więc jej dolny brzeg rzuca cień. W niej bryły w tym samym kolorze i pojedyncze kamienie
  const CRUST = 3;
  function dirtBase(t, list) { soil(t, LAND.dirt, 0.5); seam(t); t.raise(0, 0, N - 1, N - 1, CRUST); embed(t, list, 0.6); }
  const IN_DIRT = [
    [[10, 10, 5.6, 3, "e"], [24, 22, 3, 2.2, "r"]], [[22, 9, 3.4, 2.3, "f"], [9, 23, 6, 3.2, "e"]], [[16, 16, 4, 2.6, "e"]],
    [[8, 8, 3, 2.2, "r"], [21, 19, 6.4, 3.4, "e"]], [[24, 12, 4.4, 2.6, "e"], [8, 25, 3, 2.2, "f"]], [[13, 22, 4.6, 3, "r"]],
  ];
  variants("dirt", 6).forEach((name, i) => paint(name, (t) => dirtBase(t, IN_DIRT[i]), { dither: 0 }));
  // głębiej: ciemniej, chłodniej i więcej kamieni różnej wielkości
  function deepBase(t, stones, from = 5) {
    for (let i = 0; i < stones; i++) {
      const big = i === 0 && stones > 3, r = big ? spot(t, 4.5, 6.2) : spot(t, 1.6, 3.6);
      rock(t, spot(t, r + 2, 29 - r), spot(t, from + r, 30 - r), r, r * spot(t, 0.6, 0.85), i % 3 === 1 ? LAND.flint : LAND.rock, 0.45);
    }
  }
  variants("earth", 6).forEach((name, i) => paint(name, (t) => { soil(t, LAND.deep, 0.5, 1.1); deepBase(t, 3 + i % 3); }, { dither: 0 }));

  // bok klocka z trawą: darń zwisa nierówno i rzuca cień, z niektórych odmian wystają korzonki
  const IN_TURF = [
    [[20, 24, 6.5, 3.4, "e"], [7, 17, 2.8, 2.1, "r"]], [[23, 21, 3.8, 2.4, "e"]], [[22, 26, 3.8, 2.7, "r"], [8, 22, 2.6, 1.7, "e"]], [[9, 20, 5, 2.8, "e"], [25, 27, 2.4, 1.8, "f"]],
    [[18, 27, 5.5, 2.6, "e"]], [[8, 25, 3.2, 2.3, "f"]], [[15, 19, 2.6, 2, "r"], [22, 24, 4.4, 2.6, "e"]], [[12, 24, 3.6, 2.4, "e"], [25, 18, 3, 2.2, "r"]],
  ];
  function turf(t, i, thick = () => 1) {
    dirtBase(t, IN_TURF[i]);
    if (i === 1) { limb(t, 5, 7, [[0, 6, 3, 6], [1, 4, 3, 6], [2, 3, 2, 5], [1, 4, 2, 5], [1, 4, 1, 4]]); limb(t, 5, 13, [[0, 3, 1, 4], [-1, 4, 1, 4]]); }
    if (i === 5) limb(t, 24, 7, [[0, 6, 3, 6], [-1, 4, 2, 5], [-1, 3, 2, 5], [-1, 3, 2, 5], [0, 4, 1, 4]]);
    const roots = [0, 0, 1, 0, 3, 0, 1, 1][i];
    for (let k = 0; k < roots; k++) root(t, Math.floor(spot(t, 5, 27)), 7, spot(t, 8, 19), t.rand() < 0.4 ? 2 : 1);
    for (let x = 0; x < N; x++) {
      const d = Math.floor((4 + Math.floor(wave(t, x, 7, 3) * 4 + wave(t, x, 15, 4) * 4)) * thick(x));
      for (let y = 0; y < d; y++) t.put(x, y, LAND.grass, 0.8 - y / d * 0.5 + (wave(t, x, 15, 6) - 0.5) * 0.3);
      if (d) { t.add(x, d, -0.36); t.add(x, d + 1, -0.24); t.add(x, d + 2, -0.1); }
    }
  }
  variants("grassSide", 8).forEach((name, i) => paint(name, (t) => turf(t, i), { dither: 0 }));
  // tu darń się kończy, bo na gruncie leży już skarpa: na lewym i na prawym końcu krainy
  paint("turfLeft", (t) => turf(t, 0, (x) => VX.clamp((x - 4) / 20, 0, 1)), { dither: 0 });
  paint("turfRight", (t) => turf(t, 3, (x) => VX.clamp((27 - x) / 20, 0, 1)), { dither: 0 });
  // przejście brązu w ciemniejszą, kamienistą warstwę: granica raz opada, raz się podnosi, a kamienie leżą nierówno
  const IN_STRATA = [
    [[15, 8, 5, 2.8, "e"], [10, 26, 3.6, 2.6, "r"], [23, 25, 2.6, 1.9, "f"]], [[17, 21, 8, 5.8, "r"], [27, 27, 2.4, 1.8, "f"]], [[8, 22, 3.4, 2.5, "f"], [11, 28, 2.2, 1.7, "r"]], [[9, 9, 4.6, 2.6, "e"], [24, 26, 4.2, 2.8, "r"]],
    [[11, 25, 5.4, 3.4, "f"], [21, 22, 3.2, 2.4, "r"], [27, 27, 2, 1.6, "r"]], [[24, 25, 3.2, 2.4, "r"]], [[9, 19, 4.4, 3.1, "f"], [17, 23, 3, 2.2, "r"], [26, 19, 2.4, 1.8, "r"]], [[20, 23, 2.6, 2, "f"]],
    [[22, 20, 4.8, 3.6, "r"], [13, 27, 2.6, 1.9, "r"]], [[7, 26, 2.8, 2.1, "r"], [20, 28, 2.4, 1.6, "f"]],
  ], BOW = [5, -4, 1, 7, -5, 3, -2, 0, -3, 4];                      // o ile piksel granica w środku kafla opada albo się podnosi
  function strata(t, i, list = IN_STRATA[i]) {
    soil(t, LAND.dirt, 0.5); seam(t);
    const line = stairs((x) => 10 + wave(t, x, 4, 7) * 8 + wave(t, x, 11, 8) * 3 + BOW[i] * Math.sin(x / N * Math.PI));
    for (let x = 0; x < N; x++) { t.raise(x, 0, x, line[x] - 1, CRUST); for (let y = line[x]; y < N; y++) t.put(x, y, LAND.deep, t.v[t.at(x, y)] + (t.flat && y - line[x] < 2 ? -0.24 : 0.02)); }
    embed(t, list, 0.45);
    if (i === 2) { limb(t, 16, Math.min(line[16], line[18]) - 1, [[0, 3, 3, 4], [1, 3, 2, 5], [1, 3, 2, 5], [1, 2, 3, 4], [2, 3, 1, 4], [1, 3, 1, 3]]); limb(t, 17, line[17] + 8, [[0, 2, 1, 3], [-1, 2, 1, 2]]); }
    if (i === 5) limb(t, 12, Math.min(line[12], line[13]) - 1, [[0, 4, 2, 4], [-1, 3, 2, 4], [-1, 2, 2, 4], [0, 3, 1, 4], [-1, 2, 1, 3]]);
  }
  variants("strata", 10).forEach((name, i) => paint(name, (t) => strata(t, i), { dither: 0 }));
  // nad samą wodą: mokra, ciemna ziemia porośnięta mchem; pod wodą jeszcze ciemniejsza. AT_WATER = kamienie leżące u stóp ściany
  const IN_WET = [[[24, 9, 2.6, 2, "r"]], [], [[9, 8, 3, 2.2, "f"]], [], [[22, 10, 3.2, 2.3, "r"]], [[10, 8, 3, 2.2, "f"]], [], [[22, 9, 3.4, 2.4, "r"]]];
  const AT_WATER = [[], [[14, 20, 8, 6.5]], [[24, 20, 5, 4]], [], [[8, 20.5, 5, 3.8], [20, 21, 3.6, 2.8]], [], [[21, 20, 7, 5.5]], []];
  function wet(t, i) {
    soil(t, LAND.deep, 0.46, 1.1); seam(t);
    const line = Array.from({ length: N }, (_, x) => 3 + Math.floor(wave(t, x, 5, 9) * 6 + wave(t, x, 13, 10) * 2));
    for (let x = 0; x < N; x++) for (let y = line[x]; y < N; y++) t.put(x, y, LAND.wet, t.v[t.at(x, y)] + (y === line[x] ? 0.2 : 0.06));
    embed(t, IN_WET[i], 0.4);
    // Na linii wody (rząd 21) leży u stóp ściany niski, nierówny wał: mokra ziemia, a na niej poduchy mchu, raz wyższe, raz niższe
    const lush = [0.9, 0.35, 0.6, 1, 0.3, 0.75, 0.5, 0.85][i];
    const toe = stairs((x) => 20 - VX.clamp(wave(t, x, 4, 14) * 13 * (x > 3 && x < 28 ? lush : 0.55) + wave(t, x, 15, 15) * 4 - 3, 0, 10));
    for (let x = 0; x < N; x++) {
      for (let y = toe[x], top = y; y < 22; y++) {
        const speck = grain(t, x, y, 14, 12, 12) - 0.5;
        if (top < 20 && (y < 20 || speck > 0)) t.put(x, y, LAND.moss, (y - top < 2 ? 0.8 : 0.58 - (y - top) * 0.05) + speck * 0.75); else t.put(x, y, LAND.deep, (y === top ? 0.62 : 0.36) + speck * 0.4);
      }
      if (toe[x] < 19) for (let k = 1, high = Math.floor(VX.hash(x, i, 71) * 3.4); k <= high; k++) t.put(x, toe[x] - k, LAND.moss, 0.66 - k * 0.1 + (VX.hash(x, i, k, 72) - 0.5) * 0.4);
      for (let y = 22; y < N; y++) t.add(x, y, -0.16);
    }
    for (const [cx, cy, rx, ry] of AT_WATER[i]) rock(t, cx, cy, rx, ry, LAND.rock, 0.3, rx > 5.5 ? [[-0.97, 1, 0, 4], [-0.6, 1, 0, 5], [-0.7, 1, 2, 6]] : [[-0.97, 1, 0, 4], [-0.55, 1, 0, 5]]);
    for (let x = 0; x < N; x++) t.raise(x, toe[x], x, 23, toe[x] < 18 ? VX.FOOT + 1 : VX.FOOT);
  }
  variants("wet", 8).forEach((name, i) => paint(name, (t) => wet(t, i), { dither: 0 }));

  // świeżo odkopana ziemia: ciemniejsza i wilgotna, z jasnymi okruchami i urwanymi korzonkami
  function fresh(t, stones = 1) {
    soil(t, LAND.fresh, 0.5, 1.5);
    for (let i = 0; i < stones; i++) rock(t, spot(t, 6, 26), spot(t, 11, 26), spot(t, 2, 3.4), spot(t, 1.6, 2.6), i % 2 ? LAND.flint : LAND.rock, 0.5);
    for (let i = 0; i < 9; i++) { const x = Math.floor(spot(t, 2, 30)), y = Math.floor(spot(t, 5, 30)); t.put(x, y, LAND.fresh, 0.95); t.put(x + 1, y, LAND.fresh, 0.8); t.add(x, y + 1, -0.2); t.add(x + 1, y + 1, -0.2); }
  }
  variants("fresh", 6).forEach((name, i) => paint(name, (t) => fresh(t, i % 3), { dither: 0 }));
  // to samo tuż pod powierzchnią: przecięta darń to ciemna próchnica z siatką korzonków, bez zieleni
  function cut(t, stones) {
    fresh(t, stones);
    for (let x = 0; x < N; x++) {
      const d = 4 + Math.floor(wave(t, x, 6, 3) * 3 + wave(t, x, 15, 4) * 2);
      for (let y = 0; y < d; y++) t.put(x, y, LAND.humus, 0.6 - y / d * 0.3 + (grain(t, x, y, 16, 16, 5) - 0.5) * 0.5);
      t.add(x, d, -0.14);
    }
    for (let i = 0; i < 7; i++) root(t, Math.floor(spot(t, 2, 30)), 1, spot(t, 4, i < 3 ? 16 : 9));
  }
  variants("cut", 6).forEach((name, i) => paint(name, (t) => cut(t, i % 2), { dither: 0 }));

  // ---------- znaleziska w ziemi: kość, muszla ślimaka, stara podkowa ----------
  // środek przedmiotu wypada w (cx, cy); pod nim cień w ziemi
  function bone(t, cx, cy) {
    const art = [".WW.......WW.", "WWWw.....WWWw", "WwWWWWWWWWWwq", ".wWwwwwwwwWw.", "WWwqqqqqqqWWw", "Wwq......qWwq", ".q.........q."], tone = { W: 0.95, w: 0.6, q: 0.2 };
    const each = (f) => art.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== ".") f(cx - 6 + i, cy - 3 + j - Math.floor((i - 6) / 4), tone[ch]); }));
    each((x, y) => { t.add(x + 1, y + 1, -0.35); t.add(x, y + 2, -0.25); }); each((x, y, v) => t.put(x, y, LAND.bone, v).raise(x, y, x, y, 3));
  }
  function snail(t, cx, cy, R = 6.4) {
    const each = (f) => { for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const r = Math.hypot(x, y * 1.08); if (r < R) f(x, y, r); } };
    each((x, y) => { t.add(cx + x + 1, cy + y + 1, -0.35); });
    each((x, y, r) => {
      const coil = (r / 2.9 - Math.atan2(y, x) / 6.283 + 8) % 1;                    // zwoje: co 2.9 piksela od środka
      t.put(cx + x, cy + y, LAND.shell, coil < 0.3 ? 0.1 : 0.62 - (x + y) / R * 0.22 + (coil > 0.75 ? 0.1 : 0)).raise(cx + x, cy + y, cx + x, cy + y, r < 3.4 ? 4 : 3);
    });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - (i > 2); j++) t.put(cx + 3 + i, cy + 4 + j, LAND.shell, j === 3 || i === 3 ? 0.3 : 0.85 - i * 0.12);    // wylot
  }
  function shoe(t, cx, cy) {
    const inside = (x, y) => { const r = Math.hypot(x, (y < 0 ? y : y * 0.62) * 0.95); return r < 6.7 && r > 3.6 && !(y > 5 - Math.abs(x) * 0.1 && Math.abs(x) < 3) && y < 8; };
    const each = (f) => { for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) if (inside(x, y)) f(x, y); };
    each((x, y) => { t.add(cx + x + 1, cy + y + 1, -0.35); });
    each((x, y) => t.put(cx + x, cy + y, LAND.iron, 0.6 + (inside(x - 1, y - 1) ? 0 : 0.25) - (inside(x + 1, y + 1) ? 0 : 0.28)).raise(cx + x, cy + y, cx + x, cy + y, 3));
    for (const [x, y] of [[-5, -1], [-4, -4], [4, -4], [5, -1], [-5, 3], [5, 3]]) t.put(cx + x, cy + y, LAND.iron, 0);
  }
  Object.entries({ Bone: bone, Snail: snail, Shoe: shoe }).forEach(([name, draw], i) => {
    paint("strata" + name, (t) => { strata(t, 1, [[27, 18, 2.4, 1.8, "r"], [5, 27, 2.2, 1.7, "f"]]); draw(t, 16, 23); }, { dither: 0 });
    paint("fresh" + name, (t) => { fresh(t, 0); draw(t, 14 + i * 2, 18); }, { dither: 0 });
    paint("cut" + name, (t) => { cut(t, 0); draw(t, 14 + i * 2, 19); }, { dither: 0 });
  });

  // Trawa z góry. Kamera widzi ją w dużym skrócie, więc plamy i źdźbła są wydłużone wzdłuż osi z:
  // na ekranie wychodzą z tego kępki, a nie poziome kreski.
  function lawn(t, ramp, mid, blades) {
    t.fill(ramp, (x, y) => mid + (grain(t, x, y, 4, 2, 1) - 0.5) * 0.2 + (grain(t, x, y, 10, 4, 2) - 0.5) * 0.3);
    for (let i = 0; i < blades; i++) {
      const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N), l = 3 + Math.floor(t.rand() * 4), lean = t.rand() < 0.5 ? 1 : -1;
      for (let k = 0; k < l; k++) t.add(x + (k * 2 > l ? lean : 0), y - k, 0.06 + 0.14 * k / l);
      t.add(x + 1, y, -0.13); t.add(x + 1, y - 1, -0.1);
    }
  }
  variants("grassTop", 8).forEach((name) => paint(name, (t) => lawn(t, LAND.grass, 0.5, 34), { dither: 0 }));

  // Ścieżka: wydeptany pas pośrodku (tam stąpa krowa), przez który przerasta trawa. from i to = zakres kolumn
  // kafla ze ścieżką (przy dołach i na końcu drogi gubi się w trawie).
  function path(t, from, to) {
    lawn(t, LAND.grass, 0.5, 26);
    for (let x = 0; x < N; x++) {
      const end = VX.smoothstep(from - 9, from + 3, x) * (1 - VX.smoothstep(to - 3, to + 9, x));
      const mid = 14 + wave(t, x, 4, 20) * 4, half = (6.5 + wave(t, x, 7, 21) * 4) * end;
      for (let y = 0; y < N; y++) {
        const bare = 1 - Math.abs(y - mid) / Math.max(half, 0.01) + (grain(t, x, y, 9, 4, 22) - 0.5) * 1.1;
        if (bare > 0.12) t.put(x, y, LAND.path, 0.42 + VX.clamp(bare, 0, 0.6) * 0.42 + (grain(t, x, y, 11, 5, 23) - 0.5) * 0.4);
        else if (bare > -0.55) t.put(x, y, LAND.dry, 0.4 + (grain(t, x, y, 14, 6, 24) - 0.5) * 0.5 + (bare + 0.55) * 0.3);
        if (bare > 0.02 && bare <= 0.12) t.add(x, y, -0.2);                      // brzeg darni rzuca cień na ziemię
      }
    }
    for (let i = 0; i < 3; i++) { const x = spot(t, 3, 29), y = spot(t, 10, 23); if (x > from && x < to) { t.rect(Math.floor(x), Math.floor(y), Math.floor(x) + 1, Math.floor(y) + 2, LAND.flint, 0.75); t.rect(Math.floor(x), Math.floor(y) + 3, Math.floor(x) + 2, Math.floor(y) + 3, LAND.path, 0.15); } }
  }
  variants("path", 8).forEach((name) => paint(name, (t) => path(t, -20, 52), { dither: 0 }));
  variants("pathOut", 3).forEach((name) => paint(name, (t) => path(t, -20, 17), { dither: 0 }));     // gubi się w prawo
  variants("pathIn", 3).forEach((name) => paint(name, (t) => path(t, 15, 52), { dither: 0 }));       // zaczyna się od lewej

  // darń zwinięta przez krawędź: boki wysuniętych kępek, mierzone od górnego brzegu kafla
  variants("sod", 3).forEach((name) => paint(name, (t) => {
    t.fill(LAND.sod, (x, y) => (y ? 0.84 : 0.99) - y / 13 * 0.5 + (wave(t, x, 16, 1) - 0.5) * 0.3 + (grain(t, x, y, 16, 5, 2) - 0.5) * 0.14);
  }, { dither: 0 }));
  // pojedyncze źdźbła zwisające przed darnią (obrazek z przezroczystością, od górnego brzegu kafla)
  variants("grassEdge", 6).forEach((name) => paint(name, (t) => {
    t.clear();
    for (let x = 0; x < N; x++) if (t.rand() < 0.7) t.put(x, 0, LAND.sod, 0.95);
    for (let i = 0; i < 12; i++) {
      const x = Math.floor(t.rand() * N), l = 4 + Math.floor(t.rand() * t.rand() * 13), wide = l > 7 ? 2 : 1 + Math.floor(t.rand() * 2), lean = t.rand() < 0.3 ? 1 : 0;
      for (let y = 0; y < l; y++) for (let k = 0; k < (y < l * 0.6 ? wide : 1); k++) t.put(x + k + (y > l * 0.7 ? lean : 0), y, LAND.sod, 0.94 - y / l * 0.3 - k * 0.16);
    }
  }, { dither: 0 }));
  // kamień: duże nieregularne płyty z ciemnymi spoinami
  variants("stone", 6).forEach((name) => paint(name, (t) => {
    const { of, edge } = plates(t, 2, 4, 1.6), tone = Array.from({ length: 8 }, () => t.rand());
    t.fill(RAMP.stone, (x, y) => { const i = y * N + x; return edge[i] < 1.6 ? 0.14 : 0.42 + tone[of[i]] * 0.22 + (grain(t, x, y, 12, 12, 2) - 0.5) * 0.24; }, (x, y) => edge[y * N + x] < 1.6 ? 0 : 0.8);
    t.relief(0.4);
  }));
  brush.cracks("crack", ["#120a0d", "#2a1814", "#4b2d21"], ["#a4754b", "#cfa678"], "cow");
  // ---------- rośliny ----------
  const sheet = (tile, plants) => brush.sheet(tile, plants, { lands: "cow" }), tuft = (n, ears) => brush.tuft(LAND.grass, n, ears), bloom = (...head) => brush.bloom(LAND.stalk, ...head), strands = (n) => brush.strands(LAND.root, n);
  variants("hem", 6).forEach((name, i) => paint(name, (t) => brush.hem(t, LAND.grass, 7 + i % 3), { dither: 0 }));
  const POPPY = { R: "#f4604a", r: "#dc3c30", d: "#a02430", k: "#2b1a24" }, CORN = { B: "#7f9cff", b: "#4c6ce0", v: "#5b2f9c" };
  const DAISY = { W: "#ffffff", w: "#d5dcea", y: "#ffd23e", o: "#e09a1c" }, SUN = { Y: "#ffe55c", y: "#ffc928", o: "#dc8f12" };
  const PUFF = { W: "#ffffff", w: "#d8e2ea", g: "#a5b0a6", k: "#6d7a5c" }, CLOVER = { P: "#f7bcdc", p: "#df84ba", q: "#a9578f" };
  const poppy = ["..RRr..", ".RRrrr.", "RRrkkrr", "Rrrkkrd", ".rrrrd.", "..ddd.."], poppySide = [".RRrr.", "RRrrrd", "Rrrrdd", ".rrdd.", "..dd.."];
  const corn = ["B..B..b", ".Bb.Bb.", "..BvvbB", "Bbvvvb.", "..bvb.b", ".b..b.."], daisy = [".WwW.", "WWyWw", "WyyoW", "wWoWw", ".wWw."];
  const sun = [".YYy.", "YYyyy", "YyYyo", "yyyoo", ".ooo."], puff = ["..W.W..", ".W.w.w.", "W.wWw.w", ".WwgwW.", "w.wgw.w", ".w.k.w.", "..w.w.."];
  sheet("grassLow", [["low0", 11, 5, tuft(6)], ["low1", 8, 6, tuft(5)], ["low2", 10, 4, tuft(6)]]);
  sheet("grassMid", [["mid0", 15, 12, tuft(9)], ["mid1", 15, 15, tuft(10)]]);
  sheet("grassTall", [["tall0", 15, 21, tuft(11)], ["tall1", 14, 18, tuft(9)]]);
  sheet("grassEars", [["ear0", 9, 28, tuft(3, 2)], ["ear1", 12, 24, tuft(4, 3)], ["ear2", 6, 31, tuft(2, 1)]]);
  sheet("bloomField", [["poppy0", 9, 18, bloom(poppy, POPPY)], ["poppy1", 9, 14, bloom(poppySide, POPPY)], ["corn0", 9, 19, bloom(corn, CORN, 3)]]);
  sheet("bloomMeadow", [["corn1", 9, 15, bloom(corn, CORN)], ["sun0", 8, 9, bloom(sun, SUN, 1)], ["puff0", 9, 16, bloom(puff, PUFF, 1)]]);
  // stokrotki rosną po trzy, koniczyna to niski dywan trójlistków z różowymi główkami
  sheet("bloomLow", [
    ["daisy0", 13, 13, (t, x) => { bloom(daisy, DAISY, 1)(t, x, 5, 9); bloom(daisy, DAISY, 0)(t, x + 8, 5, 8); bloom(daisy, DAISY, 1)(t, x + 4, 5, 13); }],
    ["clover0", 16, 9, (t, x) => {
      for (const [u, v] of [[0, 28], [5, 29], [10, 28], [13, 30], [3, 26], [8, 27]]) { t.line(x + u + 1, 31, x + u + 1, v, LAND.stalk, 0.3); stamp(t, x + u - 1, v - 1, [".A.", "AaA", ".a."], { A: "#6fb558", a: "#a9d58a" }); }
      stamp(t, x + 5, 23, [".Pp.", "PpPp", "pqpq", ".qq."], CLOVER); stamp(t, x + 12, 24, [".Pp", "Ppq", "qpq"], CLOVER);
    }],
  ]);
  sheet("hang", [["hang0", 9, 12, strands(2)], ["hang1", 5, 9, strands(1)], ["hang2", 12, 10, strands(3)]]);

  // ---------- drzewa i krzewy ----------
  const BERRY = { art: [".Rr", "Rrd", "rd."], inks: { R: "#ff8a4c", r: "#e2502a", d: "#a5301f" } }, BLOSSOM = { art: [".W.", "WyW", ".w."], inks: { W: "#ffffff", w: "#d8dfea", y: "#ffd86a" } };
  const TREES = { birch: [LAND.birch, null, 0], rowan: [LAND.leaf, BERRY, 5], bush: [LAND.leaf, BLOSSOM, 3], shrub: [LAND.leaf, null, 0] };
  for (const [kind, [ramp, dots, count]] of Object.entries(TREES)) {
    variants(kind, kind === "bush" ? 2 : 3).forEach((name) => paint(name, (t) => leaves(t, ramp, dots, count), { dither: 0 }));
    variants(kind + "Rag", 2).forEach((name) => paint(name, (t) => leafRag(t, ramp, dots, count), { dither: 0 }));
  }
  // kora brzozy: biała, z ciemnymi poprzecznymi kreskami; zwykła kora: pionowe bruzdy
  variants("birchBark", 2).forEach((name) => paint(name, (t) => {
    t.fill(RAMP.white, (x, y) => 0.62 + (grain(t, x, y, 3, 8, 1) - 0.5) * 0.4);
    for (let i = 0; i < 15; i++) { const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N), l = 2 + Math.floor(t.rand() * 5); t.rect(x, y, x + l, y, ["#3a3540", "#5a5560"], 0.2); if (i % 4 === 0) t.rect(x + 1, y + 1, x + l, y + 1, ["#3a3540", "#5a5560"], 0.8); }
  }, { dither: 0 }));
  variants("bark", 2).forEach((name) => paint(name, (t) => {
    t.fill(LAND.bark, (x, y) => 0.5 + (grain(t, x, y, 9, 3, 1) - 0.5) * 0.6 + (grain(t, x, y, 16, 5, 2) - 0.5) * 0.3, (x, y) => grain(t, x, y, 9, 3, 1));
    t.relief(0.4);
  }, { dither: 0 }));
  // stare drewno: słoje w pionie (post) albo w poziomie (rail)
  paint("post", (t) => timber(t, LAND.old, false), { dither: 0 });
  paint("rail", (t) => timber(t, LAND.old, true), { dither: 0 });
  // drogowskaz: deska 32 × 13 w kształcie strzałki leży na dole kafla (ostrze wycina bryła w terrain.js)
  const GLYPH = {
    P: ["###.", "#..#", "#..#", "###.", "#...", "#...", "#..."], O: [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."], R: ["###.", "#..#", "#..#", "###.", "#.#.", "#..#", "#..#"],
    T: ["###", ".#.", ".#.", ".#.", ".#.", ".#.", ".#."], A: [".##.", "#..#", "#..#", "####", "#..#", "#..#", "#..#"], L: ["#..", "#..", "#..", "#..", "#..", "#..", "###"],
  };
  const plank = (t) => t.fill(LAND.plank, (x, y) => 0.62 + (grain(t, y, x, 14, 2, 1) - 0.5) * 0.5);
  paint("plank", plank, { dither: 0 });
  paint("sign", (t) => {
    plank(t);
    for (let x = 0; x < N; x++) { t.add(x, N - 13, 0.25); t.add(x, N - 1, -0.3); }
    let x = 1; for (const ch of "PORTAL") { stamp(t, x, N - 10, GLYPH[ch], { "#": "#3a2015" }); x += GLYPH[ch][0].length + 1; }
  }, { dither: 0 });
  // przekrój pnia ze słojami (środek w środku kafla), kapelusz i trzon grzyba
  paint("rings", (t) => t.fill(LAND.ring, (x, y) => { const r = Math.hypot(x - 15.5, y - 15.5) + (grain(t, x, y, 5, 5, 1) - 0.5) * 2; return r % 3 < 1 ? 0.3 : 0.72 - r * 0.012; }), { dither: 0 });
  paint("cap", (t) => t.fill(LAND.cap, (x, y) => 0.62 - (x - 15) * 0.022 + (grain(t, x, y, 14, 14, 2) - 0.5) * 0.2), { dither: 0 });   // jaśniej od strony słońca
  paint("stem", (t) => t.fill(LAND.stem, (x, y) => 0.72 - (x - 15) * 0.04 + (grain(t, x, y, 14, 5, 1) - 0.5) * 0.5), { dither: 0 });
  paint("pores", (t) => t.fill([VX.rgb("#b3995a"), VX.rgb("#cdb672"), VX.rgb("#e0cd90")], (x) => x % 2 ? 0.7 : 0.35), { dither: 0 });
  paint("mossy", (t) => t.fill(LAND.moss, (x, y) => 0.62 + (grain(t, x, y, 9, 9, 1) - 0.5) * 0.7), { dither: 0 });

  // głaz: kilka płaskich ścianek o różnej jasności, z jasną krawędzią od słońca, i plamki porostów
  variants("boulder", 2).forEach((name) => paint(name, (t) => {
    const { of } = plates(t, 2, 4, 1.7), tone = Array.from({ length: 8 }, () => t.rand());
    t.fill(LAND.rock, (x, y) => {
      const k = of[y * N + x], edge = of[t.at(x - 1, y - 1)] !== k ? 0.17 : of[t.at(x + 1, y + 1)] !== k ? -0.17 : 0;
      return 0.36 + tone[k] * 0.3 + edge + (grain(t, x, y, 8, 8, 2) - 0.5) * 0.14;
    });
    for (let i = 0; i < 4; i++) t.blob(spot(t, 2, 30), spot(t, 2, 30), spot(t, 1, 2.2), spot(t, 1, 1.8), i % 2 ? LAND.moss : LAND.flint, 0.75, 0, 0.5);
  }, { dither: 0 }));

  // Te same ściany z boku dołów i skarp: tam nic nie wystaje, więc kamienie i korzenie mają namalowany cały cień.
  // Są na końcu listy, bo odbicie w rzece mieści tylko pierwsze 254 obrazki (river.js), a potrzebuje przednich ścian.
  for (const [base, n, draw] of [["flatDirt", 6, (t, i) => dirtBase(t, IN_DIRT[i])], ["flatSide", 8, (t, i) => turf(t, i)], ["flatStrata", 10, (t, i) => strata(t, i)], ["flatWet", 8, (t, i) => wet(t, i)]])
    variants(base, n).forEach((name, i) => paint(name, (t) => draw(t, i), { dither: 0, flat: true }));

  // ==========================================================================
  //  Wygląd gruntu (pola opisane w terrain.js)
  // ==========================================================================
  // Łąka krainy 1 jest ułożona ręcznie. Grupy roślin: [rodzaj, x, z, ile, szerokość grupy]
  const KINDS = { poppy: ["poppy0", "poppy1"], corn: ["corn0", "corn1"], sun: ["sun0", "sun0", "puff0"], daisy: ["daisy0"], clover: ["clover0"], ears: ["ear0", "ear1", "ear2"] };
  const FLOWERS = [
    ["daisy", 1.6, -1, 3, 1], ["poppy", 5.3, -1.3, 6, 1.6], ["corn", 6.9, -1.8, 4, 1.2], ["clover", 8.6, -0.9, 3, 1.2], ["sun", 10.4, -1.2, 4, 1.3], ["ears", 3.7, -2.1, 4, 0.9], ["ears", 11.2, -2, 3, 0.8],
    ["daisy", 16.4, -1.1, 4, 1.2], ["corn", 17.2, -1.9, 3, 1], ["ears", 20.3, -2.1, 3, 0.7],
    ["poppy", 25.6, -1.7, 4, 1], ["sun", 28.9, -1.1, 3, 1.2], ["ears", 29.4, -2.2, 4, 0.8], ["corn", 33, -1.8, 5, 1.3], ["daisy", 33.6, -0.95, 5, 1.2],
    ["sun", 38.6, -1, 3, 1], ["poppy", 43.2, -1.6, 5, 1.4], ["ears", 42.2, -2.2, 3, 0.8], ["clover", 44.4, -0.9, 3, 1], ["daisy", 48.8, -1.2, 4, 1],
  ];
  // reszta ozdób: [rodzaj, x, z, wielkość]; za kolcami i za portalem łąka jest spokojna
  const DECOR = [
    ["sign", 2.75, -1.3], ["stone", 4.4, -1.8, 1], ["shrooms", 6.3, -0.74, 3], ["fence", 7.4, -2.25, 3], ["stone", 16.2, -1.8, 0.9], ["shrooms", 15.7, -0.76, 2],
    ["bush", 27.1, -1.75], ["shrooms", 28.6, -0.74, 3], ["stump", 34.7, -1.7], ["shrooms", 35.3, -0.78, 2], ["shrub", 38.9, -1.9], ["stone", 43.9, -2, 0.9],
  ];
  // Skarpy na końcach krainy: wysokość w połówkach klocka co pół klocka. Wiersze od przodu w głąb, znaki od brzegu mapy
  // na zewnątrz. Dwa pierwsze wiersze to płaszczyzna gry: tam skarpa od razu jest wyższa niż skok krowy, niższe
  // półki są dopiero za nią. ON_BANK = co na niej rośnie: [rodzaj, schodek od brzegu, wiersz, wielkość]
  const BANK = {
    left:  ["07778888", "07788888", "05788888", "55788888", "55778888", "57778888"],
    right: ["07788888", "07888888", "04888888", "04788888", "44778888", "47788888"],
  };
  const ON_BANK = {
    left:  [["rowan", 2.7, 4.2, 1.7], ["bush", 1.9, 4.4], ["shrub", 3.4, 2], ["shrub", 5.4, 3], ["shrub", 0.7, 4.3], ["stone", 2.4, 0.5, 0.8], ["stone", 0.5, 2.7, 0.9], ["vines", 1, 1.2, 4], ["vines", 2, 2.6, 2], ["ivy", 2.5, 0, 3]],
    right: [["birch", 3.6, 4.2, 2.1], ["bush", 2.1, 4.4], ["shrub", 4, 2.2], ["shrub", 5.8, 3], ["bush", 0.8, 4.3], ["stone", 2.4, 0.6, 0.9], ["stone", 0.5, 2.8, 0.8], ["vines", 1, 1.4, 4], ["vines", 2, 2.7, 2], ["ivy", 2.2, 0, 4]],
  };
  // znaleziska wystające z przedniej ściany gruntu: kolumna mapy → co widać (rząd tuż nad mokrą ziemią)
  const FINDS = { 9: "Bone", 27: "Shoe", 42: "Snail" };

  const LEAF = { birch: ["birch", 3], rowan: ["rowan", 3], bush: ["bush", 2], shrub: ["shrub", 3] };

  function ground(g) {
    const { BACK, SIDE, was, trail, isHard, pick, topY, underGate, plant, dangle, lump, dome, puff } = g;
    // skarpa leży na gruncie poza mapą; z przodu stoi pół klocka za brzegiem (mniej cienia na krowie przy starcie),
    // więc kolumna tuż za brzegiem ma tam jeszcze zwykły wierzch
    const underBank = (c, z) => z < 0 ? c < 0 || c >= g.cols : c < -1 || c > g.cols;
    const edge = g.sod({ tuft: ["sod", 3], top: ["grassTop", 8], blades: ["grassEdge", 6], tapers: true });
    const SLOPE = {
      heights: BANK, top: ["grassTop", 8], side: ["grassSide", 8], body: ["dirt", 6], flatSide: ["flatSide", 8], flatBody: ["flatDirt", 6], blades: ["grassEdge", 6],
      grow: (p, x, y, z, n, i, k) => plant(p, "mid" + Math.floor(hash(i, k, n, 15) * 2), x, y, z, { flip: n > 0, sway: 0.6 }),
    };

    // obrazek ściany klocka (x, y, z)
    function picture(x, y, z, face) {
      const { cols, floorRow } = g, r = g.rows - 1 - y, covered = was(x, r - 1, z) || (r === floorRow && underBank(x, z)), turn = face === "left" ? 3 : face === "right" ? 5 : 0;
      if (isHard(x, r)) return pick("stone", 6, x, y, z, turn);
      if (face === "top") {
        if (covered) return pick("fresh", 6, x, y, z);
        if (z < 0 || r !== floorRow || !trail(x)) return pick("grassTop", 8, x, y, z);
        const before = trail(x - 1), after = trail(x + 1);
        return before && after ? pick("path", 8, x, y, z) : before ? pick("pathOut", 3, x, y, z) : pick("pathIn", 3, x, y, z);
      }
      const next = face === "left" ? x - 1 : face === "right" ? x + 1 : x;
      if (next < -SIDE || next >= cols + SIDE) return null;            // koniec gruntu daleko poza kadrem
      const beside = was(next, r, face === "front" ? z + 1 : z);
      if (beside) {                                                    // ściana odsłonięta dopiero przez kopanie
        if (z < 0 && y > 0 && hash(x, y, 9) < 0.13) return (covered ? "fresh" : "cut") + ["Bone", "Snail", "Shoe"][Math.floor(hash(x, y, 10) * 3)];
        return pick(covered ? "fresh" : "cut", 6, x, y, z, turn);
      }
      const flat = face !== "front";                                   // bok zostaje płaski: ma swoje obrazki
      if (!covered) return z === 0 && x < 0 ? "turfLeft" : z === 0 && x >= cols ? "turfRight" : pick(flat ? "flatSide" : "grassSide", 8, x, y, z, turn);
      if (y === 1 && z === 0 && !flat && FINDS[x]) return "strata" + FINDS[x];
      if (y > 1) return pick(flat ? "flatDirt" : "dirt", 6, x, y, z, turn);
      return y ? pick(flat ? "flatStrata" : "strata", 10, x, y, z, turn) : pick(flat ? "flatWet" : "wet", 8, x, y, z, turn);
    }

    // spód platformy: grudy ziemi i zwisające korzenie
    function under(b, p, c, y) {
      const rnd = (i) => hash(c, y, 3, i);
      for (let i = 0; i < 3; i++) if (rnd(i) < 0.8) lump(b, c + 0.2 + i * 0.3 + (rnd(i + 4) - 0.5) * 0.15, y, 0.1 + (rnd(i + 8) - 0.5) * 0.35, 5 + Math.floor(rnd(i + 12) * 6), 3 + Math.floor(rnd(i + 16) * 4), 8, "dirt" + i, { hang: true, ao: [0.85, 0.6] });
      for (let i = 0; i < 2; i++) dangle(p, "hang" + Math.floor(rnd(i + 20) * 3), c + 0.25 + i * 0.45 + (rnd(i + 24) - 0.5) * 0.2, y + 0.02, 0.32 - i * 0.2);
    }
    // świeża dziura: na jej dnie leżą okruchy ziemi
    function hole(b, p, c, y) {
      for (let i = 0; i < 6; i++) { const s = 2 + Math.floor(hash(c, y, i, 91) * 3); lump(b, c + 0.12 + hash(c, y, i, 92) * 0.76, y, -0.42 + hash(c, y, i, 93) * 0.7, s + 1, s, s, "fresh" + i, { ao: [0.9, 0.6] }); }
    }
    // pojedyncze niskie kępki przy przedniej krawędzi: zasłaniają najwyżej racice
    function top(b, p, c, y) {
      const many = Math.floor(hash(c, y, 1, 50) * 3.4);                 // 0..3 na klocek, więc raz gęsto, raz pusto
      for (let i = 0; i < many; i++) plant(p, "low" + Math.floor(hash(c, y, i, 52) * 3), c + 0.15 + hash(c, y, i, 53) * 0.7, y + 1, 0.4 + hash(c, y, i, 54) * 0.09, { flip: i % 2 > 0, sway: 0.4 });
    }
    // łąka na tylnych warstwach
    const clear = new Set(DECOR.filter(([kind]) => kind === "shrooms").map(([, x]) => Math.floor(x)));       // tu trawa odsłania grzyby
    function still(b, p) {
      const { rows, cols } = g;
      for (let c = -SIDE; c < cols + SIDE; c++) for (let z = -1; z >= -BACK; z--) {
        const y = topY(c, z) - 1, r = rows - 1 - y;
        if (y < 0 || underBank(c, z)) continue;
        if (!was(c - 1, r, z)) edge(b, p, c, y, z, "left");
        if (!was(c + 1, r, z)) edge(b, p, c, y, z, "right");
        if (z === -1 && underGate(c)) continue;
        // brzegi gęstej trawy: rzędy krótkich źdźbeł, pierwszy tuż za ścieżką
        for (let i = z === -1 && clear.has(c) ? 1 : 0; i < 3; i++) {
          const at = z + 0.44 - i * 0.33 + (hash(c, z, i, 65) - 0.5) * 0.1, tile = VX.tex.layer(pick("hem", 6, c, y, z, i * 2)), H = 0.35;
          p.quad([[c, y + 1, at], [c + 1, y + 1, at], [c + 1, y + 1 + H, at], [c, y + 1 + H, at]], [0, 0.8, 0.6], [[0, 0], [1, 0], [1, H], [0, H]], tile, { ao: [0.7, 0.7, 1, 1], wave: [0, 0, 0.4, 0.4] });
        }
        // wyższe kępy: raz gęsto, raz pusto, żeby brzeg łąki falował
        const rich = VX.noise(c * 0.55, z * 0.7, 23);
        for (let i = 0; i < 4; i++) {
          const h = hash(c, z, i, 61), e = hash(c, z, i, 62), far = z === -BACK;
          if (h > rich * (far ? 1.5 : 1) - 0.1) continue;
          const name = h < rich - 0.35 && far ? "tall" + Math.floor(e * 2) : "mid" + Math.floor(e * 2);
          plant(p, name, c + (i + 0.2 + e * 0.6) / 4, y + 1, z + 0.3 - hash(c, z, i, 63) * 0.7, { flip: h * 50 % 1 < 0.5, turn: (e - 0.5) * 0.6 });
        }
      }
      for (const [kind, x, z, n, wide] of FLOWERS) for (let i = 0; i < n; i++) {
        const px = x + (hash(i, n, x * 10, 71) - 0.5) * wide, pz = z + (hash(i, n, x * 10, 72) - 0.5) * 0.7, y = topY(Math.floor(px), pz > -1.5 ? -1 : -2);
        const names = KINDS[kind];
        if (y > 0) plant(p, names[Math.floor(hash(i, n, x * 10, 73) * names.length)], px, y, clamp(pz, -2.4, -0.6), { flip: i % 2 > 0, turn: (hash(i, n, x * 10, 74) - 0.5) * 0.5 });
      }
      for (const [kind, x, z, size] of DECOR) { const y = topY(Math.floor(x), z > -1.5 ? -1 : -2); if (y > 0) decor[kind](b, p, x, y, z, size); }
      for (const dir of [-1, 1]) { const at = g.bank(b, p, dir, SLOPE); for (const [kind, i, k, size] of ON_BANK[dir < 0 ? "left" : "right"]) decor[kind](b, p, ...at(i, k), size); }
    }
    const CROWN = [[0, 0, 0.1], [-0.6, -0.15, 0], [0.6, -0.1, 0.05], [-0.3, 0.5, -0.05], [0.4, 0.55, 0], [0.05, 1, 0], [-0.95, 0.3, -0.2], [0.95, 0.4, -0.2], [-0.45, 0.95, -0.25], [0.1, 0.4, 0.3]];
    function tree(b, p, kind, x, y, z, tall) {
      const skin = kind === "birch" ? "birchBark" : "bark", w = kind === "birch" ? 0.11 : 0.14;
      b.box(x - w, y - 0.3, z - w, x + w, y + tall * 0.55, z + w, { all: [skin + 0, 0.2, 0], bottom: null, back: null }, { ao: [1, 0.7] });
      b.box(x - w + 0.05, y + tall * 0.55, z - w, x + w + 0.03, y + tall, z + w, { all: [skin + 1, 0.4, 0], back: null });
      for (const [dx, dy, dz] of CROWN) puff(b, p, LEAF[kind], x + dx, y + tall + dy * 0.95, z + dz, 0.7, 0.62, kind + "0");   // w menu kamera patrzy na koronę od dołu
    }
    // ---------- ozdoby na łące ----------
    // Stoją tylko w warstwach z = -1 i -2, więc zawsze są za krową; najwyższa sięga 1.3 nad grunt.
    const pose = new THREE.Matrix4(), tilt = new THREE.Matrix4();
    const decor = {
      rowan: (b, p, x, y, z, tall) => tree(b, p, "rowan", x, y, z, tall),
      birch: (b, p, x, y, z, tall) => tree(b, p, "birch", x, y, z, tall),
      ivy: (b, p, x, y, z, long) => g.ivy(p, LEAF.shrub, x, y, z, long, [0, 1]),
      vines: (b, p, x, y, z, long) => g.ivy(p, LEAF.shrub, x, y, z, long, [x < g.cols / 2 ? 1 : -1, 0]),
      bush: (b, p, x, y, z) => g.shrub(b, p, LEAF.bush, x, y, z),
      shrub: (b, p, x, y, z) => g.shrub(b, p, LEAF.shrub, x, y, z),
      stone(b, p, x, y, z, s) {
        dome(b, x, y - 0.05, z, 20 * s, 13 * s, "boulder0", "mossy");
        dome(b, x + 0.38 * s, y - 0.05, z + 0.14, 11 * s, 7 * s, "boulder1");
      },
      // drogowskaz: strzałka w prawo, wycięta z kolejnych węższych kawałków deski
      sign(b, p, x, y, z) {
        b.box(x - 0.07, y - 0.1, z - 0.07, x + 0.07, y + 1.02, z + 0.07, { all: "post", bottom: null, back: null }, { ao: [1, 0.6] });
        const V = 13 * PX, F = 0.09;
        b.transform(pose.makeTranslation(x - 0.42, y + 0.5, z + F).multiply(tilt.makeRotationZ(0.05)));
        const cut = (a, c, d) => b.box(a * PX, d * PX, 0, c * PX, V - d * PX, 0.07, { all: "plank", front: ["sign", a * PX, d * PX], back: null }, { ao: [1, 0.85] });
        cut(0, 26, 0); for (let i = 0; i < 6; i++) cut(26 + i, 27 + i, i + 1);
        b.transform(null);
      },
      // stary płot: słupki i dwie żerdzie na przęsło, jedna żerdź spadła na ziemię
      fence(b, p, x, y, z, spans) {
        const L = 1.15, wood = { bottom: null, back: null };
        for (let i = 0; i <= spans; i++) {
          const h = 0.72 + hash(i, 5) * 0.12, w = 0.075;
          b.transform(pose.makeTranslation(x + i * L, y, z).multiply(tilt.makeRotationZ((hash(i, 6) - 0.5) * 0.16)));
          b.box(-w, -0.1, -w, w, h, w, { all: ["post", hash(i, 7), 0], ...wood }, { ao: [1, 0.6] }).box(-w * 0.55, h, -w * 0.55, w * 0.55, h + 0.06, w * 0.55, { all: "post", ...wood });
        }
        for (let i = 0; i < spans; i++) for (const [k, at] of [[0, 0.28], [1, 0.56]]) {
          const fell = i === 1 && k === 1;
          b.transform(pose.makeTranslation(x + i * L - 0.08, y + at, z + 0.1).multiply(tilt.makeRotationZ(fell ? -0.4 : (hash(i, k, 8) - 0.5) * 0.1)));
          b.box(0, 0, 0, L + 0.16, 0.1, 0.05, { all: ["rail", hash(i, k, 9), k * 0.3], ...wood }, { ao: [1, 0.85] });
        }
        b.transform(null);
      },
      stump(b, p, x, y, z) {
        const h = 0.36, bark = (r, d) => b.box(x - r, y - 0.05, z - d, x + r, y + h, z + d, { all: ["bark0", r, 0], top: ["rings", 0.5 - r, 0.5 - d], bottom: null, back: null }, { ao: [1, 0.6] });
        bark(0.34, 0.2); bark(0.2, 0.34); bark(0.28, 0.28);
        for (const [dx, dz, w] of [[-0.42, 0.12, 8], [0.36, 0.2, 7]]) lump(b, x + dx, y - 0.02, z + dz, w, 4, 7, "bark1");     // korzenie
        shroom(b, x - 0.25, y + h, z + 0.08, 6);
      },
      shrooms(b, p, x, y, z, n) { for (let i = 0; i < n; i++) shroom(b, x + [0, 0.3, -0.26][i], y, z - (i % 2) * 0.1, [11, 8, 6][i]); },
    };
    // Borowik o kapeluszu szerokim na w pikseli. Warstwy od dołu: [obrazek, promień, wysokość] w ułamkach w;
    // każda to dwa klocki na krzyż, więc grzyb jest okrągły także z góry.
    const BOLETUS = [["stem", 0.26, 0.2], ["stem", 0.2, 0.2], ["pores", 0.36, 0.08], ["cap", 0.48, 0.22], ["cap", 0.4, 0.1], ["cap", 0.26, 0.08]];
    function shroom(b, x, y, z, w) {
      let from = y;
      for (const [tile, r, h] of BOLETUS) {
        const a = Math.max(1, Math.round(w * r)) * PX, d = Math.max(1, Math.round(w * r * 0.62)) * PX, to = from + Math.max(1, Math.round(w * h)) * PX, u = 0.5 - a, o = { ao: [1, tile === "stem" ? 0.85 : 0.75] };
        for (const [i, k] of [[a, d], [d, a]]) b.box(x - i, from, z - k, x + i, to, z + k, { all: [tile, u + a - i, 0.5], bottom: null, back: null }, o);
        from = to;
      }
    }

    return {
      picture, edge, top, under, hole, still, mass: underBank, cracks: "crack",
      lawn: (c, r) => !isHard(c, r),
      // za wodowskazem przy dole, wysokim na 43 piksele
      smooth: (c, y) => y < 2 && c >= 0 && c < g.cols - 1 && was(c, g.rows - 1 - y) && !was(c + 1, g.rows - 1 - y) ? [15, 29, (y + 1) * N - 43, N] : null,
    };
  }

  VX.theme("cow", { water: VX.WATER, ground, matter: { hard: ["stone0"], top: ["grassSide0", "grassTop0", "dirt0"], body: ["dirt0"], deep: ["earth0"] } });
})();
