/**
 * Parametric 5F 33-Ping Layout Calculator & Architectural Model Builder
 */
(function (global) {
  const PING_SQM = 3.305785;

  const DEFAULT_DIMS = {
    kitchenW: 240,
    midW: 430,
    bathGuestW: 195,
    bathMasterW: 195,
    topRowD: 280,
    livingD: 650,
    stairW: 130,
    stairD: 480,
    masterD: 340,
    bathD: 210,
    balconyW: 700,
    balconyD: 150,
    ceilingH: 285
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function computeLayout(rawDims) {
    const d = { ...DEFAULT_DIMS, ...rawDims };
    d.kitchenW = clamp(Number(d.kitchenW) || 240, 150, 420);
    d.midW = clamp(Number(d.midW) || 430, 260, 650);
    d.bathGuestW = clamp(Number(d.bathGuestW) || 195, 130, 320);
    d.bathMasterW = clamp(Number(d.bathMasterW) || 195, 130, 320);
    d.topRowD = clamp(Number(d.topRowD) || 280, 180, 420);
    d.livingD = clamp(Number(d.livingD) || 650, 420, 850);

    const totalD = d.topRowD + d.livingD;
    d.stairW = clamp(Number(d.stairW) || 130, 95, Math.min(240, d.kitchenW + d.midW - 180));
    d.stairD = clamp(Number(d.stairD) || 480, 220, d.livingD - 50);

    d.masterD = clamp(Number(d.masterD) || 340, 200, totalD - 250);
    d.bathD = clamp(Number(d.bathD) || 210, 140, totalD - d.masterD - 100);
    const studyD = totalD - d.masterD - d.bathD;

    const rightW = d.bathGuestW + d.bathMasterW;
    const totalW = d.kitchenW + d.midW + rightW;
    d.balconyW = clamp(Number(d.balconyW) || 700, 220, totalW);
    d.balconyD = clamp(Number(d.balconyD) || 150, 90, 260);
    d.ceilingH = clamp(Number(d.ceilingH) || 285, 230, 360);

    // Meters
    const x1 = d.kitchenW / 100;
    const x2 = (d.kitchenW + d.midW) / 100;
    const xBathSplit = (d.kitchenW + d.midW + d.bathGuestW) / 100;
    const xTotal = totalW / 100;
    const xStair = d.stairW / 100;
    const xBalc = d.balconyW / 100;

    const zTop = d.topRowD / 100;
    const zTotal = totalD / 100;
    const zStairTop = (totalD - d.stairD) / 100;
    const zMaster = d.masterD / 100;
    const zBathEnd = (d.masterD + d.bathD) / 100;
    const zBalc = -d.balconyD / 100;

    const rooms = [
      { id: "balcony", name: "後陽台", x1: 0, z1: zBalc, x2: xBalc, z2: 0, floorType: "outdoor", areaSqm: (d.balconyW * d.balconyD) / 10000, dimText: `${d.balconyW}×${d.balconyD}cm` },
      { id: "kitchen", name: "廚房", x1: 0, z1: 0, x2: x1, z2: zTop, floorType: "kitchen", areaSqm: (d.kitchenW * d.topRowD) / 10000, dimText: `${d.kitchenW}×${d.topRowD}cm` },
      { id: "bed2", name: "次臥／中上房", x1: x1, z1: 0, x2: x2, z2: zTop, floorType: "oak", areaSqm: (d.midW * d.topRowD) / 10000, dimText: `${d.midW}×${d.topRowD}cm` },
      { id: "master", name: "主臥室", x1: x2, z1: 0, x2: xTotal, z2: zMaster, floorType: "oak", areaSqm: (rightW * d.masterD) / 10000, dimText: `${rightW}×${d.masterD}cm` },
      { id: "bath_guest", name: "客用浴室", x1: x2, z1: zMaster, x2: xBathSplit, z2: zBathEnd, floorType: "tile", areaSqm: (d.bathGuestW * d.bathD) / 10000, dimText: `${d.bathGuestW}×${d.bathD}cm` },
      { id: "bath_master", name: "主臥浴室", x1: xBathSplit, z1: zMaster, x2: xTotal, z2: zBathEnd, floorType: "tile", areaSqm: (d.bathMasterW * d.bathD) / 10000, dimText: `${d.bathMasterW}×${d.bathD}cm` },
      { id: "study", name: "書房", x1: x2, z1: zBathEnd, x2: xTotal, z2: zTotal, floorType: "oak", areaSqm: (rightW * studyD) / 10000, dimText: `${rightW}×${studyD}cm` },
      {
        id: "living",
        name: "客餐廳",
        x1: xStair, z1: zTop, x2: x2, z2: zTotal,
        alcove: { x1: 0, z1: zTop, x2: xStair, z2: zStairTop },
        floorType: "oak",
        areaSqm: ((d.kitchenW + d.midW - d.stairW) * d.livingD + d.stairW * (d.livingD - d.stairD)) / 10000,
        dimText: `${d.kitchenW + d.midW - d.stairW}×${d.livingD}cm`
      },
      { id: "stair5", name: "梯間玄關", x1: 0, z1: zStairTop, x2: xStair, z2: zTotal, floorType: "stair", areaSqm: (d.stairW * d.stairD) / 10000, dimText: `${d.stairW}×${d.stairD}cm` }
    ];

    rooms.forEach(r => {
      r.ping = r.areaSqm / PING_SQM;
      r.pingText = r.ping.toFixed(2);
    });

    const roomMap = {};
    rooms.forEach(r => { roomMap[r.id] = r; });

    const mainSqm = (totalW * totalD) / 10000;
    const balconySqm = (d.balconyW * d.balconyD) / 10000;
    const mainPing = mainSqm / PING_SQM;
    const balconyPing = balconySqm / PING_SQM;
    const totalPing = (mainSqm + balconySqm) / PING_SQM;

    const renoMarkers = [
      { id: "r5_balcony", text: "後陽台翻新", type: "work", pos: [xBalc * 0.52, 0.72, zBalc * 0.92] },
      { id: "r5_kitchen_leak", text: "廚房：流理台／天花板抓漏", type: "leak", pos: [0.55, 0.85, 0.35] },
      { id: "r5_ac1", text: "冷氣① 客廳換新", type: "ac", pos: [x1 + (x2 - x1) * 0.5, 0.75, zTop + 0.25] },
      { id: "r5_wardrobe", text: "衣櫃翻新", type: "work", pos: [x2 + 0.35, 0.90, 0.55] },
      { id: "r5_ac2", text: "冷氣② 主臥換新", type: "ac", pos: [x2 + rightW / 200, 1.05, 0.14] },
      { id: "r5_cabinet", text: "收納櫃翻新", type: "work", pos: [0.22, 0.75, (zTop + zStairTop) / 2] },
      { id: "r5_ac3", text: "冷氣③ 書房換新", type: "ac", pos: [x2 + rightW / 200 - 0.35, 0.68, zBathEnd + 0.38] },
      { id: "r5_study_leak", text: "書房：右牆防水水泥・天花板抓漏", type: "leak", pos: [xTotal - 0.5, 0.85, zBathEnd + studyD / 200] },
      { id: "r5_curtain", text: "窗台收納櫃＋窗簾換新", type: "work", pos: [(xStair + x2) / 2, 0.52, zTotal - 0.05] }
    ];

    return {
      dims: d,
      totalW,
      totalD,
      rightW,
      studyD,
      totalWm: xTotal,
      totalDm: zTotal,
      coords: { x1, x2, xBathSplit, xTotal, xStair, xBalc, zTop, zTotal, zStairTop, zMaster, zBathEnd, zBalc },
      rooms,
      roomMap,
      renoMarkers,
      areas: {
        mainSqm,
        balconySqm,
        mainPing,
        balconyPing,
        totalPing
      }
    };
  }

  function createSharedArchMaterials(texLib) {
    return {
      oakFloor: new THREE.MeshStandardMaterial({ map: texLib.oakFloor, roughness: 0.72 }),
      tileFloor: new THREE.MeshStandardMaterial({ map: texLib.tileFloor, roughness: 0.65 }),
      kitchenFloor: new THREE.MeshStandardMaterial({ map: texLib.kitchenFloor, roughness: 0.68 }),
      outdoorFloor: new THREE.MeshStandardMaterial({ map: texLib.outdoorFloor, roughness: 0.85 }),
      stairFloor: new THREE.MeshStandardMaterial({ color: 0xD6CFC4, roughness: 0.80 }),
      slabSide: new THREE.MeshStandardMaterial({ color: 0xCBD5E1, roughness: 0.85 }),
      wallBody: new THREE.MeshStandardMaterial({ color: 0xFAF8F3, roughness: 0.86 }),
      wallCap: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 }),
      glass: new THREE.MeshStandardMaterial({ color: 0xBAE6FD, transparent: true, opacity: 0.36, roughness: 0.12, metalness: 0.1 }),
      frameAlum: new THREE.MeshStandardMaterial({ color: 0x64748B, roughness: 0.45, metalness: 0.4 }),
      doorWood: new THREE.MeshStandardMaterial({ color: 0xC89F72, roughness: 0.65 }),
      doorSwing: new THREE.MeshBasicMaterial({ color: 0x94A3B8, transparent: true, opacity: 0.65 }),
      woodWarm: new THREE.MeshStandardMaterial({ color: 0xCFA77B, roughness: 0.62 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x8C6239, roughness: 0.65 }),
      whiteMatte: new THREE.MeshStandardMaterial({ color: 0xF8FAFC, roughness: 0.45 }),
      ceramic: new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.22 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x94A3B8, roughness: 0.35, metalness: 0.65 }),
      darkMetal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.40, metalness: 0.5 }),
      sofaCushion: new THREE.MeshStandardMaterial({ color: 0xE2E8F0, roughness: 0.82 }),
      sofaFabric: new THREE.MeshStandardMaterial({ color: 0x64748B, roughness: 0.85 }),
      plantGreen: new THREE.MeshStandardMaterial({ color: 0x4D8B55, roughness: 0.78 }),
      terracotta: new THREE.MeshStandardMaterial({ color: 0xB86B4B, roughness: 0.75 }),
      acWhite: new THREE.MeshStandardMaterial({ color: 0xF8FAFC, roughness: 0.30 }),
      waterproofWall: new THREE.MeshStandardMaterial({ color: 0x94A3B8, roughness: 0.88 }),
      screenGlow: new THREE.MeshStandardMaterial({ color: 0x1E293B, emissive: 0x0EA5E9, emissiveIntensity: 0.25 }),
      curtain: new THREE.MeshStandardMaterial({ color: 0xE7E0D4, transparent: true, opacity: 0.88, roughness: 0.9 })
    };
  }

  function addSimpleBox(root, x1, y1, x2, y2, z1, z2, mat, cast = true) {
    const w = Math.max(0.01, x2 - x1);
    const h = Math.max(0.01, y2 - y1);
    const d = Math.max(0.01, z2 - z1);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    if (cast) mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  }

  function addWallBox(root, x1, y1, x2, z1, z2, h, mats) {
    addSimpleBox(root, x1, y1, x2, y1 + h - 0.03, z1, z2, mats.wallBody, true);
    addSimpleBox(root, x1, y1 + h - 0.03, x2, y1 + h, z1, z2, mats.wallCap, false);
  }

  function addWallSegment(root, x1, z1, x2, z2, thick, h, mats) {
    const isHoriz = Math.abs(z1 - z2) < 0.001;
    const halfT = thick / 2;
    if (isHoriz) {
      addWallBox(root, Math.min(x1, x2) - halfT, 0, Math.max(x1, x2) + halfT, z1 - halfT, z1 + halfT, h, mats);
    } else {
      addWallBox(root, x1 - halfT, 0, x1 + halfT, Math.min(z1, z2) - halfT, Math.max(z1, z2) + halfT, h, mats);
    }
  }

  function addDoorArc(root, px, pz, r, isHoriz, swing, mats) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = (i / 16) * (Math.PI / 2);
      pts.push(isHoriz
        ? new THREE.Vector3(px + Math.cos(t) * r, 0.015, pz + swing * Math.sin(t) * r)
        : new THREE.Vector3(px + swing * Math.sin(t) * r, 0.015, pz + Math.cos(t) * r)
      );
    }
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mats.doorSwing));
  }

  function addWallWithOpenings(root, x1, z1, x2, z2, thick, H, openings, mats) {
    const isHoriz = Math.abs(z1 - z2) < 0.001;
    const totalStart = isHoriz ? Math.min(x1, x2) : Math.min(z1, z2);
    const totalEnd = isHoriz ? Math.max(x1, x2) : Math.max(z1, z2);
    const fixedCoord = isHoriz ? z1 : x1;
    const halfT = thick / 2;
    const sorted = [...openings]
      .map(o => ({ ...o, start: clamp(o.start, totalStart + 0.08, totalEnd - 0.12), end: clamp(o.end, totalStart + 0.12, totalEnd - 0.08) }))
      .filter(o => o.end - o.start > 0.15)
      .sort((a, b) => a.start - b.start);

    let cursor = totalStart;
    const putSolid = (s, e, yLow, yHigh) => {
      if (e - s <= 0.01 || yHigh - yLow <= 0.01) return;
      if (isHoriz) {
        addSimpleBox(root, s, yLow, e, yHigh - (yHigh >= H - 0.01 ? 0.03 : 0), fixedCoord - halfT, fixedCoord + halfT, mats.wallBody, true);
        if (yHigh >= H - 0.01) addSimpleBox(root, s, yHigh - 0.03, e, yHigh, fixedCoord - halfT, fixedCoord + halfT, mats.wallCap, false);
      } else {
        addSimpleBox(root, fixedCoord - halfT, yLow, fixedCoord + halfT, yHigh - (yHigh >= H - 0.01 ? 0.03 : 0), s, e, mats.wallBody, true);
        if (yHigh >= H - 0.01) addSimpleBox(root, fixedCoord - halfT, yHigh - 0.03, fixedCoord + halfT, yHigh, s, e, mats.wallCap, false);
      }
    };

    sorted.forEach(op => {
      if (op.start > cursor) putSolid(cursor, op.start, 0, H);
      if (op.type === "window") {
        const sill = Math.min(op.sill, H);
        putSolid(op.start, op.end, 0, sill);
        if (H > op.top) putSolid(op.start, op.end, op.top, H);
        const winTop = Math.min(op.top, H);
        if (winTop > sill + 0.05) {
          if (isHoriz) {
            addSimpleBox(root, op.start, sill, op.end, sill + 0.04, fixedCoord - halfT - 0.01, fixedCoord + halfT + 0.01, mats.frameAlum, false);
            addSimpleBox(root, op.start + 0.03, sill + 0.04, op.end - 0.03, winTop - 0.03, fixedCoord - 0.015, fixedCoord + 0.015, mats.glass, false);
            addSimpleBox(root, op.start, winTop - 0.03, op.end, winTop, fixedCoord - 0.025, fixedCoord + 0.025, mats.frameAlum, false);
          } else {
            addSimpleBox(root, fixedCoord - halfT - 0.01, sill, fixedCoord + halfT + 0.01, sill + 0.04, op.start, op.end, mats.frameAlum, false);
            addSimpleBox(root, fixedCoord - 0.015, sill + 0.04, fixedCoord + 0.015, winTop - 0.03, op.start + 0.03, op.end - 0.03, mats.glass, false);
            addSimpleBox(root, fixedCoord - 0.025, winTop - 0.03, fixedCoord + 0.025, winTop, op.start, op.end, mats.frameAlum, false);
          }
        }
      } else if (op.type === "door") {
        const doorTop = Math.min(2.12, H);
        if (H > doorTop) putSolid(op.start, op.end, doorTop, H);
        const wDoor = op.end - op.start;
        const leafH = Math.min(2.05, H - 0.05);
        const pivot = new THREE.Group();
        const leaf = new THREE.Mesh(
          isHoriz ? new THREE.BoxGeometry(wDoor, leafH, 0.045) : new THREE.BoxGeometry(0.045, leafH, wDoor),
          mats.doorWood
        );
        leaf.castShadow = true;
        if (isHoriz) {
          pivot.position.set(op.start, 0, fixedCoord);
          leaf.position.set(wDoor / 2, leafH / 2, 0);
          pivot.rotation.y = op.swing > 0 ? -0.62 : 0.62;
          addDoorArc(root, op.start, fixedCoord, wDoor, true, op.swing, mats);
        } else {
          pivot.position.set(fixedCoord, 0, op.start);
          leaf.position.set(0, leafH / 2, wDoor / 2);
          pivot.rotation.y = op.swing > 0 ? 0.62 : -0.62;
          addDoorArc(root, fixedCoord, op.start, wDoor, false, op.swing, mats);
        }
        pivot.add(leaf);
        root.add(pivot);
      } else if (op.type === "opening") {
        const opTop = Math.min(op.top || 2.2, H);
        if (H > opTop) putSolid(op.start, op.end, opTop, H);
      }
      cursor = Math.max(cursor, op.end);
    });
    if (cursor < totalEnd) putSolid(cursor, totalEnd, 0, H);
  }

  function build5FArchitecture(root, layout, state, mats) {
    const { x1, x2, xBathSplit, xTotal, xStair, xBalc, zTop, zTotal, zStairTop, zMaster, zBathEnd, zBalc } = layout.coords;
    const H = state.wallMode === "full" ? layout.dims.ceilingH / 100 : 1.50;
    const wExt = 0.15;
    const wInt = 0.10;
    const slabThick = 0.18;

    // Main Floor Slab + Balcony Slab
    const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(xTotal, slabThick, zTotal), mats.slabSide);
    slabMesh.position.set(xTotal / 2, -slabThick / 2, zTotal / 2);
    slabMesh.receiveShadow = true;
    root.add(slabMesh);

    const balcSlab = new THREE.Mesh(new THREE.BoxGeometry(xBalc, slabThick, -zBalc), mats.slabSide);
    balcSlab.position.set(xBalc / 2, -slabThick / 2 - 0.02, zBalc / 2);
    balcSlab.receiveShadow = true;
    root.add(balcSlab);

    const addRectFloor = (rx1, rz1, rx2, rz2, y, mat) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.05, rx2 - rx1), Math.max(0.05, rz2 - rz1)), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((rx1 + rx2) / 2, y, (rz1 + rz2) / 2);
      m.receiveShadow = true;
      root.add(m);
    };

    const pickMat = (t) => t === "tile" ? mats.tileFloor : (t === "kitchen" ? mats.kitchenFloor : (t === "outdoor" ? mats.outdoorFloor : (t === "stair" ? mats.stairFloor : mats.oakFloor)));
    layout.rooms.forEach(r => {
      const yTop = r.id === "balcony" ? -0.015 : 0.004;
      addRectFloor(r.x1, r.z1, r.x2, r.z2, yTop, pickMat(r.floorType));
      if (r.alcove) addRectFloor(r.alcove.x1, r.alcove.z1, r.alcove.x2, r.alcove.z2, yTop, pickMat(r.floorType));
    });

    // Rear Balcony Parapet + Railing
    const railH = Math.min(1.05, H);
    addWallBox(root, 0, 0, xBalc, zBalc, zBalc + 0.10, 0.35, mats);
    addWallBox(root, -0.10, 0, 0.0, zBalc, 0.0, 0.35, mats);
    addWallBox(root, xBalc, 0, xBalc + 0.10, zBalc, 0.0, 0.35, mats);
    addSimpleBox(root, 0, railH - 0.04, xBalc, railH, zBalc + 0.02, zBalc + 0.08, mats.darkMetal);
    addSimpleBox(root, -0.07, railH - 0.04, 0.0, railH, zBalc, 0.0, mats.darkMetal);
    addSimpleBox(root, xBalc, railH - 0.04, xBalc + 0.07, railH, zBalc, 0.0, mats.darkMetal);
    for (let rx = 0.25; rx <= xBalc - 0.20; rx += 0.80) {
      addSimpleBox(root, rx - 0.02, 0.35, rx + 0.02, railH - 0.04, zBalc + 0.03, zBalc + 0.07, mats.darkMetal);
    }

    // Exterior Walls (parametric)
    const bed2WinStart = x1 + (x2 - x1) * 0.26;
    const bed2WinEnd = x1 + (x2 - x1) * 0.76;
    const masterWinStart = x2 + (xTotal - x2) * 0.24;
    const masterWinEnd = x2 + (xTotal - x2) * 0.76;
    addWallWithOpenings(root, 0, 0, xTotal, 0, wExt, H, [
      { type: "door", start: Math.min(0.85, x1 * 0.4), end: Math.min(1.80, x1 * 0.85), swing: -1 },
      { type: "window", start: bed2WinStart, end: bed2WinEnd, sill: 0.90, top: 2.15 },
      { type: "window", start: masterWinStart, end: masterWinEnd, sill: 0.90, top: 2.15 }
    ], mats);

    addWallWithOpenings(root, xTotal, 0, xTotal, zTotal, wExt, H, [
      { type: "window", start: zMaster + 0.45, end: zBathEnd - 0.45, sill: 1.55, top: 2.25 }
    ], mats);

    addWallWithOpenings(root, xStair, zTotal, xTotal, zTotal, wExt, H, [
      { type: "window", start: xStair + 0.55, end: x2 - 0.35, sill: 0.62, top: 2.25 },
      { type: "window", start: x2 + 0.65, end: xTotal - 0.65, sill: 0.85, top: 2.20 }
    ], mats);

    addWallSegment(root, 0, 0, 0, zStairTop, wExt, H, mats);
    addWallSegment(root, 0, zStairTop, xStair, zStairTop, wInt, H, mats);
    addWallWithOpenings(root, xStair, zStairTop, xStair, zTotal, wInt, H, [
      { type: "door", start: zStairTop + 0.25, end: zStairTop + 1.15, swing: 1 }
    ], mats);
    addWallSegment(root, 0, zStairTop, 0, zTotal, wExt, Math.min(0.65, H), mats);
    addWallSegment(root, 0, zTotal, xStair, zTotal, wExt, Math.min(0.65, H), mats);

    // Interior Walls
    addWallWithOpenings(root, 0, zTop, x2, zTop, wInt, H, [
      { type: "opening", start: x1 * 0.48, end: x1 - 0.08, top: 2.20 },
      { type: "door", start: x2 - 0.90, end: x2 - 0.10, swing: -1 }
    ], mats);
    addWallSegment(root, x1, 0, x1, zTop, wInt, H, mats);

    addWallWithOpenings(root, x2, 0, x2, zTotal, wInt, H, [
      { type: "door", start: zMaster - 0.85, end: zMaster - 0.10, swing: 1 },
      { type: "door", start: zMaster + 0.15, end: zMaster + 0.85, swing: 1 },
      { type: "door", start: zBathEnd + 0.18, end: zBathEnd + 0.95, swing: 1 }
    ], mats);

    addWallWithOpenings(root, x2, zMaster, xTotal, zMaster, wInt, H, [
      { type: "door", start: xBathSplit + 0.20, end: xBathSplit + 0.90, swing: 1 }
    ], mats);
    addWallSegment(root, xBathSplit, zMaster, xBathSplit, zBathEnd, wInt, H, mats);
    addWallSegment(root, x2, zBathEnd, xTotal, zBathEnd, wInt, H, mats);

    // Reno Highlights: Waterproof Study Wall + 3 AC Units
    if (state.showReno) {
      addSimpleBox(root, xTotal - 0.11, 0.01, xTotal - 0.07, H - 0.04, zBathEnd + 0.05, zTotal - 0.05, mats.waterproofWall);
      const acY = Math.min(H - 0.24, 2.35);
      [[x1 + (x2 - x1) * 0.5, acY, zTop + 0.14], [x2 + (xTotal - x2) * 0.5, acY, 0.14], [x2 + (xTotal - x2) * 0.45, acY, zBathEnd + 0.14]].forEach(([ax, ay, az]) => {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 0.22), mats.acWhite);
        body.castShadow = true;
        g.add(body);
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.05), mats.darkMetal);
        vent.position.set(0, -0.09, 0.09);
        g.add(vent);
        g.position.set(ax, ay, az);
        root.add(g);
      });
    }

    // Stair Steps
    const steps = 10;
    const szStart = zStairTop + 1.45;
    const szEnd = zTotal - 0.25;
    for (let i = 0; i < steps; i++) {
      const y = -0.15 * (i / steps);
      const sz1 = szStart + ((szEnd - szStart) / steps) * i;
      const sz2 = sz1 + (szEnd - szStart) / steps - 0.01;
      addSimpleBox(root, 0.12, y - 0.06, xStair - 0.10, y + 0.04, sz1, sz2, mats.woodWarm);
    }

    // Architectural Built-in Fixtures & 3 PPT Family Options (unless emptyMode)
    if (!state.emptyMode) {
      // Balcony washer & utility sink
      addSimpleBox(root, 0.35, 0, 0.95, 0.85, zBalc + 0.35, zBalc + 0.95, mats.whiteMatte);
      addSimpleBox(root, 1.15, 0, 1.85, 0.82, zBalc + 0.30, zBalc + 0.88, mats.whiteMatte);
      addSimpleBox(root, 1.25, 0.82, 1.75, 0.86, zBalc + 0.38, zBalc + 0.78, mats.metal);

      // Kitchen counter
      addSimpleBox(root, 0.10, 0, 0.72, 0.84, 0.16, zTop - 0.18, mats.whiteMatte);
      addSimpleBox(root, 0.09, 0.84, 0.73, 0.88, 0.15, zTop - 0.17, mats.ceramic);
      addSimpleBox(root, 0.23, 0.88, 0.59, 0.90, 0.34, 0.92, mats.darkMetal);
      addSimpleBox(root, 0.23, 0.87, 0.59, 0.89, zTop - 1.05, zTop - 0.30, mats.metal);

      // Bathrooms (Guest + Master PPT Option)
      const addToiletFix = (cx, cz, rotY) => {
        const g = new THREE.Group();
        const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.18), mats.ceramic);
        tank.position.set(0, 0.55, -0.22);
        tank.castShadow = true;
        g.add(tank);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.38, 16), mats.ceramic);
        bowl.position.set(0, 0.19, 0.04);
        bowl.castShadow = true;
        g.add(bowl);
        g.position.set(cx, 0, cz);
        g.rotation.y = rotY;
        root.add(g);
      };
      addToiletFix(xBathSplit - 0.45, zMaster + 0.45, -Math.PI / 2);
      addSimpleBox(root, xBathSplit - 0.65, 0.12, xBathSplit - 0.08, 0.78, zBathEnd - 0.75, zBathEnd - 0.12, mats.woodWarm);
      addSimpleBox(root, xBathSplit - 0.66, 0.78, xBathSplit - 0.07, 0.84, zBathEnd - 0.76, zBathEnd - 0.11, mats.ceramic);

      addSimpleBox(root, xBathSplit + 0.08, 0.12, xBathSplit + 0.55, 0.78, zMaster + 0.65, zMaster + 1.25, mats.woodWarm);
      addSimpleBox(root, xBathSplit + 0.07, 0.78, xBathSplit + 0.56, 0.84, zMaster + 0.64, zMaster + 1.26, mats.ceramic);
      addToiletFix(xBathSplit + 0.45, zBathEnd - 0.38, Math.PI);

      if (state.optBath === "shower") {
        const sx1 = xTotal - 0.90, sx2 = xTotal - 0.08;
        const sh = Math.min(1.95, H + 0.2);
        addSimpleBox(root, sx1, 0, sx2, 0.05, zMaster + 0.10, zBathEnd - 0.10, mats.tileFloor);
        addSimpleBox(root, sx1, 0.05, sx1 + 0.03, sh, zMaster + 0.10, zBathEnd - 0.10, mats.glass, false);
        addSimpleBox(root, sx1, 0.05, sx2, sh, zMaster + 0.10, zMaster + 0.13, mats.glass, false);
      } else {
        addSimpleBox(root, xTotal - 0.82, 0, xTotal - 0.08, 0.52, zMaster + 0.12, zBathEnd - 0.15, mats.ceramic);
        const wMat = new THREE.MeshStandardMaterial({ color: 0xBAE6FD, roughness: 0.2 });
        addSimpleBox(root, xTotal - 0.74, 0.50, xTotal - 0.16, 0.535, zMaster + 0.22, zBathEnd - 0.25, wMat, false);
      }

      // Entryway Coat/Shoe Option
      const ez1 = zStairTop + 1.40, ez2 = Math.min(zTotal - 0.40, zStairTop + 3.00);
      const eh = Math.min(2.05, H + 0.2);
      if (state.optEntry === "shoe_coat") {
        const mid = ez1 + 0.82;
        addSimpleBox(root, xStair + 0.06, 0, xStair + 0.46, eh, ez1, mid, mats.whiteMatte);
        addSimpleBox(root, xStair + 0.06, 0, xStair + 0.46, 0.44, mid, ez2, mats.woodWarm);
        addSimpleBox(root, xStair + 0.06, 0.44, xStair + 0.10, eh - 0.1, mid, ez2, mats.whiteMatte);
      } else {
        addSimpleBox(root, xStair + 0.06, 0.45, xStair + 0.10, Math.min(1.65, H), ez1, ez2, mats.woodWarm);
        addSimpleBox(root, xStair + 0.06, 0, xStair + 0.40, 0.42, ez1 + 0.1, ez2 - 0.1, mats.woodWarm);
      }

      // Window Option (Living Room Big Window)
      const wx1 = xStair + 0.55, wx2 = x2 - 0.35, wz1 = zTotal - 0.60, wz2 = zTotal - 0.08;
      if (state.optWindow === "basic") {
        addSimpleBox(root, wx1, 0, wx2, 0.48, wz1, wz2, mats.whiteMatte);
        addSimpleBox(root, wx1, 0.48, wx2, 0.52, wz1, wz2, mats.woodWarm);
      } else if (state.optWindow === "leisure") {
        addSimpleBox(root, wx1, 0, wx2, 0.42, wz1 - 0.06, wz2, mats.woodWarm);
        addSimpleBox(root, wx1 + 0.05, 0.42, wx2 - 0.05, 0.49, wz1 - 0.02, wz2 - 0.04, mats.sofaCushion);
        const curH = Math.min(2.25, H);
        addSimpleBox(root, wx1 - 0.05, 0.05, wx1 + 0.32, curH, wz2 - 0.14, wz2 - 0.02, mats.curtain, false);
        addSimpleBox(root, wx2 - 0.32, 0.05, wx2 + 0.05, curH, wz2 - 0.14, wz2 - 0.02, mats.curtain, false);
      } else {
        addSimpleBox(root, wx1, 0.72, wx2, 0.77, wz1 - 0.10, wz2, mats.woodWarm);
        addSimpleBox(root, wx1 + 0.10, 0, wx1 + 0.52, 0.72, wz1 - 0.05, wz2 - 0.05, mats.whiteMatte);
        addSimpleBox(root, wx2 - 0.52, 0, wx2 - 0.10, 0.72, wz1 - 0.05, wz2 - 0.05, mats.whiteMatte);
        [wx1 + (wx2 - wx1) * 0.32, wx1 + (wx2 - wx1) * 0.68].forEach(cx => {
          addSimpleBox(root, cx - 0.28, 0.82, cx + 0.28, 1.16, wz2 - 0.15, wz2 - 0.11, mats.screenGlow);
        });
      }
    }
  }

  global.Home3DLayout = {
    DEFAULT_DIMS,
    computeLayout,
    createSharedArchMaterials,
    build5FArchitecture
  };
})(window);
