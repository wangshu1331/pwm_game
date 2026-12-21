/* 星穹突围 / Skybound Arcade — original offline canvas game.
   All positions, particles and sprites use game coordinates (540 × 900). */
(() => {
  "use strict";

  const params = new URLSearchParams(location.search);
  const W = 540, H = 900, TAU = Math.PI * 2;
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const ease = (t) => 1 - (1 - t) ** 3;
  const hit = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
  const angleTo = (x, y, tx, ty) => Math.atan2(ty - y, tx - x);
  const fmt = (v) => Math.floor(v).toLocaleString("en-US").padStart(6, "0");

  const SHIPS = [
    { id: "falcon", name: "游隼 · 01", en: "FALCON", desc: "均衡多用途", stats: [4, 4, 3, 4, 3], speed: 365, radius: 12, gun: "spread", cd: 0.135, power: 1, colors: ["#45ead4", "#b0fff4", "#176482", "#ffe1a1"], glyph: "M21 2 25 12 33 19 34 26 28 24 26 31 29 35 24 37 22 34 20 34 18 37 13 35 16 31 14 24 8 26 9 19 17 12Z" },
    { id: "bolt", name: "闪刃 · 02", en: "BOLT", desc: "高速轻装机", stats: [5, 2, 5, 3, 2], speed: 435, radius: 9, gun: "twin", cd: 0.1, power: 1, colors: ["#ffc76e", "#fff3c2", "#ba5f49", "#fff7dc"], glyph: "M21 2 25 10 32 19 32 30 26 26 24 32 19 39 18 32 16 26 10 30 10 19 17 10Z" },
    { id: "titan", name: "磐石 · 03", en: "TITAN", desc: "重装火力舰", stats: [2, 5, 2, 5, 5], speed: 300, radius: 16, gun: "heavy", cd: 0.18, power: 2, colors: ["#b8b1fa", "#e6e1ff", "#685397", "#ffc9c3"], glyph: "M21 3 24 11 28 12 31 21 36 27 34 33 29 31 26 37 16 37 13 31 8 33 6 27 11 21 14 12 18 11Z" }
  ];
  // 每关独立的难度参数：hpScale 敌机血量倍率 / fireGap 敌机开火间隔倍率 /
  // formationGap 编队间隔（秒） / bossSpeed 弹速倍率 / bossFan 扇形弹数增减 / bossGap Boss 开火间隔倍率 /
  // respawnInvuln 受击重生后的无敌时间（秒）。第一关作为新手关明显更缓和，后三关保持原难度。
  const STAGES = [
    { name: "晨曦外环", color: "#4ee4cf", deep: "#071a30", mid: "#103249", accent: "#154d59", enemy: "巡飞无人机", waves: 5, bossHp: 320, hpScale: .8, fireGap: 1.5, formationGap: 1.7, bossSpeed: .8, bossFan: -2, bossGap: 1.4, respawnInvuln: 3.4 },
    { name: "紫雾云廊", color: "#bf9dff", deep: "#15152e", mid: "#322c52", accent: "#4b355d", enemy: "紫电哨兵", waves: 6, bossHp: 730, hpScale: 1, fireGap: 1, formationGap: 1.38, bossSpeed: 1, bossFan: 0, bossGap: 1, respawnInvuln: 2.6 },
    { name: "琥珀陨带", color: "#ffd37f", deep: "#251a20", mid: "#503832", accent: "#694a36", enemy: "琥珀炮艇", waves: 6, bossHp: 950, hpScale: 1, fireGap: 1, formationGap: 1.38, bossSpeed: 1, bossFan: 0, bossGap: 1, respawnInvuln: 2.6 },
    { name: "赤曜核心", color: "#ff8e86", deep: "#251427", mid: "#4f2133", accent: "#782f3d", enemy: "赤曜护卫", waves: 5, bossHp: 1280, hpScale: 1, fireGap: 1, formationGap: 1.38, bossSpeed: 1, bossFan: 0, bossGap: 1, respawnInvuln: 2.6 }
  ];
  function stageHp(kind, bonus = 0) {
    return Math.max(1, Math.round((ENEMIES[kind].hp + bonus) * STAGES[state.stage].hpScale));
  }
  const BOSS_NAMES = ["铁幕 · 巡弋者", "双生 · 雷枢", "熔岩 · 铸星者", "赤曜 · 无冕旗舰"];
  const ENEMIES = {
    scout: { hp: 3, r: 13, score: 110, color: "#f9a3b5" },
    viper: { hp: 5, r: 14, score: 180, color: "#b3a4fb" },
    heavy: { hp: 12, r: 21, score: 360, color: "#f8ba77" },
    charger: { hp: 7, r: 15, score: 250, color: "#ffdf8c" }
  };
  const BONUS = { power: ["火力强化", "#ff9fbe"], shield: ["护盾脉冲", "#65e7fd"], heal: ["机体修复", "#9af29a"], gem: ["星尘", "#ffe09c"] };
  const pointer = { x: W / 2, y: H * 0.8 };
  const state = {
    mode: "menu", ship: 0, muted: false, pausedByHelp: false,
    score: 0, best: 0, lives: 3, kills: 0, maxCombo: 0, combo: 0, comboTime: 0,
    wave: 1, stage: 0, stageTime: 0, sector: 0, banner: "", bannerTime: 0, message: "", messageTime: 0,
    charge: 1, charging: false, chargeTime: 0, chargeReady: false, boss: null, bossSummon: 0, bossAnnounced: false,
    shake: 0, flash: 0, hitFreeze: 0, time: 0, stageStart: 0, last: 0, ticks: 0, scroll: 0
  };
  let player, enemies = [], pShots = [], eShots = [], drops = [], sparks = [], rings = [], floaters = [], stars = [], scenery = [];
  let idSeq = 0;
  let lastHud = "";
  let drag = null;
  try {
    const saved = JSON.parse(localStorage.getItem("skybound-record-v1") || "{}");
    state.best = Number(saved.best) || 0;
    state.ship = Number(saved.ship) || 0;
    state.muted = !!saved.muted;
    state.maxCombo = Number(saved.maxCombo) || 0;
    state.kills = Number(saved.kills) || 0;
  } catch (_) { /* The game still runs when storage is disabled. */ }
  if (!SHIPS[state.ship]) state.ship = 0;

  // Sound is synthesized locally; no audio assets or network requests are needed.
  const audio = { ctx: null, music: null };
  function unlockAudio() {
    if (state.muted) return;
    if (!audio.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { audio.ctx = new AC(); } catch (_) { return; }
    }
    if (audio.ctx.state === "suspended") audio.ctx.resume().catch(() => {});
    if (!audio.music) startMusic();
  }
  function tone(freq, duration, type = "triangle", volume = 0.04, endFreq = freq, delay = 0) {
    const a = audio.ctx;
    if (state.muted || !a || a.state !== "running") return;
    const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + duration + 0.03);
  }
  function sfx(name) {
    if (name === "shoot") tone(state.ship === 1 ? 740 : state.ship === 2 ? 175 : 520, 0.055, "square", 0.013, 250);
    if (name === "hit") tone(160, 0.04, "square", 0.01, 90);
    if (name === "pop") tone(240, 0.12, "sawtooth", 0.03, 60);
    if (name === "bigpop") { tone(125, 0.36, "sawtooth", 0.06, 34); tone(310, 0.21, "square", 0.024, 70); }
    if (name === "hurt") { tone(210, 0.32, "sawtooth", 0.09, 35); tone(92, 0.22, "square", 0.035, 55, 0.04); }
    if (name === "bomb") { tone(82, 0.68, "sawtooth", 0.085, 27); tone(510, 0.43, "sine", 0.055, 880); }
    if (name === "pickup") { tone(600, 0.09, "sine", 0.05, 1040); tone(940, 0.11, "sine", 0.035, 1370, 0.07); }
    if (name === "graze") tone(1300, 0.035, "sine", 0.018, 1740);
    if (name === "charge") { tone(370, 0.08, "sine", 0.025, 690); tone(680, 0.07, "sine", 0.025, 1000, 0.07); }
    if (name === "start") { tone(330, 0.12, "triangle", 0.05, 520); tone(520, 0.19, "triangle", 0.05, 990, 0.1); }
    if (name === "win") { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, "triangle", 0.075, f, i * 0.13)); }
  }
  function startMusic() {
    if (!audio.ctx || audio.music) return;
    const a = audio.ctx, g = a.createGain(); g.gain.value = 0.031; g.connect(a.destination);
    let n = 0;
    const bass = [98, 98, 147, 98, 110, 110, 147, 131, 87.3, 87.3, 131, 87.3, 73.4, 73.4, 110, 131];
    const notes = [293.7, 440, 329.6, 440, 293.7, 523.3, 440, 329.6, 261.6, 392, 329.6, 392, 246.9, 440, 392, 329.6];
    const id = setInterval(() => {
      if (state.muted || !audio.ctx || audio.ctx.state !== "running" || document.hidden) return;
      const t = a.currentTime;
      if (state.mode === "menu" || state.mode === "end") return;
      const b = a.createOscillator(), bg = a.createGain();
      b.type = "triangle"; b.frequency.value = bass[n % 16];
      bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(0.85, t + 0.02); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      b.connect(bg); bg.connect(g); b.start(t); b.stop(t + 0.3);
      if (n % 2 === 0) {
        const m = a.createOscillator(), mg = a.createGain(); m.type = "triangle"; m.frequency.value = notes[n % 16];
        mg.gain.setValueAtTime(0.0001, t); mg.gain.linearRampToValueAtTime(0.34, t + 0.02); mg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        m.connect(mg); mg.connect(g); m.start(t); m.stop(t + 0.22);
      }
      n++;
    }, 167);
    audio.music = { g, id };
  }
  function setMuted(muted) {
    state.muted = muted;
    if (muted) { if (audio.ctx) audio.ctx.suspend().catch(() => {}); }
    else { unlockAudio(); }
    persist();
  }
  function persist() {
    try {
      localStorage.setItem("skybound-record-v1", JSON.stringify({ best: state.best, ship: state.ship, muted: state.muted, maxCombo: state.maxCombo, kills: state.kills }));
    } catch (_) { /* Optional local records. */ }
  }

  function resizeCanvas() {
    const ratio = clamp(window.devicePixelRatio || 1, 1, 2);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.imageSmoothingEnabled = true;
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  function buildPanels() {
    $("shipList").innerHTML = SHIPS.map((s, i) => `<button class="ship-card" type="button" data-ship="${i}" aria-pressed="${state.ship === i}">
      <span class="ship-icon" aria-hidden="true"><svg viewBox="0 0 42 42"><path d="${s.glyph}" fill="${s.colors[0]}" stroke="#102d42" stroke-width=".75"/><path d="m21 4 3 23-6-6-4-2z" fill="${s.colors[1]}"/><path d="m17 33 4 7 4-7-4-1z" fill="${s.colors[3]}"/><path d="m18 13 3 10-5-1z" fill="${s.colors[2]}"/><circle cx="21" cy="21" r="2.1" fill="#173b50"/></svg></span>
      <span class="ship-copy"><b>${s.name}</b><small>${s.desc}</small></span>
      <span class="ship-level" aria-hidden="true">${s.stats.map(v => `<i class="${v < 3 ? "off" : ""}" style="height:${3 + v * 2.6}px"></i>`).join("")}</span>
      <span class="ship-check" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="m2 6 3 3 5-6" fill="none" stroke="#fff" stroke-width="2"/></svg></span>
    </button>`).join("");
    $("routeList").innerHTML = STAGES.map((s, i) => `<div class="route">0${i + 1} · ${s.name}</div>`).join("");
  }
  function refreshRecord() {
    $("best").textContent = fmt(state.best); $("asideBest").textContent = fmt(state.best);
    $("asideCombo").textContent = state.maxCombo; $("asideKills").textContent = state.kills;
    $("soundButton").setAttribute("aria-pressed", String(state.muted));
    $("soundButton").setAttribute("aria-label", state.muted ? "开启声音" : "关闭声音");
  }
  buildPanels();
  refreshRecord();
  $("shipList").addEventListener("click", e => {
    const b = e.target.closest("[data-ship]"); if (!b) return;
    state.ship = Number(b.dataset.ship);
    document.querySelectorAll(".ship-card").forEach((el, i) => el.setAttribute("aria-pressed", String(i === state.ship)));
    sfx("charge"); persist(); if (state.mode === "playing") refreshPlayer();
  });

  function setMessage(text, color = "#fff1ca", duration = 1.9) {
    state.message = text; state.messageTime = duration; state.messageColor = color;
  }
  function showBanner(text, duration = 1.8) { state.banner = text; state.bannerTime = duration; }

  function refreshPlayer() {
    const s = SHIPS[state.ship];
    if (!player) return;
    player.ship = s; player.r = s.radius; player.invuln = Math.max(player.invuln, 1.65);
    player.bombTimer = 1.1; player.shots = 0; player.gunTimer = 0;
    eShots = [];
    rings.push({ x: player.x, y: player.y, r: 10, grow: 195, life: 0.42, max: 0.42, color: s.colors[0] });
    burst(player.x, player.y, 12, s.colors[0], 100, 2, 0.42);
  }

  function spawnScenery() {
    scenery = Array.from({ length: 10 }, (_, i) => ({
      x: rand(25, W - 25), y: i * 105 + rand(-45, 45), w: rand(22, 90), h: rand(32, 120), speed: rand(22, 55), side: Math.random() < .5 ? -1 : 1, alpha: rand(.18, .48), seed: Math.random()
    }));
  }
  function initBackdrop() {
    stars = Array.from({ length: 72 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H, r: i < 44 ? 1 : rand(1.3, 2.1), speed: i < 44 ? rand(18, 40) : rand(45, 108), a: rand(.18, .7), color: i % 7 === 0 ? "#9ff4ed" : i % 9 === 0 ? "#ffe0b6" : "#cee7ff"
    }));
    spawnScenery();
  }
  initBackdrop();

  function startGame() {
    unlockAudio();
    Object.assign(state, { mode: "playing", score: 0, lives: 3, kills: 0, maxCombo: 0, combo: 0, comboTime: 0, wave: 1, stage: 0, stageTime: 0, stageStart: 0, sector: 0, bannerTime: 0, messageTime: 0, charge: 1, charging: false, chargeTime: 0, chargeReady: false, boss: null, bossSummon: 0, bossAnnounced: false, shake: 0, flash: 0, hitFreeze: 0, time: 0, scroll: 0 });
    enemies = []; pShots = []; eShots = []; drops = []; sparks = []; rings = []; floaters = [];
    drag = null; spawnScenery();
    player = { x: W / 2, y: H - 122, r: SHIPS[state.ship].radius, ship: SHIPS[state.ship], invuln: 2.1, gunTimer: 0, shots: 0, bombTimer: 1.15, shield: 0 };
    for (const id of ["startScreen", "pauseScreen", "endScreen", "helpScreen"]) $(id).hidden = true;
    $("hud").setAttribute("aria-hidden", "false"); $("flightStatus").textContent = "飞行中";
    canvas.focus({ preventScroll: true });
    showBanner("01 / " + STAGES[0].name, 2.4); sfx("start");
    syncHud(true);
  }

  function returnToHangar() {
    state.mode = "menu"; state.boss = null; enemies = []; eShots = []; pShots = []; drops = [];
    $("endScreen").hidden = true; $("pauseScreen").hidden = true; $("helpScreen").hidden = true; $("startScreen").hidden = false;
    $("hud").setAttribute("aria-hidden", "true"); $("bossHud").classList.remove("visible"); $("flightStatus").textContent = "待命";
    refreshRecord();
  }
  function pauseGame() {
    if (state.mode !== "playing") return;
    state.mode = "paused"; state.charging = false; drag = null;
    $("pauseScreen").hidden = false; $("flightStatus").textContent = "已暂停";
  }
  function resumeGame() {
    if (state.mode !== "paused") return;
    state.mode = "playing"; $("pauseScreen").hidden = true; $("flightStatus").textContent = "飞行中";
    unlockAudio(); state.last = performance.now(); canvas.focus({ preventScroll: true });
  }
  function finishGame(victory) {
    if (state.mode === "end") return;
    state.mode = "end"; state.charging = false; state.bannerTime = 0; drag = null;
    const previous = state.best;
    state.best = Math.max(state.best, state.score);
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    persist();
    $("resultEyebrow").textContent = victory ? "MISSION COMPLETE / 任务完成" : "FLIGHT TERMINATED / 航线中断";
    $("resultTitle").textContent = victory ? "突围成功" : "战机坠毁";
    $("resultMessage").textContent = victory ? "赤曜核心已解除封锁。这片星域，记住你的名字。" : `抵达 ${STAGES[state.stage].name} · 第 ${state.wave} 波。调整一下航线，再冲一次！`;
    $("finalScore").textContent = fmt(state.score); $("newBest").hidden = !(state.score > previous && state.score > 0);
    $("finalKills").textContent = state.kills; $("finalStage").textContent = `${state.stage + 1}/${STAGES.length}`; $("finalCombo").textContent = state.maxCombo;
    $("endScreen").hidden = false; $("pauseScreen").hidden = true; $("flightStatus").textContent = victory ? "凯旋" : "待整备";
    $("hud").setAttribute("aria-hidden", "true"); $("bossHud").classList.remove("visible");
    if (victory) sfx("win"); else sfx("hurt"); refreshRecord();
    $("againButton").focus({ preventScroll: true });
  }

  function update(dt) {
    if (state.mode === "paused") return;
    state.time += dt;
    state.scroll += dt * (state.boss ? 38 : 69);
    for (const s of stars) { s.y += s.speed * dt * (state.boss ? .66 : 1); if (s.y > H + 4) { s.y = -4; s.x = rand(0, W); } }
    for (const b of scenery) {
      b.y += b.speed * dt * (state.boss ? .5 : 1);
      if (b.y > H + 100) { b.y = -100 - rand(0, 140); b.x = b.side < 0 ? rand(-25, 105) : rand(W - 105, W + 25); b.w = rand(25, 86); }
    }
    state.flash = Math.max(0, state.flash - dt * 2.2);
    state.shake = Math.max(0, state.shake - dt * 34);
    state.bannerTime = Math.max(0, state.bannerTime - dt);
    state.messageTime = Math.max(0, state.messageTime - dt);
    state.comboTime = Math.max(0, state.comboTime - dt);
    if (state.comboTime <= 0) state.combo = 0;
    state.hitFreeze = Math.max(0, state.hitFreeze - dt);
    updateParticles(dt);
    if (state.mode !== "playing") return;

    const ship = SHIPS[state.ship];
    state.stageTime += dt; state.stageStart += dt;
    const dx = Number(keys.get("d") === true) - Number(keys.get("a") === true), dy = Number(keys.get("s") === true) - Number(keys.get("w") === true);
    if (dx || dy) {
      drag = null; const d = Math.hypot(dx, dy);
      player.x = clamp(player.x + dx / d * ship.speed * dt, 25, W - 25);
      player.y = clamp(player.y + dy / d * ship.speed * dt, 82, H - 39);
    }
    if (drag) {
      // Follow the finger 1:1 so large movements work even on slow devices.
      player.x += clamp(drag.x - player.x, -460 * dt, 460 * dt);
      player.y += clamp(drag.y - player.y, -460 * dt, 460 * dt);
    }
    player.x = clamp(player.x, 22, W - 22); player.y = clamp(player.y, 76, H - 35);
    player.invuln = Math.max(0, player.invuln - dt); player.bombTimer = Math.max(0, player.bombTimer - dt);
    player.gunTimer = Math.max(0, player.gunTimer - dt);
    const firing = state.charging || keys.get("j") || keys.get(" ") || keys.get("k");
    if (firing && player.gunTimer <= 0 && state.hitFreeze <= 0) {
      player.gunTimer = ship.cd * (state.charging ? .86 : 1); player.shots++;
      fireGun(player.x, player.y, ship, player.shots);
      sfx("shoot");
    }
    if (state.charging) {
      state.chargeTime += dt;
      state.charge = Math.min(1, state.chargeTime / .73);
      if (state.chargeTime >= .73) { state.chargeTime = .73; if (!state.chargeReady) { state.chargeReady = true; sfx("charge"); } }
    }
    updateWaves(dt);
    updateEntities(dt);
    if (state.mode === "playing" && state.lives <= 0) finishGame(false);
    syncHud();
  }

  function fireGun(x, y, ship, n) {
    const add = (ox, angle, kind, power = 1) => pShots.push({ x: x + ox, y: y - 20, vx: Math.sin(angle) * 820, vy: -Math.cos(angle) * 820, r: kind === "heavy" ? 5 : 3.2, damage: power, kind, life: 1.65 });
    if (ship.gun === "spread") {
      add(-12, -.068, "laser"); add(12, .068, "laser");
      if (n % 4 === 0) { add(-17, -.22, "side"); add(17, .22, "side"); }
    } else if (ship.gun === "twin") {
      add(-7, 0, "laser"); add(7, 0, "laser");
      if (n % 5 === 0) { add(-10, -.1, "side"); add(10, .1, "side"); }
    } else {
      add(-13, 0, "heavy", 1.65); add(13, 0, "heavy", 1.65);
      if (n % 4 === 0) add(0, 0, "side", 1.1);
    }
  }
  function beginCharge() {
    if (state.mode !== "playing" || state.charging) return;
    state.charging = true; state.chargeTime = 0; state.chargeReady = false; state.charge = 0;
  }
  function releaseCharge() {
    if (!state.charging || state.mode !== "playing") return;
    const p = state.chargeTime / .73;
    state.charging = false; state.charge = 1; state.chargeReady = false; state.chargeTime = 0;
    if (p >= .88) {
      let target = nearestTarget(player.x, player.y - 50, 1300);
      let tx = player.x, ty = player.y - 480;
      if (target) { tx = target.x; ty = target.y; } else {
        let gap = Infinity;
        for (const e of enemies) if (e.y < player.y && Math.abs(e.x - player.x) < gap) { gap = Math.abs(e.x - player.x); tx = e.x; ty = e.y; }
      }
      const dmg = (state.ship === 2 ? 3.4 : 2.8);
      pShots.push({ x: player.x, y: player.y - 23, vx: 0, vy: -180, tx, ty, r: 8, damage: dmg, kind: "nova", homing: true, life: 1.4, color: SHIPS[state.ship].colors[0] });
      ring(player.x, player.y, 12, 70, .28, SHIPS[state.ship].colors[0]);
      state.shake = 2; sfx("charge");
    }
  }
  function nearestTarget(x, y, range) {
    let best = null, bestD = range * range;
    const pool = state.boss ? [state.boss, ...enemies] : enemies;
    for (const e of pool) { if (e.y > H + 25 || e.hp <= 0) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bestD) { bestD = d; best = e; } }
    return best;
  }
  function useBomb() {
    if (state.mode !== "playing" || player.bombTimer > 0 || state.hitFreeze > 0) return;
    const ship = SHIPS[state.ship]; player.bombTimer = 1.6; player.invuln = Math.max(player.invuln, 1.25);
    state.flash = .68; state.shake = 13;
    for (const b of eShots) { burst(b.x, b.y, 2, STAGES[state.stage].color, 85, 2, .28); addScore(15, b.x, b.y, false); }
    eShots = [];
    ring(player.x, player.y, 26, 550, .62, ship.colors[0]);
    ring(player.x, player.y, 12, 410, .38, "#f7ffff");
    burst(player.x, player.y, 34, ship.colors[0], 390, 3.5, .7);
    for (const e of enemies) if (hit(e, player, 310)) damageEnemy(e, e.boss ? 64 + state.stage * 14 : 10, true);
    sfx("bomb"); setMessage("超载冲击", ship.colors[0], 1.15);
  }
  function ring(x, y, r, grow, life, color) { rings.push({ x, y, r, grow, life, max: life, color }); }
  function burst(x, y, count, color, speed, size = 2.4, life = .42) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), v = speed * rand(.18, 1.05), t = life * rand(.45, 1);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: t, max: t, size: size * rand(.5, 1.45), color, drag: 3.2 });
    }
  }
  function updateParticles(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life -= dt; if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= Math.max(0, 1 - s.drag * dt); s.vy *= Math.max(0, 1 - s.drag * dt);
    }
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.r += r.grow * dt; r.life -= dt; if (r.life <= 0) rings.splice(i, 1); }
    for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.life -= dt; f.y -= 30 * dt; if (f.life <= 0) floaters.splice(i, 1); }
  }
  function addScore(points, x, y, floating = true) {
    state.score += Math.floor(points);
    if (floating) floaters.push({ x, y, text: "+" + Math.floor(points), life: .7, max: .7, color: "#d9fff5" });
  }
  function comboKill(e) {
    state.combo = state.comboTime > 0 ? state.combo + 1 : 1; state.comboTime = 2.65;
    const mult = 1 + Math.min(4, Math.floor(state.combo / 6) * .25);
    addScore(e.score * mult, e.x, e.y - 6); state.kills++;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
  }

  // Four escalating sectors, with rhythm-based formations and a distinct boss pattern per sector.
  function updateWaves(dt) {
    const stage = STAGES[state.stage], t = state.stageTime;
    if (!state.boss) {
      if (state.hitFreeze > 0) return;
      const waveCount = stage.waves;
      const current = Math.min(waveCount, Math.floor(t / 8.6) + 1);
      state.wave = current;
      const next = Math.floor(t / stage.formationGap);
      if (next !== state.sector) {
        state.sector = next;
        const form = next % waveCount;
        if (form === 0) spawnLine("scout", Math.min(5, 3 + Math.floor(state.stage / 2)), 92, .51);
        else if (form === 1) spawnV("viper", 5);
        else if (form === 2) spawnLine("heavy", Math.min(4, 2 + Math.floor(state.stage / 2)), 110, .75);
        else if (form === 3) spawnSide();
        else if (form === 4) spawnV("scout", 7);
        else spawnLine("charger", 4, 87, .81);
      }
      if (t >= waveCount * 8.6 + .4 && enemies.length < 2) spawnBoss();
    } else if (state.boss.entering) {
      const b = state.boss, goal = 157, progress = clamp((state.stageTime - b.spawnedAt) / 2.65, 0, 1);
      b.y = -65 + (goal + 65) * ease(progress);
      b.x = W / 2 + Math.sin(progress * Math.PI * 1.4) * 83;
      if (progress >= 1) { b.entering = false; b.y = goal; b.x = W / 2; b.t = 0; }
    }
  }
  function spawnLine(kind, count, startX, endX, delay = .14, speed = 84) {
    for (let i = 0; i < count; i++) {
      const x = startX + (endX - startX) * (count > 1 ? i / (count - 1) : 0);
      const spec = { kind, x, y: -44, delay: i * delay, hp: stageHp(kind, Math.floor(state.stage * 1.8)), t: 0, phase: i * .7, shotT: rand(.72, 1.5), vx: 0, vy: speed, baseX: x, fire: kind === "heavy" ? "fan" : "aim", r: ENEMIES[kind].r, spawnX: x, entered: false };
      enemies.push(spec);
    }
  }
  function spawnV(kind, count) {
    for (let i = 0; i < count; i++) {
      const off = i - (count - 1) / 2;
      enemies.push({ kind, x: W / 2 + off * 49, y: -60 - Math.abs(off) * 38, hp: stageHp(kind, Math.floor(state.stage * 1.7)), r: ENEMIES[kind].r, t: 0, delay: 0, phase: i * .3, shotT: rand(.8, 1.9), vx: 0, vy: 79, baseX: W / 2 + off * 49, fire: "aim", entered: false });
    }
  }
  function spawnSide() {
    const heavy = state.stage >= 1;
    for (let side of [-1, 1]) {
      enemies.push({ kind: heavy ? "heavy" : "viper", x: side < 0 ? 45 : W - 45, y: -45, hp: stageHp(heavy ? "heavy" : "viper", state.stage * 2), r: ENEMIES[heavy ? "heavy" : "viper"].r, t: 0, delay: side < 0 ? 0 : .28, phase: 0, shotT: 1.2, vx: 0, vy: 95, baseX: side < 0 ? 78 : W - 78, fire: heavy ? "fan" : "aim", sweep: side, entered: false });
    }
    for (let i = 0; i < 2; i++) enemies.push({ kind: "scout", x: W / 2 + (i ? 43 : -43), y: -110, hp: stageHp("scout", state.stage), r: 13, t: 0, delay: .9, phase: 1 + i * 2, shotT: 1.65, vx: 0, vy: 82, baseX: W / 2 + (i ? 43 : -43), fire: "aim", entered: false });
  }
  function spawnBoss() {
    const s = STAGES[state.stage], hp = s.bossHp;
    state.boss = { boss: true, kind: "boss", x: W / 2, y: -65, baseX: W / 2, r: 45, hp, maxHp: hp, t: 0, entering: true, spawnedAt: state.stageTime, phase: 0, shotT: 1.35, spin: 0, spinDir: state.stage % 2 === 0 ? 1 : -1, color: s.color };
    state.bossAnnounced = true; state.bossSummon = 0;
    showBanner(BOSS_NAMES[state.stage], 2.7);
    setMessage("WARNING  /  旗舰接近", "#ffbb8c", 2.3);
    ring(W / 2, 110, 12, 380, .8, s.color); sfx("bigpop");
  }
  function stageCleared() {
    const stage = STAGES[state.stage];
    const bonus = 2400 + state.stage * 1000 + Math.max(0, state.lives) * 160;
    addScore(bonus, W / 2, 398, false);
    burst(W / 2, 340, 75, stage.color, 430, 3.5, 1.15);
    burst(W / 2, 340, 38, "#fff7d6", 275, 3.4, .9);
    ring(W / 2, 340, 20, 540, .87, "#fff2ce");
    state.shake = 17; state.flash = .62; eShots = []; state.boss = null;
    if (state.stage === STAGES.length - 1) { sfx("win"); finishGame(true); return; }
    state.stage++; state.stageTime = 0; state.sector = 0; state.wave = 1; state.charge = 1; state.charging = false; state.chargeReady = false; state.chargeTime = 0;
    player.bombTimer = 0; player.invuln = Math.max(player.invuln, 1.4);
    for (const e of enemies) { burst(e.x, e.y, 5, stage.color, 95, 2, .35); }
    enemies = []; drops = drops.filter(d => d.kind !== "gem");
    showBanner("0" + (state.stage + 1) + " / " + STAGES[state.stage].name, 2.7);
    setMessage("空域突破 · 通关奖励 +" + fmt(bonus), "#f5ffc2", 2.3);
    sfx("start");
  }

  function damageEnemy(e, damage, showHit = false) {
    if (e.hp <= 0) return;
    e.hp -= damage;
    if (showHit) { burst(e.x + rand(-e.r, e.r), e.y + rand(-e.r, e.r), 1, "#fff7dd", 65, 2, .16); }
    if (e.hp > 0) { if (showHit) sfx("hit"); return; }
    if (e.boss) {
      const color = STAGES[state.stage].color;
      state.shake = 22; state.flash = .68; burst(e.x, e.y, 45, color, 275, 3.2, .76); burst(e.x, e.y, 22, "#fff1c4", 190, 3, .58); ring(e.x, e.y, 36, 320, .66, color);
      e.dead = true; sfx("bigpop"); setTimeout(() => { if (state.boss === e && state.mode === "playing") stageCleared(); }, 360);
    } else {
      e.dead = true; comboKill(e);
      burst(e.x, e.y, e.kind === "heavy" ? 15 : 9, ENEMIES[e.kind].color, 180, 2.9, .5);
      ring(e.x, e.y, 9, 130, .28, "#ffead0");
      if (e.kind === "heavy") { state.shake = 4; sfx("bigpop"); } else sfx("pop");
      maybeDrop(e);
    }
  }
  function maybeDrop(e) {
    const roll = Math.random();
    let kind = null;
    if (e.kind === "heavy" && roll < .46) kind = pick(["power", "shield", "heal"]);
    else if (roll < .14) kind = "power";
    else if (roll < .18) kind = "heal";
    else if (roll < .23) kind = "shield";
    else if (roll < .47) kind = "gem";
    if (!kind) return;
    drops.push({ kind, x: clamp(e.x, 30, W - 30), y: e.y, vx: rand(-26, 26), vy: 92, r: kind === "gem" ? 10 : 15, t: rand(0, 6), magnet: false });
  }
  function collectDrop(d) {
    d.dead = true;
    if (d.kind === "gem") { addScore(65, d.x, d.y - 10); ring(d.x, d.y, 4, 45, .18, "#ffe3a4"); sfx("pickup"); return; }
    if (d.kind === "power") { player.shots += 6; addScore(120, d.x, d.y - 8); ring(player.x, player.y, 10, 86, .34, "#ffc6dc"); }
    if (d.kind === "heal") { if (state.lives < 5) { state.lives++; addScore(120, d.x, d.y - 8); } else addScore(700, d.x, d.y - 8); ring(player.x, player.y, 10, 86, .34, "#b1f4bc"); }
    if (d.kind === "shield") { player.invuln = Math.max(player.invuln, 4.1); addScore(120, d.x, d.y - 8); ring(player.x, player.y, 10, 120, .4, "#75e6ff"); }
    setMessage(BONUS[d.kind][0], BONUS[d.kind][1], 1.25); sfx("pickup");
  }
  function enemyShoot(e, angle, speed, r = 4.2, color = "#ffcc90") {
    if (eShots.length > 440 || state.mode !== "playing") return;
    eShots.push({ x: e.x, y: e.y + e.r * .4, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r, color, grazed: false, t: 0 });
  }
  function fan(e, count, spread, speed, offset = Math.PI / 2) {
    for (let i = 0; i < count; i++) enemyShoot(e, offset + spread * (i / Math.max(1, count - 1) - .5), speed, e.boss ? 5.1 : 4.2);
  }
  function aimedShot(e, speed, spread = 0, r = 4.2) {
    const a = Math.atan2(player.y - e.y, player.x - e.x);
    for (let i = 0; i < spread; i++) enemyShoot(e, a + (i - (spread - 1) / 2) * .17, speed, r);
  }
  function updateBoss(b, dt) {
    b.t += dt; b.spin += dt * b.spinDir;
    b.x = W / 2 + Math.sin(b.t * (.55 + state.stage * .065)) * (112 + state.stage * 8);
    b.y = 157 + Math.sin(b.t * .8) * 10;
    b.shotT -= dt;
    const cycle = (b.t % 8.7);
    const phase = b.hp / b.maxHp < .46 ? 1 : 0;
    const st = STAGES[state.stage];
    if (b.shotT <= 0) {
      if (cycle < 2.2) {
        // Sparse, aimed bursts that leave a readable dodge lane.
        aimedShot(b, (175 + state.stage * 20) * st.bossSpeed, 3 + state.stage, 4.6);
        b.shotT = (phase ? .43 : .57) * st.bossGap;
      } else if (cycle < 5.4) {
        b.phase = (b.phase + 1) % 24;
        const n = Math.max(3, 7 + state.stage + phase + st.bossFan);
        fan(b, n, 1.5 + state.stage * .19, (154 + state.stage * 9) * st.bossSpeed, b.spin);
        b.shotT = .6 * st.bossGap;
      } else if (cycle < 6.55) {
        aimedShot(b, (205 + state.stage * 14) * st.bossSpeed, 4 + state.stage * 2, 4.6);
        b.shotT = .53 * st.bossGap;
      } else {
        if (b.shotT < -.75) {
          fan(b, Math.max(6, 12 + state.stage * 2 + st.bossFan), Math.PI * 1.72, (118 + state.stage * 6) * st.bossSpeed, b.t * 1.7);
          b.shotT = .53 * st.bossGap;
        }
      }
    }
    if (b.hp < b.maxHp * (.72 - (phase ? .3 : 0)) && state.bossSummon < 1 + phase * 2 + state.stage) {
      state.bossSummon++;
      enemies.push({ kind: phase ? "scout" : "viper", x: rand(95, W - 95), y: -26, hp: Math.max(1, Math.round((4 + state.stage * 2) * st.hpScale)), r: 14, t: 0, delay: 0, phase: 0, shotT: 1.4, vx: 0, vy: 82, baseX: rand(95, W - 95), fire: "aim", entered: false });
    }
  }
  function updateEntities(dt) {
    // Player projectiles; charged shots steer smoothly to their selected target.
    for (let i = pShots.length - 1; i >= 0; i--) {
      const s = pShots[i]; s.life -= dt;
      if (s.homing) {
        let target = state.boss || enemies.find(e => e.id === s.targetId);
        if (target && target.hp <= 0) target = null;
        if (!target) {
          let nearest = Infinity; const pool = state.boss ? [state.boss, ...enemies] : enemies;
          for (const e of pool) { if (e.hp <= 0 || e.y < 30 || e.y > H) continue; const d = (e.x - s.x) ** 2 + (e.y - s.y) ** 2; if (d < nearest) { nearest = d; target = e; } }
        }
        if (target) { s.targetId = target.id; s.tx = target.x; s.ty = target.y; }
        const a = Math.atan2(s.ty - s.y, s.tx - s.x), desired = Math.atan2(s.vy, s.vx), diff = Math.atan2(Math.sin(a - desired), Math.cos(a - desired));
        const speed = Math.min(950, Math.hypot(s.vx, s.vy) + 1600 * dt);
        const na = desired + clamp(diff, -5.6 * dt, 5.6 * dt);
        s.vx = Math.cos(na) * speed; s.vy = Math.sin(na) * speed;
        if (Math.random() < dt * 60) sparks.push({ x: s.x, y: s.y, vx: rand(-15, 15), vy: rand(5, 40), life: .3, max: .3, size: rand(1.2, 2.4), color: s.color, drag: 2 });
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0 || s.y < -45 || s.y > H + 20 || s.x < -30 || s.x > W + 30) { pShots.splice(i, 1); continue; }
      const pool = state.boss && !state.boss.dead ? [state.boss, ...enemies] : enemies;
      for (const e of pool) {
        if (e.hp <= 0 || e.y < -20 || !hit(s, e, s.r + e.r)) continue;
        if (s.homing) {
          damageEnemy(e, s.damage, true);
          burst(s.x, s.y, 12, s.color, 170, 3, .35); ring(s.x, s.y, 8, 180, .27, s.color);
          pShots.splice(i, 1); state.shake = 3;
        } else { damageEnemy(e, s.damage, true); pShots.splice(i, 1); }
        break;
      }
    }

    // Enemies and their attacks.
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (e.hp <= 0) { enemies.splice(i, 1); continue; }
      if (e.delay > 0) { e.delay -= dt; continue; }
      e.t += dt;
      const spd = state.stage * 7, fireGap = STAGES[state.stage].fireGap;
      if (e.kind === "scout") {
        e.y += e.vy * dt; e.x = e.baseX + Math.sin(e.t * 1.75 + e.phase) * 34;
        e.shotT -= dt; if (e.shotT <= 0 && e.y > 15 && e.y < H * .72) { aimedShot(e, 164 + spd, 1, 4); e.shotT = (rand(1.8, 2.6) - state.stage * .13) * fireGap; }
      } else if (e.kind === "viper") {
        e.y += e.vy * dt; e.x = e.baseX + Math.sin(e.t * 1.55 + e.phase) * 36;
        e.shotT -= dt; if (e.shotT <= 0 && e.y > 30 && e.y < H * .7) { aimedShot(e, 169 + spd, 3, 4.3); e.shotT = (rand(2.15, 2.7) - state.stage * .15) * fireGap; }
      } else if (e.kind === "heavy") {
        if (e.t < 4.6) e.y += e.vy * dt; else { e.y += 15 * dt; }
        if (e.sweep) e.x = e.baseX + Math.sin(e.t * .85) * 37;
        e.shotT -= dt;
        if (e.shotT <= 0 && e.y > 52 && e.y < H * .64) {
          if (e.sweep || state.stage % 2) fan(e, 3 + state.stage, .85 + state.stage * .12, 137 + spd, Math.PI / 2 + Math.sin(e.t * 1.3) * .5);
          else aimedShot(e, 167 + spd, 3, 4.2);
          e.shotT = (rand(2.15, 2.85) - state.stage * .1) * fireGap;
        }
      } else if (e.kind === "charger") {
        e.y += e.vy * dt;
        if (e.t > 2.45 && e.t < 2.82) e.vx = (player.x - e.x) / .9;
        if (e.t >= 2.82) { e.x = clamp(e.x + e.vx * dt, 20, W - 20); e.y += 270 * dt; }
      }
      if (e.y > H + 52 || e.x < -85 || e.x > W + 85) { enemies.splice(i, 1); continue; }
      if (hit(e, player, e.r + player.r - 2) && player.invuln <= 0) damageEnemy(e, 30, true);
    }
    if (state.boss) {
      const b = state.boss;
      if (!b.dead && !b.entering) updateBoss(b, dt);
      if (!b.dead && b.y > 65 && hit(b, player, b.r + player.r - 7)) hurtPlayer();
    }

    // Bullet clearing, bullets passing the screen, and graze bonuses.
    for (let i = eShots.length - 1; i >= 0; i--) {
      const s = eShots[i]; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < -18 || s.x > W + 18 || s.y < -18 || s.y > H + 22 || s.t > 12) { eShots.splice(i, 1); continue; }
      const dx = s.x - player.x, dy = s.y - player.y, dd = dx * dx + dy * dy, collision = s.r + player.r - 4;
      if (dd < collision * collision && player.invuln <= 0) {
        eShots.splice(i, 1); hurtPlayer(); if (state.mode !== "playing") return;
      } else if (!s.grazed && dd < (collision + 16) ** 2) {
        s.grazed = true; addScore(36, s.x, s.y - 4); ring(s.x, s.y, 6, 80, .23, "#b8ffe6"); sfx("graze");
      }
    }
    if (player.invuln > 0) for (let i = eShots.length - 1; i >= 0; i--) if (hit(eShots[i], player, eShots[i].r + 13)) { burst(eShots[i].x, eShots[i].y, 2, "#bdf5f0", 90, 2, .18); eShots.splice(i, 1); }

    // Drops gravitate toward the player when close; pickups do not cost lives.
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.t += dt;
      if (d.kind === "gem" && hit(d, player, 149)) d.magnet = true;
      if (d.magnet) { const a = angleTo(d.x, d.y, player.x, player.y); d.vx += Math.cos(a) * 1250 * dt; d.vy += Math.sin(a) * 1250 * dt; const max = Math.min(620, 150 + d.t * 75), v = Math.hypot(d.vx, d.vy); if (v > max) { d.vx *= max / v; d.vy *= max / v; } }
      else { d.vx *= Math.max(0, 1 - dt * 2); d.y += d.vy * dt; }
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (hit(d, player, d.r + 22)) { collectDrop(d); continue; }
      if (d.y > H + 25) drops.splice(i, 1);
    }
  }
  function hurtPlayer() {
    if (player.invuln > 0 || state.mode !== "playing") return;
    state.lives--; state.combo = 0; state.comboTime = 0; state.charging = false; state.charge = 1; state.chargeReady = false; state.chargeTime = 0;
    state.shake = 12; state.flash = .28; state.hitFreeze = .065;
    burst(player.x, player.y, 27, "#ffce95", 275, 3, .64); burst(player.x, player.y, 16, "#fb657d", 185, 2.6, .47); ring(player.x, player.y, 12, 195, .4, "#ffc996");
    sfx("hurt");
    if (state.lives <= 0) { finishGame(false); return; }
    player.x = W / 2; player.y = H - 114; player.invuln = STAGES[state.stage].respawnInvuln; player.bombTimer = .7;
    for (let i = eShots.length - 1; i >= 0; i--) if (hit(eShots[i], player, 115)) { burst(eShots[i].x, eShots[i].y, 2, "#bdf5f0", 90, 2, .18); eShots.splice(i, 1); }
    setMessage("机体受损 · 剩余 " + state.lives + " 次", "#ffc6ae", 1.7);
  }

  // ---- Rendering --------------------------------------------------------------------------------
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function poly(points, color) { ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]); for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); }
  function glow(x, y, r, color) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, "#0000"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function background() {
    const s = STAGES[state.stage], t = state.time;
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, s.deep); g.addColorStop(.53, s.mid); g.addColorStop(1, s.deep); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    glow(W * .32 + Math.sin(t * .12) * 34, H * .30, 345, s.color + "22");
    glow(W * .91, H * .78, 250, s.accent + "66");
    ctx.save(); ctx.globalAlpha = .13; ctx.strokeStyle = s.color; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(W * .62, 470, 190 + state.stage * 23, 0, TAU); ctx.stroke(); ctx.setLineDash([3, 11]);
    ctx.beginPath(); ctx.arc(W * .62, 470, 135 + state.stage * 23, 0, TAU); ctx.stroke(); ctx.restore();
    for (const b of scenery) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.globalAlpha = b.alpha;
      ctx.fillStyle = s.accent; ctx.beginPath(); ctx.moveTo(b.side * b.w * .45, 0); ctx.lineTo(0, -b.h * .23); ctx.lineTo(b.side * b.w * .27, b.h * .43); ctx.lineTo(-b.side * b.w * .7, b.h * .55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = s.color; ctx.globalAlpha = b.alpha * .31; ctx.beginPath(); ctx.moveTo(b.side * b.w * .45, 0); ctx.lineTo(0, -b.h * .23); ctx.lineTo(-b.side * b.w * .12, b.h * .05); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // Soft drifting cloud banks and distant arch lights.
    ctx.save(); ctx.globalAlpha = .07; ctx.fillStyle = s.color;
    for (let i = 0; i < 4; i++) { const x = W * (i % 2 ? .85 : .09) + Math.sin(t * .11 + i * 2.2) * 19, y = ((i * 256 + state.scroll * .28) % 1120) - 160; ctx.beginPath(); ctx.ellipse(x, y, 108, 24, -.22, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + 35, y - 13, 66, 20, -.22, 0, TAU); ctx.fill(); }
    ctx.restore();
    for (const p of stars) {
      ctx.globalAlpha = p.a * (.82 + Math.sin(t * 2.5 + p.x) * .18); ctx.fillStyle = p.color;
      if (p.r < 1.35) ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    // Edge guides, deliberately restrained so bullets stay readable.
    const edge = ctx.createLinearGradient(0, 0, 36, 0); edge.addColorStop(0, "#0208164d"); edge.addColorStop(1, "#02081600"); ctx.fillStyle = edge; ctx.fillRect(0, 0, 36, H);
    const edgeR = ctx.createLinearGradient(W, 0, W - 36, 0); edgeR.addColorStop(0, "#0208164d"); edgeR.addColorStop(1, "#02081600"); ctx.fillStyle = edgeR; ctx.fillRect(W - 36, 0, 36, H);
  }
  function drawPlayer() {
    if (!player || state.mode === "menu" || (state.mode === "end" && state.lives <= 0)) return;
    if (player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0) return;
    const s = SHIPS[state.ship], x = player.x, y = player.y, t = state.time;
    ctx.save(); ctx.translate(x, y);
    if (player.invuln > 0) { ctx.save(); ctx.strokeStyle = "#80f0f2"; ctx.globalAlpha = .3 + .15 * Math.sin(t * 14); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 24 + Math.sin(t * 10) * 2, 0, TAU); ctx.stroke(); ctx.restore(); }
    glow(0, 22, 38, s.colors[0] + "3a");
    // Engine light, sprite shadow and hard-edged pixel silhouette.
    ctx.fillStyle = s.colors[0]; ctx.globalAlpha = .25; ctx.beginPath(); ctx.ellipse(0, 23, 10, 16 + Math.sin(t * 41) * 3, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    poly([[-7, 20], [7, 20], [5, 31], [2, 34], [-2, 34], [-5, 31]], s.colors[0]);
    poly([[-4, 22], [4, 22], [2, 35 + Math.sin(t * 46) * 3], [-2, 32]], "#fff4ce");
    ctx.fillStyle = "#061a30b3"; ctx.beginPath(); ctx.ellipse(1, 7, 24, 28, 0, 0, TAU); ctx.fill();
    if (state.ship === 0) {
      poly([[-25, 12], [-14, 7], [-7, -7], [0, -27], [7, -7], [14, 7], [25, 12], [20, 19], [9, 15], [8, 23], [0, 29], [-8, 23], [-9, 15], [-20, 19]], "#168a91");
      poly([[-17, 10], [-10, 4], [-4, -12], [0, -22], [4, -12], [10, 4], [17, 10], [10, 13], [6, 11], [5, 20], [-5, 20], [-6, 11], [-10, 13]], s.colors[0]);
      poly([[-9, 3], [0, -22], [0, 8], [-5, 8], [-5, 15], [0, 21], [-4, 20], [-9, 11]], s.colors[1]);
      poly([[-14, 9], [-6, 4], [-3, 10], [-15, 13]], "#0d506c"); poly([[14, 9], [6, 4], [3, 10], [15, 13]], "#0d506c");
      ctx.fillStyle = "#ffdf8f"; ctx.fillRect(-2, 13, 4, 4); ctx.fillStyle = "#fff8c6"; ctx.fillRect(-1, 14, 2, 2);
      ctx.fillStyle = "#0a4760"; ctx.fillRect(-1, -11, 2, 9); ctx.fillStyle = "#fff1cb"; ctx.fillRect(-1, -26, 2, 5);
    } else if (state.ship === 1) {
      poly([[-19, 9], [-11, 2], [-4, -13], [0, -25], [4, -13], [11, 2], [19, 9], [12, 13], [6, 12], [3, 23], [-3, 23], [-6, 12], [-12, 13]], s.colors[0]);
      poly([[-12, 8], [0, -21], [0, 8], [-5, 12], [-1, 22], [-3, 21], [-7, 11]], "#fff4d2");
      poly([[-15, 5], [-7, 2], [-4, 10], [-15, 10]], "#bb624a"); poly([[15, 5], [7, 2], [4, 10], [15, 10]], "#bb624a");
      ctx.fillStyle = "#fff7c2"; ctx.fillRect(-2, -9, 4, 8); ctx.fillStyle = "#ff8157"; ctx.fillRect(-1, -8, 2, 5);
      poly([[-6, 16], [0, 12], [6, 16], [2, 18], [-2, 18]], "#ff976e");
      ctx.fillStyle = s.colors[2]; ctx.fillRect(-4, 22, 3, 5); ctx.fillRect(2, 22, 3, 5);
    } else {
      poly([[-27, 12], [-21, 3], [-14, -4], [-7, -20], [0, -28], [7, -20], [14, -4], [21, 3], [27, 12], [23, 22], [14, 16], [10, 24], [0, 29], [-10, 24], [-14, 16], [-23, 22]], "#655896");
      poly([[-20, 10], [-15, 4], [-9, -10], [0, -23], [9, -10], [15, 4], [20, 10], [15, 14], [9, 10], [6, 20], [-6, 20], [-9, 10], [-15, 14]], s.colors[0]);
      poly([[-11, 6], [0, -23], [0, 8], [-6, 12], [-4, 20], [0, 23], [-7, 21]], s.colors[1]);
      ctx.fillStyle = "#413567"; ctx.fillRect(-17, 9, 5, 9); ctx.fillRect(12, 9, 5, 9);
      ctx.fillStyle = "#ffbd9a"; ctx.fillRect(-7, -3, 3, 7); ctx.fillRect(4, -3, 3, 7); ctx.fillStyle = "#fff1c9"; ctx.fillRect(-1, -14, 2, 14);
      ctx.fillStyle = "#c6d2ff"; ctx.fillRect(-10, 22, 2, 5); ctx.fillRect(8, 22, 2, 5);
    }
    ctx.restore();
  }
  function drawEnemy(e) {
    const color = e.kind === "boss" ? STAGES[state.stage].color : ENEMIES[e.kind].color;
    const x = e.x, y = e.y, t = e.t, frame = (t * 5) % 2 > 1 ? 1 : 0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(e.kind === "charger" ? Math.sin(t * 8) * .035 : 0);
    if (e.kind === "boss") {
      glow(0, 10, 128, color + "30");
      ctx.fillStyle = "#04101da6"; ctx.beginPath(); ctx.ellipse(2, 8, 71, 53, 0, 0, TAU); ctx.fill();
      // Twin armored nacelles with independently animated engine exhausts.
      poly([[-77, -8], [-62, -22], [-34, -18], [-22, 1], [-37, 21], [-61, 17], [-68, 9]], "#354764");
      poly([[77, -8], [62, -22], [34, -18], [22, 1], [37, 21], [61, 17], [68, 9]], "#354764");
      poly([[-67, -11], [-58, -17], [-37, -14], [-32, -6], [-37, 9], [-61, 10], [-65, 5]], "#7f99b7");
      poly([[67, -11], [58, -17], [37, -14], [32, -6], [37, 9], [61, 10], [65, 5]], "#7f99b7");
      poly([[-71, -13], [-61, -16], [-38, -12], [-35, -7], [-40, -3], [-63, -4]], color);
      poly([[71, -13], [61, -16], [38, -12], [35, -7], [40, -3], [63, -4]], color);
      ctx.fillStyle = color; ctx.globalAlpha = .55; ctx.fillRect(-64, 17, 10, 13 + frame * 6); ctx.fillRect(54, 17, 10, 13 + frame * 6); ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff0c8"; ctx.fillRect(-61, 16, 4, 10 + frame * 5); ctx.fillRect(57, 16, 4, 10 + frame * 5);
      // Main hull and wing armor.
      poly([[-39, -21], [-24, -43], [0, -51], [24, -43], [39, -21], [48, 10], [33, 27], [21, 41], [0, 34], [-21, 41], [-33, 27], [-48, 10]], "#172b4a");
      poly([[-28, -25], [-15, -39], [0, -45], [15, -39], [28, -25], [33, 3], [18, 13], [0, 5], [-18, 13], [-33, 3]], "#506785");
      poly([[-25, -24], [-11, -36], [0, -40], [11, -36], [25, -24], [20, -12], [0, -20], [-20, -12]], "#a6bbd0");
      poly([[-39, -9], [-28, -14], [-20, 7], [-27, 20], [-36, 11]], "#29435e");
      poly([[39, -9], [28, -14], [20, 7], [27, 20], [36, 11]], "#29435e");
      poly([[-27, 13], [0, 1], [27, 13], [17, 26], [0, 18], [-17, 26]], "#243b5a");
      // Forward-facing sensor block, kept low so the rotating core stays the focal point.
      poly([[-15, -14], [0, -26], [15, -14], [12, 1], [-12, 1]], "#0b182e");
      // Rotating core, with a warm contrast to the sector palette.
      ctx.save(); ctx.translate(0, -6); ctx.rotate(t * .7); glow(0, 0, 30, color + "55");
      ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "#ffebbd"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.stroke();
      ctx.fillStyle = "#fff4d6"; ctx.beginPath(); ctx.arc(0, 0, 5, 0, TAU); ctx.fill();
      ctx.fillStyle = "#ffb17b"; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.fillRect(-1.5, -21, 3, 4); } ctx.restore();
      ctx.fillStyle = "#ffcb87"; ctx.fillRect(-36, 3, 5, 6); ctx.fillRect(31, 3, 5, 6);
      ctx.fillStyle = "#182c4b"; ctx.fillRect(-23, 22, 46, 7);
      ctx.fillStyle = color; for (let i = 0; i < 6; i++) ctx.fillRect(-19 + i * 7, 24, 3, 3);
      poly([[-6, 34], [0, 27], [6, 34], [0, 39]], "#ffb571");
      // Weak-point shields flicker with phase changes.
      if (e.hp < e.maxHp * .46) { ctx.globalAlpha = .24 + .16 * Math.sin(t * 7); ctx.strokeStyle = "#ffc2a7"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 66, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    } else if (e.kind === "scout") {
      ctx.fillStyle = "#020e20aa"; ctx.beginPath(); ctx.ellipse(1, 4, 23, 14, 0, 0, TAU); ctx.fill();
      poly([[-19, -4], [-7, -9], [0, -18], [7, -9], [19, -4], [12, 7], [5, 4], [3, 14], [-3, 14], [-5, 4], [-12, 7]], "#81516b");
      poly([[-15, -3], [-6, -7], [0, -15], [6, -7], [15, -3], [9, 4], [3, 2], [0, 9], [-3, 2], [-9, 4]], color);
      poly([[-5, -6], [0, -15], [2, -4], [-2, -1]], "#ffd4c5"); ctx.fillStyle = "#fff5d4"; ctx.fillRect(-4, -2, 8, 4); ctx.fillStyle = "#ff6d79"; ctx.fillRect(-2, -1, 4, 2);
      ctx.fillStyle = "#ffa38b"; ctx.fillRect(-10, -7, 3, 2); ctx.fillRect(7, -7, 3, 2);
    } else if (e.kind === "viper") {
      ctx.fillStyle = "#020e20aa"; ctx.beginPath(); ctx.ellipse(1, 3, 21, 17, 0, 0, TAU); ctx.fill();
      poly([[-23, -7], [-9, -13], [0, -19], [9, -13], [23, -7], [15, 9], [6, 8], [0, 16], [-6, 8], [-15, 9]], "#463a85");
      poly([[-18, -6], [-8, -10], [0, -16], [8, -10], [18, -6], [11, 5], [4, 5], [0, 11], [-4, 5], [-11, 5]], color);
      poly([[-7, -8], [0, -16], [2, 2], [-2, 2]], "#f0e1ff"); ctx.fillStyle = "#fff8c4"; ctx.fillRect(-4, -3, 8, 4); ctx.fillStyle = "#845fe2"; ctx.fillRect(-2, -2, 4, 2);
      ctx.fillStyle = "#d2a5ff"; ctx.fillRect(-15, -4, 3, 3); ctx.fillRect(12, -4, 3, 3);
    } else if (e.kind === "heavy") {
      ctx.fillStyle = "#020e20aa"; ctx.beginPath(); ctx.ellipse(1, 5, 32, 25, 0, 0, TAU); ctx.fill();
      poly([[-27, -7], [-18, -14], [-10, -11], [-6, -22], [6, -22], [10, -11], [18, -14], [27, -7], [23, 14], [13, 18], [7, 26], [-7, 26], [-13, 18], [-23, 14]], "#744834");
      poly([[-20, -6], [-13, -10], [-8, -8], [-5, -17], [5, -17], [8, -8], [13, -10], [20, -6], [17, 10], [9, 13], [5, 21], [-5, 21], [-9, 13], [-17, 10]], color);
      poly([[-8, -13], [0, -18], [8, -13], [7, 7], [-7, 7]], "#ffe0a0"); ctx.fillStyle = "#8e442e"; ctx.fillRect(-12, 9, 24, 5);
      ctx.fillStyle = "#ffeac1"; ctx.fillRect(-5, -10, 10, 6); ctx.fillStyle = "#ff7369"; ctx.fillRect(-2, -8, 4, 3);
      ctx.fillStyle = "#ffce87"; ctx.fillRect(-14, 15, 4, 7); ctx.fillRect(10, 15, 4, 7);
    } else {
      ctx.fillStyle = "#020e20aa"; ctx.beginPath(); ctx.ellipse(1, 4, 15, 20, 0, 0, TAU); ctx.fill();
      poly([[0, 20], [-8, 7], [-17, -7], [-7, -4], [0, -20], [7, -4], [17, -7], [8, 7]], "#7e4c35");
      poly([[0, 17], [-6, 3], [-13, -5], [-5, -2], [0, -17], [5, -2], [13, -5], [6, 3]], color);
      poly([[-4, -2], [0, -17], [0, 5], [-3, 7]], "#fff8c7"); ctx.fillStyle = "#eb754e"; ctx.fillRect(-3, -2, 6, 4);
    }
    // Tiny hit bar only when wounded; heavy armor is easy to distinguish by silhouette.
    if (!e.boss && e.hp < ENEMIES[e.kind].hp && e.delay <= 0) { ctx.fillStyle = "#061325b5"; ctx.fillRect(-e.r, -e.r - 9, e.r * 2, 3); ctx.fillStyle = color; ctx.fillRect(-e.r, -e.r - 9, e.r * 2 * clamp(e.hp / ENEMIES[e.kind].hp, 0, 1), 3); }
    ctx.restore();
  }
  function drawBulletsAndShots() {
    for (const s of pShots) {
      ctx.save(); ctx.translate(s.x, s.y);
      if (s.kind === "nova") {
        const a = Math.atan2(s.vy, s.vx), col = s.color || "#85fff0";
        glow(0, 0, 25, col + "77");
        ctx.rotate(a + Math.PI / 2); ctx.fillStyle = "#e4fffb"; poly([[0, -15], [7, 0], [0, 12], [-7, 0]], "#dcfffb"); poly([[0, -12], [3, 0], [0, 7], [-3, 0]], col);
        ctx.fillStyle = "#fff"; ctx.fillRect(-1, -8, 2, 5); ctx.globalAlpha = .6; ctx.fillStyle = col; ctx.fillRect(-10, -2, 3, 3); ctx.fillRect(7, 1, 3, 3);
      } else if (s.homing) {
        ctx.globalAlpha = 1;
        glow(0, 0, 28, s.color + "99");
        ctx.rotate(Math.atan2(s.vy, s.vx) + Math.PI / 2);
        ctx.fillStyle = "#e6fffb"; poly([[0, -19], [9, 1], [5, 10], [0, 16], [-5, 10], [-9, 1]], "#ddfff9");
        poly([[0, -15], [4, 0], [0, 10], [-4, 0]], s.color);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(-1.5, -10, 3, 10);
      } else if (s.kind === "heavy") {
        glow(0, 0, 12, "#aae4ff66"); ctx.fillStyle = "#a9d7ff"; ctx.fillRect(-4, -6, 8, 14); ctx.fillStyle = "#f5feff"; ctx.fillRect(-2, -8, 4, 14);
      } else if (s.kind === "side") {
        ctx.fillStyle = "#83d4f7"; ctx.fillRect(-2, -8, 4, 11); ctx.fillStyle = "#e0fbff"; ctx.fillRect(-1, -8, 2, 8);
      } else {
        glow(0, 0, 12, SHIPS[state.ship].colors[0] + "59"); ctx.fillStyle = SHIPS[state.ship].colors[0]; ctx.fillRect(-3, -9, 6, 18); ctx.fillStyle = "#effffc"; ctx.fillRect(-1, -11, 2, 15);
      }
      ctx.restore();
    }
    for (const s of eShots) {
      ctx.save(); ctx.translate(s.x, s.y);
      glow(0, 0, s.r * 3.2, "#ffb4b64d");
      ctx.fillStyle = "#fff3df"; ctx.beginPath(); ctx.arc(0, 0, s.r * .66, 0, TAU); ctx.fill();
      ctx.strokeStyle = s.color; ctx.lineWidth = Math.max(1.5, s.r * .31); ctx.beginPath(); ctx.arc(0, 0, s.r * .87, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
  function drawDrops() {
    for (const d of drops) {
      const col = BONUS[d.kind][1], x = d.x, y = d.y + Math.sin(d.t * 5) * 2;
      ctx.save(); ctx.translate(x, y);
      glow(0, 0, d.r + 14, col + "44");
      if (d.kind === "gem") {
        ctx.rotate(Math.PI / 4); ctx.fillStyle = "#ffd67c"; ctx.fillRect(-6, -6, 12, 12); ctx.fillStyle = "#fff8c9"; ctx.fillRect(-4, -4, 5, 5); ctx.strokeStyle = "#b7803e"; ctx.lineWidth = 1; ctx.strokeRect(-6, -6, 12, 12);
      } else {
        ctx.fillStyle = "#071426c9"; ctx.beginPath(); ctx.arc(0, 0, d.r + 3, 0, TAU); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, d.r + 1, 0, TAU); ctx.stroke();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(0, 0, d.r - 2, 0, TAU); ctx.fill();
        ctx.fillStyle = "#081e35"; ctx.strokeStyle = "#081e35"; ctx.lineWidth = 2.3; ctx.lineCap = "square";
        if (d.kind === "power") { ctx.fillRect(-6, -1.3, 12, 2.6); ctx.fillRect(-1.3, -6, 2.6, 12); }
        if (d.kind === "heal") { ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(-3, -2); ctx.arc(-3.5, 2, 3.5, 0, Math.PI); ctx.lineTo(0, 7); ctx.lineTo(3.5, 5); ctx.arc(3.5, 2, 3.5, 0, Math.PI); ctx.closePath(); ctx.fill(); }
        if (d.kind === "shield") { ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6, -4); ctx.lineTo(5, 2); ctx.lineTo(0, 7); ctx.lineTo(-5, 2); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill(); }
      }
      ctx.restore();
    }
  }
  function drawEffects() {
    for (const r of rings) { ctx.save(); ctx.globalAlpha = (r.life / r.max) * .75; ctx.strokeStyle = r.color; ctx.lineWidth = 1.5 + 3 * (r.life / r.max); ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke(); ctx.restore(); }
    for (const s of sparks) { const a = clamp(s.life / s.max, 0, 1); ctx.globalAlpha = a; ctx.fillStyle = s.color; ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size); }
    ctx.globalAlpha = 1;
    for (const f of floaters) { ctx.globalAlpha = clamp(f.life / .25, 0, 1); ctx.font = "700 12px ui-monospace, monospace"; ctx.textAlign = "center"; ctx.fillStyle = "#061325c4"; ctx.fillText(f.text, f.x + 1, f.y + 1); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); }
    ctx.globalAlpha = 1;
  }
  function drawInGameText() {
    ctx.save(); ctx.textAlign = "center";
    if (state.bannerTime > 0) {
      const a = Math.min(1, state.bannerTime * 2.2, (2.7 - state.bannerTime) * 2.4);
      ctx.globalAlpha = clamp(a, 0, 1);
      const y = 232; ctx.fillStyle = "#061321aa"; ctx.fillRect(0, y - 31, W, 61);
      ctx.fillStyle = STAGES[state.stage].color; ctx.fillRect(W / 2 - 44, y - 31, 88, 2);
      ctx.font = "700 22px 'Avenir Next', 'PingFang SC', sans-serif"; ctx.fillStyle = "#f0ffff"; ctx.fillText(state.banner, W / 2, y + 5);
      ctx.font = "8px ui-monospace, monospace"; ctx.fillStyle = "#a5c9d4"; ctx.fillText(state.boss ? "CAUTION  /  ORBITAL GUARDIAN" : "SECTOR CLEAR  /  MOVE FORWARD", W / 2, y + 21);
    }
    if (state.messageTime > 0) {
      ctx.globalAlpha = clamp(state.messageTime * 2.5, 0, 1);
      ctx.font = "700 14px 'PingFang SC', 'Microsoft YaHei', sans-serif";
      const text = state.message, tw = ctx.measureText(text).width + 26;
      rrect(W / 2 - tw / 2, 562, tw, 32, 6); ctx.fillStyle = "#061120d9"; ctx.fill();
      ctx.strokeStyle = "#9ab8cc4d"; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = state.messageColor || "#fff1ca"; ctx.fillText(text, W / 2, 583);
    }
    if (state.charging && state.mode === "playing") {
      const a = Math.atan2(-player.y, 0) + 0;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "#051727b5"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(player.x, player.y, 31, 0, TAU); ctx.stroke();
      ctx.strokeStyle = state.chargeReady ? "#fff6b5" : SHIPS[state.ship].colors[0]; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(player.x, player.y, 31, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, state.chargeTime / .73)); ctx.stroke();
      if (state.chargeReady) { ctx.font = "700 9px ui-monospace, monospace"; ctx.fillStyle = "#fff2ae"; ctx.fillText("TRACKING READY", player.x, player.y + 48); }
    }
    ctx.restore();
  }
  function drawMenuPreview() {
    const t = state.time, s = SHIPS[state.ship];
    const x = W / 2 + Math.sin(t * .45) * 82, y = 596 + Math.sin(t * 1.45) * 8;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * .45) * .12);
    glow(0, 20, 43, s.colors[0] + "3d");
    ctx.fillStyle = s.colors[0]; ctx.globalAlpha = .29; ctx.beginPath(); ctx.ellipse(0, 24, 8, 15 + Math.sin(t * 35) * 2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    poly([[-7, 18], [7, 18], [4, 33], [-4, 33]], s.colors[0]); poly([[-3, 20], [3, 20], [0, 34], [-1, 30]], "#fff4ce");
    if (state.ship === 0) { poly([[-25, 11], [-12, 7], [-6, -7], [0, -26], [6, -7], [12, 7], [25, 11], [20, 19], [8, 15], [8, 22], [0, 27], [-8, 22], [-8, 15], [-20, 19]], "#168a91"); poly([[-17, 9], [-10, 4], [-4, -12], [0, -22], [4, -12], [10, 4], [17, 9], [10, 13], [6, 11], [5, 20], [-5, 20], [-6, 11], [-10, 13]], s.colors[0]); poly([[-9, 3], [0, -22], [0, 8], [-5, 8], [-5, 15], [0, 21], [-4, 20], [-9, 11]], s.colors[1]); ctx.fillStyle = "#ffdf8f"; ctx.fillRect(-2, 13, 4, 4); ctx.fillStyle = "#fff"; ctx.fillRect(-1, -15, 2, 8); }
    else if (state.ship === 1) { poly([[-19, 9], [-11, 2], [-4, -13], [0, -25], [4, -13], [11, 2], [19, 9], [12, 13], [6, 12], [3, 22], [-3, 22], [-6, 12], [-12, 13]], s.colors[0]); poly([[-12, 8], [0, -21], [0, 8], [-5, 12], [-1, 22], [-3, 21], [-7, 11]], "#fff4d2"); ctx.fillStyle = "#fff7c2"; ctx.fillRect(-2, -9, 4, 8); ctx.fillStyle = "#ff8157"; ctx.fillRect(-1, -8, 2, 5); poly([[-15, 5], [-7, 2], [-4, 10], [-15, 10]], "#bb624a"); poly([[15, 5], [7, 2], [4, 10], [15, 10]], "#bb624a"); }
    else { poly([[-27, 12], [-21, 3], [-14, -4], [-7, -20], [0, -28], [7, -20], [14, -4], [21, 3], [27, 12], [23, 22], [14, 16], [10, 24], [0, 29], [-10, 24], [-14, 16], [-23, 22]], "#655896"); poly([[-20, 10], [-15, 4], [-9, -10], [0, -23], [9, -10], [15, 4], [20, 10], [15, 14], [9, 10], [6, 20], [-6, 20], [-9, 10], [-15, 14]], s.colors[0]); poly([[-11, 6], [0, -23], [0, 8], [-6, 12], [-4, 20], [0, 23], [-7, 21]], s.colors[1]); ctx.fillStyle = "#ffbd9a"; ctx.fillRect(-7, -3, 3, 7); ctx.fillRect(4, -3, 3, 7); }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = .19; ctx.strokeStyle = s.colors[0]; ctx.lineWidth = 1; ctx.setLineDash([2, 7]); ctx.beginPath(); ctx.ellipse(x, y + 30, 53, 8, 0, 0, TAU); ctx.stroke(); ctx.restore();
  }
  function render() {
    ctx.save(); ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    background();
    if (state.shake > 0 && state.mode === "playing") ctx.translate(rand(-state.shake, state.shake) * .45, rand(-state.shake, state.shake) * .45);
    if (state.mode === "menu") { drawMenuPreview(); drawEffects(); }
    else {
      for (const d of drops) drawDrops();
      for (const e of enemies) if (e.delay <= 0) drawEnemy(e);
      if (state.boss) drawEnemy(state.boss);
      drawBulletsAndShots(); drawPlayer(); drawEffects();
      drawInGameText();
    }
    if (state.flash > 0) { ctx.fillStyle = `rgba(213,251,255,${state.flash * .42})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
    ctx.restore();
  }

  function syncHud(force = false) {
    const stage = STAGES[state.stage];
    const key = [state.score, state.best, state.combo, state.lives, state.stage, state.wave, Math.round(state.charge * 30), state.chargeReady, Math.round(state.stageTime), state.boss ? Math.ceil(state.boss.hp / state.boss.maxHp * 100) : -1, state.bannerTime > 0 ? 1 : 0, state.chargeTime > 0 ? Math.floor(state.chargeTime * 16) : 0].join("|");
    if (!force && key === lastHud) return;
    lastHud = key;
    $("score").textContent = fmt(state.score); $("best").textContent = fmt(Math.max(state.best, state.score));
    $("comboLabel").textContent = state.combo >= 2 ? `×${(1 + Math.min(4, Math.floor(state.combo / 6) * .25)).toFixed(2)}  ·  ${state.combo} 连击` : "";
    $("stageLabel").textContent = state.boss ? `BOSS · 第 ${state.stage + 1} 空域` : `0${state.stage + 1} / 0${STAGES.length} · ${stage.name} · ${state.wave}/${stage.waves}`;
    $("lives").innerHTML = Array.from({ length: Math.max(0, state.lives) }, () => `<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M9 1 15 17 9 14 3 17z" fill="${SHIPS[state.ship].colors[0]}" stroke="#d8fff3" stroke-width=".8"/><path d="M9 3 9 13 5 15z" fill="#f1ffff"/></svg>`).join("");
    const ready = player.bombTimer <= 0;
    const pct = ready ? 100 : Math.round(clamp(1 - player.bombTimer / 1.6, 0, 1) * 100);
    $("chargeFill").style.width = pct + "%"; $("chargeFill").style.background = ready ? "#8ef5e2" : "#587d94";
    $("chargeText").textContent = ready ? "READY" : Math.ceil(player.bombTimer * 10) / 10 + "s";
    $("mobileCharge").textContent = ready ? "就绪" : Math.ceil(player.bombTimer * 10) / 10 + "s";
    const bh = $("bossHud"); bh.classList.toggle("visible", !!state.boss && !state.boss.entering);
    if (state.boss) { const ratio = clamp(state.boss.hp / state.boss.maxHp, 0, 1); $("bossName").textContent = BOSS_NAMES[state.stage]; $("bossFill").style.width = ratio * 100 + "%"; $("bossPct").textContent = Math.ceil(ratio * 100) + "%"; }
  }

  // Controls: simultaneous keyboard input, pointer-relative drag, held buttons for touch.
  const keys = new Map(); // Use explicit true/false values so prototype names (e.g. "constructor") cannot act as keys.
  const movement = { w: "w", a: "a", s: "s", d: "d", arrowup: "w", arrowleft: "a", arrowdown: "s", arrowright: "d" };
  function gameKey(e) {
    return !["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName) && !e.metaKey && !e.ctrlKey && !e.altKey;
  }
  window.addEventListener("keydown", e => {
    const key = e.key.toLowerCase();
    if (!gameKey(e)) return;
    if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) e.preventDefault();
    if (key === "enter" && state.mode !== "playing") {
      if (!$("helpScreen").hidden) { closeHelp(); return; }
      if (state.mode === "menu" || state.mode === "end") { startGame(); return; }
      if (state.mode === "paused") { resumeGame(); return; }
    }
    if (key === "m" && !e.repeat) { setMuted(!state.muted); return; }
    if (key === "h" && !e.repeat && state.mode !== "paused" && state.mode !== "end") { toggleHelp(); return; }
    if ((key === "p" || key === "escape") && !e.repeat) {
      if (state.mode === "playing") pauseGame(); else if (state.mode === "paused") resumeGame(); else if (!$("helpScreen").hidden) closeHelp(); return;
    }
    if (e.code === "KeyA") e.preventDefault();
    if (movement[key]) { keys.set(movement[key], true); drag = null; return; }
    if (key === "j" || key === " ") {
      if (state.mode === "playing" && !keys.get(key) && !state.charging && !state.chargeReady) beginCharge();
      keys.set(key, true);
    }
    if (key === "k" || key === "shift") { keys.set(key, true); if (!e.repeat && state.mode === "playing") useBomb(); }
  });
  window.addEventListener("keyup", e => {
    const key = e.key.toLowerCase();
    if (movement[key]) keys.set(movement[key], false);
    if (key === "j" || key === " ") { keys.set(key, false); if (!keys.get("j") && !keys.get(" ") && !keys.get("k")) releaseCharge(); }
    if (key === "k" || key === "shift") keys.set(key, false);
  });
  function toGame(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
  }
  canvas.addEventListener("pointerdown", e => {
    if (state.mode !== "playing" || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault(); unlockAudio();
    const p = toGame(e), dx = p.x - player.x, dy = p.y - player.y, dd = Math.hypot(dx, dy);
    drag = { id: e.pointerId, x: player.x + (dd > 96 ? dx / dd * 96 : dx), y: player.y + (dd > 96 ? dy / dd * 96 : dy) };
    canvas.setPointerCapture(e.pointerId); canvas.focus({ preventScroll: true });
  });
  canvas.addEventListener("pointermove", e => { if (state.mode !== "playing" || !drag || drag.id !== e.pointerId) return; e.preventDefault(); const p = toGame(e); drag.x = clamp(p.x, 23, W - 23); drag.y = clamp(p.y, 76, H - 35); });
  const endDrag = e => { if (drag && drag.id === e.pointerId) drag = null; };
  canvas.addEventListener("pointerup", endDrag); canvas.addEventListener("pointercancel", endDrag); canvas.addEventListener("lostpointercapture", endDrag);
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  const fire = $("mobileFire"), bomb = $("mobileBomb");
  const startFire = e => { if (state.mode !== "playing") return; e.preventDefault(); unlockAudio(); fire.setPointerCapture(e.pointerId); beginCharge(); };
  const stopFire = e => { e.preventDefault(); releaseCharge(); };
  fire.addEventListener("pointerdown", startFire); fire.addEventListener("pointerup", stopFire); fire.addEventListener("pointercancel", stopFire); fire.addEventListener("lostpointercapture", () => releaseCharge());
  fire.addEventListener("keydown", e => { if (e.key === "Enter" && !e.repeat) beginCharge(); });
  fire.addEventListener("keyup", e => { if (e.key === "Enter") releaseCharge(); });
  bomb.addEventListener("pointerdown", e => { e.preventDefault(); unlockAudio(); useBomb(); });
  bomb.addEventListener("click", e => { if (e.detail === 0) useBomb(); });

  function toggleHelp() {
    if (!$("helpScreen").hidden) { closeHelp(); return; }
    if (state.mode === "playing") { pauseGame(); state.pausedByHelp = true; }
    $("helpScreen").hidden = false;
  }
  function closeHelp() {
    $("helpScreen").hidden = true;
    if (state.pausedByHelp && state.mode === "paused") resumeGame();
    state.pausedByHelp = false;
  }
  $("startButton").addEventListener("click", startGame);
  $("againButton").addEventListener("click", startGame); $("restartButton").addEventListener("click", startGame);
  $("backButton").addEventListener("click", returnToHangar); $("resumeButton").addEventListener("click", resumeGame);
  $("helpButton").addEventListener("click", toggleHelp); $("closeHelpButton").addEventListener("click", closeHelp);
  $("soundButton").addEventListener("click", () => { setMuted(!state.muted); refreshRecord(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pauseGame(); keys.clear(); } });
  window.addEventListener("blur", () => { keys.clear(); });

  function frame(now) {
    if (!state.last) state.last = now;
    const dt = Math.min(1 / 30, Math.max(0, (now - state.last) / 1000)); state.last = now;
    state.ticks++;
    update(dt); render(); requestAnimationFrame(frame);
  }
  // Read-only QA inspection; not exposed in the page interface.
  if (params.has("test")) window.__SKYBOUND_TEST__ = { state, inspect: () => ({ player, enemies, pShots, eShots, drops, SHIPS, STAGES }), startGame, finishGame, pauseGame, resumeGame, returnToHangar, useBomb, releaseCharge, hurtPlayer, stageCleared, spawnBoss, updateWaves, damageEnemy };
  requestAnimationFrame(frame);
})();
