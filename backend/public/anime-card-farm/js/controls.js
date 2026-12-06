export function createControls({ canvas, joystickZone, joystickKnob, jumpBtn }) {
  const MAX_RADIUS = 34;
  const DEADZONE = 0.08;

  let joyTouchId = null;
  let camTouchId = null;
  let lastCamX = 0;
  let lastCamY = 0;
  let pinchDist = null;

  let joyX = 0;
  let joyZ = 0;
  let yawDelta = 0;
  let pitchDelta = 0;
  let zoomDelta = 0;
  let jumpPressed = false;
  let jumpJustPressed = false;
  let mouseDragging = false;

  const keys = new Set();
  const virtualInput = {
    active: false,
    moveX: 0,
    moveZ: 0,
    jump: false,
  };

  function updateJoystickFromPoint(clientX, clientY) {
    const rect = joystickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(MAX_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;

    joystickKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

    const norm = clamped / MAX_RADIUS;
    if (norm < DEADZONE) {
      joyX = 0;
      joyZ = 0;
    } else {
      joyX = kx / MAX_RADIUS;
      joyZ = ky / MAX_RADIUS;
    }
  }

  function resetJoystick() {
    joyTouchId = null;
    joyX = 0;
    joyZ = 0;
    joystickKnob.style.transform = "translate(0px, 0px)";
  }

  // Left thumbstick touch handling
  joystickZone.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      if (joyTouchId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      joyTouchId = t.identifier;
      updateJoystickFromPoint(t.clientX, t.clientY);
    },
    { passive: false }
  );

  // Canvas touch camera orbit & two-finger pinch zoom
  canvas.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        const a = e.touches[0];
        const b = e.touches[1];
        pinchDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        camTouchId = null;
        return;
      }
      for (const t of e.changedTouches) {
        if (camTouchId === null && t.identifier !== joyTouchId) {
          camTouchId = t.identifier;
          lastCamX = t.clientX;
          lastCamY = t.clientY;
          break;
        }
      }
    },
    { passive: false }
  );

  window.addEventListener(
    "touchmove",
    (e) => {
      let handled = false;
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          updateJoystickFromPoint(t.clientX, t.clientY);
          handled = true;
        } else if (t.identifier === camTouchId && e.touches.length < 2) {
          const dx = t.clientX - lastCamX;
          const dy = t.clientY - lastCamY;
          lastCamX = t.clientX;
          lastCamY = t.clientY;
          yawDelta -= dx * 0.0062;
          pitchDelta += dy * 0.0046;
          handled = true;
        }
      }

      if (e.touches.length === 2 && pinchDist !== null) {
        const a = e.touches[0];
        const b = e.touches[1];
        const curDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        zoomDelta -= (curDist - pinchDist) * 0.025;
        pinchDist = curDist;
        handled = true;
      }

      if (handled) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  const onTouchEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        resetJoystick();
      }
      if (t.identifier === camTouchId) {
        camTouchId = null;
      }
    }
    if (e.touches.length < 2) {
      pinchDist = null;
    }
  };
  window.addEventListener("touchend", onTouchEnd);
  window.addEventListener("touchcancel", onTouchEnd);

  // Jump button (instant response)
  const pressJump = (e) => {
    e.preventDefault();
    if (!jumpPressed) {
      jumpJustPressed = true;
    }
    jumpPressed = true;
    jumpBtn.classList.add("is-pressed");
  };
  const releaseJump = () => {
    jumpPressed = false;
    jumpBtn.classList.remove("is-pressed");
  };
  jumpBtn.addEventListener("touchstart", pressJump, { passive: false });
  jumpBtn.addEventListener("touchend", releaseJump);
  jumpBtn.addEventListener("touchcancel", releaseJump);
  jumpBtn.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") pressJump(e);
  });
  jumpBtn.addEventListener("pointerup", releaseJump);
  jumpBtn.addEventListener("pointercancel", releaseJump);

  // Mouse drag & wheel camera fallback for desktop verification
  canvas.addEventListener("mousedown", (e) => {
    mouseDragging = true;
    lastCamX = e.clientX;
    lastCamY = e.clientY;
  });
  window.addEventListener("mousemove", (e) => {
    if (!mouseDragging) return;
    const dx = e.clientX - lastCamX;
    const dy = e.clientY - lastCamY;
    lastCamX = e.clientX;
    lastCamY = e.clientY;
    yawDelta -= dx * 0.0055;
    pitchDelta += dy * 0.0042;
  });
  window.addEventListener("mouseup", () => {
    mouseDragging = false;
  });
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoomDelta += e.deltaY * 0.005;
    },
    { passive: false }
  );

  // Silent keyboard fallback for automated / emulator testing
  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
    if (e.code === "Space") {
      if (!jumpPressed) jumpJustPressed = true;
      jumpPressed = true;
    }
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    if (e.code === "Space") {
      jumpPressed = false;
    }
  });

  function setVirtualInput(partial) {
    if (!partial) {
      virtualInput.active = false;
      virtualInput.moveX = 0;
      virtualInput.moveZ = 0;
      virtualInput.jump = false;
      jumpPressed = false;
      return;
    }
    virtualInput.active = true;
    if (typeof partial.moveX === "number") virtualInput.moveX = partial.moveX;
    if (typeof partial.moveZ === "number") virtualInput.moveZ = partial.moveZ;
    if (partial.jump) {
      virtualInput.jump = true;
      jumpJustPressed = true;
      jumpPressed = true;
    }
  }

  function getInput() {
    let moveX = joyX;
    let moveZ = joyZ;

    if (keys.has("KeyD") || keys.has("ArrowRight")) moveX += 1;
    if (keys.has("KeyA") || keys.has("ArrowLeft")) moveX -= 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) moveZ += 1;
    if (keys.has("KeyW") || keys.has("ArrowUp")) moveZ -= 1;

    if (virtualInput.active) {
      moveX = virtualInput.moveX;
      moveZ = virtualInput.moveZ;
    }

    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      moveX /= mag;
      moveZ /= mag;
    }

    const out = {
      moveX,
      moveZ,
      jumpPressed,
      jumpJustPressed,
      yawDelta,
      pitchDelta,
      zoomDelta,
    };

    yawDelta = 0;
    pitchDelta = 0;
    zoomDelta = 0;
    jumpJustPressed = false;
    virtualInput.jump = false;

    return out;
  }

  return { getInput, setVirtualInput };
}
