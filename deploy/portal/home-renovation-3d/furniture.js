/**
 * Dynamic Furniture Catalog (25 items), Color/Material Presets, and 3D Mesh Builders
 */
(function (global) {
  const COLOR_PRESETS = [
    { name: "純白", hex: "#F8FAFC" },
    { name: "暖米白", hex: "#EFECE4" },
    { name: "原木淺橡", hex: "#D7B384" },
    { name: "胡桃深木", hex: "#7A5230" },
    { name: "霧淺灰", hex: "#CBD5E1" },
    { name: "鐵灰黑", hex: "#334155" },
    { name: "莫蘭迪綠", hex: "#6B9080" },
    { name: "莫蘭迪藍", hex: "#6B8CAE" },
    { name: "大地焦糖", hex: "#B5653B" },
    { name: "奶油粉", hex: "#E6B8AF" }
  ];

  const MATERIAL_PRESETS = [
    { id: "oak", name: "橡木木紋" },
    { id: "walnut", name: "胡桃木紋" },
    { id: "matte", name: "霧面烤漆" },
    { id: "fabric", name: "布織紋理" },
    { id: "leather", name: "質感皮革" },
    { id: "marble", name: "大理石紋" },
    { id: "metal", name: "霧面金屬" },
    { id: "glass", name: "透光玻璃" }
  ];

  const FURNITURE_CATALOG = [
    { type: "sofa3", name: "三人沙發", icon: "🛋️", w: 210, d: 90, h: 82, y: 0, color: "#6B8CAE", material: "fabric" },
    { type: "sofaL", name: "L 型沙發", icon: "🛋️", w: 250, d: 165, h: 82, y: 0, color: "#CBD5E1", material: "fabric" },
    { type: "coffeeTable", name: "茶几", icon: "☕", w: 110, d: 60, h: 42, y: 0, color: "#D7B384", material: "oak" },
    { type: "tvStand", name: "電視櫃", icon: "📺", w: 180, d: 45, h: 48, y: 0, color: "#EFECE4", material: "oak" },
    { type: "diningTable", name: "四人餐桌", icon: "🍽️", w: 130, d: 85, h: 75, y: 0, color: "#D7B384", material: "oak" },
    { type: "diningChair", name: "餐椅", icon: "🪑", w: 46, d: 48, h: 82, y: 0, color: "#D7B384", material: "oak" },
    { type: "windowBench", name: "窗台臥榻", icon: "🪟", w: 220, d: 65, h: 46, y: 0, color: "#EFECE4", material: "oak" },
    { type: "tallCabinet", name: "系統高櫃", icon: "🗄️", w: 120, d: 52, h: 210, y: 0, color: "#F8FAFC", material: "matte" },
    { type: "entryCabinet", name: "玄關污衣鞋櫃", icon: "🧥", w: 145, d: 42, h: 205, y: 0, color: "#EFECE4", material: "oak" },
    { type: "bedDouble", name: "標準雙人床", icon: "🛏️", w: 152, d: 192, h: 92, y: 0, color: "#6B9080", material: "fabric" },
    { type: "bedQueen", name: "加大雙人床", icon: "🛏️", w: 182, d: 196, h: 95, y: 0, color: "#6B8CAE", material: "fabric" },
    { type: "bedSingle", name: "單人床", icon: "🛏️", w: 105, d: 190, h: 90, y: 0, color: "#CBD5E1", material: "fabric" },
    { type: "nightstand", name: "床頭櫃", icon: "🛎️", w: 48, d: 42, h: 50, y: 0, color: "#D7B384", material: "oak" },
    { type: "wardrobe", name: "衣櫃", icon: "🚪", w: 165, d: 60, h: 212, y: 0, color: "#F8FAFC", material: "matte" },
    { type: "desk", name: "書桌", icon: "💻", w: 140, d: 68, h: 75, y: 0, color: "#D7B384", material: "oak" },
    { type: "officeChair", name: "辦公椅", icon: "💺", w: 60, d: 60, h: 96, y: 0, color: "#334155", material: "leather" },
    { type: "monitor", name: "電腦螢幕", icon: "🖥️", w: 64, d: 20, h: 46, y: 75, color: "#334155", material: "metal" },
    { type: "kitchenCounter", name: "流理台", icon: "🍳", w: 210, d: 65, h: 88, y: 0, color: "#F8FAFC", material: "marble" },
    { type: "fridge", name: "冰箱", icon: "🧊", w: 72, d: 74, h: 178, y: 0, color: "#CBD5E1", material: "metal" },
    { type: "washer", name: "洗衣機", icon: "🫧", w: 62, d: 64, h: 85, y: 0, color: "#F8FAFC", material: "matte" },
    { type: "bathtub", name: "泡澡浴缸", icon: "🛁", w: 155, d: 76, h: 54, y: 0, color: "#F8FAFC", material: "matte" },
    { type: "vanity", name: "洗手台櫃", icon: "🚰", w: 80, d: 50, h: 84, y: 0, color: "#D7B384", material: "oak" },
    { type: "toilet", name: "馬桶", icon: "🚽", w: 44, d: 68, h: 76, y: 0, color: "#F8FAFC", material: "matte" },
    { type: "acUnit", name: "分離式冷氣", icon: "❄️", w: 88, d: 24, h: 30, y: 220, color: "#F8FAFC", material: "matte" },
    { type: "plant", name: "大型盆栽", icon: "🪴", w: 48, d: 48, h: 118, y: 0, color: "#6B9080", material: "matte" }
  ];

  // Shared helper: add box in normalized local coords centered at (0,0,0), bottom = -H/2
  function box(parent, cx, cy, cz, w, h, d, mat, cast = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.01, w), Math.max(0.01, h), Math.max(0.01, d)), mat);
    m.position.set(cx, cy, cz);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function cyl(parent, cx, cy, cz, rt, rb, h, mat, seg = 16) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, Math.max(0.01, h), seg), mat);
    m.position.set(cx, cy, cz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  const darkAccent = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.45 });
  const lightTrim = new THREE.MeshStandardMaterial({ color: 0xF8FAFC, roughness: 0.35 });
  const cushionLight = new THREE.MeshStandardMaterial({ color: 0xF1F5F9, roughness: 0.85 });
  const screenGlow = new THREE.MeshStandardMaterial({ color: 0x0F172A, emissive: 0x0EA5E9, emissiveIntensity: 0.3 });
  const foliageGreen = new THREE.MeshStandardMaterial({ color: 0x4D8B55, roughness: 0.78 });
  const waterBlue = new THREE.MeshStandardMaterial({ color: 0xBAE6FD, roughness: 0.15, transparent: true, opacity: 0.82 });

  function buildFurnitureGeometry(root, item, mainMat) {
    const W = Math.max(0.15, item.w / 100);
    const D = Math.max(0.10, item.d / 100);
    const H = Math.max(0.10, item.h / 100);
    const b = -H / 2; // local bottom

    switch (item.type) {
      case "sofa3": {
        const legH = Math.min(0.08, H * 0.12);
        const seatH = H * 0.42;
        box(root, 0, b + legH + seatH / 2, 0, W, seatH, D, mainMat);
        box(root, 0, b + H * 0.72, -D * 0.38, W, H * 0.56, D * 0.24, mainMat);
        box(root, -W * 0.44, b + legH + H * 0.36, 0, W * 0.12, H * 0.56, D, mainMat);
        box(root, W * 0.44, b + legH + H * 0.36, 0, W * 0.12, H * 0.56, D, mainMat);
        box(root, 0, b + legH + seatH + 0.03, D * 0.06, W * 0.74, 0.07, D * 0.70, cushionLight);
        break;
      }
      case "sofaL": {
        const legH = Math.min(0.08, H * 0.12);
        const mainD = D * 0.54;
        const seatH = H * 0.42;
        // Main back & body along -Z
        box(root, 0, b + legH + seatH / 2, -D / 2 + mainD / 2, W, seatH, mainD, mainMat);
        box(root, 0, b + H * 0.72, -D / 2 + mainD * 0.14, W, H * 0.56, mainD * 0.26, mainMat);
        // Chaise lounge on left (+Z extension)
        box(root, -W * 0.30, b + legH + seatH / 2, D * 0.22, W * 0.40, seatH, D * 0.56, mainMat);
        box(root, -W * 0.45, b + legH + H * 0.34, 0, W * 0.10, H * 0.54, D, mainMat);
        box(root, W * 0.45, b + legH + H * 0.34, -D / 2 + mainD / 2, W * 0.10, H * 0.54, mainD, mainMat);
        break;
      }
      case "coffeeTable": {
        const topH = Math.min(0.06, H * 0.16);
        box(root, 0, b + H - topH / 2, 0, W, topH, D, mainMat);
        box(root, 0, b + H * 0.35, 0, W * 0.84, 0.03, D * 0.76, mainMat);
        const lx = W * 0.42, lz = D * 0.40;
        [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([x, z]) => {
          box(root, x, b + (H - topH) / 2, z, 0.045, H - topH, 0.045, darkAccent);
        });
        break;
      }
      case "tvStand": {
        box(root, 0, b + H * 0.50, 0, W, H * 0.82, D, mainMat);
        box(root, 0, b + H * 0.94, 0, W, H * 0.12, D * 1.02, lightTrim);
        box(root, -W * 0.42, b + H * 0.05, 0, 0.05, H * 0.10, D * 0.85, darkAccent);
        box(root, W * 0.42, b + H * 0.05, 0, 0.05, H * 0.10, D * 0.85, darkAccent);
        break;
      }
      case "diningTable": {
        const topH = 0.045;
        box(root, 0, b + H - topH / 2, 0, W, topH, D, mainMat);
        const lx = W * 0.43, lz = D * 0.40;
        [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([x, z]) => {
          box(root, x, b + (H - topH) / 2, z, 0.055, H - topH, 0.055, darkAccent);
        });
        break;
      }
      case "diningChair": {
        box(root, 0, b + H * 0.52, 0, W, 0.045, D, mainMat);
        box(root, 0, b + H * 0.77, -D * 0.43, W * 0.92, H * 0.46, 0.045, mainMat);
        const lx = W * 0.40, lz = D * 0.40;
        [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([x, z]) => {
          box(root, x, b + H * 0.26, z, 0.035, H * 0.52, 0.035, darkAccent);
        });
        break;
      }
      case "windowBench": {
        box(root, 0, b + H * 0.42, 0, W, H * 0.84, D, mainMat);
        box(root, 0, b + H * 0.91, 0, W * 0.96, H * 0.18, D * 0.92, cushionLight);
        break;
      }
      case "tallCabinet":
      case "wardrobe": {
        box(root, 0, b + H * 0.03, 0, W * 0.98, H * 0.06, D * 0.95, darkAccent);
        box(root, 0, b + H * 0.53, 0, W, H * 0.94, D, mainMat);
        box(root, 0, b + H * 0.53, D * 0.505, 0.015, H * 0.88, 0.012, darkAccent, false);
        break;
      }
      case "entryCabinet": {
        box(root, -W * 0.25, b + H * 0.50, 0, W * 0.50, H, D, mainMat);
        box(root, W * 0.25, b + H * 0.12, 0, W * 0.50, H * 0.24, D, mainMat);
        box(root, W * 0.25, b + H * 0.55, -D * 0.44, W * 0.50, H * 0.68, 0.04, mainMat);
        box(root, W * 0.25, b + H * 0.90, 0, W * 0.50, H * 0.20, D, mainMat);
        break;
      }
      case "bedDouble":
      case "bedQueen":
      case "bedSingle": {
        box(root, 0, b + H * 0.16, 0, W, H * 0.22, D, lightTrim);
        box(root, 0, b + H * 0.36, 0.02, W * 0.96, H * 0.20, D * 0.94, cushionLight);
        box(root, 0, b + H * 0.48, D * 0.16, W * 0.96, 0.05, D * 0.64, mainMat);
        box(root, 0, b + H * 0.54, -D * 0.47, W, H * 0.92, 0.08, mainMat);
        if (W >= 1.3) {
          box(root, -W * 0.24, b + H * 0.50, -D * 0.33, W * 0.34, 0.09, 0.28, lightTrim);
          box(root, W * 0.24, b + H * 0.50, -D * 0.33, W * 0.34, 0.09, 0.28, lightTrim);
        } else {
          box(root, 0, b + H * 0.50, -D * 0.33, W * 0.56, 0.09, 0.28, lightTrim);
        }
        break;
      }
      case "nightstand": {
        box(root, 0, b + H * 0.50, 0, W, H, D, mainMat);
        box(root, 0, b + H * 0.70, D * 0.505, W * 0.75, 0.02, 0.015, darkAccent, false);
        box(root, 0, b + H * 0.30, D * 0.505, W * 0.75, 0.02, 0.015, darkAccent, false);
        break;
      }
      case "desk": {
        const topH = 0.045;
        box(root, 0, b + H - topH / 2, 0, W, topH, D, mainMat);
        box(root, -W * 0.45, b + (H - topH) / 2, 0, 0.045, H - topH, D * 0.88, darkAccent);
        box(root, W * 0.45, b + (H - topH) / 2, 0, 0.045, H - topH, D * 0.88, darkAccent);
        break;
      }
      case "officeChair": {
        cyl(root, 0, b + H * 0.22, 0, 0.035, 0.035, H * 0.44, darkAccent, 12);
        cyl(root, 0, b + 0.03, 0, W * 0.44, W * 0.44, 0.05, darkAccent, 5);
        box(root, 0, b + H * 0.46, 0, W * 0.78, 0.06, D * 0.76, mainMat);
        box(root, 0, b + H * 0.74, -D * 0.36, W * 0.70, H * 0.52, 0.06, mainMat);
        break;
      }
      case "monitor": {
        box(root, 0, b + 0.015, 0, W * 0.40, 0.03, D * 0.90, darkAccent);
        box(root, 0, b + H * 0.25, -D * 0.10, 0.05, H * 0.40, 0.05, darkAccent);
        box(root, 0, b + H * 0.65, 0, W, H * 0.68, 0.035, mainMat);
        box(root, 0, b + H * 0.65, 0.02, W * 0.94, H * 0.60, 0.01, screenGlow, false);
        break;
      }
      case "kitchenCounter": {
        box(root, 0, b + H * 0.46, 0, W, H * 0.92, D, mainMat);
        box(root, 0, b + H * 0.96, 0, W * 1.01, H * 0.08, D * 1.02, lightTrim);
        box(root, -W * 0.24, b + H + 0.01, 0, W * 0.30, 0.02, D * 0.64, darkAccent);
        box(root, W * 0.24, b + H + 0.005, 0, W * 0.28, 0.015, D * 0.62, waterBlue);
        break;
      }
      case "fridge": {
        box(root, 0, b + H * 0.50, 0, W, H, D, mainMat);
        box(root, 0, b + H * 0.64, D * 0.505, W * 0.96, 0.02, 0.015, darkAccent, false);
        box(root, -W * 0.38, b + H * 0.78, D * 0.52, 0.025, H * 0.24, 0.03, darkAccent);
        box(root, -W * 0.38, b + H * 0.36, D * 0.52, 0.025, H * 0.24, 0.03, darkAccent);
        break;
      }
      case "washer": {
        box(root, 0, b + H * 0.50, 0, W, H, D, mainMat);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.28, W * 0.28, 0.04, 20), darkAccent);
        drum.rotation.x = Math.PI / 2;
        drum.position.set(0, b + H * 0.50, D * 0.51);
        root.add(drum);
        break;
      }
      case "bathtub": {
        box(root, 0, b + H * 0.50, 0, W, H, D, mainMat);
        box(root, 0, b + H * 0.92, 0, W * 0.85, H * 0.20, D * 0.78, waterBlue, false);
        break;
      }
      case "vanity": {
        box(root, 0, b + H * 0.45, 0, W, H * 0.78, D, mainMat);
        box(root, 0, b + H * 0.93, 0, W * 1.02, H * 0.14, D * 1.02, lightTrim);
        break;
      }
      case "toilet": {
        box(root, 0, b + H * 0.66, -D * 0.30, W * 0.92, H * 0.55, D * 0.28, mainMat);
        cyl(root, 0, b + H * 0.26, D * 0.08, W * 0.42, W * 0.34, H * 0.52, mainMat, 18);
        break;
      }
      case "acUnit": {
        box(root, 0, 0, 0, W, H, D, mainMat);
        box(root, 0, b + H * 0.18, D * 0.42, W * 0.88, H * 0.16, D * 0.25, darkAccent);
        break;
      }
      case "plant": {
        const potH = H * 0.32;
        cyl(root, 0, b + potH / 2, 0, W * 0.38, W * 0.28, potH, mainMat, 14);
        const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(Math.max(W, D) * 0.46, 1), foliageGreen);
        foliage.position.set(0, b + potH + (H - potH) * 0.48, 0);
        foliage.scale.set(1, ((H - potH) / (Math.max(W, D) * 0.92)) * 1.05, 1);
        foliage.castShadow = true;
        root.add(foliage);
        break;
      }
      default:
        box(root, 0, 0, 0, W, H, D, mainMat);
    }
  }

  /**
   * Build selectable & rotatable 3D group for a furniture item.
   * Ensures bottom rests cleanly at item.y/100 without sinking underground when tilted.
   */
  function buildDynamicFurnitureGroup(item, getMaterialFn) {
    const outer = new THREE.Group();
    outer.userData.furnitureId = item.id;

    const H = Math.max(0.10, item.h / 100);
    const W = Math.max(0.15, item.w / 100);
    const D = Math.max(0.10, item.d / 100);

    const rotGroup = new THREE.Group();
    rotGroup.rotation.order = "YXZ";
    rotGroup.rotation.set(
      THREE.MathUtils.degToRad(item.pitch || 0),
      THREE.MathUtils.degToRad(item.yaw || 0),
      THREE.MathUtils.degToRad(item.roll || 0)
    );

    const mainMat = getMaterialFn(item.material || "oak", item.color || "#D7B384");
    buildFurnitureGeometry(rotGroup, item, mainMat);

    // Compute lowest local Y after rotation so tilted objects don't sink below yM
    let minLocalY = -H / 2;
    if ((item.pitch || 0) !== 0 || (item.roll || 0) !== 0) {
      const euler = rotGroup.rotation;
      const hx = W / 2, hy = H / 2, hz = D / 2;
      const v = new THREE.Vector3();
      minLocalY = Infinity;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            v.set(sx * hx, sy * hy, sz * hz).applyEuler(euler);
            if (v.y < minLocalY) minLocalY = v.y;
          }
        }
      }
    }

    rotGroup.position.set(0, -minLocalY, 0);
    outer.add(rotGroup);
    outer.position.set(item.x / 100, (item.y || 0) / 100, item.z / 100);

    // Tag all child meshes for easy raycasting back to furnitureId
    outer.traverse(obj => {
      obj.userData.furnitureId = item.id;
    });
    return outer;
  }

  function getDefault5FFurniture(layout) {
    const r = layout.roomMap;
    const lv = r.living;
    const ms = r.master;
    const st = r.study;
    const b2 = r.bed2;

    const uid = (idx) => `def_${idx}`;
    return [
      { id: uid(1), type: "sofa3", name: "三人沙發", roomId: "living", w: 210, d: 90, h: 82, x: Math.round((lv.x2 - 0.65) * 100), z: Math.round((lv.z2 - 2.30) * 100), y: 0, yaw: 270, pitch: 0, roll: 0, color: "#6B8CAE", material: "fabric" },
      { id: uid(2), type: "coffeeTable", name: "茶几", roomId: "living", w: 110, d: 60, h: 42, x: Math.round((lv.x2 - 1.85) * 100), z: Math.round((lv.z2 - 2.30) * 100), y: 0, yaw: 90, pitch: 0, roll: 0, color: "#D7B384", material: "oak" },
      { id: uid(3), type: "diningTable", name: "四人餐桌", roomId: "living", w: 130, d: 85, h: 75, x: Math.round(((lv.x1 + lv.x2) / 2 + 0.15) * 100), z: Math.round((lv.z1 + 1.45) * 100), y: 0, yaw: 0, pitch: 0, roll: 0, color: "#D7B384", material: "oak" },
      { id: uid(4), type: "tallCabinet", name: "系統高櫃", roomId: "living", w: 130, d: 45, h: 195, x: Math.round((layout.dims.stairW / 2) * 100), z: Math.round((lv.z1 + 0.25) * 100), y: 0, yaw: 0, pitch: 0, roll: 0, color: "#F8FAFC", material: "matte" },
      { id: uid(5), type: "bedDouble", name: "標準雙人床", roomId: "master", w: 152, d: 192, h: 92, x: Math.round((ms.x2 - 1.02) * 100), z: Math.round((ms.z1 + 1.28) * 100), y: 0, yaw: 270, pitch: 0, roll: 0, color: "#6B9080", material: "fabric" },
      { id: uid(6), type: "wardrobe", name: "衣櫃", roomId: "master", w: 190, d: 58, h: 212, x: Math.round((ms.x1 + 0.34) * 100), z: Math.round((ms.z1 + 1.30) * 100), y: 0, yaw: 90, pitch: 0, roll: 0, color: "#F8FAFC", material: "matte" },
      { id: uid(7), type: "nightstand", name: "床頭櫃", roomId: "master", w: 46, d: 40, h: 50, x: Math.round((ms.x2 - 0.24) * 100), z: Math.round((ms.z1 + 0.30) * 100), y: 0, yaw: 270, pitch: 0, roll: 0, color: "#D7B384", material: "oak" },
      { id: uid(8), type: "bedSingle", name: "單人床", roomId: "bed2", w: 105, d: 190, h: 90, x: Math.round((b2.x1 + 0.60) * 100), z: Math.round((b2.z1 + 1.02) * 100), y: 0, yaw: 0, pitch: 0, roll: 0, color: "#CBD5E1", material: "fabric" },
      { id: uid(9), type: "desk", name: "書桌", roomId: "bed2", w: 120, d: 60, h: 75, x: Math.round((b2.x1 + 2.15) * 100), z: Math.round((b2.z1 + 0.42) * 100), y: 0, yaw: 0, pitch: 0, roll: 0, color: "#D7B384", material: "oak" },
      { id: uid(10), type: "desk", name: "書桌", roomId: "study", w: 145, d: 68, h: 75, x: Math.round((st.x1 + 1.45) * 100), z: Math.round((st.z1 + 1.45) * 100), y: 0, yaw: 0, pitch: 0, roll: 0, color: "#D7B384", material: "oak" },
      { id: uid(11), type: "officeChair", name: "辦公椅", roomId: "study", w: 58, d: 58, h: 95, x: Math.round((st.x1 + 1.45) * 100), z: Math.round((st.z1 + 2.15) * 100), y: 0, yaw: 180, pitch: 0, roll: 0, color: "#334155", material: "leather" },
      { id: uid(12), type: "tallCabinet", name: "系統高櫃", roomId: "study", w: 220, d: 45, h: 205, x: Math.round((st.x2 - 0.30) * 100), z: Math.round(((st.z1 + st.z2) / 2) * 100), y: 0, yaw: 270, pitch: 0, roll: 0, color: "#D7B384", material: "oak" }
    ];
  }

  global.Home3DFurniture = {
    COLOR_PRESETS,
    MATERIAL_PRESETS,
    FURNITURE_CATALOG,
    buildDynamicFurnitureGroup,
    getDefault5FFurniture
  };
})(window);
