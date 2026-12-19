// Architectural Isometric Diorama Scene Builder (Soft-Daylight PBR Studio)
import * as THREE from './three.module.min.js';
import {
  makeOakFloorTex,
  makeWindowFoliageTex,
  makeSoftShadowTex,
  makeMainBoardCanvas,
  makeControlMonitorTex,
  makePillSignTex
} from './diorama-textures.js';

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function addBox(parent, w, h, d, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}

function buildPlant(parent, x, y, z, scale = 1, boxPlanter = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const potMat = new THREE.MeshStandardMaterial({ color: boxPlanter ? 0xf8fafc : 0xe5d3bc, roughness: 0.72 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
  const leafCols = [0x4caf3d, 0x62c44c, 0x3b9630, 0x7bd45c];
  const leafMats = leafCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.58 }));

  if (boxPlanter) {
    addBox(g, 2.3, 1.05, 1.05, potMat, 0, 0.52, 0);
    addBox(g, 2.05, 0.12, 0.82, soilMat, 0, 1.02, 0, false);
    for (let i = 0; i < 12; i++) {
      const lx = -0.82 + (i % 6) * 0.33;
      const lz = (i < 6 ? -0.18 : 0.18) + ((i % 3) - 1) * 0.06;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leafMats[i % leafMats.length]);
      leaf.scale.set(1.1, 1.45, 0.55);
      leaf.position.set(lx, 1.25 + (i % 3) * 0.16, lz);
      leaf.rotation.set((i % 2 ? 0.35 : -0.35), i * 0.9, (i % 3 - 1) * 0.3);
      leaf.castShadow = true;
      g.add(leaf);
    }
  } else {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * scale, 0.28 * scale, 0.62 * scale, 18), potMat);
    pot.position.y = 0.31 * scale;
    pot.castShadow = true; pot.receiveShadow = true;
    g.add(pot);
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2;
      const r = 0.18 * scale + (i % 2) * 0.12 * scale;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 10, 8), leafMats[i % leafMats.length]);
      leaf.scale.set(0.95, 1.6, 0.48);
      leaf.position.set(Math.cos(ang) * r, (0.78 + (i % 3) * 0.24) * scale, Math.sin(ang) * r);
      leaf.rotation.set(Math.sin(ang) * 0.4, ang, Math.cos(ang) * 0.4);
      leaf.castShadow = true;
      g.add(leaf);
    }
  }
  parent.add(g);
}

function buildChair(parent, x, y, z, rotY, darkSeat = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const seatMat = new THREE.MeshStandardMaterial({ color: darkSeat ? 0x3b4252 : 0xeef2f7, roughness: 0.65 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.38, metalness: 0.55 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 });

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 10), metalMat);
  stem.position.y = 0.38;
  g.add(stem);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.42), metalMat);
    leg.position.set(Math.sin(a) * 0.18, 0.12, Math.cos(a) * 0.18);
    leg.rotation.y = a;
    g.add(leg);
    const wh = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), wheelMat);
    wh.position.set(Math.sin(a) * 0.36, 0.055, Math.cos(a) * 0.36);
    g.add(wh);
  }
  addBox(g, 0.92, 0.12, 0.86, seatMat, 0, 0.74, 0);
  addBox(g, 0.88, 0.82, 0.11, seatMat, 0, 1.18, -0.38);
  parent.add(g);
  return g;
}

// Soft-Daylight Waiting Lounge Chair (matte-white rounded shell + light oak splayed legs)
function buildLoungeChair(parent, x, y, z, rotY) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.58, metalness: 0.02 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0xe6edf6, roughness: 0.76 });
  const oakLegMat = new THREE.MeshStandardMaterial({ color: 0xdfb988, roughness: 0.54 });
  const braceMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.55 });

  // Four splayed light-oak legs (y=0..0.72)
  const legOffsets = [
    [-0.36, -0.34,  0.10, -0.10],
    [ 0.36, -0.34, -0.10, -0.10],
    [-0.36,  0.34,  0.10,  0.10],
    [ 0.36,  0.34, -0.10,  0.10]
  ];
  legOffsets.forEach(([lx, lz, rz, rx]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.74, 10), oakLegMat);
    leg.position.set(lx, 0.37, lz);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    g.add(leg);
  });

  // Crossed slender metal wire braces
  const braceA = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.86, 8), braceMat);
  braceA.position.set(0, 0.36, 0);
  braceA.rotation.set(0, Math.PI / 4, Math.PI / 2);
  g.add(braceA);
  const braceB = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.86, 8), braceMat);
  braceB.position.set(0, 0.36, 0);
  braceB.rotation.set(0, -Math.PI / 4, Math.PI / 2);
  g.add(braceB);

  // Rounded matte-white molded seat shell (top at y ~ 0.79)
  const seatGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.96, 0.90, 0.20), {
    depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3
  });
  seatGeo.rotateX(Math.PI / 2);
  const seat = new THREE.Mesh(seatGeo, shellMat);
  seat.position.set(0, 0.76, 0.02);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Soft seat pad on top (top at y = 0.80)
  const padGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.80, 0.74, 0.16), {
    depth: 0.04, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2
  });
  padGeo.rotateX(Math.PI / 2);
  const pad = new THREE.Mesh(padGeo, cushionMat);
  pad.position.set(0, 0.80, 0.03);
  pad.receiveShadow = true;
  g.add(pad);

  // Gently reclined rounded backrest
  const backGeo = new THREE.ExtrudeGeometry(roundedRectShape(0.90, 0.76, 0.22), {
    depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3
  });
  const back = new THREE.Mesh(backGeo, shellMat);
  back.position.set(0, 1.18, -0.44);
  back.rotation.x = -0.14;
  back.castShadow = true;
  back.receiveShadow = true;
  g.add(back);

  parent.add(g);
  return g;
}

// Low warm-oak coffee side table for the standby lounge
function buildLoungeTable(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const topMat = new THREE.MeshStandardMaterial({ color: 0xebd0a7, roughness: 0.52 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0xd8b582, roughness: 0.56 });
  const cupMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x6f4e37, roughness: 0.35 });

  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.66, 0.09, 24), topMat);
  top.position.y = 0.88;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.88, 10), legMat);
    leg.position.set(Math.cos(a) * 0.36, 0.44, Math.sin(a) * 0.36);
    leg.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
    leg.castShadow = true;
    g.add(leg);
  }

  // Tiny ceramic coffee mug on table
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.14, 14), cupMat);
  mug.position.set(0.20, 0.99, 0.12);
  mug.castShadow = true;
  g.add(mug);
  const brew = new THREE.Mesh(new THREE.CircleGeometry(0.072, 12), coffeeMat);
  brew.rotation.x = -Math.PI / 2;
  brew.position.set(0.20, 1.062, 0.12);
  g.add(brew);

  parent.add(g);
  return g;
}

// Warm Round Pet Cushion for Shiba Inu Intern TONG
function buildDogCushion(parent, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe3be92, roughness: 0.86 });
  const innerMat = new THREE.MeshStandardMaterial({ color: 0xfbf4e8, roughness: 0.90 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.14, 28), rimMat);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const bolster = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.13, 12, 28), rimMat);
  bolster.rotation.x = Math.PI / 2;
  bolster.position.y = 0.15;
  bolster.castShadow = true;
  bolster.receiveShadow = true;
  g.add(bolster);

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.70, 0.12, 24), innerMat);
  pad.position.y = 0.11;
  pad.receiveShadow = true;
  g.add(pad);

  parent.add(g);
  return g;
}

function buildLaptop(parent, x, y, z, rotY, screenList) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.36, metalness: 0.45 });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42 });
  const scrMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.12,
    roughness: 0.25
  });
  addBox(g, 0.82, 0.05, 0.56, bodyMat, 0, 0.025, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.05, -0.26);
  lid.rotation.x = -0.28;
  addBox(lid, 0.82, 0.54, 0.04, bezelMat, 0, 0.27, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.46), scrMat);
  scr.position.set(0, 0.27, 0.024);
  lid.add(scr);
  g.add(lid);
  parent.add(g);
  if (screenList) screenList.push({ mat: scrMat, worldX: x, worldZ: z });
  return g;
}

function buildBookshelf(parent, x, y, z, rotY, w = 2.4, h = 2.9, d = 0.72) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const oakMat = new THREE.MeshStandardMaterial({ color: 0xe2ba85, roughness: 0.62 });
  addBox(g, w, h, d, oakMat, 0, h / 2, 0);
  const bookCols = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0x8b5cf6, 0xec4899, 0x0ea5e9];
  const rows = [0.65, 1.55, 2.42];
  rows.forEach((ry, ri) => {
    if (ry > h - 0.2) return;
    for (let i = 0; i < 7; i++) {
      const bm = new THREE.MeshStandardMaterial({ color: bookCols[(i + ri * 2) % bookCols.length], roughness: 0.7 });
      const bh = 0.42 + ((i + ri) % 3) * 0.08;
      addBox(g, 0.16, bh, 0.48, bm, -w / 2 + 0.32 + i * 0.24, ry + bh / 2 - 0.18, 0.14);
    }
  });
  parent.add(g);
}

export function buildDioramaScene(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.74, metalness: 0.02 });
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xf9fbfe, roughness: 0.68, metalness: 0.02 });
  const oakTex = makeOakFloorTex();
  const floorMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.56, metalness: 0.02 });
  const deskOakMat = new THREE.MeshStandardMaterial({ color: 0xebd0a7, roughness: 0.54, metalness: 0.03 });
  const whiteCabMat = new THREE.MeshStandardMaterial({ color: 0xf3f6fa, roughness: 0.62 });
  const metalLegMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.5 });
  const laptopScreens = [];

  // 1. Soft Studio Contact Shadow + Rounded White Architectural Base Slab
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 22),
    new THREE.MeshBasicMaterial({ map: makeSoftShadowTex(), transparent: true, depthWrite: false })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0.2, -0.96, 0.6);
  root.add(shadowPlane);

  const slabGeo = new THREE.ExtrudeGeometry(roundedRectShape(30.4, 15.8, 2.2), {
    depth: 0.72, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 4
  });
  slabGeo.rotateX(Math.PI / 2);
  const slabMesh = new THREE.Mesh(slabGeo, slabMat);
  slabMesh.position.set(0.2, -0.08, 0.3);
  slabMesh.receiveShadow = true;
  slabMesh.castShadow = true;
  root.add(slabMesh);

  // Warm Oak Plank Floor recessed cleanly inside base slab
  const floorGeo = new THREE.ExtrudeGeometry(roundedRectShape(28.2, 13.6, 1.4), { depth: 0.08, bevelEnabled: false });
  floorGeo.rotateX(Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0.2, 0.02, 0.2);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // 2. Thick Rounded Matte-White Cutaway Walls
  addBox(root, 28.4, 7.2, 0.72, wallMat, 0.2, 3.6, -6.7); // Back wall
  addBox(root, 0.72, 6.2, 11.4, wallMat, -13.7, 3.1, -1.2); // Left wall
  addBox(root, 0.62, 7.2, 7.6, wallMat, 14.3, 3.6, -3.1); // Right back wall (control room)
  addBox(root, 0.55, 6.8, 6.4, wallMat, 6.4, 3.4, -3.5); // Divider between main & control room

  // 3. Left Sunlit Multi-Pane Window + Curtain + Low Cabinet + Bookshelf
  const winGroup = new THREE.Group();
  winGroup.position.set(-13.32, 3.7, -2.5);
  winGroup.rotation.y = Math.PI / 2;
  const foliageMat = new THREE.MeshBasicMaterial({ map: makeWindowFoliageTex() });
  const winPane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.5), foliageMat);
  winGroup.add(winPane);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.48, metalness: 0.35 });
  addBox(winGroup, 5.4, 0.16, 0.16, frameMat, 0, 1.78, 0.06, false);
  addBox(winGroup, 5.4, 0.16, 0.16, frameMat, 0, -1.78, 0.06, false);
  for (let i = -2; i <= 2; i++) addBox(winGroup, 0.1, 3.56, 0.12, frameMat, i * 1.32, 0, 0.06, false);
  addBox(winGroup, 5.3, 0.09, 0.12, frameMat, 0, 0.55, 0.06, false);
  addBox(winGroup, 5.3, 0.09, 0.12, frameMat, 0, -0.58, 0.06, false);
  // Soft pleated curtain on left edge
  const curtMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 0.85 });
  for (let i = 0; i < 4; i++) {
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.75, 10), curtMat);
    fold.position.set(-2.35 + i * 0.22, 0, 0.18);
    winGroup.add(fold);
  }
  root.add(winGroup);

  addBox(root, 0.92, 1.55, 4.6, whiteCabMat, -12.85, 0.78, -2.6);
  buildBookshelf(root, -12.85, 0.02, 2.3, Math.PI / 2, 2.5, 2.8, 0.78);
  buildPlant(root, -12.6, 0.02, 4.1, 1.25, false);

  // Left Standby/Idle Desk + Chair + Laptop + Front-Left White Planter Box
  addBox(root, 1.7, 0.12, 3.3, deskOakMat, -10.2, 1.52, 2.2);
  addBox(root, 1.45, 1.45, 0.9, whiteCabMat, -10.2, 0.74, 3.2);
  addBox(root, 0.1, 1.46, 0.1, metalLegMat, -10.9, 0.74, 0.75);
  addBox(root, 0.1, 1.46, 0.1, metalLegMat, -9.5, 0.74, 0.75);
  buildLaptop(root, -10.1, 1.58, 2.1, -Math.PI / 2, laptopScreens);
  buildChair(root, -11.55, 0.02, 2.1, Math.PI / 2, true);
  buildPlant(root, -8.5, 0.02, 5.2, 1.0, true);

  // Left Standby Waiting Lounge: 8 Matte-White Lounge Chairs + Low Oak Coffee Table + Shiba Cushion
  const standbyLoungeChairs = [
    { x: -11.00, z: -1.35, rotY:  0.28 },
    { x:  -9.35, z: -1.35, rotY:  0.14 },
    { x:  -7.70, z: -1.35, rotY:  0.04 },
    { x:  -6.05, z: -1.35, rotY: -0.06 },
    { x: -11.00, z: -4.55, rotY:  0.24 },
    { x:  -9.35, z: -4.55, rotY:  0.12 },
    { x:  -7.70, z: -4.55, rotY:  0.04 },
    { x:  -6.05, z: -4.55, rotY: -0.04 }
  ];
  standbyLoungeChairs.forEach((c) => buildLoungeChair(root, c.x, 0.02, c.z, c.rotY));
  buildLoungeTable(root, -8.52, 0.02, -2.95);
  buildDogCushion(root, -7.55, 0.02, 2.65);

  // 4. Center Back Wall: Live Sprint Board + 2 Linear Wall-Washer Lights + Animated Clock + Bookshelf
  const mainBoard = makeMainBoardCanvas();
  addBox(root, 7.6, 4.35, 0.16, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42 }), -0.4, 3.85, -6.28);
  const boardMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.32, 4.1),
    new THREE.MeshBasicMaterial({ map: mainBoard.tex })
  );
  boardMesh.position.set(-0.4, 3.85, -6.18);
  root.add(boardMesh);

  // Two Sleek White Linear Wall-Washer Lights above screen
  const barHousingMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.45 });
  const barGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0d4, emissive: 0xffd28a, emissiveIntensity: 1.55, roughness: 0.25
  });
  [-2.5, 1.7].forEach((bx) => {
    addBox(root, 3.1, 0.24, 0.44, barHousingMat, bx, 6.45, -6.08, false);
    addBox(root, 2.9, 0.08, 0.28, barGlowMat, bx, 6.31, -6.08, false);
  });

  // Round Wall Clock (animated hands)
  const clockGroup = new THREE.Group();
  clockGroup.position.set(4.85, 5.15, -6.28);
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.12, 28), new THREE.MeshStandardMaterial({ color: 0xdbe3ee, roughness: 0.4 }));
  clockRim.rotation.x = Math.PI / 2;
  clockGroup.add(clockRim);
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.6, 28), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  clockFace.position.z = 0.07;
  clockGroup.add(clockFace);
  const handMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.02), handMat);
  hourHand.position.set(0, 0.12, 0.09);
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 0.02), handMat);
  minHand.position.set(0, 0.17, 0.1);
  clockGroup.add(hourHand, minHand);
  root.add(clockGroup);

  buildBookshelf(root, 4.75, 0.02, -5.85, 0, 2.4, 2.25, 0.72);
  buildPlant(root, 4.85, 2.28, -5.85, 0.72, false);

  // 5. Center Working Zone: Two Warm-Oak Collaboration Desks + 6 Swivel Chairs + Laptops
  const collabDesks = [
    { x: -3.2, z: 1.55 },
    { x: 2.55, z: 1.55 }
  ];
  collabDesks.forEach((d) => {
    addBox(root, 3.6, 0.12, 2.35, deskOakMat, d.x, 1.52, d.z);
    [[-1.6, -1.0], [1.6, -1.0], [-1.6, 1.0], [1.6, 1.0]].forEach(([ox, oz]) => {
      addBox(root, 0.1, 1.48, 0.1, metalLegMat, d.x + ox, 0.74, d.z + oz);
    });
    // 3 Chairs around each desk (left, front-left, front-right) matching reference layout
    buildChair(root, d.x - 1.35, 0.02, d.z + 1.55, Math.PI, false);
    buildChair(root, d.x + 0.05, 0.02, d.z + 1.62, Math.PI, false);
    buildChair(root, d.x + 1.35, 0.02, d.z + 1.55, Math.PI, false);
    buildLaptop(root, d.x - 1.15, 1.58, d.z + 0.45, 0, laptopScreens);
    buildLaptop(root, d.x + 0.15, 1.58, d.z + 0.45, 0, laptopScreens);
    buildLaptop(root, d.x + 1.15, 1.58, d.z + 0.45, 0, laptopScreens);
  });

  // 6. Right Elevated Control Room ("總控管理室") + 2 Oak Steps + Frosted Glass Partition
  const platY = 1.08;
  addBox(root, 7.6, platY, 6.2, floorMat, 10.4, platY / 2, -3.5);
  // 2 Oak Steps on front-left of elevated platform
  addBox(root, 1.15, 0.36, 1.85, deskOakMat, 6.65, 0.18, -1.45);
  addBox(root, 0.85, 0.72, 1.85, deskOakMat, 7.02, 0.36, -1.45);

  // Warm wood accent panel + pinned notes on divider wall inside control room
  addBox(root, 0.12, 4.6, 4.2, deskOakMat, 6.72, platY + 2.3, -4.2, false);
  const noteCols = [0x38bdf8, 0x34d399, 0xfbbf24];
  noteCols.forEach((nc, i) => {
    addBox(root, 0.05, 0.62, 0.56, new THREE.MeshStandardMaterial({ color: nc, roughness: 0.6 }), 6.82, platY + 3.4 - i * 0.85, -4.9 + (i % 2) * 0.85, false);
  });

  // Grey metal filing cabinet + white dual-monitor command workstation
  addBox(root, 1.15, 1.95, 1.15, new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.48, metalness: 0.32 }), 7.45, platY + 0.98, -4.8);
  addBox(root, 4.3, 0.12, 1.55, whiteCabMat, 11.4, platY + 1.52, -4.8);
  addBox(root, 0.9, 1.46, 1.25, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }), 13.0, platY + 0.74, -4.8);
  const monBezel = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
  [10.45, 12.25].forEach((mx, idx) => {
    addBox(root, 1.55, 1.02, 0.08, monBezel, mx, platY + 2.35, -5.25);
    addBox(root, 0.14, 0.34, 0.12, monBezel, mx, platY + 1.72, -5.25, false);
    const mScr = new THREE.Mesh(
      new THREE.PlaneGeometry(1.44, 0.9),
      new THREE.MeshBasicMaterial({ map: makeControlMonitorTex(idx) })
    );
    mScr.position.set(mx, platY + 2.35, -5.19);
    root.add(mScr);
  });
  // Executive swivel chair for Foreman centered in front of the dual-monitor command desk
  buildChair(root, 11.35, platY, -3.45, Math.PI, true);

  // Glowing "總控管理" Wall Pill Sign on right control-room wall
  const ctrlSignTex = makePillSignTex('☁️', '總控管理', '#2563eb', '#1e3a8a');
  const ctrlSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.12),
    new THREE.MeshBasicMaterial({ map: ctrlSignTex, transparent: true, toneMapped: false })
  );
  ctrlSign.position.set(13.94, platY + 4.35, -3.5);
  ctrlSign.rotation.y = -Math.PI / 2;
  root.add(ctrlSign);

  // Brushed-Silver Frame + Translucent Frosted Glass Partition separating elevated room & front-right counter
  const alumMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.72 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f2ff, transparent: true, opacity: 0.28, roughness: 0.14, metalness: 0.05, side: THREE.DoubleSide
  });
  addBox(root, 7.8, 0.1, 0.1, alumMat, 10.4, platY + 2.15, -0.38, false);
  addBox(root, 7.8, 0.1, 0.1, alumMat, 10.4, platY + 0.06, -0.38, false);
  [6.6, 9.15, 11.7, 14.2].forEach((px) => {
    addBox(root, 0.09, 2.2, 0.09, alumMat, px, platY + 1.1, -0.38, false);
  });
  const glassPanel = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.02), glassMat);
  glassPanel.position.set(10.4, platY + 1.1, -0.38);
  root.add(glassPanel);

  // Front-Right Review Counter + Chair + Laptop + Plants
  addBox(root, 5.4, 0.12, 1.65, deskOakMat, 10.8, 1.52, 2.15);
  addBox(root, 5.1, 1.46, 1.35, whiteCabMat, 10.8, 0.74, 2.15);
  buildLaptop(root, 10.8, 1.58, 2.1, 0, laptopScreens);
  buildChair(root, 10.8, 0.02, 3.65, Math.PI, true);
  buildPlant(root, 7.45, 0.02, 1.35, 0.85, false);
  buildPlant(root, 13.7, 0.02, 4.75, 1.0, true);

  // 7. Three Floating Front Zone Capsules + Luminous Connecting Arc (待命準備 -> 實作協作 -> 總控驗收)
  const arcPts = [
    new THREE.Vector3(-9.2, 0.35, 7.65),
    new THREE.Vector3(-4.6, 0.35, 7.95),
    new THREE.Vector3(0.0, 0.35, 8.05),
    new THREE.Vector3(4.8, 0.35, 7.95),
    new THREE.Vector3(9.6, 0.35, 7.65)
  ];
  const arcCurve = new THREE.CatmullRomCurve3(arcPts);
  const arcMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0x93c5fd, emissiveIntensity: 0.75, roughness: 0.25
  });
  const arcMesh = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 48, 0.11, 10, false), arcMat);
  root.add(arcMesh);

  const pills = [
    { x: -9.2, icon: '💻', label: '待命準備', col: '#0284c7' },
    { x: 0.0,  icon: '👥', label: '實作協作', col: '#0f766e' },
    { x: 9.6,  icon: '☁️', label: '總控驗收', col: '#2563eb' }
  ];
  const pillMeshes = [];
  pills.forEach((p) => {
    const tex = makePillSignTex(p.icon, p.label, p.col, '#1e3a8a');
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, toneMapped: false }));
    sprite.position.set(p.x, 0.85, 7.75);
    sprite.scale.set(4.5, 1.3, 1);
    root.add(sprite);
    pillMeshes.push(sprite);
  });

  return {
    root,
    mainBoard,
    laptopScreens,
    clockHands: { hourHand, minHand },
    themeMaterials: { wallMat, slabMat, whiteCabMat, barGlowMat, arcMat }
  };
}
