// V3 Dashboard API, Auth & SSE Real-Time Client
window.V3_API = (function () {
  var LS_TOKEN = 'frank.agentDash.writeToken.v1';
  var state = {
    writeToken: localStorage.getItem(LS_TOKEN) || '',
    writeProtected: false,
    writeUnlocked: true,
    apiConnected: false,
    sseConnected: false,
    lastRevision: -1
  };
  var es = null;
  var unlockResolver = null;
  var onDataCb = function () {};
  var onStatusCb = function () {};
  var onToastCb = function () {};

  function setHandlers(opts) {
    if (opts.onData) onDataCb = opts.onData;
    if (opts.onStatus) onStatusCb = opts.onStatus;
    if (opts.onToast) onToastCb = opts.onToast;
  }

  function openUnlockModal() {
    var m = document.getElementById('unlock-modal');
    var inp = document.getElementById('f-unlock-token');
    var err = document.getElementById('unlock-err');
    if (!m || !inp) return Promise.resolve(false);
    if (err) { err.style.display = 'none'; err.textContent = ''; }
    inp.value = '';
    m.classList.add('open');
    m.setAttribute('aria-hidden', 'false');
    setTimeout(function () { inp.focus(); }, 30);
    return new Promise(function (resolve) { unlockResolver = resolve; });
  }

  function closeUnlockModal(ok) {
    var m = document.getElementById('unlock-modal');
    if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); }
    if (unlockResolver) { var fn = unlockResolver; unlockResolver = null; fn(!!ok); }
  }

  function verifyToken(tok, silent) {
    var clean = String(tok || '').trim();
    if (!clean) return Promise.resolve(false);
    return fetch('/api/auth/verify', { method: 'POST', headers: { 'X-Dashboard-Token': clean } })
      .then(function (r) {
        if (!r.ok) throw new Error('管理金鑰錯誤，請再確認');
        state.writeToken = clean;
        state.writeUnlocked = true;
        localStorage.setItem(LS_TOKEN, clean);
        onStatusCb(state);
        if (!silent) onToastCb('已解鎖編輯權限', '可直接新增工作、派工與核准審核。', 'done');
        return true;
      });
  }

  function checkAuth() {
    var h = String(location.hash || '');
    var m = h.match(/^#unlock=(.+)$/);
    var pre = Promise.resolve();
    if (m) {
      var tok = decodeURIComponent(m[1] || '').trim();
      try { history.replaceState(null, '', location.pathname + location.search); } catch (_) {}
      if (tok) pre = verifyToken(tok, true).catch(function () {});
    }
    return pre.then(function () {
      var headers = state.writeToken ? { 'X-Dashboard-Token': state.writeToken } : {};
      return fetch('/api/auth/status?t=' + Date.now(), { headers: headers, cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d) return;
          state.writeProtected = !!d.writeProtected;
          state.writeUnlocked = !!d.unlocked;
          if (state.writeProtected && !state.writeUnlocked && state.writeToken) {
            state.writeToken = '';
            localStorage.removeItem(LS_TOKEN);
          }
          onStatusCb(state);
        }).catch(function () {});
    });
  }

  function writeFetch(url, opts) {
    var run = function () {
      var o = Object.assign({}, opts || {});
      o.headers = Object.assign({}, o.headers || {});
      if (state.writeToken) o.headers['X-Dashboard-Token'] = state.writeToken;
      return fetch(url, o);
    };
    var gate = (state.writeProtected && !state.writeUnlocked)
      ? openUnlockModal().then(function (ok) { if (!ok) throw new Error('未解鎖編輯權限'); })
      : Promise.resolve();
    return gate.then(run).then(function (r) {
      if (r.status === 401) {
        state.writeToken = ''; state.writeUnlocked = false;
        localStorage.removeItem(LS_TOKEN);
        onStatusCb(state);
        throw new Error('金鑰無效或未解鎖，請先點擊「解鎖編輯」');
      }
      if (!r.ok) return r.text().then(function (t) { throw new Error(t); });
      return r.json();
    });
  }

  function fetchState() {
    return fetch('/api/state?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.agents) return false;
        state.apiConnected = true;
        var rev = d.meta && typeof d.meta.revision === 'number' ? d.meta.revision : -1;
        var isNew = state.lastRevision !== -1 && rev > state.lastRevision;
        state.lastRevision = rev;
        onStatusCb(state);
        onDataCb(d, isNew ? d.meta.lastEvent : null);
        return true;
      }).catch(function () { return false; });
  }

  function connectSse() {
    if (typeof EventSource === 'undefined') return;
    if (es) try { es.close(); } catch (_) {}
    es = new EventSource('/api/events');
    es.addEventListener('hello', function () {
      state.apiConnected = true; state.sseConnected = true; onStatusCb(state);
    });
    es.addEventListener('state_changed', function (ev) {
      try {
        var p = JSON.parse(ev.data);
        if (p && p.state) {
          state.apiConnected = true; state.sseConnected = true;
          state.lastRevision = (p.state.meta && p.state.meta.revision) || state.lastRevision;
          onStatusCb(state);
          onDataCb(p.state, p.event);
        }
      } catch (_) {}
    });
    es.onerror = function () { state.sseConnected = false; onStatusCb(state); };
  }

  return {
    getState: function () { return state; },
    setHandlers: setHandlers,
    checkAuth: checkAuth,
    fetchState: fetchState,
    connectSse: connectSse,
    openUnlockModal: openUnlockModal,
    closeUnlockModal: closeUnlockModal,
    verifyToken: verifyToken,
    lockWrite: function () {
      state.writeToken = ''; state.writeUnlocked = false;
      localStorage.removeItem(LS_TOKEN); onStatusCb(state);
    },
    createTask: function (payload) {
      return writeFetch('/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function () { if (!state.sseConnected) fetchState(); });
    },
    patchTask: function (id, payload) {
      return writeFetch('/api/tasks/' + encodeURIComponent(id), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(function () { if (!state.sseConnected) fetchState(); });
    },
    reviewTask: function (id, decision, note) {
      return writeFetch('/api/tasks/' + encodeURIComponent(id) + '/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision: decision, note: note || '', notify: true }) })
        .then(function () { if (!state.sseConnected) fetchState(); });
    },
    approveTask: function (id) {
      return writeFetch('/api/tasks/' + encodeURIComponent(id) + '/approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: '', notify: true }) })
        .then(function () { if (!state.sseConnected) fetchState(); });
    },
    rejectTask: function (id, note) {
      return writeFetch('/api/tasks/' + encodeURIComponent(id) + '/reject', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: note || '', requeue: true, notify: true }) })
        .then(function () { if (!state.sseConnected) fetchState(); });
    },
    fetchReport: function (id) {
      return fetch('/api/tasks/' + encodeURIComponent(id) + '/report?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('尚無報告內容'); return r.json();
      });
    }
  };
})();
