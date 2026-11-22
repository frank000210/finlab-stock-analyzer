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
  var activeRenderSeq = 0;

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
  function closeMobileMenu() {
    menuEl.classList.remove('open');
    menuToggleEl.setAttribute('aria-expanded', 'false');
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

  function copyWithFeedback(btn, txt) {
    function ok() {
      btn.textContent = '✓ 已複製';
      btn.classList.add('copied');
      setTimeout(function () { btn.textContent = '複製'; btn.classList.remove('copied'); }, 1500);
    }
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = txt;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        ok();
      } catch (_) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(ok, fallback);
    } else {
      fallback();
    }
  }

  function wireInteractiveFeatures(lesson) {
    var doneBtn = document.getElementById('btn-toggle-done');
    if (doneBtn) {
      doneBtn.addEventListener('click', function () {
        var m = loadDoneMap();
        var key = String(lesson.id);
        var nowDone = !m[key];
        if (nowDone) m[key] = true; else delete m[key];
        saveDoneMap(m);
        doneBtn.classList.toggle('is-done', nowDone);
        doneBtn.textContent = nowDone ? '✓ 已完成本課' : '標記本課完成';
        renderSidebar(lesson.id);
      });
    }

    contentEl.querySelectorAll('.ai-jumps a').forEach(function (lnk) {
      lnk.addEventListener('click', function (e) {
        var targetId = (lnk.getAttribute('href') || '').replace(/^#/, '');
        var target = targetId ? document.getElementById(targetId) : null;
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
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
        copyWithFeedback(btn, pre.innerText || pre.textContent || '');
      });
      wrap.appendChild(btn);
    });

    contentEl.querySelectorAll('.trace-sim').forEach(function (sim, simIdx) {
      var tabs = sim.querySelectorAll('.trace-tab');
      var panels = sim.querySelectorAll('.trace-panel');
      function activate(idx) {
        tabs.forEach(function (t, j) {
          var on = j === idx;
          t.classList.toggle('active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
          t.setAttribute('tabindex', on ? '0' : '-1');
        });
        panels.forEach(function (p, j) { p.classList.toggle('active', j === idx); });
      }
      tabs.forEach(function (tab, idx) {
        var tabId = 'trace-t-' + simIdx + '-' + idx;
        var panId = 'trace-p-' + simIdx + '-' + idx;
        tab.id = tab.id || tabId;
        tab.setAttribute('aria-controls', panId);
        if (panels[idx]) {
          panels[idx].id = panels[idx].id || panId;
          panels[idx].setAttribute('role', 'tabpanel');
          panels[idx].setAttribute('aria-labelledby', tab.id);
        }
        tab.addEventListener('click', function () { activate(idx); });
        tab.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            var next = e.key === 'ArrowRight' ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
            activate(next);
            tabs[next].focus();
          }
        });
      });
    });
  }

  function renderLesson(id) {
    var seq = ++activeRenderSeq;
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
        if (seq !== activeRenderSeq) return;
        if (richHtml) {
          contentEl.innerHTML = ''
            + '<header class="lesson-head">'
            + '  <span class="stage-tag">' + esc(stageObj ? stageObj.title : '') + ' · 第 ' + padId + ' 課</span>'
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
            + '  <span class="stage-tag">' + esc(stageObj ? stageObj.title : '') + ' · 第 ' + padId + ' 課（課綱摘要）</span>'
            + '  <h2 class="lesson-title">' + esc(lesson.title) + '</h2>'
            + '  <div class="orig-title">案例主線：' + esc(lesson.caseFocus) + ' ｜ SDLC 產出：' + esc(lesson.sdlcArtifact) + '</div>'
            + '</header>'
            + '<section class="sec" id="sec-preview"><h3>💡 本課重點摘要</h3>'
            + '<div class="one-liner">' + esc(lesson.summary) + '</div>'
            + '<div class="sme-box" style="margin-top:16px"><h4>🧑‍⚖️ 領域專家審核重點</h4><p style="margin:0">' + esc(lesson.smeGate) + '</p></div>'
            + '</section>' + pagerHtml;
        }
        wireInteractiveFeatures(lesson);
        renderSidebar(lesson.id);
        document.title = '第 ' + padId + ' 課：' + lesson.shortTitle + ' — 電信系統 AI 重構實戰';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch(function (err) {
        if (seq !== activeRenderSeq) return;
        contentEl.innerHTML = '<p class="muted">第 ' + padId + ' 課教材載入失敗，請重新整理再試：' + esc(err.message) + '</p>';
      });
  }

  menuToggleEl.addEventListener('click', function () {
    var open = menuEl.classList.toggle('open');
    menuToggleEl.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  menuEl.addEventListener('click', function (e) {
    if (e.target && e.target.closest('a')) closeMobileMenu();
  });
  if (collapseBtn) collapseBtn.addEventListener('click', function () { layoutEl.classList.add('collapsed'); });
  if (expandBtn) expandBtn.addEventListener('click', function () { layoutEl.classList.remove('collapsed'); });
  window.addEventListener('hashchange', function () {
    if (!courseData) return;
    if (/^L\d+$/i.test((location.hash || '').replace(/^#/, ''))) {
      renderLesson(getLessonIdFromHash());
      closeMobileMenu();
    }
  });

  fetch('/telco-refactor/lessons.json')
    .then(function (r) { return r.json(); })
    .then(function (data) { courseData = data; renderLesson(getLessonIdFromHash()); })
    .catch(function (err) { contentEl.innerHTML = '<p class="muted">課程資料載入失敗：' + esc(err.message) + '</p>'; });
})();
