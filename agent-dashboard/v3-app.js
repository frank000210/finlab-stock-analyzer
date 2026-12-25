// V3 Dashboard Main App Controller
(function () {
  var appState = {
    view: 'office',
    data: window.AGENT_DASHBOARD_DATA || null,
    selectedAgentId: null,
    filterAgent: '',
    keyword: '',
    hudHidden: false,
    office3d: null
  };

  function showToast(title, msg, kind) {
    var stack = document.getElementById('toast-stack');
    if (!stack) return;
    var el = document.createElement('div');
    el.className = 'toast-item' + (kind ? ' kind-' + kind : '');
    var st = document.createElement('strong');
    st.textContent = String(title || '');
    el.appendChild(st);
    if (msg) {
      var d = document.createElement('div');
      d.textContent = String(msg);
      el.appendChild(d);
    }
    stack.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 4200);
  }

  function switchView(nextView) {
    appState.view = nextView;
    document.querySelectorAll('.v3-view').forEach(function (v) {
      v.classList.toggle('active', v.id === 'view-' + nextView);
    });
    document.querySelectorAll('.rail-btn[data-view], .mob-tab[data-view]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-view') === nextView);
    });
    renderAll();
  }

  function renderAll() {
    if (!appState.data) return;
    if (appState.office3d) appState.office3d.updateData(appState.data, appState.selectedAgentId);
    window.V3_VIEWS.renderHud(appState.data, appState.selectedAgentId);
    if (appState.view === 'kanban') window.V3_VIEWS.renderKanban(appState.data, appState.filterAgent, appState.keyword);
    if (appState.view === 'contacts') window.V3_VIEWS.renderContacts(appState.data, appState.selectedAgentId);
    if (appState.view === 'logs') window.V3_VIEWS.renderLogs(appState.data);
    var sel = document.getElementById('f-agent');
    if (sel && sel.options.length === 0 && appState.data.agents) {
      sel.innerHTML = appState.data.agents.map(function (a) {
        return '<option value="' + a.id + '">' + a.name + '（' + (a.roleTitle || '') + '）</option>';
      }).join('');
    }
  }

  function handleActionClick(e) {
    var btn = e.target.closest('button[data-act]');
    if (btn) {
      var act = btn.getAttribute('data-act');
      var id = btn.getAttribute('data-id');
      if (act === 'rev-ok') {
        window.V3_API.reviewTask(id, 'approve', '').then(function () { showToast('已審核通過', id + ' 已歸檔完成', 'done'); })
          .catch(function (err) { showToast('操作失敗', err.message, 'blocked'); });
      } else if (act === 'rev-no') {
        var note = prompt('請輸入退回 ' + id + ' 的修改意見（可留空）：', '');
        if (note !== null) window.V3_API.reviewTask(id, 'reject', note).catch(function (err) { showToast('操作失敗', err.message, 'blocked'); });
      } else if (act === 'approve') {
        window.V3_API.approveTask(id).catch(function (err) { showToast('操作失敗', err.message, 'blocked'); });
      } else if (act === 'reject') {
        var rsn = prompt('請輸入退回 ' + id + ' 的修改意見：', '');
        if (rsn !== null) window.V3_API.rejectTask(id, rsn).catch(function (err) { showToast('操作失敗', err.message, 'blocked'); });
      } else if (act === 'report') {
        var m = document.getElementById('report-modal');
        m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
        document.getElementById('report-modal-title').textContent = '載入 ' + id + ' 報告…';
        document.getElementById('report-modal-body').textContent = '載入中…';
        window.V3_API.fetchReport(id).then(function (d) {
          document.getElementById('report-modal-title').textContent = d.taskId + ' — ' + d.title;
          document.getElementById('report-modal-body').textContent = d.markdown || '';
        }).catch(function (err) { document.getElementById('report-modal-body').textContent = err.message; });
      }
      return;
    }
    var fly = e.target.closest('button[data-fly-agent]');
    if (fly) {
      var aid = fly.getAttribute('data-fly-agent');
      appState.selectedAgentId = aid;
      switchView('office');
      if (appState.office3d) appState.office3d.flyToAgent(aid);
      return;
    }
    var ctRow = e.target.closest('.ct-row[data-agent]');
    if (ctRow) {
      appState.selectedAgentId = ctRow.getAttribute('data-agent');
      renderAll();
    }
  }

  function init() {
    var canvas = document.getElementById('v3-canvas');
    var overlay = document.getElementById('v3-overlay');
    if (canvas && overlay && window.createOffice3DV3) {
      appState.office3d = window.createOffice3DV3(canvas, overlay, {
        onSelectAgent: function (id) { appState.selectedAgentId = id; renderAll(); },
        onSelectRoom: function (roomId) {
          document.querySelectorAll('.room-chip[data-room]').forEach(function (c) {
            c.classList.toggle('active', c.getAttribute('data-room') === roomId);
          });
        }
      });
    }

    // Left rail + mobile view switch
    document.querySelectorAll('[data-view]').forEach(function (b) {
      b.addEventListener('click', function () { switchView(b.getAttribute('data-view')); });
    });

    // Live rooms 2x2 fly-to
    document.querySelectorAll('.room-chip[data-room]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var r = btn.getAttribute('data-room');
        document.querySelectorAll('.room-chip[data-room]').forEach(function (c) { c.classList.toggle('active', c === btn); });
        if (appState.office3d) appState.office3d.flyToRoom(r);
      });
    });

    // Card collapse toggles & Hide-all-HUD button
    document.querySelectorAll('.hud-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.hud-card');
        if (!card) return;
        var collapsed = card.classList.toggle('is-collapsed');
        btn.textContent = collapsed ? '＋' : '－';
      });
    });
    var hideBtn = document.getElementById('btn-toggle-hud');
    if (hideBtn) hideBtn.addEventListener('click', function () {
      appState.hudHidden = !appState.hudHidden;
      document.getElementById('view-office').classList.toggle('hud-hidden', appState.hudHidden);
      hideBtn.textContent = appState.hudHidden ? '👁️ 顯示卡片' : '🙈 隱藏卡片';
    });

    // Camera zoom/reset & tracking pill
    document.getElementById('cam-zoom-in').addEventListener('click', function () { if (appState.office3d) appState.office3d.zoomBy(-4.5); });
    document.getElementById('cam-zoom-out').addEventListener('click', function () { if (appState.office3d) appState.office3d.zoomBy(4.5); });
    document.getElementById('cam-reset').addEventListener('click', function () {
      document.querySelectorAll('.room-chip').forEach(function (c) { c.classList.remove('active'); });
      if (appState.office3d) appState.office3d.resetView();
    });
    document.getElementById('hud-focus-btn').addEventListener('click', function (e) {
      var id = e.currentTarget.getAttribute('data-agent-id');
      if (id && appState.office3d) { appState.selectedAgentId = id; appState.office3d.flyToAgent(id); renderAll(); }
    });
    document.getElementById('btn-focus-needs').addEventListener('click', function () {
      if (appState.office3d) appState.office3d.flyToRoom('meeting');
      var ny = document.getElementById('hud-needs-you');
      if (ny) ny.classList.remove('is-collapsed');
    });

    // Clock
    var clk = document.getElementById('hud-clock');
    setInterval(function () {
      if (clk) clk.textContent = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    }, 1000);

    // Global action delegation, Kanban filters & Modals
    document.body.addEventListener('click', handleActionClick);
    document.getElementById('kb-agent-filter').addEventListener('change', function (e) { appState.filterAgent = e.target.value; renderAll(); });
    document.getElementById('kb-search').addEventListener('input', function (e) { appState.keyword = e.target.value; renderAll(); });

    document.getElementById('btn-add-task').addEventListener('click', function () {
      var m = document.getElementById('task-modal'); m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
    });
    ['modal-close-btn', 'modal-cancel-btn'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () { document.getElementById('task-modal').classList.remove('open'); });
    });
    document.getElementById('report-close-btn').addEventListener('click', function () { document.getElementById('report-modal').classList.remove('open'); });
    document.getElementById('add-task-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = document.getElementById('f-title').value.trim();
      if (!title) return;
      window.V3_API.createTask({
        title: title, agentId: document.getElementById('f-agent').value, priority: document.getElementById('f-priority').value,
        status: document.getElementById('f-status').value, site: document.getElementById('f-site').value.trim() || '全局',
        description: document.getElementById('f-desc').value.trim(), dispatch: 'queued', notify: true
      }).then(function () {
        document.getElementById('add-task-form').reset();
        document.getElementById('task-modal').classList.remove('open');
        showToast('已派發新工作', title, 'done');
      }).catch(function (err) { showToast('派發失敗', err.message, 'blocked'); });
    });

    // Unlock modal & button
    var unlockBtn = document.getElementById('btn-unlock-write');
    unlockBtn.addEventListener('click', function () {
      if (window.V3_API.getState().writeUnlocked) { window.V3_API.lockWrite(); showToast('已切換為唯讀模式', ''); }
      else window.V3_API.openUnlockModal();
    });
    document.getElementById('unlock-close-btn').addEventListener('click', function () { window.V3_API.closeUnlockModal(false); });
    document.getElementById('unlock-cancel-btn').addEventListener('click', function () { window.V3_API.closeUnlockModal(false); });
    document.getElementById('unlock-form').addEventListener('submit', function (e) {
      e.preventDefault();
      window.V3_API.verifyToken(document.getElementById('f-unlock-token').value, false)
        .then(function () { window.V3_API.closeUnlockModal(true); })
        .catch(function (err) {
          var errEl = document.getElementById('unlock-err');
          errEl.textContent = err.message; errEl.style.display = 'block';
        });
    });

    window.V3_API.setHandlers({
      onToast: showToast,
      onData: function (d, ev) {
        appState.data = d;
        renderAll();
        if (ev && ev.title) showToast(ev.title, ev.message || '', ev.toStatus === 'done' ? 'done' : '');
      },
      onStatus: function (st) {
        var pill = document.getElementById('hud-conn-pill');
        if (pill) pill.textContent = st.sseConnected ? '● 即時同步' : (st.apiConnected ? '● 雲端連線' : '○ 離線快取');
        if (unlockBtn) {
          unlockBtn.style.display = st.writeProtected ? 'inline-flex' : 'none';
          unlockBtn.textContent = st.writeUnlocked ? '🔓 已解鎖' : '🔒 解鎖編輯';
        }
      }
    });

    renderAll();
    window.V3_API.checkAuth().then(window.V3_API.fetchState).then(function (ok) {
      if (ok) window.V3_API.connectSse();
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
