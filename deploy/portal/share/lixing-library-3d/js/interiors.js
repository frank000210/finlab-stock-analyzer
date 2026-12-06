// 5F–8F 真實室內空間格局與家具配置（依臺北市立圖書館力行分館官網 11 張實景照片還原）
import * as THREE from '../vendor/three.module.min.js';
import { FLOOR_HEIGHT } from './data.js';
import {
  getTerrazzoTexture, getWoodTexture, getFourSeasonsMuralTexture,
  getHangingSignTexture, getClockTexture, getCeilingGridTexture,
} from './textures.js';
import {
  createSteelBookshelf, createChildBookshelf, createChildRoundTable,
  createReadingTable6F, createStudyDeskPair, createLaptopPod,
  createInfoComputerBooth, createServiceDesk, createPottedPlant, createWoodChair,
} from './furniture.js';

const W = 24;
const D = 16;

function makeFloorBase(yBase, floorId, indoorLights) {
  const g = new THREE.Group();
  g.position.y = yBase;
  g.name = `interior_${floorId}`;

  // Terrazzo granite tile floor (clickable for walk-to-point)
  const floorMat = new THREE.MeshStandardMaterial({
    map: getTerrazzoTexture(9, 6), roughness: 0.42, metalness: 0.04,
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W - 0.5, 0.14, D - 0.5), floorMat);
  slab.position.y = 0.07;
  slab.receiveShadow = true;
  slab.userData.walkableFloor = floorId;
  g.add(slab);

  // Structural white columns (exact grid matching real building)
  const colMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.55 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.6 });
  [[-4.6, -2.5], [3.6, -2.5], [-4.6, 2.8], [3.6, 2.8]].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.68, FLOOR_HEIGHT - 0.16, 0.68), colMat);
    col.position.set(cx, (FLOOR_HEIGHT - 0.16) / 2 + 0.14, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.14, 0.71), baseMat);
    skirt.position.set(cx, 0.21, cz);
    g.add(skirt);
  });

  // Interior warm reading lights (2 per floor, modulated by sun.js)
  [[-5.2, 0], [5.2, 0]].forEach(([lx, lz]) => {
    const pt = new THREE.PointLight(0xfff4df, 1.35, 19, 1.5);
    pt.position.set(lx, FLOOR_HEIGHT - 0.45, lz);
    pt.userData.baseIntensity = 1.35;
    g.add(pt);
    indoorLights.push(pt);
  });

  // Ceiling slab (hidden automatically during Dollhouse cutaway so top-down view is unobstructed)
  const ceilMat = new THREE.MeshStandardMaterial({
    map: getCeilingGridTexture(), roughness: 0.75, side: THREE.DoubleSide,
  });
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.6, D - 0.6), ceilMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = FLOOR_HEIGHT - 0.08;
  ceil.name = 'ceiling_panel';
  g.add(ceil);

  return g;
}

function addHangingSign(group, text, sub, x, y, z, bg = '#14171c', fg = '#f8fafc', w = 2.6, h = 0.62, rotY = 0) {
  const mat = new THREE.MeshStandardMaterial({ map: getHangingSignTexture(text, sub, bg, fg), roughness: 0.4 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.045), mat);
  board.position.set(x, y, z);
  board.rotation.y = rotY;
  group.add(board);
  // Thin hanging rods
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 });
  [-w * 0.4, w * 0.4].forEach((dx) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 6), rodMat);
    rod.position.set(x + dx * Math.cos(rotY), y + h / 2 + 0.27, z - dx * Math.sin(rotY));
    group.add(rod);
  });
}

// ===== 5F: 綜合服務台、奇幻閱讀城堡兒童室、四季壁畫報紙區、資訊檢索區 =====
export function buildFloor5F(yBase, indoorLights) {
  const g = makeFloorBase(yBase, '5F', indoorLights);
  const Y = 0.14;

  // 1. 兒童室「奇幻閱讀城堡」左側區域 (x: -11 to -1)
  // 鮮橘黃色城堡式中央柱體圍牆 (photo_04)
  const castleMat = new THREE.MeshStandardMaterial({ color: 0xe89c24, roughness: 0.52 });
  const castleTrim = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.48 });
  const castle = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 2.2), castleMat);
  castle.position.set(-4.6, Y + 0.925, -2.5);
  castle.castShadow = true;
  castle.receiveShadow = true;
  g.add(castle);
  // Castle battlements
  for (let i = -1; i <= 1; i++) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.25, 2.3), castleTrim);
    merlon.position.set(-4.6 + i * 0.85, Y + 1.95, -2.5);
    g.add(merlon);
  }
  // 水藍色雲朵造型吊頂 (photo_04)
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0x93c5db, roughness: 0.48, emissive: 0x3b82f6, emissiveIntensity: 0.08 });
  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'cloud_canopy';
  [[-4.6, -2.2, 2.4], [-6.8, -1.6, 1.7], [-2.5, -1.5, 1.6], [-4.8, 0.2, 1.65]].forEach(([cx, cz, r]) => {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 20), cloudMat);
    disc.position.set(cx, FLOOR_HEIGHT - 0.52, cz);
    cloudGroup.add(disc);
  });
  g.add(cloudGroup);

  // 原木低書架陣列（頂部擺紅陶盆栽與鬱金香花欄 photo_03/04）
  [
    [-8.4, -4.6, 0, 'plants'],
    [-8.4, -1.2, 0, 'flowers'],
    [-8.4, 2.4, 0, 'plants'],
    [-5.0, 2.8, Math.PI / 2, 'flowers'],
  ].forEach(([x, z, ry, topper]) => {
    const sh = createChildBookshelf(3.0, topper);
    sh.position.set(x, Y, z);
    sh.rotation.y = ry;
    g.add(sh);
  });

  // 鵝黃色與米白色兒童圓桌＋兒童椅 (photo_04)
  [[-2.4, 1.2, true], [-2.4, 4.4, false], [-5.4, 5.2, true]].forEach(([x, z, yellow]) => {
    const tbl = createChildRoundTable(yellow);
    tbl.position.set(x, Y, z);
    g.add(tbl);
  });

  // 兒童中文圖書吊牌 (photo_03)
  addHangingSign(g, '兒童中文圖書', "CHILDREN'S CHINESE BOOK COLLECTIONS", -6.2, FLOOR_HEIGHT - 0.92, 0.8, '#f1f5f9', '#1e293b', 2.4, 0.56);

  // 2. 報紙閱覽區（四季風景大幅壁畫 photo_01）
  const muralMat = new THREE.MeshStandardMaterial({ map: getFourSeasonsMuralTexture(), roughness: 0.58 });
  const muralWall = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.45, 0.14), muralMat);
  muralWall.position.set(1.6, Y + 1.225, -7.2);
  g.add(muralWall);
  // 報紙閱覽長桌
  const newsTbl = createReadingTable6F();
  newsTbl.position.set(1.6, Y, -4.4);
  g.add(newsTbl);

  // 3. 資訊檢索區（磚紅局部天花＋灰銀藕粉隔間電腦座 photo_02）
  const redCeilMat = new THREE.MeshStandardMaterial({ color: 0xb56858, roughness: 0.65, side: THREE.DoubleSide });
  const redCeil = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 7.2), redCeilMat);
  redCeil.rotation.x = Math.PI / 2;
  redCeil.position.set(8.2, FLOOR_HEIGHT - 0.18, -3.6);
  redCeil.name = 'ceiling_panel';
  g.add(redCeil);
  for (let i = 0; i < 4; i++) {
    const booth = createInfoComputerBooth();
    booth.position.set(6.4 + i * 1.15, Y, -5.8);
    g.add(booth);
  }
  for (let i = 0; i < 3; i++) {
    const booth = createInfoComputerBooth();
    booth.position.set(6.8 + i * 1.15, Y, -2.5);
    booth.rotation.y = Math.PI;
    g.add(booth);
  }

  // 4. 綜合服務台 & 自助借書機 & 哺集乳室隔間
  const desk = createServiceDesk();
  desk.position.set(6.8, Y, 4.4);
  desk.rotation.y = Math.PI;
  g.add(desk);
  addHangingSign(g, '綜合服務台・自助借書', 'INFORMATION & SELF-CHECKOUT', 6.8, FLOOR_HEIGHT - 0.88, 4.4, '#1e3a5f', '#f8fafc', 2.6, 0.52);

  return g;
}

// ===== 6F: 開架中文書庫區（31–36 灰綠鋼架）＋ 一般閱覽室 =====
export function buildFloor6F(yBase, indoorLights) {
  const g = makeFloorBase(yBase, '6F', indoorLights);
  const Y = 0.14;

  // 左側開架中文書庫 6 排雙面高書架 (編號 31-36, photo_05)
  const codes = ['31', '32', '33', '34', '35', '36'];
  codes.forEach((code, idx) => {
    const z = -5.4 + idx * 2.15;
    const sh = createSteelBookshelf(code, 5.4, 'general');
    sh.position.set(-7.2, Y, z);
    g.add(sh);
  });

  // 中央柱面掛紅框圓鐘＋柱腳白盆綠植 (photo_05)
  const clockMat = new THREE.MeshStandardMaterial({ map: getClockTexture(), roughness: 0.4, transparent: true });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), clockMat);
  clock.position.set(-4.6, Y + 2.15, -2.14);
  g.add(clock);
  const pot = createPottedPlant(true, 1.45);
  pot.position.set(-4.6, Y, -1.85);
  g.add(pot);

  // 右側一般閱覽室：6 組米白桌面木側板四人長桌 (photo_06)
  [[2.4, -4.0], [6.4, -4.0], [2.4, 0.0], [6.4, 0.0], [2.4, 4.0], [6.4, 4.0]].forEach(([x, z]) => {
    const rt = createReadingTable6F();
    rt.position.set(x, Y, z);
    g.add(rt);
  });

  // 靠右牆高大原木書櫃 (photo_06)
  const woodMat = new THREE.MeshStandardMaterial({ map: getWoodTexture('warm'), roughness: 0.6 });
  for (let i = 0; i < 4; i++) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.25, 2.8), woodMat);
    cab.position.set(11.1, Y + 1.125, -4.8 + i * 3.1);
    cab.castShadow = true;
    g.add(cab);
  }

  addHangingSign(g, '中文一般圖書庫區', 'CHINESE GENERAL BOOK STACKS', -7.0, FLOOR_HEIGHT - 0.85, 0, '#1e3a5f', '#f8fafc', 2.7, 0.56);
  addHangingSign(g, '一般閱覽室', 'GENERAL READING AREA', 4.5, FLOOR_HEIGHT - 0.85, 0, '#1e3a5f', '#f8fafc', 2.2, 0.52);

  return g;
}

// ===== 7F: 館藏特色區（臺灣文學）＋ 寶藍十字筆電區 ＋ 期刊參考外文區 =====
export function buildFloor7F(yBase, indoorLights) {
  const g = makeFloorBase(yBase, '7F', indoorLights);
  const Y = 0.14;

  // 左側「館藏特色區（臺灣文學）」書庫 5 排 (編號 41-45, photo_07)
  ['41', '42', '43', '44', '45'].forEach((code, idx) => {
    const z = -5.0 + idx * 2.4;
    const sh = createSteelBookshelf(code, 5.4, 'taiwan');
    sh.position.set(-7.0, Y, z);
    g.add(sh);
  });

  // 最具代表性的黑底白字「館藏特色區（臺灣文學）」懸吊大招牌 (photo_07)
  addHangingSign(
    g,
    '館藏特色區（臺灣文學）',
    'Collection Highlights (Taiwan Literature)',
    -5.4, FLOOR_HEIGHT - 0.82, 0.5,
    '#14171c', '#f8fafc', 3.4, 0.72
  );

  // 右前方：筆記型電腦專用區（3 組十字四座寶藍隔間桌，還原 photo_08）
  [[2.5, 2.6], [7.2, 2.6], [7.2, -1.2]].forEach(([x, z]) => {
    const pod = createLaptopPod();
    pod.position.set(x, Y, z);
    g.add(pod);
  });
  addHangingSign(g, '筆記型電腦區', 'LAPTOP STUDY AREA', 5.2, FLOOR_HEIGHT - 0.84, 2.6, '#1d4ed8', '#f8fafc', 2.3, 0.52);

  // 右後方：中外文期刊區、參考工具書與外文圖書區
  ['R1', 'R2'].forEach((code, idx) => {
    const sh = createSteelBookshelf(code, 4.6, 'general');
    sh.position.set(6.0, Y, -5.8 + idx * 2.1);
    g.add(sh);
  });
  const refTable = createReadingTable6F();
  refTable.position.set(1.2, Y, -5.0);
  g.add(refTable);
  addHangingSign(g, '期刊・參考・外文區', 'PERIODICALS & REFERENCE', 4.6, FLOOR_HEIGHT - 0.84, -5.2, '#0f766e', '#f8fafc', 2.5, 0.52);

  return g;
}

// ===== 8F: 196 席霧面玻璃隔板自修室 ＋ 50 坪多功能活動室 =====
export function buildFloor8F(yBase, indoorLights) {
  const g = makeFloorBase(yBase, '8F', indoorLights);
  const Y = 0.14;

  // 左中大區：整齊壯觀的對坐式自修桌陣列（灰銀穿孔＋霧面玻璃隔板＋深胡桃木椅，還原 photo_09/10）
  const colsX = [-8.6, -5.2, -1.2, 2.2];
  const rowsZ = [-4.8, -1.6, 1.6, 4.8];
  colsX.forEach((x) => {
    rowsZ.forEach((z) => {
      const desk = createStudyDeskPair();
      desk.position.set(x, Y, z);
      g.add(desk);
    });
  });

  // 右側分隔：50 坪多功能活動室（霧面玻璃隔間牆＋投影幕＋講台＋演講座椅）
  const partMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
  const divWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, FLOOR_HEIGHT - 0.2, 11.5), partMat);
  divWall.position.set(4.5, Y + (FLOOR_HEIGHT - 0.2) / 2, -1.2);
  g.add(divWall);
  // Projection screen
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.8, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, emissive: 0x38bdf8, emissiveIntensity: 0.12 })
  );
  screen.position.set(8.0, Y + 1.85, -7.2);
  g.add(screen);
  // Lectern
  const lectern = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 1.1, 0.5),
    new THREE.MeshStandardMaterial({ map: getWoodTexture('walnut'), roughness: 0.55 })
  );
  lectern.position.set(6.2, Y + 0.55, -5.6);
  g.add(lectern);
  // Audience seats (3 rows x 4 seats)
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      const ch = createWoodChair(false, 0.96);
      ch.position.set(6.0 + c * 1.15, Y, -3.2 + r * 1.45);
      ch.rotation.y = Math.PI;
      g.add(ch);
    }
  }

  addHangingSign(g, '自修室（196 席）', 'STUDY ROOM · 196 SEATS', -3.2, FLOOR_HEIGHT - 0.82, 0, '#14171c', '#f8fafc', 2.8, 0.56);
  addHangingSign(g, '多功能活動室（50 坪）', 'MULTIPURPOSE ACTIVITY ROOM', 8.0, FLOOR_HEIGHT - 0.82, 0.5, '#0369a1', '#f8fafc', 2.7, 0.56);

  return g;
}
