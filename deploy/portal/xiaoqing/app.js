// 小晴線上版：對話邏輯、Web Speech 麥克風、一鍵情境與 BYOK Gemini 模式
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  var stage = window.XIAOQING_STAGE;
  if (!data || !stage) return;

  var KEY_STORAGE = "xiaoqing_byok_gemini_key";
  var rootEl = document.getElementById("cinema-root");
  var chatLog = document.getElementById("chat-log");
  var chatForm = document.getElementById("chat-form");
  var chatInput = document.getElementById("chat-input");
  var micBtn = document.getElementById("mic-btn");
  var orbHint = document.getElementById("orb-hint");
  var subtitleBox = document.getElementById("subtitle-box");
  var voiceStatus = document.getElementById("voice-status");
  var quickScenesEl = document.getElementById("quick-scenes");
  var wardrobeBtn = document.getElementById("wardrobe-toggle");
  var wardrobeBtnText = document.getElementById("wardrobe-toggle-text");
  var ttsBtn = document.getElementById("tts-toggle");
  var modePill = document.getElementById("mode-pill");

  var drawer = document.getElementById("settings-drawer");
  var drawerOpenBtn = document.getElementById("drawer-open-btn");
  var drawerCloseBtn = document.getElementById("drawer-close-btn");
  var drawerBackdrop = document.getElementById("drawer-backdrop");
  var byokInput = document.getElementById("byok-key-input");
  var byokSaveBtn = document.getElementById("byok-save-btn");
  var byokClearBtn = document.getElementById("byok-clear-btn");
  var byokStatus = document.getElementById("byok-status");
  var panelPicker = document.getElementById("panel-picker");
  var pickerTitle = document.getElementById("picker-title");
  var pickerCount = document.getElementById("picker-count");

  function getByokKey() {
    try { return (localStorage.getItem(KEY_STORAGE) || "").trim(); } catch (_) { return ""; }
  }

  function updateModeBadge() {
    var hasKey = !!getByokKey();
    if (modePill) {
      modePill.textContent = hasKey
        ? "BYOK 真 AI 模式（Gemini 2.5 Flash）"
        : "免費開箱模式 · 24 白衣古裝＋8 現代";
    }
    if (byokStatus) {
      byokStatus.textContent = hasKey ? "已啟用個人 Gemini API Key（僅存於本機瀏覽器）。" : "";
    }
  }

  function appendMsg(role, text) {
    if (!chatLog) return;
    var item = document.createElement("div");
    item.className = "msg " + (role === "user" ? "msg-user" : "msg-ai");
    var meta = document.createElement("span");
    meta.className = "msg-meta";
    meta.textContent = role === "user" ? "你" : "小晴";
    var body = document.createElement("div");
    body.textContent = text;
    item.appendChild(meta);
    item.appendChild(body);
    chatLog.appendChild(item);
    chatLog.scrollTop = chatLog.scrollHeight;
  }

  function deliverXiaoqingReply(replyText, forcedPanelId) {
    if (subtitleBox) subtitleBox.textContent = "「" + replyText + "」";
    if (voiceStatus) voiceStatus.textContent = "回覆中…";
    appendMsg("ai", replyText);

    if (forcedPanelId) {
      stage.playPanelById(forcedPanelId);
    } else {
      var matched = stage.matchPanelForText(replyText);
      if (matched) stage.playPanelById(matched.id);
    }

    stage.speakText(replyText, function () {
      if (voiceStatus) voiceStatus.textContent = "待機中";
    });
  }

  function getFreeReply(userText) {
    if (/換裝|現代|古裝|衣服/.test(userText)) {
      var cfg = handleWardrobeToggle();
      return { text: "好呀，已經換成" + cfg.label + "了，這樣看起來喜歡嗎？", skipPanel: true };
    }
    var panel = stage.matchPanelForText(userText);
    if (panel && panel.phrase) {
      return { text: panel.phrase, panelId: panel.id };
    }
    return { text: "我聽到你說的話了，慢慢來沒關係，我都在旁邊陪你。", panelId: panel ? panel.id : null };
  }

  async function askByokGemini(userText, apiKey) {
    var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey);
    var res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: "你是小晴，一位溫柔沉穩的台灣語音伴侶。請用台灣繁體中文回答，每次只回 1 句 25 到 45 字的溫暖短句，不加反問句、不寫 markdown。" }]
        },
        contents: [{ role: "user", parts: [{ text: userText }] }]
      })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    var json = await res.json();
    var text = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts && json.candidates[0].content.parts[0] && json.candidates[0].content.parts[0].text;
    return (text || "收到囉，我在這裡陪著你。").trim();
  }

  async function handleUserMessage(text, sceneOverride) {
    var clean = String(text || "").trim();
    if (!clean) return;
    appendMsg("user", clean);

    var wId = stage.getState().wardrobe;
    if (sceneOverride && !getByokKey()) {
      deliverXiaoqingReply(sceneOverride.reply, sceneOverride[wId]);
      return;
    }

    var apiKey = getByokKey();
    if (apiKey) {
      if (voiceStatus) voiceStatus.textContent = "思考中…";
      try {
        var aiText = await askByokGemini(clean, apiKey);
        deliverXiaoqingReply(aiText, sceneOverride ? sceneOverride[wId] : null);
        return;
      } catch (_) {
        if (byokStatus) byokStatus.textContent = "Gemini 呼叫失敗或額度已滿，已自動退回免費開箱回覆。";
      }
    }

    var fallback = getFreeReply(clean);
    if (fallback.skipPanel) {
      if (subtitleBox) subtitleBox.textContent = "「" + fallback.text + "」";
      appendMsg("ai", fallback.text);
      stage.speakText(fallback.text);
    } else {
      deliverXiaoqingReply(fallback.text, fallback.panelId);
    }
  }

  function renderQuickScenes() {
    if (!quickScenesEl) return;
    var isHanfu = stage.getState().wardrobe === "hanfu";
    quickScenesEl.innerHTML = "";
    data.quickScenes.forEach(function (scene) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scene-btn";
      btn.dataset.sceneId = scene.id;
      btn.textContent = scene.action === "toggle_wardrobe"
        ? (isHanfu ? "👔 換現代裝" : "👘 換白衣古裝")
        : scene.label;
      btn.addEventListener("click", function () {
        if (scene.action === "toggle_wardrobe") {
          var cfg = handleWardrobeToggle();
          var msg = "已經換上" + cfg.label + "囉，換個造型陪你聊天！";
          if (subtitleBox) subtitleBox.textContent = "「" + msg + "」";
          appendMsg("ai", msg);
          stage.speakText(msg);
          return;
        }
        handleUserMessage(scene.prompt, scene);
      });
      quickScenesEl.appendChild(btn);
    });
  }

  function renderPanelPicker() {
    if (!panelPicker) return;
    var cfg = stage.getWardrobeConfig();
    if (pickerTitle) pickerTitle.textContent = cfg.emoji + " " + cfg.label + "分鏡清單";
    if (pickerCount) pickerCount.textContent = cfg.panels.length + " 支";
    panelPicker.innerHTML = "";
    cfg.panels.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "picker-btn";
      b.textContent = p.emoji + " " + p.label;
      b.addEventListener("click", function () {
        stage.playPanelById(p.id);
        if (p.phrase) {
          if (subtitleBox) subtitleBox.textContent = "「" + p.phrase + "」";
          stage.speakText(p.phrase);
        }
      });
      panelPicker.appendChild(b);
    });
  }

  function handleWardrobeToggle() {
    var cfg = stage.toggleWardrobe();
    if (wardrobeBtnText) {
      wardrobeBtnText.textContent = cfg.id === "hanfu" ? "👘 古裝 / 切現代" : "👔 現代 / 切古裝";
    }
    renderQuickScenes();
    renderPanelPicker();
    return cfg;
  }

  // 事件綁定
  if (chatForm && chatInput) {
    chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = chatInput.value;
      chatInput.value = "";
      handleUserMessage(val);
    });
  }

  if (wardrobeBtn) {
    wardrobeBtn.addEventListener("click", function () {
      var cfg = handleWardrobeToggle();
      var msg = "已切換為" + cfg.label + "，繼續陪你聊喔。";
      if (subtitleBox) subtitleBox.textContent = "「" + msg + "」";
      appendMsg("ai", msg);
    });
  }

  if (ttsBtn) {
    ttsBtn.addEventListener("click", function () {
      var next = !stage.getState().ttsEnabled;
      stage.setTtsEnabled(next);
      ttsBtn.setAttribute("aria-pressed", next ? "true" : "false");
      ttsBtn.textContent = next ? "🔊 台灣女聲：開" : "🔇 台灣女聲：關";
    });
  }

  // 麥克風（Web Speech API zh-TW）
  var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  var recognizer = null;
  if (micBtn) {
    micBtn.addEventListener("click", function () {
      if (!SpeechRec) {
        if (orbHint) orbHint.textContent = "此瀏覽器不支援語音辨識，請改用文字輸入或下方情境按鈕。";
        return;
      }
      if (recognizer) {
        recognizer.stop();
        return;
      }
      recognizer = new SpeechRec();
      recognizer.lang = "zh-TW";
      recognizer.interimResults = false;
      recognizer.onstart = function () {
        if (rootEl) rootEl.classList.add("listening");
        micBtn.setAttribute("aria-pressed", "true");
        if (voiceStatus) voiceStatus.textContent = "聆聽中…";
        if (orbHint) orbHint.textContent = "請直接開口說台灣中文，說完自動送出…";
      };
      recognizer.onresult = function (evt) {
        var spoken = evt.results && evt.results[0] && evt.results[0][0] ? evt.results[0][0].transcript : "";
        if (spoken) handleUserMessage(spoken);
      };
      recognizer.onerror = recognizer.onend = function () {
        if (rootEl) rootEl.classList.remove("listening");
        micBtn.setAttribute("aria-pressed", "false");
        if (voiceStatus) voiceStatus.textContent = "待機中";
        if (orbHint) orbHint.textContent = "點一下青色光球開口說話，或點下方情境按鈕";
        recognizer = null;
      };
      recognizer.start();
    });
  }

  // 設定抽屜
  function setDrawerOpen(open) {
    if (!drawer) return;
    drawer.hidden = !open;
    if (open && byokInput) byokInput.value = getByokKey();
  }
  if (drawerOpenBtn) drawerOpenBtn.addEventListener("click", function () { setDrawerOpen(true); });
  if (drawerCloseBtn) drawerCloseBtn.addEventListener("click", function () { setDrawerOpen(false); });
  if (drawerBackdrop) drawerBackdrop.addEventListener("click", function () { setDrawerOpen(false); });
  if (byokSaveBtn && byokInput) {
    byokSaveBtn.addEventListener("click", function () {
      try { localStorage.setItem(KEY_STORAGE, byokInput.value.trim()); } catch (_) {}
      updateModeBadge();
    });
  }
  if (byokClearBtn && byokInput) {
    byokClearBtn.addEventListener("click", function () {
      byokInput.value = "";
      try { localStorage.removeItem(KEY_STORAGE); } catch (_) {}
      updateModeBadge();
    });
  }

  // 初始化
  appendMsg("ai", "嗨，我是小晴！點中央光球說話、按下方情境按鈕，或按左下角就能一鍵換裝喔。");
  updateModeBadge();
  renderQuickScenes();
  renderPanelPicker();
})();
