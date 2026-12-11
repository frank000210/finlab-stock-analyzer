// 第四部分渲染器：8 大二級結論秒殺手冊、30 題經典母題篩選詳解庫、4 大非選滿分範本
(function () {
  var TRACK_BADGE = {
    common: '<span class="badge track-common">數A／數B共通</span>',
    a: '<span class="badge track-a">數A 核心</span>',
    b: '<span class="badge track-b">數B 專屬</span>'
  };

  function buildItemMap() {
    var map = {};
    var list = (window.__GSAT_RENDER_P1_P2 && window.__GSAT_RENDER_P1_P2.ALL_ITEMS) || [];
    list.forEach(function (it) { map[it.id] = it; });
    return map;
  }

  function makeChip(map, id) {
    var it = map[id];
    if (!it) return '';
    return '<a class="chip ' + it.kind + '" href="#' + it.id + '" data-jump="' + it.id + '">' + it.code + ' ' + it.name.slice(0, 8) + '</a>';
  }

  function renderFormulas(map) {
    var root = document.getElementById('part4-formulas');
    var list = window.GSAT_CRAM_FORMULAS || [];
    if (!root || !list.length) return;
    var nav = '<div class="cram-jump-bar">' + list.map(function (t) {
      return '<a class="cram-jump-pill" href="#' + t.id + '">' + t.num + ' ' + t.title + '</a>';
    }).join('') + '</div>';
    var cards = list.map(function (t) {
      var badge = TRACK_BADGE[t.track] || TRACK_BADGE.common;
      var rows = t.items.map(function (it) {
        var chips = (it.chips || []).map(function (id) { return makeChip(map, id); }).join(' ');
        return '<div class="cram-formula-card">' +
          '<div class="cram-formula-head"><strong>' + it.name + '</strong>' + (chips ? '<span class="cram-inline-chips">' + chips + '</span>' : '') + '</div>' +
          '<div class="cram-formula-math">' + it.formula + '</div>' +
          '<div class="cram-formula-meta">' +
            '<div class="cram-when"><span class="cram-lbl ok">何時秒用</span>' + it.when + '</div>' +
            '<div class="cram-limit"><span class="cram-lbl warn">易漏限制</span>' + it.limit + '</div>' +
          '</div></div>';
      }).join('');
      return '<details class="cram-topic" id="' + t.id + '" open>' +
        '<summary class="cram-topic-sum"><span class="cram-num">' + t.num + '</span>' +
        '<span class="cram-topic-title">' + t.title + '</span>' + badge +
        '<span class="cram-topic-tag">' + t.tagline + '</span></summary>' +
        '<div class="cram-topic-body">' + rows + '</div></details>';
    }).join('');
    root.innerHTML = nav + cards;
  }

  function renderDrills(map) {
    var root = document.getElementById('part4-drills');
    var drills = [].concat(window.GSAT_CRAM_DRILLS_A || [], window.GSAT_CRAM_DRILLS_B || []);
    if (!root || !drills.length) return;

    var units = [];
    drills.forEach(function (d) { if (units.indexOf(d.unit) === -1) units.push(d.unit); });
    var unitOpts = '<option value="all">全部單元（' + units.length + ' 單元）</option>' + units.map(function (u) {
      return '<option value="' + u + '">' + u + '</option>';
    }).join('');

    var toolbar =
      '<div class="filter-bar cram-filter-bar" aria-label="經典母題篩選器">' +
        '<div class="filter-row">' +
          '<span class="filter-label">考科</span>' +
          '<div class="filter-group" id="drill-track-grp">' +
            '<button type="button" class="filter-btn is-active" data-val="all">全部 (30)</button>' +
            '<button type="button" class="filter-btn" data-val="a">數A 經典母題 (18)</button>' +
            '<button type="button" class="filter-btn" data-val="b">數B 經典母題 (12)</button>' +
          '</div>' +
        '</div>' +
        '<div class="filter-row">' +
          '<label class="filter-label" for="drill-unit-sel">單元</label>' +
          '<select id="drill-unit-sel" class="cram-select">' + unitOpts + '</select>' +
          '<input id="drill-search" type="search" class="filter-search" placeholder="搜尋題型關鍵字，如：外心、疊合、歪斜、透視、經緯度…">' +
          '<span id="drill-count" class="filter-count" aria-live="polite">目前顯示 ' + drills.length + ' / ' + drills.length + ' 題</span>' +
          '<button type="button" id="drill-expand-all" class="filter-reset">全部展開</button>' +
          '<button type="button" id="drill-collapse-all" class="filter-reset">全部收合</button>' +
        '</div>' +
      '</div>';

    var cards = drills.map(function (d) {
      var cls = d.track === 'a' ? 'track-a' : 'track-b';
      var stepsHtml = '<ol class="cram-steps">' + d.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>';
      var chips = (d.chips || []).map(function (id) { return makeChip(map, id); }).join(' ');
      var skey = (d.code + ' ' + d.unit + ' ' + d.title + ' ' + d.source + ' ' + d.stem).toLowerCase().replace(/"/g, '&quot;');
      return '<article class="drill-card is-' + d.track + '" id="' + d.id + '" data-track="' + d.track + '" data-unit="' + d.unit + '" data-search="' + skey + '">' +
        '<div class="drill-head">' +
          '<span class="badge ' + cls + '">' + d.code + '</span>' +
          '<span class="unit-pill">' + d.unit + '</span>' +
          '<span class="drill-src">' + d.source + '</span>' +
        '</div>' +
        '<h4 class="drill-title">' + d.title + '</h4>' +
        '<div class="drill-stem"><strong>題目：</strong>' + d.stem + '</div>' +
        '<details class="drill-sol">' +
          '<summary>點此展開｜破題第一眼 ＋ 完整步驟推導 ＋ 速解檢驗</summary>' +
          '<div class="drill-sol-body">' +
            '<div class="drill-eye"><span class="cram-lbl eye">破題第一眼</span>' + d.firstEye + '</div>' +
            stepsHtml +
            '<div class="drill-ans"><strong>標準答案：</strong>' + d.answer + '</div>' +
            '<div class="ex-trap"><strong>速解檢驗／計算陷阱：</strong>' + d.check + '</div>' +
            (chips ? '<div class="links">對應百科晶片：' + chips + '</div>' : '') +
          '</div>' +
        '</details>' +
      '</article>';
    }).join('');

    root.innerHTML = toolbar + '<div id="drill-list" class="drill-grid">' + cards + '</div>';

    var state = { track: 'all', unit: 'all', q: '' };
    var trackGrp = document.getElementById('drill-track-grp');
    var unitSel = document.getElementById('drill-unit-sel');
    var searchEl = document.getElementById('drill-search');
    var countEl = document.getElementById('drill-count');

    function applyDrillFilter() {
      var nodes = root.querySelectorAll('.drill-card');
      var shown = 0;
      Array.prototype.forEach.call(nodes, function (el) {
        var ok = (state.track === 'all' || el.getAttribute('data-track') === state.track) &&
          (state.unit === 'all' || el.getAttribute('data-unit') === state.unit) &&
          (!state.q || (el.getAttribute('data-search') || '').indexOf(state.q) !== -1);
        el.classList.toggle('is-hidden', !ok);
        if (ok) shown += 1;
      });
      if (countEl) countEl.textContent = '目前顯示 ' + shown + ' / ' + nodes.length + ' 題';
    }

    if (trackGrp) {
      trackGrp.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.filter-btn') : null;
        if (!btn) return;
        state.track = btn.getAttribute('data-val');
        Array.prototype.forEach.call(trackGrp.querySelectorAll('.filter-btn'), function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        applyDrillFilter();
      });
    }
    if (unitSel) {
      unitSel.addEventListener('change', function () {
        state.unit = unitSel.value || 'all';
        applyDrillFilter();
      });
    }
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.q = (searchEl.value || '').trim().toLowerCase();
        applyDrillFilter();
      });
    }
    var expBtn = document.getElementById('drill-expand-all');
    var colBtn = document.getElementById('drill-collapse-all');
    if (expBtn) expBtn.addEventListener('click', function () {
      Array.prototype.forEach.call(root.querySelectorAll('.drill-card:not(.is-hidden) details.drill-sol'), function (d) { d.open = true; });
    });
    if (colBtn) colBtn.addEventListener('click', function () {
      Array.prototype.forEach.call(root.querySelectorAll('details.drill-sol'), function (d) { d.open = false; });
    });
  }

  function renderMixed(map) {
    var root = document.getElementById('part4-mixed');
    var list = window.GSAT_CRAM_MIXED || [];
    if (!root || !list.length) return;
    root.innerHTML = '<div class="mixed-grid">' + list.map(function (m) {
      var badge = TRACK_BADGE[m.track] || TRACK_BADGE.common;
      var rows = m.lines.map(function (ln) {
        return '<div class="mixed-line">' +
          '<div class="mixed-line-head"><strong>' + ln.step + '</strong><span class="pts-pill">' + ln.pts + '</span></div>' +
          '<div class="mixed-math">' + ln.math + '</div>' +
          '<div class="mixed-rubric"><span class="cram-lbl ok">給分依據</span>' + ln.rubric + '</div>' +
          '<div class="mixed-deduct"><span class="cram-lbl warn">扣分雷區</span>' + ln.deduct + '</div>' +
        '</div>';
      }).join('');
      var chips = (m.chips || []).map(function (id) { return makeChip(map, id); }).join(' ');
      return '<article class="mixed-card" id="' + m.id + '">' +
        '<div class="mixed-head">' + badge + '<span class="pts-total">' + m.totalPts + '</span></div>' +
        '<h4 class="mixed-title">' + m.title + '</h4>' +
        '<p class="mixed-scen">' + m.scenario + '</p>' +
        '<div class="drill-stem"><strong>示範題幹：</strong>' + m.prompt + '</div>' +
        '<div class="mixed-lines">' + rows + '</div>' +
        '<div class="mixed-tip"><strong>閱卷教授提醒：</strong>' + m.examinerTip + '</div>' +
        (chips ? '<div class="links">對應百科晶片：' + chips + '</div>' : '') +
      '</article>';
    }).join('') + '</div>';
  }

  window.GSAT_RENDER_PART4 = function () {
    var map = buildItemMap();
    renderFormulas(map);
    renderDrills(map);
    renderMixed(map);
  };
})();
