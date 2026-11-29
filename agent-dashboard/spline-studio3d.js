// Spline-Style True 3D WebGL Agent Studio (Three.js PBR Clay + Studio Lighting + 360 Orbit)
import * as THREE from './three.module.min.js';

const STATION_POS = {
  'foreman':               { x:  -4, z:  -4, zone: 'command', buildIdx: 2 },
  'portal-agent':          { x: -26, z:   4, zone: 'portal',  buildIdx: 3 },
  'share-agent':           { x: -11, z:  14, zone: 'portal',  buildIdx: 4 },
  'revival-agent':         { x: -31, z:  19, zone: 'portal',  buildIdx: 5 },
  'kb-agent':              { x: -16, z:  28, zone: 'portal',  buildIdx: 6 },
  'finlab-decision-agent': { x:   4, z: -26, zone: 'finlab',  buildIdx: 7 },
  'finlab-stock-agent':    { x:  14, z: -11, zone: 'finlab',  buildIdx: 8 },
  'finlab-market-agent':   { x:  19, z: -31, zone: 'finlab',  buildIdx: 9 },
  'finlab-risk-agent':     { x:  28, z: -16, zone: 'finlab',  buildIdx: 10 },
  'finlab-platform-agent': { x:  24, z:  -1, zone: 'finlab',  buildIdx: 11 },
  'intern-agent':          { x:   3, z:  13, zone: 'portal',  buildIdx: 12 }
};

const LOUNGE_SLOTS = {
  'finlab-market-agent':   { x: -30.5, z: -18.5, activity: 'basketball', shooter: true },
  'finlab-risk-agent':     { x: -24.5, z: -21.5, activity: 'basketball', shooter: false },
  'portal-agent':          { x: -27.5, z: -14.2, activity: 'basketball', shooter: false },
  'finlab-platform-agent': { x: -34.2, z: -31.8, activity: 'arcade' },
  'finlab-decision-agent': { x: -28.0, z: -34.5, activity: 'arcade' },
  'finlab-stock-agent':    { x: -28.5, z: -27.5, activity: 'gaming' },
  'share-agent':           { x: -20.0, z: -34.0, activity: 'tea' },
  'revival-agent':         { x: -14.8, z: -28.5, activity: 'tea' },
  'kb-agent':              { x: -18.8, z: -22.8, activity: 'tea' },
  'intern-agent':          { x: -14.5, z: -34.2, activity: 'tea' }
};

const FOREMAN_MEET_SLOTS = [
  { x: -4.0, z:  2.8 }, { x:  1.2, z: -0.2 }, { x: -7.8, z:  1.8 },
  { x:  2.4, z: -4.6 }, { x: -1.0, z:  4.6 }, { x: -6.2, z:  5.4 },
  { x:  3.6, z:  2.2 }, { x: -9.5, z: -1.5 }, { x:  0.5, z:  6.4 },
  { x:  4.0, z: -1.8 }
];

const MONGO_POS = { x: 16, z: 16 };

function clamp(v, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function backOut(t) {
  const c = clamp(t, 0, 1);
  const s = 1.70158;
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2);
}
function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function makeFloorLabelTex(text, bgHex, fgHex, borderHex, dashed) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const ctx = c.getContext('2d');
  if (bgHex) { ctx.fillStyle = bgHex; ctx.fillRect(0, 0, 512, 128); }
  if (borderHex) {
    ctx.strokeStyle = borderHex; ctx.lineWidth = 6;
    if (dashed) ctx.setLineDash([16, 12]);
    ctx.strokeRect(8, 8, 496, 112);
    ctx.setLineDash([]);
  }
  ctx.font = '800 32px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillStyle = fgHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCourtTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d97736';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, 476, 348);
  ctx.strokeRect(18, 108, 160, 168);
  ctx.beginPath(); ctx.arc(178, 192, 84, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(70, 192, 225, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTatamiTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a7c47a';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = 'rgba(30, 58, 30, 0.35)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 502);
  ctx.beginPath(); ctx.moveTo(5, 256); ctx.lineTo(251, 256); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  for (let y = 16; y < 500; y += 14) {
    ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(244, y); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStudioGridTex(isLight) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isLight ? '#efe5d4' : '#252c35';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle matte studio paper/clay micro-grain
  ctx.strokeStyle = isLight ? 'rgba(90, 82, 68, 0.055)' : 'rgba(210, 198, 178, 0.05)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 1024; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
  }

  // Curved matte charcoal miniature road loop matching Concept 1 & 4 diorama plinth
  ctx.save();
  ctx.strokeStyle = isLight ? '#3d4146' : '#353c45';
  ctx.lineWidth = 52;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(145, 145, 734, 734, 96);
  } else {
    ctx.rect(145, 145, 734, 734);
  }
  ctx.stroke();

  // Inner road branches toward Foreman hub
  ctx.beginPath();
  ctx.moveTo(512, 145); ctx.lineTo(512, 879);
  ctx.moveTo(145, 512); ctx.lineTo(879, 512);
  ctx.stroke();

  // Crisp oatmeal cream dashed road centerlines
  ctx.strokeStyle = isLight ? '#ede4d3' : '#d5ccbc';
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 18]);
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(145, 145, 734, 734, 96);
  } else {
    ctx.rect(145, 145, 734, 734);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(512, 175); ctx.lineTo(512, 849);
  ctx.moveTo(175, 512); ctx.lineTo(849, 512);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoftShadowTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(32, 24, 14, 0.42)');
  g.addColorStop(0.55, 'rgba(32, 24, 14, 0.18)');
  g.addColorStop(1, 'rgba(32, 24, 14, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function makeUiWindowTex(kind) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 176;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, 256, 176);
  ctx.fillStyle = '#4b6143';
  ctx.fillRect(0, 0, 256, 30);
  ['#f5e6c8', '#d6e3cd', '#e8b99b'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(20 + i * 16, 15, 5, 0, Math.PI * 2); ctx.fill();
  });
  if (kind === 'bars') {
    const heights = [54, 86, 68, 102, 78];
    heights.forEach((h, i) => {
      ctx.fillStyle = i % 2 === 0 ? '#5d7a58' : '#c49042';
      ctx.fillRect(36 + i * 38, 148 - h, 24, h);
    });
  } else {
    ctx.fillStyle = '#d7e2ce';
    ctx.fillRect(22, 46, 86, 56);
    ctx.fillStyle = '#c49042';
    ctx.fillRect(122, 48, 110, 16);
    ctx.fillStyle = '#8d9288';
    ctx.fillRect(122, 74, 88, 12);
    ctx.fillRect(22, 116, 210, 12);
    ctx.fillRect(22, 138, 160, 12);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeQuestionTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2f3337';
  ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fffdf8';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#fffdf8';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSplineStudio3D(canvasEl, overlayEl, callbacks) {
  if (!canvasEl || !overlayEl) return { ok: false, reason: 'missing-dom' };

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (err) {
    return { ok: false, reason: String(err) };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.5, 420);

  const matCache = new Map();
  function clay(hex, opts) {
    const o = opts || {};
    const rough = o.rough ?? 0.82;
    const metal = o.metal ?? 0.0;
    const key = hex + '|' + rough + '|' + metal + '|' + (o.emissive ?? '') + '|' + (o.opacity ?? 1);
    if (matCache.has(key)) return matCache.get(key);
    const m = new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex),
      roughness: rough,
      metalness: metal,
      emissive: o.emissive ? new THREE.Color(o.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: o.emissiveInt ?? (o.emissive ? 0.45 : 0),
      transparent: o.opacity != null && o.opacity < 1,
      opacity: o.opacity ?? 1
    });
    matCache.set(key, m);
    return m;
  }

  function addBox(parent, w, h, d, x, y, z, mat, noShadow) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (!noShadow) { mesh.castShadow = true; mesh.receiveShadow = true; }
    else { mesh.receiveShadow = true; }
    parent.add(mesh);
    return mesh;
  }

  function addCyl(parent, rt, rb, h, x, y, z, mat, seg) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 18), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addSphere(parent, r, x, y, z, mat, seg) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg || 18, seg || 14), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addCapsule(parent, r, len, x, y, z, mat, capSeg, radSeg) {
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, capSeg || 8, radSeg || 14), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const softShadowTex = makeSoftShadowTex();
  const questionTex = makeQuestionTex();
  const uiCardMatA = new THREE.MeshBasicMaterial({ map: makeUiWindowTex('bars') });
  const uiCardMatB = new THREE.MeshBasicMaterial({ map: makeUiWindowTex('summary') });

  // Soft Warm Matte-Clay Studio Lighting
  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0xc7bba4, 1.32);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.46);
  keyLight.position.set(34, 62, 30);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -56;
  keyLight.shadow.camera.right = 56;
  keyLight.shadow.camera.top = 56;
  keyLight.shadow.camera.bottom = -56;
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 165;
  keyLight.shadow.bias = -0.0008;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xf6e8cf, 0.52);
  rimLight.position.set(-46, 36, -34);
  scene.add(rimLight);

  const mongoLight = new THREE.PointLight(0x5d8f66, 0.9, 28, 1.5);
  mongoLight.position.set(MONGO_POS.x, 8.2, MONGO_POS.z);
  scene.add(mongoLight);

  const foremanLight = new THREE.PointLight(0xf4ce8c, 1.05, 30, 1.5);
  foremanLight.position.set(-4, 7.6, -4);
  scene.add(foremanLight);

  const world = new THREE.Group();
  scene.add(world);

  const gridTexDark = makeStudioGridTex(false);
  const gridTexLight = makeStudioGridTex(true);

  const themeRefs = {
    slabMat: new THREE.MeshStandardMaterial({ map: gridTexLight, roughness: 0.86, metalness: 0.0 }),
    slabSideMat: clay('#d2c4aa', { rough: 0.88 }),
    zoneCmdMat: new THREE.MeshStandardMaterial({ color: 0xe6d4b5, roughness: 0.86 }),
    zonePortalMat: new THREE.MeshStandardMaterial({ color: 0xd6e1cf, roughness: 0.86 }),
    zoneFinlabMat: new THREE.MeshStandardMaterial({ color: 0xded3be, roughness: 0.86 }),
    zoneLoungeMat: new THREE.MeshStandardMaterial({ color: 0xe8d8bf, roughness: 0.86 }),
    briefMat: new THREE.MeshBasicMaterial({
      map: makeFloorLabelTex('📋 工頭派工／匯報區', 'rgba(180,130,60,0.12)', '#6b4714', 'rgba(146,102,34,0.55)', true),
      transparent: true
    }),
    signMats: []
  };

  // Floor Slab & Zones
  const floorGroup = new THREE.Group();
  world.add(floorGroup);

  const slabMesh = new THREE.Mesh(
    new THREE.BoxGeometry(76, 1.8, 76),
    [
      themeRefs.slabSideMat, themeRefs.slabSideMat,
      themeRefs.slabMat, themeRefs.slabSideMat,
      themeRefs.slabSideMat, themeRefs.slabSideMat
    ]
  );
  slabMesh.position.set(-4, -0.9, -4);
  slabMesh.receiveShadow = true;
  floorGroup.add(slabMesh);

  addBox(floorGroup, 29, 0.28, 29, -25.5, 0.14, -25.5, themeRefs.zoneLoungeMat, true);
  addBox(floorGroup, 17, 0.12, 12.3, -30, 0.32, -18.35, new THREE.MeshStandardMaterial({ map: makeCourtTex(), roughness: 0.52 }), true);
  addBox(floorGroup, 9.3, 0.12, 18, -16.85, 0.32, -29.5, new THREE.MeshStandardMaterial({ map: makeTatamiTex(), roughness: 0.72 }), true);
  addBox(floorGroup, 17, 0.28, 18, -1.5, 0.14, -1, themeRefs.zoneCmdMat, true);

  const briefPlane = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 5.2), themeRefs.briefMat);
  briefPlane.rotation.x = -Math.PI / 2;
  briefPlane.position.set(-2.4, 0.31, 3.3);
  floorGroup.add(briefPlane);

  addBox(floorGroup, 32, 0.28, 35, -23, 0.14, 14.5, themeRefs.zonePortalMat, true);
  addBox(floorGroup, 35, 0.28, 44, 14.5, 0.14, -17, themeRefs.zoneFinlabMat, true);

  function addZoneSign(text, x, z, w, h, rotY, darkCol, lightCol) {
    const m = new THREE.MeshBasicMaterial({
      map: makeFloorLabelTex(text, null, darkCol, null, false),
      transparent: true
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    pl.rotation.x = -Math.PI / 2;
    pl.rotation.z = rotY || 0;
    pl.position.set(x, 0.32, z);
    floorGroup.add(pl);
    themeRefs.signMats.push({ mat: m, text, darkCol, lightCol });
  }
  addZoneSign('🏀🎮🍵 LOUNGE · 休閒區', -25.5, -12.1, 18, 3.6, 0, '#fdba74', '#9a3412');
  addZoneSign('🏮 PORTAL 夜市工作區', -23.5, 30.2, 19, 3.8, 0, '#cbd5e1', '#1e293b');
  addZoneSign('🏮 FINLAB 夜市工作區', 30.0, -16.5, 19, 3.8, Math.PI / 2, '#cbd5e1', '#1e293b');

  // Lounge Facilities
  const loungeGroup = new THREE.Group();
  world.add(loungeGroup);
  const loungeAnim = { steamPuffs: [], bballMesh: null };

  {
    const g = new THREE.Group();
    g.position.set(-37.2, 0.35, -18.4);
    addBox(g, 2.0, 1.2, 2.2, 0, 0.6, 0, clay('#1e293b'));
    addCyl(g, 0.24, 0.28, 6.8, 0, 3.8, 0, clay('#94a3b8', { metal: 0.45, rough: 0.28 }));
    addBox(g, 1.8, 0.36, 0.4, 0.85, 6.9, 0, clay('#94a3b8', { metal: 0.45 }));
    addBox(g, 0.22, 2.8, 3.8, 1.65, 6.8, 0, clay('#f8fafc', { opacity: 0.82, rough: 0.15 }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.1, 10, 22), clay('#ea580c', { rough: 0.35 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(2.45, 5.95, 0);
    g.add(rim);
    addCyl(g, 0.68, 0.42, 1.05, 2.45, 5.38, 0, clay('#f8fafc', { opacity: 0.72 }));
    loungeGroup.add(g);
    loungeAnim.bballMesh = addSphere(loungeGroup, 0.56, -29.5, 2.2, -18.4, clay('#f97316', { rough: 0.52 }));
  }

  [
    { x: -35.8, z: -35.5, col: '#2563eb', glow: '#38bdf8' },
    { x: -29.2, z: -37.2, col: '#7c3aed', glow: '#c084fc' }
  ].forEach((cfg) => {
    const g = new THREE.Group();
    g.position.set(cfg.x, 0.28, cfg.z);
    addBox(g, 2.7, 2.6, 2.4, 0, 1.3, 0, clay(cfg.col));
    addBox(g, 2.7, 0.55, 2.9, 0, 2.85, 0.2, clay('#0f172a'));
    addCyl(g, 0.09, 0.09, 0.5, -0.55, 3.35, 1.15, clay('#cbd5e1', { metal: 0.5 }), 10);
    addSphere(g, 0.22, -0.55, 3.65, 1.15, clay('#ef4444', { emissive: '#ef4444', emissiveInt: 0.5 }), 12);
    addSphere(g, 0.15, 0.35, 3.18, 1.2, clay('#22c55e', { emissive: '#22c55e', emissiveInt: 0.5 }), 10);
    addSphere(g, 0.15, 0.75, 3.18, 1.1, clay('#facc15', { emissive: '#facc15', emissiveInt: 0.5 }), 10);
    addBox(g, 2.7, 2.6, 2.1, 0, 4.4, -0.2, clay(cfg.col));
    addBox(g, 2.1, 1.9, 0.12, 0, 4.4, 0.88, clay(cfg.glow, { emissive: cfg.glow, emissiveInt: 0.95, rough: 0.15 }), true);
    addBox(g, 2.7, 0.62, 2.3, 0, 6.0, -0.05, clay('#facc15', { emissive: '#eab308', emissiveInt: 0.55 }));
    loungeGroup.add(g);
  });

  {
    const g = new THREE.Group();
    g.position.set(-28.5, 0.28, -25.6);
    addBox(g, 4.2, 1.0, 2.2, 0, 0.6, 0, clay('#9333ea', { rough: 0.62 }));
    addBox(g, 4.2, 1.15, 0.75, 0, 1.55, 0.72, clay('#a855f7', { rough: 0.62 }));
    loungeGroup.add(g);
  }

  {
    const g = new THREE.Group();
    g.position.set(-17.2, 0.38, -28.8);
    const woodM = clay('#b67d4a', { rough: 0.55 });
    [[-2.1, -1.6], [2.1, -1.6], [-2.1, 1.6], [2.1, 1.6]].forEach(([lx, lz]) => addBox(g, 0.38, 1.15, 0.38, lx, 0.58, lz, woodM));
    addBox(g, 5.2, 0.38, 4.2, 0, 1.32, 0, clay('#e7d3b0', { rough: 0.48 }));
    addSphere(g, 0.64, 0, 1.95, 0, clay('#c2643d', { rough: 0.4 }));
    addCyl(g, 0.3, 0.32, 0.18, 0, 2.55, 0, clay('#a8512f'));
    const cupM = clay('#34d399', { rough: 0.3 });
    [[-1.35, -0.8], [1.35, -0.8], [-1.35, 0.9], [1.35, 0.9]].forEach(([cx, cz]) => addCyl(g, 0.26, 0.22, 0.44, cx, 1.72, cz, cupM, 12));
    for (let s = 0; s < 3; s++) {
      const puffMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.9 });
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), puffMat);
      puff.position.set(0, 2.8 + s * 0.75, 0);
      g.add(puff);
      loungeAnim.steamPuffs.push({ mesh: puff, mat: puffMat, phase: s / 3 });
    }
    loungeGroup.add(g);
  }

  // Sculpted Matte-Clay Potted Olive Plants around Diorama Plinth Corners
  [[-13.2, -37.4], [-13.2, -13.4], [-38.5, 29.0], [29.5, -36.0], [29.5, 29.5], [-38.5, -38.5]].forEach(([px, pz]) => {
    const g = new THREE.Group();
    g.position.set(px, 0.28, pz);
    addCyl(g, 1.15, 0.88, 1.55, 0, 0.78, 0, clay('#efe5d4', { rough: 0.86 }), 20);
    addCyl(g, 1.0, 1.0, 0.14, 0, 1.52, 0, clay('#544332', { rough: 0.94 }), 18);
    const stemM = clay('#6e553b', { rough: 0.88 });
    addCapsule(g, 0.14, 1.2, 0, 2.0, 0, stemM, 6, 10);
    const leafA = clay('#58744e', { rough: 0.84 });
    const leafB = clay('#6b885d', { rough: 0.84 });
    [[0, 3.25, 0, 1.05, leafA], [0.72, 2.85, -0.38, 0.72, leafB], [-0.68, 2.95, 0.42, 0.72, leafB], [0.25, 2.55, 0.65, 0.58, leafA]].forEach(([lx, ly, lz, lr, lm]) => {
      const lf = addSphere(g, lr, lx, ly, lz, lm, 14);
      lf.scale.set(1.08, 0.78, 1.08);
    });
    loungeGroup.add(g);
  });

  // MongoDB Data Core Tower
  const mongoGroup = new THREE.Group();
  mongoGroup.position.set(MONGO_POS.x, 0, MONGO_POS.z);
  world.add(mongoGroup);
  addBox(mongoGroup, 7.2, 1.0, 7.2, 0, 0.5, 0, clay('#334155', { metal: 0.25 }));
  addCyl(mongoGroup, 2.9, 3.1, 0.55, 0, 1.25, 0, clay('#d97706', { metal: 0.45, rough: 0.3 }), 24);
  const darkCoreM = clay('#1e293b', { metal: 0.28, rough: 0.35 });
  const mongoRingM = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.85, roughness: 0.25 });
  [2.25, 3.85, 5.45].forEach((yy) => addCyl(mongoGroup, 2.55, 2.55, 1.15, 0, yy, 0, darkCoreM, 24));
  [3.02, 4.62].forEach((yy) => addCyl(mongoGroup, 2.66, 2.66, 0.3, 0, yy, 0, mongoRingM, 24));
  addCyl(mongoGroup, 1.85, 2.0, 0.42, 0, 6.26, 0, clay('#94a3b8', { metal: 0.5, rough: 0.28 }), 20);
  const mongoOrbMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x34d399, emissiveIntensity: 1.2, roughness: 0.15 });
  const mongoOrb = addSphere(mongoGroup, 0.84, 0, 7.15, 0, mongoOrbMat, 20);
  const mongoSignMat = new THREE.MeshBasicMaterial({
    map: makeFloorLabelTex('MONGO · REV #0', '#0f172a', '#4ade80', '#334155', false)
  });
  const mongoSign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), mongoSignMat);
  mongoSign.position.set(0, 1.1, 3.68);
  mongoGroup.add(mongoSign);
  let lastMongoSignText = '';

  // Workshops & Energy Conduits
  const workshopRoot = new THREE.Group();
  world.add(workshopRoot);
  const workshops = {};

  function addLanternPair(g, yH, zPos) {
    const lanM = clay('#ef4444', { emissive: '#f97316', emissiveInt: 0.45, rough: 0.3 });
    addSphere(g, 0.44, -2.7, yH, zPos, lanM, 12);
    addSphere(g, 0.44,  2.7, yH, zPos, lanM, 12);
  }

  function buildWorkshop(agent) {
    const pos = STATION_POS[agent.id];
    if (!pos) return null;
    const isForeman = agent.id === 'foreman';
    const baseY = isForeman ? 0.55 : 0.28;
    const g = new THREE.Group();
    g.position.set(pos.x, baseY, pos.z);
    workshopRoot.add(g);

    const redM = clay('#dc2626');
    const woodM = clay('#b67d4a', { rough: 0.52 });
    const darkM = clay('#1e293b', { metal: 0.2 });
    const whiteM = clay('#f8fafc', { rough: 0.36 });
    const glassM = clay('#bae6fd', { opacity: 0.34, rough: 0.14 });
    const sk = agent.spriteKey;

    const beaconMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9, roughness: 0.2 });
    let animTick = null;

    if (sk === 'foreman') {
      const birchM = clay('#dfc8a8', { rough: 0.82 });
      const oliveDeskM = clay('#5a6e4c', { rough: 0.86 });
      const creamDeskM = clay('#fffdf8', { rough: 0.84 });
      addBox(g, 8.8, 0.5, 5.8, 0, -0.25, -0.3, birchM);
      // Warm birch executive desk + drawer pedestal
      addBox(g, 6.8, 0.34, 2.8, 0, 2.25, 0.25, birchM);
      addBox(g, 1.55, 2.05, 2.3, -2.35, 1.02, 0.25, birchM);
      addBox(g, 0.45, 2.05, 2.3, 2.9, 1.02, 0.25, birchM);
      // Monitor & mug & stack of cream reports
      addBox(g, 2.35, 1.5, 0.18, 0, 3.35, 0.35, clay('#363a3e', { rough: 0.78 }));
      addBox(g, 0.35, 0.55, 0.22, 0, 2.6, 0.35, clay('#4e5256'));
      addCyl(g, 0.28, 0.24, 0.5, 2.1, 2.68, 0.65, creamDeskM, 14);
      addBox(g, 1.25, 0.32, 0.9, -2.0, 2.58, 0.55, oliveDeskM);
      // Two floating cream UI dashboard cards with olive headers behind Foreman
      [
        { x: -2.3, y: 4.9, z: -2.0, mat: uiCardMatB },
        { x:  2.2, y: 5.05, z: -2.0, mat: uiCardMatA }
      ].forEach((pnl) => {
        const card = addBox(g, 3.8, 2.6, 0.18, pnl.x, pnl.y, pnl.z, creamDeskM);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(3.65, 2.45), pnl.mat);
        face.position.set(pnl.x, pnl.y, pnl.z + 0.11);
        g.add(face);
        void card;
      });
    } else if (sk === 'portal') {
      addBox(g, 6.6, 1.5, 2.9, 0, 0.75, -0.75, whiteM);
      addBox(g, 5.9, 0.24, 2.25, 0, 1.46, -0.75, clay('#38bdf8', { emissive: '#0284c7', emissiveInt: 0.35, roughness: 0.15 }), true);
      const fishes = [];
      for (let i = 0; i < 5; i++) {
        fishes.push(addSphere(g, 0.22, 0, 1.62, -0.75, clay(i % 2 === 0 ? '#f97316' : '#facc15', { rough: 0.3 }), 10));
      }
      addCyl(g, 0.5, 0.38, 0.44, 2.3, 1.72, 0.1, redM, 14);
      addBox(g, 0.26, 3.3, 0.26, -3.0, 3.15, -2.05, woodM);
      addBox(g, 0.26, 3.3, 0.26,  3.0, 3.15, -2.05, woodM);
      addBox(g, 6.6, 0.52, 0.75, 0, 4.9, -1.95, redM);
      addLanternPair(g, 4.2, -1.55);
      animTick = (t, active) => {
        fishes.forEach((f, idx) => {
          const ang = t * (active ? 2.5 : 0.9) + idx * 1.25;
          f.position.set(Math.cos(ang) * 1.9, 1.64 + Math.sin(ang * 2) * 0.05, -0.75 + Math.sin(ang * 1.3) * 0.65);
        });
      };
    } else if (sk === 'share') {
      addBox(g, 6.4, 5.4, 0.65, 0, 2.7, -1.8, woodM);
      addBox(g, 6.6, 0.55, 1.1, 0, 5.55, -1.75, redM);
      addBox(g, 6.2, 1.8, 0.8, 0, 0.9, 0.05, redM);
      const bCols = ['#ef4444', '#facc15', '#3b82f6', '#22c55e', '#ec4899', '#a855f7'];
      const balloons = [];
      for (let bi = 0; bi < 12; bi++) {
        balloons.push(addSphere(g, 0.4, -2.25 + (bi % 4) * 1.5, 2.0 + Math.floor(bi / 4) * 1.15, -1.25, clay(bCols[bi % bCols.length], { rough: 0.28 }), 12));
      }
      addLanternPair(g, 4.9, -1.15);
      animTick = (t, active) => {
        const popIdx = active ? (Math.floor(t * 2.5) % 12) : -1;
        balloons.forEach((b, idx) => { b.visible = idx !== popIdx; });
      };
    } else if (sk === 'revival') {
      addBox(g, 6.4, 1.1, 2.5, 0, 0.55, -1.05, redM);
      addBox(g, 5.6, 0.95, 1.6, 0, 1.55, -1.4, redM);
      addBox(g, 4.6, 0.9, 0.9, 0, 2.48, -1.65, redM);
      const pCols = ['#22c55e', '#38bdf8', '#facc15', '#ec4899', '#a855f7'];
      for (let pi = 0; pi < 5; pi++) addCyl(g, 0.22, 0.24, 1.1, -2.2 + pi * 1.1, 1.65, -0.25, clay(pCols[pi]), 10);
      for (let pj = 0; pj < 4; pj++) addCyl(g, 0.24, 0.26, 1.15, -1.65 + pj * 1.1, 2.6, -1.05, clay(pCols[(pj + 2) % 5]), 10);
      addCyl(g, 0.42, 0.34, 1.2, 0, 3.55, -1.65, clay('#fbbf24', { metal: 0.5, rough: 0.25 }), 14);
      addLanternPair(g, 4.4, -1.85);
    } else if (sk === 'kb') {
      addBox(g, 6.2, 2.2, 2.7, 0, 1.1, -0.85, woodM);
      addBox(g, 5.7, 2.55, 1.1, 0, 3.45, -1.5, clay('#1e293b', { rough: 0.4 }));
      const marble = addSphere(g, 0.24, 0, 3.2, -0.85, clay('#facc15', { emissive: '#facc15', emissiveInt: 0.8 }), 12);
      addCyl(g, 0.16, 0.16, 1.1, 2.1, 1.9, 0.75, whiteM, 10).rotation.x = Math.PI / 2;
      addLanternPair(g, 5.0, -1.5);
      animTick = (t, active) => {
        const mp = (t * (active ? 1.8 : 0.45)) % 1;
        marble.position.set(Math.sin(mp * 16) * 1.85, 2.55 + mp * 1.85, -0.86);
      };
    } else if (sk === 'decision') {
      addBox(g, 6.4, 2.2, 1.0, 0, 1.1, -1.7, darkM);
      addBox(g, 6.4, 3.0, 0.45, 0, 3.7, -1.95, darkM);
      addBox(g, 6.6, 0.55, 1.05, 0, 5.38, -1.75, clay('#facc15'));
      addBox(g, 6.0, 1.85, 0.75, 0, 0.92, 0.25, woodM);
      const targets = [];
      for (let ti = 0; ti < 5; ti++) {
        targets.push(addBox(g, 0.55, 1.12, 0.28, -2.2 + ti * 1.1, 2.86, -1.4, clay(ti % 2 === 0 ? '#ef4444' : '#facc15'), true));
      }
      addLanternPair(g, 4.75, -1.3);
      animTick = (t, active) => {
        const downIdx = active ? (Math.floor(t * 2.2) % 5) : -1;
        targets.forEach((tg, idx) => { tg.scale.y = idx === downIdx ? 0.25 : 1.0; });
      };
    } else if (sk === 'stock') {
      addBox(g, 4.6, 2.45, 2.7, 0, 1.22, -0.75, clay('#db2777'));
      addBox(g, 4.4, 3.2, 2.5, 0, 4.05, -0.75, glassM);
      const plushCols = ['#facc15', '#38bdf8', '#4ade80', '#fb923c', '#c084fc'];
      for (let pl = 0; pl < 5; pl++) addSphere(g, 0.42, -1.4 + pl * 0.7, 2.9, -0.75 + (pl % 2) * 0.45, clay(plushCols[pl]), 12);
      const claw = new THREE.Group();
      addCyl(claw, 0.08, 0.08, 1.4, 0, 0.7, 0, clay('#cbd5e1', { metal: 0.5 }), 8);
      addCyl(claw, 0.48, 0.16, 0.55, 0, 0, 0, clay('#cbd5e1', { metal: 0.5 }), 10);
      claw.position.set(0, 4.4, -0.75);
      g.add(claw);
      addBox(g, 4.7, 0.62, 2.8, 0, 5.95, -0.75, clay('#0284c7', { emissive: '#38bdf8', emissiveInt: 0.45 }));
      animTick = (t, active) => {
        const cx = active ? Math.sin(t * 2.1) * 1.35 : 0;
        const drop = active ? (0.5 + 0.5 * Math.sin(t * 3.4)) * 1.15 : 0;
        claw.position.set(cx, 4.55 - drop, -0.75);
      };
    } else if (sk === 'market') {
      addBox(g, 6.2, 2.15, 2.7, 0, 1.08, -0.75, redM);
      const tiles = [];
      for (let mr = 0; mr < 3; mr++) {
        for (let mc = 0; mc < 6; mc++) {
          const tm = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0x000000, roughness: 0.35 });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.52), tm);
          mesh.position.set(-2.2 + mc * 0.88, 2.25, -1.5 + mr * 0.72);
          g.add(mesh);
          tiles.push(tm);
        }
      }
      addLanternPair(g, 4.2, -1.75);
      animTick = (t, active) => {
        const lit = active ? (Math.floor(t * 3.0) % tiles.length) : -1;
        tiles.forEach((tm, idx) => {
          tm.emissive.setHex(idx === lit ? 0xfacc15 : 0x000000);
          tm.emissiveIntensity = idx === lit ? 1.1 : 0;
        });
      };
    } else if (sk === 'risk') {
      addBox(g, 5.6, 2.25, 2.6, 0, 1.12, -0.7, clay('#eab308'));
      addBox(g, 5.6, 2.2, 0.6, 0, 3.35, -1.75, redM);
      const mPos = [[-1.5, -0.9], [0, -0.9], [1.5, -0.9], [-0.8, 0.0], [0.8, 0.0]];
      const moles = [];
      const moleM = clay('#854d27', { rough: 0.5 });
      mPos.forEach(([mx, mz]) => {
        addCyl(g, 0.44, 0.44, 0.12, mx, 2.28, mz, clay('#0f172a'), 12);
        const mg = new THREE.Group();
        addCyl(mg, 0.31, 0.31, 0.9, 0, 0.45, 0, moleM, 12);
        addSphere(mg, 0.31, 0, 0.9, 0, moleM, 12);
        mg.position.set(mx, 2.0, mz);
        g.add(mg);
        moles.push(mg);
      });
      addLanternPair(g, 4.65, -1.55);
      animTick = (t, active) => {
        moles.forEach((mg, idx) => {
          const pop = active ? Math.max(0, Math.sin(t * 5.2 + idx * 1.7)) : (idx % 2 === 0 ? 0.55 : 0);
          mg.position.y = 1.65 + pop * 0.72;
        });
      };
    } else if (sk === 'platform') {
      addBox(g, 6.2, 5.5, 0.8, 0, 2.75, -1.8, clay('#2563eb'));
      const cells = [];
      for (let sq = 0; sq < 9; sq++) {
        const cm = new THREE.MeshStandardMaterial({ color: sq % 2 === 0 ? 0xf8fafc : 0xfde047, roughness: 0.35 });
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.25, 0.16), cm);
        box.position.set(-1.85 + (sq % 3) * 1.85, 4.1 - Math.floor(sq / 3) * 1.45, -1.35);
        g.add(box);
        cells.push({ box, cm, baseCol: sq % 2 === 0 ? 0xf8fafc : 0xfde047 });
      }
      addCyl(g, 0.65, 0.55, 1.25, 2.5, 0.65, 0.4, whiteM, 14);
      addSphere(g, 0.25, 2.35, 1.42, 0.35, whiteM, 10);
      addSphere(g, 0.25, 2.7, 1.42, 0.45, whiteM, 10);
      addLanternPair(g, 5.6, -1.5);
      animTick = (t, active) => {
        const hit = active ? (Math.floor(t * 2.0) % 9) : -1;
        cells.forEach((c, idx) => { c.cm.color.setHex(idx === hit ? 0x1e293b : c.baseCol); });
      };
    } else if (sk === 'intern') {
      addCyl(g, 2.35, 2.45, 1.5, -0.5, 0.75, -0.8, clay('#06b6d4'), 22);
      addCyl(g, 2.05, 2.05, 0.22, -0.5, 1.45, -0.8, clay('#38bdf8', { roughness: 0.18 }), 22);
      const yCols = ['#f472b6', '#facc15', '#a78bfa', '#4ade80', '#fb923c'];
      const yoyos = [];
      for (let yi = 0; yi < 5; yi++) yoyos.push(addSphere(g, 0.4, -0.5, 1.85, -0.8, clay(yCols[yi], { roughness: 0.25 }), 12));
      addBox(g, 1.3, 2.3, 1.4, 2.5, 1.15, -0.9, woodM);
      addBox(g, 1.1, 0.22, 1.1, 2.5, 2.4, -0.9, whiteM);
      addLanternPair(g, 4.3, -1.75);
      animTick = (t, active) => {
        yoyos.forEach((yo, yi) => {
          const ang = yi * 1.25 + t * (active ? 0.95 : 0.28);
          yo.position.set(-0.5 + Math.cos(ang) * 1.15, 1.85 + Math.sin(t * 3.8 + yi) * 0.14, -0.8 + Math.sin(ang) * 1.05);
        });
      };
    }

    // Status beacon post on corner of every workshop
    addCyl(g, 0.2, 0.22, 1.4, -3.3, 0.7, 1.6, clay('#94a3b8', { metal: 0.4 }), 10);
    addSphere(g, 0.34, -3.3, 1.55, 1.6, beaconMat, 14);

    workshops[agent.id] = { group: g, baseY, buildIdx: pos.buildIdx, beaconMat, animTick };
  }

  // Energy Conduits connecting Mongo Core <-> Foreman & Agents
  const conduitGroup = new THREE.Group();
  world.add(conduitGroup);
  const conduits = {};

  function buildConduitPipe(from, to) {
    const mx = (from.x + to.x) * 0.5;
    const pts = [
      new THREE.Vector3(from.x, 0.36, from.z),
      new THREE.Vector3(mx, 0.32, from.z),
      new THREE.Vector3(mx, 0.32, to.z),
      new THREE.Vector3(to.x, 0.36, to.z)
    ];
    const g = new THREE.Group();
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x000000, roughness: 0.35, metalness: 0.2 });
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dist = a.distanceTo(b);
      if (dist < 0.01) continue;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, dist, 8), pipeMat);
      seg.position.copy(a).add(b).multiplyScalar(0.5);
      seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      g.add(seg);
    }
    const pulseMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x4ade80, emissiveIntensity: 1.4, roughness: 0.1 });
    const pulseOrb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), pulseMat);
    pulseOrb.visible = false;
    g.add(pulseOrb);
    conduitGroup.add(g);
    return { group: g, pts, pipeMat, pulseOrb, pulseMat };
  }

  function samplePath3D(pts, t) {
    let total = 0;
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const d = pts[i].distanceTo(pts[i + 1]);
      segs.push(d); total += d;
    }
    let target = clamp(t, 0, 1) * total, acc = 0;
    for (let j = 0; j < segs.length; j++) {
      if (acc + segs[j] >= target || j === segs.length - 1) {
        const frac = segs[j] > 0.001 ? (target - acc) / segs[j] : 0;
        return pts[j].clone().lerp(pts[j + 1], frac);
      }
      acc += segs[j];
    }
    return pts[pts.length - 1].clone();
  }

  // Actors (3D Clay Figurines + 3D TONG Puppy Digital Twin) & State Machine
  const actorRoot = new THREE.Group();
  world.add(actorRoot);
  const actors = {};
  const calloutEls = {};
  const labelEls = {};
  let builtAgentKey = '';

  const CLAY_ROLES = {
    foreman:  { outfit: '#C6B092', tie: '#4A5D3B', hair: '#4A392E', hairStyle: 'sidepart', glasses: false, prop: 'clipboard' },
    portal:   { outfit: '#4B5868', tie: '#8C4B47', hair: '#2F2C2B', hairStyle: 'sidepart', glasses: false, prop: 'map' },
    share:    { outfit: '#6B846B', tie: null,      hair: '#5B4334', hairStyle: 'bob',      glasses: true,  prop: 'notebook' },
    revival:  { outfit: '#7E6B84', tie: null,      hair: '#5A3E2D', hairStyle: 'ponytail', glasses: false, prop: 'book' },
    kb:       { outfit: '#59748C', tie: null,      hair: '#37333D', hairStyle: 'bun',      glasses: true,  prop: 'books' },
    decision: { outfit: '#5A7C73', tie: '#445E56', hair: '#3E4145', hairStyle: 'sidepart', glasses: false, prop: 'radar' },
    stock:    { outfit: '#B26346', tie: null,      hair: '#4D382B', hairStyle: 'sidepart', glasses: true,  prop: 'kline' },
    market:   { outfit: '#C29148', tie: null,      hair: '#36302B', hairStyle: 'sidepart', glasses: false, prop: 'compass' },
    risk:     { outfit: '#4A5362', tie: '#9E854E', hair: '#2E3035', hairStyle: 'sidepart', glasses: false, prop: 'shield' },
    platform: { outfit: '#52728A', tie: null,      hair: '#3D454F', hairStyle: 'sidepart', glasses: true,  prop: 'cube' }
  };

  function buildActorMesh(agent) {
    const g = new THREE.Group();
    const isDog = agent.spriteKey === 'intern';
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x4b6143, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.72, 2.22, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.06;
    ring.visible = false;
    g.add(ring);

    // Soft studio contact AO shadow under feet
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, depthWrite: false })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.04;
    g.add(shadowPlane);

    const bodyGroup = new THREE.Group();
    g.add(bodyGroup);

    // Floating '?' badge shown when status is blocked
    const blockedCue = new THREE.Sprite(new THREE.SpriteMaterial({ map: questionTex, transparent: true }));
    blockedCue.position.set(0, isDog ? 4.4 : 6.1, 0);
    blockedCue.scale.set(1.25, 1.25, 1.25);
    blockedCue.visible = false;
    g.add(blockedCue);

    let legL = null, legR = null, armL = null, armR = null, tail = null;

    if (isDog) {
      const furMain = clay('#d99b58', { rough: 0.84 });
      const furCream = clay('#f7efe2', { rough: 0.86 });
      const collarM = clay('#4d8b84', { rough: 0.78 });
      const brassM = clay('#d4af5a', { rough: 0.65 });
      const darkNoseM = clay('#26282a', { rough: 0.72 });

      // Sitting sculpted matte-clay Shiba Inu body + cream chest
      const torso = addCapsule(bodyGroup, 0.78, 0.72, 0, 1.28, -0.05, furMain, 10, 16);
      torso.scale.set(1.0, 1.0, 1.18);
      addSphere(bodyGroup, 0.64, 0, 1.38, 0.46, furCream, 14);
      // 4 sculpted paws + hind thighs
      addSphere(bodyGroup, 0.48, -0.58, 0.88, -0.25, furMain, 12);
      addSphere(bodyGroup, 0.48,  0.58, 0.88, -0.25, furMain, 12);
      legL = addCapsule(bodyGroup, 0.22, 0.65, -0.36, 0.56, 0.62, furMain, 6, 12);
      legR = addCapsule(bodyGroup, 0.22, 0.65,  0.36, 0.56, 0.62, furMain, 6, 12);
      addSphere(bodyGroup, 0.23, -0.36, 0.24, 0.72, furCream, 10);
      addSphere(bodyGroup, 0.23,  0.36, 0.24, 0.72, furCream, 10);

      // Curly Shiba arc tail (pivoted for gentle wag)
      tail = new THREE.Group();
      tail.position.set(0, 1.45, -0.82);
      const tailMesh = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 10, 18, Math.PI * 1.35), furMain);
      tailMesh.rotation.y = Math.PI * 0.5;
      tailMesh.rotation.z = 0.35;
      tailMesh.position.set(0, 0.35, -0.18);
      tailMesh.castShadow = true;
      tail.add(tailMesh);
      bodyGroup.add(tail);

      // Teal collar + round brass badge
      addCyl(bodyGroup, 0.64, 0.68, 0.22, 0, 2.02, 0.28, collarM, 18);
      addSphere(bodyGroup, 0.19, 0, 1.88, 0.94, brassM, 12);

      // Smooth Shiba head + cream cheeks/muzzle + maro eyebrow dots + triangular ears
      const headS = addSphere(bodyGroup, 0.92, 0, 2.86, 0.32, furMain, 22);
      headS.scale.set(1.04, 0.95, 0.96);
      const cheeks = addSphere(bodyGroup, 0.72, 0, 2.66, 0.60, furCream, 16);
      cheeks.scale.set(1.12, 0.68, 0.78);
      addSphere(bodyGroup, 0.36, 0, 2.64, 1.06, furCream, 14);
      addSphere(bodyGroup, 0.15, 0, 2.75, 1.38, darkNoseM, 10);
      addSphere(bodyGroup, 0.105, -0.32, 2.95, 1.12, darkNoseM, 10);
      addSphere(bodyGroup, 0.105,  0.32, 2.95, 1.12, darkNoseM, 10);
      addSphere(bodyGroup, 0.08, -0.30, 3.16, 1.08, furCream, 8);
      addSphere(bodyGroup, 0.08,  0.30, 3.16, 1.08, furCream, 8);

      const earL = addCyl(bodyGroup, 0.06, 0.34, 0.78, -0.58, 3.72, 0.24, furMain, 12);
      earL.rotation.z = 0.24;
      const earR = addCyl(bodyGroup, 0.06, 0.34, 0.78,  0.58, 3.72, 0.24, furMain, 12);
      earR.rotation.z = -0.24;
      const inEarL = addCyl(bodyGroup, 0.04, 0.2, 0.48, -0.56, 3.68, 0.32, furCream, 10);
      inEarL.rotation.z = 0.24;
      const inEarR = addCyl(bodyGroup, 0.04, 0.2, 0.48,  0.56, 3.68, 0.32, furCream, 10);
      inEarR.rotation.z = -0.24;
    } else {
      const role = CLAY_ROLES[agent.spriteKey] || CLAY_ROLES.foreman;
      const outfitM = clay(role.outfit, { rough: 0.84 });
      const pantsM = clay('#3a3e42', { rough: 0.86 });
      const shoeM = clay('#473b33', { rough: 0.80 });
      const shirtM = clay('#f5efe3', { rough: 0.84 });
      const skinM = clay('#ebc4a3', { rough: 0.80 });
      const blushM = clay('#e2a596', { rough: 0.85 });
      const hairM = clay(role.hair, { rough: 0.86 });
      const eyeM = clay('#232527', { rough: 0.70 });

      // Hip-pivoted matte capsule legs + sculpted shoes
      legL = new THREE.Group();
      legL.position.set(-0.36, 1.62, 0);
      addCapsule(legL, 0.25, 0.96, 0, -0.74, 0, pantsM, 8, 12);
      const shoeL = addSphere(legL, 0.29, 0, -1.42, 0.14, shoeM, 12);
      shoeL.scale.set(0.95, 0.62, 1.38);
      bodyGroup.add(legL);

      legR = new THREE.Group();
      legR.position.set(0.36, 1.62, 0);
      addCapsule(legR, 0.25, 0.96, 0, -0.74, 0, pantsM, 8, 12);
      const shoeR = addSphere(legR, 0.29, 0, -1.42, 0.14, shoeM, 12);
      shoeR.scale.set(0.95, 0.62, 1.38);
      bodyGroup.add(legR);

      // Tapered sculpted torso + soft rounded shoulders + cream collar + optional tie
      addCyl(bodyGroup, 0.72, 0.80, 1.62, 0, 2.48, 0, outfitM, 20);
      const chest = addSphere(bodyGroup, 0.75, 0, 3.16, 0, outfitM, 16);
      chest.scale.set(1.06, 0.45, 0.82);
      addCyl(bodyGroup, 0.34, 0.22, 0.52, 0, 3.16, 0.48, shirtM, 12);
      if (role.tie) {
        addBox(bodyGroup, 0.18, 0.78, 0.1, 0, 2.74, 0.68, clay(role.tie, { rough: 0.84 }));
      }

      // Shoulder-pivoted capsule arms + matte skin hands + held role prop
      armL = new THREE.Group();
      armL.position.set(-0.96, 3.12, 0);
      addCapsule(armL, 0.22, 0.88, 0, -0.58, 0, outfitM, 8, 12);
      addSphere(armL, 0.21, 0, -1.16, 0, skinM, 12);
      bodyGroup.add(armL);

      armR = new THREE.Group();
      armR.position.set(0.96, 3.12, 0);
      addCapsule(armR, 0.22, 0.88, 0, -0.58, 0, outfitM, 8, 12);
      addSphere(armR, 0.21, 0, -1.16, 0, skinM, 12);
      // Role-specific miniature prop attached cleanly to right hand
      if (role.prop === 'kline') {
        addBox(armR, 0.78, 0.56, 0.1, 0.08, -1.16, 0.42, shirtM);
        addBox(armR, 0.1, 0.26, 0.14, -0.06, -1.18, 0.43, clay('#2d6a3e'));
        addBox(armR, 0.1, 0.32, 0.14,  0.14, -1.14, 0.43, clay('#b9382c'));
      } else if (role.prop === 'books') {
        addBox(armR, 0.68, 0.18, 0.52, -0.08, -1.04, 0.36, clay('#5d7a58'));
        addBox(armR, 0.68, 0.18, 0.52, -0.08, -0.84, 0.36, clay('#c49042'));
      } else if (role.prop === 'shield') {
        addBox(armR, 0.62, 0.72, 0.12, 0.05, -1.14, 0.38, clay('#6b846b'));
      } else {
        addBox(armR, 0.62, 0.78, 0.1, 0.04, -1.14, 0.38, clay('#e2cfb0'));
        addBox(armR, 0.50, 0.64, 0.12, 0.04, -1.14, 0.40, shirtM);
      }
      bodyGroup.add(armR);

      // Smooth neck + 1:4 sculpted oval matte head + ears + bead eyes + blush + optional glasses + hair
      addCyl(bodyGroup, 0.26, 0.30, 0.42, 0, 3.48, 0, skinM, 14);
      const head = addSphere(bodyGroup, 0.94, 0, 4.24, 0, skinM, 24);
      head.scale.set(0.94, 1.02, 0.89);
      addSphere(bodyGroup, 0.20, -0.88, 4.22, 0, skinM, 10);
      addSphere(bodyGroup, 0.20,  0.88, 4.22, 0, skinM, 10);

      // Minimalist bead eyes & subtle rosy blush
      addSphere(bodyGroup, 0.095, -0.30, 4.28, 0.80, eyeM, 10);
      addSphere(bodyGroup, 0.095,  0.30, 4.28, 0.80, eyeM, 10);
      addBox(bodyGroup, 0.18, 0.045, 0.05, -0.30, 4.46, 0.78, hairM);
      addBox(bodyGroup, 0.18, 0.045, 0.05,  0.30, 4.46, 0.78, hairM);
      addSphere(bodyGroup, 0.14, -0.48, 4.08, 0.74, blushM, 10);
      addSphere(bodyGroup, 0.14,  0.48, 4.08, 0.74, blushM, 10);

      if (role.glasses) {
        const frameM = clay('#383634', { rough: 0.65 });
        const glL = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 20), frameM);
        glL.position.set(-0.30, 4.28, 0.86);
        const glR = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 20), frameM);
        glR.position.set( 0.30, 4.28, 0.86);
        bodyGroup.add(glL, glR);
        addBox(bodyGroup, 0.18, 0.04, 0.04, 0, 4.28, 0.86, frameM);
      }

      // Sculpted hair cap + silhouette per role
      const hairCap = addSphere(bodyGroup, 0.92, 0, 4.54, -0.10, hairM, 20);
      hairCap.scale.set(0.98, 0.82, 0.94);
      const bangs = addSphere(bodyGroup, 0.44, 0.22, 4.86, 0.48, hairM, 14);
      bangs.scale.set(1.45, 0.55, 0.72);
      if (role.hairStyle === 'bun') {
        addSphere(bodyGroup, 0.40, 0, 5.18, -0.45, hairM, 14);
      } else if (role.hairStyle === 'bob') {
        addCapsule(bodyGroup, 0.28, 0.72, -0.74, 4.08, -0.22, hairM, 8, 12);
        addCapsule(bodyGroup, 0.28, 0.72,  0.74, 4.08, -0.22, hairM, 8, 12);
      } else if (role.hairStyle === 'ponytail') {
        const tailP = addCapsule(bodyGroup, 0.26, 0.95, 0, 4.02, -0.82, hairM, 8, 12);
        tailP.rotation.x = 0.25;
      }
    }

    g.traverse((obj) => { obj.userData.agentId = agent.id; });
    actorRoot.add(g);
    return { group: g, bodyGroup, ring, legL, legR, armL, armR, tail, blockedCue, isDog };
  }

  let stateData = null;
  let selectedAgentId = null;
  let activeOnly = false;
  let paused = false;
  let demo = null;
  let buildStartMs = performance.now();
  const BUILD_DURATION_MS = 1600;
  let destroyed = false;

  function ensureWorldBuilt(agents) {
    const key = agents.map((a) => a.id).join(',');
    if (key === builtAgentKey) return;
    builtAgentKey = key;

    // Clear old workshops / conduits / actors
    while (workshopRoot.children.length) workshopRoot.remove(workshopRoot.children[0]);
    while (conduitGroup.children.length) conduitGroup.remove(conduitGroup.children[0]);
    while (actorRoot.children.length) actorRoot.remove(actorRoot.children[0]);
    Object.keys(workshops).forEach((k) => delete workshops[k]);
    Object.keys(conduits).forEach((k) => delete conduits[k]);
    Object.keys(actors).forEach((k) => delete actors[k]);

    conduits['__spine'] = buildConduitPipe(MONGO_POS, STATION_POS['foreman']);

    agents.forEach((a) => {
      buildWorkshop(a);
      if (a.id !== 'foreman' && STATION_POS[a.id]) {
        conduits[a.id] = buildConduitPipe(MONGO_POS, STATION_POS[a.id]);
      }
      const meshBundle = buildActorMesh(a);
      const sp = STATION_POS[a.id] || { x: 0, z: 0 };
      actors[a.id] = {
        x: sp.x, z: sp.z, rotY: 0,
        pose: a.id === 'foreman' ? 'work' : 'lounge',
        desiredRole: a.id === 'foreman' ? 'work' : 'lounge',
        waypoints: [], holdUntilMs: 0, walkPhase: 0, bubbleOverride: null,
        initialized: false,
        mesh: meshBundle
      };
    });
  }

  function foremanSlotFor(agentId, agents) {
    let idx = 0;
    for (let i = 0; i < agents.length; i++) {
      if (agents[i].id === 'foreman') continue;
      if (agents[i].id === agentId) break;
      idx++;
    }
    return FOREMAN_MEET_SLOTS[idx % FOREMAN_MEET_SLOTS.length];
  }

  function workStandPos(agentId) {
    const sp = STATION_POS[agentId] || { x: 0, z: 0 };
    if (agentId === 'foreman') return { x: sp.x, z: sp.z - 1.5 };
    return { x: sp.x, z: sp.z + 1.55 };
  }

  function buildCorridorPath(fromX, fromZ, toX, toZ) {
    const pts = [];
    if ((fromX < -10 && fromZ < -10) !== (toX < -10 && toZ < -10)) {
      if (toX < toZ) pts.push({ x: -12.5, z: -4.5 });
      else pts.push({ x: -4.5, z: -12.5 });
    }
    pts.push({ x: toX, z: toZ });
    return pts;
  }

  function queueTrip(actor, steps) {
    actor.waypoints = [];
    let curX = actor.x, curZ = actor.z;
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      const leg = buildCorridorPath(curX, curZ, st.x, st.z);
      for (let k = 0; k < leg.length; k++) {
        const isLast = (k === leg.length - 1);
        actor.waypoints.push({
          x: leg[k].x, z: leg[k].z,
          endPose: isLast ? st.pose : 'walk',
          holdSec: isLast ? (st.holdSec || 0) : 0,
          bubbleOverride: isLast ? (st.bubble || null) : (st.walkBubble || null)
        });
      }
      curX = st.x; curZ = st.z;
    }
  }

  function computeModel() {
    const d = stateData || { agents: [], tasks: [], meta: {} };
    const agents = d.agents || [], tasks = d.tasks || [];
    const agentInfo = {};
    let doingCount = 0, blockedCount = 0, queuedCount = 0;

    agents.forEach((a) => {
      agentInfo[a.id] = { isWorking: false, isBlocked: false, isQueued: false, isDone: a.status === 'done' };
    });
    tasks.forEach((t) => {
      if (t.status === 'in_progress') doingCount++;
      if (t.status === 'blocked') blockedCount++;
      if ((t.status === 'todo' || t.approval === 'approved') && t.dispatch === 'queued') queuedCount++;
      const info = agentInfo[t.agentId];
      if (!info) return;
      if (t.status === 'blocked') info.isBlocked = true;
      if (t.status === 'in_progress') info.isWorking = true;
      if (t.status === 'todo' && t.dispatch === 'queued') info.isQueued = true;
    });
    agents.forEach((a) => {
      const info = agentInfo[a.id];
      if (a.status === 'blocked') info.isBlocked = true;
      if (a.status === 'working') info.isWorking = true;
    });
    return {
      agents, tasks, agentInfo, doingCount, blockedCount, queuedCount,
      revision: (d.meta && d.meta.revision) || 0
    };
  }

  function updateDemoScript(nowMs, agents) {
    if (!demo) {
      if (callbacks && callbacks.onDemoState) callbacks.onDemoState(false, '');
      return;
    }
    const elapsed = (nowMs - demo.startMs) * 0.001;
    const targetAgent = agents.find((a) => a.id === demo.agentId);
    const aName = targetAgent ? targetAgent.name : demo.agentId;
    const actMap = { basketball: '打籃球 🏀', arcade: '打街機 🎮', gaming: '打電動 🎮', tea: '品茗喝茶 🍵' };
    const lSlot = LOUNGE_SLOTS[demo.agentId];
    const actTxt = (lSlot && actMap[lSlot.activity]) || '休息';

    let stageText = '';
    if (elapsed < 1.2) {
      demo.desiredRole = 'lounge';
      stageText = '① 工頭後方大休息區：' + aName + ' 正在' + actTxt;
    } else if (elapsed < 5.0) {
      demo.desiredRole = 'briefing';
      stageText = '② 有工作指派！' + aName + ' 走到工頭前領取新任務 📋';
    } else if (elapsed < 10.2) {
      demo.desiredRole = 'working';
      stageText = '③ 前往主題工作坊開工：' + aName + ' 展開角色專屬互動動作 🏮';
    } else if (elapsed < 14.4) {
      demo.desiredRole = 'reporting';
      stageText = '④ 工作完成！' + aName + ' 回到工頭前做成果匯報 📣';
    } else if (elapsed < 19.0) {
      demo.desiredRole = 'lounge';
      stageText = '⑤ 確認結案！' + aName + ' 走回後方休息區繼續' + actTxt;
    } else {
      demo = null;
      if (callbacks && callbacks.onDemoState) callbacks.onDemoState(false, '');
      return;
    }
    if (callbacks && callbacks.onDemoState) callbacks.onDemoState(true, stageText);
  }

  function stepActors(model, nowMs, dtSec) {
    const agents = model.agents || [];
    updateDemoScript(nowMs, agents);

    agents.forEach((a) => {
      const info = model.agentInfo[a.id] || {};
      const actor = actors[a.id];
      if (!actor) return;

      let desired = 'lounge';
      if (a.id === 'foreman') desired = 'work';
      else if (demo && demo.agentId === a.id) desired = demo.desiredRole;
      else if (info.isWorking) desired = 'working';
      else if (info.isBlocked) desired = 'reporting';
      else if (info.isQueued) desired = 'briefing';

      const fSlot = foremanSlotFor(a.id, agents);
      const lSlot = LOUNGE_SLOTS[a.id] || { x: -24, z: -24 };
      const wSlot = workStandPos(a.id);

      if (!actor.initialized) {
        actor.initialized = true;
        const initPos = (a.id === 'foreman' || desired === 'working') ? wSlot : (desired === 'lounge' ? lSlot : fSlot);
        actor.x = initPos.x; actor.z = initPos.z;
        actor.pose = (a.id === 'foreman' || desired === 'working') ? 'work' : desired;
        actor.desiredRole = desired;
        return;
      }

      if (a.id === 'foreman') {
        actor.x = wSlot.x; actor.z = wSlot.z; actor.pose = 'work';
        return;
      }

      if (actor.desiredRole !== desired) {
        const prev = actor.desiredRole;
        actor.desiredRole = desired;
        actor.holdUntilMs = 0;
        if (desired === 'working') {
          if (prev === 'lounge') {
            queueTrip(actor, [
              { x: fSlot.x, z: fSlot.z, pose: 'briefing', holdSec: 2.0,
                walkBubble: { cls: 'queued', icon: '🚶', id: '報到', title: '前往工頭領取任務' },
                bubble:     { cls: 'queued', icon: '📋', id: '領單', title: '向工頭領取工作' } },
              { x: wSlot.x, z: wSlot.z, pose: 'work', holdSec: 0,
                walkBubble: { cls: 'working', icon: '🚶', id: '開工', title: '前往工坊展開作業' }, bubble: null }
            ]);
          } else {
            queueTrip(actor, [{ x: wSlot.x, z: wSlot.z, pose: 'work', holdSec: 0, walkBubble: { cls: 'working', icon: '🚶', id: '開工', title: '前往工坊開工' }, bubble: null }]);
          }
        } else if (desired === 'briefing') {
          queueTrip(actor, [{ x: fSlot.x, z: fSlot.z, pose: 'briefing', holdSec: 0, walkBubble: { cls: 'queued', icon: '🚶', id: '派工', title: '前往工頭領取任務' }, bubble: { cls: 'queued', icon: '📋', id: '領單', title: '在工頭這邊領任務' } }]);
        } else if (desired === 'reporting') {
          queueTrip(actor, [{ x: fSlot.x, z: fSlot.z, pose: 'reporting', holdSec: 0, walkBubble: { cls: 'blocked', icon: '🚶', id: '匯報', title: '工作完成，回工頭匯報' }, bubble: null }]);
        } else {
          if (prev === 'working' || prev === 'reporting') {
            queueTrip(actor, [
              { x: fSlot.x, z: fSlot.z, pose: 'reporting', holdSec: 1.5,
                walkBubble: { cls: 'done', icon: '🚶', id: '匯報', title: '工作完成，回工頭匯報' },
                bubble:     { cls: 'done', icon: '📣', id: '匯報', title: '向工頭匯報結案' } },
              { x: lSlot.x, z: lSlot.z, pose: 'lounge', holdSec: 0,
                walkBubble: { cls: 'idle', icon: '🚶', id: '收工', title: '返回後方休息區' }, bubble: null }
            ]);
          } else {
            queueTrip(actor, [{ x: lSlot.x, z: lSlot.z, pose: 'lounge', holdSec: 0, walkBubble: { cls: 'idle', icon: '🚶', id: '休息', title: '前往後方休息區' }, bubble: null }]);
          }
        }
      }

      if (actor.waypoints.length > 0) {
        if (actor.holdUntilMs > nowMs) return;
        const wp = actor.waypoints[0];
        const dx = wp.x - actor.x, dz = wp.z - actor.z, dist = Math.hypot(dx, dz), speed = 18.0;
        if (dist <= speed * dtSec + 0.08) {
          actor.x = wp.x; actor.z = wp.z; actor.pose = wp.endPose;
          actor.bubbleOverride = wp.bubbleOverride || null;
          actor.waypoints.shift();
          if (wp.holdSec > 0) actor.holdUntilMs = nowMs + wp.holdSec * 1000;
        } else {
          actor.pose = 'walk';
          actor.x += (dx / dist) * speed * dtSec;
          actor.z += (dz / dist) * speed * dtSec;
          actor.rotY = Math.atan2(dx, dz);
          actor.walkPhase += dtSec * 14.0;
          actor.bubbleOverride = wp.bubbleOverride || actor.bubbleOverride;
        }
      } else {
        actor.rotY = lerp(actor.rotY, a.id === 'foreman' ? 0 : 0.25, 0.12);
      }
    });
  }

  // 360 Orbit Camera Controller (Zero External Dependency)
  const DEFAULT_ORBIT = { tx: -6, ty: 2.0, tz: -6, theta: Math.PI * 0.25, phi: 0.96, dist: 98 };
  const camCur = Object.assign({}, DEFAULT_ORBIT);
  const camDst = Object.assign({}, DEFAULT_ORBIT);

  let pointerState = { down: false, mode: 'orbit', moved: false, lastX: 0, lastY: 0, pinchDist: 0 };
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  function pickAgentAt(clientX, clientY) {
    const rect = canvasEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(actorRoot.children, true);
    for (let i = 0; i < hits.length; i++) {
      if (hits[i].object && hits[i].object.userData && hits[i].object.userData.agentId) {
        return hits[i].object.userData.agentId;
      }
    }
    return null;
  }

  function onPointerDown(e) {
    pointerState.down = true;
    pointerState.moved = false;
    pointerState.lastX = e.clientX;
    pointerState.lastY = e.clientY;
    pointerState.mode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
    canvasEl.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    if (!pointerState.down) {
      const hit = pickAgentAt(e.clientX, e.clientY);
      canvasEl.style.cursor = hit ? 'pointer' : 'grab';
      return;
    }
    const dx = e.clientX - pointerState.lastX;
    const dy = e.clientY - pointerState.lastY;
    if (Math.abs(dx) + Math.abs(dy) > 4) pointerState.moved = true;
    pointerState.lastX = e.clientX;
    pointerState.lastY = e.clientY;
    canvasEl.style.cursor = 'grabbing';

    if (pointerState.mode === 'pan') {
      const rightX = Math.cos(camCur.theta), rightZ = -Math.sin(camCur.theta);
      const fwdX = -Math.sin(camCur.theta), fwdZ = -Math.cos(camCur.theta);
      const panScale = camCur.dist * 0.0014;
      camDst.tx = clamp(camDst.tx - dx * rightX * panScale + dy * fwdX * panScale, -42, 34);
      camDst.tz = clamp(camDst.tz - dx * rightZ * panScale + dy * fwdZ * panScale, -42, 34);
    } else {
      camDst.theta -= dx * 0.0075;
      camDst.phi = clamp(camDst.phi - dy * 0.006, 0.34, 1.32);
    }
  }

  function onPointerUp(e) {
    if (pointerState.down && !pointerState.moved) {
      const hit = pickAgentAt(e.clientX, e.clientY);
      if (callbacks && callbacks.onSelectAgent) {
        if (hit) callbacks.onSelectAgent(hit);
        else if (selectedAgentId) callbacks.onSelectAgent(null);
      }
    }
    pointerState.down = false;
    canvasEl.style.cursor = 'grab';
  }

  function onWheel(e) {
    e.preventDefault();
    camDst.dist = clamp(camDst.dist * (e.deltaY > 0 ? 1.09 : 0.91), 22, 118);
  }

  function onContextMenu(e) { e.preventDefault(); }

  canvasEl.addEventListener('pointerdown', onPointerDown);
  canvasEl.addEventListener('pointermove', onPointerMove);
  canvasEl.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });
  canvasEl.addEventListener('contextmenu', onContextMenu);

  function loungeEmoji(agentId) {
    const ls = LOUNGE_SLOTS[agentId];
    if (!ls) return '🍵';
    if (ls.activity === 'basketball') return '🏀';
    if (ls.activity === 'arcade' || ls.activity === 'gaming') return '🎮';
    return '🍵';
  }

  function syncOverlay(model, w, h, buildProg) {
    const placedCallouts = [];
    const placedLabels = [];
    const projList = [];

    (model.agents || []).forEach((a) => {
      const actor = actors[a.id];
      if (!actor) return;
      const bubbleVec = new THREE.Vector3(actor.x, (actor.mesh.isDog ? 4.35 : 5.65), actor.z).project(camera);
      const labelVec = new THREE.Vector3(actor.x, 0.25, actor.z + 1.55).project(camera);
      projList.push({
        agent: a, actor,
        inFront: bubbleVec.z < 1 && bubbleVec.z > -1,
        bx: (bubbleVec.x * 0.5 + 0.5) * w,
        by: (-bubbleVec.y * 0.5 + 0.5) * h,
        lx: (labelVec.x * 0.5 + 0.5) * w,
        ly: (-labelVec.y * 0.5 + 0.5) * h
      });
    });

    projList.sort((a, b) => a.by - b.by);

    projList.forEach((item) => {
      const a = item.agent, actor = item.actor;
      if (!calloutEls[a.id]) {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'sp-callout';
        el.setAttribute('data-agent-id', a.id);
        el.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (callbacks && callbacks.onSelectAgent) callbacks.onSelectAgent(a.id);
        });
        overlayEl.appendChild(el);
        calloutEls[a.id] = el;
      }
      if (!labelEls[a.id]) {
        const lb = document.createElement('div');
        lb.className = 'sp-nameplate';
        lb.textContent = a.id === 'intern-agent' ? '🐶 ' + a.name + '-TONG' : a.name;
        overlayEl.appendChild(lb);
        labelEls[a.id] = lb;
      }

      const el = calloutEls[a.id], lb = labelEls[a.id];
      const vis = buildProg > 0.35 && item.inFront && item.bx >= -30 && item.bx <= w + 30 && item.by >= 32 && item.by <= h + 15;
      el.style.opacity = vis ? '1' : '0';
      el.style.pointerEvents = vis ? 'auto' : 'none';
      const lbVis = buildProg > 0.35 && item.inFront && item.lx >= 0 && item.lx <= w && item.ly >= 20 && item.ly <= h - 6;
      lb.style.opacity = lbVis ? '1' : '0';

      let bm;
      if (actor.bubbleOverride) {
        bm = actor.bubbleOverride;
      } else {
        bm = (callbacks && callbacks.getBubbleMeta) ? callbacks.getBubbleMeta(a) : { cls: a.status || 'idle', icon: '🍵', id: '—', title: a.statusText || '' };
        if (actor.pose === 'lounge' && bm.cls === 'done') {
          bm = { cls: 'idle', icon: loungeEmoji(a.id), label: '休閒待命中', id: bm.id, title: bm.title };
        }
      }

      const isCompact = actor.pose === 'lounge' && !actor.bubbleOverride && selectedAgentId !== a.id;
      const iconTxt = (actor.pose === 'lounge' && !actor.bubbleOverride) ? loungeEmoji(a.id) : bm.icon;
      const sig = bm.cls + '|' + iconTxt + '|' + bm.id + '|' + bm.title + '|' + (selectedAgentId === a.id ? '1' : '0') + '|' + (isCompact ? 'c' : 'f');
      if (el.getAttribute('data-sig') !== sig) {
        el.setAttribute('data-sig', sig);
        el.className = 'sp-callout ' + bm.cls + (selectedAgentId === a.id ? ' selected' : '') + (isCompact ? ' compact-lounge' : '');
        el.title = a.name + '：' + bm.id + ' ' + bm.title;
        el.innerHTML = isCompact
          ? '<span class="sb-icon">' + escHtml(iconTxt) + '</span>'
          : '<span class="sb-icon">' + escHtml(iconTxt) + '</span><span class="sb-id">' + escHtml(bm.id) + '</span><span class="sb-title">' + escHtml(bm.title) + '</span>';
      }

      const cx = clamp(item.bx, isCompact ? 24 : 84, Math.max(88, w - (isCompact ? 24 : 84)));
      let cy = clamp(item.by - 4, 34, Math.max(40, h - 34));
      if (vis) {
        const minDx = isCompact ? 34 : 138, minDy = 24;
        for (let p = 0; p < placedCallouts.length; p++) {
          if (Math.abs(placedCallouts[p].x - cx) < minDx && Math.abs(placedCallouts[p].y - cy) < minDy) {
            cy = Math.max(30, placedCallouts[p].y - minDy);
          }
        }
        placedCallouts.push({ x: cx, y: cy });
      }
      el.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) translate(-50%,-100%)';

      const lx = clamp(item.lx, 44, Math.max(46, w - 44));
      let ly = clamp(item.ly + 4, 24, Math.max(28, h - 22));
      if (lbVis) {
        for (let q = 0; q < placedLabels.length; q++) {
          if (Math.abs(placedLabels[q].x - lx) < 76 && Math.abs(placedLabels[q].y - ly) < 19) {
            ly = Math.min(h - 20, placedLabels[q].y + 19);
          }
        }
        placedLabels.push({ x: lx, y: ly });
      }
      lb.className = 'sp-nameplate' + (selectedAgentId === a.id ? ' selected' : '');
      lb.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + ly.toFixed(1) + 'px,0) translate(-50%,0)';
    });
  }

  let rafId = null;
  let lastMs = performance.now();

  function renderFrame(nowMs) {
    if (destroyed) return;
    rafId = requestAnimationFrame(renderFrame);
    if (paused || document.hidden) { lastMs = nowMs; return; }

    const dtSec = clamp((nowMs - lastMs) * 0.001, 0.004, 0.06);
    lastMs = nowMs;
    const t = nowMs * 0.001;

    const w = canvasEl.clientWidth || 1024;
    const h = canvasEl.clientHeight || 520;
    renderer.setSize(w, h, false);
    if (camera.aspect !== w / h) { camera.aspect = w / h; camera.updateProjectionMatrix(); }

    const model = computeModel();
    ensureWorldBuilt(model.agents);
    stepActors(model, nowMs, dtSec);

    if (selectedAgentId && actors[selectedAgentId]) {
      camDst.tx = actors[selectedAgentId].x;
      camDst.ty = 2.0;
      camDst.tz = actors[selectedAgentId].z;
    }

    // Damped Orbit Camera Update
    const lerpK = 0.12;
    camCur.tx = lerp(camCur.tx, camDst.tx, lerpK);
    camCur.ty = lerp(camCur.ty, camDst.ty, lerpK);
    camCur.tz = lerp(camCur.tz, camDst.tz, lerpK);
    camCur.theta = lerp(camCur.theta, camDst.theta, lerpK);
    camCur.phi = lerp(camCur.phi, camDst.phi, lerpK);
    camCur.dist = lerp(camCur.dist, camDst.dist, lerpK);

    camera.position.set(
      camCur.tx + camCur.dist * Math.sin(camCur.phi) * Math.sin(camCur.theta),
      camCur.ty + camCur.dist * Math.cos(camCur.phi),
      camCur.tz + camCur.dist * Math.sin(camCur.phi) * Math.cos(camCur.theta)
    );
    camera.lookAt(camCur.tx, camCur.ty, camCur.tz);

    const buildProg = clamp((nowMs - buildStartMs) / BUILD_DURATION_MS, 0, 1);

    // Animate Workshops & Lounge Props
    if (loungeAnim.bballMesh) {
      const arc = (t * 0.9) % 1;
      loungeAnim.bballMesh.position.set(
        lerp(-29.5, -34.7, arc),
        2.1 + Math.sin(arc * Math.PI) * 5.2,
        -18.4 + Math.sin(arc * Math.PI * 2) * 0.4
      );
    }
    loungeAnim.steamPuffs.forEach((p) => {
      const cyc = (t * 0.42 + p.phase) % 1;
      p.mesh.position.set(Math.sin(t * 2 + p.phase * 6) * 0.25, 2.75 + cyc * 2.5, Math.cos(t * 1.7 + p.phase * 5) * 0.18);
      p.mat.opacity = (1 - cyc) * 0.42;
      p.mesh.scale.setScalar(0.75 + cyc * 0.7);
    });

    // MongoDB Core & Sign
    const mongoCol = model.blockedCount > 0 ? 0xef4444 : (model.doingCount > 0 ? 0x34d399 : 0x38bdf8);
    mongoOrbMat.color.setHex(mongoCol);
    mongoOrbMat.emissive.setHex(mongoCol);
    mongoOrbMat.emissiveIntensity = 1.0 + 0.45 * Math.sin(t * 3.5);
    mongoLight.color.setHex(mongoCol);
    mongoOrb.position.y = 7.15 + Math.sin(t * 2.5) * 0.15;
    const signTxt = 'MONGO · REV #' + model.revision;
    if (signTxt !== lastMongoSignText) {
      lastMongoSignText = signTxt;
      if (mongoSignMat.map) mongoSignMat.map.dispose();
      mongoSignMat.map = makeFloorLabelTex(signTxt, '#0f172a', '#4ade80', '#334155', false);
      mongoSignMat.needsUpdate = true;
    }

    // Workshops Build Drop & Animations
    model.agents.forEach((a) => {
      const ws = workshops[a.id];
      if (!ws) return;
      const startAt = 0.08 + (ws.buildIdx - 2) * 0.045;
      const prog = backOut(clamp((buildProg - startAt) / 0.25));
      ws.group.position.y = ws.baseY + (1 - prog) * 10;
      const info = model.agentInfo[a.id] || {};
      const actor = actors[a.id];
      const isHere = a.id === 'foreman' || (actor && actor.pose === 'work');
      const isWorking = isHere && (info.isWorking || a.id === 'foreman');
      const bHex = info.isBlocked ? 0xef4444 : (info.isWorking ? 0x22c55e : (info.isQueued ? 0xa78bfa : 0x38bdf8));
      ws.beaconMat.color.setHex(bHex);
      ws.beaconMat.emissive.setHex(bHex);
      if (ws.animTick) ws.animTick(t, isWorking);

      // Update conduit
      const c = conduits[a.id];
      if (c) {
        const isHot = info.isWorking || info.isBlocked || info.isQueued || selectedAgentId === a.id;
        c.group.visible = !activeOnly || isHot;
        const cHex = info.isBlocked ? 0xef4444 : (info.isWorking ? 0x22c55e : (info.isQueued ? 0x8b5cf6 : (info.isDone ? 0x3b82f6 : 0x64748b)));
        c.pipeMat.color.setHex(cHex);
        c.pipeMat.emissive.setHex(isHot ? cHex : 0x000000);
        c.pipeMat.emissiveIntensity = isHot ? 0.45 : 0;
        if (isHot && (info.isWorking || info.isBlocked || info.isQueued)) {
          c.pulseOrb.visible = true;
          const sp = info.isBlocked ? 0.72 : (info.isWorking ? 0.58 : 0.44);
          const ph = info.isQueued ? (1 - ((t * sp) % 1)) : ((t * sp) % 1);
          c.pulseOrb.position.copy(samplePath3D(c.pts, ph));
          c.pulseMat.color.setHex(cHex);
          c.pulseMat.emissive.setHex(cHex);
        } else {
          c.pulseOrb.visible = false;
        }
      }
    });

    if (conduits['__spine']) {
      const sc = conduits['__spine'];
      const spineHex = model.blockedCount > 0 ? 0xef4444 : (model.doingCount > 0 ? 0x22c55e : 0xeab308);
      sc.pipeMat.color.setHex(spineHex);
      sc.pipeMat.emissive.setHex(spineHex);
      sc.pipeMat.emissiveIntensity = 0.55;
      sc.pulseOrb.visible = model.doingCount > 0 || model.blockedCount > 0 || model.queuedCount > 0;
      if (sc.pulseOrb.visible) {
        sc.pulseOrb.position.copy(samplePath3D(sc.pts, (t * 0.52) % 1));
        sc.pulseMat.color.setHex(spineHex);
        sc.pulseMat.emissive.setHex(spineHex);
      }
    }

    // Animate Actors (Walk Stride, Work Hop, Tail Wag for Dog TONG, Selection Ring)
    model.agents.forEach((a) => {
      const actor = actors[a.id];
      if (!actor) return;
      const m = actor.mesh;
      const basePosY = a.id === 'foreman' ? 0.85 : 0.3;
      const ls = LOUNGE_SLOTS[a.id];
      const info = model.agentInfo[a.id] || {};
      const isBball = actor.pose === 'lounge' && ls && ls.activity === 'basketball';
      const isWalk = actor.pose === 'walk';
      const isWork = actor.pose === 'work';
      const isBlocked = Boolean(info.isBlocked);

      const hop = isWalk ? Math.abs(Math.sin(actor.walkPhase)) * 0.32
        : (isBball ? Math.abs(Math.sin(t * 4.5)) * 0.52
        : (isWork ? Math.abs(Math.sin(t * 5.0)) * 0.14
        : Math.sin(t * 2.1) * 0.04));

      m.group.position.set(actor.x, basePosY, actor.z);
      m.bodyGroup.position.y = hop;
      m.bodyGroup.rotation.y = actor.rotY;
      m.ring.visible = selectedAgentId === a.id;
      if (m.blockedCue) {
        m.blockedCue.visible = isBlocked;
        if (isBlocked) {
          m.blockedCue.position.y = (m.isDog ? 4.4 : 6.1) + Math.sin(t * 3.8) * 0.15;
        }
      }

      if (m.isDog && m.tail) {
        m.tail.rotation.z = Math.sin(t * (isWork || isWalk ? 14 : 7)) * 0.45;
      } else if (m.legL && m.legR) {
        const stride = isWalk ? Math.sin(actor.walkPhase) * 0.42 : 0;
        m.legL.rotation.x = stride;
        m.legR.rotation.x = -stride;
        if (m.armL && m.armR) {
          if (isBlocked) {
            m.armL.rotation.x = 0.08;
            m.armL.rotation.z = -0.1;
            m.armR.rotation.x = -2.18 + Math.sin(t * 5.0) * 0.12;
            m.armR.rotation.z = 0.46;
          } else {
            const swing = isWalk ? -stride : (isWork ? Math.sin(t * 6.0) * 0.34 : 0);
            m.armL.rotation.x = swing;
            m.armL.rotation.z = 0;
            m.armR.rotation.x = -swing;
            m.armR.rotation.z = 0;
          }
        }
      }
    });

    renderer.render(scene, camera);
    syncOverlay(model, w, h, buildProg);
  }

  rafId = requestAnimationFrame(renderFrame);

  return {
    ok: true,
    updateData(nextData, nextSelectedId) {
      stateData = nextData;
      selectedAgentId = nextSelectedId || null;
      if (selectedAgentId && actors[selectedAgentId]) {
        camDst.dist = clamp(camDst.dist, 22, 34);
      }
    },
    setTheme(theme) {
      const isLight = theme === 'light';
      themeRefs.slabMat.map = isLight ? gridTexLight : gridTexDark;
      themeRefs.slabMat.needsUpdate = true;
      themeRefs.slabSideMat.color.setHex(isLight ? 0xd2c4aa : 0x181e26);
      themeRefs.zoneCmdMat.color.setHex(isLight ? 0xe6d4b5 : 0x2e353f);
      themeRefs.zonePortalMat.color.setHex(isLight ? 0xd6e1cf : 0x24342d);
      themeRefs.zoneFinlabMat.color.setHex(isLight ? 0xded3be : 0x26313e);
      themeRefs.zoneLoungeMat.color.setHex(isLight ? 0xe8d8bf : 0x352e27);
      hemiLight.color.setHex(isLight ? 0xfffaf0 : 0xf2dfc2);
      hemiLight.groundColor.setHex(isLight ? 0xc7bba4 : 0x232931);
      hemiLight.intensity = isLight ? 1.32 : 0.92;
      keyLight.color.setHex(isLight ? 0xfff6e5 : 0xffe4b8);
      keyLight.intensity = isLight ? 1.46 : 1.38;
      rimLight.color.setHex(isLight ? 0xf6e8cf : 0xe8c38a);
      rimLight.intensity = isLight ? 0.52 : 0.48;
      foremanLight.color.setHex(isLight ? 0xf4ce8c : 0xffcb7d);
      foremanLight.intensity = isLight ? 1.05 : 1.55;
      if (themeRefs.briefMat.map) themeRefs.briefMat.map.dispose();
      themeRefs.briefMat.map = makeFloorLabelTex(
        '📋 工頭派工／匯報區',
        isLight ? 'rgba(180,130,60,0.12)' : 'rgba(232,175,92,0.14)',
        isLight ? '#6b4714' : '#f4cf8d',
        isLight ? 'rgba(146,102,34,0.55)' : 'rgba(232,175,92,0.7)',
        true
      );
      themeRefs.briefMat.needsUpdate = true;
      themeRefs.signMats.forEach((s) => {
        if (s.mat.map) s.mat.map.dispose();
        s.mat.map = makeFloorLabelTex(s.text, null, isLight ? '#3a3e38' : '#e5ddd0', null, false);
        s.mat.needsUpdate = true;
      });
    },
    resetView() {
      Object.assign(camDst, DEFAULT_ORBIT);
    },
    replayBuild() {
      buildStartMs = performance.now();
    },
    setActiveOnly(flag) {
      activeOnly = !!flag;
    },
    setPaused(flag) {
      paused = !!flag;
    },
    toggleLifecycleDemo() {
      if (demo) { demo = null; return false; }
      const d = stateData || { agents: [] };
      const targetId = (selectedAgentId && selectedAgentId !== 'foreman') ? selectedAgentId : 'portal-agent';
      const lSlot = LOUNGE_SLOTS[targetId] || { x: -27.5, z: -14.2 };
      if (actors[targetId]) {
        actors[targetId].x = lSlot.x; actors[targetId].z = lSlot.z;
        actors[targetId].pose = 'lounge'; actors[targetId].desiredRole = 'lounge';
        actors[targetId].waypoints = []; actors[targetId].bubbleOverride = null;
      }
      demo = { agentId: targetId, startMs: performance.now(), desiredRole: 'lounge' };
      return true;
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      canvasEl.removeEventListener('pointermove', onPointerMove);
      canvasEl.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('contextmenu', onContextMenu);
      renderer.dispose();
    }
  };
}
