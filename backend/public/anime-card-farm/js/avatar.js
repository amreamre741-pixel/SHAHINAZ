import * as THREE from "../vendor/three.module.min.js";

function makeShadowDiscTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, "rgba(0,0,0,0.48)");
  g.addColorStop(0.65, "rgba(0,0,0,0.22)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

export function createAvatar({ faceTex, torsoTex, shortsTex }) {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf2c197,
    roughness: 0.65,
    metalness: 0.04,
  });
  const blackTeeMat = new THREE.MeshStandardMaterial({
    color: 0x171920,
    roughness: 0.72,
    metalness: 0.05,
  });
  const torsoFrontMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    roughness: 0.68,
    metalness: 0.05,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.55,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    map: shortsTex,
    roughness: 0.58,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x3b2214,
    roughness: 0.68,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.52,
  });

  // Soft ground shadow disc (feet sit cleanly at y = 0)
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: makeShadowDiscTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  group.add(shadowDisc);

  // Body pivot centered at hip height (y = 1.05, leg height = 1.05)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 1.05;
  group.add(bodyPivot);

  // Torso (local front is +Z, BoxGeometry face index 4)
  const torsoMats = [
    blackTeeMat,
    blackTeeMat,
    blackTeeMat,
    blackTeeMat,
    torsoFrontMat,
    blackTeeMat,
  ];
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.08, 0.52), torsoMats);
  torsoMesh.position.y = 0.54;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyPivot.add(torsoMesh);

  // Head pivot
  const headPivot = new THREE.Group();
  headPivot.position.y = 1.1;
  bodyPivot.add(headPivot);

  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.68, 0.68), headMats);
  headMesh.position.y = 0.34;
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Layered Roblox blocky brown hair
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.74), hairMat);
  hairTop.position.set(0, 0.64, -0.02);
  hairTop.castShadow = true;
  headPivot.add(hairTop);

  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.42, 0.16), hairMat);
  hairBack.position.set(0, 0.44, -0.32);
  hairBack.castShadow = true;
  headPivot.add(hairBack);

  const hairLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.48), hairMat);
  hairLeft.position.set(-0.34, 0.48, -0.06);
  headPivot.add(hairLeft);

  const hairRight = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.48), hairMat);
  hairRight.position.set(0.34, 0.48, -0.06);
  headPivot.add(hairRight);

  const hairBang = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.14), hairMat);
  hairBang.position.set(0.04, 0.57, 0.32);
  hairBang.rotation.z = -0.08;
  headPivot.add(hairBang);

  // Helper for arms (shoulder pivot at top)
  const buildArm = (xPos) => {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 1.0, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.42), blackTeeMat);
    sleeve.position.y = -0.21;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.07, 0.43), whiteTrimMat);
    cuff.position.y = -0.4;
    pivot.add(cuff);

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.56, 0.38), skinMat);
    forearm.position.y = -0.68;
    forearm.castShadow = true;
    pivot.add(forearm);

    bodyPivot.add(pivot);
    return pivot;
  };

  const leftArmPivot = buildArm(-0.68);
  const rightArmPivot = buildArm(0.68);

  // Helper for legs (hip pivot at y = 1.05 down to y = 0)
  const buildLeg = (xPos) => {
    const pivot = new THREE.Group();
    pivot.position.set(xPos, 1.05, 0);

    const shortTop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.48), shortsMat);
    shortTop.position.y = -0.26;
    shortTop.castShadow = true;
    pivot.add(shortTop);

    const lowerLeg = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.53, 0.42), skinMat);
    lowerLeg.position.y = -0.785;
    lowerLeg.castShadow = true;
    pivot.add(lowerLeg);

    group.add(pivot);
    return pivot;
  };

  const leftLegPivot = buildLeg(-0.24);
  const rightLegPivot = buildLeg(0.24);

  let walkClock = 0;

  function update(dt, speedRatio, isGrounded) {
    if (!isGrounded) {
      // Mid-air Roblox jump pose
      leftArmPivot.rotation.x = THREE.MathUtils.lerp(leftArmPivot.rotation.x, -2.15, Math.min(1, dt * 12));
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(rightArmPivot.rotation.x, -2.15, Math.min(1, dt * 12));
      leftLegPivot.rotation.x = THREE.MathUtils.lerp(leftLegPivot.rotation.x, 0.38, Math.min(1, dt * 10));
      rightLegPivot.rotation.x = THREE.MathUtils.lerp(rightLegPivot.rotation.x, -0.32, Math.min(1, dt * 10));
      bodyPivot.position.y = THREE.MathUtils.lerp(bodyPivot.position.y, 1.08, Math.min(1, dt * 10));
      return;
    }

    if (speedRatio > 0.05) {
      walkClock += dt * (7.5 + speedRatio * 5.0);
      const swing = Math.sin(walkClock) * 0.72 * Math.min(1, speedRatio);
      leftLegPivot.rotation.x = swing;
      rightLegPivot.rotation.x = -swing;
      leftArmPivot.rotation.x = -swing * 0.85;
      rightArmPivot.rotation.x = swing * 0.85;
      bodyPivot.position.y = 1.05 + Math.abs(Math.sin(walkClock)) * 0.06 * speedRatio;
      headPivot.rotation.y = Math.sin(walkClock * 0.5) * 0.04;
    } else {
      walkClock += dt * 2.2;
      const idleSwing = Math.sin(walkClock) * 0.04;
      const damp = Math.min(1, dt * 12);
      leftLegPivot.rotation.x = THREE.MathUtils.lerp(leftLegPivot.rotation.x, 0, damp);
      rightLegPivot.rotation.x = THREE.MathUtils.lerp(rightLegPivot.rotation.x, 0, damp);
      leftArmPivot.rotation.x = THREE.MathUtils.lerp(leftArmPivot.rotation.x, idleSwing, damp);
      rightArmPivot.rotation.x = THREE.MathUtils.lerp(rightArmPivot.rotation.x, -idleSwing, damp);
      bodyPivot.position.y = THREE.MathUtils.lerp(bodyPivot.position.y, 1.05 + Math.sin(walkClock) * 0.015, damp);
      headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, 0, damp);
    }
  }

  return { group, update };
}
