// Standalone Dual-Mode Spline 3D Work Dashboard
// Default Mode: Spline-Style Three.js WebGL 3D Agent Studio (11 Agents + 3D Dog TONG + Lounge + Workshops + MongoDB SSE)
// Optional Mode: Native <spline-viewer> for Custom .splinecode Scenes
import { createSplineStudio3D } from './spline-studio3d.js';

const LS_THEME = 'frank.splineDash.theme.v2';
const LS_SPLINE_URL = 'frank.splineDash.splineUrl.v1';
const SPLINE_VIEWER_CDN = 'https://unpkg.com/@splinetool/viewer@1.9.82/build/spline-viewer.js';

const SPLINE_PRESETS = [
  { key: 'grid',  name: '空間幾何矩陣', url: 'https://prod.spline.design/DGI6oWLNcrhyDwvi/scene.splinecode' },
  { key: 'robot', name: 'AI 互動機器人', url: 'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode' },
  { key: 'axis',  name: '建築座標核心', url: 'https://prod.spline.design/6Wq1Q7YGyM-iab9i/scene.splinecode' },
  { key: 'cube',  name: '極簡立體方塊', url: 'https://prod.spline.design/LEvjG3OETYd2GsRw/scene.splinecode' }
];

const isHttp = (location.protocol === 'http:' || location.protocol === 'https:');

let savedTheme = null;
try { savedTheme = localStorage.getItem(LS_THEME); } catch (e) {}

const state = {
  data: window.AGENT_DASHBOARD_DATA || null,
  theme: (savedTheme === 'light' || savedTheme === 'dark') ? savedTheme : 'light',
  storageLabel: 'local',
  apiConnected: false,
  sseConnected: false,
  selectedAgentId: null,
  quickFilter: 'all',
  keyword: '',
  expandedTaskIds: {},
  dockCollapsed: false,
  activeOnly: false,
  stageMode: 'studio3d', // 'studio3d' | 'spline-url'
  splinePaused: Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
};

let studio = null;
let eventSource = null;
let splineScriptPromise = null;
let splineLoadToken = 0;
let splineLoadTimer = null;

function esc(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function normalizeSplineUrl(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\s<>"'`]/.test(trimmed) || trimmed.indexOf('..') !== -1) return null;
  if (/^(?:\.\/|\/)[A-Za-z0-9._\/-]+\.splinecode(?:\?[A-Za-z0-9=&._%-]+)?$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !/\.splinecode$/i.test(parsed.pathname)) return null;
    return parsed.href;
  } catch (e) {
    return null;
  }
}

function getConfiguredSplineUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = normalizeSplineUrl(params.get('spline') || '');
    if (fromQuery) return fromQuery;
  } catch (e) {}
  try {
    const fromStorage = normalizeSplineUrl(localStorage.getItem(LS_SPLINE_URL) || '');
    if (fromStorage) return fromStorage;
  } catch (e) {}
  return null;
}

function findPresetByUrl(url) {
  return SPLINE_PRESETS.find((p) => p.url === url) || null;
}

function supportsWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch (e) {
    return false;
  }
}

function setStageCardAttrs(mode, visualState, msg) {
  const card = document.getElementById('sp-stage-card');
  const statusEl = document.getElementById('sp-status-text');
  const toggleBtn = document.getElementById('sp-btn-stage-toggle');
  if (card) {
    card.setAttribute('data-stage-mode', mode);
    card.setAttribute('data-spline-state', visualState);
  }
  if (statusEl && msg) statusEl.textContent = msg;
  if (toggleBtn) {
    const paused = visualState === 'paused';
    toggleBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    toggleBtn.textContent = paused ? '啟用 3D' : '暫停 3D';
  }
}

function ensureSplineViewerScript() {
  if (typeof window.customElements !== 'undefined' && window.customElements.get('spline-viewer')) {
    return Promise.resolve();
  }
  if (splineScriptPromise) return splineScriptPromise;

  splineScriptPromise = new Promise((resolve, reject) => {
    let settled = false;
    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      splineScriptPromise = null;
      reject(new Error('Spline Viewer 載入逾時'));
    }, 8000);

    const script = document.createElement('script');
    script.type = 'module';
    script.src = SPLINE_VIEWER_CDN;
    script.async = true;

    script.addEventListener('load', () => {
      if (typeof window.customElements !== 'undefined' && window.customElements.whenDefined) {
        window.customElements.whenDefined('spline-viewer').then(() => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          resolve();
        }).catch((err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          splineScriptPromise = null;
          reject(err);
        });
      } else {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        resolve();
      }
    });

    script.addEventListener('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      splineScriptPromise = null;
      reject(new Error('離線或無法連線 Spline CDN'));
    });

    document.head.appendChild(script);
  });

  return splineScriptPromise;
}

function syncStageHeaders(customUrl) {
  const titleEl = document.getElementById('sp-scene-title');
  const urlLabelEl = document.getElementById('sp-scene-url-label');
  const footHintEl = document.getElementById('sp-stage-foot-hint');
  const customInp = document.getElementById('sp-custom-url');
  const modeBtn = document.getElementById('sp-btn-mode-studio');

  if (state.stageMode === 'studio3d') {
    if (titleEl) titleEl.textContent = '🏺 Spline 風格霧面軟陶 3D 工作室（預設）';
    if (urlLabelEl) urlLabelEl.textContent = 'mode: studio3d · Three.js 霧面軟陶 3D 實景';
    if (footHintEl) footHintEl.textContent = '🏀🎮🍵 工頭後方休閒區 · 🏮 Portal & FinLab 主題工坊 · 🐶 實習生-TONG · 左鍵拖曳 360° 旋轉 / 滾輪縮放 / 右鍵平移 / 點擊公仔聚焦';
    if (modeBtn) modeBtn.disabled = true;
  } else {
    const preset = findPresetByUrl(customUrl);
    if (titleEl) titleEl.textContent = '🧊 原生 Spline .splinecode · ' + (preset ? preset.name : '自訂場景');
    if (urlLabelEl) urlLabelEl.textContent = preset ? ('preset: ' + preset.key + ' · ' + preset.url) : ('custom: ' + customUrl);
    if (footHintEl) footHintEl.textContent = '原生 <spline-viewer> 模式：拖曳旋轉 · 滾輪縮放 · 可隨時於設定視窗切回 3D Agent 實景';
    if (modeBtn) modeBtn.disabled = false;
  }

  if (customInp) customInp.value = customUrl || '';
  document.querySelectorAll('.sp-preset-btn[data-sp-preset]').forEach((btn) => {
    const key = btn.getAttribute('data-sp-preset');
    btn.classList.toggle('is-active', Boolean(customUrl && state.stageMode === 'spline-url' && findPresetByUrl(customUrl)?.key === key));
  });
}

function applyStage() {
  const configuredUrl = getConfiguredSplineUrl();
  state.stageMode = configuredUrl ? 'spline-url' : 'studio3d';
  syncStageHeaders(configuredUrl);

  splineLoadToken += 1;
  const token = splineLoadToken;
  clearTimeout(splineLoadTimer);

  const mount = document.getElementById('sp-mount');
  if (mount) mount.innerHTML = '';

  if (state.stageMode === 'studio3d') {
    if (state.splinePaused) {
      if (studio) studio.setPaused(true);
      setStageCardAttrs('studio3d', 'paused', '已暫停 3D 實景渲染（省電網格模式）');
      return;
    }

    if (!supportsWebGL()) {
      setStageCardAttrs('studio3d', 'fallback', '瀏覽器未啟用 WebGL，已切換為空間網格備援視覺');
      return;
    }

    if (!studio) {
      const canvas = document.getElementById('sp-studio-canvas');
      const overlay = document.getElementById('sp-3d-overlay');
      const created = createSplineStudio3D(canvas, overlay, {
        onSelectAgent(agentId) {
          state.selectedAgentId = (agentId && state.selectedAgentId === agentId) ? null : (agentId || null);
          renderDashboardData();
        },
        getBubbleMeta(agent) {
          return taskBubbleMeta(pickFeaturedTask(agent.id), agent);
        },
        onDemoState(running, text) {
          const banner = document.getElementById('sp-demo-banner');
          const demoBtn = document.getElementById('sp-btn-demo');
          if (banner) {
            banner.hidden = !running;
            banner.textContent = running ? text : '';
          }
          if (demoBtn) {
            demoBtn.classList.toggle('active', running);
            demoBtn.textContent = running ? '⏹ 停止演練' : '🚶 演練派工流';
          }
        }
      });
      if (!created.ok) {
        setStageCardAttrs('studio3d', 'fallback', '3D WebGL 初始化受限，已切換為空間網格備援視覺');
        return;
      }
      studio = created;
    }

    studio.setPaused(false);
    studio.setTheme(state.theme);
    studio.setActiveOnly(state.activeOnly);
    studio.updateData(state.data, state.selectedAgentId);
    setStageCardAttrs('studio3d', 'ready', '3D Agent 實景工作室已就緒');
    return;
  }

  // Native .splinecode mode
  if (studio) studio.setPaused(true);
  if (state.splinePaused) {
    setStageCardAttrs('spline-url', 'paused', '已暫停原生 Spline 3D 渲染');
    return;
  }
  if (!supportsWebGL()) {
    setStageCardAttrs('spline-url', 'fallback', '目前瀏覽環境不支援 WebGL，已切換為空間網格備援視覺');
    return;
  }

  setStageCardAttrs('spline-url', 'loading', '正在連線原生 .splinecode 場景…');
  ensureSplineViewerScript().then(() => {
    if (token !== splineLoadToken || state.stageMode !== 'spline-url' || state.splinePaused) return;
    const viewer = document.createElement('spline-viewer');
    viewer.setAttribute('url', configuredUrl);
    viewer.setAttribute('loading-anim-type', 'none');

    const markReady = () => {
      if (token !== splineLoadToken || state.stageMode !== 'spline-url' || state.splinePaused) return;
      clearTimeout(splineLoadTimer);
      setStageCardAttrs('spline-url', 'ready', '原生 Spline 場景已就緒');
    };

    viewer.addEventListener('load-complete', markReady);
    viewer.addEventListener('error', () => {
      if (token !== splineLoadToken || state.stageMode !== 'spline-url' || state.splinePaused) return;
      clearTimeout(splineLoadTimer);
      setStageCardAttrs('spline-url', 'fallback', '無法載入 .splinecode，已切換為備援視覺');
    });

    if (mount) mount.appendChild(viewer);

    splineLoadTimer = setTimeout(() => {
      if (token !== splineLoadToken || state.stageMode !== 'spline-url' || state.splinePaused) return;
      const hasCanvas = viewer.shadowRoot && viewer.shadowRoot.querySelector('canvas');
      if (hasCanvas && hasCanvas.width > 0) markReady();
      else setStageCardAttrs('spline-url', 'fallback', '場景連線逾時，已維持空間網格備援視覺');
    }, 10000);
  }).catch(() => {
    if (token !== splineLoadToken || state.stageMode !== 'spline-url' || state.splinePaused) return;
    setStageCardAttrs('spline-url', 'fallback', '離線或外部 CDN 受限，已切換為備援視覺');
  });
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  const btn = document.getElementById('sp-btn-theme');
  if (btn) {
    btn.setAttribute('aria-pressed', state.theme === 'dark' ? 'true' : 'false');
    btn.textContent = state.theme === 'dark' ? '☀️ 暖米白淺色' : '🌙 護眼深灰暖光';
  }
  if (studio) studio.setTheme(state.theme);
}

function setConnStatus(mode, text) {
  const pill = document.getElementById('sp-conn-pill');
  const label = document.getElementById('sp-conn-label');
  if (pill) {
    pill.classList.remove('online', 'polling', 'offline');
    pill.classList.add(mode);
  }
  if (label) label.textContent = text;
}

function countAgentTasks(agentId) {
  const c = { todo: 0, in_progress: 0, blocked: 0, done: 0 };
  ((state.data && state.data.tasks) || []).forEach((t) => {
    if (t.agentId === agentId && c[t.status] !== undefined) c[t.status] += 1;
  });
  return c;
}

function pickFeaturedTask(agentId) {
  const prioRank = { P0: 0, P1: 1, P2: 2 };
  const mine = ((state.data && state.data.tasks) || []).filter((t) => t.agentId === agentId);
  if (!mine.length) return null;
  function stageRank(t) {
    if (t.status === 'blocked') return 0;
    if (t.status === 'in_progress') return 1;
    if (t.status === 'todo' && t.dispatch === 'queued') return 2;
    if (t.status === 'todo') return 3;
    return 4;
  }
  mine.sort((a, b) => {
    const sr = stageRank(a) - stageRank(b);
    if (sr !== 0) return sr;
    if (a.status !== 'done') {
      const pr = (prioRank[a.priority] ?? 9) - (prioRank[b.priority] ?? 9);
      if (pr !== 0) return pr;
    }
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
  return mine[0];
}

function taskBubbleMeta(task, fallbackAgent) {
  if (!task) {
    const st = (fallbackAgent && fallbackAgent.status) || 'idle';
    return { cls: st, icon: st === 'working' ? '⚡' : '☕', id: '待命', title: (fallbackAgent && fallbackAgent.statusText) || '待命中' };
  }
  if (task.status === 'blocked') return { cls: 'blocked', icon: '❗', id: task.id, title: task.title };
  if (task.status === 'in_progress') return { cls: 'working', icon: '⚡', id: task.id, title: task.title };
  if (task.status === 'todo' && task.dispatch === 'queued') return { cls: 'queued', icon: '🚀', id: task.id, title: task.title };
  if (task.status === 'todo') return { cls: 'idle', icon: '📌', id: task.id, title: task.title };
  return { cls: 'done', icon: '✅', id: task.id, title: task.title };
}

function statusBadgeMeta(status) {
  if (status === 'working') return { cls: 'st-working', text: '⚡ 作業中' };
  if (status === 'blocked') return { cls: 'st-blocked', text: '❗ 卡關' };
  if (status === 'done') return { cls: 'st-done', text: '✅ 完工' };
  return { cls: 'st-idle', text: '☕ 待機' };
}

function zoneLabel(zone) {
  if (zone === 'command') return '指揮總管';
  if (zone === 'portal') return '入口各站';
  if (zone === 'finlab') return 'FinLab 主站';
  return zone || '全局';
}

function renderAgentDock() {
  const dockEl = document.getElementById('sp-agent-list');
  const summaryEl = document.getElementById('sp-dock-summary');
  if (!dockEl || !state.data) return;

  const agents = state.data.agents || [];
  if (summaryEl) {
    summaryEl.textContent = state.selectedAgentId
      ? '已聚焦單一成員（再點一次或按「🌐 全局視角」取消）'
      : '共 ' + agents.length + ' 位成員即時追蹤';
  }

  dockEl.innerHTML = agents.map((a) => {
    const c = countAgentTasks(a.id);
    const meta = statusBadgeMeta(a.status);
    const isSel = state.selectedAgentId === a.id;
    const badgeName = a.id === 'intern-agent' ? '實習生-TONG' : a.name;
    const avHtml = window.CLAY_SPRITES ? window.CLAY_SPRITES.avatar(a.spriteKey, a.name, 'sp-agent-avatar') : '';
    return (
      '<button type="button" class="sp-agent-pill' + (isSel ? ' selected' : '') + '" data-agent-id="' + esc(a.id) + '" style="--agent-accent:' + esc(a.accentColor || '#38bdf8') + '" aria-pressed="' + (isSel ? 'true' : 'false') + '">' +
        '<div class="sp-agent-top">' +
          '<span class="sp-agent-id-row">' + avHtml + '<span class="sp-agent-name">' + esc(badgeName) + '</span></span>' +
          '<span class="sp-agent-status-badge ' + esc(meta.cls) + '">' + esc(meta.text) + '</span>' +
        '</div>' +
        '<div class="sp-agent-role">' + esc(a.roleTitle) + '</div>' +
        '<div class="sp-agent-counts">進 ' + (c.in_progress + c.blocked) + ' · 待 ' + c.todo + ' · 完 ' + c.done + '</div>' +
      '</button>'
    );
  }).join('');

  dockEl.querySelectorAll('.sp-agent-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-agent-id');
      state.selectedAgentId = (state.selectedAgentId === id) ? null : id;
      renderDashboardData();
    });
  });
}

function renderInspector() {
  const box = document.getElementById('sp-inspector');
  if (!box || !state.data) return;

  if (!state.selectedAgentId) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }

  const agent = (state.data.agents || []).find((a) => a.id === state.selectedAgentId);
  if (!agent) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }

  const c = countAgentTasks(agent.id);
  const inspAv = window.CLAY_SPRITES ? window.CLAY_SPRITES.avatar(agent.spriteKey, agent.name, 'sp-agent-avatar') : '';
  box.hidden = false;
  box.innerHTML =
    '<div class="sp-insp-meta">' +
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">' + inspAv + '<span><strong>' + esc(agent.name) + '</strong>（' + esc(agent.roleTitle) + ' · ' + esc(zoneLabel(agent.zone)) + '） · 狀態：<code>' + esc(agent.statusText || '待命') + '</code></span></div>' +
      '<div>負責範圍：<code>' + esc(agent.paths || '—') + '</code> · Worktree：<code>' + esc(agent.worktree || '—') + '</code> · 部署：<code>' + esc(agent.deployCmd || '—') + '</code></div>' +
    '</div>' +
    '<div class="sp-insp-actions">' +
      '<span class="sp-pill sp-doing">進行中 ' + (c.in_progress + c.blocked) + '</span>' +
      '<span class="sp-pill sp-todo">待辦 ' + c.todo + '</span>' +
      '<span class="sp-pill sp-done">已完成 ' + c.done + '</span>' +
      '<button type="button" class="sp-btn" id="sp-clear-agent-btn">顯示全部成員</button>' +
    '</div>';

  const clearBtn = document.getElementById('sp-clear-agent-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      state.selectedAgentId = null;
      if (studio) studio.resetView();
      renderDashboardData();
    });
  }
}

function renderBoard() {
  if (!state.data) return;
  const agentMap = {};
  (state.data.agents || []).forEach((a) => { agentMap[a.id] = a; });
  const kw = state.keyword.trim().toLowerCase();

  const filtered = (state.data.tasks || []).filter((t) => {
    if (state.selectedAgentId && t.agentId !== state.selectedAgentId) return false;
    if (state.quickFilter === 'p01' && t.priority !== 'P0' && t.priority !== 'P1') return false;
    if (state.quickFilter === 'doing' && t.status !== 'in_progress' && t.status !== 'blocked') return false;
    if (state.quickFilter === 'blocked' && t.status !== 'blocked') return false;
    if (state.quickFilter === 'queued' && !(t.status === 'todo' && t.dispatch === 'queued')) return false;
    if (kw) {
      const hay = (t.title + ' ' + t.description + ' ' + t.site + ' ' + (t.tags || []).join(' ') + ' ' + (agentMap[t.agentId] ? agentMap[t.agentId].name : '')).toLowerCase();
      if (hay.indexOf(kw) === -1) return false;
    }
    return true;
  });

  function cardHtml(t) {
    const a = agentMap[t.agentId] || { name: t.agentId, spriteKey: 'foreman', accentColor: '#38bdf8' };
    const expanded = !!state.expandedTaskIds[t.id];
    const isBlocked = t.status === 'blocked';
    const isApprovedQueued = t.approval === 'approved' && t.dispatch === 'queued';
    const isQueued = (t.status === 'todo' && t.dispatch === 'queued') || isApprovedQueued;

    let statusTag = '';
    if (isBlocked) statusTag = '<span class="sp-state-tag blocked">❗ 待核准 / 卡關</span>';
    else if (isApprovedQueued) statusTag = '<span class="sp-state-tag approved">✅ 已核准待執行</span>';
    else if (isQueued) statusTag = '<span class="sp-state-tag">🚀 等待派工</span>';

    const actionsHtml = (state.apiConnected && t.hasReport)
      ? '<div class="sp-task-actions"><button type="button" class="sp-btn sp-btn-sm" data-report-task-id="' + esc(t.id) + '">📄 查看報告</button></div>'
      : '';
    const cardAv = window.CLAY_SPRITES ? window.CLAY_SPRITES.avatar(a.spriteKey, a.name, 'sp-assignee-avatar') : ('<span class="sp-assignee-dot" style="background:' + esc(a.accentColor || '#38bdf8') + '"></span>');

    return (
      '<article class="sp-task-card' + (expanded ? '' : ' collapsed') + (isBlocked ? ' is-blocked' : '') + '" data-task-id="' + esc(t.id) + '" style="border-left-color:' + esc(isBlocked ? '#f87171' : (a.accentColor || '#38bdf8')) + '">' +
        '<div class="sp-task-top">' +
          '<div><span class="sp-prio sp-prio-' + esc(t.priority) + '">' + esc(t.priority) + '</span>' + statusTag + '</div>' +
          '<span class="sp-task-id">' + esc(t.id) + ' · ' + esc(t.site) + '</span>' +
        '</div>' +
        '<h3 class="sp-task-title">' + esc(t.title) + '</h3>' +
        '<p class="sp-task-desc">' + esc(t.description || '無額外描述') + '</p>' +
        '<div class="sp-task-foot">' +
          '<span class="sp-assignee">' + cardAv + '<span>' + esc(a.name) + '</span></span>' +
          '<div class="sp-tags">' + (t.tags || []).map((tg) => '<span class="sp-tag">' + esc(tg) + '</span>').join('') + '</div>' +
        '</div>' +
        actionsHtml +
      '</article>'
    );
  }

  const cols = [
    { keys: ['todo'], listId: 'sp-col-todo', countId: 'sp-cnt-todo' },
    { keys: ['blocked', 'in_progress'], listId: 'sp-col-doing', countId: 'sp-cnt-doing' },
    { keys: ['done'], listId: 'sp-col-done', countId: 'sp-cnt-done' }
  ];

  cols.forEach((col) => {
    const items = filtered.filter((t) => col.keys.indexOf(t.status) !== -1);
    if (col.listId === 'sp-col-todo') {
      items.sort((a, b) => (a.dispatch === 'queued' && b.dispatch !== 'queued' ? -1 : (a.dispatch !== 'queued' && b.dispatch === 'queued' ? 1 : 0)));
    }
    if (col.listId === 'sp-col-doing') {
      items.sort((a, b) => (a.status === 'blocked' && b.status !== 'blocked' ? -1 : (a.status !== 'blocked' && b.status === 'blocked' ? 1 : 0)));
    }
    document.getElementById(col.countId).textContent = items.length;
    document.getElementById(col.listId).innerHTML = items.length
      ? items.map(cardHtml).join('')
      : '<div class="sp-empty-msg">目前沒有符合條件的工作</div>';
  });

  document.querySelectorAll('.sp-task-card').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target && e.target.closest('button')) return;
      const tid = card.getAttribute('data-task-id');
      state.expandedTaskIds[tid] = !state.expandedTaskIds[tid];
      card.classList.toggle('collapsed', !state.expandedTaskIds[tid]);
    });
  });

  document.querySelectorAll('[data-report-task-id]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openReportModal(btn.getAttribute('data-report-task-id'));
    });
  });
}

function renderStatsAndLog() {
  if (!state.data) return;
  const tasks = state.data.tasks || [];
  const agents = state.data.agents || [];
  const queued = tasks.filter((t) => (t.status === 'todo' && t.dispatch === 'queued') || (t.approval === 'approved' && t.dispatch === 'queued')).length;
  const blocked = tasks.filter((t) => t.status === 'blocked').length;
  const doing = tasks.filter((t) => t.status === 'in_progress').length;
  const todo = tasks.filter((t) => t.status === 'todo').length;
  const done = tasks.filter((t) => t.status === 'done').length;

  const qEl = document.getElementById('sp-stat-queued');
  if (qEl) { qEl.style.display = queued > 0 ? 'inline-flex' : 'none'; qEl.textContent = '🚀 待派工 ' + queued; }
  const bEl = document.getElementById('sp-stat-blocked');
  if (bEl) { bEl.style.display = blocked > 0 ? 'inline-flex' : 'none'; bEl.textContent = '❗ 卡關 ' + blocked; }
  document.getElementById('sp-stat-doing').textContent = '⚡ 進行中 ' + doing;
  document.getElementById('sp-stat-todo').textContent = '📌 待辦 ' + todo;
  document.getElementById('sp-stat-done').textContent = '✅ 已完成 ' + done;
  document.getElementById('sp-stat-members').textContent = '👥 ' + agents.length + ' 位成員';

  const revText = (state.data.meta && state.data.meta.revision != null) ? (' · Rev #' + state.data.meta.revision) : '';
  document.getElementById('sp-meta-updated').textContent = '最後更新：' + (state.data.meta ? state.data.meta.updatedAt : '—') + revText;

  const agentMap = {};
  agents.forEach((a) => { agentMap[a.id] = a; });
  const logs = state.data.activityLog || [];
  document.getElementById('sp-activity-log').innerHTML = logs.map((l) => {
    const a = agentMap[l.agentId];
    return (
      '<div class="sp-log-item">' +
        '<div class="sp-log-meta"><span>' + esc(l.time) + '</span><span class="sp-log-action">[' + esc(l.action) + ']</span><span>' + esc(a ? a.name : l.agentId) + '</span></div>' +
        '<div class="sp-log-msg">' + esc(l.message) + '</div>' +
      '</div>'
    );
  }).join('') || '<div class="sp-empty-msg">尚無紀錄</div>';
}

function renderDashboardData() {
  applyTheme();
  if (studio) studio.updateData(state.data, state.selectedAgentId);
  renderAgentDock();
  renderInspector();
  renderBoard();
  renderStatsAndLog();
}

function renderInlineMd(text) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s;
}

function renderSimpleMarkdown(md) {
  const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let inUl = false, inOl = false, i = 0;
  function closeLists() {
    if (inUl) { html.push('</ul>'); inUl = false; }
    if (inOl) { html.push('</ol>'); inOl = false; }
  }
  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) { closeLists(); i += 1; continue; }
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      closeLists();
      const headers = trimmed.split('|').slice(1, -1).map((c) => '<th>' + renderInlineMd(c.trim()) + '</th>').join('');
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().split('|').slice(1, -1).map((c) => '<td>' + renderInlineMd(c.trim()) + '</td>').join('');
        rows.push('<tr>' + cells + '</tr>');
        i += 1;
      }
      html.push('<table><thead><tr>' + headers + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>');
      continue;
    }
    if (trimmed.startsWith('### ')) { closeLists(); html.push('<h3>' + renderInlineMd(trimmed.slice(4)) + '</h3>'); i += 1; continue; }
    if (trimmed.startsWith('## ')) { closeLists(); html.push('<h2>' + renderInlineMd(trimmed.slice(3)) + '</h2>'); i += 1; continue; }
    if (trimmed.startsWith('# ')) { closeLists(); html.push('<h1>' + renderInlineMd(trimmed.slice(2)) + '</h1>'); i += 1; continue; }
    if (/^[-*]\s+/.test(trimmed)) {
      if (inOl) { html.push('</ol>'); inOl = false; }
      if (!inUl) { html.push('<ul>'); inUl = true; }
      html.push('<li>' + renderInlineMd(trimmed.replace(/^[-*]\s+/, '')) + '</li>');
      i += 1;
      continue;
    }
    if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) { html.push('</ul>'); inUl = false; }
      if (!inOl) { html.push('<ol>'); inOl = true; }
      html.push('<li>' + renderInlineMd(trimmed.replace(/^\d+\.\s+/, '')) + '</li>');
      i += 1;
      continue;
    }
    closeLists();
    html.push('<p>' + renderInlineMd(trimmed) + '</p>');
    i += 1;
  }
  closeLists();
  return html.join('\n');
}

function openReportModal(taskId) {
  const modal = document.getElementById('sp-report-modal');
  const titleEl = document.getElementById('sp-report-title');
  const pathEl = document.getElementById('sp-report-path');
  const bodyEl = document.getElementById('sp-report-body');
  if (!modal || !taskId) return;

  titleEl.textContent = '載入 ' + taskId + ' 報告中…';
  pathEl.textContent = '';
  bodyEl.textContent = '載入中…';
  modal.hidden = false;
  modal.setAttribute('aria-hidden', 'false');

  fetch('/api/tasks/' + encodeURIComponent(taskId) + '/report?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => { if (!r.ok) throw new Error('查無此工作的報告內容'); return r.json(); })
    .then((d) => {
      titleEl.textContent = '📄 ' + d.taskId + ' — ' + d.title;
      pathEl.textContent = d.filePath || '儲存於 MongoDB (agent_dashboard.tasks)';
      bodyEl.innerHTML = renderSimpleMarkdown(d.markdown);
    })
    .catch((err) => {
      titleEl.textContent = '無法載入報告';
      bodyEl.textContent = err.message;
    });
}

function closeReportModal() {
  const modal = document.getElementById('sp-report-modal');
  if (!modal) return;
  modal.hidden = true;
  modal.setAttribute('aria-hidden', 'true');
}

function openSplineModal() {
  const modal = document.getElementById('sp-spline-modal');
  const errEl = document.getElementById('sp-url-error');
  const closeBtn = document.getElementById('sp-btn-modal-close');
  if (!modal) return;
  syncStageHeaders(getConfiguredSplineUrl());
  if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
  modal.hidden = false;
  modal.setAttribute('aria-hidden', 'false');
  if (closeBtn) closeBtn.focus();
}

function closeSplineModal() {
  const modal = document.getElementById('sp-spline-modal');
  if (!modal) return;
  modal.hidden = true;
  modal.setAttribute('aria-hidden', 'true');
}

function fetchApiState() {
  if (!isHttp) return Promise.resolve(false);
  return fetch('/api/state?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (d && d.agents) {
        state.apiConnected = true;
        state.data = d;
        renderDashboardData();
        if (!state.sseConnected) {
          setConnStatus('polling', state.storageLabel === 'cloud' ? '☁️ 雲端 MongoDB 已連線' : 'MongoDB 已連線');
        }
        document.getElementById('sp-live-note').textContent = state.storageLabel === 'cloud'
          ? '☁️ 雲端主機 MongoDB · SSE 即時同步'
          : '本機 MongoDB · SSE 即時同步';
        return true;
      }
      return false;
    })
    .catch(() => false);
}

function checkAuthStatus() {
  if (!isHttp) return Promise.resolve();
  return fetch('/api/auth/status?t=' + Date.now(), { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d) return;
      state.storageLabel = d.storage || 'local';
      const badge = document.getElementById('sp-storage-badge');
      if (badge) {
        badge.textContent = state.storageLabel === 'cloud' ? '☁️ 雲端 MongoDB 即時驅動' : 'MongoDB 即時驅動';
      }
    })
    .catch(() => {});
}

function connectSse() {
  if (!isHttp || typeof EventSource === 'undefined') return;
  if (eventSource) {
    try { eventSource.close(); } catch (e) {}
  }
  try {
    eventSource = new EventSource('/api/events');
    eventSource.addEventListener('hello', () => {
      state.apiConnected = true;
      state.sseConnected = true;
      setConnStatus('online', state.storageLabel === 'cloud' ? '☁️ 雲端即時連線' : 'MongoDB 即時連線');
    });
    eventSource.addEventListener('state_changed', (ev) => {
      try {
        const payload = JSON.parse(ev.data);
        if (payload && payload.state) {
          state.apiConnected = true;
          state.sseConnected = true;
          state.data = payload.state;
          setConnStatus('online', state.storageLabel === 'cloud' ? '☁️ 雲端即時連線' : 'MongoDB 即時連線');
          renderDashboardData();
        }
      } catch (err) {}
    });
    eventSource.onerror = () => {
      state.sseConnected = false;
      if (state.apiConnected) setConnStatus('polling', '重連中（輪詢備援）');
    };
  } catch (e) {}
}

function init() {
  applyTheme();
  renderDashboardData();
  applyStage();

  document.getElementById('sp-btn-theme').addEventListener('click', () => {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(LS_THEME, state.theme); } catch (e) {}
    applyTheme();
  });

  document.getElementById('sp-btn-refresh').addEventListener('click', () => {
    if (isHttp) fetchApiState();
    else location.reload();
  });

  document.getElementById('sp-btn-demo').addEventListener('click', () => {
    if (studio) studio.toggleLifecycleDemo();
  });

  document.getElementById('sp-btn-reset-cam').addEventListener('click', () => {
    state.selectedAgentId = null;
    if (studio) studio.resetView();
    renderDashboardData();
  });

  document.getElementById('sp-btn-active-pipes').addEventListener('click', (e) => {
    state.activeOnly = !state.activeOnly;
    if (studio) studio.setActiveOnly(state.activeOnly);
    const btn = e.currentTarget;
    btn.classList.toggle('active', state.activeOnly);
    btn.textContent = state.activeOnly ? '⚡ 只看活躍管線' : '⚡ 全部管線';
  });

  document.getElementById('sp-btn-stage-toggle').addEventListener('click', () => {
    state.splinePaused = !state.splinePaused;
    applyStage();
  });

  document.getElementById('sp-btn-spline-config').addEventListener('click', openSplineModal);
  document.getElementById('sp-btn-stage-config').addEventListener('click', openSplineModal);
  document.getElementById('sp-btn-modal-close').addEventListener('click', closeSplineModal);
  document.getElementById('sp-btn-modal-done').addEventListener('click', closeSplineModal);

  document.getElementById('sp-spline-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSplineModal();
  });

  document.getElementById('sp-btn-mode-studio').addEventListener('click', () => {
    try { localStorage.removeItem(LS_SPLINE_URL); } catch (e) {}
    state.splinePaused = false;
    applyStage();
    closeSplineModal();
  });

  document.getElementById('sp-btn-dock-toggle').addEventListener('click', () => {
    state.dockCollapsed = !state.dockCollapsed;
    const dockSec = document.getElementById('sp-dock-section');
    const btn = document.getElementById('sp-btn-dock-toggle');
    if (dockSec) dockSec.classList.toggle('is-collapsed', state.dockCollapsed);
    if (btn) {
      btn.setAttribute('aria-expanded', state.dockCollapsed ? 'false' : 'true');
      btn.textContent = state.dockCollapsed ? '展開成員列' : '收合成員列';
    }
  });

  document.querySelectorAll('.sp-preset-btn[data-sp-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-sp-preset');
      const preset = SPLINE_PRESETS.find((p) => p.key === key);
      if (!preset) return;
      try { localStorage.setItem(LS_SPLINE_URL, preset.url); } catch (e) {}
      const errEl = document.getElementById('sp-url-error');
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
      state.splinePaused = false;
      applyStage();
    });
  });

  document.getElementById('sp-spline-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('sp-custom-url');
    const errEl = document.getElementById('sp-url-error');
    const validUrl = normalizeSplineUrl(inp ? inp.value : '');
    if (!validUrl) {
      if (errEl) {
        errEl.textContent = '請輸入有效的 https://...splinecode 網址，或 ./team.splinecode 相對檔名';
        errEl.hidden = false;
      }
      return;
    }
    if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
    try { localStorage.setItem(LS_SPLINE_URL, validUrl); } catch (err) {}
    state.splinePaused = false;
    applyStage();
    closeSplineModal();
  });

  document.getElementById('sp-btn-reset-url').addEventListener('click', () => {
    try { localStorage.removeItem(LS_SPLINE_URL); } catch (e) {}
    const errEl = document.getElementById('sp-url-error');
    if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
    state.splinePaused = false;
    applyStage();
  });

  document.getElementById('sp-report-close-btn').addEventListener('click', closeReportModal);
  document.getElementById('sp-report-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeReportModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const spModal = document.getElementById('sp-spline-modal');
    const rpModal = document.getElementById('sp-report-modal');
    if (spModal && !spModal.hidden) closeSplineModal();
    if (rpModal && !rpModal.hidden) closeReportModal();
  });

  document.querySelectorAll('.sp-chip[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.sp-chip[data-filter]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.quickFilter = btn.getAttribute('data-filter') || 'all';
      if (state.quickFilter === 'all') state.selectedAgentId = null;
      renderDashboardData();
    });
  });

  document.getElementById('sp-search').addEventListener('input', (e) => {
    state.keyword = e.target.value;
    renderBoard();
  });

  if (isHttp) {
    checkAuthStatus().then(fetchApiState).then((ok) => {
      if (ok && state.apiConnected) connectSse();
    });
    setInterval(() => {
      if (!state.sseConnected) fetchApiState();
    }, 10000);
  } else {
    setConnStatus('offline', '離線快取模式');
    document.getElementById('sp-live-note').textContent = '離線靜態預覽模式';
  }
}

document.addEventListener('DOMContentLoaded', init);
