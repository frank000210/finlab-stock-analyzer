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
    segmentTimers: [],
    lastPanelId: "",
    lastTimeline: [],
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

  function cancelSegmentTimers() {
    if (state.segmentTimers && state.segmentTimers.length) {
      state.segmentTimers.forEach(function (t) { clearTimeout(t); });
      state.segmentTimers = [];
    }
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
    cancelSegmentTimers();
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

  function scoreIntentOnText(intentDef, text) {
    if (!text || !intentDef || !intentDef.keywords) return 0;
    var score = 0;
    var kws = intentDef.keywords;
    for (var i = 0; i < kws.length; i++) {
      var rule = kws[i];
      if (!rule) continue;
      if (typeof rule === "string") {
        if (text.indexOf(rule) !== -1) score += 2;
      } else if (rule.re) {
        try {
          if (new RegExp(rule.re).test(text)) score += (rule.w || 3);
        } catch (_) {}
      } else if (rule.t) {
        if (text.indexOf(rule.t) !== -1) score += (rule.w || 2);
      }
    }
    return score;
  }

  function resolvePanelById(panelId, wId) {
    var cfg = getWardrobeConfig(wId);
    if (!panelId) return null;
    return cfg.panels.find(function (p) { return p.id === panelId; }) || null;
  }

  function classifySemantic(replyText, userText, explicitIntent, userWeight) {
    var cfg = getWardrobeConfig();
    var wId = cfg.id;
    var intents = data.intents || {};
    var cleanReply = String(replyText || "").trim();
    var cleanUser = String(userText || "").trim();
    var uWeight = typeof userWeight === "number" ? userWeight : 0.65;

    if (explicitIntent && intents[explicitIntent]) {
      var directId = intents[explicitIntent][wId];
      var directPanel = resolvePanelById(directId, wId);
      if (directPanel) {
        return { intent: explicitIntent, panel: directPanel, score: 100, source: "tag" };
      }
    }

    var bestIntent = null;
    var bestScore = 0;
    var intentKeys = Object.keys(intents);
    for (var i = 0; i < intentKeys.length; i++) {
      var k = intentKeys[i];
      var def = intents[k];
      var sReply = scoreIntentOnText(def, cleanReply);
      var sUser = cleanUser ? scoreIntentOnText(def, cleanUser) * uWeight : 0;
      var total = sReply + sUser;
      if (total > bestScore) {
        bestScore = total;
        bestIntent = k;
      }
    }

    if (bestIntent && bestScore > 0) {
      var mappedPanel = resolvePanelById(intents[bestIntent][wId], wId);
      if (mappedPanel) {
        return { intent: bestIntent, panel: mappedPanel, score: bestScore, source: "semantic" };
      }
    }

    // Fallback: keyword scan on panels directly
    var combined = (cleanReply + " " + cleanUser).trim();
    var bestPanel = null;
    var bestPanelScore = 0;
    cfg.panels.forEach(function (p) {
      var score = 0;
      (p.keywords || []).forEach(function (kw) {
        if (kw && combined.indexOf(kw) !== -1) score += 2;
      });
      if (score > bestPanelScore) { bestPanelScore = score; bestPanel = p; }
    });
    if (bestPanel) {
      return { intent: "panel_kw", panel: bestPanel, score: bestPanelScore, source: "keyword" };
    }

    var fallbackPanel = resolvePanelById(cfg.defaultPanel, wId) || cfg.panels[0];
    return { intent: "default", panel: fallbackPanel, score: 0, source: "default" };
  }

  function matchPanelForText(text, userText, explicitIntent) {
    var res = classifySemantic(text, userText, explicitIntent, 0.65);
    return res ? res.panel : null;
  }

  function playTimeline(timelineItems) {
    cancelTailHold();
    cancelSegmentTimers();
    var list = Array.isArray(timelineItems) ? timelineItems.filter(Boolean) : [];
    state.lastTimeline = list.slice();
    if (!list.length) return null;

    var first = playPanelById(list[0].panelId);
    for (var i = 1; i < list.length; i++) {
      var p = resolvePanelById(list[i].panelId);
      if (p) warmUrl(p.src);
    }

    for (var j = 1; j < list.length; j++) {
      (function (item) {
        var delay = Math.max(800, Number(item.offsetMs) || 0);
        var timer = setTimeout(function () {
          if (state.speaking || state.activePanelId !== "idle") {
            playPanelById(item.panelId);
          }
        }, delay);
        state.segmentTimers.push(timer);
      })(list[j]);
    }
    return first;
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
    cancelSegmentTimers();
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

  function speakText(text, onEnd, minDurationMs) {
    if (state.fallbackSpeakTimer) {
      clearTimeout(state.fallbackSpeakTimer);
      state.fallbackSpeakTimer = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    cancelTailHold();
    state.speaking = true;
    if (rootEl) rootEl.classList.add("speaking");
    var startedAt = Date.now();
    var MIN_SPEAK_MS = Math.max(3800, Number(minDurationMs) || 0);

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
    playTimeline: playTimeline,
    playIdle: playIdle,
    classifySemantic: classifySemantic,
    matchPanelForText: matchPanelForText,
    getLastTimeline: function () { return state.lastTimeline.slice(); },
    speakText: speakText,
    stopSpeaking: stopSpeaking,
    setTtsEnabled: function (v) { state.ttsEnabled = !!v; if (!v) stopSpeaking(); },
    setListening: function (v) {
      state.listening = !!v;
      if (rootEl) rootEl.classList.toggle("listening", !!v);
    }
  };
})();
