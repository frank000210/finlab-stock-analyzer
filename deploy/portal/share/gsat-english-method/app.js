(function () {
  var TYPE_META = {
    G: { cls: 'def', label: '句型定義' },
    V: { cls: 'axm', label: '詞彙公設' },
    P: { cls: 'thm', label: '解題定理' },
    S: { cls: 'lem', label: '訊號輔理' },
    W: { cls: 'cor', label: '寫作推論' }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function chipHtml(id) {
    var t = TYPE_META[id.charAt(0)] || TYPE_META.G;
    return '<a class="chip ' + t.cls + '" href="#item-' + id + '" data-jump="' + id + '">' + id + '</a>';
  }

  function renderItemCard(it) {
    var t = TYPE_META[it.type] || TYPE_META.G;
    var condRows = it.conds.map(function (c, i) {
      return '<div class="row"><span class="kw">' + esc(c.kw) + '</span><span class="n c">' + (i + 1) + '</span><span>' + esc(c.text) + '</span></div>';
    }).join('');
    var resRows = it.results.map(function (r, i) {
      var letter = String.fromCharCode(97 + i);
      return '<div class="row"><span class="kw">' + esc(r.kw) + '</span><span class="n r">' + letter + '</span><span>' + esc(r.text) + '</span></div>';
    }).join('');
    var usesHtml = it.uses && it.uses.length
      ? '<div class="links">用到：' + it.uses.map(chipHtml).join(' ') + '</div>' : '';
    var usedByHtml = it.usedBy && it.usedBy.length
      ? '<div class="links">被用於：' + it.usedBy.map(chipHtml).join(' ') + '</div>' : '';

    return '<article class="item ' + t.cls + '" id="item-' + it.id + '" data-grade="' + it.grade + '" data-type="' + it.type + '">'
      + '<div class="head"><span class="tag">' + t.label + ' ' + it.id + '</span><span class="name">' + esc(it.name) + '</span><span class="en">' + esc(it.en) + '</span></div>'
      + '<div class="stmt"><div class="row pre"><span class="kw">前提</span><span>' + esc(it.pre) + '</span></div>' + condRows + resRows + '</div>'
      + '<p class="remark">' + esc(it.remark) + '</p>'
      + '<details><summary>學測實戰例題與常見陷阱</summary><div class="ex-body"><div><strong>例句：</strong>' + esc(it.example) + '</div><div><span class="ex-trap">陷阱：</span>' + esc(it.trap) + '</div></div></details>'
      + '<div class="links-wrap">' + usesHtml + usedByHtml + '</div>'
      + '</article>';
  }

  function renderPart1() {
    var map = [
      { id: 'list-g1', data: window.GSAT_PART1_G1 || [] },
      { id: 'list-g2', data: window.GSAT_PART1_G2 || [] },
      { id: 'list-g3', data: window.GSAT_PART1_G3 || [] }
    ];
    map.forEach(function (g) {
      var el = document.getElementById(g.id);
      if (el) el.innerHTML = g.data.map(renderItemCard).join('');
    });
    if (window.GSAT_SVG_MAPS) {
      ['g1', 'g2', 'g3'].forEach(function (k) {
        var box = document.getElementById('map-' + k);
        if (box) box.innerHTML = window.GSAT_SVG_MAPS.buildSvg(window.GSAT_SVG_MAPS[k]);
      });
    }
  }

  function renderPart2() {
    var d = window.GSAT_PART2;
    if (!d) return;
    var tEl = document.getElementById('sec-trend-10y');
    if (tEl) {
      var rows = d.history10y.map(function (r) {
        return '<tr><td><strong>' + esc(r.year) + '</strong></td><td>' + esc(r.essayType) + '</td><td>' + esc(r.essayTopic) + '</td><td>' + esc(r.transTopic) + '</td><td>' + esc(r.hybridTopic) + '</td></tr>';
      }).join('');
      var rules = d.patterns.map(function (p) {
        return '<div class="rule-card"><strong>' + esc(p.title) + '</strong>' + esc(p.text) + '</div>';
      }).join('');
      tEl.innerHTML = '<div class="tablewrap"><table><thead><tr><th>學年度</th><th>作文題型</th><th>真實作文主題</th><th>真實中譯英主題</th><th>混合題趨勢（111 年起）</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="rule-grid">' + rules + '</div>';
    }
    var eEl = document.getElementById('sec-guess-essay');
    if (eEl) {
      eEl.innerHTML = '<div class="guess-grid">' + d.essayGuesses.map(function (g) {
        var cls = g.badge === 'hot' ? ' hot' : (g.badge === 'green' ? ' green' : '');
        return '<div class="guess-card' + cls + '"><div class="guess-head"><span class="guess-badge">' + esc(g.rank) + '</span><span class="guess-title">' + esc(g.title) + '</span></div>'
          + '<p class="guess-body"><strong>命題模擬：</strong>' + esc(g.prompt) + '</p>'
          + '<div class="guess-box"><strong>兩段式高分骨架：</strong>' + esc(g.blueprint) + '</div>'
          + '<div class="links">對應條目：' + g.chips.map(chipHtml).join(' ') + '</div></div>';
      }).join('') + '</div>';
    }
    var trEl = document.getElementById('sec-guess-trans');
    if (trEl) {
      trEl.innerHTML = '<div class="trans-list">' + d.transGuesses.map(function (t) {
        return '<div class="trans-card"><div class="trans-topic">' + esc(t.topic) + '</div><p class="trans-zh">' + esc(t.zh) + '</p>'
          + '<details><summary>展開參考翻譯與扣分陷阱</summary><div class="trans-ans">' + esc(t.en) + '</div><p class="trans-tip">' + esc(t.tip) + '</p></details>'
          + '<div class="links" style="margin-top:6px">用到：' + t.chips.map(chipHtml).join(' ') + '</div></div>';
      }).join('') + '</div>';
    }
    var rEl = document.getElementById('sec-guess-read');
    if (rEl) {
      var cards = d.readingThemes.map(function (r) {
        return '<div class="guess-card"><div class="guess-title">' + esc(r.name) + '</div><p class="guess-body">' + esc(r.desc) + '</p><div class="links">必用：' + r.chips.map(chipHtml).join(' ') + '</div></div>';
      }).join('');
      var sop = '<div class="note"><strong>混合題拿滿分四步 SOP（對照 P7）：</strong><ol style="margin:6px 0 0">' + d.hybridSop.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>';
      rEl.innerHTML = '<div class="guess-grid">' + cards + '</div>' + sop;
    }
    var cEl = document.getElementById('sec-guess-cloze');
    if (cEl) {
      cEl.innerHTML = '<div class="guess-grid">' + d.clozeHotspots.map(function (c) {
        return '<div class="guess-card"><div class="guess-title">' + esc(c.title) + '</div><p class="guess-body">' + esc(c.desc) + '</p><div class="links">直連百科：' + c.chips.map(chipHtml).join(' ') + '</div></div>';
      }).join('') + '</div>';
    }
  }

  function renderPart3() {
    var d = window.GSAT_PART3;
    if (!d) return;
    var vEl = document.getElementById('sec-supp-vocab');
    if (vEl) {
      var pRows = d.polysemy20.map(function (x, i) {
        return '<tr><td>' + (i + 1) + '</td><td><strong>' + esc(x.word) + '</strong></td><td>' + esc(x.common) + '</td><td><strong>' + esc(x.exam) + '</strong></td><td>' + esc(x.ex) + '</td></tr>';
      }).join('');
      var cRows = d.confusables15.map(function (x, i) {
        return '<tr><td>' + (i + 1) + '</td><td><strong>' + esc(x.pair) + '</strong></td><td>' + esc(x.diff) + '</td><td>' + esc(x.ex) + '</td></tr>';
      }).join('');
      vEl.innerHTML = '<p><strong>A. 20 組高頻熟詞僻義速查表</strong></p><div class="tablewrap"><table><thead><tr><th>#</th><th>單字</th><th>常見義</th><th>學測常考第二義</th><th>實戰例句</th></tr></thead><tbody>' + pRows + '</tbody></table></div>'
        + '<p><strong>B. 15 組易混形似字辨析表</strong></p><div class="tablewrap"><table><thead><tr><th>#</th><th>易混字組</th><th>核心差異</th><th>對照例句</th></tr></thead><tbody>' + cRows + '</tbody></table></div>';
    }
    var wEl = document.getElementById('sec-supp-writing');
    if (wEl) {
      var trRows = d.transitions.map(function (t) {
        return '<tr><td><strong>' + esc(t.fn) + '</strong></td><td>' + esc(t.basic) + '</td><td><strong>' + esc(t.upgrade) + '</strong></td><td>' + esc(t.note) + '</td></tr>';
      }).join('');
      var tpls = d.templates12.map(function (t, i) {
        return '<div class="tpl-card"><div class="tpl-top"><span class="tpl-tag">#' + (i + 1) + ' ' + esc(t.tag) + '</span><button type="button" class="copy-btn" data-copy="' + esc(t.en) + '">複製句型</button></div><p class="tpl-en">' + esc(t.en) + '</p><p class="tpl-zh">' + esc(t.zh) + '</p></div>';
      }).join('');
      wEl.innerHTML = '<div class="tablewrap"><table><thead><tr><th>功能</th><th>基礎寫法（易降分）</th><th>15 級分升級寫法</th><th>考場提醒</th></tr></thead><tbody>' + trRows + '</tbody></table></div><div class="tpl-grid">' + tpls + '</div>';
    }
    var pEl = document.getElementById('sec-supp-plan');
    if (pEl) {
      var paceRows = d.pacing100.map(function (p) {
        return '<tr><td><strong>' + esc(p.part) + '</strong></td><td><strong>' + esc(p.mins) + '</strong></td><td>' + esc(p.goal) + '</td></tr>';
      }).join('');
      var daysHtml = d.plan30Days.map(function (txt, idx) {
        var parts = txt.split('｜');
        return '<label class="day-item" data-day-idx="' + idx + '"><input type="checkbox" data-day-check="' + idx + '"><span><span class="day-num">' + esc(parts[0]) + '</span><span class="day-task">' + esc(parts[1] || '') + '</span></span></label>';
      }).join('');
      pEl.innerHTML = '<div class="tablewrap"><table><thead><tr><th>題型區塊</th><th>建議配速</th><th>執行重點</th></tr></thead><tbody>' + paceRows + '</tbody></table></div>'
        + '<div class="plan-head"><div class="progress-wrap"><div class="progress-text" id="plan-progress-text">考前 30 天衝刺進度：0 / 30（0%）</div><div class="progress-track"><div class="progress-fill" id="plan-progress-fill"></div></div></div><button type="button" class="reset-btn" id="plan-reset-btn">重設打勾</button></div>'
        + '<div class="plan-grid" id="plan-grid">' + daysHtml + '</div>';
    }
  }

  function wireInteractions() {
    var grade = 'all', type = 'all';
    function applyFilter() {
      var cards = document.querySelectorAll('#part1 ~ .items-grid .item');
      var shown = 0;
      Array.prototype.forEach.call(cards, function (c) {
        var okG = grade === 'all' || c.getAttribute('data-grade') === grade;
        var okT = type === 'all' || c.getAttribute('data-type') === type;
        var show = okG && okT;
        c.classList.toggle('is-hidden', !show);
        if (show) shown += 1;
      });
      var cnt = document.getElementById('filter-count');
      if (cnt) cnt.textContent = '目前顯示 ' + shown + ' / ' + cards.length + ' 條';
    }
    document.addEventListener('click', function (e) {
      var fg = e.target.closest('[data-filter-grade]');
      if (fg) {
        grade = fg.getAttribute('data-filter-grade');
        Array.prototype.forEach.call(document.querySelectorAll('[data-filter-grade]'), function (b) { b.classList.toggle('is-active', b === fg); });
        applyFilter();
        return;
      }
      var ft = e.target.closest('[data-filter-type]');
      if (ft) {
        type = ft.getAttribute('data-filter-type');
        Array.prototype.forEach.call(document.querySelectorAll('[data-filter-type]'), function (b) { b.classList.toggle('is-active', b === ft); });
        applyFilter();
        return;
      }
      var jp = e.target.closest('[data-jump]');
      if (jp) {
        e.preventDefault();
        var tid = jp.getAttribute('data-jump');
        var target = document.getElementById('item-' + tid);
        if (!target) return;
        if (target.classList.contains('is-hidden')) {
          grade = 'all'; type = 'all';
          Array.prototype.forEach.call(document.querySelectorAll('[data-filter-grade]'), function (b) { b.classList.toggle('is-active', b.getAttribute('data-filter-grade') === 'all'); });
          Array.prototype.forEach.call(document.querySelectorAll('[data-filter-type]'), function (b) { b.classList.toggle('is-active', b.getAttribute('data-filter-type') === 'all'); });
          applyFilter();
        }
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.remove('flash-hit');
        void target.offsetWidth;
        target.classList.add('flash-hit');
        setTimeout(function () { target.classList.remove('flash-hit'); }, 1800);
        return;
      }
      var cp = e.target.closest('[data-copy]');
      if (cp) {
        var text = cp.getAttribute('data-copy');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        }
        cp.textContent = '✓ 已複製';
        setTimeout(function () { cp.textContent = '複製句型'; }, 1400);
      }
    });

    var PLAN_KEY = 'gsat2027.en.plan30.v1';
    function loadPlan() {
      try { return JSON.parse(localStorage.getItem(PLAN_KEY) || '{}') || {}; } catch (e) { return {}; }
    }
    function savePlan(obj) {
      try { localStorage.setItem(PLAN_KEY, JSON.stringify(obj)); } catch (e) {}
    }
    function syncPlanUI() {
      var st = loadPlan();
      var checks = document.querySelectorAll('[data-day-check]');
      var done = 0;
      Array.prototype.forEach.call(checks, function (ck) {
        var idx = ck.getAttribute('data-day-check');
        var on = !!st[idx];
        ck.checked = on;
        if (ck.parentElement) ck.parentElement.classList.toggle('is-done', on);
        if (on) done += 1;
      });
      var pct = checks.length ? Math.round((done / checks.length) * 100) : 0;
      var txt = document.getElementById('plan-progress-text');
      var fill = document.getElementById('plan-progress-fill');
      if (txt) txt.textContent = '考前 30 天衝刺進度：' + done + ' / ' + checks.length + '（' + pct + '%）';
      if (fill) fill.style.width = pct + '%';
    }
    var grid = document.getElementById('plan-grid');
    if (grid) {
      grid.addEventListener('change', function (e) {
        var ck = e.target.closest('[data-day-check]');
        if (!ck) return;
        var st = loadPlan();
        st[ck.getAttribute('data-day-check')] = ck.checked;
        savePlan(st);
        syncPlanUI();
      });
    }
    var resetBtn = document.getElementById('plan-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        savePlan({});
        syncPlanUI();
      });
    }
    syncPlanUI();
  }

  renderPart1();
  renderPart2();
  renderPart3();
  wireInteractions();
})();
