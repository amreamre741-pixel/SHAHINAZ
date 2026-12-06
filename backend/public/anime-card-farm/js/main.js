import * as THREE from "../vendor/three.module.min.js";
import { loadSave, saveState, resetSave } from "./storage.js";
import { createAvatarTextures } from "./textures.js";
import { createAvatar } from "./avatar.js";
import { buildWorld } from "./world.js";
import { createControls } from "./controls.js";
import { createUI } from "./ui.js";

const canvas = document.getElementById("game-canvas");
const joystickZone = document.getElementById("joystick-zone");
const joystickKnob = document.getElementById("joystick-knob");
const jumpBtn = document.getElementById("btn-jump");

const { state: initialState, offlineSec } = loadSave();
let state = initialState;

// Renderer setup optimized for mobile landscape
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

function applySettings(settings) {
  const maxDpr = settings.highQuality ? 2 : 1.25;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.shadowMap.enabled = Boolean(settings.shadows);
}
applySettings(state.settings);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x8cd5ff, 0.0028);

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 480);

function onResize() {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
onResize();
window.addEventListener("resize", onResize);

// Bright outdoor Roblox sunlight & sky ambient
const hemiLight = new THREE.HemisphereLight(0xc2e9ff, 0x457336, 0.95);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.32);
sunLight.position.set(28, 48, 28);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 5;
sunLight.shadow.camera.far = 140;
const sc = 42;
sunLight.shadow.camera.left = -sc;
sunLight.shadow.camera.right = sc;
sunLight.shadow.camera.top = sc;
sunLight.shadow.camera.bottom = -sc;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// World & Avatar
const world = buildWorld(scene);
world.setConveyorTier(state.conveyorTier);

const avatar = createAvatar(createAvatarTextures());
scene.add(avatar.group);

const player = {
  x: world.teleports.base.x,
  y: world.teleports.base.y,
  z: world.teleports.base.z,
  vy: 0,
  yaw: world.teleports.base.playerYaw,
  grounded: true,
  coyoteTimer: 0,
  radius: 0.44,
  height: 2.2,
};

const camCtrl = {
  yaw: world.teleports.base.camYaw,
  pitch: world.teleports.base.camPitch,
  dist: 10.2,
};

function teleport(targetKey) {
  const dest = world.teleports[targetKey] || world.teleports.base;
  player.x = dest.x;
  player.y = dest.y;
  player.z = dest.z;
  player.vy = 0;
  player.yaw = dest.playerYaw;
  player.grounded = true;
  camCtrl.yaw = dest.camYaw;
  camCtrl.pitch = dest.camPitch;
  camCtrl.dist = 10.2;

  const labels = {
    base: "تم الانتقال إلى القاعدة",
    arena: "تم الانتقال إلى الساحة",
    sell: "تم الانتقال إلى منصة البيع",
  };
  ui.showToast(labels[targetKey] || "تم الانتقال");
}

const ui = createUI({
  getState: () => state,
  onTeleport: teleport,
  onSave: () => saveState(state),
  onResetSave: () => {
    state = resetSave();
    world.setConveyorTier(state.conveyorTier);
    ui.renderHotbar(state);
    ui.syncHud(state);
  },
  onSetConveyorTier: (tier) => {
    world.setConveyorTier(tier);
  },
  onApplySettings: applySettings,
});

ui.renderHotbar(state);
ui.syncHud(state);

if (offlineSec > 60) {
  const hrs = Math.floor(offlineSec / 3600);
  const mins = Math.floor((offlineSec % 3600) / 60);
  ui.showToast(`أهلاً بعودتك! مدة الغياب: ${hrs}س ${mins}د`);
}

// Controls
const controls = createControls({
  canvas,
  joystickZone,
  joystickKnob,
  jumpBtn,
});

// Fullscreen & Landscape Lock helpers
async function requestLandscapeFullscreen() {
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock("landscape");
    }
  } catch {
    // Some mobile browsers ignore orientation.lock outside standalone PWA
  }
}

document.getElementById("btn-fullscreen")?.addEventListener("click", requestLandscapeFullscreen);
document.getElementById("btn-rotate-fullscreen")?.addEventListener("click", requestLandscapeFullscreen);
document.getElementById("btn-cam-reset")?.addEventListener("click", () => {
  camCtrl.yaw = 0.16;
  camCtrl.pitch = 0.24;
  camCtrl.dist = 10.2;
  ui.showToast("تمت إعادة ضبط الكاميرا");
});

// AABB collision check against world monuments/pedestals
function collidesWithWorld(cx, cy, cz) {
  const r = player.radius;
  const pMinX = cx - r;
  const pMaxX = cx + r;
  const pMinY = cy + 0.35; // allow low curbed steps
  const pMaxY = cy + player.height;
  const pMinZ = cz - r;
  const pMaxZ = cz + r;

  for (let i = 0; i < world.colliders.length; i++) {
    const b = world.colliders[i];
    if (
      pMaxX > b.minX &&
      pMinX < b.maxX &&
      pMaxY > b.minY &&
      pMinY < b.maxY &&
      pMaxZ > b.minZ &&
      pMinZ < b.maxZ
    ) {
      return true;
    }
  }
  return false;
}

const padCooldowns = new Map();
const MOVE_SPEED = 11.4;
const GRAVITY = -32.0;
const JUMP_VELOCITY = 13.4;

function stepSimulation(dt, elapsed) {
  const inp = controls.getInput();

  camCtrl.yaw += inp.yawDelta;
  camCtrl.pitch = THREE.MathUtils.clamp(camCtrl.pitch + inp.pitchDelta, -0.08, 0.96);
  camCtrl.dist = THREE.MathUtils.clamp(camCtrl.dist + inp.zoomDelta, 6.2, 17.5);

  // Camera-relative horizontal movement vector
  const sinY = Math.sin(camCtrl.yaw);
  const cosY = Math.cos(camCtrl.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  const forwardInput = -inp.moveZ;
  const moveWorldX = rightX * inp.moveX + fwdX * forwardInput;
  const moveWorldZ = rightZ * inp.moveX + fwdZ * forwardInput;
  const speedMag = Math.min(1, Math.hypot(moveWorldX, moveWorldZ));

  if (speedMag > 0.04) {
    const stepX = moveWorldX * MOVE_SPEED * dt;
    const stepZ = moveWorldZ * MOVE_SPEED * dt;

    const tryX = THREE.MathUtils.clamp(player.x + stepX, -82, 82);
    if (!collidesWithWorld(tryX, player.y, player.z)) {
      player.x = tryX;
    }

    const tryZ = THREE.MathUtils.clamp(player.z + stepZ, -96, 68);
    if (!collidesWithWorld(player.x, player.y, tryZ)) {
      player.z = tryZ;
    }

    // Smoothly turn Roblox avatar (+Z local front) toward velocity direction
    const targetYaw = Math.atan2(moveWorldX, moveWorldZ);
    let diff = targetYaw - player.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.yaw += diff * Math.min(1, dt * 14);
  }

  // Jump with short coyote buffer
  if (player.grounded) {
    player.coyoteTimer = 0.1;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
  }

  if (inp.jumpJustPressed && player.coyoteTimer > 0) {
    player.vy = JUMP_VELOCITY;
    player.grounded = false;
    player.coyoteTimer = 0;
  }

  player.vy = Math.max(-42, player.vy + GRAVITY * dt);
  player.y += player.vy * dt;

  const groundY = world.getGroundHeight(player.x, player.z);
  if (player.y <= groundY) {
    player.y = groundY;
    player.vy = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }

  avatar.group.position.set(player.x, player.y, player.z);
  avatar.group.rotation.y = player.yaw;
  avatar.update(dt, speedMag, player.grounded);

  // Check interactive floor pads
  for (const pad of world.pads) {
    if (
      Math.abs(player.x - pad.x) <= pad.halfW &&
      Math.abs(player.z - pad.z) <= pad.halfD &&
      Math.abs(player.y - world.getGroundHeight(pad.x, pad.z)) < 0.7
    ) {
      const lastHit = padCooldowns.get(pad.id) || -99;
      if (elapsed - lastHit > 3.2) {
        padCooldowns.set(pad.id, elapsed);
        ui.showToast(pad.message);
      }
    }
  }

  world.updateWorld(dt, elapsed);
}

function updateCamera(dt) {
  const targetY = player.y + 1.65;
  const horiz = Math.cos(camCtrl.pitch) * camCtrl.dist;
  const camX = player.x + Math.sin(camCtrl.yaw) * horiz;
  const camZ = player.z + Math.cos(camCtrl.yaw) * horiz;
  const groundUnderCam = world.getGroundHeight(camX, camZ);
  const camY = Math.max(groundUnderCam + 0.65, targetY + Math.sin(camCtrl.pitch) * camCtrl.dist);

  const smooth = Math.min(1, dt * 16);
  camera.position.lerp(new THREE.Vector3(camX, camY, camZ), smooth);
  camera.lookAt(player.x, targetY, player.z);
}

// Initial immediate sync so frame 1 is ready immediately
let ready = false;
let prevTime = performance.now();
let elapsedSec = 0;
let autoSaveAccum = 0;
let timerAccum = 0;

function renderFrame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
  prevTime = now;
  elapsedSec += dt;
  autoSaveAccum += dt;
  timerAccum += dt;

  stepSimulation(dt, elapsedSec);
  updateCamera(dt);

  if (timerAccum >= 1) {
    const whole = Math.floor(timerAccum);
    timerAccum -= whole;
    state.playtimeSec += whole;
    if (!state.giftReady) {
      state.giftCooldownSec = Math.max(0, state.giftCooldownSec - whole);
      if (state.giftCooldownSec === 0) {
        state.giftReady = true;
      }
    }
    ui.syncHud(state);
  }

  if (autoSaveAccum >= 5) {
    autoSaveAccum = 0;
    saveState(state);
  }

  renderer.render(scene, camera);
}

function loop(now) {
  renderFrame(now);
  requestAnimationFrame(loop);
}

// Force synchronous first render for immediate readiness
updateCamera(1);
renderer.render(scene, camera);
ready = true;
requestAnimationFrame(loop);

// Save reliably on mobile tab switch or hide
window.addEventListener("pagehide", () => saveState(state));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    saveState(state);
  }
});

// Debug & Automated Mobile Verification Handle
window.ACF = {
  isReady: () => ready,
  getState: () => ({
    x: player.x,
    y: player.y,
    z: player.z,
    yaw: player.yaw,
    grounded: player.grounded,
    camYaw: camCtrl.yaw,
    camPitch: camCtrl.pitch,
    camDist: camCtrl.dist,
    save: { ...state },
  }),
  teleport: (target) => {
    teleport(target);
    updateCamera(1);
    renderer.render(scene, camera);
  },
  walkSim: (moveX = 0, moveZ = 0, steps = 25, dt = 0.04) => {
    controls.setVirtualInput({ moveX, moveZ });
    for (let i = 0; i < steps; i++) {
      elapsedSec += dt;
      stepSimulation(dt, elapsedSec);
    }
    controls.setVirtualInput(null);
    updateCamera(1);
    renderer.render(scene, camera);
    return { x: player.x, y: player.y, z: player.z, grounded: player.grounded };
  },
  jumpSim: () => {
    controls.setVirtualInput({ jump: true });
    stepSimulation(0.016, elapsedSec + 0.016);
    controls.setVirtualInput(null);
    updateCamera(1);
    renderer.render(scene, camera);
    return { y: player.y, vy: player.vy, grounded: player.grounded };
  },
  setCamera: (yaw, pitch, dist) => {
    if (typeof yaw === "number") camCtrl.yaw = yaw;
    if (typeof pitch === "number") camCtrl.pitch = pitch;
    if (typeof dist === "number") camCtrl.dist = dist;
    updateCamera(1);
    renderer.render(scene, camera);
  },
  setConveyorTier: (tier) => {
    state.conveyorTier = tier;
    world.setConveyorTier(tier);
    saveState(state);
    renderer.render(scene, camera);
  },
  getHudBoxes: () => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
    };
    return {
      vw: window.innerWidth,
      vh: window.innerHeight,
      topNav: pick("#top-nav"),
      sideMenu: pick("#side-menu"),
      joystick: pick("#joystick-zone"),
      cashBadge: pick("#cash-badge"),
      hotbar: pick("#hotbar"),
      jumpBtn: pick("#btn-jump"),
      giftTimer: pick("#gift-timer-btn"),
      statsPanel: pick("#stats-panel"),
    };
  },
  getGlError: () => {
    const gl = renderer.getContext();
    return gl ? gl.getError() : -1;
  },
};
