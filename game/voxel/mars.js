// ==========================================================================
//  Kraina 6, Mars, Sylwester u Patyczaków: ostatnie minuty roku na czerwonej pustyni.
//  Patyczaki, pułapka na myszy i koniec Marsa są w mars-cast.js.
//
//  Co dziecko ma zapamiętać:
//    1. wieżę z zegarem w pasiastej czapeczce, na którym zaraz będzie dwunasta, i scenę z kapelą i życzeniami (x 2-19)
//    2. kopułę, w której za wielkim oknem tańczą patyczaki, i łazik w czapeczce, któremu brakuje koła (x 37-48); koło tkwi w ścianie pod ścieżką
//    3. jaskinię w ścianie, w której mały Marsjanin ogląda sylwestra w telewizji, i skamieniałego patyczaka (find)
//    4. małe białe słońce w niebieskiej poświacie, a nad górami dwa księżyce, ciche fajerwerki i papierowe lampiony
//
//  Układ obrazu (trzymaj się go, gdy coś dokładasz):
//  - Słońce stoi nisko po lewej: z tamtej strony wszystko ma ciepły brzeg, a cień jest śliwkowy. Najjaśniejsza ciągła linia to piasek na ścieżce.
//  - Przednia ściana to warstwy piaskowca, które falują przez całą krainę (BEDS); w nich co kilka kroków jedno znalezisko.
//  - Za platformami (x 19-35) jest dolina, w której oko odpoczywa: wydmy i blada baza na horyzoncie. Wszystko, co kolorowe, stoi po jej bokach.
//  - Lampki prowadzą do chrupki: wiszą pod platformami, a na najwyższej jest napis ze strzałką. Za samą pułapką nic nie stoi. Kto nie umie czytać, ma
//    drogowskazy z namalowaną chrupką: przed niską platformą (x 22) i na prawym końcu, skąd trzeba zawrócić (x 46). Okno kopuły ma balustradę i przygaszone
//    światło, bo z jasnego koła na końcu drogi robiło się wyjście, którego nie ma.
//  - W głąb: sierpy wydm, skalne grzyby i stara sonda w cieniu przed ścianą (z 1 .. 8), plac ze stołem, grillem i łazikiem (-3 .. -9),
//    próg skalny ze sceną, wieżą i kopułą (-11 .. -24), wydmy i baza (-24 .. -38), trzy coraz bledsze rzędy gór stołowych (-42 .. -80), niebo.
//  - Koniec Marsa (theEnd): lampy gasną jedna po drugiej. W kroku BURST razem ze skorupą pęka reszta (breakup): plac na płyty, a co stało na ścieżce, odlatuje.
//    Kiedy otwiera się czarna dziura, daleka pustynia rozsypuje się w piksele, bliska wlewa się do środka (mortal), a noc wstaje od dołu i krąży z gwiazdami (sky).
// ==========================================================================
"use strict";
(() => {
  const { clamp, lerp, smoothstep, hash, noise } = VX, N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, LAND = "mars";
  const { brush } = VX.tex, paint = VX.tex.painter(LAND), { variants, grain } = brush, FLAT = { dither: 0 }, MURAL = { dither: 0, lands: LAND };

  // ==========================================================================
  //  Obrazki skały i piasku
  // ==========================================================================
  const C = brush.ramps({
    sand:  ["#a9603f", "#c4774a", "#db9058", "#eba96c", "#f6c188", "#fdd9a9", "#ffeccb"],   // ścieżka: najjaśniejsza linia obrazu
    dune:  ["#84464b", "#9c5652", "#b2695b", "#c57e69", "#d6957b", "#e6ad8f"],               // piasek dalej od ścieżki
    amber: ["#7f3a28", "#9a4a2d", "#b45d36", "#cb7443", "#de8c55", "#eda66d"],               // cztery skały ściany i cień między nimi
    brick: ["#5a211f", "#742c24", "#8f3a2b", "#a94b34", "#be5f41", "#cf7752"],
    cream: ["#a5694a", "#c1845a", "#d99f6f", "#ebba89", "#f8d4a8"],
    wine:  ["#34141f", "#481b24", "#5d252a", "#743130", "#8a4038"],
    shade: ["#1a0a16", "#280f1c", "#371622", "#481f29"],
    iron:  ["#1f1a26", "#322b38", "#494050", "#65596a", "#877989"],
  });

  const GREY = ["#7a7a7a", "#949494", "#adadad", "#c6c6c6", "#dedede", "#f4f4f4"].map(VX.rgb), GREYS = ["#4d4658", "#746a7c", "#a097a4", "#cdc4c8", "#f2ebe8"].map(VX.rgb);
  const SCRAPS = ["#ff8fb8", "#8df0c8", "#ffd76a", "#fff3dc", "#b48cf0"];                          // papier: konfetti, serpentyny, chorągiewki

  // ---------- warstwy piaskowca ----------
  // Jedna ściana na całą krainę: granice warstw zależą tylko od miejsca (X w prawo, Y w dół od ścieżki, w pikselach) i powtarzają się co WIDE
  // klocków. Znaleziska malują najpierw ten sam kawałek skały, więc pasują do sąsiadów z każdej strony.
  const WIDE = 14, RING = WIDE * N, STAIR = 2;
  const bend = (X, times, phase) => Math.sin((X / RING * times + phase) * TAU);                     // fala, która mieści się w RING całą liczbę razy
  const fold = (X) => 8 * bend(X, 1, 0.1) + 5 * bend(X, 2, 0.55) + 2.5 * bend(X, 3, 0.8);
  // y = gdzie się zaczyna, w = ile w niej z fałdy, v = jasność, out = o ile wystaje, grit = słoje: 0 poziome, inaczej skośne (ile pikseli w dół na 8 w bok),
  // crack = co ile mniej więcej pęka
  const BEDS = [
    { y: -9, w: 0, ramp: "brick", v: 0.5, out: 2 }, { y: 13, w: 0.25, ramp: "amber", v: 0.5, out: 4, crack: 62 }, { y: 32, w: 0.5, ramp: "wine", v: 0.5, out: 0 },
    { y: 38, w: 0.65, ramp: "brick", v: 0.56, out: 3, grit: 3, crack: 84 }, { y: 59, w: 0.9, ramp: "cream", v: 0.52, out: 5, crack: 44 }, { y: 65, w: 0.95, ramp: "wine", v: 0.36, out: 0 },
    { y: 71, w: 1, ramp: "amber", v: 0.4, out: 4, grit: -3, crack: 104 }, { y: 96, w: 1, ramp: "brick", v: 0.4, out: 2, crack: 50 }, { y: 105, w: 1, ramp: "cream", v: 0.24, out: 4, crack: 70 },
    { y: 110, w: 0.95, ramp: "wine", v: 0.62, out: 2, stones: true }, { y: 129, w: 0.8, ramp: "wine", v: 0.42, out: 4, crack: 56 }, { y: 146, w: 0.5, ramp: "shade", v: 0.62, out: 2 }, { y: 400 },
  ];
  const line = (i, X) => { const { y, w = 0 } = BEDS[i]; return i ? Math.round((y + fold(X) * w + 1.8 * bend(X, 5, i * 0.37) + 1.1 * bend(X, 9, i * 0.61)) / STAIR) * STAIR + 1 : y; };
  // pęknięcia warstwy nr i: rosnące X w jednym powtórzeniu wzoru
  const joints = BEDS.map(({ crack }, i) => {
    const out = []; if (crack) for (let x = hash(i, 1) * crack * 0.7, k = 0; x < RING - crack * 0.35; k++) { out.push(Math.round(x)); x += crack * (0.55 + hash(i, k, 2) * 0.9); }
    return out;
  });
  // kamyki w warstwie żwiru: [X, Y od jej góry, promień w bok, w pionie, który kolor]
  const GRAVEL = Array.from({ length: 34 },
    (_, i) => [Math.round(i / 34 * RING + hash(i, 5) * 9), 4 + Math.round(hash(i, 6) * 11), 1.6 + hash(i, 7) ** 2 * 4.2, 1.3 + hash(i, 7) ** 2 * 2.4, i % 5]);
  const mod = (v, n) => ((v % n) + n) % n;

  // Kawałek ściany od pikseli (X0, Y0). hole(x) = [od, do]: wiersze obrazu, które mają zostać płaskie i puste (jama), albo null
  function strata(t, X0, Y0, { hole = null, beds = BEDS, edge = line, lift = 0 } = {}) {
    const { W, H } = t;
    for (let x = 0; x < W; x++) {
      const X = X0 + x, Q = mod(X, RING), gap = hole && hole(x);
      for (let i = 0; i < beds.length - 1; i++) {
        const { ramp, v, out, grit = 0 } = beds[i], top = edge(i, Q) - Y0, low = edge(i + 1, Q) - Y0; if (low <= 0 || top >= H || low <= top) continue;
        const cuts = joints[i] || [], many = cuts.length; let k = many - 1; while (k >= 0 && cuts[k] > Q) k--;
        const part = many ? mod(k, many) : 0, near = many ? Math.min(mod(Q - cuts[part], RING), mod(cuts[(part + 1) % many] - Q, RING)) : 9;      // piksele do najbliższego pęknięcia
        const own = many ? (hash(part, i, 8) - 0.5) * 0.13 : 0, step = many && out > 2 ? Math.floor(hash(part, i, 9) * 2) : 0;
        for (let y = Math.max(0, top); y < Math.min(H, low); y++) {
          const d = y - top, up = low - 1 - y, slant = grit ? Math.floor((d * 8 + grit * Q + 6 * bend(Q, 6, i * 0.2)) / 24) : Math.floor((d + 1.6 * bend(Q, 4, i * 0.3)) / 3);
          const lam = hash(grit ? mod(slant, Math.abs(grit) * RING / 24) : slant, i, 10), fine = hash(Q >> 3, slant, i, 11);
          let q = v + lift + own + (lam - 0.5) * 0.2 - (lam > 0.72 && fine > 0.4 ? 0.1 : 0) + (grain(t, x, y, 5, 9, 3) - 0.5) * 0.1 + 0.05 - d / (d + up + 1) * 0.12;
          if (d < 2) q += d ? 0.1 : 0.22; else if (!up) q -= 0.16;
          if (near === 0) q -= 0.34; else if (near === 1 && mod(Q - (cuts[part] || 0), RING) === 1) q += 0.12;
          t.put(x, y, C[ramp], q);
        }
        const depth = near === 0 ? Math.max(0, out - 3) : out - step; if (!depth) continue;
        const a = Math.max(0, top), e = Math.min(H, low) - 1;
        if (!gap || gap[0] > e || gap[1] < a) t.raise(x, a, x, e, depth); else { if (gap[0] > a) t.raise(x, a, x, gap[0] - 1, depth); if (gap[1] < e) t.raise(x, gap[1] + 1, x, e, depth); }
      }
    }
    beds.forEach(({ stones }, i) => {
      if (stones) for (const [px, py, rx, ry, ink] of GRAVEL) for (const turn of [-RING, 0, RING]) {
        const x = px + turn - mod(X0, RING), y = edge(i, px % RING) + py - Y0; if (x < -8 || x > W + 8 || y < -6 || y > H + 6) continue;
        const gap = hole && hole(clamp(Math.round(x), 0, W - 1)); if (gap && y > gap[0] - 6 && y < gap[1] + 6) continue;
        pebble(t, x, y, rx, ry, [C.brick, C.iron, C.amber, C.wine, C.cream][ink], [0.62, 0.55, 0.45, 0.8, 0.3][ink]);
      }
    });
  }
  // kamyk oświetlony z lewej góry; zależy tylko od miejsca, więc po obu stronach granicy obrazów jest taki sam
  function pebble(t, cx, cy, rx, ry, ramp, tone, out = rx > 3.4 ? 5 : rx > 2.4 ? 4 : 0) {
    const inside = (x, y) => x >= 0 && y >= 0 && x < t.W && y < t.H;
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.hypot(dx, dy); if (!inside(x, y)) continue;
      if (d < 1) t.put(x, y, ramp, tone - (dx * 0.5 + dy * 0.8) * 0.36); else if (dy > 0.2 && d < 1.45) t.add(x, y, -0.16);
    }
    if (out) for (let y = Math.ceil(cy - ry * 0.75); y < cy + ry * 0.75; y++) if (inside(cx, y)) t.raise(Math.max(0, Math.ceil(cx - rx * 0.7)), y,
      Math.min(t.W - 1, Math.floor(cx + rx * 0.7) - 1), y, out);
  }
  // Piasek przewieszony przez krawędź: ile pikseli zwisa w miejscu X. Ta sama linia dla piasku namalowanego na skale i dla jego wystającego brzegu
  const lip = (X) => { const Q = mod(X, RING); return Math.max(0, Math.round(2.2 + 1.5 * bend(Q, 5, 0.3) + 1.1 * bend(Q, 13, 0.1) + 0.7 * bend(Q, 29, 0.7))) * 2; };
  function drape(t, X0, long = 1) {
    for (let x = 0; x < t.W; x++) {
      const X = X0 + x, d = Math.round(lip(X) * long) + 4;
      for (let y = 0; y < d; y++) t.put(x, y, C.sand, 0.66 - y / d * 0.4 + (noise(X / 4, y / 5, 7) - 0.5) * 0.16);
      t.add(x, d, -0.2); t.add(x, d + 1, -0.12);
    }
  }
  const WALL = VX.tex.mural("marsWall", WIDE, 5, (t) => { strata(t, 0, 0); drape(t, 0); }, MURAL);

  // ---------- znaleziska w ścianie ----------
  // Każde to kawałek tej samej skały z jamą albo rysunkiem. Kolumna i rząd (od ścieżki w dół) mówią, gdzie leży; o 14 kolumn dalej skała jest taka sama,
  // więc mogłoby leżeć i tam.
  const FOUND = {};
  function find(name, c, r, w, h, hole, draw, more = []) {
    const rows = VX.tex.mural("mars" + name, w, h, (t) => { strata(t, c * N, r * N, { hole }); draw(t); }, MURAL);
    for (const c0 of [c, ...more]) rows.forEach((row, j) => row.forEach((id, i) => { FOUND[c0 + i + "," + (r + j)] = id; }));
  }
  // jama: elipsa o nierównym brzegu, a floor = wysokość płaskiej podłogi. Wynik: wiersze [od, do] w kolumnie x albo null
  const pit = (cx, cy, rx, ry, salt, floor = 1e3) => (x) => {
    const u = (x + 0.5 - cx) / rx; if (Math.abs(u) >= 1) return null;
    const h = ry * Math.sqrt(1 - u * u), top = cy - h + (noise(x / 7, 1, salt) - 0.5) * 6, low = Math.min(floor, cy + h + (noise(x / 7, 2, salt) - 0.5) * 5);
    const a = Math.round(top / STAIR) * STAIR + 1, b = Math.round(low / STAIR) * STAIR; return b - a > 3 ? [a, b] : null;
  };
  // wnętrze jamy: tone(x, y, ile pikseli od góry, ile od dołu); górny brzeg rzuca cień, dolny łapie światło
  function hollow(t, hole, ramp, tone) {
    for (let x = 0; x < t.W; x++) {
      const g = hole(x); if (!g) continue;
      for (let y = g[0]; y <= g[1]; y++) t.put(x, y, ramp, tone(x, y, y - g[0], g[1] - y));
      t.add(x, g[0] - 1, -0.12); t.add(x, g[1] + 1, 0.22); t.add(x, g[1] + 2, 0.1);
    }
  }
  // figura: fn(x, y) = [rampa, jasność, o ile wystaje] albo null
  function shape(t, x0, y0, x1, y1, fn) {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(t.H - 1, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(t.W - 1, x1); x++) {
      const q = fn(x, y); if (!q) continue; t.put(x, y, q[0], q[1]); if (q[2]) t.raise(x, y, x, y, q[2]);
    }
  }
  const ball = (t, cx, cy, r, ramp, tone, out) => shape(t, cx - r, cy - r, cx + r, cy + r, (x, y) => {
    const a = (x + 0.5 - cx) / r, b = (y + 0.5 - cy) / r, d = a * a + b * b; return d < 1 ? [ramp, tone - (a * 0.5 + b * 0.8) * 0.3, out] : null;
  });
  const D = brush.ramps({
    bone: ["#a87a58", "#d4ab7e", "#f3d9ac", "#fff3d4"], slab: ["#8d4f3c", "#a8634a", "#bf7a5a", "#d2926d"], ice: ["#2b416e", "#3b6293", "#598ebb", "#8dbedd", "#c7e4f3", "#f6fbfe"],
    slag: ["#17121f", "#2a2233", "#443848", "#655566", "#8c7a86"], ember: ["#a8301a", "#e8601e", "#ffa03a", "#ffe08a"], glass: ["#5d8f8a", "#8fc4b4", "#c4ecd8", "#f2fff6"],
    straw: ["#7a5228", "#a87838", "#d0a050", "#eec878"], fur: ["#4a3240", "#694758", "#8a6272", "#ad8490"], teal: ["#14323c", "#1f5058", "#36807c", "#6cc4ae", "#b8f4dc"],
  });

  // malowidła na skale: krowa, dwa tańczące patyczaki i rakieta; biegną wzdłuż grubej warstwy
  const COW = ["#.#...........", ".##.........#.", "#############.", "##.##########.", "...#########..", "...#.#..#.#...", "...#.#..#.#..."];
  const DANCER = [["#..##..#", "#..##..#", ".######.", "...##...", "...##...", "..#..#..", ".#....#.", "#.....#."],
    ["...##..#", "#..##..#", ".######.", "...##...", "...##...", "..#..#..", "..#...#.", ".#....#."]];
  const ROCKET = ["..#..", ".###.", ".#.#.", ".###.", "#####", "#...#", ".....", "..#..", ".....", ".#..."];
  find("Glyphs", 0, 2, 3, 1, null, (t) => {
    const PAINTED = ["#e8b98a", "#fbe0b4"];
    for (const [x0, rows] of [[5, COW], [40, DANCER[0]], [58, DANCER[1]], [80, ROCKET]]) {
      const y0 = Math.round((line(6, x0 + 8) + line(7, x0 + 8)) / 2) - 64 - rows.length;
      rows.forEach((row, j) => [...row].forEach((ch, i) => {
        if (ch === "#") for (let q = 0; q < 4; q++) if (hash(x0 + i, j, q, 31) > 0.04) t.put(x0 + i * 2 + (q & 1), Math.min(31, y0 + j * 2 + (q >> 1)), PAINTED, hash(i, j, q) > 0.4 ? 0.9 : 0.2);
      }));
    }
  }, [42]);

  // skamieniały patyczak w jasnej płycie: tańczy do dziś
  const FOSSIL = pit(32, 32, 28, 27, 33);
  find("Fossil", 5, 2, 2, 2, FOSSIL, (t) => {
    hollow(t, FOSSIL, D.slab, (x, y, top, low) => 0.6 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.3 - (top < 3 ? 0.4 : top < 5 ? 0.15 : 0) + (low < 2 ? 0.2 : 0));
    const JOINTS = { neck: [32, 23], hip: [31, 38], le: [21, 30], lh: [15, 20], re: [43, 28], rh: [50, 19], lk: [23, 45], lf: [26, 55], rk: [40, 45], rf: [47, 53] };
    const bone = (a, b, w = 1.5) => {
      const [x0, y0] = JOINTS[a], [x1, y1] = JOINTS[b], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
      const near = (x, y) => { const q = clamp(((x - x0) * dx + (y - y0) * dy) / l / l, 0, 1), end = Math.min(q, 1 - q) * l;
        return Math.hypot(x - x0 - dx * q, y - y0 - dy * q) - (end < 2.5 ? 0.9 : 0); };
      shape(t, Math.min(x0, x1) - 5, Math.min(y0, y1) - 5, Math.max(x0, x1) + 5, Math.max(y0, y1) + 5, (x, y) => near(x, y - 1) < w + 0.6 && near(x, y) >= w ? [D.slab, 0.05] : null);
      shape(t, Math.min(x0, x1) - 5, Math.min(y0, y1) - 5, Math.max(x0, x1) + 5, Math.max(y0, y1) + 5, (x, y) => near(x, y) < w ? [D.bone, near(x, y + 1) < near(x, y) ? 0.9 : 0.62, 2] : null);
    };
    for (const [a, b, w] of [["neck", "hip", 1.7], ["neck", "le"], ["le", "lh"], ["neck", "re"], ["re", "rh"], ["hip", "lk"], ["lk", "lf"], ["hip", "rk"], ["rk", "rf"]]) bone(a, b, w);
    ball(t, 32.5, 17, 7, D.bone, 0.74, 3); for (const x of [29, 34]) shape(t, x, 15, x + 1, 16, () => [D.slab, 0]);
    for (const [x, y] of [[28, 19], [29, 20], [30, 21], [31, 21], [32, 21], [33, 21], [34, 21], [35, 20], [36, 19]]) t.put(x, y, D.slab, 0);
    // odcisk czapeczki
    shape(t, 23, 0, 41, 9, (x, y) => { const w = 0.7 + y * 0.72, d = Math.abs(x + 0.5 - 32.5); return d < w ? [D.bone, (x + y * 2) % 6 < 3 ? 0.95 : 0.15, 3] : d < w + 1.4 ? [D.slab, 0] : null; });
  }, [47]);

  // jaskinia: mały Marsjanin ogląda sylwestra w telewizji (jego głowa i ekran są ruchome, patrz marsLife)
  const CAVE = pit(48, 34, 44, 27, 41, 56), SCREEN = [61, 34, 74, 43];
  find("Cave", 10, 2, 3, 2, CAVE, (t) => {
    const [sx, sy] = [SCREEN[0] + 3, 39];
    hollow(t, CAVE, D.teal, (x, y, top, low) => clamp(0.86 - Math.hypot(x - sx, (y - sy) * 1.1) / 42, 0.02,
      0.62) + (grain(t, x, y, 4, 4, 1) - 0.5) * 0.12 - (top < 4 ? 0.25 : 0) + (low < 3 ? 0.14 : 0));
    // chorągiewki pod sufitem
    for (let i = 0; i < 8; i++) { const x0 = 18 + i * 8, y0 = Math.round(15 + 3 * Math.sin(i * 1.1));
      for (let y = 0; y < 5; y++) for (let x = y >> 1; x < 6 - (y >> 1); x++) t.put(x0 + x, y0 + y, [SCRAPS[i % 5]], 0); }
    // dywanik, poducha, miska chrupek, telewizor na skrzynce
    shape(t, 20, 53, 58, 54, (x, y) => [["#b8466a", "#e58aa0"], (x >> 1) & 1 ? 0.9 : 0.1]);
    shape(t, 26, 43, 45, 53, (x, y) => { const d = Math.hypot((x - 35) / 10, (y - 49) / 6);
      return d < 1 ? [["#5c2f78", "#7b48a0", "#a072c8"], 0.75 - (y - 43) / 14 - (x < 30 ? 0.2 : 0), 2] : null; });
    shape(t, 49, 48, 57, 53, (x, y) => Math.abs(x - 53) < 4.6 - (y - 48) * 0.4 ? [["#8a4a30", "#c8744a"], y < 50 ? 0.9 : 0.2, 2] : null);
    shape(t, 50, 45, 56, 47, (x, y) => (x + y) % 3 ? [["#d89a30", "#ffd76a"], (x ^ y) & 1 ? 0.9 : 0.2, 2] : null);
    shape(t, 60, 46, 80, 53, (x, y) => [["#4a2a22", "#6d4030", "#8f5a40"], y === 46 ? 0.9 : x === 60 || x === 80 || y === 53 ? 0.1 : 0.45, 2]);
    shape(t, 58, 31, 82, 45, (x, y) => [["#3a2440", "#5a3a60", "#80587f"], y === 31 || x === 58 ? 0.9 : y > 43 || x > 80 ? 0.05 : 0.45, 3]);
    shape(t, SCREEN[0], SCREEN[1], SCREEN[2], SCREEN[3], () => [["#bff6e4"], 0]); for (const y of [35, 39]) shape(t, 77, y, 79, y + 1, () => [["#ffd76a"], 0]);
    for (let i = 0; i < 6; i++) { t.put(70 - i, 30 - i, D.bone, 0.6); t.put(71 + i, 30 - i, D.bone, 0.6); }
    t.shine(SCREEN[0], SCREEN[1], SCREEN[2], SCREEN[3], 0.9);
  });

  // koło, którego brakuje łazikowi: do jednej trzeciej zasypane
  const DITCH = pit(32, 32, 29, 28, 51, 50);
  find("Wheel", 17, 2, 2, 2, DITCH, (t) => {
    hollow(t, DITCH, C.shade, (x, y, top) => 0.5 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.3 - (top < 4 ? 0.3 : 0));
    const cx = 31.5, cy = 33, R = 22;
    shape(t, 6, 8, 58, 50, (x, y) => {
      const a = x + 0.5 - cx, b = y + 0.5 - cy, d = Math.hypot(a, b), turn = Math.atan2(b, a) / TAU + 0.5, lit = -(a * 0.5 + b * 0.8) / R; if (d > R + 2) return null;
      const cog = mod(turn * 20, 1) < 0.55; if (d > R) return cog ? [D.slag, 0.55 + lit * 0.3, 3] : null;
      if (d > R - 5) return [D.slag, 0.42 + lit * 0.3 + (cog ? 0.1 : -0.12), 3];
      if (d > R - 8) return [GREYS, 0.66 + lit * 0.4, 4];
      if (d < 6) return [GREYS, d < 2.4 ? 0.1 : 0.74 + lit * 0.5, 4];
      const spoke = Math.abs(mod(turn * 6, 1) - 0.5) * d; return spoke < 1.5 ? [GREYS, 0.55 + lit * 0.3, 3] : null;
    });
    // wiatr nawiał piasku od prawej: zaspa wspina się na koło, u dołu wysypuje się na skałę, a po obu stronach schodzi do zera
    shape(t, 0, 34, 63, 54, (x, y) => {
      const here = smoothstep(2, 16, x) * (1 - smoothstep(47, 63, x)), low = 51 + here * 3 * noise(x / 6, 3, 53);
      const d = y - (52 - here * (3 + 11 * smoothstep(14, 46, x) + 2 * noise(x / 5, 0, 52))); if (d < 0 || y > low) return null;
      return [C.dune, d < 1.5 ? 0.88 : 0.62 - d * 0.03 + (mod(d * 0.8 + x * 0.22, 4) < 1 ? 0.1 : 0) - (low - y < 1.5 ? 0.2 : 0), 4];
    });
  });

  // soczewka lodu, a w niej rybka z czułkami, która płynęła tędy, gdy na Marsie było morze
  const LENS = pit(48, 34, 45, 19, 61);

  find("Ice", 22, 2, 3, 2, LENS, (t) => {
    const edges = [[14, 20, 40, 44], [40, 14, 30, 52], [58, 13, 74, 50], [74, 50, 88, 30], [40, 44, 58, 13], [20, 40, 40, 44]];
    const crack = (x, y) => Math.min(...edges.map(([a, b, c, d]) => { const l = Math.hypot(c - a, d - b), q = clamp(((x - a) * (c - a) + (y - b) * (d - b)) / l / l, 0, 1);
      return Math.hypot(x - a - (c - a) * q, y - b - (d - b) * q); }));
    hollow(t, LENS, D.ice, (x, y, top, low) => {
      const plate = hash(Math.floor((x + y * 0.6) / 15), Math.floor((x - y * 0.8 + 90) / 21), 62) * 0.24, c = crack(x + (noise(x / 5, y / 5, 63) - 0.5) * 3, y);
      return 0.27 + plate + (1 - x / 96) * 0.14 - (y / 64) * 0.12 + (c < 0.7 ? 0.24 : c < 1.6 ? 0.07 : 0) + (top < 2 ? 0.34 : top < 4 ? 0.1 : 0) - (low < 2 ? 0.16 : 0);
    });
    // rybka patrzy w lewo; pęknięcia lodu biegną przed nią
    const DEEP = ["#1a2a4c", "#223a63", "#2f4f7e"]; t.line(39, 32, 33, 25, DEEP, 0.1); t.line(43, 30, 39, 23, DEEP, 0.1);
    shape(t, 34, 24, 68, 46, (x, y) => {
      const a = x + 0.5 - 48, b = y + 0.5 - 35, body = (a / 12) ** 2 + (b / 5.4) ** 2 < 1, tail = a > 9 && a < 18 && Math.abs(b) < (a - 7.5) * 0.7 && (a < 15 || Math.abs(b) > (a - 14) * 0.9),
        fin = Math.abs(a - 1 + b * 0.5) < 5 + b * 0.35 && b < 0 && b > -8.5; if (!body && !tail && !fin) return null;
      if (Math.abs(a + 7) < 1.1 && Math.abs(b + 1) < 1.1) return [["#e4f6fc"], 0]; if (crack(x, y) < 0.8) return [D.ice, 0.35];
      return [DEEP, (body ? 0.42 - b * 0.09 : 0.3) - (Math.abs(a + 3.2 - b * b * 0.08) < 0.6 && Math.abs(b) < 4 ? 0.4 : 0)];
    });
    for (let i = 0; i < 22; i++) { const x = 12 + Math.floor(hash(i, 64) * 74), g = LENS(x), y = g ? g[0] + 4 + Math.floor(hash(i, 65) * (g[1] - g[0] - 8)) : 0;
      if (g) { t.put(x, y, D.ice, 0.95); if (i % 3 === 0) t.put(x + 1, y, D.ice, 0.8); } }
    for (let x = 0; x < 96; x++) { const g = LENS(x); if (g) t.shine(x, g[0], x, g[1], 0.3); }
  });

  // meteoryt: wbił się skosem, skała dokoła popękała, a w szczelinach jeszcze się żarzy
  const DENT = pit(33, 36, 25, 24, 71);
  find("Meteor", 29, 1, 2, 2, DENT, (t) => {
    hollow(t, DENT, C.shade, (x, y, top) => 0.6 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.3 - (top < 4 ? 0.3 : 0));
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3;
      for (let r = 25; r < 30 + hash(i, 72) * 9; r++) t.add(Math.round(33 + Math.cos(a + (r - 25) * 0.02) * r), Math.round(36 + Math.sin(a) * r), -0.3); }
    const R = 19, rim = (a) => R * (0.9 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5)), dents = [[-7, -6, 5], [5, -8, 4], [8, 4, 5], [-4, 7, 5], [-12, 4, 3.4], [2, 0, 3]];
    shape(t, 10, 14, 56, 60, (x, y) => {
      const a = x + 0.5 - 33, b = y + 0.5 - 37, d = Math.hypot(a, b); if (d > rim(Math.atan2(b, a))) return null;
      let v = 0.55 - (a * 0.5 + b * 0.8) / R * 0.36 + (grain(t, x, y, 8, 8, 1) - 0.5) * 0.12;
      for (const [p, q, r] of dents) { const e = Math.hypot(a - p, b - q) / r; if (e < 1) v += e > 0.72 ? 0.12 * Math.sign(a - p + b - q) : -0.14; }
      return [D.slag, v, d < R * 0.62 ? 5 : d < R * 0.86 ? 4 : 3];
    });
    const vein = (points) => points.slice(1).forEach(([x1, y1], i) => { const [x0, y0] = points[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) {
      const x = Math.round(lerp(x0, x1, k / n)), y = Math.round(lerp(y0, y1, k / n)); t.put(x, y, D.ember, 0.8); t.put(x + 1, y, D.ember, 0.4); t.shine(x, y, x + 1, y, 0.85); } });
    vein([[20, 30], [26, 35], [27, 42], [33, 46], [34, 53]]); vein([[26, 35], [33, 32], [38, 35], [47, 33]]); vein([[38, 35], [41, 42], [46, 45]]);
  });

  // butelka po mleku z listem: ktoś ją tu zakopał na szczęście
  const POCKET = pit(32, 16, 29, 14, 81);
  find("Bottle", 34, 3, 2, 1, POCKET, (t) => {
    hollow(t, POCKET, C.shade, (x, y, top) => 0.5 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.3 - (top < 3 ? 0.3 : 0));
    shape(t, 10, 6, 54, 26, (x, y) => {
      const half = x < 40 ? 8 : x < 45 ? 8 - (x - 39) : 3.4, b = y + 0.5 - 16; if (Math.abs(b) > half || x > 51) return null; if (x > 48) return [["#c84a6a", "#ff8fb8"], b < 0 ? 0.9 : 0.1, 4];
      const paper = x > 15 && x < 36 && Math.abs(b + 0.5) < 4; if (paper) return [D.bone, x === 16 || x === 35 ? 0.2 : Math.abs(b) < 1 && x % 5 ? 0.3 : 0.8, 3];
      return [D.glass, b < -half + 2 ? 0.9 : b > half - 2 ? 0.05 : b < -half + 4 && x < 34 ? 0.8 : 0.34, 3];
    });
    shape(t, 23, 11, 26, 20, () => [["#c84a6a", "#ff8fb8"], 0.8, 4]);
  });

  // norka: ktoś nie doczekał północy (jego brzuch unosi się, patrz marsLife)
  const DEN = pit(32, 34, 29, 21, 91, 50);
  find("Den", 39, 2, 2, 2, DEN, (t) => {
    hollow(t, DEN, ["#2c1420", "#451f2a", "#643034", "#8a4a40", "#b87050"],
      (x, y, top, low) => clamp(0.95 - Math.hypot(x - 14, y - 32) / 52, 0.05, 0.9) + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.14 - (top < 4 ? 0.2 : 0));
    for (let i = 0; i < 46; i++) { const x = 12 + Math.floor(hash(i, 92) * 40), y = 45 + Math.floor(hash(i, 93) * 5), l = 4 + Math.floor(hash(i, 94) * 6);
      for (let k = 0; k < l; k++) if (x + k < 57) t.put(x + k, y - (k >> 2) * (i & 1), D.straw, 0.3 + hash(i, 95) * 0.6); }
    // lampka nocna: grzybek na skrzynce
    shape(t, 7, 39, 15, 49, (x, y) => { const g = DEN(x); return g && y <= g[1] ? [["#5a3020", "#7d4a30"], y === 39 ? 0.9 : 0.2, 1] : null; });
    shape(t, 8, 30, 15, 34, (x, y) => Math.abs(x - 11.5) < 2 + (y - 30) ? [D.ember, 0.95] : null); shape(t, 11, 35, 12, 38, () => [D.bone, 0.7]);
    t.shine(8, 30, 15, 34, 0.8);
  });

  // ---------- piasek ----------
  // Zmarszczki od wiatru: grzbiety w poprzek drogi patrzenia, lekko faliste. Wierzch widać w wielkim skrócie, więc są szerokie
  function ripples(t, ramp, v, k = 1, salt = 0) {
    t.fill(ramp, (x, y) => {
      const q = (y + 4 * Math.sin((x / N + salt * 0.3) * TAU) + 2 * Math.sin((x / N * 2 + salt * 0.7) * TAU)) / 10.667, f = q - Math.floor(q);      // trzy grzbiety na klocek
      return v + (f < 0.3 ? 0.13 : f < 0.62 ? 0 : -0.13) * k + (grain(t, x, y, 5, 4, 1) - 0.5) * 0.24 * k + (grain(t, x, y, 14, 9, 2) - 0.5) * 0.07;
    });
  }
  const scraps = (t, many) => {
    for (let i = 0; i < many; i++) {
      const x = Math.floor(t.rand() * 29), y = Math.floor(t.rand() * 26), w = t.rand() < 0.5 ? 2 : 3, h = 4 + Math.floor(t.rand() * 3), ink = [SCRAPS[Math.floor(t.rand() * 5)]];
      for (let j = 0; j < h; j++) for (let a = 0; a < w; a++) t.put(x + a + (j >> 2), y + j, ink, 0); t.add(x + w, y + h - 1, -0.2);
    }
  };
  variants("marsTop", 6).forEach((id, i) => paint(id, (t) => { ripples(t, C.sand, 0.72, 0.8, i % 3); if (i > 3) pebble(t, 9 + i * 3, 14, 3, 5, C.brick, 0.6, 0); }, FLAT));
  // serpentyna: skręcona wstążka, która wije się przez cały obrazek
  const ribbon = (t, y0, inks) => { for (let x = 1; x < N - 1; x++) { const y = Math.round(y0 + 5 * Math.sin(x / 9 * TAU / 1.2)), up = Math.cos(x / 9 * TAU / 1.2) > 0;
    for (let k = 0; k < 4; k++) t.put(x, y + k, inks, up ? 0.9 : 0.1); t.add(x, y + 4, -0.18); } };
  variants("marsBack", 6).forEach((id, i) => paint(id, (t) => { ripples(t, C.dune, 0.7, 0.55, i % 3); scraps(t, [0, 7, 3, 9, 0, 4][i]); if (i === 5) ribbon(t, 13, ["#d8608c", "#ff9cc0"]);
    if (i === 4) pebble(t, 14, 13, 5, 8, C.brick, 0.55, 0); },
    FLAT));
  variants("marsRim", 2).forEach((id) => paint(id, (t) => t.fill(C.sand, (x, y) => 0.8 - y / N * 0.34 + (grain(t, x, y, 3, 8, 2) - 0.5) * 0.08), FLAT));
  // wydmy w tle: ten sam piasek w trzech odmianach zmarszczek, bez papierków
  variants("marsSand", 3).forEach((id, i) => paint(id, (t) => ripples(t, C.dune, 0.62, 0.42, i), FLAT));
  paint("marsDune", (t) => t.fill(C.dune, (x, y) => 0.6 + (grain(t, x, y, 2, 5, 1) - 0.5) * 0.1), FLAT);
  // ślad koła łazika: szeroki pas w jodełkę
  paint("marsTrack", (t) => {
    ripples(t, C.dune, 0.62, 0.42, 0); for (let y = 9; y < 23; y++) for (let x = 0; x < N; x++) t.add(x, y, mod(x + Math.abs(y - 16) * 0.8, 8) < 4 ? -0.3 : -0.12);
    for (let x = 0; x < N; x++) { t.add(x, 8, 0.12); t.add(x, 23, 0.14); }
  }, FLAT);

  // ---------- platformy: ta sama skała, ale jaśniejsza; każda jest inna ----------
  // y jak w BEDS, tylko warstwy są cieńsze
  const slabBeds = (list) => [...list.map(([y, ramp, v, out, grit = 0]) => ({ y, ramp, v, out, grit })), { y: 60 }];
  const SLAB_BEDS = {
    A: slabBeds([[-4, "brick", 0.6, 2], [6, "amber", 0.66, 4, 3], [19, "wine", 0.6, 0], [22, "cream", 0.46, 3], [26, "brick", 0.52, 2]]),
    B: slabBeds([[-4, "amber", 0.5, 2], [6, "brick", 0.74, 3], [13, "cream", 0.56, 4], [17, "wine", 0.6, 1], [20, "amber", 0.56, 4, -3]]),
    C: slabBeds([[-4, "brick", 0.7, 2], [5, "cream", 0.62, 4], [10, "amber", 0.6, 3, 3], [22, "wine", 0.6, 0], [25, "brick", 0.66, 3]]),
  };
  const slab = (kind, t, X0, hole = null) => {
    const beds = SLAB_BEDS[kind], edge = (i, X) => { const { y } = beds[i]; return y < 0 || y > 40 ? y : Math.round((y + 1.6 * bend(X, 3, i * 0.3) + 1.2 * bend(X, 7, i * 0.55)) / STAIR) * STAIR;
      };
    strata(t, X0, 0, { beds, edge, hole }); drape(t, X0, 0.62);
  };
  const SLAB = {
    A: VX.tex.mural("marsSlabA", 4, 1, (t) => slab("A", t, 40), MURAL)[0], B: VX.tex.mural("marsSlabB", 4, 1, (t) => slab("B", t, 200), MURAL)[0],
    C: VX.tex.mural("marsSlabC", 11, 1, (t) => slab("C", t, 0), MURAL)[0],
  };
  // ściana progu skalnego: ławice leżą równo, więc obrazki pasują do siebie w każdej kolejności
  const LEDGES = slabBeds([[-4, "wine", 0.5, 0], [4, "amber", 0.6, 0, 3], [13, "wine", 0.5, 0], [16, "cream", 0.36, 0], [19, "brick", 0.56, 0], [27, "wine", 0.62, 0]]);
  variants("marsBluff", 2).forEach((id, i) => paint(id, (t) => { strata(t, 60 + i * 150, 0, { beds: LEDGES, edge: (k) => LEDGES[k].y }); drape(t, 60 + i * 150, 0.45); }, FLAT));
  paint("marsSlabEnd", (t) => slab("A", t, 330), FLAT);

  // ---------- obrazki rzeczy: szare, kolor daje barwnik (tint) ----------
  const WARM = ["#d98a3c", "#eda04a", "#ffb85c", "#ffcf7a", "#ffe3a0"];
  variants("marsLedge", 3).forEach((id) => paint(id, (t) => t.fill(GREY, (x, y) => {
    const row = Math.floor((y + 1.5 * Math.sin(x / N * TAU)) / 4);
    return 0.56 + (hash(mod(row, 8), 21) - 0.5) * 0.36 + (grain(t, x, y, 4, 8, 1) - 0.5) * 0.24 + (grain(t, x, y, 16, 5, 2) - 0.5) * 0.12;
  }), FLAT));
  // dalekie góry: cienkie poziome słoje bez wzoru, który by się powtarzał
  variants("marsFar", 2).forEach((id, i) => paint(id,
    (t) => t.fill(GREY, (x, y) => 0.6 + (hash(y >> 3, i, 23) - 0.5) * 0.18 + ((y & 7) === 0 ? 0.05 : 0) + (grain(t, x, y, 3, 16, 1) - 0.5) * 0.12), FLAT));
  paint("marsPaint", (t) => t.fill(GREY, (x, y) => 0.78 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.1 + (grain(t, x, y, 15, 15, 2) - 0.5) * 0.06), FLAT);
  paint("marsGlow", (t) => t.fill(["#ffffff"], 0), FLAT);
  // ciosy: cztery rzędy po 8 pikseli, co drugi przesunięty o pół kamienia
  variants("marsBrick", 2).forEach((id, i) => paint(id, (t) => t.fill(GREY, (x, y) => {
    const row = y >> 3, X = mod(x + (row & 1) * 8, N), a = X & 15, b = y & 7;
    return 0.66 + (hash(X >> 4, row, i, 1) - 0.5) * 0.3 + (grain(t, x, y, 6, 6, 1) - 0.5) * 0.14 + (b === 0 || a === 0 ? 0.16 : 0) - (b === 7 || a === 15 ? 0.36 : b === 6 || a === 14 ? 0.1 : 0);
  }), FLAT));
  paint("marsPlank", (t) => brush.timber(t, GREY, false), FLAT);
  // blacha: płyty 16 × 16 z nitami w rogach
  paint("marsPanel", (t) => t.fill(GREY, (x, y) => {
    const a = x & 15, b = y & 15, rivet = (a === 2 || a === 13) && (b === 2 || b === 13);
    return 0.74 + (hash(x >> 4, y >> 4, 4) - 0.5) * 0.12 + (grain(t, x, y, 3, 12, 1) - 0.5) * 0.08 + (rivet ? 0.2 : 0) + (a === 0 || b === 0 ? 0.14 : 0) - (a === 15 || b === 15 ? 0.4 : 0);
  }), FLAT);
  // obrus: fałdy i kolorowy brzeg w ząbki u dołu obrazka
  paint("marsHem", (t) => t.fill(["#a98594", "#c9a4a8", "#e6c6bf", "#f7e2d4", "#fff4e6"], (x, y) => {
    const fold = Math.sin((x + 1.5) / 8 * TAU) * 0.5 + 0.5, low = N - 1 - y, scallop = Math.abs((x & 7) - 3.5) < 2.6 ? 0 : 2; return low < scallop ? 0.02 : 0.5 + fold * 0.34 - (y < 14 ? 0.1 : 0);
  }), FLAT);
  // papierowe czapeczki: skośne paski
  [["#fff3dc", "#ffd9c0", "#ff86b0", "#e0608e"], ["#fff3dc", "#dff5df", "#78dcb8", "#4fb894"]].forEach(([a, b, c, d], i) => paint("marsStripe" + i, (t) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = mod(x + y, 16); t.put(x, y, [q < 8 ? (q === 7 ? b : a) : q === 15 ? d : c], 0); }
  }, FLAT));
  // tarcza zegara na 2 × 2 obrazki: kremowa, podświetlona, dwanaście kresek, a przy dwunastej gwiazdka
  const DIAL = VX.tex.mural("marsDial", 2, 2, (t) => {
    const FACE = ["#d9b48c", "#efd2a6", "#fff0cd", "#fffaea"], DARK = ["#3a1c33", "#5a2f4c"], mid = N - 0.5;
    t.fill(FACE, (x, y) => { const d = Math.hypot(x - mid, y - mid) / N; return d > 0.94 ? 0.1 : d > 0.86 ? 0.4 : 0.86 - d * 0.16 + (grain(t, x, y, 9, 9, 1) - 0.5) * 0.05; });
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU, big = i % 3 === 0, r0 = big ? 19 : 22, r1 = 26.5, w = big ? 2.1 : 1.1;
      for (let y = 0; y < 2 * N; y++) for (let x = 0; x < 2 * N; x++) {
        const u = (x - mid) * Math.sin(a) - (y - mid) * Math.cos(a), v = (x - mid) * Math.cos(a) + (y - mid) * Math.sin(a);
        if (u > r0 && u < r1 && Math.abs(v) < w) t.put(x, y, DARK, u > r1 - 1.5 ? 0.9 : 0.2);
      }
    }
  }, MURAL);
  // kotara sceny: granat z gwiazdkami
  paint("marsNight", (t) => {
    t.fill(["#241433", "#2f1a40", "#3b2350", "#4a2f62"], (x, y) => 0.45 + 0.3 * Math.sin(x / 8 * TAU) + (grain(t, x, y, 4, 4, 1) - 0.5) * 0.2);
    for (const [x, y, r] of [[7, 8, 2], [23, 19, 1], [12, 27, 1]]) for (let d = -r; d <= r; d++) { t.put(x + d, y, ["#ffd98a", "#fff3cf"], d ? 0.2 : 0.9);
      t.put(x, y + d, ["#ffd98a", "#fff3cf"], d ? 0.2 : 0.9); }
  }, FLAT);
  // dywan pod stołem: brzeg (u góry obrazka) i środek z rombami
  variants("marsRug", 2).forEach((id, k) => paint(id, (t) => {
    const INKS = { p: ["#54264a", "#6b3358"], r: ["#a8465a", "#bf5c68"], c: ["#e6bf9c", "#f4d7b4"], g: ["#c98a3c", "#e0a552"] };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = Math.abs(x - 15.5) + Math.abs(y - 15.5), ink = k ? (a < 5 ? "c" : a < 11 ? "p" : a < 13 ? "g" : "r") : y < 4 ? "c" : y < 10 ? "p" : y < 12 ? "g" : "r";
      t.put(x, y, INKS[ink], (x + y) & 1 ? 0.2 : 0.8);
    }
  }, FLAT));
  // chorągiew: gwiazda i złoty brzeg
  paint("marsFlag", (t) => {
    t.fill(["#6a2a5c", "#7c3568", "#8e4274"], (x, y) => 0.5 + (grain(t, x, y, 3, 9, 1) - 0.5) * 0.4); for (let x = 0; x < N; x++) for (const y of [0, 1, 30, 31]) t.put(x, y, ["#f0b048"], 0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = x + 0.5 - 16, b = (y + 0.5 - 16.5) * 0.72, turn = mod(Math.atan2(a, -b) / TAU * 5 + 0.5, 1) - 0.5, d = Math.hypot(a, b);
      if (d < 9.4 - Math.abs(turn) * 11) t.put(x, y, ["#ffd76a", "#fff0b0"], a < 0 ? 0.9 : 0.2);
    }
  }, FLAT);
  paint("marsSpeaker", (t) => t.fill(["#1c1424", "#2b2036", "#42334e", "#6b5a78", "#a294ac"], (x, y) => {
    const ring = (cx, cy, r) => { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); return d > r + 1.2 ? -1 : d > r - 0.6 ? 0.72 : d < r * 0.34 ? 0.55 : 0.12 + d / r * 0.22; },
      a = ring(16, 21, 9), b = ring(16, 6.5, 4.4);
    return a >= 0 ? a : b >= 0 ? b : x < 1 || y < 1 ? 0.7 : x > 30 || y > 30 ? 0.05 : 0.36;
  }), FLAT);
  paint("marsSolar", (t) => t.fill(["#1d1d44", "#2a2f66", "#3d4c8e", "#6a86c0", "#a9c4e4"],
    (x, y) => (x & 7) === 7 || (y & 15) === 15 ? 0.72 : 0.22 + (hash(x >> 3, y >> 4) - 0.5) * 0.1 + ((x & 7) + (y & 15) * 0.5) * 0.02), FLAT);
  // pokój w kopule: ciepła ściana, wyżej chorągiewki
  paint("marsRoom0", (t) => t.fill(WARM, (x, y) => 0.52 - (y > 22 ? 0.34 : 0) + (y === 22 ? 0.3 : 0) + (grain(t, x, y, 4, 4, 1) - 0.5) * 0.1), FLAT);
  paint("marsRoom1", (t) => {
    t.fill(WARM, (x, y) => 0.72 + (grain(t, x, y, 4, 4, 1) - 0.5) * 0.1);
    for (let i = 0; i < 4; i++) { const x0 = i * 8, sag = [9, 11, 11, 9][i];
      for (let y = 0; y < 7; y++) for (let x = y >> 1; x < 8 - (y >> 1); x++) t.put(x0 + x, sag + y, [["#e0608e", "#4fb894", "#fff3dc", "#8a5cd0"][i]], 0);
      t.line(x0, sag - 1, x0 + 7, sag - 1, ["#8a4a30"], 0); }
  }, FLAT);

  // ==========================================================================
  //  Grunt i platformy
  // ==========================================================================
  const LAMPS = ["gold", "pink", "mint", "cream"];                                                 // kolejność barw w każdym łańcuchu lampek
  // Łańcuch lampek platformy w kolumnach a..e zwisa łukami po dwie kolumny; y liczy się od jej spodu. low = pod spodem jest przejście na jeden blok:
  // tam łańcuch wisi z przodu, na skale, bo pod nią świeciłby bohaterowi w oczy
  const SWAG = 2;
  const swag = (a, e, low) => {
    const many = Math.max(1, Math.round((e - a + 1) / SWAG)), wide = (e - a + 1 - 0.3) / many, sag = low ? 0.12 : 0.36, top = low ? -0.34 : 0.2;
    const y = (x) => { const q = mod((x - a - 0.15) / wide, 1); return -top - sag * 4 * q * (1 - q); }, bulbs = [];
    for (let i = 0; i < many * 5; i++) { const x = a + 0.15 + (i + 0.5) * wide / 5; bulbs.push({ x, y: y(x), hue: LAMPS[i % 4] }); }
    return { y, bulbs, from: a + 0.15, to: e + 0.85, nails: Array.from({ length: many + 1 }, (_, i) => a + 0.15 + i * wide) };
  };
  const BOARD = { "25,3": "C", "20,5": "A", "26,7": "B" };                                         // platforma: "lewa kolumna,wiersz" → wygląd
  function ground(g) {
    const { SIDE, was, pick } = g, mass = (c) => c < -1 || c > g.cols;                              // za mapą stoi skalna wieża
    const board = (c, r) => { let a = c, e = c; while (was(a - 1, r)) a--; while (was(e + 1, r)) e++; return [a, e]; };
    function picture(x, y, z, face) {
      const { cols, rows, floorY } = g, r = rows - 1 - y, turn = face === "left" ? -1 : face === "right" ? 1 : 0;
      if (face === "top") return pick(z < 0 ? "marsBack" : "marsTop", 6, x, y, z);
      if (x + turn < -SIDE || x + turn >= cols + SIDE) return null;                                 // koniec gruntu daleko poza kadrem
      if (y < floorY) return FOUND[x + "," + (floorY - 1 - y)] || WALL[floorY - 1 - y][mod(x, WIDE)];
      if (turn) return "marsSlabEnd";
      const [a] = board(x, r), row = SLAB[BOARD[a + "," + r] || "A"]; return row[(x - a) % row.length];
    }
    // spód platformy: cofnięta skała w kawałkach różnej długości, a przed nią łańcuch lampek
    function under(b, p, c, y) {
      const r = g.rows - 1 - y, [a, e] = board(c, r), low = was(c, r + 2), chain = swag(a, e, low), Z = low ? 0.68 : 0.36, deep = low ? 0.06 : 0.14;
      b.box(c + (c === a ? 0.12 : 0), y - deep, -0.36, c + 1 - (c === e ? 0.12 : 0), y, 0.3, { all: "marsLedge0", top: null, back: null }, { tint: rock("brick", 0.8), ao: [0.8, 0.66] });
      if (!low) for (let i = 0; i < 2; i++) {
        const h = (3 + Math.floor(hash(c, i, y, 3) * 6)) * PX, x0 = c + i / 2 + (c === a && !i ? 0.3 : 0.02 + hash(c, i, 4) * 0.08),
          x1 = c + (i + 1) / 2 - (c === e && i ? 0.3 : 0.02 + hash(c, i, 5) * 0.08);
        b.box(x0, y - deep - h, -0.24, x1, y - deep, 0.2, { all: "marsLedge1", top: null, back: null }, { tint: rock("wine", 1.25), ao: [0.8, 0.6] });
        b.box(x0 + 0.09, y - deep - h - 0.07, -0.16, x1 - 0.12, y - deep - h, 0.1, { all: "marsLedge2", top: null, back: null }, { tint: rock("wine"), ao: [0.7, 0.55] });
      }
      for (let i = 0; i < 8; i++) {
        const x0 = Math.max(chain.from, c + i / 8), x1 = Math.min(chain.to, c + (i + 1) / 8), h0 = y + chain.y(x0), h1 = y + chain.y(x1); if (x1 <= x0) continue;
        b.box(x0, Math.min(h0, h1) - PX, Z - PX, x1, Math.max(h0, h1) + PX * 0.4, Z + PX, { all: "marsPaint", back: null }, { tint: ink("night") });
      }
      for (const q of chain.bulbs) if (Math.floor(q.x) === c) bulb(b, q.x, y + q.y, Z, low ? 0.7 : 1, q.hue);
      // gwoździe w skale trzymają sznur tam, gdzie łuk jest najwyżej: z góry albo, gdy wisi z przodu, od tyłu
      for (const x of chain.nails) if (Math.min(e, Math.floor(x)) === c) { const h = y + chain.y(x);
        b.box(x - 0.03, h - 0.03, low ? 0.5 : Z - 0.03, x + 0.03, low ? h + 0.03 : y, Z + 0.03, PAINT, { tint: ink("brass") }); }
      // klamry z tyłu najwyższej platformy trzymają słupki girlandy i drogowskazu
      if (BOARD[a + "," + r] === "C") for (const x of [...POSTS, GOAL[0] - 0.8, GOAL[0] + 0.8]) if (Math.floor(x) === c) b.box(x - 0.09, y + 0.3, -0.72, x + 0.09, y + 0.62, -0.48, PAINT,
        { tint: ink("dark") });
    }
    // brzeg piasku: warstwa, której dolna krawędź faluje jak lip(); im dłuższy jęzor, tym dalej wystaje
    function edge(b, p, x, y, z, side, openL, openR, base = 0) {
      const from = x * N + (side === "front" ? 0 : side === "left" ? 97 : 211), long = (i) => lip(from + i) + 2, T = y + 1, rim = "marsRim" + (Math.abs(x) & 1);
      for (let i = 0, e; i < N; i = e) {
        const px = long(i), h = px * PX, out = 3 * PX; for (e = i + 1; e < N && long(e) === px; e++);
        const a = i * PX - (i === 0 && openL ? out : 0), c = e * PX + (e === N && openR ? out : 0), face = [rim, mod(a, 1), 1 - h], end = (open, k) => open || long(k) < px ? face : null,
          o = { ao: [1, 0.84] };
        if (side === "front") {
          const deep = out + base * PX;
          b.box(x + a, T - h, z + 0.5, x + c, T, z + 0.5 + deep,
            { all: null, front: face, left: end(i === 0 && openL, i - 1), right: end(e === N && openR, e), top: [pick("marsTop", 6, x, y, z), mod(a, 1), 1 - deep] }, o);
        } else if (side === "left") b.box(x - out, T - h, z - 0.5 + a, x, T, z - 0.5 + c, { all: face, right: null, bottom: null }, o);
        else b.box(x + 1, T - h, z + 0.5 - c, x + 1 + out, T, z + 0.5 - a, { all: face, left: null, bottom: null }, o);
      }
    }
    return { picture, under, edge, mass, lawn: () => true, lift: false };
  }

  // ==========================================================================
  //  Barwy i małe klocki
  // ==========================================================================
  const dyes = (list, k) => Object.fromEntries(Object.entries(list).map(([name, hex]) => [name, VX.dye(hex, k)]));      // obrazki do barwienia są szare, więc barwnik jest jaśniejszy
  const ROCK = dyes({ amber: "#cf7a48", brick: "#a94b34", cream: "#e8b184", wine: "#6a2b2e", shade: "#48202c", sand: "#dc9560" }, 1.7);
  const INK = dyes({
    pale: "#f0c79c", plum: "#4a2444", night: "#2c1a38", cream: "#ffeccf", steel: "#93899e", dark: "#3f2f42", wood: "#9a5c3c", plank: "#c98a58", tin: "#d9ccc8", brass: "#c98d3c",
    gold: "#ffc84a", pink: "#ff7fae", mint: "#74e6bc", violet: "#9a74e0", red: "#c8483c", rose: "#d98a86", corn: "#ffcf52", milk: "#fff8ee", choco: "#6a3526", coal: "#ff7a30", green: "#9fdc84",
      moss: "#5f9f62",
    fur: "#c096a4", snout: "#ffb8b0", black: "#1c1222", glassy: "#a8d8e8", afar: "#b98da2",
  }, 1.35);
  const ink = (name, k = 1) => INK[name].map((v) => v * k), rock = (name, k = 1) => ROCK[name].map((v) => v * k);
  const PAINT = { all: "marsPaint", back: null }, FACE = { all: null, front: "marsPaint" };
  // żarówka wisi na (x, y, z); k = wielkość, 1 = 5 × 6 pikseli
  function bulb(b, x, y, z, k, hue) {
    const r = 2.5 * PX * k; b.box(x - r * 0.6, y - 2 * PX * k, z - r * 0.6, x + r * 0.6, y + PX * k, z + r * 0.6, PAINT, { tint: ink("dark") });
    b.box(x - r, y - 7 * PX * k, z - r * 0.8, x + r, y - 2 * PX * k, z + r * 0.8, { all: "marsGlow", back: null }, { tint: ink(hue, 0.75), glow: 0.9 });
  }
  // obrazki od (x, y, z) w świecie, więc wzór przechodzi z pudełka na pudełko
  const lay = (name, x, y, z) => ({ all: null, front: [name, x, y], left: [name, z, y], right: [name, -z, y], top: [name, x, -z], bottom: null });
  const block = (b, x0, y0, z0, x1, y1, z1, name, o) => b.box(x0, y0, z0, x1, y1, z1, lay(name, x0, y0, z0), o);
  // niski walec: pięć pasków w głąb, które się nie nakładają, więc wierzch nie migocze; przód mają tylko te, które go pokazują
  const CUTS = [[-1, -0.8, 0.42], [-0.8, -0.42, 0.8], [-0.42, 0.42, 1], [0.42, 0.8, 0.8], [0.8, 1, 0.42]];
  function disc(b, x, z, r, y0, y1, name, o) {
    CUTS.forEach(([a, c, half], i) => { const w = r * half, skin = lay(name, x - w, y0, z + r * a); if (i < 2) skin.front = null; b.box(x - w, y0, z + r * a, x + w, y1, z + r * c, skin, o); });
  }
  // mural rozciągnięty na prostokąt zwrócony do widza
  function panel(b, x0, y0, x1, y1, z, rows, { sun = 1.001, tint } = {}) {
    const H = rows.length, W = rows[0].length, IN = 0.3 * PX, u = (i) => lerp(x0, x1, i / W), v = (j) => lerp(y1, y0, j / H);
    rows.forEach((row, j) => row.forEach((name, i) => b.quad([[u(i), v(j + 1), z], [u(i + 1), v(j + 1), z], [u(i + 1), v(j), z], [u(i), v(j), z]], [0, 0, 1],
      [[IN, IN], [1 - IN, IN], [1 - IN, 1 - IN], [IN, 1 - IN]], VX.tex.layer(name),
      { sun: Array(4).fill(sun), tint })));
  }
  // napis z klocków: (x, y) = środek górnego brzegu liter, k = bok ich piksela, fat = o ile grubsza jest kreska
  function words(b, text, x, y, z, k, tint, glow = 0, fat = 0.16) {
    const { w, bars } = brush.letters(text);
    for (const [a, c, d, e] of bars) b.box(x + (a - w / 2 - fat) * k, y - (e + fat) * k, z, x + (d - w / 2 + fat) * k, y - (c - fat) * k, z + 0.03, FACE, { tint, glow });
  }
  // czapeczka: stożek w paski z pomponem; r = promień, h = wysokość
  function hat(b, x, y, z, r, h, kind, hue) {
    const many = Math.max(4, Math.round(h / 0.19)); for (let i = 0; i < many; i++) disc(b, x, z, r * (1 - i / many) + 0.05 * r, y + h * i / many, y + h * (i + 1) / many, "marsStripe" + kind);
    const p = r * 0.26 + 0.03; disc(b, x, z, p, y + h - p * 0.3, y + h + p * 1.4, "marsPaint", { tint: ink(hue), glow: 0.5 });
    disc(b, x, z, p * 0.66, y + h + p * 1.4, y + h + p * 1.8, "marsPaint", { tint: ink(hue, 1.1), glow: 0.5 });
  }

  // ==========================================================================
  //  Pustynia: progi, wydmy, góry stołowe, skalne wieże na końcach
  // ==========================================================================
  // Kolejne warstwy skał w tle, licząc od dołu: grubość i barwa
  const STRIPES = [[0.7, "wine"], [1.1, "brick"], [0.35, "cream"], [0.5, "wine"], [1.3, "amber"], [0.3, "brick"], [0.6, "cream"], [0.9, "brick"], [0.4, "wine"], [1.2, "amber"]],
    TALL = STRIPES.reduce((s, [h]) => s + h, 0);
  const stripe = (y) => { let v = mod(y, TALL); for (let i = 0; i < STRIPES.length; i++) { v -= STRIPES[i][0]; if (v < 0) return i; } return 0; };

  // Wydmy: grzbiet zaczyna się nisko z przodu, wspina się w głąb obrazu i wije; z lewej ma długi jasny stok, z prawej krótszy w cieniu.
  // [x początku grzbietu, o ile ucieka w bok na klocek w głąb, jak bardzo się wije, faza, wysokość, długość stoku z lewej, z prawej, z od, z do]
  const DUNES = [
    [18.6, 0.3, 1.1, 0.2, 2.3, 8, 5, -13.5, -36], [28.6, 0.24, 1.3, 1.9, 2.9, 9, 6, -14.5, -41], [36.6, 0.2, 1, 3.6, 2, 6, 4.5, -13.5, -31],
    [3, 0.24, 1.6, 0.9, 2.8, 10, 6, -23, -42], [-12, 0.2, 1.6, 2.2, 2.8, 10, 6, -21, -42], [46, 0.24, 1.6, 4.4, 2.8, 10, 6, -24, -42], [58, 0.2, 1.6, 5.1, 2.8, 10, 6, -21, -42],
    [72, 0.2, 1.6, 0.3, 2.8, 10, 6, -21, -42], [-25, 0.2, 1.6, 0.9, 2.6, 10, 6, -21, -42],
  ];
  // Wydmy przed ścianą leżą w poprzek obrazu, jedna przed drugą jak fale. [środek x, z grzbietu, pół długości, wysokość]; rogi wyginają się do widza
  const WAVES = [
    [-3, 2, 4.6, 0.42], [6.5, 1.75, 4.2, 0.36], [15.4, 2.1, 5, 0.44], [25, 1.8, 4.6, 0.38], [34, 2.1, 5, 0.44], [43, 1.75, 4.4, 0.38], [51, 2.1, 5, 0.42],
    [1.2, 3.5, 5.2, 0.62], [11, 3.75, 4.6, 0.54], [20.6, 3.4, 4.4, 0.5], [29.4, 3.75, 5, 0.64], [39.4, 3.5, 5, 0.56], [48.4, 3.8, 5, 0.62],
    [-4, 5.6, 5, 0.7], [6, 5.9, 5.6, 0.8], [15.6, 5.5, 4.4, 0.66], [26, 6.1, 5.2, 0.8], [35, 5.6, 5, 0.7], [44.4, 6, 5.4, 0.8], [53, 5.6, 5, 0.7],
  ];
  // [wysokość, stok] tak jak w dune(); za grzbietem piasek opada łagodnie, przed nim stromo i leży w cieniu
  function wave(x, z) {
    let h = 0, side = 0;
    for (const [X, Z, long, high] of WAVES) {
      const u = (x - X) / long, k = 1 - u * u; if (k <= 0) continue;
      const d = z - Z - 0.9 * u * u + (noise(x * 0.7, Z, 63) - 0.5) * 0.5, top = high * k ** 0.7, q = d < 0 ? 1 + d / 1.7 : 1 - d / (0.2 + top); if (q <= 0) continue;
      const up = top * (d < 0 ? q * q * (3 - 2 * q) : q); if (up > h) { h = up; side = d < 0 ? (q > 0.72 ? 2 : 1) : q > 0.45 ? 3 : 4; }
    }
    return [h, h > 0.06 ? side : 0];
  }
  // Najwyższa wydma w tym miejscu: [wysokość, stok]; stok: 0 = płasko, 1 = jasny u stóp, 2 = jasny pod grzbietem, 3 = ciemny pod grzbietem, 4 = ciemny u stóp,
  // 5 = półcień na samym grzbiecie, postrzępiony w szachownicę
  function dune(list, x, z) {
    let h = 0, side = 0;
    for (const [X, slip, bow, phase, high, left, right, a, e] of list) {
      const far = Math.abs(z - a), long = Math.abs(e - a); if ((z - a) * (e - a) < 0 || far > long) continue;
      const d = x - X - slip * far - bow * Math.sin(far * 0.4 + phase), q = d < 0 ? 1 + d / left : 1 - d / right; if (q <= 0) continue;
      const up = high * smoothstep(0, long * 0.62, far) * (1 - smoothstep(long * 0.72, long, far)) * (d < 0 ? q * q * (3 - 2 * q) : q ** 1.4);
      if (up > h) { h = up; const near = Math.abs(d); side = near < 0.5 || (near < 1.2 && (Math.floor(x * 2) + Math.floor(z * 2)) & 1) ? 5 : d < 0 ? (q > 0.66 ? 2 : 1) : q > 0.5 ? 3 : 4; }
    }
    return [h, h > 0.12 ? side : 0];
  }
  // barwy stoków. W oddali cień jest tylko trochę ciemniejszy od światła, bo plama ciemniejsza od skał wokół wygląda jak dziura albo wiszący głaz
  const SLOPES = [[1, 1, 1], [1.12, 1.08, 1.02], [1.38, 1.34, 1.24], [0.84, 0.74, 0.8], [0.92, 0.85, 0.88], [1.1, 1.02, 1.02]],
    NEAR = [[1, 1, 1], [1.12, 1.08, 1.02], [1.38, 1.34, 1.24], [0.56, 0.4, 0.56], [0.76, 0.62, 0.74]].map((row) => row.map((v, i) => v * [0.2, 0.12, 0.27][i]));      // przed ścianą leży już cień
  const valley = (x) => smoothstep(17, 20, x) * (1 - smoothstep(34, 37, x));                        // 1 = dolina za platformami, 0 = progi po bokach
  const LOW = -0.25, TRACKS = [-6, -8, 18, 37];                                                     // plac jest o ćwierć klocka niżej niż ścieżka; ślady kół: dwa rzędy z, od x do x
  // o ile wyżej niż ścieżka jest grunt w miejscu (x, z)
  function rise(x, z) {
    if (z > -2.5) return 0;                                                                        // tylne rzędy ścieżki
    if (z > -9.5) return LOW;
    const v = valley(x), brink = -10.4 + Math.round((noise(x * 0.33, 0, 31) - 0.5) * 6) / 2, shelf = z < brink ? 1 : z < brink + 1 ? 0.5 : LOW;
    return lerp(shelf, LOW, v) + smoothstep(-22, -36, z) * lerp(0.2, 1.35, v) + dune(DUNES, x, z)[0];
  }
  const at = (x, z) => Math.round(rise(x, z) * 4) / 4;
  const front = (x, z) => -0.55 + 0.2 * smoothstep(0.8, 3, z) + (noise(x * 0.3, z * 0.4, 61) - 0.5) * 0.2 + wave(x, z)[0];

  // Góry stołowe: [x, z, pół szerokości, wysokość nad ścieżką, z ilu stopni], rzędami od bliskich do dalekich
  const MESAS = [
    [-9, -43, 9, 7.6, 3], [14, -45, 5, 6.3, 2], [33, -44, 3.4, 7, 2], [50, -43, 8, 8.8, 3], [68, -45, 8, 7.6, 3], [-26, -45, 8, 8.4, 2],
    [-20, -59, 9, 9.4, 2], [2, -61, 8, 7.6, 3], [24, -60, 6.5, 8.6, 2], [42, -61, 8, 10.4, 3], [62, -59, 11, 9.2, 2], [84, -60, 10, 10, 2], [-42, -60, 10, 10, 2],
    [-34, -78, 13, 11.6, 2], [-10, -79, 11, 9.6, 3], [14, -78, 8, 11.4, 2], [36, -79, 9, 9.4, 3], [56, -79, 8, 12.4, 3], [76, -78, 12, 11, 2], [98, -79, 14, 12, 2],
  ];
  const FAR = [["#a2546a", "#8f4562", "#bf7074", "#7c3a5a"], ["#ad6a80", "#9e5c78", "#c0808a", "#905070"],
    ["#ba8294", "#ae768e", "#c8949c", "#a26a86"]].map((row) => row.map((hex) => VX.dye(hex, 1.6)));
  const SHADES = [0, 1, 0, 2, 0, 3, 1, 0, 2, 1];                                                      // która barwa z FAR na warstwę z STRIPES

  function mountains(k, carve, F) {
    const tiles = variants("marsFar", 2).map(VX.tex.layer);
    MESAS.forEach(([x, z, half, high, steps], n) => {
      const row = z > -50 ? 0 : z > -70 ? 1 : 2, s = [0.5, 1, 1][row], h = [0.25, 0.5, 0.5][row], deep = 5, base = F - 1, nx = Math.ceil(half * 2.7 / s), inks = FAR[row],
        from = [x - nx * s / 2, base, z - deep / 2];
      const band = (y) => SHADES[stripe((y - F) * 0.62 + n * 1.7)];
      // płaski wierzch, strome ściany, u stóp stożek osypiska; brzeg postrzępiony, a obok głównej góry niższe stopnie
      const range = (px, pz) => {
        const u = Math.abs(px - x) / half + (noise(px * 0.55, n, 41) - 0.5) * 0.34 + Math.max(0, pz - z) / deep * 0.5;
        let top = high; if (u > 0.62) top = high * (steps > 2 ? 0.74 : 0.86); if (u > 0.8) top = high * (steps > 2 ? 0.52 : 0.5); if (u > 0.94) top = high * 0.4 * (1.36 - u) / 0.42;
        return top > 0.1 ? [base, F + top - hash(Math.floor(px / 2), n, 42) * 0.5] : null;
      };
      carve(k, from, [nx, Math.ceil((high + 2) / h), Math.ceil(deep / s)], s, h, range, {
        skins: inks.map(() => ({ tiles })), skin: (id, px, py) => id === "top" ? 2 : band(py), round: (px) => [(px - x) / half * 0.8, 0.15, 0.6], plain: true, mark: false,
        tint: (px, py) => { const lit = 0.92 + noise(px * 0.2, py * 0.3, 43) * 0.16; return inks[band(py)].map((v) => v * lit); },
      });
    });
  }

  // skalne wieże na końcach krainy: ławice różnej długości jedna na drugiej, twarde wystają, miękkie są cofnięte. dir = 1 z prawej, -1 z lewej
  function butte(b, edge, dir, F, high) {
    const rnd = (...q) => hash(...q, dir + 5); let y = F, i = 2 + dir;
    for (let n = 0; y < F + high; n++, i = (i + 1) % STRIPES.length) {
      const [thick, name] = STRIPES[i], h = Math.max(0.35, thick * 0.8), hard = name === "cream" || name === "amber";
      for (let j = 0; j < 9; j++) {                                                                  // paski co klocek w głąb; im dalej, tym głębiej za mapą
        const z1 = 0.5 - j, back = j * 0.16 + Math.max(0, noise(j * 0.7, n * 0.5, 51 + dir) - 0.35) * 1.4 + (hard ? 0 : 0.22) + (n > 6 ? (n - 6) * 0.12 : 0),
          face = edge + dir * (0.06 + Math.round(back * 8) / 8);
        const [x0, x1] = dir > 0 ? [face, edge + 9] : [edge - 9, face], shift = rnd(n, j) * N;
        b.box(x0, n || j < 3 ? y : y - 0.3, z1 - 1, x1, y + h, z1, { all: ["marsLedge" + Math.floor(rnd(n, j, 1) * 3), Math.floor(shift) * PX, Math.floor(y * N) * PX], bottom: null, back: null },
          { tint: ROCK[name], ao: [1, 0.86] });
      }
      y += h;
    }
  }
  // głaz z drobnych schodków; stoi na y
  function boulder(k, carve, x, y, z, rx, ry, rz, tint, s = 0.125) {
    const nx = Math.ceil(rx * 2 / s) + 2, nz = Math.ceil(rz * 2 / s) + 2, salt = Math.round(x * 7 + z * 13);
    carve(k, [x - nx * s / 2, y - 0.25, z - nz * s / 2], [nx, Math.ceil((ry * 1.15 + 0.25) / s), nz], s, s, (px, pz) => {
      const q = 1 - ((px - x) / rx) ** 2 - ((pz - z) / rz) ** 2 + (noise(px * 1.6, pz * 1.6, salt) - 0.5) * 0.5;
      return q > 0.05 ? [y - 0.25, y + ry * Math.min(1.1, Math.sqrt(q) * (0.9 + noise(px * 3, pz * 3, salt + 1) * 0.2))] : null;
    }, { skins: [{ tiles: variants("marsLedge", 3).map(VX.tex.layer) }], round: (px, py, pz) => [(px - x) / rx, (py - y) / ry * 0.9, (pz - z) / rz], tint: () => tint });
  }

  // krater: wał z drobnych schodków, w środku cień
  function crater(k, carve, x, y, z, r) {
    const n = Math.ceil(r * 11), tiles = variants("marsSand", 3).map(VX.tex.layer), far = (px, pz) => Math.hypot(px - x, (pz - z) * 1.1) / r + (noise(px * 0.9, pz * 0.9, 71) - 0.5) * 0.16;
    carve(k, [x - n / 8, y - 0.5, z - n / 8], [n, 12, n], 0.25, 0.125, (px, pz) => { const q = far(px, pz), h = q < 1 ? 0.52 * smoothstep(0.62, 1, q) : 0.52 * (1 - smoothstep(1, 1.42, q));
      return h > 0.07 ? [y - 0.5, y + h] : q < 1 ? [y - 0.5, y + 0.125] : null; },      // dno o stopień nad placem, bo w jednej płaszczyźnie by migotało
      { skins: [{ tiles }, { tiles }], skin: (id, px, py, pz) => far(px, pz) < 0.8 ? 1 : 0, tint: (px, py, pz) => far(px, pz) < 0.8 ? [0.5, 0.4, 0.55] : [1.04, 1, 1],
        round: (px, py, pz) => { const a = Math.atan2(pz - z, px - x), out = far(px, pz) < 1 ? -1.4 : 1.4; return [Math.cos(a) * out, 1, Math.sin(a) * out]; }, mark: false });
  }

  // ==========================================================================
  //  Sylwester: każda rzecz stoi wokół (0, 0, 0), przodem do widza
  // ==========================================================================
  const ROOM = 1, DECK = 0.9, BAND = [[-1.7, 0.15], [0.35, -0.35], [2.1, 0.2]];      // podłoga kopuły i sceny nad ich progiem; miejsca kapeli
  const TOWER = [4.6, -18.5, 0.1], STAGE = [14.2, -13.8, 0], TABLE = [11.8, -5.2, 0], ROVER = [38.2, -6.95, -0.16], DOME = [43.4, -18.6, 4.7], CLOCK = [0, 5.3, 1.36];

  function tower({ s }) {
    const wall = (r, y0, y1, name, k = 1) => block(s, -r, y0, -r, r, y1, r, "marsBrick0", { tint: rock(name, k) });
    wall(1.85, -0.4, 0.3, "amber", 0.8); wall(1.5, 0.3, 0.8, "cream", 0.85); wall(1.1, 0.8, 3.6, "cream", 0.95);
    for (const x of [-1, 1]) block(s, x * 1.1 - 0.14, 0.8, 0.98, x * 1.1 + 0.14, 3.6, 1.22, "marsBrick1", { tint: rock("amber") });
    s.box(-1.2, 2.2, -1.2, 1.2, 2.36, 1.2, PAINT, { tint: ink("pale") });
    wall(1.3, 3.6, 3.8, "brick"); s.box(-1.55, 3.8, -1.55, 1.55, 4.05, 1.55, PAINT, { tint: ink("pale") });
    wall(1.3, 4.05, 6.55, "amber", 0.95); for (const x of [-1, 1]) block(s, x * 1.3 - 0.16, 4.05, 1.14, x * 1.3 + 0.16, 6.55, 1.42, "marsBrick1", { tint: rock("cream") });
    panel(s, -1.1, 4.2, 1.1, 6.4, 1.31, DIAL, { sun: 1.45 });
    s.box(-1.7, 6.55, -1.7, 1.7, 6.8, 1.7, PAINT, { tint: ink("pale") }); wall(1.35, 6.8, 6.95, "brick");
    // drzwi z latarnią i dwa wąskie okna
    s.box(-0.42, 0.8, 1.1, 0.42, 1.9, 1.14, FACE, { tint: ink("dark", 0.7) }); s.box(-0.3, 0.8, 1.14, 0.3, 1.78, 1.16, FACE, { tint: ink("wood", 0.8) });
    for (const y of [2.6]) s.box(-0.16, y, 1.1, 0.16, y + 0.66, 1.13, FACE, { tint: ink("gold", 0.8), glow: 0.8 });
    hat(s, 0, 6.95, 0, 1.2, 1.7, 0, "mint");
  }

  function stage(K) {
    const { s } = K, X = 4.1;
    block(s, -X - 0.3, -0.4, -1.6, X + 0.3, 0.75, 1.5, "marsPlank", { tint: ink("wood", 0.9) });
    s.box(-X - 0.4, 0.75, -1.65, X + 0.4, 0.9, 1.6, { all: "marsPlank", back: null }, { tint: ink("plank") });
    for (let i = 0; i < 17; i++) s.box(-X - 0.3 + i * 0.5, 0.42, 1.5, -X + 0.16 + i * 0.5, 0.76, 1.55, FACE, { tint: ink(["pink", "cream", "violet", "gold"][i % 4], 0.8) });
    const cloth = Array(4).fill("marsNight"); panel(s, -X, 0.9, X, 5.3, -1.4, [cloth, cloth]);
    for (const x of [-X, X]) { block(s, x - 0.24, -0.2, 0.9, x + 0.24, 5.7, 1.38, "marsPanel", { tint: ink("steel", 0.9) });
      s.box(x - 0.34, 5.7, 0.8, x + 0.34, 5.86, 1.48, PAINT, { tint: ink("steel") }); }
    block(s, -X, 5.3, 0.98, X, 5.64, 1.3, "marsPanel", { tint: ink("steel", 0.8) });
    // transparent: płótno w ośmiu lekko pofalowanych kawałkach
    const W = 3.72, top = 5.22, low = 2.86, many = 12;
    for (let i = 0; i < many; i++) { const z = 1.44 + 0.015 * Math.sin(i * 1.3);
      s.box(lerp(-W, W, i / many), low + 0.05 * Math.sin(i * 0.9), z - 0.05, lerp(-W, W, (i + 1) / many), top, z, PAINT, { tint: ink("plum", 1 + 0.12 * Math.sin(i * 1.3 + 0.6)) }); }
    for (let i = 0; i < 7; i++) s.box(i * 1.16 - 3.52, 5.12, 1.26, i * 1.16 - 3.44, 5.36, 1.49, PAINT, { tint: ink("gold", 0.8) });      // pętelki, na których wisi
    words(s, "SZCZĘŚLIWEGO", 0, 4.86, 1.456, 0.098, ink("cream"), 0.25); words(s, "NOWEGO ROKU", 0, 3.7, 1.456, 0.098, ink("gold"), 0.25);
    // kontrabas, perkusja z talerzem, mikrofon
    for (const [y0, y1, r] of [[0, 0.42, 0.3], [0.42, 0.6, 0.2], [0.6, 0.94, 0.25]]) disc(s, BAND[0][0] + 0.3, -0.1, r, DECK + 0.08 + y0, DECK + 0.08 + y1, "marsPaint",
      { tint: ink("brass", 0.75) });
    s.box(BAND[0][0] + 0.25, DECK + 1, -0.12, BAND[0][0] + 0.35, DECK + 1.85, -0.04, PAINT, { tint: ink("dark") });
    s.box(BAND[0][0] + 0.28, DECK, -0.12, BAND[0][0] + 0.32, DECK + 0.1, -0.08, PAINT, { tint: ink("steel") });
    VX.shapes.drum(s, "z", BAND[1][0], DECK + 0.36, 0.36, 0.02, 0.34, { all: "marsPaint", back: null }, { tint: ink("red") });
    VX.shapes.drum(s, "z", BAND[1][0], DECK + 0.36, 0.28, 0.3, 0.38, { all: "marsPaint", back: null }, { tint: ink("cream") });
    for (const x of [-0.46, 0.46]) { disc(s, BAND[1][0] + x, 0.02, 0.19, DECK + 0.52, DECK + 0.72, "marsPaint", { tint: ink("red", 0.9) });
      s.box(BAND[1][0] + x - 0.02, DECK, 0, BAND[1][0] + x + 0.02, DECK + 0.52, 0.04, PAINT, { tint: ink("steel") }); }
    s.box(BAND[1][0] + 0.78, DECK, -0.02, BAND[1][0] + 0.82, DECK + 1.02, 0.02, PAINT, { tint: ink("steel") });
    disc(s, BAND[1][0] + 0.8, 0, 0.26, DECK + 1.02, DECK + 1.06, "marsPaint", { tint: ink("gold") });
    for (const x of [-3.2, 3.2]) for (const y of [0.9, 1.8]) s.box(x - 0.42, y, -0.7, x + 0.42, y + 0.88, 0, { all: ["marsPaint", 0, 0], front: null, back: null }, { tint: ink("dark", 0.8) });
    for (const x of [-3.2, 3.2]) for (const y of [0.9, 1.8]) s.box(x - 0.42, y, -0.02, x + 0.42, y + 0.88, 0, { all: null, front: "marsSpeaker" }, { fit: true });
  }

  // tort stoi na lewym końcu stołu, bo środek zasłania widzowi tabliczka Zbyszka
  const CAKE = -2.2;
  function table({ s }) {
    const W = 3.3, D = 0.62, H = 1;
    for (let i = 0; i < 9; i++) for (const [z, name, near, far] of [[-0.5, 0, 0, 1], [0.5, 1, 0, 1], [1.5, 0, 1, 0]]) {
      const x = i - 4.5; s.quad([[x, 0.03, z], [x + 1, 0.03, z], [x + 1, 0.03, z - 1], [x, 0.03, z - 1]], [0, 1, 0], [[0, near], [1, near], [1, far], [0, far]], VX.tex.layer("marsRug" + name),
        {});
    }
    for (const x of [-W + 0.3, -0.05, W - 0.4]) s.box(x, -0.2, D - 0.24, x + 0.12, H - 0.1, D - 0.12, PAINT, { tint: ink("wood", 0.7) });
    s.box(-W, H - 0.06, -D, W, H, D, { all: "marsPaint", back: null }, { tint: ink("cream") });
    for (let i = 0; i < 7; i++) { const x0 = lerp(-W, W, i / 7), x1 = lerp(-W, W, (i + 1) / 7);
      s.box(x0, 0.3 + (i & 1) * 0.05, D, x1, H - 0.03, D + 0.05 + (i & 1) * 0.03, { all: "marsHem", back: null }); }
    // tort: trzy piętra z polewą i zimnym ogniem
    disc(s, CAKE, 0, 0.56, H, H + 0.07, "marsPaint", { tint: ink("tin") });
    [[0.48, 0.3, "choco", "cream"], [0.34, 0.26, "rose", "cream"], [0.2, 0.22, "choco", "pink"]].reduce((y, [r, h, cake, top]) => {
      disc(s, CAKE, 0, r, y, y + h, "marsPaint", { tint: ink(cake) }); disc(s, CAKE, 0, r + 0.03, y + h * 0.6, y + h + 0.03, "marsPaint", { tint: ink(top) }); return y + h + 0.03;
    }, H + 0.07);
    // miska chrupek
    disc(s, 1.35, 0, 0.42, H + 0.05, H + 0.3, "marsPaint", { tint: ink("violet", 0.9) }); disc(s, 1.35, 0, 0.24, H, H + 0.05, "marsPaint", { tint: ink("violet", 0.7) });
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.09 * Math.sqrt(i);
      s.box(1.35 + Math.cos(a) * r - 0.09, H + 0.26, Math.sin(a) * r - 0.07, 1.35 + Math.cos(a) * r + 0.07, H + 0.52 - r * 0.45, Math.sin(a) * r + 0.07, PAINT,
        { tint: ink("corn", 0.9 + hash(i, 3) * 0.2) }); }
    // mleko z kokardkami
    [-1.2, -0.8, -0.42, 2.3, 2.68].forEach((x, i) => {
      const z = (i & 1) * 0.18 - 0.1; disc(s, x, z, 0.13, H, H + 0.36, "marsPaint", { tint: ink("milk") }); disc(s, x, z, 0.07, H + 0.36, H + 0.52, "marsPaint", { tint: ink("milk") });
      s.box(x - 0.13, H + 0.34, z + 0.06, x + 0.13, H + 0.42, z + 0.16, PAINT, { tint: ink(["pink", "mint", "gold"][i % 3]) });
    });
  }

  function rover(K) {
    const { s } = K, wheel = (x, z, r = 0.44) => { VX.shapes.drum(s, "z", x, r, r, z - 0.17, z + 0.17, { all: "marsPaint", back: null }, { tint: ink("dark", 0.9) });
      VX.shapes.drum(s, "z", x, r, r * 0.55, z + 0.14, z + 0.2, { all: "marsPanel", back: null }, { tint: ink("tin", 0.8) }); };
    for (const x of [-0.05, 1.35]) { wheel(x, 0.86); wheel(x, -0.86); } wheel(-1.45, -0.86);          // z przodu brakuje koła: tkwi w ścianie pod ścieżką
    disc(s, -1.45, 0.86, 0.36, -0.1, 0.2, "marsLedge0", { tint: rock("amber") }); disc(s, -1.42, 0.86, 0.26, 0.2, 0.42, "marsLedge1", { tint: rock("brick") });
    for (const z of [0.66, -0.66]) { s.box(-1.5, 0.56, z - 0.05, 0.1, 0.68, z + 0.05, PAINT, { tint: ink("steel") });
      s.box(-0.2, 0.6, z - 0.05, 1.4, 0.72, z + 0.05, PAINT, { tint: ink("steel", 0.9) }); }
    block(s, -1.35, 0.78, -0.62, 1.5, 1.4, 0.62, "marsPanel", { tint: ink("cream", 0.86) }); s.box(-1.4, 1.1, 0.6, 1.55, 1.22, 0.66, FACE, { tint: ink("pink", 0.8) });
    s.box(-0.7, 1.4, -0.9, 1.9, 1.5, 0.9, { all: "marsPaint", top: "marsSolar", back: null }, { tint: [1.2, 1.2, 1.2] });
    s.box(-1.12, 1.4, -0.08, -0.96, 2.35, 0.08, PAINT, { tint: ink("steel") });
    s.box(1.3, 1.5, -0.4, 1.36, 2.6, -0.34, PAINT, { tint: ink("steel") });
  }

  function dome(K, carve, F) {
    const [X, Z, R] = DOME, Y = F + 1, { s } = K, T = 0.5, W = 2.3, CY = 2.35, HOLE = 1.86, FRONT = Z + 3.95, n = Math.ceil(R * 8) + 2, tiles = [VX.tex.layer("marsPanel")];
    carve(K, [X - n / 8, Y - 0.5, Z - n / 8], [n, n / 2 + 4, n], 0.25, 0.25, (x, z) => {
      const d = (x - X) ** 2 + (z - Z) ** 2, inside = (R - T) ** 2 - d; if (d >= R * R) return null;
      let low = inside > 0 ? Y + Math.sqrt(inside) : Y - 0.5; if (Math.abs(x - X) < W && z > Z + 0.9) low = Math.max(low, Y + CY + Math.sqrt(Math.max(0, W * W - (x - X) ** 2)));
      const top = Y + Math.sqrt(R * R - d); return top > low + 0.12 ? [low, top] : null;
    }, { skins: [{ tiles }, { tiles }], skin: (id, x, y, z) => (Math.floor((y - Y) / 1.25) & 1), round: (x, y, z) => [(x - X) / R, (y - Y) / R, (z - Z) / R],
      tint: (x, y) => ink("tin", (Math.floor((y - Y) / 1.25) & 1) ? 0.92 : 1.05) });
    for (const [r, h] of [[R + 0.36, 0.33], [R + 0.13, 0.6]]) disc(s, X, Z, r, Y - 0.5, Y + h, "marsPanel", { tint: ink("steel", 0.8) });
    // przedsionek z okrągłym oknem: rzędy pudełek po obu stronach koła
    const step = 0.125, tint = ink("rose", 1.05), back = Z + 0.9;
    for (let y = 0; y < CY + W; y += step) {
      const m = y + step / 2 - CY, out = m < 0 ? W : Math.sqrt(Math.max(0, W * W - m * m)), hole = Math.sqrt(Math.max(0, HOLE * HOLE - m * m)); if (out < 0.1) continue;
      const parts = hole > 0.06 ? [[-out, -hole], [hole, out]] : [[-out, out]]; for (const [a, b] of parts) block(s, X + a, Y + y, back, X + b, Y + y + step, FRONT, "marsPanel", { tint });
    }
    // Pokój: podłoga z desek, boazeria, ciepła ściana i jeden rząd chorągiewek. Światło jest przygaszone, a w oknie są balustrada i szprosy, bo jasne okrągłe
    // przejście na końcu ścieżki dziecko bierze za wyjście z krainy
    const DIM = [0.7, 0.6, 0.62];
    for (let y = 0.95; y < CY + HOLE + 0.3; y += 0.25) {
      const m = Math.max(0, y + 0.25 - CY), wide = Math.sqrt(Math.max(0.04, (HOLE + 0.41) ** 2 - m * m)),
        [name, o] = y < 1.9 ? ["marsRoom0", { tint: DIM, glow: 0.6 }] : y < 3.2 ? ["marsPaint", { tint: ink("gold", 0.72).map((v, i) => v * DIM[i]), glow: 0.66 }] : ["marsRoom1", { tint: DIM, glow: 0.66 }];
      s.box(X - wide, Y + y, back + 0.02, X + wide, Y + y + 0.25, back + 0.16, { all: null, front: [name, X - wide, y - (y < 1.9 ? 0.95 : 0.2)] }, o);
    }
    s.box(X - W + 0.1, Y + 0.4, back + 0.05, X + W - 0.1, Y + ROOM, FRONT - 0.12, { all: null, top: "marsPlank", front: "marsPlank" }, { tint: ink("plank", 0.7), glow: 0.3 });
    const RAIL = 1.75, round = (v) => Math.sqrt(Math.max(0, HOLE * HOLE - v * v)), metal = { tint: ink("steel", 0.85) }, bar = { tint: ink("rose", 0.7) };
    for (let i = -5; i <= 5; i++) s.box(X + i * 0.31 - 0.045, Y + CY - round(i * 0.31) - 0.04, FRONT - 0.1, X + i * 0.31 + 0.045, Y + RAIL, FRONT - 0.02, PAINT, metal);
    s.box(X - round(RAIL - CY) - 0.06, Y + RAIL, FRONT - 0.14, X + round(RAIL - CY) + 0.06, Y + RAIL + 0.13, FRONT + 0.06, PAINT, metal);
    s.box(X - 0.05, Y + RAIL + 0.13, FRONT - 0.12, X + 0.05, Y + CY + HOLE + 0.02, FRONT - 0.04, PAINT, bar);
    s.box(X - round(0.85) - 0.02, Y + CY + 0.8, FRONT - 0.13, X + round(0.85) + 0.02, Y + CY + 0.9, FRONT - 0.05, PAINT, bar);
    // maszt z chorągiewką na czubku, a z boków dwa okrągłe okienka
    s.box(X - 0.06, Y + R - 0.2, Z - 0.06, X + 0.06, Y + R + 1.7, Z + 0.06, PAINT, { tint: ink("steel") });
    for (const side of [-1, 1]) VX.shapes.drum(s, "z", X + side * 3.1, Y + 1.5, 0.4, Z + 2.9, Z + 3.46, { all: "marsPaint", back: null }, { tint: ink("steel", 0.8) });
    for (const side of [-1, 1]) VX.shapes.drum(s, "z", X + side * 3.1, Y + 1.5, 0.26, Z + 3.4, Z + 3.52, { all: "marsGlow", back: null }, { tint: ink("gold", 0.8), glow: 0.8 });
  }

  // Najwyższa platforma: słupki przybite z tyłu do skały niosą girlandę, a między nimi wisi drogowskaz do chrupki
  const POSTS = [25.4, 28.8, 32.4, 35.6], GOAL = [30.6, 2.95];
  function post(s, x, Y) {
    s.box(x - 0.05, Y + 0.1, -0.74, x + 0.05, Y + GOAL[1], -0.64, PAINT, { tint: ink("wood", 0.75) });
    s.box(x - 0.09, Y + GOAL[1], -0.76, x + 0.09, Y + GOAL[1] + 0.1, -0.64, PAINT, { tint: ink("gold"), glow: 0.4 });
  }
  // grot strzałki przy brzegu deski x, od z0 do z1; side = w którą stronę
  function arrow(s, x, y, z0, z1, side) {
    for (let i = 0; i < 6; i++) { const a = x + side * i * 0.08, b = a + side * 0.08;
      s.box(Math.min(a, b), y - 0.48 + i * 0.08, z0, Math.max(a, b), y + 0.48 - i * 0.08, z1, PAINT, { tint: ink("gold", 1), glow: 0.45 }); }
  }
  function goal(s, Y) {
    const [x] = GOAL, W = 1.06, y = Y + 1.62, H = 0.27, z0 = -0.74, z1 = -0.64;
    for (const side of [-0.8, 0.8]) s.box(x + side - 0.04, Y + 0.1, z0, x + side + 0.04, y, z1 - 0.02, PAINT, { tint: ink("wood", 0.7) });
    s.box(x - W - 0.05, y - H - 0.05, z0, x + W, y + H + 0.05, z1 - 0.03, PAINT, { tint: ink("gold", 0.9) }); s.box(x - W, y - H, z0, x + W, y + H, z1 - 0.01, PAINT, { tint: ink("plum") });
    arrow(s, x + W, y, z0, z1 - 0.01, 1); words(s, "CHRUPKI", x, y + 0.155, z1 - 0.012, 0.044, ink("cream"), 0.35);
  }
  // Mały drogowskaz z namalowaną chrupką, bo nie każdy, kto tu gra, umie czytać: [x, z, w którą stronę, jak stromo w górę, jak wysoko]. Jeden stoi przed niską
  // platformą, od której zaczyna się droga na górę, drugi na prawym końcu ścieżki, skąd trzeba zawrócić
  const SIGNS = [[22.3, -1.5, 1, 0.24, 1.42], [46.1, -1.5, -1, 0.42, 1.68]];
  const PUFF = ["....yyyyyy...", "..yyllllyyyy.", ".yylllyyyyyyo", "yyllyyyyyyoyo", "yyyyyyyyoyyoo", "oyyyoyyyyyoo.", ".ooyyyyoooo..", "...oooooo...."], CORN = { y: "corn", l: "cream", o: "brass" };
  const signpost = (side, up, high) => (K) => {
    const { s } = K, W = 0.6, H = 0.34, k = 1 / 16;
    s.box(-0.06, 0, -0.08, 0.06, high, 0, PAINT, { tint: ink("wood", 0.75) });
    K.part(0, high, 0, 0, 0, side * up, () => {
      s.box(-W - 0.05, -H - 0.05, 0, W + 0.05, H + 0.05, 0.07, PAINT, { tint: ink("gold", 0.9) }); s.box(-W, -H, 0, W, H, 0.1, PAINT, { tint: ink("plum") }); arrow(s, side * W, 0, 0, 0.1, side);
      PUFF.forEach((row, j) => { for (let i = 0, e; i < row.length; i = e) { for (e = i + 1; e < row.length && row[e] === row[i]; e++);
        if (CORN[row[i]]) s.box((i - 6.5) * k, (3 - j) * k, 0.1, (e - 6.5) * k, (4 - j) * k, 0.12, FACE, { tint: ink(CORN[row[i]]), glow: 0.4 }); } });
    });
  };

  // stołek z poduszką
  const STOOLS = [[7.7, -4.6, "pink"], [15.8, -4.9, "mint"], [16.5, -5.7, "gold"]];
  function stool({ s }, hue) {
    for (const [x, z] of [[-0.2, 0.16], [0.2, 0.16], [0, -0.2]]) s.box(x - 0.035, -0.02, z - 0.035, x + 0.035, 0.46, z + 0.035, PAINT, { tint: ink("wood", 0.8) });
    disc(s, 0, 0, 0.32, 0.46, 0.54, "marsPaint", { tint: ink("plank") }); disc(s, 0, 0, 0.28, 0.54, 0.64, "marsPaint", { tint: ink(hue, 0.85) });
  }
  // Bałwan z piasku, bo śniegu tu nie ma: trzy kule, szalik, czapeczka i kolba kukurydzy zamiast marchewki. Stoi na prawo od platformy,
  // bo gdy zasłaniała mu nogi, wyglądał jak gość, który na niej stoi
  const SANDMAN = [32.8, -9.1, 0], BALLS = [[0.62, 0.5], [0.45, 1.32], [0.32, 1.92]];                // [promień, wysokość środka]
  function sandman(k, carve) {
    const { s } = k, tiles = [VX.tex.layer("marsRim0")], step = 0.0625;
    for (const [r, h] of BALLS) {
      const n = Math.ceil(r / step) * 2 + 2; carve(k, [-n * step / 2, -0.1, -n * step / 2], [n, Math.ceil((h + r + 0.2) / step), n], step, step,
        (x, z) => { const q = r * r - x * x - z * z; return q > 0 ? [h - Math.sqrt(q), h + Math.sqrt(q)] : null; },
        { skins: [{ tiles }], round: (x, y, z) => [x / r, (y - h) / r, z / r], tint: () => [1.12, 1.1, 1.12], mark: false });
    }
    const [r, h] = BALLS[2], top = h + r - 0.03, neck = h - r + 0.03;
    disc(s, 0, 0, 0.32, neck - 0.07, neck + 0.08, "marsPaint", { tint: ink("mint", 0.85) }); s.box(0.1, neck - 0.42, 0.34, 0.27, neck, 0.42, PAINT, { tint: ink("mint", 0.75) });
    for (const x of [-0.13, 0.13]) s.box(x - 0.045, neck + 0.28, 0.3, x + 0.045, neck + 0.37, 0.36, PAINT, { tint: ink("dark", 0.7) });
    s.box(-0.045, neck + 0.18, 0.3, 0.045, neck + 0.27, 0.58, PAINT, { tint: ink("corn") });
    for (const h of [1.16, 1.4]) s.box(-0.04, h, 0.38, 0.04, h + 0.08, 0.48, PAINT, { tint: ink("dark", 0.7) });
    for (const side of [-1, 1]) stickLine(s, side * 0.4, 1.4, side * 0.95, 1.78, 0.03, ink("wood", 0.7));
    hat(s, 0, top, 0, 0.27, 0.56, 0, "gold");
  }
  // cienki patyk od (x0, y0) do (x1, y1) z krótkich pudełek
  function stickLine(s, x0, y0, x1, y1, t, tint) {
    const n = 5; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; s.box(Math.min(lerp(x0, x1, a), lerp(x0, x1, b)) - 0.01, Math.min(lerp(y0, y1, a), lerp(y0, y1, b)) - t, -t,
      Math.max(lerp(x0, x1, a), lerp(x0, x1, b)) + 0.01, Math.max(lerp(y0, y1, a), lerp(y0, y1, b)) + t, t, PAINT, { tint }); }
  }
  // zgubiona czapeczka: leży na boku w piasku, więc nie udaje kolca. [x, z, obrót, paski]
  const LOST = [[9.4, -1.75, 0.4, 0], [20.8, -2.1, 2.7, 1], [36.6, -1.9, 0.2, 1]];
  const lost = (kind) => ({ s }) => {
    const n = 6; for (let i = 0; i < n; i++) { const r = 0.17 * (1 - i / n) + 0.02; s.box(i * 0.07, 0, -r, (i + 1) * 0.07, r * 2, r, "marsStripe" + kind); }
    s.box(n * 0.07, 0, -0.055, n * 0.07 + 0.1, 0.11, 0.055, "marsPaint", { tint: ink(kind ? "pink" : "mint") });
  };

  // grill: kociołek na trzech nogach, na ruszcie kiełbaski i kukurydza
  const GRILL = [35.1, -4.5, 0];
  function grill({ s }) {
    for (const [x, z] of [[-0.34, 0.2], [0.34, 0.2], [0, -0.3]]) s.box(x - 0.035, 0, z - 0.035, x + 0.035, 0.7, z + 0.035, PAINT, { tint: ink("dark") });
    disc(s, 0, 0, 0.3, 0.6, 0.7, "marsPaint", { tint: ink("red", 0.8) }); disc(s, 0, 0, 0.44, 0.7, 0.98, "marsPaint", { tint: ink("red", 0.95) });
    disc(s, 0, 0, 0.4, 0.98, 1, "marsPaint", { tint: ink("coal"), glow: 0.7 });
    for (let i = 0; i < 6; i++) s.box(-0.4 + i * 0.15, 1.03, -0.34, -0.37 + i * 0.15, 1.05, 0.36, PAINT, { tint: ink("steel") });
    for (const [x, z, hue] of [[-0.24, 0.1, "choco"], [-0.04, 0.16, "choco"], [0.2, 0.08, "corn"], [0.02, -0.12, "corn"]]) s.box(x - 0.13, 1.05, z - 0.045, x + 0.13, 1.14, z + 0.045, PAINT,
      { tint: ink(hue) });
    s.box(0.5, 0.78, -0.24, 1.04, 0.82, 0.24, { all: "marsPlank", back: null }, { tint: ink("plank") }); s.box(0.98, 0, 0.16, 1.02, 0.78, 0.2, PAINT, { tint: ink("dark") });
    s.box(0.62, 0.82, -0.06, 0.74, 1.12, 0.06, PAINT, { tint: ink("red") }); s.box(0.82, 0.82, -0.04, 0.94, 1.06, 0.08, PAINT, { tint: ink("gold") });
  }
  // leżak: płótno w paski na skośnej ramie; z niego najlepiej widać fajerwerki
  const CHAIRS = [[41.3, -4.6, 0.95, 0], [43, -5, 0.8, 1]];
  const chair = (kind) => (K) => {
    const { s } = K, wood = { tint: ink("plank", 0.9) };
    K.part(0, 0.42, 0, 0, 0, 0.62, () => { block(s, -0.72, -0.02, -0.34, 0.72, 0.03, 0.34, "marsStripe" + kind);
      for (const z of [-0.38, 0.36]) s.box(-0.8, -0.06, z, 0.86, 0.02, z + 0.05, PAINT, wood); });
    for (const z of [-0.42, 0.42]) K.part(0.06, 0.34, z, 0, 0, -0.72, () => s.box(-0.62, -0.035, -0.03, 0.62, 0.035, 0.03, PAINT, wood));
  };
  // baza na widnokręgu: trzy kopułki z oknami i antena; goście jeszcze jadą. W barwach dali, bo z góry widać ją tuż nad brzegiem platformy
  // i szara wyglądała jak coś, co na niej stoi
  const BASE = [[24.9, -29, 1.3], [27, -30.2, 0.95], [23, -29.6, 0.75]];
  function base({ s }, r) {
    for (let i = 0; i < 6; i++) { const y0 = i / 6 * r, y1 = (i + 1) / 6 * r;
      disc(s, 0, 0, Math.sqrt(r * r - y0 * y0 * 0.98), y0 - (i ? 0 : 0.5), y1, "marsPaint", { tint: ink("afar", 0.88 + i * 0.05), glow: 0.001 }); }
    for (const x of [-0.5, 0, 0.5]) s.box(x * r - 0.12, r * 0.28, r * 0.9, x * r + 0.12, r * 0.28 + 0.24, r * 1.02, { all: null, front: "marsGlow" }, { tint: ink("gold", 0.72), glow: 0.6 });
    s.box(-0.04, r * 0.9, -0.04, 0.04, r * 1.9, 0.04, PAINT, { tint: ink("afar", 0.8), glow: 0.001 });
  }

  // Przed ścianą, w cieniu: stara sonda, która kiedyś wylądowała i ugrzęzła w piasku, i skalne grzyby
  const PROBE = [20.2, 5.7], HOODOOS = [[5.4, 2.9, 1], [6.5, 3.1, 0.6], [36.9, 3, 1.15]];
  function probe({ s }) {
    const metal = (k) => ({ tint: ink("steel", 0.34 * k) });
    block(s, -0.55, 0.16, -0.42, 0.55, 0.52, 0.42, "marsPanel", metal(1)); s.box(-0.42, 0.52, -0.3, 0.2, 0.62, 0.3, PAINT, metal(1.3));
    s.box(0.5, 0.26, -0.3, 0.56, 0.42, 0.3, { all: null, right: "marsSolar" }, { tint: [0.6, 0.6, 0.6] });
    for (const [x, z] of [[-0.6, 0.42], [0.6, 0.42], [0, -0.5]]) s.box(x - 0.07, -0.45, z - 0.07, x + 0.07, 0.4, z + 0.07, PAINT, metal(0.9));
    s.box(0.24, 0.5, -0.05, 0.32, 0.98, 0.03, PAINT, metal(1)); disc(s, 0.28, 0, 0.36, 0.96, 1.02, "marsPaint", metal(1.5)); disc(s, 0.28, 0, 0.22, 0.92, 0.96, "marsPaint", metal(1.1));
    s.box(0.26, 1.02, -0.02, 0.3, 1.24, 0.02, PAINT, metal(1.6));
    s.box(-0.34, 0.3, 0.42, -0.2, 0.42, 0.45, { all: null, front: "marsGlow" }, { tint: ink("red", 0.5), glow: 0.4 });
  }
  // skalny grzyb: miękką nogę wiatr zjadł, twardy kapelusz został
  function hoodoo({ s }) {
    for (const [x, r, y0, y1, name, k] of [[0, 0.34, -0.1, 0.12, "shade", 0.8], [0.02, 0.17, 0.12, 0.34, "wine", 0.7], [0, 0.14, 0.34, 0.52, "wine", 0.95], [-0.04, 0.42, 0.52, 0.68, "wine", 1.05],
      [-0.08, 0.28, 0.68, 0.78, "wine", 1.35]]) disc(s, x, 0, r, y0, y1, "marsLedge" + (y0 > 0.5 ? 0 : 1), { tint: rock(name, k) });
  }

// słup z latarnią do girland
  function pole({ s }, high, hue) {
    s.box(-0.07, -0.3, -0.07, 0.07, high, 0.07, PAINT, { tint: ink("wood", 0.8) }); s.box(-0.2, -0.3, -0.2, 0.2, 0.12, 0.2, { all: "marsLedge0", back: null }, { tint: rock("brick") });
    bulb(s, 0, high + 0.34, 0, 2, hue);
  }
  // Girlandy: [skąd, dokąd, zwis, co ile klocków lampka, wielkość lampki, rzeczy, do których są przywiązane]; punkty [x, y nad ścieżką, z]
  const POLES = [[7.4, -8.6, 2.75, "gold"], [18.6, -8.2, 2.7, "pink"], [34.3, -8.6, 2.75, "mint"], [48.4, -8.2, 2.8, "gold"]];
  const CHAINS = [
    [[5.9, 5.6, -17.2], [10.1, 6.7, -12.6], 0.9, 0.55, 1.3, ["tower", "stage"]], [[18.3, 6.7, -12.6], [18.6, 2.7, -8.2], 0.5, 0.62, 1.2, ["stage", "pole1"]],
    [[7.4, 2.75, -8.6], [18.6, 2.7, -8.2], 0.85, 0.55, 1.2, ["pole0", "pole1"]], [[34.3, 2.75, -8.6], [48.4, 2.8, -8.2], 0.9, 0.55, 1.2, ["pole2", "pole3"]],
    ...POSTS.slice(1).map((x, i) => [[POSTS[i], 7.9, -0.69], [x, 7.9, -0.69], 0.4, 0.46, 0.85, null]),
  ];
  // Baloniki na sznurkach: [gdzie są przywiązane, [o ile w bok, jak wysoko, o ile w głąb, barwa, wielkość]…]; kołyszą się u góry, u dołu stoją w miejscu
  const BALLOONS = [
    [[8.62, 0.74, -5], [[-0.62, 3.5, -0.2, "pink", 1.05], [0.1, 4.05, -0.3, "gold", 1], [0.62, 3.4, -0.1, "mint", 0.92]]],
    [[39.57, 2.3, -7.1], [[-0.36, 5.1, -0.2, "violet", 1], [0.42, 4.7, -0.1, "gold", 0.95]]],
  ];
  function balloons(b, [[x, y, z], list], F) {
    const paper = VX.tex.layer("marsPaint"),
      flat = (x0, y0, x1, y1, z1, tint, w0, w1) => b.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0.35, 0.93], [[0, 0], [0.4, 0], [0.4, 0.4], [0, 0.4]], paper,
        { tint, wave: [w0, w0, w1, w1] });
    for (const [dx, high, dz, hue, k] of list) {
      const X = x + dx, Y = F + high, Z = z + dz, n = 7, W = 3.2;
      for (let i = 0; i < n; i++) {                                                                  // sznurek: prawie prosto w górę, u dołu zbiega się w jeden węzeł
        const at = (q) => [lerp(x, X, q ** 0.7), lerp(F + y, Y - 0.36 * k, q), lerp(z, Z, q)], p = at(i / n), q = at((i + 1) / n), T = 0.014, w0 = W * (i / n) ** 2, w1 = W * ((i + 1) / n) ** 2;
        b.quad([[p[0] - T, p[1], p[2]], [p[0] + T, p[1], p[2]], [q[0] + T, q[1], q[2]], [q[0] - T, q[1], q[2]]], [0, 0.3, 0.95], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], paper,
          { tint: ink("cream", 0.7), wave: [w0, w0, w1, w1] });
      }
      // owal z rzędów coraz szerszych i znów węższych, z odblaskiem z lewej góry
      const rows = [0.13, 0.22, 0.28, 0.31, 0.32, 0.31, 0.27, 0.2];
      rows.forEach((r, i) => { const y0 = Y + (i - 4) * 0.095 * k; flat(X - r * k, y0, X + r * k, y0 + 0.095 * k, Z, ink(hue, 0.62 + i * 0.055), W, W); });
      flat(X - 0.05 * k, Y - 0.44 * k, X + 0.05 * k, Y - 0.38 * k, Z, ink(hue, 0.6), W, W); flat(X - 0.2 * k, Y + 0.06 * k, X - 0.1 * k, Y + 0.2 * k, Z + 0.01, ink("milk", 0.95), W, W);
    }
  }
  // Chorągiew z drzewcem w (x, y nad ścieżką, z): złota gwiazda na śliwkowym tle; faluje tym mocniej, im dalej od drzewca
  const FLAGS = [[DOME[0] + 0.06, 6.45, DOME[1], 1.5, 0.9]];
  function flag(b, [x, y, z, w, h], F) {
    const many = 8, tile = VX.tex.layer("marsFlag"), at = (q) => -0.12 * q * q;
    for (let i = 0; i < many; i++) {
      const u = i / many, v = (i + 1) / many, x0 = x + u * w, x1 = x + v * w, y0 = F + y + at(u), y1 = F + y + at(v);
      b.quad([[x0, y0, z], [x1, y1, z], [x1, y1 + h, z], [x0, y0 + h, z]], [0, 0.3, 0.95], [[u, 0], [v, 0], [v, 1], [u, 1]], tile, { wave: [u * 3, v * 3, v * 3, u * 3] });
    }
  }
  function chain(b, [ax, ay, az], [bx, by, bz], sag, every, size, F) {
    const long = Math.hypot(bx - ax, by - ay, bz - az), many = Math.max(3, Math.round(long / every)), fine = many * 2,
      spot = (q) => [lerp(ax, bx, q), F + lerp(ay, by, q) - sag * 4 * q * (1 - q), lerp(az, bz, q), Math.sin(Math.PI * q) * 0.9], out = [];
    const layer = VX.tex.layer("marsPaint"), glow = VX.tex.layer("marsGlow"), T = 0.022, night = ink("night");
    for (let i = 0; i < fine; i++) {
      const p = spot(i / fine), q = spot((i + 1) / fine);
      b.quad([[p[0], p[1] - T, p[2]], [q[0], q[1] - T, q[2]], [q[0], q[1] + T, q[2]], [p[0], p[1] + T, p[2]]], [0, 0.4, 0.9], [[0, 0], [0.2, 0], [0.2, 0.05], [0, 0.05]], layer,
        { tint: night, wave: [p[3], q[3], q[3], p[3]] });
    }
    for (let i = 0; i < many; i++) {
      const [x, y, z, w] = spot((i + 0.5) / many), hue = LAMPS[i % 4], r = 2.5 * PX * size, h = 5.5 * PX * size, wave = [w, w, w, w];
      const flat = (x0, y0, x1, y1, dz, tile, tint, lit) => b.quad([[x0, y0, z + dz], [x1, y0, z + dz], [x1, y1, z + dz], [x0, y1, z + dz]], [0, 0.3, 0.9],
        [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], tile, { tint, wave, sun: lit ? [1.9, 1.9, 1.9, 1.9] : undefined });
      flat(x - r * 0.55, y - 2 * PX * size, x + r * 0.55, y + PX, 0.03, layer, ink("dark")); flat(x - r, y - 2 * PX * size - h, x + r, y - 2 * PX * size, 0.03, glow, ink(hue, 0.75), true);
      flat(x - r * 0.4, y - 2 * PX * size - h * 0.8, x + r * 0.2, y - 3 * PX * size, 0.035, glow, ink("cream", 0.8), true);
      out.push([x, y - h * 0.6, z, hue]);
    }
    return out;
  }

  // ==========================================================================
  //  Niebo: śliwka u góry, karmel przy horyzoncie, małe białe słońce w niebieskiej poświacie, dwa księżyce
  // ==========================================================================
  const SKY = ["#fcc98e", "#f6ae74", "#e98f68", "#d4736a", "#b85c6e", "#974a70", "#74396c", "#542c62", "#3c2154", "#2c1946"];
  // uShow: siła fajerwerków; uHole = [x, y] czarnej dziury w stopniach na niebie i jej siła (przerywnik)
  const sky = `
const vec2 SUN = vec2( -0.66, 3.2 );
uniform float uShow;
uniform vec3 uHole;
// Cichy fajerwerk nr i: wspina się iskierka, a potem rozkwita wieniec albo dmuchawiec z kropek, opada i gaśnie
vec3 burst( vec2 p, float i, vec3 col ) {
  float every = 8.0 + i * 1.7, t = uTime + i * 3.3, n = floor( t / every ), q = t - n * every; vec2 seed = vec2( n * 7.0 + i, i * 31.0 + 5.0 );
  vec2 top = vec2( ( chance( seed ) * 1.7 - 0.8 ) * vHalf.x, 3.4 + 1.7 * chance( seed + 3.0 ) ), d = p - top; float kind = chance( seed + 9.0 );
  vec3 a = kind < 0.34 ? pink : kind < 0.67 ? mint : violet, b = kind < 0.34 ? white : kind < 0.67 ? pale : pink;
  if ( q < 1.4 ) { float up = 1.0 - pow( 1.0 - q / 1.4, 2.0 ), y = mix( -2.6, 0.0, up ); return abs( d.x ) < 0.07 && d.y < y && d.y > y - 0.5 * ( 1.0 - up ) - 0.08 ? mix( col, pale, 0.8 ) : col; }
  q -= 1.4; float grow = 1.0 - exp( -2.4 * q ), life = 1.0 - q / 4.2, size = 0.95 + 0.6 * chance( seed + 5.0 ); if ( life <= 0.0 || abs( d.x ) > 2.4 || d.y > 2.4 || d.y < -3.2 ) return col;
  d.y += 0.16 * q * q * ( 0.5 + grow * 0.5 );
  float far = length( d ), turn = atan( d.y, d.x ) / 6.2831853 + 0.5, soft = max( 0.0, 1.0 - far / 2.3 ); col += a * floor( soft * soft * life * 5.0 + grid( floor( p / 0.11 ) ) ) * 0.028;
  for ( int k = 0; k < 3; k ++ ) {
    float ring = float( k ), many = kind < 0.5 ? 14.0 - ring * 4.0 : 11.0 - ring * 2.0, r = size * grow * ( 1.0 - ring * ( kind < 0.5 ? 0.42 : 0.27 ) ), s = floor( turn * many + ring * 0.5 ),
      at = ( s + 0.5 - ring * 0.5 ) / many * 6.2831853 - 3.14159265;
    float dot2 = distance( d, vec2( cos( at ), sin( at ) ) * r ), wide = 0.17 * ( 0.45 + 0.55 * life ) * ( kind < 0.5 ? 1.0 : 0.8 );
    if ( dot2 < wide && chance( vec2( s, ring + seed.x ) ) < life * 1.7 ) col = mix( col, mod( s, 2.0 ) < 0.5 ? a : b, min( 1.0, life * 1.8 ) );
  }
  return col;
}
// księżyc: tarcza r oświetlona z lewej, od strony słońca
vec3 moon( vec2 d, float r, vec3 col ) {
  float a = length( d ); if ( a > r ) return col;
  float lit = -d.x / r * 0.8 - d.y / r * 0.3 + sqrt( max( 0.0, 1.0 - a * a / r / r ) ) * 0.55; vec3 c = lit > 0.75 ? white : lit > 0.3 ? cream : lit > -0.05 ? rose : dusk;
  vec2 h = abs( d - vec2( -0.22, 0.2 ) * r ), g = abs( d - vec2( 0.12, -0.34 ) * r ); return max( h.x, h.y ) < 0.18 * r || max( g.x, g.y ) < 0.13 * r ? mix( c, dusk, 0.4 ) : c;
}
vec3 sky( vec2 p, vec2 c ) {
  // gwiazdy krążą wokół czarnej dziury tym szybciej, im bliżej niej są
  float pull = uHole.z, r = 1.0; vec2 q = p - uHole.xy, C = c;
  if ( pull > 0.0 ) { r = length( q ); float a = pull * ( 9.0 / ( 1.5 + r * 0.35 ) + uTime * 0.3 ); C = floor( ( uHole.xy + mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * q ) / 0.11 ); }
  // pył leży długimi smugami, które wolno płyną
  float dust = noise( p * vec2( 0.07, 0.55 ) + vec2( uTime * 0.018, 3.0 ) ) * 0.6 + noise( p * vec2( 0.2, 1.3 ) - vec2( uTime * 0.03, 0.0 ) ) * 0.4;
  vec3 col = ramp( p.y * 1.02 - 0.2 + ( dust - 0.5 ) * 1.5, c, 0.4 );
  float star = stars( c, 0.9935 ) * smoothstep( 3.8, 6.5, p.y ); col = mix( col, white, star );
  col = moon( p - vec2( vHalf.x * 0.18, 5.55 ), 0.5, col ); col = moon( p - vec2( vHalf.x * 0.33, 4.55 ), 0.26, col );
  vec2 s = p - vec2( SUN.x * vHalf.x, SUN.y ); float d = length( s ), blue = 1.0 - d / 4.4;
  if ( blue > 0.0 ) { float l = floor( blue * blue * 7.0 + grid( c ) ) / 7.0; col = mix( col, blue > 0.8 ? pale : cold, min( 1.0, l * 1.15 ) ); }
  if ( d < 0.4 ) col = white; else if ( d < 0.54 ) col = pale;
  if ( uShow > 0.0 ) { vec3 lit = col; for ( int i = 0; i < 3; i ++ ) lit = burst( p, float( i ), lit ); col = mix( col, lit, uShow ); }
  if ( pull > 0.0 ) {                                                                                // niebo ciemnieje, a pył zwija się w dwa ramiona spirali
    float turn = atan( q.y, q.x ), s = log( r + 0.6 ), arm = 0.5 + 0.5 * sin( turn * 2.0 + s * 5.2 - uTime * 2.4 ), fine = 0.5 + 0.5 * sin( turn * 5.0 + s * 8.0 - uTime * 3.4 );
    float v = floor( arm * ( 0.35 + 0.65 * fine ) * exp( -r * 0.05 ) * 5.0 + grid( c ) ) / 5.0; vec3 dark = mix( night, mix( dusk, rose, v ), v * 0.6 );
    dark = mix( dark, white, stars( C, 0.985 ) ); col *= mix( vec3( 1.0 ), vec3( 0.6, 0.38, 0.85 ), min( 1.0, pull * 4.0 ) );      // pomarańcz ciemnieje przez fiolet, a nie przez oliwkę
    col = mix( col, dark, min( 1.0, pull * mix( 4.0, 1.4, smoothstep( -5.0, 9.0, p.y ) ) ) );      // noc wstaje od dołu, bo tam właśnie rozsypuje się pustynia
  }
  return col;
}`;

  // ==========================================================================
  //  Kolce, światła i życie
  // ==========================================================================
  // Pułapka: ktoś przejechał latarnię. Zgnieciony klosz, potłuczone szkło, a z podstawy sterczą te same stalowe zęby co wszędzie
  function crushed(b, { n, W, TOP, tooth, brick }) {
    const step = N / 3, ROW = 7.6, skin = (name) => ({ all: name, bottom: null }), put = (box, hue, k, name = "marsPaint") => brick(box, skin(name), { tint: ink(hue, k), ao: [1, 0.62] });
    // rama klosza
    for (const z of [-13.4, 10.6]) put([0, 0, z, W, 4, z + 2.8], "dark", 1.25);
    for (const [x, h] of [[-1, 4.8], [W / 2 - 1.3, 4.2], [W - 1.8, 4.8]]) put([x, 0, -13.4, x + 2.8, h, 13.6], "dark", 1.45);
    put([1.8, 0, -10.6, W / 2 - 1.3, 2.7, 10.6], "gold", 0.95); put([W / 2 + 1.5, 0, -10.6, W - 1.8, 2.1, 10.6], "glassy", 0.5);      // jedna szyba jeszcze świeci, druga już nie
    put([-5.4, 0, -7.4, -1, 3.4, 7.4], "steel", 0.55); put([-8, 0, -4, -5.4, 2.2, 4], "steel", 0.7);      // daszek
    put([W + 1, 0, -2.4, W + 6.4, 3.2, 2.4], "wood", 0.8); put([W + 6.4, 0, -1.2, W + 9.6, 3, 3.6], "wood", 0.95);      // złamany słup
    for (const [x, z, hue] of [[-3.4, 12, "glassy"], [W * 0.36, 14.4, "gold"], [W + 3, 8, "glassy"]]) put([x, 0, z, x + 3.2, 1.3, z + 2.6], hue, 0.9);
    const one = (x, z) => {
      const top = TOP - hash(Math.round(x), Math.round(z), n) * 1.1;
      put([x - 3.2, 2, z - 3.2, x + 3.2, 5.4, z + 3.2], "steel", 0.8); tooth(x, 5, z, top);
    };
    for (let i = 1; i < n * 3; i++) one(i * step, -ROW); for (let i = 0; i < n * 3; i++) one((i + 0.5) * step, ROW);
  }

  // ---------- kukiełki: wszystko, co się rusza, to jedno rysowanie ----------
  // Części są opisane w klockach (korzeń ma skalę 1), a rysunki z pikseli w pikselach (skala PX)
  const THINGS = VX.puppet("marsThings", LAND), part = (at, parent, draw) => ({ at, parent, draw });
  const stick = (b, x0, y0, x1, y1, t, tint, glow = 0) => b.box(x0, y0, -t, x1, y1, t, PAINT, { tint, glow });
  // patyczak, 1.5 klocka wzrostu; nogi i ręce to pojedyncze kreski
  const LEG = 0.56;
  function folk(hue, k, kind, bow, arms = () => {}) {
    const tint = ink(hue, k), T = 0.045;
    return {
      hips: part([0, LEG, 0], null, (b) => stick(b, -T, LEG - 0.04, T, 1.04, T, tint)),
      head: part([0, 1.03, 0], "hips", (b) => {
        b.box(-0.16, 1.07, -0.1, 0.16, 1.33, 0.1, PAINT, { tint }); b.box(-0.11, 1.02, -0.09, 0.11, 1.38, 0.09, PAINT, { tint });
        for (let i = 0; i < 4; i++) b.box(-0.13 + i * 0.034, 1.36 + i * 0.075, -0.08, 0.13 - i * 0.034, 1.44 + i * 0.075, 0.08, { all: "marsStripe" + kind, back: null }, { tint: [k, k, k] });
        b.box(-0.05, 1.65, -0.05, 0.05, 1.73, 0.05, PAINT, { tint: ink(bow, k) });
      }),
      left: part([-0.03, 0.97, 0], "hips", (b) => { stick(b, -0.03 - T, 0.56, -0.03 + T, 0.99, T, tint); arms(b, -1); }),
        right: part([0.03, 0.97, 0], "hips", (b) => { stick(b, 0.03 - T, 0.56, 0.03 + T, 0.99, T, tint); arms(b, 1); }),
      foot0: part([-0.03, LEG, 0], "hips", (b) => stick(b, -0.03 - T, 0, -0.03 + T, LEG + 0.02, T, tint)),
        foot1: part([0.03, LEG, 0], "hips", (b) => stick(b, 0.03 - T, 0, 0.03 + T, LEG + 0.02, T, tint)),
    };
  }
  // obrazek z klocków: rows = wiersze znaków, inks = { znak: barwa }, (x, y) = lewy górny róg
  const pixels = (b, rows, inks, x, y, z, deep, o) => rows.forEach((row, j) => {
    for (let i = 0, e; i < row.length; i = e) { for (e = i + 1; e < row.length && row[e] === row[i]; e++);
      if (inks[row[i]]) b.box(x + i, y - j - 1, z, x + e, y - j, z + deep, PAINT, { tint: ink(inks[row[i]]), ...o }); }
  });
  const SKIN = { g: "green", m: "moss", w: "milk", k: "black", o: "pink", f: "fur", s: "snout", p: "pink", c: "cream", y: "gold", n: "night", v: "violet", t: "mint" };
  const MARTIAN = {
    body: part([0, 0, 0], null, (b) => { pixels(b, ["..gggg...", ".gggggg..", ".ggmggggg", ".ggmmmgg.", ".gggggggg", "..ggg.ggg"], SKIN, -5, 6, 0, 2); }),
    head: part([0, 5, 0], "body", (b) => {
      pixels(b, ["..o....o..", "..m....m..", "...m..m...", ".gggggggg.", "gggggwwgww", "gggggwkgwk", "gggggggggg", ".gggggmmg.", "..gggggg.."], SKIN, -5, 14, 0.6, 3); }),
  };
  // telewizor: trzy programy na zmianę
  const TELLY = { screen: { at: [0, 0, 0], parent: null, looks: Object.fromEntries([
    ["band", ["nnnnnnnnnnnnnn", "nnynnnnnnnynnn", "nyyynnnnnyyynn", "nnynnnnnnnynnn", "nvvvnnnnnvvvnn", "nnvnnnpnnnvnnn", "nnvnnpppnnvnnn", "nvnvnnpnnvnvnn", "pppppppppppppp", "vvvvvvvvvvvvvv"]],
    ["note", ["tttttttttttttt", "ttttttwwwwwttt", "ttttttwtttwttt", "ttttttwtttwttt", "ttttttwtttwttt", "ttttttwtttwttt", "ttttwwwtwwwttt", "ttttwwwtwwwttt", "tttttttttttttt", "tttttttttttttt"]],
    ["sky", ["nnnnnnnnnnnnnn", "nnnnpnpnpnnnnn", "nnnnnnnnnnnnnn", "nnpnncwcnnpnnn", "nnnnnwwwnnnnnn", "nnpnncwcnnpnnn", "nnnnnnnnnnnnnn", "nnnnpnpnpnnnnn", "nnnnnnnnnnnnnn", "vvvvvvvvvvvvvv"]],
  ].map(([name, rows]) => [name, (b) => pixels(b, rows, SKIN, 0, 10, 0, 0.6, { glow: 0.8 })])) } };
  const SLEEPER = {
    body: part([0, 0, 0], null, (b) => {
      pixels(b, ["......fffffff.....", "....fffffffffff...", "..ffffffffffffff..", ".fffffffffffffffff", ".ffffffffffffffff.", "..ffffffffffffff.."], SKIN, -9, 6, 0, 3); }),
    head: part([-6, 2, 0], "body", (b) => {
      pixels(b, ["......pp...", "....pppppc.", "...ppppppcc", "..ccccccc..", ".fffffff...", ".ffkkfff...", "sffffff....", ".sffff....."], SKIN, -15, 8, 0.6, 4); }),
  };
  const SNORE = { z: part([0, 0, 0], null, (b) => pixels(b, ["cccc", "..c.", ".c..", "cccc"], SKIN, -2, 4, 0, 0.8, { glow: 0.4 })) };
  // żuczek z latarenką; idzie w prawo (+x)
  const BEETLE = {
    body: part([0, 0, 0], null, (b) => { pixels(b, ["..vvvv...", ".vvvvvv..", "vvvvvvvkk", ".kkkkkkk."], SKIN, -5, 7, -2, 4); }),
      lamp: part([4, 8, 0], "body", (b) => { b.box(3.6, 5, -0.4, 4.4, 9, 0.4, PAINT, { tint: ink("black") }); b.box(4.4, 6, -1, 6.6, 8.4, 1, PAINT, { tint: ink("gold"), glow: 0.9 }); }),
    ...Object.fromEntries([-3, 0, 3].map((x, i) => ["leg" + i, part([x, 3, 0], "body", (b) => b.box(x - 0.5, 0, 2, x + 0.5, 3.4, 2.8, PAINT, { tint: ink("black") }))])),
  };
  // wskazówki; środek tarczy w (0, 0, 0)
  const HANDS = {
    hour: part([0, 0, 0], null, (b) => { stick(b, -0.075, -0.16, 0.075, 0.42, 0.02, ink("plum")); stick(b, -0.045, 0.42, 0.045, 0.54, 0.02, ink("plum")); }),
    minute: part([0, 0, 0.05], null, (b) => b.box(-0.045, -0.2, 0.04, 0.045, 0.86, 0.07, PAINT, { tint: ink("plum") })),
    second: part([0, 0, 0.09], null, (b) => { b.box(-0.018, -0.26, 0.08, 0.018, 0.9, 0.1, PAINT, { tint: ink("pink") }); b.box(-0.09, -0.09, 0.08, 0.09, 0.09, 0.12, PAINT, { tint: ink("pink") });
      }),
  };
  // głowa łazika na maszcie, w czapeczce, z rozwijaną trąbką
  const FACE_ON = {
    head: part([0, 0, 0], null, (b) => {
      b.box(-0.42, 0, -0.24, 0.42, 0.51, 0.24, { all: "marsPaint" }, { tint: ink("cream", 0.95) }); b.box(-0.46, 0.4, -0.27, 0.46, 0.53, 0.27, { all: "marsPaint" }, { tint: ink("tin", 0.9) });
      for (const [x, r] of [[-0.2, 0.15], [0.2, 0.11]]) { b.box(x - r, 0.23 - r, 0.24, x + r, 0.23 + r, 0.31, PAINT, { tint: ink("night") });
        b.box(x - r * 0.6, 0.23 - r * 0.1, 0.31, x, 0.23 + r * 0.6, 0.32, PAINT, { tint: ink("glassy"), glow: 0.5 }); }
      hat(b, 0, 0.53, 0, 0.26, 0.6, 1, "pink");
    }),
    horn: part([0.36, 0.1, 0.24], "head",
      (b) => { for (let i = 0; i < 5; i++) b.box(0.36 + i * 0.12, 0.04, 0.2, 0.48 + i * 0.12, 0.14, 0.28, { all: "marsPaint" }, { tint: ink(i & 1 ? "cream" : "pink") }); }),
  };
  // lampion z papieru: leci w górę za sceną i wydmami
  const LANTERN = { paper: part([0, 0, 0], null, (b) => {
    for (const [r, y0, y1, hue, k, glow] of [[0.13, 0, 0.05, "wood", 0.8, 0], [0.17, 0.05, 0.2, "corn", 0.85, 0.95], [0.21, 0.2, 0.38, "gold", 0.8, 0.8], [0.19, 0.38, 0.5, "coal", 0.85, 0.55],
      [0.12, 0.5, 0.56, "coal", 0.6, 0.3]])
      b.box(-r, y0, -r, r, y1, r, PAINT, { tint: ink(hue, k), glow });
  }) };
  const GLITTER = { ball: part([0, 0, 0], null, (b) => {
    for (const [r, h] of [[0.34, 0.14], [0.28, 0.24], [0.16, 0.32]]) for (const [a, c] of [[1, 0.42], [0.8, 0.8], [0.42, 1]]) b.box(-r * a, -h, -r * c, r * a, h, r * c, { all: "marsPanel" },
      { tint: ink("glassy", 1.1), glow: 0.35 });
  }) };

  // ---------- światło lampek i sypiący się piasek na przedniej ścianie ----------
  // Film tuż przed płaskorzeźbą mnoży to, co jest za nim (wynik = 2 × film × skała), więc biel 0.5 niczego nie zmienia
  function film(env, F, uShow) {
    const color = (hex) => new THREE.Color().setHex(parseInt(hex.slice(1), 16), THREE.LinearSRGBColorSpace);      // barwy mnożą się tak, jak je widać
    const mat = env.own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime, uShow, uTints: { value: ["#ffb040", "#ff5aa0", "#58e8b8", "#ffd8a0"].map(color) } },
      ...VX.TINTING,
      vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: `
varying vec2 vAt;
uniform float uTime, uShow;
uniform vec3 uTints[ 4 ];
void main() {
  vec2 p = ( floor( vAt * 32.0 ) + 0.5 ) / 32.0; vec3 col = vec3( 1.0 );
  // plamy kolorowego światła kołyszą się razem z lampkami i powoli jaśnieją i bledną
  for ( int i = 0; i < 4; i ++ ) {
    float k = float( i ), shift = k * 3.1 + 1.7 * sin( uTime * ( 0.13 + k * 0.021 ) + k * 1.9 ), cell = floor( ( p.x - shift ) / 11.0 ),
      beat = 0.55 + 0.45 * sin( uTime * ( 0.35 + k * 0.05 ) + cell * 2.4 + k );
    vec2 d = ( p - vec2( ( cell + 0.5 ) * 11.0 + shift, ${F.toFixed(1)} - 1.1 - 0.35 * k + 0.4 * sin( uTime * 0.21 + cell + k ) ) ) * vec2( 0.42, 0.66 );
    col += uTints[ i ] * floor( max( 0.0, 1.0 - dot( d, d ) ) * beat * 6.0 + 0.5 ) / 6.0 * 0.2;
  }
  gl_FragColor = vec4( mix( vec3( 1.0 ), col, uShow ) * 0.5, 1.0 );
}` }));
    // strużki piasku: co jakiś czas z brzegu ścieżki sypią się ziarenka
    const grains = env.own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime, uInk: { value: [C.sand[1], C.sand[3], C.sand[5]].map((q) => new THREE.Color(...q.map((v) => v / 255))) } },
      vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: `
varying vec2 vAt;
uniform float uTime;
uniform vec3 uInk[ 3 ];
float lot( vec2 c ) { uvec2 h = uvec2( ivec2( c ) + 32768 ) * uvec2( 1597334677u, 3812015801u ); uint q = ( h.x ^ h.y ) * 1597334677u; q ^= q >> 15u; q *= 2246822519u;
  return float( q >> 8u ) / 16777216.0; }
void main() {
  vec2 c = floor( vAt * 32.0 ); float lane = floor( c.x / 38.0 ), own = lot( vec2( lane, 3.0 ) ), turn = uTime * ( 0.045 + own * 0.03 ) + own * 17.0, q = fract( turn );
  float at = lane * 38.0 + 10.0 + floor( 18.0 * lot( vec2( lane, floor( turn ) ) ) ), off = abs( c.x - at ), deep = ${F.toFixed(1)} - ( c.y + 0.5 ) / 32.0;
  if ( own < 0.25 || q > 0.5 || off > deep * 1.7 ) discard;
  // z brzegu spływa cienka nitka, niżej rozsypuje się na ziarenka; najpierw spada jej początek, na końcu to, co zostało
  float grain = lot( vec2( c.x, floor( ( c.y + floor( uTime * 48.0 ) ) / 2.0 ) ) ), thick = ( 1.05 - deep * 0.42 ) * ( off < 0.5 ? 1.0 : 0.4 );
  if ( deep > q * 60.0 || deep < ( q - 0.42 ) * 40.0 || grain > thick ) discard;
  gl_FragColor = vec4( uInk[ int( grain * 47.0 ) % 3 ], 1.0 );
}` }));
    return [["mars light on the wall", mat, 0.742, 0], ["mars falling sand", grains, 0.75, 1.2]].map(([name, material, z, low]) => {
      const g = env.own(new THREE.BufferGeometry()), x0 = -5, x1 = env.world.cols + 5, y1 = F - 0.32;
      g.setAttribute("position", new THREE.Float32BufferAttribute([x0, low, z, x1, low, z, x1, y1, z, x0, y1, z], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const mesh = new THREE.Mesh(g, material); mesh.name = name; mesh.renderOrder = 1; env.scene.add(mesh); return mesh;
    });
  }

  // ==========================================================================
  //  Koniec Marsa: co się wtedy dzieje z pustynią
  // ==========================================================================
  // Krok przerywnika `boom`, w którym skorupa się rozpada: huk słychać od kroku 0, najpierw widać do niego szczeliny. Pole burst krainy, bo czyta je też mars-cast.js
  const BURST = 12;
  // Na koniec lampy gasną po kilka naraz: uOut = jaka ich część już nie świeci. Tej samej reguły słucha pękająca skorupa w mars-cast.js.
  const uOut = { value: 0 }, DARKEN = `
  if ( uOut > 0.0 && block.z > 1.05 ) {
    float lot = fract( sin( floor( position.x * 0.45 ) * 12.9898 + floor( position.z * 0.2 ) * 78.233 ) * 43758.5453 );
    if ( lot < uOut ) { vBlock.z = 0.5; vColor.rgb *= 0.3; }
  }`;
  VX.theme(LAND, {
    light: { sun: [-0.66, 0.62, 0.52], sunColor: "#ffd2a6", sunPower: 2.9, sky: "#a98be2", ground: "#8a4656", ambient: 1.8, haze: "#c07c92", hazeFrom: 8, hazeTo: 135 },
    ground, spikes: crushed, burst: BURST, lamps: { uOut, code: DARKEN },
    matter: { top: ["marsRim0", "marsTop0"], body: ["marsWall_1_0", "marsWall_2_5"], deep: ["marsWall_4_0"], dust: [0.76, 0.46, 0.26],      // kurz spod butów w barwie piasku
      hurt: ["#ffffff", "#ffd13a", "#4fe0c0", "#ff7ab8"] },      // przy trafieniu sypie się konfetti
  });

  // Siatka pustyni jest jedna, ale każdy jej róg zna numer swojego kawałka, a po wybuchu karta graficzna przesuwa go macierzą tego kawałka (uPieces). Nr 0 zostaje.
  //   plate   płyta placu: unosi się, przechyla i kołysze; płyty pękają wzdłuż CRACKS (x)
  //   thing   rzecz: podskakuje i chwieje się na swojej płycie
  //   flung   stało na ścieżce albo na platformie, więc odlatuje, koziołkując
  //   rope    girlanda: idzie za dwiema rzeczami, do których jest przywiązana
  //   free    baloniki: sznurek puścił, lecą w górę
  //   fall    ziemia przed ścianą: spada w otchłań
  const CRACKS = [17, 34, 40], uLoose = { value: 0 }, uPieces = { value: null }, plateAt = (x) => CRACKS.filter((c) => x > c).length;
  // płyty po kolei od lewej: [x, wokół którego się przechyla, o ile odsuwa się w bok, unosi, podnosi przodem, przechyla w lewo]
  const PLATES = [[11, -0.5, 0.35, 0.02, 0.05], [25.5, -0.15, 0.7, 0.05, -0.04], [37, 0.2, 1.1, 0.08, 0.08], [44, 0.6, 0.5, 0.04, -0.05]];
  function breakup() {
    const list = [null], ids = {}, M = uPieces.value = [new THREE.Matrix4()], turn = new THREE.Euler(), a = new THREE.Vector3(), b = new THREE.Vector3(), spin = new THREE.Quaternion();
    // kawałek nr i obrócony wokół punktu at i przesunięty o (dx, dy, dz)
    function pose(i, at, dx, dy, dz, rx, ry, rz) { a.copy(at).applyMatrix4(M[i].makeRotationFromEuler(turn.set(rx, ry, rz))); M[i].setPosition(at.x + dx - a.x, at.y + dy - a.y, at.z + dz - a.z); }
    // skok i dwa coraz mniejsze odbicia, 0..1
    const hop = (t) => { for (let i = 0, long = 26, high = 1; i < 3; i++, long *= 0.6, high *= 0.3) { if (t < long) return t > 0 ? 4 * high * t / long * (1 - t / long) : 0; t -= long; } return 0; };
    // Numer kawałka o nazwie key, który obraca się wokół (x, y, z). Pustynia rysuje się dwa razy (patrz VX.scenery), więc za drugim razem kawałek już jest
    function piece(key, kind, [x, y, z], more = {}) {
      if (!ids[key]) { ids[key] = list.length; list.push({ kind, at: new THREE.Vector3(x, y, z), on: 0, ...more }); M.push(new THREE.Matrix4()); }
      return ids[key];
    }
    const plates = PLATES.map((plate, i) => piece("plate" + i, "plate", [plate[0], 0, -13], { plate }));
    // Ustawia wszystkie kawałki. T = kroki od wybuchu w punkcie (x, y)
    function move(T, x, y) {
      uLoose.value = T > 0 ? 1 : 0; if (T <= 0) return;
      const go = 1 - Math.exp(-T * 0.05);
      for (let i = 1; i < list.length; i++) {
        const q = list[i], { at } = q, r = hash(i, 91), sway = Math.sin(T * 0.055 + i * 2.1) * go;
        if (q.kind === "plate") { const [, aside, up, front, left] = q.plate; pose(i, at, aside * go, up * go + 0.12 * sway, 0.5 * go, -front * go, 0, left * go + 0.008 * sway); }
        else if (q.kind === "thing") {
          const t = Math.max(0, T - r * 7), lean = q.lean === undefined ? 1 : q.lean, side = i & 1 ? 1 : -1, shake = Math.sin(t * 0.42) * Math.exp(-t * 0.045);
          pose(i, at, 0, hop(t) * (0.45 + 0.5 * hash(i, 92)) * lean, 0, 0.05 * shake * lean, 0, side * lean * (0.05 * (1 - Math.exp(-t * 0.06)) + 0.13 * shake)); if (q.on) M[i].premultiply(M[q.on]);
        } else if (q.kind === "flung") {
          // rusza razem ze skałą, na której stało: opóźnienie i tempo jak u klocków skorupy (TURN_CODE w mars-cast.js)
          const dy = at.y - y, t = Math.max(0, T - Math.max(0, Math.hypot(at.x - x, dy) - 5) * 0.25), fly = 1 - Math.exp(-t * 0.06), dx = at.x - x + (r - 0.5) * 9,
            far = (2.6 + 2.6 * hash(i, 93)) * fly / Math.hypot(dx, dy);
          pose(i, at, dx * far, dy * far, (0.6 + 1.6 * hash(i, 94)) * fly, (r - 0.5) * fly, 0.6 * fly * (hash(i, 95) - 0.5), (i & 1 ? 1 : -1) * (fly * (0.7 + r) + t * 0.008));
        } else if (q.kind === "free") pose(i, at, 0.3 * sway, T * 0.035 + 0.6 * go, 0, 0, 0, 0.12 * sway);
        else if (q.kind === "fall") pose(i, at, 0, -0.012 * T * T, 0, 0.1 * go, 0, 0.03 * go);
        else { a.copy(q.at).applyMatrix4(M[q.ends[0]]); b.copy(q.to).applyMatrix4(M[q.ends[1]]).sub(a); const size = b.length() / q.way.w, { x: ax, y: ay, z: az } = a;
          M[i].makeRotationFromQuaternion(spin.setFromUnitVectors(q.along, b.normalize())).scale(b.setScalar(size)); a.copy(q.at).applyMatrix4(M[i]); M[i].setPosition(ax - a.x, ay - a.y, az - a.z); }
      }
    }
    return { piece, move, ids, list, matrix: (key) => M[ids[key]], plate: (x) => plates[plateAt(x)] };
  }

  // Czego potrzebują siatki pustyni i girland na koniec: lampy gasną na nich po kilka naraz (DARKEN), po wybuchu ruszają się
  // kawałki, a kiedy otwiera się czarna dziura, siatka rozsypuje się w szachownicę. Równina, wydmy i góry (kawałek 0) robią to od razu, od najdalszych, bo mają
  // wielkie ściany i zwinięte w dziurę byłyby długimi drzazgami; plac, rzeczy i pobliska skalna wieża są z drobnych, więc najpierw ładnie się w nią wleją.
  // place = gdzie róg trzyma numer kawałka: na pustyni w block.w, bo wiatr jej nie kołysze. LONG dodane do numeru: ta ściana jest długa, więc rozsypuje się z równiną.
  const LONG = 0.25, uShow = { value: 1 }, uHole = { value: null };
  const mortal = (place) => (s) => {
    const { warp } = VX.themes[LAND]; Object.assign(s.uniforms, { uOut, uLoose, uPieces, uGulp: warp ? warp.uniforms.uHole : { value: [0, 0, 0, 0] } });      // uGulp: [x, y, z, siła] dziury
    let v = VX.swap(s.vertexShader, "#include <color_vertex>", `#include <color_vertex>${DARKEN}
  mat4 vxPiece = mat4( 1.0 ); if ( uLoose > 0.0 ) vxPiece = uPieces[ int( ${place} + 0.5 ) ];`);
    v = VX.swap(v, "#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n  objectNormal = mat3( vxPiece ) * objectNormal;");
    v = VX.swap(v, "#include <begin_vertex>", `#include <begin_vertex>
  transformed = ( vxPiece * vec4( transformed, 1.0 ) ).xyz; vGone = 0.0;
  if ( uGulp.w > 0.0 ) {                                                                             // pull > 0: warp w mars-cast.js już wygina to miejsce
    float pull = uGulp.w * 2.8 - distance( position, uGulp.xyz ) / 40.0, order = clamp( ( -13.0 - position.z ) / 75.0, 0.0, 1.0 );
    bool near = ${place} > 0.5 && fract( ${place} ) < 0.1 && abs( position.x - uGulp.x ) < 24.0;
    vGone = near ? ( pull - 0.7 ) / 0.3 : ( uGulp.w - 0.05 + 0.05 * order ) / 0.13;
  }`);
    s.vertexShader = `uniform float uOut, uLoose;\nuniform vec4 uGulp;\nuniform mat4 uPieces[ ${uPieces.value.length} ];\nvarying float vGone;\n${place === "piece" ? "attribute float piece;\n" : ""}` + v;
    // vGone: jaka część pikseli w tym miejscu już zniknęła
    s.fragmentShader = `varying float vGone;
float vxGrid2( vec2 c ) { c = floor( c ); return fract( c.x * 0.5 + c.y * c.y * 0.75 ); }
` + VX.swap(s.fragmentShader, "#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
  if ( vGone > 0.0 ) { vec2 c = vTile * ${N / 4}.0; if ( vGone > vxGrid2( c * 0.5 ) * 0.25 + vxGrid2( c ) + 0.03 ) discard; }`);
  };

  VX.add(LAND, (env) => {
    uHole.value = new THREE.Vector3();
    VX.sky(env, { ramp: SKY, code: sky, uniforms: { uShow, uHole }, inks: { white: "#ffffff", pale: "#d8ecff", cold: "#8fb0dc", pink: "#ff8fc4", mint: "#8ff2cc", violet: "#b99cff",
      cream: "#f4dcc4", rose: "#c99a94", dusk: "#8a6070", night: "#150b26" } });
    const { world, own, scene } = env, F = world.floor, carve = VX.shapes.sculptor(env), { layer } = VX.tex,
      show = (b, material, name) => { const mesh = new THREE.Mesh(own(b.geometry()), material); mesh.name = name; scene.add(mesh); return mesh; };
    const X0 = -26, Z0 = -40, S = VX.scenery({ x: [X0, 84], y: [-2, 24], z: [Z0, 12] }), floor = (x, z) => F + at(x, z), sands = variants("marsSand", 3).map(layer);
    // marks: [numer kawałka, od wierzchołka, do wierzchołka]; -1 = plac: o płycie decyduje x
    const parts = breakup(), marks = [], ahead = parts.piece("front", "fall", [24, 0, 0]), high = ([x, , z], y = 0) => [x, floor(x, z) + y, z], spot = (q) => high([q[0], 0, q[1]]);
    // plac za ścieżką aż po próg skalny; ściany progu to ta sama skała co przednia ściana
    const plaza = (b, leafy, light) => {
      const heights = new Float32Array(S.WIDE * S.DEEP).fill(-9), from = -13, side = variants("marsBluff", 2).map(layer), track = [layer("marsTrack")];
      for (let k = 0; k < S.DEEP; k++) for (let i = 0; i < S.WIDE; i++) { const z = Z0 + k; if (z >= from - 1 && z <= -2) heights[k * S.WIDE + i] = F + at(X0 + i + 0.5, z); }
      S.terraces(b, light, { heights, look: (a, x, z) => {
        if (z < from || z > -3) return null; const trail = (z === TRACKS[0] || z === TRACKS[1]) && x >= TRACKS[2] && x < TRACKS[3]; return { top: trail ? track : sands, side, fixed: trail };
      } });
      // Spód placu: postrzępiona skała pod jego przednim brzegiem i po obu stronach pęknięć, tym grubsza, im wyżej uniesie się płyta. Do wybuchu zasłania go ścieżka
      const top = F + LOW, rockface = (c, h) => ["marsBluff" + (c & 1), 0, 1 - h], shell = { sun: 1.001, ao: [1, 0.7], tint: [0.92, 0.84, 0.86] };
      for (let c = -8; c < world.cols + 14; c++) {
        const h = 0.4 + 0.6 * PLATES[plateAt(c + 0.5)][2] + hash(c, 81) * 0.3, left = CRACKS.includes(c), right = CRACKS.includes(c + 1),
          sides = { all: null, left: left ? rockface(c, 1) : null, right: right ? rockface(c, 1) : null };
        b.box(c, top - h, -3.4, c + 1, top, -2.5, { ...sides, front: rockface(c, h) }, shell);
        if (left || right) for (let z = -13.4; z < -3.5; z++) b.box(c, top - 1, z, c + 1, top, z + 1, sides, shell);
        for (let i = 0; i < 2; i++) { const a = c + i / 2 + 0.03 + hash(c, i, 82) * 0.08, e = c + (i + 1) / 2 - hash(c, i, 83) * 0.1, deep = 0.2 + hash(c, i, 84) * 0.62;
          b.box(a, top - h - deep, -3.2, e, top - h, -2.54, { all: "marsLedge" + (c + i & 1), top: null, back: null, bottom: null }, { sun: 1.001, ao: [0.8, 0.5], tint: rock(i ? "brick" : "wine", 1.15) });
          b.box(a + 0.1, top - h - deep - 0.16, -3.1, e - 0.12, top - h - deep, -2.58, { all: "marsLedge2", top: null, back: null, bottom: null }, { sun: 1.001, ao: [0.6, 0.4], tint: rock("wine") }); }
      }
      const edge = b.n; marks.push([-1, 0, edge]);
      // skała pod ścianą
      for (let c = -8; c < world.cols + 8; c++) b.box(c, -1.6, 0.3, c + 1, 0, 0.44, { all: null, front: WALL[4][mod(c + 3, WIDE)] }, { tint: [0.62, 0.5, 0.62], ao: [1, 0.5] });
      marks.push([ahead, edge, b.n]); const sun = Array(4).fill(1.001);                              // dalej równina z wielkich ścian
      for (let x = -80; x < 128; x += 16) for (let z = -90; z < -41; z += 7) b.quad([[x, F + 0.9, z + 7], [x + 16, F + 0.9, z + 7], [x + 16, F + 0.9, z], [x, F + 0.9, z]], [0, 1, 0],
        [[0, 0], [16, 0], [16, 7], [0, 7]], sands[0], { sun });
    };
    // wydmy: barwa zależy tylko od strony grzbietu, więc widać wielkie spokojne plamy światła i cienia, a nie schodki
    const quiet = [layer("marsDune")], far = (x, z) => dune(DUNES, x, z), sand = (k, h, shape, base, from, size, s, high, tones, o) => carve(k, from, size, s, high, (x, z) => [base, base + h(x, z)], {
      skins: tones.map((_, i) => ({ tiles: quiet, glow: i ? 0.001 : 0 })), skin: (id, x, y, z) => shape(x, z)[1], round: () => [0, 5, 2], tint: (x, y, z) => tones[shape(x, z)[1]], ...o,
    });
    const rippled = { skins: NEAR.map((_, i) => ({ tiles: sands, glow: i ? 0.001 : 0 })) };
    const draw = (k) => {
      // to, co narysuje fn, jest osobnym kawałkiem; id: jego numer, -1 = należy do placu
      const mark = (id, fn) => { const from = k.s.n; fn(); if (k.s instanceof VX.Builder) marks.push([id, from, k.s.n]); };
      const loose = (key, kind, at, fn, more) => mark(parts.piece(key, kind, at, more), fn);
      const thing = (key, at, fn, more) => loose(key, "thing", spot(at), () => k.at(...at, fn), { on: at[1] > -13 ? parts.plate(at[0]) : 0, ...more });
      mountains(k, carve, F); for (const [key, x, dir] of [["left end", 0, -1], ["right end", world.cols, 1]]) loose(key, "thing", [x, F, 0], () => butte(k.s, x, dir, F, 11), { lean: 0.5 });
      sand(k, (x, z) => rise(x, z) + 1, far, F - 1, [X0 + 1, F - 1, -28], [216, 24, 29], 0.5, 0.25, SLOPES, {});
      sand(k, (x, z) => rise(x, z) + 1, far, F - 1, [X0 - 6, F - 1, -42], [122, 24, 14], 1, 0.25, SLOPES, { plain: true, mark: false });
      mark(ahead, () => {
        sand(k, (x, z) => front(x, z) + 1.5, wave, -1.5, [-9, -1.5, 0.52], [264, 32, 14], 0.25, 0.125, NEAR, rippled);
        sand(k, (x, z) => front(x, z) + 1.5, wave, -1.5, [-9, -1.5, 4.02], [264, 32, 16], 0.25, 0.125, NEAR, rippled);
        sand(k, (x, z) => front(x, z) + 1.5, wave, -1.5, [-9, -1.5, 8.02], [66, 32, 40], 1, 0.125, NEAR, rippled);      // tak blisko widza sięga tylko wąskie okno
        for (const [x, z, rx, ry] of [[1.6, 1.3, 0.5, 0.42], [2.4, 1.5, 0.24, 0.2], [14.6, 1.25, 0.62, 0.55], [15.5, 1.4, 0.3, 0.26], [23.4, 1.3, 0.4, 0.3], [31.2, 1.35, 0.66, 0.5],
          [30.3, 1.5, 0.28, 0.22], [39.6, 1.25, 0.44, 0.4], [46.8, 1.35, 0.6, 0.5]])
          boulder(k, carve, x, front(x, z) - 0.05, z, rx, ry, rx * 0.7, rock("wine", 0.75));
        k.part(PROBE[0], front(PROBE[0], PROBE[1]) - 0.02, PROBE[1], 0.1, 0.5, -0.24, () => probe(k));
        for (const [x, z, size] of HOODOOS) k.with(new THREE.Matrix4().makeScale(size, size, size).setPosition(x, front(x, z) - 0.04, z), () => hoodoo(k));
      });
      thing("tower", TOWER, () => tower(k), { lean: 0.5 }); thing("stage", STAGE, () => stage(k), { lean: 0.35 }); thing("table", TABLE, () => table(k)); thing("rover", ROVER, () => rover(k));
      thing("grill", GRILL, () => grill(k)); loose("dome", "thing", [DOME[0], F + 1, DOME[1]], () => dome(k, carve, F), { lean: 0.4 });
      CHAIRS.forEach(([x, z, yaw, kind], i) => thing("chair" + i, [x, z, yaw], chair(kind))); STOOLS.forEach(([x, z, hue], i) => thing("stool" + i, [x, z, x], () => stool(k, hue)));
      thing("sandman", SANDMAN, () => sandman(k, carve)); POLES.forEach(([x, z, high, hue], i) => thing("pole" + i, [x, z, 0], () => pole(k, high + 0.12, hue)));
      POSTS.forEach((x, i) => loose("post" + i, "flung", [x, F + 6.5, -0.69], () => post(k.s, x, F + 5))); loose("goal", "flung", [GOAL[0], F + 6.5, -0.69], () => goal(k.s, F + 5));
      SIGNS.forEach(([x, z, ...how], i) => loose("sign" + i, "flung", [x, F + 1.5, z], () => k.at(x, z, 0, signpost(...how))));
      LOST.forEach(([x, z, yaw, kind], i) => loose("hat" + i, "flung", [x, F + 0.2, z], () => k.at(x, z, yaw, lost(kind))));
      for (const [x, z, r] of BASE) k.at(x, z, 0, () => base(k, r));
      mark(-1, () => crater(k, carve, 21.2, F + LOW, -10.8, 1.7));
    };
    const { solid } = S.build(env, { floor, ground: plaza, quads: [36000, 400], draw }), { geometry } = show(solid, own(VX.tex.material({ key: LAND, extra: mortal("block.w") })), "mars desert");
    const { position, normal, block } = geometry.attributes;
    for (const [id, from, to] of marks) for (let i = from; i < to; i += 4) {                         // ściana na pęknięciu należy do płyty, z której wystaje
      const a = position.getX(i), b = position.getX(i + 2), size = Math.hypot(b - a, position.getY(i + 2) - position.getY(i), position.getZ(i + 2) - position.getZ(i)),
        part = (id < 0 ? parts.plate((a + b) / 2 - normal.getX(i) * 0.01) : id) + (size > 4 ? LONG : 0); for (let k = i; k < i + 4; k++) block.setW(k, part);
    }
    // girlandy, chorągiew na kopule i baloniki; numery kawałków mają w osobnym atrybucie, bo block.w to u nich siła wiatru
    const ropes = new VX.Builder(), piece = [], done = (id) => { while (piece.length < ropes.n) piece.push(id); }, { ids } = parts;
    const bulbs = CHAINS.flatMap(([a, b, sag, every, size, ends], i) => {
      const up = ([x, y, z]) => new THREE.Vector3(x, F + y, z), way = up(b).sub(up(a)), out = chain(ropes, a, b, sag, every, size, F);
      done(ends ? parts.piece("rope" + i, "rope", [a[0], F + a[1], a[2]], { to: up(b), ends: ends.map((key) => ids[key]), way: { w: way.length() }, along: way.clone().normalize() })
        : parts.piece("rope" + i, "flung", [(a[0] + b[0]) / 2, F + a[1], a[2]])); return out;
    });
    for (const q of FLAGS) flag(ropes, q, F); done(ids.dome); BALLOONS.forEach((q, i) => { balloons(ropes, q, F); done(parts.piece("balloons" + i, "free", [q[0][0], F + q[0][1], q[0][2]])); });
    const strings = show(ropes, own(VX.tex.material({ wind: true, key: LAND, extra: mortal("piece") })), "mars garlands"); strings.frustumCulled = false;
    strings.geometry.setAttribute("piece", new THREE.Float32BufferAttribute(piece, 1));
    return { floor, bulbs, parts };
  }, LAND);

  // ---------- co się rusza i świeci ----------
  // [x, z względem kopuły, barwa, jasność, czapeczka, pompon, taniec]
  const DANCERS = [[-1.3, 2.5, "plum", 0.8, 0, "gold", 0], [-0.45, 3, "plum", 0.55, 1, "pink", 1], [0.5, 2.6, "plum", 0.75, 0, "mint", 2], [1.35, 3, "plum", 0.6, 1, "gold", 3]];
  // lampiony: [x, z, ile sekund lecą]; daleko pod górami i małe, bo tuż za platformą wyglądałyby jak coś do zebrania
  const LIFTS = [[-7, -37, 82], [5, -34, 91], [16, -38, 87], [25.5, -33, 96], [34, -37, 84], [45, -35, 93], [56, -38, 88]];
  const FLAME = { warm: "#ffb45c", gold: "#ffb93c", pink: "#ff6aa0", mint: "#5fe6b4", cream: "#ffdca8", cold: "#7ac4ff", ember: "#ff7a2a", tv: "#8ff0d0" };

  VX.add("marsLife", (env) => {
    const { world } = env, F = world.floor, halos = [], { bulbs, floor, parts } = env.parts.mars;
    const dim = (color, power) => "#" + VX.rgb(FLAME[color]).map((v) => Math.round(v * power).toString(16).padStart(2, "0")).join("");
    const lamp = (x, y, z, r, color, power, more = {}) => halos.push({ at: [x, y, z], r, color: dim(color, power), power: 1, cover: 0.1 * power, ...more });
    for (const [x, y, z, hue] of bulbs) if (z < -5) lamp(x, y, z, 0.6, hue, 0.3, { beat: 0.3, speed: 0.17, phase: x * 0.37 });      // na tle nieba poświaty byłyby kratką, więc tam ich nie ma
    for (let r = 0; r < world.floorRow; r++) for (let c = 0; c < world.cols; c++) {
      if (!world.block(c, r) || world.block(c - 1, r)) continue; let e = c; while (world.block(e + 1, r)) e++;
      const low = !!world.block(c, r + 2);
      for (const q of swag(c, e, low).bulbs) lamp(q.x, world.rows - 1 - r + q.y - 0.14, low ? 0.74 : 0.4, low ? 0.36 : 0.55, q.hue, 0.42, { beat: 0.3, speed: 0.17, phase: q.x * 0.37 });
    }
    for (const [x, z, high, hue] of POLES) lamp(x, floor(x, z) + high + 0.2, z, 1.5, hue, 0.5, { beat: 0.1, speed: 0.2 });
    lamp(TOWER[0], F + 1 + CLOCK[1], TOWER[1] + 1.5, 2.3, "warm", 0.32); lamp(TOWER[0], F + 3.9, TOWER[1] + 1.3, 0.8, "warm", 0.4);
    lamp(DOME[0], F + 3.6, DOME[1] + 4, 2.8, "warm", 0.24, { beat: 0.12, speed: 0.4 });
    for (const [dx, hue, i] of [[-2.2, "pink", 0], [0, "gold", 1], [2.2, "mint", 2]]) lamp(STAGE[0] + dx, F + 2.5, STAGE[1], 1.7, hue, 0.5, { beat: 0.7, speed: 0.12, phase: i / 3 });
    lamp(GRILL[0], F + 0.85, GRILL[1] + 0.3, 0.9, "ember", 0.5, { beat: 0.4, speed: 0.6 }); lamp(TABLE[0] + CAKE, F + 1.9, TABLE[1] + 0.3, 0.9, "warm", 0.5, { beat: 0.3, speed: 1.1 });
    lamp(12.1, F - 3.15, 0.72, 1.15, "tv", 0.4, { beat: 0.35, speed: 0.31 }); lamp(30.05, F - 2.2, 0.72, 1, "ember", 0.42, { beat: 0.55, speed: 0.14 });
    lamp(39.36, F - 3, 0.72, 0.8, "warm", 0.5, { beat: 0.12, speed: 0.4 });
    lamp(23.5, F - 3.05, 0.72, 1.5, "cold", 0.18, { beat: 0.6, speed: 0.09 });
    const glow = VX.halos(env, halos), lots = halos.map((q, i) => hash(i, 77) * 0.96 + 0.02); glow.mesh.name = "mars halos";      // lots: kiedy która gaśnie na koniec, 0..1

    // ---------- kukiełki ----------
    const trumpet = (b, side) => { if (side > 0) { b.box(-0.02, 0.06, -0.03, 0.08, 0.6, 0.05, PAINT, { tint: ink("gold") });
      b.box(-0.1, -0.04, -0.09, 0.16, 0.08, 0.11, PAINT, { tint: ink("gold", 1.1) }); } };
    const sticks = (b, side) => stick(b, side * 0.03 - 0.015, 0.26, side * 0.03 + 0.015, 0.58, 0.015, ink("cream")),
      bow = (b, side) => { if (side > 0) b.box(-0.3, 0.55, 0.05, 0.36, 0.58, 0.08, PAINT, { tint: ink("cream") }); };
    const band = [folk("rose", 0.62, 1, "gold", bow), folk("rose", 0.56, 0, "mint", sticks), folk("rose", 0.66, 1, "pink", trumpet)];
    const casts = { clock: HANDS, face: FACE_ON, ball: GLITTER, telly: TELLY, martian: MARTIAN, sleeper: SLEEPER, z0: SNORE, z1: SNORE, bug0: BEETLE, bug1: BEETLE }, names = Object.keys(casts);
    const { mesh, dolls } = THINGS.troupe(env,
      [...LIFTS.map(() => LANTERN), ...names.map((name) => casts[name]), ...DANCERS.map(([, , hue, k, kind, bowHue]) => folk(hue, k, kind, bowHue)), ...band], { shadow: false });
    mesh.name = "mars things";
    const from = LIFTS.length, doll = Object.fromEntries(names.map((name, i) => [name, dolls[from + i]])), dancers = dolls.slice(-3 - DANCERS.length, -3), players = dolls.slice(-3),
      bass = players[0], drums = players[1], horn = players[2];
    const stand = (d, x, y, z, yaw = 0, k = 1) => { d.root.position.set(x, y, z); d.root.rotation.y = yaw; d.root.scale.setScalar(k); return d; };
    const inWall = (d, c, r, px, py, out = 0.02) => stand(d, c + px * PX, F - r - py * PX, 0.5 + out, 0, PX);      // punkt (px, py) obrazka, który zaczyna się w kolumnie c i rzędzie r ściany
    const local = ([x, z, yaw], dx, dy, dz) => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), floor(x, z) + dy, z - dx * Math.sin(yaw) + dz * Math.cos(yaw)];
    stand(doll.clock, ...local(TOWER, 0, CLOCK[1], CLOCK[2]), TOWER[2]); stand(doll.face, ...local(ROVER, -1.04, 2.35, 0), ROVER[2]); stand(doll.ball, DOME[0], F + 1 + 3.62, DOME[1] + 2.6);
    dancers.forEach((d, i) => stand(d, DOME[0] + DANCERS[i][0], F + 1 + ROOM, DOME[1] + DANCERS[i][1], 0, 1.16));
    players.forEach((d, i) => stand(d, STAGE[0] + BAND[i][0], F + 1 + DECK, STAGE[1] + BAND[i][1], 0, 1.08));
    // kto stoi na jakimś kawałku pustyni, idzie za nim: [korzeń kukiełki, nazwa kawałka, miejsce i obrót sprzed wybuchu]
    const riders = [[doll.clock, "tower"], [doll.face, "rover"], [doll.ball, "dome"], ...dancers.map((d) => [d, "dome"]), ...players.map((d) => [d, "stage"])].map(([d, key]) => [d.root, key,
      d.root.position.clone(), d.root.quaternion.clone()]), turn = new THREE.Quaternion();
    const home = () => { inWall(doll.telly, 10, 2, SCREEN[0], SCREEN[3] + 1, 3.2 * PX); inWall(doll.martian, 10, 2, 35, 48); inWall(doll.sleeper, 39, 2, 36, 48);
      for (const d of TENANTS) d.root.rotation.z = 0; for (const [root, , at, way] of riders) { root.position.copy(at); root.quaternion.copy(way); } };
    const follow = () => { for (const [root, key, at, way] of riders) { const m = parts.matrix(key); root.position.copy(at).applyMatrix4(m); root.quaternion.copy(turn.setFromRotationMatrix(m)).multiply(way); } };

    const dust = VX.motes(env, { count: 80, x: 44, y: [F - 0.4, F + 9], z: [-16, -1.6], size: [0.04, 0.07], colors: ["#ffe0b4", "#ffc890", "#f0a878"], drift: [0.32, 0.02, 0], sway: 0.4,
      soft: true, power: 0.4, seed: 5 });
    const paper = VX.motes(env, { count: 34, x: 44, y: [F, F + 8.5], z: [-12, -2.5], size: [0.07, 0.11], colors: SCRAPS, drift: [0.08, -0.32, 0], sway: 0.5, flutter: true, power: 0.95, seed: 9 });
    // pył: u stóp gór, za kopułą, pod progiem placu i nad wydmami przed ścianą
    const haze = VX.mist(env, [{ z: -41, y: F + 0.6, high: 5.5, color: "#e8a890", power: 0.4, size: 9, speed: 0.14 },
      { z: -23.4, y: F + 0.9, high: 3.4, color: "#e0988a", power: 0.26, size: 6, speed: 0.18 },
      { z: -9.3, y: F - 0.3, high: 1.5, color: "#e09a84", power: 0.24, size: 4, speed: 0.22 }, { z: 2.2, y: -0.8, high: 1.5, color: "#5e2c40", power: 0.4, size: 3.4, speed: 0.3 },
      { z: 5.2, y: -1, high: 2.1, color: "#74405a", power: 0.42, size: 4, speed: 0.36 }]);
    const air = [dust.mesh, paper.mesh, haze.mesh]; haze.mesh.name = "mars haze"; dust.mesh.name = "mars dust"; paper.mesh.name = "mars confetti"; const films = film(env, F, uShow);

    // taniec: nogi rozstawione tak samo na boki, więc stopy zostają na podłodze; reszta zależy od rodzaju
    function dance(d, kind, a) {
      const s = Math.sin(a), up = Math.abs(Math.sin(a * 0.5)), open = 0.14 + 0.16 * up, lean = 0.09 * s, hop = kind === 2 ? 0.14 * Math.max(0, Math.sin(a)) : 0;
      d.hips.rotation.z = lean; d.foot0.rotation.z = -open - lean; d.foot1.rotation.z = open - lean; d.hips.position.y = LEG * Math.cos(open) + hop; d.head.rotation.z = -0.14 * s;
      if (kind === 0) { d.left.rotation.z = -2.5 + 0.35 * s; d.right.rotation.z = 2.5 + 0.35 * s; }
      else if (kind === 1) { d.left.rotation.z = -1.5 + 0.9 * s; d.right.rotation.z = 1.5 + 0.9 * s; }
      else if (kind === 2) { d.left.rotation.z = -0.5 - 1.7 * hop / 0.14; d.right.rotation.z = 0.5 + 1.7 * hop / 0.14; }
      else { d.left.rotation.z = -0.7 - 0.2 * s; d.right.rotation.z = 2.3 + 0.5 * Math.sin(a * 0.5); d.root.rotation.y = 0.7 * Math.sin(a * 0.25); }
    }
    // żuczek chodzi po cienkiej jasnej ławicy: tam, postój, obrót, z powrotem. [od kolumny, do kolumny, ile sekund trwa kółko]
    const WALKS = [[13.6, 16.6, 34], [32.8, 37.4, 46]], LEDGE = 4;
    function crawl(bug, walk, t) {
      const from = walk[0], to = walk[1], q = (t / walk[2]) % 1, go = q < 0.42 ? q / 0.42 : q < 0.5 ? 1 : q < 0.92 ? 1 - (q - 0.5) / 0.42 : 0, walking = q < 0.42 || (q >= 0.5 && q < 0.92),
        x = lerp(from, to, go),
        turn = q < 0.5 ? smoothstep(0.45, 0.5, q) : 1 - smoothstep(0.95, 1, q);
      stand(bug, x, F - line(LEDGE, mod(x * N, RING)) * PX, 0.5 + 4 * PX, turn * Math.PI, PX); const step = walking || (turn > 0 && turn < 1) ? Math.sin(t * 13) * 0.5 : 0;
      bug.leg0.rotation.z = step; bug.leg1.rotation.z = -step; bug.leg2.rotation.z = step; bug.lamp.rotation.z = 0.12 * Math.sin(t * 2.1);
    }

    let since = 0, gone = false, steps = 0, channel = -1, look = 0;
    const CHANNELS = Object.keys(TELLY.screen.looks), hole = uHole.value, meshes = ["mars desert", "mars garlands"].map((name) => env.scene.getObjectByName(name));
    function calm() {                                                                                // wszystko świeci i stoi, jak przed przerywnikiem
      uOut.value = 0; uShow.value = 1; hole.set(0, 0, 0); for (const m of [...air, ...films, ...meshes]) m.visible = true;
      for (let i = 0; i < lots.length; i++) glow.power(i, 1); parts.move(0); home(); gone = false;
    }
    // Kto mieszkał w ścianie, po wybuchu odlatuje razem z jej kawałkami, koziołkując. T = kroki od wybuchu w punkcie (x, y)
    const TENANTS = [doll.bug0, doll.bug1, doll.sleeper, doll.martian, doll.telly];
    function thrown(T, x, y) {
      const go = 1 - Math.exp(-T * 0.05); doll.z0.root.scale.setScalar(0); doll.z1.root.scale.setScalar(0);
      for (let i = 0; i < TENANTS.length; i++) {
        const { position: p, rotation } = TENANTS[i].root, dx = p.x - x, dy = p.y - y, far = Math.hypot(dx, dy) + 0.1;
        p.x += dx / far * go * 5; p.y += dy / far * go * 5; p.z += go * (1.5 + i * 0.4); rotation.z = T * 0.05 * (i & 1 ? -1 : 1);
      }
    }
    // Koniec Marsa: zanim skorupa wybuchnie, lampy gasną jedna po drugiej; w `blackhole` niebo ciemnieje, a gwiazdy i pył wirują wokół dziury
    function theEnd({ phase, t }) {
      if (phase === "rain") return; gone = true;
      const boom = phase === "boom", out = boom ? Math.min(1, t / BURST) : 1, warp = VX.themes[LAND].warp, at = warp && warp.uniforms.uHole && warp.uniforms.uHole.value, eye = env.camera.position,
        k = boom ? 0 : at ? at[3] : phase === "blackhole" ? smoothstep(0, 80, t) : 1;                 // niebo i pustynia słuchają tej samej dziury
      uOut.value = out; uShow.value = 1 - out; for (let i = 0; i < lots.length; i++) glow.power(i, lots[i] < out ? 0 : 1);
      const x = at ? at[0] : env.hero.x, y = at ? at[1] : env.hero.y + 1, z = at ? at[2] : 0, far = Math.max(1, eye.z - z); hole.set((x - eye.x) / far * 57.3, (y - eye.y) / far * 57.3, k);
      films[0].visible = out < 1; films[1].visible = false; for (const m of air) m.visible = out < 1;      // wybuch zdmuchuje pył
      parts.move((boom ? 0 : 60) + t - 1 + env.step - BURST, env.hero.x, F - 6);
      for (const m of meshes) m.visible = !at || at[3] < 0.62;                                       // reszta zdążyła już wpaść do dziury albo się rozsypać
    }
    const DYE = VX.dye("#f2d6cc"), SPARK = VX.dye("#ffe6a0"), smoke = local(GRILL, 0, 1.15, 0), cake = local(TABLE, CAKE, 1.98, 0);
    return {
      doll, cake, floors: { room: F + 1 + ROOM, deck: F + 1 + DECK, dome: DOME }, out: () => uOut.value, stand: () => [...dancers, ...players].map((d) => d.root),      // dla testów
      reset() { since = 0; steps = 0; look = 0; calm(); },
      tick() {
        since += 1 / 60; steps++; const { fx } = env.parts, { cutscene } = env.world; if (cutscene && cutscene.phase !== "rain") return;
        if (steps % 9 === 0) { const k = hash(steps, 7) - 0.5, q = hash(steps, 6) - 0.5;
          fx.spawn(VX.bits.SMOKE, smoke[0] + k * 0.4, smoke[1], smoke[2] + q * 0.3, 0.007 + k * 0.007, 0.017 + q * 0.005, 0, 0.17 + (k + 0.5) * 0.13, 150, DYE, 0.35); }
        if (steps % 5 === 0) { const a = hash(steps, 8) * TAU, q = 0.012 + hash(steps, 9) * 0.014;
          fx.spawn(VX.bits.EMBER, cake[0], cake[1], cake[2], Math.cos(a) * q, Math.abs(Math.sin(a)) * q + 0.008, 0.004, 0.07, 26, SPARK, 1); }
      },
      update(dt) {
        const { t } = VX.clock, { cutscene } = env.world; if (cutscene) theEnd(cutscene); else if (gone) calm();
        // za pięć dwunasta; duża wskazówka zwalnia i sama nie dochodzi do dwunastej, dopiero w przerywniku
        const rush = cutscene ? cutscene.phase === "rain" ? smoothstep(0, 55, cutscene.t) : 1 : 0, minutes = lerp(55 + 4.6 * (1 - Math.exp(-since / 220)), 60, rush),
          tick = Math.floor(since) + smoothstep(0, 0.16, since % 1);
        doll.clock.minute.rotation.z = -minutes / 60 * TAU; doll.clock.hour.rotation.z = -(11 + minutes / 60) / 12 * TAU; doll.clock.second.rotation.z = -tick / 60 * TAU - rush * 14;
        // głowa łazika patrzy za bohaterem; co parę sekund rozwija trąbkę
        look = VX.approach(look, clamp(Math.atan2(env.hero.x - ROVER[0], 9), -0.75, 0.75), 2, dt); doll.face.head.rotation.y = look; doll.face.head.rotation.z = 0.05 * Math.sin(t * 0.9);
        const blow = (t % 9) / 1.8; doll.face.horn.scale.x = blow < 1 ? Math.max(0.05, Math.sin(blow * Math.PI)) : 0.05;
        doll.ball.ball.rotation.y = t * 0.35; for (let i = 0; i < dancers.length; i++) dance(dancers[i], DANCERS[i][6], t * 3.6 + i * 1.7);
        // kapela
        const beat = Math.sin(t * 3.6);
        bass.hips.rotation.z = 0.05 * beat; bass.foot0.rotation.z = -0.16 - 0.05 * beat; bass.foot1.rotation.z = 0.16 - 0.05 * beat; bass.left.rotation.z = 2.5;
        bass.right.rotation.z = 0.75 + 0.35 * Math.sin(t * 1.8); bass.head.rotation.z = 0.12 * beat;
        drums.left.rotation.z = 0.55 + 0.4 * Math.max(0, beat); drums.right.rotation.z = -0.55 - 0.4 * Math.max(0, -beat); drums.head.rotation.z = 0.1 * Math.sin(t * 7.2);
        const swing = 0.1 * Math.sin(t * 0.9); horn.hips.rotation.z = -0.06 + swing; horn.foot0.rotation.z = -0.12 - swing; horn.foot1.rotation.z = 0.22 - swing;
        horn.left.rotation.z = 1.42 + swing; horn.right.rotation.z = 1.5 + swing; horn.head.rotation.z = swing;
        // w ścianie
        const show = Math.floor(t / 4.5) % CHANNELS.length; if (show !== channel) { channel = show; doll.telly.look("screen", CHANNELS[show]); }
        const joy = show === 2 ? Math.abs(Math.sin(t * 5)) : 0; doll.martian.body.position.y = joy * 1.6; doll.martian.head.rotation.z = 0.07 * Math.sin(t * 2.2) + joy * 0.1;
        doll.sleeper.body.scale.y = 1 + 0.06 * Math.sin(t * 1.3);
        for (let i = 0; i < 2; i++) { const z = i ? doll.z1 : doll.z0, q = (t * 0.22 + i * 0.5) % 1; inWall(z, 39, 2, 27 + 7 * q + 1.5 * Math.sin(q * 9), 38 - 12 * q, 0.06);
          z.root.scale.setScalar(PX * 0.9 * Math.sin(q * Math.PI)); }
        crawl(doll.bug0, WALKS[0], t); crawl(doll.bug1, WALKS[1], t + 11);
        if (gone) { home(); const T = (cutscene.phase === "boom" ? 0 : 60) + cutscene.t - BURST; if (T > 0) { thrown(T, env.hero.x, F - 6); follow(); } }
        // lampiony
        for (let i = 0; i < LIFTS.length; i++) {
          const lift = LIFTS[i], q = ((t + i * 23.7) / lift[2]) % 1, size = 0.85 * smoothstep(0, 0.03, q) * (1 - smoothstep(0.92, 1, q)) * (1 - uOut.value);
          stand(dolls[i], lift[0] + 4 * q + 0.35 * Math.sin(t * 0.3 + i * 2), F + 24 * q, lift[1], 0.3 * Math.sin(t * 0.2 + i), size);
        }
      },
    };
  }, LAND);
})();
