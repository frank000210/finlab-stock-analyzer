// V3 Views Renderer: Floating HUD Cards, 4-Column Scrum Kanban, 11-Agent Directory & Logs
window.V3_VIEWS = (function () {
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function agentStatus(agent, tasks) {
    var mine = tasks.filter(function (t) { return t.agentId === agent.id; });
    if (agent.status === 'blocked' || mine.some(function (t) { return t.status === 'blocked'; })) return 'blocked';
    if (mine.some(function (t) { return t.status === 'review'; })) return 'review';
    if (agent.status === 'working' || mine.some(function (t) { return t.status === 'in_progress'; })) return 'working';
    return 'idle';
  }

  function renderHud(data, selectedAgentId) {
    var tasks = data.tasks || [];
    var agents = data.agents || [];
    var working = agents.filter(function (a) { return agentStatus(a, tasks) === 'working'; });
    var reviewList = tasks.filter(function (t) { return t.status === 'review' || t.status === 'blocked'; });
    var doneCount = tasks.filter(function (t) { return t.status === 'done'; }).length;
    var pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

    var onlineEl = document.getElementById('hud-online-count');
    if (onlineEl) onlineEl.textContent = agents.length + ' 位在線 · ' + working.length + ' 運作中';

    var nyBody = document.getElementById('hud-needs-body');
    var nyBadge = document.getElementById('hud-needs-badge');
    if (nyBadge) nyBadge.textContent = String(reviewList.length);
    if (nyBody) {
      nyBody.innerHTML = reviewList.length ? reviewList.slice(0, 4).map(function (t) {
        var isBlk = t.status === 'blocked';
        return '<div class="ny-item">' +
          '<div class="ny-head"><span class="tag ' + (isBlk ? 'tag-red' : 'tag-amber') + '">' + esc(t.id) + ' · ' + (isBlk ? '卡關核准' : '待審核') + '</span></div>' +
          '<div class="ny-title">' + esc(t.title) + '</div>' +
          '<div class="ny-btns">' +
            '<button class="btn-ok" data-act="' + (isBlk ? 'approve' : 'rev-ok') + '" data-id="' + esc(t.id) + '">✓ 核准</button>' +
            '<button class="btn-no" data-act="' + (isBlk ? 'reject' : 'rev-no') + '" data-id="' + esc(t.id) + '">↩ 退回</button>' +
          '</div></div>';
      }).join('') : '<div class="empty-soft">目前全部清空，沒有待審核工作。</div>';
    }

    var spNum = document.getElementById('hud-sprint-num');
    var spBar = document.getElementById('hud-sprint-bar');
    var spSub = document.getElementById('hud-sprint-sub');
    if (spNum) spNum.textContent = doneCount + ' / ' + tasks.length;
    if (spBar) spBar.style.width = pct + '%';
    if (spSub) spSub.textContent = (data.sprint && data.sprint.rangeLabel) ? data.sprint.rangeLabel : '本期目標推進中';

    var xqStat = document.getElementById('hud-xiaoqing-stat');
    if (xqStat) xqStat.textContent = working.length + ' 位專員運作中 · ' + reviewList.length + ' 項待您拍板';

    var pVal = document.getElementById('hud-pulse-pct');
    var pArc = document.getElementById('hud-pulse-arc');
    var pWip = document.getElementById('hud-pulse-wip');
    if (pVal) pVal.textContent = pct + '%';
    if (pArc) pArc.style.strokeDashoffset = String(157 - (157 * pct) / 100);
    if (pWip) pWip.textContent = 'WIP ' + working.length + ' / 上限 2';

    var focusEl = document.getElementById('hud-focus-text');
    var focusBtn = document.getElementById('hud-focus-btn');
    var focusAgent = agents.find(function (a) { return a.id === selectedAgentId; }) || working[0] || agents[0];
    if (focusEl && focusAgent) {
      focusEl.textContent = focusAgent.name + '：' + (focusAgent.statusText || '待命就緒');
      if (focusBtn) focusBtn.setAttribute('data-agent-id', focusAgent.id);
    }
  }

  function renderKanban(data, filterAgent, keyword) {
    var tasks = data.tasks || [];
    var agents = data.agents || [];
    var agentMap = {};
    agents.forEach(function (a) { agentMap[a.id] = a; });

    var sel = document.getElementById('kb-agent-filter');
    if (sel && sel.options.length <= 1) {
      sel.innerHTML = '<option value="">👥 全部 11 位成員</option>' +
        agents.map(function (a) { return '<option value="' + esc(a.id) + '">' + esc(a.name) + '</option>'; }).join('');
      sel.value = filterAgent || '';
    }

    var q = (keyword || '').trim().toLowerCase();
    var filtered = tasks.filter(function (t) {
      if (filterAgent && t.agentId !== filterAgent) return false;
      if (q && (t.title + ' ' + t.id + ' ' + (t.site || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });

    var cols = {
      todo: filtered.filter(function (t) { return t.status === 'todo'; }),
      in_progress: filtered.filter(function (t) { return t.status === 'in_progress' || t.status === 'blocked'; }),
      review: filtered.filter(function (t) { return t.status === 'review'; }),
      done: filtered.filter(function (t) { return t.status === 'done'; })
    };

    document.getElementById('kb-kpi-total').textContent = String(tasks.length);
    document.getElementById('kb-kpi-done').textContent = String(tasks.filter(function (t) { return t.status === 'done'; }).length);
    document.getElementById('kb-kpi-review').textContent = String(tasks.filter(function (t) { return t.status === 'review'; }).length);
    document.getElementById('kb-kpi-wip').textContent = String(tasks.filter(function (t) { return t.status === 'in_progress'; }).length);

    [['todo', 'kb-col-todo', 'kb-cnt-todo'], ['in_progress', 'kb-col-doing', 'kb-cnt-doing'],
     ['review', 'kb-col-review', 'kb-cnt-review'], ['done', 'kb-col-done', 'kb-cnt-done']].forEach(function (spec) {
      var list = cols[spec[0]];
      document.getElementById(spec[2]).textContent = String(list.length);
      var showList = spec[0] === 'done' ? list.slice(0, 24) : list;
      document.getElementById(spec[1]).innerHTML = showList.length ? showList.map(function (t) {
        var a = agentMap[t.agentId];
        var revBtns = t.status === 'review' ? '<div class="kb-act-row"><button class="btn-ok" data-act="rev-ok" data-id="' + esc(t.id) + '">✓ 審核通過</button><button class="btn-no" data-act="rev-no" data-id="' + esc(t.id) + '">↩ 退回</button></div>' : '';
        var rptBtn = t.hasReport ? '<button class="btn-ghost" data-act="report" data-id="' + esc(t.id) + '">📄 報告</button>' : '';
        return '<article class="kb-card">' +
          '<div class="kb-card-top"><span class="kb-id">' + esc(t.id) + ' · ' + esc(t.priority || 'P1') + '</span><span class="kb-site">' + esc(t.site || '全局') + '</span></div>' +
          '<div class="kb-title">' + esc(t.title) + '</div>' +
          '<div class="kb-foot"><span>' + esc(a ? a.name : t.agentId) + '</span>' + rptBtn + '</div>' + revBtns + '</article>';
      }).join('') : '<div class="empty-soft">目前無項目</div>';
    });
  }

  function renderContacts(data, selectedId) {
    var agents = data.agents || [];
    var tasks = data.tasks || [];
    var cur = agents.find(function (a) { return a.id === selectedId; }) || agents[0];
    var stLabel = { working: '運作中', review: '待審核', blocked: '卡關', idle: '待命中' };

    document.getElementById('ct-list').innerHTML = agents.map(function (a) {
      var st = agentStatus(a, tasks);
      return '<button type="button" class="ct-row' + (cur && cur.id === a.id ? ' active' : '') + '" data-agent="' + esc(a.id) + '">' +
        '<span class="ct-dot st-' + st + '"></span>' +
        '<div class="ct-meta"><strong>' + esc(a.name) + '</strong><small>' + esc(a.roleTitle || '') + '</small></div>' +
        '<span class="ct-pill st-' + st + '">' + (stLabel[st] || '待命') + '</span></button>';
    }).join('');

    if (!cur) return;
    var mine = tasks.filter(function (t) { return t.agentId === cur.id; }).slice(0, 6);
    var st = agentStatus(cur, tasks);
    document.getElementById('ct-detail').innerHTML =
      '<div class="ct-head"><div><h2>' + esc(cur.name) + '</h2><p>' + esc(cur.roleTitle || '') + ' · 負責：' + esc(cur.siteLabel || '全局') + '</p></div>' +
      '<button class="btn-primary" type="button" data-fly-agent="' + esc(cur.id) + '">🎯 飛往 3D 座位</button></div>' +
      '<div class="ct-info-box"><div><strong>目前動態：</strong>' + esc(cur.statusText || '待命就緒') + '</div>' +
      '<div><strong>路徑範圍：</strong><code>' + esc(cur.paths || '—') + '</code></div></div>' +
      '<h3>近期負責任務</h3><div class="ct-tasks">' + (mine.length ? mine.map(function (t) {
        return '<div class="ct-task-row"><span>' + esc(t.id) + ' [' + esc(t.status) + ']</span><strong>' + esc(t.title) + '</strong></div>';
      }).join('') : '<div class="empty-soft">尚無指派紀錄</div>') + '</div>';
  }

  function renderLogs(data) {
    var logs = (data.activityLog || []).slice(0, 40);
    var checks = (data.jarvisChecks || []).slice(0, 3);
    document.getElementById('lg-feed').innerHTML = logs.map(function (l) {
      return '<div class="lg-row"><span class="lg-time">' + esc(l.time) + '</span>' +
        '<span class="lg-act">' + esc(l.action) + '</span><span class="lg-msg">' + esc(l.message) + '</span></div>';
    }).join('') || '<div class="empty-soft">尚無日誌</div>';
    document.getElementById('lg-jarvis').innerHTML = checks.map(function (c) {
      return '<div class="lg-row"><span class="lg-time">' + esc(c.at) + '</span><span class="lg-msg">' + esc(c.summary) + '</span></div>';
    }).join('') || '<div class="empty-soft">尚無巡檢紀錄</div>';
  }

  return { renderHud: renderHud, renderKanban: renderKanban, renderContacts: renderContacts, renderLogs: renderLogs };
})();
