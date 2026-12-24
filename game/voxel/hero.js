// ==========================================================================
//  Krowa: pękata mleczna krowa z wielką kwadratową głową, krótkimi nogami, wymieniem i dzwonkiem.
//  Rusza się od stanu gry (env.world.hero) i zdarzeń; niczego w grze nie zmienia.
//
//  Miary i osie jak w puppet.js: piksele tekstury, x do przodu krowy, y w górę, z na jej prawą stronę; y = 0 to ziemia.
//
//  W krainach 2, 3 i 7 krowa na czymś jedzie albo coś nosi. Robi to pole ride(env, cow) w opisie krainy (VX.theme). Wołane raz,
//  przy budowie sceny, zwraca { reset(), on(typ, dane), tick(), update(dt), acts }, wszystko nieobowiązkowe (tick = co krok gry). cow to:
//    me      co krowa właśnie robi (VX.rig.Actor); update() stroju dzieje się zaraz po me.step(dt), zanim krowa się ułoży
//    pose    poza, którą strój ustawia w update(); pola opisane niżej, przy const pose
//    wear(część, rysuj, nazwa)      rzecz noszona na "head" albo "body"; rysuj(b) maluje w pikselach krowy; zwraca siatkę
//    vent    { back, up }: skąd leci gaz, w klockach od środka stóp, do tyłu i w górę
//    mat     materiał krowy; co go ma, błyska razem z nią po trafieniu
//  acts = gesty, gdy stoi: lista [nazwa, sekundy] z gestów "look", "graze", "chew", "lick".
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, LANDS_WITH = ["cow", "mush", "jet", "dino"];      // krainy, w których bohaterem jest krowa
  const { clamp, lerp, smoothstep, approach, hash, noise } = VX, { soft, mirror, both, Spring, curb, pulse, FLIP } = VX.rig;
  const { skin, pack, build } = VX.puppet("cow", LANDS_WITH), CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

  // ---------- kolory, od cienia do światła ----------
  const WHITE = VX.tex.RAMP.white;
  const BLACK = ["#15131c", "#211d29", "#2e2936", "#3e3844", "#524a53"];
  const PINK = ["#9c4358", "#c96d7f", "#e58d9a", "#f5abb1", "#ffc6c5", "#ffdedb"];
  const GOLD = ["#8a4000", "#c46c00", "#f09c00", "#ffbc1a", "#ffdb4d", "#fff0a8"];
  const HORN = ["#6b5140", "#a8936f", "#d2bf95", "#eddfb8", "#fbf5de"];
  const HOOF = ["#1b1618", "#2a2224", "#3b3032", "#51433f"];
  const RED = ["#6e1420", "#9c202c", "#c93439", "#e6564c", "#f58a72"];
  const MOUTH = ["#4a1420", "#7a2434", "#d8445a", "#f0657a", "#ff93a0"];

  // ---------- umaszczenie ----------
  // łaty: elipsoidy o nierównym brzegu [środek x, y, z, promień x, y, z]
  const PATCHES = [[-7.4, 19.5, 2.4, 4.2, 6.4, 7.6], [1, 12.6, 7, 3.6, 4.2, 4.5], [3, 21, -2, 3.4, 3, 4], [-10, 12, -6, 2.3, 5, 4]];
  const EYE_PATCH = [[13, 23.5, -6.8, 7, 7.2, 5.8]];
  const within = (list, x, y, z) => {
    const rough = (noise(x * 0.3 + z * 0.22 + 40, y * 0.3 - z * 0.2 + 40, 77) - 0.5) * 0.6;
    return list.some(([a, b, c, rx, ry, rz]) => ((x - a) / rx) ** 2 + ((y - b) / ry) ** 2 + ((z - c) / rz) ** 2 + rough < 1);
  };
  // na lewym boku ma łatę w kształcie serca
  const HEART = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."];
  const heart = (x, y, z) => z < -4 && (HEART[Math.floor(17.5 - y)] || "")[Math.floor(x + 7)] === "#";
  // sierść: rzadkie, krótkie kreski o ton ciemniejsze
  const hair = (x, y, z) => hash(Math.floor(x), Math.floor((y + (Math.floor(x + z) & 1)) / 2), Math.floor(z), 5) < 0.08 ? 1 : 0;
  const black = (y, high, id, k) => [BLACK, (id === "top" ? 0.7 : y > high ? 0.62 : 0.45) - k * 0.2];

  function hide(x, y, z, id) {
    const k = hair(x, y, z);
    if (within(PATCHES, x, y, z) || heart(x, y, z)) return black(y, 17.5, id, k);
    return [WHITE, id === "bottom" ? 0.2 : (id === "top" ? 0.99 : y > 12 ? 0.75 : y > 9.5 ? 0.6 : 0.4) - k * 0.17];
  }
  function skull(x, y, z, id) {
    const k = hair(x, y, z);
    if (within(EYE_PATCH, x, y, z)) return black(y, 24, id, k);
    return [WHITE, id === "bottom" ? 0.2 : (id === "top" ? 0.99 : y > 15 ? 0.75 : 0.6) - k * 0.17];
  }
  // pysk: szeroki, różowy, z dziurkami po bokach; kąciki ust idą w górę
  function muzzle(x, y, z, id) {
    const a = Math.abs(z);
    if (id === "right" && a > 2.6 && a < 4.6 && y > 16.9 && y < 19 && !(a < 3.6 && y > 18)) return [PINK, 0.02];
    if (id === "right" ? (y < 16 && a > 3.4) || (y < 17 && a > 5) : id !== "top" && y < 17 && x > 16) return [PINK, 0.02];
    return [PINK, id === "top" ? 0.85 : y > 19 ? 0.75 : y < 16 ? 0.4 : 0.58];
  }
  const jawCoat = (x, y, z, id) => id === "top" ? [MOUTH, 0.1] : [PINK, y > 14 && (id !== "right" || Math.abs(z) < 4) ? 0.05 : 0.7];
  const horn = (x, y, z, id) => [HORN, id === "top" ? 0.75 : id === "bottom" ? 0.4 : y > 30.6 ? 0.25 : y > 27.4 ? 0.95 : 0.7];
  const bell = (x, y, z, id) => [GOLD, id === "top" ? 0.7 : y < 7 ? 0.55 : (id === "front" ? x < 5.4 : id === "back" ? x > 6.6 : z * z < 0.5) ? 0.95 : 0.7];
  const hoofCoat = (x, y, z, id) => [HOOF, id === "top" ? 0.8 : id === "right" && Math.abs(z) < 0.6 ? 0.05 : y > 2 ? 0.8 : 0.4];
  const ear = (x, y, z, id) => id === "right" && Math.abs(y + 0.1) < 1.2 && Math.abs(z) > 1 && Math.abs(z) < 5 ? [PINK, 0.5] : [BLACK, id === "top" ? 0.7 : 0.45];
  const plain = (ramp, v) => (x, y, z, id) => [ramp, (id === "top" ? v + 0.18 : id === "bottom" ? v - 0.2 : v) - hair(x, y, z) * 0.12];

  // ---------- części: oś obrotu `at`, skóry, przyciemnienie rogów `ao` ----------
  const EAR = [[-1, -1.4, 0, 1, 1.4, 6], [-1, -2.2, 1.4, 1, 1.9, 4.8]];
  const PARTS = {
    torso: { at: [-4, 14, 0], ao: (x, y) => y < 9 ? 0.6 : 1, skins: [
      skin([...soft(-9.5, 8, -6, 3, 20, 6), [1, 10, -4.6, 5, 21, 4.6]], hide),
      // ułamki pikseli: dwie ściany w jednej płaszczyźnie migotałyby
      skin([[-7.5, 9.2, -6.5, 2.2, 18, 6.5]], hide),                               // pękate boki
      skin([[-8, 7, -4.8, 0.5, 9, 4.8]], hide), skin([[-9, 19, -4, -5, 21, 4]], hide),   // brzuch i zad
      skin([[2.6, 9.4, -5.6, 4.6, 21.4, 5.6]], plain(RED, 0.5)),                   // obroża
    ] },
    udder: { at: [-3.6, 8, 0], skins: [
      skin(soft(-6.6, 4.8, -3.6, -0.8, 8.6, 3.6, 0.7), plain(PINK, 0.7)),
      skin(both([[-5.7, 3.6, 1, -4.3, 5, 2.4], [-3.1, 3.6, 1, -1.7, 5, 2.4]]), plain(PINK, 0.4)),
    ] },
    bell: { at: [6, 11, 0], skins: [
      skin([[4.2, 7, -1.9, 7.8, 10.6, 1.9], [3.7, 5.8, -2.4, 8.3, 7.2, 2.4]], bell),
      skin([[5.3, 5, -0.7, 6.7, 6, 0.7]], plain(HOOF, 0.4)),
    ] },
    tail: { at: [-9, 19.6, 0], skins: [skin([[-10, 13.4, -1, -8, 20.4, 1]], plain(WHITE, 0.75))] },
    tuft: { at: [-9, 13.8, 0], skins: [
      skin([[-9.8, 11.4, -0.8, -8.2, 14.4, 0.8]], plain(WHITE, 0.6)),
      skin([[-10.6, 7.6, -1.6, -7.4, 12, 1.6], [-10, 5.4, -1, -8, 8.4, 1]], plain(BLACK, 0.5)),
    ] },
    head: { at: [8, 19, 0], skins: [
      skin(soft(3, 13, -7, 13, 27, 7), skull),
      skin([[12.6, 15, -5.4, 16.4, 20, 5.4], [12, 15.6, -5.4, 17, 19.4, 5.4], [13, 15.6, -6, 16.4, 19.4, 6]], muzzle),
      skin(both([[6.2, 25, 5, 8.8, 27.4, 9.4], [6.4, 26.6, 7.4, 8.6, 29.8, 9.8], [6.7, 29.4, 7, 8.3, 31.6, 8.8]]), horn),
      skin([[6.6, 26.4, -2.4, 13.9, 27.9, 1.8], [12.6, 24.6, -1.4, 13.9, 27, 1]], plain(BLACK, 0.62)),   // grzywka
    ] },
    jaw: { at: [12, 15, 0], skins: [skin([[11.4, 12.6, -5, 16.4, 15, 5]], jawCoat)] },
    tongue: { at: [0, 0, 0], skins: [skin([[0, -0.5, -1.6, 4.4, 0.5, 1.6]], plain(MOUTH, 0.7))] },
    earR: { at: [0, 0, 0], skins: [skin(EAR, ear)] },
    earL: { at: [0, 0, 0], skins: [skin(mirror(EAR), ear)] },
    leg: { at: [0, 11, 0], ao: (x, y) => y > 6 ? 0.55 : 0.95, skins: [skin([[-2.4, 2.6, -2.4, 2.4, 12.4, 2.4]], plain(WHITE, 0.75))] },
    hoof: { at: [0, 0, 0], skins: [skin([[-2.6, 0, -2.6, 3.2, 3, 2.6]], hoofCoat)] },
    star: { at: [0, 0, 0], skins: [skin([[-2.4, -0.6, -0.6, 2.4, 0.6, 0.6], [-0.6, -2.4, -0.6, 0.6, 2.4, 0.6], [-1.3, -1.3, -0.9, 1.3, 1.3, 0.9]], plain(GOLD, 0.75))] },
  };
  pack();

  // ---------- oczy: obrazki przełączane zakresem rysowania ----------
  // k = źrenica, h = błysk, w = białko, l = kreska (na czarnej łacie jasna), kropka = sierść;
  // rysunek prawego oka (na białej sierści), lewe jest jego lustrem albo ma własny rysunek
  const EYES = {
    look:    [".kkk.", ".khk.", ".kkk.", ".kkk.", ".kkk.", "....."],
    ahead:   ["..kkk", "..khk", "..kkk", "..kkk", "..kkk", "....."],
    aheadL:  ["kkk..", "khk..", "kkk..", "kkk..", "kkk..", "....."],
    half:    [".....", ".....", "lllll", ".kkk.", ".kkk.", "....."],
    shut:    [".....", ".....", ".....", "l...l", ".lll.", "....."],
    squeeze: ["ll...", ".lll.", "...ll", ".lll.", "ll...", "....."],
    happy:   [".....", ".lll.", "ll.ll", "l...l", ".....", "....."],
    wide:    [".www.", "wwwww", "wwkkw", "wwkkw", "wwwww", ".www."],
    ko:      [".....", "l...l", "ll.ll", ".lll.", "ll.ll", "l...l"],
  };
  const LEFT = {
    look:   [".kkk.", "wkhkw", "wkkkw", "wkkkw", "wkkkw", ".www."],
    ahead:  ["..kkk", "wwkhk", "wwkkk", "wwkkk", "wwkkk", ".wwww"],
    aheadL: ["kkk..", "khkww", "kkkww", "kkkww", "kkkww", "wwww."],
    half:   [".....", ".....", ".....", "wkkkw", "wkkkw", ".www."],
  };
  const LOOKS = Object.keys(EYES), EW = 5, EH = 6, SLOTS = 16;
  const slot = (e, left) => { const i = e * 2 + left; return { sheet: "cowEyes" + Math.floor(i / SLOTS), x: (i % 4) * 7 + 1, y: Math.floor(i % SLOTS / 4) * 8 + 1 }; };
  for (let k = 0; k * SLOTS < LOOKS.length * 2; k++) VX.tex.paint("cowEyes" + k, (t) => {
    LOOKS.forEach((name, e) => [0, 1].forEach((left) => {
      const at = slot(e, left), own = left && LEFT[name], map = own || EYES[name];
      if (at.sheet !== "cowEyes" + k) return;
      const ink = { l: left ? [WHITE, 0.6] : [BLACK, 0.05], k: [BLACK, 0.05], w: [WHITE, 0.99], h: [WHITE, 0.99], ".": left ? [BLACK, 0.45] : [WHITE, 0.75] };
      for (let j = -1; j <= EH; j++) for (let i = -1; i <= EW; i++) {
        const x = clamp(i, 0, EW - 1), [ramp, v] = ink[map[clamp(j, 0, EH - 1)][left && !own ? EW - 1 - x : x]];
        t.put(at.x + i, at.y + j, ramp, v);
      }
    }));
  }, { dither: 0, lands: LANDS_WITH });
  function eyesGeometry(at) {
    const b = new VX.Builder(), X = 13.12 - at[0], Y = 20.2 - at[1];
    LOOKS.forEach((name, e) => [0, 1].forEach((left) => {
      const s = slot(e, left), z = left ? -1.4 : 6.4;
      b.quad(CORNERS.map(([i, j]) => [X, Y + j * EH, z - i * EW]), [1, 0, 0], CORNERS.map(([i, j]) => [(s.x + i * EW) / N, 1 - (s.y + (1 - j) * EH) / N]), VX.tex.layer(s.sheet));
    }));
    return b.geometry();
  }
  // trzy gwiazdki na okręgu: krążą nad ogłuszoną krową
  function starsGeometry() {
    const b = new VX.Builder();
    for (let i = 0; i < 3; i++) {
      b.transform(new THREE.Matrix4().makeRotationY(i * TAU / 3).multiply(new THREE.Matrix4().makeTranslation(7, 0, 0)));
      build(b, PARTS.star.skins[0], [0, 0, 0]);
    }
    return b.geometry();
  }

  // ---------- ruch ----------
  const YAW = 0.45;                    // tak bardzo tułów jest obrócony do widza (rad)
  const SHIFT = -5.05, DEEP = -0.1;      // przesunięcie krowy względem środka stóp: w tył i w głąb
  const HIPS = [[1.2, 11, 3.2], [1.2, 11, -3.2], [-7.2, 11, 3.1], [-7.2, 11, -3.1]];   // przód prawy, lewy, tył prawy, lewy
  // cwał: na jeden cykl kopyto stoi przez STANCE jego długości i przez ten czas nie rusza się względem ziemi
  const STRIDE = 60, STANCE = 0.2, REACH = STRIDE * STANCE / 2;
  const STEP_AT = [0.56, 0.46, 0.1, 0], TAKEOFF = 0.76;                          // od TAKEOFF wszystkie kopyta są w powietrzu
  const PICK = 0.8 * N, SWING = 8 / 60;                                          // wielkość kilofa i czas jednego uderzenia
  // co robi, gdy stoi
  const ACTS = [["look", 2.6], ["graze", 4], ["chew", 3], ["lick", 1.7], ["look", 2.2], ["chew", 2.6]];

  VX.add("hero", (env) => {
    const mat = VX.rig.material(env);

    // ---------- szkielet ----------
    const root = new THREE.Group(), turn = new THREE.Group(), body = new THREE.Group();
    root.name = "hero"; turn.scale.setScalar(PX); turn.position.z = DEEP * PX;
    env.scene.add(root); root.add(turn); turn.add(body);
    const shapes = {};
    function add(name, geometry, parent) {
      const m = new THREE.Mesh(geometry, mat);
      m.name = name; m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    }
    function mesh(name, part, parent, from) {
      const { at, skins, ao } = PARTS[part];
      if (!shapes[part]) { const b = new VX.Builder(); for (const s of skins) build(b, s, at, ao); shapes[part] = env.own(b.geometry()); }
      const m = add(name, shapes[part], parent);
      if (from) m.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      return m;
    }
    const BODY = PARTS.torso.at, HEAD = PARTS.head.at;
    mesh("torso", "torso", body, BODY);
    const udder = mesh("udder", "udder", body, BODY), bellM = mesh("bell", "bell", body, BODY);
    const tail = mesh("tail", "tail", body, BODY), tuft = mesh("tuft", "tuft", tail, PARTS.tail.at);
    const head = mesh("head", "head", body, BODY), jaw = mesh("jaw", "jaw", head, HEAD), tongue = mesh("tongue", "tongue", jaw);
    const earR = mesh("earR", "earR", head), earL = mesh("earL", "earL", head), eyes = add("eyes", env.own(eyesGeometry(HEAD)), head);
    earR.position.set(7.2 - HEAD[0], 23.4 - HEAD[1], 6.4); earL.position.set(7.2 - HEAD[0], 23.4 - HEAD[1], -6.4);
    tongue.position.set(5.05, 0.2, 0);
    head.rotation.order = "YZX";
    const legs = HIPS.map((_, i) => mesh("leg" + i, "leg", turn)), hooves = HIPS.map((_, i) => mesh("hoof" + i, "hoof", turn));
    const headX = head.position.x, headY = head.position.y;
    // kilof: na co dzień zatknięty za obrożę, z ostrzem nad zadem; do kopania krowa bierze go w zęby
    const pick = add("pickaxe", env.own(VX.models.pickaxe(new VX.Builder()).geometry()), turn);
    const back = new THREE.Object3D(), bite = new THREE.Object3D(), held = new THREE.Matrix4();
    const stars = add("stars", env.own(starsGeometry()), root);
    stars.scale.setScalar(PX);

    // ---------- pamięć ruchu ----------
    const squash = new Spring(4.4, 0.34), kick = new Spring(4.2, 0.4), nod = new Spring(3.4, 0.3), rush = new Spring(3.2, 0.42);
    const earLag = new Spring(3.6, 0.2), tailLag = new Spring(2.4, 0.3), bellLag = new Spring(2.6, 0.2), bellY = new Spring(3.4, 0.24), udderLag = new Spring(3.6, 0.22);
    const me = new VX.rig.Actor(env, { yaw: YAW, acts: ACTS, moved: settle }), w = { bite: 0, reach: 0 };      // w: chwyt kilofa, 0..1
    let phase = 0, pitch = 0, headYaw = 0, headPitch = 0, tailUp = 0, jawOpen = 0, gaze = "", pickT = 9, armed = false;
    // Poza od stroju krainy (piksele, radiany, udział 0..1); bez stroju zostaje taka
    const pose = {
      lift: 0,                                             // o tyle wyżej jest cały tułów, bo krowa na czymś siedzi
      bob: 0, pitch: 0,                                    // ruch tego, na czym siedzi: w górę i przodem w górę
      sit: 0, legs: HIPS.map(([x, , z]) => [x, 2, z]),     // sit = 1: nogi nie idą, tylko trzymają podeszwy w punktach legs (przód prawy, lewy, tył prawy, lewy; w pikselach stojącej krowy)
      back: 0, bed: 0,                                     // back = 1: leży żywa na grzbiecie; bed = na jakiej wysokości leży (także po śmierci)
      gaze: "",                                            // mina z EYES, jakiej krowa ma mieć; "" = sama wybiera
      size: 1,                                             // wielkość krowy
      axe: [-4, 24.2, 0, 1],                               // gdzie nosi kilof: x, y, z i kąt
    };
    const vent = { back: 0.44, up: 0.42 };
    const hip = new THREE.Vector3(), foot = new THREE.Vector3(), ankle = new THREE.Vector3(), dir = new THREE.Vector3(), free = new THREE.Vector3();
    const DOWN = new THREE.Vector3(0, -1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3();
    const qFlat = new THREE.Quaternion(), qLeg = new THREE.Quaternion(), qPick = new THREE.Quaternion(), pPick = new THREE.Vector3();
    // chwyt w zębach: trzonek w poprzek pyska, ostrze pionowo z tej strony, w którą krowa idzie
    const GRIP = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0)));
    // głowa krowy leżącej na grzbiecie: na policzku, twarzą do widza (osobno dla obu kierunków)
    const LYING = [1, -1].map((near) => {
      const x = new THREE.Vector3(0.4, -0.43, -0.81 * near).normalize(), y = new THREE.Vector3(0.89, 0, 0.45 * near);
      y.addScaledVector(x, -y.dot(x)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    });

    const look = (name) => { if (name !== gaze) { gaze = name; eyes.geometry.setDrawRange(LOOKS.indexOf(name) * 12, 12); } };

    // noga i: podeszwa na ziemi w (x, y, z) z kopytem pochylonym o tilt; loose (0..1) odrywa ją do punktu
    // (fx, fy, fz) w układzie tułowia, a kopyto idzie wtedy za nogą
    function plant(i, x, y, z, tilt, loose, fx, fy, fz) {
      const leg = legs[i], hoof = hooves[i], h = HIPS[i];
      hip.set(h[0] - BODY[0], h[1] - BODY[1], h[2]).applyMatrix4(body.matrix);
      y += tilt > 0 ? Math.sin(tilt) * 2.6 : Math.sin(-tilt) * 3.2;            // pochylone kopyto nie wbija rogu w ziemię
      foot.set(x, y, z);
      qFlat.setFromAxisAngle(Z, tilt);
      if (loose > 0) {
        foot.lerp(free.set(fx - BODY[0], fy - BODY[1], fz).applyMatrix4(body.matrix), loose);
        qFlat.slerp(qLeg.setFromUnitVectors(DOWN, dir.copy(foot).sub(hip).normalize()), loose);
      }
      hoof.position.copy(foot); hoof.quaternion.copy(qFlat);
      ankle.set(0, 2.8, 0).applyQuaternion(qFlat).add(foot);
      dir.copy(ankle).sub(hip);
      const len = Math.max(1, dir.length());
      leg.position.copy(hip); leg.scale.y = len / 8.2;
      leg.quaternion.setFromUnitVectors(DOWN, dir.divideScalar(len));
    }

    // sprężyny na miejscu: po przeniesieniu krowy nic nie ciągnie się przez pół mapy
    function settle(x, y) {
      const top = y * N + BODY[1];
      earLag.set(top); tailLag.set(top); bellY.set(top); udderLag.set(top);
      bellLag.set(x * N);
    }
    const wear = (part, draw, name) => {
      const at = PARTS[part === "head" ? "head" : "torso"].at, b = new VX.Builder();
      b.transform(new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2])); draw(b); b.transform(null);
      return add(name, env.own(b.geometry()), part === "head" ? head : body);
    };
    const { ride } = env.style, gear = ride ? ride(env, { me, pose, wear, vent, mat }) || {} : {};
    if (gear.acts) { me.acts = gear.acts; me.no = me.acts.length - 1; }

    function rest() {
      if (me.reset()) {
        phase = pitch = headPitch = tailUp = jawOpen = w.bite = w.reach = 0; headYaw = 0.6; pickT = 9;
        squash.set(0); kick.set(0); nod.set(0); rush.set(0);
        me.light(mat);
      }
      if (gear.reset) gear.reset();
    }

    function update(dt) {
      const t = VX.clock.t, world = env.world, h = world.hero;
      me.step(dt);
      if (gear.update) gear.update(dt);
      const { near, side, s, spin, dead, ground, crouch, fall, water, moving, pushing, hurtT, kickT, joyT, wetT, runT, idleT, deadT, actT, doing } = me;
      const { sit } = pose, afoot = 1 - sit;                                      // afoot: ile krowa stoi na własnych nogach
      if (me.started) phase = TAKEOFF;                                            // rusza skokiem, więc kopyta nie szorują
      phase = (phase + Math.abs(me.dx) * N / STRIDE + me.push * dt * 1.5) % 1;
      pickT += dt;
      const looking = doing === "look" ? me.act : 0, licking = doing === "lick" ? me.act : 0;
      const grazing = doing === "graze" ? me.act * smoothstep(0, 0.6, actT) * (1 - smoothstep(3.3, 4, actT)) : 0;
      const chewing = doing === "chew" ? me.act : grazing * smoothstep(0.7, 1, actT);
      if (me.turned && ground) { squash.v -= 2.6; nod.v -= 2; }                   // po obrocie staje na nogach i ugina się
      turn.rotation.y = me.angle;
      const c = Math.cos(me.angle), n = Math.sin(me.angle);                       // świat (1, 0, 0) w układzie krowy: (c, 0, n)

      // ---------- tułów ----------
      const g = phase * TAU, walk = me.walk * (1 - me.air) * afoot, calm = 1 - walk;
      const rise = me.air * Math.max(0, -fall), drop = me.air * Math.max(0, fall), apex = me.air * Math.max(0, 1 - Math.abs(fall) * 1.7);
      const ouch = 1 - smoothstep(0.3, 0.5, hurtT), flip = Math.max(me.flip, pose.back);
      const breath = Math.sin(t * 2.3) * calm * (1 - flip), shiver = Math.sin(wetT * 62) * 0.2 * smoothstep(0.3, 0.42, wetT) * (1 - smoothstep(0.8, 1.15, wetT));
      squash.to(me.air * 0.05 - me.duck * 0.04, dt); kick.to(0, dt); nod.to(0, dt); rush.to(moving ? 1 : 0, dt);
      const k = curb(kick.x, 1.3), up = Math.max(0, k), splat = clamp(-squash.x - 0.05, 0, 0.2), lean = curb(rush.lag, 0.8);
      const hop = pulse(joyT, 0, 0.26) + pulse(joyT, 0.26, 0.48) * 0.6;          // z radości podskakuje w miejscu
      pitch = approach(pitch, rise * 0.32 - drop * 0.2 - me.duck * 0.6 - me.push * 0.12 + ouch * 0.32 - grazing * 0.3, 18, dt);
      const tall = clamp(1 + squash.x + walk * 0.04 * Math.cos(g - 0.87 * TAU) + breath * 0.018, 0.6, 1.4), wide = 1 / Math.sqrt(tall);
      const bob = walk * (-0.9 * Math.cos(2 * (g - 0.13 * TAU)) + 1.5 * Math.cos(g - 0.87 * TAU)) + me.push * Math.sin(g * 2) * 0.5;
      body.scale.set(wide, tall, wide);
      body.rotation.set(-near * Math.PI * flip + shiver, 0, (pitch + pose.pitch + walk * 0.16 * Math.cos(g - 0.15 * TAU) - k * 0.24 + lean * 0.13) * (1 - flip));
      body.position.set(BODY[0] + SHIFT + k * 1.6 - me.push * 1.2 - lean * 1.2,
        lerp(BODY[1] + (tall - 1) * 13 + bob - me.duck * 0.6 - grazing * 1.4 + up * 1.4 + spin * 1.2 + hop * 5 + pose.lift + pose.bob, 7.2 * tall + pose.bed, flip), 0);
      body.updateMatrix();

      // ---------- głowa ----------
      const digging = w.bite * (kickT < SWING ? kickT < SWING * 0.6 ? smoothstep(0, SWING * 0.6, kickT) : 1 - ((kickT / SWING - 0.6) / 0.4) ** 2 : 0);   // zamach kilofem 0..1
      headYaw = approach(headYaw, 0.6 + (looking + licking) * 0.25 - walk * 0.06 + (idleT ? 0.05 * Math.sin(t * 0.8) : 0), 9, dt);
      headPitch = approach(headPitch, me.duck * 0.62 + drop * 0.16 - me.push * 0.3 + ouch * 0.25 - grazing * (0.5 + 0.06 * Math.sin(t * 6.5)), 16, dt);
      head.position.set(headX - looking * 0.4 - licking * 1.5 - grazing * 4.1 - me.push * 1.5 + flip * 2, lerp(headY + breath * 0.3 + me.duck * 1.5 - me.push * 2 - grazing * 2.2, -2.3, flip), 0);
      head.rotation.set(looking * s * (0.08 + 0.14 * Math.sin(actT * 1.9)) - shiver * 1.6 + s * w.bite * (digging * 0.75 - 0.3), -headYaw * s + near * spin * 0.45,   // głowa wyprzedza tułów
        headPitch - walk * 0.17 * Math.cos(g - 0.3 * TAU) + k * 0.3 + licking * 0.1 + curb(nod.x, 0.5) + digging * 0.2);
      if (flip > 0) head.quaternion.slerp(LYING[near > 0 ? 0 : 1], flip);
      const y = Math.max(env.hero.y, me.sink) * N + body.position.y;
      earLag.to(y, dt); tailLag.to(y, dt); udderLag.to(y, dt); bellY.to(y, dt); bellLag.to(env.hero.x * N, dt);
      // ucho strzepuje co jakiś czas: raz lewe, raz prawe
      const e = Math.floor(t / 2.7), eT = t - (e + hash(e, 1) * 0.8) * 2.7, flick = pulse(eT, 0, 0.14) + pulse(eT, 0.16, 0.3) * 0.7;
      const flap = curb(earLag.lag * 0.17, 1) + shiver * 2 - me.duck * 0.2, which = hash(e, 2) < 0.5;
      const sweep = 0.3 + Math.max(0, headYaw - 0.6) * 1.8;      // ucho składa się razem z obrotem głowy, więc nie wystaje przed nią
      // gdy krowa leży, dolne ucho kładzie się wzdłuż głowy, a nie w ziemi
      earR.rotation.set(0.3 + flap - (which ? flick * 0.7 : 0), -lerp(sweep, near < 0 ? 1.5 : sweep, flip), 0);
      earL.rotation.set(-0.3 - flap + (which ? 0 : flick * 0.7), lerp(sweep, near > 0 ? 1.5 : sweep, flip), 0);

      // ---------- pysk i język ----------
      const sip = licking * smoothstep(0.35, 0.75, actT) * (1 - smoothstep(1.3, 1.6, actT)), pant = smoothstep(1, 1.5, runT) * walk;   // po dłuższym biegu wywiesza język
      jawOpen = approach(jawOpen, w.bite ? w.bite * 0.1 : drop * 0.34 + ouch * 0.45 + up * 0.3 + pant * 0.16 + licking * 0.2 + flip * 0.3 + (water ? 0.4 : 0), 18, dt);
      jaw.rotation.z = -jawOpen - chewing * 0.07 * (1 + Math.cos(t * 13)); jaw.position.z = chewing * Math.sin(t * 13) * 0.7;
      const out = Math.max(pant, ouch * 0.8, licking * 0.83 * smoothstep(0.1, 0.3, actT) * (1 - smoothstep(1.45, 1.65, actT)), smoothstep(FLIP, FLIP + 0.15, deadT)) * (1 - w.bite);
      tongue.visible = out > 0.05;
      tongue.scale.set(Math.max(0.05, out * (1 - 0.9 * Math.sin(Math.PI * sip))), 1, 1);
      tongue.rotation.set(0, flip * near * 1.2, lerp(-1.35 + pant * Math.sin(g) * 0.35 + jawOpen, 1.45 + jawOpen, sip) * (1 - flip * 0.8));
      tongue.position.z = sip * 3 * Math.cos((actT - 0.75) * 5.6);

      // ---------- ogon, dzwonek, wymię ----------
      tailUp = approach(tailUp, lerp(Math.min(3, 0.26 + walk * 2.4 + me.duck * 2.9 + me.air * 1.2 + me.push * 2.1 + ouch * 1.5), 0.3, flip), 14, dt);
      const swish = Math.sin(t * 2.1) * 0.3 + 0.2;
      tail.rotation.set(-near * swish * calm + walk * 0.1 * Math.sin(g), 0, -tailUp + curb(tailLag.lag * 0.04, 0.3));
      tuft.rotation.set(-near * 0.3 * Math.sin(t * 2.1 - 0.9) * calm, 0, 0.25 * calm - walk * 0.5 - up * 0.5 + curb(tailLag.lag * 0.06, 0.6));
      bellM.rotation.set(0, 0, -curb(bellLag.lag * 0.05 * near, 0.6) + curb(bellY.lag * 0.06, 0.5) - body.rotation.z - me.duck * 0.9);
      udder.rotation.z = curb(udderLag.lag * 0.05, 0.3); udder.scale.y = 1 + curb(udderLag.lag * 0.05, 0.3);

      // ---------- nogi ----------
      const way = h.vx * near < 0 ? -near : side;                                 // przy nawrocie krok maleje do zera i rośnie w drugą stronę
      const flail = me.air * smoothstep(0.7, 1, fall) + (water ? 1 : 0), jerk = pulse(deadT, FLIP + 0.15, FLIP + 0.32) + pulse(deadT, FLIP + 0.42, FLIP + 0.56) * 0.6;
      for (let i = 0; i < 4; i++) {
        const front = i < 2 ? 1 : -1, zSide = i % 2 ? -1 : 1, q = (phase - STEP_AT[i] + 1) % 1, home = HIPS[i];
        let ahead = 0, lift = 0, tilt = 0;                                       // dokąd sięga: tylne nogi głębiej pod brzuch niż za zad
        if (q < STANCE) ahead = REACH * (1 - 2 * q / STANCE);
        else {
          const u = (q - STANCE) / (1 - STANCE), high = Math.sin(Math.PI * u);
          ahead = REACH * (smoothstep(0, 1, u) * 2 - 1) - Math.sin(TAU * u) * 1.2;
          lift = high * (front > 0 ? 4.6 : 3.8); tilt = -high * 0.9 * (1 - u) + 0.35 * high * u;
        }
        ahead += front > 0 ? 0.8 : 2.4;
        const gait = Math.max(walk, me.push * 0.6 * afoot), step = ahead * gait * way - me.push * near * 1.5;   // wzdłuż osi x świata
        // przy obrocie i po zatrzymaniu przestępuje z nogi na nogę
        const shuffle = spin * Math.max(0, Math.sin(side * 4 + i * 2.2)) * 2 + (moving ? 0 : 5 * me.walk * (1 - me.walk) * (i % 2 ? 1 : 0.4)) + hop * 5;
        // W powietrzu: przy wyskoku przednie nogi sięgają w przód, a tylne zostają; na szczycie przednie są podkurczone; przy spadaniu rozstawione.
        // Po trafieniu rozrzuca nogi na boki, a po śmierci sterczą w górę i drgają.
        const odd = i % 2, paddle = flail * Math.sin(t * 26 + i * 1.7) * 2.4;
        let fx = home[0] + front * (5 * rise + 4.6 * apex + 4 * drop + 5 * ouch) - odd * (1.6 * rise + 3.6 * apex) + paddle;
        let fy = front > 0 ? 4.6 * rise + 6.6 * apex + 1.2 * drop + 3 * ouch + odd * (1.4 * rise - 1.6 * apex) : -0.8 * rise + 1.4 * apex + 1.8 * drop + 2 * ouch + odd * (0.8 * rise + 2.4 * apex);
        let fz = home[2] + zSide * (0.4 * apex + 2 * drop + 2.4 * ouch);
        if (flip) {
          fx = lerp(fx, home[0] + front * (5 - odd * 1.5) + Math.sin(t * 34 + i * 2) * jerk * 1.8, flip); fy = lerp(fy, -2.4 + odd * 1.6, flip); fz = lerp(fz, home[2] + zSide * 2, flip);
        }
        if (sit) { const p = pose.legs[i], q = sit * (1 - flip); fx = lerp(fx, p[0], q); fy = lerp(fy, p[1], q); fz = lerp(fz, p[2], q); }
        // na pierdnięcie wierzga zadnimi nogami, po twardym lądowaniu rozjeżdżają się nogi
        const buck = front > 0 ? 0 : up;
        plant(i, home[0] + SHIFT + step * c - buck * 2.5 + front * splat * 12, lift * gait + shuffle + buck * 4.5, home[2] + step * n + zSide * splat * 7, tilt * gait - buck * 0.7,
          Math.max(me.air, flip, sit), fx, fy, fz);
      }

      // ---------- kilof ----------
      const has = world.pickaxe && !(env.parts.props && env.parts.props.bringing);      // znaleziony kilof najpierw do niej leci
      if (has !== armed) { armed = has; pickT = 0; }
      pick.visible = armed;
      w.bite = approach(w.bite, armed && (crouch || kickT < 0.25) ? 1 : 0, 20, dt);
      if (armed) {
        // gdy przed krową stoi ściana, chwyta trzonek bliżej ostrza
        const wall = world.block(Math.floor(env.hero.x) + near, world.rows - 1 - Math.floor(env.hero.y + 0.1));
        w.reach = approach(w.reach, wall ? 0 : 1, 14, dt);
        const a = (1 - s) * Math.PI / 2, g0 = lerp(3, 6, w.reach);
        bite.position.set(16.2 - HEAD[0] - Math.sin(a) * g0, 15 - HEAD[1], -Math.cos(a) * g0);
        bite.quaternion.setFromAxisAngle(X, s * (digging * 0.35 - 0.05)).multiply(qLeg.setFromAxisAngle(DOWN, -a)).multiply(GRIP);
        bite.updateMatrix(); head.updateMatrix();
        const [ax, ay, az, tip] = pose.axe;
        back.position.set(ax - BODY[0], ay - BODY[1], az); back.rotation.z = tip + curb(bellY.lag * 0.02, 0.2); back.updateMatrix();
        held.multiplyMatrices(body.matrix, back.matrix).decompose(pick.position, pick.quaternion, ONE);
        held.multiplyMatrices(body.matrix, head.matrix).multiply(bite.matrix).decompose(pPick, qPick, ONE);
        // po drodze mija głowę górą i z tyłu, więc nie zasłania pyska
        const over = Math.sin(Math.PI * w.bite) * 7;
        pick.position.lerp(pPick, w.bite); pick.position.y += over; pick.position.z -= over * s;
        pick.quaternion.slerp(qPick, w.bite);
        pick.scale.setScalar(PICK * (pickT < 0.5 ? smoothstep(0, 0.16, pickT) * (1 + 0.5 * pulse(pickT, 0.08, 0.4)) : 1));
        // po śmierci wylatuje i wbija się w ziemię za krową
        const lost = smoothstep(0.04, FLIP, deadT);
        if (lost > 0) {
          pick.position.lerp(pPick.set(me.tight ? -2.3 : -20, 6.2, near * (me.tight ? 16 : 6)), lost); pick.position.y += Math.sin(Math.PI * lost) * 16;
          pick.quaternion.slerp(qPick.setFromAxisAngle(Z, Math.PI + 0.5), lost);
        }
      }

      // ---------- oczy i błysk ----------
      look(deadT > 0.3 ? "ko"
        : pose.gaze ? pose.gaze
        : hurtT < 0.45 || kickT < 0.13 || (wetT > 0.3 && wetT < 1.1) ? "squeeze"
        : water || dead || (!ground && h.vy > 9) ? "wide"
        : joyT < 1.1 || (looking > 0.5 && actT > 1.3) ? "happy"
        : me.blink ? "shut"
        : me.duck > 0.5 || me.push > 0.5 || grazing > 0.4 || (idleT && chewing > 0.5 && Math.sin(t * 0.9) > 0) ? "half"
        : !moving ? "look" : near > 0 ? "ahead" : "aheadL");
      me.light(mat);

      // ---------- miejsce w świecie ----------
      me.place(root); turn.scale.setScalar(PX * pose.size);
      if (deadT > FLIP && deadT - dt <= FLIP) squash.v -= 5;                    // plask na grzbiet
      stars.visible = deadT > FLIP;
      stars.position.set(near * 0.24, 0.72 + Math.sin(t * 3) * 0.02, 0.1); stars.rotation.set(0.25, t * 4, 0);
    }

    return {
      vent, reset: rest,
      on(type, data) {
        me.on(type);
        if (type === "jump") { squash.v += 2.4; nod.v += 2; }
        if (type === "land") { const hard = clamp(data.vy / 13, 0.1, 1); squash.v -= hard * 7; nod.v -= hard * 6; }
        if (type === "dig" || type === "fart") kick.v += 30;
        if (type === "hurt" || type === "pickup" || type === "portal") squash.v += 2;
        if (gear.on) gear.on(type, data);
      },
      tick() { if (gear.tick) gear.tick(); },
      update,
    };
  }, LANDS_WITH);
})();
