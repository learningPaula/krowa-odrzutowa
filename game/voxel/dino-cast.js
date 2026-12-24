// ==========================================================================
//  Kraina 7, Podróż w Czasie: Dinozaury: krowa na dinozaurze, drapieżniki i lawa.
//
//  Kompozycja: jedna duża, okrągła zielona bryła (dinozaur z wielką głową), nad nią mała czarno-biała krowa, a między nimi jeden
//  kolorowy akcent: łowicki pasiak. Fioletowe znaczy "wróg", a na pomarańczowo świeci tylko lawa.
//  Co ma zostać w pamięci:
//    1. krowa trzyma wodze i podskakuje w siodle, a dinozaur drepcze na dwóch krótkich nogach z wielkimi stopami;
//    2. dinozaur to kumpel: węszy, drapie się nogą po szyi jak pies, w niskim przejściu krowa się do niego przytula, a po ↓ oboje się wstydzą;
//    3. drapieżnik to nastroszona fioletowa kura z zębami: hamuje z poślizgiem, aż leci kurz, i kłapie na krowę;
//    4. lawa stoi w czarnym, popękanym bazalcie, powoli płynie i puszcza bąble.
//
//  Miary jak w puppet.js: piksele tekstury, x do przodu, y w górę, z na prawą stronę; y = 0 to ziemia.
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, { clamp, lerp, smoothstep, approach, hash, noise } = VX, { mirror, both, heap, Spring, curb, pulse, FLIP } = VX.rig;
  const P = VX.puppet("dinoCast", "dino");

  // ---------- kolory, od cienia do światła ----------
  const GREEN = ["#0d4a48", "#12695e", "#1a8f74", "#2db88a", "#58d8a0", "#96efb8", "#d0fbd2"];      // jadeit: odcina się od żółtej zieleni dżungli
  const CREAM = ["#b98a55", "#d9b27a", "#f0d6a0", "#fbecc6", "#fffae6"];
  const APRICOT = ["#a8521c", "#cf7228", "#ec943c", "#fab45c", "#ffd690"];
  const INK = ["#17121f", "#2c2438", "#3f3550"], SHINE = ["#ffffff"], BLUSH = ["#e8788a", "#f79aa4"], MOUTH = ["#4a1024", "#7c2038", "#c04a5c", "#f08a90"];
  const FUR = VX.tex.RAMP.white, HOOF = ["#1b1618", "#2a2224", "#3b3032", "#51433f"], GOLD = ["#8a4000", "#c46c00", "#f09c00", "#ffbc1a", "#ffdb4d", "#fff0a8"];
  const LEATHER = ["#4a1a1c", "#6e2624", "#94382e", "#b8553c"];
  // łowicki pasiak: paski w poprzek grzbietu
  const STRIPES = { r: ["#8a1626", "#b8202f", "#d93a3c", "#ee6a58"], y: ["#c98a10", "#f2b824", "#ffd95a", "#ffeb9a"], b: ["#1c3a86", "#2a56b4", "#4478d6", "#7aa6ee"],
    w: ["#c9b8a0", "#ece0c8", "#fbf5e6", "#ffffff"], p: ["#7c2268", "#a83488", "#ce56a8", "#e88cc6"] };

  // ---------- bryły ----------
  // bryła z warstw jak heap, ale taniej, z jednym schodkiem na narożu: dla drapieżników, bo są zawsze daleko od kamery, i dla szyi, której prawie nie widać
  const cross = (layers) => layers.flatMap(([y0, y1, x0, x1, z, k]) => [[x0 + k, y0, -z, x1 - k, y1, z], [x0, y0, k - z, x1, y1, z - k]]);
  // rura wzdłuż x ze ściętymi krawędziami
  const tube = (x0, x1, y0, y1, z, k) => [[x0, y0 + k, -z, x1, y1 - k, z], [x0 + k * 0.4, y0, k - z, x1 - k * 0.4, y1, z - k]];
  const plain = (ramp, v) => (x, y, z, id) => [ramp, id === "top" ? v + 0.2 : id === "bottom" ? v - 0.25 : v];
  const blot = (x, y, z, size) => noise(x / size + z * 0.7 / size + 40, y / size - z * 0.6 / size + 40, 31) - 0.5;      // plamy ciągłe przez krawędzie
  // Skóry jednej części oświetlone jak okrągła bryła: normalne ścian odchylają się od środka c elipsoidy o promieniach r, więc schodki nie robią
  // prążków. Ściana zwrócona ku środkowi (spód płytki na grzbiecie) odchyla się tylko na boki, bo inaczej świeciłaby jak wierzch.
  const ROUND = 0.6;                                               // 0 = płaskie ściany, 1 = gładka kula
  const round = (skins, c, r) => (b) => {
    const { pos, nor, m: { elements: m } } = b, from = b.n; for (const s of skins) P.build(b, s, [0, 0, 0]);
    for (let i = from * 3; i < b.n * 3; i += 3) {
      let x = (pos[i] - m[12] - c[0]) / r[0], y = (pos[i + 1] - m[13] - c[1]) / r[1], z = (pos[i + 2] - m[14] - c[2]) / r[2]; const l = ROUND / (Math.sqrt(x * x + y * y + z * z) || 1);
      const own = 1 - ROUND - Math.min(0, x * nor[i] + y * nor[i + 1] + z * nor[i + 2]) * l;
      x = x * l + nor[i] * own; y = y * l + nor[i + 1] * own; z = z * l + nor[i + 2] * own; const q = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      nor[i] = x * q; nor[i + 1] = y * q; nor[i + 2] = z * q;
    }
  };
  const inks = { k: [INK, 0.2], h: [SHINE, 1, 1], w: [SHINE, 1], l: [INK, 0.1], b: [BLUSH, 0.5] };

  // ==========================================================================
  //  Dinozaur
  // ==========================================================================
  const HIP = [-10, 12], NECK = [0, 15], SKULL = [2, 19], JAW = [2.6, 17], RUMP = [-16, 11.4], SHOULDER = [1.6, 13.4, 6.8];

  // Skóra: zielona, jaśniejsza ku górze, z morelowymi plamami w trzech grupach; od brody aż pod ogon kremowy brzuch w poprzeczne fałdy
  const SPOTS = [[-0.8, 14.4, 8.6, 2.2, 1.9, 2.4], [1.6, 17.6, 6, 1.3, 1.2, 2], [-19.4, 12.4, 5.8, 2, 1.7, 2], [-23, 10.6, 5, 1.2, 1.1, 2], [-27, 11.4, 4.4, 1.5, 1.2, 1.6]];
  const spotted = (list, x, y, z) => {
    const a = Math.abs(z), rough = blot(x, y, z, 2.2) * 0.7;
    return list.some(([p, q, r, u, v, w]) => ((x - p) / u) ** 2 + ((y - q) / v) ** 2 + ((a - r) / w) ** 2 + rough < 1);
  };
  const scaly = (x, y, z) => hash(Math.floor(x), Math.floor(y), Math.floor(z), 5) < 0.05 && blot(x, y, z, 7) > 0 ? 0.12 : 0;
  const green = (x, y, z, id, v) => [GREEN, clamp(v + (id === "top" ? 0.2 : id === "bottom" ? -0.24 : 0) + blot(x, y, z, 6) * 0.16 - scaly(x, y, z), 0, 1)];
  const fold = (y, z, id) => [CREAM, (id === "bottom" ? 0.35 : 0.8) - (((Math.floor(y) % 3) + 3) % 3 === 0 ? 0.22 : 0) - (Math.abs(z) > 4.4 ? 0.1 : 0)];
  const hide = (x, y, z, id) => {
    const front = id === "right" && Math.abs(z) < 5.6 && y < 18, under = y < (x < -14 ? 8.6 - (x + 14) * 0.06 : 6.2 + Math.max(0, x + 4) * 1.5);
    if (front || under || id === "bottom") return fold(y, z, id);
    if (id !== "right" && id !== "left" && spotted(SPOTS, x, y, z)) return [APRICOT, (id === "top" ? 0.85 : 0.62) + blot(x, y, z, 2) * 0.3];
    return green(x, y, z, id, 0.38 + smoothstep(4, 19, y) * 0.26);
  };
  const FACE_SPOTS = [[-0.6, 26.6, 6.6, 1.9, 1.7, 3], [1.8, 23, 6.6, 1.1, 1, 3]];
  const skull = (x, y, z, id) => {
    if (id === "bottom") return [MOUTH, x > 5 ? 0.3 : 0];
    if (id === "right" && x > 12 && Math.abs(z) > 2 && Math.abs(z) < 4 && y > 20.2 && y < 21.8) return [GREEN, 0.02];      // nozdrza
    if (id !== "right" && x > 7.6 && x < 9.4 && y < 23.6) return [LEATHER, id === "top" ? 0.8 : 0.5];                       // uzda
    if (x > 3 && y < 17.6 + Math.max(0, 5.6 - x) * 0.9) return [GREEN, 0.06];                                              // linia uśmiechu; kącik idzie w górę
    if (id !== "right" && spotted(FACE_SPOTS, x, y, z)) return [APRICOT, id === "top" ? 0.85 : 0.62];
    return green(x, y, z, id, 0.46 + smoothstep(16, 29, y) * 0.2);
  };
  const chin = (x, y, z, id) => id === "top" ? [MOUTH, 0.35] : y > 16.2 ? [CREAM, 0.95] : fold(y, z * 0.5, id);
  // płytki grzebienia od czoła po ogon: każda z dwóch stopni, odchylona do tyłu
  const fin = (x, y, l, h, z = 0.9) => [[x, y - 1.6, -z, x + l, y + h * 0.5, z], [x - 0.6, y + h * 0.4, -z * 0.8, x + l * 0.55, y + h, z * 0.8]];
  const plate = (x, y, z, id) => [APRICOT, id === "top" ? 0.85 : id === "bottom" ? 0.1 : id === "left" ? 0.25 : 0.5];
  const claw = plain(CREAM, 0.75), limb = (x, y, z, id) => green(x, y, z, id, 0.5);
  const cloth = (x, y, z, id) => {
    const v = (id === "top" ? 0.8 : 0.55) - (Math.floor(y + z) % 2 ? 0.1 : 0);
    return y < 11 && id !== "top" ? [STRIPES.w, Math.floor(x) % 2 ? 0.7 : 0.2] : [STRIPES["rrywbbwyrrpw"[clamp(Math.floor(x + 16), 0, 11)]], v];      // u dołu frędzle
  };
  const bellCoat = (x, y, z, id) => [GOLD, id === "top" ? 0.7 : y < 7.4 ? (id === "right" ? 0.5 : 0.35) : z * z < 0.5 ? 0.95 : 0.65];

  // Oko zawija się przez krawędź głowy: kolumny 0-2 są na jej boku, 3-6 z przodu. To prawe; lewe jest jego lustrem.
  // k = czerń, h = błysk, w = białko, l = kreska, b = rumieniec; kropka = skóra
  const EYES = {
    open:    [".wwwww.", "wwwkkkw", "wwwkhkw", "wwwkkkw", ".wwkkw."],
    half:    [".......", "lllllll", "wwwkhkw", "wwwkkkw", ".wwwww."],
    shut:    [".......", ".......", "l.....l", ".lllll.", "......."],
    happy:   [".......", "..lll..", ".l...l.", "l.....l", "......."],
    squeeze: ["l......", ".ll....", "...ll..", ".ll....", "l......"],
    wide:    [".wwwww.", "wwwwwww", "wwwkwww", "wwwwwww", ".wwwww."],
    shy:     ["....ll.", ".wwwwll", "wwwwkkw", "wwwwkkw", "bbbwwbb"],
    down:    [".......", "lllllll", "wwwwwww", "wwwkhkw", ".wwkkw."],
    ko:      ["lwwwwwl", "wllwllw", "wwwlwww", "wllwllw", "lwwwwwl"],
  };
  const BROW = { x: 9, y: 28.6, z: 6.6 };                          // przednia krawędź głowy i góra oczu
  const eyes = Object.fromEntries(Object.entries(EYES).map(([name, map]) => {
    const quads = [];
    for (const s of [1, -1]) for (const side of [true, false]) {
      const w = side ? 3 : 4, col = (x) => side ? (s > 0 ? x : 2 - x) : s > 0 ? 6 - x : 3 + x;
      // z przodu patrzy się na ścianę od strony widza: prawe oko (z > 0) jest wtedy po lewej
      const pic = P.picture(w, 5, (x, y) => inks[map[y][side ? col(x) : s > 0 ? 3 + x : 6 - x]] || skull(side ? 7 : BROW.x - 0.5, BROW.y - 0.5 - y, s * 4, side ? "front" : "right"));
      quads.push([pic, side ? [BROW.x - 1.5, BROW.y - 2.5, s * (BROW.z + 0.06)] : [BROW.x + 0.06, BROW.y - 2.5, s * (BROW.z - 2)], side ? (s > 0 ? "front" : "back") : "right"]);
    }
    return [name, (b) => quads.forEach(([pic, at, face]) => P.decal(b, pic, at, face, { glow: 0.1 }))];
  }));

  const ARM = [[0.2, 9.4, 6, 3.6, 15, 9.4], [1.2, 8.2, 6.4, 6, 11, 9.2]], TALONS = [[5.8, 8.4, 6.6, 7.4, 9.8, 7.6], [5.8, 8.4, 8, 7.4, 9.8, 9]];
  // Noga: udo jak pałka kurczaka, wielkie i okrągłe, wystaje z boku tułowia. Udo i łydka są wyrzeźbione prosto dla stojącego dinozaura
  // (THIGH_AT i SHIN_AT = dokąd wtedy idą od swojego stawu), więc skośne robią się dopiero w ruchu.
  const THIGH_AT = [4.6, -4.6], SHIN_AT = [-5, -2.4], THIGH = Math.hypot(...THIGH_AT), SHIN = Math.hypot(...SHIN_AT);
  const thighBox = heap([[-7.4, -5.6, -1.4, 6.4, 2.8, 1.4], [-5.6, -3, -4.6, 7.4, 3.6, 1.8], [-3, 0.8, -5.6, 6.6, 4, 2.2], [0.8, 3, -4.6, 4.4, 3.4, 2]]);
  const foot = [[-3.4, 0, -3, 5, 3, 3], [-2.4, 2.8, -2.4, 2.4, 4.4, 2.4], [4.6, 0, -3.8, 7.6, 2.2, -1.5], [4.6, 0, -1, 8.4, 2.4, 1], [4.6, 0, 1.5, 7.6, 2.2, 3.8]];
  const nails = [[7.4, 0.1, -3.2, 8.8, 1.3, -2.1], [8.2, 0.1, -0.6, 9.6, 1.4, 0.6], [7.4, 0.1, 2.1, 8.8, 1.3, 3.2]];
  const THIGH_SPOTS = [[-1.4, -0.8, 4, 2.2, 1.7, 2], [2.8, -2.8, 3.6, 1.2, 1.1, 2]];
  const thighCoat = (x, y, z, id) => id !== "right" && id !== "left" && spotted(THIGH_SPOTS, x, y, z) ? [APRICOT, 0.62] : green(x, y, z, id, 0.58 + y * 0.03);
  const at0 = [0, 0, 0];
  const DINO = {
    all: { at: at0 },
    body: { at: [...HIP, 0], parent: "all", draw: round([P.skin(heap([
      [3.4, 6, -14.5, -1, 6, 3], [6, 9.6, -17, 2.4, 8, 3], [9.6, 14.6, -18, 3.4, 8.6, 3], [14.6, 17.2, -17, 2.8, 7.4, 3], [17.2, 18.6, -15, 1, 5, 2]]), hide)],
      [-7.5, 11, 0], [11, 8, 9]) },
    blanket: { at: [...HIP, 0], parent: "body", skins: [P.skin([[-16, 18, -5.6, -4, 19.2, 5.6], [-16, 16.2, -8, -4, 18.3, 8], [-16, 9.8, -9.2, -4, 16.5, 9.2]], cloth),
      P.skin([[-4.2, 12.2, -9, 1, 14, 9], [0.8, 11.8, -8, 2.9, 13.6, 8], [2.6, 11.4, -6, 3.9, 13.2, 6]], plain(LEATHER, 0.6))] },
    bell: { at: [4, 11.6, 0], parent: "body", skins: [P.skin([[3.6, 7.6, -1.7, 6.8, 11, 1.7], [3.1, 6.4, -2.2, 7.3, 7.8, 2.2]], bellCoat),
      P.skin([[4.6, 5.6, -0.6, 5.8, 6.6, 0.6]], plain(HOOF, 0.4))] },
    neck: { at: [...NECK, 0], parent: "all", draw: round([P.skin(cross([[12, 17, -4.6, 4.6, 6, 1.4], [17, 23, -3.8, 5, 5.4, 1.4]]), hide)], [0, 17, 0], [6, 12, 7]) },
    head: { at: [...SKULL, 0], parent: "all", skins: [
      P.skin([...heap([[17.4, 21, -1.4, 8.4, 5.8, 1.6], [28, 30, -1.8, 8, 5.6, 1.6]]), [-2.6, 20.6, -6.6, 9, 28.4, 6.6],
        ...heap([[16.6, 18.6, 3, 14.4, 5.6, 1.6], [18.6, 22.2, 7, 15, 6.2, 1.4], [22, 23.4, 7, 14.2, 5.2, 1.4]]),
        [11.6, 23, 1.6, 13.8, 24.2, 4.2], [11.6, 23, -4.2, 13.8, 24.2, -1.6]], skull),
      P.skin([...fin(-2.2, 30, 4, 3.8, 1), ...fin(3.1, 30, 3.4, 2.8)], plate),
      P.skin(both([[12.6, 14.8, 3, 14.2, 16.8, 4.4]]), plain(SHINE, 0.9)), P.skin(both([[7.8, 18.4, 6, 9.2, 19.8, 6.7]]), plain(GOLD, 0.7))] },
    eyes: { at: [...SKULL, 0], parent: "head", looks: eyes },
    jaw: { at: [...JAW, 0], parent: "head", skins: [P.skin(heap([[13.4, 16.9, 0.6, 13.2, 5.2, 1.6]]), chin)] },
    armR: { at: SHOULDER, parent: "all", skins: [P.skin(ARM, limb), P.skin(TALONS, claw)] },
    armL: { at: [SHOULDER[0], SHOULDER[1], -SHOULDER[2]], parent: "all", skins: [P.skin(mirror(ARM), limb), P.skin(mirror(TALONS), claw)] },
    tail0: { at: [...RUMP, 0], parent: "all", draw: round([P.skin(tube(-23.4, -14.5, 6.4, 15.8, 5.8, 2), hide), P.skin(fin(-21.8, 15.8, 3.6, 2.8), plate)], [-19, 11, 0], [40, 5, 6]) },
    tail1: { at: [-22.4, 11, 0], parent: "tail0", draw: round([P.skin(tube(-29, -21.6, 7, 14.4, 4.4, 1.6), hide), P.skin(fin(-27.4, 14.4, 3.2, 2.4, 0.8), plate)], [-25, 10.7, 0], [40, 4, 4.4]) },
    tail2: { at: [-28.2, 10.6, 0], parent: "tail1", draw: round([P.skin(tube(-33.4, -27.6, 7.6, 13, 3, 1.1), hide), P.skin(fin(-32, 13, 2.6, 2, 0.7), plate)], [-30, 10.3, 0], [40, 3, 3]) },
    tail3: { at: [-32.8, 10.3, 0], parent: "tail2", skins: [P.skin(tube(-35.4, -32.4, 8.4, 12, 1.8, 0.7), hide)] },
    thighR: { at: at0, parent: "all", draw: round([P.skin(thighBox, thighCoat)], [0, -2, 0], [6, 6, 4]) },
    thighL: { at: at0, parent: "all", draw: round([P.skin(mirror(thighBox), thighCoat)], [0, -2, 0], [6, 6, 4]) },
    shinR: { at: at0, parent: "all", skins: [P.skin([[-6.8, -3.6, -2.2, -1.6, 0.8, 2.2], [-3, -2.6, -2.4, 1.6, 1.8, 2.4]], limb)] },
    shinL: { at: at0, parent: "all", skins: [P.skin([[-6.8, -3.6, -2.2, -1.6, 0.8, 2.2], [-3, -2.6, -2.4, 1.6, 1.8, 2.4]], limb)] },
    footR: { at: at0, parent: "all", skins: [P.skin(foot, limb), P.skin(nails, claw)] },
    footL: { at: at0, parent: "all", skins: [P.skin(foot, limb), P.skin(nails, claw)] },
  };
  // Nogi krowy: jej własne są proste i nie zegną się w siodle, więc ma te. Do tego wodze: po dwa odcinki z każdej strony
  const T = 1.8, UPPER = 6, LOWER = 5.4;
  const fur = (x, y, z, id) => [FUR, (id === "top" ? 0.93 : id === "bottom" ? 0.55 : 0.75) - (hash(Math.floor(x), Math.floor(y / 2), Math.floor(z), 5) < 0.08 ? 0.12 : 0)];
  const hoofCoat = (x, y, z, id) => [HOOF, id === "bottom" ? 0.1 : y > -0.8 ? 0.8 : 0.45];
  const LEG = {
    upper: P.skin([[-T, 0.1 - UPPER - T, -T, T, 1, T]], fur), lower: P.skin([[0.1 - T, -LOWER, 0.1 - T, T - 0.1, T - 0.2, T - 0.1]], fur),
    hoof: P.skin([[-2.1, -2.4, -2.1, 2.5, 0, 2.1]], hoofCoat),
  };
  for (let i = 0; i < 4; i++) for (const part in LEG) DINO[part + i] = { at: at0, skins: [LEG[part]] };
  const strap = P.skin([[-0.5, -6, -0.5, 0.5, 0, 0.5]], plain(LEATHER, 0.6));
  for (const id of ["reinR0", "reinR1", "reinL0", "reinL1"]) DINO[id] = { at: at0, skins: [strap] };
  // Puste kości, które chodzą za krową: na nich siedzi jej część jasnego brzegu (patrz outline). Nazwy po "cow " to jej siatki z hero.js
  const TWINS = { "cow torso": "cow", "cow head": "cow torso", "cow earR": "cow head", "cow earL": "cow head", "cow tail": "cow torso", "cow tuft": "cow tail" };
  DINO.cow = { at: at0 }; for (const id in TWINS) DINO[id] = { at: at0, parent: TWINS[id] };

  // ==========================================================================
  //  Drapieżnik: nastroszona fioletowa kura z zębami. To, co boli, ma szerokość 25,6 piksela (x od -12,8 do 12,8) i jest wysokie na kratkę;
  //  dalej w tył sięgają tylko miękkie pióra ogona.
  // ==========================================================================
  const VIOLET = ["#28134e", "#43237e", "#6137a8", "#8351cc", "#a878e6", "#d2aef8"], LILAC = ["#8d76c4", "#b8a2e2", "#dccaf6", "#f4eaff"];
  const CREST = ["#8e1050", "#cc2470", "#f25498", "#ff94be"], TIP = ["#c88a00", "#f4c21e", "#ffe260", "#fff2a6"], SHANK = ["#7c5c1e", "#ab842c", "#d4ae48", "#f0d47c"];
  const COMBS = 3;
  const plume = (x, y, z, id) => {                                 // pióra w rzędach łusek, spód jaśniejszy
    const row = Math.floor(y / 3), u = Math.floor((id === "right" || id === "left" ? z : x) + (row & 1) * 2 + 40) % 4, k = ((Math.floor(y) % 3) + 3) % 3;
    if (y < 9.6 + Math.max(0, x) * 1.1 && id !== "top") return [LILAC, 0.62 - (k === 0 && u ? 0.3 : 0)];
    return [VIOLET, clamp((id === "top" ? 0.72 : id === "bottom" ? 0.15 : 0.3 + smoothstep(7, 19, y) * 0.24) - (k === 0 && u ? 0.16 : k === 1 && !u ? 0.16 : 0), 0, 1)];
  };
  const quill = (x, y, z, id) => {
    const far = Math.max(0, -10 - x) / 10; if (far > 0.62) return far > 0.78 ? [TIP, id === "top" ? 0.8 : 0.5] : [CREST, 0.5];
    return [VIOLET, (id === "top" ? 0.75 : 0.45) - (Math.abs(z) < 0.5 ? 0.25 : 0)];
  };
  const comb = (x, y, z, id) => y > 31 ? [TIP, id === "top" ? 0.9 : 0.6] : [CREST, (id === "left" ? 0.3 : 0.5) + (y - 26) * 0.05];
  const mask = (x, y, z, id) => {                                  // głowa: ciemna maska, a w niej żółte oko
    if (id === "bottom") return [MOUTH, 0.1];
    if (x > 9 && y > 22 && y < 23.4 && id !== "top" && id !== "right") return [VIOLET, 0];
    if (y < 20.6 && x > 3) return [INK, 0.4];
    return [VIOLET, clamp((id === "top" ? 0.8 : 0.46) - (x < 5 && y > 21.6 && y < 26 && id !== "top" ? 0.3 : 0) + blot(x, y, z, 3) * 0.3, 0, 1)];
  };
  const snapper = (x, y, z, id) => id === "top" ? [MOUTH, 0.5] : [LILAC, id === "bottom" ? 0.2 : 0.6];
  const shank = (x, y, z, id) => [SHANK, (id === "top" ? 0.85 : id === "bottom" ? 0.1 : 0.55) - (Math.floor(y + 30) % 2 && id !== "top" ? 0.15 : 0)];
  const STARE = {
    open:  ["llll.", "yylll", "ykkyy", "ykkyy", ".yyy."],
    angry: ["lll..", ".llll", "yyyll", "ykkyy", ".yyy."],
    wide:  [".yyy.", "yyyyy", "yykyy", "yyyyy", ".yyy."],
    shut:  [".....", ".....", "l...l", ".lll.", "....."],
  };
  const stare = Object.fromEntries(Object.entries(STARE).map(([name, map]) => {
    const of = { y: [TIP, 0.6, 0.6], k: [INK, 0], l: [INK, 0] }, pics = [1, -1].map((s) => P.picture(5, 5, (x, y) => of[map[y][s > 0 ? x : 4 - x]] || mask(2, 23, s * 4, "front")));
    return [name, (b) => pics.forEach((pic, i) => P.decal(b, pic, [2.6, 23.8, i ? -4.66 : 4.66], i ? "back" : "front", { glow: 0.25 }))];
  }));
  const fang = plain(SHINE, 0.9), NAILS = [[2, 7, 6, 3.2, 10, 6.8], [3, 7, 7.2, 4.2, 10, 8]];
  const WING = [[-4, 11, 4.8, 3.6, 15.6, 8], [-1.2, 8.6, 5.6, 2.2, 11.4, 8.4], [-4.6, 7.6, 5.4, -1.4, 11.6, 8.6],
    [-7.8, 8.4, 5.2, -4.8, 12.6, 8.2], [-10.6, 9.8, 5, -8, 13, 7.6], [-8.4, 11.6, 5, -3.6, 14.4, 7.8]];
  const vane = (x, y, z, id) => {                                  // pióra skrzydła: u góry łuski, niżej długie lotki z jasnym czubkiem
    const low = x > -1.4 ? 8.6 : x > -4.7 ? 7.6 : x > -7.9 ? 8.4 : 9.8; if (y > 13 || (y > 11.2 && x > -3.6)) return plume(x, y + 1, z, id === "bottom" ? "front" : id);
    return y < low + 1.4 ? [LILAC, id === "bottom" ? 0.4 : 0.85] : [VIOLET, id === "top" ? 0.5 : Math.abs(((x + 30) % 3.2) - 1.6) < 0.5 ? 0.02 : 0.16];
  };
  const ruff = (x, y, z, id) => {
    const middle = Math.floor((id === "right" || id === "left" ? z : x) + 40) % 3 === 1;
    return [LILAC, id === "top" ? 0.9 : y > (middle ? 16.4 : 17.4) ? 0.75 : middle ? 0.95 : 0.6];
  };
  const HAUNCH_AT = [3.2, -3.4], SHANK_AT = [-3.6, -4.8], HAUNCH = Math.hypot(...HAUNCH_AT), SHANKS = Math.hypot(...SHANK_AT), KNOB = [-3, 10.4, 3.4];
  const claws = [[-2.2, 0, -1.6, 3.4, 1.8, 1.6], [2.8, 0, -3, 6.6, 1.5, -1.6], [2.8, 0, -0.7, 7.4, 1.6, 0.7], [2.8, 0, 1.6, 6.6, 1.5, 3]];
  const tips = [[6.4, 0.1, -2.9, 7.6, 1, -1.8], [7.2, 0.1, -0.5, 8.4, 1.1, 0.5], [6.4, 0.1, 1.8, 7.6, 1, 2.9]];
  const haunch = cross([[-4.8, -2.6, -0.6, 4.4, 2, 1], [-2.6, 1.6, -3, 4.4, 2.7, 1.4]]), RAPTOR = {
    all: { at: at0 },
    body: { at: [-3, 12, 0], parent: "all", draw: round([P.skin([
      ...cross([[7, 9.4, -9, 1.8, 4.4, 2], [9.4, 13.8, -11, 3.4, 5.8, 2.6], [13.8, 16.8, -10, 2.8, 5, 2.4], [16.8, 18.2, -7.6, 0.6, 3.4, 2]]), [-12.8, 11.4, -3, -9.6, 15.6, 3]], plume)],
      [-4, 12.4, 0], [9, 6, 6]) },
    neck: { at: [0.8, 15, 0], parent: "body", draw: round([P.skin(cross([[13, 17, -2.6, 4.2, 4.2, 1.6], [17, 21.4, -2, 4, 3.5, 1.4]]), plume),
      P.skin(cross([[15.4, 18.4, -4.2, 5.6, 5.2, 1.8]]), ruff)], [1, 17, 0], [4, 7, 4]) },
    head: { at: [1.4, 20.4, 0], parent: "neck", skins: [
      P.skin(cross([[19.6, 26, -3.8, 5.4, 4.6, 0.8], [26, 27.4, -3, 4.4, 3.6, 1], [19.6, 23.4, 4.4, 12.2, 3.4, 0.9], [23.2, 24.4, 4.4, 11, 2.6, 0.9]]), mask),
      P.skin(both([[4.6, 18.6, 2.5, 5.8, 20, 3.5], [7, 18.2, 2.5, 8.2, 20, 3.5], [9.6, 18.4, 2.5, 10.8, 20, 3.5]]), fang),
      P.skin([[11.2, 18.4, -1.8, 12.3, 20, -0.8], [11.2, 18.4, 0.8, 12.3, 20, 1.8]], fang),
      P.skin(both([[0, 25.6, 4.2, 5.8, 27, 5.4]]), plain(VIOLET, 0.1))] },
    eyes: { at: [1.4, 20.4, 0], parent: "head", looks: stare },
    jaw: { at: [1.6, 19.4, 0], parent: "head", skins: [P.skin(cross([[16.6, 19.4, 1, 11.2, 3, 0.9]]), snapper),
      P.skin(both([[5.8, 19.2, 1.9, 6.8, 20.4, 2.8], [8.6, 19.2, 1.9, 9.6, 20.4, 2.8]]), fang)] },
    wingR: { at: [0.8, 14.4, 5.2], parent: "body", skins: [P.skin(WING, vane), P.skin(NAILS, claw)] },
    wingL: { at: [0.8, 14.4, -5.2], parent: "body", skins: [P.skin(mirror(WING), vane), P.skin(mirror(NAILS), claw)] },
  };
  for (let i = 0; i < COMBS; i++) {
    const h = [5.4, 6.4, 4.8][i], x = i * 2.2;
    RAPTOR["comb" + i] = { at: [x - 1, 26.6, 0], parent: "head",
      skins: [P.skin([[x - 2.2, 26, -0.8, x + 0.2, 26.6 + h * 0.7, 0.8], [x - 2.8, 26.6 + h * 0.6, -0.6, x - 0.8, 26.6 + h, 0.6]], comb)] };
    RAPTOR["fan" + i] = { at: [-10, 14.4, 0], parent: "body", skins: [P.skin([[-19.4, 13.8, -1.7, -9.4, 15, 1.7], [-20.6, 14, -1, -19.2, 14.8, 1]], quill)] };
  }
  for (const s of ["R", "L"]) {
    RAPTOR["thigh" + s] = { at: at0, parent: "all", skins: [P.skin(s === "R" ? haunch : mirror(haunch), (x, y, z, id) => plume(x, y + 12, z, id))] };
    RAPTOR["shin" + s] = { at: at0, parent: "all", skins: [P.skin([[-4.4, -5.6, -0.9, -2.2, -1.6, 0.9], [-3, -2.4, -1.1, 0.8, 0.6, 1.1]], shank)] };
    RAPTOR["foot" + s] = { at: at0, parent: "all", skins: [P.skin(claws, shank), P.skin(tips, claw)] };
  }

  // ==========================================================================
  //  Lawa: skorupa z bazaltowych słupów
  // ==========================================================================
  const BASALT = ["#140f17", "#221a24", "#332932", "#463a41", "#5e4f53", "#7b6b67"], EMBER = ["#6e160a", "#b8300e", "#ff5a1e", "#ff9a34", "#ffe27a"];
  const BRIM = 30;                                                 // jak wysoko stoi lawa (piksele nad ziemią)
  // Jeden obrazek skały na wszystkie słupy: każdy wycina z niego inne miejsce. Pęknięcia to cienkie, ciągłe linie; żarzą się tylko miejscami
  const side = (u, y) => noise(u * 0.1 + 30, y * 0.075 + 30, 41) > 0.5, torn = (u, y) => side(u, y) !== side(u + 1, y) || side(u, y) !== side(u, y + 1);
  const basalt = (x, y, z, id) => {
    const flat = id === "top" || id === "bottom", u = id === "front" || flat ? x : id === "back" ? x + 50 : z + (id === "left" ? 90 : 130), v = flat ? z + 200 : y;
    if (torn(u, v)) { const hot = noise(u * 0.13 + 9, v * 0.13 + 9, 5); return hot > 0.5 && !flat ? [EMBER, (hot - 0.5) * 2, 0.4 + hot * 0.5] : [BASALT, 0]; }
    return [BASALT, clamp((id === "top" ? 0.84 : 0.26 + y * 0.012) + (noise(u * 0.55 + 50, v * (flat ? 0.55 : 0.1) + 50, 13) - 0.5) * 0.46, 0, 1)];
  };
  const ROCK = 28, rock = P.skin([[0, 0, 0, ROCK, N, ROCK]], basalt);
  // Sadzawka szeroka na dwa klocki. Słupy: x od, do, z od, do, wysokość; w przerwach z przodu lawa się przelewa
  const COLUMNS = [[0, 10, 3, 15, 31], [10.3, 17, 5, 13.4, 24], [25, 30.4, 5, 13, 26], [30.7, 41, 4, 15, 19], [50.4, 55, 5, 13, 21], [55.3, 64, 3, 15, 31],
    [4, 13, 13, 16, 12], [13.6, 18.4, 12, 16, 6], [23.6, 29, 12, 16, 10], [34, 43, 13.4, 16, 7], [49, 54, 12, 16, 12], [57, 62.6, 14, 16, 17],
    [0, 7, -7, 2.7, 28.4], [0, 9, -17, -7.3, 31.6], [57, 64, -7, 2.7, 29.6], [55, 64, -17, -7.3, 31.6],
    [9.3, 21, -19, -14, 31], [21.3, 33, -19, -15, 32], [33.3, 42, -19, -14, 30.6], [42.3, 54.7, -19, -14.6, 32]];
  const POURS = [[17.2, 24.8], [41.2, 50.2]], BLOBS = [[14, 0, 4.4], [31, -5, 3.4], [47, -1, 5]];      // przelewy: od, do; bąble: x, z, promień
  // słupy jednej sadzawki, bez tyłu i spodu, których nikt nie widzi
  function crust(b, flip, seed) {
    const sieve = { quad(p, n, ...rest) { if (n[2] > -0.5 && n[1] > -0.5) b.quad(p, n, ...rest); } }, boxes = [];
    COLUMNS.forEach(([x0, x1, z0, z1, h], i) => {
      const a = flip ? 64 - x1 : x0, c = flip ? 64 - x0 : x1, high = Math.min(32, h - (h > 28 ? 0 : hash(i, seed, 3) * 4));
      const u = Math.floor(hash(i, seed) * (ROCK - (c - a))), v = Math.floor(hash(i, seed, 1) * (ROCK - (z1 - z0)));
      boxes.push([u - a, v - z0, [a, 0, z0, c, high - 1.5, z1]], [u - a, v - z0, [a + 0.8, high - 1.6, z0 + 0.8, c - 0.8, high, z1 - 0.8]]);
    });
    for (const [u, v, [x0, y0, z0, x1, y1, z1]] of boxes) P.build(sieve, { ...rock, boxes: [[x0 + u, y0, z0 + v, x1 + u, y1, z1 + v]] }, [u, 0, v]);
  }
  // cień rzucają za nie dwa pudełka schowane w lawie: to samo na ziemi, a dziesięć razy mniej liczenia
  const shade = (b) => { for (const x of [3, 33]) P.build(b, { ...rock, boxes: [[1, 0, 0, 28, 28, 21]] }, [1 - x, 0, 16]); };
  P.pack();

  // ---------- ruch ----------
  const SIZE = 0.76, SEAT = 19;                                    // wielkość krowy i wysokość siodła
  const TALL = 42.4, SQUAT = N - 0.8;                              // wysokość całości z krową; najniżej, jak się kulą: na jeden wolny klocek
  // Z hero.js: oś tułowia, głowy i przednich nóg krowy. RIDER = gdzie na dinozaurze jest ta pierwsza, gdy krowa siedzi
  const COW = [-4, 14], COW_HEAD = [8, 19], HIPS = [[1.2, 11, 3.2], [1.2, 11, -3.2]], RIDER = -13.6;
  // Bieg: na jeden cykl (dwa kroki) każda stopa stoi przez STANCE jego długości i przez ten czas nie rusza się względem ziemi.
  // Od TAKEOFF obie są w powietrzu. STAND: gdzie stoją kostki, x i pół rozstawu; HAUL: o tyle unosi się biodro nogi w powietrzu.
  const STRIDE = 50, STANCE = 0.26, REACH = STRIDE * STANCE / 2, TAKEOFF = 0.27, LIFT = 3.6, HAUL = 3.2, STAND = [-9.6, 6.6];
  const ACTS = [["look", 2.6], ["sniff", 3], ["chew", 3], ["scratch", 2.6], ["lick", 1.7], ["look", 2.2], ["yawn", 2.4]];
  const SNEEZE = 2.1;                                              // w tej sekundzie węszenia kicha
  // poza to tablica liczb (piksele i radiany): cel jest w `to`, a `now` go goni
  const [DROP, FLAT, LEAN, ROLL, HEADX, HEADY, NOD, LOOK, TILT, GAPE, WAG, CURL, ARMS, SPREAD, SEATED, BACK, HOP, WAVE, OOPS, SIZE_OF] =
    Array.from({ length: 20 }, (_, i) => i);
  const SNIFF = VX.dye("#f4fbff");

  // Kości. bone(): prosta kość w dół, rozciągnięta od punktu do punktu. bend(): noga zgięta w kolanie do przodu; restA, restB to rest() kierunków,
  // w których udo i łydka są wyrzeźbione, a aside odchyla kolano na bok (π: na drugą stronę).
  function joints() {
    const V = () => new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), Z = new THREE.Vector3(0, 0, 1), dir = V(), knee = V(), out = V(), up = V(), flat = V(), m = new THREE.Matrix4();
    function bone(o, from, end, len) {
      const far = Math.max(0.5, dir.copy(end).sub(from).length());
      o.position.copy(from); o.scale.y = far / len; o.quaternion.setFromUnitVectors(DOWN, dir.divideScalar(far));
    }
    // obrót, przy którym oś kości biegnie wzdłuż dir, a jej bok zostaje z boku: nigdy nie przekręca się nagle
    const frame = (q) => { flat.copy(Z).addScaledVector(dir, -dir.z).normalize(); up.crossVectors(flat, dir); return q.setFromRotationMatrix(m.makeBasis(dir, up, flat)); };
    const rest = ([x, y]) => { dir.set(x, y, 0).normalize(); return frame(new THREE.Quaternion()).invert(); };
    const lay = (o, from, end, back) => { dir.copy(end).sub(from).normalize(); o.position.copy(from); frame(o.quaternion).multiply(back); };
    function bend(thigh, shin, hip, ankle, upper, lower, restA, restB, aside = 0) {
      const far = clamp(hip.distanceTo(ankle), 2, upper + lower - 0.2), along = (upper * upper + far * far - lower * lower) / (2 * far);
      knee.copy(ankle).sub(hip).normalize();
      out.set(-knee.y, knee.x, 0).normalize().multiplyScalar(Math.cos(aside)); out.z = Math.sin(aside);
      knee.multiplyScalar(along).add(hip).addScaledVector(out, Math.sqrt(Math.max(0, upper * upper - along * along)));
      lay(thigh, hip, knee, restA); lay(shin, knee, ankle, restB);
    }
    return { bone, bend, rest };
  }

  // Jasny brzeg całej pary, jak od niskiego słońca za nią: bez niego zielony dinozaur i czarne łaty krowy giną w cieniu dżungli. To ich siatki
  // rozdęte, wywrócone na lewą stronę i odsunięte od oka o BEHIND klocków, więc widać tylko to, co wystaje poza obrys obojga; dalej nie, bo
  // przed domem brzeg wszedłby w ścianę. Kreska ma LINE pikseli ekranu, na telefonie tak samo jak na iPadzie, ale nie mniej i nie więcej pikseli tekstury niż w RIM.
  const LINE = 1.3, RIM = [0.5, 1.2], BEHIND = 0.35, THIN = /^(rein|eyes)/;
  function outline(env, mesh, twins) {
    const at = [], out = [], bone = [], index = [], V = () => new THREE.Vector3(), p = [V(), V(), V(), V()], u = V(), v = V(), n = V(), m = V(), { bones } = mesh.skeleton;
    // boneOf(numer rogu) = kość; r = piksel tekstury w miarach tej siatki
    function puff({ attributes: { position, normal } }, boneOf, r) {
      for (let i = 0; i < position.count; i += 4) {
        const who = boneOf(i); if (THIN.test(bones[who].name)) continue;
        p.forEach((q, k) => q.fromBufferAttribute(position, i + k));
        u.copy(p[1]).sub(p[0]).normalize(); v.copy(p[3]).sub(p[0]).normalize();
        n.crossVectors(u, v); if (n.dot(m.fromBufferAttribute(normal, i)) < 0) n.negate();
        if (n.y > 0.99) continue;                                  // kamera patrzy z góry, więc wywróconego wierzchu nigdy nie widać
        const first = bone.length / 4; index.push(first, first + 2, first + 1, first, first + 3, first + 2);
        p.forEach((q, k) => {
          m.copy(n).addScaledVector(u, k === 1 || k === 2 ? 1 : -1).addScaledVector(v, k > 1 ? 1 : -1).multiplyScalar(r);
          at.push(q.x, q.y, q.z); out.push(m.x, m.y, m.z); bone.push(who, 0, 0, 0);
        });
      }
    }
    const { skinIndex } = mesh.geometry.attributes; puff(mesh.geometry, (i) => skinIndex.getX(i), 1);
    for (const { twin, own } of twins) { const who = bones.indexOf(twin); puff(own.geometry, () => who, 1 / SIZE); }
    const g = env.own(new THREE.BufferGeometry()), put = (name, list, size) => g.setAttribute(name, new THREE.BufferAttribute(list, size)); g.setIndex(index);
    put("position", new Float32Array(at), 3); put("out3", new Float32Array(out), 3);
    put("skinIndex", new Uint16Array(bone), 4); put("skinWeight", new Float32Array(bone.length).map((_, i) => i % 4 ? 0 : 1), 4);
    // Prawie biały, przy ziemi złoty, a wysoko nad drogą pomarańczowy, bo tam za parą jest jasna mgła. vUp = wysokość nad stopami i nad drogą
    const light = env.own(new THREE.MeshBasicMaterial({ color: "#fffbe8" })), rim = light.userData.rim = { value: 0.7 };
    const [low, high] = ["#ffc84a", "#ff9f45"].map((c) => `vec3( ${VX.dye(c).map((v) => v.toFixed(3)).join(", ")} )`);
    light.onBeforeCompile = (s) => {
      s.uniforms.uRim = rim;
      s.vertexShader = "attribute vec3 out3;\nuniform float uRim;\nvarying vec2 vUp;\n" + VX.swap(VX.swap(s.vertexShader, "#include <begin_vertex>", "vec3 transformed = position + out3 * uRim;"),
        "#include <project_vertex>", `#include <project_vertex>
  vUp = vec2( transformed.y, ( modelMatrix * vec4( transformed, 1.0 ) ).y - ${env.world.floor.toFixed(1)} );
  mvPosition.xyz *= 1.0 + ${BEHIND} / length( mvPosition.xyz ); gl_Position = projectionMatrix * mvPosition;`);
      s.fragmentShader = "varying vec2 vUp;\n" + VX.swap(s.fragmentShader, "#include <color_fragment>",
        `diffuseColor.rgb = mix( mix( ${low}, diffuseColor.rgb, smoothstep( 0.0, 0.95, vUp.x ) ), ${high}, smoothstep( 3.2, 4.8, vUp.y ) );`);
    };
    const o = new THREE.SkinnedMesh(g, light), screen = new THREE.Vector2(), { hero } = env; o.name = mesh.name + " outline"; o.frustumCulled = false; o.boundingSphere = mesh.boundingSphere;
    o.onBeforeRender = (renderer, scene, { position: eye, projectionMatrix: { elements } }) => {      // tyle pikseli ekranu ma klocek tam, gdzie stoi
      const block = renderer.getSize(screen).y / 2 * elements[5] / Math.hypot(eye.x - hero.x, eye.y - hero.y, eye.z); rim.value = clamp(LINE * N / block, RIM[0], RIM[1]);
    };
    o.bind(mesh.skeleton, mesh.bindMatrix); return o;
  }

  const rides = new WeakMap(), STEP_BACK = 0.27;                   // env → dokończenie pozy, gdy krowa już się ułożyła
  function ride(env, { me, pose, vent, mat }) {
    const { world } = env, V = () => new THREE.Vector3(), hero = env.scene.getObjectByName("hero"), body = hero.getObjectByName("torso").parent;
    const cowHead = hero.getObjectByName("head"), stars = hero.getObjectByName("stars"), stiff = [];
    hero.traverse((o) => { if (/^(leg|hoof)\d$/.test(o.name)) stiff.push(o); });
    const { mesh, dolls: [dino] } = P.troupe(env, [DINO], { name: "hero dino", mat });
    const { all, body: trunk, neck, head, jaw, armR, armL, bell } = dino, tail = [0, 1, 2, 3].map((i) => dino["tail" + i]);
    const twins = Object.keys(TWINS).map((id) => { const own = hero.getObjectByName(id.slice(4)); return { twin: dino[id], own, move: id === "cow torso" ? body : own }; });
    dino.cow.scale.setScalar(SIZE); hero.add(mesh, outline(env, mesh, twins));
    const legs = ["R", "L"].map((s) => ({ thigh: dino["thigh" + s], shin: dino["shin" + s], foot: dino["foot" + s] }));
    // nogi krowy; knee i end = gdzie były kolano i kopyto, zanim spadła, a sat = jej tułów
    const limbs = [0, 1, 2, 3].map((i) => ({ upper: dino["upper" + i], lower: dino["lower" + i], hoof: dino["hoof" + i], knee: V(), end: V() })), sat = V();
    const reins = ["R", "L"].map((s) => ({ near: dino["rein" + s + 0], far: dino["rein" + s + 1] }));
    head.rotation.order = "YZX"; armL.rotation.order = armR.rotation.order = "XYZ";
    const { bone, bend, rest } = joints(), REST = [THIGH_AT, SHIN_AT].map(rest);
    const squash = new Spring(4.2, 0.3), bounce = new Spring(3.4, 0.3), rush = new Spring(3.2, 0.42);
    const sway = new Spring(2.6, 0.26), hang = new Spring(2.8, 0.2), swing = new Spring(2.8, 0.2);
    const now = new Float64Array(SIZE_OF), to = new Float64Array(SIZE_OF), RATE = new Float64Array(SIZE_OF).fill(14);
    RATE[LOOK] = 9; RATE[ARMS] = 18; RATE[GAPE] = 20; RATE[HOP] = 60; RATE[WAVE] = RATE[OOPS] = 10;
    const a = V(), b = V(), c = V(), nose = V(), p = V(), knee = V(), hoof = V();
    // Kości dinozaura i ich ostatnia poza za życia: od niej zaczyna się upadek, więc nic nie przeskakuje w jednej klatce
    const bones = [all, trunk, neck, head, jaw, armR, armL, bell, ...tail, ...legs.flatMap((l) => [l.thigh, l.shin, l.foot])];
    const last = bones.map(() => ({ at: V(), turn: new THREE.Quaternion(), size: V() }));
    // Co się dzieje w tej klatce. Ruch jest w kilku małych funkcjach, bo jedna wielka zostawiałaby w każdej klatce sporo śmieci
    const f = { phase: 0, bow: 0, whip: 0, tilt: 0, rock: 0, leapT: 9, landT: 9, thud: 0, road: 0, heading: 0, air: 0, run: 0, calm: 1, up: 1, g: 0, tall: 1, lean: 0, rub: 0, float: 0,
      rise: 0, drop: 0, apex: 0, ouch: 0, cheer: 0, puff: 0, look: 0, sniff: 0, inhale: 0, sneeze: 0, scratch: 0, yawn: 0, chew: 0, lick: 0 };
    let sneezed = -1, puffs = 0, low = 0;                          // low: 1 = umiera pod niskim stropem

    const onTrunk = (v, x, y, z) => v.set(x - HIP[0], y - HIP[1], z).applyMatrix4(trunk.matrix);      // punkt stojącego tułowia dinozaura
    const onCow = (v, x, y, z) => v.set(x - COW[0], y - COW[1], z).applyMatrix4(body.matrix).multiplyScalar(SIZE);      // punkt krowy (w jej pikselach)
    // ile pikseli jest nad stopami do sufitu; aside: liczy się też niskie przejście tyle klocków obok
    const headroom = (aside) => VX.rig.room(world, env.hero.y, env.hero.x - 0.37, env.hero.x + 0.37, aside) / PX;
    const need = (free) => (TALL - clamp(free, SQUAT, TALL)) / (TALL - SQUAT);      // 0 = stoi prosto, 1 = kuli się na jeden klocek
    // ile pikseli jest pod stopami do ziemi
    function footroom() {
      const { x, y } = env.hero, top = world.rows - Math.floor(y + 0.05); let free = 9;
      for (let k = Math.floor(x - 0.37); k <= Math.floor(x + 0.37); k++) {
        for (let r = top; r < world.rows; r++) if (world.block(k, r)) { free = Math.min(free, y - (world.rows - r)); break; }
      }
      return Math.max(0, free) / PX;
    }
    const act = (name) => me.doing === name ? me.act : 0;

    // ---------- co się dzieje: ruch i gesty jako liczby od 0 do 1 ----------
    function feel(dt) {
      const { air, fall, actT, hurtT, kickT, joyT, duck } = me, tight = headroom(0);
      // przy lądowaniu i trafieniu prędkość zmienia się w jednym kroku, a poza ma na to kilka klatek
      f.rise = dt ? approach(f.rise, air * Math.max(0, -fall), 26, dt) : 0; f.drop = dt ? approach(f.drop, air * Math.max(0, fall), 26, dt) : 0;
      f.apex = air * Math.max(0, 1 - Math.abs(fall) * 1.7); f.air = dt ? approach(f.air, air, 24, dt) : air;
      f.ouch = 1 - smoothstep(0.3, 0.5, hurtT); f.cheer = joyT < 1.1 ? 1 : 0; f.puff = pulse(kickT, 0, 0.3) * duck;
      f.bow = Math.max(need(tight), approach(f.bow, me.ground ? need(headroom(0.8)) : 0, 24, dt)); f.up = 1 - f.bow;
      // Gdy skacze pod niskim sufitem, nad stopami jest mniej niż klocek: całość zostaje niżej, ale nie w ziemi. W rzece się kołysze
      f.float = (me.water ? Math.sin(VX.clock.t * 5) - 1 : 0) - Math.min(footroom(), Math.max(0, SQUAT - tight));
      const sniff = act("sniff");
      f.look = act("look"); f.chew = act("chew"); f.lick = act("lick"); f.scratch = act("scratch") * f.up;
      f.yawn = act("yawn") * Math.sin(Math.PI * clamp(actT / 2.2, 0, 1));
      f.sniff = sniff * smoothstep(0, 0.5, actT) * (1 - smoothstep(2.4, 2.8, actT));
      f.sneeze = sniff * pulse(actT, SNEEZE, SNEEZE + 0.3); f.inhale = sniff * pulse(actT, SNEEZE - 0.5, SNEEZE + 0.06);
      if (f.sneeze > 0.3 && sneezed !== me.no) { sneezed = me.no; puffs = 5; bounce.v += 26; squash.v -= 1.6; }
      f.rub = f.scratch * Math.sin(VX.clock.t * 30);
    }
    function pace(dt) {
      if (me.started && f.run < 0.1) f.phase = TAKEOFF;            // rusza zawsze tą samą nogą, chyba że jeszcze biegnie
      f.phase = (f.phase + Math.abs(me.dx) * N / STRIDE + me.push * dt * 2.2) % 1;
      f.run = me.walk * (1 - me.air); f.calm = 1 - f.run; f.g = f.phase * TAU; f.leapT += dt; f.landT += dt; if (dt) f.road += me.dx * me.near * N;
      squash.to(me.air * 0.05, dt); rush.to(me.moving ? 1 : 0, dt); f.lean = curb(rush.lag, 0.8);
      f.tall = clamp(1 + squash.x * (1 - f.bow * 0.7) + Math.sin(VX.clock.t * 2.2) * 0.014 * f.calm, 0.7, 1.25);
    }

    // ---------- cel każdej liczby pozy ----------
    function aimTrunk() {
      const { bow, up, run, calm, rise, drop, ouch, sniff, yawn, scratch, puff } = f, { duck, push, joyT } = me;
      to[HOP] = (pulse(joyT, 0, 0.26) + pulse(joyT, 0.26, 0.48) * 0.6) * 3.8 * up * calm;      // w biegu nie, bo łapy przebierałyby w powietrzu
      to[DROP] = lerp(-3.6 * duck, -4.9, bow) - sniff * (1.4 - bow) - puff * 0.8; to[FLAT] = 1 - 0.2 * bow - 0.06 * duck * up;
      to[LEAN] = -0.1 * run + rise * 0.24 - drop * 0.1 + ouch * 0.24 - push * 0.14 + (duck * 0.1 - sniff * 0.14 + yawn * 0.1) * up;
      to[ROLL] = -scratch * 0.12 * me.near;
      to[WAG] = 0.1 + run * 0.16 + (drop * 0.6 + duck * 0.5) * up - rise * 0.25 + f.cheer * 0.2; to[CURL] = 0.2 + run * 0.04 + drop * 0.12 * up;
      to[ARMS] = 0.2 + rise * 0.5 + ouch * 1.1 + (f.cheer * 1.2 + yawn * 0.9) * up - duck * 0.3; to[SPREAD] = (ouch + yawn) * 0.5;
      to[SEATED] = (drop * 1.8 + ouch * 1.4) * up;
      to[BACK] = lerp(0.35 - run * 0.1 - rise * 0.05 + ouch * 0.1, -0.3, bow) - (duck * 0.12 + sniff * 0.16) * up;
      to[WAVE] = f.cheer; to[OOPS] = duck * smoothstep(0.1, 0.35, me.kickT);
    }
    function aimHead() {
      const { bow, up, run, rise, drop, ouch, sniff, inhale, sneeze, yawn, scratch, chew, cheer } = f, { duck, push, actT } = me;
      to[HEADX] = bow * 0.4 + push * 0.6 + sniff * 0.6 * up - scratch * 1.4 - ouch - yawn;
      to[HEADY] = lerp(-duck * 1.6 + rise - sniff * 8.4 + inhale * 4 - scratch * 1.2, -6.8, bow);
      to[NOD] = drop * 0.1 - rise * 0.1 + ouch * 0.3 + (cheer * 0.22 + yawn * 0.3 - sniff * 0.12 + inhale * 0.34) * up - sneeze * 0.5 - chew * 0.1 - push * 0.14;
      to[LOOK] = 0.62 - run * 0.24 + f.look * 0.25 + duck * 0.34 + scratch * 0.16 - chew * 0.3;
      to[TILT] = f.look * 0.16 * Math.sin(actT * 2.2) + scratch * 0.3 - duck * 0.14 + chew * 0.12;
      to[GAPE] = (rise * 0.2 + drop * 0.34 + ouch * 0.4 + cheer * 0.36 + yawn * 0.8 + inhale * 0.24 + (me.water ? 0.3 : 0)) * (1 - bow * 0.8);
    }

    // ---------- z liczb na kości ----------
    function setTrunk() {
      const { run, bow, tall, float } = f, flat = now[FLAT] * tall, wide = Math.pow(flat, -0.25), beat = Math.cos(2 * f.g - STANCE * TAU);
      all.position.set(0, now[HOP] + float, 0); all.rotation.set(0, 0, 0); all.updateMatrix();
      trunk.scale.set(wide, flat, wide); trunk.rotation.set(now[ROLL], 0, now[LEAN] + f.lean * 0.12);
      // przed wyskokiem przysiada, choć gra unosi go od razu, a po skoku ugina kolana
      const crouch = (pulse(f.leapT, 0, 0.14) * 3.2 + pulse(f.landT, 0, 0.32) * f.thud * 3.6 * (1 - run * 0.75)) * f.up;
      trunk.position.set(HIP[0], HIP[1] + now[DROP] + (tall - 1) * 7 - run * beat * 1.5 * (1 - bow * 0.6) - crouch, now[ROLL] * 8); trunk.updateMatrix();
    }
    function setHead() {
      const { run, g } = f, t = VX.clock.t, whiff = f.sniff * Math.sin(t * 17) * 0.05 * (1 - f.inhale);
      onTrunk(a, SKULL[0], SKULL[1], 0);
      head.position.set(a.x + now[HEADX] - 0.8, a.y + now[HEADY] + run * Math.cos(2 * g - STANCE * TAU - 0.9) * 0.6, a.z);
      head.rotation.set(now[TILT] * me.near + f.rub * 0.03, -now[LOOK] * me.s + me.near * me.spin * 0.45, now[NOD] + whiff + run * Math.cos(2 * g) * 0.03);
      jaw.rotation.z = -now[GAPE] - f.chew * 0.05 * (1 + Math.sin(t * 9));
      const dip = -jaw.rotation.z - head.rotation.z;               // broda nie wchodzi w ziemię, choćby węszył z otwartą paszczą
      head.position.y = Math.max(head.position.y, 11.6 * Math.sin(dip) + 5.8 * Math.cos(dip) + 0.6); head.updateMatrix();
      onTrunk(b, NECK[0], NECK[1], 0); neck.position.copy(b);
      neck.rotation.set(0, head.rotation.y * 0.4, Math.atan2(b.x - head.position.x, 7) * 0.5 + now[LEAN]); neck.scale.set(1, clamp(1 + now[HEADY] * 0.03, 0.72, 1), 1);
      nose.set(15 - SKULL[0], 21 - SKULL[1], 0).applyMatrix4(head.matrix);
    }
    function setTail(dt) {
      const { run, calm, g } = f, t = VX.clock.t, glad = f.cheer + f.lick * 0.8 + f.scratch * 0.4;
      onTrunk(tail[0].position, RUMP[0], RUMP[1], 0); sway.to(env.hero.y / PX + trunk.position.y, dt); f.whip = approach(f.whip, curb(sway.lag * 0.03, 0.4), 11, dt);
      // zawija się lekko do widza, żeby nie uciekał w głąb, a przy obrocie goni resztę ciała
      f.heading = dt ? approach(f.heading, me.angle, 13, dt) : me.angle; const aside = me.s * 0.11 + (f.heading - me.angle) * 0.17;
      for (let i = 0; i < 4; i++) {
        const swish = Math.sin(g - 0.7 * i) * 0.13 * run + (Math.sin(t * 1.5 - i * 0.6) * 0.07 + Math.sin(t * 16 - i * 0.8) * 0.08 * glad) * calm;
        tail[i].rotation.set(0, swish * (i ? 1 : 0.6) + aside, i ? -now[CURL] + f.whip * 0.5 : -now[WAG] + now[LEAN] * 0.4 + f.whip);
      }
    }
    function setArms(dt) {
      const flap = f.drop * Math.sin(VX.clock.t * 28) * 0.5, arm = Math.sin(f.g) * 0.3 * f.run, wide = now[SPREAD] + f.drop * 0.5;
      onTrunk(armR.position, SHOULDER[0], SHOULDER[1], SHOULDER[2]); armR.rotation.set(-wide, 0, now[ARMS] + flap + arm);
      onTrunk(armL.position, SHOULDER[0], SHOULDER[1], -SHOULDER[2]); armL.rotation.set(wide, 0, now[ARMS] + flap - arm);
      hang.to(f.road, dt); swing.to(env.hero.y / PX + trunk.position.y, dt);
      bell.rotation.z = curb(-hang.lag * 0.04 + swing.lag * 0.05, 0.7) - trunk.rotation.z;
    }

    // Stopa i (0 prawa, 1 lewa): kostka w (x, y, z), palce w górę o tip; pochylona nie wbija się w ziemię
    function plant(i, x, y, z, tip, haul = 0, aside = 0) {
      const leg = legs[i], side = i ? -1 : 1, paw = leg.foot;
      paw.position.set(x, y + Math.max(0, Math.sin(-tip) * 8, Math.sin(tip) * 3.4), z); paw.rotation.set(0, 0, tip);
      onTrunk(a, HIP[0], HIP[1] - 2, 6.8 * side); if (!me.dead) a.y = Math.max(a.y, 7.3) + haul;
      b.set(-0.4, 3, 0).applyEuler(paw.rotation).add(paw.position);
      bend(leg.thigh, leg.shin, a, b, THIGH, SHIN, REST[0], REST[1], aside * side);
    }
    function setLeg(i) {
      const { walk, side, spin } = me, { air, rise, drop, apex } = f, q = (f.phase + i * 0.5) % 1, zs = i ? -1 : 1, gait = Math.max(f.run, me.push * 0.6);
      let ahead = REACH * (1 - 2 * q / STANCE), high = 0, tip = 0;
      if (q >= STANCE) {
        const u = (q - STANCE) / (1 - STANCE);
        high = Math.sin(Math.PI * u); ahead = REACH * (smoothstep(0, 1, u) * 2 - 1); tip = high * (0.3 * u - 0.6 * (1 - u)) * gait;
      }
      // przy obrocie i po zatrzymaniu przestępuje z nogi na nogę
      const shuffle = spin * Math.max(0, Math.sin(side * 4 + i * 2.6)) * 2 * (1 - air) + (me.moving ? 0 : 4 * walk * (1 - walk) * (i ? 1 : 0.4));
      const wide = clamp(-squash.x - 0.05, 0, 0.2) * (1 - air) * 10; ahead *= gait * side;
      let x = STAND[0] + ahead * Math.cos(me.angle), y = high * LIFT * gait + shuffle, z = (STAND[1] + wide) * zs + ahead * Math.sin(me.angle);
      if (air > 0) {                                               // przy wyskoku ciągnie je za sobą, na szczycie podkurcza, przy spadaniu sięga ziemi
        const kick = me.water ? Math.sin(VX.clock.t * 14 + i * Math.PI) * 3 : 0;
        onTrunk(a, -9.6 - rise * 5 + apex * 2.4 + drop * (1.5 + zs * 1.4) + kick, 0.6 - rise * 0.6 + apex * 4.4 + drop * 0.6, STAND[1] * zs);
        x = lerp(x, a.x, air); y = lerp(y, Math.max(0, a.y), air); z = lerp(z, a.z, air); tip = lerp(tip, -rise * 0.8 + drop * 0.25, air);
      }
      const busy = zs === me.near ? f.scratch * smoothstep(0, 0.4, me.actT) : 0;      // nogą od strony widza drapie się po szyi
      if (busy > 0) { x = lerp(x, -2.2 + f.rub * 0.8, busy); y = lerp(y, 6.8 + f.rub * 1.4, busy); z = lerp(z, 10.6 * zs, busy); tip = lerp(tip, 0.85, busy); }
      plant(i, x, y, z, tip, high * HAUL * gait * (1 - air) + air * f.bow * 2.6, busy * Math.PI);
    }

    function mood() {
      const { ouch, sneeze, inhale, cheer, scratch, yawn, bow } = f, { fall, duck, kickT, actT, joyT, hurtT, water } = me;
      dino.look("eyes", ouch > 0.2 || sneeze > 0.05 || f.puff > 0.4 ? "squeeze" : water || fall > 0.9 ? "wide"
        : cheer || scratch > 0.5 || (f.look > 0.5 && actT > 1.5) ? "happy" : duck > 0.5 ? "shy" : VX.clock.t % 3.7 < 0.13 || yawn > 0.5 ? "shut"
        : bow > 0.5 || inhale > 0.3 ? "half" : f.sniff > 0.6 ? "down" : "open");
      pose.gaze = me.blink || joyT < 1.1 || hurtT < 0.45 ? "" : duck > 0.5 && kickT > 0.2 ? "shut"
        : water || sneeze > 0.05 || yawn > 0.6 || (scratch > 0.3 && actT < 0.9) ? "wide" : "";
    }
    function stand(dt) {
      feel(dt); pace(dt); aimTrunk(); aimHead();
      for (let i = 0; i < SIZE_OF; i++) now[i] = dt ? approach(now[i], to[i], RATE[i], dt) : to[i];
      dino.root.rotation.y = me.angle; setTrunk(); setHead(); setTail(dt); setArms(dt); setLeg(0); setLeg(1); mood();
      // Siodło niesie krowę na sprężynie; pose.bob jest po to, żeby jej uszy, dzwonek i ogon czuły krok dinozaura
      bounce.to(trunk.position.y + 6.6 * trunk.scale.y, dt); f.rock = Math.sin(f.g + 0.6) * 0.05 * f.run + f.rub * 0.03;
      pose.bob = (bounce.x - HIP[1] - 6.6) / SIZE; pose.pitch = pose.bed = pose.back = 0; vent.back = 0.6; vent.up = 0.36;
    }

    // ---------- oboje na plecach: dinozaur przewraca się na siodło, a krowa ląduje na jego brzuchu jak na materacu ----------
    function fallen() {
      const { deadT, near, flip } = me, turn = -near * Math.PI * flip, middle = 10, thump = pulse(deadT, FLIP - 0.04, FLIP + 0.2), breath = Math.sin(VX.clock.t * 2.2) * 0.012;
      const jerk = pulse(deadT, FLIP + 0.15, FLIP + 0.32) + pulse(deadT, FLIP + 0.42, FLIP + 0.56) * 0.6, flat = 1 - thump * 0.14 + breath;
      dino.root.rotation.y = me.angle;
      // pod stropem turla się bez skoku: trochę wyżej i z podkurczonymi łapami, żeby nie weszły w ziemię
      const roll = low * pulse(flip, 0, 0.8) * 6.5, tuck = low * (1 - smoothstep(0.4, 0.9, flip)) * 4;
      all.rotation.set(turn, 0, 0); all.position.set(0, lerp(middle, SEAT + 0.4 - middle, flip) - Math.cos(turn) * middle + roll, -Math.sin(turn) * middle);
      trunk.scale.set(1, flat, 1); trunk.rotation.set(0, 0, 0); trunk.position.set(HIP[0], SEAT - (SEAT - HIP[1]) * flat, 0); trunk.updateMatrix();
      head.position.set(4, 5.4, 0); head.rotation.set(0.3 * near, near * 0.7, 0.1 + jerk * 0.05); jaw.rotation.z = -0.42 - breath * 3;
      neck.position.set(1, 12, 0); neck.rotation.set(0, 0, -0.3); neck.scale.set(1, 0.8, 1);
      onTrunk(tail[0].position, RUMP[0], RUMP[1], 0);
      for (let i = 0; i < 4; i++) tail[i].rotation.set(0, near * 0.1 + jerk * 0.1, i === 0 ? -0.2 : i === 3 ? 0.16 : -0.05);
      onTrunk(armR.position, SHOULDER[0], SHOULDER[1], SHOULDER[2]); armR.rotation.set(-0.7, 0, -0.3 + jerk * 0.4);
      onTrunk(armL.position, SHOULDER[0], SHOULDER[1], -SHOULDER[2]); armL.rotation.set(0.7, 0, -0.3 - jerk * 0.4);
      plant(0, -6 - jerk * 1.2, -3.4 + jerk, 12 - tuck, 0.9); plant(1, -11 + jerk * 1.6, -1.8 + jerk, tuck - 11, 1.1); bell.rotation.z = 0;
      const still = 1 - smoothstep(0, 0.24, deadT);
      if (still > 0) for (let i = 0; i < bones.length; i++) {
        const o = bones[i], l = last[i]; o.position.lerp(l.at, still); o.quaternion.slerp(l.turn, still); o.scale.lerp(l.size, still);
      }
      all.updateMatrix(); trunk.updateMatrix(); head.updateMatrix();
      dino.look("eyes", deadT < 0.36 ? "wide" : "ko"); pose.gaze = ""; pose.bob = pose.pitch = 0;
    }
    function remember() {
      for (let i = 0; i < bones.length; i++) { const o = bones[i], l = last[i]; l.at.copy(o.position); l.turn.copy(o.quaternion); l.size.copy(o.scale); }
    }

    // Po śmierci: jak nisko nad drogą na miejsce, gdzie leżą, wisi strop; 0 = wysoko, 1 = o jeden klocek nad nimi
    function roof() {
      const { x, y } = env.hero, { lieX, lieY } = me, right = world.hero.facing > 0 ? 0.1 : 0.75, from = Math.min(x, x + lieX) + right - 0.85, to = Math.max(x, x + lieX) + right;
      return 1 - smoothstep(1.05, 1.7, Math.min(VX.rig.room(world, y, from, to), VX.rig.room(world, y + lieY, from, to)));
    }
    // ---------- krowa: gdy hero.js już ją ułożył, siada w siodle, bierze wodze i zakłada nogi ----------
    function sit(still) {
      const { dead, deadT, flip } = me;
      if (!dead) {
        onTrunk(a, RIDER, SEAT, 0).applyMatrix4(all.matrix); f.tilt = now[BACK] + trunk.rotation.z * 0.7 + f.rock;
        // pod niskim sufitem przytula się do jego szyi i wygląda zza policzka od strony widza, bo wyżej oczy zasłoniłaby krawędź platformy
        const spring = (bounce.x - trunk.position.y - 6.6 * trunk.scale.y) * 0.5, peek = f.bow * me.near;
        body.position.set(a.x / SIZE, (a.y + spring + now[SEATED] - f.bow * 2.6) / SIZE + 5.5 * Math.sin(Math.abs(f.tilt)) + 7 * Math.cos(f.tilt), a.z / SIZE + peek * 5);
        body.rotation.set(trunk.rotation.x + peek * 0.3, 0, f.tilt); sat.copy(body.position);
      } else {
        const go = clamp(deadT / FLIP, 0, 1);
        body.position.set(-13.4 / SIZE, (21.4 - pulse(deadT, FLIP, FLIP + 0.24) * 1.6) / SIZE, 0).lerp(sat, 1 - smoothstep(0, 1, go));
        body.position.y += Math.sin(Math.PI * go) * 7 * (1 - low); body.rotation.z = f.tilt * (1 - flip);
        hero.position.y -= 2 * go * (1 - go) * low;                // pod stropem przewracają się bez skoku, a gwiazdki krążą przed krową
        stars.position.set(me.near * -0.02, lerp(1.12, 0.84, low) + Math.sin(VX.clock.t * 3) * 0.02, lerp(0.1, 0.5, low));
      }
      body.updateMatrix(); cowHead.rotation.z -= f.tilt * 0.85 * (1 - flip); cowHead.updateMatrix();
    }
    // przednie nogi trzymają wodze, a ta od strony widza (mine) macha z radości i zasłania pysk po ↓
    function setLimb(i, still) {
      const front = i < 2, side = i % 2 ? -1 : 1, mine = side === me.near, t = VX.clock.t, l = limbs[i], { drop } = f;
      if (front) onCow(p, HIPS[i][0], HIPS[i][1], HIPS[i][2]); else onCow(p, -3.4, 10, 4.4 * side);
      if (me.dead) {                                               // sterczą w górę, a pod stropem leżą rozłożone na boki
        const wag = Math.sin(t * 2 + i) * 0.3; onCow(knee, front ? 4 : -7, 4.6, side * 6); onCow(hoof, (front ? 6 : -4.6) + wag, -2.6 + i % 2, side * 5.4);
        if (low > 0) {                                             // rozkłada je dopiero na plecach, bo w połowie obrotu sięgałyby stropu
          const wide = smoothstep(0.6, 1, me.flip); knee.lerp(onCow(c, front ? 3 : -5.5, 8.4, side * lerp(5, 10.4, wide)), low);
          hoof.lerp(onCow(c, (front ? 5 : -6.6) + wag, 11.4, side * lerp(5, 15.6, wide)), low);
        }
        knee.lerp(l.knee, still); hoof.lerp(l.end, still);
      } else {
        if (front) {
          const wave = mine ? now[WAVE] : 0, oops = mine ? now[OOPS] : 0;
          onTrunk(hoof, -5.6, 23 + now[SEATED] * 0.6, 7.2 * side).applyMatrix4(all.matrix);
          if (wave > 0) hoof.lerp(onCow(c, 7.4 + Math.sin(t * 14) * 1.6, 30, 11.4 * side), wave);
          if (oops > 0) hoof.lerp(c.set(19 - COW_HEAD[0], 14.6 - COW_HEAD[1], 1.6 * side).applyMatrix4(cowHead.matrix).applyMatrix4(body.matrix).multiplyScalar(SIZE), oops);
          knee.copy(p).lerp(hoof, 0.5); knee.y -= 2.4 * (1 - wave); knee.z += side * 1.6;
        } else {
          onTrunk(knee, -7.6, 20.4 + drop, (9.4 + drop) * side).applyMatrix4(all.matrix);
          onTrunk(hoof, -5.4 + drop * 1.6, 14.6 + drop * 1.8 + Math.sin(t * 1.7 + i) * 0.2, (10.4 + drop * 1.6) * side).applyMatrix4(all.matrix);
        }
        l.knee.copy(knee); l.end.copy(hoof);
      }
      bone(l.upper, p, knee, UPPER); bone(l.lower, knee, hoof, LOWER); l.hoof.position.copy(hoof); l.hoof.quaternion.copy(l.lower.quaternion);
    }
    // wodza od kółka przy pysku do kopyta; puszczona leży na szyi
    function setRein(i) {
      const side = i ? -1 : 1, free = side === me.near ? Math.max(now[WAVE], now[OOPS]) : 0;
      onTrunk(knee, -5.6, 22, 7.2 * side).applyMatrix4(all.matrix); c.copy(limbs[i].hoof.position).lerp(knee, free);
      if (me.dead) c.lerp(onTrunk(knee, -3, 17, 8.8 * side).applyMatrix4(all.matrix), me.flip);
      a.set(8.4 - SKULL[0], 19.2 - SKULL[1], 7 * side).applyMatrix4(head.matrix).applyMatrix4(all.matrix); b.copy(a).lerp(c, 0.45); b.y -= 1.6; b.z += side * 1.2;
      bone(reins[i].near, a, b, 6); bone(reins[i].far, b, c, 6);
    }
    // deep = jak bardzo tkwi w lawie, 0..1: cofa się wtedy za jej świecący przód, więc widać tylko to, co wystaje ponad powierzchnię
    rides.set(env, (deep, dt) => {
      const still = me.dead ? 1 - smoothstep(0, 0.24, me.deadT) : 0;
      hero.position.z = -deep * STEP_BACK * (1 - me.flip); low = me.dead ? approach(low, roof(), 20, dt) : f.bow;
      sit(still); for (let i = 0; i < 4; i++) setLimb(i, still);
      setRein(0); setRein(1);
      for (let i = 0; i < twins.length; i++) { const { twin, move } = twins[i]; twin.position.copy(move.position); twin.quaternion.copy(move.quaternion); twin.scale.copy(move.scale); }
    });

    return {
      acts: ACTS,
      reset() {
        for (const o of stiff) o.visible = false;
        f.phase = TAKEOFF; f.whip = f.rock = f.road = puffs = 0; f.leapT = f.landT = 9; f.bow = need(headroom(0)); sneezed = -1; squash.set(0); rush.set(0);
        const high = env.hero.y / PX + HIP[1]; sway.set(high); swing.set(high); hang.set(0);
        pose.size = SIZE; pose.sit = 1; bounce.set(HIP[1] + 6.6);
        if (!me.dead) { stand(0); bounce.set(trunk.position.y + 6.6 * trunk.scale.y); }
      },
      on(type, data) {
        if (type === "jump") { f.leapT = 0; squash.v += 2.4; }
        if (type === "land") { f.landT = 0; f.thud = clamp(data.vy / 13, 0.1, 1); squash.v -= f.thud * (me.moving ? 3 : 5); }
        if (type === "hurt") squash.v += 2;
      },
      tick() {                                                     // chmurka z nosa, gdy kichnie
        const { fx } = env.parts; if (!puffs || !fx) return;
        const cos = Math.cos(me.angle), sin = Math.sin(me.angle), x = env.hero.x + (nose.x * cos + nose.z * sin) * PX, z = (nose.z * cos - nose.x * sin) * PX;
        fx.spawn(VX.bits.PUFF, x, env.hero.y + nose.y * PX, z, me.near * (0.03 + puffs * 0.006), puffs * 0.004 - 0.004, 0.02, 0.07 + puffs * 0.012, 26, SNIFF); puffs--;
      },
      update(dt) { if (me.dead) { if (me.deadT <= dt) remember(); fallen(); } else stand(dt); },
    };
  }

  VX.theme("dino", { ride });

  // ==========================================================================
  //  Drapieżniki: ruch
  // ==========================================================================
  // Biegną SPEED pikseli gry na krok i zawracają od razu; skręt tułowia trwa TURN sekund, a hamowanie zaczyna się BRAKE kroków przed końcem drogi.
  // Na jeden cykl (PACE pikseli drogi) każda stopa stoi przez HOLD jego długości.
  const PACE = 30, HOLD = 0.36, SPAN = PACE * HOLD / 2, TURN = 0.15, BRAKE = 7, SPEED = 1.4, YAW = 0.42, SNAP = 0.52;      // SNAP: co tyle sekund kłapie
  const SOOT = VX.dye("#d8c2a0");
  VX.add("foes", (env) => {
    const { world } = env, { dolls } = P.troupe(env, world.foes.map(() => RAPTOR), { name: "foes" }), { bend, rest } = joints(), rnd = VX.rng(11);
    const REST = [HAUNCH_AT, SHANK_AT].map(rest), hip = new THREE.Vector3(), ankle = new THREE.Vector3();
    const run = dolls.map((doll, i) => ({
      doll, i, was: 0, x: 0, y: 0, dir: 1, side: 1, phase: i * 0.37, go: 1, skid: 0, turnT: 9, biteT: 0, near: 0, gape: 0, look: 0, tip: 0, lean: 0, laugh: 0,
      fan: new Spring(2.6, 0.24), comb: new Spring(3, 0.2), combs: [0, 1, 2].map((k) => doll["comb" + k]), fans: [0, 1, 2].map((k) => doll["fan" + k]),
      legs: ["R", "L"].map((s) => ({ thigh: doll["thigh" + s], shin: doll["shin" + s], foot: doll["foot" + s] })),
    }));
    function read(fresh) {
      const list = world.foes;                                     // po nowym starcie to inna tablica
      for (let i = 0; i < run.length && i < list.length; i++) {
        const foe = list[i], r = run[i]; r.was = fresh ? foe.x : r.x; r.x = foe.x; r.y = foe.y;
        if (fresh) { r.dir = r.side = foe.dir; r.turnT = 9; r.gape = r.near = r.lean = r.look = r.tip = r.biteT = 0; r.fan.set(0); r.comb.set(0); }
        else if (r.dir !== foe.dir) { r.dir = foe.dir; r.turnT = 0; }
      }
    }
    // ile kroków gry zostało mu do końca drogi
    const left = (r) => { const foe = world.foes[r.i]; return (r.dir > 0 ? foe.maxX - r.x : r.x - foe.minX) / SPEED; };

    // Co go obchodzi: krowa blisko. Kłapie w jej stronę; gdy już po niej, śmieje się
    function mind(r, dt, x, foot) {
      const t = VX.clock.t + r.i * 1.7, dx = env.hero.x - x, dy = env.hero.y - foot;
      const near = !world.menu && !world.dead && !world.won && Math.abs(dx) < 2.1 && Math.abs(dy) < 1.5;
      r.near = approach(r.near, near ? 1 : 0, 9, dt); r.biteT = near ? r.biteT + dt : 0; r.laugh = world.dead ? Math.max(0, Math.sin(t * 22)) * 0.4 : 0;
      const open = r.biteT / SNAP % 1 < 0.62, idle = hash(Math.floor(t / 1.3), r.i) < 0.3 ? 0.3 : 0;
      r.gape = approach(r.gape, near ? (open ? 0.72 : 0) : r.laugh + r.skid * 0.3 + idle, near && !open ? 50 : 16, dt);
      r.look = approach(r.look, near ? clamp(Math.atan2(dx * r.dir, 0.9) - 1.1, -0.9, 0.1) : -0.28, 10, dt);
      r.tip = approach(r.tip, near ? clamp(Math.atan2(dy + 0.1, Math.abs(dx) + 0.3), -0.5, 0.6) * 0.6 : 0, 10, dt);
      r.doll.look("eyes", r.skid > 0.4 ? "wide" : near ? "angry" : t % 2.9 < 0.12 ? "shut" : "open");
    }
    function setBody(r, dt, S, spin) {
      const { doll, skid } = r, t = VX.clock.t + r.i * 1.7, g = r.phase * TAU, walk = r.go * (1 - skid * 0.7), bob = Math.cos(2 * g - HOLD * TAU);
      r.lean = approach(r.lean, skid * 0.34 - walk * 0.08 - r.near * 0.06, 18, dt);
      doll.body.position.set(-3 + skid * 0.6, 12 - bob * walk * 0.9 - skid * 1.4 + Math.sin(t * 2.6) * 0.2, 0);
      doll.body.rotation.set(Math.sin(g) * 0.05 * walk, 0, r.lean); doll.body.updateMatrix();
      doll.neck.rotation.set(0, 0, -r.lean * 0.7 - 0.08 * Math.cos(2 * g) * walk + r.laugh * 0.3);
      doll.head.rotation.set(0, r.look * S, -r.lean * 0.3 + 0.08 * Math.cos(2 * g + 0.6) * walk + r.tip + r.gape * 0.2); doll.jaw.rotation.z = -r.gape;
      r.fan.to(bob * walk * 1.4 + skid * 3, dt); r.comb.to(r.gape * 2 + skid * 2, dt);
      for (let k = 0; k < COMBS; k++) {
        r.combs[k].rotation.set(0, 0, 0.5 - k * 0.12 - r.comb.x * 0.14 + Math.sin(t * 7 + k) * 0.05);
        r.fans[k].rotation.set(0, (k - 1) * (0.34 + skid * 0.3) + Math.sin(t * 3 + k) * 0.05, (k === 1 ? -0.62 : -0.42) - r.fan.x * 0.06 + r.fan.lag * 0.05);
      }
      const flutter = Math.sin(t * 26) * (skid + r.near * 0.4) * 0.24, folded = 1 - spin * 0.9;
      // skrzydła rozkłada, gdy hamuje i gdy grozi; w obrocie składa, bo rozłożone wystawałyby poza to, co boli
      const wing = 0.12 + (skid * 0.8 + r.near * 0.3 + flutter + Math.abs(Math.sin(g)) * 0.16 * walk) * folded;
      doll.wingR.rotation.set(-wing, 0, -0.1 + r.near * 0.3); doll.wingL.rotation.set(wing, 0, -0.1 + r.near * 0.3);
    }
    function setLeg(r, k, angle, spin) {
      const { skid, go } = r, leg = r.legs[k], q = (r.phase + k * 0.5) % 1, zs = k ? -1 : 1, calm = go * (1 - skid);
      let ahead = SPAN * (1 - 2 * q / HOLD), lift = 0, tilt = 0;
      if (q >= HOLD) { const u = (q - HOLD) / (1 - HOLD), up = Math.sin(Math.PI * u); ahead = SPAN * (smoothstep(0, 1, u) * 2 - 1); lift = up * 3.6; tilt = up * (0.3 * u - 0.8 * (1 - u)); }
      // hamuje obiema stopami wysuniętymi do przodu, a obracając się przestępuje z nogi na nogę
      const far = lerp(ahead * go, 5 - k * 2.4, skid) * r.dir * (1 - spin);
      lift = lift * calm + spin * Math.max(0, Math.sin(r.side * 4 + k * 3)) * 2; tilt = tilt * calm + skid * 0.24;
      leg.foot.position.set(-3.4 + far * Math.cos(angle), lift + Math.max(0, Math.sin(tilt) * 2, Math.sin(-tilt) * 6.4), KNOB[2] * zs + far * Math.sin(angle));
      leg.foot.rotation.set(0, 0, tilt);
      hip.set(KNOB[0] + 3, KNOB[1] - 12, KNOB[2] * zs).applyMatrix4(r.doll.body.matrix); ankle.set(0, 1.6, 0).applyEuler(leg.foot.rotation).add(leg.foot.position);
      bend(leg.thigh, leg.shin, hip, ankle, HAUNCH, SHANKS, REST[0], REST[1]);
    }
    function step(r, dt) {
      const x = world.x(lerp(r.was, r.x, env.step)) + 0.5, foot = world.y(r.y) - 1, gone = Math.abs(r.x - r.was), way = left(r);
      r.turnT += dt; r.go = approach(r.go, gone > 0.01 ? 1 : 0, 14, dt);
      r.side = clamp(r.side + Math.sign(r.dir - r.side) * dt * 2 / TURN, -1, 1); if (Math.abs(r.dir - r.side) < 1e-3) r.side = r.dir;
      r.skid = Math.max(1 - smoothstep(BRAKE * 0.3, BRAKE, way), 1 - smoothstep(0.08, 0.3, r.turnT)) * r.go;
      r.phase = (r.phase + gone * dt * 60 * 0.8 / PACE) % 1;       // 0,8: piksele gry na piksele tekstury
      const S = Math.sin(r.side * Math.PI / 2), angle = -Math.PI / 2 + S * (Math.PI / 2 - YAW), spin = 1 - S * S, { root } = r.doll;
      root.position.set(x, foot, 0); root.rotation.y = angle;
      mind(r, dt, x, foot); setBody(r, dt, S, spin); setLeg(r, 0, angle, spin); setLeg(r, 1, angle, spin);
    }
    return {
      dolls,
      reset() { read(true); },
      tick() {
        read(false); const { fx } = env.parts; if (!fx || world.menu) return;
        for (let i = 0; i < run.length; i++) {                     // kurz spod hamujących stóp
          const r = run[i]; if (i >= world.foes.length || (left(r) > BRAKE && r.turnT > 0.1) || r.go < 0.5 || rnd() < 0.55) continue;
          fx.spawn(VX.bits.DUST, world.x(r.x) + 0.5 + r.dir * (rnd() * 0.4 - 0.05), world.y(r.y) - 0.96, 0.05 + rnd() * 0.3,
            r.dir * (0.01 + rnd() * 0.02), 0.006 + rnd() * 0.012, 0.004, 0.035 + rnd() * 0.05, 18 + rnd() * 12, SOOT);
        }
      },
      update(dt) { for (let i = 0; i < run.length && i < world.foes.length; i++) step(run[i], dt); },
    };
  }, "dino");

  // ==========================================================================
  //  Lawa: powierzchnia, przelewy, bąble i światło na ziemi; wszystko świeci samo, w jednym rysowaniu
  // ==========================================================================
  const FLOW = {
    vertex: (count) => `
attribute vec4 at, mid;
uniform float uSize[ ${count} ];
varying vec4 vAt;
void main() {
  vAt = at; vec3 p = position;
  if ( at.w > 1.5 && at.w < 2.5 ) p = mid.xyz + ( p - mid.xyz ) * uSize[ int( mid.w + 0.5 ) ];
  gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
}`,
    fragment: `
uniform float uTime;
varying vec4 vAt;
float grid( vec2 p ) {
  vec2 a = mod( p, 2.0 ), b = mod( floor( p / 2.0 ), 2.0 );
  return ( abs( a.x - a.y ) * 2.0 + a.y ) / 4.0 + ( abs( b.x - b.y ) * 2.0 + b.y ) / 16.0 + 0.03;
}
float chance( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float cloud( vec2 p ) {
  vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( chance( i ), chance( i + vec2( 1.0, 0.0 ) ), f.x ), mix( chance( i + vec2( 0.0, 1.0 ) ), chance( i + 1.0 ), f.x ), f.y );
}
vec3 heat( float v ) {                                             // barwa żaru, od stygnącej skorupy do białego
  return v < 0.14 ? vec3( 0.43, 0.09, 0.05 ) : v < 0.3 ? vec3( 0.72, 0.15, 0.05 ) : v < 0.46 ? vec3( 0.93, 0.3, 0.07 ) : v < 0.62 ? vec3( 1.0, 0.48, 0.11 )
    : v < 0.78 ? vec3( 1.0, 0.68, 0.2 ) : v < 0.92 ? vec3( 1.0, 0.86, 0.42 ) : vec3( 1.0, 0.96, 0.76 );
}
void main() {
  int kind = int( vAt.w + 0.5 ); vec2 p = floor( vAt.xy ); float d = grid( p ) * 0.12;
  if ( kind == 0 ) {                                               // płaty skorupy płyną powoli, a szpary między nimi świecą najjaśniej
    vec2 q = vec2( p.x / 10.0 - uTime * 0.12, p.y / 17.0 + sin( uTime * 0.17 ) * 0.2 ), c = floor( q ), id = c; float a = 9.0, b = 9.0;
    for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
      vec2 k = c + vec2( float( i ), float( j ) ), o = k + 0.5 + 0.36 * sin( uTime * 0.4 + 6.28 * vec2( chance( k ), chance( k + 7.0 ) ) ) - q;
      float e = dot( o, o ); if ( e < a ) { b = a; a = e; id = k; } else if ( e < b ) b = e;
    }
    float seam = sqrt( b ) - sqrt( a );
    if ( chance( id + 3.0 ) > 0.6 && seam > 0.3 ) { gl_FragColor = vec4( mix( vec3( 0.2, 0.08, 0.09 ), vec3( 0.38, 0.13, 0.1 ), step( 0.5, cloud( p / 3.0 ) ) ), 1.0 ); return; }
    gl_FragColor = vec4( heat( 1.02 - seam * 0.8 + ( cloud( p / 6.0 + uTime * 0.2 ) - 0.5 ) * 0.4 - d ), 1.0 );
  } else if ( kind == 1 ) {                                        // spływa w dół, środkiem najjaśniejsza
    float flow = cloud( vec2( p.x / 3.0, p.y / 10.0 + uTime * 0.8 ) ) * 0.6 + cloud( vec2( p.x / 6.0 + 9.0, p.y / 18.0 + uTime * 0.5 ) ) * 0.5;
    gl_FragColor = vec4( heat( flow * 0.75 + 0.32 - abs( vAt.z ) * 0.4 - d ), 1.0 );
  } else if ( kind == 2 ) gl_FragColor = vec4( heat( 0.2 + vAt.x * 0.75 ), 1.0 );
  else {                                                           // światło: dodaje się do tego, na co pada
    float aside = max( - p.x, p.x - vAt.z );
    vec2 off = kind == 3 ? vec2( aside / 28.0, max( abs( p.y + 4.0 ) - 12.0, 0.0 ) / 26.0 ) : vec2( max( aside + 8.0, 0.0 ) / 24.0, p.y / 26.0 );
    float l = max( 0.0, 1.0 - length( off ) ) * ( 0.9 + 0.1 * sin( uTime * 2.3 ) ); l = floor( l * l * 6.0 + grid( p ) ) / 6.0;
    if ( l <= 0.0 ) discard; gl_FragColor = vec4( vec3( 0.62, 0.2, 0.04 ) * l, 0.0 );
  }
}`,
  };
  // Czwarta liczba w `at` mówi, co to: 0 = powierzchnia (x, z), 1 = przelew i przód (x, y, jak daleko od środka strugi), 2 = bąbel (jak gorący),
  // 3 = światło na ziemi obok (x, z, szerokość lawy), 4 = na platformie tuż nad nią (x, y, szerokość). W `mid` jest środek bąbla i jego numer.
  function molten(env, pools) {
    const pos = [], at = [], mid = [], index = [], size = pools.flatMap(() => BLOBS.map(() => 0));
    function quad(kind, x, corners, coords, centre = [0, 0, 0], who = 0) {
      const n = pos.length / 3, y = env.world.floor; index.push(n, n + 1, n + 2, n, n + 2, n + 3);
      corners.forEach((q, k) => {
        pos.push(x + q[0] * PX, y + q[1] * PX, q[2] * PX); at.push(coords[k][0], coords[k][1], coords[k][2] || 0, kind);
        mid.push(x + centre[0] * PX, y + centre[1] * PX, centre[2] * PX, who);
      });
    }
    // prostokąt leżący (y stałe) albo stojący (z stałe); extra = trzecia liczba w `at`, turn = przesunięcie wzoru
    const lying = (kind, x, [l, r], y, [z0, z1], turn, extra) =>
      quad(kind, x, [[l, y, z1], [r, y, z1], [r, y, z0], [l, y, z0]], [[l + turn, z1, extra], [r + turn, z1, extra], [r + turn, z0, extra], [l + turn, z0, extra]]);
    const upright = (kind, x, [l, r], [y0, y1], z, turn, extra, top = 0) =>
      quad(kind, x, [[l, y0, z], [r, y0, z], [r, y1, z], [l, y1, z]], [[l + turn, y0 - top, extra], [r + turn, y0 - top, extra], [r + turn, y1 - top, extra], [l + turn, y1 - top, extra]]);
    // struga: odcinek od (y0, z0) do (y1, z1), jasny środkiem
    const stream = (x, [l, r], y0, z0, y1, z1, turn) =>
      quad(1, x, [[l, y0, z0], [r, y0, z0], [r, y1, z1], [l, y1, z1]], [[l + turn, y0, -1], [r + turn, y0, 1], [r + turn, y1, 1], [l + turn, y1, -1]]);
    function bubble(x, c, r, who) {
      for (const [k0, k1, q, hot] of [[-0.1, 0.35, 1, 0.12], [0.35, 0.75, 0.9, 0.3], [0.75, 1.05, 0.66, 0.5], [1.05, 1.22, 0.34, 0.85]]) {
        const y0 = c[1] + r * k0, y1 = c[1] + r * k1, w = r * q, l = c[0] - w, m = c[0] + w, n = c[2] - w * 0.9, f = c[2] + w * 0.9;
        const face = (tone, corners) => quad(2, x, corners, corners.map(() => [tone, 0]), c, who);
        face(hot + 0.24, [[l, y1, f], [m, y1, f], [m, y1, n], [l, y1, n]]); face(hot, [[l, y0, f], [m, y0, f], [m, y1, f], [l, y1, f]]);
        face(hot + 0.1, [[l, y0, n], [l, y0, f], [l, y1, f], [l, y1, n]]); face(hot - 0.1, [[m, y0, f], [m, y0, n], [m, y1, n], [m, y1, f]]);
      }
    }
    pools.forEach(({ x, wide, flip, low }, p) => {
      const W = wide * N, H = BRIM, turn = p * 71, X = (v) => flip ? W - v : v;
      for (const span of [[-28, 0], [W, W + 28]]) lying(3, x, span, 0.5, [-40, 16], 0, W);
      if (low) upright(4, x, [low.left ? -16 : 0, low.right ? W + 16 : W], [N, N + 26], 21.6, 0, W, N);
      lying(0, x, [2, W - 2], H, [-15, 8], turn, 0); upright(1, x, [1, W - 1], [0, H], 8, turn, 0.35);
      for (const pour of POURS) {
        const span = pour.map(X).sort((a, b) => a - b);
        stream(x, span, 0, 13, H - 1.4, 13, turn); stream(x, span, H - 1.4, 13, H, 11, turn); stream(x, span, H, 11, H + 0.2, 8, turn); stream(x, span, 0.6, 16, 0.7, 13, turn);
      }
      BLOBS.forEach(([bx, bz, r], k) => bubble(x, [X(bx), H, bz], r, p * BLOBS.length + k));
    });
    const g = env.own(new THREE.BufferGeometry()), put = (name, list, n) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), n));
    put("position", pos, 3); put("at", at, 4); put("mid", mid, 4); g.setIndex(index);
    const mat = env.own(new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, side: THREE.DoubleSide, vertexShader: FLOW.vertex(size.length), fragmentShader: FLOW.fragment,
      uniforms: { uTime: VX.tex.uniforms.uTime, uSize: { value: size } } }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = "lava glow"; mesh.frustumCulled = false; env.scene.add(mesh);
    return size;
  }

  // Iskry i krople to własne cząstki
  const SPARK = { g: 0.0007, drag: 0.985, bounce: 0, from: 1, grow: 0, fade: 0.55, spin: 0.12, tumble: true };
  const GLOB = { g: -0.012, drag: 0.99, bounce: 0, from: 1, grow: 0, fade: 0.7, spin: 0.1, tumble: true }, FIRE = ["#ffe27a", "#ffae3c", "#ff6a1e"].map((c) => VX.dye(c)), SMOKE = VX.dye("#f1e8dc");
  function volcano(env) {
    const { world } = env, row = world.floorRow - 1, pools = [], lava = (c) => { const cell = world.cell(c, row); return !!cell && cell.type === "lava"; };
    for (let c = 0; c < world.cols; c++) if (lava(c) && !lava(c - 1)) {
      let wide = 1; while (lava(c + wide)) wide++;
      // low: tuż nad nią wisi platforma; left, right: czy sięga dalej na boki
      const low = world.block(c, row - 1) ? { left: !!world.block(c - 1, row - 1), right: !!world.block(c + wide, row - 1) } : null;
      pools.push({ x: c, wide, flip: pools.length % 2 === 1, low });
    }
    // Skorupa stoi na pasie gry, bo do niego należy, jak kolce w innych krainach; stąd nazwa, po której testy ją poznają
    const root = new THREE.Group(), mat = env.own(VX.tex.material()), tiny = new THREE.Vector3(PX, PX, PX); root.name = "spikes"; env.scene.add(root);
    const solidOf = (name, draw) => {
      const b = new VX.Builder(); pools.forEach(({ x, flip }, i) => { b.transform(new THREE.Matrix4().makeTranslation(x, world.floor, 0).scale(tiny)); draw(b, flip, i); });
      const mesh = new THREE.Mesh(env.own(b.geometry()), mat); mesh.name = name; root.add(mesh); return mesh;
    };
    solidOf("lava crust", crust).receiveShadow = true; solidOf("lava shade", shade).castShadow = true;
    const size = molten(env, pools), halo = VX.halos(env, pools.flatMap(({ x, wide, flip }) => POURS.map(([l, r]) => {
      const middle = (l + r) / 2, at = [x + (flip ? wide * N - middle : middle) * PX, world.floor + 0.5, 0.5];
      return { at, r: 0.62, color: "#ff6a20", power: 0.4, beat: 0.25, speed: 0.35, phase: x + l, cover: 0, pull: 0.1 };
    })));
    halo.mesh.name = "lava halos";

    let puffs = 0; const rnd = VX.rng(7), blobs = pools.flatMap((pool, p) => BLOBS.map(([bx, bz, r], k) => {
      const i = p * BLOBS.length + k; return { pool, i, x: pool.x + (pool.flip ? pool.wide * N - bx : bx) * PX, z: bz * PX, r: r * PX, life: 150 + k * 37, age: i * 53 % 190 };
    }));
    // krople rozchlapane z kręgu o promieniu r
    function splash(x, y, z, r, count, force) {
      for (let n = 0; n < count; n++) {
        const a = n / count * TAU, cos = Math.cos(a), sin = Math.sin(a);
        env.parts.fx.spawn(GLOB, x + cos * r, y, z + sin * r, cos * 0.016 * force, (0.05 + rnd() * 0.045) * force, sin * 0.012, 0.05 + rnd() * 0.04, 34, FIRE[n % 3], 1);
      }
    }
    // Jak bardzo bohater tkwi w lawie, 0..1: 0, gdy tylko stoi tuż obok, 1, zanim jego pysk minie boczną ścianę skorupy; z góry zaczyna się przed zanurzeniem
    function deep() {
      const { x, y } = env.hero; let into = -9; for (let i = 0; i < pools.length; i++) into = Math.max(into, Math.min(x - pools[i].x, pools[i].x + pools[i].wide - x));
      return smoothstep(-0.375, -0.05, into) * (1 - smoothstep(1, 1.8, y - world.floor));
    }
    const far = ({ x, wide }) => Math.abs(env.look.x - x - wide / 2) > env.frame.cols / 2 + wide / 2 + 1;      // poza obrazem, także w szerokim oknie
    return {
      deep,
      // Kto wpadnie, ten rozchlapuje lawę. Obraz bohatera bywa o dwa kroki za grą, więc miejsce jest z gry
      on(type) {
        if (type !== "hurt" || !env.parts.fx) return;
        const h = env.world.hero, x = world.x(h.x + h.w / 2), r = 0.3; if (world.y(h.y + h.h) > world.floor + 1.1) return;
        for (const p of pools) if (x > p.x - 0.4 && x < p.x + p.wide + 0.4) splash(clamp(x, p.x + r, p.x + p.wide - r), world.floor + 0.95, 0.1, r, 14, 1.25);
      },
      tick() {
        const { fx } = env.parts; if (!fx) return;
        for (let i = 0; i < blobs.length; i++) {                   // bąbel puchnie, drży i pęka; pod platformą zostaje mały, bo nie ma miejsca
          const b = blobs[i]; if (far(b.pool)) continue;
          b.age++; size[i] = b.age < b.life ? smoothstep(0.25, 0.95, b.age / b.life) * (b.pool.low ? 0.4 : 1) * (1 + Math.sin(b.age * 0.5) * 0.05) : 0;
          if (b.age >= b.life) { b.age = 0; if (!b.pool.low) splash(b.x, world.floor + BRIM * PX + b.r * 0.6, b.z, b.r * 0.7, 7, 1); }
        }
        for (let i = 0; i < pools.length; i++) {
          const { x, wide, low } = pools[i], h = env.hero;
          // kto w niej tkwi, ten dymi; pod platformą, gdzie go nie widać, po dymie wiadomo, gdzie jest
          if (h.x > x && h.x < x + wide && h.y < world.floor + 0.8 && !env.world.dead && ++puffs % 3 === 0) {
            fx.spawn(VX.bits.PUFF, h.x + (rnd() - 0.5) * 0.5, world.floor + 0.9, low ? 0.66 : -0.6, (rnd() - 0.5) * 0.01, 0.024 + rnd() * 0.02, low ? 0.003 : 0, 0.13 + rnd() * 0.1, 34, SMOKE);
          }
          if (far(pools[i]) || rnd() > 0.09) continue;
          fx.spawn(SPARK, x + 0.15 + rnd() * (wide - 0.3), world.floor + (low ? 0.7 : 0.98), low ? 0.6 : (rnd() - 0.6) * 0.6,
            (rnd() - 0.5) * 0.01, 0.012 + rnd() * 0.014, low ? 0.004 : 0, 0.03 + rnd() * 0.03, 60 + rnd() * 50, FIRE[Math.floor(rnd() * 3)], 1);
        }
      },
    };
  }

  // Po wygranej odsuwa się od drzwi, które się dla niej otwierają, i ogląda się na nie. world.hero jest już wtedy kopią bohatera tylko
  // do obrazu (patrz settle w view.js), więc gra o tym nie wie
  const ASIDE = 1.15, STROLL = 2.6;                                // ile klocków za lewym brzegiem pola domu staje; piksele gry na krok
  function homecoming(env) {
    const { world, world: { floorRow: row } } = env; let home = 0; while (home < world.cols && (world.cell(home, row - 1) || {}).type !== "home") home++;
    return () => {
      const { won, hero: h } = env.world; if (!won || h === player || !h.onGround) return;      // env.world po restarcie jest nowy
      const way = (home + ASIDE) * TILE - h.x - h.w / 2;
      if (Math.abs(way) > STROLL) { h.facing = Math.sign(way); h.vx = h.facing * STROLL; h.x += h.vx; } else { h.vx = 0; h.facing = -1; }
    };
  }

  VX.add("dinoCast", (env) => {
    if (env.parts.hero) env.parts.hero.head = { ahead: -0.1, up: 1.42 };      // gwiazdki po trafieniu krążą nad głową krowy
    const lava = volcano(env), mount = rides.get(env), arrive = homecoming(env);
    return { on: lava.on, tick() { lava.tick(); arrive(); }, update(dt) { if (mount) mount(lava.deep(), dt); } };
  }, "dino");
})();
