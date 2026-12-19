// 力行分館高擬真室內家具與植物模組（依北市圖實景照片比例細節建模）
import * as THREE from '../vendor/three.module.min.js';
import { getWoodTexture, getBookRowTexture, getShelfNumberCardTexture } from './textures.js';

const shared = {};
function getMats() {
  if (shared.ready) return shared;
  shared.woodWarm = new THREE.MeshStandardMaterial({ map: getWoodTexture('warm'), roughness: 0.62, metalness: 0.04 });
  shared.woodWalnut = new THREE.MeshStandardMaterial({ map: getWoodTexture('walnut'), roughness: 0.56, metalness: 0.05 });
  shared.woodLight = new THREE.MeshStandardMaterial({ map: getWoodTexture('light'), roughness: 0.6, metalness: 0.03 });
  shared.creamPanel = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.48, metalness: 0.08 });
  shared.sageSteel = new THREE.MeshStandardMaterial({ color: 0x8ea698, roughness: 0.42, metalness: 0.35 });
  shared.silverMetal = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.36, metalness: 0.58 });
  shared.blueBand = new THREE.MeshStandardMaterial({ color: 0x255fa6, roughness: 0.55, metalness: 0.1 });
  shared.rosePanel = new THREE.MeshStandardMaterial({ color: 0xb78b89, roughness: 0.65, metalness: 0.05 });
  shared.deskTop = new THREE.MeshStandardMaterial({ color: 0xedeae1, roughness: 0.38, metalness: 0.04 });
  shared.frostedGlass = new THREE.MeshPhysicalMaterial({
    color: 0xe6eff5, roughness: 0.32, metalness: 0.05, transmission: 0.45, transparent: true, opacity: 0.72,
  });
  shared.clearGlass = new THREE.MeshPhysicalMaterial({
    color: 0xdff2fa, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.38,
  });
  shared.screenDark = new THREE.MeshStandardMaterial({ color: 0x16202e, roughness: 0.25, metalness: 0.4, emissive: 0x1d4ed8, emissiveIntensity: 0.22 });
  shared.darkBody = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.45, metalness: 0.4 });
  shared.booksGeneral = new THREE.MeshStandardMaterial({ map: getBookRowTexture('general'), roughness: 0.78 });
  shared.booksChildren = new THREE.MeshStandardMaterial({ map: getBookRowTexture('children'), roughness: 0.76 });
  shared.booksTaiwan = new THREE.MeshStandardMaterial({ map: getBookRowTexture('taiwan'), roughness: 0.78 });
  shared.terracotta = new THREE.MeshStandardMaterial({ color: 0xb85838, roughness: 0.82 });
  shared.whitePot = new THREE.MeshStandardMaterial({ color: 0xf4f5f2, roughness: 0.45 });
  shared.leafGreen = new THREE.MeshStandardMaterial({ color: 0x3b7a3e, roughness: 0.72 });
  shared.leafLight = new THREE.MeshStandardMaterial({ color: 0x4f9a4b, roughness: 0.7 });
  shared.trunk = new THREE.MeshStandardMaterial({ color: 0x5c432e, roughness: 0.9 });
  shared.ready = true;
  return shared;
}

function shadow(mesh) {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// 經典北市圖實木條背椅（獨立四腳、座面、雙橫靠背）
export function createWoodChair(walnut = false, scale = 1) {
  const m = getMats();
  const mat = walnut ? m.woodWalnut : m.woodWarm;
  const g = new THREE.Group();
  const seatH = 0.44;
  // 4 legs
  const legGeo = new THREE.BoxGeometry(0.036, seatH, 0.036);
  [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, mat);
    leg.position.set(x, seatH / 2, z);
    g.add(leg);
  });
  // Seat
  const seat = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.40), mat));
  seat.position.y = seatH;
  g.add(seat);
  // Back posts
  const postGeo = new THREE.BoxGeometry(0.034, 0.42, 0.034);
  [-0.18, 0.18].forEach((x) => {
    const p = new THREE.Mesh(postGeo, mat);
    p.position.set(x, seatH + 0.21, -0.18);
    g.add(p);
  });
  // 2 horizontal backrest slats
  [0.18, 0.34].forEach((dy) => {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 0.022), mat);
    slat.position.set(0, seatH + dy, -0.18);
    g.add(slat);
  });
  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

// 精細盆栽（紅陶盆或白盆＋多片立體葉片）
export function createPottedPlant(white = false, scale = 1) {
  const m = getMats();
  const g = new THREE.Group();
  const pot = shadow(new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.08, 0.16, 12),
    white ? m.whitePot : m.terracotta
  ));
  pot.position.y = 0.08;
  g.add(pot);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.18, 8), m.trunk);
  stem.position.y = 0.22;
  g.add(stem);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leaf = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      i % 2 === 0 ? m.leafGreen : m.leafLight
    );
    leaf.scale.set(1.5, 0.32, 0.75);
    leaf.position.set(Math.cos(a) * 0.10, 0.28 + (i % 3) * 0.045, Math.sin(a) * 0.10);
    leaf.rotation.y = -a;
    leaf.rotation.z = 0.35;
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

// 5F 兒童室木柵欄彩色花盒（還原 photo_04）
function createFlowerBox() {
  const m = getMats();
  const g = new THREE.Group();
  const box = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.22), m.woodWalnut));
  box.position.y = 0.07;
  g.add(box);
  const fCols = [0xef4444, 0xf97316, 0xfef08a, 0xf43f5e, 0xf8fafc];
  for (let i = 0; i < 8; i++) {
    const fl = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 7, 6),
      new THREE.MeshStandardMaterial({ color: fCols[i % fCols.length], roughness: 0.65 })
    );
    fl.position.set(-0.2 + i * 0.058, 0.19 + (i % 2) * 0.03, ((i % 3) - 1) * 0.04);
    g.add(fl);
  }
  return g;
}

// 6F/7F 北市圖招牌米白側板＋灰綠鋼製雙面書庫（含架號牌與 5 層雙面圖書）
export function createSteelBookshelf(numCode = '35', length = 3.8, bookStyle = 'general') {
  const m = getMats();
  const g = new THREE.Group();
  const H = 2.02;
  const D = 0.56;
  const bookMat = bookStyle === 'taiwan' ? m.booksTaiwan : m.booksGeneral;

  // Left & Right cream steel end-panels
  const endGeo = new THREE.BoxGeometry(0.06, H, D);
  const endR = shadow(new THREE.Mesh(endGeo, m.creamPanel));
  endR.position.set(length / 2, H / 2, 0);
  g.add(endR);
  const endL = shadow(new THREE.Mesh(endGeo, m.creamPanel));
  endL.position.set(-length / 2, H / 2, 0);
  g.add(endL);

  // Shelf number + classification sign on outer end panel
  const signMat = new THREE.MeshStandardMaterial({ map: getShelfNumberCardTexture(numCode), roughness: 0.5 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.64), signMat);
  sign.position.set(length / 2 + 0.033, H - 0.42, 0);
  sign.rotation.y = Math.PI / 2;
  g.add(sign);

  // Top & Bottom sage steel canopy/base + center divider
  const topBar = shadow(new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, D), m.sageSteel));
  topBar.position.y = H - 0.03;
  g.add(topBar);
  const divider = new THREE.Mesh(new THREE.BoxGeometry(length - 0.06, H - 0.14, 0.03), m.sageSteel);
  divider.position.y = H / 2;
  g.add(divider);

  // 5 shelves + both sides book blocks
  const shelfGeo = new THREE.BoxGeometry(length - 0.06, 0.028, D - 0.04);
  const bookGeo = new THREE.BoxGeometry(length - 0.14, 0.26, 0.21);
  for (let i = 0; i < 5; i++) {
    const sy = 0.16 + i * 0.37;
    const sh = new THREE.Mesh(shelfGeo, m.sageSteel);
    sh.position.y = sy;
    g.add(sh);
    // Front & Back books
    const b1 = new THREE.Mesh(bookGeo, bookMat);
    b1.position.set(0, sy + 0.145, 0.13);
    g.add(b1);
    const b2 = new THREE.Mesh(bookGeo, bookMat);
    b2.position.set(0, sy + 0.145, -0.13);
    g.add(b2);
  }
  return g;
}

// 5F 兒童室原木低書架（頂部擺放紅陶綠植或木柵花欄，還原 photo_03/04）
export function createChildBookshelf(length = 2.8, topper = 'plants') {
  const m = getMats();
  const g = new THREE.Group();
  const H = 1.22;
  const D = 0.54;
  // Side panels
  [-length / 2, length / 2].forEach((x) => {
    const p = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.05, H, D), m.woodWarm));
    p.position.set(x, H / 2, 0);
    g.add(p);
  });
  const top = shadow(new THREE.Mesh(new THREE.BoxGeometry(length + 0.04, 0.045, D + 0.04), m.woodWarm));
  top.position.y = H;
  g.add(top);
  const back = new THREE.Mesh(new THREE.BoxGeometry(length - 0.04, H - 0.08, 0.03), m.woodLight);
  back.position.y = H / 2;
  g.add(back);

  for (let i = 0; i < 3; i++) {
    const sy = 0.14 + i * 0.35;
    const sh = new THREE.Mesh(new THREE.BoxGeometry(length - 0.05, 0.028, D - 0.04), m.woodWarm);
    sh.position.y = sy;
    g.add(sh);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(length - 0.12, 0.25, 0.20), m.booksChildren);
    b1.position.set(0, sy + 0.14, 0.12);
    g.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(length - 0.12, 0.25, 0.20), m.booksChildren);
    b2.position.set(0, sy + 0.14, -0.12);
    g.add(b2);
  }

  // Toppers: terracotta plants (photo_03) or tulip flower boxes (photo_04)
  if (topper === 'plants') {
    for (let x = -length * 0.38; x <= length * 0.38; x += 0.72) {
      const pl = createPottedPlant(false, 0.95);
      pl.position.set(x, H + 0.02, 0);
      g.add(pl);
    }
  } else if (topper === 'flowers') {
    [-length * 0.26, length * 0.26].forEach((x) => {
      const fb = createFlowerBox();
      fb.position.set(x, H + 0.02, 0);
      g.add(fb);
    });
  }
  return g;
}

// 5F 兒童室鵝黃／米白圓桌＋4 張兒童實木椅（還原 photo_04）
export function createChildRoundTable(yellow = true) {
  const m = getMats();
  const g = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ color: yellow ? 0xe5cf65 : 0xe9e6d5, roughness: 0.42 });
  const top = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.045, 24), topMat));
  top.position.y = 0.62;
  g.add(top);
  const ped = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.60, 16), m.woodWarm));
  ped.position.y = 0.30;
  g.add(ped);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ch = createWoodChair(false, 0.82);
    ch.position.set(Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74);
    ch.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    g.add(ch);
  }
  return g;
}

// 6F 閱覽室米白桌面木側板四人長桌（還原 photo_06）
export function createReadingTable6F() {
  const m = getMats();
  const g = new THREE.Group();
  const top = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.045, 1.05), m.deskTop));
  top.position.y = 0.75;
  g.add(top);
  [-0.84, 0.84].forEach((x) => {
    const leg = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.96), m.woodWarm));
    leg.position.set(x, 0.37, 0);
    g.add(leg);
  });
  // Clear acrylic divider
  const div = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.34, 0.015), m.clearGlass);
  div.position.y = 0.94;
  g.add(div);
  // 4 chairs
  [[-0.45, 0.62, Math.PI], [0.45, 0.62, Math.PI], [-0.45, -0.62, 0], [0.45, -0.62, 0]].forEach(([x, z, ry]) => {
    const ch = createWoodChair(false, 1.0);
    ch.position.set(x, 0, z);
    ch.rotation.y = ry;
    g.add(ch);
  });
  return g;
}

// 8F 經典自修室雙面四人木質自修桌（灰銀穿孔板＋霧面玻璃隔板＋深胡桃木椅，還原 photo_09/10）
export function createStudyDeskPair() {
  const m = getMats();
  const g = new THREE.Group();
  const W = 1.85;
  const D = 1.24;
  // Wood side panels + side hanging wooden caddy
  [-W / 2 + 0.03, W / 2 - 0.03].forEach((x) => {
    const side = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.74, D - 0.08), m.woodWarm));
    side.position.set(x, 0.37, 0);
    g.add(side);
  });
  const caddy = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.24), m.woodLight);
  caddy.position.set(W / 2 + 0.04, 0.56, 0.28);
  g.add(caddy);
  // Cream tabletop
  const top = shadow(new THREE.Mesh(new THREE.BoxGeometry(W, 0.04, D), m.deskTop));
  top.position.y = 0.74;
  g.add(top);
  // Center divider: lower perforated silver steel + upper frosted glass + aluminum frame
  const lowerDiv = shadow(new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.22, 0.03), m.silverMetal));
  lowerDiv.position.y = 0.87;
  g.add(lowerDiv);
  const glassDiv = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, 0.28, 0.02), m.frostedGlass);
  glassDiv.position.y = 1.12;
  g.add(glassDiv);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, 0.028, 0.036), m.silverMetal);
  topRail.position.y = 1.27;
  g.add(topRail);
  // 4 Walnut chairs
  [[-0.46, 0.66, Math.PI], [0.46, 0.66, Math.PI], [-0.46, -0.66, 0], [0.46, -0.66, 0]].forEach(([x, z, ry]) => {
    const ch = createWoodChair(true, 1.0);
    ch.position.set(x, 0, z);
    ch.rotation.y = ry;
    g.add(ch);
  });
  return g;
}

// 7F 筆記型電腦區十字四座寶藍隔間（灰銀下板＋寶藍中帶＋霧面玻璃＋立式電源柱，還原 photo_08）
export function createLaptopPod() {
  const m = getMats();
  const g = new THREE.Group();
  const span = 2.05;
  // Cross partition walls (X and Z)
  for (let rot = 0; rot < 2; rot++) {
    const wall = new THREE.Group();
    const low = shadow(new THREE.Mesh(new THREE.BoxGeometry(span, 0.56, 0.045), m.silverMetal));
    low.position.y = 0.28;
    const band = shadow(new THREE.Mesh(new THREE.BoxGeometry(span, 0.34, 0.048), m.blueBand));
    band.position.y = 0.73;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(span - 0.04, 0.34, 0.025), m.frostedGlass);
    glass.position.y = 1.07;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(span + 0.02, 0.032, 0.055), m.silverMetal);
    rail.position.y = 1.25;
    wall.add(low, band, glass, rail);
    if (rot === 1) wall.rotation.y = Math.PI / 2;
    g.add(wall);
  }
  // 4 quadrant desktops + power pillar + laptop + chair
  const quads = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  quads.forEach(([sx, sz]) => {
    const dt = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.88), m.deskTop));
    dt.position.set(sx * 0.50, 0.74, sz * 0.48);
    g.add(dt);
    // Vertical white power outlet pillar
    const outlet = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), m.creamPanel);
    outlet.position.set(sx * 0.15, 0.84, sz * 0.15);
    g.add(outlet);
    // Open laptop
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.22), m.silverMetal);
    base.position.set(sx * 0.50, 0.77, sz * 0.44);
    g.add(base);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.012), m.screenDark);
    scr.position.set(sx * 0.50, 0.87, sz * 0.34);
    scr.rotation.x = sz > 0 ? -0.18 : 0.18;
    g.add(scr);
    // Chair
    const ch = createWoodChair(false, 0.96);
    ch.position.set(sx * 0.55, 0, sz * 0.95);
    ch.rotation.y = sz > 0 ? Math.PI : 0;
    g.add(ch);
  });
  return g;
}

// 5F 資訊檢索區隔間電腦桌（灰銀橫百葉＋藕粉色屏風＋電腦，還原 photo_02）
export function createInfoComputerBooth() {
  const m = getMats();
  const g = new THREE.Group();
  // Desk
  const top = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.68), m.deskTop));
  top.position.y = 0.74;
  g.add(top);
  // Side partitions (silver + dusty rose + slatted top)
  [-0.48, 0.48].forEach((x) => {
    const low = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.72, 0.78), m.silverMetal));
    low.position.set(x, 0.36, 0);
    const rose = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.26, 0.78), m.rosePanel);
    rose.position.set(x, 0.85, 0);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.78), m.frostedGlass);
    slat.position.set(x, 1.10, 0);
    g.add(low, rose, slat);
  });
  // Monitor
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.06), m.darkBody);
  stand.position.set(0, 0.83, -0.18);
  const mon = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.03), m.screenDark);
  mon.position.set(0, 0.98, -0.18);
  g.add(stand, mon);
  // Chair
  const ch = createWoodChair(false, 0.95);
  ch.position.set(0, 0, 0.55);
  ch.rotation.y = Math.PI;
  g.add(ch);
  return g;
}

// 5F 綜合服務台＋自助借書機
export function createServiceDesk() {
  const m = getMats();
  const g = new THREE.Group();
  const main = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 0.85), m.woodWarm));
  main.position.y = 0.475;
  g.add(main);
  const counterTop = shadow(new THREE.Mesh(new THREE.BoxGeometry(3.92, 0.06, 0.96), m.creamPanel));
  counterTop.position.y = 0.98;
  g.add(counterTop);
  const wing = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 2.2), m.woodWarm));
  wing.position.set(1.5, 0.475, -1.1);
  g.add(wing);
  // Two staff monitors
  [-0.9, 0.4].forEach((x) => {
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.26, 0.03), m.screenDark);
    mon.position.set(x, 1.18, -0.1);
    g.add(mon);
  });
  // Self-checkout kiosk beside desk
  const kiosk = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.38, 0.55), m.creamPanel));
  kiosk.position.set(-2.65, 0.69, 0.1);
  const kScreen = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.30, 0.03), m.screenDark);
  kScreen.position.set(-2.65, 1.08, 0.39);
  kScreen.rotation.x = -0.25;
  g.add(kiosk, kScreen);
  return g;
}

// 寫實多層樹冠行道大樹（用於一壽街正立面前與景美溪河濱公園）
export function createRealisticTree(scale = 1) {
  const m = getMats();
  const g = new THREE.Group();
  const trunk = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.8, 10), m.trunk));
  trunk.position.y = 1.4;
  g.add(trunk);
  const puffs = [
    [0, 3.6, 0, 1.65, 0x2f6e33],
    [-1.0, 3.1, 0.5, 1.25, 0x3b813e],
    [1.05, 3.2, -0.4, 1.2, 0x367939],
    [0.2, 4.4, 0.3, 1.15, 0x4b9348],
    [-0.5, 3.3, -0.9, 1.15, 0x2b622e],
    [0.7, 3.0, 0.9, 1.1, 0x458b43],
  ];
  puffs.forEach(([x, y, z, r, col]) => {
    const sp = shadow(new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
    ));
    sp.position.set(x, y, z);
    sp.scale.set(1.08, 0.84, 1.05);
    g.add(sp);
  });
  g.scale.setScalar(scale);
  return g;
}
