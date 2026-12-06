// Stylized Matte-Clay 3D Agent Figurines & State-Driven Aisle/Stair Movement
import * as THREE from './three.module.min.js';

// Distinct business-casual outfits & hairstyles matching the reference image's clean palette
const AGENT_STYLE = {
  'foreman':               { top: 0xffffff, pants: 0xc8ae8a, hair: 0x262220, style: 'ponytail', skin: 0xf7d5b8, lanyard: 0x2563eb },
  'portal-agent':          { top: 0x2563eb, pants: 0x334155, hair: 0x1e2024, style: 'short',    skin: 0xf4cfb0 },
  'share-agent':           { top: 0x7dd3fc, pants: 0x475569, hair: 0x3b2a20, style: 'bob',      skin: 0xf8d8be },
  'revival-agent':         { top: 0xf8fafc, pants: 0x64748b, hair: 0x4a3123, style: 'ponytail', skin: 0xf7d4b6 },
  'kb-agent':              { top: 0x64748b, pants: 0x1e293b, hair: 0x23252a, style: 'short',    skin: 0xf2caa8 },
  'finlab-decision-agent': { top: 0xfacc15, pants: 0x334155, hair: 0x272320, style: 'short',    skin: 0xf5d1b2 },
  'finlab-stock-agent':    { top: 0x60a5fa, pants: 0x374151, hair: 0x202226, style: 'side',     skin: 0xf3cca9 },
  'finlab-market-agent':   { top: 0x94a3b8, pants: 0x334155, hair: 0x1f2228, style: 'short',    skin: 0xf5d0b0 },
  'finlab-risk-agent':     { top: 0x38bdf8, pants: 0x1e293b, hair: 0x2c2420, style: 'side',     skin: 0xf4ceb0 },
  'finlab-platform-agent': { top: 0x93c5fd, pants: 0x334155, hair: 0x1e2126, style: 'short',    skin: 0xf6d3b4 },
  'intern-agent':          { isDog: true, coat: 0xf2c98a, belly: 0xfff8ec, scarf: 0x2563eb }
};

// Zone Slots (aligned cleanly with diorama-scene.js chairs, desks, and elevated control room)
export const WORK_SLOTS = [
  { x: -4.55, y: 0, z: 3.1,  rotY: Math.PI, pose: 'sit', laptopIdx: 1 },
  { x: -3.15, y: 0, z: 3.17, rotY: Math.PI, pose: 'sit', laptopIdx: 2 },
  { x: -1.85, y: 0, z: 3.1,  rotY: Math.PI, pose: 'sit', laptopIdx: 3 },
  { x:  1.20, y: 0, z: 3.1,  rotY: Math.PI, pose: 'sit', laptopIdx: 4 },
  { x:  2.60, y: 0, z: 3.17, rotY: Math.PI, pose: 'sit', laptopIdx: 5 },
  { x:  3.90, y: 0, z: 3.1,  rotY: Math.PI, pose: 'sit', laptopIdx: 6 },
  { x:  2.20, y: 0, z: -3.6, rotY: -0.45,   pose: 'present' }
];

export const IDLE_SLOTS = [
  { x: -11.55, y: 0, z:  2.1,  rotY:  Math.PI / 2, pose: 'sit', laptopIdx: 0 },
  { x: -10.8,  y: 0, z: -4.4,  rotY:  0.6,         pose: 'stand' },
  { x:  -7.8,  y: 0, z: -4.6,  rotY:  0.25,        pose: 'stand' },
  { x:  -5.0,  y: 0, z: -3.6,  rotY:  0.15,        pose: 'stand' },
  { x: -11.4,  y: 0, z: -1.3,  rotY:  0.9,         pose: 'stand' },
  { x:  -8.0,  y: 0, z: -1.4,  rotY:  0.3,         pose: 'stand' },
  { x:  -7.2,  y: 0, z:  2.8,  rotY: -0.5,         pose: 'stand' },
  { x: -10.2,  y: 0, z:  5.0,  rotY:  0.3,         pose: 'stand' },
  { x:  -4.8,  y: 0, z: -0.8,  rotY:  0.1,         pose: 'stand' }
];

export const REVIEW_SLOTS = [
  { x: 10.6, y: 1.08, z: -3.4, rotY: Math.PI, pose: 'stand', elevated: true },
  { x: 12.1, y: 1.08, z: -3.4, rotY: Math.PI, pose: 'stand', elevated: true },
  { x:  9.1, y: 1.08, z: -3.2, rotY: Math.PI, pose: 'stand', elevated: true },
  { x: 10.8, y: 0,    z:  3.65, rotY: Math.PI, pose: 'sit', laptopIdx: 7 }
];

export const BLOCKED_SLOTS = [
  { x:  6.4, y: 0, z:  2.8, rotY: 0, pose: 'blocked' },
  { x:  7.8, y: 0, z:  4.5, rotY: 0, pose: 'blocked' },
  { x:  5.2, y: 0, z:  4.5, rotY: 0, pose: 'blocked' }
];

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

function makeFaceTex(skinHex) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#' + skinHex.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 128, 128);
  // Subtle friendly eyes & gentle smile on front face (+Z)
  ctx.fillStyle = '#24292f';
  ctx.beginPath(); ctx.arc(50, 62, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(78, 62, 4.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(244, 143, 143, 0.35)';
  ctx.beginPath(); ctx.ellipse(42, 72, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(86, 72, 6, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9a5a48';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(64, 71, 7, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAgentMesh(agent) {
  const st = AGENT_STYLE[agent.id] || {
    top: parseInt((agent.accentColor || '#3b82f6').replace('#', ''), 16),
    pants: 0x334155, hair: 0x24262b, style: 'short', skin: 0xf5d0b0
  };
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Selection ring on floor
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, side: THREE.DoubleSide, transparent: true, opacity: 0.78 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.82, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  ring.visible = false;
  group.add(ring);

  // Blocked warning diamond above head
  const blockedCue = new THREE.Group();
  const cueMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.65, roughness: 0.35 });
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), cueMat);
  blockedCue.add(diamond);
  blockedCue.position.y = st.isDog ? 2.5 : 3.75;
  blockedCue.visible = false;
  group.add(blockedCue);

  if (st.isDog) {
    // Stylized Matte Architectural Shiba Puppy for Intern TONG
    const coatMat = new THREE.MeshStandardMaterial({ color: st.coat, roughness: 0.72 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: st.belly, roughness: 0.78 });
    const scarfMat = new THREE.MeshStandardMaterial({ color: st.scarf, roughness: 0.6 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 8, 16), coatMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 0.62, 0);
    torso.castShadow = true;
    bodyGroup.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 14), coatMat);
    head.position.set(0, 1.06, 0.42);
    head.castShadow = true;
    bodyGroup.add(head);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), bellyMat);
    snout.scale.set(1, 0.8, 1.15);
    snout.position.set(0, 0.98, 0.7);
    bodyGroup.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), darkMat);
    nose.position.set(0, 1.02, 0.85);
    bodyGroup.add(nose);

    [-0.18, 0.18].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 10), coatMat);
      ear.position.set(ex, 1.38, 0.36);
      ear.rotation.z = ex < 0 ? 0.22 : -0.22;
      bodyGroup.add(ear);
    });

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 18), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.84, 0.28);
    bodyGroup.add(scarf);

    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.28, 6, 10), coatMat);
    tail.position.set(0, 0.86, -0.48);
    tail.rotation.x = -0.65;
    bodyGroup.add(tail);

    const legs = [];
    [[-0.18, 0.26], [0.18, 0.26], [-0.18, -0.26], [0.18, -0.26]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 6, 10), bellyMat);
      leg.position.set(lx, 0.26, lz);
      leg.castShadow = true;
      bodyGroup.add(leg);
      legs.push(leg);
    });

    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.8, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.9;
    hit.userData.agentId = agent.id;
    group.add(hit);
    return { group, bodyGroup, ring, blockedCue, isDog: true, tail, legs, head, hitMesh: hit };
  }

  // Stylized Matte Architectural Human Figurine (~3.1 units tall)
  const skinMat = new THREE.MeshStandardMaterial({ color: st.skin, roughness: 0.66 });
  const faceMat = new THREE.MeshStandardMaterial({ map: makeFaceTex(st.skin), roughness: 0.64 });
  const topMat = new THREE.MeshStandardMaterial({ color: st.top, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: st.pants, roughness: 0.76 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: st.hair, roughness: 0.68 });

  // Torso (smooth tapered capsule)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.62, 10, 18), topMat);
  torso.scale.set(1.06, 1, 0.76);
  torso.position.y = 1.66;
  torso.castShadow = true;
  bodyGroup.add(torso);

  if (st.lanyard) {
    const lan = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.04), new THREE.MeshStandardMaterial({ color: st.lanyard, roughness: 0.5 }));
    lan.position.set(0, 1.72, 0.26);
    bodyGroup.add(lan);
  }

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.2, 12), skinMat);
  neck.position.y = 2.24;
  bodyGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 2.58;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), faceMat);
  head.scale.set(0.96, 1.05, 0.98);
  head.rotation.y = -Math.PI / 2;
  head.castShadow = true;
  headGroup.add(head);

  // Sculpted Hair
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.335, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairCap.position.set(0, 0.05, -0.02);
  hairCap.rotation.x = -0.22;
  hairCap.castShadow = true;
  headGroup.add(hairCap);
  if (st.style === 'ponytail') {
    const pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 10), hairMat);
    pony.position.set(0, -0.04, -0.34);
    pony.rotation.x = 0.32;
    headGroup.add(pony);
  } else if (st.style === 'bob') {
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12), hairMat);
    back.scale.set(1.06, 0.88, 0.82);
    back.position.set(0, -0.08, -0.1);
    headGroup.add(back);
  }
  bodyGroup.add(headGroup);

  // Articulated Arms
  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 2.02, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.54, 6, 12), topMat);
    sleeve.position.y = -0.32;
    sleeve.castShadow = true;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMat);
    hand.position.y = -0.66;
    pivot.add(hand);
    bodyGroup.add(pivot);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Articulated Legs + White Sneakers
  const makeLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 1.12, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.78, 6, 12), pantsMat);
    leg.position.y = -0.48;
    leg.castShadow = true;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.18, 6, 10), shoeMat);
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.98, 0.08);
    shoe.castShadow = true;
    pivot.add(shoe);
    bodyGroup.add(pivot);
    return pivot;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.1, 10), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.55;
  hit.userData.agentId = agent.id;
  group.add(hit);

  return { group, bodyGroup, headGroup, armL, armR, legL, legR, ring, blockedCue, isDog: false, hitMesh: hit };
}

// Aisle & Stair-aware Waypoint Pathfinding (respects glass partition & elevated room stairs)
export function computeWaypoints(cur, dst) {
  const pts = [];
  const curElev = cur.y > 0.5;
  const dstElev = dst.y > 0.5;
  if (curElev && !dstElev) {
    pts.push({ x: 7.4, y: 1.08, z: -1.45 });
    pts.push({ x: 5.8, y: 0,    z: -1.45 });
    pts.push({ x: 5.6, y: 0,    z:  4.6 });
  } else if (!curElev && dstElev) {
    pts.push({ x: 5.6, y: 0,    z:  4.6 });
    pts.push({ x: 5.8, y: 0,    z: -1.45 });
    pts.push({ x: 7.4, y: 1.08, z: -1.45 });
  } else if (!curElev && !dstElev && Math.hypot(dst.x - cur.x, dst.z - cur.z) > 4.5) {
    const aisleZ = (cur.z < -0.5 && dst.z < -0.5) ? -2.2 : 4.75;
    pts.push({ x: cur.x, y: 0, z: aisleZ });
    pts.push({ x: dst.x, y: 0, z: aisleZ });
  }
  pts.push({ x: dst.x, y: dst.y, z: dst.z });
  return pts;
}

export function stepActorMotion(actor, dtSec, t) {
  const speed = 4.8;
  let walking = false;
  if (actor.waypoints.length > 0) {
    const wp = actor.waypoints[0];
    const dx = wp.x - actor.x;
    const dy = wp.y - actor.y;
    const dz = wp.z - actor.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.14) {
      actor.x = wp.x; actor.y = wp.y; actor.z = wp.z;
      actor.waypoints.shift();
    } else {
      const step = Math.min(dist, speed * dtSec);
      actor.x += (dx / dist) * step;
      actor.z += (dz / dist) * step;
      actor.y = lerp(actor.y, wp.y, Math.min(1, dtSec * 7));
      actor.rotY = lerpAngle(actor.rotY, Math.atan2(dx, dz), Math.min(1, dtSec * 10));
      actor.walkPhase += dtSec * 11.5;
      walking = true;
    }
  } else {
    actor.y = lerp(actor.y, actor.target.y, Math.min(1, dtSec * 8));
    actor.rotY = lerpAngle(actor.rotY, actor.target.rotY, Math.min(1, dtSec * 7));
  }

  const m = actor.mesh;
  m.group.position.set(actor.x, actor.y, actor.z);
  m.bodyGroup.rotation.y = actor.rotY;

  if (m.isDog) {
    m.bodyGroup.position.y = walking ? Math.abs(Math.sin(actor.walkPhase)) * 0.16 : Math.sin(t * 2.4) * 0.02;
    m.tail.rotation.z = Math.sin(t * (walking ? 14 : 7)) * 0.45;
    m.legs.forEach((lg, i) => {
      lg.rotation.x = walking ? Math.sin(actor.walkPhase + (i % 2 ? Math.PI : 0)) * 0.42 : 0;
    });
    return;
  }

  const pose = walking ? 'walk' : actor.target.pose;
  if (pose === 'walk') {
    const stride = Math.sin(actor.walkPhase) * 0.48;
    m.bodyGroup.position.y = Math.abs(Math.sin(actor.walkPhase)) * 0.12;
    m.legL.rotation.x = stride;
    m.legR.rotation.x = -stride;
    m.armL.rotation.x = -stride * 0.85;
    m.armR.rotation.x = stride * 0.85;
    m.armL.rotation.z = 0.06;
    m.armR.rotation.z = -0.06;
  } else if (pose === 'sit') {
    // Natural seated typing posture on office swivel chair
    m.bodyGroup.position.y = -0.34;
    m.legL.rotation.x = -1.32;
    m.legR.rotation.x = -1.32;
    m.armL.rotation.x = -0.88 + Math.sin(t * 7.5 + actor.seed) * 0.08;
    m.armR.rotation.x = -0.88 + Math.cos(t * 7.5 + actor.seed) * 0.08;
    m.armL.rotation.z = -0.14;
    m.armR.rotation.z = 0.14;
    m.headGroup.rotation.y = Math.sin(t * 1.1 + actor.seed) * 0.08;
  } else if (pose === 'present') {
    m.bodyGroup.position.y = Math.sin(t * 2.0) * 0.025;
    m.legL.rotation.x = 0; m.legR.rotation.x = 0;
    m.armL.rotation.x = -0.1; m.armL.rotation.z = 0.08;
    m.armR.rotation.x = -1.15 + Math.sin(t * 2.6) * 0.18;
    m.armR.rotation.z = -0.35;
    m.headGroup.rotation.y = Math.sin(t * 1.4) * 0.18;
  } else if (pose === 'blocked') {
    m.bodyGroup.position.y = Math.abs(Math.sin(t * 3.8)) * 0.08;
    m.legL.rotation.x = 0; m.legR.rotation.x = 0;
    m.armL.rotation.x = -0.1; m.armL.rotation.z = 0.1;
    m.armR.rotation.x = -2.35 + Math.sin(t * 5.5) * 0.14;
    m.armR.rotation.z = -0.28;
  } else {
    // Relaxed standing standby
    m.bodyGroup.position.y = Math.sin(t * 1.9 + actor.seed) * 0.02;
    m.legL.rotation.x = 0; m.legR.rotation.x = 0;
    m.armL.rotation.x = Math.sin(t * 1.3 + actor.seed) * 0.05;
    m.armR.rotation.x = -Math.sin(t * 1.3 + actor.seed) * 0.05;
    m.armL.rotation.z = 0.08; m.armR.rotation.z = -0.08;
    m.headGroup.rotation.y = Math.sin(t * 0.9 + actor.seed) * 0.14;
  }
}

// Local-only Simulation Preview statuses (cycles every 6.5s when enabled, never writes to backend)
export function getSimStatus(agentId, phaseIdx) {
  const patterns = [
    { 'foreman': 'done', 'portal-agent': 'working', 'share-agent': 'working', 'finlab-decision-agent': 'working', 'finlab-stock-agent': 'working', 'finlab-risk-agent': 'blocked', 'finlab-platform-agent': 'done', 'kb-agent': 'idle', 'revival-agent': 'idle', 'finlab-market-agent': 'working', 'intern-agent': 'idle' },
    { 'foreman': 'working', 'portal-agent': 'done', 'share-agent': 'idle', 'finlab-decision-agent': 'done', 'finlab-stock-agent': 'working', 'finlab-risk-agent': 'working', 'finlab-platform-agent': 'working', 'kb-agent': 'working', 'revival-agent': 'working', 'finlab-market-agent': 'blocked', 'intern-agent': 'working' },
    { 'foreman': 'done', 'portal-agent': 'working', 'share-agent': 'done', 'finlab-decision-agent': 'idle', 'finlab-stock-agent': 'done', 'finlab-risk-agent': 'done', 'finlab-platform-agent': 'idle', 'kb-agent': 'working', 'revival-agent': 'idle', 'finlab-market-agent': 'working', 'intern-agent': 'done' }
  ];
  const map = patterns[phaseIdx % patterns.length];
  return map[agentId] || 'idle';
}
