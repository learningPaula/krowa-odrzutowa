// ==========================================================================
//  Rzeka: woda przed grzbietem, w dołach i za nim (z od 54 do -23, poziom VX.WATER) i jej życie:
//  trzciny, lilie, kamienie, łódka z kotem, kaczka z kaczątkami, żaba, czapla, bóbr, żółw i ryby.
//  Każdy odcinek brzegu ma coś swojego, a przy dołach stoją wodowskazy.
//
//  Wszystko, co rośnie, pływa i skacze, to jedna siatka (jedno rysowanie). Ruchome kawałki mają numer
//  części, a macierze części liczy update(). Ta sama siatka narysowana drugi raz to ich odbicie w wodzie.
// ==========================================================================
"use strict";
(() => {
  const { GRID, WAVY } = VX.water;
  const W = VX.WATER, U = 1 / VX.TEXELS;    // poziom wody; bok jednego piksela tekstury
  // numery ruchomych części; 0 = nieruchome, a od KOI są ryby pod wodą (widać je przez taflę, nie w lustrze)
  const BOAT = 1, FLOAT = 2, DUCKS = 3, FROG = 11, FISH = 12, DROPS = 13, HERON = 14, BEAVER = 16, LOG = 19, KOI = 21, KOIS = 7, PARTS = KOI + KOIS;

  // ==========================================================================
  //  Obrazki
  // ==========================================================================
  const REED = ["#1f4a30", "#2c6235", "#40803b", "#5f9f43", "#88bd52", "#bdd873"];
  const BROWN = ["#2a1713", "#47281c", "#6f4127", "#b0733f", "#e2ae72"];
  const PAD = ["#1d5636", "#287041", "#3a8b48", "#55a850", "#78c260", "#a6da7c"];
  const ROCK = ["#39424a", "#4e5a61", "#667173", "#848a86", "#a3a59c", "#c4c3b4"];
  const WET = ["#26353d", "#324750", "#435b61", "#587073"];
  const MOSS = ["#355a2c", "#467335", "#5f8f3f", "#7dac4c", "#a2c765"];
  const RED = ["#6a2228", "#892d2d", "#a93e35", "#c65541", "#dd7a59"];
  const DECK = ["#5b3d28", "#785437", "#966d47", "#b28a5a", "#cba372"];
  const CREAM = ["#b9aa8c", "#d8cbac", "#eee4c6", "#fbf6e3"];
  const DOWN = ["#b9bccd", "#d5d8e3", "#ebedf2", "#fafaf8", "#ffffff"];
  const variants = (base, n) => Array.from({ length: n }, (_, i) => base + i);
  const N = VX.TEXELS, paint = VX.tex.painter("cow");

  // źdźbło od dołu obrazka: cienkie, wygięte, jaśniejsze ku czubkowi i od strony słońca
  function blade(t, x, len, lean, wide, dark = 0) {
    for (let s = 0; s < len; s++) {
      const q = s / len, bx = x + lean * q * q, by = N - 1 - s, v = 0.18 + q * 0.62 - dark;
      t.put(bx, by, REED, v + 0.14);
      if (wide && q < 0.72) t.put(bx + 1, by, REED, v - 0.06);
    }
  }
  variants("riverReed", 3).forEach((name, k) => paint(name, (t) => {
    t.clear();
    for (let i = 0; i < 9; i++) blade(t, 9 + t.rand() * 13, 19 + t.rand() * (10 + k), (t.rand() - 0.5) * 12, true, 0.1);
    for (let i = 0; i < 6; i++) blade(t, 9 + t.rand() * 13, 14 + t.rand() * 17, (t.rand() - 0.5) * 11, i % 2 === 0);
  }));
  // pałka wodna: prosta łodyga, brązowa kolba, a nad nią cienki szpic
  variants("riverCattail", 2).forEach((name, k) => paint(name, (t) => {
    t.clear();
    for (let i = 0; i < 6; i++) blade(t, 10 + t.rand() * 11, 16 + t.rand() * 11, (t.rand() - 0.5) * 12, i % 2 === 0, 0.06);
    for (const [x, len, lean] of k ? [[12, 27, -3], [19, 31, 3]] : [[11, 24, -2], [16, 31, 1], [21, 27, 3]]) {
      for (let s = 0; s < len; s++) t.put(x + lean * (s / len) ** 2, N - 1 - s, REED, 0.4 + s / len * 0.35);
      const top = N - len, hx = Math.round(x + lean * 0.8);
      for (let y = top + 3; y < top + 11; y++) [0.92, 0.6, 0.28].forEach((v, i) => t.put(hx - 1 + i, y, BROWN, v));
      t.put(hx, top + 2, BROWN, 0.5); t.put(hx, top + 11, BROWN, 0.1);
    }
  }));
  paint("riverSedge", (t) => {
    t.clear();
    for (let i = 0; i < 13; i++) blade(t, 8 + t.rand() * 15, 6 + t.rand() * 10, (t.rand() - 0.5) * 10, i % 3 === 0, 0.04);
  });
  // liść lilii z góry: okrągły, z wycięciem i jaśniejszymi żyłkami
  variants("riverPad", 3).forEach((name, k) => paint(name, (t) => {
    t.clear();
    const cut = [0.5, 2.5, 4.1][k], R = [15, 11.5, 8.4][k];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const turn = Math.abs(((a - cut) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      if (d > R || (turn < 0.2 && d > 2)) continue;
      const vein = Math.abs(Math.sin((a - cut) * 4)) * d < 1.3 && d > 3;
      t.put(x, y, PAD, 0.5 + (vein ? 0.17 : 0) - (dx + dy) / 32 * 0.2 + (d > R - 1.6 ? 0.2 : 0) + (t.noise(x, y, 8) - 0.5) * 0.24);
    }
  }));
  // kwiat lilii: płatki nachodzą na siebie, w środku żółte pręciki
  variants("riverBloom", 2).forEach((name, k) => paint(name, (t) => {
    t.clear();
    const PETAL = k ? ["#b9b4d2", "#dcd9ea", "#f6f3f8", "#ffffff"] : ["#c25583", "#e586a8", "#f9bccd", "#ffe9ec"];
    for (const [x, y, rx, ry, v] of [[9.5, 27.5, 4, 2.2, 0.2], [22.5, 27.5, 4, 2.2, 0.35], [11.5, 25, 2.6, 4, 0.45], [20.5, 25, 2.6, 4, 0.6], [16, 23.4, 2.8, 4.6, 0.7], [13.4, 27, 2.6, 3.6, 0.85], [18.6, 27, 2.6, 3.6, 0.95], [16, 28.2, 2.8, 2.6, 0.6]]) t.blob(x, y, rx, ry, PETAL, v, 0, 0);
    t.rect(15, 24, 17, 25, ["#e8a51f", "#ffd84a"], (x, y) => (x + y) % 2 ? 0.9 : 0.2);
  }, { dither: 0 }));
  // kamień z rzeki: gładki, z jasnym grzbietem; dolne rzędy mokre
  variants("riverRock", 2).forEach((name) => paint(name, (t) => {
    t.fill(ROCK, (x, y) => 0.56 + (t.noise(x, y, 4) - 0.5) * 0.44, (x, y) => t.noise(x, y, 6, 3));
    for (let i = 0; i < 5; i++) { const x = t.rand() * N, y = t.rand() * N; t.line(x, y, x + 3 + t.rand() * 5, y + 2 + t.rand() * 3, null, undefined, 0.1); }
    t.relief(0.5);
    for (let y = N - 7; y < N; y++) for (let x = 0; x < N; x++) if (y > N - 6 + t.noise(x, 0, 8) * 2.6 - 1.3) { const i = t.at(x, y); t.put(x, y, WET, t.v[i] * 0.9); }
  }));
  // wierzch kamienia: suchy i jasny od słońca
  paint("riverRockTop", (t) => { t.fill(["#7d837f", "#9aa099", "#b5b8ad", "#cfd0c3", "#e2e1d3"], (x, y) => 0.5 + (t.noise(x, y, 5) - 0.5) * 0.7, (x, y) => t.noise(x, y, 7, 3)); t.relief(0.25); });
  paint("riverMoss", (t) => { t.fill(MOSS, (x, y) => 0.55 + (t.noise(x, y, 7) - 0.5) * 0.5 + (t.noise(x, y, 16, 3) - 0.5) * 0.4); });
  // burta: malowane deski, od dołu obrazka; miejscami farba się wytarła
  const NAME = [".............#...........", "#...#.#..#..###.#..#..##.", "##.##.#..#.#....#.#..#..#", "#.#.#.#..#.#....##...####", "#...#.#..#.#....#.#..#..#", "#...#..##...###.#..#.#..#"];
  for (const named of [false, true]) paint(named ? "riverHullName" : "riverHull", (t) => {
    t.fill(RED, (x, y) => {
      const row = (N - 1 - y) % 5, plank = Math.floor((N - 1 - y) / 5);
      return 0.56 + (row === 4 ? 0.2 : row === 0 ? -0.26 : 0) + (t.noise(x, plank * 7, 8) - 0.5) * 0.24 + (t.noise(x, y, 16, 2) > 0.8 ? 0.16 : 0);
    });
    if (named) NAME.forEach((row, r) => [...row].forEach((ch, i) => { if (ch === "#") t.put(4 + i, 21 + r, CREAM, 0.9); }));
  }, { dither: 0.3 });
  paint("riverDeck", (t) => {
    t.fill(DECK, (x, y) => 0.56 + (y % 5 === 0 ? -0.34 : 0) + (t.noise(x * 0.4, Math.floor(y / 5) * 9, 8) - 0.5) * 0.36 + (t.noise(x * 0.3, y, 16, 4) - 0.5) * 0.24);
  });
  paint("riverCream", (t) => { t.fill(CREAM, (x, y) => 0.68 + (t.noise(x, y, 8) - 0.5) * 0.4); });
  // jasne pióra i sierść: kolor nadaje dopiero barwnik klocka
  paint("riverDown", (t) => { t.fill(DOWN, (x, y) => 0.8 + ((x + (y % 6 < 3 ? 2 : 0)) % 4 === 0 && y % 3 === 0 ? -0.12 : 0) + (t.noise(x, y, 8) - 0.5) * 0.2); }, { dither: 0 });
  paint("riverWing", (t) => { t.fill(DOWN, (x, y) => (y % 2 ? 0.86 : 0.62) - ((x + Math.floor(y / 2) * 2) % 6 === 0 ? 0.24 : 0)); }, { dither: 0 });
  // łuski karpia: pomarańczowe plamy na kremowym tle
  paint("riverKoi", (t) => { t.fill(["#d9541f", "#f27a2c", "#ff9d4a", "#ffe3c0", "#fff6e6"], (x, y) => { const n = t.noise(x, y, 5); return n > 0.55 ? 0.9 : n > 0.5 ? 0.7 : 0.2 + (y % 3 === 0 && (x + y) % 2 ? 0.2 : 0); }); }, { dither: 0 });
  paint("riverRope", (t) => {
    t.clear();
    for (let x = 0; x < N; x++) { const y = 3 + 28 * (x / 31) * (1 - x / 31) + x * 0.06; t.put(x, y, CREAM, x % 3 ? 0.75 : 0.2); t.put(x, y + 1, CREAM, x % 3 === 1 ? 0.45 : 0.1); }
  }, { dither: 0 });
  // wędka oparta o rufę i żyłka, która schodzi z jej końca prosto w wodę
  paint("riverRod", (t) => {
    t.clear();
    for (let x = 0; x < 31; x++) { const y = 21 - 20 * (x / 30) ** 0.8; t.put(x, y, DECK, x % 6 === 5 ? 0.15 : 0.85); if (x < 15) t.put(x, y + 1, DECK, 0.3); }
    for (let y = 2; y < N; y++) t.put(30, y, ["#a9cdd6", "#f2fbfb"], y % 5 ? 0.9 : 0.1);
  }, { dither: 0 });
  // wodowskaz: czerwone pasy, a na białych cyfry od dołu do góry; od razu widać, że tu jest głęboko
  paint("riverGauge", (t) => {
    const edge = (x) => x % 9 === 0 || x % 9 === 8 ? 0.3 : 0;
    t.fill(CREAM, (x, y) => 0.85 - edge(x) + (t.noise(x, y, 8) - 0.5) * 0.3);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if ((y + 4) % 11 < 4) t.put(x, y, RED, 0.62 - edge(x) + (t.noise(x, y, 8, 2) - 0.5) * 0.4);
    ["111001111001111", "111001111100111", "010110010010111"].forEach((digit, i) => [...digit].forEach((ch, k) => { if (ch === "1") t.put(3 + k % 3, 1 + i * 11 + Math.floor(k / 3), ["#23283f"], 0); }));
  }, { dither: 0 });
  // kora kłody i patyków, brzoza, świeżo ścięte drewno, skorupa żółwia
  paint("riverBark", (t) => { t.fill(["#3a271f", "#523729", "#6b4a35", "#866245", "#a37e58"], (x, y) => 0.5 + (t.noise(x * 0.3, y, 16) - 0.5) * 0.8, (x, y) => t.noise(x * 0.3, y, 16)); t.relief(0.5); });
  paint("riverBirch", (t) => { t.fill(CREAM, (x, y) => t.noise(x * 0.5, y, 16, 4) > 0.7 ? 0.05 : 0.8 + (t.noise(x, y, 8) - 0.5) * 0.3); for (let i = 0; i < 16; i++) { const x = t.rand() * N, y = t.rand() * N; t.put(x, y, ["#3b3336"], 0); t.put(x + 1, y, ["#3b3336"], 0); } }, { dither: 0 });
  paint("riverCut", (t) => { t.fill(["#b98852", "#d9ad72", "#f0cf98"], (x, y) => Math.hypot(x % 8 - 3.5, y % 8 - 3.5) % 2.6 < 0.9 ? 0.2 : 0.75); }, { dither: 0 });
  paint("riverShell", (t) => { t.fill(["#2c3a26", "#41562e", "#5d7a3a", "#93a94e", "#c5cd70"], (x, y) => { const row = Math.floor(y / 5); return y % 5 === 0 || (x + (row % 2) * 3) % 6 === 0 ? 0.82 : 0.34 + (t.noise(x, y, 8) - 0.5) * 0.4; }); }, { dither: 0 });

  // ==========================================================================
  //  Odbicia roślin, łódki i zwierząt oraz ryby pod wodą
  //  Kawałek odbity w dół leży pod taflą, ale dostaje głębokość punktu tafli, w którym go widać:
  //  rysuje się więc na wodzie, a zasłaniają go rzeczy stojące przed tym punktem.
  // ==========================================================================
  const MIRROR_VERTEX = `
#include <common>
#include <fog_pars_vertex>
attribute vec4 block;
attribute float part;
uniform mat4 uParts[ ${PARTS} ];
uniform float uTime;
uniform vec3 uSun;
varying vec2 vTile;
varying vec3 vWorld, vTint;
varying vec4 vInfo;      // warstwa, jasność, wysokość nad wodą, 1 = ryba pod wodą
void main() {
  vec3 at = position;
  // to samo kołysanie, co we wspólnym materiale
  if ( block.w > 0.0 ) {
    float gust = sin( uTime * 1.3 + position.x * 0.35 + position.z * 0.2 ) * 0.5 + 0.5;
    at.x += block.w * ( sin( uTime * 2.6 + position.x * 1.7 + position.z * 2.3 ) * 0.035 + gust * 0.05 );
  }
  float under = part > ${KOI}.0 - 0.5 ? 1.0 : 0.0;
  at.z += under * sin( uTime * 5.0 + position.x * 5.0 + part ) * 0.14 * max( 0.1 - position.x, 0.0 );    // ryba macha ogonem
  mat4 m = uParts[ int( part + 0.5 ) ];
  vec4 world = m * vec4( at, 1.0 );
  float sunny = max( dot( normalize( mat3( m ) * normal ), uSun ), 0.0 );
  vInfo = vec4( block.x, ( 0.5 + 0.62 * sunny ) * mix( 0.6, 1.0, block.y ), world.y - ${W}, under );
  if ( under < 0.5 ) world.y = 2.0 * ${W} - world.y;
  vTile = uv; vTint = color; vWorld = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  // głębokość tafli minus odrobina; druga odrobina zachowuje kolejność kawałków między sobą
  vec3 eye = cameraPosition;
  vec4 skin = projectionMatrix * viewMatrix * vec4( eye + ( world.xyz - eye ) * ( eye.y - ${W} ) / ( eye.y - world.y ), 1.0 );
  float d = skin.z / skin.w;
  gl_Position.z = ( d - 3e-5 + ( gl_Position.z / gl_Position.w - d ) * 1e-3 ) * gl_Position.w;
  #include <fog_vertex>
}`;

  const MIRROR_FRAGMENT = `
#include <common>
#include <fog_pars_fragment>
${WAVY}
uniform vec3 uDeep;
varying vec2 vTile;
varying vec3 vWorld, vTint;
varying vec4 vInfo;
void main() {
  vec3 eye = cameraPosition;
  vec2 on = ( eye + ( vWorld - eye ) * ( eye.y - ${W} ) / ( eye.y - vWorld.y ) ).xz;
  vec2 g = on * ${GRID}.0, w = max( fwidth( g ), vec2( 1e-4 ) ), p = pixel( g, w ), dx = dFdx( on ), dy = dFdy( on );
  vec4 b = waveB( p, dx, dy ), c = waveC( p, dx, dy );
  float up = max( vInfo.z, 0.0 ), layer = floor( vInfo.x + 0.5 );
  vec2 tile = vTile + vec2( ( b.b + c.b * 0.5 - 0.75 ) * min( up, 1.2 ) * 0.38, 0.0 );
  vec2 px = tile * ${N}.0, pw = max( fwidth( vTile * ${N}.0 ), vec2( 1e-4 ) ), f = fract( px );
  px = floor( px ) + clamp( f / pw, 0.0, 0.5 ) + clamp( ( f - 1.0 ) / pw + 0.5, 0.0, 0.5 );       // ostre piksele z gładkim brzegiem, jak we wspólnym materiale
  vec4 texel = textureGrad( uBlocks, vec3( px / ${N}.0, layer ), dFdx( vTile ), dFdy( vTile ) );
  float edge = over( texel.a, 0.5, 0.6 );
  if ( edge < 0.02 || ( vInfo.w < 0.5 && vInfo.z < 0.0 ) ) discard;
  vec3 color = texel.rgb * vTint * vInfo.y;
  float alpha;
  // ryba pod wodą: im głębiej, tym bledsza, a fale przepływają nad nią
  if ( vInfo.w > 0.5 ) { color *= vec3( 0.95, 0.8, 0.72 ); alpha = ( 0.78 - 0.34 * over( b.g + c.r * 0.6, 0.88, 0.05 ) ) * smoothstep( -1.05, -0.45, vInfo.z ); }
  else { color = mix( color * vec3( 0.52, 0.72, 0.74 ), uDeep, 0.22 ); alpha = 0.92 * mirrored( c.r, ragged( g, w ), up * 2.4 ); }
  gl_FragColor = vec4( color, alpha * edge );
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

  // ==========================================================================
  //  Modele. Wymiary w pikselach tekstury, środek na linii wody, przodem w prawo (+x).
  // ==========================================================================
  const { dye } = VX;
  const UNSEEN = { back: null, bottom: null };           // ściany, których kamera nigdy nie widzi
  const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
  // miejsca zwierząt, które nie pływają
  const HERON_AT = { x: 18.2, z: 1.75 }, BEAVER_AT = { x: 31.25, z: 1.5 }, LOG_AT = { x: 43, z: 2.15 };

  // Buduje całe życie rzeki w jednej siatce. Zwraca też `things`: rzeczy, przy których woda ma pianę albo cień.
  function buildLife(pits) {
    const b = new VX.Builder(), part = [], things = [];
    const as = (n, draw) => { const from = b.n; draw(); for (let i = from; i < b.n; i++) part[i] = n; };
    const box = (x0, y0, z0, x1, y1, z1, skin, opts) => b.box(x0 * U, y0 * U, z0 * U, x1 * U, y1 * U, z1 * U, skin, opts);
    const plain = (hex) => ({ tint: dye(hex) });

    // ---------- rośliny ----------
    function clump(x, z, seed, n, tails) {
      const r = VX.rng(seed), warm = r(), tint = [0.8 + warm * 0.42, 0.94 + warm * 0.1, 1.15 - warm * 0.45];       // od sinozielonej po oliwkową
      for (let i = 0; i < n; i++) {
        const q = n > 1 ? i / (n - 1) - 0.5 : 0, tail = i % 2 === 1 && tails-- > 0;
        const h = tail ? 1.16 - Math.abs(q) * 0.24 : 1.2 - Math.abs(q) * 0.85 + r() * 0.06, pic = tail ? "riverCattail" + i % 4 % 2 : "riverReed" + Math.floor(r() * 3);
        b.card(x + q * n * 0.34 + (r() - 0.5) * 0.14, W - 0.05, z + (tail ? 0.16 : -0.1) + (r() - 0.5) * 0.24, 1, h, pic, { rot: (r() - 0.5) * 0.7, wave: 0.8, tint });
      }
      for (let i = 0; i < n; i++) b.card(x + (r() - 0.5) * n * 0.4, W - 0.04, z + 0.24 + r() * 0.2, 1, 1, "riverSedge", { rot: (r() - 0.5) * 0.6, wave: 0.35, tint });
      things.push({ x, z: z + 0.1, rx: n * 0.15, rz: 0.12, shade: 0.8 });
    }
    // liść lilii: płaski obrazek w skali świata, pod nim ciemniejszy brzeg, żeby miał grubość
    function pad(x, z, k, turn, y) {
      x = Math.round(x * 32) / 32; z = Math.round(z * 32) / 32;
      const flat = (y, dz, name, tint) => {
        const p = [[x - 0.5, y, z + 0.5 + dz], [x + 0.5, y, z + 0.5 + dz], [x + 0.5, y, z - 0.5 + dz], [x - 0.5, y, z - 0.5 + dz]];
        b.quad(p, [0, 1, 0], CORNERS.map((_, i) => CORNERS[(i + turn) % 4]), VX.tex.layer(name), { tint, wave: [0.22, 0.22, 0.22, 0.22] });
      };
      flat(y - 0.02, 2 * U, "riverPad" + k, [0.16, 0.3, 0.3]);
      flat(y, 0, "riverPad" + k);
      things.push({ x, z: z + 0.04, rx: [0.36, 0.27, 0.18][k], rz: [0.36, 0.27, 0.18][k], shade: 0.7 });
    }
    function pads(x, z, seed, n, blooms) {
      const r = VX.rng(seed);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + r() * 0.8 + seed, d = Math.sqrt(i) * 0.66, px = x + Math.cos(a) * d * 1.35, pz = z + Math.sin(a) * d * 0.95, k = i === 0 ? 0 : 1 + (i + seed) % 2, size = [0.46, 0.35, 0.26][k];
        const turn = Math.floor(r() * 4), y = W + 0.03 + i * 0.006;                      // każdy liść na swojej wysokości, bo zachodzą na siebie
        if ((pz > 3.2 - size && pz < 4.3 + size) || things.some((o) => o.foam && Math.abs(px - o.x) < o.rx + size && Math.abs(pz - o.z) < o.rz + size)) continue;      // tor kaczek, kamienie, łódka
        pad(px, pz, k, turn, y);
        if (i > 0 && blooms-- > 0) b.card(px + 0.08, y, pz + 0.05, 1, 1, "riverBloom" + (seed + i) % 2, { wave: 0.22, ao: [1, 0.85] });
      }
    }

    // ---------- kamienie: słupki pod obłą czaszą; równe sąsiednie słupki łączą się w jeden ----------
    function rock(x, z, w, h, d, seed, moss) {
      const S = 3, nx = Math.round(w / S), nz = Math.round(d / S), pic = "riverRock" + seed % 2, r = VX.rng(seed), o = r(), lean = (r() - 0.5) * 0.8;
      const X = Math.round(x * N - nx * S / 2), Y = W * N, Z = Math.round(z * N - nz * S / 2);
      const high = (i, j) => {
        const a = (i + 0.5) / nx * 2 - 1, q = Math.hypot(a, (j + 0.5) / nz * 2 - 1);
        return i < 0 || j < 0 || i >= nx || j >= nz || q > 1.07 ? -3 : Math.max(1, Math.round(h * Math.sqrt(1 - (q / 1.1) ** 3) * (1 + a * lean / 2) + (VX.hash(seed, i, j) - 0.5) * 1.6));
      };
      for (let j = 0; j < nz; j++) for (let i = 0, e; i < nx; i = e) {
        const y = high(i, j), l = high(i - 1, j);
        let front = y;
        for (e = i; e < nx && high(e, j) === y; e++) front = Math.min(front, high(e, j + 1));
        const low = Math.min(front, l, high(e, j)), v = (low + 3) * U;
        if (y > 0) box(X + i * S, Y + low, Z + j * S, X + e * S, Y + y, Z + (j + 1) * S, {
          front: front < y ? [pic, o + i * S * U, v] : null, left: l < y ? [pic, o + 0.37 + j * S * U, v] : null, right: high(e, j) < y ? [pic, o + 0.71 + j * S * U, v] : null,
          top: moss && y > h * 0.66 ? ["riverMoss", o + i * S * U, j * S * U] : [y > h * 0.5 ? "riverRockTop" : pic, o + i * S * U, 0.4 + j * S * U], ...UNSEEN });
      }
      things.push({ x, z, rx: w / 2 * U, rz: d / 2 * U, foam: true, shade: 0.7 });
    }
    // wodowskaz na ścianie ziemi przy dole: stoi z tej strony, z której przychodzi krowa
    function gauge(x) {
      const l = Math.round(x * N) - 4, y = W * N;
      box(l, y - 3, 16, l + 9, y + 29, 18, { front: "riverGauge", left: "riverCream", right: "riverCream" });
      box(l - 1, y + 29, 16, l + 10, y + 31, 19, { all: "riverHull", ...UNSEEN });
    }

    // ---------- łódka przy paliku, a w niej wiosła, wiaderko, wędka i kot, który zasnął przy łowieniu ----------
    function boat(x, z) {
      // odcinki od dziobu: początek, pół szerokości, wnętrze od, spód, wierzch burty (dziób wisi nad wodą)
      const HULL = [[0, 3, 0, 9, 17], [4, 7, 0, 5, 15], [8, 11, 4, 1, 13], [14, 14, 8, -3, 11], [22, 17, 12, -3, 9], [62, 16, 13, -3, 10], [70, 14, 12, -3, 11]];
      const END = 76, MID = 38, wood = (u, v) => ["riverDeck", u, v];
      as(BOAT, () => {
        HULL.forEach(([x0, half, inner, low, top], i) => {
          const x1 = i + 1 < HULL.length ? HULL[i + 1][0] : END, a = x0 - MID, c = x1 - MID, v = (low + 3) * U;
          for (const side of [1, -1]) {
            const lo = side > 0 ? inner : -half, hi = side > 0 ? half : -inner;
            const skin = side > 0 ? ["riverHull", x0 * U, v] : wood(x0 * U, 0.1), end = ["riverHull", 0.3, v], top0 = wood(x0 * U, 0.3);
            if (x0 === 22) {                            // środkowa część burty: nazwa mieści się w jednym obrazku
              box(a, low, lo, a + 4, top, hi, { front: skin, left: end, right: null, top: top0, ...UNSEEN });
              box(a + 4, low, lo, a + 36, top, hi, { front: side > 0 ? ["riverHullName", 0, 0] : skin, left: null, right: null, top: top0, ...UNSEEN });
              box(a + 36, low, lo, c, top, hi, { front: skin, left: null, right: end, top: top0, ...UNSEEN });
            } else box(a, low, lo, c, top, hi, { front: skin, left: end, right: end, top: top0, ...UNSEEN });
            box(a, top, side > 0 ? Math.max(inner, half - 3) : -half - 1, c, top + 2, side > 0 ? half + 1 : -Math.max(inner, half - 3), { all: "riverCream", ...UNSEEN });
          }
          if (inner) box(a, Math.max(low, 0), -inner, c, Math.max(low + 1, 2), inner, { top: wood(x0 * U, 0.3) }, { ao: [0.62, 0.62] });
        });
        box(-MID - 2, 12, -2, -MID, 20, 2, { all: "riverCream", ...UNSEEN });                                  // dziobnica z kółkiem na linę
        box(END - MID - 2, -3, -14, END - MID, 12, 14, { left: wood(0, 0), right: ["riverHull", 0, 0], top: "riverCream" });
        for (const bx of [-13, 11]) box(bx, 5, -16, bx + 6, 7, 16, { top: ["riverDeck", 0, 0.5], left: wood(0.2, 0.1), right: wood(0.2, 0.1), front: wood(0, 0.6) });
        // wiosła leżą na ławkach, pióra oparte o rufę
        for (const oz of [-9, 7]) {
          box(-20, 7, oz, 30, 8.6, oz + 1.6, { all: wood(0.1, 0.66), ...UNSEEN }, { tint: [1.3, 1.24, 1.1] });
          box(30, 7, oz - 1.6, 44, 8.4, oz + 3.2, { all: wood(0.4, 0.5), bottom: null }, { tint: [1.3, 1.24, 1.1] });
        }
        b.card(1.63, 0.02, 0.1, 1, 1, "riverRod", { ao: [1, 1] });
        // wiaderko
        box(-5, 2, -4, 3, 10, 4, { all: "riverDown", bottom: null, top: null }, plain("#8fa3ad"));
        box(-5.5, 9, -4.5, 3.5, 11, 4.5, { all: "riverDown", bottom: null, top: null }, plain("#b9c8cd"));
        box(-4, 9, -3, 2, 9.4, 3, { top: "riverDown" }, plain("#2f6f8f"));
        // kot śpi zwinięty na tylnej ławce, ogon zwisa i się kołysze
        const ginger = plain("#f2a04e"), stripe = plain("#cf7430"), cream = plain("#ffe9cc");
        box(8, 8, -11, 19, 13, -3, { all: "riverDown", bottom: null }, ginger);
        box(10, 13, -10, 17, 14.5, -4, { all: "riverDown", bottom: null }, ginger);
        for (const sx of [10.5, 13, 15.5]) box(sx, 8.5, -10.6, sx + 1.2, 14.8, -2.8, { all: "riverDown", ...UNSEEN }, stripe);
        box(5, 8, -6, 11, 13, 0, { all: "riverDown", bottom: null }, ginger);
        box(5.4, 13, -5, 7, 15, -3.6, { all: "riverDown", bottom: null }, stripe); box(9, 13, -5, 10.6, 15, -3.6, { all: "riverDown", bottom: null }, stripe);
        box(6.5, 8.6, 0, 9.5, 10.6, 0.8, { all: "riverDown", ...UNSEEN }, cream);
        for (const ex of [5.8, 8.8]) box(ex, 11, 0, ex + 1.6, 11.5, 0.3, { front: "riverDown" }, plain("#6b3a20"));
        box(7.6, 10.4, 0.7, 8.4, 11, 1, { front: "riverDown" }, plain("#e07a80"));
        box(18, 8, -4, 20, 10, 3, { all: "riverDown", bottom: null }, ginger); box(12, 8, 1, 20, 10, 3, { all: "riverDown", bottom: null }, stripe);
      });
      things.push({ x: x + 0.22, z, rx: 0.93, rz: 0.47, foam: true, shade: 1 });      // dziób wisi nad wodą

      // palik z liną
      const px = x - 1.72, pz = z - 0.75;
      b.box(px - 2.5 * U, W - 4 * U, pz - 2.5 * U, px + 2.5 * U, W + 24 * U, pz + 2.5 * U, { all: "riverDeck", ...UNSEEN }, { ao: [1, 0.7] });
      b.box(px - 3 * U, W + 24 * U, pz - 3 * U, px + 3 * U, W + 26 * U, pz + 3 * U, { all: "riverCream", ...UNSEEN });
      b.box(px - 3.2 * U, W + 16 * U, pz - 3.2 * U, px + 3.2 * U, W + 18.5 * U, pz + 3.2 * U, { all: "riverCream", ...UNSEEN }, { tint: [0.8, 0.74, 0.62] });
      const bow = [x - 1.24, z + 0.02], ty = W + 21 * U;
      b.quad([[px, ty - 1, pz + 0.09], [bow[0], ty - 1, bow[1]], [bow[0], ty, bow[1]], [px, ty, pz + 0.09]], [0, 0.6, 0.8], CORNERS, VX.tex.layer("riverRope"));
      things.push({ x: px, z: pz, rx: 0.07, rz: 0.07, shade: 0.7 });
    }

    // ---------- zwierzęta ----------
    function duck(n, big) {
      const body = plain(big ? "#ffffff" : "#ffd94f"), wing = plain(big ? "#e9ecf5" : "#f3bf3a"), bill = plain("#f28a2e"), eye = plain("#241d2b"), cap = plain(big ? "#ffffff" : "#e0a936");
      const S = "riverDown", part2 = { all: S, bottom: null };
      as(n, () => {
        if (big) {
          box(-9, -2, -5, 8, 3, 5, part2, body); box(-7, 3, -4, 6, 5.6, 4, part2, body); box(6, -2, -4, 10.4, 5, 4, part2, body);
          box(-12, 0.6, -3, -8, 5, 3, part2, body); box(-14.6, 4, -2, -10.4, 7.4, 2, part2, body); box(-14, 7.4, -1, -12, 8.6, 1, part2, body);
          for (const z of [-6, 5]) { box(-8, 0.6, z, 4.6, 5, z + 1, { all: "riverWing", bottom: null }, wing); box(-11, 3, z, -7, 6, z + 1, { all: "riverWing", bottom: null }, wing); }
        } else {
          box(-5, -1, -3, 4, 3, 3, part2, body); box(-6.5, 1.6, -1.5, -4, 4, 1.5, part2, body); box(-4, 3, -2, 1, 3.8, 2, part2, cap);
          for (const z of [-3.6, 3]) box(-3.6, 0.8, z, 1, 2.6, z + 0.6, part2, wing);
        }
      });
      // głowa: środek obrotu u nasady szyi
      as(n + 1, () => {
        if (big) {
          box(-2, -1, -2, 2, 5, 2, part2, body); box(-3, 4, -3, 4, 10, 3, part2, body); box(4, 5, -2, 8, 7, 2, part2, bill); box(4, 7, -1, 6, 7.6, 1, part2, bill);
          for (const z of [-3.3, 3]) box(1.4, 6.8, z, 2.8, 8.8, z + 0.3, { all: S }, eye);
        } else {
          box(-2.5, 0, -2.5, 2.8, 5, 2.5, part2, body); box(-2, 5, -1.6, 1.8, 5.8, 1.6, part2, cap); box(2.8, 1.2, -1.4, 5, 2.4, 1.4, part2, bill);
          for (const z of [-2.8, 2.5]) box(0.6, 2.4, z, 1.7, 3.8, z + 0.3, { all: S }, eye);
        }
      });
    }
    function frog() {
      const S = "riverDown", skin = plain("#8fd14a"), dark = plain("#5ea336"), belly = plain("#f1f6c8"), eye = plain("#201b28"), all = { all: S, bottom: null };
      as(FROG, () => {
        box(-3.5, 0, -3, 3, 3.4, 3, all, skin); box(-2.5, 3.4, -2.4, 2, 4.4, 2.4, all, skin); box(2.6, 0.4, -2.4, 3.4, 2, 2.4, all, belly);
        for (const z of [-3.2, 1.2]) { box(0.6, 4, z, 2.8, 6.2, z + 2, all, skin); box(2.4, 4.7, z + 0.4, 3, 6, z + 1.6, { all: S }, eye); }
        for (const z of [-5, 3]) { box(-4.4, 0, z, -0.6, 2.4, z + 2, all, dark); box(1.4, 0, z + 0.3, 3.8, 0.8, z + 1.7, all, dark); }
      });
    }
    function jumper() {
      const S = "riverDown", all = { all: S }, body = plain("#f0863a"), fin = plain("#d9542b"), eye = plain("#241d2b");
      as(FISH, () => {
        box(-10, -4, -2.5, 9, 4, 2.5, all, body); box(9, -2.6, -2, 13, 2.8, 2, all, body); box(-8, -4.8, -2, 8, -3, 2, all, plain("#ffe6c2"));
        box(-14, -2, -1.5, -10, 2, 1.5, all, body); box(-19, 1, -0.7, -13, 6, 0.7, all, fin); box(-19, -6, -0.7, -13, -1, 0.7, all, fin);
        box(-5, 4, -0.7, 4, 7, 0.7, all, fin); box(-1, -7, -0.7, 4, -4, 0.7, all, fin);
        for (const z of [-2.9, 2.5]) box(8.6, 0.6, z, 10.4, 2.4, z + 0.4, all, eye);
      });
      // plusk: wianek kropel, promień 1
      as(DROPS, () => { for (let i = 0; i < 9; i++) { const a = i * 0.7, e = 2 + i % 3 * 0.8, h = i % 2 * 14; box(Math.cos(a) * 32 - e, h - e, Math.sin(a) * 32 - e, Math.cos(a) * 32 + e, h + e, Math.sin(a) * 32 + e, { all: S, ...UNSEEN }, plain("#eafcff")); } });
    }
    // karp w dole: patrzymy na niego prawie z boku, więc o kształcie decyduje pionowy ogon i grzbiet
    function koi(n, skin, body) {
      const all = { all: skin }, tail = { all: "riverDown" }, fin = plain("#ff7a2e");
      as(n, () => {
        box(-3, -3, -2.4, 6, 2.4, 2.4, all, body); box(6, -2.2, -2, 9.4, 1.4, 2, all, body); box(9.4, -1.6, -1.3, 11, 0.4, 1.3, all, body);
        box(-7, -2, -1.8, -3, 1.8, 1.8, all, body); box(-10.6, -1.1, -1, -7, 1, 1, all, body);
        box(-15, 0.4, -0.5, -10.6, 3.8, 0.5, tail, fin); box(-15, -3.6, -0.5, -10.6, -0.4, 0.5, tail, fin);
        box(-4, 2.4, -0.5, 2.6, 4, 0.5, tail, fin); box(1.4, -4.4, -2.6, 4, -2.6, -1.6, tail, fin); box(1.4, -4.4, 1.6, 4, -2.6, 2.6, tail, fin);
      });
    }
    // czapla: szyja z głową to osobna część, obraca się u nasady; stoi przodem w lewo, więc musi mieć też tylne ściany
    function heron() {
      const S = "riverDown", all = { all: S, bottom: null }, grey = plain("#9fb1c6"), slate = plain("#56657d"), pale = plain("#fbfbf8"), dark = plain("#2a2c3e"), leg = plain("#e6b25c"), bill = plain("#f6a72e");
      as(HERON, () => {
        for (const [x, z] of [[-2, -1.9], [0.7, 0.5]]) box(x, -4, z, x + 1.5, 11, z + 1.5, all, leg);
        box(-8, 11, -3.2, 4, 16.4, 3.2, all, grey); box(-6, 16.4, -2.4, 2.4, 17.6, 2.4, all, grey); box(-4, 9.8, -2.2, 3, 11, 2.2, { all: S }, pale); box(4, 11.4, -2, 5, 15.6, 2, all, pale);
        box(-13, 10, -1.8, -8, 14.4, 1.8, all, slate);
        for (const z of [-4, 3.2]) { box(-10, 11.4, z, 1.4, 15.8, z + 0.8, { all: "riverWing", bottom: null }, grey); box(-11.6, 11, z + 0.1, -8, 13, z + 0.7, all, slate); box(1.2, 14, z, 3.6, 16.6, z + 0.9, all, dark); }
      });
      as(HERON + 1, () => {
        box(-1.4, -2, -1.6, 2, 3, 1.6, all, pale); box(0.6, 2, -1.4, 3.6, 7.4, 1.4, all, pale); box(-1.2, 6.4, -1.4, 2, 12.6, 1.4, all, pale);
        for (const z of [-1.7, 1.4]) { box(2.2, 2.6, z, 3, 7, z + 0.3, all, slate); box(0.6, 7.6, z, 1.4, 12, z + 0.3, all, slate); }
        box(-1.6, 12.4, -2, 4.4, 16, 2, all, pale); box(4.4, 12.8, -1, 13.4, 14.4, 1, all, bill); box(-6.4, 14.6, -1.2, 1.4, 16.4, 1.2, all, dark);
        for (const z of [-2.3, 2]) box(2, 13.6, z, 3.4, 15, z + 0.3, { all: S }, dark);
      });
    }
    // bóbr z patykiem w łapach; głowa i płaski ogon to osobne części
    function beaver() {
      const S = "riverDown", all = { all: S, bottom: null }, fur = plain("#cb8a4f"), dark = plain("#8a5230"), belly = plain("#f0c896"), black = plain("#2b1f1f");
      as(BEAVER, () => {
        box(-6.4, 0, -5, 4, 8, 5, all, fur); box(-5.2, 8, -4, 3.4, 11.4, 4, all, fur); box(4, 1.4, -3.6, 5.4, 9, 3.6, all, belly);
        for (const z of [-5.8, 2.6]) { box(2, 0, z, 7.4, 1.7, z + 3.2, all, dark); box(3.4, 4, z + (z < 0 ? 0 : 1.4), 8.4, 6, z + (z < 0 ? 1.8 : 3.2), all, dark); }
        box(7, 4.4, -11, 9, 6.4, 12, { all: "riverBirch", front: "riverCut" });
      });
      as(BEAVER + 1, () => {
        box(-3.4, -1.4, -4, 4.6, 6, 4, all, fur); box(4.6, -0.8, -2.8, 7.2, 3, 2.8, { all: S }, belly); box(7.2, 1.4, -1.3, 8, 3.2, 1.3, { all: S }, black); box(6.4, -2.6, -1, 7.2, -0.8, 1, { all: S }, plain("#ffb04a"));
        for (const z of [-4.8, 2.8]) box(-2, 5, z, 0.2, 7.6, z + 2, all, dark);
        for (const z of [-4.3, 4]) box(2.4, 2.4, z, 3.8, 4, z + 0.3, { all: S }, black);
      });
      as(BEAVER + 2, () => box(-12, -0.8, -3.6, 0, 0.9, 3.6, { all: "riverWing" }, plain("#6a5a58")));
    }
    // żeremie: kopiec patyków
    function lodge(x, z, seed) {
      const r = VX.rng(seed), m = new THREE.Matrix4(), e = new THREE.Euler();
      b.box(x - 0.5, W - 0.1, z - 0.24, x + 0.5, W + 0.16, z + 0.24, { all: "riverBark", ...UNSEEN }, { tint: [0.6, 0.55, 0.5] });
      for (let i = 0; i < 18; i++) {
        const h = i / 17, len = 15 - h * 7 + r() * 3, k = 1 + r() * 0.6;
        b.transform(m.makeRotationFromEuler(e.set(0, (r() - 0.5) * 2.2, (r() - 0.5) * 0.7, "YZX")).setPosition(x + (r() - 0.5) * (1 - h) * 0.9, W + 0.05 + h * 0.46, z + (r() - 0.5) * (1 - h) * 0.42 + 0.05));
        box(-len, -k, -k, len, k, k, { all: [i % 3 ? "riverBark" : "riverBirch", r(), r()], left: "riverCut", right: "riverCut", bottom: null }, { ao: [1, 0.7] });
      }
      b.transform(null);
      things.push({ x, z, rx: 0.62, rz: 0.36, foam: true, shade: 0.9 });
    }
    // żółw wygrzewa się na pływającej kłodzie; głowa to osobna część
    function turtle() {
      const S = "riverDown", all = { all: S, bottom: null }, skin = plain("#c9d158"), rim = plain("#e3c86a");
      as(LOG, () => {
        box(-28, -3, -5, 28, 2.6, 5, { all: "riverBark", left: "riverCut", right: "riverCut", bottom: null }); box(-26, 2.6, -3.6, 26, 4, 3.6, { all: ["riverBark", 0.3, 0.4], bottom: null });
        box(-20, 3, 0, -17, 10, 3, { all: "riverBark", top: "riverCut", bottom: null }); box(14, 2, -5.4, 25, 4.8, 5.4, { all: "riverMoss", bottom: null });
        box(-9, 5.6, -7, 8, 7.4, 7, all, rim); box(-8, 7.4, -6, 7, 11, 6, { all: "riverShell", bottom: null }); box(-6, 11, -4.4, 5, 13.2, 4.4, { all: ["riverShell", 0.1, 0.1], bottom: null });
        for (const z of [-8, 5]) { box(4, 4, z, 8.4, 6.2, z + 3, all, skin); box(-9.6, 4, z, -6, 6.2, z + 3, all, skin); }
        box(-12, 5.2, -1, -9, 6.6, 1, all, skin);
      });
      as(LOG + 1, () => {
        box(-2, -1.4, -1.8, 4, 1.4, 1.8, all, skin); box(3.4, -1.2, -2.6, 9, 3.6, 2.6, all, skin);
        for (const z of [-2.9, 2.6]) box(6, 1, z, 7.6, 2.7, z + 0.3, { all: S }, plain("#1f2418"));
      });
    }

    // ---------- co gdzie stoi (kolumny mapy krainy 1) ----------
    // Trzciny z dala od dołów, żeby nie zasłaniać wody, w którą można wpaść. W samych dołach nic nie wystaje:
    // liść albo kamień wyglądałby jak miejsce do postawienia nogi.
    for (const [x, z, n, tails] of [[-1.4, 1, 5, 2], [3.5, 1, 5, 2], [10.5, 0.95, 4, 1], [15.35, 1, 5, 2], [19.8, 0.95, 3, 1], [26.2, 1, 5, 2], [34.5, 0.95, 5, 2], [39.1, 1, 4, 2], [45.1, 0.95, 6, 3], [48.6, 1, 4, 1], [52, 1, 5, 2]]) clump(x, z, Math.round(x * 10) + 77, n, tails);
    for (const [x, z, w, h, d, moss] of [[1.3, 1.45, 24, 13, 15, 1], [0.55, 1.75, 14, 7, 10, 0], [17.1, 1.35, 27, 15, 17, 1], [16.35, 1.75, 13, 6, 10, 0], [28.9, 1.3, 23, 12, 14, 0], [29.6, 1.65, 13, 6, 10, 1],
      [40.9, 1.4, 25, 14, 15, 0], [41.7, 1.65, 14, 7, 10, 1], [47.2, 1.35, 20, 10, 13, 1]]) rock(x, z, w, h, d, Math.round(x * 7) + 200, moss);
    lodge(32.2, 1.4, 5);
    boat(6.9, 2.35);
    for (const [from] of pits) gauge(from - 0.3);
    for (const [x, z, n, blooms] of [[10.9, 2.15, 5, 1], [2.5, 2.4, 4, 1], [19.3, 2.2, 5, 1], [26.9, 2.3, 7, 3], [34.6, 2.3, 4, 1], [39.6, 2.3, 3, 1], [46.6, 2.3, 6, 2], [50.4, 2.3, 4, 1],
      [9.2, 5.9, 4, 1], [16.2, 5.8, 4, 1], [23.6, 6.0, 5, 2], [30.8, 5.9, 4, 1], [38.4, 5.9, 5, 1], [45.4, 5.9, 4, 1], [5.6, 8.8, 5, 1], [13, 9.6, 5, 2], [20.5, 8.7, 5, 1], [28, 9.5, 5, 2], [35.5, 8.7, 5, 1], [43, 9.5, 5, 1]]) pads(x, z, Math.round(x * 3) + 5, n, blooms);
    for (let i = 0; i < 4; i++) duck(DUCKS + i * 2, i === 0);
    frog(); jumper(); heron(); beaver(); turtle();
    for (const [x, z, rx, rz] of [[HERON_AT.x, HERON_AT.z, 0.08, 0.08], [LOG_AT.x, LOG_AT.z, 0.88, 0.17]]) things.push({ x, z, rx, rz, foam: rx > 0.5, shade: 0.8 });
    as(FLOAT, () => { box(-1.6, -1, -1.6, 1.6, 1.4, 1.6, { all: "riverDown" }); box(-1.6, 1.4, -1.6, 1.6, 3, 1.6, { all: "riverDown" }, plain("#e2463a")); box(-0.4, 3, -0.4, 0.4, 6, 0.4, { all: "riverDown" }, plain("#e2463a")); });
    for (let i = 0; i < KOIS; i++) koi(KOI + i, i % 3 ? "riverKoi" : "riverDown", plain(i % 3 ? "#ffffff" : "#ffb03a"));

    const geo = b.geometry();
    geo.setAttribute("part", new THREE.Float32BufferAttribute(Array.from({ length: b.n }, (_, i) => part[i] || 0), 1));
    return { geo, things };
  }

  // ==========================================================================
  VX.add("river", (env) => {
    const { scene, own } = env, parts = Array.from({ length: PARTS }, () => new THREE.Matrix4());
    const time = VX.clock;

    // doły w ziemi pod startem: [od kolumny, do kolumny)
    const pits = [];
    {
      const line = env.world.land.map[env.world.floorRow];
      for (let c = 0; c < line.length; c++) if (!"#XD".includes(line[c])) { const from = c; while (c < line.length && !"#XD".includes(line[c])) c++; pits.push([from, c]); }
    }

    // ---------- woda ----------
    const { geo, things } = buildLife(pits);
    own(geo);
    const sea = VX.water(env, { things, splashed: () => { scare = 1.6; } }), { small } = sea, { uWaves, uFlow } = sea.uniforms;
    // ---------- życie i jego odbicie ----------
    const alive = own(VX.tex.material({
      alpha: 0.5, wind: true, key: "river",
      extra(s) {                                       // macierz ruchomej części
        s.uniforms.uParts = { value: parts };
        s.vertexShader = `attribute float part;\nuniform mat4 uParts[ ${PARTS} ];\n` + VX.swap(s.vertexShader, "#include <beginnormal_vertex>",
          "#include <beginnormal_vertex>\n  mat4 vxPart = uParts[ int( part + 0.5 ) ];\n  objectNormal = mat3( vxPart ) * objectNormal;");
        s.vertexShader = VX.swap(s.vertexShader, "#include <project_vertex>", "transformed = ( vxPart * vec4( transformed, 1.0 ) ).xyz;\n#include <project_vertex>");
      },
    }));
    const mirror = own(new THREE.ShaderMaterial({
      uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), VX.tex.uniforms, {
        uWaves, uFlow, uParts: { value: parts }, uSun: { value: new THREE.Vector3(...env.sunDir) }, uDeep: { value: new THREE.Color("#1c5a78") },
      }),
      vertexShader: MIRROR_VERTEX, fragmentShader: MIRROR_FRAGMENT, fog: true, vertexColors: true, transparent: true, side: THREE.BackSide,
    }));
    const life = new THREE.Mesh(geo, alive), reflection = new THREE.Mesh(geo, mirror);
    life.frustumCulled = reflection.frustumCulled = false;     // ruchome części wychodzą poza obrys siatki
    reflection.renderOrder = -1;                               // przed innymi przezroczystymi rzeczami, bo leży na wodzie, a one są nad nią
    scene.add(life, reflection);

    // ---------- ruch ----------
    const at = new THREE.Vector3(), turn = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, "YZX"), grow = new THREE.Vector3(1, 1, 1);
    // część n: miejsce, obrót w poziomie, dziób w górę, przechył na bok, skala
    function place(n, x, y, z, yaw = 0, nose = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
      return parts[n].compose(at.set(x, y, z), turn.setFromEuler(tilt.set(roll, yaw, nose)), grow.set(sx, sy, sz));
    }
    const hide = (n) => place(n, 0, -50, 0, 0, 0, 0, 0);
    for (let i = 1; i < PARTS; i++) hide(i);

    // Kaczka krąży w okolicy środka kadru, kaczątka płyną jej śladem. Gdy krowa ucieknie za daleko,
    // rodzina wpływa w kadr od nowa z tej strony, w którą krowa idzie.
    const LANE = 3.7, GAP = 0.04, MARKS = 96, trail = new Float32Array(MARKS * 2), swim = sea.uniforms.uSwim.value;
    const duck = { x: 0, z: LANE, yaw: 0, way: 1, speed: 0.3, mark: 0, since: 0, fresh: true };
    function launch(x, way) {
      duck.x = x; duck.z = LANE; duck.way = way; duck.yaw = way > 0 ? 0 : -Math.PI; duck.speed = 0.4; duck.mark = 0; duck.since = 0;
      for (let i = 0; i < MARKS; i++) { trail[i * 2] = x - way * i * GAP; trail[i * 2 + 1] = LANE; }
    }
    // punkt śladu `back` jednostek za matką (wynik w at)
    function behind(back) {
      const f = Math.max(0, (back - duck.since) / GAP), i = Math.min(MARKS - 2, Math.floor(f)), q = Math.min(1, f - i);
      const a = (duck.mark + i) % MARKS * 2, c = (duck.mark + i + 1) % MARKS * 2;
      return at.set(VX.lerp(trail[a], trail[c], q), 0, VX.lerp(trail[a + 1], trail[c + 1], q));
    }
    function moveDucks(dt) {
      const t = time.t, look = env.look.x, out = env.frame ? env.frame.cols / 2 + 3 : 14;
      if (duck.fresh) { duck.fresh = false; launch(env.world.menu ? look - 1.5 : 4.4, 1); }      // kamera już stoi, w reset() jeszcze nie
      if (Math.abs(duck.x - look) > out + 2) launch(look + (duck.x < look ? out : -out), duck.x < look ? -1 : 1);
      const goal = VX.clamp(look + Math.sin(t * 0.07) * 2.6, 3, env.world.cols - 3), ahead = (goal - duck.x) * duck.way;
      if (ahead < -1.6) duck.way = -duck.way;
      const want = duck.way > 0 ? 0 : -Math.PI, turning = Math.abs(want - duck.yaw) > 0.3;      // zawraca przodem do widza
      // w zakręcie zwalnia: rozpędzona zatoczyłaby koło aż w liście lilii
      duck.speed = VX.approach(duck.speed, turning ? 0.3 : VX.clamp(0.3 + Math.abs(ahead) * 0.09, 0.32, 0.95), turning ? 5 : 1.2, dt);
      duck.yaw += VX.clamp(want - duck.yaw, -1.3 * dt, 1.3 * dt);
      const lane = LANE + Math.sin(t * 0.13) * 0.25, yaw = duck.yaw + VX.clamp((duck.z - lane) * 0.7, -0.45, 0.45) * Math.cos(duck.yaw);
      const mx = Math.cos(yaw) * duck.speed * dt, mz = -Math.sin(yaw) * duck.speed * dt;
      duck.x += mx; duck.z += mz; duck.since += Math.hypot(mx, mz);
      while (duck.since >= GAP) {
        duck.since -= GAP; duck.mark = (duck.mark + MARKS - 1) % MARKS;
        trail[duck.mark * 2] = duck.x; trail[duck.mark * 2 + 1] = duck.z;
      }
      // co kilka sekund ktoś coś robi: kaczątko nurkuje z kuprem w górze albo matka się ogląda
      const slot = Math.floor(t / 3.4), u = t / 3.4 - slot, who = Math.floor(VX.hash(slot, 91) * 5);
      const act = VX.smoothstep(0.05, 0.2, u) * (1 - VX.smoothstep(0.55, 0.7, u));
      place(DUCKS, duck.x, W + Math.sin(t * 1.9) * 0.012, duck.z, yaw, Math.sin(t * 1.3) * 0.03, Math.sin(t * 1.7) * 0.04);
      place(DUCKS + 1, 7 * U, 4 * U + Math.sin(t * 3.4) * 0.006, 0, who > 2 ? act * (who > 3 ? 1.9 : -1.2) : Math.sin(t * 0.6) * 0.25, Math.sin(t * 3.4) * 0.05).premultiply(parts[DUCKS]);
      swim[0].set(duck.x, duck.z, Math.cos(yaw) * duck.speed, -Math.sin(yaw) * duck.speed);
      for (let i = 1; i < 4; i++) {
        const back = 0.42 + i * 0.4, n = DUCKS + i * 2;
        behind(back - 0.08); const fx = at.x, fz = at.z;
        behind(back + 0.08); const face = Math.atan2(-(fz - at.z), fx - at.x), dive = who === i - 1 ? act : 0;
        const x = (fx + at.x) / 2 - Math.sin(face) * Math.sin(t * 0.9 + i * 2) * 0.05, z = (fz + at.z) / 2 + Math.sin(t * 0.9 + i * 2) * 0.05;
        if (dive > 0.3 && duck.dived !== slot) { duck.dived = slot; small(x, z, 0.5); }
        place(n, x, W + Math.sin(t * 2.6 + i * 1.7) * 0.012 - dive * 0.02, z, face + Math.sin(t * 5.2 + i * 2) * 0.07, Math.sin(t * 2.1 + i) * 0.05 - dive * 1.35, Math.sin(t * 2.9 + i) * 0.07);
        place(n + 1, 3 * U, 2 * U, 0, Math.sin(t * 0.8 + i * 2.1) * 0.35, Math.sin(t * 5.2 + i) * 0.07).premultiply(parts[n]);
        swim[i].set(x, z, Math.cos(face) * duck.speed * (1 - dive), -Math.sin(face) * duck.speed * (1 - dive));
      }
    }

    // Żaba siedzi na liściu; gdy krowa przechodzi nad nią, skacze do wody i po chwili wraca.
    const LEAF = { x: 10.9, z: 2.15 }, POND = { x: 11.75, z: 2.95 }, frog = { from: -99 };
    function moveFrog() {
      const t = time.t, u = t - frog.from, w = env.world;
      if (u > 9 && !w.menu && Math.abs(env.hero.x - LEAF.x) < 1.1) { frog.from = t; frog.wet = false; return; }
      if (u < 0.5) {                                                 // skok
        const q = u / 0.5;
        place(FROG, VX.lerp(LEAF.x, POND.x, q), W + 0.03 + Math.sin(q * Math.PI) * 0.5 - q * 0.1, VX.lerp(LEAF.z, POND.z, q), -0.75, 0.5 - q * 1.3);
      } else if (u < 7.6) {
        if (!frog.wet) { frog.wet = true; small(POND.x, POND.z, 1); }
        hide(FROG);
      } else if (u < 8) {                                            // powrót na liść
        const q = (u - 7.6) / 0.4;
        if (frog.wet) { frog.wet = false; small(LEAF.x + 0.5, LEAF.z + 0.4, 0.6); }
        place(FROG, VX.lerp(LEAF.x + 0.5, LEAF.x, q), W + 0.03 + Math.sin(q * Math.PI) * 0.3, VX.lerp(LEAF.z + 0.4, LEAF.z, q), 2.4, 0.2);
      } else place(FROG, LEAF.x, W + 0.036, LEAF.z, -1.1, 0, 0, 1, 1 + Math.max(0, Math.sin(t * 2.2)) * 0.07);
    }

    // Ryba wyskakuje co kilka sekund z rzeki za grzbietem. Miejsce wybiera dopiero w chwili skoku i według
    // samej kamery, więc jest w kadrze i w grze, i w menu. Szukamy go w płaszczyźnie gry: nie tuż przy krowie,
    // bo tam patrzy gracz, i nie za końcem mapy, bo zasłoniłby ją wysoki brzeg. Skok wypada na tej samej linii wzroku.
    const HOP = 1.15, SHY = 1.7, fish = { next: 0, from: -99, x: 0, z: 0, way: 1, count: 0, wet: 0, splash: -99, sx: 0 };
    function hop() {
      const n = ++fish.count, cam = env.camera, eye = cam.position, cow = env.hero.x, end = env.world.cols - 1;
      fish.from = time.t; fish.next = time.t + 6 + VX.hash(n, 5) * 7; fish.wet = 0;
      fish.way = VX.hash(n, 6) < 0.5 ? -1 : 1; fish.z = -16.4 - VX.hash(n, 7) * 2.2;
      const half = Math.tan(cam.fov * Math.PI / 360) * cam.aspect * Math.hypot(eye.z, eye.y - env.look.y);
      let x = VX.clamp(env.look.x + (VX.hash(n, 8) * 2 - 1) * half * 0.74, 1, end);
      if (Math.abs(x - cow) < SHY) x = cow + ((x < cow && cow - SHY > 1) || cow + SHY > end ? -SHY : SHY);
      fish.x = eye.x + (x - eye.x) * (eye.z - fish.z) / eye.z;
    }
    function splash(side) {
      fish.wet++; fish.splash = time.t; fish.sx = fish.x + side * fish.way * 0.72; small(fish.sx, fish.z, 1);
    }
    function moveFish() {
      const t = time.t;
      if (t >= fish.next && env.camera.position.z > 1) hop();
      const u = (t - fish.from) / HOP, s = (t - fish.splash) / 0.55;
      if (u <= 1) {
        place(FISH, fish.x + fish.way * (u - 0.5) * 1.7, W - 0.45 + 4 * u * (1 - u) * 1.55, fish.z, fish.way > 0 ? 0 : Math.PI, Math.atan2(6.2 * (1 - 2 * u), 1.7), Math.sin(u * 9) * 0.2, 1.25);
        if (!fish.wet && u > 0.08) splash(-1); else if (fish.wet === 1 && u > 0.92) splash(1);
      } else hide(FISH);
      if (s < 1) place(DROPS, fish.sx, W + Math.sin(s * Math.PI) * 0.5, fish.z, 0, 0, 0, 0.12 + s * 0.42, 0.5); else hide(DROPS);
    }

    const BOATX = 6.9, BOATZ = 2.35, FLOATX = 8.98, FLOATZ = 2.45;
    let bite = -1;
    function moveBoat() {
      const t = time.t, slot = Math.floor(t / 8), u = t / 8 - slot, tug = u < 0.16 && VX.hash(slot, 17) < 0.7 ? Math.abs(Math.sin(u / 0.16 * Math.PI * 2)) : 0;
      place(BOAT, BOATX, W + Math.sin(t * 1.1) * 0.014, BOATZ, 0.05 + Math.sin(t * 0.35) * 0.012, Math.sin(t * 0.8) * 0.01, Math.sin(t * 1.05 + 1) * 0.022);
      place(FLOAT, FLOATX, W + Math.sin(t * 1.7) * 0.01 - tug * 0.09, FLOATZ, 0, Math.sin(t * 1.3) * 0.12, Math.sin(t * 1.5 + 1) * 0.1);
      if (tug > 0.5 && bite !== slot) { bite = slot; small(FLOATX, FLOATZ, 0.45); }
    }
    // Czapla co kilkanaście sekund celuje dziobem w wodę; gdy krowa jest blisko, prostuje szyję i patrzy.
    const near = (x, reach) => !env.world.menu && Math.abs(env.hero.x - x) < reach;
    let struck = -1, alert = 0;
    function moveHeron(dt) {
      const t = time.t, slot = Math.floor(t / 9), u = t - slot * 9;
      alert = VX.approach(alert, near(HERON_AT.x, 2.2) ? 1 : 0, 6, dt);
      const strike = (VX.smoothstep(5, 5.2, u) - VX.smoothstep(5.7, 6.6, u)) * (1 - alert), aim = VX.smoothstep(4, 4.8, u) * (1 - VX.smoothstep(5, 5.1, u)) * (1 - alert);
      place(HERON, HERON_AT.x, W, HERON_AT.z, Math.PI + 0.35, 0, 0, 1.16);
      place(HERON + 1, 3 * U, (15 + alert * 1.4) * U, 0, alert * 0.5 + Math.sin(t * 0.45) * 0.3 * (1 - aim) * (1 - strike), aim * 0.22 - strike * 1.62 + Math.sin(t * 0.9) * 0.02, 0).premultiply(parts[HERON]);
      if (strike > 0.8 && struck !== slot) { struck = slot; small(HERON_AT.x - 0.57, HERON_AT.z + 0.21, 0.7); }
    }
    // Bóbr gryzie patyk; gdy krowa podchodzi, plaska ogonem o wodę i zamiera.
    const beaver = { from: -99, hits: 0 };
    function moveBeaver() {
      const t = time.t, u = t - beaver.from, still = VX.smoothstep(1.1, 1.3, u) * (1 - VX.smoothstep(3.4, 4, u)), gnaw = VX.smoothstep(0.1, 0.4, Math.sin(t * 0.9)) * (u > 4 ? 1 : 0);
      if (u > 7 && near(BEAVER_AT.x, 1.6)) { beaver.from = t; beaver.hits = 0; }
      const slap = u < 1.1 ? Math.max(0, Math.sin(u / 1.1 * Math.PI * 2 - 0.4)) : 0;
      if (beaver.hits < 1 && u > 0.6 && u < 1.1) { beaver.hits = 1; small(BEAVER_AT.x - 0.62, BEAVER_AT.z + 0.3, 1); }
      place(BEAVER, BEAVER_AT.x, W + 0.03, BEAVER_AT.z, -0.5, 0, 0, 1.2);
      place(BEAVER + 1, 3.4 * U, 12.6 * U, 0, still * -0.7 + Math.sin(t * 0.5) * 0.25 * (1 - gnaw), gnaw * (Math.sin(t * 21) * 0.08 - 0.3) + still * 0.12, 0).premultiply(parts[BEAVER]);
      place(BEAVER + 2, -6 * U, 1 * U, 0, Math.sin(t * 0.7) * 0.12, -slap * 0.95, 0).premultiply(parts[BEAVER]);
    }
    // Żółw chowa głowę, gdy krowa jest blisko, i wysuwa ją powoli, kiedy pójdzie dalej.
    let shy = 0;
    function moveTurtle(dt) {
      const t = time.t;
      shy = VX.approach(shy, near(LOG_AT.x, 1.7) ? 1 : 0, near(LOG_AT.x, 1.7) ? 9 : 0.9, dt);
      place(LOG, LOG_AT.x + Math.sin(t * 0.23) * 0.05, W + Math.sin(t * 0.9) * 0.012, LOG_AT.z, 0.1 + Math.sin(t * 0.31) * 0.03, Math.sin(t * 0.7) * 0.012, Math.sin(t * 0.85) * 0.05);
      place(LOG + 1, (7.4 - shy * 9) * U, 8.2 * U, 0, Math.sin(t * 0.55) * 0.5 * (1 - shy), Math.sin(t * 0.8) * 0.12 + 0.1, 0).premultiply(parts[LOG]);
    }
    // Karpie krążą w dołach pod taflą, w równych odstępach. Ich koło jest pochylone: bliżej widza płyną
    // głębiej, dalej płycej, więc mijające się ryby są na ekranie jedna nad drugą, a nie jedna w drugiej.
    // Ujemna skala z: lustro rysuje ściany odwrócone, a one nie są odbite.
    const homes = pits.flatMap(([from, to]) => { const n = to - from > 3 ? 3 : 2; return Array.from({ length: n }, (_, i) => ({ x: (from + to) / 2, reach: (to - from) / 2 - 0.45, deep: n > 2 ? 0.5 : 0.3, turn: i / n * Math.PI * 2 + 1 })); });
    let scare = 0;                                                       // po plusku krowy uciekają w głąb i wracają powoli
    function moveKoi(dt) {
      const t = time.t;
      scare = Math.max(0, scare - dt * 0.4);
      for (let i = 0; i < KOIS; i++) {
        const home = homes[i];
        if (!home) { hide(KOI + i); continue; }
        const q = t * 0.34 / Math.sqrt(home.reach) + home.turn, a = q + Math.sin(q * 2) * 0.25, dx = -Math.sin(a) * home.reach, dz = Math.cos(a) * home.deep;
        place(KOI + i, home.x + Math.cos(a) * home.reach, W - 0.46 - Math.sin(a) * 0.17 - VX.smoothstep(0, 1, scare) * 0.7, -0.6 + Math.sin(a) * home.deep, Math.atan2(-dz, dx) + Math.sin(t * 4 + i) * 0.1, Math.atan2(-Math.cos(a) * 0.12, Math.hypot(dx, dz)), 0, 1, 1, -1);
      }
    }

    return {
      reset() { sea.reset(); duck.fresh = true; frog.from = beaver.from = -99; fish.next = time.t + 3; },
      on(type) { if (type === "break" || type === "restore") sea.changed(); },
      update(dt) { sea.update(); moveBoat(); moveDucks(dt); moveFrog(); moveHeron(dt); moveBeaver(); moveTurtle(dt); moveFish(); moveKoi(dt); },
    };
  }, "cow");
})();
