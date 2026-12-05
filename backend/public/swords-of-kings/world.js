/* سيوف الملوك — SWORDS OF KINGS (Part 2: Kingdom Map, Marches & War Engine) */
(() => {
  "use strict";

  const MAP_W = 2200;
  const MAP_H = 1600;
  const ORIGIN_PX = 1100;
  const ORIGIN_PY = 800;
  const COORD_SCALE = 14;

  const TILE_SPRITE_PATHS = {
    keep: "./assets/keep.webp",
    barracks: "./assets/barracks.webp",
    siege: "./assets/siege.webp",
    wall: "./assets/wall.webp",
    farm: "./assets/farm.webp",
    sawmill: "./assets/sawmill.webp",
    ironmine: "./assets/ironmine.webp",
    treasury: "./assets/treasury.webp",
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
        size: 112,
      },
      {
        id: "imperial_citadel",
        type: "citadel",
        name: "القلعة الإمبراطورية",
        lvl: 8,
        cx: 544,
        cy: 468,
        spriteKey: "keep",
        size: 132,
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
        spriteKey: "barracks",
        size: 76,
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
        spriteKey: "barracks",
        size: 78,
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
        spriteKey: "siege",
        size: 80,
        garrison: { inf_2: 40, cav_1: 25, arc_2: 24 },
        lootPool: { food: 3500, wood: 3500, iron: 1400, gold: 65 },
        cooldownUntil: 0,
      },
      {
        id: "barb_4",
        type: "barbarian",
        name: "حصن الهمج",
        lvl: 4,
        cx: 525,
        cy: 486,
        spriteKey: "barracks",
        size: 82,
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
        spriteKey: "siege",
        size: 84,
        garrison: { inf_3: 55, cav_2: 45, arc_3: 45, sie_2: 18 },
        lootPool: { food: 7200, wood: 7200, iron: 3200, gold: 130 },
        cooldownUntil: 0,
      },
      {
        id: "barb_6",
        type: "barbarian",
        name: "طلائع الحديد",
        lvl: 4,
        cx: 556,
        cy: 516,
        spriteKey: "barracks",
        size: 82,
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
        spriteKey: "siege",
        size: 86,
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
        spriteKey: "wall",
        size: 92,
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
        cx: 518,
        cy: 477,
        spriteKey: "keep",
        size: 96,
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
        cx: 536,
        cy: 522,
        spriteKey: "keep",
        size: 98,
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
        spriteKey: "wall",
        size: 100,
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
        spriteKey: "keep",
        size: 100,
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
        cx: 492,
        cy: 462,
        spriteKey: "keep",
        size: 104,
        garrison: { inf_3: 110, cav_3: 70, arc_3: 85, sie_3: 24 },
        lootPool: { food: 14500, wood: 14500, iron: 6500, gold: 310 },
        cooldownUntil: 0,
      },
      // 11 Wild Resource Tiles
      { id: "res_f1", type: "resource", resKey: "food", name: "مزرعة قمح برية", lvl: 1, cx: 494, cy: 509, spriteKey: "farm", size: 78, maxRemaining: 2400, remaining: 2400, cooldownUntil: 0 },
      { id: "res_f2", type: "resource", resKey: "food", name: "وادي القمح الذهبي", lvl: 2, cx: 477, cy: 480, spriteKey: "farm", size: 80, maxRemaining: 4200, remaining: 4200, cooldownUntil: 0 },
      { id: "res_f3", type: "resource", resKey: "food", name: "سهل الحصاد الملكي", lvl: 3, cx: 522, cy: 534, spriteKey: "farm", size: 82, maxRemaining: 6500, remaining: 6500, cooldownUntil: 0 },
      { id: "res_w1", type: "resource", resKey: "wood", name: "غابة السنديان", lvl: 1, cx: 509, cy: 492, spriteKey: "sawmill", size: 78, maxRemaining: 2400, remaining: 2400, cooldownUntil: 0 },
      { id: "res_w2", type: "resource", resKey: "wood", name: "مقطع الأرز العتيق", lvl: 2, cx: 462, cy: 522, spriteKey: "sawmill", size: 80, maxRemaining: 4200, remaining: 4200, cooldownUntil: 0 },
      { id: "res_w3", type: "resource", resKey: "wood", name: "غابة الصنوبر الشمالية", lvl: 3, cx: 531, cy: 464, spriteKey: "sawmill", size: 82, maxRemaining: 6500, remaining: 6500, cooldownUntil: 0 },
      { id: "res_i1", type: "resource", resKey: "iron", name: "منجم حديد سطحي", lvl: 2, cx: 488, cy: 475, spriteKey: "ironmine", size: 78, maxRemaining: 2200, remaining: 2200, cooldownUntil: 0 },
      { id: "res_i2", type: "resource", resKey: "iron", name: "عرق الفولاذ الجبلي", lvl: 3, cx: 547, cy: 505, spriteKey: "ironmine", size: 82, maxRemaining: 3800, remaining: 3800, cooldownUntil: 0 },
      { id: "res_i3", type: "resource", resKey: "iron", name: "منجم الحديد العميق", lvl: 4, cx: 448, cy: 466, spriteKey: "ironmine", size: 84, maxRemaining: 5400, remaining: 5400, cooldownUntil: 0 },
      { id: "res_g1", type: "resource", resKey: "gold", name: "منجم ذهب نادر", lvl: 3, cx: 527, cy: 497, spriteKey: "treasury", size: 78, maxRemaining: 260, remaining: 260, cooldownUntil: 0 },
      { id: "res_g2", type: "resource", resKey: "gold", name: "خزينة الكنز المفقود", lvl: 4, cx: 468, cy: 540, spriteKey: "treasury", size: 82, maxRemaining: 420, remaining: 420, cooldownUntil: 0 },
    ];
  }

  let isInit = false;
  let terrainCanvas = null;
  const spriteCache = {};
  const mapFX = [];
  const mapFloatTexts = [];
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

  // ===== TERRAIN GENERATOR =====
  function buildTerrainCanvas(tiles) {
    const c = document.createElement("canvas");
    c.width = MAP_W;
    c.height = MAP_H;
    const ctx = c.getContext("2d");

    // Rich dark forest meadow backdrop
    const bg = ctx.createRadialGradient(MAP_W * 0.5, MAP_H * 0.5, 160, MAP_W * 0.5, MAP_H * 0.5, MAP_W * 0.7);
    bg.addColorStop(0, "#2b3e24");
    bg.addColorStop(0.55, "#1f2e1b");
    bg.addColorStop(1, "#121a11");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // Subtle meadow patches
    for (let i = 0; i < 48; i++) {
      const rx = ((i * 397 + 173) % (MAP_W - 200)) + 100;
      const ry = ((i * 541 + 229) % (MAP_H - 200)) + 100;
      const rad = 110 + (i % 5) * 45;
      const g = ctx.createRadialGradient(rx, ry, 10, rx, ry, rad);
      g.addColorStop(0, i % 2 === 0 ? "rgba(74, 112, 56, 0.22)" : "rgba(42, 36, 24, 0.24)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Diamond Kingdom Tile Grid
    ctx.strokeStyle = "rgba(255, 240, 200, 0.045)";
    ctx.lineWidth = 1;
    const step = 112;
    for (let x = -MAP_H; x < MAP_W + MAP_H; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + MAP_H * 0.85, MAP_H);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - MAP_H * 0.85, MAP_H);
      ctx.stroke();
    }

    // Winding Kingdom River
    const riverPts = [
      [180, MAP_H + 40],
      [620, 1280],
      [980, 1040],
      [1350, 820],
      [1580, 560],
      [1820, 280],
      [MAP_W + 60, -40],
    ];
    const strokeSpline = (width, stroke) => {
      ctx.beginPath();
      ctx.moveTo(riverPts[0][0], riverPts[0][1]);
      for (let i = 1; i < riverPts.length - 1; i++) {
        const xc = (riverPts[i][0] + riverPts[i + 1][0]) / 2;
        const yc = (riverPts[i][1] + riverPts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(riverPts[i][0], riverPts[i][1], xc, yc);
      }
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = stroke;
      ctx.stroke();
    };
    strokeSpline(94, "rgba(62, 52, 34, 0.72)");
    strokeSpline(70, "#143d52");
    strokeSpline(52, "#1c5874");
    strokeSpline(18, "rgba(125, 211, 252, 0.25)");

    // War Roads radiating from player castle & connecting imperial citadel
    const px0 = toPxX(500);
    const py0 = toPxY(500);
    const roadTargets = [
      [toPxX(544), toPxY(468)],
      [toPxX(482), toPxY(507)],
      [toPxX(518), toPxY(477)],
      [toPxX(536), toPxY(522)],
      [toPxX(454), toPxY(492)],
    ];
    ctx.lineCap = "round";
    for (const [tx, ty] of roadTargets) {
      const mx = (px0 + tx) / 2 + 24;
      const my = (py0 + ty) / 2 - 18;
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.quadraticCurveTo(mx, my, tx, ty);
      ctx.lineWidth = 24;
      ctx.strokeStyle = "rgba(42, 32, 20, 0.7)";
      ctx.stroke();
      ctx.lineWidth = 14;
      ctx.strokeStyle = "rgba(122, 98, 68, 0.58)";
      ctx.stroke();
    }

    // Two Stone Bridges over river
    const drawBridge = (bx, by, ang) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(ang);
      ctx.fillStyle = "#57534e";
      ctx.strokeStyle = "#d6d3d1";
      ctx.lineWidth = 2;
      ctx.fillRect(-46, -18, 92, 36);
      ctx.strokeRect(-46, -18, 92, 36);
      ctx.fillStyle = "#78573a";
      ctx.fillRect(-44, -12, 88, 24);
      ctx.restore();
    };
    drawBridge(890, 1088, -0.58);
    drawBridge(1415, 760, -0.78);

    // Deterministic pine trees avoiding all tile locations & river path
    for (let i = 0; i < 165; i++) {
      const tx = ((i * 733 + 191) % (MAP_W - 140)) + 70;
      const ty = ((i * 911 + 317) % (MAP_H - 140)) + 70;
      const tooClose = tiles.some((t) => Math.hypot(toPxX(t.cx) - tx, toPxY(t.cy) - ty) < 88);
      if (tooClose) continue;
      // Avoid river band roughly along line
      const riverDist = Math.abs((MAP_H - ty) * 0.72 - (tx - 240));
      if (riverDist < 95) continue;

      const s = 0.75 + ((i * 19) % 5) * 0.12;
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath();
      ctx.ellipse(tx + 4, ty + 6, 12 * s, 6 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#17331a";
      ctx.beginPath();
      ctx.moveTo(tx, ty - 22 * s);
      ctx.lineTo(tx - 11 * s, ty + 3 * s);
      ctx.lineTo(tx + 11 * s, ty + 3 * s);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#244d26";
      ctx.beginPath();
      ctx.moveTo(tx, ty - 27 * s);
      ctx.lineTo(tx - 8 * s, ty - 8 * s);
      ctx.lineTo(tx + 8 * s, ty - 8 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Dark border vignette around kingdom boundary
    ctx.strokeStyle = "rgba(212, 160, 56, 0.35)";
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, MAP_W - 48, MAP_H - 48);

    return c;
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
    mapFX.push({ x: px, y: py, r: 8, maxR: 62, life: 1.0, color });
    if (label) {
      mapFloatTexts.push({ x: px, y: py - 24, text: label, color, life: 1.0 });
    }
  }

  function getInterpolationPoint(fromX, fromY, toX, toY, prog) {
    const p = Math.max(0, Math.min(1, prog));
    return { x: fromX + (toX - fromX) * p, y: fromY + (toY - fromY) * p };
  }

  function drawWorldFrame(ts) {
    if (!window.SOK || window.SOK.getViewMode() !== "kingdom" || !dom.canvas || !terrainCanvas) {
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

    // 1. Pre-rendered Kingdom Terrain
    ctx.drawImage(terrainCanvas, 0, 0);

    // 2. Active Marches & Incoming Raid Trails
    for (const m of s.world.marches) {
      const aX = toPxX(m.fromCx);
      const aY = toPxY(m.fromCy);
      const bX = toPxX(m.toCx);
      const bY = toPxY(m.toCy);
      const isRet = m.phase === "returning";
      const trailColor = m.kind === "scout" ? "#38bdf8" : isRet ? "#60a5fa" : m.kind === "gather" ? "#facc15" : "#4ade80";

      ctx.save();
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -(ts * 0.04) * (isRet ? -1 : 1);
      ctx.lineWidth = 3;
      ctx.strokeStyle = trailColor;
      ctx.beginPath();
      ctx.moveTo(aX, aY);
      ctx.lineTo(bX, bY);
      ctx.stroke();
      ctx.restore();
    }

    for (const r of s.world.incomingRaids) {
      const aX = toPxX(r.fromCx);
      const aY = toPxY(r.fromCy);
      const bX = toPxX(500);
      const bY = toPxY(500);
      ctx.save();
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -(ts * 0.055);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#ef4444";
      ctx.beginPath();
      ctx.moveTo(aX, aY);
      ctx.lineTo(bX, bY);
      ctx.stroke();
      ctx.restore();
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

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
      ctx.beginPath();
      ctx.ellipse(px, py + sz * 0.3, sz * 0.44, sz * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();

      // Imperial / Selected aura
      if (t.type === "citadel" || isSel) {
        ctx.strokeStyle = isSel ? "#fde047" : "rgba(250, 204, 21, 0.5)";
        ctx.lineWidth = isSel ? 3.5 : 2;
        ctx.beginPath();
        ctx.ellipse(px, py + sz * 0.2, sz * 0.56, sz * 0.26, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const sprite = spriteCache[t.spriteKey];
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        ctx.save();
        if (onCd) ctx.globalAlpha = 0.58;
        ctx.drawImage(sprite, px - sz / 2, py - sz * 0.55, sz, sz);
        ctx.restore();
      }

      // Peace Shield cyan dome around Player Castle
      if (t.type === "player" && shieldActive) {
        const pulse = 0.22 + 0.1 * Math.sin(ts * 0.004);
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.strokeStyle = "rgba(125, 211, 252, 0.8)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py - 4, sz * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Flames/Smoke on defeated castles on cooldown
      if (onCd && (t.type === "rival" || t.type === "barbarian" || t.type === "citadel")) {
        const flick = Math.sin(ts * 0.015 + px) * 4;
        ctx.fillStyle = "rgba(239, 68, 68, 0.78)";
        ctx.beginPath();
        ctx.arc(px - 10, py - 14 + flick * 0.4, 9, 0, Math.PI * 2);
        ctx.arc(px + 10, py - 10 - flick * 0.4, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // CoK Steel/Gold Plaque Label
      const lvlNum = t.type === "player" ? s.buildings.keep : t.lvl;
      const label = `${t.name} [${lvlNum}]`;
      ctx.font = "800 11.5px Cairo, sans-serif";
      const tw = ctx.measureText(label).width + 18;
      const lx = px - tw / 2;
      const ly = py + sz * 0.36;

      ctx.fillStyle = t.type === "player" ? "rgba(16, 48, 30, 0.92)" : t.type === "citadel" ? "rgba(68, 42, 10, 0.94)" : "rgba(13, 18, 28, 0.9)";
      ctx.strokeStyle = t.type === "citadel" || t.type === "player" ? "#f7d277" : "#64748b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw, 20, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = t.type === "citadel" || t.type === "player" ? "#fef08a" : "#f1f5f9";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, px, ly + 10);
    }

    // 4. Moving March Tokens
    for (const m of s.world.marches) {
      const aX = toPxX(m.fromCx);
      const aY = toPxY(m.fromCy);
      const bX = toPxX(m.toCx);
      const bY = toPxY(m.toCy);
      let pt;
      if (m.phase === "gathering") {
        pt = { x: bX, y: bY - 12 };
      } else {
        const prog = Math.min(1, Math.max(0, (now - m.startedAt) / Math.max(1, m.totalMs)));
        pt = m.phase === "returning" ? getInterpolationPoint(bX, bY, aX, aY, prog) : getInterpolationPoint(aX, aY, bX, bY, prog);
      }

      ctx.fillStyle = m.phase === "returning" ? "#1d4ed8" : "#15803d";
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.font = "900 10px Cairo, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(m.kind === "scout" ? "ك" : m.phase === "gathering" ? "ج" : "م", pt.x, pt.y + 0.5);
    }

    for (const r of s.world.incomingRaids) {
      const aX = toPxX(r.fromCx);
      const aY = toPxY(r.fromCy);
      const prog = Math.min(1, Math.max(0, (now - r.startedAt) / Math.max(1, r.totalMs)));
      const pt = getInterpolationPoint(aX, aY, toPxX(500), toPxY(500), prog);
      ctx.fillStyle = "#b91c1c";
      ctx.strokeStyle = "#fca5a5";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 5. Explosion Rings & Floating Outcomes
    for (let i = mapFX.length - 1; i >= 0; i--) {
      const f = mapFX[i];
      f.r += 1.6;
      f.life -= 0.035;
      if (f.life <= 0) {
        mapFX.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 3;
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
    terrainCanvas = buildTerrainCanvas(s.world.tiles);
    setupWorldCamera();
    if (dom.btnHome) dom.btnHome.onclick = centerOnPlayer;
    if (dom.btnFinder) dom.btnFinder.onclick = () => openFinderModal("barbarian");
    // Catch up offline marches quietly
    tick(Date.now(), true);
    requestAnimationFrame(drawWorldFrame);
  }

  window.SOK_WORLD = {
    init,
    onEnter: () => {
      resizeWorldCanvas();
      centerOnPlayer();
      tick(Date.now());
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
