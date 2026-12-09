// 小晴線上版：雙槽 A/B 750ms 電影分鏡舞台、一鍵換裝與台灣女聲 TTS
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  if (!data) return;

  var slotA = document.getElementById("slot-a");
  var slotB = document.getElementById("slot-b");
  var hudWardrobe = document.getElementById("hud-wardrobe");
  var hudAction = document.getElementById("hud-action");
  var rootEl = document.getElementById("cinema-root");

  var state = {
    wardrobe: "hanfu",
    activeSlot: "a",
    ttsEnabled: true,
    idleTimer: null,
    swapSeq: 0,
    lastPanelId: ""
  };

  function getWardrobeConfig(wId) {
    return data.wardrobes[wId || state.wardrobe] || data.wardrobes.hanfu;
  }

  function swapVideo(src, actionLabel, returnToIdleMs) {
    if (!slotA || !slotB) return;
    var seq = ++state.swapSeq;
    var incoming = state.activeSlot === "a" ? slotB : slotA;
    var outgoing = state.activeSlot === "a" ? slotA : slotB;

    if (state.idleTimer) {
      clearTimeout(state.idleTimer);
      state.idleTimer = null;
    }

    var activated = false;
    function commitSwap() {
      if (activated || seq !== state.swapSeq) return;
      activated = true;
      incoming.play().catch(function () {});
      incoming.classList.add("active");
      outgoing.classList.remove("active");
      state.activeSlot = state.activeSlot === "a" ? "b" : "a";
      if (hudAction && actionLabel) {
        hudAction.textContent = actionLabel;
      }
      if (returnToIdleMs && returnToIdleMs > 0) {
        state.idleTimer = setTimeout(function () {
          playIdle();
        }, returnToIdleMs);
      }
    }

    incoming.onloadeddata = commitSwap;
    incoming.onerror = commitSwap;
    incoming.src = src;
    incoming.load();
    setTimeout(commitSwap, 850);
  }

  function playIdle() {
    var cfg = getWardrobeConfig();
    if (rootEl) rootEl.classList.remove("speaking");
    swapVideo(cfg.idle, "✨ 靜謐待機", 0);
  }

  function playPanelById(panelId, customLabel) {
    var cfg = getWardrobeConfig();
    var panel = cfg.panels.find(function (p) { return p.id === panelId; }) || cfg.panels[0];
    if (!panel) return null;
    state.lastPanelId = panel.id;
    var label = customLabel || (panel.emoji + " " + panel.label);
    swapVideo(panel.src, label, 6400);
    return panel;
  }

  function matchPanelForText(text) {
    var cfg = getWardrobeConfig();
    var clean = String(text || "");
    var best = null;
    var bestScore = 0;

    cfg.panels.forEach(function (panel) {
      var score = 0;
      (panel.keywords || []).forEach(function (kw) {
        if (kw && clean.indexOf(kw) !== -1) score += 2;
      });
      if (panel.id === state.lastPanelId) score -= 1;
      if (score > bestScore) {
        bestScore = score;
        best = panel;
      }
    });

    if (best) return best;
    var candidates = cfg.panels.filter(function (p) { return p.id !== state.lastPanelId; });
    return candidates[Math.floor(Math.random() * candidates.length)] || cfg.panels[0];
  }

  function setWardrobe(wId) {
    state.wardrobe = wId === "modern" ? "modern" : "hanfu";
    var cfg = getWardrobeConfig();
    if (hudWardrobe) {
      hudWardrobe.textContent = cfg.emoji + " " + cfg.label;
    }
    var first = cfg.panels[0];
    if (first) {
      swapVideo(first.src, first.emoji + " " + first.label, 5800);
    } else {
      playIdle();
    }
    return cfg;
  }

  function toggleWardrobe() {
    return setWardrobe(state.wardrobe === "hanfu" ? "modern" : "hanfu");
  }

  function pickTaiwanVoice() {
    if (!("speechSynthesis" in window)) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    var zhTw = voices.filter(function (v) {
      return /zh[-_]?TW/i.test(v.lang || "");
    });
    var female = zhTw.find(function (v) {
      return /HsiaoChen|Yating|HanHan|Mei|Google/i.test(v.name || "");
    });
    return female || zhTw[0] || voices.find(function (v) { return /^zh/i.test(v.lang || ""); }) || null;
  }

  function speakText(text, onEnd) {
    if (!state.ttsEnabled || !("speechSynthesis" in window)) {
      if (rootEl) rootEl.classList.add("speaking");
      setTimeout(function () {
        if (rootEl) rootEl.classList.remove("speaking");
        if (onEnd) onEnd();
      }, 2200);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      var utter = new SpeechSynthesisUtterance(text);
      utter.lang = "zh-TW";
      utter.rate = 1.02;
      utter.pitch = 1.08;
      var voice = pickTaiwanVoice();
      if (voice) utter.voice = voice;
      utter.onstart = function () {
        if (rootEl) rootEl.classList.add("speaking");
      };
      utter.onend = utter.onerror = function () {
        if (rootEl) rootEl.classList.remove("speaking");
        if (onEnd) onEnd();
      };
      window.speechSynthesis.speak(utter);
    } catch (_) {
      if (onEnd) onEnd();
    }
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
  }

  window.XIAOQING_STAGE = {
    getState: function () { return state; },
    getWardrobeConfig: getWardrobeConfig,
    setWardrobe: setWardrobe,
    toggleWardrobe: toggleWardrobe,
    playPanelById: playPanelById,
    playIdle: playIdle,
    matchPanelForText: matchPanelForText,
    speakText: speakText,
    setTtsEnabled: function (v) {
      state.ttsEnabled = !!v;
      if (!v && "speechSynthesis" in window) window.speechSynthesis.cancel();
    }
  };
})();
