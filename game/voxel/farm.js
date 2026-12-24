// ==========================================================================
//  Drugi brzeg rzeki: polska wieś w słoneczny poranek (z od -22 do -78).
//  Brzeg zaczyna się przy z = -22, wierzch trawy przy wodzie leży na y = 1, a przy z = -78 na y = 5.
//
//  Kolejno w pliku: tekstury, mapa (wysokość gruntu i pola), światło policzone na stałe,
//  rośliny, budynki i drobiazgi, a na końcu moduł, który to składa i porusza.
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS;
  const { clamp, lerp, smoothstep, approach, hash, noise } = VX;

  // ==========================================================================
  //  Tekstury. Wieś jest dalej niż gra, więc kolory są jaśniejsze i spokojniejsze niż w terenie.
  // ==========================================================================
  const R = {
    meadow:  ["#6b9a55", "#7ca95a", "#8fb862", "#a3c66e", "#b7d37f", "#cbe094"],
    bank:    ["#6a5243", "#7d6350", "#91755d", "#a5886d", "#b99d80", "#cbb295"],
    sand:    ["#b79c72", "#c9ae82", "#d9c094", "#e6d0a8", "#f0dfbe"],
    soil:    ["#5e473d", "#70564a", "#836758", "#967a68", "#a98e7a"],
    stone:   ["#74767c", "#8a8c90", "#a0a1a2", "#b6b5b2", "#cbc9c3"],
    wheat:   ["#a57c3f", "#bd9249", "#d0a857", "#dfbd6c", "#ebcf86", "#f6e2a6"],
    rape:    ["#bfa321", "#d6bb2d", "#e8d03c", "#f3e055", "#faee84"],
    phacelia: ["#7f7fb4", "#9494c6", "#a9a9d6", "#bfc0e4", "#d6d6ef"],
    elder:   ["#cfd0bd", "#e4e4d2", "#f3f2e6", "#fdfcf5"],
    red:     ["#7a4a38", "#935a42", "#a96c4f"],
    stalk:   ["#567a45", "#68904e", "#7ea45a", "#95b76a", "#adc97e"],
    cabbage: ["#5a8a62", "#6f9e72", "#88b283", "#a1c495", "#b9d3a8", "#d0e0bd"],
    oak:     ["#35613f", "#457545", "#58894c", "#6e9d56", "#87b163", "#a3c576"],
    birch:   ["#5a8446", "#6f994c", "#88ae56", "#a2c163", "#bcd276", "#d4e18f"],
    poplar:  ["#2f5c48", "#3d6f50", "#4f8358", "#659762", "#7fab6f", "#9cbf82"],
    apple:   ["#3f6e41", "#518248", "#669751", "#7eab5d", "#98be6d", "#b4d083"],
    willow:  ["#6f9455", "#86a95f", "#9dbd6b", "#b4ce7d", "#cbdc94", "#e0e9b2"],
    bark:    ["#4d3c35", "#5f4b41", "#735c4f", "#87705f", "#9b8572"],
    white:   ["#3d3a40", "#77747c", "#b9b7bd", "#dcdadc", "#f1efed", "#ffffff"],
    plank:   ["#5d473d", "#725849", "#876a57", "#9b7d67", "#af9279", "#c2a88e"],
    thatch:  ["#8d7a5e", "#a18d6d", "#b5a07d", "#c6b28d", "#d5c39f", "#e3d4b3"],
    lime:    ["#b9b4b4", "#cdc8c4", "#dfdad3", "#ece8df", "#f6f3ea", "#fffdf6"],
    tile:    ["#7c3833", "#964539", "#b05645", "#c66a54", "#d88068", "#e69a82"],
    blue:    ["#34598a", "#4672a6", "#5f8dbf", "#82abd6", "#abcbe9", "#d3e6f6"],
    brick:   ["#77473e", "#90584b", "#a96c5b", "#bf8471", "#d3a08e"],
    glass:   ["#3f5a72", "#55748c", "#7391a6", "#9cb6c4", "#d5e4e8"],
    pink:    ["#b0567c", "#cc7597", "#e29ab4", "#f3c3d2"],
    cotton:  ["#cfcbd0", "#e2dfe0", "#f1efec", "#fbfaf6", "#ffffff"],
  };
  const paint = VX.tex.painter("cow");
  const several = (name, n, fn) => { for (let i = 0; i < n; i++) paint(name + i, (t) => fn(t, i)); };

  // ---------- grunt ----------
  several("farmGrass", 3, (t) => {
    t.fill(R.meadow, (x, y) => 0.55 + (t.noise(x, y, 3) - 0.5) * 0.22 + (t.noise(x, y, 10, 2) - 0.5) * 0.2);
    for (let i = 0; i < 40; i++) { const x = t.rand() * N, y = t.rand() * N; t.add(x, y, 0.17); t.add(x, y + 1, -0.12); }
  });
  // skarpa: darń zwisa na ziemię; niski stopień pokazuje samą darń
  several("farmBank", 3, (t) => {
    t.fill(R.bank, (x, y) => 0.5 + (t.noise(x, y, 5) - 0.5) * 0.36 + (t.noise(x, y, 14, 5) - 0.5) * 0.2, (x, y) => t.noise(x, y, 7, 3) * 0.8);
    for (let i = 0; i < 4; i++) t.blob(t.rand() * N, 14 + t.rand() * 18, 1.6 + t.rand(), 1.2 + t.rand() * 0.6, R.stone, 0.6, 0.6, 0.1);
    t.relief(0.3);
    for (let x = 0; x < N; x++) {
      const d = 8 + Math.round(t.noise(x, 0, 7) * 4 + t.noise(x, 5, 16) * 3);
      for (let y = 0; y < d; y++) t.put(x, y, R.meadow, 0.72 - y / d * 0.34 + (t.noise(x, y, 16, 4) - 0.5) * 0.26, 0);
      t.add(x, d, -0.22); t.add(x, d + 1, -0.1);
    }
  });
  several("farmSand", 2, (t) => {
    t.fill(R.sand, (x, y) => 0.58 + (t.noise(x, y, 4) - 0.5) * 0.26 + (t.noise(x, y, 16, 3) - 0.5) * 0.16, 0);
    for (let i = 0; i < 3; i++) t.blob(t.rand() * N, t.rand() * N, 1.2 + t.rand(), 1, R.stone, 0.62, 0.7, 0);
    t.relief(0.3);
  });
  // bruzdy biegną w głąb obrazu (pionowo na teksturze): skiba ze światłem z lewej, rowek w cieniu, a na nich grudy
  paint("farmSoil", (t) => {
    t.fill(R.soil, (x, y) => {
      const k = ((x + (t.noise(x, y, 8) - 0.5) * 3.4) % 16 + 16) % 16;
      return 0.5 + 0.17 * Math.cos((k - 3) / 16 * Math.PI * 2) + (t.noise(x, y, 14, 2) - 0.5) * 0.2;
    });
    for (let i = 0; i < 16; i++) { const x = t.rand() * N, y = t.rand() * N; t.blob(x + 0.7, y + 0.9, 1.5, 1.1, R.soil, 0.22, 0, 0); t.blob(x, y, 1.4, 1, R.soil, 0.62 + t.rand() * 0.2, 0, 0); }
  });
  paint("farmSoilSide", (t) => { t.fill(R.soil, (x, y) => 0.5 - y / N * 0.3 + (t.noise(x, y, 7) - 0.5) * 0.4, (x, y) => t.noise(x, y, 8, 2)); t.relief(0.3); });

  // ---------- zboże, rzepak, kapusta ----------
  paint("farmWheatTop", (t) => t.fill(R.wheat, (x, y) => 0.5 + (t.noise(x, y, 5) - 0.5) * 0.24 + (hash(x, y, 5) - 0.5) * 0.3));
  // ściana łanu: kłosy u góry, niżej łodygi coraz ciemniejsze
  paint("farmWheatSide", (t) => {
    t.fill(R.wheat, (x, y) => (x % 3 === 0 ? 0.2 : x % 3 === 1 ? 0.62 : 0.46) - y / N * 0.22 + (hash(x, 3) - 0.5) * 0.2);
    for (let i = 0; i < 16; i++) { const x = i * 2 + (i % 2), y0 = Math.floor(t.rand() * 5); for (let k = 0; k < 7; k++) { t.put(x, y0 + k, R.wheat, 0.95 - k * 0.05); t.put(x + 1, y0 + k, R.wheat, k % 2 ? 0.55 : 0.78); } }
  });
  paint("farmEars", (t) => {
    t.clear();
    for (let i = 0; i < 14; i++) {
      const x = 0.5 + i * 2.25 + t.rand() * 1.4, top = 4 + t.rand() * 8, lean = (t.rand() - 0.5) * 5;
      for (let y = Math.floor(top); y < N; y++) { const q = 1 - (y - top) / (N - top); t.put(x + lean * q * q, y, R.wheat, 0.3 + q * 0.3); }
      for (let k = 0; k < 7; k++) { const q = 1 - k / (N - top); t.put(x + lean * q * q, top + k, R.wheat, 0.86 - k * 0.05); t.put(x + lean * q * q + 1, top + k, R.wheat, k % 2 ? 0.52 : 0.74); }
      t.put(x + lean, top - 1, R.wheat, 0.7);
    }
  });
  // rzepak i facelia: te same rośliny, inne kwiaty
  function flowerCrop(name, ramp) {
    const blossom = (t, x, y, v) => { t.put(x, y, ramp, v); t.put(x + 1, y, ramp, v - 0.12); t.put(x, y + 1, ramp, v - 0.2); t.put(x + 1, y + 1, ramp, v - 0.35); };
    paint(name + "Top", (t) => {
      t.fill(ramp, (x, y) => 0.45 + (t.noise(x, y, 7) - 0.5) * 0.4);
      for (let i = 0; i < 26; i++) t.put(t.rand() * N, t.rand() * N, R.stalk, 0.5);
      for (let i = 0; i < 90; i++) blossom(t, t.rand() * N, t.rand() * N, 0.6 + t.rand() * 0.3);
    });
    paint(name + "Side", (t) => {
      t.fill(R.stalk, (x, y) => (x % 4 === 0 ? 0.1 : 0.45) - y / N * 0.25 + (t.noise(x, y, 9) - 0.5) * 0.3);
      for (let i = 0; i < 80; i++) { const y = t.rand() * t.rand() * 17; blossom(t, t.rand() * N, y, 0.9 - y * 0.03); }
    });
    paint(name, (t) => {
      t.clear();
      for (let i = 0; i < 9; i++) {
        const x = 2 + i * 3.3 + t.rand() * 1.6, top = 4 + t.rand() * 8;
        for (let y = Math.floor(top); y < N; y++) t.put(x, y, R.stalk, 0.35 + (N - y) / N * 0.3);
        for (let k = 0; k < 8; k++) blossom(t, x - 1.5 + t.rand() * 3 - (k > 4 ? 0.8 : 0), top + k * 0.9, 0.92 - k * 0.05);
      }
    });
  }
  flowerCrop("farmRape", R.rape);
  flowerCrop("farmPhacelia", R.phacelia);
  // kapusta: zwinięte liście z jasnym nerwem i jaśniejszym brzegiem
  paint("farmCabbage", (t) => {
    t.fill(R.cabbage, 0.3);
    for (const [cx, cy, r, v] of [[5, 7, 8, 0.3], [27, 9, 8, 0.34], [16, 4, 9, 0.42], [8, 22, 9, 0.44], [25, 24, 9, 0.48], [16, 15, 9, 0.6]]) {
      t.blob(cx, cy, r, r * 0.92, R.cabbage, v + 0.2, 0, 0.08); t.blob(cx, cy + 0.6, r - 1.4, r * 0.92 - 1.4, R.cabbage, v, 0, 0.08);
      t.line(cx, cy + r - 3, cx, cy - r + 5, R.cabbage, v + 0.24); t.line(cx, cy + 2, cx - 3, cy - 1, R.cabbage, v + 0.12); t.line(cx, cy + 2, cx + 3, cy - 1, R.cabbage, v + 0.12);
    }
  });

  // ---------- liście: drobne kępki, każda następna jaśniejsza i bliżej widza ----------
  function leaves(t, ramp, n, r) {
    t.fill(ramp, (x, y) => 0.2 + t.noise(x, y, 8) * 0.18);
    for (let i = 0; i < n; i++) {
      const q = i / n, x = t.rand() * N, y = t.rand() * N, s = r * (0.7 + t.rand() * 0.6);
      t.blob(x + 0.9, y + 1.1, s, s * 0.8, ramp, 0.16 + q * 0.18, 0, 0.1);
      t.blob(x, y, s, s * 0.8, ramp, 0.3 + q * 0.38, 0.7, 0.15);
    }
    t.relief(0.28);
  }
  several("farmOak", 2, (t) => leaves(t, R.oak, 34, 3.1));
  several("farmBirch", 2, (t) => leaves(t, R.birch, 46, 2.2));
  several("farmPoplar", 2, (t) => leaves(t, R.poplar, 44, 2.4));
  several("farmApple", 2, (t) => leaves(t, R.apple, 38, 2.7));
  several("farmWillow", 2, (t) => {
    t.fill(R.willow, (x, y) => 0.2 + (t.noise(x, y, 12) - 0.5) * 0.2);
    for (let i = 0; i < 30; i++) { const x = t.rand() * N, y = t.rand() * N, len = 8 + t.rand() * 10; for (let s = 0; s < len; s++) { const v = 0.4 + i / 30 * 0.5 - s / len * 0.2; t.put(x, y + s, R.willow, v); if (s % 3) t.put(x + (s % 2 ? 1 : -1), y + s, R.willow, v - 0.14); } }
  });

  // kwitnący czarny bez: na liściach płaskie białe baldachy
  paint("farmElder", (t) => {
    leaves(t, R.apple, 40, 2.6);
    for (let i = 0; i < 8; i++) { const x = t.rand() * N, y = t.rand() * N; t.blob(x + 0.8, y + 1.2, 3.2, 2, R.apple, 0.1, 0, 0); t.blob(x, y, 3, 1.8, R.elder, 0.5, 0, 0.4); for (let k = 0; k < 5; k++) t.put(x - 2.5 + t.rand() * 5, y - 1.5 + t.rand() * 2, R.elder, 0.9); }
  });
  // Zwisające witki: cienki pęd, a na nim kępki listków raz z jednej, raz z drugiej strony. Listki mają po kilka
  // pikseli, bo mniejsze z tej odległości zamieniają się w szum.
  function twigs(name, ramp, n, tall) {
    paint(name, (t) => {
      t.clear();
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * N / n + (t.rand() - 0.5) * 3, len = 9 + t.rand() * 21, lean = (t.rand() - 0.5) * 5, bend = (y) => Math.round(x + lean * (y / N) ** 2);
        for (let y = 0; y < len; y++) t.put(bend(y), y, ramp, 0.26);
        for (let y = Math.floor(t.rand() * 3), e = i % 2; y < len; y += tall + Math.floor(t.rand() * 2.4), e = 1 - e) {
          const px = bend(y) + (e ? 1 : -2), v = 0.74 - y / N * 0.3 - e * 0.16;
          for (let b = 0; b < tall; b++) for (let a = 0; a < 2; a++) if (b < tall - 1 || a === (e ? 0 : 1)) t.put(px + a, y + b, ramp, v - b * 0.08);
        }
      }
    });
  }
  twigs("farmStrand", R.willow, 6, 4);
  twigs("farmTwig", R.birch, 5, 3);

  // ---------- drewno i kora ----------
  paint("farmBark", (t) => {
    t.fill(R.bark, (x, y) => 0.5 + (t.noise(x * 2.0, y * 0.5, 8) - 0.5) * 0.7 + (hash(x, y >> 2, 1) - 0.5) * 0.2, (x, y) => t.noise(x * 2, y * 0.5, 8) * 0.9);
    t.relief(0.3);
  });
  paint("farmBirchBark", (t) => {
    t.fill(R.white, (x, y) => 0.82 + (t.noise(x, y, 5) - 0.5) * 0.2);
    for (let i = 0; i < 13; i++) { const x = t.rand() * N, y = t.rand() * N, w = 1 + t.rand() * 5; for (let k = 0; k < w; k++) t.put(x + k, y, R.white, 0.12); if (w > 4) for (let k = 1; k < w - 1; k++) t.put(x + k, y + 1, R.white, 0.25); }
  });
  const boards = (t, ramp, w, mid = 0.5) => {
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
      const b = Math.floor(x / w), k = x % w, tone = (hash(b, t.seed, 4) - 0.5) * 0.24;
      t.put(x, y, ramp, k === 0 ? 0.06 : mid + tone + (k === 1 ? 0.12 : 0) + (t.noise(x * 3, y * 0.6, 16, b) - 0.5) * 0.3);
    }
    for (let i = 0; i < 2; i++) { const x = Math.floor(t.rand() * (N / w)) * w + w / 2, y = t.rand() * N; t.blob(x, y, 1.4, 2, ramp, mid - 0.28, 0, 0); }
  };
  several("farmPlank", 2, (t) => boards(t, R.plank, 8));
  paint("farmBeam", (t) => t.fill(R.plank, (x, y) => 0.68 + (t.noise(x * 0.6, y * 2, 12) - 0.5) * 0.34));
  // sztachety z ostrymi czubkami i dwie poprzeczki
  paint("farmPicket", (t) => {
    t.clear();
    for (const y of [11, 12, 23, 24]) for (let x = 0; x < N; x++) t.put(x, y, R.lime, y % 2 ? 0.3 : 0.12);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { const x = 1 + i * 8 + k; for (let y = 5 + Math.abs(k - 2); y < N; y++) t.put(x, y, R.lime, (k === 4 ? 0.3 : k === 0 ? 0.85 : 0.66) - (y > 26 ? 0.14 : 0) + (hash(i, y >> 2, 2) - 0.5) * 0.1); }
  });

  // ---------- budynki ----------
  // bielona ściana: ledwie widoczne pociągnięcia pędzla, przy ziemi szarzej
  paint("farmLime", (t) => t.fill(R.lime, (x, y) => 0.74 + (t.noise(x * 0.7, y * 1.6, 8) - 0.5) * 0.22));
  paint("farmStone", (t) => {
    t.fill(R.stone, 0.12);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const x = i * 8 + (r % 2) * 4 + t.rand() * 1.5, y = r * 8, v = 0.45 + t.rand() * 0.35; for (let b = 1; b < 7; b++) for (let a = 1; a < 7 + (i % 2); a++) if (!((a === 1 || a > 5) && (b === 1 || b === 6))) t.put(x + a, y + b, R.stone, v, 0.6); }
    t.relief(0.3);
  });
  // karpiówka: rzędy zaokrąglonych dachówek po 8 pikseli, co drugi rząd przesunięty o pół
  paint("farmTile", (t) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const r = Math.floor(y / 8), k = (x + (r % 2) * 4) % 8, b = y % 8, tone = (hash(Math.floor((x + (r % 2) * 4) / 8) % 4, r, 8) - 0.5) * 0.2;
      const edge = b === 7 ? k > 1 && k < 6 ? 0.18 : 0.1 : b === 6 && (k < 2 || k > 5) ? 0.12 : 0;
      t.put(x, y, R.tile, edge || (k === 7 ? 0.3 : 0.52 + tone + (k === 1 ? 0.18 : 0) + (b < 2 ? -0.12 : 0.04 * b)));
    }
  });
  paint("farmShingle", (t) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const r = Math.floor(y / 8), o = [0, 3, 1, 4][r], w = 5, k = (x + o) % w, b = y % 8, tone = (hash(Math.floor((x + o) / w), r, 6) - 0.5) * 0.34;
      t.put(x, y, R.bark, b === 7 ? 0.1 : k === 0 ? 0.24 : 0.62 + tone - (b < 2 ? 0.18 : 0));
    }
  });
  // strzecha: długie źdźbła słomy ułożone w dół
  paint("farmThatch", (t) => {
    t.fill(R.thatch, (x, y) => 0.55 + (t.noise(x, y, 5) - 0.5) * 0.24 + (hash(x, 9) - 0.5) * 0.22);
    for (let i = 0; i < 70; i++) { const x = t.rand() * N, y = t.rand() * N, l = 4 + t.rand() * 8, v = 0.2 + t.rand() * 0.75; for (let k = 0; k < l; k++) t.put(x + k * (t.seed % 2 ? 0.08 : -0.08), y + k, R.thatch, v); }
  });
  paint("farmBrick", (t) => t.fill(R.brick, (x, y) => { const r = y >> 2, k = (x + (r % 2) * 4) % 8; return y % 4 === 3 || k === 7 ? 0.95 : 0.42 + (hash((x + (r % 2) * 4) >> 3, r, 2) - 0.5) * 0.4; }));
  // okno 1×1: niebieska rama i szprosy, firanki, w szybach odbite niebo
  paint("farmWindow", (t) => {
    t.fill(R.blue, 0.6);
    t.rect(3, 3, 28, 28, R.glass, (x, y) => (x + y) % 23 < 5 ? 0.72 : 0.34 - y / N * 0.2);
    for (let y = 4; y < 27; y++) { const w = y < 14 ? 7 - Math.floor((y - 4) / 4) : 4 + Math.floor((y - 14) / 3); for (let k = 0; k < w; k++) { t.put(4 + k, y, R.cotton, k % 3 === 2 ? 0.2 : 0.6); t.put(27 - k, y, R.cotton, k % 3 === 2 ? 0.2 : 0.55); } }
    t.rect(15, 3, 16, 28, R.blue, 0.75); t.rect(3, 13, 28, 14, R.blue, (x, y) => y === 13 ? 0.85 : 0.5);
    for (let i = 0; i < N; i++) { t.put(i, 0, R.blue, 0.85); t.put(0, i, R.blue, 0.75); t.put(i, 31, R.blue, 0.2); t.put(31, i, R.blue, 0.3); t.put(i, 2, i > 2 && i < 29 ? R.blue : null, 0.25); }
  });
  // okiennica (lewa połowa) i drzwi (cała szerokość, dwie tekstury: góra z szybką i dół)
  paint("farmShutter", (t) => {
    boards(t, R.blue, 5, 0.5);
    for (const y of [4, 5, 26, 27]) for (let x = 0; x < N; x++) t.put(x, y, R.blue, y % 2 ? 0.45 : 0.8);
    for (const [x, y] of [[5, 13], [8, 13], [4, 14], [5, 14], [6, 14], [7, 14], [8, 14], [9, 14], [5, 15], [6, 15], [7, 15], [8, 15], [6, 16], [7, 16]]) { t.put(x, y, R.cotton, 0.8); t.put(x + 14, y, R.cotton, 0.8); }
  });
  paint("farmDoor0", (t) => { boards(t, R.blue, 8, 0.42); t.rect(8, 8, 23, 21, R.blue, 0.8); t.rect(10, 10, 21, 19, R.glass, (x, y) => (x + y) % 11 < 3 ? 0.75 : 0.3); t.rect(15, 10, 16, 19, R.blue, 0.8); t.rect(26, 28, 27, 31, R.rape, 0.4); });
  paint("farmDoor1", (t) => { boards(t, R.blue, 8, 0.42); t.rect(5, 6, 26, 7, R.blue, 0.8); t.rect(5, 24, 26, 25, R.blue, 0.8); });

  // ---------- siano, kwiaty, drobiazgi ----------
  paint("farmStraw", (t) => {
    t.fill(R.wheat, (x, y) => 0.5 + (t.noise(x, y, 6) - 0.5) * 0.3);
    for (let i = 0; i < 60; i++) { const x = t.rand() * N, y = t.rand() * N, a = (t.rand() - 0.5) * 1.6, l = 4 + t.rand() * 5, v = 0.25 + t.rand() * 0.7; for (let s = 0; s < l; s++) t.put(x + Math.cos(a) * s, y + Math.sin(a) * s, R.wheat, v); }
  });
  // bela od czoła: spirala zwiniętego siana
  paint("farmBale", (t) => t.fill(R.wheat, (x, y) => {
    const a = x - 15.5, b = y - 15.5, d = Math.hypot(a, b), k = (d - Math.atan2(b, a) / Math.PI * 1.75) % 3.5;
    return (k < 1.1 ? 0.18 : 0.66) + (hash(x, y, 6) - 0.5) * 0.26 - (d > 14 ? 0.14 : 0);
  }));
  const grassBlades = (t, ramp, n, low, high) => {
    for (let i = 0; i < n; i++) {
      const x = 4 + t.rand() * 24, len = low + t.rand() * (high - low), lean = (t.rand() - 0.5) * 9;
      for (let s = 0; s < len; s++) { const q = s / len; t.put(x + lean * q * q, N - 1 - s, ramp, 0.3 + q * 0.26); if (q < 0.75) t.put(x + 1 + lean * q * q, N - 1 - s, ramp, 0.18 + q * 0.28); }
    }
  };
  several("farmTuft", 2, (t, i) => { t.clear(); grassBlades(t, R.meadow.slice(0, 5), 12 + i * 4, 6, 13 + i * 4); });
  const FLOWERS = { Red: ["#a33a36", "#cf4f45", "#e87a63"], White: ["#cfd3dc", "#f0f1f2", "#ffffff"], Blue: ["#4a66b0", "#6c8ad0", "#9db4ea"], Yellow: ["#d8a92c", "#efc944", "#fbe487"] };
  Object.entries(FLOWERS).forEach(([color, ramp]) => paint("farmBloom" + color, (t) => {
    t.clear(); grassBlades(t, R.meadow, 7, 5, 11);
    for (let i = 0; i < 5; i++) {
      const x = 4 + i * 5.5 + t.rand() * 2, y = 13 + t.rand() * 9;
      t.line(x, y, x, N - 1, R.stalk, 0.4);
      for (const [a, b, v] of [[-1, 0, 0.6], [1, 0, 0.5], [0, -1, 0.95], [0, 1, 0.2], [-1, -1, 0.8], [1, -1, 0.7], [0, 0, 0.6]]) t.put(x + a, y + b, ramp, v);
      if (color !== "Red") t.put(x, y, R.rape, 0.7); else t.put(x, y, R.white, 0.05);
    }
  }));
  // maki i chabry na skraju zboża; większe od łąkowych, bo rosną dalej
  paint("farmPoppies", (t) => {
    t.clear(); grassBlades(t, R.wheat, 6, 5, 10);
    [[4, 15, 0], [10, 20, 2], [15, 12, 0], [20, 19, 0], [25, 14, 2], [29, 21, 0]].forEach(([x, y, blue]) => {
      const ramp = blue ? FLOWERS.Blue : FLOWERS.Red;
      t.line(x, y, x, N - 1, R.stalk, 0.35);
      t.blob(x, y, 2.6, 2.1, ramp, 0.45, 0, 0); t.put(x - 1, y - 1, ramp, 0.95); t.put(x, y - 1, ramp, 0.8); t.put(x, y, blue ? ramp : R.bark, 0.05);
    });
  });
  // trzcina i pałka wodna
  paint("farmReed", (t) => {
    t.clear();
    for (let i = 0; i < 13; i++) { const x = 3 + t.rand() * 26, len = 17 + t.rand() * 14, lean = (t.rand() - 0.5) * 8; for (let s = 0; s < len; s++) { const q = s / len; t.put(x + lean * q * q, N - 1 - s, R.stalk, 0.2 + q * 0.7); if (q < 0.8) t.put(x + 1 + lean * q * q, N - 1 - s, R.stalk, 0.08 + q * 0.5); } }
    for (const [x, y] of [[9, 5], [21, 2]]) { t.line(x, y, x, N - 1, R.stalk, 0.3); t.rect(x - 1, y + 2, x + 1, y + 9, R.bark, (a) => a < x ? 0.6 : a > x ? 0.1 : 0.35); }
  });
  // słonecznik: u góry kwiat, na dole łodyga z liśćmi, która przedłuża się w farmStalk
  paint("farmSunflower", (t) => {
    t.clear();
    t.rect(15, 16, 16, 31, R.stalk, (x) => x === 15 ? 0.6 : 0.3);
    t.blob(10, 25, 4, 2.2, R.stalk, 0.62, 0, 0); t.blob(22, 21, 4, 2.2, R.stalk, 0.5, 0, 0);
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; for (let s = 5; s < 10.5; s += 0.5) { t.put(15.5 + Math.cos(a) * s, 10.5 + Math.sin(a) * s, R.rape, 0.85 - s * 0.02 - Math.sin(a) * 0.25); if (s < 8.5) t.put(16.3 + Math.cos(a) * s, 10.5 + Math.sin(a) * s, R.rape, 0.6 - Math.sin(a) * 0.2); } }
    t.blob(16, 11, 5, 5, R.bark, 0.2, 0, 0); for (let i = 0; i < 9; i++) t.put(12 + t.rand() * 8, 7 + t.rand() * 8, R.bark, 0.75);
  });
  paint("farmStalk", (t) => {
    t.clear();
    t.rect(15, 0, 16, 31, R.stalk, (x) => x === 15 ? 0.6 : 0.3);
    for (const [x, y, v] of [[10, 6, 0.7], [22, 11, 0.55], [9, 19, 0.6], [22, 25, 0.45]]) { t.blob(x, y, 5, 2.8, R.stalk, v, 0, 0); t.line(x < 16 ? 7 : 16, y, x < 16 ? 15 : 26, y, R.stalk, v - 0.3); }
  });
  // malwa: różowe kwiaty jeden nad drugim; pelargonia: czerwone kule nad liśćmi (dolna trzecia obrazka)
  paint("farmMallow", (t) => {
    t.clear(); t.line(16, 2, 16, 31, R.stalk, 0.4);
    for (const [x, y, v] of [[10, 27, 0.6], [22, 24, 0.5], [9, 18, 0.65]]) t.blob(x, y, 4.5, 3, R.stalk, v, 0, 0);
    for (const [x, y, r] of [[13, 21, 3.4], [20, 16, 3.3], [13, 11, 3], [18, 6, 2.4], [16, 2, 1.4]]) { t.blob(x, y, r, r * 0.9, R.pink, 0.45, 0, 0); t.blob(x - 0.6, y - 0.8, r - 1, r * 0.8 - 1, R.pink, 0.85, 0, 0); t.put(x, y, R.rape, 0.8); }
  });
  paint("farmGeranium", (t) => {
    t.clear();
    for (let i = 0; i < 16; i++) t.blob(1 + i * 2, 28 - t.rand() * 3, 2.2, 1.8, R.oak, 0.45 + t.rand() * 0.4, 0, 0);
    for (let i = 0; i < 9; i++) { const x = 2 + i * 3.5, y = 21 + t.rand() * 4; t.blob(x, y, 2.1, 1.9, R.tile, 0.45, 0, 0); t.put(x - 1, y - 1, R.tile, 0.95); t.put(x, y - 1, R.tile, 0.8); }
  });
  // koszula i spodnie na sznurku
  paint("farmShirt", (t) => { t.clear(); t.rect(9, 1, 22, 24, R.cotton, (x) => x > 19 ? 0.3 : 0.7); t.rect(4, 1, 8, 12, R.cotton, 0.55); t.rect(23, 1, 27, 12, R.cotton, 0.25); t.rect(14, 1, 17, 3, R.cotton, 0.05); });
  paint("farmPants", (t) => { t.clear(); t.rect(9, 1, 22, 8, R.cotton, 0.6); t.rect(9, 9, 14, 27, R.cotton, 0.7); t.rect(17, 9, 22, 27, R.cotton, 0.35); });
  // otoczak: jasny granit w drobne cętki
  paint("farmRock", (t) => {
    t.fill(R.stone, (x, y) => 0.62 + (t.noise(x, y, 4) - 0.5) * 0.36, (x, y) => t.noise(x, y, 6, 2));
    for (let i = 0; i < 34; i++) t.add(t.rand() * N, t.rand() * N, t.rand() < 0.5 ? -0.24 : 0.2);
    t.relief(0.35);
  });
  // gniazdo: splątane suche gałęzie
  paint("farmTwigs", (t) => {
    t.fill(R.bark, 0.12);
    for (let i = 0; i < 64; i++) { const x = t.rand() * N, y = t.rand() * N, a = (t.rand() - 0.5) * 1.1, l = 5 + t.rand() * 8, v = 0.35 + t.rand() * 0.6, ramp = i % 3 ? R.bark : R.plank; for (let s = 0; s < l; s++) t.put(x + Math.cos(a) * s, y + Math.sin(a) * s, ramp, v); }
  });
  // drewno na opał: okrągłe czoła polan ułożonych w sągu
  paint("farmLogs", (t) => {
    t.fill(R.bark, 0.04);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const x = c * 8 + (r % 2) * 4 + 4, y = r * 8 + 4, v = 0.62 + t.rand() * 0.3;
      t.blob(x, y, 4.1, 4.1, R.bark, 0.45, 0, 0); t.blob(x, y, 3.2, 3.2, R.plank, v, 0, 0); t.blob(x + 0.3, y + 0.3, 1.9, 1.9, R.plank, v - 0.2, 0, 0); t.blob(x, y, 1.1, 1.1, R.plank, v, 0, 0);
    }
  });
  // koło wozu: żelazna obręcz, drewniany wieniec, piasta i osiem szprych
  paint("farmWheel", (t) => {
    t.clear();
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + 0.22; for (let s = -13; s <= 13; s += 0.5) { t.put(15.5 + Math.cos(a) * s, 15.5 + Math.sin(a) * s, R.plank, 0.86); t.put(16.4 + Math.cos(a) * s, 16.2 + Math.sin(a) * s, R.plank, 0.5); } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x - 15.5, y - 15.5); if (d < 15.9 && d > 12) t.put(x, y, d > 14.6 ? R.bark : R.plank, d > 14.6 ? 0.2 : 0.8 - y / 90); else if (d < 3.4) t.put(x, y, R.bark, d < 1.4 ? 0.1 : 0.75); }
  });
  // łaty krowy
  paint("farmCowRed", (t) => { t.fill(R.white, 0.84); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (t.noise(x, y, 3) > 0.44) t.put(x, y, R.red, 0.5 + (t.noise(x, y, 8, 2) - 0.5) * 0.5); });
  // tablica przy pomoście (górna połowa obrazka)
  paint("farmSign", (t) => {
    t.fill(R.lime, (x, y) => (y % 8 === 0 ? 0.1 : 0.7) + (t.noise(x * 0.5, y * 2, 12) - 0.5) * 0.3);
    ["#...#.#....#####.#...#..###.", "##.##.#....#.....#..#..#...#", "#.#.#.#....#.....#.#...#...#", "#...#.#....####..##....#...#", "#...#.#....#.....#.#...#...#", "#...#.#....#.....#..#..#...#", "#...#.####.#####.#...#..###."]
      .forEach((line, y) => [...line].forEach((ch, x) => { if (ch === "#") t.put(x + 2, y + 5, R.blue, 0.05); }));
  });
  // gładka jasna powierzchnia do barwienia: ubrania, dzioby, dym
  paint("farmPlain", (t) => t.fill(R.cotton, (x, y) => 0.72 + (t.noise(x, y, 6) - 0.5) * 0.3));
  // ciemne wnętrze
  paint("farmDark", (t) => t.fill(R.bark, (x, y) => 0.1 + (t.noise(x, y, 6) - 0.5) * 0.2));

  // ==========================================================================
  //  Mapa: wysokość gruntu i pola. Komórka (x, z) zajmuje [x, x+1] × [z-0.5, z+0.5]; skrajne rzędy tablic są puste.
  // ==========================================================================
  const X0 = -61, X1 = 110, Z0 = -79, Z1 = -21, WIDE = X1 - X0, DEEP = Z1 - Z0 + 1;
  // tyle widać z boków w oknie do 2,37 : 1, gdziekolwiek stoi krowa
  const framed = (x, z) => Math.abs(x - 24.5) < 9 + 0.77 * (24.5 - z);

  // Najważniejsze miejsca. Platformy gry przesuwają się przed pasem x = 0..41, więc tam są tylko spokojne pola:
  // wiatrak stoi na lewo od niego, zagroda na prawo.
  const MILL = [-4, -54], HOME = [49, -47.5], BARN = [62.4, -51.5], NEST = [54.2, -48];
  const YAW = 0.36;                                             // budynki stoją lekko bokiem, więc widać i front, i dłuższą ścianę
  const YARDS = [[[43.5, -42], [69, -58]], [[41.5, -42], [44, -47]]];

  const bump = (x, z, cx, cz, rx, rz) => Math.exp(-(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2));
  // Łagodny stok w stopniach po ćwierć klocka: przy wodzie 1, przy z = -78 już 5. Daleki stok jest bardziej
  // stromy, bo z oddali płaskie pole widać tylko jako kreskę. Do tego wzgórze wiatraka i płaskie podwórze.
  function heightAt(x, z) {
    const s = clamp((-25 - z) / 53, 0, 1), back = smoothstep(-66, -76, z);
    let h = 1 + 4 * Math.pow(s, 1.4);
    h += (1 - back) * (Math.min(2, 2.7 * bump(x, z, MILL[0], MILL[1], 8, 6)) + 0.7 * bump(x, z, 82, -54, 14, 12) + 0.5 * (noise(x * 0.06, z * 0.08, 5) - 0.5) * smoothstep(-28, -40, z));
    const yard = smoothstep(39, 43, x) * smoothstep(73, 69, x) * smoothstep(-39, -42, z) * smoothstep(-60, -56, z);
    return Math.round(lerp(h, 2.5, yard) * 4) / 4;
  }
  const SHORE = -23;                                            // ostatni rząd całych klocków; woda kończy się za jego przednią ścianą
  const grassEdge = (x) => -23.6 + 1.2 * Math.sin(x * 0.21 + 0.5) + 2.2 * (noise(x * 0.17, 1.5, 11) - 0.5);   // tu kończy się trawa
  const shoreLine = (x) => -22.5 + 1.25 * smoothstep(0.3, 0.7, noise(x * 0.21, 7.5, 12)) + 0.5 * (noise(x * 0.9, 3.5, 13) - 0.5);   // tu zaczyna się woda

  // raise = o tyle łan stoi nad gruntem; tint = barwnik komórki (liniowo); fixed = obrazek nie obraca się (bruzdy)
  const GRASS = { top: ["farmGrass0", "farmGrass1", "farmGrass2"], side: ["farmBank0", "farmBank1", "farmBank2"], turf: true };
  const SAND = { top: ["farmSand0", "farmSand1"], side: ["farmSand0", "farmSand1"] };
  const SOIL = { top: ["farmSoil"], side: ["farmSoilSide"], fixed: true };
  const KINDS = [
    null,
    { id: "beach",    ...SAND, tint: (x, z) => (z > -23.5 ? [0.86, 0.84, 0.82] : [1, 1, 1]) },   // przy wodzie mokry
    { id: "grass",    ...GRASS, tint: [0.92, 0.97, 0.9] },
    { id: "pasture",  ...GRASS, tint: [1, 1, 1] },
    { id: "mown",     ...GRASS, tint: (x, z) => (Math.floor((x + z * 0.18) / 2.5) & 1 ? [1.16, 1.06, 0.86] : [1.02, 1, 0.84]) },
    { id: "track",    ...SAND, tint: [0.96, 0.94, 0.9] },
    { id: "yard",     ...SAND, tint: [1, 0.98, 0.94] },
    { id: "soil",     ...SOIL },
    { id: "cabbage",  ...SOIL, tint: [1.08, 1.05, 1] },
    { id: "wheat",    top: ["farmWheatTop"], side: ["farmWheatSide"], raise: 0.75, ears: "farmEars" },
    { id: "rape",     top: ["farmRapeTop"], side: ["farmRapeSide"], raise: 0.5, ears: "farmRape" },
    { id: "phacelia", top: ["farmPhaceliaTop"], side: ["farmPhaceliaSide"], raise: 0.5, ears: "farmPhacelia" },
  ];
  const K = Object.fromEntries(KINDS.map((kind, i) => [kind ? kind.id : "none", i]));

  // pola jako czworokąty [x, z] od przodu; między nimi zostają miedze
  const FIELDS = [
    ["mown",     [[-3, -27.5], [12.5, -27], [14, -35.5], [-5, -35]]],
    ["cabbage",  [[15.5, -27.5], [27, -28], [29.5, -35.5], [17, -36]]],
    ["pasture",  [[32.5, -26.5], [61, -26.5], [63, -38.5], [34.5, -37.5]]],
    ["rape",     [[-20, -31], [-7, -33], [-9.5, -43.5], [-26, -43]]],
    ["wheat",    [[8.5, -42.5], [20, -40], [22, -49.5], [10.5, -51.5]]],
    ["soil",     [[21.5, -40], [31, -41], [32, -51.5], [23.5, -50]]],
    ["cabbage",  [[33.2, -40.4], [41, -41.4], [41.2, -45.4], [33.6, -45.4]]],      // ogród przy zagrodzie
    ["pasture",  [[32.6, -46.6], [42.8, -46.6], [43.6, -58.5], [33, -58.5]]],      // trawa w sadzie
    ["phacelia", [[11.5, -53], [22.5, -51.2], [24.5, -60.5], [13, -62]]],
    ["rape",     [[24.5, -52.3], [32.2, -53.2], [33.6, -63], [26.5, -61.5]]],
    ["wheat",    [[-44, -46], [-16, -47], [-17, -59], [-52, -59]]],
    ["wheat",    [[70, -57.5], [90, -58.5], [96, -67], [73, -66]]],
    ["cabbage",  [[68, -28], [94, -29], [98, -37], [69, -37]]],
    // dalekie pasy
    ["soil",     [[-52, -61], [-30, -61], [-34, -76], [-60, -76]]],
    ["rape",     [[-29, -61.5], [-14, -61.5], [-16, -76], [-33, -76]]],
    ["wheat",    [[-12.5, -63], [6, -64], [6, -76], [-14.5, -76]]],
    ["mown",     [[7.5, -64], [20, -63.5], [22, -76], [7.5, -76]]],
    ["soil",     [[21.5, -63.5], [33, -65], [37, -76], [23.5, -76]]],
    ["wheat",    [[38.5, -64], [56, -63], [60, -76], [40, -76]]],
    ["phacelia", [[58, -68], [76, -69], [80, -76], [61.5, -76]]],
    ["rape",     [[78, -69], [98, -69], [104, -76], [82, -76]]],
  ];
  // drogi: [połowa szerokości, punkty x, z]; pierwsza z podwórza do wiatraka, druga do pomostu
  const TRACKS = [
    [0.9, [[45, -42.4], [42, -39.4], [36, -38.8], [30, -39], [24, -37.6], [15, -38], [8, -40], [3.5, -44], [1, -49], [-1.5, -51.5]]],
    [0.9, [[56, -42.4], [53.5, -38], [48, -32.5], [43.5, -27.5], [42.2, -21]]],
  ];
  const inside = (poly, x, z) => {
    let r = false;
    for (let i = 0, j = 3; i < 4; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) r = !r; }
    return r;
  };
  // odległość punktu od odcinka
  const away = ([a, b], [c, d], x, z) => { const k = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2), 0, 1); return Math.hypot(x - a - (c - a) * k, z - b - (d - b) * k); };

  // Cała mapa w tablicach; heights = wierzch komórki (z łanem), ground = sam grunt.
  function makeLand() {
    const kinds = new Uint8Array(WIDE * DEEP), heights = new Float32Array(WIDE * DEEP), ground = new Float32Array(WIDE * DEEP);
    for (let i = 1; i < WIDE - 1; i++) {
      const x = X0 + i + 0.5, green = grassEdge(x);
      for (let k = 1; k < DEEP - 1; k++) { const z = Z0 + k; if (z <= SHORE && framed(x, z)) kinds[k * WIDE + i] = z > green ? K.beach : K.grass; }
    }
    // zmienia rodzaj komórek spełniających test, ale tylko w prostokącie dokoła podanych punktów; over = także na polach
    const mark = (kind, points, margin, over, test) => {
      const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
      for (let z = Math.max(Z0 + 1, Math.floor(Math.min(...zs) - margin)); z <= Math.min(Z1 - 1, Math.max(...zs) + margin); z++)
        for (let x = Math.floor(Math.min(...xs) - margin) + 0.5; x <= Math.max(...xs) + margin; x++) {
          const a = (z - Z0) * WIDE + x - 0.5 - X0;
          if ((over ? kinds[a] >= K.grass : kinds[a] === K.grass) && test(x, z)) kinds[a] = kind;
        }
    };
    for (const [kind, poly] of FIELDS) mark(K[kind], poly, 0, false, (x, z) => inside(poly, x, z));
    for (const [half, points] of TRACKS) for (let p = 1; p < points.length; p++) mark(K.track, [points[p - 1], points[p]], half, true, (x, z) => away(points[p - 1], points[p], x, z) < half);
    for (const corners of YARDS) mark(K.yard, corners, 0, true, () => true);
    for (let a = 0; a < kinds.length; a++) {
      if (!kinds[a]) continue;
      const i = a % WIDE, x = X0 + i + 0.5, z = Z0 + (a - i) / WIDE;
      ground[a] = kinds[a] === K.beach ? Math.min(0.95, 0.55 + 0.2 * (SHORE - z)) : heightAt(x, z);
      heights[a] = ground[a] + (KINDS[kinds[a]].raise || 0);
    }
    const cell = (x, z) => { const i = Math.floor(x) - X0, k = Math.floor(z + 0.5) - Z0; return i < 0 || k < 0 || i >= WIDE || k >= DEEP ? -1 : k * WIDE + i; };
    return { kinds, heights, ground, cell, at: (x, z) => { const a = cell(x, z); return a < 0 ? 0 : ground[a]; } };
  }

  const EYES = [[2, 47, 7.6, 24, 20, 58], [0.5, 5, 5.2, 9, 8, 18]];       // skąd patrzy kamera: w grze i z bliska w menu
  const { build, terraces } = VX.scenery({ x: [X0, X1], y: [0, 20], z: [Z0, Z1], eyes: EYES });
  const { dye } = VX;                                             // barwnik: "farmPlain" dostaje taki kolor
  const INK = {
    cream: dye("#f2ead8"), white: dye("#f8f6f0"), black: dye("#35323a"), red: dye("#c2503f"), beak: dye("#d9683a"), pink: dye("#e3a4a4"), blue: dye("#6f95bd"),
    navy: dye("#56708f"), sack: dye("#d9c193"), hat: dye("#c9a765"), brown: dye("#8d6a50"), rust: dye("#a4674c"), apple: dye("#cf4a3c"), honey: dye("#e6c45c"), straw: dye("#b9a37c"), mint: dye("#9cc7b4"), ginger: dye("#d08a4e"), tin: dye("#c9d0d8"),
    cloth: dye("#fffaf0", 1.06), hay: [0.95, 1, 0.7], light: [1.2, 1.17, 1.1], pale: [1.32, 1.28, 1.2],
  };
  const plain = (s, x0, y0, z0, x1, y1, z1, tint) => s.box(x0, y0, z0, x1, y1, z1, "farmPlain", { tint });
  const UNIT = [[0, 0], [1, 0], [1, 1], [0, 1]];
  // obrazek z wiatrem: stoi na (x, y, z), 1×1; hang = wisi, więc kołysze się dół
  const picture = (l, x, y, z, name, { wave = 0.8, tint, size = 1, hang = false } = {}) =>
    l.quad([[x - size / 2, y, z], [x + size / 2, y, z], [x + size / 2, y + size, z], [x - size / 2, y + size, z]], [0, 0.8, 0.6], UNIT, VX.tex.layer(name),
      { ao: hang ? [0.9, 0.9, 1, 1] : [0.62, 0.62, 1, 1], wave: hang ? [wave, wave, 0, 0] : [0, 0, wave, wave], tint });

  // Dach dwuspadowy z warstw po step klocka. axis = kierunek kalenicy, half = od kalenicy do okapu, long = połowa długości.
  function roof(s, axis, half, long, y0, step, skin, gable, trim) {
    const box = axis === "x" ? (a0, y, b0, a1, y1, b1, k, o) => s.box(a0, y, b0, a1, y1, b1, k, o) : (a0, y, b0, a1, y1, b1, k, o) => s.box(b0, y, a0, b1, y1, a1, k, o);
    for (let i = 0; i * step < half - 1e-3; i++) {
      const b = half - i * step, y = y0 + i * step, inner = b - 0.55, cover = { all: [skin, 0, i * step % 1] };
      if (inner > 0) {
        box(-long, y, inner, long, y + step, b, cover); box(-long, y, -b, long, y + step, -inner, cover);
        box(0.4 - long, y, -inner, long - 0.4, y + step, inner, { all: [gable, 0, y % 1] });
      } else box(-long, y, -b, long, y + step, b, cover);
      // deski na krawędzi szczytu
      for (const e of [-long - 0.07, long - 0.03]) {
        box(e, y - 0.03, Math.max(0, inner + 0.2), e + 0.1, y + step, b + 0.04, "farmPlain", { tint: trim });
        box(e, y - 0.03, -b - 0.04, e + 0.1, y + step, -Math.max(0, inner + 0.2), "farmPlain", { tint: trim });
      }
    }
    box(-long - 0.09, y0 + half - 0.04, -0.17, long + 0.09, y0 + half + 0.12, 0.17, skin, { tint: [0.82, 0.8, 0.82] });
  }
  // koźliny: skrzyżowane żerdzie, które trzymają słomę na kalenicy
  function ridgeSticks(k, y, long) {
    for (let z = -long + 0.5; z < long; z += 1.15) for (const e of [-1, 1]) k.part(0, y, z + e * 0.05, 0, 0, e * 0.72, () => k.s.box(-0.06, -0.42, -0.05, 0.06, 0.42, 0.05, "farmBeam"));
  }

  // ---------- budynki ----------
  function cottage(k, s, l) {
    s.box(-3.6, 0, -2.1, 3.6, 0.3, 2.1, "farmStone");
    s.box(-3.5, 0.3, -2, 3.5, 2.6, 2, "farmLime");
    roof(s, "x", 2.5, 3.95, 2.35, 0.25, "farmTile", "farmPlank1", INK.cream);
    for (const x of [-2.2, 2.2]) {
      s.box(x - 0.5, 0.95, 2, x + 0.5, 1.95, 2.08, { front: "farmWindow", all: "farmShutter" });
      for (const e of [-0.95, 0.53]) s.box(x + e, 0.95, 2, x + e + 0.42, 1.95, 2.07, "farmShutter");
      s.box(x - 0.55, 0.78, 2, x + 0.55, 0.95, 2.3, "farmBeam", { tint: INK.cream });
      picture(l, x, 0.86, 2.24, "farmGeranium", { wave: 0.2 });
    }
    // okienko w szczycie od podwórza sadu
    s.box(-3.58, 1, -0.5, -3.5, 2, 0.5, { left: "farmWindow", all: "farmShutter" });
    // ganek: schodek, dwa słupki i własny daszek nad drzwiami
    s.box(-0.5, 0.3, 2, 0.5, 1.3, 2.06, "farmDoor1").box(-0.5, 1.3, 2, 0.5, 2.3, 2.06, "farmDoor0");
    s.box(-1.15, 0, 2, 1.15, 0.28, 3.3, "farmStone");
    for (const x of [-1, 1]) plain(s, x - 0.08, 0.28, 3.02, x + 0.08, 2.4, 3.18, INK.white);
    for (let i = 0; i < 6; i++) {
      const b = 1.4 - i * 0.25, y = 2.35 + i * 0.25;
      s.box(-b, y, 0.6, b, y + 0.25, 3.35, { front: "farmLime", all: ["farmTile", 0, i * 0.25 % 1] });
      for (const e of [-b - 0.03, b - 0.22]) plain(s, e, y - 0.02, 3.33, e + 0.25, y + 0.25, 3.42, INK.blue);
    }
    // komin; dym wychodzi z CHIMNEY
    s.box(1.3, 4, -0.35, 2, 5.7, 0.35, "farmBrick").box(1.22, 5.7, -0.43, 2.08, 5.86, 0.43, "farmStone");
    // ławka pod oknem i kot, który na niej śpi
    s.box(-3.1, 0.42, 2.35, -1.3, 0.5, 2.7, "farmBeam", { tint: INK.blue }); for (const x of [-3, -1.5]) s.box(x, 0, 2.4, x + 0.1, 0.42, 2.65, "farmBeam", { tint: INK.blue });
    plain(s, -2.9, 0.5, 2.42, -2.4, 0.72, 2.64, INK.ginger); plain(s, -2.5, 0.52, 2.46, -2.26, 0.78, 2.7, INK.ginger); plain(s, -2.48, 0.78, 2.5, -2.41, 0.86, 2.56, INK.ginger); plain(s, -2.36, 0.78, 2.5, -2.29, 0.86, 2.56, INK.ginger);
  }
  const CHIMNEY = [1.65, 5.9, 0];

  function barn(k, s, l) {
    const beam = (x0, y0, x1, y1, z = 4.72) => s.box(x0, y0, z - 0.06, x1, y1, z, "farmBeam", { tint: INK.pale });
    s.box(-3.6, 0, -4.6, 3.6, 0.3, 4.6, "farmStone");
    s.box(-3.5, 0.3, -4.5, 3.5, 3.2, 4.5, "farmPlank0");
    roof(s, "z", 4.25, 5.05, 2.85, 0.25, "farmThatch", "farmPlank0", INK.straw); ridgeSticks(k, 7.25, 5);
    // wrota: rama i dwa skrzydła z krzyżem z listew
    s.box(-1.7, 0.1, 4.5, 1.7, 2.85, 4.6, "farmDark");
    beam(-1.85, 0, -1.68, 3, 4.75); beam(1.68, 0, 1.85, 3, 4.75); beam(-1.95, 2.84, 1.95, 3.02, 4.78);
    for (const x of [-0.84, 0.84]) {
      s.box(x - 0.8, 0.12, 4.58, x + 0.8, 2.8, 4.66, "farmPlank1", { tint: [1.12, 1.1, 1.06] });
      beam(x - 0.8, 0.14, x + 0.8, 0.3); beam(x - 0.8, 1.38, x + 0.8, 1.54); beam(x - 0.8, 2.62, x + 0.8, 2.78);
      for (const y of [0.84, 2.08]) for (const e of [-1, 1]) k.part(x, y, 4.69, 0, 0, e * Math.atan2(1, 1.5), () => s.box(-0.88, -0.06, -0.02, 0.88, 0.06, 0.02, "farmBeam", { tint: INK.pale }));
    }
    // otwór na siano pod kalenicą i belka z bloczkiem
    s.box(-0.7, 3.75, 4.55, 0.7, 4.95, 4.62, "farmDark"); s.box(-0.62, 3.72, 4.4, 0.62, 4.35, 4.95, "farmStraw"); s.box(-0.35, 4.3, 4.4, 0.5, 4.6, 4.8, "farmStraw");
    beam(-0.86, 3.6, 0.86, 3.75, 4.8); beam(-0.86, 3.75, -0.7, 5.05, 4.74); beam(0.7, 3.75, 0.86, 5.05, 4.74); beam(-0.86, 4.95, 0.86, 5.1, 4.76);
    s.box(-0.08, 5.55, 4.5, 0.08, 5.72, 5.75, "farmBeam"); s.box(-0.02, 4.9, 5.55, 0.02, 5.55, 5.59, "farmDark"); s.box(-0.09, 4.75, 5.48, 0.09, 4.93, 5.66, "farmDark");
    // pod okapem od strony słońca: drewno na zimę, drabina i stare koło
    s.box(-4.2, 0, 0.9, -3.52, 1.25, 3.9, { left: "farmLogs", front: "farmLogs", all: "farmBark" }).box(-4.28, 1.25, 0.8, -3.5, 1.33, 4, "farmPlank1", { tint: INK.light });
    for (const z of [-2.3, -1.6]) k.part(-3.95, 1.55, z, 0, 0, -0.24, () => s.box(-0.045, -1.6, -0.045, 0.045, 1.6, 0.045, "farmBeam", { tint: INK.pale }));
    for (let q = -1.35; q < 1.5; q += 0.38) s.box(-3.98 + q * 0.24, 1.52 + q * 0.97, -2.3, -3.92 + q * 0.24, 1.58 + q * 0.97, -1.6, "farmBeam", { tint: INK.pale });
    l.quad([[-3.98, 0, -0.9], [-3.98, 0, 0.1], [-3.62, 0.94, 0.1], [-3.62, 0.94, -0.9]], [-0.94, 0.34, 0], UNIT, VX.tex.layer("farmWheel"));
  }

  // wiatrak koźlak: cała buda stoi na jednym słupie i daje się obracać do wiatru
  function mill(k, s) {
    s.box(-2.2, -0.2, -0.22, 2.2, 0.36, 0.22, "farmBeam").box(-0.22, -0.2, -2.2, 0.22, 0.42, 2.2, "farmBeam").box(-0.32, 0.3, -0.32, 0.32, 2, 0.32, "farmBark");
    for (const [a, r] of [[0, 1], [0, -1], [1, 1], [1, -1]]) k.part(a ? 0 : r * 1.1, 0.95, a ? r * 1.1 : 0, a ? r * 0.75 : 0, 0, a ? 0 : r * 0.75, () => s.box(-0.13, -0.85, -0.13, 0.13, 0.85, 0.13, "farmBeam"));
    s.box(-1.7, 1.75, -1.9, 1.7, 2.05, 1.9, "farmBeam", { tint: [0.8, 0.8, 0.8] });
    s.box(-1.6, 2, -1.8, 1.6, 5.7, 1.8, "farmPlank1", { tint: [1.16, 1.14, 1.12] });
    for (const x of [-1.66, 1.54]) s.box(x, 2, 1.76, x + 0.12, 5.7, 1.86, "farmBeam", { tint: INK.pale });
    roof(s, "z", 2, 2.1, 5.5, 0.25, "farmShingle", "farmPlank1", INK.brown);
    s.box(-0.35, 3, 1.8, 0.35, 3.8, 1.88, { front: ["farmWindow", 0.15, 0.1], all: "farmShutter" });
    s.box(-0.16, 4.84, 1.7, 0.16, 5.16, 2.5, "farmBark");                       // wał, na którym siedzą śmigi
    for (let i = 0; i < 8; i++) s.box(-0.55, 1.75 - i * 0.22, -2.3 - i * 0.3, 0.55, 1.83 - i * 0.22, -1.95 - i * 0.3, "farmBeam");
  }
  const HUB = [0, 5, 2.42];
  // cztery śmigi: drzewce, drabinka z listewek i płótno na połowie szerokości
  function sails(b) {
    const m = new THREE.Matrix4(), light = { tint: INK.light };
    for (let i = 0; i < 4; i++) {
      b.transform(m.makeRotationZ(i * Math.PI / 2));
      b.box(-0.08, -0.1, -0.02, 0.08, 4.4, 0.12, "farmBeam", { tint: [1.05, 1.02, 0.98] });
      b.box(0.1, 1, 0, 0.92, 4.25, 0.03, "farmPlain", { tint: INK.cloth });
      b.box(0.9, 0.9, 0, 0.98, 4.35, 0.07, "farmBeam", light).box(-0.4, 0.9, 0, -0.34, 4.35, 0.06, "farmBeam", light);
      for (let y = 0.9; y < 4.4; y += 0.57) b.box(-0.4, y, 0.02, 0.98, y + 0.07, 0.07, "farmBeam", light);
    }
    b.transform(null).box(-0.24, -0.24, -0.1, 0.24, 0.24, 0.24, "farmBark");
  }

  // ---------- drzewa ----------
  const LEAVES = Object.fromEntries(["Oak", "Birch", "Poplar", "Apple", "Willow"].map((n) => [n.toLowerCase(), ["farm" + n + 0, "farm" + n + 1]]));
  // Dąb albo lipa: gruby pień z konarami i korona z kilku kęp. Każda kępa ma własny środek, więc światło układa
  // się na niej jak na kuli, a między kępami zostaje cień.
  function oak(k, x, z, s, tint = [1, 1, 1]) {
    const y = k.floor(x, z), b = (i) => hash(i, Math.round(x * 8), Math.round(z * 8));
    k.at(x, z, 0, (_, t) => {
      t.box(-0.4 * s, -0.3, -0.4 * s, 0.4 * s, 3.4 * s, 0.4 * s, "farmBark").box(-0.62 * s, -0.3, -0.5 * s, 0.6 * s, 0.35 * s, 0.52 * s, "farmBark");
      for (const e of [-1, 1]) k.part(e * 0.72 * s, 2.75 * s, 0.05, 0, 0, -e * 0.8, () => t.box(-0.16 * s, -0.95 * s, -0.16 * s, 0.16 * s, 0.8 * s, 0.16 * s, "farmBark"));
    });
    const lobe = (i, dx, dy, dz, r) => {
      const v = 0.94 + b(i + 40) * 0.14, at = [x + dx * s, y + dy * s, z + dz * s];
      k.g.ball(k.g.plant(LEAVES.oak, { tint: tint.map((c) => c * v), center: at, size: r * s, crown: [y + 2.4 * s, y + 7 * s] }), ...at, r * s, r * 0.88 * s, r * s, 0.42);
    };
    const u = (i) => (b(i) - 0.5) * 0.5;                                          // każde drzewo trochę inne
    lobe(0, -2, 3.8 + u(1), 0.1, 1.25); lobe(1, 2.05, 3.95 + u(2), 0, 1.2);        // tu kończą się konary
    lobe(2, -1.2 + u(3), 5.2, -0.3, 1.35); lobe(3, 1.25 + u(4), 5.35, -0.4, 1.3); lobe(4, u(5), 6.2, -0.3, 1.25);
    lobe(5, 0.1 + u(6) * 2, 4.5, 1.1, 1.3); lobe(6, 0, 4.4, -1.3, 1.5);
  }
  // las na końcach wsi; najdalszy z całych klocków, bo tam szczegółów i tak nie widać
  function wood(k, x, z, s) {
    const y = k.floor(x, z), b = (i) => hash(i, Math.round(x * 8), Math.round(z * 8)) - 0.5, big = z < -62 || x < -42 || x > 95;
    const g = k.g.plant(b(1) < 0.1 ? LEAVES.oak : LEAVES.poplar, { tint: [0.92, 0.98, 0.96], center: [x, y + 4.4 * s, z], size: 3 * s, crown: [y + 1.6 * s, y + 7 * s], big });
    k.at(x, z, 0, (_, t) => t.box(-0.35 * s, -0.3, -0.35 * s, 0.35 * s, 3.4 * s, 0.35 * s, "farmBark"));
    for (const [dx, dy, dz, r] of [[0, 5.6, 0, 1.6], [-1.6, 4.1, 0.2, 1.45], [1.65, 4.4, 0, 1.4], [0.2, 4, 0.9, 1.4]]) k.g.ball(g, x + (dx + b(r * 10) * 0.6) * s, y + (dy + b(r * 20) * 0.7) * s, z + dz * s, r * 1.1 * s, r * 0.95 * s, r * s, 0.4);
  }
  // topola włoska: wąski płomień; oś lekko się wije, więc zarys zwęża się po jednej komórce
  function poplar(k, x, z, h) {
    const y = k.floor(x, z), g = k.g.plant(LEAVES.poplar, { center: [x, y + h * 0.45, z], size: 2.2, crown: [y, y + h] });
    k.at(x, z, 0, (_, s) => s.box(-0.2, -0.3, -0.2, 0.2, 1.6, 0.2, "farmBark"));
    for (let j = Math.round((y + 0.8) * 2); j < (y + h) * 2; j++) {
      const q = ((j + 0.5) / 2 - y - 0.8) / (h - 0.8), r = 0.22 + 1.12 * Math.min(1, 0.45 + q * 3) * Math.pow(1 - q, 0.62), cx = x + 0.17 * Math.sin(j * 0.6 + x), cz = z + 0.17 * Math.sin(j * 0.5 + x * 2);
      for (let i = Math.floor((cx - r) * 2); i <= (cx + r) * 2; i++) for (let n = Math.floor((cz - r) * 2); n <= (cz + r) * 2; n++) if (((i + 0.5) / 2 - cx) ** 2 + ((n + 0.5) / 2 - cz) ** 2 < r * r) k.g.leaf(g, i, j, n);
    }
  }
  // Brzoza: biały, lekko wygięty pień i luźna korona z pionowych pasemek liści. Pasemka przy pniu zaczynają się
  // wysoko, zewnętrzne zwisają nisko, a przerwy między nimi pokazują pień i to, co za drzewem.
  function birch(k, x, z, h, lean) {
    const y = k.floor(x, z), at = (q) => lean * q * q * 1.6, turn = Math.round(x * 8);
    const g = k.g.plant(LEAVES.birch, { tint: [0.96, 0.98, 0.92], center: [x + at(0.7), y + h * 0.62, z], size: 2.4, crown: [y - h * 0.7, y + h] });
    k.at(x, z, 0, (_, s) => { for (let i = 0; i < 9; i++) { const w = 0.2 - i * 0.014, c = at((i + 0.5) / 9 * 0.9); s.box(c - w, i * h / 10 - (i ? 0 : 0.3), -w, c + w, (i + 1) * h / 10 + 0.03, w, { all: ["farmBirchBark", 0.1 * i, i * 0.37] }); } });
    for (let i = Math.floor(x * 2) - 5; i <= x * 2 + 5; i++) for (let n = Math.floor(z * 2) - 4; n <= z * 2 + 3; n++) {
      const a = (i + 0.5) / 2 - x - at(0.75), b = ((n + 0.5) / 2 - z) * 1.2, r = Math.hypot(a, b), v = hash(i, n, turn), slot = b > 0 && Math.abs(a + at(0.75) - at(0.45)) < 0.36;
      const top = y + h * (1.03 - 0.15 * Math.pow(r, 1.5)) - v * 0.3, low = y + (slot ? h * 0.72 : h * (0.74 - 0.2 * r) - hash(n, i, turn) * 1.5);
      if (r > 1.9) continue;
      for (let j = Math.floor(top * 2); j >= low * 2; j--) if (j > top * 2 - 3 || noise(i * 0.75 + n * 2.3, j * 0.4, turn) > 0.42) k.g.leaf(g, i, j, n);
      if (b > -0.4 && !slot && (i + n) & 1) picture(k.l, (i + 0.5) / 2, Math.floor(low * 2) / 2 - 0.86, (n + 1) / 2 + 0.03, "farmTwig", { wave: 1, hang: true, tint: [0.9, 0.93, 0.86] });
    }
  }
  // jabłoń w sadzie: pień bielony wapnem, niska korona, czerwone jabłka
  function apple(k, x, z) {
    const y = k.floor(x, z), b = (i) => hash(i, Math.round(x * 8), Math.round(z * 8), 5), v = 0.95 + b(0) * 0.14;
    const g = k.g.plant(LEAVES.apple, { tint: [v, v, v * 0.94], center: [x, y + 2.3, z], size: 1.6, crown: [y + 1.2, y + 3.6] });
    k.g.ball(g, x, y + 2.5, z, 1.35, 1.05, 1.25, 0.5); k.g.ball(g, x + (b(1) - 0.5) * 1.8, y + 2.05, z + 0.2, 1, 0.7, 1, 0.5);
    k.at(x, z, 0, (_, s) => {
      s.box(-0.15, -0.2, -0.15, 0.15, 0.7, 0.15, "farmLime").box(-0.14, 0.7, -0.14, 0.14, 1.7, 0.14, "farmBark");
      for (let i = 0; i < 9; i++) { const u = (b(i + 3) - 0.5) * 2.4, w = 1.75 + b(i + 13) * 1.4, d = 1.32 * Math.sqrt(Math.max(0.1, 1 - (u / 1.6) ** 2 - ((w - 2.4) / 1.25) ** 2)); s.box(u - 0.12, w - 0.12, d, u + 0.12, w + 0.12, d + 0.22, "farmPlain", { tint: INK.apple }); }
    });
  }
  // wierzba płacząca: okrągła czupryna, a z niej pasma gałęzi, które zwisają prawie do wody
  function willow(k, x, z) {
    const y = k.floor(x, z), crown = [y + 1.2, y + 6.6], g = k.g.plant(LEAVES.willow, { center: [x, y + 4.6, z], size: 3, crown });
    k.at(x, z, 0.2, (_, s) => {
      s.box(-0.45, -0.3, -0.4, 0.4, 3.2, 0.4, "farmBark").box(-0.68, -0.3, -0.55, 0.62, 0.35, 0.6, "farmBark");
      for (const e of [-1, 1]) k.part(e * 0.78, 3.4, 0.05, 0, 0, -e * 0.72, () => s.box(-0.17, -0.95, -0.17, 0.17, 0.95, 0.17, "farmBark"));
    });
    for (const [dx, dy, dz, r] of [[-0.5, 5.7, -0.2, 1.7], [0.95, 5.5, 0.2, 1.35], [-1.9, 4.9, 0.3, 1.2], [2.1, 4.75, 0.2, 1.15], [0.1, 5, 1.1, 1.3]]) k.g.ball(k.g.plant(LEAVES.willow, { tint: [0.95 + dx * 0.03, 0.97 + dx * 0.02, 0.95], center: [x + dx, y + dy, z + dz], size: r, crown }), x + dx, y + dy, z + dz, r, r * 0.68, r * 0.95, 0.6);
    for (let i = 0; i < 38; i++) {
      const a = i * 2.4, r = 0.6 + 0.4 * Math.sqrt(i / 38), cx = x + Math.cos(a) * 3 * r, cz = z + Math.sin(a) * 2.5 * r, top = y + 5.6 - r * r * 1.2, len = 1.2 + hash(i, 6) * 2.7;
      k.g.strand(g, cx, top, cz, len); k.g.strand(g, cx + 0.5, top, cz, len * 0.6);
      if (Math.sin(a) > -0.2) picture(k.l, Math.floor(cx * 2) / 2 + 0.25, Math.floor((top - len) * 2 + 1) / 2 - 0.92, Math.floor(cz * 2) / 2 + 0.3, "farmStrand", { wave: 1, hang: true, tint: [0.84, 0.87, 0.82] });
    }
  }
  // krzaki w szeregu wzdłuż łamanej: różne wielkości, przerwy, czasem małe drzewko
  function hedge(k, points, h, { tint = [1, 1, 1], names = LEAVES.apple, gap = 0.12, tree = 0.12, big = false } = {}) {
    const g = k.g.plant(names, { tint, big }), more = big ? 1.25 : 1;
    let i = 0;
    for (let p = 1; p < points.length; p++) {
      const [a, b] = points[p - 1], [c, d] = points[p], len = Math.hypot(c - a, d - b);
      for (let q = 0; q < len; i++) {
        const r = hash(i, Math.round(a), Math.round(b), 1), v = hash(i, Math.round(a), Math.round(b), 2), x = a + (c - a) * q / len, z = b + (d - b) * q / len + (v - 0.5) * 0.7, y = k.floor(x, z);
        q += (0.9 + r * 0.9) * more;
        if (r < gap) { q += 1.4; continue; }
        if (v < tree) { k.at(x, z, 0, (_, s) => s.box(-0.14, -0.2, -0.14, 0.14, 2, 0.14, "farmBark")); k.g.ball(g, x, y + 2.9, z, 1.3 * more, 1.25 * more, 1.2 * more, 0.5); }
        k.g.ball(g, x, y + h * 0.3, z, (0.7 + r * 0.6) * more, h * (0.32 + v * 0.7) * more, (0.65 + v * 0.35) * more, 0.6);
      }
    }
  }
  // krzak: kopuła schodząca stopniami, po bokach dwie niższe kępy
  function bush(k, x, z, r, names = LEAVES.apple) {
    const y = k.floor(x, z), e = hash(Math.round(x * 4), Math.round(z * 4)) < 0.5 ? -1 : 1, g = k.g.plant(names, { tint: [1.24, 1.2, 1.04], center: [x, y + r * 0.2, z - r * 0.4], size: r * 1.6, crown: [y - r * 2, y + r * 1.8] });
    k.g.ball(g, x, y + r * 0.35, z, r * 1.2, r * 1.5, r * 1.1, 0.5);
    k.g.ball(g, x + e * r * 1.35, y + r * 0.2, z + r * 0.25, r * 1.05, r * 0.95, r * 0.9, 0.5); k.g.ball(g, x - e * r * 1.25, y, z + r * 0.35, r * 0.75, r * 0.7, r * 0.7, 0.5);
  }

  // ---------- drobiazgi ----------
  // płot z żerdzi: słupki na gruncie, dwie poprzeczki między nimi
  function fence(k, points) {
    for (let p = 1; p < points.length; p++) {
      const [a, b] = points[p - 1], [c, d] = points[p], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / 1.9));
      for (let i = 0; i <= n; i++) {
        const x = lerp(a, c, i / n), z = lerp(b, d, i / n), y = k.floor(x, z);
        if (i < n || p === points.length - 1) k.at(x, z, 0, (_, s) => s.box(-0.09, -0.2, -0.09, 0.09, 1.05, 0.09, "farmBeam", { tint: [1.12, 1.1, 1.06] }));
        if (i === n) continue;
        const x2 = lerp(a, c, (i + 1) / n), z2 = lerp(b, d, (i + 1) / n), y2 = k.floor(x2, z2), long = Math.hypot(x2 - x, z2 - z);
        for (const h of [0.48, 0.86]) k.part((x + x2) / 2, (y + y2) / 2 + h, (z + z2) / 2, 0, Math.atan2(z - z2, x2 - x), Math.atan2(y2 - y, long), (_, s) => s.box(-long / 2, -0.055, -0.03, long / 2, 0.055, 0.05, "farmBeam", { tint: INK.light }));
      }
    }
  }
  function pickets(k, x0, x1, z) { for (let x = x0; x < x1; x++) { const y = k.floor(x + 0.5, z); k.l.quad([[x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z]], [0, 0.3, 0.95], UNIT, VX.tex.layer("farmPicket"), { ao: [0.7, 0.7, 1, 1] }); } }
  // bela siana: trzy pudełka tworzą koło w schodkach; obrócona pokazuje bok
  function bale(k, s) {
    for (const [a, b, d] of [[0.5, 0.29, 0.5], [0.42, 0.42, 0.512], [0.29, 0.5, 0.524]]) s.box(-a, 0.5 - b, -d, a, 0.5 + b, d, { front: ["farmBale", 0.5 - a, 0.5 - b], back: ["farmBale", 0.5 - a, 0.5 - b], all: "farmStraw" });
  }
  // wóz drabiniasty z sianem, bokiem do widza, dyszlem w lewo; w sianie sterczą widły
  function wagon(k, s, l) {
    const wood = { tint: INK.light }, hay = { tint: INK.hay };
    s.box(-1.7, 0.78, -0.5, 1.7, 0.9, 0.5, "farmPlank1", wood).box(1.1, 0.5, -0.68, 1.22, 0.62, 0.68, "farmBeam").box(-1.26, 0.4, -0.68, -1.14, 0.52, 0.68, "farmBeam");
    for (const e of [-1, 1]) k.part(0, 0.86, e * 0.5, e * 0.3, 0, 0, () => {              // burty jak drabiny, rozchylone na boki
      s.box(-1.75, 0, -0.05, 1.75, 0.1, 0.05, "farmBeam", wood).box(-1.9, 0.72, -0.05, 1.9, 0.82, 0.05, "farmBeam", wood);
      for (let x = -1.6; x < 1.7; x += 0.4) s.box(x - 0.035, 0.08, -0.03, x + 0.035, 0.76, 0.03, "farmBeam", wood);
    });
    s.box(-1.6, 0.9, -0.52, 1.6, 1.6, 0.52, "farmStraw", hay).box(-1.45, 1.6, -0.72, 1.5, 2, 0.72, "farmStraw", hay).box(-1, 2, -0.55, 1.15, 2.35, 0.55, "farmStraw", hay).box(-0.35, 2.35, -0.35, 0.7, 2.6, 0.35, "farmStraw", hay);
    for (const [x, r] of [[1.16, 0.56], [-1.2, 0.46]]) for (const z of [-0.74, 0.74]) l.quad([[x - r, 0, z], [x + r, 0, z], [x + r, 2 * r, z], [x - r, 2 * r, z]], [0, 0, 1], UNIT, VX.tex.layer("farmWheel"));
    k.part(-2.65, 0.3, 0, 0, 0, 0.16, () => s.box(-1.05, -0.05, -0.05, 1.05, 0.05, 0.05, "farmBeam", wood));
    k.part(-0.7, 2.6, 0.2, 0, 0, 0.3, () => { s.box(-0.03, -0.7, -0.03, 0.03, 0.75, 0.03, "farmBeam", wood); s.box(-0.14, 0.72, -0.02, 0.14, 0.77, 0.02, "farmDark"); for (const x of [-0.14, -0.02, 0.1]) s.box(x, 0.75, -0.02, x + 0.04, 1.08, 0.02, "farmDark"); });
  }
  function scarecrow(k, s) {
    s.box(-0.06, -0.2, -0.06, 0.06, 1.9, 0.06, "farmBeam").box(-0.95, 1.22, -0.05, 0.95, 1.33, 0.05, "farmBeam");
    plain(s, -0.32, 0.62, -0.15, 0.32, 1.4, 0.15, INK.navy); plain(s, -0.78, 1.12, -0.12, -0.32, 1.42, 0.12, INK.navy); plain(s, 0.32, 1.12, -0.12, 0.78, 1.42, 0.12, INK.navy);
    plain(s, -0.16, 0.8, 0.14, 0.04, 1, 0.17, INK.red); plain(s, 0.1, 1.1, 0.14, 0.26, 1.26, 0.17, INK.honey);
    s.box(-0.95, 1.14, -0.08, -0.76, 1.4, 0.08, "farmStraw").box(0.76, 1.14, -0.08, 0.95, 1.4, 0.08, "farmStraw").box(-0.26, 0.5, -0.12, 0.26, 0.64, 0.12, "farmStraw");
    plain(s, -0.21, 1.42, -0.18, 0.21, 1.84, 0.18, INK.sack); for (const x of [-0.13, 0.05]) plain(s, x, 1.65, 0.17, x + 0.08, 1.73, 0.2, INK.black); plain(s, -0.1, 1.52, 0.17, 0.12, 1.56, 0.2, INK.black);
    plain(s, -0.4, 1.82, -0.34, 0.4, 1.9, 0.34, INK.hat); plain(s, -0.22, 1.9, -0.18, 0.22, 2.12, 0.18, INK.hat); plain(s, -0.23, 1.9, -0.19, 0.23, 1.96, 0.19, INK.red);
    // wrona, która się go nie boi
    plain(s, 0.5, 1.44, -0.07, 0.76, 1.62, 0.07, INK.black); plain(s, 0.68, 1.56, -0.06, 0.84, 1.72, 0.06, INK.black); plain(s, 0.84, 1.61, -0.03, 0.94, 1.66, 0.03, INK.hat); plain(s, 0.36, 1.46, -0.05, 0.52, 1.53, 0.05, INK.black);
  }
  // Krowa bez głowy (głowy się ruszają, więc są osobno); przodem w prawo. Całe stado jest brązowe:
  // czarne łaty ma tylko bohaterka, żeby w skoku na tle pastwiska było ją od razu widać
  function cow(k, s) {
    s.box(-0.55, 0.42, -0.26, 0.42, 1, 0.26, "farmCowRed");
    for (const [x, z] of [[-0.5, 0.1], [-0.5, -0.24], [0.25, 0.1], [0.25, -0.24]]) { s.box(x, 0.12, z, x + 0.14, 0.44, z + 0.14, "farmLime"); plain(s, x, 0, z, x + 0.14, 0.13, z + 0.14, INK.black); }
    plain(s, -0.38, 0.34, -0.12, -0.12, 0.43, 0.12, INK.pink); plain(s, -0.61, 0.5, -0.03, -0.54, 0.96, 0.03, INK.white); plain(s, -0.62, 0.38, -0.05, -0.53, 0.52, 0.05, INK.rust);
  }
  const NECK = [0.36, 0.84, 0];
  // głowa z szyją wokół NECK, pyskiem w prawo; to samo dla głowy bociana wokół CROP
  function cowHead(s) {
    plain(s, -0.06, -0.16, -0.14, 0.3, 0.14, 0.14, INK.rust); s.box(0.22, -0.17, -0.19, 0.58, 0.2, 0.19, { all: ["farmCowRed", 0.3, 0.42] }); plain(s, 0.54, -0.2, -0.17, 0.74, 0.06, 0.17, INK.pink);
    for (const e of [-1, 1]) { plain(s, 0.26, 0.06, e * 0.27 - 0.09, 0.36, 0.16, e * 0.27 + 0.09, INK.rust); plain(s, 0.3, 0.18, e * 0.14 - 0.04, 0.38, 0.33, e * 0.14 + 0.04, INK.hat); plain(s, 0.5, 0.02, e * 0.19 - 0.02, 0.57, 0.1, e * 0.19 + 0.02, INK.black); plain(s, 0.735, -0.1, e * 0.08 - 0.03, 0.75, -0.04, e * 0.08 + 0.03, INK.brown); }
  }
  const CROP = [0.52, 7.32, 0];
  function storkHead(s) {
    plain(s, -0.08, -0.05, -0.09, 0.12, 0.42, 0.09, INK.white); plain(s, -0.04, 0.38, -0.12, 0.28, 0.64, 0.12, INK.white);
    plain(s, 0.28, 0.42, -0.04, 0.86, 0.53, 0.04, INK.beak); for (const e of [-0.125, 0.105]) plain(s, 0.14, 0.5, e, 0.21, 0.57, e + 0.02, INK.black);
  }
  function stork(k, s) {
    s.box(-0.13, 0, -0.13, 0.13, 5.4, 0.13, "farmBeam", { tint: [0.95, 0.93, 0.9] });
    s.box(-0.85, 5.3, -0.09, 0.85, 5.45, 0.09, "farmBeam").box(-0.09, 5.28, -0.8, 0.09, 5.43, 0.8, "farmBeam");
    // gniazdo: warstwy gałęzi, każda trochę inaczej wysunięta
    for (let i = 0; i < 9; i++) { const r = 0.7 + Math.min(i, 5) * 0.075, e = (hash(i, 41) - 0.5) * 0.18; s.box(-r + e, 5.44 + i * 0.1, -r * 0.9, r + e, 5.55 + i * 0.1, r * 0.9, { all: ["farmTwigs", hash(i, 42), hash(i, 43)] }, { tint: i % 2 ? [1.25, 1.18, 1.1] : [1, 0.96, 0.92] }); }
    // dwa pisklęta i dorosły na jednej nodze
    for (const [x, z] of [[-0.52, 0.3], [-0.2, 0.44]]) { plain(s, x, 6.3, z, x + 0.17, 6.62, z + 0.17, INK.white); plain(s, x + 0.17, 6.46, z + 0.05, x + 0.36, 6.52, z + 0.11, INK.black); }
    plain(s, 0.2, 6.2, -0.04, 0.27, 7.02, 0.04, INK.beak); plain(s, 0.27, 6.68, -0.04, 0.44, 6.75, 0.04, INK.beak); plain(s, 0.4, 6.72, -0.04, 0.47, 7.0, 0.04, INK.beak);
    plain(s, -0.2, 6.98, -0.2, 0.62, 7.4, 0.2, INK.white); plain(s, -0.34, 7.02, -0.17, -0.2, 7.3, 0.17, INK.white);
    plain(s, -0.6, 6.94, -0.23, 0.14, 7.2, 0.23, INK.black); plain(s, -0.12, 7.14, -0.24, 0.46, 7.36, 0.24, INK.white);
  }
  // studnia z żurawiem
  function well(k, s) {
    s.box(-0.6, 0, -0.55, 0.6, 0.85, 0.55, { top: "farmDark", all: "farmStone" }); for (const [x0, z0, x1, z1] of [[-0.68, 0.4, 0.68, 0.62], [-0.68, -0.62, 0.68, -0.4], [-0.68, -0.6, -0.5, 0.6], [0.5, -0.6, 0.68, 0.6]]) s.box(x0, 0.82, z0, x1, 0.95, z1, "farmBeam");
    s.box(2.1, 0, -0.12, 2.34, 2.7, 0.12, "farmBark");
    k.part(1.75, 2.75, 0, 0, 0, -0.34, () => { s.box(-2.1, -0.06, -0.06, 1.9, 0.06, 0.06, "farmBeam"); s.box(1.5, -0.2, -0.16, 1.95, 0.2, 0.16, "farmRock"); });
    s.box(-0.24, 1.5, -0.02, -0.2, 3.42, 0.02, "farmBeam"); s.box(-0.36, 1.2, -0.13, -0.08, 1.5, 0.13, "farmPlank1");
  }
  function hive(k, s, tint) {
    s.box(-0.26, 0.2, -0.24, 0.26, 0.85, 0.24, "farmPlain", { tint }).box(-0.33, 0.85, -0.3, 0.33, 0.95, 0.3, "farmPlank0"); plain(s, -0.1, 0.3, 0.23, 0.1, 0.36, 0.26, INK.black);
    for (const x of [-0.22, 0.14]) s.box(x, 0, -0.18, x + 0.08, 0.2, 0.18, "farmBeam");
  }
  function hen(k, s, tint) {
    plain(s, -0.16, 0.14, -0.1, 0.14, 0.36, 0.1, tint); plain(s, -0.25, 0.28, -0.05, -0.13, 0.44, 0.05, tint); plain(s, 0.07, 0.3, -0.07, 0.2, 0.52, 0.07, tint);
    plain(s, 0.09, 0.52, -0.03, 0.18, 0.58, 0.03, INK.red); plain(s, 0.2, 0.4, -0.03, 0.27, 0.45, 0.03, INK.honey); plain(s, -0.03, 0, -0.05, 0.03, 0.15, 0.05, INK.honey);
  }
  function laundry(k, s, l) {
    for (const x of [-1.6, 1.6]) s.box(x - 0.06, 0, -0.06, x + 0.06, 1.9, 0.06, "farmBeam");
    s.box(-1.6, 1.78, -0.012, 1.6, 1.81, 0.012, "farmPlain");
    [["farmShirt", INK.white], ["farmPants", INK.navy], ["farmShirt", INK.red]].forEach(([name, tint], i) => picture(l, -1 + i, 0.82, 0.03, name, { wave: 0.9, tint, hang: true }));
  }
  // łódka wyciągnięta na piasek
  function boat(k, s) {
    const t = INK.mint;
    plain(s, -1.1, 0.06, -0.42, 1.1, 0.2, 0.42, INK.brown); plain(s, -1.2, 0.16, 0.34, 1.15, 0.5, 0.46, t); plain(s, -1.2, 0.16, -0.46, 1.15, 0.5, -0.34, t);
    plain(s, 1.1, 0.2, -0.36, 1.36, 0.56, 0.36, t); plain(s, 1.32, 0.3, -0.2, 1.54, 0.64, 0.2, t); plain(s, -1.28, 0.16, -0.42, -1.16, 0.5, 0.42, t);
    for (const x of [-0.6, 0.4]) s.box(x, 0.36, -0.36, x + 0.24, 0.42, 0.36, "farmBeam");
    k.part(0.1, 0.56, 0.1, 0, 0.25, 0.05, () => s.box(-1.2, -0.03, -0.03, 1.3, 0.03, 0.03, "farmBeam", { tint: INK.pale }));
  }
  // pomost, a na nim dwie kanki mleka, które czekają na łódź
  function jetty(k, s) {
    for (let i = 0; i < 7; i++) s.box(-1.05, 0.62, -1.9 + i * 0.5, 1.05, 0.72, -1.45 + i * 0.5, "farmBeam", { tint: [1.12 + (i % 2) * 0.12, 1.1 + (i % 2) * 0.12, 1.06] });
    for (const x of [-1.12, 0.96]) for (const z of [-0.4, 1.35]) s.box(x, 0, z, x + 0.16, 1.02, z + 0.16, "farmBark");
    for (const [x, z] of [[0.3, 0.3], [0.68, 0.62]]) { plain(s, x - 0.15, 0.72, z - 0.15, x + 0.15, 1.1, z + 0.15, INK.tin); plain(s, x - 0.16, 1, z - 0.16, x + 0.16, 1.05, z + 0.16, INK.navy); plain(s, x - 0.08, 1.1, z - 0.08, x + 0.08, 1.22, z + 0.08, INK.navy); plain(s, x - 0.13, 1.22, z - 0.13, x + 0.13, 1.3, z + 0.13, INK.tin); }
  }
  // tablica przy pomoście: tu można kupić mleko
  function sign(k, s) {
    s.box(-0.07, -0.2, -0.05, 0.07, 1.1, 0.05, "farmBeam"); s.box(-0.5, 0.92, 0.02, 0.5, 1.42, 0.1, { front: ["farmSign", 0, 0.5], all: "farmLime" });
  }
  // kamień: trzy bryły, najwyższa pośrodku
  function stone(k, x, z, r, turn) {
    k.with(new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0.2, z), (_, s) => {
      s.box(-r * 1.1, 0, -r * 0.8, r * 0.9, r * 0.8, r * 0.85, "farmRock"); s.box(-r * 0.85, r * 0.7, -r * 0.6, r * 0.6, r * 1.2, r * 0.6, "farmRock", { tint: [1.08, 1.08, 1.06] }); s.box(r * 0.5, 0, -r * 0.5, r * 1.4, r * 0.5, r * 0.7, "farmRock", { tint: [0.94, 0.95, 0.97] });
    });
  }

  // ==========================================================================
  //  Cała wieś: co gdzie stoi. Od lewej: wierzba nad wodą i wiatrak na wzgórzu, spokojne pola (przed nimi
  //  przesuwają się platformy gry), sad z ogrodem, bocian, chata, stodoła i brzozy. Końce zasłania las.
  // ==========================================================================
  const HERD = [[37.5, -31, 0.2], [44.8, -34.8, Math.PI - 0.3], [49.8, -30, 0.35], [40.4, -36, -0.25], [55.4, -35.4, Math.PI + 0.25]];   // x, z, obrót
  function village(k) {
    k.at(...MILL, YAW + 0.12, mill);
    k.at(...HOME, YAW, cottage);
    k.at(...BARN, YAW, barn);
    k.at(...NEST, 0.15, stork);
    k.at(43.9, -45, Math.PI - 0.12, well);
    k.at(63.4, -42.7, 0.12, wagon);
    k.at(39.4, -42.8, 0.15, scarecrow);
    k.at(71.5, -44.5, 0.1, laundry);
    for (const [x, z, r, t] of [[51.6, -43.2, 0.3, "white"], [52.6, -42.6, 2.6, "ginger"], [53.2, -43.9, -0.5, "white"], [57.4, -43.4, 3.4, "cream"], [58.6, -42.9, 0.2, "ginger"]]) k.at(x, z, r, (_, s) => hen(k, s, INK[t]));
    [["honey", -4.4, -39.4], ["blue", -3.1, -39.2], ["white", -1.8, -39.5]].forEach(([t, x, z]) => k.at(x, z, 0.1, (_, s) => hive(k, s, INK[t])));
    for (const [x, z, r] of [[1.6, -29.5, 0], [6.2, -31.4, 1.2], [9.6, -29.6, 0.2], [3.2, -33.6, 1.45], [10.4, -33.4, 0.1], [-1.4, -32.2, 0.25]]) k.at(x, z, r, bale);
    HERD.forEach(([x, z, r]) => k.at(x, z, r, (_, s) => cow(k, s)));

    willow(k, -6.6, -26);
    oak(k, 7.8, -54.6, 0.9, [1.06, 1.03, 0.9]); oak(k, 55.8, -57.5, 1.1, [1.02, 1, 0.92]); oak(k, 70.5, -52, 1);
    for (let i = 0; i < 8; i++) poplar(k, 65.5 + i * 3 + (hash(i, 51) - 0.5) * 1.2, -60.5 - i * 1.9, 9.6 - i * 0.14 - hash(i, 52) * 2);
    for (const [x, z, h, e] of [[43.4, -55.4, 8.2, -0.4], [45.2, -57.2, 9, 0.5], [66, -28.6, 8.2, 0.4], [68.6, -27.2, 7, 0.6]]) birch(k, x, z, h, e);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) apple(k, 34 + c * 3.4 + r * 0.6, -48.4 - r * 4);

    hedge(k, [[-28, -45.4], [-13, -45.6]], 1.5); hedge(k, [[10.6, -52.4], [15, -51.6]], 1.3); hedge(k, [[23, -51], [32.4, -52.4]], 1.2);
    hedge(k, [[-52, -60], [-30, -60.2]], 1.4, { gap: 0.2, tree: 0.2, big: true }); hedge(k, [[-30, -60.2], [-14, -60.4], [8, -63.2]], 1.4, { gap: 0.26, tree: 0.2 }); hedge(k, [[9, -63.2], [22, -62.6], [37, -64.2], [57, -61.6]], 1.2, { gap: 0.3, tree: 0.16 });
    hedge(k, [[65, -38.8], [80, -39], [98, -38.4]], 1.2, { names: ["farmElder", "farmApple0"] }); hedge(k, [[72, -56.4], [92, -57.4]], 1.3, { big: true });
    for (const [a, b, big] of [[-58, -42, true], [-42, 94, false], [94, 107, true]]) hedge(k, [[a, -76.8], [b, -77]], 1.5, { names: LEAVES.poplar, gap: 0.3, tree: 0.1, big });
    for (const [x, z, r] of [[14.4, -26.2, 0.8], [-13.8, -27.6, 1.1], [-7.4, -47.6, 0.9], [0.6, -58, 1.1], [-10, -57, 1]]) bush(k, x, z, r);
    for (const [x, z, r] of [[31, -25.4, 1.1], [63.6, -39.6, 0.9], [47.2, -53.4, 1.1], [70.4, -46.8, 1.1], [31.8, -38, 0.8]]) bush(k, x, z, r, ["farmElder"]);
    for (let i = 0; i < 24; i++) {                                               // las na obu końcach
      const right = i % 2; wood(k, right ? 83 + hash(i, 1) * 22 : -33 - hash(i, 2) * 23, -48 - hash(i, 3) * 27, 0.9 + hash(i, 5) * 0.45);
    }

    fence(k, [[32, -26.4], [40.4, -26.2]]); fence(k, [[44.4, -26.4], [61, -26.2], [62, -32], [63, -38]]); fence(k, [[32, -26.4], [33.2, -32], [34.2, -37]]);
    pickets(k, 45, 48, -42.6); pickets(k, 49.4, 53, -42.6);
    const row = (x0, x1, z, names, step) => { for (let x = x0, i = 0; x < x1; x += step, i++) { const y = k.floor(x, z); names.forEach((n, j) => picture(k.l, x + (hash(i, 3) - 0.5) * 0.3, y + (names.length - 1 - j) - hash(i, 4) * 0.35, z + (hash(i, 5) - 0.5) * 0.3, n, { wave: 0.5 })); } };
    row(50.9, 53.8, -43.3, ["farmSunflower", "farmStalk"], 0.75); row(45.2, 47, -43.2, ["farmMallow"], 0.62);

    // brzeg: łódka, pomost, tablica, trzciny kępami i kamienie po dwa, trzy razem
    k.at(37, -23.4, 0.35, boat); k.with(new THREE.Matrix4().setPosition(42.2, 0.1, -22.6), jetty); k.at(44.4, -24.4, -0.1, sign);
    for (let i = 0; i < 46; i++) {
      const x = [-13, -6, 1, 12.6, 24, 31.4, 52, 58.6][i % 8] + (hash(i, 7) - 0.5) * 3.4;
      picture(k.l, x, 0.3, shoreLine(x) + 0.25 - hash(i, 8) * 0.7, "farmReed", { wave: 0.7, tint: [0.95 + hash(i, 9) * 0.15, 1, 0.95] });
    }
    [-15.5, -10.4, -2.6, 4.6, 16, 20.4, 28.2, 34.4, 47.6, 55.4, 62].forEach((x0, i) => {
      for (let j = 0, x = x0; j < 2 + i % 2; j++) { const r = (0.52 - j * 0.13) * (0.8 + hash(i, j, 3) * 0.5); stone(k, x, shoreLine(x) + 0.35 - hash(i, j, 2) * 0.5, r, hash(i, j, 4) * 1.2 - 0.6); x += r * 1.6 + 0.3; }
    });
  }

  // ---------- grunt i to, co na nim rośnie ----------
  function ground(solid, leafy, land, light) {
    const { kinds, heights } = land, CARD = [0, 0.8, 0.6], PLAIN = [1, 1, 1];
    const turf = GRASS.top.map(VX.tex.layer), deep = VX.tex.layer("farmSoilSide"), poppies = VX.tex.layer("farmPoppies"), tufts = [VX.tex.layer("farmTuft0"), VX.tex.layer("farmTuft1")], blooms = ["Red", "White", "Blue", "Yellow"].map((c) => VX.tex.layer("farmBloom" + c));
    const looks = KINDS.map((kind) => kind && { ...kind, top: kind.turf ? turf : kind.top.map(VX.tex.layer), side: kind.side.map(VX.tex.layer), deep, dye: kind.tint, ears: kind.ears && VX.tex.layer(kind.ears) });
    const card = (x, y, z, layer, sun, wave, shade = 1, size = 1) => {
      for (let q = 0; q < 4; q++) { const cu = q === 1 || q === 2 ? 1 : 0, cv = q > 1 ? 1 : 0; leafy.corner(x + (cu - 0.5) * size, y + cv * size, z, CARD[0], CARD[1], CARD[2], cu, cv, PLAIN, shade, layer, cv ? 1 : 0.6, sun, cv * wave); }
      leafy.face();
    };
    const look = (a, x, z) => { const l = looks[kinds[a]]; if (l && typeof l.dye === "function") l.tint = l.dye(x + 0.5, z); return l; };
    terraces(solid, light, { heights, look, each(a, i, k, x, y, z, sunny, look) {
      const kind = kinds[a];
      // rośliny; daleko widać już tylko łan, a nie pojedyncze kłosy
      const r = hash(x, z, 21), s = hash(x, z, 22), soil = land.ground[a], near = z > -60;
      if (look.ears) {
        if (near) card(x + 0.5 + (r - 0.5) * 0.2, soil + look.raise - 0.6 + s * 0.12, z, look.ears, sunny, 0.8);
        // na skraju zboża maki i chabry
        if (near && kind === K.wheat && kinds[a + WIDE] !== kind && r < 0.7) card(x + s, land.ground[a + WIDE], z + 0.6, poppies, sunny, 0.7, 1, 0.75 + s * 0.3);
      }
      else if (kind === K.cabbage) {
        const t = 0.92 + s * 0.16, c = x + 0.5 + (r - 0.5) * 0.1;
        solid.box(c - 0.38, soil, z - 0.36, c + 0.38, soil + 0.14, z + 0.36, { all: ["farmCabbage", r, s] }, { tint: [t * 0.86, t * 0.9, t * 0.86] });
        solid.box(c - 0.25, soil + 0.1, z - 0.25, c + 0.25, soil + 0.42, z + 0.25, { all: ["farmCabbage", 0.25, 0.3] }, { tint: [t * 1.1, t * 1.1, t * 1.04] });
      }
      // trawa i kwiaty rosną płatami, a między nimi łąka jest spokojna
      else if (kind === K.grass && near) {
        const patch = noise(x * 0.16, z * 0.24, 33);
        if (r < (patch > 0.55 ? 0.34 : 0.05)) card(x + s, soil, z + (s - 0.5) * 0.6, r < 0.12 && patch > 0.55 ? blooms[Math.floor(noise(x * 0.09, z * 0.13, 34) * 7.99) % 4] : tufts[r < 0.22 ? 0 : 1], sunny, 0.8, 0.88, 0.7 + ((s * 7) % 1) * 0.45);
      } else if (kind === K.pasture && r < 0.08) card(x + s, soil, z, r < 0.03 ? blooms[3] : tufts[0], sunny, 0.6, 0.84);
    } });
    // mokry piasek przed ostatnim rzędem, z połówek klocków: linia wody jest nierówna
    for (let i = 2; i < WIDE * 2 - 2; i++) {
      const x = X0 + i / 2, c = x + 0.25, edge = shoreLine(c);
      if (!framed(c, SHORE)) continue;
      for (let z = -22.25, k = 0; z < edge; z += 0.5, k++) solid.box(x, 0.1, z - 0.25, x + 0.5, (k ? 0.42 : 0.5) + noise(x * 0.4, z, 5) * 0.05, z + 0.25, { all: [i & 2 ? "farmSand0" : "farmSand1", c % 1, k / 2] }, { tint: k ? [0.7, 0.68, 0.66] : [0.8, 0.78, 0.75] });
    }
  }

  // ==========================================================================
  //  Moduł
  // ==========================================================================
  VX.add("farm", (env) => {
    const land = makeLand(), { solid, leafy } = build(env, { floor: land.at, ground: (solid, leafy, light) => ground(solid, leafy, land, light), draw: village, quads: [36000, 4000] });
    // Mgła trochę słabsza niż wspólna: inaczej ostatnie drzewa wsi byłyby bledsze od wzgórz, które stoją za nimi.
    const airy = (opts) => env.own(VX.tex.material({ key: "farm", extra(s) { s.fragmentShader = VX.swap(s.fragmentShader, "#include <fog_fragment>", "#ifdef USE_FOG\n  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, 0.8 * smoothstep( fogNear, fogFar, vFogDepth ) );\n#endif"); }, ...opts }));
    const mat = airy(), wind = airy({ alpha: 0.5, wind: true });
    const add = (geometry, material = mat) => { const m = new THREE.Mesh(geometry, material); env.scene.add(m); return m; };
    add(env.own(solid.geometry())); add(env.own(leafy.geometry()), wind);

    // ---------- to, co się rusza ----------
    const model = (draw) => { const b = new VX.Builder(); draw(b); return env.own(b.geometry()); };
    // punkt p w układzie rzeczy stojącej w (x, z) i obróconej o yaw
    const spot = (x, z, yaw, [a, b, c]) => new THREE.Vector3(a, b, c).applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, land.at(x, z), z));
    const wings = add(model(sails)); wings.rotation.order = "YXZ"; wings.rotation.y = YAW + 0.12; wings.position.copy(spot(...MILL, YAW + 0.12, HUB));
    const beak = add(model(storkHead)); beak.rotation.order = "YXZ"; beak.rotation.y = 0.15; beak.position.copy(spot(...NEST, 0.15, CROP));
    const face = model(cowHead);
    const heads = HERD.map(([x, z, yaw]) => { const m = add(face); m.rotation.order = "YXZ"; m.position.copy(spot(x, z, yaw, NECK)); return m; });

    // dym: kłęby różnej wielkości wychodzą z komina, rosną, odpływają z wiatrem, a na końcu maleją do zera
    const PUFFS = 11, puff = new VX.Builder();
    for (let i = 0; i < PUFFS; i++) puff.box(-0.5, -0.5, -0.5, 0.5, 0.5, 0.5, "farmPlain", { ao: [1, 0.86], tint: [1.12, 1.17, 1.3] });
    const smoke = add(env.own(puff.geometry()), airy({ transparent: true, opacity: 0.72 }));
    const spots = smoke.geometry.attributes.position, shape = spots.array.slice(), each = shape.length / PUFFS;
    spots.setUsage(THREE.DynamicDrawUsage); smoke.frustumCulled = false; smoke.position.copy(spot(...HOME, YAW, CHIMNEY));

    // Krowy słyszą pierdnięcia i kopanie zza rzeki. Gdy hałas się powtarza, patrzą dalej, zamiast znowu opuszczać głowy.
    const LOUD = new Set(["fart", "dig", "break", "portal"]), watch = new Float32Array(HERD.length);     // 0 = skubie, 1 = patrzy
    let from = -9, until = -9;
    return {
      wings, beak, heads, smoke,
      reset() { from = until = -9; watch.fill(0); },
      on(type) {
        if (!LOUD.has(type)) return;
        const t = VX.clock.t;
        if (t > until + 1.5) from = t;
        until = t + 2.4;
      },
      update(dt) {
        const t = VX.clock.t;
        wings.rotation.z = -t * 0.42;
        // krowy skubią trawę, co jakiś czas podnoszą głowę; na hałas patrzą w stronę gry, jedna po drugiej
        for (let i = 0; i < heads.length; i++) {
          const yaw = HERD[i][2], c = (t + i * 5.3) % 17, heard = watch[i] = approach(watch[i], t > from + i * 0.12 && t < until + i * 0.3 ? 1 : 0, 8, dt);
          const up = Math.max(heard, smoothstep(9.5, 10.6, c) * smoothstep(15.5, 14.2, c));
          heads[i].rotation.z = lerp(-1.02 + Math.sin(t * 3.4 + i * 2) * 0.05, 0.12 + Math.sin(t * 0.9 + i) * 0.04, up);
          heads[i].rotation.y = yaw + (Math.cos(yaw) > 0 ? -1 : 1) * up * (0.5 + heard * 0.4);
        }
        // bocian: co kilkanaście sekund odchyla głowę i klekocze
        const k = t % 14, bow = smoothstep(9, 9.7, k) * smoothstep(12.6, 11.9, k);
        beak.rotation.z = bow * (1.5 + Math.sin(t * 26) * 0.07) - (1 - bow) * (0.12 + Math.sin(t * 0.7) * 0.06);
        for (let i = 0; i < PUFFS; i++) {
          const a = (t * 0.075 + i / PUFFS) % 1, big = 0.7 + ((i * 0.618) % 1) * 0.75, size = (0.24 + a * 0.75) * big * smoothstep(0, 0.05, a);
          const x = a * a * 2.7 + Math.sin(a * 6 + i * 2.4) * (0.06 + a * 0.26), y = 4.1 * a * (1.25 - a * 0.25), z = -a * 0.7 + Math.cos(i * 2.4) * a * 0.5, wide = size * smoothstep(1, 0.76, a), tall = size * smoothstep(1, 0.7, a) * (0.95 - a * 0.2);
          for (let v = i * each; v < (i + 1) * each; v += 3) { spots.array[v] = shape[v] * wide + x; spots.array[v + 1] = shape[v + 1] * tall + y; spots.array[v + 2] = shape[v + 2] * wide + z; }
        }
        spots.needsUpdate = true;
      },
    };
  }, "cow");
})();
