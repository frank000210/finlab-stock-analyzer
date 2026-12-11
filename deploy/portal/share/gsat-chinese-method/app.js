(function () {
  var TYPE_META = {
    C: { cls: 'def', label: '古文流變' },
    V: { cls: 'axm', label: '詞彙虛詞' },
    R: { cls: 'thm', label: '解題定理' },
    S: { cls: 'lem', label: '修辭訊號' },
    W: { cls: 'cor', label: '國寫推論' }
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function chipHtml(id) {
    var t = TYPE_META[id.charAt(0)] || TYPE_META.C;
    return '<a class="chip ' + t.cls + '" href="#item-' + id + '" data-jump="' + id + '">' + id + '</a>';
  }

  function renderItemCard(it) {
    var t = TYPE_META[it.type] || TYPE_META.C;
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
      + '<details><summary>學測實戰例題與常見陷阱</summary><div class="ex-body"><div><strong>實戰例：</strong>' + esc(it.example) + '</div><div><span class="ex-trap">陷阱：</span>' + esc(it.trap) + '</div></div></details>'
      + '<div class="links-wrap">' + usesHtml + usedByHtml + '</div>'
      + '</article>';
  }

  function renderPart1() {
    [
      { id: 'list-g1', data: window.GSAT_ZH_PART1_G1 || [] },
      { id: 'list-g2', data: window.GSAT_ZH_PART1_G2 || [] },
      { id: 'list-g3', data: window.GSAT_ZH_PART1_G3 || [] }
    ].forEach(function (g) {
      var el = document.getElementById(g.id);
      if (el) el.innerHTML = g.data.map(renderItemCard).join('');
    });
    if (window.GSAT_ZH_SVG_MAPS) {
      ['g1', 'g2', 'g3'].forEach(function (k) {
        var box = document.getElementById('map-' + k);
        if (box) box.innerHTML = window.GSAT_ZH_SVG_MAPS.buildSvg(window.GSAT_ZH_SVG_MAPS[k]);
      });
    }
  }

  function renderGuessCards(list, isEmotional) {
    return '<div class="guess-grid">' + list.map(function (g) {
      var cls = g.badge === 'hot' ? ' hot' : (g.badge === 'green' ? ' green' : '');
      var demoHtml = isEmotional && g.demo
        ? '<div class="guess-demo"><strong>高分開頭示範：</strong>' + esc(g.demo) + '</div>' : '';
      return '<div class="guess-card' + cls + '"><div class="guess-head"><span class="guess-badge">' + esc(g.rank) + '</span><span class="guess-title">' + esc(g.title) + '</span></div>'
        + '<p class="guess-body"><strong>命題模擬：</strong>' + esc(g.prompt) + '</p>'
        + '<div class="guess-box"><strong>審題與高分骨架：</strong>' + esc(g.blueprint) + '</div>'
        + demoHtml
        + '<div class="links">對應條目：' + g.chips.map(chipHtml).join(' ') + '</div></div>';
    }).join('') + '</div>';
  }

  function renderPart2() {
    var d = window.GSAT_ZH_PART2;
    if (!d) return;
    var tEl = document.getElementById('sec-trend-10y');
    if (tEl) {
      var rows = d.history10y.map(function (r) {
        return '<tr><td><strong>' + esc(r.year) + '</strong></td><td>' + esc(r.rational) + '</td><td>' + esc(r.emotional) + '</td><td>' + esc(r.comp) + '</td></tr>';
      }).join('');
      var rules = d.patterns.map(function (p) {
        return '<div class="rule-card"><strong>' + esc(p.title) + '</strong>' + esc(p.text) + '</div>';
      }).join('');
      tEl.innerHTML = '<div class="tablewrap"><table><thead><tr><th>學年度</th><th>國寫第一題（知性題）</th><th>國寫第二題（情意題）</th><th>國綜命題與混合題趨勢</th></tr></thead><tbody>' + rows + '</tbody></table></div><div class="rule-grid">' + rules + '</div>';
    }
    var rEl = document.getElementById('sec-guess-rational');
    if (rEl) rEl.innerHTML = renderGuessCards(d.rationalGuesses, false);
    var eEl = document.getElementById('sec-guess-emotional');
    if (eEl) eEl.innerHTML = renderGuessCards(d.emotionalGuesses, true);
    var cEl = document.getElementById('sec-guess-cross');
    if (cEl) {
      cEl.innerHTML = '<div class="guess-grid">' + d.crossHotspots.map(function (x) {
        return '<div class="guess-card"><div class="guess-title">' + esc(x.name) + '</div><p class="guess-body">' + esc(x.desc) + '</p><div class="links">必用條目：' + x.chips.map(chipHtml).join(' ') + '</div></div>';
      }).join('') + '</div>';
    }
    var trEl = document.getElementById('sec-guess-traps');
    if (trEl) {
      trEl.innerHTML = '<div class="guess-grid">' + d.traps10.map(function (x) {
        return '<div class="guess-card"><div class="guess-title">' + esc(x.title) + '</div><p class="guess-body">' + esc(x.desc) + '</p><div class="links">直連百科：' + x.chips.map(chipHtml).join(' ') + '</div></div>';
      }).join('') + '</div>';
    }
  }

  function renderPart3() {
    var d = window.GSAT_ZH_PART3;
    if (!d) return;
    var clEl = document.getElementById('sec-supp-classics');
    if (clEl) {
      var rows = d.classics15.map(function (c) {
        return '<tr><td>' + c.no + '</td><td><strong>' + esc(c.title) + '</strong></td><td>' + esc(c.author) + '</td><td>' + esc(c.theme) + '</td><td>' + esc(c.quote) + '</td></tr>';
      }).join('');
      clEl.innerHTML = '<div class="tablewrap"><table><thead><tr><th>#</th><th>篇名</th><th>作者／出處</th><th>一句話主旨</th><th>必考關鍵名句</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    var fEl = document.getElementById('sec-supp-func');
    if (fEl) {
      var fwRows = d.funcWords18.map(function (f, i) {
        return '<tr><td>' + (i + 1) + '</td><td><strong>' + esc(f.w) + '</strong></td><td>' + esc(f.uses) + '</td><td>' + esc(f.ex) + '</td></tr>';
      }).join('');
      var tpls = d.templates12.map(function (t, i) {
        return '<div class="tpl-card"><div class="tpl-top"><span class="tpl-tag">#' + (i + 1) + ' ' + esc(t.tag) + '</span><button type="button" class="copy-btn" data-copy="' + esc(t.text) + '">複製句型</button></div><p class="tpl-main">' + esc(t.text) + '</p><p class="tpl-note">' + esc(t.note) + '</p></div>';
      }).join('');
      fEl.innerHTML = '<p><strong>A. 18 個高頻文言虛詞與一字多義速查表</strong></p><div class="tablewrap"><table><thead><tr><th>#</th><th>虛詞</th><th>核心用法與詞性</th><th>15 篇古文／學測實戰例句</th></tr></thead><tbody>' + fwRows + '</tbody></table></div>'
        + '<p><strong>B. 國寫 12 句萬用高級過渡與收尾句型（點擊一鍵複製）</strong></p><div class="tpl-grid">' + tpls + '</div>';
    }
    var pEl = document.getElementById('sec-supp-plan');
    if (pEl) {
      var paceRows = d.pacing180.map(function (p) {
        return '<tr><td><strong>' + esc(p.exam) + '</strong></td><td>' + esc(p.part) + '</td><td><strong>' + esc(p.mins) + '</strong></td><td>' + esc(p.goal) + '</td></tr>';
      }).join('');
      var daysHtml = d.plan30Days.map(function (txt, idx) {
        var parts = txt.split('｜');
        return '<label class="day-item" data-day-idx="' + idx + '"><input type="checkbox" data-day-check="' + idx + '"><span><span class="day-num">' + esc(parts[0]) + '</span><span class="day-task">' + esc(parts[1] || '') + '</span></span></label>';
      }).join('');
      pEl.innerHTML = '<div class="tablewrap"><table><thead><tr><th>考科</th><th>題型區塊</th><th>建議配速</th><th>考場執行重點</th></tr></thead><tbody>' + paceRows + '</tbody></table></div>'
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
        var show = (grade === 'all' || c.getAttribute('data-grade') === grade)
          && (type === 'all' || c.getAttribute('data-type') === type);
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
        applyFilter(); return;
      }
      var ft = e.target.closest('[data-filter-type]');
      if (ft) {
        type = ft.getAttribute('data-filter-type');
        Array.prototype.forEach.call(document.querySelectorAll('[data-filter-type]'), function (b) { b.classList.toggle('is-active', b === ft); });
        applyFilter(); return;
      }
      var jp = e.target.closest('[data-jump]');
      if (jp) {
        e.preventDefault();
        var target = document.getElementById('item-' + jp.getAttribute('data-jump'));
        if (!target) return;
        if (target.classList.contains('is-hidden')) {
          grade = 'all'; type = 'all';
          Array.prototype.forEach.call(document.querySelectorAll('[data-filter-grade]'), function (b) { b.classList.toggle('is-active', b.getAttribute('data-filter-grade') === 'all'); });
          Array.prototype.forEach.call(document.querySelectorAll('[data-filter-type]'), function (b) { b.classList.toggle('is-active', b.getAttribute('data-filter-type') === 'all'); });
          applyFilter();
        }
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.remove('flash-hit'); void target.offsetWidth; target.classList.add('flash-hit');
        setTimeout(function () { target.classList.remove('flash-hit'); }, 1800);
        return;
      }
      var cp = e.target.closest('[data-copy]');
      if (cp) {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cp.getAttribute('data-copy')).catch(function () {});
        cp.textContent = '✓ 已複製';
        setTimeout(function () { cp.textContent = '複製句型'; }, 1400);
      }
    });

    var PLAN_KEY = 'gsat2027.zh.plan30.v1';
    function loadPlan() { try { return JSON.parse(localStorage.getItem(PLAN_KEY) || '{}') || {}; } catch (e) { return {}; } }
    function savePlan(obj) { try { localStorage.setItem(PLAN_KEY, JSON.stringify(obj)); } catch (e) {} }
    function syncPlanUI() {
      var st = loadPlan(), checks = document.querySelectorAll('[data-day-check]'), done = 0;
      Array.prototype.forEach.call(checks, function (ck) {
        var on = !!st[ck.getAttribute('data-day-check')];
        ck.checked = on;
        if (ck.parentElement) ck.parentElement.classList.toggle('is-done', on);
        if (on) done += 1;
      });
      var pct = checks.length ? Math.round((done / checks.length) * 100) : 0;
      var txt = document.getElementById('plan-progress-text'), fill = document.getElementById('plan-progress-fill');
      if (txt) txt.textContent = '考前 30 天衝刺進度：' + done + ' / ' + checks.length + '（' + pct + '%）';
      if (fill) fill.style.width = pct + '%';
    }
    var grid = document.getElementById('plan-grid');
    if (grid) grid.addEventListener('change', function (e) {
      var ck = e.target.closest('[data-day-check]');
      if (!ck) return;
      var st = loadPlan(); st[ck.getAttribute('data-day-check')] = ck.checked; savePlan(st); syncPlanUI();
    });
    var resetBtn = document.getElementById('plan-reset-btn');
    if (resetBtn) resetBtn.addEventListener('click', function () { savePlan({}); syncPlanUI(); });
    syncPlanUI();
  }

  renderPart1(); renderPart2(); renderPart3();
  if (window.GSAT_ZH_INIT_CRAM) window.GSAT_ZH_INIT_CRAM();
  wireInteractions();
})();
