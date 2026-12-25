// V3 Full-Viewport Three.js Office Engine (11 Team Actors + Camera Fly-To + Pins)
import * as THREE from './three.module.min.js';
import { createAgentMesh, stepActorMotion } from './diorama-actors.js';
import { buildOfficeV3Scene, ROOM_PRESETS, ROOM_PINS, AGENT_ZONES, REVIEW_SLOTS } from './office3d-v3-scene.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function createOffice3DV3(canvasEl, overlayEl, callbacks) {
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
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef0fa);
  const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.5, 160);

  // Bright modern architectural lighting
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.92));
  const key = new THREE.DirectionalLight(0xfffcf5, 1.32);
  key.position.set(-14, 26, 18);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -20; key.shadow.camera.right = 20;
  key.shadow.camera.top = 16; key.shadow.camera.bottom = -16;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xe0e7ff, 0.60);
  fill.position.set(16, 14, -12);
  scene.add(fill);
  const holoLight = new THREE.PointLight(0x22d3ee, 1.4, 10);
  holoLight.position.set(8.0, 2.8, -4.5);
  scene.add(holoLight);

  const office = buildOfficeV3Scene(scene);
  const actorsGroup = new THREE.Group();
  scene.add(actorsGroup);

  const camCur = Object.assign({}, ROOM_PRESETS.overview);
  const camDst = Object.assign({}, ROOM_PRESETS.overview);
  if (window.innerWidth < 768) {
    camCur.dist = 46;
    camDst.dist = 46;
  }
  const drag = { active: false, button: 0, sx: 0, sy: 0, moved: false };
  const actors = {};
  const hitMeshes = [];
  const overlayNodes = {};
  const pinNodes = {};
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const projVec = new THREE.Vector3();
  let stateData = null;
  let selectedAgentId = null;
  let destroyed = false;
  let lastMs = performance.now();

  // Build 4 clickable 3D spatial pins
  ROOM_PINS.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'v3-pin-badge';
    btn.textContent = p.name;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      flyToRoom(p.id);
      if (callbacks && callbacks.onSelectRoom) callbacks.onSelectRoom(p.id);
    });
    overlayEl.appendChild(btn);
    pinNodes[p.id] = { el: btn, pos: new THREE.Vector3(p.x, p.y, p.z) };
  });

  function flyToRoom(roomKey) {
    const p = ROOM_PRESETS[roomKey] || ROOM_PRESETS.overview;
    Object.assign(camDst, p);
  }
  function flyToAgent(agentId) {
    const a = actors[agentId];
    if (!a) return;
    camDst.tx = a.x; camDst.ty = a.y + 1.5; camDst.tz = a.z;
    camDst.dist = 12.5;
  }
  function zoomBy(delta) {
    camDst.dist = clamp(camDst.dist + delta, 9.0, 44.0);
  }

  canvasEl.addEventListener('pointerdown', (e) => {
    drag.active = true; drag.button = e.button; drag.sx = e.clientX; drag.sy = e.clientY; drag.moved = false;
    try { canvasEl.setPointerCapture(e.pointerId); } catch (_) {}
  });
  canvasEl.addEventListener('pointermove', (e) => {
    if (!drag.active) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (Math.hypot(dx, dy) > 4) drag.moved = true;
    drag.sx = e.clientX; drag.sy = e.clientY;
    if (drag.button === 2 || e.shiftKey) {
      const pan = camDst.dist * 0.0012;
      camDst.tx = clamp(camDst.tx - dx * pan, -14, 14);
      camDst.tz = clamp(camDst.tz - dy * pan, -10, 10);
    } else {
      camDst.theta -= dx * 0.0065;
      camDst.phi = clamp(camDst.phi - dy * 0.0055, 0.42, 1.32);
    }
  });
  canvasEl.addEventListener('pointerup', (e) => {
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
  });
  canvasEl.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY * 0.02); }, { passive: false });
  canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());

  function resolveStatus(agent, tasks) {
    const mine = tasks.filter((t) => t.agentId === agent.id);
    if (agent.status === 'blocked' || mine.some((t) => t.status === 'blocked')) return 'blocked';
    if (agent.status === 'working' || mine.some((t) => t.status === 'in_progress')) return 'working';
    if (mine.some((t) => t.status === 'review')) return 'review';
    return 'idle';
  }

  function ensureActors(agents) {
    agents.forEach((a, idx) => {
      if (actors[a.id]) return;
      const mesh = createAgentMesh(a);
      // Green working halo above head
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.045, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = mesh.isDog ? 2.45 : 3.45;
      halo.visible = false;
      mesh.group.add(halo);
      mesh.halo = halo;

      actorsGroup.add(mesh.group);
      hitMeshes.push(mesh.hitMesh);
      const slot = (AGENT_ZONES[a.id] && AGENT_ZONES[a.id].idle) || { x: 0, y: 0, z: 0, rotY: 0, pose: 'sit_idle' };
      actors[a.id] = {
        id: a.id, mesh, x: slot.x, y: slot.y, z: slot.z, rotY: slot.rotY,
        target: slot, targetKey: '', waypoints: [], walkPhase: idx * 0.9, seed: idx * 1.4, liveStatus: 'idle'
      };
      mesh.group.position.set(slot.x, slot.y, slot.z);

      const np = document.createElement('button');
      np.type = 'button';
      np.className = 'v3-nameplate';
      np.innerHTML = '<span class="np-dot"></span><span class="np-name">' + esc(a.name) + '</span>';
      np.addEventListener('click', (e) => {
        e.stopPropagation();
        if (callbacks && callbacks.onSelectAgent) callbacks.onSelectAgent(a.id);
      });
      overlayEl.appendChild(np);
      overlayNodes[a.id] = np;
    });
  }

  function syncSize() {
    if (destroyed) return { w: 1, h: 1 };
    const w = Math.max(1, canvasEl.clientWidth || window.innerWidth);
    const h = Math.max(1, canvasEl.clientHeight || window.innerHeight);
    if (canvasEl.width !== Math.round(w * renderer.getPixelRatio()) || canvasEl.height !== Math.round(h * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    return { w, h };
  }

  function renderFrame(nowMs) {
    if (destroyed) return;
    requestAnimationFrame(renderFrame);
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) * 0.001));
    lastMs = nowMs;
    const t = nowMs * 0.001;

    // Smooth camera fly-to easing
    ['tx', 'ty', 'tz', 'theta', 'phi', 'dist'].forEach((k) => {
      camCur[k] = lerp(camCur[k], camDst[k], Math.min(1, dt * 5.2));
    });
    const sp = Math.sin(camCur.phi);
    camera.position.set(
      camCur.tx + camCur.dist * sp * Math.sin(camCur.theta),
      camCur.ty + camCur.dist * Math.cos(camCur.phi),
      camCur.tz + camCur.dist * sp * Math.cos(camCur.theta)
    );
    camera.lookAt(camCur.tx, camCur.ty, camCur.tz);

    // Animate holographic orb & purple walkway ring
    office.holoOrb.position.y = 2.32 + Math.sin(t * 2.2) * 0.12;
    office.holoRing.rotation.z = t * 0.9;
    office.holoRing.rotation.y = t * 0.5;
    office.walkwayRingMat.opacity = 0.48 + Math.sin(t * 2.5) * 0.22;

    const agents = (stateData && stateData.agents) || [];
    const tasks = (stateData && stateData.tasks) || [];
    ensureActors(agents);

    let revIdx = 0;
    agents.forEach((a) => {
      const st = resolveStatus(a, tasks);
      const actor = actors[a.id];
      const zone = AGENT_ZONES[a.id] || AGENT_ZONES['foreman'];
      let slot = st === 'working' ? zone.work : zone.idle;
      if (st === 'review' && a.id !== 'foreman') {
        slot = REVIEW_SLOTS[revIdx++ % REVIEW_SLOTS.length];
      }
      const key = st + ':' + slot.x + ':' + slot.z;
      if (actor.targetKey !== key) {
        actor.targetKey = key;
        actor.target = slot;
        const dist = Math.hypot(slot.x - actor.x, slot.z - actor.z);
        if (dist > 3.5) {
          actor.waypoints = [{ x: 0, y: 0, z: 0.6 }, { x: slot.x, y: slot.y, z: slot.z }];
        } else {
          actor.waypoints = dist > 0.3 ? [{ x: slot.x, y: slot.y, z: slot.z }] : [];
        }
      }
      actor.liveStatus = st;
      stepActorMotion(actor, dt, t);
      actor.mesh.ring.visible = selectedAgentId === a.id;
      actor.mesh.halo.visible = st === 'working';
      actor.mesh.halo.position.y = (actor.mesh.isDog ? 2.45 : 3.35) + Math.sin(t * 3.0) * 0.06;
      actor.mesh.blockedCue.visible = st === 'blocked' || st === 'review';
      if (actor.mesh.blockedCue.visible) {
        actor.mesh.blockedCue.children[0].material.color.setHex(st === 'blocked' ? 0xef4444 : 0xf59e0b);
        actor.mesh.blockedCue.children[0].material.emissive.setHex(st === 'blocked' ? 0xef4444 : 0xf59e0b);
        actor.mesh.blockedCue.rotation.y = t * 2.2;
      }
    });

    const { w, h } = syncSize();
    renderer.render(scene, camera);

    // Project 3D nameplates & room pins
    agents.forEach((a) => {
      const actor = actors[a.id], np = overlayNodes[a.id];
      if (!actor || !np) return;
      projVec.set(actor.x, actor.y + (actor.mesh.isDog ? 2.25 : 3.2), actor.z).project(camera);
      if (projVec.z > 1) { np.style.display = 'none'; return; }
      np.style.display = 'inline-flex';
      np.style.transform = `translate(-50%, -100%) translate(${((projVec.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-projVec.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
      np.className = 'v3-nameplate st-' + actor.liveStatus + (selectedAgentId === a.id ? ' selected' : '');
    });
    Object.values(pinNodes).forEach((p) => {
      projVec.copy(p.pos).project(camera);
      if (projVec.z > 1) { p.el.style.display = 'none'; return; }
      p.el.style.display = 'inline-flex';
      p.el.style.transform = `translate(-50%, -50%) translate(${((projVec.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-projVec.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
    });
  }

  window.addEventListener('resize', syncSize);
  requestAnimationFrame(renderFrame);

  return {
    ok: true,
    updateData(data, selId) { stateData = data; selectedAgentId = selId || null; },
    flyToRoom,
    flyToAgent,
    zoomBy,
    resetView() { flyToRoom('overview'); },
    destroy() { destroyed = true; window.removeEventListener('resize', syncSize); renderer.dispose(); }
  };
}
window.createOffice3DV3 = createOffice3DV3;
