// ==========================================================================
//  Kraina 4, Kura w Kosmosie: kura i cztery żaby w szklanych hełmach.
//
//  Kompozycja: kura to jedna wielka biała kula z małą głową; czerwony grzebień, ogon i ciemna obroża kosmonautki to trzy akcenty.
//  Żaba to zielona kula w szklanej kuli; różowy w tej krainie znaczy "uważaj".
//  Co ma zostać w pamięci:
//    1. kura chodzi jak kura: głowa czeka w miejscu, tułów ją dogania i głowa skacze do przodu;
//    2. trafiona gubi pióra i jajko (jajka to jej życia), które rozbija się na ziemi;
//    3. żaba uprzedza strzał: obraca się, nadyma podgardle, podnosi szybkę i otwiera pysk; potem połyka, chowając oczy;
//    4. kura spada, trzepocząc za małymi skrzydłami, a stojąc dziobie, drapie i stroszy pióra.
//
//  Miary jak w puppet.js: piksele tekstury, x do przodu, y w górę, z na prawą stronę; y = 0 to ziemia.
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, { clamp, lerp, smoothstep, approach, noise } = VX, { mirror, both, heap, sieve, Spring, curb, pulse, FLIP } = VX.rig;
  const P = VX.puppet("spaceCast", "space");

  // ---------- kolory, od cienia do światła ----------
  const WHITE = ["#8f93b8", "#b7bbd6", "#d8dbea", "#eeeff7", "#fbfbff", "#ffffff"];
  const SLATE = ["#48507a", "#6a75a2", "#94a0c4", "#bfc9e0", "#e2e8f4"];
  const RED = ["#8a1326", "#bb1e32", "#e33843", "#f6605a", "#ff9a86"];
  const ORANGE = ["#a3460c", "#d56712", "#f58f22", "#ffb346", "#ffd88a"];
  const NAVY = ["#141936", "#202955", "#324080", "#4f63ad"], CYAN = ["#2fa9ba", "#74e8e6", "#d8fffb"], GOLD = ["#a85e00", "#e09a10", "#ffcb3a", "#fff0a0"];
  const INK = ["#17121f", "#2c2438", "#4b4a86"], BLUSH = ["#f3a3ae", "#fbc4c8"], SHINE = ["#ffffff"];
  const YOLK = ["#e07a00", "#ffa81c", "#ffd048", "#fff0a8"], SHELL = ["#a9aecb", "#cfd4e6", "#eef0f7", "#ffffff"];
  const GREEN = ["#1c4a2a", "#2b6b2f", "#43923a", "#67b843", "#92d653", "#c4ee7a"], BELLY = ["#97a04c", "#c4c768", "#e9e592", "#fbf8c8"], MOUTH = ["#3d0d2c", "#6e1a42", "#a52c5c"];
  const TONGUE = ["#7d1040", "#d42a62", "#ff4f83", "#ff86aa", "#ffbdd2", "#fff0f5"], STICKY = ["#4a0a2e", "#8a1748", "#ff4f83", "#ff9dbb", "#fff0f5"];
  const METAL = ["#474d66", "#707893", "#a0a8bc", "#ced5e2", "#f4f7fb"], EYE = ["#d8c25a", "#f4e79a", "#fffbe0"];

  const plain = (ramp, v) => (x, y, z, id) => [ramp, id === "top" ? v + 0.2 : id === "bottom" ? v - 0.25 : v];
  // skóry jednej części bez ścian, które całe chowają się w jej innych pudełkach
  function solid(skins, ao) {
    const sift = sieve(skins.flatMap((s) => s.boxes));
    return (b) => { const seen = sift(); for (const s of skins) P.build(seen(b), s, [0, 0, 0], ao); };
  }
  // To samo o świetle jak na okrągłej bryle: normalne ścian odchylają się od środka c elipsoidy o promieniach r, więc schodki nie robią prążków
  const round = (skins, c, r, { k = 0.72, ao } = {}) => {
    const draw = solid(skins, ao);
    return (b) => {
      const from = b.n, m = b.m.elements; draw(b);
      for (let i = from * 3; i < b.n * 3; i += 3) {
        const d = [0, 1, 2].map((a) => (b.pos[i + a] - m[12 + a] - c[a]) / r[a]), l = Math.hypot(...d) || 1, n = d.map((v, a) => v / l * k + b.nor[i + a] * (1 - k)), q = Math.hypot(...n) || 1;
        for (let a = 0; a < 3; a++) b.nor[i + a] = n[a] / q;
      }
    };
  };
  // części opisane skórami rysują się przez solid()
  const lean = (cast) => {
    for (const p of Object.values(cast)) if (p.skins) {
      const { skins, ao, draw } = p, own = solid(skins, ao); delete p.skins; p.draw = draw ? (b) => { draw(b); own(b); } : own;
    }
  };

  // ==========================================================================
  //  Kura
  // ==========================================================================
  // Pióra: rzędy łuseczek, zebrane w grupy, a między nimi gładko
  const scale = (u, v) => { const row = Math.floor(v / 3), c = ((u + (row & 1) * 2) % 4 + 4) % 4, k = Math.floor(((v % 3) + 3) % 3); return k === 0 ? c >= 1 && c < 3 : k === 1 && (c < 1 || c >= 3); };
  const plume = (x, y, z, id) => {
    const flat = id === "top" || id === "bottom", u = id === "right" || id === "left" ? z : x, v = flat ? z + 30 : y, group = noise(u * 0.13 + 20, v * 0.13 + 20, 7);
    return [WHITE, (id === "top" ? 0.97 : id === "bottom" ? 0.45 : 0.8 + smoothstep(7, 14, y) * 0.14) - (group > 0.52 && scale(u, v) ? 0.16 : 0)];
  };
  // skrzydło: bark biały w łuseczki, dalej coraz ciemniejsze lotki o ciemnych końcach
  const wingCoat = (x, y, z, id) => {
    const back = 6 - x + (18.4 - y) * 0.8;                          // jak daleko od barku
    const rim = y < 12 && y > 11.2 || y < 14.2 && y > 13.4;         // spód każdego rzędu lotek
    if (id === "right" || id === "top" && back < 14) return [WHITE, 0.95];
    if (back < 12) return rim || back > 11 ? [SLATE, 0.7] : [WHITE, 0.9];
    return back > 18.6 ? [SLATE, 0.1] : [SLATE, 0.95 - (rim ? 0.3 : 0) - smoothstep(13, 18, back) * 0.42];
  };
  const fanCoat = (x, y, z, id) => y > 8.4 ? [SLATE, id === "top" ? 0.28 : 0.1] : y > 7 ? [SLATE, 0.6] : [WHITE, 0.7 + smoothstep(0, 7, y) * 0.25 - (Math.abs(z) < 0.5 && y > 2 ? 0.24 : 0)];
  const combCoat = (x, y, z, id) => [RED, id === "top" ? 0.85 : 0.35 + smoothstep(29, 33, y) * 0.35];
  const beakCoat = (x, y, z, id) => [ORANGE, id === "top" ? 0.8 : id === "bottom" ? 0.15 : 0.6];
  const legCoat = (x, y, z, id) => [ORANGE, (id === "left" ? 0.4 : id === "top" ? 0.7 : 0.58) - (Math.floor(y + 20) % 2 && id !== "top" ? 0.16 : 0)];
  const collarCoat = (x, y, z, id) => id !== "top" && y > 18.4 && y < 19.6 ? [CYAN, 0.6, 0.8] : [NAVY, id === "top" ? 0.8 : 0.45];

  // Oko zawija się przez krawędź głowy: kolumny 0-1 są na jej boku, 2-4 z przodu. To prawe; lewe jest jego lustrem.
  // k = czerń, h = błysk, b = odblask nieba, w = białko; kropka = pióra
  const EYES = {
    open:    [".kkk.", "kkhkk", "kkkkk", "kbkkb", ".bkb."],
    half:    [".....", "kkkkk", "kkhkk", "kbkkb", ".bkb."],
    shut:    [".....", ".....", "k...k", ".kkk.", "....."],
    happy:   [".....", ".kkk.", "kk.kk", "k...k", "....."],
    squeeze: ["k....", "kkk..", "..kkk", "kkk..", "k...."],
    wide:    [".kkk.", "kwwwk", "kwkwk", "kwwwk", ".kkk."],
  };
  const FACE = { x: 10.5, y: 28.5, z: 5 };                         // przednia krawędź głowy i góra oczu
  const face = (x, y, z, id) => (id === "right" ? Math.abs(z) > 2 : (id === "front" || id === "back") && x > 8.5) && y > 21.5 && y < 23.5 ? [BLUSH, y > 22.5 ? 0.9 : 0.4] : plume(x, y, z, id);
  const inks = { k: [INK, 0.2], h: [SHINE, 1, 1], b: [INK, 0.99], w: [SHINE, 1, 1] };
  const eyes = Object.fromEntries(Object.entries(EYES).map(([name, map]) => {
    const quads = [];
    for (const left of [false, true]) for (const side of [false, true]) {
      const w = side ? 2 : 3, s = left ? -1 : 1;
      const pic = P.picture(w, 5, (x, y) => inks[map[y][side ? (left ? 1 - x : x) : left ? 4 - x : 2 + x]] || plume(FACE.x - 0.5, FACE.y - 0.5 - y, s * 3, side ? "front" : "right"));
      quads.push([pic, side ? [FACE.x - 1, FACE.y - 2.5, s * (FACE.z + 0.06)] : [FACE.x + 0.06, FACE.y - 2.5, s * (FACE.z - 1.5)], side ? (left ? "back" : "front") : "right"]);
    }
    return [name, (b) => quads.forEach(([pic, at, face]) => P.decal(b, pic, at, face, { glow: 0.14 }))];
  }));
  // Martwa leży twarzą do widza, a boków głowy nie widać, więc krzyżyki są w całości z przodu.
  const CROSS = ["k.k", ".k.", "k.k"], cross = P.picture(3, 3, (x, y) => inks[CROSS[y][x]] || plume(FACE.x - 0.5, FACE.y - 1.5 - y, FACE.z / 2, "right"));
  eyes.ko = (b) => { for (const s of [1, -1]) P.decal(b, cross, [FACE.x + 0.06, FACE.y - 2.5, s * FACE.z / 2], "right", { glow: 0.14 }); };

  // gwiazdka z prostokątów: [środek, środek, szerokość, wysokość]
  const STAR = [[0, 2.5, 1, 1], [0, 1.5, 3, 1], [0, 0.5, 7, 1], [0, -0.5, 5, 1], [-1.5, -1.5, 2, 1], [1.5, -1.5, 2, 1], [-2.5, -2.5, 1, 1], [2.5, -2.5, 1, 1]];
  // odznaka pilotki na piersi
  const badge = P.skin(STAR.map(([z, y, w, h]) => [11, 13.4 + y - h / 2, z - w / 2, 12.3, 13.4 + y + h / 2, z + w / 2]),
    (x, y, z, id) => [GOLD, id === "top" ? 0.95 : y > 13 ? 0.72 : 0.52], { glow: 0.25 });
  // skrzydło złożone na boku: bark z przodu, lotki schodkami do tyłu; tip = same lotki, uginają się przy machaniu
  const WING = [[-5, 16.4, 8.6, 2.6, 18.4, 10], [-6.4, 12.6, 8.6, 4, 16.6, 10.2], [-5.4, 10.8, 8.6, 2.6, 12.8, 10]];
  const QUILLS = [[-13, 13, 8.9, -6.2, 15.4, 9.9], [-11.6, 11, 9, -5.2, 13.2, 10.1], [-9.6, 9, 8.9, -1.6, 11.2, 9.9]];
  const HIP = [-0.6, 9.4, 3.8], THIGH = 4.6, SHANK = 5.4, NECK = 7;  // biodro, długości nogi i szyi
  const wing = P.skin([...WING, ...QUILLS], wingCoat), wingL = P.skin(mirror([...WING, ...QUILLS]), wingCoat);
  const part = (s, boxes) => ({ ...s, boxes });                     // ta sama skóra, tylko niektóre pudełka
  const feather = P.skin([[-0.9, 0, -1.7, 0.9, 9, 1.7], [-0.8, 9, -1.1, 0.8, 10.4, 1.1]], fanCoat);
  // pióra ogona rozchodzą się w wachlarz: [obrót na bok, w tył, długość]
  const FAN = [[0, 0, 1.08], [0.3, 0.1, 1], [-0.3, 0.1, 1], [0.62, 0.24, 0.84], [-0.62, 0.24, 0.84]];
  const fan = (b) => {
    const m = b.m, root = new THREE.Vector3(-10.4, 16.4, 0), e = new THREE.Euler(), q = new THREE.Quaternion();
    for (const [side, back, long] of FAN) {
      b.transform(m.clone().multiply(new THREE.Matrix4().compose(root, q.setFromEuler(e.set(side, 0, back)), new THREE.Vector3(1, long, 1))));
      P.build(b, feather, [0, 0, 0]);
    }
    b.transform(m);
  };
  const thigh = P.skin([[-1, -THIGH - 0.4, -1, 1, 1, 1]], legCoat), shank = P.skin([[-1, -SHANK, -1, 1, 0.4, 1]], legCoat);
  const foot = P.skin([[-1.2, 0.2, -1.1, 1.1, 2, 1.1], [0.4, 0, -0.8, 5.6, 1.2, 0.8], [0, 0.05, 1, 4.2, 1.15, 2.5], [0, 0.05, -2.5, 4.2, 1.15, -1], [-3.2, 0, -0.7, -0.8, 1.1, 0.7]], legCoat);
  const trunk = P.skin([...heap([[6.4, 8.2, -7, 5, 5.6, 2.4], [8.2, 10.4, -9.6, 8, 8, 3.4], [10.4, 17, -11.6, 10, 9.4, 4], [17, 19.4, -11, 7.6, 7.8, 3.4], [19.4, 21, -9.6, 2.4, 5.6, 2.4]]),
    [9.4, 10.8, -4.8, 11.4, 16, 4.8], [-13, 13, -4.2, -11, 18.6, 4.2]], plume, { glow: 0.14 });
  const HEN = {
    body: { at: [-1, 13, 0], skins: [badge], draw: round([trunk], [-1, 13.6, 0], [12, 7.6, 9.6], { k: 0.88, ao: (x, y) => y < 8.4 ? 0.7 : 1 }) },
    tail: { at: [-10, 17, 0], parent: "body", draw: fan },
    collar: { at: [4.6, 19, 0], parent: "body", skins: [P.skin(heap([[17.6, 20.4, -0.8, 10.2, 5.7, 2]]), collarCoat)] },

    wingR: { at: [1, 17.8, 9], parent: "body", skins: [part(wing, WING)] }, tipR: { at: [-4, 13, 10], parent: "wingR", skins: [part(wing, QUILLS)] },
    wingL: { at: [1, 17.8, -9], parent: "body", skins: [part(wingL, mirror(WING))] }, tipL: { at: [-4, 13, -10], parent: "wingL", skins: [part(wingL, mirror(QUILLS))] },
    neck: { at: [0, 0, 0], skins: [P.skin([[-3.3, 0, -3.8, 3.3, NECK + 2, 3.8]], (x, y, z, id) => plume(x, y + 14, z, id), { glow: 0.14 })] },
    head: { at: [5.6, 22.6, 0], skins: [
      P.skin([[2.5, 21, -5, 10.5, 28.5, 5], [1.5, 22, -4, 2.6, 28, 4], [3, 28.4, -4, 9.6, 29.5, 4]], face, { glow: 0.14 }),
      P.skin([[10.4, 23.2, -1.9, 13.4, 25.8, 1.9], [13.2, 23.2, -1.2, 15.2, 25, 1.2]], beakCoat)] },
    eyes: { at: [5.6, 22.6, 0], parent: "head", looks: eyes },
    jaw: { at: [10.4, 23.4, 0], parent: "head", skins: [P.skin([[10.2, 21.9, -1.5, 13.8, 23.3, 1.5]], beakCoat)] },
    wattle: { at: [11, 22.4, 0], parent: "head", skins: [P.skin(both([[10, 18.4, 0.3, 12, 22.4, 2.3]]), plain(RED, 0.5))] },
    comb: { at: [6.2, 29.2, 0], parent: "head", skins: [
      P.skin([[2.6, 28.8, -1.1, 10.8, 30.6, 1.1], [3, 30.4, -1.1, 4.8, 32, 1.1], [5.6, 30.4, -1.1, 7.8, 33.2, 1.1], [8.6, 30.4, -1.1, 10.6, 32.2, 1.1]], combCoat)] },
  };
  for (const s of ["R", "L"]) for (const [name, skin] of [["thigh", thigh], ["shank", shank], ["foot", foot]]) HEN[name + s] = { at: [0, 0, 0], skins: [skin] };
  const star = P.skin(STAR.map(([x, y, w, h]) => [x - w / 2, y - h / 2, -0.8, x + w / 2, y + h / 2, 0.8]), (x, y) => [GOLD, y > 1 ? 0.75 : 0.55], { glow: 0.7 });
  HEN.stars = { at: [0, 0, 0] };
  for (let i = 0; i < 3; i++) HEN["star" + i] = { at: [0, 0, 0], parent: "stars", skins: [star] };

  // Jajko: całe, a po upadku dwie skorupki i żółtko w białku
  const eggCoat = (x, y, z, id) => [SHELL, id === "top" ? 1 : id === "bottom" ? 0.1 : 0.42 + smoothstep(1, 8, y) * 0.5];
  const ZIG = [[-4.4, 1.8, -2.6], [-1.6, 3, -3.6], [1.2, 1.6, -3.2]];      // zęby pękniętej skorupki
  const egg = (boxes) => P.skin(boxes, eggCoat, { glow: 0.2 });
  const EGG = {
    whole: { at: [0, 6, 0], draw: round([
      egg(heap([[0, 1.6, -3.2, 3.2, 3.2, 1.4], [1.6, 7.6, -4.8, 4.8, 4.8, 2], [7.6, 10.4, -3.8, 3.8, 3.8, 1.6], [10.4, 12, -2.2, 2.2, 2.2, 1]]))], [0, 5.4, 0], [5, 6.4, 5], { k: 0.8 }) },
    white: { at: [0, 0, 0], skins: [P.skin(heap([[0, 0.9, -10, 10, 7.4, 4]]), plain(SHELL, 0.8), { glow: 0.3 })] },
    yolk: { at: [0, 0.8, 0], skins: [P.skin(heap([[0.8, 3, -4, 4, 4, 1.6], [3, 4, -2.4, 2.4, 2.4, 1]]), plain(YOLK, 0.6), { glow: 0.3 })] },
    halfA: { at: [0, 0, 0], skins: [egg([...heap([[0, 1.6, -3.2, 3.2, 3.2, 1.4], [1.6, 4, -4.6, 4.6, 4.6, 1.8]]), ...ZIG.map(([x, h, z]) => [x, 4, z, x + 2.6, 4 + h, -z])])] },
    halfB: { at: [0, 0, 0], skins: [egg([...heap([[3, 5.6, -3.8, 3.8, 3.8, 1.6], [5.6, 7.2, -2.2, 2.2, 2.2, 1]]), ...ZIG.map(([x, h, z]) => [x * 0.8, 3 - h, z, x * 0.8 + 2.2, 3, -z])])] },
  };

  // ==========================================================================
  //  Żaba w hełmie
  // ==========================================================================
  const REACH = 160, BEAD = 10, LINKS = REACH / BEAD;              // język: najdłuższy zasięg i z ilu ogniw się składa
  const LICK = { from: 3.2, low: 8, high: 14.4 };                    // skąd wychodzi i na jakiej wysokości boli (zasady gry, w pikselach tekstury)
  // kilka ciemnych plam na grzbiecie [x, y, z, promień], reszta gładka
  const SPOTS = [[-11, 12, 5, 3.4], [-6, 14.4, -5, 3], [-12.6, 6, -7, 2.6], [-6, 18, 2.4, 2.4], [-2, 19.6, -9, 2.2], [-9, 8, 12, 2.8], [-1, 17, 11, 1.9]];
  const spotted = (x, y, z) => SPOTS.some(([a, b, c, r]) => Math.hypot(x - a, y - b, z - c) < r);
  const skin = (x, y, z, id) => id === "bottom" ? [GREEN, 0.05] : [GREEN, (id === "top" ? 0.9 : 0.52 + smoothstep(2, 18, y) * 0.22) - (spotted(x, y, z) ? 0.32 : 0)];
  const fatCoat = (x, y, z, id) => id !== "top" && y < 6 && x > -6 ? [BELLY, id === "bottom" ? 0.1 : 0.6] : skin(x, y, z, id);
  // nad ustami ciemna kreska, której koniec idzie w górę: uśmiech
  const lipCoat = (x, y, z, id) => id === "bottom" ? [MOUTH, 0.5] : id !== "top" && (y < 12.1 && x > -5 || y < 13.1 && y > 11 && x > -6.4 && x < -4.6) ? [GREEN, 0.02] : skin(x, y, z, id);
  const jawCoat = (x, y, z, id) => id === "top" ? [MOUTH, 0.7] : [BELLY, id === "bottom" ? 0.2 : 0.8];
  const sacCoat = (x, y, z, id) => [BELLY, id === "top" ? 0.99 : id === "bottom" ? 0.4 : 0.66 + smoothstep(4, 10, y) * 0.32 - (Math.floor(z + 40) % 5 === 0 ? 0.14 : 0)];
  const webCoat = (x, y, z, id) => [GREEN, id === "top" ? 0.99 : 0.7];
  const ballCoat = (x, y, z, id) => {
    if (id !== "right") return [EYE, id === "top" ? 0.9 : 0.7];
    return Math.abs(z) < 2.1 && y > -3 && y < 2 ? (y > 0 && z > 0.9 ? [SHINE, 1] : [INK, 0.2]) : [EYE, 0.95];
  };
  // ogniwa języka: biały grzbiet i prawie czarny spód odcinają go od różowej mgławicy tak samo jak od skały; pręga co kilka pikseli
  const rope = (x, y, z, id) => [TONGUE, id === "top" ? 0.99 : id === "bottom" ? 0.02 : y > 13 ? 0.99 : y > 12 ? 0.8 : y < 9 ? 0.02 : (Math.floor(x + 40) % 5 === 0 ? 0.32 : 0.6)];
  // Lepki koniec dotyka kury pierwszy, więc jest najjaśniejszy: biały w różowe plamki (o; rzędy od góry, czubek po prawej).
  // Od równie jasnych pierścieni planety odcina go ciemny spód, szew przy ogniwach i różowe czoło.
  const SPLOTCH = ["..........", "..oo...o..", "..oo.oo...", ".....oo.oo", "...o....oo"];
  const pad = (x, y, z, id) => {
    if (id === "bottom" || y < 9) return [STICKY, 0.02];
    if (id === "right") return [STICKY, 0.5];
    if (id === "left" || x < 1 - BEAD) return [STICKY, 0.3];
    return [STICKY, id !== "top" && SPLOTCH[Math.floor(LICK.high - y)][Math.floor(x + BEAD)] === "o" ? 0.7 : 0.99];
  };

  // Kołnierz: ośmiokąt z ośmiu belek, z tyłu za głową, z przodu pod brodą (TILT)
  const TILT = -0.6, RIM = { x: 15, z: 13.8, cut: 5, wide: 3 }, bar = (x0, z0, x1, z1, h) => [Math.min(x0, x1), -h, Math.min(z0, z1), Math.max(x0, x1), h, Math.max(z0, z1)];
  const RING = [1, -1].flatMap((a) => [bar(a * (RIM.x - RIM.wide), RIM.cut - RIM.z, a * RIM.x, RIM.z - RIM.cut, 1.7), bar(RIM.cut - RIM.x, a * (RIM.z - RIM.wide), RIM.x - RIM.cut, a * RIM.z, 1.7),
    ...[1, -1].map((b) => bar(a * (RIM.x - RIM.cut - 0.4), b * (RIM.z - RIM.cut - 0.4), a * (RIM.x - 2), b * (RIM.z - 2), 1.6))]);
  const BOLTS = [[-7, 13.4], [0, 13.4], [7, 13.4], [-7, -13.4], [0, -13.4], [7, -13.4], [14.6, -5], [14.6, 5]].map(([x, z]) => [x - 0.9, -0.9, z - 0.9, x + 0.9, 0.9, z + 0.9]);
  const eyeSkin = P.skin([[-3.9, -3.4, -3, 3.9, 3.4, 3], [-3, -3.4, -3.9, 3, 3.4, 3.9]], ballCoat, { glow: 0.12 });
  const lidSkin = P.skin([[-4.4, -2, -4.4, 4.4, 0, 4.4]], (x, y, z, id) => [GREEN, id === "top" ? 0.95 : 0.66]), socket = P.skin([[-4.6, -3.4, -4.3, -1.6, 3.6, 4.3]], (x, y, z, id) => [GREEN, 0.6]);
  const linkSkin = P.skin([[-BEAD, LICK.low, -3.4, 0, LICK.high, 3.4]], rope, { glow: 0.6 }), padSkin = P.skin([[-BEAD, LICK.low, -5, 0, LICK.high, 5]], pad, { glow: 0.8 });
  const HAUNCH = [[-13.4, 0.4, 10, -2, 7.4, 14.8], [-12.2, 7, 10, -4, 10, 14]];
  const SOLE = [[-9, 0, 11, 2, 1.8, 15], [1.8, 0, 10.4, 5, 1.3, 12], [1.8, 0, 12.6, 5.6, 1.3, 14.2], [1.8, 0, 14.6, 4.6, 1.3, 15.6]];
  const ARM = [[1.6, 0.6, 9, 6, 8, 13], [2, 0, 8.4, 7.4, 1.5, 10], [2, 0, 10.4, 8.4, 1.5, 12], [2, 0, 12.4, 7.4, 1.5, 14]];
  const limb = P.skin(HAUNCH, skin), limbL = P.skin(mirror(HAUNCH), skin), sole = P.skin(SOLE, webCoat), soleL = P.skin(mirror(SOLE), webCoat);
  const arm = P.skin(ARM, skin), armL = P.skin(mirror(ARM), skin);
  const rump = P.skin(heap([[0.4, 2.4, -12, 6, 10, 3], [2.4, 7, -14.6, 7, 12, 4], [7, 11, -14.6, -3, 12, 4], [11, 14.6, -13, -4, 10.4, 4]]), fatCoat);
  const skull = P.skin(heap([[11, 17.6, -8, 11.6, 11.2, 4], [17.6, 20, -6.4, 9, 9.8, 4]]), lipCoat);
  const EYES_AT = [3.6, 22.6, 6.9];
  const FROG = {
    turn: { at: [0, 0, 0] }, seat: { at: [0, 0, 0] },                // turn: tułów z głową; seat: łapy, które stoją, gdy tułów się obraca
    rump: { at: [-5, 0, 0], parent: "turn", draw: round([rump], [-4, 7, 0], [11, 8, 12], { ao: (x, y) => y < 1 ? 0.6 : 1 }) },
    legR: { at: [-7, 1, 12], parent: "seat", skins: [limb, sole] }, legL: { at: [-7, 1, -12], parent: "seat", skins: [limbL, soleL] },
    armR: { at: [3, 7, 10], parent: "seat", skins: [arm] }, armL: { at: [3, 7, -10], parent: "seat", skins: [armL] },
    collar: { at: [0, 0, 0], parent: "turn", skins: [P.skin(RING, plain(METAL, 0.62)), P.skin(BOLTS, plain(METAL, 0.05))] },
    gullet: { at: [-5, 11, 0], parent: "turn", skins: [P.skin([[-6, 8, -9, 3, 14.6, 9]], (x, y, z, id) => [MOUTH, id === "right" ? 0.1 : 0.4])] },
    jaw: { at: [-5, 11, 0], parent: "turn", draw: round([P.skin(heap([[7.4, 11, -7, 11.2, 10.8, 4]]), jawCoat)], [1, 10, 0], [10, 6, 11]) },
    sac: { at: [5, 7.4, 0], parent: "turn", draw: round([P.skin(heap([[2.6, 4.4, 1.4, 11.4, 7, 2.6], [4.4, 9.4, -1, 14, 10, 4], [9.4, 11.2, 1, 12, 7.6, 3]]), sacCoat)], [5, 7, 0], [9, 4.6, 10]) },
    skull: { at: [-5, 11, 0], parent: "turn", draw: round([skull], [2, 12, 0], [10, 8, 11], { k: 0.8 }) },
  };
  for (const [s, k] of [["R", 1], ["L", -1]]) {
    const at = [EYES_AT[0], EYES_AT[1], EYES_AT[2] * k]; FROG["eye" + s] = { at, parent: "skull" };
    FROG["ball" + s] = { at, parent: "eye" + s }; FROG["lid" + s] = { at: [at[0], at[1] + 4.4, at[2]], parent: "ball" + s };      // powieka obraca się razem z okiem
  }
  // skóry wspólne dla obu oczu i ogniw są opisane wokół zera, więc rysuje się je z przesunięciem do osi części
  const placed = (s) => (b) => { const m = b.m; b.transform(new THREE.Matrix4()); P.build(b, s, [0, 0, 0]); b.transform(m); };
  for (const s of ["R", "L"]) { FROG["eye" + s].draw = placed(socket); FROG["ball" + s].draw = placed(eyeSkin); FROG["lid" + s].draw = placed(lidSkin); }
  for (let i = 0; i < LINKS; i++) FROG["link" + i] = { at: [0, 0, 0], skins: [i ? linkSkin : padSkin] };
  for (const cast of [HEN, EGG, FROG]) lean(cast);

  // ---------- szkło ----------
  // Kula z każdej strony wygląda tak samo, więc hełm to jeden kwadrat zwrócony do widza: jasny brzeg, dwa błyski i prawie nic w środku.
  // Brzeg kończy się na kołnierzu, a jego przednia część (szybka) przesuwa się w górę, gdy żaba strzela.
  const BALL = { x: 2.4, y: 17, r: 16.5, size: 20, pull: 0.5 };      // środek i promień w pikselach żaby, pół boku kwadratu, o ile klocka bliżej widza
  const EDGE = [-0.8, 2.86], VISOR = [-0.8, 0.42], RAISED = 1.3;     // kąty od przodu żaby w górę (rad): gdzie jest brzeg, gdzie szybka i o ile się podnosi
  const BOWL_VERTEX = `
uniform vec4 uBowl[ 4 ];                                             // środek x, y; dokąd patrzy żaba (1 / -1); szybka 0..1
varying vec2 vAt, vHow;
void main() {
  vec4 bowl = uBowl[ int( position.z + 0.5 ) ], mv = viewMatrix * vec4( bowl.xy, 0.0, 1.0 );
  float k = 1.0 - ${BALL.pull.toFixed(2)} / length( mv.xyz );
  mv.xyz *= k; mv.xy += position.xy * k * ${(BALL.size / N).toFixed(4)};
  vAt = position.xy * ${BALL.size.toFixed(1)}; vHow = bowl.zw;
  gl_Position = projectionMatrix * mv;
}`, BOWL_FRAGMENT = `
varying vec2 vAt, vHow;
void main() {
  vec2 c = floor( vAt ) + 0.5;
  float r = length( c ) - ${BALL.r.toFixed(1)}, a = atan( c.y, c.x * vHow.x ), light = dot( normalize( c ), vec2( -0.5, 0.86 ) );
  if ( r > 1.0 || a < ${EDGE[0].toFixed(2)} || a > ${EDGE[1].toFixed(2)} ) discard;
  float b = a - vHow.y * ${RAISED.toFixed(2)}, open = step( 0.02, vHow.y );
  bool visor = b > ${VISOR[0].toFixed(2)} && b < ${VISOR[1].toFixed(2)}, hole = open > 0.5 && a < ${VISOR[1].toFixed(2)};
  float v = r > 0.0 ? ( open > 0.5 && visor ? 0.95 : 0.0 ) : r > -1.0 ? ( hole ? 0.0 : 0.6 + 0.3 * light ) : r > -3.0 ? ( hole ? 0.05 : 0.2 ) : 0.05;
  float turn = atan( c.y, c.x );                                     // błysk jest zawsze od strony słońca
  if ( r > -4.6 && r < -2.0 && turn > 2.02 && turn < 2.4 ) v = 1.0;
  if ( r > -4.0 && r < -2.0 && turn > 2.54 && turn < 2.66 ) v = 1.0;
  if ( v <= 0.0 ) discard;
  gl_FragColor = vec4( mix( vec3( 0.72, 0.95, 1.0 ), vec3( 1.0 ), step( 0.7, v ) ), v );
}`;
  function bowls(env, n) {
    const g = env.own(new THREE.BufferGeometry()), at = [], idx = [];
    for (let i = 0; i < n; i++) { at.push(-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i); const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(idx);
    const list = [0, 1, 2, 3].map(() => new THREE.Vector4()), uniforms = { uBowl: { value: list } };
    const mat = env.own(new THREE.ShaderMaterial({ uniforms, vertexShader: BOWL_VERTEX, fragmentShader: BOWL_FRAGMENT, transparent: true, depthWrite: false }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = "foes glass"; mesh.frustumCulled = false; mesh.renderOrder = 4; env.scene.add(mesh);
    return list;
  }
  P.pack();

  // ==========================================================================
  //  Ruch kury
  // ==========================================================================
  const YAW = 0.5;                                                  // tak bardzo tułów jest obrócony do widza (rad)
  // Dwa kroki na cykl. Stopa stoi przez STANCE cyklu i przez ten czas nie rusza się względem ziemi; tak samo głowa.
  const CYCLE = 56, STANCE = 0.19, REACH_FOOT = CYCLE * STANCE / 2, STEP_AT = [0, 0.5], HOLD = STANCE * 2, SPAN = CYCLE * STANCE, NOD = 3.8;
  const ACTS = [["look", 2.7], ["peck", 3], ["shake", 1.3], ["look", 2.3], ["scratch", 3.2]];
  const PECK = { from: 0.45, bout: 1.15, hit: 0.25, low: 0.11 }, RAKE = 0.55;      // rytm w sekundach: seria trzech uderzeń co bout, dziób jest na dole w chwili low; RAKE = jedno drapnięcie
  const GLANCES = [[0.95, 0.05], [0.05, 0.28], [0.05, -0.08], [0.7, -0.34], [0.2, 0.1], [0.5, 0]];      // kolejne spojrzenia: obrót i przechylenie głowy

  VX.add("hero", (env) => {
    const { mesh, mat, dolls: [hen] } = P.troupe(env, [HEN], { name: "hero" });
    const EGGS = 2, { mesh: nest, dolls: shells } = P.troupe(env, new Array(EGGS).fill(EGG), { name: "hero egg" });      // zanim zniknie jedno, przychodzi najwyżej jeszcze jedno trafienie
    const BROKEN = ["white", "yolk", "halfA", "halfB"], stars = [hen.star0, hen.star1, hen.star2];
    const FEATHER = { g: -0.0014, drag: 0.93, bounce: 0.05, from: 1, grow: 0, fade: 0.8, spin: 0.11, tumble: true };
    const TUFT = ["#ffffff", "#eef0fa", "#c9d0e6"].map((c) => VX.dye(c)), CHIP = VX.dye("#f4f5fb"), SAND = VX.dye("#e2cfcd");
    const rnd = VX.rng(47), spread = (v) => (rnd() * 2 - 1) * v;
    const squash = new Spring(4.4, 0.34), kick = new Spring(4.4, 0.36), bounce = new Spring(5, 0.22), tailLag = new Spring(3, 0.26), combLag = new Spring(4.6, 0.2);
    const me = new VX.rig.Actor(env, { yaw: YAW, acts: ACTS, moved: settle });
    const vent = { back: 0.38, up: 0.3 };
    let phase = 0, pitch = 0, headYaw = 0.45, headTilt = 0, headPitch = 0, airT = 0, flap = 0, wingUp = 0, beat = 0, tailSway = 0, combSway = 0;
    let low = -1;                                                   // jak bardzo się schyla pod sufitem; -1 = jeszcze nie wiadomo
    const [base, top, hip, toe, knee, dir, free] = Array.from({ length: 7 }, () => new THREE.Vector3());
    const UP = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0), Z = new THREE.Vector3(0, 0, 1), qFoot = new THREE.Quaternion(), qLeg = new THREE.Quaternion();
    const BODY = HEN.body.at, HEAD = HEN.head.at, COLLAR = HEN.collar.at[0] - BODY[0], LEGS = [["thighR", "shankR", "footR", 1], ["thighL", "shankL", "footL", -1]];
    // głowa kury leżącej na grzbiecie: twarzą do widza (osobno dla obu kierunków)
    const LYING = [1, -1].map((near) => {
      const x = new THREE.Vector3(0.45, 0.2, 0.87 * near).normalize(), y = new THREE.Vector3(0.88, 0, -0.45 * near);
      y.addScaledVector(x, -y.dot(x)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    });

    function settle(x, y) { tailLag.set(y * N + BODY[1]); combLag.set(y * N + BODY[1]); }

    // kość od punktu a do punktu b; długość spoczynkowa long
    function span(bone, from, a, b, long) {
      dir.copy(b).sub(a); const len = Math.max(0.5, dir.length());
      bone.position.copy(a); bone.scale.y = len / long; bone.quaternion.setFromUnitVectors(from, dir.divideScalar(len));
    }
    // Noga i: stopa w (x, z), pochylona o tilt, a jej najniższy punkt (koniec palców albo pięta) na wysokości y; loose (0..1) odrywa ją do punktu
    // (fx, fy, fz) w układzie tułowia. Kolano zgina się do tyłu.
    function plant(i, x, y, z, tilt, loose, fx, fy, fz) {
      const [a, b, c, side] = LEGS[i];
      hip.set(HIP[0] - BODY[0], HIP[1] - BODY[1], side * HIP[2]).applyMatrix4(hen.body.matrix);
      toe.set(x, y + Math.sin(Math.abs(tilt)) * (tilt < 0 ? 5.6 : 3.2), z); qFoot.setFromAxisAngle(Z, tilt);
      if (loose > 0) {
        toe.lerp(free.set(fx - BODY[0], fy - BODY[1], fz).applyMatrix4(hen.body.matrix), loose);
        qFoot.slerp(qLeg.setFromAxisAngle(Z, tilt).premultiply(hen.body.quaternion), loose);
      }
      hen[c].position.copy(toe); hen[c].quaternion.copy(qFoot);
      toe.add(free.set(0, 1.2, 0).applyQuaternion(qFoot));
      dir.copy(toe).sub(hip); const far = dir.length(), bend = Math.sqrt(Math.max(0, THIGH * THIGH - far * far / 4)) * 0.9;
      knee.copy(hip).lerp(toe, 0.48); dir.divideScalar(Math.max(1, far)); knee.x += dir.y * bend; knee.y -= dir.x * bend;
      span(hen[a], DOWN, hip, knee, THIGH); span(hen[b], DOWN, knee, toe, SHANK);
    }

    // ---------- jajka i pióra ----------
    const eggs = shells.map((doll) => ({ doll, t: -1, broke: 0, x: 0, y: 0, lastX: 0, lastY: 0, vx: 0, vy: 0, way: 1 })); let next = 0;
    const solid = (x, y) => x < 0.2 || x > env.world.cols - 0.2 || env.parts.fx.solid(x, y, 0);
    // Wypada z tyłu. Gdy trafienie nie odpycha kury (spadła z mapy), jajko samo odlatuje na wolną stronę, żeby nie rozbiło się w niej.
    function lay() {
      const w = env.world, h = w.hero, egg = eggs[next++ % EGGS], x = w.x(h.x + h.w / 2), y = w.y(h.y + h.h) + 0.22, pushed = h.knockT > 0; let way = h.facing > 0 ? -1 : 1;
      if (solid(x + way * (pushed ? 0.3 : 1), y + 0.1)) way = -way;
      egg.t = 0; egg.broke = 0; egg.way = way;
      egg.x = egg.lastX = solid(x + way * 0.3, y + 0.1) ? x : x + way * 0.3; egg.y = egg.lastY = y;
      egg.vx = way * (pushed ? 0.012 : 0.038); egg.vy = 0.085;
    }
    function roll(egg) {
      egg.lastX = egg.x; egg.lastY = egg.y; egg.t++;
      if (egg.broke) { if (++egg.broke > 94) egg.t = -1; return; }
      egg.vy -= 0.011; egg.x += solid(egg.x + egg.vx * 8, egg.y + 0.1) ? 0 : egg.vx; egg.y += egg.vy;
      if (egg.vy < 0 && solid(egg.x, egg.y)) {
        egg.y = Math.floor(egg.y) + 1; egg.broke = 1;
        for (let i = 0; i < 6; i++) env.parts.fx.spawn(VX.bits.CRUMB, egg.x + spread(0.08), egg.y + 0.12, spread(0.08),
          spread(0.035), 0.03 + rnd() * 0.04, 0.01 + spread(0.02), 0.03 + rnd() * 0.03, 40 + rnd() * 14, CHIP, 0.2);
      } else if (egg.y < -5) egg.t = -1;
    }
    function molt(n, force, up = 0.55) {
      const w = env.world, h = w.hero, x = w.x(h.x + h.w / 2), y = w.y(h.y + h.h);
      for (let i = 0; i < n; i++) {
        const a = rnd() * TAU, u = Math.cos(a), v = Math.sin(a);
        env.parts.fx.spawn(FEATHER, x + u * 0.26, y + up + v * 0.2, 0.22 + rnd() * 0.2,
          u * force * (0.5 + rnd() * 0.5), (0.3 + v * 0.7) * force * 0.8 + 0.012, 0.006 + spread(0.012),
          0.1 + rnd() * 0.07, 60 + rnd() * 40, TUFT[Math.floor(rnd() * 3)], 0.35, 0.22);
      }
    }
    // pod pazurami wzbija się pył, a spod dzioba wyskakuje ziarenko
    let strokes = -1;
    function dust() {
      const { act, actT, doing, near } = me, since = actT - PECK.from; let no = -1;
      if (act > 0.5 && doing === "scratch") no = Math.floor(actT / RAKE - 0.55);
      if (act > 0.5 && doing === "peck") no = Math.floor(since / PECK.bout) * 3 + Math.min(2, Math.floor((since % PECK.bout - PECK.low) / PECK.hit));
      if (no > strokes) {
        const { x, y } = env.hero, { fx } = env.parts;
        if (doing === "peck") fx.spawn(VX.bits.CRUMB, x + near * 0.44, y + 0.06, 0.3, near * spread(0.02), 0.05 + rnd() * 0.02, 0.012, 0.045, 34, SAND);
        else for (let i = 0; i < 4; i++) fx.spawn(VX.bits.DUST, x - near * 0.08, y + 0.05, 0.2 + spread(0.14),
          -near * (0.02 + rnd() * 0.04), 0.004 + rnd() * 0.014, spread(0.01), 0.07 + rnd() * 0.06, 26 + rnd() * 16, SAND);
      }
      strokes = no;
    }
    function showEggs() {
      let any = false;
      for (const { doll, t, broke, x, y, lastX, lastY, way } of eggs) {
        const on = t >= 0; doll.root.visible = on; doll.show("whole", on && !broke);
        for (const part of BROKEN) doll.show(part, on && !!broke);
        if (!on) { doll.root.scale.setScalar(0); continue; }
        any = true;
        const u = broke ? broke - 1 + env.step : 0, gone = 1 - smoothstep(66, 94, u), pop = smoothstep(0, 9, u);
        doll.root.scale.setScalar(PX * (broke ? gone : smoothstep(-2, 5, t))); doll.root.position.set(lerp(lastX, x, env.step), lerp(lastY, y, env.step), 0.06 + 0.2 * smoothstep(0, 14, t));
        doll.whole.rotation.z = -way * t * 0.09;
        if (!broke) continue;
        doll.white.scale.set(0.3 + 0.7 * pop, 1, 0.3 + 0.7 * pop); doll.yolk.scale.set(0.8 + 0.2 * pop, 1 + pulse(u, 2, 16) * 0.5, 0.8 + 0.2 * pop);
        doll.halfA.position.set(-way * 7 * pop, 0.4 + 1.7 * pop + pulse(u, 0, 10) * 2, -3 * pop); doll.halfA.rotation.z = way * 0.6 * pop;
        doll.halfB.position.set(way * 8 * pop, 3.2 * pop + pulse(u, 0, 14) * 6, 2 * pop); doll.halfB.rotation.z = -way * 1.3 * pop;
      }
      nest.visible = any;
    }

    // Nowa próba: zwykła poza i żadnych jajek, także gdy kura stoi już na starcie, bo właśnie spadła z mapy. Bez drawn = false
    // Actor uznałby, że nic się nie zmieniło.
    function rest() {
      me.drawn = false; me.reset();
      phase = pitch = headTilt = headPitch = airT = flap = wingUp = tailSway = combSway = 0; headYaw = 0.45; low = -1; next = 0;
      squash.set(0); kick.set(0); bounce.set(0); for (const e of eggs) e.t = -1;
      me.light(mat);
    }

    let gaze = "";
    const look = (name) => { if (name !== gaze) { gaze = name; hen.look("eyes", name); } };

    const act = (name) => me.doing === name ? me.act : 0;
    function update(dt) {
      const t = VX.clock.t, world = env.world, h = world.hero;
      me.step(dt);
      const { near, side, s, spin, dead, ground, crouch, fall, hurtT, kickT, joyT, deadT, actT, runT } = me;
      if (me.started) phase = STANCE * 0.5;                          // rusza z prawej nogi, która już stoi
      phase = (phase + Math.abs(me.dx) * N / CYCLE + me.push * dt * 1.2) % 1;
      if (me.turned && ground) squash.v -= 2;
      hen.root.rotation.y = me.angle;
      const c = Math.cos(me.angle), n = Math.sin(me.angle);         // świat (1, 0, 0) w układzie kury: (c, 0, n)

      const looking = act("look"), pecking = act("peck") * smoothstep(0, 0.4, actT) * (1 - smoothstep(2.5, 2.95, actT));
      const shaking = act("shake"), scratching = act("scratch") * (1 - smoothstep(2.7, 3.2, actT));
      const bow = dead ? 0 : clamp((1.5 - VX.rig.room(world, env.hero.y, env.hero.x - 0.4, env.hero.x + 0.4, 0.7)) / 0.4, 0, 1);
      low = low < 0 ? bow : approach(low, bow, 16, dt);

      // ---------- tułów ----------
      const g = phase * TAU, walk = me.walk * (1 - me.air), calm = 1 - walk, flip = me.flip;
      const rise = me.air * Math.max(0, -fall), drop = me.air * Math.max(0, fall), ouch = 1 - smoothstep(0.3, 0.5, hurtT);
      const breath = Math.sin(t * 2.6) * calm * (1 - flip), shiver = Math.sin(actT * 46) * shaking * smoothstep(0.1, 0.3, actT) * (1 - smoothstep(0.9, 1.25, actT));
      const nestle = me.duck * Math.sin(t * 15) * (1 - smoothstep(0.1, 0.7, kickT));
      squash.to(0, dt); kick.to(0, dt);
      const push = curb(kick.x, 1.2), hop = pulse(joyT, 0, 0.26) + pulse(joyT, 0.26, 0.48) * 0.6;
      pitch = approach(pitch, rise * 0.24 - drop * 0.1 + ouch * 0.3 - pecking * 0.4 - scratching * 0.24 - me.push * 0.14 + me.duck * 0.05, 16, dt);
      const tall = clamp(1 + squash.x + breath * 0.016 - me.duck * 0.08, 0.62, 1.4), wide = (1 + shaking * 0.05 + me.duck * 0.04) / Math.sqrt(tall);
      const bob = walk * -1.1 * Math.cos(2 * (g - STANCE * Math.PI)) + me.push * Math.sin(g * 2) * 0.4;
      hen.body.scale.set(wide, tall, wide);
      hen.body.rotation.set(-near * Math.PI * flip + shiver * 0.13 + nestle * 0.05 + walk * 0.05 * Math.sin(g - STANCE * Math.PI), 0, (pitch + push * -0.2) * (1 - flip));
      const sunk = Math.max(me.duck * 4.2, low * 3);                // siada; pod niskim sufitem skrada się na ugiętych nogach
      const high = BODY[1] + (tall - 1) * 7 + bob - sunk + Math.max(0, push) * 2.4 + spin + hop * 5 * (1 - low);
      hen.body.position.set(BODY[0] + push * 1.2 - me.push * 1.4 - flip * 3, lerp(high, 9.2 * tall, flip), 0);
      hen.body.updateMatrix();

      // ---------- skrzydła ----------
      beat += dt * lerp(9, 13, clamp(drop * 1.4, 0, 1)) * TAU;
      // Machanie widać z boku tylko wtedy, gdy skrzydła idą ponad grzbiet. W górę bije szeroko, w spadaniu trzyma je wysoko i trzepocze.
      const joy = joyT < 0.9 ? 1 : 0, panic = Math.max(rise, ouch * 0.8, joy, Math.max(0, push) * 0.2);
      airT = ground || dead ? 0 : airT + dt; const flying = airT > 0.07 || airT > 0 && h.vy < 0 ? 1 : panic;      // z progu niższego niż jej łapy nie wzlatuje
      flap = approach(flap, flying, flying > flap ? 50 : 14, dt); wingUp = approach(wingUp, lerp(2.5, 1.95, panic) * flying + me.duck * 0.12 + shaking * 0.3, flying > flap ? 50 : 26, dt);
      const swing = flap * lerp(0.3, 0.95, panic) * (1 - 0.75 * low);
      const open = lerp(wingUp * (1 - 0.6 * low) + Math.sin(beat) * swing + Math.abs(shiver) * 0.2, 1.5, flip), curl = lerp(Math.cos(beat) * swing * 0.6, 0.05, flip);
      const reach = 1 + 0.8 * flap * (1 - 0.7 * low), sweep = 0.3 * flap;
      hen.wingR.rotation.set(-open, sweep, 0); hen.wingL.rotation.set(open, -sweep, 0); hen.tipR.rotation.x = -curl; hen.tipL.rotation.x = curl;
      hen.wingR.scale.set(1 + 0.15 * flap, reach, 1); hen.wingL.scale.copy(hen.wingR.scale);

      // ---------- głowa ----------
      // q = część kroku: do HOLD głowa stoi w miejscu, potem dogania tułów i wyprzedza go
      const q = phase * 2 % 1, nod = walk * near * s * (q < HOLD ? NOD - SPAN * q / HOLD : NOD - SPAN * (1 - smoothstep(0, 1, (q - HOLD) / (1 - HOLD))));
      // dziobie seriami: trzy szybkie uderzenia, potem głowa na chwilę w górę i od nowa
      const bout = Math.max(0, actT - PECK.from) % PECK.bout, strikes = PECK.hit * 3, chew = pecking * pulse(bout, strikes, PECK.bout);
      const peck = bout < strikes ? pecking * pulse(bout % PECK.hit, 0.02, PECK.low * 2 - 0.02) : 0;
      const glance = GLANCES[Math.floor(actT / 0.45) % GLANCES.length];
      headYaw = approach(headYaw, looking > 0.5 ? glance[0] : 0.45, 30, dt);
      headTilt = approach(headTilt, looking > 0.5 ? glance[1] : 0, 26, dt);
      headPitch = approach(headPitch, ouch * 0.35 + drop * 0.12 - pecking * 0.74 + chew * 0.3 - scratching * 0.45 + me.duck * 0.12, 18, dt);
      base.set(4.6 - BODY[0], 16 - BODY[1], 0).applyMatrix4(hen.body.matrix);
      top.set(HEAD[0] - BODY[0] - me.duck, HEAD[1] - BODY[1] - low * 5 - me.duck * 2.6 - scratching * 3, 0).applyMatrix4(hen.body.matrix);
      top.x += nod * c * near; top.z += nod * n * near; top.y -= bob * 0.8;
      if (pecking > 0) top.lerp(free.set(8.3, 10.8 - peck * 3.6 + chew * 3.4, 0), smoothstep(0, 1, pecking));      // na dole uderzenia dziób dotyka ziemi
      if (flip > 0) top.lerp(free.set(13, 5.2, 0), flip);
      hen.head.position.copy(top);
      hen.head.rotation.set(headTilt * s + shiver * 0.35, -headYaw * s + near * spin * 0.4, pitch * 0.4 + headPitch);
      if (flip > 0) hen.head.quaternion.slerp(LYING[near > 0 ? 0 : 1], flip);
      top.lerp(base, 0.1); span(hen.neck, UP, base, top, NECK);
      const y = env.hero.y * N + hen.body.position.y;
      tailLag.to(y, dt); combLag.to(y, dt);                         // co się kołysze, dogania ruch, ale nie szarpie się w jednej klatce
      tailSway = approach(tailSway, curb(tailLag.lag * 0.05, 0.5), 24, dt); combSway = approach(combSway, curb(combLag.lag * 0.05, 0.36), 24, dt);
      hen.tail.rotation.set(0, 0, lerp(0.42 + breath * 0.02 + tailSway - push * 0.5 - me.duck * 0.24 + walk * 0.08 * Math.sin(2 * g), 1.5, flip)); hen.tail.scale.z = 1 + 0.3 * flap + 0.15 * me.duck;

      hen.comb.rotation.x = Math.sin(t * 17) * 0.05 * walk + shiver * 0.5; hen.comb.rotation.z = combSway * 0.8; hen.comb.scale.y = 1 - 0.35 * low;
      hen.wattle.rotation.z = combSway * 1.6 - hen.head.rotation.z * 0.8 * (1 - flip) + peck * 0.5; hen.wattle.rotation.x = shiver * 0.9; hen.wattle.scale.y = 1 - 0.4 * pecking;
      const cluck = smoothstep(0.4, 0.6, runT) * walk * 0.12, call = Math.max(ouch * 0.6, drop * 0.45, joy * (0.3 + 0.3 * Math.sin(t * 24)), Math.max(0, push) * 0.4, flip * 0.4);
      hen.jaw.rotation.z = -Math.max(call, cluck * (0.5 + 0.5 * Math.sin(g * 2)), chew * (0.2 + 0.2 * Math.sin(t * 30)));
      hen.collar.rotation.z = -0.24 - pecking * 0.8; hen.collar.position.set(COLLAR + nod * 0.45 + pecking * 2, HEN.collar.at[1] - BODY[1] - pecking * 2.6, 0);      // obroża jeździ po szyi za głową

      // ---------- nogi ----------
      const way = h.vx * near < 0 ? -near : side;
      for (let i = 0; i < 2; i++) {
        const zSide = i ? -1 : 1, u0 = (phase - STEP_AT[i] + 1) % 1, gait = Math.max(walk, me.push * 0.5);
        let step = 0, lift = 0, tilt = 0;
        if (u0 < STANCE) step = REACH_FOOT * (1 - 2 * u0 / STANCE);
        else {                                                      // w powietrzu palce najpierw zwisają, potem się unoszą, a na końcu stopa staje płasko
          const u = (u0 - STANCE) / (1 - STANCE);
          step = REACH_FOOT * (smoothstep(0, 1, u) * 2 - 1); lift = Math.sqrt(Math.sin(Math.PI * u)) * 3.2;
          tilt = -0.9 * Math.sin(Math.PI * Math.min(1, u * 1.5)) + 0.4 * smoothstep(0.6, 0.85, u) * (1 - smoothstep(0.85, 1, u));
        }
        const shuffle = spin * Math.max(0, Math.sin(side * 4 + i * 2.6)) * 2.4 + hop * 5, d = step * gait * way;
        // drapie: raz jedna noga, raz druga; do przodu wolno, do tyłu szybko
        const rake = scratching * ((Math.floor(actT / RAKE) >> 1 & 1) === i ? 1 : 0), r = actT % RAKE / RAKE, out = r < 0.45;
        const claw = rake * (out ? smoothstep(0, 0.45, r) * 5 : 5 - 9 * smoothstep(0.45, 0.75, r) + 4 * smoothstep(0.8, 1, r));
        const raise = rake * (out ? 1.6 : 0) * Math.sin(Math.PI * Math.min(1, r / 0.45));
        const kickUp = Math.sin(t * 22 + i * Math.PI) * drop * 1.6, twitch = (pulse(deadT, FLIP + 0.15, FLIP + 0.32) + pulse(deadT, FLIP + 0.42, FLIP + 0.56) * 0.6) * Math.sin(t * 34 + i * 2);
        plant(i, 0.4 + d * c + claw, lift * gait + shuffle + raise, zSide * 3.8 + d * n, tilt * gait - rake * (out ? 0.5 : 0), Math.max(me.air, flip),
          lerp(-0.6 - rise * 3.4 + drop * 1.4 + kickUp, 1 + twitch * 1.6, flip), lerp(1.2 - rise * 1.6 + drop * 0.6, -1.8 + i, flip), zSide * lerp(3.8 + drop * 1.2, 4.6, flip));
      }

      // ---------- oczy, gwiazdki, miejsce w świecie ----------
      look(deadT > 0.3 ? "ko" : hurtT < 0.45 || kickT < 0.16 || (shaking > 0.4 && actT < 1) ? "squeeze"
        : dead || (!ground && h.vy > 9) ? "wide" : joyT < 1.1 ? "happy" : me.blink ? "shut" : crouch ? "half" : "open");
      me.light(mat); me.place(hen.root);
      // w kratce żaby kura staje bliżej widza: obie są w płaszczyźnie gry i ginęłaby w jej brzuchu
      let front = 0;
      for (const f of env.world.foes) front = Math.max(front, (1 - smoothstep(0.5, 1.1, Math.abs(env.world.x(f.x + TILE / 2) - env.hero.x)))
        * (1 - smoothstep(0.8, 1.6, Math.abs(env.world.y(f.y + TILE) - env.hero.y))));
      hen.root.position.z = 0.45 * front;
      if (deadT > FLIP && deadT - dt <= FLIP) squash.v -= 4;
      hen.show("stars", deadT > FLIP);
      if (deadT > FLIP) {                                           // krążą nad głową, która leży twarzą do widza
        hen.stars.position.set(16, 17 + Math.sin(t * 3) * 0.6, 0);
        for (let i = 0; i < 3; i++) {
          const a = t * 4 + i / 3 * TAU;
          stars[i].position.set(Math.cos(a) * 9, Math.sin(a * 2), Math.sin(a) * 8); stars[i].rotation.set(0, -me.angle, Math.sin(t * 5 + i * 2) * 0.3);
        }
      }
      showEggs();
    }

    return {
      vent, head: { ahead: 0.16, up: 1.16 }, reset: rest,
      on(type, data) {
        me.on(type);
        if (type === "jump") { squash.v += 2.6; beat = -0.2; }        // pierwszy zamach idzie w górę
        if (type === "land") { const hard = clamp(data.vy / 13, 0.1, 1); squash.v -= hard * 6.4; if (hard > 0.5) molt(2, 0.03, 0.4); }
        if (type === "fart") { kick.v += 26; molt(2, 0.03, 0.3); }
        if (type === "hurt") { squash.v += 1.6; lay(); molt(9, 0.075); }
        if (type === "death") molt(3, 0.05);
      },
      tick() { for (const e of eggs) if (e.t >= 0) roll(e); dust(); },
      update,
    };
  }, "space");

  // ==========================================================================
  //  Ruch żab
  // ==========================================================================
  VX.add("foes", (env) => {
    const foes = env.world.foes, { mesh, dolls } = P.troupe(env, foes.map(() => FROG), { name: "foes" });
    const glass = bowls(env, foes.length);
    const last = foes.map(() => ({ phase: 0, was: 0, long: 0, before: 0, eye: 0, tip: 0 })), ropes = dolls.map((d) => Array.from({ length: LINKS }, (_, k) => d["link" + k]));

    // faza i język z poprzedniego i z tego kroku gry; klatka pokazuje chwilę pomiędzy nimi
    function read(fresh) {
      const now = env.world.foes;                                   // po nowym starcie to inna tablica
      for (let i = 0; i < last.length && i < now.length; i++) {
        const f = now[i], m = last[i];
        m.was = fresh ? f.phase : m.phase; m.before = fresh ? f.tongue : m.long; m.phase = f.phase; m.long = f.tongue;
      }
    }

    return {
      dolls,
      reset() { read(true); },
      tick() { read(false); },
      update(dt) {
        const t = VX.clock.t, { world, step } = env;
        for (let i = 0; i < dolls.length; i++) {
          const f = world.foes[i], frog = dolls[i], m = last[i];
          if (!f) continue;
          const p = (lerp(m.was, m.phase, step) % 120 + 120) % 120, long = lerp(m.before, m.long, step) / TILE * N, dirX = f.dir > 0 ? 1 : -1;
          const x = world.x(f.x + TILE / 2), y = world.y(f.y + TILE);
          // ---------- co robi w tej chwili cyklu: 0-40 strzela, 40-60 zwija, 60-120 odpoczywa i się szykuje ----------
          const out = p < 60, swell = out ? 1 - smoothstep(0, 5, p) : smoothstep(86, 114, p), gape = out ? 1 - smoothstep(55, 61, p) : smoothstep(107, 118, p);
          const lift = p < 62 ? 1 : p < 90 ? 1 - smoothstep(64, 74, p) : smoothstep(96, 110, p), aim = out ? 1 : Math.max(1 - smoothstep(64, 84, p), smoothstep(90, 106, p)), gulp = pulse(p, 61, 80);
          const pump = (0.5 + 0.5 * Math.sin(t * 7 + i * 2)) * (1 - swell) * (out ? 0 : 1), jolt = out ? pulse(p, 0, 12) : 0;

          frog.root.position.set(x, y, 0); frog.root.rotation.y = dirX > 0 ? 0 : Math.PI;
          const yaw = -dirX * lerp(0.62, 0.16, aim); frog.turn.rotation.y = yaw; frog.seat.rotation.y = -dirX * 0.39;
          frog.rump.scale.set(1 - gulp * 0.02, 1 + 0.02 * Math.sin(t * 2.2 + i) + swell * 0.05 - jolt * 0.06, 1 + swell * 0.03 + jolt * 0.04);
          frog.collar.position.set(0, 11.8, 0); frog.collar.rotation.z = TILT;
          frog.skull.rotation.z = gape * 0.36 - gulp * 0.05; frog.jaw.rotation.z = -gape * 0.2;
          frog.sac.scale.setScalar(lerp(0.74 + pump * 0.07 + gulp * 0.24, 1.16, swell)); frog.sac.position.y = FROG.sac.at[1] - swell * 0.6;
          // ---------- oczy: patrzą na kurę, mrugają, a przy połykaniu chowają się w głowie ----------
          const dx = env.hero.x - x, dy = env.hero.y + 0.6 - (y + EYES_AT[1] * PX), near = Math.abs(dx) < 9;
          const want = -dirX * (near ? clamp(Math.atan2(1.6, dx * dirX), 0.75, 2.2) : 1 + 0.4 * Math.sin(t * 0.7 + i)), turn = clamp(want - yaw, -1.5, 1.5);
          m.eye = approach(m.eye, turn, 9, dt); m.tip = approach(m.tip, near ? clamp(Math.atan2(dy, Math.abs(dx) + 0.6), -0.3, 0.3) : 0, 9, dt);
          const b = (t + i * 1.31) % 3.7, blink = Math.max(b < 0.16 ? Math.sin(b / 0.16 * Math.PI) : 0, gulp > 0.25 ? 1 : 0), strain = out ? 1 - smoothstep(40, 60, p) : smoothstep(94, 108, p);
          for (let k = 0; k < 2; k++) {
            const r = k === 0, eye = r ? frog.eyeR : frog.eyeL, ball = r ? frog.ballR : frog.ballL, lid = r ? frog.lidR : frog.lidL;
            eye.position.y = EYES_AT[1] - FROG.skull.at[1] - gulp * 3.4; ball.rotation.set(0, m.eye, m.tip * (1 - blink), "YZX"); lid.scale.y = lerp(0.55 + strain * 1.35, 3.9, blink);
          }
          // ---------- język: ogniwa wysuwają się z pyska końcem naprzód; ostatnie jest ucięte przy pysku ----------
          for (let k = 0; k < LINKS; k++) {
            const link = ropes[i][k], tip = long - k * BEAD, part = clamp(tip / BEAD, 0, 1);
            link.scale.set(part, part > 0 ? 1 : 0, part > 0 ? 1 : 0); link.position.set(LICK.from + Math.max(0, tip), 0, 0);
          }
          glass[i].set(x + dirX * BALL.x * PX, y + BALL.y * PX, dirX, lift);
        }
      },
    };
  }, "space");
})();
