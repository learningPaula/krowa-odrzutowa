// ==========================================================================
//  Kraina 2, Krowa Grzybowa: grzybnia i mech na ścieżce, las wielkich grzybów o zmierzchu, ciemny staw.
//  Postacie i to, czym się tu gra, są w mush-cast.js.
//
//  Układ obrazu (trzymaj się go, gdy coś dokładasz):
//  - Słońce zachodzi po lewej: z tamtej strony wszystko ma ciepły brzeg, reszta jest fioletowa. Najjaśniejsza ciągła linia to
//    turkusowy mech na ścieżce, pod nim spokojna ściana z grubych, splecionych korzeni, a w niej co kilka kroków jeden skarb.
//  - Cztery rzeczy do zapamiętania: dom w muchomorze zaraz za startem (x 4); leśne jezioro, w którym odbija się niebo z księżycem,
//    a mysz łowi z łódki (x 8-24); dwa domy na wysokich grzybach i wiszący most z lampionami między nimi (x 28-40); ciemny staw
//    na dole, który rozbłyska, gdy coś w niego wpadnie.
//  - Nad jeziorem las się rozstępuje: za platformami (x 14-21) jest spokojnie, widać tylko wodę i blade rzędy. Okna i lampy są z dala od nich.
//  - Skarby w ścianie mają ciąg dalszy na górze: nad mysią dziurą (x 4) suszy się mysie pranie, nad cebulami (x 44) kwitną tulipany.
//  - Doły są ciemne od krawędzi ścieżki w dół, żeby od razu było widać, że to dziura: tylko woda i gładka skała, bez mchu i bez półek.
//  - W głąb: grzbiet, wąwóz z wodą stawu (z -3 .. -9), nad nim urwisko i polana z domami, ogródkiem i studnią (-9 .. -22), cztery coraz
//    bledsze rzędy grzybów (-27 .. -71), niebo.
// ==========================================================================
"use strict";
(() => {
  const { clamp, lerp, smoothstep, hash, noise } = VX, N = VX.TEXELS, PX = 1 / N;
  const { brush } = VX.tex, paint = VX.tex.painter("mush"), { variants, grain, wave, spot, rock } = brush, flat = { dither: 0 };

  // ==========================================================================
  //  Obrazki ziemi. Ściana ma pięć rzędów klocków: mech na jasnej skorupie, dwa rzędy splecionych korzeni, warstwę kamieni i mokrą stopę
  // ==========================================================================
  const LAND = brush.ramps({
    moss:  ["#1f5c62", "#297874", "#389885", "#52b698", "#74d2ab", "#9be9c2", "#c6fbdc"],
    crust: ["#4a3a60", "#5d4a72", "#705a84", "#846c96", "#987fa8", "#ad95ba", "#c4aecd"],
    body:  ["#291f3e", "#382b50", "#483862", "#594874", "#6b5886", "#7f6b98"],
    deep:  ["#1c162e", "#281f3e", "#352b4f", "#43375f", "#524570", "#645682"],
    wet:   ["#110f20", "#18162c", "#211e3a", "#2b2848", "#373357", "#454067"],
    fresh: ["#191226", "#241a34", "#312443", "#403052", "#503e62", "#625074"],
    root:  ["#43325a", "#5b4670", "#765d86", "#927799", "#b194ac", "#d2b9c4"],
    thread: ["#a08ba8", "#c9b6c8", "#eadde0"],
    stone: ["#3d4059", "#525673", "#6a6f8c", "#858ba5", "#a3a9bd", "#c5cad5"],
    slate: ["#46395c", "#5b4c73", "#73628a", "#8d7ba2", "#a897b8"],
    glow:  ["#0f5a66", "#1b8a8c", "#35bfb0", "#5ff2d6", "#b4ffec"],
    gold:  ["#9c4a24", "#d57a2c", "#ffb04a", "#ffd27a", "#fff0b8"],
    wood:  ["#3d2635", "#573646", "#744a52", "#93625d", "#b17f6b", "#cf9f82"],
    shell: ["#6b3b4e", "#9a5a5c", "#c98570", "#ebb68c", "#fbe0b6"],
    bulb:  ["#6a3560", "#8f4f7c", "#b87299", "#dba0b6", "#f6d3d3"],
  });
  // Gruby korzeń w poziomie: way = [[x, y, grubość]...]. Nowa bryła zaczyna się dopiero tam, gdzie korzeń przesunie się o STAIR pikseli, więc
  // jego brzeg ma drobne schodki, a płaskie odcinki są długie. Bryły łamią się na granicach klocków, bo sąsiedni blok może zniknąć.
  const STAIR = 2;
  function cord(t, way, { out = 4, salt = 1, tone = 0 } = {}) {
    const at = (x) => {
      let i = 0; while (i < way.length - 2 && x > way[i + 1][0]) i++;
      const [a, b] = [way[i], way[i + 1]], q = smoothstep(a[0], b[0], x);
      return [lerp(a[1], b[1], q), Math.max(2, Math.round(lerp(a[2], b[2], q)))];
    };
    const end = way[way.length - 1][0], step = (x) => { const [mid, w] = at(x + 0.5); return [Math.round((mid - w / 2) / STAIR) * STAIR, w]; };
    for (let x = way[0][0], to; x < end; x = to) {
      const [y, w] = step(x), limit = Math.min(end, (Math.floor(x / N) + 1) * N); for (to = x + 1; to < limit && step(to)[0] === y; to++);
      for (let a = x; a < to; a++) {
        for (let j = 0; j < w; j++) {                                      // światło z góry, włókna wzdłuż korzenia
          const q = (j + 0.5) / w, fibre = hash(Math.floor(a / 9 + j * 0.37), j >> 1, salt, 6);
          t.put(a, y + j, LAND.root, tone + (j === 0 ? 0.9 : 0.66 - q * 0.5) + (fibre > 0.72 ? 0.14 : fibre < 0.2 ? -0.14 : 0));
        }
        t.add(a, y + w, t.flat ? -0.3 : -0.2); t.add(a, y + w + 1, t.flat ? -0.18 : -0.1); t.add(a, y - 1, -0.12);
      }
      t.raise(x, y, to - 1, y + w - 1, out);
    }
  }
  // odnoga: cieńszy korzeń schodzący z grubego w dół i w bok
  function shoot(t, x, y, dir, long, w = 3) {
    for (let i = 0, u = x; i < long; i++) {
      const th = i > long * 0.6 ? w - 1 : w; for (let k = 0; k < th; k++) t.put(Math.round(u) + k, y + i, LAND.root, 0.78 - k / w * 0.5 - i / long * 0.2);
      t.add(Math.round(u) + th, y + i, -0.2); u += dir * (i < long * 0.5 ? 0.7 : 0.25);
    }
  }
  // nitki grzybni: cienkie, jasne, schodzą zygzakiem i czasem się rozwidlają
  const threads = (t, many, y0, y1, from = 4, to = 14) => {
    for (let i = 0; i < many; i++) {
      const x = Math.floor(t.rand() * t.W), y = Math.floor(spot(t, y0, y1)), l = Math.floor(spot(t, from, to)); brush.root(t, LAND.thread, x, y, l, 1);
      if (t.rand() < 0.5) brush.root(t, LAND.thread, x + 1, y + (l >> 1), l >> 1, 1);
    }
  };
  // jasna skorupa pod mchem wystaje przed ciemniejszą ziemię; jej dolny brzeg faluje
  const CRUST = 2;
  function crust(t, line) {
    for (let x = 0; x < t.W; x++) {
      const e = line(x);
      for (let y = 0; y < e; y++) t.put(x, y, LAND.crust, t.v[t.at(x, y)] + 0.02);
      if (t.flat) { t.add(x, e, -0.24); t.add(x, e + 1, -0.12); }
      t.raise(x, 0, x, e - 1, CRUST);
    }
  }

  // ---------- bok pod mchem ----------
  const IN_SIDE = [[[21, 24, 5.5, 3, "e"]], [[9, 21, 3, 2.2, "s"], [22, 27, 4, 2.2, "e"]], [[12, 25, 6, 3, "e"]], [[24, 20, 2.6, 2, "s"]], [[8, 26, 4, 2.4, "e"], [25, 25, 3, 2.2, "v"]],
    [[17, 23, 4.6, 2.8, "e"]], [[10, 23, 2.8, 2.1, "v"]], []];
  const embed = (t, list, tone, ramp = LAND.crust) => {
    for (const [x, y, rx, ry, kind] of list) rock(t, x, y, rx, ry, kind === "e" ? ramp : kind === "s" ? LAND.stone : LAND.slate, kind === "e" ? 0.5 : tone, kind === "e" ? brush.CLOD : brush.bodyOf(rx));
  };
  function side(t, i, thick = null) {
    brush.soil(t, LAND.crust, 0.46); brush.seam(t); t.raise(0, thick ? 11 : 0, N - 1, N - 1, CRUST); embed(t, IN_SIDE[i], 0.55);
    threads(t, 1 + i % 3, 8, 12, 6, 17);
    for (let x = 0; x < N; x++) {
      const d = Math.floor((5 + Math.floor(wave(t, x, 7, 3) * 4 + wave(t, x, 15, 4) * 4)) * (thick ? thick(x) : 1));
      for (let y = 0; y < d; y++) t.put(x, y, LAND.moss, 0.72 - y / d * 0.52 + (wave(t, x, 15, 6) - 0.5) * 0.3);
      if (d) { t.add(x, d, -0.36); t.add(x, d + 1, -0.24); t.add(x, d + 2, -0.1); }
    }
  }
  variants("mushSide", 8).forEach((id, i) => paint(id, (t) => side(t, i), flat));
  paint("mushSideL", (t) => side(t, 0, (x) => clamp((x - 4) / 20, 0, 1)), flat);      // tu mech się kończy, bo na gruncie leży już skarpa
  paint("mushSideR", (t) => side(t, 7, (x) => clamp((27 - x) / 20, 0, 1)), flat);

  // ---------- splecione korzenie ----------
  // Obraz 2 × 2 klocki, dwa grube korzenie. Na brzegach obrazu bywają tylko dwa układy: osobno (A) albo skręcone razem (B). Obrazy
  // układamy jak domino (WALL niżej), więc splot biegnie przez całą ścianę i nigdzie nie wygląda tak samo.
  const APART = [[20, 9], [47, 8]], TWIST = [[28, 9], [38, 8]], ends = { A: APART, B: TWIST };
  const strands = (t, [l, r], up, low, o = {}) => {
    const [a, b] = ends[l], [c, d] = ends[r];
    cord(t, [[0, ...b], ...low, [64, ...d]], { salt: 2, out: 3, tone: -0.06, ...o }); cord(t, [[0, ...a], ...up, [64, ...c]], { salt: 1, out: 5, ...o });
  };
  function weave(t, salt = 0) {
    brush.soil(t, LAND.body, 0.4);
    brush.seam(t);
    crust(t, (x) => Math.round(6 + Math.sin(x / 64 * Math.PI * 2) * 2 + Math.sin(x / 64 * Math.PI * 4 + salt) * 2 * Math.sin(x / 64 * Math.PI) + (x >> 2) % 3));
    for (let x = 0; x < 64; x++) for (let y = 40; y < 64; y++) t.add(x, y, -(y - 39) * 0.008);
  }
  const WEAVES = {
    calm: ["AA", (t, e) => { shoot(t, 44, 50, 1, 9, 2); strands(t, e, [[30, 24, 8]], [[34, 51, 7]]); embed(t, [[14, 34, 4, 2.8, "v"]], 0.42); }],
    join: ["AB", (t, e) => { shoot(t, 20, 52, -1, 10); strands(t, e, [[22, 17, 9], [44, 25, 10]], [[24, 50, 8], [46, 45, 9]]); embed(t, [[22, 34, 5, 3.4, "s"]], 0.42); }],
    part: ["BA", (t, e) => { shoot(t, 40, 54, 1, 9); strands(t, e, [[18, 30, 10], [40, 18, 9]], [[16, 41, 9], [40, 51, 8]]); embed(t, [[45, 35, 3.4, 2.4, "v"], [52, 33, 2.6, 2, "s"]], 0.42); }],
    knot: ["BB", (t, e) => {
      shoot(t, 34, 40, -1, 14); cord(t, [[0, ...TWIST[0]], [16, 34, 9], [32, 44, 10], [48, 36, 9], [64, ...TWIST[1]]], { salt: 3, out: 3, tone: -0.06 });
      cord(t, [[0, ...TWIST[1]], [16, 32, 9], [32, 22, 9], [48, 25, 9], [64, ...TWIST[0]]], { salt: 4, out: 5 }); embed(t, [[33, 33, 3, 2.2, "s"]], 0.42);
    }],
  };
  // ---------- skarby: ten sam splot rozsuwa się i robi miejsce na jedną rzecz ----------
  // jama w ziemi: ciemna, z jaśniejszym rąbkiem u dołu
  const hollow = (t, cx, cy, rx, ry) => {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry); if (d < 1) t.put(x, y, LAND.deep, 0.16 + (y > cy ? d * 0.2 : 0)); else if (d < 1.12 && y > cy) t.add(x, y, 0.12);
    }
  };
  const art = (t, x, y, rows, inks, out = 0) => {
    brush.stamp(t, x, y, rows, inks);
    if (out) rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (inks[row[i]]) { let e = i; while (e < row.length && inks[row[e]]) e++; t.raise(x + i, y + j, x + e - 1, y + j, out); i = e; } });
  };
  // Mysi dom: okrągłe drzwi, obok okno, w którym widać uszy, a nad nimi kominek z rurki
  function mouse(t) {
    strands(t, "AA", [[14, 13, 8], [48, 13, 8]], [[12, 58, 8], [50, 58, 8]]);
    const wall = (x0, y0, x1, y1) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) t.put(x, y, LAND.crust, 0.66 + (grain(t, x, y, 8, 8, 9) - 0.5) * 0.5 - (y - y0) * 0.006);
      t.raise(x0, y0, x1, y1, 3);
    };
    wall(8, 27, 57, 53); wall(12, 23, 53, 26); wall(18, 20, 47, 22);
    // drzwi: koło z desek w kamiennej obwódce
    const cx = 43.5, cy = 41.5;
    for (let y = 28; y < 54; y++) for (let x = 31; x < 57; x++) {
      const d = Math.hypot(x - cx, y - cy); if (y > 52 || d > 11.4) continue;
      if (d > 8.8) {
        const k = Math.floor((Math.atan2(y - cy, x - cx) / 6.283 + 1) * 13); t.put(x, y, LAND.stone, 0.62 + (hash(k, 3) - 0.5) * 0.3 - (y - cy) * 0.012).raise(x, y, x, y, 5);
      } else t.put(x, y, LAND.wood, 0.72 - ((x + 2) % 4 === 0 ? 0.34 : 0) - (x - cx) * 0.012 + (hash(x, y >> 2, 4) - 0.5) * 0.16);
    }
    t.rect(49, 41, 50, 42, LAND.gold, 0.9); t.rect(36, 37, 47, 37, LAND.stone, 0.15); t.rect(36, 47, 47, 47, LAND.stone, 0.15);
    t.rect(34, 53, 53, 55, LAND.stone, (x, y) => 0.8 - (y - 53) * 0.2).raise(34, 53, 53, 55, 6);                 // próg
    // okno: ciepłe światło, a w nim mysz
    t.rect(10, 31, 27, 47, LAND.wood, (x, y) => 0.7 - (y - 31) * 0.02 - (x === 27 ? 0.2 : 0)).raise(10, 31, 27, 47, 5);
    for (let y = 33; y < 46; y++) for (let x = 12; x < 26; x++) t.put(x, y, LAND.gold, 0.92 - Math.hypot(x - 18.5, y - 38) * 0.035);
    art(t, 15, 36, ["##....##", "###..###", "########", ".######.", ".#.##.#.", ".######.", "..####..", ".######.", "########", "########"], { "#": "#5a2f3c" });
    t.rect(18, 33, 19, 45, LAND.wood, 0.4); t.rect(12, 39, 25, 39, LAND.wood, 0.4); t.rect(8, 47, 29, 49, LAND.wood, (x, y) => 0.95 - (y - 47) * 0.2).raise(8, 47, 29, 49, 6);
    art(t, 9, 44, ["r.p..", "grg.p", "ggggg"], { r: "#ff8fa8", p: "#ffe28a", g: "#5fd0a4" }, 6); art(t, 24, 44, [".p.r.", "ggrgg", "ggggg"], { r: "#ff8fa8", p: "#ffe28a", g: "#5fd0a4" }, 6);
  }
  // Kryształy w jamie: smukłe, każdy z jasną i ciemną ścianką
  function gem(t, x, foot, w, h, lean, out) {
    for (let j = 0; j < h; j++) {
      const tip = h - j < w ? (h - j) / w : 1, half = Math.max(1, Math.round(w * tip / 2)), mid = Math.round(x + lean * j / h);
      for (let i = -half; i < half; i++) t.put(mid + i, foot - j, LAND.glow, i < 0 ? 0.92 - j / h * 0.1 : i === 0 ? 0.99 : 0.42 + j / h * 0.22);
      t.raise(mid - half, foot - j, mid + half - 1, foot - j, out);
    }
  }
  function crystals(t) {
    hollow(t, 32, 38, 24, 17); strands(t, "BB", [[18, 17, 9], [46, 16, 9]], [[16, 56, 8], [48, 57, 8]]);
    for (const q of [[17, 50, 6, 14, -5, 3], [46, 51, 6, 16, 6, 3], [25, 52, 7, 24, -3, 4], [38, 52, 8, 20, 3, 4], [31, 53, 8, 28, 0, 5], [21, 53, 5, 9, -2, 5], [43, 53, 5, 10, 3, 5]]) gem(t, ...q);
    embed(t, [[12, 52, 4, 3, "s"], [52, 52, 4.4, 3, "v"], [33, 55, 5, 2.4, "s"]], 0.6);
  }
  // Muszle: wielka, zwinięta, i mała obok
  function shell(t, cx, cy, R, out) {
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const r = Math.hypot(x, y); if (r > R) continue;
      const a = Math.atan2(y, x), coil = (r / (R / 3.1) - a / 6.283 + 8) % 1, rib = Math.sin(a * 14 + r) > 0.55 ? -0.1 : 0;
      t.put(cx + x, cy + y, LAND.shell, coil < 0.2 ? 0.08 : 0.66 - (x + y * 1.3) / R * 0.2 + (coil > 0.7 ? 0.14 : 0) + rib);
      if (r < R - 0.4) t.raise(cx + x, cy + y, cx + x, cy + y, r < R * 0.45 ? out + 1 : out);
    }
    for (let x = -R; x < R; x++) { t.add(cx + x, cy + R + 1, -0.3); t.add(cx + x + 1, cy + R + 2, -0.15); }
  }
  function shells(t) {
    hollow(t, 34, 37, 23, 16); strands(t, "AA", [[18, 16, 9], [44, 14, 9]], [[16, 55, 8], [46, 57, 8]]); shell(t, 25, 38, 11, 4); shell(t, 45, 42, 7, 3); embed(t, [[36, 50, 4, 2.6, "s"]], 0.55);
  }
  // Grzybki na półce z korzenia
  const CAPLET = { big: ["...HHHHhh....", "..HHHWHhhhh..", ".HHHHHHhhWhh.", "HHWHHHhhhhhhh", "gggggggggggGG"], small: ["..HHhh..", ".HHWhhh.", "HHHhhhhh", "gggggGGG"] };
  function caplet(t, x, foot, stem, kind, inks, out) {
    const rows = CAPLET[kind], w = rows[0].length, mid = x + (w >> 1), y = foot - stem - rows.length;
    for (let j = 0; j < stem; j++) for (let i = -1; i < (kind === "big" ? 3 : 2); i++) t.put(mid + i, foot - 1 - j, LAND.root, 0.98 - (i + 1) * 0.16 - (j > stem - 3 ? 0.2 : 0));
    t.raise(mid - 1, foot - stem, mid + (kind === "big" ? 2 : 1), foot - 1, out - 1); art(t, x, y, rows, inks, out);
  }
  const MINT = { H: "#9ffbe4", h: "#4fd6c4", W: "#eafff8", g: "#1f7f8c", G: "#175f74" }, RUST = { H: "#ff9a6a", h: "#d9533f", W: "#fff0da", g: "#8a3350", G: "#6a2847" };
  function garden(t) {
    hollow(t, 32, 36, 25, 17); strands(t, "BB", [[18, 15, 9], [46, 15, 9]], [[14, 52, 9], [48, 52, 10]]);
    caplet(t, 8, 48, 9, "small", MINT, 4); caplet(t, 17, 48, 15, "big", RUST, 5); caplet(t, 31, 48, 8, "small", MINT, 5); caplet(t, 36, 49, 13, "big", MINT, 4); caplet(t, 48, 48, 7, "small", RUST, 5);
  }
  // Cebule śpiące w ziemi, z kiełkami i brodą korzonków
  function onion(t, cx, cy, rx, ry, out) {
    for (let y = -ry - 5; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      const neck = y < -ry * 0.55, w = neck ? Math.max(1.2, rx * 0.42 * (1 + (y + ry * 0.55) / (ry * 0.9))) : rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)); if (Math.abs(x) > w) continue;
      t.put(cx + x, cy + y, LAND.bulb, 0.66 - x / rx * 0.3 - y / ry * 0.12 - (Math.abs(Math.round(x / w * 3)) % 2 ? 0.12 : 0)); if (Math.abs(x) < w - 0.5) t.raise(cx + x, cy + y, cx + x, cy + y, out);
    }
    for (let i = 0; i < 5; i++) brush.root(t, LAND.thread, cx - 4 + i * 2, cy + ry, 5 + (i * 3) % 5, 1);
    for (let j = 0; j < 6; j++) { t.put(cx - 1 - (j >> 2), cy - ry - 5 - j, LAND.moss, 0.95 - j * 0.04); t.put(cx + 1 + (j >> 1), cy - ry - 4 - j, LAND.moss, 0.7); }
  }
  function bulbs(t) {
    strands(t, "AA", [[18, 13, 9], [46, 13, 8]], [[16, 59, 7], [46, 59, 8]]);
    onion(t, 18, 39, 8, 9, 4); onion(t, 47, 41, 7, 8, 4); onion(t, 33, 44, 6, 6, 3); embed(t, [[56, 32, 3, 2.2, "s"], [6, 34, 2.8, 2, "v"]], 0.55);
  }
  // skarb i jego układ na brzegach; razem ze zwykłymi splotami tworzą PANELS: nazwa → { ends, tiles }
  const FINDS = { mouse: ["AA", mouse], gems: ["BB", crystals], shells: ["AA", shells], garden: ["BB", garden], bulbs: ["AA", bulbs] };
  const PANELS = Object.fromEntries(Object.entries({ ...WEAVES, ...FINDS }).map(([name, [side, draw]], i) => [name,
    { ends: side, tiles: VX.tex.mural("mushRoot" + name, 2, 2, (t) => { weave(t, i); draw(t, side); }, { lands: "mush", dither: 0 }) }]));

  // ---------- warstwa kamieni, 2 × 1 klocek: jeden wielki, dwa średnie, reszta drobna ----------
  const COURSES = [
    [[17, 15, 13, 8.4, "s"], [42, 19, 8, 5.4, "v"], [57, 11, 5, 3.8, "s"], [35, 8, 3.4, 2.4, "v"], [4, 27, 3, 2.2, "v"], [55, 25, 3, 2.2, "s"]],
    [[12, 22, 4.6, 3.4, "v"], [40, 9, 3.4, 2.4, "s"], [50, 24, 5, 3.4, "v"], [25, 13, 2.8, 2, "s"]],
    [[45, 14, 12, 8, "v"], [22, 23, 8, 5.4, "s"], [9, 9, 4, 3, "v"], [31, 10, 3, 2.2, "s"], [58, 25, 3.4, 2.4, "s"]],
  ];
  const stones = (t, i) => { brush.soil(t, LAND.deep, 0.34, 0.8); brush.seam(t); embed(t, COURSES[i], 0.36); };
  const STONES = COURSES.map((_, i) => VX.tex.mural("mushStones" + i, 2, 1, (t) => stones(t, i), { lands: "mush", dither: 0 }));

  // ---------- nad samą wodą: ciemno, mokro, a u stóp ściany wał mchu, w którym tli się plankton ----------
  const IN_WET = [[], [[9, 8, 4, 2.8, "s"]], [[23, 9, 3, 2.2, "v"]], [], [[14, 9, 3.4, 2.4, "v"]], [[24, 10, 3.6, 2.6, "s"]]];
  function wet(t, i) {
    brush.soil(t, LAND.wet, 0.42, 1.1); brush.seam(t);
    for (let x = 0; x < N; x++) { const e = 2 + Math.floor(wave(t, x, 5, 9) * 5 + wave(t, x, 13, 10) * 2); for (let y = 0; y < e; y++) t.put(x, y, LAND.deep, t.v[t.at(x, y)] - 0.04); }
    embed(t, IN_WET[i], 0.36);
    const lush = [0.9, 0.35, 0.65, 1, 0.4, 0.7][i], toe = brush.stairs((x) => 21 - clamp(wave(t, x, 4, 14) * 12 * (x > 3 && x < 28 ? lush : 0.55) + wave(t, x, 15, 15) * 4 - 3, 0, 9));
    for (let x = 0; x < N; x++) {
      for (let y = toe[x], top = y; y < 23; y++) {
        const speck = grain(t, x, y, 14, 12, 12) - 0.5;
        t.put(x, y, top < 21 && (y < 21 || speck > 0) ? LAND.moss : LAND.wet, top < 21 ? (y - top < 2 ? 0.56 : 0.32 - (y - top) * 0.03) + speck * 0.6 : 0.5 + speck * 0.4);
      }
      for (let y = 23; y < N; y++) t.add(x, y, -0.14);
      t.raise(x, toe[x], x, 24, toe[x] < 19 ? VX.FOOT + 1 : VX.FOOT);
    }
    for (let k = 0; k < 5; k++) { const x = Math.floor(spot(t, 2, 30)), y = toe[x] + 1 + Math.floor(t.rand() * 3); t.put(x, y, LAND.glow, 0.95); t.put(x + 1, y, LAND.glow, 0.5); }      // plankton przy brzegu
  }
  variants("mushWet", 6).forEach((id, i) => paint(id, (t) => wet(t, i), flat));

  // ziemia skarp na końcach krainy: bez splotu, bo skarpa ma własne schodki
  variants("mushBody", 3).forEach((id, i) => paint(id, (t) => {
    brush.soil(t, LAND.crust, 0.3); brush.seam(t); embed(t, [[[10, 10, 4.4, 3, "s"], [23, 23, 3, 2.2, "v"]], [[21, 13, 5.4, 3.6, "v"]], [[11, 22, 3.4, 2.4, "s"]]][i], 0.45);
    shoot(t, 20 - i * 6, 2 + i * 5, i % 2 ? 1 : -1, 12, 2);
  }, flat));

  // ---------- świeżo odkopana ziemia: ciemna, wilgotna, z siatką jasnych nitek ----------
  function fresh(t, i) {
    brush.soil(t, LAND.fresh, 0.46, 1.4);
    if (i % 2) rock(t, spot(t, 8, 24), spot(t, 13, 24), spot(t, 2.4, 3.6), spot(t, 1.8, 2.6), i % 4 === 1 ? LAND.stone : LAND.slate, 0.42);
    const cx = spot(t, 9, 23), cy = spot(t, 9, 22);                                                   // nitki rozchodzą się z jednego miejsca jak pęknięcia na szybie
    for (let k = 0, many = 4 + i % 3; k < many; k++) {
      let a = k / many * 6.283 + t.rand(), x = cx, y = cy;
      for (let l = 0, long = 8 + t.rand() * 8; l < long; l++) { t.put(x, y, LAND.thread, 0.75 - l / long * 0.6); t.add(x, y + 1, -0.12); x += Math.cos(a); y += Math.sin(a); a += (t.rand() - 0.5) * 0.7; }
    }
  }
  variants("mushFresh", 5).forEach((id, i) => paint(id, (t) => fresh(t, i), flat));
  variants("mushCut", 4).forEach((id, i) => paint(id, (t) => {                 // to samo tuż pod mchem: gęsta plątanina
    fresh(t, i + 1);
    for (let x = 0; x < N; x++) {
      const d = 4 + Math.floor(wave(t, x, 6, 3) * 3 + wave(t, x, 15, 4) * 2); t.add(x, d, -0.14);
      for (let y = 0; y < d; y++) t.put(x, y, LAND.wet, 0.7 - y / d * 0.3 + (grain(t, x, y, 16, 16, 5) - 0.5) * 0.5);
    }
    threads(t, 9, 1, 3, 5, 15);
  }, flat));

  // ---------- mech z góry; kamera widzi go w dużym skrócie, więc wszystko jest wydłużone wzdłuż osi z ----------
  function moss(t, mid, tufts) {
    t.fill(LAND.moss, (x, y) => mid + (grain(t, x, y, 4, 2, 1) - 0.5) * 0.22 + (grain(t, x, y, 10, 4, 2) - 0.5) * 0.26);
    for (let i = 0; i < tufts; i++) {
      const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N), l = 3 + Math.floor(t.rand() * 4);
      for (let k = 0; k < l; k++) t.add(x, y - k, 0.05 + 0.14 * k / l); t.add(x + 1, y, -0.12); t.add(x + 1, y - 1, -0.1);
    }
  }
  variants("mushTop", 6).forEach((id) => paint(id, (t) => moss(t, 0.6, 30), flat));
  // ścieżka: jaśniejszy, wydeptany mech; na co drugim klocku nic więcej, na pozostałych płaski kamień albo grzbiet korzenia
  const ON_PATH = [[], ["stone", 9, 12, 6], [], ["root", 14], ["stone", 21, 19, 7], []];
  variants("mushPath", 6).forEach((id, i) => paint(id, (t) => {
    moss(t, 0.8, 14);
    const [kind, a, b, r] = ON_PATH[i];
    if (kind === "stone") for (let y = b - 6; y <= b + 7; y++) for (let x = a - r; x <= a + r; x++) {
      const inside = Math.abs(x - a) / r + Math.max(0, Math.abs(y - b) - 3) / 4; if (inside > 1.05) continue;
      t.put(x, y, LAND.stone, y > b + 5 ? 0.3 : 0.92 - (inside > 0.85 ? 0.2 : 0) + (grain(t, x, y, 6, 4, 8) - 0.5) * 0.16);
    }
    if (kind === "root") for (let x = 4; x < 29; x++) {
      const y = a + Math.round(Math.sin(x * 0.24) * 2), w = x < 7 || x > 25 ? 3 : 5;
      for (let j = 0; j < w; j++) t.put(x, y + j, LAND.root, 0.98 - j * 0.1); t.add(x, y + w, -0.3); t.add(x, y + w + 1, -0.2);
    }
  }, flat));
  brush.cracks("mushCrack", LAND.wet.slice(0, 3), LAND.crust.slice(-2), "mush");
  // boki kępek mchu zwiniętych przez krawędź i pojedyncze nitki z kroplami, które przed nimi wiszą
  variants("mushSod", 3).forEach((id) => paint(id, (t) => t.fill(LAND.moss, (x, y) => (y ? 0.86 : 0.99) - y / 13 * 0.5 + (wave(t, x, 16, 1) - 0.5) * 0.3 + (grain(t, x, y, 16, 5, 2) - 0.5) * 0.16), flat));
  variants("mushEdge", 5).forEach((id) => paint(id, (t) => {
    t.clear();
    for (let x = 0; x < N; x++) if (t.rand() < 0.7) t.put(x, 0, LAND.moss, 0.96);
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(t.rand() * N), l = 4 + Math.floor(t.rand() * t.rand() * 11), drop = i < 2 && l > 4;
      for (let y = 0; y < l; y++) { t.put(x, y, LAND.moss, 0.94 - y / l * 0.3); if (y < l * 0.5) t.put(x + 1, y, LAND.moss, 0.74 - y / l * 0.3); }
      if (drop) { t.put(x, l, LAND.glow, 0.7); t.put(x, l + 1, LAND.glow, 0.99); t.put(x + 1, l + 1, LAND.glow, 0.7); t.put(x, l + 2, LAND.glow, 0.5); }
    }
  }, flat));

  // Te same ściany z boku dołów i skarp: płaskie, z namalowanym cieniem. Przecięte korzenie widać tam jako krążki ze słojami.
  const shut = { ...flat, flat: true };
  const slice = (t, cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy); if (d <= r) t.put(x, y, LAND.root, d > r - 1.2 ? 0.2 : Math.floor(d) % 2 ? 0.55 : 0.8);
    }
    for (let x = -r + 1; x < r; x++) t.add(cx + x + 1, cy + r + 1, -0.26);
  };
  variants("mushFlatSide", 4).forEach((id, i) => paint(id, (t) => side(t, i * 2), shut));
  variants("mushFlatBody", 4).forEach((id, i) => paint(id, (t) => {
    brush.soil(t, LAND.body, 0.44); brush.seam(t); slice(t, ...[[9, 12, 4], [22, 20, 5], [14, 22, 3.4], [20, 10, 4.4]][i]); if (i % 2) slice(t, 9, 9 + i * 4, 2.6);
    threads(t, 3, 2, 16, 6, 14);
  }, shut));
  variants("mushFlatStones", 3).forEach((id, i) => paint(id, (t) => {
    brush.soil(t, LAND.deep, 0.34, 0.8);
    embed(t, COURSES[i].slice(0, 2).concat(COURSES[i].slice(4, 5)).map(([x, y, a, b, k]) => [x % 32, y, a, b, k]).filter(([x, , a]) => a < 9 && x > 5 && x < 27), 0.44);
  }, shut));
  variants("mushFlatWet", 3).forEach((id, i) => paint(id, (t) => wet(t, i * 2), shut));

  // ==========================================================================
  //  Obrazki lasu i domów
  // ==========================================================================
  const TREE = brush.ramps({
    floor:  ["#1a2746", "#223553", "#2b4560", "#36586d", "#476f7b", "#628b8c"],
    glade:  ["#27485c", "#325b69", "#417174", "#548a80", "#6ea48e", "#93c0a0"],
    trail:  ["#5a4a6d", "#6f5c80", "#857093", "#9c87a6", "#b5a2b9"],
    bank:   ["#251d3b", "#32284c", "#40335c", "#51426d", "#64537e"],
    cliff:  ["#353056", "#433d68", "#514b78", "#615a8a"],
    red:    ["#8f2443", "#ab2d44", "#c43a45", "#d94a48", "#e8624c", "#f4835b"],
    blush:  ["#7d5c8c", "#99769f", "#b590af", "#cfabbd", "#e6c8c8"],
    orange: ["#9c463f", "#b85a40", "#d07143", "#e38a4b", "#f1a65c"],
    violet: ["#4c367c", "#5f4394", "#7253a8", "#8768bb", "#9f82cd"],
    wart:   ["#d9b0a9", "#edcdbb", "#f8e3cb", "#fff4e0"],
    stem:   ["#6f5a8a", "#836c9b", "#9880ab", "#ae97bb", "#c5b0ca", "#dccbd9"],
    gill:   ["#2c2154", "#43336f", "#5d4a8a", "#3fa9b4", "#7df0dc"],
    far:    ["#5b4a86", "#6d5a98", "#8069a8", "#957bb6"],
    brick:  ["#2f2646", "#453859", "#5e4f72", "#786789"],
    vine:   ["#2a1433", "#431f42", "#633050", "#874760", "#ad6c78"],
    lit:    ["#f08a3c", "#ffb04a", "#ffd27a", "#ffe9ae"],
    fern:   ["#17324a", "#20485a", "#2c6268", "#3f8077", "#5fa387", "#8cc79a"],
  });
  // Mech polany. Kamera widzi go w wielkim skrócie, więc poduszki są na obrazku wydłużone w głąb (w pionie), a kafel się nie obraca
  const cushions = (t, ramp, mid) => {
    t.fill(ramp, (x, y) => mid + (grain(t, x, y, 5, 1, 1) - 0.5) * 0.34 + (grain(t, x, y, 11, 2, 2) - 0.5) * 0.18);
    for (let i = 0; i < 7; i++) { const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N); for (let k = 0; k < 9; k++) { t.add(x, y + k, 0.14); t.add(x + 1, y + k, 0.14); t.add(x + 2, y + k, -0.12); } }
  };
  variants("mushFloor", 3).forEach((id) => paint(id, (t) => cushions(t, TREE.floor, 0.46), flat));
  variants("mushGlade", 2).forEach((id) => paint(id, (t) => cushions(t, TREE.glade, 0.44), flat));
  paint("mushPlain", (t) => t.fill(TREE.floor, (x, y) => 0.55 + (grain(t, x, y, 2, 1, 1) - 0.5) * 0.24), flat);            // daleko w dolinie: gładko
  variants("mushTrail", 2).forEach((id) => paint(id, (t) => {                 // wydeptana ziemia z płaskimi kamieniami
    t.fill(TREE.trail, (x, y) => 0.5 + (grain(t, x, y, 4, 3, 1) - 0.5) * 0.4 + (grain(t, x, y, 12, 7, 2) - 0.5) * 0.24);
    for (let i = 0; i < 3; i++) { const x = spot(t, 5, 27), y = spot(t, 5, 27); t.blob(x + 0.6, y + 1.4, 4, 2.6, TREE.trail, 0.1, 0, 0.2); t.blob(x, y, 4, 2.6, LAND.stone, 0.78, 0, 0.2); }
  }, flat));
  // skarpa: mech zwisa z niej prawie do połowy
  paint("mushBank", (t) => {
    brush.soil(t, TREE.bank, 0.45); brush.root(t, LAND.root, spot(t, 6, 24), 14, 9, 1);
    for (let x = 0; x < N; x++) {
      const d = 11 + Math.floor(wave(t, x, 6, 1) * 6 + wave(t, x, 14, 2) * 4); t.add(x, d, -0.2);
      for (let y = 0; y < d; y++) t.put(x, y, TREE.floor, 0.72 - y / d * 0.6 + (wave(t, x, 16, 3) - 0.5) * 0.24);
    }
  }, flat);
  // urwisko za dołami: ciemna skała w pionowych słupach; nic w niej nie biegnie w poprzek, więc nie wygląda na schodki
  variants("mushCliff", 2).forEach((id) => paint(id, (t) => {
    t.fill(TREE.cliff, (x, y) => 0.5 + (grain(t, x, y, 5, 1, 1) - 0.5) * 0.6 + (grain(t, x, y, 14, 1, 2) - 0.5) * 0.24);
    for (let i = 0; i < 3; i++) { const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N), l = spot(t, 12, 26); for (let k = 0; k < l; k++) t.add(x, y + k, -0.2); }
  }, flat));
  // skórka kapelusza: gładka, z kilkoma porami, u góry każdego stopnia jaśniejszy brzeg
  for (const kind of ["red", "orange", "violet", "blush"]) variants("mushCap" + kind, 2).forEach((id) => paint(id, (t) => {
    t.fill(TREE[kind], (x, y) => 0.56 + (grain(t, x, y, 3, 3, 1) - 0.5) * 0.24 + (grain(t, x, y, 8, 6, 2) - 0.5) * 0.12);
    for (let i = 0; i < 9; i++) { const x = t.rand() * N, y = t.rand() * N, d = t.rand() < 0.5 ? -0.16 : 0.15; t.add(x, y, d); t.add(x + 1, y, d); }
  }, flat));
  paint("mushWart", (t) => t.fill(TREE.wart, (x, y) => 0.66 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.4), flat);
  variants("mushStem", 2).forEach((id) => paint(id, (t) => {                  // włókna w pionie: kilka długich bruzd, reszta spokojna
    t.fill(TREE.stem, (x, y) => 0.52 + (grain(t, x, y, 8, 1, 1) - 0.5) * 0.34 + (grain(t, x, y, 4, 3, 2) - 0.5) * 0.18);
    for (let i = 0; i < 5; i++) { const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N), l = 8 + t.rand() * 14; for (let k = 0; k < l; k++) { t.add(x, y + k, -0.2); t.add(x + 1, y + k, 0.12); } }
  }, flat));
  paint("mushGill", (t) => t.fill(TREE.gill, (x, y) => [0.9, 0.7, 0.3, 0.1, 0.1, 0.3][x % 6 > 5 ? 0 : x % 6] - (y % 16 > 12 ? 0.1 : 0)), flat);
  paint("mushGillX", (t) => t.fill(TREE.gill, (x, y) => [0.9, 0.7, 0.3, 0.1, 0.1, 0.3][y % 6]), flat);
  variants("mushFar", 2).forEach((id) => paint(id, (t) => t.fill(TREE.far, (x, y) => 0.5 + (grain(t, x, y, 3, 3, 1) - 0.5) * 0.3), flat));
  paint("mushWood", (t) => brush.timber(t, LAND.wood, true), flat);
  paint("mushPost", (t) => brush.timber(t, LAND.wood, false), flat);
  paint("mushPlank", (t) => { brush.timber(t, LAND.wood, false); for (let x = 0; x < N; x += 8) for (let y = 0; y < N; y++) { t.add(x, y, -0.34); t.add(x + 1, y, 0.1); } }, flat);
  paint("mushPane", (t) => t.fill(TREE.lit, (x, y) => { const a = Math.abs(x - 15.5), b = Math.abs(y - 15.5); return a < 1 || b < 1 ? -1 : 0.86 - Math.hypot(a, b) * 0.045; }), flat);
  paint("mushBrick", (t) => t.fill(TREE.brick, (x, y) => {
    const row = Math.floor(y / 5), u = x + row % 2 * 5; return y % 5 === 4 || u % 10 === 9 ? 0.1 : 0.6 + (hash(Math.floor(u / 10), row, 3) - 0.5) * 0.5;
  }), flat);
  paint("mushSlab", (t) => t.fill(LAND.stone, (x, y) => 0.6 + (grain(t, x, y, 6, 6, 1) - 0.5) * 0.4), flat);
  paint("mushLit", (t) => t.fill(TREE.lit, (x, y) => 0.7 - Math.hypot(x % 16 - 8, y % 16 - 8) * 0.03), flat);
  paint("mushVine", (t) => t.fill(TREE.vine, (x, y) => [0.92, 0.66, 0.5, 0.3][y & 3] + (hash(x >> 2, y, 7) - 0.5) * 0.34), flat);      // pęd: światło z góry, włókna wzdłuż

  // ---------- rośliny z przezroczystym tłem ----------
  // Paproć: łukowate pióropusze z jednego miejsca, tylne ciemniejsze; na każdym listki co dwa piksele, coraz krótsze ku końcowi
  // piksel wycinka: obrazek zawija się na brzegach, więc to, co wystaje poza niego, trzeba pominąć
  const dot = (t, u, v, ramp, tone) => { if (u >= 0 && u < N && v >= 0 && v < N) t.put(u, v, ramp, tone); };
  const fern = (ramp, fronds) => (t, x, w, h) => {
    const mid = x + (w - 1) / 2;
    fronds.forEach(([side, high, long], i) => {
      const tone = 0.34 + 0.34 * i / fronds.length;
      for (let q = 0, last = -9; q <= 1; q += 0.02) {
        const u = Math.round(mid + side * w * 0.5 * q * long), v = Math.round(N - 1 - h * high * Math.sin(Math.min(1, q * 1.05) * 2.1) / Math.sin(1.57) * (1 - 0.1 * q)), step = Math.abs(side) < 0.25 ? v : u;
        dot(t, u, v, ramp, tone + q * 0.2);
        if (Math.abs(step - last) < 2 || q < 0.12) continue;
        last = step; const l = Math.max(1, Math.round((1 - q) * 5 + 0.6)), d = side < 0 ? -1 : 1;
        for (let k = 1; k <= l; k++) {
          dot(t, u + (Math.abs(side) < 0.25 ? k : Math.round(k * 0.3) * d), v + (Math.abs(side) < 0.25 ? Math.round(k * 0.4) : k), ramp, tone - 0.06 - k * 0.03 + q * 0.16);
          dot(t, u - (Math.abs(side) < 0.25 ? k : -Math.round(k * 0.5) * d), v - (Math.abs(side) < 0.25 ? -Math.round(k * 0.4) : k * 0.8), ramp, tone + 0.16 - k * 0.02 + q * 0.16);
        }
      }
    });
  };
  const FRONDS = [[[-0.5, 0.96, 0.8], [0.55, 0.9, 0.85], [-0.1, 1, 0.5], [0.95, 0.62, 1], [-0.95, 0.66, 1], [0.3, 0.74, 0.9], [-0.7, 0.42, 0.9], [0.75, 0.36, 0.9]],
    [[0.4, 1, 0.8], [-0.62, 0.8, 0.9], [0.9, 0.7, 1], [-0.95, 0.5, 1], [0.1, 0.72, 0.6], [0.6, 0.38, 0.9], [-0.4, 0.4, 0.8]]];
  FRONDS.forEach((f, i) => brush.sheet("mushFern" + i, [["mushFern" + i, 32, 28 - i * 6, fern(TREE.fern, f)]], { lands: "mush" }));

  // ---------- drobiazgi na grzbiecie ----------
  const RIDGE = brush.ramps({
    hem:  ["#17424f", "#1f5a62", "#2b7572", "#3d9384", "#5ab39a", "#84d3b6"],
    mint: ["#1c8f92", "#33bdb0", "#5ff2d6", "#a9ffe9"],
    pale: ["#a88fa6", "#c9b1bd", "#e4d0cd", "#f7ead9"],
  });
  variants("mushHem", 3).forEach((id) => paint(id, (t) => brush.hem(t, RIDGE.hem, 12), flat));
  paint("mushMint", (t) => t.fill(RIDGE.mint, (x, y) => 0.5 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.5), flat);
  paint("mushPale", (t) => t.fill(RIDGE.pale, (x, y) => 0.6 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.4), flat);
  // korzenie pod platformami: grubszy sznur, a na końcu świecąca kropla
  const hang = (n) => (t, x, w, h) => {
    brush.strands(LAND.root, n)(t, x, w, h);
    for (let i = x; i < x + w; i++) for (let y = N - 1; y > N - h; y--) if (t.ramp[t.at(i, y)] && !t.ramp[t.at(i, y + 1)] && y < N - 5 && hash(i, y, t.seed) < 0.6) {
      t.put(i, y, LAND.glow, 0.7); t.put(i, y + 1, LAND.glow, 0.95); break;
    }
  };
  brush.sheet("mushHang", [["mushHang0", 12, 26, hang(2)], ["mushHang1", 8, 18, hang(1)], ["mushHang2", 10, 21, hang(2)]], { lands: "mush" });
  // niskie kępki na przednim brzegu; pranie myszy: skarpetki, koszulka, chustka
  const cloth = (rows, inks) => (t, x, w, h) => brush.stamp(t, x, N - h, rows, inks);
  brush.sheet("mushBits", [
    ["mushLow0", 9, 5, brush.tuft(LAND.moss.slice(1, 6), 6)], ["mushLow1", 6, 4, brush.tuft(LAND.moss.slice(1, 6), 5)],
    ["mushSock", 5, 7, cloth(["rrr..", "www..", "rrr..", "www..", "rrrr.", "rrrrr", ".rrr."], { r: "#d9606a", w: "#f6e6da" })],
    ["mushShirt", 9, 7, cloth(["bbb.bbb..", "bbbbbbbb.", "b.bbbb.b.", "..byyb...", "..bbbb...", "..byyb...", "..bbbb..."], { b: "#7f9ad6", y: "#dfe8ff" })],
  ], { lands: "mush" });

  // tulipany, które wyrosły z cebul śpiących w ścianie: kielich z trzech płatków, dwa długie liście
  const tulip = (tall, tone) => (t, x, w, h) => {
    const mid = x + (w >> 1), top = N - tall;
    for (let y = top + 6; y < N; y++) { t.put(mid, y, LAND.moss, 0.95); t.put(mid - 1, y, LAND.moss, 0.65); }
    for (const [side, long] of [[-1, 0.62], [1, 0.5]]) for (let i = 0, l = tall * long; i < l; i++) {
      const u = mid + side * Math.round(1 + Math.sin(i / l * 2.6) * 2.4);
      t.put(u, N - 1 - i, LAND.moss, 0.4 + i / l * 0.5); if (i < l * 0.8) t.put(u + side, N - 1 - i, LAND.moss, 0.15 + i / l * 0.4);
    }
    brush.stamp(t, mid - 3, top, ["a..b..c", "aa.b.cc", "aabbbcc", "aabbbcc", "aabbbcc", ".abbbc.", "..bbc.."], { a: LAND.bulb[4 + tone], b: LAND.bulb[3 + tone], c: LAND.bulb[2 + tone] });
  };
  brush.sheet("mushBloom", [["mushBloom0", 9, 24, tulip(24, 1)], ["mushBloom1", 9, 18, tulip(18, 0)], ["mushBloom2", 9, 14, tulip(14, 1)]], { lands: "mush" });

  const { laid, round } = VX.shapes;
  // grzybek z klocków na krzyż, w = szerokość kapelusza w pikselach; miętowe świecą
  const LAYERS = [["mushStem0", 0.13, 0.62], ["mushGill", 0.36, 0.08], [null, 0.5, 0.2], [null, 0.42, 0.15], [null, 0.26, 0.1]];
  function cap(b, x, y, z, w, skin, sunk = 0.02) {     // sunk: jak głęboko trzon siedzi w ziemi
    let from = y - sunk;
    for (const [tile, r, h] of LAYERS) {
      const a = Math.max(1, Math.round(w * r)) * PX, d = Math.max(1, Math.round(w * r * 0.62)) * PX, to = from + Math.max(1, Math.round(w * h)) * PX;
      const o = tile === "mushStem0" ? { ao: [0.8, 0.8] } : { ao: [1, 0.75], glow: skin === "mushMint" ? 0.22 : 0 };
      for (const [i, k] of a > PX ? [[a, d], [d, a]] : [[a, d]]) b.box(x - i, from, z - k, x + i, to, z + k, { ...laid(tile || skin, i, k), bottom: null, back: null }, o);
      from = to;
    }
  }

  // ---------- staw ----------
  const POND = brush.ramps({
    reed: ["#132844", "#1b3d56", "#285868", "#3d7879", "#5f9d8b", "#93c9a4"],
    head: ["#4a2f52", "#6d4666", "#96647c", "#c08d94"],
    pad:  ["#173c50", "#225762", "#327571", "#4b9580", "#74b992", "#a7dcae"],
    lily: ["#8a6cc0", "#b094dc", "#d4c0f0", "#f0e6ff", "#fffaff"],
  });
  variants("mushReed", 2).forEach((id, k) => paint(id, (t) => {               // trzciny: najpierw tylne, ciemne, potem przednie; pałka ma ciemną główkę
    t.clear();
    for (let i = 0; i < 15; i++) {
      const x = 3 + t.rand() * 26, long = (k ? 0.72 : 1) * (15 + t.rand() * 16), lean = (x - 16) * 0.3 + (t.rand() - 0.5) * 5, tone = 0.1 + i / 15 * 0.42;
      for (let s = 0; s < long; s++) { const q = s / long, u = x + lean * q * q; dot(t, u, N - 1 - s, POND.reed, tone + q * 0.4); if (q < 0.7) dot(t, u + 1, N - 1 - s, POND.reed, tone + q * 0.3 - 0.12); }
    }
    if (!k) for (const [x, y] of [[9, 4], [20, 1], [26, 9]]) {
      t.line(x, y, x, N - 1, POND.reed, 0.45); t.rect(x - 1, y + 2, x + 1, y + 8, POND.head, (a, b) => (a < x ? 0.85 : a > x ? 0.15 : 0.5) - (b - y) * 0.02);
    }
  }, flat));
  variants("mushPad", 2).forEach((id, k) => paint(id, (t) => {                // liść lilii z góry: okrągły, z wycięciem i żyłkami
    t.clear(); const cut = [0.6, 3.8][k], R = [15, 10.4][k];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - cut, turn = Math.abs(((a % 6.2832) + 9.4248) % 6.2832 - 3.1416); if (d > R || (turn < 0.24 && d > 2)) continue;
      t.put(x, y, POND.pad, 0.46 + (Math.abs(Math.sin(a * 4)) * d < 1.4 && d > 3 ? 0.2 : 0) - (dx + dy) / 32 * 0.24 + (d > R - 1.7 ? 0.26 : 0));
    }
  }, flat));
  paint("mushLily", (t) => {                                                   // kwiat: jasnofioletowe płatki, w środku światełko
    t.clear();
    for (const [x, y, rx, ry, v] of [[9.5, 27.5, 4.2, 2.2, 0.2], [22.5, 27.5, 4.2, 2.2, 0.3], [11.5, 25, 2.6, 4.2, 0.4], [20.5, 25, 2.6, 4.2, 0.55], [16, 23, 2.8, 5, 0.65], [13.4, 27, 2.6, 3.6, 0.8],
      [18.6, 27, 2.6, 3.6, 0.9], [16, 28.2, 2.8, 2.6, 0.6]]) t.blob(x, y, rx, ry, POND.lily, v, 0, 0);
    t.rect(14, 24, 17, 26, LAND.gold, (x, y) => (x + y) % 2 ? 0.95 : 0.7);
  }, flat);

  // ---------- to, co się rusza: lampiony, wianki ze świeczką, ćmy ----------
  const THINGS = VX.puppet("mushThings", "mush"), any = (ramp, v = 0.6) => (x, y, z) => [ramp, v + (hash(Math.floor(x + 40), Math.floor(y + 40), Math.floor(z + 40), 3) - 0.5) * 0.3];
  const FLOWERS = [["#d86a8c", "#f3a3b8"], ["#e9dff8", "#ffffff"], ["#7f8fe0", "#b3c0ff"], ["#f0b04c", "#ffd98a"]].map((r) => r.map((c) => VX.rgb(c)));
  const LANTERN = { body: { at: [0, 0, 0], skins: [
    THINGS.skin([[-0.5, -3, -0.5, 0.5, 0, 0.5], [-2, -4.5, -2, 2, -3, 2], [-4, -6, -4, 4, -4.5, 4], [-3.5, -14, -3.5, 3.5, -12.6, 3.5], [-3.4, -13, -3.4, -2.4, -6, -2.4],
      [2.4, -13, -3.4, 3.4, -6, -2.4], [-3.4, -13, 2.4, -2.4, -6, 3.4], [2.4, -13, 2.4, 3.4, -6, 3.4]], any(LAND.wood, 0.45)),
    THINGS.skin([[-2.6, -12.8, -2.6, 2.6, -6, 2.6]], (x, y) => [TREE.lit, 0.95 - Math.abs(y + 9.6) * 0.09], { glow: 1 })] } };
  // Wianek na wodę: pleciony krąg liści, na nim kwiatki, w środku świeczka; płomyk drga osobno
  const LEAVES = [[-9, -1, -4, -5, 2.4, 4], [5, -1, -4, 9, 2.4, 4], [-4, -1, 5, 4, 2.4, 9], [-4, -1, -9, 4, 2.4, -5], [-7.6, -1, -7.6, -3.4, 2, -3.4], [3.4, -1, -7.6, 7.6, 2, -3.4],
    [-7.6, -1, 3.4, -3.4, 2, 7.6], [3.4, -1, 3.4, 7.6, 2, 7.6]];
  const PETALS = [[-8.4, 2, 1, -5.4, 4, 4], [5.4, 2, -3, 8.4, 4, 0], [-2.6, 1.6, 6.6, 0.4, 3.8, 9.6], [2.6, 1.4, 5.6, 5.4, 3.6, 8.4], [-6.8, 1.4, 5, -4.2, 3.4, 7.6], [6, 1.6, 2, 8.6, 3.6, 4.6],
    [-2, 1.8, -8.6, 1, 3.8, -5.8]];
  const WREATH = {
    ring: { at: [0, 0, 0], skins: [THINGS.skin(LEAVES, any(POND.pad, 0.62)), THINGS.skin(PETALS, (x, y, z) => [FLOWERS[Math.floor(Math.abs(x * 1.7 + z) / 4) % 4], y > 2.8 ? 0.9 : 0.3]),
      THINGS.skin([[-4, -0.6, -4, 4, 0.8, 4]], any(LAND.wood, 0.4)), THINGS.skin([[-1.6, 0.8, -1.6, 1.6, 8, 1.6]], (x, y) => [RIDGE.pale, 0.5 + y * 0.06])] },
    flame: { at: [0, 8, 0], parent: "ring", skins: [THINGS.skin([[-1.1, 8, -1.1, 1.1, 10.6, 1.1], [-0.6, 10.6, -0.6, 0.6, 12.4, 0.6]], (x, y) => [TREE.lit, y > 10.6 ? 0.4 : 0.95], { glow: 1.4 })] },
  };
  const WING = (s) => THINGS.skin([[-2.4, -0.3, s > 0 ? 0.4 : -4.4, 2, 0.3, s > 0 ? 4.4 : -0.4]], (x, y, z) => [RIDGE.pale, Math.abs(Math.abs(z) - 2.6) < 0.8 && Math.abs(x) < 1 ? 0.1 : 0.72]);
  const MOTH = {
    body: { at: [0, 0, 0], skins: [THINGS.skin([[-2, -0.7, -0.7, 2, 0.7, 0.7]], any(RIDGE.pale, 0.3))] },
    left: { at: [0, 0.4, -0.4], parent: "body", skins: [WING(-1)] }, right: { at: [0, 0.4, 0.4], parent: "body", skins: [WING(1)] },
  };
  THINGS.pack();

  // Mysz z domku w ścianie łowi ryby na jeziorze: łódka, wędka ze spławikiem, lampa na rufie, a pod spodem odbicie tego wszystkiego.
  // [obrazek, barwnik, pudełka w pikselach]; (0, 0, 0) = środek łódki na wodzie
  const SKIFF = [
    ["mushWood", [0.75, 0.75, 0.8], [[-18, 0, -6, 18, 3, 6], [-20, 5.4, -5.5, 20, 6, 5.5]]], ["mushWood", [1.05, 1, 1], [[-21, 3, -7, 21, 5.4, 7]]],
    ["mushWood", [1.35, 1.25, 1.2], [[-24, 5.4, -7, -17, 8, 7], [17, 5.4, -7, 25, 8.4, 7], [-20, 5.4, 5.5, 20, 6.6, 7], [4, 9, 2.6, 9, 11, 3.6], [8.6, 11, 2.6, 14, 13.4, 3.6],
      [13.6, 13.4, 2.6, 19, 16, 3.6], [18.6, 16, 2.6, 25, 18.4, 3.6], [-22.6, 8, -0.7, -21.2, 24, 0.7], [-22.6, 24, -0.7, -16, 25.2, 0.7]]],
    ["mushStem0", [0.42, 0.36, 0.44], [[-7.6, 12, -3.4, 0.6, 17.6, 3.4], [0.6, 12.4, -1.6, 2.6, 15, 1.6], [-7.8, 17.4, -5.4, -3.4, 22.6, -1], [-7.8, 17.4, 1, -3.4, 22.6, 5.4]]],
    ["mushCapblush0", [0.9, 0.55, 0.6], [[-7, 18.2, 5.4, -4.2, 21.8, 5.8]]],
    ["mushVine", [0.3, 0.3, 0.4], [[-0.6, 14.6, 3.4, 0.6, 16.2, 3.8], [2.6, 13.6, -0.7, 3.4, 14.8, 0.7]]],
    ["mushCapviolet0", [0.62, 0.72, 1.05], [[-7, 5.4, -3, 0, 12, 3], [-1, 8, 2.4, 5, 9.8, 4]]],
    ["mushPale", [1, 1, 1], [[24.6, 0, 2.9, 25.1, 18, 3.3], [23.8, 1, 2, 26, 3, 4.2]]], ["mushCapred0", [1, 1, 1], [[23.8, 0, 2, 26, 1, 4.2]]],
    ["mushLit", [1, 1, 1], [[-19.6, 17, -2, -15.6, 23, 2]], 1],
  ];
  // ==========================================================================
  //  Wygląd gruntu (pola opisane w terrain.js)
  // ==========================================================================
  // Obrazy 2 × 2 na dwóch rzędach korzeni, od kolumny FIRST co dwie. Doły zaczynają się zawsze w parzystej kolumnie, więc żaden obraz nie
  // jest przecięty; null = dół. Sąsiednie obrazy muszą mieć ten sam układ na wspólnym brzegu (AA obok AB, AB obok BA...).
  const FIRST = -6, WALL = [
    "calm", "join", "part", "join", "part", "mouse", "join", null,  "calm", "join", "gems", "part", "calm", null,  "part", "shells", "join", null,
    "knot", "garden", "part", "calm", "join", null,  "part", "bulbs", "join", "knot", "part", "calm"];
  const COURSE = [0, 2, 1, 0, 1, 2, 0, 2, 1, 2, 0, 1, 2, 1, 0, 2, 1, 1, 2, 0, 1, 0, 2, 1, 2, 0, 1, 2, 0, 1];
  // Skarpy na końcach krainy (terrain.js, bank): wysokość w połówkach klocka co pół klocka, wiersze od przodu w głąb, znaki od brzegu mapy na zewnątrz.
  // Tam kończy się mapa, więc skarpa od razu jest wyższa niż skok krowy (3.1 klocka): niższy stopień wyglądałby jak schody
  const BANK = { left: ["07778888", "07788899", "07788899", "77888999", "77889999", "78899999"], right: ["07778888", "07788888", "07778899", "77788899", "77888999", "78889999"] };
  // Co stoi na tylnych rzędach: [rodzaj, x, z, ...]. Zawsze w grupach, a między nimi oddech; za kolcami tylko niskie i ciemne paprocie.
  const DECOR = [
    ["fern", 1.1, -2.1, 0], ["fern", 1.9, -1.7, 1], ["cap", 0.6, -1.5, 9, "mushMint"], ["cap", 0.95, -1.75, 13, "mushMint"],
    ["laundry", 4.1, -1.72], ["fern", 6.9, -2.2, 0],
    ["stone", 10.5, -2, 1], ["fern", 11.2, -1.8, 1], ["cap", 10.9, -1.45, 8, "mushPale"],
    ["table", 13.6, -1.75], ["log", 16.6, -1.9, 1.7], ["fern", 18.9, -2.1, 0], ["fern", 19.4, -1.6, 1],
    ["fern", 22.4, -2.1, 1], ["fern", 25.6, -2.2, 1], ["cap", 26.3, -1.6, 14, "mushMint"], ["cap", 26.75, -1.8, 10, "mushMint"], ["cap", 26.0, -1.4, 7, "mushMint"],
    ["fern", 30.4, -2, 0], ["post", 31.4, -1.7], ["cap", 32.0, -1.5, 10, "mushPale"], ["cap", 32.35, -1.8, 13, "mushPale"], ["stone", 34.2, -2, 1.1], ["fern", 33.6, -2.2, 1],
    ["fern", 38.6, -2.1, 0], ["fern", 39.3, -1.7, 1], ["cap", 38.9, -1.4, 8, "mushMint"],
    ["fern", 42.5, -2, 1], ["cap", 42.9, -1.5, 11, "mushMint"], ["cap", 43.3, -1.7, 8, "mushMint"], ["fern", 45.5, -2.3, 0], ["bloom", 44.2, -1.42, 0], ["bloom", 44.55, -1.3, 1],
    ["bloom", 44.9, -1.48, 0], ["bloom", 45.18, -1.32, 2],
  ];

  function ground(g) {
    const { SIDE, BACK, was, trail, pick, topY, underGate, plant, dangle, lump, dome } = g, UNSEEN = { bottom: null, back: null };
    const underBank = (c, z) => z < 0 ? c < 0 || c >= g.cols : c < -1 || c > g.cols;      // tu na gruncie leży skarpa
    const sod = g.sod({ tuft: ["mushSod", 3], top: ["mushTop", 6], blades: ["mushEdge", 5], tapers: true });

    function picture(x, y, z, face) {
      const { cols, floorRow } = g, r = g.rows - 1 - y, covered = was(x, r - 1, z) || (r === floorRow && underBank(x, z)), turn = face === "left" ? 3 : face === "right" ? 5 : 0;
      if (face === "top") return covered ? pick("mushFresh", 5, x, y, z) : z === 0 && r === floorRow && trail(x) ? pick("mushPath", 6, x, y, z) : pick("mushTop", 6, x, y, z);
      const next = turn === 3 ? x - 1 : turn ? x + 1 : x;
      if (next < -SIDE || next >= cols + SIDE) return null;            // koniec gruntu daleko poza kadrem
      if (was(next, r, turn ? z : z + 1)) return covered ? pick("mushFresh", 5, x, y, z, turn) : pick("mushCut", 4, x, y, z, turn);      // odsłonięte dopiero przez kopanie
      if (!covered) return turn ? pick("mushFlatSide", 4, x, y, z, turn) : z === 0 && x < 0 ? "mushSideL" : z === 0 && x >= cols ? "mushSideR" : pick("mushSide", 8, x, y, z);
      if (turn) return y > 1 ? pick("mushFlatBody", 4, x, y, z, turn) : y ? pick("mushFlatStones", 3, x, y, z, turn) : pick("mushFlatWet", 3, x, y, z, turn);
      const i = x - FIRST >> 1, part = x - FIRST & 1;
      if (y > 3) return pick("mushBody", 3, x, y, z);                  // tylko pod skarpą na końcu krainy
      if (y > 1) return PANELS[WALL[i] || "calm"].tiles[3 - y][part];
      return y ? STONES[COURSE[i]][0][part] : pick("mushWet", 6, x, y, z);
    }

    // spód platformy: grudy tej samej ziemi i zwisające korzenie; w przejściu na jeden klocek wystają tylko ich końce, żeby nie wisiały krowie przed twarzą
    function under(b, p, c, y) {
      const rnd = (i) => hash(c, y, 3, i), high = y + (was(c, g.rows + 1 - y) ? 0.45 : 0.02);
      for (let i = 0; i < 3; i++) if (rnd(i) < 0.85) lump(b, c + 0.2 + i * 0.3 + (rnd(i + 4) - 0.5) * 0.15, y, 0.1 + (rnd(i + 8) - 0.5) * 0.35, 6 + Math.floor(rnd(i + 12) * 7),
        3 + Math.floor(rnd(i + 16) * 4), 8, "mushSide" + i, { hang: true, ao: [0.85, 0.6] });
      for (let i = 0; i < 3; i++) dangle(p, "mushHang" + Math.floor(rnd(i + 20) * 3), c + 0.18 + i * 0.32 + (rnd(i + 24) - 0.5) * 0.14, high, 0.352 - (i % 2) * 0.24);
    }
    // świeża dziura: na dnie okruchy ziemi
    function hole(b, p, c, y) {
      for (let i = 0; i < 6; i++) {
        const s = 2 + Math.floor(hash(c, y, i, 91) * 3);
        lump(b, c + 0.12 + hash(c, y, i, 92) * 0.76, y, -0.42 + hash(c, y, i, 93) * 0.7, s + 1, s, s, "mushFresh" + i % 5, { ao: [0.9, 0.6] });
      }
    }
    // niskie kępki na przednim brzegu: zasłaniają najwyżej racice
    function top(b, p, c, y) {
      for (let i = 0, many = Math.floor(hash(c, y, 1, 50) * 2.8); i < many; i++) {
        plant(p, "mushLow" + Math.floor(hash(c, y, i, 52) * 2), c + 0.15 + hash(c, y, i, 53) * 0.7, y + 1, 0.42 + hash(c, y, i, 54) * 0.07, { flip: i % 2 > 0, sway: 0.3 });
      }
    }

    // ---------- tylne rzędy ----------
    const post = (b, x0, y0, z0, x1, y1, z1, skin = "mushPost", o = {}) => b.box(x0, y0, z0, x1, y1, z1, { all: skin, ...UNSEEN }, { ao: [1, 0.7], ...o });
    const decor = {
      cap: (b, p, ...rest) => cap(b, ...rest), fern: (b, p, x, y, z, i) => plant(p, "mushFern" + i, x, y - 0.03, z, { turn: (hash(x * 10, 5) - 0.5) * 0.5, flip: hash(x * 10, 6) < 0.5, sway: 0.5 }),
      bloom: (b, p, x, y, z, i) => plant(p, "mushBloom" + i, x, y - 0.02, z, { sway: 0.5 }),
      stone(b, p, x, y, z, s) { dome(b, x, y - 0.05, z, 21 * s, 12 * s, "mushSlab", "mushTop1"); dome(b, x + 0.4 * s, y - 0.06, z + 0.16, 11 * s, 6 * s, "mushSlab"); },
      // pranie z mysiego domu, który jest w ścianie tuż pod spodem
      laundry(b, p, x, y, z) {
        post(b, x - 0.04, y - 0.1, z - 0.04, x + 0.04, y + 0.86, z + 0.04); post(b, x + 1.66, y - 0.1, z - 0.04, x + 1.74, y + 0.8, z + 0.04);
        for (const [a, c, h] of [[0, 0.3, 0.79], [0.3, 0.7, 0.74], [0.7, 1.1, 0.71], [1.1, 1.45, 0.73], [1.45, 1.7, 0.76]]) post(b, x + a, y + h, z - 0.012, x + c, y + h + 0.03, z + 0.012, "mushPale");
        for (const [name, at, h] of [["mushSock", 0.28, 0.79], ["mushSock", 0.48, 0.76], ["mushShirt", 0.86, 0.75], ["mushSock", 1.22, 0.75], ["mushSock", 1.42, 0.76]])
          dangle(p, name, x + at, y + h + 0.01, z + 0.03);
      },
      // stolik z płaskiego grzyba, dwa stołki i dzbanek z kubkiem
      table(b, p, x, y, z) {
        post(b, x - 0.07, y - 0.05, z - 0.07, x + 0.07, y + 0.34, z + 0.07, "mushStem0");
        for (const [a, d, h0, h1, skin] of [[0.34, 0.2, 0.34, 0.38, "mushGill"], [0.42, 0.16, 0.38, 0.47, "mushCaporange0"], [0.3, 0.27, 0.38, 0.47, "mushCaporange0"]])
          b.box(x - a, y + h0, z - d, x + a, y + h1, z + d, { ...laid(skin, a, d), ...UNSEEN }, { ao: [1, 0.7] });
        post(b, x - 0.19, y + 0.47, z - 0.08, x - 0.03, y + 0.6, z + 0.08, "mushPale"); post(b, x - 0.15, y + 0.6, z - 0.05, x - 0.07, y + 0.64, z + 0.05, "mushWart");
        post(b, x - 0.03, y + 0.52, z - 0.02, x + 0.03, y + 0.56, z + 0.02, "mushPale");
        post(b, x + 0.14, y + 0.47, z - 0.04, x + 0.22, y + 0.54, z + 0.04, "mushPale");
        cap(b, x - 0.72, y - 0.1, z + 0.08, 11, "mushPale"); cap(b, x + 0.72, y - 0.08, z + 0.02, 11, "mushPale");
      },
      // omszała kłoda z hubami
      log(b, p, x, y, z, long) {
        for (const [h, d, cut] of [[0.24, 0.17, 0], [0.34, 0.11, 0.02]])
          b.box(x + cut, y + 0.14 - h / 2, z - d, x + long - cut, y + 0.14 + h / 2, z + d, { all: "mushWood", left: "mushPost", right: "mushPost", ...UNSEEN }, { ao: [1, 0.6] });
        for (const [a, c] of [[0.1, 0.62], [0.72, 1.3]]) b.box(x + a, y + 0.3, z - 0.12, x + c, y + 0.36, z + 0.13, { all: "mushTop2", ...UNSEEN });
        for (const [a, h, w] of [[0.34, 0.2, 0.22], [0.56, 0.12, 0.16], [1.12, 0.17, 0.2]]) {
          post(b, x + a, y + h, z + 0.16, x + a + w, y + h + 0.05, z + 0.28, "mushCaporange1"); post(b, x + a + 0.03, y + h - 0.03, z + 0.16, x + a + w - 0.03, y + h, z + 0.23, "mushPale");
        }
        cap(b, x + long - 0.2, y + 0.3, z, 7, "mushMint");
      },
      // krzywy słupek z ramieniem; lampion na nim wisi i buja się osobno (mushLife)
      post(b, p, x, y, z) {
        post(b, x - 0.05, y - 0.1, z - 0.05, x + 0.05, y + 0.6, z + 0.05); post(b, x - 0.01, y + 0.6, z - 0.045, x + 0.08, y + 1.16, z + 0.045);
        post(b, x - 0.06, y + 1.1, z - 0.04, x + 0.42, y + 1.17, z + 0.04, "mushWood"); dome(b, x - 0.02, y - 0.05, z + 0.04, 9, 5, "mushSlab");
      },
    };
    // duży grzyb na skarpie
    function tall(b, x, y, z, high, R, skin, bell) {
      const ring = (r, y0, y1, tile, o) => round(b, x, z, r, y0, y1, tile, { under: true, deep: 0.8, ...o });
      ring(R * 0.24, y - 0.4, y + high * 0.4, "mushStem0", { ao: [1, 0.6] }); ring(R * 0.18, y + high * 0.4, y + high, "mushStem1", { ao: [0.75, 1] });
      ring(R * 0.84, y + high - 0.1, y + high, "mushGill", { glow: 0.3 });
      const steps = bell ? [[1, 0.28], [0.9, 0.34], [0.74, 0.34], [0.54, 0.3], [0.3, 0.2]] : [[1, 0.24], [0.93, 0.24], [0.76, 0.2], [0.5, 0.14]];
      steps.reduce((at, [r, h], i) => { ring(R * r, at, at + R * h, skin + i % 2, { ao: [1, 0.8] }); return at + R * h; }, y + high);
    }

    const SLOPE = {
      heights: BANK, top: ["mushTop", 6], side: ["mushSide", 8], body: ["mushBody", 3], flatSide: ["mushFlatSide", 4], flatBody: ["mushFlatBody", 4], blades: ["mushEdge", 5],
      grow: (p, x, y, z, n, i, k) => { if (hash(i, k, n, 15) < 0.3) plant(p, "mushFern1", x, y, z, { flip: n > 0, sway: 0.4 }); },
    };
    // tu trawa jest niska
    const bare = new Set(DECOR.flatMap(([kind, x, , long = 1]) => kind === "table" || kind === "log" ? [-1, 0, 1].map((i) => Math.floor(x + (kind === "log" ? long / 2 : 0)) + i) : []));
    function still(b, p) {
      const { rows, cols } = g;
      for (let c = -SIDE; c < cols + SIDE; c++) for (let z = -1; z >= -BACK; z--) {
        const y = topY(c, z) - 1, r = rows - 1 - y;
        if (y < 0 || underBank(c, z)) continue;
        if (!was(c - 1, r, z)) sod(b, p, c, y, z, "left");
        if (!was(c + 1, r, z)) sod(b, p, c, y, z, "right");
        if (z === -1 && underGate(c)) continue;
        // Rzędy źdźbeł. Pas od -0.75 do -1.15 zostaje niski, bo chodzą tamtędy małe zwierzęta; dalej im gęściej, tym wyżej
        const rich = bare.has(c) ? 0 : smoothstep(0.35, 0.7, noise(c * 0.45, 3, 23));
        for (const [at, high] of z === -1 ? [[-0.66, 4], [-1.24, 4 + rich * 5]] : [[-1.66, 4 + rich * 8], [-2.3, 5 + rich * 9]]) {
          const H = Math.round(high) * PX, tile = VX.tex.layer(pick("mushHem", 3, c, y, z, Math.floor(-at * 4)));
          p.quad([[c, y + 1, at], [c + 1, y + 1, at], [c + 1, y + 1 + H, at], [c, y + 1 + H, at]], [0, 0.8, 0.6], [[0, 0], [1, 0], [1, H], [0, H]], tile, { ao: [0.7, 0.7, 1, 1], wave: [0, 0, 0.25, 0.25] });
        }
      }
      for (const [kind, x, z, ...more] of DECOR) { const y = topY(Math.floor(x), z > -1.5 ? -1 : -2); if (y > 0) decor[kind](b, p, x, y, z, ...more); }
      const l = g.bank(b, p, -1, SLOPE), r = g.bank(b, p, 1, SLOPE), on = (at, ...rest) => tall(b, ...at, ...rest);
      on(l(4, 4), 2.5, 1.5, "mushCapviolet", true); on(l(6.6, 3), 1.5, 1.05, "mushCapviolet", true); on(l(1.6, 5), 1.1, 0.75, "mushCapviolet", true);
      on(r(4, 4), 2.1, 1.35, "mushCaporange", false); on(r(6.4, 3), 1.3, 0.95, "mushCaporange", false);
      for (const [at, w] of [[l(2.4, 2), 12], [l(3.1, 2), 8], [r(2.6, 2), 12], [r(1.8, 3), 9]]) cap(b, ...at, w, "mushMint");
    }
    return { picture, edge: sod, top, under, hole, still, mass: underBank, lawn: () => true, cracks: "mushCrack" };
  }
  // ==========================================================================
  //  Kolce i brama (miary i pola k: props.js, w pikselach)
  // ==========================================================================
  // Stalowe zęby stoją tam, gdzie wszędzie, ale trzyma je splątana jeżyna: dwa grube pędy pod rzędami zębów, cieńsze łuki między nimi,
  // ciernie i parę listków. Nad dołem nie ma ziemi, więc pędy zahaczają się o jego brzegi, a pod spodem zwisają pętle.
  function bramble(b, { n, W, c, ground, TOP, tooth, brick }) {
    const LONG = 4, dark = { ao: [1, 0.7] }, thorn = { tint: [1.7, 1.5, 1.5] }, rnd = (i, k) => hash(c, i, k, 61);
    // pęd: łańcuch klocków wzdłuż krzywej at(x) = [y, z], w = grubość; prickly = co który klocek ma cierń
    const vine = (x0, x1, at, w, salt, prickly = 2) => {
      for (let x = x0, i = 0; x < x1 - 0.01; x += LONG, i++) {
        const to = Math.min(x1, x + LONG), [y, z] = at((x + to) / 2), [ya] = at(x), [yb] = at(to), h = Math.max(w, Math.abs(yb - ya) + w * 0.7) / 2;
        brick([x, y - h, z - w / 2, to + 0.4, y + h, z + w / 2], "mushVine", { ...dark, tint: [0.92 + rnd(i, salt) * 0.2, 1, 1] });
        if (i % prickly === 1) {
          const up = rnd(i, salt + 1) < 0.7, a = Math.min(x1 - 1.1, x + 1 + rnd(i, salt + 2) * 2);
          brick(up ? [a, y + h, z - 0.4, a + 1.1, y + h + 1.8, z + 0.7] : [a, y - 0.6, z + w / 2, a + 1.1, y + 0.5, z + w / 2 + 1.6], "mushVine", thorn);
        }
      }
    };
    const bare = ground.every((g) => !g), over = bare ? 5 : -1.5, sag = (x) => bare ? -Math.sin(clamp(x / W, 0, 1) * Math.PI) * 1.4 : 0;      // nad dołem końce leżą na brzegach ziemi
    for (const [z, s] of [[-7.6, 1], [7.6, 4]]) vine(-over, W + over, (x) => [3 + 1.1 * Math.sin(x * 0.21 + s) + sag(x), z + 1.5 * Math.sin(x * 0.16 + s * 2)], 4.4, s);
    vine(-over + 2, W + over - 2, (x) => [3.6 + 1.6 * Math.sin(x * 0.19 + 2.4) + sag(x), 7.4 * Math.sin(x * 0.098 + 0.6)], 3.2, 7, 3);      // cieńszy plącze się między rzędami
    // łuki przed zębami
    for (let i = 0; i < n * 2; i++) {
      const x = Math.min(W - 13.6, (i + 0.25 + rnd(i, 9) * 0.3) * N / 2);
      vine(x, x + 13, (a) => [4 + 6.5 * Math.sin((a - x) / 13 * Math.PI), 9.6 - i % 2 * 1.4], 2, 20 + i, 2);
    }
    if (bare) for (const [x0, x1, deep, z] of [[4, 36, 12, 5], [26, W - 3, 17, -3], [W * 0.3, W * 0.75, 7, 9]])
      vine(x0, x1, (x) => { const q = (x - x0) / (x1 - x0); return [2 - deep * 4 * q * (1 - q), z]; }, 2.4, 40 + x0, 3);
    const one = (x, z) => { brick([x - 2.7, 4, z - 2.7, x + 2.7, 6.4, z + 2.7], "mushVine", { ao: [1, 0.8], tint: [0.8, 0.8, 0.9] }); tooth(x, 5, z, TOP - hash(Math.round(x), Math.round(z), n) * 1.1); };
    for (let i = 1; i < n * 3; i++) one(i * N / 3, -7.6);
    for (let i = 0; i < n * 3; i++) one((i + 0.5) * N / 3, 7.6);
    // listki
    for (let i = 0; i < n * 3; i++) {
      const x = Math.min(W - 3, (i + rnd(i, 11)) * N / 3), y = 5 + rnd(i, 12) * 3;
      brick([x, y, 9.8, x + 2.4, y + 1.6, 10.9], "mushTop0", dark); brick([x + 1.4, y - 1.2, 9.8, x + 3, y, 10.8], "mushTop1", dark);
    }
  }

  const GATE = VX.gate("mush", {
    stone: ["#322b4a", "#484063", "#61597c", "#7d7496", "#9c93b0", "#bdb4c9", "#dfd8e4"], moss: ["#1f5c62", "#2f8678", "#52b698", "#8be0b8", "#c6fbdc"],
    draw(b, { brick }) {
      // mech: poduchy na nadprożu i głowicach, a z nich zwisają sople różnej długości
      for (const [x0, x1, y, z0, z1] of [[-50, -37, 91, -44, -17], [-37, -24, 91, -46, -14.6], [22, 33, 91, -45, -15], [33, 49, 91, -46, -16], [-51, -40, 64, -40, -14],
        [41, 51, 64, -42, -14.4], [-9, 8, 95, -42, -16]])
        brick([x0, y - 0.6, z0, x1, y + 2.4, z1], { all: "mushTop2", bottom: null, back: null }, { ao: [1, 0.8] });
      for (let i = 0; i < 34; i++) {
        const x = -50 + i * 3, l = 3 + Math.floor(hash(i, 3, 62) ** 2 * (Math.abs(x) > 28 ? 17 : 5)); if (Math.abs(x) < 12) continue;
        brick([x, 92 - l, -16, x + 3, 92, -14.6 + hash(i, 4, 62)], { all: "mushTop" + i % 5, back: null }, { ao: [1, 0.55] });
      }
      for (const [x0, x1, y, s] of [[-50, -28, 0, 1], [28, 50, 0, 2]]) for (let x = x0; x < x1; x += 4) {
        const h = 2 + hash(x, s, 63) * 4;
        brick([x, y, -16, x + 4, y + h, -13.6 + hash(x, s, 64) * 1.6], { all: "mushTop1", back: null, bottom: null }, { ao: [1, 0.6] });
      }
      // korzenie, takie same jak w ścianie, wspinają się po prawym słupie i rozchodzą przy głowicy
      for (const [x0, y0, y1, w, bend, lean] of [[45, 0, 63, 4.4, 2.6, -5], [33, 0, 40, 3.2, -2, 6], [41, 34, 60, 2.4, 1.6, -9]]) for (let y = y0; y < y1; y += 3) {
        const q = (y - y0) / (y1 - y0), x = Math.round((x0 + lean * q + bend * Math.sin(q * 7)) * 2) / 2, half = Math.max(1, w * (1 - q * 0.45)) / 2;
        brick([x - half, y, -16.4, x + half, Math.min(y1, y + 3.6), -14.9 + half * 0.7], { all: "mushStem" + (y / 3 & 1), back: null }, { tint: [0.92, 0.76, 0.9] });
      }
      // ramię z drewna, na którym wisi lampion (mushLife)
      brick([-63, 64.6, -28, -46, 67.4, -24.6], { all: "mushWood", back: null }, { ao: [1, 0.8] }); brick([-53, 57, -27.6, -50.4, 65, -25], { all: "mushPost", back: null }, { ao: [1, 0.8] });
      // świecące grzybki: rodzina przy lewym słupie, dwa na nadprożu, jeden na prawej głowicy
      const m = b.m; b.transform(new THREE.Matrix4().copy(m).scale(new THREE.Vector3(N, N, N)));      // od tej chwili w klockach
      for (const [x, y, z, w] of [[-1.72, 0, -0.42, 13], [-1.42, 0, -0.36, 9], [-1.98, 0, -0.5, 8], [1.7, 0, -0.42, 10], [-1.2, 2.9, -0.62, 10], [-0.92, 2.9, -0.56, 7], [1.36, 2.02, -0.52, 8]])
        cap(b, x, y, z, w, "mushMint", y ? 0.02 : 0);        // brama stoi równo na ziemi, nic nie schodzi pod nią
      b.transform(m);
    },
  });

  // ==========================================================================
  //  Las: wszystko, co stoi za grzbietem
  // ==========================================================================
  const PLAIN = [1.001, 1.001, 1.001, 1.001];                                 // słońce ledwie ponad 1: kit.js nie dzieli takiej ściany na kawałki po cień, którego w oddali i tak nie widać

  // Kształty kapeluszy: d = 0 pośrodku .. 1 na brzegu; wysokość = (1 - d^p)^q
  const SHAPE = { dome: [2.3, 0.6], bell: [1.9, 0.95], flat: [2.2, 0.5] };

  // Miejsca wspólne dla lasu i świateł (y względem ścieżki F). Trzy domy; lina mostu między pomostami dwóch ostatnich
  const HOME = [4.5, 0, -12], WEST = [28.5, 0.5, -17.5], EAST = [40, 0.5, -18], DECK = { west: 3.3, east: 3.6, r: 2.6 };
  const ROPE = { from: [WEST[0] + 2.5, WEST[1] + DECK.west], to: [EAST[0] - 2.5, EAST[1] + DECK.east], z: -17.75, sag: 1.1 };
  const ropeAt = (t) => [lerp(ROPE.from[0], ROPE.to[0], t), lerp(ROPE.from[1], ROPE.to[1], t) - ROPE.sag * 4 * t * (1 - t)];
  // okna i judasze domów: [dom, x, y, z od osi domu, promień]
  const PANES = [
    [HOME, 1.3, 1.7, 1.95, 0.32], [HOME, -1.55, 2, 2.02, 0.26], [HOME, 1.95, 5.32, 4.87, 0.38],
    [WEST, -0.75, 4.5, 1.5, 0.26], [WEST, 0.55, 1.35, 1.95, 0.3], [EAST, 0.8, 5.2, 1.6, 0.3], [EAST, -0.4, 1.7, 2.05, 0.34],
  ];
  const DOORS = [[HOME, -0.35, 0.95, 2.38, 0.72], [WEST, 0.25, 4.05, 1.75, 0.52], [EAST, -0.35, 4.35, 1.8, 0.52]];
  // Leśne jezioro za ścieżką. Nie ma tam gruntu: przez otwór widać tło, a w nim wodę, którą maluje pool() w kodzie nieba (niżej).
  // Brzeg ma pół klocka wysokości, górna połowa to on sam, dolna to jego odbicie, więc woda (LAKE.y) wypada w jego środku.
  const FAR = -0.5, LAKE = { x: 16.2, z: -26, rx: 8, rz: 10.6, y: FAR - 0.25 };
  const lake = (x, z) => ((x - LAKE.x) / LAKE.rx) ** 2 + ((z - LAKE.z) / LAKE.rz) ** 2 + (noise(x * 0.4, z * 0.3, 31) - 0.5) * 0.5;      // poniżej 1 = woda
  // Dalekie rzędy: rodziny po trzy (wysoki, średni, mały) z odstępami, im dalej, tym bledsze. Niskie, żeby nad nimi świecił
  // horyzont i księżyc. [z, środki rodzin, wysokość i promień największego, bok kostki, barwnik]
  const ROWS = [
    [-27, [-13, 9.5, 49, 66], 4.6, 2, 0.5, [0.62, 0.6, 0.84]],
    [-37, [-30, -17, -3, 5, 26, 35, 47, 53, 67, 80], 5.6, 2.7, 0.5, [0.95, 0.88, 1.04]],
    [-51, [-41, -27, -13, 0, 12, 29, 41, 58, 73, 90], 6.4, 3.7, 1, [1.14, 1.02, 1.1]],
    [-71, [-52, -34, -20, -4, 7, 20, 37, 52, 63, 82, 101], 7, 5, 1, [1.3, 1.1, 1.12]],
  ];
  const tallOf = (i, j) => 0.72 + hash(i, j, 4) * 0.42;                        // jaką częścią tej wysokości jest i-ta rodzina rzędu j
  const BOAT = [14.6, LAKE.y, -18.4], JETTY = 17.4;                           // łódka myszy i lewy brzeg pomostu, przy którym stoi
  const WELL = [43.6, -13.6];                                                   // studnia z żurawiem [x, z]
  // Skraj polany nad urwiskiem: [od której kolumny, z pierwszego rzędu]. Przy domu bliżej, bo jest tam schodek i ścieżka
  const BRINK = [[-99, -9], [-2, -8], [10, -9], [19, -10], [23, -9], [26, -8], [29, -9], [32, -10], [36, -9], [41, -10], [44, -9], [51, -10]];
  const brink = (x) => { let z = 0; for (const [from, row] of BRINK) if (x >= from) z = row; return z; };
  const LAMP_POST = [8.4, -9.2, 2.5];                                          // x, z, wysokość słupka przy ścieżce; krążą przy nim ćmy
  const WREATHS = [[14.3, 1.5], [33.8, 1.45], [45.3, 1.6], [5.5, 4.6], [25.4, 5.4]];      // wianki na wodzie [x, z]; dwa ostatnie widać tylko w wysokim oknie

  VX.add("mush", (env) => {
    const { scene, own, world } = env, F = world.floor, layer = VX.tex.layer, layers = (base, n) => variants(base, n).map(layer);

    // drugi brzeg jeziora w odbiciu: największe grzyby rzędów stojących za wodą, od najdalszych: [x, z, wysokość trzonu, promień kapelusza]
    const MIRROR = ROWS.flatMap(([z, centers, high, R], j) => centers.map((x, i) => [x, z, high * tallOf(i, j), R])).filter(([x, z]) => z < LAKE.z - LAKE.rz && Math.abs(x - LAKE.x) < 22).reverse();
    VX.sky(env, {
      ramp: ["#ffc4a8", "#f9abb0", "#e092b8", "#bd7cbe", "#9668b8", "#7156a6", "#544490", "#3f3578", "#30285f"],
      inks: { moon: "#fff4e0", mare: "#ecd0d0", rim: "#f7c3cf", star: "#ffeedd", streak: "#ffb7ae", deep: "#6f4f94" },
      uniforms: { uEye: { value: env.camera.position }, uMirror: { value: MIRROR.map((m) => new THREE.Vector4(...m)) } },
      code: `
uniform vec3 uEye;
uniform vec4 uMirror[ ${MIRROR.length} ];
// Jezioro: z położenia kamery wychodzi punkt wody, na który patrzymy (x, z). Każdy rząd fal przesuwa odbicie trochę inaczej.
vec3 pool( vec2 p, vec2 c, float high, float far ) {
  float x = uEye.x + p.x * far / 57.2958, z = uEye.z - far, row = floor( z / ( z < - 28.0 ? 1.8 : 0.9 ) ), sway = noise( vec2( row * 0.73, uTime * 0.12 + row * 0.2 ) ) - 0.5;
  vec3 s = ramp( ( z + 33.0 ) * 0.17 + 1.2 + sway * 0.8, c ) * vec3( 0.95, 0.88, 0.98 );
  for ( int i = 0; i < ${MIRROR.length}; i ++ ) {                      // grzyby z drugiego brzegu: x, z, wysokość trzonu, promień
    vec4 m = uMirror[ i ]; float away = uEye.z - m.y, dx = abs( uEye.x + ( p.x + sway * 0.9 ) * away / 57.2958 - m.x ), up = high * ( away / far - 1.0 ) - m.z;
    if ( up < 0.0 ? dx < m.w * 0.24 : dx * dx + up * up * 1.5 < m.w * m.w ) s = mix( deep, rim, clamp( ( away - 60.0 ) / 50.0, 0.0, 0.6 ) );
  }
  float moonlit = 2.3 * ( 0.45 + 0.9 * noise( vec2( row * 1.7, uTime * 0.09 ) ) ) * smoothstep( - 13.0, - 25.0, z ); if ( abs( p.x - 8.2 - sway * 1.6 ) < moonlit ) s = mix( s, moon, 0.72 );
  // drobne fale: poziome kreski, jaśniejsze i ciemniejsze
  float lot = chance( vec2( floor( ( x + chance( vec2( row, 3.0 ) ) * 9.0 + uTime * 0.06 ) / 1.6 ), row ) ), beat = 0.5 + 0.5 * sin( uTime * 0.6 + lot * 60.0 );
  return lot > 0.8 && beat > 0.3 ? mix( s, streak, 0.5 ) : lot < 0.14 ? s * 0.84 : s;
}
vec3 sky( vec2 p, vec2 c ) {
  float high = uEye.y - ${(F + LAKE.y).toFixed(2)}, far = p.y < 0.0 ? high * 57.2958 / - p.y : 1e3;
  if ( uEye.z - far > ${(LAKE.z - LAKE.rz * 1.3).toFixed(1)} ) return pool( p, c, high, far );
  float west = smoothstep( 20.0, -26.0, p.x ), v = p.y * mix( 1.08, 0.84, west ) - west * 0.35;
  vec3 s = ramp( v + ( noise( p * vec2( 0.12, 0.5 ) ) - 0.5 ) * 0.7, c );
  // smugi obłoków, długie i płaskie, podświetlone od dołu
  float smudge = cloudy( p * vec2( 0.09, 0.75 ) + vec2( uTime * 0.004, 0.0 ) ) - abs( p.y - 3.4 ) * 0.05;
  if ( smudge > 0.6 ) s = mix( s, streak, 0.28 + 0.2 * west );
  s += star * stars( c, 0.9965 ) * smoothstep( 2.4, 6.0, p.y );
  // księżyc: wielki, blady, z morzami; tło stoi w miejscu, więc zawsze jest na prawo od środka
  vec2 m = p - vec2( 8.2, 3.6 ); float r = length( m );
  if ( r > 2.5 ) s = mix( s, rim, 0.34 * step( grid( c ), 1.0 - ( r - 2.5 ) / 1.5 ) );
  else { float sea = noise( m * 0.62 + 3.1 ) + ( r > 2.2 ? 0.1 : 0.0 ); s = mix( moon, mare, sea > 0.6 ? 0.85 : sea > 0.52 ? 0.4 : 0.0 ); }
  return s;
}` });

    // ---------- grunt za grzbietem ----------
    // Do grzbietu podchodzi woda, za nią stoi ciemne urwisko, a dopiero na nim leży falista polana: domy na pagórkach, między nimi doliny,
    // w których leży mgła. Przez doły widać więc tylko wodę i skałę, nic, na czym dałoby się stanąć.
    const X0 = -24, X1 = 74, Z0 = -31, Z1 = -7, WIDE = X1 - X0, DEEP = Z1 - Z0 + 1, LOW = F - 1, END = F + FAR;
    const [home, west, east] = [HOME, WEST, EAST].map(([x, y, z]) => ({ x, y: F + y, z }));
    const HILLS = [[home, 3.4, 7], [west, 3, 7], [east, 3, 7], [{ x: -8, z: -14, y: F }, 2, 6], [{ x: 57, z: -19, y: F }, 3, 9], [{ x: 34.5, z: -11.5, y: F - 0.5 }, 1.5, 4]];
    const heights = new Float32Array(WIDE * DEEP);
    for (let k = 0; k < DEEP; k++) for (let i = 0; i < WIDE; i++) {
      const x = X0 + i + 0.5, edge = brink(x), z = Math.min(Z0 + k, edge);      // nad wodą tabela powtarza skraj polany, więc grunt nie rysuje tam boków
      let y = LOW + Math.max(0, -9 - z) * 0.05 + (noise(x * 0.13, z * 0.16, 6) - 0.5) * smoothstep(-8, -13, z) * 1.5;
      for (const [h, near, far] of HILLS) y = lerp(h.y, y, smoothstep(near, far, Math.hypot(x - h.x, z - h.z)));
      if (z === edge) y = clamp(y, F - 1, F - 0.5);
      const wet = lake(x, z); y = lerp(END, y, smoothstep(Z0 + 1, Z0 + 5, z) * smoothstep(1.1, 2, wet));      // ostatnie rzędy i brzeg jeziora schodzą się z dalekim gruntem
      heights[k * WIDE + i] = wet < 1 ? END - 0.5 : Math.round(y * 2) / 2;
    }
    const floor = (x, z) => heights[clamp(Math.round(z - Z0), 0, DEEP - 1) * WIDE + clamp(Math.floor(x - X0), 0, WIDE - 1)];

    const carve = VX.shapes.sculptor(env), S = VX.scenery({ x: [X0, X1], y: [0, 24], z: [Z0, Z1] });
    const SKIN = {
      red: [{ tiles: layers("mushCapred", 2) }], orange: [{ tiles: layers("mushCaporange", 2) }], violet: [{ tiles: layers("mushCapviolet", 2) }], blush: [{ tiles: layers("mushCapblush", 2) }],
      far: [{ tiles: layers("mushFar", 2) }],
      wart: [{ tiles: [layer("mushWart")] }], stem: [{ tiles: layers("mushStem", 2) }], plank: [{ tiles: [layer("mushPlank")] }],
      gill: [{ tiles: [layer("mushGill")], glow: 0.3 }, { tiles: [layer("mushGillX")], glow: 0.3 }],
    };

    // Grzyb: x, z = miejsce; high = wysokość trzonu; base, neck = jego promień przy ziemi i pod kapeluszem; R, H = promień i wysokość kapelusza;
    // s, h = bok i wysokość stopnia; spots = [[kąt, odległość od środka 0..1, promień]...]; ring = na jakiej części trzonu jest kołnierz (0 = bez); lean = przesunięcie czubka w prawo;
    // slip = o ile cała siatka klocków jest przesunięta. Ściany dwóch brył w jednej płaszczyźnie migają, więc zachodzące na siebie muszą się różnić.
    const SKEW = 0.06, shade = [1, 1, 1], dye = (r, g, b) => { shade[0] = r; shade[1] = g; shade[2] = b; return shade; };
    function mushroom(K, { x, z, y = floor(x, z), high, base = 1.3, neck = 0.9, R, H, shape = "dome", cap = "red", s = 0.5, h = s / 2, spots = [], ring = 0, lean = 0, far = null, slip = 0 }) {
      const snap = (v) => Math.round(v / s) * s, [p, q] = SHAPE[shape], lip = Math.max(h, 0.1 * H);
      const cx = snap(x + lean) + slip, cz = snap(z) - slip, Y = Math.round((y + high) / h) * h + slip, g = far ? 0 : Math.max(h, Math.round(0.09 * H / h) * h);
      const top = (d) => lip + (H - lip) * Math.max(0, 1 - d ** p) ** q;
      const away = (px, pz) => { const a = px - cx, b = pz - cz; return Math.sqrt(a * a + b * b) / R * (1 + 0.04 * (a * b) / (a * a + b * b + 0.01)); };
      const out = (px, py, pz) => [(px - cx) / R * 0.9, clamp((py - Y) / H, 0, 1) * 0.8 + 0.1, (pz - cz) / R * 0.9];
      const n = Math.ceil(R * 1.05 / s), box = (r, low, tall, to) => [[cx - r * s, low, cz - r * s], [r * 2, Math.ceil((tall - low) / to), r * 2]];
      // kapelusz: ku brzegowi ciemniejszy i chłodniejszy
      carve(K, ...box(n, Y, Y + H + h, h), s, h, (px, pz) => { const d = away(px, pz); return d < 1 ? [Y, Y + top(d)] : null; }, {
        skins: SKIN[cap], round: out, plain: !!far, mark: !far,
        tint: (px, py) => {
          const v = clamp((py - Y) / H, 0, 1); return far ? dye(far[0] * (0.92 + v * 0.16), far[1] * (0.92 + v * 0.16), far[2]) : dye(0.8 + v * 0.3, 0.74 + v * 0.36, 0.88 + v * 0.16);
        },
      });
      // blaszki
      if (g) carve(K, ...box(n, Y - g, Y, h), s, h, (px, pz) => away(px, pz) < 0.88 ? [Y - g, Y] : null,
        { skins: SKIN.gill, skin: (id, px, py, pz) => id === "bottom" && Math.abs(px - cx) > Math.abs(pz - cz) ? 1 : 0, round: out });
      // brodawki: kremowe łaty, wszędzie o jeden klocek (e) grubsze niż to, co pod nimi; crown = wierzch kapelusza nad punktem, po zaokrągleniu do stopni
      const crown = (px, pz) => { const d = away(cx + (Math.floor((px - cx) / s) + 0.5) * s, cz + (Math.floor((pz - cz) / s) + 0.5) * s); return d < 1 ? Y + Math.round(top(d) / h) * h : -99; };
      for (const [a, d, r] of spots) {
        const u = cx + Math.cos(a * Math.PI / 180) * d * R, v = cz + Math.sin(a * Math.PI / 180) * d * R, w = Y + top(d), e = 0.25, m = Math.ceil(r / e) + 1;
        const fx = Math.round(u / e) * e - m * e, fz = Math.round(v / e) * e - m * e, fy = Math.floor((w - r) / e) * e;
        const shape = (px, pz) => {
          const f = (px - u) ** 2 + (pz - v) ** 2; if (f >= r * r) return null;
          const half = Math.sqrt(r * r - f), own = crown(px, pz), beside = Math.max(crown(px - e, pz), crown(px + e, pz), crown(px, pz + e), crown(px, pz - e));
          const lo = Math.max(w - half, Y, own), hi = Math.min(w + half, Math.max(own + e, beside)); return hi > lo ? [lo, hi] : null;
        };
        carve(K, [fx, fy, fz], [m * 2, m * 2 + 1, m * 2], e, e, shape, { skins: SKIN.wart, round: out, mark: false });
      }
      // trzon: u dołu gruby, pod kapeluszem cieńszy i podświetlony blaszkami
      // jego siatka jest przesunięta o SKEW, żeby żadna ściana nie trafiła w płaszczyznę gruntu, pomostu ani kołnierza.
      // Oś leży tam, gdzie schodzą się cztery słupki siatki, a oś cienkiego trzonu w środku jednego: inaczej wypadałby między słupki i znikał
      const w = far ? s : s / 2, up = far ? 1 : 0.5, foot = Math.floor(y) - 1 - SKEW, many = Math.ceil((Y - foot) / up), thin = neck < 0.75 * w, half = thin ? w / 2 : 0;
      const m = 2 * Math.ceil((Math.max(base, neck) * 1.15 + Math.abs(lean)) / w) + thin, put = (v) => Math.round((v - half) / w) * w + half, sx = put(x) + SKEW + slip, sz = put(z) - SKEW - slip;
      const bend = (py) => lean * clamp((py - y) / high, 0, 1) ** 2, thick = (py) => { const t = clamp((py - y) / high, 0, 1); return neck + (base - neck) * (1 - t) ** 2.4 + 0.05 * neck * Math.sin(t * 9 + x); };
      const rings = Array.from({ length: many }, (_, j) => { const py = foot + (j + 0.5) * up; return [sx + bend(py), thick(py) ** 2]; });      // środek i promień² na każdej wysokości
      const inside = (px, pz) => {
        let a = -1, b = 0; const deep = (pz - sz) ** 2;
        for (let j = 0; j < many; j++) if ((px - rings[j][0]) ** 2 + deep < rings[j][1]) { if (a < 0) a = j; b = j + 1; }
        return a < 0 ? null : [foot + a * up, foot + b * up];
      };
      carve(K, [sx - m * w / 2, foot, sz - m * w / 2], [m, many, m], w, up, inside, {
        skins: far ? SKIN.far : SKIN.stem, plain: !!far, mark: !far,
        round: (px, py, pz) => { const r = thick(py); return [(px - sx - bend(py)) / r, 0.1, (pz - sz) / r]; },
        tint: (px, py) => { if (far) return far; const v = smoothstep(Y - g - 1.8, Y - g, py); return dye(1 - v * 0.3, 1 + v * 0.06, 1 + v * 0.16); },
      });
      if (ring) {                                                         // kołnierz: opada od trzonu na zewnątrz, z postrzępionym brzegiem
        const e = 0.125, yr = Math.round((y + high * ring) / e) * e, r = thick(yr), c = Math.ceil((r + 0.5) / e) + 1, bx = Math.round((sx + bend(yr)) / e) * e, bz = Math.round(sz / e) * e;
        const frill = (px, pz) => {
          const d = Math.hypot(px - bx, pz - bz) - r, step = Math.max(0, Math.floor(d / e)); if (d >= 0.5) return null;
          return [yr - step * step * e / 2 - e - (step === 3 ? e * Math.floor(hash(Math.floor(Math.atan2(pz - bz, px - bx) * r * 4), 5) * 3) : 0), yr - step * e];
        };
        carve(K, [bx - c * e, yr - 1.25, bz - c * e], [c * 2, 10, c * 2], e, e, frill,
          { skins: SKIN.stem, round: (px, py, pz) => [(px - bx) / r, 0.5, (pz - bz) / r], tint: (px, py) => { const v = clamp((yr - py) / 0.75, 0, 1); return dye(1.5 - v * 0.25, 1.36 - v * 0.3, 1.3 - v * 0.2); } });
      }
    }

    // ---------- domy ----------
    const wood = (name = "mushPlank") => ({ all: name, back: null });
    // koło z poziomych listew: okrągłe drzwi, okna, ramy (hole = promień pustego środka). Środek obrazka wypada w środku koła
    function disc(s, x, y, r, z0, z1, name, { hole = 0, ...o } = {}) {
      const E = 0.125, n = Math.round(r / E), half = (R, j) => { const v = (j + 0.5) * E; return R * R > v * v ? Math.round(Math.sqrt(R * R - v * v) / E) * E : 0; };
      for (let j = -n, e; j < n; j = e) {
        const w = half(r, j), h = half(hole, j); for (e = j + 1; e < n && half(r, e) === w && half(hole, e) === h; e++);
        for (const [a, b] of h ? [[-w, -h], [h, w]] : [[-w, w]]) if (b > a) s.box(x + a, y + j * E, z0, x + b, y + e * E, z1, { all: [name, 0.5 + a, 0.5 + j * E], back: null }, o);
      }
    }
    function window(s, x, y, r, z) { disc(s, x, y, r + 0.14, z - 0.5, z, "mushPost", { hole: r }); disc(s, x, y, r, z - 0.5, z - 0.08, "mushPane", { glow: 1 }); }
    function door(s, x, y, r, z) {
      disc(s, x, y, r + 0.2, z - 0.7, z + 0.1, "mushPost", { hole: r, tint: [1.35, 1.25, 1.2] }); disc(s, x, y, r, z - 0.7, z, "mushPlank");
      disc(s, x, y + r * 0.38, r * 0.26, z - 0.1, z + 0.05, "mushPane", { glow: 1 });
      s.box(x + r * 0.55, y - 0.12, z, x + r * 0.55 + 0.1, y, z + 0.08, { all: "mushLit", back: null });
    }
    // muchomor zaraz za startem: schodek przed drzwiami, lukarna z daszkiem z małego kapelusza i komin
    function cottage(s) {
      s.box(-1.3, -0.3, 2.1, 0.6, 0.12, 3.2, "mushSlab").box(-1.05, -0.6, 3.2, 0.3, -0.05, 3.9, "mushSlab");
      s.box(1.3, 4.7, 2.6, 2.6, 5.9, 4.75, { all: "mushStem0", back: null });
      s.box(1.0, 5.8, 2.4, 2.9, 6.05, 5.2, { all: "mushCapviolet0" }).box(1.2, 6.05, 2.4, 2.7, 6.3, 4.95, { all: "mushCapviolet1" }).box(1.55, 6.3, 2.4, 2.35, 6.54, 4.65, { all: "mushCapviolet0" });      // 6.5 to stopień kapelusza pod spodem
      s.box(-2.5, 6.2, -1.1, -1.75, 7.9, -0.35, "mushBrick").box(-2.42, 7.9, -1.1, -1.67, 8.8, -0.35, "mushBrick").box(-2.55, 8.8, -1.22, -1.55, 9, -0.22, "mushSlab");
    }
    // pomost dokoła trzonu na wysokości y: deski i poręcz z żerdzi
    function deck(K, s, h, y, r) {
      carve(K, [h.x - 3, y - 0.25, h.z - 3], [24, 1, 24], 0.25, 0.25, (px, pz) => { const d = Math.hypot(px - h.x, pz - h.z); return d < r && d > 1 ? [y - 0.25, y] : null; },
        { skins: SKIN.plank, round: () => [0, 0, 0] });
      K.with(new THREE.Matrix4().makeTranslation(h.x, y, h.z), () => {
        for (let a = 0; a <= 180; a += 20) {
          const t = a * Math.PI / 180, q = r - 0.12, x = Math.cos(t) * q, z = Math.sin(t) * q;
          s.box(x - 0.06, 0, z - 0.06, x + 0.06, 0.75, z + 0.06, wood("mushPost"));
          if (a < 180) {
            const u = t + 0.1745; K.part(Math.cos(u) * q * 0.985, 0.62, Math.sin(u) * q * 0.985, 0, Math.PI / 2 - u, 0, () => s.box(-q * 0.18, -0.05, -0.04, q * 0.18, 0.05, 0.04, wood("mushWood")));
          }
        }
      });
    }
    // schody dokoła trzonu: od kąta a0 na ziemi do a1 na pomoście (90 = na wprost widza)
    function stairs(K, s, r, y1, a0, a1, many) {
      for (let i = 0; i < many; i++) {
        const q = (i + 0.5) / many, t = lerp(a0, a1, q) * Math.PI / 180, y = q * y1;
        K.part(Math.cos(t) * (r + 0.42), y, Math.sin(t) * (r + 0.42), 0, -t, 0, () => { s.box(-0.5, -0.07, -0.3, 0.5, 0.07, 0.3, wood()); s.box(0.36, 0, -0.05, 0.46, 0.8, 0.05, wood("mushPost")); });
      }
    }
    function bridge(K, s) {
      const many = 17;
      for (let i = 0; i < many; i++) {                                  // co drugi kawałek poręczy jest odrobinę grubszy, bo na złączach zachodzą na siebie
        const [xa, ya] = ropeAt(i / many), [xb, yb] = ropeAt((i + 1) / many), a = Math.atan2(yb - ya, xb - xa), l = Math.hypot(xb - xa, yb - ya) / 2;
        K.part((xa + xb) / 2, F + (ya + yb) / 2, ROPE.z, 0, 0, a, () => {
          s.box(-l * 0.82, -0.12, -0.55, l * 0.82, -0.02, 0.55, wood());
          for (const z of [-0.55, 0.55]) {
            const d = i % 2 ? 0.035 : 0.045; s.box(-l, 0.66, z - d, l, 0.73, z + d, wood("mushWood"));
            if (i % 2) s.box(-0.03, -0.05, z - 0.03, 0.03, 0.7, z + 0.03, wood("mushWood"));
          }
        });
      }
    }

    // ---------- co gdzie stoi ----------
    const WARTS = [[62, 0.4, 1], [100, 0.74, 0.8], [140, 0.55, 0.95], [22, 0.72, 0.75], [170, 0.8, 0.75], [72, 0.93, 0.55], [125, 0.95, 0.5], [350, 0.4, 0.6], [270, 0.3, 0.9], [40, 0.9, 0.5]];
    const small = (x, z, high, R, cap, shape = "dome", more = {}) => (
      { x, z, high, base: 0.22 + R * 0.24, neck: 0.12 + R * 0.18, R, H: R * (shape === "bell" ? 1.35 : 0.8), cap, shape, s: 0.25, h: 0.125, ...more });
    const BIG = [
      { ...home, high: 3.5, base: 2.4, neck: 1.9, R: 5, H: 4.3, cap: "red", spots: WARTS.filter(([a]) => a !== 72), ring: 0.92 },      // bez brodawki, która zasłania lukarnę; kołnierz nad oknami
      { ...west, high: 5.4, base: 1.9, neck: 1.45, R: 4, H: 3.1, cap: "orange" },
      { ...east, high: 6.4, base: 2, neck: 1.5, R: 4.4, H: 3.6, cap: "red", spots: WARTS },
      { x: -8, z: -14.5, high: 7.4, base: 1.7, neck: 1.1, R: 4.2, H: 4.8, cap: "violet", shape: "bell", lean: 0.8, ring: 0.76 },
      { x: 57.5, z: -20, high: 8.2, base: 1.8, neck: 1.1, R: 4.6, H: 5, cap: "violet", shape: "bell", lean: -0.6, ring: 0.76 },
      { x: 62, z: -15, high: 6, base: 1.6, neck: 1.1, R: 3.8, H: 3.2, cap: "orange" }, { x: -18, z: -20, high: 7, base: 1.8, neck: 1.2, R: 4.2, H: 3.6, cap: "orange" },
      // średnie i małe, zawsze w grupach: duży, mniejszy, najmniejszy; różowy (x 34) jest niski, żeby nie zasłaniał lampionu na środku mostu
      small(23, -13, 3.1, 1.25, "violet", "bell"), small(24.7, -12, 2.4, 0.9, "violet", "bell"), small(22, -11.8, 1.3, 0.6, "violet", "bell"),
      small(34, -11.5, 1.5, 1.6, "blush", "flat"), small(36, -11, 1.2, 1.05, "blush", "flat", { slip: 0.05 }), small(35, -10, 0.6, 0.6, "blush", "dome", { slip: 0.09 }),
      small(11, -10.5, 1.4, 1.2, "orange", "flat"), small(12.5, -11, 0.6, 0.8, "orange", "flat"),
      small(47, -12, 2.5, 1.3, "violet", "bell"), small(45.2, -13, 2, 1, "violet", "bell"), small(48.6, -11, 0.9, 0.7, "violet", "bell"),
      small(-1.2, -9.4, 1.7, 1, "orange", "flat"),
    ];
    const draw = (K) => {
      for (const m of BIG) mushroom(K, m);
      K.with(new THREE.Matrix4().makeTranslation(home.x, home.y, home.z), (k, s) => cottage(s));
      K.with(new THREE.Matrix4().makeTranslation(west.x, west.y, west.z), (k, s) => stairs(k, s, 1.75, DECK.west, 178, 32, 10));
      for (const [[x, y, z], dx, dy, dz, r] of PANES) window(K.s, x + dx, F + y + dy, r, z + dz);
      for (const [[x, y, z], dx, dy, dz, r] of DOORS) door(K.s, x + dx, F + y + dy, r, z + dz);
      deck(K, K.s, west, west.y + DECK.west, DECK.r); deck(K, K.s, east, east.y + DECK.east, DECK.r); bridge(K, K.s);
      // ogródek obok domu: dwie grządki świecących grzybków i studnia z żurawiem
      for (let i = 0; i < 10; i++) { const x = 38.3 + (i >> 1) * 0.95 + (i & 1) * 0.3, z = i & 1 ? -11.4 : -12.7; cap(K.s, x, floor(x, z), z, 13 + Math.floor(hash(i, 2, 31) * 6), "mushMint"); }
      K.at(WELL[0], WELL[1], 0, (k, s) => {
        for (let i = 0; i < 5; i++) {
          const y = i * 0.2 - 0.1, e = i & 1 ? 0.06 : 0;
          s.box(-0.62 - e, y, 0.42, 0.62 + e, y + 0.2, 0.6, wood("mushWood"));
          s.box(-0.6, y, -0.5 - e, -0.42, y + 0.2, 0.42, wood("mushPost")).box(0.42, y, -0.5 - e, 0.6, y + 0.2, 0.42, wood("mushPost"));
        }
        s.box(-1.78, -0.2, -0.12, -1.54, 2.5, 0.12, wood("mushPost")).box(-1.86, 2.3, -0.16, -1.76, 2.95, 0.16, wood("mushPost")).box(-1.56, 2.3, -0.16, -1.46, 2.95, 0.16, wood("mushPost"));
        // długie ramię z kamieniem na końcu
        k.part(-1.66, 2.62, 0, 0, 0, 0.5, () => s.box(-1.7, -0.08, -0.09, 2.05, 0.08, 0.09, wood("mushWood")).box(-1.95, -0.2, -0.16, -1.4, 0.2, 0.16, wood("mushSlab")));
        s.box(0.1, 1.3, -0.03, 0.16, 3.6, 0.03, wood("mushWood")).box(-0.04, 0.95, -0.17, 0.3, 1.3, 0.17, wood("mushPost"));
      });
      // pomost: deski na palach, a pod nimi ich odbicie
      const [L, a, b] = [F + LAKE.y, JETTY, JETTY + 1.1];
      K.s.box(a, L + 0.36, -18, b, L + 0.46, -14.4, wood());
      for (const [x, z] of [[a + 0.06, -17.9], [b - 0.06, -17.9], [a + 0.06, -16.2], [b - 0.06, -16.2]]) {
        K.s.box(x - 0.07, L, z - 0.07, x + 0.07, L + 0.8, z + 0.07, wood("mushPost"));
        K.s.box(x - 0.07, L - 0.5, z - 0.07, x + 0.07, L, z + 0.07, { all: "mushPost", bottom: null, back: null }, { tint: [0.5, 0.42, 0.6] });
      }
      K.at(LAMP_POST[0], LAMP_POST[1], 0, (k, s) => {
        const h = LAMP_POST[2];
        s.box(-0.09, -0.4, -0.09, 0.09, h * 0.6, 0.09, wood("mushPost")).box(-0.03, h * 0.6, -0.08, 0.13, h, 0.08, wood("mushPost"));
        s.box(-0.12, h - 0.1, -0.07, 0.75, h + 0.03, 0.07, wood("mushWood")).box(-0.3, -0.4, -0.25, 0.3, 0.14, 0.25, wood("mushSlab"));
      });
      ROWS.forEach(([z, centers, high, R, s, far], j) => centers.forEach((x, i) => {
        const turn = hash(i, j, 3) < 0.5 ? 1 : -1, shape = ["dome", "bell", "flat"][Math.floor(hash(i, j, 7) * 3)], tall = tallOf(i, j);
        for (const [dx, dz, h, r] of [[0, 0, tall, 1], [1.15, -1.5, tall * 0.62, 0.62], [-0.95, 1, tall * 0.34, 0.42]].slice(0, 2 + Math.floor(hash(i, j, 5) * 2)))
          mushroom(K, {
            slip: ((i * 3 + (dx > 0 ? 1 : dx ? 2 : 0)) % 5) * 0.07,
            x: x + dx * R * turn, z: z + dz, y: END, high: high * h, base: R * r * 0.34 + 0.15, neck: R * r * 0.2 + 0.1, R: R * r, H: R * r * (shape === "bell" ? 1.25 : 0.75),
            shape, cap: "far", s, h: 0.5, lean: dx ? 0 : (hash(i, j, 8) - 0.5) * R * 0.5, far,
          });
      }));
    };
    // ścieżki: od drzwi muchomora przez polanę do schodów, a stamtąd do drugiego domu
    const TRAILS = [
      [[4.2, -8.2], [8, -8.4], [13, -9.6], [18, -12.4], [23, -15.4], [26.4, -15.6]], [[18, -12.4], [17.9, -15]],
      [[30.2, -14.6], [34, -14.4], [38, -14.8], [40, -15], [42.6, -14.2]],
    ];
    const offTrail = (x, z) => {
      let best = 9;
      for (const way of TRAILS) for (let i = 1; i < way.length; i++) {
        const [ax, az] = way[i - 1], [bx, bz] = way[i], q = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
        best = Math.min(best, Math.hypot(x - lerp(ax, bx, q), z - lerp(az, bz, q)));
      }
      return best;
    };
    const soil = (top) => ({ top, side: [layer("mushBank")], turf: true, fixed: true });
    const LOOKS = { Floor: soil(layers("mushFloor", 3)), Glade: soil(layers("mushGlade", 2)), Trail: soil(layers("mushTrail", 2)), Plain: soil([layer("mushPlain")]) };
    const ground = (solid, leafy, light) => {
      const look = (a, x, z) => {
        if (z > brink(x + 0.5) || lake(x + 0.5, z) < 1) return null; if (z < -20) return LOOKS.Plain; if (offTrail(x + 0.5, z) < 0.7) return LOOKS.Trail;
        return noise(x * 0.14, z * 0.2, 12) + (z > -13 ? 0.06 : 0) > 0.56 ? LOOKS.Glade : LOOKS.Floor;
      };
      S.terraces(solid, light, { heights, look, each: (a, i, k, x, y, z, sunny, kind) => {
        // paprocie w kępach: tam, gdzie szum jest wysoki, i z dala od ścieżki
        if (kind === LOOKS.Trail || z < -20) return;
        const wet = lake(x + 0.5, z);
        if (wet < 1.3 && hash(x, z, 28) < 0.45 && x > 10 && (x < BOAT[0] - 3 || x > JETTY + 1.5 || z < -20)) {
          leafy.card(x + 0.5, y - 0.05, z, 1.1, 0.9 + hash(x, z, 29) * 0.4, "mushReed" + (hash(x, z, 30) < 0.5 ? 0 : 1), { rot: 0.3, wave: 0.2, tint: [0.9, 0.8, 1] }); return;
        }
        const thick = noise(x * 0.23, z * 0.3, 21) - (x > 12 && x < 22 ? 0.14 : 0); if (thick < 0.6 || hash(x, z, 22) > 0.35 + thick * 0.4) return;
        const size = 0.8 + hash(x, z, 23) * 0.7, v = 0.8 + sunny * 0.3;
        leafy.card(x + 0.2 + hash(x, z, 24) * 0.6, y - 0.05, z + (hash(x, z, 25) - 0.5) * 0.6, size, size, "mushFern" + (hash(x, z, 26) < 0.6 ? 0 : 1),
          { rot: (hash(x, z, 27) - 0.5) * 0.8, wave: 0.3, tint: [v, v, v] });
      } });
      // Urwisko: gładkie ściany od skraju polany do wody, w cieniu, ku wodzie coraz ciemniejsze i chłodniejsze; znad krawędzi zwisają korzenie
      const ROCK = layers("mushCliff", 2), FRONT = [1, 1, 1], SIDE = [0.72, 0.72, 0.8], DEPTH = [0.3, 0.66, 0.6], BED = -0.5;
      const cliff = (ax, az, bx, bz, y, tile) => {                  // a i b = lewy i prawy brzeg ściany, gdy patrzy się na nią z przodu
        const nx = Math.sign(az - bz), nz = Math.sign(bx - ax), top = nx ? SIDE : FRONT;
        for (const [x, h, z, tint] of [[ax, BED, az, DEPTH], [bx, BED, bz, DEPTH], [bx, y, bz, top], [ax, y, az, top]]) solid.corner(x, h, z, nx, 0, nz, x + z, h, tint, 1, tile, 1, 0, 0);
        solid.face();
      };
      const root = (x, y, z, name, size) => {
        const { tile, x: u, w, h } = VX.tex.cuts[name], [a, b, H] = [u * PX, (u + w) * PX, h * PX], right = x + w * PX * size, low = y - H * size;
        leafy.quad([[x, low, z], [right, low, z], [right, y, z], [x, y, z]], [0, 0.3, 0.95], [[a, 0], [b, 0], [b, H], [a, H]], layer(tile), { wave: [0.4, 0.4, 0, 0], tint: [0.2, 0.3, 0.46] });
      };
      for (let x = X0 + 1; x < X1 - 1; x++) {
        const z = brink(x), y = floor(x, z), front = z + 0.5, tile = ROCK[Math.floor(hash(x, 5) * ROCK.length)];
        cliff(x, front, x + 1, front, y, tile);
        if (brink(x - 1) < z) cliff(x, brink(x - 1) + 0.5, x, front, Math.min(y, floor(x - 1, z)), tile);
        if (brink(x + 1) < z) cliff(x + 1, front, x + 1, brink(x + 1) + 0.5, Math.min(y, floor(x + 1, z)), tile);
        for (let i = 0; i < 2; i++) {
          const rnd = (n) => hash(x, i, n); if (rnd(41) < 0.55) root(x + 0.05 + i * 0.5 + rnd(43) * 0.2, y, front + 0.02 + i * 0.03, "mushHang" + Math.floor(rnd(42) * 3), 1.4 + rnd(44) * 0.8);
        }
      }
      // dalszy grunt: wielkie płaty, a obok jeziora wiersze głębokie na klocek, z brzegiem od strony wody
      const plain = LOOKS.Plain.top[0], bank = LOOKS.Plain.side[0], WET = { ao: [0.5, 0.5, 1, 1], sun: PLAIN, tint: [1.2, 1, 1.2] }, MILKY = [1.7, 1.35, 1.6];
      const WEST_END = -64, EAST_END = 112;
      const sheet = (x0, x1, z0, z1) => solid.quad([[x0, END, z0], [x1, END, z0], [x1, END, z1], [x0, END, z1]], [0, 1, 0], [[x0, -z0], [x1, -z0], [x1, -z1], [x0, -z1]], plain, { sun: PLAIN, tint: MILKY });
      const wall = (x0, z0, x1, z1, n) => {
        const l = Math.abs(x1 - x0) + Math.abs(z1 - z0);
        if (l) solid.quad([[x0, END - 0.5, z0], [x1, END - 0.5, z1], [x1, END, z1], [x0, END, z0]], n, [[0, 0.5], [l, 0.5], [l, 1], [0, 1]], bank, WET);
      };
      const water = (z) => { let a = 99, b = -99; for (let x = X0; x < X1; x++) if (lake(x + 0.5, z) < 1) { a = Math.min(a, x); b = Math.max(b, x + 1); } return a < b ? [a, b] : null; };
      let z = Z0 + 1, now = water(z);
      for (; now; z--) {
        const [a, b] = now, next = water(z - 1), [c, d] = next || [b, b];
        if (z < Z0 + 1) { sheet(WEST_END, a, z + 0.5, z - 0.5); sheet(b, EAST_END, z + 0.5, z - 0.5); wall(a, z + 0.5, a, z - 0.5, [1, 0, 0]); wall(b, z - 0.5, b, z + 0.5, [-1, 0, 0]); }
        wall(a, z - 0.5, Math.max(a, Math.min(b, c)), z - 0.5, [0, 0.4, 0.9]); wall(Math.min(b, Math.max(a, d)), z - 0.5, b, z - 0.5, [0, 0.4, 0.9]);
        now = next;
      }
      for (const [z0, z1] of [[z + 0.5, -60], [-60, -90]]) for (let x = WEST_END; x < EAST_END; x += 16) sheet(x, x + 16, z0, z1);
    };
    const { solid, leafy } = S.build(env, { floor, ground, draw, quads: [24000, 1000] });
    const mat = own(VX.tex.material({ key: "mush" })), add = (geometry, material, name) => { const m = new THREE.Mesh(own(geometry), material); m.name = name; scene.add(m); return m; };
    add(solid.geometry(), mat, "mush forest");
    if (leafy.n) add(leafy.geometry(), own(VX.tex.material({ alpha: 0.5, wind: true, key: "mush" })), "mush leaves");
    VX.mist(env, [
      { z: -24, y: F - 0.8, high: 1.7, color: "#a98ac8", power: 0.4, size: 4, speed: 0.06 }, { z: -33, y: F - 0.3, high: 2.8, color: "#d9a0c8", power: 0.5, size: 5, speed: 0.05 },
      { z: -45, y: F, high: 4, color: "#efb2c0", power: 0.6, size: 7, speed: 0.04 }, { z: -62, y: F, high: 6, color: "#ffc8bc", power: 0.65, size: 9, speed: 0.03 },
    ]);
    return { floor };
  }, "mush");

  // ==========================================================================
  //  Staw: ciemna, spokojna woda, w której tli się plankton. Trzciny i lilie stoją w kępach, doły zostają puste.
  // ==========================================================================
  const REEDS = [[-2.3, 1, 5], [2, 1, 4], [11.3, 0.95, 5], [18.6, 1, 3], [23.1, 0.95, 4], [31.5, 1, 4], [38.4, 0.95, 4], [43.4, 1, 3], [50.6, 1, 6],
    [-1, 5.2, 5], [10.4, 6.4, 6], [21, 4.2, 4], [30, 7, 6], [41, 5.4, 4], [50, 6.4, 6]];                                    // x, z, ile obrazków; od z = 3 tylko dla wysokich okien
  // x, z, ile liści, ile kwiatów
  const PADS = [[6.4, 1.4, 3, 1], [16.8, 1.55, 4, 1], [26.2, 1.4, 3, 0], [36.3, 1.5, 4, 2], [47.2, 1.45, 3, 1], [1.4, 3.7, 5, 2], [14, 4.8, 5, 1], [19, 7.4, 6, 2], [33, 4.2, 5, 1],
    [37.6, 7.2, 5, 2], [46, 4, 5, 1]];
  // x, z, promień
  const ROCKS = [[12.7, 1.15, 0.42], [30.7, 1.2, 0.34], [37.5, 1.25, 0.4], [8.4, 5.6, 0.7], [27, 3.6, 0.5], [44.2, 6.4, 0.8]];

  VX.add("mushPond", (env) => {
    const { scene, own } = env, W = env.water, b = new VX.Builder(), things = [];
    for (const [x, z, n] of REEDS) {
      const r = VX.rng(Math.round(x * 10 + z * 100) + 500);
      for (let i = 0; i < n; i++) b.card(x + (i / (n - 1) - 0.5) * n * 0.32 + (r() - 0.5) * 0.12, W - 0.06, z + (i % 2 ? 0.14 : -0.12) + (r() - 0.5) * 0.12, 1, 1, "mushReed" + (i % 2),
        { rot: (r() - 0.5) * 0.6, wave: 0.5 });
      things.push({ x, z: z + 0.1, rx: n * 0.14, rz: 0.12, shade: 0.8 });
    }
    const TURNED = [0, 1, 2, 3].map((n) => [[0, 0], [1, 0], [1, 1], [0, 1]].map((_, i, all) => all[(i + n) % 4]));      // obrazek liścia w czterech obrotach
    const flat = (x, y, z, turn, k, tint) => b.quad([[x - 0.5, y, z + 0.5], [x + 0.5, y, z + 0.5], [x + 0.5, y, z - 0.5], [x - 0.5, y, z - 0.5]], [0, 1, 0],
      TURNED[turn], VX.tex.layer("mushPad" + k), { tint });
    for (const [x, z, n, blooms] of PADS) for (let i = 0; i < n; i++) {        // każdy liść na swojej wysokości, bo zachodzą na siebie
      const a = i * 2.4 + x, d = Math.sqrt(i) * 0.62, y = W + 0.03 + i * 0.006, k = i % 2, R = [0.46, 0.32][k];
      const px = Math.round((x + Math.cos(a) * d * 1.3) * N) / N, pz = Math.max(1.05, Math.round((z + Math.sin(a) * d * 0.8) * N) / N);
      flat(px, y - 0.02, pz + PX * 2, i % 4, k, [0.2, 0.26, 0.34]); flat(px, y, pz, i % 4, k);
      if (i > 0 && i <= blooms) b.card(px + 0.05, y, pz + 0.05, 1, 1, "mushLily", { wave: 0.12, ao: [1, 0.9], glow: 0.12 });
      things.push({ x: px, z: pz, rx: R * 0.8, rz: R * 0.8, shade: 0.7 });
    }
    for (const [x, z, r] of ROCKS) {
      for (const [shift, k, y0, y1, skin] of [[-0.08, 1, -0.6, 0.24, "mushSlab"], [0, 0.86, 0.24, 0.48, "mushSlab"], [0.08, 0.6, 0.48, 0.64, "mushTop0"]])
        round(b, x + shift * r, z, r * k, W + y0 * r, W + y1 * r, skin, { deep: 0.7 });
      things.push({ x, z, rx: r, rz: r * 0.7, foam: true, shade: 0.7 });
    }
    for (const [x, z] of WREATHS) things.push({ x, z, rx: 0.26, rz: 0.26, shade: 0.4, glow: 0.7 });
    const plants = new THREE.Mesh(own(b.geometry()), own(VX.tex.material({ alpha: 0.5, wind: true, key: "mush" }))); plants.name = "mush pond"; scene.add(plants);

    const sea = VX.water(env, {
      things, ramp: ["#141a3c", "#1a2450", "#22325f", "#2b4570", "#376079", "#48808a", "#57a39c", "#7cc7b2"], shade: ["#1a1838", "#262148", "#352d5a", "#4b3f70", "#64568a"],
      glint: "#ffd9c0", lamp: "#7a4a1c", flow: 0.2, back: -10,
    });

    // ---------- plankton ----------
    // Jedna płaszczyzna tuż nad wodą. Pojedyncze iskierki pulsują powoli w gromadach; gdy coś wpadnie do wody, krąg światła biegnie od tego
    // miejsca i zapala wszystkie, a one dogasają przez parę sekund.
    const FLASHES = 6, LAST = 4.5, flashes = Array.from({ length: FLASHES }, () => new THREE.Vector4(0, 0, -99, 0)); let next = 0;      // x, z, chwila, siła
    const mat = own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime, uFlash: { value: flashes }, uGlow: { value: new THREE.Color("#46e8d0") }, uCore: { value: new THREE.Color("#d8fff4") } },
      transparent: true, premultipliedAlpha: true, depthWrite: false,
      vertexShader: "varying vec2 vAt; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vAt = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `
varying vec2 vAt;
uniform float uTime;
uniform vec4 uFlash[ ${FLASHES} ];
uniform vec3 uGlow, uCore;
vec3 chance( vec2 c ) {
  uvec3 h = uvec3( ivec3( c, 7 ) + 4096 ) * 1664525u + 1013904223u;
  h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y; h ^= h >> 16u; h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y;
  return vec3( h & 65535u ) / 65535.0;
}
void main() {
  vec2 g = vAt * 16.0, w = max( fwidth( g ), vec2( 1e-3 ) ), cell = floor( g / 5.0 );
  vec3 lot = chance( cell ), crowd = chance( floor( cell / vec2( 9.0, 4.0 ) ) );
  float wave = 0.0;
  for ( int i = 0; i < ${FLASHES}; i ++ ) {
    float age = uTime - uFlash[ i ].z; if ( age < 0.0 || age > ${LAST.toFixed(1)} ) continue;
    float far = distance( vAt, uFlash[ i ].xy ), front = 0.35 + age * 1.5;
    wave += uFlash[ i ].w * smoothstep( front, front - 0.7, far ) * exp( -age * 0.9 - far * 0.32 );
  }
  // iskierka: kwadracik 2 × 2 piksele wody w losowym miejscu komórki 5 × 5, z gładkim brzegiem, żeby nie migotał
  vec2 half2 = vec2( lot.z > 0.7 ? 1.5 : 1.0, 1.0 ), mid = cell * 5.0 + 1.5 + floor( lot.xy * 3.0 ), cover = clamp( ( half2 - abs( g - mid ) ) / w + 0.5, 0.0, 1.0 );
  float rest = step( 1.02 - crowd.x * crowd.x * 0.16, lot.z ) * ( 0.22 + 0.2 * sin( uTime * ( 0.5 + lot.x ) + lot.y * 6.28 ) ), lit = max( rest, step( 0.3, lot.y ) * min( wave * 1.7, 1.0 ) ) * cover.x * cover.y;
  float haze = floor( min( wave, 1.0 ) * 5.0 + lot.x ) / 5.0 * 0.34;
  if ( lit + haze < 0.01 ) discard;
  gl_FragColor = vec4( uGlow * haze + mix( uGlow, uCore, lit * 0.7 ) * lit, lit * 0.5 );
  #include <colorspace_fragment>
}` }));
    const plankton = new THREE.Mesh(own(new THREE.PlaneGeometry(76, 18)), mat); plankton.rotation.x = -Math.PI / 2; plankton.position.set(24.5, W + 0.02, 0.5);
    plankton.name = "mush plankton"; plankton.renderOrder = 1; scene.add(plankton);
    const flash = (x, z, strength) => { flashes[next].set(x, z, VX.clock.t, Math.min(1, strength)); next = (next + 1) % FLASHES; };
    const { ripple } = env; env.ripple = (x, z, strength) => { ripple(x, z, strength); flash(x, z, strength); };      // plusk bohatera i okruchów ziemi

    // ---------- mgiełka ----------
    // Cienkie smugi tuż nad wodą: u stóp urwiska, więc widać je w dołach, i mocniejsze przed grzbietem. Wspólna mgła (VX.mist) jest na to
    // za gruba, z bliska rozpada się na szachownicę. Tu piksel jest taki jak w wodzie, a stopnie jasności są płaskie.
    const VEILS = [[-7.2, 1.2, 0.14], [1.15, 0.9, 0.34]], at = [], veil = [];                // z, wysokość, krycie; w dole musi być ledwie widoczna
    for (const [z, high, power] of VEILS) for (const [x, y] of [[-13, 0], [62, 0], [62, high], [-13, high]]) { at.push(x, W + y, z); veil.push(high, power); }
    const sheet = own(new THREE.BufferGeometry()); sheet.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    sheet.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); sheet.setAttribute("veil", new THREE.Float32BufferAttribute(veil, 2));
    const haze = new THREE.Mesh(sheet, own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime, uNoise: { value: own(VX.water.waves()) }, uInk: { value: new THREE.Color("#8fa6d8") } },
      transparent: true, premultipliedAlpha: true, depthWrite: false,
      vertexShader: `
attribute vec2 veil;
varying vec3 vAt;
varying vec2 vVeil;
void main() { vAt = position; vVeil = veil; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: `
varying vec3 vAt;
varying vec2 vVeil;
uniform float uTime;
uniform vec3 uInk;
uniform sampler2D uNoise;
void main() {
  vec2 p = ( floor( vAt.xy * 16.0 ) + 0.5 ) / 16.0; float up = ( p.y - ${W.toFixed(2)} ) / vVeil.x;
  // dwa szumy rozciągnięte w poziomie płyną w przeciwne strony; smuga jest najgęstsza nisko nad wodą i niknie w górę i w dół
  float n = textureLod( uNoise, vec2( p.x * 0.5 - uTime * 0.04, p.y * 3.0 + vAt.z ) / 8.0, 0.0 ).r * 0.6;
  n += textureLod( uNoise, vec2( p.x * 1.1 + uTime * 0.03, p.y * 7.0 + vAt.z * 3.0 ) / 8.0, 0.0 ).g * 0.4;
  float l = floor( clamp( n * 2.4 - 0.5 - abs( up - 0.35 ) * 1.9, 0.0, 1.0 ) * 5.0 ) / 5.0 * vVeil.y; if ( l <= 0.0 ) discard;
  gl_FragColor = vec4( uInk, 1.0 );
  #include <colorspace_fragment>
  gl_FragColor *= l;
}` })));
    haze.name = "mist pond"; haze.renderOrder = 2; scene.add(haze);

    // spokojne kręgi: co parę sekund coś trąca wodę przy liliach
    let step = 0;
    return {
      reset() { sea.reset(); step = 0; for (const f of flashes) f.z = -99; },
      on(type) { if (type === "break" || type === "restore") sea.changed(); },
      tick() { if (++step % 210) return; const i = step / 210 % PADS.length, [x, z] = PADS[i * 4 % PADS.length]; sea.small(x + 0.5, z + 0.1, 0.4); flash(x + 0.5, z + 0.1, 0.35); },
      update() { sea.update(); },
    };
  }, "mush");

  // ==========================================================================
  //  Światła i życie: poświaty, lampiony, wianki, ćmy, zarodniki, świetliki, dym z komina
  // ==========================================================================
  // Światełka skarbów w ścianie: [kolumna, wysokość klocka, x, y, promień, barwa, jasność]; gasną razem z wykopanym blokiem
  const FOUND = [[4, 2, 4.6, 2.75, 0.85, "#ffb04a", 0.42], [14, 2, 14.62, 2.7, 0.8, "#5ff2d6", 0.3], [15, 2, 15.3, 2.75, 0.8, "#5ff2d6", 0.3], [32, 2, 32.45, 2.85, 0.6, "#5ff2d6", 0.22],
    [33, 2, 33.35, 2.85, 0.7, "#5ff2d6", 0.24]];
  const HANGING = DECOR.filter(([kind]) => kind === "post").map(([, x, z]) => [x + 0.37, 1.1, z]);      // lampiony na słupkach grzbietu

  VX.add("mushLife", (env) => {
    const { world } = env, F = world.floor, warm = "#ffb45c", mint = "#5ff2d6", halos = [];
    // ciemniejsza barwa o pełnej mocy zamiast jasnej o małej: ma więcej stopni, więc nie widać szachownicy
    const dim = (color, power) => "#" + VX.rgb(color).map((v) => Math.round(v * power).toString(16).padStart(2, "0")).join("");
    const lamp = (x, y, z, r, color, power, more = {}) => halos.push({ at: [x, y, z], r, color: dim(color, power), power: 1, cover: 0.1 * power, ...more });
    for (const [, , x, y, r, color, power] of FOUND) lamp(x, y, 0.72, r, color, power, { beat: 0.3, speed: 0.12, phase: x });      // zawsze pierwsze na liście
    for (const [[x, y, z], dx, dy, dz, r] of PANES) lamp(x + dx, F + y + dy, z + dz, r * 4, warm, 0.5, { pull: 0.6 });
    for (const [[x, y, z], dx, dy, dz, r] of DOORS) lamp(x + dx, F + y + dy + r * 0.38, z + dz, r * 1.8, warm, 0.4, { pull: 0.6 });
    lamp(40.3, F - 0.4, -11.6, 2, mint, 0.16, { cover: 0, beat: 0.3, speed: 0.08 });      // grządki
    for (const [kind, x, z, w, skin] of DECOR) if (kind === "cap" && skin === "mushMint") lamp(x, F + w * 0.026, z + 0.12, 0.2 + w * 0.028, mint, 0.4, { beat: 0.35, speed: 0.1, phase: x });

    // ---------- kukiełki: wszystkie w jednym rysowaniu ----------
    const bridge = [0.2, 0.5, 0.8].map((t) => { const [x, y] = ropeAt(t); return [x, F + y - 0.12, ROPE.z + 0.5]; });
    const door = Math.max(...world.land.map.map((line) => line.indexOf("P"))) + 0.5;      // brama: lampion na jej lewym słupie
    const lanterns = [...bridge, ...HANGING.map(([x, y, z]) => [x, F + y, z]), [door - 1.86, F + 2.02, -0.82], [LAMP_POST[0] + 0.66, 0, LAMP_POST[1]]], MOTHS = 3, bulb = lanterns.length - 1;
    const { dolls } = THINGS.troupe(env, [...lanterns.map(() => LANTERN), ...WREATHS.map(() => WREATH), ...Array.from({ length: MOTHS }, () => MOTH)], { shadow: false });
    lanterns.forEach((at, i) => {
      if (i === bulb) at[1] = env.parts.mush.floor(LAMP_POST[0], at[2]) + LAMP_POST[2] - 0.1;
      const big = i < bridge.length ? 2 : i === bulb ? 1.7 : 1; dolls[i].root.position.set(...at); dolls[i].root.scale.setScalar(PX * big);
      lamp(at[0], at[1] - 0.3 * big, at[2], [1.5, 0.9, 1.7][i < bridge.length ? 0 : i === bulb ? 2 : 1], warm, 0.55, { beat: 0.12, speed: 0.21, phase: i * 0.37 });
    });
    const floats = dolls.slice(lanterns.length, lanterns.length + WREATHS.length), moths = dolls.slice(-MOTHS), [mx, my, mz] = lanterns[bulb];
    // łódka
    const planks = new VX.Builder();
    for (const [name, [r, g, b], boxes, glow = 0] of SKIFF) for (const [x0, y0, z0, x1, y1, z1] of boxes) {
      planks.box(x0, y0, z0, x1, y1, z1, { all: name, back: null }, { tint: [r, g, b], glow });
      planks.box(x0, -y1, z0, x1, -y0, z1, { all: name, back: null }, { tint: [r * 0.62, g * 0.52, b * 0.74], glow: glow * 0.3 });
    }
    const skiff = new THREE.Mesh(env.own(planks.geometry()), env.own(VX.tex.material({ key: "mush" })));
    skiff.name = "mush boat"; skiff.position.set(BOAT[0], F + BOAT[1], BOAT[2]); skiff.scale.setScalar(PX * 1.7); env.scene.add(skiff);
    for (const [y, power] of [[1.06, 0.3], [-1.06, 0.16]]) lamp(BOAT[0] - 0.94, F + BOAT[1] + y, BOAT[2], 1.1, warm, power, { beat: 0.12, speed: 0.2 });
    WREATHS.forEach(([x, z], i) => { floats[i].root.position.set(x, env.water, z); lamp(x, env.water + 0.34, z, 0.75, warm, 0.6, { beat: 0.25, speed: 0.5, phase: i * 0.29 }); });

    const glow = VX.halos(env, halos);
    VX.motes(env, { count: 60, x: 44, y: [F - 1, F + 9], z: [-10, -1.8], size: [0.05, 0.09], colors: [mint, "#c9fff0", "#ffe6c4"], drift: [0.05, 0.14, 0], sway: 0.35, soft: true, power: 0.55, seed: 5 });
    VX.motes(env, { count: 26, x: 42, y: [F, F + 4.5], z: [-11, -3.5], size: [0.07, 0.1], colors: ["#ffe27a", "#ffc85a"], drift: [0, 0, 0], sway: 1.3, blink: 0.55, speed: 0.13, soft: true, power: 0.9, seed: 9 });

    let stale = true, step = 0;
    const SMOKE = [HOME[0] - 2.05, F + HOME[1] + 9.1, HOME[2] - 0.7], DYE = VX.dye("#cbb4da");
    return {
      reset() { stale = true; },
      on(type) { if (type === "break" || type === "restore") stale = true; },
      tick() { if (++step % 20 === 0) { const k = hash(step, 7) - 0.5; env.parts.fx.spawn(VX.bits.SMOKE, SMOKE[0] + k * 0.3, SMOKE[1], SMOKE[2], 0.006 + k * 0.004, 0.016, 0, 0.5 + k * 0.2, 170, DYE, 0.15); } },
      update() {
        if (stale) { stale = false; for (let i = 0; i < FOUND.length; i++) glow.power(i, world.block(FOUND[i][0], world.rows - 1 - FOUND[i][1]) ? 1 : 0); }
        const { t } = VX.clock;
        for (let i = 0; i < lanterns.length; i++) { const o = dolls[i].body.rotation; o.z = 0.09 * Math.sin(t * 1.1 + i * 1.7) + 0.04 * Math.sin(t * 0.53 + i); o.x = 0.05 * Math.sin(t * 0.9 + i * 2.3); }
        for (let i = 0; i < floats.length; i++) {
          const f = floats[i], a = t * 0.5 + i * 2; f.root.position.y = env.water + 0.012 * Math.sin(t * 1.3 + i); f.root.rotation.set(0.05 * Math.sin(a), t * 0.05 + i, 0.05 * Math.cos(a * 0.8));
          f.flame.scale.set(1, 1 + 0.18 * Math.sin(t * 7 + i * 3) * Math.sin(t * 2.3 + i), 1);
        }
        skiff.rotation.z = 0.022 * Math.sin(t * 0.8); skiff.rotation.y = 0.05 * Math.sin(t * 0.31);
        for (let i = 0; i < moths.length; i++) {
          const m = moths[i], a = t * (0.9 + i * 0.23) + i * 2.1, r = 0.62 + 0.16 * Math.sin(t * 0.7 + i * 3);
          m.root.position.set(mx + Math.cos(a) * r, my - 0.45 + 0.3 * Math.sin(t * 0.8 + i * 1.9), mz + 0.2 + Math.sin(a) * r * 0.7);
          m.root.rotation.y = -a - Math.PI / 2; m.left.rotation.x = 0.7 * Math.sin(t * 17 + i); m.right.rotation.x = -m.left.rotation.x;
        }
      },
    };
  }, "mush");

  // ==========================================================================
  VX.theme("mush", {
    light: { sun: [-0.68, 0.62, 0.55], sunColor: "#ffc99c", sunPower: 3.4, sky: "#b9a6f2", ground: "#97739f", ambient: 2.55, haze: "#e3a2ba", hazeFrom: 4, hazeTo: 100 },
    water: 0.3,
    ground, spikes: bramble, gate: GATE,
    matter: { top: ["mushSide0", "mushTop0", "mushSide7"], body: ["mushRootcalm_1_0"], deep: ["mushStones0_0_0"], dust: [0.5, 0.42, 0.56] },
  });
})();
