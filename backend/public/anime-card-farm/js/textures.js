import * as THREE from "../vendor/three.module.min.js";

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
}

function rgbStr(r, g, b, a = 1) {
  const cr = Math.max(0, Math.min(255, Math.round(r)));
  const cg = Math.max(0, Math.min(255, Math.round(g)));
  const cb = Math.max(0, Math.min(255, Math.round(b)));
  return a < 1 ? `rgba(${cr},${cg},${cb},${a})` : `rgb(${cr},${cg},${cb})`;
}

function shade(hex, delta) {
  const { r, g, b } = hexToRgb(hex);
  return rgbStr(r + delta, g + delta, b + delta);
}

function makeCanvasTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function cloneTiled(baseTex, rx, ry) {
  const t = baseTex.clone();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = baseTex.colorSpace;
  t.needsUpdate = true;
  return t;
}

export function createStudTexture(baseHex, opts = {}) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle surface variation
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 64; i++) {
    const x = Math.floor(rand() * 16) * 8;
    const y = Math.floor(rand() * 16) * 8;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.055)";
    ctx.fillRect(x, y, 8, 8);
  }

  // Optional tier patterns matching the Roblox conveyor portals
  if (opts.mossy) {
    const spots = [
      [0, 12, 16, 10],
      [6, 22, 12, 8],
      [88, 64, 18, 12],
      [98, 76, 14, 10],
      [20, 96, 18, 10],
      [60, 8, 14, 10],
    ];
    for (const [sx, sy, sw, sh] of spots) {
      ctx.fillStyle = "#31c448";
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = "#5ae66e";
      ctx.fillRect(sx + 2, sy + 2, Math.max(4, sw - 6), Math.max(4, sh - 6));
    }
  }

  if (opts.stoneChips) {
    const chips = [
      [10, 18, 20, 14],
      [78, 80, 22, 16],
      [72, 14, 16, 12],
      [18, 82, 18, 14],
    ];
    for (const [cx, cy, cw, ch] of chips) {
      ctx.fillStyle = "rgba(75, 86, 110, 0.38)";
      ctx.fillRect(cx, cy, cw, ch);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(cx + 2, cy + 2, cw - 6, 3);
    }
  }

  if (opts.goldSheen) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "rgba(255,252,185,0.28)");
    grad.addColorStop(0.5, "rgba(255,215,40,0.05)");
    grad.addColorStop(1, "rgba(255,248,160,0.24)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Draw 2x2 Roblox circular raised studs per 128px tile
  const cell = size / 2;
  for (let gy = 0; gy < 2; gy++) {
    for (let gx = 0; gx < 2; gx++) {
      const cx = gx * cell + cell / 2;
      const cy = gy * cell + cell / 2;
      const r = 15;

      // Subtle brick seam
      ctx.strokeStyle = "rgba(0,0,0,0.10)";
      ctx.lineWidth = 2;
      ctx.strokeRect(gx * cell + 0.5, gy * cell + 0.5, cell - 1, cell - 1);

      // Lower crescent drop shadow
      ctx.beginPath();
      ctx.arc(cx + 1.5, cy + 2.8, r + 1.2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fill();

      // Main stud body
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = shade(baseHex, 16);
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = "rgba(0,0,0,0.20)";
      ctx.stroke();

      // Upper specular bevel
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2.2, Math.PI * 1.05, Math.PI * 1.95);
      ctx.strokeStyle = "rgba(255,255,255,0.34)";
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }

  return makeCanvasTexture(c);
}

export function createChevronTexture(bgHex = "#151822", arrowHex = "#f1f7ff") {
  const w = 128;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  // Track rails
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, 0, 8, h);
  ctx.fillRect(w - 8, 0, 8, h);

  // Two crisp forward chevron arrows per repeat tile
  for (let row = 0; row < 2; row++) {
    const oy = row * 128 + 26;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w / 2, oy);
    ctx.lineTo(w - 18, oy + 46);
    ctx.lineTo(w - 18, oy + 76);
    ctx.lineTo(w / 2, oy + 30);
    ctx.lineTo(18, oy + 76);
    ctx.lineTo(18, oy + 46);
    ctx.closePath();

    ctx.shadowColor = arrowHex;
    ctx.shadowBlur = 10;
    ctx.fillStyle = arrowHex;
    ctx.fill();
    ctx.restore();
  }

  return makeCanvasTexture(c);
}

export function createCommunityBillboardTexture() {
  const w = 768;
  const h = 384;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  // Matte dark board interior
  ctx.fillStyle = "#171a24";
  ctx.fillRect(0, 0, w, h);

  // Gloss top sheen
  const sheen = ctx.createLinearGradient(0, 0, 0, h * 0.45);
  sheen.addColorStop(0, "rgba(255,255,255,0.08)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(14, 14, w - 28, h * 0.45);

  ctx.strokeStyle = "#33394c";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  // Paint twin crimson gift icons flanking the top heading (no emojis)
  const drawGift = (gx, gy) => {
    ctx.save();
    ctx.fillStyle = "#f43f5e";
    ctx.fillRect(gx - 16, gy - 14, 32, 28);
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(gx - 4, gy - 14, 8, 28);
    ctx.fillRect(gx - 16, gy - 3, 32, 6);
    ctx.fillStyle = "#fff1f2";
    ctx.fillRect(gx - 18, gy - 18, 36, 7);
    ctx.restore();
  };
  drawGift(86, 86);
  drawGift(w - 86, 86);

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  ctx.font = "900 32px 'Cairo', 'Noto Sans Arabic', 'Noto Kufi Arabic', sans-serif";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#000000";
  ctx.fillStyle = "#ffffff";
  ctx.strokeText("انضم للمزرعة للحصول على 1.25x أموال!", w / 2, 88);
  ctx.fillText("انضم للمزرعة للحصول على 1.25x أموال!", w / 2, 88);

  ctx.font = "900 28px 'Cairo', 'Noto Sans Arabic', 'Noto Kufi Arabic', sans-serif";
  ctx.fillStyle = "#fde047";
  ctx.strokeText("اجمع بطاقات الأنمي النادرة وطوّر قاعدتك!", w / 2, 168);
  ctx.fillText("اجمع بطاقات الأنمي النادرة وطوّر قاعدتك!", w / 2, 168);

  // Progress bar capsule (113K / 250K)
  const bx = 94;
  const by = 248;
  const bw = w - 188;
  const bh = 60;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(bx, by, bw, bh);

  const fillW = Math.round(bw * 0.452);
  const barGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  barGrad.addColorStop(0, "#4ade80");
  barGrad.addColorStop(1, "#16a34a");
  ctx.fillStyle = barGrad;
  ctx.fillRect(bx + 3, by + 3, fillW, bh - 6);

  ctx.strokeStyle = "#090b10";
  ctx.lineWidth = 6;
  ctx.strokeRect(bx, by, bw, bh);

  ctx.direction = "ltr";
  ctx.font = "900 34px 'Cairo', 'Noto Sans Arabic', sans-serif";
  ctx.lineWidth = 7;
  ctx.strokeStyle = "#000000";
  ctx.fillStyle = "#ffffff";
  ctx.strokeText("113K / 250K", w / 2, by + bh / 2 + 2);
  ctx.fillText("113K / 250K", w / 2, by + bh / 2 + 2);

  return makeCanvasTexture(c);
}

export function createConveyorSignTexture() {
  const w = 512;
  const h = 144;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#24a148");
  grad.addColorStop(1, "#115e2a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#39ff6d";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  // Draw crisp painted gears flanking text
  const drawGear = (gx, gy, r) => {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.fillStyle = "#38bdf8";
    ctx.strokeStyle = "#082f49";
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -r - 5, 10, 10);
    }
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = "#166534";
    ctx.fill();
    ctx.restore();
  };
  drawGear(58, h / 2, 18);
  drawGear(w - 58, h / 2, 18);

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.font = "900 42px 'Cairo', 'Noto Sans Arabic', sans-serif";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#062e14";
  ctx.fillStyle = "#ffffff";
  ctx.strokeText("إعدادات الناقل", w / 2, h / 2 + 2);
  ctx.fillText("إعدادات الناقل", w / 2, h / 2 + 2);

  return makeCanvasTexture(c);
}

function drawEmblem(ctx, iconType, cx, cy, accentHex) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = "round";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#090b10";

  if (iconType === "tower") {
    ctx.fillStyle = "#a78bfa";
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(18, -10);
    ctx.lineTo(14, 24);
    ctx.lineTo(-14, 24);
    ctx.lineTo(-18, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-6, -4, 12, 16);
  } else if (iconType === "shield") {
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(22, -16);
    ctx.lineTo(18, 10);
    ctx.lineTo(0, 26);
    ctx.lineTo(-18, 10);
    ctx.lineTo(-22, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(-5, -12, 10, 22);
  } else if (iconType === "hammer") {
    ctx.rotate(-0.45);
    ctx.fillStyle = "#92400e";
    ctx.fillRect(-4, -4, 8, 30);
    ctx.strokeRect(-4, -4, 8, 30);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-20, -18, 40, 16);
    ctx.strokeRect(-20, -18, 40, 16);
  } else if (iconType === "cash") {
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(-24, -14, 48, 28);
    ctx.strokeRect(-24, -14, 48, 28);
    ctx.fillStyle = "#dcfce7";
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (iconType === "luck") {
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(7, -8);
    ctx.lineTo(26, -6);
    ctx.lineTo(11, 7);
    ctx.lineTo(16, 25);
    ctx.lineTo(0, 15);
    ctx.lineTo(-16, 25);
    ctx.lineTo(-11, 7);
    ctx.lineTo(-26, -6);
    ctx.lineTo(-7, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (iconType === "pack") {
    ctx.fillStyle = "#f97316";
    ctx.fillRect(-18, -22, 36, 44);
    ctx.strokeRect(-18, -22, 36, 44);
    ctx.fillStyle = "#fde047";
    ctx.fillRect(-10, -10, 20, 20);
  } else {
    // Arena crown/ring emblem
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.moveTo(-22, 16);
    ctx.lineTo(-24, -12);
    ctx.lineTo(-10, 2);
    ctx.lineTo(0, -18);
    ctx.lineTo(10, 2);
    ctx.lineTo(24, -12);
    ctx.lineTo(22, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function createFloatingSignTexture(title, subtitle, accentHex = "#4ade80", iconType = "luck") {
  const w = 512;
  const h = 230;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  ctx.clearRect(0, 0, w, h);

  if (iconType) {
    drawEmblem(ctx, iconType, w / 2, 42, accentHex);
  }

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  ctx.font = "900 44px 'Cairo', 'Noto Sans Arabic', sans-serif";
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#080b10";
  ctx.fillStyle = accentHex;
  ctx.strokeText(title, w / 2, 114);
  ctx.fillText(title, w / 2, 114);

  if (subtitle) {
    ctx.font = "800 28px 'Cairo', 'Noto Sans Arabic', sans-serif";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#080b10";
    ctx.fillStyle = "#ffffff";
    ctx.strokeText(subtitle, w / 2, 174);
    ctx.fillText(subtitle, w / 2, 174);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyTexture() {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, "#1266e8");
  grad.addColorStop(0.38, "#3aa3ff");
  grad.addColorStop(0.56, "#88dbff");
  grad.addColorStop(0.68, "#d4f2ff");
  grad.addColorStop(1.0, "#24bfff");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createStarterCardCanvas(card) {
  const w = 256;
  const h = 360;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");

  // Cosmic violet anime background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#1b0b3b");
  bg.addColorStop(0.5, "#3b0d75");
  bg.addColorStop(1, "#090716");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Lightning energy aura rings
  ctx.save();
  ctx.strokeStyle = "#c084fc";
  ctx.lineWidth = 4;
  ctx.shadowColor = "#a855f7";
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(w / 2, 165, 90, 0.2, Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.strokeStyle = "#38bdf8";
  ctx.arc(w / 2, 165, 72, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  ctx.restore();

  // Anime fighter silhouette (spiky hair, cloak, glowing eyes & katana slash)
  ctx.fillStyle = "#0c0a18";
  ctx.beginPath();
  ctx.moveTo(64, 290);
  ctx.lineTo(86, 174);
  ctx.lineTo(172, 174);
  ctx.lineTo(196, 290);
  ctx.closePath();
  ctx.fill();

  // Hair spikes & head silhouette
  ctx.fillStyle = "#16112b";
  ctx.beginPath();
  ctx.arc(128, 128, 34, 0, Math.PI * 2);
  ctx.fill();
  const spikes = [
    [94, 114, 72, 92, 108, 96],
    [108, 96, 106, 68, 124, 92],
    [124, 92, 138, 66, 144, 96],
    [144, 96, 176, 86, 158, 114],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of spikes) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing violet anime eyes
  ctx.fillStyle = "#e879f9";
  ctx.fillRect(110, 126, 12, 5);
  ctx.fillRect(134, 126, 12, 5);

  // Diagonal luminous blade slash
  ctx.save();
  ctx.strokeStyle = "#f0abfc";
  ctx.lineWidth = 7;
  ctx.shadowColor = "#d946ef";
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(46, 250);
  ctx.lineTo(208, 112);
  ctx.stroke();
  ctx.restore();

  // Neon card outer frame
  ctx.strokeStyle = "#22c55e";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // Top rarity ribbon
  ctx.fillStyle = "rgba(15, 10, 30, 0.88)";
  ctx.fillRect(14, 14, w - 28, 42);
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 22px 'Cairo', 'Noto Sans Arabic', sans-serif";
  ctx.fillStyle = "#fde047";
  ctx.fillText(card?.rarity || "نادر", w / 2, 35);

  // Bottom nameplate & stars
  ctx.fillStyle = "rgba(10, 8, 22, 0.90)";
  ctx.fillRect(12, h - 68, w - 24, 54);
  ctx.font = "900 24px 'Cairo', 'Noto Sans Arabic', sans-serif";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(card?.name || "ظل النينجا", w / 2, h - 42);

  return c;
}

export function createStarterCardTexture(card) {
  const c = createStarterCardCanvas(card);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createStarterCardArtDataUrl(card) {
  return createStarterCardCanvas(card).toDataURL("image/png");
}

export function createAvatarTextures() {
  // 1. Face texture (+Z front of Roblox head): warm skin + purple-tinted sunglasses + confident smile
  const fc = document.createElement("canvas");
  fc.width = 256;
  fc.height = 256;
  const fctx = fc.getContext("2d");
  fctx.fillStyle = "#f2c197";
  fctx.fillRect(0, 0, 256, 256);

  // Blush shading under eyes
  fctx.fillStyle = "rgba(217, 119, 87, 0.16)";
  fctx.fillRect(36, 138, 44, 18);
  fctx.fillRect(176, 138, 44, 18);

  // Eyebrows
  fctx.fillStyle = "#4b2c1a";
  fctx.fillRect(48, 72, 54, 10);
  fctx.fillRect(154, 72, 54, 10);

  // Sunglasses frame & bridge
  fctx.fillStyle = "#11131a";
  fctx.fillRect(34, 92, 84, 52);
  fctx.fillRect(138, 92, 84, 52);
  fctx.fillRect(114, 104, 28, 12);

  // Purple-magenta tinted lenses with glossy white reflection
  const drawLens = (lx, ly) => {
    const lg = fctx.createLinearGradient(lx, ly, lx + 72, ly + 40);
    lg.addColorStop(0, "#6d28d9");
    lg.addColorStop(0.55, "#4c1d95");
    lg.addColorStop(1, "#a855f7");
    fctx.fillStyle = lg;
    fctx.fillRect(lx, ly, 72, 40);
    fctx.fillStyle = "rgba(255,255,255,0.45)";
    fctx.beginPath();
    fctx.moveTo(lx + 8, ly + 4);
    fctx.lineTo(lx + 24, ly + 4);
    fctx.lineTo(lx + 10, ly + 34);
    fctx.lineTo(lx + 2, ly + 34);
    fctx.closePath();
    fctx.fill();
  };
  drawLens(40, 98);
  drawLens(144, 98);

  // Confident Roblox smirk
  fctx.strokeStyle = "#3b1d12";
  fctx.lineWidth = 7;
  fctx.lineCap = "round";
  fctx.beginPath();
  fctx.arc(128, 176, 30, 0.15 * Math.PI, 0.85 * Math.PI);
  fctx.stroke();

  const faceTex = new THREE.CanvasTexture(fc);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.needsUpdate = true;

  // 2. Torso front texture: black shirt + cyber wing print + glowing cyan shield badge
  const tc = document.createElement("canvas");
  tc.width = 256;
  tc.height = 256;
  const tctx = tc.getContext("2d");
  tctx.fillStyle = "#171920";
  tctx.fillRect(0, 0, 256, 256);

  // Subtle metallic fabric geometric chevrons on lower tee
  tctx.fillStyle = "rgba(255,255,255,0.06)";
  tctx.beginPath();
  tctx.moveTo(0, 256);
  tctx.lineTo(95, 118);
  tctx.lineTo(132, 256);
  tctx.closePath();
  tctx.fill();

  // Blue-cyan chest shield emblem on right chest
  tctx.fillStyle = "#38bdf8";
  tctx.strokeStyle = "#ffffff";
  tctx.lineWidth = 5;
  tctx.beginPath();
  tctx.moveTo(186, 46);
  tctx.lineTo(214, 56);
  tctx.lineTo(210, 90);
  tctx.lineTo(186, 108);
  tctx.lineTo(162, 90);
  tctx.lineTo(158, 56);
  tctx.closePath();
  tctx.fill();
  tctx.stroke();

  const torsoTex = new THREE.CanvasTexture(tc);
  torsoTex.colorSpace = THREE.SRGBColorSpace;
  torsoTex.needsUpdate = true;

  // 3. Shorts texture: crisp white athletic shorts with bright cyan bands
  const sc = document.createElement("canvas");
  sc.width = 128;
  sc.height = 128;
  const sctx = sc.getContext("2d");
  sctx.fillStyle = "#f1f5f9";
  sctx.fillRect(0, 0, 128, 128);
  sctx.fillStyle = "#22d3ee";
  sctx.fillRect(0, 88, 128, 16);
  sctx.fillRect(0, 0, 14, 128);
  sctx.fillRect(114, 0, 14, 128);

  const shortsTex = new THREE.CanvasTexture(sc);
  shortsTex.colorSpace = THREE.SRGBColorSpace;
  shortsTex.needsUpdate = true;

  return { faceTex, torsoTex, shortsTex };
}
