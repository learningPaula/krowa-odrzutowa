// ==========================================================================
//  Tekstury klocków malowane w kodzie, 32×32 piksele na klocek, i wspólny materiał, który je pokazuje.
//
//  VX.tex.paint("nazwa", (t) => { ... })   rejestruje teksturę; t to Tile (niżej). Każdy moduł maluje swoje.
//  VX.kinds.nazwa = { top, side, bottom }  rodzaj klocka: listy nazw tekstur, wariant losuje się z położenia.
//  Kolory biorą się z ramp (od ciemnego do jasnego) i jasności 0..1, więc każda powierzchnia ma mało
//  kolorów i wygląda jak pixel art, a wypukłość (relief) przesuwa się po tej samej rampie.
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS;

  // ---------- rampy kolorów: cienie w stronę chłodnych, światła w stronę ciepłych ----------
  const RAMP = {
    grass:  ["#2f6a2b", "#3f8230", "#549a37", "#6bb141", "#86c64d", "#a5d960", "#c4e87e"],
    dirt:   ["#3b2620", "#4d3326", "#62422d", "#785337", "#8e6643", "#a37a52", "#b98f66"],
    earth:  ["#2c1f22", "#3a2927", "#4b352c", "#5e4433", "#71543d", "#856549"],
    stone:  ["#43464f", "#575b64", "#6d727a", "#858b91", "#9ea4a7", "#b9bdbb"],
    sand:   ["#a98350", "#c09a60", "#d4b073", "#e5c68a", "#f2daa4"],
    wood:   ["#4b2f20", "#60402a", "#785335", "#906742", "#a87d53", "#c09468"],
    leaf:   ["#1f4f2b", "#2b6530", "#3b7c36", "#50943d", "#6bab46", "#8bc255"],
    white:  ["#a9a7b4", "#c3c1c9", "#d9d7db", "#eae8e8", "#f7f5f1", "#ffffff"],
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

  // ---------- płótno jednej tekstury ----------
  // Współrzędne: x w prawo, y w dół (0,0 = lewy górny róg), poza brzegiem zawijają się na drugą stronę.
  // W × H pikseli: zwykle 32 × 32, obraz na kilka klocków (mural) jest większy.
  class Tile {
    constructor(name, W = N, H = N) {
      this.name = name; this.W = W; this.H = H;
      let s = 0; for (const ch of name) s = Math.imul(s, 31) + ch.charCodeAt(0) | 0;
      this.seed = s;
      this.rand = VX.rng(s);
      this.v = new Float32Array(W * H);            // jasność 0..1 na rampie
      this.h = new Float32Array(W * H);            // wysokość powierzchni (dla relief)
      this.a = new Uint8Array(W * H).fill(255);    // przezroczystość
      this.ramp = new Array(W * H).fill(RAMP.stone);
      this.out = null;                             // o ile pikseli każdy piksel wystaje ze ściany (raise); null = płasko
      this.lamp = null;                            // jak mocno każdy piksel świeci sam, 0..1 (shine); null = nic nie świeci
      this.flat = false;                           // obrazek na ścianę, która zostaje płaska: raise nic nie robi, a cienie są namalowane
    }
    at(x, y) { const { W, H } = this; return ((Math.floor(y) % H + H) % H) * W + (Math.floor(x) % W + W) % W; }
    // bezszwowy szum 0..1; cells = ile plam na szerokość klocka
    noise(x, y, cells, salt = 0) { return VX.noise(x / N * cells, y / N * cells, this.seed + salt, cells * Math.max(this.W, this.H) / N); }
    // cała tekstura: rampa i jasność z funkcji (x, y) albo stała
    fill(ramp, v = 0.5, h = 0) {
      for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) this.put(x, y, ramp, typeof v === "function" ? v(x, y) : v, typeof h === "function" ? h(x, y) : h);
      return this;
    }
    // jeden piksel; v i h pominięte zostają bez zmian
    put(x, y, ramp, v, h) {
      const i = this.at(x, y);
      if (ramp) { this.ramp[i] = ramp; this.a[i] = 255; if (this.lamp) this.lamp[i] = 0; }
      if (v !== undefined) this.v[i] = v;
      if (h !== undefined) this.h[i] = h;
      return this;
    }
    add(x, y, dv, dh = 0) { const i = this.at(x, y); this.v[i] += dv; this.h[i] += dh; return this; }
    clear() { this.a.fill(0); return this; }                                       // obrazek na przezroczystym tle
    erase(x, y) { this.a[this.at(x, y)] = 0; return this; }
    rect(x0, y0, x1, y1, ramp, v, h) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, ramp, typeof v === "function" ? v(x, y) : v, typeof h === "function" ? h(x, y) : h);
      return this;
    }
    // owal z wypukłym środkiem; rough = nierówny brzeg
    blob(cx, cy, rx, ry, ramp, v, h = 0.5, rough = 0.25) {
      for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
        const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (this.noise(x, y, 11, 5) - 0.5) * 2 * rough;
        if (d < 1) this.put(x, y, ramp, v, h * Math.sqrt(1 - Math.max(0, d)));
      }
      return this;
    }
    line(x0, y0, x1, y1, ramp, v, h) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= n; i++) this.put(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), ramp, v, h);
      return this;
    }
    // prostokąt wystaje ze ściany o `out` pikseli: teren zbuduje w tym miejscu prawdziwą bryłę. To, co wyższe, zostaje.
    raise(x0, y0, x1, y1, out) {
      if (this.flat) return this;
      const { W, H } = this, up = this.out || (this.out = new Uint8Array(W * H));
      for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) up[y * W + x] = Math.max(up[y * W + x], out);
      return this;
    }
    // Piksele prostokąta świecą same z siłą g: w cieniu i w nocy zachowują tę część własnej barwy (okno, kryształ, neon, oko).
    // Wołaj po namalowaniu, bo put() z rampą gasi piksel. Tylko w obrazkach bez przezroczystości, na pełnych ścianach.
    shine(x0, y0, x1 = x0, y1 = y0, g = 1) {
      const lamp = this.lamp || (this.lamp = new Float32Array(this.W * this.H));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) lamp[this.at(x, y)] = g;
      return this;
    }
    // światło z lewej góry wydobywa wysokość: zbocza ku niemu jaśnieją, przeciwne ciemnieją
    relief(k = 1) {
      const d = new Float32Array(this.W * this.H);
      for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
        const h = this.h[this.at(x, y)];
        d[this.at(x, y)] = (h - this.h[this.at(x - 1, y - 1)]) * 0.6 + (h - this.h[this.at(x, y - 1)]) * 0.5 + (h - this.h[this.at(x + 1, y + 1)]) * 0.12;
      }
      for (let i = 0; i < d.length; i++) this.v[i] += d[i] * k;
      return this;
    }
    // gotowe piksele RGBA (sRGB); dither miesza sąsiednie kolory rampy w szachownicę. A = 255 to zwykły piksel, a od 255 w dół do 128
    // coraz mocniej świecący (shine)
    pixels(dither = 0.5) {
      const { W, H } = this, out = new Uint8Array(W * H * 4);
      for (let i = 0; i < W * H; i++) {
        const ramp = this.ramp[i], x = i % W, y = Math.floor(i / W);
        const k = VX.clamp(Math.floor(this.v[i] * ramp.length + BAYER[(y % 4) * 4 + x % 4] * dither), 0, ramp.length - 1);
        const c = typeof ramp[k] === "string" ? VX.rgb(ramp[k]) : ramp[k];
        out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = this.a[i];
        if (this.lamp && this.lamp[i] && this.a[i]) out[i * 4 + 3] = 255 - Math.round(Math.min(1, this.lamp[i]) * 127);
      }
      return out;
    }
  }

  // ---------- rejestr ----------
  // Każda kraina ma swój zestaw obrazków i karta dostaje tylko te z otwartej krainy. names = obrazki otwartej krainy,
  // w kolejności rejestracji (to ich numery warstw); zawsze ta sama tablica, use(kraina) wymienia jej zawartość.
  // Numer warstwy pobieraj dopiero w twórcy modułu (VX.add), nigdy przy wczytywaniu pliku: w każdej krainie jest inny.
  const all = new Map(), names = [], numbers = new Map(), cache = new Map(), bulges = new Map();
  let open = "cow";
  const enlist = (name) => { numbers.set(name, names.length); names.push(name); };
  // opts: dither (patrz pixels), flat (raise nic nie robi), lands = krainy, w których obrazek jest potrzebny (bez tego: we wszystkich)
  function paint(name, fn, opts = {}) {
    if (all.has(name)) throw new Error("VX: tekstura " + name + " jest już zarejestrowana");
    const entry = { fn, opts, lands: VX.listed(opts.lands) }; all.set(name, entry);
    if (VX.belongs(entry, open)) enlist(name);
  }
  // paint() dla jednej krainy albo kilku: const paint = VX.tex.painter("mush")
  const painter = (...lands) => (name, fn, opts = {}) => paint(name, fn, { ...opts, lands });
  function use(land) {
    if (land === open) return;
    open = land; names.length = 0; numbers.clear();
    for (const [name, entry] of all) if (VX.belongs(entry, land)) enlist(name);
  }
  // Obraz na w × h klocków malowany naraz (t ma 32w × 32h pikseli), pocięty na obrazki klocków. Zwraca ich nazwy:
  // tablica rzędów od góry, w rzędzie od lewej.
  function mural(name, w, h, fn, opts = {}) {
    let whole = null;
    const piece = (i, j) => (t) => {
      if (!whole) { whole = new Tile(name, w * N, h * N); whole.flat = !!opts.flat; fn(whole); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const from = (j * N + y) * whole.W + i * N + x, to = y * N + x;
        t.ramp[to] = whole.ramp[from]; t.v[to] = whole.v[from]; t.a[to] = whole.a[from];
        if (whole.lamp && whole.lamp[from]) t.shine(x, y, x, y, whole.lamp[from]);
        if (whole.out && whole.out[from]) t.raise(x, y, x, y, whole.out[from]);
      }
    };
    return Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => { const id = name + "_" + j + "_" + i; paint(id, piece(i, j), opts); return id; }));
  }
  // Małe obrazki po kilka w jednym obrazku klocka: const P = VX.tex.sheets("props"), pic = P.picture(w, h, (x, y) => [rampa, jasność])
  // (x w prawo, y w dół, najlepiej do 30 × 30, żeby został zapas przy brzegu; null = przezroczysty piksel; trzecia liczba 0..1 = świeci sam, jak shine),
  // a po ostatnim z nich P.pack(). Gotowy ma pola
  // tile (nazwa arkusza: props0, props1...), x, y (lewy górny róg w arkuszu), w, h. lands: krainy, bez tego wszystkie.
  function sheets(prefix, lands) {
    const list = [];
    function picture(w, h, at) {
      const r = { w: Math.ceil(w), h: Math.ceil(h), at, tile: "", x: 0, y: 0 };
      if (r.w > N || r.h > N) throw new Error(`VX: obrazek ${r.w} × ${r.h} w arkuszu ${prefix}: zmieści się najwyżej ${N} × ${N}`);
      list.push(r); return r;
    }
    function pack() {
      let sheet = 0, x = 0, y = 0, row = 0;
      for (const r of [...list].sort((a, b) => b.h - a.h || b.w - a.w)) {
        const w = r.w + 2, h = r.h + 2;                              // piksel zapasu dookoła: wygładzanie brzegu nie sięga po cudzy obrazek
        if (x + w > N) { x = 0; y += row; row = 0; }
        if (y + h > N) { sheet++; x = y = row = 0; }
        r.tile = prefix + sheet; r.x = x + 1; r.y = y + 1;
        x += w; row = Math.max(row, h);
      }
      for (let i = 0; i <= sheet; i++) paint(prefix + i, (t) => {
        for (const r of list) if (r.tile === prefix + i) for (let j = -1; j <= r.h; j++) for (let k = -1; k <= r.w; k++) {
          const dot = r.at(VX.clamp(k, 0, r.w - 1), VX.clamp(j, 0, r.h - 1));
          if (!dot) t.erase(r.x + k, r.y + j); else { t.put(r.x + k, r.y + j, dot[0], dot[1]); if (dot[2]) t.shine(r.x + k, r.y + j, r.x + k, r.y + j, dot[2]); }
        }
      }, { dither: 0, lands });
    }
    return { picture, pack };
  }
  function layer(name) {
    const i = numbers.get(name);
    if (i === undefined) throw new Error(all.has(name) ? `VX: tekstura ${name} jest tylko dla krainy ${all.get(name).lands.join(", ")}, a otwarta jest ${open}` : "VX: nieznana tekstura " + name);
    return i;
  }
  function pixels(name) {
    if (!cache.has(name)) {
      if (!all.has(name)) layer(name);                                             // zgłosi błąd
      const t = new Tile(name), { fn, opts } = all.get(name);
      t.flat = !!opts.flat; fn(t);
      cache.set(name, t.pixels(opts.dither)); bulges.set(name, t.out);
    }
    return cache.get(name);
  }
  // wypukłość obrazka: o ile pikseli wystaje każdy jego piksel (wiersze od góry) albo null, gdy jest płaski
  function bulge(name) { pixels(name); return bulges.get(name); }
  // n kolorów [r, g, b] 0..255 wybranych z tekstury (okruchy i kurz mają barwy klocka)
  function colors(name, n = 6) {
    const px = pixels(name), out = [];
    for (let i = 0; out.length < n && i < 400; i++) {
      const k = Math.floor(VX.hash(i, n, 3) * N * N) * 4;
      if (px[k + 3] > 0) out.push([px[k], px[k + 1], px[k + 2]]);
    }
    return out;
  }
  // tekstura ściany klocka: jeden z wariantów, zawsze ten sam dla danego położenia; -1 = nie rysuj
  // (lista może być też funkcją (x, y, z, vol, ściana) zwracającą nazwę, listę albo null)
  function pick(kind, face, x, y, z, vol) {
    let list = kind[face];
    if (list === undefined) list = face === "top" || face === "bottom" ? kind.all : kind.side !== undefined ? kind.side : kind.all;
    if (typeof list === "function") list = list(x, y, z, vol, face);
    if (!list) return -1;
    if (typeof list === "string") return layer(list);
    return layer(list[Math.floor(VX.hash(x, y, z, face.length) * list.length)]);
  }

  // ---------- tekstura dla karty graficznej: wszystkie obrazki jako warstwy jednej tablicy ----------
  function build() {
    const data = new Uint8Array(N * N * 4 * names.length);
    names.forEach((name, i) => {
      const px = pixels(name);
      // w pamięci karty wiersz 0 leży na dole, w Tile na górze; przezroczyste piksele dostają kolor
      // sąsiada, żeby zmniejszony obrazek nie miał ciemnej obwódki
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        let s = (y * N + x) * 4; const d = (i * N * N + (N - 1 - y) * N + x) * 4;
        const alpha = px[s + 3];
        if (!alpha) for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [0, -2], [-2, 0], [2, 0], [0, 2]]) {
          const k = (VX.clamp(y + dy, 0, N - 1) * N + VX.clamp(x + dx, 0, N - 1)) * 4;
          if (px[k + 3]) { s = k; break; }
        }
        data[d] = px[s]; data[d + 1] = px[s + 1]; data[d + 2] = px[s + 2]; data[d + 3] = alpha;
      }
    });
    const tex = new THREE.DataArrayTexture(data, N, N, names.length);
    tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true; tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // ---------- wspólny materiał ----------
  // uniforms wspólne dla wszystkich materiałów widoku; ustawia je view.js
  const uniforms = { uBlocks: { value: null }, uTime: { value: 0 } };
  const VERTEX = `
attribute vec4 block;
varying vec4 vBlock;
varying vec2 vTile;
uniform float uTime;
`;
  const FRAGMENT = `
varying vec4 vBlock;
varying vec2 vTile;
uniform highp sampler2DArray uBlocks;
uniform vec4 uFlash;
// ostre piksele bez migotania: wnętrze piksela tekstury jest równe, a brzeg wygładzony na szerokość piksela ekranu
vec4 blockTexel( float layer ) {
  vec2 px = vTile * ${N}.0, w = max( fwidth( px ), vec2( 1e-4 ) ), f = fract( px );
  vec2 s = floor( px ) + clamp( f / w, 0.0, 0.5 ) + clamp( ( f - 1.0 ) / w + 0.5, 0.0, 0.5 );
#ifdef USE_ALPHATEST
  s = clamp( s, vec2( 0.5 ), vec2( ${N}.0 - 0.5 ) );   // obrazek (uv 0..1) nie zawija się na przeciwny brzeg
#endif
  return textureGrad( uBlocks, vec3( s / ${N}.0, layer ), dFdx( vTile ), dFdy( vTile ) );
}
`;
  // przesunięcie do środka piksela tekstury, w pikselach ekranu: światło i cień liczą się raz na piksel
  // tekstury, więc są zbudowane z tych samych kwadracików co obrazek
  const SNAP = `
  vec2 vxFrom = vTile * ${N}.0, vxGo = ( floor( vxFrom ) + 0.5 - vxFrom ) / ${N}.0;
  vec2 vxX = dFdx( vTile ), vxY = dFdy( vTile );
  float vxDet = vxX.x * vxY.y - vxX.y * vxY.x;
  vec2 vxStep = abs( vxDet ) < 1e-9 ? vec2( 0.0 ) : vec2( vxGo.x * vxY.y - vxGo.y * vxY.x, vxGo.y * vxX.x - vxGo.x * vxX.y ) / vxDet;
  vxStep = clamp( vxStep, -24.0, 24.0 );
  vec3 vxRaw = vBlock.yzw + dFdx( vBlock.yzw ) * vxStep.x + dFdy( vBlock.yzw ) * vxStep.y, vxLight = clamp( vxRaw, 0.0, 1.0 );
  float vxGlow = clamp( vxRaw.y - 1.0, 0.0, 1.0 );
`;
  function lightChunk() {
    const spot = "vDirectionalShadowCoord[ i ]";
    return `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  vec4 vxShadow = dFdx( vDirectionalShadowCoord[ 0 ] ) * vxStep.x + dFdy( vDirectionalShadowCoord[ 0 ] ) * vxStep.y;
#endif
` + VX.swap(THREE.ShaderChunk.lights_fragment_begin, spot, "( " + spot + " + vxShadow )");
  }

  // Materiał klocków. Atrybut block każdego wierzchołka: numer obrazka, cień w kącie 0..1, słońce 0..1, wave 0..1.
  // Świecenie: słońce powyżej 1. 1 + g pokazuje w części g własną barwę obrazka zamiast oświetlonej, więc przy g = 1
  // lampa ma w cieniu, w nocy i w słońcu dokładnie swój kolor (pole glow w Builder i w VX.kinds). Pojedyncze piksele obrazka
  // świecą dzięki Tile.shine: na pełnych ścianach (bez alpha i transparent) mówi o tym ich przezroczystość.
  // alpha = próg przezroczystości (0 = pełne), wind = kołysanie wierzchołków z wave > 0,
  // extra(shader) = własne zmiany w shaderze (podaj wtedy też key).
  // material.userData.flash.value (Vector4: kolor i siła 0..1) rozjaśnia obiekt, np. przy trafieniu.
  // Gdy opis krainy ma pole warp, każdy punkt świata przechodzi jeszcze przez jego funkcję (patrz VX.theme).
  const WARP = `#include <project_vertex>
{
  vec4 at = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  at = instanceMatrix * at;
#endif
  at = modelMatrix * at; at.xyz = warp( at.xyz );
  mvPosition = viewMatrix * at; gl_Position = projectionMatrix * mvPosition;
}`;
  function material({ alpha = 0, wind = false, extra = null, key = "", ...rest } = {}) {
    const { warp } = VX.themes[open] || {};
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, alphaTest: alpha, alphaToCoverage: alpha > 0, ...rest });
    m.shadowSide = THREE.FrontSide;                                // siatki nie mają ścian tylnych
    m.userData.flash = { value: new THREE.Vector4(1, 1, 1, 0) };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms, { uFlash: m.userData.flash });
      s.vertexShader = VERTEX + VX.swap(s.vertexShader, "#include <uv_vertex>", "vTile = uv; vBlock = block;");
      if (wind) s.vertexShader = VX.swap(s.vertexShader, "#include <begin_vertex>", `#include <begin_vertex>
  if ( block.w > 0.0 ) {
    float gust = sin( uTime * 1.3 + position.x * 0.35 + position.z * 0.2 ) * 0.5 + 0.5;
    transformed.x += block.w * ( sin( uTime * 2.6 + position.x * 1.7 + position.z * 2.3 ) * 0.035 + gust * 0.05 );
    transformed.z += block.w * sin( uTime * 2.1 + position.x * 2.9 ) * 0.02;
  }`);
      if (warp) { Object.assign(s.uniforms, warp.uniforms); s.vertexShader = warp.code + VX.swap(s.vertexShader, "#include <project_vertex>", WARP); }
      s.fragmentShader = FRAGMENT + VX.swap(s.fragmentShader, "#include <map_fragment>", SNAP + "  diffuseColor *= blockTexel( floor( vBlock.x + 0.5 ) );" + (alpha || rest.transparent ? "" : "\n  vxGlow = max( vxGlow, min( 1.0, ( 1.0 - diffuseColor.a ) * 2.0 ) );"));
      s.fragmentShader = VX.swap(s.fragmentShader, "#include <lights_fragment_begin>", lightChunk());
      s.fragmentShader = VX.swap(s.fragmentShader, "#include <aomap_fragment>", `
  reflectedLight.indirectDiffuse *= vxLight.x;
  reflectedLight.directDiffuse *= vxLight.y * mix( 1.0, vxLight.x, 0.45 );`);
      s.fragmentShader = VX.swap(s.fragmentShader, "#include <opaque_fragment>", "outgoingLight = mix( outgoingLight, diffuseColor.rgb, vxGlow );\noutgoingLight = mix( outgoingLight, uFlash.rgb, uFlash.a );\n#include <opaque_fragment>");
      if (extra) extra(s);
    };
    m.customProgramCacheKey = () => "vx|" + wind + "|" + key + (warp ? "|warp" : "");
    return m;
  }

  VX.kinds = {};
  VX.tex = { RAMP, Tile, paint, painter, mural, sheets, use, layer, pick, pixels, bulge, colors, build, material, uniforms, names, get land() { return open; } };
})();
