// 力行圖書館 3D 預覽主控引擎（Three.js r169 + OrbitControls + 第一人稱漫遊 + 自動導覽 + GLB 匯出）
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { GLTFExporter } from '../vendor/GLTFExporter.js';
import { LIBRARY_INFO, FLOORS_META, HOTSPOTS, TOUR_STOPS, MINIMAP_ZONES } from './data.js';
import { LixingLibraryBuilding } from './building.js';
import { TaipeiSunSystem, formatHour } from './sun.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

class Lixing3DApp {
  constructor() {
    this.canvasHost = $('#canvas-host');
    this.currentFloor = 'exterior';
    this.mode = 'orbit'; // 'orbit' | 'walk'
    this.showHotspots = true;
    this.sunAnimating = false;
    this.tourActive = false;
    this.tourIndex = 0;
    this.tourTimer = 0;
    this.camTween = null;
    this.keys = new Set();
    this.walkYaw = 0;
    this.walkPitch = 0;
    this.isDraggingWalk = false;
    this.lastPointer = { x: 0, y: 0 };
    this.pointerDownPos = { x: 0, y: 0 };
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.clock = new THREE.Clock();

    this._initRenderer();
    this._initScene();
    this._initHotspotDOM();
    this._bindUI();
    this._bindWalkEvents();
    this._populateInfoModal();
    this.selectFloor('exterior', true);
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.canvasHost.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x7cb3e2, 75, 195);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 420);
    this.camera.position.set(30, 26, 36);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 95;
    this.controls.target.set(2, 14, 0);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  _initScene() {
    this.building = new LixingLibraryBuilding(this.scene);
    this.sun = new TaipeiSunSystem(this.scene, this.building.indoorLights, this.building.windowGlowMats);
    this._updateSunUI(14.5, 'equinox');

    // Walk destination pulse ring
    this.walkMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.walkMarker.rotation.x = -Math.PI / 2;
    this.walkMarker.visible = false;
    this.scene.add(this.walkMarker);
  }

  _initHotspotDOM() {
    const layer = $('#hotspot-layer');
    this.hotspotEls = HOTSPOTS.map((hs) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot-pin';
      btn.dataset.id = hs.id;
      btn.innerHTML = `<span class="pin-dot"></span><span class="pin-text"><strong>${hs.title}</strong><small>${hs.subtitle}</small></span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openHotspot(hs.id);
      });
      layer.appendChild(btn);
      return { hs, el: btn, vec: new THREE.Vector3(...hs.pos) };
    });
  }

  _bindUI() {
    // Collapsible right control drawer
    const panel = $('#control-panel');
    const toggleBtn = $('#btn-toggle-panel');
    const openBtn = $('#btn-open-panel');
    const syncPanelBtn = () => {
      const collapsed = panel.classList.contains('is-collapsed');
      openBtn.hidden = !collapsed;
    };
    toggleBtn.addEventListener('click', () => { panel.classList.add('is-collapsed'); syncPanelBtn(); });
    openBtn.addEventListener('click', () => { panel.classList.remove('is-collapsed'); syncPanelBtn(); });
    if (window.innerWidth < 860) {
      panel.classList.add('is-collapsed');
    }
    syncPanelBtn();

    // Sun time slider & play toggle
    const slider = $('#sun-slider');
    slider.addEventListener('input', () => {
      this.sunAnimating = false;
      $('#btn-sun-play').textContent = '▶ 動態模擬';
      $('#btn-sun-play').classList.remove('is-active');
      this._updateSunUI(parseFloat(slider.value), this.sun.season);
    });
    $('#btn-sun-play').addEventListener('click', () => {
      this.sunAnimating = !this.sunAnimating;
      $('#btn-sun-play').textContent = this.sunAnimating ? '⏸ 暫停日照' : '▶ 動態模擬';
      $('#btn-sun-play').classList.toggle('is-active', this.sunAnimating);
    });

    // Season buttons
    $$('[data-season]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-season]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this._updateSunUI(this.sun.hour, btn.dataset.season);
      });
    });

    // Floor buttons
    $$('[data-floor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopTour();
        this.selectFloor(btn.dataset.floor);
      });
    });
    $('#btn-restore-exterior').addEventListener('click', () => {
      this.stopTour();
      this.selectFloor('exterior');
    });

    // Mode toggle (Orbit vs First-Person Walk)
    $$('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopTour();
        this.setExploreMode(btn.dataset.mode);
      });
    });

    // Toggles
    $('#chk-hotspots').addEventListener('change', (e) => {
      this.showHotspots = e.target.checked;
    });
    $('#chk-neighbors').addEventListener('change', (e) => {
      this.building.setShowNeighbors(e.target.checked);
    });

    // Material style buttons
    $$('[data-style]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-style]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        this.building.setStyleMode(btn.dataset.style);
      });
    });

    // Guided Tour button
    $('#btn-tour').addEventListener('click', () => {
      if (this.tourActive) this.stopTour(); else this.startTour();
    });
    $('#btn-tour-stop').addEventListener('click', () => this.stopTour());
    $('#btn-tour-next').addEventListener('click', () => this._goTourStop((this.tourIndex + 1) % TOUR_STOPS.length));

    // Bottom quick view dock
    $$('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.stopTour();
        const q = btn.dataset.quick;
        if (q === 'aerial') {
          this.selectFloor('exterior');
          this.flyTo([30, 26, 36], [2, 14, 0]);
        } else if (q === 'street') {
          this.selectFloor('exterior');
          this.flyTo([4, 5.2, 34], [1, 15.5, 0]);
        } else if (q === 'sunset') {
          this._updateSunUI(17.75, this.sun.season);
        } else if (q === 'night') {
          this._updateSunUI(20.0, this.sun.season);
        } else if (q === 'fullscreen') {
          if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
          else document.exitFullscreen?.();
        } else if (FLOORS_META[q]) {
          this.selectFloor(q);
        }
      });
    });

    // Hotspot detail card close & walk-inside button
    $('#btn-close-hotspot').addEventListener('click', () => {
      $('#hotspot-card').hidden = true;
      this._renderMinimap();
    });
    $('#btn-walk-to-hotspot').addEventListener('click', () => {
      const id = $('#hotspot-card').dataset.hotspotId;
      const hs = HOTSPOTS.find((h) => h.id === id);
      if (!hs) return;
      if (hs.floor === 'exterior') {
        this.selectFloor('5F');
        this.setExploreMode('walk');
      } else {
        this.selectFloor(hs.floor, true);
        this.setExploreMode('walk', [hs.camPos[0], FLOORS_META[hs.floor].yBase + 1.62, hs.camPos[2]], hs.pos);
      }
      $('#hotspot-card').hidden = true;
    });

    // Library info modal
    $('#btn-info-modal').addEventListener('click', () => { $('#info-modal').hidden = false; });
    $('#btn-close-info').addEventListener('click', () => { $('#info-modal').hidden = true; });
    $('#info-modal').addEventListener('click', (e) => {
      if (e.target.id === 'info-modal') $('#info-modal').hidden = true;
    });

    // GLB 3D model export (same signature feature as B5eadC7-D1I)
    $('#btn-export-glb').addEventListener('click', () => this.exportGLB());
  }

  _bindWalkEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      this.keys.add(e.code);
      if (e.code === 'Escape') {
        $('#hotspot-card').hidden = true;
        $('#info-modal').hidden = true;
        if (this.tourActive) this.stopTour();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      if (this.mode === 'walk') {
        this.isDraggingWalk = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.mode === 'walk' && this.isDraggingWalk) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.walkYaw -= dx * 0.0042;
        this.walkPitch = Math.max(-0.55, Math.min(0.55, this.walkPitch - dy * 0.0035));
      }
    });
    window.addEventListener('pointerup', (e) => {
      this.isDraggingWalk = false;
      const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      if (moved < 6 && this.currentFloor !== 'exterior' && e.target === dom) {
        this._handleFloorClick(e);
      }
    });
  }

  _handleFloorClick(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const interior = this.building.floorInteriors[this.currentFloor];
    if (!interior) return;
    const hits = this.raycaster.intersectObjects(interior.children, false);
    const floorHit = hits.find((h) => h.object.userData.walkableFloor === this.currentFloor);
    if (!floorHit) return;

    const pt = floorHit.point;
    const clampedX = Math.max(-10.8, Math.min(10.8, pt.x));
    const clampedZ = Math.max(-6.8, Math.min(6.8, pt.z));
    this.walkMarker.position.set(clampedX, pt.y + 0.06, clampedZ);
    this.walkMarker.visible = true;
    setTimeout(() => { this.walkMarker.visible = false; }, 1100);

    if (this.mode === 'walk') {
      const eyeY = FLOORS_META[this.currentFloor].yBase + 1.62;
      const forward = new THREE.Vector3(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
      this.flyTo([clampedX, eyeY, clampedZ], [clampedX + forward.x * 4, eyeY - 0.1, clampedZ + forward.z * 4], 650);
    }
  }

  _updateSunUI(hour, season) {
    const info = this.sun.update(hour, season);
    $('#sun-slider').value = String(hour);
    $('#sun-time-readout').textContent = info.timeStr;
    $('#hud-time').textContent = info.timeStr;
    $('#hud-mood').textContent = info.mood;
    $('#hud-sun-meta').textContent = `北緯 25.0° 台北日照 ・ 仰角 ${info.altDeg}° ・ 館高 31.8m`;
  }

  selectFloor(floorId, instant = false) {
    const meta = FLOORS_META[floorId] || FLOORS_META.exterior;
    this.currentFloor = meta.id;
    const isWalk = this.mode === 'walk' && meta.id !== 'exterior';
    if (meta.id === 'exterior' && this.mode === 'walk') {
      this.setExploreMode('orbit');
    }

    this.building.setFloorView(meta.id, isWalk);

    // Update buttons
    $$('[data-floor]').forEach((b) => b.classList.toggle('is-active', b.dataset.floor === meta.id));
    // Update top status banner
    const banner = $('#floor-banner');
    if (meta.id === 'exterior') {
      banner.hidden = true;
    } else {
      banner.hidden = false;
      $('#floor-banner-text').textContent = `正在檢視 ${meta.label} 3D 格局（${meta.summary}）`;
    }

    // Move camera (mobile portrait pulls back 1.45x so whole building stays cleanly framed)
    const mobScale = window.innerWidth < 860 && meta.id === 'exterior' ? 1.48 : 1.0;
    const camPos = [
      meta.cameraTarget[0] + (meta.cameraPos[0] - meta.cameraTarget[0]) * mobScale,
      meta.cameraTarget[1] + (meta.cameraPos[1] - meta.cameraTarget[1]) * mobScale,
      meta.cameraTarget[2] + (meta.cameraPos[2] - meta.cameraTarget[2]) * mobScale,
    ];
    if (isWalk && meta.walkStart) {
      this._enterWalkAt(meta.walkStart, meta.walkLook);
    } else if (instant) {
      this.camera.position.set(...camPos);
      this.controls.target.set(...meta.cameraTarget);
      this.controls.update();
    } else {
      this.flyTo(camPos, meta.cameraTarget, 850);
    }

    this._renderMinimap();
  }

  setExploreMode(nextMode, customStart = null, customLook = null) {
    if (nextMode === 'walk' && this.currentFloor === 'exterior') {
      this.currentFloor = '5F';
      $$('[data-floor]').forEach((b) => b.classList.toggle('is-active', b.dataset.floor === '5F'));
    }
    this.mode = nextMode;
    $$('[data-mode]').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === nextMode));
    const walkHint = $('#walk-hint');

    if (nextMode === 'walk') {
      this.controls.enabled = false;
      this.building.setFloorView(this.currentFloor, true);
      const meta = FLOORS_META[this.currentFloor];
      $('#floor-banner').hidden = false;
      $('#floor-banner-text').textContent = `第一人稱漫遊：${meta.label}（滑鼠拖曳環視 ・ 點擊地板移動 ・ WASD 走動）`;
      walkHint.hidden = false;
      this._enterWalkAt(customStart || meta.walkStart, customLook || meta.walkLook);
    } else {
      this.controls.enabled = true;
      walkHint.hidden = true;
      this.building.setFloorView(this.currentFloor, false);
      const meta = FLOORS_META[this.currentFloor];
      this.flyTo(meta.cameraPos, meta.cameraTarget, 750);
    }
    this._renderMinimap();
  }

  _enterWalkAt(pos, lookAt) {
    this.camTween = null;
    this.camera.position.set(...pos);
    const dx = lookAt[0] - pos[0];
    const dy = lookAt[1] - pos[1];
    const dz = lookAt[2] - pos[2];
    this.walkYaw = Math.atan2(-dx, -dz);
    this.walkPitch = Math.atan2(dy, Math.hypot(dx, dz));
    this._applyWalkCamera();
  }

  _applyWalkCamera() {
    const euler = new THREE.Euler(this.walkPitch, this.walkYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }

  openHotspot(id) {
    const hs = HOTSPOTS.find((h) => h.id === id);
    if (!hs) return;
    if (hs.floor !== this.currentFloor) {
      this.selectFloor(hs.floor, false);
    }
    if (this.mode === 'walk') {
      const eyeY = FLOORS_META[hs.floor]?.yBase + 1.62 || hs.camPos[1];
      this._enterWalkAt([hs.camPos[0], eyeY, hs.camPos[2]], hs.pos);
    } else {
      this.flyTo(hs.camPos, hs.camTarget, 800);
    }

    const card = $('#hotspot-card');
    card.dataset.hotspotId = hs.id;
    $('#hc-title').textContent = hs.title;
    $('#hc-sub').textContent = hs.subtitle;
    $('#hc-photo').src = hs.photo;
    $('#hc-photo').alt = hs.photoCaption;
    $('#hc-caption').textContent = hs.photoCaption;
    $('#hc-desc').textContent = hs.desc;
    $('#hc-tags').innerHTML = hs.tags.map((t) => `<span class="hc-tag">${t}</span>`).join('');
    $('#btn-walk-to-hotspot').textContent = hs.floor === 'exterior' ? '🚶 進入 5F 館內漫遊' : '🚶 切換第一人稱走進此區';
    card.hidden = false;
    $('#minimap-wrap').hidden = true;
  }

  startTour() {
    this.tourActive = true;
    this.setExploreMode('orbit');
    $('#btn-tour').textContent = '⏹ 停止導覽';
    $('#btn-tour').classList.add('is-active');
    $('#tour-bar').hidden = false;
    this._goTourStop(0);
  }

  stopTour() {
    if (!this.tourActive) return;
    this.tourActive = false;
    $('#btn-tour').textContent = '🎬 自動導覽';
    $('#btn-tour').classList.remove('is-active');
    $('#tour-bar').hidden = true;
  }

  _goTourStop(idx) {
    this.tourIndex = idx;
    this.tourTimer = 0;
    const stop = TOUR_STOPS[idx];
    this.selectFloor(stop.floor, false);
    this._updateSunUI(stop.time, this.sun.season);
    this.flyTo(stop.camPos, stop.camTarget, 1100);
    $('#tour-title').textContent = `${stop.title}（${idx + 1}/${TOUR_STOPS.length}）`;
    $('#tour-desc').textContent = stop.desc;
  }

  flyTo(posArr, targetArr, duration = 800) {
    const startPos = this.camera.position.clone();
    const startTgt = this.controls.target.clone();
    this.camTween = {
      startPos,
      endPos: new THREE.Vector3(...posArr),
      startTgt,
      endTgt: new THREE.Vector3(...targetArr),
      elapsed: 0,
      duration: duration / 1000,
    };
  }

  _renderMinimap() {
    const wrap = $('#minimap-wrap');
    const zones = MINIMAP_ZONES[this.currentFloor];
    if (!zones) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    $('#minimap-title').textContent = `${this.currentFloor} 平面導覽圖`;
    const svg = $('#minimap-svg');
    // Coordinate transform: x [-12..12] -> [8..212], z [-8..8] -> [8..132]
    const mapX = (x) => 8 + ((x + 12) / 24) * 204;
    const mapY = (z) => 8 + ((z + 8) / 16) * 124;
    const rects = zones.map((z) => {
      const rx = mapX(z.x);
      const ry = mapY(z.z);
      const rw = (z.w / 24) * 204;
      const rh = (z.h / 16) * 124;
      return `<g class="mm-zone" data-hotspot="${z.hotspot}">
        <rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${rw.toFixed(1)}" height="${rh.toFixed(1)}" rx="5" fill="${z.color}" fill-opacity="0.28" stroke="${z.color}" stroke-width="1.5"/>
        <text x="${(rx + rw / 2).toFixed(1)}" y="${(ry + rh / 2 + 4).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="600">${z.name}</text>
      </g>`;
    }).join('');
    svg.innerHTML = `<rect x="4" y="4" width="212" height="132" rx="8" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>
      <text x="110" y="16" text-anchor="middle" fill="#7dd3fc" font-size="9">▲ 景美溪河畔景觀窗</text>
      ${rects}
      <circle id="mm-player" cx="110" cy="112" r="5" fill="#f5b942" stroke="#0f172a" stroke-width="2"/>`;
    svg.querySelectorAll('.mm-zone').forEach((g) => {
      g.style.cursor = 'pointer';
      g.addEventListener('click', () => this.openHotspot(g.dataset.hotspot));
    });
  }

  _populateInfoModal() {
    $('#info-address').textContent = LIBRARY_INFO.address;
    $('#info-phone').textContent = `${LIBRARY_INFO.phone}（傳真：${LIBRARY_INFO.fax}）`;
    $('#info-specialty').textContent = LIBRARY_INFO.specialty;
    $('#info-opened').textContent = LIBRARY_INFO.opened;
    $('#info-access').textContent = LIBRARY_INFO.accessibility;
    $('#info-official-link').href = LIBRARY_INFO.officialUrl;
    $('#info-hours').innerHTML = LIBRARY_INFO.hours.map((h) => `<li><strong>${h.label}：</strong>${h.time}</li>`).join('');
    $('#info-transit').innerHTML = LIBRARY_INFO.transit.map((t) => `<li><strong>${t.mode}：</strong>${t.detail}</li>`).join('');
  }

  exportGLB() {
    const btn = $('#btn-export-glb');
    btn.textContent = '⏳ 正在打包 .glb 模型…';
    btn.disabled = true;
    const exporter = new GLTFExporter();
    exporter.parse(
      this.building.root,
      (result) => {
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'lixing-library-3d.glb';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        btn.textContent = '⬇ 匯出 3D 模型 (.glb)';
        btn.disabled = false;
      },
      () => {
        btn.textContent = '⬇ 匯出 3D 模型 (.glb)';
        btn.disabled = false;
      },
      { binary: true }
    );
  }

  _updateWalkMovement(dt) {
    if (this.mode !== 'walk') return;
    const speed = 4.6 * dt;
    const forward = new THREE.Vector3(-Math.sin(this.walkYaw), 0, -Math.cos(this.walkYaw));
    const right = new THREE.Vector3(Math.cos(this.walkYaw), 0, -Math.sin(this.walkYaw));
    let moved = false;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) { this.camera.position.addScaledVector(forward, speed); moved = true; }
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) { this.camera.position.addScaledVector(forward, -speed); moved = true; }
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) { this.camera.position.addScaledVector(right, -speed); moved = true; }
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) { this.camera.position.addScaledVector(right, speed); moved = true; }
    if (moved) {
      this.camera.position.x = Math.max(-11.0, Math.min(11.0, this.camera.position.x));
      this.camera.position.z = Math.max(-7.0, Math.min(7.0, this.camera.position.z));
    }
    this._applyWalkCamera();
  }

  _updateHotspots() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const panelOpen = !$('#control-panel').classList.contains('is-collapsed') && w >= 860;
    const maxRight = panelOpen ? w - 356 : w - 24;
    this.hotspotEls.forEach(({ hs, el, vec }) => {
      const visibleFloor = hs.floor === this.currentFloor;
      if (!this.showHotspots || !visibleFloor) {
        el.style.display = 'none';
        return;
      }
      const p = vec.clone().project(this.camera);
      if (p.z > 1 || p.z < -1) {
        el.style.display = 'none';
        return;
      }
      const sx = (p.x * 0.5 + 0.5) * w;
      const sy = (-p.y * 0.5 + 0.5) * h;
      if (sx < 80 || sx > maxRight || sy < 72 || sy > h - 84) {
        el.style.display = 'none';
        return;
      }
      el.style.display = 'flex';
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
    });

    // Update minimap dot
    const dot = $('#mm-player');
    if (dot && !$('#minimap-wrap').hidden) {
      const px = Math.max(-11.5, Math.min(11.5, this.mode === 'walk' ? this.camera.position.x : this.controls.target.x));
      const pz = Math.max(-7.5, Math.min(7.5, this.mode === 'walk' ? this.camera.position.z : this.controls.target.z));
      dot.setAttribute('cx', (8 + ((px + 12) / 24) * 204).toFixed(1));
      dot.setAttribute('cy', (8 + ((pz + 8) / 16) * 124).toFixed(1));
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const t = this.clock.elapsedTime;

    // Camera fly tween
    if (this.camTween) {
      this.camTween.elapsed += dt;
      const raw = Math.min(1, this.camTween.elapsed / this.camTween.duration);
      const ease = 1 - Math.pow(1 - raw, 3);
      this.camera.position.lerpVectors(this.camTween.startPos, this.camTween.endPos, ease);
      if (this.mode === 'orbit') {
        this.controls.target.lerpVectors(this.camTween.startTgt, this.camTween.endTgt, ease);
      }
      if (raw >= 1) this.camTween = null;
    }

    // Dynamic sun animation
    if (this.sunAnimating) {
      let nextH = this.sun.hour + dt * 1.15;
      if (nextH > 21) nextH = 6.5;
      this._updateSunUI(nextH, this.sun.season);
    }

    // Guided tour auto-advance every 6.5 seconds
    if (this.tourActive) {
      this.tourTimer += dt;
      if (this.tourTimer >= 6.5) {
        this._goTourStop((this.tourIndex + 1) % TOUR_STOPS.length);
      }
    }

    if (this.mode === 'walk') {
      this._updateWalkMovement(dt);
    } else {
      this.controls.update();
    }

    this.building.animateWater(t);
    this._updateHotspots();
    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__lixingApp = new Lixing3DApp();
});
