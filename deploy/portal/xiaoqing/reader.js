// 小晴線上版 v6.9 讀經朗讀台：聖經恢復本（雅歌 1–8 章）離線 MP3、.lrc 同步經文、連播與書籤記憶
(function () {
  var stage = window.XIAOQING_STAGE || null;
  var BOOKMARK_KEY = "xiaoqing_reader_bookmark_v1";
  var AUTONEXT_KEY = "xiaoqing_reader_autonext_v1";
  var SPEED_KEY = "xiaoqing_reader_speed_v1";
  var CN_MAP = { "一": 1, "二": 2, "兩": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8 };

  function parseLrc(raw) {
    if (window.XIAOQING_SINGING && typeof window.XIAOQING_SINGING.parseLrc === "function") {
      return window.XIAOQING_SINGING.parseLrc(raw);
    }
    var out = [];
    var lineRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)$/;
    String(raw || "").split(/\r?\n/).forEach(function (rawLine) {
      var m = rawLine.trim().match(lineRe);
      if (!m) return;
      var min = Number(m[1]);
      var sec = Number(m[2]);
      var ms = Number((m[3] || "0").padEnd(3, "0").slice(0, 3));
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

  function loadJsonStorage(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function saveJsonStorage(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function createController(hooks) {
    var items = [];
    var loaded = false;
    var activeItem = null;
    var lrcLines = [];
    var lastLineIdx = -1;
    var lastSavedAt = 0;
    var statusText = "";
    var reading = false;
    var autoNext = true;
    var speed = 1.0;

    try {
      var savedAuto = localStorage.getItem(AUTONEXT_KEY);
      if (savedAuto === "0") autoNext = false;
      var savedSp = Number(localStorage.getItem(SPEED_KEY) || "1");
      if (savedSp >= 0.7 && savedSp <= 1.5) speed = savedSp;
    } catch (_) {}

    var bodyEl = document.getElementById("readerBody");
    var audio = new Audio();
    audio.preload = "metadata";
    audio.playbackRate = speed;

    function getBookmark() {
      return loadJsonStorage(BOOKMARK_KEY, { id: "", position_s: 0 });
    }

    function saveBookmark(completed) {
      if (!activeItem) return;
      saveJsonStorage(BOOKMARK_KEY, {
        id: activeItem.id,
        position_s: completed ? 0 : Math.round((audio.currentTime || 0) * 10) / 10,
        updated_at: Date.now()
      });
    }

    function updatePlayButton() {
      var btn = bodyEl && bodyEl.querySelector("#rdBtnPlay");
      if (btn) btn.textContent = audio.paused ? "▶️ 播放" : "⏸ 暫停";
    }

    function syncSubtitleLine() {
      if (!lrcLines.length) return;
      var t = audio.currentTime || 0;
      var idx = -1;
      for (var i = 0; i < lrcLines.length; i++) {
        if (lrcLines[i].time_s <= t + 0.15) idx = i;
        else break;
      }
      if (idx >= 0 && idx !== lastLineIdx) {
        lastLineIdx = idx;
        var line = lrcLines[idx].text;
        var nextLine = (lrcLines[idx + 1] && lrcLines[idx + 1].text) || "（本章即將結束）";
        var liveEl = bodyEl && bodyEl.querySelector("#rdLiveLine");
        var nextEl = bodyEl && bodyEl.querySelector("#rdNextLine");
        if (liveEl) liveEl.textContent = line;
        if (nextEl) nextEl.textContent = nextLine;
        if (hooks && hooks.onSubtitle) hooks.onSubtitle("小晴朗讀", line);
      }
    }

    audio.addEventListener("timeupdate", function () {
      var t = audio.currentTime || 0;
      var dur = audio.duration || (activeItem && activeItem.duration_s) || 0;
      var seek = bodyEl && bodyEl.querySelector("#rdSeek");
      var clock = bodyEl && bodyEl.querySelector("#rdTime");
      if (seek && dur > 0) seek.value = String(Math.round((t / dur) * 1000));
      if (clock) clock.textContent = formatClock(t) + " / " + formatClock(dur);
      syncSubtitleLine();
      var now = Date.now();
      if (activeItem && now - lastSavedAt > 4000) {
        lastSavedAt = now;
        saveBookmark(false);
      }
    });

    audio.addEventListener("play", function () {
      reading = true;
      audio.playbackRate = speed;
      if (stage && stage.setMood) stage.setMood("gentle");
      if (stage && stage.playSpeakingScene) {
        stage.playSpeakingScene({ replyText: (activeItem && activeItem.title) || "朗讀經文" });
      }
      updatePlayButton();
    });

    audio.addEventListener("pause", function () {
      if (!audio.ended) {
        reading = false;
        if (stage && stage.stopSpeaking) stage.stopSpeaking();
        if (stage && stage.playIdle) stage.playIdle();
        saveBookmark(false);
      }
      updatePlayButton();
    });

    audio.addEventListener("ended", function () {
      reading = false;
      saveBookmark(true);
      if (autoNext && activeItem && items.length > 1) {
        var idx = items.findIndex(function (x) { return x.id === activeItem.id; });
        if (idx >= 0 && idx + 1 < items.length) {
          var nextItem = items[idx + 1];
          statusText = "自動連播下一章：" + nextItem.title;
          void playItem(nextItem, 0);
          return;
        }
      }
      if (stage && stage.stopSpeaking) stage.stopSpeaking();
      if (stage && stage.playIdle) stage.playIdle();
      var doneMsg = "《" + ((activeItem && activeItem.title) || "讀經") + "》朗讀完畢。";
      statusText = doneMsg;
      if (hooks && hooks.onSubtitle) hooks.onSubtitle("小晴", doneMsg);
      if (hooks && hooks.onEnded && activeItem) hooks.onEnded(activeItem);
      render();
    });

    function loadLrc(item) {
      lrcLines = [];
      lastLineIdx = -1;
      if (!item || !item.lrc) return Promise.resolve();
      return fetch("media/readings/" + item.lrc + "?v=20270101-v69", { cache: "no-store" })
        .then(function (r) { return r.ok ? r.text() : ""; })
        .then(function (txt) {
          lrcLines = parseLrc(txt);
          render();
        })
        .catch(function () {
          lrcLines = [];
        });
    }

    function loadCatalog() {
      if (loaded && items.length) return Promise.resolve(items);
      return fetch("media/readings/readings.json?v=20270101-v69", { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (json) {
          items = Array.isArray(json && json.items) ? json.items : [];
          loaded = true;
          if (!activeItem && items.length) {
            var bm = getBookmark();
            var found = bm.id ? items.find(function (x) { return x.id === bm.id; }) : null;
            activeItem = found || items[0];
            void loadLrc(activeItem);
          }
          render();
          return items;
        })
        .catch(function () {
          statusText = "暫時無法讀取讀經清單。";
          render();
          return [];
        });
    }

    function playItem(item, startSec) {
      if (!item) return Promise.resolve();
      if (hooks && hooks.onBeforeRead) hooks.onBeforeRead();
      var srcPath = "media/readings/" + item.audio;
      var same = activeItem && activeItem.id === item.id && audio.getAttribute("data-src") === srcPath;
      activeItem = item;
      statusText = "";
      var p = same ? Promise.resolve() : (function () {
        audio.src = srcPath;
        audio.setAttribute("data-src", srcPath);
        audio.playbackRate = speed;
        return loadLrc(item);
      })();
      return p.then(function () {
        if (typeof startSec === "number" && startSec >= 0) {
          try { audio.currentTime = startSec; } catch (_) {}
        }
        return audio.play();
      }).then(function () {
        render();
      }).catch(function () {
        statusText = "請再點一次「播放」以允許瀏覽器播放音訊。";
        render();
      });
    }

    function stop() {
      reading = false;
      audio.pause();
      if (stage && stage.stopSpeaking) stage.stopSpeaking();
      if (stage && stage.playIdle) stage.playIdle();
      saveBookmark(false);
      updatePlayButton();
    }

    function tryHandleCommand(text) {
      var clean = String(text || "").trim();
      if (/停止朗讀|停止讀經|別讀了|關掉朗讀/.test(clean)) {
        stop();
        if (hooks && hooks.onSubtitle) hooks.onSubtitle("小晴", "已暫停讀經朗讀，想聽時隨時叫我。");
        return true;
      }
      var m = clean.match(/(?:朗讀|讀給我聽|聽|播|播放|讀)\s*(?:恢復本|聖經恢復本)?\s*(?:雅歌|歌)\s*第?\s*([一二兩三四五六七八1-8])\s*章?/);
      if (m) {
        var chNum = CN_MAP[m[1]] || Number(m[1]) || 1;
        void loadCatalog().then(function () {
          var target = items.find(function (x) { return Number(x.chapter) === chNum; });
          if (target) {
            if (hooks && hooks.openDrawer) hooks.openDrawer();
            void playItem(target, 0);
          }
        });
        return true;
      }
      if (/^讀經$|打開讀經|開啟讀經|讀雅歌/.test(clean)) {
        if (hooks && hooks.openDrawer) hooks.openDrawer();
        void loadCatalog();
        return true;
      }
      return false;
    }

    function render() {
      if (!bodyEl) return;
      bodyEl.innerHTML = "";

      if (statusText) {
        var st = document.createElement("div");
        st.className = "sing-meta";
        st.textContent = statusText;
        bodyEl.appendChild(st);
      }

      if (activeItem) {
        var np = document.createElement("div");
        np.className = "sing-now-card";

        var head = document.createElement("div");
        head.className = "sing-row-between";
        var ttl = document.createElement("div");
        ttl.className = "sing-title";
        ttl.textContent = activeItem.title;
        var pill = document.createElement("span");
        pill.className = "sing-pill";
        pill.textContent = activeItem.voice_name || "小晴原聲";
        head.appendChild(ttl);
        head.appendChild(pill);
        np.appendChild(head);

        var live = document.createElement("div");
        live.id = "rdLiveLine";
        live.className = "sing-lyric-live";
        live.textContent = (lastLineIdx >= 0 && lrcLines[lastLineIdx])
          ? lrcLines[lastLineIdx].text
          : ((lrcLines[0] && lrcLines[0].text) || "按下「播放」開始聽小晴朗讀");
        np.appendChild(live);

        var next = document.createElement("div");
        next.id = "rdNextLine";
        next.className = "sing-lyric-next";
        next.textContent = lastLineIdx >= 0
          ? ((lrcLines[lastLineIdx + 1] && lrcLines[lastLineIdx + 1].text) || "")
          : ((lrcLines[1] && lrcLines[1].text) || "");
        np.appendChild(next);

        var seekRow = document.createElement("div");
        seekRow.className = "sing-seek-row";
        var seek = document.createElement("input");
        seek.id = "rdSeek";
        seek.type = "range";
        seek.className = "sing-seek";
        seek.min = "0";
        seek.max = "1000";
        var dur = audio.duration || activeItem.duration_s || 1;
        seek.value = String(Math.round(((audio.currentTime || 0) / dur) * 1000));
        seek.addEventListener("input", function () {
          var d = audio.duration || (activeItem && activeItem.duration_s) || 0;
          if (d > 0) audio.currentTime = (Number(seek.value) / 1000) * d;
        });
        var clock = document.createElement("span");
        clock.id = "rdTime";
        clock.className = "sing-time";
        clock.textContent = formatClock(audio.currentTime || 0) + " / " + formatClock(activeItem.duration_s || 0);
        seekRow.appendChild(seek);
        seekRow.appendChild(clock);
        np.appendChild(seekRow);

        var ctrls = document.createElement("div");
        ctrls.className = "sing-ctrl-row";
        var curIdx = items.findIndex(function (x) { return x.id === activeItem.id; });

        var btnPlay = document.createElement("button");
        btnPlay.id = "rdBtnPlay";
        btnPlay.type = "button";
        btnPlay.className = "btn-sm btn-primary";
        btnPlay.textContent = audio.paused ? "▶️ 播放" : "⏸ 暫停";
        btnPlay.addEventListener("click", function () {
          if (!audio.getAttribute("data-src")) {
            var bm = getBookmark();
            var resumeSec = bm.id === activeItem.id ? Number(bm.position_s || 0) : 0;
            void playItem(activeItem, resumeSec);
          } else if (audio.paused) {
            if (hooks && hooks.onBeforeRead) hooks.onBeforeRead();
            audio.playbackRate = speed;
            void audio.play();
          } else {
            audio.pause();
          }
        });

        var btnPrev = document.createElement("button");
        btnPrev.type = "button";
        btnPrev.className = "btn-sm";
        btnPrev.textContent = "⏮ 上章";
        btnPrev.disabled = curIdx <= 0;
        btnPrev.addEventListener("click", function () {
          if (curIdx > 0) void playItem(items[curIdx - 1], 0);
        });

        var btnNext = document.createElement("button");
        btnNext.type = "button";
        btnNext.className = "btn-sm";
        btnNext.textContent = "⏭ 下章";
        btnNext.disabled = curIdx < 0 || curIdx + 1 >= items.length;
        btnNext.addEventListener("click", function () {
          if (curIdx >= 0 && curIdx + 1 < items.length) void playItem(items[curIdx + 1], 0);
        });

        var btnBack = document.createElement("button");
        btnBack.type = "button";
        btnBack.className = "btn-sm";
        btnBack.textContent = "⏪ 10s";
        btnBack.addEventListener("click", function () {
          audio.currentTime = Math.max(0, (audio.currentTime || 0) - 10);
        });

        var btnFwd = document.createElement("button");
        btnFwd.type = "button";
        btnFwd.className = "btn-sm";
        btnFwd.textContent = "⏩ 10s";
        btnFwd.addEventListener("click", function () {
          var d = audio.duration || (activeItem && activeItem.duration_s) || 0;
          audio.currentTime = Math.min(d, (audio.currentTime || 0) + 10);
        });

        var speedSel = document.createElement("select");
        speedSel.className = "ctrl-select rd-speed";
        speedSel.setAttribute("aria-label", "朗讀語速");
        [0.85, 0.92, 1.0, 1.15, 1.25].forEach(function (sp) {
          var opt = document.createElement("option");
          opt.value = String(sp);
          opt.textContent = sp.toFixed(2) + "x";
          opt.selected = Math.abs(speed - sp) < 0.02;
          speedSel.appendChild(opt);
        });
        speedSel.addEventListener("change", function () {
          speed = Number(speedSel.value) || 1.0;
          audio.playbackRate = speed;
          try { localStorage.setItem(SPEED_KEY, String(speed)); } catch (_) {}
        });

        var btnAuto = document.createElement("button");
        btnAuto.type = "button";
        btnAuto.className = "btn-sm rd-auto-btn" + (autoNext ? " active" : "");
        btnAuto.textContent = autoNext ? "🔁 連播" : "⏹ 單章";
        btnAuto.addEventListener("click", function () {
          autoNext = !autoNext;
          try { localStorage.setItem(AUTONEXT_KEY, autoNext ? "1" : "0"); } catch (_) {}
          render();
        });

        var dl = document.createElement("a");
        dl.className = "btn-sm rd-dl";
        dl.href = "media/readings/" + activeItem.audio;
        dl.download = activeItem.title + ".mp3";
        dl.textContent = "⬇ MP3";

        ctrls.appendChild(btnPlay);
        ctrls.appendChild(btnPrev);
        ctrls.appendChild(btnNext);
        ctrls.appendChild(btnBack);
        ctrls.appendChild(btnFwd);
        ctrls.appendChild(speedSel);
        ctrls.appendChild(btnAuto);
        ctrls.appendChild(dl);
        np.appendChild(ctrls);
        bodyEl.appendChild(np);
      }

      var lbl = document.createElement("div");
      lbl.className = "sing-section-label";
      lbl.textContent = "雅歌全文（共 " + items.length + " 章 · 恢復本原文）";
      bodyEl.appendChild(lbl);

      var listWrap = document.createElement("div");
      listWrap.className = "rd-chap-list";
      if (!items.length) {
        var empty = document.createElement("div");
        empty.className = "sing-empty";
        empty.textContent = "載入讀經音檔清單中…";
        listWrap.appendChild(empty);
      } else {
        items.forEach(function (item) {
          var isCur = activeItem && activeItem.id === item.id;
          var card = document.createElement("div");
          card.className = "sing-card" + (isCur ? " active" : "");
          card.dataset.readingId = item.id;

          var row = document.createElement("div");
          row.className = "sing-row-between";
          var t = document.createElement("div");
          t.className = "sing-title";
          t.textContent = item.title;
          var pBtn = document.createElement("button");
          pBtn.type = "button";
          pBtn.className = "btn-sm btn-primary";
          pBtn.textContent = (isCur && !audio.paused) ? "🔊 朗讀中" : "播放";
          pBtn.addEventListener("click", function () { void playItem(item, 0); });
          row.appendChild(t);
          row.appendChild(pBtn);

          var meta = document.createElement("div");
          meta.className = "sing-meta";
          meta.textContent = formatClock(item.duration_s || 0) + " · " + (item.verse_count || 0) + " 節 · " + (item.voice_name || "小晴原聲");

          card.appendChild(row);
          card.appendChild(meta);
          listWrap.appendChild(card);
        });
      }
      bodyEl.appendChild(listWrap);

      var tip = document.createElement("div");
      tip.className = "sing-tip";
      tip.textContent = "💡 語音／打字口令：說「朗讀雅歌第三章」或「停止朗讀」。自動記錄上次聽到的章節與秒數。";
      bodyEl.appendChild(tip);
    }

    return {
      loadCatalog: loadCatalog,
      setDrawerOpen: function (open) {
        if (open) {
          if (!loaded || !items.length) void loadCatalog();
          else render();
        }
      },
      playItem: playItem,
      stop: stop,
      isReading: function () { return reading && !audio.paused; },
      isActiveSession: function () { return reading; },
      tryHandleCommand: tryHandleCommand,
      getItems: function () { return items.slice(); }
    };
  }

  window.XIAOQING_READER = {
    createController: createController
  };
})();
