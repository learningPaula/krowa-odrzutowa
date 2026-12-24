// ==========================================================================
//  Kraina 5, Jaszczurka na Dyskotece: potańcówka w starej stodole.
//  Jaszczurka, lasery i głośniki są w disco-cast.js.
//
//  Co dziecko ma zapamiętać:
//    1. scenę, która tańczy: szklane płyty świecą pod nogami, a pod nimi skacze korektor
//    2. wielką lustrzaną kulę; plamki światła z niej wędrują po całej stodole
//    3. DJ KOZA za pulpitem na tle słońca z lampek
//    4. MLECZNY BAR z neonem i krową za ladą
//    5. kolejkę do toalety, która drepcze z nogi na nogę
//
//  Układ (z = w głąb, F = scena, H = próg wyższej podłogi w głębi):
//    48 .. 13      parkiet, który widać tylko w wąskim oknie: stoliki, bele, balony, rysunki kredą; ginie w mroku
//    13 .. 5       parkiet przed sceną, goście widziani od tyłu, ciemni
//    0.5 .. -2.5   scena; na obu końcach wieże głośników, za nimi kurtyna
//    -4 .. -9      parkiet niżej niż scena: tańczące zwierzęta, widać je od pasa w górę
//    -9 .. -16     wyższa podłoga: maszty ze światłami, po lewej stoliki, po prawej bar
//    -20 .. -25    DJ i słońce (na lewo od środka), kula (na prawo od środka)
//    -27           ściana z desek w ramie z belek; od niej dach wznosi się aż nad tył sceny, a tam zamyka go szczyt z desek
//  Czerwone są tu tylko lasery. Rytm: 124 uderzenia na minutę, ale nic dużego nie mruga częściej niż co dwa uderzenia.
// ==========================================================================
"use strict";
(() => {
  const { hash, dye, swap } = VX, N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, LAND = "disco";
  const { brush } = VX.tex, paint = VX.tex.painter(LAND), { grain, variants } = brush, { drum, poster, round } = VX.shapes;
  const FLAT = { dither: 0 }, BEAT = 124 / 60;                     // uderzeń na sekundę

  // ---------- gdzie co stoi; wysokości y liczone od sceny ----------
  // near, front = dokąd sięga parkiet z cieniami i dokąd zupełnie ciemny; ridge = dokąd wznosi się dach (nad samą sceną nic nie może wisieć),
  // gable = jak wysoko sięga szczyt. Najwięcej z tego widzi okno 320 × 1180
  const HALL = { dance: -2.3, high: -1.5, step: -9, back: -27, near: 24, front: 48, ridge: -1, gable: 42, eaves: 10.2, slope: 0.62, from: -18, to: 74 };
  const BALL = { x: 28.5, y: 6.9, z: -21, r: 3.6 }, SUN = { x: 19.3, y: 2.9, z: -24.5, r: 6 }, DESK = { x: 19.3, z: -19.5, top: 3, dj: 0.7 }, BAR = { x0: 32, x1: 44.5, z: -14.5 }, DOOR = { x: -2.6, z: -26.4 };
  const MAST = { x: 10.4, z: -10.2, top: 3.7 }, MOON = { x: 46.9, y: 4.6 }, PERCH = { y: 12.2, z: -20.8 }, MIXER = { x: 23.4, z: 10 };      // maszt ze światłami; okno na noc w przęśle przed bramą; belka pod dachem; stół akustyka
  const HANGER = { y: 19.5, z: -1 };                             // tu kończą się liny z disco-cast.js (ROOF); y liczone od zera mapy
  const TABLES = { far: [[-4.4, -13.5], [1.6, -14.6], [6.6, -13.2], [51, -13.5], [57, -15]], near: [[3.2, 17.4], [18.6, 16.6], [33.8, 17.6], [48, 16.8]] };
  const CHALK = [[0, 10.6, 18.6], [7, 26.4, 17.4], [3, 41, 17.6], [2, 5.4, 27], [1, 19.6, 26], [5, 33.6, 28], [6, 45, 27]];      // kredowe rysunki: [obrazek z ICONS, x, z]
  const LANTERNS = [[-3, -13, 2.6, "violet"], [-1, -14, 1.6, "turquoise"], [1, -12.6, 2.4, "yellow"], [3, -13.6, 1.4, "blue"], [7, -13, 1.6, "violet"], [9, -13.8, 2.2, "yellow"], [11, -12.8, 1.5, "turquoise"],
    [-2, -6, 3.2, "yellow"], [0, -5, 4.4, "blue"], [2, -6.4, 2.8, "violet"], [4, -5.4, 4.2, "turquoise"], [6, -6, 3, "yellow"], [8, -5.2, 4.6, "violet"], [10, -6.2, 3.2, "blue"]];

  // ---------- barwy ----------
  const HEX = {
    white: "#f4eefb", cream: "#ffeccb", bulb: "#ffd98a", yellow: "#ffd84d", turquoise: "#35e0d0", blue: "#4f7dff", violet: "#8a5cff", pink: "#e667d4", rose: "#ff9fe6", peach: "#ffb070",
    steel: "#a79fcb", grey: "#6f6695", dark: "#2c2547", black: "#17122a", wood: "#6b4a4c", woodDark: "#3f2b3a", velvet: "#54256e", gold: "#d9a648", milk: "#e9e6f7", night: "#1b1430", hay: "#c99a4e", cocoa: "#8d6152", berry: "#a08be0",
    // goście: barwy przytłumione, bo stoją w cieniu za sceną i nie mogą się równać z jaszczurką
    pig: "#b3769a", pigLight: "#d39ab6", pigDark: "#8c5678", wool: "#a79fce", woolLight: "#c3bce6", face: "#40304f", horse: "#7a4f4b", mane: "#33233a", muzzle: "#a57f76", feather: "#bdb4dc", beak: "#dd9a48",
    hare: "#8b83b6", hareIn: "#b993b4", cat: "#96694f", catDark: "#66453f", dog: "#93755a", dogDark: "#53393a", goat: "#cfc6de", horn: "#7d6a6e", cow: "#d8d2ea", owl: "#7d6156", owlLight: "#b99a84", eye: "#efe9ff", pupil: "#160f26",
  };
  const INK = Object.fromEntries(Object.entries(HEX).map(([name, hex]) => [name, dye(hex)]));
  const RAMP = brush.ramps({
    steel: ["#17132a", "#221c3b", "#30284f", "#433867", "#5a4c84", "#766aa3", "#9a90c4", "#c4bce4"],
    glass: ["#5a4d92", "#6d5fa8", "#8274bd", "#998cd0", "#b5aae2"],
    cell: ["#0f0b1d", "#171129", "#221a3a", "#30264e"],
    cone: ["#0c0918", "#151024", "#201933", "#2e2547", "#41365f", "#5a4e7c"],
    box: ["#b98d5a", "#d9b27a", "#f0d3a0", "#fbe8c6", "#fff6e2"],
    bulb: ["#ffc766", "#ffe3a3", "#fff3d2"],
    plank: ["#2b1a22", "#3b242b", "#4d3136", "#604042", "#75524f", "#8c675d"],
    beam: ["#1f121b", "#2c1a23", "#3d262e", "#50343a", "#664749"],
    parquet: ["#1f1430", "#2a1b3d", "#37254c", "#45305c", "#553d6c"],
    velvet: ["#1f0f33", "#301748", "#45215f", "#5d2f79", "#784293", "#9558ac"],
    hay: ["#5f4030", "#7f5a37", "#a47a41", "#c49a50", "#dfbd6e"],
    // drobiazgi na przedniej ścianie: po dwa, trzy odcienie
    cream: ["#a8977f", "#d8c7a4", "#f3e5c3"], amber: ["#9a6a35", "#c8934a", "#e8bd72", "#f6d998"], teal: ["#1c7f80", "#2fb5ae", "#6fe6da"], sun: ["#b07f24", "#e0b03a", "#ffd95c"], lilac: ["#4a3590", "#7552cc", "#a58af0"], sky: ["#2c479c", "#4a74e0", "#8aa8ff"], ink: ["#120d20", "#1d1633", "#2b2148"], case: ["#251e45", "#352c60", "#483d7e", "#6054a0", "#8478c2"],
  });

  // ---------- obrazki ----------
  paint("discoPaint", (t) => t.fill(["#e6e6e6", "#f4f4f4", "#ffffff"], (x, y) => grain(t, x, y, 5, 9, 1) * 0.6 + grain(t, x, y, 13, 13, 2) * 0.4), FLAT);      // kolor daje tint
  paint("discoGlow", (t) => t.fill(["#ffffff"], 0), FLAT);
  variants("discoGlass", 2).forEach((id) => paint(id, (t) => {                 // płyta sceny: jasne szkło w stalowej ramie
    t.fill(RAMP.glass, (x, y) => 0.62 + (((x + y) % 32) < 7 ? 0.2 : 0) + (grain(t, x, y, 4, 4, 1) - 0.5) * 0.2);
    for (let i = 0; i < N; i++) for (const [x, y] of [[i, 0], [i, 31], [0, i], [31, i]]) t.put(x, y, RAMP.steel, 0.52);
    for (let i = 1; i < 31; i++) for (const [x, y, v] of [[i, 1, 0.95], [1, i, 0.95], [i, 30, 0.2], [30, i, 0.2]]) t.put(x, y, RAMP.glass, v);
  }, FLAT));
  paint("discoSteel", (t) => t.fill(RAMP.steel, (x, y) => 0.52 + (grain(t, x, y, 2, 16, 1) - 0.5) * 0.3 + (x === 0 ? 0.12 : 0) - (y === 31 ? 0.12 : 0)), FLAT);
  paint("discoLip", (t) => t.fill(["#8f84bd", "#b3a9d9", "#d5cdf0", "#efeafd"], (x, y) => y < 3 ? 0.9 : 0.6 + (grain(t, x, y, 3, 16, 1) - 0.5) * 0.3), FLAT);
  paint("discoBoxTop", (t) => {                                    // wierzch platformy: mleczne szkło
    t.fill(RAMP.box, (x, y) => 0.78 + (grain(t, x, y, 3, 3, 1) - 0.5) * 0.2);
    for (let i = 0; i < N; i++) { t.put(i, 0, RAMP.box, 0.3); t.put(i, 31, RAMP.box, 0.95); }
  }, FLAT);
  const marquee = (t) => t.fill(RAMP.box, (x, y) => 0.7 - Math.abs(y - 15.5) / 32 * 0.4 + (grain(t, x, y, 3, 5, 1) - 0.5) * 0.12);
  paint("discoBoxFace", (t) => marquee(t).shine(0, 0, 31, 31, 0.55), FLAT);
  variants("discoPlank", 4).forEach((id, no) => paint(id, (t) => {             // ściana stodoły: deski w pionie
    t.fill(RAMP.plank, (x, y) => { const b = x >> 3; return 0.5 + (hash(b, no, 5) - 0.5) * 0.24 + (grain(t, x, y, 16, 3, 1 + b) - 0.5) * 0.24; });
    for (let b = 0; b < 4; b++) for (let y = 0; y < N; y++) { t.put(b * 8 + 7, y, RAMP.plank, 0.12); t.add(b * 8, y, 0.08); }
    for (let b = 0; b < 4; b++) if (hash(b, no, 9) < 0.35) { const y = 5 + Math.floor(hash(b, no, 10) * 22); t.blob(b * 8 + 3.5, y, 2, 2.6, RAMP.plank, 0.18, 0, 0.1); }
  }, FLAT));
  paint("discoBeam", (t) => brush.timber(t, RAMP.beam, false), FLAT); paint("discoBeamAcross", (t) => brush.timber(t, RAMP.beam, true), FLAT);
  variants("discoFloor", 4).forEach((id, no) => paint(id, (t) => {             // parkiet
    t.fill(RAMP.parquet, (x, y) => { const row = y >> 3, b = (x + row * 13 + no * 7) >> 4; return 0.5 + (hash(b, row, no, 5) - 0.5) * 0.4 + (grain(t, x, y, 3, 16, 1) - 0.5) * 0.25; });
    for (let y = 7; y < N; y += 8) for (let x = 0; x < N; x++) t.put(x, y, RAMP.parquet, 0.08);
  }, FLAT));
  paint("discoHay", (t) => {
    t.fill(RAMP.hay, (x, y) => 0.5 + (grain(t, x, y, 4, 20, 1) - 0.5) * 0.7 + (grain(t, x, y, 12, 12, 2) - 0.5) * 0.3);
    for (const x of [9, 10, 22, 23]) for (let y = 0; y < N; y++) t.put(x, y, RAMP.hay, x % 2 ? 0.12 : 0.9);
  }, FLAT);
  // lampa z rysunkiem w takiej samej kremowej skrzyni jak szyldy: kremowe pudełko znaczy "tu można stanąć"
  const ICONS = [
    ["teal", ["0001100", "0001110", "0001011", "0001000", "0111000", "1111000", "0110000"]], ["sun", ["0001000", "0011100", "1111111", "0111110", "0111110", "0110110", "1100011"]],
    ["lilac", ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000", "0000000"]], ["sky", ["0111110", "1111111", "1011101", "1111111", "1011101", "1100011", "0111110"]],
    ["sun", ["0000110", "0001100", "0011000", "0111110", "0001100", "0011000", "0100000"]], ["lilac", ["0011100", "0111110", "1110111", "1101011", "1110111", "0111110", "0011100"]],
    ["sky", ["0011110", "0111000", "1110000", "1110000", "1110000", "0111000", "0011110"]], ["teal", ["1000001", "1111111", "0101010", "0111110", "1111111", "1011101", "0111110"]],
  ], SHOWS = [[2, 3, 0, 1], [5, 4, 7, 6], [1, 0, 5, 3]];          // cztery lampy na platformę, każda platforma ma inne
  ICONS.forEach(([ramp, rows], no) => paint("discoLamp" + no, (t) => {
    marquee(t); t.rect(5, 6, 26, 25, RAMP.ink, 0.6); t.rect(6, 7, 25, 24, RAMP[ramp], (x, y) => 0.5 + (x < 8 || y < 9 ? 0.2 : 0) - (x > 23 || y > 22 ? 0.25 : 0));
    rows.forEach((row, j) => [...row].forEach((dot, i) => { if (dot === "1") t.rect(9 + i * 2, 9 + j * 2, 10 + i * 2, 10 + j * 2, RAMP.cream, 0.95); })); t.shine(0, 0, 31, 31, 0.55).shine(6, 7, 25, 24, 0.8);
  }, FLAT));
  // plakaty na ścianie stodoły: z daleka czytelne są tylko duże kształty
  const poster2 = (name, paper, fn) => VX.tex.mural(name, 2, 2, (t) => {
    t.fill(RAMP[paper], (x, y) => 0.35 + (grain(t, x, y, 3, 3, 1) - 0.5) * 0.2); fn(t);
    for (let i = 0; i < 64; i++) for (const [x, y] of [[i, 0], [i, 63], [0, i], [63, i], [i, 1], [1, i]]) t.put(x, y, RAMP.cream, 0.7);
  }, { ...FLAT, lands: LAND });
  const rays = (t, cx, cy, ramp) => { for (let y = 2; y < 62; y++) for (let x = 2; x < 62; x++) if (Math.floor((Math.atan2(y - cy, x - cx) / TAU + 1) * 14) % 2) t.put(x, y, ramp, 0.55); };
  const POSTERS = [
    poster2("discoPosterCow", "lilac", (t) => {                    // krowa w okularach
      rays(t, 32, 40, RAMP.sky); t.rect(19, 22, 45, 47, RAMP.cream, 0.95); t.rect(35, 22, 45, 33, RAMP.ink, 0.5); t.rect(15, 43, 49, 55, RAMP.lilac, 0.95); for (const x of [22, 40]) t.rect(x, 48, x + 2, 50, RAMP.ink, 0.3);
      for (const x of [9, 46]) t.rect(x, 24, x + 9, 30, RAMP.ink, 0.5); for (const x of [19, 41]) t.rect(x, 14, x + 4, 21, RAMP.hay, 0.7); t.rect(17, 31, 47, 33, RAMP.ink, 0.1); t.rect(19, 33, 30, 39, RAMP.ink, 0.1); t.rect(35, 33, 46, 39, RAMP.ink, 0.1); t.rect(21, 34, 23, 36, RAMP.teal, 0.9); t.rect(37, 34, 39, 36, RAMP.teal, 0.9);
    }),
    poster2("discoPosterDisc", "teal", (t) => { const cut = (r, ramp, v) => { for (let y = 2; y < 62; y++) for (let x = 2; x < 62; x++) if (Math.hypot(x - 31.5, y - 31.5) < r) t.put(x, y, ramp, v); }; cut(26, RAMP.ink, 0.4); cut(20, RAMP.ink, 0.7); cut(19, RAMP.ink, 0.4); cut(15, RAMP.ink, 0.7); cut(14, RAMP.ink, 0.4); cut(9, RAMP.sun, 0.8); cut(2, RAMP.ink, 0); }),
    poster2("discoPosterMilk", "sky", (t) => {                     // koktajl ze słomką
      rays(t, 30, 36, RAMP.lilac); for (let y = 20; y < 56; y++) { const w = 13 - (y - 20) * 0.14; t.rect(Math.round(31 - w), y, Math.round(31 + w), y, y < 27 ? RAMP.cream : RAMP.lilac, y < 27 ? 0.5 : 0.95 - (y - 27) * 0.006); }
      t.rect(17, 17, 45, 20, RAMP.cream, 0.95); for (let y = 6; y < 27; y++) t.rect(38 - Math.round((y - 6) * 0.2), y, 41 - Math.round((y - 6) * 0.2), y, y % 6 < 3 ? RAMP.sun : RAMP.cream, 0.9); for (const [x, y] of [[24, 12], [30, 9], [33, 13]]) t.rect(x, y, x + 5, y + 5, RAMP.cream, 0.95);
    }),
  ];
  paint("discoNight", (t) => {                                     // księżyc za oknem stodoły
    t.fill(RAMP.sky, (x, y) => 0.18 + (31 - y) * 0.002); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (Math.hypot(x - 17, y - 15) < 9.5 && Math.hypot(x - 21, y - 12) > 8) t.put(x, y, RAMP.cream, 0.95);
    for (const [x, y] of [[3, 5], [28, 24], [6, 26], [27, 3]]) t.put(x, y, RAMP.cream, 0.9);
  }, FLAT);
  paint("discoStars", (t) => { t.fill(RAMP.sky, 0.18); for (const [x, y, v] of [[5, 7, 0.9], [19, 4, 0.5], [26, 17, 0.9], [11, 22, 0.5], [22, 28, 0.9]]) t.put(x, y, RAMP.cream, v); }, FLAT);
  const CURTAIN = VX.tex.mural("discoCurtain", 2, 2, (t) => t.fill(RAMP.velvet, (x, y) => { const u = (x / 64 * 3 + Math.sin(y / 64 * TAU) * 0.06) % 1; return 0.45 + 0.34 * Math.sin((u + 0.2) * TAU) + (VX.noise(x * 0.5, y * 0.12, 3, 32) - 0.5) * 0.12; }), { dither: 0.4, lands: LAND });

  // ---------- przednia ściana sceny ----------
  // [od kolumny, ile kolumn, co]. Rzędy obrazków od góry: 0 = pod brzegiem, 1, 2 = cokół
  const WALL = [
    [-5, 3, "grille"], [-2, 2, "stickers"], [0, 2, "bass"], [2, 7, "eq"], [9, 2, "cables"], [11, 3, "tape"], [14, 7, "eq"], [21, 2, "bass"], [23, 3, "mice"],
    [26, 7, "eq"], [33, 3, "meters"], [36, 6, "eq"], [42, 2, "stickers"], [44, 2, "bass"], [46, 2, "cables"], [48, 5, "grille"],
  ];
  const EQ = { left: 8, right: 24, top: 18, rows: 10, w: 8, h: 6 };             // okno korektora w pikselach: brzegi, pierwszy rząd, wielkość komórki
  // stalowa skrzynia sceny: górny pas w cieniu brzegu, na dole cokół z listwą
  function chassis(t) {
    t.fill(RAMP.steel, (x, y) => 0.4 + (grain(t, x, y, 3, 14, 1) - 0.5) * 0.16 + (y > 82 ? -0.14 : 0) - (y < 14 ? 0.12 : 0));
    for (let x = 0; x < t.W; x++) { t.put(x, 82, RAMP.steel, 0.62); t.put(x, 83, RAMP.steel, 0.16); t.put(x, 95, RAMP.steel, 0.1); }
    t.raise(0, 84, t.W - 1, 93, 2);
  }
  const frame = (t, x0, y0, x1, y1, out) => {                                  // rama: światło z lewej góry
    t.rect(x0, y0, x1, y1, RAMP.steel, 0.55); t.raise(x0, y0, x1, y1, out);
    for (let x = x0; x <= x1; x++) { t.put(x, y0, RAMP.steel, 0.85); t.put(x, y1, RAMP.steel, 0.25); }
    for (let y = y0; y <= y1; y++) { t.put(x0, y, RAMP.steel, 0.75); t.put(x1, y, RAMP.steel, 0.3); }
  };
  const TILES = {
    eq: VX.tex.mural("discoEq", 3, 3, (t) => {
      chassis(t);
      for (const [x0, y0, x1, y1] of [[3, 13, 92, 16], [3, 79, 92, 81], [3, 13, 6, 81], [89, 13, 92, 81]]) frame(t, x0, y0, x1, y1, 4);
      t.rect(7, 17, 88, 78, RAMP.cell, 0.1);
      for (let r = 0; r < EQ.rows; r++) for (let c = 0; c < 10; c++) {
        const x = 8 + c * EQ.w, y = EQ.top + r * EQ.h; t.rect(x, y, x + 6, y + 4, RAMP.cell, 0.5); for (let i = 0; i < 7; i++) t.put(x + i, y, RAMP.cell, 0.8);
      }
    }, { ...FLAT, lands: LAND }),
    bass: VX.tex.mural("discoBass", 2, 3, (t) => {
      chassis(t); frame(t, 2, 13, 61, 81, 3); t.rect(4, 15, 59, 79, RAMP.cone, 0.42);
      const ring = (cx, cy, r, v) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r; if (d < 1) t.put(x, y, RAMP.cone, v(d, (x + 0.5 - cx + y + 0.5 - cy) / r)); } };
      ring(32, 53, 25, (d, l) => d > 0.9 ? 0.95 : d > 0.74 ? 0.25 + (d > 0.8 && d < 0.84 ? 0.3 : 0) : d > 0.3 ? 0.35 + d * 0.5 + l * 0.12 : 0.75 - l * 0.2);
      ring(18, 21, 5.5, (d, l) => d > 0.8 ? 0.9 : 0.3 - l * 0.2); ring(46, 21, 5.5, (d, l) => d > 0.8 ? 0.9 : 0.3 - l * 0.2);
    }, { ...FLAT, lands: LAND }),
    grille: VX.tex.mural("discoGrille", 3, 3, (t) => {
      chassis(t); frame(t, 2, 14, 93, 80, 3); t.rect(5, 17, 90, 77, RAMP.cone, 0.3);
      for (let y = 18; y < 77; y++) for (let x = 6; x < 90; x++) if ((x + (y >> 1) % 2) % 3 && y % 2) t.put(x, y, RAMP.cone, 0.55 + (47 - x + 40 - y) * 0.003);
    }, { ...FLAT, lands: LAND }),
  };
  // ---------- znaleziska na przedniej ścianie: to, co się na nich rusza, jest w LIVING ----------
  const inset = (t, x0, y0, x1, y1, ramp, v) => {                              // wnęka w ramie: pod górnym i lewym brzegiem leży cień
    frame(t, x0, y0, x1, y1, 3); t.rect(x0 + 2, y0 + 2, x1 - 2, y1 - 2, ramp, v);
    for (let x = x0 + 2; x <= x1 - 2; x++) t.add(x, y0 + 2, -0.25); for (let y = y0 + 2; y <= y1 - 2; y++) t.add(x0 + 2, y, -0.2);
  };
  const plate = (t, x0, y0, x1, y1, ramp, out = 0) => {                        // płytka ze światłem na górnym i lewym brzegu
    t.rect(x0, y0, x1, y1, ramp, 0.5); if (out) t.raise(x0, y0, x1, y1, out);
    for (let x = x0; x <= x1; x++) { t.put(x, y0, ramp, 0.95); t.put(x, y1, ramp, 0.1); } for (let y = y0; y <= y1; y++) { t.put(x0, y, ramp, 0.85); t.put(x1, y, ramp, 0.15); }
  };
  const disc = (t, cx, cy, r, ramp, v) => { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r) t.put(x, y, ramp, typeof v === "function" ? v(x, y) : v); };
  const wall = (name, w, fn) => VX.tex.mural(name, w, 3, (t) => { chassis(t); fn(t); }, { ...FLAT, lands: LAND });
  Object.assign(TILES, {
    // kaseta magnetofonowa
    tape: wall("discoTape", 3, (t) => {
      inset(t, 3, 14, 92, 80, RAMP.ink, 0.5); plate(t, 9, 19, 86, 76, RAMP.case, 3);
      plate(t, 14, 23, 81, 63, RAMP.cream); t.raise(14, 23, 81, 63, 4);
      for (const [y, ramp] of [[26, RAMP.teal], [28, RAMP.sun], [30, RAMP.lilac]]) t.rect(16, y, 79, y + 1, ramp, 0.6);
      brush.text(t, "HITY OBORY", 20, 34, RAMP.ink, { v: 0.2 }); t.rect(23, 44, 72, 61, RAMP.ink, 0.35); for (let x = 23; x < 73; x++) t.put(x, 44, RAMP.ink, 0);
      disc(t, 34, 53, 8.4, RAMP.case, 0.3); disc(t, 62, 53, 8.4, RAMP.case, 0.3); t.rect(40, 47, 55, 59, RAMP.ink, 0.6);
      t.rect(24, 67, 71, 74, RAMP.case, 0.3); for (const x of [30, 44, 58]) t.rect(x, 69, x + 6, 72, RAMP.ink, 0.1); for (const [x, y] of [[11, 21], [82, 21], [11, 72], [82, 72]]) t.rect(x, y, x + 1, y + 1, RAMP.steel, 0.95);
    }),
    // wskaźniki głośności; zamiast czerwonego końca skali jest fioletowy
    meters: wall("discoMeters", 3, (t) => {
      inset(t, 3, 14, 92, 80, RAMP.case, 0.35);
      for (const x0 of [8, 50]) {
        plate(t, x0, 18, x0 + 37, 53, RAMP.ink, 4); t.rect(x0 + 2, 20, x0 + 35, 51, RAMP.amber, (x, y) => 0.85 - Math.hypot(x - x0 - 18.5, y - 30) / 60);
        for (let i = 0; i <= 10; i++) { const a = (i / 10 - 0.5) * 1.7, big = i % 5 === 0 ? 5 : 3; for (let r = 0; r < big; r++) t.put(x0 + 18.5 + Math.sin(a) * (22 + r), 50 - Math.cos(a) * (22 + r), i > 6 ? RAMP.lilac : RAMP.ink, 0.4); }
        t.shine(x0 + 2, 20, x0 + 35, 51, 0.45);
      }
      brush.text(t, "MU", 12, 58, RAMP.cream, { v: 0.6 }); brush.text(t, "MUUU!", 58, 58, RAMP.sun, { v: 0.7 });
      for (let i = 0; i < 5; i++) { disc(t, 14 + i * 17, 73, 4, RAMP.steel, 0.6); t.put(14 + i * 17, 70, RAMP.ink, 0); t.put(14 + i * 17, 71, RAMP.ink, 0); }
      t.line(30, 61, 52, 61, RAMP.steel, 0.8); t.line(50, 59, 52, 61, RAMP.steel, 0.8); t.line(50, 63, 52, 61, RAMP.steel, 0.8);
    }),
    // klub myszy: oświetlona dziura w scenie
    mice: wall("discoMice", 3, (t) => {
      plate(t, 14, 15, 81, 24, RAMP.ink); brush.text(t, "KLUB SEREK", 20, 17, RAMP.teal, { v: 0.9 }); t.shine(19, 16, 77, 23, 0.9);
      inset(t, 8, 26, 87, 80, RAMP.amber, 0.35); t.rect(10, 28, 85, 66, RAMP.amber, (x, y) => 0.3 + ((x >> 2) % 2) * 0.14 + 0.42 * (1 - Math.min(1, Math.hypot(x - 48, y - 44) / 46)));
      t.rect(10, 67, 85, 78, RAMP.lilac, (x, y) => ((x >> 3) + (y >> 2)) % 2 ? 0.75 : 0.25);
      for (let x = 10; x < 86; x += 8) { const ramp = [RAMP.teal, RAMP.lilac, RAMP.sky][(x >> 3) % 3]; for (let j = 0; j < 4; j++) t.rect(x + j, 30 + j, x + 6 - j, 30 + j, ramp, 0.6); } t.line(10, 29, 85, 29, RAMP.ink, 0.6);
      plate(t, 12, 52, 28, 56, RAMP.sun); t.rect(14, 46, 25, 51, RAMP.sun, 0.8); t.put(17, 48, RAMP.sun, 0); t.put(22, 49, RAMP.sun, 0); t.rect(14, 57, 15, 66, RAMP.ink, 0.5); t.rect(25, 57, 26, 66, RAMP.ink, 0.5);      // ser na stoliku
      t.shine(10, 28, 85, 78, 0.5);
    }),
    // tablica z gniazdami i kablami
    cables: wall("discoCables", 2, (t) => {
      inset(t, 3, 14, 60, 80, RAMP.case, 0.4);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { disc(t, 12 + i * 13, 23 + j * 12, 4, RAMP.steel, 0.75); disc(t, 12 + i * 13, 23 + j * 12, 2.4, RAMP.ink, 0.1); }
      for (const [a, b, ramp, low] of [[12, 38, RAMP.teal, 58], [25, 51, RAMP.sun, 66], [38, 12, RAMP.lilac, 72]]) {
        for (let i = 0; i <= 60; i++) { const u = i / 60, x = a + (b - a) * u, y = 23 + 12 * u + 4 * (low - 30) * u * (1 - u); t.rect(Math.round(x) - 1, Math.round(y), Math.round(x) + 1, Math.round(y) + 1, ramp, 0.45 + (u < 0.5 ? 0.25 : 0)); }
        disc(t, a, 23, 3, ramp, 0.8); disc(t, b, 35, 3, ramp, 0.8);
      }
      for (const [i, ramp] of [[0, RAMP.teal], [1, RAMP.sun], [2, RAMP.teal]]) { t.rect(44 + i * 5, 72, 46 + i * 5, 74, ramp, 0.8); t.shine(44 + i * 5, 72, 46 + i * 5, 74); }
    }),
    // siatka głośnika z naklejkami z tras
    stickers: wall("discoStickers", 2, (t) => {
      frame(t, 2, 14, 61, 80, 3); t.rect(5, 17, 58, 77, RAMP.cone, 0.3); for (let y = 18; y < 77; y++) for (let x = 6; x < 58; x++) if ((x + (y >> 1) % 2) % 3 && y % 2) t.put(x, y, RAMP.cone, 0.55);
      plate(t, 10, 22, 37, 34, RAMP.sun); brush.text(t, "MUU!", 13, 25, RAMP.ink, { v: 0.2 });
      disc(t, 46, 44, 9.5, RAMP.cream, 0.9); disc(t, 46, 44, 8, RAMP.teal, 0.55); for (const [x, y] of [[42, 41], [49, 41]]) t.rect(x, y, x + 1, y + 2, RAMP.ink, 0.1); for (let i = -4; i <= 4; i++) t.put(46 + i, 47 + Math.round((16 - i * i) / 8), RAMP.ink, 0.1);
      for (let j = 0; j < 12; j++) { const w = [1, 1, 2, 7, 6, 5, 4, 4, 5, 3, 2, 1][j]; t.rect(20 - w, 48 + j, 19 + w, 48 + j, RAMP.lilac, 0.95 - j * 0.03); }
      plate(t, 28, 62, 55, 72, RAMP.sky); brush.text(t, "LALA", 31, 64, RAMP.cream, { v: 0.9 });
    }),
  });
  const FRONT = new Map(), key = (c, deep) => c * 8 + deep;
  for (const [from, wide, kind] of WALL) for (let i = 0; i < wide; i++) for (let deep = 0; deep < 3; deep++) {
    const row = TILES[kind][deep], n = row.length; FRONT.set(key(from + i, deep), row[wide > n || kind === "eq" ? i === 0 ? 0 : i === wide - 1 ? n - 1 : 1 + (i - 1) % (n - 2) : i]);
  }

  // ---------- scena i platformy (terrain.js) ----------
  // Wszystkie platformy to kremowe pudła z żarówkami: w rzędzie MARQUEE z napisem, wyżej z czterema barwnymi lampami.
  // Ozdoby w głębi są odwrotnie: ciemna tablica i jasne litery
  const SHIFTS = [0.12, 0.22, 0.14], CONES = [[[0, 17]], [[-0.62, 13], [0.62, 13]], []];      // wieże głośników: o ile która skrzynia jest krzywo; głośniki: [x od środka skrzyni, promień w pikselach]
  const GATE_ROOM = 0.62;                                          // tyle miejsca za mapą zajmuje prawa noga łuku bramy
  const MARQUEE = 8, WORDS = ["HOP HOP!", "TAŃCZ!", "LA LA LA"];
  const BULBS = { rows: [5.5, 26.5], out: 2 };                      // żarówki na brzegu platformy: rzędy i wypukłość w pikselach, jedna co 8 pikseli
  // pudełko z miarami w pikselach wokół punktu; skin = nazwa barwy z INK albo obrazek
  const pixels = (b, x, y, z) => (x0, y0, z0, x1, y1, z1, skin, o = {}) => b.box(
    x + x0 * PX, y + y0 * PX, z + z0 * PX, x + x1 * PX, y + y1 * PX, z + z1 * PX, INK[skin] ? { all: o.glow ? "discoGlow" : "discoPaint", ...o.skin } : skin,
    INK[skin] ? { ...o, tint: INK[skin] } : o
  );
  const inked = (name, o = {}) => ({ ...o, tint: INK[name] });
  function ground(g) {
    const lamps = new Map();
    platformsOf(g.env.world).filter(({ r }) => r < MARQUEE).forEach(({ c, n, r }, no) => { for (let i = 0; i < n; i++) lamps.set(key(c + i, r), "discoLamp" + SHOWS[no % 3][i % 4]); });
    const { SIDE, was } = g, outside = (c, z = 0) => z < 0 ? c < 0 || c >= g.cols : c < -1 || c > g.cols;
    function picture(x, y, z, face) {
      const { cols, rows, floorRow } = g, r = rows - 1 - y, stage = r >= floorRow, covered = was(x, r - 1, z) || (r === floorRow && outside(x, z));
      if (face === "top") return covered ? "discoSteel" : stage ? "discoGlass" + (x + z & 1) : "discoBoxTop";
      const next = face === "left" ? x - 1 : face === "right" ? x + 1 : x;
      if (next < -SIDE || next >= cols + SIDE) return null;
      if (!stage) return face === "front" ? lamps.get(key(x, r)) || "discoBoxFace" : "discoSteel";
      return face === "front" && z === 0 ? FRONT.get(key(x, r - floorRow)) : "discoSteel";
    }
    // Brzeg sceny: jasna listwa, pod nią pasek ciepłego światła. [wiersz od, do, o ile wystaje, świecenie]
    const LIP = [[0, 2, 3, 0], [2, 8, 4, 0], [9, 11, 1.5, 0.9]], RIM = [[0, 3, 2, 0], [29, 32, 2, 0]];
    function edge(b, p, c, y, z, side, openLeft, openRight) {
      const T = y + 1, stage = y < g.floorY;
      for (const [r0, r1, px, glow] of stage ? LIP : RIM) {
        const out = px * PX, a = c - (openLeft ? out : 0), e = c + 1 + (openRight ? out : 0), skin = { all: glow ? "discoGlow" : ["discoLip", 0, 1 - r1 * PX], back: null }, o = glow ? inked("bulb", { glow }) : {};
        if (side === "front") b.box(a, T - r1 * PX, z + 0.5, e, T - r0 * PX, z + 0.5 + out, skin, o);
        else if (side === "left") b.box(c - out, T - r1 * PX, z - 0.5, c, T - r0 * PX, z + 0.5, { ...skin, right: null }, o);
        else b.box(c + 1, T - r1 * PX, z - 0.5, c + 1 + out, T - r0 * PX, z + 0.5, { ...skin, left: null }, o);
      }
      if (!stage && side === "front") for (let i = 0; i < 4; i++) for (const row of BULBS.rows) b.box(c + (i * 8 + 2.5) * PX, T - (row + 1.5) * PX, z + 0.5, c + (i * 8 + 5.5) * PX, T - (row - 1.5) * PX, z + 0.5 + BULBS.out * PX, { all: "discoGlow", back: null }, inked("bulb", { glow: 1 }));
    }
    function under(b, p, c, y) {
      pixels(b, c + 0.5, y, 0)(-16, -3, -13, 16, 0, 13, "dark", { ao: [0.8, 0.8] });      // nic niżej: tu jaszczurka uderza głową
    }
    // uchwyty linek, napisy na szyldach i wieże głośników na obu końcach: wyższe niż skok jaszczurki
    function still(b) {
      const { floorY: F, cols, rows } = g;
      for (const p of platformsOf(g.env.world)) for (const x of ropesOf(p)) { b.box(x - 0.11, p.y - 0.4, -0.6, x + 0.11, p.y + 0.1, -0.5, "discoPaint", inked("grey")); b.box(x - 0.07, p.y - 0.06, LINE - 0.08, x + 0.07, p.y + 0.06, -0.6, "discoPaint", inked("steel")); }
      for (let c = 0, no = 0; c < cols; c++) if (was(c, MARQUEE) && !was(c - 1, MARQUEE)) { let n = 1; while (was(c + n, MARQUEE)) n++; words(b, WORDS[no++ % WORDS.length], c + n / 2, rows - MARQUEE - 0.5, 0.5 + 0.3 * PX, 2 * PX, "velvet", 0.35); }
      for (const s of [-1, 1]) {
        const X = s < 0 ? 0 : cols + GATE_ROOM, box = (a, c, y0, y1, z0, z1, skin, o) => b.box(Math.min(X + s * a, X + s * c), F + y0, z0, Math.max(X + s * a, X + s * c), F + y1, z1, skin, o);
        box(0.3, 2.8, 0, 4.9, -2.2, 0.24, "discoPaint", inked("black"));
        for (let i = 0; i < 3; i++) {
          const shift = SHIFTS[i], y = i * 1.66;
          box(shift, 2.9 + shift, y, y + 1.6, -2.3, 0.3, "discoPaint", inked("dark", { ao: [1, 0.8] })); box(shift + 0.1, 2.8 + shift, y + 0.1, y + 1.5, 0.3, 0.34, "discoPaint", inked("grey"));
          // front: czarna maskownica między dwoma paskami światełek; na dole wielki głośnik, wyżej dwa średnie, na górze tuba i nazwa
          const ink = ["turquoise", "violet", "blue"][i]; box(shift + 0.2, 2.7 + shift, y + 0.24, y + 1.36, 0.34, 0.36, "discoPaint", inked("black")); for (const h of [0.15, 1.4]) box(shift + 0.3, 2.6 + shift, y + h, y + h + 0.05, 0.34, 0.37, "discoGlow", inked(ink, { glow: 0.85 }));
          if (i === 2) {
            for (const [w, h, z, ink] of [[1.05, 0.34, 0.42, "grey"], [0.92, 0.25, 0.43, "dark"], [0.7, 0.16, 0.44, "black"]]) box(shift + 1.45 - w, shift + 1.45 + w, y + 0.92 - h, y + 0.92 + h, 0.36, z, "discoPaint", inked(ink));
            words(b, "MUU!", X + s * (shift + 1.45), F + y + 0.42, 0.36, 0.036, "yellow", 0.7);
          } else for (const [dx, r] of CONES[i]) drum(b, "z", X + s * (shift + 1.45 + dx), F + y + 0.8, r * PX + 0.06, 0.34, 0.4, "discoPaint", inked("grey"));
          for (const z of [-1.9, -0.3]) box(shift - 0.05, shift, y + 0.12, y + 1.48, z - 0.14, z + 0.14, "discoPaint", inked("grey"));
          box(shift - 0.04, shift, y + 0.62, y + 0.98, -1.45, -0.75, "discoPaint", inked("black")); box(shift - 0.08, shift - 0.03, y + 0.84, y + 0.92, -1.35, -0.85, "discoPaint", inked("steel")); for (const [a, h] of [[0, 0], [2.72, 0], [0, 1.42], [2.72, 1.42]]) box(shift + a - 0.03, shift + a + 0.21, y + h - 0.01, y + h + 0.19, 0.16, 0.38, "discoPaint", inked("steel"));
        }
      }
    }
    return { picture, edge, under, still, lawn: () => true, mass: outside, lift: false };
  }

  // ---------- kolce: przewrócony, zgasły reflektor; ze stłuczonej szyby sterczą stalowe szpice ----------
  // Szpice są najjaśniejsze w okolicy: pod nimi i za nimi jest prawie czarno, z przodu żółto-czarne pasy, takie jak przy laserach.
  // Mają trochę własnego, chłodnego światła, bo w samym ciepłym reflektorze stal brązowieje
  const TIP = { sun: [1.65, 1.65, 1.65, 1.65], tint: [1.07, 1.08, 1.14] }, STRIPE = 4;
  function lampSpikes(b, { n, W, TOP, tooth, brick }) {
    const step = N / 3, ROW = 7.6, paint = (ink, o = {}) => ({ tint: INK[ink], ao: [1, 0.7], ...o }), dead = { tint: INK.night.map((v) => v * 0.6) };
    brick([2, 0, -13, W - 2, 3, 13], "discoPaint", paint("dark")); brick([4, 3, -11, W - 4, 4, 11], "discoPaint", dead);
    for (const q of [[1, 2, -14, W - 1, 5, -11], [1, 2, -11, 4, 5, 11], [W - 4, 2, -11, W - 1, 5, 11]]) brick(q, "discoPaint", paint("steel"));
    for (let x = 1, i = 0; x < W - 1; x += STRIPE, i++) brick([x, 1, 11, Math.min(W - 1, x + STRIPE), 5, 14], "discoPaint", paint(i % 2 ? "black" : "yellow", { ao: [1, 0.85] }));
    brick([3, 4, -15, W - 3, 10, -14], "discoPaint", dead); brick([4, 10, -17, W - 4, 17, -16], "discoPaint", dead); brick([2, 17, -17.6, W - 2, 18.2, -15.6], "discoPaint", paint("grey"));      // odchylona klapka
    const tips = []; for (let i = 1; i < n * 3; i++) tips.push([i * step, -ROW]); for (let i = 0; i < n * 3; i++) tips.push([(i + 0.5) * step, ROW]);
    for (const [x, z] of tips) brick([x - 3, 4, z - 3, x + 3, 5, z + 3], { all: "discoPaint", bottom: null }, paint("dark"));
    const { quad } = b; b.quad = (p, normal, t, layer, o) => quad.call(b, p, normal, t, layer, { ...o, ...TIP });
    for (const [x, z] of tips) tooth(x, 5, z, TOP - hash(Math.round(x), Math.round(z), n) * 1.1);
    delete b.quad;
  }
  // ---------- brama: krowia brama w neonowym łuku z napisem ----------
  const gate = VX.gate(LAND, {
    stone: ["#2a2438", "#3f3850", "#5a526b", "#776f86", "#968ea3", "#b7b0c0", "#d8d3de"], moss: ["#5d5570", "#7b738d", "#9b93aa", "#beb7c9", "#e4dfeb"],
    draw(b, { brick }) {
      const put = (x0, y0, z0, x1, y1, z1, ink, o = {}) => brick([x0, y0, z0, x1, y1, z1], "discoPaint", { tint: INK[ink], ao: [1, 0.8], ...o });
      const tube = (x0, y0, x1, y1, ink, z = -23) => b.box(x0, y0, z - 2, x1, y1, z, "discoGlow", { tint: INK[ink], glow: 1 });
      // pół łuku w schodkach: [x od, x do, y od, y do] ciemnej ramy; po jej krawędzi biegną dwie rurki, a między nimi żarówki
      const ARCH = [[54, 66, 0, 100], [50, 62, 100, 112], [42, 56, 112, 122]];
      for (const s of [-1, 1]) {
        const flip = (fn) => (x0, y0, x1, y1, ...more) => fn(Math.min(s * x0, s * x1), y0, Math.max(s * x0, s * x1), y1, ...more), box = flip((x0, y0, x1, y1, z0, z1, ink) => put(x0, y0, z0, x1, y1, z1, ink)), neon = flip(tube);
        for (const [x0, x1, y0, y1] of ARCH) box(x0, y0, x1, y1, -44, -25, "night"); box(52, 0, 68, 5, -46, -22, "grey");
        neon(55, 6, 57, 99, "turquoise"); neon(51, 99, 57, 101, "turquoise"); neon(51, 101, 53, 111, "turquoise"); neon(43, 111, 53, 113, "turquoise"); neon(63, 6, 65, 101, "violet"); neon(59, 101, 65, 103, "violet"); neon(59, 103, 61, 113, "violet"); neon(53, 113, 61, 115, "violet");
        for (let y = 10; y < 98; y += 8) neon(58.6, y, 61.4, y + 3, "bulb", -23.6);
      }
      put(-46, 116, -42, 46, 142, -24, "night"); for (const y of [117, 139]) tube(-44, y, 44, y + 2, "turquoise"); for (const x of [-44, 42]) tube(x, 117, x + 2, 141, "turquoise");
      words(b, "WYJŚCIE", 0, 128, -23.9, 2, "cream", 1);
    },
  });
  // Napis z klocków: k = wielkość piksela litery, (x, y) = środek; z = płaszczyzna
  function words(b, text, x, y, z, k, ink, glow, deep = 0.01) {
    const { w, bars } = brush.letters(text), skin = { all: null, front: glow ? "discoGlow" : "discoPaint" };
    for (const [x0, y0, x1, y1] of bars) b.box(x + (x0 - w / 2) * k, y + (3.5 - y1) * k, z, x + (x1 - w / 2) * k, y + (3.5 - y0) * k, z + deep, skin, inked(ink, glow ? { glow } : {}));
  }

  VX.theme(LAND, {
    light: { sun: [-0.5, 0.95, 0.62], sunColor: "#ffdcae", sunPower: 2.5, sky: "#8d78da", ground: "#5d3a78", ambient: 1.25, haze: "#2f1f57", hazeFrom: 8, hazeTo: 95 },
    ground, spikes: lampSpikes, gate,
    matter: { top: ["discoGlass0", "discoLip"], body: ["discoSteel"], deep: ["discoSteel"], dust: [0.46, 0.4, 0.58], hurt: ["#ffffff", "#ffd13a", "#ff8ad8", "#7dffc4"] },      // brokat
  });

  // ==========================================================================
  //  Sala
  // ==========================================================================
  function hall(k, F, lamps, glows) {
    const b = k.s, deck = (y) => F + y, glow = (x, y, z, r, ink, power, o) => glows.push({ at: [x, deck(y), z], r, color: HEX[ink], power, ...o }), across = { all: "discoBeamAcross", left: "discoBeam", right: "discoBeam" };
    const far = { sun: 1.001 }, SHUT = { sun: [1.001, 1.001, 1.001, 1.001] };      // daleko nie liczy się cienia, więc ściana zostaje w jednym kawałku
    const lamp = (x, y, z, reach, ink, power) => lamps.push({ x, y: deck(y), z, reach, tint: INK[ink], power });
    lamps.length = glows.length = 0;
    // ---------- podłogi ----------
    const floor = (x0, x1, z0, z1, y, s = 1, o) => { for (let z = z0; z < z1; z += s) for (let x = x0; x < x1; x += s) b.quad([[x, y, z + s], [x + s, y, z + s], [x + s, y, z], [x, y, z]], [0, 1, 0], [[0, 0], [s, 0], [s, s], [0, s]], VX.tex.layer("discoFloor" + Math.floor(hash(x, z, 4) * 4)), o); };
    floor(-8, 58, 0, HALL.near, 0); floor(-8, 56, HALL.near, HALL.front, 0, 4, SHUT); floor(-14, 66, HALL.step - 1, -2, deck(HALL.dance)); floor(HALL.from, HALL.to, HALL.back - 1, HALL.step, deck(HALL.high));
    b.box(HALL.from, deck(HALL.dance), HALL.step - 0.2, HALL.to, deck(HALL.high), HALL.step, { all: null, front: "discoSteel" });
    // ---------- ściana z desek w ramie z belek ----------
    for (let y = -2; y < 13; y++) for (let x = HALL.from; x < HALL.to; x++) b.quad([[x, deck(y), HALL.back], [x + 1, deck(y), HALL.back], [x + 1, deck(y + 1), HALL.back], [x, deck(y + 1), HALL.back]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], VX.tex.layer("discoPlank" + Math.floor(hash(x, y >> 2, 6) * 4)), SHUT);
    for (let i = -3; i < 8; i++) {
      const x = 9.4 + i * 8.6; b.box(x - 0.45, deck(HALL.high), HALL.back, x + 0.45, deck(11), HALL.back + 0.6, "discoBeam", far);
      for (const s of [-1, 1]) k.part(x + s * 1.5, deck(8.3), HALL.back + 0.25, 0, 0, s * -0.7, () => b.box(-0.22, -1.9, -0.2, 0.22, 1.9, 0.2, "discoBeam", far));
    }
    for (const y of [2.6, 9.6]) b.box(HALL.from, deck(y), HALL.back, HALL.to, deck(y + 0.6), HALL.back + 0.5, across, far);
    // ---------- dach: od okapu przy ścianie w górę, w stronę widza ----------
    const roofY = (z) => HALL.eaves + (z - HALL.back) * HALL.slope, tilt = Math.atan(HALL.slope), rafter = (i) => 5.1 + i * 4.3;
    const dim = { ...SHUT, tint: [0.62, 0.62, 0.74] }, board = (x, z) => VX.tex.layer("discoPlank" + Math.floor(hash(x, z, 7) * 4)), boards = (z0, z1, s) => { for (let z = z0; z < z1; z += s) for (let x = HALL.from; x < HALL.to; x += s) b.quad([[x, deck(roofY(z)), z], [x + s, deck(roofY(z)), z], [x + s, deck(roofY(z + s)), z + s], [x, deck(roofY(z + s)), z + s]], [0, -0.85, 0.53], [[0, 0], [s, 0], [s, s], [0, s]], board(x, z), dim); };
    boards(HALL.back, -9, 2); boards(-9, HALL.ridge, 4);
    for (let y = roofY(HALL.ridge); y < HALL.gable; y += 4) for (let x = HALL.from; x < HALL.to; x += 4) b.quad([[x, deck(y), HALL.ridge], [x + 4, deck(y), HALL.ridge], [x + 4, deck(y + 4), HALL.ridge], [x, deck(y + 4), HALL.ridge]], [0, 0, 1], [[0, 0], [4, 0], [4, 4], [0, 4]], board(x, y), dim);
    b.box(HALL.from, deck(roofY(HALL.ridge) - 0.7), HALL.ridge - 0.3, HALL.to, deck(roofY(HALL.ridge) + 0.1), HALL.ridge + 0.2, across, far);
    for (const [z0, z1] of [[HALL.back, -9], [-9, HALL.ridge]]) { const z = (z0 + z1) / 2, half = (z1 - z0) / 2 / Math.cos(tilt); for (let i = -5; i < 16; i++) k.part(rafter(i), deck(roofY(z)) - 0.3, z, -tilt, 0, 0, () => b.box(-0.2, -0.28, -half, 0.2, 0.28, half, { all: "discoBeam", back: null }, far)); }
    b.box(HALL.from, deck(roofY(-9) - 1.2), -9.25, HALL.to, deck(roofY(-9) - 0.6), -8.75, across, far);
    // belka, na której kończą się liny laserów i głośników; wisi na drągach pod dachem
    b.box(HALL.from, HANGER.y, HANGER.z - 0.5, HALL.to, HANGER.y + 0.5, HANGER.z + 0.5, across, far); for (let i = -5; i < 16; i += 2) b.box(rafter(i) - 0.14, HANGER.y + 0.5, HANGER.z - 0.14, rafter(i) + 0.14, deck(roofY(HANGER.z) - 0.5), HANGER.z + 0.14, "discoBeam", far);
    // papierowe lampiony na sznurkach od krokwi: [która krokiew, z, długość sznurka, barwa]
    for (const [i, z, drop, ink] of LANTERNS) {
      const x = rafter(i), top = deck(roofY(z) - 0.5), y = top - drop; b.box(x - 0.025, y, z - 0.025, x + 0.025, top, z + 0.025, "discoPaint", inked("grey", far));
      for (const [r, y0, y1] of [[0.2, 0, 0.1], [0.46, 0.1, 0.24], [0.6, 0.24, 0.72], [0.46, 0.72, 0.86], [0.2, 0.86, 0.96]]) round(b, x, z, r, y - y1, y - y0, y0 && y1 < 0.9 ? "discoGlow" : "discoPaint", { under: true, ...(y0 && y1 < 0.9 ? inked(ink, { glow: 0.75, wave: 3 + hash(i, z, 9) }) : inked("dark", far)) }); glow(x, y - F - 0.48, z + 0.6, 1.7, ink, 0.4);
    }
    // płatew, na której siedzą sowy, i chorągiewki na sznurkach od krokwi do krokwi
    b.box(HALL.from, deck(PERCH.y - 0.5), PERCH.z - 0.25, HALL.to, deck(PERCH.y), PERCH.z + 0.25, across, far);
    for (let i = -5; i < 16; i++) b.box(rafter(i) - 0.12, deck(PERCH.y), PERCH.z - 0.12, rafter(i) + 0.12, deck(roofY(PERCH.z) - 0.4), PERCH.z + 0.12, "discoBeam", far);
    const flagZ = -19.2, string = (u) => deck(roofY(flagZ) - 0.62 - 2.2 * u * (1 - u));
    for (let i = -5; i < 15; i++) for (let j = 0; j < 6; j++) {
      const at = (u) => rafter(i + u), u0 = j / 6, u1 = (j + 1) / 6, y = string((u0 + u1) / 2), x = (at(u0) + at(u1)) / 2, lean = Math.atan2(string(u1) - string(u0), at(u1) - at(u0)), ink = ["turquoise", "yellow", "violet", "blue", "cream"][(j + i * 6 + 60) % 5];
      k.part(x, y, flagZ, 0, 0, lean, () => {
        b.box(-0.37, 0, -0.02, 0.37, 0.05, 0.02, "discoPaint", inked("grey", far)); for (let q = 0; q < 4; q++) b.box(-0.24 + q * 0.06, -0.13 * (q + 1), 0, 0.24 - q * 0.06, -0.13 * q, 0.01, { all: null, front: "discoPaint" }, { tint: INK[ink].map((v) => v * 0.62), ...far });
      });
    }
    // ---------- zasłony w przęsłach obok słońca, za kulą i po bokach ----------
    for (const [x0, x1] of [[-14.5, -9.6], [9.9, 12.6], [27.1, 34.8], [62, 69]]) {
      poster(b, x0, deck(HALL.high), x1, deck(9.4), HALL.back + 0.45, CURTAIN, x0, deck(-2), SHUT);
      b.box(x0 - 0.2, deck(9.3), HALL.back + 0.3, x1 + 0.2, deck(9.55), HALL.back + 0.68, "discoPaint", inked("gold", far)); b.box(x0, deck(HALL.high), HALL.back + 0.46, x1, deck(HALL.high + 0.35), HALL.back + 0.5, "discoPaint", inked("gold", far));
    }
    // ---------- słońce z lampek ----------
    const C = 0.5;
    for (let j = 0; j < SUN.r / C; j++) for (let i = -SUN.r / C; i < SUN.r / C; i++) {
      const x = (i + 0.5) * C, y = (j + 0.5) * C, d = Math.hypot(x, y), a = Math.atan2(y, Math.abs(x)); if (d > SUN.r) continue;
      const ring = d / SUN.r, ray = Math.floor(a / 0.2618) % 2, ink = ring < 0.3 ? "yellow" : ring < 0.55 ? "peach" : ring < 0.8 ? "pink" : "violet";
      b.box(SUN.x + x - 0.22, deck(SUN.y + y - 0.22), SUN.z - 0.02, SUN.x + x + 0.22, deck(SUN.y + y + 0.22), SUN.z + 0.02, { all: null, front: "discoGlow" }, { tint: INK[ink].map((v) => v * (ray ? 0.74 : 0.42)), glow: 1, wave: 1 + ring });
    }
    for (let j = 0; j < SUN.r / C; j++) { const w = Math.floor(Math.sqrt(SUN.r ** 2 - ((j + 0.5) * C) ** 2) / C + 0.5) * C + 0.06; b.box(SUN.x - w, deck(SUN.y + j * C), SUN.z - 0.08, SUN.x + w, deck(SUN.y + (j + 1) * C + 0.06), SUN.z - 0.02, { all: null, front: "discoPaint" }, inked("night", far)); }
    for (const s of [-1, 1]) b.box(SUN.x + s * 5.6 - 0.15, deck(HALL.high), SUN.z - 0.15, SUN.x + s * 5.6 + 0.15, deck(SUN.y), SUN.z + 0.1, "discoPaint", inked("dark", far));
    b.box(SUN.x - SUN.r - 0.3, deck(SUN.y - 0.3), SUN.z - 0.1, SUN.x + SUN.r + 0.3, deck(SUN.y), SUN.z + 0.2, "discoPaint", inked("dark", far)); lamp(SUN.x, 4.5, SUN.z + 2.5, 11, "peach", 2.2); glow(SUN.x, SUN.y + 1, SUN.z + 0.3, 5.5, "peach", 0.34, { cover: 0 });
    // ---------- pulpit DJ-a: na podeście, z napisem; bez rzędów żarówek, bo te mają tylko platformy ----------
    const D = DESK, face = D.z + 0.02;
    b.box(D.x - 5, deck(HALL.high), D.z - 4, D.x + 5, deck(-0.2), D.z + 0.8, "discoPaint", inked("night")); b.box(D.x - 5, deck(-0.3), D.z + 0.8, D.x + 5, deck(-0.2), D.z + 0.88, "discoGlow", inked("violet", { glow: 0.8 }));
    poster(b, D.x - 5, deck(HALL.high), D.x + 5, deck(-0.3), D.z + 0.82, CURTAIN, D.x - 5, deck(HALL.high), { tint: [1.25, 1.15, 1.25] }); b.box(D.x - 5, deck(HALL.high), D.z + 0.8, D.x + 5, deck(HALL.high + 0.14), D.z + 0.86, "discoPaint", inked("gold"));
    for (const s of [-1, 1]) {
      const x = D.x + s * 4.2; b.box(x - 0.7, deck(-0.2), D.z - 1, x + 0.7, deck(2.15), D.z, "discoPaint", inked("grey")); b.box(x - 0.6, deck(-0.1), D.z, x + 0.6, deck(2.05), D.z + 0.03, { all: null, front: "discoPaint" }, inked("dark"));
      for (const [y, r] of [[0.52, 0.5], [1.55, 0.36]]) for (const [k, z0, z1, ink] of [[1, 0, 0.08, "steel"], [0.8, 0.08, 0.1, "black"], [0.34, 0.1, 0.15, "grey"]]) drum(b, "z", x, deck(y), r * k, D.z + z0, D.z + z1, "discoPaint", inked(ink));
    }
    b.box(D.x - 3.2, deck(-0.2), D.z - 1.7, D.x + 3.2, deck(D.top - 0.25), D.z, "discoPaint", inked("dark")); b.box(D.x - 3.5, deck(D.top - 0.25), D.z - 1.9, D.x + 3.5, deck(D.top), D.z + 0.25, "discoPaint", inked("grey"));
    b.box(D.x - 2.9, deck(D.top - 2.05), D.z, D.x + 2.9, deck(D.top - 0.55), face, { all: null, front: "discoPaint" }, inked("black"));
    words(b, "DJ KOZA", D.x, deck(D.top - 1.3), face, 0.125, "cream", 1);
    for (const s of [-1, 1]) k.part(D.x + s * 2, deck(D.top + 0.12), D.z - 0.7, 0.5, 0, 0, () => { b.box(-1, -0.12, -0.75, 1, 0.1, 0.75, "discoPaint", inked("steel")); drum(b, "y", 0, 0, 0.66, 0.1, 0.15, "discoPaint", inked("black")); drum(b, "y", 0, 0, 0.22, 0.15, 0.18, "discoPaint", inked(s < 0 ? "yellow" : "turquoise")); });
    lamp(D.x, 2.6, D.z + 2.2, 6, "violet", 2.4);
    // ---------- bar mleczny ----------
    const { x0, x1, z } = BAR, mid = (x0 + x1) / 2;
    b.box(x0, deck(HALL.high), z - 3, x1, deck(5.3), z - 2.6, "discoBeam"); b.box(x0, deck(HALL.high), z - 0.7, x1, deck(0.6), z, "discoBeam");
    b.box(x0 - 0.2, deck(0.6), z - 0.95, x1 + 0.2, deck(0.85), z + 0.25, "discoPaint", inked("steel")); b.box(x0, deck(0.42), z, x1, deck(0.52), z + 0.05, "discoGlow", inked("turquoise", { glow: 0.9 }));
    for (const x of [x0, x1 - 0.5]) b.box(x, deck(0.85), z - 0.8, x + 0.5, deck(5.3), z - 0.3, "discoBeam");
    for (let i = 0; i < 12; i++) k.part(x0 + (i + 0.5) * (x1 - x0) / 12, deck(5.25), z - 0.3, 0.55, 0, 0, () => { b.box(-0.521, -0.7, -0.05, 0.521, 0.7, 0.05, "discoPaint", inked(i % 2 ? "milk" : "blue")); });
    for (const [y, row] of [[1.5, 0], [3, 1]]) {
      b.box(x0 + 0.6, deck(y), z - 2.6, x1 - 0.6, deck(y + 0.12), z - 1.9, across);
      for (let i = 0; i < 17; i++) {
        const x = x0 + 0.95 + i * 0.63, ink = ["milk", "berry", "milk", "cocoa"][(i >> 1) + row & 3]; if (hash(i, row, 21) < 0.12) continue;
        b.box(x, deck(y + 0.12), z - 2.42, x + 0.36, deck(y + 0.72), z - 2.08, "discoPaint", inked(ink)); b.box(x + 0.08, deck(y + 0.72), z - 2.34, x + 0.28, deck(y + 0.92), z - 2.16, "discoPaint", inked(ink)); b.box(x + 0.06, deck(y + 0.9), z - 2.36, x + 0.3, deck(y + 1), z - 2.14, "discoPaint", inked(ink === "milk" ? "blue" : "gold"));
      }
    }
    b.box(x0 - 0.1, deck(5.3), z - 3, x1 + 0.1, deck(5.42), z - 0.4, across);
    // szyld na dwóch słupkach: neon na ciemnej tablicy
    for (const s of [-1, 1]) b.box(mid + s * 4.6 - 0.12, deck(5.4), z - 0.9, mid + s * 4.6 + 0.12, deck(6.4), z - 0.7, "discoPaint", inked("grey"));
    b.box(mid - 5.9, deck(6.15), z - 0.95, mid + 5.9, deck(8.05), z - 0.6, "discoPaint", inked("night")); words(b, "MLECZNY BAR", mid, deck(7.1), z - 0.595, 1 / 6, "turquoise", 1);
    for (const y of [6.3, 7.86]) b.box(mid - 5.7, deck(y), z - 0.6, mid + 5.7, deck(y + 0.07), z - 0.54, { all: null, front: "discoGlow" }, inked("yellow", { glow: 1 })); for (const s of [-1, 1]) b.box(mid + s * 5.72 - 0.035, deck(6.3), z - 0.6, mid + s * 5.72 + 0.035, deck(7.93), z - 0.54, { all: null, front: "discoGlow" }, inked("yellow", { glow: 1 }));
    lamp(mid, 7, z + 1.5, 6, "turquoise", 1.2);
    for (const x of [mid - 4.5, mid - 1.5, mid + 1.5, mid + 4.5]) glow(x, 7.1, z - 0.4, 2.3, "turquoise", 0.2); for (const x of [mid - 4, mid, mid + 4]) glow(x, 3.6, z - 1.1, 1.7, "bulb", 0.42);
    for (const x of [mid - 4, mid, mid + 4]) { b.box(x - 0.03, deck(4), z - 1.33, x + 0.03, deck(5.32), z - 1.27, "discoPaint", inked("dark")); b.box(x - 0.34, deck(3.75), z - 1.64, x + 0.34, deck(4.05), z - 0.96, "discoPaint", inked("gold")); b.box(x - 0.2, deck(3.62), z - 1.5, x + 0.2, deck(3.75), z - 1.1, "discoGlow", inked("bulb", { glow: 1 })); lamp(x, 3.4, z - 0.9, 5, "bulb", 3); }
    for (const x of [33.4, 35.6, 39.8, 42.6]) { b.box(x - 0.06, deck(HALL.high), z + 1.24, x + 0.06, deck(-0.16), z + 1.36, "discoPaint", inked("grey")); drum(b, "y", x, z + 1.3, 0.42, deck(-0.35), deck(-0.15), "discoPaint", inked("violet")); }
    // ---------- toaleta: drzwi z serduszkiem, jak w starej wygódce ----------
    const T = DOOR, sill = HALL.high;
    b.box(T.x - 1.35, deck(sill), T.z - 0.3, T.x + 1.35, deck(2.5), T.z, "discoBeam"); b.box(T.x - 1.05, deck(sill), T.z, T.x + 1.05, deck(2.2), T.z + 0.1, { all: ["discoPlank1", 0, 0] }, { tint: [0.6, 4.4, 4.2] });
    ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"].forEach((row, j) => [...row].forEach((dot, i) => { if (dot === "1") b.box(T.x + (i - 3.5) * 0.1, deck(1.5 - j * 0.1), T.z + 0.1, T.x + (i - 2.5) * 0.1, deck(1.6 - j * 0.1), T.z + 0.12, { all: null, front: "discoGlow" }, inked("bulb", { glow: 1 })); }));
    for (const s of [-1, 1]) b.box(T.x + s * 0.6 - 0.06, deck(2.4), T.z - 0.1, T.x + s * 0.6 + 0.06, deck(2.8), T.z + 0.08, "discoPaint", inked("steel"));
    b.box(T.x - 0.9, deck(2.65), T.z, T.x + 0.9, deck(3.75), T.z + 0.2, "discoGlow", inked("blue", { glow: 0.55 })); words(b, "WC", T.x, deck(3.2), T.z + 0.21, 0.105, "white", 1); lamp(T.x, 3, T.z + 1.8, 5.5, "bulb", 3); glow(T.x, 3.2, T.z + 0.4, 1.9, "blue", 0.32); glow(T.x, 1.3, T.z + 0.4, 0.9, "bulb", 0.35);
    // ---------- transparent z nazwą zabawy ----------
    b.box(-3.4, deck(6.5), -26.1, 7.6, deck(8.5), -26, "discoPaint", inked("velvet", far)); words(b, "POTAŃCÓWKA", 2.1, deck(7.45), -25.99, 0.17, "rose", 0.8);
    for (const [x, ink] of [[-3.4, "turquoise"], [7.3, "turquoise"]]) b.box(x, deck(6.5), -26, x + 0.3, deck(8.5), -25.98, "discoPaint", inked(ink, far));
    for (const x of [-3.3, 7.5]) { b.box(x - 0.03, deck(8.5), -26.08, x + 0.03, deck(9.8), -26.02, "discoPaint", inked("grey", far)); b.box(x - 0.06, deck(9.7), HALL.back + 0.45, x + 0.06, deck(9.85), -26, "discoPaint", inked("grey", far)); }
    // ---------- na ścianie: plakaty, okno na noc, grabie i widły, podkowa na szczęście ----------
    const wallZ = HALL.back + 0.025, pin = { sun: [1.001, 1.001, 1.001, 1.001], tint: [0.8, 0.8, 0.85] };
    for (const [no, x, y] of [[0, 1.7, 3.4], [1, 4.3, 3.9], [2, 6.8, 3.3], [1, -11, 3.8]]) poster(b, x, deck(y), x + 2, deck(y + 2), wallZ, POSTERS[no], x, deck(y), pin);
    glow(MOON.x + 0.5, MOON.y + 2.5, HALL.back + 0.5, 1.5, "blue", 0.35);
    const night = (x, y, w, h) => {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) b.box(x + i, deck(y + j), HALL.back, x + i + 1, deck(y + j + 1), HALL.back + 0.1, { all: null, front: i === 0 && j === h - 1 ? "discoNight" : "discoStars" }, { glow: 0.75 });
      for (let i = 0; i <= w; i++) b.box(x + i - 0.09, deck(y), HALL.back + 0.1, x + i + 0.09, deck(y + h), HALL.back + 0.3, "discoBeam", far); for (let j = 0; j <= h; j++) b.box(x - 0.09, deck(y + j) - 0.09, HALL.back + 0.1, x + w + 0.09, deck(y + j) + 0.09, HALL.back + 0.27, across, far);
      b.box(x - 0.4, deck(y) - 0.3, HALL.back + 0.1, x + w + 0.4, deck(y) - 0.09, HALL.back + 0.5, across, far);
    };
    night(MOON.x, MOON.y, 3, 3);
    for (const [x, tilt] of [[-6.2, 0.2], [55.9, -0.2]]) k.part(x, deck(0.93), HALL.back + 0.5, 0, 0, tilt, () => {
      b.box(-0.05, -2.4, -0.05, 0.05, 1.5, 0.05, "discoPaint", inked("wood", far)); b.box(-0.4, 1.5, -0.05, 0.4, 1.6, 0.05, "discoPaint", inked("grey", far)); for (const i of [-0.36, -0.12, 0.12, 0.36]) b.box(i - 0.04, 1.6, -0.04, i + 0.04, 2.4, 0.04, "discoPaint", inked("grey", far));
    });
    for (const [dx, dy, w, h] of [[-0.3, 0, 0.14, 0.5], [0.16, 0, 0.14, 0.5], [-0.24, 0.42, 0.48, 0.14]]) b.box(DOOR.x + dx, deck(4.2 + dy), HALL.back, DOOR.x + dx + w, deck(4.2 + dy + h), HALL.back + 0.12, "discoPaint", inked("steel", far));
    // ---------- przed sceną: rozsypane konfetti i stół akustyka ----------
    for (const [cx, cz, n] of [[5.6, 4, 16], [15.4, 6.4, 20], [24, 3, 14], [31.6, 6, 18], [41, 4.4, 18], [-2, 6, 10], [50, 6.6, 12], [9, 15, 14], [22, 14.6, 16], [36.6, 14.8, 14], [47, 13.6, 10], [15, 20, 12], [30, 21, 12], [2, 21.4, 10], [43, 20.6, 12], [12, 28, 10], [27, 30, 12], [40, 29, 10]]) for (let i = 0; i < n; i++) {
      const a = hash(cx, i, 1) * TAU, d = Math.sqrt(hash(cx, i, 2)) * 2.2, x = cx + Math.cos(a) * d * 1.5, zz = cz + Math.sin(a) * d, r = 0.05 + hash(cx, i, 3) * 0.05; b.box(x - r, 0, zz - r * 0.7, x + r, 0.03, zz + r * 0.7, { all: null, top: "discoPaint" }, inked(["yellow", "turquoise", "pink", "blue", "cream"][i % 5]));
    }
    b.box(MIXER.x - 1.5, 0, MIXER.z - 0.5, MIXER.x + 1.5, 0.95, MIXER.z + 0.4, "discoPaint", inked("dark")); b.box(MIXER.x - 1.7, 0.95, MIXER.z - 0.6, MIXER.x + 1.7, 1.03, MIXER.z + 0.6, "discoPaint", inked("wood"));
    k.part(MIXER.x, 1.14, MIXER.z, 0.3, 0, 0, () => {
      b.box(-1.4, -0.08, -0.45, 1.4, 0.06, 0.45, "discoPaint", inked("grey"));
      for (let i = 0; i < 12; i++) { const x = -1.25 + i * 0.225, y = hash(i, 71); b.box(x - 0.05, 0.06, -0.36, x + 0.05, 0.1, -0.26, "discoGlow", inked(["turquoise", "yellow", "violet"][i % 3], { glow: 0.9, wave: 3 + hash(i, 72) })); b.box(x - 0.02, 0.06, -0.18, x + 0.02, 0.08, 0.36, "discoPaint", inked("black")); b.box(x - 0.06, 0.06, 0.24 - y * 0.36, x + 0.06, 0.15, 0.32 - y * 0.36, "discoPaint", inked("cream")); }
    });
    // to widać tylko w stojącym oknie: kabel do sceny, gra w klasy narysowana kredą, bele do siedzenia i skrzynia na kable
    for (const [ax, az, bx, bz] of [[24.4, 0.5, 24.5, 4.2], [24.4, 4.1, 25.6, 4.2], [25.5, 4.1, 25.6, 9], [24.9, 8.9, 25.6, 9], [24.9, 8.9, 25, 10]]) b.box(ax, 0, az, bx, 0.06, bz, "discoPaint", inked("black"));
    [[0, 0, "1"], [0, 1, "2"], [-0.5, 2, "3"], [0.5, 2, "4"], [0, 3, "5"]].forEach(([i, j, digit]) => {
      const x = 5.2 + i * 1.1, z = 12.2 - j * 1.1, chalk = [{ all: null, top: "discoPaint" }, inked("berry")];
      for (const [x0, z0, x1, z1] of [[-0.55, -0.55, 0.55, -0.49], [-0.55, 0.49, 0.55, 0.55], [-0.55, -0.49, -0.49, 0.49], [0.49, -0.49, 0.55, 0.49]]) b.box(x + x0, 0, z + z0, x + x1, 0.02, z + z1, ...chalk);
      const { w, bars } = brush.letters(digit); for (const [x0, y0, x1, y1] of bars) b.box(x + (x0 - w / 2) * 0.08, 0, z + (y0 - 3.5) * 0.08, x + (x1 - w / 2) * 0.08, 0.02, z + (y1 - 3.5) * 0.08, ...chalk);
    });
    for (const [x, y, z] of [[13.4, 0, 10.6], [15.5, 0, 10.9], [40.2, 0, 10.8], [42.3, 0, 10.5], [41.2, 0.96, 10.7]]) b.box(x - 1, y, z - 0.55, x + 0.96, y + 0.96, z + 0.55, "discoHay", { tint: [0.34, 0.31, 0.46] });
    b.box(32.2, 0, 10, 34.4, 1.1, 11.2, "discoPaint", inked("dark")); for (const x of [32.16, 33.2, 34.24]) b.box(x, 0, 9.96, x + 0.2, 1.14, 11.24, "discoPaint", inked("grey")); b.box(32.7, 1.1, 10.3, 33.5, 1.16, 10.9, "discoPaint", inked("yellow"));
    // ---------- najbliżej widza: rysunki kredą, bele wokół stolików i balony ----------
    for (const [no, cx, cz] of CHALK) ICONS[no][1].forEach((row, j) => [...row].forEach((dot, i) => { if (dot === "1") { const x = cx + (i - 3.5) * 0.3, z = cz + (j - 3.5) * 0.56; b.box(x, 0, z, x + 0.26, 0.02, z + 0.5, { all: null, top: "discoPaint" }, inked("berry")); } }));      // wydłużone w głąb jak napisy na jezdni
    for (const [x, z] of TABLES.near) for (const s of [-1, 1]) b.box(x + s * 1.9 - 0.8, 0, z - 0.5 + s * 0.12, x + s * 1.9 + 0.8, 0.8, z + 0.5 + s * 0.12, "discoHay", { tint: [0.34, 0.31, 0.46] });
    for (const [x, y, z, list] of [[11.9, 0, 12, ["turquoise", "yellow", "violet"]], [44.4, 0, 12.2, ["blue", "yellow"]], [35.7, 0.8, 17.4, ["violet", "turquoise", "blue"]], [1.3, 0.8, 17.2, ["yellow", "blue"]]]) list.concat(y ? [] : "crate").forEach((ink, i) => {
      if (ink === "crate") { b.box(x - 0.42, 0, z - 0.32, x + 0.42, 0.34, z + 0.32, "discoPaint", inked("woodDark")); return; }
      const a = i * 2.2 + x, top = 1.25 + y / 2 + i * 0.25, bx = x + Math.cos(a) * 0.32, bz = z + Math.sin(a) * 0.24, tone = inked(ink, { tint: INK[ink].map((v) => v * 0.6) }); b.box(bx - 0.015, y, bz - 0.015, bx + 0.015, top, bz + 0.015, "discoPaint", inked("grey"));
      for (const [r, y0, y1] of [[0.08, -0.06, 0], [0.2, 0, 0.1], [0.31, 0.1, 0.5], [0.22, 0.5, 0.62]]) round(b, bx, bz, r, top + y0, top + y1, "discoPaint", tone);
    });
    // ---------- bele siana, koło od wozu i stoliki z lampami ----------
    for (const [x, y, z, r] of [[51.4, 0.62, -24.4, 1.15], [-8.8, -0.35, -19.3, 1.15]]) k.part(x, deck(y), z, -0.16, 0, 0, () => {
      for (let i = 0; i < 12; i++) k.part(0, 0, 0, 0, 0, i / 12 * TAU, () => { b.box(-0.32, r - 0.16, -0.08, 0.32, r + 0.02, 0.08, "discoPaint", inked("wood")); if (i % 2) b.box(-0.05, 0.1, -0.05, 0.05, r - 0.1, 0.05, "discoPaint", inked("wood")); }); drum(b, "z", 0, 0, 0.24, -0.14, 0.14, "discoPaint", inked("woodDark"));
    });
    for (const [x, y, z, w] of [[1.4, 0, -25.6, 2], [3.6, 0, -25.5, 2], [2.4, 1, -25.8, 2], [6.2, 0, -25.4, 2], [47.4, 0, -24.6, 2], [49.5, 0, -24.8, 2], [48.3, 1, -24.7, 2], [51.8, 0, -24.4, 2], [54, 0, -20, 2], [-12.4, 0, -20, 2], [-10.2, 0, -20.3, 2]]) b.box(x - w / 2, deck(HALL.high + y * 0.96), z - 0.55, x + w / 2 - 0.06, deck(HALL.high + (y + 1) * 0.96), z + 0.55, "discoHay");
    for (const [list, base] of [[TABLES.far, HALL.high], [TABLES.near, -F]]) for (const [x, z] of list) {
      const y = (h) => deck(base + h); b.box(x - 0.1, y(0), z - 0.1, x + 0.1, y(1.04), z + 0.1, "discoPaint", inked("grey")); drum(b, "y", x, z, 0.95, y(0.9), y(1.05), "discoPaint", inked("wood"));
      b.box(x - 0.05, y(1.05), z - 0.05, x + 0.05, y(1.71), z + 0.05, "discoPaint", inked("gold")); b.box(x - 0.26, y(1.4), z - 0.26, x + 0.26, y(1.72), z + 0.26, "discoGlow", inked("bulb", { glow: 0.85 })); lamp(x, base + 1.9, z, 4, "bulb", 3); glow(x, base + 1.56, z + 0.3, 1.3, "bulb", 0.5);
    }
    // ---------- maszt ze światłami ----------
    {
      const { x, z, top } = MAST, steel = inked("grey"), from = HALL.high;
      for (const [dx, dz] of [[-0.35, 0.35], [0.35, 0.35], [-0.35, -0.35], [0.35, -0.35]]) b.box(x + dx - 0.05, deck(from), z + dz - 0.05, x + dx + 0.05, deck(top), z + dz + 0.05, "discoPaint", steel);
      for (let y = from, i = 0; y < top - 0.6; y += 0.7, i++) k.part(x, deck(y + 0.35), z + 0.35, 0, 0, i % 2 ? 0.8 : -0.8, () => b.box(-0.03, -0.5, -0.03, 0.03, 0.5, 0.03, "discoPaint", steel));
      b.box(x - 1, deck(top), z - 0.4, x + 1, deck(top + 0.12), z + 0.4, "discoPaint", inked("dark"));
      for (const [s, ink] of [[-1, "turquoise"], [1, "violet"]]) k.part(x + s * 0.55, deck(top + 0.5), z, 0.25, 0, -s * 0.45, () => { b.box(-0.24, -0.36, -0.24, 0.24, 0.22, 0.24, "discoPaint", inked("grey")); b.box(-0.29, 0.22, -0.29, 0.29, 0.32, 0.29, "discoPaint", inked("steel")); b.box(-0.17, 0.32, -0.17, 0.17, 0.35, 0.17, "discoGlow", inked(ink, { glow: 1 })); });
      for (const [s, ink] of [[-1, "turquoise"], [1, "violet"]]) glow(x + s * 0.7, top + 0.8, z + 0.3, 0.9, ink, 0.5);
    }
    // ---------- lina i silnik kuli ----------
    b.box(BALL.x - 0.5, deck(BALL.y + BALL.r - 0.1), BALL.z - 0.5, BALL.x + 0.5, deck(BALL.y + BALL.r + 0.35), BALL.z + 0.5, "discoPaint", inked("dark", far));
    for (let y = BALL.y + BALL.r + 0.35, i = 0; y < roofY(BALL.z) + 0.3; y += 0.42, i++) { const w = i % 2 ? 0.13 : 0.06, d = i % 2 ? 0.06 : 0.13; b.box(BALL.x - w, deck(y), BALL.z - d, BALL.x + w, deck(y + 0.48), BALL.z + d, "discoPaint", inked("grey", far)); }
    // ---------- girlandy żarówek pod dachem: linki zwisają łukiem między krokwiami ----------
    for (const [x0, x1, y0, y1, z] of [[-14, -4, 10.4, 10.3, -19], [-4, 7, 10.3, 10.2, -18], [7, 16.5, 10.2, 10.4, -18], [16.5, 25, 10.4, 10.6, -19.5], [44, 53, 10.4, 10.2, -18], [53, 63, 10.2, 10.4, -18]]) {
      const at = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - 1.1 * 4 * u * (1 - u)], n = Math.round((x1 - x0) / 0.8);
      for (let i = 0; i < n; i++) {
        const [ax, ay] = at(i / n), [bx, by] = at((i + 1) / n); k.part((ax + bx) / 2, deck((ay + by) / 2), z, 0, 0, Math.atan2(by - ay, bx - ax), () => b.box(-Math.hypot(bx - ax, by - ay) / 2 - 0.02, -0.025, -0.025, Math.hypot(bx - ax, by - ay) / 2 + 0.02, 0.025, 0.025, "discoPaint", inked("black")));
        const ink = i % 4 === 3 ? "turquoise" : "bulb"; b.box(ax - 0.06, deck(ay - 0.12), z - 0.06, ax + 0.06, deck(ay), z + 0.06, "discoPaint", inked("dark")); b.box(ax - 0.1, deck(ay - 0.36), z - 0.1, ax + 0.1, deck(ay - 0.12), z + 0.1, "discoGlow", inked(ink, { glow: 1, wave: 3 + hash(i, x0, 8) })); glow(ax, ay - 0.24, z + 0.1, 0.62, ink, 0.4);
      }
      b.box(x0 - 0.04, deck(y0), z - 0.04, x0 + 0.04, deck(y0 + 6), z + 0.04, "discoPaint", inked("black", far));
    }
    // ciepłe kałuże światła na deskach: po jednej na pół przęsła, pod samym dachem
    for (let i = 0; i < 18; i++) { const x = -11.6 + i * 4.3; if (Math.abs(x - SUN.x) > SUN.r) lamp(x, 8.6, HALL.back + 1.7, 6.4, "bulb", 3.4); }
  }
  // Lampy sali policzone raz: każdy róg ściany w zasięgu lampy dostaje jej barwę. Pętla idzie po gotowej siatce, bo barwnik (tint) jest jeden na całą ścianę.
  function lit(g, lamps) {
    const at = g.attributes.position.array, n = g.attributes.normal.array, color = g.attributes.color.array, block = g.attributes.block.array;
    for (let i = 0, a = 0; a < at.length; i += 4, a += 3) {
      if (block[i + 2] > 1.01) continue;
      let r = 1, v = 1, b = 1;
      for (const { x, y, z, reach, tint, power } of lamps) {
        const dx = x - at[a], dy = y - at[a + 1], dz = z - at[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= reach) continue;
        const k = power * (1 - d / reach) ** 2 * (0.3 + 0.7 * Math.max(0, (dx * n[a] + dy * n[a + 1] + dz * n[a + 2]) / d)); r += tint[0] * k; v += tint[1] * k; b += tint[2] * k;
      }
      color[a] *= r; color[a + 1] *= v; color[a + 2] *= b;
    }
    return g;
  }

  // Rysowanie od końca: najpierw meble, potem ściana, więc karta nie liczy światła ściany, której i tak nie widać
  // numer lampki jest ten sam na całej ścianie: box() stopniuje wave od dołu do góry, bo gdzie indziej to kołysanie trawy
  function oneLamp(g) {
    const { array } = g.attributes.block;
    for (let i = 3; i < array.length; i += 16) { const lamp = Math.max(array[i], array[i + 4], array[i + 8], array[i + 12]); for (let k = 0; k < 16; k += 4) array[i + k] = lamp; }
    return g;
  }
  function backwards(g) {
    const a = g.index.array;
    for (let i = 0, j = a.length - 3; i < j; i += 3, j -= 3) for (let k = 0; k < 3; k++) { const v = a[i + k]; a[i + k] = a[j + k]; a[j + k] = v; }
    return g;
  }

  // ---------- kratownica nad sceną i linki platform ----------
  const LINE = -0.7, ropesOf = ({ c, n }) => [c + 0.2, c + n - 0.2];      // stalowe linki wiszą w tej płaszczyźnie, tuż za pasem gry, po jednej na każdym końcu platformy; cienkie, bo za nimi widać DJ-a i napisy
  function rig(k, F, platforms, lasers) {
    const b = k.s, y = F + 9.6, steel = inked("grey");
    for (const [dy, dz] of [[0, 0], [0.8, 0], [0, -0.8], [0.8, -0.8]]) b.box(-10, y + dy, -1 + dz - 0.06, 58, y + dy + 0.12, -1 + dz + 0.06, "discoPaint", steel);
    for (let x = -10, i = 0; x < 58; x += 0.9, i++) k.part(x + 0.45, y + 0.46, -1, 0, 0, i % 2 ? 0.84 : -0.84, () => b.box(-0.04, -0.56, -0.04, 0.04, 0.56, 0.04, "discoPaint", steel));
    for (let x = -9.55; x < 58; x += 5.4) { b.box(x - 0.04, y + 0.8, -1.8, x + 0.04, y + 0.9, -1, "discoPaint", steel); b.box(x - 0.04, y, -1.84, x + 0.04, y + 0.9, -1.76, "discoPaint", steel); }
    for (const x of [-4.4, 52.6]) for (const dz of [0, -0.8]) b.box(x - 0.06, F - 0.1, -1 + dz - 0.06, x + 0.06, y, -1 + dz + 0.06, "discoPaint", steel);
    // kurtyny sceny: wiszą na kratownicy za wieżami głośników i zamykają oba końce
    for (const [x0, x1] of [[-9, -0.9], [49.2, 57]]) { poster(b, x0, 0, x1, y, -2.9, CURTAIN, x0, 0, { tint: [0.95, 0.9, 1.05] }); b.box(x0, 0, -2.95, x1, 0.3, -2.86, "discoPaint", inked("gold")); b.box(x0, y - 0.5, -2.95, x1, y, -2.8, "discoPaint", inked("velvet")); b.box(x0, y - 0.62, -2.95, x1, y - 0.5, -2.79, "discoPaint", inked("gold")); for (const x of [x0 + 0.3, x1 - 0.3]) b.box(x - 0.06, y - 0.06, -2.9, x + 0.06, y + 0.06, -1.7, "discoPaint", steel); }
    // reflektory: ciemne puszki, każda z barwną szybą; tam, gdzie wisi laser, nie ma żadnej, żeby się z nim nie myliła
    for (let x = -6, i = 0; x < 56; x += 3.1, i++) if (!lasers.some((at) => Math.abs(at - x) < 1.3)) b.box(x - 0.05, y, -1.86, x + 0.05, y + 0.1, -0.94, "discoPaint", steel), k.part(x, y - 0.12, -1.3, 0.5, 0, (i % 3 - 1) * 0.25, () => {
      const ink = ["turquoise", "yellow", "violet", "blue"][i % 4]; b.box(-0.05, -0.2, -0.05, 0.05, 0.18, 0.05, "discoPaint", steel); b.box(-0.24, -0.75, -0.24, 0.24, -0.2, 0.24, "discoPaint", inked("dark")); b.box(-0.28, -0.8, -0.28, 0.28, -0.72, 0.28, "discoPaint", inked("grey")); b.box(-0.2, -0.82, -0.2, 0.2, -0.8, 0.2, "discoGlow", inked(ink, { glow: 0.9, wave: 3 + hash(i, 61) }));
    });
    for (const p of platforms) for (const x of ropesOf(p)) {
      b.box(x - 0.09, y - 0.05, -1.09, x + 0.09, y + 0.2, LINE + 0.07, "discoPaint", inked("dark"));
      b.box(x - 0.028, p.y - 0.04, LINE - 0.028, x + 0.028, y + 0.1, LINE + 0.028, "discoPaint", steel); b.box(x - 0.06, p.y + 0.3, LINE - 0.06, x + 0.06, p.y + 0.62, LINE + 0.06, "discoPaint", steel);      // linka i jej naciąg
    }
  }
  // platformy z mapy: ciągi klocków nad sceną; y = wysokość ich wierzchu
  function platformsOf(world) {
    const list = [];
    for (let r = 0; r < world.floorRow; r++) for (let c = 0; c < world.cols; c++) if (world.block(c, r) && !world.block(c - 1, r)) { let n = 1; while (world.block(c + n, r)) n++; list.push({ c, n, r, y: world.rows - r }); }
    return list;
  }

  // ---------- goście: zwierzęta z pudełek ----------
  // Miary w pikselach: x do przodu, y w górę, z na prawą stronę zwierzęcia; put rysuje pudełko, blob bryłę ze ściętymi krawędziami, pair parę po obu stronach
  const P = VX.puppet("discoFolk", LAND), { soft, pulse } = VX.rig;
  const part = (at, parent, fn) => ({ at, parent, draw: (b) => {
    const put = pixels(b, 0, 0, 0), blob = (x0, y0, z0, x1, y1, z1, ink, k = 2, o) => { for (const q of soft(x0, y0, z0, x1, y1, z1, k)) put(...q, ink, o); };
    const pair = (x0, y0, z0, x1, y1, z1, ink, o) => { put(x0, y0, z0, x1, y1, z1, ink, o); put(x0, y0, -z1, x1, y1, -z0, ink, o); };
    b.transform(new THREE.Matrix4().makeScale(N, N, N).setPosition(-at[0], -at[1], -at[2])); fn(put, blob, pair, b);
  } });
  const eyes = (pair, x, y, z) => { pair(x, y, z, x + 0.5, y + 6, z + 5, "eye"); pair(x + 0.5, y + 0.6, z + 0.4, x + 0.8, y + 4.6, z + 3.4, "pupil"); };
  // głowy (szyja na wysokości 60) i barwy: [tułów, dłoń, głowa]
  const ANIMALS = {
    pig: ["pig", "pigDark", (put, blob, pair) => {
      blob(-10, 58, -14, 10, 83, 14, "pig", 3); blob(9, 62, -6.5, 14, 72, 6.5, "pigLight", 1); pair(14, 65, 1.6, 14.3, 69, 4.2, "pigDark"); eyes(pair, 10, 73, 4);
      pair(-3, 81, 6, 5, 88, 14, "pigDark"); pair(-1, 86, 9, 5, 91, 14, "pigDark");
    }],
    sheep: ["wool", "face", (put, blob, pair) => {
      blob(-13, 62, -15, 8, 88, 15, "wool", 4); blob(-8, 82, -11, 10, 93, 11, "woolLight", 3); blob(-2, 57, -8.5, 13, 79, 8.5, "face", 2); eyes(pair, 13, 69, 1.8); pair(13, 60, 1, 13.3, 62, 3, "wool");
      pair(-1, 67, 14, 5, 73, 23, "face");
    }],
    horse: ["horse", "mane", (put, blob, pair) => {
      put(-8, 46, -7, 6, 74, 7, "horse"); blob(-8, 68, -8.5, 12, 92, 8.5, "horse", 2); blob(5, 60, -7.5, 18, 76, 7.5, "muzzle", 2); pair(18, 67, 2, 18.3, 70, 5, "mane"); eyes(pair, 12, 80, 2.6);
      pair(-6, 91, 2.6, -1, 99, 7.6, "horse"); put(-12, 58, -3.5, -7, 97, 3.5, "mane"); put(3, 88, -4, 13.6, 95, 4, "mane");
    }],
    duck: ["feather", "feather", (put, blob, pair) => {
      put(-4, 52, -5, 5, 80, 5, "feather"); blob(-8, 76, -9, 8, 94, 9, "feather", 3); blob(7, 78, -6.5, 19, 83, 6.5, "beak", 1); eyes(pair, 8, 84, 1.6); put(-5, 93, -2, 1, 98, 2, "feather");
    }],
    hare: ["hare", "hareIn", (put, blob, pair) => {
      blob(-9, 58, -12, 9, 81, 12, "hare", 3); blob(8, 60, -6, 12, 69, 6, "hareIn", 1); put(12, 66.5, -1.6, 12.6, 69, 1.6, "pigDark"); put(11.8, 57.4, -2, 12.4, 61, 2, "eye"); eyes(pair, 9, 70, 3);
      pair(-3, 80, 2.4, 2, 106, 9.6, "hare"); pair(2, 83, 4.2, 2.4, 103, 7.8, "hareIn");
    }],
    cat: ["cat", "catDark", (put, blob, pair) => {
      blob(-9, 58, -13.5, 9, 80, 13.5, "cat", 3); blob(8, 60, -5, 11, 67, 5, "muzzle", 1); put(11, 65.6, -1.4, 11.5, 67.6, 1.4, "pigDark"); eyes(pair, 9, 69, 3.4);
      pair(-3, 79, 4.6, 3, 85, 13, "cat"); pair(-3, 85, 7, 3, 90, 11, "catDark"); for (const z of [-4, 0, 4]) put(-6, 80, z - 1, 7, 80.5, z + 1, "catDark");
    }],
    dog: ["dog", "dogDark", (put, blob, pair) => {
      blob(-9, 58, -12, 9, 82, 12, "dog", 3); blob(8, 60, -6.5, 17, 70, 6.5, "muzzle", 1); blob(16, 66, -3, 18.4, 70, 3, "pupil", 0.5); eyes(pair, 9, 71, 3); pair(-5, 60, 11.6, 3, 84, 16.6, "dogDark");
    }],
  };
  const TAILS = {
    pig: (put) => { put(-12, 29, -2.4, -9, 32, 1, "pigDark"); put(-13, 31, -0.6, -10, 34.6, 2.6, "pigDark"); put(-14.4, 33.4, -2.4, -12, 36, 0.4, "pigDark"); }, sheep: (put, blob) => blob(-14, 27, -4.4, -10, 36, 4.4, "woolLight", 1.5),
    horse: (put) => { put(-12, 32, -2.6, -8, 38, 2.6, "mane"); put(-14, 8, -3, -10, 34, 3, "mane"); }, duck: (put) => { put(-14, 26, -7, -8, 31, 7, "feather"); put(-16.4, 30, -4.4, -12.6, 34, 4.4, "feather"); },
    hare: (put, blob) => blob(-14, 26, -4.4, -8.6, 34.6, 4.4, "eye", 1.5), cat: (put) => { put(-15, 26, -1.8, -8.6, 29.4, 1.8, "cat"); put(-17.6, 28, -1.8, -14.4, 45, 1.8, "cat"); put(-16.4, 44, -1.8, -11, 48, 1.8, "catDark"); },
    dog: (put) => { put(-13, 29, -1.8, -8.6, 32.4, 1.8, "dogDark"); put(-15.6, 31.4, -1.8, -12, 41, 1.8, "dogDark"); },
  };
  // stroje i drobiazgi na głowie i szyi
  const WEAR = {
    hat: (ink, trim) => (put, blob, pair, top) => { put(-6, top, -6, 6, top + 4, 6, ink); put(-4.4, top + 4, -4.4, 4.4, top + 8, 4.4, trim); put(-2.8, top + 8, -2.8, 2.8, top + 12, 2.8, ink); put(-1.6, top + 12, -1.6, 1.6, top + 15, 1.6, "eye"); },
    band: (ink) => (put, blob, pair, top) => { put(-10.6, top - 10, -14.6, 10.6, top - 6, 14.6, ink); },
    phones: (ink) => (put, blob, pair, top) => { put(-2, top - 1, -15, 3, top + 2.4, 15, "dark"); pair(-4, top - 16, 13.4, 5, top - 4, 17.6, ink); },
    none: () => () => {},
  };
  const TOPS = { pig: 83, sheep: 92, horse: 92, duck: 94, hare: 81, cat: 80.4, dog: 82 };
  // stick = barwa świecącej pałeczki w prawej ręce; legs = widać go całego
  // phone = trzyma w górze telefon i nagrywa scenę; straps = ogrodniczki ze skrzyżowanymi szelkami
  const guest = ({ kind, wear = WEAR.none(), shirt = null, stick = null, legs = false, phone = false, straps = null }) => {
    const [coat, paw, head] = ANIMALS[kind], arm = (s) => (put) => {
      const z0 = s > 0 ? 13 : -20, z1 = s > 0 ? 20 : -13; put(-4, 38, z0, 4, 60, z1, shirt || coat); put(-3.6, 32, z0 + 0.4, 3.6, 38, z1 - 0.4, paw);
      if (phone && s > 0) { put(-1.6, 23, 11.6, 1.2, 33, 21.4, "black"); put(-2, 24.4, 12.4, -1.6, 31.6, 20.6, "blue", { glow: 0.7 }); put(-2.3, 25, 14.6, -2, 28.6, 18.2, "cream", { glow: 0.6 }); }
      if (stick && s > 0) { put(-1.6, 29, 15, 1.6, 35, 18, "dark"); put(-1.3, 14, 15.2, 1.3, 29, 17.8, stick, { glow: 1 }); }
    };
    return {
      body: part([0, 22, 0], null, (put, blob, pair) => { blob(-9, 22, -14, 9, 60, 14, coat, 3); if (shirt) put(-9.4, 27, -14.4, 9.4, 55, 14.4, shirt);
        if (straps) { put(-9.6, 21, -14.6, 9.6, 38, 14.6, straps); pair(-9.7, 37, 6, 9.7, 60.4, 9.4, straps); put(-9.8, 44, -8, -9, 47, 8, straps); } TAILS[kind](put, blob); }),
      head: part([0, 58, 0], "body", (put, blob, pair, b) => { head(put, blob, pair); wear(put, blob, pair, TOPS[kind]); }),
      armR: part([0, 57, 14], "body", arm(1)), armL: part([0, 57, -14], "body", arm(-1)),
      ...(legs ? { legR: part([0, 24, 6], null, (put) => { put(-5, 4, 2, 5, 25, 11, coat); put(-5, 0, 1.6, 7, 5, 11.4, paw); }), legL: part([0, 24, -6], null, (put) => { put(-5, 4, -11, 5, 25, -2, coat); put(-5, 0, -11.4, 7, 5, -1.6, paw); }) } : {}),
    };
  };
  // DJ KOZA: rogi zagięte do tyłu, broda, słuchawki; ręce od łokcia w górę, bo na pulpicie leżą płyty
  const GOAT = {
    body: part([0, 20, 0], null, (put, blob) => { blob(-9, 20, -14, 9, 60, 14, "goat", 3); put(-9.6, 22, -14.6, 9.6, 54, 14.6, "violet"); put(9.6, 26, -5, 10, 48, 5, "yellow"); }),
    head: part([0, 58, 0], "body", (put, blob, pair) => {
      blob(-8, 60, -10, 11, 82, 10, "goat", 3); blob(8, 58, -6.5, 19, 71, 6.5, "woolLight", 2); pair(19, 66, 1.6, 19.3, 68.6, 4, "face"); put(9, 47, -3, 15, 59, 3, "goat"); eyes(pair, 11, 73, 2.6);
      pair(-4, 81, 2.6, 2, 88, 8, "horn"); pair(-8, 87, 3.4, -1, 93, 8.6, "horn"); pair(-13, 91, 4.4, -6, 96, 9.4, "horn"); pair(-2, 66, 10, 4, 71, 21, "goat");
      put(-1.6, 82, -11.6, 3, 85, 11.6, "dark"); pair(-4, 69, 9.8, 6, 82, 14, "turquoise");
    }),
    armR: part([0, 56, 14], "body", (put) => { put(-4, 36, 13, 4, 58, 20, "violet"); put(-3.4, 28, 13.4, 3.4, 37, 19.6, "goat"); put(-3.8, 24, 13, 3.8, 29, 20, "horn"); }),
    armL: part([0, 56, -14], "body", (put) => { put(-4, 36, -20, 4, 58, -13, "violet"); put(-3.4, 28, -19.6, 3.4, 37, -13.4, "goat"); put(-3.8, 24, -20, 3.8, 29, -13, "horn"); }),
  };
  // krowa za barem: łaty, czepek, w ręce wstrząsacz do koktajli mlecznych
  const BARMAID = {
    body: part([0, 20, 0], null, (put, blob) => { blob(-10, 20, -16, 10, 62, 16, "cow", 3); put(-10.4, 20, -13, 10.6, 52, 13, "turquoise"); put(9, 46, 13, 10.4, 58, 16.4, "face"); }),
    head: part([0, 60, 0], "body", (put, blob, pair) => {
      blob(-9, 60, -13, 10, 86, 13, "cow", 3); put(2, 74, 3, 10.4, 86.4, 13.4, "face"); blob(8, 58, -10, 16, 70, 10, "pigLight", 2); pair(16, 63, 3, 16.3, 66, 6, "pigDark"); eyes(pair, 10.2, 74, 2.6);
      pair(-2, 76, 12.6, 4, 82, 22, "face"); pair(-3, 85, 8, 2, 93, 12, "horn"); put(-9, 86, -7, 7, 91, 7, "eye"); put(-7, 91, -5, 5, 94, 5, "eye");
    }),
    armR: part([0, 58, 16], "body", (put) => { put(-4, 36, 15, 4, 60, 22, "cow"); put(-3.8, 31, 15.2, 3.8, 36, 21.8, "face"); put(-4.6, 18, 14.6, 4.6, 32, 22.4, "steel"); put(-3, 13, 16, 3, 18, 21, "grey"); }),
    armL: part([0, 58, -16], "body", (put) => { put(-4, 36, -22, 4, 60, -15, "cow"); put(-3.8, 31, -21.8, 3.8, 36, -15.2, "face"); }),
  };

  // sowa z belki pod dachem: słucha muzyki i kręci głową
  const OWL = {
    body: part([0, 0, 0], null, (put, blob, pair) => { blob(-7, 0, -8, 7, 20, 8, "owl", 3); blob(5, 2, -5.4, 8, 16, 5.4, "owlLight", 1.5); for (const y of [5, 9, 13]) pair(8, y, y % 2 ? 1 : 2, 8.3, y + 1.4, y % 2 ? 3 : 4, "owl"); pair(4, -2, 1.4, 9, 1, 4.4, "beak"); }),
    head: part([0, 18, 0], "body", (put, blob, pair) => { blob(-7.4, 18, -9.4, 7.4, 32, 9.4, "owl", 3); pair(7.4, 21, 0.6, 8.2, 29.4, 8.4, "owlLight"); pair(8.2, 22.4, 1.6, 8.7, 28.2, 7.2, "eye"); pair(8.7, 23.4, 2.8, 9, 27.2, 6, "pupil"); put(8, 20, -1.2, 10.4, 23.4, 1.2, "beak"); pair(-2, 31, 5, 3, 36, 9.4, "owl"); }),
    armR: part([0, 17, 8], "body", (put) => put(-6, 3, 8, 5, 17, 10, "horn")), armL: part([0, 17, -8], "body", (put) => put(-6, 3, -10, 5, 17, -8, "horn")),
  };

  // Gości jest prawie sto, a w oknie widać naraz około połowy. Kto jest poza kadrem, śpi: nie tańczy, a three.js pomija jego kości.
  // Dla karty to jedna siatka i jedno polecenie. Goście stoją w niej od lewej do prawej, więc rysuje się tylko kawałek od pierwszego do ostatniego, który nie śpi.
  // Śpiący z tego kawałka też jest rysowany, tyle że poza oknem; dlatego na początku kości każdego liczy się raz.
  // list: [{ cast, at: [x, y, z], yaw, size }]; dolls są w tej samej kolejności; doll.root.visible = nie śpi
  const REACH = { side: 1.85, deep: 1.45, up: 3.75, down: 0.1 };     // tyle miejsca wokół stóp zajmuje w tańcu gość wielkości 1 z pałeczką w ręce
  const walkAwake = function (force) { if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force); };
  function gather(env, list, { name, mat }) {
    const row = list.map((_, i) => i).sort((a, b) => list[a].at[0] - list[b].at[0]), { mesh, dolls } = P.troupe(env, row.map((i) => list[i].cast), { name, mat, shadow: false });
    const { geometry: g, skeleton } = mesh, { bones, boneInverses } = skeleton, frustum = new THREE.Frustum(), view = new THREE.Matrix4(), now = new THREE.Matrix4();
    const all = dolls.map(({ root }, n) => {
      const { at: [x, y, z], yaw, size = 1 } = list[row[n]], side = REACH.side * size, deep = REACH.deep * size;
      root.position.set(x, y, z); root.rotation.y = yaw; root.scale.multiplyScalar(size); root.updateMatrixWorld = walkAwake;
      return { root, box: new THREE.Box3(new THREE.Vector3(x - side, y - REACH.down * size, z - deep), new THREE.Vector3(x + side, y + REACH.up * size, z + deep)), bone: bones.indexOf(root), nextBone: n + 1 < dolls.length ? bones.indexOf(dolls[n + 1].root) : bones.length, corner: 0, nextCorner: 0 };
    });
    // które rogi ścian z listy rysowania należą do kogo
    let n = 0; for (let i = 0, { index, attributes: { skinIndex } } = g; i < index.count; i++) { const bone = skinIndex.getX(index.getX(i)); while (bone >= all[n].nextBone) all[++n].corner = i; all[n].nextCorner = i + 1; }
    mesh.updateMatrixWorld(true); skeleton.update();
    skeleton.update = () => {
      for (let k = 0; k < all.length; k++) { const one = all[k]; if (one.root.visible) for (let b = one.bone; b < one.nextBone; b++) now.multiplyMatrices(bones[b].matrixWorld, boneInverses[b]).toArray(skeleton.boneMatrices, b * 16); }
      if (skeleton.boneTexture) skeleton.boneTexture.needsUpdate = true;
    };
    const back = []; row.forEach((i, n) => { back[i] = dolls[n]; });
    // po ruchu kamery, przed tańcami
    const watch = ({ camera }) => {
      camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let from = Infinity, to = 0;
      for (let k = 0; k < all.length; k++) {
        const one = all[k]; one.root.visible = frustum.intersectsBox(one.box);
        if (one.root.visible) { from = Math.min(from, one.corner); to = one.nextCorner; }
      }
      g.setDrawRange(to ? from : 0, to ? to - from : 0);
    };
    return { dolls: back, watch };
  }

  // Tańce: każdy gość ma swój, a w grupie wszyscy trzymają to samo tempo. Fale rytmu leżą w tablicy, bo ułamki podawane funkcjom
  // w argumentach zostawiają co klatkę śmieci w pamięci. ON = fala na każde uderzenie, SLOW = na co drugie, LATE = pół fali później, SIDE = ćwierć, NOW = numer uderzenia
  const wave = (b, shift = 0) => Math.sin((b + shift) * Math.PI), WAVES = new Float64Array(6), [ON, ON_LATE, SLOW, SLOW_LATE, SIDE, NOW] = [0, 1, 2, 3, 4, 5];
  const DANCE = {
    // skacze z rękami w górze
    hop(d) { const s = WAVES[ON_LATE]; d.root.position.y += Math.abs(WAVES[ON]) * 0.24; d.armR.rotation.x = -2.7 + s * 0.25; d.armL.rotation.x = 2.7 + s * 0.25; d.head.rotation.x = WAVES[ON] * 0.06; },
    // kołysze się na boki i macha obiema rękami nad głową
    sway(d) { const s = WAVES[SLOW]; d.body.rotation.x = s * 0.16; d.head.rotation.x = s * 0.12; d.armR.rotation.x = -2.75 + s * 0.45; d.armL.rotation.x = 2.75 + s * 0.45; d.root.position.y += Math.abs(WAVES[SLOW_LATE]) * 0.08; },
    // skręca się, a ręce chodzą na zmianę
    twist(d) { const s = WAVES[ON]; d.body.rotation.y = s * 0.42; d.head.rotation.y = -s * 0.3; d.armR.rotation.z = 1.3 + s * 0.7; d.armL.rotation.z = 1.3 - s * 0.7; d.root.position.y += 0.05 * Math.abs(s); },
    // kiwa głową, jedna ręka w górze
    pump(d) { const s = Math.abs(WAVES[ON]); d.head.rotation.z = -0.1 - 0.16 * s; d.body.rotation.z = -0.05 * s; d.armR.rotation.x = -2.85 + 0.5 * Math.abs(WAVES[SIDE]); d.armL.rotation.x = 0.35; d.root.position.y += 0.06 * s; },
    // fala: ręce w bok, raz jedna wyżej, raz druga
    wings(d) { const s = WAVES[SLOW]; d.armR.rotation.x = -1.6 - s * 0.75; d.armL.rotation.x = 1.6 - s * 0.75; d.body.rotation.x = -s * 0.1; d.head.rotation.x = s * 0.14; d.root.position.y += Math.abs(WAVES[ON]) * 0.1; },
  };
  // Parkiet za sceną: ciasne grupki różnej wielkości, między nimi przerwy; dalsze rzędy widać wyżej. [środek, głębokość, ile, taniec]
  // Przerwy wypadają za głowami niskich laserów (kolumny 6, 14, 23, 33): kto idzie w ich stronę, widzi uśpioną głowę na ciemnym tle, a nie na tłumie
  const GROUPS = [
    [-3.2, -5, 2, "sway"], [2.6, -5, 4, "hop"], [8.5, -6, 2, "twist"], [11.6, -4.9, 4, "sway"], [17.7, -5.8, 2, "wings"], [20.8, -5, 3, "pump"], [27.4, -5, 4, "wings"], [30.9, -5.8, 2, "twist"], [38, -5, 5, "hop"], [43.6, -5.6, 2, "sway"], [48.4, -5, 3, "pump"], [54, -5.4, 3, "hop"],
    [-0.4, -8.4, 2, "pump"], [10, -8.4, 3, "sway"], [19.2, -8.3, 3, "hop"], [29.2, -8.3, 3, "pump"], [40.4, -8.4, 3, "wings"], [51, -8.4, 3, "hop"],
  ];
  const KINDS = Object.keys(ANIMALS), HATS = [WEAR.hat("yellow", "violet"), WEAR.none(), WEAR.phones("turquoise"), WEAR.none(), WEAR.band("yellow"), WEAR.none(), WEAR.hat("turquoise", "blue")];
  const CROWD = GROUPS.flatMap(([x, z, n, dance], g) => Array.from({ length: n }, (_, i) => ({
    x: x + (i - (n - 1) / 2) * 1.02 + (hash(g, i, 31) - 0.5) * 0.3, z: z - (i % 2) * 0.75 - hash(g, i, 32) * 0.4, size: 0.92 + hash(g, i, 33) * 0.16, dance: i === n - 1 && n > 3 ? "twist" : dance, phase: hash(g, i, 34) * 0.16, turn: (hash(g, i, 35) - 0.5) * 0.7,
    look: { kind: KINDS[(g * 3 + i * 2 + (g >> 1)) % KINDS.length], wear: HATS[(g * 2 + i) % HATS.length], shirt: [null, "velvet", null, "dark", "grey"][(g + i) % 5], stick: (g + i) % 4 === 1 ? ["turquoise", "yellow", "blue"][g % 3] : null }
  })));

  // ---------- życie na przedniej ścianie ----------
  // co: obrazek z WALL → [{ x, y w pikselach od lewego górnego rogu, out = ile przed ścianą, cast, move(kukiełka, numer) }]; tu x w prawo, y w górę, z do widza
  const mouse = (coat, ink) => ({
    body: part([0, 0, 0], null, (put) => { put(-3, 0, 0, 3, 8, 4, ink); put(-2.4, -1, 0.6, -0.6, 0.4, 3.4, coat); put(0.6, -1, 0.6, 2.4, 0.4, 3.4, coat); }),
    head: part([0, 8, 0], "body", (put) => { put(-4, 8, 0, 4, 14, 5, coat); for (const x of [-4.6, 1.6]) put(x, 13, 1, x + 3, 16.4, 2.4, coat); for (const x of [-2.4, 1.2]) put(x, 11, 5, x + 1.2, 12.4, 5.2, "pupil"); put(-0.6, 9, 5, 0.6, 10, 5.6, "pig"); }),
    armR: part([3, 7, 2], "body", (put) => put(3, 6, 1, 7.4, 7.6, 2.6, coat)), armL: part([-3, 7, 2], "body", (put) => put(-7.4, 6, 1, -3, 7.6, 2.6, coat)),
  });
  const party = (d, i) => { const s = Math.sin((WAVES[NOW] + i * 0.3) * Math.PI); d.body.position.y = Math.abs(s) * 2.2; d.body.rotation.z = s * 0.1; d.head.rotation.z = -s * 0.12; d.armR.rotation.z = 0.7 + s * 0.5; d.armL.rotation.z = -0.7 + s * 0.5; };
  const reel = { hub: part([0, 0, 0], null, (put, blob, pair, b) => { drum(b, "z", 0, 0, 6 * PX, 0, 1.2 * PX, "discoPaint", inked("cream")); drum(b, "z", 0, 0, 3.4 * PX, 1.2 * PX, 1.6 * PX, "discoPaint", inked("black")); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; put(Math.cos(a) * 3 - 0.8, Math.sin(a) * 3 - 0.8, 1.2, Math.cos(a) * 3 + 0.8, Math.sin(a) * 3 + 0.8, 2, "cream"); } }) };
  const needle = { hand: part([0, 0, 0], null, (put) => { put(-0.7, 0, 0, 0.7, 25, 0.8, "black"); put(-3, -2, 0, 3, 2, 1.6, "dark"); }) };
  const cone = (r) => ({ cone: part([0, 0, 0], null, (put, blob, pair, b) => { drum(b, "z", 0, 0, r * PX, 0, 1.4 * PX, "discoPaint", inked("dark")); drum(b, "z", 0, 0, r * 0.74 * PX, 1.4 * PX, 2.4 * PX, "discoPaint", inked("black")); drum(b, "z", 0, 0, r * 0.36 * PX, 2.4 * PX, 4 * PX, "discoPaint", inked("grey")); }) });
  // membrana wychodzi na uderzenie i wraca, miękko
  const pump = (d) => { const k = WAVES[NOW] % 1; d.cone.scale.z = 0.75 + 0.75 * Math.sin(Math.PI * Math.min(1, k * 1.7)) ** 2; };
  const swing = (d, i) => { const b = WAVES[NOW]; d.hand.rotation.z = 0.35 - 0.62 * (0.5 - 0.5 * Math.cos((b + i * 0.35) * TAU)) - 0.3 * Math.sin(b / 4 * Math.PI + i * 1.7); };
  const spool = (d, i) => { d.hub.rotation.z = -WAVES[NOW] * (i ? 0.62 : 0.45); };
  const bead = { ball: part([0, 0, 0], null, (put) => { put(-3, -3, -3, 3, 3, 3, "steel"); for (const [x, y] of [[-2, 0], [0.4, 1.4], [1, -2]]) put(x, y, 3, x + 1.4, y + 1.4, 3.2, "eye"); put(-3.2, -1, -1, -3, 1, 1, "eye"); }), wire: part([0, 0, 0], null, (put) => put(-0.4, 3, -0.4, 0.4, 13, 0.4, "black")) };
  const LIVING = {
    tape: [{ x: 34, y: 53, out: 4.2, cast: reel, move: spool }, { x: 62, y: 53, out: 4.2, cast: reel, move: spool }],
    meters: [{ x: 27, y: 50, out: 4.2, cast: needle, move: swing }, { x: 69, y: 50, out: 4.2, cast: needle, move: swing }],
    mice: [{ x: 38, y: 74, out: 0.4, cast: mouse("grey", "yellow"), move: party }, { x: 54, y: 75, out: 0.4, cast: mouse("steel", "turquoise"), move: party }, { x: 71, y: 74, out: 0.4, cast: mouse("grey", "violet"), move: party }, { x: 47, y: 42, out: 4, cast: bead, move: (d) => { d.ball.rotation.y = WAVES[NOW] * 0.4; } }],
    bass: [{ x: 32, y: 53, out: 0.4, cast: cone(18), move: pump }],
  };

  // ==========================================================================
  //  Światła w shaderach
  // ==========================================================================
  const f = (v) => v.toFixed(4), vec3 = (hex) => `vec3( ${VX.rgb(hex).map((v) => f(v / 255)).join(", ")} )`;
  const lin3 = (hex) => `vec3( ${dye(hex).map(f).join(", ")} )`;                // ta sama barwa w świetle liniowym
  // barwy zabawy w pętli tam i z powrotem: nigdy przez czerwień ani zieleń
  const PARTY = `
const float TAU = 6.2831853;
vec3 party( float h ) {
  h = abs( fract( h * 0.5 ) * 2.0 - 1.0 ) * 3.0;
  return h < 1.0 ? mix( ${vec3(HEX.turquoise)}, ${vec3(HEX.blue)}, h ) : h < 2.0 ? mix( ${vec3(HEX.blue)}, ${vec3(HEX.violet)}, h - 1.0 ) : mix( ${vec3(HEX.violet)}, ${vec3(HEX.pink)}, h - 2.0 );
}
float chance( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
`;
  // Plamki z lustrzanej kuli to obrazek w kratkę: w co czwartym polu barwna plamka z jasnym środkiem i miękkim brzegiem. Pada na ściany jak z rzutnika
  // i powoli sunie w bok. Gotowy obrazek kosztuje mniej niż liczenie plamek w każdym pikselu
  const DOTS = { fields: 16, px: 16, inks: ["turquoise", "blue", "violet", "pink"] };         // bez żółtej: na brązowych deskach byłaby pomarańczowa jak lasery
  function mirrorDots() {
    const { fields, px, inks } = DOTS, wide = fields * px, data = new Uint8Array(wide * wide * 4), soft = (from, to, v) => { const k = Math.min(1, Math.max(0, (v - from) / (to - from))); return 1 - k * k * (3 - 2 * k); };
    for (let r = 0; r < fields; r++) for (let c = 0; c < fields; c++) {
      if (hash(c, r, 51) > 0.24) continue;
      const size = px * (0.15 + 0.08 * hash(c, r, 52)), ink = dye(HEX[inks[Math.floor(hash(c, r, 53) * inks.length)]]);
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const far = Math.max(Math.abs(x + 0.5 - px / 2), Math.abs(y + 0.5 - px / 2)) / size, light = soft(0.6, 1.6, far), core = soft(0.25, 0.75, far), at = ((r * px + y) * wide + c * px + x) * 4;
        ink.forEach((v, i) => { data[at + i] = 255 * Math.min(1, v * light + 0.6 * core); });
      }
    }
    const tex = new THREE.DataTexture(data, wide, wide); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; return tex;
  }

  // Światło sali na wspólnym materiale: ciepły reflektor świeci na scenę, a w głębi jest go mniej; po wszystkim suną barwne światło i plamki z kuli.
  // dim = ile z ciepłego reflektora dochodzi w głąb; wash = ile barwnego światła biorą ściany (podłogi zawsze całe), drift = jak szybko ono płynie;
  // near, front = jak ciemne jest to, co stoi tuż za sceną i przed sceną; rim = jak mocno barwne światło z góry obrysowuje głowy; air = ile fioletowego powietrza przykrywa dalsze rzędy tłumu;
  // dots = obrazek plamek z kuli (padają tylko na salę: na tańczących robiłyby bałagan za plecami jaszczurki)
  function hallLight(s, F, { dim, wash, drift = 1, near = 1, front, rim = 0, air = 0, dots = null }) {
    // Barwne światło, mrok, lampki i miejsce w obrazku plamek liczy się w rogach ścian, a piksele tylko je nakładają. Cienie słońca tu nie padają, więc shader ich nie szuka.
    // Rzutnik plamek stoi od strony widza, dlatego nikt nie widzi ich jako smug
    const passed = "#undef USE_SHADOWMAP\nvarying vec4 vTone;\nvarying float vLamp;\n" + (rim ? "varying vec3 vRim;\n" : "") + (dots ? "varying vec3 vDots;\n" : "");
    s.vertexShader = passed + PARTY + swap(s.vertexShader, "#include <project_vertex>", `#include <project_vertex>
  vec3 at = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz, side = normalize( mat3( modelMatrix ) * objectNormal ), washed = party( at.x * 0.06 + at.z * 0.05 + uTime * 0.05 * ${f(drift)} );
  float up = max( side.y, 0.0 ), dark = mix( mix( 1.0, ${f(near)}, smoothstep( -11.0, -9.0, at.z ) ), ${f(front)}, smoothstep( 1.0, 4.0, at.z ) ) * ( 1.0 - 0.75 * smoothstep( 13.0, 38.0, at.z ) );
  vTone = vec4( mix( vec3( 1.0 ), 0.62 + washed * 1.1, mix( ${f(wash)}, 1.0, up ) ) * dark, ${f(air)} * step( -10.5, at.z ) * ( 1.0 - smoothstep( -8.4, -5.8, at.z ) ) );
  // żywe lampki: 1.. = słońce, jaśniejsze kręgi rozchodzą się co cztery uderzenia; 3.. = żarówki girland, każda gaśnie i zapala się sama
  float lampId = block.w, turn = uTime * ${f(BEAT)}; vLamp = 1.0;
  if ( lampId > 2.5 ) vLamp = 0.72 + 0.28 * sin( uTime * 0.9 + lampId * 40.0 );
  else if ( lampId > 0.5 ) { float ring = 0.5 + 0.5 * cos( TAU * ( ( lampId - 1.0 ) * 1.5 - turn / 4.0 ) ); vLamp = 0.7 + 0.5 * ring * ring; }` + (rim ? `
  vRim = washed * ${f(rim)} * ( up * up + 0.4 * max( abs( side.x ) - 0.4, 0.0 ) );` : "") + (dots ? `
  vec3 ray = at - vec3( ${f(BALL.x)}, ${f(F + 9)}, 6.0 );
  vDots = vec3( ray.xy / max( -ray.z, 2.0 ) * 20.0 + vec2( uTime * 0.45, 0.0 ), at.z > -3.6 ? 0.0 : -dot( side, normalize( ray ) ) * ( side.y < -0.5 ? 0.6 : 4.0 ) );` : ""));
    if (dots) s.uniforms.uDots = { value: dots };
    s.fragmentShader = passed + (dots ? "uniform sampler2D uDots;\n" : "") + swap(swap(s.fragmentShader, "reflectedLight.directDiffuse *= vxLight.y", `reflectedLight.directDiffuse *= ${f(dim)} * vxLight.y`), "outgoingLight = mix( outgoingLight, uFlash.rgb, uFlash.a );", `
  outgoingLight = vLamp * mix( outgoingLight * vTone.rgb${rim ? " + diffuseColor.rgb * vRim" : ""}, outgoingLight, vxGlow );${dots ? `
  vec2 spot = vDots.xy + dFdx( vDots.xy ) * vxStep.x + dFdy( vDots.xy ) * vxStep.y;
  if ( vDots.z > 0.0 ) outgoingLight += texture2D( uDots, spot / ${f(DOTS.fields)} ).rgb * ( 0.05 + min( 1.6 * dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ), 0.3 ) ) * min( vDots.z, 1.0 ) * ( 1.0 - vxGlow );` : ""}${air ? `
  outgoingLight = mix( outgoingLight, ${lin3("#33235c")}, vTone.a * ( 1.0 - vxGlow ) );` : ""}
  outgoingLight = mix( outgoingLight, uFlash.rgb, uFlash.a );`);
  }

  // ---------- film ze światłami: płyty sceny, korektor, jego odbicie i żarówki platform ----------
  // Każda płyta, słupek i żarówka to osobny czworokąt: barwę i wysokość liczy się raz w jego rogach, a piksele tylko je malują
  const FILM = {
    vertex: (cols) => `
attribute vec2 at;
attribute vec4 kind;                                               // co to jest; płyta: kolumna, rząd; słupek: numer, okno, przesunięcie barwy; żarówka: numer
varying vec2 vAt;
varying vec3 vKind, vCol;
uniform float uTime, uTrail[ ${cols} ];
uniform vec3 uHero, uBang;                                         // miejsce jaszczurki, czy stoi na scenie; ostatnie lądowanie: miejsce, sekundy, siła
${PARTY}
float beat() { return uTime * ${f(BEAT)}; }
float pattern( float n, vec2 c, float b ) {
  if ( n < 0.5 ) { float d = abs( mod( c.x + b * 0.25, 8.0 ) - 4.0 ) + abs( c.y - 1.0 ); return 0.5 + 0.5 * cos( TAU * d / 4.0 ); }
  if ( n < 1.5 ) return 0.5 + 0.5 * cos( TAU * ( ( c.x + c.y * 1.5 ) / 9.0 - b / 8.0 ) );
  if ( n < 2.5 ) return 0.5 + 0.5 * cos( TAU * ( c.x + c.y ) / 2.0 ) * sin( TAU * b / 8.0 );
  return smoothstep( 0.3, 1.0, cos( TAU * ( abs( c.x - 24.0 ) / 12.0 - b / 8.0 ) ) );
}
vec3 tile( vec2 c ) {
  float b = beat(), part = b / 32.0, n = mod( floor( part ), 4.0 ), v = mix( pattern( n, c, b ), pattern( mod( n + 1.0, 4.0 ), c, b ), smoothstep( 0.9, 1.0, fract( part ) ) );
  vec3 col = mix( vec3( 0.24, 0.20, 0.52 ), min( party( c.x * 0.085 + b * 0.02 ) * 1.25 + 0.04, vec3( 1.0 ) ), 0.04 + 0.96 * v );
  float away = abs( c.x + 0.5 - uHero.x ); int i = int( c.x );
  col = mix( col, vec3( 0.34, 0.30, 0.66 ), ( 1.0 - smoothstep( 0.8, 2.0, away ) ) * uHero.y );
  if ( i >= 0 && i < ${cols} ) col = mix( col, vec3( 1.0, 0.86, 0.55 ), uTrail[ i ] * 0.8 );
  return col + vec3( 0.4 ) * uBang.z * ( 1.0 - smoothstep( 0.0, 1.6, abs( abs( c.x + 0.5 - uBang.x ) - uBang.y * 12.0 ) ) );
}
float level( float i, float seed, float ago ) {
  float t = uTime - ago, b = t * ${f(BEAT)};
  return 0.16 + 0.3 * ( 0.5 + 0.5 * sin( i * 0.55 + seed * 2.0 + t * 0.9 ) ) + 0.2 * ( 0.5 + 0.5 * sin( i * 1.7 - t * 1.3 + seed ) ) + 0.18 * ( 0.5 - 0.5 * cos( TAU * b / 2.0 + i * 2.2 ) ) + 0.1 * ( 0.5 - 0.5 * cos( TAU * b + i * 0.4 ) );
}
void main() {
  vAt = at; vKind = vec3( kind.x, 0.0, 0.0 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  if ( kind.x < 0.5 ) vCol = tile( kind.yz );
  else if ( kind.x < 2.5 ) {                                       // wysokość słupka i jasnej kostki, która opada za nim powoli
    float cap = 0.0; for ( int k = 0; k < 6; k++ ) cap = max( cap, level( kind.y, kind.z, float( k ) * 0.15 ) - float( k ) * 0.03 );
    vKind.yz = vec2( level( kind.y, kind.z, 0.0 ), cap ) * ${f(EQ.rows)}; vCol = vec3( ( kind.y + kind.w ) * 0.02 + uTime * 0.04, kind.y, 0.0 );
  } else { float d = mod( kind.y - beat() * 0.5, 4.0 ); vCol = vec3( 1.0, 0.95, 0.8 ) * 0.42 * ( 1.0 - smoothstep( 0.2, 1.0, min( d, 4.0 - d ) ) ); }      // światełko przeskakuje co uderzenie na następną żarówkę, miękko
}`,
    fragment: `
varying vec2 vAt;
varying vec3 vKind, vCol;
${PARTY}
vec4 bars() {
  float r = floor( vAt.y ); if ( vAt.y - r < 0.1667 ) discard;
  float on = clamp( ( vKind.y - r ) / 1.6, 0.0, 1.0 ), lid = 1.0 - smoothstep( 0.35, 0.65, abs( vKind.z + 0.4 - r ) ); if ( on + lid <= 0.0 ) discard;
  vec3 hue = party( vCol.x + r * 0.05 );
  return mix( vec4( hue * ( 0.5 + 0.35 * r / ${f(EQ.rows)} ), 1.0 ) * on, vec4( min( hue * 1.2 + 0.1, 1.0 ), 1.0 ) * 0.9, lid );
}
// parkiet przed sceną jest wywoskowany: słupki korektora odbijają się w nim do góry nogami, rozmyte i coraz słabsze
vec4 shine() {
  float y = floor( vAt.y * 8.0 ) / 8.0 + 0.06, row = ( y / 2.7 - 0.56 ) / ${f(EQ.h * PX)};
  float l = smoothstep( -4.0, 1.0, row ) * clamp( ( vKind.y - row ) / 3.0, 0.0, 1.0 ) * ( 0.75 + 0.25 * chance( floor( vec2( y * 4.0, vCol.y * 0.2 ) ) ) ) * ( vAt.x > 0.75 ? 0.6 : 1.0 );
  return vec4( party( vCol.x + max( row, 0.0 ) * 0.05 ), 0.35 ) * l * 0.34;
}
void main() {
  if ( vKind.x < 0.5 ) { vec2 q = vAt - 0.5; gl_FragColor = vec4( vCol, 1.0 ) * ( 0.92 - 0.3 * dot( q, q ) ); }
  else gl_FragColor = vKind.x < 1.5 ? bars() : vKind.x < 2.5 ? shine() : vec4( vCol, 0.0 );
}`,
  };
  function lights(env, F, cols, platforms) {
    const at = [], pos = [], kind = [], index = [], SEAM = 0.05;      // SEAM = ciemny odstęp między płytami
    // czworokąt od (x0, y0, z0) po lewej na dole do (x1, y1, z1); u, v = miara w nim od rogu do rogu; k = kind
    const quad = (x0, y0, z0, x1, y1, z1, [u0, v0, u1, v1], ...k) => {
      const n = pos.length / 3; pos.push(x0, y0, z0, x1, y0, z0, x1, y1, z1, x0, y1, z1); at.push(u0, v0, u1, v0, u1, v1, u0, v1); for (let i = 0; i < 4; i++) kind.push(...k, ...[0, 0, 0].slice(k.length - 1)); index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    };
    for (let c = -1; c <= cols; c++) for (let r = 0; r < 3; r++) quad(c + SEAM, F + 0.012, 0.5 - r - SEAM, c + 1 - SEAM, F + 0.012, -0.5 - r + SEAM, [SEAM, SEAM, 1 - SEAM, 1 - SEAM], 0, c, r);
    WALL.forEach(([from, wide, what], no) => {
      if (what !== "eq") return;
      const x0 = from + EQ.left * PX, y1 = F - EQ.top * PX, y0 = y1 - EQ.rows * EQ.h * PX, z = 0.5 + 0.4 * PX, w = EQ.w * PX, n = ((wide - 1) * N + EQ.right - EQ.left) / EQ.w;
      for (let i = 0; i < n; i++) { quad(x0 + i * w, y0, z, x0 + (i + 0.875) * w, y1, z, [0, 0, 1, EQ.rows], 1, i, no, from * 4); quad(x0 + i * w, 0.014, 7, x0 + (i + 1) * w, 0.014, 0.6, [0, 6.5, 1, 0.1], 2, i, no, from * 4); }
    });
    for (const { c, n, y } of platforms) for (const row of BULBS.rows) for (let i = 0; i < n * 4; i++) quad(c + (i * 8 + 2.5) * PX, y - (row + 1.5) * PX, 0.5 + (BULBS.out + 0.2) * PX, c + (i * 8 + 5.5) * PX, y - (row - 1.5) * PX, 0.5 + (BULBS.out + 0.2) * PX, [0, 0, 1, 1], 3, i);
    const geo = env.own(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("at", new THREE.Float32BufferAttribute(at, 2)); geo.setAttribute("kind", new THREE.Float32BufferAttribute(kind, 4)); geo.setIndex(index);
    const uniforms = { uTime: VX.tex.uniforms.uTime, uTrail: { value: new Float32Array(cols) }, uHero: { value: new THREE.Vector3() }, uBang: { value: new THREE.Vector3(0, 9, 0) } };
    const mat = env.own(new THREE.ShaderMaterial({ uniforms, vertexShader: FILM.vertex(cols), fragmentShader: FILM.fragment, transparent: true, premultipliedAlpha: true, depthWrite: false }));
    const mesh = new THREE.Mesh(geo, mat); mesh.name = "disco lights"; mesh.frustumCulled = false; mesh.renderOrder = 1; env.scene.add(mesh);
    return uniforms;
  }

  // ---------- lustrzana kula: pierścienie płaskich lusterek ----------
  function mirrorBall(env, F) {
    const pos = [], nor = [], at = [], index = [], ROWS = 26, { r } = BALL;
    for (let j = 0; j < ROWS; j++) {
      const a0 = (j / ROWS - 0.5) * Math.PI, a1 = ((j + 1) / ROWS - 0.5) * Math.PI, n = Math.max(6, Math.round(Math.cos((a0 + a1) / 2) * ROWS * 2));
      for (let i = 0; i < n; i++) {
        const gap = 0.06, k = pos.length / 3, b0 = (i + gap) / n * TAU, b1 = (i + 1 - gap) / n * TAU, c0 = a0 + (a1 - a0) * gap, c1 = a1 - (a1 - a0) * gap;
        for (const [a, b] of [[c0, b0], [c0, b1], [c1, b1], [c1, b0]]) pos.push(Math.cos(a) * Math.sin(b) * r, Math.sin(a) * r, Math.cos(a) * Math.cos(b) * r);
        const m = (a0 + a1) / 2, o = (b0 + b1) / 2; for (let q = 0; q < 4; q++) { nor.push(Math.cos(m) * Math.sin(o), Math.sin(m), Math.cos(m) * Math.cos(o)); at.push(hash(i, j, 3), j / ROWS); }
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    }
    const geo = env.own(new THREE.BufferGeometry()); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("at", new THREE.Float32BufferAttribute(at, 2)); geo.setIndex(index);
    const mat = env.own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime },
      vertexShader: `
attribute vec2 at;
varying vec3 vN, vSee;
varying vec2 vAt;
void main() { vN = normalize( mat3( modelMatrix ) * normal ); vec4 p = modelMatrix * vec4( position, 1.0 ); vSee = p.xyz - cameraPosition; vAt = at; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: `
varying vec3 vN, vSee;
varying vec2 vAt;
uniform float uTime;
${PARTY}
void main() {
  vec3 r = reflect( normalize( vSee ), vN );                       // co widać w lusterku: ciemna sala, barwne lampy, u góry po lewej ciepły reflektor
  float lamps = smoothstep( 0.55, 0.95, sin( r.x * 7.0 + vAt.x * 1.5 ) * sin( r.y * 6.0 + 1.0 ) );
  vec3 col = mix( vec3( 0.16, 0.12, 0.32 ), vec3( 0.36, 0.31, 0.58 ), 0.5 + 0.5 * vN.y ) + party( r.x * 0.8 + r.y * 0.5 + uTime * 0.03 ) * lamps * 0.5;
  col += vec3( 1.0, 0.86, 0.7 ) * ( 0.55 * smoothstep( 0.6, 1.0, dot( vN, normalize( vec3( -0.55, 0.6, 0.6 ) ) ) ) + 0.35 * step( 0.9, vAt.x ) * smoothstep( 0.2, 0.8, dot( vN, vec3( -0.4, 0.5, 0.75 ) ) ) );
  gl_FragColor = vec4( col, 1.0 );
}` }));
    const mesh = new THREE.Mesh(geo, mat); mesh.name = "disco ball"; mesh.position.set(BALL.x, F + BALL.y, BALL.z); env.scene.add(mesh);
    const core = new THREE.Mesh(env.own(new THREE.SphereGeometry(r * 0.985, 24, 16)), env.own(new THREE.MeshBasicMaterial({ color: "#1c1433" }))); core.name = "disco ball core"; mesh.add(core);
    return mesh;
  }

  // ---------- konfetti i iskry ----------
  // Co RAIN.beats uderzeń, a pierwszy raz na powitanie, spod kratownicy przez kilka sekund sypie się konfetti. Z rozbitego reflektora co parę sekund pryska garść iskier
  const RAIN = { beats: 64, n: 170, wide: 50, top: 9.4, low: -2.2, pour: 7 }, SPARKS = { beats: 9, n: 9, life: 0.7 };
  function sprinkle(env, F) {
    const rnd = VX.rng(5), { world } = env, at = [], tint = [], mote = [], corner = [], index = [];
    const quad = (p, ink, m) => { const n = at.length / 3, c = VX.rgb(HEX[ink]).map((v) => v / 255); for (const q of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(...p); tint.push(...c); mote.push(...m); corner.push(...q); } index.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    for (let i = 0; i < RAIN.n; i++) quad([rnd() * RAIN.wide, F + RAIN.top, -3 - rnd() * 6], ["yellow", "turquoise", "pink", "blue", "cream"][i % 5], [0.045 + rnd() * 0.035, rnd(), 1.7 + rnd() * 0.9, 0]);
    for (let r = 0; r < world.rows; r++) for (let c = 0; c < world.cols; c++) if (world.cell(c, r).type === "spike") for (let i = 0; i < SPARKS.n; i++) quad([c + 0.5, world.rows - r - 0.85, 0.15], i % 3 ? "bulb" : "cream", [0.022 + rnd() * 0.014, rnd(), c, 1]);
    const geo = env.own(new THREE.BufferGeometry()); for (const [name, list, n] of [["position", at, 3], ["tint", tint, 3], ["mote", mote, 4], ["corner", corner, 2]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); geo.setIndex(index);
    const uniforms = { uTime: VX.tex.uniforms.uTime, uStart: { value: VX.clock.t }, uLook: { value: 0 } }, mesh = new THREE.Mesh(geo, env.own(new THREE.ShaderMaterial({ uniforms, transparent: true, premultipliedAlpha: true, depthWrite: false, vertexShader: `
attribute vec3 tint;
attribute vec4 mote;                                               // połowa boku, faza, prędkość, 0 = konfetti, 1 = iskra
attribute vec2 corner;
uniform float uTime, uStart, uLook;
varying vec4 vColor;
${PARTY}
void main() {
  vec3 p = position; vec2 q = corner * mote.x; float lit;
  if ( mote.w < 0.5 ) {
    float t = mod( uTime - uStart, ${f(RAIN.beats / BEAT)} ) - mote.y * ${f(RAIN.pour)}, fall = t * mote.z, a = mote.y * 40.0 + t, left = uLook - ${f(RAIN.wide / 2)};
    p += vec3( 0.35 * sin( a ), -fall, 0.2 * sin( a * 0.7 ) ); p.x = mod( p.x - left, ${f(RAIN.wide)} ) + left;
    lit = 0.9 * smoothstep( 0.0, 0.4, t ) * ( 1.0 - smoothstep( ${f(RAIN.top - RAIN.low - 1.5)}, ${f(RAIN.top - RAIN.low)}, fall ) );
    q.y *= 0.3 + 0.7 * abs( sin( t * 3.0 + a ) ); q = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * q;
  } else {
    float b = uTime / ${f(SPARKS.beats / BEAT)}, turn = floor( b ), age = ( b - turn ) * ${f(SPARKS.beats / BEAT)} - mote.y * 0.25;
    p += vec3( ( chance( vec2( turn, mote.y ) ) - 0.5 ) * 2.4 * age, ( 1.5 + chance( vec2( mote.y, turn ) ) ) * age - 4.0 * age * age, 0.3 * age );
    lit = step( 0.0, age ) * ( 1.0 - smoothstep( ${f(SPARKS.life / 2)}, ${f(SPARKS.life)}, age ) );
  }
  vColor = vec4( tint * lit, lit * ( 1.0 - 0.7 * mote.w ) ); vec4 at = viewMatrix * vec4( p, 1.0 ); at.xy += q * step( 0.01, lit ); gl_Position = projectionMatrix * at;
}`, fragmentShader: `
varying vec4 vColor;
void main() { if ( vColor.a < 0.01 ) discard; gl_FragColor = vColor; }` })));
    mesh.name = "disco confetti"; mesh.frustumCulled = false; mesh.renderOrder = 4; env.scene.add(mesh);
    return uniforms;
  }

  VX.add(LAND, (env) => {
    const { world, own } = env, F = world.floor, platforms = platformsOf(world), lamps = [], glows = [];
    const { solid } = VX.scenery({ x: [HALL.from - 1, HALL.to + 1], y: [0, 30], z: [HALL.back - 2, HALL.near] }).build(env, { floor: () => -1e3, quads: [24000, 10], draw: (k) => { hall(k, F, lamps, glows); rig(k, F, platforms, world.foes.filter((f) => f.kind === "laser").map((f) => world.x(f.x) + 0.5)); } });
    const dots = own(mirrorDots()), mat = own(VX.tex.material({ key: "disco hall", extra: (s) => hallLight(s, F, { dim: 0.4, wash: 0.25, drift: 0.3, front: 0.85, dots }) })), scenery = new THREE.Mesh(own(backwards(oneLamp(lit(solid.geometry(), lamps)))), mat); scenery.name = "disco hall"; scenery.renderOrder = 1; env.scene.add(scenery);
    const ball = mirrorBall(env, F), film = lights(env, F, world.cols, platforms), trail = film.uTrail.value;

    // ---------- goście ----------
    // Widzowie przed sceną: [x, z, kto, co robi]; na samym dole kadru, ciemni
    const SEAT = 0.25;                                             // tak wysoko są stopy kogoś, kto siedzi na beli
    const QUEUE = [["pig", -0.5], ["hare", 1.3], ["dog", 3.2], ["duck", 5]], BACKS = [
      [1.5, 8.3, "hare", "sway"], [3, 7.7, "cat", "still"], [9, 8, "sheep", "film"], [10.5, 7.4, "duck", "still"], [12, 8.3, "pig", "cheer"], [18.6, 7.8, "horse", "still"], [20.2, 8.3, "dog", "cheer"], [26.2, 7.6, "pig", "sway"], [27.7, 8.2, "hare", "sway"],
      [34.4, 8.2, "cat", "film"], [36, 7.5, "sheep", "still"], [37.5, 8.2, "duck", "cheer"], [44.6, 7.8, "dog", "still"], [46.2, 8.3, "horse", "sway"], [MIXER.x, MIXER.z + 1.3, "dog", "still"],
      // na belach przy bliskich stolikach: widać ich tylko w wysokim oknie; tam, gdzie przywiązane są balony, nikt nie siedzi
      ...[[0, 1, "pig", "still"], [1, -1, "sheep", "sway"], [1, 1, "cat", "still"], [2, -1, "dog", "sway"], [3, -1, "sheep", "still"], [3, 1, "pig", "sway"]].map(([table, side, kind, act]) => [TABLES.near[table][0] + side * 1.9, TABLES.near[table][1] + side * 0.12, kind, act, SEAT]),
    ], JEANS = ["blue", null, "velvet", null, "grey"];
    const AT_BAR = [["pig", 33.4], ["duck", 35.6], ["horse", 42.6]], OWLS = [4.1, 6.1, 38.5];
    const TOWARDS = -Math.PI / 2, AWAY = Math.PI / 2, everybody = [
      ...CROWD.map(({ x, z, turn, size, look }) => ({ cast: guest(look), at: [x, F + HALL.dance, z], yaw: TOWARDS + turn, size })),
      { cast: GOAT, at: [DESK.x, F + DESK.dj, DESK.z - 2.6], yaw: TOWARDS, size: 1.6 }, { cast: BARMAID, at: [38.2, F + HALL.high, BAR.z - 1.6], yaw: TOWARDS, size: 1.3 },
      ...QUEUE.map(([kind, x]) => ({ cast: guest({ kind, legs: true }), at: [x, F + HALL.high, -24], yaw: Math.PI + 0.35, size: 0.95 })),
      ...AT_BAR.map(([kind, x]) => ({ cast: guest({ kind }), at: [x, F - 0.8, BAR.z + 1.3], yaw: AWAY, size: 0.95 })),
      ...OWLS.map((x, i) => ({ cast: OWL, at: [x, F + PERCH.y, PERCH.z], yaw: TOWARDS, size: i === 1 ? 1.1 : 1.5 })),
      ...BACKS.map(([x, z, kind, act, seat = 0], i) => ({ cast: guest({ kind, legs: !seat, wear: HATS[i * 2 % 7], phone: act === "film", stick: act === "cheer" && i % 2 ? "yellow" : null, straps: JEANS[i % 5] }), at: [x, seat, z], yaw: AWAY + (hash(i, 41) - 0.5) * 0.5, size: 0.8 })),
    ];
    const folk = VX.rig.material(env, { key: "disco folk", extra: (s) => hallLight(s, F, { dim: 0.2, wash: 0.5, near: 0.5, front: 0.045, rim: 0.5, air: 0.45 }) }), { dolls, watch } = gather(env, everybody, { name: "disco folk", mat: folk });
    let taken = 0; const next = (n) => dolls.slice(taken, taken += n);
    const crowd = next(CROWD.length), [goat, cow] = next(2), queue = next(QUEUE.length), drinkers = next(AT_BAR.length), owls = next(OWLS.length), backs = next(BACKS.length);
    // wachlarz zza pulpitu i dwa snopy z masztu; wszystkie świecą w górę, za kulą
    const fan = [[-1.05, "violet"], [-0.55, "turquoise"], [0.55, "yellow"], [1.05, "blue"]].map(([a, ink], i) => ({ at: [DESK.x + a * 2, F + SUN.y, -24.2], angle: Math.PI - a, long: 13, from: 0.2, to: 1.5, color: HEX[ink], power: 0.5, swing: 0.16, speed: 0.05, phase: i * 0.25 }));
    VX.beams(env, [...fan, ...[[-1, "turquoise"], [1, "violet"]].map(([s, ink]) => ({ at: [MAST.x + s * 0.7, F + MAST.top + 0.8, MAST.z], angle: Math.PI - s * 0.45, long: 9, from: 0.24, to: 1.2, color: HEX[ink], power: 0.42, swing: 0.3, speed: 0.06, phase: s * 0.25 }))]);
    VX.halos(env, [...glows, ...[[-3.1, 1.3, 1.1], [-0.4, 2.7, 1.4], [1.5, 0.4, 0.9]].map(([x, y, r], i) => ({ at: [BALL.x + x * 0.8, F + BALL.y + y * 0.8, BALL.z + 3.2], r, color: "#fff2dc", power: 0.5, beat: 1, speed: 0.11 + i * 0.03, phase: i * 0.33, cover: 0 }))]);      // lampy sali i błyski na kuli
    const drops = sprinkle(env, F);

    // życie na przedniej ścianie i membrany w wieżach na końcach sceny
    const living = WALL.flatMap(([from, , what]) => (LIVING[what] || []).map((one, no) => ({ ...one, no, at: [from + one.x * PX, F - one.y * PX, 0.5 + one.out * PX] })));
    for (const s of [-1, 1]) CONES.forEach((list, i) => { for (const [dx, r] of list) living.push({ cast: cone(r), move: pump, no: i, at: [(s < 0 ? 0 : world.cols + GATE_ROOM) + s * (SHIFTS[i] + 1.45 + dx), F + i * 1.66 + 0.8, 0.38] }); });
    P.troupe(env, living.map(({ cast }) => cast), { name: "disco gadgets", shadow: false }).dolls.forEach((doll, i) => { living[i].doll = doll; doll.root.position.set(...living[i].at); });

    const LIMBS = ["body", "head", "armR", "armL"], calm = (doll) => { for (const id of LIMBS) doll[id].rotation.set(0, 0, 0); };
    // Każda grupa ma swoją małą funkcję: w jednej wielkiej przeglądarka nie wkleja już wave() i zostają po niej śmieci. Śpiących wszystkie pomijają
    const crowdDances = (beat) => {
      for (let i = 0; i < crowd.length; i++) {
        const doll = crowd[i], b = (beat + CROWD[i].phase) * Math.PI; if (!doll.root.visible) continue;
        WAVES[ON] = Math.sin(b); WAVES[ON_LATE] = Math.cos(b); WAVES[SLOW] = Math.sin(b / 2); WAVES[SLOW_LATE] = Math.cos(b / 2); WAVES[SIDE] = Math.sin(b + Math.PI / 4);
        doll.root.position.y = F + HALL.dance; calm(doll); DANCE[CROWD[i].dance](doll);
      }
    };
    // DJ podskakuje i wybija rytm ręką w górze; co 16 uderzeń drapie płytę, a drugą ręką przyciska słuchawkę. Krowa potrząsa koktajlem
    const djPlays = (beat) => {
      if (!goat.root.visible) return; calm(goat); const hit = Math.abs(wave(beat)), scratch = pulse(beat % 16, 9, 15);
      goat.root.position.y = F + DESK.dj + 0.12 * hit * (1 - scratch); goat.body.rotation.x = wave(beat / 2) * 0.09; goat.head.rotation.z = -0.1 - 0.2 * hit; goat.head.rotation.x = 0.08 * wave(beat / 2) + 0.24 * scratch;
      goat.armR.rotation.x = -2.45 - 0.5 * scratch + 0.36 * wave(beat) * (1 - scratch); goat.armL.rotation.z = 1.15 + 0.1 * wave(beat, 0.3) + 0.2 * scratch * wave(beat * 2); goat.armL.rotation.x = 0.35 + 0.2 * wave(beat / 4);
    };
    const cowShakes = (beat) => {
      if (!cow.root.visible) return; calm(cow); cow.armR.rotation.z = 1.75 + wave(beat, 0.2) * 0.22; cow.armR.rotation.x = 0.4; cow.armL.rotation.z = 0.9; cow.head.rotation.x = wave(beat / 4) * 0.12; cow.body.rotation.x = wave(beat / 2) * 0.04;
    };
    const queueWaits = (beat) => {                                 // z nogi na nogę: komu bardziej się chce, ten drepcze szybciej
      for (let i = 0; i < queue.length; i++) {
        const doll = queue[i], s = wave(beat * (i === 0 ? 1 : 0.5), i * 0.37); if (!doll.root.visible) continue; calm(doll);
        doll.root.position.y = F + HALL.high + 0.05 * Math.abs(s); doll.body.rotation.x = s * 0.07; doll.legR.rotation.z = Math.max(0, s) * 0.5; doll.legL.rotation.z = Math.max(0, -s) * 0.5; doll.armR.rotation.x = 0.35; doll.armL.rotation.x = -0.35;
      }
      queue[0].head.rotation.y = 0.5 * pulse(beat % 16, 4, 12);
      for (let i = 0; i < drinkers.length; i++) { const doll = drinkers[i], s = wave(beat / 2, i * 0.3); if (!doll.root.visible) continue; calm(doll); doll.body.rotation.x = s * 0.06; doll.head.rotation.x = s * 0.1; doll.armR.rotation.z = 1.2; doll.armL.rotation.z = 1; }
    };
    const owlsListen = (beat) => {                                 // sowy: przytup skrzydłem, co kilka taktów głowa w bok
      const flap = 0.1 + 0.12 * Math.abs(wave(beat));
      for (let i = 0; i < owls.length; i++) {
        const doll = owls[i], s = wave(beat / 2, i * 0.5), look = Math.sin((beat + i * 11) / 32 * TAU); if (!doll.root.visible) continue; calm(doll);
        doll.body.rotation.x = s * 0.05; doll.head.rotation.x = s * 0.1; doll.head.rotation.y = look > 0.4 ? Math.min(0.9, (look - 0.4) * 3) : look < -0.4 ? Math.max(-0.9, (look + 0.4) * 3) : 0; doll.armR.rotation.x = -flap; doll.armL.rotation.x = flap;
      }
    };
    const lag = Float64Array.from(BACKS, (_, i) => hash(i, 42)), viewersWatch = (beat) => {
      for (let i = 0; i < backs.length; i++) {
        const doll = backs[i], act = BACKS[i][3], b = beat / 2 + lag[i], s = wave(b); if (!doll.root.visible) continue; calm(doll); doll.body.rotation.x = s * 0.07; doll.head.rotation.x = wave(b, 0.2) * 0.1;
        doll.armR.rotation.x = act === "still" ? -0.2 : act === "sway" ? -2.6 + s * 0.3 : -2.5; doll.armL.rotation.x = act === "sway" ? 2.6 + s * 0.3 : act === "cheer" ? 2.4 - s * 0.2 : 0.2; if (act === "cheer") doll.root.position.y = 0.09 * Math.abs(wave(b * 2));
      }
    };
    return {
      // krąg światła po lądowaniu na scenie; miejsce ze zdarzenia, bo narysowana jaszczurka jest w tej chwili jeszcze w powietrzu
      on(type, data) { if (type === "land" && world.y(data.y) < F + 0.05) film.uBang.value.set(world.x(data.x), 0, 1); },
      update(dt) {
        const t = VX.clock.t, beat = t * BEAT, on = env.hero.y < F + 0.3 ? 1 : 0;
        ball.rotation.y = -t / 60 * TAU; drops.uLook.value = env.look.x;
        film.uHero.value.set(env.hero.x, VX.approach(film.uHero.value.y, on, 8, dt), 0);
        const here = Math.floor(env.hero.x); for (let i = 0; i < trail.length; i++) trail[i] = VX.approach(trail[i], on && i === here && !world.dead ? 1 : 0, i === here ? 9 : 0.9, dt);
        const bang = film.uBang.value; bang.y += dt; bang.z = VX.approach(bang.z, 0, 2.2, dt);
        WAVES[NOW] = beat; for (const one of living) if (Math.abs(one.at[0] - env.look.x) < env.frame.cols / 2 + 3) one.move(one.doll, one.no);
        watch(env); crowdDances(beat); djPlays(beat); cowShakes(beat); queueWaits(beat); owlsListen(beat); viewersWatch(beat);
      },
    };
  }, LAND);
})();
