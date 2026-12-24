// ==========================================================================
//  Kraina 4, Kura w Kosmosie: wyspy skał księżycowych w mgławicy.
//  Postacie i to, czym się tu gra, są w space-cast.js.
//
//  Układ obrazu (trzymaj się go, gdy coś dokładasz):
//  - Ciepłe światło pada z lewej góry, w cieniu jest magenta i turkus. Najjaśniejsza ciągła linia to kremowy pył na ścieżce, pod nim
//    fiołkowa ściana ze skalnych bochenków, a na samym dole poszarpane korzenie wyspy i pojedyncze kamienie. Między wyspami jest tylko kosmos.
//  - Dwa duże spokojne kształty trzymają obraz: fiołkowa poświata za planetą z pierścieniami i mgławica z obłoków pod nią. Różowa góra obłoków
//    wyrasta w środku, między planetą a małą Ziemią (w oknie pionowym po lewej, pod planetą); po prawej zostaje turkus i ciemne niebo,
//    bo tam żaba wysuwa różowy język.
//  - Trzy rzeczy do zapamiętania: rozbita rakieta z plastrem na dziurze (x 12); lądownik KURNIK-1, z którego okien wyglądają kurczęta (x 22);
//    kolejka linowa z kurczętami (x 25-36). Stoją na planetoidach z innej skały niż platformy: obłych, fiołkowych, za lekką mgłą. Kto skacze
//    w prawo, nie widzi obok krawędzi żadnej skały na tej samej wysokości, więc nie weźmie tła za następną platformę.
//  - Na każdym ekranie coś do odkrycia, a żarty idą parami. Kaktus nosi jedną skarpetę (x 4), druga suszy się w jaskini (x 31). Kurczę śpi w izbie
//    w lewej skale (x 1), a ktoś w spodku w ścianie (x 45). W ścianie jest też ryba w hełmie (x 19) i księżyc z sera z robakiem (x 27). Pod kurnikiem
//    wiszą nietoperze (x 24), wędkarz złowił but (x 35), a w cieniu platformy ktoś rozstawił leżak (x 41). Z bladej wyspy na lewo od rakiety
//    sypią się gwiazdy (x 8), a za kolejką śpi góra podobna do kury (x 33).
//  - Przy dołach rosną najwyższe rośliny: paprocie i dzwonki pokazują, gdzie kończy się wyspa. Dalej od brzegu są niskie kwiaty i puste miejsca.
//  - Platformy (sześć wzorów) są jaśniejsze i ostrzejsze niż wszystko, co lata w tle, i tylko one mają kremowy pył; tło za nimi jest ciemniejsze i barwne.
//  - Doły: od krawędzi ścieżki w dół widać tylko ciemne obłoki i gwiazdy: żadnej wyspy, na której dałoby się stanąć, i nic, po co warto by tam skoczyć.
//  - Rusza się mało i powoli: pył spod platform, dym, kolejka, wózek, mrugające kurczęta i oczy, kamienie pod wyspami, plamy światła na obłokach
//    i skałach. Świeci to, co ma czym: dzwonki, kryształy, okna i lampy; dzwonek zapala się za tym, kto go minął.
//  - W głąb: wydmy tuż za ścieżką (z -3 .. -7), planetoidy (-10 .. -19), blade wyspy malowane na płytach (-42 .. -46),
//    a za nimi niebo: trzy wały obłoków, planeta, Ziemia, gwiazdy i kometa.
// ==========================================================================
"use strict";
(() => {
  const { clamp, lerp, smoothstep, hash, noise } = VX, N = VX.TEXELS, PX = 1 / N;
  const { brush } = VX.tex, paint = VX.tex.painter("space"), { variants, grain, wave } = brush, flat = { dither: 0 };

  // ==========================================================================
  //  Obrazki
  // ==========================================================================
  const LAND = brush.ramps({
    dust:  ["#8f8098", "#ab9cab", "#c7b9bd", "#ddd1c9", "#eee3d3", "#fbf4e4"],
    rock:  ["#2a203e", "#382c50", "#493c64", "#5c4f79", "#73668f", "#9184a8"],   // trzy odmiany skały na warstwy ściany
    mauve: ["#33203e", "#45304f", "#594264", "#6f577b", "#887095", "#a78fb0"],
    slate: ["#231f42", "#302c55", "#3f3d6a", "#525280", "#696c98", "#878bb2"],
    slab:  ["#5f5274", "#786a8b", "#9284a2", "#ab9eb7", "#c4b8ca", "#dfd6df"],
    deep:  ["#150e26", "#1f1636", "#2c2147", "#3b2e58", "#4c3e6b", "#605280"],
    pink:  ["#4e1748", "#8a2a6e", "#cc4c94", "#ff86b8", "#ffd3e6"],
    mint:  ["#0f4750", "#187973", "#35b698", "#83ecc6", "#dcfff0"],
    cheese: ["#8f5e1e", "#c78c2a", "#edba40", "#ffd970", "#fff2b8"],
    grey:  ["#6a6a6a", "#8c8c8c", "#adadad", "#cecece", "#eeeeee"],               // do barwienia (tint)
    plant: ["#143a4a", "#1c5a63", "#2b807a", "#4aa98d", "#86d3a6"],
    fur:   ["#3a2452", "#553470", "#7a4a90", "#a869ac", "#dd97c0"],
    metal: ["#2f4a5e", "#45697c", "#6590a0", "#93bcc4", "#cfe8e6"],
    mist:  ["#4a3a6c", "#57467b", "#64528a", "#725f99", "#8370a8", "#9885ba"],   // planetoidy za pasem gry
    far:   ["#4c3a78", "#5f4b8d", "#7560a2", "#8d79b7", "#a896cb", "#cbbbe0"],   // blade wyspy na niebie
  });

  // ---------- pył na wierzchu ----------
  // ślad kury: trzy palce do przodu i jeden do tyłu; idzie w prawo. Wierzch widać w wielkim skrócie, więc palce są grube
  const PAW = ["....11.", "..11...", "1111111", "..11...", "....11."];
  const crater = (t, cx, cy, r) => {
    for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      const dx = (x - cx) / r, dy = (y - cy) / r, d = Math.hypot(dx, dy), lit = dx * 0.6 + dy * 0.8;
      if (d < 0.8) t.put(x, y, LAND.dust, 0.3 + lit * 0.22); else if (d < 1.2) t.put(x, y, LAND.dust, 0.82 - lit * 0.3);
    }
  };
  function dust(t, extra) {
    t.fill(LAND.dust, (x, y) => 0.74 + (grain(t, x, y, 3, 4, 1) - 0.5) * 0.24 + (grain(t, x, y, 9, 13, 2) - 0.5) * 0.12);
    for (let i = 0; i < 5; i++) { const x = Math.floor(t.rand() * N), y = Math.floor(t.rand() * N); t.add(x, y, -0.28); t.add(x + 1, y, -0.2); t.add(x, y - 1, 0.14); }
    if (extra) extra(t);
  }
  const paw = (t, x, y) => PAW.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "1") for (const k of [0, 1]) t.put(x + i, y + j * 2 + k, LAND.dust, 0.22); }));
  const DUST = [null, (t) => crater(t, 11, 14, 6), null, (t) => { crater(t, 22, 21, 4); crater(t, 7, 8, 3); }, null, (t) => brush.rock(t, 21, 12, 4, 3, LAND.slab, 0.6)];
  variants("spaceTop", 6).forEach((id, i) => paint(id, (t) => dust(t, DUST[i]), flat));
  // za ścieżką leży pył w cieniu, fiołkowy i ciemniejszy: na jego tle jasny bohater i kolce od razu rzucają się w oczy
  const shade = (t, x, y) => 0.42 + (grain(t, x, y, 3, 4, 1) - 0.5) * 0.24 + (grain(t, x, y, 9, 13, 2) - 0.5) * 0.14;
  const hollow = (t, cx, cy, r) => { for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
    const d = Math.hypot(x, y) / r, lit = (x * 0.6 + y * 0.8) / r; if (d < 1.25) t.put(cx + x, cy + y, LAND.slab, d < 0.85 ? 0.16 + lit * 0.14 : 0.62 - lit * 0.22);
  } };
  variants("spaceBack", 3).forEach((id, i) => paint(id, (t) => { t.fill(LAND.slab, (x, y) => shade(t, x, y)); if (i) hollow(t, 7 + i * 7, 8 + i * 6, 3 + i); }, flat));
  // brzeg jasnego pyłu: z przodu jeszcze ścieżka, z tyłu już cień
  variants("spaceShore", 2).forEach((id) => paint(id, (t) => {
    dust(t);
    for (let x = 0; x < N; x++) {
      const edge = Math.round((15 + (wave(t, x, 4, 5) - 0.5) * 16 + (wave(t, x, 9, 6) - 0.5) * 8) / 2) * 2;
      for (let y = 0; y < edge; y++) t.put(x, y, LAND.slab, shade(t, x, y) + (edge - y < 2 ? -0.12 : 0));
    }
  }, flat));
  variants("spacePath", 2).forEach((id, i) => paint(id, (t) => dust(t, (t) => { paw(t, 3 + i * 4, 5); paw(t, 19, 18 + i * 2); }), flat));

  // ---------- skała ----------
  // Ściana wyspy to warstwy: grube i zaokrąglone jak bochenki, a między nimi cienkie, ciemne i cofnięte. Na brzegach obrazu ich granice (wiersze
  // y0 .. y1 w opisie warstwy) leżą zawsze tak samo, a w środku falują, więc obrazy można układać w dowolnej kolejności. Warstwa, która
  // zaczyna się przed obrazem albo kończy za nim, przechodzi na sąsiedni obraz: dlatego nie ma w niej pęknięć.
  const STAIR = 2, CREST = [0.3, 0.17, 0.08];
  // jeden bochenek od kolumny a do e (poza obrazem = biegnie dalej); hole(x) = [od, do] wierszy, które mają zostać wolne, albo null
  function loaf(t, a, e, top, low, tone, out, ramp, hole) {
    let run = null; const close = () => { if (run && run[3] >= run[1]) t.raise(run[0], Math.max(0, run[1]), run[2], Math.min(t.H - 1, run[3]), out); run = null; };
    for (let x = Math.max(0, a); x < Math.min(t.W, e - 1); x++) {
      const q = Math.min(x - a, e - 2 - x), inset = q < 1 ? 4 : q < 3 ? 2 : q < 6 ? 1 : 0, gap = hole && hole(x);
      let y0 = Math.round((top(x) + inset) / STAIR) * STAIR, y1 = Math.round((low(x) - inset) / STAIR) * STAIR - 1;
      if (gap && gap[0] <= y1 && gap[1] >= y0) { if (gap[0] - y0 > 4) y1 = gap[0] - 1; else if (y1 - gap[1] > 4) y0 = gap[1] + 1; else { close(); continue; } }
      for (let y = Math.max(0, y0); y <= Math.min(t.H - 1, y1); y++) {
        const k = (y - y0) / Math.max(1, y1 - y0), edge = CREST[y - y0] || (y === y1 ? -0.2 : 0.06 - k * 0.24);
        t.put(x, y, ramp, tone + edge + (x - a < 2 ? 0.12 : e - 2 - x < 2 ? -0.14 : 0) + (grain(t, x, y, 3, 7, 8) - 0.5) * 0.16 + (grain(t, x, y, 12, 14, 9) - 0.5) * 0.1, 0.5);
      }
      if (!run || run[1] !== y0 || run[3] !== y1) { close(); run = [x, y0, x, y1]; } else run[2] = x;
    }
    close();
  }
  // okrągły dołek po meteorycie
  function dent(t, cx, cy, r, ramp, tone = 0.4) {
    for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
      const d = Math.hypot(x, y) / r, lit = (x * 0.55 + y * 0.8) / r; if (d < 0.9) t.put(cx + x, cy + y, ramp, tone - 0.3 + lit * 0.16);
      else if (d < 1.3) t.put(cx + x, cy + y, ramp, tone + 0.12 + lit * 0.2);
    }
  }
  // bands: [y0, y1, rampa, jasność, o ile wystaje, ile pęknięć, ile dołków]
  function strata(t, salt, bands, { wild = 1, hole = null, lift = 0 } = {}) {
    const { W, H } = t, rnd = (i, j, k) => hash(i, j, salt, k);
    // granica nr i na wysokości y; dolny brzeg warstwy i górny następnej falują razem, więc nigdy na siebie nie zachodzą
    const bend = (y, x, i) => {
      const q = x / W, swell = Math.sin(q * 6.28 + salt * 1.3 + i * 2) * 3.4 + Math.sin(q * 12.56 + salt * 2.1 + i * 3.1) * 2.2;
      return y <= 0 || y >= H ? y : y + swell * Math.sin(clamp(q, 0, 1) * Math.PI) * wild;
    };
    t.fill(LAND.deep, (x, y) => 0.5 + (grain(t, x, y, 4, 9, 5) - 0.5) * 0.4);
    bands.forEach(([y0, y1, ramp, tone, out, cracks, dents], i) => {
      const top = (x) => bend(y0, x, i), low = (x) => bend(y1, x, i + 1); let a = -20;
      for (let n = 1; n <= cracks + 1; n++) {
        const e = n > cracks ? W + 20 : Math.round((n - 0.5 + (rnd(n, i, 1) - 0.5) * 0.7) / cracks * (W - 16)) + 8, side = a < 0 || e > W;      // bochenki na brzegach są zawsze takie same
        loaf(t, a, e, top, low, tone + lift + (side ? 0 : (rnd(n, i, 2) - 0.5) * 0.16), side || out < 4 ? out : out - Math.floor(rnd(n, i, 3) * 3), ramp, hole); a = e;
      }
      for (let n = 0; n < dents; n++) {
        const r = 2 + Math.floor(rnd(n, i, 4) ** 2 * 3.4), x = 7 + Math.floor(rnd(n, i, 5) * (W - 14)),
          y = Math.round(lerp(Math.max(0, top(x)) + r + 3, Math.min(H, low(x)) - r - 2, rnd(n, i, 6))), gap = hole && hole(x);
        if (!gap || gap[0] > y + r + 2 || gap[1] < y - r - 2) dent(t, x, y, r, ramp, tone + lift);
      }
    });
  }
  // pył przewieszony przez krawędź: miękkie języki różnej długości
  function drape(t, long = 1) {
    for (let x = 0; x < t.W; x++) {
      const d = Math.round((4 + wave(t, x % N, 5, 3) * 6 + wave(t, x % N, 11, 4) * 5) * long / 2) * 2;
      for (let y = 0; y < d; y++) t.put(x, y, LAND.dust, 0.84 - y / d * 0.42 + (grain(t, x, y, 9, 5, 7) - 0.5) * 0.14, 0.5);
      if (d) { t.add(x, d, -0.34); t.add(x, d + 1, -0.2); }
    }
  }
  // Ściana jest u góry prawie tak jasna jak platformy, a w dół ciemnieje: wtedy brzeg dołu widać z daleka
  const TOPMOST = (n) => [[0, 18, LAND.slab, 0.3, 3, 0, 1 + n % 2], [24, 41, LAND.slab, 0.16, 4, 0, 1]];
  variants("spaceSide", 6).forEach((id, i) => paint(id, (t) => { strata(t, i + 1, TOPMOST(i)); drape(t); }, flat));
  variants("spaceFlatSide", 2).forEach((id, i) => paint(id, (t) => { strata(t, i + 11, TOPMOST(i)); drape(t, 0.7); }, flat));
  variants("spaceFlatBody", 3).forEach((id, i) => paint(id, (t) => strata(t, i + 21, [[-8, 8, LAND.slab, 0.12, 3, 0, 1], [12, 28, LAND.mauve, 0.6, 3, i % 2, 1]]), flat));
  variants("spaceRim", 2).forEach((id) => paint(id, (t) => t.fill(LAND.dust, (x, y) => 0.8 - y / N * 0.2 + (grain(t, x, y, 6, 6, 2) - 0.5) * 0.16), flat));

  // ---------- ściana: obrazy 2 × 2 klocki ----------
  // Brzeg jamy: owal z nierównym obrysem; zwraca hole(x) dla bochenków
  const oval = (cx, cy, rx, ry, salt) => (x) => {
    const d = (x + 0.5 - cx) / rx; if (Math.abs(d) >= 1) return null;
    const h = Math.sqrt(1 - d * d) * ry; return [Math.round(cy - h * (0.92 + 0.16 * hash(x >> 2, salt))), Math.round(cy + h * (0.92 + 0.16 * hash(x >> 2, salt + 1)))];
  };
  const inside = (t, hole, draw) => { for (let x = 0; x < t.W; x++) { const g = hole(x); if (g) for (let y = Math.max(0, g[0]); y <= Math.min(t.H - 1, g[1]); y++) draw(x, y, g); } };
  // jama: ciemna, u dołu jaśniejszy piasek
  const cavern = (t, hole) => inside(t, hole, (x, y, [a, b]) => {
    const drip = Math.floor(hash(x >> 1, 7) ** 2 * 7), sand = 3 + Math.floor(grain(t, x, 0, 5, 5, 2) * 4);                     // sople u góry, piasek u dołu
    if (y - a < drip) t.put(x, y, LAND.rock, 0.36 - (y - a) * 0.03); else if (b - y < sand) t.put(x, y, LAND.mauve, 0.4 + (b - y === sand - 1 ? 0.24 : 0));
    else t.put(x, y, LAND.deep, 0.02 + (y - a) / (b - a) * 0.14);
  });
  // napowietrzona muszla sprzed miliona lat: zwoje z żeberkami, coraz mniejsze ku środkowi
  function shell(t, cx, cy, R) {
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const r = Math.hypot(x, y), a = Math.atan2(y, x); if (r > R) continue;
      const whorl = Math.log(R / Math.max(r, 0.8)) / 0.52 + a / 6.283, k = whorl - Math.floor(whorl), rib = Math.sin(a * 14 + Math.log(r + 1) * 6) > 0.45;
      t.put(cx + x, cy + y, LAND.slab, 0.34 + Math.sin(k * 3.14) * 0.46 - (x * 0.5 + y * 0.8) / R * 0.2 - (rib ? 0.16 : 0) - (k < 0.12 ? 0.3 : 0));
    }
    for (let y = -R + 1; y < R; y += 2) { const w = Math.floor(Math.sqrt(R * R - y * y)) - 1; if (w > 1) t.raise(cx - w, cy + y, cx + w, cy + y + 1, Math.abs(y) < R * 0.6 ? 4 : 3); }
  }
  // Zakopany talerz: blacha, światełka dokoła, a pod kloszem ktoś śpi
  function saucer(t, cx, cy) {
    const lens = (y0, rx, ry, ramp, v, from, to) => { for (let y = from; y <= to; y++) {
      const h = 1 - ((y - y0) / ry) ** 2; if (h <= 0) continue; const w = Math.round(Math.sqrt(h) * rx);
      for (let x = -w; x <= w; x++) t.put(cx + x, y, ramp, v - (y - from) / (to - from) * 0.4 - x / rx * 0.16 + (y === from ? 0.2 : 0)); t.raise(cx - w, y, cx + w, y, 3);
    } };
    lens(cy - 1, 12, 13, LAND.slate, 0.3, cy - 13, cy - 2);
    for (let y = -5; y <= 4; y++) for (let x = -5; x <= 5; x++) if ((x / 5.4) ** 2 + (y / 4.8) ** 2 < 1) t.put(cx + x, cy - 5 + y, LAND.fur, 0.78 - (x * 0.4 + y * 0.6) * 0.05);      // głowa
    for (const x of [-3, 2]) for (const i of [0, 1]) t.put(cx + x + i, cy - 5, LAND.deep, 0.1); for (const x of [-1, 0]) t.put(cx + x, cy - 3, LAND.deep, 0.1);
    for (const [x, y] of [[-8, -9], [-9, -8], [-9, -7], [-7, -10], [-10, -5]]) t.put(cx + x, cy + y, ["#d8f4ff"], 0);
    lens(cy + 2, 27, 7, LAND.metal, 0.82, cy - 2, cy + 8);
    for (let i = 0; i < 6; i++) {
      const x = cx - 21 + i * 8; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) t.put(x + a, cy + 2 + b, LAND.cheese, 0.98 - b * 0.2); t.shine(x, cy + 2, x + 1, cy + 3, 0.9);
    }
  }
  // sznurek, na nim skarpeta, a obok lampka
  function laundry(t) {
    for (let x = 12; x < 55; x++) t.put(x, 25 + Math.round(Math.sin((x - 12) / 43 * 3.14) * 4), LAND.slab, 0.72);
    brush.stamp(t, 25, 29, ["rrrrr....", "rrrrr....", "ccccc....", "ccccc....", "rrrrr....", "rrrrr....", "ccccc....", "cccccc...", "rrrrrrrr.", "rrrrrrrrr", ".cccccccc", "....rrrr."],
      { r: "#d8483f", c: "#f6e6cc" });
    for (let y = 27; y < 31; y++) t.put(47, y, LAND.deep, 0.5); brush.stamp(t, 45, 31, [".yyy.", "yywyy", "yywyy", "yyyyy", ".yyy."], { y: "#ffc76a", w: "#fff6d8" }); t.shine(45, 31, 49, 35, 0.9);
    inside(t, oval(47, 34, 9, 9, 3), (x, y) => { const d = Math.hypot(x - 47, y - 33); if (d > 3) t.add(x, y, 0.24 - d * 0.02); });
  }
  // jeden kryształ od (x, y) w kierunku a: równy słupek z ostrym końcem, z jednej strony jasny, z drugiej w cieniu
  function shard(t, x, y, a, long, wide, ramp, hole, lit = 0) {
    const ux = Math.cos(a), uy = Math.sin(a), side = ux * 0.8 - uy * 0.5 > 0 ? 1 : -1;
    for (let k = 0; k <= long; k += 0.5) {
      const w = wide * Math.min(1, (long - k) / long * 2.6) / 2, tip = k > long * 0.62;
      for (let s = -w; s <= w; s += 0.5) {
        const px = Math.round(x + ux * k - uy * s), py = Math.round(y + uy * k + ux * s), g = hole(px); if (!g || py < g[0] || py > g[1]) continue;
        t.put(px, py, ramp, (s * side < -w * 0.1 ? 0.66 : 0.32) + (tip ? 0.16 : 0) + k / long * 0.12 + lit + (Math.abs(s) < 0.4 ? 0.14 : 0));
      }
    }
  }
  // Druza: w jasnej skorupce ciemna jama, dokoła drobne kryształy zwrócone do środka, a z dna wyrasta kępa dużych
  function geode(t, cx, cy, rx, ry, ramp, salt) {
    const hole = oval(cx, cy, rx, ry, salt), rnd = (i, k) => hash(i, salt, k), many = 17;
    inside(t, oval(cx, cy, rx + 4, ry + 4, salt), (x, y) => t.put(x, y, LAND.slab, 0.7 - ((x - cx) * 0.5 + (y - cy) * 0.8) / rx * 0.34));
    inside(t, oval(cx, cy, rx + 2, ry + 2, salt), (x, y) => t.put(x, y, LAND.slab, 0.2));
    inside(t, hole, (x, y) => t.put(x, y, ramp, 0.02 + Math.max(0, 0.14 - Math.hypot((x - cx) / rx, (y - cy) / ry) * 0.14)));
    for (let i = 0; i < many; i++) {
      const a = (i + rnd(i, 1) * 0.6) / many * Math.PI * 2;
      shard(t, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, a + Math.PI + (rnd(i, 2) - 0.5) * 0.7, 6 + rnd(i, 3) * 5, 3.4 + rnd(i, 4) * 2, ramp, hole, -0.12);
    }
    for (const [dx, long, wide, lean] of [[-10, 14, 5, -0.5], [11, 15, 5, 0.46], [-4, 23, 7, -0.16], [5, 19, 6, 0.2], [0, 12, 6, 0.02]])
      shard(t, cx + dx, cy + ry - 1, -Math.PI / 2 + lean, long, wide, ramp, hole, 0.08);
    t.shine(Math.ceil(cx - rx), Math.ceil(cy - ry), Math.floor(cx + rx), Math.floor(cy + ry), 0.35);
  }
  // skamieniała ryba w szklanym hełmie: kręgosłup, ości, ogon i czaszka
  function fossil(t, cx, cy) {
    const bone = (x, y, v) => t.put(Math.round(x), Math.round(y), LAND.dust, v), back = (x) => cy + Math.sin((x - cx) * 0.1) * 2;
    for (let x = cx - 19; x <= cx + 7; x++) { bone(x, back(x), 0.9); bone(x, back(x) + 1, 0.46); }
    for (let i = 0; i < 6; i++) {
      const x = cx - 12 + i * 3.4, long = 4 + Math.sin((i + 1) / 7 * Math.PI) * 5;
      for (let k = 1; k <= long; k++) { bone(x - k * 0.5, back(x) - k, 0.84 - k / long * 0.3); bone(x - k * 0.5, back(x) + 1 + k, 0.6 - k / long * 0.3); }
    }
    for (let k = 0; k <= 8; k++) for (const s of [-1, 1]) for (const [w, v] of [[0.8, 0.9], [0.2, 0.6]]) bone(cx - 19 - k * w, back(cx - 19) + s * k, v - (s > 0 ? 0.2 : 0));
    for (let y = -5; y <= 5; y++) for (let x = -6; x <= 7; x++) if ((x / 7) ** 2 + (y / 5.2) ** 2 < 1) bone(cx + 12 + x, cy + y, 0.8 - (x * 0.4 + y * 0.8) * 0.06);
    for (const [x, y] of [[14, -2], [15, -2], [14, -1], [15, -1], [16, 2], [17, 2], [18, 1]]) t.put(cx + x, cy + y, LAND.deep, 0.05);
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) {
      const d = Math.hypot(x, y), lit = -(x * 0.5 + y * 0.8) / 12; if (d > 10 && d <= 12) t.put(cx + 12 + x, cy + y, LAND.metal, 0.6 + lit * 0.4); else if (d <= 10) t.add(cx + 12 + x, cy + y, 0.05);
      if (d > 7 && d < 8.6 && x < -1 && y < -3) t.put(cx + 12 + x, cy + y, LAND.metal, 1);
    }
    for (let y = -7; y <= 8; y++) for (let x = 0; x < 3; x++) t.put(cx + x, cy + y, LAND.cheese, 0.7 - y * 0.04 - x * 0.12);
  }
  // żyła drobnych kryształów, na ukos przez warstwy; fall = o ile niżej jest każdy następny
  function vein(t, x, y, way, many, ramp, salt, fall = 2.2) {
    for (let i = 0; i < many; i++) {
      const r = 1 + Math.floor(hash(i, salt, 3) * 2.5), cx = Math.round(x + way * i * 4.2 + (hash(i, salt, 4) - 0.5) * 3), cy = Math.round(y + i * fall + (hash(i, salt, 5) - 0.5) * 4);
      for (let b = -r; b <= r + 1; b++) for (let a = -r; a <= r; a++) if (Math.abs(a) + Math.abs(b) <= r) t.put(cx + a, cy + b, ramp, 0.56 - (a * 0.5 + b * 0.7) / r * 0.34);
      else if (Math.abs(a) + Math.abs(b - 1) <= r) t.put(cx + a, cy + b, LAND.deep, 0.1);
      t.shine(cx - r, cy - r, cx + r, cy + r, 0.22);
    }
  }
  const DEEP = (a, b, c) => [[-8, 9, LAND.slab, 0.16, 4, 0, a], [14, 33, LAND.mauve, 0.66, 5, b, a + 1], [37, 56, LAND.rock, 0.56, 4, c, 2], [60, 72, LAND.mauve, 0.36, 2, 0, 0]];
  const PANELS = {
    calm: (t) => strata(t, 3, DEEP(1, 1, 0)), wavy: (t) => strata(t, 8, DEEP(2, 0, 1), { wild: 1.6 }), stones: (t) => strata(t, 5, DEEP(1, 2, 2), { wild: 1.2 }),
    veins: (t) => { strata(t, 24, DEEP(2, 1, 1), { wild: 1.3 }); vein(t, 8, 22, 1, 8, LAND.mint, 1); vein(t, 54, 40, -1, 6, LAND.pink, 2); },
    branch: (t) => { strata(t, 26, DEEP(1, 2, 0), { wild: 1.2 }); vein(t, 1, 38, 1, 14, LAND.mint, 4, -1.7); },      // odnoga druzy z obrazu obok
    fish: (t) => {
      const hole = oval(33, 35, 29, 17, 11); strata(t, 22, DEEP(1, 0, 0), { hole });
      inside(t, hole, (x, y, [a, b]) => t.put(x, y, LAND.deep, 0.4 - (y - a) / (b - a) * 0.12 + (y - a < 2 ? -0.3 : 0) + (b - y < 2 ? 0.3 : 0) + (grain(t, x, y, 5, 6, 3) - 0.5) * 0.24)); fossil(t, 33, 35);
    },
    cave: (t) => { const hole = oval(33, 36, 23, 17, 2); strata(t, 12, DEEP(1, 0, 0), { hole }); cavern(t, hole); },
    den: (t) => { const hole = oval(33, 36, 27, 17, 3); strata(t, 13, DEEP(1, 0, 0), { hole }); cavern(t, hole); laundry(t); },
    shell: (t) => { strata(t, 18, DEEP(1, 0, 0), { hole: oval(31, 34, 20, 19, 7) }); shell(t, 31, 34, 17); },
    ufo: (t) => { const hole = oval(32, 36, 30, 16, 5); strata(t, 19, DEEP(1, 0, 0), { hole }); cavern(t, hole); saucer(t, 32, 40); },
    pink: (t) => { const hole = oval(32, 34, 26, 20, 4); strata(t, 14, DEEP(1, 0, 0), { hole }); geode(t, 32, 34, 23, 17, LAND.pink, 3); },
    mint: (t) => { const hole = oval(33, 34, 25, 20, 6); strata(t, 15, DEEP(2, 0, 1), { hole }); geode(t, 33, 34, 22, 17, LAND.mint, 7); },
    cheese: (t) => {
      const hole = oval(32, 34, 27, 18, 8); strata(t, 16, DEEP(1, 1, 0), { hole });
      inside(t, hole, (x, y, [a, b]) => t.put(x, y, LAND.cheese, 0.7 - (y - a) / (b - a) * 0.3 + (y - a < 2 ? -0.35 : 0) + (grain(t, x, y, 6, 6, 3) - 0.5) * 0.12));
      for (const [cx, cy, r] of [[15, 33, 4.6], [27, 25, 3], [37, 38, 6], [50, 30, 3.6], [25, 45, 3], [49, 43, 2.4], [40, 23, 2],
        [20, 42, 1.8]]) for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
        const d = Math.hypot(x, y) / r; if (d < 1) t.put(Math.round(cx + x), Math.round(cy + y), LAND.cheese, 0.12 + (y > 0 ? d * 0.26 : 0));
        else if (d < 1.35 && y > 0) t.put(Math.round(cx + x), Math.round(cy + y), LAND.cheese, 0.98);
      }
    },
  };
  const PANEL = {}; for (const id in PANELS) PANEL[id] = VX.tex.mural("spaceWall_" + id, 2, 2, PANELS[id], { lands: "space", dither: 0 });
  // co jest w ścianie nad kolumnami x i x + 1; żadnego obrazu nie przecina dół
  const WALL = {
    "-4": "wavy", "-2": "stones", 0: "calm", 2: "cave", 4: "veins", 6: "shell", 12: "wavy", 14: "pink", 16: "calm", 18: "fish", 24: "stones", 26: "cheese", 28: "wavy", 30: "den",
    36: "wavy", 38: "calm", 40: "mint", 42: "branch", 44: "ufo", 46: "stones", 48: "wavy", 50: "calm",
  };

  // ---------- platformy: jaśniejsza skała, sześć różnych ----------
  const LIGHT = (y, a, b, n = 1) => [[0, y, LAND.slab, 0.56, 4, a, n], [y + 3, 40, LAND.slab, 0.42, 2, b, n]];
  const SLABS = {
    A: [3, (t) => { strata(t, 38, LIGHT(20, 1, 1, 2), { wild: 1.2 }); dent(t, 74, 10, 5, LAND.slab, 0.56); }],
    B: [3, (t) => {
      const hole = oval(50, 19, 26, 6, 9); strata(t, 32, LIGHT(12, 0, 1, 0), { wild: 0.6, hole }); inside(t, hole, (x, y) => t.put(x, y, LAND.mint, 0.1));
      for (let i = 0, x = 27; x < 74; i++, x += 5) {
        const h = 5 + Math.floor(hash(i, 5) * 5);
        for (let k = 0; k < h; k++) for (let s = -2; s <= 2; s++) if (Math.abs(s) <= (h - k) * 0.6) t.put(x + s, 23 - k, LAND.mint, s < 0 ? 0.8 : s ? 0.46 : 0.95);
      }
      t.shine(25, 13, 76, 25, 0.3);
    }],
    C: [3, (t) => { strata(t, 33, LIGHT(21, 1, 1, 0), { wild: 0.6 }); for (const [x, y, r] of [[17, 13, 5], [52, 15, 4], [73, 11, 6], [38, 9, 3]]) dent(t, x, y, r, LAND.slab, 0.56); }],
    // trzy różowe gniazda kryształów
    E: [3, (t) => {
      const nests = [[17, 20, 7, 6], [47, 17, 10, 8], [79, 21, 6, 5]], holes = nests.map(([x, y, rx, ry], i) => oval(x, y, rx + 2, ry + 2, i + 3));
      strata(t, 36, LIGHT(15, 1, 2, 0), { wild: 0.5, hole: (x) => holes.map((h) => h(x)).find((g) => g) || null });
      nests.forEach(([cx, cy, rx, ry], i) => {
        const hole = oval(cx, cy, rx, ry, i + 3); inside(t, holes[i], (x, y) => t.put(x, y, LAND.slab, 0.86 - ((x - cx) * 0.5 + (y - cy) * 0.8) / rx * 0.24));
        inside(t, hole, (x, y) => t.put(x, y, LAND.pink, 0.08));
        for (let k = 0; k < rx; k++) shard(t, cx - rx + 1 + k * 2, cy + ry, -Math.PI / 2 + (0.5 - k / rx) * -0.7, 4 + hash(k, i, 6) * ry, 3.2, LAND.pink, hole, 0.08);
        t.shine(cx - rx, cy - ry, cx + rx, cy + ry, 0.25);
      });
    }],
    // długie pęknięcie i kępki turkusowych porostów
    F: [3, (t) => {
      strata(t, 35, LIGHT(16, 1, 0, 1), { wild: 1.5 });
      for (const [cx, cy, rx, ry] of [[12, 12, 8, 4], [38, 24, 10, 4], [70, 10, 9, 4], [87, 25, 6, 3]]) for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
        const d = Math.hypot(x / rx, y / ry) + (hash(cx + x, cy + y, 8) - 0.5) * 0.7; if (d < 0.8) t.put(cx + x, cy + y, LAND.plant, 0.86 - d * 0.5 - y / ry * 0.16);
      }
    }],
    D: [2, (t) => { strata(t, 34, LIGHT(19, 0, 1, 1), { wild: 1.2 }); dent(t, 45, 10, 4, LAND.slab, 0.56); }],
  };
  const SLAB = {}; for (const id in SLABS) SLAB[id] = VX.tex.mural("spaceSlab" + id, SLABS[id][0], 1, SLABS[id][1], { lands: "space", dither: 0 })[0];
  variants("spaceSlabLow", 2).forEach((id, i) => paint(id, (t) => strata(t, 45 + i, LIGHT(13, 1, 1), { lift: -0.12 }), flat));
  paint("spaceSlabEnd", (t) => { strata(t, 37, LIGHT(17, 0, 1), { lift: -0.06 }); drape(t, 0.7); }, flat);

  // ---------- rzeczy budowane z klocków: jeden gładki obrazek do barwienia, deski, świecący, i skała wysp w tle ----------
  paint("spacePaint", (t) => t.fill(LAND.grey, (x, y) => 0.76 + (grain(t, x, y, 5, 5, 1) - 0.5) * 0.1 + (grain(t, x, y, 15, 15, 2) - 0.5) * 0.06), flat);
  paint("spaceGlow", (t) => { t.fill(["#ffffff"], 0); t.shine(0, 0, N - 1, N - 1, 1); }, flat);
  paint("spacePlank", (t) => {
    t.fill(LAND.grey, (x, y) => 0.66 + (grain(t, x, y, 2, 11, 1) - 0.5) * 0.3 + (y % 8 === 0 ? 0.16 : y % 8 === 7 ? -0.4 : 0));
    for (const [x, y] of [[9, 0], [24, 1], [15, 2], [4, 3]]) for (let k = 0; k < 7; k++) t.add(x, y * 8 + k, -0.3);
  }, flat);
  // kryształ: jasna i ciemna ściana; żebra kaktusa; pomięta złota folia
  const facet = (t, v, edge) => {
    t.fill(LAND.grey, (x, y) => v + (Math.floor((x + y * 0.6) / 9) % 3 === 0 ? 0.16 : 0) + (grain(t, x, y, 3, 5, 1) - 0.5) * 0.12);
    // pęknięcia w środku łapią światło
    for (const [x, y, l] of [[3, 27, 13], [8, 12, 8], [22, 30, 11], [27, 15, 9]]) for (let k = 0; k < l; k++) t.add(x + (k >> 1), y - k, k < 2 || k > l - 3 ? 0.1 : 0.24);
    for (let y = 0; y < N; y++) for (const x of [14, 15, 16, 17]) t.put(x, y, LAND.grey, edge);      // jasna krawędź między ścianami
  };
  paint("spaceGemLit", (t) => facet(t, 0.76, 1), flat); paint("spaceGemDim", (t) => facet(t, 0.06, 0.86), flat);
  paint("spaceRib", (t) => { t.fill(LAND.grey, (x) => [0.36, 0.62, 0.84, 0.66, 0.5][x % 6] ?? 0.2); for (let i = 0; i < 9; i++) t.put(2 + 6 * (i * 5 % 6), i * 7 % N, ["#ffffff"], 0); }, flat);
  paint("spaceFoil", (t) => { const { of, edge } = brush.plates(t, 5, 5, 1); t.fill(LAND.grey, (x, y) => { const k = y * N + x; return edge[k] < 0.8 ? 0.98 : 0.3 + hash(of[k], 3) * 0.6; }); }, flat);
  // ---------- naklejki na skały na końcach krainy ----------
  // okienko do izby wykutej w skale: lampa, obrazek z krową, hełm na kołku i ktoś, kto śpi pod pasiastą kołdrą
  const ROOM = ["#3a1c22", "#6b3228", "#a35a34", "#d08c48", "#f0c070", "#ffe9b0"];
  const NOOK = VX.tex.mural("spaceNook", 2, 2, (t) => {
    const hole = oval(32, 32, 26, 18, 3), cloth = { k: "#4a2a22", w: "#fff1d6", r: "#d8483f", y: "#ffd75e", o: "#e8743a", n: "#2a1a24", p: "#f0a0a0", g: "#8fa4b8", t: "#2f8f8c" };
    t.clear(); inside(t, oval(32, 32, 30, 22, 3), (x, y) => t.put(x, y, LAND.rock, 0.62 - ((x - 32) * 0.5 + (y - 32) * 0.8) / 30 * 0.4));
    inside(t, hole, (x, y, [a]) => { const d = Math.hypot(x - 38, (y - 25) * 1.2);
      t.put(x, y, ROOM, y > 43 ? 0.42 - (y % 4 === 0 ? 0.2 : 0) - d * 0.004 : Math.max(0.18, 0.8 - d * 0.02) - (y - a < 3 ? 0.3 : 0)); });
    for (let y = 15; y < 21; y++) t.put(38, y, ["#4a2a22"], 0); brush.stamp(t, 34, 21, ["...rrr...", "..rrrrr..", ".rrrrrrr.", "rrrrrrrrr", "...www..."], cloth);
    brush.stamp(t, 17, 20, ["kkkkkkkkk", "kwwwwwwwk", "kwnwwwnwk", "kwwwwwwwk", "kwwpppwwk", "kwwpppwwk", "kkkkkkkkk"], cloth);
    brush.stamp(t, 47, 22, ["..ggg..", ".gwtttg", "gwtttttg", "gttttttg", ".gtttg.", "..ggg.."], cloth);
    brush.stamp(t, 12, 33, ["kk...................kk", "kk..yyy..............kk", "kk.yyyyy.............kk", "kk.nnyyyo.rrwwrrwwrr.kk", "kkwwyyywwrrrwwrrwwrrrkk", "kkwwwwwwwrrrwwrrwwrrrkk",
      "kkwwwwwwwrrrwwrrwwrrrkk", "kkkkkkkkkkkkkkkkkkkkkkk", "kk...................kk", "kk...................kk"], cloth);
    brush.stamp(t, 38, 44, ["tt.tt", "tttttt"], cloth);
  }, { lands: "space", dither: 0 });
  // rodzina nietoperzy śpi głowami w dół, zawinięta w skrzydła: od góry łapki, skrzydła, nosek, oczy i uszy; środkowy zerka
  const BAT = (eyes) => ["...t.t....", "..aaanbb..", ".aaaanbbb.", ".aaaanbbb.", ".aaaanbbb.", ".aaaanbbb.", "..aaanbb..", "..affffb..", ".ffffffff.", ".fffppfff.", ...eyes, ".ffffffff.",
    ".fpf..fpf.", ".fp....pf.", ".f......f."];
  const ASLEEP = [".fnnffnnf."], AWAKE = [".fyyffyyf.", ".fynffnyf."];
  brush.sheet("spaceBats", [["spaceBats", 32, 20, (t, x) => [[0, 12, ASLEEP], [11, 15, AWAKE], [22, 13, ASLEEP]].forEach(([u, v, eyes]) => brush.stamp(t, x + u, v, BAT(eyes),
    { a: "#7d5799", b: "#553875", n: "#241238", t: "#7d5799", f: "#a673ad", p: "#f2a3c0", y: LAND.cheese[4] }))]], { lands: "space" });
  // ---------- rośliny, wycinki z przezroczystym tłem ----------
  brush.sheet("spaceMoss", [["spaceMoss0", 15, 11, brush.tuft(LAND.plant, 11)], ["spaceMoss1", 13, 9, brush.tuft(LAND.fur, 9)]], { lands: "space" });
  // Zwis: łodyga wije się w dół od (u, v), listki wyrastają na przemian z lewej i z prawej, a na końcu wisi świecąca kropla
  const DROP = ["..a..", ".aab.", "aabbb", "abbbc", ".bcc."], BEAD = [".a.", "abb", ".c."];
  function vine(t, u, v, long, ramp, { sway = 2, turn = 0, leaf = 0, drop = DROP } = {}) {
    let x = u;
    for (let k = 0; k < long; k++) {
      x = Math.round(u + (Math.sin(k * 0.24 + turn) - Math.sin(turn)) * sway * Math.min(1, k / 8)); t.put(x, v + k, LAND.plant, 0.78 - k / long * 0.42);
      if (leaf && k % leaf === leaf - 2 && k < long - 5) {
        const s = Math.floor(k / leaf) % 2 ? 1 : -1; for (const [a, b, q] of [[1, 0, 0.9], [2, 0, 0.72], [1, 1, 0.6], [2, 1, 0.5], [2, -1, 0.95]]) t.put(x + s * a, v + k + b, LAND.plant, q);
      }
    }
    brush.stamp(t, x - (drop[0].length >> 1), v + long - 1, drop, { a: ramp[4], b: ramp[3], c: ramp[2] });
  }
  brush.sheet("spaceVines", [
    ["spaceVine0", 11, 31, (t, x) => { vine(t, x + 5, 1, 15, LAND.mint, { sway: 2.4, turn: 5.4, drop: BEAD }); vine(t, x + 5, 1, 26, LAND.mint, { leaf: 5 }); }],
    ["spaceVine1", 10, 26, (t, x) => { vine(t, x + 5, 6, 9, LAND.pink, { sway: 3, turn: 1.8, drop: BEAD }); vine(t, x + 5, 6, 14, LAND.pink, { sway: 3, turn: 5.2, drop: BEAD });
      vine(t, x + 5, 6, 21, LAND.pink, { leaf: 6, turn: 3 }); }],
    ["spaceVine2", 9, 18, (t, x) => { vine(t, x + 4, 14, 7, LAND.mint, { sway: 2.4, turn: 5.2, drop: BEAD }); vine(t, x + 4, 14, 13, LAND.mint, { leaf: 4, turn: 1 }); }],
  ], { lands: "space" });
  // Kwiaty na pyle. Znaki w rysunkach: t/T łodyga i listek, a-d barwa główki od najjaśniejszej, y pyłek
  const BLOOMS = {
    // gwiazdka
    star: [LAND.pink, ["....a....", "....a....", ".aa.ab.bb", "..aayybb.", "...ayyb..", "..aabbbb.", ".ab.b..cc", "....T....", "....t....", ".T..t....", ".tT.t.T..", "..tttTt..",
      "....tt...", "....t...."]],
    // księżycówka: kwitnie sierpem
    moon: [LAND.cheese, ["..aab...", ".aab....", "aabb....", "aab.....", "aab.....", "aabb...a", ".abbbbbb", "..bbbcc.", "...tT...", "....t...", ".T..t...", ".tT.t.T.", "..ttttt.",
      "...tt...", "....t..."]],
    // bliźniacze kiełki z koralikami
    twins: [LAND.mint, [".....aa....", "....aabb...", "....abbc...", ".....bc....", ".aa..t..aa.", "aabb.t.aabb", "abbc.t.abbc", ".bc..t..bc.", "..t..t..t..", "..t..t..t..", "...t.t.t...",
      "...T.t.t...", "....Ttt....", "....ttt....", ".....t....."]],
  };
  const bloomOf = (id) => { const [ramp, rows] = BLOOMS[id], inks = { a: ramp[4], b: ramp[3], c: ramp[2], y: LAND.cheese[3], t: LAND.plant[2], T: LAND.plant[4] };
    return [rows[0].length, rows.length, (t, x, w, h) => brush.stamp(t, x, N - h, rows, inks)]; };
  brush.sheet("spaceBlooms", Object.keys(BLOOMS).map((id) => ["space_" + id, ...bloomOf(id)]), { lands: "space" });
  // Kreska o zmiennej grubości wzdłuż way(q), q = 0..1; paint(x, y, q, s) dostaje każdy jej piksel, s = -1 (lewy brzeg patrząc wzdłuż kreski) .. 1
  function stroke(t, way, thick, paint, many = 240) {
    const best = new Map();
    for (let i = 0; i <= many; i++) {
      const q = i / many, [x, y] = way(q), [ax, ay] = way(Math.max(0, q - 0.004)), [bx, by] = way(Math.min(1, q + 0.004)), l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l,
        ny = (bx - ax) / l, r = thick(q) / 2;
      for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let k = Math.floor(x - r - 1); k <= x + r + 1; k++) {
        const dx = k + 0.5 - x, dy = j + 0.5 - y, d = Math.hypot(dx, dy) / r, key = j * 512 + k; if (d > 1 || (best.has(key) && best.get(key)[0] <= d)) continue;
        best.set(key, [d, k, j, q, (dx * nx + dy * ny) / r, nx, ny]);
      }
    }
    for (const [, k, j, q, s, nx, ny] of best.values()) if (k >= 0 && j >= 0 && k < t.W && j < t.H) paint(k, j, q, s, nx, ny);
  }
  // Paproć-ślimak: łodyga idzie w górę i zwija się w spiralę, po zewnętrznej stronie ma listki, a w środku pąk
  const TURNS = 2.05, spiral = (q) => {
    if (q < 0.32) { const k = q / 0.32; return [22 - 7 * Math.sin(k * Math.PI / 2), 64 - 36 * k]; }
    const k = (q - 0.32) / 0.68, a = Math.PI + k * Math.PI * 2 * TURNS, r = 3.5 + 17.5 * (1 - k) ** 1.15; return [36 + Math.cos(a) * r, 28 + Math.sin(a) * r];
  };
  // łodyga wzdłuż way: obła, w pierścieniach; listek co 6-7 pikseli, coraz mniejszy, ostatni w miejscu q = to
  function frond(t, way, thick, ramp, to, rise = 0.22) {
    const lit = (nx, ny, s) => -(nx * 0.55 + ny * 0.8) * s;                 // światło z lewej góry
    for (let q = 0.03, from = way(q), next = 0, i = 0; q < to; q += 0.002) {
      const [x, y] = way(q), dx = x - from[0], dy = y - from[1], l = Math.hypot(dx, dy); from = [x, y]; next -= l; if (next > 0 || !l) continue;
      const ux = dx / l, uy = dy / l, long = 8 - i * 0.2, edge = 3 - i * 0.06; next = 6.6 - i++ * 0.06;
      stroke(t, (k) => { const w = edge + k * long, c = k * k * long * 0.7; return [x + uy * w + ux * c, y - ux * w + uy * c]; }, (k) => 3.4 - k * 2,
        (a, b, k, s) => t.put(a, b, ramp, 0.3 + k * 0.42 + (s < 0 ? 0.1 : 0)), 24);
    }
    stroke(t, way, thick, (x, y, q, s, nx, ny) => t.put(x, y, ramp, 0.4 + lit(nx, ny, s) * 0.36 + q * rise - (Math.floor(q * 44) % 3 === 0 ? 0.12 : 0)));
  }
  const FERN = {}; for (const [id, ramp, heart] of [["teal", LAND.plant, LAND.pink], ["plum", LAND.fur, LAND.mint]]) FERN[id] = VX.tex.mural("spaceFern_" + id, 2, 2, (t) => {
    t.clear(); frond(t, spiral, (q) => 8 - q * 5, ramp, 0.74); brush.stamp(t, 33, 25, ["..aa..", ".aabb.", "aabbbb", "abbbbc", ".bbcc.", "..cc.."], { a: heart[4], b: heart[3], c: heart[2] });
  }, { lands: "space", dither: 0 });
  // krzywy pień drzewiastej paproci: u góry kończy się tam, gdzie zaczyna się ślimak
  const TRUNK = VX.tex.mural("spaceFernTrunk", 2, 2, (t) => { t.clear(); frond(t, (q) => [22 + 9 * Math.sin((1 - q) * 2.3) - 4 * (1 - q) ** 2, 64 - 68 * q], (q) => 11 - q * 3, LAND.plant, 0.99, 0); },
    { lands: "space", dither: 0 });
  // Dzwonki: z cebuli wyrastają długie liście i łodyga, z której zwisają trzy kwiaty: duży, mniejszy i pąk
  const TOLLS = [[23, 14, 7.4, 13], [5, 27, 5, 9], [16, 8, 3, 5]];             // środek nasady, promień, długość
  function toll(t, cx, cy, R, long) {
    for (let j = 0; j < long; j++) {
      const q = j / (long - 1), w = R * (0.34 + 0.52 * Math.sin(Math.min(1, q * 1.25) * 1.57)) + (q > 0.84 ? 1.2 : 0), wide = Math.round(w);
      for (let i = -wide; i <= wide; i++) t.put(cx + i, cy + j, LAND.pink, 0.72 - i / w * 0.3 - (Math.abs(i * 3 % (wide + 1)) === 1 ? 0.14 : 0) + (q > 0.84 ? 0.16 : 0));
    }
    const k = Math.round(R * 0.4); for (let i = -k; i <= k; i++) for (let j = 0; j < 3; j++) if (Math.abs(i) + j < k + 1) t.put(cx + i, cy + long + j, LAND.cheese, 0.98 - j * 0.22);      // świecące serce
    for (let i = -Math.round(R * 0.4); i <= R * 0.4; i++) t.put(cx + i, cy - 1, LAND.plant, 0.75);
  }
  function bells(t) {
    t.clear();
    for (const [dir, long, lean] of [[-1, 24, 9], [1, 30, 13], [1, 15, 14], [-1, 13, 12]])
      stroke(t, (q) => [13 + dir * (1 + lean * q ** 1.6), 63 - long * Math.sin(q * 1.9) / Math.sin(1.57)], (q) => 5 * Math.sin(Math.PI * (0.16 + q * 0.8)) + 0.8,
        (x, y, q, s) => t.put(x, y, LAND.plant, 0.34 + q * 0.3 + (s * dir < 0 ? 0.2 : -0.04)), 60);
    const stalk = (q) => [13 - 4 * Math.sin(q * 2.4) + 14 * q ** 4, 63 - 58 * Math.sin(q * 1.72)];
    stroke(t, (q) => { const [x, y] = stalk(0.42); return [x - 7 * Math.sin(q * 1.57), y - 6 * Math.sin(q * 2.6) + 4 * q]; }, () => 2, (x, y) => t.put(x, y, LAND.plant, 0.5), 40);
    stroke(t, stalk, (q) => 3.6 - q * 1.4, (x, y, q, s) => t.put(x, y, LAND.plant, 0.5 - s * 0.24)); for (const b of TOLLS) toll(t, ...b);
  }
  const BELL = VX.tex.mural("spaceBell", 1, 2, bells, { lands: "space", dither: 0 });
  // skała wysp: obrazek powtarza się na niej co klocek, więc jego warstwy przechodzą przez brzegi
  const LOOP = (a, b, n) => [[-9, 8, a, 0.46, 0, 0, 0], [12, 20, b, 0.42, 0, n, 0], [23, 40, a, 0.46, 0, 0, 0]];
  variants("spaceRock", 2).forEach((id, i) => paint(id, (t) => strata(t, 41 + i, LOOP(LAND.rock, LAND.slate, i), { wild: 0.8 }), { dither: 0, flat: true }));
  paint("spaceUnder", (t) => strata(t, 51, LOOP(LAND.deep, LAND.deep, 0), { wild: 0.8, lift: 0.1 }), { dither: 0, flat: true });
  // sople skały pod platformami: ścianka w świetle i ścianka w cieniu, obie z drobnych odłupków
  variants("spaceFang", 2).forEach((id, i) => paint(id, (t) => { const { of, edge } = brush.plates(t, 4, 4, 2);
    t.fill(LAND.slab, (x, y) => { const k = y * N + x; return (i ? 0.34 : 0.76) + (hash(of[k], 3) - 0.5) * 0.26 - (edge[k] < 0.8 ? 0.16 : 0); }); }, flat));
  // skała planetoid: bez warstw i pęknięć, tylko tu i ówdzie miękki dołek, więc nie wygląda jak platforma
  variants("spaceMist", 5).forEach((id, i) => paint(id, (t) => {
    t.fill(LAND.mist, (x, y) => 0.58 + (grain(t, x, y, 7, 5, 1) - 0.5) * 0.3 + (grain(t, x, y, 14, 12, 2) - 0.5) * 0.1);
    for (const [x, y, r] of [[], [[13, 17, 8]], [], [[22, 10, 5], [7, 24, 3]], [[9, 9, 4]]][i]) dent(t, x, y, r, LAND.mist, 0.6);
  }, flat));
  // Blade wyspy na niebie, malowane w całości: sylwetka to maska z plam i kresek, a światło z lewej góry samo kładzie się na jej brzegach. Stoją tak daleko
  // i są tak duże (size w AWAY), że ich piksel wychodzi na ekranie tak samo duży jak wszędzie indziej.
  // tips = czubki na spodzie [x, połowa szerokości, jak głęboko]...; shape rysuje w masce, detail już w barwach
  const SHELF = 35, SPOUT = 83;                                     // na tej wysokości wyspa ma wierzch, a w tej kolumnie zaczyna się strumień gwiazd
  function atoll(t, salt, tips, shape, detail) {
    t.clear(); const { W, H } = t, mask = new Uint8Array(W * H), on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] > 0,
      set = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) mask[y * W + x] = 1; };
    const blob = (cx, cy, rx, ry) => {
      for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(x, y);
    };
    for (let x = 0; x < W; x++) {
      let deep = 0; for (const [cx, w, d] of tips) { const q = Math.abs(x - cx) / w; if (q < 1) deep = Math.max(deep, d * (1 - q) ** 0.8); }
      if (deep) for (let y = SHELF, low = SHELF + 2 + deep * (0.78 + 0.44 * hash(x >> 2, salt)); y < low; y++) set(x, y);
    }
    shape({ blob, line: (way, thick) => stroke(t, way, thick, set) });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
      const band = (y + Math.round(wave(t, x, 5, salt) * 6)) % 11;
      t.put(x, y, LAND.far, 0.6 - y / H * 0.42 + (!on(x - 1, y - 2) ? 0.4 : !on(x - 4, y - 5) ? 0.14 : 0) - (!on(x + 3, y + 2) ? 0.14 : 0) + (band === 0 ? -0.12 : band === 1 ? 0.07 : 0));
    }
    detail((x, y, v) => t.put(x, y, LAND.far, v), (x, y, rows) => brush.stamp(t, x, y, rows, { w: "#ffd98a", d: LAND.far[0], l: LAND.far[5], m: LAND.far[3], y: "#e8c878", o: "#d88a5a" }));
  }
  // drzewko o kopułach z liści: pień od (x, y) w górę i kilka kul
  const grove = ({ blob, line }, x, y, high, lean) => {
    line((q) => [x + lean * q * q, y - high * q], () => 2.4); for (const [dx, dy, r] of [[-3, 1, 3.4], [3, 0, 3.8], [0, -3, 3.6]]) blob(x + lean + dx, y - high + dy, r * 1.25, r);
  };
  const ISLETS = {
    // obserwatorium: kopuła z lunetą, w oknach światło
    dome: [2, [[30, 27, 20], [58, 22, 15], [80, 11, 8]], (m) => {
      m.blob(47, 36, 43, 4); m.blob(70, 35, 17, 7); m.blob(36, 23, 12, 11); for (let i = 0; i < 24; i++) m.line((q) => [25 + i, 23 + q * 13], () => 1.5);
      m.line((q) => [40 + q * 17, 17 - q * 10], (q) => 6 - q * 1.6); m.line((q) => [55.5 + q * 3, 7.8 - q * 2], () => 6.4); grove(m, 74, 29, 11, 4);
    }, (put, stamp) => {
      for (let x = 24; x < 49; x++) { put(x, 23, 0.98); put(x, 24, 0.24); } for (let y = 13; y < 22; y++) for (const x of [37, 38]) put(x + (y > 17 ? 1 : 0), y, 0.05);
      stamp(29, 27, ["ww", "ww", "ww"]); stamp(43, 27, ["ww", "ww", "ww"]); stamp(35, 28, ["dddd", "dwwd", "dwwd", "dwwd", "dwwd", "dwwd", "dwwd"]);
    }],
    // gwiazdospad: ze stawu na brzegu leje się gwiezdny pył i rozsypuje w pustce (dalej lecą już drobiny, patrz life)
    fall: [5, [[42, 31, 20], [70, 15, 12], [16, 14, 11]],
      (m) => { m.blob(46, 36, 44, 4); m.blob(30, 34, 18, 9); m.blob(18, 33, 11, 11); m.blob(39, 33, 9, 7); grove(m, 36, 28, 12, 4); grove(m, 16, 23, 9, -3); }, (put, stamp) => {
      const end = SPOUT + 6;
      for (let x = SPOUT - 27; x < end; x++) for (let y = 0; y < 2; y++) if (x < end - 3 - y || y) stamp(x, 33 + y, [hash(x >> 2, y, 6) < 0.3 ? "m" : "l"]);
      for (let y = 34; y < 63; y++) for (let x = SPOUT; x < end; x++) if (hash(x, y, 3) > (y - 42) / 24 + (x === SPOUT || x === end - 1 ? 0.3 : 0)) stamp(x, y, [hash(x, y >> 2, 4) < 0.35 ? "w" : "l"]);
    }],
    // góra, która wygląda jak śpiąca kura
    hen: [9, [[48, 34, 20], [22, 14, 12], [76, 15, 14]], (m) => {
      m.blob(48, 37, 42, 4); m.blob(48, 28, 27, 15); m.line((q) => [30 - q * 14, 22 - q * 14], (q) => 15 - q * 5); m.line((q) => [27 - q * 15, 25 - q * 9], (q) => 13 - q * 6);
      m.line((q) => [62 + q * 9, 24 - q * 12], (q) => 19 - q * 6);
      m.blob(72, 11, 7, 6.6); for (const [x, y, r] of [[68, 4.6, 2.3], [72, 3.8, 2.3], [76, 5.2, 2.1]]) m.blob(x, y, r, r * 1.2); m.line((q) => [77 + q * 6, 11.5 + q * 1.5], (q) => 5 - q * 3.4);
    }, (put, stamp) => {
      stamp(72, 11, ["d...d", ".ddd."]);                         // zamknięte oko
      // skrzydło: z przodu okrągłe, w stronę ogona ostre, z dwiema lotkami
      for (const [x0, x1, y0, deep] of [[29, 59, 21, 11], [33, 45, 27, 5], [38, 50, 31, 4]]) for (let q = 0; q <= 1; q += 0.01) {
        const x = Math.round(lerp(x1, x0, q)), y = Math.round(y0 + deep * Math.sin(Math.PI * q ** 0.55)); if (deep > 9 || q > 0.45) { put(x, y, 0.1); if (deep > 9) put(x, y - 1, 0.74); }
      }
      for (const [x, y] of [[41, 16], [47, 15], [54, 16]]) stamp(x - 2, y - 7, ["..m..", ".lmd.", ".lmd.", "lmmdd", "lmmdd", "..d..", "..d.."]);
    }],
    // skalny łuk, a pod nim huśtawka; ktoś się na niej buja
    arch: [14, [[26, 22, 16], [71, 21, 20]], (m) => {
      m.blob(48, 37, 44, 3.6); m.blob(24, 34, 15, 6); m.blob(73, 34, 15, 7);
      m.line((q) => [48 - 25 * Math.cos(q * Math.PI), 34 - 25 * Math.sin(q * Math.PI)], (q) => 15 - 5 * Math.sin(q * Math.PI) + Math.sin(q * 23) * 1.4); grove(m, 80, 28, 10, 5);
    }, (put, stamp) => {
      for (const x of [44, 52]) for (let y = 14; y < 29; y++) stamp(x, y, ["d"]); stamp(43, 29, ["dddddddddd"]); stamp(45, 22, [".yy...", "yydo..", "yyyy..", "yyyyy.", ".yyy.."]);
      stamp(33, 16, ["m", "m", "m", "m", "l", "w"]); stamp(61, 17, ["m", "m", "m", "w"]);
    }],
  };
  const ISLET = {}; for (const id in ISLETS) ISLET[id] = VX.tex.mural("spaceIslet_" + id, 3, 2, (t) => atoll(t, ...ISLETS[id]), { lands: "space", dither: 0 });

  // ==========================================================================
  //  Niebo: mgławica z kłębiastych obłoków, planeta z pierścieniami, Ziemia, gwiazdy i kometa
  // ==========================================================================
  // Trzy wały obłoków malujemy raz, każdy na swoim pasie obrazka (112 na 17,6 stopnia nieba). Kłąb to kula, a na jej grzbiecie siedzą
  // mniejsze. Piksel pamięta tylko jasność (światło pada z lewej góry; 0 = tu nie ma obłoku), barwy dobiera shader. Dół wału rozpływa się w ciemności.
  const CLOUD = { W: 1024, H: 160, TOP: 5, PIX: 0.11 }, hill = (x, at, wide, high) => high * Math.exp(-(((x - at) / wide) ** 2));
  // [najmniejszy i największy promień kłębów w pikselach, ile rzędów, wysokość grzbietu w stopniach nad horyzontem w miejscu x]
  const BANKS = [
    [8, 17, 6, (x) => -1.7 + 0.5 * Math.sin(x * 0.45) + hill(x, -8, 4, 1.5) + hill(x, -20, 5, 1.8) + hill(x, 30, 9, 2)],
    [12, 27, 6, (x) => -8 + 5 * smoothstep(-11, 1, x) + hill(x, 3.2, 3.3, 3.8) - 2.4 * smoothstep(4, 7.5, x) - hill(x, -30, 8, 1)],
    [16, 34, 4, (x) => -11.8 + 0.7 * Math.sin(x * 0.33 + 1) + hill(x, -13, 6, 1.2) + hill(x, 9, 5, 0.9)],
  ];
  function clouds() {
    const { W, H, TOP, PIX } = CLOUD, data = new Uint8Array(W * H * BANKS.length);
    BANKS.forEach(([small, big, rows, crest], bank) => {
      const rnd = VX.rng(41 + bank * 7), deep = new Float32Array(W * H).fill(-1e9), from = bank * W * H;
      // kula o środku (cx, cy) i promieniu r, wysunięta o z do widza; mum = kłąb, na którym siedzi: bierze z niego część światła
      const ball = (cx, cy, r, z, dim, mum) => {
        for (let y = Math.max(0, Math.ceil(cy - r)); y < Math.min(H, cy + r); y++) {
          const dy = cy - y, half = r * r - dy * dy, wide = Math.sqrt(half), end = Math.min(W, cx + wide), fade = 1 - smoothstep(H * 0.7, H * 0.96, y);
          for (let x = Math.max(0, Math.ceil(cx - wide)); x < end; x++) {
            const dx = x - cx, h = half - dx * dx; if (h <= 0) continue;
            const s = Math.sqrt(h), i = y * W + x; if (z + s <= deep[i]) continue;
            deep[i] = z + s; let l = (dx * -0.52 + dy * 0.74 + s * 0.42) / r;
            if (mum) l = l * 0.36 + ((x - mum.x) * -0.52 + (mum.y - y) * 0.74) / mum.r * 0.7;
            data[from + i] = 1 + 254 * clamp((0.5 + l * 0.5 - dim) * fade, 0, 1);
          }
        }
      };
      for (let row = 0; row < rows; row++) for (let x = (row % 2) * big * 0.5; x < W;) {
        const r = lerp(small, big, row ? 0.35 + 0.65 * rnd() : rnd()), top = (TOP - crest((x - W / 2) * PIX)) / PIX, dim = row * row * 0.03;
        const mum = { x, y: top + r * 0.75 + row * big * 0.8 + (rnd() - 0.5) * big * 0.4, r }, z = row * big * 0.7;
        ball(mum.x, mum.y, r, z, dim, null);
        for (let i = 0, n = 7 + Math.floor(rnd() * 4); i < n; i++) {
          const a = lerp(-0.15, 1.15, (i + rnd() * 0.7) / n) * Math.PI, far = r * lerp(0.7, 0.95, rnd()), q = r * lerp(0.24, 0.5, rnd());
          ball(x + Math.cos(a) * far, mum.y - Math.sin(a) * far, q, z + r * 0.35, dim, mum);
        }
        x += r * lerp(0.8, 1.2, rnd());
      }
    });
    const tex = new THREE.DataTexture(data, W, H * BANKS.length, THREE.RedFormat); tex.needsUpdate = true; return tex;
  }
  const SKY = [
    "#0b061d", "#120a29", "#1a1036", "#261747", "#35205a", "#482c6d",           // 0-5: kosmos
    "#132040", "#18344f", "#1d4b62", "#266471", "#38817f", "#62a896",           // 6-11: daleki wał, turkus
    "#1b0e33", "#33164a", "#50205f", "#712e74", "#954385", "#bd6296",           // 12-17: średni wał, magenta
    "#0e0722", "#170c2f", "#22123f", "#2f1950", "#3e2161", "#502c72",           // 18-23: bliski wał, prawie już ciemność
    "#7b5273", "#ad7c87", "#d6ac93", "#eed4ac", "#fff1cf",                       // 24-28: planeta
    "#705283", "#a983a3", "#d8b3b3", "#f6dfca",                                   // 29-32: jej pierścienie
    "#1d4a9e", "#2d70cb", "#58a4e8", "#4da56e", "#e9f5ff", "#a9ddff",           // 33-38: Ziemia: morze, ląd, chmury, powietrze
  ];
  const sky = `
uniform sampler2D uCloud;
const float PIX = ${CLOUD.PIX}, W = ${CLOUD.W}.0, H = ${CLOUD.H}.0;
vec3 pick( float base, float v, float n ) { return uRamp[ int( base + clamp( floor( v ), 0.0, n ) ) ]; }
// Jasność wału obłoków k w tym pikselu; -1 = tu go nie ma. Cały wał kołysze się o parę stopni (far = o ile pikseli, slow = jak długo);
// co drugi rząd rusza w innej chwili, więc obłok przelewa się, a nie skacze
float puffs( float k, vec2 p, vec2 c, float far, float slow ) {
  float y = floor( ( ${CLOUD.TOP}.0 - p.y ) / PIX ); if ( y < 0.0 || y >= H ) return -1.0;
  float x = c.x + W * 0.5 + floor( sin( uTime / slow ) * far + chance( vec2( floor( c.y / 2.0 ), k + 3.0 ) ) );
  float v = texelFetch( uCloud, ivec2( int( clamp( x, 0.0, W - 1.0 ) ), int( y + k * H ) ), 0 ).r;
  return v > 0.0 ? v : -1.0;
}
// Barwa v (od base) wału na tym, co za nim. Nisko w miejscu najciemniejszego tonu widać pustkę (open), bo inaczej prosty dół obrazka odcinałby się w dołach
vec3 over( vec3 col, vec3 open, float puff, float base, float v ) { return puff < 0.0 ? col : v < 1.0 && open.r >= 0.0 ? open : pick( base, v, 5.0 ); }
// Duże gwiazdy: najwyżej jedna w polu 34 × 34 pikseli; ramiona to rosną, to gasną
float bigStar( vec2 c ) {
  vec2 g = floor( c / 34.0 ), o = c - g * 34.0 - 3.0 - floor( vec2( chance( g ), chance( g + 7.0 ) ) * 28.0 ); float n = chance( g + 3.0 ), far = abs( o.x ) + abs( o.y );
  if ( n < 0.45 || min( abs( o.x ), abs( o.y ) ) > 0.5 ) return 0.0;
  float beat = sin( uTime * ( 0.35 + n * 0.5 ) + n * 90.0 ); return far < 0.5 ? 1.0 : far < 1.5 ? ( beat > -0.3 ? 0.6 : 0.0 ) : far < 2.5 && n > 0.8 && beat > 0.5 ? 0.3 : 0.0;
}
vec3 sky( vec2 p, vec2 c ) {
  float dust = noise( p * vec2( 0.09, 0.2 ) + vec2( uTime * 0.004, 4.0 ) ) * 0.65 + noise( p * vec2( 0.3, 0.55 ) - vec2( uTime * 0.007, 0.0 ) ) * 0.35;
  float night = smoothstep( 1.5, 4.0, p.y ) + 1.0 - smoothstep( -11.0, -9.0, p.y );
  // ku górze ciemnieje nierówno, smugami; pod wałami obłoków jest zupełnie ciemno, więc ich dół nigdzie się nie odcina
  float veil = 5.6 - abs( p.y + 0.6 ) * 0.56 + ( noise( p * vec2( 0.1, 0.34 ) + vec2( 2.0, 5.0 ) ) - 0.5 ) * 5.0, calm = ( 1.0 - smoothstep( -12.0, -8.0, p.y ) ) * smoothstep( -21.0, -14.0, p.y );
  vec3 col = ramp( min( max( ( dust - 0.42 ) * 8.0, veil ) * ( 1.0 - calm ), 5.2 ), c, 0.35 );
  // pod wyspami stoją ledwo widoczne fiołkowe obłoki: pustka ma głębię, a chłodne korzenie wysp odcinają się od niej barwą
  if ( p.y < -8.0 ) {
    vec2 w = mat2( 0.88, -0.47, 0.47, 0.88 ) * p;
    float wisp = noise( w * vec2( 0.16, 0.27 ) + vec2( uTime * 0.008, 9.0 ) ) * 0.58 + noise( w * vec2( 0.52, 0.8 ) - vec2( uTime * 0.014, 3.0 ) ) * 0.28 + noise( w * 1.7 + 5.0 ) * 0.14;
    col = ramp( clamp( ( wisp - 0.4 ) * 13.0 * smoothstep( -9.5, -18.0, p.y - ( wisp - 0.5 ) * 9.0 ), 0.0, 3.2 ), c, 0.35 );
  }
  vec3 star = uRamp[ 28 ] * max( stars( c, 0.9965 ) * 0.9, bigStar( c ) ) * night;
  col = max( col, star );
  // kometa: co trzy kwadranse minuty wolno przecina niebo; warkocz rozsypuje się w piksele
  float fly = mod( uTime + 8.0, 45.0 ); vec2 head = vec2( 0.95 - fly * 0.13, 0.0 ) * vHalf.x; head.y = 5.6 - fly * 0.2 - fly * fly * 0.006;
  if ( fly < 17.0 ) {
    vec2 q = ( p - head ) / PIX, way = normalize( vec2( 0.13 * vHalf.x, 0.2 + fly * 0.012 ) ); float along = dot( q, way ), side = abs( dot( q, vec2( -way.y, way.x ) ) ), tail = 1.0 - along / 80.0;
    if ( along > 0.0 && tail > 0.0 && side < 0.6 + tail * 1.6 && grid( c ) < tail * 1.15 - side * 0.12 ) col = tail > 0.72 ? uRamp[ 38 ] : tail > 0.4 ? uRamp[ 35 ] : uRamp[ 34 ];
    if ( length( q ) < 2.1 ) col = uRamp[ length( q ) < 1.2 ? 28 : 37 ];
  }
  // planeta: jej pasy powoli się przesuwają, pierścienie wirują, a dokoła krąży mały księżyc
  vec2 q = ( p - vec2( -0.2 * vHalf.x, 1.7 ) ) / 3.1; q = mat2( 0.95, 0.31, -0.31, 0.95 ) * q; float d = length( q ), r = length( q * vec2( 1.0, 3.9 ) );
  if ( d < 1.0 ) {
    float l = dot( vec3( q, sqrt( 1.0 - d * d ) ), vec3( -0.42, 0.62, 0.6 ) ),
      belt = sin( ( q.y + q.x * q.x * 0.14 ) * 13.0 + noise( vec2( q.x / ( sqrt( 1.0 - d * d ) + 0.8 ) * 2.4 + uTime * 0.03, q.y * 6.0 ) ) * 3.2 );
    col = pick( 24.0, l * 4.6 + 0.6 + ( belt > 0.35 ? -0.8 : 0.0 ), 4.0 );
  }
  if ( r > 1.3 && r < 2.2 && abs( r - 1.78 ) > 0.045 && ( q.y < 0.0 || d >= 1.0 ) ) {
    float turn = atan( q.y * 3.9, q.x ) / 6.2831853 + uTime * 0.008, grit = noise( vec2( turn * 32.0, r * 9.0 ) ) > 0.62 ? 1.0 : 0.0, shade = q.x > 0.35 && q.y > 0.0 ? 1.0 : 0.0;
    col = pick( 29.0, ( r < 1.55 ? 1.0 : r < 1.78 ? 3.0 : r < 2.05 ? 2.0 : 1.0 ) - shade - grit, 3.0 );
  }
  float way = uTime * 0.075 + 2.4; vec2 moon = ( q - vec2( cos( way ) * 2.55, sin( way ) * 0.72 ) ) / 0.15;
  if ( length( moon ) < 1.0 && ( sin( way ) < 0.0 || d >= 1.0 ) ) col = pick( 29.0, 1.6 + dot( moon, vec2( -0.9, 1.1 ) ), 3.0 );
  // Ziemia: chmury i lądy powoli się obracają
  vec2 e = ( p - vec2( min( 0.5 * vHalf.x, 11.0 ), 2.9 ) ) / 1.3; float o = length( e );
  if ( o < 1.0 ) {
    float z = sqrt( 1.0 - o * o ), land = noise( vec2( e.x / ( z + 0.6 ) * 1.7 + uTime * 0.02, e.y * 1.9 ) + 3.0 ), white = noise( vec2( e.x * 2.4 + uTime * 0.035, e.y * 4.2 ) + 9.0 );
    float l = dot( vec3( e, z ), vec3( -0.42, 0.62, 0.6 ) );
    col = o > 0.9 ? uRamp[ l > 0.1 ? 38 : 34 ] : white > 0.62 ? uRamp[ l > 0.2 ? 37 : 38 ] : land > 0.56 ? uRamp[ 36 ] : pick( 33.0, l * 3.0 + 0.5, 2.0 );
  }
  // obłoki, od dalekich do bliskich; po każdym powoli wędrują plamy światła. Najciemniejsze miejsca są już kosmosem: widać tam gwiazdy
  float soft = ( grid( c ) - 0.5 ) * 0.35, glow = ( noise( p * vec2( 0.13, 0.2 ) + vec2( uTime * -0.045, uTime * 0.012 ) ) - 0.5 ) * 1.5;
  // w oknie pionowym różowa góra stoi po lewej i niżej, żeby i tam nie była za językami żab; kończy się tam, gdzie bliski wał, i nic spod niego nie wystaje
  float slim = 1.0 - smoothstep( 12.0, 17.0, vHalf.x );
  float a = puffs( 0.0, p, c, 14.0, 23.0 ), g = puffs( 2.0, p, c, 24.0, 40.0 ),
    b = p.y < ${CLOUD.TOP}.0 - H * PIX ? -1.0 : puffs( 1.0, p + vec2( 0.0, slim * 3.3 ), c + vec2( floor( slim * 95.0 ), 0.0 ), 20.0, 31.0 );
  vec3 open = p.y < -8.0 ? col : vec3( -1.0 );
  col = over( col, open, a, 6.0, a * 5.6 + soft + glow - 0.2 ); col = over( col, open, b, 12.0, b * 5.6 + soft - glow - 0.4 ); col = over( col, open, g, 18.0, g * 6.0 + soft + glow );
  return col;
}`;

  // Wycinek o środku x: kępka stoi na wysokości y0, a zwis jest zaczepiony na y1; kołysze się ten koniec, przy którym wave > 0
  const cutout = (l, x, y0, y1, z, name, size, k, wave, glow = 0) => {
    const { tile, x: u, w, h } = VX.tex.cuts[name], [a, b, H] = [u * PX, (u + w) * PX, h * PX], d = w * PX * size / 2, sun = Array(4).fill(1 + glow);
    l.quad([[x - d, y0, z], [x + d, y0, z], [x + d, y1, z], [x - d, y1, z]], [0, 0.6, 0.8], [[a, 0], [b, 0], [b, H], [a, H]], VX.tex.layer(tile), { wave, sun, tint: [k, k, k] });
  };
  const HANG = [0.4, 0.4, 0, 0], STAND = [0, 0, 0.2, 0.2];

  // ==========================================================================
  //  Grunt i platformy
  // ==========================================================================
  const ISLANDS = [[-5, 8], [12, 20], [24, 32], [36, 53]];                     // wyspy na mapie: kolumny [od, do)
  // która platforma ma który obraz: "lewa kolumna,wiersz"
  const BOARD = { "0,3": "B", "44,3": "E", "3,5": "D", "41,5": "D", "5,7": "C", "13,7": "A", "25,7": "B", "41,7": "A", "0,8": "F", "45,8": "F", "16,9": "E", "28,9": "C" };
  function ground(g) {
    const { SIDE, was, trail, pick } = g;
    const mass = (c) => c < 0 || c > g.cols + 1;                                 // stoi tam skała na końcu krainy; za bramą grunt idzie jeszcze kawałek dalej
    const board = (c, r) => { let a = c, e = c; while (was(a - 1, r)) a--; while (was(e + 1, r)) e++; return [a, e]; };
    function picture(x, y, z, face) {
      const { cols, rows, floorRow, floorY } = g, r = rows - 1 - y, covered = was(x, r - 1, z) || (r === floorRow && mass(x)), turn = face === "left" ? 3 : face === "right" ? 5 : 0;
      if (face === "top") return covered ? "spaceUnder" : z === 0 && r === floorRow && trail(x) && hash(x, 7) < 0.45 ? pick("spacePath", 2, x, y,
        z) : z === -1 && r === floorRow ? pick("spaceShore", 2, x, y, z) : z < 0 ? pick("spaceBack", 3, x, y, z) : pick("spaceTop", 6, x, y, z);
      const next = turn === 3 ? x - 1 : turn ? x + 1 : x; if (next < -SIDE || next >= cols + SIDE) return null;      // koniec gruntu daleko poza kadrem
      if (y >= floorY) {
        if (covered) return pick("spaceSlabLow", 2, x, y, z, turn); if (turn) return "spaceSlabEnd";
        const [a] = board(x, r); return SLAB[BOARD[a + "," + r] || "A"][x - a];
      }
      if (!covered) return turn ? pick("spaceFlatSide", 2, x, y, z, turn) : pick("spaceSide", 6, x, y, z);
      if (turn || y === floorY - 1) return pick("spaceFlatBody", 3, x, y, z, turn);
      const at = x + 4; return at < 0 ? pick("spaceFlatBody", 3, x, y, z) : PANEL[WALL[(at & -2) - 4] || "calm"][floorY - 2 - y][at & 1];
    }
    // Spód platformy. Przed bohaterem jest tylko niski, wyszczerbiony brzeg (EDGE pikseli, nad przejściem na jeden klocek jeszcze niższy), bo w skoku musi być go
    // widać całego. Wszystko, co wisi niżej, jest za nim, na głębokości BEHIND: sople skały, każdy innej długości, a w przerwach między nimi kryształy i świecące
    // zwisy. Nad bramą nie wisi nic. Restart krainy buduje grunt od nowa, więc macierze są wspólne
    const EDGE = 5, BEHIND = -0.5, spike = new THREE.Matrix4(), turn = new THREE.Matrix4(), way = new THREE.Euler(0, Math.PI / 4, 0, "ZXY");
    // sopel: coraz cieńsze kawałki, każdy trochę inaczej obrócony; po lewej jasne, po prawej w cieniu
    function fang(b, x, y, long, wide) {
      let top = y + 0.02; for (const [i, [part, w]] of [[0.36, 1], [0.28, 0.7], [0.2, 0.46], [0.16, 0.24]].entries()) {
        const h = long * part, q = wide * w / 2, k = hash(Math.round(x * 8), i, 5) - 0.5;
        b.transform(spike.makeScale(1, 1, 0.5).multiply(turn.makeRotationY(Math.PI / 4 + k * 0.5)).setPosition(x + k * wide * 0.3, top, BEHIND));
        b.box(-q, -h, -q, q, 0, q, { left: ["spaceFang0", i / 4, i / 4], front: ["spaceFang1", i / 4, i / 4], bottom: "spaceUnder", all: null },
          { ao: [i ? 0.95 : 0.7, 1], tint: [1, 0.92, 1.12], glow: 0.35 }); top -= h;
      }
      b.transform(null);
    }
    function under(b, p, c, y) {
      const r = g.rows - 1 - y, [a, e] = board(c, r), gate = r > g.floorRow - 4 && g.underGate(e), low = was(a, r + 2) || was(e, r + 2), wide = e + 1 - a;
      b.box(c, y, -0.5, c + 1, y + 0.1, 0.5, { all: null, bottom: "spaceUnder" }, { ao: [1, 0.7] });
      for (let i = 0; i < 4; i++) {
        const rnd = (n) => hash(c * 4 + i, y, n), h = Math.max(0, Math.floor(rnd(1) * (low || gate ? 3 : EDGE + 2)) - (low || gate ? 0 : 1)), x = c + i / 4 + Math.floor(rnd(3) * 3) * PX;
        if (h) b.box(x, y - h * PX, -0.5, c + (i + 1) / 4, y, 0.5 + (Math.floor(rnd(2) * 3) + 0.5) * PX,
          { all: ["spaceSlabLow" + (i & 1), i / 4, 0.1], bottom: ["spaceUnder", i / 4, 0], top: null, back: null }, { ao: [1, 0.8] });
      }
      if (gate) return;
      // u = -0.5 .. 0.5 wzdłuż platformy, co druga jest odbiciem lustrzanym
      const n = (a * 5 + r * 3) % 4, name = n & 1 ? "pink" : "mint", flip = hash(a, r, 5) < 0.5 ? -1 : 1, at = (u) => (a + e + 1) / 2 + u * flip * wide, mine = (u) => Math.floor(at(u)) === c;
      const gems = (u, lean, h, w) => { if (mine(u)) { way.z = Math.PI + lean * flip; gem(b, spike.makeRotationFromEuler(way).setPosition(at(u), y + 0.05, BEHIND + 0.06), h, w, name); } };
      const vine = (u, size) => { if (mine(u)) cutout(p, at(u), y + 0.02 - VX.tex.cuts.spaceVine2.h * PX * size, y + 0.02, BEHIND + 0.2, "spaceVine2", size, 1, HANG, 0.4); };
      for (const [u, long, w] of low ? [[-0.2, 0.3, 0.3], [0.34, 0.2, 0.22]] : [[-0.16, 0.76, 0.56], [0.06, 0.46, 0.34], [0.39, 0.34, 0.3]]) if (mine(u)) fang(b, at(u), y, long, w);
      if (low) gems(0.1, 0.14, 0.36, 0.15); else if (n < 2) { gems(0.2, 0.12, 0.72, 0.22); gems(0.26, -0.3, 0.5, 0.16); vine(-0.38, 0.95); } else { vine(0.22, 1.05); vine(-0.36, 0.9); }
    }
    // na przedniej krawędzi tu i ówdzie niska kępka, nigdy na środku drogi
    function top(b, p, c, y) {
      if (hash(c, y, 21) > 0.36 || g.underGate(c)) return; const i = hash(c, y, 22) < 0.6 ? 0 : 1, size = 0.7 + hash(c, y, 23) * 0.2, h = VX.tex.cuts["spaceMoss" + i].h * PX * size;
      cutout(p, c + 0.3 + hash(c, y, 24) * 0.4, y + 0.98, y + 0.98 + h, 0.4, "spaceMoss" + i, size, 1.05, STAND);
    }
    return {
      picture, under, top, mass, lawn: () => true, lift: false,
      edge: g.sod({ tuft: ["spaceRim", 2], top: ["spaceTop", 6], tapers: false }),
    };
  }

  // ==========================================================================
  //  Rzeczy z klocków
  // ==========================================================================
  const INK = Object.fromEntries(Object.entries({
    coral: "#e8604a", red: "#c8403f", cream: "#f3dcb6", plaster: "#eeb691", pad: "#ffe6cf", wood: "#a5672f", honey: "#c98a45", bark: "#6b3f26", roof: "#2a8f8f", tiles: "#1f7079", gold: "#e0a03c",
      foil: "#b87428",
    dark: "#2a1d3c", night: "#150d24", steel: "#8f93b0", grey: "#5c5878", deep: "#33264e", warm: "#ffc76a", amber: "#8c3f1e", white: "#ffffff", pink: "#ff7fb4", mint: "#74e8bd",
    chick: "#ffd75e", down: "#fff0b4", tail: "#f2a93c", beak: "#e8743a", straw: "#d8b060", cheese: "#f0b83c",
    petal: "#ff9ec4", ribs: "#3c9478", rune: "#a85cff",
  }).map(([k, hex]) => [k, VX.dye(hex, 1)]));
  const PAINT = { all: "spacePaint", back: null }, BOARDS = { all: "spacePlank", back: null }, GLOW = { all: "spaceGlow", back: null }, FACE = { all: null, front: "spacePaint" };
  const ink = (name, k = 1, o) => ({ tint: INK[name].map((v) => v * k), ...o }), lamp = (name, k = 1) => ({ tint: INK[name].map((v) => v * k), glow: 1 });
  const put = (x, y, z, rz = 0, rx = 0, ry = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "ZXY")).setPosition(x, y, z);
  // Ściana z czterech dowolnych punktów (trzy = trójkąt), zwrócona w stronę out. Budowniczy z cieniami układa ze zwykłej ściany równoległobok,
  // więc te dostają światło bez cienia (sun ponad 1)
  function sheet(b, pts, out, uv, tile, { tint, glow = 0.001 }) {
    const [p, q, r] = pts, u = [0, 1, 2].map((i) => q[i] - p[i]), v = [0, 1, 2].map((i) => r[i] - p[i]),
      n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    const four = (list) => list.length > 3 ? list : [...list, list[2]], turn = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0, k = (turn ? -1 : 1) / l;
    b.quad(turn ? four(pts).reverse() : four(pts), n.map((c) => c * k), turn ? four(uv).reverse() : four(uv), VX.tex.layer(tile), { tint, sun: Array(4).fill(1 + glow) });
  }
  // Kryształ: słupek zwrócony kantem do widza, a na nim czubek z dwóch gładkich ścian, ścięty w jedną stronę; ściana po lewej jest zawsze jasna,
  // po prawej w cieniu, a u nasady cały jest ciemniejszy. Do grubego przyrósł z boku cieńszy
  function gem(b, at, h, w, name, k = 1) {
    const [lit, dim] = at.elements[5] > 0 ? ["spaceGemLit", "spaceGemDim"] : ["spaceGemDim", "spaceGemLit"];      // wiszący ma strony zamienione
    const before = b.m; b.transform(before ? new THREE.Matrix4().multiplyMatrices(before, at) : at);
    const column = (x, z, h, w, side) => {
      const tip = Math.min(h * 0.45, w * 1.25), body = h - tip, bands = Math.max(2, Math.round(body / 0.5)), r = w / 2, d = side * r * 0.55, top = [x + d, h, z + d],
        hue = (v) => INK[name].map((c) => c * k * v);
      for (let i = 0; i < bands; i++) {
        const y = body * i / bands; b.box(x - r, y, z - r, x + r, body * (i + 1) / bands, z + r, { left: [lit, 0.5, y], front: [dim, 0.5, y], right: null, top: null, bottom: null, back: null },
          { tint: hue(lerp(0.5, 1, (i + 0.5) / bands)), glow: 0.4 });
      }
      const [a, c, e] = [[x - r, body, z - r], [x - r, body, z + r], [x + r, body, z + r]];      // lewy róg, kant na wprost widza, prawy róg
      sheet(b, [a, c, top], [-1, 0.3, 0], [[0.5 - w, 0], [0.5, 0], [0.5, tip]], lit, { tint: hue(1.12), glow: 0.4 });
      sheet(b, [c, e, top], [0, 0.3, 1], [[0.5, 0], [0.5 + w, 0], [0.5, tip]], dim, { tint: hue(1.25), glow: 0.4 });
    };
    const side = hash(h * 100, w * 100) < 0.5 ? -1 : 1; column(0, 0, h, w, side); if (w > 0.4) { const d = side * w * 0.42; column(d + 0.03, d + 0.03, h * 0.66, w * 0.56, -side); }
    b.transform(before);
  }
  // Kępa kryształów: [przesunięcie w bok, w głąb, wysokość, grubość, pochylenie, barwa]...; ground(x, z) = wysokość skały, z której wyrasta każdy z osobna
  const cluster = (b, x, z, ground, list, k = 1) => { for (const [dx, dz, h, w, lean, name] of list) gem(b, put(x + dx, ground(x + dx, z + dz) - 0.18, z + dz, lean, 0.08, Math.PI / 4), h, w, name, k); };
  // łodyga, lina, drut: pudełka wzdłuż łamanej [[x, y]...]; w(q) i tint(q) = grubość i barwnik w części q długości
  function along(K, z, line, w, tint, skin = PAINT, o = {}) {
    for (let i = 1; i < line.length; i++) {
      const [ax, ay] = line[i - 1], [bx, by] = line[i], q = i / (line.length - 1), l = Math.hypot(bx - ax, by - ay), t = w(q) / 2, d = t + (i & 1) * 0.012;
      K.part((ax + bx) / 2, (ay + by) / 2, z, 0, 0, Math.atan2(by - ay, bx - ax), (k, s) => s.box(-l / 2 - t * 0.5, -t, -d, l / 2 + t * 0.5, t, d, skin, { tint: tint(q), ...o }));
    }
  }
  // napis z klocków; x, y = lewy górny róg, k = wielkość piksela litery
  const words = (s, text, x, y, z, k, name, o) => { for (const [a, b, c, d] of brush.letters(text).bars) s.box(x + a * k, y - d * k, z, x + c * k, y - b * k, z + 0.02, FACE, ink(name, 1, o)); };

  // Duża roślina z kilku obrazków: stoi na (x, y), a foot to kolumna pikseli, w której wyrasta z ziemi. Za nią stoją dwie ciemne kopie, więc ma grubość
  function plant(l, tiles, x, y, z, { size = 1, flip = false, foot = 16, k = 1, sway = 0.14, body = [[0.09, 0.4], [0.045, 0.55]], glow = 0 } = {}) {
    const H = tiles.length, IN = 0.3 * PX, at = (u) => x + (u - foot * PX) * size * (flip ? -1 : 1), wave = (v) => sway * (v / H) ** 1.5;
    for (const [back, dim] of [...body, [0, 1]]) tiles.forEach((row, j) => row.forEach((name, i) => {
      const [a, b] = flip ? [at(i + 1), at(i)] : [at(i), at(i + 1)], v = H - j - 1, [u0, u1] = flip ? [1 - IN, IN] : [IN, 1 - IN], q = z - back * size, w0 = wave(v), w1 = wave(v + 1),
        y0 = y + v * size, y1 = y0 + size;
      l.quad([[a, y0, q], [b, y0, q], [b, y1, q], [a, y1, q]], [0, 0.6, 0.8], [[u0, IN], [u1, IN], [u1, 1 - IN], [u0, 1 - IN]], VX.tex.layer(name),
        { wave: [w0, w0, w1, w1], sun: Array(4).fill(1 + glow), tint: [k * dim, k * dim, k * dim] });
    }));
  }
  const bellAt = (x, y, z, size, dir) => [x + dir * 0.31 * size, y + 1.14 * size, z];      // serce największego dzwonka

  // kaktus w jednej skarpecie
  function cactus(K, x, y, z) {
    const { round } = VX.shapes, s = K.s, green = (k = 1) => ink("ribs", k), rod = (u, r, a, b, o) => round(s, x + u, z, r, y + a, y + b, "spaceRib", { under: true, ...(o || green()) });
    rod(0, 0.34, -0.1, 1.8); rod(0, 0.27, 1.8, 1.96); rod(0, 0.15, 1.96, 2.06);
    s.box(x - 0.86, y + 0.66, z - 0.15, x - 0.2, y + 0.96, z + 0.15, { all: "spaceRib", back: null }, green(0.9)); rod(-0.72, 0.19, 0.66, 1.34); rod(-0.72, 0.13, 1.34, 1.44);
    s.box(x + 0.2, y + 0.9, z - 0.15, x + 0.84, y + 1.2, z + 0.15, { all: "spaceRib", back: null }, green(0.9)); rod(0.7, 0.19, 0.9, 1.5);
    // skarpeta w paski: pięta na ramieniu, palce zwisają na bok
    for (let i = 0; i < 6; i++) rod(0.7, i === 5 ? 0.27 : 0.245 + (i & 1) * 0.012, 1.42 + i * 0.13, 1.55 + i * 0.13, ink(i & 1 ? "cream" : "red"));
    for (let i = 0; i < 4; i++) K.part(x + 0.7 + 0.16 + i * 0.13, y + 2.2 - i * i * 0.022, z, 0, 0, -0.1 - i * 0.16,
      (k, b) => b.box(-0.075, -0.2, -0.2, 0.075, 0.2 - i * 0.02, 0.2, PAINT, ink(i & 1 ? "red" : "cream")));
    for (const [dx, dz] of [[-0.12, 0], [0.12, 0], [0, 0.12], [0, -0.05]]) s.box(x + dx - 0.07, y + 2.03, z + dz - 0.07, x + dx + 0.07, y + 2.17, z + dz + 0.07, PAINT, ink("petal"));
    s.box(x - 0.06, y + 2.08, z - 0.04, x + 0.06, y + 2.21, z + 0.1, PAINT, ink("warm"));
  }
  // Obrazek z klocków: rows = wiersze znaków, inks = { znak: barwa }; (x, y) = lewy górny róg, k = bok piksela
  function pixels(s, rows, inks, x, y, z, k, deep = 0.02, o) {
    rows.forEach((row, j) => { for (let i = 0, e; i < row.length; i = e) {
      for (e = i + 1; e < row.length && row[e] === row[i]; e++); if (inks[row[i]]) s.box(x + i * k, y - (j + 1) * k, z, x + e * k, y - j * k, z + deep, PAINT, ink(inks[row[i]], 1, o));
    } });
  }
  const WEDGE = [["......ww", "....wwyy", "..wwyyyy", "wwyyyyyy", "yyyoyyyy", "yoyyyyoy", "yyyyoyyy"], { w: "down", y: "cheese", o: "amber" }];      // trójkąt sera
  // drogowskaz: deska z napisem; arrow = 1 w prawo, 0 bez strzałki; icon = obrazek po napisie
  function sign(K, x, y, z, text, { k = 0.045, high = 1.1, arrow = 0, tilt = 0, icon = null } = {}) {
    const s = K.s, w = brush.letters(text).w * k, a = arrow ? 0.34 : icon ? icon[0][0].length * k + 0.16 : 0.12, W = w + 0.22 + a, H = 7 * k + 0.2;
    s.box(x - 0.07, y - 0.2, z - 0.07, x + 0.07, y + high + H * 0.7, z + 0.05, BOARDS, ink("bark"));
    K.part(x, y + high, z + 0.09, 0, 0, tilt, () => {
      s.box(-W / 2, -H / 2 + 0.03, -0.05, W / 2 - (arrow ? 0.3 : 0), H / 2, 0.04, BOARDS, ink("wood", 0.62)); words(s, text, -W / 2 + 0.12, 3.5 * k + 0.01, 0.045, k, "cream");
      if (arrow) for (let i = 0; i < 4; i++) s.box(W / 2 - 0.3 + i * 0.08, -H / 2 - 0.08 + i * 0.09, -0.05, W / 2 - 0.22 + i * 0.08, H / 2 + 0.08 - i * 0.09, 0.04, PAINT, ink("wood", 0.6));
      if (icon) pixels(s, ...icon, W / 2 - 0.1 - icon[0][0].length * k, 3.5 * k + 0.01, 0.04, k, 0.03);
    });
    s.box(x - 0.2, y - 0.2, z - 0.16, x + 0.2, y + 0.1, z + 0.2, { all: "spaceRock1", top: "spaceBack0", back: null });
  }

  // ==========================================================================
  //  Kolce i brama (w pikselach)
  // ==========================================================================
  // Pułapka: płyta skały pękła na kawałki, a ze szczelin, w których się żarzy, sterczą stalowe zęby
  function trap(b, { n, W, TOP, tooth, brick }) {
    const step = N / 3, ROW = 7.6, many = n * 4, dark = (k) => ({ tint: [k, k * 0.96, k * 1.1], ao: [1, 0.6] });
    for (let i = 0; i < many; i++) for (const [z0, z1, salt] of [[-13, -1, 1], [0, 13.4, 2]]) {
      const a = i * W / many, e = a + W / many, rnd = (k) => hash(i, salt, k), h = 3.4 + Math.round(rnd(1) * 3), x0 = i ? a + 0.7 : a - 1 - rnd(2) * 2,
        x1 = i < many - 1 ? e - 0.7 : e + 1 + rnd(2) * 2;
      brick([x0, 0, z0 - (salt === 1 ? rnd(3) * 2 : 0), x1, h, z1 + (salt === 2 ? rnd(3) * 2 : 0)], { all: "spaceRock" + (i & 1), bottom: null, back: null }, dark(0.86 + rnd(4) * 0.3));
      if (salt === 2 && i) b.box(a - 0.7, 0, 11.6, a + 0.7, 2.6, 12.4, "spaceGlow", lamp("pink", 0.8));
    }
    const one = (x, z) => {
      const top = TOP - hash(Math.round(x), Math.round(z), n) * 1.1; brick([x - 3.4, 4, z - 3.4, x + 3.4, 5.4, z + 3.4], { all: "spacePaint", bottom: null }, { tint: INK.steel, ao: [1, 0.7] });
      tooth(x, 5, z, top);
    };
    for (let i = 1; i < n * 3; i++) one(i * step, -ROW);
    for (let i = 0; i < n * 3; i++) one((i + 0.5) * step, ROW);
  }
  // Brama z tej samej skały, przysypana pyłem; z boków i zza niej wyrastają kryształy. Nad nią jest platforma, na której siedzi żaba: zasłoniłaby zwornik,
  // więc jego znak, krowa, świeci na tablicy z przodu platformy, a rogów nie ma wcale, bo sterczałyby za żabą
  const quarry = { stone: ["#2a2140", "#423659", "#5e5274", "#7c7093", "#9d92b2", "#c1b8cf", "#e6e0ee"], moss: ["#8f8098", "#b5a5ae", "#cdbfc0", "#e6dccf", "#fbf4e4"] };
  const { stones, ...arch } = VX.gate("space", { ...quarry,
    draw(b, { brick }) {
      // tablica: x0 .. x1, y0 .. y1. Leży na skale, która wystaje do 4 pikseli; jest o tyle na lewo od środka bramy, o ile z miejsca kamery przesuwa się to, co stoi bliżej niż wir
      const { w, h, at } = keystone.skin.front, K = 1.5, x0 = -36, x1 = -6, y0 = 65, y1 = 90, rock = { all: arch.slab, back: null };
      brick([x0, y0, 16, x1, y1, 20.5], rock, { tint: [0.14, 0.1, 0.24] });
      for (const [a, c, e, d] of [[x0, y0, x1, y0 + 2], [x0, y1 - 2, x1, y1], [x0, y0 + 2, x0 + 2, y1 - 2], [x1 - 2, y0 + 2, x1, y1 - 2]]) brick([a, c, 16, e, d, 22.5], rock);
      const rune = (x, y) => !Object.values(quarry).includes(at(x, y)[0]);      // to ten piksel zwornika, który nie jest ani kamieniem, ani pyłem
      for (let y = 0; y < h; y++) for (let x = 0, a = 0; x <= w; x++) if (x === w || !rune(x, y)) {
        const top = y1 + 8.5 - y * K; if (x > a) b.box(x0 + a * K, top - K, 20.5, x0 + x * K, top, 21.5, GLOW, lamp("rune")); a = x + 1;
      }
      for (const [x0, y0, z0, x1, y1, z1, i] of [[-60, 0, -30, -48, 7, -12, 0], [-55, 0, -14, -44, 4, -8, 1], [47, 0, -32, 61, 8, -13, 1], [43, 0, -15, 54, 5, -9, 0],
        [-68, 0, -26, -59, 4, -16, 1], [60, 0, -26, 69, 5, -17, 0]])
        brick([x0, y0, z0, x1, y1, z1], { all: "spaceRock" + i, top: "spaceBack0", bottom: null, back: null }, { tint: [1.25, 1.2, 1.3], ao: [1, 0.6] });
      const m = b.m; b.transform(new THREE.Matrix4().copy(m).scale(new THREE.Vector3(N, N, N)));      // od tej chwili w klockach
      for (const [x, y, z, h, w, lean, name] of [
        [-1.72, 0.12, -0.72, 1.7, 0.36, 0.34, "pink"], [-1.95, 0.16, -0.6, 1.05, 0.28, 0.78, "mint"], [-1.6, 0.12, -0.44, 0.7, 0.2, 0.2, "mint"], [1.7, 0.14, -0.74, 1.35, 0.34, -0.3, "mint"],
          [1.98, 0.16, -0.62, 0.95, 0.26, -0.82, "pink"], [1.62, 0.12, -0.42, 0.6, 0.18, -0.16, "pink"],
        [-1.5, 2, -1.2, 0.8, 0.24, 0.5, "mint"], [1.48, 2, -1.2, 0.9, 0.26, -0.56, "pink"],
      ]) gem(b, put(x, y, z, lean, 0, Math.PI / 4), h, w, name, 0.9);
      b.transform(m);
    },
  }), keystone = stones.find(({ box }) => box[4] === 95), GATE = { ...arch, stones: stones.filter((one) => one !== keystone), horns: [] };      // zwornik sięga najwyżej, do 95

  // ==========================================================================
  //  Wyspy
  // ==========================================================================
  // krater: jak wysoko jest grunt w odległości d (1 = brzeg) od środka
  const bowl = (d, high) => d < 0.7 ? -high * 0.7 : d < 1.12 ? high : d < 1.7 ? high * (1.7 - d) : 0;
  // miejsca wspólne dla wysp i życia; y liczone od ścieżki
  const DEN = { x: 0.95, y: 5.35 }, ROCKET = { x: 11.7, z: -12, y: 1.2 }, COOP = { x: 21.95, z: -16, y: 1.4 }, STOP = { x: 38, z: -17, y: 1.8 };
  // Planetoidy, na których stoją rakieta, kurnik i stacja: obłe jak ziemniaki, blade i z przerwą po bokach, żeby nikt nie wziął ich za platformy.
  // flat = dokąd od środka (1 = brzeg) wierzch jest równy, dalej opada o drop; deep = grubość, hole = krater [x, z, promień]
  const ROCKY = {
    rocket: { ...ROCKET, x: ROCKET.x - 0.3, rx: 2.05, rz: 1.9, flat: 0, drop: 1.6, deep: 3.3, salt: 2, hole: [ROCKET.x - 0.25, -11.8, 0.8] },
    coop: { ...COOP, x: COOP.x + 0.45, rx: 4.4, rz: 3.3, flat: 0.74, drop: 1.4, deep: 4, salt: 5 },
    stop: { ...STOP, x: STOP.x - 0.3, rx: 3.5, rz: 2.5, flat: 0.7, drop: 1.3, deep: 3.8, salt: 8 },
  };
  // [spód, wierzch] planetoidy w miejscu (px, pz) albo null; perch = na jakiej wysokości coś tam stoi
  const lump = ({ x, y, z, rx, rz, flat, drop, deep, salt, hole }, px, pz) => {
    const a = (px - x) / rx, b = (pz - z) / rz, t = Math.atan2(b, a), d = Math.hypot(a, b) / (1 + 0.06 * Math.sin(t * 3 + salt) + 0.04 * Math.sin(t * 5 + salt * 2)); if (d >= 1) return null;
    const q = Math.max(0, (d - flat) / (1 - flat)), pit = hole ? bowl(Math.hypot(px - hole[0], (pz - hole[1]) * 1.2) / hole[2], 0.3) : 0;
    return [y - drop - (deep - drop) * Math.sqrt(1 - d * d) * (0.75 + 0.4 * noise(px * 0.9, pz * 0.9, salt)), y - drop * (1 - Math.sqrt(1 - q * q)) + pit];
  };
  const perch = (isle, x, z) => { const [px, pz] = [x, z].map((v) => Math.floor(v * 4) / 4 + 0.125); return isle.y + Math.round((lump(isle, px, pz)[1] - isle.y) * 4) / 4; };
  // Co, x, z, y spodu, wielkość, strona. Miejsca dobrane do tego, co stoi bliżej: gwiazdospad widać zawsze razem z jego wyspą, a śpiąca kura ma wolną głowę
  const AWAY = [["arch", -12, -42, 0.6, 2.7, 1], ["dome", -1.8, -44, 1.2, 2.8, 1], ["fall", 8, -42, 2.2, 2.7, 1], ["hen", 33, -46, 0.4, 2.9, 1], ["arch", 47, -42, 2.4, 2.7, -1],
    ["dome", 60, -44, 1, 2.8, -1]];
  // x, z, wysokość, strona
  const BELLS = [[1.9, -2.1, 0.8, 1], [13.2, -2, 0.8, 1], [19.6, -2.96, 1, 1], [24.6, -1.95, 0.9, -1], [36.5, -2.3, 0.95, 1], [43.2, -1.9, 0.75, -1]];
  // x, z, odmiana, wielkość, w którą stronę się zwija (1 = w prawo)
  const FERNS = [[0.7, -2.9, "plum", 1.2, 1], [7.4, -2.3, "plum", 0.95, -1], [12.8, -3.4, "teal", 1.05, 1], [25.2, -3.46, "teal", 1.25, 1], [31.6, -2.2, "plum", 0.9, -1]];
  const TREES = [[31.1, -3.4, 0.85, -1]];                          // drzewiaste: x, z, wielkość, strona
  // kwiaty na pyle, kępami, a między nimi pusto: x, z, który
  const GARDEN = [[0.5, -1.5, "twins"], [1.1, -1.9, "twins"], [1.5, -1.35, "star"], [4.6, -1.5, "star"], [6.6, -1.4, "moon"], [7.1, -1.75, "star"], [7.6, -1.35, "moon"], [12.4, -1.4, "star"],
    [12.8, -1.8, "star"], [15.3, -1.5, "twins"], [15.8, -1.9, "twins"],
    [16.3, -1.45, "twins"], [18.9, -1.4, "moon"], [19.5, -1.8, "star"], [25.3, -1.45, "twins"], [25.8, -1.8, "star"], [28.1, -1.4, "moon"], [28.7, -1.8, "moon"], [30.7, -1.5, "star"],
      [36.3, -1.6, "star"], [36.9, -1.4, "twins"], [40.6, -1.5, "moon"], [44.2, -1.6, "twins"]];
  // lina kolejki: od masztu przy kurniku do stacji; ropeAt(t) = punkt w części t drogi (y od ścieżki)
  const ROPE = { from: [24.9, 6.1], to: [36.4, 6.6], z: -16.4, sag: 0.9 }, ropeAt = (t) => [lerp(ROPE.from[0], ROPE.to[0], t), lerp(ROPE.from[1], ROPE.to[1], t) - ROPE.sag * 4 * t * (1 - t)];

  const RAILS = [19, 25, -17];                                      // tory biegną pod kurnikiem: x początku, x końca, z
  // przedni brzeg planetoidy, tam, gdzie jej wierzch zaczyna opadać: siedzi na nim wędkarz
  const brink = (isle, x) => { for (let z = isle.z + isle.rz - 0.125; z > isle.z; z -= 0.25) if (lump(isle, x, z) && perch(isle, x, z) > isle.y - 0.4) return [x, perch(isle, x, z), z + 0.05]; };
  const SEAT = brink(ROCKY.stop, 35.3);

  // wydmy za ścieżką, ze słupków co ćwierć klocka: rise = o ile wyżej niż ona jest tam grunt, stand = na jakiej wysokości stoi roślina
  const HOLES = [[5.6, -4.3, 1.1], [16.8, -4.5, 1.2], [27.4, -4.7, 1.25], [41.8, -4.2, 1.1], [48.6, -4.6, 1.2]];      // kratery: x, z, promień
  const rise = (x, z) => {
    let y = (1 - smoothstep(-4.4, -2.4, z)) * (noise(x * 0.37, z * 0.42, 3) * 1.9 - 0.4); for (const [cx, cz, r] of HOLES) y += bowl(Math.hypot(x - cx, (z - cz) * 1.2) / r, 0.36);
    return Math.max(-0.25, y);
  };
  // Dokąd w głąb sięga wydma wyspy nr n: z góry ma zaokrąglony brzeg, więc wyspa nie kończy się prostą kreską. Przy dołach nie ma jej wcale
  const back = (x, n) => {
    const [x0, x1] = ISLANDS[n], a = x0 < 0 ? -30 : x0 + 0.4, b = x1 > 50 ? 80 : x1 - 0.4, u = Math.abs(x - (a + b) / 2) / ((b - a) / 2);
    return u >= 1 ? -2.5 : -2.5 - 4.2 * Math.sqrt(1 - u * u) * (0.72 + 0.4 * noise(x * 0.45, n, 9));
  };
  const crest = (px, pz, n) => rise(px, pz) - 0.7 * (1 - smoothstep(0, 1.1, pz - back(px, n))) ** 2;      // wierzch słupka; tylny brzeg jest obły
  const stand = (x, z) => {
    if (z > -2.5) return 0; const [px, pz] = [x, z].map((v) => Math.floor(v * 4) / 4 + 0.125); return Math.round(crest(px, pz, ISLANDS.findIndex(([a, e]) => x > a && x < e)) * 8) / 8 - 0.05;
  };

  // skała pod wyspami: czubki [x, z, głębokość, promień] każdej wyspy
  const TIPS = [
    [[-2.6, -1, 2.6, 2.4], [1.6, -0.8, 3.7, 3], [5, -0.5, 2.2, 1.9], [7.1, -0.6, 1.3, 1.2]], [[15.4, -0.9, 3.5, 2.8], [18.3, -0.5, 1.7, 1.5], [13.2, -0.6, 1.4, 1.3]],
    [[29.4, -0.9, 3.8, 2.7], [26.2, -0.6, 2.2, 2]], [[38.6, -0.7, 2.5, 2.3], [43.8, -1, 4, 3.4], [48.8, -0.8, 2.6, 2.4]],
  ];
  // garby [x, promień, wysokość]: niskie i obłe, zakrywają miejscami prostą granicę ściany i spodu; zawsze obok znalezisk (WALL)
  const KNUCKLES = [[0.7, 1.3, 0.5], [5, 1.1, 0.36], [12.9, 0.85, 0.42], [17, 1.3, 0.5], [24.9, 1, 0.46], [29, 1.4, 0.4], [37.6, 1.5, 0.5], [42.9, 1.2, 0.36], [47.4, 1.4, 0.5]];
  // Słupki pod wyspą nr n: [dół, góra] w miejscu (px, pz). Spód zaczyna się równo z przednią ścianą, więc nie ma na nim jasnej półki
  const DEEPEST = 3.9, roots = (n) => {
    const [x0, x1] = ISLANDS[n];
    return (px, pz) => {
      const e = Math.min(px - x0, x1 - px); if (e < 0) return null;
      let g = 0.35; for (const [tx, tz, t, r] of TIPS[n]) { const q = Math.hypot(px - tx, (pz - tz) * 0.8) / r; if (q < 1) g = Math.max(g, t * (1 - q) ** 0.85); }
      g = Math.min(g * (0.72 + 0.56 * hash(Math.floor(px * 2), Math.floor(pz * 2 + 1), n)), 0.25 + Math.max(0, e) * 1.7, DEEPEST);
      return [-g, 0];
    };
  };
  // Wysokość warstwy tej skały: od -5 do 0 jest ich równo 41, a nad zerem żadna nie leży w jednej płaszczyźnie z wypukłościami ściany (te idą co 1/32)
  const LAYER = 5 / 41, layer = (y) => Math.round((y + 5) / LAYER) * LAYER - 5;
  // miejsce pod wyspą, w kolumnie x, w którym można zaczepić zwis albo kryształ: spód pierwszego od widza słupka, który jest dość gruby, żeby go utrzymać
  const hook = (x) => {
    const at = roots(ISLANDS.findIndex(([a, e]) => x > a && x < e)), px = Math.floor(x * 4) / 4 + 0.125;
    for (let z = 0.375; z > 0; z -= 0.25) { const [low, high] = (at(px, z) || [0, 0]).map(layer); if (high - low > 0.4) return [px, low + 0.03, z]; }
  };
  // kępy kryształów na spodzie wysp: x, barwa, wielkość; stoją tam, gdzie skała jest równa na szerokość całej kępy
  const KEEL = [[2, "pink", 1], [15.4, "mint", 1], [29.2, "pink", 1.1], [38.25, "mint", 0.8], [43.5, "pink", 1]];
  // trzy różne układy kępy: [przesunięcie, długość, grubość, pochylenie]...
  const BUNCH = [
    [[0.04, 1.5, 0.32, 0.08], [-0.15, 1, 0.24, -0.32], [0.18, 0.75, 0.2, 0.52], [-0.18, 0.62, 0.17, -0.8]],
    [[-0.1, 1.15, 0.3, -0.24], [0.12, 1.45, 0.26, 0.06], [0.2, 0.85, 0.2, 0.42], [0.02, 0.6, 0.2, -0.08], [-0.2, 0.62, 0.17, -0.75]],
    [[0, 1, 0.36, 0.02], [0.16, 1.3, 0.24, 0.24], [-0.16, 0.8, 0.2, -0.42], [0.2, 0.62, 0.16, 0.75]],
  ];

  function islands(env, F) {
    const on = (x, z) => F + stand(x, z);
    const carve = VX.shapes.sculptor(env), { round, drum } = VX.shapes, layers = (name, n) => variants(name, n).map(VX.tex.layer);
    const skins = [{ tiles: layers("spaceBack", 3) }, { tiles: layers("spaceRock", 2) }];
    // Skóry od 2 w górę: obrazy ściany 2 × 2 klocki, po jednej na klocek; panel() wybiera obraz dla pary kolumn i pary wierszy
    const BIG = ["calm", "wavy", "stones"]; for (const id of BIG) for (const row of PANEL[id]) for (const name of row) skins.push({ tiles: [VX.tex.layer(name)] });
    const panel = (id, x, y, z) => {
      const u = Math.floor(id === "left" ? z : id === "right" ? -z : x), v = Math.floor(y);
      return 2 + Math.floor(hash(u >> 1, v >> 1, id === "front" ? 1 : 2) * BIG.length) * 4 + (v & 1 ? 0 : 2) + (u & 1);
    };
    const BANDS = [1.1, 0.86, 1, 0.78, 0.94];
    // skała ma jaśniejsze i ciemniejsze warstwy; w dół ciemnieje i łapie turkus od mgławicy pod spodem
    const dye = [1, 1, 1], tone = (r, g, b) => { dye[0] = r; dye[1] = g; dye[2] = b; return dye; };
    const stripes = (y, top, deep, k) => {
      const v = clamp((top - y) / deep, 0, 1), s = BANDS[Math.floor(y * 1.7 + 40) % 5] * lerp(1, 0.55, v) * k; return tone(s * (1 - v * 0.3), s * (1 + v * 0.12), s * (1 + v * 0.18));
    };

    // planetoida w tle; w dół ciemnieje i chłodnieje, jakby rozpływała się w pustce
    const mist = [{ tiles: layers("spaceMist", 5) }];
    function isle(K, spec) {
      const { x, y, z, rx, rz, drop, deep } = spec, s = 0.25, nx = Math.ceil(rx * 1.1 / s), nz = Math.ceil(rz * 1.1 / s), low = -Math.ceil(deep + 0.5), snap = (v) => Math.round(v / s) * s;
      carve(K, [snap(x) - nx * s, F + y + low, snap(z) - nz * s], [nx * 2, (0.5 - low) / s, nz * 2], s, s, (px, pz) => { const r = lump(spec, px, pz); return r && r.map((v) => F + v); }, {
        skins: mist, round: (px, py, pz) => { const up = py - F - y + drop; return [(px - x) / rx * 1.3, up / (up > 0 ? drop : deep - drop), (pz - z) / rz * 1.1 + 0.2]; },
        tint: (px, py) => { const v = clamp((F + y - py) / deep, 0, 1); return tone(lerp(1.1, 0.5, v), lerp(1.04, 0.5, v), lerp(1.12, 0.66, v)); },
      });
    }

    // ---------- wyspy, po których się chodzi: spód i wydmy za ścieżką ----------
    function belly(K, [x0, x1], n) {
      const s = 0.25, h = LAYER, Z0 = -2.5, low = -5;
      carve(K, [x0, low, Z0], [Math.round((x1 - x0) / s), Math.round(-low / h), Math.round((0.5 - Z0) / s)], s, h, roots(n), {
        skins, skin: () => 1, tint: (px, py) => stripes(py, 0.8, 6, 1.5), round: (px) => [Math.sin(px * 2.1) * 0.35, -0.5, 0.6],
      });
    }
    // garb z drobnych kostek, obły jak bochenki ściany; o pół piksela obok nich, bo inaczej ich ściany leżałyby w jednej płaszczyźnie i migotały
    function knuckle(K, [x, r, high]) {
      const s = 0.125, h = LAYER, low = 0.7, deep = 0.4, n = Math.ceil(r / s);
      carve(K, [Math.round(x / s) * s - n * s + PX / 2, -7 * h, 0.5 + PX / 2], [n * 2, 13, 3], s, h, (px, pz) => {
        const q = Math.hypot((px - x) / r, (pz - 0.5) / deep), k = q < 1 ? Math.sqrt(1 - q * q) : 0; return k > 0.2 ? [-low * k, high * k] : null;
      }, { skins, skin: () => 1, tint: (px, py) => stripes(py, 0.8, 6, lerp(1.1, 1.5, smoothstep(-low, high, py))), round: (px, py) => [(px - x) / r * 1.2, py / (py > 0 ? high : low) * 0.9, 0.7] });
    }
    function dunes(K, [x0, x1], n) {
      const s = 0.25, h = 0.125, Z0 = -7.5, low = F - 4;
      carve(K, [x0, low, Z0], [(x1 - x0) / s, Math.round((F + 2.5 - low) / h), Math.round((-2.5 - Z0) / s)], s, h, (px, pz) => {
        const edge = back(px, n); return pz < edge ? null : [F - 1 - 2 * smoothstep(edge, -2.5, pz) - hash(Math.floor(px * 2), Math.floor(pz * 2), 4) * 0.6, F + crest(px, pz, n)];
      }, {
        skins, skin: (id, px, py) => id === "top" || py > F - 0.3 ? 0 : 1, round: (px, py, pz) => [(rise(px - 0.3, pz) - rise(px + 0.3, pz)) * 1.6, 0.9, (rise(px, pz - 0.3) - rise(px, pz + 0.3)) * 1.6],
        tint: (px, py, pz) => { if (py < F - 0.3) return stripes(py, F, 3, 0.9); const v = lerp(1.04, 0.76, clamp((-2.5 - pz) / 3.5, 0, 1)); return tone(v, v * 0.97, v * 1.04); },
      });
    }
    // ---------- końce krainy: ciemne, krzywe skały ----------
    // slip = o tyle cofnięta jest cała skała, żeby nie dotykała pasa gry
    const SLIP = 0.06;
    function cliff(K, x0, x1, range) {
      const s = 0.5, h = 0.25, Z0 = -8, low = -4;
      carve(K, [x0, low, Z0 - SLIP], [(x1 - x0) / s, Math.round((19 - low) / h), Math.round((1.5 - Z0) / s)], s, h, range, {
        skins, skin: (id, px, py, pz) => id === "top" ? 1 : panel(id, px, py, pz), round: (px, py, pz) => [px < 10 ? 0.5 : -0.5, 0, 0.4], tint: (px, py) => stripes(py, 14, 19, 0.95),
      });
    }
    // przed ścianą stoją przypory różnej wysokości, więc nie jest płaska; high = na ile dziś jej tu starcza
    const prop = (x, z, high) => z > 0.45 + 1.1 * noise(x * 0.9, 2, 7) ? 0 : 1 + (high - 1) * noise(x * 0.8, z * 1.3, 11) ** 1.2 * (1.5 - z * 0.6);
    const west = (x, z) => {
      const lane = z > -1, d = (lane ? -SLIP : 0.4 + 1.3 * noise(z * 0.5, 3, 4)) - x; if (d < 0) return null;
      // przypora przy samej ścieżce jest niska, dalsze coraz wyższe: brzeg skały schodzi więc stopniami, a nie jedną kreską
      const top = z > 0.45 ? Math.min(13, prop(x, z, 10), F + 1.2 + d * 4.5 + noise(x * 1.3, z, 12) * 1.5) : lane ? 13 + noise(x * 0.7, z, 6) * 2
        : F + 3.5 + Math.min(d, 3) * 2.2 + noise(x * 0.6, z * 0.5, 5) * 3;
      return top ? [-1.5 - noise(x, z, 8) * 2, top] : null;
    };
    const east = (x, z) => {
      const lane = z > -2.75, d = x - (lane ? 49.5 : 46.6 + 1.6 * noise(z * 0.6, 8, 4)); if (d < 0) return null;
      const top = z > 0.45 ? Math.min(F + 6, prop(x, z, 8)) : lane ? F + 4 + d * 1.5 + noise(x * 0.7, z, 6) * 2 : F + 1.25 + Math.min(d, 6) * 1.1 + noise(x * 0.6, z * 0.5, 5) * 2.5;
      return top ? [-1.5 - noise(x, z, 8) * 2, top] : null;
    };

    // Obły głaz przysypany z góry pyłem: (x, z) = środek, y = na czym leży, r = promień, k = jasność. OFF: jego kostki nigdy nie leżą równo z kostkami gruntu
    function boulder(K, x, y, z, r, k = 1) {
      const s = 0.125, n = Math.ceil(r * 1.1 / s), OFF = 0.045, [ax, az] = [x, z].map((v) => Math.round(v / s) * s - n * s + OFF), from = [ax, y - 0.25 - OFF, az];
      const salt = Math.round(x * 7), high = r * (0.85 + hash(salt, 1) * 0.4);
      carve(K, from, [n * 2, Math.ceil((high + 0.35) / s), n * 2], s, s, (px, pz) => {
        const a = Math.atan2(pz - z, px - x), q = Math.hypot(px - x, pz - z) / r / (1 + 0.1 * Math.sin(a * 3 + salt)); return q < 1 ? [y - 0.25, y + high * (1 - q ** 3) + 0.04] : null;
      }, { skins, round: (px, py, pz) => [(px - x) / r * 1.6, (py - y) / high * 1.2 - 0.3, (pz - z) / r * 1.4],
        tint: (px, py) => { const v = k * lerp(0.5, 1.12, smoothstep(0, 1, (py - y) / high)); return tone(v * 0.96, v * 0.9, v * 1.04); } });
    }
    // Blacha o skośnych brzegach między dwiema łamanymi low i high ([x, y] od nasady do czubka), gruba na 2 × deep; hue = barwa każdego kawałka,
    // turn(x, y, z) ustawia ją w przestrzeni
    function blade(s, low, high, deep, hue, turn) {
      const face = (list, out, name) => sheet(s, list.map((p) => turn(...p)), turn(...out), [[0, 0], [1, 0], [1, 1], [0, 1]], "spacePaint", ink(name));
      for (let i = 1; i < low.length; i++) {
        const name = hue[i - 1], [a, b, c, d] = [low[i - 1], low[i], high[i], high[i - 1]];
        for (const z of [deep, -deep]) face([a, b, c, d].map(([x, y]) => [x, y, z]), [0, 0, Math.sign(z)], name);
        for (const [[ax, ay], [bx, by], up] of [[a, b, -1], [d, c, 1]]) {
          const l = Math.hypot(bx - ax, by - ay); face([[ax, ay, -deep], [bx, by, -deep], [bx, by, deep], [ax, ay, deep]], [(ay - by) / l * up, (bx - ax) / l * up, 0], name);
        }
      }
      const [x, y0] = low[low.length - 1], y1 = high[high.length - 1][1]; face([[x, y0, -deep], [x, y1, -deep], [x, y1, deep], [x, y0, deep]], [1, 0, 0], hue[hue.length - 1]);
    }
    // ---------- rakieta: spadła dziobem w dół, a na dziurze ma plaster ----------
    function rocket(K, s) {
      const ring = (r, y0, y1, name, o) => round(s, 0, 0, r, y0, y1, "spacePaint", { under: true, ...ink(name), ...o });
      K.with(put(ROCKET.x - 0.6, F + ROCKET.y - 0.4, ROCKET.z, 2.62).multiply(put(0, -5.4, 0)), () => {
        ring(0.62, -0.9, -0.3, "grey"); ring(0.72, -1, -0.9, "steel"); ring(0.42, -0.35, 0, "dark"); ring(0.95, -0.02, 0.5, "steel"); ring(1.12, 0.5, 1.05, "cream"); ring(1.2, 1.05, 3.3, "coral");
        ring(1.23, 1.06, 1.18, "red"); ring(1.23, 3.2, 3.31, "red");
        ring(1.14, 3.32, 3.7, "cream"); ring(1.06, 3.7, 4.3, "coral"); ring(0.86, 4.3, 4.8, "coral"); ring(0.6, 4.8, 5.3, "coral"); ring(0.3, 5.3, 5.8, "cream");
        // stateczniki: wygięte blachy z jasnym pasem; trzeci sterczy prosto na widza i kończy się pod okienkiem
        const low = [[1.05, 0.5], [1.5, 0.28], [1.9, -0.2], [2.1, -0.56], [2.45, -1.3]], high = [[1.05, 2.75], [1.5, 1.95], [1.9, 1.15], [2.1, 0.75], [2.45, 0]], hue = ["roof", "roof", "cream", "tiles"];
        for (const way of [-1, 1]) blade(s, low, high, 0.13, hue, (x, y, z) => [x * way, y, z]);
        blade(s, [[1.05, -0.05], [1.5, -0.2], [1.72, -0.42]], [[1.05, 1.15], [1.5, 0.75], [1.72, 0.3]], 0.15, ["roof", "cream"], (x, y, z) => [z, y, x]);
        // okienko: ktoś w środku zapalił światło
        for (const [a, b, z, name] of [[0.52, 0.36, 1.26, "cream"], [0.36, 0.52, 1.26, "cream"]]) s.box(-a, 1.8 - b, 1.1, a, 1.8 + b, z, PAINT, ink(name));
        s.box(-0.36, 1.52, 1.1, 0.36, 2.08, 1.28, GLOW, lamp("warm", 0.8)); s.box(-0.28, 1.44, 1.1, 0.28, 2.16, 1.29, GLOW, lamp("warm", 0.8));
        // dziura z ciemnym, poszarpanym brzegiem i plaster na krzyż
        for (const [a, b, c, d] of [[-0.5, 2.7, 0.44, 3.24], [-0.3, 2.56, 0.6, 3.1], [-0.62, 2.86, 0.3, 3.36]]) s.box(a, b, 1.15, c, d, 1.235, FACE, ink("night"));
        for (const [a, z] of [[0.72, 1.28], [-0.66, 1.33]]) K.part(0, 2.98, z, 0, 0, a, () => {
          s.box(-0.95, -0.23, -0.05, 0.95, 0.23, 0, PAINT, ink("plaster")); s.box(-1.03, -0.17, -0.05, 1.03, 0.17, -0.004, PAINT, ink("plaster", 0.94));
          s.box(-0.27, -0.23, 0, 0.27, 0.23, 0.02, PAINT, ink("pad"));
          for (const u of [-0.78, -0.6, -0.42, 0.42, 0.6, 0.78]) for (const v of [-0.1, 0.1]) s.box(u - 0.025, v - 0.025, 0, u + 0.025, v + 0.025, 0.008, FACE, ink("wood"));
        });
      });
      const x = ROCKET.x - 1.75; flag(K, x, F + perch(ROCKY.rocket, x, -11.6) - 0.1, -11.6);
    }
    // flaga zdobywców: sztywna, bo w kosmosie nie ma wiatru, a na niej kurza stopa
    const FOOT = ["....1....", "1...1...1", ".1..1..1.", "..1.1.1..", "...111...", "....1....", "....1...."];
    function flag(K, x, y, z) {
      K.with(put(x, y, z, 0.16), () => {
        const s = K.s, k = 0.075; s.box(-0.05, -0.3, -0.05, 0.05, 2.1, 0.05, PAINT, ink("steel")); s.box(-0.05, 2.02, -0.04, 1.2, 2.09, 0.04, PAINT, ink("steel"));
        s.box(0.05, 1.22, -0.03, 1.16, 2.02, 0.03, PAINT, ink("cream"));
        FOOT.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "1") s.box(0.27 + i * k, 1.9 - (j + 1) * k, 0.03, 0.27 + (i + 1) * k, 1.9 - j * k, 0.05, FACE, ink("red")); }));
      });
    }
    // Ktoś się tu opala przy Ziemi, w cieniu platformy; na odwróconym wiaderku czeka sok ze słomką
    function lounge(K, x, z) {
      const { round } = VX.shapes, s = K.s;
      // leżak bokiem do widza, trochę obrócony: siedzisko i oparcie z jednego płótna w paski, dwie skrzyżowane listwy
      K.with(put(x, on(x, z), z, 0, 0, 0.62), () => {
        const cloth = [[-0.78, 0.3], [-0.52, 0.2], [-0.26, 0.17], [0, 0.22], [0.2, 0.42], [0.36, 0.68], [0.5, 0.96], [0.62, 1.24]];
        for (let i = 1; i < cloth.length; i++) {
          const [ax, ay] = cloth[i - 1], [bx, by] = cloth[i], l = Math.hypot(bx - ax, by - ay);
          K.part((ax + bx) / 2, (ay + by) / 2, 0, 0, 0, Math.atan2(by - ay, bx - ax), () => s.box(-l / 2 - 0.02, -0.03, -0.32, l / 2 + 0.02, 0.03, 0.32, PAINT, ink(i & 1 ? "roof" : "cream")));
        }
        for (const a of [-0.36, 0.36]) for (const [px, py, l, turn] of [[0.02, 0.5, 1.6, 0.78], [-0.2, 0.2, 1.02, -0.52]]) K.part(px, py, a, 0, 0, turn,
          () => s.box(-l / 2, -0.035, -0.035, l / 2, 0.035, 0.035, PAINT, ink("honey")));
      });
      K.with(put(x + 1.15, on(x + 1.15, z + 0.3), z + 0.3), () => {
        round(s, 0, 0, 0.24, -0.15, 0.06, "spacePaint", ink("gold")); round(s, 0, 0, 0.21, 0.06, 0.2, "spacePaint", ink("roof")); round(s, 0, 0, 0.18, 0.2, 0.36, "spacePaint", ink("roof", 1.1));
        s.box(-0.09, 0.35, -0.09, 0.09, 0.57, 0.09, PAINT, ink("coral")); s.box(-0.1, 0.57, -0.1, 0.1, 0.61, 0.1, PAINT, ink("cream"));
        K.part(0.03, 0.61, 0, 0, 0, -0.3, () => s.box(-0.02, -0.1, -0.02, 0.02, 0.24, 0.02, PAINT, ink("cream")));
      });
    }
    // ---------- KURNIK-1: domek na nogach lądownika ----------
    function coop(K, s) {
      K.with(put(COOP.x, F + COOP.y, COOP.z), () => {
        for (const a of [-1, 1]) for (const c of [-1, 1]) {
          const X = a * 2.75, Z = c * 1.5; K.part(a * 2.2, 1.05, c * 1.25, 0, 0, a * 0.52, () => s.box(-0.12, -1.15, -0.12, 0.12, 1.15, 0.12, PAINT, ink("gold")));
          K.part(a * 1.85, 0.72, c * 1.3, 0, 0, a * 1.15, () => s.box(-0.07, -0.95, -0.07, 0.07, 0.7, 0.07, PAINT, ink("foil")));
          drum(s, "y", X, Z, 0.46, -0.06, 0.14, "spacePaint", ink("steel", 0.9)); drum(s, "y", X, Z, 0.2, 0.14, 0.26, "spacePaint", ink("gold"));
        }
        round(s, 0, 0, 0.62, 0.66, 0.95, "spacePaint", { under: true, ...ink("grey") }); round(s, 0, 0, 0.4, 0.95, 1.5, "spacePaint", { under: true, ...ink("dark") });
        round(s, 0, 0, 2.15, 1.4, 2.1, "spaceFoil", { under: true, deep: 0.8, ...ink("gold", 1.1) }); round(s, 0, 0, 2.4, 2.1, 2.28, "spacePaint", { under: true, deep: 0.8, ...ink("cream") });
        // ściany ze szczytem, narożne belki, dach z dachówek i jasna deska wzdłuż jego brzegu
        const top = 4.35, wall = ink("honey", 0.8), H = 0.3, many = 6, half = (i) => 2.02 - i * 0.335;
        s.box(-1.75, 2.28, -1.4, 1.75, top, 1.4, BOARDS, wall); for (let i = 0; i < many - 1; i++) s.box(-half(i) + 0.3, top + i * H, -1.4, half(i) - 0.3, top + (i + 1) * H, 1.4, BOARDS, wall);
        for (const a of [-1, 1]) {
          s.box(a * 1.68 - 0.13, 2.28, 1.3, a * 1.68 + 0.13, top, 1.5, PAINT, ink("cream"));
          for (let i = 0; i < many; i++) {
            const u = half(i), inner = Math.max(0, u - 0.42), [x0, x1] = a < 0 ? [-u, -inner] : [inner, u], y = top - 0.12 + i * H;
            s.box(x0, y, -1.75, x1, y + H + 0.1, i & 1 ? 1.71 : 1.72, { all: "spacePlank", back: null }, ink(i & 1 ? "tiles" : "roof"));
            s.box(x0 - 0.004, y - 0.03, 1.72, x1 + 0.004, y + H + 0.004, 1.8 - i * 0.004, PAINT, ink("cream"));
          }
        }
        s.box(-0.34, top + many * H - 0.26, -1.75, 0.34, top + many * H - 0.06, 1.79, PAINT, ink("cream"));
        // drzwi z ciepłym światłem i trap
        s.box(-0.52, 2.28, 1.4, 0.52, 3.6, 1.46, PAINT, ink("cream")); s.box(-0.4, 2.28, 1.4, 0.4, 3.48, 1.48, GLOW, lamp("warm", 0.55));
        s.box(-0.4, 2.28, 1.48, -0.16, 3.48, 1.54, BOARDS, ink("bark"));
        K.part(0, 1.04, 2.2, 1.05, 0, 0, () => {
          s.box(-0.48, -0.05, -1.45, 0.48, 0.05, 1.45, BOARDS, ink("wood", 0.8));
          for (let i = 0; i < 6; i++) s.box(-0.48, 0.05, -1.3 + i * 0.5, 0.48, 0.11, -1.2 + i * 0.5, PAINT, ink("cream", 0.9));
        });
        // okna: pod sufitem świeci lampa, a kurczęta dokłada life() na końcu pliku
        const LAMP = { all: null, front: "spaceGlow" };
        const shade = (x, y, w, z) => { s.box(x - w, y - 0.19, 1.4, x + w, y, z + 0.01, LAMP, lamp("amber", 1.5)); s.box(x - w, y - 0.08, 1.4, x + w, y, z + 0.02, LAMP, lamp("warm", 0.85)); };
        for (const x of [-1.12, 1.12]) {
          s.box(x - 0.46, 2.72, 1.4, x + 0.46, 3.64, 1.48, PAINT, ink("cream")); s.box(x - 0.35, 2.83, 1.4, x + 0.35, 3.53, 1.5, GLOW, lamp("amber", 0.8)); shade(x, 3.53, 0.35, 1.5);
          s.box(x - 0.52, 2.62, 1.4, x + 0.52, 2.72, 1.62, PAINT, ink("cream"));
        }
        for (const [a, b] of [[0.48, 0.32], [0.32, 0.48]]) s.box(-a, 4.98 - b, 1.4, a, 4.98 + b, 1.49, PAINT, ink("cream"));
        s.box(-0.3, 4.68, 1.4, 0.3, 5.28, 1.52, GLOW, lamp("amber", 0.8)); shade(0, 5.28, 0.3, 1.52);
        // szyld
        const k = 0.07, w = brush.letters("KURNIK-1").w * k; s.box(-w / 2 - 0.13, 3.62, 1.4, w / 2 + 0.13, 4.24, 1.6, PAINT, ink("dark"));
        words(s, "KURNIK-1", -w / 2, 3.93 + 3.5 * k, 1.6, k, "cream", { glow: 0.5 });
        // krzywa antena, komin
        along(K, -0.4, [[0.95, 5.2], [1.02, 6.3], [1.2, 7.2]], () => 0.09, () => INK.steel);
        for (const [y, l] of [[6.2, 0.5], [6.55, 0.38], [6.9, 0.26]]) K.part(1.02 + (y - 6.2) * 0.2, y, -0.4, 0, 0, 0.14, () => s.box(-l, -0.04, -0.04, l, 0.04, 0.04, PAINT, ink("steel")));
        s.box(1.12, 7.15, -0.5, 1.32, 7.35, -0.3, GLOW, lamp("coral")); s.box(-1.36, 4.9, -0.9, -1, 6.3, -0.54, PAINT, ink("grey")); s.box(-1.44, 6.3, -0.98, -0.92, 6.44, -0.46, PAINT, ink("steel"));
      });
      // maszt kolejki i tory, po których wózek jeździ pod kurnikiem
      mast(K, ROPE.from[0] + 0.15, COOP.y, ROPE.from[1], -1);
      const [x0, x1, z] = RAILS, y = F + COOP.y; for (const dz of [-0.25, 0.25]) s.box(x0, y + 0.08, z + dz - 0.05, x1, y + 0.18, z + dz + 0.05, PAINT, ink("steel"));
      for (let x = x0 + 0.1; x < x1 - 0.2; x += 0.6) s.box(x, y - 0.1, z - 0.5, x + 0.22, y + 0.08, z + 0.5, BOARDS, ink("bark"));
    }
    // maszt kolejki linowej: kozioł z dwóch nóg i koło, po którym biegnie lina
    function mast(K, x, low, high, dir) {
      const s = K.s, h = high - low;
      K.with(put(x, F + low, ROPE.z), () => {
        for (const a of [-1, 1]) K.part(a * 0.55, h / 2, 0, 0, 0, a * 0.62 / h * 1.7, () => s.box(-0.11, -h / 2 - 0.5, -0.11, 0.11, h / 2 + 0.05, 0.11, BOARDS, ink("wood", 0.7)));
        for (const q of [0.3, 0.62]) s.box(-0.95 * (1 - q) - 0.1, h * q, -0.08, 0.95 * (1 - q) + 0.1, h * q + 0.14, 0.14, BOARDS, ink("wood", 0.8));
        s.box(-0.28, h - 0.12, -0.2, 0.28, h + 0.1, 0.2, PAINT, ink("bark")); drum(s, "z", -dir * 0.15, h, 0.3, 0.2, 0.32, "spacePaint", ink("gold"));
        drum(s, "z", -dir * 0.15, h, 0.1, 0.32, 0.38, "spacePaint", ink("dark"));
      });
    }
    function stop(K, s) {
      mast(K, ROPE.to[0] + 0.15, STOP.y, ROPE.to[1], 1);
      along(K, ROPE.z + 0.26, Array.from({ length: 17 }, (_, i) => { const [x, y] = ropeAt(i / 16); return [x, F + y]; }), () => 0.07, () => INK.dark);
      // wiata z ławką i lampą
      K.with(put(STOP.x + 1.1, F + STOP.y, STOP.z), () => {
        for (const x of [-1.1, 1.1]) s.box(x - 0.08, 0, -0.6, x + 0.08, 1.9, -0.44, BOARDS, ink("bark")); s.box(-1.1, 0.5, -0.62, 1.1, 1.7, -0.56, BOARDS, ink("roof", 0.7));
        K.part(0, 1.98, -0.2, 0.16, 0, 0, () => s.box(-1.4, -0.07, -0.62, 1.4, 0.07, 0.75, BOARDS, ink("coral", 0.8))); s.box(-0.9, 0.36, -0.45, 0.9, 0.46, 0.05, BOARDS, ink("wood"));
        for (const x of [-0.8, 0.8]) s.box(x - 0.06, 0, -0.3, x + 0.06, 0.36, -0.1, PAINT, ink("dark"));
        s.box(0.7, 1.55, 0.35, 0.95, 1.86, 0.6, GLOW, lamp("warm")); s.box(0.66, 1.86, 0.3, 0.99, 1.93, 0.65, PAINT, ink("dark"));
      });
    }

    const vine = (l, x, y, z, name, size, k = 1) => cutout(l, x, y - VX.tex.cuts[name].h * PX * size, y, z, name, size, k, HANG);
    const tuft = (l, x, z, size, i = 0, k = 1) => { const y = on(x, z) - 0.03; cutout(l, x, y, y + VX.tex.cuts["spaceMoss" + i].h * PX * size, z, "spaceMoss" + i, size, k, STAND); };

    const draw = (K) => {
      const s = K.s, l = K.l;
      ISLANDS.forEach((land, n) => { belly(K, land, n); dunes(K, land, n); }); for (const k of KNUCKLES) knuckle(K, k);
      cliff(K, -9 - SLIP, 3 - SLIP, west); cliff(K, 44 + SLIP, 56 + SLIP, east);
      // izba w lewej skale: obły garb z płaskim przodem, a w nim okienko
      carve(K, [-2, F + 3, -4.5], [20, 40, 14], 0.25, 0.125, (px, pz) => {
        const q = Math.hypot((px - DEN.x) / 2, (pz + 2.2) / 2.2), high = 1.75 * Math.sqrt(1 - q * q); return q < 1 ? [F + DEN.y - high, F + DEN.y + high] : null;
      }, { skins, skin: () => 1, round: (px, py, pz) => [(px - DEN.x) / 2, (py - F - DEN.y) / 1.75, pz > -1.25 ? 1 : 0.4], tint: (px, py) => stripes(py, 14, 19, 1.05) });
      plant(l, NOOK, DEN.x, F + DEN.y - 1, -0.97, { foot: 32, sway: 0, body: [], glow: 0.35 });
      for (const id in ROCKY) isle(K, ROCKY[id]);
      for (let z = -12.125; z > -17; z -= 0.25) {                  // pod kurnikiem śpią nietoperze: wiszą u pierwszej od widza skały nad pustką
        const x = 23.875, rock = lump(ROCKY.coop, x, z); if (!rock) continue; const y = F + COOP.y + Math.round((rock[0] - COOP.y) * 4) / 4 + 0.05;
        cutout(l, x, y - VX.tex.cuts.spaceBats.h * PX * 1.6, y, z + 0.14, "spaceBats", 1.6, 1, [0, 0, 0, 0]); break;
      }
      for (const [id, x, z, y, size, dir] of AWAY) plant(l, ISLET[id], x, y, z, { size, flip: dir < 0, foot: 48, sway: 0, body: [] });
      rocket(K, s); coop(K, s); stop(K, s);

      // ---------- rośliny i drobiazgi za ścieżką ----------
      cactus(K, 3.7, F, -2.1); lounge(K, 41.5, -2.9); sign(K, 5.7, F, -1.9, "ZIEMIA", { arrow: 1, tilt: 0.2 });
      sign(K, 26.9, F, -1.6, "SER", { k: 0.05, high: 0.8, tilt: -0.06, icon: WEDGE });
      for (const [x, z, kind, size, dir] of FERNS) plant(l, FERN[kind], x, on(x, z) - 0.05, z, { size, flip: dir < 0, foot: 21 });
      for (const [x, z, size, dir] of TREES) plant(l, [...FERN.teal, ...TRUNK], x, on(x, z) - 0.05, z, { size, flip: dir < 0, foot: 25, sway: 0.1 });
      for (const [x, z, size, dir] of BELLS) plant(l, BELL, x, on(x, z) - 0.05, z, { size, flip: dir < 0, foot: 13, sway: 0.08 });
      for (const [x, z, id] of GARDEN) { const y = on(x, z) - 0.03, size = 0.9 + hash(x * 10, 3) * 0.3; cutout(l, x, y, y + VX.tex.cuts["space_" + id].h * PX * size, z, "space_" + id, size, 1, STAND); }
      for (const [x, z, r] of [[2.4, -3.4, 0.5], [2, -2, 0.3], [14.6, -3, 0.46], [17, -2.4, 0.28], [19.2, -2.1, 0.34], [25.6, -2.2, 0.32], [28.8, -2.7, 0.5], [31.2, -2.2, 0.3], [36.4, -2, 0.34],
        [38.06, -4.05, 0.5]]) boulder(K, x, on(x, z), z, r);
      // rozłupana skała za kolcami: na jej ciemnym tle stal widać z daleka
      cluster(s, 39, -0.92, on, [[-0.76, 0, 0.6, 0.3, 0.2, "deep"], [-0.52, -0.06, 0.86, 0.34, 0.1, "deep"], [-0.24, 0.02, 0.68, 0.32, 0.14, "deep"], [0.02, -0.08, 0.94, 0.36, -0.04, "deep"],
        [0.3, 0.02, 0.72, 0.32, -0.12, "deep"], [0.56, -0.06, 0.88, 0.34, -0.08, "deep"], [0.8, 0, 0.58, 0.3, -0.2, "deep"]], 0.8);
      cluster(s, 15.5, -3.7, on, [[0, 0, 1.3, 0.34, 0.1, "pink"], [-0.18, 0.06, 0.95, 0.26, 0.5, "pink"], [0.17, 0.05, 1.05, 0.26, -0.42, "pink"]]);
      // za bramą rosną wielkie kryształy
      const slope = (x, z) => Math.min(F + 1.1, Math.max(x < 48 ? on(x, z) : F, (east(x, z) || [0, 0])[1]));
      cluster(s, 47.6, -4.6, slope, [[-1, 0.3, 3.4, 0.74, 0.3, "mint"], [0.3, 0.2, 4, 0.8, -0.04, "mint"], [-0.4, 0.8, 1.9, 0.44, 0.16, "mint"]]);
      cluster(s, 48.8, -2.2, slope, [[0, 0, 5.9, 0.95, -0.05, "pink"], [0.55, 0.3, 4.4, 0.6, -0.22, "pink"]]);
      cluster(s, 50.6, -2.4, () => F + 2.6, [[0, 0, 2.6, 0.6, 0.3, "mint"], [0.8, 0, 1.8, 0.44, -0.1, "pink"]]);
      // zwisy na lewej skale: z przodu pierwszego od widza słupka, który tu sięga
      for (const [x, y, i] of [[-0.25, 9.6, 1], [-0.75, 5.2, 0], [-1.25, 7.6, 2], [-1.75, 11, 0], [-2.75, 8.8, 1], [-3.25, 6, 0]]) {
        let z = 1.25; while (z > 0.3 && !((west(x, z) || [0, 0])[1] > y)) z -= 0.5; vine(l, x, y, z + 0.25, "spaceVine" + i, 1.3, 0.95);
      }
      // na prawej: z krawędzi stopnia nr no, licząc od widza
      const ledge = (x, no) => {
        let below = F, left = no; for (let z = 1.25; z > -7.6; z -= 0.5) { const top = Math.round((east(x, z) || [0, F])[1] * 4) / 4;
          if (top - below >= 1 && left-- === 0) return [x, top - 0.05, z + 0.28]; below = Math.max(below, top); }
      };
      for (const [x, no, i] of [[48.25, 0, 0], [49.25, 1, 1], [51.75, 2, 0], [52.25, 1, 1], [53.75, 0, 0]]) { const at = ledge(x, no); if (at) vine(l, ...at, "spaceVine" + i, 1.3, 0.95); }

      for (const [x, z, size, i] of [[2, -1.8, 1.2, 0], [4.9, -1.5, 1, 1], [7.4, -2, 1.2, 0], [12.4, -1.8, 1.2, 1], [16.2, -1.7, 1.4, 0], [19.4, -1.6, 1, 1], [24.4, -1.7, 1.2, 0],
        [28.4, -1.7, 1.2, 1], [31.4, -1.7, 1, 0], [36.5, -1.5, 1, 1], [41.8, -1.6, 1, 1], [43.9, -1.9, 1.2, 0]]) tuft(l, x, z, size, i);
      // Na dalszych wyspach też coś rośnie: większe, żeby piksel był ten sam, i ciemniejsze, bo to już tło. Tylko niskie, bo wysoki kwiat wyglądałby tak, jakby stał na platformie przed nim
      for (const [id, dx, z, name] of [["rocket", 1.2, -11.2, "Moss1"], ["coop", -1.7, -13.9, "Moss0"], ["coop", 1.9, -14.1, "_star"], ["coop", 2.5, -14.5, "_twins"], ["coop", 3.3, -14.6, "Moss1"],
        ["stop", -0.3, -15.4, "Moss0"], ["stop", 2.3, -15.9, "Moss1"]]) {
        const x = ROCKY[id].x + dx, y = F + perch(ROCKY[id], x, z) - 0.05; cutout(l, x, y, y + VX.tex.cuts["space" + name].h * PX * 1.5, z, "space" + name, 1.5, 0.8, STAND);
      }
      // zwisy pod wyspami i kryształy, które rosną w dół
      for (const [at, i, size] of [[0.8, 0, 1.1], [2.9, 2, 1], [4.4, 1, 1.2], [6.6, 2, 1], [13, 2, 1], [14.3, 1, 1.1], [16.7, 0, 1.2], [18.8, 1, 1], [25.2, 1, 1.1], [27.4, 2, 1], [30.2, 0, 1.2],
        [31, 2, 1], [37.2, 2, 1.1], [39.4, 0, 1.1], [41.8, 1, 1.2], [44.6, 2, 1], [45.7, 0, 1.2], [48.3, 1, 1.1]]) {
        const [x, y, z] = hook(at); vine(l, x, y, z, "spaceVine" + i, size);
      }
      KEEL.forEach(([at, name, size], i) => {                      // kępy kryształów na spodzie wysp, ostrzem w dół
        for (const [dx, h, w, lean] of BUNCH[i % BUNCH.length]) {
          const x = at + dx * size, [, y, z] = hook(x); gem(s, put(x, y + Math.min(0.25, h * 0.26), z, Math.PI + lean, 0, Math.PI / 4), h * size, w * size, name, 1.1);
        }
      });
    };
    return VX.scenery({ x: [-26, 78], y: [-8, 23], z: [-31, 3] }).build(env, { floor: () => -1e3, quads: [30000, 1000], draw });
  }

  // ==========================================================================
  //  Życie: kurczęta, kolejka, wózek, oczy w jaskiniach, kamienie, światła
  // ==========================================================================
  // Część kukiełki rysowana wprost: at = oś obrotu w pikselach; put(x0, y0, z0, x1, y1, z1, barwa, opcje) też w pikselach, przodem do widza (z).
  // tilt(x, y, kąt, rysuj) = to samo, ale przesunięte i pochylone
  const THINGS = VX.puppet("spaceThings", "space"), SOLID = { all: "spacePaint" }, SHINE = { all: "spaceGlow" };
  const part = (at, parent, fn, looks = null) => {
    const paint = (fn) => (b) => {
      const home = new THREE.Matrix4().makeScale(N, N, N).setPosition(-at[0], -at[1], -at[2]);
      const put = (x0, y0, z0, x1, y1, z1, name, { k = 1, glow = 0, skin = glow ? SHINE : SOLID } = {}) =>
        b.box(x0 * PX, y0 * PX, z0 * PX, x1 * PX, y1 * PX, z1 * PX, skin, { tint: INK[name].map((v) => v * k), glow });
      b.transform(home); fn(put, (x, y, a, inside) => { b.transform(home.clone().multiply(new THREE.Matrix4().makeRotationZ(a).setPosition(x * PX, y * PX, 0))); inside(put); b.transform(home); });
    };
    return { at, parent, draw: fn && paint(fn), looks: looks && Object.fromEntries(Object.entries(looks).map(([id, f]) => [id, paint(f)])) };
  };
  // kurczę: środek stóp w (0, 0, 0)
  const EYES = { open: (put) => { for (const s of [-1, 1]) {
    put(s * 3 - 1, 11.4, 4.4, s * 3 + 1, 14.2, 4.9, "night"); put(s * 3 - 1, 13.4, 4.9, s * 3 - 0.2, 14.2, 5, "white");
  } }, shut: (put) => { for (const s of [-1, 1]) put(s * 3 - 1.2, 12.2, 4.4, s * 3 + 1.2, 12.9, 4.9, "night"); } };
  const CHICK = {
    body: part([0, 0, 0], null, (put) => { put(-5, 0, -4.4, 5, 8.6, 4.4, "chick"); put(-6, 1.4, -4, 6, 7, 4, "chick"); put(-3.4, 1, 4.4, 3.4, 6.4, 5, "down"); }),
    wingL: part([-5.6, 6.4, 0], "body", (put) => put(-7.4, 1.4, -2.6, -5.6, 6.6, 2.6, "tail")), wingR: part([5.6, 6.4, 0], "body", (put) => put(5.6, 1.4, -2.6, 7.4, 6.6, 2.6, "tail")),
    head: part([0, 8, 0], "body", (put) => {
      put(-5, 8, -4.4, 5, 15.4, 4.4, "chick"); put(-4, 15.4, -3.4, 4, 16.6, 3.4, "chick"); put(-1.2, 16.6, -1, 0.6, 19.4, 1, "tail"); put(0.6, 16.6, -1, 2, 18, 1, "tail");
      put(-1.7, 9.8, 4.4, 1.7, 11.6, 7, "beak");
    }),
    eyes: part([0, 12.6, 4.4], "head", null, EYES),
  };
  const legs = part([0, 0, 0], "body", (put) => { for (const s of [-1, 1]) {
    put(s * 2.6 - 0.7, -3.4, 2.6, s * 2.6 + 0.7, 0, 4, "beak"); put(s * 2.6 - 1.6, -4.2, 2.6, s * 2.6 + 1.6, -3.4, 5.6, "beak");
  } });
  // podróżny z walizką czeka na kolejkę
  const TRAVELLER = { ...CHICK, legs, bag: part([12, 0, 2], "body", (put) => {
    put(9, 0, -3, 20, 8.6, 3, "roof"); put(9, 3.4, 3, 20, 4.8, 3.3, "cream"); put(12.4, 8.6, -0.8, 16.6, 10, 0.8, "dark");
    for (const x of [9, 18.4]) for (const y of [0, 7]) put(x - 0.2, y, -3.2, x + 1.8, y + 1.8, 3.4, "gold");
  }) };
  // wędkarz siedzi na brzegu wyspy i łowi; jak to wędkarz, złapał but, tyle że kosmonauty
  const ROD = [-34, 30], LINE = 62;
  const FISHER = {
    ...CHICK, legs, hat: part([0, 15, 0], "head", (put) => { put(-7, 14.6, -6, 7, 15.8, 6, "straw"); put(-4, 15.8, -3.6, 4, 19, 3.6, "straw"); put(-4.2, 15.8, -3.8, 4.2, 16.8, 3.8, "red"); }),
    rod: part([-5, 5, 3], "body", (put, tilt) => tilt(-5, 5, Math.PI / 2 - Math.atan2(25, 29), () => { put(-0.8, -4, 2.4, 0.8, 20, 3.6, "bark"); put(-0.5, 20, 2.6, 0.5, 40, 3.4, "wood"); })),
    line: part([ROD[0], ROD[1], 3], "rod", (put) => put(ROD[0] - 0.35, ROD[1] - LINE, 2.7, ROD[0] + 0.35, ROD[1], 3.3, "cream")),
    boot: part([ROD[0], ROD[1] - LINE, 3], "line", (put) => {
      const [x, y] = [ROD[0], ROD[1] - LINE]; put(x - 0.7, y - 2, 2.3, x + 0.7, y + 0.6, 3.7, "cream"); put(x - 4, y - 4.6, -1, x + 4, y - 1.6, 7, "coral");
      put(x - 3.4, y - 12, -0.4, x + 3.4, y - 4.6, 6.4, "steel", { k: 1.25 });
      put(x - 9.6, y - 17, -0.8, x + 3.6, y - 11, 6.8, "steel", { k: 1.25 }); put(x - 10.2, y - 19.4, -1.2, x + 4.2, y - 17, 7.2, "coral");
    }),
  };
  // gondola wisi na linie; punkt zaczepienia w (0, 0, 0)
  const GONDOLA = {
    cab: part([0, 0, 0], null, (put) => {
      put(-5, -1.4, -1.6, 5, 1.6, 1.6, "steel"); put(-1.3, -15, -1.3, 1.3, -1, 1.3, "steel"); put(-19, -18, -11, 19, -15, 11, "coral"); put(-15, -15, -8, 15, -13.4, 8, "red");
      put(-17, -46, -9, 17, -31, 9, "coral"); put(-17.4, -37, -9.4, 17.4, -33.6, 9.4, "cream"); put(-15, -48, -7, 15, -46, 7, "red"); put(-16, -31, -8.6, 16, -18, -7, "warm", { k: 0.5, glow: 0.7 });
      for (const x of [-17, -1.2, 14.6]) put(x, -31, 6.6, x + 2.4, -18, 9, "cream"); for (const x of [-17, 14.6]) put(x, -31, -9, x + 2.4, -18, -6.6, "cream");
    }),
    ...Object.fromEntries([[-7.6, "a"], [7.4, "b"]].flatMap(([x, id]) => [
      ["head" + id, part([x, -34, 0], "cab", (put) => {
        put(x - 4.6, -34, -4, x + 4.6, -23.4, 4, "chick"); put(x - 3.6, -23.4, -3, x + 3.6, -22.2, 3, "chick"); put(x - 0.8, -22.2, -1, x + 0.8, -19.8, 1, "tail");
        put(x - 1.6, -28.6, 4, x + 1.6, -26.8, 6.4, "beak");
      })],
      ["eyes" + id, part([x, -26, 4], "head" + id, null, { open: (put) => {
        for (const s of [-1, 1]) put(x + s * 2.8 - 0.9, -27.4, 4, x + s * 2.8 + 0.9, -24.8, 4.5, "night");
      }, shut: (put) => { for (const s of [-1, 1]) put(x + s * 2.8 - 1.1, -26.4, 4, x + s * 2.8 + 1.1, -25.7, 4.5, "night"); } })],
    ])),
  };
  const CART = {
    tub: part([0, 4, 0], null, (put) => {
      put(-13, 5, -8, 13, 16, 8, "grey"); put(-15, 14, -9.4, 15, 17, 9.4, "steel"); put(-11, 3, -6, 11, 5, 6, "dark");
      for (const [x, h, name] of [[-9, 5, "pink"], [-3.4, 8, "mint"], [2, 6, "pink"], [7, 7, "mint"]]) {
        put(x - 2.4, 15, -4, x + 2.6, 17 + h * 0.6, 4, name, { glow: 0.35 }); put(x - 1.2, 17 + h * 0.6, -2, x + 1.4, 17 + h, 2, name, { glow: 0.5 });
      }
    }),
    ...Object.fromEntries([-8, 8].map((x, i) => ["wheel" + i, part([x, 4, 0], null, (put) => {
      for (const [a, b] of [[4, 2.6], [2.6, 4]]) put(x - a, 4 - b, 8, x + a, 4 + b, 10, "dark"); put(x - 3, 3.4, 10, x + 3, 4.6, 10.6, "gold");
    })])),
  };
  // para oczu w jaskini; środek między nimi w (0, 0, 0)
  const LURKER = {
    eyes: part([0, 0, 0], null, (put) => { for (const s of [-1, 1]) {
      put(s * 4.6 - 2.4, -2.8, 0, s * 4.6 + 2.4, 2.8, 0.6, "warm", { glow: 0.9 }); put(s * 4.6 - 3, -1.8, 0, s * 4.6 + 3, 1.8, 0.5, "warm", { glow: 0.8 });
    } }),
    pupils: part([0, 0, 0.6], "eyes", (put) => { for (const s of [-1, 1]) put(s * 4.6 - 1, -1.6, 0.6, s * 4.6 + 1, 1.6, 1, "night"); }),
  };
  // robak z sera: wysuwa się z dziury i rozgląda
  const WORM = {
    neck: part([0, 0, 0], null, (put) => { put(-2, 0, 0, 2, 6, 2.4, "petal"); put(-2.2, 2, 0, 2.2, 3.4, 2.6, "pink"); }),
    head: part([0, 6, 0], "neck", (put) => {
      put(-2.8, 5.4, 0, 2.8, 10.6, 3, "petal");
      for (const s of [-1, 1]) {
        put(s * 1.7 - 1.2, 7.4, 3, s * 1.7 + 1.2, 9.8, 3.5, "white"); put(s * 1.7 - 0.5, 7.8, 3.5, s * 1.7 + 0.5, 9.2, 3.8, "night"); put(s * 1.7 - 0.2, 10.6, 1, s * 1.7 + 0.2, 13, 1.5, "petal");
      }
    }),
  };
  // peryskop zakopanego talerza
  const PERISCOPE = {
    tube: part([0, 0, 0], null, (put) => { put(-2.4, -26, -2.4, 2.4, 20, 2.4, "steel"); put(-3.2, 9, -3.2, 3.2, 11, 3.2, "grey"); }),
    head: part([0, 20, 0], "tube", (put) => {
      put(-3.4, 20, -3.4, 3.4, 28, 3.4, "steel"); put(3.4, 21, -3, 7, 27.4, 3, "grey"); put(7, 21.8, -2.3, 7.8, 26.6, 2.3, "mint", { glow: 0.8 }); put(-1, 28, -1, 1, 30, 1, "coral");
    }),
  };
  // kto śpi pod kloszem, temu wychodzą z głowy litery Z
  const SNORE = { z: part([0, 0, 0], null, (put) => {
    for (const [a, b, c, d] of [[-2, 3, 2, 4], [0.4, 2, 1.6, 3], [-1, 1, 0.4, 2], [-2, 0, 2, 1]]) put(a, b, 0, c, d, 0.6, "cream", { glow: 0.5 });
  }) };
  // Samotny kamień, promień r w klockach: osiem ścian dokoła, z przodu i z tyłu dwa coraz węższe stopnie, po bokach wyszczerbiony, a na nim kratery
  const rock = (r, i) => {
    const R = r * N, rnd = (k) => hash(i, k, 23), skin = { all: "spaceBack0" };
    const crater = (put, x, y, q, z) => [[1, 0.6], [0.6, 1]].forEach(([a, b]) => {
      put(x - q * a, y - q * b, -z, x + q * a, y + q * b, z, "white", { skin, k: 0.9 });
      put(x - q * a * 0.62, y - q * b * 0.62, -z - 0.3, x + q * a * 0.62, y + q * b * 0.62, z + 0.3, "white", { skin, k: 0.34 });
    });
    return { rock: part([0, 0, 0], null, (put, tilt) => {
      for (const [wide, deep, k] of [[1, 0.5, 0.5], [0.84, 0.74, 0.6], [0.56, 0.92, 0.7]]) for (let n = 0; n < 4; n++) tilt(0, 0, n * Math.PI / 4, () => {
        const a = R * wide * (0.86 + rnd(n + wide * 7) * 0.22), b = R * wide * 0.42; put(-a, -b, -R * deep + n * 0.12, a * (0.9 + rnd(n + 20) * 0.12), b, R * deep - n * 0.12, "white", { skin, k });
      });
      crater(put, R * (rnd(1) * 0.5 - 0.3), R * (rnd(2) * 0.4 - 0.1), R * 0.27, R * 0.95);
    }) };
  };
  const ROCKS = [      // x, y od ścieżki, z, promień: obok czubków wysp i w przerwach między dalszymi, nigdy na wysokości platform
    [3.6, -7.4, -0.6, 0.42], [17.6, -7.5, -0.7, 0.46], [27.7, -7.8, -0.8, 0.4], [41.9, -7.8, -0.8, 0.46], [26.5, -6.2, -0.5, 0.26], [39.2, -6.4, -0.5, 0.3], [5.4, -5.8, -0.4, 0.24],
    [7.4, 0.2, -14, 0.4], [15.4, -0.4, -15, 0.44], [6.2, 1.8, -13, 0.22], [31.2, 1.6, -16, 0.28], [43.2, 0.3, -17, 0.42], [16.2, 1.4, -14, 0.2],
  ];
  THINGS.pack();

  // Światło na ścianach wysp: przezroczyste płyty tuż przed nimi, które mnożą to, co za nimi (0.5 = bez zmian). Po całej ścianie wędruje blask mgławicy,
  // a przy kryształach pulsuje ich własny; widać go więc tylko na skale, nigdy na pustym niebie
  const SHEEN = {
    vertex: `
attribute vec4 lamp; attribute vec3 tint; varying vec2 vAt; varying vec4 vLamp; varying vec3 vTint;
void main() { vAt = position.xy; vLamp = lamp; vTint = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragment: `
uniform float uTime; uniform sampler2D uNoise; varying vec2 vAt; varying vec4 vLamp; varying vec3 vTint;
float noise( vec2 p ) { return textureLod( uNoise, p / 8.0, 0.0 ).r; }
void main() {
  vec2 p = ( floor( vAt * 32.0 ) + 0.5 ) / 32.0;
  if ( vLamp.z > 0.0 ) {                                           // lamp: środek, promień, faza
    float d = max( 0.0, 1.0 - distance( p, vLamp.xy ) / vLamp.z ), beat = 0.72 + 0.28 * sin( uTime * 0.7 + vLamp.w * 6.28 );
    gl_FragColor = vec4( ( vec3( 1.0 ) + vTint * floor( d * d * beat * 6.0 + noise( p * 3.0 ) ) / 6.0 ) * 0.5, 1.0 ); return;
  }
  float a = noise( p * vec2( 0.3, 0.5 ) + uTime * vec2( 0.045, 0.02 ) ) * 0.7 + noise( p * vec2( 0.9, 1.3 ) - uTime * vec2( 0.05, 0.03 ) ) * 0.3;
  float b = noise( p * vec2( 0.26, 0.42 ) + vec2( 3.7, 5.1 ) - uTime * vec2( 0.05, -0.016 ) );
  float warm = floor( clamp( ( a - 0.5 ) * 7.0, 0.0, 1.0 ) * 3.0 ) / 3.0, cold = floor( clamp( ( b - 0.54 ) * 7.0, 0.0, 1.0 ) * 3.0 ) / 3.0;
  float fade = smoothstep( vLamp.x, vLamp.x + 2.0, vAt.y ) * ( 1.0 - smoothstep( vLamp.y - vLamp.w, vLamp.y, vAt.y ) );
  gl_FragColor = vec4( ( vec3( 1.0 ) + ( warm * vec3( 0.34, 0.06, 0.26 ) + cold * ( 1.0 - warm ) * vec3( -0.04, 0.26, 0.3 ) ) * fade ) * 0.5, 1.0 );
}`,
  };
  const FRONT = 0.9;                                                          // płyty stoją tuż przed garbami ściany (KNUCKLES)
  // lamps = [[x, y, promień, barwa, z]...]: kępy kryształów, które oświetlają skałę dokoła i same siebie, więc płyta jest zawsze przed nimi
  function sheen(env, F, lamps) {
    const at = [], lamp = [], tint = [], index = [];
    const plate = (x0, y0, x1, y1, z, light = [0, 0, 0, 0], color = [0, 0, 0]) => {
      const i = at.length / 3; at.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); index.push(i, i + 1, i + 2, i, i + 2, i + 3); for (let k = 0; k < 4; k++) { lamp.push(...light); tint.push(...color); }
    };
    // Blask na ścianach wysp i na skale na lewym końcu (prawa jest za niska: byłoby go widać na niebie nad nią); w lampie jest wtedy [dół, góra, 0, na ilu klockach gaśnie ku górze]
    for (const [x0, x1] of ISLANDS) plate(x0, -2, x1, F - 0.3, FRONT, [-2, F - 0.5, 0, 0.4]);
    plate(-12, -2, -0.07, F + 8, 1.55, [-2, F + 8, 0, 2.5]);
    lamps.forEach(([x, y, r, name, z = 0], i) => plate(x - r, y - r, x + r, Math.min(F - 0.3, y + r), Math.max(FRONT, z + 0.3) + 0.005 + i * 0.0002, [x, y, r, i * 0.37],
      name === "pink" ? [1, 0.12, 0.55] : [0.06, 1, 0.72]));
    const g = env.own(new THREE.BufferGeometry()), put = (name, list, size) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
    put("position", at, 3); put("lamp", lamp, 4); put("tint", tint, 3); g.setIndex(index);
    const mesh = new THREE.Mesh(g, env.own(new THREE.ShaderMaterial({
      uniforms: { uTime: VX.tex.uniforms.uTime, uNoise: { value: env.own(VX.water.waves()) } }, vertexShader: SHEEN.vertex, fragmentShader: SHEEN.fragment,
      ...VX.TINTING,
    }))); mesh.name = "space sheen"; mesh.frustumCulled = false; env.scene.add(mesh);
  }

  // Pył, który sypie się spod platform, i dym: każda drobina w kółko leci tą samą drogą, a liczy to karta graficzna.
  // list = [{ at: skąd [x, y, z], way: dokąd [x, y, z] w czasie long sekund, phase, size: [od, do], color, cover }]
  const DRIFT = {
    vertex: `
attribute vec3 way, tint; attribute vec4 mote; attribute vec2 corner; attribute float cover; uniform float uTime; varying vec2 vAt; varying float vSize, vPuff; varying vec4 vTint;
void main() {
  float q = fract( uTime / mote.x + mote.y ), puff = step( 0.12, mote.w );                // kłąb dymu rośnie, a na końcu się kurczy; ziarno blednie
  vSize = mix( mix( mote.z, mote.w, q ), mote.w * smoothstep( -0.2, 0.5, q ) * ( 1.0 - smoothstep( 0.55, 1.0, q ) ), puff );
  vAt = corner * vSize; vTint = vec4( tint, cover * mix( smoothstep( 0.0, 0.12, q ) * ( 1.0 - smoothstep( 0.55, 1.0, q ) ), 1.0, puff ) ); vPuff = puff;
  vec4 at = modelViewMatrix * vec4( position + way * q + vec3( 0.06 * sin( q * 9.0 + mote.y * 40.0 ), 0.0, 0.0 ), 1.0 ); at.xy += vAt; gl_Position = projectionMatrix * at;
}`,
    fragment: `
varying vec2 vAt; varying float vSize, vPuff; varying vec4 vTint;
void main() {
  float cell = vPuff > 0.5 ? 0.0625 : 0.03125; vec2 c = ( floor( vAt / cell ) + 0.5 ) * cell, e = c / vSize; float lit = e.y - e.x * 0.6 > 0.1 ? 1.12 : 0.86;
  if ( vPuff > 0.5 ) {                                              // kłąb: trzy kule, każda z własnym światłem z lewej góry
    vec2 o = e - vec2( 0.0, -0.22 ); float r = 0.62, d = length( o ) / r;
    vec2 q = e - vec2( -0.4, 0.2 ); if ( length( q ) / 0.46 < d ) { o = q; r = 0.46; d = length( q ) / r; } q = e - vec2( 0.36, 0.34 );
    if ( length( q ) / 0.42 < d ) { o = q; r = 0.42; d = length( q ) / r; }
    if ( d > 1.0 ) discard; float l = ( o.y * 0.8 - o.x * 0.6 ) / r; lit = l > 0.35 ? 1.3 : l > -0.3 ? 1.0 : 0.76;
  }
  float a = ceil( vTint.a * 5.0 ) / 5.0; gl_FragColor = vec4( vTint.rgb * lit * a, a );
}`,
  };
  function drift(env, list) {
    const g = env.own(new THREE.BufferGeometry()), index = [];
    const put = (name, size, of) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list.flatMap((q) => [0, 1, 2, 3].flatMap((k) => of(q, k)))), size));
    put("position", 3, (q) => q.at); put("way", 3, (q) => q.way); put("tint", 3, (q) => VX.rgb(q.color).map((v) => v / 255)); put("cover", 1, (q) => [q.cover]);
    put("mote", 4, (q) => [q.long, q.phase, ...q.size]); put("corner", 2, (q, k) => [[-1, -1], [1, -1], [1, 1], [-1, 1]][k]);
    list.forEach((q, i) => index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)); g.setIndex(index);
    const mat = env.own(new THREE.ShaderMaterial({ uniforms: { uTime: VX.tex.uniforms.uTime }, vertexShader: DRIFT.vertex, fragmentShader: DRIFT.fragment, transparent: true,
      premultipliedAlpha: true, depthWrite: false }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = "space drift"; mesh.frustumCulled = false; mesh.renderOrder = 3; env.scene.add(mesh);
  }

  function life(env, F) {
    const { world } = env, sin = Math.sin, tiles = (c, x, y, z = 0.5) => [c + x * PX, F - 1 - y * PX, z];     // punkt (x, y) obrazu 2 × 2 w ścianie nad kolumną c
    const inCoop = (x, y, z) => [COOP.x + x, F + COOP.y + y, COOP.z + z];
    const cast = [], add = (parts, [x, y, z], size = 1, yaw = 0) => { cast.push({ parts, x, y, z, size, yaw }); return cast.length - 1; };
    const windows = [[-1.12, 2.74, 1.62], [1.12, 2.74, 1.62], [0, 4.62, 1.6]].map((at, i) => add(CHICK, inCoop(...at), 0.94 - i * 0.05));
    const traveller = add(TRAVELLER, [STOP.x + 0.9, F + STOP.y + 0.46, STOP.z - 0.02], 1.1), fisher = add(FISHER, [SEAT[0], F + SEAT[1] - 0.02, SEAT[2]], 1.15, -0.35);
    const gondola = add(GONDOLA, [0, 0, ROPE.z + 0.26], 1.25), cart = add(CART, [0, F + COOP.y + 0.18, RAILS[2]], 0.95), scope = add(PERISCOPE, [44.55, F, -1.9], 0.95);
    const lurkers = [[tiles(2, 33, 37), 1.2], [tiles(30, 19, 42), 0.75]].map(([at, size]) => add(LURKER, at, size)), worm = add(WORM, tiles(26, 37, 42), 1.15),
      // śpią dwoje: ktoś w zakopanym talerzu i kurczę w izbie w skale
      snores = [0, 1, 2].map((i) => add(SNORE, tiles(44, 34, 26), 0.8 + i * 0.25)).concat([0, 1, 2].map((i) => add(SNORE, [DEN.x - 0.42, F + DEN.y + 0.04, -0.93], 0.7 + i * 0.2)));
    const stones = ROCKS.map(([x, y, z, r], i) => add(rock(r, i), [x, F + y, z]));
    const { dolls } = THINGS.troupe(env, cast.map(({ parts }) => parts), { name: "space things", shadow: false });
    dolls.forEach((doll, i) => { const { x, y, z, size, yaw } = cast[i]; doll.root.position.set(x, y, z); doll.root.scale.multiplyScalar(size); doll.root.rotation.y = yaw; });

    const DIM = 0.2, glows = BELLS.map(([x, z, size, dir]) => bellAt(x, F + stand(x, z), z + 0.1, size, dir)), lights = VX.halos(env, [      // DIM = moc dzwonka, przy którym nikogo nie było
      ...BELLS.map(([, , size], i) => ({ at: glows[i], r: 0.62 * size, color: "#ffc27a", power: DIM, beat: 0.6, speed: 0.12, phase: i * 0.37, cover: 0 })),
      { at: inCoop(1.22, 7.25, -0.4), r: 0.45, color: "#ff6a5a", power: 0.7, beat: 1, speed: 0.35, cover: 0 },
      { at: [STOP.x + 1.93, F + STOP.y + 1.7, STOP.z + 0.6], r: 0.5, color: "#ffb45a", power: 0.4, beat: 0.1, speed: 0.4, cover: 0 },
      { at: tiles(30, 47, 33, 0.62), r: 0.45, color: "#ffb45a", power: 0.4, beat: 0.25, speed: 0.6, cover: 0 },
    ]);
    lights.mesh.name = "space halos";
    VX.motes(env, { count: 44, x: 34, y: [-5, 14], z: [-9, 2.4], size: [0.035, 0.08], colors: ["#fff1cf", "#ffb3d3", "#a8f2d6"], drift: [0.05, 0.035, 0], sway: 0.4, blink: 0.45, speed: 0.16,
      power: 0.8, seed: 4 }).mesh.name = "space motes";
    sheen(env, F, [...KEEL.map(([x, name, size]) => { const [px, y, z] = hook(x); return [px, y - 0.3 * size, 1.9 * size, name, z]; }), [...tiles(14, 32, 34).slice(0, 2), 1.7, "pink"],
      [...tiles(40, 33, 34).slice(0, 2), 1.7, "mint"]]);

    // z każdej platformy sypie się pył; z rakiety i z komina kurnika idzie dym
    const grains = [], rnd = (i, k) => hash(i, k, 77);
    for (let r = 0; r < world.floorRow - 1; r++) for (let c = 0; c < world.cols; c++) if (world.block(c, r) && !world.block(c, r + 1)) for (let k = 0; k < 3; k++) {
      const i = grains.length, y = world.rows - 1 - r; let free = 1; while (free < 3 && !world.block(c, r + free + 1)) free++;      // nie leci przez następną platformę
      grains.push({ at: [c + rnd(i, 1), y - 0.1, 0.1 + rnd(i, 2) * 0.42], way: [0, -free * (0.5 + rnd(i, 3) * 0.4), 0], long: 5 + rnd(i, 4) * 6, phase: rnd(i, 5),
        size: [0.028 + rnd(i, 6) * 0.026, 0.016], color: ["#e6dccf", "#c4b8ca", "#ab9eb7"][i % 3], cover: 0.95 });
    }
    const smoke = (x, y, z, many, wind, high, size, color) => {
      for (let i = 0; i < many; i++) grains.push({ at: [x, y, z], way: [wind * (0.8 + rnd(i, 7) * 0.4), high, 0], long: 7, phase: i / many, size: [size * 0.4, size * (1 + rnd(i, 8) * 0.5)], color,
        cover: 1 });
    };
    // dym z rakiety ucieka w lewo, żeby na pierwszym ekranie nie zasłaniał Ziemi, na którą wskazuje drogowskaz
    smoke(ROCKET.x + 2.3, F + 6.3, ROCKET.z, 5, -2.2, 2.3, 0.42, "#6a5a86"); smoke(COOP.x - 1.18, F + COOP.y + 6.5, COOP.z - 0.7, 4, 0.75, 2.2, 0.34, "#a99dc0");
    // gwiezdny pył leje się z bladej wyspy
    for (const [id, x, z, y, size] of AWAY) if (id === "fall") for (let i = 0; i < 26; i++) grains.push({ at: [x + (rnd(i, 14) * 6 + SPOUT - 48) * PX * size, y + 29 * PX * size, z + 0.1],
      way: [(rnd(i, 15) - 0.3) * 0.6, -3.2 - rnd(i, 16) * 1.6, 0],
      long: 4.5 + rnd(i, 17) * 2.5, phase: rnd(i, 18), size: [0.085, 0.085], color: ["#fff1cf", "#cbbbe0", "#ffd98a"][i % 3], cover: 1 });
    drift(env, grains);
    const GRIT = VX.dye("#e6dccf"), shine = BELLS.map(() => DIM), wake = BELLS.map(() => 0);
    const blink = (doll, id, t, i) => doll.look(id, (t + i * 1.7) % (3.1 + i % 3 * 0.8) < 0.16 ? "shut" : "open");
    return {
      // Gdy bohater skoczy na platformę, spod jej spodu leci garść pyłu. Miejsce podaje samo zdarzenie: env.hero to obraz, a ten przy wolnych klatkach jest o krok spóźniony
      on(type, data) {
        if (type !== "land") return; const top = Math.round(world.y(data.y)); if (top <= F) return;
        for (let i = 0; i < 9; i++) {
          const x = world.x(data.x) + (rnd(i, 9) - 0.5) * 1.5; if (!world.block(Math.floor(x), world.rows - top)) continue;      // stoi na samym brzegu: obok platformy nic nie leci
          env.parts.fx.spawn(VX.bits.FLAKE, x, top - 1.12, 0.1 + rnd(i, 10) * 0.4, 0, 0, 0, 0.05 + rnd(i, 12) * 0.05, 50 + rnd(i, 13) * 25, GRIT, 0.1, 1, i * 2);
        }
      },
      update() {
        const { t, dt } = VX.clock, hero = env.hero;
        // Dzwonek zapala się za tym, kto go minął, i gaśnie po czterech sekundach. Póki ktoś stoi tuż przed nim, nie jaśnieje, żeby nie razić zza jego głowy
        for (let i = 0; i < BELLS.length; i++) {
          const far = Math.abs(hero.x - glows[i][0]); wake[i] = far < 0.9 && hero.y - F < 1.5 ? 1 : Math.max(0, wake[i] - dt / 4);
          const v = DIM + 0.8 * smoothstep(0, 0.6, wake[i]) * smoothstep(0.8, 1.8, far); if (Math.abs(v - shine[i]) > 0.02 || v === DIM && shine[i] !== DIM) lights.power(i, shine[i] = v);
        }
        // kurczęta w oknach patrzą za bohaterem, a to na strychu co jakiś czas się chowa
        for (let i = 0; i < 3; i++) {
          const d = dolls[windows[i]], hop = Math.max(0, sin(t * 7 + i * 2)) * (sin(t * 0.5 + i * 2.1) > 0.55 ? 1 : 0); blink(d, "eyes", t, i);
          d.head.rotation.set(0, clamp((hero.x - cast[windows[i]].x) * 0.07, -0.7, 0.7) + sin(t * 0.4 + i) * 0.15, sin(t * 0.7 + i * 2) * 0.08);
          d.body.position.y = hop * 2.2; d.wingL.rotation.z = -hop * 0.9; d.wingR.rotation.z = hop * 0.9; if (i === 2) d.body.scale.y = clamp(sin(t * 0.33) * 6 + 4, 0.02, 1);
        }
        {
          const d = dolls[traveller], tap = Math.max(0, sin(t * 4)) * (sin(t * 0.37) > 0 ? 1 : 0); blink(d, "eyes", t, 3); d.head.rotation.set(0, -0.5 + sin(t * 0.3) * 0.5, sin(t * 0.6) * 0.06);
          d.legs.rotation.x = -tap * 0.5;
        }
        {
          const d = dolls[fisher], pull = Math.max(0, sin(t * 0.21)) ** 12; blink(d, "eyes", t, 4); d.head.rotation.set(0.12, -0.5, sin(t * 0.5) * 0.05);
          d.rod.rotation.z = sin(t * 0.6) * 0.03 - pull * 0.3;
          d.line.rotation.z = -d.rod.rotation.z + sin(t * 0.9) * 0.07; d.boot.rotation.z = sin(t * 0.9 - 0.7) * 0.2; d.legs.rotation.x = sin(t * 1.3) * 0.12;
        }
        // kolejka: przystanek, jazda, przystanek na drugim końcu, powrót
        {
          const d = dolls[gondola], q = (t * 0.022 + 0.3) % 1, go = q < 0.5 ? smoothstep(0.06, 0.44, q) : 1 - smoothstep(0.56, 0.94, q), k = 0.07 + go * 0.82,
            speed = q < 0.5 ? (q > 0.06 && q < 0.44 ? 1 : 0) : q > 0.56 && q < 0.94 ? -1 : 0;
          d.root.position.x = lerp(ROPE.from[0], ROPE.to[0], k); d.root.position.y = F + lerp(ROPE.from[1], ROPE.to[1], k) - ROPE.sag * 4 * k * (1 - k);
          d.cab.rotation.z = sin(t * 1.1) * 0.05 - speed * 0.04;
          blink(d, "eyesa", t, 5); blink(d, "eyesb", t, 6); d.heada.rotation.y = sin(t * 0.5) * 0.6; d.headb.rotation.y = sin(t * 0.43 + 2) * 0.6;
          d.heada.position.y = -34 + Math.max(0, sin(t * 3)) * (sin(t * 0.3) > 0.4 ? 2 : 0);
        }
        {
          const d = dolls[cart], go = 2.4 * clamp(sin(t * 0.16) * 1.3, -1, 1); d.root.position.x = (RAILS[0] + RAILS[1]) / 2 + go; d.tub.rotation.z = sin(t * 9) * 0.008;
          d.wheel0.rotation.z = -go * N / 4; d.wheel1.rotation.z = -go * N / 4;
        }
        {
          const d = dolls[scope], up = clamp(sin(t * 0.24) * 3 + 1.6, 0, 1); d.tube.position.y = -24 * (1 - up); d.head.rotation.y = -0.6 + clamp(sin(t * 0.31) * 1.8, -1, 1) * 1.1;
        }
        // oczy: zwykle błądzą po jaskini, a gdy bohater jest tuż nad nimi, patrzą na niego
        for (let i = 0; i < lurkers.length; i++) {
          const d = dolls[lurkers[i]], c = cast[lurkers[i]], close = Math.abs(hero.x - c.x) < 2.6, s = (t + i * 2.3) % 4.3;
          d.eyes.scale.y = s < 0.18 || (s > 0.34 && s < 0.46) ? 0.12 : close ? 1.15 : 0.86;
          d.pupils.position.x = close ? clamp((hero.x - c.x) * 0.9, -1.3, 1.3) : 1.3 * clamp(sin(t * 0.5 + i) * 3, -1, 1); d.pupils.position.y = close ? 1 : 0;
          d.root.position.x = c.x + (close ? 0 : sin(t * 0.21 + i * 2) * 0.12);
        }
        { const d = dolls[worm], up = clamp(sin(t * 0.42) * 4 + 1.4, 0, 1); d.neck.scale.set(up > 0.02 ? 1 : 0, Math.max(up, 0.02), 1); d.head.rotation.z = sin(t * 1.3) * 0.18; }
        for (let i = 0; i < snores.length; i++) {
          const d = dolls[snores[i]], q = (t * (i < 3 ? 0.22 : 0.17) + i / 3) % 1, c = cast[snores[i]]; d.root.position.x = c.x + q * 0.34 + sin(q * 9) * 0.03; d.root.position.y = c.y + q * 0.62;
          d.z.scale.setScalar(smoothstep(0, 0.15, q) * (1 - smoothstep(0.8, 1, q)));
        }
        for (let i = 0; i < stones.length; i++) {
          const d = dolls[stones[i]], c = cast[stones[i]]; d.rock.rotation.set(t * 0.05 * (i % 2 ? 1 : -1), t * (0.06 + i % 4 * 0.02), i); d.root.position.y = c.y + sin(t * 0.3 + i) * 0.12;
        }
      },
    };
  }

  VX.theme("space", {
    light: { sun: [-0.52, 0.85, 0.7], sunColor: "#fff0dc", sunPower: 3.6, sky: "#c3a2ea", ground: "#3f9aa4", ambient: 1.75, haze: "#7450a4", hazeFrom: 6, hazeTo: 130 },
    ground, spikes: trap, gate: GATE,
    matter: { top: ["spaceRim0", "spaceTop0"], body: ["spaceRock0"], deep: ["spaceUnder"], hurt: ["#ffffff", "#fff6e2", "#ffd23e", "#ffb21f"] },      // skorupka i żółtko: przy trafieniu kura gubi jajko
  });

  VX.add("space", (env) => {
    VX.sky(env, { ramp: SKY, code: sky, uniforms: { uCloud: { value: env.own(clouds()) } } });
    const { world, own } = env, F = world.floor, mat = own(VX.tex.material()), cut = own(VX.tex.material({ alpha: 0.5, wind: true }));
    const show = (b, material, name) => { const mesh = new THREE.Mesh(own(b.geometry()), material); mesh.name = name; env.scene.add(mesh); return mesh; };
    const { solid, leafy } = islands(env, F); show(solid, mat, "space islands"); show(leafy, cut, "space plants");
    return life(env, F);
  }, "space");
})();
