// ==========================================================================
//  Kraina 6, Mars, Sylwester u Patyczaków: bohater, czworo gości, pułapka na myszy i koniec Marsa.
//
//  Kompozycja: patyczak to wielka okrągła głowa na cienkich gumowych rączkach i nóżkach. Bohater jest fioletowy, w ciemnym obrysie,
//  z miętowym szalikiem i w żółtym czubku; poza nim nikt tu nie jest fioletowy i nikt nie ma obrysu. Goście stoją krok za ścieżką,
//  każdy we własnym kolorze, a nad każdym wisi na balonach tabliczka z imieniem. Pułapka stoi pochylona do widza jak na wystawie.
//  Co ma zostać w pamięci:
//    1. zimny ogień w ręce bohatera ma tyle promieni, ile mu zostało żyć;
//    2. trafiony wyciąga się jak guma, a po śmierci rozsypuje się na patyki jak bierki;
//    3. każdy gość tańczy coś innego: walczyk z torebką, musztra, kaczuszki i chochla dyrygentki; gdy podejdziesz, macha;
//    4. koniec Marsa to zabawa: deszcz chrupków, wielkie bum i karuzela, na której wszyscy bohaterowie krążą wokół czarnej dziury.
//
//  Miary jak w puppet.js: piksele tekstury, x do przodu, y w górę, z na prawą stronę; y = 0 to ziemia.
// ==========================================================================
"use strict";
(() => {
  const N = VX.TEXELS, PX = 1 / N, TAU = Math.PI * 2, { clamp, lerp, smoothstep, approach, hash, noise } = VX;
  const { both, heap, sieve, Spring, curb, pulse, room, Actor } = VX.rig, P = VX.puppet("marsCast", "mars");
  const TEMPO = 132 / 60;                          // uderzeń muzyki na sekundę

  // ---------- kolory, od cienia do światła ----------
  const VIOLET = ["#33127a", "#4c1cb4", "#6c30ec", "#8f55ff", "#b88aff", "#e2ccff"], MINT = ["#0a6e64", "#12a088", "#2adcb0", "#84ffd8", "#dcfff2"];
  const SUNNY = ["#b05a08", "#e48c0a", "#ffbe18", "#ffe04a", "#fff4a6"], TANGO = ["#a83208", "#e85a12", "#ff8a2c"], INK = ["#1a0d28", "#38204e"];
  const WHITE = ["#a6a0cc", "#cfcbe8", "#f0eefb", "#ffffff"], BLUSH = ["#ff7fae", "#ffa9c8"], RED = ["#7e0e1e", "#b81a2a", "#ea3640", "#ff7a70"];
  const BUTTER = ["#b8762c", "#ecb44e", "#ffe082", "#fff3b8"], TEAL = ["#0a4256", "#0f6878", "#1a9ca0", "#48d0c4", "#a4f4e2"];
  const LEATHER = ["#2a1510", "#54291a", "#8a4a2a"], BOOT = ["#0e0a14", "#241c30", "#4a4160"];
  const SKY = ["#1f4a92", "#2f70c4", "#4e9cee", "#8ecaff", "#d2ecff"], OLIVE = ["#20300f", "#344a18", "#4d6a24", "#6d8d38", "#96b45c"];
  const SEA = ["#0b5a68", "#118a94", "#22bfbc", "#6ce8d8", "#ccfff2"], LIME = ["#2c6e2c", "#469c3a", "#74cc4e", "#aaee78", "#deffb8"];
  const CANDY = ["#a01e62", "#dc3a88", "#ff70b0", "#ffb2d6"], NAVY = ["#22307a", "#3a54b8", "#6c8cf0"], HAIR = ["#3a1c14", "#5e3020", "#8a4c30"];
  const COAL = ["#0c0812", "#1c1426", "#3a2e4a"], GOLD = ["#7a4808", "#c4861a", "#f8c43a", "#fff0a0"], PAPER = ["#c49a6a", "#ecd0a0", "#fff2d4", "#fffcf0"];
  const STEEL = ["#3a4058", "#6a7492", "#a0accc", "#d2dcf0", "#ffffff"], WOOD = ["#46200f", "#6c3618", "#955528", "#bd7c40", "#dea868"];
  const CORN = ["#c06c0a", "#ec9c18", "#ffc832", "#ffe26a", "#fff6bc"], FIRE = ["#ff4a14", "#ff9a1e", "#ffdc4a", "#fffbe0"];
  const ROCK = ["#1c0a16", "#33131d", "#4f1f24", "#6e2f2c"], LAVA = ["#e8420c", "#ff8a1c", "#ffd24a", "#fff6c8"];
  const PINK = ["#b0506a", "#f08aa0", "#ffc0cc"], GREEN = ["#0c5c2c", "#1a8c3c", "#3cc050", "#8cec6c", "#d8ffb0"];

  // ==========================================================================
  //  Skóry i bryły
  // ==========================================================================
  // Gładka ściana nie ma własnego obrazka: wszystkie biorą ten sam biały kwadrat, a barwę dostają jak barwnik. Malowane są tylko wzory.
  // coat, czyli umaszczenie, to jedno z dwojga:
  //   [rampa, jasność z boku, z góry, od spodu]        cała skóra gładka; bez dwóch ostatnich góra jest trochę jaśniejsza, a spód ciemniejszy
  //   { right, left, front, back, top, bottom, side }  każda ściana osobno: [rampa, jasność] albo funkcja (x, y, z) => [rampa, jasność, blask];
  //                                                    side = boki, których nie wymieniono; funkcja maluje je jednym wspólnym obrazkiem
  const MAX = 30, BLANK = P.picture(MAX, MAX, () => [WHITE, 1]), ID = new Map(VX.FACES.map((f) => [f.n, f.id])), axis = (v) => v.findIndex((k) => k);
  const ink = ([ramp, v]) => VX.dye(ramp[clamp(Math.floor(v * ramp.length), 0, ramp.length - 1)]);
  function skin(boxes, coat, glow = 0) {
    const lo = [0, 1, 2].map((a) => Math.min(...boxes.map((b) => b[a]))), hi = [3, 4, 5].map((a) => Math.max(...boxes.map((b) => b[a]))), tint = {}, shared = {};
    const { side, ...own } = Array.isArray(coat) ? { side: coat, top: [coat[0], coat[2] ?? coat[1] + 0.24], bottom: [coat[0], coat[3] ?? coat[1] - 0.3] } : coat;
    const wide = Math.max(hi[0] - lo[0], hi[2] - lo[2]);
    const faces = VX.FACES.map(({ id, n, u, v }) => {
      const paint = own[id] || side, ua = axis(u), va = axis(v), na = axis(n), W = Math.ceil((paint === side ? wide : hi[ua] - lo[ua]) - 1e-6), H = Math.ceil(hi[va] - lo[va] - 1e-6), p = [0, 0, 0];
      const pieces = (of) => Array.from({ length: Math.ceil(H / MAX) }, (_, j) => Array.from({ length: Math.ceil(W / MAX) }, (_, i) => of(i * MAX, j * MAX)));
      if (typeof paint !== "function") { tint[id] = ink(paint); return pieces(() => BLANK); }
      const make = () => pieces((x0, y0) => P.picture(Math.min(MAX, W - x0), Math.min(MAX, H - y0), (x, y) => {
        const a = x0 + x + 0.5, b = y0 + y + 0.5; p[ua] = u[ua] > 0 ? lo[ua] + a : hi[ua] - a; p[va] = v[va] > 0 ? hi[va] - b : lo[va] + b; p[na] = n[na] > 0 ? hi[na] - 0.5 : lo[na] + 0.5;
        return paint(p[0], p[1], p[2], id);
      }));
      return paint === side ? shared.side || (shared.side = make()) : make();
    });
    return { boxes, lo, hi, faces, glow, tint };
  }
  const dyed = (b, tint) => ({ quad: (p, n, t, layer, o) => b.quad(p, n, t, layer, { ...o, tint: tint[ID.get(n)] }) });
  // coś opisanego wokół zera, narysowane w miejscu (x, y, z)
  const put = (b, s, x, y, z) => P.build(dyed(b, s.tint), s, [-x, -y, -z]);
  // płaska plamka [rampa, jasność] w × h na ścianie: guzik, oko, błysk
  const dot = (color, x, y, z, w, h, face = "right", glow = 0) => (b) => {
    const { tile, x: u, y: v } = BLANK, c = ink(color); P.decal({ quad: (p, n, t, layer, o) => b.quad(p, n, t, layer, { ...o, tint: c }) }, { tile, x: u, y: v, w, h }, [x, y, z], face, { glow });
  };

  const ring = (y0, y1, r, z = r) => [[-r, y0, -z * 0.6, r, y1, z * 0.6], [-r * 0.6, y0, -z, r * 0.6, y1, z]];      // tania okrągła warstwa: dwa pudełka na krzyż
  const orb = (x, y, z, a, b = a, k = 0.62) => [[a, b * k, a * k], [a * k, b, a * k], [a * k, b * k, a]].map(([i, j, l]) => [x - i, y - j, z - l, x + i, y + j, z + l]);
  // Jedna część z wielu skór i plamek, bez ścian, które całe chowają się w jej innych pudełkach. skip = ściany, których nie widać nigdy
  // (np. plecy kogoś, kto zawsze stoi przodem)
  function solid(list, skip = "") {
    const skins = list.filter((s) => s.boxes), dots = list.filter((s) => !s.boxes), sift = sieve(skins.flatMap((s) => s.boxes), (n) => skip.includes(ID.get(n)));
    return (b) => { const seen = sift(); for (const s of skins) P.build(seen(dyed(b, s.tint)), s, [0, 0, 0]); for (const d of dots) d(b); };
  }
  // światło jak na okrągłej bryle: normalne odchylają się od środka c elipsoidy o promieniach r, więc schodki nie robią prążków.
  // Gdy c to lista środków, każda ściana należy do najbliższego z nich: tak świecą bąble chrupka
  const round = (draw, c, r, k = 0.75) => (b) => {
    const from = b.n, m = b.m ? b.m.elements : null, many = Array.isArray(c[0]) ? c : [c]; draw(b);
    const local = (i, a) => b.pos[i * 3 + a] - (m ? m[12 + a] : 0), far = (i, q) => Math.hypot(...[0, 1, 2].map((a) => (local(i, a) + local(i + 2, a)) / 2 - q[a]));
    for (let i = from * 3; i < b.n * 3; i += 3) {
      const v0 = Math.floor(i / 12) * 4, near = many.reduce((p, q) => (far(v0, q) < far(v0, p) ? q : p));
      const d = [0, 1, 2].map((a) => (local(i / 3, a) - near[a]) / r[a]), l = Math.hypot(...d) || 1;
      const n = d.map((v, a) => v / l * k + b.nor[i + a] * (1 - k)), q = Math.hypot(...n) || 1; for (let a = 0; a < 3; a++) b.nor[i + a] = n[a] / q;
    }
  };
  // Ciemny obrys w tej samej siatce: pudełka rozdęte o thick i wywrócone na lewą stronę, więc widać tylko to, co wystaje zza rzeczy.
  // Ma barwę obrysu bohatera i w żadnym świetle jej nie zmienia. skip = jak w solid; kto zawsze stoi przodem, nie potrzebuje w nim przodu
  const EDGE = "#1e0a26", shell = (boxes, thick, skip) => {
    const s = skin(boxes.map((k) => k.map((v, i) => v + (i < 3 ? -thick : thick))), [[EDGE], 0, 0, 0], 1);
    return (b) => solid([s], skip)({ quad: (p, n, t, layer, o) => b.quad([p[1], p[0], p[3], p[2]], n, t, layer, o) });
  };

  // ==========================================================================
  //  Patyczak: wspólna budowa
  // ==========================================================================
  const HIP = 14, WAIST = 17.4, NECK = 21, FACE = 27.4, R = 7;                  // wysokość bioder, pasa, szyi i środka głowy; promień głowy
  const ARM = 14, LEG = 11.6, ARMS = 4, LEGS = 3, LINK = 4;                      // długość ręki i nogi (do kostki), z ilu ogniw są, długość ogniwa w siatce
  const SHOULDER = [0, 19.4, 2], SEAT = [0, 13.2, 1.6], ANKLE = [-0.6, 3.2, 0];  // skąd wychodzi prawa ręka i prawa noga, gdzie noga wchodzi w but
  const BALL = heap([[-R, 1.6 - R, -4, 4, 4, 1.6], [1.4 - R, 3.6 - R, -6, 6, 6, 2.4], [3.4 - R, R - 3.4, -R, R, R, 3], [R - 3.6, R - 1.4, -6, 6, 6, 2.4], [R - 1.6, R, -4, 4, 4, 1.6]])
    .map(([a, b, c, d, e, f]) => [a, b + FACE, c, d, e + FACE, f]);
  const tube = (ramp, w, glow) => skin([[-w / 2, -LINK - 0.8, -w / 2, w / 2, 0.8, w / 2]], [ramp, 0.62, 0.62, 0.62], glow);        // końce jak boki: w zgięciu nic nie błyska
  const mitten = (ramp, v, glow) => skin(orb(0, 0, 0, 2.5, 2.5, 0.66), [ramp, v, v + 0.2, v - 0.3], glow);
  const shoe = (ramp, sole, glow) => [skin([[-2.6, 0.9, -2, 3.4, 4, 2], [3, 0.9, -1.8, 5.6, 2.9, 1.8]], [ramp, 0.56, 0.86], glow), skin([[-2.8, 0, -2.2, 6, 1, 2.2]], [sole, 0.7, 0.7, 0.1], glow)];

  // Twarz: obrazek na przodzie głowy, 11 pikseli na 10. k = czerń, w = białko, h = błysk, b = rumieniec, m = usta, t = język, T = zęby, r = szminka
  const INKS = { k: [INK, 0.1], w: [WHITE, 0.96, 0.5], h: [WHITE, 1, 1], b: [BLUSH, 0.4], m: [RED, 0.05], t: [CANDY, 0.7], T: [WHITE, 1, 0.4], r: [RED, 0.75] };
  const faces = (maps, coat, glow) => Object.fromEntries(Object.entries(maps).map(([name, map]) => {
    const h = map.length, pic = P.picture(11, h, (x, y) => INKS[map[y][x]] || coat(R - 0.5, FACE + 5 - y - 0.5, 5.5 - x - 0.5));
    return [name, round((b) => P.decal(b, pic, [R + 0.07, FACE + 5 - h / 2, 0], "right", { glow }), [0, FACE, 0], [R, R, R], 0.6)];
  }));
  // Części wspólne dla wszystkich. turn obraca całą postać, a prawie wszystko inne wisi prosto na nim: dzięki temu patyczak może się rozsypać.
  // hips, chest, hair = skóry i plamki dodane do tych części, more = osobne części (ubranie i to, co niesie); hairy = głowa malowana (włosy)
  function person({ body, glow = 0.12, hand = body, handV = 0.86, foot, sole, hairy = null, looks, arm = 2.4, leg = 2.6, hips = [], chest = [], hair = [], more = {}, back = "" }) {
    const plain = [body, 0.6], limb = tube(body, arm, glow), shin = tube(body, leg, glow), palm = mitten(hand, handV, glow), boot = shoe(foot, sole, glow);
    const trunk = (y0, y1, w) => skin([[-w, y0, -w, w, y1, w]], [body, 0.62], glow);
    const cast = {
      turn: { at: [0, 0, 0] },
      hips: { at: [0, HIP, 0], parent: "turn", draw: solid([trunk(HIP - 1.8, WAIST + 0.8, 1.6), ...hips], back) },
      chest: { at: [0, WAIST, 0], parent: "hips", draw: solid([trunk(WAIST - 0.8, NECK + 1.6, 1.5), ...chest], back) },
      head: { at: [0, NECK, 0], parent: "turn", draw: round(solid([skin(BALL, hairy || { side: plain, top: plain, bottom: [body, 0.4] }, glow), ...hair], back), [0, FACE, 0], [R, R, R], 0.8) },
      face: { at: [0, NECK, 0], parent: "head", looks: faces(looks, hairy ? hairy.right : () => plain, glow) },
    };
    for (const s of ["R", "L"]) {
      for (let i = 0; i < ARMS; i++) cast["arm" + s + i] = { at: [0, 0, 0], parent: "turn", draw: solid([limb]) };
      for (let i = 0; i < LEGS; i++) cast["leg" + s + i] = { at: [0, 0, 0], parent: "turn", draw: solid([shin]) };
      cast["hand" + s] = { at: [0, 0, 0], parent: "turn", draw: solid([palm]) }; cast["foot" + s] = { at: [0, 0, 0], parent: "turn", draw: solid(boot) };
    }
    return Object.assign(cast, more);
  }

  // ==========================================================================
  //  Bohater
  // ==========================================================================
  const HAT = [-0.6, FACE + 5.6, 0], TIP = 10.9;                                 // podstawa czapeczki i jej wysokość z pomponem
  const hat = [
    skin([[-5.4, 0, -4.1, 5.4, 1.4, 4.1], [-4.1, 0, -5.4, 4.1, 1.4, 5.4]], [WHITE, 0.6, 0.95, 0.3], 0.2),
    skin([...ring(1.2, 3.4, 4.6), ...ring(5.4, 7.8, 2.2), [-1.1, 7.6, -1.1, 1.1, 8.8, 1.1]], [SUNNY, 0.6, 0.86], 0.2),
    skin(ring(3.2, 5.6, 3.4), [TANGO, 0.5, 0.9], 0.2), skin(orb(0, 9.2, 0, 1.9, 1.7, 0.6), [WHITE, 0.6, 0.98, 0.4], 0.3),
  ];
  const stripes = (ramp, v, by) => ({ side: (x, y, z) => [ramp, v - by(x, y, z)], top: [ramp, v + 0.26], bottom: [ramp, v - 0.3] });
  const collar = skin([...ring(17.6, 21.4, 4.6), ...ring(18.4, 20.6, 5.3)], stripes(MINT, 0.56, (x, y, z) => Math.floor(x + z + 40) % 3 ? 0 : 0.2), 0.2);
  const tail = (w, long) => skin([[-w / 2, -long, -w, w / 2, 0.8, w]], stripes(MINT, 0.56, (x, y) => Math.floor(-y + 3) % 4 ? 0 : 0.2), 0.2), tailA = tail(2.2, 6), tailB = tail(1.9, 6);
  // zimny ogień: drucik i pięć promieni, po jednym na życie; każdy żarzy się od białego środka do czerwonego czubka
  const RAYS = 5, WAND = 9.5, RAY = 6.2, wire = skin([[-0.6, -2, -0.6, 0.6, WAND, 0.6]], [STEEL, 0.3]), heat = (x, y) => [FIRE, 1 - y / 6.6];
  const ray = skin([[-0.8, 0.4, -0.8, 0.8, 3.6, 0.8], [-0.5, 3.4, -0.5, 0.5, RAY, 0.5]], { side: heat, top: [FIRE, 0], bottom: [FIRE, 1] }, 1);
  const spark = skin([[-1.4, -1.4, -1.4, 1.4, 1.4, 1.4]], [WHITE, 1, 1, 1], 1), burnt = skin([[-0.9, -0.9, -0.9, 0.9, 1.4, 0.9]], [COAL, 0.6]);
  // trąbka: ustnik i papierowy język w paski, który się rozwija; jego koniec jest zawinięty
  const UNROLL = 7.2, mouthpiece = skin([[0, -1, -1, 3, 1, 1]], [GOLD, 0.6]), curl = skin([[-0.4, -0.6, -1.5, 2.6, 2.6, 1.5]], [CANDY, 0.62], 0.2);
  const candy = (x) => Math.floor(x / 1.5) % 2 ? [CANDY, 0.6] : [WHITE, 0.9], tongue = skin([[0, -1.3, -1.5, UNROLL, 1.3, 1.5]], { side: candy, top: candy, bottom: [CANDY, 0.3] }, 0.2);
  // gwiazdki nad rozsypanym patyczakiem
  const starlet = skin([[-3.4, -0.9, -0.7, 3.4, 1, 0.7], [-0.9, -3, -0.7, 0.9, 3.6, 0.7], [-1.9, -1.9, -0.6, 1.9, 1.9, 0.6]], [GOLD, 0.8, 0.95, 0.5], 0.8);

  const HERO_FACE = {
    open: ["...........", "..ww...ww..", ".wwww.wwww.", ".wkkw.wkkw.", ".wkhw.wkhw.", ".wkkw.wkkw.", "b.ww...ww.b", ".k.......k.", "..k.....k..", "...kkkkk..."],
    glad: ["...........", "..ww...ww..", ".wwww.wwww.", ".wkkw.wkkw.", ".wkhw.wkhw.", ".wkkw.wkkw.", "b.ww...ww.b", "..kkkkkkk..", "..kmtttmk..", "...kkkkk..."],
    shut: ["...........", "...........", "...........", "...........", ".kkkk.kkkk.", "...........", "b.........b", ".k.......k.", "..k.....k..", "...kkkkk..."],
    joy: ["...........", "..kk...kk..", ".k..k.k..k.", ".k..k.k..k.", "...........", "b.........b", "..kkkkkkk..", "..kmmmmmk..", "...kmttk...", "....kkk...."],
    wide: ["..ww...ww..", ".wwww.wwww.", ".wwww.wwww.", ".wkhw.wkhw.", ".wkkw.wkkw.", ".wwww.wwww.", "..ww...ww..", "....kkk....", "....kmk....", "....kkk...."],
    ouch: ["...........", ".k..k.k..k.", "..kk...kk..", "..kk...kk..", ".k..k.k..k.", "...........", "b..kkkkk..b", "..kTkTkTk..", "..kkkkkkk..", "..........."],
    cheek: ["...........", "..ww.......", ".wwww......", ".wkkw.kkkk.", ".wkhw......", ".wkkw......", "b.ww......b", "..kkkkkkk..", "....ktttk..", ".....ttt..."],
    blow: ["...........", ".kk.....kk.", "...k...k...", "..ww...ww..", ".wkkw.wkkw.", ".wkkw.wkkw.", "bb..kkk..bb", "bbb.kmk.bbb", ".bb.kkk.bb.", "..........."],
    up: ["..ww...ww..", ".wkhw.wkhw.", ".wkkw.wkkw.", ".wwww.wwww.", "..ww...ww..", "...........", "b.........b", "...kkkkk...", "...kmmmk...", "....kkk...."],
  };
  const onTurn = (...skins) => ({ at: [0, 0, 0], parent: "turn", draw: solid(skins) });
  const HERO = person({
    body: VIOLET, glow: 0.16, hand: WHITE, handV: 0.72, foot: MINT, sole: WHITE, looks: HERO_FACE, chest: [collar],
    more: {
      hat: { at: HAT, parent: "turn", draw: (b) => { for (const s of hat) put(b, s, ...HAT); } },
      scarfA: onTurn(tailA), scarfB: { at: [0, -5.6, 0], parent: "scarfA", draw: (b) => put(b, tailB, 0, -5.6, 0) },
      wand: onTurn(wire), star: { at: [0, 0, 0], parent: "turn", looks: { lit: solid([spark]), out: solid([burnt]) } },
      ...Object.fromEntries(Array.from({ length: RAYS }, (_, i) => ["ray" + i, { at: [0, 0, 0], parent: "star", draw: solid([ray]) }])),
      horn: onTurn(mouthpiece), paper: { at: [2.6, 0, 0], parent: "horn", draw: (b) => put(b, tongue, 2.6, 0, 0) }, curl: { at: [2.6, 0, 0], parent: "horn", draw: (b) => put(b, curl, 2.6, 0, 0) },
      dizzy0: onTurn(starlet), dizzy1: onTurn(starlet), dizzy2: onTurn(starlet),
    },
  });

  // ==========================================================================
  //  Goście. Nigdy nie stoją tyłem, więc pleców ("left") nie mają; tylko Gienia robi pełny obrót
  // ==========================================================================
  const flat = (boxes, ramp, v, glow, top, under) => skin(boxes, [ramp, v, top, under], glow);
  // ---------- Grażynka: suknia z cekinami, perły, torebka ----------
  const G_LOOKS = {
    open: ["...........", "..kk...kk..", ".kwwk.kwwk.", "kwhkw.whkwk", ".wkkw.wkkw.", "..ww...ww..", "b.r.....r.b", "..rrrrrrr..", "...rrrrr...", "..........."],
    shut: ["...........", "...........", "...........", "...........", "kkkkk.kkkkk", "...........", "b.r.....r.b", "..rrrrrrr..", "...rrrrr...", "..........."],
    joy: ["...........", "..kk...kk..", "kk..k.k..kk", ".k..k.k..k.", "...........", "b.........b", "..rrrrrrr..", "..rTTTTTr..", "...rmmmr...", "....rrr...."],
    up: [".kkk...kkk.", "kwkkw.wkkwk", ".wkkw.wkkw.", ".wwww.wwww.", "..ww...ww..", "...........", "b.........b", "....rrr....", "....rmr....", "....rrr...."],
  };
  const gHead = (x, y, z) => {                     // włosy zaczesane do góry; z przodu grzywka na bok
    const line = x > 5.6 ? FACE + 3.6 + z * 0.28 : FACE + 3.4 - (6 - x) * 1.15; return y > line ? [HAIR, Math.floor((x + z * 0.4) / 1.6 + 40) % 3 ? 0.5 : 0.2] : [BUTTER, 0.6];
  };
  const sequin = (x, y, z) => [TEAL, 0.5 + (hash(Math.floor(x + 40), Math.floor(y), Math.floor(z + 40), 3) < 0.13 ? 0.45 : 0) + (y < 7.4 ? 0.2 : 0) - (Math.floor((x + z) / 2 + 40) % 4 ? 0 : 0.16)];
  const gown = skin([...ring(5.4, 7.4, 8.4, 7.8), ...ring(7.2, 9.6, 7.4, 6.8), ...ring(9.4, 12, 5.9, 5.4), ...ring(11.8, 14.6, 4.2, 4), ...ring(14.4, 18.2, 2.9, 2.9)],
    { side: sequin, top: [TEAL, 0.7], bottom: [TEAL, 0.1] }, 0.14);
  const pearls = skin(ring(19.8, 21.4, 3.6, 3.4), { side: (x, y, z) => [WHITE, Math.floor((x + z + 40) / 1.5) % 2 ? 1 : 0.35], top: [WHITE, 0.7] }, 0.3);
  const bun = [
    skin(orb(-1.4, FACE + R + 1.6, 0, 3.6, 3), { side: (x, y) => [HAIR, Math.floor(y + x / 2 + 40) % 3 ? 0.5 : 0.2], top: [HAIR, 0.8] }, 0.12),
    flat(both([[-1, FACE - 4.4, R - 0.6, 1, FACE - 2.4, R + 0.8]]), GOLD, 0.8, 0.2),
  ];
  const bag = [
    flat([[-1.5, -9, -3.2, 1.5, -4, 3.2]], RED, 0.6, 0.2),
    flat([[-1.7, -5, -3.4, 1.7, -4.2, 3.4], [-0.4, -4.2, -2.6, 0.4, -0.4, -1.8], [-0.4, -4.2, 1.8, 0.4, -0.4, 2.6], [-0.4, -1, -2.6, 0.4, -0.2, 2.6]], GOLD, 0.8, 0.2),
    dot([WHITE, 1], 1.56, -6, 0, 1.6, 1.6, "right", 0.4),
  ];
  const GRAZYNKA = person({
    body: BUTTER, hand: WHITE, handV: 0.72, foot: RED, sole: RED, looks: G_LOOKS, back: "left", hairy: { right: gHead, side: gHead, left: [HAIR, 0.5], top: [HAIR, 0.7], bottom: [BUTTER, 0.4] },
    chest: [flat(ring(17, 20.2, 3.3, 3.1), TEAL, 0.6, 0.14), pearls], hair: bun, more: { skirt: { at: [0, WAIST, 0], parent: "hips", draw: solid([gown], "left") }, bag: onTurn(...bag) },
  });

  // ---------- Zbyszek wojskowy: rogatywka, kurtka, medal ----------
  const SOLDIER = "Zbyszek wojskowy", Z_LOOKS = {
    open: ["...........", "...........", "..www.www..", "..wkw.wkw..", "..wkw.wkw..", "..www.www..", "...........", "........k..", "...kkkkk...", "..........."],
    shut: ["...........", "...........", "...........", "...........", "..kkk.kkk..", "...........", "...........", "........k..", "...kkkkk...", "..........."],
    joy: [".kkkk.kkkk.", "...........", "..kk...kk..", ".k..k.k..k.", "...........", "b.........b", "..kkkkkkk..", "..kTTTTTk..", "...kmmmk...", "....kkk...."],
    up: [".kkkk.kkkk.", "..wkw.wkw..", "..wkw.wkw..", "..www.www..", "...........", "...........", "...........", "....kkk....", "....kmk....", "....kkk...."],
  };
  const cap = [
    flat(ring(FACE + 4.2, FACE + 6.4, 7.2), OLIVE, 0.3, 0.08), flat([...ring(FACE + 6, FACE + 8.4, 6.4), [-6.8, FACE + 8, -6.8, 6.8, FACE + 9.6, 6.8]], OLIVE, 0.56, 0.08, 0.9, 0.1),
    flat([[6, FACE + 4.1, -4.6, 10, FACE + 5.2, 4.6]], BOOT, 0.4, 0.08, 0.9),
    dot([GOLD, 0.9], 6.46, FACE + 7.2, 0, 3.2, 1, "right", 0.4), dot([GOLD, 0.9], 6.5, FACE + 7.2, 0, 1.2, 2.2, "right", 0.4),                              // orzełek
  ];
  const buttons = (ramp, x, ...ys) => ys.map((y) => dot([ramp, 0.9], x, y, 0, 1, 1, "right", 0.2));
  const jacket = [
    flat(ring(16.8, 20.4, 4.1, 4.6), OLIVE, 0.6, 0.08), flat(both([[-1.4, 19.8, 3.4, 1.4, 20.7, 5.6]]), GOLD, 0.7, 0.2), ...buttons(GOLD, 4.16, 17.7, 19.2),
    flat([[3.9, 17.6, -3.2, 4.6, 19.8, -1.2]], RED, 0.6), flat([[3.9, 15.2, -3.6, 5, 17.8, -0.8]], GOLD, 0.8, 0.4),                                        // medal na wstążce
  ];
  const ZBYSZEK = person({
    body: SKY, hand: WHITE, handV: 0.72, foot: BOOT, sole: BOOT, looks: Z_LOOKS, hair: cap, chest: jacket, back: "left",
    hips: [flat(ring(11, 17.8, 4.2, 4.5), OLIVE, 0.6, 0.08), flat(ring(13.6, 15.2, 4.4, 4.7), LEATHER, 0.5), dot([GOLD, 0.9], 4.46, 14.4, 0, 2.6, 1.6, "right", 0.2),
      ...buttons(GOLD, 4.26, 12.4, 16.2)],
  });

  // ---------- Gienio: mucha, wąsy, biała koszula, szelki ----------
  const O_LOOKS = {
    open: ["...........", "..kk...kk..", "..ww...ww..", ".wwkw.wwkw.", ".wwkw.wwkw.", "..ww...ww..", "b.........b", "...........", "...........", "....mmm...."],
    shut: ["...........", "..kk...kk..", "...........", "...........", ".kkkk.kkkk.", "...........", "b.........b", "...........", "...........", "....mmm...."],
    joy: ["..kk...kk..", "...........", "..kk...kk..", ".k..k.k..k.", "...........", "b.........b", "b.........b", "...........", "..mTTTTTm..", "...mmtmm..."],
    up: ["..kk...kk..", "..kk...kk..", ".wkkw.wkkw.", ".wwww.wwww.", "..ww...ww..", "...........", "b.........b", "...........", "....mmm....", "....mmm...."],
  };
  const top = FACE + R - 0.6, whiskers = both([[R - 0.4, FACE - 3.7, 0.1, R + 1.5, FACE - 1.6, 3.4], [R - 1, FACE - 3, 3, R + 1, FACE - 0.8, 5.4], [R - 2, FACE - 2, 5.2, R, FACE + 0.6, 6.6]]);
  const bow = [flat(both([[3, 19, 0.7, 4.8, 20.8, 2.2], [2.9, 18.2, 2, 4.9, 21.6, 4.6]]), RED, 0.66, 0.2), flat([[2.8, 18.9, -0.9, 5.2, 20.9, 0.9]], RED, 0.3, 0.2)];
  const braces = [-1.9, 1.9].map((z) => dot([RED, 0.6], 3.26, 18, z, 1, 3.4)), slacks = [flat(ring(11.4, 16.4, 3, 3.4), COAL, 0.7), flat(ring(16.2, 17.6, 3.2, 3.6), RED, 0.5)];
  const GIENIO = person({
    body: SEA, hand: WHITE, handV: 0.72, foot: COAL, sole: BOOT, looks: O_LOOKS, back: "left", hips: slacks,
    chest: [flat(ring(16.8, 20.6, 3.2, 3.6), WHITE, 0.6, 0.12), ...bow, ...braces, ...buttons(COAL, 3.26, 17.8)],
    hair: [flat(whiskers, COAL, 0.4, 0, 0.95, 0.1), flat([[-1.4, top, -0.5, -0.2, top + 4, 0.5], [0.4, top, -2, 1.4, top + 3.2, -1], [-0.2, top, 1.4, 0.8, top + 2.8, 2.4]], COAL, 0.6)],
  });

  // ---------- Gienia: wałki, fartuch, chochla ----------
  const A_LOOKS = {
    open: ["...........", "...........", ".kww...wwk.", ".wkkw.wkkw.", ".wkkw.wkkw.", "..ww...ww..", "bb.......bb", "bb.k...k.bb", "....kkk....", "..........."],
    shut: ["...........", "...........", "...........", "...........", ".kkkk.kkkk.", "...........", "bb.......bb", "bb.k...k.bb", "....kkk....", "..........."],
    joy: ["...........", "..kk...kk..", ".k..k.k..k.", "...........", "bb.......bb", "bb.......bb", "..kkkkkkk..", "..kTTTTTk..", "...kmtmk...", "....kkk...."],
    up: ["..ww...ww..", ".wkkw.wkkw.", ".wkkw.wkkw.", ".wwww.wwww.", "..ww...ww..", "bb.......bb", "bb.......bb", "....kkk....", "....kmk....", "....kkk...."],
  };
  const aHead = (x, y, z) => y > FACE + 3.6 - Math.max(0, 5 - x) * 0.9 ? [HAIR, Math.floor(x + z + 40) % 2 ? 0.3 : 0.5] : [LIME, 0.6];
  // wałek w paski leży w poprzek głowy; ROLLERS = gdzie leżą, względem środka głowy
  const wound = (x, y, z) => [CANDY, Math.floor(z + 40) % 2 ? 0.4 : 0.7], ends = [CANDY, 0.05],
    ROLLERS = [[5.4, 5.4, 0], [3, 7.6, -3.2], [3, 7.6, 3.2], [-1.4, 8.8, 0], [-0.4, 6.4, -6], [-0.4, 6.4, 6], [-5, 6.8, -3], [-5, 6.8, 3]];
  const roller = skin([[-1.6, -1.1, -2.8, 1.6, 1.1, 2.8], [-1.1, -1.6, -2.8, 1.1, 1.6, 2.8]], { front: ends, back: ends, side: wound, top: wound, bottom: ends }, 0.16);
  const spotted = (x, y, z) => { const u = Math.floor(z + 40), v = Math.floor(y); return v % 2 === 0 && (u + (v % 4 ? 2 : 0)) % 4 === 0 ? [NAVY, 0.7] : [WHITE, 0.6]; };
  const linen = { right: spotted, side: [WHITE, 0.5], top: [WHITE, 0.95], bottom: [WHITE, 0.3] };
  const frock = [
    flat([...ring(7.8, 9.8, 6.2, 6.2), ...ring(9.6, 13, 5, 5), ...ring(12.8, 18, 3.4, 3.6)], NAVY, 0.5, 0.1), flat(ring(7, 7.9, 6.4, 6.4), NAVY, 0.7, 0.1),
    skin([[6, 8.6, -3.8, 6.8, 13.2, 3.8]], linen, 0.12), skin([[4.6, 12.4, -3.2, 5.4, 17.4, 3.2]], linen, 0.12),
    flat([[6.1, 7.6, -4, 7, 8.7, 4], [-4.2, 15.6, -4.1, 4.7, 17, 4.1]], CANDY, 0.6, 0.12),
  ];
  const ladle = [flat([[-0.8, -5, -0.8, 0.8, 9, 0.8], [-1.2, 8.4, -2, 1.2, 13.4, 2], [-1.1, 9.2, -2.6, 1.1, 12.6, 2.6]], WOOD, 0.7, 0.1), dot([WOOD, 0.3], 1.26, 10.9, 0, 3, 3)];
  const GIENIA = person({
    body: LIME, foot: CANDY, sole: WHITE, looks: A_LOOKS, hairy: { right: aHead, side: aHead, left: [HAIR, 0.4], top: [HAIR, 0.6], bottom: [LIME, 0.4] },
    chest: [flat(ring(16.8, 20.4, 3.2, 3.6), NAVY, 0.5, 0.1), skin([[3, 16.7, -2.6, 3.5, 20, 2.6]], linen, 0.12)],
    more: {
      rollers: { at: [0, FACE + 6, 0], parent: "head", draw(b) { for (const [x, y, z] of ROLLERS) put(b, roller, x, FACE + y, z); } },
      skirt: { at: [0, WAIST, 0], parent: "hips", draw: solid(frock) }, spoon: onTurn(...ladle),
    },
  });

  // ---------- tabliczki z imionami na balonach ----------
  // Ciemne litery kroju 5 na 7 na jasnym papierze, w ramce w kolorze gościa. Sznurek trzyma tabliczkę za ciężarek, który stoi obok gościa.
  const SIGN_Z = -4, SIGN_Y = 51, LINE = 12, PIECE = 28;
  function sign(lines, ramp, balloons) {
    const text = lines.map((l) => VX.tex.brush.letters(l)), wide = Math.max(...text.map((t) => t.w)) + 9, high = lines.length * LINE + 2, W = wide / 2, y1 = SIGN_Y + high, z = SIGN_Z,
      dark = new Set(), front = [];
    text.forEach((t, i) => {
      const x0 = Math.round(W - t.w / 2), y0 = 4 + i * LINE; for (const [a, b, c, d] of t.bars) for (let y = b; y < d; y++) for (let x = a; x < c; x++) dark.add((x0 + x) + "," + (y0 + y));
    });
    const paper = (u, v) => { const rim = Math.min(u, v, wide - 1 - u, high - 1 - v); return rim < 1 ? [ramp, 0.62] : dark.has(u + "," + v) ? [INK, 0] : [PAPER, rim < 2 ? 0.6 : 0.86]; };
    for (let v = 0; v < high; v += v ? LINE : LINE + 2) for (let u = 0; u < wide; u += PIECE) {      // kawałki po jednym wierszu, żeby zmieściły się w arkuszu
      const w = Math.min(PIECE, wide - u), h = v ? LINE : LINE + 2, pic = P.picture(w, h, (x, y) => paper(u + x, v + y));
      front.push((b) => P.decal(b, pic, [u + w / 2 - W, y1 - v - h / 2, z + 1.06], "front", { glow: 0.35 }));
    }
    const cord = (l) => flat([[-0.45, 0.6, -0.45, 0.45, l, 0.45]], PAPER, 0.5), side = W - 5,
      weight = [flat([[-2.2, 0, -2.2, 2.2, 3.6, 2.2]], ramp, 0.5), flat([[-2.4, 0.1, -0.7, 2.4, 3.8, 0.7], [-0.7, 0.1, -2.4, 0.7, 3.8, 2.4], [-1.4, 3.6, -0.5, 1.4, 5, 0.5]], PAPER, 0.8)];
    const cast = { sign: { at: [0, 0, z], draw(b) {
      solid([flat([[-W, SIGN_Y, z - 1, W, y1, z + 1]], ramp, 0.5, 0.2), ...front])(b); put(b, cord(SIGN_Y), side, 0, z); for (const s of weight) put(b, s, side, 0, z);
    } } };
    balloons.forEach((color, i) => {
      const x = (i ? 1 : -1) * W * 0.66, l = 7 + i * 3, y = y1 + l + 7.6, gum = flat([...orb(0, 0, 0, 6.4, 7, 0.68), [-1, -8.4, -1, 1, -6.6, 1]], color, 0.6, 0.2);
      cast["balloon" + i] = { at: [x, y1, z], parent: "sign", draw(b) {
        put(b, cord(l + 1), x, y1 - 1, z); round((q) => put(q, gum, x, y, z), [x, y, z], [6.4, 7, 6.4], 0.85)(b); dot([WHITE, 0.98], x - 2.4, y + 3, z + 4.5, 1.8, 3, "front", 0.4)(b);
      } };
    });
    return cast;
  }
  const GUESTS = {
    "Grażynka": { ...GRAZYNKA, ...sign(["GRAŻYNKA"], CANDY, [SEA, CANDY]) }, [SOLDIER]: { ...ZBYSZEK, ...sign(["ZBYSZEK", "WOJSKOWY"], OLIVE, [SUNNY, MINT]) },
    "Gienio": { ...GIENIO, ...sign(["GIENIO"], RED, [CANDY, SUNNY]) }, "Gienia": { ...GIENIA, ...sign(["GIENIA"], NAVY, [LIME, CANDY]) },
  };

  // ==========================================================================
  //  Pułapka: deska pochylona do widza, stalowy pałąk na sprężynie i wielki chrupek, który się nad nią kołysze
  // ==========================================================================
  const SLOPE = 0.62, DEEP = 22, HINGE = -11.5, OPEN = -2.24, SHUT = 0.06;       // pochylenie i głębokość deski, zawias pałąka, kąt otwarty i zamknięty
  const BAIT = [0, 28, 6], BIG = 1.45;                                           // środek chrupka na przynętę i jego powiększenie
  const plank = skin([[-15, 0, -DEEP, 15, 3, 0]], { side: [WOOD, 0.3], bottom: [WOOD, 0], top(x, y, z) {
    const grain = noise(x / 9 + 20, z / 1.7 + 30, 8) - 0.5, rim = Math.abs(x) > 13.8 || z > -1.2 || z < 1.2 - DEEP, mx = Math.abs(x + 9.6), mz = z + 4.6,
      warm = clamp(1.25 - Math.hypot(x / 9, (z + 6) / 7), 0, 1);
    if (Math.hypot(mx, mz) < 1.9 || Math.hypot(mx - 1.9, mz + 2) < 1.4) return [WOOD, 0];                                        // wypalony znaczek: głowa myszy
    return [WOOD, 0.66 + grain * 0.3 + (rim ? 0.24 : 0) + warm * 0.3, 0.2 + warm * 0.4];                                        // blask chrupka na desce
  } }, 0.1);
  const stand = flat([[-12.4, 0, -9.6, -9.6, 13, -6.6], [9.6, 0, -9.6, 12.4, 13, -6.6], [-12, 3, -8.8, 12, 5.4, -7.4]], WOOD, 0.24, 0, 0.5, 0);
  const BARS = [[-13.4, -1.2, -1, -10.8, 1.2, 15], [10.8, -1.2, -1, 13.4, 1.2, 15], [-13.4, -1.2, 14.2, 13.4, 1.3, 16.8]], arch = flat(BARS, WHITE, 0.8, 0.4, 0.95, 0.6),
    wind = (x) => [STEEL, Math.floor((x + 40) / 1.6) % 2 ? 0.7 : 0.3];       // zwoje sprężyny
  const coil = skin([[-9.6, -1.6, -2.3, 9.6, 1.6, 2.3], [-9.6, -2.3, -1.6, 9.6, 2.3, 1.6]], { front: wind, top: wind, side: [STEEL, 0.3], bottom: [STEEL, 0.05] }, 0.2);
  const axle = flat([[-14, -0.8, -0.8, 14, 0.8, 0.8]], STEEL, 0.5), tray = flat([[-5, 3, -8, 5, 4, -2], [-5, 4, -8, 5, 4.8, -7.2]], GOLD, 0.62, 0.3);
  // chrupek kukurydziany na przynętę: bąble ułożone w literę C; mały i prosty pada z nieba
  const bumps = (x, y) => (noise(x / 1.6 + 30, y / 1.6 + 30, 12) - 0.5) * 0.6, crisp = (x, y, z) => [CORN, 0.62 + (y > 0.6 ? 0.16 : 0) + bumps(x, y + z)];
  const BUBBLES = [[-22, 2.3], [22, 2.6], [67, 2.8], [113, 2.8], [158, 2.6], [202, 2.3]]
    .map(([a, r], i) => [Math.cos(a / 360 * TAU) * 6.6, Math.sin(a / 360 * TAU) * 6.6 - 1.4, i % 2 ? 0.3 : -0.3, r]);
  const CURL = BUBBLES.flatMap(([x, y, z, r]) => orb(x, y, z, r, r, 0.7)), puff = skin(CURL, { side: (x, y, z) => [CORN, 0.6 + bumps(x, y + z)], bottom: [CORN, 0.3] }, 0.42);
  const small = skin([[-6.4, -2.5, -2.3, 0.8, 1.7, 2.3], [-0.8, -1.5, -2.6, 6.4, 2.6, 2.6]], { side: crisp, top: [CORN, 0.9], bottom: [CORN, 0.3] }, 0.42);
  const onBoard = (b, s, z, y = 0) => put(b, s, 0, 1.6 + y, 9.6 + z), edge = (b, boxes, z, y) => shell(boxes.map((k) => k.map((v, i) => v + [0, 1.6 + y, 9.6 + z][i % 3])), 0.5)(b);
  const TRAP = {
    base: { at: [0, 0, 0], draw: solid([stand]) },
    board: { at: [0, 1.6, 9.6], draw(b) { onBoard(b, plank, 0); onBoard(b, tray, 0); onBoard(b, coil, HINGE, 4.6); onBoard(b, axle, HINGE, 4.6); edge(b, plank.boxes, 0, 0); } },
    arch: { at: [0, 6.2, 9.6 + HINGE], parent: "board", draw(b) { onBoard(b, arch, HINGE, 4.6); edge(b, BARS, HINGE, 4.6); } },
    bait: { at: [0, 0, 0], draw(b) { round(solid([puff], "back"), BUBBLES, [3, 3, 3])(b); shell(CURL.filter((k, i) => i % 3 < 2), 0.5, "front")(b); } },
  };

  // ==========================================================================
  //  Na koniec Marsa: małe figurki bohaterów z innych krain i gorąca skała z wnętrza planety
  // ==========================================================================
  // figurki krążą prawym bokiem do widza, więc tyłu i lewego boku nie mają
  const UNSEEN = "left back", figure = (...list) => ({ at: [0, 12, 0], draw: solid(list, UNSEEN) }), eyes = [dot([INK, 0.1], 15.06, 18, -2.3, 1.8, 2.6), dot([INK, 0.1], 15.06, 18, 2.3, 1.8, 2.6),
    dot([INK, 0.1], 12, 18, 4.06, 1.8, 2.6, "front")];
  const calf = (ramp, v) => [
    flat([[-9, 7, -4.6, 8, 16, 4.6], [6, 12, -4, 15, 20.6, 4], [-10.6, 8, -0.7, -9, 15, 0.7], ...both([[8, 17.6, 4, 10, 19.6, 7.4]])], ramp, v, 0.16),
    flat(both([[9, 20.4, 1.8, 10.6, 23.2, 3.4]]), PAPER, 0.7, 0.1),
    flat([[13.6, 11.9, -3.4, 17, 16, 3.4], [-6, 5.4, -2.6, -1, 7.2, 2.6]], PINK, 0.6, 0.16), dot([INK, 0.6], 17.06, 14.6, -1.6, 1.2, 1.2), dot([INK, 0.6], 17.06, 14.6, 1.6, 1.2, 1.2), ...eyes,
  ];
  const patch = (ramp, v, z, ...list) => list.map(([x, y, w, h]) => dot([ramp, v], x, y, z, w, h, "front", 0.16)),
    dairy = [...calf(WHITE, 0.6), ...patch(COAL, 0.6, 4.66, [-5, 12.6, 6, 5], [3.4, 9.6, 5, 4]), dot([COAL, 0.6], -3, 16.06, -1, 7, 5, "top")];
  const toad = [...calf(RED, 0.55), ...patch(WHITE, 0.9, 4.66, [-6.4, 13, 2.6, 2.6], [-1, 10, 2, 2], [4, 13.4, 2.6, 2.6]), flat(ring(15.6, 20, 1.9), PAPER, 0.7, 0.1),
    flat([...ring(19.4, 22, 6.4), ...ring(21.8, 24.4, 4.6)], RED, 0.6, 0.2),
    ...patch(WHITE, 0.95, 6.46, [-2.4, 20.8, 2.2, 1.6], [2, 20.6, 2, 1.6]), ...patch(WHITE, 0.95, 4.66, [0, 23, 2.4, 1.6])];
  const rocket = [...dairy, flat(both([[-8, 15.6, 0.6, 2, 20.4, 5.2]]), STEEL, 0.55, 0.16), flat(both([[2, 16.4, 1.4, 4.4, 19.6, 4.4]]), RED, 0.6, 0.16),
    flat(both([[-14.4, 16.8, 1.8, -8, 19.2, 4]]), FIRE, 0.6, 1), flat([[9.6, 16.6, -4.6, 15.6, 19.7, 4.6]], SKY, 0.5, 0.3, 0.9)];
  const leg = (ramp, v, x, y, w = 1.6) => ({
    at: [x, y, 0], draw: solid([flat(both([[x - w, 1.8, 1.2, x + w, y + 0.4, 4.4]]), ramp, v, 0.1), flat(both([[x - w - 0.1, 0, 1.1, x + w + 0.1, 1.9, 4.5]]), INK, 0.8)], UNSEEN) });
  const hen = figure(
    flat([[-7, 6, -4.6, 6, 16, 4.6], [-9, 9, -3.2, 8, 15, 3.2], [2.4, 14, -3.2, 9, 23.6, 3.2], [-12, 12, -1.8, -7, 20, 1.8]], WHITE, 0.6, 0.16),
    flat(both([[-5, 8.4, 4.6, 3, 14, 6.4]]), WHITE, 0.3, 0.16),
    flat([[3.4, 23.4, -0.9, 8, 26.6, 0.9], [8.6, 15.6, -1, 10.4, 18.2, 1]], RED, 0.6, 0.2), flat([[9, 18.4, -1.5, 12.6, 20.8, 1.5]], SUNNY, 0.6, 0.2),
    dot([INK, 0.1], 6.4, 20.8, 3.26, 1.8, 2.4, "front"), dot([INK, 0.1], 9.06, 21.6, -1.8, 1.2, 2), dot([INK, 0.1], 9.06, 21.6, 1.8, 1.2, 2));
  const lizard = figure(
    flat([[-5, 3, -4, 4, 15, 4], [-4, 13.6, -4.4, 8, 22, 4.4], [7, 13.6, -3.6, 12.4, 17.6, 3.6]], GREEN, 0.55, 0.2),
    flat([[-4.6, 21.6, -4.8, 6, 24.6, 4.8], [5, 21.6, -4.2, 11, 22.8, 4.2]], SUNNY, 0.6, 0.2), flat([[5, 17.4, -4.8, 8.8, 20.4, 4.8]], COAL, 0.4, 0.1, 0.9),
    flat([[-11, 3.1, -1.8, -4, 7, 1.8], [-14, 4, -1.8, -10, 15, 1.8], [-13, 14, -1.8, -7, 18, 1.8]], MINT, 0.6, 0.4), dot([SUNNY, 0.95], 4.06, 8.6, 0, 5, 9),
    dot([WHITE, 1], 8.86, 19.4, -2.4, 1.4, 1, "right", 0.5), dot([WHITE, 1], 8.86, 19.4, 2.4, 1.4, 1, "right", 0.5));
  const PARADE = [
    { body: figure(...dairy), legsA: leg(WHITE, 0.4, 6, 8), legsB: leg(WHITE, 0.4, -6.6, 8) }, { body: figure(...toad), legsA: leg(RED, 0.4, 6, 8), legsB: leg(RED, 0.4, -6.6, 8) },
    { body: figure(...rocket), legsA: leg(WHITE, 0.4, 6, 8), legsB: leg(WHITE, 0.4, -6.6, 8) }, { body: hen, legsA: leg(SUNNY, 0.4, 0, 7, 0.9) },
    { body: lizard, legsA: leg(GREEN, 0.3, -0.6, 4, 2.2) },
  ];
  // wnętrze skorupy: ciemna skała, a w szparach między bryłami lawa
  const HOT = 28, lumps = Array.from({ length: 9 }, (_, i) => [hash(i, 1) * HOT, hash(i, 2) * HOT]), hotRock = P.picture(HOT, HOT, (x, y) => {
    let near = 99, next = 99; for (const [a, b] of lumps) { const d = Math.hypot(x - a, (y - b) * 1.2); if (d < near) { next = near; near = d; } else if (d < next) next = d; }
    const gap = next - near; return gap < 1.6 ? [LAVA, 0.95 - gap * 0.4, 1] : gap < 3 ? [LAVA, 0.1, 0.6] : [ROCK, 0.3 + (noise(x / 3 + 9, y / 3 + 9, 4) - 0.5) * 0.7 + clamp(gap / 14, 0, 0.4)];
  });
  P.pack();

  // ==========================================================================
  //  Ruch: jedno ciało z gumy dla wszystkich
  // ==========================================================================
  // Poza to tablica liczb (piksele i radiany): biodra (w górę, do przodu, w bok i trzy obroty), pierś i głowa względem nich, dłonie względem
  // barków, stopy względem ziemi; T na końcu = pochylenie stopy, palcami w górę. TURN = o ile głowa skręca do widza.
  // Pozy są zapisane dla kogoś, kto patrzy w prawo; gdy patrzy w lewo, ciało robi to samo w lustrze. Dlatego R to zawsze ręka bliższa widza.
  const [UP, AHEAD, SIDE, LEAN, ROLL, TWIST, BEND, SWAY, SPIN, TALL, NOD, TILT, TURN, RX, RY, RZ, LX, LY, LZ, RFX, RFY, RFZ, RFT, LFX, LFY, LFZ, LFT, SIZE] =
    Array.from({ length: 28 }, (_, i) => i);
  let to = null;                                   // poza, którą właśnie wypełnia funkcja
  const hands = (rx, ry, rz, lx, ly, lz) => { to[RX] = rx; to[RY] = ry; to[RZ] = rz; to[LX] = lx; to[LY] = ly; to[LZ] = lz; };
  const feet = (rx, ry, rz, lx, ly, lz) => { to[RFX] = rx; to[RFY] = ry; to[RFZ] = rz; to[LFX] = lx; to[LFY] = ly; to[LFZ] = lz; to[RFT] = to[LFT] = 0; };
  const plainPose = () => { to.fill(0); to[TALL] = 1; hands(1.4, -10.6, 5.4, 1.4, -10.6, -5.4); feet(0.4, 0, 3.6, 0.4, 0, -3.6); };
  const torchPose = () => { hands(-5, -3, 12.4, 1.4, -10.6, -5.6); };      // zimny ogień trzyma z boku, na wysokości ucha, żeby nie zasłaniał twarzy

  // Podręczne wektory do liczenia. three.js wczytuje się dopiero z widokiem 3D, więc powstają przy pierwszym użyciu
  const HALF = Math.SQRT1_2; let a, b, c, d, e, ax, ay, az, ONE, TOP, basis, whole, turned, angles;
  function ready() {
    if (a) return;
    [a, b, c, d, e, ax, ay, az] = Array.from({ length: 8 }, () => new THREE.Vector3()); ONE = new THREE.Vector3(1, 1, 1); TOP = new THREE.Vector3(0, 1, 0);
    basis = new THREE.Matrix4(); whole = new THREE.Matrix4(); turned = new THREE.Quaternion(); angles = new THREE.Euler();
  }
  // Gdzie po śmierci leży każda część: [do widza, w górę, w lewo ekranu], jak jest obrócona, jak wysoko podskoczy i ile sekund zwleka.
  // Kończyny mają dwa końce i są proste jak bierki: ręka ze zgaszonym ogniem i jedna noga sterczą ze sterty, reszta leży.
  const BED = {
    hips: [[-3, 2.4, 5], [-1.2, 0, 0], 9, 0], head: [[1, 2, -3.4], [0.34, 0, 0.06], 13, 0.03], hat: [[4, 0.8, -15], [-0.12, 0, 0.1], 17, 0.06],
    footR: [[12.6, 0, 9], [0, 0.5, 0], 8, 0.05], footL: [[-4.6, 14.4, 16.4], [-0.35, 0.3, 0.5], 12, 0.02],
    wand: [[6, 14, 9.6], [0.16, 0, 0.1], 11, 0], star: [[5, 23.4, 11.2], [0, 0.5, 0], 11, 0], scarfA: [[1, 6.6, 2], [-1.35, 0, 0.3], 9, 0],
  };
  const STICKS = [[[5, 1, 6.4], [6, 13, 9.4], 9], [[10, 1.4, 1], [11.6, 2.2, -11], 13], [[13, 1.4, -4], [12.6, 2.6, 8], 10], [[-5, 1, 12.6], [-5, 14, 15.4], 7]], FALL = 0.5;

  class Rubber {
    constructor(doll, hz, bed = null) {
      ready();
      Object.assign(this, { doll, hz, p: new Float64Array(SIZE), goal: new Float64Array(SIZE), at: new Float64Array(12), speed: new Float64Array(6), fresh: true, lid: 99, dt: 0, w: 1,
        mid: new THREE.Vector3() });
      const links = (name, n) => Array.from({ length: n }, (_, i) => doll[name + i]), vector = () => new THREE.Vector3();
      this.hands = [doll.handR, doll.handL]; this.feet = [doll.footR, doll.footL];
      // cztery kończyny: ogniwa, długość, skąd i dokąd biegną, w którą stronę się gną; a0, b0 = ostatnia poza przed upadkiem
      this.limbs = [["armR", ARMS, ARM], ["armL", ARMS, ARM], ["legR", LEGS, LEG], ["legL", LEGS, LEG]].map(([name, n, long]) =>
        ({ links: links(name, n), long, a: vector(), b: vector(), pole: vector(), a0: vector(), b0: vector(), pole0: vector() }));
      this.loose = Object.entries(bed || {}).map(([name, [at, turn, high, wait]]) => ({
        o: doll[name], at: vector(), turn: new THREE.Quaternion(), size: vector(), goal: new THREE.Vector3(...at), rest: new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), high, wait,
      }));
    }
    // dokłada pozę z wagą w: każda funkcja zmienia tylko te liczby, które ją obchodzą
    lay(w, pose, who) { if (w <= 0) return; const { p, goal } = this; goal.set(p); to = goal; pose(who); for (let i = 0; i < SIZE; i++) p[i] += (goal[i] - p[i]) * w; }
    // Kończyna z ogniw: łuk wygięty w stronę pole. Dalej niż na swoją długość wyciąga się jak guma. Ogniwa są kwadratowe i zawsze
    // stoją do widza krawędzią: są przez to grubsze i mają stronę jasną i ciemną. Liczone wprost, bez metod wektorów: robi się to 70 razy w klatce.
    hose({ links, long, a: from, b: end, pole }) {
      d.copy(end).sub(from); const far = Math.max(0.5, d.length()), n = links.length, sag = 0.86 * Math.sqrt(Math.max(0, long * long - far * far)); d.divideScalar(far);
      const along = pole.dot(d); e.x = pole.x - d.x * along; e.y = pole.y - d.y * along; e.z = pole.z - d.z * along; if (e.lengthSq() < 1e-6) { e.x = d.y; e.y = -d.x; e.z = 0; }
      e.normalize(); az.crossVectors(e, d).normalize(); const thin = clamp(Math.sqrt(long / Math.max(long, far)), 0.8, 1);
      const { y: turn } = this.doll.turn.rotation, vx = -Math.sin(turn), vz = Math.cos(turn);      // stąd patrzy widz
      let u0 = 0, h0 = 0;                          // punkt łuku: ile wzdłuż prostej i ile w bok
      for (let i = 0; i < n; i++) {
        const k = (i + 1) / n, u1 = far * k, h1 = 2 * sag * k * (1 - k), du = u1 - u0, dh = h1 - h0, l = Math.sqrt(du * du + dh * dh), s = -du / l, r = -dh / l,
          { position: at, scale, quaternion } = links[i];
        at.x = from.x + d.x * u0 + e.x * h0; at.y = from.y + d.y * u0 + e.y * h0; at.z = from.z + d.z * u0 + e.z * h0; scale.x = scale.z = thin; scale.y = l / LINK;
        ay.x = d.x * s + e.x * r; ay.y = d.y * s + e.y * r; ay.z = d.z * s + e.z * r;
        // bok ogniwa: w poprzek spojrzenia; gdy ogniwo celuje prosto w widza, w poprzek łuku
        let kx = -vz * ay.y, ky = vz * ay.x - vx * ay.z, kz = vx * ay.y, q = kx * kx + ky * ky + kz * kz;
        if (q > 0.02) { q = 1 / Math.sqrt(q); kx *= q; ky *= q; kz *= q; } else { kx = az.x; ky = az.y; kz = az.z; }
        const fx = ay.y * kz - ay.z * ky, fy = ay.z * kx - ay.x * kz, fz = ay.x * ky - ay.y * kx;
        c.x = (fx - kx) * HALF; c.y = (fy - ky) * HALF; c.z = (fz - kz) * HALF; ax.x = (fx + kx) * HALF; ax.y = (fy + ky) * HALF; ax.z = (fz + kz) * HALF;
        quaternion.setFromRotationMatrix(basis.makeBasis(c, ay, ax)); u0 = u1; h0 = h1;
      }
    }
    // dłoń nie zasłania twarzy: miejsce, które wypada w głowie albo tuż przy niej, odsuwa się na jej brzeg, bardziej w bok niż w przód
    clear(v, side) {
      const x = v.x - this.mid.x, y = v.y - this.mid.y, z = v.z - this.mid.z, r = R + 3.2, far = Math.sqrt(x * x * 0.64 + y * y + z * z); if (far >= r) return;
      const k = (r - far) / r; v.z += side * k * 12; v.x -= k * 3; v.y += (y > 0 ? 1 : -1) * k * 3;
    }
    // dłoń nr i goni miejsce v jak na sprężynie, więc nigdy nie przeskakuje; dx, dy = o ile w tej klatce uciekło ciało
    chase(i, v, dx, dy) {
      const { at, speed, dt } = this, k = i * 3, w = this.hz * TAU, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      if (this.fresh) { at[k] = v.x; at[k + 1] = v.y; at[k + 2] = v.z; speed[k] = speed[k + 1] = speed[k + 2] = 0; return; }
      at[k] -= dx; at[k + 1] -= dy;
      for (let j = 0; j < 3; j++) {
        const goal = j ? j === 1 ? v.y : v.z : v.x, m = k + j; for (let s = 0; s < n; s++) { speed[m] += ((goal - at[m]) * w * w - speed[m] * 1.3 * w) * h; at[m] += speed[m] * h; }
      }
    }
    // Ustawia kości według pozy p. top = jak wysoko nad szyją jest czubek; lid (piksele) = sufit, pod nim ciało kuca, a gumowe nogi się uginają.
    // s = w którą stronę patrzy (1 w prawo, -1 w lewo, w połowie obrotu 0): tyle pozy jest wprost, a reszta w lustrze
    show(dt, top, dx, dy, s) {
      const { p, doll, at } = this, { hips, chest, head } = doll, wide = 1 / Math.sqrt(p[TALL]), w = (1 + s) / 2; this.dt = dt; this.w = w;
      hips.position.set(p[AHEAD], HIP + p[UP], p[SIDE] * s); hips.rotation.set(p[ROLL] * s, p[TWIST] * s, p[LEAN]);
      hips.scale.set(wide, p[TALL], wide); chest.rotation.set(p[SWAY] * s, p[SPIN] * s, p[BEND]);
      hips.updateMatrix(); chest.updateMatrix(); whole.multiplyMatrices(hips.matrix, chest.matrix); turned.multiplyQuaternions(hips.quaternion, chest.quaternion);
      head.position.set(0, NECK - WAIST, 0).applyMatrix4(whole); head.quaternion.setFromEuler(angles.set(p[TILT] * s, -p[TURN] * s, p[NOD])).premultiply(turned); head.scale.setScalar(1);
      const sunk = Math.max(0, a.set(0, top, 0).applyQuaternion(head.quaternion).y + head.position.y - this.lid);
      if (sunk) { hips.position.y -= sunk; hips.updateMatrix(); head.position.y -= sunk; whole.elements[13] -= sunk; }
      this.mid.set(0, FACE - NECK, 0).applyQuaternion(head.quaternion).add(head.position);
      for (let i = 0; i < 2; i++) {
        const side = i ? -1 : 1, k = i * 3, o = 3 - k, arm = this.limbs[i], leg = this.limbs[i + 2];
        b.set(p[AHEAD] + lerp(p[o + RX], p[k + RX], w), SHOULDER[1] + p[UP] - sunk + lerp(p[o + RY], p[k + RY], w), p[SIDE] * s + lerp(-p[o + RZ], p[k + RZ], w)); this.clear(b, side);
        b.y = Math.min(b.y, this.lid - 3); this.chase(i, b, dx, dy);
        arm.a.set(SHOULDER[0], SHOULDER[1] - WAIST, SHOULDER[2] * side).applyMatrix4(whole); arm.b.set(at[k], at[k + 1], at[k + 2]); arm.pole.set(-0.4, -0.6, side * 0.75);
        this.hose(arm); this.hands[i].position.copy(arm.b);
        const f = i * 4 + RFX, g = RFX + LFX - f, tilt = lerp(p[g + 3], p[f + 3], w), foot = this.feet[i], j = 6 + k, most = 270 * dt;
        b.set(lerp(p[g], p[f], w), lerp(p[g + 1], p[f + 1], w), lerp(-p[g + 2], p[f + 2], w));
        if (!this.fresh) { c.set(at[j], at[j + 1], at[j + 2]); const far = b.distanceTo(c); if (far > most) b.sub(c).multiplyScalar(most / far).add(c); }
        at[j] = b.x; at[j + 1] = b.y; at[j + 2] = b.z;
        foot.position.copy(b); foot.position.y += tilt < 0 ? Math.sin(-tilt) * 5.6 : Math.sin(tilt) * 2.6; foot.rotation.set(0, p[TWIST] * 0.5 * s - side * 0.16, tilt);
        leg.a.set(SEAT[0], SEAT[1] - HIP, SEAT[2] * side).applyMatrix4(hips.matrix); leg.b.set(ANKLE[0], ANKLE[1], ANKLE[2]).applyQuaternion(foot.quaternion).add(foot.position);
        leg.pole.set(1, 0.15, side * 0.4);
        this.hose(leg);
      }
      this.fresh = false;
    }
    // miejsce dłoni nr i pozy; w połowie obrotu rzecz przechodzi z ręki do ręki, dołem, żeby nie minęła twarzy
    palm(out, i) { const { w } = this; out.copy(this.hands[1 - i].position).lerp(this.hands[i].position, w); out.y -= 20 * w * (1 - w); return out; }
    // Rzecz trzymana w dłoni i: o staje na niej i pokazuje w stronę (x, y, z). Długa na long, a na końcu ma jeszcze coś o promieniu tip:
    // gdyby miało to wystawać ponad lid, przechyla się w bok.
    hold(o, i, x, y, z, long, tip) {
      this.palm(o.position, i); d.set(x, y, z * (2 * this.w - 1)).normalize(); const free = clamp((this.lid - tip - o.position.y) / long, -0.3, 1);
      if (d.y > free) { const k = Math.sqrt(1 - free * free) / (Math.sqrt(d.x * d.x + d.z * d.z) || 1); d.set(d.x * k, free, d.z * k); }
      o.quaternion.setFromUnitVectors(TOP, d);
    }
    // ostatnia poza przed upadkiem
    keep() {
      for (const l of this.limbs) { l.a0.copy(l.a); l.b0.copy(l.b); l.pole0.copy(l.pole); }
      for (const l of this.loose) { l.at.copy(l.o.position); l.turn.copy(l.o.quaternion); l.size.copy(l.o.scale); }
    }
    // rozsypuje się: t sekund po śmierci każda część leci łukiem z ostatniej pozy na swoje miejsce i raz się odbija
    spill(t) {
      const go = (wait) => clamp((t - wait) / FALL, 0, 1), hop = (u, wait) => { const v = clamp((t - wait - FALL) / 0.22, 0, 1); return 4 * u * (1 - u) + 0.7 * v * (1 - v); };
      for (const { o, at, turn, size, goal, rest, high, wait } of this.loose) {
        const u = go(wait); o.position.lerpVectors(at, goal, u); o.position.y += high * hop(u, wait); o.quaternion.slerpQuaternions(turn, rest, smoothstep(0, 1, u)); o.scale.lerpVectors(size, ONE, u);
      }
      this.limbs.forEach((l, i) => {
        const [from, end, high] = STICKS[i], u = go(0.02 * i), up = high * hop(u, 0.02 * i);
        // na ziemi zgina się w górę
        l.a.copy(l.a0).lerp(a.fromArray(from), u); l.b.copy(l.b0).lerp(a.fromArray(end), u); l.a.y += up; l.b.y += up * 0.7; l.pole.copy(l.pole0).lerp(TOP, u); this.hose(l);
      });
      this.hands[0].position.copy(this.limbs[0].b); this.hands[1].position.copy(this.limbs[1].b);
      const { chest } = this.doll; chest.rotation.x *= 0.8; chest.rotation.y *= 0.8; chest.rotation.z *= 0.8;
    }
  }
  // Kolejność w głąb bez zmiany miejsca na ekranie: punkt liczy się tak, jakby był u razy dalej od widza niż naprawdę. Koło czarnej dziury zakrywa
  // dzięki temu cały świat razem z tym, co leci bliżej widza, a na karuzeli postaci są jeszcze przed nim (FRONT < 1).
  const FRONT = { value: 1 }, DEEP_CODE = (u) => `{ vec4 q = projectionMatrix * vec4( mvPosition.xyz * ${u}, 1.0 ); gl_Position.z = q.z / q.w * gl_Position.w; }`;
  // Postaci nie wygina czarna dziura: wpadają do niej same, każda swoją drogą
  const FREE = (s) => {
    const last = "mvPosition = viewMatrix * at; gl_Position = projectionMatrix * mvPosition;"; s.uniforms.uFront = FRONT;
    s.vertexShader = "uniform float uFront;\n" + VX.swap(VX.swap(s.vertexShader, "at.xyz = warp( at.xyz );", ""), last, last + DEEP_CODE("uFront"));
  };
  const figures = (env) => VX.rig.material(env, { fill: [0.5, 0.44, 0.42], key: "mars figures", extra: FREE });

  // ciemny obrys postaci; głębokość jak w FREE, żeby nie zasłonił skóry
  const outline = (env, mesh, thick) => VX.rig.outline(env, mesh, { thick, color: EDGE, deep: 0.1, key: "mars", extra: (s) => {
    const { PUSHED } = VX.rig; s.uniforms.uFront = FRONT; s.vertexShader = "uniform float uFront;\n" + VX.swap(s.vertexShader, PUSHED, PUSHED + DEEP_CODE("uFront"));
  } });

  // ---------- rytm ----------
  const dipAt = (t) => (0.5 + 0.5 * Math.cos(TAU * t)) ** 1.6;                   // 1 równo z uderzeniem, 0 w połowie drogi do następnego
  const held = (t) => Math.floor(t) + smoothstep(0.45, 1, t - Math.floor(t));    // chwila bezruchu, a potem ruch, który kończy się równo z uderzeniem
  const even = (t) => 0.5 + 0.5 * Math.cos(Math.PI * held(t));                   // 1 na parzystych uderzeniach, 0 na nieparzystych
  const hopAt = (t) => { const u = t - Math.floor(t); return 4 * u * (1 - u); };

  // ==========================================================================
  //  Koniec Marsa: wspólny zegar i karuzela
  // ==========================================================================
  // T = kroki gry od zatrzaśnięcia pułapki, płynnie także między krokami; -1 poza końcem. Wszystko, co się wtedy dzieje, zależy tylko od T,
  // więc po restarcie nic nie zostaje. BURST = wybuch (o którym kroku fazy boom, mówi pole burst krainy w mars.js, bo z gruntem rozlatuje się pustynia),
  // RIDE = otwiera się dziura, LEAVE = figury zaczynają w niej znikać, CLOSE = pierścień się zamyka.
  const PHASE = { rain: 0, boom: 60, blackhole: 120 }, BURST = PHASE.boom + VX.themes.mars.burst, RIDE = 120, LEAVE = 196, CLOSE = 216, PLACES = 11;
  class Finale {
    constructor(env) {
      // from, land = skąd bohater odskakuje i gdzie staje
      ready(); Object.assign(this, { env, T: -1, size: 1, tilt: 0 }); for (const k of ["hole", "trap", "from", "land", "at"]) this[k] = new THREE.Vector3();
    }
    now() {
      const { env, hole } = this, cut = env.world.cutscene; if (!cut) return this.T = -1;
      const T = Math.max(0, PHASE[cut.phase] + cut.t - 1 + env.step), fresh = this.T < 0; this.T = T; if (fresh) this.begin();
      if (fresh || T < RIDE - 10) hole.set(env.look.x, env.look.y + 0.1, -7);      // kamera jeszcze dojeżdża na swoje miejsce
      return T;
    }
    begin() {
      const { env: { world, hero }, trap, from, land } = this, f = world.foes.find((o) => o.kind === "trap");
      trap.set(world.x(f.x) + 0.5, world.y(f.y) - 1, 0); from.set(hero.x, hero.y, 0);
      land.set(hero.x <= trap.x ? Math.min(hero.x, trap.x - 1.1) : clamp(hero.x, trap.x + 0.95, trap.x + 1.15), trap.y, 0);
    }
    // miejsce figury nr k na karuzeli (at = środek ciała): krąży i na końcu wpada do środka, jedna po drugiej; away = o ile dalej zaczyna, gdy przylatuje spoza obrazu
    ride(k, away = 0) {
      const { T, hole, at, env } = this, near = Math.min(5.7, env.frame.cols * 0.5 - 1.6), far = near + away, go = clamp((T - LEAVE - k * 1.4) / 18, 0, 1);
      const r = lerp(far, near, smoothstep(RIDE - 6, RIDE + 32, T)) * (1 - go * go), turn = k / PLACES * TAU + (T - RIDE) * 0.058 + go * go * 2.8;
      at.set(hole.x + Math.cos(turn) * r * 1.1, hole.y + 0.4 + Math.sin(turn) * r * 0.86, lerp(-2.6, hole.z + 0.8, go)); this.size = 1.6 * (1 - go * go);
      this.tilt = 0.24 * Math.sin(T * 0.07 + k * 1.9) + go * 2.6;
    }
    // Ustawia korzeń postaci nr k, która stoi na (x, y, z); half = wysokość jej środka w pikselach. Wybuch ją unosi, a potem zabiera karuzela.
    carry(root, k, x, y, z, half) {
      const { T, trap, at } = this, up = smoothstep(BURST, BURST + 32, T), on = smoothstep(RIDE, RIDE + 30, T), sway = Math.sin(T * 0.07 + k * 2); let size = 1, tilt = up * 0.3 * sway;
      b.set(x + up * clamp((x - trap.x) * 0.3, -1.2, 1.2), y + half * PX + up * (1.3 + 0.2 * sway), z);
      if (on > 0) { this.ride(k); b.lerp(at, on); size = lerp(1, this.size, on); tilt = lerp(tilt, this.tilt, on); }
      const h = half * PX * size; root.position.set(b.x + Math.sin(tilt) * h, b.y - Math.cos(tilt) * h, b.z); root.rotation.z = tilt; root.scale.setScalar(PX * size);
    }
  }
  const finales = new WeakMap(), finale = (env) => { if (!finales.has(env)) finales.set(env, new Finale(env)); return finales.get(env); };

  // Pozy końca, wspólne dla bohatera i gości; scene mówi im, która jest chwila i czyja to kolej
  const scene = { T: 0, beat: 0, k: 0 }, act = (T, beat, k) => { scene.T = T; scene.beat = beat; scene.k = k; };
  const wowPose = () => { to.fill(0); to[TALL] = 1.08; to[LEAN] = 0.2; to[NOD] = 0.1; hands(3, 8, 11.4, 3, 8, -11.4); feet(-1, 1.6, 5, 4, 1.6, -5); };      // przestraszył się trzasku
  const cheerPose = () => {                        // patrzy w niebo i podskakuje z rękami w górze
    const h = hopAt(scene.beat), w = Math.sin(scene.T * 0.24 + scene.k * 2); plainPose(); to[NOD] = 0.42; to[UP] = -2 + 2.8 * h; to[TILT] = 0.14 * w; to[SWAY] = 0.12 * w; to[SIDE] = 1.4 * w;
    hands(0.6, 12 + w, 10.6 + 1.6 * w, 0.6, 12 - w, -10.6 + 1.6 * w);
  };
  const quakePose = () => {                        // ziemia się trzęsie: łapie równowagę na ugiętych nogach
    const w = Math.sin(scene.T * 0.8 + scene.k * 2), v = Math.sin(scene.T * 0.57 + scene.k); to.fill(0); to[TALL] = 0.97; to[UP] = -3.4 + 0.8 * w; to[SIDE] = 1.4 * v; to[ROLL] = 0.1 * v;
    to[SWAY] = -0.18 * v; to[TILT] = 0.16 * w;
    hands(1 + 2 * v, -0.6 + 4 * w, 12, 1 - 2 * v, -0.6 - 4 * w, -12); feet(1, 0, 6, 1, 0, -6);
  };
  const floatPose = () => {                        // leci: macha ręką do widza, a nogi pedałują w powietrzu
    const { T, k } = scene, w = Math.sin(T * 0.15 + k * 1.7), v = Math.cos(T * 0.12 + k); to.fill(0); to[TALL] = 1.03; to[NOD] = 0.08; to[TILT] = 0.18 * w; to[SWAY] = 0.14 * v; to[LEAN] = 0.06 * v;
    hands(4 + v, 9.4, 9 + 3 * Math.sin(T * 0.36 + k), 2, 1 + 4 * w, -12); feet(4 * v, 2 + 2 * w, 5, -4 * v, 2 - 2 * w, -5); to[RFT] = -0.3 + 0.3 * w; to[LFT] = -0.3 - 0.3 * w;
  };
  const closing = (body) => {                      // kolejne pozy końca, każda przechodzi w następną
    const { T } = scene; body.lay(smoothstep(10, 22, T), cheerPose); body.lay(smoothstep(60, 67, T), quakePose); body.lay(smoothstep(BURST, BURST + 9, T), floatPose);
  };

  // ==========================================================================
  //  Ruch bohatera
  // ==========================================================================
  const YAW = 0.86, RUN_YAW = 0.5;                 // tak bardzo jest obrócony do widza, gdy stoi i gdy biegnie (rad)
  // Długi krok: stopa stoi przez STANCE cyklu i wtedy nie rusza się względem ziemi; między krokami obie nogi są w powietrzu
  const CYCLE = 74, STANCE = 0.2, STEP = CYCLE * STANCE / 2, TAKEOFF = 0.3;
  const HEIGHT = 1.34, PEAK = HAT[1] + TIP - NECK;                               // najwyżej tyle klocków ma od ziemi po pompon; o tyle pikseli pompon jest nad szyją
  const ACTS = [["horn", 2.7], ["loop", 3], ["bow", 2.2]];
  const EMBER = ["#fffbe0", "#ffdc4a", "#ff9a1e", "#ff5a1c"].map((s) => VX.dye(s)), SHRED = ["#ff70b0", "#84ffd8", "#ffe04a", "#ffffff"].map((s) => VX.dye(s)), ASH = VX.dye("#6a5a78"),
    RUBBLE = ["#8a3a24", "#d8824a"].map((s) => VX.dye(s));
  const SPARKLE = { g: -0.0035, drag: 0.94, bounce: 0.2, from: 1, grow: 0, fade: 0.4, spin: 0.1, tumble: true };

  VX.add("hero", (env) => {
    const { mesh, mat, dolls: [man] } = P.troupe(env, [HERO], { name: "hero", mat: figures(env) }), body = new Rubber(man, 5.2, BED), { p } = body, end = finale(env);
    outline(env, mesh, 0.7);
    const me = new Actor(env, { yaw: YAW, turn: 0.16, acts: ACTS, moved: settle });
    const squash = new Spring(4.2, 0.3), hatLag = new Spring(3.4, 0.26), tailLag = new Spring(2.6, 0.4), tailUp = new Spring(3, 0.4);
    const rays = Array.from({ length: RAYS }, (_, i) => man["ray" + i]), dizzy = [0, 1, 2].map((i) => man["dizzy" + i]), gone = new Float64Array(RAYS).fill(9);
    const vent = { back: 0.3, up: 0.36 }, head = { ahead: 0.1, up: 1.3 }, tip = new THREE.Vector3();
    let beat = 0, phase = 0, groove = 0, low = -1, shown = -1, mood = "", blown = -1, lastY = 0, steps = 0;

    function settle(x, y) { lastY = y; hatLag.set(y * N); tailLag.set(0); tailUp.set(0); }
    const look = (name) => { if (name !== mood) man.look("face", mood = name); };

    // ---------- taniec: osiem uderzeń na każdy krok ----------
    const MOVES = [
      () => {                                      // wykopy: noga w bok, przeciwna ręka w górę
        const u = even(beat), k = 1 - dipAt(beat), r = Math.floor(beat) % 2; feet(0.4, r ? 0 : 7 * k, r ? 3 : 7 + 3 * k, 0.4, r ? 7 * k : 0, r ? -7 - 3 * k : -3); to[UP] = -1.4 + 2.4 * k;
        hands(-4, lerp(-6, 9, u), lerp(12, 11, u), 3, lerp(12, -7, u), lerp(-8, -9, u)); to[SIDE] = lerp(-2, 2, u); to[ROLL] = lerp(0.16, -0.16, u); to[SWAY] = lerp(-0.3, 0.3, u);
        to[TILT] = lerp(0.2, -0.2, u);
      },
      () => {                                      // fala: idzie od jednej dłoni przez całe ciało do drugiej
        const w = beat * Math.PI * 0.5, r = Math.sin(w), m = Math.sin(w - 0.9), l = Math.sin(w - 1.8); hands(-3, r * 8 - 1, 12.4, 0, l * 8 - 1, -11.4); to[SWAY] = Math.sin(w - 1.4) * -0.32;
        to[ROLL] = m * 0.14; to[TILT] = Math.sin(w - 2) * 0.24; to[SIDE] = m * 2.4; to[UP] = -1.4 + Math.cos(w * 2) * 0.8; to[BEND] = Math.sin(w * 2 - 0.6) * 0.1;
      },
      () => {                                      // kolanka: pięty raz do środka, raz na zewnątrz, jedna dłoń na kolanie, a zimny ogień kręci kółka nad głową
        const u = even(beat * 2), w = beat * Math.PI; feet(0.6, 0, lerp(5.4, 2.4, u), 0.6, 0, -lerp(5.4, 2.4, u)); hands(-3 + 2.4 * Math.cos(w), 8 + 2.4 * Math.sin(w), 11, 7, -11, -5);
        to[UP] = -4.4 + 0.8 * u; to[LEAN] = -0.3; to[BEND] = 0.1; to[NOD] = 0.2; to[TILT] = 0.12 * Math.cos(Math.PI * held(beat / 2));
      },
      () => {                                      // twist: biodra w jedną stronę, ramiona w drugą, wolna dłoń na biodrze, a ogień zatacza łuk od kolana do czapki
        const s = Math.cos(Math.PI * held(beat / 2)); hands(-4, 1 + 8 * s, 12.6, 1.6, -5.4, -6.4);
        to[SIDE] = 2.6 * s; to[TWIST] = 0.4 * s; to[SPIN] = -0.4 * s; to[TILT] = 0.16 * s; to[UP] = -2 * dipAt(beat); to[LEAN] = -0.06;
      },
      () => {                                      // hop w bok, obie ręce w górze
        const s = Math.cos(Math.PI * held(beat / 2)), h = hopAt(beat); hands(1, 11 + 1.6 * h, 10.4, 0, 11 + 1.6 * h, -9.8); to[SIDE] = 2.8 * s; to[UP] = -2 + 2 * h; to[ROLL] = -0.1 * s;
        to[TILT] = 0.18 * s;
        feet(0.4, 2.4 * h, 3.6 + 3 * s, 0.4, 2.4 * h, -3.6 + 3 * s);
      },
    ];
    // ---------- gesty ----------
    const blast = () => Math.max(pulse(me.actT, 0.5, 1.1), pulse(me.actT, 1.25, 2.1)) ** 0.5, lift = () => smoothstep(0.45, 0.8, me.actT) * (1 - smoothstep(1.5, 1.9, me.actT));
    const POSES = {
      horn() {                                     // trąbka: wdech, a potem dwa długie dmuchnięcia
        const near = smoothstep(0, 0.3, me.actT) * (1 - smoothstep(2.2, 2.6, me.actT)), blow = blast(); to[LX] = lerp(to[LX], 10.6, near); to[LY] = lerp(to[LY], 4.6, near);
        to[LZ] = lerp(to[LZ], -1.4, near);
        to[NOD] = 0.14 * near + 0.16 * blow; to[BEND] = -0.1 * near + 0.16 * blow; to[UP] = -1.4 * near; to[TILT] = to[SWAY] = to[ROLL] = 0;
        to[TURN] = -0.72 * near;                   // bokiem, żeby było widać, jak trąbka się rozwija
      },
      loop() {                                     // rysuje iskrami kółka w powietrzu
        const w = me.actT * TAU * 1.1, near = smoothstep(0, 0.35, me.actT); to[RX] = lerp(to[RX], 3.4 * Math.cos(w) - 6, near); to[RY] = lerp(to[RY], 5 * Math.sin(w) - 1, near);
        to[RZ] = lerp(to[RZ], 11 - 4 * Math.cos(w), near);
        to[LX] = lerp(to[LX], -3, near); to[LY] = lerp(to[LY], -7, near); to[LZ] = lerp(to[LZ], -9, near); to[SWAY] = 0.1 * Math.cos(w) * near; to[NOD] = 0.12 * near; to[TILT] = 0.1 * Math.sin(w);
      },
      bow() {                                      // zdejmuje czapeczkę, przyciska ją do serca i się kłania
        const k = lift(), near = smoothstep(0, 0.4, me.actT); to[LX] = lerp(to[LX], lerp(-0.5, 6, k), near); to[LY] = lerp(to[LY], lerp(13.4, -11, k), near);
        to[LZ] = lerp(to[LZ], lerp(-5, -1.5, k) - 5 * Math.sin(Math.PI * k), near);
        to[LEAN] = -0.3 * k; to[NOD] = -0.24 * k; to[UP] = -1.6 * k; to[RX] = lerp(to[RX], -6, k); to[RY] = lerp(to[RY], -4, k); to[RZ] = lerp(to[RZ], 9, k);
      },
    };
    // ---------- ruch ----------
    const runPose = () => {                        // ręce i nogi na zmianę, ciało skacze; zimny ogień niesie z tyłu jak pochodnię, żeby nie zasłaniał twarzy
      const g = phase * TAU, w = Math.cos(g - 0.6); to.fill(0, 0, RFX); to[TALL] = 1 + 0.05 * Math.cos(2 * g); to[UP] = 1.6 - 1.7 * Math.cos(2 * (g - STANCE * Math.PI)); to[LEAN] = -0.24;
      to[BEND] = 0.02; to[NOD] = 0.2;
      to[TWIST] = 0.3 * w; to[SPIN] = -0.5 * w; to[ROLL] = 0.07 * Math.sin(g); hands(-7 - 4 * w, -1.4 + 2 * w, 9.6, 9.4 * w, -5.6 + 4 * w * w, -5.8);
    };
    const pushPose = () => { to[LEAN] = -0.34; to[BEND] = 0.1; to[NOD] = 0.1; to[UP] = -1.4; to[TWIST] = to[SPIN] = 0; hands(-6, -1, 12, 11.4, 0.4, -4); };
    const risePose = () => { to.fill(0, 0, RFX); to[TALL] = 1.08; to[LEAN] = -0.08; to[NOD] = 0.3; hands(1, 13, 10.6, 1, 13, -10.6); feet(-6, 3.6, 3, -1, 1, -3.4); to[RFT] = -0.9; to[LFT] = -0.6; };
    const fallPose = () => {                       // ręce młócą jak wiatraki, nogi pedałują
      const w = VX.clock.t * 15, x = 5 * Math.cos(w), y = 5 * Math.sin(w), u = Math.cos(w * 0.8), v = Math.sin(w * 0.8); to.fill(0, 0, RFX); to[TALL] = 1.04; to[LEAN] = 0.1; to[NOD] = -0.24;
      hands(x, 5 + y, 9.4, -x, 5 - y, -9.4);
      feet(4 * u, 2 + 2 * v, 4, -4 * u, 2 - 2 * v, -4); to[RFT] = 0.3; to[LFT] = 0.3;
    };
    const sitPose = () => {                        // siada, nogi przed siebie, podpiera się ręką i pokazuje język
      const k = pulse(me.kickT, 0, 0.3); to.fill(0); to[TALL] = 1; to[UP] = -10.2 + k * 3.4; to[AHEAD] = -6; to[LEAN] = 0.12 + k * 0.08; to[NOD] = -0.1; to[TILT] = 0.12 * Math.sin(VX.clock.t * 5);
      to[TURN] = 0.2;
      hands(-4, 0.6 + k * 3, 12, -3.6, -5, -6.6); feet(7.4, 0.4 + 1.2 * dipAt(beat), 4.2, 7.4, 0.4 + 1.2 * dipAt(beat + 0.5), -4.2); to[RFT] = to[LFT] = 1.2;
    };
    // pod niskim sufitem
    const tuckPose = () => {
      to[UP] = Math.min(to[UP], -3); to[LEAN] = Math.min(to[LEAN], -0.34); to[BEND] = -0.12; to[NOD] = 0.32; to[SWAY] = to[ROLL] = to[TILT] = 0; hands(-5, -8, 12.4, 5, -9, -7);
    };
    const ouchPose = () => { to.fill(0, 0, RFX); to[TALL] = 1.12; to[LEAN] = 0.2; to[NOD] = 0.2; to[UP] = 1; hands(1, 11, 11.6, 1, 11, -11.6); feet(4, 1.6, 7.6, -3, 1.6, -7.6); };
    const joyPose = () => { const w = me.joyT * 16; hands(1, 12 + Math.sin(w), 10.6, 1, 12 + Math.cos(w), -10.6); to[NOD] = 0.16; };
    // krok: stopa, która stoi, cofa się dokładnie tak szybko, jak ciało idzie do przodu
    function gait() {
      const k = Math.max(me.walk, me.push * 0.6), way = env.world.hero.vx * me.near < 0 ? -1 : 1, cos = Math.cos(me.yaw), sin = -Math.sin(me.yaw); if (k <= 0) return;
      for (let i = 0; i < 2; i++) {
        const r = (phase + i * 0.5) % 1, f = i * 4 + RFX, z = i ? -2.6 : 2.6; let ahead = STEP * (1 - 2 * r / STANCE), high = 0, tilt = 0;
        if (r >= STANCE) {                         // w powietrzu: najpierw pięta wysoko z tyłu, potem noga daleko do przodu
          const v = (r - STANCE) / (1 - STANCE), kick = Math.sin(TAU * v); high = Math.sin(Math.PI * v); ahead = STEP * (smoothstep(0, 1, v) * 2 - 1) - kick * (kick > 0 ? 5.4 : 2.6);
          tilt = high * (1.8 * v - 1.2);
        }
        const reach = (ahead - 1.7) * way; p[f] = lerp(p[f], reach * cos, k); p[f + 1] = lerp(p[f + 1], high * 6.6, k); p[f + 2] = lerp(p[f + 2], z + reach * sin, k);
        p[f + 3] = lerp(p[f + 3], tilt, k);
      }
    }

    // ---------- rzeczy, które nosi ----------
    // czapeczka: podskakuje przy trafieniu, a przy ukłonie i pod niskim sufitem idzie w dłoń
    function wearHat(on) {
      const jump = 9 * Math.sin(Math.PI * clamp(me.hurtT / 0.6, 0, 1)) ** 2 * on, doff = Math.max(me.doing === "bow" ? me.act * lift() : 0, low) * on, { hat, head: skull } = man;
      hat.quaternion.setFromEuler(angles.set(0.16, 0, 0.2 + curb(hatLag.lag * 0.03, 0.3) - doff * 0.5)).premultiply(skull.quaternion);
      hat.position.set(HAT[0], HAT[1] - NECK + jump + curb(Math.max(0, hatLag.lag) * 0.1, 1.4), 0).applyQuaternion(skull.quaternion).add(skull.position);
      if (doff > 0) { hat.position.lerp(body.palm(tip, 1), doff); hat.position.x += 9 * Math.sin(Math.PI * low); }
    }
    // zimny ogień: tyle promieni, ile żyć; zgaszony promień jeszcze raz błyska
    function burn(t) {
      const life = me.dead ? 0 : clamp(Math.ceil(RAYS * env.world.life / env.world.maxLife), 0, RAYS); if (life !== shown) man.look("star", life ? "lit" : "out"); shown = life;
      for (let i = 0; i < RAYS; i++) {
        const wild = 0.8 + 0.3 * hash(Math.floor(t * 16), i, 7); rays[i].rotation.z = i / RAYS * TAU; rays[i].scale.set(1, i < life ? wild : 1.5 * pulse(gone[i], 0, 0.24), 1);
      }
      man.star.getWorldPosition(tip);
    }
    function play(long, on) {                      // trąbka przy ustach
      man.show("horn", on > 0.05); if (on <= 0.05) return;
      // dmie w górę, jak fanfara
      const { horn, paper, head: skull } = man; horn.position.set(R + 0.4, FACE - 3.6 - NECK, 0).applyQuaternion(skull.quaternion).add(skull.position);
      horn.quaternion.setFromEuler(angles.set(0, 0, 0.3 + 0.42 * long)).premultiply(skull.quaternion);
      paper.scale.set(0.12 + 0.88 * long, 1, 1); man.curl.position.set(2.2 + UNROLL * (0.12 + 0.88 * long), 0.2, 0); man.curl.rotation.z = -long * 0.6 + Math.sin(VX.clock.t * 60) * 0.1 * long;
    }

    // ---------- na żywo ----------
    function live(dt, T) {
      const { world } = env, h = world.hero, t = VX.clock.t, on = T < 0 ? 0 : smoothstep(0, 6, T), calm = 1 - on, { near, side, s, spin, fall, hurtT, joyT, idleT } = me, { x: hx, y: hy } = env.hero;
      if (me.started) phase = TAKEOFF; phase = (phase + Math.abs(me.dx) * N / CYCLE + me.push * dt * 1.6) % 1;
      if (me.turned && me.ground) squash.v -= 2;
      groove = approach(groove, idleT > 0.3 ? 1 : 0, idleT > 0.3 ? 5 : 14, dt);
      const free = T < 0 ? room(world, hy, hx - 0.25, hx + 0.25, 0.9) : 9, want = clamp((1.6 - free) / 0.5, 0, 1); low = low < 0 ? want : approach(low, want, want > low ? 22 : 9, dt);
      const ouch = smoothstep(0, 0.1, hurtT) * (1 - smoothstep(0.3, 0.55, hurtT)), joy = smoothstep(0, 0.1, joyT) * (1 - smoothstep(0.85, 1.1, joyT)),
        hop = (pulse(joyT, 0, 0.3) + pulse(joyT, 0.3, 0.56) * 0.7) * calm;
      const move = Math.floor(beat / 8), into = smoothstep(0, 0.8, beat - move * 8), M = MOVES.length, down = clamp(fall * 1.4 + 0.5, 0, 1);

      body.lay(1, plainPose); body.lay(1, torchPose); body.lay(groove * (1 - into), MOVES[(move + M - 1) % M]); body.lay(groove * into, MOVES[move % M]);
      if (me.act > 0) body.lay(me.act, POSES[me.doing]);
      body.lay(me.walk, runPose); gait(); body.lay(me.push, pushPose); body.lay(me.air * (1 - down), risePose); body.lay(me.air * down, fallPose);
      body.lay(low * (1 - me.duck), tuckPose); body.lay(me.duck, sitPose); body.lay(ouch, ouchPose); body.lay(joy, joyPose);
      if (on) { act(T, beat, 0); body.lay(on, wowPose); closing(body); }
      squash.to(0, dt); p[TALL] = clamp(p[TALL] + squash.x * (1 - 0.6 * low) * calm, 0.7, 1.24); p[UP] += (p[TALL] - 1) * 6 + hop * 5 + spin * 1.4 * me.walk;
      if (hop) { p[RFY] += hop * 4; p[LFY] += hop * 4; }
      p[TURN] += (0.4 - 0.1 * me.walk) * calm;

      const angle = lerp(me.angle, -Math.PI / 2 + 0.3 * near, on), lag = (hy - lastY) * N * 0.2; man.turn.rotation.y = angle; lastY = hy; hatLag.to(hy * N + p[UP], dt);
      if (T < 0) { me.place(man.root); man.root.rotation.z = 0; man.root.scale.setScalar(PX); }
      else { const u = clamp(T / 15, 0, 1); end.carry(man.root, 0, lerp(end.from.x, end.land.x, smoothstep(0, 1, u)), lerp(end.from.y, end.land.y, u * u) + 2 * u * (1 - u), 0, 20); }
      body.lid = T < 0 ? Math.min(HEIGHT, free - 0.03) * N - (man.root.position.y - hy) * N : 60;
      body.show(dt, PEAK - low * (TIP - 0.8), clamp(me.dx * near * N * 0.24, -1.6, 1.6), clamp(lag, -1.6, 1.6), s); wearHat(calm);
      const speed = clamp(Math.abs(h.vx) / 4.2, 0, 1) * (me.ground || me.air > 0.5 ? 1 : 0) * calm, blowing = 0.16 + tailLag.to(speed * 1.25 + 0.1 * Math.sin(t * 9) * speed, dt) +
        Math.max(0, tailUp.to(clamp(h.vy / 9, -1, 1) * calm, dt)) * 1.5 + 0.08 * Math.sin(t * 3.1);
      man.scarfA.position.set(-3.6, 2.8, 1.4 * side).applyMatrix4(whole);      // gdy siedzi, koniec szalika leży za nim, a nie w ziemi
      man.scarfA.rotation.set(0.1 * side, 0, -Math.max(blowing, Math.acos(clamp((man.scarfA.position.y - 2.4) / 12, -1, 1))));
      man.scarfB.rotation.z = -0.3 * tailLag.x - 0.24 * Math.sin(t * 7 - 1) * (0.3 + tailLag.x);
      body.hold(man.wand, 0, -0.2 - 0.5 * me.walk * calm, 1, 0.3, WAND, RAY + 1.6); man.star.position.set(0, WAND, 0).applyQuaternion(man.wand.quaternion).add(man.wand.position);
      man.star.rotation.set(0, -angle, t * 0.7);
      const toot = me.doing === "horn" ? me.act * smoothstep(0.1, 0.3, me.actT) * (1 - smoothstep(2.2, 2.5, me.actT)) * calm : 0, long = toot * blast(); play(long, toot);
      for (const o of dizzy) o.scale.setScalar(0);
      if (T >= 0) look(T < 12 ? "wide" : T < 60 ? (Math.floor(beat / 2) % 2 ? "joy" : "up") : T < RIDE + 6 ? "wide" : me.blink ? "shut" : "joy");
      else look(hurtT < 0.45 ? "ouch" : joyT < 1.1 ? "joy" : me.duck > 0.5 ? "cheek" : long > 0.1 ? "blow" : me.air > 0.6 && h.vy > 8 ? "wide" : me.blink ? "shut" :
        groove > 0.5 && Math.floor(beat / 4) % 3 === 0 ? "joy" : me.walk > 0.4 || me.air > 0.4 ? "glad" : "open");
    }
    // ---------- po śmierci: rozsypuje się na patyki, a nad głową krążą mu gwiazdki ----------
    function fallen(dt) {
      const { deadT } = me, t = VX.clock.t, k = smoothstep(0.5, 0.8, deadT); if (deadT <= dt) body.keep();
      me.place(man.root); man.turn.rotation.y = lerp(me.angle, -Math.PI / 2, smoothstep(0, 0.4, deadT)); body.spill(deadT); man.show("horn", false);
      for (let i = 0; i < 3; i++) {
        const w = t * 2.6 + i / 3 * TAU, o = dizzy[i]; o.position.set(4 + 4 * Math.cos(w), 18.6 + 1.2 * Math.sin(w * 2), -8 + 9 * Math.sin(w)); o.rotation.set(0, Math.PI / 2, w);
        o.scale.setScalar(k * 0.8);
      }
      look(deadT < 0.7 ? "ouch" : t % 3.1 < 0.13 ? "shut" : "up");
    }

    return {
      vent, head,
      update(dt) {
        const T = end.now(), { hero } = env; beat = VX.clock.t * TEMPO; for (let i = 0; i < RAYS; i++) gone[i] += dt;
        me.yaw = approach(me.yaw, me.moving || me.pushing ? RUN_YAW : YAW, 8, dt); me.step(dt); me.light(mat); mesh.castShadow = T < BURST;
        if (me.dead) fallen(dt); else live(dt, T);
        burn(VX.clock.t); man.head.getWorldPosition(a); head.ahead = (a.x - hero.x) * me.near; head.up = a.y - hero.y + 0.55; vent.up = lerp(0.42, 0.08, me.duck); vent.back = lerp(0.24, 0.4, me.duck);
      },
      reset() {
        shown = -1; if (!me.reset()) return;
        phase = groove = 0; low = -1; me.yaw = YAW; squash.set(0); body.fresh = true; gone.fill(9); me.light(mat);
      },
      on(type, data) {
        me.on(type, data);
        if (type === "land") squash.v -= clamp((data && data.vy || 0) / 12, 0.2, 1) * 4.6;
        if (type === "jump") squash.v += 2.4;
        if (type === "fart") squash.v += 1.6;
        if (type !== "hurt" || data && data.usedDiamond) return;
        const i = clamp(Math.ceil(RAYS * env.world.life / env.world.maxLife), 0, RAYS - 1); gone[i] = 0;
        for (let k = 0; k < 10; k++) {
          const w = k * 2.4;
          env.parts.fx.spawn(SPARKLE, tip.x, tip.y, tip.z + 0.05, Math.cos(w) * 0.06, 0.03 + Math.sin(w) * 0.05, 0.02 * Math.cos(w * 3), 0.05 + 0.04 * hash(k, 2), 24 + 14 * hash(k, 3),
            EMBER[k % 4], 1);
        }
      },
      // iskry sypią się z ognia tym gęściej, im więcej ma żyć; z trąbki leci garść konfetti, a zgaszony ogień dymi
      tick() {
        steps++; const { spawn } = env.parts.fx, { SMOKE, FLAKE } = VX.bits;
        if (me.dead && me.deadT > 0.7 && steps % 16 === 0) spawn(SMOKE, tip.x, tip.y + 0.04, tip.z, 0.002 * Math.sin(steps), 0.012, 0, 0.05, 50, ASH);
        if (shown > 0 && end.T < LEAVE && hash(steps, 3) < 0.22 + 0.13 * shown) {
          const w = hash(steps, 1) * TAU, v = 0.02 + 0.035 * hash(steps, 2);
          spawn(SPARKLE, tip.x + Math.cos(w) * 0.08, tip.y + Math.sin(w) * 0.08, tip.z, Math.cos(w) * v, Math.sin(w) * v + 0.014, 0.01 * Math.cos(w * 5), 0.028 + 0.026 * hash(steps, 4),
            14 + 12 * hash(steps, 5), EMBER[steps % 4], 1);
        }
        const no = me.act > 0.5 && me.doing === "horn" && end.T < 0 ? me.actT > 1.35 ? 1 : me.actT > 0.6 ? 0 : -1 : -1;
        if (no > blown) {
          man.curl.getWorldPosition(a); for (let k = 0; k < 7; k++) {
            const w = hash(steps, k) * TAU, u = hash(k, steps, 2), v = hash(k, steps, 3);
            spawn(FLAKE, a.x, a.y, a.z, me.near * (0.03 + 0.03 * u) + Math.cos(w) * 0.02, 0.04 + 0.04 * v, 0.03 + Math.sin(w) * 0.02, 0.06, 50 + 30 * hash(k, 4), SHRED[k % 4], 0.3, 0.2);
          }
        }
        blown = no;
      },
    };
  }, "mars");

  // ==========================================================================
  //  Ruch gości i pułapki
  // ==========================================================================
  const STAND = -0.85;                            // goście stoją krok za ścieżką, żeby bohater przeszedł przed nimi
  const SEEN = 6, WAVE = 4, GAP = 0.8;            // z ilu klocków gość śmieje się do bohatera, z ilu mu macha i ile miejsca robi, gdy ten go zasłania
  const DANCES = {
    "Grażynka"(t, w) {                             // walczyk: krok w bok, suknia się kołysze, a torebka lata za ręką
      const s = Math.cos(Math.PI * held(t / 2)), k = dipAt(t); hands(4, 7 + 3 * s, 9, 6, -6 + 3 * k, -8); to[SIDE] = 3 * s; to[ROLL] = -0.12 * s; to[SWAY] = 0.26 * s; to[TILT] = -0.24 * s;
      to[TWIST] = 0.34 * s; to[UP] = -1.8 * k; w.want = 0.5 * s;
      feet(0.4 + 2 * s, 2.4 * hopAt(held(t / 2)), 3 + 3 * s, 0.4 - 2 * s, 0, -3 + 3 * s);
    },
    [SOLDIER](t, w) {                              // musztra: maszeruje w miejscu, a co osiem uderzeń staje na baczność i salutuje
      const n = ((t % 8) + 8) % 8, salute = smoothstep(4, 4.4, n) * (1 - smoothstep(7.4, 8, n)), r = Math.floor(t) % 2, h = Math.sin(Math.PI * (t - Math.floor(t))) * (1 - salute),
        s = Math.cos(Math.PI * held(t)) * (1 - salute);
      feet(r ? 0.4 : 0.4 + 5 * h, r ? 0 : 7 * h, 3, r ? 0.4 + 5 * h : 0.4, r ? 7 * h : 0, -3); hands(lerp(-7 * s, 6.4, salute), lerp(-8.6, 8.4, salute), lerp(5.6, 6.6, salute), 7 * s, -8.6, -5.6);
      to[UP] = -1.2 * h; to[LEAN] = 0.05; to[NOD] = 0.06; w.want = 0.3;
    },
    "Gienio"(t, w) {                               // kaczuszki: dzióbki, skrzydełka, kuperek i klaskanie, po cztery uderzenia
      const n = Math.floor(((t % 16) + 16) % 16 / 4), k = dipAt(t), f = dipAt(t * 2), s = Math.cos(Math.PI * t), clap = lerp(6, 1.2, k); w.want = n === 2 ? -0.6 : 0.25;
      if (n === 0) hands(9, 0.4 + 2 * f, 5.4, 9, 0.4 + 2 * f, -5.4); else if (n === 1) hands(1, -3 + 5 * f, 9, 1, -3 + 5 * f, -9); else if (n === 2) hands(3, -3, 8, 3, -3, -8);
      else hands(10, -2, clap, 10, -2, -clap);
      if (n === 2) { to[UP] = -4.6 + 0.8 * f; to[TWIST] = 0.5 * s; to[SPIN] = -0.6 * s; to[LEAN] = -0.24; to[NOD] = 0.2; } else { to[UP] = -2.2 * k; to[TILT] = 0.16 * Math.cos(Math.PI * held(t)); }
    },
    "Gienia"(t, w) {                               // dyryguje chochlą, a co osiem uderzeń robi pełny obrót
      const n = ((t % 8) + 8) % 8, u = smoothstep(5, 7, n), s = Math.cos(Math.PI * held(t)), k = dipAt(t), h = 2.6 * hopAt(t), r = Math.floor(t) % 2;
      hands(6, 9 + 3 * s, 7 - 3 * s, 2, lerp(-7, 2, u * (1 - smoothstep(7, 8, n))), -9);
      to[UP] = -2 * k; to[SIDE] = 1.6 * s; to[SWAY] = 0.18 * s; to[TILT] = 0.2 * s; feet(0.4, r ? h : 0, 3.6, 0.4, r ? 0 : h, -3.6); w.want = 0.2; w.whirl = u * TAU;
    },
  };
  const wavePose = (g) => {                        // macha ręką z dala od bohatera; żołnierz drugą ręką salutuje
    const { t } = VX.clock, v = Math.sin(t * 11) * 4, away = g.s > 0; to.fill(0, 0, RFX); to[TALL] = 1; to[UP] = 0.6 * Math.sin(t * 8) - 0.6; to[NOD] = 0.1; feet(0.4, 0, 3.6, 0.4, 0, -3.6);
    if (g.name === SOLDIER) hands(6.4, 8.4, 6.6, 3, 11, -8 - v); else if (away) hands(3, -6, 6, 3, 11, -8 - v); else hands(3, 11, 8 + v, 3, -6, -6);
  };

  VX.add("foes", (env) => {
    const { world } = env, foes = world.foes, casts = foes.map((f) => f.kind === "trap" ? TRAP : GUESTS[f.name]), { mesh, dolls } = P.troupe(env, casts, { name: "foes", mat: figures(env) }),
      end = finale(env);
    const guests = foes.map((f, i) => f.kind === "trap" ? null : {
      body: new Rubber(dolls[i], 4.6), i, name: f.name, was: f.t, now: f.t, s: 0, close: 0, aside: 0, side: 1, whirl: 0, want: 0, swing: new Spring(1.7, 0.16), flare: new Spring(2, 0.2), mood: "",
    }).filter(Boolean), traps = foes.map((f, i) => f.kind === "trap" ? i : -1).filter((i) => i >= 0); let steps = 0;
    // ciepła poświata za chrupkiem, która powoli oddycha
    const LURE = 0.85, halo = VX.halos(env, traps.map((i) => ({
      at: [world.x(foes[i].x) + 0.5, world.y(foes[i].y) - 1 + BAIT[1] * PX, -0.4], r: 1.45, color: "#ffc860", power: LURE, beat: 0.3, speed: 0.3, cover: 0.6, pull: 0,
    }))); halo.mesh.name = "mars bait glow";
    const read = (fresh) => { for (const g of guests) { const f = env.world.foes[g.i]; if (f) { g.was = fresh ? f.t : g.now; g.now = f.t; } } };

    function dance(g, dt, T) {
      const { body, i } = g, { p } = body, doll = dolls[i], f = env.world.foes[i]; if (!f) return;
      const x = world.x(f.x) + 0.5, y = world.y(f.y) - 1; if (T < 0) { doll.root.position.set(x, y, STAND); doll.root.rotation.z = 0; doll.root.scale.setScalar(PX); }
      if (T < 0 && Math.abs(x - env.look.x) > env.frame.cols / 2 + 3 && !body.fresh) return;      // nikt go nie widzi
      const clock = VX.clock.t, on = T < 0 ? 0 : smoothstep(0, 8, T), beat = (lerp(g.was, g.now, env.step) + Math.max(0, T)) / 60 * TEMPO, dx = env.hero.x - x;
      const seen = Math.abs(dx) < SEEN && Math.abs(env.hero.y - y) < 3 && T < 0, by = seen && Math.abs(dx) < WAVE; g.close = approach(g.close, by ? 1 : 0, 6, dt); g.whirl = 0;
      // odskakuje tak, żeby bohater nigdy nie stał przed nim; tabliczka zostaje na miejscu
      const covered = seen && Math.abs(dx) < GAP; if (!covered) g.side = dx > 0 ? -1 : 1; else if (dx * g.side > 0.2) g.side = -g.side;
      const step = covered ? clamp(dx + g.side * GAP, -GAP, GAP) : 0; g.aside = body.fresh ? step : approach(g.aside, step, 9, dt);
      doll.turn.position.set(g.aside * N, 6 * smoothstep(0.04, 0.4, Math.abs(step - g.aside)), 0);
      body.lay(1, plainPose); to = body.goal; to.set(p); DANCES[g.name](beat, g); p.set(to); body.lay(g.close, wavePose, g); if (on) { act(T, beat, i * 2); body.lay(on, cheerPose); closing(body); }
      g.s = approach(g.s, seen ? (dx > g.aside ? 0.42 : -0.42) : g.want * 0.6 * (1 - on), 7, dt); doll.turn.rotation.y = -Math.PI / 2 + g.s * Math.PI / 2 + g.whirl * (1 - g.close) * (1 - on);
      if (T >= 0) end.carry(doll.root, i * 2, x, y, STAND, 20);
      body.show(dt, 0, 0, 0, 1); const swing = g.swing.to(p[ROLL] * 1.4 + p[TWIST] * 0.8, dt); g.flare.to(p[SIDE] * 0.06, dt);
      if (doll.skirt) { const wide = 1 + 0.06 * Math.abs(g.flare.lag); doll.skirt.rotation.x = curb(g.flare.lag * 1.6, 0.24); doll.skirt.scale.set(wide, 1, wide); }
      if (doll.bag) { doll.bag.position.copy(doll.handL.position); doll.bag.rotation.set(curb(swing * 1.6, 0.7), 0.4, curb(g.swing.lag * 1.4, 0.6)); }
      if (doll.spoon) body.hold(doll.spoon, 0, 0.3, 1, 0.5 * Math.cos(Math.PI * held(beat)), 14, 0);
      if (doll.rollers) doll.rollers.scale.set(1, 1 + 0.1 * dipAt(beat), 1);
      const blink = (clock + i * 1.37) % 3.9 < 0.13, up = T >= 0 && (T < 60 ? Math.floor(beat / 2 + i) % 2 === 0 : T < RIDE + 6), mood = up ? "up" : seen || T >= 0 ? "joy" : blink ? "shut" : "open";
      if (mood !== g.mood) doll.look("face", g.mood = mood);
      // po wybuchu balony odlatują z tabliczką
      const fly = Math.max(0, T - BURST); doll.sign.rotation.z = 0.024 * Math.sin(clock * 0.8 + i * 2); doll.sign.position.y = fly * fly * 0.35; doll.sign.scale.setScalar(fly > 50 ? 0 : 1);
      for (let k = 0; k < 2; k++) doll["balloon" + k].rotation.z = (k ? -0.12 : 0.12) + 0.07 * Math.sin(clock * 1.3 + i * 1.7 + k * 2.2);
    }
    // pułapka: chrupek się kołysze, ale zawsze widać, że to litera C; gdy ktoś jej dotknie, pałąk się zatrzaskuje, deska podskakuje, a chrupek ucieka w niebo
    function snap(i, T) {
      const { root, board, arch: bow, bait } = dolls[i], f = env.world.foes[i], clock = VX.clock.t; if (!f) return;
      const x = world.x(f.x) + 0.5, y = world.y(f.y) - 1, shut = clamp(T / 4, 0, 1), jump = pulse(T, 1, 13), up = Math.max(0, T);
      if (T < 0) { root.position.set(x, y, 0); root.rotation.z = 0; root.scale.setScalar(PX); } else end.carry(root, 10, x, y, 0, 10);
      const clap = smoothstep(RIDE, RIDE + 20, T) * (0.5 + 0.5 * Math.sin(T * 0.5)); board.rotation.x = SLOPE - jump * 0.2; board.position.y = 1.6 + jump * 7;
      bow.rotation.x = lerp(lerp(OPEN + 0.02 * Math.sin(clock * 5), SHUT, shut * shut) - pulse(T, 4, 9) * 0.35, -1.3, clap);
      bait.position.set(BAIT[0], BAIT[1] + Math.sin(clock * 2) * 1.1 + up * 5 + up * up * 0.9, BAIT[2] + up * 0.8);
      bait.rotation.set(up * 0.3, 0.45 * Math.sin(clock * 1.2) - 0.2, 2.05 + 0.1 * Math.sin(clock * 0.8));
      bait.scale.setScalar(up > 30 ? 0 : BIG * (1 + 0.03 * Math.sin(clock * 3))); halo.power(traps.indexOf(i), LURE * (1 - smoothstep(0, 6, T))); halo.mesh.visible = T < 6;
    }
    return {
      dolls,
      reset() { read(true); for (const g of guests) { g.s = g.close = g.aside = g.whirl = 0; g.body.fresh = true; g.swing.set(0); g.flare.set(0); } },
      update(dt) { const T = end.now(); mesh.castShadow = T < BURST; for (const g of guests) dance(g, dt, T); for (const i of traps) snap(i, T); },
      // nad chrupkiem co chwilę coś błyśnie
      tick() {
        read(false); steps++; if (steps % 46 || end.T >= 0) return;
        for (const i of traps) {
          const f = env.world.foes[i], w = hash(steps, 4) * TAU;
          if (f) env.parts.fx.spawn(VX.bits.TWINK, world.x(f.x) + 0.5 + Math.cos(w) * 0.3, world.y(f.y) - 0.42 + Math.sin(w) * 0.16, 0.4, 0, 0.002, 0, 0.05, 30, EMBER[0], 1);
        }
      },
    };
  }, "mars");

  // ==========================================================================
  //  Koniec Marsa: chrupki z nieba, pękająca skorupa, wybuch i czarna dziura
  // ==========================================================================
  // Czarna dziura wygina cały świat: im punkt bliżej niej, tym szybciej się wokół niej kręci i tym prędzej w niej znika. Ten sam wzór na jej siłę
  // zna daleka pustynia w mars.js, która kruszy się, zanim dziura ją wygnie.
  // uHole = miejsce i siła 0..1 (czyta ją też niebo krainy), uBlast = miejsce wybuchu i jego siła: wszystko odpływa od niego i lekko się kołysze.
  const HOLE = { uHole: { value: [0, 0, -7, 0] }, uBlast: { value: [0, 0, 0, 0] } }, WARP = `
uniform vec4 uHole;
uniform vec4 uBlast;
vec3 blown( vec3 p ) {
  vec3 o = p - uBlast.xyz; float far = length( o );
  return p + uBlast.w * ( o / ( far + 0.5 ) * 1.5 * exp( -far * 0.06 ) + 0.4 * vec3( sin( p.y * 0.31 + p.z * 0.47 ), 1.4 + sin( p.x * 0.37 + p.z * 0.29 ), sin( p.x * 0.23 + p.y * 0.41 ) ) );
}
vec3 sink( vec3 p, float k ) {      // k = jaka część drogi do dziury za nim
  vec3 d = p - uHole.xyz; float a = k * 4.4; d.xy = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * d.xy;
  return uHole.xyz + d * ( 1.0 - k );
}
vec3 warp( vec3 p ) {
  if ( uBlast.w <= 0.0 ) return p;
  p = blown( p ); float r = length( p - uHole.xyz ); return sink( p, smoothstep( 0.0, 1.0, uHole.w * 2.8 - r / 40.0 ) );
}
`;
  VX.theme("mars", { warp: { uniforms: HOLE, code: WARP } });

  // Skorupa to siatka samego gruntu z jeszcze jedną liczbą w każdym rogu: home = środek klocka, do którego należy, i liczba losowa tego klocka.
  // Dzięki temu pęka dokładnie ta ziemia, po której się chodziło. uBurst = miejsce wybuchu i kroki od niego, uQuake = pęknięcia 0..1,
  // uGulp = ciąg dziury dla samych brył 0..1: każda wpada w całości i w swojej chwili, więc nie rozciągają się w strzępy i szybko robią miejsce karuzeli.
  const CRUST = `
attribute vec4 home;
uniform vec4 uBurst;
uniform float uQuake, uGulp;
varying vec3 vRest;
varying vec3 vFace;
mat3 vxSpin( vec3 a, float t ) {
  float c = cos( t ), s = sin( t ), k = 1.0 - c;
  return mat3( c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s,
    a.y * a.z * k - a.x * s, c + a.z * a.z * k );
}
`, TURN_CODE = `
  vRest = position; vFace = abs( normal );
  vec3 vxOut = home.xyz - uBurst.xyz; float vxFar = length( vxOut ), vxGo = 1.0 - exp( -max( 0.0, uBurst.w - max( 0.0, vxFar - 5.0 ) * 0.25 ) * 0.06 );
  mat3 vxTurn = vxSpin( normalize( vec3( fract( home.w * 17.0 ), fract( home.w * 31.0 ), fract( home.w * 53.0 ) ) - 0.5 + 0.001 ), vxGo * ( 1.0 + 3.4 * fract( home.w * 7.0 ) ) );
  objectNormal = vxTurn * objectNormal;
`, MOVE_CODE = `
  transformed = home.xyz + vxTurn * ( transformed - home.xyz ) * ( 1.0 - 0.2 * vxGo );
  vec3 vxMid = home.xyz + normalize( vxOut + vec3( fract( home.w * 13.0 ) - 0.5, 0.2, 0.6 + 2.6 * fract( home.w * 3.0 ) ) ) * vxGo * ( 2.4 + 8.0 * fract( home.w * 11.0 ) );
  transformed += vxMid - home.xyz;
  transformed.y += uQuake * ( 1.0 - vxGo ) * 0.035 * sin( home.w * 40.0 + uTime * 47.0 );
`, GULP_CODE = `if ( uBlast.w > 0.0 ) {
    vec3 mid = blown( vxMid ); float r = length( mid - uHole.xyz ), k = smoothstep( 0.0, 1.0, uGulp * ( 0.75 + 0.9 * fract( home.w * 19.0 ) ) * 2.8 - r / 40.0 );
    at.xyz = sink( mid, k ) + ( at.xyz - vxMid ) * ( 1.0 - k );
  }`, CRACK_HEAD = `
uniform vec3 uCrack;
uniform float uQuake, uCool;
varying vec3 vRest;
varying vec3 vFace;
float vxDice( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
float vxZig( float x, float id ) { float i = floor( x ); return mix( vxDice( vec3( i, id, 4.0 ) ), vxDice( vec3( i + 1.0, id, 4.0 ) ), x - i ) * 2.0 - 1.0; }      // łamana -1..1
`, CRACK_CODE = `
  outgoingLight *= mix( vec3( 1.0 ), vec3( 0.66, 0.3, 0.24 ), uCool * vxGlow );      // żyły lawy w bryłach stygną: z żółtych robią się ciemnoczerwone
  if ( uCrack.z > 0.0 ) {
    vec3 at = floor( vRest * 32.0 ) / 32.0 + 0.0156;
    // główne szczeliny: kilka grubych, łamanych promieni z miejsca wybuchu
    vec2 p = at.xy - uCrack.xy + vec2( 0.4 * vxZig( at.z * 1.9 + 20.0, 11.0 ), 0.0 ); float r = length( p ), sector = floor( ( atan( p.y, p.x ) / 6.2831853 + 0.5 ) * 9.0 ), main = 9.0, warm = 0.0;
    for ( float i = -1.0; i < 1.5; i += 1.0 ) {
      float id = mod( sector + i + 9.0, 9.0 ), w = ( id + 0.15 + 0.7 * vxDice( vec3( id, 3.0, 5.0 ) ) ) / 9.0 * 6.2831853 - 3.14159265;
      float tip = uCrack.z * ( 11.0 + 9.0 * vxDice( vec3( id, 7.0, 1.0 ) ) ), bend = 0.75 * vxZig( r * 0.9, id ) + 0.3 * vxZig( r * 2.6, id + 20.0 ); vec2 way = vec2( cos( w ), sin( w ) );
      if ( dot( p, way ) > 0.0 ) {      // ku końcowi coraz cieńsza, a jej blask coraz słabszy
        float off = abs( p.x * way.y - p.y * way.x + bend * min( r, 1.4 ) ), reach = clamp( ( tip - r ) * 0.22, 0.0, 1.0 );
        main = min( main, off - 0.2 * ( 0.4 + 0.6 * uCrack.z ) * reach + step( tip, r ) ); warm = max( warm, reach * exp( -off * 3.0 ) );
      }
    }
    // boczne: cienkie, wzdłuż klocków, na które zaraz się rozpadnie; otwiera się ich coraz więcej
    vec3 bend = 0.07 * sin( at.yzx * 5.1 + at.zxy * 3.7 ) + 0.045 * sin( at.zxy * 13.0 + at.yzx * 11.0 );
    vec3 q = at + bend + vec3( 0.0, 0.0, 0.5 ), line = floor( q + 0.5 ), box = floor( q ), cell = abs( fract( q + 0.5 ) - 0.5 ) + step( 0.5, vFace ) * 9.0;
    cell += 0.34 * max( vec3( 0.0 ), vec3( vxDice( vec3( line.x, box.y, box.z + 9.0 ) ), vxDice( vec3( box.x, line.y, box.z + 31.0 ) ),
      vxDice( vec3( box.x, box.y + 57.0, line.z ) ) ) - uQuake * 0.48 );
    float side = min( cell.x, min( cell.y, cell.z ) ), near = clamp( ( uQuake * 24.0 - length( vRest.xy - uCrack.xy ) ) * 0.2, 0.0, 1.0 );
    float hot = max( 1.0 - smoothstep( -0.09, 0.05, main ), 0.75 * near * ( 1.0 - smoothstep( 0.012, 0.03 + 0.035 * near, side ) ) );
    outgoingLight += vec3( 0.75, 0.16, 0.02 ) * ( 1.0 - uCool ) * ( 1.3 * warm + 0.5 * near * exp( -side * 12.0 ) );
    vec3 lava = mix( vec3( 1.0, 0.2, 0.015 ) * ( 1.0 - vec3( 0.5, 0.75, 0.5 ) * uCool ), vec3( 1.0, 0.86, 0.42 ), hot * hot * ( 1.0 - uCool ) * ( 1.0 - uCool ) );
    outgoingLight = mix( outgoingLight, lava, smoothstep( 0.0, 0.35, hot ) );
  }
`, FLASH_CODE = "outgoingLight = mix( outgoingLight, uFlash.rgb, uFlash.a );";
  const shatter = (uniforms) => (s) => {
    const { uOut, code } = VX.themes.mars.lamps; Object.assign(s.uniforms, uniforms, { uOut });      // lampy pod platformami gasną razem z resztą
    s.vertexShader = "uniform float uOut;\n" + VX.swap(s.vertexShader, "#include <color_vertex>", "#include <color_vertex>" + code);
    s.vertexShader = CRUST + VX.swap(VX.swap(s.vertexShader, "#include <beginnormal_vertex>", "#include <beginnormal_vertex>" + TURN_CODE), "#include <begin_vertex>",
      "#include <begin_vertex>" + MOVE_CODE);
    s.vertexShader = VX.swap(s.vertexShader, "at.xyz = warp( at.xyz );", GULP_CODE);
    s.fragmentShader = CRACK_HEAD + VX.swap(s.fragmentShader, FLASH_CODE, CRACK_CODE + FLASH_CODE);
  };
  // home każdego czworokąta: w którym klocku leży jego środek (to, co leży na wierzchu, należy do klocka pod spodem)
  function homes(g, count) {
    const at = g.attributes.position.array, home = new Float32Array(g.attributes.position.count * 4), mid = [0, 0, 0];
    for (let i = 0; i < count; i += 4) {
      for (let k = 0; k < 3; k++) mid[k] = (at[i * 3 + k] + at[i * 3 + 3 + k] + at[i * 3 + 6 + k] + at[i * 3 + 9 + k]) / 4;
      const x = Math.floor(mid[0]), y = Math.floor(mid[1] - 0.2), z = mid[2] > -0.5 ? 0 : mid[2] > -1.5 ? -1 : -2, r = hash(x, y, z, 5);
      for (let k = 0; k < 4; k++) home.set([x + 0.5, y + 0.5, z, r], (i + k) * 4);
    }
    g.setAttribute("home", new THREE.BufferAttribute(home, 4));
  }
  // gorące skały pod skorupą: po jednej w każdym klocku, który widać z miejsca pułapki
  function rocks(world) {
    const b = new VX.Builder(), M = new THREE.Matrix4().makeScale(PX, PX, PX), H = HOT / 2, F = world.floor;
    const rock = (x, y, z) => {
      b.transform(M.clone().setPosition(x + 0.5, y + 0.5, z));
      for (const [face, i, j, k] of [["front", 0, 0, H], ["back", 0, 0, -H], ["left", -H, 0, 0], ["right", H, 0, 0], ["bottom", 0, -H, 0], ["top", 0, H, 0]]) P.decal(b, hotRock, [i, j, k], face);
    };
    for (let c = 10; c < world.cols; c++) for (let r = 0; r < world.rows; r++) {
      const y = world.rows - 1 - r; if (y > 0 && world.block(c, r)) rock(c, y, 0); if (y === F - 1 && c % 2) rock(c, y, -1 - (c >> 1) % 2);
    }
    const g = b.geometry(); homes(g, b.n); return g;
  }

  // Światła końca, wszystkie w jednym rysowaniu: 0 = wnętrze planety pod skorupą, 1 = czarna dziura (wielki kwadrat w głębi), 2 = błysk na cały ekran.
  // Wnętrze wygina się razem ze światem; żar stygnie w nim na fioletowo, aż widać na wylot gwiazdy.
  const LIGHT_VERTEX = WARP + `
attribute float kind;
uniform vec3 uAt;
uniform vec3 uShow;
varying vec2 vAt;
varying float vKind;
void main() {
  vKind = kind; vAt = position.xy * ( kind > 0.5 && kind < 1.5 ? 48.0 : 1.0 ); gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
  if ( kind < 0.5 ) { if ( uShow.x > 0.0 ) gl_Position = projectionMatrix * viewMatrix * vec4( warp( position ), 1.0 ); }
  else if ( kind < 1.5 ) { if ( uShow.y > 0.0 ) { vec4 mvPosition = viewMatrix * vec4( uAt + vec3( vAt, 0.0 ), 1.0 ); gl_Position = projectionMatrix * mvPosition; ${DEEP_CODE("0.4")} } }
  else if ( uShow.z > 0.0 ) gl_Position = vec4( position.xy, -1.0, 1.0 );
}`, LIGHT_FRAGMENT = `
uniform vec3 uShow;                     // siła żaru, dziury i błysku
uniform vec4 uRing;                     // promień pierścienia, ciemność wokół 0..1, chłód żaru 0..1, gwiazdka na sam koniec 0..1
uniform float uCore;                    // środek żaru
uniform float uT;
uniform vec4 uBang;                     // błysk: gdzie na ekranie (-1..1) jest wybuch i ile klocków ma połowa okna, w poziomie i w pionie
uniform float uWave;                    // promień fali, która rozchodzi się od wybuchu, w klockach
varying vec2 vAt;
varying float vKind;
float dust( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float grid( vec2 c ) {                  // próg 0..1 piksela w kratce 4 x 4: stopnie barw przechodzą w siebie punkcikami, jak na niebie
  vec2 e = mod( c, 4.0 ), h = mod( e, 2.0 ), g = floor( e / 2.0 ); return ( abs( h.x - h.y ) * 2.0 + h.y ) / 4.0 + ( abs( g.x - g.y ) * 2.0 + g.y ) / 16.0 + 0.03;
}
void main() {
  vec2 q = ( floor( vAt * 16.0 ) + 0.5 ) / 16.0;
  if ( vKind > 1.5 ) {                  // prawie biały w miejscu wybuchu, ku brzegom coraz słabszy i cieplejszy; z pikseli, bez gładkich przejść
    vec2 c = floor( ( vAt - uBang.xy ) * uBang.zw * 12.0 ); float d = length( ( c + 0.5 ) / 12.0 ), near = exp( -d * d / 22.0 );
    float ring = ( 1.0 - smoothstep( 0.0, 0.7, abs( d - uWave ) ) ) * exp( -uWave * 0.09 ), f = uShow.z * ( 0.28 + 1.22 * near + 0.4 * ring );
    f = min( 0.96, floor( f * 14.0 + grid( c ) ) / 14.0 ); vec3 hue = mix( vec3( 1.0, 0.5, 0.2 ), vec3( 1.0, 0.76, 0.36 ), smoothstep( 0.05, 0.4, near ) );
    hue = mix( hue, vec3( 1.0, 0.97, 0.84 ), max( smoothstep( 0.35, 0.8, near ), ring * 0.7 ) ); gl_FragColor = vec4( hue * f, f ); return;
  }
  if ( vKind < 0.5 ) {
    float d = length( ( q - vec2( uCore, 3.0 ) ) * vec2( 0.075, 0.16 ) ) + 0.05 * sin( q.x * 3.0 + uT * 0.1 ) * sin( q.y * 4.0 - uT * 0.13 );
    d = floor( d * 10.0 + grid( floor( vAt * 16.0 ) ) ) / 10.0;
    vec3 c = mix( mix( vec3( 1.0, 0.95, 0.68 ), vec3( 1.0, 0.6, 0.16 ), smoothstep( 0.0, 0.45, d ) ), vec3( 0.72, 0.16, 0.1 ), smoothstep( 0.4, 1.3, d ) );
    float cold = clamp( uRing.z * 2.1 - 1.0 + d * 0.5, 0.0, 1.0 ), star = step( 0.988, dust( floor( q * 5.0 ) ) ) * step( length( fract( q * 5.0 ) - 0.5 ), 0.3 );
    c = mix( c, vec3( 0.66, 0.1, 0.32 ), smoothstep( 0.0, 0.4, cold ) ); c = mix( c, vec3( 0.3, 0.07, 0.4 ), smoothstep( 0.3, 0.7, cold ) );
    c = mix( c, vec3( 0.094, 0.039, 0.227 ) + star * vec3( 0.4, 0.3, 0.6 ), smoothstep( 0.6, 1.0, cold ) );
    gl_FragColor = vec4( c * uShow.x, uShow.x ); return;
  }
  float r = length( q ), a = atan( q.y, q.x ), R = uRing.x, out1 = r - R, wide = 0.16 + 0.1 * R;
  float s = a * 2.0 + log( r + 0.4 ) * 5.2 - uT * 0.085, arms = 0.5 + 0.5 * sin( s ), fine = 0.5 + 0.5 * sin( s * 4.0 + 1.7 * sin( r * 1.3 ) );
  float disc = 1.0 - smoothstep( -0.12, 0.12, out1 ), ring = 1.0 - smoothstep( 0.0, wide, abs( out1 ) ), glow = exp( -max( out1, 0.0 ) * 0.34 ) * smoothstep( 0.0, 1.2, R );
  float v = glow * ( 0.3 + 0.62 * arms * ( 0.65 + 0.35 * fine ) ) * step( 0.0, out1 );
  v = floor( v * 9.0 + 0.5 * dust( floor( vAt * 16.0 ) ) ) / 9.0;
  vec3 warm = mix( vec3( 0.42, 0.14, 0.86 ), vec3( 1.0, 0.38, 0.62 ), smoothstep( 0.2, 0.5, v ) ); warm = mix( warm, vec3( 1.0, 0.78, 0.36 ), smoothstep( 0.5, 0.86, v ) );
  vec3 light = warm * v * 1.1 + mix( vec3( 1.0, 0.62, 0.28 ), vec3( 1.0, 0.98, 0.86 ), ring ) * ring * smoothstep( 0.0, 0.3, R );
  float ray = uRing.w * ( max( 0.0, 1.0 - abs( q.x ) * 7.0 - abs( q.y ) * 0.9 ) + max( 0.0, 1.0 - abs( q.y ) * 7.0 - abs( q.x ) * 0.9 ) );
  float dark = max( uRing.y, disc * smoothstep( 0.0, 0.25, R ) ), cell = dust( floor( vec2( a * 24.0 + uT * 0.05, r * 2.2 ) ) );
  vec2 inside = fract( vec2( a * 24.0 + uT * 0.05, r * 2.2 ) ) - 0.5; inside.x *= r / 24.0; inside.y /= 2.2;
  vec3 veil = mix( vec3( 0.094, 0.039, 0.227 ), vec3( 0.02, 0.006, 0.05 ), disc * smoothstep( 0.0, 0.4, R ) );
  veil += vec3( 0.36, 0.26, 0.62 ) * step( 0.975, cell ) * step( max( abs( inside.x ), abs( inside.y ) ), 0.06 + 0.05 * fract( cell * 97.0 ) ) * uRing.y * step( 0.0, out1 );
  gl_FragColor = vec4( veil * dark + light * ( 1.0 - disc * 0.96 ) * uShow.y + vec3( 1.0, 0.96, 0.84 ) * ray, dark );
}`;

  VX.add("marsEnd", (env) => {
    const end = finale(env), { scene: stage, own } = env, ground = stage.getObjectByName("terrain"), plants = stage.getObjectByName("terrain plants");
    const add = (o, name) => { o.name = name; o.visible = false; o.frustumCulled = false; stage.add(o); return o; };

    // ---------- skorupa i skały ----------
    const burst = { uBurst: { value: [0, 0, 0, -1] }, uCrack: { value: [0, 0, 0] }, uQuake: { value: 0 }, uCool: { value: 0 }, uGulp: { value: 0 } };
    const hot = own(VX.tex.material({ key: "mars burst", extra: shatter(burst) })); hot.userData.u = burst;      // userData.u: dla testów
    const shard = add(new THREE.Mesh(own(new THREE.BufferGeometry()), hot), "mars crust"), lava = add(new THREE.Mesh(own(rocks(env.world)), hot), "mars rocks");
    shard.receiveShadow = lava.receiveShadow = true; let seen = null;
    function adopt() {                             // skorupa pożycza liczby gruntu, gdy tylko są gotowe
      const from = ground && ground.geometry; if (!from || from === seen || !from.attributes.position) return;
      const g = shard.geometry; for (const k of Object.keys(from.attributes)) g.setAttribute(k, from.attributes[k]); g.setIndex(from.index); g.setDrawRange(0, from.drawRange.count);
      homes(g, Math.min(from.attributes.position.count, from.drawRange.count / 1.5)); seen = from;
    }

    // ---------- chrupki ----------
    // Każdy zna swoje miejsce (x, z, wysokość, na której spocznie), chwilę startu i czas lotu; reszta to wzór na spadanie i dwa odbicia.
    const COUNT = 164, BY = 34, HIGH = 72, V = 0.3, G = 0.014, puffs = add(own(new THREE.InstancedMesh(own(grain()), own(VX.tex.material()), COUNT)), "mars corn"); puffs.receiveShadow = true;
    const list = () => new Float32Array(COUNT), px = list(), py = list(), pz = list(), from = list(), start = list(), fall = list(), yaw = list(), tilt = list(), seed = list(),
      drift = Array.from({ length: COUNT }, (_, i) => [21, 22, 23].map((n) => hash(i, n) * 2 - 1));      // dokąd poniesie go wybuch: trzy liczby -1..1
    const cols = env.world.cols, ROWS = 6, piles = new Float32Array(cols * 4 * ROWS), m = new THREE.Matrix4(), at = new THREE.Vector3(), way = new THREE.Vector3(), size = new THREE.Vector3(),
      spin = new THREE.Quaternion(), face = new THREE.Euler(0, 0, 0, "YXZ");
    function grain() { const b = new VX.Builder(); b.transform(new THREE.Matrix4().makeScale(PX, PX, PX)); solid([small])(b); return b.geometry(); }
    // wysokość gruntu albo platformy pod niebem w miejscu (x, z)
    function under(x, z) { const { world } = env; if (z > -0.5) for (let r = 0, c = Math.floor(x); r < world.rows; r++) if (world.block(c, r)) return world.rows - r; return world.floor; }
    // Chrupki lądują po kolei: kto trafi na usypaną kupkę, zsuwa się na niższe miejsce obok. Pierwsze BY sypie się wokół stóp bohatera, potem na platformę.
    function scatter() {
      const { look, frame } = env, wide = frame.cols / 2 + 2, top = look.y + frame.rows / 2 + 1; piles.fill(0);
      for (let i = 0; i < COUNT; i++) {
        const [u, v, w, k] = [1, 2, 3, 4].map((n) => hash(i, n, 11)), near = i < BY, high = i < HIGH;
        let x = near ? end.land.x + (u - 0.5) * 2 : high ? end.trap.x + (u - 0.82) * 11 : look.x + (u * 2 - 1) * wide, z = near || high ? (v - 0.5) * 0.8 : 0.4 - v * 2.8;
        x = clamp(x, 0.3, cols - 0.3); const row = clamp(Math.floor((0.5 - z) * 2), 0, ROWS - 1), y = under(x, z); let bin = Math.floor(x * 4);
        for (const n of [bin - 1, bin + 1]) if (n >= 0 && n < cols * 4 && under((n + 0.5) / 4, z) === y && piles[n * ROWS + row] < piles[bin * ROWS + row] - 0.05) {
          bin = n; x = (n + 0.5) / 4 + (w - 0.5) * 0.1;
        }
        const pile = bin * ROWS + row; px[i] = x; pz[i] = z; py[i] = y + 0.07 + piles[pile]; piles[pile] += 0.1; from[i] = top + w;
        fall[i] = (Math.sqrt(V * V + 2 * G * Math.max(0.1, from[i] - py[i])) - V) / G;
        const turn = near ? i / BY : high ? (i - BY) / (HIGH - BY) : (i - HIGH) / (COUNT - HIGH); start[i] = lerp(1, Math.max(2, 46 - fall[i]), turn) + k * 4; yaw[i] = (k - 0.5) * 2.6;
        tilt[i] = (w - 0.5) * 0.7; seed[i] = u;
      }
    }
    function rain(T) {
      const shake = smoothstep(60, 66, T), { trap } = end;
      for (let i = 0; i < COUNT; i++) {
        const s = T - start[i], D = fall[i], b1 = clamp((s - D) / 11, 0, 1), b2 = clamp((s - D - 11) / 7, 0, 1), rest = clamp(1 - s / (D + 18), 0, 1), r = seed[i];
        if (s < 0) { size.setScalar(0); m.compose(at.set(px[i], from[i], pz[i]), spin, size); puffs.setMatrixAt(i, m); continue; }
        at.set(px[i], (s < D ? from[i] - V * s - G * s * s / 2 : py[i] + (0.3 + 0.3 * r) * 4 * b1 * (1 - b1) + 0.32 * b2 * (1 - b2)) + shake * 0.13 * Math.abs(Math.sin(T * 0.5 + i * 1.7)), pz[i]);
        const turn = rest * rest * (9 + 8 * r); let big = 1; way.set(at.x - trap.x, at.y - trap.y + 1.4, 1.2 + 2 * r); face.set(turn, yaw[i] + turn * 0.4, tilt[i] + turn * 0.7);
        const far = way.length(), late = Math.max(0, T - BURST - far * 0.25), go = 1 - Math.exp(-late * 0.055);
        if (go > 0) {                              // po wybuchu każdy leci w swoją stronę i koziołkuje po swojemu, dopóki nie wpadnie do dziury
          const d = drift[i], u = d[0], v = d[1], w = d[2], whirl = go * 3 + late * 0.05;
          at.addScaledVector(way, go * (1.6 + 3.4 * Math.abs(u)) / far); at.x += go * 2.6 * v; at.y += go * 2.2 * w; at.z += go * 1.6 * u;
          face.x += whirl * (1.2 + u) * Math.sign(v); face.y += whirl * 1.6 * w; face.z += whirl * (1.2 - Math.abs(u)) * Math.sign(w); big = 1 + 0.2 * go;
        }
        m.compose(at, spin.setFromEuler(face), size.setScalar(big)); puffs.setMatrixAt(i, m);
      }
      puffs.instanceMatrix.needsUpdate = true;
    }

    // ---------- światła i figurki ----------
    const sheet = own(new THREE.BufferGeometry()), light = { ...HOLE, uAt: { value: [0, 0, -7] }, uShow: { value: [0, 0, 0] }, uRing: { value: [0, 0, 0, 0] }, uCore: { value: 0 }, uT: { value: 0 },
      uBang: { value: [0, 0, 1, 1] }, uWave: { value: 0 } };
    {
      const F = env.world.floor - 0.02, back = -2.6, WIDE = 14, DEEP = 7, f = env.world.foes.find((o) => o.kind === "trap"), mid = f ? env.world.x(f.x) : cols / 2, pos = [], kind = [],
        quad = (k, z, x0, y0, x1, y1) => { pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); kind.push(k, k, k, k); };
      // Wnętrze sięga daleko poza obraz, bo dziura zawija je razem z brzegami. Siatka jest gęsta koło pułapki, gdzie widać każdą krzywiznę, a rzadka daleko od niej
      const far = (u) => 25 * u + 60 * u ** 3, xAt = (i) => mid + far(i / WIDE), yAt = (j) => F - far(j / DEEP) * 0.7;
      for (let i = -WIDE; i < WIDE; i++) for (let j = 0; j < DEEP; j++) quad(0, back, xAt(i), yAt(j + 1), xAt(i + 1), yAt(j));
      quad(1, 0, -1, -1, 1, 1); quad(2, 0, -1, -1, 1, 1);
      sheet.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); sheet.setAttribute("kind", new THREE.Float32BufferAttribute(kind, 1));
      sheet.setIndex(Array.from({ length: kind.length / 4 }, (_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)).flat());
    }
    const glow = add(new THREE.Mesh(sheet, own(new THREE.ShaderMaterial({ uniforms: light, vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT, transparent: true, premultipliedAlpha: true,
      depthWrite: false }))), "mars end light");
    glow.renderOrder = 9;
    const parade = P.troupe(env, PARADE, { name: "mars parade", mat: figures(env), shadow: false }); parade.mesh.visible = false;
    function march(T) {
      const show = T > RIDE - 8; parade.mesh.visible = show; if (!show) return;
      for (let i = 0; i < PARADE.length; i++) {
        const { root, legsA, legsB } = parade.dolls[i], k = i * 2 + 1, h = 12 * PX, w = Math.sin(T * 0.4 + k); end.ride(k, env.frame.cols * 0.62); const { at: spot, tilt: lean, size: big } = end;
        root.scale.setScalar(PX * big); root.position.set(spot.x + Math.sin(lean) * h * big, spot.y - Math.cos(lean) * h * big, spot.z);
        root.rotation.set(0, -0.62 + 0.3 * Math.sin(T * 0.05 + k), lean, "ZYX"); legsA.rotation.z = 0.5 * w; if (legsB) legsB.rotation.z = -0.5 * w;
      }
    }

    // ---------- przebieg ----------
    let on = false; const aim = (list, { x, y, z }) => { list[0] = x; list[1] = y; list[2] = z; };
    function rest() {                              // wszystko, jak było
      on = false; for (const o of [shard, lava, puffs, glow, parade.mesh]) o.visible = false; ground.visible = plants.visible = true;
      HOLE.uHole.value[3] = HOLE.uBlast.value[3] = 0; FRONT.value = 1; light.uShow.value.fill(0);
      burst.uBurst.value[3] = -1; burst.uQuake.value = burst.uCool.value = burst.uGulp.value = burst.uCrack.value[2] = 0;
    }
    rest();
    return {
      reset() { adopt(); if (on) env.shake = 0; rest(); },
      dispose() { rest(); },
      update() {
        const T = end.now(); if (T < 0) { if (on) { rest(); env.shake = 0; } return; }
        if (!on) { on = true; scatter(); }
        const { trap, hole } = end, { floor } = env.world, { boom } = PHASE, after = T - BURST, cracked = T >= boom - 2, open = smoothstep(RIDE - 4, RIDE + 26, T), shut = smoothstep(CLOSE, 235, T);
        // jak bardzo ziemia popękała, jak bardzo wystygły bryły i jak bardzo wystygło wnętrze
        const quake = smoothstep(boom - 2, BURST, T), dull = smoothstep(BURST + 2, BURST + 24, T), cool = smoothstep(BURST + 6, 140, T);
        rain(T); puffs.visible = true; march(T);
        ground.visible = !cracked; plants.visible = T < BURST + 2; shard.visible = cracked; shard.castShadow = T < BURST; lava.visible = glow.visible = after >= 0;

        // Pierwsze szczeliny strzelają razem z hukiem, na początku fazy boom, i od razu trzęsie; potem rosną aż do wybuchu
        const spot = burst.uBurst.value, crack = burst.uCrack.value, since = Math.min(T, BURST) - boom; spot[0] = crack[0] = trap.x; spot[1] = floor - 6; spot[2] = -4; spot[3] = after;
        crack[1] = floor - 2.4; crack[2] = since < 0 ? 0 : (0.34 * (1 - Math.exp(-since * 0.35)) + 0.66 * smoothstep(boom + 2, BURST, T)) * (1 - dull);
        burst.uQuake.value = quake * (1 - dull); burst.uCool.value = dull;
        env.shake = after < 0 ? 0.075 * quake + (since < 0 ? 0 : 0.09 * Math.exp(-since * 0.2)) : 0.15 * Math.exp(-after * 0.09) * (1 - smoothstep(110, 124, T));

        // wybuch odpycha cały świat, dziura go wciąga: bryły skorupy najprędzej, żeby zrobić miejsce karuzeli
        const blast = HOLE.uBlast.value, pull = HOLE.uHole.value; blast[0] = spot[0]; blast[1] = spot[1]; blast[2] = spot[2]; blast[3] = smoothstep(BURST, BURST + 40, T);
        aim(pull, hole); pull[3] = smoothstep(RIDE + 2, 196, T); burst.uGulp.value = smoothstep(RIDE + 2, 170, T); FRONT.value = T < RIDE - 6 ? 1 : 0.3;

        // światła: żar wnętrza, dziura, błysk z miejsca wybuchu
        const show = light.uShow.value, circle = light.uRing.value, bang = light.uBang.value; aim(light.uAt.value, hole); light.uCore.value = trap.x; light.uT.value = T;
        show[0] = 1 - smoothstep(156, 180, T); show[1] = open;
        show[2] = after < 0 ? 0 : after < 4 ? 0.62 * after / 4 : 0.62 * Math.exp(-(after - 4) * 0.1) * (1 - smoothstep(12, 30, after)); light.uWave.value = Math.max(0, after) * 0.8;
        at.set(trap.x, floor - 1, 0).project(env.camera); bang[0] = at.x; bang[1] = at.y; bang[2] = env.frame.cols / 2; bang[3] = env.frame.rows / 2;
        circle[0] = 4.1 * (open + 0.16 * Math.sin(Math.PI * open)) * (1 - shut) * (1 + 0.02 * Math.sin(T * 0.3));
        circle[1] = smoothstep(130, 162, T); circle[2] = cool; circle[3] = pulse(T, 229, 240);
      },
      // kurz i iskry ze szczelin, a przy wybuchu garść odłamków
      tick() {
        const cut = env.world.cutscene; if (!cut) return; const T = PHASE[cut.phase] + cut.t, { spawn } = env.parts.fx, { DUST, CRUMB } = VX.bits, wide = env.frame.cols / 2;
        if (T > 60 && T < BURST) for (let k = 0; k < 3; k++) {
          const x = clamp(env.look.x + (hash(T, k, 1) * 2 - 1) * wide, 0.5, cols - 0.5), y = under(x, 0) + 0.04, r = hash(T, k, 2);
          if (k) spawn(SPARKLE, x, y, 0.4, (r - 0.5) * 0.04, 0.06 + 0.09 * r, 0.02, 0.05 + 0.04 * r, 26 + 14 * r, EMBER[T % 4], 1);
          else spawn(DUST, x, y, 0.3, (r - 0.5) * 0.02, 0.012, 0.01, 0.12, 30, ASH);
        }
        if (T === BURST + 1) for (let k = 0; k < 90; k++) {
          const w = hash(k, 1) * TAU, u = hash(k, 2), r = hash(k, 3), v = 0.1 + 0.22 * r;
          spawn(k % 3 ? CRUMB : SPARKLE, end.trap.x + Math.cos(w) * 5 * u, end.trap.y - 4 + 5 * r, 0.8, Math.cos(w) * v, 0.06 + Math.abs(Math.sin(w)) * v, 0.04 + 0.1 * u, 0.08 + 0.1 * r,
            40 + 30 * u, k % 3 ? RUBBLE[k % 2] : EMBER[k % 4], k % 3 ? 0 : 1);
        }
      },
    };
  }, "mars");
})();
