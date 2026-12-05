// 入口頁與知識分享共用的色彩主題選單（和主站同一組 6 個主題）。
// 放在 <head> 內同步載入：先把 data-theme 設好再繪製畫面，不會閃一下預設色。
// 選擇存在 localStorage（入口頁與 /share/ 同一個網域，共用；主站與知識庫是別的網域，各自記）。
(function () {
  var KEY = 'finlab.colorTheme.v1';
  var THEMES = [
    { id: 'notebook', name: '手帳米白', hint: '預設・淺色', sw: ['#FFFDF7', '#2B2B33', '#12706C'] },
    { id: 'dark', name: '夜間深色', hint: '深色', sw: ['#0D1322', '#E8EDF5', '#4FD1C5'] },
    { id: 'solarized', name: 'Solarized', hint: '淺色・低對比', sw: ['#FDF6E3', '#073642', '#146A64'] },
    { id: 'nord', name: 'Nord', hint: '深色・冷灰藍', sw: ['#2E3440', '#ECEFF4', '#9CC7C6'] },
    { id: 'dracula', name: 'Dracula', hint: '深色・紫粉', sw: ['#282A36', '#F8F8F2', '#BD93F9'] },
    { id: 'gruvbox', name: 'Gruvbox', hint: '深色・復古暖棕', sw: ['#282828', '#EBDBB2', '#8EC07C'] }
  ];
  var root = document.documentElement;

  function valid(id) { return THEMES.some(function (t) { return t.id === id; }); }
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* 無痕模式：這次有效就好 */ } }
  function osDefault() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'notebook';
  }
  function current() { var id = read(); return valid(id) ? id : osDefault(); }
  function apply(id) { root.setAttribute('data-theme', id); }
  function meta(id) { return THEMES.filter(function (t) { return t.id === id; })[0]; }

  apply(current());

  var ENTRY_KEY = 'frank.entryOrigin.v1';
  function detectEntryOrigin() {
    var path = window.location.pathname || '/';
    var isPortfolio = path === '/portfolio' || path.indexOf('/portfolio/') === 0;
    var isHome = path === '/' || path === '/index.html';
    try {
      var q = new URLSearchParams(window.location.search).get('from');
      if (q === 'portfolio' || q === 'home' || q === 'linkgoods') {
        sessionStorage.setItem(ENTRY_KEY, q);
        return q;
      }
      if (isPortfolio) {
        sessionStorage.setItem(ENTRY_KEY, 'portfolio');
        return 'portfolio';
      }
      if (isHome) {
        sessionStorage.setItem(ENTRY_KEY, 'home');
        return 'home';
      }
      if (document.referrer) {
        var ref = new URL(document.referrer);
        if (ref.hostname === 'linkgoods.com' || ref.hostname.slice(-14) === '.linkgoods.com') {
          sessionStorage.setItem(ENTRY_KEY, 'linkgoods');
          return 'linkgoods';
        }
        if (ref.origin === window.location.origin) {
          if (ref.pathname === '/portfolio' || ref.pathname.indexOf('/portfolio/') === 0) {
            sessionStorage.setItem(ENTRY_KEY, 'portfolio');
            return 'portfolio';
          }
          if (ref.pathname === '/' || ref.pathname === '/index.html') {
            sessionStorage.setItem(ENTRY_KEY, 'home');
            return 'home';
          }
        }
      }
      return sessionStorage.getItem(ENTRY_KEY) || 'home';
    } catch (e) {
      return 'home';
    }
  }
  detectEntryOrigin();

  function applyEntryReturnLink() {
    var path = window.location.pathname || '/';
    if (path === '/' || path === '/index.html' || path === '/portfolio' || path.indexOf('/portfolio/') === 0) return;
    var originEntry = detectEntryOrigin();
    if (originEntry !== 'portfolio' && originEntry !== 'linkgoods') return;
    var targetHref = originEntry === 'linkgoods' ? 'https://linkgoods.com/frank210' : '/portfolio/';
    var arrowLabel = originEntry === 'linkgoods' ? '← 回 LinkGoods' : '← 回公開作品集';
    var plainLabel = originEntry === 'linkgoods' ? 'LinkGoods' : '公開作品集';
    var links = document.querySelectorAll('.topbar a.home-btn, .crumbs a[href="/"], footer a[href="/"]');
    Array.prototype.forEach.call(links, function (a) {
      a.setAttribute('href', targetHref);
      var txt = (a.textContent || '').trim();
      if (txt.indexOf('←') !== -1) a.textContent = arrowLabel;
      else a.textContent = plainLabel;
    });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function swatch(colors, cls) {
    var s = el('span', cls);
    s.setAttribute('aria-hidden', 'true');
    colors.forEach(function (c) { var i = el('i'); i.style.background = c; s.appendChild(i); });
    return s;
  }

  function build() {
    var bar = el('div', 'theme-bar');
    var box = el('div', 'tp');
    var btn = el('button', 'tp-btn');
    btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', '選擇色彩主題');
    btn.setAttribute('data-testid', 'theme-picker-btn');
    var menu = el('div', 'tp-menu');
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', '色彩主題');
    menu.hidden = true;
    menu.appendChild(el('p', 'tp-title', '色彩主題'));

    function paintButton() {
      var m = meta(current());
      btn.textContent = '';
      btn.appendChild(swatch(m.sw, 'tp-dots'));
      btn.appendChild(el('span', 'tp-name', m.name));
      btn.appendChild(el('span', 'tp-caret', '▾'));
      Array.prototype.forEach.call(menu.querySelectorAll('.tp-item'), function (b) {
        var on = b.getAttribute('data-theme-id') === current();
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.querySelector('.tp-ck').textContent = on ? '✓' : '';
      });
    }
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    function open() { menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); }

    THEMES.forEach(function (t) {
      var b = el('button', 'tp-item');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('data-theme-id', t.id);
      b.appendChild(swatch(t.sw, 'tp-sw'));
      var lb = el('span', 'tp-lb');
      lb.appendChild(el('strong', null, t.name));
      lb.appendChild(el('small', null, t.hint));
      b.appendChild(lb);
      b.appendChild(el('span', 'tp-ck'));
      b.addEventListener('click', function () { write(t.id); apply(t.id); paintButton(); close(); btn.focus(); });
      menu.appendChild(b);
    });

    btn.addEventListener('click', function () { if (menu.hidden) open(); else close(); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !box.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); } });

    box.appendChild(btn);
    box.appendChild(menu);
    bar.appendChild(box);
    document.body.insertBefore(bar, document.body.firstChild);
    paintButton();
    applyEntryReturnLink();
    buildLessonOutline();
  }

  function isShareLessonPage() {
    var p = window.location.pathname || '/';
    if (p.indexOf('/share/') !== 0) return false;
    if (p === '/share/' || p === '/share/index.html') return false;
    return !!document.querySelector('main');
  }

  function buildLessonOutline() {
    if (!isShareLessonPage() || document.querySelector('.lesson-shell')) return;
    var mainEl = document.querySelector('main');
    if (!mainEl || !mainEl.parentNode) return;

    var rawNodes = mainEl.querySelectorAll('h2, h3, details.lesson > summary');
    var items = [];
    var autoCounter = 0;

    function nextId(prefix) {
      autoCounter += 1;
      var candidate = prefix + '-' + autoCounter;
      while (document.getElementById(candidate)) {
        autoCounter += 1;
        candidate = prefix + '-' + autoCounter;
      }
      return candidate;
    }

    Array.prototype.forEach.call(rawNodes, function (node) {
      if (node.closest && node.closest('nav.toc, .sticky, .read-toc, .lesson-toc-aside')) return;
      var isSummary = node.tagName === 'SUMMARY';
      var targetEl = isSummary ? node.parentElement : node;
      if (!targetEl) return;

      var label = '';
      if (isSummary) {
        var titleSpan = node.querySelector('span:not(.open-tag)');
        if (titleSpan) {
          label = (titleSpan.textContent || '').replace(/\s+/g, ' ').trim();
        } else {
          var clone = node.cloneNode(true);
          Array.prototype.forEach.call(clone.querySelectorAll('.open-tag'), function (t) {
            if (t.parentNode) t.parentNode.removeChild(t);
          });
          label = (clone.textContent || '').replace(/\s+/g, ' ').trim();
        }
      } else {
        label = (node.textContent || '').replace(/\s+/g, ' ').trim();
      }
      if (!label) return;

      if (!targetEl.id) {
        targetEl.id = nextId(isSummary ? 'toc-lesson' : 'toc-sec');
      }
      items.push({
        id: targetEl.id,
        label: label,
        target: targetEl,
        levelClass: node.tagName === 'H2' ? 'is-h2' : 'is-sub'
      });
    });

    if (!items.length) return;

    var shell = el('div', 'lesson-shell');
    mainEl.parentNode.insertBefore(shell, mainEl);

    var expandBtn = el('button', 'lesson-toc-expand', '» 展開大綱');
    expandBtn.type = 'button';
    expandBtn.setAttribute('data-testid', 'toc-expand-btn');
    expandBtn.setAttribute('aria-label', '展開課程大綱');

    var aside = el('aside', 'lesson-toc-aside');
    aside.setAttribute('aria-label', '課程大綱');

    var head = el('div', 'lesson-toc-head');
    head.appendChild(el('span', 'lesson-toc-title', '課程大綱'));
    var collapseBtn = el('button', 'lesson-toc-collapse', '« 收合');
    collapseBtn.type = 'button';
    collapseBtn.setAttribute('data-testid', 'toc-collapse-btn');
    collapseBtn.setAttribute('aria-label', '收合課程大綱');
    head.appendChild(collapseBtn);
    aside.appendChild(head);

    var nav = el('nav', 'lesson-toc-nav');
    nav.setAttribute('aria-label', '課程大綱導覽');
    var list = el('ol', 'lesson-toc-list');
    var linkMap = {};
    var activeId = null;

    function setActiveLink(id) {
      if (!id || activeId === id) return;
      activeId = id;
      Object.keys(linkMap).forEach(function (k) {
        var on = k === id;
        linkMap[k].classList.toggle('is-active', on);
        if (on) linkMap[k].setAttribute('aria-current', 'location');
        else linkMap[k].removeAttribute('aria-current');
      });
    }

    var TOC_KEY = 'frank.shareTocCollapsed.v1';
    function readTocPref() { try { return localStorage.getItem(TOC_KEY); } catch (e) { return null; } }
    function writeTocPref(v) { try { localStorage.setItem(TOC_KEY, v); } catch (e) {} }
    function setCollapsed(next, save) {
      shell.classList.toggle('is-toc-collapsed', !!next);
      collapseBtn.setAttribute('aria-expanded', next ? 'false' : 'true');
      expandBtn.setAttribute('aria-expanded', next ? 'false' : 'true');
      if (save) writeTocPref(next ? '1' : '0');
      window.dispatchEvent(new Event('resize'));
    }

    items.forEach(function (item) {
      var li = el('li');
      var a = el('a', 'lesson-toc-link ' + item.levelClass, item.label);
      a.href = '#' + item.id;
      a.setAttribute('data-toc-id', item.id);
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var target = document.getElementById(item.id);
        if (!target) return;
        var d = target.tagName === 'DETAILS' ? target : (target.closest ? target.closest('details') : null);
        while (d) {
          d.open = true;
          d = d.parentElement && d.parentElement.closest ? d.parentElement.closest('details') : null;
        }
        var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'start' });
        if (history.replaceState) {
          try { history.replaceState(null, '', '#' + item.id); } catch (_) {}
        }
        setActiveLink(item.id);
        if (window.matchMedia && window.matchMedia('(max-width: 1024px)').matches) {
          setCollapsed(true, false);
        }
      });
      linkMap[item.id] = a;
      li.appendChild(a);
      list.appendChild(li);
    });

    nav.appendChild(list);
    aside.appendChild(nav);
    shell.appendChild(expandBtn);
    shell.appendChild(aside);
    shell.appendChild(mainEl);

    var savedPref = readTocPref();
    var isMobile = window.matchMedia && window.matchMedia('(max-width: 1024px)').matches;
    setCollapsed(savedPref === '1' ? true : (savedPref === '0' ? false : isMobile), false);

    collapseBtn.addEventListener('click', function () {
      setCollapsed(true, true);
      expandBtn.focus();
    });
    expandBtn.addEventListener('click', function () {
      setCollapsed(false, true);
      collapseBtn.focus();
    });

    var scrollTicking = false;
    function updateActiveByScroll() {
      scrollTicking = false;
      if (!items.length) return;
      var threshold = 150;
      var currentId = items[0].id;
      for (var i = 0; i < items.length; i++) {
        var rect = items[i].target.getBoundingClientRect();
        if (rect.top <= threshold) currentId = items[i].id;
        else break;
      }
      setActiveLink(currentId);
    }
    window.addEventListener('scroll', function () {
      if (!scrollTicking) {
        scrollTicking = true;
        window.requestAnimationFrame(updateActiveByScroll);
      }
    }, { passive: true });
    updateActiveByScroll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();
