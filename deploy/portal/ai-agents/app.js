/* AI Agent 18 堂課筆記互動引擎（純靜態 JSON 驅動） */
(function () {
  var STORAGE_KEY = 'ai_agents_done_lessons_v1';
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
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getLessonIdFromHash() {
    var h = (location.hash || '').replace(/^#/, '');
    var n = parseInt(h.replace(/^L/i, ''), 10);
    if (n >= 1 && n <= 18) return n;
    return 1;
  }

  function updateProgressUI(doneMap) {
    var total = courseData ? courseData.lessons.length : 18;
    var count = 0;
    if (courseData) {
      courseData.lessons.forEach(function (l) {
        if (doneMap[String(l.id)]) count++;
      });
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
          + '<span>' + esc(l.shortTitle) + '</span>'
          + mark + '</a></li>';
      });
      html += '</ul></details>';
    });
    menuEl.innerHTML = html;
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

    var flowHtml = (lesson.flow || []).map(function (step, i) {
      var arrow = i < lesson.flow.length - 1 ? '<div class="flow-arrow" aria-hidden="true">→</div>' : '';
      return '<div class="flow-step">'
        + '<span class="step-no">步驟 ' + (i + 1) + '</span>'
        + '<div class="step-title">' + esc(step.title) + '</div>'
        + '<div class="step-desc">' + esc(step.desc) + '</div>'
        + '</div>' + arrow;
    }).join('');

    var tipsHtml = (lesson.tips || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    var pitfallsHtml = (lesson.pitfalls || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    var quizHtml = (lesson.quiz || []).map(function (q, i) {
      return '<details class="quiz-item"><summary>Q' + (i + 1) + '. ' + esc(q.q) + '</summary>'
        + '<div class="quiz-ans">' + esc(q.a) + '</div></details>';
    }).join('');

    var pagerHtml = '<nav class="pager" aria-label="課程上下頁">'
      + (prev ? '<a href="#L' + prev.id + '"><small>← 上一課</small>' + String(prev.id).padStart(2, '0') + '. ' + esc(prev.shortTitle) + '</a>' : '<span></span>')
      + (next ? '<a href="#L' + next.id + '" style="text-align:right"><small>下一課 →</small>' + String(next.id).padStart(2, '0') + '. ' + esc(next.shortTitle) + '</a>' : '<span></span>')
      + '</nav>';

    var padId = String(lesson.id).padStart(2, '0');
    fetch('/ai-agents/lessons/' + padId + '.html')
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (richHtml) {
        if (richHtml) {
          contentEl.innerHTML = ''
            + '<header class="lesson-head">'
            + '  <span class="stage-tag">' + esc(stageObj ? stageObj.title : '') + ' · 第 ' + padId + ' 課（完整精譯＋整理補充版）</span>'
            + '  <h2 class="lesson-title">' + esc(lesson.title) + '</h2>'
            + '  <div class="orig-title">原課程對照：' + esc(lesson.origTitle) + '</div>'
            + '</header>'
            + '<div class="ai-toolbar">'
            + '  <div class="ai-jumps">'
            + '    <a href="#sec-digest">📌 重點整理</a>'
            + '    <a href="#sec-original">📖 原課程繁中全文</a>'
            + '    <a href="#sec-code">💻 程式碼對照</a>'
            + '    <a href="#sec-extra">📚 補充與自檢</a>'
            + '  </div>'
            + '  <div class="ai-actions">'
            + '    <button type="button" class="btn-done' + (isDone ? ' is-done' : '') + '" id="btn-toggle-done">'
            + (isDone ? '✓ 已完成本課' : '標記本課完成') + '</button>'
            + '  </div>'
            + '</div>'
            + richHtml
            + pagerHtml;
        } else {
          contentEl.innerHTML = ''
            + '<header class="lesson-head">'
            + '  <span class="stage-tag">' + esc(stageObj ? stageObj.title : '') + ' · 第 ' + padId + ' 課</span>'
            + '  <h2 class="lesson-title">' + esc(lesson.title) + '</h2>'
            + '  <div class="orig-title">原課程對照：' + esc(lesson.origTitle) + '</div>'
            + '</header>'
            + '<div class="ai-toolbar">'
            + '  <div class="ai-jumps">'
            + '    <a href="#sec-one">一句話</a>'
            + '    <a href="#sec-analogy">生活類比</a>'
            + '    <a href="#sec-flow">運作圖解</a>'
            + '    <a href="#sec-tips">重點與地雷</a>'
            + '    <a href="#sec-quiz">隨堂自檢</a>'
            + '  </div>'
            + '  <div class="ai-actions">'
            + '    <button type="button" class="btn-done' + (isDone ? ' is-done' : '') + '" id="btn-toggle-done">'
            + (isDone ? '✓ 已完成本課' : '標記本課完成') + '</button>'
            + '  </div>'
            + '</div>'
            + '<section class="sec" id="sec-one"><h3>💡 一句話搞懂這堂課</h3><div class="one-liner">' + esc(lesson.oneLiner) + '</div></section>'
            + '<section class="sec" id="sec-analogy"><h3>🍱 生活化類比</h3><div class="analogy-card">' + esc(lesson.analogy) + '</div></section>'
            + '<section class="sec" id="sec-flow"><h3>🗺️ 核心運作圖解</h3><div class="flow-grid">' + flowHtml + '</div></section>'
            + '<section class="sec" id="sec-tips"><h3>🛠️ 實作重點與常見地雷</h3>'
            + '  <div class="two-col">'
            + '    <div class="panel ok"><h4>✅ 什麼時候該用／實作重點</h4><ul>' + tipsHtml + '</ul></div>'
            + '    <div class="panel warn"><h4>⚠️ 常見地雷與避坑指南</h4><ul>' + pitfallsHtml + '</ul></div>'
            + '  </div>'
            + '</section>'
            + '<section class="sec" id="sec-quiz"><h3>📝 隨堂自檢（3 題）</h3>' + quizHtml + '</section>'
            + pagerHtml;
        }

        document.getElementById('btn-toggle-done').addEventListener('click', function () {
          var m = loadDoneMap();
          var key = String(lesson.id);
          if (m[key]) delete m[key]; else m[key] = true;
          saveDoneMap(m);
          renderSidebar(lesson.id);
          renderLesson(lesson.id);
        });

        // 為所有獨立或對照程式碼區塊加上「複製」按鈕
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
            var codeText = pre.innerText || pre.textContent || '';
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(codeText).then(function () {
                btn.textContent = '✓ 已複製';
                btn.classList.add('copied');
                setTimeout(function () { btn.textContent = '複製'; btn.classList.remove('copied'); }, 1500);
              });
            }
          });
          wrap.appendChild(btn);
        });

        // 互動式執行軌跡模擬器分頁切換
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

        renderSidebar(lesson.id);
        document.title = '第 ' + padId + ' 課：' + lesson.shortTitle + ' — AI Agent 18 堂課筆記';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
  }

  menuToggleEl.addEventListener('click', function () {
    var open = menuEl.classList.toggle('open');
    menuToggleEl.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  if (collapseBtn) {
    collapseBtn.addEventListener('click', function () { layoutEl.classList.add('collapsed'); });
  }
  if (expandBtn) {
    expandBtn.addEventListener('click', function () { layoutEl.classList.remove('collapsed'); });
  }

  window.addEventListener('hashchange', function () {
    if (!courseData) return;
    var h = (location.hash || '').replace(/^#/, '');
    if (/^L\d+$/i.test(h)) {
      renderLesson(getLessonIdFromHash());
      menuEl.classList.remove('open');
    }
  });

  fetch('/ai-agents/lessons.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      courseData = data;
      renderLesson(getLessonIdFromHash());
    })
    .catch(function (err) {
      contentEl.innerHTML = '<p class="muted">課程資料載入失敗：' + esc(err.message) + '</p>';
    });
})();
