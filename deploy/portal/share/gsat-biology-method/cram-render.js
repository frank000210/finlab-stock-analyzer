// 第四部分：補習班考前終極衝刺講義渲染引擎（六大總表＋五大模型＋24 題互動刷題庫）
(function () {
  var ALL = [].concat(window.BIO_DATA.g1, window.BIO_DATA.g2, window.BIO_DATA.g3);
  var BY_ID = {};
  ALL.forEach(function (it) { BY_ID[it.id] = it; });

  function chipHtml(id) {
    var it = BY_ID[id];
    if (!it) return '';
    return '<a class="chip ' + it.cls + '" href="#' + it.id + '">' + it.code + '</a>';
  }

  // 1. 六大必背終極比較表
  var tblRoot = document.getElementById('p4-tables');
  if (tblRoot && window.BIO_CRAM_TABLES) {
    tblRoot.innerHTML = window.BIO_CRAM_TABLES.map(function (t) {
      var ths = t.cols.map(function (c) { return '<th>' + c + '</th>'; }).join('');
      var trs = t.rows.map(function (r) {
        return '<tr>' + r.map(function (cell, idx) {
          return idx === 0 ? '<td><b>' + cell + '</b></td>' : '<td>' + cell + '</td>';
        }).join('') + '</tr>';
      }).join('');
      var chips = t.links ? '<div class="links">對應百科：' + t.links.map(chipHtml).join(' ') + '</div>' : '';
      return '<section class="cram-block" id="' + t.id + '">' +
        '<h4 class="cram-title">' + t.title + '</h4>' +
        '<div class="mnemonic-box"><strong>⚡ 補習班秒殺口訣：</strong>' + t.mnemonic.replace(/^口訣：/, '') + '</div>' +
        '<div class="tablewrap"><table><tr>' + ths + '</tr>' + trs + '</table></div>' +
        chips + '</section>';
    }).join('');
  }

  // 2. 五大實戰模型
  var mechRoot = document.getElementById('p4-mechanisms');
  if (mechRoot && window.BIO_CRAM_MECHANISMS) {
    mechRoot.innerHTML = '<div class="mech-grid">' + window.BIO_CRAM_MECHANISMS.map(function (m) {
      var lis = m.steps.map(function (s) { return '<li>' + s + '</li>'; }).join('');
      var chips = m.links ? '<div class="links">對應百科：' + m.links.map(chipHtml).join(' ') + '</div>' : '';
      return '<article class="mech-card" id="' + m.id + '">' +
        '<div class="mech-head"><span class="tag thm">' + m.badge + '</span><h4>' + m.title + '</h4></div>' +
        '<div class="mech-formula">' + m.formula + '</div>' +
        '<ol class="mech-steps">' + lis + '</ol>' +
        '<div class="trap-badge">' + m.trap + '</div>' +
        chips + '</article>';
    }).join('') + '</div>';
  }

  // 3. 24 題學測生物經典母題互動刷題庫
  var drillRoot = document.getElementById('p4-drills');
  var drills = window.BIO_CRAM_DRILLS || [];
  if (drillRoot && drills.length) {
    var units = [
      { key: 'all', label: '全部（' + drills.length + '）' },
      { key: 'cell', label: '細胞與代謝（5）' },
      { key: 'gen', label: '分裂與遺傳（5）' },
      { key: 'mol', label: '分子與生技（5）' },
      { key: 'eco', label: '演化與生態（5）' },
      { key: 'lab', label: '顯微與探究（4）' }
    ];
    var curUnit = 'all';
    var state = {}; // id -> chosen index

    var filterBtns = units.map(function (u) {
      return '<button type="button" class="fbtn' + (u.key === 'all' ? ' active' : '') + '" data-unit="' + u.key + '">' + u.label + '</button>';
    }).join('');

    var cardsHtml = drills.map(function (d) {
      var optsHtml = d.opts.map(function (o, idx) {
        return '<button type="button" class="drill-opt" data-qid="' + d.id + '" data-idx="' + idx + '">' + o + '</button>';
      }).join('');
      var chips = d.links ? '<span class="drill-chips">百科直連：' + d.links.map(chipHtml).join(' ') + '</span>' : '';
      return '<article class="drill-card" id="drill-' + d.id + '" data-unit="' + d.unit + '">' +
        '<div class="drill-meta"><span class="tag cor">' + d.no + '</span><span class="tag def">' + d.unitName + '</span>' + chips + '</div>' +
        '<p class="drill-q">' + d.q + '</p>' +
        '<div class="drill-opts" role="group" aria-label="' + d.no + ' 選項">' + optsHtml + '</div>' +
        '<div class="drill-exp" id="exp-' + d.id + '" hidden><div class="drill-verdict" id="verdict-' + d.id + '"></div><p>' + d.exp + '</p></div>' +
        '</article>';
    }).join('');

    drillRoot.innerHTML =
      '<div class="drill-toolbar">' +
        '<div class="filter-group" id="drill-filters"><span class="filter-label">單元：</span>' + filterBtns + '</div>' +
        '<div class="drill-scorebar">' +
          '<strong id="drill-score">作答進度：0 / ' + drills.length + ' 題｜答對 0 題（正確率 —）</strong>' +
          '<button type="button" class="fbtn" id="btn-reset-drills">重設全部作答</button>' +
        '</div>' +
      '</div>' +
      '<div class="drill-list" id="drill-list">' + cardsHtml + '</div>';

    var byQid = {};
    drills.forEach(function (d) { byQid[d.id] = d; });

    function updateScore() {
      var answered = 0, correct = 0;
      drills.forEach(function (d) {
        if (state[d.id] !== undefined) {
          answered += 1;
          if (state[d.id] === d.ans) correct += 1;
        }
      });
      var pct = answered ? Math.round((correct / answered) * 100) + '%' : '—';
      document.getElementById('drill-score').textContent =
        '作答進度：' + answered + ' / ' + drills.length + ' 題｜答對 ' + correct + ' 題（正確率 ' + pct + '）';
    }

    document.getElementById('drill-filters').addEventListener('click', function (e) {
      var btn = e.target.closest('.fbtn');
      if (!btn) return;
      curUnit = btn.dataset.unit;
      document.querySelectorAll('#drill-filters .fbtn').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      document.querySelectorAll('#drill-list .drill-card').forEach(function (card) {
        card.classList.toggle('is-hidden', curUnit !== 'all' && card.dataset.unit !== curUnit);
      });
    });

    document.getElementById('drill-list').addEventListener('click', function (e) {
      var opt = e.target.closest('.drill-opt');
      if (!opt) return;
      var qid = opt.dataset.qid;
      var idx = parseInt(opt.dataset.idx, 10);
      var d = byQid[qid];
      if (!d) return;
      state[qid] = idx;
      var card = document.getElementById('drill-' + qid);
      card.querySelectorAll('.drill-opt').forEach(function (b) {
        var bi = parseInt(b.dataset.idx, 10);
        b.classList.remove('is-correct', 'is-wrong');
        if (bi === d.ans) b.classList.add('is-correct');
        else if (bi === idx) b.classList.add('is-wrong');
      });
      var expEl = document.getElementById('exp-' + qid);
      var verdEl = document.getElementById('verdict-' + qid);
      var ok = idx === d.ans;
      verdEl.className = 'drill-verdict ' + (ok ? 'ok' : 'ng');
      verdEl.textContent = ok ? '✓ 答對了！觀念精準。' : '✗ 答錯了，正確答案為 ' + String.fromCharCode(65 + d.ans) + '，請看逐選項刪去法：';
      expEl.hidden = false;
      updateScore();
    });

    document.getElementById('btn-reset-drills').addEventListener('click', function () {
      state = {};
      document.querySelectorAll('#drill-list .drill-opt').forEach(function (b) {
        b.classList.remove('is-correct', 'is-wrong');
      });
      document.querySelectorAll('#drill-list .drill-exp').forEach(function (el) {
        el.hidden = true;
      });
      updateScore();
    });
  }
})();
