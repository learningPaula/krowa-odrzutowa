// ==========================================================================
//  Scenografia w tle: światło i cienie policzone na stałe, stopniowany grunt, drzewa z klocków liści, rzeczy z brył.
//  Cień na żywo obejmuje tylko pas gry, więc wszystko dalej ma słońce i ciemniejsze kąty zapisane w wierzchołkach.
//
//  const S = VX.scenery({ x: [-61, 110], y: [0, 20], z: [-79, -21], eyes });          obszar w klockach (liczby całkowite)
//  const { solid, leafy, light } = S.build(env, { floor, ground, draw, quads });       gotowe siatki do wspólnego materiału:
//    floor(x, z)        wysokość gruntu w tym miejscu (domyślnie dno obszaru)
//    ground(solid, leafy, light)   raz, po policzeniu światła, przed rzeczami: tu S.terraces(...)
//    draw(k)            rzeczy; wołane DWA razy z tym samym rysunkiem: najpierw zajmują miejsce w siatce światła, potem rysują
//                       ściany. Losowość tylko z VX.hash/VX.rng z ziarnem utworzonym wewnątrz draw. k.s i k.l to Builder:
//                       k.s pełne bryły, k.l obrazki z przezroczystością; k.g liście (Greenery); k.at(x, z, yaw, (k, s, l) => ...),
//                       k.part(x, y, z, rx, ry, rz, rysuj), k.with(macierz, rysuj)
//    quads: [bryły, obrazki]       ile ścian mniej więcej będzie (tablice i tak rosną same)
//  eyes = skąd patrzy kamera: [x od, do, y od, do, z od, do]; ścian odwróconych od wszystkich tych miejsc nie ma w siatce.
//  Domyślnie: kamera gry nad mapą env.world (VX.eyes).
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, FINE = 4;                                 // FINE = punktów mapy cienia na jednostkę
  const { clamp, lerp, noise, hash } = VX;
  const STILL = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const RIM = [1, 0.86, 0.68, 0.52, 0.42];                       // jasność rogu przy 0..4 zajętych miejscach dokoła

  const faces = (e, x, y, z, a, b, c) => a * (e[a > 0 ? 1 : 0] - x) + b * (e[b > 0 ? 3 : 2] - y) + c * (e[c > 0 ? 5 : 4] - z) > 0;
  const ONES = [1, 1, 1, 1], ZEROS = [0, 0, 0, 0], AT = new Float64Array(12), GRID = new Float64Array(8 * 512);
  // o ile trzeci róg ściany odstaje od równoległoboku: trapez i trójkąt mają zostać sobą także pocięte na kawałki
  const bent = (a, b, c, d) => { const by = c - b - d + a; return Math.abs(by) > 1e-5 ? by : 0; };
  const LEAF_AO = [0.44, 0.64, 0.84, 1];

  // Miejsca, w których bywa kamera gry na każdym ekranie, także przy wysokim skoku
  VX.eyes = (world) => [2, world.cols - 2, world.floor + 4.6, world.floor + 21, 20, 58];

  VX.scenery = function scenery({ x: [X0, X1], y: [Y0, Y1], z: [Z0, Z1], eyes }) {
    const WIDE = X1 - X0, DEEP = Z1 - Z0 + 1, TALL = Y1 - Y0;
    const GX = X0 * 2, GW = WIDE * 2, GH = TALL * 2, GZ = Z0 * 2 - 3, GD = DEEP * 2 + 6, SY = GW, SZ = GW * GH;

    // ---------- światło ----------
    // Siatka co pół klocka pamięta, co gdzie stoi (z niej biorą się ciemniejsze kąty), a mapa cienia pamięta dla każdego
    // promienia słońca, jak wysoko jest najwyższa rzecz na jego drodze. Liście drzew to komórki tej samej siatki.
    class Light {
      constructor(dir) {
        this.dir = dir;
        this.cells = new Uint8Array(GW * GH * GD);                 // 0 = pusto, 1 = rzecz, od 2 = numer rośliny
        // promień przez (x, y, z) trafia w dno obszaru w punkcie (x - kx·h, z - kz·h), gdzie h = wysokość nad dnem: to jego adres na mapie
        this.kx = dir[0] / dir[1]; this.kz = dir[2] / dir[1];
        this.u0 = X0 - 2 - Math.max(0, this.kx) * TALL; this.w0 = Z0 - 3 - Math.max(0, this.kz) * TALL;
        this.mw = Math.ceil((WIDE + 4 + Math.abs(this.kx) * TALL) * FINE);
        this.map = new Uint8Array(this.mw * Math.ceil((DEEP + 6 + Math.abs(this.kz) * TALL) * FINE));
      }
      // zajmuje komórkę; zwraca jej numer albo -1, gdy już coś tam jest
      put(i, j, k, id) {
        const a = i + SY * j + SZ * k, { cells, map, mw } = this;
        if (cells[a]) return -1;
        cells[a] = id;
        const h = (j + 0.5) / 2, u = Math.floor(((i + GX + 0.5) / 2 - this.kx * h - this.u0) * FINE), w = Math.floor(((k + GZ + 0.5) / 2 - this.kz * h - this.w0) * FINE);
        for (let b = (w - 1) * mw + u - 1, r = 0; r < 3; r++, b += mw) { if (map[b] <= j) map[b] = j + 1; if (map[b + 1] <= j) map[b + 1] = j + 1; if (map[b + 2] <= j) map[b + 2] = j + 1; }
        return a;
      }
      // prostopadłościan w układzie macierzy m: zajmuje komórki, których środek obejmuje (słupek zawsze choć jedną)
      block(m, x0, y0, z0, x1, y1, z1) {
        const e = m ? m.elements : STILL, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
        const thin = hx < 0.25 && hz < 0.25, bx = (thin ? 0.25 : hx) + 1e-3, by = hy + 1e-3, bz = (thin ? 0.25 : hz) + 1e-3;
        const x = e[0] * cx + e[4] * cy + e[8] * cz + e[12], y = e[1] * cx + e[5] * cy + e[9] * cz + e[13] - Y0, z = e[2] * cx + e[6] * cy + e[10] * cz + e[14];
        const rx = Math.abs(e[0]) * bx + Math.abs(e[4]) * by + Math.abs(e[8]) * bz, ry = Math.abs(e[1]) * bx + Math.abs(e[5]) * by + Math.abs(e[9]) * bz, rz = Math.abs(e[2]) * bx + Math.abs(e[6]) * by + Math.abs(e[10]) * bz;
        for (let k = Math.max(2, Math.floor((z - rz) * 2) - GZ); k <= Math.min(GD - 3, Math.floor((z + rz) * 2) - GZ); k++)
          for (let j = Math.max(0, Math.floor((y - ry) * 2)); j <= Math.min(GH - 3, Math.floor((y + ry) * 2)); j++)
            for (let i = Math.max(2, Math.floor((x - rx) * 2) - GX); i <= Math.min(GW - 3, Math.floor((x + rx) * 2) - GX); i++) {
              const a = (i + GX + 0.5) / 2 - x, b = (j + 0.5) / 2 - y, c = (k + GZ + 0.5) / 2 - z;
              if (Math.abs(e[0] * a + e[1] * b + e[2] * c) < bx && Math.abs(e[4] * a + e[5] * b + e[6] * c) < by && Math.abs(e[8] * a + e[9] * b + e[10] * c) < bz) this.put(i, j, k, 1);
            }
      }
      // Ile słońca (0..1) dochodzi do punktu. Im wyżej jest to, co rzuca cień, tym jego brzeg jest bardziej miękki.
      sun(x, y, z) {
        const { map, mw } = this, h = y - Y0, u = (x - this.kx * h - this.u0) * FINE, w = (z - this.kz * h - this.w0) * FINE, low = h * 2 + 1.2;
        const r = 0.9 + clamp((map[Math.floor(w) * mw + Math.floor(u)] - low) * 0.1, 0, 1.6), a = Math.floor(u - r), b = Math.floor(u + r), c = Math.floor(w - r) * mw, d = Math.floor(w + r) * mw;
        return ((map[c + a] > low ? 0 : 1) + (map[c + b] > low ? 0 : 1) + (map[d + a] > low ? 0 : 1) + (map[d + b] > low ? 0 : 1)) / 4;
      }
      // ile z czterech miejsc dokoła punktu jest zajętych; u, v = kierunki w płaszczyźnie ściany
      crowd(x, y, z, ux, uy, uz, vx, vy, vz) {
        let n = 0;
        for (let c = 0; c < 4; c++) {
          const a = c & 1 ? 0.3 : -0.3, b = c & 2 ? 0.3 : -0.3, i = Math.floor((x + ux * a + vx * b) * 2) - GX, j = Math.floor((y - Y0 + uy * a + vy * b) * 2), k = Math.floor((z + uz * a + vz * b) * 2) - GZ;
          if (i >= 0 && j >= 0 && k >= 0 && i < GW && j < GH && k < GD && this.cells[i + SY * j + SZ * k]) n++;
        }
        return n;
      }
    }
    // ścian odwróconych od wszystkich miejsc, z których patrzy kamera (eyes), nie budujemy
    const seen = (x, y, z, a, b, c) => { for (let i = 0; i < eyes.length; i++) if (faces(eyes[i], x, y, z, a, b, c)) return true; return false; };

    // pierwszy przebieg: rzeczy tylko zajmują miejsce w siatce światła
    class Marker {
      constructor(light) { this.light = light; this.m = null; }
      transform(m) { this.m = m || null; return this; }
      box(x0, y0, z0, x1, y1, z1) {                               // listwy, okna i inne drobiazgi nie rzucają cienia
        const a = x1 - x0, b = y1 - y0, c = z1 - z0;
        if (Math.min(a, b, c) > 0.2 && a * b * c > 0.1) this.light.block(this.m, x0, y0, z0, x1, y1, z1);
        return this;
      }
      card() { return this; }
      quad() { return this; }
    }

    // Drugi przebieg: Builder, który każdej ścianie dokłada słońce i ciemniejsze kąty, a duże ściany dzieli na
    // kawałki, żeby cień miał gdzie się zmieścić. Takich ścian bywa ponad 30 tysięcy, więc liczby idą od razu
    // do gotowych tablic, bez tysięcy małych list.
    class Lit extends VX.Builder {
      constructor(light, floor, quads) { super(); this.light = light; this.floor = floor; this.room = 0; this.grow(quads); }
      grow(quads) {
        const more = (old, each, Type = Float32Array) => { const fresh = new Type(quads * each); if (old) fresh.set(old); return fresh; };
        this.P = more(this.P, 12); this.N = more(this.N, 12); this.T = more(this.T, 8); this.C = more(this.C, 12); this.B = more(this.B, 16); this.I = more(this.I, 6, Uint32Array);
        this.room = quads * 4;
      }
      get triangles() { return this.n / 2; }
      // jeden róg ściany; shade = jasność barwnika
      corner(x, y, z, a, b, c, u, v, tint, shade, layer, ao, sun, wave) {
        const i = this.n++, p = i * 3, t = i * 2, q = i * 4, { P, N: M, T, C, B } = this;
        P[p] = x; P[p + 1] = y; P[p + 2] = z; M[p] = a; M[p + 1] = b; M[p + 2] = c; T[t] = u; T[t + 1] = v;
        C[p] = tint[0] * shade; C[p + 1] = tint[1] * shade; C[p + 2] = tint[2] * shade; B[q] = layer; B[q + 1] = ao; B[q + 2] = sun; B[q + 3] = wave;
      }
      // cztery ostatnie rogi tworzą ścianę; przekątna między ciemniejszymi, więc cień w rogu nie robi się "motylkiem"
      face() {
        const k = this.n - 4, b = k * 4, i = k / 4 * 6, { B, I } = this, turn = B[b + 1] * B[b + 2] + B[b + 9] * B[b + 10] > B[b + 5] * B[b + 6] + B[b + 13] * B[b + 14] ? 0 : 1;
        I[i] = k + turn; I[i + 1] = k + 1 + turn; I[i + 2] = k + 2 + turn; I[i + 3] = k + turn; I[i + 4] = k + 2 + turn; I[i + 5] = k + (3 + turn) % 4;
        if (this.n === this.room) this.grow(Math.ceil(this.room / 4 * 1.5));
      }
      quad(p, n, t, layer, { ao = ONES, wave = ZEROS, tint = ONES, sun = ONES } = {}) {
        const m = this.m && this.m.elements, { light } = this;
        let [a, b, c] = n;
        for (let i = 0; i < 4; i++) {
          const [x, y, z] = p[i];
          AT[i * 3] = m ? m[0] * x + m[4] * y + m[8] * z + m[12] : x; AT[i * 3 + 1] = m ? m[1] * x + m[5] * y + m[9] * z + m[13] : y; AT[i * 3 + 2] = m ? m[2] * x + m[6] * y + m[10] * z + m[14] : z;
        }
        if (m) [a, b, c] = [m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c];
        const [x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3] = AT;
        if (!seen(x0, y0, z0, a, b, c) && !seen(x2, y2, z2, a, b, c)) return this;
        if (sun[0] > 1) {                                            // świeci sam (glow): bez cieni i bez dzielenia
          for (let q = 0; q < 4; q++) this.corner(AT[q * 3], AT[q * 3 + 1], AT[q * 3 + 2], a, b, c, t[q][0], t[q][1], tint, 1, layer, ao[q], sun[q], wave[q]);
          this.face(); return this;
        }
        const hx = bent(x0, x1, x2, x3), hy = bent(y0, y1, y2, y3), hz = bent(z0, z1, z2, z3), hu = bent(t[0][0], t[1][0], t[2][0], t[3][0]), hv = bent(t[0][1], t[1][1], t[2][1], t[3][1]);
        const ax = x1 - x0 + hx / 2, ay = y1 - y0 + hy / 2, az = z1 - z0 + hz / 2, bx = x3 - x0 + hx / 2, by = y3 - y0 + hy / 2, bz = z3 - z0 + hz / 2;      // średnie długości przeciwległych boków
        const lu = Math.hypot(ax, ay, az), lv = Math.hypot(bx, by, bz), nu = lv > 0.3 ? Math.ceil(lu / 1.25) : 1, nv = lu > 0.3 ? Math.ceil(lv / 1.25) : 1;
        const ux = ax / lu, uy = ay / lu, uz = az / lu, vx = bx / lv, vy = by / lv, vz = bz / lv, sunny = a * light.dir[0] + b * light.dir[1] + c * light.dir[2] > 0;
        for (let j = 0, g = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, g += 8) {
          const s = i / nu, r = j / nv, k = s * r, x = x0 + (x1 - x0) * s + (x3 - x0) * r + hx * k, y = y0 + (y1 - y0) * s + (y3 - y0) * r + hy * k, z = z0 + (z1 - z0) * s + (z3 - z0) * r + hz * k, px = x + a * 0.36, py = y + b * 0.36, pz = z + c * 0.36;
          const crowd = light.crowd(px, py, pz, ux, uy, uz, vx, vy, vz), foot = b > 0.7 ? 1 : lerp(0.62, 1, clamp((y - this.floor(x, z)) / 0.8, 0, 1));      // przy ziemi ciemniej
          GRID[g] = x; GRID[g + 1] = y; GRID[g + 2] = z; GRID[g + 3] = t[0][0] + (t[1][0] - t[0][0]) * s + (t[3][0] - t[0][0]) * r + hu * k; GRID[g + 4] = t[0][1] + (t[1][1] - t[0][1]) * s + (t[3][1] - t[0][1]) * r + hv * k;
          GRID[g + 5] = lerp(lerp(ao[0], ao[1], s), lerp(ao[3], ao[2], s), r) * foot * RIM[crowd]; GRID[g + 6] = sunny ? light.sun(px, py, pz) : 1; GRID[g + 7] = crowd;
        }
        const w = (nu + 1) * 8;
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
          const k = j * w + i * 8;
          if (GRID[k + 7] + GRID[k + 15] + GRID[k + w + 7] + GRID[k + w + 15] === 16) continue;      // kawałek schowany w innej bryle
          for (let q = 0; q < 4; q++) { const g = k + (q === 1 || q === 2 ? 8 : 0) + (q > 1 ? w : 0); this.corner(GRID[g], GRID[g + 1], GRID[g + 2], a, b, c, GRID[g + 3], GRID[g + 4], tint, 1, layer, GRID[g + 5], GRID[g + 6], wave[q]); }
          this.face();
        }
        return this;
      }
      geometry() {
        const g = new THREE.BufferGeometry(), n = this.n, add = (name, array, each) => g.setAttribute(name, new THREE.BufferAttribute(array.slice(0, n * each), each));
        add("position", this.P, 3); add("normal", this.N, 3); add("uv", this.T, 2); add("color", this.C, 3); add("block", this.B, 4);
        const index = this.I.subarray(0, n / 4 * 6);
        g.setIndex(new THREE.BufferAttribute(n > 65535 ? index.slice() : new Uint16Array(index), 1));
        return g;
      }
    }

    // ---------- rośliny z komórek co pół klocka (big = co cały klocek, dla dalekiego lasu) ----------
    // pięć ścian komórki (tylnej nie widać): normalna i cztery rogi: położenie 0/1, krok do sąsiadów wzdłuż u i v, osie obrazka
    const LEAF_FACES = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]].map(([n, u, v]) => {
      const step = (d) => d[0] + d[1] * SY + d[2] * SZ;
      return { n, step: step(n), su: step(u), sv: step(v), u, v, corners: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([cu, cv]) => ({ cu, cv, at: [0, 1, 2].map((d) => (n[d] + 1 + u[d] * (cu * 2 - 1) + v[d] * (cv * 2 - 1)) / 2), su: step(u) * (cu * 2 - 1), sv: step(v) * (cv * 2 - 1) })) };
    });
    class Greenery {
      constructor(light) { this.light = light; this.list = []; }
      // Nowa roślina albo jedna kępa korony: obrazki liści, barwnik, środek i promień, od których zaokrągla się
      // światło, oraz crown = [dół, góra] całej korony: im niżej, tym ciemniej.
      plant(names, { tint = ONES, center = null, size = 3, crown = null, big = false } = {}) {
        const g = { id: this.list.length + 2, layers: names.map(VX.tex.layer), tint, center, size, crown, big, cells: [] };
        if (g.id > 255) throw new Error("VX: za dużo roślin na jedną siatkę");
        this.list.push(g);
        return g;
      }
      put(g, i, j, k) {
        if (i < 4 || j < 2 || k < 4 || i > GW - 6 || j > GH - 6 || k > GD - 6) return;
        let a = -1;
        if (!g.big) a = this.light.put(i, j, k, g.id);
        else for (let c = 0; c < 8; c++) { const b = this.light.put(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2), g.id); if (b >= 0) a = i + SY * j + SZ * k; }
        if (a >= 0) g.cells.push(a);
      }
      // pojedynczy klocek liści; miejsce w połówkach klocka: zajmuje [i/2, (i+1)/2] itd.
      leaf(g, i, j, k) { this.put(g, i - GX, j - Y0 * 2, k - GZ); }
      // owalna kępa liści; rough = jak bardzo postrzępiony brzeg
      ball(g, x, y, z, rx, ry, rz, rough = 0.5) {
        const w = g.big ? 2 : 1, from = (v) => Math.floor(v / w) * w, near = 1 - rough / 2, far = 1 + rough / 2;
        for (let k = from(Math.floor((z - rz) * 2) - GZ), k1 = Math.floor((z + rz) * 2) - GZ; k <= k1; k += w) {
          const c = ((k + GZ + w / 2) / 2 - z) / rz;
          for (let j = Math.max(0, from(Math.floor((y - Y0 - ry) * 2))), j1 = Math.floor((y - Y0 + ry) * 2); j <= j1; j += w) {
            const b = ((j + w / 2) / 2 + Y0 - y) / ry, d = b * b + c * c;
            if (d >= far) continue;
            for (let i = from(Math.floor((x - rx) * 2) - GX), i1 = Math.floor((x + rx) * 2) - GX; i <= i1; i += w) {
              const a = ((i + GX + w / 2) / 2 - x) / rx, e = a * a + d;
              if (e < near || e < far && e + (hash(i, j, k, g.id) - 0.5) * rough < 1) this.put(g, i, j, k);
            }
          }
        }
      }
      // pojedynczy pionowy sznurek liści od góry y w dół
      strand(g, x, y, z, length) { const i = Math.floor(x * 2) - GX, k = Math.floor(z * 2) - GZ; for (let j = Math.floor((y - Y0) * 2); j >= (y - Y0 - length) * 2; j--) this.put(g, i, j, k); }
      // widoczne ściany wszystkich roślin
      build(b) {
        const { light } = this, { cells } = light, large = new Uint8Array(256), IN = 0.3 / N;
        for (const g of this.list) if (g.big) large[g.id] = 1;
        for (const g of this.list) {
          const w = g.big ? 2 : 1, s = w / 2, [cx, cy, cz] = g.center || ZEROS, round = g.center ? 1.05 / g.size : 0;
          for (const a of g.cells) {
            // o włos obok siatki, na której stoi grunt i inne rzeczy: wspólna płaszczyzna by migotała
            const k = Math.floor(a / SZ), j = Math.floor((a - k * SZ) / SY), i = a % SY, x = (i + GX) / 2 + 0.011, y = j / 2 + Y0 + 0.013, z = (k + GZ) / 2 + 0.017;
            const layer = g.layers[Math.floor(hash(i >> 1, j >> 1, k >> 1, g.id) * g.layers.length)], shade = g.crown ? lerp(0.68, 1.16, clamp((y + s / 2 - g.crown[0]) / (g.crown[1] - g.crown[0]), 0, 1)) : 1;
            for (let f = 0; f < 5; f++) {
              const F = LEAF_FACES[f], [n0, n1, n2] = F.n, front = a + F.step * w;
              if (g.big ? large[cells[front]] : cells[front]) continue;
              if (!seen(x + s * (n0 + 1) / 2, y + s * (n1 + 1) / 2, z + s * (n2 + 1) / 2, n0, n1, n2)) continue;
              // im więcej liści przed ścianą, tym głębsza szczelina między kępami i tym mniej w niej światła
              const o = front + F.step * w, du = F.su * 2 * w, dv = F.sv * 2 * w;
              const deep = 1 - ((cells[o] ? 2 : 0) + (cells[o + du] ? 1 : 0) + (cells[o - du] ? 1 : 0) + (cells[o + dv] ? 1 : 0) + (cells[o - dv] ? 1 : 0)) * 0.09;
              // światło układa się na całej kępie jak na bryle, a nie osobno na każdym klocku
              const nx = n0 + (x + s / 2 - cx) * round, ny = n1 + 0.25 + (y + s / 2 - cy) * round * 0.8, nz = n2 + (z + s / 2 - cz) * round, l = 1 / Math.hypot(nx, ny, nz);
              const ku = g.big ? 0 : F.u[0] ? i & 1 : F.u[2] > 0 ? k & 1 : 1 - (k & 1), kv = g.big ? 0 : F.v[1] ? j & 1 : F.v[2] < 0 ? 1 - (k & 1) : k & 1;
              for (let q = 0; q < 4; q++) {
                const c = F.corners[q], e1 = cells[front + c.su * w] ? 1 : 0, e2 = cells[front + c.sv * w] ? 1 : 0, e3 = cells[front + c.su * w + c.sv * w] ? 1 : 0;
                const px = x + c.at[0] * s, py = y + c.at[1] * s, pz = z + c.at[2] * s;
                b.corner(px, py, pz, nx * l, ny * l, nz * l, (ku + c.cu) * s + (c.cu ? -IN : IN), (kv + c.cv) * s + (c.cv ? -IN : IN), g.tint, shade * deep, layer, LEAF_AO[e1 && e2 ? 0 : 3 - e1 - e2 - e3], light.sun(px, py, pz), 0);
              }
              b.face();
            }
          }
        }
      }
    }

    // ---------- rzeczy ----------
    // s = pełne bryły, l = obrazki z przezroczystością (kołysze je wiatr), g = liście. Rzecz rysuje się wokół (0, 0, 0) = środek
    // jej podstawy, przodem do widza; at() stawia ją na gruncie, obróconą o yaw.
    class Kit {
      constructor(s, l, g, floor) { this.s = s; this.l = l; this.g = g; this.floor = floor; }
      at(x, z, yaw, draw) { return this.with(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, this.floor(x, z), z), draw); }
      // część rzeczy przesunięta i obrócona względem całości, np. ukośna belka
      part(x, y, z, rx, ry, rz, draw) {
        const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
        return this.with(this.s.m ? m.premultiply(this.s.m) : m, draw);
      }
      with(m, draw) {
        const before = this.s.m;
        this.s.transform(m); this.l.transform(m); draw(this, this.s, this.l);
        this.s.transform(before); this.l.transform(before);
        return this;
      }
    }

    // ---------- stopniowany grunt ----------
    // Grunt z kolumn 1 × 1: komórka a = k * WIDE + i zajmuje [X0 + i, X0 + i + 1] × [Z0 + k - 0.5, Z0 + k + 0.5]; skrajne rzędy
    // tablicy są puste. heights[a] = wierzch; look(a, x, z) = null (nic) albo wygląd komórki:
    //   { top: [numery warstw], side: [numery], deep: numer (bok głębiej niż klocek), tint: [r, g, b], turf, raise, fixed }
    //   turf = niski stopień jest porośnięty jak wierzch, raise = to łan stojący nad gruntem, fixed = wierzch się nie obraca
    // each(a, i, k, x, y, z, sunny, look, tint) po każdej komórce: rośliny i drobiazgi (sunny = ile słońca na wierzchu)
    function terraces(b, light, { heights, look: lookAt, each = null }) {
      const IN = 0.3 / N, SOFT = [0, 0.7, 0.7], STEEP = [0, 0.45, 0.9], WEST = [-0.8, 0.6, 0], EAST = [0.8, 0.6, 0], LOW_WEST = [-0.3, 0.95, 0], LOW_EAST = [0.3, 0.95, 0], UP = [0, 1, 0];
      const left = Math.min(...eyes.map((e) => e[0])), right = Math.max(...eyes.map((e) => e[1]));
      // słońce w rogach komórek, liczone raz
      const wide = WIDE + 1, suns = new Float32Array(wide * (DEEP + 1)).fill(-1);
      const sunAt = (i, k, y) => { const a = k * wide + i; return suns[a] >= 0 ? suns[a] : (suns[a] = light.sun(X0 + i, y + 0.36, Z0 + k - 0.5)); };
      const up = (h, y) => clamp((h - y) / 0.75, 0, 1);
      const tint = [1, 1, 1];
      // bok komórki od low do y, w kawałkach po klocku; (ax, az)-(bx, bz) = jego dolna krawędź widziana od zewnątrz
      const wall = (low, y, ax, az, bx, bz, n, skin, deep, pick) => {
        for (let top = y, first = true; top > low + 1e-3; top -= 1, first = false) {
          const base = Math.max(low, top - 1), v = 1 - (top - base), foot = base - Y0 < 0.6 ? 0.7 : y - low < 0.6 ? 0.9 : 0.8, layer = first ? skin[Math.floor(pick * skin.length)] : deep;
          b.corner(ax, base, az, n[0], n[1], n[2], IN, v + IN, tint, 1, layer, foot, 1, 0); b.corner(bx, base, bz, n[0], n[1], n[2], 1 - IN, v + IN, tint, 1, layer, foot, 1, 0);
          b.corner(bx, top, bz, n[0], n[1], n[2], 1 - IN, 1 - IN, tint, 1, layer, 1, 1, 0); b.corner(ax, top, az, n[0], n[1], n[2], IN, 1 - IN, tint, 1, layer, 1, 1, 0);
          b.face();
        }
      };
      for (let k = 1; k < DEEP - 1; k++) for (let i = 1; i < WIDE - 1; i++) {
        const a = k * WIDE + i, x = X0 + i, z = Z0 + k, look = lookAt(a, x, z);
        if (!look) continue;
        const y = heights[a], base = look.tint || ONES, tone = 0.95 + (noise(x * 0.13, z * 0.21, 9) - 0.5) * 0.18, deep = look.deep === undefined ? look.side[0] : look.deep;
        tint[0] = base[0] * tone; tint[1] = base[1] * tone; tint[2] = base[2] * tone;
        // wierzch: rogi przy wyższych komórkach i przy ścianach rzeczy są ciemniejsze
        const turn = look.fixed || look.raise ? 0 : Math.floor(hash(x, z, 7) * 4), layer = look.top[Math.floor(hash(x, z, 8) * look.top.length)];
        let sunny = 0;
        for (let q = 0; q < 4; q++) {
          const ci = q === 1 || q === 2 ? 1 : 0, ck = q < 2 ? 1 : 0, si = ci ? 1 : -1, sk = ck ? WIDE : -WIDE, uv = (q + turn) % 4, sun = sunAt(i + ci, k + ck, y);
          const ao = (1 - 0.17 * (up(heights[a + si], y) + up(heights[a + sk], y) + up(heights[a + si + sk], y))) * RIM[light.crowd(x + ci, y + 0.36, z + ck - 0.5, 1, 0, 0, 0, 0, 1)];
          sunny += sun / 4;
          b.corner(x + ci, y, z + ck - 0.5, UP[0], UP[1], UP[2], uv === 1 || uv === 2 ? 1 - IN : IN, uv > 1 ? 1 - IN : IN, tint, 1, layer, ao, sun, 0);
        }
        b.face();
        // boki tam, gdzie sąsiad jest niżej; stopnie darni świecą prawie jak jej wierzch, więc stok wygląda łagodnie
        const front = heights[a + WIDE], west = heights[a - 1], east = heights[a + 1], pick = hash(x, z, 3), gentle = (low) => look.turf && y - low < 0.6, skin = (low) => (gentle(low) ? look.top : look.side);
        if (front < y) wall(front, y, x, z + 0.5, x + 1, z + 0.5, look.turf || look.raise ? SOFT : STEEP, skin(front), deep, pick);
        if (west < y && x > left) wall(west, y, x, z - 0.5, x, z + 0.5, gentle(west) ? LOW_WEST : WEST, skin(west), deep, pick);
        if (east < y && x + 1 < right) wall(east, y, x + 1, z + 0.5, x + 1, z - 0.5, gentle(east) ? LOW_EAST : EAST, skin(east), deep, pick);
        if (each) each(a, i, k, x, y, z, sunny, look, tint);
      }
    }

    // ---------- całość ----------
    const NONE = { plant() {}, ball() {}, leaf() {}, strand() {} };
    function build(env, { floor = () => Y0, ground = null, draw = () => {}, quads = [8000, 2000] } = {}) {
      const light = new Light(env.sunDir), green = new Greenery(light), marker = new Marker(light);
      if (!eyes) eyes = [VX.eyes(env.world)];
      draw(new Kit(marker, marker, green, floor));
      const solid = new Lit(light, floor, quads[0]), leafy = new Lit(light, floor, quads[1]);
      if (ground) ground(solid, leafy, light);
      draw(new Kit(solid, leafy, NONE, floor));
      green.build(solid);
      return { solid, leafy, light };
    }
    return { WIDE, DEEP, build, terraces, seen };
  };
})();
