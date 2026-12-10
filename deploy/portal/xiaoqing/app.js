// 小晴線上版：1:1 比照本機劇院互動、抽屜控制、語音辨識、BYOK 與可選本機直連
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  var stage = window.XIAOQING_STAGE;
  if (!data || !stage) return;

  var KEY_STORAGE = "xiaoqing_byok_gemini_key";
  var BRIDGE_OPT_KEY = "xiaoqing_local_bridge_opt";
  var BRIDGE_URL = "http://127.0.0.1:18765";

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

  var railScroll = $("transcriptRailScroll");
  var btnRailClear = $("btnRailClear");
  var chatScroll = $("chatScroll");
  var chatForm = $("chatForm");
  var chatInput = $("chatInput");
  var btnClear = $("btnClear");

  var tabQuick = $("tabQuick");
  var tabChat = $("tabChat");
  var tabSettings = $("tabSettings");
  var dotSettings = $("dotSettings");
  var btnQuickWardrobe = $("btnQuickWardrobe");
  var quickWardrobeIcon = $("quickWardrobeIcon");
  var quickWardrobeLabel = $("quickWardrobeLabel");

  var drawerQuick = $("drawerQuick");
  var drawerChat = $("drawerChat");
  var drawerSettings = $("drawerSettings");
  var quickSceneList = $("quickSceneList");

  var modePill = $("modePill");
  var btnTtsToggle = $("btnTtsToggle");
  var btnWardrobeHanfu = $("btnWardrobeHanfu");
  var btnWardrobeModern = $("btnWardrobeModern");
  var chkLocalBridge = $("chkLocalBridge");
  var bridgeStatus = $("bridgeStatus");
  var byokKeyInput = $("byokKeyInput");
  var btnByokSave = $("btnByokSave");
  var btnByokClear = $("btnByokClear");
  var byokStatus = $("byokStatus");
  var storyboardHeading = $("storyboardHeading");
  var chkPreviewSpeak = $("chkPreviewSpeak");
  var storyboardGroups = $("storyboardGroups");

  var history = [];
  var openDrawerId = null;
  var bridgeReady = false;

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

  function isBridgeOptIn() {
    try { return localStorage.getItem(BRIDGE_OPT_KEY) === "1"; } catch (_) { return false; }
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
    var map = [
      { id: "drawerQuick", el: drawerQuick, tab: tabQuick },
      { id: "drawerChat", el: drawerChat, tab: tabChat },
      { id: "drawerSettings", el: drawerSettings, tab: tabSettings }
    ];
    map.forEach(function (item) {
      var on = openDrawerId === item.id;
      if (item.el) item.el.classList.toggle("open", on);
      if (item.tab) item.tab.classList.toggle("active", on);
    });
    if (openDrawerId === "drawerChat" && chatInput) chatInput.focus();
    if (openDrawerId === "drawerSettings" && byokKeyInput) byokKeyInput.value = getByokKey();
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
          who.textContent = m.role === "user" ? "你" : "小晴";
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
        meta.textContent = m.role === "user" ? "你" : "小晴";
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
    history.push({ role: role, text: text });
    if (history.length > 40) history.shift();
    renderHistory();
  }

  function updateModeBadges() {
    var hasKey = !!getByokKey();
    if (modePill) {
      modePill.textContent = bridgeReady
        ? "⚡ 本機 cyber-gf 直連中"
        : (hasKey ? "🔑 BYOK 真 AI（Gemini 2.5 Flash）" : "🛡️ 免費開箱模式 · 零扣費");
    }
    if (byokStatus) {
      byokStatus.textContent = hasKey ? "已啟用個人 Gemini Key（僅存於瀏覽器 localStorage）。" : "未設定 Key，目前使用免費開箱模式。";
    }
    if (dotSettings) {
      dotSettings.classList.toggle("show", bridgeReady || hasKey);
    }
  }

  function renderWardrobeUI() {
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
    var cfg = stage.getWardrobeConfig(w);
    if (storyboardHeading) {
      storyboardHeading.textContent = isHanfu
        ? "🎬 白衣古裝 " + cfg.panels.length + " 支電影級分鏡預覽（6.0s 全動態）"
        : "🎬 現代黑襯衫 " + cfg.panels.length + " 支電影級分鏡預覽（6.0s 全動態）";
    }
    renderStoryboardGroups();
  }

  function renderStoryboardGroups() {
    if (!storyboardGroups) return;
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
          stage.playPanelById(p.id);
          if (subtitleText && p.phrase) subtitleText.textContent = p.phrase;
          if (chkPreviewSpeak && chkPreviewSpeak.checked && p.phrase) {
            stage.speakText(p.phrase);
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

  function deliverReply(replyText, forcedPanelId, userText) {
    var parsed = parseIntentSegments(replyText);
    var cleanDisplay = parsed.displayText || "收到囉，我都在旁邊陪你。";
    if (subtitleText) subtitleText.textContent = cleanDisplay;
    addMessage("assistant", cleanDisplay);

    var timeline = buildReplyTimeline(parsed.segments, userText || "", forcedPanelId);
    if (timeline.items.length) {
      stage.playTimeline(timeline.items);
    } else if (forcedPanelId) {
      stage.playPanelById(forcedPanelId);
    } else {
      var matched = stage.matchPanelForText(cleanDisplay, userText || "");
      if (matched) stage.playPanelById(matched.id);
    }
    stage.speakText(cleanDisplay, null, timeline.totalDurationMs);
  }

  function switchWardrobe(target, announce) {
    var cfg = stage.setWardrobe(target);
    renderWardrobeUI();
    if (announce) {
      var msg = "已經換上" + cfg.label + "囉，這樣看起來喜歡嗎？";
      if (subtitleText) subtitleText.textContent = msg;
      addMessage("assistant", msg);
      stage.speakText(msg);
    }
    return cfg;
  }

  async function probeLocalBridge() {
    bridgeReady = false;
    if (!isBridgeOptIn()) {
      if (bridgeStatus) bridgeStatus.textContent = "目前使用線上版（本機 PC 開啟 cyber-gf 時可勾選直連）";
      updateModeBadges();
      return;
    }
    if (bridgeStatus) bridgeStatus.textContent = "偵測本機 127.0.0.1:18765 中…";
    try {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 1500);
      var res = await fetch(BRIDGE_URL + "/api/state", { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        bridgeReady = true;
        if (bridgeStatus) bridgeStatus.textContent = "已連線本機 cyber-gf（127.0.0.1:18765）。";
      } else {
        if (bridgeStatus) bridgeStatus.textContent = "未偵測到本機橋接，已靜默維持線上版。";
      }
    } catch (_) {
      if (bridgeStatus) bridgeStatus.textContent = "未偵測到本機橋接，已靜默維持線上版。";
    }
    updateModeBadges();
  }

  async function askGeminiByok(text, apiKey) {
    var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey);
    var intentList = Object.keys(data.intents || {}).join(", ");
    var sysPrompt = "你是小晴，溫柔沉穩的台灣語音伴侶。用台灣繁體中文回答，每次回 1 到 2 句自然溫暖的短句（總長 20 到 55 字），不寫 markdown。"
      + "請在每一句開頭加上情緒意圖標記 [INTENT:標籤]，標籤只能從以下挑選：" + intentList + "。"
      + "範例：[INTENT:care]今天辛苦你了，先別硬撐喔。[INTENT:cheer]歇一下，我們再一起加油！";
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
    addMessage("user", clean);

    if (/換.*白衣|換.*古裝|穿古裝/.test(clean)) { switchWardrobe("hanfu", true); return; }
    if (/換.*現代|換.*黑襯衫|穿現代/.test(clean)) { switchWardrobe("modern", true); return; }
    if (/換裝|換一套|換衣服/.test(clean)) {
      switchWardrobe(stage.getState().wardrobe === "hanfu" ? "modern" : "hanfu", true);
      return;
    }

    var wId = stage.getState().wardrobe;
    if (bridgeReady) {
      setRelay("⚡ 本機 cyber-gf 回覆中…");
      try {
        var br = await fetch(BRIDGE_URL + "/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: clean })
        });
        if (br.ok) {
          var bj = await br.json();
          setRelay("");
          deliverReply(bj.reply || bj.text || "收到囉！", sceneObj ? sceneObj[wId] : null, clean);
          return;
        }
      } catch (_) {
        bridgeReady = false;
        updateModeBadges();
      }
      setRelay("");
    }

    var apiKey = getByokKey();
    if (sceneObj && !apiKey) {
      deliverReply(sceneObj.reply, sceneObj[wId], clean);
      return;
    }
    if (apiKey) {
      setRelay("✨ Gemini 思考中…");
      try {
        var aiReply = await askGeminiByok(clean, apiKey);
        setRelay("");
        deliverReply(aiReply, null, clean);
        return;
      } catch (_) {
        setRelay("");
        if (byokStatus) byokStatus.textContent = "Gemini 呼叫失敗或額度已滿，已自動退回免費開箱回覆。";
      }
    }

    var semantic = stage.classifySemantic(clean, clean, null, 0.5);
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

  // 語音辨識（Web Speech API zh-TW）：安靜時完全靜默結束，絕不誤問「沒聽清楚」
  var recognizer = null;
  function stopListening() {
    if (recognizer) {
      var rec = recognizer;
      recognizer = null;
      rec.onstart = rec.onresult = rec.onerror = rec.onend = null;
      try { rec.stop(); } catch (_) {}
    }
    stage.setListening(false);
    if (btnMic) { btnMic.classList.remove("mic-active"); btnMic.setAttribute("aria-pressed", "false"); }
    if (micMiniFill) micMiniFill.style.width = "12%";
    if (micMiniDot) micMiniDot.style.left = "12%";
  }

  function toggleMic() {
    if (recognizer) { stopListening(); showWhisper(""); return; }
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
  if (tabChat) tabChat.addEventListener("click", function () { setDrawer("drawerChat"); });
  if (tabSettings) tabSettings.addEventListener("click", function () { setDrawer("drawerSettings"); });
  document.querySelectorAll(".drawer-close").forEach(function (btn) {
    btn.addEventListener("click", function () { setDrawer(null); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && openDrawerId) setDrawer(null);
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
  if (chkLocalBridge) {
    chkLocalBridge.checked = isBridgeOptIn();
    chkLocalBridge.addEventListener("change", function () {
      try { localStorage.setItem(BRIDGE_OPT_KEY, chkLocalBridge.checked ? "1" : "0"); } catch (_) {}
      probeLocalBridge();
    });
  }
  if (btnByokSave && byokKeyInput) {
    btnByokSave.addEventListener("click", function () {
      try { localStorage.setItem(KEY_STORAGE, byokKeyInput.value.trim()); } catch (_) {}
      updateModeBadges();
    });
  }
  if (btnByokClear && byokKeyInput) {
    btnByokClear.addEventListener("click", function () {
      byokKeyInput.value = "";
      try { localStorage.removeItem(KEY_STORAGE); } catch (_) {}
      updateModeBadges();
    });
  }
  if (chatForm && chatInput) {
    chatForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var val = chatInput.value;
      chatInput.value = "";
      if (val.trim()) {
        setDrawer(null);
        handleUserInput(val);
      }
    });
  }
  function clearAllChat() { history = []; renderHistory(); }
  if (btnRailClear) btnRailClear.addEventListener("click", clearAllChat);
  if (btnClear) btnClear.addEventListener("click", clearAllChat);

  // 初始化
  renderQuickDrawer();
  renderWardrobeUI();
  renderHistory();
  updateModeBadges();
  probeLocalBridge();

  window.XIAOQING_APP = {
    isMeaningfulInput: isMeaningfulInput,
    parseIntentSegments: parseIntentSegments,
    buildReplyTimeline: buildReplyTimeline,
    deliverReply: deliverReply,
    handleUserInput: handleUserInput,
    getHistory: function () { return history.slice(); }
  };
})();
