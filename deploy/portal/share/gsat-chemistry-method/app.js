(function () {
  var ALL = [].concat(window.CHEM_DATA.g1, window.CHEM_DATA.g2, window.CHEM_DATA.g3);
  var BY_ID = {};
  ALL.forEach(function (it) { BY_ID[it.id] = it; });

  function chipHtml(id) {
    var it = BY_ID[id];
    if (!it) return '';
    return '<a class="chip ' + it.cls + '" href="#' + it.id + '">' + it.code + '</a>';
  }

  function renderItem(it, stage) {
    var condRows = it.conds.map(function (c, i) {
      var kw = i === 0 ? 'if' : (c.indexOf('\\text{or}') !== -1 ? 'or' : '&amp;');
      var txt = c.replace(/^\\\(\\text\{(if|or)\}\\\)\s*/, '').replace(/^\\\(\\\&\\\)\s*/, '');
      return '<div class="row"><span class="kw">' + kw + '</span><span class="n c">' + (i + 1) + '</span><span>' + txt + '</span></div>';
    }).join('');
    var thenRows = it.thens.map(function (t, i) {
      var kw = i === 0 ? 'then' : '&amp;';
      var lbl = String.fromCharCode(97 + i);
      return '<div class="row"><span class="kw">' + kw + '</span><span class="n r">' + lbl + '</span><span>' + t + '</span></div>';
    }).join('');
    var uses = it.uses && it.uses.length ? '<div class="links">用到：' + it.uses.map(chipHtml).join(' ') + '</div>' : '';
    var usedBy = it.usedBy && it.usedBy.length ? '<div class="links">被用於：' + it.usedBy.map(chipHtml).join(' ') + '</div>' : '';
    return '<article class="item ' + it.cls + '" id="' + it.id + '" data-stage="' + stage + '" data-type="' + it.cls + '">' +
      '<div class="head"><span class="tag">' + it.tag + '</span><span class="name">' + it.name + '</span><span class="en">' + it.en + '</span></div>' +
      '<div class="stmt"><div class="row pre"><span class="kw">前提</span><span>' + it.pre + '</span></div>' + condRows + thenRows + '</div>' +
      '<p class="remark">' + it.remark + '</p>' +
      '<details><summary>學測實戰例題與常見陷阱</summary><div class="det-body">' + it.detail + '<br><span class="trap-badge">' + it.trap + '</span></div></details>' +
      uses + usedBy + '</article>';
  }

  document.getElementById('list-g1').innerHTML = window.CHEM_DATA.g1.map(function (it) { return renderItem(it, 'g1'); }).join('');
  document.getElementById('list-g2').innerHTML = window.CHEM_DATA.g2.map(function (it) { return renderItem(it, 'g2'); }).join('');
  document.getElementById('list-g3').innerHTML = window.CHEM_DATA.g3.map(function (it) { return renderItem(it, 'g3'); }).join('');

  // 篩選器
  var curStage = 'all', curType = 'all';
  var cards = Array.prototype.slice.call(document.querySelectorAll('#part1 ~ .item-list .item'));
  var statusEl = document.getElementById('filter-status');
  function applyFilter() {
    var shown = 0;
    cards.forEach(function (c) {
      var ok = (curStage === 'all' || c.dataset.stage === curStage) && (curType === 'all' || c.dataset.type === curType);
      c.classList.toggle('is-hidden', !ok);
      if (ok) shown += 1;
    });
    statusEl.textContent = '目前顯示 ' + shown + ' / ' + cards.length + ' 條條目';
  }
  document.getElementById('enc-filters').addEventListener('click', function (e) {
    var btn = e.target.closest('.fbtn');
    if (!btn) return;
    var grp = btn.closest('.filter-group');
    grp.querySelectorAll('.fbtn').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    if (grp.dataset.group === 'stage') curStage = btn.dataset.val;
    else curType = btn.dataset.val;
    applyFilter();
  });

  // 3 張 SVG 心智圖
  var NW = 152, NH = 48;
  document.getElementById('svg-map-containers').innerHTML = window.CHEM_MAPS.map(function (m) {
    var nMap = {};
    m.nodes.forEach(function (n) { nMap[n.id] = n; });
    var edges = m.edges.map(function (e) {
      var a = nMap[e[0]], b = nMap[e[1]];
      if (!a || !b) return '';
      var x1 = a.x + NW / 2, y1 = a.y + NH, x2 = b.x + NW / 2, y2 = b.y;
      if (Math.abs(a.y - b.y) < 10) {
        x1 = a.x < b.x ? a.x + NW : a.x; y1 = a.y + NH / 2;
        x2 = a.x < b.x ? b.x : b.x + NW; y2 = b.y + NH / 2;
        return '<path class="edge" d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" marker-end="url(#arr-' + m.id + ')"/>';
      }
      var my = (y1 + y2) / 2;
      return '<path class="edge" d="M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + my + ' ' + x2 + ' ' + my + ' ' + x2 + ' ' + y2 + '" marker-end="url(#arr-' + m.id + ')"/>';
    }).join('');
    var nodes = m.nodes.map(function (n) {
      return '<a href="#' + n.id + '" class="' + n.cls + '"><rect x="' + n.x + '" y="' + n.y + '" width="' + NW + '" height="' + NH + '" rx="10"/>' +
        '<text class="code" x="' + (n.x + 10) + '" y="' + (n.y + 18) + '">' + n.code + '</text>' +
        '<text class="label" x="' + (n.x + 10) + '" y="' + (n.y + 38) + '">' + n.label + '</text></a>';
    }).join('');
    return '<p class="map-title">' + m.title + '</p><div class="map-shell"><div class="map-hint" aria-hidden="true">← 左右滑動看完整心智圖 →</div>' +
      '<div class="map-frame"><div class="mapwrap" tabindex="0"><svg class="map" viewBox="0 0 ' + m.w + ' ' + m.h + '" role="img" aria-label="' + m.aria + '">' +
      '<defs><marker id="arr-' + m.id + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path class="arrow" d="M0 0L10 5L0 10z"/></marker></defs>' +
      edges + nodes + '</svg></div></div></div>';
  }).join('');

  // 第二部分渲染
  var p2 = window.CHEM_PART2;
  document.getElementById('p2-trend').innerHTML = '<div class="tablewrap"><table><tr><th>測驗單元</th><th>近 10 年頻率</th><th>106–115 走勢</th><th>近年真實考點實例</th></tr>' +
    p2.trends.map(function (t) { return '<tr><td><b>' + t.unit + '</b></td><td>' + t.freq + '</td><td>' + t.years + '</td><td>' + t.focus + '</td></tr>'; }).join('') + '</table></div>';
  document.getElementById('p2-topics').innerHTML = '<div class="topic-grid">' + p2.topics.map(function (t) {
    return '<div class="topic-card"><div class="topic-head"><span class="topic-title">' + t.title + '</span><span class="prob-tag">' + t.prob + '</span></div>' +
      '<p>' + t.desc + '</p><div class="links">對應百科：' + t.links.map(chipHtml).join(' ') + '</div></div>';
  }).join('') + '</div>';
  document.getElementById('p2-mocks').innerHTML = p2.mocks.map(function (m) {
    return '<div class="mock-card"><div class="mock-meta"><span class="tag cor">' + m.no + '</span><span class="tag def">' + m.tag + '</span><span>相關條目：' + m.links.map(chipHtml).join(' ') + '</span></div>' +
      '<p class="mock-q">' + m.q + '</p><details><summary>展開參考解析與得分重點</summary><div class="mock-ans">' + m.ans + '</div></details></div>';
  }).join('');
  document.getElementById('p2-traps').innerHTML = '<div class="tablewrap"><table><tr><th>#</th><th>常見錯誤直覺（陷阱）</th><th>正確化學觀念</th><th>對應百科</th></tr>' +
    p2.traps.map(function (t, i) { return '<tr><td>' + (i + 1) + '</td><td>' + t.trap + '</td><td>' + t.fix + '</td><td>' + chipHtml(t.link) + '</td></tr>'; }).join('') + '</table></div>';

  // 第三部分渲染
  var p3 = window.CHEM_PART3;
  document.getElementById('p3-precip').innerHTML = '<div class="tablewrap"><table><tr><th>離子類別</th><th>溶解與沉澱規則</th><th>口訣與檢驗重點</th></tr>' +
    p3.precip.map(function (c) { return '<tr><td><b>' + c.rule + '</b></td><td>' + c.ions + '</td><td>' + c.note + '</td></tr>'; }).join('') + '</table></div>';
  document.getElementById('p3-colors').innerHTML = '<div class="tablewrap"><table><tr><th>檢驗項目</th><th>特徵顏色／變色範圍</th><th>考場應用提醒</th></tr>' +
    p3.colors.map(function (c) { return '<tr><td><b>' + c.cat + '</b></td><td>' + c.item + '</td><td>' + c.note + '</td></tr>'; }).join('') + '</table></div>';
  document.getElementById('p3-func').innerHTML = '<div class="tablewrap"><table><tr><th>類別</th><th>官能基</th><th>常見代表物</th><th>核心性質與反應</th></tr>' +
    p3.funcs.map(function (f) { return '<tr><td><b>' + f.name + '</b></td><td>' + f.group + '</td><td>' + f.ex + '</td><td>' + f.prop + '</td></tr>'; }).join('') + '</table></div>';
  document.getElementById('p3-pacing').innerHTML = '<div class="tablewrap"><table><tr><th>時間區段</th><th>主要目標</th><th>化學科實戰策略</th></tr>' +
    p3.pacing.map(function (p) { return '<tr><td><b>' + p.phase + '</b></td><td>' + p.target + '</td><td>' + p.tip + '</td></tr>'; }).join('') + '</table></div>';

  // 30 天打勾表（localStorage 記憶）
  var KEY = 'gsat2027.chemistry.sprint30.v1';
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
  var chkRoot = document.getElementById('p3-checklist');
  chkRoot.innerHTML = '<div class="sprint-head"><strong id="sprint-stat">完成進度：0 / 30 天（0%）</strong>' +
    '<button type="button" class="fbtn" id="btn-reset-sprint">重設打勾進度</button></div>' +
    '<div class="progress-track"><div class="progress-fill" id="sprint-fill"></div></div><div class="sprint-grid">' +
    p3.sprint30.map(function (txt, idx) {
      var on = !!saved[idx];
      return '<label class="sprint-item' + (on ? ' is-done' : '') + '"><input type="checkbox" data-idx="' + idx + '"' + (on ? ' checked' : '') + '><span class="sprint-txt">' + txt + '</span></label>';
    }).join('') + '</div>';
  function syncSprint() {
    var boxes = chkRoot.querySelectorAll('input[type="checkbox"]');
    var done = 0;
    boxes.forEach(function (b) {
      var on = b.checked;
      saved[b.dataset.idx] = on;
      b.closest('.sprint-item').classList.toggle('is-done', on);
      if (on) done += 1;
    });
    var pct = Math.round((done / boxes.length) * 100);
    document.getElementById('sprint-stat').textContent = '完成進度：' + done + ' / ' + boxes.length + ' 天（' + pct + '%）';
    document.getElementById('sprint-fill').style.width = pct + '%';
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {}
  }
  chkRoot.addEventListener('change', syncSprint);
  document.getElementById('btn-reset-sprint').addEventListener('click', function () {
    chkRoot.querySelectorAll('input[type="checkbox"]').forEach(function (b) { b.checked = false; });
    syncSprint();
  });
  syncSprint();

  // 複製小抄
  document.getElementById('btn-copy-cheatsheet').addEventListener('click', function () {
    var msg = document.getElementById('copy-msg');
    fetch('./gsat-2027-chemistry-cheatsheet.md').then(function (r) { return r.text(); }).then(function (txt) {
      if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(txt);
    }).then(function () { msg.textContent = '已複製到剪貼簿！'; }).catch(function () { msg.textContent = '請直接點擊左側按鈕下載 .md 檔'; });
  });

  // 回上一處 / 回頂部 / 點擊晶片自動解除篩選
  var backBtn = document.getElementById('btn-back-pos'), returnY = null;
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link) return;
    var id = link.getAttribute('href').slice(1);
    var dest = document.getElementById(id);
    if (!dest) return;
    if (dest.classList.contains('is-hidden')) {
      curStage = 'all'; curType = 'all';
      document.querySelectorAll('#enc-filters .fbtn').forEach(function (b) { b.classList.toggle('active', b.dataset.val === 'all'); });
      applyFilter();
    }
    returnY = window.scrollY;
    if (backBtn) backBtn.hidden = false;
  });
  if (backBtn) backBtn.addEventListener('click', function () {
    if (returnY === null) return;
    var y = returnY; returnY = null; backBtn.hidden = true;
    window.scrollTo({ top: y, behavior: 'smooth' });
  });
  document.getElementById('btn-top').addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  // KaTeX 排版
  function renderMath() {
    if (window.renderMathInElement) {
      window.renderMathInElement(document.body, { delimiters: [{ left: '\\(', right: '\\)', display: false }], throwOnError: false });
    }
  }
  window.addEventListener('load', renderMath);
  if (document.readyState === 'complete') renderMath();
})();
