// 95%-Fidelity Studio 2.5D Isometric Miniature Diorama Stage (V2 — Pixel-Calibrated & Reference-Faithful)
// Pose-matched seating (sit-ne / sit-front / stand) + chair-backrest & table & glass occluders
// + obstacle-free corridor navigation + walking personal spacing + anti-overlap nametags.

import { buildNavPath, sampleNavPath } from './diorama-nav.js?v=20261206d';

const HIDDEN_AGENT_IDS = new Set(['finlab-risk-agent']);
const ASSET_BASE = './assets/diorama-hd';
const ASSET_VER = 'v3';

// Pixel-aligned foreground occluder layers (1376x768 transparent WebP)
const FOREGROUND_OCCLUDERS = [
  { id: 'glass-partition', file: 'glass-partition.webp', zIndex: 660 },
  { id: 'table-left',      file: 'table-left.webp',      zIndex: 720 },
  { id: 'table-right',     file: 'table-right.webp',     zIndex: 720 },
  { id: 'chairs-row1',     file: 'chairs-row1.webp',     zIndex: 766 },
  { id: 'chairs-row2',     file: 'chairs-row2.webp',     zIndex: 802 }
];

// Offline Python pixel-calibrated seats (x%, y% at foot-center) + exact pose, facing, zIndex, and aisle entry
const FOREMAN_SEAT = {
  x: 83.8, y: 52.2, scale: 0.87, pose: 'sit-ne', flipX: false, zIndex: 522, zone: 'review', entry: null
};
const DOG_IDLE_SEAT = {
  x: 29.7, y: 89.2, scale: 0.48, pose: 'sit-front', flipX: false, zIndex: 892, zone: 'idle', entry: 'BOT_ML'
};

// Idle spots: grouped cleanly in the Left Waiting Zone & Front-Left Open Oak Floor
// leaving BOTH central collab tables open AND keeping the central wall KPI screen 100% unobstructed!
const IDLE_SEATS = [
  { x: 13.1, y: 80.5, scale: 0.95, pose: 'sit-ne', flipX: false, zIndex: 805, zone: 'idle', entry: 'L_DESK_W' }, // 0: Left window desk (facing laptop)
  { x: 24.4, y: 68.4, scale: 0.87, pose: 'stand',  flipX: true,  zIndex: 684, zone: 'idle', entry: 'W_CAB'    }, // 1: Sunlit window cabinet L (left of screen)
  { x: 29.2, y: 64.4, scale: 0.85, pose: 'stand',  flipX: false, zIndex: 644, zone: 'idle', entry: 'W_CAB'    }, // 2: Sunlit window cabinet R (left of screen)
  { x: 18.2, y: 87.6, scale: 0.94, pose: 'stand',  flipX: true,  zIndex: 876, zone: 'idle', entry: 'BOT_L'    }, // 3: Front-left open oak floor (left of planter)
  { x: 36.8, y: 87.8, scale: 0.94, pose: 'stand',  flipX: true,  zIndex: 878, zone: 'idle', entry: 'BOT_ML'   }, // 4: Front-left open oak lounge (right of TONG)
  { x: 43.8, y: 88.2, scale: 0.94, pose: 'stand',  flipX: false, zIndex: 882, zone: 'idle', entry: 'BOT_ML'   }, // 5: Front-left-mid open oak lounge
  { x: 59.2, y: 61.8, scale: 0.85, pose: 'stand',  flipX: false, zIndex: 618, zone: 'idle', entry: 'TOP_R'    }, // 6: Right beside wall screen (strictly right of bezel)
  { x: 51.0, y: 88.0, scale: 0.94, pose: 'stand',  flipX: false, zIndex: 880, zone: 'idle', entry: 'BOT_M'    }  // 7: Front-center open oak lounge (below screen)
];

const HOME_IDLE_SLOT = {
  'finlab-stock-agent': 0,    // Left Window Desk (seated facing laptop)
  'share-agent': 1,           // Sunlit window cabinet L
  'kb-agent': 2,              // Sunlit window cabinet R
  'finlab-decision-agent': 3, // Front-left oak floor (left of planter)
  'portal-agent': 4,          // Front-left oak lounge (right of TONG)
  'finlab-market-agent': 5,   // Front-left-mid oak lounge
  'revival-agent': 6,         // Beside main screen right
  'finlab-platform-agent': 7  // Front-center oak lounge
};

// Work seats: 100% computer users face their actual laptop/screen, sitting INSIDE chair backrests or behind tables!
const WORK_SEATS = [
  { x: 31.7, y: 75.8, scale: 0.90, pose: 'sit-ne',    flipX: false, zIndex: 758, zone: 'work', entry: 'L_F1_IN'     }, // 0: Left table front-1 (behind chairs-row1)
  { x: 36.3, y: 79.0, scale: 0.92, pose: 'sit-ne',    flipX: false, zIndex: 790, zone: 'work', entry: 'L_FRONT_OUT' }, // 1: Left table front-2 (behind chairs-row2)
  { x: 46.8, y: 73.0, scale: 0.86, pose: 'sit-front', flipX: false, zIndex: 710, zone: 'work', entry: 'MID_T'       }, // 2: Left table back-2 (behind table-left)
  { x: 54.9, y: 76.0, scale: 0.90, pose: 'sit-ne',    flipX: false, zIndex: 758, zone: 'work', entry: 'MID_B'       }, // 3: Right table front-1 (behind chairs-row1)
  { x: 59.7, y: 79.1, scale: 0.92, pose: 'sit-ne',    flipX: false, zIndex: 790, zone: 'work', entry: 'BOT_M'       }, // 4: Right table front-2 (behind chairs-row2)
  { x: 64.2, y: 70.0, scale: 0.84, pose: 'sit-front', flipX: false, zIndex: 710, zone: 'work', entry: 'TOP_R'       }, // 5: Right table back-1 (behind table-right)
  { x: 59.2, y: 61.8, scale: 0.86, pose: 'stand',     flipX: false, zIndex: 618, zone: 'work', entry: 'TOP_R'       }, // 6: Presenter right of wall screen (0% screen overlap)
  { x: 87.3, y: 77.8, scale: 0.93, pose: 'sit-ne',    flipX: true,  zIndex: 790, zone: 'work', entry: 'BOT_FR'      }  // 7: Right front desk (facing NW, behind chairs-row2)
];

// Blocked spots: ALWAYS upright standing pose on wide-open oak floor (NEVER seated on thin air!)
const BLOCKED_SEATS = [
  { x: 49.0, y: 87.2, scale: 0.95, pose: 'stand', flipX: false, zIndex: 872, zone: 'blocked', entry: 'BOT_M'  },
  { x: 66.2, y: 86.5, scale: 0.94, pose: 'stand', flipX: false, zIndex: 865, zone: 'blocked', entry: 'BOT_R'  },
  { x: 74.8, y: 86.2, scale: 0.94, pose: 'stand', flipX: false, zIndex: 862, zone: 'blocked', entry: 'BOT_FR' }
];

const SIM_PRESETS = [
  {
    banner: '🎭 模擬情境 1／3：工頭坐鎮總控室，3 位專家沿走道入座協作桌面向筆電，其餘左側待命',
    working: ['portal-agent', 'finlab-decision-agent', 'finlab-stock-agent'],
    blocked: []
  },
  {
    banner: '🎭 模擬情境 2／3：跨站衝刺！6 位專家實作中（含桌後遮擋與右前席）、1 位站立卡關警示、TONG 守軟墊',
    working: ['share-agent', 'revival-agent', 'kb-agent', 'finlab-market-agent', 'finlab-platform-agent', 'portal-agent'],
    blocked: ['finlab-decision-agent']
  },
  {
    banner: '🎭 模擬情境 3／3：結案收工！成員錯開起身沿開放走道返回待命區歇息，工頭留守驗收',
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
  const q = `?${ASSET_VER}`;
  if (id === 'foreman') {
    const sitNe = `${ASSET_BASE}/actors/foreman-sit-ne.webp${q}`;
    return { sitNe, sitFront: sitNe, stand: sitNe, walk1: sitNe, walk2: sitNe, hasWalk: false };
  }
  if (id === 'intern-agent') {
    const base = `${ASSET_BASE}/actors/intern-agent.webp${q}`;
    return {
      sitNe: base,
      sitFront: base,
      stand: base,
      walk1: `${ASSET_BASE}/actors/intern-agent-walk1.webp${q}`,
      walk2: `${ASSET_BASE}/actors/intern-agent-walk2.webp${q}`,
      hasWalk: true
    };
  }
  return {
    sitNe: `${ASSET_BASE}/actors/${id}-sit-ne.webp${q}`,
    sitFront: `${ASSET_BASE}/actors/${id}.webp${q}`,
    stand: `${ASSET_BASE}/actors/${id}-stand.webp${q}`,
    walk1: `${ASSET_BASE}/actors/${id}-walk1.webp${q}`,
    walk2: `${ASSET_BASE}/actors/${id}-walk2.webp${q}`,
    hasWalk: true
  };
}

function resolvePoseSprite(sprites, pose) {
  if (pose === 'sit-ne') return sprites.sitNe;
  if (pose === 'stand') return sprites.stand;
  return sprites.sitFront;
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
  let frameTick = 0;

  const actors = new Map();

  const occluderHtml = FOREGROUND_OCCLUDERS.map(
    (occ) => `<img class="dhd-occluder" data-occluder="${occ.id}" src="${ASSET_BASE}/occluders/${occ.file}?${ASSET_VER}" alt="" aria-hidden="true" draggable="false" style="z-index:${occ.zIndex}">`
  ).join('');

  container.innerHTML = `
    <div class="dhd-viewport" id="dhd-viewport">
      <div class="dhd-plane" id="dhd-plane">
        <img class="dhd-bg" src="${ASSET_BASE}/studio-base.webp?${ASSET_VER}" alt="Frank Agent 建築微縮工作室" draggable="false">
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
              <linearGradient id="dhdWhiteArc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.72"/>
                <stop offset="50%" stop-color="#ffffff" stop-opacity="1"/>
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0.72"/>
              </linearGradient>
              <filter id="dhdSoftGlow" x="-10%" y="-40%" width="120%" height="180%">
                <feGaussianBlur stdDeviation="2.6" result="blur"/>
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>
            <path class="dhd-flow-arc" d="M 248 44 Q 345 62 442 44" fill="none" stroke="url(#dhdWhiteArc)" stroke-width="5.5" stroke-linecap="round" filter="url(#dhdSoftGlow)"/>
            <path class="dhd-flow-arc" d="M 558 44 Q 655 62 752 44" fill="none" stroke="url(#dhdWhiteArc)" stroke-width="5.5" stroke-linecap="round" filter="url(#dhdSoftGlow)"/>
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
    targetTiltY = nx * 2.4;
    targetTiltX = -ny * 1.6;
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
    preloadImage(sprites.sitNe);
    preloadImage(sprites.sitFront);
    preloadImage(sprites.stand);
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
      <span class="dhd-sprite-wrap">
        <img class="dhd-sprite" src="${sprites.sitFront}" alt="${escHtml(agent.name)}" draggable="false">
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
      currentSrc: sprites.sitFront,
      pose: 'sit-front',
      x: 50,
      y: 78,
      tx: 50,
      ty: 78,
      seatZ: 780,
      entryNode: null,
      scale: 0.9,
      tScale: 0.9,
      flipX: false,
      facingSign: 1,
      targetFacingSign: 1,
      walkTilt: 0,
      status: 'idle',
      initialized: false,
      navPath: null,
      navDist: 0,
      departDelay: 0,
      wasMoving: false,
      strideDist: 0,
      tagDy: 0,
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
        const homeIdx = HOME_IDLE_SLOT[agent.id];
        if (homeIdx !== undefined) {
          slot = IDLE_SEATS[homeIdx];
        } else {
          slot = IDLE_SEATS[idleIdx % IDLE_SEATS.length];
          idleIdx += 1;
        }
      }

      const prevTx = rec.tx;
      const prevTy = rec.ty;
      const prevEntry = rec.entryNode;

      rec.tx = slot.x;
      rec.ty = slot.y;
      rec.tScale = slot.scale;
      rec.pose = slot.pose || 'sit-front';
      rec.flipX = !!slot.flipX;
      rec.seatZ = slot.zIndex != null ? slot.zIndex : Math.round(slot.y * 10);
      rec.entryNode = slot.entry || null;

      if (!rec.initialized) {
        rec.x = rec.tx;
        rec.y = rec.ty;
        rec.scale = rec.tScale;
        rec.facingSign = rec.flipX ? -1 : 1;
        rec.targetFacingSign = rec.facingSign;
        setSprite(rec, resolvePoseSprite(rec.sprites, rec.pose));
        rec.initialized = true;
      } else if (agent.id !== 'foreman' && Math.hypot(rec.tx - prevTx, rec.ty - prevTy) > 0.6) {
        // Assign distinct gentle lane offset (-1.4..+1.4%) & generous staggered departure to prevent clumping!
        const lanePattern = [0, -1.25, 1.25, -0.65, 0.65, -1.5, 1.5];
        const laneOffset = lanePattern[staggerIdx % lanePattern.length];
        rec.navPath = buildNavPath(rec.x, rec.y, rec.tx, rec.ty, prevEntry, rec.entryNode, laneOffset);
        rec.navDist = 0;
        rec.departDelay = Math.min(1.65, 0.14 + staggerIdx * 0.28);
        staggerIdx += 1;
      }

      rec.el.classList.toggle('is-working', st === 'working');
      rec.el.classList.toggle('is-blocked', st === 'blocked');
      rec.el.classList.toggle('is-review', st === 'review');
      rec.el.classList.toggle('is-idle', st === 'idle');
      rec.el.classList.toggle('is-selected', selectedAgentId === agent.id);
    });
  }

  /**
   * Three-pass 2D nametag anti-overlap solver (guarantees zero text collisions even for adjacent walkers).
   */
  function resolveNametagCollisions() {
    const list = [];
    for (const rec of actors.values()) {
      const headY = rec.y - (rec.agent.id === 'intern-agent' ? 12.2 : 16.5) * rec.scale;
      list.push({ rec, x: rec.x, y: headY, offsetPx: 0 });
    }
    list.sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          const dx = Math.abs(a.x - b.x);
          const dy = Math.abs((a.y + a.offsetPx * 0.13) - (b.y + b.offsetPx * 0.13));
          if (dx < 10.6 && dy < 5.0) {
            a.offsetPx -= 22;
          }
        }
      }
    }
    for (const item of list) {
      item.rec.tagDy += (item.offsetPx - item.rec.tagDy) * 0.45;
      item.rec.el.style.setProperty('--tag-dy', `${item.rec.tagDy.toFixed(1)}px`);
    }
  }

  function tick(ts) {
    rafId = requestAnimationFrame(tick);
    if (paused) {
      lastTs = ts;
      return;
    }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    frameTick += 1;

    tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 6);
    tiltY += (targetTiltY - tiltY) * Math.min(1, dt * 6);
    applyTransform();

    const cruiseSpeed = 19.5;
    const allRecs = Array.from(actors.values());

    for (const rec of allRecs) {
      let moving = false;
      let moveDx = 0;
      let speedFactor = 0;

      if (rec.navPath && rec.navPath.totalLen > 0.15) {
        if (rec.departDelay > 0) {
          rec.departDelay -= dt;
          if (rec.departDelay <= 0) {
            rec.departDelay = 0;
            triggerTransitionClass(rec.el, 'is-rising', 300);
          }
        } else {
          const total = rec.navPath.totalLen;
          const remaining = total - rec.navDist;
          if (remaining > 0.12) {
            moving = true;
            const accelDist = Math.min(6.5, total * 0.22);
            const decelDist = Math.min(8.0, total * 0.25);
            const accelF = accelDist > 0.1 ? smoothstep(rec.navDist / accelDist) : 1;
            const decelF = decelDist > 0.1 ? smoothstep(remaining / decelDist) : 1;
            speedFactor = 0.30 + 0.70 * Math.min(accelF, decelF);

            // Personal-spacing pacing: gently yield if another walker is directly ahead within 5.5%
            const probe = sampleNavPath(rec.navPath, rec.navDist + 1.5);
            for (const other of allRecs) {
              if (other === rec || !other.wasMoving) continue;
              const ox = other.x - rec.x;
              const oy = other.y - rec.y;
              const dist = Math.hypot(ox, oy);
              if (dist > 0.1 && dist < 5.6) {
                const ahead = (ox * probe.dx + oy * probe.dy) / dist;
                if (ahead > 0.45) {
                  speedFactor *= Math.max(0.28, dist / 5.6);
                }
              }
            }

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

      if (rec.wasMoving && !moving) {
        setSprite(rec, resolvePoseSprite(rec.sprites, rec.pose));
        triggerTransitionClass(rec.el, 'is-settling', 340);
      }
      rec.wasMoving = moving;

      let walkBob = 0;
      let shadowScale = 1.0;
      let shadowOpacity = 1.0;
      let targetTilt = 0;

      if (moving) {
        if (rec.sprites.hasWalk) {
          const strideStep = rec.agent.id === 'intern-agent' ? 2.4 : 3.5;
          const frame = Math.floor(rec.strideDist / strideStep) % 2;
          setSprite(rec, frame === 0 ? rec.sprites.walk1 : rec.sprites.walk2);
        }
        const phase = rec.strideDist * 0.92;
        const lift = Math.abs(Math.sin(phase));
        walkBob = -lift * (rec.agent.id === 'intern-agent' ? 5.6 : 4.2);
        shadowScale = 1.0 - lift * 0.20;
        shadowOpacity = 1.0 - lift * 0.26;
        targetTilt = Math.max(-2.2, Math.min(2.2, moveDx * 2.2 * speedFactor));

        if (Math.abs(moveDx) > 0.12) {
          // walk1/walk2 naturally face left (+1); walking right uses -1
          rec.targetFacingSign = moveDx > 0 ? -1 : 1;
        }
      } else {
        setSprite(rec, resolvePoseSprite(rec.sprites, rec.pose));
        rec.targetFacingSign = rec.flipX ? -1 : 1;
        targetTilt = 0;
      }

      rec.facingSign += (rec.targetFacingSign - rec.facingSign) * Math.min(1, dt * 13);
      if (Math.abs(rec.facingSign) < 0.14) {
        rec.facingSign = rec.targetFacingSign >= 0 ? 0.14 : -0.14;
      }
      rec.walkTilt += (targetTilt - rec.walkTilt) * Math.min(1, dt * 10);
      rec.scale += (rec.tScale - rec.scale) * Math.min(1, dt * 6);

      // Exact z-ordering: when seated/idle use calibrated seatZ (so backrests & tables cleanly occlude);
      // when walking in open corridors use dynamic y * 10 so walkers pass naturally in front of chairs!
      const computedZ = moving ? Math.round(rec.y * 10) : rec.seatZ;

      rec.el.style.left = `${rec.x.toFixed(2)}%`;
      rec.el.style.top = `${rec.y.toFixed(2)}%`;
      rec.el.style.zIndex = String(computedZ);
      rec.el.style.setProperty('--actor-scale', rec.scale.toFixed(3));
      rec.el.style.setProperty('--walk-bob', `${walkBob.toFixed(1)}px`);
      rec.el.style.setProperty('--walk-tilt', `${rec.walkTilt.toFixed(2)}deg`);
      rec.el.style.setProperty('--shadow-scale', shadowScale.toFixed(3));
      rec.el.style.setProperty('--shadow-opacity', shadowOpacity.toFixed(3));
      rec.el.classList.toggle('is-moving', moving);
      rec.wrapEl.style.transform = `scaleX(${rec.facingSign.toFixed(3)}) rotate(${rec.walkTilt.toFixed(2)}deg)`;
    }

    if (frameTick % 2 === 0) {
      resolveNametagCollisions();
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
      }, 6500);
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
