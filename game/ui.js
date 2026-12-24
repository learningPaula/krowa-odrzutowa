// ==========================================================================
//  Warstwa HTML nad obrazem gry: menu, wskaźniki, komunikaty, ekran śmierci, przyciski.
//  UI.model() opisuje stan gry zwykłym obiektem i niczego w grze nie zmienia.
//  UI.sync() (raz na narysowaną klatkę) wpisuje do strony tylko to, co się zmieniło.
//  Przyciski robią to samo co klawisze: wołają tapKey() albo chooseLand().
// ==========================================================================
"use strict";
const UI = (() => {
  const $ = (id) => document.getElementById(id);
  const HARD_GROUND = "#4a4f5a";    // dół twardego bloku, jak w drawBlock3D()
  const HINTS = {
    dig: "↓ pierdnij i kop (można trzymać)",
    flip: "↓ trzymaj: na plecy, skacz i kop",
    jet: "↓ krótko: kop, trzymaj: jetpack",
    fart: "↓ pierdnij",
  };

  function model() {
    const land = LANDS[landIndex];
    const covered = cutscene !== null && cutscene.phase !== "rain";   // wybuch i czarna dziura zasłaniają grę
    const screen = gameState === "menu" ? "menu" : win ? "win" : covered ? "story" : "play";
    const dead = screen === "play" && cutscene === null && isDead();
    // komunikat o pułapce zostaje na czas wybuchu: sam deszcz chrupków trwa sekundę, za krótko, żeby go przeczytać
    const talk = screen === "play" ? !dead : screen === "story" && cutscene.phase === "boom";
    const view = typeof VX !== "undefined" ? VX.view : null, solid = !!view && view.active;      // obraz 3D: napisy na nim to HTML
    return {
      warp: view && view.changing ? { pic: land.pic, title: land.name, gate: view.gate } : null,
      boom: solid && screen === "story" && cutscene.phase === "boom",
      home: solid && screen === "win" && ending === "home",
      screen, input: Touch.mode(), muted: Sound.isMuted(), menuSel, loading: chosen !== null,
      land: landIndex + 1, name: land.name,
      lives: { icon: land.lifeIcon, full: Math.max(0, life), max: maxLife },
      diamonds: extraDiamonds,
      pickaxe: land.type === "cow" ? { found: hasPickaxe, power: land.pickaxeLevel } : null,
      action: land.down,
      message: talk && messageTimer > 0 ? message : "",
      dead: dead ? { left: 1 - deathTimer / RESTART_DELAY } : null,
      sky: land.skyGrad[0],
      ground: land.map[land.map.length - 1].includes("X") ? HARD_GROUND : land.blockBot,
    };
  }

  // w komunikatach zamiast emoji te same obrazki co we wskaźnikach i na przyciskach
  const PICTURES = Object.fromEntries([...LANDS.map((land) => [land.lifeFull, land.lifeIcon]),
    ["💎", "diamond"], ["⛏️", "pickaxe"], ["🔇", "mute"], ["🔊", "sound"], ["🌀", "swirl"], ["🪤", "trap"], ["🌽", "corn"], ["💥", "boom"], ["⏳", "hourglass"]]);
  const EMOJI = new RegExp(Object.keys(PICTURES).join("|"), "gu");
  const pictured = (message) => message.replace(EMOJI, (emoji) => Icons.svg(PICTURES[emoji]));

  // ---------- wpisywanie zmian ----------
  const seen = {};                  // co już jest na stronie
  function put(key, value, write) {
    if (seen[key] === value) return;
    seen[key] = value;
    write(value);
  }
  const text = (id, value) => put(id, value, (v) => { $(id).textContent = v; });
  const show = (id, on) => put(id + ".hidden", !on, (v) => { $(id).hidden = v; });
  const icon = (id, name, ghost = false) => put(id + ".icon", name + ghost, () => { $(id).innerHTML = Icons.svg(name, { ghost }); });
  let had = null;                   // życie z poprzedniego wpisu
  function lives({ icon: name, full, max }) {
    put("lives", [name, full, max].join(), () => {
      $("life-icons").innerHTML = Array.from({ length: max }, (_, i) => Icons.svg(name, { ghost: i >= full })).join("");
      // czerwony błysk znaczy „oberwałeś”: tylko gdy ubyło życia w tej samej krainie, nie na starcie i nie po diamencie
      if (had && had.name === name && had.max === max && full < had.full) $("lives").classList.add("bump");
      had = { name, full, max };
    });
    text("life-text", full + "/" + max);
  }

  function sync() {
    const m = model(), play = m.screen === "play", game = play || m.screen === "story";
    const page = document.documentElement.style;
    put("sky", m.sky, (v) => page.setProperty("--sky", v));
    put("ground", m.ground, (v) => page.setProperty("--ground", v));
    show("game", m.screen !== "menu");

    show("menu", m.screen === "menu");
    text("btn-start", m.loading ? "Wczytuję…" : "START");
    put("sel", m.input === "keys" ? m.menuSel : -1, (v) => starts.forEach((b, i) => b.classList.toggle("sel", i === v)));

    show("hud", play);
    show("land-name", play && !m.message.endsWith(m.name));   // na starcie nazwę pokazuje duży komunikat
    text("land-name", m.name);
    lives(m.lives);
    show("bank", m.diamonds > 0);
    text("bank-text", String(m.diamonds));
    show("tool", m.pickaxe !== null);
    if (m.pickaxe) {
      icon("tool-icon", "pickaxe", !m.pickaxe.found);
      text("tool-text", m.pickaxe.found ? "×" + m.pickaxe.power : "?");
    }
    put("message", m.message, (v) => { $("message").innerHTML = pictured(v); });
    show("message", m.message !== "");
    show("dead", m.dead !== null);
    if (m.dead) put("bar", Math.round(m.dead.left * 1000) / 10, (v) => { $("dead-bar").style.width = v + "%"; });

    icon("btn-sound", m.muted ? "mute" : "sound");
    show("btn-restart", game);
    show("btn-menu", game);
    show("btn-finish", m.screen === "win");
    icon("key-down", m.action);
    put("pads", game && m.input === "touch", (on) => { $("pads").hidden = !on; if (!on) Touch.clear(); });
    show("hint", m.input === "keys");
    text("hint", m.screen === "menu" ? "← → wybierz  ·  Enter lub spacja: start  ·  M dźwięk"
      : m.screen === "win" ? "Enter: menu"
      : `← → ruch  ·  ↑ lub spacja: skok  ·  ${HINTS[m.action]}  ·  R od nowa  ·  Esc menu  ·  M dźwięk`);
    show("info", INFO && m.screen !== "win");            // na ekranie końcowym w tym miejscu jest przycisk
    show("boom", m.boom);
    show("home", m.home);
    put("warp", m.warp && m.warp.title, () => {          // bohater i nazwa zostają, dopóki zasłona nie zblednie
      if (m.warp) {
        const { pic, title, gate } = m.warp, [no, name] = title.split(" — "), at = $("warp").style;
        $("warp-pic").innerHTML = Icons.svg(pic); $("warp-no").textContent = no; $("warp-name").textContent = name;
        at.setProperty("--x", gate ? gate.x * 100 + "%" : "50%"); at.setProperty("--y", gate ? gate.y * 100 + "%" : "50%");
      }
      $("warp").classList.toggle("on", !!m.warp);
    });
    if (INFO) pace();
  }

  // ---------- ?info=1: tempo gry i rozmiar obrazu, żeby dało się opisać zacięcia na iPadzie ----------
  const INFO = new URLSearchParams(location.search).has("info");
  const beats = [];                 // chwile klatek z ostatnich dwóch sekund
  let told = 0;
  function pace() {
    const now = performance.now(), solid = typeof VX !== "undefined" && VX.view && VX.view.active;
    beats.push(now);
    while (beats.length > 1 && now - beats[1] > 2000) beats.shift();   // zostaje klatka sprzed długiej przerwy
    if (now - told < 500 || beats.length < 2) return;
    told = now;
    const longest = Math.max(...beats.slice(1).map((t, i) => t - beats[i])), picture = solid ? VX.view.info().picture : [canvas.width, canvas.height];
    $("info").textContent = `${Math.round((beats.length - 1) * 1000 / (now - beats[0]))} kl./s · najdłuższa przerwa ${Math.round(longest)} ms · `
      + `${solid ? "3D" : "obraz"} ${picture.join("×")} w oknie ${innerWidth}×${innerHeight}`;
  }

  // ---------- budowa strony (raz) ----------
  // "click" służy myszy i czytnikowi ekranu. Od palca przychodzi tylko wtedy, gdy na ekranie nie ma drugiego,
  // a kciuk zwykle trzyma strzałkę, więc palec działa przez "touchend"; preventDefault() odwołuje jego click
  function onTap(el, run) {
    el.addEventListener("click", run);
    el.addEventListener("touchend", (e) => {
      if (e.cancelable) e.preventDefault();
      const t = [...e.changedTouches].find((t) => el.contains(t.target)), r = el.getBoundingClientRect();
      if (t && t.clientX >= r.left && t.clientX <= r.right && t.clientY >= r.top && t.clientY <= r.bottom) run();   // palec, który zjechał, nic nie robi
    });
  }
  function start(sel, land) { menuSel = sel; chooseLand(land); }
  const tiles = LANDS.map((land, i) => {
    const b = document.createElement("button");
    b.className = "land";
    b.tabIndex = -1;
    b.style.setProperty("--a", land.skyGrad[0]);
    b.style.setProperty("--b", land.skyGrad[2]);
    b.style.setProperty("--block", land.blockTop);
    b.innerHTML = `<span class="pic">${Icons.svg(land.pic)}</span><span class="name"><b>${i + 1}</b>${land.name.split(" — ")[1]}</span>`;
    onTap(b, () => start(i + 1, i));
    $("lands").appendChild(b);
    return b;
  });
  const starts = [$("btn-start"), ...tiles];           // kolejność jak menuSel
  onTap($("btn-start"), () => start(0, 0));
  for (const [id, code] of [["btn-sound", "KeyM"], ["btn-restart", "KeyR"], ["btn-menu", "Escape"], ["btn-again", "KeyR"], ["btn-finish", "Escape"]]) {
    onTap($(id), () => tapKey(code));
  }
  // klasa znika razem z błyskiem, także przerwanym („cancel”: panel się schował), inaczej błysnąłby po powrocie do gry
  for (const type of ["animationend", "animationcancel"]) $("lives").addEventListener(type, () => $("lives").classList.remove("bump"));
  $("home-icon").innerHTML = Icons.svg("house");
  $("home-heroes").innerHTML = LANDS.map((land) => Icons.svg(land.pic)).join("");
  // wir taki jak w bramie portalu (game/voxel/props.js): trzy ramiona z jasną krawędzią i ciemniejszym ogonem
  {
    const RAMP = ["#180a3a", "#33117a", "#5a20c4", "#8638f2", "#b35dff", "#dc9fff", "#fff0ff"], c = $("warp-swirl").getContext("2d"), size = 96;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5), turn = Math.atan2(y - size / 2 + 0.5, x - size / 2 + 0.5) / (Math.PI * 2), deep = Math.log(r + 3);
      const f = ((turn * 3 + deep * 1.35) % 1 + 1) % 1, g = ((turn * 4 + deep * 1.9 + 0.4) % 1 + 1) % 1;
      const k = 0.2 + (1 - f) * 2.6 + (f < 0.1 ? 0.9 : 0) + (g < 0.13 && f > 0.3 ? 1 : 0);
      c.fillStyle = RAMP[Math.min(6, Math.floor(k))]; c.fillRect(x, y, 1, 1);
    }
  }
  icon("btn-restart", "restart");
  icon("btn-menu", "menu");
  icon("bank-icon", "diamond");
  icon("key-left", "left");
  icon("key-right", "right");
  icon("key-up", "up");

  // mysz nie zabiera fokusu grze, przytrzymanie nie otwiera menu, dwa palce nie powiększają strony
  $("ui").addEventListener("mousedown", (e) => e.preventDefault());
  $("ui").addEventListener("touchstart", () => {}, { passive: true });   // bez tego Safari nie pokazuje :active
  for (const type of ["contextmenu", "gesturestart", "dblclick"]) document.addEventListener(type, (e) => e.preventDefault());

  return { model, sync };
})();
