// 小晴線上版 v6.2 劇院分鏡與雙軸微光狀態機：
// 1. 不說話待機：純關心/傾聽輪播（5.0s / 800ms 零掉黑疊化）
// 2. 說話中：依對話語境選 1/6 古裝說話影片（現代裝採 30s 說話片）
// 3. 說話完：接 1 支非說話收尾影片（4.2s）再滑回待機
// 4. 雙軸微光：依晝夜時段 × 即時心境低飽和混色呼吸
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  if (!data) return;

  var WARDROBE_KEY = "xiaoqing_wardrobe";
  var CHARACTER_KEY = "xiaoqing_character";
  var STAGE_MODE_KEY = "xiaoqing_stage_mode";
  var CROSSFADE_MS = 800;
  var IDLE_RETURN_XFADE_MS = 800;
  var SPEECH_CLOSING_MS = 4200;
  var IDLE_CAROUSEL_INTERVAL_MS = 5000;

  var rootEl = document.getElementById("cinemaRoot");
  var ambientEl = document.querySelector(".portrait-ambient");
  var portraitFrameEl = document.getElementById("portraitFrame");
  var videoA = document.getElementById("avatarVideoA");
  var videoB = document.getElementById("avatarVideoB");
  var videoSpeak = document.getElementById("avatarVideoSpeak");
  var coVideoA = document.getElementById("coAvatarVideoA");
  var coVideoB = document.getElementById("coAvatarVideoB");
  var primaryBadgeEl = document.getElementById("primaryPortraitBadge");
  var coBadgeEl = document.getElementById("coPortraitBadge");
  var badgeEl = document.getElementById("storyboardBadge");
  var dotsEl = document.getElementById("storyboardDots");
  var orbBars = Array.prototype.slice.call(document.querySelectorAll("#orbWave .orb-bar"));
  var orbHalo = document.getElementById("orbHalo");
  var voiceOrb = document.getElementById("voiceOrb");

  // ── 晝夜 × 心境 雙軸微光配置（對齊本機 v6.2） ─────────────────────────
  var CIRCADIAN_META = {
    morning_glow: {
      emoji: "🌅",
      label: "晨光清醒",
      core: [122, 96, 48, 0.30],
      mid: [56, 42, 20, 0.15],
      speakCore: [146, 114, 58, 0.38],
      speakMid: [44, 108, 128, 0.14]
    },
    focused_day: {
      emoji: "☀️",
      label: "專注陪伴",
      core: [42, 88, 110, 0.30],
      mid: [20, 44, 62, 0.15],
      speakCore: [54, 112, 138, 0.38],
      speakMid: [38, 92, 118, 0.16]
    },
    warm_dusk: {
      emoji: "🌇",
      label: "黃昏柔暖",
      core: [116, 64, 68, 0.32],
      mid: [58, 28, 36, 0.16],
      speakCore: [138, 78, 82, 0.40],
      speakMid: [96, 56, 72, 0.16]
    },
    quiet_night: {
      emoji: "🌙",
      label: "深夜靜謐",
      core: [58, 46, 98, 0.28],
      mid: [24, 18, 48, 0.14],
      speakCore: [78, 62, 126, 0.36],
      speakMid: [36, 52, 92, 0.15]
    }
  };

  var MOOD_LABELS = {
    idle: "平靜待命",
    calm: "平靜專注",
    happy: "輕快愉悅",
    curious: "好奇探索",
    care: "溫柔關懷",
    thinking: "靜心思考",
    relax: "舒緩放鬆",
    gentle: "輕柔陪伴",
    praise: "欣慰肯定",
    shy: "微帶羞怯",
    sad: "淡淡心疼",
    surprised: "微微驚喜"
  };

  var MOOD_AMBIENT_TINTS = {
    idle: { tint: [64, 68, 86], weight: 0.0, breathSec: 8.8 },
    calm: { tint: [46, 94, 114], weight: 0.24, breathSec: 8.4 },
    happy: { tint: [148, 118, 62], weight: 0.28, breathSec: 6.8 },
    curious: { tint: [62, 118, 134], weight: 0.26, breathSec: 7.0 },
    care: { tint: [132, 78, 86], weight: 0.28, breathSec: 7.6 },
    thinking: { tint: [76, 72, 128], weight: 0.26, breathSec: 8.2 },
    relax: { tint: [68, 60, 110], weight: 0.24, breathSec: 9.2 },
    gentle: { tint: [122, 86, 78], weight: 0.24, breathSec: 8.4 },
    praise: { tint: [138, 112, 58], weight: 0.28, breathSec: 6.8 },
    shy: { tint: [136, 82, 96], weight: 0.26, breathSec: 7.4 },
    sad: { tint: [54, 74, 112], weight: 0.26, breathSec: 9.4 },
    surprised: { tint: [86, 126, 138], weight: 0.28, breathSec: 6.4 }
  };

  var INTENT_TO_MOOD = {
    greet: "happy",
    welcome: "happy",
    cheer: "happy",
    wink_cheer: "happy",
    peace: "happy",
    celebrate: "happy",
    joy: "happy",
    cheek_cup: "happy",
    laugh: "happy",
    praise: "praise",
    ok: "praise",
    done: "praise",
    care: "care",
    heart: "care",
    finger_heart: "care",
    listen: "care",
    salute: "gentle",
    explain: "calm",
    count: "calm",
    thinking: "thinking",
    think_eureka: "thinking",
    hold_on: "thinking",
    curious: "curious",
    relax: "relax",
    relief: "relax",
    farewell: "relax",
    bye: "relax",
    shy: "shy",
    shy_blush: "shy",
    worried_bloom: "sad",
    reassure: "sad",
    pout: "sad",
    surprised: "surprised",
    surprise: "surprised"
  };

  var CLOSING_MOOD_TO_PANEL = {
    hanfu: {
      ok: "hanfu_18_ok_done",
      done: "hanfu_18_ok_done",
      praise: "hanfu_06_thumbsup_praise",
      farewell: "hanfu_24_wave_bye_goodnight",
      bye: "hanfu_24_wave_bye_goodnight",
      care: "hanfu_22_gentle_sigh_relax",
      relax: "hanfu_22_gentle_sigh_relax",
      worried_bloom: "hanfu_15_heart_chest",
      reassure: "hanfu_15_heart_chest",
      heart: "hanfu_15_heart_chest",
      finger_heart: "hanfu_10_finger_heart",
      shy: "hanfu_09_shy_blush",
      wink_cheer: "hanfu_12_wink_cheer",
      cheer: "hanfu_12_wink_cheer",
      peace: "hanfu_11_peace_joy",
      celebrate: "hanfu_11_peace_joy",
      laugh: "hanfu_13_sleeve_laugh",
      think_eureka: "hanfu_02_classical_salute",
      thinking: "hanfu_02_classical_salute",
      hold_on: "hanfu_02_classical_salute",
      pout: "hanfu_17_cheek_puff_pout",
      greet: "hanfu_02_classical_salute",
      welcome: "hanfu_21_open_hands_welcome",
      surprised: "hanfu_14_surprised_delight",
      surprise: "hanfu_14_surprised_delight",
      cheek_cup: "hanfu_07_cheek_cup_joy",
      joy: "hanfu_07_cheek_cup_joy",
      curious: "hanfu_23_curious_tilt",
      listen: "hanfu_03_nod_listen",
      count: "hanfu_18_ok_done",
      explain: "hanfu_02_classical_salute",
      salute: "hanfu_02_classical_salute"
    },
    modern: {
      ok: "flow_video5_praise_thumbsup_6s",
      done: "flow_video5_praise_thumbsup_6s",
      praise: "flow_video5_praise_thumbsup_6s",
      farewell: "flow_video3_wave_hello_6s",
      bye: "flow_video3_wave_hello_6s",
      care: "flow_video7_care_lean_in_6s",
      relax: "flow_video7_care_lean_in_6s",
      worried_bloom: "flow_video2_worried_to_bloom_6s",
      reassure: "flow_video2_worried_to_bloom_6s",
      heart: "flow_video6_finger_heart_shy_6s",
      finger_heart: "flow_video6_finger_heart_shy_6s",
      shy: "flow_video6_finger_heart_shy_6s",
      wink_cheer: "flow_video8_wink_cheer_6s",
      cheer: "flow_video8_wink_cheer_6s",
      peace: "flow_video5_praise_thumbsup_6s",
      celebrate: "flow_video5_praise_thumbsup_6s",
      laugh: "flow_video1_cheek_cup_joy_6s",
      think_eureka: "flow_video5_praise_thumbsup_6s",
      thinking: "flow_video5_praise_thumbsup_6s",
      hold_on: "flow_video2_worried_to_bloom_6s",
      pout: "flow_video6_finger_heart_shy_6s",
      greet: "flow_video1_cheek_cup_joy_6s",
      welcome: "flow_video3_wave_hello_6s",
      surprised: "flow_video1_cheek_cup_joy_6s",
      surprise: "flow_video1_cheek_cup_joy_6s",
      cheek_cup: "flow_video1_cheek_cup_joy_6s",
      joy: "flow_video1_cheek_cup_joy_6s",
      curious: "flow_video4_thinking_eureka_6s",
      listen: "flow_video7_care_lean_in_6s",
      count: "flow_video5_praise_thumbsup_6s",
      explain: "flow_video5_praise_thumbsup_6s",
      salute: "flow_video5_praise_thumbsup_6s"
    }
  };

  var DEFAULT_CLOSING_ROTATION = {
    hanfu: [
      "hanfu_02_classical_salute",
      "hanfu_18_ok_done",
      "hanfu_15_heart_chest",
      "hanfu_22_gentle_sigh_relax"
    ],
    modern: [
      "flow_video5_praise_thumbsup_6s",
      "flow_video6_finger_heart_shy_6s",
      "flow_video8_wink_cheer_6s",
      "flow_video7_care_lean_in_6s"
    ]
  };

  function getCircadianPhaseFromClock() {
    var h = new Date().getHours();
    if (h >= 6 && h < 11) return "morning_glow";
    if (h >= 11 && h < 18) return "focused_day";
    if (h >= 18 && h < 22) return "warm_dusk";
    return "quiet_night";
  }

  function defaultMoodForPhase(phase) {
    if (phase === "morning_glow") return "happy";
    if (phase === "warm_dusk") return "care";
    if (phase === "quiet_night") return "relax";
    return "calm";
  }

  function normalizeMoodKey(raw, fallbackPhase) {
    var k = String(raw || "").trim().toLowerCase();
    if (k && MOOD_AMBIENT_TINTS[k]) return k;
    if (k && INTENT_TO_MOOD[k]) return INTENT_TO_MOOD[k];
    return defaultMoodForPhase(fallbackPhase || getCircadianPhaseFromClock());
  }

  function blendRgba(base, tint, weight, maxAlpha) {
    var w = Math.max(0, Math.min(0.34, weight));
    var r = Math.round(base[0] * (1 - w) + tint[0] * w);
    var g = Math.round(base[1] * (1 - w) + tint[1] * w);
    var b = Math.round(base[2] * (1 - w) + tint[2] * w);
    var a = Math.max(0.08, Math.min(maxAlpha, base[3]));
    return "rgba(" + r + ", " + g + ", " + b + ", " + a.toFixed(2) + ")";
  }

  var savedWardrobe = "hanfu";
  try {
    var w = localStorage.getItem(WARDROBE_KEY);
    if (w === "modern" || w === "hanfu") savedWardrobe = w;
  } catch (_) {}
  var savedCharacter = "xiaoqing";
  try {
    var ch = localStorage.getItem(CHARACTER_KEY);
    if (ch === "xiaoshimei" || ch === "xiaoqing") savedCharacter = ch;
  } catch (_) {}
  var savedStageMode = "single";
  try {
    var sm = localStorage.getItem(STAGE_MODE_KEY);
    if (sm === "dual" || sm === "single") savedStageMode = sm;
  } catch (_) {}

  var bootPhase = getCircadianPhaseFromClock();
  var state = {
    character: savedCharacter,
    stageMode: savedStageMode,
    wardrobe: savedWardrobe,
    coSlot: "A",
    coCarouselIndex: 0,
    coCarouselTimer: null,
    activeSlot: "A",
    activePanelId: savedCharacter === "xiaoshimei"
      ? "idle_calm"
      : (savedWardrobe === "hanfu" ? "hanfu_03_nod_listen" : "flow_video7_care_lean_in_6s"),
    speakingMode: "idle_carousel",
    idleCarouselTheme: "welcome_relax",
    idleCarouselSequence: [],
    idleCarouselIndex: 0,
    idleCarouselIntervalMs: IDLE_CAROUSEL_INTERVAL_MS,
    idleCarouselActive: false,
    lastContext: { replyText: "", userText: "", explicitIntent: "" },
    ttsEnabled: true,
    speaking: false,
    userSpeaking: false,
    listening: false,
    circadianPhase: bootPhase,
    mood: defaultMoodForPhase(bootPhase),
    swapSeq: 0,
    tailTimer: null,
    userSpeakingTimer: null,
    idleCarouselTimer: null,
    manualPreviewTimer: null,
    fallbackSpeakTimer: null,
    xfadeCleanupTimer: null,
    lastPanelId: "",
    lastClosingId: "",
    lastTimeline: [],
    warmed: Object.create(null)
  };

  function getAmbientInfo() {
    var phase = CIRCADIAN_META[state.circadianPhase] ? state.circadianPhase : getCircadianPhaseFromClock();
    var meta = CIRCADIAN_META[phase];
    var moodKey = normalizeMoodKey(state.mood, phase);
    var spec = MOOD_AMBIENT_TINTS[moodKey] || MOOD_AMBIENT_TINTS.calm;
    var evo = data.evolutionSnapshot || { generation: 7 };
    return {
      phase: phase,
      phaseEmoji: meta.emoji,
      phaseLabel: meta.label,
      mood: moodKey,
      moodLabel: MOOD_LABELS[moodKey] || moodKey,
      breathSec: spec.breathSec,
      generation: evo.generation || 7
    };
  }

  function applyDualAxisAmbient(moodOverride) {
    var phase = getCircadianPhaseFromClock();
    state.circadianPhase = phase;
    var meta = CIRCADIAN_META[phase] || CIRCADIAN_META.focused_day;
    var moodKey = normalizeMoodKey(moodOverride !== undefined ? moodOverride : state.mood, phase);
    state.mood = moodKey;
    var spec = MOOD_AMBIENT_TINTS[moodKey] || MOOD_AMBIENT_TINTS.calm;

    var core = blendRgba(meta.core, spec.tint, spec.weight, 0.34);
    var mid = blendRgba(meta.mid, spec.tint, spec.weight * 0.85, 0.18);
    var speakCore = blendRgba(meta.speakCore, spec.tint, spec.weight * 0.9, 0.42);
    var speakMid = blendRgba(meta.speakMid, spec.tint, spec.weight * 0.75, 0.20);

    if (rootEl) {
      rootEl.dataset.circadian = phase;
      rootEl.dataset.mood = moodKey;
    }
    if (ambientEl) {
      ambientEl.style.setProperty("--ambient-core", core);
      ambientEl.style.setProperty("--ambient-mid", mid);
      ambientEl.style.setProperty("--ambient-speak-core", speakCore);
      ambientEl.style.setProperty("--ambient-speak-mid", speakMid);
      ambientEl.style.setProperty("--ambient-breath-dur", spec.breathSec.toFixed(1) + "s");
    }
    try {
      window.dispatchEvent(new CustomEvent("xiaoqing:ambient", { detail: getAmbientInfo() }));
    } catch (_) {}
    return getAmbientInfo();
  }

  function setMood(moodOrIntent) {
    return applyDualAxisAmbient(moodOrIntent || defaultMoodForPhase(getCircadianPhaseFromClock()));
  }

  function getCharacterConfig(cid) {
    var key = cid || state.character || "xiaoqing";
    var chars = data.characters || {};
    return chars[key] || chars.xiaoqing || {
      id: "xiaoqing",
      name: "小晴",
      emoji: "🌸",
      userTitle: "Frank",
      liveVoice: "Zephyr",
      ttsPitch: 1.06,
      ttsRate: 1.02,
      supportsWardrobe: true
    };
  }

  function getCoCharacterId() {
    return state.character === "xiaoqing" ? "xiaoshimei" : "xiaoqing";
  }

  function getWardrobeConfig(wId) {
    return data.wardrobes[wId || state.wardrobe] || data.wardrobes.hanfu;
  }

  function resolvePanelById(panelId, wId) {
    var cfg = getWardrobeConfig(wId);
    if (!panelId) return null;
    if (state.character === "xiaoshimei" && !wId) {
      var sm = getCharacterConfig("xiaoshimei");
      var smFound = (sm.panels || []).find(function (p) { return p.id === panelId; });
      if (smFound) return smFound;
      var smSp = (sm.speakingVideos || []).find(function (s) { return s.id === panelId; });
      if (smSp) return smSp;
    }
    var smAll = getCharacterConfig("xiaoshimei");
    if (smAll && Array.isArray(smAll.panels)) {
      var smHit = smAll.panels.find(function (p) { return p.id === panelId; });
      if (smHit && (state.character === "xiaoshimei" || String(panelId).indexOf("idle_") === 0 || String(panelId).indexOf("speak_") === 0 || panelId === "close_nod")) {
        return smHit;
      }
    }
    if (panelId === "hanfu_idle") {
      return {
        id: "hanfu_idle",
        label: "靜心陪伴",
        emoji: "🪷",
        src: cfg.idle || "media/hanfu/hanfu_idle.mp4"
      };
    }
    if (panelId === "modern_idle") {
      return {
        id: "modern_idle",
        label: "靜心陪伴",
        emoji: "✨",
        src: cfg.idle || "media/modern/modern_idle.mp4"
      };
    }
    var found = cfg.panels.find(function (p) { return p.id === panelId; });
    if (found) return found;
    if (Array.isArray(cfg.speakingVideos)) {
      var sp = cfg.speakingVideos.find(function (s) { return s.id === panelId; });
      if (sp) return sp;
    }
    return null;
  }

  function getSpeakingVideosList(wId) {
    var cfg = getWardrobeConfig(wId);
    if (Array.isArray(cfg.speakingVideos) && cfg.speakingVideos.length) {
      return cfg.speakingVideos;
    }
    return [
      {
        id: cfg.id === "modern" ? "modern_speaking_30s" : "hanfu_speak_explain",
        scene: "explain",
        label: "溫柔說明",
        emoji: "💬",
        src: cfg.speaking30s || (cfg.id === "modern" ? "media/modern/modern_speaking_30s.mp4" : "media/hanfu/speaking/hanfu_speak_explain.mp4"),
        moods: ["explain", "welcome", "salute", "listen"]
      }
    ];
  }

  function getSpeakingDefaultMeta(wId) {
    var list = getSpeakingVideosList(wId);
    return list[0];
  }

  function selectSpeakingVideo(replyText, userText, explicitIntent, wId) {
    if (state.character === "xiaoshimei") {
      var smCfg = getCharacterConfig("xiaoshimei");
      var smList = smCfg.speakingVideos || [];
      var smIntent = String(explicitIntent || "").trim().toLowerCase();
      var smCombined = (String(replyText || "") + " " + String(userText || "")).trim();
      if (!smIntent) {
        if (/辛苦|累|休息|喝水|照顧|保重|擔心|晚安|拜拜/.test(smCombined)) smIntent = "care";
        else if (/棒|讚|愛心|謝謝|可愛|害羞|開心|加油|搞定|完成|早安|午安|哈囉|嗨/.test(smCombined)) smIntent = "praise";
        else smIntent = "explain";
      }
      var smPick = smList.find(function (entry) {
        return entry.id === smIntent || entry.scene === smIntent || (Array.isArray(entry.moods) && entry.moods.indexOf(smIntent) >= 0);
      }) || smList[0];
      return {
        id: smPick.id,
        scene: smPick.scene,
        emoji: smPick.emoji || "🪷",
        label: "說話中 · " + smPick.label,
        src: smPick.src,
        mood: smIntent
      };
    }
    var cfg = getWardrobeConfig(wId);
    var list = getSpeakingVideosList(cfg.id);
    if (cfg.id === "modern" || list.length <= 1) {
      var sp0 = list[0];
      return {
        id: sp0.id,
        scene: sp0.scene || "explain",
        emoji: sp0.emoji || "🗣️",
        label: "說話中 · " + (sp0.label || "溫柔說明"),
        src: sp0.src,
        mood: explicitIntent || "explain"
      };
    }

    var effMood = String(explicitIntent || "").trim().toLowerCase();
    var combined = (String(replyText || "") + " " + String(userText || "")).trim();
    if (!effMood && combined) {
      var cls = classifySemantic(replyText, userText, null, 0.55);
      if (cls && cls.score > 0 && cls.intent && cls.intent !== "default" && cls.intent !== "panel_kw") {
        effMood = String(cls.intent).toLowerCase();
      }
    }
    if (!effMood) {
      if (/第一|第二|第三|重點|條列|步驟|[1-3][\.、]/.test(combined)) effMood = "count";
      else if (/早安|午安|哈囉|嗨|你好|晚安|再見|掰掰/.test(combined)) effMood = "greet";
      else if (/想想|思考|查一下|靈感|分析|研究/.test(combined)) effMood = "think_eureka";
      else if (/辛苦|累|休息|喝水|照顧|保重|擔心/.test(combined)) effMood = "care";
      else if (/棒|讚|愛心|謝謝|可愛|害羞|開心|加油|搞定|完成/.test(combined)) effMood = "praise";
      else effMood = "explain";
    }

    var chosen = null;
    for (var i = 0; i < list.length; i++) {
      var entry = list[i];
      if (
        entry.id === effMood ||
        entry.scene === effMood ||
        (Array.isArray(entry.moods) && entry.moods.indexOf(effMood) >= 0)
      ) {
        chosen = entry;
        break;
      }
    }
    if (!chosen) chosen = list[0];
    return {
      id: chosen.id,
      scene: chosen.scene,
      emoji: chosen.emoji || "🗣️",
      label: "說話中 · " + chosen.label,
      src: chosen.src,
      mood: effMood
    };
  }

  function selectClosingPanel(replyText, userText, explicitIntent, preferredPanelId, wId) {
    if (state.character === "xiaoshimei") {
      var smCloseCfg = getCharacterConfig("xiaoshimei");
      var smCloseId = preferredPanelId && (smCloseCfg.panels || []).some(function (p) { return p.id === preferredPanelId && String(p.id).indexOf("speak_") !== 0; })
        ? preferredPanelId
        : (smCloseCfg.closingPanel || "close_nod");
      var smClosePanel = (smCloseCfg.panels || []).find(function (p) { return p.id === smCloseId; }) || (smCloseCfg.panels || [])[0];
      if (smClosePanel) state.lastClosingId = smClosePanel.id;
      return smClosePanel;
    }
    var cfg = getWardrobeConfig(wId);
    var activeW = cfg.id;
    var table = CLOSING_MOOD_TO_PANEL[activeW] || CLOSING_MOOD_TO_PANEL.hanfu;
    var clean = (String(replyText || "") + " " + String(userText || "")).trim();
    var pickedId = "";

    if (preferredPanelId) {
      var prefPanel = resolvePanelById(preferredPanelId, activeW);
      if (prefPanel && !String(prefPanel.id).startsWith("hanfu_speak_")) {
        pickedId = prefPanel.id;
      }
    }

    if (!pickedId && explicitIntent) {
      var expKey = String(explicitIntent).trim().toLowerCase();
      if (table[expKey]) pickedId = table[expKey];
    }

    if (!pickedId && clean) {
      if (activeW === "hanfu") {
        if (/晚安|掰掰|再見|明天見|去睡/.test(clean)) pickedId = "hanfu_24_wave_bye_goodnight";
        else if (/完成|搞定|辦妥|上線|沒問題/.test(clean)) pickedId = "hanfu_18_ok_done";
        else if (/很棒|真棒|優秀|讚|厲害|太強/.test(clean)) pickedId = "hanfu_06_thumbsup_praise";
        else if (/愛心|謝謝|喜歡|暖心/.test(clean)) pickedId = "hanfu_10_finger_heart";
        else if (/害羞|誇獎|臉紅|可愛/.test(clean)) pickedId = "hanfu_09_shy_blush";
        else if (/加油|打氣|撐住/.test(clean)) pickedId = "hanfu_12_wink_cheer";
        else if (/辛苦|累|休息|喝水|放鬆|眼睛/.test(clean)) pickedId = "hanfu_22_gentle_sigh_relax";
      } else {
        if (/完成|搞定|很棒|真棒|讚/.test(clean)) pickedId = "flow_video5_praise_thumbsup_6s";
        else if (/愛心|謝謝|害羞/.test(clean)) pickedId = "flow_video6_finger_heart_shy_6s";
        else if (/加油|打氣/.test(clean)) pickedId = "flow_video8_wink_cheer_6s";
        else if (/辛苦|累|休息|喝水/.test(clean)) pickedId = "flow_video7_care_lean_in_6s";
      }
    }

    if (!pickedId && clean) {
      var sem = classifySemantic(replyText, userText, null, 0.55);
      if (sem && sem.score > 0 && sem.intent && table[sem.intent]) {
        pickedId = table[sem.intent];
      }
    }

    var rot = DEFAULT_CLOSING_ROTATION[activeW] || DEFAULT_CLOSING_ROTATION.hanfu;
    if (!pickedId || (pickedId === state.lastClosingId && !preferredPanelId && !explicitIntent)) {
      var alt = rot.find(function (pid) { return pid !== state.lastClosingId; }) || rot[0];
      pickedId = alt;
    }

    var panel = resolvePanelById(pickedId, activeW) || resolvePanelById(rot[0], activeW) || cfg.panels[0];
    if (panel) state.lastClosingId = panel.id;
    return panel;
  }

  function prewarmSpeakingVideo(wId) {
    if (!videoSpeak) return;
    var sp = getSpeakingDefaultMeta(wId);
    if (sp && sp.src && videoSpeak.getAttribute("src") !== sp.src) {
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
    if (videoSpeak && videoSpeak.classList.contains("active")) {
      return state.activeSlot === "A" ? videoB : videoA;
    }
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
      var closingPanel = selectClosingPanel(
        state.lastContext.replyText,
        state.lastContext.userText,
        state.lastContext.explicitIntent,
        null,
        state.wardrobe
      );
      if (closingPanel && closingPanel.src) prebufferInactive(closingPanel.src);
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
    var isSpeakingClip =
      String(panel.id || "").indexOf("hanfu_speak_") === 0 ||
      String(panel.id || "").indexOf("speak_") === 0 ||
      panel.id === "modern_speaking_30s";
    var badgeLabel = isSpeakingClip
      ? (panel.label && String(panel.label).indexOf("說話中") === 0 ? panel.label : ("說話中 · " + (panel.label || "溫柔說明")))
      : ((panel.emoji || "🎬") + " " + panel.label);
    badgeEl.textContent = isSpeakingClip && String(badgeLabel).indexOf(panel.emoji || "") !== 0
      ? ((panel.emoji || "🗣️") + " " + badgeLabel)
      : badgeLabel;
    badgeEl.classList.add("visible");

    var seq = state.idleCarouselSequence || [];
    var isCarousel = !isSpeakingClip && !state.speaking && state.speakingMode === "idle_carousel" && seq.length > 0;
    var dotCount = (isSpeakingClip || state.speakingMode === "closing") ? 1 : (isCarousel ? Math.min(6, seq.length) : 6);
    if (dotsEl.childElementCount !== dotCount) {
      dotsEl.innerHTML = "";
      for (var i = 0; i < dotCount; i++) {
        var d = document.createElement("span");
        d.className = "storyboard-dot";
        dotsEl.appendChild(d);
      }
    }
    var activeIdx = 0;
    if (isSpeakingClip || state.speakingMode === "closing") {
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

  function scheduleNextFrame(videoEl, cb) {
    if (videoEl && typeof videoEl.requestVideoFrameCallback === "function") {
      var fired = false;
      var timer = setTimeout(function () {
        if (!fired) { fired = true; cb(); }
      }, 120);
      try {
        videoEl.requestVideoFrameCallback(function () {
          if (!fired) {
            fired = true;
            clearTimeout(timer);
            cb();
          }
        });
        return;
      } catch (_) {
        clearTimeout(timer);
      }
    }
    requestAnimationFrame(function () {
      requestAnimationFrame(cb);
    });
  }

  function swapToElement(incoming, src, panelObj, xfadeMs) {
    if (!incoming) return;
    var seq = ++state.swapSeq;
    var allVideos = [videoA, videoB, videoSpeak].filter(Boolean);
    var outgoing = getActiveCarouselVideo();
    var dur = xfadeMs || CROSSFADE_MS;

    if (state.xfadeCleanupTimer) {
      clearTimeout(state.xfadeCleanupTimer);
      state.xfadeCleanupTimer = null;
    }

    allVideos.forEach(function (v) {
      v.style.setProperty("--cinema-xfade", dur + "ms");
    });

    if (outgoing && outgoing !== incoming) {
      allVideos.forEach(function (v) {
        if (v !== outgoing) v.classList.remove("outgoing");
      });
      outgoing.classList.add("outgoing");
    }

    var committed = false;
    var safetyTimer = null;

    function finishSwapUi() {
      if (seq !== state.swapSeq) return;
      incoming.classList.remove("outgoing");
      incoming.classList.add("active");
      allVideos.forEach(function (v) {
        if (v !== incoming) v.classList.remove("active");
      });
      if (incoming === videoA) state.activeSlot = "A";
      else if (incoming === videoB) state.activeSlot = "B";
      state.activePanelId = panelObj ? panelObj.id : "idle";
      renderHud(panelObj);

      state.xfadeCleanupTimer = setTimeout(function () {
        state.xfadeCleanupTimer = null;
        if (seq !== state.swapSeq) return;
        allVideos.forEach(function (v) {
          if (v !== incoming && !v.classList.contains("active")) {
            v.classList.remove("outgoing");
            try { v.pause(); } catch (_) {}
          }
        });
      }, dur + 90);
    }

    function commit() {
      if (committed || seq !== state.swapSeq) return;
      committed = true;
      if (safetyTimer) { clearTimeout(safetyTimer); safetyTimer = null; }
      incoming.onloadeddata = null;
      incoming.oncanplay = null;
      incoming.onerror = null;
      incoming.play().catch(function () {});
      scheduleNextFrame(incoming, finishSwapUi);
    }

    if (incoming.getAttribute("src") === src && incoming.readyState >= 2) {
      if (incoming === outgoing) {
        incoming.play().catch(function () {});
        renderHud(panelObj);
        return;
      }
      try { incoming.currentTime = 0; } catch (_) {}
      commit();
      return;
    }

    incoming.classList.remove("outgoing");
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
    if (!incoming || incoming === getActiveCarouselVideo()) {
      incoming = (getActiveCarouselVideo() === videoA) ? videoB : videoA;
    }
    swapToElement(incoming, src, panelObj, xfadeMs);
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
    if (state.character === "xiaoshimei") {
      var smIdle = getCharacterConfig("xiaoshimei");
      var smPool = Array.isArray(smIdle.idlePool) && smIdle.idlePool.length ? smIdle.idlePool.slice() : ["idle_calm", "idle_listen"];
      return { theme: "welcome_relax", sequence: smPool };
    }
    var cfg = getWardrobeConfig(wId);
    var activeW = cfg.id;
    var themes = (data.idleCarouselThemes && data.idleCarouselThemes[activeW]) || {};
    var intentMap = data.intentToIdleTheme || {};
    var cleanReply = String(replyText || "").trim();
    var cleanUser = String(userText || "").trim();
    var combined = (cleanReply + " " + cleanUser).trim();

    var allowedIdleSet = Object.create(null);
    if (Array.isArray(cfg.idleCareListenPool) && cfg.idleCareListenPool.length) {
      cfg.idleCareListenPool.forEach(function (pid) { allowedIdleSet[pid] = true; });
    } else {
      cfg.panels.forEach(function (p) { allowedIdleSet[p.id] = true; });
    }

    var theme = "welcome_relax";
    var leadPanels = [];
    function pushUnique(pid) {
      if (pid && allowedIdleSet[pid] && leadPanels.indexOf(pid) === -1) {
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

      if (activeW === "hanfu") {
        if (/辛苦|累|照顧|擔心|眼睛|沒事/.test(combined)) {
          pushUnique("hanfu_16_care_lean_in");
          pushUnique("hanfu_22_gentle_sigh_relax");
        }
        if (/休息|喝水|喝茶|放鬆/.test(combined)) pushUnique("hanfu_22_gentle_sigh_relax");
        if (/謝謝|暖心|安心/.test(combined)) pushUnique("hanfu_15_heart_chest");
        if (/好奇|為什麼|問一下/.test(combined)) pushUnique("hanfu_23_curious_tilt");
        if (/開心|期待|好耶/.test(combined)) pushUnique("hanfu_07_cheek_cup_joy");
        pushUnique("hanfu_03_nod_listen");
      } else {
        if (/辛苦|休息|喝水|眼睛/.test(combined)) pushUnique("flow_video7_care_lean_in_6s");
        if (/謝謝|喜歡|愛心|暖心|害羞/.test(combined)) pushUnique("flow_video6_finger_heart_shy_6s");
        if (/擔心|沒關係|煩惱/.test(combined)) pushUnique("flow_video2_worried_to_bloom_6s");
      }
    }

    var poolList = Array.isArray(cfg.idleCareListenPool) ? cfg.idleCareListenPool : [];
    var themePool = Array.isArray(themes[theme]) ? themes[theme] : [];
    var targetMax = !combined && !explicitIntent ? 5 : 6;
    var seq = [];

    leadPanels.concat(themePool, poolList).forEach(function (pid) {
      if (allowedIdleSet[pid] && seq.indexOf(pid) === -1 && seq.length < targetMax) {
        seq.push(pid);
      }
    });

    if (!seq.length && poolList.length) {
      seq = poolList.slice(0, targetMax);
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
    if (state.speaking || state.speakingMode === "closing") return;
    var seq = state.idleCarouselSequence || [];
    if (!seq.length) return;
    state.idleCarouselActive = true;
    preloadUpcoming(seq[state.idleCarouselIndex % seq.length]);
    var dwell = Math.max(2500, state.idleCarouselIntervalMs || IDLE_CAROUSEL_INTERVAL_MS);
    state.idleCarouselTimer = setTimeout(function () {
      state.idleCarouselTimer = null;
      if (state.speaking || state.speakingMode === "closing") {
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

  function setUserSpeaking(active, holdMs) {
    if (state.userSpeakingTimer) {
      clearTimeout(state.userSpeakingTimer);
      state.userSpeakingTimer = null;
    }
    var next = Boolean(active) && !state.speaking;
    state.userSpeaking = next;
    if (rootEl) rootEl.classList.toggle("user-speaking", next);
    if (next && holdMs > 0) {
      state.userSpeakingTimer = setTimeout(function () {
        state.userSpeakingTimer = null;
        state.userSpeaking = false;
        if (rootEl) rootEl.classList.remove("user-speaking");
      }, holdMs);
    }
  }

  function playSpeakingScene(opts) {
    var options = opts || {};
    cancelTailHold();
    cancelManualPreviewTimer();
    stopIdleCarousel();
    setUserSpeaking(false);
    if (rootEl) rootEl.classList.add("speaking");
    state.speaking = true;
    state.speakingMode = "speaking";

    var sp = selectSpeakingVideo(
      options.replyText || state.lastContext.replyText || "",
      options.userText || state.lastContext.userText || "",
      options.intent || state.lastContext.explicitIntent || "",
      state.wardrobe
    );
    state.lastPanelId = sp.id;
    applyDualAxisAmbient(options.intent || sp.mood || "calm");

    if (videoSpeak && sp.src === getSpeakingDefaultMeta(state.wardrobe).src) {
      swapToElement(videoSpeak, sp.src, sp, options.xfadeMs || CROSSFADE_MS);
    } else {
      swapVideo(sp.src, sp, options.xfadeMs || CROSSFADE_MS);
    }
    preloadUpcoming(sp.id);
    return sp;
  }

  function playSpeaking30s(xfadeMs) {
    return playSpeakingScene({ xfadeMs: xfadeMs });
  }

  function playClosingClip(opts) {
    var options = opts || {};
    cancelTailHold();
    cancelManualPreviewTimer();
    stopIdleCarousel();
    state.speaking = false;
    state.speakingMode = "closing";
    if (rootEl) rootEl.classList.remove("speaking");

    var panel = selectClosingPanel(
      options.replyText !== undefined ? options.replyText : state.lastContext.replyText,
      options.userText !== undefined ? options.userText : state.lastContext.userText,
      options.intent !== undefined ? options.intent : state.lastContext.explicitIntent,
      options.closingPanelId || null,
      state.wardrobe
    );
    if (panel) {
      state.lastPanelId = panel.id;
      swapVideo(panel.src, panel, CROSSFADE_MS);
    }

    var ctx = state.lastContext || {};
    var plan = buildIdleContextCarousel(
      options.replyText !== undefined ? options.replyText : ctx.replyText,
      options.userText !== undefined ? options.userText : ctx.userText,
      options.intent !== undefined ? options.intent : ctx.explicitIntent,
      state.wardrobe
    );
    state.idleCarouselTheme = plan.theme;
    state.idleCarouselSequence = plan.sequence;
    state.idleCarouselIndex = 0;
    if (plan.sequence.length) {
      var firstIdle = resolvePanelById(plan.sequence[0]);
      if (firstIdle && firstIdle.src) prebufferInactive(firstIdle.src);
    }

    state.tailTimer = setTimeout(function () {
      state.tailTimer = null;
      if (!state.speaking) {
        startIdleCarousel(true, IDLE_RETURN_XFADE_MS);
        applyDualAxisAmbient(defaultMoodForPhase(getCircadianPhaseFromClock()));
      }
    }, options.closingMs || SPEECH_CLOSING_MS);
    return panel;
  }

  function playIdle(xfadeMs) {
    cancelTailHold();
    cancelManualPreviewTimer();
    if (rootEl) rootEl.classList.remove("speaking");
    state.speaking = false;
    state.speakingMode = "idle_carousel";
    applyDualAxisAmbient(defaultMoodForPhase(getCircadianPhaseFromClock()));
    startIdleCarousel(true, xfadeMs || IDLE_RETURN_XFADE_MS);
  }

  function playPanelById(panelId, holdMs) {
    cancelTailHold();
    cancelManualPreviewTimer();
    if (panelId === "idle") {
      playIdle(IDLE_RETURN_XFADE_MS);
      return null;
    }
    if (String(panelId || "").indexOf("hanfu_speak_") === 0 || String(panelId || "").indexOf("speak_") === 0 || panelId === "modern_speaking_30s" || panelId === "speaking_30s") {
      return playSpeakingScene({ intent: panelId });
    }
    stopIdleCarousel();
    state.speakingMode = "preview";
    var cfg = getWardrobeConfig();
    var panel = resolvePanelById(panelId) || cfg.panels[0];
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
    var first = list[0] || {};
    return playSpeakingScene({
      replyText: first.text || state.lastContext.replyText || "",
      userText: state.lastContext.userText || "",
      intent: first.intent || state.lastContext.explicitIntent || ""
    });
  }

  function finishExternalSpeaking(opts) {
    return playClosingClip(opts || {});
  }

  function stopCoCarousel() {
    if (state.coCarouselTimer) {
      clearTimeout(state.coCarouselTimer);
      state.coCarouselTimer = null;
    }
    if (coVideoA) { try { coVideoA.pause(); } catch (_) {} }
    if (coVideoB) { try { coVideoB.pause(); } catch (_) {} }
  }

  function getCoClipUrls(coId) {
    if (coId === "xiaoshimei") {
      return ["media/xiaoshimei/idle_calm.mp4", "media/xiaoshimei/idle_listen.mp4"];
    }
    if (state.wardrobe === "modern") {
      return ["media/modern/flow_video7_care_lean_in_6s.mp4", "media/modern/flow_video2_worried_to_bloom_6s.mp4"];
    }
    return ["media/hanfu/hanfu_03_nod_listen.mp4", "media/hanfu/hanfu_16_care_lean_in.mp4", "media/hanfu/hanfu_15_heart_chest.mp4"];
  }

  function syncStageBadges() {
    var prim = getCharacterConfig(state.character);
    var co = getCharacterConfig(getCoCharacterId());
    if (rootEl) {
      rootEl.dataset.character = prim.id;
      rootEl.dataset.stageMode = state.stageMode;
    }
    if (primaryBadgeEl) primaryBadgeEl.textContent = (prim.emoji || "") + " " + prim.name;
    if (coBadgeEl) coBadgeEl.textContent = (co.emoji || "") + " " + co.name;
  }

  function swapCoVideo(src) {
    if (!coVideoA || !coVideoB || !src) return;
    var incoming = state.coSlot === "A" ? coVideoB : coVideoA;
    var outgoing = state.coSlot === "A" ? coVideoA : coVideoB;
    if (outgoing.getAttribute("src") === src && outgoing.classList.contains("active")) {
      outgoing.play().catch(function () {});
      return;
    }
    incoming.muted = true;
    incoming.loop = true;
    incoming.playsInline = true;
    var done = function () {
      incoming.onloadeddata = incoming.oncanplay = incoming.onerror = null;
      incoming.play().catch(function () {});
      incoming.classList.add("active");
      outgoing.classList.remove("active");
      state.coSlot = incoming === coVideoA ? "A" : "B";
      setTimeout(function () {
        if (!outgoing.classList.contains("active")) {
          try { outgoing.pause(); } catch (_) {}
        }
      }, 650);
    };
    incoming.onloadeddata = done;
    incoming.oncanplay = done;
    incoming.onerror = done;
    if (incoming.getAttribute("src") !== src) {
      incoming.src = src;
      incoming.load();
    } else {
      done();
    }
  }

  function startCoCarousel() {
    stopCoCarousel();
    syncStageBadges();
    if (state.stageMode !== "dual") return;
    var coId = getCoCharacterId();
    var clips = getCoClipUrls(coId);
    if (!clips.length) return;
    var curIdx = state.coCarouselIndex % clips.length;
    swapCoVideo(clips[curIdx]);
    state.coCarouselTimer = setTimeout(function () {
      state.coCarouselTimer = null;
      if (state.stageMode !== "dual") return;
      state.coCarouselIndex = (state.coCarouselIndex + 1) % clips.length;
      startCoCarousel();
    }, 5600);
  }

  function setCharacter(cid) {
    var next = cid === "xiaoshimei" ? "xiaoshimei" : "xiaoqing";
    state.character = next;
    try { localStorage.setItem(CHARACTER_KEY, next); } catch (_) {}
    syncStageBadges();
    var plan = buildIdleContextCarousel("", "", "", state.wardrobe);
    state.idleCarouselTheme = plan.theme;
    state.idleCarouselSequence = plan.sequence;
    state.idleCarouselIndex = 0;
    cancelTailHold();
    cancelManualPreviewTimer();
    stopIdleCarousel();
    if (state.speaking) {
      playSpeakingScene({ xfadeMs: IDLE_RETURN_XFADE_MS });
    } else {
      startIdleCarousel(true, IDLE_RETURN_XFADE_MS);
    }
    if (state.stageMode === "dual") {
      state.coCarouselIndex = 0;
      startCoCarousel();
    }
    return getCharacterConfig(next);
  }

  function setStageMode(mode) {
    var next = mode === "dual" ? "dual" : "single";
    state.stageMode = next;
    try { localStorage.setItem(STAGE_MODE_KEY, next); } catch (_) {}
    syncStageBadges();
    if (next === "dual") {
      state.coCarouselIndex = 0;
      startCoCarousel();
    } else {
      stopCoCarousel();
    }
    return next;
  }

  function setWardrobe(wId) {
    var next = wId === "modern" ? "modern" : "hanfu";
    state.wardrobe = next;
    try { localStorage.setItem(WARDROBE_KEY, next); } catch (_) {}
    var cfg = getWardrobeConfig(next);
    if (state.character === "xiaoqing") {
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
        playSpeakingScene({ xfadeMs: IDLE_RETURN_XFADE_MS });
      } else {
        startIdleCarousel(true, IDLE_RETURN_XFADE_MS);
      }
    } else if (state.stageMode === "dual") {
      startCoCarousel();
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
    setUserSpeaking(false);
    state.speaking = true;
    state.speakingMode = "speaking";
    if (rootEl) rootEl.classList.add("speaking");

    if (options.keepPanelId) {
      playPanelById(options.keepPanelId);
    } else {
      playSpeakingScene({
        replyText: options.replyText !== undefined ? options.replyText : text,
        userText: options.userText || state.lastContext.userText || "",
        intent: options.intent || state.lastContext.explicitIntent || ""
      });
    }

    var startedAt = Date.now();
    var MIN_SPEAK_MS = Math.max(3600, Number(minDurationMs) || 0);

    function completeFinish() {
      playClosingClip({
        replyText: options.replyText !== undefined ? options.replyText : text,
        userText: options.userText || state.lastContext.userText || "",
        intent: options.intent || state.lastContext.explicitIntent || "",
        closingPanelId: options.closingPanelId || options.keepPanelId || null
      });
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
      var chCfg = getCharacterConfig(state.character);
      utter.lang = "zh-TW";
      utter.rate = Number(chCfg.ttsRate) || 1.02;
      utter.pitch = Number(chCfg.ttsPitch) || 1.06;
      if (window.XiaoqingVoiceFx && typeof window.XiaoqingVoiceFx.applyToUtterance === "function") {
        window.XiaoqingVoiceFx.applyToUtterance(utter);
      }
      var v = pickTaiwanVoice();
      if (v) utter.voice = v;
      utter.onend = utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      state.fallbackSpeakTimer = setTimeout(completeFinish, MIN_SPEAK_MS);
    }
  }

  // 光球動態波形動畫（待機微呼吸 / 聆聽或說話脈動；演唱中交由 singing.js 驅動節拍）
  function tickOrb(ts) {
    if (!rootEl || !rootEl.classList.contains("singing")) {
      var t = ts * 0.004;
      var energy = state.speaking ? 0.85 : (state.userSpeaking ? 0.78 : (state.listening ? 0.25 : 0.12));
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
    }
    requestAnimationFrame(tickOrb);
  }
  requestAnimationFrame(tickOrb);

  // 初始化：套用晝夜×心境雙軸微光，待機播純關心傾聽輪播，並預熱預設說話影片
  if (portraitFrameEl) portraitFrameEl.classList.add("video-active");
  applyDualAxisAmbient(state.mood);
  setInterval(function () {
    applyDualAxisAmbient(state.mood);
  }, 60000);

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
  syncStageBadges();
  scheduleNextIdleCarouselClip();
  if (state.stageMode === "dual") startCoCarousel();
  if ("speechSynthesis" in window) window.speechSynthesis.getVoices();

  window.XIAOQING_STAGE = {
    getState: function () { return state; },
    getCharacterConfig: getCharacterConfig,
    setCharacter: setCharacter,
    getStageMode: function () { return state.stageMode; },
    setStageMode: setStageMode,
    toggleStageMode: function () { return setStageMode(state.stageMode === "dual" ? "single" : "dual"); },
    getWardrobeConfig: getWardrobeConfig,
    setWardrobe: setWardrobe,
    toggleWardrobe: function () { return setWardrobe(state.wardrobe === "hanfu" ? "modern" : "hanfu"); },
    playPanelById: playPanelById,
    playSpeaking30s: playSpeaking30s,
    playSpeakingScene: playSpeakingScene,
    playClosingClip: playClosingClip,
    finishExternalSpeaking: finishExternalSpeaking,
    selectSpeakingVideo: selectSpeakingVideo,
    selectClosingPanel: selectClosingPanel,
    playTimeline: playTimeline,
    playIdle: playIdle,
    updateIdleContext: updateIdleContext,
    buildIdleContextCarousel: buildIdleContextCarousel,
    classifySemantic: classifySemantic,
    matchPanelForText: matchPanelForText,
    getLastTimeline: function () { return state.lastTimeline.slice(); },
    speakText: speakText,
    stopSpeaking: stopSpeaking,
    setMood: setMood,
    getAmbientInfo: getAmbientInfo,
    setTtsEnabled: function (v) { state.ttsEnabled = !!v; if (!v) stopSpeaking(); },
    setUserSpeaking: setUserSpeaking,
    setListening: function (v) {
      state.listening = !!v;
      if (!state.listening) setUserSpeaking(false);
      if (rootEl) rootEl.classList.toggle("listening", !!v);
    }
  };
})();
