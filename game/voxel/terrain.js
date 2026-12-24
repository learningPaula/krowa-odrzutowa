// ==========================================================================
//  Teren: klocki mapy, wypukła przednia ściana (kamienie, korzenie, grudy), pęknięcia i ruch bloków.
//  Grunt to grzbiet głęboki na trzy klocki: przednia warstwa (z = 0) to mapa gry, dwie tylne
//  stoją zawsze, więc wykopany blok gruntu zostawia wnękę. Platformy mają jedną warstwę i znikają całe.
//
//  Wszystko to dwie siatki: pełne ściany i obrazki z przezroczystością (rośliny, pęknięcia). Po kopnięciu
//  przepisujemy w nich tylko trzy kolumny mapy (Pool). Wstrząs i odrastanie bloku robi karta graficzna:
//  każdy wierzchołek zna numer swojego bloku (block.w), a ruch bloku to kilka liczb (uMove, uMoveBy).
//
//  Jak grunt wygląda, opisuje kraina: pole ground(g) w VX.theme (np. łąka krainy 1 w meadow.js). Dostaje przybornik g
//  (koniec pliku) i zwraca obiekt z polami; b = Builder pełnych ścian, p = Builder obrazków z przezroczystością,
//  (c, y) = kolumna i wysokość klocka, r = wiersz mapy. Obowiązkowe jest tylko picture:
//    picture(x, y, z, face)    nazwa obrazka ściany klocka; null = bez tej ściany. Zależy tylko od miejsca i mapy z początku,
//                              nigdy od ukrytego przedmiotu. Najprościej: picture: g.family({ ... })
//    lawn(c, r)                czy przednia krawędź wierzchu ma brzeg (darń, blachę, mech): wtedy rysują go edge i top
//    edge(b, p, c, y, z, side, openLeft, openRight, base, holes)   brzeg na ścianie side ("front", "left", "right"); open = obejmuje
//                              też róg, base = o ile pikseli wystaje tam sama ściana, holes = 1 dziura po lewej, 2 po prawej
//    top(b, p, c, y)           to, co stoi na przedniej krawędzi: niskie, bo chodzi tam bohater
//    under(b, p, c, y)         spód platformy
//    hole(b, p, c, y)          dno świeżo wykopanej dziury
//    still(b, p)               to, czego kopanie nigdy nie zmienia: ozdoby na tylnych warstwach, końce krainy
//    mass(c, z)                czy na gruncie poza mapą coś stoi (skarpa, ściana): wierzch jest tam ciemny i bez brzegu
//    smooth(c, y)              prostokąt [x od, x do, wiersz od, wiersz do] w pikselach ściany, gdzie nic nie wystaje, albo null
//    lift                      false = klocki nie są pojedynczo wysunięte (blachy, płyty)
//    cracks                    nazwa obrazków pęknięć (VX.tex.brush.cracks); potrzebne tylko w krainach z kopaniem
// ==========================================================================
"use strict";
(() => {
  const { clamp, hash } = VX, N = VX.TEXELS, PX = 1 / N;
  const BACK = 2;                   // warstwy za płaszczyzną gry
  const SIDE = 5;                   // tyle kolumn gruntu istnieje poza mapą (kamera widzi najwyżej trzy)
  const SHAKE = 0.15, GROW = 0.28;  // sekundy: wstrząs po kopnięciu, odrastanie bloku
  const MOVES = 12;                 // tyle bloków może się ruszać naraz

  // ---------- pula czworokątów ----------
  // Jedna geometria o stałej wielkości. Każda grupa (kolumna mapy) ma w niej swoje miejsca; put() podmienia
  // grupę i wysyła na kartę graficzną tylko zmienione miejsca. Wolne miejsce to czworokąt zwinięty do punktu.
  const PARTS = [["position", 3, "pos"], ["normal", 3, "nor"], ["uv", 2, "uv"], ["color", 3, "col"], ["block", 4, "blk"]];
  class Pool {
    // sent = geometria jest już na karcie graficznej; do tej pory wyśle się i tak w całości
    constructor(mesh) { this.mesh = mesh; this.groups = new Map(); this.free = []; this.size = 0; this.top = 0; this.sent = false; }
    // miejsce na co najmniej `quads` czworokątów; to, co już jest, zostaje
    reserve(quads) {
      if (quads <= this.size) return;
      const old = this.mesh.geometry, g = new THREE.BufferGeometry(), index = new (quads * 4 > 65536 ? Uint32Array : Uint16Array)(quads * 6);
      for (const [name, n] of PARTS) {
        const a = new Float32Array(quads * 4 * n);
        if (this.size) a.set(old.attributes[name].array);
        g.setAttribute(name, new THREE.BufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
      }
      for (let q = 0, i = 0; q < quads; q++) for (const k of [0, 1, 2, 0, 2, 3]) index[i++] = q * 4 + k;
      g.setIndex(new THREE.BufferAttribute(index, 1));
      for (let s = quads - 1; s >= this.size; s--) this.free.push(s);
      this.size = quads; this.sent = false; this.mesh.geometry = g; old.dispose();
      g.setDrawRange(0, this.top * 6);
    }
    put(key, b) {
      const need = b.n / 4, own = this.groups.get(key) || [], had = own.length;
      if (need - had > this.free.length) this.reserve(this.size + need - had + 200);
      while (own.length < need) own.push(this.free.pop());
      const attributes = this.mesh.geometry.attributes;
      for (const [name, n, from] of PARTS) {
        const a = attributes[name], to = a.array, src = b[from];
        let first = -1, last = -1;                          // ciąg zmienionych miejsc: jeden zapis zamiast wielu
        for (let q = 0; q < own.length; q++) {
          const s = own[q];
          if (q < need) {
            // Builder odwraca przekątną kolejnością indeksów, tu indeksy są stałe: obracamy wierzchołki
            const turn = b.idx[q * 6] - q * 4;
            for (let i = 0, d = s * 4 * n; i < 4; i++) for (let k = 0, e = (q * 4 + (i + turn & 3)) * n; k < n; k++) to[d++] = src[e++];
          } else if (n === 3) to.fill(0, s * 12, s * 12 + 12);
          if (s !== last) { if (first >= 0 && this.sent) a.addUpdateRange(first * 4 * n, (last - first) * 4 * n); first = s; }
          last = s + 1;
        }
        if (first >= 0 && this.sent) a.addUpdateRange(first * 4 * n, (last - first) * 4 * n);
        a.needsUpdate = true;
      }
      for (let q = had; q < need; q++) if (own[q] >= this.top) this.top = own[q] + 1;
      while (own.length > need) this.free.push(own.pop());
      this.groups.set(key, own);
      this.mesh.geometry.setDrawRange(0, this.top * 6);
    }
  }

  // ---------- ruch pojedynczych bloków i wiatr w shaderze ----------
  // block.w = 2 × numer bloku + kołysanie 0..1; numer 0 to rzeczy, które się nie ruszają
  const MOVE_HEAD = `
uniform vec4 uMove[ ${MOVES} ];
uniform vec4 uMoveBy[ ${MOVES} ];
`;
  const MOVE = `
  float vxId = floor( block.w * 0.5 + 0.001 ), vxWave = block.w - vxId * 2.0;
  if ( vxWave > 0.0 ) {
    float gust = sin( uTime * 0.9 - position.x * 0.45 + position.z * 0.3 ) * 0.5 + 0.5;
    transformed.x += vxWave * ( gust * gust * 0.09 + sin( uTime * 2.7 + position.x * 2.1 + position.z * 3.3 ) * 0.022 );
    transformed.z += vxWave * sin( uTime * 2.2 + position.x * 2.9 ) * 0.015;
  }
  if ( vxId > 0.0 ) for ( int i = 0; i < ${MOVES}; i ++ ) if ( abs( uMove[ i ].x - vxId ) < 0.5 ) {
    vec3 vxMid = uMove[ i ].yzw;
    transformed = vxMid + ( transformed - vxMid ) * uMoveBy[ i ].w + uMoveBy[ i ].xyz;
  }
`;
  const addMoves = (uniforms) => (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = MOVE_HEAD + VX.swap(s.vertexShader, "#include <begin_vertex>", "#include <begin_vertex>" + MOVE);
  };
  // cień roślin: ta sama maska przezroczystości i ten sam ruch co w obrazie
  function shadowMaterial(uniforms) {
    const m = new THREE.MeshDepthMaterial();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, { uBlocks: VX.tex.uniforms.uBlocks, uTime: VX.tex.uniforms.uTime });
      s.vertexShader = "attribute vec4 block;\nvarying vec4 vTile;\nuniform float uTime;\n" + MOVE_HEAD
        + VX.swap(s.vertexShader, "#include <begin_vertex>", "#include <begin_vertex>\n  vTile = vec4( uv, block.xy );" + MOVE);
      s.fragmentShader = "varying vec4 vTile;\nuniform highp sampler2DArray uBlocks;\n"       // światło > 1 = pęknięcie
        + VX.swap(s.fragmentShader, "#include <map_fragment>", "if ( vTile.w > 1.5 || texture( uBlocks, vec3( vTile.xy, floor( vTile.z + 0.5 ) ) ).a < 0.5 ) discard;");
    };
    m.customProgramCacheKey = () => "vx|terrain shadow";
    return m;
  }

  // ---------- rodzaje klocków: obrazek ściany wybiera teren (vol.picture) ----------
  // "loose" to klocek uszkodzony albo w ruchu: ściany sąsiadów za nim są narysowane, więc w szparach widać ziemię
  const picture = (x, y, z, vol, face) => vol.picture ? vol.picture(x, y, z, face) : null;
  VX.kinds.land = { all: picture, turn: false };
  VX.kinds.landLoose = { all: picture, turn: false, open: true };
  VX.kinds.landMass = { all: () => null };                          // wnętrze skarpy: zasłania i przyciemnia, samo się nie rysuje

  const PLAIN = { lawn: () => false, edge() {}, top() {}, under() {}, hole() {}, still() {}, mass: () => false, smooth: () => null, lift: true, cracks: "crack" };

  VX.add("terrain", (env) => {
    const moves = { uMove: { value: Array.from({ length: MOVES }, () => new THREE.Vector4()) }, uMoveBy: { value: Array.from({ length: MOVES }, () => new THREE.Vector4(0, 0, 0, 1)) } };
    const solid = new THREE.Mesh(new THREE.BufferGeometry(), env.own(VX.tex.material({ extra: addMoves(moves), key: "terrain" })));
    const leafy = new THREE.Mesh(new THREE.BufferGeometry(), env.own(VX.tex.material({ alpha: 0.5, extra: addMoves(moves), key: "terrain" })));
    solid.name = "terrain"; leafy.name = "terrain plants";
    solid.castShadow = solid.receiveShadow = leafy.castShadow = leafy.receiveShadow = true;
    solid.frustumCulled = leafy.frustumCulled = false;             // teren jest zawsze w kadrze
    leafy.customDepthMaterial = env.own(shadowMaterial(moves));
    env.scene.add(solid, leafy);
    const walls = new Pool(solid), plants = new Pool(leafy);

    // ---------- mapa ----------
    let map = null, rows = 0, cols = 0, floorRow = 0, floorY = 0, goal = 0;  // mapa krainy z początku, przed kopaniem
    const block = (c, r) => r >= 0 && r < rows && "#XD".includes(map[r][clamp(c, 0, cols - 1)]);
    // czy na początku był tu klocek. Poza mapą grunt ciągnie się dalej, a z tyłu powtarza się przód:
    // o warstwę płycej, gdy klocki wystają nad ścieżkę (pagórek), i wcale, gdy wiszą w powietrzu (platforma)
    function was(c, r, z = 0) {
      if (z > 0 || z < -BACK || !block(c, r)) return false;
      if (r >= floorRow) return true;
      if (c < 0 || c >= cols) return false;                          // nad gruntem stoi tam skarpa (bank)
      if (z === 0) return true;
      if (z < -1) return false;
      for (let k = r + 1; k < floorRow; k++) if (!block(c, k)) return false;
      return block(c, floorRow);
    }
    // ścieżka: wierzch gruntu od startu do portalu, tam gdzie nic na nim nie leży
    const trail = (c) => c >= 0 && c <= goal && was(c, floorRow) && !was(c, floorRow - 1);
    const isHard = (c, r) => map[r][clamp(c, 0, cols - 1)] === "X";
    const blockId = (c, r) => 1 + c + r * cols;

    // numer odmiany obrazka: inny niż po lewej, pod spodem i na ukos, więc wzór nie powtarza się obok siebie
    const tables = new Map();
    function variety(n, x, y, z) {
      const W = cols + SIDE * 2, D = BACK + 1;
      let t = tables.get(n);
      if (!t) {
        t = new Uint8Array(W * rows * D);
        for (let d = 0; d < D; d++) for (let j = 0; j < rows; j++) for (let i = 0; i < W; i++) {
          const at = (di, dj, dd = 0) => i + di < 0 || i + di >= W || j + dj < 0 || d + dd < 0 ? -1 : t[(d + dd) * W * rows + (j + dj) * W + i + di];
          const taken = [at(-1, 0), at(-2, 0), at(0, -1), at(-1, -1), at(0, 0, -1)]; if (n > 7) taken.push(at(-3, 0), at(-4, 0));
          let v = Math.floor(hash(i, j, d, n) * n);
          for (let k = 0; k < n && taken.includes(v); k++) v = (v + 1) % n;
          t[d * W * rows + j * W + i] = v;
        }
        tables.set(n, t);
      }
      return t[-z * W * rows + y * W + x + SIDE];
    }
    const pick = (name, n, x, y, z, shift = 0) => name + (variety(n, x, y, z) + shift) % n;
    const pictureOf = (x, y, z, face) => style.picture(x, y, z, face);
    // brzeg wierzchu widać tylko tam, gdzie od początku nic na klocku nie leży
    const lawnOn = (c, r) => !was(c, r - 1) && !(r === floorRow && style.mass(c, 0)) && style.lawn(c, r);

    // ---------- co stoi teraz ----------
    // stan bloku: 0 = nie ma, 1 = cały, 2..4 = trzy stopnie pęknięć, 5 = odrasta
    let vol = null, shown = null;
    const at = (c, r) => shown[c + r * cols];
    function stateOf(c, r) {
      const cell = env.world.cell(c, r);
      if (!cell || cell.type !== "block") return 0;
      if (moving(c, r, GROW)) return 5;
      const max = cell.hard ? env.world.land.hardHp : env.world.land.softHp;
      return cell.hp < max ? 2 + clamp(Math.floor((1 - cell.hp / max) * 3), 0, 2) : 1;   // w krainach bez kopania bloki nie mają hp: są całe
    }

    // ---------- wypukła przednia ściana ----------
    // Obrazek ściany wie, o ile wystaje każdy jego piksel (Tile.raise). Powstają z tego prawdziwe bryły z tym samym
    // obrazkiem, a pojedyncze klocki są jeszcze wysunięte albo cofnięte w całości (lift). Pod spodem zostaje płaska
    // ściana: czyta ją odbicie w rzece, a widać ją od pierwszego kopnięcia, gdy z klocka odpada wierzchnia warstwa.
    const FLAT = new Uint8Array(N * N);
    const shapes = new Map(), fronts = new Map();
    // progi między sąsiednimi pikselami: [od, do, wysokość niższa, wyższa]; ciąg o równej wyższej stronie to jeden próg
    function runs(high, low, put) {
      for (let i = 0, e; i < N; i = e) {
        const h = high(i); let from = low(i); e = i + 1;
        if (h <= from) continue;
        for (; e < N && high(e) === h && low(e) < h; e++) from = Math.min(from, low(e));
        put(i, e, from, h);
      }
    }
    // bryły jednego obrazka: [ściana, x0, y0, x1, y1, od, do] w pikselach, wiersze od góry; brzegi kafla robi bulges()
    function shape(H) {
      const list = [], done = new Uint8Array(N * N), up = (x, y) => H[y * N + x];
      for (let i = 0; i < N * N; i++) if (H[i] && !done[i]) {
        const h = H[i], x = i % N, y = Math.floor(i / N), row = (j) => { for (let k = x; k < x1; k++) if (up(k, j) < h) return false; return true; };
        let x1 = x + 1, y1 = y + 1;                                     // największy prostokąt pikseli nie niższych; wyższe go zasłonią
        while (x1 < N && up(x1, y) >= h) x1++;
        while (y1 < N && row(y1)) y1++;
        for (let j = y; j < y1; j++) for (let k = x; k < x1; k++) if (up(k, j) === h) done[j * N + k] = 1;
        list.push(["front", x, y, x1, y1, 0, h]);
      }
      for (let k = 1; k < N; k++) {
        runs((i) => up(i, k), (i) => up(i, k - 1), (a, b, lo, hi) => list.push(["top", a, k, b, k, lo, hi]));
        runs((i) => up(k, i), (i) => up(k - 1, i), (a, b, lo, hi) => list.push(["left", k, a, k, b, lo, hi]));
        runs((i) => up(k - 1, i), (i) => up(k, i), (a, b, lo, hi) => list.push(["right", k, a, k, b, lo, hi]));
      }
      return { H, list, bare: H.includes(0), top: Math.max(...H) };
    }
    // Przednia ściana klocka (c, y): obrazek i jego bryły. Zależy od miejsca, od mapy z początku i od tego, czy obok jest
    // wykopana dziura: przy jej brzegu ziemia się kruszy, więc nic nie zasłania krowy, która w niej stoi.
    const RIM = 3;
    const dug = (c, y) => was(c, rows - 1 - y) && !vol.get(c, y, 0);
    const holesBy = (c, y) => (dug(c - 1, y) ? 1 : 0) + (dug(c + 1, y) ? 2 : 0) + (dug(c, y - 1) ? 4 : 0);
    // bryły całego obrazka klocka (c, y); twardy kamień i to, dokąd nie sięga kamera, zostaje płaskie
    function shapeOf(c, y) {
      const tile = pictureOf(c, y, 0, "front"), H = c < -3 || c > cols + 2 ? null : VX.tex.bulge(tile), name = H ? tile : "";
      if (!shapes.has(name)) shapes.set(name, shape(H || FLAT));
      return { tile, solid: !!H, ...shapes.get(name) };
    }
    // Połowa klocków jest wysunięta w całości o piksel. Żaden nie leży głębiej niż lewy i górny sąsiad naraz: stamtąd
    // świeci słońce, więc miałby ciemną obwódkę i wyglądałby jak klapka ze skarbem.
    const lifts = new Map();
    function liftOf(c, y) {
      const key = (c + SIDE) * rows + y, r = rows - 1 - y; let v = lifts.get(key);
      if (v !== undefined) return v;
      const out = (i, j) => i >= -SIDE && was(i, rows - 1 - j) && liftOf(i, j) > 0;
      v = style.lift && shapeOf(c, y).solid && (hash(c, r, 31) < 0.5 || (out(c - 1, y) && out(c, y + 1))) ? 1 : 0;
      lifts.set(key, v); return v;
    }
    function frontOf(c, y) {
      const holes = holesBy(c, y), key = ((c + SIDE) * rows + y) * 8 + holes; let f = fronts.get(key);
      if (f) return f;
      const s = shapeOf(c, y), { tile, H } = s;
      f = { ...s, lift: liftOf(c, y) };
      const clear = [];                                                 // tu nic nie wystaje: [x od, x do, wiersz od, wiersz do]
      if (holes & 1) clear.push([0, RIM, 0, N]); if (holes & 2) clear.push([N - RIM, N, 0, N]); if (holes & 4) clear.push([0, N, N - RIM, N]);
      const smooth = style.smooth(c, y); if (smooth) clear.push(smooth);
      if (s.solid && clear.length) f = { tile, lift: 0, ...shape(H.map((h, i) => clear.some(([a, b, from, to]) => i % N >= a && i % N < b && i >= from * N && i < to * N) ? 0 : h + f.lift)) };
      fronts.set(key, f); return f;
    }
    // Jedna ściana bryły: prostokąt (x0, y0)-(x1, y1) obrazka, od `lo` do `hi` pikseli przed płaszczyzną z; (x, y) = lewy
    // dolny róg kafla, dim(y) = o ile ciemniej jest na tej wysokości (podnóże skarpy)
    const IN = 0.3 * PX, U = (v) => clamp(v * PX, IN, 1 - IN);          // IN: wygładzanie nie może sięgnąć na drugi brzeg kafla
    const bright = () => 1;
    function facet(b, x, y, z, layer, dim, side, x0, y0, x1, y1, lo, hi) {
      const a = x + x0 * PX, d = x + x1 * PX, t = y + 1 - y0 * PX, l = y + 1 - y1 * PX, F = z + hi * PX, B = z + lo * PX, w = hi - lo, p = dim(l), q = dim(t);
      const u0 = U(x0), u1 = U(x1), v0 = U(N - y1), v1 = U(N - y0);
      if (side === "front") b.quad([[a, l, F], [d, l, F], [d, t, F], [a, t, F]], [0, 0, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], layer, { ao: [p, p, q, q] });
      else if (side === "top") b.quad([[a, t, F], [d, t, F], [d, t, B], [a, t, B]], [0, 1, 0], [[u0, v1], [u1, v1], [u1, U(N - y0 - w)], [u0, U(N - y0 - w)]], layer, { ao: [q, q, 0.8 * q, 0.8 * q] });
      else if (side === "left") b.quad([[a, l, B], [a, l, F], [a, t, F], [a, t, B]], [-1, 0, 0], [[U(x0 + w), v0], [u0, v0], [u0, v1], [U(x0 + w), v1]], layer, { ao: [0.75 * p, p, q, 0.75 * q] });
      else b.quad([[a, l, F], [a, l, B], [a, t, B], [a, t, F]], [1, 0, 0], [[u0, v0], [U(x0 - w), v0], [U(x0 - w), v1], [u0, v1]], layer, { ao: [p, 0.75 * p, 0.75 * q, q] });
    }
    // wszystkie bryły przed ścianą klocka; lawn = z góry zakrywa je darń, loose = klocek odrasta, więc widać całe boki
    function bulges(b, c, y, lawn, loose) {
      const f = frontOf(c, y), layer = VX.tex.layer(f.tile), put = (...q) => facet(b, c, y, 0.5, layer, bright, ...q);
      if (f.lift && f.bare) put("front", 0, 0, N, N, 0, f.lift);
      for (const [side, x0, y0, x1, y1, lo, hi] of f.list) put(side, x0, y0, x1, y1, lo + f.lift, hi + f.lift);
      // na brzegu klocka próg jest tam, gdzie sąsiad stoi głębiej, popękał albo już go nie ma
      const edge = (x, j, at) => { if (x !== c || j !== y) { if (loose || vol.get(x, j, 0) !== "land") return () => 0; } const g = frontOf(x, j); return (i) => g.H[at(i)] + g.lift; };
      if (!lawn) runs(edge(c, y, (i) => i), edge(c, y + 1, (i) => (N - 1) * N + i), (i, e, lo, hi) => put("top", i, 0, e, 0, lo, hi));
      runs(edge(c, y, (i) => i * N), edge(c - 1, y, (i) => i * N + N - 1), (i, e, lo, hi) => put("left", 0, i, 0, e, lo, hi));
      runs(edge(c, y, (i) => i * N + N - 1), edge(c + 1, y, (i) => i * N), (i, e, lo, hi) => put("right", N, i, N, e, lo, hi));
    }

    // wycinek z VX.tex.cuts stojący na (x, y, z); turn = obrót w radianach, sway = kołysanie na wietrze
    function plant(p, name, x, y, z, { turn = 0, sway = 0.9, flip = false, tint } = {}) {
      const { tile, x: u, w, h } = VX.tex.cuts[name], dx = Math.cos(turn) * w / 2 * PX, dz = Math.sin(turn) * w / 2 * PX, H = h * PX;
      const a = (flip ? u + w : u) * PX, c = (flip ? u : u + w) * PX;
      p.quad([[x - dx, y, z + dz], [x + dx, y, z - dz], [x + dx, y + H, z - dz], [x - dx, y + H, z + dz]], [0, 0.8, 0.6],
        [[a, 0], [c, 0], [c, H], [a, H]], VX.tex.layer(tile), { ao: [0.7, 0.7, 1, 1], wave: [0, 0, sway, sway], tint });
    }
    // ściany jednej kolumny mapy (warstwy z = 0 i z = -1) wraz z tym, co na niej rośnie
    function buildColumn(c) {
      const b = new VX.Builder(), p = new VX.Builder(), near = new VX.Volume();
      near.picture = pictureOf;
      for (let z = 0; z >= -BACK; z--) for (let y = 0; y < rows; y++) for (let x = c - 1; x <= c + 1; x++) { const k = vol.get(x, y, z); if (k) near.set(x, y, z, k); }
      b.volume(near, { bottom: false, only: (x, y, z) => x === c && z === -1 });
      for (let y = 0; y < rows; y++) {
        const kind = near.get(c, y, 0);
        if (!kind && y > 0 && was(c, rows - 1 - y) && near.get(c, y - 1, 0)) style.hole(b, p, c, y);
        if (!kind || kind === "landMass") continue;
        const r = rows - 1 - y, b0 = b.n, p0 = p.n;
        b.volume(near, { bottom: false, only: (i, j, z) => i === c && j === y && z === 0 });
        const s = c < 0 || c >= cols ? 1 : at(c, r), whole = s < 2 || s > 4, lawn = lawnOn(c, r);
        if (whole) bulges(b, c, y, lawn && c >= 0 && c < cols, s > 4);        // za brzegiem mapy darń się kończy, więc widać stamtąd wierzch
        if (lawn) {
          const L = !was(c - 1, r), R = !was(c + 1, r), f = frontOf(c, y);
          style.edge(b, p, c, y, 0, "front", L, R, whole ? f.H[N >> 1] + f.lift : 0, holesBy(c, y));
          if (L) style.edge(b, p, c, y, 0, "left"); if (R) style.edge(b, p, c, y, 0, "right");
          style.top(b, p, c, y);
        }
        if (c < 0 || c >= cols) continue;
        const id = blockId(c, r) * 2;
        if (s >= 2 && s <= 4) cracks(p, c, y, s - 2);
        if (hangs(c, r)) style.under(b, p, c, y);
        for (let i = b0; i < b.n; i++) b.blk[i * 4 + 3] = id;
        for (let i = p0; i < p.n; i++) p.blk[i * 4 + 3] += id;
      }
      walls.put(c, b); plants.put(c, p);
    }
    // Pęknięcia tuż przed każdą widoczną ścianą. Zwisająca darń wystaje przed ziemię, więc górny pas (LIP) leży
    // dalej od klocka niż reszta. ao = 2 świeci tak samo jak 1, a cieniowi mówi: pęknięcie cienia nie rzuca.
    function cracks(p, c, y, stage) {
      const r = rows - 1 - y, turf = lawnOn(c, r), LIP = 0.42, e = 0.006, o = { ao: [2, 2, 2, 2] };
      const side = VX.tex.layer(style.cracks + stage), top = VX.tex.layer(style.cracks + "Top" + stage), free = (x, k) => { const n = vol.get(x, k, 0); return !n || VX.kinds[n].open; };
      const strips = (out) => out ? [[0, 1 - LIP, e], [1 - LIP, 1, 0.125]] : [[0, 1, e]];
      for (const [a, b, d] of strips(turf)) p.quad([[c, y + a, 0.5 + d], [c + 1, y + a, 0.5 + d], [c + 1, y + b, 0.5 + d], [c, y + b, 0.5 + d]], [0, 0, 1], [[0, a], [1, a], [1, b], [0, b]], side, o);
      if (free(c, y + 1)) p.quad([[c, y + 1 + e, 0.5], [c + 1, y + 1 + e, 0.5], [c + 1, y + 1 + e, -0.5], [c, y + 1 + e, -0.5]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], top, o);
      if (free(c - 1, y)) for (const [a, b, d] of strips(turf && !was(c - 1, r))) p.quad([[c - d, y + a, -0.5], [c - d, y + a, 0.5], [c - d, y + b, 0.5], [c - d, y + b, -0.5]], [-1, 0, 0], [[0, a], [1, a], [1, b], [0, b]], side, o);
      if (free(c + 1, y)) for (const [a, b, d] of strips(turf && !was(c + 1, r))) p.quad([[c + 1 + d, y + a, 0.5], [c + 1 + d, y + a, -0.5], [c + 1 + d, y + b, -0.5], [c + 1 + d, y + b, 0.5]], [1, 0, 0], [[0, a], [1, a], [1, b], [0, b]], side, o);
    }
    // spód platformy: klocek, pod którym od początku nic nie ma
    const hangs = (c, r) => r < floorRow - 1 && !was(c, r + 1) && !was(c, r, -1);
    // to, co wisi: górny brzeg wycinka na wysokości y, dół kołysze się na wietrze
    function dangle(p, name, x, y, z) {
      const { tile, x: u, w, h } = VX.tex.cuts[name], a = u * PX, c = (u + w) * PX, d = w / 2 * PX, H = h * PX;
      p.quad([[x - d, y - H, z], [x + d, y - H, z], [x + d, y, z], [x - d, y, z]], [0, 0.3, 0.95], [[a, 0], [c, 0], [c, H], [a, H]], VX.tex.layer(tile), { wave: [0.5, 0.5, 0, 0] });
    }
    // Zaokrąglona bryła: trzy prostopadłościany na krzyż, więc obrys jest schodkowany jak w pixel arcie.
    // (x, z) = środek, y = spód (hang: wierzch); w, h, d w pikselach
    function lump(b, x, y, z, w, h, d, skin, { hang = false, ao = [1, 0.62], top = skin } = {}) {
      const u = Math.floor(hash(x * 32, y * 32, z * 32, 81) * N) * PX, v = Math.floor(hash(x * 32, y * 32, z * 32, 82) * N) * PX;
      for (const [i, j, k] of [[1, 0.6, 0.7], [0.7, 1, 0.7], [0.66, 0.6, 1]]) {
        const a = Math.max(1, Math.round(w * i / 2)) * PX, e = Math.max(1, Math.round(h * j)) * PX, f = Math.max(1, Math.round(d * k / 2)) * PX;
        b.box(x - a, hang ? y - e : y, z - f, x + a, hang ? y : y + e, z + f, { all: [skin, u, v], top: [top, u, v], bottom: null, back: null }, { ao });
      }
    }
    // Kopulasty głaz z trzech warstw, każda węższa i przesunięta; cap = obrazek wierzchu najwyższej
    function dome(b, x, y, z, w, h, skin, cap = skin) {
      const rnd = (i) => hash(x * 32, z * 32, i, 83);
      for (let i = 0, from = 0; i < 3; i++) {
        const a = Math.round(w * [1, 0.84, 0.56][i] / 2) * PX, d = a * 0.72, to = Math.round(h * [0.45, 0.8, 1][i]) * PX, dx = i ? Math.round((rnd(i) - 0.5) * w * 0.14) * PX : 0;
        b.box(x + dx - a, y + from, z - d, x + dx + a, y + to, z + d, { all: [skin, rnd(i + 4), rnd(i + 8)], top: [i > 1 ? cap : skin, rnd(i + 12), 0], bottom: null, back: null }, { ao: [1, i ? 0.9 : 0.6] });
        from = to;
      }
    }
    // wysokość wierzchu tylnej warstwy z w kolumnie c (albo -1, gdy nic tam nie stoi)
    function topY(c, z) {
      for (let r = 0; r < rows; r++) if (z < 0 && was(c, r, z)) return rows - r;
      return -1;
    }
    // brama portalu ma trzy klocki szerokości i stoi na pierwszej z tylnych warstw
    const underGate = (c) => map.some((line) => line.slice(Math.max(0, c - 1), c + 2).includes("P"));

    // ---------- przybornik dla krain ----------
    // Zwykły wybór obrazka ściany. Obrazki jako [nazwa, ile odmian]: top = wierzch, path = wierzch na drodze do celu (z = 0),
    // side = ściana tuż pod wierzchem, body = głębiej, deep = drugi rząd od dołu mapy, low = najniższy, fresh = ściana odsłonięta kopaniem,
    // cut = to samo tuż pod wierzchem. Boki dołów (flat) mogą mieć własne obrazki pod tymi samymi nazwami, bo nic z nich nie wystaje.
    // Bez deep, low, fresh, cut i path bierze się najbliższy podobny.
    function family({ top, path = top, side, body, deep = body, low = deep, fresh = body, cut = fresh, flat = {} }) {
      const sets = { side, body, deep, low, ...Object.fromEntries(Object.entries({ side, body, deep, low, ...flat }).map(([k, v]) => ["flat " + k, v])) };
      return (x, y, z, face) => {
        const r = rows - 1 - y, covered = was(x, r - 1, z) || (r === floorRow && style.mass(x, z)), turn = face === "left" ? 3 : face === "right" ? 5 : 0;
        if (face === "top") return pick(...(covered ? fresh : z === 0 && r === floorRow && trail(x) ? path : top), x, y, z);
        const next = face === "left" ? x - 1 : face === "right" ? x + 1 : x;
        if (next < -SIDE || next >= cols + SIDE) return null;          // koniec gruntu daleko poza kadrem
        if (was(next, r, face === "front" ? z + 1 : z)) return pick(...(covered ? fresh : cut), x, y, z, turn);
        return pick(...sets[(turn ? "flat " : "") + (!covered ? "side" : y > 1 ? "body" : y ? "deep" : "low")], x, y, z, turn);
      };
    }
    // Darń (mech, śnieg, pluszowa grzybnia...) zwija się przez krawędź: rząd kępek różnej długości i grubości, wysuniętych
    // przed ścianę, a przed nimi pojedyncze źdźbła. Zwraca funkcję na pole edge; obrazki jako [nazwa, ile odmian]: tuft = bok kępki,
    // top = jej wierzch, blades = źdźbła (z przezroczystością, od górnego brzegu kafla). tapers = przy skarpach za mapą darń się kończy.
    const sod = ({ tuft: [tuft, tufts], top: [cover, covers], blades = null, tapers = false }) => (b, p, x, y, z, side, openLeft, openRight, base = 0, holes = 0) => {
      const seed = side === "front" ? 1 : side === "left" ? 2 : 3, T = y + 1, rnd = (i) => hash(x * 4 + seed, y, z, i);
      for (let from = 0, i = 0; from < 32; i++) {
        const w = Math.min(32 - from, 3 + Math.floor(rnd(40 + i) * 5)), to = 32 - from - w < 3 ? 32 : from + w;
        const thin = !tapers ? 1 : x < 0 ? clamp(from / 20, 0, 1) : x >= cols ? clamp((32 - to) / 20, 0, 1) : 1;
        const e = rnd(80 + i), long = Math.floor((4 + Math.floor(e * e * 9)) * thin) * PX, out = (1 + Math.floor(rnd(120 + i) * 2.6)) * PX;
        if (long < 3 * PX) { from = to; continue; }
        const a = from * PX - (from === 0 && openLeft ? out : 0), c = to * PX + (to === 32 && openRight ? out : 0);
        const face = [tuft + Math.floor(rnd(7) * tufts), a, 1 - long], o = { ao: [1, 0.86] };
        const skin = { front: face, left: face, right: face, top: [face[0], a, 1 - (c - a)] };
        const deep = out + ((from === 0 && holes & 1) || (to === 32 && holes & 2) ? 0 : base * PX);
        if (side === "front") b.box(x + a, T - long, z + 0.5, x + c, T, z + 0.5 + deep, { ...skin, top: [cover + Math.floor(rnd(8) * covers), a, 1 - deep] }, o);
        else if (side === "left") b.box(x - out, T - long, z - 0.5 + a, x, T, z - 0.5 + c, { ...skin, right: null }, o);
        else b.box(x + 1, T - long, z + 0.5 - c, x + 1 + out, T, z + 0.5 - a, { ...skin, left: null }, o);
        from = to;
      }
      if (!blades || (tapers && (x < 0 || x >= cols))) return;
      const tile = VX.tex.layer(blades[0] + Math.floor(rnd(9) * blades[1])), D = 0.5, uv = [[0, 1 - D], [1, 1 - D], [1, 1], [0, 1]], o = { ao: [0.8, 0.8, 1, 1] }, n = 0.1 + base * PX, f = 0.12 + base * PX;
      if (side === "front") p.quad([[x, T - D, z + 0.5 + f], [x + 1, T - D, z + 0.5 + f], [x + 1, T, z + 0.5 + n], [x, T, z + 0.5 + n]], [0, 0.5, 0.86], uv, tile, o);
      else if (side === "left") p.quad([[x - f, T - D, z - 0.5], [x - f, T - D, z + 0.5], [x - n, T, z + 0.5], [x - n, T, z - 0.5]], [-0.86, 0.5, 0], uv, tile, o);
      else p.quad([[x + 1 + f, T - D, z + 0.5], [x + 1 + f, T - D, z - 0.5], [x + 1 + n, T, z - 0.5], [x + 1 + n, T, z + 0.5]], [0.86, 0.5, 0], uv, tile, o);
    };
    // Skarpa na końcu krainy, gdzie mapa ma niewidzialną ścianę: stroma i wyższa niż skok bohatera, zbudowana ze schodków po pół
    // klocka, wyraźnie innych niż klocki do kopania; od przodu odsunięta, żeby bohater przy ścianie był cały widoczny.
    // look: heights = { left, right }: wysokość w połówkach klocka co pół klocka, wiersze od przodu w głąb, znaki od brzegu mapy na
    // zewnątrz; top, side, body, blades = [nazwa obrazka, ile odmian], flatSide, flatBody = to samo na ściany z boku;
    // grow(p, x, y, z, n, i, k) = to, co rośnie na schodku. Zwraca at(i, k, out): punkt na schodku i w wierszu k, wysunięty o out.
    // Kraina powinna wtedy podać mass: (c, z) => z < 0 ? c < 0 || c >= g.cols : c < -1 || c > g.cols
    const STEP = 0.5;
    // Kamienie i korzenie na jej przedniej ścianie: tyle, ile wystają ponad ziemię wokół. (u, rows) = który kawałek obrazka widać
    function stones(b, tile, x, y, z, u, seen, dim) {
      const key = [tile, u, seen].join(); let s = shapes.get(key);
      if (!s) { const H = VX.tex.bulge(tile) || FLAT, earth = Math.min(...H); shapes.set(key, s = shape(H.map((h, i) => i % N >= u * N && i % N < (u + STEP) * N && i < seen * N ? h - earth : 0))); }
      const layer = VX.tex.layer(tile);
      for (const q of s.list) facet(b, x, y, z, layer, dim, ...q);
    }
    function bank(b, p, dir, look) {
      const heights = look.heights[dir < 0 ? "left" : "right"], deep = heights.length, UV = [[0, 0], [1, 0], [1, 1], [0, 1]], Y = floorY;
      const X = (i) => dir < 0 ? -i * STEP : cols + i * STEP, up = (i, k) => i < 0 || k < 0 ? 0 : +heights[Math.min(k, deep - 1)][Math.min(i, 7)] * STEP;
      // ściana od y0 do y1 między punktami l i r (lewy i prawy, patrząc od zewnątrz); darń i zwisające źdźbła tylko u góry
      const wall = (l, r, n, u, y0, y1, col, z) => {
        const shade = (y) => 0.6 + 0.4 * clamp((y - y0) / 0.8, 0, 1), uv = (from) => UV.map(([a, c]) => [u + a * STEP, c ? 1 - IN : Math.max(IN, from)]);
        for (let top = y1; top > y0 + 0.001; top--) {
          const low = Math.max(y0, top - 1), turn = n[0] ? 3 : 0, deep = Math.min(rows - 1, floorY + Math.round(y1 - top));      // skarpa bywa wyższa niż mapa
          const tile = top === y1 ? pick(...(turn && look.flatSide || look.side), col, floorY, z, turn) : pick(...(turn && look.flatBody || look.body), col, deep, z, turn);
          b.quad([[l[0], low, l[1]], [r[0], low, r[1]], [r[0], top, r[1]], [l[0], top, l[1]]], n, uv(1 - (top - low)), VX.tex.layer(tile), { ao: [shade(low), shade(low), shade(top), shade(top)] });
          if (!turn) stones(b, tile, col, top - 1, l[1], u, Math.round((top - low) * N), shade);
        }
        if (!look.blades) return;
        const t = 0.45, out = (q, d) => [q[0] + n[0] * d, q[1] + n[2] * d], [lt, rt, lb, rb] = [out(l, 0.05), out(r, 0.05), out(l, 0.07), out(r, 0.07)];
        p.quad([[lb[0], y1 - t, lb[1]], [rb[0], y1 - t, rb[1]], [rt[0], y1, rt[1]], [lt[0], y1, lt[1]]], [n[0] * 0.86, 0.5, n[2] * 0.86], uv(1 - t), VX.tex.layer(pick(...look.blades, col, floorY, z)), { ao: [0.8, 0.8, 1, 1] });
      };
      for (let k = 0; k < deep; k++) for (let i = 0; i < SIDE / STEP; i++) {
        const h = up(i, k); if (!h && k < 2) continue;                 // z przodu u podnóża leży zwykły wierzch gruntu
        const xa = Math.min(X(i), X(i + 1)), xb = xa + STEP, zf = 0.5 - k * STEP, zb = zf - STEP, col = Math.floor(xa + 0.01), z = -(k >> 1), y = Y + h;
        const high = (di, dk) => up(i + di * dir, k + dk) > h ? 1 : 0;                     // di w prawo, dk w głąb
        const ao = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dk]) => 1 - 0.17 * (high(dx, 0) + high(0, dk) + high(dx, dk)));
        const u = xa - Math.floor(xa), v = (k % 2) * STEP, front = up(i, k - 1), side = up(i - 1, k);
        b.quad([[xa, y, zf], [xb, y, zf], [xb, y, zb], [xa, y, zb]], [0, 1, 0], UV.map(([a, c]) => [u + a * STEP, v + c * STEP]), VX.tex.layer(pick(...look.top, col, floorY, z)), { ao });
        if (front < h) wall([xa, zf], [xb, zf], [0, 0, 1], u, Y + front, y, col, z);
        if (side < h) { if (dir < 0) wall([xb, zf], [xb, zb], [1, 0, 0], v, Y + side, y, col, z); else wall([xa, zb], [xa, zf], [-1, 0, 0], STEP - v, Y + side, y, col, z); }
        if (look.grow) for (let j = 0; j < 2; j++) if (i < 7 && hash(i, k * 2 + j, dir, 13) < 0.6) look.grow(p, xa + 0.12 + j * 0.25, y, zf - 0.12 - hash(i, k, j, 16) * 0.25, j, i, k);
      }
      return (i, k, out = 0) => [X(i), Y + up(Math.floor(i), Math.floor(k)), 0.5 - k * STEP + out];         // i, k mogą być ułamkami
    }
    // pęk listowia: klocek, a na nim dwa postrzępione obrazki 1 × 1, które zasłaniają jego proste krawędzie.
    // leaf = [nazwa, ile odmian]: obrazki nazwa0.. (brush.leaves) i nazwaRag0, nazwaRag1 (brush.leafRag)
    function puff(b, p, [leaf, many], x, y, z, w = 0.7, h = 0.62, bottom = null) {
      const r = hash(x * 16, y * 16, z * 16, 5), tile = leaf + Math.floor(r * many), rag = leaf + "Rag", ou = r * 7 % 1, ov = r * 13 % 1;
      b.box(x - w / 2, y - h / 2, z - 0.3, x + w / 2, y + h / 2, z + 0.3, { all: [tile, ou, ov], bottom, back: null }, { ao: [1, 0.7] });
      for (const [i, dz] of [[0, 0.33], [1, -0.05]]) p.quad([[x - 0.5, y - 0.5, z + dz], [x + 0.5, y - 0.5, z + dz], [x + 0.5, y + 0.5, z + dz], [x - 0.5, y + 0.5, z + dz]], [-0.25, 0.65, 0.72],
        r < 0.5 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[1, 0], [0, 0], [0, 1], [1, 1]], VX.tex.layer(rag + i), { ao: [0.72, 0.72, 1, 1], wave: [0.1, 0.1, 0.3, 0.3] });
    }
    function shrub(b, p, leaf, x, y, z) { for (const [dx, dy, dz, w] of [[0, 0.26, 0, 0.8], [-0.42, 0.2, 0.1, 0.55], [0.44, 0.22, -0.05, 0.6], [0.08, 0.62, -0.1, 0.5]]) puff(b, p, leaf, x + dx, y + dy, z + dz, w, dy > 0.5 ? 0.36 : 0.5); }
    // bluszcz: płaskie pęki liści (leaf jak w puff) zwisające po ścianie od punktu (x, y, z) w dół; [nx, nz] = w którą stronę patrzy ściana
    function ivy(p, [leaf], x, y, z, long, [nx, nz]) {
      for (let i = 0; i < long; i++) {
        const w = 0.42 - i * 0.05, r = hash(x * 16, z * 16, i, 6), d = 0.05 + (long - i) * 0.012, m = (r - 0.5) * 0.16, low = y - i * 0.42 - 0.55, top = low + 0.67;
        const at = (e, h) => [x + nx * d + nz * (m + e), h, z + nz * d - nx * (m + e)];
        p.quad([at(-w, low), at(w, low), at(w, top), at(-w, top)], [nx * 0.8 - 0.2, 0.5, nz * 0.8 + 0.1], [[0, 0.1], [1, 0.1], [1, 0.9], [0, 0.9]], VX.tex.layer(leaf + "Rag" + (r < 0.5 ? 0 : 1)), { ao: [0.75, 0.75, 1, 1], wave: [0.15, 0.15, 0, 0] });
      }
    }
    const g = {
      env, N, PX, BACK, SIDE, map: null, rows: 0, cols: 0, floorRow: 0, floorY: 0, goal: 0,      // od rows na prawo: znane od pierwszego układania mapy
      was, trail, isHard, hangs, topY, underGate, variety, pick, family,
      plant, dangle, lump, dome, sod, bank, puff, shrub, ivy,
    };
    const style = { ...PLAIN, ...VX.themes[env.theme].ground(g) };

    // ---------- ruch bloków ----------
    // { c, r, kind: SHAKE albo GROW, t: sekundy od początku }; stała lista, więc update() niczego nie tworzy
    const moved = Array.from({ length: MOVES }, () => ({ c: 0, r: 0, kind: 0, t: 0 }));
    function moving(c, r, kind) { for (const m of moved) if (m.kind === kind && m.c === c && m.r === r) return true; return false; }
    function move(c, r, kind) {
      let slot = moved[0];
      for (const m of moved) { if (m.kind && m.c === c && m.r === r) { slot = m; break; } if (!m.kind || (slot.kind && m.t > slot.t)) slot = m; }
      slot.c = c; slot.r = r; slot.kind = kind; slot.t = 0;
    }
    function stopMoves() { for (const m of moved) m.kind = 0; }
    function animate(dt) {
      for (let i = 0; i < MOVES; i++) {
        const m = moved[i], at = moves.uMove.value[i], by = moves.uMoveBy.value[i];
        if (!m.kind) { at.x = 0; continue; }
        const y = rows - 1 - m.r, k = Math.min(1, m.t / m.kind);
        at.set(blockId(m.c, m.r), m.c + 0.5, m.kind === GROW ? y : y + 0.5, 0);
        if (m.kind === GROW) { const s = 1 - (1 - k) ** 3; by.set(0, 0, 0, s * (1 + 0.12 * Math.sin(k * Math.PI))); }
        else by.set(Math.sin(m.t * 95) * 0.05 * (1 - k), 0, 0.03 * (1 - k), 1 + 0.05 * Math.sin(k * Math.PI));
        m.t += dt;
        if (k >= 1) { if (m.kind === GROW) dirty = true; m.kind = 0; at.x = 0; }
      }
    }

    // ---------- dopasowanie siatek do stanu gry ----------
    let dirty = true;
    function sync() {
      const w = env.world;
      if (map !== w.land.map) {                              // inna mapa: wszystko od nowa
        map = w.land.map; rows = w.rows; cols = w.cols; floorRow = w.floorRow; floorY = w.floor;
        goal = Math.max(...map.map((line) => line.indexOf("P")), 0) || cols - 1;
        Object.assign(g, { map, rows, cols, floorRow, floorY, goal });
        tables.clear(); fronts.clear(); lifts.clear(); vol = new VX.Volume(); vol.picture = pictureOf; shown = null;
        for (let r = 0; r < rows; r++) for (let c = -SIDE; c < cols + SIDE; c++) for (let z = c < 0 || c >= cols ? 0 : -1; z >= -BACK; z--) if (was(c, r, z)) vol.set(c, rows - 1 - r, z, "land");
        for (let c = -SIDE; c < cols + SIDE; c++) for (let z = 0; z >= -BACK; z--) if (style.mass(c, z)) vol.set(c, floorY, z, "landMass");
      }
      const first = !shown, stale = new Set();
      if (first) shown = new Uint8Array(cols * rows);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const s = stateOf(c, r);
        if (s === shown[c + r * cols]) continue;
        shown[c + r * cols] = s;
        vol.set(c, rows - 1 - r, 0, s === 0 ? null : s === 1 ? "land" : "landLoose");
        stale.add(c - 1).add(c).add(c + 1);                  // cień w rogach sięga do sąsiednich kolumn
      }
      if (first) {
        walls.reserve(10000); plants.reserve(3000);
        { const b = new VX.Builder(), p = new VX.Builder(); b.volume(vol, { bottom: false, only: (x, y, z) => z === -BACK }); style.still(b, p); walls.put("still", b); plants.put("still", p); }
        for (let c = -SIDE; c < cols + SIDE; c++) buildColumn(c);
      } else for (const c of stale) buildColumn(c);
      walls.sent = plants.sent = true; dirty = false;
    }

    return {
      mesh: solid,                                       // rzeka czyta z niej odbicie grzbietu
      reset() { stopMoves(); dirty = true; },
      on(type, data) {
        if (type === "dig" && !data.broke) move(data.c, data.r, SHAKE);
        if (type === "restore") move(data.c, data.r, GROW);
        if (type === "dig" || type === "break" || type === "restore") dirty = true;
      },
      update(dt) { if (dirty) sync(); animate(dt); },
      dispose() { solid.geometry.dispose(); leafy.geometry.dispose(); },
    };
  });
})();
