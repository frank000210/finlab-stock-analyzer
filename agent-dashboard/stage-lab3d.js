// Shared 3D Matte-Clay Stage Bridge for Main Dashboard (/) -> Three.js Studio Engine
import { createSplineStudio3D } from './spline-studio3d.js';

(function () {
  const legacyStage = window.SIMULAB_STAGE || null;

  let canvasEl = null;
  let overlayEl = null;
  let callbacks = {};
  let studio = null;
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
      if (running) {
        banner.textContent = text || '① 工頭後方大休息區：演練派工流程啟動中…';
      } else {
        banner.textContent = '';
      }
    }
  }

  function ensureStudio() {
    if (studio) return true;
    if (useLegacy || !canvasEl || !overlayEl) return false;

    // Replace canvas with a clean clone if legacy 2D stage already acquired a 2d context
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
        return {
          cls: agent.status || 'idle',
          icon: '🍵',
          id: '—',
          title: agent.statusText || ''
        };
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
        const sbtn = document.getElementById('btn-lab-sim');
        if (sbtn) {
          sbtn.textContent = running ? '⏹ 停止模擬' : '🎭 模擬狀態移動';
          sbtn.classList.toggle('active', !!running);
        }
      }
    });

    if (!created || !created.ok) {
      useLegacy = true;
      if (legacyStage && typeof legacyStage.mount === 'function') {
        legacyStage.mount(canvasEl, overlayEl, callbacks);
      }
      return false;
    }

    studio = created;
    studio.setTheme(currentTheme);
    studio.setActiveOnly(activeOnly);
    if (lastData) {
      studio.updateData(lastData, lastSelectedId);
    }
    return true;
  }

  window.SIMULAB_STAGE = {
    mount: function (canvas, overlay, opts) {
      canvasEl = canvas;
      overlayEl = overlay;
      callbacks = opts || {};
      useLegacy = false;
    },

    start: function (data, selectedAgentId) {
      lastData = data || lastData;
      lastSelectedId = selectedAgentId || null;
      if (ensureStudio()) {
        studio.setTheme(currentTheme);
        studio.setPaused(false);
        if (lastData) studio.updateData(lastData, lastSelectedId);
        return;
      }
      if (useLegacy && legacyStage && typeof legacyStage.start === 'function') {
        legacyStage.start(lastData, lastSelectedId);
      }
    },

    stop: function () {
      if (studio) {
        studio.setPaused(true);
      }
      if (useLegacy && legacyStage && typeof legacyStage.stop === 'function') {
        legacyStage.stop();
      }
    },

    updateData: function (data, selectedAgentId) {
      lastData = data || lastData;
      lastSelectedId = selectedAgentId || null;
      if (studio) {
        studio.updateData(lastData, lastSelectedId);
        return;
      }
      if (useLegacy && legacyStage && typeof legacyStage.updateData === 'function') {
        legacyStage.updateData(lastData, lastSelectedId);
      }
    },

    replayBuild: function () {
      if (studio) {
        studio.replayBuild();
        return;
      }
      if (useLegacy && legacyStage && typeof legacyStage.replayBuild === 'function') {
        legacyStage.replayBuild();
      }
    },

    resetView: function () {
      if (studio) {
        studio.resetView();
        return;
      }
      if (useLegacy && legacyStage && typeof legacyStage.resetView === 'function') {
        legacyStage.resetView();
      }
    },

    setActiveOnly: function (flag) {
      activeOnly = !!flag;
      if (studio) {
        studio.setActiveOnly(activeOnly);
        return;
      }
      if (useLegacy && legacyStage && typeof legacyStage.setActiveOnly === 'function') {
        legacyStage.setActiveOnly(activeOnly);
      }
    },

    setTheme: function (theme) {
      currentTheme = theme === 'dark' ? 'dark' : 'light';
      if (studio && typeof studio.setTheme === 'function') {
        studio.setTheme(currentTheme);
      }
    },

    toggleTour: function () {
      if (ensureStudio() && typeof studio.toggleTour === 'function') {
        return studio.toggleTour();
      }
      return false;
    },

    getTourDurationSec: function () {
      return (studio && studio.getTourDurationSec) ? studio.getTourDurationSec() : 0;
    },

    toggleLifecycleDemo: function () {
      if (ensureStudio()) {
        const running = studio.toggleLifecycleDemo();
        updateDemoHud(running, running ? '① 待命準備區：演練派工流程啟動中…' : '');
        return running;
      }
      if (useLegacy && legacyStage && typeof legacyStage.toggleLifecycleDemo === 'function') {
        return legacyStage.toggleLifecycleDemo();
      }
      return false;
    },

    toggleSimMode: function () {
      if (ensureStudio() && typeof studio.toggleSimMode === 'function') {
        return studio.toggleSimMode();
      }
      return false;
    },

    focusCamera: function (opts) {
      if (ensureStudio() && typeof studio.focusCamera === 'function') {
        studio.focusCamera(opts);
      }
    },

    resize: function () {
      if (studio && typeof studio.resize === 'function') {
        studio.resize();
      }
    }
  };

  // Auto-handoff if app.js ran before this ES module finished loading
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
