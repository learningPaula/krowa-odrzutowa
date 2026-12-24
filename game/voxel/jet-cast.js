// ==========================================================================
//  Kraina 3, Krowa z Jetpackiem: krowa pilotka i małe roboty z kadłuba.
//
//  Kompozycja: jest jedna bohaterka i trzech cichych pomocników.
//    Krowa ma na sobie jedyną dużą czerwień i jedyny ogień w krainie: biel, czerwień szalika i kapsli, żółte gogle. Plecak jest większy od jej tułowia, twarz zostaje odkryta.
//    Roboty są białoszare i niskie, stoją na tylnych rzędach kadłuba, za pasem gry, tak rzadko, że w zwykłym kadrze widać jednego albo dwa:
//    Oko (kamera na wysięgniku) przy starcie, w kolumnie 2, i drugie w 33; Szorek (szczotka) jeździ po 17-21; Łatek (krab z palnikiem) pracuje w 38 i 41.
//
//  Co dziecko zapamięta:
//    1. dwie wielkie butelki mleka z czerwonymi kapslami na grzbiecie; mleko w nich chlupie i zawsze trzyma poziom
//    2. gogle: na ziemi uniesione na czoło, przy starcie spadają na oczy
//    3. dwa płomienie z klocków, a za nimi ślad białych obłoczków, który zostaje w powietrzu
//    4. robot, który uchyla przed krową pokrywy jak kapelusza i czeka, aż ona przejdzie
// ==========================================================================
"use strict";
(() => {
  const TAU = Math.PI * 2;
  const { clamp, lerp, smoothstep, approach, hash } = VX, { soft, both, Spring, curb, pulse } = VX.rig;
  const P = VX.puppet("jetCast", "jet"), { skin } = P;

  // ---------- kolory, od cienia do światła ----------
  const STEEL = ["#3a4356", "#586479", "#7f8da3", "#a9b7c8", "#d3dde7", "#f4f8fb"];
  const DARK = ["#191d2a", "#272d3d", "#394154", "#525d73", "#76839a"];
  const COPPER = ["#5e2a16", "#8f4320", "#c06a30", "#e39a55", "#f8cb92"];
  const LEATHER = ["#3a2116", "#57331f", "#784829", "#996137", "#ba7f49", "#d8a56a"];
  const FLEECE = ["#b79e80", "#d8c3a2", "#efe1c6", "#fdf6e6"];
  const BRASS = ["#7c4a10", "#b57718", "#e3a52c", "#f9cf55", "#fff0a0"];
  const GLASS = ["#5d9dc4", "#8cc6e4", "#bfe6f7", "#f2fcff"];
  const MILK = ["#d9c7bd", "#efe2d3", "#fdf6e9", "#ffffff"];
  const BLUE = ["#143a80", "#1f59b8", "#3380e2", "#7dbcff"];
  const RED = ["#7d1520", "#aa202b", "#d93537", "#f25c4b", "#ff9478"];
  const ORANGE = ["#8a3d0c", "#c4601a", "#f28a2e", "#ffb35c", "#ffd9a0"];
  const FIRE = ["#ff6a14", "#ff8f22", "#ffb937", "#ffe27a", "#fffbe0"];

  // ---------- skóry ----------
  const grain = (x, y, z) => hash(Math.floor(x), Math.floor(y), Math.floor(z), 9);
  const lit = (id, v) => id === "top" ? v + 0.2 : id === "bottom" ? v - 0.25 : v;
  const plain = (ramp, v) => (x, y, z, id) => [ramp, lit(id, v)];
  const hide = (v) => (x, y, z, id) => [LEATHER, lit(id, v) - (grain(x, y, z) < 0.14 ? 0.16 : 0)];
  // okrągłe rzeczy ze szkła i stali: z lewej jasna smuga, prawy brzeg w cieniu
  const barrel = (ramp, v, r) => (x, y, z, id) => {
    if (id === "top" || id === "bottom") return [ramp, lit(id, v)];
    const u = (id === "front" || id === "left" ? 1 : -1) * (id === "front" || id === "back" ? x : z) / r;
    return [ramp, v + (u < -0.6 ? 0 : u < -0.1 ? 0.26 : u > 0.6 ? -0.22 : 0)];
  };

  // ---------- butelka: stoi na (0, 0, 0), oś pionowo; pod nią dysza ----------
  const R = 3.6, MOUTH = -4.6;                                     // pół szerokości szkła; wylot dyszy
  const BASE = 1.8, NECK = 10.4, EDGE = 0.8;                       // szkło z mlekiem: od, do; grubość jego krawędzi
  const tube = (r, y0, y1, k = 0.5) => soft(-r, y0, -r, r, y1, r, k);      // k mniejsze niż połowa wysokości
  const post = (a, c) => [Math.min(a * R, a * (R - EDGE)), BASE - 0.4, Math.min(c * R, c * (R - EDGE)), Math.max(a * R, a * (R - EDGE)), NECK + 0.4, Math.max(c * R, c * (R - EDGE))];
  const BOTTLE = [
    skin(tube(1.7, -1.6, 0.4), barrel(COPPER, 0.55, 1.7)),
    skin([...tube(2.4, -3, -1.4), ...tube(3.2, MOUTH, -2.8)], (x, y, z, id) => id === "bottom" ? [COPPER, 0.1] : y < MOUTH + 1 ? [COPPER, 0.6] : barrel(DARK, 0.6, 3.2)(x, y, z, id)),
    skin(tube(R + 0.2, 0, BASE), barrel(STEEL, 0.5, R)),
    skin([post(1, 1), post(1, -1), post(-1, 1), post(-1, -1)], (x, y, z, id) => [GLASS, id === "front" || id === "back" ? 0.35 : 0.6]),
    skin([...tube(R - 0.3, NECK, NECK + 1.1, 0.4), ...tube(2.7, NECK + 1, NECK + 2, 0.4), ...tube(2, NECK + 1.8, NECK + 3.2, 0.4)], barrel(GLASS, 0.55, 3)),
    skin(tube(2.9, NECK + 3, NECK + 5.4, 0.6), (x, y, z, id) => {      // kapsel, dołem karbowany
      const [ramp, v] = barrel(RED, 0.55, 2.9)(x, y, z, id);
      return [ramp, v - (y < NECK + 4 && (Math.floor(x + z + 20) & 1) ? 0.22 : 0)];
    }),
    skin(both([[-2.3, 6, R - 0.35, -1.3, 9.4, R - 0.05], [-1.3, 7.6, R - 0.35, -0.6, 9.4, R - 0.05]]), plain(GLASS, 0.99), { glow: 0.3 }),      // odblask
  ];
  const COLS = 4, INSIDE = R - 0.4, CW = INSIDE * 2 / COLS, HIGH = NECK - BASE - 0.05, FULL = 5.7;      // mleko to cztery słupki, razem schodkowa tafla; najwyższy i średni
  const SHINE = [0.6, 0.99, 0.7, 0.3];                             // jasność słupków od przodu; od tyłu na odwrót
  const POUR = SHINE.map((v, i) => [skin([[-INSIDE + i * CW, 0, -INSIDE, -INSIDE + (i + 1) * CW, 1, INSIDE]],
    (x, y, z, id) => [MILK, id === "top" ? 0.99 : id === "front" ? v : id === "back" ? SHINE[COLS - 1 - i] : 0.55])]);

  // ---------- stelaż: zawias w (0, 0, 0), x = 0 to strona grzbietu ----------
  const AX = -4.5, BZ = 5.1, SIDE = BZ + R, REAR = AX - R;         // oś butelki: x, z; najdalsze brzegi butelek
  const DX = -8, DY = 14.2;                                       // środek zegara na biodrze
  const OUTFIT = {
    pack: { at: [0, 0, 0], skins: [
      skin([[-1, -1, -5, 1, 1, 5]], plain(DARK, 0.6)),
      skin([[-1.2, 0.6, -4.8, 0.3, 10.4, 4.8]], (x, y, z, id) => [STEEL, lit(id, 0.55) - (Math.abs(Math.abs(z) - 3.5) < 0.6 && Math.floor(y) % 3 === 1 ? 0.35 : 0)]),
      skin([[REAR - 0.5, 3, 1.2 - SIDE, REAR + 0.1, 4.5, SIDE - 1.2], ...both([[REAR + 1.2, 3, SIDE - 0.1, -0.2, 4.5, SIDE + 0.5], [REAR, 3, SIDE - 1.2, REAR + 1.2, 4.5, SIDE]])],
        (x, y, z, id) => [ORANGE, lit(id, 0.6) - (Math.floor(x + z + 40) % 4 === 0 ? 0.14 : 0)]),
      skin(both([[-1.4, 10.2, 1.3, -0.2, 13.4, 2.5]]), plain(STEEL, 0.5)), skin([[-1.7, 12.9, -2.7, 0.1, 14.5, 2.7]], plain(ORANGE, 0.6)),
    ] },
    bottleR: { at: [0, 0, 0], parent: "pack", skins: BOTTLE }, bottleL: { at: [0, 0, 0], parent: "pack", skins: BOTTLE },
    goggles: { at: [3, 23.2, 0] }, lens: { at: [3, 23.2, 0], parent: "goggles" },
    needle: { at: [DX, DY, 0], skins: [skin(both([[DX - 0.35, DY - 0.35, 7.5, DX + 0.35, DY + 2.1, 7.8]]), plain(DARK, 0.1))] },
    sleeve: { at: [-1.8, 21, 0], skins: [skin(both([[-2.8, 20.4, 2, -0.8, 24.4, 4]]), plain(DARK, 0.6))] },
    rod: { at: [-1.8, 21, 0], parent: "sleeve", skins: [skin(both([[-2.3, 21, 2.5, -1.3, 22, 3.5]]), plain(STEEL, 0.9))] },
  };
  for (const s of ["R", "L"]) for (let i = 0; i < COLS; i++) OUTFIT["milk" + s + i] = { at: [0, 0, 0], parent: "bottle" + s, skins: POUR[i] };

  // gogle narysowane tak, jak leżą na oczach
  const E0 = 1.1, E1 = 6.7, Y0 = 19.9, Y1 = 26.5;                  // otwór na oko
  const rim = [[13.2, Y1, E0, 15, Y1 + 1.1, E1], [13.2, Y0 - 1.1, E0, 15, Y0, E1], [13.2, Y0 - 0.2, E1, 15, Y1 + 0.2, E1 + 1.1], [13.2, Y0 - 0.2, E0 - 1, 15, Y1 + 0.2, E0]];
  OUTFIT.goggles.skins = [
    skin(both(rim), (x, y, z, id) => [BRASS, id === "right" ? (y > 25 ? 0.8 : y < 21 ? 0.4 : 0.6) : lit(id, 0.5)]),
    skin([...both([[2.6, 22.2, 7.75, 13.8, 24.2, 8.35]]), [1.6, 22.2, -8.3, 2.7, 24.2, 8.3]], (x, y, z, id) => [LEATHER, id === "top" ? 0.5 : 0.25]),
    skin(both([[12.6, 22, 7.7, 14.2, 24.4, 8.6]]), plain(BRASS, 0.5)),
    skin(both([[14.4, Y1 - 2, E1 - 1, 14.7, Y1 - 0.2, E1 - 0.2], [14.4, Y1 - 1, E1 - 2.2, 14.7, Y1 - 0.2, E1 - 1]]), plain(GLASS, 0.99), { glow: 0.5 }),      // odblask w rogu szkła
  ];
  OUTFIT.lens.skins = [skin(both([[13.6, Y0, E0, 14.3, Y1, E1]]), (x, y, z, id) => {
    const a = Math.floor(z - (z > 0 ? E0 : -E1)), b = Math.floor(Y1 - y);                  // piksel szkła od lewego górnego rogu patrzącej krowy
    return id === "right" && b < 3 && a > 2 && a + 2 - b > 2 ? [GLASS, 0.99] : [BLUE, b < 2 ? 0.75 : b < 4 ? 0.55 : 0.35];
  })];

  // szalik: z karku wiszą dwa końce, dłuższy i krótszy
  const LINK = 3.7, TAILS = { long: [3, 1.5, 18.2], short: [2, 3.6, 17] };
  const knit = (x, y, z, id) => [RED, lit(id, 0.55) - (Math.floor(x + 40) & 1 ? 0.12 : 0)];
  for (const [name, [links, x, top]] of Object.entries(TAILS)) for (let i = 0; i < links; i++) {
    const y = top - i * LINK, w = 1.65 + i * 0.12, last = i === links - 1;
    OUTFIT[name + i] = { at: [x, y, 0], parent: i ? name + (i - 1) : undefined, skins: [
      skin([[x - w, y - LINK - 0.4, -0.6 + i * 0.02, x + w, y + 0.5, 0.6 + i * 0.02]], (a, b, c, id) => last && b < y - 1.2 && b > y - 2.8 ? [MILK, lit(id, 0.8)] : knit(a, b, c, id)),
      ...(last ? [skin([-1.2, 0, 1.2].map((d) => [x + d - 0.45, y - LINK - 1.7, -0.45, x + d + 0.45, y - LINK - 0.3, 0.45]), plain(MILK, 0.7))] : []),
    ] };
  }

  // ---------- to, co się względem krowy nie rusza ----------
  const DIAL = (x, y, z, id) => {
    if (id !== "front" && id !== "back") return [BRASS, lit(id, 0.5)];
    const a = Math.abs(x - DX), b = y - DY;
    if (Math.max(a, Math.abs(b)) > 2.1 || a > 1.1 && Math.abs(b) > 1.1 && a + Math.abs(b) > 3.4) return [BRASS, b > 0.5 ? 0.75 : 0.45];
    return b > 1 && (x - DX) * (id === "front" ? 1 : -1) < -0.4 ? [RED, 0.8] : [FLEECE, 0.99];      // czerwone pole z lewej, tam gdzie wskazówka w spoczynku
  };
  const HARNESS = [
    skin([[-9.9, 19.3, -5.6, -0.9, 21.5, 5.6]], (x, y, z, id) => {      // siodło, brzegiem szew
      if (id === "top" && (Math.abs(z) > 4.4 || x < -9 || x > -2)) return [LEATHER, (Math.floor(x + z) & 1) ? 0.95 : 0.55];
      return [LEATHER, lit(id, 0.4) - (grain(x, y, z) < 0.14 ? 0.14 : 0)];
    }),
    skin([[0.3, 20.1, -6.6, 2.1, 21.1, 6.6], [0.3, 6.3, -6.6, 2.1, 7.1, 6.6], ...both([[0.3, 6.6, 6.55, 2.1, 20.8, 7.2]])], hide(0.5)),
    skin(both([[-9.4, 8.6, 6.05, -7.6, 20.2, 6.7]]), hide(0.5)),
    skin(both([[-0.1, 9.4, 7.1, 2.5, 12, 7.65]]), plain(BRASS, 0.6)),
    skin(both([[DX - 2.1, DY - 3.1, 6.5, DX + 2.1, DY + 3.1, 7.5], [DX - 3.1, DY - 2.1, 6.5, DX - 2.1, DY + 2.1, 7.5], [DX + 2.1, DY - 2.1, 6.5, DX + 3.1, DY + 2.1, 7.5]]), DIAL),
    skin([...soft(-0.4, 14.2, -7.7, 3.8, 22.6, 7.7), [1.4, 10.4, -6.1, 6.2, 14.6, 6.1]],
      (x, y, z, id) => [RED, lit(id, 0.55) - (Math.floor((id === "top" ? z : y) + x * 0.5 + 40) % 3 === 0 ? 0.16 : 0)]),
  ];
  const CAP = [
    skin([...soft(1.9, 21, -7.6, 11.4, 28.5, 7.6), [1.9, 15.4, -7.3, 3.4, 22, 7.3]],
      (x, y, z, id) => [LEATHER, id === "top" ? (Math.abs(z) < 0.6 ? 0.45 : 0.85) : lit(id, 0.6) - (grain(x, y, z) < 0.12 ? 0.14 : 0)]),
    skin(both([[3.6, 15.6, 7, 9.4, 21.6, 7.75]]), (x, y, z, id) => [LEATHER, lit(id, 0.6) - (y < 16.6 || x < 4.6 || x > 8.4 ? (Math.floor(x + y) & 1 ? -0.2 : 0.1) : 0)]),
    skin([[11.2, 26.9, -7.3, 12.7, 29, 7.3], ...both([[11.2, 18.4, 6.9, 12.7, 27.4, 8]])], (x, y, z, id) => [FLEECE, lit(id, 0.6) - (grain(x, y, z) < 0.3 ? 0.25 : 0)]),
  ];

  // ---------- płomień: trzy klocki jeden pod drugim, od białego do pomarańczowego, i dwa języczki po bokach ----------
  const heat = (from, to, y0) => (x, y) => [FIRE, y > y0 ? from : to];
  const CORE = 6, MID = 6.6, GLOW = { glow: 1 };                 // długości dwóch pierwszych klocków
  const BLAZE = {
    core: skin(soft(-2.5, -CORE - 0.6, -2.5, 2.5, 0.9, 2.5, 0.6), heat(0.99, 0.72, -3.2), GLOW),
    mid: skin(soft(-1.8, -MID - 0.6, -1.8, 1.8, 0, 1.8, 0.5), heat(0.55, 0.35, -3.2), GLOW),
    tip: skin([[-1.1, -5, -1.1, 1.1, 0, 1.1]], heat(0.2, 0.05, -2.4), GLOW),
    lip: skin([[-3.35, 0, -2.6, 3.35, 0.8, 2.6], [-2.6, -0.12, -3.35, 2.6, 0.9, 3.35]], plain(FIRE, 0.1), { glow: 0.6 }),
    lick: skin([[-0.7, -2.6, -0.7, 0.7, 0, 0.7]], heat(0.35, 0.15, -1), GLOW),
  };
  const PARTS = { core: BLAZE.core, mid: BLAZE.mid, tip: BLAZE.tip, lickA: BLAZE.lick, lickB: BLAZE.lick, lip: BLAZE.lip }, JET = {};
  for (const s of ["R", "L"]) for (const [name, look] of Object.entries(PARTS)) JET[name + s] = { at: [0, 0, 0], skins: [look] };

  // ---------- roboty z kadłuba: małe, białoszare, z błękitnym okiem ----------
  const SHELL = ["#8894a8", "#b1bccb", "#d3dce5", "#eef3f7", "#ffffff"], PLATE = ["#4b566a", "#626e84", "#7e8ba1", "#9eabbd"], EYE = ["#1c4a66", "#2f9cc4", "#5fe6ff", "#d9fbff"];
  const shell = (v, stripe = () => false) => (x, y, z, id) => stripe(x, y, z) ? [ORANGE, lit(id, 0.55)] : [SHELL, lit(id, v) - (grain(x, y, z) < 0.05 ? 0.12 : 0)];
  const pupil = (rows) => P.picture(rows[0].length, rows.length, (x, y) => rows[y][x] === "#" ? [EYE, 0.7] : rows[y][x] === "+" ? [EYE, 0.95] : [PLATE, 0.05]);
  const MOODS = { open: pupil([".......", ".+#.+#.", ".##.##.", "......."]), shut: pupil([".......", ".......", ".##.##.", "......."]), happy: pupil([".......", ".##.##.", ".#.#.#.", "......."]) };
  const moods = (x, y) => Object.fromEntries(Object.entries(MOODS).map(([name, pic]) => [name, (b) => P.decal(b, pic, [x, y, 0], "right", { glow: 0.7 })]));

  // Szorek: jeździ tam i z powrotem i szoruje pokład okrągłą szczotką
  const SWEEPER = {
    body: { at: [0, 0, 0], skins: [
      skin(both([[-6.4, 0, 3.4, 4.6, 3.2, 6.6]]), (x, y, z, id) => [PLATE, (Math.floor(x + 20) % 3 === 0 ? 0.1 : 0.45) + (id === "top" ? 0.2 : 0)]),
      skin(soft(-6.8, 2.2, -6, 5.6, 8.8, 6, 1.4), shell(0.72, (x, y) => y > 4 && y < 5.2 && x < 4)),
      skin([[5.2, 3.8, -4.4, 6.2, 8, 4.4]], plain(PLATE, 0.15)),
      skin(both([[4.4, 1.4, 6, 9, 2.8, 7]]), plain(PLATE, 0.6)),
    ] },
    face: { at: [6.3, 5.9, 0], parent: "body", looks: moods(6.3, 5.9) },
    lid: { at: [-4, 8.8, 0], parent: "body", skins: [                // pokrywa z uchwytem i antenką
      skin([[-4.6, 8.8, -4, 3, 10.2, 4], [-1.8, 10.2, -1.2, 0.4, 11.2, 1.2]], shell(0.8, (x, y) => y > 10.2)),
      skin([[-4.2, 10, 2.4, -3.4, 14, 3.2]], plain(PLATE, 0.6)), skin([[-4.5, 14, 2.1, -3.1, 15.4, 3.5]], plain(EYE, 0.7), { glow: 0.8 }),
    ] },
    brush: { at: [8.6, 2.6, 0], parent: "body", skins: [
      skin([[6.2, 1.7, -5.9, 11, 3.5, 5.9], [7.7, 0.2, -5.9, 9.5, 5, 5.9]], (x, y, z, id) => [BLUE, 0.55 + ((Math.floor(z + 40) & 1) ? 0.25 : 0) - (id === "front" || id === "back" ? 0.2 : 0)]),
    ] },
  };
  // Łatek: robot krab; chodzi bokiem, przysiada i łata poszycie niebieskim światełkiem
  const CROUCH = 1.2;                                              // o tyle niżej jest jego tułów przy pracy
  const CRAB = {
    body: { at: [0, 6, 0], skins: [skin(soft(-4.8, 2.8, -7, 5, 8, 7, 1.6), shell(0.72, (x, y, z) => Math.abs(z) > 5)), skin([[-3, 7.8, -3.4, 2.4, 9, 3.4]], shell(0.6))] },
    eyes: { at: [1.4, 9, 0], parent: "body", skins: [
      skin(both([[0.6, 8, 1.7, 2, 11.4, 3.1]]), plain(PLATE, 0.6)), skin(both([[-0.4, 11, 0.7, 3, 14.4, 4.1]]), shell(0.85)),
      skin(both([[2.9, 11.8, 1.3, 3.4, 13.8, 3.5]]), (x, y) => [EYE, y > 12.8 ? 0.95 : 0.45], { glow: 0.5 }),
    ] },
    mask: { at: [1, 10, 0], parent: "body", skins: [skin([[3.6, 10.4, -5, 4.4, 15, 5]], (x, y, z) => y > 12 && y < 13.8 && Math.abs(z) < 3.6 ? [EYE, 0.1] : [PLATE, 0.5])] },
    torch: { at: [3, 6, 6.4], parent: "body", skins: [
      skin([[2, 5, 6, 4, 7, 10.4]], shell(0.55)), skin([[1.7, 2.4, 9.6, 4.3, 7.6, 12]], plain(PLATE, 0.5)), skin([[2.4, 1.8, 10.2, 3.6, 2.6, 11.4]], plain(ORANGE, 0.6)),
    ] },
    claw: { at: [3, 6, -6.4], parent: "body", skins: [
      skin([[2, 5, -10.4, 4, 7, -6]], shell(0.55)), skin([[1.4, 6.4, -13, 4.6, 10.4, -8.6], [1.4, 10.2, -13, 4.6, 13.6, -11.6], [1.4, 10.2, -10, 4.6, 12.6, -8.6]], shell(0.8, (x, y) => y > 11.6)),
    ] },
    arc: { at: [3, CROUCH, 10.8], parent: "body", skins: [            // jasny punkt pod palnikiem
      skin([[1.9, CROUCH, 9.7, 4.1, CROUCH + 1, 11.9], [2.5, CROUCH, 10.3, 3.5, CROUCH + 2, 11.3]], plain(EYE, 0.99), { glow: 1 }),
    ] },
  };
  for (const [side, k] of [["R", 1], ["L", -1]]) for (let i = 0; i < 3; i++) {
    const x = -3.2 + i * 3, box = (z0, z1, y0, y1, w) => [x - w, y0, Math.min(z0 * k, z1 * k), x + w, y1, Math.max(z0 * k, z1 * k)];
    CRAB["leg" + side + i] = { at: [x, 5, 6 * k], parent: "body", skins: [skin([box(6, 9.6, 4.6, 6.4, 0.9), box(8.4, 10, 0, 5, 0.8)], shell(0.45, (a, y) => y < 1.2))] };
  }
  // Oko: kamera na wysięgniku, nie spuszcza krowy z oka
  const CAMERA = {
    foot: { at: [0, 0, 0], skins: [skin([[-4.4, 0, -4.4, 4.4, 1.4, 4.4], [-2.6, 1.4, -2.6, 2.6, 2.8, 2.6]],
      (x, y, z, id) => [PLATE, lit(id, 0.5) + (id === "top" && Math.abs(Math.abs(x) - 3.2) < 0.7 && Math.abs(Math.abs(z) - 3.2) < 0.7 ? 0.25 : 0)])] },      // śruby w rogach
    post: { at: [0, 2.6, 0], parent: "foot", skins: [skin([[-1.2, 2.6, -1.2, 1.2, 15, 1.2]], shell(0.62)), skin([[-1.6, 5.4, -1.6, 1.6, 6.8, 1.6]], plain(ORANGE, 0.6))] },
    neck: { at: [0, 15, 0], parent: "post", skins: [skin([[-1.8, 14.4, -1.8, 1.8, 16.4, 1.8], ...both([[-1.2, 15.6, 3.6, 1.2, 19.4, 4.4]]), [-1.2, 15.4, -4.4, 1.2, 16.4, 4.4]], plain(PLATE, 0.6))] },
    head: { at: [0, 18.6, 0], parent: "neck", skins: [
      skin(soft(-5.4, 16.2, -3.5, 4, 21.6, 3.5), shell(0.75, (x) => x < -3.4)),
      skin([[3.8, 16.7, -2.6, 5.4, 21.1, 2.6]], (x, y, z, id) => {
        if (id !== "right") return [PLATE, lit(id, 0.4)];
        return Math.max(Math.abs(y - 18.9), Math.abs(z)) < 1.7 ? [EYE, y > 19.2 && z < -0.2 ? 0.99 : 0.6] : [PLATE, 0.05];
      }, { glow: 0.25 }),
      skin([[-2, 21.4, -2.9, 6.4, 22.2, 2.9]], shell(0.8)),
    ] },
    lid: { at: [5.5, 21, 0], parent: "head", skins: [skin([[5.35, 16.8, -2.5, 5.6, 21, 2.5]], plain(PLATE, 0.7))] },
  };
  P.pack();

  // barwy cząstek
  const dyes = (...list) => list.map((hex) => VX.dye(hex));
  const BLAZING = dyes("#ffd75e", "#ffab35", "#ff7a1c"), SPARK = VX.dye("#d8f4ff");
  const WHITE = dyes("#ffffff", "#f3f7fd", "#dbe5f1"), GREY = dyes("#c9d0da", "#aab3c0"), SOOT = dyes("#656775", "#4b4d5a", "#363742");

  const crews = new WeakMap();                                     // env → strój i to, co się z nim dzieje; ride() go tworzy, moduł jetCast dokłada ogień i dym

  VX.theme("jet", { ride: (env, cow) => {
    const { me, pose } = cow;
    // rzecz noszona na sztywno, a przy okazji: grupa three.js tej części krowy i przesunięcie jej osi obrotu
    function wear(part, skins, name) {
      let at = null;
      const mesh = cow.wear(part, (b) => { at = b.m.elements.slice(12, 15); for (const s of skins) P.build(b, s, [0, 0, 0]); }, name);
      return { group: mesh.parent, at };
    }
    const body = wear("body", HARNESS, "harness"), head = wear("head", CAP, "cap");
    const mat = VX.rig.material(env); mat.userData.flash = cow.mat.userData.flash; mat.color = cow.mat.color;      // błyska razem z krową
    const { mesh, dolls: [kit] } = P.troupe(env, [OUTFIT], { name: "outfit", mat });
    let hero = body.group; while (hero.parent !== env.scene) hero = hero.parent;
    hero.add(mesh);
    const hang = (name, to, [x, y, z] = OUTFIT[name].at) => { to.group.add(kit[name]); kit[name].position.set(x + to.at[0], y + to.at[1], z + to.at[2]); };
    const HINGE = [-8.8, 21.8, 0], PICK = 7.4;                      // zawias plecaka na siodle; jak daleko od niego, wzdłuż butelek, jest środek kilofa
    hang("pack", body, HINGE); hang("goggles", head);
    for (const name of ["needle", "sleeve", "long0", "short0"]) hang(name, body);
    const bottles = [kit.bottleR, kit.bottleL], milk = ["R", "L"].map((s) => Array.from({ length: COLS }, (_, i) => kit["milk" + s + i]));
    bottles.forEach((bone, i) => bone.position.set(AX, 0, i ? -BZ : BZ));
    const tails = Object.entries(TAILS).map(([name, [links]]) => Array.from({ length: links }, (_, i) => kit[name + i]));
    const up = kit.goggles.position.clone(), spot = kit.pack.position.x;

    const lens = new Spring(3.4, 0.4), slosh = new Spring(1.5, 0.2), rise = new Spring(3.8, 0.5), DEG = Math.PI / 180;      // gogle, mleko, kąt plecaka
    const crew = { me, hero, mat, bottles, flying: false, hiccup() { rise.v += 1.6; chop = 0.9; } };      // flying: od startu do lądowania
    crews.set(env, crew);
    // ile czego widać w pozie, 0..1: lot, ciąg, spadanie po locie, niski sufit, ściana za ogonem; dalej drżenie butelek, czas od lądowania, wysokość fal na mleku (piksele)
    let fly = 0, thrust = 0, glide = 0, low = 0, snug = 0, rattle = 0, landT = 9, chop = 0;

    // ile miejsca jest nad krową i nad plecakiem, który wystaje za nią
    const headroom = () => { const { x, y } = env.hero; return VX.rig.room(env.world, y, x - (me.near > 0 ? 0.95 : 0.4), x + (me.near > 0 ? 0.4 : 0.95)); };

    // Tafla mleka jest pozioma w świecie, jakkolwiek leży butelka, a mleka nie ubywa. tilt: pochylenie butelek, way: -1 = do góry dnem.
    // Szuka takiego poziomu, przy którym w czterech słupkach mieści się tyle mleka, ile go jest.
    function pour(tilt, way, t) {
      if (Math.abs(way) < 0.2) return;                               // w połowie przewrotu: zostaje, jak było
      const x = Math.sin(tilt) * Math.sign(way), y = Math.cos(tilt) * Math.sign(way), k = Math.max(0.04, Math.abs(y));
      let lo = -20, hi = 20;
      for (let n = 0; n < 14; n++) {
        const mid = (lo + hi) / 2; let sum = 0;
        for (let i = 0; i < COLS; i++) sum += clamp((mid - ((i + 0.5) * CW - INSIDE) * x) / k, 0, HIGH);
        if (sum < FULL * COLS) lo = mid; else hi = mid;
      }
      for (let b = 0; b < 2; b++) for (let i = 0; i < COLS; i++) {
        const bone = milk[b][i], h = clamp((lo - ((i + 0.5) * CW - INSIDE) * x) / k + Math.sin(t * (5 + chop * 9) + i * 1.9 + b) * chop, 0.05, HIGH);
        bone.scale.y = h; bone.position.y = y < 0 ? BASE + HIGH - h : BASE;      // do góry dnem mleko jest przy kapslu
      }
    }

    return {
      acts: [["look", 2.6], ["chew", 3], ["lick", 1.7], ["look", 2.2]],      // na stalowym pokładzie nie ma trawy
      reset() {
        crew.flying = false; fly = thrust = glide = low = snug = rattle = chop = 0; landT = 9;
        lens.set(0); slosh.set(0); rise.set(30 * DEG);
        pose.sit = pose.pitch = pose.bob = 0;
      },
      on(type) {
        if (type === "land") { rise.v -= crew.flying ? 5 : 2.5; chop = 1.1; if (crew.flying) landT = 0; }
        if (type === "hurt") { rattle = 1; chop = 1.4; }
        if (type === "death") rattle = 1.6;
      },
      update(dt) {
        const w = env.world, h = w.hero, t = VX.clock.t, jet = h.jetting, turn = body.group.rotation.z;
        const wall = w.block(Math.floor(env.hero.x - me.near * 0.8), w.rows - 1 - Math.floor(env.hero.y + 0.5));
        if (jet) crew.flying = true; else if (me.ground || me.dead) crew.flying = false;
        fly = approach(fly, crew.flying ? 1 : 0, crew.flying ? 9 : 18, dt); thrust = approach(thrust, jet ? 1 : 0, jet ? 12 : 6, dt);
        glide = approach(glide, crew.flying && !jet ? smoothstep(-0.1, 0.5, me.fall) : 0, 10, dt);
        low = approach(low, me.dead ? 0 : 1 - smoothstep(1.15, 2.1, headroom()), 16, dt); snug = approach(snug, wall && !me.dead ? 1 : 0, 12, dt);
        rattle = approach(rattle, 0, 2.2, dt); landT += dt;

        // Ściana za ogonem, zwykle w szybie, który sama wykopała: butelki stają pionowo tuż za głową, a krowa leci poziomo, więc ogień widać w szybie, a nie ginie w ścianie.
        // Rozsuwają się przy tym na boki, bo inaczej płomienie szłyby przez jej zad. Pod niskim sufitem nie: tam mają leżeć.
        const upright = snug * (1 - low);

        // ---------- lot ----------
        pose.pitch = fly * lerp(0.3, 0.14, low) * (1 - upright);
        pose.bob = -Math.max(low * lerp(3 * (1 - me.duck), 9.5, fly), 4.5 * pulse(landT, 0, 0.34));      // pod niskim sufitem przysiada, a w locie wisi niżej; po lądowaniu ugina nogi
        pose.sit = fly; pose.bed = 9;                                // po śmierci leży na swoich butelkach jak na leżaku
        // najniżej, jak wolno opuścić kopyta: pokład tuż pod nią i zapas na róg pochylonego kopyta
        const top = Math.floor(env.hero.y + 0.01), deck = w.block(Math.floor(env.hero.x), w.rows - top) ? (top - env.hero.y) * VX.TEXELS - pose.bob + 2.6 : -99;
        for (let i = 0; i < 4; i++) {
          // nogi zwisają do tyłu i powoli wiosłują, a w spadaniu rozkładają się na boki
          const p = pose.legs[i], front = i < 2, side = i % 2 ? -1 : 1, a = turn + (front ? 0.15 : 0.5) + Math.sin(t * 6.4 + i * 1.9) * 0.3;
          p[0] = lerp((front ? 1.2 : -7.2) - Math.sin(a) * 9, front ? 7.4 : -13.4, glide);
          p[1] = Math.max(lerp(11 - Math.cos(a) * 9, 6.2 + Math.sin(t * 23 + i * 2) * 0.5, glide), deck - (p[0] + 4) * Math.sin(turn));
          p[2] = side * lerp(3.8, 7.4, glide);
        }

        // ---------- plecak ----------
        const lean = lerp(lerp(lerp(lerp(30, 48, me.duck), lerp(60, 44, glide), fly), 90 - turn / DEG, snug), lerp(8, 36, fly), low) * (1 - me.flip) * DEG, shake = rattle * Math.sin(t * 43) * 0.09;
        const a = kit.pack.rotation.z = rise.to(lean, dt) - Math.PI / 2 + thrust * Math.sin(t * 57) * 0.008;
        // Zawias jeździ po siodle. Pod niskim sufitem w tył, bo leżące butelki przebijałyby kapslami jej głowę; leżącej krowie kapsle służą za poduszkę.
        const slide = Math.max(4.2 * fly, 8 * upright, 6 * me.flip) - 6 * low * (1 - fly), hx = HINGE[0] + slide, hy = HINGE[1];
        kit.pack.rotation.x = shake * 0.6; kit.pack.position.x = spot + slide; kit.pack.scale.z = 1 + 0.25 * upright;
        for (let i = 0; i < 2; i++) bottles[i].rotation.set(rattle * Math.sin(t * 51 + i * 2) * 0.07, 0, rattle * Math.sin(t * 39 + i * 3) * 0.08);
        // Kilof wetknięty trzonkiem między butelki: stoi prosto, więc widać, co to jest; w locie odchyla się do tyłu, a pod niskim sufitem leży wzdłuż butelek.
        // u, v: jego środek względem zawiasu, w poprzek i wzdłuż butelek; tip: o ile jest od nich odchylony
        const axe = pose.axe, sin = Math.sin(a), cos = Math.cos(a), tight = Math.max(snug, low), u = lerp(-6.2 - 1.2 * fly, AX, tight), v = PICK - 1.4 * fly + 4 * upright;
        axe[0] = hx + u * cos - v * sin; axe[1] = hy + u * sin + v * cos - low * 4;
        axe[3] = a + lerp(lerp(1.17, 0.8 + glide * 0.45, fly), 0.15 * upright, tight);
        // tłok między siodłem a stelażem
        const dx = hx - 0.4 * cos - 8.6 * sin + 1.8, dy = hy - 0.4 * sin + 8.6 * cos - 21;
        kit.sleeve.rotation.z = Math.atan2(-dx, dy); kit.rod.scale.y = Math.max(1, Math.hypot(dx, dy));
        kit.needle.rotation.z = lerp(1, -1, thrust) + 0.1 * Math.sin(t * 31) * thrust;
        slosh.to(me.moving || !me.ground ? h.vx * 0.35 : 0, dt); chop = approach(chop, 0.12 + thrust * 0.3, 2.4, dt);      // przechyla ją tylko zmiana prędkości
        pour(a + turn + curb(slosh.lag * me.near, 0.55), Math.cos(body.group.rotation.x), t);

        // ---------- gogle i szalik ----------
        const worn = lens.to(crew.flying || landT < 0.45 ? 1 : 0, dt), off = 1 - worn;
        kit.goggles.rotation.z = lerp(1, 1.3, low * (1 - fly)) * off; kit.goggles.position.set(up.x - 0.6 * off, up.y - lerp(3, 4, low) * off, up.z);
        kit.lens.scale.setScalar(worn < 0.85 ? 1 : 0);
        const wind = Math.max(0, h.vx * me.near) * 0.2 + 0.12 + fly * 0.35, fall = 1 - h.vy * 0.12, aim = Math.atan2(-wind, fall) - turn, gust = 0.05 + 0.14 * Math.min(1, wind + Math.abs(h.vy) * 0.1);
        for (let k = 0; k < 2; k++) for (let i = 0; i < tails[k].length; i++) tails[k][i].rotation.z = i ? Math.sin(t * 9 - i * 1.3 - k) * gust * 1.6 : aim + Math.sin(t * 9 - k) * gust;
        kit.long0.position.z = me.s * 7.9; kit.short0.position.z = me.s * 7.2;
      },
    };
  } });

  // ==========================================================================
  //  Ogień, światło i dym
  // ==========================================================================
  VX.add("jetCast", (env) => {
    const crew = crews.get(env), { me, bottles } = crew, rnd = VX.rng(33), spread = (v) => (rnd() * 2 - 1) * v, any = (list) => list[Math.floor(rnd() * list.length)];
    const { mesh, dolls: [fire] } = P.troupe(env, [JET], { name: "hero fire", mat: crew.mat, shadow: false });
    crew.hero.add(mesh);
    const flames = ["R", "L"].map((s, i) => {                        // kości płomienia wiszą u wylotu dyszy
      const flame = {};
      for (const name in PARTS) { const bone = flame[name] = fire[name + s]; bottles[i].add(bone); bone.position.set(0, MOUTH, 0); }
      return flame;
    });
    const halos = VX.halos(env, [0, 1].map(() => ({ at: [0, 0, 0], r: 0.62, color: "#ff9a3c", power: 0, cover: 0.75, pull: 0 })));
    halos.mesh.name = "jet glow";
    // wyloty dysz względem stóp krowy, z ostatniej klatki, i kierunek, w którym dmuchają
    const mouth = [0, 1].map(() => new THREE.Vector3()), aim = new THREE.Vector3(0, -1, 0), here = new THREE.Vector3();
    const CHEER = 30, LAST = 46;                                    // tyle kroków trwa radosne pyknięcie; tyle po śmierci plecak dmucha ostatni raz
    let beat = 0, after = 0, sputter = 0, burst = 0, last = 0, rest = 0, power = 0, glow = 0;

    const smoke = (i, size, span, tints, down = 0.012, glow = 0.6) => {
      const m = mouth[i], w = env.world, h = w.hero, { SMOKE } = VX.bits;
      env.parts.fx.spawn(SMOKE, w.x(h.x + h.w / 2) + m.x + aim.x * 0.12 + spread(0.03), w.y(h.y + h.h) + m.y + aim.y * 0.12, m.z + spread(0.03),
        aim.x * down + spread(0.006), aim.y * down + spread(0.004), spread(0.006), size * (0.8 + rnd() * 0.4), span * (0.8 + rnd() * 0.4), any(tints), glow);
    };
    // Obłok: duży kłębek, a przy nim średni i mały. Im wyżej w obłoku, tym jaśniejszy, więc ma światło i cień jak chmura
    function cloud(x, y, z, vx, vy, size, span, tints) {
      const { SMOKE } = VX.bits, a = rnd() * TAU;
      for (let n = 0; n < 3; n++) {
        const u = n ? Math.cos(a + n * 2.3) : 0, v = n ? Math.sin(a + n * 2.3) : 0, big = size * (1 - n * 0.3) * (0.85 + rnd() * 0.3);
        env.parts.fx.spawn(SMOKE, x + u * size * 0.62, y + v * size * 0.5, z + spread(0.1), vx + u * 0.004, vy + v * 0.003, spread(0.005),
          big, span * (1 - n * 0.18), tints[v > 0.2 ? 0 : v > -0.4 ? 1 : 2], tints === WHITE ? 0.62 : 0);
      }
    }
    // Jeden krok ciągu: ogień spod obu dysz, trochę żaru i obłok, raz spod jednej, raz spod drugiej. Obłoki pęcznieją co kilka kroków: puf, puf, puf.
    // Gdy krowa wisi w miejscu, dym odlatuje szybciej, żeby nie zasłonił jej ani ognia; przy ziemi dmucha kurzem na boki.
    function blast(x, y) {
      const { FLAME, EMBER, DUST } = VX.bits, fx = env.parts.fx, w = env.world, m = mouth[++beat & 1], px = x + m.x, py = y + m.y, top = Math.floor(y + 0.01);
      const hold = 1 - Math.min(1, (Math.abs(w.hero.vx) + Math.abs(w.hero.vy)) * 0.3), swell = Math.sin(beat * 0.42) ** 2;
      fx.spawn(FLAME, px + aim.x * 0.4 + spread(0.05), py + aim.y * 0.4, m.z + spread(0.05), aim.x * 0.06 + spread(0.012), aim.y * (0.05 + rnd() * 0.04), spread(0.012),
        0.07 + rnd() * 0.05, 9 + rnd() * 6, any(BLAZING), 1);
      if (beat % 3 === 0) fx.spawn(EMBER, px + aim.x * 0.5, py + aim.y * 0.5, m.z, aim.x * 0.05 + spread(0.025), aim.y * 0.05, spread(0.02), 0.045 + rnd() * 0.03, 20 + rnd() * 14, BLAZING[2], 1);
      if (beat % 4 < 2) cloud(px + aim.x * 0.6 + spread(0.1), py + aim.y * 0.6, m.z + spread(0.05), aim.x * lerp(0.02, 0.1, hold) + spread(0.009), aim.y * lerp(0.02, 0.08, hold),
        (0.17 + swell * 0.22 + rnd() * 0.05) * (1 - hold * 0.25), (62 + rnd() * 34) * (1 - hold * 0.4), sputter > 0 ? SOOT : WHITE);      // po trafieniu kopci
      if (y - top > 0.9 || !w.block(Math.floor(x), w.rows - top)) return;      // dalej tylko tuż nad ziemią
      for (let way = -1; way < 2; way += 2) fx.spawn(DUST, px + way * 0.12, top + 0.06, m.z + spread(0.25), way * (0.07 + rnd() * 0.05), 0.003 + rnd() * 0.008, spread(0.03),
        0.07 + rnd() * 0.09, 22 + rnd() * 14, WHITE[beat % 3], 0.4);
    }

    // po locie ląduje w kręgu kurzu, który rozbiega się po ziemi
    function ring(x, y) {
      const { DUST } = VX.bits;
      for (let i = 0; i < 24; i++) {
        const a = i / 24 * TAU + spread(0.1), u = Math.cos(a), v = Math.sin(a), fast = 0.085 + rnd() * 0.035;
        env.parts.fx.spawn(DUST, x + u * 0.42, y + 0.05, v * 0.4, u * fast, 0.003 + rnd() * 0.006, v * fast * 0.6, 0.07 + rnd() * 0.07, 24 + rnd() * 14, WHITE[i % 3], 0.4);
      }
    }

    return {
      reset() { beat = after = sputter = burst = last = rest = power = glow = 0; },
      on(type, data) {
        const w = env.world;
        if (type === "jet") { blast(w.x(data.x), w.y(data.y)); after = 42; }
        else if (type === "land" && crew.flying) ring(w.x(data.x), w.y(data.y));
        else if (type === "hurt") { sputter = crew.flying ? 50 : 0; burst = 0; }
        else if (type === "pickup" || type === "portal") { burst = CHEER; }
        else if (type === "death") { last = 0; sputter = burst = after = 0; }
      },
      tick() {
        const jet = env.world.hero.jetting;
        if (sputter > 0 && --sputter % 3 === 0) smoke(sputter & 1, 0.26, 46, SOOT, 0.02, 0);
        if (after > 0 && !jet && --after % 5 === 0) smoke(after & 1, 0.13, 44, WHITE);
        if (crew.flying && !jet && ++beat % 3 === 0) smoke(beat & 1, 0.1, 50, WHITE, 0);      // spada: za każdą dyszą zostaje nitka dymu
        rest = me.idleT > 0 ? rest + 1 : 0;
        if (rest % 560 === 420) { crew.hiccup(); smoke(0, 0.15, 44, WHITE, 0.03); smoke(1, 0.12, 40, WHITE, 0.03); }      // gdy długo stoi, plecakowi się odbija
        if (burst > 0 && --burst > CHEER - 20 && burst % 2 === 0) smoke(burst >> 1 & 1, 0.2, 40, WHITE, 0.05);
        if (env.world.dead && ++last > LAST && last < LAST + 9) smoke(last & 1, 0.24, 60, GREY, 0.06, 0.4);
      },
      update(dt) {
        const t = VX.clock.t, choke = sputter > 0 ? 0.35 + 0.65 * (Math.sin(t * 61) * Math.sin(t * 23) > 0 ? 1 : 0) : 1;
        power = approach(power, env.world.hero.jetting ? choke : burst > CHEER - 6 || burst > CHEER - 20 && burst < CHEER - 14 ? 0.5 : 0, 22, dt);
        glow = approach(glow, power, power > glow ? 22 : 2.6, dt);   // dysze stygną powoli
        mesh.visible = halos.mesh.visible = glow > 0.04;
        for (let i = 0; i < 2; i++) {
          const { core, mid, tip, lickA, lickB, lip } = flames[i], a = 0.5 + 0.5 * Math.sin(t * 24 + i * 2.1), b = 0.5 + 0.5 * Math.sin(t * 33 + i * 1.3), c = Math.sin(t * 19 + i);
          const long = power * (0.96 + a * 0.1), fat = power * (0.94 + b * 0.1), more = 0.92 + b * 0.22;
          core.scale.set(fat, long, fat);
          mid.position.set(c * 0.25, MOUTH - CORE * long, b * 0.4 - 0.2); mid.scale.set(fat, long * more, fat);
          tip.position.set(c * 0.7, MOUTH - (CORE + MID * more) * long, 0.3 - a * 0.6); tip.scale.set(power, long * (0.8 + a * 0.5), power);
          lickA.position.set(-1.7 - a * 0.4, MOUTH - (2 + a * 3) * power, 0.8); lickB.position.set(1.6 + b * 0.4, MOUTH - (2.6 + b * 3) * power, -0.6);
          lickA.scale.setScalar(power * (1.1 - a * 0.7)); lickB.scale.setScalar(power * (1.1 - b * 0.7));
          bottles[i].updateWorldMatrix(true, false);
          here.set(0, MOUTH, 0).applyMatrix4(bottles[i].matrixWorld);
          mouth[i].set(here.x - env.hero.x, here.y - env.hero.y, here.z);
          aim.set(0, -1, 0).transformDirection(bottles[i].matrixWorld);
          halos.move(i, here.x + aim.x * 0.26, here.y + aim.y * 0.26, here.z - 0.15); halos.power(i, glow * (0.62 + 0.1 * a)); lip.scale.setScalar(glow > 0.3 ? 1 : 0);
        }
      },
    };
  }, "jet");

  // ==========================================================================
  //  Roboty na tylnych rzędach kadłuba
  // ==========================================================================
  VX.add("jetRobots", (env) => {
    const DEPTH = -0.95, PX = 1 / VX.TEXELS, TORCH = -0.34, HURRY = 2;      // z środka robota: cały mieści się za pasem gry; płomyk palnika od środka Łatka; jak szybko schodzi znad dziury
    const { mesh, dolls } = P.troupe(env, [CAMERA, CAMERA, SWEEPER, CRAB], { name: "jet robots" }), [eyeA, eyeB, sweeper, crab] = dolls;
    const weld = VX.halos(env, [{ at: [0, 0, DEPTH], r: 0.46, color: "#7cc4ff", power: 0, cover: 0.1, pull: 0.2 }]), rnd = VX.rng(52);
    weld.mesh.name = "jet weld";
    for (const doll of dolls) doll.root.position.z = doll === sweeper ? DEPTH - 0.06 : DEPTH;      // szczotka Szorka na zakręcie sięga najdalej
    // gdzie który mieszka: od kolumny do kolumny
    const cams = [{ doll: eyeA, home: 2.1 }, { doll: eyeB, home: 33.2 }].map((c) => ({ ...c, x: c.home, to: c.home, out: 1, yaw: -1.2, pitch: 0 }));
    const drive = { doll: sweeper, from: 17, to: 21, x: 0, lo: 0, hi: 0, way: 1, side: 1, v: 0, roll: 0, polite: 0 };
    const patch = { doll: crab, spots: [38.5, 41.5], x: 0, no: 0, t: 0, work: 0, hello: 0, step: 0 };

    const legs = ["R", "L"].map((s) => [0, 1, 2].map((i) => crab["leg" + s + i])), legY = legs[0][0].position.y;

    const stands = (c) => env.world.block(c, env.world.floorRow);
    // najbliższe miejsce, pod którym stoi kadłub; brama portalu zostaje wolna
    function safe(x) {
      const c = Math.floor(x), n = env.world.cols;
      for (let d = 0; d < n; d++) for (let k = 0; k < 2; k++) { const at = k ? c - d : c + d; if (at >= 0 && at < n - 5 && stands(at)) return at === c ? x : at + 0.5; }
      return x;
    }
    // odcinek pokładu bez dziur wokół Szorka
    function track() {
      const c = Math.floor(safe(clamp(drive.x, drive.from + 0.5, drive.to + 0.5)));
      let a = c, b = c;
      while (a > drive.from && stands(a - 1)) a--;
      while (b < drive.to && stands(b + 1)) b++;
      drive.lo = a + 0.5; drive.hi = b + 0.5;
    }
    function settle() { for (const c of cams) c.to = safe(c.home); track(); }
    const near = (x, reach) => { const d = Math.abs(env.hero.x - x), y = env.hero.y - env.world.floor; return !env.world.dead && d < reach && y < 1.8; };

    return {
      dolls,
      reset() {
        drive.x = drive.from + 0.5; drive.way = drive.side = 1; drive.v = drive.polite = 0; patch.no = 0; patch.t = patch.work = patch.hello = 0;
        settle();
        for (const c of cams) { c.x = c.to; c.out = 1; }
        patch.x = safe(patch.spots[0]);
      },
      on(type) { if (type === "break" || type === "restore") settle(); },
      tick() {
        if (patch.work < 0.9 || !mesh.visible || rnd() > 0.14) return;
        env.parts.fx.spawn(VX.bits.EMBER, patch.x + TORCH, env.world.floor + 0.06, DEPTH + 0.1, (rnd() - 0.6) * 0.03, 0.012 + rnd() * 0.02, 0.004, 0.03, 16 + rnd() * 10, SPARK, 1);
      },
      update(dt) {
        const t = VX.clock.t, floor = env.world.floor, reach = env.frame.cols / 2 + 2;
        let seen = false;
        for (let i = 0; i < 4; i++) { const x = i < 2 ? cams[i].x : i === 2 ? drive.x : patch.x; if (Math.abs(x - env.look.x) < reach) seen = true; }

        // ---------- kamery ----------
        for (let i = 0; i < 2; i++) {
          const c = cams[i], { doll } = c;
          c.out = approach(c.out, c.x === c.to ? 1 : 0, 9, dt);                     // wykopano pod nią kadłub: chowa się i wysuwa obok
          if (c.x !== c.to && c.out < 0.03) c.x = c.to;
          const dx = env.hero.x - c.x, dy = env.hero.y + 0.6 - (floor + 18.6 * PX * c.out), far = Math.abs(dx) > 11;
          const yaw = far ? -1.57 + 0.8 * Math.sin(t * 0.5 + i * 2) : -Math.atan2(-DEPTH, dx), pitch = far ? 0 : Math.atan2(dy, Math.hypot(dx, DEPTH));
          c.yaw = approach(c.yaw, yaw, 7, dt); c.pitch = approach(c.pitch, env.world.dead ? -0.5 : pitch, 7, dt);
          doll.root.position.x = c.x; doll.root.position.y = floor;
          doll.post.scale.y = Math.max(0.02, c.out); doll.neck.scale.y = 1 / doll.post.scale.y; doll.neck.rotation.y = c.yaw; doll.head.rotation.z = clamp(c.pitch, -0.6, 1.25);
          const b = (t + i * 1.7) % 4.3; doll.lid.scale.y = b < 0.16 ? Math.sin(b / 0.16 * Math.PI) : 0.001;
        }

        // ---------- Szorek ----------
        const over = !stands(Math.floor(drive.x)), wait = !over && near(drive.x, 1.9);      // over: wykopano pod nim kadłub, więc zjeżdża bez czekania i choćby tyłem
        drive.polite = approach(drive.polite, wait ? 1 : 0, 6, dt);
        const still = drive.lo === drive.hi && Math.abs(drive.x - drive.lo) < 0.1;      // został mu jeden klocek: stoi, zamiast kręcić się w miejscu
        if (!still) drive.way = drive.x >= drive.hi ? -1 : drive.x <= drive.lo ? 1 : drive.way;
        drive.side += clamp(drive.way - drive.side, -dt * 2.4, dt * 2.4);
        drive.v = approach(drive.v, over ? HURRY : wait || still || drive.side !== drive.way ? 0 : 0.5, over ? 20 : 6, dt);
        drive.x += drive.way * drive.v * dt; drive.roll -= drive.v * dt * 9;
        const face = -Math.PI / 2 + Math.sin(drive.side * Math.PI / 2) * lerp(1.15, 0.35, drive.polite);
        sweeper.root.position.x = drive.x; sweeper.root.position.y = floor; sweeper.root.rotation.y = face;
        sweeper.body.position.y = Math.abs(Math.sin(t * 9)) * 0.25 * Math.min(1, drive.v * 3); sweeper.brush.rotation.z = drive.roll;
        sweeper.lid.rotation.z = drive.polite * (0.5 + 0.12 * Math.sin(t * 5));      // uchyla pokrywy jak kapelusza
        sweeper.look("face", drive.polite > 0.5 ? "happy" : (t + 0.8) % 3.7 < 0.13 ? "shut" : "open");

        // ---------- Łatek ----------
        const lost = !stands(Math.floor(patch.x)), guest = !lost && near(patch.x, 1.9), goal = safe(patch.spots[patch.no]), away = goal - patch.x, busy = Math.abs(away) < 0.02;
        patch.hello = approach(patch.hello, guest ? 1 : 0, 6, dt);
        if (!guest && busy) { patch.t += dt; if (patch.t > 5) { patch.t = 0; patch.no = 1 - patch.no; } }      // połatane: idzie do drugiego miejsca
        else if (!guest) { const pace = lost ? HURRY : 0.4; patch.x += Math.sign(away) * Math.min(Math.abs(away), dt * pace); patch.step += dt * (lost ? 20 : 9); }
        const on = busy && !guest && patch.t > 0.6 && patch.t < 3.6 ? 1 : 0;
        patch.work = approach(patch.work, on, 7, dt);
        crab.root.position.x = patch.x; crab.root.position.y = floor; crab.root.rotation.y = -Math.PI / 2 + 0.25;
        const drop = patch.work * CROUCH - (busy ? 0 : Math.abs(Math.sin(patch.step)) * 0.6); crab.body.position.y = CRAB.body.at[1] - drop;
        crab.mask.rotation.z = lerp(1.5, 0, patch.work); crab.eyes.rotation.y = clamp((env.hero.x - patch.x) * 0.5, -0.7, 0.7) * patch.hello;
        crab.torch.rotation.x = -(1 - patch.work) * 0.5; crab.claw.rotation.x = -patch.hello * (0.35 + 0.3 * Math.sin(t * 7));
        for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) {
          const leg = legs[k][i], w = busy ? 0 : Math.sin(patch.step + i * 2.1) * 0.35;
          leg.position.y = legY + drop; leg.rotation.x = k ? Math.max(0, -w) : -Math.max(0, w);      // tułów się kołysze i przysiada, stopy nie
        }
        weld.mesh.visible = seen && patch.work > 0.05;
        const arc = patch.work * (0.75 + 0.25 * Math.sin(t * 37) * Math.sin(t * 13));
        crab.arc.scale.setScalar(Math.max(0.001, arc)); weld.move(0, patch.x + TORCH, floor + 0.04, DEPTH); weld.power(0, arc * 0.75);
        mesh.visible = seen;
      },
    };
  }, "jet");
})();
