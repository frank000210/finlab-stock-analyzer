// 95%-Fidelity Studio 2.5D Isometric Miniature Diorama Stage (Upgraded Plan A)
// Waypoint aisle navigation + quadratic-Bezier turns + walk1/walk2 stride frames + physics easing + foreground occluders

import { buildNavPath, sampleNavPath } from './diorama-nav.js';

const HIDDEN_AGENT_IDS = new Set(['finlab-risk-agent']);
const ASSET_BASE = './assets/diorama-hd';

// Foreground occluder layers (1376x768 transparent WebP pixel-aligned to studio-base.webp)
const FOREGROUND_OCCLUDERS = [
  { id: 'glass-partition', file: 'glass-partition.webp', zIndex: 660 },
  { id: 'table-left',      file: 'table-left.webp',      zIndex: 758 },
  { id: 'table-right',     file: 'table-right.webp',     zIndex: 758 }
];

// Calibrated percentage anchors (x%, y% at character foot-center) + aisle entry node
const FOREMAN_SEAT = { x: 82.5, y: 49.8, scale: 0.72, flipX: true, zone: 'review', entry: null };
const DOG_IDLE_SEAT = { x: 29.6, y: 88.8, scale: 0.46, flipX: false, zone: 'idle', entry: 'BOT_ML' };

const IDLE_SEATS = [
  { x: 12.8, y: 81.2, scale: 0.92, flipX: true,  zone: 'idle', entry: 'BOT_L' },  // Left window desk chair
  { x: 33.4, y: 84.8, scale: 0.94, flipX: true,  zone: 'idle', entry: 'BOT_ML' }, // Left lounge chair 1
  { x: 44.6, y: 87.6, scale: 0.96, flipX: false, zone: 'idle', entry: 'BOT_M' },  // Left lounge chair 2
  { x: 29.8, y: 74.6, scale: 0.87, flipX: true,  zone: 'idle', entry: 'LEFT_A' }, // Left edge chair 1
  { x: 35.0, y: 78.6, scale: 0.89, flipX: true,  zone: 'idle', entry: 'LEFT_A' }, // Left edge chair 2
  { x: 22.8, y: 65.2, scale: 0.84, flipX: false, zone: 'idle', entry: 'W1' },     // Window cabinet 1
  { x: 26.8, y: 63.0, scale: 0.83, flipX: false, zone: 'idle', entry: 'W1' },     // Window cabinet 2
  { x: 19.6, y: 68.0, scale: 0.85, flipX: true,  zone: 'idle', entry: 'W1' },     // Left bookcase
  { x: 39.2, y: 82.0, scale: 0.90, flipX: false, zone: 'idle', entry: 'BOT_ML' }  // Left lounge floor
];

const WORK_SEATS = [
  { x: 30.2, y: 74.6, scale: 0.88, flipX: true,  zone: 'work', entry: 'LEFT_A' }, // Left table front-left
  { x: 35.4, y: 78.8, scale: 0.90, flipX: true,  zone: 'work', entry: 'BOT_ML' }, // Left table front-right
  { x: 46.6, y: 73.4, scale: 0.86, flipX: false, zone: 'work', entry: 'MID_T' },  // Left table back-right (occluded by table-left)
  { x: 53.6, y: 75.8, scale: 0.88, flipX: true,  zone: 'work', entry: 'MID_B' },  // Right table front-left
  { x: 58.8, y: 79.2, scale: 0.90, flipX: true,  zone: 'work', entry: 'BOT_R' },  // Right table front-right
  { x: 64.4, y: 67.8, scale: 0.83, flipX: false, zone: 'work', entry: 'TOP_R' },  // Right table back (occluded by table-right)
  { x: 59.4, y: 62.0, scale: 0.86, flipX: false, zone: 'work', entry: 'TOP_M' },  // Presenter by main screen
  { x: 88.2, y: 79.0, scale: 0.91, flipX: false, zone: 'work', entry: 'BOT_FR' }  // Right front desk
];

const BLOCKED_SEATS = [
  { x: 50.8, y: 84.2, scale: 0.95, flipX: false, zone: 'blocked', entry: 'BOT_M' },
  { x: 69.0, y: 82.2, scale: 0.94, flipX: false, zone: 'blocked', entry: 'BOT_R' },
  { x: 74.2, y: 85.2, scale: 0.95, flipX: false, zone: 'blocked', entry: 'BOT_R' }
];

const SIM_PRESETS = [
  {
    banner: '🎭 模擬情境 1／3：工頭坐鎮總控室，3 位專家沿走道移入中央協作桌，其餘左側待命',
    working: ['portal-agent', 'finlab-decision-agent', 'finlab-stock-agent'],
    blocked: []
  },
  {
    banner: '🎭 模擬情境 2／3：跨站衝刺！6 位專家實作中（含桌後遮擋席）、1 位卡關警示、TONG 守軟墊',
    working: ['share-agent', 'revival-agent', 'kb-agent', 'finlab-market-agent', 'finlab-platform-agent', 'portal-agent'],
    blocked: ['finlab-decision-agent']
  },
  {
    banner: '🎭 模擬情境 3／3：結案收工！成員錯開起身沿走道返回左側待命區歇息，工頭留守驗收',
    working: ['finlab-platform-agent'],
    blocked: []
  }
];

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function safeId(agentId) {
  return String(agentId || 'foreman').replace(/[^a-z0-9_-]/gi, '');
}

function getAgentSprites(agentId) {
  const id = safeId(agentId);
  const sit = `${ASSET_BASE}/actors/${id}.webp`;
  if (id === 'foreman') {
    return { sit, walk1: sit, walk2: sit, hasWalk: false };
  }
  return {
    sit,
    walk1: `${ASSET_BASE}/actors/${id}-walk1.webp`,
    walk2: `${ASSET_BASE}/actors/${id}-walk2.webp`,
    hasWalk: true
  };
}

function preloadImage(src) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
}

function smoothstep(t) {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function createDioramaHDStage(container, opts = {}) {
  if (!container) return { ok: false };

  let data = null;
  let selectedAgentId = null;
  let paused = false;
  let theme = 'light';
  let parallaxOn = true;
  let zoom = 1.0;
  let panX = 0;
  let panY = 0;
  let simActive = false;
  let simStepIdx = 0;
  let simTimer = null;
  let rafId = null;
  let lastTs = 0;
  let actorPhaseCounter = 0;

  const actors = new Map();

  const occluderHtml = FOREGROUND_OCCLUDERS.map(
    (occ) => `<img class="dhd-occluder" data-occluder="${occ.id}" src="${ASSET_BASE}/occluders/${occ.file}" alt="" aria-hidden="true" draggable="false" style="z-index:${occ.zIndex}">`
  ).join('');

  container.innerHTML = `
    <div class="dhd-viewport" id="dhd-viewport">
      <div class="dhd-plane" id="dhd-plane">
        <img class="dhd-bg" src="${ASSET_BASE}/studio-base.webp" alt="Frank Agent 建築微縮工作室" draggable="false">
        <div class="dhd-wall-screen" id="dhd-wall-screen">
          <div class="dhd-ws-head">
            <span class="dhd-ws-dot"></span>
            <span class="dhd-ws-title">FRANK STUDIO · 即時戰情</span>
          </div>
          <div class="dhd-ws-kpis" id="dhd-ws-kpis">
            <div class="dhd-ws-kpi"><b id="dhd-kpi-work">0</b><span>運作中</span></div>
            <div class="dhd-ws-kpi"><b id="dhd-kpi-todo">0</b><span>待辦</span></div>
            <div class="dhd-ws-kpi"><b id="dhd-kpi-done">0</b><span>已完成</span></div>
          </div>
          <div class="dhd-ws-bar-wrap">
            <div class="dhd-ws-bar-label"><span>本週交付進度</span><b id="dhd-kpi-pct">0%</b></div>
            <div class="dhd-ws-bar"><i id="dhd-kpi-fill" style="width:0%"></i></div>
          </div>
        </div>
        <div class="dhd-control-plaque" aria-hidden="true">
          <span class="dhd-plaque-ico">☁</span>
          <span>總控管理</span>
        </div>
        <div class="dhd-actors-layer" id="dhd-actors-layer">
          ${occluderHtml}
        </div>
        <div class="dhd-zone-flow" aria-hidden="true">
          <svg class="dhd-flow-svg" viewBox="0 0 1000 80" preserveAspectRatio="none">
            <defs>
              <linearGradient id="dhdFlowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25"/>
                <stop offset="50%" stop-color="#ffffff" stop-opacity="0.95"/>
                <stop offset="100%" stop-color="#2563eb" stop-opacity="0.35"/>
              </linearGradient>
            </defs>
            <path class="dhd-flow-arc" d="M 245 46 Q 350 66 445 46" fill="none" stroke="url(#dhdFlowGrad)" stroke-width="5" stroke-linecap="round"/>
            <path class="dhd-flow-arc dhd-flow-arc-2" d="M 555 46 Q 650 66 755 46" fill="none" stroke="url(#dhdFlowGrad)" stroke-width="5" stroke-linecap="round"/>
          </svg>
          <div class="dhd-pill dhd-pill-left"><span class="dhd-pill-ico">💻</span>待命準備</div>
          <div class="dhd-pill dhd-pill-mid"><span class="dhd-pill-ico">👥</span>實作協作</div>
          <div class="dhd-pill dhd-pill-right"><span class="dhd-pill-ico">☁️</span>總控驗收</div>
        </div>
      </div>
    </div>
  `;

  const viewportEl = container.querySelector('#dhd-viewport');
  const planeEl = container.querySelector('#dhd-plane');
  const actorsLayer = container.querySelector('#dhd-actors-layer');

  let tiltX = 0;
  let tiltY = 0;
  let targetTiltX = 0;
  let targetTiltY = 0;

  function applyTransform() {
    planeEl.style.transform =
      `translate3d(${panX.toFixed(1)}px, ${panY.toFixed(1)}px, 0) ` +
      `scale(${zoom.toFixed(3)}) ` +
      `rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
  }

  viewportEl.addEventListener('pointermove', (ev) => {
    if (!parallaxOn || paused) return;
    const rect = viewportEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;
    targetTiltY = nx * 2.6;
    targetTiltX = -ny * 1.8;
  });

  viewportEl.addEventListener('pointerleave', () => {
    targetTiltX = 0;
    targetTiltY = 0;
  });

  viewportEl.addEventListener('wheel', (ev) => {
    if (paused) return;
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? 0.1 : -0.1;
    zoom = Math.max(0.92, Math.min(1.85, zoom + delta));
    if (zoom <= 1.01) { panX = 0; panY = 0; }
    applyTransform();
  }, { passive: false });

  viewportEl.addEventListener('click', (ev) => {
    if (ev.target.closest('.dhd-actor')) return;
    if (selectedAgentId && typeof opts.onSelectAgent === 'function') {
      opts.onSelectAgent(null);
    }
  });

  function resolveEffectiveStatus(agent) {
    if (agent.id === 'foreman') return 'review';
    if (simActive) {
      const preset = SIM_PRESETS[simStepIdx % SIM_PRESETS.length];
      if (preset.blocked.includes(agent.id)) return 'blocked';
      if (preset.working.includes(agent.id)) return 'working';
      return 'idle';
    }
    const raw = String(agent.status || 'idle').toLowerCase();
    if (raw === 'blocked' || raw === 'error') return 'blocked';
    if (raw === 'working' || raw === 'in_progress' || raw === 'active') return 'working';
    return 'idle';
  }

  function updateWallScreen(rawData, visibleAgents) {
    const tasks = (rawData && rawData.tasks) || [];
    const todoCnt = tasks.filter((t) => t.status === 'todo').length;
    const doingCnt = tasks.filter((t) => t.status === 'in_progress' || t.status === 'blocked').length;
    const doneCnt = tasks.filter((t) => t.status === 'done').length;
    const total = Math.max(1, todoCnt + doingCnt + doneCnt);
    const pct = Math.round((doneCnt / total) * 100);
    const activeAgents = visibleAgents.filter((a) => resolveEffectiveStatus(a) === 'working').length;

    const elW = container.querySelector('#dhd-kpi-work');
    const elT = container.querySelector('#dhd-kpi-todo');
    const elD = container.querySelector('#dhd-kpi-done');
    const elP = container.querySelector('#dhd-kpi-pct');
    const elF = container.querySelector('#dhd-kpi-fill');
    if (elW) elW.textContent = simActive ? String(activeAgents) : String(Math.max(activeAgents, doingCnt));
    if (elT) elT.textContent = String(todoCnt);
    if (elD) elD.textContent = String(doneCnt);
    if (elP) elP.textContent = `${pct}%`;
    if (elF) elF.style.width = `${pct}%`;
  }

  function triggerTransitionClass(el, cls, ms = 360) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }

  function ensureActorDom(agent) {
    if (actors.has(agent.id)) return actors.get(agent.id);

    const isDog = agent.id === 'intern-agent';
    const sprites = getAgentSprites(agent.id);
    if (sprites.hasWalk) {
      preloadImage(sprites.walk1);
      preloadImage(sprites.walk2);
    }

    const phaseDelay = -((actorPhaseCounter * 0.47) % 3.4);
    actorPhaseCounter += 1;

    const el = document.createElement('button');
    el.type = 'button';
    el.className = `dhd-actor${isDog ? ' is-dog' : ''}`;
    el.dataset.agentId = agent.id;
    el.style.setProperty('--anim-delay', `${phaseDelay.toFixed(2)}s`);
    el.setAttribute('aria-label', `${agent.name}（${agent.roleTitle || ''}）`);

    el.innerHTML = `
      <span class="dhd-shadow" aria-hidden="true"></span>
      <span class="dhd-alert-cue" aria-hidden="true">!</span>
      <span class="dhd-work-aura" aria-hidden="true"></span>
      <span class="dhd-sprite-wrap">
        <img class="dhd-sprite" src="${sprites.sit}" alt="${escHtml(agent.name)}" draggable="false">
      </span>
      <span class="dhd-nametag">
        <span class="dhd-dot"></span>
        <span class="dhd-name">${escHtml(agent.name)}</span>
      </span>
    `;

    el.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (typeof opts.onSelectAgent === 'function') {
        opts.onSelectAgent(agent.id);
      }
    });

    actorsLayer.appendChild(el);
    const rec = {
      agent,
      sprites,
      currentSrc: sprites.sit,
      x: 50,
      y: 78,
      tx: 50,
      ty: 78,
      entryNode: null,
      scale: 0.9,
      tScale: 0.9,
      flipX: false,
      facingSign: 1,       // smooth interpolated X scale (-1 facing right, +1 facing left)
      targetFacingSign: 1,
      walkTilt: 0,
      status: 'idle',
      initialized: false,
      // Navigation & physics state
      navPath: null,
      navDist: 0,
      departDelay: 0,
      wasMoving: false,
      strideDist: 0,
      strideFrame: 0,
      el,
      imgEl: el.querySelector('.dhd-sprite'),
      wrapEl: el.querySelector('.dhd-sprite-wrap'),
      tagEl: el.querySelector('.dhd-nametag')
    };
    actors.set(agent.id, rec);
    return rec;
  }

  function setSprite(rec, src) {
    if (rec.currentSrc !== src) {
      rec.currentSrc = src;
      rec.imgEl.src = src;
    }
  }

  function assignSeats() {
    if (!data || !Array.isArray(data.agents)) return;
    const visible = data.agents.filter((a) => !HIDDEN_AGENT_IDS.has(a.id));
    updateWallScreen(data, visible);

    const visibleIds = new Set(visible.map((a) => a.id));
    for (const [id, rec] of actors.entries()) {
      if (!visibleIds.has(id)) {
        rec.el.remove();
        actors.delete(id);
      }
    }

    let idleIdx = 0;
    let workIdx = 0;
    let blockedIdx = 0;
    let staggerIdx = 0;

    visible.forEach((agent) => {
      const rec = ensureActorDom(agent);
      rec.agent = agent;
      const st = resolveEffectiveStatus(agent);
      rec.status = st;

      let slot;
      if (agent.id === 'foreman') {
        slot = FOREMAN_SEAT;
      } else if (agent.id === 'intern-agent' && st === 'idle') {
        slot = DOG_IDLE_SEAT;
      } else if (st === 'blocked') {
        slot = BLOCKED_SEATS[blockedIdx % BLOCKED_SEATS.length];
        blockedIdx += 1;
      } else if (st === 'working') {
        if (agent.id === 'revival-agent') {
          slot = WORK_SEATS[6];
        } else {
          if (workIdx === 6) workIdx += 1;
          slot = WORK_SEATS[workIdx % WORK_SEATS.length];
          workIdx += 1;
        }
      } else {
        slot = IDLE_SEATS[idleIdx % IDLE_SEATS.length];
        idleIdx += 1;
      }

      const prevTx = rec.tx;
      const prevTy = rec.ty;
      const prevEntry = rec.entryNode;

      rec.tx = slot.x;
      rec.ty = slot.y;
      rec.tScale = slot.scale;
      rec.flipX = !!slot.flipX;
      rec.entryNode = slot.entry || null;

      if (!rec.initialized) {
        rec.x = rec.tx;
        rec.y = rec.ty;
        rec.scale = rec.tScale;
        rec.facingSign = rec.flipX ? -1 : 1;
        rec.targetFacingSign = rec.facingSign;
        rec.initialized = true;
      } else if (agent.id !== 'foreman' && Math.hypot(rec.tx - prevTx, rec.ty - prevTy) > 0.6) {
        // Build obstacle-free aisle path with smooth Bezier turns
        rec.navPath = buildNavPath(rec.x, rec.y, rec.tx, rec.ty, prevEntry, rec.entryNode);
        rec.navDist = 0;
        // Stagger departures naturally (0.18s .. 0.70s)
        rec.departDelay = Math.min(0.70, 0.18 + staggerIdx * 0.12);
        staggerIdx += 1;
      }

      rec.el.classList.toggle('is-working', st === 'working');
      rec.el.classList.toggle('is-blocked', st === 'blocked');
      rec.el.classList.toggle('is-review', st === 'review');
      rec.el.classList.toggle('is-idle', st === 'idle');
      rec.el.classList.toggle('is-selected', selectedAgentId === agent.id);
    });
  }

  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (paused) {
      lastTs = ts;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;

    tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 6);
    tiltY += (targetTiltY - tiltY) * Math.min(1, dt * 6);
    applyTransform();

    const cruiseSpeed = 20.5; // % per second along aisle path

    for (const rec of actors.values()) {
      let moving = false;
      let moveDx = 0;
      let speedFactor = 0;

      if (rec.navPath && rec.navPath.totalLen > 0.15) {
        if (rec.departDelay > 0) {
          rec.departDelay -= dt;
          if (rec.departDelay <= 0) {
            rec.departDelay = 0;
            triggerTransitionClass(rec.el, 'is-rising', 320);
          }
        } else {
          const total = rec.navPath.totalLen;
          const remaining = total - rec.navDist;
          if (remaining > 0.12) {
            moving = true;
            // Smooth physics acceleration & deceleration profile
            const accelDist = Math.min(7.0, total * 0.22);
            const decelDist = Math.min(8.5, total * 0.25);
            const accelF = accelDist > 0.1 ? smoothstep(rec.navDist / accelDist) : 1;
            const decelF = decelDist > 0.1 ? smoothstep(remaining / decelDist) : 1;
            speedFactor = 0.28 + 0.72 * Math.min(accelF, decelF);

            const step = Math.min(remaining, cruiseSpeed * speedFactor * dt);
            rec.navDist += step;
            rec.strideDist += step;

            const sample = sampleNavPath(rec.navPath, rec.navDist);
            rec.x = sample.x;
            rec.y = sample.y;
            moveDx = sample.dx;
          } else {
            rec.x = rec.tx;
            rec.y = rec.ty;
            rec.navPath = null;
            rec.navDist = 0;
          }
        }
      } else {
        rec.x = rec.tx;
        rec.y = rec.ty;
      }

      // Just finished walking -> settle smoothly into seat
      if (rec.wasMoving && !moving) {
        setSprite(rec, rec.sprites.sit);
        triggerTransitionClass(rec.el, 'is-settling', 360);
      }
      rec.wasMoving = moving;

      // Walking sprite cycle & stride dynamics
      let walkBob = 0;
      let shadowScale = 1.0;
      let shadowOpacity = 1.0;
      let targetTilt = 0;

      if (moving) {
        if (rec.sprites.hasWalk) {
          const strideStep = rec.agent.id === 'intern-agent' ? 2.4 : 3.4;
          const frame = Math.floor(rec.strideDist / strideStep) % 2;
          setSprite(rec, frame === 0 ? rec.sprites.walk1 : rec.sprites.walk2);
        }
        const phase = rec.strideDist * 0.92;
        const lift = Math.abs(Math.sin(phase));
        walkBob = -lift * (rec.agent.id === 'intern-agent' ? 6.2 : 4.8);
        shadowScale = 1.0 - lift * 0.22;
        shadowOpacity = 1.0 - lift * 0.28;
        targetTilt = Math.max(-2.6, Math.min(2.6, moveDx * 2.5 * speedFactor));

        if (Math.abs(moveDx) > 0.12) {
          // Sprites naturally face left (+1); facing right uses -1
          rec.targetFacingSign = moveDx > 0 ? -1 : 1;
        }
      } else {
        setSprite(rec, rec.sprites.sit);
        rec.targetFacingSign = rec.flipX ? -1 : 1;
        targetTilt = 0;
      }

      // Smooth turn & tilt interpolation (no harsh snap)
      rec.facingSign += (rec.targetFacingSign - rec.facingSign) * Math.min(1, dt * 13);
      if (Math.abs(rec.facingSign) < 0.14) {
        rec.facingSign = rec.targetFacingSign >= 0 ? 0.14 : -0.14;
      }
      rec.walkTilt += (targetTilt - rec.walkTilt) * Math.min(1, dt * 10);
      rec.scale += (rec.tScale - rec.scale) * Math.min(1, dt * 6);

      rec.el.style.left = `${rec.x.toFixed(2)}%`;
      rec.el.style.top = `${rec.y.toFixed(2)}%`;
      rec.el.style.zIndex = String(Math.round(rec.y * 10) + (rec.status === 'review' ? 5 : 20));
      rec.el.style.setProperty('--actor-scale', rec.scale.toFixed(3));
      rec.el.style.setProperty('--walk-bob', `${walkBob.toFixed(1)}px`);
      rec.el.style.setProperty('--walk-tilt', `${rec.walkTilt.toFixed(2)}deg`);
      rec.el.style.setProperty('--shadow-scale', shadowScale.toFixed(3));
      rec.el.style.setProperty('--shadow-opacity', shadowOpacity.toFixed(3));
      rec.el.classList.toggle('is-moving', moving);
      rec.wrapEl.style.transform = `scaleX(${rec.facingSign.toFixed(3)}) rotate(${rec.walkTilt.toFixed(2)}deg)`;
    }
  }

  function setSimMode(active) {
    simActive = !!active;
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    if (simActive) {
      simStepIdx = 0;
      assignSeats();
      if (typeof opts.onSimState === 'function') {
        opts.onSimState(true, SIM_PRESETS[0].banner);
      }
      simTimer = setInterval(() => {
        simStepIdx = (simStepIdx + 1) % SIM_PRESETS.length;
        assignSeats();
        if (typeof opts.onSimState === 'function') {
          opts.onSimState(true, SIM_PRESETS[simStepIdx].banner);
        }
      }, 6200);
    } else {
      assignSeats();
      if (typeof opts.onSimState === 'function') {
        opts.onSimState(false, '');
      }
    }
    return simActive;
  }

  rafId = requestAnimationFrame(tick);

  return {
    ok: true,
    updateData(nextData, nextSelectedId) {
      data = nextData || data;
      selectedAgentId = nextSelectedId || null;
      assignSeats();
    },
    setPaused(flag) {
      paused = !!flag;
    },
    setTheme(nextTheme) {
      theme = nextTheme === 'dark' ? 'dark' : 'light';
      container.dataset.theme = theme;
    },
    resetView() {
      zoom = 1.0;
      panX = 0;
      panY = 0;
      targetTiltX = 0;
      targetTiltY = 0;
      applyTransform();
    },
    toggleParallax() {
      parallaxOn = !parallaxOn;
      if (!parallaxOn) {
        targetTiltX = 0;
        targetTiltY = 0;
      }
      return parallaxOn;
    },
    toggleSimMode() {
      return setSimMode(!simActive);
    },
    isSimActive() {
      return simActive;
    },
    resize() {
      applyTransform();
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      if (simTimer) clearInterval(simTimer);
    }
  };
}
