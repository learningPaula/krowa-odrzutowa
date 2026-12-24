// ==========================================================================
//  Woda przed grzbietem, w dołach i za nim, na poziomie env.water. Jedna płaszczyzna; cały jej wygląd liczy shader na
//  siatce 16 pikseli na jednostkę: pasma nurtu, błyski, piana przy ziemi, głębia w dołach i odbicie grzbietu. Odbicie nie
//  jest drugą siatką: shader sam sprawdza, w który klocek trafia odbity promień (mapa uRidge niżej), dzięki temu lustro
//  łamie się na falach piksel po pikselu i nie kosztuje ani jednego trójkąta.
//
//  const sea = VX.water(env, { things, ramp, shade, ... })      w twórcy modułu, dowolnie nazwanego
//    things    co stoi w wodzie: [{ x, z, rx, rz, foam: czy ma pianę, shade: cień 0..1, glow: światło 0..1 odbite w wodzie }]
//    ramp      osiem barw od głębi do piany; shade: pięć barw odbicia grzbietu; glint: barwa błysków słońca; lamp: barwa świateł glow
//    flow      jak szybko płynie (1 = rzeka krainy 1, 0.2 = staw); back = dokąd sięga w głąb (z)
//    splashed(x, z)      wołane, gdy bohater wpadnie do wody
//  sea.update() wołaj w update() modułu, sea.reset() w reset(), sea.changed() po zdarzeniach "break" i "restore".
//  sea.small(x, z, siła) robi krąg na wodzie. Pluski bohatera i okruchów przychodzą same, przez env.ripple.
//  Odbicie zna tylko pierwsze 254 obrazki krainy, więc obrazki przednich ścian gruntu rejestruj na początku pliku krainy.
// ==========================================================================
"use strict";
(() => {
  const GRID = 16;                  // pikseli wody na jednostkę
  const SIDE = 12;                  // tyle kolumn poza mapą zna mapa odbić (dalej powtarza się skrajna)
  const RINGS = 12, OWN_RINGS = 4;  // tyle kręgów na wodzie naraz; pierwsze cztery są dla zwierząt i ozdób, żeby nie wypierały plusku bohatera
  const RING_LIFE = 3.2;            // sekundy
  const NEAR = { x: -10, z: 0.5, w: 68, d: 12, k: 8 };      // obszar mapy piany przy rzeczach stojących w wodzie; k = punktów na jednostkę

  // ---------- fale: bezszwowy szum, cztery niezależne kanały ----------
  const WAVES = 64;
  let wavePixels = null;
  function waves() {
    if (!wavePixels) {
      wavePixels = new Uint8Array(WAVES * WAVES * 4);
      for (let y = 0; y < WAVES; y++) for (let x = 0; x < WAVES; x++) for (let k = 0; k < 4; k++) {
        const n = VX.noise(x / 8, y / 8, 11 + k, 8) * 0.68 + VX.noise(x / 4, y / 4, 31 + k, 16) * 0.32;
        wavePixels[(y * WAVES + x) * 4 + k] = VX.clamp((n - 0.5) * 1.6 + 0.5, 0, 1) * 255;
      }
    }
    const tex = new THREE.DataTexture(wavePixels, WAVES, WAVES, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true; tex.anisotropy = 4; tex.needsUpdate = true;
    return tex;
  }

  // od głębi do piany; woda bierze z tej listy kolory pasm
  const RAMP = ["#123f5c", "#19557a", "#226c92", "#2f86a9", "#48a0bd", "#6dbccf", "#a3dade", "#effcf4"];
  // odbicie grzbietu ma własną, zielonkawą listę: brąz ziemi zmieszany z błękitem dałby szarość
  const SHADE = ["#14444f", "#1c5561", "#286a72", "#3f8784", "#6fb28a"];

  // ---------- wspólne dla wody i dla odbić: siatka pikseli wody i warstwy fal ----------
  const WAVY = `
uniform float uTime, uFlow;
uniform highp sampler2DArray uBlocks;
uniform sampler2D uWaves;
// próg z miękkim brzegiem: piksel wody zapala się i gaśnie płynnie, więc nic nie miga
float over( float v, float edge, float soft ) { return clamp( ( v - edge ) / soft + 0.5, 0.0, 1.0 ); }
vec3 chance( vec3 c ) {
  uvec3 h = uvec3( ivec3( c ) + 4096 ) * 1664525u + 1013904223u;
  h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y; h ^= h >> 16u;
  h.x += h.y * h.z; h.y += h.z * h.x; h.z += h.x * h.y;
  return vec3( h & 65535u ) / 65535.0;
}
// środek piksela wody; na jego brzegu płynne przejście na szerokość piksela ekranu
vec2 pixel( vec2 g, vec2 w ) {
  vec2 f = fract( g );
  return ( floor( g ) + clamp( f / w, 0.0, 0.5 ) + clamp( ( f - 1.0 ) / w + 0.5, 0.0, 0.5 ) ) / ${GRID}.0;
}
// trzy warstwy fal płyną z nurtem w prawo, każda swoim tempem (uFlow = droga nurtu): a, b = szerokie pasma, c = drobne kreski
const vec2 SA = vec2( 0.035, 0.2 ), SB = vec2( 0.05, 0.3 ), SC = vec2( 0.1, 0.8 );
vec4 waveA( vec2 p, vec2 dx, vec2 dy ) { return textureGrad( uWaves, ( p - vec2( 0.34, 0.03 ) * uFlow ) * SA, dx * SA, dy * SA ); }
vec4 waveB( vec2 p, vec2 dx, vec2 dy ) { return textureGrad( uWaves, ( p - vec2( 0.18, -0.05 ) * uFlow ) * SB + 0.37, dx * SB, dy * SB ); }
vec4 waveC( vec2 p, vec2 dx, vec2 dy ) { return textureGrad( uWaves, ( p - vec2( 0.26, 0.02 ) * uFlow ) * SC + 0.71, dx * SC, dy * SC ); }
// brzegi pasm strzępią się na krótkie kreski, zamiast rozmywać; daleko, gdzie piksel jest mały, już nie
float strokeAt( float x, float row ) { return chance( vec3( floor( x / 5.0 + mod( row, 7.0 ) * 0.37 ), row, 5.0 ) ).x - 0.5; }
float ragged( vec2 g, vec2 w ) {
  float row = floor( g.y ), f = g.y - row, side = f < 0.5 ? -1.0 : 1.0;
  float blend = clamp( 0.5 - ( f < 0.5 ? f : 1.0 - f ) / w.y, 0.0, 0.5 );       // na granicy wierszy wygładzone jak w pixel()
  return mix( strokeAt( g.x, row ), strokeAt( g.x, row + side ), blend ) * clamp( 1.5 - w.y, 0.0, 1.0 );
}
// jak mocno lustro rozpada się na kreski w danej odległości od odbijanej rzeczy (jednostki tafli)
float mirrored( float c, float rag, float away ) { return over( c + rag * 0.2, 0.02 + away * 0.13, 0.05 ) * mix( 1.0, 0.55, clamp( ( away - 1.6 ) / 2.4, 0.0, 1.0 ) ); }
`;

  // ==========================================================================
  //  Woda
  // ==========================================================================
  const WATER_VERTEX = `
#include <common>
#include <fog_pars_vertex>
varying vec3 vPos;
void main() {
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vPos = world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

  const WATER_FRAGMENT = `
#include <common>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif
${WAVY}
uniform sampler2D uRidge, uThings;
uniform vec2 uMap;
uniform vec3 uRamp[ 8 ], uShade[ 5 ], uGlint, uLamp;
uniform vec4 uRings[ ${RINGS} ], uSwim[ 4 ];
uniform int uLive;
varying vec3 vPos;

vec4 cellAt( float col, float row ) {
  return texelFetch( uRidge, ivec2( clamp( col + ${SIDE}.0, 0.0, uMap.x - 1.0 ), clamp( row, 0.0, uMap.y - 1.0 ) ), 0 );
}
// kolor z listy: pełne stopnie, tylko na granicy miękkie przejście
vec3 tone( float v ) {
  v = clamp( v, 0.0, 6.999 );
  float w = max( fwidth( v ), 0.05 ), i = floor( v ), f = v - i;
  return mix( uRamp[ int( i ) ], uRamp[ int( i ) + 1 ], clamp( ( f - 1.0 ) / w + 1.0, 0.0, 1.0 ) );
}
vec3 shade( float m ) {
  m = clamp( m, 0.0, 3.999 );
  return mix( uShade[ int( m ) ], uShade[ int( m ) + 1 ], over( fract( m ), 0.94, 0.1 ) );
}
// kolor klocka w lustrze; pic = numer obrazka + 1 (255 = nieznany)
vec3 earth( float pic, vec2 at, float rag, float dim ) {
  float n = floor( pic * 255.0 + 0.5 ), lum = 0.12;
  if ( n < 254.5 ) lum = dot( textureLod( uBlocks, vec3( at, n - 1.0 ), 1.0 ).rgb, vec3( 0.3, 0.6, 0.1 ) );
  return shade( sqrt( lum ) * 7.4 * dim - 0.65 + rag * 0.3 );
}

void main() {
  vec2 g = vPos.xz * ${GRID}.0, w = max( fwidth( g ), vec2( 1e-4 ) ), p = pixel( g, w );
  vec2 dx = dFdx( vPos.xz ), dy = dFdy( vPos.xz );
  float t = uTime, rag = ragged( g, w );
  vec4 a = waveA( p, dx, dy ), b = waveB( p, dx, dy ), c = waveC( p, dx, dy );
  float swell = a.r + b.g - 1.0;

  // ziemia dokoła: odległość do brzegu i do najbliższego dołu
  float col = floor( p.x ), fx = p.x - col, shore = 2.0, pit = 2.0;
  float dFront = max( max( p.y - ${0.5 + VX.FOOT / VX.TEXELS}, -p.y - 0.5 ), 0.0 ), dBack = max( abs( p.y + 1.5 ) - 1.0, 0.0 ), dPit = max( abs( p.y + 1.0 ) - 1.5, 0.0 );
  for ( int i = -1; i <= 1; i ++ ) {
    vec4 k = cellAt( col + float( i ), 0.0 );
    float gap = i < 0 ? fx : i > 0 ? 1.0 - fx : 0.0;       // w poprzek ekranu nic się nie skraca, więc tam piana jest węższa
    if ( k.r > 0.0 ) shore = min( shore, length( vec2( gap * 2.2, dFront ) ) );
    if ( k.g > 0.0 ) shore = min( shore, length( vec2( gap * 2.2, dBack ) ) );
    else pit = min( pit, length( vec2( gap, dPit ) ) );
  }
  // rzeczy stojące w wodzie: r = odległość, g = ich cień, b = światło, które się w niej odbija
  vec4 things = textureLod( uThings, ( p - vec2( ${NEAR.x}.0, ${NEAR.z} ) ) / vec2( ${NEAR.w}.0, ${NEAR.d}.0 ), 0.0 );
  if ( p.y < ${NEAR.z} ) things = vec4( 1.0, 0.0, 0.0, 0.0 );

  // kręgi po plusku i ślady za pływającymi kaczkami; obie pętle są drogie, więc liczą tylko to, co jest na wodzie
  float ring = 0.0, crest = 0.0, wake = 0.0;
  for ( int i = 0; i < uLive; i ++ ) {
    float age = t - uRings[ i ].z;
    if ( age < 0.0 || age > ${RING_LIFE} ) continue;
    float far = distance( p, uRings[ i ].xy ), d = far - 0.2 - age * 1.15, power = uRings[ i ].w;
    ring += power * ( 1.0 - age / ${RING_LIFE} ) * exp( -d * d * 9.0 ) * cos( d * 13.0 );
    // duży plusk: spieniony grzbiet pierwszej fali i kipiel w środku
    crest = max( crest, clamp( power - 1.0, 0.0, 0.6 ) * max( ( 1.0 - age / 1.2 ) * exp( -d * d * 60.0 ) * 2.4, 2.0 - age * 1.3 - far * 2.4 ) );
  }
  if ( p.y > 1.5 && abs( p.x - uSwim[ 0 ].x ) < 4.0 ) for ( int i = 0; i < 4; i ++ ) {
    vec2 d = p - uSwim[ i ].xy, dir = uSwim[ i ].zw;
    float speed = length( dir ), size = i == 0 ? 1.0 : 0.6;
    if ( speed < 0.05 || dot( d, d ) > 2.6 ) continue;
    dir /= speed;
    float back = -dot( d, dir ), side = abs( d.x * dir.y - d.y * dir.x );
    float arm = 1.0 - smoothstep( 0.035, 0.09, abs( side - 0.13 * size - back * 0.36 ) );
    wake = max( wake, arm * smoothstep( -0.1, 0.05, back ) * ( 1.0 - smoothstep( 0.35, 1.35, back / size ) ) * min( speed * 2.4, 1.0 ) );
  }

  // ---- kolor wody: w dołach i tuż za grzbietem głęboka, dalej coraz jaśniejsza od nieba ----
  float behind = smoothstep( -3.5, -15.0, p.y );
  float deep = 1.0 - smoothstep( 0.55, 2.3, pit + ( a.b - 0.5 ) * 0.9 * step( 0.5, p.y ) );
  float v = p.y > 0.5 ? mix( 3.6, 1.0, deep ) : mix( 1.0, 4.35, behind );
  float bank = over( p.y + 18.6 + ( b.b - 0.5 ) * 3.0 + rag * 0.8, 0.0, 0.5 );        // 0 = widać w wodzie drugi brzeg
  v -= ( 1.0 - bank ) * 1.15;
  v += swell * mix( mix( 1.5, 0.95, deep ), 0.8, behind ) + ring * 1.6 + rag * 0.26 + wake * 1.5 - things.g * 1.2;

  float light = 1.0;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  light = getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, 1.0, directionalLightShadows[ 0 ].shadowBias, 0.0,
    directionalShadowMatrix[ 0 ] * vec4( p.x + ( b.b + c.b - 1.0 ) * 0.4, vPos.y, p.y, 1.0 ) );    // brzeg cienia faluje z wodą
#endif
  v -= ( 1.0 - light ) * 0.8;
  vec3 color = tone( v );

  // ---- odbicie grzbietu: przy ziemi pełne, dalej rozpada się na kreski ----
  vec3 ray = vec3( p.x, vPos.y, p.y ) - cameraPosition;
  float away = max( p.y - 0.5, 0.0 ), bend = min( away, 3.0 ) * 0.11, run = away / -ray.z;
  if ( p.y > -2.5 ) {
    vec2 hit = vec2( p.x + ray.x * run + ( b.b + c.b * 0.5 - 0.75 ) * bend * 2.4 + ring * 0.2, vPos.y - ray.y * run + ( b.r - 0.5 ) * bend );
    float hc = floor( hit.x ), row = floor( hit.y ), shown = 0.0;
    vec4 k = cellAt( hc, row );
    vec3 dark = color;
    float stir = rag + ( ring + wake ) * 4.0 - things.g;
    if ( p.y > 0.5 && k.r > 0.0 ) { dark = earth( k.r, hit, stir, 1.0 ); shown = 1.0; }
    else {
      // promień wpadł w otwór: może trafić w bok dołu albo w ścianę wnęki za wykopanym blokiem
      float z = min( p.y, 0.5 ), way = ray.x > 0.0 ? 1.0 : -1.0, edge = ( hc + max( way, 0.0 ) - hit.x ) / ( abs( ray.x ) < 1e-3 ? 1e-3 * way : ray.x );
      float zSide = z + ray.z * edge, ySide = hit.y - ray.y * edge;
      vec4 next = cellAt( hc + way, floor( ySide ) );
      if ( k.g > 0.0 && z > -0.5 && zSide < -0.5 ) { dark = earth( k.g, hit, stir, 0.72 ); shown = 1.0; }
      else if ( zSide > -2.5 && ( zSide > -0.5 ? next.r : next.g ) > 0.0 ) {
        float pic = next.r > 0.0 ? next.r : next.g;
        dark = earth( pic, vec2( zSide, ySide ), stir, way > 0.0 ? 0.9 : 0.66 ); shown = 1.0;
      }
    }
    color = mix( color, dark, shown * mirrored( c.r, rag, away ) );
  }

  // ---- błyski słońca: krótkie kreski, które rosną, płyną z nurtem i gasną ----
  vec2 q = p / vec2( 1.1, 0.5 ), cell = floor( q );
  float when = t / 3.4 + chance( vec3( cell, 0.0 ) ).x, u = fract( when );
  vec3 lot = chance( vec3( cell, floor( when ) ) );
  vec2 spot = ( floor( ( cell + 0.25 + lot.xy * 0.5 ) * vec2( 1.1, 0.5 ) * ${GRID}.0 ) + 0.5 ) / ${GRID}.0;
  float crowd = over( textureLod( uWaves, cell * vec2( 0.05, 0.07 ) + t * 0.004, 0.0 ).b, 0.55, 0.3 );      // jest ich raz gęściej, raz rzadziej
  float size = sin( min( u / 0.36, 1.0 ) * PI ) * ( 2.6 + lot.x * 1.8 ) * step( 0.9 - crowd * 0.42, lot.z ) * clamp( 1.6 - w.y, 0.0, 1.0 );
  vec2 off = abs( p - spot ) * ${GRID}.0;
  float glint = clamp( size - off.x - off.y * 2.2, 0.0, 1.0 );
  color = mix( color, uGlint, glint * light * ( 1.0 - deep * 0.6 ) );

  // ---- piana: poszarpany pasek przy ziemi i druga, rzadsza linia trochę dalej ----
  float along = p.y > 0.5 || p.y < -2.5 ? p.x : p.y, lit = mix( 0.55, 1.0, light );
  vec4 e = textureLod( uWaves, vec2( along * 0.16 + t * 0.015, 0.13 + t * 0.03 ), 0.0 );
  vec4 h = textureLod( uWaves, vec2( along * 0.45 - t * 0.02, 0.61 + t * 0.02 ), 0.0 );
  float lace = floor( ( e.r * 0.6 + h.g * 0.7 ) * 4.4 - 0.4 ) / ${GRID}.0;
  float rim = min( shore, things.r + 0.055 + ( 1.0 - over( h.g + rag * 0.5, 0.5, 0.1 ) ) * 0.09 );
  color = mix( color, uRamp[ 6 ] * lit, over( lace + 0.075 - rim, 0.0, 0.02 ) );
  color = mix( color, uRamp[ 7 ] * lit, over( lace - rim, 0.0, 0.02 ) );
  color = mix( color, uRamp[ 7 ] * lit, over( crest + ( h.a - 0.5 ) * 0.5 * step( 0.01, crest ) + rag * 0.35, 0.46, 0.06 ) );
  float second = over( 0.036 - abs( shore - 0.24 - e.a * 0.22 ), 0.0, 0.02 ) * over( h.b, 0.56, 0.06 );
  color = mix( color, uRamp[ 5 ] * lit, second );

  color += uLamp * things.b * ( 0.7 + swell * 0.6 + rag * 0.25 );
  gl_FragColor = vec4( color, 1.0 );
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

  // Mapa rzeczy stojących w wodzie: r = odległość do najbliższej (piana), g = cień wokół niej, b = światło w wodzie
  function thingsMap(things) {
    const { k } = NEAR, w = NEAR.w * k, h = NEAR.d * k, d = new Uint8Array(w * h * 4);
    for (let i = 0; i < d.length; i += 4) d[i] = 255;
    // odległość od elipsy; k = ile razy ostrzej liczyć ją w poprzek ekranu, gdzie nic się nie skraca
    const beyond = (dx, dz, rx, rz, k) => { const q = Math.hypot(dx / rx, dz / rz); return q > 1 ? Math.hypot(dx * k, dz) * (1 - 1 / q) : 0; };
    for (const { x, z, rx, rz, foam, shade = 0, glow = 0 } of things) {
      const more = glow ? 2 : 1, x0 = Math.max(0, Math.floor((x - rx - more - NEAR.x) * k)), x1 = Math.min(w - 1, Math.ceil((x + rx + more - NEAR.x) * k));
      const z0 = Math.max(0, Math.floor((z - rz - more - NEAR.z) * k)), z1 = Math.min(h - 1, Math.ceil((z + rz + more - NEAR.z) * k));
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        const px = NEAR.x + (i + 0.5) / k, pz = NEAR.z + (j + 0.5) / k, at = (j * w + i) * 4;
        if (foam) d[at] = Math.min(d[at], beyond(px - x, pz - z, rx, rz, 2.4) * 255);
        d[at + 1] = Math.max(d[at + 1], shade * 255 * (1 - VX.smoothstep(0.02, 0.3, beyond(px - x - 0.1, pz - z + 0.06, rx, rz, 1))));      // cień pada w prawo i od widza
        if (glow) d[at + 2] = Math.min(255, d[at + 2] + glow * 255 * (1 - VX.smoothstep(0, 1.6, beyond(px - x, pz - z, rx, rz, 1))));
      }
    }
    const tex = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    return tex;
  }

  // ==========================================================================
  function water(env, { things = [], ramp = RAMP, shade = SHADE, glint = "#fff4d2", lamp = "#000000", flow = 1, back = -23.5, splashed = null } = {}) {
    const { own } = env, W = env.water, uWaves = { value: own(waves()) }, uFlow = { value: 0 };

    // ---------- mapa odbić ----------
    // kolumny × rzędy, od dołu; r = obrazek przedniej ściany klocka + 1, g = to samo dla ściany za wykopanym
    // blokiem; 0 = pusto, 255 = klocek o nieznanym obrazku. Obrazki bierzemy z gotowej siatki terenu, więc w każdej
    // klatce teren musi ją poprawić, zanim rzeka ją przeczyta; moduły działają w kolejności skryptów.
    const { terrain } = env.parts;
    if (!terrain) throw new Error("VX: woda odbija siatkę terenu, więc w index.html terrain.js musi być przed plikiem z wodą");
    let ridge = null, known = null, stale = true;
    own({ dispose() { if (ridge) ridge.dispose(); } });
    function readRidge(geo) {
      const w = env.world, cw = w.cols + SIDE * 2, ch = w.rows, map = w.land.map;
      if (!ridge || ridge.image.width !== cw || ridge.image.height !== ch) {
        if (ridge) ridge.dispose();
        ridge = new THREE.DataTexture(new Uint8Array(cw * ch * 4), cw, ch, THREE.RGBAFormat, THREE.UnsignedByteType);
        ridge.magFilter = ridge.minFilter = THREE.NearestFilter;
        uniforms.uRidge.value = ridge; uniforms.uMap.value.set(cw, ch);
      }
      const d = ridge.image.data;
      for (let r = 0; r < ch; r++) for (let i = 0; i < cw; i++) {
        const c = i - SIDE, at = ((ch - 1 - r) * cw + i) * 4, inside = c >= 0 && c < w.cols;
        const ground = r >= w.floorRow && VX.isBlock(map[r][VX.clamp(c, 0, w.cols - 1)]);
        d[at] = (inside ? w.block(c, r) : ground) ? 255 : 0; d[at + 1] = ground ? 255 : 0;
      }
      const p = geo.attributes.position.array, n = geo.attributes.normal.array, k = geo.attributes.block.array;
      for (let v = 0; v + 3 < p.length / 3; v += 4) {
        if (n[v * 3 + 2] < 0.9 || Math.abs(p[v * 3 + 6] - p[v * 3]) < 0.5 || Math.abs(p[v * 3 + 7] - p[v * 3 + 1]) < 0.5) continue;
        const c = Math.floor((p[v * 3] + p[v * 3 + 6]) / 2) + SIDE, y = Math.floor((p[v * 3 + 1] + p[v * 3 + 7]) / 2), z = p[v * 3 + 2], pic = k[v * 4] + 1;
        if (c < 0 || c >= cw || y < 0 || y >= ch || pic > 254) continue;
        const at = (y * cw + c) * 4;
        if (Math.abs(z - 0.5) < 0.2 && d[at]) d[at] = pic; else if (Math.abs(z + 0.5) < 0.2 && d[at + 1]) d[at + 1] = pic;
      }
      ridge.needsUpdate = true; stale = false;
    }

    // ---------- płaszczyzna ----------
    const colors = (list) => ({ value: list.map((c) => new THREE.Color(c)) });
    const uniforms = Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]), VX.tex.uniforms, {
      uWaves, uFlow, uRidge: { value: null }, uMap: { value: new THREE.Vector2(1, 1) }, uThings: { value: own(thingsMap(things)) },
      uRamp: colors(ramp), uShade: colors(shade), uGlint: { value: new THREE.Color(glint) }, uLamp: { value: new THREE.Color(lamp) },
      uRings: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) },
      uLive: { value: 0 }, uSwim: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
    });
    const water = new THREE.Mesh(own(new THREE.PlaneGeometry(130, 54.5 - back)), own(new THREE.ShaderMaterial({ uniforms, vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, lights: true, fog: true })));
    water.geometry.rotateX(-Math.PI / 2);
    water.position.set(25, W, (54.5 + back) / 2);      // aż za dolny brzeg ekranu, także w wąskim oknie
    water.receiveShadow = true; water.name = "water";
    water.renderOrder = 1;                             // po reszcie: nie liczymy wody, którą zasłania grzbiet
    env.scene.add(water);

    // ---------- kręgi na wodzie: środek, chwila plusku i siła; każda grupa miejsc zapełnia się w kółko ----------
    const rings = uniforms.uRings.value;
    let nextRing = 0, nextSmall = 0;
    function small(x, z, strength) {                               // pluski zwierząt i ozdób
      rings[nextSmall].set(x, z, VX.clock.t, strength);
      nextSmall = (nextSmall + 1) % OWN_RINGS;
    }
    // siła: 0.5 = kropla, 1 = żaba, od 1.2 w górę także biała piana (bohater wpada z siłą 1.6)
    function ripple(x, z, strength = 1) {
      rings[OWN_RINGS + nextRing].set(x, z, VX.clock.t, strength);
      nextRing = (nextRing + 1) % (RINGS - OWN_RINGS);
      if (strength > 1 && splashed) splashed(x, z);
    }
    function countRings() {
      let live = 0;
      for (let i = 0; i < RINGS; i++) if (VX.clock.t - rings[i].z < RING_LIFE) live = i + 1;
      uniforms.uLive.value = live;
    }

    env.ripple = ripple;
    return {
      mesh: water, uniforms, small, ripple, reset() { stale = true; }, changed() { stale = true; },
      update() {
        uFlow.value = VX.clock.t * flow;
        const now = terrain.mesh.geometry;                              // nowa, gdy jej pamięć musiała urosnąć
        if (stale || now !== known) { known = now; readRidge(now); }
        countRings();
      },
    };
  }
  water.GRID = GRID; water.WAVY = WAVY; water.waves = waves;             // dla rzeczy odbitych w wodzie (river.js)
  VX.water = water;
})();
