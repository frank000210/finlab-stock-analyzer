// 1:1 Matte-Clay 3D Agent Figurines & State-Driven Aisle/Stair Movement
// Replicates assets/clay/fig-*.webp figurines inside the architectural diorama
import * as THREE from './three.module.min.js';
import { makeSoftShadowTex } from './diorama-textures.js';
import {
  CLAY_ROLES, clayMat, addPart, buildClayHair, buildClayProp, buildShibaTong
} from './diorama-clay-parts.js';

// Zone Slots (aligned cleanly with diorama-scene.js chairs, desks, and elevated control room)
export const WORK_SLOTS = [
  { x: -4.55, y: 0, z: 3.10, rotY: Math.PI, pose: 'sit', laptopIdx: 1 },
  { x: -3.15, y: 0, z: 3.17, rotY: Math.PI, pose: 'sit', laptopIdx: 2 },
  { x: -1.85, y: 0, z: 3.10, rotY: Math.PI, pose: 'sit', laptopIdx: 3 },
  { x:  1.20, y: 0, z: 3.10, rotY: Math.PI, pose: 'sit', laptopIdx: 4 },
  { x:  2.60, y: 0, z: 3.17, rotY: Math.PI, pose: 'sit', laptopIdx: 5 },
  { x:  3.90, y: 0, z: 3.10, rotY: Math.PI, pose: 'sit', laptopIdx: 6 },
  { x:  2.20, y: 0, z: -3.6, rotY: -0.45,   pose: 'present' }
];

export const IDLE_SLOTS = [
  { x: -11.55, y: 0, z:  2.10, rotY:  Math.PI / 2, pose: 'sit_idle', laptopIdx: 0 },
  { x: -11.00, y: 0, z: -1.35, rotY:  0.28,        pose: 'sit_idle' },
  { x:  -9.35, y: 0, z: -1.35, rotY:  0.14,        pose: 'sit_idle' },
  { x:  -7.70, y: 0, z: -1.35, rotY:  0.04,        pose: 'sit_idle' },
  { x:  -6.05, y: 0, z: -1.35, rotY: -0.06,        pose: 'sit_idle' },
  { x: -11.00, y: 0, z: -4.55, rotY:  0.24,        pose: 'sit_idle' },
  { x:  -9.35, y: 0, z: -4.55, rotY:  0.12,        pose: 'sit_idle' },
  { x:  -7.70, y: 0, z: -4.55, rotY:  0.04,        pose: 'sit_idle' },
  { x:  -6.05, y: 0, z: -4.55, rotY: -0.04,        pose: 'sit_idle' }
];

export const DOG_IDLE_SLOT = { x: -7.55, y: 0.16, z: 2.65, rotY: 0.38, pose: 'dog_rest' };

export const REVIEW_SLOTS = [
  { x: 10.6, y: 1.08, z: -3.40, rotY: Math.PI, pose: 'stand', elevated: true },
  { x: 12.1, y: 1.08, z: -3.40, rotY: Math.PI, pose: 'stand', elevated: true },
  { x:  9.1, y: 1.08, z: -3.20, rotY: Math.PI, pose: 'stand', elevated: true },
  { x: 10.8, y: 0,    z:  3.65, rotY: Math.PI, pose: 'sit', laptopIdx: 7 }
];

export const BLOCKED_SLOTS = [
  { x:  6.4, y: 0, z:  2.80, rotY: 0, pose: 'blocked' },
  { x:  7.8, y: 0, z:  4.50, rotY: 0, pose: 'blocked' },
  { x:  5.2, y: 0, z:  4.50, rotY: 0, pose: 'blocked' }
];

let _shadowTex = null;
function getContactShadowTex() {
  if (!_shadowTex) _shadowTex = makeSoftShadowTex();
  return _shadowTex;
}

function lerp(a, b, t) { return a + (b - a) * t; }
function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

export function createAgentMesh(agent) {
  const role = CLAY_ROLES[agent.id] || CLAY_ROLES['foreman'];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Soft studio contact AO shadow under feet
  const aoDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(role.isDog ? 1.55 : 1.75, role.isDog ? 1.55 : 1.75),
    new THREE.MeshBasicMaterial({ map: getContactShadowTex(), transparent: true, opacity: 0.72, depthWrite: false })
  );
  aoDisc.rotation.x = -Math.PI / 2;
  aoDisc.position.y = 0.035;
  group.add(aoDisc);

  // Selection ring on floor
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, side: THREE.DoubleSide, transparent: true, opacity: 0.82 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.88, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  ring.visible = false;
  group.add(ring);

  // Blocked warning diamond above head
  const blockedCue = new THREE.Group();
  const cueMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.65, roughness: 0.35 });
  blockedCue.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), cueMat));
  blockedCue.position.y = role.isDog ? 2.55 : 3.58;
  blockedCue.visible = false;
  group.add(blockedCue);

  // 1) Intern TONG Matte-Clay Shiba Inu Puppy
  if (role.isDog) {
    const shiba = buildShibaTong(bodyGroup);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.2, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.1;
    hit.userData.agentId = agent.id;
    group.add(hit);
    return {
      group, bodyGroup, ring, blockedCue, isDog: true,
      headGroup: shiba.headGroup, tail: shiba.tail, legs: shiba.legs, miniBook: shiba.miniBook,
      hitMesh: hit
    };
  }

  // 2) 1:3.6 Sculpted Matte-Clay Human Figurine (~3.05 units tall)
  const skinMat = clayMat(0xebc4a3, { rough: 0.78 });
  const blushMat = clayMat(0xe5a191, { rough: 0.84, opacity: 0.42 });
  const eyeMat = clayMat(0x2d221c, { rough: 0.38 });
  const catchMat = clayMat(0xffffff, { rough: 0.12 });
  const hairMat = clayMat(role.hair, { rough: 0.86 });
  const outfitMat = clayMat(role.outfit, { rough: 0.84 });
  const sleeveMat = clayMat(role.sleeves || role.outfit, { rough: 0.84 });
  const shirtMat = clayMat(role.shirt || 0xf4ede0, { rough: 0.82 });
  const pantsMat = clayMat(role.pants || 0x404242, { rough: 0.86 });
  const shoeMat = clayMat(role.shoe || 0x453932, { rough: 0.76 });
  const btnMat = clayMat(0x4b4c4a, { rough: 0.72 });

  // Articulated Legs + Rounded Matte-Clay Shoes
  const makeLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.21, 0.98, 0);
    addPart(pivot, new THREE.CylinderGeometry(0.145, 0.138, 0.72, 16), pantsMat, 0, -0.38, 0);
    if (role.flats) {
      addPart(pivot, new THREE.CylinderGeometry(0.11, 0.11, 0.14, 12), skinMat, 0, -0.78, 0, false);
    }
    const shoe = addPart(pivot, new THREE.SphereGeometry(0.165, 14, 12), shoeMat, 0, -0.88, 0.06);
    shoe.scale.set(0.95, 0.56, 1.38);
    bodyGroup.add(pivot);
    return pivot;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Tapered Matte-Clay Torso + Rounded Shoulders + Tailored Outfit Details
  const torso = addPart(bodyGroup, new THREE.CylinderGeometry(0.41, 0.46, 0.94, 24), outfitMat, 0, 1.44, 0);
  torso.scale.set(1.06, 1, 0.78);
  const shoulders = addPart(bodyGroup, new THREE.SphereGeometry(0.44, 20, 14), outfitMat, 0, 1.84, 0);
  shoulders.scale.set(1.10, 0.44, 0.78);

  // Cream collared shirt V-front + angled 3D collar flaps
  const shirtFront = addPart(bodyGroup, new THREE.CylinderGeometry(0.20, 0.10, 0.46, 14), shirtMat, 0, 1.72, 0.25);
  shirtFront.scale.set(1.0, 1.0, 0.55);
  [-1, 1].forEach((s) => {
    const flap = addPart(bodyGroup, new THREE.BoxGeometry(0.14, 0.09, 0.06), shirtMat, s * 0.12, 1.94, 0.24, false);
    flap.rotation.z = s * -0.45;
    flap.rotation.y = s * -0.25;
  });

  // Outfit-specific 3D tailoring (blazer lapels / cardigan buttons / tie / bowtie / belt)
  if (role.outfitType === 'blazer') {
    [-1, 1].forEach((s) => {
      const lapel = addPart(bodyGroup, new THREE.BoxGeometry(0.13, 0.42, 0.06), outfitMat, s * 0.20, 1.70, 0.31, false);
      lapel.rotation.z = s * 0.22;
      addPart(bodyGroup, new THREE.BoxGeometry(0.16, 0.04, 0.04), clayMat(role.outfit, { rough: 0.90 }), s * 0.26, 1.18, 0.34, false);
    });
    if (role.belt) {
      addPart(bodyGroup, new THREE.BoxGeometry(0.84, 0.09, 0.68), clayMat(0x4b3b30), 0, 1.01, 0.01, false);
      addPart(bodyGroup, new THREE.BoxGeometry(0.12, 0.10, 0.06), clayMat(0x9ca3af, { rough: 0.4, metal: 0.5 }), 0, 1.01, 0.35, false);
    }
    if (role.lapelPin) {
      addPart(bodyGroup, new THREE.SphereGeometry(0.032, 8, 8), clayMat(0xc8a962, { rough: 0.4, metal: 0.4 }), 0.23, 1.78, 0.35, false);
    }
  } else if (role.outfitType === 'cardigan') {
    if (role.openCardigan) {
      addPart(bodyGroup, new THREE.BoxGeometry(0.28, 0.86, 0.06), shirtMat, 0, 1.44, 0.33, false);
    } else if (role.buttons) {
      for (let i = 0; i < role.buttons; i++) {
        addPart(bodyGroup, new THREE.SphereGeometry(0.032, 8, 8), btnMat, 0, 1.44 - i * 0.17, 0.36, false);
      }
    }
  }
  if (role.tie) {
    addPart(bodyGroup, new THREE.BoxGeometry(0.09, 0.46, 0.05), clayMat(role.tie), 0, 1.54, 0.36, false);
    addPart(bodyGroup, new THREE.SphereGeometry(0.055, 10, 8), clayMat(role.tie), 0, 1.82, 0.35, false);
  }
  if (role.bowtie) {
    const bowM = clayMat(role.bowtie);
    const bL = addPart(bodyGroup, new THREE.ConeGeometry(0.075, 0.14, 10), bowM, -0.08, 1.87, 0.34, false);
    bL.rotation.z = -Math.PI / 2;
    const bR = addPart(bodyGroup, new THREE.ConeGeometry(0.075, 0.14, 10), bowM,  0.08, 1.87, 0.34, false);
    bR.rotation.z =  Math.PI / 2;
    addPart(bodyGroup, new THREE.SphereGeometry(0.042, 8, 8), bowM, 0, 1.87, 0.35, false);
  }

  // Articulated Arms + Cuffs + Peach Clay Hands
  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.54, 1.79, 0);
    addPart(pivot, new THREE.CapsuleGeometry(0.132, 0.46, 8, 14), sleeveMat, 0, -0.28, 0);
    addPart(pivot, new THREE.SphereGeometry(0.118, 12, 10), skinMat, 0, -0.60, 0);
    bodyGroup.add(pivot);
    return pivot;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Role-specific miniature 3D prop (hidden while seated typing at laptop)
  const { propGroup, propGroupL } = buildClayProp(role.prop, armR, armL);

  // Neck + Iconic 1:3.6 Sculpted Matte-Clay Head
  addPart(bodyGroup, new THREE.CylinderGeometry(0.14, 0.16, 0.24, 14), skinMat, 0, 2.02, 0);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.48, 0);
  const head = addPart(headGroup, new THREE.SphereGeometry(0.52, 28, 22), skinMat, 0, 0, 0);
  head.scale.set(0.96, 1.01, 0.91);

  // Protruding cute matte-clay side ears
  [-1, 1].forEach((s) => {
    const ear = addPart(headGroup, new THREE.SphereGeometry(0.115, 14, 12), skinMat, s * 0.50, -0.02, -0.02);
    ear.scale.set(0.84, 1.0, 0.72);
  });

  // Sculpted tiny 3D button nose
  addPart(headGroup, new THREE.CapsuleGeometry(0.026, 0.036, 6, 10), skinMat, 0, -0.035, 0.48, false);

  // Glossy-matte bead eyes + specular catchlight dots + sculpted horizontal eyebrows + subtle clay blush
  [-1, 1].forEach((s) => {
    addPart(headGroup, new THREE.SphereGeometry(0.050, 14, 12), eyeMat, s * 0.175, 0.015, 0.445, false);
    addPart(headGroup, new THREE.SphereGeometry(0.015, 8, 8), catchMat, s * 0.175 + 0.018, 0.032, 0.488, false);
    const brow = addPart(headGroup, new THREE.CapsuleGeometry(0.016, 0.072, 6, 8), hairMat, s * 0.175, 0.125, 0.44, false);
    brow.rotation.z = Math.PI / 2;
    const blush = addPart(headGroup, new THREE.SphereGeometry(0.072, 10, 8), blushMat, s * 0.275, -0.085, 0.395, false);
    blush.scale.set(1.2, 0.75, 0.4);
  });

  // Optional 3D round thin-rim glasses (share, kb, stock, platform)
  if (role.glasses) {
    const frameM = clayMat(0x463529, { rough: 0.45, metal: 0.25 });
    const lensM = clayMat(0xffffff, { rough: 0.1, opacity: 0.14 });
    [-1, 1].forEach((s) => {
      addPart(headGroup, new THREE.TorusGeometry(0.132, 0.017, 10, 24), frameM, s * 0.18, 0.015, 0.485, false);
      addPart(headGroup, new THREE.CircleGeometry(0.12, 18), lensM, s * 0.18, 0.015, 0.482, false);
      const temple = addPart(headGroup, new THREE.BoxGeometry(0.02, 0.02, 0.42), frameM, s * 0.36, 0.02, 0.27, false);
      temple.rotation.y = s * -0.22;
    });
    addPart(headGroup, new THREE.BoxGeometry(0.10, 0.022, 0.022), frameM, 0, 0.02, 0.485, false);
  }

  // Sculpted Multi-Volume Clay Hair
  buildClayHair(headGroup, role.hairStyle, hairMat);
  bodyGroup.add(headGroup);

  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.15, 10), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.58;
  hit.userData.agentId = agent.id;
  group.add(hit);

  return {
    group, bodyGroup, headGroup, armL, armR, legL, legR,
    propGroup, propGroupL, ring, blockedCue, isDog: false, hitMesh: hit
  };
}

// Aisle & Stair-aware Waypoint Pathfinding (respects glass partition & elevated room stairs)
export function computeWaypoints(cur, dst) {
  const pts = [];
  const curElev = cur.y > 0.5;
  const dstElev = dst.y > 0.5;
  if (curElev && !dstElev) {
    pts.push({ x: 7.4, y: 1.08, z: -1.45 });
    pts.push({ x: 5.8, y: 0,    z: -1.45 });
    pts.push({ x: 5.6, y: 0,    z:  4.60 });
  } else if (!curElev && dstElev) {
    pts.push({ x: 5.6, y: 0,    z:  4.60 });
    pts.push({ x: 5.8, y: 0,    z: -1.45 });
    pts.push({ x: 7.4, y: 1.08, z: -1.45 });
  } else if (!curElev && !dstElev && Math.hypot(dst.x - cur.x, dst.z - cur.z) > 4.5) {
    if (cur.x < -5.5 && cur.z < -0.5 && dst.z > 0.5) {
      // Leave left waiting lounge via clean corridor before heading to center desks
      pts.push({ x: -5.2, y: 0, z: -0.2 });
      pts.push({ x: -5.2, y: 0, z: 4.75 });
      pts.push({ x: dst.x, y: 0, z: 4.75 });
    } else if (cur.z > 0.5 && dst.x < -5.5 && dst.z < -0.5) {
      // Return from center desks to left waiting lounge cleanly
      pts.push({ x: cur.x, y: 0, z: 4.75 });
      pts.push({ x: -5.2, y: 0, z: 4.75 });
      pts.push({ x: -5.2, y: 0, z: -0.2 });
    } else {
      const aisleZ = (cur.z < -0.5 && dst.z < -0.5) ? -2.95 : 4.75;
      pts.push({ x: cur.x, y: 0, z: aisleZ });
      pts.push({ x: dst.x, y: 0, z: aisleZ });
    }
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
    const isResting = !walking && actor.target.pose === 'dog_rest';
    m.bodyGroup.position.y = walking
      ? Math.abs(Math.sin(actor.walkPhase)) * 0.15
      : (isResting ? -0.10 + Math.sin(t * 2.0) * 0.014 : Math.sin(t * 2.2) * 0.015);
    m.tail.rotation.z = Math.sin(t * (walking ? 14 : (isResting ? 4.8 : 6.5))) * (isResting ? 0.32 : 0.42);
    m.headGroup.rotation.y = walking ? 0 : Math.sin(t * 0.95) * (isResting ? 0.24 : 0.16);
    m.headGroup.rotation.z = walking ? 0 : Math.sin(t * 0.75) * 0.07;
    if (m.miniBook) m.miniBook.visible = !walking;
    m.legs.forEach((lg, i) => {
      if (walking) {
        lg.rotation.x = Math.sin(actor.walkPhase + (i % 2 ? Math.PI : 0)) * 0.45;
      } else if (isResting) {
        lg.rotation.x = i < 2 ? -0.65 : 0.55;
      } else {
        lg.rotation.x = 0;
      }
    });
    return;
  }

  const pose = walking ? 'walk' : actor.target.pose;
  const showProps = pose !== 'sit' && pose !== 'sit_idle';
  if (m.propGroup) m.propGroup.visible = showProps;
  if (m.propGroupL) m.propGroupL.visible = showProps;

  if (pose === 'walk') {
    const stride = Math.sin(actor.walkPhase) * 0.42;
    m.bodyGroup.position.y = Math.abs(Math.sin(actor.walkPhase)) * 0.10;
    m.bodyGroup.rotation.x = 0;
    m.legL.rotation.x = stride;
    m.legR.rotation.x = -stride;
    m.armL.rotation.x = -stride * 0.72;
    m.armR.rotation.x = -0.35 + stride * 0.35;
    m.armL.rotation.z = 0.08;
    m.armR.rotation.z = -0.08;
    m.headGroup.rotation.y = 0;
    m.headGroup.rotation.z = 0;
  } else if (pose === 'sit') {
    // Active working seated posture leaning slightly forward at laptop desk
    m.bodyGroup.position.y = -0.14;
    m.bodyGroup.rotation.x = 0.05;
    m.legL.rotation.x = -1.32;
    m.legR.rotation.x = -1.32;
    m.armL.rotation.x = -0.82 + Math.sin(t * 7.5 + actor.seed) * 0.07;
    m.armR.rotation.x = -0.82 + Math.cos(t * 7.5 + actor.seed) * 0.07;
    m.armL.rotation.z = -0.14;
    m.armR.rotation.z = 0.14;
    m.headGroup.rotation.y = Math.sin(t * 1.1 + actor.seed) * 0.09;
    m.headGroup.rotation.z = 0;
  } else if (pose === 'sit_idle') {
    // Relaxed standby seated posture on lounge chair (feet off floor cleanly, gentle breathing & looking around)
    m.bodyGroup.position.y = -0.14 + Math.sin(t * 1.85 + actor.seed) * 0.012;
    m.bodyGroup.rotation.x = -0.04;
    m.legL.rotation.x = -1.26;
    m.legR.rotation.x = -1.26;
    m.armL.rotation.x = -0.40 + Math.sin(t * 1.35 + actor.seed) * 0.04;
    m.armR.rotation.x = -0.40 + Math.cos(t * 1.25 + actor.seed) * 0.04;
    m.armL.rotation.z = 0.08;
    m.armR.rotation.z = -0.08;
    m.headGroup.rotation.y = Math.sin(t * 0.82 + actor.seed * 1.7) * 0.24;
    m.headGroup.rotation.z = Math.sin(t * 0.58 + actor.seed) * 0.045;
  } else if (pose === 'present') {
    m.bodyGroup.position.y = Math.sin(t * 2.0) * 0.02;
    m.bodyGroup.rotation.x = 0;
    m.legL.rotation.x = 0; m.legR.rotation.x = 0;
    m.armL.rotation.x = -0.15; m.armL.rotation.z = 0.10;
    m.armR.rotation.x = -0.85 + Math.sin(t * 2.4) * 0.14;
    m.armR.rotation.z = -0.22;
    m.headGroup.rotation.y = Math.sin(t * 1.3) * 0.16;
    m.headGroup.rotation.z = 0;
  } else if (pose === 'blocked') {
    m.bodyGroup.position.y = Math.abs(Math.sin(t * 3.8)) * 0.07;
    m.bodyGroup.rotation.x = 0;
    m.legL.rotation.x = 0; m.legR.rotation.x = 0;
    m.armL.rotation.x = -0.2; m.armL.rotation.z = 0.12;
    m.armR.rotation.x = -2.2 + Math.sin(t * 5.2) * 0.14;
    m.armR.rotation.z = -0.24;
    m.headGroup.rotation.z = 0;
  } else {
    // Relaxed standing showcase holding role prop cleanly in front
    m.bodyGroup.position.y = Math.sin(t * 1.8 + actor.seed) * 0.018;
    m.bodyGroup.rotation.x = 0;
    m.legL.rotation.x = 0; m.legR.rotation.x = 0;
    m.armL.rotation.x = -0.12 + Math.sin(t * 1.2 + actor.seed) * 0.04;
    m.armR.rotation.x = -0.42 + Math.sin(t * 1.2 + actor.seed) * 0.04;
    m.armL.rotation.z = 0.10; m.armR.rotation.z = -0.10;
    m.headGroup.rotation.y = Math.sin(t * 0.85 + actor.seed) * 0.14;
    m.headGroup.rotation.z = 0;
  }
}

// Local-only Simulation Preview statuses (cycles every 7s when enabled, never writes to backend)
export function getSimStatus(agentId, phaseIdx) {
  const patterns = [
    { 'foreman': 'done', 'portal-agent': 'working', 'share-agent': 'working', 'finlab-decision-agent': 'working', 'finlab-stock-agent': 'working', 'finlab-risk-agent': 'blocked', 'finlab-platform-agent': 'done', 'kb-agent': 'idle', 'revival-agent': 'idle', 'finlab-market-agent': 'working', 'intern-agent': 'idle' },
    { 'foreman': 'working', 'portal-agent': 'done', 'share-agent': 'idle', 'finlab-decision-agent': 'done', 'finlab-stock-agent': 'working', 'finlab-risk-agent': 'working', 'finlab-platform-agent': 'working', 'kb-agent': 'working', 'revival-agent': 'working', 'finlab-market-agent': 'blocked', 'intern-agent': 'working' },
    { 'foreman': 'done', 'portal-agent': 'working', 'share-agent': 'done', 'finlab-decision-agent': 'idle', 'finlab-stock-agent': 'done', 'finlab-risk-agent': 'done', 'finlab-platform-agent': 'idle', 'kb-agent': 'working', 'revival-agent': 'idle', 'finlab-market-agent': 'working', 'intern-agent': 'done' }
  ];
  const map = patterns[phaseIdx % patterns.length];
  return map[agentId] || 'idle';
}
