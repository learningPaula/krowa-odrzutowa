// ==========================================================================
//  Niebo i światła bez prawdziwych lamp: niebo malowane shaderem, poświaty, drobiny w powietrzu, snopy światła i mgła.
//  Każde z nich to jedno rysowanie, a ruch liczy karta graficzna. Wszystko składa się z pikseli: jasność schodzi
//  stopniami wymieszanymi w szachownicę, nigdy gładko jak z aerografu.
//  Wołaj w twórcy modułu (VX.add). Miejsca i rozmiary są w jednostkach świata, barwy jako "#rrggbb".
//
//  VX.sky(env, { ramp, inks, code, pixel, uniforms })
//    Tło za wszystkim. code = GLSL z funkcją  vec3 sky( vec2 p, vec2 c ), która zwraca barwę (liniowo):
//      p = miejsce na niebie w stopniach: x w prawo (0 = na wprost), y w górę od horyzontu; widać mniej więcej x -27..27
//          (iPad pionowo -11..11), y -27..6.7; tło stoi nieskończenie daleko, więc nie przesuwa się, gdy bohater idzie
//      c = numer piksela nieba (całkowity); jeden piksel ma `pixel` stopni
//    Pod ręką są: uTime; vHalf = połowa okna w stopniach (w poziomie, w pionie): iPad 22 × 16, pionowo 11 × 16, szerokie okno do 34 × 16; ramp( v, c ) i ramp( v, c, soft ): barwa z listy ramp, v = 0..ile barw - 1, granice w szachownicę
//      szeroką na soft; shade( v ): to samo gładko; chance( c ): liczba 0..1 dla piksela; noise( p ): plamy 0..1 wielkości 1
//      (wzór powtarza się co 8); cloudy( p ): poszarpane plamy; grid( c ): próg 0..1 szachownicy 4 × 4;
//      stars( c, rare ): jasność gwiazdy w tym pikselu, rare = jaka część nieba jest pusta, np. 0.985
//    inks = nazwane barwy, w kodzie dostępne pod swoją nazwą: inks: { moon: "#fff0d0" } → moon
//
//  VX.halos(env, [{ at: [x, y, z], r, color, power, beat, speed, phase, cover, pull }])      poświaty lamp, okien, grzybów
//    power 0..1; beat 0..1 = jak mocno pulsuje, speed = ile razy na sekundę; cover 0..1 = ile zakrywa tło (0 = samo światło);
//    pull = o tyle bliżej widza niż at, żeby nie wchodziła w ścianę. Zwraca { mesh, power(i, v), move(i, x, y, z), tint(i, [r, g, b] 0..1) }
//
//  VX.motes(env, { count, x, y, z, size, colors, drift, sway, blink, speed, soft, flutter, power, seed })      zarodniki, iskry, śnieg, konfetti
//    x = szerokość pasa, który idzie za kamerą; y, z = [od, do]; size = [od, do]; drift = [x, y, z] na sekundę; sway = o ile się kołyszą;
//    blink 0..1 = jaką część czasu są zgaszone (świetliki), speed = ile razy na sekundę; soft = mała poświata; flutter = obracające się płatki
//
//  VX.beams(env, [{ at, angle, long, from, to, color, power, swing, speed, phase }], { colors })      snopy światła
//    angle = 0 prosto w dół, dodatni w prawo; from, to = połowa szerokości przy lampie i na końcu; swing = o ile radianów się kołysze.
//    color = "#hex" albo numer na liście colors; wtedy beams.shift(n) przesuwa wszystkie barwy o n (np. co takt)
//
//  VX.mist(env, [{ z, y, high, color, power, size, speed }])      kłęby mgły: y = dół, high = wysokość, size = wielkość kłębów
//
//  VX.TINTING    ustawienia THREE.ShaderMaterial dla płyty, która barwi to, co za nią: 2 × płyta × tło, więc szarość 0.5 nic nie zmienia
// ==========================================================================
"use strict";
(() => {
  const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // Nasza paczka three.js nie ma nazw tych liczb: CustomBlending, DstColor, SrcColor, Zero, One
  VX.TINTING = { transparent: true, depthWrite: false, toneMapped: false, blending: 5, blendSrc: 208, blendDst: 202, blendSrcAlpha: 200, blendDstAlpha: 201 };
  const PIX = 1 / 16;                                              // bok piksela światła w jednostkach świata
  const bytes = (hex) => VX.rgb(hex).map((v) => v / 255);          // barwy świateł mieszają się tak, jak je widać na ekranie, więc zostają w sRGB

  const TOOLS = `
float grid( vec2 p ) {                                             // próg 0..1 w szachownicy 4 × 4
  vec2 a = mod( p, 2.0 ), b = mod( floor( p / 2.0 ), 2.0 );
  return ( abs( a.x - a.y ) * 2.0 + a.y ) / 4.0 + ( abs( b.x - b.y ) * 2.0 + b.y ) / 16.0 + 0.03;
}
float steps( float v, float n, vec2 c ) { return floor( v * n + grid( c ) ) / n; }      // jasność w n stopniach
`;

  // siatka czworokątów: list = [{ atrybut: [liczby], ... }], sizes = { atrybut: ile liczb }; każdy ma jeszcze corner: -1..1
  function quads(list, sizes) {
    const g = new THREE.BufferGeometry(), n = list.length;
    const put = (name, size, of) => {
      const a = new Float32Array(n * 4 * size);
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) a.set(of(list[i], k), (i * 4 + k) * size);
      g.setAttribute(name, new THREE.BufferAttribute(a, size));
    };
    for (const name of Object.keys(sizes)) put(name, sizes[name], (q) => q[name]);
    put("corner", 2, (q, k) => CORNERS[k]);
    const idx = []; for (let i = 0; i < n * 4; i += 4) idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    g.setIndex(idx);
    return g;
  }
  // zmiana jednego czworokąta w trakcie gry
  function write(geo, name, i, x, y, z) {
    const a = geo.attributes[name];
    for (let k = 0; k < 4; k++) { const j = (i * 4 + k) * a.itemSize; a.array[j] = x; a.array[j + 1] = y; a.array[j + 2] = z; }
    a.needsUpdate = true;
  }
  function light(env, geo, uniforms, vertexShader, fragmentShader, name, order) {
    const mat = env.own(new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true, depthWrite: false }));
    const mesh = new THREE.Mesh(env.own(geo), mat);
    mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = order;
    env.scene.add(mesh);
    return mesh;
  }

  // ==========================================================================
  //  Niebo
  // ==========================================================================
  VX.sky = (env, { ramp = ["#c4ddff"], inks = {}, code = "vec3 sky( vec2 p, vec2 c ) { return shade( p.y ); }", pixel = 0.11, uniforms = {} } = {}) => {
    const color = (hex) => new THREE.Color(hex), n = ramp.length;
    const mat = env.own(new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: { uTime: VX.tex.uniforms.uTime, uNoise: { value: env.own(VX.water.waves()) }, uRamp: { value: ramp.map(color) }, ...Object.fromEntries(Object.entries(inks).map(([k, hex]) => [k, { value: color(hex) }])), ...uniforms },
      vertexShader: `
varying vec3 vRay;
varying vec2 vHalf;
void main() {
  vHalf = degrees( atan( 1.0 / vec2( projectionMatrix[ 0 ][ 0 ], projectionMatrix[ 1 ][ 1 ] ) ) );
  vec3 ray = vec3( ( position.x + projectionMatrix[ 2 ][ 0 ] ) / projectionMatrix[ 0 ][ 0 ], ( position.y + projectionMatrix[ 2 ][ 1 ] ) / projectionMatrix[ 1 ][ 1 ], -1.0 );
  vRay = ray * mat3( viewMatrix );
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,
      fragmentShader: `
varying vec3 vRay;
varying vec2 vHalf;
uniform float uTime;
uniform sampler2D uNoise;
uniform vec3 uRamp[ ${n} ];
${Object.keys(inks).map((k) => `uniform vec3 ${k};`).join("\n")}
${TOOLS}
float chance( vec2 c ) {
  uvec2 h = uvec2( ivec2( c ) + 32768 ) * uvec2( 1597334677u, 3812015801u );
  uint q = ( h.x ^ h.y ) * 1597334677u; q ^= q >> 15u; q *= 2246822519u;
  return float( q >> 8u ) / 16777216.0;
}
float noise( vec2 p ) { return textureLod( uNoise, p / 8.0, 0.0 ).r; }
float cloudy( vec2 p ) { return textureLod( uNoise, p / 8.0, 0.0 ).r * 0.55 + textureLod( uNoise, p / 3.7 + 0.31, 0.0 ).g * 0.28 + textureLod( uNoise, p / 1.7 + 0.77, 0.0 ).b * 0.17; }
vec3 shade( float v ) { v = clamp( v, 0.0, ${(n - 1).toFixed(1)} ); int i = int( min( floor( v ), ${Math.max(0, n - 2)}.0 ) ); return mix( uRamp[ i ], uRamp[ min( i + 1, ${n - 1} ) ], v - float( i ) ); }
vec3 ramp( float v, vec2 c, float soft ) {
  v = clamp( v, 0.0, ${(n - 1).toFixed(1)} ); float i = floor( v ), t = ( v - i - 0.5 ) / max( soft, 0.001 ) + 0.5;
  return uRamp[ min( int( i ) + ( t > grid( c ) ? 1 : 0 ), ${n - 1} ) ];
}
vec3 ramp( float v, vec2 c ) { return ramp( v, c, 0.5 ); }
float stars( vec2 c, float rare ) {
  float s = chance( c );
  return s < rare ? 0.0 : ( 0.35 + 0.65 * chance( c + 91.0 ) ) * ( 0.8 + 0.2 * sin( uTime * ( 0.6 + 1.6 * chance( c + 17.0 ) ) + s * 9000.0 ) );
}
${code}
void main() {
  vec2 c = floor( vRay.xy / -vRay.z * ${(180 / Math.PI / pixel).toFixed(4)} );
  gl_FragColor = vec4( sky( ( c + 0.5 ) * ${pixel.toFixed(5)}, c ), 1.0 );
  #include <colorspace_fragment>
  gl_FragColor.rgb += ( chance( gl_FragCoord.xy ) - 0.5 ) / 255.0;
}`,
    }));
    const mesh = new THREE.Mesh(env.own(new THREE.PlaneGeometry(2, 2)), mat);
    mesh.name = "sky"; mesh.frustumCulled = false; mesh.renderOrder = 1000;      // na końcu nieprzezroczystych: maluje tylko to, czego nic nie zasłania
    env.scene.add(mesh);
    return mesh;
  };

  // ==========================================================================
  //  Poświaty
  // ==========================================================================
  VX.halos = (env, list) => {
    const geo = quads(list.map(({ at, r = 1, color = "#ffffff", power = 0.5, beat = 0, speed = 0.4, phase = 0, cover = 0.25, pull = 0.3 }) => (
      { position: at, tint: bytes(color), lamp: [r, power, cover, pull], pulse: [beat, speed, phase] })), { position: 3, tint: 3, lamp: 4, pulse: 3 });
    const mesh = light(env, geo, { uTime: VX.tex.uniforms.uTime }, `
attribute vec3 tint, pulse;
attribute vec4 lamp;
attribute vec2 corner;
uniform float uTime;
varying vec2 vAt;
varying vec3 vTint;
varying vec4 vLamp;
void main() {
  vec4 mv = modelViewMatrix * vec4( position, 1.0 );
  float far = length( mv.xyz );
  mv.xyz *= max( far - lamp.w, 0.1 ) / far;                        // bliżej widza po tej samej linii wzroku
  mv.xy += corner * lamp.x;
  vAt = corner * lamp.x; vTint = tint; vLamp = lamp;
  vLamp.y *= 1.0 - pulse.x * ( 0.5 + 0.5 * sin( ( uTime * pulse.y + pulse.z ) * 6.2831853 ) );
  gl_Position = projectionMatrix * mv;
}`, `
varying vec2 vAt;
varying vec3 vTint;
varying vec4 vLamp;
${TOOLS}
void main() {
  vec2 c = floor( vAt / ${PIX} ); float d = 1.0 - length( ( c + 0.5 ) * ${PIX} ) / vLamp.x;
  if ( d <= 0.0 ) discard;
  float l = steps( d * d * vLamp.y, 8.0, c );
  if ( l <= 0.0 ) discard;
  gl_FragColor = vec4( vTint * l, l * vLamp.z );
}`, "halos", 3);
    return {
      mesh,
      power(i, v) { const a = geo.attributes.lamp; if (a.array[i * 16 + 1] !== v) { for (let k = 0; k < 4; k++) a.array[(i * 4 + k) * 4 + 1] = v; a.needsUpdate = true; } },
      move(i, x, y, z) { write(geo, "position", i, x, y, z); },
      tint(i, [r, g, b]) { write(geo, "tint", i, r, g, b); },
    };
  };

  // ==========================================================================
  //  Drobiny w powietrzu
  // ==========================================================================
  VX.motes = (env, { count = 60, x = 40, y = [0, 14], z = [-8, 3], size = [0.05, 0.1], colors = ["#ffffff"], drift = [0, 0.2, 0], sway = 0.3, blink = 0, speed = 0.4, soft = false, flutter = false, power = 1, seed = 1 } = {}) => {
    const rnd = VX.rng(seed), list = Array.from({ length: count }, () => ({
      position: [rnd() * x, rnd() * (y[1] - y[0]), z[0] + rnd() * (z[1] - z[0])], tint: bytes(colors[Math.floor(rnd() * colors.length)]), mote: [size[0] + rnd() * rnd() * (size[1] - size[0]), rnd(), 0.6 + rnd() * 0.8] }));
    const uniforms = { uTime: VX.tex.uniforms.uTime, uLook: { value: 0 }, uDrift: { value: new THREE.Vector3(...drift) } }, high = y[1] - y[0];
    const mesh = light(env, quads(list, { position: 3, tint: 3, mote: 3 }), uniforms, `
attribute vec3 tint, mote;                                         // mote: wielkość, faza, tempo
attribute vec2 corner;
uniform float uTime, uLook;
uniform vec3 uDrift;
varying vec2 vAt;
varying vec4 vColor;
void main() {
  float t = uTime * mote.z, a = mote.y * 6.2831853;
  vec3 p = position + uDrift * t + ${sway.toFixed(3)} * vec3( sin( t * 0.9 + a ), 0.5 * cos( t * 0.7 + a * 2.0 ), 0.4 * sin( t * 0.6 + a * 3.0 ) );
  float left = uLook - ${(x / 2).toFixed(2)};
  p.x = mod( p.x - left, ${x.toFixed(2)} ) + left;                   // pas drobin idzie za kamerą, ale każda stoi w swoim miejscu świata
  float h = mod( p.y, ${high.toFixed(2)} );
  p.y = h + ${y[0].toFixed(2)}; h /= ${high.toFixed(2)};
  float lit = smoothstep( 0.0, 0.08, h ) * ( 1.0 - smoothstep( 0.92, 1.0, h ) );      // zjawia się i znika łagodnie
  ${blink > 0 ? `lit *= smoothstep( ${(blink * 2 - 1).toFixed(3)}, ${(blink * 2 - 1 + 0.5).toFixed(3)}, sin( ( uTime * ${speed.toFixed(3)} * mote.z + mote.y ) * 6.2831853 ) );` : ""}
  vec2 q = corner * ${soft ? "2.5" : "0.5"} * mote.x;
  ${flutter ? "q *= vec2( 1.0, 0.25 + 0.75 * abs( sin( t * 4.0 + a ) ) ); q = mat2( cos( a + t ), sin( a + t ), -sin( a + t ), cos( a + t ) ) * q;" : ""}
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  mv.xy += q * step( 0.001, lit );
  vAt = corner * 2.5; vColor = vec4( tint, lit * ${power.toFixed(3)} );
  gl_Position = projectionMatrix * mv;
}`, `
varying vec2 vAt;
varying vec4 vColor;
void main() {
  float a = vColor.a;
  ${soft ? `vec2 q = abs( floor( vAt + 0.5 ) );                       // środek, cztery piksele obok i bledsze dalej
  float k = q.x + q.y; a *= k < 0.5 ? 1.0 : k < 1.5 ? 0.42 : k < 2.5 && max( q.x, q.y ) > 0.5 ? 0.14 : 0.0;
  if ( a < 0.01 ) discard;
  gl_FragColor = vec4( vColor.rgb * a, k < 0.5 ? a : a * 0.3 );` : "if ( a < 0.01 ) discard;\n  gl_FragColor = vec4( vColor.rgb * a, a );"}
}`, "motes", 4);
    mesh.onBeforeRender = () => { uniforms.uLook.value = env.look.x; };
    return { mesh, uniforms };
  };

  // ==========================================================================
  //  Snopy światła
  // ==========================================================================
  VX.beams = (env, list, { colors = null } = {}) => {
    const tints = colors || list.map((q) => q.color), n = tints.length;
    const uniforms = { uTime: VX.tex.uniforms.uTime, uTints: { value: tints.map((c) => new THREE.Vector3(...bytes(c))) }, uShift: { value: 0 } };
    const geo = quads(list.map(({ at, angle = 0, long = 8, from = 0.1, to = 1, color, power = 0.35, swing = 0, speed = 0.2, phase = 0 }, i) => (
      { position: at, beam: [long, from, to, angle], move: [swing, speed, phase, power], ink: [colors ? color : i] })), { position: 3, beam: 4, move: 4, ink: 1 });
    const mesh = light(env, geo, uniforms, `
attribute vec4 beam, move;
attribute float ink;
attribute vec2 corner;
uniform float uTime, uShift;
uniform vec3 uTints[ ${n} ];
varying vec2 vAt;
varying vec4 vBeam;
varying vec3 vTint;
void main() {
  float a = beam.w + move.x * sin( ( uTime * move.y + move.z ) * 6.2831853 ), v = corner.y * 0.5 + 0.5, wide = mix( beam.y, beam.z, v );
  vec2 dir = vec2( sin( a ), -cos( a ) );
  vAt = vec2( corner.x * wide, v * beam.x ); vBeam = vec4( beam.xyz, move.w ); vTint = uTints[ int( mod( ink + uShift + 0.5, ${n}.0 ) ) ];
  // snop idzie w dół, więc szerokość liczy się w lewo: inaczej widz patrzyłby na tył czworokąta, którego karta nie rysuje
  gl_Position = projectionMatrix * viewMatrix * vec4( position + vec3( dir * vAt.y + vec2( dir.y, -dir.x ) * vAt.x, 0.0 ), 1.0 );
}`, `
varying vec2 vAt;
varying vec4 vBeam;
varying vec3 vTint;
${TOOLS}
void main() {
  vec2 c = floor( vAt / ${PIX * 2} ), q = ( c + 0.5 ) * ${PIX * 2};
  float v = clamp( q.y / vBeam.x, 0.0, 1.0 ), u = abs( q.x ) / mix( vBeam.y, vBeam.z, v );
  float l = steps( clamp( 1.25 - u * 1.25, 0.0, 1.0 ) * ( 1.0 - v ) * ( 1.0 - v * 0.5 ) * vBeam.w, 10.0, c );
  if ( l <= 0.0 ) discard;
  gl_FragColor = vec4( vTint * l, l * 0.2 );
}`, "beams", 2);
    return { mesh, uniforms, shift(k) { uniforms.uShift.value = (k % n + n) % n; } };
  };

  // ==========================================================================
  //  Mgła
  // ==========================================================================
  VX.mist = (env, list) => {
    const uniforms = { uTime: VX.tex.uniforms.uTime, uLook: { value: 0 }, uNoise: { value: env.own(VX.water.waves()) } };
    const geo = quads(list.map(({ z = -4, y = 0, high = 1.5, color = "#ffffff", power = 0.4, size = 3, speed = 0.15 }) => (
      { position: [Math.max(26, 26 - z * 1.2), y, z], tint: bytes(color), cloud: [high, power, 1 / size, speed] })), { position: 3, tint: 3, cloud: 4 });
    const mesh = light(env, geo, uniforms, `
attribute vec3 tint;
attribute vec4 cloud;
attribute vec2 corner;
uniform float uLook;
varying vec4 vAt;                                                  // x, wysokość w kłębie 0..1, głębokość, y
varying vec4 vCloud;
varying vec3 vTint;
void main() {
  vec3 p = vec3( uLook + corner.x * position.x, position.y + ( corner.y * 0.5 + 0.5 ) * cloud.x, position.z );
  vAt = vec4( p.x, corner.y * 0.5 + 0.5, p.z, p.y ); vCloud = cloud; vTint = tint;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}`, `
varying vec4 vAt;
varying vec4 vCloud;
varying vec3 vTint;
uniform float uTime;
uniform sampler2D uNoise;
${TOOLS}
void main() {
  vec2 c = floor( vAt.xw / ${PIX * 2} ), p = ( c + 0.5 ) * ${PIX * 2} * vCloud.z; float t = uTime * vCloud.w;
  float n = textureLod( uNoise, vec2( p.x + vAt.z * 1.7 - t, p.y * 1.6 + vAt.z ) / 8.0, 0.0 ).r * 0.6 + textureLod( uNoise, vec2( p.x * 2.3 - t * 1.6, p.y * 3.1 + vAt.z * 0.7 ) / 8.0, 0.0 ).g * 0.4;
  float l = steps( clamp( n * 1.7 - 0.25 - vAt.y * 1.15, 0.0, 1.0 ) * smoothstep( 0.0, 0.12, vAt.y ) * vCloud.y, 6.0, c );
  if ( l <= 0.0 ) discard;
  gl_FragColor = vec4( vTint * l, l );
}`, "mist", 2);
    mesh.onBeforeRender = () => { uniforms.uLook.value = env.look.x; };
    return { mesh, uniforms };
  };
})();
