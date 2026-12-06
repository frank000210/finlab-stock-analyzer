// Matte-Clay Figurine Catalog, Sculpted Hairstyles, Role Props & Shiba TONG Builder
// 1:1 3D replica of agent-dashboard/assets/clay/fig-*.webp matte polymer-clay figurines
import * as THREE from './three.module.min.js';

const _matCache = new Map();
export function clayMat(hex, opts = {}) {
  const rough = opts.rough != null ? opts.rough : 0.82;
  const metal = opts.metal != null ? opts.metal : 0.02;
  const opacity = opts.opacity != null ? opts.opacity : 1;
  const key = `${hex}|${rough}|${metal}|${opacity}`;
  if (_matCache.has(key)) return _matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color: hex,
    roughness: rough,
    metalness: metal,
    transparent: opacity < 1,
    opacity
  });
  _matCache.set(key, m);
  return m;
}

export function addPart(parent, geo, mat, x, y, z, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (shadow) { m.castShadow = true; m.receiveShadow = true; }
  parent.add(m);
  return m;
}

// 1:1 Role Appearance Spec matching assets/clay/fig-*.webp
export const CLAY_ROLES = {
  'foreman': {
    outfit: 0xc8b294, outfitType: 'blazer', shirt: 0xf4ede0, tie: 0x5c6642, belt: true,
    pants: 0x454745, shoe: 0x523b30, flats: false,
    hair: 0x4b3b30, hairStyle: 'sidepart', glasses: false, prop: 'clipboard'
  },
  'portal-agent': {
    outfit: 0x5c6674, outfitType: 'blazer', shirt: 0xf4ede0, bowtie: 0x844a4d,
    pants: 0x424446, shoe: 0x3b3836, flats: false,
    hair: 0x3f332b, hairStyle: 'sidepart', glasses: false, prop: 'map'
  },
  'share-agent': {
    outfit: 0x8c976b, outfitType: 'cardigan', shirt: 0xf4ede0, buttons: 3,
    pants: 0x3e403e, shoe: 0x3c3b3b, flats: true,
    hair: 0x624a3a, hairStyle: 'bob', glasses: true, prop: 'notebook'
  },
  'revival-agent': {
    outfit: 0x90788a, outfitType: 'cardigan', shirt: 0xf4ede0, openCardigan: true,
    pants: 0x3e403e, shoe: 0x3e3c3c, flats: true,
    hair: 0x4f3d33, hairStyle: 'wavy', glasses: false, prop: 'book'
  },
  'kb-agent': {
    outfit: 0x6f8092, outfitType: 'cardigan', shirt: 0xf4ede0, buttons: 3,
    pants: 0x3d3e3e, shoe: 0x3c3b3b, flats: true,
    hair: 0x614e41, hairStyle: 'bun', glasses: true, prop: 'books'
  },
  'finlab-decision-agent': {
    outfit: 0x829688, outfitType: 'vest', shirt: 0xeee6d6, sleeves: 0xeee6d6,
    pants: 0x4d4e4c, shoe: 0x595652, flats: false,
    hair: 0x52453b, hairStyle: 'sidepart', glasses: false, prop: 'target'
  },
  'finlab-stock-agent': {
    outfit: 0xb66543, outfitType: 'cardigan', shirt: 0xf2e9d8, buttons: 3,
    pants: 0x383938, shoe: 0x3a3735, flats: false,
    hair: 0x564438, hairStyle: 'parted', glasses: true, prop: 'kline'
  },
  'finlab-market-agent': {
    outfit: 0xb59158, outfitType: 'vest', shirt: 0xeee6d6, sleeves: 0xeee6d6,
    pants: 0x4f504e, shoe: 0x575450, flats: false,
    hair: 0x524338, hairStyle: 'sidepart', glasses: false, prop: 'wheel'
  },
  'finlab-risk-agent': {
    outfit: 0x5b636d, outfitType: 'blazer', shirt: 0xf2e9d8, buttons: 2, lapelPin: true,
    pants: 0x3e4042, shoe: 0x4d3a31, flats: false,
    hair: 0x4b3d33, hairStyle: 'sidepart', glasses: false, prop: 'shield'
  },
  'finlab-platform-agent': {
    outfit: 0x7ba2c4, outfitType: 'cardigan', shirt: 0xf2e9d8, buttons: 3,
    pants: 0x3a3b3b, shoe: 0x3c3937, flats: false,
    hair: 0x57463a, hairStyle: 'parted', glasses: true, prop: 'gears'
  },
  'intern-agent': { isDog: true }
};

// Multi-volume sculpted matte-clay hair matching each fig-*.webp silhouette
export function buildClayHair(headGroup, style, hairMat) {
  // Base back/top sculpted crown
  const crown = addPart(headGroup, new THREE.SphereGeometry(0.545, 24, 18), hairMat, 0, 0.13, -0.07);
  crown.scale.set(0.99, 0.86, 0.96);

  // Side temples hugging above ears
  [-1, 1].forEach((s) => {
    const temple = addPart(headGroup, new THREE.CapsuleGeometry(0.11, 0.24, 6, 10), hairMat, s * 0.46, 0.12, -0.04);
    temple.rotation.z = s * 0.14;
  });

  if (style === 'sidepart') {
    const wave = addPart(headGroup, new THREE.SphereGeometry(0.32, 18, 14), hairMat, 0.08, 0.44, 0.18);
    wave.scale.set(1.42, 0.56, 0.84);
    wave.rotation.z = -0.12;
    const sideLock = addPart(headGroup, new THREE.SphereGeometry(0.22, 14, 12), hairMat, -0.32, 0.36, 0.14);
    sideLock.scale.set(0.9, 0.58, 0.9);
  } else if (style === 'parted') {
    const bangL = addPart(headGroup, new THREE.SphereGeometry(0.26, 16, 12), hairMat, -0.19, 0.39, 0.24);
    bangL.scale.set(1.12, 0.58, 0.78);
    bangL.rotation.z = 0.26;
    const bangR = addPart(headGroup, new THREE.SphereGeometry(0.25, 16, 12), hairMat, 0.21, 0.40, 0.23);
    bangR.scale.set(1.06, 0.56, 0.78);
    bangR.rotation.z = -0.24;
  } else if (style === 'bob') {
    const sweep = addPart(headGroup, new THREE.SphereGeometry(0.31, 16, 12), hairMat, 0.09, 0.41, 0.18);
    sweep.scale.set(1.38, 0.58, 0.82);
    sweep.rotation.z = -0.22;
    const backBob = addPart(headGroup, new THREE.SphereGeometry(0.52, 20, 16), hairMat, 0, -0.10, -0.18);
    backBob.scale.set(1.08, 0.88, 0.78);
    [-1, 1].forEach((s) => {
      const sideBob = addPart(headGroup, new THREE.CapsuleGeometry(0.17, 0.42, 8, 12), hairMat, s * 0.45, -0.06, -0.12);
      sideBob.rotation.z = s * -0.14;
    });
  } else if (style === 'wavy') {
    const sweep = addPart(headGroup, new THREE.SphereGeometry(0.30, 16, 12), hairMat, -0.08, 0.41, 0.19);
    sweep.scale.set(1.35, 0.56, 0.82);
    sweep.rotation.z = 0.20;
    const backHair = addPart(headGroup, new THREE.SphereGeometry(0.54, 20, 16), hairMat, 0, -0.16, -0.20);
    backHair.scale.set(1.12, 0.96, 0.76);
    [-1, 1].forEach((s) => {
      const flare = addPart(headGroup, new THREE.CapsuleGeometry(0.17, 0.50, 8, 12), hairMat, s * 0.46, -0.14, -0.14);
      flare.rotation.z = s * 0.16;
    });
  } else if (style === 'bun') {
    const bangL = addPart(headGroup, new THREE.SphereGeometry(0.24, 14, 12), hairMat, -0.18, 0.36, 0.22);
    bangL.scale.set(1.05, 0.52, 0.78);
    bangL.rotation.z = 0.28;
    const bangR = addPart(headGroup, new THREE.SphereGeometry(0.24, 14, 12), hairMat, 0.18, 0.36, 0.22);
    bangR.scale.set(1.05, 0.52, 0.78);
    bangR.rotation.z = -0.28;
    const bun = addPart(headGroup, new THREE.SphereGeometry(0.24, 18, 14), hairMat, 0, 0.62, -0.10);
    bun.scale.set(1.06, 0.84, 0.98);
  }
}

// Role-specific miniature matte-clay props matching fig-*.webp
export function buildClayProp(propType, armR, armL) {
  const propGroup = new THREE.Group();
  const propGroupL = new THREE.Group();
  const creamM = clayMat(0xf4ede0, { rough: 0.82 });
  const boardTanM = clayMat(0xc9ad85, { rough: 0.80 });
  const sageM = clayMat(0x7c9070, { rough: 0.82 });
  const metalM = clayMat(0x9ca3af, { rough: 0.45, metal: 0.45 });

  // Right-hand anchor near palm
  propGroup.position.set(0.02, -0.62, 0.24);
  propGroupL.position.set(-0.02, -0.62, 0.22);

  if (propType === 'clipboard') {
    addPart(propGroup, new THREE.BoxGeometry(0.42, 0.54, 0.05), boardTanM, 0, 0.04, 0);
    addPart(propGroup, new THREE.BoxGeometry(0.34, 0.44, 0.055), creamM, 0, 0.02, 0.01);
    addPart(propGroup, new THREE.BoxGeometry(0.16, 0.07, 0.07), clayMat(0xa89b84), 0, 0.27, 0.02);
  } else if (propType === 'map') {
    // Tri-fold architectural blueprint map
    [-0.22, 0, 0.22].forEach((mx, i) => {
      const panel = addPart(propGroup, new THREE.BoxGeometry(0.22, 0.40, 0.03), creamM, mx, 0.06, i === 1 ? -0.02 : 0.01);
      panel.rotation.y = i === 0 ? 0.22 : (i === 2 ? -0.22 : 0);
    });
    addPart(propGroup, new THREE.BoxGeometry(0.16, 0.16, 0.035), sageM, -0.08, 0.10, 0.01);
    addPart(propGroup, new THREE.BoxGeometry(0.14, 0.12, 0.035), clayMat(0xa3ad8d), 0.12, 0.02, 0.01);
  } else if (propType === 'notebook') {
    // Spiral notebook in right hand + yellow pencil in left hand
    addPart(propGroup, new THREE.BoxGeometry(0.36, 0.44, 0.06), creamM, 0, 0.04, 0);
    for (let i = -2; i <= 2; i++) {
      addPart(propGroup, new THREE.TorusGeometry(0.032, 0.01, 6, 12), metalM, i * 0.068, 0.26, 0.01, false);
    }
    const pencil = addPart(propGroupL, new THREE.CylinderGeometry(0.024, 0.024, 0.42, 8), clayMat(0xe5b95c), 0, 0.06, 0.06);
    pencil.rotation.z = -0.65;
    pencil.rotation.x = 0.25;
  } else if (propType === 'book') {
    // Open book with golden ribbon bookmark
    const covL = addPart(propGroup, new THREE.BoxGeometry(0.28, 0.36, 0.05), clayMat(0xa39972), -0.13, 0.05, 0.02);
    covL.rotation.y = 0.36;
    const covR = addPart(propGroup, new THREE.BoxGeometry(0.28, 0.36, 0.05), clayMat(0xa39972), 0.13, 0.05, 0.02);
    covR.rotation.y = -0.36;
    const pg = addPart(propGroup, new THREE.BoxGeometry(0.44, 0.31, 0.04), creamM, 0, 0.06, 0.03);
    addPart(propGroup, new THREE.BoxGeometry(0.06, 0.22, 0.05), clayMat(0xe3a84f), 0.09, 0.08, 0.05, false);
    pg.scale.set(1, 1, 0.8);
  } else if (propType === 'books') {
    // Stack of 3 matte hardcover books
    [0, 0.11, 0.22].forEach((by, i) => {
      const col = i === 0 ? 0x6f7560 : (i === 1 ? 0x9b947c : 0xc2b291);
      addPart(propGroup, new THREE.BoxGeometry(0.46, 0.09, 0.32), clayMat(col), -0.06, by, 0);
      addPart(propGroup, new THREE.BoxGeometry(0.42, 0.06, 0.28), creamM, -0.04, by, 0.03, false);
    });
  } else if (propType === 'target') {
    // Cream tablet with concentric sage bullseye
    addPart(propGroup, new THREE.BoxGeometry(0.40, 0.50, 0.05), creamM, 0, 0.05, 0);
    [0.14, 0.09, 0.04].forEach((r) => {
      addPart(propGroup, new THREE.TorusGeometry(r, 0.014, 8, 20), sageM, 0, 0.05, 0.032, false);
    });
  } else if (propType === 'kline') {
    // Cream K-line candlestick board
    addPart(propGroup, new THREE.BoxGeometry(0.54, 0.40, 0.05), creamM, 0.04, 0.06, 0);
    const bars = [
      { x: -0.16, h: 0.14, y: 0.03, c: 0xb95343 },
      { x: -0.07, h: 0.16, y: 0.06, c: 0x678e67 },
      { x:  0.02, h: 0.20, y: 0.10, c: 0xb95343 },
      { x:  0.11, h: 0.15, y: 0.04, c: 0xb95343 },
      { x:  0.20, h: 0.19, y: 0.08, c: 0x678e67 }
    ];
    bars.forEach((b) => {
      addPart(propGroup, new THREE.BoxGeometry(0.055, b.h, 0.04), clayMat(b.c), b.x + 0.04, b.y, 0.03, false);
    });
  } else if (propType === 'wheel') {
    // Cream tablet with 3-color sector rotation pie wheel
    addPart(propGroup, new THREE.BoxGeometry(0.40, 0.50, 0.05), creamM, 0, 0.05, 0);
    const segCols = [0x618762, 0xc96348, 0xd49c45];
    segCols.forEach((col, i) => {
      const seg = addPart(
        propGroup,
        new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12, 1, false, i * ((Math.PI * 2) / 3), (Math.PI * 2) / 3),
        clayMat(col), 0, 0.05, 0.03, false
      );
      seg.rotation.x = Math.PI / 2;
    });
    const dot = addPart(propGroup, new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), clayMat(0x2d343d), 0, 0.05, 0.032, false);
    dot.rotation.x = Math.PI / 2;
  } else if (propType === 'shield') {
    // Olive-sage tablet with raised cream shield emblem
    addPart(propGroup, new THREE.BoxGeometry(0.40, 0.48, 0.05), clayMat(0x98976b), 0, 0.05, 0);
    addPart(propGroup, new THREE.BoxGeometry(0.18, 0.22, 0.04), creamM, 0, 0.06, 0.032, false);
  } else if (propType === 'gears') {
    // Cream board with blue & green gears
    addPart(propGroup, new THREE.BoxGeometry(0.46, 0.48, 0.05), creamM, 0, 0.06, 0);
    addPart(propGroup, new THREE.TorusGeometry(0.09, 0.032, 8, 14), clayMat(0x4a7599), -0.06, 0.04, 0.032, false);
    addPart(propGroup, new THREE.TorusGeometry(0.065, 0.025, 8, 12), clayMat(0x5c8564), 0.10, -0.03, 0.032, false);
  }

  armR.add(propGroup);
  if (propGroupL.children.length > 0) armL.add(propGroupL);
  return { propGroup, propGroupL };
}

// 1:1 Matte-Clay Shiba Inu Puppy for Intern TONG matching assets/clay/fig-intern.webp
export function buildShibaTong(bodyGroup) {
  const furMain = clayMat(0xd8a05d, { rough: 0.82 });
  const furCream = clayMat(0xf5eddc, { rough: 0.84 });
  const collarM = clayMat(0x6e8e8b, { rough: 0.76 });
  const brassM = clayMat(0xc4af74, { rough: 0.42, metal: 0.35 });
  const darkM = clayMat(0x2c221c, { rough: 0.45 });
  const glossWhite = clayMat(0xffffff, { rough: 0.15 });

  // Plump matte-clay torso + cream chest bib
  const torso = addPart(bodyGroup, new THREE.CapsuleGeometry(0.42, 0.46, 10, 18), furMain, 0, 0.72, -0.04);
  torso.scale.set(1.0, 1.0, 1.14);
  const chest = addPart(bodyGroup, new THREE.SphereGeometry(0.36, 16, 14), furCream, 0, 0.78, 0.24);
  chest.scale.set(0.95, 1.05, 0.72);

  // Hind thighs + 4 cute paws with cream socks
  addPart(bodyGroup, new THREE.SphereGeometry(0.26, 14, 12), furMain, -0.32, 0.48, -0.18);
  addPart(bodyGroup, new THREE.SphereGeometry(0.26, 14, 12), furMain,  0.32, 0.48, -0.18);

  const legs = [];
  [[-0.20, 0.32], [0.20, 0.32], [-0.26, -0.22], [0.26, -0.22]].forEach(([lx, lz], idx) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.46, lz);
    const legMesh = addPart(legPivot, new THREE.CapsuleGeometry(0.115, 0.28, 6, 12), furMain, 0, -0.18, 0);
    if (idx >= 2) legMesh.scale.set(1.08, 0.88, 1.08);
    addPart(legPivot, new THREE.SphereGeometry(0.125, 10, 8), furCream, 0, -0.36, 0.04);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  });

  // Curly Shiba arc tail (pivoted for happy wag)
  const tail = new THREE.Group();
  tail.position.set(0, 0.78, -0.46);
  const tailArc = addPart(tail, new THREE.TorusGeometry(0.23, 0.095, 10, 18, Math.PI * 1.38), furMain, 0, 0.20, -0.10);
  tailArc.rotation.y = Math.PI * 0.5;
  tailArc.rotation.z = 0.36;
  bodyGroup.add(tail);

  // Teal collar + round brass name tag
  addPart(bodyGroup, new THREE.CylinderGeometry(0.35, 0.38, 0.13, 20), collarM, 0, 1.14, 0.14);
  const tag = addPart(bodyGroup, new THREE.CylinderGeometry(0.105, 0.105, 0.035, 16), brassM, 0, 1.02, 0.50);
  tag.rotation.x = Math.PI / 2;

  // Sculpted Shiba head + cream cheeks & muzzle + maro eyebrow dots + upright triangular ears
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.60, 0.18);
  const head = addPart(headGroup, new THREE.SphereGeometry(0.52, 24, 20), furMain, 0, 0, 0);
  head.scale.set(1.06, 0.94, 0.95);
  const cheeks = addPart(headGroup, new THREE.SphereGeometry(0.41, 18, 14), furCream, 0, -0.13, 0.16);
  cheeks.scale.set(1.15, 0.68, 0.78);
  addPart(headGroup, new THREE.SphereGeometry(0.20, 14, 12), furCream, 0, -0.12, 0.42);
  addPart(headGroup, new THREE.SphereGeometry(0.082, 12, 10), darkM, 0, -0.05, 0.59);

  // Glossy dark bead eyes + catchlights + cream maro eyebrows
  [-1, 1].forEach((s) => {
    addPart(headGroup, new THREE.SphereGeometry(0.058, 12, 10), darkM, s * 0.18, 0.06, 0.45, false);
    addPart(headGroup, new THREE.SphereGeometry(0.018, 8, 8), glossWhite, s * 0.18 + 0.02, 0.08, 0.495, false);
    const maro = addPart(headGroup, new THREE.SphereGeometry(0.048, 10, 8), furCream, s * 0.17, 0.19, 0.43, false);
    maro.scale.set(1.15, 0.75, 0.6);
    const ear = addPart(headGroup, new THREE.ConeGeometry(0.18, 0.42, 14), furMain, s * 0.33, 0.48, -0.04);
    ear.rotation.z = s * -0.24;
    const innerEar = addPart(headGroup, new THREE.ConeGeometry(0.10, 0.26, 10), furCream, s * 0.32, 0.46, 0.03, false);
    innerEar.rotation.z = s * -0.24;
  });

  bodyGroup.add(headGroup);

  // Tiny clay notebook resting beside TONG when sitting/idle (from fig-intern.webp)
  const miniBook = new THREE.Group();
  miniBook.position.set(-0.56, 0.08, 0.36);
  miniBook.rotation.y = 0.35;
  addPart(miniBook, new THREE.BoxGeometry(0.32, 0.08, 0.24), clayMat(0xb5ad98), 0, 0, 0);
  addPart(miniBook, new THREE.BoxGeometry(0.29, 0.05, 0.21), furCream, 0.01, 0, 0.01, false);
  addPart(miniBook, new THREE.BoxGeometry(0.04, 0.09, 0.25), clayMat(0x474540), 0.10, 0, 0, false);
  bodyGroup.add(miniBook);

  return { headGroup, tail, legs, miniBook };
}
