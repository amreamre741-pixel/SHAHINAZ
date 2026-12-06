import * as THREE from "../vendor/three.module.min.js";
import {
  cloneTiled,
  createStudTexture,
  createChevronTexture,
  createCommunityBillboardTexture,
  createConveyorSignTexture,
  createFloatingSignTexture,
  createSkyTexture,
  createStarterCardTexture,
} from "./textures.js";

function makePlaneSign(texture, width, height) {
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
}

export function buildWorld(scene) {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const colliders = [];
  const pads = [];
  const animatedScrolls = [];
  const floatingSigns = [];
  const portalBlocks = [];
  let showcaseCardGroup = null;

  // Base stud textures
  const grassStudTex = createStudTexture("#38b849");
  const redCarpetTex = createStudTexture("#d81c28");
  const brownDeckTex = createStudTexture("#5b3a24");
  const darkDeckTex = createStudTexture("#171923");
  const stoneTex = createStudTexture("#9ca3af", { stoneChips: true });
  const plazaStoneTex = createStudTexture("#cbd5e1", { stoneChips: true });
  const slatePurpleTex = createStudTexture("#57507d", { stoneChips: true });

  // Portal tier textures (1=Mossy Earth, 2=Stone, 3=Gold)
  const tierTextures = {
    1: {
      main: createStudTexture("#7c5743", { mossy: true }),
      accent: 0x2fd458,
      roughness: 0.78,
      metalness: 0.05,
    },
    2: {
      main: createStudTexture("#a8b2c4", { stoneChips: true }),
      accent: 0xcbd5e1,
      roughness: 0.56,
      metalness: 0.14,
    },
    3: {
      main: createStudTexture("#facc15", { goldSheen: true }),
      accent: 0xfef08a,
      roughness: 0.3,
      metalness: 0.45,
    },
  };

  // 1. Sky Dome & Drifting Low-Poly Clouds
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(320, 24, 16),
    new THREE.MeshBasicMaterial({
      map: createSkyTexture(),
      side: THREE.BackSide,
      depthWrite: false,
    })
  );
  worldGroup.add(skyDome);

  const clouds = [];
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf8fdff });
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const angle = (i / 14) * Math.PI * 2;
    const dist = 85 + (i % 3) * 38;
    cg.position.set(
      Math.cos(angle) * dist,
      42 + (i % 4) * 5,
      Math.sin(angle) * dist - 20
    );
    const w = 14 + (i % 3) * 6;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, 4.2, 8), cloudMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 3.4, 6.2), cloudMat);
    b2.position.set(w * 0.16, 2.5, 0.4);
    cg.add(b1, b2);
    cg.userData.speed = 0.7 + (i % 3) * 0.25;
    worldGroup.add(cg);
    clouds.push(cg);
  }

  // 2. Ocean & Main Studded Grass Island
  const ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 460),
    new THREE.MeshBasicMaterial({ color: 0x22bfff })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -1.75;
  worldGroup.add(ocean);

  const grassTop = new THREE.Mesh(
    new THREE.BoxGeometry(176, 1.0, 176),
    [
      new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ map: cloneTiled(grassStudTex, 44, 44), roughness: 0.82 }),
      new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: 0x6b4b35, roughness: 0.88 }),
    ]
  );
  grassTop.position.set(0, -0.5, -14);
  grassTop.receiveShadow = true;
  worldGroup.add(grassTop);

  // Outer dirt cliff rim down into ocean
  const cliffBase = new THREE.Mesh(
    new THREE.BoxGeometry(178, 1.4, 178),
    new THREE.MeshStandardMaterial({ color: 0x7c5338, roughness: 0.92 })
  );
  cliffBase.position.set(0, -1.5, -14);
  worldGroup.add(cliffBase);

  // Paved Stone Plaza Road connecting Player Base (z = -12) to Arena (z = -46)
  const northRoad = new THREE.Mesh(
    new THREE.BoxGeometry(8.6, 0.25, 24),
    new THREE.MeshStandardMaterial({ map: cloneTiled(plazaStoneTex, 2.2, 6), roughness: 0.72 })
  );
  northRoad.position.set(0, 0.125, -24);
  northRoad.receiveShadow = true;
  worldGroup.add(northRoad);

  // Cross-road connecting Sell Booth (left) -> Plaza -> Cards/Guild/Infinity Tower (right)
  const crossRoad = new THREE.Mesh(
    new THREE.BoxGeometry(64, 0.22, 6.2),
    new THREE.MeshStandardMaterial({ map: cloneTiled(plazaStoneTex, 16, 1.6), roughness: 0.72 })
  );
  crossRoad.position.set(4, 0.11, -24);
  crossRoad.receiveShadow = true;
  worldGroup.add(crossRoad);

  // 3. Player's Base (X: -17..+17, Z: -12.5..+22.5, deck surface at Y = 0.25)
  const baseGroup = new THREE.Group();
  worldGroup.add(baseGroup);

  const redCarpetFloor = new THREE.Mesh(
    new THREE.BoxGeometry(34, 0.25, 35),
    new THREE.MeshStandardMaterial({ map: cloneTiled(redCarpetTex, 8.5, 8.75), roughness: 0.74 })
  );
  redCarpetFloor.position.set(0, 0.125, 5.0);
  redCarpetFloor.receiveShadow = true;
  baseGroup.add(redCarpetFloor);

  // Brown studded deck left & right wings in conveyor courtyard (leaving X: -2.8..+2.8 as red walkway)
  const leftBrownWing = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.04, 18.8),
    new THREE.MeshStandardMaterial({ map: cloneTiled(brownDeckTex, 3, 4.7), roughness: 0.78 })
  );
  leftBrownWing.position.set(-8.8, 0.26, -1.0);
  leftBrownWing.receiveShadow = true;
  baseGroup.add(leftBrownWing);

  const rightBrownWing = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.04, 18.8),
    new THREE.MeshStandardMaterial({ map: cloneTiled(brownDeckTex, 3, 4.7), roughness: 0.78 })
  );
  rightBrownWing.position.set(8.8, 0.26, -1.0);
  rightBrownWing.receiveShadow = true;
  baseGroup.add(rightBrownWing);

  // Iconic Golden Yellow Trim Lines flanking central red carpet & outer deck borders
  const trimMat = new THREE.MeshBasicMaterial({ color: 0xffd21e });
  const addTrim = (w, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), trimMat);
    m.position.set(x, y, z);
    baseGroup.add(m);
  };
  addTrim(0.18, 19.0, -2.86, 0.28, -1.0);
  addTrim(0.18, 19.0, 2.86, 0.28, -1.0);
  addTrim(0.18, 19.0, -14.75, 0.28, -1.0);
  addTrim(0.18, 19.0, 14.75, 0.28, -1.0);
  addTrim(29.7, 0.18, 0, 0.28, 8.45);
  addTrim(29.7, 0.18, 0, 0.28, -10.45);

  // 4. Conveyor Portal Monument (Z = -6.5)
  const pillarGeo = new THREE.BoxGeometry(4.4, 5.2, 4.4);
  const tier1 = tierTextures[1];
  const leftPillarMat = new THREE.MeshStandardMaterial({
    map: cloneTiled(tier1.main, 1.4, 1.6),
    roughness: tier1.roughness,
    metalness: tier1.metalness,
  });
  const rightPillarMat = leftPillarMat.clone();

  const leftPortal = new THREE.Mesh(pillarGeo, leftPillarMat);
  leftPortal.position.set(-7.6, 2.85, -6.5);
  leftPortal.castShadow = true;
  leftPortal.receiveShadow = true;
  baseGroup.add(leftPortal);

  const rightPortal = new THREE.Mesh(pillarGeo, rightPillarMat);
  rightPortal.position.set(7.6, 2.85, -6.5);
  rightPortal.castShadow = true;
  rightPortal.receiveShadow = true;
  baseGroup.add(rightPortal);

  // Decorative angled stud relief bricks on outer sides of the two portal gates (Screenshots 1-3)
  const reliefMat = new THREE.MeshStandardMaterial({
    color: tier1.accent,
    roughness: 0.45,
    metalness: 0.15,
  });
  const reliefOffsets = [
    [-9.88, 3.6, -5.6, 0.2],
    [-9.88, 2.1, -7.2, -0.18],
    [9.88, 3.7, -5.7, -0.22],
    [9.88, 2.0, -7.1, 0.18],
  ];
  for (const [rx, ry, rz, rotX] of reliefOffsets) {
    const brick = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.9, 0.9), reliefMat);
    brick.position.set(rx, ry, rz);
    brick.rotation.x = rotX;
    baseGroup.add(brick);
  }

  portalBlocks.push({ leftPillarMat, rightPillarMat, reliefMat });

  // Black inward portal doorways
  const darkHoleMat = new THREE.MeshBasicMaterial({ color: 0x06070b });
  const leftHole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.1, 1.9), darkHoleMat);
  leftHole.position.set(-5.36, 2.05, -6.5);
  baseGroup.add(leftHole);

  const rightHole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.1, 1.9), darkHoleMat);
  rightHole.position.set(5.36, 2.05, -6.5);
  baseGroup.add(rightHole);

  // Raised Conveyor Bridge between portals
  const conveyorBase = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 1.35, 3.2),
    new THREE.MeshStandardMaterial({ map: cloneTiled(stoneTex, 3, 1), roughness: 0.68 })
  );
  conveyorBase.position.set(0, 0.92, -6.5);
  conveyorBase.castShadow = true;
  conveyorBase.receiveShadow = true;
  baseGroup.add(conveyorBase);

  const beltTex = cloneTiled(createChevronTexture("#181b25", "#38bdf8"), 1, 3.5);
  const beltPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 10.6),
    new THREE.MeshBasicMaterial({ map: beltTex })
  );
  beltPlane.rotation.x = -Math.PI / 2;
  beltPlane.rotation.z = -Math.PI / 2;
  beltPlane.position.set(0, 1.62, -6.5);
  baseGroup.add(beltPlane);
  animatedScrolls.push({ tex: beltTex, speed: 0.85 });

  // Green "إعدادات الناقل" Sign Panel mounted on front of conveyor track
  const convSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.25),
    new THREE.MeshBasicMaterial({ map: createConveyorSignTexture() })
  );
  convSign.position.set(0, 1.0, -4.87);
  baseGroup.add(convSign);

  // Iconic Community Black Billboard behind conveyor on twin bright-red pillars
  const redPostMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), redPostMat);
  postL.position.set(-4.1, 3.3, -8.5);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), redPostMat);
  postR.position.set(4.1, 3.3, -8.5);
  baseGroup.add(postL, postR);

  const billboardFrame = new THREE.Mesh(
    new THREE.BoxGeometry(11.2, 5.4, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x181b24, roughness: 0.55 })
  );
  billboardFrame.position.set(0, 6.4, -8.35);
  billboardFrame.castShadow = true;
  baseGroup.add(billboardFrame);

  const billboardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(10.6, 4.9),
    new THREE.MeshBasicMaterial({ map: createCommunityBillboardTexture() })
  );
  billboardFace.position.set(0, 6.4, -8.07);
  baseGroup.add(billboardFace);

  // Colliders for conveyor monument
  colliders.push(
    { minX: -9.9, maxX: -5.3, minY: 0, maxY: 6, minZ: -8.8, maxZ: -4.2 },
    { minX: 5.3, maxX: 9.9, minY: 0, maxY: 6, minZ: -8.8, maxZ: -4.2 },
    { minX: -5.6, maxX: 5.6, minY: 0, maxY: 2.2, minZ: -8.8, maxZ: -4.8 }
  );

  // 5. Glowing Interactive Base Pads + Floating Arabic Signs
  const addPad = ({ id, x, z, w, d, colorHex, title, subtitle, iconType, message }) => {
    const padBase = new THREE.Mesh(
      new THREE.BoxGeometry(w, 0.22, d),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    padBase.position.set(x, 0.32, z);
    baseGroup.add(padBase);

    const padRim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.24, 0.14, d + 0.24),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 })
    );
    padRim.position.set(x, 0.28, z);
    baseGroup.add(padRim);

    const signTex = createFloatingSignTexture(title, subtitle, colorHex, iconType);
    const signMesh = makePlaneSign(signTex, 4.4, 2.0);
    signMesh.position.set(x, 2.45, z);
    baseGroup.add(signMesh);
    floatingSigns.push({ mesh: signMesh, baseY: 2.45, phase: x });

    pads.push({
      id,
      x,
      z,
      halfW: w / 2 + 0.3,
      halfD: d / 2 + 0.3,
      message,
    });
  };

  addPad({
    id: "upgrade_luck",
    x: -9.6,
    z: -0.4,
    w: 3.8,
    d: 2.5,
    colorHex: "#1ee8ff",
    title: "حظ أكبر!",
    subtitle: "تحديث حزام الناقل — $146.0",
    iconType: "luck",
    message: "تحديث حزام الناقل والحظ قادم في المرحلة 2!",
  });

  addPad({
    id: "restore_pack",
    x: 7.6,
    z: -0.4,
    w: 3.6,
    d: 2.3,
    colorHex: "#27ff5e",
    title: "استعادة الحزمة",
    subtitle: "افتح الحزم عند جاهزيتها",
    iconType: "pack",
    message: "الحزام الناقل وتوليد الحزم سيعمل هنا في المرحلة 2!",
  });

  addPad({
    id: "pro_pack",
    x: 12.6,
    z: 3.0,
    w: 3.2,
    d: 2.2,
    colorHex: "#ff4fd8",
    title: "حزمة المحترفين",
    subtitle: "4x حظ إضافي",
    iconType: "cash",
    message: "حزمة المحترفين ستتوفر داخل المتجر في المرحلة 2!",
  });

  // 6. Card Display Bay Wing (Z: +8.8..+21.6, matching Screenshot 4!)
  const bayFloor = new THREE.Mesh(
    new THREE.BoxGeometry(29.8, 0.05, 12.6),
    new THREE.MeshStandardMaterial({ map: cloneTiled(darkDeckTex, 7.5, 3.2), roughness: 0.72 })
  );
  bayFloor.position.set(0, 0.27, 15.1);
  bayFloor.receiveShadow = true;
  baseGroup.add(bayFloor);

  const aisleTex = cloneTiled(createChevronTexture("#0d0f17", "#ffffff"), 1, 5.2);
  const aislePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 12.4),
    new THREE.MeshBasicMaterial({ map: aisleTex })
  );
  aislePlane.rotation.x = -Math.PI / 2;
  aislePlane.rotation.z = Math.PI;
  aislePlane.position.set(0, 0.31, 15.1);
  baseGroup.add(aislePlane);
  animatedScrolls.push({ tex: aisleTex, speed: 0.75 });

  // 10 Obsidian Card Display Pedestals (5 Left, 5 Right) + Starter Card Showcase on Slot 1
  const pedMat = new THREE.MeshStandardMaterial({ color: 0x11131c, roughness: 0.55 });
  const pedTrimMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
  const pedActiveTrimMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });

  for (let row = 0; row < 5; row++) {
    const pz = 10.4 + row * 2.4;
    for (const side of [-1, 1]) {
      const px = side * 5.2;
      const isStarter = row === 1 && side === 1;

      const ped = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.62, 1.9), pedMat);
      ped.position.set(px, 0.58, pz);
      ped.castShadow = true;
      ped.receiveShadow = true;
      baseGroup.add(ped);

      const topRim = new THREE.Mesh(
        new THREE.BoxGeometry(2.92, 0.08, 2.02),
        isStarter ? pedActiveTrimMat : pedTrimMat
      );
      topRim.position.set(px, 0.9, pz);
      baseGroup.add(topRim);

      colliders.push({
        minX: px - 1.45,
        maxX: px + 1.45,
        minY: 0,
        maxY: 1.4,
        minZ: pz - 1.0,
        maxZ: pz + 1.0,
      });

      if (isStarter) {
        showcaseCardGroup = new THREE.Group();
        showcaseCardGroup.position.set(px, 2.65, pz);
        showcaseCardGroup.rotation.y = -0.35;

        const cardTex = createStarterCardTexture({
          name: "ظل النينجا",
          rarity: "نادر",
        });
        const cardMesh = new THREE.Mesh(
          new THREE.BoxGeometry(2.05, 2.9, 0.14),
          [
            new THREE.MeshBasicMaterial({ color: 0x22c55e }),
            new THREE.MeshBasicMaterial({ color: 0x22c55e }),
            new THREE.MeshBasicMaterial({ color: 0x22c55e }),
            new THREE.MeshBasicMaterial({ color: 0x22c55e }),
            new THREE.MeshBasicMaterial({ map: cardTex }),
            new THREE.MeshBasicMaterial({ map: cardTex }),
          ]
        );
        showcaseCardGroup.add(cardMesh);

        const cardSign = makePlaneSign(
          createFloatingSignTexture("ظل النينجا — نادر", "المستوى 1 | $2.50/ثانية", "#4ade80", ""),
          4.2,
          1.7
        );
        cardSign.position.set(0, 2.25, 0);
        showcaseCardGroup.add(cardSign);

        baseGroup.add(showcaseCardGroup);
      }
    }
  }

  // Side guardrail red/black border posts along card display bay
  const railDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.65 });
  const railRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  for (const sx of [-14.8, 14.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 12.6), railDarkMat);
    rail.position.set(sx, 0.54, 15.1);
    baseGroup.add(rail);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 12.6), railRedMat);
    cap.position.set(sx, 0.85, 15.1);
    baseGroup.add(cap);
  }

  // 7. Outer Hub Landmarks
  // A. Central Arena (الساحة) at (0, 0, -46)
  const arenaFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(13.5, 14.2, 0.45, 24),
    new THREE.MeshStandardMaterial({ map: cloneTiled(plazaStoneTex, 4, 4), roughness: 0.68 })
  );
  arenaFloor.position.set(0, 0.225, -46);
  arenaFloor.receiveShadow = true;
  worldGroup.add(arenaFloor);

  const arenaGoldRing = new THREE.Mesh(
    new THREE.RingGeometry(11.6, 13.0, 24),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide })
  );
  arenaGoldRing.rotation.x = -Math.PI / 2;
  arenaGoldRing.position.set(0, 0.465, -46);
  worldGroup.add(arenaGoldRing);

  const arenaCenterMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8 });
  const arenaMedallion = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.08, 16), arenaCenterMat);
  arenaMedallion.position.set(0, 0.47, -46);
  worldGroup.add(arenaMedallion);

  for (const [ax, az] of [
    [-9.5, -36.5],
    [9.5, -36.5],
    [-9.5, -55.5],
    [9.5, -55.5],
  ]) {
    const col = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 5.2, 1.6),
      new THREE.MeshStandardMaterial({ map: cloneTiled(stoneTex, 1, 2), roughness: 0.6 })
    );
    col.position.set(ax, 3.0, az);
    col.castShadow = true;
    worldGroup.add(col);
    const orb = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.7, 1.8),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    orb.position.set(ax, 5.8, az);
    worldGroup.add(orb);
    colliders.push({
      minX: ax - 0.9,
      maxX: ax + 0.9,
      minY: 0,
      maxY: 6.5,
      minZ: az - 0.9,
      maxZ: az + 0.9,
    });
  }

  const arenaSign = makePlaneSign(
    createFloatingSignTexture("الساحة", "معارك البطاقات قريباً", "#fde047", "arena"),
    6.4,
    2.9
  );
  arenaSign.position.set(0, 6.2, -46);
  worldGroup.add(arenaSign);
  floatingSigns.push({ mesh: arenaSign, baseY: 6.2, phase: 2.1 });

  // B. Infinity Tower (برج اللانهاية) at (+36, 0, -34) — iconic skyline tower visible from Base
  const towerGroup = new THREE.Group();
  towerGroup.position.set(36, 0, -34);
  worldGroup.add(towerGroup);

  const tier1Tower = new THREE.Mesh(
    new THREE.BoxGeometry(11, 10, 11),
    new THREE.MeshStandardMaterial({ map: cloneTiled(slatePurpleTex, 3, 3), roughness: 0.65 })
  );
  tier1Tower.position.y = 5;
  tier1Tower.castShadow = true;
  tier1Tower.receiveShadow = true;
  towerGroup.add(tier1Tower);

  const tier2Tower = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 9, 8.2),
    new THREE.MeshStandardMaterial({ map: cloneTiled(stoneTex, 2.5, 2.5), roughness: 0.58 })
  );
  tier2Tower.position.y = 14.5;
  tier2Tower.castShadow = true;
  towerGroup.add(tier2Tower);

  const tier3Tower = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 6.5, 5.6),
    new THREE.MeshStandardMaterial({ map: cloneTiled(slatePurpleTex, 2, 2), roughness: 0.55 })
  );
  tier3Tower.position.y = 22.2;
  tier3Tower.castShadow = true;
  towerGroup.add(tier3Tower);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(3.8, 5.5, 4),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35, metalness: 0.25 })
  );
  spire.position.y = 28.2;
  spire.rotation.y = Math.PI / 4;
  towerGroup.add(spire);

  // Glowing cyan doorway & neon bands on Infinity Tower
  const towerDoor = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 4.4, 0.4),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  towerDoor.position.set(0, 2.2, 5.45);
  towerGroup.add(towerDoor);

  colliders.push({
    minX: 30.2,
    maxX: 41.8,
    minY: 0,
    maxY: 30,
    minZ: -39.8,
    maxZ: -28.2,
  });

  const towerSign = makePlaneSign(
    createFloatingSignTexture("برج اللانهاية", "تسلق الطوابق اللانهائية!", "#c4b5fd", "tower"),
    9.2,
    4.1
  );
  towerSign.position.set(36, 17.5, -26.5);
  worldGroup.add(towerSign);
  floatingSigns.push({ mesh: towerSign, baseY: 17.5, phase: 4.2 });

  // C. Card Forge Booth (البطاقات) at (+14, 0, -24)
  const forgeBody = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 3.6, 4.4),
    new THREE.MeshStandardMaterial({ map: cloneTiled(stoneTex, 1.5, 1.2), roughness: 0.7 })
  );
  forgeBody.position.set(14, 1.8, -26);
  forgeBody.castShadow = true;
  worldGroup.add(forgeBody);
  const forgeRoof = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.7, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 })
  );
  forgeRoof.position.set(14, 3.9, -26);
  worldGroup.add(forgeRoof);
  colliders.push({ minX: 11.4, maxX: 16.6, minY: 0, maxY: 4.5, minZ: -28.4, maxZ: -23.6 });

  const forgeSign = makePlaneSign(
    createFloatingSignTexture("البطاقات", "دمج وتطوير البطاقات", "#38bdf8", "hammer"),
    5.4,
    2.4
  );
  forgeSign.position.set(14, 6.2, -25.8);
  worldGroup.add(forgeSign);
  floatingSigns.push({ mesh: forgeSign, baseY: 6.2, phase: 1.1 });

  // D. Guild Pavilion (النقابة) at (+24, 0, -25)
  const guildBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 4.2, 4.6),
    new THREE.MeshStandardMaterial({ map: cloneTiled(slatePurpleTex, 1.8, 1.4), roughness: 0.65 })
  );
  guildBody.position.set(24, 2.1, -26);
  guildBody.castShadow = true;
  worldGroup.add(guildBody);
  colliders.push({ minX: 21.1, maxX: 26.9, minY: 0, maxY: 4.5, minZ: -28.5, maxZ: -23.5 });

  const guildSign = makePlaneSign(
    createFloatingSignTexture("النقابة", "التحالفات والترتيب", "#60a5fa", "shield"),
    5.4,
    2.4
  );
  guildSign.position.set(24, 6.4, -25.8);
  worldGroup.add(guildSign);
  floatingSigns.push({ mesh: guildSign, baseY: 6.4, phase: 3.3 });

  // E. Sell Booth (بيع) at (-26, 0, -24)
  const sellBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 3.8, 4.6),
    new THREE.MeshStandardMaterial({ map: cloneTiled(stoneTex, 1.6, 1.2), roughness: 0.68 })
  );
  sellBody.position.set(-26, 1.9, -27);
  sellBody.castShadow = true;
  worldGroup.add(sellBody);
  const sellAwning = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.7, 5.4),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.48 })
  );
  sellAwning.position.set(-26, 4.1, -27);
  worldGroup.add(sellAwning);
  colliders.push({ minX: -29.0, maxX: -23.0, minY: 0, maxY: 4.5, minZ: -29.5, maxZ: -24.5 });

  const sellPadMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.16, 2.8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e })
  );
  sellPadMesh.position.set(-26, 0.18, -22.5);
  worldGroup.add(sellPadMesh);
  pads.push({
    id: "sell_pad",
    x: -26,
    z: -22.5,
    halfW: 2.2,
    halfD: 1.5,
    message: "كشك بيع البطاقات الزائدة — سيتفعل في المرحلة 2!",
  });

  const sellSign = makePlaneSign(
    createFloatingSignTexture("بيع البطاقات", "اضغط بيع بالأعلى أو قف هنا", "#4ade80", "cash"),
    5.8,
    2.5
  );
  sellSign.position.set(-26, 6.4, -26.5);
  worldGroup.add(sellSign);
  floatingSigns.push({ mesh: sellSign, baseY: 6.4, phase: 5.1 });

  // 8. Blocky Roblox Trees & Neighbor Base Outlines around outer grass perimeter
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.85 });
  const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x228b3b, roughness: 0.78 });
  const leafBrightMat = new THREE.MeshStandardMaterial({ color: 0x34c759, roughness: 0.74 });

  const treeCoords = [
    [-24, 6],
    [-34, -6],
    [-46, -18],
    [-26, -42],
    [25, 10],
    [32, -4],
    [46, -10],
    [22, -46],
    [-16, -64],
    [16, -64],
    [-48, 22],
    [48, 22],
    [0, 34],
    [-22, 32],
  ];
  for (let i = 0; i < treeCoords.length; i++) {
    const [tx, tz] = treeCoords[i];
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.2, 1.4), trunkMat);
    trunk.position.set(tx, 2.1, tz);
    trunk.castShadow = true;
    worldGroup.add(trunk);

    const canopyA = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 3.2, 4.4),
      i % 2 === 0 ? leafDarkMat : leafBrightMat
    );
    canopyA.position.set(tx, 5.2, tz);
    canopyA.castShadow = true;
    worldGroup.add(canopyA);

    const canopyB = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.8, 2.8),
      i % 2 === 0 ? leafBrightMat : leafDarkMat
    );
    canopyB.position.set(tx, 7.2, tz);
    worldGroup.add(canopyB);
  }

  // Neighbor base silhouettes for depth across the island
  for (const nx of [-58, 58]) {
    const neighborDeck = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.25, 24),
      new THREE.MeshStandardMaterial({ map: cloneTiled(redCarpetTex, 5.5, 6), roughness: 0.8 })
    );
    neighborDeck.position.set(nx, 0.125, -4);
    worldGroup.add(neighborDeck);

    const neighborArch = new THREE.Mesh(
      new THREE.BoxGeometry(10, 4.2, 2.6),
      new THREE.MeshStandardMaterial({ map: cloneTiled(tier1.main, 3, 1.2), roughness: 0.8 })
    );
    neighborArch.position.set(nx, 2.2, -11);
    worldGroup.add(neighborArch);
  }

  // Ground height query (seamless low curbs)
  function getGroundHeight(x, z) {
    // Player base platform
    if (x >= -17.0 && x <= 17.0 && z >= -12.5 && z <= 22.5) {
      return 0.25;
    }
    // Plaza north stone road
    if (Math.abs(x) <= 4.3 && z >= -36.0 && z <= -12.5) {
      return 0.25;
    }
    // Cross road
    if (x >= -28.0 && x <= 36.0 && z >= -27.1 && z <= -20.9) {
      return 0.22;
    }
    // Arena ring platform
    if (Math.hypot(x, z + 46) <= 13.6) {
      return 0.45;
    }
    return 0.0;
  }

  function setConveyorTier(tier) {
    const cfg = tierTextures[tier] || tierTextures[1];
    const nextTex = cloneTiled(cfg.main, 1.4, 1.6);
    for (const item of portalBlocks) {
      item.leftPillarMat.map = nextTex;
      item.leftPillarMat.roughness = cfg.roughness;
      item.leftPillarMat.metalness = cfg.metalness;
      item.leftPillarMat.needsUpdate = true;

      item.rightPillarMat.map = nextTex;
      item.rightPillarMat.roughness = cfg.roughness;
      item.rightPillarMat.metalness = cfg.metalness;
      item.rightPillarMat.needsUpdate = true;

      item.reliefMat.color.setHex(cfg.accent);
      item.reliefMat.metalness = cfg.metalness;
    }
  }

  function updateWorld(dt, elapsed) {
    for (const item of animatedScrolls) {
      item.tex.offset.y = (item.tex.offset.y - dt * item.speed) % 1;
    }
    for (const c of clouds) {
      c.position.x += dt * c.userData.speed;
      if (c.position.x > 160) c.position.x = -160;
    }
    for (const s of floatingSigns) {
      s.mesh.position.y = s.baseY + Math.sin(elapsed * 2.0 + s.phase) * 0.14;
    }
    if (showcaseCardGroup) {
      showcaseCardGroup.position.y = 2.65 + Math.sin(elapsed * 2.2) * 0.12;
      showcaseCardGroup.rotation.y = -0.35 + Math.sin(elapsed * 1.1) * 0.14;
    }
  }

  const teleports = {
    base: { x: 0, y: 0.25, z: 2.2, playerYaw: Math.PI * 0.56, camYaw: 0.14, camPitch: 0.22 },
    arena: { x: 0, y: 0.45, z: -34.5, playerYaw: Math.PI, camYaw: 0.0, camPitch: 0.26 },
    sell: { x: -24.5, y: 0.22, z: -18.0, playerYaw: Math.PI * 0.85, camYaw: -0.2, camPitch: 0.24 },
  };

  return {
    colliders,
    pads,
    teleports,
    getGroundHeight,
    setConveyorTier,
    updateWorld,
  };
}
