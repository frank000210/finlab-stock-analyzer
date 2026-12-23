/* Reusable zero-cost browser Voice Changer (Web Audio DSP + Web Speech parameter map)
 * Pure manual 6-slider control: speed, pitch, formant, treble, bass, reverb.
 * Zero preset voice buttons; zero-latency passthrough when disabled or all neutral.
 */
(function () {
  "use strict";

  var STORAGE_KEY = "xiaoqing_voice_fx_v1";
  var DEFAULT_SETTINGS = {
    enabled: false,
    speed: 1.0,
    pitch_semitones: 0.0,
    formant_shift: 0.0,
    treble_db: 0.0,
    bass_db: 0.0,
    reverb: 0.0
  };

  function clamp(num, lo, hi, fallback, digits) {
    var n = Number(num);
    if (!isFinite(n)) return fallback;
    var c = Math.max(lo, Math.min(hi, n));
    if (typeof digits === "number") {
      var mul = Math.pow(10, digits);
      return Math.round(c * mul) / mul;
    }
    return c;
  }

  function sanitize(raw) {
    var obj = raw && typeof raw === "object" ? raw : {};
    return {
      enabled: Boolean(obj.enabled),
      speed: clamp(obj.speed !== undefined ? obj.speed : 1.0, 0.75, 1.4, 1.0, 2),
      pitch_semitones: clamp(obj.pitch_semitones !== undefined ? obj.pitch_semitones : 0.0, -6.0, 6.0, 0.0, 1),
      formant_shift: clamp(obj.formant_shift !== undefined ? obj.formant_shift : 0.0, -3.0, 3.0, 0.0, 1),
      treble_db: clamp(obj.treble_db !== undefined ? obj.treble_db : 0.0, -6.0, 6.0, 0.0, 0),
      bass_db: clamp(obj.bass_db !== undefined ? obj.bass_db : 0.0, -6.0, 6.0, 0.0, 0),
      reverb: clamp(obj.reverb !== undefined ? obj.reverb : 0.0, 0.0, 40.0, 0.0, 0)
    };
  }

  function isNeutral(cfg) {
    var c = sanitize(cfg);
    return (
      Math.abs(c.speed - 1.0) < 0.005 &&
      Math.abs(c.pitch_semitones) < 0.05 &&
      Math.abs(c.formant_shift) < 0.05 &&
      Math.abs(c.treble_db) < 0.1 &&
      Math.abs(c.bass_db) < 0.1 &&
      c.reverb < 0.5
    );
  }

  function isPassthrough(cfg) {
    var c = sanitize(cfg);
    return !c.enabled || isNeutral(c);
  }

  function getSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return sanitize(DEFAULT_SETTINGS);
      return sanitize(JSON.parse(raw));
    } catch (_) {
      return sanitize(DEFAULT_SETTINGS);
    }
  }

  function saveSettings(partial) {
    var base = getSettings();
    var merged = {};
    Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
      merged[k] = partial && partial[k] !== undefined ? partial[k] : base[k];
    });
    var clean = sanitize(merged);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {}
    return clean;
  }

  function resetSettings() {
    var clean = sanitize(DEFAULT_SETTINGS);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch (_) {}
    return clean;
  }

  // Per-AudioContext reusable DSP graph cache
  var graphMap = typeof WeakMap !== "undefined" ? new WeakMap() : null;

  function buildImpulseBuffer(ctx, durationSec, decay) {
    var rate = ctx.sampleRate || 24000;
    var length = Math.max(128, Math.floor(rate * durationSec));
    var ir = ctx.createBuffer(2, length, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = ir.getChannelData(ch);
      for (var i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    return ir;
  }

  function ensureGraph(ctx, destination) {
    if (graphMap && graphMap.has(ctx)) {
      return graphMap.get(ctx);
    }
    var low = ctx.createBiquadFilter();
    low.type = "lowshelf";
    low.frequency.value = 220;
    low.gain.value = 0;

    var formant = ctx.createBiquadFilter();
    formant.type = "peaking";
    formant.frequency.value = 1400;
    formant.Q.value = 1.4;
    formant.gain.value = 0;

    var high = ctx.createBiquadFilter();
    high.type = "highshelf";
    high.frequency.value = 3500;
    high.gain.value = 0;

    var dryGain = ctx.createGain();
    dryGain.gain.value = 1.0;

    var wetGain = ctx.createGain();
    wetGain.gain.value = 0.0;

    var convolver = ctx.createConvolver();
    convolver.buffer = buildImpulseBuffer(ctx, 0.35, 2.8);

    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -6;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.05;

    low.connect(formant);
    formant.connect(high);
    high.connect(dryGain);
    high.connect(convolver);
    convolver.connect(wetGain);
    dryGain.connect(comp);
    wetGain.connect(comp);
    comp.connect(destination);

    var graph = { input: low, low: low, formant: formant, high: high, dryGain: dryGain, wetGain: wetGain };
    if (graphMap) graphMap.set(ctx, graph);
    return graph;
  }

  function connectSource(ctx, sourceNode, destination, overrideCfg) {
    var cfg = overrideCfg ? sanitize(overrideCfg) : getSettings();
    if (isPassthrough(cfg)) {
      sourceNode.connect(destination);
      return { effectiveRate: 1.0, active: false };
    }
    var g = ensureGraph(ctx, destination);
    var now = ctx.currentTime || 0;
    g.low.gain.setValueAtTime(cfg.bass_db, now);
    g.formant.frequency.setValueAtTime(clamp(1400 + cfg.formant_shift * 240, 600, 2600, 1400), now);
    g.formant.gain.setValueAtTime(cfg.formant_shift * 2.2, now);
    g.high.gain.setValueAtTime(cfg.treble_db, now);
    var wet = (cfg.reverb / 40.0) * 0.42;
    g.wetGain.gain.setValueAtTime(wet, now);
    g.dryGain.gain.setValueAtTime(Math.max(0.75, 1.0 - wet * 0.3), now);

    try {
      sourceNode.playbackRate.value = clamp(cfg.speed, 0.5, 2.0, 1.0);
    } catch (_) {}
    var hasDetune = Boolean(sourceNode.detune);
    if (hasDetune) {
      try {
        sourceNode.detune.value = cfg.pitch_semitones * 100;
      } catch (_) {}
    }
    sourceNode.connect(g.input);
    var effRate = cfg.speed * (hasDetune ? Math.pow(2, cfg.pitch_semitones / 12) : 1.0);
    return { effectiveRate: clamp(effRate, 0.5, 2.5, 1.0), active: true };
  }

  function applyToUtterance(utter, overrideCfg) {
    var cfg = overrideCfg ? sanitize(overrideCfg) : getSettings();
    if (!utter) return;
    if (isPassthrough(cfg)) {
      utter.rate = 1.02;
      utter.pitch = 1.06;
      return;
    }
    utter.rate = clamp(1.0 * cfg.speed, 0.6, 1.8, 1.02, 2);
    utter.pitch = clamp(Math.pow(2, (cfg.pitch_semitones + cfg.formant_shift * 0.35) / 12), 0.5, 1.9, 1.06, 2);
  }

  function formatSigned(val, unit, digits) {
    var prefix = val > 0 ? "+" : "";
    return prefix + Number(val).toFixed(digits) + unit;
  }

  function bindUI(opts) {
    var options = opts || {};
    var stageApi = options.stage || null;
    var $ = function (id) { return document.getElementById(id); };

    var btnToggle = $("btnVfxToggle");
    var statusBadge = $("vfxStatusBadge");
    var elSpeed = $("vfxSpeed");
    var elPitch = $("vfxPitch");
    var elFormant = $("vfxFormant");
    var elTreble = $("vfxTreble");
    var elBass = $("vfxBass");
    var elReverb = $("vfxReverb");
    var valSpeed = $("vfxSpeedVal");
    var valPitch = $("vfxPitchVal");
    var valFormant = $("vfxFormantVal");
    var valTreble = $("vfxTrebleVal");
    var valBass = $("vfxBassVal");
    var valReverb = $("vfxReverbVal");
    var previewInput = $("vfxPreviewInput");
    var btnPreview = $("btnVfxPreview");
    var btnReset = $("btnVfxReset");
    if (!elSpeed || !btnPreview || !btnReset) return;

    var cur = getSettings();

    function render(statusText) {
      if (elSpeed) elSpeed.value = cur.speed.toFixed(2);
      if (elPitch) elPitch.value = String(cur.pitch_semitones);
      if (elFormant) elFormant.value = String(cur.formant_shift);
      if (elTreble) elTreble.value = String(cur.treble_db);
      if (elBass) elBass.value = String(cur.bass_db);
      if (elReverb) elReverb.value = String(cur.reverb);

      if (valSpeed) valSpeed.textContent = cur.speed.toFixed(2) + "x";
      if (valPitch) valPitch.textContent = formatSigned(cur.pitch_semitones, " 半音", 1);
      if (valFormant) valFormant.textContent = formatSigned(cur.formant_shift, "", 1);
      if (valTreble) valTreble.textContent = formatSigned(cur.treble_db, " dB", 0);
      if (valBass) valBass.textContent = formatSigned(cur.bass_db, " dB", 0);
      if (valReverb) valReverb.textContent = Math.round(cur.reverb) + "%";

      if (btnToggle) {
        btnToggle.textContent = cur.enabled ? "變聲器：開" : "變聲器：關";
        btnToggle.classList.toggle("btn-vfx-on", cur.enabled);
      }
      if (statusBadge) {
        if (statusText) {
          statusBadge.textContent = statusText;
        } else if (isPassthrough(cur)) {
          statusBadge.textContent = "目前狀態：原聲直通 0ms（僅存於本機瀏覽器）";
        } else {
          statusBadge.textContent = "已啟用自訂變聲，按「試聽目前參數」立即確認效果";
        }
      }
    }

    function readSliders() {
      return sanitize({
        enabled: cur.enabled,
        speed: elSpeed ? elSpeed.value : 1.0,
        pitch_semitones: elPitch ? elPitch.value : 0.0,
        formant_shift: elFormant ? elFormant.value : 0.0,
        treble_db: elTreble ? elTreble.value : 0.0,
        bass_db: elBass ? elBass.value : 0.0,
        reverb: elReverb ? elReverb.value : 0.0
      });
    }

    [elSpeed, elPitch, elFormant, elTreble, elBass, elReverb].forEach(function (slider) {
      if (!slider) return;
      slider.addEventListener("input", function () {
        var next = readSliders();
        if (!isNeutral(next)) next.enabled = true;
        cur = saveSettings(next);
        render();
      });
    });

    if (btnToggle) {
      btnToggle.addEventListener("click", function () {
        var next = readSliders();
        next.enabled = !cur.enabled;
        cur = saveSettings(next);
        render();
      });
    }

    btnReset.addEventListener("click", function () {
      cur = resetSettings();
      render("已全部歸零，恢復原聲直通");
    });

    btnPreview.addEventListener("click", function () {
      var next = readSliders();
      if (!isNeutral(next)) next.enabled = true;
      cur = saveSettings(next);
      var sample = (previewInput && previewInput.value ? previewInput.value.trim() : "") ||
        "哼，這是調整完變聲參數後的聲音，聽起來還可以吧？";
      render("🔊 正在試聽目前變聲參數…");
      try {
        if (stageApi && typeof stageApi.speakText === "function") {
          stageApi.speakText(sample, function () {
            render("✅ 試聽完成（可繼續微調拉桿再試聽）");
          }, 2600, { replyText: sample });
        } else if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          var utter = new SpeechSynthesisUtterance(sample);
          utter.lang = "zh-TW";
          applyToUtterance(utter, cur);
          utter.onend = utter.onerror = function () {
            render("✅ 試聽完成（可繼續微調拉桿再試聽）");
          };
          window.speechSynthesis.speak(utter);
        } else {
          render("⚠️ 此瀏覽器不支援語音試聽");
        }
      } catch (_) {
        render("⚠️ 試聽啟動失敗，請先點開聲音權限");
      }
    });

    render();
  }

  window.XiaoqingVoiceFx = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    sanitize: sanitize,
    isNeutral: isNeutral,
    isPassthrough: isPassthrough,
    getSettings: getSettings,
    saveSettings: saveSettings,
    resetSettings: resetSettings,
    connectSource: connectSource,
    applyToUtterance: applyToUtterance,
    bindUI: bindUI
  };
})();
