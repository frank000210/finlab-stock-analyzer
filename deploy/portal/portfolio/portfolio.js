(function () {
  var THEME_KEY = 'frank.portfolio.theme.v1';
  var root = document.documentElement;
  var themeBtn = document.getElementById('theme-toggle');
  var copyBtn = document.getElementById('btn-copy-url');
  var tabs = Array.from(document.querySelectorAll('.filter-tab[data-filter]'));
  var searchInput = document.getElementById('work-search');
  var clearBtn = document.getElementById('btn-clear-search');
  var searchWrap = searchInput ? searchInput.closest('.search-wrap') : null;
  var resultCountEl = document.getElementById('result-count');
  var emptyStateEl = document.getElementById('empty-state');
  var emptyQueryEl = document.getElementById('empty-query');
  var resetBtn = document.getElementById('btn-reset-filters');
  var cards = Array.from(document.querySelectorAll('.work-card[data-category]'));
  var sections = Array.from(document.querySelectorAll('.catalog-section[data-section]'));
  var navLinks = Array.from(document.querySelectorAll('.nav-link[data-nav]'));

  var activeFilter = 'all';

  function syncThemeUI() {
    var current = root.dataset.theme === 'dark' ? 'dark' : 'light';
    if (!themeBtn) return;
    themeBtn.setAttribute('aria-pressed', current === 'dark' ? 'true' : 'false');
    var label = themeBtn.querySelector('.theme-label');
    if (label) {
      label.textContent = current === 'dark' ? '淺色' : '深色';
    }
  }

  function applyTheme(next) {
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
    syncThemeUI();
  }

  if (themeBtn) {
    syncThemeUI();
    themeBtn.addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
    });
  }

  function applyFilters() {
    var query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    var shown = 0;

    if (searchWrap) {
      searchWrap.classList.toggle('has-value', query.length > 0);
    }
    if (clearBtn) {
      clearBtn.hidden = query.length === 0;
    }

    cards.forEach(function (card) {
      var cat = card.getAttribute('data-category');
      var matchesCat = activeFilter === 'all' || cat === activeFilter;
      var haystack = ((card.textContent || '') + ' ' + (card.getAttribute('data-keywords') || '')).toLowerCase();
      var matchesQuery = query === '' || haystack.indexOf(query) !== -1;
      var visible = matchesCat && matchesQuery;
      card.hidden = !visible;
      if (visible) shown += 1;
    });

    sections.forEach(function (sec) {
      var visibleInSec = sec.querySelectorAll('.work-card:not([hidden])').length;
      sec.hidden = visibleInSec === 0;
    });

    if (resultCountEl) {
      resultCountEl.textContent = '顯示 ' + shown + ' / ' + cards.length + ' 項作品';
    }

    if (emptyStateEl) {
      emptyStateEl.hidden = shown > 0;
      if (emptyQueryEl) {
        emptyQueryEl.textContent = searchInput && searchInput.value.trim()
          ? searchInput.value.trim()
          : (activeFilter === 'teaching' ? '教學課程' : '知識分享');
      }
    }
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeFilter = tab.getAttribute('data-filter') || 'all';
      tabs.forEach(function (t) {
        var on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', applyFilters);
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && searchInput.value) {
        e.preventDefault();
        searchInput.value = '';
        applyFilters();
      }
    });
  }

  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', function () {
      searchInput.value = '';
      applyFilters();
      searchInput.focus();
    });
  }

  function resetAllFilters() {
    activeFilter = 'all';
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-filter') === 'all';
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (searchInput) searchInput.value = '';
    applyFilters();
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', resetAllFilters);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || !searchInput) return;
    var tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (document.activeElement && document.activeElement.isContentEditable)) {
      return;
    }
    e.preventDefault();
    searchInput.focus();
  });

  if (copyBtn) {
    var copyTimer = null;
    copyBtn.addEventListener('click', function () {
      var targetUrl = window.location.origin + '/portfolio/';
      var label = copyBtn.querySelector('.copy-label');

      function markCopied() {
        copyBtn.classList.add('is-copied');
        if (label) label.textContent = '已複製 ✓';
        clearTimeout(copyTimer);
        copyTimer = setTimeout(function () {
          copyBtn.classList.remove('is-copied');
          if (label) label.textContent = '複製連結';
        }, 2000);
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(targetUrl).then(markCopied).catch(function () {
          fallbackCopy(targetUrl, markCopied);
        });
      } else {
        fallbackCopy(targetUrl, markCopied);
      }
    });
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (e) {}
  }

  if ('IntersectionObserver' in window && navLinks.length > 0) {
    var observed = ['teaching', 'sharing', 'principles']
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.id;
        navLinks.forEach(function (link) {
          link.classList.toggle('is-active', link.getAttribute('data-nav') === id);
        });
      });
    }, { rootMargin: '-25% 0px -60% 0px', threshold: 0 });

    observed.forEach(function (el) { observer.observe(el); });
  }

  applyFilters();
})();
