(function () {
  var ALL = [].concat(
    (window.PHYS_DATA && window.PHYS_DATA.g1) || [],
    (window.PHYS_DATA && window.PHYS_DATA.g2) || [],
    (window.PHYS_DATA && window.PHYS_DATA.g3) || []
  );
  var BY_ID = {};
  ALL.forEach(function (it) { BY_ID[it.id] = it; });

  function chipHtml(id) {
    var it = BY_ID[id];
    if (!it) return '';
    return '<a class="chip ' + it.cls + '" href="#' + it.id + '">' + it.code + '</a>';
  }

  // 4.1 六大公式推導鏈與二級秒殺結論
  var fRoot = document.getElementById('p4-formulas');
  if (fRoot && window.PHYS_CRAM_FORMULAS) {
    var chains = window.PHYS_CRAM_FORMULAS;
    var tabs = '<div class="filter-bar cram-tabs" id="chain-tabs" role="region" aria-label="公式推導鏈篩選">' +
      '<div class="filter-group"><span class="filter-label">推導鏈：</span>' +
      '<button type="button" class="fbtn active" data-chain="all">全部（6 鏈）</button>' +
      chains.map(function (c) {
        return '<button type="button" class="fbtn" data-chain="' + c.id + '">' + c.no + ' ' + c.title.replace(/秒殺鏈|與萬有引力鏈|統一與感應鏈|與都卜勒鏈|與核能鏈|與量子現象鏈/, '') + '</button>';
      }).join('') + '</div></div>';

    var cardsHtml = chains.map(function (c) {
      var derivList = c.derivation.map(function (d, i) {
        return '<li><span class="n c">' + (i + 1) + '</span><div>' + d + '</div></li>';
      }).join('');
      var shortRows = c.shortcuts.map(function (s) {
        return '<tr><td><b>' + s.k + '</b></td><td>' + s.v + '</td></tr>';
      }).join('');
      return '<article class="cram-chain" data-chain-id="' + c.id + '">' +
        '<div class="cram-head"><span class="tag thm">' + c.no + '</span><h4>' + c.title + '</h4></div>' +
        '<p class="cram-tagline">' + c.tagline + '</p>' +
        '<ol class="cram-deriv">' + derivList + '</ol>' +
        '<div class="tablewrap"><table><tr><th style="width:24%">二級秒殺結論</th><th>考場直接套用口訣與變因速判</th></tr>' + shortRows + '</table></div>' +
        '<div class="links">直連百科：' + c.links.map(chipHtml).join(' ') + '</div></article>';
    }).join('');

    fRoot.innerHTML = tabs + '<div class="cram-chain-list">' + cardsHtml + '</div>';
    document.getElementById('chain-tabs').addEventListener('click', function (e) {
      var btn = e.target.closest('.fbtn');
      if (!btn) return;
      var val = btn.dataset.chain;
      this.querySelectorAll('.fbtn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      fRoot.querySelectorAll('.cram-chain').forEach(function (card) {
        card.classList.toggle('is-hidden', val !== 'all' && card.dataset.chainId !== val);
      });
    });
  }

  // 4.2 8 大必考圖形、量級尺度鏈、因次檢驗表與探究實作 SOP
  var gRoot = document.getElementById('p4-graphs');
  if (gRoot && window.PHYS_CRAM_GRAPHS) {
    var gData = window.PHYS_CRAM_GRAPHS;
    var gCards = '<div class="graph8-grid">' + gData.graphs8.map(function (g) {
      return '<article class="graph8-card">' +
        '<div class="cram-head"><span class="tag lem">' + g.no + '</span><h4>' + g.name + '</h4></div>' +
        '<ul class="graph8-ul">' +
        '<li><b>斜率：</b>' + g.slope + '</li>' +
        '<li><b>面積：</b>' + g.area + '</li>' +
        '<li><b>截距：</b>' + g.intercept + '</li>' +
        '<li class="graph8-trap"><b>出題陷阱：</b>' + g.trap + '</li>' +
        '</ul><div class="links">百科：' + g.links.map(chipHtml).join(' ') + '</div></article>';
    }).join('') + '</div>';

    var scaleTable = '<h4 class="cram-subh">量級估計（Order of Magnitude）12 階尺度鏈</h4>' +
      '<div class="tablewrap"><table><tr><th style="width:16%">尺度量級</th><th style="width:38%">代表物體／現象</th><th>考場常考比例與比較</th></tr>' +
      gData.scaleChain.map(function (s) {
        return '<tr><td><b>' + s.order + '</b></td><td>' + s.name + '</td><td>' + s.note + '</td></tr>';
      }).join('') + '</table></div>';

    var dimTable = '<h4 class="cram-subh">SI 基本單位因次檢驗秒殺表</h4>' +
      '<div class="tablewrap"><table><tr><th style="width:26%">物理量與定義式</th><th style="width:38%">SI 基本單位展開</th><th>考場排除錯誤選項技巧</th></tr>' +
      gData.dimTable.map(function (d) {
        return '<tr><td><b>' + d.qty + '</b></td><td>' + d.unit + '</td><td>' + d.tip + '</td></tr>';
      }).join('') + '</table></div>';

    var sopHtml = '<h4 class="cram-subh">探究與實作實驗 4 步搶分 SOP</h4><div class="sop-grid">' +
      gData.inquirySop.map(function (s) {
        return '<div class="sop-card"><strong>' + s.step + '</strong><p>' + s.detail + '</p></div>';
      }).join('') + '</div>';

    gRoot.innerHTML = gCards + scaleTable + dimTable + sopHtml;
  }

  // 4.3 24 題經典母題與探究實作互動刷題庫
  var dRoot = document.getElementById('p4-drills');
  if (dRoot && window.PHYS_CRAM_DRILLS) {
    var drills = window.PHYS_CRAM_DRILLS;
    var state = {};
    var curUnit = 'all';
    var units = [
      { v: 'all', l: '全部（24）' },
      { v: 'mech', l: '力學（5）' },
      { v: 'astro', l: '天體（3）' },
      { v: 'em', l: '電磁（4）' },
      { v: 'wave', l: '光波（4）' },
      { v: 'energy', l: '能量核能（4）' },
      { v: 'quantum', l: '量子與探究（4）' }
    ];

    var barHtml = '<div class="drill-dashboard">' +
      '<div class="drill-stats" id="drill-stats" aria-live="polite">已作答 0 / 24 題｜答對 0 題｜正確率 0%</div>' +
      '<button type="button" class="fbtn" id="btn-reset-drills">重設 24 題作答</button></div>' +
      '<div class="filter-bar" id="drill-filters"><div class="filter-group"><span class="filter-label">單元：</span>' +
      units.map(function (u, i) {
        return '<button type="button" class="fbtn' + (i === 0 ? ' active' : '') + '" data-unit="' + u.v + '">' + u.l + '</button>';
      }).join('') + '</div></div>';

    var listHtml = drills.map(function (q, idx) {
      var optsHtml = q.opts.map(function (opt, oi) {
        return '<button type="button" class="drill-opt" data-qid="' + q.id + '" data-oi="' + oi + '">' + opt + '</button>';
      }).join('');
      return '<article class="drill-card" id="drill-' + q.id + '" data-unit="' + q.unit + '">' +
        '<div class="mock-meta"><span class="tag axm">Q' + (idx + 1 < 10 ? '0' : '') + (idx + 1) + '</span>' +
        '<span class="tag def">' + q.unitLabel + '</span><span>' + q.tag + '</span>' +
        '<span>百科：' + q.links.map(chipHtml).join(' ') + '</span></div>' +
        '<p class="mock-q">' + q.q + '</p>' +
        '<div class="drill-opts">' + optsHtml + '</div>' +
        '<div class="drill-feedback" id="fb-' + q.id + '" hidden></div>' +
        '<details id="det-' + q.id + '"><summary>展開完整計算步驟與逐選項詳解</summary>' +
        '<div class="mock-ans"><p><b>正確答案：</b>' + q.opts[q.ans] + '</p>' +
        '<p><b>計算步驟：</b>' + q.calc + '</p>' +
        '<p><b>逐選項詳解：</b>' + q.explain + '</p></div></details></article>';
    }).join('');

    dRoot.innerHTML = barHtml + '<div class="drill-list">' + listHtml + '</div>';

    function updateStats() {
      var answered = 0, correct = 0;
      drills.forEach(function (q) {
        if (state[q.id] !== undefined) {
          answered += 1;
          if (state[q.id] === q.ans) correct += 1;
        }
      });
      var pct = answered ? Math.round((correct / answered) * 100) : 0;
      document.getElementById('drill-stats').textContent =
        '已作答 ' + answered + ' / ' + drills.length + ' 題｜答對 ' + correct + ' 題｜正確率 ' + pct + '%';
    }

    document.getElementById('drill-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('.fbtn');
      if (!btn) return;
      curUnit = btn.dataset.unit;
      this.querySelectorAll('.fbtn').forEach(function (b) { b.classList.toggle('active', b === btn); });
      dRoot.querySelectorAll('.drill-card').forEach(function (c) {
        c.classList.toggle('is-hidden', curUnit !== 'all' && c.dataset.unit !== curUnit);
      });
    });

    dRoot.addEventListener('click', function (e) {
      var optBtn = e.target.closest('.drill-opt');
      if (!optBtn) return;
      var qid = optBtn.dataset.qid;
      var oi = parseInt(optBtn.dataset.oi, 10);
      var qObj = drills.filter(function (x) { return x.id === qid; })[0];
      if (!qObj) return;
      state[qid] = oi;
      var card = document.getElementById('drill-' + qid);
      card.querySelectorAll('.drill-opt').forEach(function (b) {
        var idx = parseInt(b.dataset.oi, 10);
        b.classList.remove('is-correct', 'is-wrong', 'is-selected');
        if (idx === qObj.ans) b.classList.add('is-correct');
        if (idx === oi) {
          b.classList.add('is-selected');
          if (oi !== qObj.ans) b.classList.add('is-wrong');
        }
      });
      var fb = document.getElementById('fb-' + qid);
      var ok = oi === qObj.ans;
      fb.hidden = false;
      fb.className = 'drill-feedback ' + (ok ? 'ok' : 'ng');
      fb.textContent = ok ? '✔ 答對！可展開下方確認二級結論與其他選項陷阱。' : '✘ 答錯，正確答案為 ' + String.fromCharCode(65 + qObj.ans) + '，已自動展開完整計算與詳解。';
      var det = document.getElementById('det-' + qid);
      if (det && !ok) det.open = true;
      updateStats();
    });

    document.getElementById('btn-reset-drills').addEventListener('click', function () {
      state = {};
      dRoot.querySelectorAll('.drill-opt').forEach(function (b) {
        b.classList.remove('is-correct', 'is-wrong', 'is-selected');
      });
      dRoot.querySelectorAll('.drill-feedback').forEach(function (f) { f.hidden = true; });
      dRoot.querySelectorAll('.drill-card details').forEach(function (d) { d.open = false; });
      updateStats();
    });
  }
})();
