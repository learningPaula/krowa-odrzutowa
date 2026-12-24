// ==========================================================================
//  Kształty, których nie da się ładnie złożyć z jednego pudełka: walce, kopuły, skały, pagórki, ściany z wielkim obrazem.
//  Używaj w draw(k) scenografii (kit.js), w gałęziach bramy i kolców albo z dowolnym VX.Builder; miary w klockach.
//
//  VX.shapes.round(b, x, z, r, y0, y1, skóra, { deep, under, ...opcje })      okrągła warstwa: trzy klocki na krzyż; deep = spłaszczenie
//                                                 w głąb (1 = koło), under = widać ją od spodu
//  VX.shapes.drum(b, oś, u, v, r, od, do, skóra, opcje)      walec ze schodków leżący wzdłuż osi "x", "y" albo "z"; (u, v) = jego miejsce w dwóch
//                                                 pozostałych kierunkach, po kolei x, y, z. VX.shapes.CROSS = jego schodki
//  VX.shapes.laid(skóra, i, k)                    obrazek dla klocka o połówkach i × k: na klockach złożonych na krzyż leży tak samo, więc
//                                                 ich wspólny wierzch nie miga
//  VX.shapes.clad(b, x0, y0, z0, x1, y1, z1, rzędy, { tint, ao, top })      pudełko wyłożone obrazem na kilka klocków (nazwy z VX.tex.mural)
//  VX.shapes.poster(b, x0, y0, x1, y1, z, rzędy, ox, oy, opcje)      sama ściana zwrócona do widza; (ox, oy) = lewy dolny róg obrazu
//
//  const carve = VX.shapes.sculptor(env);         rzeźbiarz: bryła ze słupków, schodkowa na brzegu, a oświetlona okrągło
//  carve(k, [x, y, z], [nx, ny, nz], s, h, range, { skins, skin, round, tint, mark, plain })      wołaj w draw(k), zawsze w tej samej kolejności:
//    nx × nz słupków s × s w ny krokach po h, od lewego dolnego tylnego rogu (x, y, z)
//    range(x, z)          [dół, góra] słupka albo null = pusto; liczone raz, choć draw jest wołane dwa razy
//    round(x, y, z)       w którą stronę patrzy powierzchnia w tym punkcie (wektor "na zewnątrz"): od niej zależy światło
//    skins, skin(id, x, y, z)      [{ tiles: [numery warstw], glow }] i który z nich ma ściana id ("top", "front"...); bez skin: pierwszy
//    tint(x, y, z)        barwnik; mark = false: nie rzuca cienia; plain = daleka rzecz: nie liczy się cienia na niej, więc ma mało ścian
// ==========================================================================
"use strict";
(() => {
  const PX = 1 / VX.TEXELS, { hash } = VX, IN = 0.3 * PX;
  const axis = (v) => v[0] ? 0 : v[1] ? 1 : 2, CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]], ONES = [1, 1, 1, 1], STEP = [0.8, 0.8, 1, 1];
  const PLAIN = [1.001, 1.001, 1.001, 1.001];                      // słońce ledwie ponad 1: kit.js nie dzieli takiej ściany na kawałki po cień
  const SEEN = VX.FACES.filter(({ id }) => id !== "back" && id !== "bottom"), NOTHING = { all: null };

  const laid = (skin, i, k) => ({ all: [skin, 0.5 - i, 0], top: [skin, 0.5 - i, 0.5 - k], bottom: [skin, 0.5 - i, 0.5 - k] });
  function round(b, x, z, r, y0, y1, skin, { deep = 1, under = false, ...o } = {}) {
    const shut = under ? { back: null } : { back: null, bottom: null };
    for (const [i, k] of [[1, 0.45], [0.8, 0.8], [0.45, 1]]) b.box(x - r * i, y0, z - r * k * deep, x + r * i, y1, z + r * k * deep, { ...laid(skin, r * i, r * k * deep), ...shut }, o);
  }
  // Cztery pudełka na krzyż: ich połówki w promieniach. Każde kończy się o włos wcześniej niż poprzednie, żeby dwie ściany nie leżały w jednej płaszczyźnie.
  const CROSS = [[0.87, 0.62], [0.62, 0.87], [1, 0.38], [0.38, 1]];
  function drum(b, way, u, v, r, from, to, skin, o) {
    CROSS.forEach(([p, q], i) => {
      const a = r * p, c = r * q, f = from + i * 0.006, t = to - i * 0.006;
      if (way === "y") b.box(u - a, f, v - c, u + a, t, v + c, skin, o); else if (way === "x") b.box(f, u - a, v - c, t, u + a, v + c, skin, o); else b.box(u - a, v - c, f, u + a, v + c, t, skin, o);
    });
  }

  function clad(b, x0, y0, z0, x1, y1, z1, names, { tint, ao = [1, 1], top = names } = {}) {
    b.box(x0, y0, z0, x1, y1, z1, NOTHING);                        // zajmuje miejsce w siatce światła
    const lo = [x0, y0, z0], hi = [x1, y1, z1], size = (a) => Math.abs(a[0] * (x1 - x0) + a[1] * (y1 - y0) + a[2] * (z1 - z0));
    for (const { id, n, u, v } of SEEN) {
      const W = size(u), H = size(v), list = id === "top" ? top : names;
      // a w prawo, c w dół od lewego górnego rogu ściany
      const point = (a, c) => [0, 1, 2].map((k) => n[k] ? (n[k] > 0 ? hi[k] : lo[k]) : u[k] ? (u[k] > 0 ? lo[k] + a : hi[k] - a) : v[k] > 0 ? hi[k] - c : lo[k] + c);
      for (let j = 0; j < H - 1e-6; j++) for (let i = 0; i < W - 1e-6; i++) {
        const a = Math.min(W, i + 1), c = Math.min(H, j + 1), dim = (y) => id === "top" ? 1 : ao[0] + (ao[1] - ao[0]) * y / H;
        b.quad([point(i, c), point(a, c), point(a, j), point(i, j)], n, [[0, 1 - c + j], [a - i, 1 - c + j], [a - i, 1], [0, 1]], VX.tex.layer(list[j % list.length][i % list[0].length]), { tint, ao: [dim(c), dim(c), dim(j), dim(j)] });
      }
    }
  }
  function poster(b, x0, y0, x1, y1, z, names, ox, oy, o) {
    const rows = names.length, wide = names[0].length;
    for (let j = Math.floor(y0 - oy); j < y1 - oy; j++) for (let i = Math.floor(x0 - ox); i < x1 - ox; i++) {
      const a = Math.max(x0, ox + i), c = Math.min(x1, ox + i + 1), d = Math.max(y0, oy + j), e = Math.min(y1, oy + j + 1), u = a - ox - i, v = d - oy - j;
      const layer = VX.tex.layer(names[rows - 1 - (j % rows + rows) % rows][(i % wide + wide) % wide]);
      if (c - a > 1e-3 && e - d > 1e-3) b.quad([[a, d, z], [c, d, z], [c, e, z], [a, e, z]], [0, 0, 1], [[u, v], [u + c - a, v], [u + c - a, v + e - d], [u, v + e - d]], layer, o);
    }
  }

  // ---------- rzeźbiarz ----------
  const SIDES = VX.FACES.filter(({ id }) => id !== "back").map(({ id, n, u, v }) => ({ id, n, a: axis(n), b: axis(u), c: axis(v), out: n[axis(n)] > 0, ub: u[axis(u)] > 0, vc: v[axis(v)] > 0 }));
  // Sąsiednie ściany o tej samej skórze łączą się w jedną, a obrazek powtarza się na niej co klocek.
  function sculptor(env) {
    const [x0, x1, y0, y1, z0, z1] = VX.eyes(env.world), low = [x0, y0, z0], high = [x1, y1, z1];      // skąd patrzy kamera
    const made = [], mid = [0, 0, 0]; let turn = 0, marking = true;
    // ścian są dziesiątki tysięcy, a quad od razu przepisuje liczby do siebie, więc wszystkie używają tych samych tablic
    const pts = CORNERS.map(() => [0, 0, 0]), uv = CORNERS.map(() => [0, 0]), lean = [0, 0, 0], light = { ao: ONES, sun: ONES, tint: ONES };
    return function carve(k, from, size, s, h, range, { skins, skin = null, round, tint = null, mark = true, plain = false }) {
      const first = !(k.s instanceof VX.Builder), [nx, ny, nz] = size, W = nx + 2, A = W * (ny + 2), step = [s, h, s], jump = [1, W, A], home = 1 + W + A;
      if (first !== marking) { marking = first; turn = 0; }
      const id = turn++;
      if (first) {
        const G = made[id] = new Uint8Array(A * (nz + 2));
        for (let q = 0; q < nz; q++) {
          let a = 0, b = 0, c = 0;                                 // ciąg jednakowych słupków w rzędzie to jedno pudełko w siatce światła
          for (let i = 0; i <= nx; i++) {
            const r = i < nx ? range(from[0] + (i + 0.5) * s, from[2] + (q + 0.5) * s) : null;
            const j0 = r ? Math.max(0, Math.round((r[0] - from[1]) / h)) : 0, j1 = r ? Math.min(ny, Math.round((r[1] - from[1]) / h)) : 0;
            for (let j = j0, o = home + i + W * j0 + A * q; j < j1; j++, o += W) G[o] = 1;
            if (j0 === b && j1 === c) continue;
            if (mark && c > b) k.s.box(from[0] + a * s, from[1] + b * h, from[2] + q * s, from[0] + i * s, from[1] + c * h, from[2] + (q + 1) * s);
            a = i; b = j0; c = j1;
          }
        }
        return;
      }
      const G = made[id];
      for (const { id, n, a, b, c, out, ub, vc } of SIDES) {
        const nb = size[b], nc = size[c], ids = new Uint8Array(nb * nc), ahead = out ? jump[a] : -jump[a], ao = b !== 1 && c === 1 ? STEP : ONES;
        for (let q = 0; q < size[a]; q++) {
          const plane = from[a] + (out ? q + 1 : q) * step[a]; let any = false;
          if (out ? high[a] <= plane : low[a] >= plane) continue;      // ta ściana jest zawsze odwrócona od kamery
          for (let v = 0, o = 0; v < nc; v++) for (let u = 0, g = home + q * jump[a] + v * jump[c]; u < nb; u++, o++, g += jump[b]) {
            if (!G[g] || G[g + ahead]) { ids[o] = 0; continue; }
            any = true; ids[o] = 1;
            if (skin) { mid[a] = plane; mid[b] = from[b] + (u + 0.5) * step[b]; mid[c] = from[c] + (v + 0.5) * step[c]; ids[o] += skin(id, mid[0], mid[1], mid[2]); }
          }
          if (!any) continue;
          for (let v = 0; v < nc; v++) for (let u = 0; u < nb; u++) {
            const look = ids[v * nb + u]; if (!look) continue;
            let u1 = u + 1, v1 = v + 1; while (u1 < nb && ids[v * nb + u1] === look) u1++;
            grow: for (; v1 < nc; v1++) for (let i = u; i < u1; i++) if (ids[v1 * nb + i] !== look) break grow;
            for (let j = v; j < v1; j++) ids.fill(0, j * nb + u, j * nb + u1);
            const b0 = from[b] + u * step[b], b1 = from[b] + u1 * step[b], c0 = from[c] + v * step[c], c1 = from[c] + v1 * step[c];
            mid[a] = plane; mid[b] = (b0 + b1) / 2; mid[c] = (c0 + c1) / 2;
            const { tiles, glow = 0 } = skins[look - 1], tile = tiles[Math.floor(hash(Math.floor(mid[0]), Math.floor(mid[1]), Math.floor(mid[2]), 6) * tiles.length)], r = round(mid[0], mid[1], mid[2]);
            for (let i = 0; i < 4; i++) {
              const [cu, cv] = CORNERS[i], p = pts[i]; p[a] = plane; p[b] = cu > 0 === ub ? b1 : b0; p[c] = cv > 0 === vc ? c1 : c0;
              uv[i][0] = (ub ? p[b] : -p[b]) + (cu ? -IN : IN); uv[i][1] = (vc ? p[c] : -p[c]) + (cv ? -IN : IN);
            }
            const e0 = n[0] * 0.5 + r[0], e1 = n[1] * 0.5 + r[1], e2 = n[2] * 0.5 + r[2], l = 1 / Math.sqrt(e0 * e0 + e1 * e1 + e2 * e2);
            lean[0] = e0 * l; lean[1] = e1 * l; lean[2] = e2 * l;
            light.ao = ao; light.sun = glow ? [1 + glow, 1 + glow, 1 + glow, 1 + glow] : plain ? PLAIN : ONES; light.tint = tint ? tint(mid[0], mid[1], mid[2]) : ONES;
            k.s.quad(pts, lean, uv, tile, light);
          }
        }
      }
    };
  }

  VX.shapes = { round, drum, laid, clad, poster, sculptor, CROSS };
})();
