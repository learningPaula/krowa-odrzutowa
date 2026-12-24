// ==========================================================================
//  Kraina 5, Jaszczurka na Dyskotece: bohaterka z ogonem życia, lasery i głośniki.
//
//  Kompozycja: jaskrawozielona pucułowata jaszczurka z jasnym brzuchem i w wielkich czarnych okularach, w ciemnym obrysie; za nią
//  ogon zawinięty jak znak zapytania. Nic innego w obrazie nie jest tak zielone ani tak jasne. Wiązki laserów to jedyna czerwień,
//  a głowice i głośniki są ciemne i spokojne.
//  Co ma zostać w pamięci:
//    1. ogon to osiem świecących kwadratów: tyle, ile żyć; stracony gaśnie z iskrą, od czubka;
//    2. gdy nikt jej nie rusza, tańczy w rytm muzyki (pięć kroków po osiem uderzeń), poprawia okulary i wystawia język;
//    3. trafionej okulary podskakują z nosa i widać, jak wielkie ma oczy; po śmierci leżą obok niej;
//    4. laser śpi ze zwieszoną głową; budzi się, trzy lampki odliczają, szpary się żarzą, a przerywana kreska pokazuje, gdzie zaraz będzie
//       wiązka; to miejsce jest też zawsze zaznaczone na ziemi, i ten znak się zapala;
//    5. głośnik to kot: uszy, oczy, które patrzą na nią, uśmiech z maskownicy i brzuch, który pompuje w takt.
//
//  Miary jak w puppet.js: piksele tekstury, x do przodu, y w górę, z na prawą stronę; y = 0 to ziemia.
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, { clamp, lerp, smoothstep, approach, hash, noise } = VX, { soft, both, Spring, curb, pulse, room, Actor, FLIP } = VX.rig;
  const P = VX.puppet("discoCast", "disco");
  const TEMPO = 124 / 60;                          // uderzeń muzyki na sekundę

  // ---------- kolory, od cienia do światła ----------
  const LIME = ["#0d4a30", "#1a7a36", "#36ad3c", "#66d944", "#a0f258", "#e0ff9c"];
  const CREAM = ["#a87c4e", "#dcb476", "#f6dc98", "#fff2c2", "#fffbe6"];
  const FLAME = ["#a83a12", "#e8641a", "#ff8a24", "#ffb23c", "#ffdc70"];
  const GOLD = ["#6e4112", "#b97b1c", "#f0b92f", "#ffe07a", "#fffadc"];
  const LENS = ["#06040e", "#110d26", "#251c4c"], GLARE = ["#5fc8ff", "#e6fbff"];
  const MOUTH = ["#5a1030", "#a8295a", "#f0609a", "#ffa6c8"], INK = ["#0a1a18", "#103028"], WHITE = ["#c9c4dc", "#ffffff"];
  const MINT = ["#0c8a44", "#1fd466", "#5dff93", "#c4ffd2"], ASH = ["#10151d", "#1b242b", "#32423f", "#4a5f58"];

  const blot = (x, y, z, size) => noise(x / size + z * 0.7 / size + 40, y / size - z * 0.6 / size + 40, 51) - 0.5;      // plamy ciągłe przez krawędzie
  const lit = (id, side, top = side + 0.24, under = side - 0.3) => id === "top" ? top : id === "bottom" ? under : side;

  // ==========================================================================
  //  Jaszczurka
  // ==========================================================================
  const BODY = [0, 8, 0], NECK = [0.4, 17.4, 0], SHOULDER = [0.3, 15.4, 6.2], HIP = [0, 8.6, 4], RUMP = [-6, 8.6, 0], SPECS = [8, 25.4, 0];
  const UPPER = 6.4, FORE = 9;                     // długość ramienia i przedramienia z dłonią
  const ROOT = 11.6, STEP = 7;                       // ogon: od zadu do pierwszego kwadratu i od kwadratu do kwadratu
  const OWN = 0.34;                                // w ciemnej sali jej barwy same trochę świecą

  const skinCoat = (x, y, z, id) => {
    const front = id === "right", side = id === "front" || id === "back";
    if (front && (y < 14 || Math.abs(z) < 5) || side && x > 2.6 + Math.max(0, y - 11) * 0.8) return [CREAM, (y > 14 ? 0.9 : 0.74) - (Math.floor(y) % 3 === 0 ? 0.2 : 0)];
    return [LIME, lit(id, 0.5 + (y - 12) * 0.016, 0.8, 0.12) - (blot(x, y, z, 3.4) > 0.17 ? 0.17 : 0)];
  };
  const headCoat = (x, y, z, id) => {
    const side = id === "front" || id === "back";
    if (id === "right" && x > 11 && Math.abs(Math.abs(z) - 2.5) < 0.6 && Math.abs(y - 23.5) < 0.6) return [INK, 0];                // nozdrza
    if ((side && x > 1.4 || id === "right") && y < 20 || side && x < 1.4 && x > -0.6 && y > 20 && y < 22) return [INK, 0.4];          // uśmiech aż po policzki
    return [LIME, lit(id, 0.55 + (y - 24) * 0.018, 0.84, 0.1) - (y > 25 && blot(x, y, z, 3) > 0.2 ? 0.17 : 0)];
  };
  const jawCoat = (x, y, z, id) => id === "top" ? [MOUTH, x > 10.6 || Math.abs(z) > 5 ? 0.3 : 0.6] : [CREAM, lit(id, 0.7, 0.8, 0.3)];
  const limb = (x, y, z, id) => [LIME, lit(id, 0.55, 0.74, 0.3) + blot(x, y, z, 2.6) * 0.3];
  const handCoat = (x, y, z, id) => [LIME, lit(id, 0.36, 0.5, 0.2)];              // ciemniejsze niż reszta: widać je na jasnym brzuchu, przed pyskiem i obok ogona
  const footCoat = (x, y, z, id) => x > 4.4 ? [CREAM, lit(id, 0.62, 0.9, 0.2)] : [LIME, lit(id, 0.5, 0.75, 0.1)];
  const crestCoat = (x, y, z, id) => [FLAME, lit(id, 0.56, 0.84, 0.2) + blot(x, y, z, 2) * 0.24];
  const goldCoat = (x, y, z, id) => {
    if (x <= 6.8) return [GOLD, lit(id, 0.5, 0.8, 0.2) + (Math.floor(z + 40) % 2 ? 0.2 : 0)];                                     // ogniwa łańcucha
    const a = Math.abs(z), b = Math.abs(y - 12.8); return [GOLD, a < 0.8 && b < 1.6 || a < 1.6 && b < 0.8 ? 0.2 : 0.66];         // blaszka z krzyżykiem
  };
  // szkło: czarne, z jedną cienką smugą światła; złota oprawka jak brwi
  const specsCoat = (x, y, z, id) => {
    const front = id === "right", side = id === "front" || id === "back";
    if (id === "top" || id === "bottom") return [GOLD, id === "top" ? 0.7 : 0.1];
    if (y > 27.4 || side && x < 3.4) return [GOLD, y > 28 ? 0.75 : 0.45];
    if (y < 22.8 || front && Math.abs(z) < 1.2) return [GOLD, 0.2];
    const w = z > 0 ? 8.8 - z : -z - 0.8;                                                                                         // ile pikseli od lewego brzegu szkła
    return front && (w > 1 && w < 4 && y > 25.6 || w > 4 && w < 5 && y > 24.6 && y < 25.6) ? [GLARE, 0.9, 0.9] : [LENS, y < 23.8 ? 0.9 : y < 25 ? 0.5 : 0.1];
  };
  // wielkie oczy, które widać dopiero bez okularów: zdziwione źrenice albo krzyżyki; a, b = piksele od środka oka
  const eyeCoat = (ink) => (x, y, z, id) => { const a = Math.round(Math.abs(z) - 4.1), b = Math.round(y - 25.4); return id === "right" && ink(a, b) ? [INK, 0] : [WHITE, id === "bottom" ? 0 : 0.9]; };
  const STARE = eyeCoat((a, b) => Math.abs(a) < 2 && Math.abs(b) < 2 && !(a === 1 && b === 1)), CROSS = eyeCoat((a, b) => Math.abs(a) === Math.abs(b) && Math.abs(a) < 3);
  const tongueCoat = (x, y, z, id) => [MOUTH, lit(id, 0.6, 0.85, 0.4)];

  // kolec grzebienia: schodki zwężają się ku czubkowi, który ucieka do tyłu
  const spike = (x, y, h, w = 1.4) => [2, 1.45, 0.95, 0.5].map((r, i) => [x - r - i * 0.45, y + (i ? h * i / 4 : -1.4), -w * (1 - i * 0.2), x + r - i * 0.45, y + h * (i + 1) / 4, w * (1 - i * 0.2)]);
  const back = (boxes) => boxes.map(([x0, y0, z0, x1, y1, z1]) => [-y1, x0, z0, -y0, x1, z1]);      // ten sam kolec sterczący w tył: x to wysokość, y odległość od osi
  // kwadrat ogona: jasny środek, ciemniejszy brzeg; zgaszony to pusta ramka
  const R = 2.85;                                  // pół boku kwadratu
  const square = (ramp, core, rim, glow) => P.skin([[-R, -R, -R + 0.3, R, R, R - 0.3]], (x, y, z, id) => {
    const [a, b] = id === "top" || id === "bottom" ? [x, z] : id === "right" || id === "left" ? [z, y] : [x, y];
    return Math.max(Math.abs(a), Math.abs(b)) > R - 1 ? [ramp, rim, glow * 0.7] : [ramp, a < -0.4 && b > 0.4 ? core + 0.25 : core, glow];
  });
  const LIT = square(MINT, 0.62, 0.3, 1), OUT = square(ASH, 0.05, 0.62, 0.2);

  const ARM = P.skin([[-1.8, -UPPER - 1, -1.8, 1.8, 1.4, 1.8]], limb, { glow: OWN }), LEG = P.skin([[-2.4, -7, -2.3, 2.4, 1.6, 2.3]], limb, { glow: OWN });
  const FOREARM = P.skin([[-1.6, -6.4, -1.6, 1.6, 0.8, 1.6]], limb, { glow: OWN });
  const HAND = P.skin([[-2.4, -8.4, -1.8, 2.4, -6, 1.8], [-3.2, -10.8, -1, -1.4, -8.2, 1], [-0.9, -11.4, -1, 0.9, -8.2, 1], [1.4, -10.8, -1, 3.2, -8.2, 1]], handCoat, { glow: OWN });
  const FOOT = P.skin([...soft(-3, 0, -2.7, 4, 2.8, 2.7, 0.7), ...[-2.6, 0, 2.6].map((z) => [3.4, 0, z - 1.1, 6.6 - Math.abs(z) * 0.3, 1.9, z + 1.1])], footCoat, { glow: OWN });
  const eyeball = (coat) => { const s = P.skin(both([[7, 21.9, 0.6, 9.2, 28.9, 7.6]]), coat, { glow: 0.3 }); return (b) => P.build(b, s, [0, 0, 0]); };
  const LIZARD = {
    body: { at: BODY, skins: [
      P.skin([...soft(-6.5, 5.8, -7.2, 6.6, 14, 7.2, 1.5), ...soft(-5.4, 11, -6, 5.4, 18, 6, 1.4)], skinCoat, { glow: OWN }),
      P.skin(back(spike(14.2, 5, 3.4)), crestCoat, { glow: OWN })] },
    chain: { at: [5, 16.4, 0], parent: "body", skins: [
      P.skin([[5.2, 15, -5, 6.8, 16.4, 5], ...both([[-1, 15.8, 5.6, 5.8, 17, 6.8]]), ...soft(6.6, 10.4, -2.4, 7.9, 15.2, 2.4)], goldCoat, { glow: 0.5 })] },
    head: { at: NECK, parent: "body", skins: [P.skin(soft(-6.6, 18, -8, 7, 28.6, 8, 1.6), headCoat, { glow: OWN }), P.skin(soft(5, 19, -7.2, 12.4, 24.4, 7.2, 1.2), headCoat, { glow: OWN })] },
    jaw: { at: [1.6, 19, 0], parent: "head", skins: [P.skin([[1.6, 16.8, -5.4, 11, 19, 5.4]], jawCoat, { glow: OWN })] },
    tongue: { at: [9, 18.8, 0], parent: "jaw", skins: [P.skin([[9, 18.6, -1.2, 13.8, 19.5, 1.2], ...both([[13.6, 18.6, 0.5, 15.4, 19.5, 1.5]])], tongueCoat, { glow: OWN })] },
    crest: { at: [0, 28.6, 0], parent: "head", skins: [P.skin([...spike(4.4, 28.2, 4.6), ...spike(-0.2, 28.4, 6.2), ...spike(-4.8, 28, 5.4), ...back(spike(24, 6.4, 4))], crestCoat, { glow: 0.5 })] },
    eyes: { at: [8, 25.6, 0], parent: "head", looks: { wide: eyeball(STARE), ko: eyeball(CROSS) } },
    specs: { at: SPECS, skins: [P.skin([
      ...both([[7.6, 22.8, 0.8, 9.8, 28.6, 8.8], [7.6, 21.8, 1.8, 9.6, 22.9, 7.8], [3, 22.8, 7.8, 8, 28.4, 9.2]]),      // szkła i ich boki
      [7.8, 27.4, -9.4, 10.4, 29, 9.4], ...both([[-3.4, 26.4, 7.8, 3.2, 27.8, 8.8]])], specsCoat, { glow: OWN })] },      // brew i zauszniki
    tail: { at: RUMP },
  };
  for (const s of ["R", "L"]) {
    LIZARD["arm" + s] = { at: [0, 0, 0], parent: "body", skins: [ARM] };
    LIZARD["fore" + s] = { at: [0, 0, 0], parent: "body", skins: [FOREARM, HAND] };
    LIZARD["leg" + s] = { at: [0, 0, 0], skins: [LEG] };
    LIZARD["foot" + s] = { at: [0, 0, 0], skins: [FOOT] };
  }
  // ogon: w spoczynku leży w linii prostej do tyłu; kwadrat obraca się razem z odcinkiem do następnego
  const STUB = P.skin([[-5, -2.9, -2.9, 1, 2.9, 2.9], [-ROOT + R - 0.4, -2, -2, -4.6, 2, 2]], limb, { glow: OWN }), CORD = P.skin([[-STEP + R - 0.4, -1, -1, 0.4 - R, 1, 1]], limb, { glow: OWN });
  LIZARD.tail.draw = (b) => P.build(b, STUB, [-RUMP[0], -RUMP[1], 0]);
  for (let i = 0; i < 8; i++) {
    const at = [RUMP[0] - ROOT - STEP * i, RUMP[1], 0], put = (b, s) => P.build(b, s, [-at[0], -at[1], 0]);
    LIZARD["t" + i] = { at, parent: i ? "t" + (i - 1) : "tail", draw: (b) => { if (i < 7) put(b, CORD); }, looks: { lit: (b) => put(b, LIT), out: (b) => put(b, OUT) } };
  }

  // ==========================================================================
  //  Laser: reflektor w stalowym jarzmie. Wisi na kawałku kratownicy albo, nisko nad ziemią, na stojaku za ścieżką.
  // ==========================================================================
  const STEEL = ["#171a2a", "#2c3148", "#4a5272", "#7681a4", "#aab4d2", "#e2e9f8"], WARN = ["#14121c", "#6b4a10", "#e0a31c", "#ffd84d", "#fff0a8"], WIRE = ["#0c0b16", "#1d1b30", "#37335a"];
  const HEAT = ["#5a0d10", "#c4240f", "#ff5a1c", "#ffa23a", "#ffe08a", "#fff7dc"], COLD = ["#0b0a14", "#1b1626", "#3a3048", "#7a6c90"];
  const LENS_Y = 0.65 * N, DEEP = -26, PIVOT = [0, 34, DEEP];                    // soczewka na wysokości z zasad; głowica jest tuż za ścieżką, żeby bohaterka mogła przejść przed nią
  const steel = (x, y, z, id) => [STEEL, lit(id, 0.5, 0.86, 0.14) + (id === "front" && (x < -7.2 || Math.abs(y - 39.4) < 0.6) ? 0.24 : 0) - blot(x, y, z, 5) * 0.2];
  // obudowa z pasem w żółto-czarne ukosy
  const caseCoat = (x, y, z, id) => id !== "top" && id !== "bottom" && y > 26 && y < 31 ? [WARN, ((x - z + y) % 7 + 7) % 7 < 3.5 ? 0.72 : 0] : steel(x, y, z, id);
  const CAN = P.skin([...soft(-9, 25.4, DEEP - 8, 9, 41, DEEP + 8, 2), [-6.4, 41, DEEP - 6.4, 6.4, 43, DEEP + 6.4], [-8, 43, DEEP - 7.4, 8, 44.2, DEEP + 7.4]], caseCoat);
  const RIM = P.skin([[-10, 22.8, DEEP - 9, 10, 25.4, DEEP + 9]], (x, y, z, id) => [STEEL, lit(id, 0.74, 0.95, 0.05)]);
  const YOKE = P.skin([[-4, 46, DEEP - 10, 4, 48.4, DEEP + 10.6], [-2.2, 34, DEEP + 8.8, 2.2, 46, DEEP + 10]], (x, y, z, id) => [STEEL, lit(id, 0.62, 0.9, 0.2)]);
  const KNOB = P.skin(soft(-3.4, 30.6, DEEP + 8.6, 3.4, 37.4, DEEP + 11.2, 1), (x, y, z, id) => [STEEL, Math.hypot(x, y - 34) < 1.3 ? 0.1 : lit(id, 0.8, 0.95, 0.4)]);
  const screen = (x, y, id) => id === "front" && Math.abs(y - 52.7) < 2.6 && Math.abs(x) < 7;                     // okienko na trzy lampki
  const PANEL = P.skin(soft(-9, 48.4, DEEP - 7, 9, 57, DEEP + 7.6, 1), (x, y, z, id) => screen(x, y, id) ? [COLD, 0.1] : [STEEL, lit(id, 0.3, 0.7, 0.1)]);
  // soczewka i dwie szpary w obudowie, przez które widać, czy w środku się żarzy
  const VENT = [[COLD, 0.1, 0], [HEAT, 0.5, 1], [HEAT, 0.86, 1]].map(([ramp, v, glow]) => P.picture(3, 6, (x, y) => [ramp, y % 3 === 2 ? v * 0.5 : v, glow]));
  const glassOf = (ramp, core, edge, vent) => {
    const rim = (x, z, id) => id === "bottom" && Math.max(Math.abs(x), Math.abs(z - DEEP)) > 3.4;
    const s = P.skin([[-4.8, LENS_Y, DEEP - 4.8, 4.8, 22.8, DEEP + 4.8]], (x, y, z, id) => [ramp, rim(x, z, id) ? edge : core, vent ? 1 : 0]);
    return (b) => { P.build(b, s, [0, 0, 0]); for (const x of [-5.6, 5.6]) P.decal(b, VENT[vent], [x, 35.6, DEEP + 8.1], "front"); };
  };
  const GLASS = { cold: glassOf(COLD, 0.3, 0.7, 0), warm: glassOf(HEAT, 0.5, 0.3, 1), hot: glassOf(HEAT, 0.95, 0.7, 2) };
  const DOT = [P.picture(3, 3, () => [COLD, 0.55]), P.picture(3, 3, (x, y) => [WARN, x === 1 && y === 1 ? 1 : 0.7, 1])];                      // trzy lampki odliczają do strzału
  const lamps = (n) => (b) => { for (let i = 0; i < 3; i++) P.decal(b, DOT[+(i < n)], [i * 4.4 - 4.4, 52.7, DEEP + 7.7], "front", { glow: i < n ? 1 : 0 }); };
  const CHORD = P.skin([[-0.9, 0, -0.9, 0.9, 30, 0.9]], (x, y, z, id) => [STEEL, lit(id, 0.62, 0.9, 0.3)]);
  const BRACE = P.skin([[-0.6, 0, -0.6, 0.6, 14, 0.6]], (x, y, z, id) => [STEEL, lit(id, 0.44, 0.8, 0.3)]);
  const TWINE = P.picture(2, 30, (x, y) => [WIRE, (y + x * 2) % 5 < 2 ? 0.9 : 0.45]);
  // obrazek na prostokącie o rogach p[0]..p[3]: od lewego dolnego, przeciwnie do zegara; flip = w lustrze
  const stick = (b, pic, n, p, flip) => {
    const u = [pic.x / N, (pic.x + pic.w) / N], v = [1 - (pic.y + pic.h) / N, 1 - pic.y / N], l = u[flip ? 1 : 0], r = u[flip ? 0 : 1];
    b.quad(p, n, [[l, v[0]], [r, v[0]], [r, v[1]], [l, v[1]]], VX.tex.layer(pic.tile));
  };
  // lina od y0 w górę aż pod dach, którego nie widać; obrazek jest rozciągnięty, bo lina ma dwa piksele szerokości
  function rope(b, x, z, y0, y1) {
    const w = 0.8, side = (n, p) => stick(b, TWINE, n, p);
    for (let y = y0; y < y1; y += 90) {
      const top = Math.min(y1, y + 90), wall = (ax, az, bx, bz) => [[x + ax, y, z + az], [x + bx, y, z + bz], [x + bx, top, z + bz], [x + ax, top, z + az]];
      side([0, 0, 1], wall(-w, w, w, w)); side([-1, 0, 0], wall(-w, -w, -w, w)); side([1, 0, 0], wall(w, w, w, -w));
    }
  }
  const ROOF = 19.6;                               // tu, ponad górnym brzegiem każdego okna, kończą się liny
  const put = (b, s, x, y, z) => P.build(b, s, [-x, -y, -z]);
  const tilted = (b, x, y, z, angle) => b.transform(new THREE.Matrix4().makeRotationZ(angle).setPosition(x, y, z));
  // kratownica nad jarzmem: cztery pasy i zygzak z przodu; wyżej dwie liny
  const hang = (foot) => (b) => {
    for (const [x, z] of [[-6, 6], [6, 6], [-6, -6], [6, -6]]) put(b, CHORD, x, 57, DEEP + z);
    for (let i = 0; i < 3; i++) { tilted(b, i % 2 ? 6 : -6, 58 + i * 9.6, DEEP + 6, i % 2 ? 0.9 : -0.9); P.build(b, BRACE, [0, 0, 0]); }
    b.transform(null); rope(b, -6, DEEP + 6, 87, (ROOF - foot) * N); rope(b, 6, DEEP + 6, 87, (ROOF - foot) * N);
  };
  const POST = P.skin([[-2.2, 2, -2.2, 2.2, 30, 2.2]], (x, y, z, id) => [STEEL, lit(id, 0.5, 0.9, 0.3)]);
  const FOOT_X = P.skin([[-11, 0, -2, 11, 2.4, 2]], (x, y, z, id) => [WARN, Math.floor((x + 40) / 3) % 2 ? 0.7 : 0]);
  const FOOT_Z = P.skin([[-2, 0, -8, 2, 2.2, 8]], (x, y, z, id) => [STEEL, lit(id, 0.4, 0.8, 0.2)]);
  // dwa kawałki słupka jeden nad drugim, a panel dotyka go z przodu
  const stand = (b) => { const z = DEEP - 9; put(b, FOOT_X, 0, 0, z); put(b, FOOT_Z, 0, 0.1, z); put(b, POST, 0, 0, z); put(b, POST, 0, 25.8, z); };
  // znak na ziemi: tędy przejdzie wiązka, także wtedy, gdy laser śpi; w środku trochę przypalone
  const MARK = P.picture(24, 24, (x, y) => {
    if (Math.min(x, y, 23 - x, 23 - y) < 2) return [WARN, (x + y) % 6 < 3 ? 0.74 : 0];
    return Math.hypot(x - 11.5, y - 11.5) < 3.4 + 5 * noise(x / 2, y / 2, 90) ? [COLD, 0.16] : null;
  });
  const laser = (mount, depth) => ({               // depth = jak daleko w dół jest ziemia
    frame: { at: [0, 0, 0], skins: [YOKE, KNOB, PANEL], draw(b) { mount(b); P.decal(b, MARK, [0, 0.7 - depth * N, 0], "top"); } },
    lamps: { at: [0, 0, 0], looks: { none: lamps(0), one: lamps(1), two: lamps(2), all: lamps(3) } },
    can: { at: PIVOT, skins: [CAN, RIM] },
    glass: { at: PIVOT, parent: "can", looks: GLASS },
  });

  // ==========================================================================
  //  Głośnik: czarny kot z brzuchem, który pompuje w takt. Niczego nie robi, więc się uśmiecha.
  // ==========================================================================
  const FUR = ["#0e0a1c", "#1c1534", "#2e2350", "#473872", "#6a589e", "#a18fd2"], CONE = ["#0b0916", "#1a1730", "#34305a", "#6b64a0", "#c4bdf0"];
  const AMBER = ["#8a4a0c", "#e8901c", "#ffc63a", "#fff0a0"], ROSE = ["#6a1c4a", "#c23a86", "#ff6fb0", "#ffc0dc"];
  const W = 22, H = 54, BACK_Z = -50, FACE_Z = -21;                              // pół szerokości, wysokość, tył i przód skrzynki
  // połówka przodu: ramka, siatka maskownicy i wąsy; druga jest jej odbiciem
  const front = (x, y) => {                        // x od osi na zewnątrz, y od dołu
    if (x > W - 2 || y < 2 || y > H - 2) return [FUR, x > W - 1 || y > H - 1 ? 0.86 : 0.62];
    if (x > W - 3 || y < 3 || y > H - 3) return [FUR, 0.1];
    for (const [y0, slope] of [[36, 0.2], [33.5, 0], [31, -0.2]]) if (x > 14 && x < 19 && Math.abs(y - y0 - (x - 14) * slope) < 0.5) return [FUR, 0.98];      // wąsy
    return [FUR, (Math.floor(x) + Math.floor(y)) % 2 ? 0.3 : 0.4];
  };
  const half = (y0, h) => P.picture(W, h, (x, y) => front(x + 0.5, y0 + h - y - 0.5)), LOW_HALF = half(0, 24), HIGH_HALF = half(24, 30);
  const cloth = (x, y, seed) => (noise(x / 5, y / 5, seed) - 0.5) * 0.2;
  const sideCoat = (y0, h) => P.picture(FACE_Z - BACK_Z, h, (px, py) => {        // x od przodu skrzynki; w środku uchwyt
    const x = px + 0.5, y = y0 + h - py - 0.5; if (x < 2) return [FUR, 0.7]; if (y < 2 || y > H - 2) return [FUR, 0.5];
    return [FUR, Math.abs(x - 15) < 5 && Math.abs(y - 34) < 2.2 ? 0.05 : 0.34 + cloth(x, y, 77)];
  });
  const LOW_SIDE = sideCoat(0, 24), HIGH_SIDE = sideCoat(24, 30), LID = P.picture(W, FACE_Z - BACK_Z, (x, y) => [FUR, y > 26 || x > 20 ? 0.9 : 0.62 + cloth(x, y, 78)]);

  // skrzynka: każda ściana z przodu, z góry i od spodu to dwie lustrzane połówki
  const cabinet = (b) => {
    const wall = (pic, n, x0, z0, x1, z1, y0, y1, flip) => stick(b, pic, n, [[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], flip);
    for (const [y0, y1, a, c] of [[0, 24, LOW_HALF, LOW_SIDE], [24, 54, HIGH_HALF, HIGH_SIDE]]) {
      wall(a, [0, 0, 1], -W, FACE_Z, 0, FACE_Z, y0, y1, true); wall(a, [0, 0, 1], 0, FACE_Z, W, FACE_Z, y0, y1);
      wall(c, [1, 0, 0], W, FACE_Z, W, BACK_Z, y0, y1); wall(c, [-1, 0, 0], -W, BACK_Z, -W, FACE_Z, y0, y1, true);
    }
    for (const [y, n, z0, z1] of [[H, 1, FACE_Z, BACK_Z], [0, -1, BACK_Z, FACE_Z]]) for (const [x0, x1, flip] of [[0, W, false], [-W, 0, true]]) {
      stick(b, LID, [0, n, 0], [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], flip);
    }
  };
  const disc = (r, coat) => P.picture(r * 2, r * 2, (x, y) => { const d = Math.hypot(x + 0.5 - r, y + 0.5 - r); return d > r ? null : coat(d, x - r, y - r); });
  const BELLY = 15.6, RING = disc(13, (d, x, y) => d > 11.4 ? [ROSE, 0.2] : d > 9.6 ? [ROSE, x + y < 0 ? 0.72 : 0.5, 0.8] : [CONE, 0]);
  const CONES = [                                  // promień, jak daleko wystaje, obrazek
    [10, 0.5, disc(10, (d) => [CONE, d > 9 ? 0.12 : d > 8 ? 0.6 : 0.3])], [7, 1.3, disc(7, (d) => [CONE, d > 6 ? 0.7 : 0.45])], [3, 2.4, disc(3, (d, x, y) => [CONE, x + y < -2 ? 1 : 0.75])]];
  const EYE = disc(5, (d) => [AMBER, d > 4.2 ? 0.15 : 0.66, 0.9]), GLINT_EYE = P.picture(2, 2, () => [WHITE, 1, 1]);
  const PUPIL = P.picture(5, 8, (x, y) => (y === 0 || y === 7) && (x === 0 || x === 4) ? null : [INK, 0]);
  const SHUT = P.picture(10, 4, (x, y) => Math.abs(y - (3 - Math.sin((x + 0.5) / 10 * Math.PI) * 3)) < 1 ? [AMBER, 0.6, 0.8] : null);
  // uśmiech z maskownicy: półksiężyc z jasnych listewek; nad nim nos
  const SMILE = P.picture(26, 9, (x, y) => {
    const a = Math.abs(x - 12.5) / 13, top = 1 + (1 - a * a) * 3, low = 2 + (1 - a * a) * 7; if (y < top - 1 || y > low) return null;
    return y < top || y > low - 1 || Math.floor(y - top) % 3 === 2 ? [FUR, 0.02] : [CONE, 0.95, 0.35];
  });
  const NOSE = P.picture(5, 3, (x, y) => y === 2 && x !== 2 || y === 1 && (x === 0 || x === 4) ? null : [ROSE, y ? 0.6 : 0.8, 0.5]);
  const EAR = P.skin([[-6.4, -1, -5, 6.4, 3, 5], [-5, 3, -4, 5, 6.4, 4], [-3.4, 6.4, -3, 3.4, 9.4, 3], [-1.6, 9.4, -2, 1.6, 12, 2]],
    (x, y, z, id) => id === "front" && Math.abs(x) < 4.4 - y * 0.4 && y > 0.6 && y < 9 ? [ROSE, 0.62] : [FUR, lit(id, 0.5, 0.86, 0.2)]);
  const MOTE = P.skin([[-1.5, 0, -1.5, 1.5, 3, 1.5]], (x, y, z, id) => [CONE, lit(id, 0.8, 1, 0.5)]);
  const HUNG = (foot) => (b) => { for (const x of [-15, 15]) rope(b, x, -36, 42, (ROOF - foot) * N); };
  const TRIPOD = (b) => {                          // słupek z ziemi (dwa klocki niżej) i trzy nogi
    const strut = (x, y, s, z) => { tilted(b, s * x, y, z + s * 0.1, s * 0.62); P.build(b, BRACE, [0, 0, 0]); };
    for (const y of [-64, -36]) put(b, POST, 0, y, -36);
    for (const s of [-1, 1]) { strut(13, -64, s, -34); strut(5.2, -53.4, s, -33.8); }
    b.transform(null);
  };
  const eyes = (pic) => (b) => { for (const x of [-11, 11]) P.decal(b, pic, [x, 45, FACE_Z + 0.4], "front"); };
  const speaker = (mount) => ({
    mount: { at: [0, 0, 0], draw: mount },
    box: { at: [0, 0, -36], draw(b) {
      cabinet(b); P.decal(b, RING, [0, BELLY, FACE_Z + 0.35], "front"); P.decal(b, SMILE, [0, 33.4, FACE_Z + 0.4], "front"); P.decal(b, NOSE, [0, 39, FACE_Z + 0.6], "front");
    } },
    cone: { at: [0, BELLY, FACE_Z], parent: "box", draw(b) { for (const [, z, pic] of CONES) P.decal(b, pic, [0, BELLY, FACE_Z + 0.4 + z], "front"); } },
    eyes: { at: [0, 45, FACE_Z], parent: "box", looks: { open: eyes(EYE), shut: eyes(SHUT) } },
    pupils: { at: [0, 45, FACE_Z], parent: "eyes", draw(b) {
      for (const x of [-11, 11]) { P.decal(b, PUPIL, [x, 45, FACE_Z + 0.7], "front"); P.decal(b, GLINT_EYE, [x - 1, 47, FACE_Z + 1], "front"); }
    } },
    earL: { at: [-14, H, -34], parent: "box", draw: (b) => put(b, EAR, -14, H, -34) },
    earR: { at: [14, H, -34], parent: "box", draw: (b) => put(b, EAR, 14, H, -34) },
    ...Object.fromEntries([[-4, -27], [2, -32], [6, -25]].map(([x, z], i) => ["mote" + i, { at: [x, H, z], parent: "box", draw: (b) => put(b, MOTE, x, H, z) }])),
  });
  P.pack();

  // ==========================================================================
  //  Ruch jaszczurki
  // ==========================================================================
  const YAW = 0.84, RUN_YAW = 0.52;                 // tak bardzo jest obrócona do widza, gdy stoi i gdy biegnie (rad)
  // Bieg: przy prędkości z gry na jedno uderzenie muzyki przypadają równo cztery kroki. Stopa stoi przez STANCE cyklu i wtedy nie rusza się względem ziemi.
  const SPEED = 4.2 * 60 / 40 * N, STRIDE = SPEED / TEMPO / 2, STANCE = 0.26, REACH = STRIDE * STANCE / 2, TAKEOFF = 0.3;
  const FAST = [125, 212];                         // piksele na sekundę: szybciej nie rusza się żadna dłoń i żadna stopa (stopa w biegu ma 202)
  const TWIRL = 22, TUCK = 4;                      // tak szybko skręca odcinek ogona, a tak szybko cały ogon podnosi się u nasady (radiany na sekundę)
  const GROUND = 4.3;                              // najniżej, gdzie może być środek kwadratu: tyle sięga jego róg
  const FAINT = 1e-3;                              // poza o mniejszym udziale niczego nie zmienia, więc się jej nie liczy
  const SWING = 7;                                 // radiany na sekundę: tak szybko łokieć obiega ramię
  const HOME = [0.6, 4.7];                         // prawa stopa, gdy stoi: x, z
  const AHEAD = 1.6;                               // o tyle stoi bliżej przodu pudełka gry, żeby ogon miał miejsce
  const BACK = 30.5, FRONT = 15.5, ELBOW_FRONT = 13.2, HAND_FRONT = 11.6, HIGH = 1.32;      // granice (piksele, HIGH w klockach): kwadraty za stopami, okulary, łokcie i dłonie przed nimi, szczyt ogona
  const TOP = 35;                                  // tyle miejsca potrzebuje nad ziemią, gdy stoi prosto
  // ogon: kierunek odcinka od zadu do pierwszego kwadratu i siedmiu następnych w stopniach (180 = prosto do tyłu, 90 = w górę)
  // Czubek (ostatnia liczba) celuje w górę albo do przodu: gdyby w biegu odchylał się do tyłu, po drodze przechodziłby przez inne kwadraty.
  const curl = (...list) => list.map((a) => (a - 180) * Math.PI / 180);
  const TAILS = {
    stand: curl(190, 160, 122, 104, 92, 58, 8, -52), run: curl(187, 180, 150, 96, 70, 100, 60, 40), rise: curl(202, 194, 168, 128, 98, 72, 56, 70),
    fall: curl(160, 146, 126, 102, 64, 24, 10, 40), flat: curl(158, 134, 108, 82, 42, -8, -66, -122), dead: curl(8, 42, 128, 170, 183, 183, 182, 180),
    low: curl(196, 182, 156, 112, 66, 16, -30, -80), wall: curl(184, 96, 92, 88, 66, 26, -4, -32),                      // pod sufitem i plecami do ściany
  };
  // Poza to tablica liczb (piksele i radiany). Tułów, głowa, dłonie (prawa i lewa) w układzie stojącego tułowia, a przy HERE = 1 względem ziemi
  // pod stopami; SIDE i LIFT = krok stopy w bok i w górę; LICK = wysunięty język; RAISE = o ile uniosły się okulary.
  const [UP, SHIFT, FWD, LEAN, ROLL, TWIST, TALL, YAWN, NOD, TILT, RX, RY, RZ, LX, LY, LZ, HERE, JAW, LICK, RAISE, SIDE_R, LIFT_R, SIDE_L, LIFT_L, SIZE] =
    Array.from({ length: 25 }, (_, i) => i);
  const ACTS = [["specs", 2], ["tongue", 1.5], ["specs", 2], ["tongue", 1.5]];
  const SPARK = ["#c4ffd2", "#5dff93", "#fff6c8"].map((c) => VX.dye(c)), GLINT = VX.dye("#ffffff"), HOT = ["#ffd27a", "#ff7a2a"].map((c) => VX.dye(c));

  // Ile klocków wolnego miejsca ma za plecami, od środka stóp do ściany; koniec mapy to też ściana. Najwyżej 2.
  // up = o ile uniosła się w tej klatce: lecąc w górę, liczy też to, obok czego będzie za trzy klatki.
  function behind(world, x, y, near, up) {
    const low = world.rows - 1 - Math.floor(y + 0.15), high = world.rows - 1 - Math.floor(y + 0.9 + 3 * Math.max(0, up));
    for (let c = Math.floor(x), i = 0; i < 3; i++, c -= near) {
      if (c < 0 || c >= world.cols || world.block(c, low) || world.block(c, high)) return Math.min(2, near > 0 ? x - c - 1 : c - x);
    }
    return 2;
  }

  VX.add("hero", (env) => {
    const { mesh, mat, dolls: [hero] } = P.troupe(env, [LIZARD], { name: "hero" });
    VX.rig.outline(env, mesh, { thick: 0.6, color: "#120820" });
    const me = new Actor(env, { yaw: YAW, acts: ACTS, moved: settle });
    const halo = VX.halos(env, TAILS.stand.map(() => ({ at: [0, -9, 0], r: 0.34, color: "#35ff80", power: 0, cover: 0, pull: -0.12 }))); halo.mesh.name = "hero halos";
    const arms = ["R", "L"].map((s) => [hero["arm" + s], hero["fore" + s]]), legs = ["R", "L"].map((s) => [hero["leg" + s], hero["foot" + s]]);
    const tail = TAILS.stand.map((_, i) => hero["t" + i]), caps = tail.map((o, i) => ["lit", "out"].map((k) => o.children.find((c) => c.name === `t${i}:${k}`)));
    const bend = tail.map((_, i) => new Spring(3.3 - i * 0.17, 0.6)), gone = new Float64Array(8).fill(9), laid = new Float64Array(8);                   // gone = ile sekund temu zgasł kwadrat
    const squash = new Spring(4.4, 0.36), specsLag = new Spring(3.2, 0.3), chainLag = new Spring(2.8, 0.22), crestLag = new Spring(3.4, 0.24);
    const p = new Float64Array(SIZE), to = new Float64Array(SIZE), world = new THREE.Matrix4(), turn = new THREE.Matrix4(), undo = new THREE.Matrix4(), q = new THREE.Quaternion();
    const [a, d, e, ax, ay, az, size] = Array.from({ length: 7 }, () => new THREE.Vector3()), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const vent = { back: 0.42, up: 0.4 }, head = { ahead: 0.1, up: 1.05 };
    const [kept, bent] = [0, 1].map(() => [0, 1, 2, 3].map(() => new THREE.Vector3()));      // gdzie były dłonie i stopy klatkę temu; w którą stronę zginały się łokcie i jak leżały zawiasy nóg
    let beat = 0, dip = 0, strut = 0, phase = 0, rise = 0, drop = 0, groove = 0, shown = -1, glint = false, fresh = true;
    let lapse = 0, turnC = 1, turnN = 0, lead = 0;                                 // czas klatki, cosinus i sinus obrotu postaci, jej przesunięcie do przodu
    let free = 2, roof = HIGH, lastY = 0, span = 1, tucked = 0;                    // ile klocków jest wolnych nad nią i nad ogonem, wygładzone; o ile ogon jest podniesiony u nasady
    hero.head.rotation.order = "YZX"; hero.tail.rotation.order = "YXZ";

    function settle(x, y) { specsLag.set(y * N); chainLag.set(y * N); crestLag.set(y * N); }

    // Wolne miejsce ubywa tak szybko, jak ona leci w górę, a poza tym powoli: bok platformy, który mija spadając, niczego nie zgniata w jednej klatce.
    function ease(old, now, dt, up) { return fresh ? now : old + clamp(now - old, -6 * dt - Math.max(0, up), 6 * dt + Math.max(0, -up)); }

    // ---------- rytm ----------
    const dipAt = (b) => (0.5 + 0.5 * Math.cos(TAU * b)) ** 1.6;                   // 1 równo z uderzeniem, 0 w połowie drogi do następnego
    const held = (b) => Math.floor(b) + smoothstep(0.5, 1, b - Math.floor(b));     // chwila bezruchu, a potem ruch, który kończy się równo z uderzeniem
    const even = (b) => 0.5 + 0.5 * Math.cos(Math.PI * held(b));                   // 1 na parzystych uderzeniach, 0 na nieparzystych

    // ---------- pozy: każda zmienia te liczby, które ją obchodzą ----------
    // w tańcu liczy się ręka tylna (od strony ogona) i przednia, więc obrócona w lewo tańczy tak samo, tylko w lustrze; z = jak daleko w bok
    const pair = (ax, ay, az, bx, by, bz) => {
      const k = me.s / 2 + 0.5; hands(lerp(bx, ax, k), lerp(by, ay, k), lerp(bz, az, k), lerp(ax, bx, k), lerp(ay, by, k), -lerp(az, bz, k));
    };
    const hands = (rx, ry, rz, lx, ly, lz) => { to[RX] = rx; to[RY] = ry; to[RZ] = rz; to[LX] = lx; to[LY] = ly; to[LZ] = lz; };
    const lay = (w, pose) => { if (w < FAINT) return; to.set(p); pose(); for (let i = 0; i < SIZE; i++) p[i] += (to[i] - p[i]) * w; };
    const stand = () => { to.fill(0); to[TALL] = 1; to[YAWN] = 0.16; hands(3.2, 8, 10.2, 3.2, 8, -10.2); };
    // krok w bok: gdzie jest tułów i stopy na czterech kolejnych uderzeniach; stopa, która się przesuwa, idzie górą
    const SWAY = [2, 3.4, 0, -3.4], LEFT = [3.4, 3.4, 3.4, -3.4], RIGHT = [0, 3.4, -3.6, -3.6];
    const stage = (list) => lerp(list[Math.floor(beat) % 4], list[(Math.floor(beat) + 1) % 4], held(beat) - Math.floor(beat));
    const raised = (list) => list[Math.floor(beat) % 4] === list[(Math.floor(beat) + 1) % 4] ? 0 : 2.6 * Math.sin(Math.PI * (held(beat) - Math.floor(beat)));
    // taniec: osiem uderzeń na każdy krok
    const MOVES = [
      () => {                                                                      // tylna ręka w niebo, potem do przeciwnego biodra; po czterech uderzeniach przednia
        const u = even(beat), b = beat % 8, l = smoothstep(3.4, 4, b) * (1 - smoothstep(7.4, 8, b)), x = lerp(8, 3, u), y = lerp(9.5, 30, u), z = lerp(1, 10.6, u);
        const front = 7 * Math.sin(Math.PI * l);                                   // zmieniając się, ręce mijają się przed brzuchem
        pair(lerp(x, -1.4, l) + front, lerp(y, 10, l), lerp(z, 11, l), lerp(-1.4, x, l) + front, lerp(10, y, l), lerp(11, z - 1.4 * u, l));
        const way = me.s * (l * 2 - 1); to[ROLL] = way * lerp(-0.1, 0.2, u); to[TWIST] = way * lerp(0.24, -0.12, u); to[SHIFT] = way * lerp(1.4, -1.4, u);
        to[NOD] = lerp(-0.1, 0.2, u); to[YAWN] = 0.16 + 0.14 * u;
      },
      () => {                                                                      // krok w bok, dostawić, krok w drugi, dostawić; na dostawienie pstryka palcami
        const u = 1 - even(beat); to[SHIFT] = stage(SWAY); to[SIDE_L] = stage(LEFT); to[SIDE_R] = stage(RIGHT); to[LIFT_L] = raised(LEFT); to[LIFT_R] = raised(RIGHT);
        pair(lerp(3, 5, u), lerp(8.6, 21, u), lerp(14, 12.4, u), lerp(1, 6, u), lerp(8.6, 20, u), lerp(12, 10, u));
        to[ROLL] = to[SHIFT] * -0.024; to[TILT] = to[SHIFT] * 0.034; to[NOD] = -0.1 * u;
      },
      () => {                                                                      // egipski krok: jedna dłoń w górę, druga w dół
        const u = even(beat), front = 9 * Math.sin(Math.PI * u);
        pair(lerp(-0.6, 1, u) + front, lerp(8.4, 27, u), 14 - front * 0.4, lerp(3, -2, u) + front, lerp(27, 9, u), 11.4 - front * 0.2);
        to[YAWN] = 0.16 + me.s * lerp(-0.4, 0.4, u); to[TWIST] = me.s * lerp(-0.12, 0.12, u); to[SHIFT] = me.s * lerp(-1.6, 1.6, u);
      },
      () => {                                                                      // twist: biodra w jedną, ręce w drugą
        const u = Math.cos(Math.PI * beat); hands(7, 12 + 3 * u, 7 + 3 * u, 7, 12 - 3 * u, -7 + 3 * u);
        to[TWIST] = 0.34 * u; to[ROLL] = 0.09 * u; to[YAWN] = 0.16 - 0.3 * u; to[NOD] = -0.06; to[UP] = -1;
      },
      () => {                                                                      // obie dłonie podnoszą sufit
        const u = 1 - dip; pair(0, lerp(21, 29, u), 12, 1, lerp(22, 29.6, u), 9.4);
        to[NOD] = lerp(-0.1, 0.14, u); to[ROLL] = 0.13 * Math.cos(Math.PI * held(beat / 2)); to[JAW] = 0.3 * u;
      },
    ];
    const specsPose = () => {                                                      // palcem poprawia okulary
      const T = me.actT, near = smoothstep(0, 0.36, T) * (1 - smoothstep(1.4, 1.85, T)), push = smoothstep(0.46, 0.62, T) * (1 - smoothstep(0.95, 1.4, T));
      to[RX] = lerp(to[RX], 11, near); to[RY] = lerp(to[RY], 22.6 + push * 1.6, near); to[RZ] = lerp(to[RZ], 3, near);
      to[RAISE] = push * 1.5; to[NOD] = lerp(to[NOD], 0.04 + push * 0.14, near); to[TILT] *= 1 - near;
    };
    const lickPose = () => { const T = me.actT; to[LICK] = pulse(T, 0.12, 0.5) * 0.8 + pulse(T, 0.6, 1.25); to[JAW] = 0.2; to[NOD] = -0.04; };
    const runPose = () => {                                                        // nogi migają, a góra kołysze się spokojnie w takt
      to.fill(0, SIDE_R); to[SHIFT] = 0; to[TALL] = 1; to[UP] = 0.9 * Math.cos(2 * phase * TAU) - 0.6; to[FWD] = -1.4; to[LEAN] = -0.2;
      to[ROLL] = 0.1 * strut; to[TWIST] = 0.2 * strut; to[YAWN] = 0.1; to[NOD] = 0.17 - 0.1 * dip; to[TILT] = -0.1 * strut;
      hands(1 + 7 * strut, 12 + 2.4 * strut, 10.6, 1 - 7 * strut, 12 - 2.4 * strut, -10.6);
    };
    const pushPose = () => { to[LEAN] = -0.16; to[NOD] = -0.02; to[TWIST] = to[ROLL] = 0; hands(9.4, 17, 6.4, 9.4, 17, -6.4); };
    const airPose = () => {                                                        // w górę: pięść w niebo; w dół: ręce szeroko jak skrzydła
      to.fill(0, SIDE_R); to[SHIFT] = 0; const flap = drop * Math.sin(VX.clock.t * 15) * 1.6;
      to[UP] = 0; to[LEAN] = 0.1 * rise - 0.12 * drop; to[NOD] = 0.16 * rise - 0.1 * drop; to[TALL] = 1.03; to[ROLL] = -0.12 * rise; to[TWIST] = 0; to[JAW] = 0.34 * drop;
      hands(lerp(1, 6, rise), lerp(18.6 + flap, 28.6, rise), lerp(15.4, 9.6, rise), lerp(1, -4, rise), lerp(18.6 + flap, 9.6, rise), lerp(-15.4, -11, rise));
    };
    const tuckPose = () => { hands(5.4, 12, 9, 5.4, 12, -9); to[NOD] = -0.08; to[ROLL] = 0; };                      // tuż pod sufitem
    const flatPose = () => {                                                       // pada na brzuch (pierwsza klatka łagodniej), broda na dłoniach, nogi wymachują w takt
      const puff = pulse(me.kickT, 0, 0.32); to.fill(0, SIDE_R); to[SHIFT] = 0; hands(6, 4.4, 5.4, 6, 4.4, -5.4); to[HERE] = 1;
      to[UP] = 0.4 + puff * 2.4; to[FWD] = -10; to[LEAN] = -1.32 - puff * 0.16; to[ROLL] = to[TWIST] = 0; to[TALL] = 1;
      to[NOD] = 0.06 - 0.1 * dip + puff * 0.2; to[TILT] = 0.12 * Math.cos(Math.PI * beat); to[YAWN] = 0.36;
    };
    const ouchPose = () => { to[LEAN] = 0.3; to[NOD] = 0.16; to[JAW] = 0.6; to[ROLL] = to[TWIST] = 0; hands(3, 25, 12.6, 3, 25, -12.6); };
    const joyPose = () => { to[JAW] = 0.4; to[NOD] = 0.14; to[ROLL] = 0.12 * strut; hands(2, 28.6, 10.6, 2, 28.6, -10.6); };
    const deadPose = () => { to[HERE] = 0; to[NOD] = 0; to[TILT] = 0; to[TWIST] = to[ROLL] = 0; to[JAW] = 0.4; to[LICK] = 0.7; hands(7.6, 12, 3, -4.4, 20, -13); };

    // ---------- ręce i nogi ----------
    // dłoń ani stopa nie przeskakuje do nowej pozy: w każdej klatce przesuwa się najwyżej o kawałek, a tuż po trafieniu, gdy rusza się też cały tułów, o mniejszy
    function follow(i, v) {
      const old = kept[i], far = v.distanceTo(old), most = FAST[i >> 1] * lapse * (me.dead || me.hurtT < 0.1 ? 0.55 : 1); if (!fresh && far > most) v.sub(old).multiplyScalar(most / far).add(old);
      return old.copy(v);
    }
    // e = w którą stronę, prostopadle do kości d, ma się zginać staw; obraca się dookoła kości powoli, od poprzedniej strony (o), i nigdy nie przeskakuje na drugą
    function swivel(o) {
      o.addScaledVector(d, -o.dot(d));
      if (!fresh && o.lengthSq() > 1e-4) {
        o.normalize(); az.crossVectors(d, o); const k = clamp(Math.atan2(az.dot(e), o.dot(e)), -SWING * lapse, SWING * lapse); e.copy(o).multiplyScalar(Math.cos(k)).addScaledVector(az, Math.sin(k));
      }
      o.copy(e);
    }
    // kość, która zwisa wzdłuż −y, pokazuje w stronę dir, a zawias stawu leży wzdłuż hinge; tak liczona nie przekręca się nagle wokół własnej osi
    function aim(o, dir, hinge) { o.quaternion.setFromRotationMatrix(turn.makeBasis(ax.crossVectors(hinge, dir), ay.copy(dir).negate(), hinge)); }
    // punkt w układzie tułowia nie wystaje przed pudełko gry dalej niż na most pikseli; mówi, czy trzeba go było cofnąć
    function within(v, most) {
      ax.copy(v).applyMatrix4(hero.body.matrix); const over = (ax.x * turnC + ax.z * turnN + lead) * me.near - most; if (over <= 0) return false;
      ax.x -= over * me.near * turnC; ax.z -= over * me.near * turnN; v.copy(ax).applyMatrix4(undo); return true;
    }
    // ramię od barku przez łokieć do dłoni; łokieć zgina się jak u człowieka: zwieszona ręka w tył, wyciągnięta w dół, i zawsze trochę na zewnątrz
    function reach(i, x, y, z) {
      const side = i ? -1 : 1, [arm, fore] = arms[i]; a.set(SHOULDER[0] - BODY[0], SHOULDER[1] - BODY[1], SHOULDER[2] * side); d.set(x - BODY[0], y - BODY[1], z);
      if (p[HERE] > 0) d.lerp(e.set(x, y, z).applyMatrix4(undo), p[HERE]);
      follow(i, d); within(d, HAND_FRONT); d.sub(a); const far = clamp(d.length(), 3, UPPER + FORE - 0.2); d.normalize();
      e.set(d.y - 0.35 * Math.abs(d.z), -d.x - 0.25 * Math.abs(d.z), side * 0.4); e.addScaledVector(d, -e.dot(d)).normalize();
      swivel(bent[i]); az.crossVectors(e, d);
      const along = (UPPER * UPPER + far * far - FORE * FORE) / (2 * far), out = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
      e.multiplyScalar(out).addScaledVector(d, along).add(a); const moved = within(e, ELBOW_FRONT); arm.position.copy(a); fore.position.copy(e);
      e.sub(a); arm.scale.y = e.length() / UPPER; if (moved) az.crossVectors(e, d).normalize();             // e = łokieć względem barku; cofnięty skraca ramię
      aim(arm, a.copy(e).normalize(), az); aim(fore, d.multiplyScalar(far).sub(e).normalize(), az);
    }
    // stopa w (x, y, z), palcami w górę o tilt i w bok o out, a noga sięga do niej z biodra; pochylona nie wbija się w ziemię
    function plant(i, x, y, z, tilt, out) {
      const [leg, foot] = legs[i]; follow(i + 2, foot.position.set(x, y, z));
      foot.position.y += tilt < 0 ? Math.sin(-tilt) * 5 : Math.sin(tilt) * 2.8; foot.rotation.set(0, out, tilt);
      a.set(HIP[0] - BODY[0], HIP[1] - BODY[1], i ? -HIP[2] : HIP[2]).applyMatrix4(hero.body.matrix); d.set(-0.6, 2, 0).applyEuler(foot.rotation).add(foot.position).sub(a);
      const far = Math.max(1, d.length()); leg.position.copy(a); leg.scale.y = far / 6.4; d.divideScalar(far); e.set(0, 0, 1).addScaledVector(d, -d.z).normalize(); swivel(bent[i + 2]); aim(leg, d, e);
    }

    function update(dt) {
      const t = VX.clock.t, { world: game } = env, h = game.hero, { body } = hero;
      beat = t * TEMPO; dip = dipAt(beat); strut = Math.cos(Math.PI * beat);
      me.yaw = approach(me.yaw, game.dead ? 0.1 : me.moving || me.pushing || me.crouch ? RUN_YAW : YAW, me.crouch ? 16 : 7, dt); me.step(dt); me.place(hero.root); me.light(mat);
      const { near, side, s, spin, dead, fall, hurtT, joyT, idleT, moving, flip } = me, c = Math.cos(me.angle), n = Math.sin(me.angle), live = 1 - flip;
      hero.root.rotation.y = me.angle; turnC = c; turnN = n; lead = s * AHEAD * (1 - me.walk); hero.root.position.x += lead * PX; hero.root.position.z = -0.13 * flip; lapse = dt;
      rise = approach(rise, Math.max(0, -fall), 18, dt); drop = approach(drop, Math.max(0, fall), 18, dt);
      if (me.started) phase = TAKEOFF;
      phase = (phase + Math.abs(me.dx) * N / STRIDE + me.push * dt * 1.5) % 1;
      if (me.turned && me.ground) squash.v -= 2;
      groove = approach(groove, idleT > 0.3 ? 1 : 0, idleT > 0.3 ? 5 : dead ? 6 : 14, dt);
      const { x: hx, y: hy } = env.hero, up = hy - lastY; lastY = hy;
      free = ease(free, Math.min(room(game, hy, hx - 0.34, hx + 0.34, 0.9), 2), dt, up); const tight = clamp((1.5 - free) / 0.5, 0, 1) * (1 - me.duck);
      const ouch = smoothstep(0, 0.12, hurtT) * (1 - smoothstep(0.3, 0.55, hurtT)), joy = smoothstep(0, 0.1, joyT) * (1 - smoothstep(0.85, 1.1, joyT));
      const hop = pulse(joyT, 0, 0.3) + pulse(joyT, 0.3, 0.56) * 0.7;

      // ---------- poza ----------
      lay(1, stand);
      const move = Math.floor(beat / 8), into = smoothstep(0, 0.8, beat - move * 8);
      lay(groove * (1 - into), MOVES[(move + MOVES.length - 1) % MOVES.length]); lay(groove * into, MOVES[move % MOVES.length]);
      p[UP] += groove * (4 * into * (1 - into) - dip * 2.2); p[TALL] -= groove * dip * 0.05;
      if (me.act > 0) lay(me.act, me.doing === "specs" ? specsPose : lickPose);
      lay(me.walk, runPose); lay(me.push, pushPose); lay(me.air, airPose); lay(tight, tuckPose); lay(me.duck * (0.8 + 0.2 * me.duck), flatPose); lay(ouch, ouchPose); lay(joy, joyPose); lay(flip, deadPose);

      // ---------- tułów i głowa ----------
      squash.to(0, dt);
      const cut = Math.max(0, TOP - free * N) * (1 - me.duck) * live, short = Math.min(5, cut);                                 // o tyle musi być niższa: trochę ugina nogi, a resztę się kurczy
      const tall = clamp(p[TALL] + squash.x, 0.72, 1.22) * (1 - Math.max(0, cut - 5) / 28), wide = 1 / Math.sqrt(tall);
      const stood = BODY[1] + p[UP] - short + (tall - 1) * 3 + hop * 6 + spin * me.walk;
      body.position.set(BODY[0] + p[FWD] * live - 6 * flip + p[SHIFT] * c, lerp(stood, 8.6 * tall, flip), p[SHIFT] * n);
      body.rotation.set(p[ROLL], p[TWIST], lerp(p[LEAN], Math.PI / 2, flip)); body.scale.set(wide, tall, wide); body.updateMatrix(); undo.copy(body.matrix).invert();
      const y = env.hero.y * N + body.position.y; specsLag.to(y, dt); chainLag.to(y, dt); crestLag.to(y, dt);
      hero.head.position.set(NECK[0] - BODY[0], NECK[1] - BODY[1] - tight * 1.4, 0);
      hero.head.rotation.set(p[TILT], -p[YAWN] * s + near * spin * 0.4 - flip * near * 1.25, p[NOD] + curb(squash.x * -0.6, 0.2));
      // leżąc na brzuchu trzyma głowę prosto względem ziemi
      if (me.duck) hero.head.quaternion.slerp(q.copy(body.quaternion).invert().multiply(hero.head.quaternion), me.duck);
      hero.head.updateMatrix();
      world.multiplyMatrices(body.matrix, hero.head.matrix); let over = 0;         // rogi okularów i pyska nie wychodzą przed pudełko gry: tułów cofa się, a stopy stoją
      for (let i = 0; i < 4; i++) {
        e.set(i < 2 ? 10 : 12.2, i < 2 ? 10.6 : 4, (i % 2 ? 1 : -1) * (i < 2 ? 9.4 : 6.8)).applyMatrix4(world); over = Math.max(over, (e.x * c + e.z * n + lead) * near - FRONT);
      }
      if (over > 0) { over *= near * live; body.position.x -= over * c; body.position.z -= over * n; body.updateMatrix(); undo.copy(body.matrix).invert(); }
      hero.jaw.rotation.z = -p[JAW]; hero.show("tongue", p[LICK] > 0.03);
      if (p[LICK] > 0.03) { hero.tongue.scale.set(p[LICK], 1, 1); hero.tongue.rotation.z = p[JAW] * 0.8 + 0.25 * p[LICK]; }
      hero.crest.rotation.z = curb(crestLag.lag * 0.035, 0.3) + me.walk * 0.16 + tight * 0.3;
      hero.chain.rotation.z = curb(chainLag.lag * 0.05, 0.5) - Math.min(0, p[LEAN]) * live * 0.8;
      reach(0, p[RX], p[RY], p[RZ]); reach(1, p[LX], p[LY], p[LZ]);

      // ---------- okulary: siedzą na nosie, po trafieniu wylatują w górę, po śmierci stoją obok ----------
      const u = clamp(hurtT / 0.6, 0, 1), jump = 9.5 * Math.sin(Math.PI * u) ** 2 * live, { specs } = hero;
      world.multiplyMatrices(body.matrix, hero.head.matrix); world.decompose(a, specs.quaternion, size);
      specs.position.set(SPECS[0] - NECK[0], SPECS[1] - NECK[1] + p[RAISE] + jump + curb(Math.max(0, specsLag.lag) * 0.12, 1.4), 0).applyMatrix4(world); specs.scale.copy(size);
      specs.quaternion.multiply(q.setFromAxisAngle(Z, jump * 0.05 + p[RAISE] * 0.06));
      if (flip) {
        specs.position.lerp(d.set(15, 3.2, near * 2.5), flip); specs.position.y += 12 * Math.sin(Math.PI * flip);
        specs.quaternion.slerp(q.setFromAxisAngle(Y, -(Math.PI / 2 + me.angle) + near * 0.3), flip);
      }
      hero.look("eyes", dead && flip > 0.3 ? "ko" : jump > 0.8 || dead ? "wide" : "");
      // gwiazdki po trafieniu krążą nad głową, także nad leżącą
      hero.head.getWorldPosition(a); head.ahead = (a.x - env.hero.x) * near; head.up = a.y - env.hero.y + lerp(0.5, 0.42, flip);

      // ---------- nogi ----------
      const way = h.vx * near < 0 ? -near : side, gait = Math.max(me.walk, me.push * 0.6), air = me.air;
      for (let i = 0; i < 2; i++) {
        const z = i ? -1 : 1, r = (phase + i * 0.5) % 1; let ahead, lift = 0, tilt = 0;
        if (r < STANCE) ahead = REACH * (1 - 2 * r / STANCE);
        else {
          const v = (r - STANCE) / (1 - STANCE), high = Math.sin(Math.PI * v);
          ahead = REACH * (smoothstep(0, 1, v) * 2 - 1) - Math.sin(TAU * v) * 2; lift = high * 5; tilt = -high * 1.1 * (1 - v) + 0.5 * high * v;
        }
        const step = ahead * gait * way + p[i ? SIDE_L : SIDE_R];
        const shuffle = spin * Math.max(0, Math.sin(side * 4 + i * 3)) * 2 + (moving ? 0 : 5 * me.walk * (1 - me.walk) * (i ? 1 : 0.4)) + groove * 6 * into * (1 - into);
        let x = HOME[0] - 1.7 * gait * way * c + step * c, fy = lift * gait + shuffle + p[i ? LIFT_L : LIFT_R] + hop * 5, fz = HOME[1] * z + step * n; tilt *= gait;
        if (air > FAINT) {
          x = lerp(x, lerp(1, i ? 4.4 : -3, rise), air); fy = lerp(fy, i ? 1 + 3.4 * rise : 0.4, air); fz = lerp(fz, z * lerp(7, 5, rise), air); tilt = lerp(tilt, -0.5 * rise + 0.3 * drop, air);
        }
        if (me.duck > FAINT) {                                                     // leżąc wymachuje nogami w takt
          const kick = dipAt(beat / 2 + i * 0.5);
          x = lerp(x, -18 + kick * 2, me.duck); fy = lerp(fy, 3 + kick * 7, me.duck); fz = lerp(fz, z * 4.2, me.duck); tilt = lerp(tilt, -1.3 - kick * 1.2, me.duck);
        }
        if (flip > 0) {                                                            // na plecach dwa razy drgną jej nogi
          const jerk = pulse(me.deadT, FLIP + 0.15, FLIP + 0.32) + pulse(me.deadT, FLIP + 0.42, FLIP + 0.56) * 0.6;
          x = lerp(x, 4 + i * 2, flip); fy = lerp(fy, 9 + i * 1.6 + Math.sin(t * 34 + i * 2) * jerk * 1.6, flip); fz = lerp(fz, z * 5.4, flip); tilt = lerp(tilt, 1.2, flip);
        }
        plant(i, x, fy, fz, tilt, lerp(-0.2 * z, s * me.yaw * 0.8, gait) * live);
      }

      // ---------- ogon ----------
      hero.tail.position.set(RUMP[0] - BODY[0], RUMP[1] - BODY[1], 0).applyMatrix4(body.matrix); hero.tail.rotation.x = near * flip * flip * Math.PI / 2; hero.tail.rotation.y = s * me.yaw;
      const t0 = hx - near * 0.35, t1 = hx - near * span, gap = room(game, hy, Math.min(t0, t1), Math.max(t0, t1), 0.2);      // miejsce nad ogonem, tak długim jak klatkę temu
      const wall = 1 - smoothstep(0.7, 1.15, behind(game, hx, hy, near, up)), low = clamp((1.6 - gap) / 0.5, 0, 1);
      roof = ease(roof, Math.min(gap, HIGH - 0.07 * me.duck, 0.9 + (gap - 0.9) * 0.42), dt, up);      // zaczyna go chować, zanim doleci do sufitu
      for (let i = 0; i < 8; i++) {
        let want = TAILS.stand[i] + (0.05 + 0.05 * groove) * Math.sin(Math.PI * beat - i * 0.6) * (i + 1) / 5;
        if (me.walk > FAINT) want = lerp(want, TAILS.run[i] + (0.07 + 0.02 * i) * Math.sin(TAU * beat - i * 0.9), me.walk);
        if (air > FAINT) want = lerp(want, lerp(TAILS.fall[i] + 0.14 * Math.sin(t * 9 - i * 0.5), TAILS.rise[i], clamp(0.5 - fall, 0, 1)), air);
        if (ouch > 0) want = lerp(want, TAILS.run[i], ouch);                       // trafiona: ogon odlatuje w tył, z dala od głowy i okularów, i widać, który kwadrat gaśnie
        if (wall > 0) want = lerp(want, TAILS.wall[i] + 0.03 * strut * i / 4, wall);
        if (low > 0) want = lerp(want, TAILS.low[i], low);
        if (me.duck > FAINT) want = lerp(want, TAILS.flat[i] + 0.06 * strut, me.duck);
        if (flip > 0) want = lerp(want, TAILS.dead[i], flip);
        bend[i].to(want, dt * (1 + me.duck));                                      // pada szybko, więc i ogon zwija się szybciej
      }
      // gdyby kwadrat miał wyjść za pudełko gry albo wbić się w ziemię, cały ogon podnosi się u nasady; odcinek, który trafia na sufit, kładzie się
      // wzdłuż niego do przodu, bo z tyłu są już poprzednie kwadraty (chyba że sam wyraźnie celuje w tył)
      const base = hero.tail.position, lid = (hy - hero.root.position.y + roof) * N - 4 + flip * 99, rear = BACK - 1.3 * joy;      // z radości kwadraty puchną, więc trzyma je bliżej
      const start = (hx - hero.root.position.x) * near * N - (base.x * c + base.z * n) * near; let far = start, high = base.y, tuck = 0, last = 0;
      for (let i = 0; i < 8; i++) {
        const l = i ? STEP : ROOT; far += Math.cos(bend[i].x) * l; high -= Math.sin(bend[i].x) * l;
        tuck = Math.max(tuck, (far - rear) / Math.max(8, high - base.y), i < 3 ? (GROUND - high) / 12 : 0);
      }
      tuck = Math.min(0.6, tuck) * live; tucked = fresh ? tuck : tucked + clamp(tuck - tucked, -TUCK * dt, TUCK * dt);
      high = base.y; far = start; span = 0.4; let peak = 0, deep = 99, back = 0;
      for (let i = 0; i < 8; i++) {
        const l = i ? STEP : ROOT; let now = bend[i].x - tucked;
        if (high - Math.sin(now) * l > lid) { const flat = Math.asin(clamp((high - lid) / l, -1, 1)); now = Math.cos(now) < 0.3 ? -Math.PI - flat : flat; }
        // odcinek skręca najwyżej o TWIRL na sekundę, a gdy zmienia stronę, przechodzi dołem, bo nad nim nie ma miejsca
        const old = laid[i], under = Math.cos(old) > 0 ? 1 : -1, most = TWIRL * dt * (1 + (gap < HIGH ? 1 : 0) + (me.crouch ? 1 : 0)); let turn = Math.atan2(Math.sin(now - old), Math.cos(now - old));      // prawdziwy sufit nie poczeka
        if (Math.abs(turn) > 2 && turn * under < 0) turn += under * TAU;
        laid[i] = now = fresh ? now : old + clamp(turn, -most, most);
        far += Math.cos(now) * l; high -= Math.sin(now) * l; span = Math.max(span, (far + 3) * PX); (i ? tail[i - 1] : hero.tail).rotation.z = now - last; last = now;
        peak = Math.max(peak, high); deep = Math.min(deep, high); back = Math.max(back, far);
      }
      // czego odcinki nie zdążyły jeszcze wykręcić, w tym cały ogon od razu ustępuje u nasady: w dół spod sufitu, ale nie w ziemię, i w jej stronę
      const ground = GROUND - 9 * air, pull = Math.max(0, back - rear) * near * live;               // w powietrzu ma też miejsce pod stopami
      base.x += pull * c; base.y += Math.max(ground - deep, Math.min(0, lid - peak)) * live; base.z += pull * n;
      tail[7].rotation.z = tail[6].rotation.z / 2;
      // kwadraty: ile żyć, tyle świeci; ten, który właśnie zgasł, na chwilę puchnie, a z radości biegnie po ogonie fala
      const life = dead ? 0 : Math.ceil(8 * game.life / game.maxLife);
      if (life !== shown) for (let i = 0; i < 8; i++) hero.look("t" + i, i < life ? "lit" : "out");
      shown = life; fresh = false;
      for (let i = 0; i < 8; i++) {
        gone[i] += dt; const on = i < life, beatUp = 1 + 0.07 * dip + 0.3 * joy * pulse((joyT * 3 - i * 0.12) % 1, 0, 0.4);
        caps[i][on ? 0 : 1].scale.setScalar(on ? beatUp : 1 + 0.35 * pulse(gone[i], 0, 0.3));
        tail[i].getWorldPosition(a); halo.move(i, a.x, a.y, a.z); halo.power(i, on ? 0.42 : 0);
      }
    }

    return {
      vent, head, update,
      reset() {
        if (me.reset()) {
          phase = groove = rise = drop = 0; fresh = true; me.yaw = YAW; squash.set(0); gone.fill(9); me.light(mat);
          const { x, y } = env.hero, cramped = behind(env.world, x, y, me.near, 0) < 0.9; TAILS[cramped ? "wall" : "stand"].forEach((v, i) => bend[i].set(v));
        }
        shown = -1; glint = false;
      },
      on(type, data) {
        me.on(type, data);
        if (type === "land") squash.v -= clamp((data && data.vy || 0) / 12, 0.2, 1) * 4.4;
        if (type === "jump") squash.v += 2;
        if (type !== "hurt" || data && data.usedDiamond) return;
        const i = clamp(Math.ceil(8 * env.world.life / env.world.maxLife), 0, 7), { spawn } = env.parts.fx; gone[i] = 0; tail[i].getWorldPosition(a);
        for (let k = 0; k < 9; k++) {                                              // kwadrat gaśnie w iskrach
          const w = k * 2.4, up = 0.07 + 0.05 * hash(k, 1);
          spawn(VX.bits.CRUMB, a.x, a.y, a.z + 0.1, Math.cos(w) * 0.05, up, Math.sin(w) * 0.04, 0.05 + 0.04 * hash(k, 2), 26 + 16 * hash(k, 3), SPARK[k % 3], 1);
        }
      },
      tick() {                                                                     // błysk na szkle, gdy okulary wracają na miejsce
        const on = me.act > 0.5 && me.doing === "specs" && me.actT > 0.66 && me.actT < 1; if (on === glint) return; glint = on; if (!on) return;
        a.set(1.4, 3, me.near * 7).applyMatrix4(hero.specs.matrixWorld); env.parts.fx.spawn(VX.bits.TWINK, a.x, a.y, a.z + 0.06, 0, 0.004, 0, 0.08, 26, GLINT, 1);
      },
    };
  }, "disco");

  // ==========================================================================
  //  Lasery i głośniki: ruch
  // ==========================================================================
  // Laser odlicza jak zasady: faza rośnie o 1 co krok gry, wiązka świeci od 0 do 55 na każde 100. Gdy zgaśnie, głowica zwiesza się na bok;
  // od WAKE wraca na miejsce, soczewka żarzy się coraz mocniej, a tam, gdzie zaraz będzie wiązka, pali się przerywana kreska i znak na ziemi.
  const PERIOD = 100, ON = 55, WAKE = 80, DROOP = 0.62;
  const LOOK = (phase, on) => on ? "hot" : phase >= WAKE ? "warm" : "cold", COUNT = (phase, on) => on || phase >= WAKE ? "all" : phase >= 72 ? "two" : phase >= 64 ? "one" : "none";
  // gdzie w kolumnie lasera jest pierwszy klocek pod nim, w jednostkach świata: to samo co laserBeamBottom() w grze
  const under = (world, c, row) => { let r = row; while (r < world.rows && !world.block(c, r)) r++; return world.rows - r; };

  // Wszystkie wiązki w jednej siatce: przód wiązki, boki i wierzch, blask dookoła i plama na ziemi. Przód jest dokładnie prostokątem z zasad.
  // who = numer lasera, kind = która to ściana, at = miejsce na niej w klockach (x od osi, y od ziemi, z).
  function beams(env, list) {
    const pos = [], at = [], who = [], index = [], state = list.map(() => new THREE.Vector2());
    list.forEach(({ x, top, low, deep }, i) => {
      const h = top - low, w = 0.15, wall = (kind, corners) => {
        const n = pos.length / 3; index.push(n, n + 1, n + 2, n, n + 2, n + 3);
        for (const [a, b, c] of corners) { pos.push(x + a, low + b, c); at.push(a, b, c, h); who.push(i, kind); }
      };
      wall(3, [[-0.62, 0, -w], [0.62, 0, -w], [0.62, h, -w], [-0.62, h, -w]]);
      wall(4, [[-0.48, 0.034, 0.47], [0.48, 0.034, 0.47], [0.48, 0.034, deep - 0.3], [-0.48, 0.034, deep - 0.3]]);
      wall(1, [[-w, 0, deep], [-w, 0, w], [-w, h, w], [-w, h, deep]]); wall(1, [[w, 0, w], [w, 0, deep], [w, h, deep], [w, h, w]]);
      wall(2, [[-w, h, w], [w, h, w], [w, h, deep], [-w, h, deep]]);
      wall(0, [[-w, 0, w], [w, 0, w], [w, h, w], [-w, h, w]]);
    });
    const g = env.own(new THREE.BufferGeometry()), put = (name, list, n) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), n));
    put("position", pos, 3); put("at", at, 4); put("who", who, 2); g.setIndex(index);
    const mat = env.own(new THREE.ShaderMaterial({
      transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: VX.tex.uniforms.uTime, uState: { value: state } },
      vertexShader: `
attribute vec4 at;
attribute vec2 who;
uniform vec2 uState[ ${list.length} ];
varying vec4 vAt;
varying float vKind, vWho;
varying vec2 vState;                                               // x = wiązka świeci, y = jak bardzo ostrzega
void main() {
  vAt = at; vKind = who.y; vWho = who.x; vState = uState[ int( who.x + 0.5 ) ];
  gl_Position = vState.x + vState.y > 0.0 ? projectionMatrix * modelViewMatrix * vec4( position, 1.0 ) : vec4( 0.0, 0.0, 2.0, 1.0 );
}`,
      fragmentShader: `
uniform float uTime;
varying vec4 vAt;
varying float vKind, vWho;
varying vec2 vState;
const vec3 CORE = vec3( 1.0, 0.95, 0.78 ), GOLD = vec3( 1.0, 0.72, 0.28 ), FIRE = vec3( 1.0, 0.38, 0.1 ), BLOOD = vec3( 0.93, 0.14, 0.07 ), INK = vec3( 0.07, 0.03, 0.12 );
float grid( vec2 p ) { vec2 a = mod( p, 2.0 ), b = mod( floor( p / 2.0 ), 2.0 ); return ( abs( a.x - a.y ) * 2.0 + a.y ) / 4.0 + ( abs( b.x - b.y ) * 2.0 + b.y ) / 16.0 + 0.03; }
float chance( float n ) { return fract( sin( n * 12.9898 + vWho * 3.7 ) * 43758.5453 ); }
// ostrzeżenie, w pikselach. Kreska: 1 = światło, 2 = ciemny brzeg, dzięki któremu widać ją też na jasnym tle; side = w bok od osi, run = wzdłuż niej.
int dash( float side, float run ) { return side < 2.0 && run > 0.5 && run < 10.5 ? 1 : side < 3.0 && run < 11.5 ? 2 : 0; }
// Znak na ziemi: 1 = namalowana ramka, od razu cała, 2 = koło, które rośnie w niej aż do strzału; edge, r = odległość od środka po kratce i po prostej.
int mark( float edge, float r, float warn ) { return edge > 10.0 && edge < 12.0 ? 1 : r < 10.0 * warn ? 2 : 0; }
void main() {
  vec4 color = vec4( 0.0 ); float on = vState.x, warn = vState.y; int kind = int( vKind + 0.5 );
  vec2 p = floor( vAt.xy * 32.0 ); float side = floor( abs( vAt.x ) * 32.0 );            // piksele tekstury: w bok od osi i w górę od ziemi
  float flow = chance( floor( ( vAt.y + uTime * 3.0 ) * 8.0 ) );                          // światło spływa po wiązce
  if ( kind == 0 ) {
    float d = side + ( flow > 0.72 ? -1.0 : flow < 0.2 ? 1.0 : 0.0 );
    if ( on > 0.0 ) color = d < 1.5 ? vec4( CORE, 1.0 ) : d < 2.5 ? vec4( GOLD, 0.96 ) : side < 4.0 ? vec4( FIRE, 0.92 ) : vec4( BLOOD, 0.86 );
    else {
      float run = mod( p.y + floor( uTime * 30.0 ), 16.0 ); int lit = dash( side, run );       // kreska spływa ku ziemi
      color = lit == 1 ? vec4( FIRE, 0.7 + 0.3 * warn ) : lit == 2 ? vec4( INK, 0.6 ) : color;
    }
  } else if ( on > 0.0 ) {
    if ( kind == 1 ) color = vec4( BLOOD, 0.8 );
    else if ( kind == 2 ) color = side < 2.0 ? vec4( GOLD, 0.9 ) : vec4( FIRE, 0.85 );
    else if ( kind == 3 ) {                                                               // blask: stopnie, a między nimi drobna krata
      float l = clamp( 1.0 - ( abs( vAt.x ) - 0.15 ) / 0.46, 0.0, 1.0 ); l = floor( l * l * 4.2 + grid( floor( vAt.xy * 16.0 ) ) ) / 10.0;
      if ( l <= 0.0 ) discard;
      gl_FragColor = vec4( vec3( 1.0, 0.26, 0.1 ) * l, l * 0.25 ); return;
    } else {
      vec2 q = ( floor( vAt.xz * 32.0 ) + 0.5 ) / 32.0; float d = length( vec2( q.x, max( abs( q.y ) - 0.05, 0.0 ) ) ) + ( grid( floor( vAt.xz * 32.0 ) ) - 0.5 ) * 0.05;
      color = d < 0.2 ? vec4( CORE, 0.95 ) : d < 0.27 ? vec4( GOLD, 0.9 ) : d < 0.35 ? vec4( FIRE, 0.7 ) : d < 0.45 ? vec4( BLOOD, 0.4 ) : vec4( 0.0 );
    }
  } else if ( kind == 4 ) {
    vec2 q = abs( floor( vAt.xz * 32.0 ) + 0.5 ); int lit = mark( max( q.x, q.y ), length( q ), warn );
    color = lit == 1 ? vec4( FIRE, 0.7 + 0.3 * warn ) : lit == 2 ? vec4( FIRE, 0.55 ) : color;
  }
  if ( color.a <= 0.0 ) discard;
  gl_FragColor = vec4( color.rgb * color.a, color.a );
}`,
    }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = "foes beams"; mesh.frustumCulled = false; mesh.renderOrder = 4; env.scene.add(mesh);
    return state;
  }

  VX.add("foes", (env) => {
    const { world } = env, spots = world.foes.map((f) => {                         // low = na jakiej wysokości kończy się wiązka
      const c = Math.round(world.x(f.x)), row = Math.round(f.y / 40), foot = world.y(f.y) - 1; return { laser: f.kind === "laser", c, foot, low: under(world, c, row) };
    });
    const casts = spots.map(({ laser: beam, foot, low }) => beam ? laser(foot > world.floor + 0.5 ? hang(foot) : stand, foot - low) : speaker(foot > world.floor + 4 ? HUNG(foot) : TRIPOD));
    // przezroczyste piksele obrazków (rogi kółek, tło uśmiechu) wycina się tu ręcznie: w pełnych skórach przezroczystość znaczy świecenie, od 1 do 0.5
    const cut = (s) => { s.fragmentShader = VX.swap(s.fragmentShader, "#include <alphatest_fragment>", "if ( diffuseColor.a < 0.3 ) discard;"); };
    const { dolls } = P.troupe(env, casts, { name: "foes", mat: VX.rig.material(env, { key: "disco foes", extra: cut }) });
    const lasers = spots.flatMap((s, i) => s.laser ? [i] : []), cats = spots.flatMap((s, i) => s.laser ? [] : [i]);
    spots.forEach((s, i) => {
      const { root, box } = dolls[i]; root.position.set(s.c + 0.5, s.foot, s.laser ? 0 : -PX);      // o piksel dalej: rozpędzony stożek nie wystaje na jej ścieżkę
      if (s.laser) return;
      s.way = s.c < world.cols / 2 ? 1 : -1; s.high = s.foot > world.floor + 4;      // ściany są za nim, a przed nim cała sala
      root.position.x += s.high ? 0 : s.way > 0 ? 0.25 : -0.6; box.position.y -= s.high ? 10 : 8; box.rotation.order = "YXZ";
    });
    // nisko nad ziemią głowica stoi za ścieżką, więc i wiązka sięga aż pod nią
    const state = beams(env, lasers.map((i) => { const { c, foot, low } = spots[i]; return { x: c + 0.5, top: foot + 0.65, low, deep: foot > world.floor + 0.5 ? -0.15 : -0.8 }; }));
    const halo = VX.halos(env, lasers.flatMap((i) => {                             // po dwie poświaty: przy soczewce i na ziemi
      const { c, foot, low } = spots[i], x = c + 0.5, weak = { power: 0, cover: 0, pull: 0 };
      return [{ at: [x, foot + 0.66, -0.4], r: 0.5, color: "#ff6a2a", ...weak }, { at: [x, low + 0.08, 0.2], r: 0.62, color: "#ff5424", ...weak }];
    }));
    halo.mesh.name = "foes halos";
    let steps = 0;

    return {
      dolls,
      update() {
        const t = VX.clock.t, beat = t * TEMPO, part = beat - Math.floor(beat), pump = part < 0.1 ? part * 10 : Math.exp(-4.5 * (part - 0.1));      // szybko w przód, wolno z powrotem
        const { foes } = world, { x: hx, y: hy } = env.hero;
        for (let k = 0; k < lasers.length; k++) {
          const i = lasers[k], f = foes[i], doll = dolls[i], now = f.phase % PERIOD, p = f.phase ? now - 1 + env.step : now, way = i % 2 ? 1 : -1;
          const droop = smoothstep(ON + 3, 72, p) * (1 - smoothstep(WAKE - 4, WAKE + 8, p)), warn = f.on ? 0 : smoothstep(WAKE - 1, PERIOD - 3, p);
          const cool = f.on ? 0 : 1 - smoothstep(ON, ON + 12, p);
          doll.can.rotation.z = way * (DROOP * droop - 0.07 * pulse(p, WAKE + 6, WAKE + 15)); doll.can.position.y = PIVOT[1] + 1.4 * pulse(p, 0, 8) * (f.on ? 1 : 0);
          doll.look("glass", LOOK(now, f.on)); doll.look("lamps", COUNT(now, f.on));
          state[k].set(f.on ? 1 : 0, now >= WAKE && !f.on ? 0.15 + 0.85 * warn : 0);
          halo.power(k * 2, f.on ? 0.8 : 0.55 * warn + 0.3 * cool); halo.power(k * 2 + 1, f.on ? 0.6 : 0.16 * warn);
        }
        for (let k = 0; k < cats.length; k++) {
          const i = cats[k], s = spots[i], doll = dolls[i], { root, box, cone, pupils, earL, earR } = doll;
          const dx = hx - root.position.x, dy = hy - 0.6 - root.position.y, far = Math.max(1, Math.hypot(dx, dy));
          box.rotation.set(s.high ? 0.2 : 0.04, s.way * (s.high ? 0.3 : 0.2), 0.02 * Math.sin(Math.PI * beat + k)); box.scale.set(1 + 0.012 * pump, 1 + 0.02 * pump, 1);
          cone.scale.set(1 + 0.07 * pump, 1 + 0.07 * pump, 0.6 + 1.5 * pump);
          const wink = t / 3.7 + k * 0.31, shut = wink - Math.floor(wink) < 0.035 || world.won;
          doll.look("eyes", shut ? "shut" : "open"); doll.show("pupils", !shut); pupils.position.set(dx / far * 1.9, dy / far * 1.2, 0);
          const flick = pulse((beat / 8 + k * 0.4) % 1, 0, 0.06) * 0.3;
          earL.rotation.z = 0.12 + 0.05 * pump + flick; earR.rotation.z = -0.12 - 0.05 * pump - (k % 2 ? flick : 0);
          for (let m = 0; m < 3; m++) {                                            // kurz na wieku podskakuje w takt, za każdym razem inaczej
            const o = doll["mote" + m], u = (beat + m * 0.07) % 1;
            o.position.y = H + 22 * u * (1 - u) * (0.7 + 0.5 * hash(Math.floor(beat), m + k)); o.rotation.y = m + Math.floor(beat) * 0.7 + u * 0.7;
          }
        }
      },
      // kilka iskier tam, gdzie wiązka trafia w ziemię
      tick() {
        steps++;
        for (let k = 0; k < lasers.length; k++) {
          const s = spots[lasers[k]]; if (!world.foes[lasers[k]].on || (steps + k * 5) % 9 || Math.abs(s.c - env.hero.x) > 16) continue;
          const a = hash(steps, k, 1) * TAU, up = 0.035 + 0.03 * hash(steps, k, 2);
          env.parts.fx.spawn(VX.bits.EMBER, s.c + 0.5 + Math.cos(a) * 0.1, s.low + 0.05, 0.2, Math.cos(a) * 0.03, up, 0.012, 0.045, 20 + 12 * hash(steps, k, 3), HOT[steps % 2], 1);
        }
      },
      reset() {},
    };
  }, "disco");
})();
