// 小晴線上版 v6.3 點歌台：歌單播放、.lrc 同步歌詞、節拍光球、分鏡/對嘴 MV 切換與語音點歌
(function () {
  var data = window.XIAOQING_ONLINE_DATA;
  var stage = window.XIAOQING_STAGE;
  if (!data || !stage) return;

  function parseLrc(raw) {
    var out = [];
    var lineRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)$/;
    String(raw || "").split(/\r?\n/).forEach(function (rawLine) {
      var m = rawLine.trim().match(lineRe);
      if (!m) return;
      var min = Number(m[1]);
      var sec = Number(m[2]);
      var fracRaw = m[3] || "0";
      var ms = Number(fracRaw.padEnd(3, "0").slice(0, 3));
      var text = (m[4] || "").trim();
      if (!text) return;
      out.push({ time_s: min * 60 + sec + ms / 1000, text: text });
    });
    out.sort(function (a, b) { return a.time_s - b.time_s; });
    return out;
  }

  function formatClock(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var mm = String(Math.floor(s / 60)).padStart(2, "0");
    var ss = String(s % 60).padStart(2, "0");
    return mm + ":" + ss;
  }

  function createController(hooks) {
    var songs = [];
    var loaded = false;
    var activeSong = null;
    var lrcLines = [];
    var singing = false;
    var paused = false;
    var currentSec = 0;
    var durationSec = 0;
    var lastSectionKey = "";
    var beatLevel = 0;
    var rafId = null;

    var rootEl = document.getElementById("cinemaRoot");
    var mvVideoEl = document.getElementById("singingMvVideo");
    var bodyEl = document.getElementById("singingBody");
    var tabBtn = document.getElementById("tabSinging");
    var orbHalo = document.getElementById("orbHalo");
    var orbBars = Array.prototype.slice.call(document.querySelectorAll("#orbWave .orb-bar"));

    var audioEl = document.createElement("audio");
    audioEl.crossOrigin = "anonymous";
    audioEl.preload = "auto";

    var audioCtx = null;
    var analyser = null;
    var freqBuf = null;

    function ensureAnalyser() {
      if (analyser) {
        if (audioCtx && audioCtx.state === "suspended") {
          audioCtx.resume().catch(function () {});
        }
        return;
      }
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        audioCtx = new Ctx();
        var src = audioCtx.createMediaElementSource(audioEl);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        analyser.connect(audioCtx.destination);
        freqBuf = new Uint8Array(analyser.frequencyBinCount);
      } catch (_) {
        analyser = null;
      }
    }

    function getCurrentSection() {
      var secs = (activeSong && activeSong.sections) || [];
      for (var i = 0; i < secs.length; i++) {
        if (currentSec >= secs[i].start_s && currentSec < secs[i].end_s) return secs[i];
      }
      return null;
    }

    function getCurrentLyricPair() {
      if (!lrcLines.length) {
        return { active: "♪ " + (activeSong ? activeSong.title : "演唱中") + " ♪", next: "" };
      }
      var idx = 0;
      for (var i = 0; i < lrcLines.length; i++) {
        if (lrcLines[i].time_s <= currentSec + 0.15) idx = i;
        else break;
      }
      return {
        active: (lrcLines[idx] && lrcLines[idx].text) || "",
        next: (lrcLines[idx + 1] && lrcLines[idx + 1].text) || ""
      };
    }

    function panelForSection(mode) {
      var w = stage.getState ? stage.getState().wardrobe : "hanfu";
      if (w === "modern") {
        if (mode === "intro" || mode === "rap_listen" || mode === "outro") return "flow_video7_care_lean_in_6s";
        if (mode === "chorus") return "flow_video6_finger_heart_shy_6s";
        return "modern_speaking_30s";
      }
      if (mode === "intro" || mode === "outro") return "hanfu_15_heart_chest";
      if (mode === "rap_listen") return "hanfu_03_nod_listen";
      if (mode === "chorus") return "hanfu_speak_warm";
      if (mode === "bridge") return "hanfu_speak_care";
      return "hanfu_speak_explain";
    }

    function syncLyricsAndSection() {
      var sec = getCurrentSection();
      var mode = (sec && sec.mode) || "verse";
      var key = mode + ":" + (stage.getState ? stage.getState().wardrobe : "hanfu");
      if (key !== lastSectionKey) {
        lastSectionKey = key;
        if (stage.setMood) {
          if (mode === "chorus") stage.setMood("praise");
          else if (mode === "rap_listen") stage.setMood("care");
          else if (mode === "bridge" || mode === "verse") stage.setMood("gentle");
          else stage.setMood("relax");
        }
        if (!(activeSong && activeSong.mv && mvVideoEl && mvVideoEl.classList.contains("active"))) {
          var pid = panelForSection(mode);
          if (stage.playPanelById) stage.playPanelById(pid, 0);
        }
      }
      var pair = getCurrentLyricPair();
      var tag = mode === "rap_listen" ? "🎧 傾聽 Rap" : ("🎤 " + (activeSong ? activeSong.title : "演唱中"));
      if (pair.active && hooks.onSubtitle) {
        hooks.onSubtitle(tag, pair.active);
      }
    }

    function updateLiveUi() {
      if (!bodyEl) return;
      var timeEl = bodyEl.querySelector("[data-sing-time]");
      var barEl = bodyEl.querySelector("[data-sing-seek]");
      var lyrEl = bodyEl.querySelector("[data-sing-lyric]");
      var nextEl = bodyEl.querySelector("[data-sing-next]");
      var secEl = bodyEl.querySelector("[data-sing-sec]");
      if (timeEl) timeEl.textContent = formatClock(currentSec) + " / " + formatClock(durationSec);
      if (barEl && durationSec > 0) barEl.value = String(Math.round((currentSec / durationSec) * 1000));
      var pair = getCurrentLyricPair();
      if (lyrEl && pair.active) lyrEl.textContent = pair.active;
      if (nextEl) nextEl.textContent = pair.next ? ("下一句：" + pair.next) : "（歌曲即將結束）";
      var sec = getCurrentSection();
      if (secEl && sec && sec.label) secEl.textContent = sec.label;
    }

    function driveBeatOrb() {
      var energy = Math.max(0.24, beatLevel);
      var t = Date.now() * 0.008;
      for (var i = 0; i < orbBars.length; i++) {
        var wave = Math.sin(t + i * 0.85) * 0.5 + 0.5;
        var h = Math.round(9 + wave * 30 * energy);
        orbBars[i].style.height = h + "px";
      }
      if (orbHalo) {
        orbHalo.style.transform = "scale(" + (1 + energy * 0.14).toFixed(3) + ")";
      }
    }

    function startLoop() {
      if (rafId !== null) return;
      var lastUi = 0;
      function tick() {
        if (!singing || paused) {
          rafId = null;
          return;
        }
        currentSec = audioEl.currentTime || 0;
        if (analyser && freqBuf) {
          analyser.getByteFrequencyData(freqBuf);
          var sum = 0;
          var n = Math.min(20, freqBuf.length);
          for (var i = 0; i < n; i++) sum += freqBuf[i];
          beatLevel = Math.min(1, sum / (n * 190));
        } else {
          beatLevel = 0.36 + 0.24 * Math.abs(Math.sin(Date.now() / 240));
        }
        driveBeatOrb();

        if (mvVideoEl && activeSong && activeSong.mv && mvVideoEl.classList.contains("active")) {
          if (Math.abs(mvVideoEl.currentTime - currentSec) > 0.28) {
            try { mvVideoEl.currentTime = currentSec; } catch (_) {}
          }
        }

        var now = Date.now();
        if (now - lastUi >= 150) {
          lastUi = now;
          syncLyricsAndSection();
          updateLiveUi();
        }
        rafId = requestAnimationFrame(tick);
      }
      rafId = requestAnimationFrame(tick);
    }

    function cleanupPlayback(toIdle) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      try { audioEl.pause(); } catch (_) {}
      if (mvVideoEl) {
        mvVideoEl.classList.remove("active");
        try { mvVideoEl.pause(); } catch (_) {}
      }
      singing = false;
      paused = false;
      beatLevel = 0;
      if (rootEl) rootEl.classList.remove("singing");
      if (tabBtn) tabBtn.classList.remove("singing-on");
      if (toIdle && stage.playIdle) {
        stage.playIdle();
      }
      renderDrawer();
    }

    audioEl.addEventListener("loadedmetadata", function () {
      if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
        durationSec = audioEl.duration;
      }
      renderDrawer();
    });

    audioEl.addEventListener("ended", function () {
      var finished = activeSong;
      cleanupPlayback(false);
      if (hooks.onSongEnded && finished) {
        hooks.onSongEnded(finished);
      } else if (stage.playClosingClip) {
        stage.playClosingClip({ intent: "finger_heart" });
      }
    });

    audioEl.addEventListener("error", function () {
      if (!singing) return;
      cleanupPlayback(true);
      if (hooks.onSubtitle) hooks.onSubtitle("小晴", "歌曲音檔暫時無法載入，先切回待機囉。");
    });

    function loadCatalog() {
      return fetch("media/songs/songs.json", { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : { songs: [] }; })
        .then(function (payload) {
          songs = Array.isArray(payload && payload.songs) ? payload.songs : [];
          loaded = true;
          renderDrawer();
          return songs;
        })
        .catch(function () {
          loaded = true;
          renderDrawer();
          return songs;
        });
    }

    function playSong(songIdOrIdx) {
      var ensure = songs.length ? Promise.resolve(songs) : loadCatalog();
      return ensure.then(function () {
        if (!songs.length) {
          if (hooks.onSubtitle) hooks.onSubtitle("小晴", "歌單裡目前還沒有歌曲喔。");
          return false;
        }
        var song = typeof songIdOrIdx === "number"
          ? (songs[songIdOrIdx] || songs[0])
          : (songs.find(function (s) { return s.id === songIdOrIdx; }) || songs[0]);
        if (!song) return false;

        if (hooks.onBeforeSing) hooks.onBeforeSing();
        if (stage.stopSpeaking) stage.stopSpeaking();

        activeSong = song;
        lrcLines = [];
        currentSec = 0;
        durationSec = Number(song.duration_s || 180);
        lastSectionKey = "";
        singing = true;
        paused = false;

        var lrcPromise = song.lrc
          ? fetch("media/songs/" + song.lrc, { cache: "no-store" })
              .then(function (r) { return r.ok ? r.text() : ""; })
              .then(function (txt) { lrcLines = parseLrc(txt); })
              .catch(function () {})
          : Promise.resolve();

        return lrcPromise.then(function () {
          ensureAnalyser();
          audioEl.src = "media/songs/" + song.audio;
          audioEl.currentTime = 0;

          if (mvVideoEl) {
            if (song.mv) {
              mvVideoEl.src = "media/songs/" + song.mv;
              mvVideoEl.muted = true;
              mvVideoEl.loop = false;
              mvVideoEl.currentTime = 0;
              mvVideoEl.classList.add("active");
              mvVideoEl.play().catch(function () {});
            } else {
              mvVideoEl.classList.remove("active");
              try { mvVideoEl.pause(); } catch (_) {}
            }
          }

          return audioEl.play().then(function () {
            if (rootEl) rootEl.classList.add("singing");
            if (tabBtn) tabBtn.classList.add("singing-on");
            if (hooks.onSubtitle) hooks.onSubtitle("🎤 演唱中", "♪ " + song.title + " ♪");
            syncLyricsAndSection();
            startLoop();
            renderDrawer();
            return true;
          }).catch(function () {
            paused = true;
            if (hooks.onSubtitle) hooks.onSubtitle("小晴", "請點一下「播放」讓我開始唱《" + song.title + "》。");
            renderDrawer();
            return false;
          });
        });
      });
    }

    function pause() {
      if (!singing || paused) return;
      paused = true;
      audioEl.pause();
      if (mvVideoEl) {
        try { mvVideoEl.pause(); } catch (_) {}
      }
      if (rootEl) rootEl.classList.remove("singing");
      renderDrawer();
    }

    function resume() {
      if (!singing || !paused) return;
      paused = false;
      audioEl.play().catch(function () {});
      if (mvVideoEl && activeSong && activeSong.mv) {
        mvVideoEl.currentTime = audioEl.currentTime;
        mvVideoEl.play().catch(function () {});
      }
      if (rootEl) rootEl.classList.add("singing");
      startLoop();
      renderDrawer();
    }

    function stop(quiet) {
      var was = singing;
      cleanupPlayback(was);
      if (was && !quiet && hooks.onSubtitle) {
        hooks.onSubtitle("小晴", "已停止演唱，有想聽的歌隨時再點我唱。");
      }
    }

    function tryHandleCommand(rawText) {
      var clean = String(rawText || "").trim();
      if (!clean) return false;
      if (/停止唱歌|別唱了|不要唱了|關掉音樂|停止播放/.test(clean)) {
        if (singing) { stop(false); return true; }
        return false;
      }
      if (/^(?:暫停唱歌|音樂暫停)$/.test(clean)) {
        if (singing && !paused) { pause(); return true; }
        return false;
      }
      if (/^(?:繼續唱|繼續唱歌)$/.test(clean)) {
        if (singing && paused) { resume(); return true; }
        return false;
      }
      var m = clean.match(/(?:唱(?:一首|給我聽)?|演唱|播(?:放)?)(?:《([^》]+)》|([^\s，。！!]+))?/);
      if (/唱首歌|唱一首歌|點歌|小晴唱歌/.test(clean) || (m && /歌|北港線|風/.test(clean) && !/youtube|yt/i.test(clean))) {
        var q = ((m && (m[1] || m[2])) || "").trim().toLowerCase();
        var target = songs.find(function (s) {
          return s.title.toLowerCase().indexOf(q) >= 0 ||
            (s.tags || []).some(function (t) { return clean.indexOf(t) >= 0; });
        }) || songs[0];
        void playSong(target ? target.id : 0);
        return true;
      }
      return false;
    }

    function renderDrawer() {
      if (!bodyEl) return;
      bodyEl.innerHTML = "";
      if (!loaded) {
        var loading = document.createElement("div");
        loading.className = "sing-empty";
        loading.textContent = "正在載入小晴專屬歌單…";
        bodyEl.appendChild(loading);
        return;
      }

      if (activeSong) {
        var nowCard = document.createElement("div");
        nowCard.className = "sing-now-card";

        var head = document.createElement("div");
        head.className = "sing-row-between";
        var tEl = document.createElement("div");
        tEl.className = "sing-title";
        tEl.textContent = "🎵 " + activeSong.title;
        var secBadge = document.createElement("span");
        secBadge.className = "sing-pill";
        secBadge.setAttribute("data-sing-sec", "1");
        var curSecObj = getCurrentSection();
        secBadge.textContent = (curSecObj && curSecObj.label) || (paused ? "已暫停" : "準備就緒");
        head.appendChild(tEl);
        head.appendChild(secBadge);
        nowCard.appendChild(head);

        var pair = getCurrentLyricPair();
        var lyrBox = document.createElement("div");
        lyrBox.className = "sing-lyric-live";
        lyrBox.setAttribute("data-sing-lyric", "1");
        lyrBox.textContent = pair.active;
        nowCard.appendChild(lyrBox);

        var nextBox = document.createElement("div");
        nextBox.className = "sing-lyric-next";
        nextBox.setAttribute("data-sing-next", "1");
        nextBox.textContent = pair.next ? ("下一句：" + pair.next) : "";
        nowCard.appendChild(nextBox);

        var seekRow = document.createElement("div");
        seekRow.className = "sing-seek-row";
        var seekIn = document.createElement("input");
        seekIn.type = "range";
        seekIn.min = "0";
        seekIn.max = "1000";
        seekIn.className = "sing-seek";
        seekIn.setAttribute("data-sing-seek", "1");
        seekIn.setAttribute("aria-label", "歌曲播放進度");
        seekIn.value = durationSec > 0 ? String(Math.round((currentSec / durationSec) * 1000)) : "0";
        seekIn.addEventListener("input", function () {
          if (durationSec > 0) {
            audioEl.currentTime = (Number(seekIn.value) / 1000) * durationSec;
            currentSec = audioEl.currentTime;
            syncLyricsAndSection();
            updateLiveUi();
          }
        });
        var tSpan = document.createElement("span");
        tSpan.className = "sing-time";
        tSpan.setAttribute("data-sing-time", "1");
        tSpan.textContent = formatClock(currentSec) + " / " + formatClock(durationSec);
        seekRow.appendChild(seekIn);
        seekRow.appendChild(tSpan);
        nowCard.appendChild(seekRow);

        var ctrlRow = document.createElement("div");
        ctrlRow.className = "sing-ctrl-row";
        var ppBtn = document.createElement("button");
        ppBtn.type = "button";
        ppBtn.className = "btn-sm btn-primary";
        ppBtn.textContent = (paused || !singing) ? "▶ 繼續唱" : "⏸ 暫停";
        ppBtn.addEventListener("click", function () {
          if (!singing) void playSong(activeSong.id);
          else if (paused) resume();
          else pause();
        });
        var stopBtn = document.createElement("button");
        stopBtn.type = "button";
        stopBtn.className = "btn-sm";
        stopBtn.textContent = "⏹ 停止";
        stopBtn.addEventListener("click", function () { stop(false); });
        ctrlRow.appendChild(ppBtn);
        ctrlRow.appendChild(stopBtn);
        nowCard.appendChild(ctrlRow);

        bodyEl.appendChild(nowCard);
      }

      var listLbl = document.createElement("div");
      listLbl.className = "sing-section-label";
      listLbl.textContent = "專屬歌單（" + songs.length + " 首）";
      bodyEl.appendChild(listLbl);

      songs.forEach(function (song) {
        var card = document.createElement("div");
        card.className = "sing-card" + (activeSong && activeSong.id === song.id && singing ? " active" : "");
        card.dataset.songId = song.id;

        var top = document.createElement("div");
        top.className = "sing-row-between";
        var ttl = document.createElement("div");
        ttl.className = "sing-title";
        ttl.textContent = song.title;
        var pBtn = document.createElement("button");
        pBtn.type = "button";
        pBtn.className = "btn-sm btn-primary";
        pBtn.textContent = (activeSong && activeSong.id === song.id && singing && !paused) ? "🔊 演唱中" : "▶ 播放";
        pBtn.addEventListener("click", function () { void playSong(song.id); });
        top.appendChild(ttl);
        top.appendChild(pBtn);
        card.appendChild(top);

        var meta = document.createElement("div");
        meta.className = "sing-meta";
        var mvTxt = song.mv ? "🎬 已整合對嘴 MV" : "🎭 舞台分鏡演出（可升級 MuseTalk 對嘴）";
        var vTxt = song.voice_mode === "rvc" ? "🎙️ 小晴聲線" : "🎼 原曲女聲";
        meta.textContent = song.artist + " · " + formatClock(song.duration_s) + " · " + vTxt + " · " + mvTxt;
        card.appendChild(meta);
        bodyEl.appendChild(card);
      });

      var tip = document.createElement("div");
      tip.className = "sing-tip";
      tip.textContent = "💡 語音／打字點歌：直接說「唱北港線的風」或「停止唱歌」。若已跑完 Colab 對嘴 MV 並匯入，將自動呈現 100% 唇形同步演出。";
      bodyEl.appendChild(tip);
    }

    return {
      loadCatalog: loadCatalog,
      setDrawerOpen: function (open) {
        if (open && !songs.length) void loadCatalog();
        else if (open) renderDrawer();
      },
      playSong: playSong,
      pause: pause,
      resume: resume,
      stop: stop,
      isSinging: function () { return singing && !paused; },
      isActiveSession: function () { return singing; },
      tryHandleCommand: tryHandleCommand,
      getSongs: function () { return songs.slice(); }
    };
  }

  window.XIAOQING_SINGING = {
    createController: createController,
    parseLrc: parseLrc
  };
})();
