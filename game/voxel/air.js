// ==========================================================================
//  Powietrze: niebo, słońce, chmury, bociany i pasma wzgórz w oddali (za z = -78).
//
//  W grze kamera patrzy zawsze pod tym samym kątem, więc horyzont leży na 21% wysokości ekranu przy
//  każdym kształcie okna, a nad nim widać tylko 6,7° nieba. Dlatego wzgórza są niskie, a chmury wiszą tuż
//  nad nimi. Menu stoi bliżej krowy, patrzy prawie poziomo i widzi dwa razy więcej nieba: słońce i chmury
//  wchodzą tam wyżej, nad tytuł (sky.lift). Wierzchów chmur nie widać nigdy, bo kamera jest niżej: ich bryłę
//  robi barwa ścian przednich.
//
//  Trzy siatki, każda rysowana jednym poleceniem: niebo ze słońcem (własny shader), wzgórza (stoją)
//  i to, co płynie (chmury, bociany). Mgłę wzgórz i chmur liczymy sami, bo wspólna jest pełna już przy
//  z = -120. Jej siła 0..1 siedzi w block.w, czyli w parametrze wave Buildera: te siatki nie kołyszą
//  się na wietrze.
// ==========================================================================
"use strict";
(() => {
  const { clamp, lerp, smoothstep, hash, noise } = VX;
  const N = VX.TEXELS, DEG = Math.PI / 180, paint = VX.tex.painter("cow");

  // ---------- obrazki ----------
  // Z daleka piksel ekranu to 1-2 piksele obrazka, więc plamy mają co najmniej 4 piksele.
  // Barwę pól, lasów i domów nadaje dopiero dyeFor(); tu liczy się rysunek.
  const RAMP = {
    meadow: ["#4f9438", "#62a841", "#78bb4b", "#90cd58", "#a9dc6b"],
    forest: ["#1f5a33", "#2b703c", "#3b8748", "#529d55", "#70b564"],
    cloud:  ["#e6ecf5", "#f0f4fa", "#f8fafd", "#ffffff"],
    sun:    ["#ff9f3a", "#ffb93f", "#ffd24e", "#ffe678", "#fff4b4", "#fffbe0"],
    wall:   ["#cfc6b4", "#e2dac9", "#f1ebdd", "#fbf8ef"],
    roof:   ["#8e3a2c", "#a94a34", "#c25d40", "#d67650"],
    copper: ["#3f7f74", "#549588", "#6cab9b", "#8cc3b1"],
    glass:  ["#46546b", "#5d6f8a", "#8299b4"],
    door:   ["#6b4a35", "#84603f"],
    feather: ["#c9ccd6", "#e4e6ec", "#f6f7fa", "#ffffff"],
    dark:   ["#23242e", "#30323f", "#434657"],
    beak:   ["#b8361f", "#d94b2a", "#ee6a3c"],
  };
  const patches = (ramp, mid, cells, amp) => (t) => t.fill(RAMP[ramp], (x, y) => mid + (t.noise(x, y, cells) - 0.5) * amp + (t.noise(x, y, cells * 2, 5) - 0.5) * amp * 0.6);
  for (const i of [0, 1]) {
    paint("airMeadow" + i, patches("meadow", 0.52, 4, 0.4));
    paint("airCloud" + i, patches("cloud", 0.62, 4, 0.7));
    // korony drzew: kule jaśniejsze z lewej góry, ciemne przerwy między nimi
    paint("airForest" + i, (t) => {
      t.fill(RAMP.forest, 0.14);
      for (let k = 0; k < 26; k++) {
        const x = t.rand() * N, y = t.rand() * N, r = 3.5 + t.rand() * 2.5, v = 0.38 + t.rand() * 0.2;
        t.blob(x + 0.5, y + 0.8, r, r, RAMP.forest, v - 0.14, 0, 0.1);
        t.blob(x, y, r * 0.9, r * 0.9, RAMP.forest, v, 0, 0.1);
        t.blob(x - r * 0.25, y - r * 0.3, r * 0.5, r * 0.5, RAMP.forest, v + 0.22, 0, 0.1);
      }
    });
  }
  // wioska: jedna ściana domu = cały obrazek
  const plaster = (t) => t.fill(RAMP.wall, (x, y) => 0.7 - y / N * 0.2 + (t.noise(x, y, 6) - 0.5) * 0.25);
  const pane = (t, x, y, w, h) => t.rect(x - 1, y - 1, x + w, y + h, RAMP.wall, 0.98).rect(x, y, x + w - 1, y + h - 1, RAMP.glass, (a, b) => a - x < 2 && b - y < 3 ? 0.9 : 0.3);
  paint("airWall", plaster);
  paint("airHouse", (t) => { plaster(t); pane(t, 4, 9, 7, 9); pane(t, 21, 9, 7, 9); t.rect(13, 12, 18, 31, RAMP.door, 0.6); t.rect(0, 28, 31, 31, RAMP.wall, 0.15); });
  paint("airNave", (t) => { plaster(t); for (const x of [4, 13, 22]) pane(t, x, 9, 5, 14); t.rect(0, 28, 31, 31, RAMP.wall, 0.15); });
  paint("airTower", (t) => { plaster(t); pane(t, 11, 4, 10, 11); t.blob(16, 23, 6, 6, RAMP.wall, 0.99, 0, 0); t.line(16, 23, 16, 19, RAMP.dark, 0.2); t.line(16, 23, 19, 24, RAMP.dark, 0.2); });
  paint("airRoof", (t) => t.fill(RAMP.roof, (x, y) => 0.62 - (y % 8 > 5 ? 0.3 : 0) + ((x + (y >> 3) * 4) % 8 === 0 ? -0.16 : 0) + (t.noise(x, y, 8) - 0.5) * 0.25));
  paint("airCopper", (t) => t.fill(RAMP.copper, (x, y) => 0.55 + (x % 8 < 2 ? 0.2 : 0) + (t.noise(x, y, 4) - 0.5) * 0.3));
  // bocian: białe pióra, czarne końce skrzydeł, czerwony dziób i nogi
  paint("airFeather", patches("feather", 0.7, 4, 0.4));
  paint("airDark", patches("dark", 0.5, 4, 0.4));
  paint("airBeak", patches("beak", 0.5, 4, 0.3));
  // słońce: krążek z dużych pikseli, jaśniejszy z lewej u góry; promienie osobno, bo wolno tętnią
  paint("airSun", (t) => {
    t.clear();
    for (let y = 8; y < 24; y++) for (let x = 8; x < 24; x++) {
      const e = Math.hypot(x - 14.3, y - 14.3);
      if (Math.hypot(x - 15.5, y - 15.5) < 7.6) t.put(x, y, RAMP.sun, e < 2.6 ? 0.92 : e < 4.6 ? 0.75 : e < 6.6 ? 0.58 : e < 7.8 ? 0.42 : 0.25);
    }
  }, { dither: 0 });
  paint("airRays", (t) => {
    t.clear();
    const dot = (x, y) => t.put(x, y, RAMP.sun, 0.7);
    for (let s = 0; s < 3; s++) for (const w of [15, 16]) { dot(w, 4 - s); dot(w, 27 + s); dot(4 - s, w); dot(27 + s, w); }
    for (let s = 0; s < 3; s++) for (const [a, b] of [[7 - s, 7 - s], [6 - s, 7 - s], [7 - s, 6 - s]]) { dot(a, b); dot(31 - a, b); dot(a, 31 - b); dot(31 - a, 31 - b); }
  }, { dither: 0 });

  // ---------- barwy i światło ----------
  // Ile światła (liniowo, r g b) pada na ścianę o normalnej n. To samo liczy shader, więc podzielenie przez
  // tę wartość pozwala zadać barwę, jaką ściana ma mieć na ekranie.
  function lightOn(env, n) {
    const L = env.light, lin = (hex) => VX.rgb(hex).map(VX.linear), sun = lin(L.sunColor), sky = lin(L.sky), ground = lin(L.ground);
    const d = Math.max(0, n[0] * env.sunDir[0] + n[1] * env.sunDir[1] + n[2] * env.sunDir[2]) * L.sunPower / Math.PI, up = n[1] * 0.5 + 0.5;
    return [0, 1, 2].map((i) => sun[i] * d + lerp(ground[i], sky[i], up) * L.ambient / Math.PI);
  }
  const averages = new Map();                   // średnia barwa obrazka, liniowo
  function averageOf(name) {
    if (!averages.has(name)) {
      const px = VX.tex.pixels(name), sum = [0, 0, 0];
      for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += VX.linear(px[i + c]);
      averages.set(name, sum.map((v) => v / (px.length / 4)));
    }
    return averages.get(name);
  }
  // obrazek z takim barwnikiem, że ściana w świetle light ma średnio barwę hex (bez mgły)
  function dyeFor(name, hex, light) {
    const mean = averageOf("air" + name);
    return { layer: VX.tex.layer("air" + name), tint: VX.rgb(hex).map((v, i) => VX.linear(v) / light[i] / mean[i]) };
  }
  const blend = (a, b, k) => "#" + VX.rgb(a).map((v, i) => Math.round(lerp(v, VX.rgb(b)[i], k)).toString(16).padStart(2, "0")).join("");

  // wspólny materiał klocków, tylko z mgłą z wierzchołków; vertex = ruch w shaderze
  const airy = (key, vertex, sky) => VX.tex.material({
    key: "air" + key,
    extra(s) {
      s.vertexShader = VX.swap(s.vertexShader, "#include <begin_vertex>", "#include <begin_vertex>\n" + vertex);
      s.fragmentShader = VX.swap(s.fragmentShader, "#include <fog_fragment>", "#ifdef USE_FOG\n  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, vBlock.w );\n#endif");
      if (!sky) return;
      // chmura przed słońcem świeci w tym miejscu na ciepło, więc słońce nigdy nie znika bez śladu
      s.uniforms.uSun = sky.mesh.material.uniforms.uSun; s.uniforms.uLift = sky.lift;
      s.vertexShader = "attribute vec4 drift;\nuniform vec3 uSun;\nuniform float uLift;\nvarying float vWarm;\n" + VX.swap(s.vertexShader, "#include <project_vertex>", `#include <project_vertex>
  vec3 toSun = mat3( viewMatrix ) * uSun;
  vWarm = exp( length( mvPosition.xy / mvPosition.z - toSun.xy / toSun.z ) / ${-9 * SKY.texel} );`);
      s.fragmentShader = "varying float vWarm;\n" + VX.swap(s.fragmentShader, "#include <dithering_fragment>", "gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 1.0, 0.91, 0.56 ), 0.8 * vWarm );");
    },
  });

  // ---------- niebo ----------
  const SKY = {
    top: "#3f94e0", mid: "#8fcdf3",       // góra ekranu i środek; przy horyzoncie barwa mgły z view.js
    rise: 6.6,                            // pełny błękit na tej wysokości nad horyzontem (stopnie)
    // Słońce w bok: część połowy szerokości ekranu. Gdy krowa idzie w prawo, kamera skręca i słońce wypada
    // między panelem kilofa a nazwą krainy, na początku obok wiatraka, więc widać je całe, z promieniami.
    // Wysokość liczymy od górnej krawędzi ekranu (sunDown stopni, w menu trochę mniej), bo menu patrzy bardziej
    // poziomo i widzi dwa razy więcej nieba: słońce stoi tam nad tytułem, a po STARCIE zjeżdża razem z obrazem.
    sunAt: -0.14, sunDown: 3.45,
    game: 6.7, menu: 12.6,                // tyle stopni nieba nad horyzontem widać w grze i w menu
    texel: 0.0027,                        // tangens kąta na jeden piksel słońca
  };

  function makeSky(env) {
    const color = (hex) => ({ value: new THREE.Vector3(...VX.rgb(hex).map((v) => v / 255)) });
    const mat = env.own(new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        uBlocks: VX.tex.uniforms.uBlocks, uTime: VX.tex.uniforms.uTime,
        uHaze: color(env.light.haze), uMid: color(SKY.mid), uTop: color(SKY.top),
        uSun: { value: new THREE.Vector3(0, 0, -1) },
        uLayers: { value: new THREE.Vector2(VX.tex.layer("airSun"), VX.tex.layer("airRays")) },
      },
      vertexShader: `
varying vec3 vRay;
varying vec2 vScreen, vSun;
uniform vec3 uSun;
void main() {
  // promień wzroku przez ten punkt ekranu: najpierw w osiach kamery, potem świata
  vec3 ray = vec3( ( position.x + projectionMatrix[2][0] ) / projectionMatrix[0][0], ( position.y + projectionMatrix[2][1] ) / projectionMatrix[1][1], -1.0 );
  vRay = ray * mat3( viewMatrix );
  vec3 sun = mat3( viewMatrix ) * uSun;
  vScreen = ray.xy; vSun = sun.xy / max( 0.001, -sun.z );
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,
      fragmentShader: `
varying vec3 vRay;
varying vec2 vScreen, vSun;
uniform highp sampler2DArray uBlocks;
uniform vec3 uHaze, uMid, uTop;
uniform vec2 uLayers;
uniform float uTime;
// piksele obrazka z wygładzonym brzegiem, jak w materiale klocków
vec4 texel( vec2 px, float layer ) {
  vec2 w = max( fwidth( px ), vec2( 1e-4 ) ), f = fract( px );
  vec2 s = floor( px ) + clamp( f / w, 0.0, 0.5 ) + clamp( ( f - 1.0 ) / w + 0.5, 0.0, 0.5 );
  return linearToOutputTexel( textureLod( uBlocks, vec3( s / ${N}.0, layer ), 0.0 ) );
}
void main() {
  float up = clamp( normalize( vRay ).y / ${Math.sin(SKY.rise * DEG).toFixed(5)}, 0.0, 1.0 );
  vec3 color = mix( mix( uHaze, uMid, smoothstep( 0.0, 0.55, up ) ), uTop, smoothstep( 0.2, 1.1, up ) );
  // blask, a na nim krążek z promieniami; długie i krótkie promienie tętnią na przemian
  vec2 at = ( vScreen - vSun ) / ${SKY.texel}, px = at + ${N / 2}.0;
  float r = length( at );
  color = mix( color, vec3( 1.0, 0.965, 0.80 ), 0.62 * exp( -r / 13.0 ) + 0.20 * exp( -r / 48.0 ) );
  if ( all( greaterThan( px, vec2( 0.5 ) ) ) && all( lessThan( px, vec2( ${N - 0.5} ) ) ) ) {
    vec4 rays = texel( px, uLayers.y ), disc = texel( px, uLayers.x );
    float beat = sin( uTime * 0.9 ) * ( abs( abs( at.x ) - abs( at.y ) ) < 5.0 ? 0.22 : -0.22 );
    color = mix( color, rays.rgb, rays.a * ( 0.58 + beat ) );
    color = mix( color, disc.rgb, disc.a );
  }
  // szum o sile pół stopnia jasności rozbija pasy na przejściu barw
  float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
  gl_FragColor = vec4( color + grain / 255.0, 1.0 );
}`,
    }));
    const mesh = new THREE.Mesh(env.own(new THREE.PlaneGeometry(2, 2)), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1000;                  // na końcu: karta nie maluje nieba tam, gdzie coś je zasłania
    env.scene.add(mesh);
    return {
      mesh, sun: mat.uniforms.uSun.value, reach: 14.5 * SKY.texel,          // reach = tangens kąta od środka słońca do końca promieni
      lift: { value: 0 },                     // 0 = kadr gry, 1 = kadr menu (dużo nieba)
      // Prawdziwe słońce (env.sunDir) świeci zza pleców widza, z lewej u góry. To na niebie stoi po tej samej
      // stronie ekranu przy każdym kształcie okna; obrót kamery przesuwa je jak wszystko w oddali.
      aim() {
        const q = env.camera.quaternion, down = Math.asin(2 * (q.y * q.z - q.x * q.w)), half = env.camera.fov * DEG / 2;   // down = o tyle kamera pochyla się w dół
        const top = half - down, lift = this.lift.value = clamp((top / DEG - SKY.game) / (SKY.menu - SKY.game), 0, 1);
        const side = Math.atan(SKY.sunAt * env.camera.aspect * Math.tan(half)), h = top - (SKY.sunDown - 0.55 * lift) * DEG;
        mat.uniforms.uSun.value.set(Math.sin(side) * Math.cos(h), Math.sin(h), -Math.cos(side) * Math.cos(h));
      },
    };
  }

  // ---------- wzgórza ----------
  // Pasmo to schodki z klocków: szerokość i głębokość S, stopień Q, od z w głąb na deep klocków.
  // Kształt = najwyższa z kopuł ustawionych w rzędach (rows); base = dno dolin, peak = jak ostry szczyt.
  // Dno ostatniego pasma leży wyżej niż oczy kamery z najwyższej półki, więc zawsze zasłania ono horyzont.
  // Mgła leży nisko: thick to jej siła u stóp pasma (y = low), clear na grzbiecie (y = high), w skali
  // od 0 (tyle, ile view.js daje końcowi pól farmy) do 1 (sama mgła).
  // wood, grass: barwy lasu i łąki oglądanych z bliska, w słońcu; fields = jak bardzo odróżniają się uprawy;
  // forest = próg lasu (im wyższy, tym mniej lasu; 2 = wcale), trees = las z osobnych drzew;
  // shift = przesunięcie szczytów w bok, dobrane tak, żeby pod słońcem wypadała przełęcz.
  const MIDDLE = 24.5, WALK = 17;             // środek mapy i tyle kamera odchodzi od niego w bok
  const RANGES = [
    { S: 2, Q: 0.5, z: -76, deep: 15, base: 0.9, wood: "#4b8a40", grass: "#8fc94c", clear: 0, thick: 0.04, low: 0.9, high: 5, forest: 0.67, fields: 1, trees: true,
      rows: [{ z: -89, rz: 11, rx: [11, 18], h: [2.4, 4.2], step: 20 }, { z: -102, rz: 15, rx: [14, 22], h: [4.4, 7], step: 24 }] },
    { S: 2.5, Q: 0.625, z: -112, deep: 13, base: 2, wood: "#4a8356", grass: "#8cc067", clear: 0.08, thick: 0.6, low: 3.5, high: 8.5, forest: 0.57, fields: 0.6,
      rows: [{ z: -122, rz: 14, rx: [16, 26], h: [4.8, 7.4], step: 30 }, { z: -139, rz: 18, rx: [18, 32], h: [7, 10.4], step: 34 }],
      village: { x: 52, z: -132, rx: 22, rz: 17, h: 9 } },
    { S: 3, Q: 0.75, z: -160, deep: 14, base: 3, wood: "#3f7a76", grass: "#6aab90", clear: 0.14, thick: 0.74, low: 5.5, high: 10, forest: 0.47, fields: 0.3,
      rows: [{ z: -172, rz: 20, rx: [24, 40], h: [6.4, 8.6], step: 44 }, { z: -192, rz: 22, rx: [28, 46], h: [7.6, 10.6], step: 50 }],
      ruin: { x: 13, z: -184, rx: 26, rz: 20, h: 10.4 } },
    { S: 4, Q: 1, z: -226, deep: 9, base: 15, wood: "#2a62b0", grass: "#2459aa", clear: 0.39, thick: 0.8, low: 9, high: 16, forest: 2, fields: 0, peak: 1.4, shift: 32,
      rows: [{ z: -238, rz: 20, rx: [18, 30], h: [15.5, 18], step: 34 }, { z: -254, rz: 24, rx: [16, 28], h: [18, 25], step: 35 }] },
  ];
  // uprawy: [górna granica losu 0..1, barwa]; pusta barwa = zwykła łąka
  const CROPS = [[0.12, "#e8cd78"], [0.2, "#eede60"], [0.24, "#c9ab86"], [0.46, "#a6d666"], [0.78, null], [1, "#74b552"]];
  const UV = [[0, 0], [1, 0], [1, 1], [0, 1]], AO = [1, 0.86, 0.72, 0.56];
  // Budujemy tylko to, co kamera może zobaczyć. Chodzi między x = 2 (menu) a x = 43, więc dalej w bok widać jedną
  // ścianę boczną. Jej oczy są najwyżej na y = 15 (ekran pionowy, górna półka), więc wyższych wierzchów nie
  // widać wcale, a za z = FLAT wierzch jest cieńszy niż piksel.
  const LEFT = 2, RIGHT = 44, EYES = 15, FLAT = -150;

  // prostopadłościan z samych ścian, które kamera może zobaczyć; tile = jednostek na obrazek, 0 = cały obrazek na ścianie
  function boxOn(b, x0, y0, z0, x1, y1, z1, { layer, tint }, fog, { tile = 0, ao = 0.85 } = {}) {
    const f = [fog(x0, y0, z1), fog(x1, y0, z1), fog(x1, y1, z1), fog(x0, y1, z1)], shade = [ao, ao, 1, 1];
    const uv = (w, h) => tile ? [[0, 0], [w / tile, 0], [w / tile, h / tile], [0, h / tile]] : UV;
    b.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], uv(x1 - x0, y1 - y0), layer, { ao: shade, tint, wave: f });
    if (y1 < EYES) b.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], uv(x1 - x0, z1 - z0), layer, { tint, wave: [f[3], f[2], f[2], f[3]] });
    if (x0 > LEFT) b.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], uv(z1 - z0, y1 - y0), layer, { ao: shade, tint, wave: [f[0], f[0], f[3], f[3]] });
    if (x1 < RIGHT) b.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], uv(z1 - z0, y1 - y0), layer, { ao: shade, tint, wave: [f[1], f[1], f[2], f[2]] });
  }
  // drzewo o promieniu korony r: [połowa szerokości, dół, góra] kolejnych brył, w promieniach
  const TREES = {
    round:  [[0.16, 0, 0.6], [0.8, 0.5, 0.9], [1, 0.9, 1.8], [0.66, 1.8, 2.3]],
    inWood: [[1, 0.2, 1.6], [0.66, 1.6, 2.1]],                             // w lesie dołu nie widać
    spruce: [[1, 0.2, 1.4], [0.68, 1.4, 2.5], [0.34, 2.5, 3.4]],
    poplar: [[0.5, 0.2, 3], [0.3, 3, 3.8]],
  };
  function tree(b, kind, x, y, z, r, skin, fog) {
    for (const [w, y0, y1] of TREES[kind]) boxOn(b, x - w * r, y + y0 * r, z - w * r, x + w * r, y + y1 * r, z + w * r, skin, fog, { tile: 2, ao: 0.7 });
  }

  function buildRange(b, R, no, env, front) {
    const { S, Q } = R, half = WALK + (24.5 - R.z + R.deep * S) * 0.75, nx = Math.ceil(half * 2 / S), x0 = Math.floor((MIDDLE - half) / S) * S;
    const domes = [];
    const dome = (x, z, rx, rz, h) => { const i = domes.length, turn = (hash(no, i, 6) - 0.5) * 1.8; domes.push({ i, x, z, rx, rz, h, cos: Math.cos(turn), sin: Math.sin(turn), strip: lerp(3.5, 7, hash(no, i, 7)) }); };
    const place = R.village || R.ruin;                                     // budowle stoją na własnym wzgórzu, bez lasu
    if (place) dome(place.x, place.z, place.rx, place.rz, place.h);
    R.rows.forEach((row, k) => {
      for (let x = x0 - 40 + (R.shift || 0), i = 0; x < x0 + nx * S + 40; i++) {
        const a = hash(no, k, i, 1);
        dome(x, row.z + (a - 0.5) * 5, lerp(...row.rx, hash(no, k, i, 2)), row.rz, lerp(...row.h, hash(no, k, i, 3)));
        x += row.step * (0.75 + a * 0.5);
      }
    });
    // siatka z zapasem jednego klocka z każdej strony; soft = gładka wysokość, on = kopuła, na której leży klocek
    const W = nx + 2, D = R.deep + 2, X = (i) => x0 + (i - 0.5) * S, Z = (j) => R.z - (j - 0.5) * S;
    const soft = new Float32Array(W * D).fill(R.base), on = new Uint8Array(W * D), top = new Float32Array(W * D), crop = new Float32Array(W * D), wood = new Float32Array(W * D);
    domes.forEach((q, n) => {
      const i0 = Math.max(0, Math.ceil((q.x - q.rx - x0) / S)), i1 = Math.min(W - 1, Math.ceil((q.x + q.rx - x0) / S)), j0 = Math.max(0, Math.ceil((R.z - q.z - q.rz) / S)), j1 = Math.min(D - 1, Math.ceil((R.z - q.z + q.rz) / S));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const u = (X(i) - q.x) / q.rx, v = (Z(j) - q.z) / q.rz, r = u * u + v * v, k = j * W + i;
        if (r >= 1) continue;
        const y = R.base + (q.h - R.base) * (1 - r) ** (R.peak || 0.9);
        if (y > soft[k]) { soft[k] = y; on[k] = n; }
      }
    });
    // przed najbliższym lasem zostaje pas łąki o falującym brzegu; inaczej las kończyłby się równo z polami farmy
    const strip = (x, z) => R.trees ? Math.max(0, 1 - (R.z - z) / (3 + noise(x / 9, no, 60) * 11)) * 0.5 : 0;
    // las tam, gdzie wynik > 0: płaty szumu, chętniej na szczytach
    const woodAt = (x, z, h) => h < R.base + 0.5 || R.forest > 1 ? -1 : noise(x / 17 + no * 7, z / 10, 40 + no) + (R.trees ? (noise(x / 4, z / 4, 50) - 0.5) * 0.16 : 0) - R.forest + (h - R.base) * 0.012 - strip(x, z) - (place ? Math.max(0, 1 - Math.hypot((x - place.x) / 15, (z - place.z) / 13)) : 0);
    // pole uprawne: na każdym wzgórzu pasy w innym kierunku; los 0..1 wybiera uprawę
    const cropAt = (x, z, h, hill) => {
      if (h < R.base + 1) return 0.5;                                          // u stóp wzgórz sama łąka
      const u = (x - hill.x) * hill.cos + (z - hill.z) * hill.sin, v = (z - hill.z) * hill.cos - (x - hill.x) * hill.sin, s = Math.floor(u / hill.strip);
      return hash(no * 64 + hill.i, s, Math.floor(v / (hill.strip * 3) + hash(s, hill.i)), 4);
    };
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const x = X(i), z = Z(j), k = j * W + i, w = wood[k] = woodAt(x, z, soft[k]);
      crop[k] = w > 0 ? 2 : cropAt(x, z, soft[k], domes[on[k]]);
      const canopy = w > 0 && !R.trees ? S * clamp(0.4 + w * 4, 0, 0.9) + (hash(i >> 1, j >> 1, no, 5) - 0.5) * S * 0.3 : 0;
      top[k] = j === 0 ? -1 : Math.round((soft[k] + canopy) / Q) * Q;        // przed pasmem pusto: ściana sięga do dna
    }
    const seen = (x, z) => (Math.abs(x - MIDDLE) - WALK) / (24.5 - z);        // 0,57 = brzeg ekranu 16:9
    const end = smoothstep(env.light.hazeFrom, env.light.hazeTo, 78), level = (v) => lerp(end, 1, v);
    const thick = level(R.thick), clear = level(R.clear);
    // na samych bokach (okno szersze niż 2:1) wzgórza toną we mgle, więc nie widać, gdzie się kończą
    const fog = (x, y, z) => lerp(lerp(thick, clear, smoothstep(R.low, R.high, y)), 1, smoothstep(0.62, 0.74, seen(x, z)));

    const pair = (name, hex) => [dyeFor(name + 0, hex, front), dyeFor(name + 1, hex, front)];
    const FOREST = pair("Forest", R.wood), FIELDS = CROPS.map(([to, hex]) => [to, pair("Meadow", hex ? blend(R.grass, hex, R.fields) : R.grass)]), GRASS = dyeFor("Meadow0", R.grass, front);
    // światło na łagodnym zboczu: lewe stoki jasne i ciepłe, prawe ciemniejsze i chłodne
    const [lx, ly, lz] = env.sunDir;
    const lit = (tint, k, m) => {
      const sx = (soft[k + 1] - soft[k - 1]) / (2 * S) * 2.4, sz = (soft[k + W] - soft[k - W]) / (2 * S);
      const g = clamp((-sx * lx + ly + sz * lz) / Math.hypot(sx, 1, sz) / ly, 0.62, 1.25);
      return [tint[0] * g * m, tint[1] * g * m, tint[2] * (0.4 + g * 0.6) * m];
    };

    // Zasłona: poniżej tej wysokości nic nie widać zza bliższych rzędów, nawet gdy kamera stoi najwyżej.
    // Z każdym rzędem linia wzroku opada; liczy się najniższy z trzech sąsiadów, bo kamera patrzy też z ukosa.
    // Tam, gdzie wierzchów nie ma (flat), wzrok opada dalej wewnątrz wzgórza, aż do najbliższej ściany. Dlatego
    // ściany sięgają tam do samej zasłony (low): inaczej między stopniami prześwitywałoby niebo.
    const veil = new Float32Array(W * D).fill(-1), hidden = new Float32Array(W * D).fill(-1);      // -1 = dno: niżej zasłania farma
    const fall = (y, z) => S * (EYES - y) / (24.5 - z);
    for (let j = 1; j <= R.deep; j++) for (let i = 1; i <= nx; i++) {
      const k = j * W + i, x = x0 + (i - 1) * S, zf = R.z - (j - 1) * S, zb = zf - S, y = top[k];
      if (seen(x + S / 2, zb) > 0.75) continue;
      const cover = Math.min(veil[k - W - 1], veil[k - W], veil[k - W + 1]);
      const near = top[k - W], left = top[k - 1], right = top[k + 1], back = top[k + W], flat = y >= EYES || zf <= FLAT;
      hidden[k] = cover - fall(cover, zf);
      veil[k] = flat && near >= y ? hidden[k] : Math.max(y, hidden[k]);
      if (y < hidden[k]) continue;
      const low = (v) => flat ? Math.min(v, hidden[k] - fall(hidden[k], zf)) : v;
      const any = hash(i, j, no) < 0.5 ? 0 : 1, skin = (crop[k] === 2 ? FOREST : FIELDS.find((q) => crop[k] < q[0])[1])[any];
      const shade = 0.95 + hash(i, j, no, 9) * 0.1, tint = lit(skin.tint, k, shade), layer = skin.layer;
      const f0 = fog(x, y, zf), f1 = fog(x + S, y, zf);
      if (!flat) {
        const up = (v) => v > y + 0.01 ? 1 : 0;
        const ao = [AO[up(near) + up(left) + up(top[k - W - 1])], AO[up(near) + up(right) + up(top[k - W + 1])], AO[up(back) + up(right) + up(top[k + W + 1])], AO[up(back) + up(left) + up(top[k + W - 1])]];
        b.quad([[x, y, zf], [x + S, y, zf], [x + S, y, zb], [x, y, zb]], [0, 1, 0], UV, layer, { ao, tint, wave: [f0, f1, fog(x + S, y, zb), fog(x, y, zb)] });
      }
      // wysoki uskok na skraju pola jest porośnięty trawą, nie zbożem
      const side = (v, xa, za, xc, zc, normal, a, c) => {
        const y0 = low(v), dye = crop[k] < 1 && y - v > Q * 1.5 ? lit(GRASS.tint, k, shade) : tint;
        b.quad([[xa, y0, za], [xc, y0, zc], [xc, y, zc], [xa, y, za]], normal, [[0, y0 / S], [1, y0 / S], [1, y / S], [0, y / S]], layer, { ao: [0.8, 0.8, 1, 1], tint: dye, wave: [fog(xa, y0, za), fog(xc, y0, zc), c, a] });
      };
      if (near < y) side(near, x, zf, x + S, zf, [0, 0, 1], f0, f1);
      if (left < y && x > LEFT) side(left, x, zb, x, zf, [-1, 0, 0], f0, f0);
      if (right < y && x + S < RIGHT) side(right, x + S, zf, x + S, zb, [1, 0, 0], f1, f1);
    }

    // Dalej na boki stoi już tylko ściana z samej mgły: w menu kamera kołysze się szerzej, a okno bywa bardzo długie.
    const zm = R.z - R.deep * S / 2, reach = (k) => WALK + (24.5 - zm) * k;
    for (const [a, c] of [[-reach(1.3), -reach(0.74)], [reach(0.74), reach(1.3)]]) {
      b.quad([[MIDDLE + a, -1, zm], [MIDDLE + c, -1, zm], [MIDDLE + c, R.base, zm], [MIDDLE + a, R.base, zm]], [0, 0, 1], UV, GRASS.layer, { tint: GRASS.tint, wave: [1, 1, 1, 1] });
    }

    const cellAt = (x, z) => clamp(Math.floor((R.z - z) / S) + 1, 1, R.deep) * W + clamp(Math.floor((x - x0) / S) + 1, 1, nx);
    const land = { fog, groundAt: (x, z) => top[cellAt(x, z)], hiddenAt: (x, z) => hidden[cellAt(x, z)], FOREST, lit: (tint, x, z, m) => lit(tint, cellAt(x, z), m) };
    // najbliższe pasmo: osobne drzewa, gęsto w lasach, a na miedzach pojedyncze
    if (R.trees) {
      const STEP = 1.9;
      for (let j = 0; j * STEP < R.deep * S - 1; j++) for (let i = 0; i * STEP < nx * S; i++) {
        const x = x0 + (i + 0.5 + (hash(i, j, 61) - 0.5) * 0.7) * STEP, z = R.z - (j + 0.5 + (hash(i, j, 62) - 0.5) * 0.7) * STEP;
        if (seen(x, z) > 0.74) continue;
        const w = wood[cellAt(x, z)], dice = hash(i, j, 63);
        if (w < 0 && dice > 0.02) continue;
        const kind = w < 0 ? (dice < 0.007 ? "poplar" : "round") : noise(x / 12, z / 12, 77) > 0.56 ? "spruce" : "inWood";
        plant(b, land, kind, x, z, (w < 0 ? 0.85 : 0.5 + clamp(w * 6, 0, 0.65)) * (0.8 + hash(i, j, 64) * 0.4), hash(i, j, 65));
      }
    }
    return land;
  }
  // drzewo z własnym odcieniem: od ciepłej do chłodnej zieleni, świerki ciemniejsze
  function plant(b, land, kind, x, z, r, any) {
    const shape = TREES[kind];
    if (land.groundAt(x, z) + shape[shape.length - 1][2] * r < land.hiddenAt(x, z)) return;
    const tint = land.lit(land.FOREST[0].tint, x, z, 0.88 + any * 0.24), warm = (any * 7) % 1;
    const hue = kind === "spruce" ? [0.75, 0.86, 0.95] : [lerp(0.9, 1.35, warm), lerp(0.97, 1.08, warm), 1];
    tree(b, kind, x, land.groundAt(x, z), z, r, { layer: land.FOREST[any < 0.5 ? 0 : 1].layer, tint: tint.map((v, i) => v * hue[i]) }, land.fog);
  }

  // Wioska z kościołem na wzgórzu drugiego pasma.
  function buildVillage(b, { x: cx, z: cz }, land, front) {
    const skin = (name, hex) => dyeFor(name, hex, front), roof = skin("Roof", "#d9694a"), copper = skin("Copper", "#5fae9c"), gold = skin("Meadow0", "#ffd24a");
    const house = skin("House", "#fbf4e4"), nave = skin("Nave", "#fbf4e4"), tower = skin("Tower", "#fdf8ec"), wall = skin("Wall", "#f3ead8");
    const put = (s, x0, y0, z0, x1, y1, z1, tile) => boxOn(b, x0, y0, z0, x1, y1, z1, s, land.fog, { tile });
    const gable = (x, y, z, w, d, h) => { for (let i = 0; i < 3; i++) put(roof, x - w / 2 - 0.12, y + h * i / 3, z - d / 2 * (1 - i / 3) - 0.1, x + w / 2 + 0.12, y + h * (i + 1) / 3, z + d / 2 * (1 - i / 3) + 0.1, 1.6); };
    for (const [dx, dz, w, h] of [[-9.6, 1, 1.9, 1], [-6.6, 4, 2.2, 1.1], [-4.4, -0.6, 1.8, 1], [4.8, 3.4, 2, 1.05], [6.9, -0.4, 2.2, 1.1], [10, 2.6, 1.8, 0.95]]) {
      const x = cx + dx, z = cz + dz, y = land.groundAt(x, z);
      put(house, x - w / 2, y - 0.6, z - 0.8, x + w / 2, y + h, z + 0.8); gable(x, y + h, z, w, 1.6, 0.95);
      put(wall, x + w * 0.2, y + h + 0.5, z - 0.2, x + w * 0.2 + 0.25, y + h + 1.2, z + 0.1);
    }
    const y = land.groundAt(cx, cz);
    put(nave, cx - 0.4, y - 0.6, cz - 1, cx + 3, y + 1.7, cz + 1); gable(cx + 1.3, y + 1.7, cz, 3.4, 2, 1.3);
    put(tower, cx - 1.7, y - 0.6, cz - 0.7, cx - 0.3, y + 3.1, cz + 0.7);
    // baniasty hełm z miedzi, a na nim złoty krzyż
    for (const [r, h0, h1] of [[0.85, 3.1, 3.3], [0.62, 3.3, 3.55], [0.74, 3.55, 4], [0.5, 4, 4.3], [0.26, 4.3, 4.65], [0.12, 4.65, 5.1]]) put(copper, cx - 1 - r, y + h0, cz - r, cx - 1 + r, y + h1, cz + r, 1.6);
    put(gold, cx - 1.06, y + 5.1, cz - 0.05, cx - 0.94, y + 5.8, cz + 0.05); put(gold, cx - 1.27, y + 5.42, cz - 0.05, cx - 0.73, y + 5.54, cz + 0.05);
    [[-11.8, -1], [-8, -2], [-3.4, 4.4], [4.4, -2.6], [8.8, 4.6], [12.4, 0.4], [3.6, 6]].forEach(([dx, dz], i) => plant(b, land, i % 3 === 1 ? "poplar" : "round", cx + dx, cz + dz, 0.85 + hash(i, 3) * 0.3, hash(i, 4)));
  }
  // Ruiny zamku na trzecim paśmie: niespodzianka dla kogoś, kto się przyjrzy.
  function buildRuin(b, { x: cx, z: cz }, land, front) {
    const stone = dyeFor("Wall", "#e4d4b4", front), dark = dyeFor("Wall", "#8a7f78", front), y = land.groundAt(cx, cz);
    const put = (s, x0, y0, x1, y1, z0 = -1, z1 = 1) => boxOn(b, cx + x0, y + y0, cz + z0, cx + x1, y + y1, cz + z1, s, land.fog, { tile: 3 });
    put(stone, -1.3, -2, 1.3, 5.4, -1.3, 1.3);                               // wieża z wyszczerbionym szczytem
    put(stone, -1.3, 5.4, -0.6, 6.4, -1.3, 1.3); put(stone, 0, 5.4, 0.6, 6, -1.3, 1.3);
    put(dark, -0.3, 3.2, 0.3, 4.3, 1.2, 1.33);
    put(stone, 1.3, -2, 3.2, 2.6); put(stone, 3.2, -2, 4.6, 1.8); put(stone, 4.6, -2, 5.6, 0.9); put(dark, 1.9, 0.9, 2.5, 1.8, 0.9, 1.05);
    put(stone, 5.6, -2, 7.4, 3.2); put(stone, 5.6, 3.2, 6.2, 3.9);
    put(stone, -3.4, -2, -1.3, 1.6); put(stone, -4.4, -2, -3.4, 0.7);
  }

  function makeHills(env, front) {
    const b = new VX.Builder();
    // Łąka po bokach farmy: bez niej na szerokim ekranie widać by było, gdzie kończą się jej pola.
    // Dalsza część tonie we mgle, tak jak boki wzgórz.
    const meadow = dyeFor("Meadow0", "#74c048", lightOn(env, [0, 1, 0])), haze = (z) => smoothstep(env.light.hazeFrom, env.light.hazeTo, -z);
    for (let z = -78; z < -30; z += 8) for (const side of [-1, 1]) {
      const near = haze(z + 8), far = haze(z), edge = (k) => WALK + (24.5 - z) * k;
      for (const [from, to, end] of [[44, edge(0.6), 0], [edge(0.6), edge(0.75), 1]]) {
        const p = [[from, z + 8, near], [to, z + 8, Math.max(near, end)], [to, z, Math.max(far, end)], [from, z, far]], u = (to - from) / 2;
        const q = [[0, 0], [u, 0], [u, 4], [0, 4]], order = side > 0 ? [0, 1, 2, 3] : [1, 0, 3, 2];
        b.quad(order.map((i) => [MIDDLE + side * p[i][0], 0.6, p[i][1]]), [0, 1, 0], order.map((i) => q[i]), meadow.layer, { tint: meadow.tint, wave: order.map((i) => p[i][2]) });
      }
    }
    RANGES.forEach((R, no) => {
      const land = buildRange(b, R, no, env, front);
      if (R.village) buildVillage(b, R.village, land, front);
      if (R.ruin) buildRuin(b, R.ruin, land, front);
    });
    // cienie chmur suną po zboczach w tę samą stronę co chmury
    const mesh = new THREE.Mesh(env.own(b.geometry()), env.own(airy("Hills", `
  float east = position.x + uTime * 0.9;
  float cover = sin( east * 0.052 + sin( position.z * 0.07 ) * 1.4 ) * sin( position.z * 0.045 + east * 0.019 + 1.0 );
  vBlock.z *= 1.0 - 0.55 * smoothstep( 0.1, 0.5, cover );`)));
    env.scene.add(mesh);
    return mesh;
  }

  // ---------- chmury i bociany ----------
  // Klucz bocianów przelatuje raz na okres (span), a potem długo go nie ma. Lecą w prawo, zwrócone ku nam
  // o kąt turn, żeby było widać oba skrzydła.
  const BIRDS = { z: -64, y: 14.2, speed: 7, span: 330, start: -62, haze: 0.28, turn: 0.55, places: [[0, 0], [-2.7, 1], [-3, -0.9], [-5.6, 1.7], [-6.1, -1.5]] };

  // Wszystko, co płynie, to jedna siatka. Atrybut drift = (środek x w chwili 0, prędkość, okres, ruch w górę);
  // okres to szerokość, po której chmura wraca z drugiej strony, zawsze poza ekranem. Tę samą drogę liczy driftX().
  // Ruch w górę: u bocianów odległość od tułowia (machanie), u chmur wysokość, o którą podnosi je menu, żeby
  // biały tytuł nie wypadał na białej chmurze.
  const DRIFT = `
  float gone = drift.x + drift.y * uTime - cameraPosition.x;
  transformed.x += cameraPosition.x + gone - drift.z * floor( gone / drift.z + 0.5 );
  if ( drift.y < 0.0 ) transformed.y += drift.w * uLift;
  else {
    // skrzydła: kilka machnięć, potem szybowanie; drift.w ma znak strony
    float own = drift.x * 1.7, reach = abs( drift.w );
    float power = smoothstep( -0.35, 0.35, sin( uTime * 0.8 + own * 0.3 ) ), beat = uTime * 7.5 + own;
    transformed.y += reach * mix( 0.2 + reach * 0.08, sin( beat - reach * 0.6 ) * 0.85, power ) - cos( beat ) * 0.1 * power + sin( uTime * 0.7 + own ) * 0.35;
    transformed.xz -= vec2( ${-Math.sin(BIRDS.turn)}, ${Math.cos(BIRDS.turn)} ) * drift.w * 0.25 * power * abs( sin( beat ) );
  }`;
  const driftX = (d, t, camX) => { const gone = d.x + d.speed * t - camX; return camX + gone - d.span * Math.floor(gone / d.span + 0.5); };

  const CLOUD_SHADES = ["#9fb8de", "#b9cdea", "#d0dff2", "#e4edf8", "#f5f8fd", "#ffffff"];
  // kształty: kule [x, y, promień, wysunięcie do przodu] w klockach, od y = 0 w górę
  const SHAPES = {
    big:   [[-8, 0.7, 1.1, 0], [-6.2, 1.2, 1.8, 0], [-4, 2.2, 2.5, 0], [-1, 3.3, 3.1, 0], [2.4, 2.9, 2.9, 0], [5.2, 1.7, 2.2, 0], [7.4, 0.9, 1.3, 0], [-2.2, 1.1, 2.2, 1.7], [2.6, 1, 2.2, 1.9]],
    tall:  [[-4.6, 0.8, 1.1, 0], [-3, 1.5, 2.1, 0], [-0.4, 3.3, 2.9, 0], [2.7, 2.1, 2.5, 0], [5, 1.1, 1.6, 0], [0.4, 1.1, 2.2, 1.7]],
    long:  [[-8.2, 1, 1.4, 0], [-5.5, 1.5, 2.1, 0], [-2, 2.1, 2.7, 0], [1.8, 1.4, 2.1, 0], [4.8, 1.7, 2.3, 0], [7.8, 1, 1.5, 0], [-3.6, 0.9, 1.6, 1.5], [3.2, 0.9, 1.6, 1.5]],
    mid:   [[-5.2, 0.6, 1, 0], [-3.6, 1.2, 1.7, 0], [-1, 2.2, 2.6, 0], [2.3, 1.6, 2.1, 0], [4.6, 1, 1.4, 0], [0.4, 0.9, 1.8, 1.5]],
    small: [[-2.1, 1, 1.5, 0], [0.4, 1.5, 2, 0], [2.6, 0.9, 1.3, 0]],
  };
  // Odległość: z, klocek C, okres, prędkość, mgła, lift (wyżej w menu), chmury [x, y podstawy, kształt]. Miejsca x
  // dobrane tak, żeby na początku krainy słońce było odkryte, a największa chmura wisiała między nazwą krainy
  // a przyciskami.
  const CLOUDS = [
    { z: -132, C: 1.2, span: 300, speed: -0.7, haze: 0.02, lift: 5, list: [[44, 18, "big"], [104, 19.5, "mid"], [154, 17.8, "long"], [216, 18.4, "tall"], [256, 20.5, "mid"]] },
    { z: -190, C: 1.4, span: 380, speed: -0.45, haze: 0.26, lift: 11, list: [[26, 18, "tall"], [92, 20.6, "small"], [140, 18.4, "long"], [200, 21, "mid"], [262, 18, "big"], [340, 21, "small"]] },
    { z: -262, C: 1.7, span: 480, speed: -0.25, haze: 0.56, lift: 0, list: [[-78, 16.6, "mid"], [52, 19.5, "small"], [98, 17.4, "long"], [150, 16.8, "tall"], [202, 21, "small"], [254, 16.8, "mid"], [300, 20.5, "small"], [350, 16.8, "long"]] },
  ];

  function buildCloud(b, seed, [, y0, name], { C, z: z0, haze }, light) {
    const flip = hash(seed, 1) < 0.5 ? -1 : 1, puffs = SHAPES[name].map(([x, y, r, out], i) => ({ x: x * flip, y, z: out, r: r * (0.93 + hash(seed, i, 2) * 0.14) }));
    let x0 = 0, x1 = 0, y1 = 0, z1 = 0;
    for (const p of puffs) { x0 = Math.min(x0, p.x - p.r); x1 = Math.max(x1, p.x + p.r); y1 = Math.max(y1, p.y + p.r); z1 = Math.max(z1, p.z + p.r); }
    x0 = Math.floor(x0) - 1; const W = Math.ceil(x1) + 2 - x0, H = Math.ceil(y1) + 2, zb = -2, D = Math.ceil(z1) + 2 - zb;
    // 0 = powietrze, inaczej numer kuli, w której klocek leży najgłębiej (deep)
    const cell = new Uint8Array(W * H * D), deep = new Float32Array(W * H * D).fill(1), at = (x, y, z) => cell[(z * H + y) * W + x];
    puffs.forEach((p, i) => {
      const from = (c) => Math.max(1, Math.floor(c - p.r)), to = (c, size) => Math.min(size - 2, Math.ceil(c + p.r)), cx = p.x - x0 - 0.5, cy = p.y + 0.5, cz = p.z - zb - 0.5;
      for (let z = from(cz); z <= to(cz, D); z++) for (let y = from(cy); y <= to(cy, H); y++) for (let x = from(cx); x <= to(cx, W); x++) {
        const k = (z * H + y) * W + x, r = ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / p.r ** 2;
        if (r < deep[k]) { deep[k] = r; cell[k] = i + 1; }
      }
    });
    // pojedyncze klocki sterczące z chmury wyglądałyby jak blanki zamku
    for (let k = 1; k < cell.length - 1; k++) if (!cell[k - 1] && !cell[k + 1]) cell[k] = 0;
    const pics = [0, 1].map((i) => VX.tex.layer("airCloud" + i)), wave = [haze, haze, haze, haze], last = CLOUD_SHADES.length - 1;
    const shade = (v, face) => light[face][clamp(Math.round(v * last), 0, last)];
    for (let z = 1; z < D - 1; z++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const who = at(x, y, z);
      if (!who) continue;
      // jasność klocka: strona kuli zwrócona ku słońcu, wysokość w chmurze, zagłębienia między kulami
      const p = puffs[who - 1], nx = (x + x0 + 0.5 - p.x) / p.r, ny = (y - 0.5 - p.y) / p.r, nz = (z + zb + 0.5 - p.z) / p.r;
      const hollow = (at(x - 1, y, z + 1) ? 1 : 0) + (at(x + 1, y, z + 1) ? 1 : 0) + (at(x, y + 1, z + 1) ? 1.5 : 0);
      const v = 0.66 + (nx * -0.55 + ny * 0.72 + nz * 0.3) * 0.42 - (1 - (y - 1) / (H - 3)) ** 2 * 0.42 - hollow * 0.07;
      const X = (x + x0) * C, Y = y0 + (y - 1) * C, Z = z0 + (z + zb) * C, pic = pics[hash(x, y, z, seed) < 0.5 ? 0 : 1];
      if (!at(x, y, z + 1)) b.quad([[X, Y, Z + C], [X + C, Y, Z + C], [X + C, Y + C, Z + C], [X, Y + C, Z + C]], [0, 0, 1], UV, pic, { tint: shade(v, "front"), wave });
      if (!at(x, y - 1, z)) b.quad([[X, Y, Z], [X + C, Y, Z], [X + C, Y, Z + C], [X, Y, Z + C]], [0, -1, 0], UV, pic, { tint: shade(v * 0.4, "bottom"), wave });
      if (!at(x - 1, y, z)) b.quad([[X, Y, Z], [X, Y, Z + C], [X, Y + C, Z + C], [X, Y + C, Z]], [-1, 0, 0], UV, pic, { tint: shade(v + 0.1, "left"), wave });
      if (!at(x + 1, y, z)) b.quad([[X + C, Y, Z + C], [X + C, Y, Z], [X + C, Y + C, Z], [X + C, Y + C, Z + C]], [1, 0, 0], UV, pic, { tint: shade(v - 0.22, "right"), wave });
    }
    return { x0: x0 * C, x1: (x0 + W) * C, h: (H - 2) * C };
  }

  // [obrazek, od x y z, do x y z]; części od z > 0 to lewe skrzydło, prawe jest jego odbiciem
  const STORK = [
    ["airFeather", -0.5, -0.15, -0.15, 0.42, 0.15, 0.15], ["airFeather", 0.42, 0.02, -0.07, 0.78, 0.15, 0.07], ["airFeather", 0.72, 0, -0.1, 0.96, 0.2, 0.1],
    ["airBeak", 0.96, 0.03, -0.04, 1.4, 0.11, 0.04], ["airBeak", -1.15, -0.1, -0.06, -0.5, -0.02, 0.06],
    ["airFeather", -0.14, 0.05, 0.15, 0.36, 0.13, 0.8], ["airDark", -0.36, 0.05, 0.15, -0.14, 0.13, 0.8],
    ["airDark", -0.36, 0.05, 0.8, 0.3, 0.13, 1.25], ["airDark", -0.42, 0.05, 1.25, 0.08, 0.13, 1.7],
  ];
  // Zwraca dla każdego wierzchołka odległość od tułowia wzdłuż skrzydła (0 = nie macha).
  function buildBird(b, y, z, light) {
    const flap = [], sin = Math.sin(-BIRDS.turn), cos = Math.cos(BIRDS.turn);
    b.transform(new THREE.Matrix4().makeRotationY(-BIRDS.turn).setPosition(0, y, z));
    for (const [pic, x0, y0, z0, x1, y1, z1] of STORK) for (const wing of z0 > 0 ? [1, -1] : [0]) {
      const from = b.n, za = wing < 0 ? -z1 : z0, zb = wing < 0 ? -z0 : z1;
      b.box(x0, y0, za, x1, y1, zb, { all: pic, back: null, left: null, bottom: null });
      b.box(x0, y0, za, x1, y1, zb, { bottom: pic }, { tint: light.under });
      for (let v = from; v < b.n; v++) { b.blk[v * 4 + 3] = BIRDS.haze; flap.push(wing ? b.pos[v * 3] * sin + (b.pos[v * 3 + 2] - z) * cos : 0); }
    }
    b.transform(null);
    return flap;
  }

  function makeDrifters(env, front, sky) {
    const b = new VX.Builder(), drift = [], clouds = [], light = {};
    // barwniki chmur dla każdej ściany: na ekranie wychodzą dokładnie barwy z CLOUD_SHADES
    for (const [face, n] of [["front", [0, 0, 1]], ["bottom", [0, -1, 0]], ["left", [-1, 0, 0]], ["right", [1, 0, 0]]]) {
      const on = lightOn(env, n);
      light[face] = CLOUD_SHADES.map((hex) => VX.rgb(hex).map((c, i) => VX.linear(c) / on[i] * 1.05));
      if (face === "bottom") light.under = on.map((c, i) => front[i] / c * 0.7);          // spód skrzydeł jak bok, tylko ciemniej
    }
    CLOUDS.forEach((far, k) => far.list.forEach((c, i) => {
      const from = b.n, size = buildCloud(b, 100 + k * 20 + i, c, far, light);
      for (let v = from; v < b.n; v++) drift.push(c[0], far.speed, far.span, far.lift);
      clouds.push({ x: c[0], y: c[1], z: far.z, ...size, speed: far.speed, span: far.span, lift: far.lift });
    }));
    for (const [dx, dy] of BIRDS.places) for (const w of buildBird(b, BIRDS.y + dy, BIRDS.z - dx * 0.5, light)) drift.push(BIRDS.start + dx, BIRDS.speed, BIRDS.span, w);
    const geo = env.own(b.geometry());
    geo.setAttribute("drift", new THREE.Float32BufferAttribute(drift, 4));
    const mesh = new THREE.Mesh(geo, env.own(airy("Drift", DRIFT, sky)));
    mesh.frustumCulled = false;                // miejsce liczy shader
    env.scene.add(mesh);
    return { mesh, clouds };
  }

  VX.add("air", (env) => {
    const front = lightOn(env, [0, 0, 1]);
    const sky = makeSky(env), hills = makeHills(env, front), drifters = makeDrifters(env, front, sky);
    return {
      sky, hills, clouds: drifters.clouds, birds: BIRDS, driftX,
      update() { sky.aim(); },
    };
  }, "cow");
})();
