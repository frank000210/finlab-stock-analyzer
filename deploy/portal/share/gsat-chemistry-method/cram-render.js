(function () {
  var ALL = [].concat(window.CHEM_DATA.g1, window.CHEM_DATA.g2, window.CHEM_DATA.g3);
  var BY_ID = {};
  ALL.forEach(function (it) { BY_ID[it.id] = it; });

  function chipHtml(id) {
    var it = BY_ID[id];
    if (!it) return '';
    return '<a class="chip ' + it.cls + '" href="#' + it.id + '">' + it.code + '</a>';
  }

  function renderMathIn(el) {
    if (window.renderMathInElement && el) {
      window.renderMathInElement(el, {
        delimiters: [{ left: '\\(', right: '\\)', display: false }],
        throwOnError: false
      });
    }
  }

  // 4.1 六大必背終極總表
  var tablesRoot = document.getElementById('p4-tables');
  if (tablesRoot && window.CHEM_CRAM_TABLES) {
    tablesRoot.innerHTML = window.CHEM_CRAM_TABLES.map(function (tb) {
      var ths = tb.headers.map(function (h) { return '<th>' + h + '</th>'; }).join('');
      var trs = tb.rows.map(function (r) {
        return '<tr>' + r.map(function (cell, idx) {
          return idx === 0 ? '<td><b>' + cell + '</b></td>' : '<td>' + cell + '</td>';
        }).join('') + '</tr>';
      }).join('');
      return '<section class="cram-card" id="' + tb.id + '">' +
        '<div class="cram-head"><span class="tag thm">' + tb.num + '</span><h4>' + tb.title + '</h4></div>' +
        '<p class="mnemonic-box">' + tb.mnemonic + '</p>' +
        '<div class="tablewrap"><table><tr>' + ths + '</tr>' + trs + '</table></div>' +
        '</section>';
    }).join('');
  }

  // 4.2 化學計量與實驗誤差 6 大必考模型
  var modelsRoot = document.getElementById('p4-models');
  if (modelsRoot && window.CHEM_CRAM_MODELS) {
    modelsRoot.innerHTML = window.CHEM_CRAM_MODELS.map(function (m) {
      var sopHtml = '<ol class="model-sop">' + m.sop.map(function (s) { return '<li>' + s + '</li>'; }).join('') + '</ol>';
      var extraHtml = '';
      if (m.example) {
        extraHtml = '<div class="model-ex"><strong>實戰例題精算：</strong>' + m.example + '</div>';
      }
      if (m.errorTable) {
        extraHtml = '<div class="tablewrap"><table><tr><th>實驗操作失誤</th><th>造成影響與原因推導</th><th>對測得濃度影響</th></tr>' +
          m.errorTable.map(function (r) {
            var cls = r[2].indexOf('偏高') !== -1 ? 'err-hi' : (r[2].indexOf('偏低') !== -1 ? 'err-lo' : 'err-ok');
            return '<tr><td><b>' + r[0] + '</b></td><td>' + r[1] + '</td><td><span class="err-pill ' + cls + '">' + r[2] + '</span></td></tr>';
          }).join('') + '</table></div>';
      }
      var linksHtml = m.links && m.links.length ? '<div class="links">連結百科：' + m.links.map(chipHtml).join(' ') + '</div>' : '';
      return '<article class="model-card" id="' + m.id + '">' +
        '<div class="cram-head"><span class="tag lem">' + m.num + '</span><h4>' + m.title + '</h4></div>' +
        sopHtml + extraHtml + linksHtml + '</article>';
    }).join('');
  }

  // 4.3 24 題互動刷題庫
  var drillsRoot = document.getElementById('p4-drills');
  if (drillsRoot && window.CHEM_CRAM_DRILLS) {
    var drills = window.CHEM_CRAM_DRILLS;
    var UNITS = [
      { key: 'all', label: '全部（24）' },
      { key: 'micro', label: '微觀構造與鍵結（4）' },
      { key: 'stoich', label: '化學計量與溶液（5）' },
      { key: 'acid', label: '沉澱與酸鹼（4）' },
      { key: 'redox', label: '氧化還原與電池（4）' },
      { key: 'org', label: '有機生活與綠色（4）' },
      { key: 'inquiry', label: '探究實作混合（3）' }
    ];
    var curUnit = 'all';
    var state = {}; // id -> chosenIndex

    drillsRoot.innerHTML =
      '<div class="drill-toolbar">' +
        '<div class="filter-group" id="drill-unit-bar">' +
          '<span class="filter-label">單元：</span>' +
          UNITS.map(function (u) {
            return '<button type="button" class="fbtn' + (u.key === 'all' ? ' active' : '') + '" data-unit="' + u.key + '">' + u.label + '</button>';
          }).join('') +
        '</div>' +
        '<div class="drill-scorebar">' +
          '<span id="drill-score-txt">進度：已答 0 / 24 題 · 答對 0 題（0%）</span>' +
          '<button type="button" class="fbtn" id="btn-reset-drills">重設全部作答</button>' +
        '</div>' +
      '</div>' +
      '<div id="drill-list" class="drill-list"></div>';

    var listEl = document.getElementById('drill-list');
    var scoreEl = document.getElementById('drill-score-txt');

    function updateScore() {
      var answered = 0, correct = 0;
      drills.forEach(function (d) {
        if (state[d.id] !== undefined) {
          answered += 1;
          if (state[d.id] === d.ans) correct += 1;
        }
      });
      var pct = answered ? Math.round((correct / answered) * 100) : 0;
      scoreEl.textContent = '進度：已答 ' + answered + ' / ' + drills.length + ' 題 · 答對 ' + correct + ' 題（正確率 ' + pct + '%）';
    }

    function renderDrills() {
      var filtered = drills.filter(function (d) { return curUnit === 'all' || d.unit === curUnit; });
      listEl.innerHTML = filtered.map(function (d) {
        var picked = state[d.id];
        var done = picked !== undefined;
        var optsHtml = d.options.map(function (opt, idx) {
          var cls = 'opt-btn';
          if (done) {
            if (idx === d.ans) cls += ' is-correct';
            else if (idx === picked) cls += ' is-wrong';
          }
          return '<button type="button" class="' + cls + '" data-qid="' + d.id + '" data-idx="' + idx + '"' + (done ? ' disabled' : '') + '>' + opt + '</button>';
        }).join('');
        var resTag = done ? (picked === d.ans ? '<span class="drill-res ok">✓ 答對了</span>' : '<span class="drill-res bad">✕ 答錯，正解已標綠</span>') : '';
        var expHtml = done ? '<div class="drill-exp"><strong>逐選項詳解與計算：</strong>' + d.explain + '</div>' : '';
        return '<article class="drill-card" id="drill-' + d.id + '">' +
          '<div class="drill-meta"><span class="tag cor">' + d.no + '</span><span class="tag def">' + d.unitLabel + '</span><span class="tag axm">' + d.diff + '</span>' +
          '<span class="drill-chips">對應百科：' + d.links.map(chipHtml).join(' ') + '</span>' + resTag + '</div>' +
          '<p class="drill-q">' + d.q + '</p>' +
          '<div class="drill-opts">' + optsHtml + '</div>' + expHtml +
          '</article>';
      }).join('');
      renderMathIn(listEl);
      updateScore();
    }

    document.getElementById('drill-unit-bar').addEventListener('click', function (e) {
      var btn = e.target.closest('.fbtn');
      if (!btn) return;
      curUnit = btn.dataset.unit;
      document.querySelectorAll('#drill-unit-bar .fbtn').forEach(function (b) {
        b.classList.toggle('active', b.dataset.unit === curUnit);
      });
      renderDrills();
    });

    listEl.addEventListener('click', function (e) {
      var btn = e.target.closest('.opt-btn');
      if (!btn || btn.disabled) return;
      var qid = btn.dataset.qid;
      state[qid] = parseInt(btn.dataset.idx, 10);
      renderDrills();
    });

    document.getElementById('btn-reset-drills').addEventListener('click', function () {
      state = {};
      renderDrills();
    });

    renderDrills();
  }

  window.addEventListener('load', function () {
    renderMathIn(document.getElementById('part4-wrap'));
  });
})();
