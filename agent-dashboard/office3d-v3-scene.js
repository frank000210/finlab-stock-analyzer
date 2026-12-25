// V3 Bright Modern Glass-Partitioned 3D Office Scene Builder
import * as THREE from './three.module.min.js';

export const ROOM_PRESETS = {
  overview:  { label: '全局視角',     tx: -0.4, ty: 1.5, tz: 0.4,  theta: -0.14, phi: 1.00, dist: 38.5 },
  finlab:    { label: 'FinLab 戰情區', tx: -7.8, ty: 1.5, tz: -4.2, theta: 0.16,  phi: 1.04, dist: 16.5 },
  portal:    { label: '小晴與入口區', tx: -7.5, ty: 1.4, tz: 5.5,  theta: 0.24,  phi: 1.06, dist: 15.5 },
  knowledge: { label: '晨興與知識區', tx: 7.5,  ty: 1.5, tz: 4.8,  theta: -0.28, phi: 1.04, dist: 15.5 },
  meeting:   { label: '會議審核區',   tx: 8.0,  ty: 1.8, tz: -4.5, theta: -0.34, phi: 1.02, dist: 16.0 }
};

export const ROOM_PINS = [
  { id: 'finlab',    name: '📊 FinLab 戰情區', x: -4.2, y: 4.9, z: -5.8 },
  { id: 'portal',    name: '💬 小晴與入口區', x: -3.2, y: 3.6, z: 3.6 },
  { id: 'knowledge', name: '📚 晨興與知識區', x: 7.7,  y: 4.2, z: 2.2 },
  { id: 'meeting',   name: '🔮 會議審核區',   x: 8.0,  y: 5.2, z: -6.8 }
];

export const AGENT_ZONES = {
  'foreman':               { work: { x: 8.0,  y: 0, z: -6.5, rotY: 0,             pose: 'sit' },
                             idle: { x: 8.0,  y: 0, z: -6.5, rotY: 0,             pose: 'sit' } },
  'finlab-decision-agent': { work: { x: -11.2, y: 0, z: -4.5, rotY: Math.PI,      pose: 'sit' },
                             idle: { x: -12.1, y: 0, z: 7.1,  rotY: 0.45,          pose: 'sit_idle' } },
  'finlab-stock-agent':    { work: { x: -8.2,  y: 0, z: -4.5, rotY: Math.PI,      pose: 'sit' },
                             idle: { x: -9.8,  y: 0, z: 7.2,  rotY: 0.2,           pose: 'sit_idle' } },
  'finlab-market-agent':   { work: { x: -5.2,  y: 0, z: -4.5, rotY: Math.PI,      pose: 'sit' },
                             idle: { x: -4.1,  y: 0, z: 7.1,  rotY: -0.35,         pose: 'sit_idle' } },
  'finlab-risk-agent':     { work: { x: -9.7,  y: 0, z: -1.4, rotY: Math.PI,      pose: 'sit' },
                             idle: { x: -6.1,  y: 0, z: 7.2,  rotY: 0.05,          pose: 'sit_idle' } },
  'finlab-platform-agent': { work: { x: -6.5,  y: 0, z: -1.4, rotY: Math.PI,      pose: 'sit' },
                             idle: { x: -2.4,  y: 0, z: 6.7,  rotY: -0.55,         pose: 'sit_idle' } },
  'portal-agent':          { work: { x: -10.8, y: 0, z: 4.2,  rotY: Math.PI,      pose: 'sit' },
                             idle: { x: -10.8, y: 0, z: 4.2,  rotY: Math.PI,       pose: 'sit_idle' } },
  'share-agent':           { work: { x: 5.5,   y: 0, z: 6.1,  rotY: Math.PI,      pose: 'sit' },
                             idle: { x: 5.5,   y: 0, z: 6.1,  rotY: Math.PI,       pose: 'sit_idle' } },
  'revival-agent':         { work: { x: 7.7,   y: 0, z: 6.1,  rotY: Math.PI,      pose: 'sit' },
                             idle: { x: 7.7,   y: 0, z: 6.1,  rotY: Math.PI,       pose: 'sit_idle' } },
  'kb-agent':              { work: { x: 9.9,   y: 0, z: 6.1,  rotY: Math.PI,      pose: 'sit' },
                             idle: { x: 9.9,   y: 0, z: 6.1,  rotY: Math.PI,       pose: 'sit_idle' } },
  'intern-agent':          { work: { x: -8.0,  y: 0.16, z: 6.6, rotY: 0.35,        pose: 'dog_rest' },
                             idle: { x: -8.0,  y: 0.16, z: 6.6, rotY: 0.35,        pose: 'dog_rest' } }
};

export const REVIEW_SLOTS = [
  { x: 5.4,  y: 0, z: -4.5, rotY: Math.PI / 2,  pose: 'sit' },
  { x: 10.6, y: 0, z: -4.5, rotY: -Math.PI / 2, pose: 'sit' },
  { x: 8.0,  y: 0, z: -2.4, rotY: Math.PI,      pose: 'stand' }
];

function makeTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#F2F4FB';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#DCE2F2';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addBox(parent, w, h, d, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}

function buildChair(parent, x, z, rotY, accentHex = 0x4f46e5) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const seatM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const backM = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.5 });
  const metalM = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.6 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.65, 10), metalM);
  stem.position.y = 0.35; g.add(stem);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 16), metalM);
  base.position.y = 0.04; g.add(base);
  addBox(g, 0.86, 0.12, 0.82, seatM, 0, 0.72, 0);
  addBox(g, 0.82, 0.78, 0.10, backM, 0, 1.15, -0.40);
  parent.add(g);
}

function buildDeskUnit(parent, x, z, screenColor = 0x38bdf8, addChair = true) {
  const topM = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const legM = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.4 });
  const scrM = new THREE.MeshStandardMaterial({
    color: 0x0f172a, emissive: screenColor, emissiveIntensity: 0.65, roughness: 0.2
  });
  addBox(parent, 2.3, 0.09, 1.1, topM, x, 1.38, z);
  [-0.98, 0.98].forEach((dx) => {
    addBox(parent, 0.08, 1.36, 0.88, legM, x + dx, 0.68, z);
  });
  addBox(parent, 1.05, 0.64, 0.06, scrM, x, 1.88, z - 0.30);
  addBox(parent, 0.12, 0.22, 0.08, legM, x, 1.50, z - 0.32);
  if (addChair) buildChair(parent, x, z + 1.15, Math.PI, 0x4f46e5);
}

function buildPlant(parent, x, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const potM = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const leafM = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.55 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.40 * scale, 0.30 * scale, 0.68 * scale, 16), potM);
  pot.position.y = 0.34 * scale; pot.castShadow = true; g.add(pot);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 10, 8), leafM);
    lf.scale.set(0.9, 1.45, 0.5);
    lf.position.set(Math.cos(a) * 0.22 * scale, (0.88 + (i % 2) * 0.24) * scale, Math.sin(a) * 0.22 * scale);
    lf.rotation.set(Math.sin(a) * 0.4, a, Math.cos(a) * 0.4);
    lf.castShadow = true; g.add(lf);
  }
  parent.add(g);
}

export function buildOfficeV3Scene(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const floorM = new THREE.MeshStandardMaterial({ map: makeTileTexture(), roughness: 0.78 });
  const slabM = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 });
  const woodM = new THREE.MeshStandardMaterial({ color: 0xe5c9a3, roughness: 0.68 });
  const wallM = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 });
  const glassM = new THREE.MeshStandardMaterial({
    color: 0xcffafe, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.28
  });

  // Base platform + tiled floor + warm wood lounge deck
  addBox(root, 30, 0.5, 20, slabM, 0, -0.26, 0);
  addBox(root, 29.6, 0.04, 19.6, floorM, 0, -0.01, 0, false);
  addBox(root, 11.2, 0.04, 7.6, woodM, -8.2, 0.01, 5.2);

  // Dark-grey low partition walls
  addBox(root, 11.4, 1.35, 0.18, wallM, -8.2, 0.68, 0.75);
  addBox(root, 0.18, 1.35, 6.2, wallM, 1.8, 0.68, 5.2);

  // Glass-partitioned Conference Room (back-right)
  addBox(root, 11.4, 0.06, 8.6, new THREE.MeshStandardMaterial({ color: 0xe0e7ff, roughness: 0.7 }), 8.0, 0.02, -4.5);
  addBox(root, 0.14, 2.7, 5.6, glassM, 2.4, 1.36, -5.8, false);
  addBox(root, 0.16, 2.75, 0.18, wallM, 2.4, 1.38, -8.55);
  addBox(root, 0.16, 2.75, 0.18, wallM, 2.4, 1.38, -3.0);
  addBox(root, 8.2, 2.7, 0.14, glassM, 9.4, 1.36, -0.3, false);
  addBox(root, 0.18, 2.75, 0.18, wallM, 5.3, 1.38, -0.3);
  addBox(root, 0.18, 2.75, 0.18, wallM, 13.5, 1.38, -0.3);

  // Zone 1: FinLab 5 workstations
  [-11.2, -8.2, -5.2].forEach((dx) => buildDeskUnit(root, dx, -5.65, 0x38bdf8));
  [-9.7, -6.5].forEach((dx) => buildDeskUnit(root, dx, -2.55, 0x6366f1));

  // Zone 2: Portal desk + Warm wood lounge sofa, pet cushion & standby chairs
  buildDeskUnit(root, -10.8, 3.05, 0x10b981);
  addBox(root, 3.2, 0.55, 1.1, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }), -5.6, 0.28, 3.2);
  addBox(root, 1.8, 0.32, 1.0, new THREE.MeshStandardMaterial({ color: 0xd9b99b, roughness: 0.65 }), -5.6, 0.16, 4.7);
  const dogBed = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.05, 0.22, 24),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.85 })
  );
  dogBed.position.set(-8.0, 0.11, 6.6); root.add(dogBed);
  buildChair(root, -12.1, 7.1, 0.45, 0x94a3b8);
  buildChair(root, -9.8, 7.2, 0.2, 0x94a3b8);
  buildChair(root, -6.1, 7.2, 0.05, 0x94a3b8);
  buildChair(root, -4.1, 7.1, -0.35, 0x94a3b8);
  buildChair(root, -2.4, 6.7, -0.55, 0x94a3b8);

  // Zone 3: Knowledge & Morning Revival collaborative table + bookshelf
  addBox(root, 6.8, 0.10, 2.2, woodM, 7.7, 1.36, 4.9);
  [4.6, 10.8].forEach((lx) => addBox(root, 0.12, 1.34, 1.9, wallM, lx, 0.67, 4.9));
  [5.5, 7.7, 9.9].forEach((cx) => {
    addBox(root, 0.85, 0.54, 0.06, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xa855f7, emissiveIntensity: 0.55 }), cx, 1.72, 4.4);
    buildChair(root, cx, 6.1, Math.PI, 0x0ea5e9);
  });
  addBox(root, 0.75, 3.2, 4.2, woodM, 13.6, 1.6, 4.8);

  // Zone 4: Meeting room conference table + Holographic AI Core Orb
  const confTop = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.12, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
  confTop.position.set(8.0, 1.36, -4.5); confTop.castShadow = true; confTop.receiveShadow = true; root.add(confTop);
  const confBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 1.32, 20), wallM);
  confBase.position.set(8.0, 0.66, -4.5); root.add(confBase);
  buildChair(root, 8.0, -6.5, 0, 0x4f46e5);
  buildChair(root, 5.4, -4.5, Math.PI / 2, 0x0ea5e9);
  buildChair(root, 10.6, -4.5, -Math.PI / 2, 0x0ea5e9);

  const holoMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8, emissive: 0x06b6d4, emissiveIntensity: 1.4, roughness: 0.15, transparent: true, opacity: 0.88
  });
  const holoOrb = new THREE.Mesh(new THREE.SphereGeometry(0.52, 24, 20), holoMat);
  holoOrb.position.set(8.0, 2.32, -4.5);
  root.add(holoOrb);
  const holoRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.86, 0.035, 10, 40),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.78 })
  );
  holoRing.position.copy(holoOrb.position);
  holoRing.rotation.x = Math.PI / 3;
  root.add(holoRing);

  // Purple glowing floor landmark ring in central walkway
  const walkwayRingMat = new THREE.MeshBasicMaterial({ color: 0x7c3aed, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  const walkwayRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.45, 48), walkwayRingMat);
  walkwayRing.rotation.x = -Math.PI / 2;
  walkwayRing.position.set(0, 0.025, 0.6);
  root.add(walkwayRing);

  // Decorative plants
  [[-13.8, -8.4], [-13.8, 8.2], [1.6, -8.2], [13.5, 8.2], [13.4, -8.2]].forEach(([px, pz]) => buildPlant(root, px, pz, 1.0));

  return { root, holoOrb, holoRing, walkwayRing, walkwayRingMat };
}
