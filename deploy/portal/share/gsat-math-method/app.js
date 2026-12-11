// 主程式：渲染 42 條百科、篩選器、第二/三部分、SVG 心智圖與 KaTeX
(function () {
  var KIND_META = {
    def: { label: '定義 Definition' },
    axm: { label: '公設 Axiom' },
    thm: { label: '定理 Theorem' },
    lem: { label: '輔助工具 Lemma' },
    cor: { label: '推論 Corollary' }
  };
  var TRACK_META = {
    common: { label: '共通', cls: 'track-common' },
    a: { label: '數A專屬', cls: 'track-a' },
    b: { label: '數B專屬', cls: 'track-b' }
  };

  var ALL_ITEMS = [].concat(window.GSAT_MATH_G1 || [], window.GSAT_MATH_G2 || [], window.GSAT_MATH_G3 || []);
  var ITEM_MAP = {};
  ALL_ITEMS.forEach(function (it) { it.usedBy = []; ITEM_MAP[it.id] = it; });
  ALL_ITEMS.forEach(function (it) {
    (it.uses || []).forEach(function (uid) {
      if (ITEM_MAP[uid] && ITEM_MAP[uid].usedBy.indexOf(it.id) === -1) {
        ITEM_MAP[uid].usedBy.push(it.id);
      }
    });
  });

  function chipHtml(id) {
    var it = ITEM_MAP[id];
    if (!it) return '';
    return '<a class="chip ' + it.kind + '" href="#' + it.id + '" data-jump="' + it.id + '">' + it.code + ' ' + it.name.slice(0, 8) + '</a>';
  }

  function renderItem(it) {
    var km = KIND_META[it.kind] || { label: it.kind };
    var tm = TRACK_META[it.track] || TRACK_META.common;
    var rows = [];
    if (it.pre) rows.push('<div class="row pre"><span class="kw">前提</span><span>' + it.pre + '</span></div>');
    (it.conds || []).forEach(function (c) {
      rows.push('<div class="row"><span class="kw">' + c.kw + '</span><span class="n c">' + c.n + '</span><span>' + c.text + '</span></div>');
    });
    (it.res || []).forEach(function (r) {
      var num = r.n ? '<span class="n r">' + r.n + '</span>' : '<span></span>';
      rows.push('<div class="row"><span class="kw">' + r.kw + '</span>' + num + '<span>' + r.text + '</span></div>');
    });
    var usesHtml = (it.uses && it.uses.length)
      ? '<div class="links">用到：' + it.uses.map(chipHtml).join(' ') + '</div>' : '';
    var usedHtml = (it.usedBy && it.usedBy.length)
      ? '<div class="links">被用於：' + it.usedBy.map(chipHtml).join(' ') + '</div>' : '';
    var searchKey = (it.code + ' ' + it.name + ' ' + it.en + ' ' + it.unit + ' ' + tm.label + ' ' + it.remark).toLowerCase();

    return '<article class="item ' + it.kind + '" id="' + it.id + '" data-grade="' + it.grade + '" data-track="' + it.track + '" data-kind="' + it.kind + '" data-search="' + searchKey.replace(/"/g, '&quot;') + '">' +
      '<div class="head"><span class="tag">' + km.label + ' ' + it.code + '</span>' +
      '<span class="name">' + it.name + '</span>' +
      '<span class="badge ' + tm.cls + '">' + tm.label + '</span>' +
      '<span class="unit-pill">' + it.unit + '</span>' +
      '<span class="en">' + it.en + '</span></div>' +
      '<div class="stmt">' + rows.join('') + '</div>' +
      '<p class="remark">' + it.remark + '</p>' +
      '<details><summary>學測實戰例題與常見陷阱（點此展開）</summary>' +
      '<div class="ex-body"><div><strong>實戰例題：</strong>' + it.example + '</div>' +
      '<div class="ex-trap"><strong>常見陷阱：</strong>' + it.trap + '</div></div></details>' +
      usesHtml + usedHtml + '</article>';
  }

  function renderPart1() {
    ['g1', 'g2', 'g3'].forEach(function (g) {
      var el = document.getElementById('list-' + g);
      if (!el) return;
      var list = ALL_ITEMS.filter(function (it) { return it.grade === g; });
      el.innerHTML = list.map(renderItem).join('');
    });
  }

  function renderPart2() {
    var p2 = window.GSAT_MATH_PART2;
    if (!p2) return;
    var tEl = document.getElementById('part2-trends');
    if (tEl) {
      var kpis = '<div class="kpi-strip">' + p2.kpis.map(function (k) {
        return '<div class="kpi-box"><div class="kpi-label">' + k.label + '</div><div class="kpi-val">' + k.val + '</div><div class="kpi-sub">' + k.sub + '</div></div>';
      }).join('') + '</div>';
      var rows = p2.trendRows.map(function (r) {
        return '<tr><td><strong>' + r.unit + '</strong></td><td>' + r.old5 + '</td><td>' + r.a5 + '</td><td>' + r.b5 + '</td><td>' + r.trend + ' ' + chipHtml(r.ref) + '</td></tr>';
      }).join('');
      tEl.innerHTML = kpis + '<div class="tablewrap"><table><tr><th>單元</th><th>106–110 舊課綱</th><th>111–115 數A</th><th>111–115 數B</th><th>命題特徵與對應條目</th></tr>' + rows + '</table></div>';
    }
    function renderGuessCards(targetId, list, cls) {
      var el = document.getElementById(targetId);
      if (!el) return;
      el.innerHTML = '<div class="guess-grid">' + list.map(function (g) {
        return '<article class="guess-card ' + cls + '"><div class="guess-head"><span class="badge ' + (cls === 'is-a' ? 'track-a' : 'track-b') + '">' + g.tag + '</span><span class="guess-meta">' + g.meta + '</span></div>' +
          '<h4 class="guess-title">' + g.title + '</h4><p>' + g.desc + '</p>' +
          '<div class="links">必備條目：' + g.chips.map(chipHtml).join(' ') + '</div></article>';
      }).join('') + '</div>';
    }
    renderGuessCards('part2-guess-a', p2.guessA, 'is-a');
    renderGuessCards('part2-guess-b', p2.guessB, 'is-b');

    var mixEl = document.getElementById('part2-guess-mix');
    if (mixEl) {
      mixEl.innerHTML = '<div class="guess-grid">' + p2.guessMix.map(function (m) {
        var tm = TRACK_META[m.track] || TRACK_META.common;
        var st = '<ol>' + m.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>';
        return '<article class="guess-card is-mix"><div class="guess-head"><span class="badge ' + tm.cls + '">' + tm.label + '</span></div>' +
          '<h4 class="guess-title">' + m.title + '</h4><p>' + m.desc + '</p>' +
          '<details><summary>展開 3 步標準解題策略</summary>' + st + '</details>' +
          '<div class="links">關聯條目：' + m.chips.map(chipHtml).join(' ') + '</div></article>';
      }).join('') + '</div>';
    }
    var trapEl = document.getElementById('part2-traps');
    if (trapEl) {
      trapEl.innerHTML = '<div class="trap-grid">' + p2.traps.map(function (t) {
        return '<div class="trap-card"><strong>' + t.title + '</strong><p>' + t.desc + '</p><div class="links">回去複習：' + t.chips.map(chipHtml).join(' ') + '</div></div>';
      }).join('') + '</div>';
    }
  }
  window.__GSAT_RENDER_P1_P2 = { renderPart1: renderPart1, renderPart2: renderPart2, ALL_ITEMS: ALL_ITEMS };
})();
// 主程式（下）：第三部分渲染、篩選器互動、localStorage 打勾表與 KaTeX 觸發
(function () {
  var SPRINT_KEY = 'gsat2027.math.checklist.v1';

  function renderPart3() {
    var p3 = window.GSAT_MATH_PART3;
    if (!p3) return;
    var fEl = document.getElementById('part3-formulas');
    if (fEl) {
      var rows = p3.formulas.map(function (f) {
        return '<tr><td><strong>' + f.cat + '</strong><br><small>' + f.track + '</small></td><td>' + f.core + '</td><td>' + f.edge + '</td></tr>';
      }).join('');
      fEl.innerHTML = '<div class="tablewrap"><table><tr><th>主題分類</th><th>必背核心公式</th><th>易錯特例與防呆</th></tr>' + rows + '</table></div>';
    }
    var pEl = document.getElementById('part3-pacing');
    if (pEl) {
      var bar = '<div class="pace-bar" aria-label="100分鐘配速條">' + p3.pacing.map(function (s) {
        return '<div class="pace-seg" style="flex:' + s.mins + ';background:' + s.color + '">' + s.mins + '分</div>';
      }).join('') + '</div>';
      var rows2 = p3.pacing.map(function (s) {
        return '<tr><td><strong>' + s.name + '</strong></td><td><strong>' + s.mins + ' 分鐘</strong></td><td>' + s.goal + '</td></tr>';
      }).join('');
      pEl.innerHTML = bar + '<div class="tablewrap"><table><tr><th>題型區塊</th><th>建議配時</th><th>考場操作策略</th></tr>' + rows2 + '</table></div>';
    }
    var cEl = document.getElementById('part3-checklist');
    if (cEl) {
      var saved = {};
      try { saved = JSON.parse(localStorage.getItem(SPRINT_KEY) || '{}') || {}; } catch (e) { saved = {}; }
      var itemsHtml = p3.checklist.map(function (c, idx) {
        var checked = !!saved[idx];
        return '<label class="sprint-item' + (checked ? ' is-done' : '') + '"><input type="checkbox" data-idx="' + idx + '"' + (checked ? ' checked' : '') + '><span><strong>' + c.day + '</strong>：' + c.text + '</span></label>';
      }).join('');
      cEl.innerHTML =
        '<div class="sprint-header"><strong id="sprint-stat">完成進度：0 / ' + p3.checklist.length + '</strong>' +
        '<div class="sprint-progress-bar"><div class="sprint-progress-fill" id="sprint-fill"></div></div>' +
        '<button type="button" id="sprint-reset" class="filter-reset">清空打勾</button></div>' +
        '<div class="sprint-grid">' + itemsHtml + '</div>';

      function syncStat() {
        var total = p3.checklist.length;
        var done = cEl.querySelectorAll('input[type="checkbox"]:checked').length;
        var stat = document.getElementById('sprint-stat');
        var fill = document.getElementById('sprint-fill');
        if (stat) stat.textContent = '完成進度：' + done + ' / ' + total + '（' + Math.round(done * 100 / total) + '%）';
        if (fill) fill.style.width = (done * 100 / total) + '%';
      }
      cEl.addEventListener('change', function (e) {
        var cb = e.target;
        if (!cb || cb.type !== 'checkbox') return;
        var idx = cb.getAttribute('data-idx');
        saved[idx] = cb.checked;
        if (cb.parentElement) cb.parentElement.classList.toggle('is-done', cb.checked);
        try { localStorage.setItem(SPRINT_KEY, JSON.stringify(saved)); } catch (err) {}
        syncStat();
      });
      var resetBtn = document.getElementById('sprint-reset');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          saved = {};
          try { localStorage.removeItem(SPRINT_KEY); } catch (err) {}
          Array.prototype.forEach.call(cEl.querySelectorAll('input[type="checkbox"]'), function (cb) {
            cb.checked = false;
            if (cb.parentElement) cb.parentElement.classList.remove('is-done');
          });
          syncStat();
        });
      }
      syncStat();
    }
  }

  function setupFilters() {
    var state = { grade: 'all', track: 'all', kind: 'all', q: '' };
    var countEl = document.getElementById('filter-count');
    var searchEl = document.getElementById('search-input');
    var resetBtn = document.getElementById('filter-reset');

    function applyFilter() {
      var cards = document.querySelectorAll('.items-wrap .item');
      var shown = 0;
      Array.prototype.forEach.call(cards, function (card) {
        var ok = (state.grade === 'all' || card.getAttribute('data-grade') === state.grade) &&
          (state.track === 'all' || card.getAttribute('data-track') === state.track) &&
          (state.kind === 'all' || card.getAttribute('data-kind') === state.kind) &&
          (!state.q || (card.getAttribute('data-search') || '').indexOf(state.q) !== -1);
        card.classList.toggle('is-hidden', !ok);
        if (ok) shown += 1;
      });
      if (countEl) countEl.textContent = '目前顯示 ' + shown + ' / ' + cards.length + ' 條';
    }

    function resetAll() {
      state = { grade: 'all', track: 'all', kind: 'all', q: '' };
      if (searchEl) searchEl.value = '';
      Array.prototype.forEach.call(document.querySelectorAll('.filter-group'), function (grp) {
        Array.prototype.forEach.call(grp.querySelectorAll('.filter-btn'), function (b) {
          b.classList.toggle('is-active', b.getAttribute('data-val') === 'all');
        });
      });
      applyFilter();
    }

    Array.prototype.forEach.call(document.querySelectorAll('.filter-group'), function (grp) {
      var key = grp.getAttribute('data-filter-group');
      grp.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.filter-btn') : null;
        if (!btn) return;
        state[key] = btn.getAttribute('data-val');
        Array.prototype.forEach.call(grp.querySelectorAll('.filter-btn'), function (b) {
          b.classList.toggle('is-active', b === btn);
        });
        applyFilter();
      });
    });
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.q = (searchEl.value || '').trim().toLowerCase();
        applyFilter();
      });
    }
    if (resetBtn) resetBtn.addEventListener('click', resetAll);

    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#g"]') : null;
      if (!a) return;
      var target = document.getElementById(a.getAttribute('href').slice(1));
      if (target && target.classList.contains('is-hidden')) resetAll();
    });
  }

  function renderMath() {
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, {
        delimiters: [{ left: '\\(', right: '\\)', display: false }],
        throwOnError: false
      });
    }
  }

  function init() {
    if (window.__GSAT_RENDER_P1_P2) {
      window.__GSAT_RENDER_P1_P2.renderPart1();
      window.__GSAT_RENDER_P1_P2.renderPart2();
    }
    renderPart3();
    if (window.GSAT_RENDER_PART4) window.GSAT_RENDER_PART4();
    if (window.GSAT_MATH_MAPS) window.GSAT_MATH_MAPS.renderAll();
    setupFilters();
    renderMath();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
