/* سيوف الملوك — SWORDS OF KINGS (Part 2: Kingdom Map, Marches & War Engine) */
(() => {
  "use strict";

  const MAP_W = 2200;
  const MAP_H = 1600;
  const ORIGIN_PX = 1100;
  const ORIGIN_PY = 800;
  const COORD_SCALE = 14;

  const TILE_SPRITE_PATHS = {
    world_ground: "./assets/world_ground.webp",
    keep: "./assets/keep.webp",
    barracks: "./assets/barracks.webp",
    siege: "./assets/siege.webp",
    wall: "./assets/wall.webp",
    farm: "./assets/farm.webp",
    sawmill: "./assets/sawmill.webp",
    ironmine: "./assets/ironmine.webp",
    treasury: "./assets/treasury.webp",
    wm_barbarian: "./assets/wm_barbarian.webp",
    wm_rival_fort: "./assets/wm_rival_fort.webp",
    wm_citadel: "./assets/wm_citadel.webp",
    wm_goldmine: "./assets/wm_goldmine.webp",
    wm_cavalry: "./assets/wm_cavalry.webp",
  };

  function toPxX(cx) {
    return ORIGIN_PX + (cx - 500) * COORD_SCALE;
  }

  function toPxY(cy) {
    return ORIGIN_PY + (cy - 500) * COORD_SCALE;
  }

  function toCoord(px, py) {
    return {
      x: Math.round(500 + (px - ORIGIN_PX) / COORD_SCALE),
      y: Math.round(500 + (py - ORIGIN_PY) / COORD_SCALE),
    };
  }

  function createSeedTiles() {
    return [
      {
        id: "player_castle",
        type: "player",
        name: "قلعتك",
        lvl: 1,
        cx: 500,
        cy: 500,
        spriteKey: "keep",
        size: 122,
      },
      {
        id: "imperial_citadel",
        type: "citadel",
        name: "القلعة الإمبراطورية",
        lvl: 8,
        cx: 544,
        cy: 468,
        spriteKey: "wm_citadel",
        size: 152,
        garrison: { inf_3: 85, cav_3: 55, arc_3: 75, sie_3: 25 },
        lootPool: { food: 18000, wood: 18000, iron: 9000, gold: 450 },
        cooldownUntil: 0,
      },
      // 7 Barbarian Camps (Lv 1 near player -> Lv 6 further out)
      {
        id: "barb_1",
        type: "barbarian",
        name: "معسكر البرابرة",
        lvl: 1,
        cx: 488,
        cy: 489,
        spriteKey: "wm_barbarian",
        size: 88,
        garrison: { inf_1: 18, arc_1: 10 },
        lootPool: { food: 1400, wood: 1400, iron: 500, gold: 25 },
        cooldownUntil: 0,
      },
      {
        id: "barb_2",
        type: "barbarian",
        name: "كشافة البرابرة",
        lvl: 2,
        cx: 513,
        cy: 512,
        spriteKey: "wm_barbarian",
        size: 90,
        garrison: { inf_1: 35, cav_1: 12, arc_1: 20 },
        lootPool: { food: 2200, wood: 2200, iron: 900, gold: 40 },
        cooldownUntil: 0,
      },
      {
        id: "barb_3",
        type: "barbarian",
        name: "كتيبة المغيرين",
        lvl: 3,
        cx: 472,
        cy: 515,
        spriteKey: "wm_barbarian",
        size: 92,
        garrison: { inf_2: 40, cav_1: 25, arc_2: 24 },
        lootPool: { food: 3500, wood: 3500, iron: 1400, gold: 65 },
        cooldownUntil: 0,
      },
      {
        id: "barb_4",
        type: "barbarian",
        name: "حصن الهمج",
        lvl: 4,
        cx: 526,
        cy: 482,
        spriteKey: "wm_barbarian",
        size: 94,
        garrison: { inf_2: 65, cav_2: 35, arc_2: 40, sie_1: 12 },
        lootPool: { food: 5000, wood: 5000, iron: 2200, gold: 90 },
        cooldownUntil: 0,
      },
      {
        id: "barb_5",
        type: "barbarian",
        name: "جحافل الشمال",
        lvl: 5,
        cx: 465,
        cy: 472,
        spriteKey: "wm_barbarian",
        size: 96,
        garrison: { inf_3: 55, cav_2: 45, arc_3: 45, sie_2: 18 },
        lootPool: { food: 7200, wood: 7200, iron: 3200, gold: 130 },
        cooldownUntil: 0,
      },
      {
        id: "barb_6",
        type: "barbarian",
        name: "طلائع الحديد",
        lvl: 4,
        cx: 546,
        cy: 516,
        spriteKey: "wm_barbarian",
        size: 94,
        garrison: { inf_2: 70, cav_2: 40, arc_2: 45 },
        lootPool: { food: 5200, wood: 5200, iron: 2400, gold: 95 },
        cooldownUntil: 0,
      },
      {
        id: "barb_7",
        type: "barbarian",
        name: "حرس الفوضى",
        lvl: 6,
        cx: 446,
        cy: 534,
        spriteKey: "wm_barbarian",
        size: 98,
        garrison: { inf_3: 90, cav_3: 55, arc_3: 65, sie_2: 30 },
        lootPool: { food: 9600, wood: 9600, iron: 4200, gold: 180 },
        cooldownUntil: 0,
      },
      // 6 Rival Warlord Castles
      {
        id: "rival_1",
        type: "rival",
        name: "قلعة الذئب الحديدي",
        lord: "الكونت باراك",
        lvl: 2,
        cx: 482,
        cy: 507,
        spriteKey: "wm_rival_fort",
        size: 102,
        garrison: { inf_1: 42, cav_1: 18, arc_1: 28, sie_1: 6 },
        lootPool: { food: 3800, wood: 3800, iron: 1600, gold: 80 },
        cooldownUntil: 0,
      },
      {
        id: "rival_2",
        type: "rival",
        name: "حصن الصقر الأسود",
        lord: "الدوق راغنار",
        lvl: 3,
        cx: 512,
        cy: 473,
        spriteKey: "wm_rival_fort",
        size: 104,
        garrison: { inf_2: 55, cav_2: 28, arc_2: 35, sie_1: 10 },
        lootPool: { food: 5500, wood: 5500, iron: 2500, gold: 120 },
        cooldownUntil: 0,
      },
      {
        id: "rival_3",
        type: "rival",
        name: "قلعة السيف الدامي",
        lord: "الأمير سيفار",
        lvl: 4,
        cx: 534,
        cy: 524,
        spriteKey: "wm_rival_fort",
        size: 106,
        garrison: { inf_2: 85, cav_2: 45, arc_2: 55, sie_2: 18 },
        lootPool: { food: 7800, wood: 7800, iron: 3600, gold: 170 },
        cooldownUntil: 0,
      },
      {
        id: "rival_4",
        type: "rival",
        name: "معقل الجبل الأحمر",
        lord: "اللورد فالدور",
        lvl: 5,
        cx: 454,
        cy: 492,
        spriteKey: "wm_rival_fort",
        size: 108,
        garrison: { inf_3: 70, cav_3: 40, arc_3: 50, sie_2: 20 },
        lootPool: { food: 10500, wood: 10500, iron: 4800, gold: 220 },
        cooldownUntil: 0,
      },
      {
        id: "rival_5",
        type: "rival",
        name: "حصن الرمح الفولاذي",
        lord: "ماركوس الجبار",
        lvl: 5,
        cx: 558,
        cy: 488,
        spriteKey: "wm_rival_fort",
        size: 108,
        garrison: { inf_3: 80, cav_3: 45, arc_3: 60, sie_2: 25 },
        lootPool: { food: 11200, wood: 11200, iron: 5100, gold: 240 },
        cooldownUntil: 0,
      },
      {
        id: "rival_6",
        type: "rival",
        name: "قلعة الأسد القرمزي",
        lord: "الجنرال كاسبيان",
        lvl: 6,
        cx: 495,
        cy: 470,
        spriteKey: "wm_rival_fort",
        size: 112,
        garrison: { inf_3: 110, cav_3: 70, arc_3: 85, sie_3: 24 },
        lootPool: { food: 14500, wood: 14500, iron: 6500, gold: 310 },
        cooldownUntil: 0,
      },
      // 11 Wild Resource Tiles
      { id: "res_f1", type: "resource", resKey: "food", name: "مزرعة قمح برية", lvl: 1, cx: 490, cy: 516, spriteKey: "farm", size: 78, maxRemaining: 2400, remaining: 2400, cooldownUntil: 0 },
      { id: "res_f2", type: "resource", resKey: "food", name: "وادي القمح الذهبي", lvl: 2, cx: 477, cy: 480, spriteKey: "farm", size: 80, maxRemaining: 4200, remaining: 4200, cooldownUntil: 0 },
      { id: "res_f3", type: "resource", resKey: "food", name: "سهل الحصاد الملكي", lvl: 3, cx: 518, cy: 528, spriteKey: "farm", size: 82, maxRemaining: 6500, remaining: 6500, cooldownUntil: 0 },
      { id: "res_w1", type: "resource", resKey: "wood", name: "غابة السنديان", lvl: 1, cx: 508, cy: 489, spriteKey: "sawmill", size: 78, maxRemaining: 2400, remaining: 2400, cooldownUntil: 0 },
      { id: "res_w2", type: "resource", resKey: "wood", name: "مقطع الأرز العتيق", lvl: 2, cx: 462, cy: 522, spriteKey: "sawmill", size: 80, maxRemaining: 4200, remaining: 4200, cooldownUntil: 0 },
      { id: "res_w3", type: "resource", resKey: "wood", name: "غابة الصنوبر الشمالية", lvl: 3, cx: 527, cy: 468, spriteKey: "sawmill", size: 82, maxRemaining: 6500, remaining: 6500, cooldownUntil: 0 },
      { id: "res_i1", type: "resource", resKey: "iron", name: "منجم حديد سطحي", lvl: 2, cx: 488, cy: 475, spriteKey: "ironmine", size: 78, maxRemaining: 2200, remaining: 2200, cooldownUntil: 0 },
      { id: "res_i2", type: "resource", resKey: "iron", name: "عرق الفولاذ الجبلي", lvl: 3, cx: 547, cy: 505, spriteKey: "ironmine", size: 82, maxRemaining: 3800, remaining: 3800, cooldownUntil: 0 },
      { id: "res_i3", type: "resource", resKey: "iron", name: "منجم الحديد العميق", lvl: 4, cx: 448, cy: 466, spriteKey: "ironmine", size: 84, maxRemaining: 5400, remaining: 5400, cooldownUntil: 0 },
      { id: "res_g1", type: "resource", resKey: "gold", name: "منجم ذهب نادر", lvl: 3, cx: 534, cy: 496, spriteKey: "wm_goldmine", size: 86, maxRemaining: 260, remaining: 260, cooldownUntil: 0 },
      { id: "res_g2", type: "resource", resKey: "gold", name: "خزينة الكنز المفقود", lvl: 4, cx: 468, cy: 540, spriteKey: "wm_goldmine", size: 90, maxRemaining: 420, remaining: 420, cooldownUntil: 0 },
    ];
  }

  let isInit = false;
  const spriteCache = {};
  const mapFX = [];
  const mapFloatTexts = [];
  const fireParticles = [];
  const MAX_FIRE_PARTICLES = 160;
  const worldHawks = Array.from({ length: 4 }, (_, i) => ({
    cx: 650 + i * 320,
    cy: 420 + (i % 2) * 460,
    ang: i * 1.4,
    r: 120 + i * 28,
    spd: 0.0055 + i * 0.001,
  }));
  const worldClouds = Array.from({ length: 7 }, (_, i) => ({
    x: (i * 360) % MAP_W,
    y: 140 + ((i * 250) % (MAP_H - 280)),
    rx: 150 + (i % 3) * 55,
    ry: 70 + (i % 2) * 28,
    vx: 0.24 + (i % 3) * 0.08,
    vy: 0.09 + (i % 2) * 0.04,
    alpha: 0.1 + (i % 3) * 0.03,
  }));
  const riverWaypoints = [
    [1200, 1510],
    [1420, 1415],
    [1650, 1335],
    [1860, 1245],
    [1960, 1135],
    [2045, 1020],
    [2135, 975],
  ];
  const riverSparkles = [];
  for (let i = 0; i < riverWaypoints.length - 1; i++) {
    const [x1, y1] = riverWaypoints[i];
    const [x2, y2] = riverWaypoints[i + 1];
    for (let k = 0; k < 4; k++) {
      const f = (k + 0.5) / 4;
      riverSparkles.push({
        x: x1 + (x2 - x1) * f + ((i + k) % 2 === 0 ? 12 : -14),
        y: y1 + (y2 - y1) * f + ((k % 3) - 1) * 9,
        phase: (i * 1.3 + k * 0.9),
        len: 10 + ((i + k) % 3) * 4,
      });
    }
  }
  function spawnFireParticle(x, y, kind, spread = 12) {
    if (fireParticles.length >= MAX_FIRE_PARTICLES) return;
    const ox = x + (Math.random() - 0.5) * spread * 2;
    const oy = y + (Math.random() - 0.5) * spread * 0.6;
    if (kind === "flame") {
      fireParticles.push({
        kind, x: ox, y: oy,
        vx: (Math.random() - 0.5) * 0.28 + 0.06,
        vy: -0.58 - Math.random() * 0.55,
        r: 4.5 + Math.random() * 4.5,
        life: 1.0,
        decay: 0.032 + Math.random() * 0.018,
      });
    } else if (kind === "smoke") {
      fireParticles.push({
        kind, x: ox, y: oy - 6,
        vx: 0.16 + (Math.random() - 0.5) * 0.22,
        vy: -0.42 - Math.random() * 0.34,
        r: 7 + Math.random() * 6,
        life: 1.0,
        decay: 0.014 + Math.random() * 0.01,
      });
    } else if (kind === "ember") {
      fireParticles.push({
        kind, x: ox, y: oy,
        vx: (Math.random() - 0.5) * 0.95,
        vy: -0.95 - Math.random() * 0.75,
        r: 1.6 + Math.random() * 1.4,
        life: 1.0,
        decay: 0.025 + Math.random() * 0.02,
      });
    } else {
      fireParticles.push({
        kind: "dust", x: ox, y: oy,
        vx: (Math.random() - 0.5) * 0.32,
        vy: -0.14 - Math.random() * 0.12,
        r: 3 + Math.random() * 2.5,
        life: 0.85,
        decay: 0.035,
      });
    }
  }
  let selectedTileId = null;

  const wCam = {
    x: 0,
    y: 0,
    scale: 0.92,
    minScale: 0.55,
    maxScale: 1.65,
  };

  const dom = {};

  function cacheDom() {
    const $ = (id) => document.getElementById(id);
    dom.viewport = $("kingdom-viewport");
    dom.canvas = $("kingdom-canvas");
    dom.fxLayer = $("world-fx-layer");
    dom.coords = $("world-coords");
    dom.marchCount = $("world-march-count");
    dom.tileCard = $("world-tile-card");
    dom.raidBar = $("raid-alert-bar");
    dom.btnHome = $("btn-world-home");
    dom.btnFinder = $("btn-world-finder");
  }

  function ensureWorldTiles(s = window.SOK.getState()) {
    if (!s.world) {
      s.world = {
        initialized: false,
        part2GiftGranted: true,
        tilesLayoutV3: true,
        tilesLayoutV4: true,
        tiles: [],
        marches: [],
        incomingRaids: [],
        nextAutoRaidAt: 0,
        scoutedIds: {},
        conqueredIds: [],
      };
    }
    if (!s.world.initialized || !Array.isArray(s.world.tiles) || s.world.tiles.length < 10) {
      s.world.tiles = createSeedTiles();
      s.world.initialized = true;
      s.world.tilesLayoutV3 = true;
      s.world.tilesLayoutV4 = true;
    } else if (!s.world.tilesLayoutV3 || !s.world.tilesLayoutV4) {
      const seedMap = Object.fromEntries(createSeedTiles().map((t) => [t.id, t]));
      for (const t of s.world.tiles) {
        if (seedMap[t.id]) {
          t.cx = seedMap[t.id].cx;
          t.cy = seedMap[t.id].cy;
          t.spriteKey = seedMap[t.id].spriteKey;
          t.size = seedMap[t.id].size;
        }
      }
      s.world.tilesLayoutV3 = true;
      s.world.tilesLayoutV4 = true;
    }
    if (!Array.isArray(s.world.marches)) s.world.marches = [];
    if (!Array.isArray(s.world.incomingRaids)) s.world.incomingRaids = [];
    if (!s.world.scoutedIds || typeof s.world.scoutedIds !== "object") s.world.scoutedIds = {};
    if (!Array.isArray(s.world.conqueredIds)) s.world.conqueredIds = [];
  }

  function getTileById(id) {
    const s = window.SOK.getState();
    return s.world.tiles.find((t) => t.id === id) || null;
  }

  function calcGarrisonPower(units = {}) {
    const SOK = window.SOK;
    let total = 0;
    for (const [tid, cnt] of Object.entries(units)) {
      const def = SOK.TROOP_BY_ID[tid];
      if (def && cnt > 0) total += def.power * cnt;
    }
    return total;
  }

  function sumUnits(units = {}) {
    return Object.values(units).reduce((a, b) => a + (b || 0), 0);
  }

  function calcArmyCargo(units = {}) {
    const SOK = window.SOK;
    let load = 0;
    for (const [tid, cnt] of Object.entries(units)) {
      const def = SOK.TROOP_BY_ID[tid];
      if (!def || cnt <= 0) continue;
      const perUnit = def.cat === "siege" ? 85 : def.cat === "cavalry" ? 55 : 42;
      load += cnt * perUnit * (1 + (def.tier - 1) * 0.45);
    }
    return Math.round(load);
  }

  function preloadSprites() {
    for (const [key, src] of Object.entries(TILE_SPRITE_PATHS)) {
      if (spriteCache[key]) continue;
      const img = new Image();
      img.src = src;
      spriteCache[key] = img;
    }
  }

  // ===== KINGDOM CAMERA =====
  function clampWorldCam() {
    if (!dom.viewport) return;
    const vw = dom.viewport.clientWidth || window.innerWidth;
    const vh = dom.viewport.clientHeight || window.innerHeight;
    wCam.minScale = Math.max(vw / MAP_W, vh / MAP_H, 0.55);
    wCam.maxScale = 1.65;
    wCam.scale = Math.max(wCam.minScale, Math.min(wCam.maxScale, wCam.scale));

    const scaledW = MAP_W * wCam.scale;
    const scaledH = MAP_H * wCam.scale;

    if (scaledW <= vw) wCam.x = (vw - scaledW) / 2;
    else wCam.x = Math.max(vw - scaledW, Math.min(0, wCam.x));

    if (scaledH <= vh) wCam.y = (vh - scaledH) / 2;
    else wCam.y = Math.max(vh - scaledH, Math.min(0, wCam.y));

    if (dom.coords) {
      const c = toCoord((vw / 2 - wCam.x) / wCam.scale, (vh / 2 - wCam.y) / wCam.scale);
      dom.coords.textContent = `K:1 X:${c.x} Y:${c.y}`;
    }
  }

  function centerCameraPx(px, py, targetScale = null) {
    if (!dom.viewport) return;
    const vw = dom.viewport.clientWidth || window.innerWidth;
    const vh = dom.viewport.clientHeight || window.innerHeight;
    if (targetScale !== null) wCam.scale = targetScale;
    clampWorldCam();
    wCam.x = vw / 2 - px * wCam.scale;
    wCam.y = vh / 2 - py * wCam.scale;
    clampWorldCam();
  }

  function centerOnPlayer() {
    const scale = window.innerWidth < 500 ? 0.86 : 1.0;
    centerCameraPx(toPxX(500), toPxY(500), scale);
  }

  function setupWorldCamera() {
    if (!dom.viewport) return;
    let dragging = false;
    let moved = 0;
    let startX = 0;
    let startY = 0;
    let startCamX = 0;
    let startCamY = 0;
    let pinchDist0 = 0;
    let pinchScale0 = 1;
    let pinchMidX = 0;
    let pinchMidY = 0;
    let lastTouchEndAt = 0;

    const handleTapClient = (clientX, clientY, target) => {
      if (target && target.closest("#world-hud, #world-tile-card")) return;
      const rect = dom.viewport.getBoundingClientRect();
      const wx = (clientX - rect.left - wCam.x) / wCam.scale;
      const wy = (clientY - rect.top - wCam.y) / wCam.scale;
      const s = window.SOK.getState();

      let best = null;
      let bestDist = 52;
      for (const t of s.world.tiles) {
        const d = Math.hypot(toPxX(t.cx) - wx, toPxY(t.cy) - wy);
        const rad = Math.max(46, (t.size || 80) * 0.6);
        if (d <= rad && d < bestDist + 20) {
          best = t;
          bestDist = d;
        }
      }
      if (best) {
        selectedTileId = best.id;
        renderTileCard(best);
      } else {
        hideTileCard();
      }
    };

    dom.viewport.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || Date.now() - lastTouchEndAt < 600) return;
      if (e.target.closest("#world-hud, #world-tile-card")) return;
      dragging = true;
      moved = 0;
      startX = e.clientX;
      startY = e.clientY;
      startCamX = wCam.x;
      startCamY = wCam.y;
    });

    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      moved = Math.hypot(dx, dy);
      if (moved > 4) {
        wCam.x = startCamX + dx;
        wCam.y = startCamY + dy;
        clampWorldCam();
      }
    });

    window.addEventListener("mouseup", (e) => {
      if (!dragging) return;
      dragging = false;
      if (Date.now() - lastTouchEndAt < 600) return;
      if (moved < 8) handleTapClient(e.clientX, e.clientY, e.target);
    });

    dom.viewport.addEventListener(
      "wheel",
      (e) => {
        if (window.SOK.getViewMode() !== "kingdom") return;
        e.preventDefault();
        const rect = dom.viewport.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const wx = (px - wCam.x) / wCam.scale;
        const wy = (py - wCam.y) / wCam.scale;
        wCam.scale *= e.deltaY < 0 ? 1.1 : 0.91;
        clampWorldCam();
        wCam.x = px - wx * wCam.scale;
        wCam.y = py - wy * wCam.scale;
        clampWorldCam();
      },
      { passive: false }
    );

    dom.viewport.addEventListener(
      "touchstart",
      (e) => {
        if (e.target.closest("#world-hud, #world-tile-card")) return;
        if (e.touches.length === 1) {
          dragging = true;
          moved = 0;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          startCamX = wCam.x;
          startCamY = wCam.y;
        } else if (e.touches.length === 2) {
          dragging = false;
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          pinchDist0 = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          pinchScale0 = wCam.scale;
          pinchMidX = (t0.clientX + t1.clientX) / 2;
          pinchMidY = (t0.clientY + t1.clientY) / 2;
        }
      },
      { passive: true }
    );

    dom.viewport.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length === 1 && dragging) {
          const dx = e.touches[0].clientX - startX;
          const dy = e.touches[0].clientY - startY;
          moved = Math.hypot(dx, dy);
          if (moved > 4) {
            wCam.x = startCamX + dx;
            wCam.y = startCamY + dy;
            clampWorldCam();
          }
        } else if (e.touches.length === 2 && pinchDist0 > 0) {
          e.preventDefault();
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
          const wx = (pinchMidX - wCam.x) / wCam.scale;
          const wy = (pinchMidY - wCam.y) / wCam.scale;
          wCam.scale = pinchScale0 * (dist / pinchDist0);
          clampWorldCam();
          wCam.x = pinchMidX - wx * wCam.scale;
          wCam.y = pinchMidY - wy * wCam.scale;
          clampWorldCam();
        }
      },
      { passive: false }
    );

    dom.viewport.addEventListener("touchend", (e) => {
      if (e.touches.length === 0) {
        lastTouchEndAt = Date.now();
        if (dragging) {
          dragging = false;
          if (moved < 9 && e.changedTouches[0]) {
            handleTapClient(e.changedTouches[0].clientX, e.changedTouches[0].clientY, e.target);
          }
        }
      }
    });

    window.addEventListener("resize", () => {
      if (window.SOK.getViewMode() === "kingdom") resizeWorldCanvas();
    });
  }

  function resizeWorldCanvas() {
    if (!dom.viewport || !dom.canvas) return;
    const vw = dom.viewport.clientWidth || window.innerWidth;
    const vh = dom.viewport.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    dom.canvas.width = Math.round(vw * dpr);
    dom.canvas.height = Math.round(vh * dpr);
    clampWorldCam();
  }

  // ===== TILE CARD & FINDER =====
  function hideTileCard() {
    selectedTileId = null;
    if (dom.tileCard) {
      dom.tileCard.classList.add("hidden");
      dom.tileCard.innerHTML = "";
    }
  }

  function selectTileById(tileId) {
    const tile = getTileById(tileId);
    if (!tile) return;
    selectedTileId = tile.id;
    centerCameraPx(toPxX(tile.cx), toPxY(tile.cy), Math.max(wCam.scale, 0.92));
    renderTileCard(tile);
  }

  function renderTileCard(tile) {
    if (!dom.tileCard || !tile) return;
    const SOK = window.SOK;
    const s = SOK.getState();
    const now = Date.now();
    const onCooldown = (tile.cooldownUntil || 0) > now;
    const scouted = Boolean(s.world.scoutedIds[tile.id]);
    const isConquered = s.world.conqueredIds.includes(tile.id);

    let subText = "";
    let extraBox = "";
    let btnsHtml = "";

    if (tile.type === "player") {
      const shieldActive = (s.shieldUntil || 0) > now;
      subText = `${s.castleName} • مستوى القلعة ${s.buildings.keep}`;
      extraBox = `<div class="stat-grid">
        <div class="stat-box"><span>القوة:</span><strong style="color:var(--gold-bright);">${SOK.fmtFull(SOK.calcPower().total)}</strong></div>
        <div class="stat-box"><span>درع السلام:</span><strong style="color:${shieldActive ? "#86efac" : "#fca5a5"};">${shieldActive ? "مفعّل" : "غير مفعّل"}</strong></div>
      </div>`;
      btnsHtml = `
        <button class="btn-cok btn-green" id="wt-enter-castle" type="button">${SOK.svgIcon("ico-castle", "svg-ico-sm")}<span>دخول القلعة</span></button>
        <button class="btn-cok btn-gold" id="wt-shield" type="button">${SOK.svgIcon("ico-shield", "svg-ico-sm")}<span>درع السلام</span></button>
      `;
    } else if (tile.type === "resource") {
      const meta = SOK.RES_META[tile.resKey];
      const rem = Math.floor(tile.remaining || 0);
      subText = `${meta.name} • مستوى ${tile.lvl}`;
      extraBox = `<div class="stat-grid">
        <div class="stat-box"><span>المتبقي بالموقع:</span><strong style="color:${meta.color};">${SOK.fmtFull(rem)}</strong></div>
        <div class="stat-box"><span>الحالة:</span><strong>${onCooldown ? "يتجدد قريباً" : "متاح للجمع"}</strong></div>
      </div>`;
      btnsHtml = `
        <button class="btn-cok btn-green" id="wt-gather" ${onCooldown || rem <= 0 ? "disabled" : ""} type="button">
          ${SOK.svgIcon(meta.ico, "svg-ico-sm")}
          <span>${onCooldown ? `تجدد (${SOK.fmtTime((tile.cooldownUntil - now) / 1000)})` : "إرسال لجمع الموارد"}</span>
        </button>
      `;
    } else {
      const garPow = calcGarrisonPower(tile.garrison);
      const garCount = sumUnits(tile.garrison);
      const roleLabel =
        tile.type === "citadel" ? "عرش المملكة" : tile.type === "rival" ? `أمير الحرب: ${tile.lord}` : "معسكر وحشي";
      subText = `${roleLabel} • مستوى ${tile.lvl}`;
      extraBox = `
        <div class="stat-grid">
          <div class="stat-box"><span>القوة التقديرية:</span><strong style="color:#fca5a5;">${SOK.fmtFull(garPow)}</strong></div>
          <div class="stat-box"><span>الحامية:</span><strong>${scouted ? `${SOK.fmtFull(garCount)} جندي` : "مجهولة (تحتاج استطلاع)"}</strong></div>
        </div>
        ${
          onCooldown
            ? `<div style="font-size:11.5px;color:#fbbf24;font-weight:800;">القلعة تحترق بعد الهزيمة — يتعافى خلال ${SOK.fmtTime((tile.cooldownUntil - now) / 1000)}</div>`
            : isConquered && tile.type === "citadel"
              ? `<div style="font-size:11.5px;color:#86efac;font-weight:800;">تم فتح القلعة الإمبراطورية ورفع رايتك فوقها</div>`
              : ""
        }
      `;
      btnsHtml = `
        <button class="btn-cok btn-crimson" id="wt-attack" ${onCooldown ? "disabled" : ""} type="button">
          ${SOK.svgIcon("ico-power", "svg-ico-sm")}
          <span>هجوم</span>
        </button>
        <button class="btn-cok btn-slate" id="wt-scout" ${onCooldown ? "disabled" : ""} type="button">
          ${SOK.svgIcon("ico-scout", "svg-ico-sm")}
          <span>استطلاع</span>
        </button>
      `;
    }

    const lvlNum = tile.type === "player" ? s.buildings.keep : tile.lvl;
    dom.tileCard.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;">
        <img src="${TILE_SPRITE_PATHS[tile.spriteKey]}" alt="" style="width:54px;height:54px;object-fit:contain;flex-shrink:0;" />
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <strong style="font-size:14px;color:var(--gold-bright);">${SOK.escapeHtml(tile.name)} (Lv.${lvlNum})</strong>
            <button class="modal-close" style="width:26px;height:26px;font-size:12px;" id="wt-close" type="button">✕</button>
          </div>
          <div style="font-size:11.5px;color:#cbd5e1;">${SOK.escapeHtml(subText)} • X:${tile.cx} Y:${tile.cy}</div>
        </div>
      </div>
      ${extraBox}
      <div class="btn-row">${btnsHtml}</div>
    `;
    dom.tileCard.classList.remove("hidden");

    const closeBtn = document.getElementById("wt-close");
    if (closeBtn) closeBtn.onclick = hideTileCard;

    const enterBtn = document.getElementById("wt-enter-castle");
    if (enterBtn) enterBtn.onclick = () => SOK.setViewMode("castle");

    const shieldBtn = document.getElementById("wt-shield");
    if (shieldBtn) shieldBtn.onclick = () => SOK.openShieldModal();

    const gatherBtn = document.getElementById("wt-gather");
    if (gatherBtn) gatherBtn.onclick = () => openMarchModal(tile, "gather");

    const attackBtn = document.getElementById("wt-attack");
    if (attackBtn) attackBtn.onclick = () => openMarchModal(tile, "attack");

    const scoutBtn = document.getElementById("wt-scout");
    if (scoutBtn) scoutBtn.onclick = () => dispatchScout(tile);
  }

  function openFinderModal(filter = "barbarian") {
    const SOK = window.SOK;
    const s = SOK.getState();
    const tiles = s.world.tiles
      .filter((t) => (filter === "citadel" ? t.type === "citadel" || t.type === "rival" : t.type === filter))
      .sort((a, b) => Math.hypot(a.cx - 500, a.cy - 500) - Math.hypot(b.cx - 500, b.cy - 500));

    const listHtml = tiles
      .map((t) => {
        const dist = Math.round(Math.hypot(t.cx - 500, t.cy - 500));
        const sub =
          t.type === "resource"
            ? `${SOK.RES_META[t.resKey].name} • متاح ${SOK.fmtFull(t.remaining)}`
            : `القوة ${SOK.fmtFull(calcGarrisonPower(t.garrison))} • المسافة ${dist}`;
        return `
          <div class="list-card">
            <div style="display:flex;align-items:center;gap:10px;">
              <img src="${TILE_SPRITE_PATHS[t.spriteKey]}" alt="" style="width:42px;height:42px;object-fit:contain;" />
              <div>
                <div style="font-size:13px;font-weight:900;color:#fef3c7;">${SOK.escapeHtml(t.name)} (Lv.${t.lvl})</div>
                <div style="font-size:11px;color:var(--text-muted);">${sub} • X:${t.cx} Y:${t.cy}</div>
              </div>
            </div>
            <button class="btn-cok btn-gold" style="flex:0;padding:6px 12px;font-size:12px;" data-find-id="${t.id}" type="button">انتقال</button>
          </div>`;
      })
      .join("");

    const html = `
      <div class="tab-strip-3">
        <button class="tier-tab ${filter === "barbarian" ? "active" : ""}" data-f-tab="barbarian" type="button">البرابرة</button>
        <button class="tier-tab ${filter === "resource" ? "active" : ""}" data-f-tab="resource" type="button">الموارد</button>
        <button class="tier-tab ${filter === "citadel" ? "active" : ""}" data-f-tab="citadel" type="button">الأمراء والعرش</button>
      </div>
      ${listHtml}
    `;

    SOK.openModal("مستكشف أهداف المملكة", html, "world_finder", { filter });
    document.querySelectorAll("[data-f-tab]").forEach((btn) => {
      btn.onclick = () => openFinderModal(btn.dataset.fTab);
    });
    document.querySelectorAll("[data-find-id]").forEach((btn) => {
      btn.onclick = () => {
        SOK.closeModal();
        if (SOK.getViewMode() !== "kingdom") SOK.setViewMode("kingdom");
        selectTileById(btn.dataset.findId);
      };
    });
  }

  // ===== MARCH DISPATCH & SCOUTING =====
  function getTravelSec(cx1, cy1, cx2, cy2, isScout = false) {
    const dist = Math.hypot(cx2 - cx1, cy2 - cy1);
    if (isScout) return Math.max(3, Math.min(7, Math.round(3 + dist * 0.08)));
    return Math.max(4, Math.min(14, Math.round(4 + dist * 0.16)));
  }

  function dispatchScout(tile) {
    const SOK = window.SOK;
    const s = SOK.getState();
    if (s.world.marches.length >= SOK.getMaxMarches()) {
      SOK.showToast("تجاوزت الحد الأقصى للمسيرات المتزامنة — طوّر القلعة لفتح طابور إضافي");
      return;
    }
    const now = Date.now();
    const sec = getTravelSec(500, 500, tile.cx, tile.cy, true);
    s.world.marches.push({
      id: `m_${now}_${Math.random().toString(36).slice(2, 5)}`,
      kind: "scout",
      phase: "outbound",
      targetId: tile.id,
      targetName: tile.name,
      fromCx: 500,
      fromCy: 500,
      toCx: tile.cx,
      toCy: tile.cy,
      units: {},
      loot: {},
      startedAt: now,
      endAt: now + sec * 1000,
      totalMs: sec * 1000,
    });
    SOK.saveState();
    SOK.syncAllUI();
    hideTileCard();
    SOK.showToast(`انطلق كشاف سريع إلى ${tile.name}`);
  }

  function openMarchModal(tile, kind) {
    const SOK = window.SOK;
    const s = SOK.getState();
    if (s.world.marches.length >= SOK.getMaxMarches()) {
      SOK.showToast(`لا يمكنك إرسال أكثر من ${SOK.getMaxMarches()} مسيرة حالياً — طوّر القلعة لزيادة العدد`);
      return;
    }
    if (SOK.getTotalTroops() <= 0) {
      SOK.showToast("لا توجد قوات متاحة داخل القلعة — درّب جنوداً أو انتظر عودة مسيرة");
      return;
    }

    const cap = SOK.getMarchCap();
    const ownedTroops = SOK.ALL_TROOPS.filter((t) => (s.troops[t.id] || 0) > 0);
    const travelSec = getTravelSec(500, 500, tile.cx, tile.cy, false);
    const shieldBreakWarning =
      kind === "attack" && (tile.type === "rival" || tile.type === "citadel") && (s.shieldUntil || 0) > Date.now();

    const rowsHtml = ownedTroops
      .map((t) => {
        const avail = s.troops[t.id] || 0;
        return `
          <div class="march-troop-row">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:12.5px;font-weight:900;color:#fef3c7;">T${t.tier} — ${t.name}</span>
              <span style="font-size:11.5px;color:#93c5fd;">متاح: ${avail} • <strong style="color:var(--gold-bright);" id="mc-val-${t.id}">0</strong></span>
            </div>
            <div class="range-wrap">
              <input type="range" min="0" max="${avail}" value="0" data-march-troop="${t.id}" />
            </div>
          </div>`;
      })
      .join("");

    const html = `
      <div class="list-card">
        <div style="display:flex;align-items:center;gap:10px;">
          <img src="${TILE_SPRITE_PATHS[tile.spriteKey]}" alt="" style="width:46px;height:46px;object-fit:contain;" />
          <div>
            <div style="font-size:13.5px;font-weight:900;color:var(--gold-bright);">${SOK.escapeHtml(tile.name)} (Lv.${tile.lvl})</div>
            <div style="font-size:11px;color:var(--text-muted);">المسافة وزمن الوصول: ${SOK.fmtTime(travelSec)} • X:${tile.cx} Y:${tile.cy}</div>
          </div>
        </div>
      </div>
      ${
        shieldBreakWarning
          ? `<div class="battle-banner defeat" style="font-size:11.5px;">
               <span>${SOK.svgIcon("ico-alert", "svg-ico-sm")} تحذير: مهاجمة قلعة منافسة ستُلغي درع السلام وتعرّضك لهجوم مضاد!</span>
             </div>`
          : ""
      }
      <div class="stat-grid">
        <div class="stat-box"><span>الجنود المختارون:</span><strong id="mc-count">0 / ${cap}</strong></div>
        <div class="stat-box"><span>قوة الحملة:</span><strong style="color:var(--gold-bright);" id="mc-pow">0</strong></div>
        <div class="stat-box"><span>سعة النهب/الحمل:</span><strong style="color:#86efac;" id="mc-load">0</strong></div>
        <div class="stat-box"><span>طوابير المسيرات:</span><strong>${s.world.marches.length} / ${SOK.getMaxMarches()}</strong></div>
      </div>
      <div class="btn-row">
        <button class="btn-cok btn-gold" style="padding:7px;font-size:12px;" id="mc-autofill" type="button">تعبئة تلقائية</button>
        <button class="btn-cok btn-slate" style="padding:7px;font-size:12px;" id="mc-clear" type="button">تصفير</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;max-height:220px;overflow-y:auto;">${rowsHtml}</div>
      <div class="btn-row">
        <button class="btn-cok ${shieldBreakWarning ? "btn-crimson" : "btn-green"}" id="mc-launch" type="button">
          ${SOK.svgIcon("ico-march", "svg-ico-sm")}
          <span>${shieldBreakWarning ? "كسر الدرع وانطلاق الهجوم" : kind === "gather" ? "انطلاق لجمع الموارد" : "انطلاق الهجوم الآن"}</span>
        </button>
      </div>
    `;

    SOK.openModal(kind === "gather" ? "تجهيز بعثة الجمع" : "تجهيز حملة الهجوم", html, "march_dispatch");

    const collectUnits = () => {
      const units = {};
      let sum = 0;
      document.querySelectorAll("[data-march-troop]").forEach((inp) => {
        const v = Math.max(0, Number(inp.value) || 0);
        if (v > 0) {
          units[inp.dataset.marchTroop] = v;
          sum += v;
        }
      });
      return { units, sum };
    };

    const refreshSummary = () => {
      const { units, sum } = collectUnits();
      for (const t of ownedTroops) {
        const lbl = document.getElementById(`mc-val-${t.id}`);
        if (lbl) lbl.textContent = String(units[t.id] || 0);
      }
      const cEl = document.getElementById("mc-count");
      if (cEl) {
        cEl.textContent = `${sum} / ${cap}`;
        cEl.style.color = sum > cap ? "#fca5a5" : "#86efac";
      }
      const powEl = document.getElementById("mc-pow");
      if (powEl) powEl.textContent = SOK.fmtFull(calcGarrisonPower(units));
      const loadEl = document.getElementById("mc-load");
      if (loadEl) loadEl.textContent = SOK.fmtFull(calcArmyCargo(units));

      const launchBtn = document.getElementById("mc-launch");
      if (launchBtn) launchBtn.disabled = sum <= 0 || sum > cap;
    };

    const applyAutoFill = () => {
      let rem = cap;
      const sorted = [...ownedTroops].sort((a, b) => b.power - a.power);
      const alloc = {};
      for (const t of sorted) {
        if (rem <= 0) break;
        const take = Math.min(rem, s.troops[t.id] || 0);
        alloc[t.id] = take;
        rem -= take;
      }
      document.querySelectorAll("[data-march-troop]").forEach((inp) => {
        inp.value = String(alloc[inp.dataset.marchTroop] || 0);
      });
      refreshSummary();
    };

    document.querySelectorAll("[data-march-troop]").forEach((inp) => {
      inp.oninput = refreshSummary;
    });
    document.getElementById("mc-autofill").onclick = applyAutoFill;
    document.getElementById("mc-clear").onclick = () => {
      document.querySelectorAll("[data-march-troop]").forEach((inp) => (inp.value = "0"));
      refreshSummary();
    };

    document.getElementById("mc-launch").onclick = () => {
      const { units, sum } = collectUnits();
      if (sum <= 0 || sum > cap) return;
      for (const [tid, qty] of Object.entries(units)) {
        if ((s.troops[tid] || 0) < qty) return;
      }
      for (const [tid, qty] of Object.entries(units)) {
        s.troops[tid] -= qty;
      }
      if (shieldBreakWarning) {
        s.shieldUntil = Date.now() - 1000;
        SOK.showToast("تم إلغاء درع السلام بسبب الهجوم على قلعة منافسة");
      }
      const now = Date.now();
      s.world.marches.push({
        id: `m_${now}_${Math.random().toString(36).slice(2, 5)}`,
        kind,
        phase: "outbound",
        targetId: tile.id,
        targetName: tile.name,
        fromCx: 500,
        fromCy: 500,
        toCx: tile.cx,
        toCy: tile.cy,
        units,
        loot: {},
        startedAt: now,
        endAt: now + travelSec * 1000,
        totalMs: travelSec * 1000,
      });
      SOK.saveState();
      SOK.closeModal();
      hideTileCard();
      if (SOK.getViewMode() !== "kingdom") SOK.setViewMode("kingdom");
      centerCameraPx((toPxX(500) + toPxX(tile.cx)) / 2, (toPxY(500) + toPxY(tile.cy)) / 2);
      SOK.syncAllUI();
      SOK.showToast(`تحركت الحملة نحو ${tile.name}`);
    };

    applyAutoFill();
  }

  // ===== TACTICAL COMBAT ENGINE =====
  function resolveBattle(attUnits, defUnits, attTechBonus = 1, defTechBonus = 1, defWallMult = 1) {
    const SOK = window.SOK;
    const measureSide = (units, atkM, defM) => {
      let sent = 0;
      let atkPow = 0;
      let totalHp = 0;
      for (const [tid, cnt] of Object.entries(units)) {
        const d = SOK.TROOP_BY_ID[tid];
        if (!d || cnt <= 0) continue;
        sent += cnt;
        atkPow += d.atk * cnt * atkM;
        totalHp += (d.hp + d.def * 0.55 * defM) * cnt;
      }
      return { sent, atkPow: Math.max(10, atkPow), totalHp: Math.max(20, totalHp) };
    };

    const aStats = measureSide(attUnits, attTechBonus, attTechBonus);
    const dStats = measureSide(defUnits, defTechBonus * defWallMult, defTechBonus * defWallMult);

    const aRatio = aStats.atkPow / (aStats.atkPow + dStats.atkPow * 0.85);
    const attWin = aStats.atkPow * (1 + Math.sqrt(aStats.totalHp) * 0.015) >= dStats.atkPow * (1 + Math.sqrt(dStats.totalHp) * 0.015);

    const aLossFrac = attWin
      ? Math.max(0.05, Math.min(0.42, (dStats.atkPow / aStats.atkPow) * 0.28))
      : Math.max(0.48, Math.min(0.88, 0.52 + (1 - aRatio) * 0.35));

    const dLossFrac = attWin
      ? Math.max(0.72, Math.min(0.98, 0.78 + aRatio * 0.2))
      : Math.max(0.08, Math.min(0.55, (aStats.atkPow / dStats.atkPow) * 0.45));

    const splitCasualties = (units, frac) => {
      const survivors = {};
      const lost = {};
      let aliveTotal = 0;
      let lostTotal = 0;
      for (const [tid, cnt] of Object.entries(units)) {
        if (!cnt || cnt <= 0) continue;
        const l = Math.min(cnt, Math.round(cnt * frac));
        const surv = cnt - l;
        if (surv > 0) survivors[tid] = surv;
        if (l > 0) lost[tid] = l;
        aliveTotal += surv;
        lostTotal += l;
      }
      return { survivors, lost, aliveTotal, lostTotal };
    };

    const aRes = splitCasualties(attUnits, aLossFrac);
    const dRes = splitCasualties(defUnits, dLossFrac);
    return { attWin, aSent: aStats.sent, dSent: dStats.sent, aRes, dRes };
  }

  function sendPlayerCasualtiesToHospital(lostUnits) {
    const SOK = window.SOK;
    const s = SOK.getState();
    const hospCap = SOK.getHospitalCap();
    let curWounded = SOK.getTotalWounded();
    let wounded = 0;
    let dead = 0;
    for (const [tid, qty] of Object.entries(lostUnits)) {
      const rawWounded = Math.round(qty * 0.85);
      const fit = Math.max(0, Math.min(rawWounded, hospCap - curWounded));
      if (fit > 0) {
        s.wounded[tid] = (s.wounded[tid] || 0) + fit;
        curWounded += fit;
        wounded += fit;
      }
      dead += Math.max(0, qty - fit);
    }
    return { wounded, dead };
  }

  // ===== MARCH & RAID COMPLETION =====
  function resolveMarchPhase(march, now, silent = false) {
    const SOK = window.SOK;
    const s = SOK.getState();
    const tile = getTileById(march.targetId);

    if (march.phase === "outbound") {
      if (march.kind === "scout") {
        if (tile) {
          s.world.scoutedIds[tile.id] = now;
          s.stats.scoutsDone = (s.stats.scoutsDone || 0) + 1;
          SOK.addMail({
            type: "war",
            title: `تقرير الاستطلاع: ${tile.name}`,
            sender: "رئيس الكشافة",
            time: "الآن",
            body: `وصل الكشافة بنجاح إلى ${tile.name} عند الإحداثيات (X:${tile.cx}, Y:${tile.cy}). تم الكشف عن أعداد القوات والغنائم المتاحة.`,
            report: {
              kind: "scout",
              outcomeLabel: `استطلاع ناجح (${tile.name})`,
              coords: `X:${tile.cx} Y:${tile.cy}`,
              scoutUnits: tile.garrison || {},
              loot: tile.lootPool || {},
            },
          });
          if (!silent) {
            spawnMapFx(toPxX(tile.cx), toPxY(tile.cy), "#60a5fa", "استطلاع!");
            SOK.showToast(`اكتمل استطلاع ${tile.name} — تفحص البريد`);
          }
        }
        march.phase = "returning";
        const dur = Math.max(2500, march.totalMs);
        march.startedAt = now;
        march.endAt = now + dur;
        march.totalMs = dur;
        return;
      }

      if (march.kind === "gather") {
        if (!tile || (tile.remaining || 0) <= 0) {
          march.phase = "returning";
          march.startedAt = now;
          march.endAt = now + march.totalMs;
          return;
        }
        const cargo = calcArmyCargo(march.units);
        const cap = tile.resKey === "gold" ? Math.min(tile.remaining, Math.max(20, Math.round(cargo * 0.08))) : Math.min(tile.remaining, cargo);
        const gatherSec = Math.max(6, Math.min(14, Math.round(5 + cap / 350)));
        march.phase = "gathering";
        march.pendingAmount = cap;
        march.gatherRes = tile.resKey;
        march.startedAt = now;
        march.endAt = now + gatherSec * 1000;
        march.totalMs = gatherSec * 1000;
        if (!silent) spawnMapFx(toPxX(tile.cx), toPxY(tile.cy), "#facc15", "بدء الجمع");
        return;
      }

      // Attack arrival
      if (tile) {
        const techAtk = 1 + (s.tech.forged_blades || 0) * 0.08;
        const techDef = 1 + (s.tech.royal_armor || 0) * 0.08;
        const res = resolveBattle(march.units, tile.garrison || {}, techAtk, 1, 1);
        const hospRes = sendPlayerCasualtiesToHospital(res.aRes.lost);
        march.units = res.aRes.survivors;

        const loot = {};
        if (res.attWin && tile.lootPool) {
          const survCargo = calcArmyCargo(march.units);
          const ratio = Math.min(1, survCargo / Math.max(1, (tile.lootPool.food || 0) + (tile.lootPool.wood || 0) + (tile.lootPool.iron || 0)));
          for (const k of ["food", "wood", "iron", "gold"]) {
            if (tile.lootPool[k]) {
              loot[k] = k === "gold" ? tile.lootPool[k] : Math.max(50, Math.round(tile.lootPool[k] * Math.max(0.4, ratio)));
            }
          }
          march.loot = loot;

          if (tile.type === "barbarian") {
            s.stats.barbariansDefeated = (s.stats.barbariansDefeated || 0) + 1;
            tile.cooldownUntil = now + 25000;
          } else if (tile.type === "rival") {
            s.stats.rivalsDefeated = (s.stats.rivalsDefeated || 0) + 1;
            tile.cooldownUntil = now + 45000;
            scheduleCounterAttack(tile, now);
          } else if (tile.type === "citadel") {
            s.stats.citadelConquered = (s.stats.citadelConquered || 0) + 1;
            if (!s.world.conqueredIds.includes(tile.id)) s.world.conqueredIds.push(tile.id);
            tile.cooldownUntil = now + 60000;
            scheduleCounterAttack(tile, now);
          }
        } else if (tile.type === "rival" || tile.type === "citadel") {
          scheduleCounterAttack(tile, now);
        }

        const defWound = Math.round(res.dRes.lostTotal * 0.65);
        SOK.addMail({
          type: "war",
          title: `${res.attWin ? "انتصار في معركة" : "تعثر في الهجوم على"} ${tile.name}`,
          sender: "تقرير ساحة المعركة",
          time: "الآن",
          body: res.attWin
            ? `اقتحم جيشك دفاعات ${tile.name} واستولى على الغنائم! عاد الأبطال المحملون بالخيرات إلى القلعة.`
            : `صمدت حامية ${tile.name} أمام الهجوم. عالج الجرحى في المستشفى وعزّز صفوفك بجولات أقوى.`,
          report: {
            kind: res.attWin ? "victory" : "defeat",
            outcomeLabel: res.attWin ? "نصر حاسم!" : "هزيمة — انسحاب تكتيكي",
            coords: `X:${tile.cx} Y:${tile.cy}`,
            attName: s.lordName,
            defName: tile.name,
            attStats: { sent: res.aSent, alive: res.aRes.aliveTotal, wounded: hospRes.wounded, dead: hospRes.dead },
            defStats: { sent: res.dSent, alive: res.dRes.aliveTotal, wounded: defWound, dead: res.dRes.lostTotal - defWound },
            loot,
            playerWounded: hospRes.wounded,
          },
        });

        if (!silent) {
          spawnMapFx(toPxX(tile.cx), toPxY(tile.cy), res.attWin ? "#fde047" : "#ef4444", res.attWin ? "انتصار!" : "انسحاب!");
          SOK.showToast(`${res.attWin ? "انتصر جيشك في" : "انسحب جيشك من"} ${tile.name}`);
        }
      }

      march.phase = "returning";
      const retDur = Math.max(4000, getTravelSec(500, 500, march.toCx, march.toCy) * 1000);
      march.startedAt = now;
      march.endAt = now + retDur;
      march.totalMs = retDur;
      return;
    }

    if (march.phase === "gathering") {
      if (tile && tile.type === "resource") {
        const take = Math.min(tile.remaining || 0, march.pendingAmount || 0);
        tile.remaining = Math.max(0, (tile.remaining || 0) - take);
        if (take > 0) march.loot = { [tile.resKey]: take };
        if (tile.remaining <= 0) tile.cooldownUntil = now + 30000;
        s.stats.gathersDone = (s.stats.gathersDone || 0) + 1;
        SOK.addMail({
          type: "war",
          title: `تقرير جمع الموارد: ${tile.name}`,
          sender: "ضابط التموين",
          time: "الآن",
          body: `أتمّ الجنود جمع ${SOK.fmtFull(take)} وحدة من ${SOK.RES_META[tile.resKey].name} وهم في طريق العودة للقلعة.`,
          report: {
            kind: "gather",
            outcomeLabel: "اكتمل الجمع بنجاح",
            coords: `X:${tile.cx} Y:${tile.cy}`,
            loot: march.loot,
          },
        });
        if (!silent) {
          spawnMapFx(toPxX(tile.cx), toPxY(tile.cy), "#4ade80", `+${SOK.fmtNum(take)}`);
          SOK.showToast(`اكتمل جمع ${SOK.fmtFull(take)} من ${tile.name}`);
        }
      }
      march.phase = "returning";
      const retDur = Math.max(3500, getTravelSec(500, 500, march.toCx, march.toCy) * 1000);
      march.startedAt = now;
      march.endAt = now + retDur;
      march.totalMs = retDur;
      return;
    }

    if (march.phase === "returning") {
      for (const [tid, qty] of Object.entries(march.units || {})) {
        if (qty > 0) s.troops[tid] = (s.troops[tid] || 0) + qty;
      }
      if (march.loot) {
        SOK.addResources(march.loot);
      }
      s.world.marches = s.world.marches.filter((x) => x.id !== march.id);
      if (!silent && sumUnits(march.units) > 0) {
        SOK.showToast(`عادت الحملة إلى قلعتك بالسلامة`);
      }
    }
  }

  function scheduleCounterAttack(sourceTile, now = Date.now()) {
    const s = window.SOK.getState();
    if (s.world.incomingRaids.length >= 1) return;
    const travelSec = 18;
    const baseScale = Math.max(0.55, Math.min(1.1, sourceTile.lvl * 0.22));
    s.world.incomingRaids.push({
      id: `raid_${now}`,
      attackerId: sourceTile.id,
      attackerName: sourceTile.lord || sourceTile.name,
      fromCx: sourceTile.cx,
      fromCy: sourceTile.cy,
      units: {
        inf_1: Math.round(28 * baseScale),
        cav_1: Math.round(14 * baseScale),
        arc_1: Math.round(18 * baseScale),
      },
      startedAt: now,
      endAt: now + travelSec * 1000,
      totalMs: travelSec * 1000,
    });
    window.SOK.showToast(`تحذير! يزحف جيش ${sourceTile.lord || sourceTile.name} نحو قلعتك!`);
  }

  function resolveIncomingRaid(raid, now, silent = false) {
    const SOK = window.SOK;
    const s = SOK.getState();
    s.world.incomingRaids = s.world.incomingRaids.filter((r) => r.id !== raid.id);

    if ((s.shieldUntil || 0) > now) {
      s.stats.raidsDefended = (s.stats.raidsDefended || 0) + 1;
      SOK.addMail({
        type: "war",
        title: `صدّ درع السلام غارة ${raid.attackerName}`,
        sender: "حرس البوابة",
        time: "الآن",
        body: `اقتربت قوات ${raid.attackerName} من أسوار قلعتك لكن درع السلام الملكي أحبط هجومهم وعادوا خائبين دون أي خسائر!`,
        report: {
          kind: "shield",
          outcomeLabel: "حماية درع السلام — لم يخترق العدو الأسوار",
          coords: "X:500 Y:500",
        },
      });
      if (!silent) {
        spawnMapFx(toPxX(500), toPxY(500), "#38bdf8", "درع السلام!");
        SOK.showToast(`صدّ درع السلام غارة ${raid.attackerName}!`);
      }
      return;
    }

    const wallMult = 1 + (s.buildings.wall || 1) * 0.12;
    const techDef = 1 + (s.tech.royal_armor || 0) * 0.08 + (s.tech.forged_blades || 0) * 0.05;
    const res = resolveBattle(raid.units, s.troops, 1, techDef, wallMult);
    const enemyWon = res.attWin;

    const hospRes = sendPlayerCasualtiesToHospital(res.dRes.lost);
    for (const tid of Object.keys(s.troops)) {
      s.troops[tid] = res.dRes.survivors[tid] || 0;
    }

    const plundered = {};
    if (enemyWon) {
      for (const k of ["food", "wood", "iron"]) {
        const lostRes = Math.min(Math.floor(s.resources[k] * 0.08), 650);
        if (lostRes > 0) {
          s.resources[k] = Math.max(0, s.resources[k] - lostRes);
          plundered[k] = lostRes;
        }
      }
    } else {
      s.stats.raidsDefended = (s.stats.raidsDefended || 0) + 1;
      const bounty = { food: 1200, wood: 1200, iron: 500, gold: 35 };
      SOK.addResources(bounty);
    }

    SOK.addMail({
      type: "war",
      title: `${enemyWon ? "اختراق دفاعي:" : "نصر دفاعي ضد"} ${raid.attackerName}`,
      sender: "قائد السور الملكي",
      time: "الآن",
      body: enemyWon
        ? `اخترق المهاجمون البوابة ونهبوا كمية محدودة من المخازن. اشفِ الجرحى في المستشفى وارفع مستوى السور.`
        : `تحطمت غارة ${raid.attackerName} على أسوار قلعتك المنيعة وغنم الحرس عتاداً ومؤناً!`,
      report: {
        kind: enemyWon ? "defeat" : "victory",
        outcomeLabel: enemyWon ? "سقوط خط الدفاع مؤقتاً" : "انتصار في الدفاع عن القلعة!",
        coords: "X:500 Y:500",
        attName: raid.attackerName,
        defName: s.castleName,
        attStats: { sent: res.aSent, alive: res.aRes.aliveTotal, wounded: Math.round(res.aRes.lostTotal * 0.5), dead: res.aRes.lostTotal - Math.round(res.aRes.lostTotal * 0.5) },
        defStats: { sent: res.dSent, alive: res.dRes.aliveTotal, wounded: hospRes.wounded, dead: hospRes.dead },
        loot: enemyWon ? {} : { food: 1200, wood: 1200, iron: 500, gold: 35 },
        playerWounded: hospRes.wounded,
      },
    });

    if (!silent) {
      spawnMapFx(toPxX(500), toPxY(500), enemyWon ? "#ef4444" : "#4ade80", enemyWon ? "تم الاختراق!" : "دفاع ناجح!");
      SOK.showToast(enemyWon ? `غارة ${raid.attackerName} استولت على بعض الموارد` : `نجح حرسك في سحق غارة ${raid.attackerName}!`);
    }
  }

  // ===== MARCH MANAGEMENT & RAID MODALS =====
  function openMarchManageModal(marchId) {
    const SOK = window.SOK;
    const s = SOK.getState();
    const m = s.world.marches.find((x) => x.id === marchId);
    if (!m) return;
    const now = Date.now();
    const remSec = Math.max(0, (m.endAt - now) / 1000);
    const spCount = s.bag.sp_march_50 || 0;
    const goldCost = Math.max(5, Math.ceil(remSec * 1.2));
    const phaseText =
      m.phase === "outbound" ? `زاحف نحو ${m.targetName}` : m.phase === "gathering" ? `يجمع في ${m.targetName}` : "في طريق العودة للقلعة";

    const html = `
      <div class="list-card" style="flex-direction:column;align-items:stretch;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="color:var(--gold-bright);">${SOK.escapeHtml(phaseText)}</strong>
          <strong style="color:#4ade80;" id="mm-live-time">${SOK.fmtTime(remSec)}</strong>
        </div>
        <div class="stat-grid">
          <div class="stat-box"><span>الهدف:</span><strong>X:${m.toCx} Y:${m.toCy}</strong></div>
          <div class="stat-box"><span>الجنود:</span><strong>${m.kind === "scout" ? "كشافة" : SOK.fmtFull(sumUnits(m.units))}</strong></div>
        </div>
      </div>
      <div class="btn-row">
        <button class="btn-cok btn-green" id="mm-sp50" ${spCount <= 0 ? "disabled" : ""} type="button">
          ${SOK.svgIcon("ico-march", "svg-ico-sm")}
          <span>تسريع 50% (لديك: ${spCount})</span>
        </button>
        <button class="btn-cok btn-gold" id="mm-gold" ${s.resources.gold < goldCost ? "disabled" : ""} type="button">
          ${SOK.svgIcon("ico-gold", "svg-ico-sm")}
          <span>وصول فوري (${goldCost})</span>
        </button>
      </div>
      ${
        m.phase !== "returning"
          ? `<button class="btn-cok btn-crimson" id="mm-recall" type="button">استدعاء الجيش والعودة للقلعة</button>`
          : ""
      }
    `;

    SOK.openModal("إدارة المسيرة العسكرية", html, "march_manage", { marchId });
    document.getElementById("mm-sp50").onclick = () => {
      if ((s.bag.sp_march_50 || 0) <= 0) return;
      s.bag.sp_march_50 -= 1;
      const curRem = Math.max(1000, m.endAt - Date.now());
      m.endAt = Date.now() + curRem * 0.5;
      SOK.saveState();
      SOK.showToast("تم تقليص زمن المسيرة للنصف!");
      openMarchManageModal(marchId);
    };
    document.getElementById("mm-gold").onclick = () => {
      if (s.resources.gold < goldCost) return;
      s.resources.gold -= goldCost;
      m.endAt = Date.now();
      tick(Date.now());
      SOK.closeModal();
    };
    const recBtn = document.getElementById("mm-recall");
    if (recBtn) {
      recBtn.onclick = () => {
        m.phase = "returning";
        const rMs = Math.max(3000, getTravelSec(500, 500, m.toCx, m.toCy, m.kind === "scout") * 1000);
        m.startedAt = Date.now();
        m.endAt = Date.now() + rMs;
        m.totalMs = rMs;
        SOK.saveState();
        SOK.closeModal();
        SOK.showToast("صدرت الأوامر بانسحاب وعودة المسيرة إلى القلعة");
      };
    }
  }

  function openIncomingRaidModal(raidId) {
    const SOK = window.SOK;
    const s = SOK.getState();
    const r = raidId ? s.world.incomingRaids.find((x) => x.id === raidId) : s.world.incomingRaids[0];
    if (!r) return;
    const remSec = Math.max(0, (r.endAt - Date.now()) / 1000);
    const shieldItems = s.bag.shield_8h || 0;
    const html = `
      <div class="battle-banner defeat">
        <span>${SOK.svgIcon("ico-alert", "svg-ico-sm")} إنذار غارة قادمة!</span>
        <span>${SOK.fmtTime(remSec)}</span>
      </div>
      <div class="stat-grid">
        <div class="stat-box"><span>القائد المهاجم:</span><strong>${SOK.escapeHtml(r.attackerName)}</strong></div>
        <div class="stat-box"><span>قوة الغزاة:</span><strong style="color:#fca5a5;">${SOK.fmtFull(calcGarrisonPower(r.units))}</strong></div>
        <div class="stat-box"><span>حامية القلعة:</span><strong style="color:#86efac;">${SOK.fmtFull(SOK.getTotalTroops())} جندي</strong></div>
        <div class="stat-box"><span>مستوى السور:</span><strong>${s.buildings.wall}</strong></div>
      </div>
      <div class="btn-row">
        <button class="btn-cok btn-green" id="rm-shield" type="button">
          ${SOK.svgIcon("ico-shield", "svg-ico-sm")}
          <span>تفعيل درع السلام (${shieldItems})</span>
        </button>
        <button class="btn-cok btn-gold" id="rm-map" type="button">مشاهدة بالخريطة</button>
      </div>
    `;
    SOK.openModal("إنذار غارة معادية", html, "raid_info");
    document.getElementById("rm-shield").onclick = () => SOK.openShieldModal();
    document.getElementById("rm-map").onclick = () => {
      SOK.closeModal();
      if (SOK.getViewMode() !== "kingdom") SOK.setViewMode("kingdom");
      centerCameraPx((toPxX(r.fromCx) + toPxX(500)) / 2, (toPxY(r.fromCy) + toPxY(500)) / 2);
    };
  }

  function applyMarchSpeedupItem(itemId) {
    const SOK = window.SOK;
    const s = SOK.getState();
    const target = s.world.marches[0];
    if (!target || (s.bag[itemId] || 0) <= 0) return false;
    s.bag[itemId] -= 1;
    const rem = Math.max(1000, target.endAt - Date.now());
    target.endAt = Date.now() + rem * (1 - (SOK.ITEM_DEFS[itemId].pct || 0.5));
    SOK.saveState();
    SOK.showToast(`تم تسريع المسيرة المتجهة نحو ${target.targetName}`);
    return true;
  }

  // ===== VISUAL FX & 60FPS WORLD RENDERER =====
  function spawnMapFx(px, py, color, label = "") {
    mapFX.push({ x: px, y: py, r: 8, maxR: 68, speed: 1.8, width: 3.2, life: 1.0, color });
    mapFX.push({ x: px, y: py, r: 3, maxR: 46, speed: 1.25, width: 2.0, life: 0.85, color: "#fef08a" });
    for (let k = 0; k < 10; k++) {
      spawnFireParticle(px, py - 8, "ember", 16);
    }
    if (label) {
      mapFloatTexts.push({ x: px, y: py - 24, text: label, color, life: 1.0 });
    }
  }

  function getInterpolationPoint(fromX, fromY, toX, toY, prog) {
    const p = Math.max(0, Math.min(1, prog));
    return { x: fromX + (toX - fromX) * p, y: fromY + (toY - fromY) * p };
  }

  function drawShieldBadge(ctx, cx, cy, r, fillTop, fillBot, strokeCol, lvlText) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.95);
    ctx.lineTo(cx + r * 0.9, cy - r * 0.55);
    ctx.lineTo(cx + r * 0.85, cy + r * 0.25);
    ctx.quadraticCurveTo(cx + r * 0.45, cy + r * 0.85, cx, cy + r * 1.05);
    ctx.quadraticCurveTo(cx - r * 0.45, cy + r * 0.85, cx - r * 0.85, cy + r * 0.25);
    ctx.lineTo(cx - r * 0.9, cy - r * 0.55);
    ctx.closePath();

    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, fillTop);
    g.addColorStop(1, fillBot);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = strokeCol;
    ctx.stroke();

    ctx.fillStyle = "#fff";
    ctx.font = "900 10.5px Cairo, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(lvlText), cx, cy + 1);
    ctx.restore();
  }

  function drawMarchTrail(ctx, ax, ay, bx, by, color, glowCol, ts, dirSign = 1) {
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return;
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.lineWidth = 5;
    ctx.strokeStyle = glowCol;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -(ts * 0.045) * dirSign;
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    // Animated directional chevrons along vector
    const spacing = 42;
    const offset = ((ts * 0.045 * dirSign) % spacing + spacing) % spacing;
    ctx.setLineDash([]);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#fef9c3";
    for (let d = offset; d < dist - 14; d += spacing) {
      const cx = ax + (dx / dist) * d;
      const cy = ay + (dy / dist) * d;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang + (dirSign < 0 ? Math.PI : 0));
      ctx.beginPath();
      ctx.moveTo(-4, -4);
      ctx.lineTo(2, 0);
      ctx.lineTo(-4, 4);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawStarGlint(ctx, x, y, r, alpha) {
    if (alpha <= 0.05) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#fef9c3";
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.quadraticCurveTo(x, y, x, y + r);
    ctx.quadraticCurveTo(x, y, x - r, y);
    ctx.quadraticCurveTo(x, y, x, y - r);
    ctx.fill();
    ctx.restore();
  }

  function drawMarchToken(ctx, x, y, ts, bannerFill, trimCol, etaText, facingRight = true, isRaid = false) {
    const bob = Math.abs(Math.sin(ts * 0.015)) * 2.4;
    const wave = Math.sin(ts * 0.018) * 3;
    ctx.save();

    // Team ground ring aura
    const ringPulse = isRaid ? 0.55 + 0.35 * Math.sin(ts * 0.014) : 0.42;
    ctx.strokeStyle = isRaid ? `rgba(239, 68, 68, ${ringPulse.toFixed(2)})` : trimCol;
    ctx.globalAlpha = isRaid ? ringPulse : 0.55;
    ctx.lineWidth = isRaid ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 22, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Ground contact shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 17, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle hoofbeat dust puffs
    if (Math.random() < 0.24) {
      spawnFireParticle(x + (facingRight ? -10 : 10), y + 6, "dust", 4);
    }

    const cavSprite = spriteCache.wm_cavalry;
    if (cavSprite && cavSprite.complete && cavSprite.naturalWidth > 0) {
      const cw = 48;
      const ch = 46;
      ctx.save();
      ctx.translate(x, y - 8 - bob);
      if (!facingRight) ctx.scale(-1, 1);
      ctx.drawImage(cavSprite, -cw / 2, -ch / 2, cw, ch);
      ctx.restore();

      // Heraldic team pennant pole rising cleanly beside saddle
      const px = x + (facingRight ? -4 : 4);
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px, y + 2 - bob);
      ctx.lineTo(px, y - 34 - bob);
      ctx.stroke();

      ctx.fillStyle = bannerFill;
      ctx.beginPath();
      ctx.moveTo(px, y - 33 - bob);
      ctx.lineTo(px + (facingRight ? -18 : 18), y - 27 - bob + wave * 0.5);
      ctx.lineTo(px, y - 20 - bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      const ex = x + (facingRight ? -7 : 7);
      ctx.fillStyle = "#334155";
      ctx.fillRect(ex - 3.5, y - 5 - bob * 0.7, 7, 9);
      ctx.fillStyle = bannerFill;
      ctx.beginPath();
      ctx.roundRect(x - 4.5, y - 6 - bob, 9, 12, 3);
      ctx.fill();
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Live ETA pill underneath token
    if (etaText) {
      ctx.font = "800 10px Cairo, sans-serif";
      const pw = ctx.measureText(etaText).width + 12;
      ctx.fillStyle = "rgba(10, 14, 22, 0.9)";
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - pw / 2, y + 14, pw, 15, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fef3c7";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(etaText, x, y + 21.5);
    }
    ctx.restore();
  }

  function drawWorldFrame(ts) {
    if (!window.SOK || window.SOK.getViewMode() !== "kingdom" || !dom.canvas) {
      requestAnimationFrame(drawWorldFrame);
      return;
    }

    const SOK = window.SOK;
    const s = SOK.getState();
    const now = Date.now();
    const ctx = dom.canvas.getContext("2d");
    const cw = dom.canvas.width;
    const ch = dom.canvas.height;
    const dpr = cw / (dom.viewport.clientWidth || window.innerWidth);

    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(wCam.x, wCam.y);
    ctx.scale(wCam.scale, wCam.scale);

    // 1. Studio-Painted Kingdom Terrain (with crisp dark meadow fallback during load)
    const ground = spriteCache.world_ground;
    if (ground && ground.complete && ground.naturalWidth > 0) {
      ctx.drawImage(ground, 0, 0, MAP_W, MAP_H);
    } else {
      ctx.fillStyle = "#1d2b19";
      ctx.fillRect(0, 0, MAP_W, MAP_H);
    }

    // Animated River Shimmer Ripples (SE corner river)
    ctx.save();
    ctx.lineCap = "round";
    for (const sp of riverSparkles) {
      const wave = 0.5 + 0.5 * Math.sin(ts * 0.0038 + sp.phase);
      const driftX = Math.sin(ts * 0.0018 + sp.phase) * 4;
      ctx.strokeStyle = `rgba(224, 247, 250, ${(0.14 + 0.28 * wave).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sp.x - sp.len + driftX, sp.y + 3);
      ctx.quadraticCurveTo(sp.x + driftX, sp.y - 2, sp.x + sp.len + driftX, sp.y - 3);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle tactical tile lines over meadow
    ctx.strokeStyle = "rgba(255, 240, 195, 0.032)";
    ctx.lineWidth = 1;
    const gridStep = 140;
    for (let gx = -MAP_H; gx < MAP_W + MAP_H; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx + MAP_H * 0.85, MAP_H);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx - MAP_H * 0.85, MAP_H);
      ctx.stroke();
    }

    // Soft Drifting Cloud Shadows over landscape
    for (const cl of worldClouds) {
      cl.x += cl.vx;
      cl.y += cl.vy;
      if (cl.x - cl.rx > MAP_W) cl.x = -cl.rx;
      if (cl.y - cl.ry > MAP_H) cl.y = -cl.ry;
      const cg = ctx.createRadialGradient(cl.x, cl.y, cl.rx * 0.15, cl.x, cl.y, cl.rx);
      cg.addColorStop(0, `rgba(8, 14, 10, ${cl.alpha.toFixed(2)})`);
      cg.addColorStop(0.6, `rgba(8, 14, 10, ${(cl.alpha * 0.45).toFixed(2)})`);
      cg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cg;
      ctx.save();
      ctx.translate(cl.x, cl.y);
      ctx.scale(1, cl.ry / cl.rx);
      ctx.beginPath();
      ctx.arc(0, 0, cl.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Warm Golden-Hour NW Diagonal Sunbeams
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let b = 0; b < 3; b++) {
      const bx0 = 180 + b * 640 + Math.sin(ts * 0.0005 + b) * 35;
      const beam = ctx.createLinearGradient(bx0, 0, bx0 + 480, MAP_H);
      beam.addColorStop(0, "rgba(255, 226, 155, 0.055)");
      beam.addColorStop(0.55, "rgba(255, 214, 130, 0.025)");
      beam.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(bx0, 0);
      ctx.lineTo(bx0 + 210, 0);
      ctx.lineTo(bx0 + 760, MAP_H);
      ctx.lineTo(bx0 + 460, MAP_H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. Active Marches & Incoming Raid Trails
    for (const m of s.world.marches) {
      const aX = toPxX(m.fromCx);
      const aY = toPxY(m.fromCy);
      const bX = toPxX(m.toCx);
      const bY = toPxY(m.toCy);
      const isRet = m.phase === "returning";
      const trailColor = m.kind === "scout" ? "#38bdf8" : isRet ? "#60a5fa" : m.kind === "gather" ? "#facc15" : "#4ade80";
      const glowCol = m.kind === "scout" ? "rgba(56,189,248,0.22)" : isRet ? "rgba(96,165,250,0.22)" : m.kind === "gather" ? "rgba(250,204,21,0.22)" : "rgba(74,222,128,0.22)";
      drawMarchTrail(ctx, aX, aY, bX, bY, trailColor, glowCol, ts, isRet ? -1 : 1);
    }

    for (const r of s.world.incomingRaids) {
      const aX = toPxX(r.fromCx);
      const aY = toPxY(r.fromCy);
      drawMarchTrail(ctx, aX, aY, toPxX(500), toPxY(500), "#ef4444", "rgba(239,68,68,0.28)", ts, 1);
    }

    // 3. Y-Sorted Kingdom Entities
    const sorted = [...s.world.tiles].sort((a, b) => a.cy - b.cy);
    const shieldActive = (s.shieldUntil || 0) > now;

    for (const t of sorted) {
      const px = toPxX(t.cx);
      const py = toPxY(t.cy);
      const sz = t.size || 82;
      const isSel = selectedTileId === t.id;
      const onCd = (t.cooldownUntil || 0) > now;

      // Territory Influence Rings under Player Castle & Imperial Citadel
      if (t.type === "player") {
        ctx.save();
        ctx.fillStyle = "rgba(34, 197, 94, 0.055)";
        ctx.beginPath();
        ctx.ellipse(px, py + sz * 0.22, sz * 1.16, sz * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = "rgba(250, 204, 21, 0.34)";
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      } else if (t.type === "citadel") {
        const aura = 0.75 + 0.25 * Math.sin(ts * 0.003);
        const ag = ctx.createRadialGradient(px, py + sz * 0.14, sz * 0.2, px, py + sz * 0.14, sz * 1.05);
        ag.addColorStop(0, `rgba(250, 204, 21, ${(0.22 * aura).toFixed(2)})`);
        ag.addColorStop(0.65, `rgba(245, 158, 11, ${(0.08 * aura).toFixed(2)})`);
        ag.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = ag;
        ctx.beginPath();
        ctx.ellipse(px, py + sz * 0.16, sz * 1.05, sz * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Grounded compacted soil pad + ambient contact shadow
      const padGrad = ctx.createRadialGradient(px, py + sz * 0.25, sz * 0.1, px, py + sz * 0.25, sz * 0.56);
      padGrad.addColorStop(0, "rgba(10, 12, 8, 0.56)");
      padGrad.addColorStop(0.6, "rgba(28, 26, 16, 0.34)");
      padGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = padGrad;
      ctx.beginPath();
      ctx.ellipse(px, py + sz * 0.26, sz * 0.56, sz * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Imperial / Selected selection halo
      if (t.type === "citadel" || isSel) {
        ctx.strokeStyle = isSel ? "#fde047" : "rgba(250, 204, 21, 0.55)";
        ctx.lineWidth = isSel ? 3.2 : 2;
        ctx.beginPath();
        ctx.ellipse(px, py + sz * 0.22, sz * 0.55, sz * 0.23, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const sprite = spriteCache[t.spriteKey];
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        ctx.save();
        if (onCd) ctx.globalAlpha = 0.65;
        ctx.drawImage(sprite, px - sz / 2, py - sz * 0.56, sz, sz);
        ctx.restore();
      }

      // Warm campfire ember glow + gentle sparks near active barbarian camps
      if (t.type === "barbarian" && !onCd) {
        const flick = 0.7 + 0.3 * Math.sin(ts * 0.012 + px);
        const fx = px + sz * 0.22;
        const fy = py + sz * 0.18;
        const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 12);
        fg.addColorStop(0, `rgba(253, 224, 71, ${(0.85 * flick).toFixed(2)})`);
        fg.addColorStop(0.5, `rgba(249, 115, 22, ${(0.5 * flick).toFixed(2)})`);
        fg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(fx, fy, 12, 0, Math.PI * 2);
        ctx.fill();
        if (Math.random() < 0.07) spawnFireParticle(fx, fy, "ember", 3);
      }

      // Sparkling ore glints on active Gold & Iron Mines
      if (t.type === "resource" && (t.resKey === "gold" || t.resKey === "iron") && !onCd) {
        const g1 = 0.45 + 0.55 * Math.sin(ts * 0.0055 + px * 0.07);
        const g2 = 0.45 + 0.55 * Math.cos(ts * 0.0062 + py * 0.09);
        drawStarGlint(ctx, px + sz * 0.16, py + sz * 0.14, 5.5, g1);
        drawStarGlint(ctx, px - sz * 0.12, py - sz * 0.06, 4.2, g2);
      }

      // Crystal Fresnel Peace Shield Dome (transparent center, luminous cyan rim!)
      if (t.type === "player" && shieldActive) {
        const domeR = sz * 0.58;
        const domeY = py - 4;
        const pulse = 0.85 + 0.15 * Math.sin(ts * 0.004);

        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.52 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(px, py + sz * 0.22, domeR * 1.02, domeR * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        const dg = ctx.createRadialGradient(px, domeY, domeR * 0.22, px, domeY, domeR);
        dg.addColorStop(0, "rgba(56, 189, 248, 0)");
        dg.addColorStop(0.62, "rgba(56, 189, 248, 0.06)");
        dg.addColorStop(0.88, `rgba(56, 189, 248, ${(0.24 * pulse).toFixed(2)})`);
        dg.addColorStop(1, `rgba(186, 230, 253, ${(0.48 * pulse).toFixed(2)})`);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(px, domeY, domeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(186, 230, 253, 0.78)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(px, domeY, domeR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(px, domeY, domeR * 0.88, -Math.PI * 0.82, -Math.PI * 0.42);
        ctx.stroke();
      }

      // Volumetric Fire / Smoke / Ember emitter on defeated burning castles!
      if (onCd && (t.type === "rival" || t.type === "barbarian" || t.type === "citadel")) {
        const flick = 0.75 + 0.25 * Math.sin(ts * 0.015 + px);
        const emberGlow = ctx.createRadialGradient(px, py - 4, 4, px, py - 4, sz * 0.34);
        emberGlow.addColorStop(0, `rgba(251, 146, 60, ${(0.42 * flick).toFixed(2)})`);
        emberGlow.addColorStop(0.6, `rgba(220, 38, 38, ${(0.22 * flick).toFixed(2)})`);
        emberGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = emberGlow;
        ctx.beginPath();
        ctx.arc(px, py - 4, sz * 0.34, 0, Math.PI * 2);
        ctx.fill();

        if (Math.random() < 0.32) spawnFireParticle(px, py - 8, "flame", sz * 0.16);
        if (Math.random() < 0.24) spawnFireParticle(px, py - 12, "smoke", sz * 0.14);
        if (Math.random() < 0.18) spawnFireParticle(px, py - 10, "ember", sz * 0.16);
      }

      // CoK Obsidian-Gold Ribbon Plaque + Forged Level Shield Crest
      const lvlNum = t.type === "player" ? s.buildings.keep : t.lvl;
      ctx.font = "800 11px Cairo, sans-serif";
      const nameW = ctx.measureText(t.name).width;
      const boxW = nameW + 30;
      const lx = px - boxW / 2 - 4;
      const ly = py + sz * 0.34;

      const barGrad = ctx.createLinearGradient(lx, ly, lx, ly + 20);
      if (t.type === "player") {
        barGrad.addColorStop(0, "rgba(22, 62, 38, 0.94)");
        barGrad.addColorStop(1, "rgba(10, 28, 18, 0.96)");
      } else if (t.type === "citadel") {
        barGrad.addColorStop(0, "rgba(74, 46, 12, 0.95)");
        barGrad.addColorStop(1, "rgba(34, 20, 6, 0.97)");
      } else {
        barGrad.addColorStop(0, "rgba(24, 31, 46, 0.92)");
        barGrad.addColorStop(1, "rgba(10, 14, 22, 0.95)");
      }
      ctx.fillStyle = barGrad;
      ctx.strokeStyle = t.type === "player" || t.type === "citadel" ? "#f7d277" : "#64748b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lx, ly, boxW, 20, 6);
      ctx.fill();
      ctx.stroke();

      // Level Shield Crest on right end of plaque
      const shCol =
        t.type === "player"
          ? ["#22c55e", "#15803d", "#f7d277"]
          : t.type === "citadel"
            ? ["#eab308", "#92400e", "#fef08a"]
            : t.type === "resource"
              ? ["#475569", "#1e293b", "#cbd5e1"]
              : ["#dc2626", "#7f1d1d", "#f7d277"];
      drawShieldBadge(ctx, lx + boxW - 2, ly + 10, 11, shCol[0], shCol[1], shCol[2], lvlNum);

      ctx.fillStyle = t.type === "player" || t.type === "citadel" ? "#fef08a" : "#f3efe4";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(t.name, lx + (boxW - 14) / 2 + 2, ly + 10.5);
    }

    // 4. Moving Animated War Formation Tokens
    for (const m of s.world.marches) {
      const aX = toPxX(m.fromCx);
      const aY = toPxY(m.fromCy);
      const bX = toPxX(m.toCx);
      const bY = toPxY(m.toCy);
      let pt;
      let facingRight = bX >= aX;
      if (m.phase === "gathering") {
        pt = { x: bX, y: bY - 12 };
      } else {
        const prog = Math.min(1, Math.max(0, (now - m.startedAt) / Math.max(1, m.totalMs)));
        pt = m.phase === "returning" ? getInterpolationPoint(bX, bY, aX, aY, prog) : getInterpolationPoint(aX, aY, bX, bY, prog);
        if (m.phase === "returning") facingRight = aX >= bX;
      }

      const remSec = Math.max(0, (m.endAt - now) / 1000);
      const fill = m.kind === "scout" ? "#0284c7" : m.phase === "returning" ? "#1d4ed8" : "#15803d";
      drawMarchToken(ctx, pt.x, pt.y, ts, fill, "#f7d277", SOK.fmtTime(remSec), facingRight, false);
    }

    for (const r of s.world.incomingRaids) {
      const aX = toPxX(r.fromCx);
      const aY = toPxY(r.fromCy);
      const bX = toPxX(500);
      const bY = toPxY(500);
      const prog = Math.min(1, Math.max(0, (now - r.startedAt) / Math.max(1, r.totalMs)));
      const pt = getInterpolationPoint(aX, aY, bX, bY, prog);
      const remSec = Math.max(0, (r.endAt - now) / 1000);
      drawMarchToken(ctx, pt.x, pt.y, ts, "#b91c1c", "#fca5a5", SOK.fmtTime(remSec), bX >= aX, true);
    }

    // 5. Volumetric Particle Pass (Smoke/Dust -> Additive Flames/Embers) & Soaring Hawks & Shockwaves
    for (let i = fireParticles.length - 1; i >= 0; i--) {
      const p = fireParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.kind === "smoke") p.r += 0.16;
      if (p.life <= 0) {
        fireParticles.splice(i, 1);
        continue;
      }
      if (p.kind === "smoke" || p.kind === "dust") {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * (p.kind === "smoke" ? 0.36 : 0.25));
        ctx.fillStyle = p.kind === "smoke" ? "#1e293b" : "#d6c59c";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of fireParticles) {
      if (p.kind === "flame") {
        const fg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r * p.life);
        fg.addColorStop(0, `rgba(254, 240, 138, ${(0.82 * p.life).toFixed(2)})`);
        fg.addColorStop(0.55, `rgba(249, 115, 22, ${(0.55 * p.life).toFixed(2)})`);
        fg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * Math.max(0.25, p.life), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "ember") {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = 1.6;
    for (const h of worldHawks) {
      h.ang += h.spd;
      const hx = h.cx + Math.cos(h.ang) * h.r;
      const hy = h.cy + Math.sin(h.ang) * (h.r * 0.45);
      const flap = Math.sin(ts * 0.012 + h.ang * 4) * 3;
      ctx.beginPath();
      ctx.moveTo(hx - 6, hy + flap);
      ctx.lineTo(hx, hy);
      ctx.lineTo(hx + 6, hy + flap);
      ctx.stroke();
    }

    for (let i = mapFX.length - 1; i >= 0; i--) {
      const f = mapFX[i];
      f.r += f.speed || 1.6;
      f.life -= 0.032;
      if (f.life <= 0) {
        mapFX.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = f.width || 3;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = mapFloatTexts.length - 1; i >= 0; i--) {
      const ft = mapFloatTexts[i];
      ft.y -= 0.65;
      ft.life -= 0.02;
      if (ft.life <= 0) {
        mapFloatTexts.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = "900 13px Cairo, sans-serif";
      ctx.fillStyle = ft.color;
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // 6. Subtle Screen-Space Edge Vignette for Cinematic CoK Contrast
    const vig = ctx.createRadialGradient(cw * 0.5, ch * 0.5, Math.min(cw, ch) * 0.36, cw * 0.5, ch * 0.5, Math.hypot(cw, ch) * 0.56);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(4, 8, 12, 0.34)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cw, ch);

    requestAnimationFrame(drawWorldFrame);
  }

  // ===== REALTIME TICK & RAID BANNER =====
  let lastRaidKey = "";
  function renderRaidAlertBar(now) {
    if (!dom.raidBar) return;
    const s = window.SOK.getState();
    const raid = s.world.incomingRaids[0];
    document.body.classList.toggle("under-attack", Boolean(raid));
    if (!raid) {
      dom.raidBar.classList.add("hidden");
      lastRaidKey = "";
      return;
    }

    const rem = Math.max(0, (raid.endAt - now) / 1000);
    const key = `${raid.id}`;
    if (key !== lastRaidKey || dom.raidBar.classList.contains("hidden")) {
      lastRaidKey = key;
      dom.raidBar.innerHTML = `
        <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
          ${window.SOK.svgIcon("ico-alert", "svg-ico-sm")}
          <span style="font-size:11.5px;font-weight:900;color:#fef2f2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            غارة قادمة من ${window.SOK.escapeHtml(raid.attackerName)} (<span id="raid-bar-time">${window.SOK.fmtTime(rem)}</span>)
          </span>
        </div>
        <button class="q-speed-btn" id="raid-bar-btn" type="button">مواجهة</button>
      `;
      dom.raidBar.classList.remove("hidden");
      document.getElementById("raid-bar-btn").onclick = () => openIncomingRaidModal(raid.id);
      return;
    }
    const tEl = document.getElementById("raid-bar-time");
    if (tEl) tEl.textContent = window.SOK.fmtTime(rem);
  }

  function tick(now = Date.now(), silent = false) {
    if (!window.SOK) return;
    const s = window.SOK.getState();
    ensureWorldTiles(s);

    // Respawn / cooldown recovery
    let mutated = false;
    for (const t of s.world.tiles) {
      if (t.cooldownUntil && now >= t.cooldownUntil) {
        t.cooldownUntil = 0;
        if (t.type === "resource") t.remaining = t.maxRemaining;
        mutated = true;
      }
    }

    for (const m of [...s.world.marches]) {
      if (now >= m.endAt) {
        resolveMarchPhase(m, now, silent);
        mutated = true;
      }
    }

    for (const r of [...s.world.incomingRaids]) {
      if (now >= r.endAt) {
        resolveIncomingRaid(r, now, silent);
        mutated = true;
      }
    }

    if (dom.marchCount) {
      dom.marchCount.textContent = `${s.world.marches.length}/${window.SOK.getMaxMarches()}`;
    }
    renderRaidAlertBar(now);
    if (selectedTileId && window.SOK.getViewMode() === "kingdom") {
      const sel = getTileById(selectedTileId);
      if (sel && sel.cooldownUntil > now) {
        const actBtn = document.getElementById("wt-gather");
        if (actBtn) {
          const sp = actBtn.querySelector("span");
          if (sp) sp.textContent = `تجدد (${window.SOK.fmtTime((sel.cooldownUntil - now) / 1000)})`;
        }
      }
    }

    const mmTime = document.getElementById("mm-live-time");
    if (mmTime && s.world.marches[0]) {
      mmTime.textContent = window.SOK.fmtTime(Math.max(0, (s.world.marches[0].endAt - now) / 1000));
    }

    if (mutated) {
      window.SOK.saveState();
      window.SOK.syncAllUI();
    }
  }

  function getQueueItems(now = Date.now()) {
    const s = window.SOK.getState();
    ensureWorldTiles(s);
    const items = [];
    for (const m of s.world.marches) {
      const prefix = m.phase === "returning" ? "عودة من" : m.phase === "gathering" ? "جمع في" : m.kind === "scout" ? "استطلاع" : "مسيرة إلى";
      items.push({
        type: "march",
        qId: m.id,
        title: `${prefix} ${m.targetName}`,
        ico: m.kind === "scout" ? "ico-scout" : "ico-march",
        actionLabel: "مسيرة",
        q: m,
      });
    }
    for (const r of s.world.incomingRaids) {
      items.push({
        type: "raid",
        qId: r.id,
        title: `هجوم: ${r.attackerName}`,
        ico: "ico-alert",
        extraClass: "enemy-raid",
        actionLabel: "إنذار",
        q: r,
      });
    }
    return items;
  }

  function onQueueClick(type, qId) {
    if (type === "march") openMarchManageModal(qId);
    else if (type === "raid") openIncomingRaidModal(qId);
  }

  function focusQuestTarget(kind) {
    const SOK = window.SOK;
    SOK.closeModal();
    if (kind === "raid") {
      const s = SOK.getState();
      if (s.world.incomingRaids.length) {
        openIncomingRaidModal(s.world.incomingRaids[0].id);
        return;
      }
      kind = "rival";
      SOK.showToast("هاجم إحدى القلاع المنافسة لإشعال الغارات المضادة أو اختبر دفاعك!");
    }
    if (SOK.getViewMode() !== "kingdom") SOK.setViewMode("kingdom");
    const s = SOK.getState();
    const candidates = s.world.tiles
      .filter((t) => t.type === kind && (t.cooldownUntil || 0) <= Date.now())
      .sort((a, b) => Math.hypot(a.cx - 500, a.cy - 500) - Math.hypot(b.cx - 500, b.cy - 500));
    if (candidates[0]) selectTileById(candidates[0].id);
  }

  function fastForwardMarch(marchId) {
    const s = window.SOK.getState();
    const m = marchId ? s.world.marches.find((x) => x.id === marchId) : s.world.marches[0];
    if (!m) return false;
    m.endAt = Date.now() - 10;
    tick(Date.now());
    window.SOK.syncAllUI();
    return true;
  }

  function spawnTestRaid() {
    const t = getTileById("rival_1") || window.SOK.getState().world.tiles.find((x) => x.type === "rival");
    if (t) {
      scheduleCounterAttack(t, Date.now());
      tick(Date.now());
      window.SOK.syncAllUI();
      return true;
    }
    return false;
  }

  function init() {
    if (isInit || !window.SOK) return;
    isInit = true;
    cacheDom();
    const s = window.SOK.getState();
    ensureWorldTiles(s);
    preloadSprites();
    setupWorldCamera();
    if (dom.btnHome) dom.btnHome.onclick = centerOnPlayer;
    if (dom.btnFinder) dom.btnFinder.onclick = () => openFinderModal("barbarian");
    // Catch up offline marches quietly
    tick(Date.now(), true);
    requestAnimationFrame(drawWorldFrame);
  }

  const REQUIRED_WORLD_ASSETS = [
    "world_ground",
    "wm_barbarian",
    "wm_rival_fort",
    "wm_citadel",
    "wm_goldmine",
    "wm_cavalry",
  ];

  function checkAssetsReady() {
    return REQUIRED_WORLD_ASSETS.every(
      (k) => Boolean(spriteCache[k]?.complete && spriteCache[k].naturalWidth > 0)
    );
  }

  window.SOK_WORLD = {
    init,
    onEnter: () => {
      resizeWorldCanvas();
      centerOnPlayer();
      tick(Date.now());
    },
    isAssetsReady: checkAssetsReady,
    isGroundReady: checkAssetsReady,
    focusCitadel: () => {
      const t = getTileById("imperial_citadel");
      if (t) {
        selectedTileId = null;
        hideTileCard();
        centerCameraPx(toPxX(t.cx) - 45, toPxY(t.cy) + 25);
      }
    },
    centerOnPlayer,
    hideTileCard,
    selectTileById,
    focusQuestTarget,
    tick,
    getQueueItems,
    onQueueClick,
    applyMarchSpeedupItem,
    fastForwardMarch,
    spawnTestRaid,
  };

  if (window.SOK && document.readyState !== "loading") {
    init();
  }
})();
