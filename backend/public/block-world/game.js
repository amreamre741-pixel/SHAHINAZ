(() => {
  "use strict";

  const { World, GROUND_TOP_Y, BLOCKS } = window.BW_WORLD;
  const { Renderer } = window.BW_RENDERER;

  const EYE_HEIGHT = 1.62;
  const PLAYER_RADIUS = 0.28;
  const PLAYER_HEIGHT = 1.8;
  const WALK_SPEED = 5.4;
  const SPRINT_SPEED = 8.4;
  const GRAVITY = -24.0;
  const JUMP_VEL = 8.2;

  const SPAWN = {
    x: 0.5,
    y: GROUND_TOP_Y,
    z: 0.5,
    yaw: 0.44,
    pitch: -0.22,
  };

  const dom = {
    canvas: document.getElementById("gl-canvas"),
    coords: document.getElementById("hud-coords"),
    btnReset: document.getElementById("btn-reset-pos"),
    joystickZone: document.getElementById("joystick-zone"),
    joystickKnob: document.getElementById("joystick-knob"),
    btnJump: document.getElementById("btn-jump"),
    desktopHint: document.getElementById("desktop-hint"),
    btnCloseHint: document.getElementById("btn-close-hint"),
  };

  const world = new World();
  let renderer = null;
  let ready = false;
  let lastCoordsKey = "";

  const player = {
    x: SPAWN.x,
    y: SPAWN.y,
    z: SPAWN.z,
    vy: 0,
    yaw: SPAWN.yaw,
    pitch: SPAWN.pitch,
    onGround: false,
    walkPhase: 0,
  };

  const input = {
    keys: new Set(),
    joyX: 0,
    joyY: 0,
    joyActive: false,
    sprintTouch: false,
    jumpTouch: false,
    draggingMouse: false,
    lastMouseX: 0,
    lastMouseY: 0,
  };

  function isSolidAt(wx, wy, wz) {
    return world.getBlock(wx, wy, wz) !== BLOCKS.AIR;
  }

  function collidesAt(nx, ny, nz) {
    const minX = Math.floor(nx - PLAYER_RADIUS);
    const maxX = Math.floor(nx + PLAYER_RADIUS);
    const minY = Math.floor(ny + 0.001);
    const maxY = Math.floor(ny + PLAYER_HEIGHT - 0.001);
    const minZ = Math.floor(nz - PLAYER_RADIUS);
    const maxZ = Math.floor(nz + PLAYER_RADIUS);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (isSolidAt(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  function stepPhysics(dt) {
    let moveRight = 0;
    let moveFwd = 0;
    let sprinting = input.keys.has("ShiftLeft") || input.keys.has("ShiftRight") || input.sprintTouch;

    if (input.keys.has("KeyW") || input.keys.has("ArrowUp")) moveFwd += 1;
    if (input.keys.has("KeyS") || input.keys.has("ArrowDown")) moveFwd -= 1;
    if (input.keys.has("KeyD") || input.keys.has("ArrowRight")) moveRight += 1;
    if (input.keys.has("KeyA") || input.keys.has("ArrowLeft")) moveRight -= 1;

    if (input.joyActive) {
      moveRight += input.joyX;
      moveFwd -= input.joyY;
    }

    const len = Math.hypot(moveRight, moveFwd);
    if (len > 1) {
      moveRight /= len;
      moveFwd /= len;
    }

    const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);

    // Forward vector on XZ = (sinY, -cosY), Right vector = (cosY, sinY)
    const vx = (sinY * moveFwd + cosY * moveRight) * speed;
    const vz = (-cosY * moveFwd + sinY * moveRight) * speed;

    if (len > 0.06 && player.onGround) {
      player.walkPhase += dt * (sprinting ? 13.5 : 9.5);
    }

    // Horizontal collision axis by axis
    if (!collidesAt(player.x + vx * dt, player.y, player.z)) {
      player.x += vx * dt;
    }
    if (!collidesAt(player.x, player.y, player.z + vz * dt)) {
      player.z += vz * dt;
    }

    // Jump & gravity
    if ((input.keys.has("Space") || input.jumpTouch) && player.onGround) {
      player.vy = JUMP_VEL;
      player.onGround = false;
    }

    player.vy = Math.max(-40, player.vy + GRAVITY * dt);
    const nextY = player.y + player.vy * dt;

    if (!collidesAt(player.x, nextY, player.z)) {
      player.y = nextY;
      player.onGround = false;
    } else {
      if (player.vy < 0) {
        player.y = Math.floor(player.y + 0.001);
        player.onGround = true;
      }
      player.vy = 0;
    }

    if (player.y < -10) {
      resetPlayer();
    }
  }

  function resetPlayer() {
    player.x = SPAWN.x;
    player.y = SPAWN.y;
    player.z = SPAWN.z;
    player.vy = 0;
    player.yaw = SPAWN.yaw;
    player.pitch = SPAWN.pitch;
    player.onGround = true;
    world.updateAround(player.x, player.z, 6, renderer?.gl || null);
    syncCoordsHud();
  }

  function syncCoordsHud() {
    if (!dom.coords) return;
    const ix = Math.floor(player.x);
    const iy = Math.floor(player.y);
    const iz = Math.floor(player.z);
    const key = `${ix},${iy},${iz}`;
    if (key !== lastCoordsKey) {
      lastCoordsKey = key;
      dom.coords.textContent = `X: ${ix} | Y: ${iy} | Z: ${iz}`;
    }
  }

  function getForwardVector() {
    const cp = Math.cos(player.pitch);
    return [
      Math.sin(player.yaw) * cp,
      Math.sin(player.pitch),
      -Math.cos(player.yaw) * cp,
    ];
  }

  function setupControls() {
    window.addEventListener("keydown", (e) => {
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
      input.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => {
      input.keys.delete(e.code);
    });
    window.addEventListener("blur", () => {
      input.keys.clear();
      input.jumpTouch = false;
      input.joyActive = false;
      input.joyX = 0;
      input.joyY = 0;
      if (dom.joystickKnob) dom.joystickKnob.style.transform = "translate3d(0,0,0)";
    });

    // Desktop mouse look (pointer lock + fallback click-drag)
    dom.canvas.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      input.draggingMouse = true;
      input.lastMouseX = e.clientX;
      input.lastMouseY = e.clientY;
      if (!document.pointerLockElement && dom.canvas.requestPointerLock && window.matchMedia("(pointer: fine)").matches) {
        try {
          const pr = dom.canvas.requestPointerLock();
          if (pr && typeof pr.catch === "function") pr.catch(() => {});
        } catch {}
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === dom.canvas) {
        player.yaw += e.movementX * 0.0028;
        player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - e.movementY * 0.0028));
      } else if (input.draggingMouse) {
        const dx = e.clientX - input.lastMouseX;
        const dy = e.clientY - input.lastMouseY;
        input.lastMouseX = e.clientX;
        input.lastMouseY = e.clientY;
        player.yaw += dx * 0.0042;
        player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - dy * 0.0042));
      }
    });

    window.addEventListener("mouseup", () => {
      input.draggingMouse = false;
    });

    // Multi-touch Mobile Controls: Joystick, Jump, Camera Drag Look
    let joyTouchId = null;
    let joyCenterX = 0;
    let joyCenterY = 0;
    const joyMaxRadius = 42;

    if (dom.joystickZone) {
      dom.joystickZone.addEventListener("touchstart", (e) => {
        e.preventDefault();
        if (joyTouchId !== null) return;
        const t = e.changedTouches[0];
        joyTouchId = t.identifier;
        const rect = dom.joystickZone.getBoundingClientRect();
        joyCenterX = rect.left + rect.width / 2;
        joyCenterY = rect.top + rect.height / 2;
        updateJoystick(t.clientX, t.clientY);
      }, { passive: false });

      dom.joystickZone.addEventListener("touchmove", (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === joyTouchId) {
            updateJoystick(t.clientX, t.clientY);
          }
        }
      }, { passive: false });

      const endJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === joyTouchId) {
            joyTouchId = null;
            input.joyActive = false;
            input.joyX = 0;
            input.joyY = 0;
            input.sprintTouch = false;
            if (dom.joystickKnob) dom.joystickKnob.style.transform = "translate3d(0,0,0)";
          }
        }
      };
      dom.joystickZone.addEventListener("touchend", endJoy);
      dom.joystickZone.addEventListener("touchcancel", endJoy);
    }

    function updateJoystick(cx, cy) {
      let dx = cx - joyCenterX;
      let dy = cy - joyCenterY;
      const dist = Math.hypot(dx, dy);
      if (dist > joyMaxRadius) {
        dx = (dx / dist) * joyMaxRadius;
        dy = (dy / dist) * joyMaxRadius;
      }
      input.joyActive = true;
      input.joyX = dx / joyMaxRadius;
      input.joyY = dy / joyMaxRadius;
      input.sprintTouch = dist > joyMaxRadius * 0.78;
      if (dom.joystickKnob) {
        dom.joystickKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      }
    }

    if (dom.btnJump) {
      const startJump = (e) => {
        e.preventDefault();
        e.stopPropagation();
        input.jumpTouch = true;
        dom.btnJump.classList.add("active");
      };
      const endJump = () => {
        input.jumpTouch = false;
        dom.btnJump.classList.remove("active");
      };
      dom.btnJump.addEventListener("touchstart", startJump, { passive: false });
      dom.btnJump.addEventListener("touchend", endJump);
      dom.btnJump.addEventListener("touchcancel", endJump);
      dom.btnJump.addEventListener("mousedown", startJump);
      window.addEventListener("mouseup", endJump);
    }

    // Touch camera look anywhere on gl-canvas
    let lookTouchId = null;
    let lookLastX = 0;
    let lookLastY = 0;

    dom.canvas.addEventListener("touchstart", (e) => {
      for (const t of e.changedTouches) {
        if (lookTouchId === null && t.identifier !== joyTouchId) {
          lookTouchId = t.identifier;
          lookLastX = t.clientX;
          lookLastY = t.clientY;
        }
      }
    }, { passive: false });

    dom.canvas.addEventListener("touchmove", (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lookLastX;
          const dy = t.clientY - lookLastY;
          lookLastX = t.clientX;
          lookLastY = t.clientY;
          player.yaw += dx * 0.0048;
          player.pitch = Math.max(-1.48, Math.min(1.48, player.pitch - dy * 0.0048));
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) lookTouchId = null;
      }
    };
    dom.canvas.addEventListener("touchend", endLook);
    dom.canvas.addEventListener("touchcancel", endLook);

    if (dom.btnReset) dom.btnReset.onclick = resetPlayer;
    if (dom.btnCloseHint && dom.desktopHint) {
      dom.btnCloseHint.onclick = () => dom.desktopHint.classList.add("hidden");
    }
  }

  let prevTs = performance.now();
  function renderStep(ts) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
    prevTs = ts;

    stepPhysics(dt);
    world.updateAround(player.x, player.z, 6, renderer.gl);

    const bobOffset = player.onGround ? Math.sin(player.walkPhase) * 0.045 : 0;
    const eyePos = [player.x, player.y + EYE_HEIGHT + bobOffset, player.z];
    const fwd = getForwardVector();
    const hit = world.raycast(eyePos[0], eyePos[1], eyePos[2], fwd[0], fwd[1], fwd[2], 9.0);

    renderer.render(world, { pos: eyePos, fwd }, hit, ts / 1000);
    syncCoordsHud();
  }

  function loop(ts) {
    renderStep(ts);
    requestAnimationFrame(loop);
  }

  function init() {
    renderer = new Renderer(dom.canvas);
    world.updateAround(player.x, player.z, 6, renderer.gl);
    setupControls();
    syncCoordsHud();
    renderStep(performance.now());
    ready = true;
    requestAnimationFrame(loop);
  }

  window.BW = {
    isReady: () => ready,
    getState: () => ({ x: player.x, y: player.y, z: player.z, yaw: player.yaw, pitch: player.pitch, onGround: player.onGround }),
    getCamera: () => ({ x: player.x, y: player.y + EYE_HEIGHT, z: player.z, yaw: player.yaw, pitch: player.pitch }),
    setCamera: ({ x, y, z, yaw, pitch } = {}) => {
      if (typeof x === "number") player.x = x;
      if (typeof y === "number") player.y = y;
      if (typeof z === "number") player.z = z;
      if (typeof yaw === "number") player.yaw = yaw;
      if (typeof pitch === "number") player.pitch = pitch;
      world.updateAround(player.x, player.z, 6, renderer.gl);
      renderStep(performance.now());
    },
    moveTest: (fwdBlocks = 0, jumpVel = 0) => {
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      player.x += sinY * fwdBlocks;
      player.z -= cosY * fwdBlocks;
      if (jumpVel > 0) {
        player.vy = jumpVel;
        player.y += 1.1;
        player.onGround = false;
      }
      world.updateAround(player.x, player.z, 6, renderer.gl);
      renderStep(performance.now());
    },
    getChunkCount: () => world.chunks.size,
    getGlError: () => (renderer ? renderer.gl.getError() : -1),
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
