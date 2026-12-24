// ==========================================================================
//  Klocki → siatka trójkątów.
//  VX.Volume  = przestrzeń klocków: set / get / fill, klucz to liczby całkowite (x, y, z).
//               Klocek (x, y, z) zajmuje [x, x+1] × [y, y+1] × [z-0.5, z+0.5].
//  VX.Builder = zbiera ściany klocków, prostopadłościany i płaskie obrazki do jednej BufferGeometry.
//
//  Wierzchołek: position, normal, uv (1 jednostka = 1 kafel tekstury), color (barwnik, liniowo)
//  oraz block = (warstwa tekstury, światło otoczenia 0..1, słońce 0..1, kołysanie na wietrze 0..1).
//  Słońce powyżej 1 = powierzchnia świeci własną barwą (glow = 0..1 w box, card i rodzaju klocka); patrz textures.js.
// ==========================================================================
"use strict";
(() => {
  // sześć ścian: normalna, a potem osie u (w prawo) i v (w górę) widziane od zewnątrz
  const FACES = [
    { id: "right",  n: [1, 0, 0],  u: [0, 0, -1], v: [0, 1, 0] },
    { id: "left",   n: [-1, 0, 0], u: [0, 0, 1],  v: [0, 1, 0] },
    { id: "top",    n: [0, 1, 0],  u: [1, 0, 0],  v: [0, 0, -1] },
    { id: "bottom", n: [0, -1, 0], u: [1, 0, 0],  v: [0, 0, 1] },
    { id: "front",  n: [0, 0, 1],  u: [1, 0, 0],  v: [0, 1, 0] },
    { id: "back",   n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  ];
  const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];            // kolejność wierzchołków w osiach (u, v)
  const IN = 0.3 / VX.TEXELS;                                  // uv ściany klocka odsunięte od brzegu kafla: wygładzanie
  const FACE_UV = CORNERS.map((c) => c.map((v) => v ? 1 - IN : IN));    // nie sięga po piksele z przeciwnej krawędzi
  const AO = [0.36, 0.6, 0.82, 1];                             // jasność rogu przy 3, 2, 1, 0 zasłaniających sąsiadach

  // ---------- przestrzeń klocków ----------
  class Volume {
    constructor() { this.cells = new Map(); }
    static key(x, y, z) { return (x + 2048) + (y + 512) * 4096 + (z + 2048) * 4194304; }
    static at(key) { return [key % 4096 - 2048, Math.floor(key / 4096) % 1024 - 512, Math.floor(key / 4194304) - 2048]; }
    get(x, y, z) { return this.cells.get(Volume.key(x, y, z)) || null; }
    set(x, y, z, kind) {
      const k = Volume.key(x, y, z);
      if (kind) this.cells.set(k, kind); else this.cells.delete(k);
      return this;
    }
    // prostopadłościan od (x0, y0, z0) do (x1, y1, z1) włącznie; kind: nazwa, null albo funkcja (x, y, z)
    fill(x0, y0, z0, x1, y1, z1, kind) {
      const f = typeof kind === "function" ? kind : () => kind;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, z, f(x, y, z));
      return this;
    }
    get size() { return this.cells.size; }
  }

  // ---------- budowniczy siatki ----------
  class Builder {
    constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.blk = []; this.idx = []; this.n = 0; this.m = null; }

    // macierz dla kolejnych box() i card() (THREE.Matrix4 albo null)
    transform(m) { this.m = m || null; return this; }

    // czworokąt: p = 4 punkty [x, y, z] (lewy dół, prawy dół, prawa góra, lewa góra), t = 4 pary uv
    quad(p, n, t, layer, { ao = [1, 1, 1, 1], sun = [1, 1, 1, 1], wave = [0, 0, 0, 0], tint = [1, 1, 1] } = {}) {
      const m = this.m && this.m.elements;
      for (let i = 0; i < 4; i++) {
        let [x, y, z] = p[i], [a, b, c] = n;
        if (m) {
          [x, y, z] = [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
          [a, b, c] = [m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c];
          const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
        }
        this.pos.push(x, y, z); this.nor.push(a, b, c); this.uv.push(t[i][0], t[i][1]);
        this.col.push(tint[0], tint[1], tint[2]);
        this.blk.push(layer, ao[i], sun[i], wave[i]);
      }
      const k = this.n;
      // przekątna między ciemniejszymi rogami: cień w rogu nie robi się "motylkiem"
      if (ao[0] * sun[0] + ao[2] * sun[2] > ao[1] * sun[1] + ao[3] * sun[3]) this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      else this.idx.push(k + 1, k + 2, k + 3, k + 1, k + 3, k);
      this.n += 4;
      return this;
    }

    // Widoczne ściany klocków z przestrzeni.
    //   back / bottom: czy budować ściany tylne i dolne (kamera nigdy nie patrzy od tyłu)
    //   only(x, y, z): które klocki budować (reszta tylko zasłania i przyciemnia)
    //   sun: kierunek DO słońca [x, y, z] = policz cienie na stałe (dla tła, którego nie obejmuje cień na żywo)
    volume(vol, { back = false, bottom = true, only = null, sun = null, tint = null } = {}) {
      const open = (x, y, z) => { const k = vol.get(x, y, z); return !k || VX.kinds[k].open; };
      const dark = (x, y, z) => { const k = vol.get(x, y, z); return k && !VX.kinds[k].thin ? 1 : 0; };
      const lit = sun ? sunlight(vol, sun) : null;
      for (const [key, name] of vol.cells) {
        const [x, y, z] = Volume.at(key);
        if (only && !only(x, y, z)) continue;
        const kind = VX.kinds[name];
        if (!kind) throw new Error("VX: nieznany rodzaj klocka " + name);
        const color = tint ? tint(x, y, z, name) : kind.tint ? kind.tint(x, y, z) : [1, 1, 1];
        for (let f = 0; f < 6; f++) {
          if ((f === 5 && !back) || (f === 3 && !bottom)) continue;
          const { id, n, u, v } = FACES[f];
          const nx = x + n[0], ny = y + n[1], nz = z + n[2];
          if (!open(nx, ny, nz) || vol.get(nx, ny, nz) === name && kind.open) continue;
          const layer = VX.tex.pick(kind, id, x, y, z, vol);
          if (layer < 0) continue;
          const p = [], ao = [], s = [], glow = kind.glow ? typeof kind.glow === "function" ? kind.glow(x, y, z, id) : kind.glow : 0;
          for (const [cu, cv] of CORNERS) {
            // środek klocka to (x+0.5, y+0.5, z); róg ściany = środek + n/2 ± u/2 ± v/2
            const du = cu - 0.5, dv = cv - 0.5, a = cu * 2 - 1, b = cv * 2 - 1;
            p.push([x + 0.5 + n[0] / 2 + u[0] * du + v[0] * dv, y + 0.5 + n[1] / 2 + u[1] * du + v[1] * dv, z + n[2] / 2 + u[2] * du + v[2] * dv]);
            const s1 = dark(nx + u[0] * a, ny + u[1] * a, nz + u[2] * a), s2 = dark(nx + v[0] * b, ny + v[1] * b, nz + v[2] * b);
            const s3 = dark(nx + u[0] * a + v[0] * b, ny + u[1] * a + v[1] * b, nz + u[2] * a + v[2] * b);
            ao.push(AO[s1 && s2 ? 0 : 3 - s1 - s2 - s3]);
            s.push(glow ? 1 + glow : lit ? lit(p[p.length - 1], n) : 1);
          }
          // wierzch obrócony o wielokrotność 90°, żeby wzór trawy się nie powtarzał
          const turn = id === "top" && kind.turn !== false ? Math.floor(VX.hash(x, y, z, 7) * 4) : 0;
          const t = FACE_UV.map((_, i) => FACE_UV[(i + turn) % 4]);
          this.quad(p, n, t, layer, { ao, sun: s, tint: color });
        }
      }
      return this;
    }

    // Prostopadłościan od (x0, y0, z0) do (x1, y1, z1) w jednostkach świata (nie klocków).
    //   skin: nazwa tekstury albo { top, bottom, left, right, front, back, all }; null = bez tej ściany;
    //         wartość ściany: "nazwa" albo ["nazwa", u, v] z przesunięciem w teksturze (w jednostkach)
    //   ao: [góra, dół] jasność w świetle otoczenia (ciemniej przy ziemi); tint: barwnik liniowo; glow: 0..1 świeci sam
    box(x0, y0, z0, x1, y1, z1, skin, { ao = [1, 1], tint, wave = 0, sun = 1, glow = 0, fit = false } = {}) {
      if (glow) sun = 1 + glow;
      const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h = [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2];
      for (const { id, n, u, v } of FACES) {
        const s = typeof skin === "string" ? skin : skin[id] !== undefined ? skin[id] : skin.all;
        if (!s) continue;
        const [name, ou, ov] = Array.isArray(s) ? s : [s, 0, 0];
        const hu = Math.abs(u[0] * h[0] + u[1] * h[1] + u[2] * h[2]), hv = Math.abs(v[0] * h[0] + v[1] * h[1] + v[2] * h[2]);
        const p = [], t = [], shade = [], wv = [];
        for (const [cu, cv] of CORNERS) {
          const a = (cu * 2 - 1) * hu, b = (cv * 2 - 1) * hv, q = [0, 1, 2].map((i) => c[i] + n[i] * h[i] + u[i] * a + v[i] * b);
          p.push(q);
          t.push(fit ? [cu, cv] : [ou + cu * hu * 2, ov + cv * hv * 2]);
          const k = h[1] ? (q[1] - y0) / (y1 - y0) : 1;
          shade.push(ao[1] + (ao[0] - ao[1]) * k); wv.push(wave * k);
        }
        this.quad(p, n, t, VX.tex.layer(name), { ao: shade, sun: [sun, sun, sun, sun], wave: wv, tint });
      }
      return this;
    }

    // Płaski obrazek z przezroczystością (źdźbła, kwiaty): stoi na (x, y, z), szeroki w, wysoki h, obrócony o rot (radiany).
    card(x, y, z, w, h, name, { rot = 0, wave = 0, tint, ao = [1, 0.55], lean = 0, glow = 0 } = {}) {
      const dx = Math.cos(rot) * w / 2, dz = -Math.sin(rot) * w / 2;
      const p = [[x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, y + h, z + dz + lean], [x - dx, y + h, z - dz + lean]];
      // normalna w górę i trochę do widza: roślina dostaje takie światło jak trawa pod nią
      return this.quad(p, [0, 0.8, 0.6], CORNERS, VX.tex.layer(name), { ao: [ao[1], ao[1], ao[0], ao[0]], sun: glow ? [1 + glow, 1 + glow, 1 + glow, 1 + glow] : undefined, wave: [0, 0, wave, wave], tint });
    }

    get triangles() { return this.idx.length / 3; }

    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
      g.setAttribute("block", new THREE.Float32BufferAttribute(this.blk, 4));
      g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
      return g;
    }
  }

  // ---------- cienie policzone na stałe ----------
  // Zwraca funkcję (punkt, normalna) → 0..1: ile słońca dochodzi do rogu ściany. Cztery promienie
  // z okolicy rogu idą przez klocki w stronę słońca, więc brzeg cienia jest miękki.
  function sunlight(vol, dir) {
    const l = Math.hypot(...dir), d = dir.map((v) => v / l), seen = new Map();
    let topY = -Infinity;
    for (const k of vol.cells.keys()) topY = Math.max(topY, Volume.at(k)[1] + 1);
    const solid = (x, y, z) => { const k = vol.get(Math.floor(x), Math.floor(y), Math.floor(z + 0.5)); return k && !VX.kinds[k].thin; };
    function free(x, y, z) {
      for (let s = 0; s < 80; s++) {
        x += d[0] * 0.5; y += d[1] * 0.5; z += d[2] * 0.5;
        if (y > topY) return 1;
        if (solid(x, y, z)) return 0;
      }
      return 1;
    }
    return (p, n) => {
      const key = p[0] * 2 + 4096 + (p[1] * 2 + 1024) * 8192 + (p[2] * 2 + 4096) * 33554432 + (n[0] * 1 + n[1] * 2 + n[2] * 3 + 3) / 8;
      let v = seen.get(key);
      if (v !== undefined) return v;
      let sum = 0, count = 0;
      for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) {
        const x = p[0] + n[0] * 0.05 + (n[0] ? 0 : a), y = p[1] + n[1] * 0.05 + (n[1] ? 0 : n[0] ? a : b), z = p[2] + n[2] * 0.05 + (n[2] ? 0 : b);
        if (solid(x, y, z)) continue;                    // ten promień zaczyna się w klocku obok
        count++; sum += free(x, y, z);
      }
      v = count ? sum / count : 0;
      seen.set(key, v);
      return v;
    };
  }

  Object.assign(VX, { Volume, Builder, FACES });
})();
