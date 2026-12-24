// ==========================================================================
//  Widok 3D: rysuje menu i krainy z polem blocks: true. Resztę krain rysuje dalej canvas z index.html.
//  VX.view.draw() (raz na klatkę, z draw() w index.html) zwraca true, gdy obraz 3D jest na ekranie.
//  Bez WebGL2 albo po błędzie w 3D gra toczy się dalej na rysowanej krainie; błąd trafia raz do konsoli.
// ==========================================================================
"use strict";
(() => {
  const { clamp, lerp, smoothstep, approach } = VX;

  // ---------- kadr ----------
  const CAMERA = {
    fov: 32,                        // kąt widzenia w pionie (stopnie)
    rows: 14.25, cols: 19,          // tyle rzędów i kolumn widać co najmniej (w poziomie)
    colsUpright: 15,                // ekran trzymany pionowo: mniej kolumn, za to większa krowa
    down: 13,                       // pod takim kątem (stopnie) kamera patrzy z góry na grunt
    floorAt: 0.62,                  // grunt leży na tej części wysokości ekranu, licząc od góry
    ahead: 1.6, swing: 1.4,         // patrzy trochę przed krowę i lekko z ukosa
    margin: 1.5,                    // tyle kolumn poza mapą wolno pokazać
  };
  // kadr menu: krowa z bliska pod kafelkami krain, nad nią gospodarstwo, niebo za tytułem
  const MENU = {
    rows: 4.9, cols: 6.6, colsUpright: 4.4,
    down: 17, floorAt: 0.93,
    ahead: 0.3, swing: 0.4,         // krowa stoi o taką część szerokości ekranu na lewo od środka; kamera lekko się kołysze
    leave: 1.3,                     // po STARCIE kamera odjeżdża od krowy tyle sekund
  };
  // kadr ekranu końcowego: bohater przy domu z bliska, a nad nim miejsce na napis
  const HOME = {
    rows: 7.6, cols: 10.5, colsUpright: 6.8,
    down: 14, floorAt: 0.84,
    come: 1.8,                      // kamera podjeżdża tyle sekund
  };
  // Kadr dla okna w × h: odległość kamery, liczba widocznych rzędów i kolumn w płaszczyźnie gry
  function framing(w, h, shot = CAMERA) {
    const aspect = w / h, need = aspect < 1 ? shot.colsUpright : shot.cols;
    const rowsSeen = Math.max(shot.rows, need / aspect);
    const dist = rowsSeen / 2 / Math.tan(CAMERA.fov * Math.PI / 360);
    return { aspect, rows: rowsSeen, cols: rowsSeen * aspect, dist, height: dist * Math.tan(shot.down * Math.PI / 180) };
  }

  // ---------- światło i powietrze ----------
  // Domyślne; kraina podaje w polu light swojego opisu (VX.theme) tylko to, co u niej inne
  const LIGHT = {
    sun: [-0.52, 0.9, 0.62],        // kierunek do słońca: z lewej, z góry, trochę od widza
    sunColor: "#fff0d0", sunPower: 2.75,
    sky: "#c4ddff", ground: "#a8906c", ambient: 1.75,
    haze: "#d3e9f3",                // kolor mgły w oddali = niebo przy horyzoncie
    hazeFrom: 6, hazeTo: 150,       // odległość za płaszczyzną gry: początek i pełna mgła
  };

  // Kontekst tworzymy sami: three.js zawsze prosi o płótno z przezroczystością, a wtedy na wygładzonych
  // brzegach trawy i liści prześwituje tło strony (jasna obwódka).
  const LOOK = { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: "high-performance" };
  let canvas = null, renderer = null;
  let broken = typeof THREE === "undefined";     // brak pliku biblioteki: od razu rysowane krainy
  let lost = false, waited = 0, drawn = false;   // drawn: jakaś klatka już była
  let stage = null, stageFor = null;             // gotowa scena i jej kraina
  let building = null, builtFor = null;          // trwająca budowa sceny, patrz open(), i kraina, dla której powstaje
  let veil = null;                               // przejście do krainy 3D pod zasłoną: { time, last, gate }, patrz draw()

  // ---------- świat widziany przez moduły: mapa i bohater, tylko do odczytu ----------
  const MENU_LAND = 0, NONE = [];
  function makeWorld(menu) {
    let cells = null, menuHero = null, winner = null;
    if (menu) {                                   // tło menu: mapa krainy 1 i spokojnie stojąca krowa
      cells = LANDS[MENU_LAND].map.map((line) => [...line].map((ch) => ({ type: ch === "#" || ch === "D" || ch === "X" ? "block" : ch === "^" ? "spike" : ch === "P" ? "portal" : "empty", hard: ch === "X", hp: LANDS[MENU_LAND].softHp, item: null })));
    }
    const world = {
      menu,
      land: menu ? LANDS[MENU_LAND] : LANDS[landIndex],
      get cols() { return cells ? cells[0].length : cols; },
      get rows() { return cells ? cells.length : rows; },
      cell(c, r) { return cells ? (cells[r] && cells[r][c]) || null : cellAt(c, r); },
      block(c, r) { const k = world.cell(c, r); return !!k && k.type === "block"; },
      get hero() { return menuHero || (win && winner) || player; },
      get pickaxe() { return !menu && hasPickaxe; },          // krowa ma kilof
      get hidden() { return menu ? null : pickaxeCell; },     // kafelek z ukrytym kilofem albo null
      get dead() { return !menu && isDead(); },
      get pickups() { return menu ? NONE : pickups; },
      get foes() { return menu ? NONE : enemies; },           // żaby, lasery, głośniki, patyczaki, pułapka, dinozaury: { kind, x, y, ... } w pikselach gry
      get cutscene() { return menu ? null : cutscene; },      // koniec Marsa: { phase: "rain" | "boom" | "blackhole", t: kroków } albo null
      get life() { return menu ? 3 : life; },
      get maxLife() { return menu ? 3 : maxLife; },
      get won() { return !menu && win; },                     // ekran końcowy: bohater doszedł do domu
      x: (px) => px / TILE,
      y: (py) => world.rows - py / TILE,
      floor: 0,                                   // wysokość gruntu pod startem (y wierzchu klocka)
      floorRow: 0,
      // Krok gry po wygranej. Gra już stoi, i to w chwili, w której bohater dotknął domu, często w powietrzu;
      // widok pozwala mu jeszcze opaść na ziemię
      settle() {
        if (!winner) winner = { ...player, vx: 0, vy: Math.max(0, player.vy), onGround: false, crouch: false, onBack: false, jetting: false, invuln: 0, knockT: 0 };
        if (winner.onGround) return;
        const under = (px) => { let r = Math.floor((winner.y + winner.h - 1) / TILE) + 1; while (r < world.rows && !world.block(Math.floor(px / TILE), r)) r++; return r * TILE; };
        const ground = Math.min(under(winner.x + 1), under(winner.x + winner.w - 1));
        winner.vy += GRAV; winner.y += winner.vy;
        if (winner.y + winner.h >= ground) { winner.y = ground - winner.h; winner.vy = 0; winner.onGround = true; }
      },
    };
    // grunt pod startem: pierwszy klocek w kolumnie S, licząc od S w dół
    let sc = 1, sr = 1;
    world.land.map.forEach((line, r) => { const c = line.indexOf("S"); if (c >= 0) { sc = c; sr = r; } });
    let fr = sr + 1;
    while (fr < world.rows - 1 && !["#", "X", "D"].includes(world.land.map[fr][sc])) fr++;
    world.floorRow = fr; world.floor = world.rows - fr;
    // w menu krowa stoi tam, gdzie zaczyna się kraina, więc START niczego nie przestawia
    if (menu) menuHero = { x: sc * TILE, y: fr * TILE - 34, w: 30, h: 34, vx: 0, vy: 0, onGround: true, facing: 1, crouch: false, onBack: false, invuln: 0, knockT: 0, digCooldown: 0, jetting: false };
    return world;
  }

  // ---------- scena jednej krainy (albo menu) ----------
  // Powstaje kawałkami: każdy yield to miejsce, w którym można przerwać do następnej klatki (patrz draw()).
  // WAIT: teraz pracuje karta graficzna, więc przerwać trzeba także w krainie
  const WAIT = "wait";
  // Stracony kontekst na każde pytanie odpowiada null, a zdarzenie o stracie przychodzi dopiero po klatce. Zajęty iPad
  // potrafi stracić go już w chwili powstania. To nie błąd: czekamy, aż wróci
  function* cardBack(gl) { while (gl && gl.isContextLost()) yield WAIT; }
  function* openStage() {
    const scene = new THREE.Scene(), modules = [], owned = new Set();     // owned: do sprzątnięcia razem ze sceną
    const dispose = () => {
      for (const m of modules) if (m.dispose) m.dispose();
      for (const x of owned) x.dispose();
      scene.clear();
    };
    let ready = false;
    try {
      const built = yield* buildStage(scene, modules, (x) => { owned.add(x); return x; });
      applySize(built); built.reset(); built.update(0); yield;             // teren układa bloki dopiero w pierwszej klatce
      // shadery kompilują się w tle; przy pierwszym uruchomieniu na danym urządzeniu nawet kilka sekund
      renderer.compile(scene, built.camera);
      while (!(renderer.info.programs || []).every((p) => p.isReady())) yield WAIT;
      yield* firstPicture(scene, built.camera);
      ready = true;
      return Object.assign(built, { dispose });
    } finally { if (!ready) dispose(); }                 // przerwane: gracz wybrał inną krainę albo wyskoczył błąd
    // (gdy shadery jeszcze się kompilują, Chrome wypisuje wtedy niegroźne "glGetProgramiv: Program object expected")
  }
  // Pierwszy rysunek każdej siatki jest najdroższy, bo karta dopiero składa dla niej potok. Rysujemy je po kolei, zanim
  // scena się pokaże: na nowym urządzeniu strona nie staje, a na znanym wystarcza na to parę klatek. Także te, które
  // pokażą się dopiero w grze (kilof, diament, cząstki), bo inaczej gra zacięłaby się właśnie przy nagrodzie
  function* firstPicture(scene, camera) {
    const parts = scene.children.filter((o) => !o.isLight), shown = new Map(), empty = [];
    scene.traverse((o) => {
      if (o.isLight) return;
      shown.set(o, o.visible); o.visible = true;
      if (o.isInstancedMesh && !o.count) { empty.push(o); o.count = 1; }       // jedna sztuka zerowej wielkości
    });
    for (const o of parts) o.visible = false;
    let from = performance.now();
    for (const o of parts) {
      o.visible = true; renderer.render(scene, camera); o.visible = false;
      if (performance.now() - from > 8) { yield WAIT; from = performance.now(); }
    }
    for (const [o, on] of shown) o.visible = on;
    for (const o of empty) o.count = 0;
  }
  // three.js wysyła kości figur na kartę dopiero w połowie rysowania. Przerwany tak obraz kosztuje w Safari do pół
  // milisekundy, więc wysyłamy je sami, zanim zacznie się rysowanie (z układem z tej właśnie klatki)
  function sendBonesFirst(scene) {
    const figures = new Map();                   // szkielet: siatki, które go noszą (figura i jej obrys mają wspólny)
    scene.traverse((o) => { if (o.isSkinnedMesh) figures.set(o.skeleton, [...(figures.get(o.skeleton) || []), o]); });
    const sends = [...figures].map(([bones, meshes]) => {
      const pack = bones.update, seen = (o) => o.visible;
      bones.computeBoneTexture(); bones.update = () => {};               // w połowie obrazu nie ma już nic do wysłania
      return () => { if (meshes.some(seen)) { pack.call(bones); renderer.initTexture(bones.boneTexture); } };
    });
    scene.onBeforeRender = () => { for (const send of sends) send(); };
  }
  function* buildStage(scene, modules, own) {
    const land = target(), spec = VX.themes[land.theme], light = { ...LIGHT, ...spec.light };
    const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 1, 320);
    scene.background = new THREE.Color(light.haze);
    scene.fog = new THREE.Fog(light.haze, 1, 100);

    VX.tex.use(land.theme);
    // każdy obrazek klocka to jedna warstwa tekstury; WebGL2 obiecuje ich tylko 256, a przy braku miejsca świat byłby czarny
    const gl = renderer.getContext(); yield* cardBack(gl);
    const room = gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS), need = VX.tex.names.length;
    if (room < need) throw new Error(`karta graficzna mieści ${room} obrazków klocków, a potrzeba ${need}`);
    for (let i = 0; i < VX.tex.names.length; i += 60) { VX.tex.names.slice(i, i + 60).forEach(VX.tex.pixels); yield; }
    const blocks = own(VX.tex.build());
    VX.tex.uniforms.uBlocks.value = blocks;

    // jedno światło z cieniem: słońce; cień obejmuje tylko pas gry i idzie za kamerą
    const sunDir = new THREE.Vector3(...light.sun).normalize();
    const sun = own(new THREE.DirectionalLight(light.sunColor, light.sunPower));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 1.4;
    scene.add(sun, sun.target, new THREE.HemisphereLight(light.sky, light.ground, light.ambient));
    const axisX = new THREE.Vector3(), axisY = new THREE.Vector3(), spot = new THREE.Vector3();

    const env = {
      scene, camera, own, theme: land.theme, style: spec, sunDir: [sunDir.x, sunDir.y, sunDir.z], light, water: spec.water === undefined ? null : spec.water, world: null, parts: {},
      hero: { x: 0, y: 0 },          // środek stóp bohatera w jednostkach świata, wygładzony między krokami gry
      frame: null,                   // kadr: { rows, cols, dist, height }
      look: { x: 0, y: 0 },          // punkt płaszczyzny gry na środku ekranu
      step: 1,                       // która część ostatniego kroku gry jest na ekranie (1 = cały): do wygładzania ruchu
      shake: 0,                      // o tyle jednostek trzęsie się kamera (wybuch Marsa); ustawia moduł krainy
      bed: null,                     // { x, y }: gdzie po śmierci upada bohater; ustawia go jego Actor (puppet.js), tam opada kurz
    };
    env.world = makeWorld(gameState === "menu");
    for (const { name, make } of VX.makersOf(land.theme)) { yield; const m = make(env) || {}; env.parts[name] = m; modules.push(m); }
    sendBonesFirst(scene);
    yield;

    let prev = null, cur = null, fresh = true, sizeW = 0, sizeH = 0;
    let menuFrame = null, near = 0;      // near: 1 = kadr menu, 0 = kadr gry, pomiędzy = odjazd po STARCIE
    let homeFrame = null, home = 0;      // home: 1 = kadr ekranu końcowego
    const feet = () => { const p = env.world.hero; return { x: env.world.x(p.x + p.w / 2), y: env.world.y(p.y + p.h) }; };

    function reset() {
      const leaving = env.world.menu && !canvas.hidden;  // to menu widać na ekranie: kamera odjeżdża, a nie przeskakuje
      env.world = makeWorld(gameState === "menu");
      near = env.world.menu || leaving ? 1 : 0; home = 0; env.shake = 0;
      prev = cur = feet(); fresh = true;
      env.hero.x = cur.x; env.hero.y = cur.y;            // moduły w swoim reset() widzą już nowe miejsce
      for (const m of modules) if (m.reset) m.reset();
    }
    function tick() {
      if (env.world.won) env.world.settle();
      prev = cur; cur = feet();
      if (Math.hypot(cur.x - prev.x, cur.y - prev.y) > 1.5) {                // powrót na start: krowa nie leci przez mapę,
        if (Math.abs(cur.x - prev.x) > env.frame.cols * 0.9) fresh = true;   // a z daleka kamera też nie, tylko od razu jest przy niej
        prev = cur;
      }
      for (const m of modules) if (m.tick) m.tick();
    }
    function resize(w, h) {
      sizeW = w; sizeH = h; fresh = true;                // obrót ekranu: od razu nowy kadr
      const f = env.frame = framing(w, h);
      menuFrame = framing(w, h, MENU); homeFrame = framing(w, h, HOME);
      camera.aspect = f.aspect; camera.updateProjectionMatrix();
      const s = sun.shadow.camera, reach = f.cols / 2 + 4;
      s.left = -reach; s.right = reach; s.top = 10; s.bottom = -10; s.near = 1; s.far = 60;
      s.updateProjectionMatrix();
    }

    const look = { x: 0, y: 0 };         // środek kadru gry, wygładzony
    let swing = 0;
    const calm = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : {};      // kto prosi system o mniej ruchu, temu kamera się nie trzęsie
    function moveCamera(dt) {
      const f = env.frame, w = env.world, p = w.hero;
      const half = f.cols / 2 - CAMERA.margin;
      let tx = env.hero.x + p.facing * CAMERA.ahead;
      tx = w.cols > half * 2 ? clamp(tx, half, w.cols - half) : w.cols / 2;
      const lift = clamp((env.hero.y - w.floor) * 0.42, -0.8, 6);
      const ty = w.floor + (CAMERA.floorAt - 0.5) * f.rows + lift;
      if (fresh) { look.x = tx; look.y = ty; swing = p.facing * CAMERA.swing; fresh = false; }
      else { look.x = approach(look.x, tx, 4.2, dt); look.y = approach(look.y, ty, 3.2, dt); swing = approach(swing, p.facing * CAMERA.swing, 1.6, dt); }
      let x = look.x, y = look.y, dist = f.dist, side = swing;
      let up = f.height - (CAMERA.floorAt - 0.5) * f.rows;                    // wysokość kamery nad środkiem kadru
      if (near > 0) {
        const m = menuFrame, k = smoothstep(0, 1, near), below = (MENU.floorAt - 0.5) * m.rows;
        x = lerp(x, env.hero.x + MENU.ahead * m.cols, k); y = lerp(y, w.floor + below, k);
        dist = lerp(dist, m.dist, k); up = lerp(up, m.height - below, k);
        side = lerp(side, Math.sin(VX.clock.t * 0.25) * MENU.swing, k);
        if (!w.menu) near = Math.max(0, near - dt / MENU.leave);
      }
      if (w.won) home = Math.min(1, home + dt / HOME.come);
      if (home > 0) {
        const m = homeFrame, k = smoothstep(0, 1, home), below = (HOME.floorAt - 0.5) * m.rows, edge = Math.min(m.cols / 2 - CAMERA.margin, w.cols / 2);
        x = lerp(x, clamp(env.hero.x, edge, w.cols - edge), k); y = lerp(y, env.hero.y + below, k);
        dist = lerp(dist, m.dist, k); up = lerp(up, m.height - below, k); side *= 1 - k;
      }
      env.look.x = x; env.look.y = y;
      if (env.shake > 0 && !calm.matches) { const t = VX.clock.t; x += Math.sin(t * 71) * env.shake; y += Math.sin(t * 83 + 1) * env.shake; }
      camera.position.set(x - side, y + up, Math.sqrt(Math.max(1, dist ** 2 - up ** 2 - side ** 2)));
      camera.lookAt(x, y, 0);
      scene.fog.near = dist + light.hazeFrom; scene.fog.far = dist + light.hazeTo;
    }
    // środek cienia przesuwa się o całe piksele mapy cienia, więc jego brzegi nie drgają
    function moveSun() {
      const s = sun.shadow.camera;
      spot.set(env.look.x, env.world.floor + 2, -1);
      axisX.set(0, 1, 0).cross(sunDir).normalize(); axisY.copy(sunDir).cross(axisX).normalize();
      const px = (s.right - s.left) / sun.shadow.mapSize.x, py = (s.top - s.bottom) / sun.shadow.mapSize.y;
      const a = spot.dot(axisX), b = spot.dot(axisY);
      spot.addScaledVector(axisX, Math.round(a / px) * px - a).addScaledVector(axisY, Math.round(b / py) * py - b);
      sun.target.position.copy(spot);
      sun.position.copy(spot).addScaledVector(sunDir, 30);
    }

    let pace = 1 / 60, fast = false;  // średni odstęp klatek (s) i czy ekran jest szybszy niż 60 Hz
    function update(dt) {
      // 60 Hz: pokazujemy ostatni krok gry; ekran 120 Hz: pozycja pośrednia między dwoma ostatnimi krokami
      pace += (dt - pace) * 0.08;
      if (pace < 0.0115) fast = true; else if (pace > 0.0135) fast = false;
      const a = env.step = fast ? clamp(acc / STEP_MS, 0, 1) : 1;
      env.hero.x = prev.x + (cur.x - prev.x) * a; env.hero.y = prev.y + (cur.y - prev.y) * a;
      moveCamera(dt); moveSun();
      for (const m of modules) if (m.update) m.update(dt);
    }

    return {
      env, scene, camera, blocks, reset, resize, update,
      get menu() { return env.world.menu; },
      tick,
      on(type, data) { for (const m of modules) if (m.on) m.on(type, data); },
      fits: (w, h) => w === sizeW && h === sizeH,
    };
  }

  // ---------- tempo: gdy klatki się spóźniają, spada rozdzielczość obrazu ----------
  // Ekran pokazuje klatki co 1/60 s, więc trochę za wolny obraz daje odstępy po 33 ms, a nie po 20. Dlatego liczymy
  // spóźnione klatki w paczkach. Jedna zła paczka to przypadek; od drugiej schodzimy po stopniu, aż gra ruszy równo.
  // Gdy nawet najniższy stopień jest za wolny, zostaje najostrzejszy z równie szybkich; przy oszczędzaniu baterii (zawsze
  // 30 klatek) to pełna rozdzielczość. Oszczędzanie może się skończyć, więc po przerwie szukamy od nowa (parę sekund mniej
  // ostrego obrazu). Po dłuższym spokoju próbujemy stopień wyżej. Każda następna przerwa i próba przychodzi dwa razy później,
  // próba jednak najrzadziej co 80 s: kraina może się zmienić na lżejszą. Jedna spokojna paczka nie przerywa szukania, bo
  // gdy klatki spóźniają się z innego powodu niż rozmiar obrazu, spokojne i spóźnione paczki się przeplatają.
  const STEPS = [1, 0.8, 0.65, 0.5];             // część pełnej rozdzielczości ekranu
  const PACK = 50, MANY = 5, CALM = 12, RARE = 96;     // klatek w paczce; tyle spóźnionych to jeszcze nic; dobrych paczek przed próbą: na początku 10 s, najwięcej 80 s
  const speed = { level: 0, last: 0, gaps: [], late: 0, bad: 0, good: 0, wait: CALM, trying: false, tried: [], best: 0, rest: 0, pause: CALM };
  function watchSpeed(now) {
    const gap = now - speed.last; speed.last = now;
    if (gap <= 0 || gap > 250) return;            // pierwsza klatka albo powrót z tła
    speed.gaps.push(gap); if (gap > 20) speed.late++;
    const slow = speed.late > MANY;
    if (speed.gaps.length < PACK && !(slow && speed.trying)) return;
    const usual = speed.gaps.sort((a, b) => a - b).slice(0, -MANY);      // bez najdłuższych: pojedyncze zacięcie to nie tempo obrazu
    const mean = usual.reduce((sum, g) => sum + g, 0) / usual.length; speed.gaps = []; speed.late = 0;
    if (!slow) {
      speed.bad = 0; speed.trying = false; speed.best = Math.min(speed.best, mean);      // tak szybko się da
      if (++speed.good >= CALM) { speed.best = 0; speed.tried = []; }
      if (speed.level && speed.good >= speed.wait) { speed.good = 0; speed.trying = true; speed.level--; }
      return;
    }
    speed.good = 0;
    if (speed.trying) { speed.trying = false; speed.wait = Math.min(RARE, speed.wait * 2); speed.level++; return; }
    if (!speed.tried.length) {
      if (mean < speed.best * 1.2 && speed.rest-- > 0) { speed.bad = 0; return; }        // best: szybciej już było niemożliwe
      if (++speed.bad < 2) return;
    }
    speed.tried[speed.level] = mean;              // tempo na kolejnych stopniach w dół
    if (speed.level < STEPS.length - 1) speed.level++;
    else { speed.level = speed.tried.findIndex((m) => m < mean * 1.1); speed.tried = []; speed.best = mean; speed.rest = speed.pause *= 2; }
  }
  // Zmiana rozmiaru czyści płótno, dlatego dzieje się tylko tuż przed narysowaniem klatki
  let ratio = 0, wide = 0, high = 0;             // co ma teraz płótno
  function setCanvas(w, h, r) {
    if (r !== ratio) renderer.setPixelRatio(ratio = r);
    if (w !== wide || h !== high) renderer.setSize(wide = w, high = h, false);
  }
  function applySize(s = stage) {
    const w = Math.max(1, window.innerWidth || 1), h = Math.max(1, window.innerHeight || 1);
    setCanvas(w, h, Math.min(2, window.devicePixelRatio || 1) * STEPS[speed.level]);
    if (!s.fits(w, h)) s.resize(w, h);
  }

  // ---------- włączanie i wyłączanie ----------
  function show(on) {
    if (canvas) canvas.hidden = !on;
    document.body.classList.toggle("solid", on);  // styl: obraz 3D na całym ekranie, przezroczyste menu
  }
  function stopBuilding() {
    if (!building) return;
    const b = building; building = null; builtFor = null; b.return();
    if (stage) VX.tex.use(stageFor.theme);        // zostaje poprzednia scena, a z nią jej obrazki
  }
  function dropStage() { if (stage) { const s = stage; stage = stageFor = null; s.dispose(); } }
  function close() {
    stopBuilding(); dropStage(); veil = null;
    VX.tex.uniforms.uBlocks.value = null;
    if (renderer) setCanvas(1, 1, ratio);         // duży obraz 3D to setki MB pamięci karty, a rysowana kraina go nie potrzebuje
    show(false);
  }
  function fail(error) {
    broken = true;
    console.error("Widok 3D wyłączony, gra używa rysowanej krainy:", error);
    try { close(); } catch { show(false); }
  }
  function* open() {
    if (!canvas) {
      canvas = document.getElementById("view3d");
      canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; });      // bez preventDefault() karta nie wraca
      canvas.addEventListener("webglcontextrestored", () => { lost = false; });
    }
    if (!renderer) {
      yield* cardBack(canvas.getContext("webgl2", LOOK));
      renderer = VX.view.makeRenderer(canvas);
      yield;
    }
    return yield* openStage();
  }
  const target = () => LANDS[gameState === "menu" ? MENU_LAND : landIndex];
  const wanted = () => gameState === "menu" || !!target().blocks;

  // Między krainami obraz zakrywa wir z następnym bohaterem (#warp, pokazuje go game/ui.js). Pod zasłoną powstaje nowa scena,
  // po kawałku na klatkę, a gra czeka (VX.view.changing). Najdłużej LOADING_LIMIT kroków; potem kraina zaczyna się rysowana,
  // a 3D dołączy, gdy będzie gotowe. Stara scena znika dopiero po skompilowaniu nowej: wspólne shadery zostają w karcie.
  const VEIL = 220, SHOWN = 700, SLICE = 11;     // ms: zasłona się zamyka; tyle widać ją co najmniej; tyle budowy na klatkę
  // Woła ją początek krainy. Po adresie ?land=N nie ma czego zasłaniać, a gdy scena tej krainy już powstaje, wolno grać bez niej
  function startVeil(gate) { if (drawn && !veil && builtFor !== target()) veil = { time: 0, last: performance.now(), gate }; }
  // zwraca scenę, którą można pokazać, albo null, gdy jeszcze nie ma
  function prepare() {
    const land = target(), now = performance.now();
    if (gameState === "menu") veil = null;
    if (building && builtFor !== land) stopBuilding();      // gracz wybrał co innego
    if (veil) {
      veil.time += clamp(now - veil.last, 0, 100); veil.last = now;                    // bez przerw, gdy strona była w tle
      if (veil.time > LOADING_LIMIT * STEP_MS) veil = null;
      else if (veil.time < VEIL) return null;
    }
    if (stageFor !== land) {
      if (!veil) { dropStage(); show(false); }
      // Menu pokazuje się od razu, a 3D powstaje za nim po kawałku na klatkę, żeby przyciski reagowały bez zacięć.
      // Po adresie ?land=N reszta powstaje naraz; tylko gdy trzeba poczekać na kartę graficzną, widać krainę rysowaną.
      if (gameState === "menu" && waited++ < 2) return null;
      if (!building) { building = open(); builtFor = land; }
      let step;
      while (!(step = building.next()).done) if (gameState === "menu" || step.value === WAIT || (veil && performance.now() - now > SLICE)) return null;
      building = null; dropStage();
      stage = step.value; stageFor = land; builtFor = null; VX.clock.at = 0;
      stage.reset();
    }
    if (veil && veil.time < SHOWN) return null;
    veil = null;
    return stage;
  }

  function draw() {
    if (broken) return false;
    try {
      if (!wanted()) { if (stage || building) close(); return false; }
      if (lost) { veil = null; show(false); return false; }
      if (!prepare()) return !!veil;                        // pod zasłoną zostaje ostatni obraz
      // także gdy obrazu 3D nie było na ekranie: gra szła wtedy dalej na rysowanej krainie
      if (canvas.hidden || stage.menu !== (gameState === "menu")) stage.reset();
      const now = performance.now(), dt = clamp((now - (VX.clock.at || now)) / 1000, 0, 0.1);
      VX.clock.at = now; VX.clock.dt = dt; VX.clock.t += dt;
      VX.tex.uniforms.uTime.value = VX.clock.t; VX.tex.uniforms.uBlocks.value = stage.blocks;
      applySize();
      stage.update(dt);
      renderer.render(stage.scene, stage.camera);
      show(true);
      watchSpeed(now);
      return true;
    } catch (error) { fail(error); return false; }
    finally { drawn = true; }
  }

  // zdarzenia i kroki gry idą do modułów tylko, gdy ich scena pokazuje grę
  const live = () => stage && !broken && !veil && stageFor === target();
  // miejsce punktu świata na ekranie, w częściach szerokości i wysokości (0..1 od lewej i od góry)
  function onScreen({ x, y, z = 0 }) { const p = new THREE.Vector3(x, y, z).project(stage.camera); return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 }; }
  let gate = null;                               // gdzie na ekranie był portal, w który weszła krowa: stamtąd rozchodzi się wir
  onFx((type, data) => {
    if (broken) return;
    try {
      if (type === "landStart") {
        if (live()) stage.reset(); else if (wanted()) startVeil(gate);
        gate = null; return;
      }
      if (!live() || gameState === "menu") return;
      stage.on(type, data);
      if (type === "portal") { const { props } = stage.env.parts; gate = props && props.gate ? onScreen(props.gate) : null; }
    } catch (error) { fail(error); }
  });
  onTick(() => { if (live()) try { stage.tick(); } catch (error) { fail(error); } });

  VX.view = {
    CAMERA, MENU, LIGHT, framing, draw, fail,
    // osobno, żeby testy bez karty graficznej mogły podstawić własny
    makeRenderer(target) {
      const r = new THREE.WebGLRenderer({ canvas: target, context: target.getContext("webgl2", LOOK), ...LOOK });
      r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
      r.toneMapping = THREE.NoToneMapping;
      // Shader, którego karta nie przyjęła, three.js tylko wypisuje w konsoli i np. nie ma gruntu: wtedy lepsza jest kraina rysowana
      r.debug.onShaderError = (gl, program, vertex, fragment) => {
        if (!gl.isContextLost()) throw new Error("karta graficzna nie przyjęła shadera: " + (gl.getShaderInfoLog(vertex) || gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program)));
      };
      return r;
    },
    get active() { return !!live() && !lost; },               // gotowa scena pokazuje menu albo krainę, w której jest gra
    get loading() { return stageFor !== target() && !broken && !lost; },      // scena dopiero powstaje (pyta menu)
    get changing() { return !!veil && !broken && !lost; },     // zasłona między krainami; gra wtedy czeka
    get gate() { return veil && veil.gate; },
    get stage() { return stage; },
    get renderer() { return renderer; },
    info() {
      const i = renderer && renderer.info;
      return { active: VX.view.active, broken, level: speed.level, picture: [Math.floor(wide * ratio), Math.floor(high * ratio)], calls: stage ? i.render.calls : 0, triangles: stage ? i.render.triangles : 0, textures: i ? i.memory.textures : 0, geometries: i ? i.memory.geometries : 0 };
    },
  };
})();
