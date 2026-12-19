(function () {
  var TYPE_CLS = { G: 'def', V: 'axm', P: 'thm', S: 'lem', W: 'cor' };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function chipHtml(id) {
    var cls = TYPE_CLS[id.charAt(0)] || 'def';
    return '<a class="chip ' + cls + '" href="#item-' + id + '" data-jump="' + id + '">' + id + '</a>';
  }

  function renderCramGrammar() {
    var box = document.getElementById('sec-cram-grammar');
    var list = window.GSAT_CRAM_GRAMMAR || [];
    if (!box || !list.length) return;
    box.innerHTML = list.map(function (g) {
      var ths = g.headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('');
      var trs = g.rows.map(function (r) {
        return '<tr>' + r.map(function (cell, idx) {
          return '<td>' + (idx === 0 ? '<strong>' + esc(cell) + '</strong>' : esc(cell)) + '</td>';
        }).join('') + '</tr>';
      }).join('');
      return '<section class="cram-card" id="cram-' + esc(g.id) + '">'
        + '<div class="cram-head"><span class="cram-badge">' + esc(g.id) + '</span><h4>' + esc(g.title) + '</h4>'
        + '<div class="links">' + g.chips.map(chipHtml).join(' ') + '</div></div>'
        + '<div class="cram-mantra">' + esc(g.mantra) + '</div>'
        + '<div class="tablewrap"><table><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table></div>'
        + '<p class="cram-trap">' + esc(g.trap) + '</p>'
        + '</section>';
    }).join('');
  }

  function renderCramCollocations() {
    var box = document.getElementById('sec-cram-collocations');
    var groups = window.GSAT_CRAM_COLLOCATIONS || [];
    if (!box || !groups.length) return;

    var flat = [];
    groups.forEach(function (g) {
      g.items.forEach(function (it, idx) {
        flat.push({
          cat: g.id, catLabel: g.label.split('（')[0], no: flat.length + 1,
          en: it[0], zh: it[1], ex: it[2],
          hay: (it[0] + ' ' + it[1] + ' ' + it[2]).toLowerCase()
        });
      });
    });

    var tabs = '<button type="button" class="fbtn is-active" data-col-cat="all">全部 (' + flat.length + ')</button>'
      + groups.map(function (g) {
        return '<button type="button" class="fbtn" data-col-cat="' + esc(g.id) + '">' + esc(g.label) + '</button>';
      }).join('');

    box.innerHTML = '<div class="filter-panel col-panel" role="region" aria-label="200 組搭配詞篩選與搜尋">'
      + '<div class="filter-row">' + tabs + '</div>'
      + '<div class="filter-row col-search-row">'
      + '<input type="search" id="col-search-input" class="col-search" placeholder="搜尋英文搭配詞、中文或例句（例：threat、平衡、to）" aria-label="搜尋 200 組搭配詞">'
      + '<span class="filter-count" id="col-count" aria-live="polite">目前顯示 ' + flat.length + ' / ' + flat.length + ' 組</span>'
      + '</div></div>'
      + '<div class="tablewrap"><table class="col-table"><thead><tr><th>#</th><th>主題</th><th>核心搭配詞／片語</th><th>精準中文</th><th>學測高分例句</th></tr></thead><tbody id="col-tbody"></tbody></table></div>';

    var curCat = 'all', curQ = '';
    var tbody = document.getElementById('col-tbody');
    var cntEl = document.getElementById('col-count');

    function paint() {
      var q = curQ.trim().toLowerCase();
      var matched = flat.filter(function (x) {
        var okC = curCat === 'all' || x.cat === curCat;
        var okQ = !q || x.hay.indexOf(q) !== -1;
        return okC && okQ;
      });
      if (cntEl) cntEl.textContent = '目前顯示 ' + matched.length + ' / ' + flat.length + ' 組';
      if (!matched.length) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:var(--muted)">查無符合條件的搭配詞，請換個關鍵字或切回「全部」。</td></tr>';
        return;
      }
      tbody.innerHTML = matched.map(function (x) {
        return '<tr><td>' + x.no + '</td><td><span class="col-cat-tag">' + esc(x.catLabel) + '</span></td>'
          + '<td><strong>' + esc(x.en) + '</strong></td><td>' + esc(x.zh) + '</td><td>' + esc(x.ex) + '</td></tr>';
      }).join('');
    }

    box.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-col-cat]');
      if (!btn) return;
      curCat = btn.getAttribute('data-col-cat');
      Array.prototype.forEach.call(box.querySelectorAll('[data-col-cat]'), function (b) {
        b.classList.toggle('is-active', b === btn);
      });
      paint();
    });
    var inp = document.getElementById('col-search-input');
    if (inp) {
      inp.addEventListener('input', function () {
        curQ = inp.value || '';
        paint();
      });
    }
    paint();
  }
  function renderCramWriting() {
    var box = document.getElementById('sec-cram-writing');
    var d = window.GSAT_CRAM_WRITING;
    if (!box || !d) return;

    var transHtml = '<h4 class="sub-hd">A. 20 句時事中譯英精練（附高分替換字與 0.5–1 分扣分陷阱）</h4>'
      + '<div class="trans-list">' + d.trans20.map(function (t) {
        return '<div class="trans-card">'
          + '<div class="trans-topic">#' + t.no + ' · ' + esc(t.topic) + '</div>'
          + '<p class="trans-zh">' + esc(t.zh) + '</p>'
          + '<details><summary>展開滿分譯文、高分替換字與扣分陷阱</summary>'
          + '<div class="trans-ans">' + esc(t.en) + '</div>'
          + '<p class="trans-upg"><strong>高分替換字：</strong>' + esc(t.upgrades) + '</p>'
          + '<p class="trans-tip">' + esc(t.trap) + '</p>'
          + '</details>'
          + '<div class="links" style="margin-top:6px">用到：' + t.chips.map(chipHtml).join(' ') + '</div>'
          + '</div>';
      }).join('') + '</div>';

    var essaysHtml = '<h4 class="sub-hd">B. 2 篇 18 分等級學測英文範文逐句拆解（標註 G/V/W 句型與進階詞彙）</h4>'
      + d.essays2.map(function (es) {
        var fullParas = es.paragraphs.map(function (p) {
          return '<p>' + p.sentences.map(function (s) { return esc(s.en); }).join(' ') + '</p>';
        }).join('');
        var breakdown = es.paragraphs.map(function (p) {
          return '<div class="essay-para-hd">' + esc(p.label) + '</div>'
            + '<div class="essay-sent-list">' + p.sentences.map(function (s, idx) {
              var tags = s.tags.map(function (tg) {
                return '<span class="essay-tag">' + esc(tg) + '</span>';
              }).join('');
              return '<div class="essay-sent">'
                + '<div class="essay-sent-en"><span class="sent-no">S' + (idx + 1) + '</span> ' + esc(s.en) + '</div>'
                + '<div class="essay-sent-zh">' + esc(s.zh) + '</div>'
                + '<div class="essay-tags">' + tags + '</div>'
                + '</div>';
            }).join('') + '</div>';
        }).join('');
        return '<article class="essay-card" id="essay-' + esc(es.id) + '">'
          + '<div class="cram-head"><span class="cram-badge">' + esc(es.badge) + '</span><h4>' + esc(es.title) + '</h4></div>'
          + '<p class="essay-prompt">' + esc(es.prompt) + '</p>'
          + '<details open><summary>完整範文閱讀版（' + es.wordCount + ' 字）</summary><div class="essay-full">' + fullParas + '</div></details>'
          + '<div class="essay-breakdown">' + breakdown + '</div>'
          + '</article>';
      }).join('');

    box.innerHTML = transHtml + essaysHtml;
  }

  function renderCramDrills() {
    var box = document.getElementById('sec-cram-drills');
    var list = window.GSAT_CRAM_DRILLS || [];
    if (!box || !list.length) return;

    var types = ['全部', '字彙題', '綜合測驗', '文意選填', '篇章結構', '混合題'];
    var tabs = types.map(function (tp, i) {
      var cnt = tp === '全部' ? list.length : list.filter(function (q) { return q.type === tp; }).length;
      return '<button type="button" class="fbtn' + (i === 0 ? ' is-active' : '') + '" data-drill-type="' + esc(tp) + '">' + esc(tp) + ' (' + cnt + ')</button>';
    }).join('');

    var cards = list.map(function (q) {
      var opts = q.options.map(function (op) {
        var letter = op.charAt(0);
        return '<button type="button" class="drill-opt" data-q="' + q.no + '" data-pick="' + letter + '">' + esc(op) + '</button>';
      }).join('');
      return '<article class="drill-card" data-drill-cat="' + esc(q.type) + '" data-q-card="' + q.no + '">'
        + '<div class="drill-top"><span class="drill-no">Q' + q.no + ' · ' + esc(q.type) + '</span><span class="drill-status" id="drill-st-' + q.no + '">尚未作答</span></div>'
        + '<p class="drill-stem">' + esc(q.stem) + '</p>'
        + '<div class="drill-opts">' + opts + '</div>'
        + '<details class="drill-exp" id="drill-exp-' + q.no + '"><summary>展開考點鎖定與逐選項詳解（正解：' + esc(q.ans) + '）</summary>'
        + '<div class="drill-exp-body"><div><strong>考點鎖定：</strong>' + esc(q.focus) + '</div>'
        + '<div><strong>逐選項詳解：</strong>' + esc(q.explain) + '</div>'
        + '<div class="links" style="margin-top:6px">直連百科：' + q.chips.map(chipHtml).join(' ') + '</div></div></details>'
        + '</article>';
    }).join('');

    box.innerHTML = '<div class="filter-panel" role="region" aria-label="20 題母題篩選與計分">'
      + '<div class="filter-row">' + tabs + '</div>'
      + '<div class="filter-row"><span class="filter-count" id="drill-score" aria-live="polite">作答進度：0 / ' + list.length + ' 題｜答對 0 題</span>'
      + '<button type="button" class="reset-btn" id="drill-reset-btn">重設作答</button></div></div>'
      + '<div class="drill-grid" id="drill-grid">' + cards + '</div>';

    var ansMap = {};
    list.forEach(function (q) { ansMap[q.no] = q.ans; });
    var userPicks = {};

    function updateScore() {
      var done = Object.keys(userPicks).length;
      var ok = 0;
      Object.keys(userPicks).forEach(function (k) {
        if (userPicks[k] === ansMap[k]) ok += 1;
      });
      var sc = document.getElementById('drill-score');
      if (sc) sc.textContent = '作答進度：' + done + ' / ' + list.length + ' 題｜答對 ' + ok + ' 題';
    }

    box.addEventListener('click', function (e) {
      var tb = e.target.closest('[data-drill-type]');
      if (tb) {
        var tp = tb.getAttribute('data-drill-type');
        Array.prototype.forEach.call(box.querySelectorAll('[data-drill-type]'), function (b) {
          b.classList.toggle('is-active', b === tb);
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-drill-cat]'), function (c) {
          c.classList.toggle('is-hidden', tp !== '全部' && c.getAttribute('data-drill-cat') !== tp);
        });
        return;
      }
      var opBtn = e.target.closest('[data-pick]');
      if (opBtn) {
        var qNo = opBtn.getAttribute('data-q');
        var pick = opBtn.getAttribute('data-pick');
        var right = ansMap[qNo];
        userPicks[qNo] = pick;
        var card = box.querySelector('[data-q-card="' + qNo + '"]');
        if (card) {
          Array.prototype.forEach.call(card.querySelectorAll('.drill-opt'), function (b) {
            var L = b.getAttribute('data-pick');
            b.classList.remove('is-right', 'is-wrong');
            if (L === right) b.classList.add('is-right');
            else if (L === pick) b.classList.add('is-wrong');
          });
        }
        var st = document.getElementById('drill-st-' + qNo);
        if (st) {
          st.textContent = pick === right ? '✓ 答對' : '✕ 答錯（正解 ' + right + '）';
          st.className = 'drill-status ' + (pick === right ? 'ok' : 'bad');
        }
        var exp = document.getElementById('drill-exp-' + qNo);
        if (exp) exp.open = true;
        updateScore();
        return;
      }
      if (e.target.id === 'drill-reset-btn') {
        userPicks = {};
        Array.prototype.forEach.call(box.querySelectorAll('.drill-opt'), function (b) {
          b.classList.remove('is-right', 'is-wrong');
        });
        Array.prototype.forEach.call(box.querySelectorAll('.drill-status'), function (s) {
          s.textContent = '尚未作答';
          s.className = 'drill-status';
        });
        Array.prototype.forEach.call(box.querySelectorAll('.drill-exp'), function (d) { d.open = false; });
        updateScore();
      }
    });
  }

  renderCramGrammar();
  renderCramCollocations();
  renderCramWriting();
  renderCramDrills();
})();
