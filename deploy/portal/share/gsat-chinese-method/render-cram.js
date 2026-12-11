(function () {
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var TYPE_META = { C: 'def', V: 'axm', R: 'thm', S: 'lem', W: 'cor' };
  function chipHtml(id) {
    var cls = TYPE_META[id.charAt(0)] || 'def';
    return '<a class="chip ' + cls + '" href="#item-' + id + '" data-jump="' + id + '">' + id + '</a>';
  }

  function renderCramClassics() {
    var box = document.getElementById('sec-cram-classics');
    if (!box) return;
    var list = [].concat(window.GSAT_ZH_CRAM_CLASSICS_1 || [], window.GSAT_ZH_CRAM_CLASSICS_2 || []);
    var cards = list.map(function (c) {
      var quotesHtml = c.quotes.map(function (q, i) {
        return '<div class="cram-quote">'
          + '<div class="cq-orig"><strong>名句 ' + (i + 1) + '：</strong>「' + esc(q.orig) + '」</div>'
          + '<div class="cq-trans"><strong>白話對譯：</strong>' + esc(q.trans) + '</div>'
          + '<div class="cq-point"><strong>補習班考點：</strong>' + esc(q.point) + '</div>'
          + '</div>';
      }).join('');
      return '<details class="cram-classic-card" data-era="' + esc(c.era) + '">'
        + '<summary><span class="cc-no">#' + c.no + '</span><span class="cc-title">' + esc(c.title) + '</span>'
        + '<span class="cc-author">' + esc(c.author) + '</span><span class="cc-era">' + esc(c.era) + '</span></summary>'
        + '<div class="cc-body">'
        + '<div class="cc-block"><strong>① 作者與時代背景：</strong>' + esc(c.bg) + '</div>'
        + '<div class="cc-block"><strong>② 寫作動機與段旨結構（起承轉合）：</strong>' + esc(c.structure) + '</div>'
        + '<div class="cc-block"><strong>③ 必考原文名句＋白話對譯＋考點拆解：</strong><div class="cq-list">' + quotesHtml + '</div></div>'
        + '<div class="cc-block"><strong>④ 必考字義／詞類活用／修辭：</strong>' + esc(c.lexicon) + '</div>'
        + '<div class="cc-block cc-compare"><strong>⑤ ' + esc(c.compare) + '</strong></div>'
        + '<div class="links">直連百科骨架：' + c.chips.map(chipHtml).join(' ') + '</div>'
        + '</div></details>';
    }).join('');

    box.innerHTML = '<div class="cram-toolbar">'
      + '<div class="filter-row">'
      + '<span class="filter-label">時代篩選：</span>'
      + '<button type="button" class="fbtn is-active" data-cram-era="all">全部 15 篇</button>'
      + '<button type="button" class="fbtn" data-cram-era="先秦兩漢">先秦兩漢 (5)</button>'
      + '<button type="button" class="fbtn" data-cram-era="魏晉唐宋">魏晉唐宋 (4)</button>'
      + '<button type="button" class="fbtn" data-cram-era="明清台灣">明清台灣 (6)</button>'
      + '<button type="button" class="fbtn" id="cram-expand-all">全部展開／收合</button>'
      + '</div></div>'
      + '<div class="cram-classics-list" id="cram-classics-list">' + cards + '</div>';
  }

  function renderCramLexicon() {
    var box = document.getElementById('sec-cram-lexicon');
    if (!box) return;
    var words40 = window.GSAT_ZH_CRAM_WORDS_40 || [];
    var func18 = (window.GSAT_ZH_PART3 && window.GSAT_ZH_PART3.funcWords18) || [];
    var cultures = window.GSAT_ZH_CRAM_CULTURE || [];

    var wordCards = words40.map(function (w, i) {
      return '<div class="lex-card" data-lex-kind="solid" data-lex-search="' + esc(w.w + ' ' + w.defs + ' ' + w.trap).toLowerCase() + '">'
        + '<div class="lex-head"><span class="lex-char">' + esc(w.w) + '</span><span class="lex-badge">實詞 #' + (i + 1) + '</span></div>'
        + '<div class="lex-defs">' + esc(w.defs) + '</div>'
        + '<div class="lex-trap"><strong>陷阱提醒：</strong>' + esc(w.trap) + '</div></div>';
    }).join('');

    var funcCards = func18.map(function (f, i) {
      return '<div class="lex-card is-func" data-lex-kind="func" data-lex-search="' + esc(f.w + ' ' + f.uses + ' ' + f.ex).toLowerCase() + '">'
        + '<div class="lex-head"><span class="lex-char">' + esc(f.w) + '</span><span class="lex-badge func">虛詞 #' + (i + 1) + '</span></div>'
        + '<div class="lex-defs"><strong>核心用法：</strong>' + esc(f.uses) + '</div>'
        + '<div class="lex-trap"><strong>古文例句：</strong>' + esc(f.ex) + '</div></div>';
    }).join('');

    var cultureTabs = cultures.map(function (t, idx) {
      return '<button type="button" class="fbtn' + (idx === 0 ? ' is-active' : '') + '" data-culture-tab="' + esc(t.id) + '">' + esc(t.title) + '</button>';
    }).join('');

    var culturePanels = cultures.map(function (t, idx) {
      var ths = t.headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('');
      var trs = t.rows.map(function (r) {
        return '<tr>' + r.map(function (cell, ci) { return ci === 0 ? '<td><strong>' + esc(cell) + '</strong></td>' : '<td>' + esc(cell) + '</td>'; }).join('') + '</tr>';
      }).join('');
      return '<div class="culture-panel' + (idx === 0 ? '' : ' is-hidden') + '" data-culture-panel="' + esc(t.id) + '">'
        + '<div class="tablewrap"><table><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table></div></div>';
    }).join('');

    box.innerHTML = '<div class="cram-toolbar">'
      + '<div class="filter-row">'
      + '<span class="filter-label">詞庫篩選：</span>'
      + '<button type="button" class="fbtn is-active" data-lex-filter="all">全部 58 字（40 實詞＋18 虛詞）</button>'
      + '<button type="button" class="fbtn" data-lex-filter="solid">高頻實詞 (40)</button>'
      + '<button type="button" class="fbtn" data-lex-filter="func">高頻虛詞 (18)</button>'
      + '<input type="search" id="lex-search-input" class="lex-search" placeholder="即時搜尋字詞、義項或篇名（如：謝、赤壁、被動）">'
      + '<span class="filter-count" id="lex-count">顯示 58 / 58 字</span>'
      + '</div></div>'
      + '<div class="lex-grid" id="lex-grid">' + wordCards + funcCards + '</div>'
      + '<h4 class="cram-subhead">補習班必背：文化常識五大表（點擊切換）</h4>'
      + '<div class="filter-row culture-tabs">' + cultureTabs + '</div>'
      + '<div id="culture-panels">' + culturePanels + '</div>';
  }

  function renderCramWriting() {
    var box = document.getElementById('sec-cram-writing');
    var d = window.GSAT_ZH_CRAM_WRITING;
    if (!box || !d) return;

    function buildEssay(essay, isRational) {
      var paras = essay.paragraphs.map(function (p) {
        return '<div class="essay-para">'
          + '<div class="ep-badge">' + esc(p.badge) + '</div>'
          + '<p class="ep-text">' + esc(p.text) + '</p>'
          + '<div class="ep-score">' + esc(p.scorePoint) + '</div></div>';
      }).join('');
      var topExtra = isRational
        ? '<div class="essay-meta"><strong>題幹雙資料：</strong>' + esc(essay.source) + '</div>'
          + '<div class="essay-q1"><strong>' + esc(essay.q1Title) + '</strong>'
          + '<p class="ep-text">' + esc(essay.q1Model) + '</p>'
          + '<div class="ep-score">' + esc(essay.q1Note) + '</div></div>'
          + '<p class="essay-q2-title"><strong>' + esc(essay.q2Title) + '</strong></p>'
        : '<div class="essay-meta">' + esc(essay.prompt) + '</div>';
      return '<div class="essay-box' + (isRational ? '' : ' is-emo') + '">'
        + '<h4 class="essay-title">' + esc(essay.title) + '</h4>' + topExtra + paras + '</div>';
    }

    function buildFormulaGroup(title, list) {
      return '<h4 class="cram-subhead">' + esc(title) + '</h4><div class="tpl-grid">' + list.map(function (f) {
        return '<div class="tpl-card"><div class="tpl-top"><span class="tpl-tag">' + esc(f.tag) + '</span>'
          + '<button type="button" class="copy-btn" data-copy="' + esc(f.text) + '">複製句型</button></div>'
          + '<p class="tpl-main">' + esc(f.text) + '</p></div>';
      }).join('') + '</div>';
    }

    box.innerHTML = '<div class="essay-stack">'
      + buildEssay(d.rational, true)
      + buildEssay(d.emotional, false) + '</div>'
      + buildFormulaGroup('考場萬用開頭 6 式（知性 3 式＋情意 3 式，一鍵複製）', d.formulas.openings6)
      + buildFormulaGroup('考場萬用轉折銜接 8 式（讓步／升維／視角翻轉）', d.formulas.transitions8)
      + buildFormulaGroup('考場萬用結尾昇華 6 式（金句歸位／意象回扣）', d.formulas.endings6);
  }

  function renderCramDrills() {
    var box = document.getElementById('sec-cram-drills');
    var list = window.GSAT_ZH_CRAM_DRILLS || [];
    if (!box || !list.length) return;

    var cards = list.map(function (q) {
      var opts = q.options.map(function (o) {
        var letter = o.charAt(0);
        return '<button type="button" class="drill-opt" data-drill-no="' + q.no + '" data-opt="' + letter + '">' + esc(o) + '</button>';
      }).join('');
      return '<article class="drill-card" data-drill-cat="' + esc(q.cat) + '" data-ans="' + esc(q.ans) + '">'
        + '<div class="drill-head"><span class="guess-badge">母題 #' + q.no + ' · ' + esc(q.cat) + '</span><span class="drill-title">' + esc(q.title) + '</span></div>'
        + '<p class="drill-stem">' + esc(q.stem) + '</p>'
        + '<div class="drill-opts">' + opts + '</div>'
        + '<div class="drill-feedback" id="drill-fb-' + q.no + '"></div>'
        + '<details class="drill-explain"><summary>查看破題第一眼＋逐選項刪去法詳解（正解：' + esc(q.ans) + '）</summary>'
        + '<div class="de-body"><div><strong>破題第一眼：</strong>' + esc(q.firstEye) + '</div>'
        + '<div><strong>逐選項解析：</strong>' + esc(q.explain) + '</div>'
        + '<div class="links">直連百科晶片：' + q.chips.map(chipHtml).join(' ') + '</div></div></details>'
        + '</article>';
    }).join('');

    box.innerHTML = '<div class="cram-toolbar"><div class="filter-row">'
      + '<span class="filter-label">題型篩選：</span>'
      + '<button type="button" class="fbtn is-active" data-drill-filter="all">全部 20 題</button>'
      + '<button type="button" class="fbtn" data-drill-filter="字音字形">字音字形 (3)</button>'
      + '<button type="button" class="fbtn" data-drill-filter="詞語成語">詞語成語 (3)</button>'
      + '<button type="button" class="fbtn" data-drill-filter="文意判讀">文意判讀 (3)</button>'
      + '<button type="button" class="fbtn" data-drill-filter="15篇古文比較">15篇古文比較 (4)</button>'
      + '<button type="button" class="fbtn" data-drill-filter="文白對讀">文白對讀 (4)</button>'
      + '<button type="button" class="fbtn" data-drill-filter="國綜圖表混合題">圖表混合題 (3)</button>'
      + '<span class="filter-count" id="drill-score">即時自測：已作答 0 / 20（答對 0 題）</span>'
      + '</div></div>'
      + '<div class="drills-grid" id="drills-grid">' + cards + '</div>';
  }

  function wireCramEvents() {
    var lexKind = 'all', lexQuery = '';
    function filterLex() {
      var cards = document.querySelectorAll('#lex-grid .lex-card');
      var shown = 0;
      Array.prototype.forEach.call(cards, function (c) {
        var okKind = (lexKind === 'all' || c.getAttribute('data-lex-kind') === lexKind);
        var okQ = (!lexQuery || (c.getAttribute('data-lex-search') || '').indexOf(lexQuery) !== -1);
        c.classList.toggle('is-hidden', !(okKind && okQ));
        if (okKind && okQ) shown += 1;
      });
      var cnt = document.getElementById('lex-count');
      if (cnt) cnt.textContent = '顯示 ' + shown + ' / ' + cards.length + ' 字';
    }

    var searchEl = document.getElementById('lex-search-input');
    if (searchEl) searchEl.addEventListener('input', function () { lexQuery = searchEl.value.trim().toLowerCase(); filterLex(); });

    var expandAllState = false;
    var answered = {};
    document.addEventListener('click', function (e) {
      var eraBtn = e.target.closest('[data-cram-era]');
      if (eraBtn) {
        var era = eraBtn.getAttribute('data-cram-era');
        Array.prototype.forEach.call(document.querySelectorAll('[data-cram-era]'), function (b) { b.classList.toggle('is-active', b === eraBtn); });
        Array.prototype.forEach.call(document.querySelectorAll('#cram-classics-list .cram-classic-card'), function (el) {
          el.classList.toggle('is-hidden', era !== 'all' && el.getAttribute('data-era') !== era);
        });
        return;
      }
      if (e.target.closest('#cram-expand-all')) {
        expandAllState = !expandAllState;
        Array.prototype.forEach.call(document.querySelectorAll('#cram-classics-list .cram-classic-card'), function (el) { el.open = expandAllState; });
        return;
      }
      var lf = e.target.closest('[data-lex-filter]');
      if (lf) {
        lexKind = lf.getAttribute('data-lex-filter');
        Array.prototype.forEach.call(document.querySelectorAll('[data-lex-filter]'), function (b) { b.classList.toggle('is-active', b === lf); });
        filterLex(); return;
      }
      var ct = e.target.closest('[data-culture-tab]');
      if (ct) {
        var tid = ct.getAttribute('data-culture-tab');
        Array.prototype.forEach.call(document.querySelectorAll('[data-culture-tab]'), function (b) { b.classList.toggle('is-active', b === ct); });
        Array.prototype.forEach.call(document.querySelectorAll('[data-culture-panel]'), function (p) { p.classList.toggle('is-hidden', p.getAttribute('data-culture-panel') !== tid); });
        return;
      }
      var df = e.target.closest('[data-drill-filter]');
      if (df) {
        var cat = df.getAttribute('data-drill-filter');
        Array.prototype.forEach.call(document.querySelectorAll('[data-drill-filter]'), function (b) { b.classList.toggle('is-active', b === df); });
        Array.prototype.forEach.call(document.querySelectorAll('#drills-grid .drill-card'), function (c) {
          c.classList.toggle('is-hidden', cat !== 'all' && c.getAttribute('data-drill-cat') !== cat);
        });
        return;
      }
      var opt = e.target.closest('.drill-opt');
      if (opt) {
        var card = opt.closest('.drill-card');
        var no = opt.getAttribute('data-drill-no');
        var pick = opt.getAttribute('data-opt');
        var ans = card.getAttribute('data-ans');
        var ok = (pick === ans);
        answered[no] = ok;
        Array.prototype.forEach.call(card.querySelectorAll('.drill-opt'), function (b) {
          b.classList.remove('is-correct', 'is-wrong');
          if (b === opt) b.classList.add(ok ? 'is-correct' : 'is-wrong');
          if (b.getAttribute('data-opt') === ans) b.classList.add('is-correct');
        });
        var fb = document.getElementById('drill-fb-' + no);
        if (fb) fb.innerHTML = ok ? '<span class="fb-ok">✓ 答對了！可展開下方詳解核對刪去法思維。</span>' : '<span class="fb-no">✗ 選了 ' + pick + '，正解為 ' + ans + '。請展開下方詳解確認陷阱！</span>';
        var totalDone = Object.keys(answered).length;
        var totalRight = Object.keys(answered).filter(function (k) { return answered[k]; }).length;
        var sc = document.getElementById('drill-score');
        if (sc) sc.textContent = '即時自測：已作答 ' + totalDone + ' / 20（答對 ' + totalRight + ' 題）';
      }
    });
  }

  window.GSAT_ZH_INIT_CRAM = function () {
    renderCramClassics();
    renderCramLexicon();
    renderCramWriting();
    renderCramDrills();
    wireCramEvents();
  };
})();
