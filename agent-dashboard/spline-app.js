// Standalone Spline 3D Spatial Work Dashboard (MongoDB + SSE + Configurable Spline Scene)
(function () {
  var LS_THEME = 'frank.splineDash.theme.v1';
  var LS_SPLINE_URL = 'frank.splineDash.splineUrl.v1';
  var SPLINE_VIEWER_CDN = 'https://unpkg.com/@splinetool/viewer@1.9.82/build/spline-viewer.js';

  var SPLINE_PRESETS = [
    {
      key: 'grid',
      name: '空間幾何矩陣（預設）',
      url: 'https://prod.spline.design/DGI6oWLNcrhyDwvi/scene.splinecode'
    },
    {
      key: 'robot',
      name: 'AI 互動機器人',
      url: 'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode'
    },
    {
      key: 'axis',
      name: '建築座標核心',
      url: 'https://prod.spline.design/6Wq1Q7YGyM-iab9i/scene.splinecode'
    },
    {
      key: 'cube',
      name: '極簡立體方塊',
      url: 'https://prod.spline.design/LEvjG3OETYd2GsRw/scene.splinecode'
    }
  ];

  var isHttp = (location.protocol === 'http:' || location.protocol === 'https:');

  var savedTheme = null;
  try { savedTheme = localStorage.getItem(LS_THEME); } catch (e) {}

  var state = {
    data: window.AGENT_DASHBOARD_DATA || null,
    theme: (savedTheme === 'light' || savedTheme === 'dark') ? savedTheme : 'dark',
    storageLabel: 'local',
    apiConnected: false,
    sseConnected: false,
    selectedAgentId: null,
    quickFilter: 'all',
    keyword: '',
    expandedTaskIds: {},
    dockCollapsed: false,
    splinePaused: Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  };

  var eventSource = null;
  var splineScriptPromise = null;
  var splineLoadToken = 0;
  var splineLoadTimer = null;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function normalizeSplineUrl(raw) {
    if (typeof raw !== 'string') return null;
    var trimmed = raw.trim();
    if (!trimmed || /[\s<>"'`]/.test(trimmed)) return null;
    if (trimmed.indexOf('..') !== -1) return null;

    if (/^(?:\.\/|\/)[A-Za-z0-9._\/-]+\.splinecode(?:\?[A-Za-z0-9=&._%-]+)?$/i.test(trimmed)) {
      return trimmed;
    }

    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return null;
      if (!/\.splinecode$/i.test(parsed.pathname)) return null;
      return parsed.href;
    } catch (e) {
      return null;
    }
  }

  function findPresetByUrl(url) {
    return SPLINE_PRESETS.find(function (p) { return p.url === url; }) || null;
  }

  function getActiveSplineUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromQuery = normalizeSplineUrl(params.get('spline') || '');
      if (fromQuery) return fromQuery;
    } catch (e) {}

    try {
      var fromStorage = normalizeSplineUrl(localStorage.getItem(LS_SPLINE_URL) || '');
      if (fromStorage) return fromStorage;
    } catch (e) {}

    return SPLINE_PRESETS[0].url;
  }

  function supportsWebGL() {
    try {
      var c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (e) {
      return false;
    }
  }

  function setSplineState(mode, msg) {
    var card = document.getElementById('sp-stage-card');
    var statusEl = document.getElementById('sp-status-text');
    var toggleBtn = document.getElementById('sp-btn-stage-toggle');
    if (card) card.setAttribute('data-spline-state', mode);
    if (statusEl && msg) statusEl.textContent = msg;
    if (toggleBtn) {
      var paused = mode === 'paused';
      toggleBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      toggleBtn.textContent = paused ? '啟用 3D' : '暫停 3D';
    }
  }

  function syncSplineLabels(url) {
    var preset = findPresetByUrl(url);
    var titleEl = document.getElementById('sp-scene-title');
    var urlLabelEl = document.getElementById('sp-scene-url-label');
    var customInp = document.getElementById('sp-custom-url');

    if (titleEl) {
      titleEl.textContent = 'Spline 3D 空間舞台 · ' + (preset ? preset.name : '自訂模型');
    }
    if (urlLabelEl) {
      urlLabelEl.textContent = preset ? ('preset: ' + preset.key + ' · ' + preset.url) : ('custom: ' + url);
    }
    if (customInp) {
      customInp.value = url;
    }
    document.querySelectorAll('.sp-preset-btn[data-sp-preset]').forEach(function (btn) {
      var key = btn.getAttribute('data-sp-preset');
      btn.classList.toggle('is-active', Boolean(preset && preset.key === key));
    });
  }

  function ensureSplineViewerScript() {
    if (typeof window.customElements !== 'undefined' && window.customElements.get('spline-viewer')) {
      return Promise.resolve();
    }
    if (splineScriptPromise) return splineScriptPromise;

    splineScriptPromise = new Promise(function (resolve, reject) {
      var settled = false;
      var timeoutId = setTimeout(function () {
        if (settled) return;
        settled = true;
        splineScriptPromise = null;
        reject(new Error('Spline Viewer 載入逾時'));
      }, 8000);

      var script = document.createElement('script');
      script.type = 'module';
      script.src = SPLINE_VIEWER_CDN;
      script.async = true;

      script.addEventListener('load', function () {
        if (typeof window.customElements !== 'undefined' && window.customElements.whenDefined) {
          window.customElements.whenDefined('spline-viewer').then(function () {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            resolve();
          }).catch(function (err) {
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

      script.addEventListener('error', function () {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        splineScriptPromise = null;
        reject(new Error('離線或無法載入 Spline CDN'));
      });

      document.head.appendChild(script);
    });

    return splineScriptPromise;
  }

  function mountSplineScene(url) {
    splineLoadToken += 1;
    var token = splineLoadToken;
    clearTimeout(splineLoadTimer);

    syncSplineLabels(url);
    var mount = document.getElementById('sp-mount');
    if (!mount) return;
    mount.innerHTML = '';

    if (state.splinePaused) {
      setSplineState('paused', '已暫停 3D 渲染（省電網格模式）');
      return;
    }

    if (!supportsWebGL()) {
      setSplineState('fallback', '目前瀏覽環境不支援 WebGL，已切換為空間網格備援視覺');
      return;
    }

    setSplineState('loading', '正在連線 Spline 3D 空間場景…');

    ensureSplineViewerScript().then(function () {
      if (token !== splineLoadToken || state.splinePaused) return;

      var viewer = document.createElement('spline-viewer');
      viewer.setAttribute('url', url);
      viewer.setAttribute('loading-anim-type', 'none');

      var markReady = function () {
        if (token !== splineLoadToken || state.splinePaused) return;
        clearTimeout(splineLoadTimer);
        setSplineState('ready', 'Spline 3D 空間場景已就緒');
      };

      viewer.addEventListener('load-complete', markReady);
      viewer.addEventListener('error', function () {
        if (token !== splineLoadToken || state.splinePaused) return;
        clearTimeout(splineLoadTimer);
        setSplineState('fallback', '場景檔案載入失敗，已維持空間網格備援視覺');
      });

      mount.appendChild(viewer);

      splineLoadTimer = setTimeout(function () {
        if (token !== splineLoadToken || state.splinePaused) return;
        var hasCanvas = viewer.shadowRoot && viewer.shadowRoot.querySelector('canvas');
        if (hasCanvas && hasCanvas.width > 0) {
          markReady();
        } else {
          setSplineState('fallback', '場景連線逾時，已自動切換為空間網格備援視覺');
        }
      }, 10000);
    }).catch(function () {
      if (token !== splineLoadToken || state.splinePaused) return;
      setSplineState('fallback', '離線或外部資源受限，已自動切換為空間網格備援視覺');
    });
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var btn = document.getElementById('sp-btn-theme');
    if (btn) {
      btn.setAttribute('aria-pressed', state.theme === 'dark' ? 'true' : 'false');
      btn.textContent = state.theme === 'dark' ? '☀️ 淺色模式' : '🌙 深色模式';
    }
  }

  function setConnStatus(mode, text) {
    var pill = document.getElementById('sp-conn-pill');
    var label = document.getElementById('sp-conn-label');
    if (pill) {
      pill.classList.remove('online', 'polling', 'offline');
      pill.classList.add(mode);
    }
    if (label) label.textContent = text;
  }

  function countAgentTasks(agentId) {
    var c = { todo: 0, in_progress: 0, blocked: 0, done: 0 };
    ((state.data && state.data.tasks) || []).forEach(function (t) {
      if (t.agentId === agentId && c[t.status] !== undefined) c[t.status] += 1;
    });
    return c;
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
    var dockEl = document.getElementById('sp-agent-list');
    var summaryEl = document.getElementById('sp-dock-summary');
    if (!dockEl || !state.data) return;

    var agents = state.data.agents || [];
    if (summaryEl) {
      summaryEl.textContent = state.selectedAgentId
        ? '已篩選單一成員（再點一次可取消）'
        : '共 ' + agents.length + ' 位成員即時追蹤';
    }

    dockEl.innerHTML = agents.map(function (a) {
      var c = countAgentTasks(a.id);
      var meta = statusBadgeMeta(a.status);
      var isSel = state.selectedAgentId === a.id;
      return (
        '<button type="button" class="sp-agent-pill' + (isSel ? ' selected' : '') + '" data-agent-id="' + esc(a.id) + '" style="--agent-accent:' + esc(a.accentColor || '#38bdf8') + '" aria-pressed="' + (isSel ? 'true' : 'false') + '">' +
          '<div class="sp-agent-top">' +
            '<span class="sp-agent-name">' + esc(a.name) + '</span>' +
            '<span class="sp-agent-status-badge ' + esc(meta.cls) + '">' + esc(meta.text) + '</span>' +
          '</div>' +
          '<div class="sp-agent-role">' + esc(a.roleTitle) + '</div>' +
          '<div class="sp-agent-counts">進 ' + (c.in_progress + c.blocked) + ' · 待 ' + c.todo + ' · 完 ' + c.done + '</div>' +
        '</button>'
      );
    }).join('');

    dockEl.querySelectorAll('.sp-agent-pill').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-agent-id');
        state.selectedAgentId = (state.selectedAgentId === id) ? null : id;
        renderDashboardData();
      });
    });
  }

  function renderInspector() {
    var box = document.getElementById('sp-inspector');
    if (!box || !state.data) return;

    if (!state.selectedAgentId) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    var agent = (state.data.agents || []).find(function (a) { return a.id === state.selectedAgentId; });
    if (!agent) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }

    var c = countAgentTasks(agent.id);
    box.hidden = false;
    box.innerHTML =
      '<div class="sp-insp-meta">' +
        '<div><strong>' + esc(agent.name) + '</strong>（' + esc(agent.roleTitle) + ' · ' + esc(zoneLabel(agent.zone)) + '） · 狀態：<code>' + esc(agent.statusText || '待命') + '</code></div>' +
        '<div>負責範圍：<code>' + esc(agent.paths || '—') + '</code> · Worktree：<code>' + esc(agent.worktree || '—') + '</code> · 部署：<code>' + esc(agent.deployCmd || '—') + '</code></div>' +
      '</div>' +
      '<div class="sp-insp-actions">' +
        '<span class="sp-pill sp-doing">進行中 ' + (c.in_progress + c.blocked) + '</span>' +
        '<span class="sp-pill sp-todo">待辦 ' + c.todo + '</span>' +
        '<span class="sp-pill sp-done">已完成 ' + c.done + '</span>' +
        '<button type="button" class="sp-btn" id="sp-clear-agent-btn">顯示全部成員</button>' +
      '</div>';

    var clearBtn = document.getElementById('sp-clear-agent-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        state.selectedAgentId = null;
        renderDashboardData();
      });
    }
  }

  function renderBoard() {
    if (!state.data) return;
    var agentMap = {};
    (state.data.agents || []).forEach(function (a) { agentMap[a.id] = a; });
    var kw = state.keyword.trim().toLowerCase();

    var filtered = (state.data.tasks || []).filter(function (t) {
      if (state.selectedAgentId && t.agentId !== state.selectedAgentId) return false;
      if (state.quickFilter === 'p01' && t.priority !== 'P0' && t.priority !== 'P1') return false;
      if (state.quickFilter === 'doing' && t.status !== 'in_progress' && t.status !== 'blocked') return false;
      if (state.quickFilter === 'blocked' && t.status !== 'blocked') return false;
      if (state.quickFilter === 'queued' && !(t.status === 'todo' && t.dispatch === 'queued')) return false;
      if (kw) {
        var hay = (t.title + ' ' + t.description + ' ' + t.site + ' ' + (t.tags || []).join(' ') + ' ' + (agentMap[t.agentId] ? agentMap[t.agentId].name : '')).toLowerCase();
        if (hay.indexOf(kw) === -1) return false;
      }
      return true;
    });

    function cardHtml(t) {
      var a = agentMap[t.agentId] || { name: t.agentId, accentColor: '#38bdf8' };
      var expanded = !!state.expandedTaskIds[t.id];
      var isBlocked = t.status === 'blocked';
      var isApprovedQueued = t.approval === 'approved' && t.dispatch === 'queued';
      var isQueued = (t.status === 'todo' && t.dispatch === 'queued') || isApprovedQueued;

      var statusTag = '';
      if (isBlocked) statusTag = '<span class="sp-state-tag blocked">❗ 待核准 / 卡關</span>';
      else if (isApprovedQueued) statusTag = '<span class="sp-state-tag approved">✅ 已核准待執行</span>';
      else if (isQueued) statusTag = '<span class="sp-state-tag">🚀 等待派工</span>';

      var actionsHtml = (state.apiConnected && t.hasReport)
        ? '<div class="sp-task-actions"><button type="button" class="sp-btn sp-btn-sm" data-report-task-id="' + esc(t.id) + '">📄 查看報告</button></div>'
        : '';

      return (
        '<article class="sp-task-card' + (expanded ? '' : ' collapsed') + (isBlocked ? ' is-blocked' : '') + '" data-task-id="' + esc(t.id) + '" style="border-left-color:' + esc(isBlocked ? '#f87171' : (a.accentColor || '#38bdf8')) + '">' +
          '<div class="sp-task-top">' +
            '<div><span class="sp-prio sp-prio-' + esc(t.priority) + '">' + esc(t.priority) + '</span>' + statusTag + '</div>' +
            '<span class="sp-task-id">' + esc(t.id) + ' · ' + esc(t.site) + '</span>' +
          '</div>' +
          '<h3 class="sp-task-title">' + esc(t.title) + '</h3>' +
          '<p class="sp-task-desc">' + esc(t.description || '無額外描述') + '</p>' +
          '<div class="sp-task-foot">' +
            '<span class="sp-assignee"><span class="sp-assignee-dot" style="background:' + esc(a.accentColor || '#38bdf8') + '"></span><span>' + esc(a.name) + '</span></span>' +
            '<div class="sp-tags">' + (t.tags || []).map(function (tg) { return '<span class="sp-tag">' + esc(tg) + '</span>'; }).join('') + '</div>' +
          '</div>' +
          actionsHtml +
        '</article>'
      );
    }

    var cols = [
      { keys: ['todo'], listId: 'sp-col-todo', countId: 'sp-cnt-todo' },
      { keys: ['blocked', 'in_progress'], listId: 'sp-col-doing', countId: 'sp-cnt-doing' },
      { keys: ['done'], listId: 'sp-col-done', countId: 'sp-cnt-done' }
    ];

    cols.forEach(function (col) {
      var items = filtered.filter(function (t) { return col.keys.indexOf(t.status) !== -1; });
      if (col.listId === 'sp-col-todo') {
        items.sort(function (a, b) {
          if (a.dispatch === 'queued' && b.dispatch !== 'queued') return -1;
          if (a.dispatch !== 'queued' && b.dispatch === 'queued') return 1;
          return 0;
        });
      }
      if (col.listId === 'sp-col-doing') {
        items.sort(function (a, b) {
          if (a.status === 'blocked' && b.status !== 'blocked') return -1;
          if (a.status !== 'blocked' && b.status === 'blocked') return 1;
          return 0;
        });
      }
      document.getElementById(col.countId).textContent = items.length;
      document.getElementById(col.listId).innerHTML = items.length
        ? items.map(cardHtml).join('')
        : '<div class="sp-empty-msg">目前沒有符合條件的工作</div>';
    });

    document.querySelectorAll('.sp-task-card').forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (e.target && e.target.closest('button')) return;
        var tid = card.getAttribute('data-task-id');
        state.expandedTaskIds[tid] = !state.expandedTaskIds[tid];
        card.classList.toggle('collapsed', !state.expandedTaskIds[tid]);
      });
    });

    document.querySelectorAll('[data-report-task-id]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        openReportModal(btn.getAttribute('data-report-task-id'));
      });
    });
  }

  function renderStatsAndLog() {
    if (!state.data) return;
    var tasks = state.data.tasks || [];
    var agents = state.data.agents || [];
    var queued = tasks.filter(function (t) {
      return (t.status === 'todo' && t.dispatch === 'queued') || (t.approval === 'approved' && t.dispatch === 'queued');
    }).length;
    var blocked = tasks.filter(function (t) { return t.status === 'blocked'; }).length;
    var doing = tasks.filter(function (t) { return t.status === 'in_progress'; }).length;
    var todo = tasks.filter(function (t) { return t.status === 'todo'; }).length;
    var done = tasks.filter(function (t) { return t.status === 'done'; }).length;

    var qEl = document.getElementById('sp-stat-queued');
    if (qEl) {
      qEl.style.display = queued > 0 ? 'inline-flex' : 'none';
      qEl.textContent = '🚀 待派工 ' + queued;
    }
    var bEl = document.getElementById('sp-stat-blocked');
    if (bEl) {
      bEl.style.display = blocked > 0 ? 'inline-flex' : 'none';
      bEl.textContent = '❗ 卡關 ' + blocked;
    }
    document.getElementById('sp-stat-doing').textContent = '⚡ 進行中 ' + doing;
    document.getElementById('sp-stat-todo').textContent = '📌 待辦 ' + todo;
    document.getElementById('sp-stat-done').textContent = '✅ 已完成 ' + done;
    document.getElementById('sp-stat-members').textContent = '👥 ' + agents.length + ' 位成員';

    var revText = (state.data.meta && state.data.meta.revision != null) ? (' · Rev #' + state.data.meta.revision) : '';
    document.getElementById('sp-meta-updated').textContent = '最後更新：' + (state.data.meta ? state.data.meta.updatedAt : '—') + revText;

    var agentMap = {};
    agents.forEach(function (a) { agentMap[a.id] = a; });
    var logs = state.data.activityLog || [];
    document.getElementById('sp-activity-log').innerHTML = logs.map(function (l) {
      var a = agentMap[l.agentId];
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
    renderAgentDock();
    renderInspector();
    renderBoard();
    renderStatsAndLog();
  }

  function renderInlineMd(text) {
    var s = esc(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return s;
  }

  function renderSimpleMarkdown(md) {
    var lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    var html = [];
    var inUl = false;
    var inOl = false;
    var i = 0;

    function closeLists() {
      if (inUl) { html.push('</ul>'); inUl = false; }
      if (inOl) { html.push('</ol>'); inOl = false; }
    }

    while (i < lines.length) {
      var trimmed = lines[i].trim();
      if (!trimmed) { closeLists(); i += 1; continue; }
      if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
        closeLists();
        var headers = trimmed.split('|').slice(1, -1).map(function (c) { return '<th>' + renderInlineMd(c.trim()) + '</th>'; }).join('');
        i += 2;
        var rows = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          var cells = lines[i].trim().split('|').slice(1, -1).map(function (c) { return '<td>' + renderInlineMd(c.trim()) + '</td>'; }).join('');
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
    var modal = document.getElementById('sp-report-modal');
    var titleEl = document.getElementById('sp-report-title');
    var pathEl = document.getElementById('sp-report-path');
    var bodyEl = document.getElementById('sp-report-body');
    if (!modal || !taskId) return;

    titleEl.textContent = '載入 ' + taskId + ' 報告中…';
    pathEl.textContent = '';
    bodyEl.textContent = '載入中…';
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');

    fetch('/api/tasks/' + encodeURIComponent(taskId) + '/report?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('查無此工作的報告內容');
        return r.json();
      })
      .then(function (d) {
        titleEl.textContent = '📄 ' + d.taskId + ' — ' + d.title;
        pathEl.textContent = d.filePath || '儲存於 MongoDB (agent_dashboard.tasks)';
        bodyEl.innerHTML = renderSimpleMarkdown(d.markdown);
      })
      .catch(function (err) {
        titleEl.textContent = '無法載入報告';
        bodyEl.textContent = err.message;
      });
  }

  function closeReportModal() {
    var modal = document.getElementById('sp-report-modal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
  }

  function openSplineModal() {
    var modal = document.getElementById('sp-spline-modal');
    var errEl = document.getElementById('sp-url-error');
    var closeBtn = document.getElementById('sp-btn-modal-close');
    if (!modal) return;
    syncSplineLabels(getActiveSplineUrl());
    if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    if (closeBtn) closeBtn.focus();
  }

  function closeSplineModal() {
    var modal = document.getElementById('sp-spline-modal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
  }

  function fetchApiState() {
    if (!isHttp) return Promise.resolve(false);
    return fetch('/api/state?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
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
      .catch(function () { return false; });
  }

  function checkAuthStatus() {
    if (!isHttp) return Promise.resolve();
    return fetch('/api/auth/status?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        state.storageLabel = d.storage || 'local';
        var badge = document.getElementById('sp-storage-badge');
        if (badge) {
          badge.textContent = state.storageLabel === 'cloud' ? '☁️ 雲端 MongoDB 即時驅動' : 'MongoDB 即時驅動';
        }
      })
      .catch(function () {});
  }

  function connectSse() {
    if (!isHttp || typeof EventSource === 'undefined') return;
    if (eventSource) {
      try { eventSource.close(); } catch (e) {}
    }
    try {
      eventSource = new EventSource('/api/events');
      eventSource.addEventListener('hello', function () {
        state.apiConnected = true;
        state.sseConnected = true;
        setConnStatus('online', state.storageLabel === 'cloud' ? '☁️ 雲端即時連線' : 'MongoDB 即時連線');
      });
      eventSource.addEventListener('state_changed', function (ev) {
        try {
          var payload = JSON.parse(ev.data);
          if (payload && payload.state) {
            state.apiConnected = true;
            state.sseConnected = true;
            state.data = payload.state;
            setConnStatus('online', state.storageLabel === 'cloud' ? '☁️ 雲端即時連線' : 'MongoDB 即時連線');
            renderDashboardData();
          }
        } catch (err) {}
      });
      eventSource.onerror = function () {
        state.sseConnected = false;
        if (state.apiConnected) {
          setConnStatus('polling', '重連中（輪詢備援）');
        }
      };
    } catch (e) {}
  }

  function init() {
    applyTheme();
    mountSplineScene(getActiveSplineUrl());
    renderDashboardData();

    document.getElementById('sp-btn-theme').addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(LS_THEME, state.theme); } catch (e) {}
      applyTheme();
    });

    document.getElementById('sp-btn-refresh').addEventListener('click', function () {
      if (isHttp) fetchApiState();
      else location.reload();
    });

    document.getElementById('sp-btn-spline-config').addEventListener('click', openSplineModal);
    document.getElementById('sp-btn-stage-config').addEventListener('click', openSplineModal);
    document.getElementById('sp-btn-modal-close').addEventListener('click', closeSplineModal);
    document.getElementById('sp-btn-modal-done').addEventListener('click', closeSplineModal);

    document.getElementById('sp-spline-modal').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) closeSplineModal();
    });

    document.getElementById('sp-btn-stage-toggle').addEventListener('click', function () {
      state.splinePaused = !state.splinePaused;
      mountSplineScene(getActiveSplineUrl());
    });

    document.getElementById('sp-btn-dock-toggle').addEventListener('click', function () {
      state.dockCollapsed = !state.dockCollapsed;
      var dockSec = document.getElementById('sp-dock-section');
      var btn = document.getElementById('sp-btn-dock-toggle');
      if (dockSec) dockSec.classList.toggle('is-collapsed', state.dockCollapsed);
      if (btn) {
        btn.setAttribute('aria-expanded', state.dockCollapsed ? 'false' : 'true');
        btn.textContent = state.dockCollapsed ? '展開成員列' : '收合成員列';
      }
    });

    document.querySelectorAll('.sp-preset-btn[data-sp-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-sp-preset');
        var preset = SPLINE_PRESETS.find(function (p) { return p.key === key; });
        if (!preset) return;
        try { localStorage.setItem(LS_SPLINE_URL, preset.url); } catch (e) {}
        var errEl = document.getElementById('sp-url-error');
        if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
        state.splinePaused = false;
        mountSplineScene(preset.url);
      });
    });

    document.getElementById('sp-spline-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = document.getElementById('sp-custom-url');
      var errEl = document.getElementById('sp-url-error');
      var validUrl = normalizeSplineUrl(inp ? inp.value : '');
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
      mountSplineScene(validUrl);
      closeSplineModal();
    });

    document.getElementById('sp-btn-reset-url').addEventListener('click', function () {
      try { localStorage.removeItem(LS_SPLINE_URL); } catch (e) {}
      var errEl = document.getElementById('sp-url-error');
      if (errEl) { errEl.hidden = true; errEl.textContent = ''; }
      state.splinePaused = false;
      mountSplineScene(SPLINE_PRESETS[0].url);
    });

    document.getElementById('sp-report-close-btn').addEventListener('click', closeReportModal);
    document.getElementById('sp-report-modal').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) closeReportModal();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var spModal = document.getElementById('sp-spline-modal');
      var rpModal = document.getElementById('sp-report-modal');
      if (spModal && !spModal.hidden) closeSplineModal();
      if (rpModal && !rpModal.hidden) closeReportModal();
    });

    document.querySelectorAll('.sp-chip[data-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.sp-chip[data-filter]').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        state.quickFilter = btn.getAttribute('data-filter') || 'all';
        if (state.quickFilter === 'all') state.selectedAgentId = null;
        renderDashboardData();
      });
    });

    document.getElementById('sp-search').addEventListener('input', function (e) {
      state.keyword = e.target.value;
      renderBoard();
    });

    if (isHttp) {
      checkAuthStatus().then(fetchApiState).then(function (ok) {
        if (ok && state.apiConnected) connectSse();
      });
      setInterval(function () {
        if (!state.sseConnected) fetchApiState();
      }, 10000);
    } else {
      setConnStatus('offline', '離線快取模式');
      document.getElementById('sp-live-note').textContent = '離線靜態預覽模式';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
