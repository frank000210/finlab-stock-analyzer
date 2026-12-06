// Architectural Soft-Daylight 3D Isometric Agent Studio (Three.js PBR + State-Driven Movement)
import * as THREE from './three.module.min.js';
import { createStudioEnvMap, paintMainBoard } from './diorama-textures.js';
import { buildDioramaScene } from './diorama-scene.js';
import {
  WORK_SLOTS, IDLE_SLOTS, DOG_IDLE_SLOT, REVIEW_SLOTS, BLOCKED_SLOTS,
  createAgentMesh, computeWaypoints, stepActorMotion, getSimStatus
} from './diorama-actors.js';

function clamp(v, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const DEFAULT_ORBIT = { tx: 0.4, ty: 2.1, tz: 0.2, theta: -0.04, phi: 1.09, dist: 38.5 };
const HIDDEN_3D_AGENTS = new Set(['finlab-risk-agent']);
const TOUR_SEG_SEC = 3.8;
const TOUR_STOPS = [
  { tx: -9.5, ty: 2.0, tz: 1.0,  theta:  0.32, phi: 1.12, dist: 19.5 },
  { tx: -0.4, ty: 2.4, tz: 0.8,  theta:  0.00, phi: 1.10, dist: 21.0 },
  { tx: 10.6, ty: 2.8, tz: -2.6, theta: -0.36, phi: 1.08, dist: 18.5 },
  { tx: 0.4,  ty: 2.1, tz: 0.2,  theta: -0.04, phi: 1.09, dist: 38.5 }
];

export function createSplineStudio3D(canvasEl, overlayEl, callbacks) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    return { ok: false, error: e };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.5, 180);

  let envTexLight = createStudioEnvMap(renderer, true);
  let envTexDark = null;
  scene.environment = envTexLight;

  // Soft-Daylight Studio Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0xf2f7ff, 0xdfc7a4, 0.62);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff8ed, 1.28);
  keyLight.position.set(-14, 24, 16);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -22; keyLight.shadow.camera.right = 22;
  keyLight.shadow.camera.top = 18; keyLight.shadow.camera.bottom = -18;
  keyLight.shadow.camera.near = 2; keyLight.shadow.camera.far = 70;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.03;
  keyLight.shadow.radius = 3.2;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdcebff, 0.52);
  fillLight.position.set(16, 14, 12);
  scene.add(fillLight);

  const wallLightL = new THREE.PointLight(0xfff1dc, 0.48, 15);
  wallLightL.position.set(-2.5, 5.8, -5.2);
  const wallLightR = new THREE.PointLight(0xfff1dc, 0.48, 15);
  wallLightR.position.set(1.7, 5.8, -5.2);
  const ctrlLight = new THREE.PointLight(0xeef6ff, 0.45, 16);
  ctrlLight.position.set(10.8, 5.2, -3.2);
  scene.add(wallLightL, wallLightR, ctrlLight);

  // Build Architectural Isometric Diorama Shell
  const diorama = buildDioramaScene(scene);

  // State & Actors
  let stateData = null;
  let selectedAgentId = null;
  let paused = false;
  let destroyed = false;
  let rafId = null;
  let simMode = false;
  let simStartMs = 0;
  let demo = null;
  let tour = null;
  let buildStartMs = performance.now();
  let lastMs = performance.now();
  let lastBoardKey = '';
  let currentTheme = 'light';

  const actors = {};
  const actorsGroup = new THREE.Group();
  scene.add(actorsGroup);
  const hitMeshes = [];
  const overlayNodes = {};

  // Orbit Camera State
  const camCur = Object.assign({}, DEFAULT_ORBIT);
  const camDst = Object.assign({}, DEFAULT_ORBIT);
  const drag = { active: false, button: 0, sx: 0, sy: 0, moved: false };

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const projVec = new THREE.Vector3();

  function onPointerDown(e) {
    drag.active = true; drag.button = e.button;
    drag.sx = e.clientX; drag.sy = e.clientY; drag.moved = false;
    if (tour) {
      tour = null;
      if (callbacks && callbacks.onTourState) callbacks.onTourState(false);
    }
    try { canvasEl.setPointerCapture(e.pointerId); } catch (_) {}
  }
  function onPointerMove(e) {
    if (!drag.active) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    drag.sx = e.clientX; drag.sy = e.clientY;
    if (drag.button === 2 || e.shiftKey) {
      const pan = camDst.dist * 0.0012;
      camDst.tx = clamp(camDst.tx - dx * pan, -12, 12);
      camDst.tz = clamp(camDst.tz - dy * pan, -8, 8);
    } else {
      camDst.theta -= dx * 0.0065;
      camDst.phi = clamp(camDst.phi - dy * 0.0055, 0.36, 1.38);
    }
  }
  function onPointerUp(e) {
    if (!drag.active) return;
    const wasClick = !drag.moved && drag.button === 0;
    drag.active = false;
    if (wasClick) {
      const rect = canvasEl.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      const hitId = hits.length ? hits[0].object.userData.agentId : null;
      if (callbacks && callbacks.onSelectAgent) callbacks.onSelectAgent(hitId);
    }
  }
  function onWheel(e) {
    e.preventDefault();
    camDst.dist = clamp(camDst.dist + e.deltaY * 0.022, 7.5, 48);
  }
  function onContextMenu(e) { e.preventDefault(); }

  canvasEl.addEventListener('pointerdown', onPointerDown);
  canvasEl.addEventListener('pointermove', onPointerMove);
  canvasEl.addEventListener('pointerup', onPointerUp);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });
  canvasEl.addEventListener('contextmenu', onContextMenu);

  function resolveAgentStatus(agent, tasks, nowMs) {
    // Foreman stays seated at the elevated control-room command chair permanently
    if (agent.id === 'foreman') return 'done';
    if (demo && demo.agentId === agent.id) {
      const sec = ((nowMs - demo.startMs) * 0.001) % 22;
      if (sec < 4.5) {
        if (callbacks && callbacks.onDemoState) callbacks.onDemoState(true, '① 待命準備區：' + agent.name + ' 於窗邊整理待命');
        return 'idle';
      }
      if (sec < 12.0) {
        if (callbacks && callbacks.onDemoState) callbacks.onDemoState(true, '② 實作協作區：' + agent.name + ' 走至工作桌就座開發');
        return 'working';
      }
      if (sec < 17.5) {
        if (callbacks && callbacks.onDemoState) callbacks.onDemoState(true, '③ 總控管理室：' + agent.name + ' 登上階梯進玻璃室驗收匯報');
        return 'done';
      }
      if (callbacks && callbacks.onDemoState) callbacks.onDemoState(true, '④ 結案返位：' + agent.name + ' 返回待命準備區');
      return 'idle';
    }
    if (simMode) {
      const phase = Math.floor(((nowMs - simStartMs) * 0.001) / 7.0);
      return getSimStatus(agent.id, phase);
    }
    const mine = tasks.filter((t) => t.agentId === agent.id);
    if (agent.status === 'blocked' || agent.status === 'error' || mine.some((t) => t.status === 'blocked')) return 'blocked';
    if (agent.status === 'working' || mine.some((t) => t.status === 'in_progress')) return 'working';
    if (agent.id === 'foreman' || agent.status === 'done') return 'done';
    return 'idle';
  }

  function ensureActors(agents) {
    agents.forEach((a, idx) => {
      if (actors[a.id]) return;
      const mesh = createAgentMesh(a);
      actorsGroup.add(mesh.group);
      hitMeshes.push(mesh.hitMesh);
      const initSlot = a.id === 'foreman'
        ? REVIEW_SLOTS[0]
        : (a.id === 'intern-agent' ? DOG_IDLE_SLOT : IDLE_SLOTS[idx % IDLE_SLOTS.length]);
      actors[a.id] = {
        id: a.id,
        mesh,
        x: initSlot.x, y: initSlot.y, z: initSlot.z,
        rotY: initSlot.rotY,
        target: initSlot,
        targetKey: '',
        waypoints: [],
        walkPhase: idx * 1.1,
        seed: idx * 1.37
      };
      mesh.group.position.set(initSlot.x, initSlot.y, initSlot.z);

      // Nameplate overlay node
      const np = document.createElement('button');
      np.type = 'button';
      np.className = 'sp-nameplate diorama-pill';
      np.innerHTML = '<span class="np-dot"></span><span class="np-name">' + escHtml(a.name) + '</span>';
      np.addEventListener('click', () => {
        if (callbacks && callbacks.onSelectAgent) callbacks.onSelectAgent(a.id);
      });
      overlayEl.appendChild(np);
      overlayNodes[a.id] = np;
    });
  }

  function assignSlotsAndStep(agents, tasks, nowMs, dtSec, t) {
    let wIdx = 0, iIdx = 0, rIdx = 0, bIdx = 0;
    let workingCount = 0, idleCount = 0, doneCount = 0, blockedCount = 0;
    const activeLaptops = new Set();

    agents.forEach((a) => {
      const st = resolveAgentStatus(a, tasks, nowMs);
      let slot;
      if (st === 'blocked') {
        slot = BLOCKED_SLOTS[bIdx++ % BLOCKED_SLOTS.length];
        blockedCount++;
      } else if (st === 'working') {
        slot = a.id === 'foreman' ? WORK_SLOTS[WORK_SLOTS.length - 1] : WORK_SLOTS[wIdx++ % (WORK_SLOTS.length - 1)];
        workingCount++;
      } else if (st === 'done') {
        slot = a.id === 'foreman' ? REVIEW_SLOTS[0] : REVIEW_SLOTS[1 + (rIdx++ % (REVIEW_SLOTS.length - 1))];
        doneCount++;
      } else {
        slot = a.id === 'intern-agent' ? DOG_IDLE_SLOT : IDLE_SLOTS[iIdx++ % IDLE_SLOTS.length];
        idleCount++;
      }

      const actor = actors[a.id];
      const key = st + ':' + slot.x + ':' + slot.z;
      if (actor.targetKey !== key) {
        actor.targetKey = key;
        actor.target = slot;
        actor.waypoints = computeWaypoints({ x: actor.x, y: actor.y, z: actor.z }, slot);
      }
      actor.liveStatus = st;
      stepActorMotion(actor, dtSec, t);

      actor.mesh.ring.visible = selectedAgentId === a.id;
      actor.mesh.blockedCue.visible = st === 'blocked';
      if (st === 'blocked') {
        actor.mesh.blockedCue.rotation.y = t * 2.4;
        actor.mesh.blockedCue.position.y = (actor.mesh.isDog ? 2.4 : 3.75) + Math.sin(t * 4.5) * 0.14;
      }
      if (actor.waypoints.length === 0 && slot.laptopIdx != null && (st === 'working' || st === 'done' || st === 'idle')) {
        if (st === 'working' || st === 'done') activeLaptops.add(slot.laptopIdx);
      }
    });

    // Update laptop screen glow
    diorama.laptopScreens.forEach((ls, idx) => {
      const lit = activeLaptops.has(idx);
      ls.mat.emissiveIntensity = lit ? 0.92 : 0.12;
      ls.mat.color.setHex(lit ? 0xe0f2fe : 0x94a3b8);
    });

    // Update Live Wall Sprint Board when stats change
    const doneTasks = tasks.filter((tk) => tk.status === 'done').length;
    const rev = (stateData && stateData.meta && stateData.meta.revision) || 0;
    const sprintLabel = (stateData && stateData.sprint && stateData.sprint.rangeLabel) || 'S-Active';
    const bKey = [workingCount, idleCount, doneCount, blockedCount, doneTasks, tasks.length, rev, simMode].join('|');
    if (bKey !== lastBoardKey) {
      lastBoardKey = bKey;
      paintMainBoard(diorama.mainBoard, {
        working: workingCount, idle: idleCount, done: doneCount, blocked: blockedCount,
        total: agents.length, doneTasks, totalTasks: tasks.length, revision: rev, sprintLabel, simMode
      });
    }
  }

  function syncOverlay(agents, w, h) {
    agents.forEach((a) => {
      const actor = actors[a.id];
      const np = overlayNodes[a.id];
      if (!actor || !np) return;
      const isSeated = (actor.target.pose === 'sit' || actor.target.pose === 'sit_idle') && actor.waypoints.length === 0;
      const headH = actor.mesh.isDog ? 2.25 : (isSeated ? 3.02 : 3.38);
      projVec.set(actor.x, actor.y + headH, actor.z).project(camera);
      if (projVec.z > 1) { np.style.display = 'none'; return; }
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      np.style.display = 'inline-flex';
      np.style.transform = `translate(-50%, -100%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      np.className = 'sp-nameplate diorama-pill status-' + (actor.liveStatus || 'idle') + (selectedAgentId === a.id ? ' selected' : '');
    });
  }

  let lastW = 0;
  let lastH = 0;

  function syncSize(forceRender) {
    if (destroyed) return;
    const rect = canvasEl.getBoundingClientRect();
    const w = Math.max(1, Math.round(canvasEl.clientWidth || rect.width || 1024));
    const h = Math.max(1, Math.round(canvasEl.clientHeight || rect.height || 540));
    if (w !== lastW || h !== lastH || forceRender) {
      lastW = w;
      lastH = h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (forceRender && !paused) {
        renderer.render(scene, camera);
        const agents = ((stateData && stateData.agents) || []).filter((a) => !HIDDEN_3D_AGENTS.has(a.id));
        syncOverlay(agents, w, h);
      }
    }
    return { w, h };
  }

  function onViewportChange() {
    syncSize(true);
    requestAnimationFrame(() => syncSize(true));
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      syncSize(true);
    });
    resizeObserver.observe(canvasEl);
    if (canvasEl.parentElement) resizeObserver.observe(canvasEl.parentElement);
  }
  window.addEventListener('resize', onViewportChange);
  document.addEventListener('fullscreenchange', onViewportChange);
  document.addEventListener('webkitfullscreenchange', onViewportChange);

  function renderFrame(nowMs) {
    if (destroyed) return;
    rafId = requestAnimationFrame(renderFrame);
    if (paused || document.hidden) { lastMs = nowMs; return; }

    const dtSec = clamp((nowMs - lastMs) * 0.001, 0.004, 0.06);
    lastMs = nowMs;
    const t = nowMs * 0.001;

    const { w, h } = syncSize(false) || { w: lastW || 1024, h: lastH || 540 };

    // Smooth entrance drop on replayBuild
    const buildProg = clamp((nowMs - buildStartMs) / 700, 0, 1);
    const ease = 1 - Math.pow(1 - buildProg, 3);
    diorama.root.position.y = (1 - ease) * -2.2;
    diorama.root.scale.setScalar(0.92 + 0.08 * ease);

    // Wall Clock real time
    const now = new Date();
    diorama.clockHands.minHand.rotation.z = -(now.getMinutes() / 60) * Math.PI * 2;
    diorama.clockHands.hourHand.rotation.z = -((now.getHours() % 12 + now.getMinutes() / 60) / 12) * Math.PI * 2;

    const agents = ((stateData && stateData.agents) || []).filter((a) => !HIDDEN_3D_AGENTS.has(a.id));
    const tasks = (stateData && stateData.tasks) || [];
    ensureActors(agents);
    assignSlotsAndStep(agents, tasks, nowMs, dtSec, t);

    // Camera Tour or Selected Focus
    if (tour) {
      const elapsed = (nowMs - tour.startMs) * 0.001;
      const idx = Math.floor(elapsed / TOUR_SEG_SEC);
      if (idx >= TOUR_STOPS.length) {
        tour = null;
        Object.assign(camDst, DEFAULT_ORBIT);
        if (callbacks && callbacks.onTourState) callbacks.onTourState(false);
      } else {
        const st = TOUR_STOPS[idx];
        Object.assign(camDst, st);
      }
    } else if (selectedAgentId && actors[selectedAgentId]) {
      camDst.tx = lerp(camDst.tx, actors[selectedAgentId].x, 0.1);
      camDst.tz = lerp(camDst.tz, actors[selectedAgentId].z, 0.1);
    }

    camCur.tx = lerp(camCur.tx, camDst.tx, 0.12);
    camCur.ty = lerp(camCur.ty, camDst.ty, 0.12);
    camCur.tz = lerp(camCur.tz, camDst.tz, 0.12);
    camCur.theta = lerp(camCur.theta, camDst.theta, 0.12);
    camCur.phi = lerp(camCur.phi, camDst.phi, 0.12);
    camCur.dist = lerp(camCur.dist, camDst.dist, 0.12);

    camera.position.set(
      camCur.tx + camCur.dist * Math.sin(camCur.phi) * Math.sin(camCur.theta),
      camCur.ty + camCur.dist * Math.cos(camCur.phi),
      camCur.tz + camCur.dist * Math.sin(camCur.phi) * Math.cos(camCur.theta)
    );
    camera.lookAt(camCur.tx, camCur.ty, camCur.tz);

    renderer.render(scene, camera);
    syncOverlay(agents, w, h);
  }

  rafId = requestAnimationFrame(renderFrame);

  return {
    ok: true,
    updateData(nextData, nextSelectedId) {
      stateData = nextData;
      selectedAgentId = nextSelectedId || null;
      if (selectedAgentId && actors[selectedAgentId]) {
        camDst.dist = clamp(camDst.dist, 12, 22);
      }
    },
    focusCamera(opts) {
      if (!opts) return;
      if (opts.agentId && actors[opts.agentId]) {
        const a = actors[opts.agentId];
        camDst.tx = a.x; camDst.ty = a.y + (a.mesh.isDog ? 1.1 : 1.75); camDst.tz = a.z;
      }
      if (opts.tx != null) camDst.tx = opts.tx;
      if (opts.ty != null) camDst.ty = opts.ty;
      if (opts.tz != null) camDst.tz = opts.tz;
      if (opts.theta != null) camDst.theta = opts.theta;
      if (opts.phi != null) camDst.phi = opts.phi;
      if (opts.dist != null) camDst.dist = opts.dist;
      if (opts.instant) Object.assign(camCur, camDst);
    },
    setTheme(theme) {
      currentTheme = theme === 'dark' ? 'dark' : 'light';
      const isLight = currentTheme === 'light';
      if (!isLight && !envTexDark) envTexDark = createStudioEnvMap(renderer, false);
      scene.environment = isLight ? envTexLight : envTexDark;
      hemiLight.color.setHex(isLight ? 0xf2f7ff : 0x94a3b8);
      hemiLight.groundColor.setHex(isLight ? 0xdfc7a4 : 0x1e293b);
      hemiLight.intensity = isLight ? 0.62 : 0.55;
      keyLight.intensity = isLight ? 1.28 : 0.95;
      fillLight.intensity = isLight ? 0.52 : 0.35;
      wallLightL.intensity = isLight ? 0.48 : 1.2;
      wallLightR.intensity = isLight ? 0.48 : 1.2;
      diorama.themeMaterials.wallMat.color.setHex(isLight ? 0xf7f9fc : 0x334155);
      diorama.themeMaterials.slabMat.color.setHex(isLight ? 0xf9fbfe : 0x263142);
      diorama.themeMaterials.whiteCabMat.color.setHex(isLight ? 0xf3f6fa : 0x3f4c60);
    },
    resetView() { Object.assign(camDst, DEFAULT_ORBIT); },
    replayBuild() { buildStartMs = performance.now(); },
    setActiveOnly() {},
    setPaused(flag) { paused = !!flag; },
    toggleTour() {
      if (tour) {
        tour = null; Object.assign(camDst, DEFAULT_ORBIT);
        if (callbacks && callbacks.onTourState) callbacks.onTourState(false);
        return false;
      }
      tour = { startMs: performance.now() };
      if (callbacks && callbacks.onTourState) callbacks.onTourState(true);
      return true;
    },
    getTourDurationSec() { return TOUR_STOPS.length * TOUR_SEG_SEC; },
    toggleLifecycleDemo() {
      if (demo) {
        demo = null;
        if (callbacks && callbacks.onDemoState) callbacks.onDemoState(false, '');
        return false;
      }
      simMode = false;
      const targetId = (selectedAgentId && selectedAgentId !== 'foreman') ? selectedAgentId : 'portal-agent';
      demo = { agentId: targetId, startMs: performance.now() };
      return true;
    },
    toggleSimMode() {
      simMode = !simMode;
      if (simMode) {
        demo = null;
        simStartMs = performance.now();
        if (callbacks && callbacks.onDemoState) callbacks.onDemoState(false, '');
      }
      if (callbacks && callbacks.onSimState) callbacks.onSimState(simMode);
      return simMode;
    },
    resize() {
      syncSize(true);
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', onViewportChange);
      document.removeEventListener('fullscreenchange', onViewportChange);
      document.removeEventListener('webkitfullscreenchange', onViewportChange);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      canvasEl.removeEventListener('pointermove', onPointerMove);
      canvasEl.removeEventListener('pointerup', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('contextmenu', onContextMenu);
      renderer.dispose();
    }
  };
}
