(function () {
  "use strict";

  const TOKEN_KEY = "wake_api_token";
  const THEME_KEY = "wake_theme";
  const API_BASE = "/wake/api";

  const ACTION_LABELS = {
    wake: "喚醒這台 PC",
    lock: "遠端鎖屏 (Win + L)",
    sleep: "讓這台 PC 進入睡眠",
    led_test: "RGB 桌燈測試",
    sync_led: "同步看板燈號",
  };

  const COLOR_LABELS = {
    purple: "紫燈",
    green: "綠燈",
    blue: "藍燈",
    amber: "琥珀提醒",
    off: "關燈",
  };

  const STATUS_LABELS = {
    pending: "排隊中",
    dispatched: "已領取執行中",
    success: "執行成功",
    failed: "執行失敗",
    expired: "60 秒逾時",
  };

  const els = {
    themeToggle: document.getElementById("theme-toggle"),
    themeLabel: document.getElementById("theme-label"),
    deviceDot: document.getElementById("device-dot"),
    statusHeading: document.getElementById("status-heading"),
    reviewBadge: document.getElementById("review-badge"),
    pcStatusHero: document.getElementById("pc-status-hero"),
    pcStatusIcon: document.getElementById("pc-status-icon"),
    pcStatusLabel: document.getElementById("pc-status-label"),
    pcStatusDetail: document.getElementById("pc-status-detail"),
    pcStatusDuration: document.getElementById("pc-status-duration"),
    pcStatusSourceText: document.getElementById("pc-status-source-text"),
    lastHeartbeat: document.getElementById("last-heartbeat"),
    deviceSignal: document.getElementById("device-signal"),
    authNotice: document.getElementById("auth-notice"),
    openSettingsBtn: document.getElementById("open-settings-btn"),
    liveFeedback: document.getElementById("live-feedback"),
    btnWake: document.getElementById("btn-wake"),
    confirmWake: document.getElementById("confirm-wake"),
    confirmWakeYes: document.getElementById("confirm-wake-yes"),
    confirmWakeNo: document.getElementById("confirm-wake-no"),
    btnLock: document.getElementById("btn-lock"),
    confirmLock: document.getElementById("confirm-lock"),
    confirmLockYes: document.getElementById("confirm-lock-yes"),
    confirmLockNo: document.getElementById("confirm-lock-no"),
    btnSleep: document.getElementById("btn-sleep"),
    confirmSleep: document.getElementById("confirm-sleep"),
    confirmSleepYes: document.getElementById("confirm-sleep-yes"),
    confirmSleepNo: document.getElementById("confirm-sleep-no"),
    sleepCountdownText: document.getElementById("sleep-countdown-text"),
    rgbCurrent: document.getElementById("rgb-current"),
    rgbPills: Array.from(document.querySelectorAll(".rgb-pill")),
    settingsDrawer: document.getElementById("settings-drawer"),
    tokenStateBadge: document.getElementById("token-state-badge"),
    tokenInput: document.getElementById("wake-token-input"),
    toggleTokenVis: document.getElementById("toggle-token-vis"),
    saveTokenBtn: document.getElementById("save-token-btn"),
    clearTokenBtn: document.getElementById("clear-token-btn"),
    tokenTestMsg: document.getElementById("token-test-msg"),
    historyList: document.getElementById("history-list"),
    refreshStatusBtn: document.getElementById("refresh-status-btn"),
  };

  let pollTimer = null;
  let trackedCmdId = null;
  let sleepCountdownTimer = null;
  let sleepSecondsLeft = 0;

  function getSavedToken() {
    try {
      return (localStorage.getItem(TOKEN_KEY) || "").trim();
    } catch (_e) {
      return "";
    }
  }

  function setSavedToken(val) {
    try {
      if (val) {
        localStorage.setItem(TOKEN_KEY, val.trim());
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch (_e) {
      // Ignore storage quota errors
    }
    syncTokenBadge();
  }

  function applyTheme(theme) {
    const next = theme === "paper" ? "paper" : "dark";
    document.documentElement.setAttribute("data-wake-theme", next);
    els.themeLabel.textContent = next === "paper" ? "深炭模式" : "暖紙模式";
    els.themeToggle.setAttribute("aria-pressed", next === "paper" ? "true" : "false");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (_e) {
      // Ignore
    }
  }

  function initTheme() {
    let saved = "dark";
    try {
      saved = localStorage.getItem(THEME_KEY) || "dark";
    } catch (_e) {
      saved = "dark";
    }
    applyTheme(saved);
  }

  function syncTokenBadge() {
    const hasToken = Boolean(getSavedToken());
    els.tokenStateBadge.textContent = hasToken ? "已儲存密碼" : "未儲存密碼";
    els.tokenStateBadge.classList.toggle("is-ready", hasToken);
    if (!hasToken) {
      els.authNotice.hidden = false;
    }
  }

  function showFeedback(message, isError) {
    els.liveFeedback.textContent = message;
    els.liveFeedback.classList.toggle("is-error", Boolean(isError));
    els.liveFeedback.hidden = false;
  }

  function clearSleepConfirmTimer() {
    if (sleepCountdownTimer) {
      clearInterval(sleepCountdownTimer);
      sleepCountdownTimer = null;
    }
    sleepSecondsLeft = 0;
  }

  function closeSleepConfirm() {
    clearSleepConfirmTimer();
    if (els.confirmSleep) {
      els.confirmSleep.hidden = true;
    }
  }

  function openSleepConfirm() {
    clearSleepConfirmTimer();
    sleepSecondsLeft = 5;
    if (els.sleepCountdownText) {
      els.sleepCountdownText.textContent = "（5 秒後自動取消）";
    }
    els.confirmSleep.hidden = false;
    sleepCountdownTimer = setInterval(function () {
      sleepSecondsLeft -= 1;
      if (sleepSecondsLeft <= 0) {
        closeSleepConfirm();
        return;
      }
      if (els.sleepCountdownText) {
        els.sleepCountdownText.textContent = "（" + sleepSecondsLeft + " 秒後自動取消）";
      }
    }, 1000);
  }

  function hideConfirms() {
    els.confirmWake.hidden = true;
    els.confirmLock.hidden = true;
    closeSleepConfirm();
  }

  async function apiFetch(path, options) {
    const token = getSavedToken();
    const headers = Object.assign(
      { "Content-Type": "application/json" },
      options && options.headers ? options.headers : {}
    );
    if (token) {
      headers["X-Wake-Token"] = token;
    }
    const resp = await fetch(API_BASE + path, Object.assign({}, options, { headers }));
    let data = null;
    try {
      data = await resp.json();
    } catch (_e) {
      data = null;
    }
    if (!resp.ok) {
      const err = new Error((data && data.detail) || "HTTP " + resp.status);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function renderRgbState(color) {
    const clean = color || "off";
    els.rgbCurrent.textContent = "目前：" + (COLOR_LABELS[clean] || clean);
    els.rgbPills.forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-color") === clean);
    });
  }

  function renderHistory(items) {
    els.historyList.textContent = "";
    if (!items || !items.length) {
      const li = document.createElement("li");
      li.className = "history-empty";
      li.textContent = "尚無操作紀錄，按下上方按鈕就會寫入雲端佇列。";
      els.historyList.appendChild(li);
      return;
    }

    items.forEach(function (item) {
      const li = document.createElement("li");
      li.className = "history-item";

      const top = document.createElement("div");
      top.className = "history-top";

      const actionEl = document.createElement("span");
      actionEl.className = "history-action";
      const label = ACTION_LABELS[item.action] || item.action;
      actionEl.textContent = item.color ? label + "（" + (COLOR_LABELS[item.color] || item.color) + "）" : label;

      const statusEl = document.createElement("span");
      statusEl.className = "history-status is-" + (item.status || "pending");
      statusEl.textContent = STATUS_LABELS[item.status] || item.status;

      top.appendChild(actionEl);
      top.appendChild(statusEl);

      const meta = document.createElement("div");
      meta.className = "history-meta";
      const detail = item.resultMessage ? " · " + item.resultMessage : "";
      meta.textContent = (item.createdAt || "") + detail;

      li.appendChild(top);
      li.appendChild(meta);
      els.historyList.appendChild(li);
    });
  }

  function formatDuration(seconds) {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) {
      return "";
    }
    const s = Math.floor(seconds);
    if (s < 60) {
      return s + " 秒";
    }
    const mins = Math.floor(s / 60);
    if (mins < 60) {
      return mins + " 分鐘";
    }
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs < 24) {
      return remMins > 0 ? hrs + " 小時 " + remMins + " 分鐘" : hrs + " 小時";
    }
    const days = Math.floor(hrs / 24);
    const remHrs = hrs % 24;
    return remHrs > 0 ? days + " 天 " + remHrs + " 小時" : days + " 天";
  }

  function renderPcStatus(pc, online, dev) {
    if (!els.pcStatusHero) {
      return;
    }
    const PC_ICONS = {
      awake: "🟢",
      sleeping: "🌙",
      offline: "⚫",
    };

    let state = pc && pc.state ? pc.state : "";
    if (!state) {
      if (online && dev && dev.usbSuspended === false) {
        state = "awake";
      } else if (online && dev && dev.usbSuspended === true) {
        state = "sleeping";
      } else {
        state = "offline";
      }
    }

    const DEFAULT_LABELS = {
      awake: "PC 開機運作中",
      sleeping: "PC 睡眠中",
      offline: "PC 離線／已關機",
    };
    const DEFAULT_DETAILS = {
      awake: "可遠端鎖定螢幕或進入睡眠",
      sleeping: "USB 待機供電中，點「喚醒這台 PC」即可叫醒",
      offline: "超過心跳逾時（可能已關機、休眠或 Wi-Fi 斷線）",
    };

    els.pcStatusHero.setAttribute("data-pc-state", state);
    els.pcStatusIcon.textContent = PC_ICONS[state] || "⚫";
    els.pcStatusLabel.textContent = (pc && pc.label) || DEFAULT_LABELS[state] || "PC 離線／已關機";
    els.pcStatusDetail.textContent = (pc && pc.detail) || DEFAULT_DETAILS[state] || "";

    let durationText = "尚無上線紀錄";
    if (state === "awake") {
      const dur = pc && typeof pc.durationSec === "number" ? formatDuration(pc.durationSec) : "";
      durationText = dur ? "已運作 " + dur : "即時運作中";
    } else if (state === "sleeping") {
      const dur = pc && typeof pc.durationSec === "number" ? formatDuration(pc.durationSec) : "";
      durationText = dur ? "已睡眠 " + dur : "USB 待機中";
    } else if (pc && pc.since) {
      durationText = "最後上線於 " + pc.since;
    } else if (dev && dev.lastHeartbeatAt && dev.lastHeartbeatAt !== "尚未連線") {
      durationText = "最後上線於 " + dev.lastHeartbeatAt;
    }
    els.pcStatusDuration.textContent = durationText;
    if (pc && pc.since) {
      els.pcStatusDuration.title = "狀態起始時間：" + pc.since;
    } else {
      els.pcStatusDuration.removeAttribute("title");
    }

    if (els.pcStatusSourceText) {
      els.pcStatusSourceText.textContent = online
        ? "每 3 秒偵測 USB 電源訊號"
        : "等待 AtomS3U 回報訊號";
    }
  }

  function resetPcStatusWaitingAuth() {
    if (!els.pcStatusHero) {
      return;
    }
    els.pcStatusHero.setAttribute("data-pc-state", "offline");
    els.pcStatusIcon.textContent = "⚫";
    els.pcStatusLabel.textContent = "等待輸入存取密碼";
    els.pcStatusDetail.textContent = "輸入存取密碼後即顯示 PC 即時電源狀態";
    els.pcStatusDuration.textContent = "尚未連線驗證";
    els.pcStatusDuration.removeAttribute("title");
    if (els.pcStatusSourceText) {
      els.pcStatusSourceText.textContent = "每 3 秒偵測 USB 電源訊號";
    }
  }

  function renderStatus(data) {
    els.authNotice.hidden = true;
    const online = Boolean(data.online);
    const dev = data.device || {};

    els.deviceDot.classList.toggle("is-online", online);
    els.deviceDot.classList.toggle("is-offline", !online);
    els.statusHeading.textContent = online ? "USB 喚醒器在線" : "尚未插上 / 離線待機";

    renderPcStatus(data.pcStatus || null, online, dev);

    const reviewCount = Number.isFinite(data.reviewCount) ? data.reviewCount : 0;
    els.reviewBadge.textContent = "看板待審核：" + reviewCount + " 項";

    const secText = typeof dev.secondsAgo === "number" ? "（" + dev.secondsAgo + " 秒前）" : "";
    els.lastHeartbeat.textContent = (dev.lastHeartbeatAt || "尚未連線") + secText;

    const signalParts = [];
    if (typeof dev.rssi === "number") {
      signalParts.push("Wi-Fi " + dev.rssi + " dBm");
    }
    if (dev.firmwareVersion) {
      signalParts.push("韌體 v" + dev.firmwareVersion);
    }
    els.deviceSignal.textContent = signalParts.length ? signalParts.join(" · ") : "等待 AtomS3U 上線";

    renderRgbState(dev.ledColor || "off");
    renderHistory(data.recentCommands || []);

    if (trackedCmdId && data.recentCommands) {
      const match = data.recentCommands.find(function (c) {
        return c.cmdId === trackedCmdId;
      });
      if (match) {
        if (match.status === "success") {
          showFeedback((ACTION_LABELS[match.action] || "指令") + " 完成：" + (match.resultMessage || "已執行"), false);
          trackedCmdId = null;
        } else if (match.status === "failed" || match.status === "expired") {
          showFeedback((ACTION_LABELS[match.action] || "指令") + " 未完成：" + (match.resultMessage || match.status), true);
          trackedCmdId = null;
        }
      }
    }
  }

  async function refreshStatus(silent) {
    if (!getSavedToken()) {
      els.authNotice.hidden = false;
      return false;
    }
    try {
      const data = await apiFetch("/status", { method: "GET" });
      renderStatus(data);
      return true;
    } catch (err) {
      if (err.status === 401) {
        els.authNotice.hidden = false;
        els.deviceDot.classList.remove("is-online");
        els.deviceDot.classList.add("is-offline");
        els.statusHeading.textContent = "等待輸入存取密碼";
        resetPcStatusWaitingAuth();
        if (!silent) {
          showFeedback("存取密碼錯誤或尚未設定，請在右側／下方設定區輸入正確密碼。", true);
        }
      } else if (!silent) {
        showFeedback("無法讀取雲端狀態：" + err.message, true);
      }
      return false;
    }
  }

  async function sendCommand(action, color) {
    hideConfirms();
    if (!getSavedToken()) {
      els.settingsDrawer.open = true;
      els.tokenInput.focus();
      showFeedback("請先輸入存取密碼才能送出控制指令。", true);
      return;
    }
    try {
      showFeedback("正在將「" + (ACTION_LABELS[action] || action) + "」送進雲端佇列...", false);
      const res = await apiFetch("/command", {
        method: "POST",
        body: JSON.stringify({ action: action, color: color || "" }),
      });
      trackedCmdId = res && res.command ? res.command.cmdId : null;
      showFeedback("指令已送出（等待 AtomS3U 每 3 秒輪詢領取，有效 60 秒）", false);
      await refreshStatus(true);
    } catch (err) {
      if (err.status === 401) {
        els.authNotice.hidden = false;
        els.settingsDrawer.open = true;
        showFeedback("存取密碼錯誤（401 Unauthorized），請重新確認密碼。", true);
      } else {
        showFeedback("送出指令失敗：" + err.message, true);
      }
    }
  }

  function bindEvents() {
    els.themeToggle.addEventListener("click", function () {
      const cur = document.documentElement.getAttribute("data-wake-theme");
      applyTheme(cur === "paper" ? "dark" : "paper");
    });

    els.openSettingsBtn.addEventListener("click", function () {
      els.settingsDrawer.open = true;
      els.tokenInput.focus();
    });

    els.btnWake.addEventListener("click", function () {
      els.confirmLock.hidden = true;
      closeSleepConfirm();
      els.confirmWake.hidden = !els.confirmWake.hidden;
    });
    els.confirmWakeNo.addEventListener("click", function () {
      els.confirmWake.hidden = true;
    });
    els.confirmWakeYes.addEventListener("click", function () {
      sendCommand("wake", "");
    });

    els.btnLock.addEventListener("click", function () {
      els.confirmWake.hidden = true;
      closeSleepConfirm();
      els.confirmLock.hidden = !els.confirmLock.hidden;
    });
    els.confirmLockNo.addEventListener("click", function () {
      els.confirmLock.hidden = true;
    });
    els.confirmLockYes.addEventListener("click", function () {
      sendCommand("lock", "");
    });

    els.btnSleep.addEventListener("click", function () {
      els.confirmWake.hidden = true;
      els.confirmLock.hidden = true;
      if (els.confirmSleep.hidden) {
        openSleepConfirm();
      } else {
        closeSleepConfirm();
      }
    });
    els.confirmSleepNo.addEventListener("click", function () {
      closeSleepConfirm();
    });
    els.confirmSleepYes.addEventListener("click", function () {
      sendCommand("sleep", "");
    });

    els.rgbPills.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const color = btn.getAttribute("data-color") || "purple";
        sendCommand("led_test", color);
      });
    });

    els.toggleTokenVis.addEventListener("click", function () {
      const isPwd = els.tokenInput.type === "password";
      els.tokenInput.type = isPwd ? "text" : "password";
      els.toggleTokenVis.textContent = isPwd ? "隱藏" : "顯示";
    });

    els.saveTokenBtn.addEventListener("click", async function () {
      const val = els.tokenInput.value.trim();
      if (!val) {
        els.tokenTestMsg.textContent = "請先輸入密碼";
        return;
      }
      setSavedToken(val);
      els.tokenTestMsg.textContent = "正在驗證連線...";
      const ok = await refreshStatus(false);
      els.tokenTestMsg.textContent = ok
        ? "驗證成功！密碼已安全存在本機瀏覽器。"
        : "驗證失敗：伺服器回傳 401 或連線異常。";
    });

    els.clearTokenBtn.addEventListener("click", function () {
      els.tokenInput.value = "";
      setSavedToken("");
      els.tokenTestMsg.textContent = "已清除本機儲存的密碼。";
      els.statusHeading.textContent = "尚未插上 / 離線待機";
      els.deviceDot.classList.remove("is-online");
      els.deviceDot.classList.add("is-offline");
      resetPcStatusWaitingAuth();
    });

    els.refreshStatusBtn.addEventListener("click", function () {
      refreshStatus(false);
    });
  }

  function init() {
    initTheme();
    const existing = getSavedToken();
    if (existing) {
      els.tokenInput.value = existing;
    } else {
      els.settingsDrawer.open = true;
    }
    syncTokenBadge();
    bindEvents();
    refreshStatus(true);
    pollTimer = setInterval(function () {
      refreshStatus(true);
    }, 3000);
    window.addEventListener("beforeunload", function () {
      if (pollTimer) {
        clearInterval(pollTimer);
      }
    });
  }

  init();
})();
