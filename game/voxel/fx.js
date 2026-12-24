// ==========================================================================
//  Efekty: obłoczki, kurz, okruchy, plusk, gwiazdki i iskierka ukrytego kilofa. Same słuchają zdarzeń gry.
//
//  Wszystko to małe jednobarwne sześciany w jednej siatce (jedno rysowanie), w stałej puli miejsc:
//  w trakcie gry nie powstaje żaden nowy obiekt. Cząstki żyją w stałych krokach gry (tick), a update()
//  pokazuje położenie między dwoma ostatnimi krokami, więc na ekranie 120 Hz ruch też jest gładki.
//  Prędkości: jednostki na krok; czasy: kroki (60 na sekundę).
//
//  Inne moduły dokładają swoje cząstki do tej samej siatki, w tick() albo on():
//    env.parts.fx.spawn(VX.bits.SMOKE, x, y, z, vx, vy, vz, wielkość, czas, barwa, świecenie 0..1, spłaszczenie, opóźnienie)
//    barwa = VX.dye("#hex"), zrobiona raz, przy wczytywaniu pliku; samo VX.bits jest dopiero po wczytaniu tego pliku, więc sięgaj po nie w trakcie gry
//  Skąd leci gaz i gdzie krążą gwiazdki, mówi moduł bohatera: vent { back, up } i head { ahead, up }, w jednostkach od środka stóp.
// ==========================================================================

"use strict";
(() => {
  const { clamp, smoothstep, hash } = VX, TAU = Math.PI * 2;
  const FRONT = 0.5 + VX.RELIEF / VX.TEXELS;                       // przed najdalej wystającym kamieniem ściany

  // ---------- kolory (liniowo, jak kolory wierzchołków) ----------
  const palette = (...list) => list.map((hex) => VX.dye(hex));
  const GAS = palette("#f8fff0", "#e4fcd4", "#c8f5b4", "#a9e595");      // od wierzchu obłoczka do spodu; chłodniejsze i bledsze od trawy, żeby się od niej odcinał
  const MILK = palette("#ffffff", "#f7f4ee", "#e9eef8");
  const RED = palette("#e8343c", "#ff5f56", "#c92234");
  const WATER = palette("#ffffff", "#dff6ff", "#a9e2f5", "#6cc4e4");
  const SOFT = palette("#ffffff", "#fcf9ff", "#efe8fa", "#ddd3f0");
  const ICE = palette("#8fe3ff", "#d8f7ff", "#ffffff");
  const GOLD = palette("#ffd13a", "#ffe682", "#fff6cf");
  const SPARKLE = palette("#fff3c4")[0], RIM = palette("#161a38")[0];      // iskierka kilofa i jej ciemna obwódka, bez której ginie na jasnej ścianie
  // ścianka jest gładka, tylko dół i prawy brzeg są odrobinę ciemniejsze: sześcian ma wyraźne krawędzie
  VX.tex.paint("fxCube", (t) => t.fill(["#dedee8", "#ffffff"], (x, y) => y > 27 || x > 28 ? 0.2 : 0.8), { dither: 0 });

  // ---------- zachowanie cząstek ----------
  //   g: przyspieszenie w pionie; drag: ile prędkości zostaje po kroku; bounce: odbicie od klocków (0 = nie zderza się)
  //   from → 1 do chwili grow (część życia), od chwili fade maleje do zera; spin: obrót na krok; tumble: czy obraca się dowolnie
  const PUFF  = { g: 0.0019,  drag: 0.88,  bounce: 0.15,  from: 0.3, grow: 0.28, fade: 0.42, spin: 0.012, tumble: false };
  const DUST  = { g: 0.0006,  drag: 0.87,  bounce: 0,    from: 0.5, grow: 0.2,  fade: 0.3,  spin: 0.03,  tumble: false };
  const CRUMB = { g: -0.015,  drag: 0.985, bounce: 0.38, from: 1,   grow: 0,    fade: 0.65, spin: 0.28,  tumble: true };
  const PIECE = { g: -0.015,  drag: 0.985, bounce: 0.42, from: 1.8, grow: 0.2,  fade: 0.62, spin: 0.2,   tumble: true };
  const DROP  = { g: -0.016,  drag: 0.965, bounce: 0.1,  from: 0.7, grow: 0.12, fade: 0.8,  spin: 0.05,  tumble: false };
  const FOAM  = { g: 0,       drag: 0.93,  bounce: 0,    from: 0.4, grow: 0.15, fade: 0.4,  spin: 0.01,  tumble: false };
  const TWINK = { g: -0.0012, drag: 0.92,  bounce: 0,    from: 0.6, grow: 0.15, fade: 0.35, spin: 0.15,  tumble: true };
  // tylko dla krain: dym rośnie i rzednie, płomień od razu maleje, żar unosi się i gaśnie, konfetti (spłaszczone) opada, wirując
  const SMOKE = { g: 0.0011,  drag: 0.95,  bounce: 0,    from: 0.35, grow: 0.45, fade: 0.45, spin: 0.02, tumble: false };
  const FLAME = { g: 0.0004,  drag: 0.9,   bounce: 0,    from: 1,   grow: 0,    fade: 0.05, spin: 0.06,  tumble: false };
  const EMBER = { g: 0.0012,  drag: 0.97,  bounce: 0,    from: 1,   grow: 0,    fade: 0.5,  spin: 0.1,   tumble: true };
  const FLAKE = { g: -0.002,  drag: 0.955, bounce: 0.05, from: 1,   grow: 0,    fade: 0.85, spin: 0.17,  tumble: true };
  VX.bits = { PUFF, DUST, CRUMB, PIECE, DROP, FOAM, TWINK, SMOKE, FLAME, EMBER, FLAKE };

  // gwiazdka z prostokątów w pikselach tekstury: [środek x, środek y, szerokość, wysokość]
  const STAR = [[0, 2.5, 1, 1], [0, 1.5, 3, 1], [0, 0.5, 7, 1], [0, -0.5, 5, 1], [-1.5, -1.5, 2, 1], [1.5, -1.5, 2, 1], [-2.5, -2.5, 1, 1], [2.5, -2.5, 1, 1]];
  const STARS = 3, DIZZY = 72;                                     // tyle gwiazdek krąży nad głową po trafieniu i tyle kroków

  VX.add("fx", (env) => {
    const POOL = 600, SLOTS = POOL + STARS * STAR.length + 5;       // cząstki + gwiazdki + iskierka kilofa
    const { own } = env, rnd = VX.rng(61);
    const level = env.water === null ? -1e9 : env.water;            // powierzchnia wody; bez wody nic do niej nie wpadnie
    const VENT = { back: 0.44, up: 0.42 }, HEAD = { ahead: 0.18, up: 1.12 };
    const vent = () => env.parts.hero && env.parts.hero.vent || VENT, head = () => env.parts.hero && env.parts.hero.head || HEAD;

    // ---------- siatka ----------
    const mat = own(VX.tex.material({ key: "fx", extra(s) {        // glow: ile cząstka świeci własnym kolorem, bez cienia
      s.vertexShader = "attribute float glow;\nvarying float vGlow;\n" + VX.swap(s.vertexShader, "vTile = uv;", "vTile = uv; vGlow = glow;");
      s.fragmentShader = "varying float vGlow;\n" + VX.swap(s.fragmentShader, "outgoingLight = mix( outgoingLight, uFlash.rgb, uFlash.a );", "outgoingLight = mix( outgoingLight, diffuseColor.rgb, vGlow );");
    } }));
    const cube = own(new VX.Builder().box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, "fxCube", { ao: [1, 0.8] }).geometry());
    const mesh = own(new THREE.InstancedMesh(cube, mat, SLOTS));
    mesh.name = "fx"; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; mesh.count = 0;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * 3), 3);
    const glowing = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS), 1);
    cube.setAttribute("glow", glowing);
    for (const a of [mesh.instanceMatrix, mesh.instanceColor, glowing]) a.setUsage(THREE.DynamicDrawUsage);
    env.scene.add(mesh);
    const M = mesh.instanceMatrix.array, C = mesh.instanceColor.array, G = glowing.array;

    // sześcian nr n: miejsce, obrót o kąt wokół osi (a, b, c) i rozmiary
    function show(n, x, y, z, a, b, c, angle, w, h, d, color, bright, glow) {
      const cos = Math.cos(angle), sin = Math.sin(angle), k = 1 - cos, o = n * 16;
      M[o] = (a * a * k + cos) * w;          M[o + 1] = (a * b * k + c * sin) * w; M[o + 2] = (a * c * k - b * sin) * w;  M[o + 3] = 0;
      M[o + 4] = (a * b * k - c * sin) * h;  M[o + 5] = (b * b * k + cos) * h;     M[o + 6] = (b * c * k + a * sin) * h;  M[o + 7] = 0;
      M[o + 8] = (a * c * k + b * sin) * d;  M[o + 9] = (b * c * k - a * sin) * d; M[o + 10] = (c * c * k + cos) * d;     M[o + 11] = 0;
      M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      C[n * 3] = color[0] * bright; C[n * 3 + 1] = color[1] * bright; C[n * 3 + 2] = color[2] * bright; G[n] = glow;
    }

    // ---------- pula cząstek ----------
    const p = {}, fields = [], kinds = new Array(POOL).fill(null), tints = new Array(POOL).fill(null);
    for (const name of ["x", "y", "z", "fromX", "fromY", "fromZ", "vx", "vy", "vz", "ax", "ay", "az", "turn", "spin", "size", "flat", "age", "span", "bright", "glow"]) fields.push(p[name] = new Float32Array(POOL));
    let live = 0, cursor = 0;                                       // zajęte są miejsca 0..live-1; gdy brakuje, ustępują kolejne najstarsze
    // flat = spłaszczenie (piana) albo wydłużenie (krople) w pionie; wait = po tylu krokach się pojawi
    function spawn(kind, x, y, z, vx, vy, vz, size, span, tint, glow = 0, flat = 1, wait = 0) {
      const i = live < POOL ? live++ : (cursor = (cursor + 1) % POOL);
      p.x[i] = p.fromX[i] = x; p.y[i] = p.fromY[i] = y; p.z[i] = p.fromZ[i] = z;
      p.vx[i] = vx; p.vy[i] = vy; p.vz[i] = vz;
      if (kind.tumble) {
        const h = rnd() * 2 - 1, k = Math.sqrt(1 - h * h), a = rnd() * TAU;
        p.ax[i] = k * Math.cos(a); p.ay[i] = h; p.az[i] = k * Math.sin(a); p.turn[i] = 0;
      } else { p.ax[i] = p.az[i] = 0; p.ay[i] = 1; p.turn[i] = (rnd() - 0.5) * 0.9; }
      p.spin[i] = (rnd() * 2 - 1) * kind.spin; p.size[i] = size; p.flat[i] = flat;
      p.age[i] = -wait; p.span[i] = span; p.bright[i] = 0.93 + rnd() * 0.12; p.glow[i] = glow;
      kinds[i] = kind; tints[i] = tint;
    }
    function drop(i) {                                              // ostatnia cząstka zajmuje zwolnione miejsce
      live--;
      for (let f = 0; f < fields.length; f++) fields[f][i] = fields[f][live];
      kinds[i] = kinds[live]; tints[i] = tints[live];
    }
    const any = (list) => list[Math.floor(rnd() * list.length)];
    const spread = (v) => (rnd() * 2 - 1) * v;

    // ---------- z czego są klocki: barwy okruchów i kurzu ----------
    // Pole matter w opisie krainy: obrazki, z których biorą się barwy, [bok, wierzch, kurz] (bez dwóch ostatnich: jak bok), osobno
    // dla klocka na wierzchu (top), tuż pod nim (body), głębiej (deep) i twardego (hard; bez niego twardy jest jak reszta).
    // dust = barwa, ku której płowieje kurz (r, g, b liniowo); hurt = barwy okruchów, które lecą przy trafieniu ("#hex"), bez niego mleko i czerwień.
    const { dust: pale = [0.76, 0.67, 0.5], hurt, ...pictures } = env.style.matter, matter = {}, crumbs = hurt && palette(...hurt);
    for (const [name, [side, top = side, dust = side]] of Object.entries(pictures)) {
      const take = (tex, n) => VX.tex.colors(tex, n).map((c) => c.map(VX.linear));
      matter[name] = { bits: take(side, 9), turf: take(top, 7), dust: take(dust, 6).map((c) => c.map((v, i) => v * 0.35 + pale[i])) };
    }
    const { isBlock } = VX;
    function matterAt(c, r, hard) {
      if (hard && matter.hard) return matter.hard;
      const map = env.world.land.map;
      for (let k = 1; k <= 2; k++) if (!map[r - k] || !isBlock(map[r - k][c])) return k === 1 ? matter.top : matter.body || matter.top;
      return matter.deep || matter.body || matter.top;
    }

    // ---------- zderzenia ----------
    // przed z = -0.5 klocki gry, za nim skarpa, która stoi zawsze (grunt z początku krainy); przed z = 0.5 nic
    function solid(x, y, z) {
      if (z > 0.5 || z < -2.5) return false;
      const w = env.world, c = Math.floor(x), r = w.rows - 1 - Math.floor(y);
      if (z >= -0.5) return w.block(c, r);
      const line = w.land.map[r];
      return r >= w.floorRow && !!line && isBlock(line[c]);
    }
    let plop = 0;                                                   // odstęp między kręgami na wodzie od wpadających okruchów
    function move() {
      if (plop > 0) plop--;
      for (let i = live - 1; i >= 0; i--) {
        if (++p.age[i] >= p.span[i]) { drop(i); continue; }
        if (p.age[i] <= 0) continue;                                // jeszcze czeka na swoją chwilę
        const k = kinds[i], half = p.size[i] * 0.45;
        const x0 = p.fromX[i] = p.x[i], y0 = p.fromY[i] = p.y[i], z0 = p.fromZ[i] = p.z[i];
        const vx = p.vx[i] *= k.drag, vy = p.vy[i] = p.vy[i] * k.drag + k.g, vz = p.vz[i] *= k.drag;
        let x = x0 + vx, y = y0 + vy, z = z0 + vz;
        p.turn[i] += p.spin[i];
        if (k.bounce) {
          if (solid(x + Math.sign(vx) * half, y0, z0)) { x = x0; p.vx[i] = -vx * k.bounce; }
          if (solid(x, y0, z + Math.sign(vz) * half)) { z = z0; p.vz[i] = -vz * k.bounce; }
          if (vy > 0 && solid(x, y + half, z)) { y = y0; p.vy[i] = -vy * 0.3; }
          else if (vy < 0 && solid(x, y - half, z)) {               // na ziemi: podskok, tarcie, coraz wolniejszy obrót
            y = Math.floor(y - half) + 1 + half;
            p.vy[i] = vy < -0.04 ? -vy * k.bounce : 0; p.vx[i] *= 0.72; p.vz[i] *= 0.72; p.spin[i] *= 0.6;
          }
          if (y < level && vy < 0) {                                // wpada do rzeki; co któryś okruch robi krąg
            if (!plop && k !== DROP) { ripple(x, z, 0.5); plop = 7; }
            drop(i); continue;
          }
        }
        p.x[i] = x; p.y[i] = y; p.z[i] = z;
      }
    }
    function ripple(x, z, strength) { if (env.ripple) env.ripple(x, z, strength); }      // kręgi robi woda krainy (water.js), jeśli jest

    // ---------- krowa w tej chwili (stan gry, nie wygładzony) ----------
    const cow = { x: 0, y: 0, side: 1 };
    function findCow() {
      const w = env.world, h = w.hero;
      cow.x = w.x(h.x + h.w / 2); cow.y = w.y(h.y + h.h); cow.side = h.facing > 0 ? 1 : -1;
    }

    // ---------- efekty ----------
    let gas = 0, jet = 0, after = 0, fall = 0, dizzy = 0, strides = 0, wasY = null;      // fall: za tyle kroków martwa krowa upadnie na grzbiet
    // jeden kłębek spod ogona; push = jak mocno leci do tyłu. Kłębki lecące górą są jasne, dołem ciemniejsze,
    // więc cały obłoczek ma światło i cień jak chmura
    const layered = (list, up) => list[clamp(Math.floor((1 - up) * 2), 0, 3)];
    function toot(push, size, span, wide = 1) {                    // wide: 1 = kłąb, mniej = wąski strumień
      findCow();
      const up = spread(1), big = size * (0.7 + rnd() * 0.6), time = span * (0.8 + rnd() * 0.4), tint = layered(GAS, up), from = vent();
      // ściana tuż za krową (kopie w dole): obłoczek nie może w nią wejść, więc uchodzi bliżej nas i w górę
      if (solid(cow.x - cow.side * (from.back + 0.18), cow.y + from.up, 0)) spawn(PUFF, cow.x - cow.side * (0.2 + rnd() * 0.16), cow.y + from.up + up * 0.1, 0.42 + rnd() * 0.14,
        spread(0.014), 0.02 + push * (0.15 + rnd() * 0.45), 0.006 + rnd() * 0.012 + push * 0.06, big, time, tint, 0.5);
      else spawn(PUFF, cow.x - cow.side * (from.back + rnd() * 0.08), cow.y + from.up + up * 0.07 * wide, spread(0.14) * wide,
        -cow.side * push * (0.7 + rnd() * 0.6), 0.004 + up * 0.016 * wide, 0.003 + spread(0.014) * wide, big, time, tint, 0.5);
    }
    // Okruchy odłupane z klocka. Co trzeci leci z przedniej ściany, żeby było widać, który to klocek; reszta z tej
    // strony, z której kopie krowa. Gdy kopie pod sobą, lecą na obie strony, a w wąskim dole przed nią: inaczej by je zasłoniła.
    function chip(c, r, cell, n) {
      findCow();
      const m = matterAt(c, r, cell && cell.hard), x = c + 0.5, y = env.world.rows - 0.5 - r, below = Math.abs(cow.x - x) < 0.8;
      for (let i = 0; i < n; i++) {
        const out = below ? i % 2 ? 1 : -1 : Math.sign(cow.x - x), fast = 0.02 + rnd() * 0.06, up = 0.06 + rnd() * 0.08, big = 0.06 + rnd() * 0.07, span = 34 + rnd() * 18;
        if (i % 3 === 2) {
          const h = spread(0.35);
          spawn(CRUMB, x + spread(0.4), y + h, FRONT + 0.06, spread(0.05), up, 0.012 + rnd() * 0.03, big, span, any(h > 0.2 ? m.turf : m.bits));
        } else if (!below) {
          const h = spread(0.4);
          spawn(CRUMB, x + out * 0.54, y + h, spread(0.42), out * fast, up, spread(0.02), big, span, any(h > 0.2 ? m.turf : m.bits));
        } else if (solid(cow.x + out * 0.5, y + 0.6, 0)) spawn(CRUMB, cow.x + out * rnd() * 0.25, y + 0.54, 0.36 + rnd() * 0.06, out * fast * 0.3, up, 0.012 + rnd() * 0.02, big, span, any(m.turf));
        else spawn(CRUMB, cow.x + out * (0.25 + rnd() * 0.2), y + 0.54, spread(0.42), out * fast, up, spread(0.02), big, span, any(m.turf));
      }
    }
    // klocek rozpada się na 27 kawałków, a z przodu rozchodzi się krótki pierścień kurzu
    function shatter(c, r, cell) {
      findCow();
      const m = matterAt(c, r, cell && cell.hard), x = c + 0.5, y = env.world.rows - 0.5 - r, away = clamp(x - cow.x, -1, 1) * 0.03;
      for (let i = 0; i < 27; i++) {
        const a = i % 3 - 1, b = Math.floor(i / 3) % 3 - 1, d = Math.floor(i / 9) - 1;
        spawn(PIECE, x + a / 3, y + b / 3, d / 3, a * 0.05 + away + spread(0.025), 0.085 + b * 0.04 + rnd() * 0.05, 0.012 + d * 0.024 + spread(0.014), 0.13 + rnd() * 0.08, 44 + rnd() * 26, any(b > 0 ? m.turf : m.bits));
      }
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU, u = Math.cos(a), v = Math.sin(a);
        spawn(DUST, x + u * 0.42, y + v * 0.42, FRONT + 0.06, u * 0.08, v * 0.08, 0.004, 0.09 + (i % 3) * 0.03, 17 + rnd() * 6, any(m.dust), 0.25);
      }
    }
    // klocek odrasta przez jakieś 15 kroków; kurz pryska spod jego krawędzi, gdy wskakuje na miejsce
    function regrow(c, r, cell) {
      const m = matterAt(c, r, cell && cell.hard), x = c + 0.5, y = env.world.rows - 0.5 - r;
      for (let i = 0; i < 22; i++) {
        const a = rnd() * TAU, u = clamp(Math.cos(a) * 1.4, -1, 1), v = clamp(Math.sin(a) * 1.4, -1, 1), fast = 0.02 + rnd() * 0.035;      // punkt na obwodzie kwadratu
        spawn(DUST, x + u * 0.5, y + v * 0.5, FRONT + 0.05 + rnd() * 0.08, u * fast, v * fast + 0.004, 0.005, 0.05 + rnd() * rnd() * 0.11, 16 + rnd() * 14, any(m.dust), 0.3, 1, 11 + rnd() * 5);
      }
    }
    // kurz spod kopyt na obie strony; force 0..1
    function skid(force) {
      findCow();
      const w = env.world, c = Math.floor(cow.x), r = w.rows - Math.round(cow.y), m = matterAt(c, Math.min(r, w.rows - 1), (w.cell(c, r) || w).hard), n = Math.round(3 + force * 9);
      for (const side of SIDES) for (let i = 0; i < n; i++) {
        const k = (i + rnd()) / n;
        spawn(DUST, cow.x + side * (0.22 + rnd() * 0.14), cow.y + 0.05, spread(0.3), side * (0.014 + k * (0.022 + force * force * 0.1)), 0.004 + rnd() * 0.014 * (0.5 + force), spread(0.02) + 0.006, 0.05 + rnd() * 0.06 + force * 0.04, 18 + rnd() * 12 + force * 10, any(m.dust), 0.3);
      }
      if (force > 0.55) for (let i = 0; i < 7; i++) spawn(CRUMB, cow.x + spread(0.35), cow.y + 0.08, 0.1 + spread(0.3), spread(0.06), 0.05 + rnd() * 0.05, spread(0.02) + 0.01, 0.045 + rnd() * 0.03, 26 + rnd() * 10, any(m.turf));
    }
    const SIDES = [-1, 1];
    function hop() {
      findCow();
      for (let i = 0; i < 9; i++) {
        const a = i / 9 * TAU;
        spawn(DUST, cow.x + Math.cos(a) * 0.2, cow.y + 0.05, Math.sin(a) * 0.2, Math.cos(a) * 0.045, 0.002 + rnd() * 0.006, Math.sin(a) * 0.035, 0.07 + rnd() * 0.05, 18 + rnd() * 6, any(matter.top.dust), 0.3);
      }
    }
    function ouch() {
      findCow();
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * TAU + spread(0.12), u = Math.cos(a), v = Math.sin(a), fast = 0.05 + rnd() * 0.06, white = i % 5 > 1;
        spawn(CRUMB, cow.x + u * 0.3, cow.y + 0.5 + v * 0.3, 0.3 + spread(0.15), u * fast, v * fast + 0.045, 0.01 + spread(0.02), 0.07 + rnd() * 0.07, 36 + rnd() * 16, any(crumbs || (white ? MILK : RED)), 0.35);
      }
      dizzy = DIZZY;
    }
    // miękki obłok, gdy krowa pada na grzbiet: rozchodzi się na boki, a przed nią zostaje niski, żeby było ją widać. Zabita w skoku
    // spada na ziemię tylko w obrazie, więc gra nie wie, gdzie leży; mówi to env.bed
    function poof() {
      findCow();
      const bed = env.bed || cow, y = Math.max(bed.y, level);      // w rzece: na tafli
      for (let i = 0; i < 20; i++) {
        const a = i / 20 * TAU + spread(0.15), u = Math.cos(a), v = Math.sin(a), low = v > 0.3 ? 0.55 : 1;
        spawn(PUFF, bed.x + u * 0.5, y + 0.08 + rnd() * 0.12 * low, v * 0.42, u * (0.045 + rnd() * 0.045), (0.004 + rnd() * 0.014) * low, v * 0.02, (0.15 + rnd() * 0.15) * low, 42 + rnd() * 24, layered(SOFT, rnd() * 1.6 - 0.6), 0.3);
      }
    }
    // Korona z dwóch pierścieni kropel, słup wody pośrodku i piana na tafli; speed = z jaką prędkością wpada.
    // Wszystko dzieje się szybko: po ćwierci sekundy krowa jest już z powrotem na starcie i kamera odjeżdża.
    function splash(x, speed) {
      const y = level, k = clamp(speed / 0.35, 0.6, 1);
      for (let i = 0; i < 36; i++) {
        const a = i / 36 * TAU, high = i % 2, u = Math.cos(a), v = Math.sin(a), out = high ? 0.04 : 0.062;
        spawn(DROP, x + u * 0.36, y + 0.05, v * 0.36, u * out, ((high ? 0.285 : 0.2) + rnd() * 0.03) * k, v * out, high ? 0.075 : 0.11, 60, WATER[high ? i % 4 === 1 ? 0 : 1 : 2 + i % 4 / 2], 0.45, 1.7);
      }
      for (let i = 0; i < 12; i++) spawn(DROP, x + spread(0.1), y + 0.05, spread(0.1), spread(0.01), (0.14 + i * 0.021) * k, spread(0.01), 0.2 - i * 0.01, 70, WATER[i % 3], 0.45, 1.4);
      for (let i = 0; i < 18; i++) {
        const a = i / 18 * TAU + spread(0.1), u = Math.cos(a), v = Math.sin(a);
        spawn(FOAM, x + u * 0.42, y + 0.02, v * 0.42, u * 0.05, 0, v * 0.05, 0.14 + rnd() * 0.08, 34 + rnd() * 16, any(MILK), 0.4, 0.3);
      }
      ripple(x, 0, 1.6);                             // powyżej 1: z białą pianą, a karpie uciekają
    }
    // iskierki w miejscu, gdzie przedmiot dolatuje do krowy: diament sypie błękitne, kilof złote
    function sparkle(x, y, z, gem) {
      const along = env.world.hero.vx / TILE * 1.1;                 // lecą razem z biegnącą krową
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * TAU + spread(0.2), fast = 0.03 + rnd() * 0.05;
        spawn(TWINK, x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, z, Math.cos(a) * fast + along, Math.sin(a) * fast + 0.01, 0.004, 0.035 + rnd() * 0.055, 18 + rnd() * 16, any(gem ? ICE : GOLD), 1);
      }
    }

    // ---------- co rysuje się oprócz cząstek ----------
    let count = 0;
    function drawStars(step) {
      if (dizzy <= 0 || env.world.dead) return;                     // martwej krowie gwiazdki rysuje jej własny moduł
      const t = DIZZY - dizzy + step, pop = Math.min(1, t / 7) * clamp((DIZZY - t) / 9, 0, 1);
      if (pop <= 0) return;
      const side = env.world.hero.facing > 0 ? 1 : -1, crown = head(), px = VX.clamp(pop, 0.01, 1) / VX.TEXELS * 1.15, over = 1 + 0.35 * Math.sin(Math.min(1, t / 12) * Math.PI);
      for (let i = 0; i < STARS; i++) {
        const a = t * 0.115 + i / STARS * TAU, x = env.hero.x + side * crown.ahead + Math.cos(a) * 0.5, y = env.hero.y + crown.up + Math.sin(a * 2) * 0.05, z = Math.sin(a) * 0.42;
        const tilt = Math.sin(t * 0.16 + i * 2) * 0.35, c = Math.cos(tilt), s = Math.sin(tilt), u = px * over;
        for (let k = 0; k < STAR.length; k++) {
          const b = STAR[k], bx = b[0], by = b[1];
          show(count++, x + (bx * c - by * s) * u, y + (bx * s + by * c) * u, z, 0, 0, 1, tilt, b[2] * u, b[3] * u, u * 1.6, GOLD[k < 2 ? 1 : 0], 1, 0.85);
        }
      }
    }
    // ukryty kilof: co 2 s mała iskierka na przedniej ścianie jego klocka, za każdym razem w innym miejscu
    function drawHint() {
      const hid = env.world.hidden, t = VX.clock.t, slot = Math.floor(t / 2), u = (t - slot * 2) / 0.5;
      if (!hid || u >= 1) return;
      const s = Math.sin(u * Math.PI), x = hid.c + 0.5 + (hash(slot, 1) - 0.5) * 0.5, y = env.world.rows - 0.5 - hid.r + (hash(slot, 2) - 0.6) * 0.4, px = 1 / VX.TEXELS, arm = px * (1 + s * 12), mid = px * (1 + s * 4);
      const z = FRONT + px, back = FRONT + px * 0.4, edge = px * 2;
      show(count++, x, y, back, 0, 0, 1, 0, px * 2 + edge, arm + edge, px, RIM, 1, 1);
      show(count++, x, y, back, 0, 0, 1, 0, arm + edge, px * 2 + edge, px, RIM, 1, 1);
      show(count++, x, y, z, 0, 0, 1, 0, px * 2, arm, px, GOLD[1], 1, 1);
      show(count++, x, y, z, 0, 0, 1, 0, arm, px * 2, px, GOLD[1], 1, 1);
      show(count++, x, y, z, 0, 0, 1, 0, mid, mid, px * 1.2, SPARKLE, 1, 1);
    }

    return {
      sparkle, spawn, solid,
      reset() { live = cursor = 0; gas = jet = after = fall = dizzy = strides = plop = 0; wasY = null; },
      on(type, data) {
        if (type === "dig") { jet = 5; chip(data.c, data.r, data.cell, 9); }
        else if (type === "break") shatter(data.c, data.r, data.cell);
        else if (type === "restore") regrow(data.c, data.r, data.cell);
        else if (type === "fart") { gas = 9; after = 30; }
        else if (type === "land") { const f = clamp((data.vy - 3) / 11, 0, 1); if (f > 0.05) skid(f); }
        else if (type === "jump") hop();
        else if (type === "hurt") ouch();
        else if (type === "death") { dizzy = 0; fall = 27; }
      },
      tick() {
        move();
        const w = env.world, h = w.hero;
        if (dizzy > 0) dizzy--;
        if (jet > 0) { jet--; toot(0.2, 0.13, 22, 0.45); toot(0.15, 0.17, 24, 0.6); toot(0.08, 0.12, 20, 0.8); }
        if (gas > 0) { gas--; toot(0.03 + gas * 0.013, 0.27, 62); toot(0.02 + gas * 0.015, 0.2, 58); toot(0.06 + gas * 0.009, 0.13, 48); }
        if (after > 0 && --after < 3 && !w.dead) toot(0.07, 0.13, 34);      // po chwili jeszcze małe "pyk"
        if (fall > 0 && --fall === 0) poof();
        if (h.onGround && Math.abs(h.vx) > 2 && !w.dead) {
          if (++strides >= 9) {
            strides = 0; findCow();
            spawn(DUST, cow.x - cow.side * 0.3, cow.y + 0.05, spread(0.22), -cow.side * (0.004 + rnd() * 0.012), 0.008 + rnd() * 0.008, spread(0.01), 0.06 + rnd() * 0.05, 18 + rnd() * 8, any(matter.top.dust), 0.3);
          }
        } else strides = 6;
        const y = w.y(h.y + h.h);
        if (wasY !== null && wasY > level && y <= level && wasY - y < 1) splash(w.x(h.x + h.w / 2), wasY - y);
        wasY = y;
      },
      update() {
        const step = env.step, back = 1 - step;
        count = 0;
        for (let i = 0; i < live; i++) {
          const k = kinds[i], u = clamp((p.age[i] - back) / p.span[i], 0, 1);
          if (p.age[i] < 0) continue;
          let s = p.size[i];
          if (u < k.grow) { const q = 1 - u / k.grow; s *= 1 + (k.from - 1) * q * q; }
          else if (u > k.fade) { const q = (u - k.fade) / (1 - k.fade); s *= 1 - q * q * (3 - 2 * q) * 0.98; }
          show(count++, p.fromX[i] + (p.x[i] - p.fromX[i]) * step, p.fromY[i] + (p.y[i] - p.fromY[i]) * step, p.fromZ[i] + (p.z[i] - p.fromZ[i]) * step,
            p.ax[i], p.ay[i], p.az[i], p.turn[i] - p.spin[i] * back, s, s * p.flat[i], s, tints[i], p.bright[i], p.glow[i]);
        }
        drawStars(step); drawHint();
        mesh.count = count; mesh.visible = count > 0;
        if (count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = glowing.needsUpdate = true;
      },
    };
  });
})();
