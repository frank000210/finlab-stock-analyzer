/* 電信系統 200 萬行 AI 架構重構實戰引擎 */
(function () {
  var STORAGE_KEY = 'telco_refactor_done_v1';
  var layoutEl = document.getElementById('layout');
  var menuEl = document.getElementById('menu');
  var contentEl = document.getElementById('content');
  var progressTextEl = document.getElementById('progress-text');
  var progressFillEl = document.getElementById('progress-fill');
  var menuToggleEl = document.getElementById('menu-toggle');
  var collapseBtn = document.getElementById('side-collapse');
  var expandBtn = document.getElementById('side-expand');
  var courseData = null;

  function loadDoneMap() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; }
    catch (_) { return {}; }
  }
  function saveDoneMap(map) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch (_) {}
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function getLessonIdFromHash() {
    var h = (location.hash || '').replace(/^#/, '');
    var n = parseInt(h.replace(/^L/i, ''), 10);
    if (n >= 1 && n <= 12) return n;
    return 1;
  }
  function updateProgressUI(doneMap) {
    var total = courseData ? courseData.lessons.length : 12;
    var count = 0;
    if (courseData) {
      courseData.lessons.forEach(function (l) { if (doneMap[String(l.id)]) count++; });
    }
    progressTextEl.textContent = count + ' / ' + total + ' 堂';
    progressFillEl.style.width = Math.round((count / total) * 100) + '%';
  }
  function renderSidebar(activeId) {
    var doneMap = loadDoneMap();
    updateProgressUI(doneMap);
    var stages = courseData.stages || [];
    var html = '';
    stages.forEach(function (st) {
      var list = courseData.lessons.filter(function (l) { return l.stage === st.id; });
      var hasActive = list.some(function (l) { return l.id === activeId; });
      html += '<details class="group"' + (hasActive || st.id === 1 ? ' open' : '') + '>';
      html += '<summary>' + esc(st.title) + '</summary><ul>';
      list.forEach(function (l) {
        var cur = l.id === activeId ? ' aria-current="page"' : '';
        var mark = doneMap[String(l.id)] ? '<span class="done-mark" title="已完成">✓</span>' : '';
        html += '<li><a href="#L' + l.id + '"' + cur + ' data-id="' + l.id + '">'
          + '<span class="no">' + String(l.id).padStart(2, '0') + '</span>'
          + '<span>' + esc(l.shortTitle) + '</span>' + mark + '</a></li>';
      });
      html += '</ul></details>';
    });
    menuEl.innerHTML = html;
  }

  function wireInteractiveFeatures(lesson) {
    document.getElementById('btn-toggle-done').addEventListener('click', function () {
      var m = loadDoneMap();
      var key = String(lesson.id);
      if (m[key]) delete m[key]; else m[key] = true;
      saveDoneMap(m);
      renderSidebar(lesson.id);
      renderLesson(lesson.id);
    });

    contentEl.querySelectorAll('pre').forEach(function (pre) {
      if (pre.parentElement && pre.parentElement.classList.contains('code-wrap')) return;
      var wrap = document.createElement('div');
      wrap.className = 'code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.textContent = '複製';
      btn.addEventListener('click', function () {
        var txt = pre.innerText || pre.textContent || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () {
            btn.textContent = '✓ 已複製';
            btn.classList.add('copied');
            setTimeout(function () { btn.textContent = '複製'; btn.classList.remove('copied'); }, 1500);
          });
        }
      });
      wrap.appendChild(btn);
    });

    contentEl.querySelectorAll('.trace-sim').forEach(function (sim) {
      var tabs = sim.querySelectorAll('.trace-tab');
      var panels = sim.querySelectorAll('.trace-panel');
      tabs.forEach(function (tab, idx) {
        tab.addEventListener('click', function () {
          tabs.forEach(function (t) { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
          panels.forEach(function (p) { p.classList.remove('active'); });
          tab.classList.add('active');
          tab.setAttribute('aria-selected', 'true');
          if (panels[idx]) panels[idx].classList.add('active');
        });
      });
    });
  }

  function renderLesson(id) {
    var lessons = courseData.lessons;
    var lesson = lessons.find(function (l) { return l.id === id; }) || lessons[0];
    var stageObj = (courseData.stages || []).find(function (s) { return s.id === lesson.stage; });
    var doneMap = loadDoneMap();
    var isDone = !!doneMap[String(lesson.id)];
    var idx = lessons.indexOf(lesson);
    var prev = idx > 0 ? lessons[idx - 1] : null;
    var next = idx < lessons.length - 1 ? lessons[idx + 1] : null;
    var padId = String(lesson.id).padStart(2, '0');

    var pagerHtml = '<nav class="pager" aria-label="課程上下頁">'
      + (prev ? '<a href="#L' + prev.id + '"><small>← 上一課</small>' + String(prev.id).padStart(2, '0') + '. ' + esc(prev.shortTitle) + '</a>' : '<span></span>')
      + (next ? '<a href="#L' + next.id + '" style="text-align:right"><small>下一課 →</small>' + String(next.id).padStart(2, '0') + '. ' + esc(next.shortTitle) + '</a>' : '<span></span>')
      + '</nav>';

    fetch('/telco-refactor/lessons/' + padId + '.html')
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (richHtml) {
        if (richHtml) {
          contentEl.innerHTML = ''
            + '<header class="lesson-head">'
            + '  <span class="stage-tag">' + esc(stageObj ? stageObj.title : '') + ' · 第 ' + padId + ' 課（精製完整版）</span>'
            + '  <h2 class="lesson-title">' + esc(lesson.title) + '</h2>'
            + '  <div class="orig-title">案例主線：' + esc(lesson.caseFocus) + ' ｜ SDLC 產出：' + esc(lesson.sdlcArtifact) + '</div>'
            + '</header>'
            + '<div class="ai-toolbar">'
            + '  <div class="ai-jumps">'
            + '    <a href="#sec-digest">📌 重點整理</a>'
            + '    <a href="#sec-original">📖 觀念與 5G 案例</a>'
            + '    <a href="#sec-code">💻 Copilot 實作練習</a>'
            + '    <a href="#sec-extra">🧑‍⚖️ 專家審核與自檢</a>'
            + '  </div>'
            + '  <div class="ai-actions">'
            + '    <button type="button" class="btn-done' + (isDone ? ' is-done' : '') + '" id="btn-toggle-done">'
            + (isDone ? '✓ 已完成本課' : '標記本課完成') + '</button>'
            + '  </div>'
            + '</div>'
            + richHtml + pagerHtml;
        } else {
          contentEl.innerHTML = ''
            + '<header class="lesson-head">'
            + '  <span class="stage-tag">' + esc(stageObj ? stageObj.title : '') + ' · 第 ' + padId + ' 課（規劃大綱，待第 1 課審核定稿後展開）</span>'
            + '  <h2 class="lesson-title">' + esc(lesson.title) + '</h2>'
            + '  <div class="orig-title">案例主線：' + esc(lesson.caseFocus) + ' ｜ SDLC 產出：' + esc(lesson.sdlcArtifact) + '</div>'
            + '</header>'
            + '<div class="ai-toolbar">'
            + '  <div class="ai-jumps"><a href="#sec-preview">📌 本課規劃摘要</a></div>'
            + '  <div class="ai-actions">'
            + '    <button type="button" class="btn-done' + (isDone ? ' is-done' : '') + '" id="btn-toggle-done">'
            + (isDone ? '✓ 已完成本課' : '標記本課完成') + '</button>'
            + '  </div>'
            + '</div>'
            + '<section class="sec" id="sec-preview"><h3>💡 本課規劃重點（等待第 1 課 Review 通過後展開詳細教材）</h3>'
            + '<div class="one-liner">' + esc(lesson.summary) + '</div>'
            + '<div class="sme-box" style="margin-top:16px"><h4>🧑‍⚖️ 預計領域專家審核重點</h4><p style="margin:0">' + esc(lesson.smeGate) + '</p></div>'
            + '</section>' + pagerHtml;
        }
        wireInteractiveFeatures(lesson);
        renderSidebar(lesson.id);
        document.title = '第 ' + padId + ' 課：' + lesson.shortTitle + ' — 電信系統 AI 重構實戰';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
  }

  menuToggleEl.addEventListener('click', function () {
    var open = menuEl.classList.toggle('open');
    menuToggleEl.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  if (collapseBtn) collapseBtn.addEventListener('click', function () { layoutEl.classList.add('collapsed'); });
  if (expandBtn) expandBtn.addEventListener('click', function () { layoutEl.classList.remove('collapsed'); });
  window.addEventListener('hashchange', function () {
    if (!courseData) return;
    if (/^L\d+$/i.test((location.hash || '').replace(/^#/, ''))) {
      renderLesson(getLessonIdFromHash());
      menuEl.classList.remove('open');
    }
  });

  fetch('/telco-refactor/lessons.json')
    .then(function (r) { return r.json(); })
    .then(function (data) { courseData = data; renderLesson(getLessonIdFromHash()); })
    .catch(function (err) { contentEl.innerHTML = '<p class="muted">課程資料載入失敗：' + esc(err.message) + '</p>'; });
})();
