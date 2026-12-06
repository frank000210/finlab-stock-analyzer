// 95%-Fidelity Studio 2.5D Isometric Miniature Diorama Stage
// Real-time agent state-driven smooth movement, y-sorting, live wall display, zoom & parallax

const HIDDEN_AGENT_IDS = new Set(['finlab-risk-agent']);
const ASSET_BASE = './assets/diorama-hd';

// Calibrated percentage anchors (x%, y% at character foot-center) matching studio-base.webp (1376x768)
const FOREMAN_SEAT = { x: 82.5, y: 49.8, scale: 0.72, flipX: true, zone: 'review' };
const DOG_IDLE_SEAT = { x: 29.6, y: 88.8, scale: 0.46, flipX: false, zone: 'idle' };

const IDLE_SEATS = [
  { x: 12.8, y: 81.2, scale: 0.92, flipX: true,  zone: 'idle' }, // Left window desk chair
  { x: 33.4, y: 84.8, scale: 0.94, flipX: true,  zone: 'idle' }, // Left lounge chair 1
  { x: 44.6, y: 87.6, scale: 0.96, flipX: false, zone: 'idle' }, // Left lounge chair 2
  { x: 29.8, y: 74.6, scale: 0.87, flipX: true,  zone: 'idle' }, // Left edge chair 1
  { x: 35.0, y: 78.6, scale: 0.89, flipX: true,  zone: 'idle' }, // Left edge chair 2
  { x: 22.8, y: 65.2, scale: 0.84, flipX: false, zone: 'idle' }, // Window cabinet 1
  { x: 26.8, y: 63.0, scale: 0.83, flipX: false, zone: 'idle' }, // Window cabinet 2
  { x: 19.6, y: 68.0, scale: 0.85, flipX: true,  zone: 'idle' }, // Left bookcase
  { x: 39.2, y: 82.0, scale: 0.90, flipX: false, zone: 'idle' }  // Left lounge floor
];

const WORK_SEATS = [
  { x: 30.2, y: 74.6, scale: 0.88, flipX: true,  zone: 'work' }, // Left table front-left
  { x: 35.4, y: 78.8, scale: 0.90, flipX: true,  zone: 'work' }, // Left table front-right
  { x: 46.6, y: 73.4, scale: 0.86, flipX: false, zone: 'work' }, // Left table back-right
  { x: 53.6, y: 75.8, scale: 0.88, flipX: true,  zone: 'work' }, // Right table front-left
  { x: 58.8, y: 79.2, scale: 0.90, flipX: true,  zone: 'work' }, // Right table front-right
  { x: 64.4, y: 67.8, scale: 0.83, flipX: false, zone: 'work' }, // Right table back
  { x: 59.4, y: 62.0, scale: 0.86, flipX: false, zone: 'work' }, // Presenter by main screen
  { x: 88.2, y: 79.0, scale: 0.91, flipX: false, zone: 'work' }  // Right front desk
];

const BLOCKED_SEATS = [
  { x: 50.8, y: 84.2, scale: 0.95, flipX: false, zone: 'blocked' },
  { x: 69.0, y: 82.2, scale: 0.94, flipX: false, zone: 'blocked' },
  { x: 74.2, y: 85.2, scale: 0.95, flipX: false, zone: 'blocked' }
];

const SIM_PRESETS = [
  {
    banner: '🎭 模擬情境 1／3：工頭坐鎮總控室，3 位專家移入中央協作區，其餘左側待命',
    working: ['portal-agent', 'finlab-decision-agent', 'finlab-stock-agent'],
    blocked: []
  },
  {
    banner: '🎭 模擬情境 2／3：跨站衝刺！5 位專家實作中、1 位卡關警示、柴犬 TONG 守軟墊',
    working: ['share-agent', 'revival-agent', 'kb-agent', 'finlab-market-agent', 'finlab-platform-agent'],
    blocked: ['finlab-decision-agent']
  },
  {
    banner: '🎭 模擬情境 3／3：結案收工！成員依序返回左側待命準備區歇息，工頭留守驗收',
    working: ['finlab-platform-agent'],
    blocked: []
  }
];

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getAgentSpriteUrl(agentId) {
  const safe = String(agentId || 'foreman').replace(/[^a-z0-9_-]/gi, '');
  return `${ASSET_BASE}/actors/${safe}.webp`;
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

  // Actor runtime map: id -> { agent, x, y, tx, ty, scale, tScale, flipX, status, el, imgEl, tagEl, badgeEl }
  const actors = new Map();

  // Build DOM skeleton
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
        <div class="dhd-actors-layer" id="dhd-actors-layer"></div>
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

  // Subtle 3D studio parallax on mouse move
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

  // Wheel zoom (centered, clamped 0.92x .. 1.85x)
  viewportEl.addEventListener('wheel', (ev) => {
    if (paused) return;
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? 0.1 : -0.1;
    zoom = Math.max(0.92, Math.min(1.85, zoom + delta));
    if (zoom <= 1.01) { panX = 0; panY = 0; }
    applyTransform();
  }, { passive: false });

  // Click empty floor clears selection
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

  function ensureActorDom(agent) {
    if (actors.has(agent.id)) return actors.get(agent.id);

    const isDog = agent.id === 'intern-agent';
    const el = document.createElement('button');
    el.type = 'button';
    el.className = `dhd-actor${isDog ? ' is-dog' : ''}`;
    el.dataset.agentId = agent.id;
    el.setAttribute('aria-label', `${agent.name}（${agent.roleTitle || ''}）`);

    el.innerHTML = `
      <span class="dhd-shadow" aria-hidden="true"></span>
      <span class="dhd-alert-cue" aria-hidden="true">!</span>
      <span class="dhd-work-aura" aria-hidden="true"></span>
      <img class="dhd-sprite" src="${getAgentSpriteUrl(agent.id)}" alt="${escHtml(agent.name)}" draggable="false">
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
      x: 50,
      y: 78,
      tx: 50,
      ty: 78,
      scale: 0.9,
      tScale: 0.9,
      flipX: false,
      status: 'idle',
      initialized: false,
      el,
      imgEl: el.querySelector('.dhd-sprite'),
      tagEl: el.querySelector('.dhd-nametag')
    };
    actors.set(agent.id, rec);
    return rec;
  }

  function assignSeats() {
    if (!data || !Array.isArray(data.agents)) return;
    const visible = data.agents.filter((a) => !HIDDEN_AGENT_IDS.has(a.id));
    updateWallScreen(data, visible);

    // Remove stale actors if any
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
        // Put revival-agent on presenter spot near screen when working for natural standing pose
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

      rec.tx = slot.x;
      rec.ty = slot.y;
      rec.tScale = slot.scale;
      rec.flipX = !!slot.flipX;

      if (!rec.initialized) {
        rec.x = rec.tx;
        rec.y = rec.ty;
        rec.scale = rec.tScale;
        rec.initialized = true;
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

    // Smooth parallax lerp
    tiltX += (targetTiltX - tiltX) * Math.min(1, dt * 6);
    tiltY += (targetTiltY - tiltY) * Math.min(1, dt * 6);
    applyTransform();

    // Smooth actor movement + depth sorting (y-sort) + walking bob
    const moveSpeed = 18.5; // % per second
    for (const rec of actors.values()) {
      const dx = rec.tx - rec.x;
      const dy = rec.ty - rec.y;
      const dist = Math.hypot(dx, dy);
      let moving = false;

      if (dist > 0.15) {
        moving = true;
        const step = Math.min(dist, moveSpeed * dt);
        rec.x += (dx / dist) * step;
        rec.y += (dy / dist) * step;
      } else {
        rec.x = rec.tx;
        rec.y = rec.ty;
      }

      rec.scale += (rec.tScale - rec.scale) * Math.min(1, dt * 6);

      const walkBob = moving ? Math.abs(Math.sin(ts * 0.014)) * -5.5 : 0;
      const facing = moving ? (dx < -0.2 ? false : true) : rec.flipX;

      rec.el.style.left = `${rec.x.toFixed(2)}%`;
      rec.el.style.top = `${rec.y.toFixed(2)}%`;
      rec.el.style.zIndex = String(Math.round(rec.y * 10) + (rec.status === 'review' ? 5 : 20));
      rec.el.style.setProperty('--actor-scale', rec.scale.toFixed(3));
      rec.el.style.setProperty('--walk-bob', `${walkBob.toFixed(1)}px`);
      rec.el.classList.toggle('is-moving', moving);
      rec.imgEl.style.transform = facing ? 'scaleX(-1)' : 'scaleX(1)';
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
      }, 4600);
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
