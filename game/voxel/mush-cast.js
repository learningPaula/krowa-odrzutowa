// ==========================================================================
//  Kraina 2, Krowa Grzybowa: krowa na muchomorze i małe zwierzęta grzbietu.
//
//  Kompozycja: jedna duża, spokojna czerwona czapa z dwiema grupami kremowych kropek, na niej czarno-biała krowa, a pod nią buzia.
//  Co ma zostać w pamięci:
//    1. krowa siedzi na kapeluszu, a nogi dyndają jej przez brzeg i bujają się przy każdym podskoku;
//    2. muchomor to osoba: patrzy, dokąd skacze, mruga, a gdy krowa skubie mu kapelusz, zerka w górę i otrząsa się z zarodników;
//    3. ↓ wywraca oboje: kapelusz jest miską i trampoliną, krowa leży w nim nogami do góry, a zza niej wygląda trzon z czupryną korzonków;
//    4. na tylnych rzędach grzbietu ślimak chowa się w muszli, a jeż z grzybem na kolcach drepcze dalej.
//
//  Miary jak w puppet.js: piksele tekstury, x do przodu, y w górę, z na prawą stronę; y = 0 to ziemia.
// ==========================================================================
"use strict";
(() => {
  const PX = 1 / VX.TEXELS, TAU = Math.PI * 2, { clamp, lerp, smoothstep, hash, noise } = VX, { Spring, curb, pulse, FLIP } = VX.rig;
  const P = VX.puppet("mushCast", "mush");

  // ---------- kolory, od cienia do światła ----------
  const CAP = ["#6d1426", "#97202f", "#bd2e37", "#d8413f", "#ea5e4c", "#f98a68"];
  const SPOT = ["#c9a98c", "#e6cfae", "#f6e8cb", "#fffaea"];
  const STEM = ["#735a50", "#a3846b", "#cfab86", "#ebd0a8", "#f8e6c6", "#fff6e2"];
  const GILL = ["#8a6a62", "#b8957f", "#dcbf9f", "#f2dfc0"];
  const INK = ["#1a1220", "#2b2030", "#8a4a52"], BLUSH = ["#ee8f86", "#f7aaa0"], TEAR = ["#7fc4f0", "#c8ecff"];
  const FUR = VX.tex.RAMP.white, HOOF = ["#1b1618", "#2a2224", "#3b3032", "#51433f"];

  // ==========================================================================
  //  Muchomor
  // ==========================================================================
  const MID = -4.5, SIZE = 0.78;                   // środek kapelusza: pod brzuchem krowy; wielkość krowy
  const NECK = 11, SEAT = 20.8, TOP = 22;          // wysokości: szyjka trzonu, miejsce, na którym siedzi krowa, czubek kapelusza
  const FRONT = 8.4, EYES = 2.5;                   // jak daleko jest przód trzonu i od jakiej wysokości zaczyna się buzia
  const T = 1.9;                                   // pół grubości nogi krowy

  // pudełko i krąg ze schodków [zasięg w x, zasięg w z] (od najdalszego) dokoła osi muchomora; hole = taki sam krąg wycięty w środku
  const lump = (x, y, z, a, b, c) => [MID + x, y, z, MID + a, b, c];
  function disc(y0, y1, steps, hole = []) {
    const cuts = [...new Set([...steps, ...hole].map(([x]) => x).concat(0))].sort((a, b) => b - a), out = [];
    const wide = (list, x) => Math.max(0, ...list.filter(([a]) => a > x).map(([, b]) => b));
    for (let i = 0; i + 1 < cuts.length; i++) {
      const far = cuts[i], near = cuts[i + 1], Z = wide(steps, (far + near) / 2), z = wide(hole, (far + near) / 2);
      for (const [a, b] of near ? [[near, far], [-far, -near]] : [[-far, far]]) for (const [c, d] of z ? [[z, Z], [-Z, -z]] : [[-Z, Z]]) out.push(lump(a, y0, c, b, y1, d));
    }
    return out;
  }
  const oval = (rx, rz) => [[1, 0.5], [0.8, 0.8], [0.5, 1]].map(([a, b]) => [Math.round(rx * a * 2) / 2, Math.round(rz * b * 2) / 2]);

  const SHINE = 0.3;                               // o zmierzchu kropki i blaszki same trochę świecą, jak wszystko w tym lesie

  // ---------- umaszczenie ----------
  const blot = (x, y, z, size) => noise(x / size + z * 0.7 / size + 40, y / size - z * 0.6 / size + 40, 31) - 0.5;      // plamy ciągłe przez krawędzie
  const LAYERS = [10.6, 12.4, 16.4, 19.4];         // od tych wysokości zaczynają się warstwy kapelusza; pod każdą jest ciemniejszy rząd
  const capCoat = (x, y, z, id) => {
    if (id === "bottom") return [CAP, 0.05];
    let foot = 0; for (const h of LAYERS) if (h < y) foot = h;
    return [CAP, 0.44 + smoothstep(10, 22, y) * 0.2 + (id === "top" ? 0.14 : y - foot < 1 ? -0.14 : 0) + blot(x, y, z, 9) * 0.2 + (hash(Math.floor(x), Math.floor(y), Math.floor(z), 3) < 0.035 ? 0.14 : 0)];
  };
  const spotCoat = (x, y, z, id) => [SPOT, (id === "top" ? 0.95 : id === "bottom" ? 0.25 : 0.72) + blot(x, y, z, 2.6) * 0.4];
  // włókna trzonu biegną pionowo, u dołu trzon jest ciemniejszy
  const stemCoat = (x, y, z, id) => [STEM, (id === "top" ? 0.7 : 0.54 + smoothstep(1, 5, y) * 0.2) + (noise(x * 0.8 + z * 0.7 + 30, y * 0.14 + 9, 12) - 0.5) * 0.24];
  const rootCoat = (x, y, z, id) => [STEM, (id === "top" ? 0.46 : 0.26) + blot(x, y, z, 2) * 0.4];
  const frillCoat = (x, y, z, id) => [SPOT, id === "top" ? 0.95 : id === "bottom" ? 0 : 0.8 - (Math.floor(x + z + 60) % 3 === 0 ? 0.5 : 0)];
  // blaszki rozchodzą się promieniście: widać je, gdy kapelusz leży do góry dnem
  const gillCoat = (x, y, z, id) => {
    const a = id === "bottom" ? Math.atan2(z, x - MID) * 9 : id === "left" || id === "right" ? z * 1.2 : x * 1.2;
    return [GILL, 0.62 + Math.sin(a * 1.7) * 0.3 - (y > 17 ? 0.2 : 0)];
  };
  const fur = (x, y, z, id) => [FUR, (id === "top" ? 0.93 : id === "bottom" ? 0.55 : 0.75) - (hash(Math.floor(x), Math.floor(y / 2), Math.floor(z), 5) < 0.08 ? 0.12 : 0)];
  const hoofCoat = (x, y, z, id) => [HOOF, id === "bottom" ? 0.1 : y > -0.8 ? 0.8 : 0.45];

  // ---------- buzia: jeden obrazek na każdą minę ----------
  // k = oko, h = błysk, w = białko, p = rumieniec, m = uśmiech, b = brew, t = łza; kropka = skóra trzonu
  const FACE = {
    look:    ["............", "..kkk..kkk..", "..khk..khk..", "..kkk..kkk..", "..kkk..kkk..", ".p...mm...p."],
    ahead:   ["............", "...kkk..kkk.", "...kkh..kkh.", "...kkk..kkk.", "...kkk..kkk.", "..p...mm...p"],
    aheadL:  ["............", ".kkk..kkk...", ".hkk..hkk...", ".kkk..kkk...", ".kkk..kkk...", "p...mm...p.."],
    up:      ["..khk..khk..", "..kkk..kkk..", "..kkk..kkk..", "..kkk..kkk..", ".....mm.....", ".p........p."],
    shut:    ["............", "............", "............", "..k.k..k.k..", "...k....k...", ".p...mm...p."],
    happy:   ["............", "...k....k...", "..k.k..k.k..", "..k.k..k.k..", "....m..m....", ".p...mm...p."],
    squeeze: ["............", "..kk....kk..", "...kk..kk...", "....k..k....", "...kk..kk...", ".pkk.mm.kkp."],
    wide:    [".kkk....kkk.", "kwwwk..kwwwk", "kwkwk..kwkwk", "kwwwk..kwwwk", ".kkk....kkk.", ".....mm....."],
    sad:     ["...bb..bb...", ".bb......bb.", "..khk..khk..", "..kkk..kkk..", "..tkk..kkt..", ".pt.mmmm.tp."],
  };
  const INKS = { k: [INK, 0.2], h: [SPOT, 1], w: [SPOT, 1], p: [BLUSH, 0.3], m: [INK, 0.9], b: [STEM, 0], t: [TEAR, 1] };
  const looks = Object.fromEntries(Object.entries(FACE).map(([name, map]) => {
    const pic = P.picture(12, 6, (x, y) => INKS[map[y][x]] || stemCoat(MID + FRONT, EYES + 5.5 - y, 5.5 - x, "right"));
    return [name, (b) => P.decal(b, pic, [MID + FRONT + 0.08, EYES + 3, 0], "right", { glow: 0.12 })];
  }));

  // ---------- części: oś obrotu `at` i skóry ----------
  // Kapelusz ma trzy warstwy, które rozsuwają się przy spadaniu jak spadochron. W środku jest pusty: do góry dnem to miska.
  const HOLLOW = oval(10.4, 9.4), TOES = [[7, -4.6, 11.4, -1], [6, 2.4, 10, 6.6], [-1.6, 7, 2.4, 11.2], [-10.8, 1, -7, 5], [-9, -7.4, -5, -3.6], [-1, -11, 3, -7]];      // palce korzeni: x, z, x, z
  const THREADS = [[-6, -2, 3.6], [-2.6, 4.4, 4.8], [-1, -5.6, 3.2], [2, 0, 5.4], [4.4, 5, 3.4], [6.2, -3, 4.2]];                                                      // korzonki pod stopą: x, z, długość
  const TOAD = {
    all: { at: [MID, 0, 0] },
    foot: { at: [MID, 0, 0], parent: "all", skins: [P.skin([...disc(0, 2, [[8.6, 5], [6.4, 7.6], [4, 8.6]]), ...TOES.map(([x, z, a, c]) => lump(x, 0, z, a, 1.5, c))], rootCoat)] },
    threads: { at: [MID, 0.6, 0], parent: "foot", skins: [P.skin(THREADS.map(([x, z, l]) => lump(x - 0.8, 0.6 - l, z - 0.8, x + 0.8, 0.6, z + 0.8)), rootCoat)] },
    stem: { at: [MID, NECK, 0], parent: "all", skins: [
      P.skin([...disc(1.6, 2.6, [[7, 5.2], [5.2, 7]]), ...disc(2.5, 7, [[FRONT, 6.2], [6.2, 8.4]]), ...disc(7, 8.8, [[7.4, 5.4], [5.4, 7.4]]), lump(-6.2, 8.4, -6.2, 6.2, 12.5, 6.2)], stemCoat, { glow: 0.12 })] },
    frill: { at: [MID, 8.4, 0], parent: "stem", skins: [P.skin(disc(8.3, 9.6, oval(9.4, 9.4)), frillCoat, { glow: 0.12 })] },
    face: { at: [MID, EYES + 3, 0], parent: "stem", looks },
    cap: { at: [MID, NECK, 0], parent: "all" },
    rim: { at: [MID, NECK, 0], parent: "cap", skins: [
      P.skin([...disc(12.4, 16.4, oval(14.6, 12.5), HOLLOW), ...disc(LAYERS[0], 12.4, oval(13.4, 11.5), HOLLOW)], capCoat),
      P.skin(disc(9.8, 11.6, oval(12, 10.6), oval(9.2, 8.2)), gillCoat, { glow: SHINE }),
      P.skin([lump(8.2, 12.8, 5.8, 12.6, 17.2, 11.2), lump(8.8, 13, -11, 12.6, 16.8, -6.6), lump(13.8, 13.4, -0.6, 15.2, 15.4, 1.6),      // duża z każdej strony, mała z przodu
        lump(5.4, 13, 11.4, 7.4, 15, 13.2), lump(5.2, 13.8, -13.2, 7.2, 15.8, -11.4), lump(-15.2, 13.4, -1.6, -13.8, 15.8, 1.2)], spotCoat, { glow: SHINE })] },
    shoulder: { at: [MID, 15, 0], parent: "cap", skins: [P.skin(disc(15, 19.4, oval(12.4, 11), oval(8.8, 7.8)), capCoat), P.skin([lump(9.8, 17, -3.6, 13, 20, -0.4)], spotCoat, { glow: SHINE })] },
    crown: { at: [MID, 18.5, 0], parent: "cap", skins: [P.skin([...disc(18.5, 21, oval(9.4, 8)), lump(6.4, 20.5, -4, 8.6, 22, 4), lump(-8.6, 20.5, -4, -7, 22, 4)], capCoat)] },
  };
  // Nogi krowy: jej własne są proste i nie zegną się przez brzeg kapelusza, więc dopóki żyje, ma te
  const THIGH = 8, SHIN = 6;                       // długości
  const LEG = { thigh: P.skin([[-T, 0.1 - THIGH - T, -T, T, 1, T]], fur), shin: P.skin([[0.1 - T, -SHIN, 0.1 - T, T - 0.1, T - 0.2, T - 0.1]], fur), hoof: P.skin([[-2.1, -2.4, -2.1, 2.5, 0, 2.1]], hoofCoat) };
  for (let i = 0; i < 4; i++) for (const part in LEG) TOAD[part + i] = { at: [0, 0, 0], skins: [LEG[part]] };

  // ==========================================================================
  //  Małe zwierzęta: szarobrązowe i spokojne, żeby nikt nie wziął ich za wroga ani za znajdźkę
  // ==========================================================================
  const SHELL = ["#57463f", "#78604f", "#9b7f66", "#bfa283", "#dcc6a3"], SLUG = ["#6b6470", "#8a8088", "#aaa09f", "#c7bcb2"];
  const QUILL = ["#3b3036", "#564549", "#74605c", "#98836f", "#c9b597"], SNOUT = ["#8d715f", "#b3937a", "#d3b598", "#ecd6b8"];
  const BUG = ["#2b2c38", "#43465a", "#5f667c", "#868f9c", "#b4bcb8"], BOLETE = ["#5e4034", "#7f5842", "#a27551", "#c39a6c"];
  const plain = (ramp, v) => (x, y, z, id) => [ramp, (id === "top" ? v + 0.2 : id === "bottom" ? v - 0.25 : v) + blot(x, y, z, 2.4) * 0.3];
  const ink = (x, y, z, id) => [INK, id === "top" ? 0.3 : 0.1];
  const flip = (boxes) => VX.rig.mirror(boxes);

  // muszla: koło w płaszczyźnie x-y, na bokach namalowany zwój
  const wheel = (x, y, r, z) => [[r, r * 0.5], [r * 0.8, r * 0.8], [r * 0.5, r]].flatMap(([a, b], i, list) => {
    const inner = i < 2 ? list[i + 1][0] : 0;
    return inner ? [[x + inner, y - b, -z, x + a, y + b, z], [x - a, y - b, -z, x - inner, y + b, z]] : [[x - a, y - b, -z, x + a, y + b, z]];
  });
  const COIL = [-0.8, 6.4];
  const shellCoat = (x, y, z, id) => {
    const dx = x - COIL[0], dy = y - COIL[1], r = Math.hypot(dx, dy), turn = Math.sin(Math.atan2(dy, dx) - r * 1.75);
    if (id === "front" || id === "back") return [SHELL, 0.6 + dy * 0.03 + (turn > 0.45 ? -0.42 : turn < -0.6 ? 0.2 : 0)];
    return [SHELL, (id === "top" ? 0.85 : id === "bottom" ? 0.15 : 0.55) + (Math.abs(z) > 1.4 ? -0.18 : 0) + (Math.floor(x + y + 40) % 3 === 0 ? -0.12 : 0)];
  };
  const stalk = [[5.8, 4.4, 0.8, 6.6, 7.8, 1.6]], bead = [[5.5, 7.6, 0.5, 7, 9, 2]];
  const SNAIL = {
    foot: { at: [0, 0, 0], skins: [P.skin([[-8, 0, -1.4, -5, 1.2, 1.4], [-5, 0, -2.4, 4.6, 2, 2.4]], plain(SLUG, 0.55))] },
    head: { at: [4, 1, 0], skins: [P.skin([[3.6, 0.2, -1.9, 7.4, 4.2, 1.9], [4.4, 4, -1.4, 6.8, 5, 1.4]], plain(SLUG, 0.7))] },
    hornR: { at: [6.2, 4.6, 1.2], parent: "head", skins: [P.skin(stalk, plain(SLUG, 0.7)), P.skin(bead, ink)] },
    hornL: { at: [6.2, 4.6, -1.2], parent: "head", skins: [P.skin(flip(stalk), plain(SLUG, 0.7)), P.skin(flip(bead), ink)] },
    shell: { at: [COIL[0], 1.6, 0], skins: [P.skin(wheel(COIL[0], COIL[1], 5.2, 2), shellCoat), P.skin(wheel(COIL[0], COIL[1], 3.4, 2.9), shellCoat)] },
  };

  // Jeż: okrągły, z rzędami odchylonych do tyłu igieł o jasnych końcach; na grzbiecie nabity podgrzybek
  const quillCoat = (x, y, z, id) => [QUILL, (id === "bottom" ? 0 : id === "top" ? 0.42 : 0.2 + y * 0.026) + (noise(x * 0.7 + z * 0.5 + 20, y * 0.5 + 20, 8) - 0.5) * 0.4];
  const quillTip = (x, y, z, id) => [QUILL, id === "left" || id === "top" ? 1 : 0.72];
  const SPINES = [], TIPS = [];
  [[3.2, 4.7, 0], [6, 4.4, 1], [8.8, 3, 2], [10.2, 1.2, 3]].forEach(([y, z, row]) => {                       // rząd: wysokość i jak daleko od środka
    for (let x = -8.4 + row * 0.9; x < 3.2 - row * 0.5; x += 2.5) for (const side of [1, -1]) {
      const q = x + (row % 2) * 1.2, c = side * z, top = row > 1 ? 1.4 : 0;
      SPINES.push([q - 0.7, y - 0.6, c - 0.6, q + 0.9, y + 0.6 + top, c + 0.6]); TIPS.push([q - 1.5, y - 0.2 + top * 0.8, c - 0.45 + side * 0.35, q - 0.5, y + 0.8 + top, c + 0.45 + side * 0.35]);
    }
  });
  const paw = (x, z) => [x - 1, 0, z - 1, x + 1.4, 2.6, z + 1];
  const HEDGEHOG = {
    body: { at: [-2, 3, 0], ao: (x, y) => y < 3 ? 0.65 : 1, skins: [P.skin([[-8, 2.4, -3.4, 4, 9, 3.4], [-6.8, 1.6, -4.6, 3, 7.6, 4.6], [-6.4, 8.8, -2.2, 2.4, 10.4, 2.2]], quillCoat), P.skin(SPINES, quillCoat), P.skin(TIPS, quillTip)] },
    face: { at: [3.6, 4, 0], parent: "body", skins: [P.skin([[3, 1.7, -3.1, 6.8, 6.8, 3.1], [6.6, 1.9, -2, 8.8, 4.8, 2], [8.6, 2.4, -1.1, 10.2, 4, 1.1]], plain(SNOUT, 0.66)),
      P.skin([[10, 2.9, -0.9, 11.3, 4.4, 0.9], [4.8, 4, 2.9, 6.3, 5.9, 3.3], [4.8, 4, -3.3, 6.3, 5.9, -2.9]], ink), P.skin([[2.8, 6, 1.4, 4.4, 8.4, 3.6], [2.8, 6, -3.6, 4.4, 8.4, -1.4]], plain(SNOUT, 0.3))] },
    pawA: { at: [0, 2.4, 0], skins: [P.skin([paw(2.2, 2.6), paw(-6, -2.8)], plain(SNOUT, 0.3))] },
    pawB: { at: [0, 2.4, 0], skins: [P.skin([paw(2.2, -2.6), paw(-6, 2.8)], plain(SNOUT, 0.3))] },
    bolete: { at: [-2.6, 9.6, 0.4], parent: "body", skins: [P.skin([[-3.6, 9.2, -0.6, -1.6, 12.4, 1.4]], plain(SPOT, 0.55)), P.skin([[-5.4, 12, -2.4, 0.2, 13.8, 3.2], [-4.4, 13.6, -1.4, -0.8, 15, 2.2]], plain(BOLETE, 0.6))] },
  };

  // żuk: pokrywy z jasnym szwem pośrodku, sześć nóg w dwóch grupach, które stawia na zmianę
  const bugCoat = (x, y, z, id) => [BUG, id === "top" ? (Math.abs(z) < 0.6 ? 0.1 : x > 0.6 ? 0.5 : 0.7 + (Math.floor(x + 20) % 3 === 0 ? -0.15 : 0.1)) : id === "bottom" ? 0 : y > 2.6 ? 0.55 : 0.3];
  const twigs = (list) => list.map(([x, z]) => [x - 0.45, 0, Math.min(z, z * 0.5), x + 0.45, 1.6, Math.max(z, z * 0.5)]);
  const BEETLE = {
    body: { at: [0, 1.4, 0], skins: [P.skin([[-4.6, 1.2, -1.9, 2, 3.4, 1.9], [-3.8, 1.2, -2.8, 1.2, 3.2, 2.8], [-3.6, 3.2, -1.7, 0.8, 4.8, 1.7]], bugCoat),
      P.skin([[1.8, 1.3, -2.1, 3.6, 3.6, 2.1]], plain(BUG, 0.75)), P.skin([[3.4, 1.4, -1.2, 5, 2.8, 1.2]], plain(BUG, 0.2)),
      P.skin([[3.7, 2.2, 1, 4.7, 3.2, 1.6], [3.7, 2.2, -1.6, 4.7, 3.2, -1]], plain(SPOT, 0.7))] },
    feelers: { at: [4.8, 2.4, 0], parent: "body", skins: [P.skin([[4.6, 2.2, 0.4, 7, 2.8, 0.9], [4.6, 2.2, -0.9, 7, 2.8, -0.4]], plain(BUG, 0.3))] },
    legsA: { at: [0, 1, 0], skins: [P.skin(twigs([[2, 4.2], [-0.8, -4.5], [-3.4, 4.2]]), plain(BUG, 0.25))] },
    legsB: { at: [0, 1, 0], skins: [P.skin(twigs([[2, -4.2], [-0.8, 4.5], [-3.4, -4.2]]), plain(BUG, 0.25))] },
  };
  P.pack();

  // ---------- ruch ----------
  const HOP = 1.3, HOLD = 0.17, HIGH = 4;        // długość jednego skoku w klockach, jaką jego część stopa stoi na ziemi, wysokość w pikselach
  const REACH = HOP * VX.TEXELS * HOLD / 2;        // tak daleko przed siebie sięga stopa: na ziemi nie przesuwa się względem niej
  const TALL = 40.4, SQUAT = VX.TEXELS;            // wysokość całości z krową; najniżej, jak się kuli: na jeden wolny klocek
  const SOLE = 11.4, BRIM = 13.2, BROW = 8;        // promień stopy z korzeniami, kapelusza z kropkami i czubka: nimi sięga do ziemi, gdy się przewraca
  // o ile niżej niż spód stojącego muchomora sięga krąg o promieniu r z wysokości y, gdy całość o wysokości h obróci się o kąt a dokoła swojego środka
  const dip = (a, h, y, r) => r * Math.abs(Math.sin(a)) - h / 2 - (y - h / 2) * Math.cos(a);
  const FLIPPING = 0.2;                            // sekundy na przewrót
  const BODY = [-4, 14], SHIFT = -9.05, BELLY = 7;      // z hero.js: oś tułowia krowy, gdzie on jest i na jakiej wysokości kończy się brzuch
  const HIPS = [[1.2, 11, 3.2], [1.2, 11, -3.2], [-7.2, 11, 3.1], [-7.2, 11, -3.1]];
  const KNEE = [[-1.6, 22, 9.8], [-9.6, 22, 8.6]], TOE = [[-0.4, 16, 14.8], [-10, 16, 14.4]], TUCK = 4.2;      // gdy siedzi: kolano i kopyto, przednia i tylna noga; o tyle bliżej brzucha są nogi od strony, której nie widać
  const ACTS = [["look", 2.6], ["graze", 4], ["chew", 3], ["look", 2.2], ["lick", 1.7], ["chew", 2.6]];

  // env → to, co muchomor robi w kroku gry; moduł hero go o to nie pyta, więc robi to mushCast
  const rides = new WeakMap();
  // zarodniki: opadają powoli i świecą
  const SPORE = { g: -0.0008, drag: 0.95, bounce: 0.05, from: 0.4, grow: 0.15, fade: 0.55, spin: 0.03, tumble: false }, POLLEN = ["#fff3cf", "#ffe3a1", "#ffd27a"].map((hex) => VX.dye(hex));

  function ride(env, { me, pose, vent, mat }) {
    const { world } = env, hero = env.scene.getObjectByName("hero"), body = hero.getObjectByName("torso").parent, stiff = [];
    hero.traverse((o) => { if (/^(leg|hoof)\d$/.test(o.name)) stiff.push(o); });
    const { mesh, dolls: [toad] } = P.troupe(env, [TOAD], { name: "hero toadstool", mat }), { all, stem, foot, threads, frill, face, cap, rim, shoulder } = toad;
    const legs = HIPS.map((_, i) => [toad["thigh" + i], toad["shin" + i], toad["hoof" + i]]);
    hero.add(mesh);
    stem.rotation.order = "XZY";                   // najpierw buzia obraca się w stronę widza, potem trzon się pochyla
    const squash = new Spring(4, 0.26), spread = new Spring(3.2, 0.34), lean = new Spring(3, 0.4), dangle = new Spring(2.4, 0.2), toss = new Spring(3.2, 0.24), wag = new Spring(3.4, 0.16);
    const hip = new THREE.Vector3(), knee = new THREE.Vector3(), toe = new THREE.Vector3(), dir = new THREE.Vector3(), p = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
    const rnd = VX.rng(23), side = { x: 0, y: 0, z: 0, yaw: 0 };      // side: gdzie po śmierci krowy stoi muchomor, w klockach od miejsca, w którym ona leży
    let stride = HOLD, over = 0, sprout = 0, bow = 0, shakeT = 9, shaken = -1, thumpT = 9, thumpY = 0, crackT = 9, loose = 0;
    let rode = 0, jolt = 0, flop = 0;              // na jakiej wysokości był tułów i o ile się przesuwa; o ile pikseli uginają się nogi leżącej na plecach

    // ---------- nogi ----------
    function bone(b, from, to, len) {
      const d = Math.max(1, dir.copy(to).sub(from).length());
      b.position.copy(from); b.scale.y = d / len; b.quaternion.setFromUnitVectors(DOWN, dir.divideScalar(d));
    }
    // Punkt tułowia krowy (w jej pikselach) w układzie kukiełki. Tułów ułoży się dopiero po stroju, więc dochodzi jolt: o ile pikseli
    // poza stroju przesunie go w tej klatce. Bez tego przy lądowaniu nogi zostawałyby na chwilę w powietrzu.
    const onCow = (v, x, y, z) => { v.set(x - BODY[0], y - BODY[1], z).applyMatrix4(body.matrix).multiplyScalar(SIZE); v.y += jolt; return v; };
    const height = () => lerp(BODY[1] + pose.lift + pose.bob, 7.2 + pose.bed, pose.back) * SIZE;      // wysokość tułowia, jaką policzy z pozy stroju hero.js
    function bend(on) { for (const leg of legs) for (const b of leg) b.scale.setScalar(on ? 1 : 0); for (const o of stiff) o.visible = !on; }      // nogi zgięte albo proste
    // noga i: udo leży na kapeluszu, reszta zwisa; seat = o ile wyżej niż zwykle jest siedzenie, float = 0..1 nogi unosi pęd
    function limb(i, seat, turn, float, ouch) {
      const back = i >> 1, right = i % 2 ? -1 : 1, h = HIPS[i], k = KNEE[back], q = TOE[back], t = VX.clock.t, sway = curb(dangle.lag * 0.16, 3), idle = Math.sin(t * 1.7 + i * 1.9) * 0.5, tuck = TUCK * (1 - me.s * right) / 2;
      onCow(hip, h[0], h[1], h[2]);
      knee.set(k[0], k[1] + seat + float * 1.5, k[2] * right);
      toe.set(q[0] + (back ? -1 : 1) * (float * 2 + ouch * 3) + idle, q[1] + seat + sway + float * 5 + ouch * 4, (q[2] - tuck + ouch * 0.5 + Math.abs(sway) * 0.15) * right);
      if (turn > 0) {                              // na plecach: nogi w górze i przebierają
        const paddle = Math.sin(t * 11 + i * 1.7) * 1.2;
        knee.lerp(onCow(p, h[0] + (back ? 0.4 : 4), h[1] - 6.5 + flop * 0.5, h[2] + right * 3), turn);
        toe.lerp(onCow(p, h[0] + (back ? 2.6 : 6) + paddle, h[1] - 14 + flop, h[2] + right * (2.4 + flop * 0.5)), turn);
      }
      const [thigh, shin, hoof] = legs[i];
      bone(thigh, hip, knee, THIGH); bone(shin, knee, toe, SHIN);
      hoof.position.copy(toe); hoof.quaternion.copy(shin.quaternion);
    }

    // ---------- miejsce ----------
    // ile pikseli jest nad stopami do sufitu; aside: liczy się też niskie przejście tyle klocków obok
    const headroom = (aside) => { const { x, y } = env.hero; return VX.rig.room(world, y, x - 0.37, x + 0.37, aside) / PX; };
    const need = (aside) => TALL + 1 - clamp(headroom(aside), SQUAT, TALL + 1);      // o tyle pikseli jest za wysoka
    // ile pikseli jest pod stopami do ziemi
    function footroom() {
      const { x, y } = env.hero, top = world.rows - Math.floor(y + 0.05); let free = 9;
      for (let c = Math.floor(x - 0.37); c <= Math.floor(x + 0.37); c++) for (let r = top; r < world.rows; r++) if (world.block(c, r)) { free = Math.min(free, y - (world.rows - r)); break; }
      return Math.max(0, free) / PX;
    }
    // Miejsce dla muchomora obok leżącej krowy: przed nią, za nią (dalej, gdy wbił się tam kilof), na tylnym rzędzie grzbietu,
    // a gdy nigdzie nie ma gruntu, na jej kopytach
    function stepAside() {
      const x = env.hero.x + me.lieX, y = env.hero.y + me.water + me.lieY, r = world.rows - Math.round(y), { near } = me;
      const flat = (c) => world.block(c, r) && (world.cell(c, r - 1) || {}).type === "empty";
      side.y = 0; side.z = 0;
      for (const way of [near, -near]) {
        side.x = way * (world.pickaxe && way !== near ? 1.18 : 1.02); side.yaw = way > 0 ? -2.2 : -0.9;      // stoi przodem do widza i trochę do krowy
        if (flat(Math.floor(x + side.x - 0.45)) && flat(Math.floor(x + side.x + 0.45))) return;
      }
      const line = world.land.map[world.floorRow];
      side.x = 0; side.yaw = -1.57;
      if (r === world.floorRow && [-0.45, 0.45].every((q) => VX.isBlock(line[Math.floor(x + q)] || " "))) side.z = -0.98; else side.y = 19 * PX;
    }
    // n zarodników dokoła brzegu kapelusza; out i rise = prędkość na zewnątrz i w górę
    function puff(n, out, rise, up, wait = 0) {
      const fx = env.parts.fx, x = env.hero.x + Math.cos(me.angle) * MID * PX, y = Math.max(env.hero.y, me.sink) + up * PX;
      if (fx) for (let i = 0; i < n; i++) {
        const a = (i + rnd() * 0.6) / n * TAU, c = Math.cos(a), d = Math.sin(a), k = 0.7 + rnd() * 0.6;
        fx.spawn(SPORE, x + c * 0.44, y + rnd() * 0.08, d * 0.4, c * out * k, rise * k, d * out * k, 0.045 + rnd() * 0.045, 46 + rnd() * 34, POLLEN[i % 3], 0.75, 1, rnd() * wait);
      }
    }

    // ---------- poza muchomora i krowy ----------
    function stand(dt) {
      const h = world.hero, t = VX.clock.t, { near, s, spin, walk, air, fall, moving, hurtT, joyT, water, doing, act, actT } = me;
      const rise = air * Math.max(0, -fall), drop = air * Math.max(0, fall), ouch = 1 - smoothstep(0.3, 0.5, hurtT);
      over = clamp(over + (h.onBack ? dt : -dt) / FLIPPING, 0, 1);
      const turn = smoothstep(0, 1, over), up = 1 - turn;
      bow = Math.max(need(0), VX.approach(bow, me.ground ? need(0.8) : 0, 24, dt));      // o tyle pikseli musi się schylić
      // Gdy gra podbija ją pod sam sufit, nad stopami ma mniej niż klocek, więc zostaje niżej: o sag pikseli, ale nie w ziemi. Krowa wciska się wtedy w kapelusz
      const tight = Math.max(0, SQUAT - headroom(0)), under = footroom(), sag = Math.min(under, tight) * up;

      // skoki: rusza od wybicia, stopa sięga w przód i zostaje na ziemi, aż kapelusz ją minie
      if (me.started) stride = HOLD;
      stride = (stride + Math.abs(me.dx) / HOP + me.push * dt * 1.8) % 1;
      const gait = Math.max(walk, me.push * 0.4) * (1 - air) * up, held = stride < HOLD, u = clamp((stride - HOLD) / (1 - HOLD), 0, 1);
      const press = held ? Math.sin(Math.PI * stride / HOLD) : 0, reach = gait * REACH * (held ? 1 - 2 * stride / HOLD : 2 * smoothstep(0, 1, u) - 1);
      const joy = (pulse(joyT, 0, 0.26) + pulse(joyT, 0.26, 0.48) * 0.6) * 5 * SIZE, hop = gait * 4 * u * (1 - u) * HIGH * (1 - clamp(bow / 6, 0, 1) * 0.8) + joy;

      // Co kilka sekund się otrząsa, zawsze wtedy, gdy krowa skubnie mu kapelusz
      if (doing === "graze" && act > 0.5 && actT > 2.6 && shaken !== me.no) { shaken = me.no; shakeT = 0; loose = 9; }
      shakeT += dt;
      const shiver = Math.sin(shakeT * 46) * (1 - smoothstep(0.2, 0.75, shakeT)), nibbled = doing === "graze" ? act * smoothstep(0.6, 1, actT) : 0;

      squash.to(0, dt); toss.to(0, dt); wag.to(0, dt);
      spread.to(drop - rise * 0.6 + ouch * 0.5 + (water ? 0.3 : 0), dt);
      lean.to(gait * -0.12 + rise * 0.1 - drop * 0.06 - me.push * 0.14 * up + ouch * 0.14, dt);
      const breath = Math.sin(t * 2.3) * 0.014 * (1 - walk) * (1 - air), low = Math.max(0, bow * 0.86 - 0.6) * up, thin = 1 - low / 12;      // resztę daje skłon krowy; kapelusz spłaszcza się bardziej niż trzon z buzią
      const tall = clamp(1 - low * 0.38 / NECK + (squash.x - gait * press * 0.2) * thin + gait * u * (1 - u) * 0.2 + rise * 0.04 + breath, 0.5, 1.2), wide = Math.pow(tall, -0.4);
      const puffy = clamp(1 - low * 0.62 / (SEAT - NECK) + (squash.x * 0.6 - gait * press * 0.1) * thin + rise * 0.05 + drop * 0.12 + breath, 0.3, 1.2), wider = Math.pow(puffy, -0.2), open = clamp(spread.x, -0.7, 1.35);

      // Na plecach wszystko obraca się dokoła osi krowy, a trzon zjeżdża do tyłu, żeby zrobić jej miejsce
      const tilt = lean.x * up, whole = NECK * tall + (TOP - NECK) * puffy, a = -near * Math.PI * turn;
      toad.root.rotation.y = me.angle;
      all.rotation.set(a, 0, tilt);
      const px = near * reach * Math.cos(me.angle), pz = near * reach * Math.sin(me.angle);      // krok w świecie biegnie w bok ekranu, a kukiełka stoi do niego skosem
      // Gra wybija ją z ziemi od razu; miska jeszcze przez chwilę się ziemi trzyma i rozciąga
      thumpT += dt; crackT += dt;
      const cling = turn * clamp((env.hero.y - thumpY) / PX, 0, 7) * (1 - smoothstep(0.02, 0.16, thumpT));
      const near3 = 3.4 * turn;                    // miska wysuwa się do widza: oś krowy biegnie w głąb, a z tyłu może stać ściana
      // Na boku sięga niżej, niż gdy stoi: stopą, jednym z brzegów kapelusza albo czubkiem. O tyle się unosi, jeśli ziemia jest tuż pod nią
      const brim = 1 + open * 0.12, mid = 1 + open * 0.08, neck = NECK * tall, ring = BRIM * wider * brim;
      const deep = Math.max(dip(a, whole, 0, SOLE * wide), dip(a, whole, neck, ring), dip(a, whole, neck + 5.4 * puffy, ring), dip(a, whole, whole, BROW));
      const float = (water ? 2 + Math.sin(t * 5) : 0) - sag, lift = turn ? Math.max(0, deep + cling + sag - under) : 0;
      all.position.set(lerp(MID + Math.sin(tilt) * SEAT, -11, turn) - near3 * Math.sin(me.angle),
        hop + float - cling + lift + (1 - Math.cos(a)) * whole / 2, near3 * Math.cos(me.angle) - Math.sin(a) * whole / 2);
      stem.position.set(-7 * turn, NECK * tall, 0); stem.scale.set(wide, tall, wide);
      stem.rotation.set(-pz / NECK * thin, lerp(-0.6 * s + near * spin * 0.45, 1.05 * s, turn) + shiver * 0.1, px / NECK * thin - 0.26 * turn);
      foot.position.set(px - 7 * turn, -px * Math.tan(tilt), pz); foot.rotation.z = -tilt - 0.26 * turn; foot.scale.set(wide, 1, wide);
      // korzonki wyrastają ze stopy dopiero w powietrzu i chowają się, zanim dotkną ziemi
      sprout = VX.approach(sprout, Math.max(turn, air), me.ground ? 40 : 12, dt); threads.scale.y = Math.max(0.01, Math.min(sprout, turn + (under - sag) / 5));
      frill.scale.setScalar(1).setX(1 + Math.max(0, open) * 0.1).setZ(1 + Math.max(0, open) * 0.1); frill.position.y = 8.4 - NECK - curb(squash.x * 4, 1.2);
      face.rotation.x = Math.PI * turn;            // buzia patrzy oczami do góry także z przewróconego muchomora
      cap.position.set(-Math.max(0, open) * 1.2, NECK * tall, 0); cap.scale.set(wider, puffy, wider);
      cap.rotation.set(curb(wag.x * 0.3, 0.2) * up, shiver * 0.16, curb(squash.v * 0.012, 0.1) * up);
      rim.scale.set(brim, 1, brim); rim.position.y = open * 0.8; shoulder.scale.set(mid, 1, mid); shoulder.position.y = 15 - NECK + open * 0.4;

      const seat = hop + float + NECK * tall + (SEAT - NECK) * puffy - SEAT;
      pose.back = turn; pose.bed = (5.5 - cling * 0.6 + curb(toss.x, 6 - bow * 0.35)) / SIZE;      // pod niskim sufitem miska wyrzuca ją niżej
      pose.bob = (seat - joy - sag * 0.6 + drop * 1.2 - rise * 1.8 + shiver * 0.5) / SIZE; pose.pitch = tilt + cap.rotation.z - bow * 0.022;
      jolt = height() - rode; rode += jolt;
      dangle.to(Math.max(env.hero.y, me.sink) / PX + SEAT + seat, dt);
      vent.back = lerp(0.46, 0.8, turn); vent.up = lerp(0.86, 0.45, turn);
      flop = curb(toss.lag * 0.5, 3) + tight / SIZE;      // przy odbiciu, a pod sufitem tyle, ile trzeba
      for (let i = 0; i < 4; i++) limb(i, seat, turn, drop, ouch);
      // Kilof: ostrze wisi za zadem i nie wystaje ponad rogi, a pod niskim sufitem zjeżdża na bok krowy od strony widza.
      // Na plecach krowa trzyma go na brzuchu między kopytami, bo pod nią przebijałby miskę; po drodze mija ją bokiem
      const { axe } = pose, stoop = clamp(bow / (TALL + 1 - SQUAT), 0, 1);
      axe[0] = lerp(-6, 1.5, turn); axe[1] = lerp(lerp(21.4, 18.2, stoop), stoop * 3 - 0.5 + flop, turn);
      axe[2] = 8.1 * s * (stoop * up + Math.sin(Math.PI * turn)); axe[3] = lerp(lerp(1.25, 1.45, stoop), Math.PI, turn);

      pose.gaze = bow > 4 && hurtT > 0.45 && joyT > 1.1 && !me.blink ? "half" : "";
      const blink = t % 4.3 < 0.13, gaze = hash(Math.floor(t / 1.7), 12);
      toad.look("face", ouch > 0.2 || squash.x < -0.12 || thumpT < 0.12 || (shakeT < 0.5 && !moving) ? "squeeze" : water || fall > 0.9 ? "wide" : joyT < 1.1 || crackT < 0.7 ? "happy" : blink ? "shut"
        : turn > 0.5 ? "look" : bow > 4 || nibbled > 0.5 ? "up" : moving || me.push > 0.5 ? near > 0 ? "ahead" : "aheadL" : gaze < 0.2 ? "aheadL" : gaze > 0.8 ? "ahead" : gaze > 0.68 ? "up" : "look");
    }
    // Ostatnia poza żywej krowy: od niej zaczyna się upadek, więc nic nie przeskakuje w jednej klatce
    const shapes = [foot, threads, stem, frill, face, cap, rim, shoulder], last = shapes.map(() => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), size: new THREE.Vector3() }));
    const start = new THREE.Vector3(), was = { roll: 0, tilt: 0, back: 0, bed: 0, bob: 0, pitch: 0 };
    function remember() {
      for (let i = 0; i < shapes.length; i++) { const { position, quaternion, scale } = shapes[i], l = last[i]; l.at.copy(position); l.turn.copy(quaternion); l.size.copy(scale); }
      was.roll = all.rotation.x; was.tilt = all.rotation.z; was.back = pose.back; was.bed = pose.bed; was.bob = pose.bob; was.pitch = pose.pitch;
      start.copy(all.position); start.y -= (1 - Math.cos(was.roll)) * TOP / 2; start.z += Math.sin(was.roll) * TOP / 2;
    }
    // Krowa spadła: leży na swoim miejscu, a muchomor podskoczył, staje obok niej i chwieje się coraz mniej. Z pleców robi przy tym fikołka
    function fallen(dt) {
      if (me.deadT <= dt) { stepAside(); bend(false); remember(); }
      const { deadT, angle } = me, go = clamp(deadT / FLIP, 0, 1), c = Math.cos(angle), n = Math.sin(angle), rock = Math.exp(-Math.max(0, deadT - FLIP) * 2.2) * smoothstep(0, 0.3, deadT), t = VX.clock.t;
      const x = side.x * go / PX, z = side.z * go / PX, bump = pulse(deadT, FLIP - 0.04, FLIP + 0.16);
      squash.to(0, dt); spread.to(0, dt);
      const tall = clamp(1 - bump * 0.3 + Math.sin(t * 2.3) * 0.014, 0.6, 1.2);
      toad.root.rotation.y = angle;
      const nod = Math.cos(deadT * 11) * 0.1 * rock, sway = Math.sin(deadT * 11) * 0.18 * rock;
      const still = 1 - smoothstep(0, 0.2, deadT), full = Math.abs(was.roll) > Math.PI / 2 ? Math.sign(was.roll) * TAU : 0, roll = lerp(was.roll, full, smoothstep(0, 0.85, go));
      all.rotation.set(nod + roll, (side.yaw - angle) * smoothstep(0, 1, go), sway + was.tilt * still);
      const high = side.y * go * go / PX + Math.sin(Math.PI * go) * 12 + (Math.abs(nod) + Math.abs(sway)) * 8;      // kołysze się na brzegu stopy, nie w ziemi
      all.position.set(x * c - z * n, high, x * n + z * c).addScaledVector(start, still);
      all.position.y += (1 - Math.cos(roll)) * TOP / 2; all.position.z -= Math.sin(roll) * TOP / 2;
      stem.position.set(0, NECK * tall, 0); stem.scale.set(1, tall, 1); stem.rotation.set(0, 0, 0); foot.position.set(0, 0, 0); foot.rotation.z = 0; foot.scale.setScalar(1); threads.scale.y = 0.01;
      face.rotation.x = 0; frill.scale.setScalar(1); frill.position.y = 8.4 - NECK;
      cap.position.set(0, NECK * tall, 0); cap.scale.setScalar(1); cap.rotation.set(Math.cos(deadT * 11 - 0.8) * 0.1 * rock, 0, Math.sin(deadT * 11 - 0.8) * 0.14 * rock);
      rim.scale.setScalar(1); rim.position.y = 0; shoulder.scale.setScalar(1); shoulder.position.y = 15 - NECK;
      for (let i = 0; i < shapes.length; i++) { const { position, quaternion, scale } = shapes[i], l = last[i]; position.lerp(l.at, still); quaternion.slerp(l.turn, still); scale.lerp(l.size, still); }
      pose.back = was.back; pose.bed = was.bed * (1 - go); pose.bob = was.bob * still; pose.pitch = was.pitch * still;      // kto leżał już na plecach, na nich zostaje
      toad.look("face", deadT < 0.4 ? "wide" : t % 3.1 < 0.13 ? "shut" : "sad");
    }

    rides.set(env, () => { if (loose) { puff(loose, 0.012, 0.004, 13, 26); loose = 0; } });
    return {
      acts: ACTS,
      reset() {
        stride = HOLD; over = sprout = bow = loose = 0; shakeT = thumpT = crackT = 9; shaken = -1;
        for (const q of [squash, spread, lean, toss, wag]) q.set(0);
        pose.size = SIZE; pose.sit = 1; pose.lift = SEAT / SIZE - BELLY; dangle.set(env.hero.y / PX + SEAT);
        for (let i = 0; i < 4; i++) { const [x, y, z] = TOE[i >> 1]; pose.legs[i] = [x / SIZE - SHIFT + BODY[0], y / SIZE - pose.lift, (i % 2 ? -z : z) / SIZE]; }
        bend(true);
        body.rotation.set(0, 0, 0); body.scale.set(1, 1, 1); body.position.set(SHIFT, BODY[1] + pose.lift, 0); body.updateMatrix(); rode = (BODY[1] + pose.lift) * SIZE; jolt = 0;
      },
      on(type, data) {
        if (type === "land") {
          const hard = clamp(data.vy / 13, 0.1, 1);
          wag.v += hard * 1.2;
          if (over > 0.5) { squash.x = -0.34; squash.v = 0; toss.x = -4; toss.v = 30; thumpT = 0; thumpY = env.hero.y; puff(6, 0.016, 0.035, 14); }      // trampolina
          else { squash.x = Math.min(squash.x, -0.1 * hard); squash.v -= hard * 9; if (data.vy > 9) puff(18, 0.05, 0.012, 11); }
        }
        if (type === "jump") { squash.v += 2.3; toss.v += over > 0.5 ? 60 : 0; }
        if (type === "dig" && over > 0) squash.v += 3;
        if (type === "break" && over > 0) { crackT = 0; toss.v += 50; puff(8, 0.03, 0.05, 14); }
        if (type === "hurt") { squash.v += 2; spread.v += 14; wag.v += 5; }
      },
      update(dt) { if (me.dead) fallen(dt); else stand(dt); },
    };
  }

  VX.theme("mush", { ride });

  // ==========================================================================
  //  Zwierzęta chodzą po tylnym rzędzie grzbietu, który zawsze stoi. Każde ma swój odcinek [od, do] w kolumnach mapy,
  //  z dala od dołów, kolców i bramy. Gdy ktoś wykopie klocek przed nim, idzie dalej od dziury.
  // ==========================================================================
  const BACK = -0.99, SCALE = 1.06;                // na tej głębokości chodzą, więc nawet obracając się do widza, nie wchodzą w pas gry; trochę większe niż w pikselach gry
  const HOMES = [[3.6, 6.6], [11.6, 18.4], [25, 27.4], [31.2, 34.6], [42.6, 45]];      // ślimak, jeż, żuk, żuk, ślimak

  VX.add("mushCast", (env) => {
    const { world } = env, floor = world.floor, { dolls } = P.troupe(env, [SNAIL, HEDGEHOG, BEETLE, BEETLE, SNAIL], { name: "mush animals" });
    // gwiazdki krążą nad głową krowy, a ta siedzi wyżej niż w innych krainach
    if (env.parts.hero) env.parts.hero.head = { ahead: 0.2, up: 1.42 };
    const pets = dolls.map((doll, i) => ({ doll, home: HOMES[i], from: 0, to: 0, x: 0, way: 1, side: 1, speed: 0, pace: 0, shy: 0, step: i * 0.37, n: i }));
    // odcinek, na którym przed zwierzęciem stoi jeszcze klocek gry: ten, w którym jest, albo najbliższy
    function settle(pet) {
      const [a, b] = pet.home, whole = (x) => world.block(Math.floor(x), world.floorRow);
      let best = 99, from = a, to = b;
      for (let c = Math.floor(a); c <= Math.floor(b); c++) {
        if (!whole(c)) continue;
        let end = c; while (end < Math.floor(b) && whole(end + 1)) end++;
        const l = Math.max(a, c + 0.3), r = Math.min(b, end + 0.7), off = Math.max(0, l - pet.x, pet.x - r);
        if (r > l && off < best) { best = off; from = l; to = r; }
        c = end;
      }
      pet.from = from; pet.to = to;
    }
    const near = (pet, reach) => !world.menu && Math.abs(env.hero.x - pet.x) < reach && env.hero.y < floor + 2.6 && env.hero.y > floor - 1.5;
    // Idzie tam, gdzie patrzy, z prędkością `want`; na końcu odcinka zawraca, a spoza niego wraca najkrótszą drogą. Żeby zawrócić, hamuje, obraca się
    // przodem do widza w tempie `spin` i dopiero wtedy rusza, więc nigdy nie idzie tyłem. pace: jak szybko pracują nogi, także przy obrocie w miejscu.
    function walk(pet, want, pull, spin, dt) {
      if (want) { if (pet.x <= pet.from) pet.way = 1; else if (pet.x >= pet.to) pet.way = -1; }
      const left = pet.way - pet.side; pet.side += clamp(left, -spin * dt, spin * dt);
      const face = Math.sin(pet.side * Math.PI / 2);
      pet.speed = VX.approach(pet.speed, want * Math.max(0, face * pet.way), pull, dt);
      pet.x = clamp(pet.x + face * pet.speed * dt, Math.min(pet.x, pet.from), Math.max(pet.x, pet.to));
      pet.pace = VX.approach(pet.pace, Math.max(pet.speed, left ? spin * 0.2 : 0), 24, dt); pet.step += pet.pace * dt;
      const { root } = pet.doll;
      root.position.set(pet.x, floor, BACK); root.rotation.set(0, -Math.PI / 2 + face * (Math.PI / 2 - 0.32), 0); root.scale.setScalar(PX * SCALE);
    }
    // grupa nóg w kroku g: w górze sięga do przodu, na ziemi zostaje z tyłu; y = wysokość jej osi
    function tread(legs, g, far, high, y) { legs.position.x = Math.sin(g) * far; legs.position.y = y + Math.max(0, Math.cos(g)) * high; }
    const lost = (pet) => pet.x < pet.from - 0.02 || pet.x > pet.to + 0.02;      // stoi przy dziurze

    // Ślimak pełznie, a gdy krowa jest blisko, chowa się do muszli i wygląda dopiero po chwili
    function creep(pet, dt) {
      const { foot, head, hornR, hornL, shell } = pet.doll, t = VX.clock.t + pet.n * 7, scared = near(pet, 1.9);
      pet.shy = VX.approach(pet.shy, scared ? 1 : 0, scared ? 11 : 1.1, dt);
      const out = 1 - smoothstep(0.1, 0.8, pet.shy), crawl = Math.sin(t * 2.6);
      walk(pet, (lost(pet) ? 0.5 : 0.11) * smoothstep(0.8, 1, out) * (0.75 + 0.25 * crawl), 6, (lost(pet) ? 3 : 0.9) * out, dt);      // zawraca powoli, jak to ślimak
      foot.scale.set(lerp(0.35, 1 + crawl * 0.05, out), lerp(0.6, 1, out), lerp(0.7, 1, out));
      head.position.x = lerp(0, 4 + crawl * 0.25, out); head.scale.setScalar(lerp(0.2, 1, out)); head.rotation.set(0, Math.sin(t * 0.7) * 0.25, 0.08 + Math.sin(t * 0.9) * 0.08);
      hornR.scale.y = clamp(out * 1.4 - 0.3, 0.1, 1); hornL.scale.y = clamp(out * 1.25 - 0.2, 0.1, 1);
      hornR.rotation.set(0.24, 0, -0.1 + Math.sin(t * 1.3) * 0.16); hornL.rotation.set(-0.24, 0, -0.1 + Math.sin(t * 1.1 + 2) * 0.16);
      shell.position.y = lerp(0.2, 1.6 + crawl * 0.12, out); shell.rotation.set(0, 0, (1 - out) * 0.1 + crawl * 0.03 * out);
    }
    // Jeż węszy i drepcze od miejsca do miejsca; przed krową ucieka truchtem, a gdy nie ma dokąd, zwija się w kulkę
    function trot(pet, dt) {
      const { body, face, pawA, pawB, bolete } = pet.doll, t = VX.clock.t, scared = near(pet, 2.4), away = env.hero.x < pet.x ? 1 : -1;
      const cornered = scared && (away > 0 ? pet.x > pet.to - 0.3 : pet.x < pet.from + 0.3), slot = Math.floor(t / 2.9), busy = hash(slot, 51) < 0.55;
      if (scared && !cornered) pet.way = away; else if (pet.slot !== slot && !scared) { pet.slot = slot; pet.way = hash(slot, 52) < 0.5 ? -1 : 1; if (pet.x > pet.to - 0.8) pet.way = -1; if (pet.x < pet.from + 0.8) pet.way = 1; }
      pet.shy = VX.approach(pet.shy, cornered ? 1 : 0, cornered ? 9 : 1.6, dt);
      walk(pet, cornered ? 0 : scared || lost(pet) ? 2.3 : busy ? 0.55 : 0, scared ? 10 : 5, scared ? 9 : 3.2, dt);
      const g = pet.step * 17, run = clamp(pet.pace / 0.5, 0, 1), sniff = (1 - run) * (1 - pet.shy) * Math.max(0, Math.sin(t * 1.1)) * Math.sin(t * 15);
      const ball = smoothstep(0, 1, pet.shy);
      body.position.y = 3 + run * Math.abs(Math.sin(g)) * 0.9 - ball * 1.2; body.rotation.set(run * Math.sin(g) * 0.06, 0, run * Math.sin(g * 2) * 0.04 - ball * 0.18); body.scale.set(1 - ball * 0.08, 1 + Math.sin(t * 2.7) * 0.015, 1 + ball * 0.06);
      face.position.set(5.6 - ball * 3.4, 1 - (1 - run) * 0.5 - ball * 0.6, 0); face.rotation.set(0, Math.sin(t * 0.8) * 0.2 * (1 - run) * (1 - ball), -0.12 * (1 - run) + sniff * 0.07 - ball * 0.5); face.scale.setScalar(1 - ball * 0.45);
      tread(pawA, g, 1.8 * run, 0.9 * run, 2.4); tread(pawB, g + Math.PI, 1.8 * run, 0.9 * run, 2.4); pawA.scale.y = pawB.scale.y = 1 - ball * 0.6;
      bolete.rotation.set(Math.sin(g + 1) * 0.1 * run, 0.5, 0.2 + Math.sin(g * 2 + 0.8) * 0.08 * run - ball * 0.2);
    }
    // Żuk biegnie kawałek i odpoczywa; przy krowie przywiera do ziemi
    function scurry(pet, dt) {
      const { body, feelers, legsA, legsB } = pet.doll, t = VX.clock.t + pet.n * 3.1, scared = near(pet, 1.3), slot = Math.floor(t / 1.9), run = hash(slot, pet.n) < 0.42;
      if (pet.slot !== slot) { pet.slot = slot; if (!scared && hash(slot, pet.n + 9) < 0.3) pet.way = -pet.way; }
      pet.shy = VX.approach(pet.shy, scared ? 1 : 0, scared ? 12 : 2, dt);
      walk(pet, lost(pet) ? 0.9 : scared || !run ? 0 : 0.6, 10, 3.2, dt);
      const g = pet.step * 28, go = clamp(pet.pace / 0.3, 0, 1);
      body.position.y = 1.4 - pet.shy * 0.7 + go * Math.abs(Math.sin(g)) * 0.25; body.rotation.z = Math.sin(g) * 0.03 * go;
      tread(legsA, g, 1.1 * go, 0.5 * go, 1); tread(legsB, g + Math.PI, 1.1 * go, 0.5 * go, 1);
      feelers.rotation.set(0, Math.sin(t * 5) * 0.2, 0.35 + Math.sin(t * 3.1) * 0.2 - pet.shy * 0.5);
    }
    const ACT = [creep, trot, scurry, scurry, creep];

    return {
      reset() { for (const pet of pets) { pet.x = lerp(pet.home[0], pet.home[1], 0.35 + pet.n * 0.08); pet.way = pet.side = pet.n % 2 ? -1 : 1; pet.speed = pet.pace = pet.shy = 0; settle(pet); } },
      on(type) { if (type === "break" || type === "restore") for (const pet of pets) settle(pet); },
      tick() { const shed = rides.get(env); if (shed) shed(); },
      update(dt) { for (let i = 0; i < pets.length; i++) ACT[i](pets[i], dt); },
    };
  }, "mush");
})();
