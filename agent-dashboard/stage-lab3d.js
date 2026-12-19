// Dual-Mode Studio Stage Bridge for Main Dashboard (/)
// Default: 95%-Fidelity 2.5D Architectural Miniature Diorama (diorama-hd-stage.js)
// Optional Tab: Interactive Free-Orbit Three.js 3D Studio (spline-studio3d.js)
import { createDioramaHDStage } from './diorama-hd-stage.js?v=20261206d';
import { createSplineStudio3D } from './spline-studio3d.js';

(function () {
  const legacyStage = window.SIMULAB_STAGE || null;

  let canvasEl = null;
  let overlayEl = null;
  let hdWrapEl = null;
  let callbacks = {};
  let hdStage = null;
  let studio3D = null;
  let mode = 'hd'; // 'hd' (default 95% studio diorama) | '3d' (Three.js free orbit)
  let useLegacy = false;
  let activeOnly = false;
  let lastData = null;
  let lastSelectedId = null;
  let currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

  function updateDemoHud(running, text) {
    const banner = document.getElementById('lab-demo-banner');
    const btn = document.getElementById('btn-lab-demo');
    if (btn) {
      btn.textContent = running ? '⏹ 停止演練' : '🚶 演練派工流';
      btn.classList.toggle('active', !!running);
    }
    if (banner) {
      banner.style.display = running ? 'block' : 'none';
      banner.textContent = running ? (text || '🎭 狀態移動演練進行中…') : '';
    }
  }

  function updateSimHud(running, bannerText) {
    const sbtn = document.getElementById('btn-lab-sim');
    if (sbtn) {
      sbtn.textContent = running ? '⏹ 停止模擬' : '🎭 模擬狀態移動';
      sbtn.classList.toggle('active', !!running);
    }
    const banner = document.getElementById('lab-demo-banner');
    if (banner) {
      if (running && bannerText) {
        banner.style.display = 'block';
        banner.textContent = bannerText;
      } else if (!running) {
        banner.style.display = 'none';
        banner.textContent = '';
      }
    }
  }

  function syncModeUi() {
    const wrap = document.getElementById('lab-stage-wrap');
    if (wrap) wrap.setAttribute('data-studio-mode', mode);

    const btnHd = document.getElementById('btn-lab-mode-hd');
    const btn3d = document.getElementById('btn-lab-mode-3d');
    if (btnHd) btnHd.classList.toggle('active', mode === 'hd');
    if (btn3d) btn3d.classList.toggle('active', mode === '3d');

    const badge = document.getElementById('lab-stage-badge');
    if (badge) {
      badge.textContent = mode === 'hd'
        ? '🏛️ 建築微縮實景工作室 · 即時狀態驅動移動'
        : '🌐 自由旋轉 3D 工作室 · 即時狀態驅動移動';
    }
    const hint = document.getElementById('lab-hud-hint');
    if (hint) {
      hint.textContent = mode === 'hd'
        ? '💻 左區待命準備 · 👥 中區實作協作 · ☁️ 右架高總控管理室 · 移動滑鼠微視差 / 滾輪縮放 / 點擊人物檢視任務'
        : '💻 左區待命準備 · 👥 中區實作協作 · ☁️ 右架高總控管理室 · 拖曳自由旋轉 / 滾輪縮放 / 點擊人物檢視任務';
    }
  }

  function ensureHDStage() {
    if (hdStage) return true;
    hdWrapEl = hdWrapEl || document.getElementById('diorama-hd-wrap');
    if (!hdWrapEl) return false;
    const created = createDioramaHDStage(hdWrapEl, {
      onSelectAgent: function (agentId) {
        if (callbacks && typeof callbacks.onSelectAgent === 'function') {
          callbacks.onSelectAgent(agentId);
        }
      },
      onSimState: function (running, bannerText) {
        updateSimHud(running, bannerText);
      }
    });
    if (!created || !created.ok) return false;
    hdStage = created;
    hdStage.setTheme(currentTheme);
    if (lastData) hdStage.updateData(lastData, lastSelectedId);
    return true;
  }

  function ensureStudio3D() {
    if (studio3D) return true;
    if (useLegacy || !canvasEl || !overlayEl) return false;

    if (canvasEl.parentNode) {
      const fresh = canvasEl.cloneNode(false);
      canvasEl.parentNode.replaceChild(fresh, canvasEl);
      canvasEl = fresh;
    }

    const created = createSplineStudio3D(canvasEl, overlayEl, {
      onSelectAgent: function (agentId) {
        if (callbacks && typeof callbacks.onSelectAgent === 'function') {
          callbacks.onSelectAgent(agentId);
        }
      },
      getBubbleMeta: function (agent) {
        if (callbacks && typeof callbacks.getBubbleMeta === 'function') {
          return callbacks.getBubbleMeta(agent);
        }
        return { cls: agent.status || 'idle', icon: '🍵', id: '—', title: agent.statusText || '' };
      },
      onDemoState: function (running, text) {
        updateDemoHud(running, text);
      },
      onTourState: function (running) {
        const tbtn = document.getElementById('btn-lab-tour');
        if (tbtn) {
          tbtn.textContent = running ? '⏹ 停止漫遊' : '🎥 自動漫遊';
          tbtn.classList.toggle('active', !!running);
        }
      },
      onSimState: function (running) {
        updateSimHud(running, running ? '🎭 3D 模擬狀態移動中…' : '');
      }
    });

    if (!created || !created.ok) {
      useLegacy = true;
      if (legacyStage && typeof legacyStage.mount === 'function') {
        legacyStage.mount(canvasEl, overlayEl, callbacks);
      }
      return false;
    }

    studio3D = created;
    studio3D.setTheme(currentTheme);
    studio3D.setActiveOnly(activeOnly);
    if (lastData) studio3D.updateData(lastData, lastSelectedId);
    return true;
  }

  function setStudioMode(nextMode) {
    const target = nextMode === '3d' ? '3d' : 'hd';
    mode = target;
    syncModeUi();

    if (mode === 'hd') {
      if (studio3D) studio3D.setPaused(true);
      if (ensureHDStage()) {
        hdStage.setTheme(currentTheme);
        hdStage.setPaused(false);
        if (lastData) hdStage.updateData(lastData, lastSelectedId);
        hdStage.resize();
      }
    } else {
      if (hdStage) hdStage.setPaused(true);
      if (ensureStudio3D()) {
        studio3D.setTheme(currentTheme);
        studio3D.setPaused(false);
        if (lastData) studio3D.updateData(lastData, lastSelectedId);
        studio3D.resize();
      }
    }
  }

  function bindModeButtons() {
    const btnHd = document.getElementById('btn-lab-mode-hd');
    const btn3d = document.getElementById('btn-lab-mode-3d');
    const btnParallax = document.getElementById('btn-lab-parallax');
    if (btnHd && !btnHd.dataset.bound) {
      btnHd.dataset.bound = '1';
      btnHd.addEventListener('click', () => setStudioMode('hd'));
    }
    if (btn3d && !btn3d.dataset.bound) {
      btn3d.dataset.bound = '1';
      btn3d.addEventListener('click', () => setStudioMode('3d'));
    }
    if (btnParallax && !btnParallax.dataset.bound) {
      btnParallax.dataset.bound = '1';
      btnParallax.addEventListener('click', () => {
        if (ensureHDStage() && hdStage.toggleParallax) {
          const on = hdStage.toggleParallax();
          btnParallax.classList.toggle('active', on);
          btnParallax.textContent = on ? '✨ 視差開' : '✨ 視差關';
        }
      });
    }
  }

  window.SIMULAB_STAGE = {
    mount: function (canvas, overlay, opts) {
      canvasEl = canvas;
      overlayEl = overlay;
      hdWrapEl = document.getElementById('diorama-hd-wrap');
      callbacks = opts || {};
      useLegacy = false;
      bindModeButtons();
      syncModeUi();
    },

    start: function (data, selectedAgentId) {
      lastData = data || lastData;
      lastSelectedId = selectedAgentId || null;
      bindModeButtons();
      syncModeUi();
      if (mode === 'hd') {
        if (studio3D) studio3D.setPaused(true);
        if (ensureHDStage()) {
          hdStage.setTheme(currentTheme);
          hdStage.setPaused(false);
          if (lastData) hdStage.updateData(lastData, lastSelectedId);
          return;
        }
      }
      if (ensureStudio3D()) {
        studio3D.setTheme(currentTheme);
        studio3D.setPaused(false);
        if (lastData) studio3D.updateData(lastData, lastSelectedId);
        return;
      }
      if (useLegacy && legacyStage && typeof legacyStage.start === 'function') {
        legacyStage.start(lastData, lastSelectedId);
      }
    },

    stop: function () {
      if (hdStage) hdStage.setPaused(true);
      if (studio3D) studio3D.setPaused(true);
      if (useLegacy && legacyStage && typeof legacyStage.stop === 'function') {
        legacyStage.stop();
      }
    },

    updateData: function (data, selectedAgentId) {
      lastData = data || lastData;
      lastSelectedId = selectedAgentId || null;
      if (hdStage) hdStage.updateData(lastData, lastSelectedId);
      if (studio3D) studio3D.updateData(lastData, lastSelectedId);
      if (useLegacy && legacyStage && typeof legacyStage.updateData === 'function') {
        legacyStage.updateData(lastData, lastSelectedId);
      }
    },

    setStudioMode: setStudioMode,
    getStudioMode: function () { return mode; },

    replayBuild: function () {
      if (mode === '3d' && studio3D) studio3D.replayBuild();
    },

    resetView: function () {
      if (mode === 'hd' && hdStage) {
        hdStage.resetView();
      } else if (studio3D) {
        studio3D.resetView();
      }
    },

    setActiveOnly: function (flag) {
      activeOnly = !!flag;
      if (studio3D) studio3D.setActiveOnly(activeOnly);
    },

    setTheme: function (theme) {
      currentTheme = theme === 'dark' ? 'dark' : 'light';
      if (hdStage) hdStage.setTheme(currentTheme);
      if (studio3D && typeof studio3D.setTheme === 'function') {
        studio3D.setTheme(currentTheme);
      }
    },

    toggleTour: function () {
      if (mode === '3d' && ensureStudio3D() && typeof studio3D.toggleTour === 'function') {
        return studio3D.toggleTour();
      }
      return false;
    },

    getTourDurationSec: function () {
      return (studio3D && studio3D.getTourDurationSec) ? studio3D.getTourDurationSec() : 0;
    },

    toggleLifecycleDemo: function () {
      if (mode === '3d' && ensureStudio3D()) {
        const running = studio3D.toggleLifecycleDemo();
        updateDemoHud(running, running ? '① 待命準備區：演練派工流程啟動中…' : '');
        return running;
      }
      return false;
    },

    toggleSimMode: function () {
      if (mode === 'hd' && ensureHDStage()) {
        return hdStage.toggleSimMode();
      }
      if (ensureStudio3D() && typeof studio3D.toggleSimMode === 'function') {
        return studio3D.toggleSimMode();
      }
      return false;
    },

    focusCamera: function (opts) {
      if (mode === '3d' && ensureStudio3D() && typeof studio3D.focusCamera === 'function') {
        studio3D.focusCamera(opts);
      }
    },

    resize: function () {
      if (hdStage) hdStage.resize();
      if (studio3D && typeof studio3D.resize === 'function') studio3D.resize();
    }
  };

  if (window.__LAB_STAGE_MOUNT) {
    if (legacyStage && typeof legacyStage.stop === 'function') {
      try { legacyStage.stop(); } catch (_) {}
    }
    const m = window.__LAB_STAGE_MOUNT;
    window.SIMULAB_STAGE.mount(m.canvas, m.overlay, m.opts);
    if (document.documentElement.getAttribute('data-style') === 'lab') {
      window.SIMULAB_STAGE.start(window.AGENT_DASHBOARD_DATA || null, null);
    }
  }
})();
