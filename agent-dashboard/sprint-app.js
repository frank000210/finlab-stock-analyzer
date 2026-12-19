// Sprint 駕駛艙 — 雙週制 PO 目標驅動 & 目標綁定成果 Cockpit（MongoDB + SSE 即時同步）
(function () {
  'use strict';

  var LS_THEME = 'frank.sprintDash.theme.v1';
  var LS_WRITE_TOKEN = 'frank.agentDash.writeToken.v1';
  var LS_NOTIFY = 'frank.agentDash.browserNotify.v1';

  var SPRINT_ANCHOR_MS = Date.parse('2026-11-16T00:00:00+08:00');
  var SPRINT_LENGTH_DAYS = 14;
  var DAY_MS = 86400000;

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

  var STATUS_LABEL = { todo: '待辦', in_progress: '進行中', review: '待審核', blocked: '卡關', done: '已完成' };
  var GOAL_STATUS_LABEL = { achieved: '✅ 已達成', in_progress: '⚡ 進行中', planned: '📌 規劃中' };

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
    selectedSprintId: null,
    selectedGoalFilter: null,
    selectedMemberFilter: '',
    activeStatusFilter: 'all',
    rejectingTaskId: null,
    isAdmin: true,
    currentMemberId: null,
    currentMemberName: null,
    lastIssuedToken: null,
    expandedProvIds: {},
    showRawHistoryTasks: false
  };

  var eventSource = null;

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function safeUrl(url) {
    var u = String(url || '').trim();
    if (!u) return '';
    if (u.indexOf('https://') === 0 || u.indexOf('http://') === 0) return u;
    if (u.charAt(0) === '/' && u.indexOf('//') !== 0) return u;
    return '';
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

  function isoWeekInfo(dateObj) {
    var d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
    var dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    var weekNo = Math.ceil((((d - yearStart) / DAY_MS) + 1) / 7);
    return { year: d.getUTCFullYear(), week: weekNo };
  }

  function computeLocalSprintFallback() {
    var now = new Date();
    var todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    var anchorUtc = Date.UTC(2026, 10, 16);
    var idx = Math.floor((todayUtc - anchorUtc) / (SPRINT_LENGTH_DAYS * DAY_MS));
    var startUtc = anchorUtc + idx * SPRINT_LENGTH_DAYS * DAY_MS;
    var endUtc = startUtc + (SPRINT_LENGTH_DAYS - 1) * DAY_MS;
    var startD = new Date(startUtc);
    var endD = new Date(endUtc);

    function ymd(dt) {
      return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0');
    }
    function md(dt) {
      return String(dt.getUTCMonth() + 1).padStart(2, '0') + '/' + String(dt.getUTCDate()).padStart(2, '0');
    }

    var w1 = isoWeekInfo(new Date(startD.getUTCFullYear(), startD.getUTCMonth(), startD.getUTCDate()));
    var w2 = isoWeekInfo(new Date(endD.getUTCFullYear(), endD.getUTCMonth(), endD.getUTCDate()));
    var sid = w1.year === w2.year
      ? ('S-' + w1.year + 'W' + String(w1.week).padStart(2, '0') + '-' + String(w2.week).padStart(2, '0'))
      : ('S-' + w1.year + 'W' + String(w1.week).padStart(2, '0') + '-' + String(w2.year % 100).padStart(2, '0') + 'W' + String(w2.week).padStart(2, '0'));
    var daysLeft = todayUtc <= endUtc ? Math.max(0, Math.floor((endUtc - todayUtc) / DAY_MS) + 1) : 0;

    return {
      sprintId: sid,
      startDate: ymd(startD),
      endDate: ymd(endD),
      rangeLabel: md(startD) + ' (一) - ' + md(endD) + ' (日) · 2週',
      lengthDays: SPRINT_LENGTH_DAYS,
      daysLeft: daysLeft,
      goal: '',
      goals: [],
      retro: { good: [], improve: [], tryNext: [] },
      increments: []
    };
  }

  function getSprintsList() {
    if (state.data && Array.isArray(state.data.sprints) && state.data.sprints.length) {
      return state.data.sprints;
    }
    if (state.data && state.data.sprint) return [state.data.sprint];
    return [computeLocalSprintFallback()];
  }

  function getActiveSprintMeta() {
    var list = getSprintsList();
    if (state.selectedSprintId) {
      var match = list.find(function (s) { return s.sprintId === state.selectedSprintId; });
      if (match) return match;
    }
    if (state.data && state.data.sprint) return state.data.sprint;
    return list[0] || computeLocalSprintFallback();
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

  function agentAvatarHtml(agentId) {
    if (!window.CLAY_SPRITES) return '';
    var agents = (state.data && state.data.agents) || [];
    var ag = agents.find(function (a) { return a.id === agentId; });
    var key = (ag && ag.spriteKey) || 'foreman';
    var name = (ag && ag.name) || agentId || '';
    return window.CLAY_SPRITES.avatar(key, name, 'sp-clay-mini-avatar');
  }

  function taskDateOnly(dtStr) {
    return String(dtStr || '').slice(0, 10);
  }

  function getMembersList() {
    if (state.data && Array.isArray(state.data.members) && state.data.members.length) {
      return state.data.members;
    }
    return [{ id: 'frank', name: 'Frank', role: 'PO / 工頭', color: '#0EA5E9', active: true, hasToken: false, deviceCount: 0, onlineDeviceCount: 0 }];
  }

  function getDevicesList() {
    return (state.data && Array.isArray(state.data.devices)) ? state.data.devices : [];
  }

  function memberNameById(mid) {
    if (!mid || mid === 'unassigned') return '未指派公池';
    var list = getMembersList();
    var found = list.find(function (m) { return m.id === mid; });
    return found ? found.name : mid;
  }

  function matchesMemberFilter(t) {
    var f = state.selectedMemberFilter;
    if (!f) return true;
    var assignee = (t.assigneeId || 'frank').toLowerCase();
    if (f === 'unassigned') return assignee === 'unassigned';
    return assignee === f || String(t.claimedByMember || '').toLowerCase() === f;
  }

  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(successMsg || '📋 已複製到剪貼簿');
      }).catch(function () {
        showToast('❌ 複製失敗，請手動選取複製');
      });
      return;
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(successMsg || '📋 已複製到剪貼簿');
    } catch (e) {
      showToast('❌ 複製失敗，請手動選取複製');
    }
  }

  function taskMetaHtml(t) {
    var assigneeHtml = '<span class="sp-assignee-badge">👤 ' + esc(memberNameById(t.assigneeId || 'frank')) + '</span>';
    var lockHtml = t.claimedByDevice
      ? '<span class="sp-lock-badge">💻 ' + esc(t.claimedByDevice) + '</span>'
      : '';
    return assigneeHtml + lockHtml;
  }

  function classifySprintTasks() {
    var sprint = getActiveSprintMeta();
    var currentSid = (state.data && state.data.sprint) ? state.data.sprint.sprintId : sprint.sprintId;
    var isCurrentSprint = sprint.sprintId === currentSid;
    var rawAll = (state.data && state.data.tasks) ? state.data.tasks : [];
    var all = state.selectedMemberFilter ? rawAll.filter(matchesMemberFilter) : rawAll;
    var sprintActive = [];
    var sprintDone = [];
    var backlog = [];

    all.forEach(function (t) {
      var st = t.status || 'todo';
      var upDate = taskDateOnly(t.updatedAt || t.createdAt);
      var inWindow = sprint.startDate && sprint.endDate && upDate >= sprint.startDate && upDate <= sprint.endDate;
      var matchesSid = t.sprintId === sprint.sprintId;

      if (isCurrentSprint) {
        if (st === 'review' || st === 'blocked' || st === 'in_progress' || (st === 'todo' && (t.dispatch === 'queued' || matchesSid))) {
          sprintActive.push(t);
        } else if (st === 'done' && (matchesSid || inWindow)) {
          sprintDone.push(t);
        } else if (st === 'todo') {
          backlog.push(t);
        }
      } else {
        if (st === 'done' && (matchesSid || inWindow)) {
          sprintDone.push(t);
        } else if (st !== 'done' && matchesSid) {
          sprintActive.push(t);
        } else if (st === 'todo') {
          backlog.push(t);
        }
      }
    });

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
    if (!state.writeUnlocked) {
      btn.textContent = '🔒 解鎖編輯';
    } else if (!state.isAdmin && state.currentMemberName) {
      btn.textContent = '🔑 ' + state.currentMemberName;
    } else {
      btn.textContent = '🔓 管理員已解鎖';
    }
  }

  function renderMemberControls() {
    var members = getMembersList();
    var devices = getDevicesList();

    var sel = document.getElementById('sp-member-filter');
    if (sel) {
      var opts = '<option value="">👥 全部成員</option>' +
        members.map(function (m) {
          return '<option value="' + esc(m.id) + '">👤 ' + esc(m.name) + '（' + (m.onlineDeviceCount || 0) + ' 線上）</option>';
        }).join('') +
        '<option value="unassigned">📦 未指派公池</option>';
      sel.innerHTML = opts;
      sel.value = state.selectedMemberFilter || '';
    }

    var cntEl = document.getElementById('sp-device-count');
    var pillsEl = document.getElementById('sp-team-pills');
    if (cntEl) cntEl.textContent = String(devices.length);
    if (!pillsEl) return;

    var memberHtml = members.map(function (m) {
      var isSel = state.selectedMemberFilter === m.id;
      var mDevs = devices.filter(function (d) { return d.memberId === m.id; });
      var onlineCnt = mDevs.filter(function (d) { return d.online; }).length;
      return '<button type="button" class="sp-member-chip' + (isSel ? ' is-selected' : '') + '" data-filter-member="' + esc(m.id) + '">' +
        '<span>👤 ' + esc(m.name) + '</span>' +
        '<span class="sp-card-sub">' + onlineCnt + '/' + mDevs.length + ' 台</span>' +
      '</button>';
    }).join('');

    var devHtml = devices.map(function (d) {
      var onlineCls = d.online ? ' is-online' : '';
      return '<span class="sp-device-pill' + onlineCls + '" title="' + esc((d.clientType || '') + ' · 最後上線：' + (d.lastSeenAt || '—')) + '">' +
        '<i class="sp-dev-dot" aria-hidden="true"></i>' +
        '<span>' + esc(memberNameById(d.memberId) + ' · ' + (d.label || d.id)) + '</span>' +
      '</span>';
    }).join('');

    pillsEl.innerHTML = memberHtml + (devHtml || '<span class="sp-card-sub">尚無 PC／NB 報到，點「📄 入列指南」完成連線。</span>');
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

  function renderSprintSelect(activeSprint) {
    var sel = document.getElementById('sp-sprint-select');
    if (!sel) return;
    var list = getSprintsList();
    sel.innerHTML = list.map(function (s) {
      var rng = (s.startDate && s.endDate)
        ? (s.startDate.slice(5).replace('-', '/') + '–' + s.endDate.slice(5).replace('-', '/'))
        : (s.rangeLabel || '');
      return '<option value="' + esc(s.sprintId) + '">' + esc(s.sprintId + ' (' + rng + ')') + '</option>';
    }).join('');
    sel.value = activeSprint.sprintId;
  }

  function renderGoals(sprint) {
    var grid = document.getElementById('sp-goals-grid');
    var cntEl = document.getElementById('sp-goals-count');
    var clearBtn = document.getElementById('btn-clear-goal-filter');
    if (!grid) return;

    var goals = sprint.goals || [];
    if (cntEl) cntEl.textContent = String(goals.length);
    if (clearBtn) clearBtn.style.display = state.selectedGoalFilter ? 'inline-block' : 'none';

    if (!goals.length) {
      grid.innerHTML = '<div class="sp-inc-card" style="grid-column:1/-1"><span class="sp-card-sub">尚未立項本期 PO 目標，請點右上方「＋ 新增 PO 目標」依交辦規劃建立。</span></div>';
      return;
    }

    var incs = sprint.increments || [];
    var incCountByGoal = {};
    incs.forEach(function (inc) {
      if (inc.goalId) incCountByGoal[inc.goalId] = (incCountByGoal[inc.goalId] || 0) + 1;
    });

    grid.innerHTML = goals.map(function (g) {
      var st = g.status || 'in_progress';
      var isSel = state.selectedGoalFilter === g.id;
      var cnt = incCountByGoal[g.id] || 0;
      return '<div class="sp-goal-chip' + (isSel ? ' is-selected' : '') + '" data-filter-goal="' + esc(g.id) + '" role="button" tabindex="0">' +
        '<div class="sp-goal-top">' +
          '<div class="sp-goal-top-left">' +
            '<span class="sp-goal-id">' + esc(g.id) + '</span>' +
            '<span class="sp-goal-status is-' + esc(st) + '">' + esc(GOAL_STATUS_LABEL[st] || st) + '</span>' +
          '</div>' +
          '<button class="sp-goal-edit-btn" data-edit-goal="' + esc(g.id) + '" type="button" title="編輯目標" aria-label="編輯 ' + esc(g.id) + '">✎</button>' +
        '</div>' +
        '<div class="sp-goal-title">' + esc(g.title) + '</div>' +
        (g.poRequest ? '<div class="sp-goal-po-note">💬 PO 交辦：' + esc(g.poRequest) + '</div>' : '') +
        '<div class="sp-goal-meta">' +
          '<span>📅 ' + esc(g.dateLabel || '本期') + '</span>' +
          '<span>🏆 ' + cnt + ' 項綁定成果</span>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function renderBurndown(sprint, active, done) {
    var wrap = document.getElementById('sp-burndown-wrap');
    var legend = document.getElementById('sp-burndown-legend');
    if (!wrap || !legend) return;

    var totalDays = Math.max(5, Math.min(31, Number(sprint.lengthDays) || SPRINT_LENGTH_DAYS));
    var total = active.length + done.length;
    var start = new Date((sprint.startDate || '2026-11-16') + 'T00:00:00+08:00');
    var todayIdx = totalDays;
    if (!isNaN(start.getTime())) {
      var now = new Date();
      var dayDiff = Math.floor((now.getTime() - start.getTime()) / DAY_MS);
      todayIdx = Math.max(1, Math.min(totalDays, dayDiff + 1));
    }

    var actualRemain = [];
    for (var d = 0; d < todayIdx; d++) {
      var curDay = new Date(start.getTime() + d * DAY_MS);
      var iso = curDay.getFullYear() + '-' + String(curDay.getMonth() + 1).padStart(2, '0') + '-' + String(curDay.getDate()).padStart(2, '0');
      var doneByDay = done.filter(function (t) {
        var u = taskDateOnly(t.updatedAt || t.createdAt);
        return !u || u <= iso;
      }).length;
      actualRemain.push(Math.max(0, total - doneByDay));
    }

    var W = 340, H = 96, padL = 22, padR = 18, padT = 16, padB = 20;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var maxY = Math.max(1, total);
    function xAt(i) { return padL + (i / Math.max(1, totalDays - 1)) * plotW; }
    function yAt(val) { return padT + (1 - val / maxY) * plotH; }

    var pts = actualRemain.map(function (v, idx) { return xAt(idx).toFixed(1) + ',' + yAt(v).toFixed(1); }).join(' ');
    var lastLabeledIdx = -99;
    var dotsSvg = actualRemain.map(function (v, idx) {
      var cx = xAt(idx), cy = yAt(v);
      var isEdge = idx === 0 || idx === actualRemain.length - 1;
      var changed = idx > 0 && actualRemain[idx] !== actualRemain[idx - 1];
      var showText = isEdge || (changed && idx - lastLabeledIdx >= 2 && idx < actualRemain.length - 1);
      if (showText) lastLabeledIdx = idx;
      var r = (isEdge || changed) ? '3.2' : '2.2';
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + r + '" fill="var(--sp-chart-pink)" stroke="var(--sp-surface)" stroke-width="1.2"/>' +
        (showText ? '<text x="' + cx.toFixed(1) + '" y="' + (cy - 6).toFixed(1) + '" text-anchor="middle" font-size="9" font-weight="800" fill="var(--sp-ink)">' + v + '</text>' : '');
    }).join('');

    var tickIndices = totalDays >= 10
      ? [0, Math.floor((totalDays - 1) * 0.25), Math.floor((totalDays - 1) * 0.5), Math.floor((totalDays - 1) * 0.75), totalDays - 1]
      : [0, 1, 2, 3, 4];
    var xLabels = tickIndices.map(function (dIdx) {
      var lbl = 'D' + (dIdx + 1);
      if (!isNaN(start.getTime())) {
        var dt = new Date(start.getTime() + dIdx * DAY_MS);
        lbl = String(dt.getMonth() + 1) + '/' + String(dt.getDate());
      }
      return '<text x="' + xAt(dIdx).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle" font-size="9" font-weight="700" fill="var(--sp-muted)">' + esc(lbl) + '</text>';
    }).join('');

    wrap.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="雙週 Sprint 燃盡圖">' +
      '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (H - padB) + '" stroke="var(--sp-line)" stroke-width="1.5"/>' +
      '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="var(--sp-line)" stroke-width="1.5"/>' +
      '<line x1="' + xAt(0).toFixed(1) + '" y1="' + yAt(total).toFixed(1) + '" x2="' + xAt(totalDays - 1).toFixed(1) + '" y2="' + yAt(0).toFixed(1) + '" stroke="var(--sp-muted)" stroke-width="1.5" stroke-dasharray="4 3"/>' +
      (pts ? '<polyline fill="none" stroke="var(--sp-chart-pink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="' + pts + '"/>' : '') +
      dotsSvg + xLabels +
      '</svg>';

    legend.innerHTML =
      '<span><i class="sp-leg-swatch" style="background:var(--sp-chart-pink)"></i>實際剩餘 (' + totalDays + ' 天制)</span>' +
      '<span><i class="sp-leg-dash"></i>理想線</span>' +
      '<span>共 ' + total + ' 項，完成 ' + done.length + '</span>';
  }

  function renderStandup(sprint, active, done) {
    var tbody = document.getElementById('sp-standup-body');
    if (!tbody) return;

    // 依台北時區 (UTC+8) 對齊後端 updatedAt 日期，避免今天完成的任務誤列入昨天完成
    var taipeiNowMs = Date.now() + 8 * 3600000;
    var todayStr = new Date(taipeiNowMs).toISOString().slice(0, 10);
    var yestStr = new Date(taipeiNowMs - DAY_MS).toISOString().slice(0, 10);

    function chipList(tasks, mode) {
      if (!tasks.length) return '<span class="sp-dash-empty">—</span>';
      var shown = tasks.slice(0, 4);
      var html = shown.map(function (t) {
        var extraCls = '';
        var icon = '';
        if (mode === 'today') {
          if (t.status === 'done') {
            extraCls = ' is-done-today';
            icon = '<span aria-hidden="true">✅</span>';
          } else if (t.status === 'review') {
            extraCls = ' is-review-today';
            icon = '<span aria-hidden="true">🔍</span>';
          } else {
            extraCls = ' is-active-today';
            icon = '<span aria-hidden="true">' + (t.status === 'in_progress' ? '⚡' : '📌') + '</span>';
          }
        }
        return '<button class="sp-chip-link' + extraCls + '" data-open-task="' + esc(t.id) + '" type="button">' +
          icon + '<span class="sp-chip-id">' + esc(t.id) + '</span><span>' + esc(t.title) + '</span></button>';
      }).join('<br>');
      if (tasks.length > 4) {
        html += '<br><span class="sp-card-sub">＋ 另有 ' + (tasks.length - 4) + ' 項</span>';
      }
      return html;
    }

    tbody.innerHTML = TEAMS.map(function (tm) {
      var tmDone = done.filter(function (t) { return tm.agents.indexOf(t.agentId) !== -1; });
      var doneToday = tmDone.filter(function (t) { return taskDateOnly(t.updatedAt) === todayStr; });
      var doneBeforeToday = tmDone.filter(function (t) {
        var d = taskDateOnly(t.updatedAt);
        return d && d < todayStr;
      });
      var doneYesterday = doneBeforeToday.filter(function (t) { return taskDateOnly(t.updatedAt) === yestStr; });
      var prevDone = doneYesterday.length ? doneYesterday : doneBeforeToday.slice(0, 2);

      var todoTm = active.filter(function (t) { return tm.agents.indexOf(t.agentId) !== -1 && t.status !== 'blocked'; });
      var todayWork = todoTm.concat(doneToday);
      var blkTm = active.filter(function (t) { return tm.agents.indexOf(t.agentId) !== -1 && t.status === 'blocked'; });
      return '<tr>' +
        '<td class="sp-team-col">' + esc(tm.label) + '</td>' +
        '<td>' + chipList(prevDone, 'prev') + '</td>' +
        '<td>' + chipList(todayWork, 'today') + '</td>' +
        '<td>' + chipList(blkTm, 'blocked') + '</td>' +
        '</tr>';
    }).join('');
  }

  function statusBadgeHtml(t) {
    var st = t.status || 'todo';
    var map = {
      review: { cls: 'is-review', text: '🔍 待審核' },
      in_progress: { cls: 'is-in_progress', text: '⚡ 進行中' },
      blocked: { cls: 'is-blocked', text: '⛔ 卡關' },
      todo: { cls: 'is-todo', text: t.dispatch === 'queued' ? '🚀 待派工' : '📌 待辦' },
      done: { cls: 'is-done', text: '✅ 已完成' }
    };
    var cfg = map[st] || map.todo;
    return '<span class="sp-status-badge ' + cfg.cls + '">' + cfg.text + '</span>';
  }

  function renderActiveList(active) {
    var el = document.getElementById('sp-active-list');
    var cnt = document.getElementById('sp-active-count');
    var filtersEl = document.getElementById('sp-active-filters');
    if (cnt) cnt.textContent = String(active.length);
    if (!el) return;

    var reviewItems = active.filter(function (t) { return t.status === 'review'; });
    var blockedItems = active.filter(function (t) { return t.status === 'blocked'; });
    var doingItems = active.filter(function (t) { return t.status === 'in_progress'; });
    var queuedItems = active.filter(function (t) { return t.status === 'todo' && t.dispatch === 'queued'; });
    var todoItems = active.filter(function (t) { return t.status === 'todo' && t.dispatch !== 'queued'; });

    if (filtersEl) {
      var filterDefs = [
        { key: 'all', label: '全部', count: active.length },
        { key: 'review', label: '🔍 待審核', count: reviewItems.length, highlight: reviewItems.length > 0 },
        { key: 'in_progress', label: '⚡ 進行中', count: doingItems.length },
        { key: 'blocked', label: '⛔ 卡關', count: blockedItems.length }
      ];
      filtersEl.innerHTML = filterDefs.map(function (f) {
        var cls = 'sp-filter-pill' +
          (state.activeStatusFilter === f.key ? ' is-active' : '') +
          (f.highlight ? ' has-alert' : '');
        return '<button type="button" class="' + cls + '" data-active-filter="' + esc(f.key) + '">' +
          esc(f.label) + ' <span class="sp-filter-cnt">' + f.count + '</span></button>';
      }).join('');
    }

    var kpiCard = document.getElementById('kpi-review-card');
    if (kpiCard) {
      kpiCard.classList.toggle('is-filter-selected', state.activeStatusFilter === 'review');
    }

    if (!active.length) {
      el.innerHTML = '<div class="sp-task-item" style="cursor:default"><strong>🎉 本期已排定工單均已結案！</strong><span class="sp-card-sub">下方成果欄已依 PO 目標彙整完整交付價值，亦可點「＋ 新增工作」或從 Backlog 排入新任務。</span></div>';
      return;
    }

    var groups = [
      { key: 'review', label: '🔍 待審核（請 Frank 確認結案）', items: reviewItems },
      { key: 'blocked', label: '⛔ 卡關／待核准', items: blockedItems },
      { key: 'in_progress', label: '⚡ 進行中', items: doingItems },
      { key: 'queued', label: '🚀 待派工', items: queuedItems },
      { key: 'todo', label: '📌 已排入 Sprint 待辦', items: todoItems }
    ];

    if (state.activeStatusFilter && state.activeStatusFilter !== 'all') {
      groups = groups.filter(function (g) { return g.key === state.activeStatusFilter; });
    }

    var html = '';
    groups.forEach(function (g) {
      if (!g.items.length) return;
      html += '<div class="sp-group-title">' + g.label + ' (' + g.items.length + ')</div>';
      g.items.forEach(function (t) {
        var tm = teamOf(t);
        var isReview = t.status === 'review';
        var isDoing = t.status === 'in_progress';
        var isRejecting = state.rejectingTaskId === t.id;

        var reviewNoteHtml = (t.reviewStatus === 'rejected' && t.reviewNote)
          ? '<div class="sp-review-note">↩ 退回意見：' + esc(t.reviewNote) + (t.reviewedAt ? ' <span class="sp-review-time">(' + esc(t.reviewedAt) + ')</span>' : '') + '</div>'
          : '';

        var actionBarHtml = '';
        if (isReview) {
          actionBarHtml =
            '<div class="sp-review-bar">' +
              '<button type="button" class="sp-review-btn is-approve" data-review-approve="' + esc(t.id) + '">✓ 審核通過</button>' +
              '<button type="button" class="sp-review-btn is-reject" data-review-reject-open="' + esc(t.id) + '">↩ 退回修改</button>' +
            '</div>';
          if (isRejecting) {
            actionBarHtml +=
              '<div class="sp-reject-box">' +
                '<input type="text" class="sp-reject-input" id="sp-reject-input-' + esc(t.id) + '" placeholder="輸入簡短退回修改意見（選填）" maxlength="300">' +
                '<div class="sp-reject-actions">' +
                  '<button type="button" class="sp-review-btn is-reject-confirm" data-review-reject-confirm="' + esc(t.id) + '">確認退回修改</button>' +
                  '<button type="button" class="sp-mini-btn" data-review-reject-cancel="' + esc(t.id) + '">取消</button>' +
                '</div>' +
              '</div>';
          }
        } else if (isDoing) {
          actionBarHtml =
            '<div class="sp-review-bar is-subtle">' +
              '<button type="button" class="sp-submit-review-btn" data-submit-review="' + esc(t.id) + '">🔍 送交審核</button>' +
            '</div>';
        }

        html += '<div class="sp-task-item' + (isReview ? ' is-review' : '') + '" data-open-task="' + esc(t.id) + '">' +
          '<div class="sp-task-title-row">' +
            '<span class="sp-id-badge">' + esc(t.id) + '</span>' +
            statusBadgeHtml(t) +
            '<span class="sp-task-title-text">' + esc(t.title) + '</span>' +
          '</div>' +
          '<div class="sp-task-foot">' +
            '<span class="sp-team-badge">' + agentAvatarHtml(t.agentId) + '<span>' + esc(tm.badge) + '</span></span>' +
            taskMetaHtml(t) +
            '<span class="sp-size-badge">' + esc(taskSize(t)) + '</span>' +
          '</div>' +
          reviewNoteHtml +
          (t.handoffNote ? '<div class="sp-handoff-note">🔄 交接：' + esc(t.handoffNote) + '</div>' : '') +
          actionBarHtml +
        '</div>';
      });
    });

    if (!html) {
      el.innerHTML = '<div class="sp-task-item" style="cursor:default"><span class="sp-card-sub">目前此篩選分類無工作項目。</span></div>';
      return;
    }
    el.innerHTML = html;

    if (state.rejectingTaskId) {
      var inp = document.getElementById('sp-reject-input-' + state.rejectingTaskId);
      if (inp) inp.focus();
    }
  }

  function renderBacklog(backlog) {
    var el = document.getElementById('sp-backlog-list');
    var cnt = document.getElementById('sp-backlog-count');
    if (cnt) cnt.textContent = String(backlog.length);
    if (!el) return;

    if (!backlog.length) {
      el.innerHTML = '<div class="sp-task-item" style="cursor:default"><span>目前無待辦 Backlog，需要時點右上角新增。</span></div>';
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
          '<span class="sp-team-badge">' + agentAvatarHtml(t.agentId) + '<span>' + esc(tm.badge) + '</span></span>' +
          taskMetaHtml(t) +
          '<div class="sp-task-actions">' +
            '<button class="sp-promote-btn" data-promote="' + esc(t.id) + '" type="button">排進 Sprint</button>' +
            '<span class="sp-size-badge">' + esc(taskSize(t)) + '</span>' +
          '</div>' +
        '</div>' +
        (t.handoffNote ? '<div class="sp-handoff-note">🔄 交接：' + esc(t.handoffNote) + '</div>' : '') +
      '</div>';
    }).join('');
  }

  function renderIncrements(sprint, done) {
    var el = document.getElementById('sp-increment-list');
    var cntEl = document.getElementById('sp-increment-count');
    var subEl = document.getElementById('sp-inc-sub');
    if (!el) return;

    var allIncs = sprint.increments || [];
    var goalMap = {};
    (sprint.goals || []).forEach(function (g) { goalMap[g.id] = g; });

    var visibleIncs = state.selectedGoalFilter
      ? allIncs.filter(function (inc) { return inc.goalId === state.selectedGoalFilter; })
      : allIncs;

    if (cntEl) cntEl.textContent = String(visibleIncs.length);
    if (subEl) {
      subEl.textContent = state.selectedGoalFilter
        ? ('已聚焦目標 ' + state.selectedGoalFilter)
        : '與 PO 目標綁定之具體成果';
    }

    var bundledIds = {};
    allIncs.forEach(function (inc) {
      (inc.taskIds || []).forEach(function (tid) { bundledIds[tid] = true; });
    });
    var unbundled = done.filter(function (t) { return !bundledIds[t.id]; });

    if (!visibleIncs.length) {
      var emptyMsg = state.selectedGoalFilter
        ? '此目標尚無成果，按右上「＋彙整成果」補登。'
        : '尚未建立與 PO 目標綁定的成果卡，點右上「＋彙整成果」將已完成工作歸納為交付價值。';
      el.innerHTML = '<div class="sp-inc-card"><span class="sp-card-sub">' + esc(emptyMsg) + '</span></div>';
      return;
    }

    var html = visibleIncs.map(function (inc) {
      var boundGoal = inc.goalId ? goalMap[inc.goalId] : null;
      var goalTagHtml = inc.goalId
        ? ('<button type="button" class="sp-inc-goal-tag" data-filter-goal="' + esc(inc.goalId) + '" title="點選聚焦或取消篩選此目標">🎯 ' +
           esc(inc.goalId + (boundGoal ? '｜' + boundGoal.title : '')) + '</button>')
        : '<span class="sp-inc-goal-tag" style="cursor:default;background:var(--sp-surface-soft)">⚠️ 未綁定 PO 目標</span>';

      var delivHtml = (inc.deliverables && inc.deliverables.length)
        ? '<ul class="sp-deliverables">' + inc.deliverables.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>'
        : '';

      var validLinks = (inc.links || []).filter(function (lk) { return lk && safeUrl(lk.url); });
      var linksHtml = validLinks.length
        ? '<div class="sp-inc-links">' + validLinks.map(function (lk) {
            return '<a class="sp-inc-link-pill" href="' + esc(safeUrl(lk.url)) + '" target="_blank" rel="noopener">↗ ' + esc(lk.label || lk.url) + '</a>';
          }).join('') + '</div>'
        : '';

      var taskIds = inc.taskIds || [];
      var provExpanded = !!state.expandedProvIds[inc.id];
      var provHtml = '';
      if (taskIds.length) {
        provHtml = '<div class="sp-prov-wrap">' +
          '<button type="button" class="sp-prov-toggle" data-toggle-prov="' + esc(inc.id) + '" aria-expanded="' + (provExpanded ? 'true' : 'false') + '">' +
            '關聯 ' + taskIds.length + ' 項工單 ' + (provExpanded ? '▾' : '▸') +
          '</button>' +
          (provExpanded
            ? '<div class="sp-prov-chips">' + taskIds.map(function (tid) {
                return '<button type="button" class="sp-chip-link" data-open-task="' + esc(tid) + '"><span class="sp-chip-id">' + esc(tid) + '</span></button>';
              }).join('') + '</div>'
            : '') +
        '</div>';
      }

      return '<article class="sp-inc-card">' +
        '<div class="sp-inc-goal-bar">' +
          goalTagHtml +
          '<button type="button" class="sp-inc-edit-btn" data-edit-inc="' + esc(inc.id) + '" title="編輯成果與目標綁定" aria-label="編輯成果">✎</button>' +
        '</div>' +
        '<div class="sp-inc-head">' +
          '<span>🏆 ' + esc(inc.title) + '</span>' +
          '<span class="sp-inc-date">' + esc(inc.dateLabel || '') + '</span>' +
        '</div>' +
        (inc.summary ? '<p class="sp-inc-summary">' + esc(inc.summary) + '</p>' : '') +
        delivHtml +
        linksHtml +
        provHtml +
      '</article>';
    }).join('');

    if (unbundled.length > 0 && !state.selectedGoalFilter) {
      html += '<div class="sp-unbundled-hint">' +
        '<span>💡 尚有 ' + unbundled.length + ' 項已完成工單待歸納至 PO 目標成果</span>' +
        '<button type="button" class="sp-mini-btn" id="btn-bundle-unbundled">＋ 立即彙整</button>' +
      '</div>';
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

    renderSprintSelect(sprint);
    renderMemberControls();

    var total = active.length + done.length;
    var reviewCount = active.filter(function (t) { return t.status === 'review'; }).length;
    var blockedCount = active.filter(function (t) { return t.status === 'blocked'; }).length;
    var doingCount = active.filter(function (t) { return t.status === 'in_progress'; }).length;
    var goals = sprint.goals || [];
    var achievedGoals = goals.filter(function (g) { return g.status === 'achieved'; }).length;

    document.getElementById('sp-meta-sub').textContent =
      sprint.sprintId + ' | ' + sprint.rangeLabel + ' | PO：Frank | Scrum Master：工頭（總管理者）';
    document.getElementById('sp-goal-text').textContent = goals.length
      ? ('PO 目標：' + achievedGoals + '/' + goals.length + ' 已達成')
      : ('PO 目標：' + (sprint.goal ? sprint.goal : '（點這裡新增 PO 目標）'));
    document.getElementById('sp-days-left').textContent = '剩 ' + sprint.daysLeft + ' 天';
    document.getElementById('sp-done-pill').textContent = '完成 ' + done.length + '/' + total;

    document.getElementById('kpi-done').textContent = done.length + ' / ' + total;
    document.getElementById('kpi-doing').textContent = String(doingCount);
    document.getElementById('kpi-review').textContent = String(reviewCount);
    document.getElementById('kpi-blocked').textContent = String(blockedCount);

    renderGoals(sprint);
    renderBurndown(sprint, active, done);
    renderStandup(sprint, active, done);
    renderActiveList(active);
    renderBacklog(info.backlog);
    renderIncrements(sprint, done);
    renderRetro(sprint);

    var meta = state.data.meta || {};
    document.getElementById('sp-footer-updated').textContent = '最後更新：' + (meta.updatedAt || '—');
    document.getElementById('sp-footer-storage').textContent =
      (state.storageLabel === 'cloud' ? '雲端' : '本機') + ' MongoDB (agent_dashboard) · SSE 即時同步';
  }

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
      '<label>管理金鑰或個人成員金鑰（Dashboard / Member Token）<input id="f-token" type="password" autocomplete="current-password" required></label>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">驗證並解鎖</button></div>' +
      '</form>');
    document.getElementById('form-unlock').addEventListener('submit', function (e) {
      e.preventDefault();
      var val = document.getElementById('f-token').value.trim();
      fetch('/api/auth/verify', { method: 'POST', headers: { 'X-Dashboard-Token': val } })
        .then(function (r) { if (!r.ok) throw new Error('管理金鑰或成員金鑰錯誤'); return r.json(); })
        .then(function (res) {
          state.writeToken = val;
          state.writeUnlocked = true;
          state.isAdmin = res.isAdmin !== false;
          state.currentMemberId = res.memberId || null;
          state.currentMemberName = res.memberName || null;
          localStorage.setItem(LS_WRITE_TOKEN, val);
          updateUnlockUi();
          closeModal();
          showToast(state.isAdmin ? '🔓 已以管理員身分開鎖' : ('🔑 已以成員「' + (state.currentMemberName || state.currentMemberId) + '」身分登入'));
        })
        .catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openGoalModal(editGoalId) {
    var sprint = getActiveSprintMeta();
    var goals = sprint.goals || [];
    var editing = editGoalId ? goals.find(function (g) { return g.id === editGoalId; }) : null;

    var listHtml = goals.length
      ? '<div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">' +
          '<strong style="font-size:0.82rem;">已立項的 PO 目標（' + goals.length + ' 項）</strong>' +
          goals.map(function (g) {
            return '<div class="sp-goal-manage-row">' +
              '<div style="min-width:0;flex:1;">' +
                '<div style="font-weight:800;font-size:0.83rem;">' + esc(g.id + ' · ' + g.title) + ' <span class="sp-goal-status is-' + esc(g.status || 'in_progress') + '">' + esc(GOAL_STATUS_LABEL[g.status] || g.status) + '</span></div>' +
                (g.poRequest ? '<div class="sp-card-sub">' + esc(g.poRequest) + '</div>' : '') +
              '</div>' +
              '<div style="display:flex;gap:4px;flex-shrink:0;">' +
                '<button type="button" class="sp-mini-btn" data-modal-edit-goal="' + esc(g.id) + '">編輯</button>' +
                '<button type="button" class="sp-mini-btn" data-modal-del-goal="' + esc(g.id) + '">刪除</button>' +
              '</div>' +
            '</div>';
          }).join('') +
        '</div>'
      : '';

    openModal('🎯 PO 目標管理（' + sprint.sprintId + '）',
      listHtml +
      '<form class="sp-form" id="form-goal">' +
      '<strong style="font-size:0.86rem;">' + (editing ? ('編輯目標 ' + editing.id) : '＋ 新增 PO 交辦目標') + '</strong>' +
      '<label>目標標題（PO 一句話定方向）<input id="g-title" type="text" required value="' + esc(editing ? editing.title : '') + '" placeholder="一句話寫清楚本期要達成的事"></label>' +
      '<label>PO 交辦背景 / 規劃指令<textarea id="g-po-req" rows="2" placeholder="記錄交辦時的關鍵規劃要求…">' + esc(editing ? (editing.poRequest || '') : '') + '</textarea></label>' +
      '<div class="sp-form-row">' +
        '<label>達成狀態<select id="g-status">' +
          '<option value="planned"' + (editing && editing.status === 'planned' ? ' selected' : '') + '>📌 規劃中</option>' +
          '<option value="in_progress"' + (!editing || editing.status === 'in_progress' ? ' selected' : '') + '>⚡ 進行中</option>' +
          '<option value="achieved"' + (editing && editing.status === 'achieved' ? ' selected' : '') + '>✅ 已達成</option>' +
        '</select></label>' +
        '<label>日期 / 時程標記<input id="g-date" type="text" value="' + esc(editing ? (editing.dateLabel || '') : '') + '" placeholder="例如：11/28"></label>' +
      '</div>' +
      '<div class="sp-form-actions">' +
        (editing ? '<button type="button" class="sp-mini-btn" id="btn-cancel-edit-goal">改為新增其他目標</button>' : '') +
        '<button class="sp-pill sp-btn sp-btn-pink" type="submit">' + (editing ? '儲存目標變更' : '新增 PO 目標') + '</button>' +
      '</div>' +
      '</form>');

    document.querySelectorAll('[data-modal-edit-goal]').forEach(function (b) {
      b.addEventListener('click', function () {
        openGoalModal(b.getAttribute('data-modal-edit-goal'));
      });
    });

    document.querySelectorAll('[data-modal-del-goal]').forEach(function (b) {
      b.addEventListener('click', function () {
        var gid = b.getAttribute('data-modal-del-goal');
        apiFetch('/api/sprint/goals/' + encodeURIComponent(gid) + '?sprintId=' + encodeURIComponent(sprint.sprintId), {
          method: 'DELETE'
        }).then(function () {
          fetchApiState(sprint.sprintId).then(function () { openGoalModal(); });
          showToast('🗑️ 已移除目標 ' + gid);
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    });

    var cancelEdit = document.getElementById('btn-cancel-edit-goal');
    if (cancelEdit) cancelEdit.addEventListener('click', function () { openGoalModal(); });

    document.getElementById('form-goal').addEventListener('submit', function (e) {
      e.preventDefault();
      var payload = {
        title: document.getElementById('g-title').value.trim(),
        poRequest: document.getElementById('g-po-req').value.trim(),
        status: document.getElementById('g-status').value,
        dateLabel: document.getElementById('g-date').value.trim(),
        sprintId: sprint.sprintId
      };
      var req = editing
        ? apiFetch('/api/sprint/goals/' + encodeURIComponent(editing.id), { method: 'PATCH', body: JSON.stringify(payload) })
        : apiFetch('/api/sprint/goals', { method: 'POST', body: JSON.stringify(payload) });
      req.then(function () {
        closeModal();
        fetchApiState(sprint.sprintId);
        showToast(editing ? '✅ 已更新 PO 目標' : '🎯 已新增 PO 目標');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openAddTaskModal(defaultMode) {
    var sprint = getActiveSprintMeta();
    var agents = (state.data && state.data.agents) ? state.data.agents : [];
    var agentOpts = agents.map(function (a) {
      return '<option value="' + esc(a.id) + '">' + esc(a.name) + '（' + esc(a.roleTitle) + '）</option>';
    }).join('');
    var defaultAssignee = state.selectedMemberFilter && state.selectedMemberFilter !== 'unassigned'
      ? state.selectedMemberFilter
      : (state.currentMemberId || 'frank');
    var memberOpts = getMembersList().map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (m.id === defaultAssignee ? ' selected' : '') + '>' + esc(m.name) + '（' + esc(m.id) + '）</option>';
    }).join('') + '<option value="unassigned"' + (state.selectedMemberFilter === 'unassigned' ? ' selected' : '') + '>未指派公池</option>';
    var isBacklog = defaultMode === 'backlog';
    openModal(isBacklog ? '📥 新增 Product Backlog 工作' : '＋ 新增本期 Sprint 工作',
      '<form class="sp-form" id="form-task">' +
      '<label>工作標題<input id="t-title" type="text" required placeholder="例如：補強成交量異常檢測單元測試"></label>' +
      '<div class="sp-form-row">' +
        '<label>負責成員（PC／NB 收單人）<select id="t-assignee">' + memberOpts + '</select></label>' +
        '<label>專責 Agent<select id="t-agent">' + agentOpts + '</select></label>' +
      '</div>' +
      '<div class="sp-form-row">' +
        '<label>規模 / 優先度<select id="t-size"><option value="M">M（中，P1）</option><option value="S">S（小，P2）</option><option value="L">L（大，P0）</option></select></label>' +
        '<label>目標網站 / 模組<input id="t-site" type="text" value="portal"></label>' +
      '</div>' +
      '<label>補充說明<textarea id="t-desc" rows="3"></textarea></label>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">' + (isBacklog ? '加入 Backlog' : '加入本期 Sprint') + '</button></div>' +
      '</form>');
    document.getElementById('form-task').addEventListener('submit', function (e) {
      e.preventDefault();
      var sz = document.getElementById('t-size').value;
      var prio = sz === 'L' ? 'P0' : (sz === 'M' ? 'P1' : 'P2');
      apiFetch('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: document.getElementById('t-title').value.trim(),
          assigneeId: document.getElementById('t-assignee').value,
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
        fetchApiState(sprint.sprintId);
        showToast('✅ 已新增工作');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openTaskDetailModal(taskId) {
    var all = (state.data && state.data.tasks) ? state.data.tasks : [];
    var t = all.find(function (x) { return x.id === taskId; });
    if (!t) return;
    var tm = teamOf(t);
    var sprint = getActiveSprintMeta();
    var assigneeOpts = getMembersList().map(function (m) {
      return '<option value="' + esc(m.id) + '"' + ((t.assigneeId || 'frank') === m.id ? ' selected' : '') + '>' + esc(m.name) + '</option>';
    }).join('') + '<option value="unassigned"' + (t.assigneeId === 'unassigned' ? ' selected' : '') + '>未指派公池</option>';

    var lockInfo = t.claimedByDevice
      ? ('💻 鎖定裝置：<strong>' + esc(memberNameById(t.claimedByMember) + ' @ ' + t.claimedByDevice) + '</strong>' + (t.leaseExpiresAt ? ('（租約至 ' + esc(t.leaseExpiresAt.slice(11, 16)) + '）') : ''))
      : '🔓 目前未被任何電腦鎖定';

    var reviewSectionHtml = '';
    if (t.status === 'review') {
      reviewSectionHtml =
        '<div class="sp-modal-review-box">' +
          '<strong>🔍 此工作等待 Frank 審核結案</strong>' +
          '<div class="sp-review-bar">' +
            '<button class="sp-review-btn is-approve" id="btn-modal-review-approve" type="button">✓ 審核通過（標記完成）</button>' +
          '</div>' +
          '<div class="sp-reject-box">' +
            '<input id="modal-reject-note" class="sp-reject-input" type="text" placeholder="若需修改，請輸入退回意見（選填）" maxlength="300">' +
            '<button class="sp-review-btn is-reject-confirm" id="btn-modal-review-reject" type="button">↩ 退回修改</button>' +
          '</div>' +
        '</div>';
    } else if (t.reviewNote) {
      reviewSectionHtml =
        '<div class="sp-review-note">' +
          (t.reviewStatus === 'rejected' ? '↩ 最近退回意見：' : '✅ 審核備註：') +
          esc(t.reviewNote) +
          (t.reviewedAt ? ' (' + esc(t.reviewedAt) + ')' : '') +
        '</div>';
    }

    openModal(t.id + ' · ' + t.title,
      '<div class="sp-form">' +
        '<div><span class="sp-team-badge">' + esc(tm.badge) + '</span> ' + statusBadgeHtml(t) + ' ' + taskMetaHtml(t) + ' · 更新：' + esc(t.updatedAt || '—') + '</div>' +
        '<div class="sp-card-sub">' + lockInfo + ' · 分支：<code>' + esc(t.branch || '—') + '</code></div>' +
        reviewSectionHtml +
        (t.handoffNote ? '<div class="sp-handoff-note">🔄 交接備註：' + esc(t.handoffNote) + '</div>' : '') +
        (t.description ? '<p style="margin:4px 0">' + esc(t.description) + '</p>' : '') +
        '<div class="sp-form-row">' +
          '<label>指派負責成員<select id="t-detail-assignee">' + assigneeOpts + '</select></label>' +
          '<div style="display:flex;align-items:flex-end;"><button class="sp-mini-btn" id="btn-save-assignee" type="button">更新負責人</button></div>' +
        '</div>' +
        '<div class="sp-form-actions" style="justify-content:flex-start">' +
          '<button class="sp-mini-btn" data-set-st="in_progress" type="button">⚡ 進行中</button>' +
          '<button class="sp-mini-btn" data-set-st="review" type="button">🔍 送交審核</button>' +
          '<button class="sp-mini-btn" data-set-st="blocked" type="button">⛔ 卡關</button>' +
          '<button class="sp-mini-btn" data-set-st="done" type="button">✅ 已完成</button>' +
        '</div>' +
        (t.status !== 'done'
          ? ('<details style="border:1.5px solid var(--sp-border);border-radius:10px;padding:8px 10px;">' +
              '<summary style="cursor:pointer;font-weight:800;font-size:0.86rem;">🔄 換電腦繼續做：釋放鎖定並寫下交接備註</summary>' +
              '<div class="sp-form" style="margin-top:8px;">' +
                '<label>交接進度說明<input id="rel-note" type="text" value="' + esc(t.handoffNote || '') + '" placeholder="例如：後端已過測試，切至 PC 補前端與截圖"></label>' +
                '<label>Git 分支名稱<input id="rel-branch" type="text" value="' + esc(t.branch || '') + '"></label>' +
                '<div class="sp-form-actions"><button class="sp-mini-btn" id="btn-release-handoff" type="button">釋放鎖定供另一台 PC／NB 接手</button></div>' +
              '</div>' +
            '</details>')
          : '') +
        '<div id="t-report-box"><span class="sp-card-sub">載入詳細成果報告中…</span></div>' +
      '</div>');

    document.getElementById('btn-save-assignee').addEventListener('click', function () {
      var nextAssignee = document.getElementById('t-detail-assignee').value;
      apiFetch('/api/tasks/' + encodeURIComponent(t.id), {
        method: 'PATCH',
        body: JSON.stringify({ assigneeId: nextAssignee, sprintId: sprint.sprintId })
      }).then(function () {
        fetchApiState(sprint.sprintId).then(function () { openTaskDetailModal(t.id); });
        showToast('✅ 已改派給 ' + memberNameById(nextAssignee));
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });

    var relBtn = document.getElementById('btn-release-handoff');
    if (relBtn) {
      relBtn.addEventListener('click', function () {
        var note = document.getElementById('rel-note').value.trim();
        var branch = document.getElementById('rel-branch').value.trim();
        apiFetch('/api/tasks/' + encodeURIComponent(t.id) + '/release', {
          method: 'POST',
          body: JSON.stringify({ handoffNote: note, branch: branch || null, targetStatus: 'todo' })
        }).then(function () {
          closeModal();
          fetchApiState(sprint.sprintId);
          showToast('🔄 已釋放 ' + t.id + '，可在另一台電腦直接接手');
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    }

    var modalApproveBtn = document.getElementById('btn-modal-review-approve');
    if (modalApproveBtn) {
      modalApproveBtn.addEventListener('click', function () {
        submitTaskReview(t.id, 'approve', '', true);
      });
    }
    var modalRejectBtn = document.getElementById('btn-modal-review-reject');
    if (modalRejectBtn) {
      modalRejectBtn.addEventListener('click', function () {
        var noteEl = document.getElementById('modal-reject-note');
        submitTaskReview(t.id, 'reject', noteEl ? noteEl.value.trim() : '', true);
      });
    }

    document.querySelectorAll('[data-set-st]').forEach(function (b) {
      b.addEventListener('click', function () {
        var next = b.getAttribute('data-set-st');
        apiFetch('/api/tasks/' + encodeURIComponent(t.id), {
          method: 'PATCH',
          body: JSON.stringify({ status: next, sprintId: sprint.sprintId })
        }).then(function () {
          closeModal();
          fetchApiState(sprint.sprintId);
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

  function submitTaskReview(taskId, decision, note, shouldCloseModal) {
    var sprint = getActiveSprintMeta();
    return apiFetch('/api/tasks/' + encodeURIComponent(taskId) + '/review', {
      method: 'POST',
      body: JSON.stringify({ decision: decision, note: note || '', notify: false })
    }).then(function () {
      state.rejectingTaskId = null;
      if (shouldCloseModal) closeModal();
      return fetchApiState(sprint.sprintId).then(function () {
        showToast(decision === 'approve'
          ? ('✅ ' + taskId + ' 已審核通過，移至已完成')
          : ('↩ ' + taskId + ' 已退回修改並改回進行中'));
      });
    }).catch(function (ex) { showToast('❌ ' + ex.message); });
  }

  function openTeamModal() {
    var members = getMembersList();
    var devices = getDevicesList();
    var canAdmin = !state.writeProtected || (state.writeUnlocked && state.isAdmin);
    var origin = location.protocol === 'http:' || location.protocol === 'https:' ? location.origin : 'https://your-dashboard.example';

    var issuedHtml = state.lastIssuedToken
      ? ('<div class="sp-token-box">' +
          '<strong>🔑 新金鑰已核發（僅顯示這一次，請立刻複製交給「' + esc(state.lastIssuedToken.memberId) + '」）</strong>' +
          '<code class="sp-token-code">' + esc(state.lastIssuedToken.token) + '</code>' +
          '<div class="sp-form-actions" style="justify-content:flex-start;margin-top:0;">' +
            '<button type="button" class="sp-mini-btn" id="btn-copy-issued-token">📋 複製個人金鑰</button>' +
            '<button type="button" class="sp-mini-btn" id="btn-copy-issued-init">📋 複製電腦初始化指令</button>' +
            '<button type="button" class="sp-mini-btn" id="btn-dismiss-issued">隱藏金鑰</button>' +
          '</div>' +
        '</div>')
      : '';

    var memberRows = members.map(function (m) {
      var btns = canAdmin
        ? ('<div style="display:flex;gap:4px;flex-wrap:wrap;flex-shrink:0;">' +
            '<button type="button" class="sp-mini-btn" data-rotate-token="' + esc(m.id) + '">' + (m.hasToken ? '🔄 重設金鑰' : '🔑 核發金鑰') + '</button>' +
            (m.hasToken ? '<button type="button" class="sp-mini-btn" data-revoke-token="' + esc(m.id) + '">撤銷</button>' : '') +
            (m.id !== 'frank' ? '<button type="button" class="sp-mini-btn" data-del-member="' + esc(m.id) + '">刪除</button>' : '') +
          '</div>')
        : '';
      return '<div class="sp-goal-manage-row">' +
        '<div style="min-width:0;flex:1;">' +
          '<div style="font-weight:800;">👤 ' + esc(m.name) + ' <span class="sp-card-sub">(' + esc(m.id) + (m.role ? ' · ' + m.role : '') + ')</span></div>' +
          '<div class="sp-card-sub">金鑰：' + (m.hasToken ? esc(m.tokenHint || '已設定') : '未核發') + ' · 裝置：' + (m.onlineDeviceCount || 0) + ' 線上 / 共 ' + (m.deviceCount || 0) + ' 台</div>' +
        '</div>' +
        btns +
      '</div>';
    }).join('');

    var deviceRows = devices.length
      ? devices.map(function (d) {
          return '<div class="sp-goal-manage-row">' +
            '<div style="min-width:0;flex:1;">' +
              '<div style="font-weight:800;">' + (d.online ? '🟢' : '⚪') + ' ' + esc(d.label || d.id) + ' <span class="sp-card-sub">(' + esc(d.id) + ' · ' + esc(memberNameById(d.memberId)) + ')</span></div>' +
              '<div class="sp-card-sub">AI Client：' + esc(d.clientType || '—') + ' · OS：' + esc(d.osName || '—') + ' · 最後上線：' + esc(d.lastSeenAt || '—') + '</div>' +
            '</div>' +
            '<button type="button" class="sp-mini-btn" data-del-device="' + esc(d.id) + '">移除</button>' +
          '</div>';
        }).join('')
      : '<span class="sp-card-sub">尚無任何 PC 或 NB 報到。請在電腦下載 dashboard_client.py 執行 register。</span>';

    var addMemberHtml = canAdmin
      ? ('<form class="sp-form" id="form-add-member" style="border-top:1.5px solid var(--sp-line);padding-top:10px;">' +
          '<strong>＋ 新增 Scrum 成員</strong>' +
          '<div class="sp-form-row">' +
            '<label>成員 ID（小寫英數，供 CLI 用）<input id="m-id" type="text" required placeholder="例如：alex" pattern="[a-z0-9][a-z0-9._-]{0,31}"></label>' +
            '<label>顯示名稱<input id="m-name" type="text" required placeholder="例如：Alex"></label>' +
          '</div>' +
          '<div class="sp-form-row">' +
            '<label>角色分工<input id="m-role" type="text" placeholder="例如：後端 / API 開發"></label>' +
            '<label style="flex-direction:row;align-items:center;gap:8px;padding-top:22px;"><input id="m-gen-tok" type="checkbox" checked style="width:auto"> 建立後立刻核發個人金鑰</label>' +
          '</div>' +
          '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">新增成員並核發金鑰</button></div>' +
        '</form>')
      : '<div class="sp-card-sub">🔒 若要新增同事或核發／撤銷金鑰，請先用「管理員金鑰」解鎖編輯權限。</div>';

    openModal('👥 Scrum 團隊成員與多裝置管理',
      '<div class="sp-form">' +
        issuedHtml +
        '<div><strong>團隊成員（' + members.length + ' 人）</strong><div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;">' + memberRows + '</div></div>' +
        addMemberHtml +
        '<div style="border-top:1.5px solid var(--sp-line);padding-top:10px;"><strong>已註冊 PC／NB 裝置（' + devices.length + ' 台）</strong><div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;">' + deviceRows + '</div></div>' +
      '</div>');

    var cpTok = document.getElementById('btn-copy-issued-token');
    if (cpTok && state.lastIssuedToken) {
      cpTok.addEventListener('click', function () { copyText(state.lastIssuedToken.token, '🔑 已複製個人金鑰'); });
    }
    var cpInit = document.getElementById('btn-copy-issued-init');
    if (cpInit && state.lastIssuedToken) {
      cpInit.addEventListener('click', function () {
        var mid = state.lastIssuedToken.memberId;
        var cmd = 'python dashboard_client.py init --url "' + origin + '" --member "' + mid + '" --device "' + mid + '-nb" --client antigravity --token "' + state.lastIssuedToken.token + '"';
        copyText(cmd, '📋 已複製初始化指令');
      });
    }
    var disBtn = document.getElementById('btn-dismiss-issued');
    if (disBtn) {
      disBtn.addEventListener('click', function () {
        state.lastIssuedToken = null;
        openTeamModal();
      });
    }

    document.querySelectorAll('[data-rotate-token]').forEach(function (b) {
      b.addEventListener('click', function () {
        var mid = b.getAttribute('data-rotate-token');
        apiFetch('/api/members/' + encodeURIComponent(mid) + '/token', { method: 'POST' })
          .then(function (res) {
            state.lastIssuedToken = { memberId: mid, token: res.issuedToken };
            return fetchApiState();
          })
          .then(function () { openTeamModal(); })
          .catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    });

    document.querySelectorAll('[data-revoke-token]').forEach(function (b) {
      b.addEventListener('click', function () {
        var mid = b.getAttribute('data-revoke-token');
        apiFetch('/api/members/' + encodeURIComponent(mid) + '/token', { method: 'DELETE' })
          .then(function () { state.lastIssuedToken = null; return fetchApiState(); })
          .then(function () { openTeamModal(); showToast('🔒 已撤銷 ' + mid + ' 金鑰'); })
          .catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    });

    document.querySelectorAll('[data-del-member]').forEach(function (b) {
      b.addEventListener('click', function () {
        var mid = b.getAttribute('data-del-member');
        apiFetch('/api/members/' + encodeURIComponent(mid), { method: 'DELETE' })
          .then(function () { return fetchApiState(); })
          .then(function () { openTeamModal(); showToast('🗑️ 已移除成員 ' + mid); })
          .catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    });

    document.querySelectorAll('[data-del-device]').forEach(function (b) {
      b.addEventListener('click', function () {
        var did = b.getAttribute('data-del-device');
        apiFetch('/api/devices/' + encodeURIComponent(did), { method: 'DELETE' })
          .then(function () { return fetchApiState(); })
          .then(function () { openTeamModal(); showToast('🗑️ 已移除裝置 ' + did); })
          .catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    });

    var addForm = document.getElementById('form-add-member');
    if (addForm) {
      addForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var mid = document.getElementById('m-id').value.trim().toLowerCase();
        var gen = document.getElementById('m-gen-tok').checked;
        apiFetch('/api/members', {
          method: 'POST',
          body: JSON.stringify({
            id: mid,
            name: document.getElementById('m-name').value.trim(),
            role: document.getElementById('m-role').value.trim(),
            generateToken: gen
          })
        }).then(function (res) {
          if (res.issuedToken) {
            state.lastIssuedToken = { memberId: mid, token: res.issuedToken };
          }
          return fetchApiState();
        }).then(function () {
          openTeamModal();
          showToast('✅ 已新增成員 ' + mid);
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    }
  }

  function openOnboardingModal() {
    var members = getMembersList();
    var defaultMid = state.selectedMemberFilter && state.selectedMemberFilter !== 'unassigned' ? state.selectedMemberFilter : 'frank';
    var memberOpts = members.map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (m.id === defaultMid ? ' selected' : '') + '>' + esc(m.name) + '（' + esc(m.id) + '）</option>';
    }).join('');
    var baseOrigin = (location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : 'https://your-dashboard.example';
    var currentMd = '';

    openModal('📄 團隊入列指南（適用 Antigravity / Claude Code / GitHub Copilot）',
      '<div class="sp-form">' +
        '<div class="sp-card-sub">選擇成員與本機代號後，可直接複製或下載成 .md，交給同事電腦上的 AI 讀一次就完成連線與多代理設定。</div>' +
        '<div class="sp-form-row">' +
          '<label>成員 ID<select id="ob-member">' + memberOpts + '</select></label>' +
          '<label>本機代號（PC／NB）<input id="ob-device" type="text" value="' + esc(defaultMid + '-nb') + '" placeholder="例如：frank-nb 或 frank-pc"></label>' +
        '</div>' +
        '<div class="sp-form-actions" style="justify-content:flex-start">' +
          '<button type="button" class="sp-pill sp-btn sp-btn-pink" id="btn-copy-ob-md">📋 複製入列指南 (.md)</button>' +
          '<a class="sp-mini-btn" id="btn-dl-ob-md" href="/api/onboarding.md" download="SCRUM-TEAM-ONBOARDING.md" style="text-decoration:none;display:inline-flex;align-items:center;">⬇ 下載 .md</a>' +
          '<a class="sp-mini-btn" href="/api/client/dashboard_client.py" download="dashboard_client.py" style="text-decoration:none;display:inline-flex;align-items:center;">⬇ 下載 dashboard_client.py</a>' +
        '</div>' +
        '<pre class="sp-onboard-pre" id="ob-preview">載入入列指南中…</pre>' +
      '</div>');

    function refreshPreview() {
      var mid = document.getElementById('ob-member').value || 'frank';
      var did = (document.getElementById('ob-device').value || (mid + '-nb')).trim();
      var mdUrl = '/api/onboarding.md?memberId=' + encodeURIComponent(mid) + '&deviceId=' + encodeURIComponent(did) + '&url=' + encodeURIComponent(baseOrigin);
      var dlBtn = document.getElementById('btn-dl-ob-md');
      if (dlBtn) dlBtn.href = mdUrl;
      fetch(mdUrl, { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (txt) {
          currentMd = txt;
          var pre = document.getElementById('ob-preview');
          if (pre) pre.textContent = txt;
        })
        .catch(function () {
          currentMd = '# Scrum 入列指南 (' + mid + ' / ' + did + ')\n\n請連線至看板下載 /api/onboarding.md 與 /api/client/dashboard_client.py。';
          var pre = document.getElementById('ob-preview');
          if (pre) pre.textContent = currentMd;
        });
    }

    document.getElementById('ob-member').addEventListener('change', function () {
      var mid = document.getElementById('ob-member').value || 'frank';
      document.getElementById('ob-device').value = mid + '-nb';
      refreshPreview();
    });
    document.getElementById('ob-device').addEventListener('input', refreshPreview);
    document.getElementById('btn-copy-ob-md').addEventListener('click', function () {
      copyText(currentMd || (document.getElementById('ob-preview') || {}).textContent || '', '📋 已複製 SCRUM-TEAM-ONBOARDING.md');
    });
    refreshPreview();
  }

  function openRetroModal(cat) {
    var sprint = getActiveSprintMeta();
    var titles = { good: '🔥 新增「做得好」', improve: '🔧 新增「要改進」', tryNext: '🧪 新增「下期試試」' };
    openModal(titles[cat] || '🔄 新增回顧',
      '<form class="sp-form" id="form-retro">' +
      '<label>內容<textarea id="r-text" rows="3" required placeholder="寫下本期雙週觀察或下期行動實驗…"></textarea></label>' +
      '<div class="sp-form-actions"><button class="sp-pill sp-btn sp-btn-pink" type="submit">新增回顧</button></div>' +
      '</form>');
    document.getElementById('form-retro').addEventListener('submit', function (e) {
      e.preventDefault();
      apiFetch('/api/sprint/retro', {
        method: 'POST',
        body: JSON.stringify({ category: cat, text: document.getElementById('r-text').value.trim(), sprintId: sprint.sprintId })
      }).then(function () {
        closeModal();
        fetchApiState(sprint.sprintId);
        showToast('✅ 已新增回顧項目');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openIncrementModal(editIncId) {
    var info = classifySprintTasks();
    var sprint = info.sprint;
    var goals = sprint.goals || [];
    var existing = editIncId ? (sprint.increments || []).find(function (x) { return x.id === editIncId; }) : null;

    var goalOpts = '<option value="">（選擇綁定之 PO 目標）</option>' + goals.map(function (g) {
      var sel = (existing && existing.goalId === g.id) || (!existing && state.selectedGoalFilter === g.id);
      return '<option value="' + esc(g.id) + '"' + (sel ? ' selected' : '') + '>' + esc(g.id + ' · ' + g.title) + '</option>';
    }).join('');

    var bundledIds = {};
    (sprint.increments || []).forEach(function (inc) {
      if (existing && inc.id === existing.id) return;
      (inc.taskIds || []).forEach(function (tid) { bundledIds[tid] = true; });
    });
    var candidates = info.done.filter(function (t) {
      return !bundledIds[t.id] || (existing && (existing.taskIds || []).indexOf(t.id) !== -1);
    });
    var existingTaskSet = {};
    if (existing) (existing.taskIds || []).forEach(function (tid) { existingTaskSet[tid] = true; });

    var checkHtml = candidates.length
      ? '<div style="display:flex;flex-direction:column;gap:4px;max-height:140px;overflow-y:auto;padding:4px 0;">' +
          candidates.map(function (t) {
            var checked = existing ? !!existingTaskSet[t.id] : true;
            return '<label style="flex-direction:row;align-items:center;gap:8px;font-weight:600">' +
              '<input type="checkbox" name="inc-tid" value="' + esc(t.id) + '"' + (checked ? ' checked' : '') + ' style="width:auto"> ' +
              esc(t.id + ' · ' + t.title) + '</label>';
          }).join('') +
        '</div>'
      : '<span class="sp-card-sub">已完成工單皆已歸納，可直接新增或修改成果。</span>';

    var linksText = existing && existing.links
      ? existing.links.map(function (lk) { return (lk.label || lk.url) + '|' + lk.url; }).join('\n')
      : '';
    var delivText = existing && existing.deliverables ? existing.deliverables.join('\n') : '';

    openModal(existing ? ('🏆 編輯成果 ' + existing.id) : '🏆 彙整目標綁定成果 Increment',
      '<form class="sp-form" id="form-inc">' +
      '<label>綁定 PO 目標<select id="i-goal">' + goalOpts + '</select></label>' +
      '<div class="sp-form-row">' +
        '<label>成果標題<input id="i-title" type="text" required value="' + esc(existing ? existing.title : '') + '" placeholder="例如：全站實景字卡與宣傳短片上線"></label>' +
        '<label>完成日期標記<input id="i-date" type="text" value="' + esc(existing ? (existing.dateLabel || '') : '') + '" placeholder="例如：11/28"></label>' +
      '</div>' +
      '<label>成果摘要（說明對使用者／產品帶來的具體價值）<textarea id="i-sum" rows="2" placeholder="一句話總結完成交付的價值…">' + esc(existing ? (existing.summary || '') : '') + '</textarea></label>' +
      '<label>具體交付項目（一行一項）<textarea id="i-deliverables" rows="3" placeholder="新增 /portfolio-promos/ 三風格試看頁&#10;入口頁加入 5 秒合輯預覽字卡">' + esc(delivText) + '</textarea></label>' +
      '<label>線上連結（一行一個，格式：顯示文字|網址）<textarea id="i-links" rows="2" placeholder="服務入口|https://43-133-44-216.sslip.io/">' + esc(linksText) + '</textarea></label>' +
      '<div style="display:flex;flex-direction:column;gap:4px"><strong style="font-size:0.82rem">關聯已完成工單（收合備查）：</strong>' + checkHtml + '</div>' +
      '<div class="sp-form-actions">' +
        (existing ? '<button type="button" class="sp-mini-btn" id="btn-del-inc">刪除成果</button>' : '') +
        '<button class="sp-pill sp-btn sp-btn-pink" type="submit">' + (existing ? '儲存成果變更' : '建立目標成果卡') + '</button>' +
      '</div>' +
      '</form>');

    var delBtn = document.getElementById('btn-del-inc');
    if (delBtn && existing) {
      delBtn.addEventListener('click', function () {
        apiFetch('/api/sprint/increments/' + encodeURIComponent(existing.id) + '?sprintId=' + encodeURIComponent(sprint.sprintId), {
          method: 'DELETE'
        }).then(function () {
          closeModal();
          fetchApiState(sprint.sprintId);
          showToast('🗑️ 已刪除成果 ' + existing.id);
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
      });
    }

    document.getElementById('form-inc').addEventListener('submit', function (e) {
      e.preventDefault();
      var picked = Array.from(document.querySelectorAll('input[name="inc-tid"]:checked')).map(function (x) { return x.value; });
      var delivs = document.getElementById('i-deliverables').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
      var parsedLinks = document.getElementById('i-links').value.split('\n').map(function (line) {
        var s = line.trim();
        if (!s) return null;
        var sep = s.indexOf('|');
        if (sep === -1) return { label: s, url: s };
        return { label: s.slice(0, sep).trim(), url: s.slice(sep + 1).trim() };
      }).filter(function (lk) { return lk && safeUrl(lk.url); });

      var payload = {
        goalId: document.getElementById('i-goal').value.trim(),
        title: document.getElementById('i-title').value.trim(),
        summary: document.getElementById('i-sum').value.trim(),
        deliverables: delivs,
        links: parsedLinks,
        taskIds: picked,
        dateLabel: document.getElementById('i-date').value.trim(),
        sprintId: sprint.sprintId
      };
      var req = existing
        ? apiFetch('/api/sprint/increments/' + encodeURIComponent(existing.id), { method: 'PATCH', body: JSON.stringify(payload) })
        : apiFetch('/api/sprint/increments', { method: 'POST', body: JSON.stringify(payload) });
      req.then(function () {
        closeModal();
        fetchApiState(sprint.sprintId);
        showToast(existing ? '✅ 已更新目標成果卡' : '🏆 已彙整新成果卡');
      }).catch(function (ex) { showToast('❌ ' + ex.message); });
    });
  }

  function openHistoryModal() {
    var sprints = getSprintsList();
    var allDone = classifySprintTasks().allDone;

    var sprintsHtml = sprints.map(function (sp) {
      var goals = sp.goals || [];
      var incs = sp.increments || [];
      var goalMap = {};
      goals.forEach(function (g) { goalMap[g.id] = g; });
      var achieved = goals.filter(function (g) { return g.status === 'achieved'; }).length;

      var incSummaryRows = incs.length
        ? '<div style="display:flex;flex-direction:column;gap:5px;">' + incs.map(function (inc) {
            var g = goalMap[inc.goalId];
            return '<div style="font-size:0.79rem;padding:5px 8px;border-radius:8px;border:1px solid var(--sp-line);background:var(--sp-surface);">' +
              '<strong>' + esc((inc.goalId ? inc.goalId + '｜' : '') + inc.title) + '</strong>' +
              (g ? '<span class="sp-card-sub">（' + esc(GOAL_STATUS_LABEL[g.status] || g.status) + '）</span>' : '') +
              (inc.summary ? '<div class="sp-card-sub">' + esc(inc.summary) + '</div>' : '') +
            '</div>';
          }).join('') + '</div>'
        : '<span class="sp-card-sub">此期尚未彙整成果項目。</span>';

      return '<div class="sp-hist-block">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          '<div><strong>' + esc(sp.sprintId) + '</strong> · <span class="sp-card-sub">' + esc(sp.rangeLabel || '') + ' · PO 目標 ' + achieved + '/' + goals.length + ' · 成果 ' + incs.length + ' 項</span></div>' +
          '<button type="button" class="sp-mini-btn" data-switch-sprint="' + esc(sp.sprintId) + '">切換檢視此期</button>' +
        '</div>' +
        incSummaryRows +
      '</div>';
    }).join('');

    var rawTaskRows = allDone.map(function (t) {
      return '<div class="sp-task-item" data-open-task="' + esc(t.id) + '">' +
        '<div class="sp-task-title-row"><span class="sp-id-badge">' + esc(t.id) + '</span><span>' + esc(t.title) + '</span></div>' +
        '<div class="sp-task-foot"><span class="sp-team-badge">' + esc(teamOf(t).badge) + '</span><span class="sp-card-sub">' + esc((t.sprintId || '') + ' · ' + (t.updatedAt || '')) + '</span></div>' +
      '</div>';
    }).join('');

    openModal('📚 歷期雙週 Sprint 與目標成果總覽',
      '<div style="display:flex;flex-direction:column;gap:12px;">' +
        sprintsHtml +
        '<details style="border-top:1px solid var(--sp-line);padding-top:10px;">' +
          '<summary style="cursor:pointer;font-weight:800;font-size:0.84rem;">展開原始已完成工單明細（共 ' + allDone.length + ' 項）</summary>' +
          '<div class="sp-scroll-list" style="max-height:240px;margin-top:8px;">' + (rawTaskRows || '<span class="sp-card-sub">尚無完成紀錄</span>') + '</div>' +
        '</details>' +
      '</div>');

    document.querySelectorAll('[data-switch-sprint]').forEach(function (b) {
      b.addEventListener('click', function () {
        var sid = b.getAttribute('data-switch-sprint');
        state.selectedSprintId = sid;
        state.selectedGoalFilter = null;
        closeModal();
        renderAll();
        if (location.protocol === 'http:' || location.protocol === 'https:') {
          fetchApiState(sid);
        }
      });
    });
  }

  function fetchApiState(sprintIdOverride) {
    var targetSid = sprintIdOverride !== undefined ? sprintIdOverride : state.selectedSprintId;
    var url = targetSid ? ('/api/state?sprintId=' + encodeURIComponent(targetSid)) : '/api/state';
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        state.data = data;
        if (!state.selectedSprintId && data && data.sprint) {
          state.selectedSprintId = data.sprint.sprintId;
        }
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
        state.isAdmin = st.isAdmin !== false;
        state.currentMemberId = st.memberId || null;
        state.currentMemberName = st.memberName || null;
        state.storageLabel = st.storage || 'local';
        updateUnlockUi();
      })
      .catch(function () {});
  }

  function init() {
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
    document.getElementById('sp-sprint-select').addEventListener('change', function (e) {
      state.selectedSprintId = e.target.value;
      state.selectedGoalFilter = null;
      renderAll();
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        fetchApiState(state.selectedSprintId);
      }
    });
    document.getElementById('sp-member-filter').addEventListener('change', function (e) {
      state.selectedMemberFilter = e.target.value || '';
      renderAll();
    });
    document.getElementById('btn-manage-team').addEventListener('click', openTeamModal);
    document.getElementById('btn-onboarding-md').addEventListener('click', openOnboardingModal);
    document.getElementById('btn-edit-goal').addEventListener('click', function () { openGoalModal(); });
    document.getElementById('btn-add-goal').addEventListener('click', function () { openGoalModal(); });
    document.getElementById('btn-clear-goal-filter').addEventListener('click', function () {
      state.selectedGoalFilter = null;
      renderAll();
    });
    document.getElementById('btn-add-sprint-task').addEventListener('click', function () { openAddTaskModal('sprint'); });
    document.getElementById('btn-add-backlog').addEventListener('click', function () { openAddTaskModal('backlog'); });
    document.getElementById('btn-add-increment').addEventListener('click', function () { openIncrementModal(); });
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
      var bundleBtn = e.target.closest('#btn-bundle-unbundled');
      if (bundleBtn) {
        openIncrementModal();
        return;
      }

      var editGoalBtn = e.target.closest('[data-edit-goal]');
      if (editGoalBtn) {
        e.stopPropagation();
        openGoalModal(editGoalBtn.getAttribute('data-edit-goal'));
        return;
      }

      var editIncBtn = e.target.closest('[data-edit-inc]');
      if (editIncBtn) {
        e.stopPropagation();
        openIncrementModal(editIncBtn.getAttribute('data-edit-inc'));
        return;
      }

      var filterGoalEl = e.target.closest('[data-filter-goal]');
      if (filterGoalEl) {
        var gid = filterGoalEl.getAttribute('data-filter-goal');
        state.selectedGoalFilter = (state.selectedGoalFilter === gid) ? null : gid;
        renderAll();
        return;
      }

      var toggleProv = e.target.closest('[data-toggle-prov]');
      if (toggleProv) {
        var incId = toggleProv.getAttribute('data-toggle-prov');
        state.expandedProvIds[incId] = !state.expandedProvIds[incId];
        renderAll();
        return;
      }

      var activeFilterBtn = e.target.closest('[data-active-filter]');
      if (activeFilterBtn) {
        state.activeStatusFilter = activeFilterBtn.getAttribute('data-active-filter') || 'all';
        renderAll();
        return;
      }

      var toggleReviewKpi = e.target.closest('[data-active-filter-toggle]');
      if (toggleReviewKpi) {
        var targetFilter = toggleReviewKpi.getAttribute('data-active-filter-toggle');
        state.activeStatusFilter = (state.activeStatusFilter === targetFilter) ? 'all' : targetFilter;
        renderAll();
        var weekCard = document.getElementById('sp-week-card');
        if (weekCard && weekCard.scrollIntoView) {
          weekCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        return;
      }

      var approveRevBtn = e.target.closest('[data-review-approve]');
      if (approveRevBtn) {
        e.stopPropagation();
        submitTaskReview(approveRevBtn.getAttribute('data-review-approve'), 'approve', '', false);
        return;
      }

      var rejectOpenBtn = e.target.closest('[data-review-reject-open]');
      if (rejectOpenBtn) {
        e.stopPropagation();
        var rtid = rejectOpenBtn.getAttribute('data-review-reject-open');
        state.rejectingTaskId = (state.rejectingTaskId === rtid) ? null : rtid;
        renderAll();
        return;
      }

      var rejectCancelBtn = e.target.closest('[data-review-reject-cancel]');
      if (rejectCancelBtn) {
        e.stopPropagation();
        state.rejectingTaskId = null;
        renderAll();
        return;
      }

      var rejectConfirmBtn = e.target.closest('[data-review-reject-confirm]');
      if (rejectConfirmBtn) {
        e.stopPropagation();
        var ctid = rejectConfirmBtn.getAttribute('data-review-reject-confirm');
        var inp = document.getElementById('sp-reject-input-' + ctid);
        submitTaskReview(ctid, 'reject', inp ? inp.value.trim() : '', false);
        return;
      }

      var submitRevBtn = e.target.closest('[data-submit-review]');
      if (submitRevBtn) {
        e.stopPropagation();
        var stid = submitRevBtn.getAttribute('data-submit-review');
        var sprintRev = getActiveSprintMeta();
        apiFetch('/api/tasks/' + encodeURIComponent(stid), {
          method: 'PATCH',
          body: JSON.stringify({ status: 'review', sprintId: sprintRev.sprintId })
        }).then(function () {
          fetchApiState(sprintRev.sprintId);
          showToast('🔍 ' + stid + ' 已送交待審核');
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
        return;
      }

      if (e.target.closest('.sp-reject-box') || e.target.closest('.sp-review-bar')) {
        e.stopPropagation();
        return;
      }

      var promoteBtn = e.target.closest('[data-promote]');
      if (promoteBtn) {
        e.stopPropagation();
        var tid = promoteBtn.getAttribute('data-promote');
        var sprint = getActiveSprintMeta();
        apiFetch('/api/tasks/' + encodeURIComponent(tid), {
          method: 'PATCH',
          body: JSON.stringify({ status: 'in_progress', sprintId: sprint.sprintId })
        }).then(function () {
          fetchApiState(sprint.sprintId);
          showToast('🚀 ' + tid + ' 已排入本期 Sprint');
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
        return;
      }

      var openBtn = e.target.closest('[data-open-task]');
      if (openBtn) {
        openTaskDetailModal(openBtn.getAttribute('data-open-task'));
        return;
      }

      var filterMem = e.target.closest('[data-filter-member]');
      if (filterMem) {
        var mid = filterMem.getAttribute('data-filter-member');
        state.selectedMemberFilter = (state.selectedMemberFilter === mid) ? '' : mid;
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
        var sprint2 = getActiveSprintMeta();
        apiFetch('/api/sprint/retro/' + encodeURIComponent(parts[0]) + '/' + encodeURIComponent(parts[1]) + '?sprintId=' + encodeURIComponent(sprint2.sprintId), {
          method: 'DELETE'
        }).then(function () {
          fetchApiState(sprint2.sprintId);
        }).catch(function (ex) { showToast('❌ ' + ex.message); });
      }
    });

    document.body.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var chip = e.target.closest('.sp-goal-chip[data-filter-goal]');
      if (chip && e.target === chip) {
        e.preventDefault();
        var gid = chip.getAttribute('data-filter-goal');
        state.selectedGoalFilter = (state.selectedGoalFilter === gid) ? null : gid;
        renderAll();
      }
    });

    applyTheme();
    renderAll();
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      checkAuthStatus().then(function () { return fetchApiState(); }).then(function (ok) { if (ok) connectSse(); });
      setInterval(function () { if (!state.sseConnected) fetchApiState(); }, 10000);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
