// 臺北市立圖書館力行分館 一壽街 22 號 8 層大樓本體、右側塔樓、屋頂山牆與景美溪周邊環境
import * as THREE from '../vendor/three.module.min.js';
import { FLOOR_HEIGHT } from './data.js';
import { getWhiteTileTexture, getFacadeSignTexture, getWoodTexture, getRiverTexture } from './textures.js';
import { createRealisticTree } from './furniture.js';
import { buildFloor5F, buildFloor6F, buildFloor7F, buildFloor8F } from './interiors.js';

const W = 24;
const D = 16;

export class LixingLibraryBuilding {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.name = 'LixingLibraryBuilding';
    scene.add(this.root);

    this.indoorLights = [];
    this.windowGlowMats = [];
    this.floorShells = {};      // index 1..8 + 'roof'
    this.floorInteriors = {};   // '5F'..'8F'
    this.facadeMats = [];       // mutable for material style switch
    this.glassMats = [];

    this._initMaterials();
    this._buildEnvironment(scene);
    this._buildLowerBase();     // 1F - 4F + 招牌女兒牆
    this._buildLibraryShells(); // 5F - 8F 外牆立面（含 5-6F 弧形凸窗）
    this._buildRoof();          // 8F 綠色遮陽棚 + 三角形小山牆 + 屋頂露台
    this._buildElevatorTower(); // 右側高聳白磁磚 + 3 條細長藍綠玻璃塔樓
    this._buildInteriors();     // 5F - 8F 高擬真室內格局
  }

  _initMaterials() {
    this.whiteTileMat = new THREE.MeshStandardMaterial({
      map: getWhiteTileTexture(6, 2), roughness: 0.58, metalness: 0.05,
    });
    this.towerTileMat = new THREE.MeshStandardMaterial({
      map: getWhiteTileTexture(2, 10), roughness: 0.56, metalness: 0.05,
    });
    this.darkFrameMat = new THREE.MeshStandardMaterial({
      color: 0x4b4c49, roughness: 0.78, metalness: 0.12,
    });
    this.woodFacadeMat = new THREE.MeshStandardMaterial({
      map: getWoodTexture('warm'), roughness: 0.55, metalness: 0.06,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x5ca4b8, roughness: 0.14, metalness: 0.35,
      reflectivity: 0.9, transparent: true, opacity: 0.68,
      emissive: 0xffd28a, emissiveIntensity: 0.08,
    });
    this.windowGlowMats.push(this.glassMat);
    this.facadeMats.push(this.whiteTileMat, this.towerTileMat);
    this.glassMats.push(this.glassMat);
  }

  _buildEnvironment(scene) {
    this.envGroup = new THREE.Group();
    this.envGroup.name = 'ContextEnvironment';
    scene.add(this.envGroup);

    // Base ground (文山區街廓基地)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color: 0xb9bfb4, roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.envGroup.add(ground);

    // 一壽街柏油道路與人行道（建築正前方 +Z）
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(70, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: 0xd4d2ca, roughness: 0.85 })
    );
    sidewalk.position.set(2, 0.04, 13.5);
    sidewalk.receiveShadow = true;
    this.envGroup.add(sidewalk);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.88 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 25);
    road.receiveShadow = true;
    this.envGroup.add(road);

    // Road center yellow dashed line
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let x = -56; x <= 56; x += 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.22), dashMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.03, 25);
      this.envGroup.add(dash);
    }

    // 景美溪河濱公園綠帶與景美溪水面（建築後方 -Z）
    const park = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 24),
      new THREE.MeshStandardMaterial({ color: 0x5c8f58, roughness: 0.9 })
    );
    park.rotation.x = -Math.PI / 2;
    park.position.set(0, 0.01, -24);
    park.receiveShadow = true;
    this.envGroup.add(park);

    this.riverMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 44),
      new THREE.MeshStandardMaterial({
        map: getRiverTexture(), roughness: 0.22, metalness: 0.28,
      })
    );
    this.riverMesh.rotation.x = -Math.PI / 2;
    this.riverMesh.position.set(0, -0.02, -56);
    this.envGroup.add(this.riverMesh);

    // 景美溪對岸文山・新店翠綠遠山剪影（還原 photo_07 窗外河畔遠山景緻）
    const hillMat1 = new THREE.MeshStandardMaterial({ color: 0x4b7d5e, roughness: 0.92 });
    const hillMat2 = new THREE.MeshStandardMaterial({ color: 0x3b6754, roughness: 0.94 });
    [[-65, 22, -118, 48], [-15, 28, -128, 56], [42, 24, -122, 52], [95, 20, -116, 44]].forEach(([x, h, z, r], i) => {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h * 2, 7), i % 2 === 0 ? hillMat1 : hillMat2);
      hill.position.set(x, h * 0.55, z);
      hill.scale.set(1.5, 1, 0.7);
      this.envGroup.add(hill);
    });

    // 建築正前方一壽街行道大樹（還原 photo_11 門前茂密榕樹群）
    [[-11.5, 11.2, 1.35], [-5.2, 11.6, 1.48], [2.4, 11.8, 1.62], [11.2, 11.5, 1.4], [17.8, 11.2, 1.25]].forEach(([x, z, s]) => {
      const t = createRealisticTree(s);
      t.position.set(x, 0.1, z);
      this.envGroup.add(t);
    });
    // 河濱公園樹木
    for (let x = -48; x <= 54; x += 14) {
      const t = createRealisticTree(1.2 + (Math.abs(x) % 3) * 0.18);
      t.position.set(x, 0, -22 - (Math.abs(x) % 5));
      this.envGroup.add(t);
    }

    // 周邊白模鄰房（比照影片 B5eadC7-D1I「顯示周邊白模鄰房檢視採光」開關）
    this.neighborsGroup = new THREE.Group();
    const nbMat = new THREE.MeshStandardMaterial({
      color: 0xd9dde3, roughness: 0.85, transparent: true, opacity: 0.78,
    });
    const neighbors = [
      [-34, 18, -4, 18, 18, 16],
      [-38, 13, 38, 20, 13, 14],
      [35, 22, -2, 18, 22, 16],
      [42, 15, 38, 18, 15, 14],
      [-58, 16, 12, 18, 16, 18],
      [58, 19, 14, 18, 19, 18],
    ];
    neighbors.forEach(([x, h, z, bw, bh, bd]) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), nbMat);
      box.position.set(x, h / 2, z);
      box.castShadow = true;
      box.receiveShadow = true;
      this.neighborsGroup.add(box);
    });
    scene.add(this.neighborsGroup);
  }

  _buildLowerBase() {
    const base = new THREE.Group();
    base.name = 'base_1F_4F';
    const H4 = 4 * FLOOR_HEIGHT; // 13.6m
    // Main white tile mass for 1F-4F (社區活動中心與社會福利設施)
    const mass = new THREE.Mesh(new THREE.BoxGeometry(W, H4, D), this.whiteTileMat);
    mass.position.set(0, H4 / 2, 0);
    mass.castShadow = true;
    mass.receiveShadow = true;
    base.add(mass);

    // 1F entrance canopy & dark glass storefront
    const entGlass = new THREE.Mesh(new THREE.BoxGeometry(W - 3, 3.0, 0.3), this.glassMat);
    entGlass.position.set(0, 1.5, D / 2 + 0.05);
    base.add(entGlass);

    // 2F-4F horizontal balcony bands & windows
    for (let fl = 2; fl <= 4; fl++) {
      const y = (fl - 1) * FLOOR_HEIGHT;
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(W - 2.4, 1.75, 0.25), this.glassMat);
      winBand.position.set(0, y + 1.8, D / 2 + 0.04);
      base.add(winBand);
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.35, 0.8), this.whiteTileMat);
      ledge.position.set(0, y + 0.18, D / 2 + 0.35);
      base.add(ledge);
    }

    // 4F–5F 交界白磁磚女兒牆與「台北市立圖書館力行分館」立體字招牌（還原 photo_11！）
    const signBand = new THREE.Mesh(
      new THREE.BoxGeometry(W + 0.5, 1.55, 0.65),
      new THREE.MeshStandardMaterial({ map: getFacadeSignTexture(), roughness: 0.48 })
    );
    signBand.position.set(0, H4 - 0.55, D / 2 + 0.38);
    signBand.castShadow = true;
    base.add(signBand);

    this.floorShells.base = base;
    this.root.add(base);
  }

  _buildLibraryShells() {
    // 5F, 6F, 7F, 8F 各自建立獨立外牆殼層，方便剖面切換時精準隱藏目標樓層以上
    ['5F', '6F', '7F', '8F'].forEach((fid, idx) => {
      const y0 = (4 + idx) * FLOOR_HEIGHT;
      const shell = new THREE.Group();
      shell.name = `shell_${fid}`;
      shell.position.y = y0;

      const isDarkGrid = fid === '5F' || fid === '6F' || fid === '7F';
      const wallT = 0.26;

      // Left, Right, Back exterior walls with big scenic windows on Back (-Z facing Jingmei River)
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, FLOOR_HEIGHT, D), this.whiteTileMat);
      leftWall.position.set(-W / 2, FLOOR_HEIGHT / 2, 0);
      leftWall.castShadow = true;
      leftWall.receiveShadow = true;
      shell.add(leftWall);

      const rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, FLOOR_HEIGHT, D), this.whiteTileMat);
      rightWall.position.set(W / 2, FLOOR_HEIGHT / 2, 0);
      rightWall.castShadow = true;
      shell.add(rightWall);

      // Back wall (景美溪觀景大窗: lower spandrel + upper lintel + wide river window)
      const backLow = new THREE.Mesh(new THREE.BoxGeometry(W, 1.05, wallT), this.whiteTileMat);
      backLow.position.set(0, 0.525, -D / 2);
      const backHigh = new THREE.Mesh(new THREE.BoxGeometry(W, 0.55, wallT), this.whiteTileMat);
      backHigh.position.set(0, FLOOR_HEIGHT - 0.275, -D / 2);
      const backGlass = new THREE.Mesh(new THREE.BoxGeometry(W - 1.6, 1.8, 0.1), this.glassMat);
      backGlass.position.set(0, 1.95, -D / 2);
      shell.add(backLow, backHigh, backGlass);

      // Front facade (+Z, tagged as frontFacade so Dollhouse cutaway can make it translucent)
      const front = new THREE.Group();
      front.name = 'front_facade';
      const frontLow = new THREE.Mesh(new THREE.BoxGeometry(W, 0.95, wallT), isDarkGrid ? this.darkFrameMat : this.whiteTileMat);
      frontLow.position.set(0, 0.475, D / 2);
      const frontHigh = new THREE.Mesh(new THREE.BoxGeometry(W, 0.55, wallT), isDarkGrid ? this.darkFrameMat : this.whiteTileMat);
      frontHigh.position.set(0, FLOOR_HEIGHT - 0.275, D / 2);
      front.add(frontLow, frontHigh);

      // Side square bay windows (left & right wings) + solid corner piers
      if (isDarkGrid) {
        [-W / 2 + 0.35, -3.5, 3.5, W / 2 - 0.35].forEach((px) => {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(0.7, FLOOR_HEIGHT, 0.38), this.darkFrameMat);
          pier.position.set(px, FLOOR_HEIGHT / 2, D / 2 + 0.08);
          front.add(pier);
        });
      }
      [-9.2, -5.8, 5.8, 9.2].forEach((wx) => {
        const wGlass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.9, 0.14), this.glassMat);
        wGlass.position.set(wx, 1.9, D / 2 + 0.04);
        front.add(wGlass);
        if (isDarkGrid) {
          const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.42, FLOOR_HEIGHT, 0.35), this.darkFrameMat);
          mullion.position.set(wx > 0 ? 7.5 : -7.5, FLOOR_HEIGHT / 2, D / 2 + 0.08);
          front.add(mullion);
        }
      });

      // 中央 5F–6F 標誌性弧形藍綠反光玻璃凸窗（Bay Window，還原 photo_11！）
      if (fid === '5F' || fid === '6F') {
        const bayGlass = new THREE.Mesh(
          new THREE.CylinderGeometry(3.4, 3.4, 2.05, 16, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
          this.glassMat
        );
        bayGlass.position.set(0, 1.95, D / 2 - 1.5);
        front.add(bayGlass);
        const bayLedge = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.3, 1.5), this.darkFrameMat);
        bayLedge.position.set(0, 0.85, D / 2 + 0.5);
        front.add(bayLedge);
      } else {
        // 7F / 8F center windows + 8F green awning
        [-1.8, 1.8].forEach((wx) => {
          const wg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 0.14), this.glassMat);
          wg.position.set(wx, 1.9, D / 2 + 0.04);
          front.add(wg);
        });
        if (fid === '8F') {
          const awningMat = new THREE.MeshStandardMaterial({ color: 0x3b8c6e, roughness: 0.45, transparent: true, opacity: 0.85 });
          [-7.5, 7.5].forEach((ax) => {
            const awn = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.1, 1.2), awningMat);
            awn.position.set(ax, FLOOR_HEIGHT - 0.3, D / 2 + 0.6);
            awn.rotation.x = 0.25;
            front.add(awn);
          });
        }
      }

      shell.add(front);
      this.floorShells[fid] = shell;
      this.root.add(shell);
    });
  }

  _buildRoof() {
    const roof = new THREE.Group();
    roof.name = 'shell_roof';
    const yTop = 8 * FLOOR_HEIGHT; // 27.2m
    roof.position.y = yTop;

    // Main roof slab + parapet
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.4, D + 0.4), this.whiteTileMat);
    slab.position.y = 0.2;
    slab.castShadow = true;
    slab.receiveShadow = true;
    roof.add(slab);

    // 屋頂女兒牆與中央經典三角形小山牆（含白色斜十字方窗裝飾，還原 photo_11！）
    const pLeft = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.2, 0.35), this.whiteTileMat);
    pLeft.position.set(-7.9, 1.3, D / 2);
    const pRight = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.2, 0.35), this.whiteTileMat);
    pRight.position.set(7.9, 1.3, D / 2);
    roof.add(pLeft, pRight);

    // Center gable monument (clean architectural double-slope coping matching photo_11)
    const gable = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.4, 0.55), this.whiteTileMat);
    gable.position.set(0, 1.7, D / 2 + 0.15);
    roof.add(gable);
    const slopeL = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.28, 0.72), this.darkFrameMat);
    slopeL.position.set(-1.35, 3.72, D / 2 + 0.16);
    slopeL.rotation.z = 0.28;
    const slopeR = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.28, 0.72), this.darkFrameMat);
    slopeR.position.set(1.35, 3.72, D / 2 + 0.16);
    slopeR.rotation.z = -0.28;
    roof.add(slopeL, slopeR);
    // Decorative X-frame square emblem in gable center
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 0.2), this.darkFrameMat);
    frame.position.set(0, 1.9, D / 2 + 0.42);
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.24), this.whiteTileMat);
    bar1.position.set(0, 1.9, D / 2 + 0.48);
    bar1.rotation.z = Math.PI / 4;
    const bar2 = bar1.clone();
    bar2.rotation.z = -Math.PI / 4;
    roof.add(frame, bar1, bar2);

    // Roof garden planters
    [-8, -5, 5, 8].forEach((px) => {
      const bush = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.95, 1),
        new THREE.MeshStandardMaterial({ color: 0x3f8442, roughness: 0.85 })
      );
      bush.position.set(px, 1.0, D / 2 - 1.6);
      roof.add(bush);
    });

    this.floorShells.roof = roof;
    this.root.add(roof);
  }

  _buildElevatorTower() {
    // 右側高聳白色方格磁磚＋三道細長藍綠反光玻璃縱窗塔樓（還原 photo_11 最強地標特徵！）
    const tower = new THREE.Group();
    tower.name = 'elevator_tower';
    const tW = 5.4;
    const tH = 31.8;
    const tD = 12.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, tD), this.towerTileMat);
    body.position.set(W / 2 + tW / 2, tH / 2, 1.4);
    body.castShadow = true;
    body.receiveShadow = true;
    tower.add(body);

    // 3 tall vertical cyan-blue glass strips on front face
    [-1.6, 0, 1.6].forEach((dx, idx) => {
      const h = idx === 1 ? tH - 3.0 : tH - 4.5;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.78, h, 0.18), this.glassMat);
      strip.position.set(W / 2 + tW / 2 + dx, h / 2 + 1.4, 1.4 + tD / 2 + 0.05);
      tower.add(strip);
    });

    this.elevatorTower = tower;
    this.root.add(tower);
  }

  _buildInteriors() {
    this.floorInteriors['5F'] = buildFloor5F(4 * FLOOR_HEIGHT, this.indoorLights);
    this.floorInteriors['6F'] = buildFloor6F(5 * FLOOR_HEIGHT, this.indoorLights);
    this.floorInteriors['7F'] = buildFloor7F(6 * FLOOR_HEIGHT, this.indoorLights);
    this.floorInteriors['8F'] = buildFloor8F(7 * FLOOR_HEIGHT, this.indoorLights);
    Object.values(this.floorInteriors).forEach((g) => this.root.add(g));
  }

  // 切換樓層剖面（exterior = 全棟外觀；5F/6F/7F/8F = 剖切該層清楚檢視室內格局）
  setFloorView(floorId, firstPerson = false) {
    const order = ['5F', '6F', '7F', '8F'];
    const isExt = floorId === 'exterior';
    const idx = order.indexOf(floorId);

    this.floorShells.roof.visible = isExt;
    this.elevatorTower.visible = isExt;

    order.forEach((fid, i) => {
      const shell = this.floorShells[fid];
      const interior = this.floorInteriors[fid];
      if (isExt) {
        shell.visible = true;
        interior.visible = true;
        const front = shell.getObjectByName('front_facade');
        if (front) front.visible = true;
        interior.traverse((o) => {
          if (o.name === 'ceiling_panel') o.visible = true;
        });
      } else {
        const show = i <= idx;
        shell.visible = show;
        interior.visible = show;
        const isTarget = i === idx;
        // Target floor hides front wall in Dollhouse mode (keeps it in first-person walk) & hides flat ceiling in Dollhouse
        const front = shell.getObjectByName('front_facade');
        if (front) front.visible = !isTarget || firstPerson;
        interior.traverse((o) => {
          if (o.name === 'ceiling_panel') o.visible = !isTarget || firstPerson;
        });
      }
    });
  }

  setStyleMode(mode) {
    if (mode === 'realistic') {
      this.whiteTileMat.color.setHex(0xffffff);
      this.whiteTileMat.map = getWhiteTileTexture(6, 2);
      this.whiteTileMat.opacity = 1;
      this.whiteTileMat.transparent = false;
      this.glassMat.opacity = 0.68;
    } else if (mode === 'warm-wood') {
      this.whiteTileMat.color.setHex(0xeed7b5);
      this.whiteTileMat.map = getWoodTexture('light');
      this.whiteTileMat.opacity = 1;
      this.whiteTileMat.transparent = false;
      this.glassMat.opacity = 0.52;
    } else if (mode === 'xray') {
      this.whiteTileMat.color.setHex(0xdbeafe);
      this.whiteTileMat.map = null;
      this.whiteTileMat.opacity = 0.28;
      this.whiteTileMat.transparent = true;
      this.glassMat.opacity = 0.24;
    }
    this.whiteTileMat.needsUpdate = true;
    this.glassMat.needsUpdate = true;
  }

  setShowNeighbors(show) {
    this.neighborsGroup.visible = show;
  }

  animateWater(t) {
    if (this.riverMesh && this.riverMesh.material.map) {
      this.riverMesh.material.map.offset.x = (t * 0.015) % 1;
    }
  }
}
