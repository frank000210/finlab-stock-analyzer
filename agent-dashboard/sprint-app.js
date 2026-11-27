// Sprint 駕駛艙 — 活潑貼紙風格 Scrum Cockpit（直連 MongoDB + SSE 即時同步）
(function () {
  'use strict';

  var LS_THEME = 'frank.sprintDash.theme.v1';
  var LS_WRITE_TOKEN = 'frank.agentDash.writeToken.v1';
  var LS_NOTIFY = 'frank.agentDash.browserNotify.v1';

  var TEAMS = [
    { key: 'A', label: 'A 工頭監督', badge: 'A 工頭監督', agents: ['foreman', 'intern-agent'] },
    { key: 'B', label: 'B 入口門面', badge: 'B 入口門面', agents: ['portal-agent', 'share-agent', 'revival-agent'] },
    { key: 'C', label: 'C 知識庫', badge: 'C 知識庫', agents: ['kb-agent'] },
    { key: 'D', label: 'D FinLab分析', badge: 'D FinLab分析', agents: ['finlab-decision-agent', 'finlab-stock-agent', 'finlab-market-agent'] },
    { key: 'E', label: 'E 風控平台', badge: 'E 風控平台', agents: ['finlab-risk-agent', 'finlab-platform-agent'] }
  ];

  var TEAM_BY_AGENT = {};
  TEAMS.forEach(function (tm) {
    tm.agents.forEach(function (aid) { TEAM_BY_AGENT[aid] = tm; });
  });

  var STATUS_LABEL = { todo: '待辦', in_progress: '進行中', blocked: '卡關', done: '已完成' };

  var state = {
    data: window.AGENT_DASHBOARD_DATA || null,
    theme: localStorage.getItem(LS_THEME) || 'sticker',
    writeToken: localStorage.getItem(LS_WRITE_TOKEN) || '',
    writeProtected: false,
    writeUnlocked: true,
    storageLabel: 'local',
    browserNotify: localStorage.getItem(LS_NOTIFY) === '1',
    apiConnected: false,
    sseConnected: false,
    expandedIncIds: {}
  };

  var eventSource = null;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    var stack = document.getElementById('sp-toast-stack');
    if (!stack) return;
    var el = document.createElement('div');
    el.className = 'sp-toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 4200);
  }

  function apiFetch(url, opts) {
    var options = opts || {};
    var headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (state.writeToken) headers['X-Dashboard-Token'] = state.writeToken;
    return fetch(url, Object.assign({}, options, { headers: headers })).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (b) {
          if (r.status === 401) {
            state.writeUnlocked = false;
            updateUnlockUi();
            openUnlockModal();
          }
          throw new Error(b.detail || ('HTTP ' + r.status));
        });
      }
      return r.json();
    });
  }

  function computeLocalSprintFallback() {
    var now = new Date();
    var day = now.getDay();
    var diffToMon = day === 0 ? -6 : (1 - day);
    var mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon);
    var fri = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 4);
    function ymd(d) {
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function md(d) {
      return String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0');
    }
    var isoDay = day === 0 ? 7 : day;
    return {
      sprintId: 'S-2026W48',
      startDate: ymd(mon),
      endDate: ymd(fri),
      rangeLabel: md(mon) + ' (一) - ' + md(fri) + ' (五)',
      daysLeft: isoDay <= 5 ? (6 - isoDay) : 0,
      goal: '',
      retro: { good: [], improve: [], tryNext: [] },
      increments: []
    };
  }

  function getSprintMeta() {
    return (state.data && state.data.sprint) ? state.data.sprint : computeLocalSprintFallback();
  }

  function taskSize(t) {
    if (t.size === 'S' || t.size === 'M' || t.size === 'L') return t.size;
    if (t.priority === 'P0') return 'L';
    if (t.priority === 'P1') return 'M';
    return 'S';
  }

  function teamOf(t) {
    return TEAM_BY_AGENT[t.agentId] || TEAMS[0];
  }

  function taskDateOnly(dtStr) {
    return String(dtStr || '').slice(0, 10);
  }

  function classifySprintTasks() {
    var sprint = getSprintMeta();
    var all = (state.data && state.data.tasks) ? state.data.tasks : [];
    var sprintActive = [];
    var sprintDone = [];
    var backlog = [];

    all.forEach(function (t) {
      var st = t.status || 'todo';
      var upDate = taskDateOnly(t.updatedAt || t.createdAt);
      var inWeekWindow = sprint.startDate && upDate >= sprint.startDate && upDate <= sprint.endDate;
      if (st === 'blocked' || st === 'in_progress' || (st === 'todo' && (t.dispatch === 'queued' || t.sprintId === sprint.sprintId))) {
        sprintActive.push(t);
      } else if (st === 'done' && (t.sprintId === sprint.sprintId || inWeekWindow)) {
        sprintDone.push(t);
      } else if (st === 'todo') {
        backlog.push(t);
      }
    });

    // Fallback: if this brand-new week hasn't logged any done yet, keep chart meaningful from latest done if same month
    var allDone = all.filter(function (t) { return t.status === 'done'; });

    return { sprint: sprint, active: sprintActive, done: sprintDone, backlog: backlog, allDone: allDone, all: all };
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var sel = document.getElementById('sp-theme-select');
    if (sel) sel.value = state.theme;
  }

  function updateUnlockUi() {
    var btn = document.getElementById('btn-unlock');
    if (!btn) return;
    if (!state.writeProtected) {
      btn.style.display = 'none';
      return;
    }
    btn.style.display = 'inline-flex';
    btn.textContent = state.writeUnlocked ? '🔓 已解鎖編輯' : '🔒 解鎖編輯';
  }

  function updateNotifyUi() {
    var btn = document.getElementById('btn-notify');
    if (!btn) return;
    if (typeof Notification === 'undefined') {
      btn.style.display = 'none';
      return;
    }
    btn.textContent = (state.browserNotify && Notification.permission === 'granted') ? '🔔 通知：開' : '🔔 開啟通知';
  }

  function renderBurndown(sprint, active, done) {
    var wrap = document.getElementById('sp-burndown-wrap');
    var legend = document.getElementById('sp-burndown-legend');
    if (!wrap || !legend) return;

    var total = active.length + done.length;
    var labels = ['週一', '週二', '週三', '週四', '週五'];
    var start = new Date((sprint.startDate || '2026-11-23') + 'T00:00:00+08:00');
    var todayIdx = 5;
    if (!isNaN(start.getTime())) {
      var now = new Date();
      var dayDiff = Math.floor((now.getTime() - start.getTime()) / 86400000);
      todayIdx = Math.max(1, Math.min(5, dayDiff + 1));
    }

    var actualRemain = [];
    for (var d = 0; d < todayIdx; d++) {
      var curDay = new Date(start.getTime() + d * 86400000);
      var iso = curDay.getFullYear() + '-' + String(curDay.getMonth() + 1).padStart(2, '0') + '-' + String(curDay.getDate()).padStart(2, '0');
      var doneByDay = done.filter(function (t) {
        var u = taskDateOnly(t.updatedAt || t.createdAt);
        return !u || u <= iso;
      }).length;
      actualRemain.push(Math.max(0, total - doneByDay));
    }

    var W = 320, H = 92, padL = 22, padR = 16, padT = 16, padB = 20;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var maxY = Math.max(1, total);
    function xAt(i) { return padL + (i / 4) * plotW; }
    function yAt(val) { return padT + (1 - val / maxY) * plotH; }

    var pts = actualRemain.map(function (v, idx) { return xAt(idx).toFixed(1) + ',' + yAt(v).toFixed(1); }).join(' ');
    var dotsSvg = actualRemain.map(function (v, idx) {
      var cx = xAt(idx), cy = yAt(v);
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.5" fill="var(--sp-chart-pink)" stroke="var(--sp-surface)" stroke-width="1.5"/>' +
        '<text x="' + cx.toFixed(1) + '" y="' + (cy - 6).toFixed(1) + '" text-anchor="middle" font-size="9.5" font-weight="800" fill="var(--sp-ink)">' + v + '</text>';
    }).join('');
    var xLabels = labels.map(function (lb, idx) {
      return '<text x="' + xAt(idx).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--sp-muted)">' + lb + '</text>';
    }).join('');

    wrap.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Sprint 燃盡圖">' +
      '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="var(--sp-line)" stroke-width="1.5"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="var(--sp-line)" stroke-width="1.5"/>' +
      '<line x1="' + xAt(0).toFixed(1) + '" y1="' + yAt(total).toFixed(1) + '" x2="' + xAt(4).toFixed(1) + '" y2="' + yAt(0).toFixed(1) + '" stroke="var(--sp-muted)" stroke-width="1.5" stroke-dasharray="4 3"/>' +
      (pts ? '<polyline fill="none" stroke="var(--sp-chart-pink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="' + pts + '"/>' : '') +
      dotsSvg + xLabels +
      '</svg>';

    legend.innerHTML =
      '<span><i class="sp-leg-swatch" style="background:var(--sp-chart-pink)"></i>實際剩餘</span>' +
      '<span><i class="sp-leg-dash"></i>理想線</span>' +
      '<span>共 ' + total + ' 項，完成 ' + done.length + '</span>';
  }

  function renderStandup(sprint, active, done) {
    var tbody = document.getElementById('sp-standup-body');
    if (!tbody) return;

    // Recent finished tasks in Sprint = "昨天/近期完成"
    var now = new Date();
    var yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    var yestStr = yest.getFullYear() + '-' + String(yest.getMonth() + 1).padStart(2, '0') + '-' + String(yest.getDate()).padStart(2, '0');
    var bundledIds = {};
    (sprint.increments || []).forEach(function (inc) {
      (inc.taskIds || []).forEach(function (tid) { bundledIds[tid] = true; });
    });

    function chipList(tasks) {
      if (!tasks.length) return '<span class="sp-dash-empty">—</span>';
      return tasks.slice(0, 3).map(function (t) {
        return '<button class="sp-chip-link" data-open-task="' + esc(t.id) + '" type="button"><span class="sp-chip-id">' + esc(t.id) + '</span><span>' + esc(t.title) + '</span></button>';
      }).join('<br>');
    }

    tbody.innerHTML = TEAMS.map(function (tm) {
      var doneTm = done.filter(function (t) {
        if (tm.agents.indexOf(t.agentId) === -1) return false;
        var d = taskDateOnly(t.updatedAt);
        return d === yestStr || !bundledIds[t.id];
      });
      var todoTm = active.filter(function (t) { return tm.agents.indexOf(t.agentId) !== -1 && t.status !== 'blocked'; });
      var blkTm = active.filter(function (t) { return tm.agents.indexOf(t.agentId) !== -1 && t.status === 'blocked'; });
      return '<tr>' +
        '<td class="sp-team-col">' + esc(tm.label) + '</td>' +
        '<td>' + chipList(doneTm) + '</td>' +
        '<td>' + chipList(todoTm) + '</td>' +
        '<td>' + chipList(blkTm) + '</td>' +
        '</tr>';
    }).join('');
  }

  function renderActiveList(active) {
    var el = document.getElementById('sp-active-list');
    var cnt = document.getElementById('sp-active-count');
    if (cnt) cnt.textContent = String(active.length);
    if (!el) return;

    if (!active.length) {
      el.innerHTML = '<div class="sp-task-item" style="cursor:default"><strong>🎉 本週目前排定工作已全數結案！</strong><span class="sp-card-sub">可從下方 Backlog「排進 Sprint」或點「＋ 新增工作」。</span></div>';
      return;
    }

    var groups = [
      { key: 'blocked', label: '⛔ 卡關／待核准', items: active.filter(function (t) { return t.status === 'blocked'; }) },
      { key: 'queued', label: '🔍 待組長審核 / 派工', items: active.filter(function (t) { return t.status === 'todo' && t.dispatch === 'queued'; }) },
      { key: 'in_progress', label: '⚡ 進行中', items: active.filter(function (t) { return t.status === 'in_progress'; }) },
      { key: 'todo', label: '📌 已排入 Sprint 待辦', items: active.filter(function (t) { return t.status === 'todo' && t.dispatch !== 'queued'; }) }
    ];

    var html = '';
    groups.forEach(function (g) {
      if (!g.items.length) return;
      html += '<div class="sp-group-title">' + g.label + ' (' + g.items.length + ')</div>';
      g.items.forEach(function (t) {
        var tm = teamOf(t);
        html += '<div class="sp-task-item" data-open-task="' + esc(t.id) + '">' +
          '<div class="sp-task-title-row"><span class="sp-id-badge">' + esc(t.id) + '</span><span>' + esc(t.title) + '</span></div>' +
          '<div class="sp-task-foot">' +
            '<span class="sp-team-badge">' + esc(tm.badge) + '</span>' +
            '<span class="sp-size-badge">' + esc(taskSize(t)) + '</span>' +
          '</div>' +
        '</div>';
      });
    });
    el.innerHTML = html;
  }

  function renderBacklog(backlog, sprint) {
    var el = document.getElementById('sp-backlog-list');
    var cnt = document.getElementById('sp-backlog-count');
    if (cnt) cnt.textContent = String(backlog.length);
    if (!el) return;

    if (!backlog.length) {
      el.innerHTML = '<div class="sp-task-item" style="cursor:default"><span>Backlog 目前淨空 ✨ 點上方「＋ 新增 Backlog」隨時記錄新點子。</span></div>';
      return;
    }

    var prioRank = { P0: 0, P1: 1, P2: 2 };
    var sorted = backlog.slice().sort(function (a, b) {
      return (prioRank[a.priority] != null ? prioRank[a.priority] : 9) - (prioRank[b.priority] != null ? prioRank[b.priority] : 9);
    });

    el.innerHTML = sorted.map(function (t) {
      var tm = teamOf(t);
      return '<div class="sp-task-item" data-open-task="' + esc(t.id) + '">' +
        '<div class="sp-task-title-row"><span class="sp-id-badge">' + esc(t.id) + '</span><span>' + esc(t.title) + '</span></div>' +
        '<div class="sp-task-foot">' +
          '<span class="sp-team-badge">' + esc(tm.badge) + '</span>' +
          '<div class="sp-task-actions">' +
            '<button class="sp-promote-btn" data-promote="' + esc(t.id) + '" type="button">排進 Sprint</button>' +
            '<span class="sp-size-badge">' + esc(taskSize(t)) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderIncrements(sprint, done) {
    var el = document.getElementById('sp-increment-list');
    if (!el) return;

    var incs = sprint.increments || [];
    var bundledIds = {};
    incs.forEach(function (inc) {
      (inc.taskIds || []).forEach(function (tid) { bundledIds[tid] = true; });
    });
    var unbundled = done.filter(function (t) { return !bundledIds[t.id]; });

    var html = '';
    incs.forEach(function (inc) {
      var count = (inc.taskIds || []).length;
      var open = state.expandedIncIds[inc.id] !== false;
      html += '<div class="sp-inc-card">' +
        '<div class="sp-inc-head" data-toggle-inc="' + esc(inc.id) + '">' +
          '<span>🎨 ' + esc(inc.title) + '</span>' +
          '<span class="sp-inc-date">' + esc(inc.dateLabel || '') + (count ? ' · ' + count + ' 項' : '') + (open ? ' ▼' : ' ▶') + '</span>' +
        '</div>' +
        (open && inc.summary ? '<p class="sp-inc-summary">' + esc(inc.summary) + '</p>' : '') +
      '</div>';
    });

    html += '<div class="sp-group-title" style="margin-top:4px;">✅ 本週完成、還沒彙整 (' + unbundled.length + ')</div>';
    if (!unbundled.length) {
      html += '<div class="sp-inc-card"><span class="sp-card-sub">目前本週已完成工作都已彙整完畢。</span></div>';
    } else {
      unbundled.forEach(function (t) {
        var tm = teamOf(t);
        html += '<div class="sp-task-item" data-open-task="' + esc(t.id) + '">' +
          '<div class="sp-task-title-row"><span class="sp-id-badge">' + esc(t.id) + '</span><span>' + esc(t.title) + '</span></div>' +
          '<div class="sp-task-foot">' +
            '<span class="sp-team-badge">' + esc(tm.badge) + '</span>' +
            '<span class="sp-size-badge">' + esc(taskSize(t)) + '</span>' +
          '</div>' +
        '</div>';
      });
    }
    el.innerHTML = html;
  }

  function renderRetro(sprint) {
    var retro = sprint.retro || { good: [], improve: [], tryNext: [] };
    ['good', 'improve', 'tryNext'].forEach(function (cat) {
      var box = document.getElementById('retro-' + cat);
      if (!box) return;
      var items = retro[cat] || [];
      if (!items.length) {
        box.innerHTML = '<span class="sp-dash-empty">—</span>';
        return;
      }
      box.innerHTML = items.map(function (it) {
        return '<div class="sp-retro-row"><span>• ' + esc(it.text) + '</span>' +
          '<button class="sp-retro-del" data-retro-del="' + esc(cat) + ':' + esc(it.id) + '" type="button" title="刪除">✕</button></div>';
      }).join('');
    });
  }

  function renderAll() {
    applyTheme();
    updateUnlockUi();
    updateNotifyUi();
    if (!state.data) return;

    var info = classifySprintTasks();
    var sprint = info.sprint;
    var active = info.active;
    var done = info.done;

    var total = active.length + done.length;
    var queuedCount = active.filter(function (t) { return t.status === 'todo' && t.dispatch === 'queued'; }).length;
    var blockedCount = active.filter(function (t) { return t.status === 'blocked'; }).length;
    var doingCount = active.length - queuedCount - blockedCount;

    document.getElementById('sp-meta-sub').textContent =
      sprint.sprintId + ' | ' + sprint.rangeLabel + ' | PO：Frank | Scrum Master：工頭（總管理者）';
    document.getElementById('sp-goal-text').textContent =
      'Sprint 目標：' + (sprint.goal ? sprint.goal : '（點這裡寫本週目標）');
    document.getElementById('sp-days-left').textContent = '剩 ' + sprint.daysLeft + ' 天';
    document.getElementById('sp-done-pill').textContent = '完成 ' + done.length + '/' + total;

    document.getElementById('kpi-done').textContent = done.length + ' / ' + total;
    document.getElementById('kpi-doing').textContent = String(doingCount);
    document.getElementById('kpi-review').textContent = String(queuedCount);
    document.getElementById('kpi-blocked').textContent = String(blockedCount);

    renderBurndown(sprint, active, done);
    renderStandup(sprint, active, done);
    renderActiveList(active);
    renderBacklog(info.backlog, sprint);
    renderIncrements(sprint, done);
    renderRetro(sprint);

    var meta = state.data.meta || {};
    document.getElementById('sp-footer-updated').textContent = '最後更新：' + (meta.updatedAt || '—');
    document.getElementById('sp-footer-storage').textContent =
      (state.storageLabel === 'cloud' ? '雲端' : '本機') + ' MongoDB (agent_dashboard) · SSE 即時同步';
  }

  // Modal helpers
  function openModal(title, html) {
    document.getElementById('sp-modal-title').textContent = title;
    document.getElementById('sp-modal-body').innerHTML = html;
    document.getElementById('sp-modal').style.display = 'flex';
  }
  function closeModal() {
    document.getElementById('sp-modal').style.display = 'none';
  }

  function openUnlockModal() {
    openModal('🔓 解鎖線上編輯權限',
      '<form class="sp-form" id="form-unlock">' +
      '<label>管理金鑰 (Dashboard Token / Admin Secret)<input id="f-token" type="password" autocomplete="current-password" required></label>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">驗證並解鎖</button></div>' +
      '</form>');
    document.getElementById('form-unlock').addEventListener('submit', function (e) {
      e.preventDefault();
      var val = document.getElementById('f-token').value.trim();
      fetch('/api/auth/verify', { method: 'POST', headers: { 'X-Dashboard-Token': val } })
        .then(function (r) { if (!r.ok) throw new Error('管理金鑰錯誤'); return r.json(); })
        .then(function () {
          state.writeToken = val;
          state.writeUnlocked = true;
          localStorage.setItem(LS_WRITE_TOKEN, val);
          updateUnlockUi();
          closeModal();
          showToast('🔓 已解鎖線上編輯權限');
        })
        .catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openGoalModal() {
    var sprint = getSprintMeta();
    openModal('🎯 編輯 Sprint 目標（' + sprint.sprintId + '）',
      '<form class="sp-form" id="form-goal">' +
      '<label>本週目標<input id="f-goal" type="text" value="' + esc(sprint.goal || '') + '" placeholder="例如：完成 Sprint 駕駛艙與全站實景字卡改版"></label>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">儲存目標</button></div>' +
      '</form>');
    document.getElementById('form-goal').addEventListener('submit', function (e) {
      e.preventDefault();
      apiFetch('/api/sprint/meta', {
        method: 'PATCH',
        body: JSON.stringify({ goal: document.getElementById('f-goal').value.trim(), sprintId: sprint.sprintId })
      }).then(function () {
        closeModal();
        fetchApiState();
        showToast('✅ 已更新 Sprint 目標');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openAddTaskModal(defaultMode) {
    var sprint = getSprintMeta();
    var agents = (state.data && state.data.agents) ? state.data.agents : [];
    var agentOpts = agents.map(function (a) {
      return '<option value="' + esc(a.id) + '">' + esc(a.name) + '（' + esc(a.roleTitle) + '）</option>';
    }).join('');
    var isBacklog = defaultMode === 'backlog';
    openModal(isBacklog ? '📥 新增 Product Backlog 工作' : '＋ 新增 Sprint 工作',
      '<form class="sp-form" id="form-task">' +
      '<label>工作標題<input id="t-title" type="text" required placeholder="例如：補強成交量異常檢測單元測試"></label>' +
      '<div class="sp-form-row">' +
        '<label>指派負責人<select id="t-agent">' + agentOpts + '</select></label>' +
        '<label>規模 / 優先度<select id="t-size"><option value="M">M（中，P1）</option><option value="S">S（小，P2）</option><option value="L">L（大，P0）</option></select></label>' +
      '</div>' +
      '<label>目標網站 / 模組<input id="t-site" type="text" value="portal"></label>' +
      '<label>補充說明<textarea id="t-desc" rows="3"></textarea></label>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">' + (isBacklog ? '加入 Backlog' : '加入本週 Sprint') + '</button></div>' +
      '</form>');
    document.getElementById('form-task').addEventListener('submit', function (e) {
      e.preventDefault();
      var sz = document.getElementById('t-size').value;
      var prio = sz === 'L' ? 'P0' : (sz === 'M' ? 'P1' : 'P2');
      apiFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: document.getElementById('t-title').value.trim(),
          agentId: document.getElementById('t-agent').value,
          priority: prio,
          size: sz,
          status: isBacklog ? 'todo' : 'in_progress',
          sprintId: isBacklog ? null : sprint.sprintId,
          site: document.getElementById('t-site').value.trim() || '全局',
          description: document.getElementById('t-desc').value.trim()
        })
      }).then(function () {
        closeModal();
        fetchApiState();
        showToast('✅ 已新增工作');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openTaskDetailModal(taskId) {
    var all = (state.data && state.data.tasks) ? state.data.tasks : [];
    var t = all.find(function (x) { return x.id === taskId; });
    if (!t) return;
    var tm = teamOf(t);
    var sprint = getSprintMeta();
    openModal(t.id + ' · ' + t.title,
      '<div class="sp-form">' +
        '<div><span class="sp-team-badge">' + esc(tm.badge) + '</span> · 狀態：<strong>' + esc(STATUS_LABEL[t.status] || t.status) + '</strong> · 更新：' + esc(t.updatedAt || '—') + '</div>' +
        (t.description ? '<p style="margin:4px 0">' + esc(t.description) + '</p>' : '') +
        '<div class="sp-form-actions" style="justify-content:flex-start">' +
          '<button class="sp-mini-btn" data-set-st="in_progress" type="button">⚡ 進行中</button>' +
          '<button class="sp-mini-btn" data-set-st="blocked" type="button">⛔ 卡關</button>' +
          '<button class="sp-mini-btn" data-set-st="done" type="button">✅ 已完成</button>' +
        '</div>' +
        '<div id="t-report-box"><span class="sp-card-sub">載入詳細成果報告中…</span></div>' +
      '</div>');

    document.querySelectorAll('[data-set-st]').forEach(function (b) {
      b.addEventListener('click', function () {
        var next = b.getAttribute('data-set-st');
        apiFetch('/api/tasks/' + encodeURIComponent(t.id), {
          method: 'PATCH',
          body: JSON.stringify({ status: next, sprintId: sprint.sprintId })
        }).then(function () {
          closeModal();
          fetchApiState();
          showToast('✅ ' + t.id + ' 已切換為 ' + (STATUS_LABEL[next] || next));
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    });

    fetch('/api/tasks/' + encodeURIComponent(t.id) + '/report')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rep) {
        var box = document.getElementById('t-report-box');
        if (!box) return;
        box.innerHTML = (rep && rep.markdown)
          ? '<pre class="sp-report-pre">' + esc(rep.markdown) + '</pre>'
          : '<span class="sp-card-sub">此工作尚未儲存 Markdown 報告。</span>';
      })
      .catch(function () {});
  }

  function openRetroModal(cat) {
    var sprint = getSprintMeta();
    var titles = { good: '🔥 新增「做得好」', improve: '🔧 新增「要改進」', tryNext: '🧪 新增「下週試試」' };
    openModal(titles[cat] || '🔄 新增回顧',
      '<form class="sp-form" id="form-retro">' +
      '<label>內容<textarea id="r-text" rows="3" required placeholder="寫下本週觀察或下週行動實驗…"></textarea></label>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">新增回顧</button></div>' +
      '</form>');
    document.getElementById('form-retro').addEventListener('submit', function (e) {
      e.preventDefault();
      apiFetch('/api/sprint/retro', {
        method: 'POST',
        body: JSON.stringify({ category: cat, text: document.getElementById('r-text').value.trim(), sprintId: sprint.sprintId })
      }).then(function () {
        closeModal();
        fetchApiState();
        showToast('✅ 已新增回顧項目');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openIncrementModal() {
    var info = classifySprintTasks();
    var sprint = info.sprint;
    var bundledIds = {};
    (sprint.increments || []).forEach(function (inc) {
      (inc.taskIds || []).forEach(function (tid) { bundledIds[tid] = true; });
    });
    var candidates = info.done.filter(function (t) { return !bundledIds[t.id]; });
    var checkHtml = candidates.length
      ? candidates.map(function (t) {
          return '<label style="flex-direction:row;align-items:center;gap:8px;font-weight:600">' +
            '<input type="checkbox" name="inc-tid" value="' + esc(t.id) + '" checked style="width:auto"> ' +
            esc(t.id + ' · ' + t.title) + '</label>';
        }).join('')
      : '<span class="sp-card-sub">目前無待彙整的已完成項目，仍可手動建立成果里程碑。</span>';

    openModal('🏆 彙整本週成果 Increment',
      '<form class="sp-form" id="form-inc">' +
      '<label>成果標題<input id="i-title" type="text" required placeholder="例如：Sprint 駕駛艙與全站實景字卡上線"></label>' +
      '<label>成果摘要<textarea id="i-sum" rows="3" placeholder="一句話總結完成交付的價值…"></textarea></label>' +
      '<div style="display:flex;flex-direction:column;gap:4px"><strong style="font-size:0.82rem">納入本週完成工作：</strong>' + checkHtml + '</div>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">建立成果卡</button></div>' +
      '</form>');

    document.getElementById('form-inc').addEventListener('submit', function (e) {
      e.preventDefault();
      var picked = Array.from(document.querySelectorAll('input[name="inc-tid"]:checked')).map(function (x) { return x.value; });
      apiFetch('/api/sprint/increments', {
        method: 'POST',
        body: JSON.stringify({
          title: document.getElementById('i-title').value.trim(),
          summary: document.getElementById('i-sum').value.trim(),
          taskIds: picked,
          sprintId: sprint.sprintId
        })
      }).then(function () {
        closeModal();
        fetchApiState();
        showToast('🏆 已彙整新成果卡');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openHistoryModal() {
    var allDone = classifySprintTasks().allDone;
    var rows = allDone.map(function (t) {
      return '<div class="sp-task-item" data-open-task="' + esc(t.id) + '">' +
        '<div class="sp-task-title-row"><span class="sp-id-badge">' + esc(t.id) + '</span><span>' + esc(t.title) + '</span></div>' +
        '<div class="sp-task-foot"><span class="sp-team-badge">' + esc(teamOf(t).badge) + '</span><span class="sp-card-sub">' + esc(t.updatedAt || '') + '</span></div>' +
      '</div>';
    }).join('');
    openModal('📚 已完成工作歷史（共 ' + allDone.length + ' 項）',
      '<div class="sp-scroll-list" style="max-height:60vh">' + (rows || '<span class="sp-card-sub">尚無完成紀錄</span>') + '</div>');
  }

  function fetchApiState() {
    return fetch('/api/state', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        state.data = data;
        state.apiConnected = true;
        var pill = document.getElementById('sp-conn-pill');
        var lbl = document.getElementById('sp-conn-label');
        if (pill && lbl) {
          pill.classList.remove('offline', 'polling');
          lbl.textContent = state.sseConnected ? 'MongoDB 即時連線' : 'MongoDB 已連線';
        }
        renderAll();
        return true;
      })
      .catch(function () {
        state.apiConnected = false;
        var pill = document.getElementById('sp-conn-pill');
        var lbl = document.getElementById('sp-conn-label');
        if (pill && lbl) {
          pill.classList.add('offline');
          lbl.textContent = '離線快取';
        }
        renderAll();
        return false;
      });
  }

  function connectSse() {
    if (typeof EventSource === 'undefined') return;
    if (eventSource) eventSource.close();
    eventSource = new EventSource('/api/events');
    eventSource.addEventListener('hello', function () {
      state.sseConnected = true;
      var lbl = document.getElementById('sp-conn-label');
      if (lbl) lbl.textContent = 'MongoDB 即時連線';
    });
    eventSource.addEventListener('state_changed', function (ev) {
      try {
        var payload = JSON.parse(ev.data);
        if (payload && payload.state) {
          state.data = payload.state;
          renderAll();
        }
      } catch (e) {}
    });
    eventSource.onerror = function () { state.sseConnected = false; };
  }

  function checkAuthStatus() {
    return fetch('/api/auth/status', {
      headers: state.writeToken ? { 'X-Dashboard-Token': state.writeToken } : {}
    })
      .then(function (r) { return r.json(); })
      .then(function (st) {
        state.writeProtected = !!st.writeProtected;
        state.writeUnlocked = !!st.unlocked;
        state.storageLabel = st.storage || 'local';
        updateUnlockUi();
      })
      .catch(function () {});
  }

  function init() {
    // Support #token=... auto-unlock shared with app.js
    if (location.hash && location.hash.indexOf('token=') !== -1) {
      var m = location.hash.match(/token=([^&]+)/);
      if (m) {
        state.writeToken = decodeURIComponent(m[1]);
        localStorage.setItem(LS_WRITE_TOKEN, state.writeToken);
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      }
    }

    document.getElementById('sp-theme-select').addEventListener('change', function (e) {
      state.theme = e.target.value;
      localStorage.setItem(LS_THEME, state.theme);
      applyTheme();
    });
    document.getElementById('btn-edit-goal').addEventListener('click', openGoalModal);
    document.getElementById('btn-add-sprint-task').addEventListener('click', function () { openAddTaskModal('sprint'); });
    document.getElementById('btn-add-backlog').addEventListener('click', function () { openAddTaskModal('backlog'); });
    document.getElementById('btn-add-increment').addEventListener('click', openIncrementModal);
    document.getElementById('btn-show-history').addEventListener('click', openHistoryModal);
    document.getElementById('btn-unlock').addEventListener('click', function () {
      if (state.writeUnlocked) {
        state.writeToken = '';
        state.writeUnlocked = false;
        localStorage.removeItem(LS_WRITE_TOKEN);
        updateUnlockUi();
        showToast('🔒 已切換回唯讀模式');
      } else {
        openUnlockModal();
      }
    });
    document.getElementById('btn-notify').addEventListener('click', function () {
      if (typeof Notification === 'undefined') return;
      if (state.browserNotify && Notification.permission === 'granted') {
        state.browserNotify = false;
        localStorage.setItem(LS_NOTIFY, '0');
        updateNotifyUi();
        return;
      }
      Notification.requestPermission().then(function (perm) {
        if (perm === 'granted') {
          state.browserNotify = true;
          localStorage.setItem(LS_NOTIFY, '1');
          updateNotifyUi();
          showToast('🔔 已開啟瀏覽器通知');
        }
      });
    });

    document.getElementById('sp-modal-close').addEventListener('click', closeModal);
    document.getElementById('sp-modal').addEventListener('click', function (e) {
      if (e.target === e.currentTarget) closeModal();
    });

    document.body.addEventListener('click', function (e) {
      var promoteBtn = e.target.closest('[data-promote]');
      if (promoteBtn) {
        e.stopPropagation();
        var tid = promoteBtn.getAttribute('data-promote');
        var sprint = getSprintMeta();
        apiFetch('/api/tasks/' + encodeURIComponent(tid), {
          method: 'PATCH',
          body: JSON.stringify({ status: 'in_progress', sprintId: sprint.sprintId })
        }).then(function () {
          fetchApiState();
          showToast('🚀 ' + tid + ' 已排入本週 Sprint');
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
        return;
      }

      var openBtn = e.target.closest('[data-open-task]');
      if (openBtn) {
        openTaskDetailModal(openBtn.getAttribute('data-open-task'));
        return;
      }

      var toggleInc = e.target.closest('[data-toggle-inc]');
      if (toggleInc) {
        var incId = toggleInc.getAttribute('data-toggle-inc');
        state.expandedIncIds[incId] = (state.expandedIncIds[incId] === false);
        renderAll();
        return;
      }

      var retroAdd = e.target.closest('[data-retro-add]');
      if (retroAdd) {
        openRetroModal(retroAdd.getAttribute('data-retro-add'));
        return;
      }

      var retroDel = e.target.closest('[data-retro-del]');
      if (retroDel) {
        var parts = retroDel.getAttribute('data-retro-del').split(':');
        var sprint2 = getSprintMeta();
        apiFetch('/api/sprint/retro/' + encodeURIComponent(parts[0]) + '/' + encodeURIComponent(parts[1]) + '?sprintId=' + encodeURIComponent(sprint2.sprintId), {
          method: 'DELETE'
        }).then(function () {
          fetchApiState();
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
      }
    });

    applyTheme();
    renderAll();
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      checkAuthStatus().then(fetchApiState).then(function (ok) { if (ok) connectSse(); });
      setInterval(function () { if (!state.sseConnected) fetchApiState(); }, 10000);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
