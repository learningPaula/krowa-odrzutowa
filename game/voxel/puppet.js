// ==========================================================================
//  Kukiełki: postacie z pudełek o malowanej skórze (krowa i inni bohaterowie, wrogowie, goście).
//
//  const P = VX.puppet("space", ["space"]);             skóry trafią do obrazków space0, space1... tej krainy
//  const HEN = { body: { at: [0, 9, 0], skins: [P.skin(pudełka, umaszczenie)] }, head: { at, parent: "body", skins: [...] }, ... };
//  P.pack();                                            raz, po opisaniu wszystkich skór, jeszcze przy wczytywaniu pliku
//  const { mesh, dolls: [hen] } = P.troupe(env, [HEN]); w twórcy modułu; hen.root, hen.body, hen.head obraca się jak
//                                                       zwykłe obiekty three.js, a cała siatka to jedno rysowanie
//
//  Miary są w pikselach tekstury (32 na klocek): x do przodu postaci, y w górę, z na jej prawą stronę; y = 0 to ziemia.
//  Pudełko = [x0, y0, z0, x1, y1, z1]. Dodatni obrót wokół z unosi przód, wokół x przechyla na prawy bok, ujemny wokół y
//  skręca w prawo. Ściany pudełka nazywają się jak w VX.FACES, więc przód postaci to "right", a jej prawy bok "front".
//
//  VX.rig: bryły z pudełek (soft, heap), sito na niewidoczne ściany (sieve), sprężyny, miejsce nad głową (room), stan bohatera policzony
//  z gry (Actor), materiał postaci i jej obrys (outline).
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, MAX = N - 2;               // MAX = największy obrazek mieszczący się w arkuszu
  const { clamp, smoothstep, approach, hash } = VX;
  const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const axis = (v) => v[0] ? 0 : v[1] ? 1 : 2;

  // ---------- skóra i części ----------
  function puppet(prefix, lands) {
    const sheets = VX.tex.sheets(prefix, lands), { picture, pack } = sheets;
    // Pudełka jednej skóry dzielą sześć obrazków (po jednym z każdej strony). coat(x, y, z, ściana) => [rampa, jasność 0..1]
    // to barwa punktu w przestrzeni, więc łata przechodzi przez krawędź z boku na grzbiet. glow: 0..1 świeci sam, a gdy świecić
    // ma tylko część skóry (oko, lampka), coat zwraca trzecią liczbę: [rampa, jasność, 0..1].
    function skin(boxes, coat, { glow = 0 } = {}) {
      const lo = [0, 1, 2].map((a) => Math.min(...boxes.map((b) => b[a]))), hi = [3, 4, 5].map((a) => Math.max(...boxes.map((b) => b[a])));
      const faces = VX.FACES.map(({ id, n, u, v }) => {
        const ua = axis(u), va = axis(v), na = axis(n), p = [0, 0, 0], W = Math.ceil(hi[ua] - lo[ua] - 1e-6), H = Math.ceil(hi[va] - lo[va] - 1e-6);
        // większa niż arkusz: kilka obrazków obok siebie
        return Array.from({ length: Math.ceil(H / MAX) }, (_, j) => Array.from({ length: Math.ceil(W / MAX) }, (_, i) => picture(Math.min(MAX, W - i * MAX), Math.min(MAX, H - j * MAX), (x, y) => {
          const a = i * MAX + x + 0.5, b = j * MAX + y + 0.5;
          p[ua] = u[ua] > 0 ? lo[ua] + a : hi[ua] - a;
          p[va] = v[va] > 0 ? hi[va] - b : lo[va] + b;
          p[na] = n[na] > 0 ? hi[na] - 0.5 : lo[na] + 0.5;
          return coat(p[0], p[1], p[2], id);
        })));
      });
      return { boxes, lo, hi, faces, glow };
    }
    // Pudełka jednej skóry trafiają do budowniczego względem osi obrotu części `at`; ao(x, y, z) = jasność rogu 0..1
    function build(b, { boxes, lo, hi, faces, glow }, at, ao) {
      const sun = glow ? [1 + glow, 1 + glow, 1 + glow, 1 + glow] : undefined;
      for (const box of boxes) VX.FACES.forEach(({ n, u, v }, f) => {
        const ua = axis(u), va = axis(v), na = axis(n), deep = box[n[na] > 0 ? na + 3 : na];
        // końce ściany w przestrzeni i na obrazku (od lewego górnego rogu): [przy u lub v = 0, przy 1]
        const U = [0, 1].map((c) => box[u[ua] > 0 === c > 0 ? ua + 3 : ua]), V = [0, 1].map((c) => box[v[va] > 0 === c > 0 ? va + 3 : va]);
        const I = U.map((q) => u[ua] > 0 ? q - lo[ua] : hi[ua] - q), J = V.map((q) => v[va] > 0 ? hi[va] - q : q - lo[va]);
        for (let j = Math.floor(J[1] / MAX); j * MAX < J[0] - 1e-6; j++) for (let i = Math.floor(I[0] / MAX); i * MAX < I[1] - 1e-6; i++) {
          const r = faces[f][j][i], p = [], t = [], shade = [];
          for (const [cu, cv] of CORNERS) {
            const x = clamp(I[cu], i * MAX, (i + 1) * MAX), y = clamp(J[cv], j * MAX, (j + 1) * MAX), q = [0, 0, 0];
            q[ua] = x === I[cu] ? U[cu] : u[ua] > 0 ? lo[ua] + x : hi[ua] - x;
            q[va] = y === J[cv] ? V[cv] : v[va] > 0 ? hi[va] - y : lo[va] + y;
            q[na] = deep;
            t.push([(r.x + x - i * MAX) / N, 1 - (r.y + y - j * MAX) / N]);
            shade.push(ao ? ao(q[0], q[1], q[2]) : 1);
            p.push([q[0] - at[0], q[1] - at[1], q[2] - at[2]]);
          }
          b.quad(p, n, t, VX.tex.layer(r.tile), { ao: shade, sun });
        }
      });
      return b;
    }
    // Obrazek pic (z picture()) na ścianie zwróconej w stronę face ("right" = przód postaci); (x, y, z) to jego środek.
    // Jego lewa strona jest po lewej, gdy się na tę ścianę patrzy.
    function decal(b, pic, [x, y, z], face = "right", { glow = 0, w = pic.w, h = pic.h } = {}) {
      const { n, u, v } = VX.FACES.find((f) => f.id === face), sun = glow ? [1 + glow, 1 + glow, 1 + glow, 1 + glow] : undefined;
      return b.quad(CORNERS.map(([i, j]) => { const a = (i - 0.5) * w, c = (j - 0.5) * h; return [x + u[0] * a + v[0] * c, y + u[1] * a + v[1] * c, z + u[2] * a + v[2] * c]; }), n,
        CORNERS.map(([i, j]) => [(pic.x + i * pic.w) / N, 1 - (pic.y + (1 - j) * pic.h) / N]), VX.tex.layer(pic.tile), { sun });
    }

    // Kukiełki według list części, wszystkie w jednej siatce. Część: { at: oś obrotu, parent: nazwa części, z którą się rusza
    // (rodzica opisz wcześniej; bez niego: root), skins, ao, draw(b): coś narysowanego wprost, looks: { nazwa: (b) => ... } }.
    // Kukiełka: root (w jednostkach świata, w środku stóp) i każda część pod swoją nazwą, plus:
    //   look(część, nazwa)   z obrazków looks tej części (oczy, miny) widać tylko ten
    //   show(część, czy)     chowa część razem z tym, co na niej
    function troupe(env, casts, { name = prefix, mat = VX.rig.material(env), shadow = true } = {}) {
      const b = new VX.Builder(), bones = [], owner = [], home = new THREE.Matrix4();
      const claim = (bone) => { bones.push(bone); while (owner.length < b.n) owner.push(bones.length - 1); };      // ściany dodane od poprzedniego razu należą do tej kości
      const joint = (id, parent, at, from) => { const o = new THREE.Bone(); o.name = id; parent.add(o); o.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]); return o; };
      const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), mat);
      const dolls = casts.map((parts) => {
        const root = new THREE.Bone(), doll = { root }, faces = {};
        root.name = "root"; root.scale.setScalar(PX); mesh.add(root); claim(root);
        for (const [id, { at, parent, skins = [], ao, draw, looks }] of Object.entries(parts)) {
          if (parent && !doll[parent]) throw new Error(`VX: część ${id} jest opisana przed swoim rodzicem ${parent}`);
          const bone = doll[id] = joint(id, parent ? doll[parent] : root, at, parent ? parts[parent].at : [0, 0, 0]);
          for (const s of skins) build(b, s, at, ao);
          b.transform(home.makeTranslation(-at[0], -at[1], -at[2]));
          if (draw) draw(b);
          claim(bone);
          if (looks) { faces[id] = {}; for (const [look, paint] of Object.entries(looks)) { paint(b); claim(faces[id][look] = joint(id + ":" + look, bone, at, at)); } }
          b.transform(null);
        }
        doll.look = (id, look) => { for (const k in faces[id]) faces[id][k].scale.setScalar(k === look ? 1 : 0); };
        doll.show = (id, on) => { doll[id].scale.setScalar(on ? 1 : 0); };
        for (const id in faces) doll.look(id, Object.keys(faces[id])[0]);
        return doll;
      });
      const g = env.own(b.geometry()), index = new Uint16Array(b.n * 4), weight = new Float32Array(b.n * 4);
      for (let i = 0; i < b.n; i++) { index[i * 4] = owner[i]; weight[i * 4] = 1; }
      g.setAttribute("skinIndex", new THREE.BufferAttribute(index, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(weight, 4));
      mesh.geometry = g; mesh.name = name; mesh.castShadow = mesh.receiveShadow = shadow;
      mesh.frustumCulled = false; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);      // inaczej three.js liczyłby ją z każdego wierzchołka
      mesh.bind(env.own(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()))), new THREE.Matrix4());      // wierzchołki są już względem osi swoich części
      env.scene.add(mesh);
      return { mesh, dolls, mat };
    }
    return { picture, pack, skin, build, decal, troupe };
  }

  // pudełko ze ściętymi krawędziami = trzy pudełka, każde cofnięte o k w innych kierunkach (cienkie dostaje mniejsze ścięcie)
  const soft = (x0, y0, z0, x1, y1, z1, k = 1) => {
    const thin = Math.min(x1 - x0, y1 - y0, z1 - z0); if (k * 2 >= thin) k = thin / 4;
    return [[x0 + k, y0, z0 + k, x1 - k, y1, z1 - k], [x0, y0 + k, z0 + k, x1, y1 - k, z1 - k], [x0 + k, y0 + k, z0, x1 - k, y1 - k, z1]];
  };
  const mirror = (boxes) => boxes.map(([a, b, c, d, e, f]) => [a, b, -f, d, e, -c]);      // na lewym boku
  const both = (boxes) => [...boxes, ...mirror(boxes)];
  // bryła z warstw [od, do wysokości, tył, przód, pół szerokości, ścięcie naroży]: z góry ośmiokąt ze schodków, z boku obrys schodzi warstwami
  const heap = (layers) => layers.flatMap(([y0, y1, x0, x1, z, k]) => {
    const h = k * 0.4;
    return [[x0 + k, y0, -z, x1 - k, y1, z], [x0 + h, y0, h - z, x0 + k, y1, z - h], [x1 - k, y0, h - z, x1 - h, y1, z - h], [x0, y0, k - z, x0 + h, y1, z - k], [x1 - h, y0, k - z, x1, y1, z - k]];
  });
  // Sito na ściany, które całe chowają się w pudełkach tej samej części: nikt ich nie zobaczy, a kosztowałyby dwa razy, bo także w cieniu.
  // skip(normalna) = ściany, których nie widać nigdy. Raz policzone zapamiętuje, więc część trzeba rysować zawsze w tej samej kolejności:
  //   const sift = VX.rig.sieve(pudełka);   draw: (b) => { const seen = sift(); for (const s of skóry) P.build(seen(b), s, [0, 0, 0]); }
  function sieve(boxes, skip = () => false) {
    const shown = [], at = [0, 0, 0], inside = () => boxes.some((k) => at.every((v, a) => k[a] <= v && v <= k[a + 3]));
    // krawędzie pudełek dzielą ścianę wzdłuż osi a na pola
    const cuts = (corners, a) => {
      const l = corners.map((q) => q[a]), lo = Math.min(...l), hi = Math.max(...l);
      return [lo, ...boxes.flatMap((k) => [k[a], k[a + 3]]).filter((x) => x > lo && x < hi).sort((x, y) => x - y), hi];
    };
    // ściana jest schowana, gdy przed każdym jej polem coś jest
    const hidden = (p, n) => {
      const na = axis(n), [u, v] = [0, 1, 2].filter((a) => a !== na), U = cuts(p, u), V = cuts(p, v);
      at[na] = p[0][na] + n[na] * 0.01;
      for (let i = 1; i < U.length; i++) for (let j = 1; j < V.length; j++) {
        if (U[i] - U[i - 1] < 1e-6 || V[j] - V[j - 1] < 1e-6) continue;
        at[u] = (U[i] + U[i - 1]) / 2; at[v] = (V[j] + V[j - 1]) / 2;
        if (!inside()) return false;
      }
      return true;
    };
    return () => {
      let i = 0;
      return (b) => ({ quad(p, n, ...rest) { if (shown[i] === undefined) shown[i] = !skip(n) && !hidden(p, n); if (shown[i++]) b.quad(p, n, ...rest); } });
    };
  }

  // ---------- ruch ----------
  // sprężyna: goni wartość z rozkołysaniem; lag = o ile jeszcze nie nadążyła
  class Spring {
    constructor(hz, damp) { this.w = hz * TAU; this.d = damp; this.x = 0; this.v = 0; this.lag = 0; }
    to(target, dt) {
      const n = Math.ceil(dt * 120), h = n ? dt / n : 0;
      for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.w * this.w - this.v * 2 * this.d * this.w) * h; this.x += this.v * h; }
      this.lag = target - this.x;
      return this.x;
    }
    set(x) { this.x = x; this.v = this.lag = 0; return this; }
  }
  const curb = (v, max) => max * Math.tanh(v / max);                             // nie więcej niż max w żadną stronę, bez nagłego progu
  const pulse = (t, a, b) => t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a));      // krótki impuls 0..1..0 między a i b

  // ---------- materiał postaci ----------
  // fill = światło odbite od strony widza: w biegu w prawo twarz jest pod słońce, a ma być jasna.
  // mat.userData.flash.value rozjaśnia całą postać (patrz VX.tex.material).
  const FILL = [0.42, 0.38, 0.34], FLASH = "outgoingLight = mix( outgoingLight, uFlash.rgb";
  function material(env, { fill = FILL, key = fill === FILL ? "hero" : "hero" + fill, extra = null } = {}) {
    const line = "float vxSun = dot( reflectedLight.directDiffuse, vec3( 1.0 ) ) / max( dot( diffuseColor.rgb, vec3( 1.0 ) ), 0.01 );\n" +
      `outgoingLight += diffuseColor.rgb * vec3( ${fill.join(", ")} ) * max( normal.z, 0.0 ) * ( 1.0 - smoothstep( 0.0, 0.45, vxSun ) );\n`;
    return env.own(VX.tex.material({ key, extra: (s) => { s.fragmentShader = VX.swap(s.fragmentShader, FLASH, line + FLASH); if (extra) extra(s); } }));
  }

  // Obrys: ta sama siatka rozdęta o thick pikseli i wywrócona na lewą stronę, więc widać tylko to, co wystaje zza postaci. Leży deep klocków
  // głębiej niż skóra i nie przebija przez nią na zgięciach. extra(shader) = dopiski; różne dopiski muszą mieć różne key.
  const PUSHED = "gl_Position = projectionMatrix * mvPosition;";
  function outline(env, mesh, { thick, color, deep = 0.07, key = "", extra = null }) {
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes, at = new Float32Array(position.count * 3), index = [], g = new THREE.BufferGeometry();
    const p = [0, 1, 2, 3].map(() => new THREE.Vector3()), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 4) {
      p.forEach((q, k) => q.fromBufferAttribute(position, i + k)); u.copy(p[1]).sub(p[0]).normalize(); v.copy(p[3]).sub(p[0]).normalize(); n.crossVectors(u, v);
      p.forEach((q, k) => q.addScaledVector(n, thick).addScaledVector(u, k === 1 || k === 2 ? thick : -thick).addScaledVector(v, k > 1 ? thick : -thick).toArray(at, (i + k) * 3));
      index.push(i, i + 2, i + 1, i, i + 3, i + 2);
    }
    g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setAttribute("skinIndex", skinIndex); g.setAttribute("skinWeight", skinWeight); g.setIndex(index);
    const ink = env.own(new THREE.MeshBasicMaterial({ color })); ink.customProgramCacheKey = () => `outline ${deep} ${key}`;
    ink.onBeforeCompile = (s) => {
      s.vertexShader = VX.swap(s.vertexShader, "#include <project_vertex>", `#include <project_vertex>\n\tmvPosition.xyz *= 1.0 + ${deep} / length( mvPosition.xyz );\n\t${PUSHED}`);
      if (extra) extra(s);
    };
    const o = new THREE.SkinnedMesh(env.own(g), ink); o.name = mesh.name + " outline"; o.frustumCulled = false; o.boundingSphere = mesh.boundingSphere;
    o.bind(mesh.skeleton, mesh.bindMatrix); env.scene.add(o);
    return o;
  }

  // ---------- miejsce nad głową ----------
  // Ile klocków jest wolnych nad stopami na wysokości y, do sufitu nad postacią, która zajmuje miejsce od x0 do x1. Bez sufitu, także pod
  // samą górą mapy, gdzie widać tylko niebo: 9. aside > 0: liczy się też niskie przejście tyle klocków obok, tym mniej, im jest dalej,
  // więc postać schyla się, zanim w nie wejdzie.
  function room(world, y, x0, x1, aside = 0) {
    const mid = world.rows - 1 - Math.floor(y + 0.5); let free = 9;
    for (let c = Math.floor(x0 - aside); c <= Math.floor(x1 + aside); c++) {
      if (world.block(c, mid)) continue;                                         // ściana obok to nie sufit
      for (let r = mid - 1; r >= 0 && r >= mid - 3; r--) if (world.block(c, r)) { free = Math.min(free, world.rows - 1 - r - y + Math.max(0, c - x1, x0 - c - 1) * 0.45); break; }
    }
    return free;
  }

  // ---------- bohater: co właśnie robi ----------
  // Liczy to samo dla każdego bohatera: czyta grę i klawisze, a wynik wygładza w czasie. W module:
  //   const me = new VX.rig.Actor(env, { acts: [["look", 2.6], ["peck", 3]], moved(x, y) { sprężyny na miejsce } });
  //   reset() { if (me.reset()) ... }   on(type, data) { me.on(type, data); }   update(dt) { me.step(dt); ...; me.place(root); me.light(mat); }
  // Po step(): near = dokąd patrzy (1 / -1), side = obrót przez stronę widza (-1..1), s i spin (1 w połowie obrotu), turned = właśnie go
  // skończył, angle = obrót postaci wokół y; ground, crouch, moving, pushing, dead, fall (-1 w górę .. 1.2 w dół), water (o ile unosi
  // go woda); walk, air, duck, push, act = udział ruchu w pozie 0..1; czasy w sekundach od zdarzenia: hurtT, kickT (kopnięcie albo
  // pierdnięcie), joyT, wetT (wyszedł z wody), deadT, runT, idleT; flip = 0..1 upadek po śmierci; doing i actT = gest, gdy stoi; blink.
  const FLIP = 0.46;                                                             // po tylu sekundach od śmierci leży
  class Actor {
    constructor(env, { yaw = 0.45, turn = 0.15, acts = [["look", 2.6]], moved = null } = {}) {
      Object.assign(this, { env, yaw, turn, acts, moved, FLIP, sink: env.water === null ? -Infinity : env.water - 0.42 });      // sink: na tej wysokości są stopy, gdy unosi się na wodzie
      Object.assign(this, { side: 1, near: 1, s: 1, spin: 0, turned: false, angle: 0, lastX: 0, lastY: 0, drawn: false, lieX: 0, lieY: 0, tight: false, no: acts.length - 1 });
      this.calm();
    }
    calm() {
      this.env.bed = null;
      this.walk = this.air = this.duck = this.push = this.act = 0;
      this.hurtT = this.kickT = this.joyT = this.wetT = this.actT = 9;
      this.runT = this.idleT = this.stillT = this.stuckT = this.deadT = this.flip = 0; this.actAt = 1.2;
      this.soaked = this.acting = this.moving = this.started = this.pushing = this.dead = this.blink = false;
    }
    settle(x, y) { this.lastX = x; this.lastY = y; if (this.moved) this.moved(x, y); }      // po przeniesieniu nic nie ciągnie się przez pół mapy
    // nowa kraina albo restart; false = po STARCIE z menu stoi, gdzie stał: niech nie drgnie
    reset() {
      const h = this.env.world.hero, { x, y } = this.env.hero;
      if (!this.deadT && this.drawn && Math.abs(x - this.lastX) + Math.abs(y - this.lastY) < 0.2 && h.facing > 0 === this.side > 0) return false;
      this.side = this.near = h.facing > 0 ? 1 : -1;
      this.calm(); this.settle(x, y);
      return true;
    }
    on(type) {
      if (type === "dig" || type === "fart") this.kickT = 0;
      if (type === "hurt") { this.hurtT = 0; if (this.soaked) { this.wetT = 0; this.soaked = false; } }
      if (type === "pickup" || type === "portal") this.joyT = 0;
    }
    step(dt) {
      const { env, acts } = this, { world } = env, h = world.hero, near = this.near = h.facing > 0 ? 1 : -1, dead = this.dead = world.dead, t = VX.clock.t;
      const ground = this.ground = h.onGround && !dead, crouch = this.crouch = h.crouch && ground;
      this.drawn = true; this.fall = clamp(h.vy / 12, -1, 1.2);
      let dx = env.hero.x - this.lastX;
      if (Math.abs(dx) > 1.2) { this.settle(env.hero.x, env.hero.y); dx = 0; }
      this.lastX = env.hero.x; this.lastY = env.hero.y; this.dx = dx;
      const water = this.water = Math.max(0, this.sink - env.hero.y);
      if (water > 0.1) this.soaked = true;
      if (world.won && ground && this.joyT > 0.75) this.joyT = 0;                // w domu cieszy się bez końca
      const want = world.menu || world.won ? 0 : keys.ArrowLeft ? -1 : keys.ArrowRight ? 1 : 0;
      this.stillT = Math.abs(dx) < 1e-4 ? this.stillT + dt : 0;
      this.stuckT = want && this.stillT ? this.stuckT + dt : 0;                  // idzie, ale coś go trzyma
      const moving = this.moving = ground && Math.abs(h.vx) > 0.5 && this.stillT < 0.05;      // gra bywa zatrzymana z niezerową prędkością
      const pushing = this.pushing = ground && !crouch && this.stuckT >= 0.05 && want === near && h.knockT <= 0;
      this.hurtT += dt; this.kickT += dt; this.joyT += dt; this.wetT += dt;
      this.runT = moving ? this.runT + dt : 0;
      this.idleT = moving || pushing || crouch || !ground || this.hurtT < 1 || this.wetT < 1.2 ? 0 : this.idleT + dt;
      if (dead && !this.deadT) { this.findBed(); env.bed = { x: env.hero.x + this.lieX, y: env.hero.y + water + this.lieY }; }
      this.deadT = dead ? this.deadT + dt : 0; this.flip = smoothstep(0.06, FLIP, this.deadT);
      this.started = moving && this.walk < 0.05;
      this.walk = approach(this.walk, moving ? 1 : 0, moving ? 26 : 14, dt);
      this.air = approach(this.air, ground || dead ? 0 : 1, ground ? 34 : 18, dt);
      this.duck = approach(this.duck, crouch ? 1 : 0, crouch ? 26 : 9, dt);
      this.push = approach(this.push, pushing ? 1 : 0, 10, dt);
      // gesty: co kilka sekund, zawsze w tej samej kolejności; przerwany wygasa, nie znika w jednej klatce
      if (!this.idleT) { this.acting = false; this.actAt = 1.6 + hash(this.no, 3) * 1.5; }
      else if (this.idleT > this.actAt) { this.no++; this.actT = 0; this.acting = true; this.actAt = this.idleT + acts[this.no % acts.length][1] + 1.2 + hash(this.no, 4) * 2.2; }
      this.actT += dt; this.doing = acts[this.no % acts.length][0];
      this.act = approach(this.act, this.acting && this.actT < acts[this.no % acts.length][1] ? 1 : 0, 9, dt);
      this.turned = false;
      if (this.side !== near) {
        this.side = clamp(this.side + (near - this.side > 0 ? 1 : -1) * dt * 2 / this.turn, -1, 1);
        if (Math.abs(near - this.side) < 1e-3) { this.side = near; this.turned = true; }
      }
      this.s = Math.sin(this.side * Math.PI / 2); this.spin = 1 - this.s * this.s;
      this.angle = -Math.PI / 2 + this.s * (Math.PI / 2 - this.yaw);
      const b = Math.floor(t / 3.1), bT = t - (b + hash(b, 7) * 0.8) * 3.1;
      this.blink = (bT > 0 && bT < 0.12) || (hash(b, 8) < 0.35 && bT > 0.24 && bT < 0.35);
    }
    // Gdzie upadnie po śmierci: tu, gdzie jest, albo na środku najbliższej kolumny z równym gruntem (nie na kolcach i nie nad
    // dołem). wide = obok musi się jeszcze zmieścić to, co niesie (wtedy tight = false). Ustawia lieX, lieY: przesunięcie.
    findBed() {
      const { env } = this;
      if (env.world.pickaxe && this.seek(4, true) || this.seek(14, false)) return;
      this.lieX = 0; this.lieY = Math.min(0, this.sink + 0.3 - env.hero.y); this.tight = true;      // nigdzie nie ma gruntu: unosi się na wodzie
      if (env.water === null) this.lieY = 0;
    }
    // sprawdza `tries` najbliższych miejsc
    seek(tries, wide) {
      const { env } = this, { world } = env, h = world.hero, bottom = world.rows - 1, top = Math.max(env.hero.y, this.sink), away = Math.sign(h.knockDir || -h.facing);
      const clear = (x, r) => { const k = world.cell(Math.floor(x), r); return !!k && k.type === "empty"; }, flat = (x, r) => clear(x, r) && world.block(Math.floor(x), r + 1);
      for (let i = 0; i < tries; i++) {
        const x = i ? Math.floor(env.hero.x) + 0.5 + Math.ceil((i - 1) / 2) * (i % 2 ? -away : away) : env.hero.x;
        for (let r = Math.max(0, bottom - Math.floor(top + 0.01)); clear(x - 0.49, r) && clear(x + 0.49, r); r++) {
          if (!flat(x - 0.49, r) || !flat(x + 0.49, r)) continue;
          if (wide && !flat(x - h.facing * 0.95, r)) break;
          this.lieX = x - env.hero.x; this.lieY = bottom - r - top; this.tight = !wide;
          return true;
        }
      }
      return false;
    }
    // miejsce w świecie: na wodzie unosi się i zanurza przy wpadnięciu, po śmierci spada łukiem na wybrane miejsce
    place(root) {
      const { env, water } = this, jump = clamp(this.deadT / FLIP, 0, 1), dip = 0.35 * Math.sin(Math.PI * clamp(water / 3, 0, 1));
      root.position.set(env.hero.x + this.lieX * jump, env.hero.y + water - dip + this.lieY * jump * jump + 2 * jump * (1 - jump), 0);
    }
    // Trafienie to błysk od bieli do czerwieni; ochrona po nim pulsuje jasnością własnych kolorów postaci
    // (domieszka bieli robiła z krowy bladego ducha)
    light(mat) {
      const { hurtT } = this, h = this.env.world.hero, flash = mat.userData.flash.value;
      if (hurtT < 0.06) flash.set(1, 1, 1, 0.9);
      else if (hurtT < 0.35) flash.set(1, 0.3, 0.25, 0.65 * (0.35 - hurtT) / 0.29);
      else flash.w = 0;
      mat.color.setScalar(h.invuln > 0 && !this.dead && hurtT >= 0.35 ? 1 + 0.9 * Math.max(0, Math.sin(VX.clock.t * TAU * 5)) : 1);
    }
  }

  // three.js składa każdy róg z czterech kości, a to 16 odczytów tekstury na róg, i drugie tyle w cieniu. U nas róg należy zawsze do jednej
  // kości, z wagą 1, więc wystarczy ją jedną; dotyczy to wszystkich materiałów, także cienia.
  if (typeof THREE !== "undefined") {
    const turned = (what) => `( bindMatrixInverse * ( boneMatX * ( bindMatrix * ${what} ) ) ).xyz`, chunk = (code) => `#ifdef USE_SKINNING\n\t${code};\n#endif`;
    Object.assign(THREE.ShaderChunk, {
      skinbase_vertex: chunk("mat4 boneMatX = getBoneMatrix( skinIndex.x )"), skinnormal_vertex: chunk("objectNormal = " + turned("vec4( objectNormal, 0.0 )")),
      skinning_vertex: chunk("transformed = " + turned("vec4( transformed, 1.0 )")),
    });
  }

  VX.puppet = puppet;
  VX.rig = { soft, mirror, both, heap, sieve, Spring, curb, pulse, material, outline, PUSHED, room, Actor, FLIP };
})();
