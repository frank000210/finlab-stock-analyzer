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
    var observed = ['showcase', 'teaching', 'sharing', 'principles']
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

  /* Spline 3D Hero Controller */
  var SPLINE_STORAGE_KEY = 'frank.portfolio.splineUrl.v1';
  var SPLINE_VIEWER_CDN = 'https://unpkg.com/@splinetool/viewer@1.9.82/build/spline-viewer.js';
  var SPLINE_PRESETS = [
    {
      key: 'robot',
      name: 'AI 互動機器人',
      url: 'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode'
    },
    {
      key: 'grid',
      name: '空間幾何矩陣',
      url: 'https://prod.spline.design/DGI6oWLNcrhyDwvi/scene.splinecode'
    },
    {
      key: 'cube',
      name: '極簡立體方塊',
      url: 'https://prod.spline.design/LEvjG3OETYd2GsRw/scene.splinecode'
    },
    {
      key: 'axis',
      name: '建築座標核心',
      url: 'https://prod.spline.design/6Wq1Q7YGyM-iab9i/scene.splinecode'
    }
  ];

  var splineCard = document.getElementById('hero-spline-card');
  var splineMount = document.getElementById('spline-mount');
  var splineStatusText = document.getElementById('spline-status-text');
  var splineSceneName = document.getElementById('spline-scene-name');
  var btnSplineToggle = document.getElementById('btn-spline-toggle');
  var btnSplineConfig = document.getElementById('btn-spline-config');
  var splineModal = document.getElementById('spline-config-modal');
  var btnSplineClose = document.getElementById('btn-spline-modal-close');
  var btnSplineDone = document.getElementById('btn-spline-modal-done');
  var btnSplineReset = document.getElementById('btn-spline-reset');
  var splineForm = document.getElementById('spline-custom-form');
  var splineUrlInput = document.getElementById('spline-custom-url');
  var splineUrlError = document.getElementById('spline-url-error');
  var presetButtons = Array.from(document.querySelectorAll('.spline-preset-btn[data-spline-preset]'));

  var splineScriptPromise = null;
  var splineLoadToken = 0;
  var splineLoadTimer = null;
  var splinePaused = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function normalizeSplineUrl(raw) {
    if (typeof raw !== 'string') return null;
    var trimmed = raw.trim();
    if (!trimmed || /[\s<>"'`]/.test(trimmed)) return null;
    if (trimmed.indexOf('..') !== -1) return null;

    if (/^(?:\.\/|\/portfolio\/)[A-Za-z0-9._\/-]+\.splinecode(?:\?[A-Za-z0-9=&._%-]+)?$/i.test(trimmed)) {
      return trimmed;
    }

    try {
      var parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return null;
      if (!/\.splinecode$/i.test(parsed.pathname)) return null;
      return parsed.href;
    } catch (e) {
      return null;
    }
  }

  function findPresetByUrl(url) {
    return SPLINE_PRESETS.find(function (p) { return p.url === url; }) || null;
  }

  function getActiveSplineUrl() {
    try {
      var params = new URLSearchParams(window.location.search);
      var fromQuery = normalizeSplineUrl(params.get('spline') || '');
      if (fromQuery) return fromQuery;
    } catch (e) {}

    try {
      var fromStorage = normalizeSplineUrl(localStorage.getItem(SPLINE_STORAGE_KEY) || '');
      if (fromStorage) return fromStorage;
    } catch (e) {}

    return SPLINE_PRESETS[0].url;
  }

  function supportsWebGL() {
    try {
      var canvas = document.createElement('canvas');
      return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
    } catch (e) {
      return false;
    }
  }

  function setSplineState(stateName, message) {
    if (splineCard) {
      splineCard.setAttribute('data-spline-state', stateName);
    }
    if (splineStatusText && message) {
      splineStatusText.textContent = message;
    }
    if (btnSplineToggle) {
      var isPaused = stateName === 'paused';
      btnSplineToggle.setAttribute('aria-pressed', isPaused ? 'true' : 'false');
      btnSplineToggle.textContent = isPaused ? '啟用 3D' : '暫停 3D';
    }
  }

  function syncSplineMetaUI(url) {
    var preset = findPresetByUrl(url);
    if (splineSceneName) {
      splineSceneName.textContent = (preset ? preset.name : '自訂 Spline 模型') + ' · 拖曳旋轉 / 滾輪縮放';
    }
    presetButtons.forEach(function (btn) {
      var key = btn.getAttribute('data-spline-preset');
      btn.classList.toggle('is-active', Boolean(preset && preset.key === key));
    });
    if (splineUrlInput) {
      splineUrlInput.value = url;
    }
  }

  function ensureSplineViewerScript() {
    if (typeof window.customElements !== 'undefined' && window.customElements.get('spline-viewer')) {
      return Promise.resolve();
    }
    if (splineScriptPromise) return splineScriptPromise;

    splineScriptPromise = new Promise(function (resolve, reject) {
      var settled = false;
      var timeoutId = setTimeout(function () {
        if (settled) return;
        settled = true;
        splineScriptPromise = null;
        reject(new Error('Spline Viewer 載入逾時'));
      }, 8000);

      var script = document.createElement('script');
      script.type = 'module';
      script.src = SPLINE_VIEWER_CDN;
      script.async = true;

      script.addEventListener('load', function () {
        if (typeof window.customElements !== 'undefined' && window.customElements.whenDefined) {
          window.customElements.whenDefined('spline-viewer').then(function () {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            resolve();
          }).catch(function (err) {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            splineScriptPromise = null;
            reject(err);
          });
        } else {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          resolve();
        }
      });

      script.addEventListener('error', function () {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        splineScriptPromise = null;
        reject(new Error('離線或無法連線 Spline CDN'));
      });

      document.head.appendChild(script);
    });

    return splineScriptPromise;
  }

  function mountSplineScene(url) {
    splineLoadToken += 1;
    var token = splineLoadToken;
    clearTimeout(splineLoadTimer);

    syncSplineMetaUI(url);
    if (!splineMount || !splineCard) return;

    splineMount.innerHTML = '';

    if (splinePaused) {
      setSplineState('paused', '已暫停 3D 渲染（顯示省電建築藍圖）');
      return;
    }

    if (!supportsWebGL()) {
      setSplineState('fallback', '目前瀏覽環境不支援 WebGL，已切換為建築藍圖視覺');
      return;
    }

    setSplineState('loading', '正在連線 Spline 3D 互動場景…');

    ensureSplineViewerScript().then(function () {
      if (token !== splineLoadToken || splinePaused) return;

      var viewer = document.createElement('spline-viewer');
      viewer.setAttribute('url', url);
      viewer.setAttribute('loading-anim-type', 'none');

      var markReady = function () {
        if (token !== splineLoadToken || splinePaused) return;
        clearTimeout(splineLoadTimer);
        setSplineState('ready', 'Spline 3D 互動場景已就緒');
      };

      viewer.addEventListener('load-complete', markReady);
      viewer.addEventListener('error', function () {
        if (token !== splineLoadToken || splinePaused) return;
        clearTimeout(splineLoadTimer);
        setSplineState('fallback', '無法載入場景檔案，已切換為建築藍圖備援視覺');
      });

      splineMount.appendChild(viewer);

      splineLoadTimer = setTimeout(function () {
        if (token !== splineLoadToken || splinePaused) return;
        var hasCanvas = viewer.shadowRoot && viewer.shadowRoot.querySelector('canvas');
        if (hasCanvas && hasCanvas.width > 0) {
          markReady();
        } else {
          setSplineState('fallback', '場景連線逾時，已維持建築藍圖備援視覺');
        }
      }, 10000);
    }).catch(function () {
      if (token !== splineLoadToken || splinePaused) return;
      setSplineState('fallback', '離線或外部資源受限，已自動切換建築藍圖備援視覺');
    });
  }

  function openSplineModal() {
    if (!splineModal) return;
    syncSplineMetaUI(getActiveSplineUrl());
    if (splineUrlError) {
      splineUrlError.hidden = true;
      splineUrlError.textContent = '';
    }
    splineModal.hidden = false;
    splineModal.setAttribute('aria-hidden', 'false');
    if (btnSplineClose) btnSplineClose.focus();
  }

  function closeSplineModal() {
    if (!splineModal) return;
    splineModal.hidden = true;
    splineModal.setAttribute('aria-hidden', 'true');
    if (btnSplineConfig) btnSplineConfig.focus();
  }

  if (btnSplineToggle) {
    btnSplineToggle.addEventListener('click', function () {
      splinePaused = !splinePaused;
      mountSplineScene(getActiveSplineUrl());
    });
  }

  if (btnSplineConfig) {
    btnSplineConfig.addEventListener('click', openSplineModal);
  }
  if (btnSplineClose) {
    btnSplineClose.addEventListener('click', closeSplineModal);
  }
  if (btnSplineDone) {
    btnSplineDone.addEventListener('click', closeSplineModal);
  }
  if (splineModal) {
    splineModal.addEventListener('click', function (e) {
      if (e.target === splineModal) closeSplineModal();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !splineModal.hidden) {
        closeSplineModal();
      }
    });
  }

  presetButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-spline-preset');
      var preset = SPLINE_PRESETS.find(function (p) { return p.key === key; });
      if (!preset) return;
      try { localStorage.setItem(SPLINE_STORAGE_KEY, preset.url); } catch (e) {}
      if (splineUrlError) {
        splineUrlError.hidden = true;
        splineUrlError.textContent = '';
      }
      splinePaused = false;
      mountSplineScene(preset.url);
    });
  });

  if (splineForm) {
    splineForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var validUrl = normalizeSplineUrl(splineUrlInput ? splineUrlInput.value : '');
      if (!validUrl) {
        if (splineUrlError) {
          splineUrlError.textContent = '請輸入有效的 https://...splinecode 網址，或 ./ / /portfolio/ 開頭的 .splinecode 相對路徑';
          splineUrlError.hidden = false;
        }
        return;
      }
      if (splineUrlError) {
        splineUrlError.hidden = true;
        splineUrlError.textContent = '';
      }
      try { localStorage.setItem(SPLINE_STORAGE_KEY, validUrl); } catch (err) {}
      splinePaused = false;
      mountSplineScene(validUrl);
      closeSplineModal();
    });
  }

  if (btnSplineReset) {
    btnSplineReset.addEventListener('click', function () {
      try { localStorage.removeItem(SPLINE_STORAGE_KEY); } catch (e) {}
      if (splineUrlError) {
        splineUrlError.hidden = true;
        splineUrlError.textContent = '';
      }
      splinePaused = false;
      mountSplineScene(SPLINE_PRESETS[0].url);
    });
  }

  /* Lazy Showcase Previews */
  var reduceMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var finePointerQuery = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine)') : null;

  document.querySelectorAll('.showcase-card').forEach(function (card) {
    var vid = card.querySelector('.showcase-video');
    var btn = card.querySelector('.showcase-play-btn');
    if (!vid || !btn) return;
    var pinned = false;

    function syncShowcaseBtn(playing) {
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      btn.textContent = playing ? '⏸ 暫停' : '▶ 預覽動態';
    }

    function playPreview() {
      if (vid.preload === 'none') vid.preload = 'metadata';
      var p = vid.play();
      if (p && typeof p.then === 'function') {
        p.then(function () {
          syncShowcaseBtn(true);
        }).catch(function () {
          pinned = false;
          syncShowcaseBtn(false);
        });
      } else {
        syncShowcaseBtn(true);
      }
    }

    function pausePreview() {
      vid.pause();
      syncShowcaseBtn(false);
    }

    card.addEventListener('mouseenter', function () {
      if (pinned) return;
      if (reduceMotionQuery && reduceMotionQuery.matches) return;
      if (finePointerQuery && !finePointerQuery.matches) return;
      playPreview();
    });

    card.addEventListener('mouseleave', function () {
      if (pinned) return;
      pausePreview();
    });

    btn.addEventListener('click', function () {
      if (vid.paused || !pinned) {
        pinned = true;
        playPreview();
      } else {
        pinned = false;
        pausePreview();
      }
    });
  });

  mountSplineScene(getActiveSplineUrl());
  applyFilters();
})();
