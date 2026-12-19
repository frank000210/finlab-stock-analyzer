// 線上版小晴：來源→目標語言切換＋旅遊一機雙向口譯模組（含雙向熱連線、防回音與 180° 面對面翻轉）
(function () {
  var SOURCE_STORAGE = "xiaoqing_translate_source_lang";
  var TARGET_STORAGE = "xiaoqing_translate_target_lang";

  var LANG_META = {
    auto: { code: "auto", label: "自動偵測 (Auto)", shortLabel: "自動", flag: "🌐", bcp47: "zh-TW" },
    "zh-TW": { code: "zh-TW", label: "繁體中文 (台灣)", shortLabel: "繁中", flag: "🇹🇼", bcp47: "zh-TW" },
    ja: { code: "ja", label: "日文 (日本語)", shortLabel: "日文", flag: "🇯🇵", bcp47: "ja-JP" },
    en: { code: "en", label: "英文 (English)", shortLabel: "英文", flag: "🇺🇸", bcp47: "en-US" },
    ko: { code: "ko", label: "韓文 (한국어)", shortLabel: "韓文", flag: "🇰🇷", bcp47: "ko-KR" },
    es: { code: "es", label: "西班牙文 (Español)", shortLabel: "西文", flag: "🇪🇸", bcp47: "es-ES" },
    fr: { code: "fr", label: "法文 (Français)", shortLabel: "法文", flag: "🇫🇷", bcp47: "fr-FR" },
    de: { code: "de", label: "德文 (Deutsch)", shortLabel: "德文", flag: "🇩🇪", bcp47: "de-DE" }
  };

  var SOURCE_LANG_ORDER = ["auto", "zh-TW", "ja", "en", "ko", "es", "fr", "de"];
  var TARGET_LANG_ORDER = ["zh-TW", "ja", "en", "ko", "es", "fr", "de"];

  var SHORTCUTS = [
    { id: "zh-ja", a: "zh-TW", b: "ja", label: "中 ⇄ 日" },
    { id: "zh-en", a: "zh-TW", b: "en", label: "中 ⇄ 英" },
    { id: "zh-ko", a: "zh-TW", b: "ko", label: "中 ⇄ 韓" },
    { id: "ja-ko", a: "ja", b: "ko", label: "日 ⇄ 韓" }
  ];

  var DEMO_PHRASES = [
    {
      id: "menu",
      label: "不含牛肉？",
      texts: {
        "zh-TW": "請問這道菜有不含牛肉的選項嗎？",
        ja: "すみません、この料理は牛肉抜きにできますか？",
        en: "Excuse me, can this dish be made without beef?",
        ko: "실례지만 이 요리는 소고기 없이 주문할 수 있나요?",
        es: "Disculpe, ¿este plato se puede preparar sin carne de res?",
        fr: "Excusez-moi, est-il possible d'avoir ce plat sans bœuf ?",
        de: "Entschuldigung, kann man dieses Gericht auch ohne Rindfleisch bestellen?"
      }
    },
    {
      id: "price",
      label: "請問多少錢？",
      texts: {
        "zh-TW": "請問這個多少錢？可以刷卡嗎？",
        ja: "すみません、これはいくらですか？クレジットカードは使えますか？",
        en: "How much is this, please? Do you accept credit cards?",
        ko: "이거 얼마인가요? 신용카드 결제 가능한가요?",
        es: "¿Cuánto cuesta esto, por favor? ¿Aceptan tarjeta?",
        fr: "Combien coûte ceci, s'il vous plaît ? Acceptez-vous la carte ?",
        de: "Wie viel kostet das bitte? Kann man mit Karte zahlen?"
      }
    },
    {
      id: "bill",
      label: "我要結帳",
      texts: {
        "zh-TW": "不好意思，我要結帳，謝謝。",
        ja: "すみません、お会計をお願いします。ありがとうございます。",
        en: "Excuse me, could we have the bill, please? Thank you.",
        ko: "저기요, 계산 부탁드립니다. 감사합니다.",
        es: "Disculpe, la cuenta por favor. Muchas gracias.",
        fr: "Excusez-moi, l'addition s'il vous plaît. Merci.",
        de: "Entschuldigung, die Rechnung bitte. Vielen Dank."
      }
    },
    {
      id: "restroom",
      label: "洗手間在哪？",
      texts: {
        "zh-TW": "請問洗手間在哪裡？",
        ja: "すみません、お手洗いはどちらですか？",
        en: "Excuse me, where is the restroom?",
        ko: "실례지만 화장실이 어디에 있나요?",
        es: "Disculpe, ¿dónde está el baño?",
        fr: "Excusez-moi, où sont les toilettes ?",
        de: "Entschuldigung, wo ist die Toilette?"
      }
    }
  ];

  var STAFF_DEMO_REPLIES = {
    ja: {
      src: "はい、牛肉抜きでお作りできます。少々お待ちください。",
      tr: {
        "zh-TW": "好的，可以幫您做成不含牛肉的餐點，請稍等一下。",
        en: "Yes, we can prepare it without beef. Please wait a moment.",
        ko: "네, 소고기 없이 준비해 드릴 수 있습니다. 잠시만 기다려 주세요."
      }
    },
    en: {
      src: "Yes, we accept credit cards and contactless payment here.",
      tr: {
        "zh-TW": "可以的，我們這裡支援信用卡與感應支付。",
        ja: "はい、クレジットカードとタッチ決済がご利用いただけます。"
      }
    },
    ko: {
      src: "네, 카드 결제 가능합니다. 영수증 필요하신가요?",
      tr: {
        "zh-TW": "可以刷卡喔，請問需要收據嗎？",
        ja: "はい、カードでお支払いいただけます。レシートは必要ですか？"
      }
    },
    "zh-TW": {
      src: "好的，這邊幫您結帳，一共是五百元。",
      tr: {
        ja: "はい、お会計は合計500元になります。",
        en: "Sure, let me check you out. The total is 500 dollars.",
        ko: "네, 계산 도와드리겠습니다. 총 500원입니다."
      }
    }
  };

  function getLangMeta(code) {
    return LANG_META[code] || LANG_META["zh-TW"];
  }

  function getSourceLang() {
    try {
      var v = (localStorage.getItem(SOURCE_STORAGE) || "").trim();
      return LANG_META[v] ? v : "zh-TW";
    } catch (_) {
      return "zh-TW";
    }
  }

  function getTargetLang() {
    try {
      var v = (localStorage.getItem(TARGET_STORAGE) || "").trim();
      return (LANG_META[v] && v !== "auto") ? v : "ja";
    } catch (_) {
      return "ja";
    }
  }

  function setSourceLang(code) {
    var clean = LANG_META[code] ? code : "zh-TW";
    try { localStorage.setItem(SOURCE_STORAGE, clean); } catch (_) {}
    return clean;
  }

  function setTargetLang(code) {
    var clean = (LANG_META[code] && code !== "auto") ? code : "ja";
    try { localStorage.setItem(TARGET_STORAGE, clean); } catch (_) {}
    return clean;
  }

  function swapLanguages() {
    var src = getSourceLang();
    var dst = getTargetLang();
    if (src === "auto") {
      setSourceLang(dst);
      setTargetLang(dst === "zh-TW" ? "ja" : "zh-TW");
    } else {
      setSourceLang(dst);
      setTargetLang(src);
    }
    return { source: getSourceLang(), target: getTargetLang() };
  }

  function resolveSideALang() {
    var s = getSourceLang();
    return s === "auto" ? "zh-TW" : s;
  }

  function buildTranslateSystemInstruction(sourceLang, targetLang) {
    var srcMeta = getLangMeta(sourceLang || "auto");
    var dstMeta = getLangMeta(targetLang || "ja");
    if (!sourceLang || sourceLang === "auto") {
      return "你是專業即時口譯員小晴。請自動偵測來源語言，精準口譯為「"
        + dstMeta.label + "（" + dstMeta.code + "）」，保留禮貌與旅遊日常口氣，只輸出翻譯結果，不要加任何說明、寒暄或反問。";
    }
    return "你是專業即時口譯員小晴。請從「" + srcMeta.label + "（" + srcMeta.code + "）」精準口譯為「"
      + dstMeta.label + "（" + dstMeta.code + "）」，保留禮貌與旅遊日常口氣，只輸出翻譯結果，不要加任何說明、寒暄或反問。";
  }

  function buildTranslateLiveSetupPayload(sourceLang, targetLang) {
    return {
      setup: {
        model: "models/gemini-4-live-translate",
        systemInstruction: {
          parts: [{ text: buildTranslateSystemInstruction(sourceLang, targetLang) }]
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

  function downsampleToInt16Base64(float32Arr, inRate, outRate) {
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

  function createController(hooks) {
    var $ = function (id) { return document.getElementById(id); };
    var panel = $("travelPanel");
    var srcSelect = $("travelSourceSelect");
    var dstSelect = $("travelTargetSelect");
    var btnSwap = $("btnTravelSwap");
    var shortcutWrap = $("travelShortcuts");
    var btnFlip180 = $("btnTravelFlip180");
    var btnExit = $("btnTravelExit");
    var statusBar = $("travelWarmPills");
    var btnKeyLink = $("btnTravelOpenKey");

    var badgeSrc = $("travelBadgeSrc");
    var badgeDst = $("travelBadgeDst");
    var textSrc = $("travelTextSrc");
    var textDst = $("travelTextDst");
    var btnReplay = $("btnTravelReplay");
    var btnFullscreen = $("btnTravelFullscreen");

    var flipBadgeTop = $("travelFlipBadgeTop");
    var flipTextTop = $("travelFlipTextTop");
    var flipBadgeBottom = $("travelFlipBadgeBottom");
    var flipTextBottom = $("travelFlipTextBottom");
    var btnFlipReplay = $("btnFlipReplay");
    var btnFlipFullscreen = $("btnFlipFullscreen");

    var demoChipsWrap = $("travelDemoChips");
    var textForm = $("travelTextForm");
    var textInput = $("travelTextInput");
    var btnSideA = $("btnTravelSideA");
    var btnSideB = $("btnTravelSideB");

    var fsModal = $("travelFullscreenModal");
    var fsLangLabel = $("travelFsLangLabel");
    var fsDst = $("travelFsDst");
    var fsSrc = $("travelFsSrc");
    var btnFsReplay = $("btnFsReplay");
    var btnFsClose = $("btnFsClose");

    var isOpen = false;
    var flip180 = false;
    var activeSide = null; // "A" | "B" | null
    var lastTurn = {
      side: "A",
      srcLang: "zh-TW",
      dstLang: "ja",
      srcText: "點按下方「我說 繁中 → 播 日文」或點示範短句開始翻譯。",
      dstText: "下のボタンを押して翻訳を始めてください。",
      pcmChunks: []
    };

    var warmSessions = { A: null, B: null };
    var micState = { stream: null, ctx: null, source: null, processor: null, activeSide: null };
    var echoLockTimer = null;
    var echoLocked = false;
    var speechActive = false;
    var demoIndex = 0;

    function isEchoLocked() {
      return echoLocked || speechActive;
    }

    function setEchoLock(durationMs) {
      if (echoLockTimer) {
        clearTimeout(echoLockTimer);
        echoLockTimer = null;
      }
      echoLocked = true;
      renderStatusPills();
      echoLockTimer = setTimeout(function () {
        echoLockTimer = null;
        echoLocked = false;
        renderStatusPills();
      }, Math.max(400, durationMs || 1200));
    }

    function clearEchoLock() {
      if (echoLockTimer) {
        clearTimeout(echoLockTimer);
        echoLockTimer = null;
      }
      echoLocked = false;
      speechActive = false;
      renderStatusPills();
    }

    function populateSelect(sel, order, selected) {
      if (!sel) return;
      sel.innerHTML = "";
      order.forEach(function (code) {
        var meta = getLangMeta(code);
        var opt = document.createElement("option");
        opt.value = meta.code;
        opt.textContent = meta.flag + " " + meta.label;
        if (meta.code === selected) opt.selected = true;
        sel.appendChild(opt);
      });
    }

    function renderShortcuts(container) {
      if (!container) return;
      var src = getSourceLang();
      var dst = getTargetLang();
      container.innerHTML = "";
      SHORTCUTS.forEach(function (sc) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "travel-shortcut-btn";
        var isPair = (src === sc.a && dst === sc.b) || (src === sc.b && dst === sc.a);
        b.classList.toggle("active", isPair);
        b.dataset.shortcut = sc.id;
        b.textContent = sc.label;
        b.addEventListener("click", function () {
          applyShortcut(sc.a, sc.b);
        });
        container.appendChild(b);
      });
    }

    function applyShortcut(a, b) {
      var curSrc = getSourceLang();
      var curDst = getTargetLang();
      if (curSrc === a && curDst === b) {
        setSourceLang(b);
        setTargetLang(a);
      } else {
        setSourceLang(a);
        setTargetLang(b);
      }
      onLanguagesChanged();
    }

    function renderStatusPills() {
      if (!statusBar) return;
      var apiKey = hooks.getByokKey ? hooks.getByokKey() : "";
      var srcA = getSourceLang();
      var dstB = getTargetLang();
      var mA = getLangMeta(srcA === "auto" ? "zh-TW" : srcA);
      var mB = getLangMeta(dstB);
      statusBar.innerHTML = "";

      if (isEchoLocked()) {
        var lockPill = document.createElement("span");
        lockPill.className = "warm-pill echo-lock";
        lockPill.textContent = "🔇 播報中・麥克風防回音保護";
        statusBar.appendChild(lockPill);
      }

      if (!apiKey) {
        var demoPill = document.createElement("span");
        demoPill.className = "warm-pill demo";
        demoPill.textContent = "🛡️ 免費體驗模式（支援示範與文字雙向翻譯）";
        statusBar.appendChild(demoPill);
        if (btnKeyLink) btnKeyLink.style.display = "inline-flex";
        return;
      }

      if (btnKeyLink) btnKeyLink.style.display = "none";
      [
        { key: "A", label: mA.shortLabel + "→" + mB.shortLabel },
        { key: "B", label: mB.shortLabel + "→" + mA.shortLabel }
      ].forEach(function (info) {
        var s = warmSessions[info.key];
        var st = s ? s.status : "idle";
        var pill = document.createElement("span");
        pill.className = "warm-pill " + (st === "ready" ? "ready" : (st === "connecting" ? "connecting" : ""));
        var dot = st === "ready" ? "🟢" : (st === "connecting" ? "🟡" : "⚪");
        var desc = st === "ready" ? "熱連線就緒" : (st === "connecting" ? "預熱中" : "備援就緒");
        pill.textContent = dot + " " + info.label + " " + desc;
        statusBar.appendChild(pill);
      });
    }

    function renderTranscriptCards() {
      var sideASrc = resolveSideALang();
      var sideBDst = getTargetLang();
      var srcMeta = getLangMeta(lastTurn.srcLang || sideASrc);
      var dstMeta = getLangMeta(lastTurn.dstLang || sideBDst);

      if (badgeSrc) badgeSrc.textContent = srcMeta.flag + " 原文 · " + srcMeta.label;
      if (badgeDst) badgeDst.textContent = dstMeta.flag + " 翻譯 · " + dstMeta.label;
      if (textSrc) textSrc.textContent = lastTurn.srcText || "";
      if (textDst) textDst.textContent = lastTurn.dstText || "";

      // 180° 面對面翻轉：上方固定顯示對方語言（target / staff），下方固定顯示我方語言（source / me）
      var myLang = sideASrc;
      var staffLang = sideBDst;
      var myMeta = getLangMeta(myLang);
      var staffMeta = getLangMeta(staffLang);

      var staffText = lastTurn.dstLang === staffLang ? lastTurn.dstText : lastTurn.srcText;
      var myText = lastTurn.srcLang === myLang ? lastTurn.srcText : lastTurn.dstText;

      if (flipBadgeTop) flipBadgeTop.textContent = staffMeta.flag + " 對方看這面 · " + staffMeta.label;
      if (flipTextTop) flipTextTop.textContent = staffText || "";
      if (flipBadgeBottom) flipBadgeBottom.textContent = myMeta.flag + " 我方看這面 · " + myMeta.label;
      if (flipTextBottom) flipTextBottom.textContent = myText || "";

      if (fsModal && fsModal.classList.contains("open")) {
        if (fsLangLabel) fsLangLabel.textContent = dstMeta.flag + " " + dstMeta.label;
        if (fsDst) fsDst.textContent = lastTurn.dstText || "";
        if (fsSrc) fsSrc.textContent = lastTurn.srcText || "";
      }
    }

    function renderWalkieButtons() {
      var sA = getSourceLang();
      var mA = getLangMeta(sA);
      var mB = getLangMeta(getTargetLang());
      var aShort = sA === "auto" ? "自動" : mA.shortLabel;

      if (btnSideA) {
        btnSideA.classList.toggle("recording", activeSide === "A");
        var mainA = btnSideA.querySelector(".ptt-main");
        var subA = btnSideA.querySelector(".ptt-sub");
        if (mainA) mainA.textContent = mA.flag + " 我說 " + aShort + " → 播 " + mB.shortLabel;
        if (subA) subA.textContent = activeSide === "A" ? "🎙️ 收音中…點一下送出" : "點擊說話 / 按住不放對講";
      }
      if (btnSideB) {
        btnSideB.classList.toggle("recording", activeSide === "B");
        var mainB = btnSideB.querySelector(".ptt-main");
        var subB = btnSideB.querySelector(".ptt-sub");
        var targetForB = sA === "auto" ? getLangMeta("zh-TW") : mA;
        if (mainB) mainB.textContent = mB.flag + " 對方說 " + mB.shortLabel + " → 播 " + targetForB.shortLabel;
        if (subB) subB.textContent = activeSide === "B" ? "🎙️ 對方收音中…點一下送出" : "點擊收音 / 按住不放對講";
      }
    }

    function renderDemoChips() {
      if (!demoChipsWrap) return;
      demoChipsWrap.innerHTML = "";
      DEMO_PHRASES.forEach(function (item) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "travel-demo-chip";
        btn.textContent = "💬 " + item.label;
        btn.addEventListener("click", function () {
          var sLang = resolveSideALang();
          var dLang = getTargetLang();
          var srcTxt = item.texts[sLang] || item.texts["zh-TW"] || item.label;
          translateTextTurn("A", srcTxt, item.texts[dLang] || "");
        });
        demoChipsWrap.appendChild(btn);
      });
    }

    function renderAll() {
      var src = getSourceLang();
      var dst = getTargetLang();
      populateSelect(srcSelect, SOURCE_LANG_ORDER, src);
      populateSelect(dstSelect, TARGET_LANG_ORDER, dst);
      renderShortcuts(shortcutWrap);
      renderWalkieButtons();
      renderTranscriptCards();
      renderStatusPills();
      if (btnFlip180) {
        btnFlip180.classList.toggle("active", flip180);
        btnFlip180.setAttribute("aria-pressed", flip180 ? "true" : "false");
      }
      if (panel) panel.classList.toggle("flip-180", flip180);
    }

    function speakWithWebSpeech(text, langCode) {
      if (!text || !("speechSynthesis" in window)) return;
      try { window.speechSynthesis.cancel(); } catch (_) {}
      var utter = new SpeechSynthesisUtterance(text);
      utter.lang = getLangMeta(langCode).bcp47;
      utter.rate = 0.98;
      var voices = window.speechSynthesis.getVoices() || [];
      var prefix = utter.lang.split("-")[0].toLowerCase();
      var exact = voices.find(function (v) { return (v.lang || "").toLowerCase() === utter.lang.toLowerCase(); });
      var near = voices.find(function (v) { return (v.lang || "").toLowerCase().indexOf(prefix) === 0; });
      if (exact || near) utter.voice = exact || near;
      speechActive = true;
      renderStatusPills();
      utter.onend = utter.onerror = function () {
        speechActive = false;
        renderStatusPills();
      };
      try {
        window.speechSynthesis.speak(utter);
      } catch (_) {
        speechActive = false;
      }
    }

    function replayLastAudio() {
      if (lastTurn.pcmChunks && lastTurn.pcmChunks.length && hooks.playPcm24kChunk) {
        var totalSamples = 0;
        lastTurn.pcmChunks.forEach(function (b64) {
          hooks.playPcm24kChunk(b64);
          totalSamples += Math.floor((b64.length * 3) / 8);
        });
        setEchoLock(Math.max(1200, Math.round((totalSamples / 24000) * 1000) + 250));
        return;
      }
      speakWithWebSpeech(lastTurn.dstText, lastTurn.dstLang);
    }

    function getPairForSide(side) {
      var sA = getSourceLang();
      var sB = getTargetLang();
      if (side === "B") {
        return { srcLang: sB, dstLang: sA === "auto" ? "zh-TW" : sA };
      }
      return { srcLang: sA, dstLang: sB };
    }

    function closeWarmSessions() {
      ["A", "B"].forEach(function (k) {
        var s = warmSessions[k];
        warmSessions[k] = null;
        if (s && s.ws) {
          try { s.ws.onclose = null; s.ws.onerror = null; s.ws.close(); } catch (_) {}
        }
      });
      renderStatusPills();
    }

    function openOneWarmSession(sideKey, apiKey) {
      var pair = getPairForSide(sideKey);
      var wsEndpoint = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + encodeURIComponent(apiKey);
      var sess = {
        side: sideKey,
        srcLang: pair.srcLang,
        dstLang: pair.dstLang,
        ws: null,
        status: "connecting",
        inBuf: [],
        outBuf: [],
        pcmChunks: []
      };
      warmSessions[sideKey] = sess;
      renderStatusPills();

      var ws;
      try {
        ws = new WebSocket(wsEndpoint);
      } catch (_) {
        sess.status = "error";
        renderStatusPills();
        return;
      }
      sess.ws = ws;
      ws.onopen = function () {
        if (warmSessions[sideKey] !== sess) return;
        ws.send(JSON.stringify(buildTranslateLiveSetupPayload(pair.srcLang, pair.dstLang)));
      };
      ws.onerror = function () {
        if (warmSessions[sideKey] !== sess) return;
        sess.status = "error";
        renderStatusPills();
      };
      ws.onclose = function () {
        if (warmSessions[sideKey] !== sess) return;
        sess.status = "closed";
        renderStatusPills();
      };
      ws.onmessage = function (ev) {
        var handleMsg = function (raw) {
          if (warmSessions[sideKey] !== sess) return;
          var msg;
          try { msg = JSON.parse(raw); } catch (_) { return; }
          if (msg.setupComplete) {
            sess.status = "ready";
            renderStatusPills();
            return;
          }
          var sc = msg.serverContent;
          if (!sc) return;
          if (sc.inputTranscription && sc.inputTranscription.text) {
            sess.inBuf.push(sc.inputTranscription.text);
          }
          if (sc.outputTranscription && sc.outputTranscription.text) {
            sess.outBuf.push(sc.outputTranscription.text);
            lastTurn = {
              side: sideKey,
              srcLang: pair.srcLang === "auto" ? "zh-TW" : pair.srcLang,
              dstLang: pair.dstLang,
              srcText: sess.inBuf.join("").trim() || lastTurn.srcText,
              dstText: sess.outBuf.join("").trim(),
              pcmChunks: sess.pcmChunks.slice()
            };
            renderTranscriptCards();
          }
          if (sc.modelTurn && Array.isArray(sc.modelTurn.parts)) {
            sc.modelTurn.parts.forEach(function (part) {
              if (part.inlineData && part.inlineData.data) {
                sess.pcmChunks.push(part.inlineData.data);
                if (hooks.playPcm24kChunk) hooks.playPcm24kChunk(part.inlineData.data);
                setEchoLock(1800);
              }
              if (part.text) {
                sess.outBuf.push(part.text);
              }
            });
          }
          if (sc.turnComplete) {
            var finalIn = sess.inBuf.join("").trim();
            var finalOut = sess.outBuf.join("").trim();
            var finalPcm = sess.pcmChunks.slice();
            sess.inBuf = [];
            sess.outBuf = [];
            sess.pcmChunks = [];
            if (finalIn || finalOut) {
              lastTurn = {
                side: sideKey,
                srcLang: pair.srcLang === "auto" ? "zh-TW" : pair.srcLang,
                dstLang: pair.dstLang,
                srcText: finalIn || lastTurn.srcText,
                dstText: finalOut || lastTurn.dstText,
                pcmChunks: finalPcm
              };
              renderTranscriptCards();
              if (hooks.addMessage && finalOut) {
                hooks.addMessage("assistant", "[" + getLangMeta(pair.dstLang).shortLabel + "] " + finalOut);
              }
            }
          }
        };
        if (typeof ev.data === "string") handleMsg(ev.data);
        else if (ev.data instanceof Blob) ev.data.text().then(handleMsg).catch(function () {});
      };
    }

    function warmDualSessions() {
      closeWarmSessions();
      var apiKey = hooks.getByokKey ? hooks.getByokKey() : "";
      if (!apiKey || !isOpen) return;
      openOneWarmSession("A", apiKey);
      openOneWarmSession("B", apiKey);
    }

    async function translateViaByokRest(text, srcLang, dstLang, apiKey) {
      var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(apiKey);
      var sysPrompt = buildTranslateSystemInstruction(srcLang, dstLang);
      var res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: [{ role: "user", parts: [{ text: text }] }]
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      var j = await res.json();
      var out = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts && j.candidates[0].content.parts[0] && j.candidates[0].content.parts[0].text;
      return (out || "").trim();
    }

    function lookupDemoTranslation(text, srcLang, dstLang) {
      for (var i = 0; i < DEMO_PHRASES.length; i++) {
        var row = DEMO_PHRASES[i].texts;
        var vals = Object.keys(row).map(function (k) { return row[k]; });
        if (vals.indexOf(text) >= 0 && row[dstLang]) {
          return row[dstLang];
        }
      }
      var staff = STAFF_DEMO_REPLIES[srcLang];
      if (staff && staff.src === text && staff.tr[dstLang]) {
        return staff.tr[dstLang];
      }
      var dstMeta = getLangMeta(dstLang);
      return "【免費示範翻譯 → " + dstMeta.shortLabel + "】" + text + "（設定免費 Gemini Key 即可即時語音翻譯）";
    }

    async function translateTextTurn(sideKey, text, presetDst) {
      var clean = String(text || "").trim();
      if (!clean) return;
      var pair = getPairForSide(sideKey);
      var srcResolved = pair.srcLang === "auto" ? "zh-TW" : pair.srcLang;
      var apiKey = hooks.getByokKey ? hooks.getByokKey() : "";

      lastTurn = {
        side: sideKey,
        srcLang: srcResolved,
        dstLang: pair.dstLang,
        srcText: clean,
        dstText: presetDst || "翻譯中…",
        pcmChunks: []
      };
      renderTranscriptCards();

      if (presetDst && !apiKey) {
        speakWithWebSpeech(presetDst, pair.dstLang);
        return;
      }

      if (apiKey) {
        var warm = warmSessions[sideKey];
        if (warm && warm.status === "ready" && warm.ws && warm.ws.readyState === 1) {
          warm.inBuf = [clean];
          warm.outBuf = [];
          warm.pcmChunks = [];
          warm.ws.send(JSON.stringify({ realtimeInput: { text: clean } }));
          return;
        }
        try {
          var out = await translateViaByokRest(clean, pair.srcLang, pair.dstLang, apiKey);
          lastTurn.dstText = out || clean;
          renderTranscriptCards();
          speakWithWebSpeech(lastTurn.dstText, pair.dstLang);
          if (hooks.addMessage) {
            hooks.addMessage("user", clean);
            hooks.addMessage("assistant", "[" + getLangMeta(pair.dstLang).shortLabel + "] " + lastTurn.dstText);
          }
          return;
        } catch (_) {}
      }

      var demoOut = presetDst || lookupDemoTranslation(clean, srcResolved, pair.dstLang);
      lastTurn.dstText = demoOut;
      renderTranscriptCards();
      speakWithWebSpeech(demoOut, pair.dstLang);
    }

    function stopMicCapture() {
      activeSide = null;
      micState.activeSide = null;
      try { if (micState.processor) micState.processor.disconnect(); } catch (_) {}
      try { if (micState.source) micState.source.disconnect(); } catch (_) {}
      try { if (micState.stream) micState.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (_) {}
      try { if (micState.ctx && micState.ctx.state !== "closed") micState.ctx.close(); } catch (_) {}
      micState.processor = null;
      micState.source = null;
      micState.stream = null;
      micState.ctx = null;
      renderWalkieButtons();
    }

    function runDemoSideTurn(sideKey) {
      var pair = getPairForSide(sideKey);
      var srcResolved = pair.srcLang === "auto" ? "zh-TW" : pair.srcLang;
      if (sideKey === "B" && STAFF_DEMO_REPLIES[srcResolved]) {
        var rep = STAFF_DEMO_REPLIES[srcResolved];
        var dstTxt = rep.tr[pair.dstLang] || lookupDemoTranslation(rep.src, srcResolved, pair.dstLang);
        translateTextTurn("B", rep.src, dstTxt);
        return;
      }
      var item = DEMO_PHRASES[demoIndex % DEMO_PHRASES.length];
      demoIndex += 1;
      var srcTxt = item.texts[srcResolved] || item.texts["zh-TW"];
      var dstTxt2 = item.texts[pair.dstLang] || lookupDemoTranslation(srcTxt, srcResolved, pair.dstLang);
      translateTextTurn(sideKey, srcTxt, dstTxt2);
    }

    function startMicForSide(sideKey) {
      if (activeSide === sideKey) {
        stopMicCapture();
        return;
      }
      stopMicCapture();
      var apiKey = hooks.getByokKey ? hooks.getByokKey() : "";
      if (!apiKey) {
        runDemoSideTurn(sideKey);
        return;
      }
      var warm = warmSessions[sideKey];
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (warm && warm.status === "ready" && warm.ws && warm.ws.readyState === 1 && AudioCtx && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        activeSide = sideKey;
        micState.activeSide = sideKey;
        renderWalkieButtons();
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
          if (activeSide !== sideKey) {
            stream.getTracks().forEach(function (t) { t.stop(); });
            return;
          }
          var ctx = new AudioCtx();
          var src = ctx.createMediaStreamSource(stream);
          var proc = ctx.createScriptProcessor(4096, 1, 1);
          micState.stream = stream;
          micState.ctx = ctx;
          micState.source = src;
          micState.processor = proc;
          proc.onaudioprocess = function (e) {
            if (activeSide !== sideKey || isEchoLocked()) return;
            var s = warmSessions[sideKey];
            if (!s || s.status !== "ready" || !s.ws || s.ws.readyState !== 1) return;
            var samples = e.inputBuffer.getChannelData(0);
            var b64 = downsampleToInt16Base64(samples, ctx.sampleRate || 48000, 16000);
            s.ws.send(JSON.stringify({
              realtimeInput: { audio: { data: b64, mimeType: "audio/pcm;rate=16000" } }
            }));
          };
          src.connect(proc);
          proc.connect(ctx.destination);
        }).catch(function () {
          stopMicCapture();
          runDemoSideTurn(sideKey);
        });
        return;
      }
      // Fallback: Web SpeechRecognition + REST translate
      var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRec) {
        runDemoSideTurn(sideKey);
        return;
      }
      var pair = getPairForSide(sideKey);
      var rec = new SpeechRec();
      rec.lang = getLangMeta(pair.srcLang === "auto" ? "zh-TW" : pair.srcLang).bcp47;
      rec.interimResults = false;
      activeSide = sideKey;
      renderWalkieButtons();
      rec.onresult = function (ev) {
        var spoken = ev && ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : "";
        activeSide = null;
        renderWalkieButtons();
        if (spoken.trim()) translateTextTurn(sideKey, spoken.trim());
      };
      rec.onerror = rec.onend = function () {
        activeSide = null;
        renderWalkieButtons();
      };
      try { rec.start(); } catch (_) {
        activeSide = null;
        renderWalkieButtons();
        runDemoSideTurn(sideKey);
      }
    }

    function bindWalkieButton(btn, sideKey) {
      if (!btn) return;
      var downAt = 0;
      var startedOnDown = false;
      btn.addEventListener("pointerdown", function () {
        downAt = Date.now();
        startedOnDown = false;
        if (!activeSide) {
          startedOnDown = true;
          startMicForSide(sideKey);
        }
      });
      btn.addEventListener("pointerup", function () {
        var held = Date.now() - downAt;
        if (held >= 450 && activeSide === sideKey) {
          startedOnDown = false;
          stopMicCapture();
        }
      });
      btn.addEventListener("click", function () {
        if (startedOnDown && (Date.now() - downAt) < 450) {
          startedOnDown = false;
          return;
        }
        startedOnDown = false;
        startMicForSide(sideKey);
      });
    }

    function onLanguagesChanged() {
      renderAll();
      if (hooks.onLanguagesChanged) {
        hooks.onLanguagesChanged(getSourceLang(), getTargetLang());
      }
      if (isOpen) {
        warmDualSessions();
      }
    }

    function openPanel() {
      isOpen = true;
      if (panel) panel.classList.add("open");
      renderAll();
      warmDualSessions();
      if (hooks.onPanelToggle) hooks.onPanelToggle(true);
    }

    function closePanel() {
      isOpen = false;
      stopMicCapture();
      clearEchoLock();
      closeWarmSessions();
      if (fsModal) fsModal.classList.remove("open");
      if (panel) panel.classList.remove("open");
      if (hooks.onPanelToggle) hooks.onPanelToggle(false);
    }

    function openFullscreen() {
      if (!fsModal) return;
      fsModal.classList.add("open");
      renderTranscriptCards();
    }

    // 綁定事件
    if (srcSelect) {
      srcSelect.addEventListener("change", function () {
        setSourceLang(srcSelect.value);
        onLanguagesChanged();
      });
    }
    if (dstSelect) {
      dstSelect.addEventListener("change", function () {
        setTargetLang(dstSelect.value);
        onLanguagesChanged();
      });
    }
    if (btnSwap) {
      btnSwap.addEventListener("click", function () {
        swapLanguages();
        onLanguagesChanged();
      });
    }
    if (btnFlip180) {
      btnFlip180.addEventListener("click", function () {
        flip180 = !flip180;
        renderAll();
      });
    }
    if (btnExit) {
      btnExit.addEventListener("click", function () {
        closePanel();
      });
    }
    if (btnKeyLink) {
      btnKeyLink.addEventListener("click", function () {
        if (hooks.openSettings) hooks.openSettings();
      });
    }
    if (btnReplay) btnReplay.addEventListener("click", replayLastAudio);
    if (btnFlipReplay) btnFlipReplay.addEventListener("click", replayLastAudio);
    if (btnFsReplay) btnFsReplay.addEventListener("click", replayLastAudio);
    if (btnFullscreen) btnFullscreen.addEventListener("click", openFullscreen);
    if (btnFlipFullscreen) btnFlipFullscreen.addEventListener("click", openFullscreen);
    if (btnFsClose && fsModal) {
      btnFsClose.addEventListener("click", function () {
        fsModal.classList.remove("open");
      });
    }
    if (textForm && textInput) {
      textForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var v = textInput.value.trim();
        textInput.value = "";
        if (v) translateTextTurn("A", v);
      });
    }

    bindWalkieButton(btnSideA, "A");
    bindWalkieButton(btnSideB, "B");
    renderDemoChips();
    renderAll();

    return {
      open: openPanel,
      close: closePanel,
      isOpen: function () { return isOpen; },
      isFlip180: function () { return flip180; },
      renderAll: renderAll,
      applyShortcut: applyShortcut,
      swapLanguages: function () { swapLanguages(); onLanguagesChanged(); },
      warmDualSessions: warmDualSessions,
      closeWarmSessions: closeWarmSessions,
      isEchoLocked: isEchoLocked
    };
  }

  window.XIAOQING_TRAVEL = {
    LANG_META: LANG_META,
    SOURCE_LANG_ORDER: SOURCE_LANG_ORDER,
    TARGET_LANG_ORDER: TARGET_LANG_ORDER,
    SHORTCUTS: SHORTCUTS,
    getLangMeta: getLangMeta,
    getSourceLang: getSourceLang,
    getTargetLang: getTargetLang,
    setSourceLang: setSourceLang,
    setTargetLang: setTargetLang,
    swapLanguages: swapLanguages,
    buildTranslateSystemInstruction: buildTranslateSystemInstruction,
    buildTranslateLiveSetupPayload: buildTranslateLiveSetupPayload,
    createController: createController
  };
})();
