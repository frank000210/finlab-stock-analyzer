/**
 * Main Application Controller: 5F 33-Ping Parametric 3D Floorplan & Furniture Studio
 */
(function () {
  const STORAGE_KEY = "home3d_5f_v2_state";
  const { createTextureLibrary } = window.Home3DTextures;
  const {
    COLOR_PRESETS,
    MATERIAL_PRESETS,
    FURNITURE_CATALOG,
    buildDynamicFurnitureGroup,
    getDefault5FFurniture
  } = window.Home3DFurniture;
  const {
    DEFAULT_DIMS,
    computeLayout,
    createSharedArchMaterials,
    build5FArchitecture
  } = window.Home3DLayout;

  const statusOverlay = document.getElementById("engine-status");
  const statusTitle = document.getElementById("engine-status-title");
  const statusDesc = document.getElementById("engine-status-desc");

  if (typeof THREE === "undefined" || typeof THREE.OrbitControls === "undefined") {
    statusTitle.textContent = "無法載入 3D 繪圖引擎 (Three.js)";
    statusDesc.textContent = "本頁需連線載入 Three.js 元件，請確認網路連線後重新整理頁面。";
    return;
  }

  statusOverlay.classList.add("hidden");

  // Load saved state or initialize defaults
  function loadSavedState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  const saved = loadSavedState();
  const initialDims = saved?.dims ? { ...DEFAULT_DIMS, ...saved.dims } : { ...DEFAULT_DIMS };
  if (saved && !saved.migratedV3 && initialDims.stairD === 480) {
    initialDims.stairD = DEFAULT_DIMS.stairD;
  }
  let layout = computeLayout(initialDims);

  const state = {
    dims: initialDims,
    camPreset: "iso",
    wallMode: saved?.wallMode || "cut",
    optWindow: saved?.optWindow || "basic",
    optEntry: saved?.optEntry || "shoe_coat",
    optBath: saved?.optBath || "shower",
    showLabels: saved?.showLabels !== undefined ? saved.showLabels : true,
    showReno: saved?.showReno !== undefined ? saved.showReno : true,
    emptyMode: saved?.emptyMode || false,
    targetRoom: "living",
    selectedId: null,
    furniture: Array.isArray(saved?.furniture) ? saved.furniture : getDefault5FFurniture(layout),
    repairNotes: Array.isArray(saved?.repairNotes) ? saved.repairNotes : [],
    selectedNoteId: null,
    newNoteType: "leak",
    notePickMode: null
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        migratedV3: true,
        dims: state.dims,
        wallMode: state.wallMode,
        optWindow: state.optWindow,
        optEntry: state.optEntry,
        optBath: state.optBath,
        showLabels: state.showLabels,
        showReno: state.showReno,
        emptyMode: state.emptyMode,
        furniture: state.furniture,
        repairNotes: state.repairNotes
      }));
    } catch (_) {}
  }

  // Three.js Scene Setup
  const container = document.getElementById("canvas-container");
  const labelsLayer = document.getElementById("labels-layer");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xF3F5F8);

  const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 160);
  camera.position.set(5.3, 14.5, 17.5);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.appendChild(renderer.domElement);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 3.2;
  controls.maxDistance = 58;
  controls.target.set(5.3, 0.5, 4.6);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xFFFDF8, 0xDCE3EC, 0.90);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xFFF8EE, 0.85);
  sunLight.position.set(-7, 19, 13);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 55;
  sunLight.shadow.camera.left = -16;
  sunLight.shadow.camera.right = 16;
  sunLight.shadow.camera.top = 16;
  sunLight.shadow.camera.bottom = -16;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xE8F1FF, 0.35);
  fillLight.position.set(16, 11, -10);
  scene.add(fillLight);

  // Plinth & Grid
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.25, 22),
    new THREE.MeshStandardMaterial({ color: 0xE6EAF0, roughness: 0.95 })
  );
  plinth.position.set(5.3, -0.32, 4.6);
  plinth.receiveShadow = true;
  scene.add(plinth);

  const grid = new THREE.GridHelper(24, 24, 0xCBD5E1, 0xD8E0EA);
  grid.position.set(5.3, -0.19, 4.6);
  scene.add(grid);

  const texLib = createTextureLibrary();
  const archMats = createSharedArchMaterials(texLib);

  const archGroup = new THREE.Group();
  const dynamicFurnGroup = new THREE.Group();
  scene.add(archGroup);
  scene.add(dynamicFurnGroup);

  const furnGroupMap = new Map();
  let selectionBox = null;
  let camAnim = null;
  let activeLabels = [];
  let activePins = [];

  function clearGroup(g) {
    while (g.children.length > 0) g.remove(g.children[0]);
  }

  function rebuildArchitecture() {
    layout = computeLayout(state.dims);
    clearGroup(archGroup);
    build5FArchitecture(archGroup, layout, state, archMats);
    rebuildLabels();
    syncDimUI();
    updateHud();
  }

  function rebuildAllFurniture() {
    clearGroup(dynamicFurnGroup);
    furnGroupMap.clear();
    dynamicFurnGroup.visible = !state.emptyMode;
    if (!state.emptyMode) {
      state.furniture.forEach(item => {
        const g = buildDynamicFurnitureGroup(item, texLib.getFurnitureMaterial);
        dynamicFurnGroup.add(g);
        furnGroupMap.set(item.id, g);
      });
    }
    updateSelectionBox();
    renderPlacedList();
    renderEditor();
  }

  function rebuildSingleFurniture(item) {
    const oldG = furnGroupMap.get(item.id);
    if (oldG) dynamicFurnGroup.remove(oldG);
    const newG = buildDynamicFurnitureGroup(item, texLib.getFurnitureMaterial);
    dynamicFurnGroup.add(newG);
    furnGroupMap.set(item.id, newG);
    updateSelectionBox();
  }

  function updateSelectionBox() {
    if (selectionBox) {
      scene.remove(selectionBox);
      selectionBox.dispose();
      selectionBox = null;
    }
    if (!state.selectedId || state.emptyMode) return;
    const g = furnGroupMap.get(state.selectedId);
    if (!g) return;
    selectionBox = new THREE.BoxHelper(g, 0x0F766E);
    scene.add(selectionBox);
  }

  function selectFurniture(id) {
    state.selectedId = id;
    updateSelectionBox();
    renderPlacedList();
    renderEditor();
  }

  // Labels Projection
  function rebuildLabels() {
    labelsLayer.innerHTML = "";
    activeLabels = [];
    activePins = [];

    if (state.showLabels) {
      layout.rooms.forEach(r => {
        const el = document.createElement("div");
        el.className = "room-label";
        el.innerHTML = `<div class="rl-name">${r.name}</div><div class="rl-dim">${r.dimText} · ${r.pingText}坪</div>`;
        labelsLayer.appendChild(el);
        const cx = (r.x1 + r.x2) / 2;
        const cz = (r.z1 + r.z2) / 2;
        activeLabels.push({ el, pos: new THREE.Vector3(cx, 0.20, cz) });
      });
    }

    if (state.showReno) {
      const H = state.wallMode === "full" ? layout.dims.ceilingH / 100 : 1.50;
      const pinY = Math.min(0.85, H * 0.55);
      state.repairNotes.forEach(note => {
        const el = document.createElement("div");
        el.className = `reno-pin ${note.type || "leak"}${note.id === state.selectedNoteId ? " selected" : ""}`;
        el.textContent = note.text;
        el.title = "點擊編輯或移動此修繕註記";
        el.addEventListener("pointerdown", e => e.stopPropagation());
        el.addEventListener("click", e => {
          e.stopPropagation();
          selectNote(note.id, true);
        });
        labelsLayer.appendChild(el);
        activePins.push({ el, pos: new THREE.Vector3(note.x / 100, pinY, note.z / 100) });
      });
    }

    const legendEl = document.getElementById("reno-legend");
    if (legendEl) {
      legendEl.style.display = (state.showReno && state.repairNotes.length > 0) ? "flex" : "none";
    }
  }

  function updateProjectedLabels() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    const cRect = container.getBoundingClientRect();
    const placed = [];

    const place = (item) => {
      const v = item.pos.clone().project(camera);
      if (v.z > 1 || v.z < -1) { item.el.style.display = "none"; return; }
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      if (sx < -80 || sx > w + 80 || sy < -60 || sy > h + 60) { item.el.style.display = "none"; return; }
      item.el.style.display = "block";

      const offsets = [
        [0, 0], [0, -28], [0, 28], [-45, 0], [45, 0],
        [0, 56], [0, -56], [0, 88], [0, -88], [75, 42], [-75, 42], [60, 88], [-60, 88]
      ];
      for (const [ox, oy] of offsets) {
        item.el.style.left = `${(sx + ox).toFixed(1)}px`;
        item.el.style.top = `${(sy + oy).toFixed(1)}px`;
        const rect = item.el.getBoundingClientRect();
        if (rect.left < cRect.left + 8 || rect.right > cRect.right - 8 || rect.top < cRect.top + 58 || rect.bottom > cRect.bottom - 12) continue;
        const box = { l: rect.left - 4, r: rect.right + 4, t: rect.top - 4, b: rect.bottom + 4 };
        if (!placed.some(p => !(box.r < p.l || box.l > p.r || box.b < p.t || box.t > p.b))) {
          placed.push(box);
          return;
        }
      }
      item.el.style.display = "none";
    };

    activeLabels.forEach(place);
    activePins.forEach(place);
  }

  // Camera Presets
  function setCameraPreset(preset) {
    state.camPreset = preset;
    const cx = layout.totalWm / 2;
    const cz = layout.totalDm / 2;
    const { x1, x2, xTotal, xStair, zTop, zTotal, zBalc } = layout.coords;
    const aspect = Math.max(0.35, (container.clientWidth || 1) / (container.clientHeight || 1));
    const portraitScale = aspect < 1 ? Math.min(2.35, 1.22 / Math.sqrt(aspect)) : 1.0;
    const presets = {
      iso: { pos: [cx, 14.5 * portraitScale, cz + 13.5 * portraitScale], target: [cx, 0.3, cz - 0.3] },
      top2d: { pos: [cx, 20.5 * portraitScale, cz - 0.2], target: [cx, 0, cz - 0.2] },
      entry: { pos: [xStair + 0.7, 2.3, zTotal - 2.4], target: [x2 - 1.2, 0.8, zTop + 2.2] },
      window: { pos: [x2 - 1.2, 2.4, zTotal - 3.4], target: [(xStair + x2) / 2, 0.7, zTotal - 0.3] },
      master: { pos: [x2 - 1.8, 7.8, zTop + 3.2], target: [(x2 + xTotal) / 2, 0.5, zTop] },
      kitchen: { pos: [x1 * 1.1, 6.2, zTop + 2.6], target: [x1 * 0.6, 0.4, zBalc * 0.3] }
    };
    const cfg = presets[preset] || presets.iso;
    camAnim = {
      startPos: camera.position.clone(),
      endPos: new THREE.Vector3(...cfg.pos),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(...cfg.target),
      t: 0,
      dur: 0.52
    };
    document.querySelectorAll(".cam-btn").forEach(b => b.classList.toggle("active", b.dataset.cam === preset));
  }

  // HUD & Dimension Sync
  function updateHud() {
    const { mainPing, balconyPing, totalPing } = layout.areas;
    const winMap = { basic: "基本窗台", leisure: "① 休閒風", study: "② 努力風" };
    const entMap = { shoe_coat: "① 污衣＋鞋櫃", coat_only: "② 僅污衣" };
    const bathMap = { shower: "① 乾濕分離", tub: "② 浴缸" };

    const totalTxt = totalPing.toFixed(2);
    const mainTxt = mainPing.toFixed(2);
    const balcTxt = balconyPing.toFixed(2);

    document.getElementById("sidebar-ping-summary").textContent = `5F 含陽台共 ${totalTxt} 坪（主屋 ${mainTxt} 坪 ＋ 後陽台 ${balcTxt} 坪）`;
    document.getElementById("hud-area-badge").textContent = `5F 共 ${totalTxt} 坪`;
    document.getElementById("hud-spec-text").textContent =
      `主屋 ${mainTxt} 坪 ＋ 後陽台 ${balcTxt} 坪 · ${winMap[state.optWindow]} · ${bathMap[state.optBath]}`;
    document.getElementById("plan-dim-notice").innerHTML =
      `📏 5F 含陽台共 <strong>${totalTxt} 坪</strong>（主屋 ${mainTxt} 坪 ＋ 後陽台 ${balcTxt} 坪），可於「📐 房間尺寸」即時調整公分。`;
    document.getElementById("btn-full-wall-label").textContent = `全高牆 ${(layout.dims.ceilingH / 100).toFixed(2)}m`;
  }

  function syncDimUI() {
    const d = layout.dims;
    document.querySelectorAll("[data-dim]").forEach(inp => {
      const k = inp.dataset.dim;
      if (document.activeElement !== inp) inp.value = d[k];
    });
    const { mainPing, balconyPing, totalPing } = layout.areas;
    document.getElementById("dim-total-ping").textContent = `5F 含陽台共 ${totalPing.toFixed(2)} 坪`;
    document.getElementById("dim-breakdown-line").textContent =
      `主屋 ${mainPing.toFixed(2)} 坪 ＋ 後陽台 ${balconyPing.toFixed(2)} 坪（${layout.totalW} × ${layout.totalD} cm）`;
    document.getElementById("dim-sum-w").textContent = layout.totalW;
    document.getElementById("dim-sum-d").textContent = layout.totalD;
    document.getElementById("dim-right-w").textContent = layout.rightW;
    document.getElementById("dim-study-d").textContent = `${layout.studyD} cm`;

    const table = document.getElementById("room-area-table");
    table.innerHTML = layout.rooms.map(r =>
      `<div class="area-row"><strong>${r.name}</strong><span>${r.dimText} · ${r.pingText} 坪</span></div>`
    ).join("");
  }

  // Room Select & Catalog Init
  function initFurnitureUI() {
    const selRoom = document.getElementById("sel-target-room");
    const preferredOrder = ["living", "master", "study", "bed2", "kitchen", "bath_guest", "bath_master", "stair5", "balcony"];
    selRoom.innerHTML = preferredOrder.map(id => {
      const r = layout.roomMap[id];
      return `<option value="${id}">${r.name}</option>`;
    }).join("");
    selRoom.value = state.targetRoom;
    selRoom.addEventListener("change", () => { state.targetRoom = selRoom.value; });

    const catEl = document.getElementById("furniture-catalog");
    catEl.innerHTML = FURNITURE_CATALOG.map(c =>
      `<button class="cat-btn" data-catalog-type="${c.type}" type="button"><span>${c.icon}</span><span>${c.name}</span></button>`
    ).join("");

    catEl.querySelectorAll("[data-catalog-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        const spec = FURNITURE_CATALOG.find(c => c.type === btn.dataset.catalogType);
        if (!spec) return;
        const room = layout.roomMap[state.targetRoom] || layout.roomMap.living;
        const cx = Math.round(((room.x1 + room.x2) / 2) * 100 / 5) * 5;
        const cz = Math.round(((room.z1 + room.z2) / 2) * 100 / 5) * 5;

        // Slight offset if another piece sits near center
        let px = cx, pz = cz;
        const roomItems = state.furniture.filter(f => f.roomId === room.id);
        for (let step = 0; step < 8; step++) {
          const clash = roomItems.some(f => Math.abs(f.x - px) < 45 && Math.abs(f.z - pz) < 45);
          if (!clash) break;
          px = Math.round(Math.min(room.x2 * 100 - 30, Math.max(room.x1 * 100 + 30, cx + ((step % 3) - 1) * 70)) / 5) * 5;
          pz = Math.round(Math.min(room.z2 * 100 - 30, Math.max(room.z1 * 100 + 30, cz + (Math.floor(step / 3) - 1) * 70)) / 5) * 5;
        }

        const newItem = {
          id: `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          type: spec.type,
          name: spec.name,
          roomId: room.id,
          w: spec.w, d: spec.d, h: spec.h,
          x: px, z: pz, y: spec.y || 0,
          yaw: 0, pitch: 0, roll: 0,
          color: spec.color,
          material: spec.material
        };
        if (state.emptyMode) {
          state.emptyMode = false;
          document.getElementById("chk-empty").checked = false;
          rebuildArchitecture();
        }
        state.furniture.push(newItem);
        state.selectedId = newItem.id;
        rebuildAllFurniture();
        saveState();
      });
    });

    // Swatches & Materials
    const swEl = document.getElementById("ed-swatches");
    swEl.innerHTML = COLOR_PRESETS.map(c =>
      `<button class="swatch-btn" data-color="${c.hex}" title="${c.name}" style="background:${c.hex}" type="button"></button>`
    ).join("");
    swEl.querySelectorAll("[data-color]").forEach(btn => {
      btn.addEventListener("click", () => updateSelectedItem({ color: btn.dataset.color }, true));
    });

    const matEl = document.getElementById("ed-materials");
    matEl.innerHTML = MATERIAL_PRESETS.map(m =>
      `<button class="mat-btn" data-mat="${m.id}" type="button">${m.name}</button>`
    ).join("");
    matEl.querySelectorAll("[data-mat]").forEach(btn => {
      btn.addEventListener("click", () => updateSelectedItem({ material: btn.dataset.mat }, true));
    });
  }

  function getSelectedItem() {
    return state.furniture.find(f => f.id === state.selectedId) || null;
  }

  function updateSelectedItem(patch, rebuildMesh = true) {
    const item = getSelectedItem();
    if (!item) return;
    Object.assign(item, patch);
    if (rebuildMesh) {
      rebuildSingleFurniture(item);
    } else {
      const g = furnGroupMap.get(item.id);
      if (g) g.position.set(item.x / 100, (item.y || 0) / 100, item.z / 100);
      if (selectionBox) selectionBox.update();
    }
    renderEditor();
    renderPlacedList();
    saveState();
  }

  function renderPlacedList() {
    document.getElementById("furn-count").textContent = state.furniture.length;
    const listEl = document.getElementById("placed-furn-list");
    if (state.furniture.length === 0) {
      listEl.innerHTML = `<div class="estimate-notice">目前無動態家具（純空屋模式）。</div>`;
      return;
    }
    listEl.innerHTML = state.furniture.map(item => {
      const room = layout.roomMap[item.roomId];
      const roomName = room ? room.name : "室內";
      const active = item.id === state.selectedId ? " active" : "";
      return `<div class="placed-item${active}" data-select-id="${item.id}">
        <div><strong>${item.name}</strong> <span class="placed-meta">(${roomName})</span></div>
        <span class="placed-meta">${item.w}×${item.d}×${item.h}cm</span>
      </div>`;
    }).join("");

    listEl.querySelectorAll("[data-select-id]").forEach(el => {
      el.addEventListener("click", () => selectFurniture(el.dataset.selectId));
    });
  }

  function renderEditor() {
    const item = getSelectedItem();
    const editor = document.getElementById("furn-editor");
    const hint = document.getElementById("furn-empty-hint");
    if (!item) {
      editor.classList.add("hidden");
      hint.classList.remove("hidden");
      return;
    }
    editor.classList.remove("hidden");
    hint.classList.add("hidden");

    const room = layout.roomMap[item.roomId];
    document.getElementById("ed-name").textContent = `${item.name}`;
    document.getElementById("ed-room-hint").textContent = `${room ? room.name : "室內"} · 可在 3D 畫布直接按住拖曳移動`;

    const setPair = (idPrefix, val) => {
      const r = document.getElementById(`${idPrefix}-range`);
      const n = document.getElementById(`${idPrefix}-num`);
      if (r) r.value = val;
      if (n && document.activeElement !== n) n.value = val;
    };
    setPair("ed-w", item.w);
    setPair("ed-d", item.d);
    setPair("ed-h", item.h);
    setPair("ed-yaw", ((item.yaw % 360) + 360) % 360);
    setPair("ed-pitch", item.pitch || 0);
    setPair("ed-roll", item.roll || 0);

    document.getElementById("ed-x-num").value = item.x;
    document.getElementById("ed-z-num").value = item.z;
    document.getElementById("ed-y-num").value = item.y || 0;
    document.getElementById("ed-y-range").value = item.y || 0;
    document.getElementById("ed-y-tag").textContent = `${item.y || 0} cm`;
    document.getElementById("ed-color-picker").value = item.color;

    document.querySelectorAll("#ed-swatches .swatch-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.color.toLowerCase() === item.color.toLowerCase());
    });
    document.querySelectorAll("#ed-materials .mat-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.mat === item.material);
    });
  }

  // Bind Editor Inputs
  function bindEditorEvents() {
    [["ed-w", "w", 15, 500], ["ed-d", "d", 10, 450], ["ed-h", "h", 10, 320]].forEach(([prefix, key, minV, maxV]) => {
      const r = document.getElementById(`${prefix}-range`);
      const n = document.getElementById(`${prefix}-num`);
      r.addEventListener("input", () => updateSelectedItem({ [key]: Number(r.value) }, true));
      n.addEventListener("change", () => updateSelectedItem({ [key]: Math.max(minV, Math.min(maxV, Number(n.value) || minV)) }, true));
    });

    document.getElementById("ed-color-picker").addEventListener("input", e => {
      updateSelectedItem({ color: e.target.value }, true);
    });

    document.querySelectorAll("[data-nudge]").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = getSelectedItem();
        if (!item) return;
        const [dx, dz] = btn.dataset.nudge.split(",").map(Number);
        updateSelectedItem({ x: item.x + dx, z: item.z + dz }, false);
      });
    });

    document.getElementById("ed-x-num").addEventListener("change", e => updateSelectedItem({ x: Number(e.target.value) || 0 }, false));
    document.getElementById("ed-z-num").addEventListener("change", e => updateSelectedItem({ z: Number(e.target.value) || 0 }, false));
    document.getElementById("ed-y-range").addEventListener("input", e => updateSelectedItem({ y: Number(e.target.value) || 0 }, false));
    document.getElementById("ed-y-num").addEventListener("change", e => updateSelectedItem({ y: Math.max(0, Math.min(280, Number(e.target.value) || 0)) }, false));

    document.querySelectorAll("[data-yaw]").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = getSelectedItem();
        if (!item) return;
        const nextYaw = (((item.yaw || 0) + Number(btn.dataset.yaw)) % 360 + 360) % 360;
        updateSelectedItem({ yaw: nextYaw }, true);
      });
    });

    [["ed-yaw", "yaw", 0, 360], ["ed-pitch", "pitch", -180, 180], ["ed-roll", "roll", -180, 180]].forEach(([prefix, key, minV, maxV]) => {
      const r = document.getElementById(`${prefix}-range`);
      const n = document.getElementById(`${prefix}-num`);
      r.addEventListener("input", () => updateSelectedItem({ [key]: Number(r.value) }, true));
      n.addEventListener("change", () => updateSelectedItem({ [key]: Math.max(minV, Math.min(maxV, Number(n.value) || 0)) }, true));
    });

    document.getElementById("btn-rot-zero").addEventListener("click", () => {
      updateSelectedItem({ yaw: 0, pitch: 0, roll: 0 }, true);
    });

    document.getElementById("btn-furn-dup").addEventListener("click", () => {
      const item = getSelectedItem();
      if (!item) return;
      const copy = { ...item, id: `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`, x: item.x + 30, z: item.z + 30 };
      state.furniture.push(copy);
      state.selectedId = copy.id;
      rebuildAllFurniture();
      saveState();
    });

    document.getElementById("btn-furn-del").addEventListener("click", () => {
      if (!state.selectedId) return;
      state.furniture = state.furniture.filter(f => f.id !== state.selectedId);
      state.selectedId = null;
      rebuildAllFurniture();
      saveState();
    });

    document.getElementById("btn-clear-furn").addEventListener("click", () => {
      state.furniture = [];
      state.selectedId = null;
      state.emptyMode = true;
      document.getElementById("chk-empty").checked = true;
      rebuildArchitecture();
      rebuildAllFurniture();
      saveState();
    });

    document.getElementById("btn-load-default-furn").addEventListener("click", () => {
      state.emptyMode = false;
      document.getElementById("chk-empty").checked = false;
      state.furniture = getDefault5FFurniture(layout);
      state.selectedId = null;
      rebuildArchitecture();
      rebuildAllFurniture();
      saveState();
    });

    document.getElementById("btn-export-json").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ dims: state.dims, furniture: state.furniture, repairNotes: state.repairNotes }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "5F_33坪_格局與家具配置.json";
      a.click();
      URL.revokeObjectURL(a.href);
    });

    const fileInput = document.getElementById("file-import-json");
    document.getElementById("btn-import-json").addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (parsed.dims) state.dims = { ...DEFAULT_DIMS, ...parsed.dims };
        if (Array.isArray(parsed.furniture)) state.furniture = parsed.furniture;
        if (Array.isArray(parsed.repairNotes)) state.repairNotes = parsed.repairNotes;
        state.selectedId = null;
        state.selectedNoteId = null;
        state.emptyMode = false;
        document.getElementById("chk-empty").checked = false;
        rebuildArchitecture();
        rebuildAllFurniture();
        renderNotesList();
        renderNoteEditor();
        saveState();
      } catch (_) {}
      fileInput.value = "";
    });
  }

  // 3D Raycasting & Floor-Plane Dragging (5cm grid snap)
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPt = new THREE.Vector3();
  const dragOffset = new THREE.Vector3();
  let isDraggingFurn = false;
  let downPos = { x: 0, y: 0 };

  function updateNDC(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  const DEFAULT_STATUS_TEXT = "點選家具可拖曳移動・左鍵旋轉・滾輪縮放・右鍵平移";
  const NOTE_TYPE_COLORS = { leak: "#DC2626", ac: "#0284C7", work: "#D97706", other: "#059669" };
  const floorPickPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function switchTab(tabName) {
    document.querySelectorAll(".tab-btn").forEach(b => {
      const on = b.dataset.tab === tabName;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".tab-pane").forEach(p => p.classList.toggle("active", p.dataset.pane === tabName));
  }

  function setNotePickMode(mode) {
    state.notePickMode = mode;
    const placing = Boolean(mode);
    container.classList.toggle("placing-note", placing);
    const hintEl = document.getElementById("note-pick-hint");
    const pickBtn = document.getElementById("btn-note-pick-pos");
    const repoBtn = document.getElementById("btn-note-reposition");
    const pill = document.getElementById("drag-status-pill");
    if (hintEl) hintEl.classList.toggle("hidden", mode !== "add");
    if (pickBtn) pickBtn.textContent = mode === "add" ? "✕ 取消點選圖面" : "📍 點選圖面放置";
    if (repoBtn) repoBtn.textContent = mode === "move" ? "✕ 取消重選" : "📍 重新點選位置";
    if (pill) {
      if (mode === "add") pill.textContent = "請點擊 3D／2D 圖面上的位置來新增修繕註記";
      else if (mode === "move") pill.textContent = "請點擊 3D／2D 圖面上的新位置來移動修繕註記";
      else pill.textContent = DEFAULT_STATUS_TEXT;
    }
    if (placing && window.innerWidth <= 960) {
      sidebar.classList.add("collapsed");
      setTimeout(onResize, 300);
    }
  }

  function findRoomNameAt(xCm, zCm) {
    const xm = xCm / 100, zm = zCm / 100;
    const r = layout.rooms.find(rm => xm >= rm.x1 && xm <= rm.x2 && zm >= rm.z1 && zm <= rm.z2);
    return r ? r.name : "室內";
  }

  function selectNote(id, openTab = false) {
    state.selectedNoteId = id;
    if (openTab) {
      switchTab("notes");
      if (window.innerWidth <= 960 && sidebar.classList.contains("collapsed")) {
        sidebar.classList.remove("collapsed");
        setTimeout(onResize, 300);
      }
    }
    rebuildLabels();
    renderNotesList();
    renderNoteEditor();
  }

  function addRepairNote(xCm, zCm) {
    const inp = document.getElementById("note-text-input");
    const rawText = (inp ? inp.value : "").trim();
    const text = rawText || "待修繕項目";
    const note = {
      id: `n_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      text,
      type: state.newNoteType || "leak",
      x: Math.round(xCm / 5) * 5,
      z: Math.round(zCm / 5) * 5
    };
    state.repairNotes.push(note);
    state.selectedNoteId = note.id;
    if (!state.showReno) {
      state.showReno = true;
      document.getElementById("chk-reno").checked = true;
    }
    if (inp) inp.value = "";
    rebuildLabels();
    renderNotesList();
    renderNoteEditor();
    saveState();
  }

  function renderNotesList() {
    const countEl = document.getElementById("note-count");
    const listEl = document.getElementById("repair-notes-list");
    if (!listEl) return;
    if (countEl) countEl.textContent = state.repairNotes.length;
    if (state.repairNotes.length === 0) {
      listEl.innerHTML = `<div class="estimate-notice">目前尚無修繕註記。請在上方輸入修繕內容，再點「📍 點選圖面放置」或「＋ 加到所選房間」。</div>`;
      return;
    }
    listEl.innerHTML = state.repairNotes.map(n => {
      const color = NOTE_TYPE_COLORS[n.type] || "#DC2626";
      const active = n.id === state.selectedNoteId ? " active" : "";
      const roomName = findRoomNameAt(n.x, n.z);
      const safeText = n.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      return `<div class="placed-item${active}" data-note-select="${n.id}">
        <div style="display:flex;align-items:center;min-width:0;gap:4px;">
          <i class="note-dot" style="background:${color}"></i>
          <strong style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${safeText}</strong>
          <span class="placed-meta">(${roomName})</span>
        </div>
        <button class="mini-btn danger" data-note-quick-del="${n.id}" type="button" title="刪除">✕</button>
      </div>`;
    }).join("");

    listEl.querySelectorAll("[data-note-select]").forEach(el => {
      el.addEventListener("click", () => selectNote(el.dataset.noteSelect, false));
    });
    listEl.querySelectorAll("[data-note-quick-del]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const delId = btn.dataset.noteQuickDel;
        state.repairNotes = state.repairNotes.filter(n => n.id !== delId);
        if (state.selectedNoteId === delId) state.selectedNoteId = null;
        if (state.notePickMode === "move" && !state.selectedNoteId) setNotePickMode(null);
        rebuildLabels();
        renderNotesList();
        renderNoteEditor();
        saveState();
      });
    });
  }

  function renderNoteEditor() {
    const editor = document.getElementById("note-editor");
    if (!editor) return;
    const note = state.repairNotes.find(n => n.id === state.selectedNoteId) || null;
    if (!note) {
      editor.classList.add("hidden");
      return;
    }
    editor.classList.remove("hidden");
    const txtInp = document.getElementById("note-ed-text");
    if (txtInp && document.activeElement !== txtInp) txtInp.value = note.text;
    document.querySelectorAll("[data-ed-note-type]").forEach(b => {
      b.classList.toggle("active", b.dataset.edNoteType === note.type);
    });
  }

  function initNotesUI() {
    const sel = document.getElementById("note-room-select");
    if (!sel) return;
    const preferredOrder = ["living", "kitchen", "master", "study", "bed2", "bath_guest", "bath_master", "stair5", "balcony"];
    sel.innerHTML = preferredOrder.map(id => {
      const r = layout.roomMap[id];
      return `<option value="${id}">${r.name}</option>`;
    }).join("");

    document.querySelectorAll("[data-note-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.newNoteType = btn.dataset.noteType;
        document.querySelectorAll("[data-note-type]").forEach(b => b.classList.toggle("active", b === btn));
      });
    });

    document.getElementById("btn-note-pick-pos").addEventListener("click", () => {
      setNotePickMode(state.notePickMode === "add" ? null : "add");
    });

    const addToSelectedRoom = () => {
      setNotePickMode(null);
      const room = layout.roomMap[sel.value] || layout.roomMap.living;
      let px = Math.round(((room.x1 + room.x2) / 2) * 100 / 5) * 5;
      let pz = Math.round(((room.z1 + room.z2) / 2) * 100 / 5) * 5;
      for (let step = 0; step < 8; step++) {
        const clash = state.repairNotes.some(n => Math.abs(n.x - px) < 40 && Math.abs(n.z - pz) < 40);
        if (!clash) break;
        px += ((step % 3) - 1) * 55;
        pz += (Math.floor(step / 3) - 1) * 55;
      }
      addRepairNote(px, pz);
    };

    document.getElementById("btn-note-add-room").addEventListener("click", addToSelectedRoom);
    document.getElementById("note-text-input").addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        addToSelectedRoom();
      }
    });

    document.getElementById("note-ed-text").addEventListener("input", e => {
      const note = state.repairNotes.find(n => n.id === state.selectedNoteId);
      if (!note) return;
      note.text = e.target.value.trim() || "待修繕項目";
      rebuildLabels();
      renderNotesList();
      saveState();
    });

    document.querySelectorAll("[data-ed-note-type]").forEach(btn => {
      btn.addEventListener("click", () => {
        const note = state.repairNotes.find(n => n.id === state.selectedNoteId);
        if (!note) return;
        note.type = btn.dataset.edNoteType;
        rebuildLabels();
        renderNotesList();
        renderNoteEditor();
        saveState();
      });
    });

    document.getElementById("btn-note-reposition").addEventListener("click", () => {
      if (!state.selectedNoteId) return;
      setNotePickMode(state.notePickMode === "move" ? null : "move");
    });

    document.querySelectorAll("[data-note-nudge]").forEach(btn => {
      btn.addEventListener("click", () => {
        const note = state.repairNotes.find(n => n.id === state.selectedNoteId);
        if (!note) return;
        const [dx, dz] = btn.dataset.noteNudge.split(",").map(Number);
        note.x = Math.max(-40, Math.min(layout.totalW + 40, note.x + dx));
        note.z = Math.max(-layout.dims.balconyD - 10, Math.min(layout.totalD + 40, note.z + dz));
        rebuildLabels();
        renderNotesList();
        saveState();
      });
    });

    document.getElementById("btn-note-del").addEventListener("click", () => {
      if (!state.selectedNoteId) return;
      state.repairNotes = state.repairNotes.filter(n => n.id !== state.selectedNoteId);
      state.selectedNoteId = null;
      setNotePickMode(null);
      rebuildLabels();
      renderNotesList();
      renderNoteEditor();
      saveState();
    });

    document.getElementById("btn-clear-notes").addEventListener("click", () => {
      state.repairNotes = [];
      state.selectedNoteId = null;
      setNotePickMode(null);
      rebuildLabels();
      renderNotesList();
      renderNoteEditor();
      saveState();
    });

    renderNotesList();
    renderNoteEditor();
  }

  renderer.domElement.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    downPos = { x: e.clientX, y: e.clientY };
    if (state.notePickMode || state.emptyMode) return;
    updateNDC(e);
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(dynamicFurnGroup.children, true);
    if (hits.length > 0) {
      const fid = hits[0].object.userData.furnitureId;
      const item = state.furniture.find(f => f.id === fid);
      if (item) {
        selectFurniture(fid);
        dragPlane.constant = -(item.y || 0) / 100;
        if (raycaster.ray.intersectPlane(dragPlane, hitPt)) {
          dragOffset.set(item.x / 100 - hitPt.x, 0, item.z / 100 - hitPt.z);
        } else {
          dragOffset.set(0, 0, 0);
        }
        isDraggingFurn = true;
        controls.enabled = false;
        document.getElementById("drag-status-pill").textContent = `正在拖曳「${item.name}」（5cm 格線吸附）`;
      }
    }
  });

  window.addEventListener("pointermove", e => {
    if (!isDraggingFurn) return;
    const item = getSelectedItem();
    if (!item) return;
    updateNDC(e);
    raycaster.setFromCamera(pointerNDC, camera);
    if (raycaster.ray.intersectPlane(dragPlane, hitPt)) {
      const rawXcm = (hitPt.x + dragOffset.x) * 100;
      const rawZcm = (hitPt.z + dragOffset.z) * 100;
      const snapX = Math.max(-40, Math.min(layout.totalW + 40, Math.round(rawXcm / 5) * 5));
      const snapZ = Math.max(-layout.dims.balconyD - 10, Math.min(layout.totalD + 40, Math.round(rawZcm / 5) * 5));
      item.x = snapX;
      item.z = snapZ;
      const g = furnGroupMap.get(item.id);
      if (g) g.position.set(snapX / 100, (item.y || 0) / 100, snapZ / 100);
      if (selectionBox) selectionBox.update();
      document.getElementById("ed-x-num").value = snapX;
      document.getElementById("ed-z-num").value = snapZ;
    }
  });

  window.addEventListener("pointerup", e => {
    if (isDraggingFurn) {
      isDraggingFurn = false;
      controls.enabled = true;
      document.getElementById("drag-status-pill").textContent = DEFAULT_STATUS_TEXT;
      saveState();
      return;
    }
    if (e.target === renderer.domElement && Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) < 6) {
      updateNDC(e);
      raycaster.setFromCamera(pointerNDC, camera);
      if (state.notePickMode) {
        if (raycaster.ray.intersectPlane(floorPickPlane, hitPt)) {
          const snapX = Math.max(-40, Math.min(layout.totalW + 40, Math.round((hitPt.x * 100) / 5) * 5));
          const snapZ = Math.max(-layout.dims.balconyD - 10, Math.min(layout.totalD + 40, Math.round((hitPt.z * 100) / 5) * 5));
          if (state.notePickMode === "add") {
            addRepairNote(snapX, snapZ);
          } else if (state.notePickMode === "move") {
            const note = state.repairNotes.find(n => n.id === state.selectedNoteId);
            if (note) {
              note.x = snapX;
              note.z = snapZ;
              rebuildLabels();
              renderNotesList();
              saveState();
            }
          }
          setNotePickMode(null);
        }
        return;
      }
      const hits = raycaster.intersectObjects(dynamicFurnGroup.children, true);
      if (hits.length === 0 && state.selectedId) {
        selectFurniture(null);
      }
    }
  });

  // Tab & Plan Event Bindings
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.querySelectorAll("[data-dim]").forEach(inp => {
    const applyDim = () => {
      state.dims[inp.dataset.dim] = Number(inp.value) || DEFAULT_DIMS[inp.dataset.dim];
      rebuildArchitecture();
      saveState();
    };
    inp.addEventListener("input", applyDim);
    inp.addEventListener("change", applyDim);
  });

  document.getElementById("btn-reset-dims").addEventListener("click", () => {
    state.dims = { ...DEFAULT_DIMS };
    rebuildArchitecture();
    saveState();
  });

  document.querySelectorAll(".cam-btn").forEach(btn => {
    btn.addEventListener("click", () => setCameraPreset(btn.dataset.cam));
  });

  document.querySelectorAll("[data-wall]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.wallMode = btn.dataset.wall;
      document.querySelectorAll("[data-wall]").forEach(b => b.classList.toggle("active", b === btn));
      rebuildArchitecture();
      saveState();
    });
  });

  document.querySelectorAll("[data-opt-window]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.optWindow = btn.dataset.optWindow;
      document.querySelectorAll("[data-opt-window]").forEach(b => b.classList.toggle("active", b === btn));
      rebuildArchitecture();
      saveState();
    });
  });

  document.querySelectorAll("[data-opt-entry]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.optEntry = btn.dataset.optEntry;
      document.querySelectorAll("[data-opt-entry]").forEach(b => b.classList.toggle("active", b === btn));
      rebuildArchitecture();
      saveState();
    });
  });

  document.querySelectorAll("[data-opt-bath]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.optBath = btn.dataset.optBath;
      document.querySelectorAll("[data-opt-bath]").forEach(b => b.classList.toggle("active", b === btn));
      rebuildArchitecture();
      saveState();
    });
  });

  document.getElementById("chk-labels").addEventListener("change", e => {
    state.showLabels = e.target.checked;
    rebuildLabels();
    saveState();
  });
  document.getElementById("chk-reno").addEventListener("change", e => {
    state.showReno = e.target.checked;
    rebuildLabels();
    saveState();
  });
  document.getElementById("chk-empty").addEventListener("change", e => {
    state.emptyMode = e.target.checked;
    rebuildArchitecture();
    rebuildAllFurniture();
    saveState();
  });

  // Restore checkbox & toggle states on boot
  document.getElementById("chk-labels").checked = state.showLabels;
  document.getElementById("chk-reno").checked = state.showReno;
  document.getElementById("chk-empty").checked = state.emptyMode;
  document.querySelectorAll("[data-wall]").forEach(b => b.classList.toggle("active", b.dataset.wall === state.wallMode));
  document.querySelectorAll("[data-opt-window]").forEach(b => b.classList.toggle("active", b.dataset.optWindow === state.optWindow));
  document.querySelectorAll("[data-opt-entry]").forEach(b => b.classList.toggle("active", b.dataset.optEntry === state.optEntry));
  document.querySelectorAll("[data-opt-bath]").forEach(b => b.classList.toggle("active", b.dataset.optBath === state.optBath));

  // Sidebar Responsive Toggle
  const sidebar = document.getElementById("sidebar");
  const toggleSidebar = force => {
    const next = typeof force === "boolean" ? force : !sidebar.classList.contains("collapsed");
    sidebar.classList.toggle("collapsed", next);
    setTimeout(onResize, 300);
  };
  if (window.innerWidth <= 960) sidebar.classList.add("collapsed");
  document.getElementById("btn-toggle-sidebar").addEventListener("click", () => toggleSidebar());
  document.getElementById("btn-close-sidebar").addEventListener("click", () => toggleSidebar(true));
  document.getElementById("mobile-backdrop").addEventListener("click", () => toggleSidebar(true));
  document.getElementById("btn-reset-view").addEventListener("click", () => setCameraPreset("iso"));

  function onResize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", onResize);

  // Boot
  initFurnitureUI();
  initNotesUI();
  bindEditorEvents();
  rebuildArchitecture();
  rebuildAllFurniture();
  setCameraPreset("iso");

  let lastTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt / camAnim.dur);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, ease);
      controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, ease);
      if (camAnim.t >= 1) camAnim = null;
    }

    controls.update();
    renderer.render(scene, camera);
    updateProjectedLabels();
  }
  requestAnimationFrame(animate);
})();
