// 小晴線上版 v6.1 劇院分鏡狀態機：專屬 30 秒說話長片預載槽 + 雙槽情境 6 秒輪播交叉淡化
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  if (!data) return;

  var WARDROBE_KEY = "xiaoqing_wardrobe";
  var CROSSFADE_MS = 650;
  var IDLE_TAIL_HOLD_MS = 600;
  var IDLE_RETURN_XFADE_MS = 650;
  var IDLE_CAROUSEL_INTERVAL_MS = 6000;

  var rootEl = document.getElementById("cinemaRoot");
  var videoA = document.getElementById("avatarVideoA");
  var videoB = document.getElementById("avatarVideoB");
  var videoSpeak = document.getElementById("avatarVideoSpeak");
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

  var defaultThemes = (data.idleCarouselThemes && data.idleCarouselThemes[savedWardrobe]) || {};
  var initialSeq = Array.isArray(defaultThemes.welcome_relax) ? defaultThemes.welcome_relax.slice() : [];

  var state = {
    wardrobe: savedWardrobe,
    activeSlot: "A",
    activePanelId: initialSeq[0] || "idle",
    speakingMode: "idle_carousel",
    idleCarouselTheme: "welcome_relax",
    idleCarouselSequence: initialSeq,
    idleCarouselIndex: 0,
    idleCarouselIntervalMs: IDLE_CAROUSEL_INTERVAL_MS,
    idleCarouselActive: false,
    lastContext: { replyText: "", userText: "", explicitIntent: "" },
    ttsEnabled: true,
    speaking: false,
    listening: false,
    swapSeq: 0,
    tailTimer: null,
    idleCarouselTimer: null,
    manualPreviewTimer: null,
    fallbackSpeakTimer: null,
    segmentTimers: [],
    lastPanelId: "",
    lastTimeline: [],
    warmed: Object.create(null)
  };

  function getWardrobeConfig(wId) {
    return data.wardrobes[wId || state.wardrobe] || data.wardrobes.hanfu;
  }

  function getSpeaking30sMeta(wId) {
    var cfg = getWardrobeConfig(wId);
    var isModern = cfg.id === "modern";
    return {
      id: isModern ? "modern_speaking_30s" : "hanfu_speaking_30s",
      emoji: "🗣️",
      label: "說話中 · 30秒連續演出",
      src: cfg.speaking30s || (isModern ? "media/modern/modern_speaking_30s.mp4" : "media/hanfu/hanfu_speaking_30s.mp4")
    };
  }

  function prewarmSpeakingVideo(wId) {
    if (!videoSpeak) return;
    var sp = getSpeaking30sMeta(wId);
    if (videoSpeak.getAttribute("src") !== sp.src) {
      try {
        videoSpeak.pause();
        videoSpeak.muted = true;
        videoSpeak.loop = true;
        videoSpeak.playsInline = true;
        videoSpeak.preload = "auto";
        videoSpeak.src = sp.src;
        videoSpeak.load();
      } catch (_) {}
    }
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

  function getActiveCarouselVideo() {
    if (videoSpeak && videoSpeak.classList.contains("active")) return videoSpeak;
    return state.activeSlot === "A" ? videoA : videoB;
  }

  function getInactiveCarouselVideo() {
    return state.activeSlot === "A" ? videoB : videoA;
  }

  function prebufferInactive(src) {
    if (!src) return;
    var inactive = getInactiveCarouselVideo();
    if (!inactive || inactive.classList.contains("active")) return;
    if (inactive.getAttribute("src") === src) return;
    try {
      inactive.pause();
      inactive.muted = true;
      inactive.loop = true;
      inactive.playsInline = true;
      inactive.preload = "auto";
      inactive.src = src;
      inactive.load();
    } catch (_) {}
  }

  function preloadUpcoming(currentId) {
    prewarmSpeakingVideo(state.wardrobe);

    var seq = state.idleCarouselSequence || [];
    if (state.speaking) {
      if (seq.length) {
        var firstPanel = resolvePanelById(seq[0]);
        if (firstPanel) prebufferInactive(firstPanel.src);
      }
      return;
    }
    if (seq.length > 1) {
      var nextIdx = (state.idleCarouselIndex + 1) % seq.length;
      var nextPanel = resolvePanelById(seq[nextIdx]);
      if (nextPanel) prebufferInactive(nextPanel.src);
      if (seq.length > 2) {
        var next2Panel = resolvePanelById(seq[(state.idleCarouselIndex + 2) % seq.length]);
        if (next2Panel) warmUrl(next2Panel.src);
      }
      return;
    }
    var cfg = getWardrobeConfig();
    var panels = cfg.panels || [];
    if (!panels.length) return;
    var idx = panels.findIndex(function (p) { return p.id === currentId; });
    var p1 = panels[(idx + 1) % panels.length];
    if (p1) prebufferInactive(p1.src);
  }

  function renderHud(panel) {
    if (!badgeEl || !dotsEl) return;
    var isIdleStatic = !panel || panel.id === "idle";
    if (isIdleStatic) {
      badgeEl.classList.remove("visible");
      dotsEl.classList.remove("visible");
      return;
    }
    var isSpeaking30s = panel.id === "hanfu_speaking_30s" || panel.id === "modern_speaking_30s";
    badgeEl.textContent = isSpeaking30s
      ? "🗣️ 說話中 · 30秒連續演出"
      : ((panel.emoji || "🎬") + " " + panel.label);
    badgeEl.classList.add("visible");

    var seq = state.idleCarouselSequence || [];
    var isCarousel = !isSpeaking30s && !state.speaking && seq.length > 0;
    var dotCount = isSpeaking30s ? 1 : (isCarousel ? Math.min(6, seq.length) : 6);
    if (dotsEl.childElementCount !== dotCount) {
      dotsEl.innerHTML = "";
      for (var i = 0; i < dotCount; i++) {
        var d = document.createElement("span");
        d.className = "storyboard-dot";
        dotsEl.appendChild(d);
      }
    }
    var activeIdx = 0;
    if (isSpeaking30s) {
      activeIdx = 0;
    } else if (isCarousel) {
      activeIdx = state.idleCarouselIndex % Math.max(1, dotCount);
    } else {
      var cfg = getWardrobeConfig();
      var idx = cfg.panels.findIndex(function (p) { return p.id === panel.id; });
      activeIdx = (idx >= 0 ? idx : 0) % dotCount;
    }
    Array.prototype.forEach.call(dotsEl.children, function (el, idx) {
      el.classList.toggle("active", idx === activeIdx);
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

  function cancelManualPreviewTimer() {
    if (state.manualPreviewTimer) {
      clearTimeout(state.manualPreviewTimer);
      state.manualPreviewTimer = null;
    }
  }

  function stopIdleCarousel() {
    if (state.idleCarouselTimer) {
      clearTimeout(state.idleCarouselTimer);
      state.idleCarouselTimer = null;
    }
    state.idleCarouselActive = false;
  }

  function swapToElement(incoming, src, panelObj, xfadeMs) {
    if (!incoming) return;
    var seq = ++state.swapSeq;
    var allVideos = [videoA, videoB, videoSpeak].filter(Boolean);
    var outgoing = getActiveCarouselVideo();
    var dur = xfadeMs || CROSSFADE_MS;

    allVideos.forEach(function (v) {
      v.style.setProperty("--cinema-xfade", dur + "ms");
    });

    var committed = false;
    var safetyTimer = null;
    function commit() {
      if (committed || seq !== state.swapSeq) return;
      committed = true;
      if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
      incoming.onloadeddata = null;
      incoming.oncanplay = null;
      incoming.onerror = null;
      incoming.play().catch(function () {});
      incoming.classList.add("active");
      allVideos.forEach(function (v) {
        if (v !== incoming) v.classList.remove("active");
      });
      if (incoming === videoA) state.activeSlot = "A";
      else if (incoming === videoB) state.activeSlot = "B";
      state.activePanelId = panelObj ? panelObj.id : "idle";
      renderHud(panelObj);
      setTimeout(function () {
        if (seq === state.swapSeq) {
          allVideos.forEach(function (v) {
            if (v !== incoming && !v.classList.contains("active")) {
              try { v.pause(); } catch (_) {}
            }
          });
        }
      }, dur + 80);
    }

    if (incoming.getAttribute("src") === src && incoming.readyState >= 2) {
      if (incoming === outgoing) {
        renderHud(panelObj);
        return;
      }
      try { incoming.currentTime = 0; } catch (_) {}
      commit();
      return;
    }

    incoming.onloadeddata = commit;
    incoming.oncanplay = commit;
    incoming.onerror = commit;
    if (incoming.getAttribute("src") !== src || incoming.networkState === 0 || incoming.networkState === 3) {
      incoming.src = src;
      incoming.load();
    }
    safetyTimer = setTimeout(commit, 3800);
  }

  function swapVideo(src, panelObj, xfadeMs) {
    if (!videoA || !videoB) return;
    var incoming = getInactiveCarouselVideo();
    swapToElement(incoming, src, panelObj, xfadeMs);
  }

  function resolvePanelById(panelId, wId) {
    var cfg = getWardrobeConfig(wId);
    if (!panelId) return null;
    return cfg.panels.find(function (p) { return p.id === panelId; }) || null;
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

  function buildIdleContextCarousel(replyText, userText, explicitIntent, wId) {
    var cfg = getWardrobeConfig(wId);
    var activeW = cfg.id;
    var themes = (data.idleCarouselThemes && data.idleCarouselThemes[activeW]) || {};
    var intentMap = data.intentToIdleTheme || {};
    var cleanReply = String(replyText || "").trim();
    var cleanUser = String(userText || "").trim();
    var combined = (cleanReply + " " + cleanUser).trim();
    var validSet = Object.create(null);
    cfg.panels.forEach(function (p) { validSet[p.id] = true; });

    var theme = "welcome_relax";
    var leadPanels = [];
    function pushUnique(pid) {
      if (pid && validSet[pid] && leadPanels.indexOf(pid) === -1) {
        leadPanels.push(pid);
      }
    }

    if (explicitIntent && intentMap[explicitIntent]) {
      theme = intentMap[explicitIntent];
      var expDef = (data.intents || {})[explicitIntent];
      if (expDef && expDef[activeW]) pushUnique(expDef[activeW]);
    }

    if (combined) {
      var prevWardrobe = state.wardrobe;
      state.wardrobe = activeW;
      var fullRes = classifySemantic(cleanReply, cleanUser, null, 0.65);
      state.wardrobe = prevWardrobe;
      if (fullRes && fullRes.score > 0) {
        if (!explicitIntent && fullRes.intent && intentMap[fullRes.intent]) {
          theme = intentMap[fullRes.intent];
        }
        if (fullRes.panel) pushUnique(fullRes.panel.id);
      }

      var clauses = cleanReply.split(/[。！？!?；;\n]+/);
      for (var c = 0; c < clauses.length && leadPanels.length < 3; c++) {
        var cl = String(clauses[c] || "").trim();
        if (cl.length < 2) continue;
        state.wardrobe = activeW;
        var clRes = classifySemantic(cl, "", null, 0);
        state.wardrobe = prevWardrobe;
        if (clRes && clRes.score >= 4 && clRes.panel) {
          pushUnique(clRes.panel.id);
        }
      }

      if (activeW === "hanfu") {
        if (/晚安|掰掰|再見|明天見/.test(combined)) pushUnique("hanfu_24_wave_bye_goodnight");
        if (/完成|搞定|辦妥|上線|沒問題/.test(combined)) pushUnique("hanfu_18_ok_done");
        if (/謝謝|愛心|喜歡|暖心/.test(combined)) pushUnique("hanfu_10_finger_heart");
        if (/加油|打氣|撐住/.test(combined)) pushUnique("hanfu_12_wink_cheer");
        if (/很棒|優秀|太強|讚|厲害/.test(combined)) pushUnique("hanfu_06_thumbsup_praise");
        if (/害羞|誇獎|臉紅|可愛/.test(combined)) pushUnique("hanfu_09_shy_blush");
        if (/休息|喝口水|喝茶|放鬆/.test(combined)) pushUnique("hanfu_22_gentle_sigh_relax");
      } else {
        if (/晚安|再見|掰掰/.test(combined)) pushUnique("flow_video3_wave_hello_6s");
        if (/很棒|優秀|讚|厲害|完成|搞定/.test(combined)) pushUnique("flow_video5_praise_thumbsup_6s");
        if (/謝謝|喜歡|愛心|暖心|害羞/.test(combined)) pushUnique("flow_video6_finger_heart_shy_6s");
        if (/加油|沒問題|打氣/.test(combined)) pushUnique("flow_video8_wink_cheer_6s");
        if (/辛苦|休息|喝水|眼睛/.test(combined)) pushUnique("flow_video7_care_lean_in_6s");
      }
    }

    var basePool = Array.isArray(themes[theme]) ? themes[theme] : (themes.welcome_relax || []);
    var fallbackPool = Array.isArray(themes.welcome_relax) ? themes.welcome_relax : [];
    var targetMax = !combined && !explicitIntent ? 5 : 6;
    var seq = [];
    leadPanels.concat(basePool, fallbackPool).forEach(function (pid) {
      if (validSet[pid] && seq.indexOf(pid) === -1 && seq.length < targetMax) {
        seq.push(pid);
      }
    });
    if (seq.length < 4) {
      cfg.panels.forEach(function (p) {
        if (seq.indexOf(p.id) === -1 && seq.length < 4) seq.push(p.id);
      });
    }
    return { theme: theme, sequence: seq };
  }

  function updateIdleContext(replyText, userText, explicitIntent) {
    state.lastContext = {
      replyText: String(replyText || ""),
      userText: String(userText || ""),
      explicitIntent: String(explicitIntent || "")
    };
    var plan = buildIdleContextCarousel(replyText, userText, explicitIntent, state.wardrobe);
    state.idleCarouselTheme = plan.theme;
    state.idleCarouselSequence = plan.sequence;
    state.idleCarouselIndex = 0;
    if (state.speaking) {
      preloadUpcoming(state.activePanelId);
    }
    return plan;
  }

  function playCarouselStep(idx, xfadeMs) {
    var seq = state.idleCarouselSequence || [];
    if (!seq.length) {
      var plan = buildIdleContextCarousel("", "", "", state.wardrobe);
      state.idleCarouselTheme = plan.theme;
      state.idleCarouselSequence = plan.sequence;
      seq = state.idleCarouselSequence;
    }
    if (!seq.length) return null;
    var safeIdx = ((idx % seq.length) + seq.length) % seq.length;
    state.idleCarouselIndex = safeIdx;
    var pid = seq[safeIdx];
    var panel = resolvePanelById(pid) || getWardrobeConfig().panels[0];
    if (!panel) return null;
    state.speakingMode = "idle_carousel";
    state.lastPanelId = panel.id;
    swapVideo(panel.src, panel, xfadeMs || CROSSFADE_MS);
    preloadUpcoming(panel.id);
    return panel;
  }

  function scheduleNextIdleCarouselClip() {
    stopIdleCarousel();
    if (state.speaking) return;
    var seq = state.idleCarouselSequence || [];
    if (!seq.length) return;
    state.idleCarouselActive = true;
    preloadUpcoming(seq[state.idleCarouselIndex % seq.length]);
    var dwell = Math.max(2500, state.idleCarouselIntervalMs || IDLE_CAROUSEL_INTERVAL_MS);
    state.idleCarouselTimer = setTimeout(function () {
      state.idleCarouselTimer = null;
      if (state.speaking) {
        state.idleCarouselActive = false;
        return;
      }
      if (seq.length > 1) {
        var nextIdx = (state.idleCarouselIndex + 1) % seq.length;
        playCarouselStep(nextIdx, CROSSFADE_MS);
      }
      scheduleNextIdleCarouselClip();
    }, dwell);
  }

  function startIdleCarousel(resetIndex, xfadeMs) {
    stopIdleCarousel();
    if (state.speaking) return;
    if (!state.idleCarouselSequence || !state.idleCarouselSequence.length) {
      var ctx = state.lastContext || {};
      var plan = buildIdleContextCarousel(ctx.replyText, ctx.userText, ctx.explicitIntent, state.wardrobe);
      state.idleCarouselTheme = plan.theme;
      state.idleCarouselSequence = plan.sequence;
    }
    if (resetIndex) state.idleCarouselIndex = 0;
    playCarouselStep(state.idleCarouselIndex, xfadeMs || IDLE_RETURN_XFADE_MS);
    scheduleNextIdleCarouselClip();
  }

  function playSpeaking30s(xfadeMs) {
    cancelTailHold();
    cancelManualPreviewTimer();
    stopIdleCarousel();
    var sp = getSpeaking30sMeta();
    state.speakingMode = "speaking_30s";
    state.lastPanelId = sp.id;
    if (videoSpeak) {
      swapToElement(videoSpeak, sp.src, sp, xfadeMs || CROSSFADE_MS);
    } else {
      swapVideo(sp.src, sp, xfadeMs || CROSSFADE_MS);
    }
    preloadUpcoming(sp.id);
    return sp;
  }

  function playIdle(xfadeMs) {
    cancelTailHold();
    cancelManualPreviewTimer();
    cancelSegmentTimers();
    if (rootEl) rootEl.classList.remove("speaking");
    state.speaking = false;
    state.speakingMode = "idle_carousel";
    startIdleCarousel(true, xfadeMs || IDLE_RETURN_XFADE_MS);
  }

  function scheduleTailReturn() {
    cancelTailHold();
    var seq = state.idleCarouselSequence || [];
    if (seq.length) {
      var firstPanel = resolvePanelById(seq[0]);
      if (firstPanel) prebufferInactive(firstPanel.src);
    }
    state.tailTimer = setTimeout(function () {
      state.tailTimer = null;
      if (!state.speaking) {
        startIdleCarousel(true, IDLE_RETURN_XFADE_MS);
      }
    }, IDLE_TAIL_HOLD_MS);
  }

  function playPanelById(panelId, holdMs) {
    cancelTailHold();
    cancelManualPreviewTimer();
    if (panelId === "idle") {
      playIdle(IDLE_RETURN_XFADE_MS);
      return null;
    }
    if (panelId === "hanfu_speaking_30s" || panelId === "modern_speaking_30s" || panelId === "speaking_30s") {
      return playSpeaking30s(CROSSFADE_MS);
    }
    stopIdleCarousel();
    var cfg = getWardrobeConfig();
    var panel = cfg.panels.find(function (p) { return p.id === panelId; }) || cfg.panels[0];
    if (!panel) return null;
    state.lastPanelId = panel.id;
    swapVideo(panel.src, panel, CROSSFADE_MS);
    preloadUpcoming(panel.id);
    if (holdMs && holdMs > 0) {
      state.manualPreviewTimer = setTimeout(function () {
        state.manualPreviewTimer = null;
        if (!state.speaking) {
          startIdleCarousel(false, IDLE_RETURN_XFADE_MS);
        }
      }, holdMs);
    }
    return panel;
  }

  function playTimeline(timelineItems) {
    var list = Array.isArray(timelineItems) ? timelineItems.filter(Boolean) : [];
    state.lastTimeline = list.slice();
    return playSpeaking30s(CROSSFADE_MS);
  }

  function setWardrobe(wId) {
    var next = wId === "modern" ? "modern" : "hanfu";
    state.wardrobe = next;
    try { localStorage.setItem(WARDROBE_KEY, next); } catch (_) {}
    var cfg = getWardrobeConfig(next);
    var ctx = state.lastContext || {};
    var plan = buildIdleContextCarousel(ctx.replyText, ctx.userText, ctx.explicitIntent, next);
    state.idleCarouselTheme = plan.theme;
    state.idleCarouselSequence = plan.sequence;
    state.idleCarouselIndex = 0;

    prewarmSpeakingVideo(next);
    cancelTailHold();
    cancelManualPreviewTimer();
    stopIdleCarousel();

    if (state.speaking) {
      playSpeaking30s(IDLE_RETURN_XFADE_MS);
    } else {
      startIdleCarousel(true, IDLE_RETURN_XFADE_MS);
    }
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
    cancelTailHold();
    if (state.fallbackSpeakTimer) {
      clearTimeout(state.fallbackSpeakTimer);
      state.fallbackSpeakTimer = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    state.speaking = false;
    state.speakingMode = "idle_carousel";
    if (rootEl) rootEl.classList.remove("speaking");
  }

  function speakText(text, onEnd, minDurationMs, opts) {
    if (state.fallbackSpeakTimer) {
      clearTimeout(state.fallbackSpeakTimer);
      state.fallbackSpeakTimer = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    cancelTailHold();
    cancelManualPreviewTimer();
    stopIdleCarousel();

    var options = opts || {};
    state.speaking = true;
    if (rootEl) rootEl.classList.add("speaking");

    if (options.keepPanelId) {
      playPanelById(options.keepPanelId);
    } else {
      playSpeaking30s(CROSSFADE_MS);
    }

    var startedAt = Date.now();
    var MIN_SPEAK_MS = Math.max(3800, Number(minDurationMs) || 0);

    function completeFinish() {
      state.speaking = false;
      state.speakingMode = "idle_carousel";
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

  // 初始化：剛進站無對話時播 welcome_relax 5 支 6 秒情境輪播，並於專屬預載槽預熱 30 秒說話長片
  var bootPlan = buildIdleContextCarousel("", "", "", state.wardrobe);
  state.idleCarouselTheme = bootPlan.theme;
  state.idleCarouselSequence = bootPlan.sequence;
  state.idleCarouselIndex = 0;
  var bootPanel = resolvePanelById(state.idleCarouselSequence[0]) || getWardrobeConfig(state.wardrobe).panels[0];
  if (videoA && bootPanel) {
    videoA.src = bootPanel.src;
    videoA.load();
    state.activePanelId = bootPanel.id;
    renderHud(bootPanel);
  }
  prewarmSpeakingVideo(state.wardrobe);
  scheduleNextIdleCarouselClip();
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();

  window.XIAOQING_STAGE = {
    getState: function () { return state; },
    getWardrobeConfig: getWardrobeConfig,
    setWardrobe: setWardrobe,
    toggleWardrobe: function () { return setWardrobe(state.wardrobe === "hanfu" ? "modern" : "hanfu"); },
    playPanelById: playPanelById,
    playSpeaking30s: playSpeaking30s,
    playTimeline: playTimeline,
    playIdle: playIdle,
    updateIdleContext: updateIdleContext,
    buildIdleContextCarousel: buildIdleContextCarousel,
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
