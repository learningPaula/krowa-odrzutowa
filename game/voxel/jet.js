// ==========================================================================
//  Kraina 3, Krowa z Jetpackiem: kadłub stacji kosmicznej MLECZNA DROGA i błękitna planeta pod nią.
//  Postacie i to, czym się tu gra, są w jet-cast.js.
//
//  Co dziecko ma zapamiętać: wielką planetę, która powoli się obraca; koło-stację, do której dobija wahadłowiec;
//  szklarnię z krową ogrodniczką; okna i luki kolorowych modułów, w których coś się dzieje. Reszta to spokojne tło dla nich i dla drogi.
//
//  Układ (x w kolumnach mapy, od przodu w głąb):
//    droga      jasny, zaokrąglony brzeg z cienkim światłem: nic innego w obrazie tak nie wygląda. Niżej gładkie blachy, pomarańczowy
//               pas i kanał z kablami przez całą stację, okna z małymi scenkami, na dole ciemny pas z rurą. Każdy moduł między szybami ma
//               swój odcień (MODULES), a to, co się na nim rusza, jest w LIVING
//    -6 .. 2    śluza, z której wyszła krowa                 8 .. 13    dźwig ze stromym ramieniem, dalej wolna przestrzeń
//    19 .. 27   nic poza planetą, księżycem i kołem          30 .. 35   zbiorniki mleka (paliwo do plecaka)
//    36 .. 45   szklarnia, nad nią żagle słoneczne, przy prawym daleko w tyle astronautka: tam nie ma żadnej platformy
//    44 .. 49   rama dokująca dookoła bramy, za nią wieża z anteną
//    szyby      zawsze przycisk plecaka ze strzałką w górę i światło na dnie, a na ścianie co szyb to coś innego: kable, wentylator, okno, rura z mlekiem
//    pod mapą   zbiorniki, silniki, anteny i chłodnica na różnej wysokości; za nimi planeta. Kto wyrąbie nad którąś dziurę na wylot, strąca ją
//    niebo      brzeg planety zawsze wyżej niż krowa na pokładzie, nad nim czerń, blada Droga Mleczna i z lewej księżyc
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N, LAND = "jet", { clamp, hash } = VX, { brush } = VX.tex, { variants } = brush;
  const FLAT = { dither: 0 }, MURAL = { dither: 0, lands: LAND };
  const paint = VX.tex.painter(LAND), mural = (name, w, h, draw) => VX.tex.mural(name, w, h, draw, MURAL);

  // ---------- barwy, od ciemnej do jasnej ----------
  const C = brush.ramps({
    deck:   ["#8794ab", "#a3afc3", "#bfc9d8", "#d7dee8", "#e9eef4", "#f8fafc"],                      // wierzch i brzeg: najjaśniejsza linia obrazu
    hull:   ["#3d4860", "#55617b", "#6d7a95", "#8592ab", "#9da9bf", "#b4bed0", "#cad2df", "#e0e5ed"],  // poszycie
    keel:   ["#1c2336", "#2a334b", "#3a4560", "#4c5976", "#61708e", "#7b8aa7", "#98a6bf", "#b7c2d6"],  // dolny pas i wnętrze szybów
    gap:    ["#0e1426", "#1a2238", "#28324c"],                                                       // szczeliny
    orange: ["#8a3f14", "#c2611c", "#f28a2e", "#ffb05e"], yellow: ["#9a6a10", "#d99d1c", "#ffcf3f", "#ffe795"], navy: ["#152042", "#22315e", "#33478a"],
    cyan:   ["#1f8fb4", "#3cc3e8", "#5fe6ff", "#c4f7ff"], foil: ["#6b3f14", "#96601c", "#c48a2a", "#e6b445", "#ffdc7c", "#fff5c4"],
  });
  const STEP = 1 / 8;                                              // o jeden kolor na rampie poszycia

  // ---------- malowanie blach ----------
  const bolt = (t, x, y, ramp = C.hull) => { t.put(x, y, ramp, 0.95).put(x + 1, y, ramp, 0.62).put(x, y + 1, ramp, 0.62).put(x + 1, y + 1, ramp, 0.2); };
  // Blacha x0..x1 × y0..y1 (włącznie): szczelina dookoła, jasna krawędź od słońca, ciemna z drugiej strony, ścięte rogi, parę smug.
  function panel(t, x0, y0, x1, y1, { ramp = C.hull, v = 0.81, out = 2, corner = 2, bolts = false, marks = 1 } = {}) {
    t.rect(x0 - 1, y0 - 1, x1 + 1, y1 + 1, C.gap, 0.4);
    const inside = (x, y) => Math.min(x - x0, x1 - x) + Math.min(y - y0, y1 - y) >= corner;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y)) t.put(x, y, ramp, v + (y === y0 || x === x0 ? STEP : y === y1 || x === x1 ? -STEP : 0));
    const w = x1 - x0 - 6, h = y1 - y0 - 6;
    if (w > 8 && h > 4) for (let i = 0; i < marks * w * h / 260; i++) {                             // smugi leżą po dwie, jedna pod drugą
      const x = x0 + 3 + Math.floor(t.rand() * w * 0.8), y = y0 + 3 + Math.floor(t.rand() * h), l = 4 + Math.floor(t.rand() * w * 0.35), k = t.rand() < 0.6 ? STEP : -STEP;
      for (let j = 0; j < 2; j++) for (let q = j * 2; q < l - j * 3; q++) if (x + q < x1 - 2 && y + j * 2 < y1 - 2) t.add(x + q, y + j * 2, k);
    }
    if (bolts) for (const [x, y] of [[x0 + 3, y0 + 3], [x1 - 4, y0 + 3], [x0 + 3, y1 - 4], [x1 - 4, y1 - 4]]) bolt(t, x, y, ramp);
    if (out) t.raise(x0, y0, x1, y1, out);
  }
  const disc = (cx, cy, r, fn) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < r) fn(x, y, d); }
  };
  const stencil = (t, words, x, y, k = 1) => brush.text(t, words, x, y, C.hull, { k, v: 0.32 });      // szary napis z szablonu, nie woła o uwagę
  // wgłębiona linia dookoła prostokąta: tłoczenie na dużej, spokojnej blasze
  function emboss(t, x0, y0, x1, y1) {
    for (let x = x0; x <= x1; x++) { t.add(x, y0, -STEP * 1.5); t.add(x, y0 + 1, STEP); t.add(x, y1, STEP); t.add(x, y1 - 1, -STEP); }
    for (let y = y0 + 1; y < y1; y++) { t.add(x0, y, -STEP * 1.5); t.add(x0 + 1, y, STEP); t.add(x1, y, STEP); t.add(x1 - 1, y, -STEP); }
  }
  // żółty uchwyt dla astronautów: drążek na dwóch nóżkach
  function handrail(t, x0, x1, y) {
    for (const x of [x0, x1 - 3]) { t.rect(x, y - 1, x + 3, y + 5, C.keel, 0.6); t.raise(x, y - 1, x + 3, y + 5, 3); }
    t.rect(x0 + 1, y, x1 - 1, y + 3, C.yellow, (x, j) => [0.99, 0.7, 0.55, 0.3][j - y]); t.raise(x0 + 1, y, x1 - 1, y + 3, 6);
  }
  // szpary wywietrznika: ciemna szpara, a pod nią wygięta blaszka
  function slats(t, x0, y0, x1, n, gap = 5) {
    for (let i = 0; i < n; i++) {
      const y = y0 + i * gap; t.rect(x0, y, x1, y + 1, C.gap, 0.4); t.rect(x0, y + 2, x1, y + gap - 1, C.hull, (x, j) => j === y + 2 ? 0.95 : 0.69); t.raise(x0, y + 2, x1, y + gap - 2, 4);
    }
  }
  // Pas przez całą stację (wiersze 47-56 górnego rzędu obrazów) i pod nim kanał z kablami
  function belt(t) {
    t.rect(0, 47, t.W - 1, 56, C.hull, (x, y) => y === 47 ? 0.94 : y < 50 ? 0.82 : y > 55 ? 0.45 : 0.69);
    t.rect(0, 50, t.W - 1, 53, C.orange, (x, y) => y === 53 ? 0.3 : 0.6); t.rect(0, 55, t.W - 1, 55, C.navy, 0.4);
    t.raise(0, 47, t.W - 1, 56, 1);
    t.rect(0, 57, t.W - 1, 63, C.gap, (x, y) => y === 57 ? 0.1 : 0.4);
    for (const [y, ink] of [[59, ["#2b4f9e", "#5b8be0"]], [61, ["#6d7a95", "#cad2df"]]]) for (let x = 0; x < t.W; x++) { t.put(x, y, ink, 0.9); t.put(x, y + 1, ink, 0.1); }
    for (let x = 14; x < t.W; x += 48) { t.rect(x, 57, x + 3, 63, C.keel, (i, j) => i === x ? 0.95 : i === x + 3 ? 0.3 : 0.7); t.raise(x, 57, x + 3, 63, 2); }
  }

  // ---------- okna z małymi scenkami ----------
  // Okno na w klocków: blacha, wystająca rama ze śrubami, ciemna uszczelka. scene(put, W, H) maluje to, co widać za szybą, w pikselach
  // od jej lewego górnego rogu; put(x, y, rampa, jasność) nie wychodzi za szybę. Na końcu skośny odblask na szkle.
  function windowOf(t, scene) {
    const W = t.W, X = 13, Y = 12, w = W - 26, h = 39;
    panel(t, 1, 1, W - 2, 61);
    const frame = (x, y, grow) => { const a = Math.max(0, X - grow + 6 - x, x - (X + w - 1 + grow - 6)), b = Math.max(0, Y - grow + 6 - y, y - (Y + h - 1 + grow - 6)); return Math.hypot(a, b) < 6.6; };
    for (let y = 0; y < 64; y++) for (let x = 0; x < W; x++) {
      if (frame(x, y, 8)) t.put(x, y, C.hull, !frame(x - 1, y - 1, 8) ? 0.99 : !frame(x + 1, y + 1, 8) ? 0.45 : 0.86).raise(x, y, x, y, 5);
      else if (frame(x - 1, y - 1, 8) || frame(x + 1, y + 1, 8)) t.add(x, y, -STEP);
      if (frame(x, y, 2)) { t.put(x, y, C.gap, 0.3); t.out[y * W + x] = 0; }
    }
    for (const x of [X - 5, X + w + 3]) for (const y of [Y - 3, Y + h + 1]) bolt(t, x, y);
    for (let x = X + 12; x < X + w - 8; x += 15) { bolt(t, x, Y - 6); bolt(t, x, Y + h + 4); }
    const put = (x, y, ramp, v) => { if (x >= 0 && y >= 0 && x < w && y < h && frame(X + x, Y + y, 0)) t.put(X + x, Y + y, ramp, v); };
    scene(put, w, h);
    for (let y = 0; y < h; y++) for (const [from, wide] of [[w * 0.62, 5], [w * 0.62 + 8, 2]]) for (let x = 0; x < wide; x++) {
      const u = Math.round(from - y * 0.6) + x; if (frame(X + u, Y + y, 0) && u >= 0 && u < w) t.add(X + u, Y + y, 0.11);
    }
  }
  const art = (put, x, y, rows, inks) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (inks[ch]) put(x + i, y + j, [inks[ch]], 0); }));
  const area = (put, x0, y0, x1, y1, ramp, v) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, ramp, typeof v === "function" ? v(x, y) : v); };
  const INSIDE = brush.ramps({
    cosy:  ["#33284a", "#4f3a5a", "#7a5463", "#a87462", "#d39c66", "#f2c67c", "#ffe6ae"], mint: ["#2f4a5e", "#4c7181", "#74a09f", "#a4c9b8", "#d2e9d2", "#f3faea"],
    dusk:  ["#17264e", "#223a70", "#325593", "#4a78b4", "#6fa1cf"], lamp: ["#4a2a68", "#74408c", "#a55fac", "#d58cc4", "#f7bfdc", "#ffe3ee"],
    linen: ["#9fb0cf", "#cfdaea", "#f3f7fc"], quilt: ["#22408a", "#2f5cb8", "#4a80dc", "#76a6f0"], wood: ["#6b4630", "#94653f", "#bd8a55", "#deb27a"],
    leaf:  ["#1f5a34", "#318244", "#52ad50", "#86d468"], pot: ["#7e3b28", "#b05c38", "#d98450"], fur: ["#a34a1c", "#d9702a", "#f59a44", "#ffc67c"],
  });
  const BOTTLE = [".RR.", ".WW.", "WWWw", "BBBb", "WWWw", "WWww"], MILK = { R: "#e8505a", W: "#ffffff", w: "#c9d6e8", B: "#58a8e8", b: "#3f86c8" };
  const CALF = [
    "....bbWWWbb.....", "..bbbbWWWbbbb...", "ee.bbbWWWbbb.ee.", "eepbbbWWWbbbpee.", ".eekbbkWkbbkee..", "...bkkbWbkkb....", "...bbbWWWbbb....", "...bPPPPPPPb....", "...PPnPPPnPP....",
    "...PPPPPPPPP....", "....PPPPPPP.....",
  ], CALF_INK = { b: "#8a5634", W: "#fff6ea", e: "#6d4028", p: "#f2a6a6", k: "#2b1a24", P: "#f7b6b2", n: "#b06a74" };
  const QUILT = (x) => 26 - Math.round(7 * Math.sin(Math.PI * clamp((x - 13) / 50, 0, 1)) ** 0.7);      // wierzch kołdry nad śpiącym cielakiem
  function bunk(put, w, h) {
    area(put, 0, 0, w, h, INSIDE.cosy, (x, y) => 0.98 - Math.hypot(x - 57, (y - 5) * 1.3) / 62 - (x % 17 === 0 ? 0.13 : 0));       // ciepłe światło lampki
    art(put, 54, 0, ["...k...", "...k...", "..YYY..", ".YYYYY.", "YYYYYYY", "..WWW.."], { k: "#4a3a4a", Y: "#ffcf5a", W: "#fff6d8" });
    area(put, 5, 11, 21, 12, INSIDE.wood, (x, y) => y === 11 ? 0.9 : 0.4);                          // półka: książki i rakieta
    area(put, 6, 5, 7, 10, INSIDE.quilt, 0.6); area(put, 8, 4, 9, 10, INSIDE.leaf, 0.6); area(put, 10, 6, 11, 10, INSIDE.pot, 0.7);
    art(put, 15, 3, ["..W..", ".WWW.", ".WBW.", ".WWW.", "OWWWO", "O.y.O"], { W: "#f6f8ff", B: "#58a8e8", O: "#f28a2e", y: "#ffcf3f" });
    art(put, 34, 5, ["wwwwwwwww", "wnnnnnnnw", "wnnyynnnw", "wnnynnnnw", "wnnyynnyw", "wnnnnnnnw", "wwwwwwwww"], { w: "#e9d6b4", n: "#33478a", y: "#ffe795" });      // obrazek z księżycem
    area(put, 0, 26, w, 33, INSIDE.linen, (x, y) => y === 26 ? 0.99 : y > 31 ? 0.2 : 0.5); area(put, 0, 34, w, h, INSIDE.cosy, (x, y) => y === 34 ? 0.05 : 0.2 - (y - 34) * 0.03);
    area(put, 3, 20, 20, 27, INSIDE.linen, (x, y) => x + y < 26 ? 0.99 : y > 25 ? 0.5 : 0.9);
    for (let x = 17; x < 66; x++) {
      const top = QUILT(x);
      for (let y = top; y < 33; y++) put(x, y, INSIDE.quilt, y === top ? 0.99 : (x * 3 + y * 5) % 23 === 0 ? 0.99 : 0.62 - (y - top) * 0.03 - (x > 52 ? 0.15 : 0));
    }
    art(put, 4, 13, CALF, CALF_INK);
  }
  function kitchen(put, w, h) {
    area(put, 0, 0, w, h, INSIDE.mint, (x, y) => 0.95 - Math.hypot((x - 33) * 0.8, y * 1.1) / 58 - (x % 10 === 0 || y % 9 === 0 ? 0.1 : 0));      // kafelki
    art(put, 29, 0, ["....k....", "....k....", "..OOOOO..", ".OOOOOOO.", "OOOOOOOOO", "...WWW..."], { k: "#40586a", O: "#f28a2e", W: "#fff6d8" });
    area(put, 4, 12, 22, 13, INSIDE.wood, (x, y) => y === 12 ? 0.9 : 0.4); for (const x of [5, 11, 17]) art(put, x, 6, BOTTLE, MILK);
    area(put, 0, 28, w, 29, INSIDE.linen, (x, y) => y === 28 ? 0.99 : 0.5); area(put, 0, 30, w, h, INSIDE.mint, (x, y) => x % 16 === 15 ? 0.1 : y === 30 ? 0.25 : 0.42);
    for (let x = 5; x < 60; x += 16) area(put, x, 33, x + 5, 33, INSIDE.linen, 0.9);
    art(put, 5, 19, ["..WWWW...", ".WWWWWw..", "wWWWWWwWW", ".WBBBWw.W", ".WWWWWw.W", ".WWWWWwWW", ".WWWWWw..", ".WWWWww..", "..Wwww..."], MILK);       // dzbanek
    art(put, 18, 23, ["....yy...", "..yyyyyy.", "yyyyYyyyy", "YYYYYYYYo", "YoYYYYoYo"], { y: "#ffe07a", Y: "#ffcf3f", o: "#d99d1c" });                    // ser
    // lodówka
    area(put, 50, 4, 66, 27, INSIDE.linen, (x, y) => x === 50 || y === 4 ? 0.99 : x === 66 ? 0.1 : 0.2); area(put, 52, 6, 64, 25, INSIDE.dusk, (x, y) => (y % 10 === 5 ? 0.99 : 0.72));
    for (const [x, y] of [[53, 9], [58, 9], [54, 19], [59, 19]]) art(put, x, y, BOTTLE, MILK);
    art(put, 38, 24, [".GG.", "GWWG", "GWWG", ".GG."], { G: "#5b8be0", W: "#ffffff" });
  }
  function plants(put, w, h) {
    area(put, 0, 0, w, h, INSIDE.lamp, (x, y) => 0.8 - Math.abs(((x + 8) % 24) - 12) * 0.02 - (y > 18 ? y - 18 : y) * 0.028);
    for (const [y, list] of [[17, [[3, "cactus"], [18, "sprout"], [31, "tomato"], [48, "sprout"], [58, "cactus"]]], [36, [[4, "tomato"], [20, "flower"], [35, "sprout"], [47, "flower"], [58, "tomato"]]]]) {
      area(put, 0, y - 17, w, y - 16, INSIDE.linen, 0.99); area(put, 0, y, w, y + 1, INSIDE.linen, (x, j) => j === y ? 0.9 : 0.2);
      for (const [x, kind] of list) {
        art(put, x, y - 5, ["PPPPPPP", "ppppppq", ".ppppq.", ".ppppq.", ".ppppq."], { P: "#d98450", p: "#b05c38", q: "#7e3b28" }); art(put, x - 2, y - 15, GREENS[kind], GREEN_INK);
      }
    }
  }
  const GREENS = {
    cactus: ["...........", "....FF.....", "...FyyF....", "....gG.....", ".G..gGd....", ".gG.gGd.G..", ".gGggGdgd..", "..ggGGdd...", "....gGd....", "....gGd...."],
    sprout: ["...........", "...........", "..GG...GG..", ".GGgG.GgGG.", ".GggGgGggG.", "..ggGdGgg..", "....gdg....", ".....d.....", ".....d.....", ".....d....."],
    tomato: ["....GG.....", "..GGgG.G...", ".GgRr.gGG..", ".GgrrdGg...", "...GdggRr..", ".RrGdG.rr..", ".rrgdGG....", "...gdgRr...", "....dgrr...", "....d......"],
    flower: ["...YYY.....", "..YYoYY....", "..YoooY....", "..YYoYY....", "...YYY.....", "....d..G...", ".G..d.Gg...", ".gG.dGg....", "..ggdg.....", "....d......"],
  }, GREEN_INK = { g: "#318244", G: "#6fc45c", d: "#1f5a34", F: "#ff9ecb", y: "#ffe07a", R: "#ff7a50", r: "#dc4c34", Y: "#ffd445", o: "#b0702a" };
  const CAT = [
    ".............o...o....", "............oOo.oOo...", "............oOOOOOo...", "...........oOkOOOkOo..", "..oooooooooOOOOnOOOOo.", ".oOoOOoOOoOOOWWWWWOo..", "oOOoOOoOOoOOOOWWWOo...",
    "oOOoOOoOOoOOOooooo....", "oOOOOOOOOOOOWWo.......", ".oOWWWWWWOOOWWo.......", ".oOOo..oOOo..oOo......", ".oWWo..oWWo..oWo......", "..oo....oo....o.......",
  ], CAT_INK = { o: "#b85a22", O: "#f59a44", k: "#2b1a24", n: "#f27a8a", W: "#fff1dc" };
  // kącik kota: legowisko i miska; sam kot unosi się w nim naprawdę
  function nook(put, w, h) {
    area(put, 0, 0, w, h, INSIDE.dusk, (x, y) => 0.9 - Math.hypot(x - 8, y - 6) / 48);
    for (const [x, y] of [[30, 5], [33, 21], [5, 26], [26, 9], [11, 4]]) put(x, y, ["#cfe9ff"], 0);
    area(put, 0, 34, w, h, INSIDE.dusk, (x, y) => y === 34 ? 0.99 : 0.1); area(put, 5, 31, 18, 33, INSIDE.lamp, (x, y) => y === 31 ? 0.9 : 0.6); area(put, 7, 30, 16, 30, INSIDE.lamp, 0.99);
    area(put, 25, 31, 33, 33, INSIDE.linen, (x, y) => y === 31 ? 0.99 : 0.3); area(put, 27, 30, 31, 30, INSIDE.pot, 0.9);
  }
  // serownia: żółte kręgi na półkach; biega po nich mysz
  const SHELVES = [16, 35];
  function cheese(put, w, h) {
    area(put, 0, 0, w, h, INSIDE.cosy, (x, y) => 0.72 - Math.hypot((x - 35) * 0.7, y * 1.1) / 70 - (x % 14 === 0 ? 0.12 : 0));
    art(put, 31, 0, ["....k....", "..OOOOO..", ".OOOOOOO.", "...WWW..."], { k: "#4a3a4a", O: "#4fae8c", W: "#fff6d8" });
    const wheel = (cx, cy, r) => {
      disc(cx, cy, r, (x, y, d) => put(x, y, RIND, d > r - 1.6 ? 0.15 : x + y < cx + cy - r * 0.5 ? 0.99 : 0.7));
      for (const [a, b, q] of [[-0.35, -0.2, 0.22], [0.3, 0.25, 0.26], [0.25, -0.45, 0.16], [-0.2, 0.45, 0.17]])
        disc(cx + a * r, cy + b * r, q * r, (x, y) => put(x, y, RIND, x + y < cx + cy + (a + b) * r ? 0.1 : 0.4));
    };
    for (const y of SHELVES) area(put, 0, y, w, y + 2, INSIDE.wood, (x, j) => j === y ? 0.99 : j === y + 1 ? 0.5 : 0.1);
    for (const [x, y, r] of [[11, 27.5, 7.5], [30, 28, 7], [62, 27, 8], [9, 11, 5]]) wheel(x, y, r);
    for (const [x, y, n] of [[42, 34, 11], [58, 15, 10]]) for (let i = 0; i < n; i++)
      area(put, x + i, y - Math.floor((n - i) * 0.8), x + i, y, RIND, (q, j) => j === y - Math.floor((n - i) * 0.8) ? 0.99 : (q * 5 + j * 3) % 11 === 0 ? 0.1 : 0.6);      // trójkąty sera
  }

  // ---------- poszycie: obrazy na kilka klocków ----------
  // up = dwa górne rzędy klocków, mid = dwa pod nimi, low = najniższy; nazwa → [szerokość w klockach, malarz]
  const MASCOT = [
    "h...........h", "hh.........hh", ".hWWWWWWWNNh.", "eeWWWWWNNNNee", "eeWWWWWNNNNee", "..WkkWWWkkN..", "..WkkWWWkkN..", "..WWWWWWWNN..", "..PPPPPPPPP..", ".PPPPPPPPPPP.", ".PPnPPPPPnPP.",
    ".PPPPPPPPPPP.", "..PPPmmmPPP.."
  ], MASCOT_INK = { h: "#ffcf3f", W: "#ffffff", N: "#2a2f52", e: "#f3aeb2", k: "#151a30", P: "#f7b6b2", n: "#b06a74", m: "#c9707c" };
  const { EMBLEM, STRAW, ALGAE, GLAZE, RIND } = brush.ramps({
    EMBLEM: ["#16305f", "#2f7fd6", "#8fd8ff"], STRAW: ["#a8792c", "#cb9a3c", "#e6c25a", "#f7dd86"], ALGAE: ["#1a5f4c", "#27805c", "#3fa86c", "#74d08a", "#c4f5b8"], GLAZE: ["#2c4a63", "#7fb0c8", "#e2f6ff"],
    RIND: ["#b06f12", "#dc9a22", "#ffc93c", "#ffe38a"],
  });
  const PLATES = {
    up: {
      jetUpA: [2, (t) => { panel(t, 1, 11, 62, 45, { bolts: true }); stencil(t, "MUUU", 9, 21, 2); }],
      jetUpB: [3, (t) => { panel(t, 1, 11, 58, 45, { marks: 1.3 }); panel(t, 61, 11, 94, 45, { bolts: true, marks: 0 }); slats(t, 68, 18, 87, 4); }],
      jetUpE: [2, (t) => {                                                                          // uchwyt i dwie lampki
        panel(t, 1, 11, 46, 45, { marks: 0.6 }); handrail(t, 9, 38, 26); panel(t, 49, 11, 62, 45, { v: 0.57, marks: 0 });
        for (const y of [21, 35]) {
          disc(56, y, 4.5, (i, j) => t.put(i, j, C.hull, i + j < 55 + y ? 0.99 : 0.4).raise(i, j, i, j, 3)); disc(56, y, 2.8, (i, j) => t.put(i, j, INSIDE.cosy, i + j < 56 + y ? 0.75 : 0.95));
        }
      }],
      jetUpC: [2, (t) => {                                                                          // kratka wentylatora: skrzydła za nią kręcą się naprawdę
        panel(t, 1, 11, 62, 45, { bolts: true, marks: 0 });
        disc(32, 28.5, 15, (x, y, d) => t.put(x, y, C.hull, x + y < 50 ? 0.95 : 0.5).raise(x, y, x, y, 4));
        disc(32, 28.5, 12, (x, y, d) => { t.put(x, y, C.keel, d > 10.6 ? 0.2 : 0.05); t.out[y * t.W + x] = 0; });
        for (const k of [-6, 0, 6]) for (const [x0, y0, x1, y1] of [[20, 28 + k, 43, 28 + k], [31 + k, 17, 31 + k, 40]]) { t.rect(x0, y0, x1, y1, C.hull, 0.7); t.raise(x0, y0, x1, y1, 3); }
        disc(32, 28.5, 3, (x, y) => t.put(x, y, C.orange, x + y < 60 ? 0.9 : 0.5).raise(x, y, x, y, 4));
      }],
      jetUpD: [3, (t) => {                                                                          // wlew tlenu i strzałka dla załogi
        panel(t, 1, 11, 30, 45, { v: 0.57, marks: 0 });
        disc(16, 23, 9, (x, y) => t.put(x, y, C.yellow, x + y < 38 ? 0.8 : 0.4).raise(x, y, x, y, 4));
        disc(16, 23, 6, (x, y) => t.put(x, y, C.keel, x + y < 37 ? 0.8 : 0.5).raise(x, y, x, y, 5)); t.rect(12, 22, 19, 23, C.gap, 0.3); stencil(t, "TLEN", 5, 35);
        panel(t, 33, 11, 94, 45, { bolts: true });
      }],
      jetName: [6, (t) => { panel(t, 1, 11, 190, 45, { bolts: true, marks: 0.2 }); brush.text(t, "MLECZNA DROGA", 19, 22, C.navy, { k: 2, v: 0.5 }); }],
    },
    mid: {
      jetCow: [3, (t) => {                                                                          // godło stacji: krowa nad planetą, po bokach skrzydła
        panel(t, 1, 1, 94, 61, { bolts: true, marks: 0.4 });
        for (const s of [-1, 1]) [[44, 19], [40, 27], [34, 35]].forEach(([far, y], i) => {
          const a = 48 + s * 20, e = 48 + s * far;
          t.rect(Math.min(a, e), y, Math.max(a, e), y + 5, C.yellow, (x, j) => j === y ? 0.99 : j === y + 5 ? 0.1 : 0.62); t.raise(Math.min(a, e), y, Math.max(a, e), y + 5, 3 - i);
        });
        disc(48, 31, 28, (x, y) => t.put(x, y, C.deck, x + y < 72 ? 0.99 : 0.35).raise(x, y, x, y, 4)); disc(48, 31, 26, (x, y) => t.put(x, y, C.orange, x + y < 66 ? 0.9 : x + y > 92 ? 0.3 : 0.6));
        disc(48, 31, 21, (x, y, d) => t.put(x, y, d > 20 ? C.navy : EMBLEM, d > 20 ? 0.1 : Math.hypot(x - 48, y - 72) < 34 ? 0.99 : Math.hypot(x - 48, y - 72) < 36 ? 0.7 : 0.1));
        for (const [x, y] of [[33, 20], [62, 18], [30, 31], [65, 29], [47, 13]]) t.put(x, y, C.cyan, 0.99);
        MASCOT.forEach((row, j) => [...row].forEach((ch, i) => { if (MASCOT_INK[ch]) t.rect(35 + i * 2, 19 + j * 2, 36 + i * 2, 20 + j * 2, [MASCOT_INK[ch]], 0); }));
      }],
      jetCargo: [2, (t) => {                                                                        // luk z sianem: pomarańczowa roleta podniesiona do połowy
        panel(t, 1, 1, 62, 61, { marks: 0 }); t.rect(5, 5, 58, 53, C.keel, (x, y) => x === 5 || y === 5 ? 0.99 : x === 58 || y === 53 ? 0.1 : 0.6); t.raise(5, 5, 58, 53, 4);
        t.rect(8, 8, 55, 50, C.gap, 0.2); t.rect(8, 8, 55, 25, C.orange, (x, y) => y % 6 === 2 ? 0.95 : y % 6 === 1 ? 0.2 : 0.6); t.rect(8, 23, 55, 25, C.yellow, (x, y) => (x + y) % 8 < 4 ? 0.7 : 0.05);
        t.raise(8, 8, 55, 50, 0); t.raise(8, 8, 55, 25, 2); brush.text(t, "SIANO", 18, 12, C.navy, { v: 0.1 });
        for (const [x0, y0, x1, y1] of [[10, 36, 31, 50], [33, 34, 54, 50], [18, 28, 41, 35]]) {
          t.rect(x0, y0, x1, y1, STRAW, (x, y) => (x === x0 || y === y0 ? 0.25 : 0) + 0.45 + (brush.grain(t, x, y, 6, 11, 1) - 0.5) * 0.9); t.raise(x0, y0, x1, y1, 3);
          for (const x of [x0 + 6, x1 - 7]) t.rect(x, y0, x + 1, y1, C.orange, 0.3);
        }
        for (let i = 0; i < 16; i++) {
          const x = 9 + i * 3 + Math.floor(t.rand() * 2), y = 49 + Math.floor(t.rand() * 3), l = 3 + Math.floor(t.rand() * 5); t.rect(x, y, x, y + l, STRAW, i % 3 ? 0.9 : 0.5);
        }
      }],
      jetAlgae: [2, (t) => {                                                                        // trzy szklane rury z zielonymi glonami, z nich jest tlen
        panel(t, 1, 1, 62, 61, { bolts: true, marks: 0 }); t.rect(6, 7, 57, 55, C.gap, (x, y) => x === 6 || y === 7 ? 0.1 : 0.45);
        for (const [i, top] of [14, 18, 12].entries()) {
          const x0 = 8 + i * 17;
          for (let y = 12; y < 50; y++) for (let x = 0; x < 14; x++)
            t.put(x0 + x, y, y < top ? GLAZE : ALGAE, y === top ? 0.99 : [0.2, 0.45, 0.6, 0.95, 0.95, 0.6, 0.6, 0.45, 0.45, 0.45, 0.3, 0.3, 0.15, 0.1][x] - (y > top ? (y - top) * 0.006 : 0));
          for (const y of [8, 49]) { t.rect(x0 - 1, y, x0 + 14, y + 5, C.keel, (x, j) => j === y ? 0.99 : x > x0 + 10 ? 0.35 : 0.7); t.raise(x0 - 1, y, x0 + 14, y + 5, 6); }
          t.raise(x0, 14, x0 + 13, 48, 3); t.raise(x0 + 3, 14, x0 + 9, 48, 4);
        }
      }],
      jetCheese: [3, (t) => windowOf(t, cheese)],
      jetCalm2: [2, (t) => {
        panel(t, 1, 1, 62, 38, { marks: 1.2 }); panel(t, 1, 41, 40, 61, { marks: 0 }); panel(t, 43, 41, 62, 61, { v: 0.57, marks: 0 });
        slats(t, 7, 46, 34, 3, 4); disc(53, 51, 5, (x, y) => t.put(x, y, C.keel, x + y < 103 ? 0.85 : 0.35).raise(x, y, x, y, 4));
      }],
      jetVent: [2, (t) => {                                                                         // kratka i zawór na rurze
        panel(t, 1, 1, 62, 61, { bolts: true, marks: 0 }); t.rect(8, 9, 40, 45, C.gap, 0.2); slats(t, 9, 10, 39, 7);
        t.rect(46, 9, 53, 55, C.keel, (x) => [0.5, 0.8, 0.95, 0.8, 0.65, 0.5, 0.35, 0.2][x - 46]); t.raise(46, 9, 53, 55, 4);
        for (const y of [9, 24, 52]) { t.rect(45, y, 54, y + 3, C.keel, (x, j) => j === y ? 0.99 : 0.55); t.raise(45, y, 54, y + 3, 5); }
        disc(50, 38, 6.5, (x, y, d) => { if (d > 4 || Math.abs(x - 49.5) < 1 || Math.abs(y - 37.5) < 1) t.put(x, y, C.orange, x + y < 87 ? 0.9 : 0.4).raise(x, y, x, y, 7); });
      }],
      jetHatch: [2, (t) => {                                                                        // właz z kołem
        panel(t, 1, 1, 62, 61, { marks: 0 });
        for (let y = 2; y < 61; y++) for (let x = 2; x < 62; x++) if (Math.min(x - 2, 61 - x) + Math.min(y - 2, 60 - y) < 13) {      // pasy w rogach, skośnie do środka
          const dark = (x < 32 !== y < 32 ? x + y : x - y + 60) % 10 < 5; t.put(x, y, dark ? C.navy : C.yellow, dark ? 0.2 : 0.6);
        }
        disc(32, 31, 26, (x, y) => t.put(x, y, C.hull, x + y < 44 ? 0.99 : x + y > 82 ? 0.45 : 0.82).raise(x, y, x, y, 4));
        disc(32, 31, 21, (x, y) => t.put(x, y, C.gap, 0.3)); disc(32, 31, 20, (x, y) => t.put(x, y, C.hull, x + y < 42 ? 0.57 : 0.69));
        for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; bolt(t, Math.round(31 + Math.cos(a) * 23), Math.round(30 + Math.sin(a) * 23)); }
        disc(32, 31, 4, (x, y) => t.put(x, y, C.keel, x + y < 62 ? 0.8 : 0.4).raise(x, y, x, y, 3));      // koło, które na nim siedzi, się kręci
      }],
      jetBunk: [3, (t) => windowOf(t, bunk)], jetKitchen: [3, (t) => windowOf(t, kitchen)], jetPlants: [3, (t) => windowOf(t, plants)], jetCat: [2, (t) => windowOf(t, nook)],
    },
    low: {
      jetKeel: [5, (t) => { keel(t); clamps(t, [12, 64, 116]); t.rect(134, 13, 139, 16, C.orange, (x, y) => y === 13 ? 0.9 : 0.5); }],
      jetMeter: [3, (t) => {                                                                        // ta sama rura ze skrzynką, zegarem i odnogą
        keel(t); clamps(t, [8, 76]);
        t.rect(30, 4, 53, 25, C.keel, (x, y) => x === 30 || y === 4 ? 0.95 : x === 53 || y === 25 ? 0.2 : 0.55); t.raise(30, 4, 53, 25, 6);
        disc(42, 13, 6, (x, y, d) => t.put(x, y, d > 4.6 ? C.keel : INSIDE.linen, d > 4.6 ? 0.1 : 0.5)); t.rect(35, 22, 48, 22, C.gap, 0.2);      // wskazówka zegara drży naprawdę
      }],
      // światło na dnie szybu
      jetSill: [3, (t) => {
        keel(t, false); if (t.out) t.out.fill(0, 0, 8 * t.W); t.rect(8, 9, 87, 22, C.gap, 0.3);
        t.rect(10, 13, 85, 18, C.cyan, (x, y) => x % 13 === 11 ? 0.05 : y === 13 || y === 18 ? 0.45 : 0.9);
      }],
    },
  };
  const clamps = (t, list) => { for (const x of list) { t.rect(x, 8, x + 5, 21, C.keel, (i, j) => (i === x ? 0.99 : i > x + 3 ? 0.4 : 0.75) - (j > 16 ? 0.25 : 0)); t.raise(x, 8, x + 5, 21, 6); } };
  // dolny pas: ciemne blachy, przez nie rura
  function keel(t, pipe = true) {
    t.fill(C.keel, (x, y) => y === 0 ? 0.05 : y < 3 ? 0.68 : y > 27 ? 0.18 : x % 40 === 39 ? 0.1 : x % 40 === 0 ? 0.55 : 0.42); t.raise(0, 1, t.W - 1, 27, 2);
    for (let x = 4; x < t.W; x += 20) bolt(t, x, 24, C.keel);
    if (pipe) { t.rect(0, 10, t.W - 1, 19, C.keel, (x, y) => [0.8, 0.95, 0.95, 0.8, 0.7, 0.6, 0.5, 0.4, 0.25, 0.12][y - 10]); t.raise(0, 10, t.W - 1, 18, 5); }
  }
  const TILES = {};                                                // nazwa obrazu → nazwy klocków [wiersz od góry][kolumna]
  const HIGH = { up: 2, mid: 2, low: 1 };
  const whole = (band, draw) => (t) => { if (band === "up") { t.fill(C.gap, 0.4); belt(t); } draw(t); };
  for (const band in PLATES) for (const [name, [w, draw]] of Object.entries(PLATES[band])) TILES[name] = mural(name, w, HIGH[band], whole(band, draw));

  // Które obrazy wiszą na której kolumnie; między nimi są szyby (kolumny 4-6, 13-15, 23-25, 34-36)
  const HANG = {
    up:  [
      [-4, "jetUpE"], [-2, "jetUpB"], [1, "jetUpD"], [7, "jetUpE"], [9, "jetUpC"], [11, "jetUpA"], [16, "jetUpB"], [19, "jetUpE"], [21, "jetUpA"], [26, "jetName"], [32, "jetUpC"],
      [37, "jetUpA"], [39, "jetUpD"], [42, "jetUpC"], [44, "jetUpB"], [47, "jetUpE"], [49, "jetUpD"], [52, "jetUpA"]
    ],
    mid: [
      [-4, "jetCalm2"], [-2, "jetVent"], [0, "jetHatch"], [2, "jetCalm2"], [7, "jetBunk"], [10, "jetCow"], [16, "jetCalm2"], [18, "jetKitchen"], [21, "jetVent"], [26, "jetAlgae"], [28, "jetCat"],
      [30, "jetCargo"], [32, "jetCalm2"], [37, "jetVent"], [39, "jetPlants"], [42, "jetCheese"], [45, "jetHatch"], [47, "jetCalm2"], [49, "jetVent"], [51, "jetCalm2"]
    ],
    low: [[0, "jetMeter"], [4, "jetSill"], [13, "jetSill"], [18, "jetMeter"], [23, "jetSill"], [30, "jetMeter"], [34, "jetSill"], [43, "jetMeter"]],
  };
  const FRONT = new Map(), key = (c, deep) => c * 8 + deep;           // deep = który klocek od wierzchu gruntu
  for (const [band, from] of [["up", 0], ["mid", 2], ["low", 4]]) for (const [c, name] of HANG[band]) TILES[name].forEach((row, j) => row.forEach((id, i) => FRONT.set(key(c + i, from + j), id)));
  variants("jetPlate", 2).forEach((id) => paint(id, (t) => { t.fill(C.gap, 0.4); panel(t, 1, 1, 30, 30); }, FLAT));

  // ---------- pokład, szyb, wnętrze ----------
  paint("jetLip", (t) => {                                         // wiersze od góry: listwa brzegu, cień pod nią, światło
    t.fill(C.deck, (x, y) => (y < 4 ? 0.99 : y < 6 ? 0.75 : 0.45) - (x === 0 ? 0.2 : 0));
    t.rect(0, 8, N - 1, 9, C.gap, 0.5); t.rect(0, 10, N - 1, 12, C.cyan, 0.7);
  }, FLAT);
  variants("jetDeck", 2).forEach((id, i) => paint(id, (t) => {
    t.fill(C.deck, (x, y) => 0.88 - (x === 0 ? 0.3 : 0) - (y === 0 ? 0.2 : 0)); if (i) t.rect(4, 6, 27, 24, C.deck, (x, y) => (x + y * 2) % 6 < 2 ? 0.7 : 0.88);
  }, FLAT));
  for (const [id, from] of [["jetDeckL", 0], ["jetDeckR", 20]]) paint(id, (t) => {
    t.fill(C.deck, 0.88); t.rect(from, 0, from + 11, N - 1, C.yellow, 0.6);
    for (let y = 0; y < N; y++) for (let x = from; x < from + 12; x++) if ((x + Math.floor(y / 3)) % 8 < 4) t.put(x, y, C.navy, 0.2);
  }, FLAT);
  paint("jetTrack", (t) => { t.fill(C.deck, (x, y) => (y > 5 && y < 10) || (y > 20 && y < 25) ? 0.05 : y >= 10 && y <= 20 ? 0.2 : 0.38); }, FLAT);
  paint("jetBack", (t) => { t.fill(C.deck, (x, y) => 0.22 - (x === 0 ? 0.2 : 0)); }, FLAT);
  paint("jetHay", (t) => { t.fill(["#a8792c", "#cb9a3c", "#e6c25a", "#f7dd86"], (x, y) => 0.5 + (brush.grain(t, x, y, 7, 16, 1) - 0.5) * 0.9 + (brush.grain(t, y, x, 9, 13, 2) - 0.5) * 0.5); }, FLAT);
  paint("jetGrate", (t) => { t.fill(C.keel, (x, y) => y % 8 < 3 ? 0.2 : 0.75); }, FLAT);
  // ściana szybu: poziome żebra i pionowy kanał z dwoma kablami
  variants("jetShaft", 2).forEach((id, i) => paint(id, (t) => {
    t.fill(C.keel, (x, y) => y % 16 === 0 ? 0.1 : y % 16 === 1 ? 0.7 : y % 16 === 15 ? 0.3 : 0.42);
    if (i) return; t.rect(12, 0, 21, N - 1, C.gap, 0.4); t.rect(14, 0, 15, N - 1, ["#2b4f9e", "#4a78cc"], (x) => x === 14 ? 0.9 : 0.1);
    t.rect(18, 0, 19, N - 1, ["#6d7a95", "#aab6c8"], (x) => x === 18 ? 0.9 : 0.1); t.rect(11, 20, 22, 23, C.keel, (x, y) => y === 20 ? 0.9 : 0.55);
  }, FLAT));
  // Pod blachą: zmięta złota folia, przez nią rury, kable albo żebro kadłuba
  const wire = (t, y, ramp) => {
    for (let x = 0; x < N; x++) { const d = Math.round(Math.sin((x / N + y / 9) * Math.PI * 2) * 1.4); t.put(x, y + d, ramp, 0.9).put(x, y + d + 1, ramp, 0.4); t.add(x, y + d + 2, -0.25); }
  };
  const INSIDES = [
    () => {},
    (t) => { wire(t, 9, ["#22408a", "#4a80dc"]); wire(t, 13, ["#8e9ab1", "#e9eef4"]); wire(t, 17, ["#9a6a10", "#ffcf3f"]); t.rect(20, 6, 23, 21, C.keel, (x, y) => x === 20 || y === 6 ? 0.9 : 0.5); },
    (t) => {
      t.rect(8, 0, 16, N - 1, C.hull, (x) => [0.5, 0.8, 0.95, 0.95, 0.8, 0.65, 0.5, 0.35, 0.2][x - 8]); t.rect(7, 12, 17, 16, C.hull, (x, y) => y === 12 ? 0.95 : y === 16 ? 0.2 : 0.6);
      t.rect(17, 0, 18, N - 1, C.foil, 0.1);
    },
    (t) => {
      t.rect(0, 19, N - 1, 27, C.keel, (x, y) => y === 19 ? 0.95 : y === 27 ? 0.15 : 0.55);
      for (const x of [4, 14, 24]) disc(x + 1, 23, 3, (i, j) => t.put(i, j, C.gap, i + j < x + 23 ? 0 : 0.5));
    },
  ];
  // pikowana mata: skośna kratka szwów, każda poduszka jaśniejsza od strony słońca, na niej zagniecenia
  const quilt = (t) => t.fill(C.foil, (x, y) => {
    const a = (x + y) % 16, b = ((x - y) % 16 + 16) % 16;
    if (!a || !b) return 0.08;
    return 0.74 - a * 0.034 + (a < 3 ? 0.14 : 0) - (a > 13 ? 0.12 : 0) + (brush.grain(t, x, y, 5, 4, 1) - 0.5) * 0.3;
  });
  variants("jetFoil", 4).forEach((id, i) => paint(id, (t) => { quilt(t); INSIDES[i](t); }, FLAT));
  // tuż pod pokładem: przekrój blachy i jej żebro, dopiero niżej mata
  variants("jetCut", 2).forEach((id, i) => paint(id, (t) => {
    quilt(t); if (i) wire(t, 21, ["#22408a", "#4a80dc"]);
    t.rect(0, 0, N - 1, 6, C.hull, (x, y) => y === 0 ? 0.99 : y < 4 ? 0.8 : y === 4 ? 0.45 : 0.2); t.rect(0, 7, N - 1, 8, C.gap, 0.3);
    t.rect(12, 7, 18, 12, C.hull, (x, y) => x === 12 ? 0.8 : y === 12 ? 0.2 : 0.5);
  }, FLAT));
  // Ściana klocka w najniższym rzędzie, widać ją dopiero po wyrąbaniu dziury na wylot: na folię pada z dołu błękit planety, na brzegu te same
  // żółto-czarne pasy co przy szybach
  const EDGE = 8;                                                  // tyle pikseli mają pasy
  paint("jetTorn", (t) => {
    quilt(t); const from = N - EDGE - 2, blue = ["#28508e", "#4a86cc", "#86c2f4", "#c8ecff"];
    for (let y = 6; y < from; y++) for (let x = 0; x < N; x++) if (y > 9 + ((x * 5 + y * 3) % 7)) t.put(x, y, blue, t.v[y * N + x]);
    t.rect(0, from - 1, N - 1, from - 1, C.gap, 0.2); t.rect(0, from, N - 1, from + EDGE - 1, C.yellow, (x, y) => y === from ? 0.99 : 0.6);
    for (let y = from; y < from + EDGE; y++) for (let x = 0; x < N; x++) if ((x + y) % 8 < 4) t.put(x, y, C.navy, 0.2);
    t.rect(0, N - 2, N - 1, N - 1, C.deck, (x, y) => hash(x >> 1, 3, 5) < 0.6 ? 0.99 : 0.3);
  }, FLAT);
  // platformy: jeden moduł na trzy klocki, A z okienkami, B z kratką i uchwytem, C w krowie łaty
  const PODS = {
    jetPodA: (t) => {
      panel(t, 1, 11, 94, 30, { corner: 4, marks: 0 }); t.rect(2, 26, 93, 28, C.orange, (x, y) => y === 28 ? 0.3 : 0.6);
      for (const x of [16, 48, 80]) {
        disc(x, 19, 5.5, (i, j) => t.put(i, j, C.hull, i + j < x + 17 ? 0.99 : 0.4).raise(i, j, i, j, 4)); disc(x, 19, 3.6, (i, j) => t.put(i, j, INSIDE.cosy, i + j < x + 18 ? 0.72 : 0.92));
      }
    },
    jetPodB: (t) => {
      panel(t, 1, 11, 62, 30, { corner: 4, marks: 0.6 }); panel(t, 65, 11, 94, 30, { corner: 3, v: 0.57, marks: 0 }); t.rect(2, 26, 61, 28, C.orange, (x, y) => y === 28 ? 0.3 : 0.6);
      handrail(t, 14, 46, 17); slats(t, 70, 15, 89, 3, 4);
    },
    jetPodC: (t) => {                                              // biała w krowie łaty, z iluminatorem
      panel(t, 1, 11, 94, 30, { corner: 4, v: 0.95, marks: 0 }); t.rect(2, 26, 93, 28, C.orange, (x, y) => y === 28 ? 0.3 : 0.6);
      const spot = (x, y) => [[13, 14, 9, 5], [21, 19, 6, 4], [36, 24, 5, 3], [66, 13, 8, 4], [73, 18, 7, 5], [88, 23, 5, 4]]
        .some(([a, b, rx, ry]) => ((x - a) / rx) ** 2 + ((y - b) / ry) ** 2 + (VX.noise(x * 0.3, y * 0.3, 5) - 0.5) * 0.6 < 1);
      for (let y = 12; y < 26; y++) for (let x = 3; x < 93; x++) if (spot(x, y)) t.put(x, y, C.keel, spot(x, y - 1) ? 0.12 : 0.35);
      disc(48, 19, 6.5, (i, j) => t.put(i, j, C.yellow, i + j < 65 ? 0.95 : 0.35).raise(i, j, i, j, 4)); disc(48, 19, 4.4, (i, j) => t.put(i, j, INSIDE.dusk, i + j < 64 ? 0.95 : 0.55));
    },
  };
  const POD = Object.fromEntries(Object.entries(PODS).map(([name, draw]) => [name, mural(name, 3, 1, (t) => { t.fill(C.gap, 0.4); draw(t); })[0]]));
  paint("jetPodSide", (t) => {
    t.fill(C.gap, 0.4); panel(t, 1, 11, 30, 30, { corner: 4, v: 0.57, marks: 0 }); disc(16, 20, 6, (x, y) => t.put(x, y, C.keel, x + y < 35 ? 0.85 : 0.3));
    disc(16, 20, 4, (x, y) => t.put(x, y, C.gap, 0.4));
  }, FLAT);

  // Uszkodzona blacha, trzy stopnie: wgniecenie, rozdarcie z jasnymi, wywiniętymi brzegami, dziura, w której widać folię i kable.
  // Rozdarcia biegną zawsze od tego samego miejsca i coraz dalej; [stopień, punkty łamanej]
  const TEARS = [
    [0, [[10, 9], [15, 12], [20, 10]]], [1, [[10, 9], [6, 11], [3, 8]]], [1, [[15, 12], [17, 18], [14, 23], [16, 26]]], [1, [[20, 10], [26, 12]]], [2, [[26, 12], [29, 8], [31, 9]]],
    [2, [[3, 8], [0, 10]]], [2, [[16, 26], [13, 31]]], [2, [[17, 18], [23, 21], [27, 27], [31, 28]]], [2, [[15, 12], [17, 5], [15, 0]]]
  ];
  const toLine = (x, y, [ax, ay], [bx, by]) => {
    const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * k, y - ay - dy * k);
  };
  function damage(t, stage, wide) {
    t.clear();
    const torn = (x, y) => TEARS.some(([from, line]) => from <= stage && line.slice(1).some((to, i) => toLine(x, y, line[i], to) < (stage - from) * 0.45 + 0.75 + wide));
    const gap = (x, y) => torn(x, y) || (stage > 0 && Math.hypot(x - 15.5, (y - 12) * 1.15) < stage * 2.6 - 0.4);
    const dent = 6 + stage * 1.5;                                  // wgniecenie: cień od strony słońca, światło po drugiej
    for (let a = 0; a < 64; a++) {
      const u = Math.cos(a / 32 * Math.PI), v = Math.sin(a / 32 * Math.PI), x = Math.round(15.5 + u * dent * 1.25), y = Math.round(12 + v * dent), l = u + v;
      if (Math.abs(l) > 0.5) {
        t.put(x, y, l < 0 ? C.hull : C.deck, l < 0 ? 0.2 : 0.99); if (Math.abs(l) > 1.1) t.put(x - Math.sign(l), y - Math.sign(l), l < 0 ? C.hull : C.deck, l < 0 ? 0.35 : 0.8);
      }
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (gap(x, y)) { const deep = gap(x - 1, y - 1) && gap(x + 1, y + 1) && gap(x + 1, y - 1); t.put(x, y, deep && stage ? C.foil : C.gap, deep ? 0.15 + VX.noise(x * 0.6, y * 0.6, 7) * 0.6 : 0.1); }
      else if (gap(x - 1, y - 1) || gap(x, y - 1)) t.put(x, y, C.deck, 0.99); else if (gap(x + 1, y + 1)) t.put(x, y, C.hull, 0.25);
    }
    if (stage === 2) for (const [x, y, ink] of [[13, 11, "#5b8be0"], [15, 13, "#ffcf3f"], [18, 11, "#e9eef4"]]) t.rect(x, y, x, y + 3, [ink], 0);
  }
  for (const stage of [0, 1, 2]) { paint("jetCrack" + stage, (t) => damage(t, stage, 0), FLAT); paint("jetCrackTop" + stage, (t) => damage(t, stage, 0.6), FLAT); }

  paint("jetPaint", (t) => t.fill(["#f1f1f1", "#ffffff"], (x, y) => brush.grain(t, x, y, 4, 13, 1) < 0.3 ? 0.2 : 0.8), FLAT);      // jednobarwne rzeczy: kolor daje tint
  paint("jetGlow", (t) => t.fill(["#ffffff"], 0), FLAT);
  // ten sam obrazek, który jest na przycisku plecaka (game/icons.js), dwa razy większy
  paint("jetKey", (t) => {
    t.fill(C.navy, 0.2); const { SIZE, maps, colors } = Icons;
    maps.jet.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") t.rect(x * N / SIZE, y * N / SIZE, (x + 1) * N / SIZE - 1, (y + 1) * N / SIZE - 1, [colors[ch]], 0); }));
  }, FLAT);
  // znak drogi do portalu: wir i strzałki
  paint("jetSign", (t) => {
    t.fill(C.navy, (x, y) => y === 0 || y === 17 ? 0.99 : 0.2);
    disc(8, 9, 6.4, (x, y, d) => { const k = (Math.atan2(y - 8.5, x - 7.5) / 6.283 * 2 + d / 5 + 4) % 1; t.put(x, y, ["#5a20c4", "#8638f2", "#b35dff", "#f0d8ff"], k < 0.3 ? 0.9 : k < 0.6 ? 0.6 : 0.2); });
    for (const x of [17, 24]) for (let i = 0; i < 6; i++) for (const y of [8 - (5 - i), 9 + (5 - i)]) t.rect(x + i - 1, y, x + i, y, C.cyan, 0.7);
  }, FLAT);

  // ---------- obrazki scenografii ----------
  // poszycie dalszych modułów: płyty różnej wielkości na 3 × 3 klocki
  const SKIN = mural("jetSkin", 3, 3, (t) => {
    t.fill(C.gap, 0.4);
    for (const [x0, y0, x1, y1, v, bolts] of [
      [1, 1, 61, 46, 0.69, true], [64, 1, 94, 28, 0.57], [64, 31, 94, 78, 0.69], [1, 49, 28, 94, 0.6], [31, 49, 61, 70, 0.69], [31, 73, 61, 94, 0.57], [64, 81, 94, 94, 0.69]
    ]) panel(t, x0, y0, x1, y1, { v, bolts, out: 0, marks: 0.7 });
    emboss(t, 70, 38, 88, 71); slats(t, 37, 54, 55, 3, 4);
  });
  // walce: szwy biegną tylko dookoła
  paint("jetBand", (t) => t.fill(C.hull, (x, y) => y === 0 ? 0.3 : y === 1 ? 0.95 : y === 16 ? 0.55 : 0.8 + (brush.grain(t, x, y, 9, 2, 1) < 0.25 ? -STEP : 0)), FLAT);
  paint("jetFins", (t) => t.fill(C.hull, (x, y) => x % 8 === 0 ? 0.3 : x % 8 === 1 ? 0.99 : y === 0 || y === 31 ? 0.45 : 0.82), FLAT);
  paint("jetCells", (t) => t.fill(["#172a66", "#22408a", "#3158b0", "#4d7bd2", "#8fb2ea"], (x, y) => {
    const u = x % 16, v = y % 16; return u === 0 || v === 0 ? 0.95 : u === 8 ? 0.7 : v > 11 ? 0.1 : u + v < 9 ? 0.5 : 0.3;
  }), FLAT);
  // krata: lewa połowa obrazka to jedno przęsło wąskiego masztu, cały obrazek to przęsło szerokiego
  paint("jetTruss", (t) => {
    t.clear(); const bar = (x, y, v) => t.put(x, y, C.deck, v);
    for (let y = 0; y < N; y++) for (const x of [0, 13, 29]) { bar(x, y, 0.95); bar(x + 1, y, 0.7); bar(x + 2, y, 0.35); }
    for (let x = 0; x < N; x++) { bar(x, 0, 0.9); bar(x, 1, 0.4); }
    for (let y = 2; y < N; y++) { const x = Math.round((y - 2) / 30 * 11); bar(2 + x, y, 0.8); bar(3 + x, y, 0.4); const u = Math.round((31 - y) / 30 * 13); bar(15 + u, y, 0.8); bar(16 + u, y, 0.4); }
  }, FLAT);
  paint("jetRock", (t) => {
    const { of, edge } = brush.plates(t, 3, 4, 1.4), tone = Array.from({ length: 12 }, () => t.rand());
    t.fill(
      ["#4a4560", "#5f5a78", "#77728f", "#918da8", "#aeabc0"],
      (x, y) => 0.3 + tone[of[y * N + x]] * 0.4 + (edge[y * N + x] < 1 ? -0.15 : 0) + (of[t.at(x - 1, y - 1)] !== of[y * N + x] ? 0.2 : 0)
    );
  }, FLAT);
  paint("jetGlass", (t) => t.fill(["#a9d8f4", "#e8f8ff"], (x, y) => { const k = (x + y) % 32; return k > 9 && k < 15 || k === 17 ? 0.9 : 0.2; }), FLAT);

  // uprawy w szklarni: wycinki, stoją na dolnej krawędzi
  const LEAFY = INSIDE.leaf, crop = (rows, inks) => (t, x, w, h) => brush.stamp(t, x, N - h, rows, inks), G = { g: "#318244", G: "#6fc45c", l: "#a8e07a", d: "#1f5a34" };
  brush.sheet("jetCropsLow", [
    ["jetLettuce", 11, 7, crop(["...G.lG...", "..GlGGlG..", ".GGlllGGG.", "gGlGllGlGg", "gGGllllGGg", ".gGGGGGGg.", "..gggggg.."], G)],
    ["jetCarrot", 9, 11, crop([".G..G..G.", "..G.G.G..", ".G.GGG.G.", "..GGgGG..", "...gGg...", "...gdg...", "...OOo...", "...OOo...", "....Oo...", "....Oo...", "....o...."],
      { ...G, O: "#ff9f45", o: "#d9702a" })],
    ["jetMelon", 10, 9, crop(["...gG.....", "..G.gG....", "...lGGGd..", "..lGgGGdd.", ".lGgGGgGdd", ".GGgGGgGdd", ".GgGGGgGdd", "..GgGGgdd.", "...ddddd.."], G)],
  ], { lands: LAND });
  brush.sheet("jetCropsTall", [
    ["jetTomato", 10, 24, (t, x, w, h) => {
      for (let y = 0; y < h; y++) {
        t.put(x + 5, N - 1 - y, ["#cfd8e4"], 0); const k = Math.round(2.2 + Math.sin(y * 1.3) * 1.8 - (y > 20 ? 1.5 : 0));
        for (let i = -k; i <= k; i++) if (VX.hash(i, y, 5) < 0.8) t.put(x + 4 + i, N - 1 - y, LEAFY, 0.9 - VX.hash(i, y, 6) * 0.7);
      }
      for (const [a, b] of [[2, 5], [6, 9], [1, 13], [6, 17]]) brush.stamp(t, x + a, N - 1 - b, [".Rr", "Rrr", "rrd"], { R: "#ff8a5c", r: "#e2502a", d: "#a5301f" });
    }],
    ["jetSunny", 11, 27, (t, x, w, h) => {
      for (let y = 0; y < 18; y++) t.put(x + 5, N - 1 - y, LEAFY, y % 3 ? 0.5 : 0.2);
      for (const [a, b] of [[1, 4], [6, 8], [1, 12]]) brush.stamp(t, x + a, N - 1 - b, [".GGl.", "GGGGg", ".ggg."], G);
      brush.stamp(
        t, x, N - h, ["...YyY.Y...", ".Y.YYYYY.Y.", "..YYYYYYYy.", ".YYYoOoYYYy", "YYYoOooOYYy", ".YYOoooOYy.", "YYYoOooOYYy", ".YYYoOoYYy.", "..yYYYYYyy.", ".y.yYYyy.y.", "...y.yy...."],
        { Y: "#ffd445", y: "#e0a02a", O: "#a8662c", o: "#7a4420" }
      );
    }],
    ["jetCorn", 8, 21, (t, x, w, h) => {
      for (let y = 0; y < h; y++) t.put(x + 4, N - 1 - y, LEAFY, 0.4);
      for (let i = 0; i < 6; i++) {
        const y = N - 4 - i * 3, s = i % 2 ? 1 : -1; for (let k = 1; k < 4; k++) t.put(x + 4 + s * k, y - Math.min(k, 2) + (k > 2 ? 1 : 0), LEAFY, 0.85 - k * 0.12);
      }
      brush.stamp(t, x + 4, N - 13, ["Yl", "YY", "YY", "YY", "gY"], { Y: "#ffd445", l: "#fff0a0", g: "#52ad50" });
      brush.stamp(t, x + 2, N - h, ["..s.s", ".s.s.", "..s.."], { s: "#e6c25a" });
    }],
  ], { lands: LAND });

  // ==========================================================================
  //  Grunt (pola opisane w terrain.js)
  // ==========================================================================
  const INK = Object.fromEntries(Object.entries({
    white: "#dfe5ee", grey: "#a9b4c7", steel: "#7b88a2", dark: "#3b4763", black: "#1a2238", brown: "#8a5636", amber: "#cf9226", glass: "#4d86c4", orange: "#f28a2e", yellow: "#ffcf3f",
    blue: "#3f6fd0", cyan: "#5fe6ff", ice: "#c4f7ff", warm: "#ffd98a", straw: "#e6c25a", green: "#52ad50", frost: "#bcd8f4",
    soil: "#6a4a40", navy: "#22315e", sky: "#76a6f0", ginger: "#f59a44", pink: "#f3aeb2", foam: "#d9f7d0",
  }).map(([k, hex]) => [k, VX.dye(hex)]));
  // Pudełka w pikselach od punktu (x, y, z): put(x0, y0, z0, x1, y1, z1, barwa z INK albo skóra, opcje)
  const pixels = (b, x, y, z) => (x0, y0, z0, x1, y1, z1, skin, o = {}) => b.box(
    x + x0 * PX, y + y0 * PX, z + z0 * PX, x + x1 * PX, y + y1 * PX, z + z1 * PX, INK[skin] ? { all: o.glow ? "jetGlow" : "jetPaint", ...o.skin } : skin,
    INK[skin] ? { ...o, tint: INK[skin] } : o
  );
  const HIDE = { back: null, bottom: null }, REAR = -2.5;                  // REAR = tylna ściana szybów
  function ground(g) {
    const { BACK, SIDE, was, pick } = g;
    const outside = (c, z = 0) => z < 0 ? c < 0 || c >= g.cols : c < -1 || c > g.cols;      // tu na gruncie stoją moduły zamykające stację
    function picture(x, y, z, face) {
      const { cols, rows, floorRow } = g, r = rows - 1 - y, covered = was(x, r - 1, z) || (r === floorRow && outside(x, z)), hull = r >= floorRow;
      if (face === "top") {
        if (covered) return pick("jetFoil", 4, x, y, z);
        if (r === rows - 1) return "jetGrate";
        if (!hull) return "jetDeck0";
        if (z === -1) return "jetTrack"; if (z < -1) return "jetBack";
        return !was(x - 1, r) && x > 0 ? "jetDeckL" : !was(x + 1, r) && x < cols - 1 ? "jetDeckR" : "jetDeck" + (x & 1);
      }
      const next = face === "left" ? x - 1 : face === "right" ? x + 1 : x;
      if (next < -SIDE || next >= cols + SIDE) return null;          // koniec gruntu daleko poza kadrem
      if (r === rows - 1 && was(next, r, face === "front" ? z + 1 : z)) return face !== "front" ? "jetTorn" : z === -1 ? null : pick("jetFoil", 4, x, y, z);      // dziura na wylot: bez tylnej ściany
      if (was(next, r, face === "front" ? z + 1 : z)) return r === floorRow ? pick("jetCut", 2, x, y, z) : pick("jetFoil", 4, x, y, z, face === "front" ? 0 : 1);
      if (!hull) return face === "front" ? POD[podOf(x, r)][placeIn(x, r) % 3] : "jetPodSide";
      if (face !== "front") return "jetShaft" + (z & 1);
      const deep = r - floorRow, name = FRONT.get(key(x, deep));
      if (name) return name;
      return deep === 4 ? TILES.jetKeel[0][(x % 5 + 5) % 5] : pick("jetPlate", 2, x, y, z);
    }
    // Który to klocek platformy od lewej i jaki to jej wzór: zależy tylko od rzędu, a rzędy 1 i 5 (nad sobą, w jednym jest diament) mają ten sam
    const placeIn = (c, r) => { let n = 0; while (was(c - 1 - n, r)) n++; return n; }, podOf = (c, r) => r % 4 === 1 ? "jetPodB" : r % 2 ? "jetPodC" : "jetPodA";
    // Brzeg: listwa zaokrąglona w trzech schodkach, pod nią pasek światła. [wiersz od, do, o ile wystaje, świecenie]
    const LIP = [[0, 1, 2, 0], [1, 6, 3, 0], [6, 8, 2.4, 0], [10, 12, 1, 0.9]];
    function edge(b, p, c, y, z, side, openLeft, openRight) {
      const T = y + 1, tint = y ? undefined : [0.62, 0.68, 0.8];          // na dnie szybu ciemniejszy niż na drodze
      for (const [r0, r1, px, glow] of LIP) {
        const out = px * PX, a = c + (glow ? 2 * PX : openLeft ? -out : 0), e = c + 1 - (glow ? 2 * PX : openRight ? -out : 0),
          skin = { all: ["jetLip", 0, 1 - r1 * PX], top: ["jetLip", 0, 1 - 3 * PX], back: null }, o = { glow, tint, ao: [1, 1] };
        if (side === "front") b.box(a, T - r1 * PX, z + 0.5, e, T - r0 * PX, z + 0.5 + out, skin, o);
        else if (side === "left") b.box(c - out, T - r1 * PX, z - 0.5, c, T - r0 * PX, z + 0.5, { ...skin, right: null }, o);
        else b.box(c + 1, T - r1 * PX, z - 0.5, c + 1 + out, T - r0 * PX, z + 0.5, { ...skin, left: null }, o);
      }
    }
    // Spód platformy: ciemna płyta, na końcach dysze z błękitnym żarem, pośrodku lampa albo antena
    function under(b, p, c, y) {
      const r = g.rows - 1 - y, L = !was(c - 1, r), R = !was(c + 1, r), put = pixels(b, c + 0.5, y, 0), o = { ao: [0.8, 0.8] };
      put(L ? -11 : -16, -3, -12, R ? 11 : 16, 0, 12, "dark", o);
      if (L || R) {
        const x = L ? 2 : -2;
        for (const [w, from, to, ink] of [[4, -5, -3, "steel"], [5, -8, -5, "grey"], [6, -11, -8, "grey"]]) {
          put(x - w, from, -w * 0.6, x + w, to, w * 0.6, ink, o); put(x - w * 0.6, from, -w, x + w * 0.6, to, w, ink, o);
        }
        put(x - 4, -12.2, -4, x + 4, -11, 4, "cyan", { glow: 0.9 });
      } else if (podOf(c, r) !== "jetPodB") { put(-6, -5, -6, 6, -3, 6, "grey", o); put(-4, -7, -4, 4, -5, 4, "warm", { glow: 1 }); }
      else { put(-1, -14, -1, 1, -3, 1, "grey", o); put(-5, -9, -1, 5, -8, 1, "grey", o); put(-1.5, -16, -1.5, 1.5, -14, 1.5, "ice", { glow: 1 }); }
    }
    // świeżo wyrąbana dziura: na dnie strzępy blachy, folii i kabli
    function hole(b, p, c, y) {
      const put = pixels(b, c, y, 0), INKS = ["white", "straw", "blue", "white", "straw"];
      for (let i = 0; i < 5; i++) {
        const x = 3 + hash(c, y, i, 92) * 22, z = -13 + hash(c, y, i, 93) * 22, w = 2 + Math.floor(hash(c, y, i, 91) * 4), h = 1 + Math.floor(hash(c, y, i, 94) * 2);
        put(x, 0, z, x + w, h, z + 3, INKS[i], { ao: [1, 0.6], skin: HIDE });
      }
    }
    function still(b, p) {
      const { cols, floorRow, floorY: F } = g;
      for (let c = -SIDE; c < cols + SIDE; c++) for (let z = -1; z >= -BACK; z--) if (was(c, floorRow, z) && !outside(c, z)) {
        if (!was(c - 1, floorRow, z)) edge(b, p, c, F - 1, z, "left"); if (!was(c + 1, floorRow, z)) edge(b, p, c, F - 1, z, "right");
      }
      for (let c = 0, no = 0; c < cols; c++) if (!was(c, floorRow) && was(c - 1, floorRow)) { let n = 1; while (!was(c + n, floorRow)) n++; shaft(b, c, n, F, no++); }
      for (const s of [-1, 1]) ending(b, s, s < 0 ? 0 : cols, F);
      for (let c = 0; c < cols; c++) torn(b, c);
      for (const [kind, x, z, ...more] of ON_DECK) DECK[kind](b, x, F, z, ...more);
    }
    // górny brzeg wylotu dziury wyrąbanej na wylot: pas w żółto-czarne paski i poszarpana blacha; dopóki klocek stoi, wszystko to jest za nim
    function torn(b, c) {
      const put = pixels(b, c, 1, -0.5);
      b.box(c, 1 - (EDGE + 1) * PX, -0.56, c + 1, 1, -0.5, { front: ["jetTorn", 0, 2 * PX], all: null, bottom: "jetPaint" }, { glow: 0.35 });
      for (let i = 0; i < 6; i++) {
        const x = i * 5.3 + hash(c, i, 95) * 3;
        put(x, -EDGE - 2 - hash(c, i, 96) * 4, -2, x + 2 + hash(c, i, 97) * 3, -EDGE, i % 2 ? -0.6 : -0.9, i % 3 ? "steel" : "white", { skin: { top: null, back: null } });
      }
    }
    // Za brzegiem mapy stoi zamknięty moduł; z przodu cofnięty o pół klocka, żeby bohater przy nim był cały widoczny.
    // s = -1 lewy koniec, 1 prawy; part(a, c, ...) liczy x od brzegu mapy na zewnątrz
    function ending(b, s, X, F) {
      const part = (a, c, y0, y1, z0, z1, skin, o) => {
        const x0 = Math.min(X + s * a, X + s * c), x1 = Math.max(X + s * a, X + s * c);
        if (Array.isArray(skin)) clad(b, x0, y0, z0, x1, y1, z1, skin, o); else b.box(x0, y0, z0, x1, y1, z1, skin, o);
      };
      const ink = (name, o) => ({ tint: INK[name], ...o });
      part(0.5, 5, F + 0.35, F + 2.1, -2.5, 0.34, SKIN, { tint: [0.92, 0.95, 1], ao: [1, 0.8] });
      part(0.56, 5, F, F + 0.35, -2.5, 0.28, "jetPaint", ink("dark", { ao: [0.9, 0.7] }));                 // ciemny cokół i ścięty wierzch: bryła nie jest pudłem
      // pokład i jego jasny brzeg biegną dalej pod modułem
      part(1, 5, F - 0.1, F, 0.2, 0.5, { all: null, top: "jetDeck0" }); part(0, 0.6, F - 0.1, F, -1.5, -0.5, { all: null, top: "jetTrack" });
      part(0, 0.6, F - 0.1, F, -2.5, -1.5, { all: null, top: "jetBack" });
      for (let c = 1; c < SIDE; c++) edge(b, null, s < 0 ? -1 - c : g.cols + c, F - 1, 0, "front");
      part(0.62, 5, F + 2.1, F + 2.3, -2.42, 0.24, "jetPaint", ink("grey")); part(0.85, 5, F + 2.3, F + 2.46, -2.25, 0.08, "jetPaint", ink("white"));
      part(0.44, 0.5, F + 1.05, F + 1.35, -2.4, 0.2, "jetPaint", ink("yellow")); part(0.62, 5, F + 0.48, F + 0.66, 0.34, 0.4, "jetPaint", ink("orange"));
      // okrągłe okno ze światłem
      const x = X + s * 1.7, y = F + 1.38;
      drum(b, "z", x, y, 0.56, 0.3, 0.44, "jetPaint", ink("white")); drum(b, "z", x, y, 0.42, 0.4, 0.46, "jetPaint", ink("black"));
      drum(b, "z", x, y, 0.36, 0.42, 0.48, "jetGlow", ink("warm", { glow: 0.85 }));
      part(1.62, 1.78, F + 1.02, F + 1.74, 0.46, 0.5, "jetPaint", ink("white")); for (const u of [3, 3.3, 3.6]) part(u, u + 0.12, F + 0.95, F + 1.8, 0.34, 0.38, "jetPaint", ink("dark"));
    }
    // Szyb serwisowy od kolumny c na n kolumn: tylna ściana, na dole lampa, a nad głową krowy znak: przycisk plecaka i strzałka w górę,
    // bo skokiem trudno stąd wyjść. Bez drabiny: gra nie zna wspinania. no = który z kolei; co drugi jest lustrzany, a każdy ma na ścianie coś innego.
    const GLEAM = [[1.35, 1.95, 2.2], [1.1, 1.4, 1.55], [1, 1.12, 1.2], [1, 1, 1.05]];      // GLEAM: im bliżej lampy na dnie, tym ściana jaśniejsza
    function shaft(b, c, n, F, no) {
      const W = n * N, H = (F - 1) * N, side = pixels(b, c, 1, REAR), o = { ao: [0.9, 0.9], skin: { back: null } }, port = no === 2;
      const put = (x0, y0, z0, x1, y1, z1, ink, more = o) => no % 2 ? side(W - x1, y0, z0, W - x0, y1, z1, ink, more) : side(x0, y0, z0, x1, y1, z1, ink, more);
      for (let i = 0; i < n; i++) for (let y = 1; y < F; y++) {
        if (port && i === 1 && y === 3) continue;                  // tu jest okno na planetę
        b.box(c + i, y, REAR - 0.2, c + i + 1, y + 1, REAR, { front: "jetShaft1" }, { tint: GLEAM[Math.min(3, y - 1)], ao: [0.9, 0.9] });
      }
      put(0, 0, 0, W, 5, 5, "dark"); put(6, 5, 0, W - 6, 8, 3, "ice", { glow: 1 });
      put(3, 23, 0, 51, 59, 2, "steel"); put(4.5, 24.5, 2, 49.5, 57.5, 2.6, "black");
      put(6, 25, 2.6, 38, 57, 3, { front: ["jetKey", 0, 0], all: null }, { glow: 0.85 });      // strzałka obok przycisku podskakuje: jest w LIVING
      ON_WALL[no % ON_WALL.length](put, H, (x, y, r, z0, z1, ink) => drum(b, "z", c + (no % 2 ? W - x : x) * PX, 1 + y * PX, r * PX, REAR + z0 * PX, REAR + z1 * PX, "jetPaint", { tint: INK[ink] }));
    }
    // kable z załomem w dwóch opaskach
    const cables = (put, H, x, list) => {
      list.forEach((ink, i) => { const a = x + i * 4, y = 72 - i * 3; put(a, 8, 0, a + 2, y, 2, ink); put(a, y, 0, a + 5, y + 2, 2, ink); put(a + 3, y + 2, 0, a + 5, H, 2, ink); });
      for (const y of [30, 92]) put(x - 3, y, 0, x + 4 + list.length * 4, y + 4, 4, "steel");
    };
    const pipe = (put, H, x, w, ink) => { put(x, 1, 0, x + w, H, w - 1, ink); for (const y of [16, 60, 104]) put(x - 1, y, 0, x + w + 1, y + 5, w, "grey"); };
    const ON_WALL = [
      (put, H) => { cables(put, H, 62, ["blue", "grey", "orange"]); pipe(put, H, 82, 9, "steel"); },
      (put, H, disc) => {                                          // wentylator
        disc(67, 88, 17, 0, 4, "grey"); disc(67, 88, 14, 3, 5.2, "black"); disc(67, 88, 4, 5, 8, "orange");
        for (const [x, ink] of [[62, "blue"], [66, "orange"]]) put(x, 8, 0, x + 2, 72, 2, ink); put(59, 30, 0, 71, 34, 4, "steel");
      },
      (put, H) => {                                                // okrągłe okno, w nim planeta
        for (let k = -4; k < 4; k++) {
          const w = Math.sqrt(Math.max(0, 14 * 14 - (k < 0 ? k + 1 : k) ** 2 * 16)), y = 80 + k * 4;
          for (const s of [-1, 1]) { const a = 48 + s * w, e = 48 + s * 17; put(Math.min(a, e), y, -4, Math.max(a, e), y + 4, 3, "grey"); }
        }
        for (const y of [62, 95]) put(38, y, -4, 58, y + 3, 4, "white"); for (const x of [30, 63]) put(x, 71, -4, x + 3, 89, 4, "white"); put(47, 66, -3, 49, 94, 0, "steel");
        pipe(put, H, 82, 9, "steel"); cables(put, H, 70, ["orange", "blue"]);
      },
      (put, H, disc) => {                                          // rura z mlekiem ze zbiorników
        pipe(put, H, 64, 17, "white"); for (const [x, y, w, h] of [[66, 28, 8, 12], [72, 34, 7, 14], [65, 76, 9, 9], [70, 82, 9, 13]]) put(x, y, 15.9, x + w, y + h, 16.2, "dark");
        disc(72.5, 63, 7, 16, 19, "orange"); disc(72.5, 63, 4, 18.6, 20.4, "dark"); cables(put, H, 86, ["blue"]);
      },
    ];

    // ---------- drobiazgi na pokładzie: z = -1.25 .. -2.4, bo pasem przed nimi jeżdżą roboty ----------
    // Platformy rzucają cień w prawo i w głąb, na kolumny 6-9, 17-20 i 28-30: jasne rzeczy stoją obok niego
    const ON_DECK = [
      ["sign", 2.7, -1.6], ["rail", 7.4, -2.3, 3], ["cans", 11.4, -2.1], ["hay", 16.8, -1.75], ["lamp", 18.4, -1.5], ["rail", 19.4, -2.3, 3],
      ["rail", 26.4, -2.3, 3], ["lamp", 30, -1.5], ["cans", 32, -2.1], ["lamp", 37.6, -1.5],
    ];
    const DECK = {
      sign(b, x, y, z) {
        const put = pixels(b, x, y, z); put(-2, 0, -2, 2, 16, 2, "steel", { skin: HIDE, ao: [1, 0.6] }); put(-5, 0, -4, 5, 2, 4, "dark", { skin: HIDE });
        put(-18, 15, -3, 18, 36, 1, "white", { skin: { back: null } }); put(-16, 17, 1, 16, 35, 1.4, { front: ["jetSign", 0, 14 * PX] }, { glow: 0.75 });
      },
      rail(b, x, y, z, n) {
        const put = pixels(b, x, y, z), L = 30;
        for (let i = 0; i <= n; i++) { put(i * L - 1.5, 0, -1.5, i * L + 1.5, 21, 1.5, "steel", { skin: HIDE, ao: [1, 0.6] }); put(i * L - 2, 21, -2, i * L + 2, 23, 2, "yellow", { skin: HIDE }); }
        for (const h of [9, 17]) put(0, h, -0.8, n * L, h + 2, 0.8, "grey", { skin: { back: null } });
      },
      // Stalowe bańki z uchwytami na palecie. Szare i ciemniejsze od drogi: biała butelka z niebieskim paskiem to w tej krainie życie
      cans(b, x, y, z) {
        for (const [dx, dz, k] of [[-10, 0, 1], [2, -3, 1.15], [13, 1, 0.9]]) {
          const put = pixels(b, x + dx * PX, y, z + dz * PX), o = { skin: HIDE };
          for (const [w, d] of [[5, 3.4], [3.4, 5]]) {
            put(-w * k, 2, -d * k, w * k, 13 * k, d * k, "steel", { ...o, ao: [1, 0.65] }); put(-w * 0.62 * k, 13 * k, -d * 0.62 * k, w * 0.62 * k, 16 * k, d * 0.62 * k, "dark", o);
            put(-w * 0.86 * k, 16 * k, -d * 0.86 * k, w * 0.86 * k, 18 * k, d * 0.86 * k, "steel", o); put(-w * 0.4 * k, 18 * k, -d * 0.4 * k, w * 0.4 * k, 19.4 * k, d * 0.4 * k, "grey", o);
          }
          for (const s of [-1, 1]) {
            const out = (w) => [s * 5 * k, s * w * k].sort((p, q) => p - q); for (const h of [8, 11.4]) { const [p, q] = out(7.4); put(p, h * k, -0.8, q, (h + 1.2) * k, 0.8, "dark", o); }
            const [p, q] = [s * 6.4 * k, s * 7.6 * k].sort((p, q) => p - q); put(p, 8 * k, -0.8, q, 12.6 * k, 0.8, "dark", o);
          }
        }
        pixels(b, x, y, z)(-18, 0, -8, 21, 2, 8, "dark", { skin: HIDE });
      },
      hay(b, x, y, z) {
        const put = pixels(b, x, y, z), o = { skin: HIDE }; put(-13, 0, -8, 13, 2, 8, "dark", o);
        b.box(x - 11 * PX, y + 2 * PX, z - 7 * PX, x + 11 * PX, y + 16 * PX, z + 7 * PX, { all: "jetHay", ...HIDE }, { ao: [1, 0.7] });
        for (const i of [-6, 4]) put(i, 2, -7.4, i + 2, 16.4, 7.4, "blue", o);
      },
      lamp(b, x, y, z) {
        const put = pixels(b, x, y, z); put(-3, 0, -3, 3, 2, 3, "dark", { skin: HIDE }); put(-1.5, 2, -1.5, 1.5, 11, 1.5, "white", { skin: HIDE, ao: [1, 0.6] });
        put(-2.5, 11, -2.5, 2.5, 15, 2.5, "ice", { glow: 1 }); put(-3, 15, -3, 3, 16.5, 3, "steel");
      },
    };
    return { picture, edge, under, hole, still, lawn: () => true, mass: outside, lift: false, cracks: "jetCrack" };
  }

  // ==========================================================================
  //  Kolce i brama
  // ==========================================================================
  // Szczęki zamykające szyb: dwie zębate płyty na zawiasach trzymają się jego lewego i prawego brzegu i schodzą się pośrodku.
  function clampJaws(b, { n, W, TOP, tooth, brick }) {
    const step = N / 3, ROW = 7.6, dark = { tint: INK.dark, ao: [1, 0.6] }, steel = { tint: INK.steel, ao: [1, 0.7] };
    for (const s of [-1, 1]) {
      const X = (x) => s < 0 ? x : W - x, put = (x0, y0, z0, x1, y1, z1, o) => brick([Math.min(X(x0), X(x1)), y0, z0, Math.max(X(x0), X(x1)), y1, z1], "jetPaint", o), half = W / 2;
      for (const z of [-ROW, ROW]) put(3, 0, z - 2.6, half - 0.6, 4, z + 2.6, dark);
      for (let x = 13; x < half - 6; x += 13) put(x, 0.6, -5, x + 4, 3.2, 5, steel);
      for (const z of [-ROW, ROW]) put(half - 0.6, 0, z + s * 1.2 - 1.2, half + 3, 4, z + s * 1.2 + 1.2, dark);                       // zęby zamka zachodzą na drugą szczękę
      // zawias w żółto-czarne pasy
      put(-1, -9, -14, 5, 3, 14, dark); put(-0.5, -9, 14, 7, 3, 16.6, { tint: INK.yellow, ao: [1, 0.8] });
      for (const y of [-6.5, -1.5]) put(-0.4, y, 16.6, 6.9, y + 2.2, 16.8, { tint: INK.black });
      // siłownik podpiera szczękę od spodu
      for (let i = 0; i < 8; i++) { const w = i < 4 ? 2 : 1.4; put(6 + i * 3.2 - w, -19 + i * 2.6 - w, -w, 6 + i * 3.2 + w, -19 + i * 2.6 + w, w, i < 4 ? steel : { tint: INK.grey }); }
      put(-1, -25, -4, 5, -16.6, 4, dark);
    }
    const one = (x, z) => {
      const top = TOP - hash(Math.round(x), Math.round(z), n) * 1.1; brick([x - 3.4, 4, z - 3.4, x + 3.4, 5.4, z + 3.4], { all: "jetPaint", bottom: null }, steel); tooth(x, 5, z, top);
    };
    for (let i = 1; i < n * 3; i++) one(i * step, -ROW);
    for (let i = 0; i < n * 3; i++) one((i + 0.5) * step, ROW);
  }
  // Rama dokująca dookoła krowiej bramy: dwa słupy z lampami, belki, węże z mlekiem
  const gate = VX.gate(LAND, {
    stone: ["#3d4a63", "#5b6a86", "#7c8ba6", "#9dabc0", "#bcc7d6", "#d9e0ea", "#f0f4f9"], moss: ["#8fa6bd", "#aec3d4", "#cbdbe7", "#e3edf4", "#f8fcff"],      // mech zmienia się w szron
    draw(b, { brick, shine }) {
      const put = (x0, y0, z0, x1, y1, z1, ink, o = {}) => brick([x0, y0, z0, x1, y1, z1], "jetPaint", { tint: INK[ink], ao: [1, 0.8], ...o });
      const lamp = (x0, y0, z0, x1, y1, z1, ink) => b.box(x0, y0, z0, x1, y1, z1, "jetGlow", { tint: INK[ink], glow: 1 });
      for (const s of [-1, 1]) {
        const side = (x0, y0, z0, x1, y1, z1, ink, o) => put(Math.min(s * x0, s * x1), y0, z0, Math.max(s * x0, s * x1), y1, z1, ink, o);
        side(52, 0, -48, 68, 6, -16, "dark"); side(54, 6, -46, 66, 104, -20, "white"); side(53, 12, -19.9, 67, 18, -19, "orange"); side(53, 86, -19.9, 67, 92, -19, "orange");
        for (const y of [30, 48, 66]) { side(57, y, -20, 63, y + 10, -18.6, "dark"); lamp(Math.min(s * 58, s * 62), y + 1.5, -18.6, Math.max(s * 58, s * 62), y + 8.5, -18, "cyan"); }
        side(52, 104, -47, 68, 122, -19, "steel"); side(46, 34, -40, 54, 40, -26, "steel", { mark: shine }); side(45, 70, -40, 54, 76, -26, "steel", { mark: shine });
        // wąż z mlekiem: łukiem ze słupa w pokład
        for (let i = 0; i < 9; i++) {
          const a = i / 8 * Math.PI, x = 74 - Math.cos(a) * 7, y = 40 + Math.sin(a) * 12, w = i % 2 ? 0.3 : 0;
          side(x - 2 - w, y - 2, -34 - w, x + 2 + w, y + 3.5, -29 + w, i % 2 ? "dark" : "orange");
        }
        side(79, 1, -34, 83, 40, -29, "orange"); for (const y of [4, 16, 28]) side(78.6, y, -34.4, 83.4, y + 4, -28.6, "dark"); side(77, 0, -36, 85, 3, -27, "steel");
      }
      put(-52, 118, -44, 52, 126, -24, "white"); for (let x = -46; x < 44; x += 14) put(x, 118.4, -24, x + 7, 125.6, -23.4, "yellow"); put(-68, 122, -45, -52, 126, -22, "steel");
      put(52, 122, -45, 68, 126, -22, "steel");
      for (const x of [-30, 0, 30]) { put(x - 5, 114, -38, x + 5, 118, -28, "dark"); lamp(x - 3.5, 113, -36.5, x + 3.5, 114, -29.5, "ice"); }
    },
  });

  // ==========================================================================
  //  Niebo: planeta zajmuje dolne dwie trzecie obrazu i powoli się obraca, nad nią kosmos z gwiazdami
  // ==========================================================================
  const SKY = [
    "#070b22", "#0a1130", "#0f1d4c", "#17408a", "#2f7fd6", "#62b4f2", "#a8e2ff", "#e6f8ff",       // 0-7: od czerni do rąbka powietrza
    "#225db0", "#2b6cc2", "#3a83d3", "#62b8dc",                                                   // 8-11: morze od głębi po mieliznę przy brzegu
    "#e4d9b4", "#86c394", "#62ad86", "#4c957f",                                                   // 12-15: plaża, łąki, lasy, góry; blade, bo daleko
    "#1f4f9a", "#a9cdef", "#dbeaf8",                                                              // 16-18: cień chmur na ziemi, chmury
    "#6f7896", "#a3abc6", "#cfd5e4", "#eef0f6",                                                   // 19-22: księżyc
    "#0c1130", "#13183f", "#1c2050", "#282862",                                                   // 23-26: Droga Mleczna
  ];
  const sky = `
const vec2 TOP = vec2( -3.0, -4.0 );                               // najwyższy punkt tarczy w stopniach nieba
const float R = 84.0;
uniform float uBig;                                                // ile razy większa jest tarcza w szerokim oknie
vec3 pick( float base, float v, float n ) { return uRamp[ int( base + clamp( floor( v ), 0.0, n ) ) ]; }
float puffs( vec2 k ) { return noise( k ) * 0.58 + noise( k * 2.1 + 1.7 ) * 0.27 + noise( k * 5.3 ) * 0.15; }
vec3 planet( vec2 q, float d, vec2 c ) {
  vec3 n = vec3( q, sqrt( max( 0.0, 1.0 - d * d ) ) );
  // długość i szerokość wokół osi pochylonej tak, że ląd przesuwa się ukosem przez środek widocznej części
  vec3 east = vec3( 0.98, 0.0945, -0.175 ), north = vec3( 0.199, -0.4655, 0.862 ), here = vec3( 0.0, 0.88, 0.475 );
  float lon = atan( dot( n, east ), dot( n, here ) ), lat = dot( n, north );
  vec2 m = vec2( lon * uBig - uTime * 0.0030, lat * uBig ) * 5.0;
  // ląd o ostrym brzegu: wąska mielizna, wąska plaża, łąki, na nich lasy i góry
  float h = noise( m * 0.9 ) * 0.66 + noise( m * 2.6 + 3.1 ) * 0.24 + noise( m * 7.0 + 7.7 ) * 0.1;
  vec3 col = h < 0.62 ? pick( 8.0, h < 0.608 ? ( h - 0.36 ) * 10.0 : 3.0, 3.0 ) : h < 0.632 ? uRamp[ 12 ] : uRamp[ h > 0.71 ? 15 : noise( m * 3.4 + 11.0 ) > 0.53 ? 14 : 13 ];
  // chmury: zwarte kłęby, ich cień leży na ziemi po stronie przeciwnej do słońca. Białe grzbiety mają te w dole tarczy;
  // za platformami i za bohaterką są małe, żeby droga została najjaśniejsza
  vec2 k = vec2( lon * uBig - uTime * 0.0042, lat * uBig ) * vec2( 9.0, 14.0 ) + ( noise( m * 1.5 + 5.0 ) - 0.5 ) * 2.0;
  float w = puffs( k );
  if ( w > 0.625 ) col = uRamp[ w > 0.665 + 0.05 * smoothstep( 0.86, 0.95, q.y ) ? 18 : 17 ]; else if ( puffs( k + vec2( -0.16, 0.22 ) ) > 0.625 ) col = mix( col, uRamp[ 16 ], 0.45 );
  float air = smoothstep( 0.42, 0.0, n.z * sqrt( uBig ) );                        // ku brzegowi tarczy patrzymy przez coraz grubsze powietrze
  col = mix( col, uRamp[ 5 ], floor( air * 7.0 ) / 7.0 * 0.85 );
  // cień planety w czterech równych stopniach; kropki leżą tylko tam, gdzie jeden przechodzi w drugi
  float dark = 2.4 * ( 1.0 - clamp( dot( n, vec3( -0.5, 0.62, 0.6 ) ) * 1.6 - 0.35, 0.0, 1.0 ) ), full = floor( dark );
  return mix( col, uRamp[ 3 ], ( full + step( grid( c ), ( dark - full - 0.5 ) * 9.0 + 0.5 ) ) * 0.25 );
}
vec3 sky( vec2 p, vec2 c ) {
  float r0 = R * uBig; vec2 q = ( p - TOP ) / r0 + vec2( 0.0, 1.0 ); float d = length( q ), far = ( d - 1.0 ) * r0;       // far = stopnie nad brzegiem tarczy
  if ( far < 0.0 ) return planet( q, d, c );
  vec3 col = ramp( 7.0 - far * 5.2 + max( 0.0, far - 0.6 ) * 3.0, c, 0.6 );
  if ( far > 1.4 ) {
    // Droga Mleczna: skośna, postrzępiona smuga, w niej gęściej od gwiazd
    float up = smoothstep( 1.4, 3.6, far ), off = p.y - 1.6 - p.x * 0.13 - ( noise( p * 0.22 + 2.0 ) - 0.5 ) * 2.4;
    float milk = ( 1.0 - abs( off ) / 2.6 ) * 3.2 + ( noise( p * vec2( 0.55, 0.9 ) + 4.0 ) - 0.5 ) * 3.4 + ( grid( c ) - 0.5 ) * 0.5;
    if ( milk > 0.0 ) col = max( col, pick( 23.0, milk, 3.0 ) * up );
    col = max( col, uRamp[ 7 ] * stars( c, milk > 0.6 ? 0.989 : 0.9965 ) * up );
  }
  vec2 o = p - vec2( -5.0, 1.2 ); float r = length( o ) / 1.75;
  if ( r < 1.0 ) col = pick( 19.0, ( dot( o, vec2( -0.36, 0.42 ) ) + 0.62 + ( noise( o * 1.4 + 2.0 ) - 0.5 ) * 0.9 ) * 3.4, 3.0 );
  return col;
}`;

  // ==========================================================================
  //  Scenografia
  // ==========================================================================
  // ---------- z czego się buduje ----------
  const { clad, drum } = VX.shapes;
  const inked = (name, o = {}) => ({ ...o, tint: INK[name] });
  // maszt z kraty: przednia i tylna ściana zwrócone do widza oraz oba boki; w = bok, wide = szeroki obrazek
  function mast(b, x, y0, y1, z, w, tint) {
    const layer = VX.tex.layer("jetTruss"), h = w / 2, wide = w > 0.7 ? 1 : 0.5, step = w * (wide === 1 ? 1 : 2);
    for (let y = y0; y < y1 - 1e-6; y += step) {
      const t = Math.min(y1, y + step), k = (t - y) / step, uv = [[0, 1 - k], [wide, 1 - k], [wide, 1], [0, 1]], o = { tint };
      for (const d of [-h, h]) b.quad([[x - h, y, z + d], [x + h, y, z + d], [x + h, t, z + d], [x - h, t, z + d]], [0, 0, 1], uv, layer, o);
      b.quad([[x - h, y, z - h], [x - h, y, z + h], [x - h, t, z + h], [x - h, t, z - h]], [-1, 0, 0], uv, layer, o);
      b.quad([[x + h, y, z + h], [x + h, y, z - h], [x + h, t, z - h], [x + h, t, z + h]], [1, 0, 0], uv, layer, o);
    }
  }
  // żagiel słoneczny: rama, po bokach drążka dwie kolumny ogniw; niektóre akurat odbijają słońce
  function sail(k, x, y0, y1, z, w, yaw) {
    k.part(x, y0, z, 0, yaw, 0, (k, b) => {
      const H = y1 - y0, half = w / 2;
      b.box(-half, 0, -0.05, half, H, 0.02, { all: null, front: "jetPaint" }, inked("black"));      // przez szpary między ogniwami nie prześwituje niebo
      for (const s of [-1, 1]) for (let y = 0; y < H - 0.01; y += 1.5) {
        const a = s < 0 ? -half : 0.12, c = s < 0 ? -0.12 : half, lit = (Math.round(y / 1.5) + (s > 0 ? 1 : 0)) % 7;
        b.box(
          a, y + 0.06, 0, c, Math.min(H - 0.03, y + 1.44), 0.06, { front: "jetCells", left: "jetCells", right: "jetCells", top: "jetCells", bottom: null, back: null },
          { tint: lit === 3 ? [1.7, 1.7, 1.6] : lit === 4 ? [1.3, 1.3, 1.25] : [1, 1, 1] }
        );
      }
      b.box(-0.12, -1.5, -0.12, 0.12, H + 0.4, 0.12, "jetPaint", inked("white"));
      for (const y of [0, H]) b.box(-half - 0.06, y - 0.06, -0.04, half + 0.06, y + 0.06, 0.1, "jetPaint", inked("white"));
      for (const s of [-1, 1]) b.box(s * half - 0.06, 0, -0.04, s * half + 0.06, H - 0.04, 0.09, "jetPaint", inked("grey"));
    });
  }

  // ---------- to, co stoi ----------
  // Wszystko tuż za pokładem jest ciemniejsze i bardziej niebieskie od drogi: STEELY i SHADY to barwniki poszycia
  const STEELY = [0.62, 0.7, 0.86], SHADY = [0.4, 0.47, 0.66], PALE = [0.86, 0.92, 1.02], UNDER = [0.5, 0.6, 0.82];
  const HULL = [[-4.6, "tank"], [4, "collar"], [8, "engines"], [13.4, "dish"], [17.2, "radiator"], [23, "cupola"], [27.4, "engines"], [34.4, "spheres"], [38, "tank"], [44.6, "radiator"], [50, "engines"]];
  const WIDE = { tank: 5.6, collar: 3, engines: 5, dish: 2.4, radiator: 4.2, cupola: 3, spheres: 3.1 };
  const BEHIND = -1.1;                                             // maszyny wiszą za pasem gry: spadająca krowa w żadną nie wejdzie
  // hung[i] = które wierzchołki siatek "jet station" i "jet masts" to i-ta maszyna z HULL: [od, od, do, do]
  function station(k, F, hung) {
    const { s, l } = k;
    s.box(-5, 0, -2.5, 54, F, 0.5, { all: null });                          // kadłub gry tylko rzuca cień na to, co wisi pod nim
    airlock(k, F); tower(k, F); tanks(k, F); greenhouse(k, F);
    // podstawa dźwigu
    clad(s, 7.8, F - 3, -8.4, 12.6, F - 0.55, -4.6, SKIN, { tint: SHADY }); drum(s, "y", 10.2, -6.4, 1.1, F - 0.55, F - 0.15, "jetBand", { tint: STEELY });
    // rury i łączniki między pokładem a tylnymi modułami
    for (const [x, w] of [[1, 1.4], [10.2, 1.6], [32, 1.4], [40.5, 2.2], [51, 1.8]]) s.box(x - w / 2, F - 1.6, -5, x + w / 2, F - 0.5, -2.5, "jetBand", { tint: SHADY });
    drum(s, "x", F - 0.62, -4.1, 0.2, 12.6, 30, "jetBand", { tint: STEELY }); drum(s, "x", F - 1.1, -4.3, 0.26, 12.6, 36, "jetBand", { tint: SHADY });
    for (const x of [15.5, 21, 26.5]) s.box(x, F - 1.5, -4.5, x + 0.3, F - 0.35, -3.8, "jetPaint", inked("steel"));
    // żagle: z lewej za śluzą, środkowe nad szklarnią, prawe za wieżą
    for (const [x, y0, y1, z, w, yaw] of [
      [-8, 1.5, 12, -21, 3.4, 0.5], [-3.6, 2.5, 13.5, -22, 3.4, 0.5], [37.6, 4.2, 14.7, -19, 3.4, -0.3], [42.4, 4.2, 14.7, -20.6, 3.4, -0.3], [58, 1, 11.5, -22, 3.4, -0.5],
      [62.5, 0, 10.5, -23, 3.4, -0.5]
    ]) sail(k, x, F + y0, F + y1, z, w, yaw);
    for (const [x0, x1, y, z] of [[-10, 0, 0.6, -21.8], [36, 45, 2.6, -20], [55, 65, -1, -22.8]]) s.box(x0, F + y, z - 0.25, x1, F + y + 0.5, z + 0.25, "jetBand", { tint: PALE });
    for (const [x, z, y] of [[38.4, -20, 2.6], [59, -22.8, -1]]) mast(l, x, F - 6, F + y, z, 1, INK.grey);
    HULL.forEach(([x, kind], i) => { const from = [s.n, l.n]; k.part(0, 0, BEHIND, 0, 0, 0, () => BELLY[kind](k, x)); hung[i] = [...from, s.n, l.n]; });
  }
  // komora, z której wyszła krowa: okrągły właz, nad nim napis, wyżej mniejszy moduł i maszt
  function airlock(k, F) {
    const { s, l } = k, Z = -2.75;
    clad(s, -6, F - 1.5, -6.4, 2.6, F + 3.5, Z, SKIN, { tint: STEELY }); clad(s, -6, F + 3.5, -5.8, -0.6, F + 6.4, -3.2, SKIN, { tint: STEELY });
    s.box(-6, F + 3.5, -6.5, 2.75, F + 3.7, Z + 0.12, "jetPaint", inked("grey")); s.box(-6, F + 6.4, -5.9, -0.45, F + 6.6, -3.1, "jetPaint", inked("grey"));
    const X = 0.75, Y = F + 1.32;
    drum(s, "z", X, Y, 1.34, Z, Z + 0.16, "jetPaint", inked("yellow")); drum(s, "z", X, Y, 1.2, Z + 0.1, Z + 0.24, "jetPaint", inked("black"));
    drum(s, "z", X, Y, 1.08, Z + 0.1, Z + 0.32, "jetBand", { tint: [0.95, 1, 1.06] });
    drum(s, "z", X, Y, 0.42, Z + 0.3, Z + 0.42, "jetPaint", inked("orange")); drum(s, "z", X, Y, 0.27, Z + 0.4, Z + 0.45, "jetPaint", inked("dark"));
    for (const [a, c] of [[0.42, 0.07], [0.07, 0.42]]) s.box(X - a, Y - c, Z + 0.4, X + a, Y + c, Z + 0.5, "jetPaint", inked("orange"));
    s.box(X - 1, Y + 1.42, Z, X + 1, Y + 1.98, Z + 0.08, "jetPaint", inked("navy")); s.box(X - 0.96, Y + 1.46, Z, X + 0.96, Y + 1.94, Z + 0.09, "jetPaint", inked("black"));
    words(s, "ŚLUZA 1", X, Y + 1.68, Z + 0.09, PX, "yellow", 0.8);
    for (const dx of [-0.88, 0.76]) s.box(X + dx, Y + 1.57, Z + 0.09, X + dx + 0.12, Y + 1.79, Z + 0.1, "jetGlow", inked("yellow", { glow: 0.8 }));
    s.box(-4.6, F + 4.3, -3.2, -1.6, F + 5.6, -3.08, "jetPaint", inked("grey")); s.box(-4.4, F + 4.5, -3.08, -1.8, F + 5.4, -3.04, "jetGlow", { tint: INK.warm, glow: 0.9 });
    for (const x of [-3.6, -2.7]) s.box(x, F + 4.5, -3.04, x + 0.12, F + 5.4, -3, "jetPaint", inked("grey"));
    mast(l, -2.4, F + 6.6, F + 11, -4.4, 0.6, INK.grey); s.box(-2.55, F + 11, -4.55, -2.25, F + 11.3, -4.25, "jetGlow", { tint: INK.ice, glow: 1 });
  }
  // wieża na prawym końcu; na jej szczycie stoi obrotowa antena (dish)
  function tower(k, F) {
    const { s } = k;
    clad(s, 49.8, F - 1.5, -7, 56, F + 4.2, -2.75, SKIN, { tint: STEELY }); s.box(49.65, F + 4.2, -7.1, 56, F + 4.4, -2.6, "jetPaint", inked("grey"));
    for (const [y, n] of [[1.1, 3], [2.7, 3]]) for (let i = 0; i < n; i++) {
      const x = 50.4 + i * 1.3; s.box(x, F + y, -2.75, x + 0.9, F + y + 0.8, -2.66, "jetPaint", inked("grey"));
      s.box(x + 0.1, F + y + 0.1, -2.66, x + 0.8, F + y + 0.7, -2.63, "jetGlow", { tint: (i + n * y) % 2 > 1 ? INK.dark : INK.warm, glow: 0.9 });
    }
    drum(s, "y", 52, -4.8, 0.9, F + 4.4, F + 5.6, "jetBand", { tint: PALE }); drum(s, "y", 52, -4.8, 0.45, F + 5.6, F + 6.6, "jetPaint", inked("steel"));
  }
  // napis z pudełek; (x, y) = jego środek, k = bok jednego piksela litery
  function words(b, text, x, y, z, k, ink, glow) {
    const { w, bars } = brush.letters(text);
    for (const [x0, y0, x1, y1] of bars) b.box(
      x + (x0 - w / 2) * k, y + (3.5 - y1) * k, z, x + (x1 - w / 2) * k, y + (3.5 - y0) * k, z + 0.01,
      { all: null, front: glow ? "jetGlow" : "jetPaint" }, inked(ink, glow ? { glow } : {})
    );
  }
  // Płaszcz zbiornika w krowie łaty, z prawej w cieniu, więc wygląda na okrągły. Łaty: [x, y, szerokość, wysokość], x w promieniach od osi, y w klockach od dołu
  const PATCHES = [
    [-0.55, 2.4, 0.34, 0.36], [-0.28, 2.15, 0.26, 0.24], [0.3, 1.5, 0.26, 0.42], [0.46, 1.3, 0.3, 0.26],
    [-0.6, 0.75, 0.34, 0.3], [-0.36, 0.55, 0.26, 0.26], [0.72, 2.6, 0.26, 0.34], [0.55, 0.35, 0.3, 0.2]
  ];
  function coat(b, x, z, r, y0, y1, seed) {
    const blot = (u, h) => PATCHES.some(([a, c, rx, ry]) => ((u * (seed ? -1 : 1) - a) / rx) ** 2 + ((h - c) / ry) ** 2 + (VX.noise(u * 9 + seed, h * 7, 12) - 0.5) * 0.7 < 1);
    let from = 0;
    for (const [p, q] of [...VX.shapes.CROSS].sort((a, c) => a[0] - c[0])) {          // stopnie walca od środka na boki
      for (const side of [-1, 1]) {
        const a = Math.min(side * from, side * p) * r, e = Math.max(side * from, side * p) * r, dim = side < 0 ? 1 - Math.max(0, p - 0.62) * 0.5 : 1 - p * 0.45;
        for (let h = 0; h < y1 - y0; h += PX) {
          for (let u = a, start = null; u <= e + PX; u += PX) {
            const on = u < e && blot((u + PX / 2) / r, h); if (on && start === null) start = u;
            if (!on && start !== null) {
              const [c, d, y] = [x + start, x + Math.min(u, e), y0 + h], w = z + r * q + 0.004;
              b.quad([[c, y, w], [d, y, w], [d, y + PX, w], [c, y + PX, w]], [0, 0, 1], CORNER, VX.tex.layer("jetPaint"), { tint: INK.dark.map((v) => v * dim) }); start = null;
            }
          }
        }
        for (let y = y0; y < y1 - 1e-3; y += 1) {
          const top = Math.min(y1, y + 1), w = z + r * q;
          b.quad(
            [[x + a, y, w], [x + e, y, w], [x + e, top, w], [x + a, top, w]], [0, 0, 1], [[0, 0], [e - a, 0], [e - a, top - y], [0, top - y]],
            VX.tex.layer("jetBand"), { tint: [0.84 * dim, 0.9 * dim, dim] }
          );
        }
      }
      from = p;
    }
  }
  const CORNER = [[0.1, 0.1], [0.2, 0.1], [0.2, 0.2], [0.1, 0.2]];
  // zbiorniki mleka: paliwo do plecaka
  function tanks(k, F) {
    const { s } = k;
    clad(s, 29.8, F - 3, -8.6, 35.4, F - 0.6, -4.5, SKIN, { tint: SHADY });
    for (const [x, z, r, top, seed] of [[31.2, -6.6, 1.25, 2.5, 0], [33.9, -6.9, 1.15, 1.9, 3]]) {
      drum(s, "y", x, z, r, F - 0.6, F + top, { all: "jetBand", front: null }, { tint: STEELY }); coat(s, x, z, r, F - 0.6, F + top, seed);
      drum(s, "y", x, z, r * 0.8, F + top, F + top + 0.35, "jetBand", { tint: PALE }); drum(s, "y", x, z, r * 0.42, F + top + 0.35, F + top + 0.6, "jetPaint", inked("grey"));
      for (const y of [0, top - 0.35]) drum(s, "y", x, z, r + 0.05, F + y, F + y + 0.16, "jetPaint", inked("steel"));
    }
    s.box(30.2, F + 0.55, -5.35, 32.2, F + 1.5, -5.27, "jetPaint", inked("navy")); s.box(30.23, F + 0.58, -5.35, 32.17, F + 1.47, -5.26, "jetPaint", inked("white"));
    words(s, "MLEKO", 31.2, F + 1.02, -5.26, 2 * PX, "navy");
    drum(s, "x", F + 2.6, -6.6, 0.14, 31.2, 33.9, "jetPaint", inked("orange"));
  }
  // Szklarnia: rzędy donic pod szkłem, lampy, z przodu wolne przejście dla ogrodniczki
  const GLASS = { x0: 36.6, x1: 45, z0: -9, z1: -4.7, floor: -0.55, eave: 2.1, ridge: 3.6 }, BAYS = 6;
  // [z, wysokość donicy, powiększenie, co ile stoją, gatunki po kolei na równych odcinkach]
  const ROWS = [
    [-6.15, 0.3, 1.5, 0.56, ["jetLettuce", "jetCarrot", "jetLettuce", "jetMelon"]], [-7.2, 0.55, 1.25, 0.42, ["jetTomato", "jetCorn", "jetTomato"]],
    [-8.3, 0.85, 1.35, 0.52, ["jetSunny", "jetCorn", "jetSunny"]]
  ];
  function greenhouse(k, F) {
    const { s, l } = k, { x0, x1, z0, z1, floor, eave, ridge } = GLASS, y = F + floor, bay = (x1 - x0) / BAYS, mid = (z0 + z1) / 2, rib = inked("white");
    clad(s, x0 - 0.2, y - 2.4, z0 - 0.2, x1 + 0.2, y, z1 + 0.2, SKIN, { tint: SHADY }); s.box(x0 - 0.2, y, z1 - 0.05, x1 + 0.2, y + 0.3, z1 + 0.2, "jetPaint", inked("steel"));
    for (let i = 0; i <= BAYS; i++) {
      const x = x0 + i * bay, w = i % BAYS ? 0.05 : 0.09;
      for (const z of [z0, z1]) s.box(x - w, y, z - w, x + w, F + eave, z + w, "jetPaint", rib);
      for (const dir of [-1, 1]) {
        const dz = mid - (dir < 0 ? z0 : z1), dy = ridge - eave, L = Math.hypot(dz, dy);
        k.part(x, F + eave, dir < 0 ? z0 : z1, Math.atan2(dz, dy), 0, 0, (k, b) => b.box(-w, 0, -w, w, L, w, "jetPaint", rib));
      }
    }
    for (const [yy, z] of [[eave, z0], [eave, z1], [ridge, mid]]) s.box(x0 - 0.1, F + yy - 0.06, z - 0.07, x1 + 0.1, F + yy + 0.08, z + 0.07, "jetPaint", rib);
    const plant = (name, x, py, z, size, tint) => {
      const { tile, x: u, w, h } = VX.tex.cuts[name], d = w * PX * size / 2, H = h * PX * size;
      l.quad(
        [[x - d, py, z], [x + d, py, z], [x + d, py + H, z], [x - d, py + H, z]], [0, 0.8, 0.6], [[u * PX, 0], [(u + w) * PX, 0], [(u + w) * PX, h * PX], [u * PX, h * PX]],
        VX.tex.layer(tile), { ao: [0.6, 0.6, 1, 1], wave: [0, 0, 0.4, 0.4], tint }
      );
    };
    ROWS.forEach(([z, high, size, step, kinds], row) => {
      s.box(x0 + 0.3, y, z - 0.42, x1 - 0.3, y + high, z + 0.42, { all: "jetBand", top: null }, { tint: [0.9, 0.95, 1], ao: [1, 0.6] });
      s.box(x0 + 0.3, y + high - 0.1, z - 0.42, x1 - 0.3, y + high, z + 0.42, { all: null, top: "jetPaint" }, inked("soil"));
      const n = Math.floor((x1 - x0 - 1) / step);
      for (let i = 0; i < n; i++) {
        const x = x0 + 0.5 + (i + 0.5) * (x1 - x0 - 1) / n, kind = kinds[Math.floor(i / n * kinds.length)], big = size * (0.9 + hash(i, row, 3) * 0.2);
        // drugi, ciemniejszy szereg
        plant(kind, x + (hash(i, row) - 0.5) * 0.1, y + high, z + 0.16, big, [1, 1, 1]); if (row) plant(kind, x + step / 2, y + high, z - 0.2, big * 0.95, [0.55, 0.66, 0.72]);
      }
    });
    for (let i = 0; i < 3; i++) {
      const x = x0 + (i * 2 + 1) * bay; s.box(x - 0.6, F + 1.98, -7.1, x + 0.6, F + 2.06, -6.5, "jetPaint", inked("white"));
      s.box(x - 0.5, F + 1.92, -7, x + 0.5, F + 1.98, -6.6, "jetGlow", { tint: INK.warm, glow: 1 });
    }
  }
  // szyby: osobna, przezroczysta siatka
  function panes(b, F) {
    const { x0, x1, z0, z1, floor, eave, ridge } = GLASS, y = F + floor + 0.3, bay = (x1 - x0) / BAYS, mid = (z0 + z1) / 2, layer = VX.tex.layer("jetGlass");
    const pane = (p, n, w, h) => b.quad(p, n, [[0, 0], [w, 0], [w, h], [0, h]], layer);
    for (let i = 0; i < BAYS; i++) {
      const a = x0 + i * bay + 0.05, c = a + bay - 0.1, L = Math.hypot(mid - z1, ridge - eave);
      pane([[a, y, z1], [c, y, z1], [c, F + eave, z1], [a, F + eave, z1]], [0, 0, 1], bay, eave - floor - 0.3);
      pane([[a, F + eave, z1], [c, F + eave, z1], [c, F + ridge, mid], [a, F + ridge, mid]], [0, (z1 - mid) / L, (ridge - eave) / L], bay, L);
    }
    pane([[x0, y, z0], [x0, y, z1], [x0, F + eave, z1], [x0, F + eave, z0]], [-1, 0, 0], z1 - z0, eave - floor - 0.3);
    pane([[x1, y, z1], [x1, y, z0], [x1, F + eave, z0], [x1, F + eave, z1]], [1, 0, 0], z1 - z0, eave - floor - 0.3);
  }

  // ---------- pod mapą: x = lewy brzeg, y = 0 to spód kadłuba; każda rzecz kończy się na innej wysokości ----------
  const bell = (s, x, z, y, k = 1) => {
    for (const [r, h, d] of [[0.34, 0, 0.4], [0.46, 0.4, 0.45], [0.6, 0.85, 0.5], [0.72, 1.35, 0.4]]) drum(s, "y", x, z, r * k, y - (h + d) * k, y - h * k, "jetBand", { tint: h ? STEELY : SHADY });
    drum(s, "y", x, z, 0.6 * k, y - 1.8 * k, y - 1.75 * k, "jetGlow", { tint: INK.cyan, glow: 1 });
  };
  const dusk = (name) => ({ tint: INK[name].map((v, i) => v * [0.55, 0.62, 0.8][i]) });      // barwy pod mapą, w cieniu kadłuba
  const BELLS = [[0.95, 0.9], [2.5, 1.25], [4.05, 0.9]];             // dysze silnika: [x od jego lewego brzegu, wielkość]
  const BELLY = {
    tank({ s }, x) {
      drum(s, "x", -1.5, -0.9, 1.15, x + 0.4, x + 5.2, "jetBand", { tint: UNDER }); for (const [a, c] of [[x, x + 0.4], [x + 5.2, x + 5.6]]) drum(s, "x", -1.5, -0.9, 0.8, a, c, "jetPaint", dusk("orange"));
      for (const a of [1.3, 3.9]) { drum(s, "x", -1.5, -0.9, 1.21, x + a, x + a + 0.3, "jetPaint", dusk("steel")); s.box(x + a + 0.03, -0.5, -1.1, x + a + 0.27, 0, -0.7, "jetPaint", dusk("dark")); }
      drum(s, "x", -3, -1.2, 0.42, x + 1.6, x + 4.4, "jetBand", { tint: UNDER }); s.box(x + 2.8, -2.7, -1.3, x + 3.1, -2.5, -1.1, "jetPaint", dusk("dark"));
    },
    collar({ s }, x) {
      for (const [r, a, c] of [[1.5, 0, -0.45], [1.2, -0.45, -0.9], [0.9, -0.9, -1.25]]) drum(s, "y", x + 1.5, -1, r, c, a, "jetBand", { tint: UNDER });
      drum(s, "y", x + 1.5, -1, 1.23, -0.62, -0.5, "jetGlow", { tint: INK.cyan, glow: 0.9 }); s.box(x + 1.45, -2.6, -1.05, x + 1.55, -1.25, -0.95, "jetPaint", dusk("grey"));
      s.box(x + 1.38, -2.75, -1.12, x + 1.62, -2.6, -0.88, "jetGlow", { tint: INK.ice, glow: 1 });
    },
    engines({ s }, x) {
      clad(s, x, -1.1, -2.2, x + 5, 0, 0.25, SKIN, { tint: UNDER }); s.box(x + 0.5, -1.35, -1.8, x + 4.5, -1.1, -0.1, "jetPaint", dusk("dark"));
      for (const [dx, k] of BELLS) bell(s, x + dx, -0.9, -1.35, k);
    },
    dish({ s, l }, x) {
      mast(l, x + 1.2, -2.2, 0, -1, 0.6, INK.grey);
      for (const [r, a, c] of [[1.25, -2.75, -2.6], [1, -2.6, -2.42], [0.6, -2.42, -2.2]]) drum(s, "y", x + 1.2, -1, r, a, c, "jetPaint", dusk("white"));
      s.box(x + 1.14, -3.6, -1.06, x + 1.26, -2.75, -0.94, "jetPaint", dusk("grey")); s.box(x + 1.02, -3.8, -1.18, x + 1.38, -3.6, -0.82, "jetPaint", dusk("orange"));
    },
    radiator(k, x) {
      k.s.box(x, -0.5, -1.2, x + 4.2, 0, -0.6, "jetPaint", dusk("steel"));
      for (let i = 0; i < 3; i++) k.part(x + 0.75 + i * 1.35, -0.5, -0.9, 0, i % 2 ? 0.32 : -0.32, 0, (k, b) => {
        b.box(-0.62, -3.3 + (i === 1 ? -0.5 : 0), -0.05, 0.62, -0.05, 0.05, "jetFins", { tint: UNDER });
        b.box(-0.66, -3.42 + (i === 1 ? -0.5 : 0), -0.08, 0.66, -3.3 + (i === 1 ? -0.5 : 0), 0.08, "jetPaint", dusk("orange"));
      });
    },
    // kopułka widokowa: ktoś ogląda z niej planetę
    cupola({ s }, x) {
      const X = x + 1.5; drum(s, "y", X, -0.9, 1.3, -0.5, 0, "jetBand", { tint: UNDER });
      for (const [r, a, c] of [[1.05, -1.5, -0.62], [0.7, -1.9, -1.62]]) {
        drum(s, "y", X, -0.9, r * 0.94, a, c, "jetGlow", { tint: INK.warm, glow: 0.85 }); drum(s, "y", X, -0.9, r, a - 0.12, a, "jetPaint", dusk("white"));
      }
      drum(s, "y", X, -0.9, 1.1, -0.62, -0.5, "jetPaint", dusk("white"));
      for (const dx of [-0.4, 0.4]) s.box(X + dx - 0.05, -1.5, 0.02, X + dx + 0.05, -0.62, 0.12, "jetPaint", dusk("white"));
      // sylwetka cielaka w oknie
      s.box(X - 0.2, -1.5, 0.05, X + 0.2, -1.05, 0.09, "jetPaint", dusk("dark"));
      for (const dx of [-0.3, 0.16]) s.box(X + dx, -1.15, 0.05, X + dx + 0.14, -1, 0.09, "jetPaint", dusk("dark"));
    },
    spheres({ s }, x) {
      for (const [dx, y, r] of [[0.7, -1, 0.75], [2.1, -1.5, 0.95]]) {
        for (const [k, a, c] of [[0.62, 0.62, 0.95], [1, -0.62, 0.62], [0.62, -0.95, -0.62]]) drum(s, "y", x + dx, -1, r * k, y + a * r, y + c * r, "jetBand", { tint: UNDER });
        drum(s, "y", x + dx, -1, r + 0.04, y - 0.14, y + 0.14, "jetPaint", dusk("orange")); s.box(x + dx - 0.08, y + r * 0.9, -1.08, x + dx + 0.08, 0, -0.92, "jetPaint", dusk("grey"));
      }
    },
  };

  // ==========================================================================
  //  Goście i maszyny: wszystko, co się rusza daleko za drogą, to kukiełki w jednej siatce
  // ==========================================================================
  const P = VX.puppet("jetFolk", LAND), { soft, both, pulse } = VX.rig, { smoothstep, lerp } = VX;
  // Część rysowana wprost: at = oś obrotu w pikselach, rysuj(put, b, tilt): put jak z pixels(), b liczy w klockach,
  // tilt(x, y, z, rx, ry, rz, rysuj) przesuwa (w pikselach) i obraca to, co narysowane w środku.
  const part = (at, parent, fn, skins = []) => ({ at, parent, skins, draw: fn && ((b) => {
    const home = new THREE.Matrix4().makeScale(N, N, N).setPosition(-at[0], -at[1], -at[2]), put = pixels(b, 0, 0, 0);
    b.transform(home);
    fn(put, b, (x, y, z, rx, ry, rz, inside) => {
      b.transform(home.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x * PX, y * PX, z * PX)));
      inside(put, b); b.transform(home);
    });
  }) });

  const FUR = brush.ramps({
    milk: ["#a3a9bd", "#c9cfde", "#e8ecf3", "#ffffff"], brown: ["#5a3222", "#7b482d", "#9a6040", "#bb8158"],
    tan: ["#8a5a36", "#b27a4a", "#d39a62", "#ecbb84"],
    pink: ["#a35562", "#d98591", "#f3aeb2", "#ffd2cf"], denim: ["#1f3a78", "#2f55a4", "#4574c8", "#6d97de"], suit: ["#6a8dc0", "#8fb2de", "#b4d3f2", "#d6eafc"],
  });
  const spotted = (list) => (x, y, z) => list.some(([a, b, c, rx, ry, rz]) => ((x - a) / rx) ** 2 + ((y - b) / ry) ** 2 + ((z - c) / rz) ** 2 < 1);
  const lit = (id, v) => id === "top" ? v + 0.25 : id === "bottom" ? v - 0.3 : v;
  // głowa krowy o czole na wysokości y (oś z tyłu karku); ramp = barwa sierści, white(wysokość na głowie, odległość od środka, ściana, x) = gdzie jest biała
  const face = (y, ramp, white = (h, z, id) => z < 1.6 && (id === "right" || id === "top")) => [
    P.skin(soft(-5, y, -6.5, 5.5, y + 12, 6.5), (a, b, c, id) => {
      const z = Math.abs(c), h = b - y;
      if (id === "right" && z > 2.5 && z < 4.6 && h > 7 && h < 10) return z < 3.5 && h > 9 ? [FUR.milk, 0.99] : [["#1c1418"], 0];      // oczy
      return white(h, z, id, a) ? [FUR.milk, lit(id, 0.8)] : [ramp, lit(id, h > 6 ? 0.6 : 0.4)];
    }),
    P.skin(
      [[5, y + 1, -5, 10, y + 6.5, 5]],
      (a, b, c, id) => id === "right" && Math.abs(Math.abs(c) - 2.5) < 1.1 && b > y + 4 && b < y + 5.5 ? [FUR.pink, 0.05] : [FUR.pink, b < y + 2 && id !== "top" ? 0.3 : lit(id, 0.6)]
    ),
    P.skin(both([[-1, y + 6, 6, 1, y + 9, 11]]), (a, b, c, id) => id === "right" ? [FUR.pink, 0.4] : [ramp, lit(id, 0.5)]),
  ];

  // krowa ogrodniczka: ogrodniczki, żółte kalosze i konewka, a na czubku głowy mały słomkowy kapelusz: duży zasłaniałby z góry oczy, uszy i rogi
  const BIB = (x, y, z, id) => y < 20 || (y < 25 && Math.abs(z) < 4.5 && id !== "top") || (Math.abs(Math.abs(z) - 3.5) < 1.2);
  const PATCH = spotted([[3, 25, 6, 5, 4, 4], [-4, 24, -5, 4, 5, 4]]);
  const GARDENER = {
    body: part([0, 13, 0], null, (put) => { put(-7.5, 10, -1, -6, 21, 1, "white"); put(-8, 7, -1.5, -5.6, 11, 1.5, "brown"); put(6.05, 21, -2, 6.6, 24, 2, "blue"); }, [
      P.skin(soft(-6, 12, -7, 6, 27, 7), (x, y, z, id) => BIB(x, y, z, id) ? [FUR.denim, lit(id, y < 14 ? 0.3 : 0.55)] : PATCH(x, y, z) ? [FUR.brown, lit(id, 0.5)] : [FUR.milk, lit(id, 0.6)]),
    ]),
    head: part([0, 27, 0], "body", (put) => {
      put(-8, 39, -5, 3.4, 40.4, 5, "straw"); put(-5.6, 40.4, -3.6, 1.6, 44, 3.6, "straw"); put(-6, 40.4, -4, 2, 41.8, 4, "orange");
      for (const s of [-1, 1]) {
        put(-1.6, 37, s * 8 - 1.6, 1.6, 40, s * 8 + 1.6, "white"); put(-1, 40, s * 9.4 - 1, 1, 43.4, s * 9.4 + 1, "white");      // rogi po bokach kapelusza
        put(5.5, 33.4, s * 3.9 - 1.5, 5.8, 37.6, s * 3.9 + 1.5, "black"); put(5.8, 35.8, s * 3.9 - 1.5, 6, 37.6, s * 3.9 - 0.1, "white");      // duże oczy z błyskiem
      }
    }, face(27, FUR.brown, (h, z, id, x) => h < 4.5 || z < 2 || x < 0.5)),      // biała, brązowe łaty tylko koło oczu
    legR: part([0, 13, 3.6], null, (put) => { put(-2.4, 5, 1.2, 2.4, 14, 6, "blue"); put(-3, 1, 0.8, 3, 7, 6.4, "yellow"); put(-3, 0, 0.8, 5, 3, 6.4, "yellow"); }),
    legL: part([0, 13, -3.6], null, (put) => { put(-2.4, 5, -6, 2.4, 14, -1.2, "blue"); put(-3, 1, -6.4, 3, 7, -0.8, "yellow"); put(-3, 0, -6.4, 5, 3, -0.8, "yellow"); }),
    armR: part([0, 25, 8.4], "body", (put) => { put(-2, 14, 6.9, 2, 26.4, 10.9, "white"); put(-2.3, 12, 6.6, 2.3, 15, 11.2, "dark"); }),
    armL: part([0, 25, -8.4], "body", (put) => { put(-2, 14, -10.9, 2, 26.4, -6.9, "white"); put(-2.3, 12, -11.2, 2.3, 15, -6.6, "dark"); }),
    can: part([0, 12, 8.9], "armR", (put, b, tilt) => {
      drum(b, "y", 1.5 * PX, 8.9 * PX, 4.2 * PX, 2 * PX, 10 * PX, "jetPaint", inked("orange")); put(-0.8, 10, 8.3, 3.8, 11.6, 9.5, "dark"); put(-1.6, 8.6, 8.3, -0.6, 11.6, 9.5, "dark");
      put(3.6, 8.6, 8.3, 4.6, 11.6, 9.5, "dark");
      tilt(5, 4, 8.9, 0, 0, 0.75, (put) => { put(0, -0.9, -0.9, 9, 0.9, 0.9, "orange"); put(8.6, -2, -2, 10.4, 2, 2, "steel"); });
    }),
    water: part([13, 9, 8.9], null, (put) => {
      for (const [x, y, z] of [[13, 7, 8], [15, 5, 10], [14, 2.6, 9], [16, 8, 9.4], [17, 3.4, 8.4]]) put(x, y, z, x + 1.2, y + 1.6, z + 1.2, "cyan", { glow: 0.4 });
    }),
  };

  // Krowa astronautka: y = 0 to jej pas. Bohaterka też lata i jest biała z czerwienią, więc ta ma skafander błękitny w granatowe łaty,
  // jest daleko i najwyżej o połowę tak duża. Nic koło niej nie pływa luzem: wyglądałoby na coś do zebrania.
  const BLOTCH = spotted([[2, 6, 6, 4.5, 4, 4], [-3, -3, 6.5, 3.5, 4.5, 3], [5, -4, -3, 3, 3.4, 3.6], [-1, 4, -7, 4, 5, 3]]);
  const SUIT = (x, y, z, id) => BLOTCH(x, y, z) ? [FUR.denim, lit(id, 0.35)] : y > -1.5 && y < 0.6 ? [C.cyan, lit(id, 0.4)] : [FUR.suit, lit(id, y < -5 ? 0.45 : 0.65)];
  const limb = (z, y0, y1) => (put) => {
    put(-2.6, y0, z - 2.6, 2.6, y1, z + 2.6, "frost"); put(-2.9, y0 + 4, z - 2.9, 2.9, y0 + 5.2, z + 2.9, "cyan"); put(-3, y0 - 3.4, z - 3, 3.4, y0, z + 3, "blue");
  };
  const ASTRONAUT = {
    body: part([0, 0, 0], null, (put) => {
      put(-13, -5, -6, -6, 9, 6, "glass"); put(-13.4, 2, -6.4, -6, 4, 6.4, "cyan"); put(-10.4, 9, 3, -9.6, 17, 3.8, "steel"); put(-10.9, 17, 2.5, -9.1, 18.8, 4.3, "ice", { glow: 0.9 });
      put(6, 1.6, -3.4, 7, 5.8, 3.4, "steel"); put(7, 3.4, -2.6, 7.2, 5, 1, "cyan", { glow: 0.8 });
    }, [P.skin(soft(-6, -8, -7, 6, 8, 7), SUIT)]),
    head: part([0, 8, 0], "body", (put) => {
      put(-7, 7.4, -8.4, 11, 9, 8.4, "cyan"); put(-7.6, 9, -8.6, -6, 23.6, 8.6, "frost");
      for (const z of [-9, 8]) { put(-7, 22.6, z, 12, 23.8, z + 1, "ice"); put(-7, 8.6, z, 12, 9.8, z + 1, "ice"); put(11, 9.6, z, 12, 22.8, z + 1, "ice"); }
      for (const y of [8.7, 22.7]) put(11, y, -8, 12, y + 1, 8, "ice"); put(-7, 23.6, -8.4, 11.6, 24, 8.4, "ice");
    }, face(9.5, FUR.tan)),
    armR: part([0, 5.6, 9], "body", limb(9.2, -4, 7.4)), armL: part([0, 5.6, -9], "body", limb(-9.2, -4, 7.4)),
    legR: part([0, -7, 3.6], "body", limb(3.7, -15, -5)), legL: part([0, -7, -3.6], "body", limb(-3.7, -15, -5)),
    // klucz w lewej ręce, tej bliżej widza: dokręca nim żagiel
    wrench: part([0, -6, -9.2], "armL", (put) => {
      put(-1, -14, -10.2, 1, -6, -8.2, "grey"); put(-3, -16, -10.4, 3, -14, -8, "grey"); for (const s of [-1, 1]) put(s * 2.2 - 0.9, -18.6, -10.4, s * 2.2 + 0.9, -16, -8, "grey");
    }),
  };
  // lina: ogniwa układane wzdłuż krzywej, w update()
  const LINKS = 8, TETHER = Object.fromEntries(Array.from({ length: LINKS }, (_, i) => ["link" + i, part([0, 0, 0], null, (put) => put(0, -0.7, -0.7, 32, 0.7, 0.7, i % 2 ? "ice" : "frost"))]));

  // Dźwig: kabina na obrotnicy, strome ramię z kraty, na linie płat nowego żagla. Ciemny i wysoko: złota bela na wysokości platform
  // wyglądała na coś, na co można wskoczyć.
  const BOOM = 7.6, ROPE = 1.5;
  const CRANE = {
    cab: part([0, 0, 0], null, (put, b) => {
      drum(b, "y", 0, 0, 0.75, 0, 0.35, "jetBand", { tint: STEELY });
      b.box(-0.8, 0.35, -0.7, 0.9, 1.7, 0.7, "jetPaint", inked("amber")); b.box(-0.85, 1.7, -0.75, 0.95, 1.82, 0.75, "jetPaint", inked("steel"));
      b.box(-0.82, 0.35, -0.72, 0.92, 0.6, 0.72, "jetPaint", inked("dark"));
      for (const z of [-0.74, 0.7]) b.box(-0.1, 0.85, z, 0.75, 1.5, z + 0.04, "jetGlow", { tint: INK.glass, glow: 0.25 });
      b.box(0.9, 0.85, -0.5, 0.94, 1.5, 0.5, "jetGlow", { tint: INK.glass, glow: 0.25 });
      b.box(-1.9, 0.4, -0.6, -0.8, 1.15, 0.6, "jetPaint", inked("steel")); for (const x of [-1.7, -1.3]) b.box(x, 0.38, -0.62, x + 0.18, 1.17, 0.62, "jetPaint", inked("amber"));
    }),
    boom: part([22, 46, 0], "cab", (put, b, tilt) => {
      const w = 0.07, tip = 0.12, half = (x) => x < 0.8 ? 0.12 + 0.2 * x / 0.8 : lerp(0.32, tip, (x - 0.8) / (BOOM - 0.8)), n = 9;
      tilt(22, 46, 0, 0, 0, 0, () => {
        for (let i = 0; i < n; i++) for (const [sy, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const a = i / n * BOOM, c = (i + 1) / n * BOOM, h = (half(a) + half(c)) / 2;
          b.box(a, sy * h - w / 2, sz * h - w / 2, c, sy * h + w / 2, sz * h + w / 2, "jetPaint", inked("amber"));
        }
      });
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n * BOOM, h = half(a), L = Math.hypot(BOOM / n, h * 2) / 2, up = Math.atan2(h * 2, BOOM / n) * (i % 2 ? 1 : -1);
        for (const z of [-1, 1]) tilt(22 + a * N, 46, z * h * N, 0, 0, up, () => b.box(-L, -0.025, -0.025, L, 0.025, 0.025, "jetPaint", inked("amber")));
        tilt(22 + a * N, 46 + h * N, 0, 0, up, 0, () => b.box(-L, -0.025, -0.025, L, 0.025, 0.025, "jetPaint", inked("amber")));
      }
      tilt(22 + BOOM * N, 46, 0, 0, 0, 0, () => { drum(b, "z", 0, 0, 0.2, -0.16, 0.16, "jetPaint", inked("steel")); b.box(-0.09, 0.2, -0.09, 0.09, 0.38, 0.09, "jetGlow", { tint: INK.ice, glow: 1 }); });
    }),
    rope: part([22 + BOOM * N, 46, 0], "boom", (put, b, tilt) => tilt(22 + BOOM * N, 46, 0, 0, 0, 0, () => b.box(-0.025, -ROPE, -0.025, 0.025, 0, 0.025, "jetPaint", inked("grey")))),
    load: part([22 + BOOM * N, 46 - ROPE * N, 0], "rope", (put, b, tilt) => tilt(22 + BOOM * N, 46 - ROPE * N, 0, 0, 0.4, 0, () => {
      b.box(-0.1, -0.35, -0.1, 0.1, 0.05, 0.1, "jetPaint", inked("orange")); b.box(-0.6, -0.45, -0.07, 0.6, -0.35, 0.07, "jetPaint", inked("grey"));
      b.box(-0.5, -1.9, -0.03, 0.5, -0.45, 0.03, "jetCells", { tint: [1, 1, 1] }); for (const x of [-0.56, 0.5]) b.box(x, -1.96, -0.05, x + 0.06, -0.45, 0.05, "jetPaint", inked("grey"));
    })),
  };

  // antena na wieży
  const DISH = {
    yoke: part([0, 0, 0], null, (put, b) => {
      drum(b, "y", 0, 0, 0.5, 0, 0.3, "jetPaint", inked("steel")); for (const z of [-0.62, 0.5]) b.box(-0.2, 0.2, z, 0.2, 1.5, z + 0.12, "jetPaint", inked("grey"));
    }),
    bowl: part([0, 40, 0], "yoke", (put, b, tilt) => tilt(0, 40, 0, 0, 0, 0, () => {
      for (const [r, a, c, ink] of [
        [0.55, -0.35, -0.1, "steel"], [1.15, -0.1, 0.06, "grey"], [1.6, 0.06, 0.2, "grey"], [1.28, 0.2, 0.22, "white"], [0.9, 0.22, 0.24, "grey"], [0.45, 0.24, 0.26, "steel"]
      ]) drum(b, "x", 0, 0, r, a, c, "jetPaint", inked(ink));
      b.box(0.22, -0.05, -0.05, 1.3, 0.05, 0.05, "jetPaint", inked("grey")); b.box(1.2, -0.16, -0.16, 1.5, 0.16, 0.16, "jetPaint", inked("orange"));
      for (let i = 0; i < 16; i++) tilt(0, 40, 0, i / 16 * Math.PI * 2, 0, 0, () => b.box(0.06, 1.5, -0.34, 0.4 - (i % 2) * 0.01, 1.72, 0.34, "jetPaint", inked("white")));      // obręcz
    })),
  };

  // wahadłowiec: dziobem w stronę +x, środek osi w kadłubie
  const SHUTTLE = {
    ship: part([0, 0, 0], null, (put, b) => {
      const ink = (x0, y0, z0, x1, y1, z1, name, o) => b.box(x0, y0, z0, x1, y1, z1, "jetPaint", inked(name, o));
      b.box(-2, -0.42, -0.5, 1.2, 0.36, 0.5, "jetBand", { tint: [1, 1.02, 1.06] }); b.box(-2, -0.3, -0.62, 1, 0.2, 0.62, "jetBand", { tint: [1, 1.02, 1.06] });
      ink(-1.9, 0.36, -0.34, 0.9, 0.54, 0.34, "white");
      ink(1.2, -0.4, -0.42, 1.6, 0.3, 0.42, "white"); ink(1.6, -0.36, -0.32, 1.95, 0.12, 0.32, "white"); drum(b, "x", -0.1, 0, 0.3, 1.95, 2.1, "jetPaint", inked("orange"));
      ink(0.95, 0.2, -0.36, 1.35, 0.44, 0.36, "dark"); b.box(1.2, 0.2, -0.44, 1.5, 0.36, 0.44, "jetGlow", { tint: INK.warm, glow: 0.7 });
      ink(-2, -0.5, -0.56, 1.5, -0.42, 0.56, "dark");
      for (const [x0, x1, w] of [[-2, -1.1, 1.95], [-1.1, -0.6, 1.55], [-0.6, -0.1, 1.15], [-0.1, 0.4, 0.8]]) {
        ink(x0, -0.42, -w, x1, -0.28, w, "white"); ink(x0, -0.48, -w, x1, -0.42, w, "dark");
      }
      for (const s of [-1, 1]) {
        ink(-2.05, -0.44, s * 1.75 - 0.2, -1.1, -0.26, s * 1.75 + 0.2, "orange"); ink(-1.7, -0.1, s * 0.625 - 0.01, -0.9, 0.12, s * 0.625 + 0.01, "black");
        ink(-1.4, -0.26, s * 0.63 - 0.01, -1.1, 0.02, s * 0.63 + 0.01, "black"); ink(0.1, -0.2, s * 0.625 - 0.01, 0.7, 0.14, s * 0.625 + 0.01, "black");
        ink(0.3, -0.06, s * 0.63 - 0.01, 0.85, 0.2, s * 0.63 + 0.01, "black");
      }
      for (const [x0, x1, y] of [[-2.05, -1.2, 0.8], [-2.1, -1.5, 1.15], [-2.15, -1.75, 1.45]]) ink(x0, 0.5, -0.07, x1, y, 0.07, "white"); ink(-2.17, 1.2, -0.09, -1.73, 1.47, 0.09, "orange");
      for (const z of [-0.34, 0.34]) drum(b, "x", 0, z, 0.26, -2.4, -2, "jetPaint", inked("steel"));
    }),
    fire: part([-2.4 * N, 0, 0], "ship", (put, b) => {
      for (const z of [-0.34, 0.34]) {
        b.box(-2.9, -0.16, z - 0.16, -2.4, 0.16, z + 0.16, "jetGlow", { tint: INK.ice, glow: 1 }); b.box(-3.6, -0.09, z - 0.09, -2.9, 0.09, z + 0.09, "jetGlow", { tint: INK.cyan, glow: 1 });
      }
    }),
  };

  // planetoidy: bryły ze skośnie ustawionych pudełek; [x, y nad drogą, z, promień]. Tylko z prawej: z lewej zasłaniałyby księżyc
  const ROCKS = [[58, 14, -62, 2], [52.8, 13.4, -65, 0.8], [63.6, 12.9, -60, 0.9], [71, 15, -66, 1.6], [49.6, 15, -63, 0.5]];
  const rock = (r, i) => part([0, 0, 0], null, (put, b, tilt) => {
    for (let j = 0; j < 5; j++) tilt(
      (hash(i, j, 1) - 0.5) * r * 26, (hash(i, j, 2) - 0.5) * r * 20, (hash(i, j, 3) - 0.5) * r * 26, hash(i, j, 4) * 3, hash(i, j, 5) * 3, hash(i, j, 6) * 3,
      () => { const a = r * (0.5 + hash(i, j, 7) * 0.3), c = r * (0.45 + hash(i, j, 8) * 0.25); b.box(-a, -c, -a * 0.8, a, c, a * 0.8, "jetRock"); }
    );
  });
  P.pack();

  // ==========================================================================
  //  Życie na kadłubie: to, co rusza się tuż przy przedniej ścianie i w szybach. Też kukiełki, w jednej siatce z gośćmi i maszynami
  // ==========================================================================
  // Obrazek z liter jak w art(), ale z płaskich pudełek: (x, y) = jego lewy górny róg w pikselach, y w górę. Tył też jest narysowany, więc może się obrócić
  const sprite = (put, x, y, z, rows, inks) => rows.forEach((row, j) => {
    for (let i = 0, e; i < row.length; i = e) {
      e = i + 1; while (row[e] === row[i]) e++;
      if (inks[row[i]]) put(x + i, y - j - 1, z, x + e, y - j, z + 0.6, { all: null, front: "jetPaint", back: "jetPaint" }, { tint: VX.dye(inks[row[i]]) });
    }
  });
  const TAU = Math.PI * 2, still = (fn) => part([0, 0, 0], null, fn), few = (n, name, fn) => Object.fromEntries(Array.from({ length: n }, (_, i) => [name + i, still((put, b, tilt) => fn(put, i, tilt))]));
  const drop = (r) => (put) => { put(-r, -r * 0.6, 0, r, r * 0.6, 0.6, "frost"); put(-r * 0.6, -r, 0, r * 0.6, r, 0.7, "frost"); put(-r * 0.6, 0, 0.6, r * 0.1, r * 0.7, 0.9, "white"); };
  const fan = (r) => ({
    fan: still((put, b, tilt) => {
      for (let i = 0; i < 4; i++) tilt(0, 0, 0, 0, 0, i / 4 * TAU, (put) => { put(-1.6, 2, 0.2, 2, r * 0.6, 0.8, "steel"); put(-3.2, r * 0.6, 0.2, 2.6, r, 0.9, "grey"); });
    })
  });
  const spin = (d, t, i) => { d.fan.rotation.z = i - t * 1.7; };
  const MOUSE = ["......pp..", "..ggggppg.", ".gggggggkg", "gggggggggP", ".gwwwwwgg.", "..f..f.f.."], MOUSE_INK = { g: "#9aa4bd", p: "#f3aeb2", k: "#1a1626", P: "#f27a8a", w: "#dfe5ee", f: "#f3aeb2" };
  const WING = ["YY..", "YoY.", "YYYY", ".YoY", ".YY."], RISE = [14, 18, 12];                          // RISE = wierzch glonów w rurach, jak w jetAlgae
  // obraz z HANG → { x, y: skąd liczą się piksele, od lewego górnego rogu obrazu; cast; move(kukiełka, czas, która z kolei) }
  const LIVING = {
    jetUpC: { x: 32, y: 28.5, cast: fan(11.5), move: spin },
    // koło włazu: ktoś w środku raz po raz próbuje je odkręcić
    jetHatch: {
      x: 32, y: 31, cast: {
        wheel: still((put, b, tilt) => {
          for (let i = 0; i < 12; i++) tilt(0, 0, 0, 0, 0, i / 12 * TAU, (put) => put(-2.9, 7.6, 4, 2.9, 10.8, 7 - (i % 2) * 0.1, "orange"));
          put(-1.7, -8, 4, 1.7, 8, 6.4, "orange"); put(-8, -1.7, 4, 8, 1.7, 6.2, "orange"); put(-2.6, -2.6, 4, 2.6, 2.6, 7.4, "grey");
        })
      },
      move(d, t, i) { const p = (t + i * 5) % 13; d.wheel.rotation.z = -1.7 * (VX.smoothstep(2, 4.5, p) - VX.smoothstep(8, 10, p)) + (p > 4.5 && p < 8 ? 0.05 * Math.sin(t * 5) : 0); }
    },
    // cielak śpi: kołdra oddycha, w górę lecą litery Z
    jetBunk: {
      x: 13, y: 12, cast: {
        quilt: still((put) => {
          for (let x = 17, e; x < 66; x = e) {
            const top = QUILT(x); e = x + 1; while (e < 66 && QUILT(e) === top) e++;
            put(x, -top - 6, 0.1, e, -top - 1, 0.4, "blue"); put(x, -top - 1, 0.1, e, -top, 0.45, "sky");
          }
        }),
        ...few(3, "z", (put) => sprite(put, -2, 2, 0.4, ["ZZZZ", "..Z.", ".Z..", "ZZZZ"], { Z: "#fff2cf" })),
      },
      move(d, t) {
        d.quilt.position.y = 0.9 + 0.9 * Math.sin(t * 1.4);
        for (let i = 0; i < 3; i++) {
          const p = (t * 0.17 + i / 3) % 1, z = i ? i === 1 ? d.z1 : d.z2 : d.z0;
          z.position.set(21 + 10 * p + Math.sin(p * 9), -14 + 11 * p, 0.5); z.scale.setScalar(Math.min(1, p * 5, (1 - p) * 5) * (0.6 + 0.5 * p) + 0.001);
        }
      }
    },
    // mleko w nieważkości zbija się w kulki
    jetKitchen: {
      x: 13, y: 12, cast: { ...few(4, "ball", (put, i) => drop([3.2, 2.3, 1.8, 1.4][i])(put)) },
      move(d, t) {
        d.ball0.position.set(34 + 4 * Math.sin(t * 0.21), -16 + 3 * Math.sin(t * 0.33), 1); d.ball1.position.set(41 + 4 * Math.sin(t * 0.27 + 2), -20 + 3 * Math.sin(t * 0.4 + 1), 2);
        d.ball2.position.set(37 + 6 * Math.sin(t * 0.31 + 4), -10 + 2.5 * Math.sin(t * 0.5 + 3), 0.6); d.ball3.position.set(43 + 3 * Math.sin(t * 0.4 + 5), -14 + 5 * Math.sin(t * 0.36 + 5), 1.4);
      }
    },
    // motyl między doniczkami
    jetPlants: {
      x: 13, y: 12, cast: {
        body: still((put) => put(-0.6, -2.5, -0.3, 0.6, 2.5, 0.6, "black")),
        wingR: part([0.5, 0, 0], "body", (put) => sprite(put, 0.5, 2.5, 0, WING, { Y: "#fff6c8", o: "#ffb05e" })),
        wingL: part([-0.5, 0, 0], "body", (put) => sprite(put, -4.5, 2.5, 0, WING.map((row) => [...row].reverse().join("")), { Y: "#fff6c8", o: "#ffb05e" })),
      },
      move(d, t) {
        const x = 35 + 27 * Math.sin(t * 0.23), flap = 0.55 + 0.5 * Math.sin(t * 6); d.body.position.set(x, -18.5 + 10 * Math.sin(t * 0.61 + 1), 3); d.body.rotation.z = -0.35 * Math.cos(t * 0.23);
        d.wingR.rotation.y = -flap; d.wingL.rotation.y = flap;
      }
    },
    // kot unosi się do góry nogami, koło niego kłębek włóczki
    jetCat: {
      x: 13, y: 12, cast: {
        cat: still((put) => sprite(put, -11, 6.5, 0.4, [...CAT].reverse(), CAT_INK)),
        tail: part([-10, 0, 0], "cat", (put) => { for (const [x0, y0, x1, y1] of [[-13, -1, -9.6, 1], [-14.2, 0, -12.4, 3.6], [-13.6, 3, -11.4, 4.6]]) put(x0, y0, 0.2, x1, y1, 0.35, "ginger"); }),
        yarn: still((put) => sprite(put, -4, 4, 1.4, ["..ddPP..", ".dPPddP.", "dPddPPPd", "PdPPPddP", "PPPPddPd", "dPPddPPd", ".PddPPd.", "..PPdd.."], { P: "#ea7fb4", d: "#c2578c" })),
      },
      move(d, t) {
        d.cat.position.set(20.5 + 2 * Math.sin(t * 0.31), -20.5 + 2.6 * Math.sin(t * 0.43 + 1), 0); d.cat.rotation.z = 0.28 * Math.sin(t * 0.24); d.tail.rotation.z = 0.35 * Math.sin(t * 1.1);
        d.yarn.position.set(12 + 3 * Math.sin(t * 0.2 + 2), -8.5 + 1.5 * Math.sin(t * 0.37), 0); d.yarn.rotation.z = t * 0.35;
      }
    },
    // mysz w serowni biega po górnej półce od kręgu do trójkąta sera i skubie
    jetCheese: {
      x: 13, y: 12 + SHELVES[0], cast: { mouse: still((put) => sprite(put, -5, 6, -0.3, MOUSE, MOUSE_INK)), tail: part([-5, 2.5, 0], "mouse", (put) => put(-10, 2, -0.2, -5, 2.8, 0.2, "pink")) },
      move(d, t) {
        const p = t % 15, x = 21 + 29 * (VX.smoothstep(3, 5.2, p) - VX.smoothstep(10, 12.2, p)), run = (p > 3 && p < 5.2) || (p > 10 && p < 12.2);
        const turn = Math.PI * (1 - VX.smoothstep(2.3, 2.9, p) + VX.smoothstep(9.3, 9.9, p)); d.root.scale.z = 0.3 * PX;      // odwraca się jak kartka; spłaszczona, więc nie przebije szyby
        d.mouse.position.set(x, run ? Math.abs(Math.sin(t * 14)) * 0.9 : 0, 5.4); d.mouse.rotation.set(0, turn, run ? 0 : 0.1 * Math.max(0, Math.sin(t * 7)));
        d.tail.rotation.z = 0.3 * Math.sin(t * (run ? 9 : 1.6));
      }
    },
    // bąbelki w rurach z glonami
    jetAlgae: {
      x: 0, y: 0, cast: { ...few(9, "bubble", (put, i) => { const r = 1 + (i * 7 % 3) * 0.4; put(-r, -r, 0, r, r, 0.4, "foam"); put(-r * 0.6, 0, 0.4, 0, r * 0.6, 0.6, "white"); }) },
      move(d, t) {
        for (let i = 0; i < 9; i++) {
          const tube = i % 3, p = (t * (0.13 + (i * 5 % 4) * 0.02) + i * 0.37) % 1, bubble = d[BUBBLES[i]], top = RISE[tube];
          bubble.position.set(15 + tube * 17 + ((i * 11) % 7 - 3) + 0.8 * Math.sin(t * 1.3 + i), -47 + (45 - top) * p, 4.4); bubble.scale.setScalar(Math.min(1, p * 8, (1 - p) * 12) + 0.001);
        }
      }
    },
    // krowa z godła mruga jednym okiem
    jetCow: {
      x: 51, y: 29, cast: { lid: still((put) => { put(-0.2, -4.2, 4.2, 4.2, 0.2, 4.6, "white"); put(0, -3, 4.6, 4, -2, 4.8, "black"); }) },
      move(d, t) { d.show("lid", t % 6 > 5.6); }
    },
    jetMeter: {
      x: 42, y: 13, cast: { needle: still((put) => put(-0.6, -1.2, 6.2, 0.6, 4.4, 6.7, "orange")) },
      move(d, t, i) { d.needle.rotation.z = -0.2 + 0.6 * Math.sin(t * 0.5 + i * 2) + 0.07 * Math.sin(t * 6.3 + i); }
    },
  };
  const BUBBLES = Object.keys(LIVING.jetAlgae.cast);
  // w szybach: wentylator i strzałka, która podskakuje obok przycisku plecaka
  const ARROW = {
    arrow: still((put) => {
      for (const [w, y] of [[1.6, 9.5], [3.2, 6.5], [4.8, 3.5]]) put(-w, y, 0, w, y + 3, 0.6, "cyan", { glow: 0.85 });
      for (const y of [-12.5, -6.5, -0.5]) put(-1.6, y, 0, 1.6, y + 4, 0.6, "cyan", { glow: 0.85 });
    })
  };
  const hop = (d, t, i) => { const p = (t * 0.8 + i * 0.3) % 1; d.arrow.position.y = 5 * (p < 0.55 ? Math.sin(p / 0.55 * Math.PI / 2) : 1 - VX.smoothstep(0.7, 1, p)) - 2; };
  // Wierzch mapy to dla krowy niewidzialna ściana: gdy jej dotknie, w tym miejscu zapala się na chwilę kreska, która rozbiega się na boki
  const RIPPLE = Object.fromEntries([0, 14, 27, 39, 50].map((x, i) => ["ring" + i, still((put) => {
    for (const s of x ? [-1, 1] : [0]) put(s * x - 6 + i * 0.6, 0, 0, s * x + 6 - i * 0.6, 3.4 - i * 0.4, 1, i < 2 ? "ice" : "cyan", { glow: 1 });
  })]));
  const RINGS = Object.keys(RIPPLE);

  // ==========================================================================
  //  Barwy modułów i światło na poszyciu
  // ==========================================================================
  // Cienka szyba tuż przed przednią ścianą mnoży to, co jest za nią, więc niczego nie zasłania: każdy moduł dostaje swój odcień, po blachach wędrują
  // smugi słońca i błękitne plamy światła odbitego od planety, a listwą pod drogą biegną światełka w stronę bramy.
  // [od kolumny, do kolumny, mnożnik barwy]; odcienie jak smaki mleka, zawsze ciemniejsze od drogi
  const MODULES = [[-5, 3, [0.97, 0.98, 0.97]], [7, 12, [1.1, 1, 0.8]], [16, 22, [0.87, 1.03, 0.9]], [26, 33, [0.97, 0.98, 0.97]], [37, 53, [1.12, 0.9, 0.89]]];
  const SHEEN = {
    vertex: `
attribute vec3 tone; attribute vec2 kind; varying vec2 vAt; varying vec2 vKind; varying vec3 vTone;
void main() { vAt = position.xy; vTone = tone; vKind = kind; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    // kind.x: 0 = blacha, 1 = listwa pod drogą, 2 = światło na dnie szybu (kind.y: który to jego odcinek)
    fragment: `
uniform float uTime; uniform sampler2D uNoise; varying vec2 vAt; varying vec2 vKind; varying vec3 vTone;
float noise( vec2 p ) { return textureLod( uNoise, p / 8.0, 0.0 ).r; }
void main() {
  vec2 p = ( floor( vAt * 32.0 ) + 0.5 ) / 32.0; vec3 col = vTone;
  if ( vKind.x > 1.5 ) col *= floor( vKind.y ) < mod( uTime * 1.4, 8.0 ) ? 1.05 : 0.62;
  else if ( vKind.x > 0.5 ) { float run = mod( p.x - uTime * 1.6, 9.0 ); col *= run > 8.2 ? 1.4 : run > 6.6 ? 1.0 : 0.72; }
  else {
    float low = noise( p * vec2( 0.42, 0.7 ) + uTime * vec2( 0.05, 0.035 ) ) * 0.65 + noise( p * 1.3 - uTime * vec2( 0.04, 0.07 ) ) * 0.35;
    col *= mix( vec3( 1.0 ), vec3( 0.94, 1.05, 1.19 ), floor( clamp( ( low - 0.42 + ( 2.5 - p.y ) * 0.05 ) * 6.0, 0.0, 1.0 ) * 3.0 ) / 3.0 );
    float sun = mod( p.x - p.y * 0.6 - uTime * 0.6, 14.0 ); if ( sun < 2.4 || ( sun > 3.0 && sun < 3.5 ) ) col *= 1.15;
  }
  gl_FragColor = vec4( col * 0.5, 1.0 );
}`,
  };
  // whole(c, r) = czy na mapie z początku stoi tu klocek. Zwraca { mesh, set(c, deep, czy) }: szyba nad wyrąbanym klockiem znika
  function sheen(env, F, side, whole) {
    const { cols, rows } = env.world, at = [], tone = [], kind = [], mine = new Map(), WHITE = [1, 1, 1];
    const quad = (x0, y0, x1, y1, z, ink, what, k0 = 0, k1 = 0) => { at.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); for (const k of [k0, k1, k1, k0]) { tone.push(...ink); kind.push(what, k); } };
    for (let c = -side; c < cols + side; c++) for (let deep = 0; deep < F; deep++) {
      if (c >= 0 && c < cols && !whole(c, rows - F + deep)) continue;
      const from = at.length, y = F - deep - 1, [, , ink] = MODULES.find(([a, e]) => c >= a && c <= e) || [0, 0, WHITE], sill = /^jetSill_0_(\d)/.exec(FRONT.get(key(c, deep)) || "");
      quad(c, y, c + 1, y + (deep ? 1 : 1 - 10 * PX), 0.735, deep === 4 ? WHITE : ink, 0);
      if (!deep) quad(c, y + 1 - 12.6 * PX, c + 1, y + 1 - 9.4 * PX, 0.5 + 1.2 * PX, WHITE, 1);
      if (sill) { const i = +sill[1], a = i ? 0 : 10, e = i < 2 ? N : 22; quad(c + a * PX, y + 13 * PX, c + e * PX, y + 19 * PX, 0.5 + 2.2 * PX, WHITE, 2, (i * N + a - 10) / 13, (i * N + e - 10) / 13); }
      mine.set(key(c, deep), [from, at.length]);
    }
    const g = env.own(new THREE.BufferGeometry()), index = []; for (let i = 0; i < at.length / 3; i += 4) index.push(i, i + 1, i + 2, i, i + 2, i + 3);
    const place = new THREE.BufferAttribute(new Float32Array(at), 3), kept = place.array.slice();
    g.setAttribute("position", place); g.setAttribute("tone", new THREE.BufferAttribute(new Float32Array(tone), 3));
    g.setAttribute("kind", new THREE.BufferAttribute(new Float32Array(kind), 2)); g.setIndex(index);
    const mat = env.own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime, uNoise: { value: env.own(VX.water.waves()) } }, vertexShader: SHEEN.vertex, fragmentShader: SHEEN.fragment,
      ...VX.TINTING,
    }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = "jet sheen"; mesh.frustumCulled = false; env.scene.add(mesh);
    return {
      mesh, set(c, deep, on) {
        const own = mine.get(key(c, deep)); if (!own) return;
        if (on) for (let i = own[0]; i < own[1]; i++) place.array[i] = kept[i]; else place.array.fill(0, own[0], own[1]);
        place.needsUpdate = true;
      }
    };
  }

  // ---------- co i kiedy robią ----------
  // Ogrodniczka chodzi alejką szklarni: [co robi, ile sekund, dokąd idzie]; potem wraca do początku listy
  const ROUTE = [["water", 5], ["walk", 4, 40.1], ["water", 5], ["wave", 4], ["walk", 6, 42.9], ["water", 5], ["look", 3], ["walk", 8, 38.7], ["wave", 4]], START = 38.7;
  const LOOP = ROUTE.reduce((sum, [, sec]) => sum + sec, 0), AISLE = -5.55;
  // stan w chwili t: co robi, od ilu sekund (sec) i jaka to część całości (k), gdzie stoi (x) i w którą stronę idzie (way)
  const NOW = { what: "", k: 0, x: START, way: 0, sec: 0 };
  function rota(t) {
    let at = t % LOOP, x = START;
    for (const [what, sec, to = x] of ROUTE) {
      if (at < sec) { NOW.what = what; NOW.sec = at; NOW.k = at / sec; NOW.way = Math.sign(to - x); NOW.x = lerp(x, to, NOW.k); return NOW; }
      at -= sec; x = to;
    }
    return NOW;
  }

  VX.theme(LAND, {
    light: { sun: [-0.5, 0.85, 0.75], sunColor: "#fffaf0", sunPower: 3, sky: "#b8c8ee", ground: "#4a86d8", ambient: 1.35, haze: "#8cc0ee", hazeFrom: 8, hazeTo: 200 },
    ground,
    spikes: clampJaws, gate,
    matter: { top: ["jetLip", "jetDeck0"], body: ["jetPlate0", "jetFoil0"], deep: ["jetShaft0", "jetFoil1"] },
  });

  VX.add(LAND, (env) => {
    const big = { value: 1 }; VX.sky(env, { ramp: SKY, code: sky, uniforms: { uBig: big } });
    const { world, own } = env, F = world.floor, mat = own(VX.tex.material()), cut = own(VX.tex.material({ alpha: 0.5, wind: true }));
    const show = (b, material, name, order) => { const mesh = new THREE.Mesh(own(b.geometry()), material); mesh.name = name; if (order) mesh.renderOrder = order; env.scene.add(mesh); return mesh; };
    const hung = [], { solid, leafy } = VX.scenery({ x: [-24, 78], y: [-6, 22], z: [-26, 2] }).build(env, { floor: () => -1e3, quads: [14000, 1500], draw: (k) => station(k, F, hung) });
    const built = [show(solid, mat, "jet station"), show(leafy, cut, "jet masts")];
    const glass = new VX.Builder(); panes(glass, F); show(glass, own(VX.tex.material({ transparent: true, opacity: 0.3, depthWrite: false })), "jet glass", 1);

    // ---------- koło: obraca się wokół osi zwróconej prawie do widza ----------
    // Ciemne i niebieskie, bo jest daleko: w barwie platform zlewało się z nimi w jedno
    const dim = (name, k) => ({ tint: INK[name].map((v, i) => v * [0.42, 0.5, 0.72][i] * k) }), RIM = { tint: [0.33, 0.41, 0.62] };
    const ring = new VX.Builder(), PARTS = 18, R = 5.2, L = 2 * R * Math.tan(Math.PI / PARTS), turn = new THREE.Matrix4();
    for (let i = 0; i < PARTS; i++) {
      ring.transform(turn.makeRotationZ(i / PARTS * Math.PI * 2));
      const gold = i % 6 === 0, half = (R - 0.5) * Math.tan(Math.PI / PARTS) - 0.01;      // człony stykają się od wewnątrz, na zewnątrz widać między nimi stal
      ring.box(-half, R - 0.5, -0.75, half, R + 0.45, 0.75, gold ? "jetPaint" : "jetBand", gold ? dim("orange", 1) : RIM);
      ring.box(-L / 2, R - 0.36, -0.6, L / 2, R + 0.3, 0.6, "jetPaint", dim("steel", 0.8));
      if (!gold) for (const x of [-0.5, 0.14]) ring.box(x, R - 0.16, 0.75, x + 0.36, R + 0.14, 0.78, "jetGlow", { tint: INK.warm.map((v) => v * 0.7), glow: 1 });
      if (gold) {
        for (const z of [-0.3, 0.3]) ring.box(-0.12, 1, z - 0.12, 0.12, R - 0.5, z + 0.12, "jetPaint", dim("white", 1));
        ring.box(-0.4, 1.9, -0.5, 0.4, 2.6, 0.5, "jetBand", RIM);
      }
    }
    ring.transform(null); drum(ring, "z", 0, 0, 1.15, -0.9, 0.9, "jetBand", RIM); drum(ring, "z", 0, 0, 0.8, 0.9, 1.1, "jetPaint", dim("steel", 0.8));
    const wheel = new THREE.Group(); wheel.position.set(26.5, F + 6.3, -36); wheel.rotation.set(0.3, -0.5, 0); env.scene.add(wheel);
    const rim = show(ring, mat, "jet wheel"); wheel.add(rim);
    // oś się nie obraca: na jej końcu jest węzeł z portem po lewej, do którego dobija wahadłowiec
    const node = new VX.Builder(); drum(node, "z", 0, 0, 0.5, 1.1, 2.4, "jetPaint", dim("grey", 1)); node.box(-0.8, -0.8, 2.3, 0.8, 0.8, 3.7, "jetBand", { tint: RIM.tint.map((v) => v * 1.25) });
    drum(node, "x", 0, 3, 0.5, -1.2, -0.8, "jetPaint", dim("orange", 1.2)); node.box(-0.3, -0.3, 3.7, 0.3, 0.3, 3.75, "jetGlow", { tint: INK.warm.map((v) => v * 0.8), glow: 1 });
    node.box(-0.05, 0.8, 2.95, 0.05, 2.6, 3.05, "jetPaint", dim("grey", 1));
    wheel.add(show(node, mat, "jet wheel hub"));

    // ---------- goście, maszyny i życie na kadłubie: jeden zespół, więc jedno rysowanie ----------
    const top = world.rows - F, SIDE = 5, whole = (c, r) => "#XD".includes(world.land.map[r][c]), cells = [], living = [];      // top = rząd pokładu
    for (const [band, deep] of [["up", 0], ["mid", 2], ["low", 4]]) for (const [c, name] of HANG[band]) if (LIVING[name] && c >= 0 && c < world.cols) {
      const { x, y, cast, move } = LIVING[name]; living.push({ cast, move, x: c + x * PX, y: F - deep - y * PX, z: 0.5, c, r: top + deep, wide: TILES[name][0].length, tall: TILES[name].length });
    }
    for (let c = 1, no = 0; c < world.cols; c++) if (!whole(c, top) && whole(c - 1, top)) {      // szyby: co drugi jest lustrzany, tak jak w ground()
      const at = (px) => c + (no % 2 ? 3 * N - px : px) * PX;
      living.push({ cast: ARROW, move: hop, x: at(43.8), y: 1 + 42 * PX, z: REAR + 2.7 * PX, c, r: 0, wide: 0, tall: 0 });
      if (no === 1) living.push({ cast: fan(13), move: spin, x: at(67), y: 1 + 88 * PX, z: REAR + 5.2 * PX, c, r: 0, wide: 0, tall: 0 });
      no++;
    }
    const { dolls } = P.troupe(
      env, [...living.map(({ cast }) => cast), GARDENER, ASTRONAUT, TETHER, CRANE, DISH, SHUTTLE, RIPPLE, ...ROCKS.map(([, , , r], i) => ({ rock: rock(r, i) }))], { name: "jet folk", shadow: false }
    );
    living.forEach((one, i) => { one.doll = dolls[i]; one.doll.root.position.set(one.x, one.y, one.z); one.on = true; one.no = i; });
    const [cow, diver, tether, crane, dish, shuttle, ripple, ...rocks] = dolls.slice(living.length);
    crane.root.position.set(10.2, F - 0.15, -6.4); dish.root.position.set(52, F + 6.6, -4.8); rocks.forEach((doll, i) => doll.root.position.set(ROCKS[i][0], F + ROCKS[i][1], ROCKS[i][2]));
    // astronautka wisi na krótkiej linie przy prawym żaglu, tam gdzie nie ma żadnej platformy; HOOK = zaczep na jego ramie
    const HOOK = [44, F + 7.9, -20], WALK = [46.4, F + 7, -19.4], links = Object.keys(TETHER).map((id) => tether[id]);
    diver.root.scale.multiplyScalar(0.76); tether.root.position.set(...HOOK); cow.root.scale.multiplyScalar(1.1);

    // Lot wahadłowca policzony z góry co ćwierć sekundy, w układzie koła: przylatuje z lewej, stoi w porcie, cofa się i odlatuje w górę
    const FLIGHT = 76, RATE = 4, PORT = new THREE.Vector3(-3.35, 0.1, 3), path = [];
    for (let i = 0, x = 0, y = 0; i <= FLIGHT * RATE; i++) {
      const t = i / RATE, leave = t - 50;
      let pitch = 0, fire = 0;
      if (t < 20) { const k = 1 - t / 20; x = -95 * k * k * k; y = 7 * k * k; pitch = -0.12 * k; fire = t < 8 ? 1 : t < 17 ? 0.35 : 0; }
      else if (leave < 0) { x = 0; y = 0; }
      else if (leave < 7) { x = -5 * smoothstep(0, 7, leave); fire = 0.15; }
      else {
        const v = 0.4 + (leave - 7) * 0.55; pitch = 1.25 * smoothstep(0, 7, leave - 7); x += Math.cos(pitch) * v / RATE * (pitch > 0.6 ? 1 : 0.2); y += Math.sin(pitch) * v / RATE;
        fire = Math.min(1, (leave - 7) / 3);
      }
      path.push([x, y, pitch, fire]);
    }
    shuttle.root.quaternion.copy(wheel.quaternion); shuttle.root.scale.multiplyScalar(1.05);

    // ---------- światła: poświaty lamp, silników i mrugające powoli światła pozycyjne (nigdy czerwone) ----------
    const FLAME = 0.6;
    const blink = (x, y, z, color, phase) => ({ at: [x, F + y, z], r: 0.55, color, power: 1, beat: 1, speed: 0.22, phase, cover: 0 });
    const lights = VX.halos(env, [
      ...HULL.filter(([, kind]) => kind === "engines").flatMap(([x], i) => BELLS.map(([dx, k], j) => ({
        at: [x + dx, -1.35 - 2 * k, -0.9 + BEHIND], r: 1.5 * k, color: "#58cfff", power: FLAME, beat: 0.35, speed: 0.12, phase: i * 0.3 + j * 0.13, cover: 0
      }))),
      blink(-2.4, 11.15, -4.4, "#c4f7ff", 0), blink(-8, 12.5, -21, "#8dffc0", 0.5), blink(37.6, 15.2, -19, "#c4f7ff", 0.3), blink(42.4, 15.2, -20.6, "#8dffc0", 0.8), blink(58, 12, -22, "#c4f7ff", 0.6),
    ]);

    // ---------- maszyny pod kadłubem ----------
    // Kto wyrąbie dziurę na wylot, ma w niej zobaczyć planetę, a nie wierzch maszyny, który wygląda jak dno. Maszyna odpada więc razem z klockiem,
    // na którym wisiała, i wraca z nim: jej wierzchołki zwijają się do punktu.
    const machines = HULL.map(([x, kind], i) => ({
      from: Math.max(0, Math.floor(x - 0.1)), to: Math.min(world.cols - 1, Math.floor(x + WIDE[kind] + 0.1)), on: true,
      engine: kind === "engines" ? HULL.slice(0, i).filter(([, other]) => other === kind).length : -1,
      parts: built.map(({ geometry }, j) => { const at = geometry.attributes.position, a = hung[i][j] * 3, e = hung[i][j + 2] * 3; return { at, a, e, kept: at.array.slice(a, e) }; })
    }));
    function hang(smoke) {
      for (const m of machines) {
        let on = true; for (let c = m.from; c <= m.to; c++) if (!world.block(c, world.rows - 1)) on = false;
        if (on === m.on) continue;
        m.on = on; for (const { at, a, e, kept } of m.parts) { if (on) at.array.set(kept, a); else at.array.fill(0, a, e); at.needsUpdate = true; }
        if (m.engine >= 0) for (let j = 0; j < BELLS.length; j++) lights.power(m.engine * BELLS.length + j, on ? FLAME : 0);
        if (smoke && !on) for (let j = 0; j < 14; j++) env.parts.fx.spawn(
          VX.bits.SMOKE, m.from + (j + 0.5) / 14 * (m.to - m.from + 1), -0.3 - hash(j, 1, 7), -1.6 - hash(j, 2, 7),
          (hash(j, 3, 7) - 0.5) * 0.03, -0.01 - hash(j, 4, 7) * 0.02, 0, 0.35 + hash(j, 5, 7) * 0.3, 40 + hash(j, 6, 7) * 30, PUFF, 0
        );
      }
    }
    const PUFF = VX.dye("#cfdaea"), STEAM = VX.dye("#f4f8ff");

    // ---------- życie na kadłubie ----------
    const film = sheen(env, F, SIDE, whole), vents = HANG.mid.filter(([c, name]) => name === "jetVent" && c >= 0).map(([c]) => c);
    // po wyrąbaniu albo powrocie klocka: znika to, co na nim było albo pod nim wisiało
    function settle(smoke) {
      hang(smoke);
      for (const one of living) {
        let on = true; for (let i = 0; i < one.wide * one.tall; i++) if (!world.block(one.c + i % one.wide, one.r + Math.floor(i / one.wide))) on = false;
        if (on !== one.on) { one.on = on; one.doll.root.position.y = on ? one.y : -300; }
      }
      for (let c = 0; c < world.cols; c++) for (let deep = 0; deep < F; deep++) { const on = world.block(c, top + deep), a = c * F + deep; if (cells[a] !== on) { cells[a] = on; film.set(c, deep, on); } }
    }
    let spread = 9, puff = 0;                                      // sekundy od dotknięcia wierzchu mapy; kroki do następnego obłoczku z kratki

    // ---------- ruch ----------
    const from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3(), AXIS = new THREE.Vector3(1, 0, 0), belt = new THREE.Vector3();
    // punkt liny k = 0..1 (krzywa od haka do pasa astronautki), w pikselach od haka
    const along = (out, k, X, Y, Z, t) => {
      const a = 1 - k, b = 3 * a * a * k, c = 3 * a * k * k, d = k * k * k;
      return out.set(b * 26 + c * (X - 10) + d * X, b * (-34 + 8 * Math.sin(t * 0.23)) + c * (Y - 44) + d * Y, b * 14 + c * (Z + 10) + d * Z);
    };
    let heading = 0;
    return {
      reset() { settle(false); spread = 9; },
      on(type) { if (type === "break" || type === "restore") settle(true); },
      tick() {                                                     // co parę sekund jedna z kratek w kadrze wypuszcza obłoczek
        if (--puff > 0 || world.dead) return;
        puff = 200;
        for (const c of vents) if (Math.abs(c + 1 - env.hero.x) < 9 && world.block(c, top + 2) && world.block(c, top + 3)) {
          for (let i = 0; i < 10; i++) env.parts.fx.spawn(
            VX.bits.SMOKE, c + 0.4 + i % 4 * 0.2, F - 2.4 - i % 3 * 0.22, 0.72, (i % 4 - 1.5) * 0.002, 0.005 + i % 2 * 0.003, 0.004,
            0.18 + i % 3 * 0.06, 50 + i * 5, STEAM, 0, 1, i * 3
          );
          break;
        }
      },
      update(dt) {
        const { t } = VX.clock, wave = Math.sin;
        // edge = kraniec obrazu w stopniach od szczytu planety, gdy kamera patrzy w bok, w stronę marszu; tarcza opada do niego
        // najwyżej o 6 stopni, więc także w bardzo szerokim oknie za krową na pokładzie jest planeta, a nie czerń (84 = R w obrazie nieba)
        const edge = 57.3 * Math.tan(Math.atan(1 / env.camera.projectionMatrix.elements[0]) + 0.06) + 3; big.value = Math.max(1, (edge * edge / 12 + 3) / 84);
        rim.rotation.z = t * 0.05;
        // ogrodniczka
        const { what, x, way: side, sec, k } = rota(t), walking = what === "walk", pouring = what === "water" ? smoothstep(0, 0.8, sec) * (1 - smoothstep(4, 4.8, sec)) : 0,
          waving = what === "wave" ? smoothstep(0, 0.5, sec) * (1 - smoothstep(3.3, 3.9, sec)) : 0;
        heading = VX.approach(heading, walking ? side < 0 ? 0.85 - Math.PI : -0.85 : what === "water" ? -1 : -1.4, 5, dt);      // zawsze trochę twarzą do widza
        cow.root.position.set(x, F + GLASS.floor + (walking ? Math.abs(wave(sec * 5)) * 0.03 : 0), AISLE); cow.root.rotation.y = heading;
        cow.legR.rotation.z = walking ? wave(sec * 5) * 0.5 : 0; cow.legL.rotation.z = -cow.legR.rotation.z;
        cow.armR.rotation.z = pouring * 0.9 + (walking ? 0.15 : 0); cow.can.rotation.z = -pouring * 1.35 - (walking ? 0.15 : 0); cow.show("water", pouring > 0.9); cow.water.position.y = 9 - (t * 9) % 4;
        cow.armL.rotation.set(waving * -0.3, 0, walking ? -cow.legL.rotation.z * 0.7 : waving * (2.6 + wave(t * 7) * 0.3));
        cow.head.rotation.set(waving * wave(t * 3.5) * 0.12, what === "look" ? wave(k * 6.28) * 0.5 : 0, -0.12 * pouring);
        // astronautka: kołysze się na linie i dokręca ramę żagla, co jakiś czas odwraca się do widza i macha
        const hello = Math.min(1, pulse(t % 19, 3, 8) * 2), dx = WALK[0] + 0.25 * wave(t * 0.13), dy = WALK[1] + 0.3 * wave(t * 0.19 + 1);
        diver.root.position.set(dx, dy, WALK[2]); diver.root.rotation.set(0.1 * wave(t * 0.21), -2.35 + 0.75 * hello + 0.15 * wave(t * 0.11), 0.2 + 0.12 * wave(t * 0.16));
        diver.armL.rotation.z = 1.75 + 0.12 * wave(t * 0.4); diver.wrench.rotation.x = 0.5 * wave(t * 1.1);
        diver.armR.rotation.set(-hello * (2.3 + 0.35 * wave(t * 5)), 0, (0.9 + 0.2 * wave(t * 0.33 + 2)) * (1 - hello));
        diver.legR.rotation.z = -0.5 + 0.2 * wave(t * 0.29); diver.legL.rotation.z = 0.2 + 0.25 * wave(t * 0.25 + 1); diver.head.rotation.y = 0.15 * wave(t * 0.3);
        belt.set((dx - HOOK[0]) * N, (dy - HOOK[1]) * N - 4, (WALK[2] - HOOK[2]) * N); along(from, 0, belt.x, belt.y, belt.z, t);
        for (let i = 0; i < LINKS; i++) {
          const link = links[i]; along(to, (i + 1) / LINKS, belt.x, belt.y, belt.z, t); way.subVectors(to, from); const l = way.length(); link.position.copy(from);
          link.quaternion.setFromUnitVectors(AXIS, way.divideScalar(l)); link.scale.x = l / N; from.copy(to);
        }
        // życie na kadłubie; daleko za kadrem nic się nie rusza
        const reach = env.frame.cols / 2 + 5;
        for (let i = 0; i < living.length; i++) { const one = living[i]; if (one.on && Math.abs(one.x - env.camera.position.x) < reach) one.move(one.doll, t, one.no); }
        spread += dt; if (world.hero.y < 0.5 && !world.dead && spread > 0.6) { spread = 0; ripple.root.position.set(env.hero.x, world.rows + 0.24, 0); }
        for (let i = 0; i < RINGS.length; i++) { const p = (spread - i * 0.07) / 0.3; ripple[RINGS[i]].scale.set(1, p > 0 && p < 1 ? 1 - p * p : 0, 1); }
        // dźwig
        const lift = 1.41 + 0.03 * wave(t * 0.09);
        crane.cab.rotation.y = Math.PI + 0.75 * wave(t * 0.12); crane.boom.rotation.z = lift; crane.rope.rotation.z = -lift + 0.035 * wave(t * 0.8);
        crane.load.rotation.set(0, 0.5 * wave(t * 0.17), 0.05 * wave(t * 0.8 - 0.8));
        dish.yoke.rotation.y = -2 + 0.9 * wave(t * 0.12); dish.bowl.rotation.z = 0.4 + 0.12 * wave(t * 0.07);
        for (let i = 0; i < rocks.length; i++) rocks[i].rock.rotation.set(t * 0.03 * (i % 2 ? 1 : -1), t * (0.02 + i * 0.006), i);
        // wahadłowiec
        const f = (t % FLIGHT) * RATE, n = Math.floor(f), A = path[n], B = path[n + 1];
        from.set(lerp(A[0], B[0], f - n), lerp(A[1], B[1], f - n), 0).add(PORT).applyQuaternion(wheel.quaternion).add(wheel.position); shuttle.root.position.copy(from);
        shuttle.ship.rotation.z = lerp(A[2], B[2], f - n); const fire = lerp(A[3], B[3], f - n); shuttle.fire.scale.x = fire * (0.9 + 0.1 * wave(t * 23));
      },
    };
  }, LAND);
})();
