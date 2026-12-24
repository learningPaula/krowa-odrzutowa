// ==========================================================================
//  Narzędzia do malowania obrazków klocków (VX.tex.brush): szum, ziemia, kamienie, korzenie, pęknięcia, rośliny.
//  Barwy podaje kraina (rampa = lista kolorów od ciemnego do jasnego), więc te same narzędzia służą wszystkim.
//
//  Brzegi wszystkich odmian jednego obrazka są takie same (grain, wave), a zmienia się środek: dowolne dwa
//  kafle pasują do siebie bez szwu, także w pionie (bok darni nad ziemią, ziemia nad warstwą kamieni).
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS;
  const variants = (base, n) => Array.from({ length: n }, (_, i) => base + i);
  const ramps = (list) => { for (const k in list) list[k] = list[k].map((c) => typeof c === "string" ? VX.rgb(c) : c); return list; };    // od razu liczby: pixels() nie czyta ich z tekstu dla każdego piksela
  const spot = (t, a, b) => a + t.rand() * (b - a);

  // ---------- szum pasujący na brzegach ----------
  const EDGE = 977;                                                // ziarno wspólne dla brzegów wszystkich odmian
  const fade = (f) => f * f * (3 - 2 * f);
  // Szum 0..1, cx × cy plam na kafel; na brzegu kafla taki sam w każdej odmianie. Liczy się od razu dla całego
  // kafla i zostaje w pamięci, dopóki maluje się ten sam kafel (te same pola czyta kilka funkcji).
  const fields = new Map(); let fieldsOf = null;
  function grains(t, cx, cy, salt = 0) {
    if (fieldsOf !== t) { fieldsOf = t; fields.clear(); }
    const key = (cx * 64 + cy) * 64 + salt; let f = fields.get(key);
    if (f) return f;
    fields.set(key, f = new Float32Array(N * N));
    const knots = new Float32Array(cx * cy);                         // wartości w węzłach siatki; brzeg z ziarna wspólnego dla odmian
    for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) knots[j * cx + i] = VX.hash(i, j, i && j ? t.seed : EDGE, salt);
    for (let y = 0; y < N; y++) {
      const gy = y / N * cy, j = Math.floor(gy), v = fade(gy - j), r0 = j * cx, r1 = (j + 1) % cy * cx;
      for (let x = 0; x < N; x++) {
        const gx = x / N * cx, i = Math.floor(gx), u = fade(gx - i), k = (i + 1) % cx;
        const a = knots[r0 + i] + (knots[r0 + k] - knots[r0 + i]) * u, c = knots[r1 + i] + (knots[r1 + k] - knots[r1 + i]) * u;
        f[y * N + x] = a + (c - a) * v;
      }
    }
    return f;
  }
  const inTile = (x, y) => (Math.floor(y) % N + N) % N * N + (Math.floor(x) % N + N) % N;       // na dużym obrazie (mural) szum powtarza się co klocek
  const grain = (t, x, y, cx, cy, salt) => grains(t, cx, cy, salt)[inTile(x, y)];
  // falista linia 0..1 wzdłuż kafla: na lewym i prawym brzegu ta sama wysokość w każdej odmianie
  function wave(t, x, cells, salt = 0) {
    const g = x / N * cells, i = Math.floor(g), i0 = (i + cells) % cells, i1 = (i0 + 1) % cells;
    return VX.lerp(VX.hash(i0, 5, i0 ? t.seed : EDGE, salt), VX.hash(i1, 5, i1 ? t.seed : EDGE, salt), fade(g - i));
  }

  // ---------- ziemia i to, co w niej tkwi ----------
  // spokojne, okrągławe bryły w kilku odcieniach, z łagodną wypukłością
  function soil(t, ramp, mid, rough = 1) {
    const base = grains(t, 2, 3, 1), big = grains(t, 6, 7, 2), small = grains(t, 12, 14, 3);
    for (let i = 0; i < t.v.length; i++) { const k = inTile(i % t.W, i / t.W), lump = big[k] * 0.7 + small[k] * 0.3; t.ramp[i] = ramp; t.h[i] = lump; t.v[i] = mid + (base[k] - 0.5) * 0.22 + (lump - 0.5) * 0.36 * rough; }
    return t.relief(0.55 * rough);
  }
  // kamień wciśnięty w ziemię: nierówny obrys, światło z lewej góry, ciemny rąbek i cień po prawej u dołu.
  // body = bryła wystająca ze ściany (niżej); jej cień rzuca słońce, więc namalowany zostaje tylko tuż przy kamieniu
  function rock(t, cx, cy, rx, ry, ramp, tone = 0.5, body = null) {
    if (t.flat) body = null;
    const turn = t.rand() * 6.3, cut = t.rand() * 1.2 - 0.6;
    const x0 = Math.floor(cx - rx - 4), y0 = Math.floor(cy - ry - 4), W = Math.ceil(cx + rx + 3) - x0 + 1, H = Math.ceil(cy + ry + 3) - y0 + 1;
    const far = new Float32Array(W * H);                             // odległość od środka: 1 = brzeg kamienia
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const dx = (x0 + i - cx) / rx, dy = (y0 + j - cy) / ry, r = Math.hypot(dx, dy);
      if (r > 1.25) { far[j * W + i] = r; continue; }
      const a = Math.atan2(dy, dx); far[j * W + i] = r / (1 + 0.12 * Math.sin(a * 3 + turn) + 0.07 * Math.sin(a * 5 - turn));
    }
    for (let j = 2; j < H; j++) for (let i = 2; i < W; i++) {
      const k = j * W + i, r = far[k], x = x0 + i, y = y0 + j;
      if (r >= 1) { if (far[k - W - 1] < 1) t.add(x, y, body ? -0.16 : -0.3); else if (!body && far[k - W * 2 - 2] < 1) t.add(x, y, -0.14); continue; }
      const dx = (x - cx) / rx, dy = (y - cy) / ry, light = -(dx * 0.55 + dy * 0.8);
      let v = tone + light * 0.3 - (dx * 0.7 + dy * 0.4 > cut ? 0.1 : 0);          // druga ścianka kamienia
      if (r > 0.72) v += light > 0.35 ? 0.14 : light < -0.3 ? -0.16 : 0;
      t.put(x, y, ramp, v, 0);
    }
    if (body) swell(t, body, cy, ry, (x, y) => { const i = x - x0, j = y - y0; return i >= 0 && j >= 0 && i < W && j < H && far[j * W + i] < 1; }, t.out ? t.out[t.at(cx, cy)] : 0);
    return t;
  }
  // Bryła z kilku stopni, coraz węższych i bliższych widzowi. Stopień = [pas wierszy od, do w częściach pół wysokości,
  // licząc od środka, wcięcie z boków, o ile wystaje]; szeroki jest tak, jak obrys w najwęższym wierszu pasa.
  const PEBBLE = [[-0.8, 0.8, 0, 2]], STONE = [[-0.75, 0.85, 0, 2], [-0.75, 0.4, 1, 4]], CLOD = [[-0.8, 0.85, 0, 1], [-0.6, 0.45, 1, 2]];
  const BOULDER = [[-0.95, 0.95, 0, 2], [-0.8, 0.85, 0, 3], [-0.55, 0.6, 0, 3], [-0.75, 0.45, 2, 5], [-0.5, 0.1, 4, 6]];
  const bodyOf = (rx) => rx < 2.8 ? PEBBLE : rx < 5.2 ? STONE : BOULDER;
  function swell(t, steps, cy, ry, inside, ground) {
    const W = t.W;
    for (const [k0, k1, inset, out] of steps) {
      let a = 0, b = W - 1, top = t.H, low = -1;
      for (let y = Math.round(cy + ry * k0); y < Math.max(cy + ry * k0 + 0.5, Math.round(cy + ry * k1)); y++) {
        let l = 0, r = W - 1; while (l < W && !inside(l, y)) l++; while (r > l && !inside(r, y)) r--;
        if (l < W) { a = Math.max(a, l); b = Math.min(b, r); top = Math.min(top, y); low = y; }
      }
      if (b - a > inset * 2) t.raise(a + inset, top, b - inset, low, Math.min(ground + out, VX.RELIEF - 1));      // piksel zapasu: cały klocek też bywa wysunięty
    }
  }
  // gruby korzeń: kolejne kawałki [krok w bok, długość, grubość, o ile wystaje], każdy niżej od poprzedniego
  function limb(t, ramp, x, y, parts) {
    for (const [dx, long, w, out] of parts) {
      x += dx;
      for (let j = 0; j < long; j++) { for (let k = 0; k < w; k++) t.put(x + k, y + j, ramp, 0.6 - k / w * 0.55 + (VX.hash(x + k, y + j, 27) - 0.5) * 0.14); t.add(x + w, y + j, t.flat ? -0.3 : -0.16); }
      t.raise(x, y, x + w - 1, y + long - 1, out); y += long;
    }
  }
  // korzonek: schodzi w dół zygzakiem, z cieniem po prawej
  function root(t, ramp, x, y, len, thick = 1) {
    let dir = t.rand() < 0.5 ? -1 : 1;
    for (let i = 0; i < len; i++) {
      const tip = i / len, w = tip < 0.35 ? thick : 1;
      for (let k = 0; k < w; k++) t.put(x + k, y + i, ramp, 0.75 - tip * 0.45 - k * 0.2);
      t.add(x + w, y + i, -0.22); t.add(x + w, y + i + 1, -0.1);
      if (t.rand() < 0.42) { x += dir; if (t.rand() < 0.4) dir = -dir; }
    }
  }
  // falista linia w schodkach różnej szerokości: tak samo łamie się krawędź prawdziwej bryły
  const CUTS = [0, 3, 9, 12, 18, 22, 28, N];
  const stairs = (f) => CUTS.slice(1).flatMap((to, i) => new Array(to - CUTS[i]).fill(Math.round(f((CUTS[i] + to) / 2))));
  // ledwie widoczna, przerywana spoina na brzegu klocka: z daleka widać, że grunt to klocki do kopania
  function seam(t) {
    for (let b = 0; b < t.H; b += N) for (let a = 0; a < t.W; a += N) for (let i = 0; i < N; i++) {
      if (grain(t, 0, i, 5, 9, 41) > 0.3) { t.add(a + N - 1, b + i, -0.13); t.add(a, b + i, 0.07); }
      if (grain(t, i, 0, 9, 5, 42) > 0.3) { t.add(a + i, b + N - 1, -0.13); t.add(a + i, b, 0.07); }
    }
  }
  // podział kafla na cx × cy nieregularnych płyt: { of: numer płyty, edge: ile dalej do następnej (0 = spoina) } dla każdego piksela
  function plates(t, cx, cy, flat) {
    const n = cx * cy, at = Array.from({ length: n }, (_, i) => [(i % cx + (Math.floor(i / cx) % 2) * 0.5 + t.rand() * 0.75) / cx * N % N, (Math.floor(i / cx) + t.rand() * 0.7) / cy * N]), of = new Uint8Array(N * N), edge = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let best = 1e9, next = 1e9, k = 0;
      for (let i = 0; i < n; i++) {
        let dx = Math.abs(x - at[i][0]), dy = Math.abs(y - at[i][1]); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy;
        const d = Math.sqrt(dx * dx + dy * dy * flat);
        if (d < best) { next = best; best = d; k = i; } else if (d < next) next = d;
      }
      of[y * N + x] = k; edge[y * N + x] = next - best;
    }
    return { of, edge };
  }

  // ---------- pęknięcia ----------
  // Pęknięcia nakładane na kopany blok, trzy stopnie. Blok rozpada się zawsze na te same bryły (SPLIT = ich środki,
  // drobne przy miejscu uderzenia, duże na brzegach), a szczeliny między nimi rosną i sięgają coraz dalej.
  // Podział zawija się na brzegach kafla, więc szczelina przechodzi z przodu na wierzch i na boki. Wierzch
  // widać w skrócie (deep): szczeliny biegnące w poprzek są tam grubsze.
  const SPLIT = [[13, 5], [19.5, 8.5], [16.5, 14.5], [9, 12], [2.5, 7], [27.5, 3], [26.5, 14.5], [21, 22.5], [9.5, 21.5], [30.5, 24], [15, 29], [4, 29.5]];
  const near = (a, b) => { const d = a - b; return d > N / 2 ? d - N : d < -N / 2 ? d + N : d; };
  let rifts = null;                                                // dla każdego piksela: odległość od szczeliny, jej kierunek i zasięg
  function findRifts() {
    rifts = { far: new Float32Array(N * N), across: new Float32Array(N * N), reach: new Float32Array(N * N) };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const px = x + 0.5 + (VX.noise(x * 0.4, y * 0.4, 78) - 0.5) * 2.6, py = y + 0.5 + (VX.noise(x * 0.4, y * 0.4, 79) - 0.5) * 2.6;
      let a = 0, b = 0, da = 1e9, db = 1e9;                            // dwie najbliższe bryły; między nimi biegnie szczelina
      SPLIT.forEach(([sx, sy], i) => { const d = near(px, sx) ** 2 + near(py, sy) ** 2; if (d < da) { b = a; db = da; a = i; da = d; } else if (d < db) { b = i; db = d; } });
      const nx = near(SPLIT[a][0], SPLIT[b][0]), ny = near(SPLIT[a][1], SPLIT[b][1]), l = Math.hypot(nx, ny), k = y * N + x;
      rifts.far[k] = (db - da) / 2 / l; rifts.across[k] = Math.abs(ny / l); rifts.reach[k] = 0.55 + VX.hash(Math.min(a, b), Math.max(a, b), 80);      // jedne sięgają daleko, inne krótko
    }
  }
  // ink = wnętrze szczeliny od ciemnego do jasnego, lit = brzeg w słońcu
  function crack(t, stage, deep, ink, lit) {
    if (!rifts) findRifts();
    t.clear();
    const gap = new Uint8Array(N * N), cx = 15.5, cy = deep ? 15 : 11;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const k = y * N + x, wide = [2, 2.7, 3.2][stage] - Math.hypot(near(x, cx), y - cy) * [0.11, 0.09, 0.04][stage] * rifts.reach[k];
      if (wide >= 1 && rifts.far[k] < wide / 2 * (deep ? 1 + rifts.across[k] * 0.5 : 1)) gap[k] = 1;
    }
    for (let k = 0; k < gap.length; k++) if (gap[k] === 1) {              // oderwane okruchy szczelin wyglądałyby jak brud
      const part = [k]; gap[k] = 2;
      for (const q of part) for (let i = 0; i < 9; i++) {
        const y = Math.floor(q / N) + Math.floor(i / 3) - 1, o = t.at(q % N + i % 3 - 1, y);
        if (gap[o] === 1 && (deep || (y >= 0 && y < N))) { gap[o] = 2; part.push(o); }            // pod ścianą nie ma dalszego ciągu
      }
      if (part.length < 12) for (const q of part) gap[q] = 0;
    }
    const open = (x, y) => gap[t.at(x, y)];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (open(x, y)) t.put(x, y, ink, !open(x - 1, y) || !open(x, y - 1) ? 0.1 : !open(x + 1, y + 1) ? 0.9 : 0.45);            // lewy górny brzeg rzuca cień do środka
      else if ((open(x - 1, y) || open(x, y - 1)) && VX.hash(x >> 1, y >> 1, 81) < 0.6) t.put(x, y, lit, open(x - 1, y) ? 0.8 : 0.2);     // prawy dolny łapie słońce
    }
  }
  // sześć obrazków pęknięć jednej krainy: nazwa0..2 na ściany, nazwaTop0..2 na wierzch (pole cracks w opisie gruntu, terrain.js)
  function cracks(name, ink, lit, lands) {
    [0, 1, 2].forEach((stage) => {
      VX.tex.paint(name + stage, (t) => crack(t, stage, false, ink, lit), { dither: 0, lands });
      VX.tex.paint(name + "Top" + stage, (t) => crack(t, stage, true, ink, lit), { dither: 0, lands });
    });
  }

  // ---------- rośliny i inne małe obrazki ----------
  // Kilka małych obrazków w jednej teksturze. VX.tex.cuts.nazwa = { tile, x, w, h }: wycinek w pikselach,
  // stoi na dolnej krawędzi kafla. W świecie ma w/32 × h/32 jednostki, czyli taką samą wielkość pikseli jak klocki.
  // plants: [nazwa, szerokość, wysokość, malarz(t, x, w, h)]; x = lewy brzeg wycinka
  const cuts = VX.tex.cuts = {};
  function sheet(tile, plants, opts = {}) {
    let x = 0;
    const list = plants.map(([name, w, h, draw]) => {
      if (cuts[name]) throw new Error("VX: wycinek " + name + " już jest");
      if (x + w > N || h > N) throw new Error("VX: wycinek " + name + " nie mieści się w obrazku " + tile);
      const left = x; x += w + 1; cuts[name] = { tile, x: left, w, h }; return (t) => draw(t, left, w, h);
    });
    VX.tex.paint(tile, (t) => { t.clear(); for (const draw of list) draw(t); }, { dither: 0, ...opts });
  }
  // obrazek z wierszy tekstu: znak → kolor, kropka = przezroczyste
  function stamp(t, x, y, rows, inks) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => { if (inks[ch]) t.put(x + i, y + j, [inks[ch]], 0); }));
  }
  const EARS = [["#a07f45", "#c9aa66", "#ecd798"], ["#a07f45", "#c9aa66"]];
  // kępa trawy: osobne źdźbła w kilku odcieniach rozchylają się z jednego miejsca; najpierw tylne (wysokie
  // i ciemne), na końcu przednie. ears = tyle cienkich łodyg z kłosem
  const tuft = (ramp, n, ears = 0) => (t, x, w, h) => {
    const mid = x + (w - 1) / 2;
    for (let i = 0; i < n + ears; i++) {
      const ear = i < ears, k = (i - ears) / n, side = ear ? (i + 0.5) / ears * 1.7 - 0.85 : ((i * 0.618 + 0.1) % 1) * 2 - 1;
      const long = Math.round((ear ? h : h * (1 - 0.35 * k) * (1 - 0.3 * Math.abs(side)) * (ears ? 0.72 : 1)) * spot(t, 0.86, 1)) - (ear ? 2 : 0);
      const tone = (ear ? 0.5 : 0.36 + 0.28 * k) + (side < 0 ? 0.1 : -0.04), foot = mid + side * w * 0.16, bend = side * (w * 0.5 - 1) - side * w * 0.16;
      for (let j = 0; j < long; j++) {
        const q = j / long, u = Math.round(foot + bend * q * q), v = tone + (q > 0.72 ? 0.16 : q < 0.25 ? -0.14 : 0);
        t.put(u, N - 1 - j, ramp, v);
        if (!ear && q < 0.5) t.put(u + 1, N - 1 - j, ramp, v - 0.12);
      }
      if (ear) for (let j = -2; j < 4; j++) { const u = Math.round(foot + bend); t.put(u, N - long + j, EARS[0], 0.85 - j * 0.16); if (j > -2 && j < 3) t.put(u + 1, N - long + j, EARS[1], 0.6 - j * 0.2); }
    }
  };
  // rząd krótkich źdźbeł na całą szerokość kafla: brzeg gęstej łąki, stoi pionowo
  function hem(t, ramp, high) {
    t.clear();
    for (let i = 0; i < 38; i++) {
      const x = Math.floor(i * 32 / 38 + t.rand() * 2), back = i % 2 === 0, l = Math.round(high * spot(t, 0.35, 1) * (0.7 + wave(t, x, 5, 31) * 0.5)), lean = t.rand() < 0.4 ? (t.rand() < 0.5 ? 1 : -1) : 0;
      for (let k = 0; k < l; k++) t.put(x + (k > l * 0.6 ? lean : 0), N - 1 - k, ramp, (back ? 0.36 : 0.5) + k / high * 0.36);
    }
    for (let x = 0; x < N; x++) if (t.rand() < 0.75) t.put(x, N - 1, ramp, 0.44);
  }
  // kwiat: łodyga z listkami i narysowana główka
  const bloom = (ramp, head, inks, leaves = 2) => (t, x, w, h) => {
    const mid = x + Math.floor(w / 2), from = N - h + head.length - 1;
    for (let y = from; y < N; y++) t.put(mid + (y > from + 4 && y < N - 4 ? 1 : 0), y, ramp, 0.62 - (y - from) / h * 0.3);
    for (let i = 0; i < leaves; i++) { const d = i % 2 ? -1 : 1, y = N - 3 - i * 3; for (let k = 1; k < 4; k++) t.put(mid + d * k + (d > 0 ? 1 : 0), y - k, ramp, 0.75 - k * 0.08); }
    stamp(t, x + Math.floor((w - head[0].length) / 2), N - h, head, inks);
  };
  // korzenie zwisające spod platform: zaczynają się u góry wycinka
  const strands = (ramp, n) => (t, x, w, h) => {
    for (let i = 0; i < n; i++) {
      let u = x + 1 + Math.round((w - 4) * (n > 1 ? i / (n - 1) : 0.5)); const long = Math.round(h * spot(t, 0.6, 1));
      for (let k = 0; k < long; k++) { t.put(u, N - h + k, ramp, 0.85 - k / long * 0.3); if (k < long - 2) t.put(u + 1, N - h + k, ramp, 0.4); if (k % 3 === 2 && t.rand() < 0.6) u += t.rand() < 0.5 && u > x ? -1 : u < x + w - 2 ? 1 : 0; }
    }
  };
  // listowie: pęki oświetlone z lewej góry, ze szparami między nimi, a na nich drobne liście; dots = jagody albo kwiatki { art, inks }
  function leaves(t, ramp, dots = null, count = 0) {
    const best = new Float32Array(N * N), light = new Float32Array(N * N);        // najbliższy pęk i światło na nim
    for (let i = 0; i < 25; i++) {
      const a = (i % 5) * 6.4 + t.rand() * 5, b = Math.floor(i / 5) * 6.4 + t.rand() * 5, r = 3.6 + t.rand() * 2.2;
      for (let y = Math.ceil(b - r); y <= b + r; y++) for (let x = Math.ceil(a - r); x <= a + r; x++) {
        const dx = (x - a) / r, dy = (y - b) / r, k = 1 - dx * dx - dy * dy, at = t.at(x, y);
        if (k > best[at]) { best[at] = k; light[at] = -dx * 0.5 - dy * 0.75; }
      }
    }
    t.fill(ramp, (x, y) => {
      const at = y * N + x, leaf = VX.hash(x >> 1, (y + (x >> 1) % 2) >> 1, t.seed, 9) - 0.5;            // liść = kwadracik 2 × 2 w układzie cegiełek
      return best[at] < 0.12 ? 0.08 + leaf * 0.2 : 0.46 + light[at] * 0.4 + leaf * 0.36;
    });
    for (let i = 0; i < count; i++) stamp(t, Math.floor(spot(t, 1, 29)), Math.floor(spot(t, 1, 29)), dots.art, dots.inks);
  }
  // to samo listowie jako obrazek o postrzępionym brzegu: zasłania proste krawędzie klocków korony
  function leafRag(t, ramp, dots, count) {
    leaves(t, ramp, dots, count);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const e = Math.min(x, y, 31 - x, 31 - y) - 1.5;
      if (e < (grain(t, x, y, 9, 9, 4) - 0.25) * 9 || (e < 7 && grain(t, x, y, 16, 16, 5) > 0.72)) t.erase(x, y);
    }
  }
  // stare drewno: słoje w pionie albo w poziomie (across), z długimi pęknięciami
  function timber(t, ramp, across) {
    const f = (x, y) => across ? grain(t, y, x, 13, 2, 1) : grain(t, x, y, 13, 2, 1);
    t.fill(ramp, (x, y) => 0.58 + (f(x, y) - 0.5) * 0.7 + (grain(t, x, y, 5, 5, 2) - 0.5) * 0.2);
    for (let i = 0; i < 6; i++) { const a = Math.floor(t.rand() * N), b = Math.floor(t.rand() * N), l = 5 + Math.floor(t.rand() * 9); for (let k = 0; k < l; k++) { t.add(across ? b + k : a, across ? a : b + k, -0.32); t.add(across ? b + k : a + 1, across ? a + 1 : b + k, 0.12); } }
  }

  // ---------- napisy ----------
  // Własny krój 5 × 7: siedem wierszy litery od góry, każdy jako cyfra w układzie 32 (bit 16 = lewa kolumna). Szerokość wynika z rysunku.
  const FONT = {
    A: "EHHVHHH", B: "UHHUHHU", C: "EHGGGHE", D: "UHHHHHU", E: "VGGUGGV", F: "VGGUGGG", G: "EHGNHHE", H: "HHHVHHH", I: "S88888S", J: "72222IC", K: "HIKOKIH", L: "GGGGGGV", "Ł": "88ACO8F",
    M: "HRLLHHH", N: "HPLJHHH", O: "EHHHHHE", P: "UHHUGGG", Q: "EHHHLID", R: "UHHUKIH", S: "FGGE11U", T: "V444444", U: "HHHHHHE", V: "HHHHHA4", W: "HHHLLRH", X: "HHA4AHH", Y: "HHA4444", Z: "V1248GV",
    0: "EHJLPHE", 1: "8O8888S", 2: "EH168GV", 3: "U11E11U", 4: "26AIV22", 5: "VGU11HE", 6: "EGGUHHE", 7: "V124888", 8: "EHHEHHE", 9: "EHHF11E",
    "-": "000S000", "!": "GGGGG0G", ".": "000000G", ":": "00G0G00", "?": "EH16404", "'": "GG00000", "+": "044V440", "&": "8K8LIID", " ": "0000000",
  };
  // znaki przy literach: [wiersz, bity]; nad literą wiersze -2 i -1, pod nią 7 i 8
  const MARKS = { "Ą": ["A", [7, 2], [8, 3]], "Ę": ["E", [7, 2], [8, 3]], "Ć": ["C", [-2, 2], [-1, 4]], "Ń": ["N", [-2, 2], [-1, 4]], "Ó": ["O", [-2, 2], [-1, 4]], "Ś": ["S", [-2, 2], [-1, 4]], "Ź": ["Z", [-2, 2], [-1, 4]], "Ż": ["Z", [-2, 4]] };
  // Napis jako poziome kreski [x0, y0, x1, y1] (x w prawo, y w DÓŁ od góry liter): do namalowania (text) albo do zbudowania z klocków,
  // np. neonu: for (const [a, b, c, d] of bars) box(x + a * k, y - d * k, z0, x + c * k, y - b * k, z1, ...). w = szerokość, wysokość liter = 7; Ć Ż zaczynają się od -2, Ą Ę kończą na 9.
  function letters(words) {
    const bars = []; let x = 0;
    for (const ch of words.toUpperCase()) {
      const [base, ...marks] = MARKS[ch] || [ch], art = FONT[base]; if (!art) throw new Error(`VX: krój nie ma znaku „${ch}”`);
      const rows = [...art].map((c, y) => [y, parseInt(c, 32)]).concat(marks), all = rows.reduce((a, [, bits]) => a | bits, 0);
      for (const [y, bits] of rows) for (let c = 0, from = -1; c <= 5; c++) {
        const on = c < 5 && bits >> (4 - c) & 1;
        if (on && from < 0) from = c; else if (!on && from >= 0) { bars.push([x + from, y, x + c, y + 1]); from = -1; }
      }
      let wide = 5; if (!all) wide = 3; else while (!(all >> (5 - wide) & 1)) wide--;
      x += wide + 1;
    }
    return { w: x - 1, bars };
  }
  // napis na obrazku: x, y = lewy górny róg liter; ink = "#kolor" albo rampa; k = ile pikseli obrazka ma piksel litery. Zwraca szerokość
  function text(t, words, x, y, ink, { k = 1, v = 0.9 } = {}) {
    const { w, bars } = letters(words), ramp = Array.isArray(ink) ? ink : [ink];
    for (const [a, b, c, d] of bars) for (let j = b * k; j < d * k; j++) for (let i = a * k; i < c * k; i++) t.put(x + i, y + j, ramp, v);
    return w * k;
  }

  VX.tex.brush = {
    variants, ramps, spot, grains, grain, wave, stairs, soil, rock, swell, PEBBLE, STONE, CLOD, BOULDER, bodyOf, limb, root, seam, plates,
    cracks, sheet, stamp, tuft, hem, bloom, strands, leaves, leafRag, timber, letters, text,
  };
})();
