// 小晴線上版 v5.1 電影分鏡引擎：背景預載下 2 支、650ms 重疊交叉淡化、0.8s 收尾回待機
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  if (!data) return;

  var WARDROBE_KEY = "xiaoqing_wardrobe";
  var CROSSFADE_MS = 650;
  var IDLE_TAIL_HOLD_MS = 800;
  var IDLE_RETURN_XFADE_MS = 700;

  var rootEl = document.getElementById("cinemaRoot");
  var videoA = document.getElementById("avatarVideoA");
  var videoB = document.getElementById("avatarVideoB");
  var badgeEl = document.getElementById("storyboardBadge");
  var dotsEl = document.getElementById("storyboardDots");
  var orbBars = Array.prototype.slice.call(document.querySelectorAll("#orbWave .orb-bar"));
  var orbHalo = document.getElementById("orbHalo");
  var voiceOrb = document.getElementById("voiceOrb");

  var savedWardrobe = "hanfu";
  try {
    var w = localStorage.getItem(WARDROBE_KEY);
    if (w === "modern" || w === "hanfu") savedWardrobe = w;
  } catch (_) {}

  var state = {
    wardrobe: savedWardrobe,
    activeSlot: "A",
    activePanelId: "idle",
    ttsEnabled: true,
    speaking: false,
    listening: false,
    swapSeq: 0,
    tailTimer: null,
    fallbackSpeakTimer: null,
    lastPanelId: "",
    warmed: Object.create(null)
  };

  function getWardrobeConfig(wId) {
    return data.wardrobes[wId || state.wardrobe] || data.wardrobes.hanfu;
  }

  function warmUrl(url) {
    if (!url || state.warmed[url]) return;
    state.warmed[url] = true;
    try {
      fetch(url, { cache: "force-cache" })
        .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
        .catch(function () { delete state.warmed[url]; });
    } catch (_) {}
  }

  function preloadNextTwo(currentId) {
    var cfg = getWardrobeConfig();
    warmUrl(cfg.idle);
    var panels = cfg.panels || [];
    if (!panels.length) return;
    var idx = panels.findIndex(function (p) { return p.id === currentId; });
    var p1 = panels[(idx + 1) % panels.length];
    var p2 = panels[(idx + 2) % panels.length];
    if (p1) warmUrl(p1.src);
    if (p2) warmUrl(p2.src);
  }

  function renderHud(panel) {
    if (!badgeEl || !dotsEl) return;
    var isIdle = !panel || panel.id === "idle";
    if (isIdle) {
      badgeEl.classList.remove("visible");
      dotsEl.classList.remove("visible");
      return;
    }
    badgeEl.textContent = (panel.emoji || "🎬") + " " + panel.label;
    badgeEl.classList.add("visible");
    var cfg = getWardrobeConfig();
    var dotCount = 6;
    if (dotsEl.childElementCount !== dotCount) {
      dotsEl.innerHTML = "";
      for (var i = 0; i < dotCount; i++) {
        var d = document.createElement("span");
        d.className = "storyboard-dot";
        dotsEl.appendChild(d);
      }
    }
    var idx = cfg.panels.findIndex(function (p) { return p.id === panel.id; });
    var activeIdx = (idx >= 0 ? idx : 0) % dotCount;
    Array.prototype.forEach.call(dotsEl.children, function (el, i) {
      el.classList.toggle("active", i === activeIdx);
    });
    dotsEl.classList.add("visible");
  }

  function cancelTailHold() {
    if (state.tailTimer) {
      clearTimeout(state.tailTimer);
      state.tailTimer = null;
    }
  }

  function swapVideo(src, panelObj, xfadeMs) {
    if (!videoA || !videoB) return;
    var seq = ++state.swapSeq;
    var incoming = state.activeSlot === "A" ? videoB : videoA;
    var outgoing = state.activeSlot === "A" ? videoA : videoB;
    var dur = xfadeMs || CROSSFADE_MS;
    incoming.style.setProperty("--cinema-xfade", dur + "ms");
    outgoing.style.setProperty("--cinema-xfade", dur + "ms");

    var committed = false;
    function commit() {
      if (committed || seq !== state.swapSeq) return;
      committed = true;
      incoming.onloadeddata = null;
      incoming.onerror = null;
      incoming.play().catch(function () {});
      incoming.classList.add("active");
      outgoing.classList.remove("active");
      state.activeSlot = state.activeSlot === "A" ? "B" : "A";
      state.activePanelId = panelObj ? panelObj.id : "idle";
      renderHud(panelObj);
      setTimeout(function () {
        if (seq === state.swapSeq && !outgoing.classList.contains("active")) {
          outgoing.pause();
        }
      }, dur + 80);
    }

    if (incoming.getAttribute("src") === src && incoming.readyState >= 2) {
      try { incoming.currentTime = 0; } catch (_) {}
      commit();
      return;
    }
    incoming.onloadeddata = commit;
    incoming.onerror = commit;
    incoming.src = src;
    incoming.load();
    setTimeout(commit, 900);
  }

  function playIdle(xfadeMs) {
    cancelTailHold();
    var cfg = getWardrobeConfig();
    if (rootEl) rootEl.classList.remove("speaking");
    state.speaking = false;
    swapVideo(cfg.idle, null, xfadeMs || IDLE_RETURN_XFADE_MS);
  }

  function scheduleTailReturn() {
    cancelTailHold();
    var cfg = getWardrobeConfig();
    warmUrl(cfg.idle);
    state.tailTimer = setTimeout(function () {
      state.tailTimer = null;
      if (!state.speaking) playIdle(IDLE_RETURN_XFADE_MS);
    }, IDLE_TAIL_HOLD_MS);
  }

  function playPanelById(panelId) {
    cancelTailHold();
    if (panelId === "idle") {
      playIdle(IDLE_RETURN_XFADE_MS);
      return null;
    }
    var cfg = getWardrobeConfig();
    var panel = cfg.panels.find(function (p) { return p.id === panelId; }) || cfg.panels[0];
    if (!panel) return null;
    state.lastPanelId = panel.id;
    swapVideo(panel.src, panel, CROSSFADE_MS);
    preloadNextTwo(panel.id);
    return panel;
  }

  function matchPanelForText(text) {
    var cfg = getWardrobeConfig();
    var clean = String(text || "");
    var best = null;
    var bestScore = 0;
    cfg.panels.forEach(function (p) {
      var score = 0;
      (p.keywords || []).forEach(function (kw) {
        if (kw && clean.indexOf(kw) !== -1) score += 2;
      });
      if (p.id === state.lastPanelId) score -= 1;
      if (score > bestScore) { bestScore = score; best = p; }
    });
    if (best) return best;
    var pool = cfg.panels.filter(function (p) { return p.id !== state.lastPanelId; });
    return pool[Math.floor(Math.random() * pool.length)] || cfg.panels[0];
  }

  function setWardrobe(wId, silentIdle) {
    var next = wId === "modern" ? "modern" : "hanfu";
    state.wardrobe = next;
    try { localStorage.setItem(WARDROBE_KEY, next); } catch (_) {}
    var cfg = getWardrobeConfig(next);
    cancelTailHold();
    swapVideo(cfg.idle, null, IDLE_RETURN_XFADE_MS);
    preloadNextTwo("");
    return cfg;
  }

  function pickTaiwanVoice() {
    if (!("speechSynthesis" in window)) return null;
    var voices = window.speechSynthesis.getVoices() || [];
    var zhTw = voices.filter(function (v) { return /zh[-_]?TW/i.test(v.lang || ""); });
    var female = zhTw.find(function (v) { return /HsiaoChen|Yating|HanHan|Mei|Google/i.test(v.name || ""); });
    return female || zhTw[0] || voices.find(function (v) { return /^zh/i.test(v.lang || ""); }) || null;
  }

  function stopSpeaking() {
    if (state.fallbackSpeakTimer) {
      clearTimeout(state.fallbackSpeakTimer);
      state.fallbackSpeakTimer = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    state.speaking = false;
    if (rootEl) rootEl.classList.remove("speaking");
  }

  function speakText(text, onEnd) {
    stopSpeaking();
    cancelTailHold();
    state.speaking = true;
    if (rootEl) rootEl.classList.add("speaking");
    var startedAt = Date.now();
    var MIN_SPEAK_MS = 3800;

    function completeFinish() {
      state.speaking = false;
      if (rootEl) rootEl.classList.remove("speaking");
      scheduleTailReturn();
      if (onEnd) onEnd();
    }

    function finish() {
      var remain = MIN_SPEAK_MS - (Date.now() - startedAt);
      if (remain > 80) {
        state.fallbackSpeakTimer = setTimeout(completeFinish, remain);
      } else {
        completeFinish();
      }
    }

    if (!state.ttsEnabled || !("speechSynthesis" in window)) {
      state.fallbackSpeakTimer = setTimeout(completeFinish, MIN_SPEAK_MS);
      return;
    }
    try {
      var utter = new SpeechSynthesisUtterance(text);
      utter.lang = "zh-TW";
      utter.rate = 1.02;
      utter.pitch = 1.06;
      var v = pickTaiwanVoice();
      if (v) utter.voice = v;
      utter.onend = utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      state.fallbackSpeakTimer = setTimeout(completeFinish, MIN_SPEAK_MS);
    }
  }

  // 光球動態波形動畫（待機微呼吸 / 聆聽或說話脈動）
  function tickOrb(ts) {
    var t = ts * 0.004;
    var energy = state.speaking ? 0.85 : (state.listening ? 0.55 : 0.12);
    for (var i = 0; i < orbBars.length; i++) {
      var phase = t * (state.speaking ? 2.4 : 1.1) + i * 0.85;
      var wave = (Math.sin(phase) * 0.5 + 0.5) * (1 - Math.abs(i - 3) * 0.14);
      var h = Math.round(7 + wave * 32 * energy);
      orbBars[i].style.height = h + "px";
    }
    if (orbHalo && voiceOrb) {
      var s = 1 + (Math.sin(t * 0.9) * 0.02 + energy * 0.04);
      orbHalo.style.transform = "scale(" + s.toFixed(3) + ")";
    }
    requestAnimationFrame(tickOrb);
  }
  requestAnimationFrame(tickOrb);

  // 初始化載入記憶的服裝待機片
  var initCfg = getWardrobeConfig(state.wardrobe);
  if (videoA && videoA.getAttribute("src") !== initCfg.idle) {
    videoA.src = initCfg.idle;
    videoA.load();
  }
  preloadNextTwo("");
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();

  window.XIAOQING_STAGE = {
    getState: function () { return state; },
    getWardrobeConfig: getWardrobeConfig,
    setWardrobe: setWardrobe,
    toggleWardrobe: function () { return setWardrobe(state.wardrobe === "hanfu" ? "modern" : "hanfu"); },
    playPanelById: playPanelById,
    playIdle: playIdle,
    matchPanelForText: matchPanelForText,
    speakText: speakText,
    stopSpeaking: stopSpeaking,
    setTtsEnabled: function (v) { state.ttsEnabled = !!v; if (!v) stopSpeaking(); },
    setListening: function (v) {
      state.listening = !!v;
      if (rootEl) rootEl.classList.toggle("listening", !!v);
    }
  };
})();
