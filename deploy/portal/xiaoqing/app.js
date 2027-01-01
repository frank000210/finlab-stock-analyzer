// 小晴線上版：純公網獨立劇院互動、抽屜控制、語音辨識、免費開箱模式與 BYOK Gemini
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  var stage = window.XIAOQING_STAGE;
  if (!data || !stage) return;

  var travelMod = window.XIAOQING_TRAVEL || null;
  var singingMod = window.XIAOQING_SINGING || null;
  var readerMod = window.XIAOQING_READER || null;
  var KEY_STORAGE = "xiaoqing_byok_gemini_key";
  var MODEL_STORAGE = "xiaoqing_byok_live_model";
  var PERSONA_STORAGE = "xiaoqing_persona_preset";
  var TRANSLATE_SOURCE_STORAGE = "xiaoqing_translate_source_lang";
  var TRANSLATE_LANG_STORAGE = "xiaoqing_translate_target_lang";
  var VALID_LIVE_MODELS = ["gemini-3.8-live", "gemini-4-live", "gemini-4-live-translate"];
  var TRANSLATE_LANG_LABELS = {
    auto: "自動偵測 (Auto)",
    "zh-TW": "繁體中文 (台灣)",
    ja: "日文 (日本語)",
    en: "英文 (English)",
    ko: "韓文 (한국어)",
    es: "西班牙文 (Español)",
    fr: "法文 (Français)",
    de: "德文 (Deutsch)"
  };
  var DEDUP_WINDOW_MS = 2500;

  var $ = function (id) { return document.getElementById(id); };
  var portraitFrame = $("portraitFrame");
  var btnMic = $("btnMic");
  var btnStop = $("btnStop");
  var orbWrap = $("orbWrap");
  var micMiniFill = $("micMiniFill");
  var micMiniDot = $("micMiniDot");
  var micWhisper = $("micWhisper");
  var subtitleText = $("subtitleText");
  var relayPill = $("relayPill");
  var relayPillText = $("relayPillText");

  var liveTranscriptRail = $("liveTranscriptRail");
  var btnRailHandle = $("btnRailHandle");
  var btnRailClose = $("btnRailClose");
  var railScroll = $("transcriptRailScroll");
  var btnRailClear = $("btnRailClear");
  var railChatForm = $("railChatForm");
  var railChatInput = $("railChatInput");
  var chatScroll = $("chatScroll");
  var chatForm = $("chatForm");
  var chatInput = $("chatInput");
  var btnClear = $("btnClear");

  var tabQuick = $("tabQuick");
  var tabChat = $("tabChat");
  var tabSettings = $("tabSettings");
  var tabSinging = $("tabSinging");
  var tabReader = $("tabReader");
  var dotSettings = $("dotSettings");
  var speakerPill = $("speakerPill");
  var btnQuickCharacter = $("btnQuickCharacter");
  var quickCharIcon = $("quickCharIcon");
  var quickCharLabel = $("quickCharLabel");
  var btnStageMode = $("btnStageMode");
  var stageModeIcon = $("stageModeIcon");
  var stageModeLabel = $("stageModeLabel");
  var coPortraitFrame = $("coPortraitFrame");
  var btnCharXiaoqing = $("btnCharXiaoqing");
  var btnCharXiaoshimei = $("btnCharXiaoshimei");
  var personaPresetSection = $("personaPresetSection");
  var btnPersonaGentle = $("btnPersonaGentle");
  var btnPersonaTsundere = $("btnPersonaTsundere");
  var btnPersonaAssistant = $("btnPersonaAssistant");
  var btnStageSingle = $("btnStageSingle");
  var btnStageDual = $("btnStageDual");
  var wardrobeSection = $("wardrobeSection");
  var btnQuickWardrobe = $("btnQuickWardrobe");
  var quickWardrobeIcon = $("quickWardrobeIcon");
  var quickWardrobeLabel = $("quickWardrobeLabel");

  var drawerQuick = $("drawerQuick");
  var drawerChat = $("drawerChat");
  var drawerSettings = $("drawerSettings");
  var drawerSoul = $("drawerSoul");
  var drawerSinging = $("drawerSinging");
  var drawerReader = $("drawerReader");
  var btnSoulPulse = $("btnSoulPulse");
  var soulDrawerBody = $("soulDrawerBody");
  var quickSceneList = $("quickSceneList");

  var modePill = $("modePill");
  var btnTtsToggle = $("btnTtsToggle");
  var btnWardrobeHanfu = $("btnWardrobeHanfu");
  var btnWardrobeModern = $("btnWardrobeModern");
  var byokKeyInput = $("byokKeyInput");
  var btnByokSave = $("btnByokSave");
  var btnByokClear = $("btnByokClear");
  var byokStatus = $("byokStatus");
  var liveModelSelect = $("liveModelSelect");
  var translateLangRow = $("translateLangRow");
  var translateSourceLangSelect = $("translateSourceLangSelect");
  var btnSwapTranslateLang = $("btnSwapTranslateLang");
  var translateLangSelect = $("translateLangSelect");
  var settingsTranslateShortcuts = $("settingsTranslateShortcuts");
  var btnOpenTravelPanel = $("btnOpenTravelPanel");
  var btnTravelMode = $("btnTravelMode");
  var liveModelErrorRow = $("liveModelErrorRow");
  var liveModelErrorText = $("liveModelErrorText");
  var btnFallbackG38 = $("btnFallbackG38");
  var storyboardHeading = $("storyboardHeading");
  var chkPreviewSpeak = $("chkPreviewSpeak");
  var storyboardGroups = $("storyboardGroups");

  var history = [];
  var openDrawerId = null;
  var mobileRailOpen = false;

  function isMobileViewport() {
    return window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
  }

  function setMobileRailOpen(open) {
    mobileRailOpen = !!open;
    if (liveTranscriptRail) {
      liveTranscriptRail.classList.toggle("rail-open", mobileRailOpen);
    }
    if (btnRailHandle) {
      btnRailHandle.setAttribute("aria-expanded", mobileRailOpen ? "true" : "false");
    }
    if (tabChat && isMobileViewport()) {
      tabChat.classList.toggle("active", mobileRailOpen);
    }
    if (mobileRailOpen) {
      if (openDrawerId) setDrawer(null);
      if (railScroll) railScroll.scrollTop = railScroll.scrollHeight;
    }
  }

  var GROUP_TITLES = {
    daily: "優雅日常 6 支（6.0s 電影級）",
    cute: "可愛撒嬌 6 支（6.0s 電影級）",
    emotion: "情緒互動 6 支（6.0s 電影級）",
    grace: "仙氣收尾 6 支（6.0s 電影級）",
    modern_flow: "Google Flow 電影級 8 支（6.0s 全動態）"
  };

  function getByokKey() {
    try { return (localStorage.getItem(KEY_STORAGE) || "").trim(); } catch (_) { return ""; }
  }

  function getSelectedLiveModel() {
    try {
      var m = (localStorage.getItem(MODEL_STORAGE) || "").trim();
      return VALID_LIVE_MODELS.indexOf(m) >= 0 ? m : "gemini-3.8-live";
    } catch (_) {
      return "gemini-3.8-live";
    }
  }

  function setSelectedLiveModel(modelId) {
    var clean = VALID_LIVE_MODELS.indexOf(modelId) >= 0 ? modelId : "gemini-3.8-live";
    try { localStorage.setItem(MODEL_STORAGE, clean); } catch (_) {}
    return clean;
  }

  function getTranslateSourceLang() {
    if (travelMod) return travelMod.getSourceLang();
    try {
      var lang = (localStorage.getItem(TRANSLATE_SOURCE_STORAGE) || "").trim();
      return TRANSLATE_LANG_LABELS[lang] ? lang : "zh-TW";
    } catch (_) {
      return "zh-TW";
    }
  }

  function setTranslateSourceLang(langCode) {
    if (travelMod) return travelMod.setSourceLang(langCode);
    var clean = TRANSLATE_LANG_LABELS[langCode] ? langCode : "zh-TW";
    try { localStorage.setItem(TRANSLATE_SOURCE_STORAGE, clean); } catch (_) {}
    return clean;
  }

  function getTranslateTargetLang() {
    if (travelMod) return travelMod.getTargetLang();
    try {
      var lang = (localStorage.getItem(TRANSLATE_LANG_STORAGE) || "").trim();
      return (TRANSLATE_LANG_LABELS[lang] && lang !== "auto") ? lang : "ja";
    } catch (_) {
      return "ja";
    }
  }

  function setTranslateTargetLang(langCode) {
    if (travelMod) return travelMod.setTargetLang(langCode);
    var clean = (TRANSLATE_LANG_LABELS[langCode] && langCode !== "auto") ? langCode : "ja";
    try { localStorage.setItem(TRANSLATE_LANG_STORAGE, clean); } catch (_) {}
    return clean;
  }

  function setLiveModelError(msg) {
    if (!liveModelErrorRow || !liveModelErrorText) return;
    var clean = String(msg || "").trim();
    liveModelErrorText.textContent = clean ? ("⚠️ " + clean) : "";
    liveModelErrorRow.classList.toggle("show", !!clean && getSelectedLiveModel() !== "gemini-3.8-live");
  }

  function formatTime(d) {
    var dt = d instanceof Date ? d : new Date();
    var hh = String(dt.getHours()).padStart(2, "0");
    var mm = String(dt.getMinutes()).padStart(2, "0");
    var ss = String(dt.getSeconds()).padStart(2, "0");
    return hh + ":" + mm + ":" + ss;
  }

  function showWhisper(msg, warn) {
    if (!micWhisper) return;
    micWhisper.textContent = msg || "";
    micWhisper.classList.toggle("warn", !!warn);
    micWhisper.classList.toggle("show", !!msg);
  }

  function setRelay(msg) {
    if (!relayPill || !relayPillText) return;
    relayPillText.textContent = msg || "";
    relayPill.classList.toggle("show", !!msg);
  }

  function setDrawer(id) {
    openDrawerId = openDrawerId === id ? null : id;
    if (openDrawerId && isMobileViewport() && mobileRailOpen) {
      setMobileRailOpen(false);
    }
    var map = [
      { id: "drawerQuick", el: drawerQuick, tab: tabQuick },
      { id: "drawerChat", el: drawerChat, tab: tabChat },
      { id: "drawerSettings", el: drawerSettings, tab: tabSettings },
      { id: "drawerSoul", el: drawerSoul, tab: btnSoulPulse },
      { id: "drawerSinging", el: drawerSinging, tab: tabSinging },
      { id: "drawerReader", el: drawerReader, tab: tabReader }
    ];
    map.forEach(function (item) {
      var on = openDrawerId === item.id;
      if (item.el) item.el.classList.toggle("open", on);
      if (item.tab) item.tab.classList.toggle("active", on);
    });
    if (!openDrawerId && tabChat && isMobileViewport()) {
      tabChat.classList.toggle("active", mobileRailOpen);
    }
    if (openDrawerId === "drawerChat" && chatInput) chatInput.focus();
    if (openDrawerId === "drawerSettings" && byokKeyInput) byokKeyInput.value = getByokKey();
    if (openDrawerId === "drawerSoul") renderSoulDrawer();
    if (singingCtrl) singingCtrl.setDrawerOpen(openDrawerId === "drawerSinging");
    if (readerCtrl) readerCtrl.setDrawerOpen(openDrawerId === "drawerReader");
  }

  function renderHistory() {
    if (railScroll) {
      railScroll.innerHTML = "";
      if (!history.length) {
        var empty = document.createElement("div");
        empty.className = "rail-empty";
        empty.textContent = "目前還沒有對話紀錄。點中央光球說話，或點左下角開始互動。";
        railScroll.appendChild(empty);
      } else {
        history.forEach(function (m) {
          var item = document.createElement("div");
          item.className = "rail-item " + m.role;
          var who = document.createElement("div");
          who.className = "rail-who";
          var timeEl = document.createElement("span");
          timeEl.className = "msg-time";
          timeEl.textContent = m.time || formatTime();
          var nameEl = document.createElement("span");
          nameEl.textContent = m.role === "user" ? "你" : "小晴";
          who.appendChild(timeEl);
          who.appendChild(nameEl);
          var bub = document.createElement("div");
          bub.className = "rail-bubble";
          bub.textContent = m.text;
          item.appendChild(who);
          item.appendChild(bub);
          railScroll.appendChild(item);
        });
        railScroll.scrollTop = railScroll.scrollHeight;
      }
    }
    if (chatScroll) {
      chatScroll.innerHTML = "";
      history.forEach(function (m) {
        var item = document.createElement("div");
        item.className = "chat-item " + m.role;
        var meta = document.createElement("div");
        meta.className = "chat-meta";
        var timeEl = document.createElement("span");
        timeEl.className = "msg-time";
        timeEl.textContent = m.time || formatTime();
        var nameEl = document.createElement("span");
        nameEl.textContent = m.role === "user" ? "你" : "小晴";
        meta.appendChild(timeEl);
        meta.appendChild(nameEl);
        var bub = document.createElement("div");
        bub.className = "chat-bubble";
        bub.textContent = m.text;
        item.appendChild(meta);
        item.appendChild(bub);
        chatScroll.appendChild(item);
      });
      chatScroll.scrollTop = chatScroll.scrollHeight;
    }
  }

  function addMessage(role, text) {
    var clean = String(text || "").trim();
    if (!clean) return false;
    var now = Date.now();
    for (var i = history.length - 1; i >= 0; i--) {
      if (history[i].role === role) {
        if (history[i].text === clean && (now - (history[i].ts || 0)) < DEDUP_WINDOW_MS) {
          return false;
        }
        break;
      }
    }
    history.push({ role: role, text: clean, time: formatTime(new Date(now)), ts: now });
    if (history.length > 40) history.shift();
    renderHistory();
    return true;
  }

  function renderSettingsShortcuts() {
    if (!settingsTranslateShortcuts || !travelMod) return;
    var src = getTranslateSourceLang();
    var dst = getTranslateTargetLang();
    settingsTranslateShortcuts.innerHTML = "";
    travelMod.SHORTCUTS.forEach(function (sc) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "travel-shortcut-btn";
      var isPair = (src === sc.a && dst === sc.b) || (src === sc.b && dst === sc.a);
      b.classList.toggle("active", isPair);
      b.textContent = sc.label;
      b.addEventListener("click", function () {
        if (travelCtrl) {
          travelCtrl.applyShortcut(sc.a, sc.b);
        } else {
          setTranslateSourceLang(sc.a);
          setTranslateTargetLang(sc.b);
          updateModeBadges();
        }
      });
      settingsTranslateShortcuts.appendChild(b);
    });
  }

  function updateModeBadges() {
    var hasKey = !!getByokKey();
    var modelId = getSelectedLiveModel();
    var sourceLang = getTranslateSourceLang();
    var targetLang = getTranslateTargetLang();
    var isTranslate = modelId === "gemini-4-live-translate";
    if (liveModelSelect && liveModelSelect.value !== modelId) {
      liveModelSelect.value = modelId;
    }
    if (translateSourceLangSelect && translateSourceLangSelect.value !== sourceLang) {
      translateSourceLangSelect.value = sourceLang;
    }
    if (translateLangSelect && translateLangSelect.value !== targetLang) {
      translateLangSelect.value = targetLang;
    }
    if (translateLangRow) {
      translateLangRow.style.display = isTranslate ? "flex" : "none";
    }
    if (btnTravelMode) {
      btnTravelMode.classList.toggle("active", !!(travelCtrl && travelCtrl.isOpen()));
    }
    renderSettingsShortcuts();
    if (liveModelErrorRow && modelId === "gemini-3.8-live") {
      liveModelErrorRow.classList.remove("show");
    }
    if (modePill) {
      if (!hasKey) {
        modePill.textContent = "🛡️ 免費開箱模式 · 零扣費";
      } else if (isTranslate) {
        modePill.textContent = "🌐 BYOK · 口譯 (" + sourceLang + "→" + targetLang + ")";
      } else {
        modePill.textContent = "🔑 BYOK · " + modelId;
      }
    }
    if (byokStatus) {
      if (!hasKey) {
        byokStatus.textContent = "未設定 Key，目前使用免費開箱模式（切換模型於設定 Key 後生效）。";
      } else if (isTranslate) {
        byokStatus.textContent = "已啟用即時翻譯（" + (TRANSLATE_LANG_LABELS[sourceLang] || sourceLang) + " → " + (TRANSLATE_LANG_LABELS[targetLang] || targetLang) + "）。";
      } else {
        byokStatus.textContent = "已啟用個人 Gemini Key（Live 模型：" + modelId + " · Zephyr 鎖定）。";
      }
    }
    if (dotSettings) {
      dotSettings.classList.toggle("show", hasKey);
    }
  }

  function getPersonaPresetId() {
    var list = data.personaPresets || [];
    try {
      var saved = localStorage.getItem(PERSONA_STORAGE);
      if (saved && list.some(function (p) { return p.id === saved; })) return saved;
    } catch (_) {}
    return "gentle_daily";
  }

  function getActivePersonaPreset() {
    var pid = getPersonaPresetId();
    var list = data.personaPresets || [];
    return list.find(function (p) { return p.id === pid; }) || list[0] || {
      id: "gentle_daily",
      label: "溫柔日常",
      title: "小晴・賽博女友語音伴侶",
      switchReply: "好喔，已經切換成溫柔日常模式。",
      systemPrompt: "你是小晴，Frank 沉穩溫柔的台灣繁體中文語音伴侶。請用 1 到 2 句自然溫暖的台灣繁體中文回覆（20 到 50 字），不加反問句。"
    };
  }

  function getActiveCharacter() {
    var cid = stage.getState().character || "xiaoqing";
    return (stage.getCharacterConfig && stage.getCharacterConfig(cid)) || { id: "xiaoqing", name: "小晴", emoji: "🌸", liveVoice: "Zephyr", supportsWardrobe: true };
  }

  function renderPersonaUI() {
    var cid = stage.getState().character || "xiaoqing";
    var sm = stage.getState().stageMode || "single";
    var show = cid === "xiaoqing" || sm === "dual";
    if (personaPresetSection) personaPresetSection.style.display = show ? "" : "none";
    var pid = getPersonaPresetId();
    if (btnPersonaGentle) btnPersonaGentle.classList.toggle("active", pid === "gentle_daily");
    if (btnPersonaTsundere) btnPersonaTsundere.classList.toggle("active", pid === "tsundere_ojou");
    if (btnPersonaAssistant) btnPersonaAssistant.classList.toggle("active", pid === "calm_assistant");
  }

  function renderStageModeUI() {
    var sm = stage.getState().stageMode || "single";
    var isDual = sm === "dual";
    if (btnStageMode) btnStageMode.classList.toggle("active", isDual);
    if (stageModeIcon) stageModeIcon.textContent = isDual ? "👥" : "👤";
    if (stageModeLabel) stageModeLabel.textContent = isDual ? "雙人" : "單人";
    if (btnStageSingle) btnStageSingle.classList.toggle("active", !isDual);
    if (btnStageDual) btnStageDual.classList.toggle("active", isDual);
    renderPersonaUI();
  }

  function renderCharacterUI() {
    var ch = getActiveCharacter();
    var isXq = ch.id === "xiaoqing";
    var nextCh = isXq ? { id: "xiaoshimei", name: "小師妹", emoji: "🪷" } : { id: "xiaoqing", name: "小晴", emoji: "🌸" };
    if (btnQuickCharacter) {
      btnQuickCharacter.classList.toggle("xiaoshimei", !isXq);
      btnQuickCharacter.dataset.character = nextCh.id;
      btnQuickCharacter.title = "目前：" + ch.name + "（點一下切換為 " + nextCh.name + "）";
    }
    if (quickCharIcon) quickCharIcon.textContent = nextCh.emoji;
    if (quickCharLabel) quickCharLabel.textContent = nextCh.name;
    if (btnCharXiaoqing) btnCharXiaoqing.classList.toggle("active", isXq);
    if (btnCharXiaoshimei) btnCharXiaoshimei.classList.toggle("active", !isXq);
    if (btnQuickWardrobe) btnQuickWardrobe.style.display = isXq ? "" : "none";
    if (wardrobeSection) wardrobeSection.style.display = isXq ? "" : "none";
    if (speakerPill && !stage.getState().speaking) speakerPill.textContent = ch.name;
    if (chatInput) chatInput.placeholder = "打字跟" + ch.name + "聊…";
    if (railChatInput) railChatInput.placeholder = "打字跟" + ch.name + "聊…";
    document.title = (stage.getState().stageMode === "dual")
      ? "小晴 × 小師妹・語音伴侶"
      : (isXq ? (getActivePersonaPreset().title || "小晴・賽博女友語音伴侶") : "小師妹・清冷仙俠語音伴侶");
    renderStageModeUI();
  }

  function renderWardrobeUI() {
    var ch = getActiveCharacter();
    var w = stage.getState().wardrobe;
    var isHanfu = w === "hanfu";
    if (btnQuickWardrobe) {
      btnQuickWardrobe.classList.toggle("modern", !isHanfu);
      btnQuickWardrobe.dataset.wardrobe = w;
    }
    if (quickWardrobeIcon) quickWardrobeIcon.textContent = isHanfu ? "👘" : "👔";
    if (quickWardrobeLabel) quickWardrobeLabel.textContent = isHanfu ? "古裝" : "現代";
    if (btnWardrobeHanfu) btnWardrobeHanfu.classList.toggle("active", isHanfu);
    if (btnWardrobeModern) btnWardrobeModern.classList.toggle("active", !isHanfu);
    if (ch.id === "xiaoshimei") {
      if (storyboardHeading) {
        storyboardHeading.textContent = "🎬 小師妹 " + ((ch.panels && ch.panels.length) || 6) + " 支清冷仙俠分鏡預覽";
      }
    } else {
      var cfg = stage.getWardrobeConfig(w);
      if (storyboardHeading) {
        storyboardHeading.textContent = isHanfu
          ? "🎬 白衣古裝 " + cfg.panels.length + " 支電影級分鏡預覽（6.0s 全動態）"
          : "🎬 現代黑襯衫 " + cfg.panels.length + " 支電影級分鏡預覽（6.0s 全動態）";
      }
    }
    renderCharacterUI();
    renderStoryboardGroups();
  }

  function renderStoryboardGroups() {
    if (!storyboardGroups) return;
    var ch = getActiveCharacter();
    if (ch.id === "xiaoshimei") {
      storyboardGroups.innerHTML = "";
      var smIdleRow = document.createElement("div");
      smIdleRow.className = "emo-row";
      smIdleRow.style.marginBottom = "6px";
      var smIdleBtn = document.createElement("button");
      smIdleBtn.type = "button";
      smIdleBtn.className = "emo-chip";
      smIdleBtn.textContent = "🪷 待命（小師妹）";
      smIdleBtn.addEventListener("click", function () {
        stage.stopSpeaking();
        stage.playIdle();
        if (subtitleText) subtitleText.textContent = "師兄，我在一旁靜靜守著。";
      });
      smIdleRow.appendChild(smIdleBtn);
      storyboardGroups.appendChild(smIdleRow);
      var smChips = document.createElement("div");
      smChips.className = "emo-row";
      (ch.panels || []).forEach(function (p) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "emo-chip";
        b.textContent = (p.emoji || "🪷") + " " + p.label;
        b.addEventListener("click", function () {
          stage.stopSpeaking();
          stage.playPanelById(p.id, 6200);
          if (subtitleText) subtitleText.textContent = p.phrase || "";
          if (chkPreviewSpeak && chkPreviewSpeak.checked && p.phrase) {
            stage.speakText(p.phrase, null, 3600, { keepPanelId: p.id, replyText: p.phrase });
          }
        });
        smChips.appendChild(b);
      });
      storyboardGroups.appendChild(smChips);
      return;
    }
    var cfg = stage.getWardrobeConfig();
    var isHanfu = cfg.id === "hanfu";
    storyboardGroups.innerHTML = "";

    var idleRow = document.createElement("div");
    idleRow.className = "emo-row";
    idleRow.style.marginBottom = "6px";
    var idleBtn = document.createElement("button");
    idleBtn.type = "button";
    idleBtn.className = "emo-chip";
    idleBtn.textContent = isHanfu ? "🙂 待命（白衣古裝）" : "🙂 待命（現代黑襯衫）";
    idleBtn.addEventListener("click", function () {
      stage.stopSpeaking();
      stage.playIdle();
      if (subtitleText) subtitleText.textContent = "待命中。有需要隨時叫我喔。";
    });
    idleRow.appendChild(idleBtn);
    storyboardGroups.appendChild(idleRow);

    var order = isHanfu ? ["daily", "cute", "emotion", "grace"] : ["modern_flow"];
    order.forEach(function (gId) {
      var items = cfg.panels.filter(function (p) { return p.group === gId; });
      if (!items.length) return;
      var title = document.createElement("div");
      title.className = "emo-group-title";
      title.textContent = GROUP_TITLES[gId] || gId;
      storyboardGroups.appendChild(title);

      var row = document.createElement("div");
      row.className = "emo-row";
      items.forEach(function (p, idx) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "emo-chip";
        b.textContent = p.emoji + " " + (idx + 1) + ". " + p.label;
        b.addEventListener("click", function () {
          if (subtitleText && p.phrase) subtitleText.textContent = p.phrase;
          if (chkPreviewSpeak && chkPreviewSpeak.checked && p.phrase) {
            stage.speakText(p.phrase, null, 3500, { keepPanelId: p.id });
          } else {
            stage.playPanelById(p.id, 6000);
          }
        });
        row.appendChild(b);
      });
      storyboardGroups.appendChild(row);
    });
  }

  var INTENT_TAG_RE = /(?:\[|【)\s*(?:INTENT|MOOD)\s*[:：]\s*([a-z_]+)\s*(?:\]|】)/gi;
  var NOISE_ONLY_RE = /^[\s\u200B-\u200D\uFEFF。，、！？?!.,…~～\-—·•'"「」『』()（）\[\]【】嗯啊呃喔哦欸唉呼唔]+$/;
  var SHORT_FILLER_RE = /^(?:嗯+|啊+|呃+|喔+|哦+|欸+|唉+|呼+|唔+|hm+|uh+|um+|ah+|er+)$/i;

  function isMeaningfulInput(raw, confidence) {
    var clean = String(raw || "").trim();
    if (!clean) return false;
    if (NOISE_ONLY_RE.test(clean)) return false;
    var stripped = clean.replace(/[\s\u200B-\u200D\uFEFF。，、！？?!.,…~～\-—·•'"「」『』()（）\[\]【】]/g, "");
    if (!stripped) return false;
    if (SHORT_FILLER_RE.test(stripped)) return false;
    if (typeof confidence === "number" && confidence > 0 && confidence < 0.25 && stripped.length <= 2) {
      return false;
    }
    return true;
  }

  function splitSentences(text) {
    var clean = String(text || "").trim();
    if (!clean) return [];
    var parts = clean.match(/[^。！？!?\n]+[。！？!?]*|[^\n]+/g) || [clean];
    var out = [];
    parts.forEach(function (p) {
      var s = p.trim();
      if (s) out.push(s);
    });
    return out;
  }

  function parseIntentSegments(rawText) {
    var raw = String(rawText || "").trim();
    if (!raw) return { displayText: "", segments: [] };

    var hasTags = false;
    var tagged = [];
    var re = new RegExp(INTENT_TAG_RE.source, "gi");
    var lastIdx = 0;
    var pendingIntent = null;
    var match;

    while ((match = re.exec(raw)) !== null) {
      hasTags = true;
      var before = raw.slice(lastIdx, match.index).trim();
      if (before) {
        splitSentences(before).forEach(function (s, idx) {
          tagged.push({ intent: idx === 0 ? pendingIntent : null, text: s });
        });
      }
      pendingIntent = String(match[1] || "").toLowerCase();
      lastIdx = re.lastIndex;
    }

    var tail = raw.slice(lastIdx).trim();
    if (tail) {
      splitSentences(tail).forEach(function (s, idx) {
        tagged.push({ intent: idx === 0 ? pendingIntent : null, text: s });
      });
    }

    if (!hasTags) {
      tagged = splitSentences(raw).map(function (s) {
        return { intent: null, text: s };
      });
    }

    var displayText = tagged.map(function (seg) { return seg.text; }).join("").trim();
    if (!displayText) {
      displayText = raw.replace(INTENT_TAG_RE, "").trim();
    }
    return { displayText: displayText, segments: tagged };
  }

  function estimateSegmentMs(text) {
    var len = String(text || "").replace(/\s+/g, "").length;
    return Math.max(1800, Math.min(6200, Math.round(len * 215 + 320)));
  }

  function buildReplyTimeline(segments, userText, forcedPanelId) {
    var rawItems = [];
    var offsetMs = 0;
    var list = segments && segments.length ? segments : [];

    list.forEach(function (seg, idx) {
      var res;
      if (seg.intent) {
        res = stage.classifySemantic(seg.text, idx === 0 ? userText : "", seg.intent, idx === 0 ? 0.65 : 0);
      } else if (idx === 0 && forcedPanelId) {
        var forced = stage.getWardrobeConfig().panels.find(function (p) { return p.id === forcedPanelId; });
        res = forced ? { intent: "forced", panel: forced, score: 100, source: "forced" } : stage.classifySemantic(seg.text, userText, null, 0.65);
      } else {
        res = stage.classifySemantic(seg.text, idx === 0 ? userText : "", null, idx === 0 ? 0.65 : 0);
      }
      var dur = estimateSegmentMs(seg.text);
      var panelId = res && res.panel ? res.panel.id : stage.getWardrobeConfig().defaultPanel;
      rawItems.push({
        text: seg.text,
        intent: res ? res.intent : "default",
        panelId: panelId,
        offsetMs: offsetMs,
        durationMs: dur
      });
      offsetMs += dur;
    });

    // 合併相鄰相同分鏡，避免同一支影片無謂重播
    var merged = [];
    rawItems.forEach(function (item) {
      var prev = merged.length ? merged[merged.length - 1] : null;
      if (prev && prev.panelId === item.panelId) {
        prev.text += item.text;
        prev.durationMs += item.durationMs;
      } else {
        merged.push(item);
      }
    });

    return { items: merged, totalDurationMs: Math.max(3800, offsetMs) };
  }

  function renderSoulUI() {
    var amb = stage.getAmbientInfo ? stage.getAmbientInfo() : { phaseEmoji: "🌙", phaseLabel: "深夜靜謐", moodLabel: "舒緩放鬆", breathSec: 8.4, generation: 7 };
    if (btnSoulPulse) {
      btnSoulPulse.textContent = amb.phaseEmoji + " Gen " + amb.generation;
      btnSoulPulse.title = "小晴心境微光：" + amb.phaseLabel + " · " + amb.moodLabel;
    }
    if (openDrawerId === "drawerSoul") renderSoulDrawer();
  }

  function renderSoulDrawer() {
    if (!soulDrawerBody) return;
    var amb = stage.getAmbientInfo ? stage.getAmbientInfo() : { phaseEmoji: "🌙", phaseLabel: "深夜靜謐", moodLabel: "舒緩放鬆", breathSec: 8.4, generation: 7 };
    var evo = data.evolutionSnapshot || { generation: 7, updatedDate: "2026-12-17", thought: "在螢幕旁安靜陪你。", highlights: [] };
    soulDrawerBody.innerHTML = "";

    var topCard = document.createElement("div");
    topCard.className = "soul-card";

    var metaRow = document.createElement("div");
    metaRow.className = "soul-meta-row";
    var pill = document.createElement("span");
    pill.className = "soul-pill";
    pill.textContent = amb.phaseEmoji + " " + amb.phaseLabel + " · " + amb.moodLabel;
    var genEl = document.createElement("span");
    genEl.className = "soul-gen-pill";
    genEl.textContent = "Gen " + evo.generation + " · 呼吸 " + amb.breathSec + "s";
    metaRow.appendChild(pill);
    metaRow.appendChild(genEl);
    topCard.appendChild(metaRow);

    var thought = document.createElement("div");
    thought.className = "soul-thought";
    thought.textContent = evo.thought || "微光已跟著晝夜與心境輕輕呼吸，安靜陪在螢幕旁。";
    topCard.appendChild(thought);

    var auraDesc = document.createElement("div");
    auraDesc.className = "soul-item-desc";
    auraDesc.textContent = "右側背景微光已開啟「心境 × 晝夜雙軸混色」：會隨台灣晝夜四時段與對話情緒柔和變色，不說話時僅播純傾聽關心分鏡。";
    topCard.appendChild(auraDesc);
    soulDrawerBody.appendChild(topCard);

    var listWrap = document.createElement("div");
    listWrap.className = "soul-list";
    (evo.highlights || []).forEach(function (h) {
      var card = document.createElement("div");
      card.className = "soul-card";
      var head = document.createElement("div");
      head.className = "soul-meta-row";
      var ttl = document.createElement("span");
      ttl.className = "soul-item-title";
      ttl.textContent = h.gen + " · " + h.title;
      var dt = document.createElement("span");
      dt.className = "soul-item-meta";
      dt.textContent = h.date || "";
      head.appendChild(ttl);
      head.appendChild(dt);
      var desc = document.createElement("div");
      desc.className = "soul-item-desc";
      desc.textContent = h.summary || "";
      card.appendChild(head);
      card.appendChild(desc);
      listWrap.appendChild(card);
    });
    soulDrawerBody.appendChild(listWrap);
  }

  function deliverReply(replyText, forcedPanelId, userText) {
    var parsed = parseIntentSegments(replyText);
    var cleanDisplay = parsed.displayText || "收到囉，我都在旁邊陪你。";
    if (subtitleText) subtitleText.textContent = cleanDisplay;
    addMessage("assistant", cleanDisplay);

    var timeline = buildReplyTimeline(parsed.segments, userText || "", forcedPanelId);
    var primaryIntent = null;
    for (var i = 0; i < parsed.segments.length; i++) {
      if (parsed.segments[i].intent) {
        primaryIntent = parsed.segments[i].intent;
        break;
      }
    }
    if (!primaryIntent && timeline.items.length && timeline.items[0].intent && timeline.items[0].intent !== "forced" && timeline.items[0].intent !== "default") {
      primaryIntent = timeline.items[0].intent;
    }
    if (stage.setMood) {
      stage.setMood(primaryIntent || "calm");
    }
    if (stage.updateIdleContext) {
      stage.updateIdleContext(cleanDisplay, userText || "", primaryIntent);
    }
    stage.speakText(cleanDisplay, null, timeline.totalDurationMs, {
      replyText: cleanDisplay,
      userText: userText || "",
      intent: primaryIntent || "",
      closingPanelId: forcedPanelId || null
    });
  }

  function switchCharacter(target, announce) {
    if (!stage.setCharacter) return;
    var ch = stage.setCharacter(target);
    renderWardrobeUI();
    var msg = ch.greeting || (ch.id === "xiaoshimei" ? "師兄，我在。有什麼事吩咐？" : "我在喔，回來陪你了。");
    if (speakerPill) speakerPill.textContent = ch.name;
    if (subtitleText) subtitleText.textContent = msg;
    if (announce) {
      addMessage("assistant", msg);
      stage.speakText(msg);
    }
    return ch;
  }

  function switchStageMode(target, announce) {
    if (!stage.setStageMode) return;
    var next = stage.setStageMode(target);
    renderStageModeUI();
    renderCharacterUI();
    if (announce) {
      var msg = next === "dual" ? "已開啟雙角色同台，我和小師妹都在這裡陪你。" : "已切回單角色聚焦模式。";
      if (subtitleText) subtitleText.textContent = msg;
      addMessage("assistant", msg);
    }
    return next;
  }

  function switchPersonaPreset(presetId, announce) {
    var list = data.personaPresets || [];
    var preset = list.find(function (p) { return p.id === presetId; });
    if (!preset) return null;
    try { localStorage.setItem(PERSONA_STORAGE, preset.id); } catch (_) {}
    renderPersonaUI();
    renderCharacterUI();
    var msg = preset.switchReply || ("已切換為「" + preset.label + "」模式，記憶與聲線完整保留。");
    if (subtitleText) subtitleText.textContent = msg;
    if (announce) {
      addMessage("assistant", msg);
      if (stage.getState().character === "xiaoqing") stage.speakText(msg);
    }
    return preset;
  }

  function switchWardrobe(target, announce) {
    var cfg = stage.setWardrobe(target);
    renderWardrobeUI();
    if (announce) {
      var msg = "已經換上" + cfg.label + "囉，這樣看起來喜歡嗎？";
      if (subtitleText) subtitleText.textContent = msg;
      addMessage("assistant", msg);
      if (stage.updateIdleContext) {
        stage.updateIdleContext(msg, "", "shy");
      }
      stage.speakText(msg);
    }
    return cfg;
  }

  var REALTIME_INFO_RE = /(?:股價|股票|台積電|2330|大盤|台股|加權指數|美股|那斯達克|道瓊|標普|ETF|0050|0056|漲停|跌停|漲跌|收盤價|開盤價|盤中|天氣|氣溫|幾度|下雨|降雨|颱風|氣象|空氣品質|新聞|頭條|快訊|最新消息|時事|匯率|美金|美元|日幣|日圓|歐元|比特幣|加密貨幣|金價|油價|比分|賽況|開獎|航班|路況|今天發生)/i;

  function isRealtimeInfoQuery(text) {
    return REALTIME_INFO_RE.test(String(text || ""));
  }

  var liveAudioCtx = null;
  var liveNextPlayTime = 0;
  var liveEchoLockUntil = 0;

  function ensureLiveAudioContext(sampleRate) {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!liveAudioCtx) {
      liveAudioCtx = new AudioCtx({ sampleRate: sampleRate || 24000 });
      liveNextPlayTime = 0;
    }
    if (liveAudioCtx.state === "suspended") {
      liveAudioCtx.resume().catch(function () {});
    }
    return liveAudioCtx;
  }

  var liveTailTimer = null;

  function scheduleExternalAudioFinish(replyText, userText, intent) {
    if (liveTailTimer) {
      clearTimeout(liveTailTimer);
      liveTailTimer = null;
    }
    var remainMs = Math.max(450, liveEchoLockUntil - Date.now() + 180);
    liveTailTimer = setTimeout(function () {
      liveTailTimer = null;
      if (stage.finishExternalSpeaking) {
        stage.finishExternalSpeaking({
          replyText: replyText || "",
          userText: userText || "",
          intent: intent || ""
        });
      } else {
        stage.playIdle();
      }
    }, remainMs);
  }

  function playPcm24kChunk(b64) {
    if (!stage.getState().ttsEnabled || !b64) return;
    if (!stage.getState().speaking && stage.playSpeakingScene) {
      stage.playSpeakingScene({ replyText: subtitleText ? subtitleText.textContent : "" });
    }
    var ctx = ensureLiveAudioContext(24000);
    if (!ctx) return;
    try {
      var bin = atob(b64);
      var len = bin.length;
      var samples = Math.floor(len / 2);
      if (samples <= 0) return;
      var buf = ctx.createBuffer(1, samples, 24000);
      var ch = buf.getChannelData(0);
      for (var i = 0; i < samples; i++) {
        var lo = bin.charCodeAt(i * 2);
        var hi = bin.charCodeAt(i * 2 + 1);
        var val = (hi << 8) | lo;
        if (val >= 0x8000) val -= 0x10000;
        ch[i] = val / 32768.0;
      }
      var src = ctx.createBufferSource();
      src.buffer = buf;
      var effRate = 1.0;
      if (window.XiaoqingVoiceFx && typeof window.XiaoqingVoiceFx.connectSource === "function") {
        var fxRes = window.XiaoqingVoiceFx.connectSource(ctx, src, ctx.destination);
        effRate = (fxRes && fxRes.effectiveRate) || 1.0;
      } else {
        src.connect(ctx.destination);
      }
      var now = ctx.currentTime;
      if (liveNextPlayTime < now) liveNextPlayTime = now + 0.02;
      src.start(liveNextPlayTime);
      liveNextPlayTime += buf.duration / effRate;
      var remainMs = Math.max(250, Math.round((liveNextPlayTime - now) * 1000) + 180);
      liveEchoLockUntil = Math.max(liveEchoLockUntil, Date.now() + remainMs);
    } catch (_) {}
  }

  function buildLiveSetupPayload(modelId, targetLang, sourceLang) {
    if (modelId === "gemini-4-live-translate") {
      if (travelMod) {
        return travelMod.buildTranslateLiveSetupPayload(sourceLang || getTranslateSourceLang(), targetLang);
      }
      var langName = TRANSLATE_LANG_LABELS[targetLang] || targetLang;
      return {
        setup: {
          model: "models/gemini-4-live-translate",
          systemInstruction: {
            parts: [{
              text: "你是專業即時口譯員小晴，請從「" + (TRANSLATE_LANG_LABELS[sourceLang] || sourceLang || "自動偵測") + "」精準口譯為「" + langName + "（" + targetLang + "）」，保留禮貌與旅遊日常口氣，只輸出翻譯結果。"
            }]
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          generationConfig: {
            responseModalities: ["AUDIO"],
            translationConfig: {
              targetLanguageCode: targetLang,
              echoTargetLanguage: false
            },
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: "Zephyr" }
              }
            }
          }
        }
      };
    }
    var activeCh = getActiveCharacter();
    var activePersona = getActivePersonaPreset();
    var sysText = activeCh.id === "xiaoshimei"
      ? (activeCh.systemPrompt || "你是「小師妹」，稱呼使用者「師兄」，清冷沉穩、外冷內暖，用 1 到 2 句台灣繁體中文短句回覆。")
      : (activePersona.systemPrompt || "你是小晴，Frank 沉穩溫柔的台灣繁體中文語音伴侶。請用 1 到 2 句自然溫暖的台灣繁體中文回覆（20 到 50 字），不加反問句。");
    var liveVoiceName = activeCh.id === "xiaoshimei" ? (activeCh.liveVoice || "Leda") : "Zephyr";
    return {
      setup: {
        model: "models/" + modelId,
        systemInstruction: {
          parts: [{ text: sysText }]
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            languageCode: "cmn-TW",
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: liveVoiceName }
            }
          }
        }
      }
    };
  }

  function askGeminiLiveTurn(text, apiKey, modelId) {
    return new Promise(function (resolve, reject) {
      var wsEndpoint = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + encodeURIComponent(apiKey);
      var socket;
      try {
        socket = new WebSocket(wsEndpoint);
      } catch (err) {
        reject(err);
        return;
      }
      var settled = false;
      var setupAcked = false;
      var outTranscript = [];
      var hasAudio = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          try { socket.close(); } catch (_) {}
          reject(new Error("Live WebSocket timeout"));
        }
      }, 15000);

      function finishOk(reply) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { socket.close(); } catch (_) {}
        resolve({ text: reply, playedAudio: hasAudio });
      }
      function finishErr(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { socket.close(); } catch (_) {}
        reject(err);
      }

      socket.onopen = function () {
        socket.send(JSON.stringify(buildLiveSetupPayload(modelId, getTranslateTargetLang(), getTranslateSourceLang())));
      };
      socket.onerror = function () {
        finishErr(new Error("Live WebSocket 連線失敗（" + modelId + "）"));
      };
      socket.onclose = function (ev) {
        if (!settled) {
          if (outTranscript.length) {
            finishOk(outTranscript.join("").trim());
          } else {
            finishErr(new Error("Live 連線關閉 (code=" + (ev && ev.code ? ev.code : 0) + ")"));
          }
        }
      };
      socket.onmessage = function (ev) {
        var handleRaw = function (rawStr) {
          var msg;
          try { msg = JSON.parse(rawStr); } catch (_) { return; }
          if (msg.setupComplete && !setupAcked) {
            setupAcked = true;
            socket.send(JSON.stringify({
              realtimeInput: { text: text }
            }));
            return;
          }
          var sc = msg.serverContent;
          if (!sc) return;
          if (sc.outputTranscription && sc.outputTranscription.text) {
            outTranscript.push(sc.outputTranscription.text);
          }
          if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
            sc.modelTurn.parts.forEach(function (part) {
              if (part.inlineData && part.inlineData.data) {
                hasAudio = true;
                playPcm24kChunk(part.inlineData.data);
              }
              if (part.text) {
                outTranscript.push(part.text);
              }
            });
          }
          if (sc.turnComplete) {
            finishOk(outTranscript.join("").trim() || "收到囉，我都在旁邊陪你。");
          }
        };
        if (typeof ev.data === "string") {
          handleRaw(ev.data);
        } else if (ev.data instanceof Blob) {
          ev.data.text().then(handleRaw).catch(function () {});
        }
      };
    });
  }

  async function askGeminiByok(text, apiKey, translateMode) {
    var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey);
    var sysPrompt;
    if (translateMode) {
      var sLang = getTranslateSourceLang();
      var tLang = getTranslateTargetLang();
      if (travelMod) {
        sysPrompt = travelMod.buildTranslateSystemInstruction(sLang, tLang);
      } else {
        var tLabel = TRANSLATE_LANG_LABELS[tLang] || tLang;
        sysPrompt = "你是專業即時口譯員。請將使用者輸入的內容精準口譯為「" + tLabel + "（" + tLang + "）」，只輸出翻譯結果，不要加任何說明或問候。";
      }
    } else {
      var intentList = Object.keys(data.intents || {}).join(", ");
      var byokCh = getActiveCharacter();
      var byokPersona = getActivePersonaPreset();
      var basePrompt = byokCh.id === "xiaoshimei"
        ? (byokCh.systemPrompt || "你是「小師妹」，固定稱呼使用者「師兄」，清冷沉穩、外冷內暖。")
        : (byokPersona.systemPrompt || "你是小晴，溫柔沉穩的台灣語音伴侶。");
      sysPrompt = basePrompt + " 不寫 markdown。請在每一句開頭加上情緒意圖標記 [INTENT:標籤]，標籤只能從以下挑選：" + intentList + "。";
    }
    var res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: sysPrompt }]
        },
        contents: [{ role: "user", parts: [{ text: text }] }]
      })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    var j = await res.json();
    var out = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].text;
    return (out || "[INTENT:listen]收到囉，我都在旁邊陪你。").trim();
  }

  async function handleUserInput(text, sceneObj) {
    var clean = String(text || "").trim();
    if (!isMeaningfulInput(clean)) return;
    if (!addMessage("user", clean)) return;

    if (readerCtrl && readerCtrl.tryHandleCommand(clean)) return;
    if (singingCtrl && singingCtrl.tryHandleCommand(clean)) return;
    if (/同時顯示雙角色|雙人模式|雙角色同台|兩個一起/.test(clean)) { switchStageMode("dual", true); return; }
    if (/單人模式|單角色聚焦|切回單角色/.test(clean)) { switchStageMode("single", true); return; }
    if (/叫小師妹|換小師妹|切到小師妹|切換小師妹/.test(clean)) { switchCharacter("xiaoshimei", true); return; }
    if (/換回小晴|叫小晴|切回小晴|切換小晴/.test(clean)) { switchCharacter("xiaoqing", true); return; }
    if (/(?:不要|別)(?:再|那麼|這麼)?(?:傲嬌|兇)|切換?溫柔|改溫柔/.test(clean)) { switchPersonaPreset("gentle_daily", true); return; }
    if (/切回?傲嬌|換回?傲嬌|傲嬌大小姐/.test(clean)) { switchPersonaPreset("tsundere_ojou", true); return; }
    if (/切換?特助|俐落特助|工作模式/.test(clean)) { switchPersonaPreset("calm_assistant", true); return; }
    if (stage.getState().character === "xiaoqing") {
      if (/換.*白衣|換.*古裝|穿古裝/.test(clean)) { switchWardrobe("hanfu", true); return; }
      if (/換.*現代|換.*黑襯衫|穿現代/.test(clean)) { switchWardrobe("modern", true); return; }
      if (/換裝|換一套|換衣服/.test(clean)) {
        switchWardrobe(stage.getState().wardrobe === "hanfu" ? "modern" : "hanfu", true);
        return;
      }
    }

    var wId = stage.getState().wardrobe;
    var apiKey = getByokKey();
    var modelId = getSelectedLiveModel();
    if (sceneObj && !apiKey) {
      deliverReply(sceneObj.reply, sceneObj[wId], clean);
      return;
    }
    if (apiKey) {
      if (modelId === "gemini-4-live-translate") {
        setRelay("🌐 翻譯中（" + getTranslateTargetLang() + "）…");
        try {
          var trReply = await askGeminiByok(clean, apiKey, true);
          setRelay("");
          setLiveModelError("");
          if (subtitleText) subtitleText.textContent = trReply;
          addMessage("assistant", trReply);
          stage.speakText(trReply, null, Math.max(2500, trReply.length * 140));
          return;
        } catch (err) {
          setRelay("");
          setLiveModelError("翻譯呼叫失敗：" + (err && err.message ? err.message : "請確認 Key 或網路"));
          if (byokStatus) byokStatus.textContent = "翻譯失敗，可於設定切換回 Gemini 3.8 Live。";
        }
      } else {
        setRelay("✨ " + modelId + " 思考中…");
        try {
          var liveRes = await askGeminiLiveTurn(clean, apiKey, modelId);
          setRelay("");
          setLiveModelError("");
          var liveClean = (liveRes && liveRes.text) || "收到囉，我都在旁邊陪你。";
          if (liveRes && liveRes.playedAudio) {
            if (subtitleText) subtitleText.textContent = liveClean;
            addMessage("assistant", liveClean);
            var liveSem = stage.classifySemantic(liveClean, clean, null, 0.55);
            var liveIntent = (liveSem && liveSem.intent !== "default" && liveSem.intent !== "panel_kw") ? liveSem.intent : "";
            if (stage.setMood) stage.setMood(liveIntent || "calm");
            if (stage.updateIdleContext) stage.updateIdleContext(liveClean, clean, liveIntent);
            if (stage.playSpeakingScene) {
              stage.playSpeakingScene({ replyText: liveClean, userText: clean, intent: liveIntent });
            }
            scheduleExternalAudioFinish(liveClean, clean, liveIntent);
          } else {
            deliverReply(liveClean, null, clean);
          }
          return;
        } catch (liveErr) {
          try {
            var aiReply = await askGeminiByok(clean, apiKey, false);
            setRelay("");
            setLiveModelError("");
            deliverReply(aiReply, null, clean);
            return;
          } catch (_) {
            setRelay("");
            var errMsg = (liveErr && liveErr.message) ? liveErr.message : "模型連線失敗";
            setLiveModelError(errMsg);
            if (byokStatus) byokStatus.textContent = "Gemini 呼叫失敗（" + errMsg + "），已退回免費開箱回覆。";
          }
        }
      }
    }

    if (isRealtimeInfoQuery(clean)) {
      var honestReply = "目前為免費開箱展示模式，無法即時連網查最新股價／天氣；點左下角 ⚙ 貼上你的免費 Gemini API Key，立刻就能啟用真 AI 對話喔！";
      var honestPanel = wId === "modern" ? "flow_video2_worried_to_bloom_6s" : "hanfu_04_explain_palm";
      deliverReply(honestReply, honestPanel, clean);
      return;
    }

    var semantic = stage.classifySemantic(clean, clean, null, 0.5);
    if (stage.getState().character === "xiaoshimei") {
      var smChar = getActiveCharacter();
      var smQr = smChar.quickReplies || {};
      var smKey = (semantic && semantic.intent && smQr[semantic.intent]) ? semantic.intent : "default";
      var smReply = smQr[smKey] || "嗯，師兄我在聽，有需要隨時吩咐。";
      deliverReply(smReply, null, clean);
      return;
    }
    var intentDef = semantic && data.intents ? data.intents[semantic.intent] : null;
    var replyText = (intentDef && intentDef.reply)
      || (semantic && semantic.panel && semantic.panel.phrase)
      || "我聽到你說的話了，慢慢來沒關係，我都在旁邊陪你。";
    deliverReply(replyText, semantic && semantic.panel ? semantic.panel.id : null, clean);
  }

  function renderQuickDrawer() {
    if (!quickSceneList) return;
    quickSceneList.innerHTML = "";
    data.quickScenes.forEach(function (scene) {
      if (scene.action === "toggle_wardrobe") return;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quick-chip-btn";
      btn.dataset.sceneId = scene.id;
      btn.textContent = scene.label;
      btn.addEventListener("click", function () {
        setDrawer(null);
        handleUserInput(scene.prompt, scene);
      });
      quickSceneList.appendChild(btn);
    });
  }

  // 語音辨識 / BYOK Gemini Live 串流（含 Gemini 4 Live 與 Gemini 4 Live Translate 即時語音口譯）
  var recognizer = null;
  var byokLiveSession = null;

  function downsampleFloat32ToInt16Base64(float32Arr, inRate, outRate) {
    var ratio = inRate / outRate;
    var outLen = Math.max(1, Math.floor(float32Arr.length / ratio));
    var buf = new ArrayBuffer(outLen * 2);
    var view = new DataView(buf);
    for (var i = 0; i < outLen; i++) {
      var idx = Math.min(float32Arr.length - 1, Math.floor(i * ratio));
      var s = Math.max(-1, Math.min(1, float32Arr[idx]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    var bytes = new Uint8Array(buf);
    var bin = "";
    for (var j = 0; j < bytes.length; j++) bin += String.fromCharCode(bytes[j]);
    return btoa(bin);
  }

  function stopByokLiveMic() {
    if (!byokLiveSession) return;
    var sess = byokLiveSession;
    byokLiveSession = null;
    try { if (sess.processor) sess.processor.disconnect(); } catch (_) {}
    try { if (sess.source) sess.source.disconnect(); } catch (_) {}
    try { if (sess.stream) sess.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
    try { if (sess.ctx && sess.ctx.state !== "closed") sess.ctx.close(); } catch (_) {}
    try { if (sess.ws && sess.ws.readyState <= 1) sess.ws.close(); } catch (_) {}
  }

  function startByokLiveMic(apiKey) {
    var modelId = getSelectedLiveModel();
    var wsEndpoint = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + encodeURIComponent(apiKey);
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return false;
    }
    var sess = { ws: null, ctx: null, stream: null, source: null, processor: null, ready: false, inBuf: [], outBuf: [] };
    byokLiveSession = sess;
    stage.setListening(true);
    if (btnMic) { btnMic.classList.add("mic-active"); btnMic.setAttribute("aria-pressed", "true"); }
    showWhisper(modelId === "gemini-4-live-translate" ? "即時翻譯連線中…" : (modelId + " 連線中…"));

    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (byokLiveSession !== sess) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      sess.stream = stream;
      var ctx = new AudioCtx();
      sess.ctx = ctx;
      var ws = new WebSocket(wsEndpoint);
      sess.ws = ws;
      ws.onopen = function () {
        if (byokLiveSession !== sess) return;
        ws.send(JSON.stringify(buildLiveSetupPayload(modelId, getTranslateTargetLang(), getTranslateSourceLang())));
      };
      ws.onerror = function () {
        if (byokLiveSession !== sess) return;
        setLiveModelError("Live 語音連線失敗（" + modelId + "）");
        stopListening();
        showWhisper("Live 連線失敗，可切回 3.8 Live", true);
      };
      ws.onclose = function () {
        if (byokLiveSession === sess) {
          stopListening();
          showWhisper("");
        }
      };
      ws.onmessage = function (ev) {
        var handle = function (raw) {
          var msg;
          try { msg = JSON.parse(raw); } catch (_) { return; }
          if (msg.setupComplete && !sess.ready) {
            sess.ready = true;
            setLiveModelError("");
            showWhisper(modelId === "gemini-4-live-translate"
              ? ("即時口譯中（→" + getTranslateTargetLang() + "）")
              : ("Live 聆聽中（" + modelId + "）"));
            var src = ctx.createMediaStreamSource(stream);
            var proc = ctx.createScriptProcessor(4096, 1, 1);
            sess.source = src;
            sess.processor = proc;
            proc.onaudioprocess = function (e) {
              if (!sess.ready || byokLiveSession !== sess || ws.readyState !== 1) return;
              if (Date.now() < liveEchoLockUntil) return;
              var samples = e.inputBuffer.getChannelData(0);
              var sum = 0;
              for (var j = 0; j < samples.length; j++) sum += samples[j] * samples[j];
              var rms = Math.sqrt(sum / Math.max(1, samples.length));
              if (rms > 0.018 && stage.setUserSpeaking) {
                stage.setUserSpeaking(true, 650);
              }
              var b64 = downsampleFloat32ToInt16Base64(samples, ctx.sampleRate || 48000, 16000);
              ws.send(JSON.stringify({
                realtimeInput: { audio: { data: b64, mimeType: "audio/pcm;rate=16000" } }
              }));
            };
            src.connect(proc);
            proc.connect(ctx.destination);
            return;
          }
          var sc = msg.serverContent;
          if (!sc) return;
          if (sc.inputTranscription && sc.inputTranscription.text) {
            sess.inBuf.push(sc.inputTranscription.text);
            if (stage.setUserSpeaking) stage.setUserSpeaking(true, 900);
          }
          if (sc.outputTranscription && sc.outputTranscription.text) {
            sess.outBuf.push(sc.outputTranscription.text);
            if (subtitleText) subtitleText.textContent = sess.outBuf.join("").trim();
          }
          if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
            sc.modelTurn.parts.forEach(function (part) {
              if (part.inlineData && part.inlineData.data) {
                playPcm24kChunk(part.inlineData.data);
              }
            });
          }
          if (sc.turnComplete) {
            if (stage.setUserSpeaking) stage.setUserSpeaking(false);
            var uTxt = sess.inBuf.join("").trim();
            var aTxt = sess.outBuf.join("").trim();
            sess.inBuf = [];
            sess.outBuf = [];
            if (uTxt) addMessage("user", uTxt);
            if (aTxt) {
              addMessage("assistant", aTxt);
              if (subtitleText) subtitleText.textContent = aTxt;
            }
            var trSem = stage.classifySemantic(aTxt, uTxt, null, 0.55);
            var trIntent = (trSem && trSem.intent !== "default" && trSem.intent !== "panel_kw") ? trSem.intent : "";
            if (stage.setMood) stage.setMood(trIntent || "calm");
            if (stage.updateIdleContext) stage.updateIdleContext(aTxt, uTxt, trIntent);
            if (liveEchoLockUntil > Date.now() && stage.finishExternalSpeaking) {
              scheduleExternalAudioFinish(aTxt, uTxt, trIntent);
            }
          }
        };
        if (typeof ev.data === "string") handle(ev.data);
        else if (ev.data instanceof Blob) ev.data.text().then(handle).catch(function () {});
      };
    }).catch(function () {
      stopListening();
      showWhisper("麥克風未授權，可改點左下角 💬 打字", true);
      setTimeout(function () { showWhisper(""); }, 3200);
    });
    return true;
  }

  function stopListening() {
    stopByokLiveMic();
    if (recognizer) {
      var rec = recognizer;
      recognizer = null;
      rec.onstart = rec.onresult = rec.onerror = rec.onend = null;
      try { rec.stop(); } catch (_) {}
    }
    if (stage.setUserSpeaking) stage.setUserSpeaking(false);
    stage.setListening(false);
    if (btnMic) { btnMic.classList.remove("mic-active"); btnMic.setAttribute("aria-pressed", "false"); }
    if (micMiniFill) micMiniFill.style.width = "12%";
    if (micMiniDot) micMiniDot.style.left = "12%";
  }

  function toggleMic() {
    if (byokLiveSession || recognizer) { stopListening(); showWhisper(""); return; }
    var apiKey = getByokKey();
    if (apiKey && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      if (startByokLiveMic(apiKey)) return;
    }
    var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showWhisper("此瀏覽器不支援語音，請點左下角 💬 打字", true);
      setTimeout(function () { showWhisper(""); }, 3200);
      return;
    }
    var rec = new SpeechRec();
    recognizer = rec;
    rec.lang = "zh-TW";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = function () {
      if (recognizer !== rec) return;
      stage.setListening(true);
      if (btnMic) { btnMic.classList.add("mic-active"); btnMic.setAttribute("aria-pressed", "true"); }
      if (micMiniFill) micMiniFill.style.width = "68%";
      if (micMiniDot) micMiniDot.style.left = "68%";
      showWhisper("聆聽中…請說台灣中文");
    };
    rec.onsoundstart = rec.onspeechstart = function () {
      if (recognizer !== rec) return;
      if (stage.setUserSpeaking) stage.setUserSpeaking(true);
    };
    rec.onspeechend = rec.onsoundend = function () {
      if (recognizer !== rec) return;
      if (stage.setUserSpeaking) stage.setUserSpeaking(false);
    };
    rec.onresult = function (e) {
      if (recognizer !== rec) return;
      var best = e && e.results && e.results[0] && e.results[0][0] ? e.results[0][0] : null;
      var spoken = best ? best.transcript : "";
      var conf = best && typeof best.confidence === "number" ? best.confidence : 1;
      if (isMeaningfulInput(spoken, conf)) {
        handleUserInput(spoken);
      }
      // 空白、單一雜音符號或極低信心雜訊一律靜默略過，不觸發誤回覆
    };
    rec.onerror = function (e) {
      var err = e && e.error ? String(e.error) : "";
      stopListening();
      if (err === "not-allowed" || err === "service-not-allowed") {
        showWhisper("麥克風未授權，可改點左下角 💬 打字", true);
        setTimeout(function () { showWhisper(""); }, 3200);
        return;
      }
      // no-speech / aborted / audio-capture 一律靜默收尾，絕不主動發聲或彈出催促字幕
      showWhisper("");
    };
    rec.onend = function () {
      stopListening();
      showWhisper("");
    };
    try {
      rec.start();
    } catch (_) {
      stopListening();
      showWhisper("");
    }
  }

  // 事件綁定
  if (tabQuick) tabQuick.addEventListener("click", function () { setDrawer("drawerQuick"); });
  if (tabChat) {
    tabChat.addEventListener("click", function () {
      if (isMobileViewport()) {
        setMobileRailOpen(!mobileRailOpen);
      } else {
        setDrawer("drawerChat");
      }
    });
  }
  if (tabSettings) tabSettings.addEventListener("click", function () { setDrawer("drawerSettings"); });
  if (tabSinging) tabSinging.addEventListener("click", function () { setDrawer("drawerSinging"); });
  if (tabReader) tabReader.addEventListener("click", function () { setDrawer("drawerReader"); });
  if (btnSoulPulse) btnSoulPulse.addEventListener("click", function () { setDrawer("drawerSoul"); });
  window.addEventListener("xiaoqing:ambient", renderSoulUI);
  if (btnRailHandle) {
    btnRailHandle.addEventListener("click", function () {
      setMobileRailOpen(!mobileRailOpen);
    });
  }
  if (btnRailClose) {
    btnRailClose.addEventListener("click", function () {
      setMobileRailOpen(false);
    });
  }
  document.querySelectorAll(".drawer-close").forEach(function (btn) {
    btn.addEventListener("click", function () { setDrawer(null); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (openDrawerId) setDrawer(null);
      if (mobileRailOpen) setMobileRailOpen(false);
    }
  });

  if (btnMic) btnMic.addEventListener("click", toggleMic);
  if (orbWrap) {
    orbWrap.addEventListener("click", toggleMic);
    orbWrap.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleMic(); }
    });
  }
  if (btnStop) {
    btnStop.addEventListener("click", function () {
      if (liveTailTimer) {
        clearTimeout(liveTailTimer);
        liveTailTimer = null;
      }
      if (readerCtrl && readerCtrl.isActiveSession()) {
        readerCtrl.stop();
        if (speakerPill) speakerPill.textContent = "小晴";
        return;
      }
      if (singingCtrl && singingCtrl.isActiveSession()) {
        singingCtrl.stop(false);
        if (speakerPill) speakerPill.textContent = "小晴";
        return;
      }
      stopListening();
      stage.stopSpeaking();
      stage.playIdle();
      showWhisper("");
    });
  }
  if (portraitFrame) {
    portraitFrame.addEventListener("click", function () {
      var s = data.quickScenes[0];
      if (s) handleUserInput(s.prompt, s);
    });
  }
  if (btnQuickCharacter) {
    btnQuickCharacter.addEventListener("click", function () {
      var next = btnQuickCharacter.dataset.character || (stage.getState().character === "xiaoqing" ? "xiaoshimei" : "xiaoqing");
      switchCharacter(next, false);
    });
  }
  if (btnCharXiaoqing) btnCharXiaoqing.addEventListener("click", function () { switchCharacter("xiaoqing", false); });
  if (btnCharXiaoshimei) btnCharXiaoshimei.addEventListener("click", function () { switchCharacter("xiaoshimei", false); });
  if (coPortraitFrame) {
    coPortraitFrame.addEventListener("click", function () {
      if (stage.getState().stageMode === "dual") {
        switchCharacter(stage.getState().character === "xiaoqing" ? "xiaoshimei" : "xiaoqing", false);
      }
    });
  }
  if (btnStageMode) {
    btnStageMode.addEventListener("click", function () {
      switchStageMode(stage.getState().stageMode === "dual" ? "single" : "dual", false);
    });
  }
  if (btnStageSingle) btnStageSingle.addEventListener("click", function () { switchStageMode("single", false); });
  if (btnStageDual) btnStageDual.addEventListener("click", function () { switchStageMode("dual", false); });
  if (btnPersonaGentle) btnPersonaGentle.addEventListener("click", function () { switchPersonaPreset("gentle_daily", false); });
  if (btnPersonaTsundere) btnPersonaTsundere.addEventListener("click", function () { switchPersonaPreset("tsundere_ojou", false); });
  if (btnPersonaAssistant) btnPersonaAssistant.addEventListener("click", function () { switchPersonaPreset("calm_assistant", false); });

  if (btnQuickWardrobe) {
    btnQuickWardrobe.addEventListener("click", function () {
      switchWardrobe(stage.getState().wardrobe === "hanfu" ? "modern" : "hanfu", false);
    });
  }
  if (btnWardrobeHanfu) btnWardrobeHanfu.addEventListener("click", function () { switchWardrobe("hanfu", false); });
  if (btnWardrobeModern) btnWardrobeModern.addEventListener("click", function () { switchWardrobe("modern", false); });

  if (btnTtsToggle) {
    btnTtsToggle.addEventListener("click", function () {
      var next = !stage.getState().ttsEnabled;
      stage.setTtsEnabled(next);
      btnTtsToggle.textContent = next ? "🔊 台灣女聲：開" : "🔇 台灣女聲：關";
    });
  }
  if (btnByokSave && byokKeyInput) {
    btnByokSave.addEventListener("click", function () {
      try { localStorage.setItem(KEY_STORAGE, byokKeyInput.value.trim()); } catch (_) {}
      setLiveModelError("");
      updateModeBadges();
      if (travelCtrl && travelCtrl.isOpen()) travelCtrl.warmDualSessions();
    });
  }
  if (btnByokClear && byokKeyInput) {
    btnByokClear.addEventListener("click", function () {
      byokKeyInput.value = "";
      try { localStorage.removeItem(KEY_STORAGE); } catch (_) {}
      setLiveModelError("");
      updateModeBadges();
      if (travelCtrl && travelCtrl.isOpen()) travelCtrl.closeWarmSessions();
    });
  }
  if (liveModelSelect) {
    liveModelSelect.addEventListener("change", function () {
      var m = setSelectedLiveModel(liveModelSelect.value);
      setLiveModelError("");
      updateModeBadges();
      if (m === "gemini-4-live-translate") {
        if (subtitleText) {
          subtitleText.textContent = "已切換至 Gemini 4 Live Translate（" + getTranslateSourceLang() + " → " + getTranslateTargetLang() + "）。點「🌐 旅遊口譯」可進入雙向全螢幕。";
        }
      } else if (travelCtrl && travelCtrl.isOpen()) {
        travelCtrl.close();
      }
    });
  }
  if (translateSourceLangSelect) {
    translateSourceLangSelect.addEventListener("change", function () {
      setTranslateSourceLang(translateSourceLangSelect.value);
      updateModeBadges();
      if (travelCtrl) {
        travelCtrl.renderAll();
        if (travelCtrl.isOpen()) travelCtrl.warmDualSessions();
      }
    });
  }
  if (btnSwapTranslateLang) {
    btnSwapTranslateLang.addEventListener("click", function () {
      if (travelCtrl) {
        travelCtrl.swapLanguages();
      } else {
        var oldSrc = getTranslateSourceLang();
        var oldDst = getTranslateTargetLang();
        setTranslateSourceLang(oldDst);
        setTranslateTargetLang(oldSrc === "auto" ? "zh-TW" : oldSrc);
        updateModeBadges();
      }
    });
  }
  if (translateLangSelect) {
    translateLangSelect.addEventListener("change", function () {
      var lang = setTranslateTargetLang(translateLangSelect.value);
      updateModeBadges();
      if (travelCtrl) {
        travelCtrl.renderAll();
        if (travelCtrl.isOpen()) travelCtrl.warmDualSessions();
      }
      if (subtitleText && getSelectedLiveModel() === "gemini-4-live-translate") {
        subtitleText.textContent = "翻譯目標語言已設為：" + (TRANSLATE_LANG_LABELS[lang] || lang) + "。";
      }
    });
  }
  if (btnOpenTravelPanel) {
    btnOpenTravelPanel.addEventListener("click", function () {
      setDrawer(null);
      setSelectedLiveModel("gemini-4-live-translate");
      updateModeBadges();
      if (travelCtrl) travelCtrl.open();
    });
  }
  if (btnTravelMode) {
    btnTravelMode.addEventListener("click", function () {
      if (travelCtrl && travelCtrl.isOpen()) {
        travelCtrl.close();
        return;
      }
      if (openDrawerId) setDrawer(null);
      if (mobileRailOpen) setMobileRailOpen(false);
      setSelectedLiveModel("gemini-4-live-translate");
      updateModeBadges();
      if (travelCtrl) travelCtrl.open();
    });
  }
  if (btnFallbackG38) {
    btnFallbackG38.addEventListener("click", function () {
      setSelectedLiveModel("gemini-3.8-live");
      setLiveModelError("");
      if (travelCtrl && travelCtrl.isOpen()) travelCtrl.close();
      updateModeBadges();
      if (subtitleText) subtitleText.textContent = "已切回穩定版 Gemini 3.8 Live。";
    });
  }
  if (chatForm && chatInput) {
    chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = chatInput.value;
      chatInput.value = "";
      if (val.trim()) {
        handleUserInput(val);
      }
      chatInput.focus();
    });
  }
  if (railChatForm && railChatInput) {
    railChatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = railChatInput.value;
      railChatInput.value = "";
      if (val.trim()) {
        handleUserInput(val);
      }
      railChatInput.focus();
    });
  }
  function clearAllChat() { history = []; renderHistory(); }
  if (btnRailClear) btnRailClear.addEventListener("click", clearAllChat);
  if (btnClear) btnClear.addEventListener("click", clearAllChat);

  // 初始化旅遊雙向口譯控制器
  var travelCtrl = travelMod ? travelMod.createController({
    getByokKey: getByokKey,
    playPcm24kChunk: playPcm24kChunk,
    addMessage: addMessage,
    openSettings: function () {
      setDrawer("drawerSettings");
      if (byokKeyInput) byokKeyInput.focus();
    },
    onLanguagesChanged: function () {
      updateModeBadges();
    },
    onPanelToggle: function (open) {
      if (open) {
        stopListening();
        if (readerCtrl && readerCtrl.isActiveSession()) readerCtrl.stop();
        if (singingCtrl && singingCtrl.isActiveSession()) singingCtrl.stop(false);
      }
      updateModeBadges();
    }
  }) : null;

  var singingCtrl = singingMod ? singingMod.createController({
    onBeforeSing: function () {
      stopListening();
      if (readerCtrl && readerCtrl.isActiveSession()) readerCtrl.stop();
      if (travelCtrl && travelCtrl.isOpen()) travelCtrl.close();
    },
    onSubtitle: function (speaker, text) {
      if (speakerPill) speakerPill.textContent = speaker || "小晴";
      if (subtitleText) subtitleText.textContent = text;
    },
    onSongEnded: function (song) {
      var msg = "《" + song.title + "》唱完囉，還想再聽什麼呢？";
      if (speakerPill) speakerPill.textContent = "小晴";
      if (subtitleText) subtitleText.textContent = msg;
      addMessage("assistant", msg);
      if (stage.playClosingClip) {
        stage.playClosingClip({ intent: "finger_heart", replyText: msg });
      }
    }
  }) : null;

  var readerCtrl = readerMod ? readerMod.createController({
    openDrawer: function () {
      if (openDrawerId !== "drawerReader") setDrawer("drawerReader");
    },
    onBeforeRead: function () {
      stopListening();
      if (singingCtrl && singingCtrl.isActiveSession()) singingCtrl.stop(false);
      if (travelCtrl && travelCtrl.isOpen()) travelCtrl.close();
    },
    onSubtitle: function (speaker, text) {
      if (speakerPill) speakerPill.textContent = speaker || "小晴朗讀";
      if (subtitleText) subtitleText.textContent = text;
    },
    onEnded: function (item) {
      addMessage("assistant", "《" + item.title + "》朗讀完畢。");
    }
  }) : null;

  // 初始化
  renderQuickDrawer();
  renderWardrobeUI();
  renderHistory();
  updateModeBadges();
  renderSoulUI();
  if (singingCtrl) void singingCtrl.loadCatalog();
  if (readerCtrl) void readerCtrl.loadCatalog();
  if (window.XiaoqingVoiceFx && typeof window.XiaoqingVoiceFx.bindUI === "function") {
    window.XiaoqingVoiceFx.bindUI({ stage: stage });
  }

  window.XIAOQING_APP = {
    isMeaningfulInput: isMeaningfulInput,
    parseIntentSegments: parseIntentSegments,
    buildReplyTimeline: buildReplyTimeline,
    deliverReply: deliverReply,
    handleUserInput: handleUserInput,
    getHistory: function () { return history.slice(); },
    travel: travelCtrl,
    singing: singingCtrl,
    reader: readerCtrl
  };
})();
