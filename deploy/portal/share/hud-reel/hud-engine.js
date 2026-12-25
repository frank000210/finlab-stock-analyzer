(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const isRecordMode = params.get("record") === "1";
  const specUrl = params.get("spec") || "./spec-finlab.json";

  if (isRecordMode) {
    document.body.classList.remove("mode-web");
    document.body.classList.add("mode-record");
  } else {
    document.body.classList.remove("mode-record");
    document.body.classList.add("mode-web");
  }

  const state = {
    spec: null,
    tSec: 0,
    playing: !isRecordMode,
    speed: 1,
    lastRafTs: null,
    lockedCheckIdx: null,
    lockedVerdictIdx: null,
    beams: [],
    particles: [],
    lastDomSignature: ""
  };

  const els = {
    viewport: document.getElementById("stage-viewport"),
    frame: document.getElementById("stage-frame"),
    scaleBox: document.getElementById("stage-scale-box"),
    hudStage: document.getElementById("hud-stage"),
    brandPill: document.getElementById("hud-brand-pill"),
    brandTitle: document.getElementById("hud-brand-title"),
    brandSub: document.getElementById("hud-brand-sub"),
    simTag: document.getElementById("hud-sim-tag"),
    kpiStrip: document.getElementById("hud-kpi-strip"),
    tickerTrack: document.getElementById("hud-ticker-track"),
    scannerList: document.getElementById("hud-scanner-list"),
    equityCanvas: document.getElementById("hud-equity-canvas"),
    equityLegend: document.getElementById("hud-equity-legend"),
    traceBody: document.getElementById("hud-trace-body"),
    starburstCanvas: document.getElementById("hud-starburst-canvas"),
    checksList: document.getElementById("hud-checks-list"),
    corePhasePill: document.getElementById("hud-core-phase"),
    coreScore: document.getElementById("hud-core-score"),
    coreBottomPill: document.getElementById("hud-core-bottom"),
    verdictFocus: document.getElementById("hud-verdict-focus"),
    verdictList: document.getElementById("hud-verdict-list"),
    terminalsGrid: document.getElementById("hud-terminals-grid"),
    footerWatermark: document.getElementById("hud-footer-watermark"),
    footerLeft: document.getElementById("hud-footer-left"),
    // Controls
    btnPlay: document.getElementById("ctrl-play"),
    btnReset: document.getElementById("ctrl-reset"),
    btnSpeed1x: document.getElementById("ctrl-speed-1x"),
    btnSpeed05x: document.getElementById("ctrl-speed-05x"),
    scrubber: document.getElementById("ctrl-scrubber"),
    timeReadout: document.getElementById("ctrl-time-readout"),
    ctrlChecks: document.getElementById("ctrl-checks"),
    ctrlTargets: document.getElementById("ctrl-targets")
  };

  function seededRandom(seed) {
    let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function resizeStageScale() {
    if (!els.scaleBox || !els.viewport) return;
    if (isRecordMode) {
      const sx = window.innerWidth / 1080;
      const sy = window.innerHeight / 1920;
      const s = Math.min(sx, sy);
      const offsetX = Math.max(0, (window.innerWidth - 1080 * s) / 2);
      const offsetY = Math.max(0, (window.innerHeight - 1920 * s) / 2);
      els.scaleBox.style.transform = `translate(${offsetX}px, ${offsetY}px) scale(${s})`;
      if (els.frame) {
        els.frame.style.width = `${window.innerWidth}px`;
        els.frame.style.height = `${window.innerHeight}px`;
      }
      els.viewport.style.height = `${window.innerHeight}px`;
      return;
    }

    const availW = Math.max(260, els.viewport.clientWidth - 4);
    const maxH = window.innerWidth >= 1121 ? Math.max(540, window.innerHeight - 108) : 780;
    const scaleByW = availW / 1080;
    const scaleByH = maxH / 1920;
    const scale = window.innerWidth >= 1121 ? Math.min(scaleByW, scaleByH, 0.56) : Math.min(scaleByW, 0.52);
    const scaledW = Math.round(1080 * scale);
    const scaledH = Math.round(1920 * scale);
    if (els.frame) {
      els.frame.style.width = `${scaledW}px`;
      els.frame.style.height = `${scaledH}px`;
    }
    els.scaleBox.style.transform = `scale(${scale})`;
    els.scaleBox.style.marginBottom = "0px";
  }

  function initBeamsAndParticles(spec) {
    const beams = [];
    const checkCount = spec.sixChecks.length;
    const strandsPerCheck = 42; // 6 * 42 = 252 glowing cubic bezier beams!
    for (let c = 0; c < checkCount; c++) {
      for (let i = 0; i < strandsPerCheck; i++) {
        const spread = (i / (strandsPerCheck - 1)) - 0.5;
        beams.push({
          kind: "in",
          checkIdx: c,
          spread,
          jitterA: (seededRandom(c * 100 + i * 3 + 1) - 0.5) * 90,
          jitterB: (seededRandom(c * 100 + i * 3 + 2) - 0.5) * 110,
          speed: 0.45 + seededRandom(c * 100 + i * 3 + 3) * 0.9,
          phase: seededRandom(c * 100 + i * 3 + 4) * Math.PI * 2,
          alphaBase: 0.16 + seededRandom(c * 100 + i * 3 + 5) * 0.24
        });
      }
    }

    const verdictCount = spec.verdictRegisters.length + 1; // focus + 9 rows
    const strandsPerOut = 6; // +60 outbound filaments
    for (let v = 0; v < verdictCount; v++) {
      for (let i = 0; i < strandsPerOut; i++) {
        const spread = (i / (strandsPerOut - 1)) - 0.5;
        beams.push({
          kind: "out",
          verdictIdx: v,
          spread,
          jitterA: (seededRandom(900 + v * 30 + i) - 0.5) * 70,
          speed: 0.5 + seededRandom(1200 + v * 30 + i) * 0.8,
          phase: seededRandom(1500 + v * 30 + i) * Math.PI * 2
        });
      }
    }

    const particles = [];
    for (let p = 0; p < 120; p++) {
      particles.push({
        angle: seededRandom(2000 + p * 5) * Math.PI * 2,
        speed: 0.18 + seededRandom(2000 + p * 5 + 1) * 0.45,
        radiusMax: 60 + seededRandom(2000 + p * 5 + 2) * 230,
        size: 1.2 + seededRandom(2000 + p * 5 + 3) * 2.6,
        phase: seededRandom(2000 + p * 5 + 4),
        hue: seededRandom(2000 + p * 5 + 5) > 0.25 ? "#38BDF8" : "#34D399"
      });
    }

    state.beams = beams;
    state.particles = particles;
  }

  function buildStaticDom(spec) {
    els.brandPill.textContent = spec.meta.brand;
    els.brandTitle.textContent = spec.meta.title;
    els.brandSub.textContent = spec.meta.subtitle;
    els.simTag.textContent = "戰情室模擬示範數據";
    els.footerWatermark.textContent = spec.meta.watermark;
    els.footerLeft.textContent = `SIMULATION DEMO · ${spec.meta.disclaimer}`;

    // KPIs
    els.kpiStrip.innerHTML = spec.topKpis
      .map(
        (k, idx) => `
      <div class="kpi-cell">
        <div class="kpi-label">${escapeHtml(k.label)}</div>
        <div class="kpi-val ${idx === 0 ? "is-cyan" : idx === 2 ? "is-green" : ""}" id="kpi-val-${escapeHtml(k.id)}">--</div>
      </div>`
      )
      .join("");

    // Ticker (tripled for seamless deterministic wrap)
    const tickerOnce = spec.tickerItems
      .map((item) => `<span>${escapeHtml(item)}</span><span class="ticker-sep">◆</span>`)
      .join("");
    els.tickerTrack.innerHTML = tickerOnce + tickerOnce + tickerOnce;

    // Scanner Rows
    els.scannerList.innerHTML = spec.scannerStocks
      .map((s, idx) => {
        const tone = s.status === "BUY" ? "buy" : s.status === "WATCH" ? "watch" : "blocked";
        const deltaTone = s.status === "BLOCKED" ? "neg" : s.delta.startsWith("-") ? "warn" : "pos";
        return `
        <div class="scan-row" data-scan-idx="${idx}">
          <div class="scan-name"><span class="scan-code">${escapeHtml(s.code)}</span>${escapeHtml(s.name)}</div>
          <div class="scan-bar-track"><div class="scan-bar-fill ${tone}" id="scan-bar-${idx}" style="width:${s.score}%"></div></div>
          <div class="scan-score" id="scan-score-${idx}">${s.score}</div>
          <div class="scan-delta ${deltaTone}">${escapeHtml(s.delta)}</div>
        </div>`;
      })
      .join("");

    // Equity legend
    els.equityLegend.innerHTML = spec.equitySimulator.curves
      .map(
        (c) => `
      <span class="eq-leg-item">
        <span class="eq-dot" style="background:${c.color}"></span>
        <span>${escapeHtml(c.name)} ${escapeHtml(c.endValue)}</span>
      </span>`
      )
      .join("");

    // Six Checks Cards
    els.checksList.innerHTML = spec.sixChecks
      .map((chk, idx) => {
        const pts = chk.spark
          .map((v, i) => {
            const x = (i / (chk.spark.length - 1)) * 228 + 4;
            const y = 26 - ((v - 20) / 80) * 22;
            return `${x.toFixed(1)},${clamp(y, 2, 27).toFixed(1)}`;
          })
          .join(" ");
        return `
        <div class="check-card" data-check-idx="${idx}">
          <div class="check-top">
            <span class="check-code">${escapeHtml(chk.code)}</span>
            <span class="check-status" id="chk-status-${idx}">${escapeHtml(chk.status)}</span>
          </div>
          <div class="check-mid">
            <span class="check-name">${escapeHtml(chk.name)}</span>
            <span class="check-metric">${escapeHtml(chk.metric)}</span>
          </div>
          <svg class="check-spark" viewBox="0 0 236 30" preserveAspectRatio="none">
            <polyline fill="none" stroke="${chk.color}" stroke-opacity="0.32" stroke-width="4" points="${pts}" />
            <polyline fill="none" stroke="${chk.color}" stroke-width="2" points="${pts}" />
          </svg>
        </div>`;
      })
      .join("");

    // Verdict Rows
    els.verdictList.innerHTML = spec.verdictRegisters
      .map((v, idx) => {
        return `
        <div class="verdict-row" data-verdict-idx="${idx}">
          <span class="vr-code">${escapeHtml(v.code)}</span>
          <span class="vr-name">${escapeHtml(v.name)}</span>
          <span class="vr-score">${v.score}</span>
          <span class="vr-pill ${v.tone}">${escapeHtml(v.verdict)}</span>
        </div>`;
      })
      .join("");

    // Terminals skeleton
    els.terminalsGrid.innerHTML = spec.terminals
      .map(
        (term, idx) => `
      <section class="hud-panel term-card" data-term-idx="${idx}">
        <div class="term-head">
          <div class="term-title-wrap">
            <span class="term-dot" style="background:${term.accent};box-shadow:0 0 10px ${term.accent}"></span>
            <span class="term-title">${escapeHtml(term.title)}</span>
            <span class="term-role">${escapeHtml(term.roleTag)}</span>
          </div>
          <span class="term-status" id="term-status-${idx}" style="color:${term.accent}">READY</span>
        </div>
        <div class="term-body">
          <div class="term-lines" id="term-lines-${idx}"></div>
          <div class="term-prog-wrap">
            <span id="term-step-label-${idx}">SYNC 0%</span>
            <div class="term-prog-bar"><div class="term-prog-fill" id="term-prog-${idx}" style="background:${term.accent};width:0%"></div></div>
          </div>
        </div>
      </section>`
      )
      .join("");

    // Interactive web controls
    if (els.ctrlChecks) {
      els.ctrlChecks.innerHTML = spec.sixChecks
        .map(
          (chk, idx) =>
            `<button type="button" class="ctrl-chip" data-ctrl-check="${idx}">${escapeHtml(chk.name)}</button>`
        )
        .join("");
    }
    if (els.ctrlTargets) {
      els.ctrlTargets.innerHTML = spec.verdictRegisters
        .slice(0, 6)
        .map(
          (v, idx) =>
            `<button type="button" class="ctrl-chip" data-ctrl-target="${idx}">${escapeHtml(v.code)} ${escapeHtml(v.name)}</button>`
        )
        .join("");
    }

    bindInteractiveEvents();
  }

  function bindInteractiveEvents() {
    if (isRecordMode) return;

    els.checksList.querySelectorAll(".check-card").forEach((card) => {
      card.addEventListener("click", () => {
        const idx = Number(card.getAttribute("data-check-idx"));
        state.lockedCheckIdx = state.lockedCheckIdx === idx ? null : idx;
        renderAt(state.tSec);
      });
    });

    els.verdictList.querySelectorAll(".verdict-row").forEach((row) => {
      row.addEventListener("click", () => {
        const idx = Number(row.getAttribute("data-verdict-idx"));
        state.lockedVerdictIdx = state.lockedVerdictIdx === idx ? null : idx;
        renderAt(state.tSec);
      });
    });

    if (els.ctrlChecks) {
      els.ctrlChecks.querySelectorAll("[data-ctrl-check]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-ctrl-check"));
          state.lockedCheckIdx = state.lockedCheckIdx === idx ? null : idx;
          renderAt(state.tSec);
        });
      });
    }

    if (els.ctrlTargets) {
      els.ctrlTargets.querySelectorAll("[data-ctrl-target]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.getAttribute("data-ctrl-target"));
          state.lockedVerdictIdx = state.lockedVerdictIdx === idx ? null : idx;
          renderAt(state.tSec);
        });
      });
    }

    if (els.btnPlay) {
      els.btnPlay.addEventListener("click", () => {
        state.playing = !state.playing;
        state.lastRafTs = null;
        updateControlsUi();
      });
    }

    if (els.btnReset) {
      els.btnReset.addEventListener("click", () => {
        state.tSec = 0;
        state.lockedCheckIdx = null;
        state.lockedVerdictIdx = null;
        state.playing = true;
        state.lastRafTs = null;
        renderAt(0);
      });
    }

    if (els.btnSpeed1x) {
      els.btnSpeed1x.addEventListener("click", () => {
        state.speed = 1;
        updateControlsUi();
      });
    }

    if (els.btnSpeed05x) {
      els.btnSpeed05x.addEventListener("click", () => {
        state.speed = 0.5;
        updateControlsUi();
      });
    }

    if (els.scrubber) {
      els.scrubber.addEventListener("input", () => {
        state.tSec = Number(els.scrubber.value);
        state.playing = false;
        renderAt(state.tSec);
      });
    }
  }

  function updateControlsUi() {
    if (isRecordMode) return;
    if (els.btnPlay) {
      els.btnPlay.textContent = state.playing ? "⏸ 暫停" : "▶ 播放";
      els.btnPlay.classList.toggle("primary", !state.playing);
    }
    if (els.btnSpeed1x) els.btnSpeed1x.classList.toggle("is-active", state.speed === 1);
    if (els.btnSpeed05x) els.btnSpeed05x.classList.toggle("is-active", state.speed === 0.5);
    if (els.scrubber) els.scrubber.value = state.tSec.toFixed(2);
    if (els.timeReadout && state.spec) {
      els.timeReadout.textContent = `${state.tSec.toFixed(1)}s / ${state.spec.meta.durationSec.toFixed(1)}s`;
    }
    if (els.ctrlChecks) {
      els.ctrlChecks.querySelectorAll("[data-ctrl-check]").forEach((btn) => {
        const idx = Number(btn.getAttribute("data-ctrl-check"));
        btn.classList.toggle("is-active", state.lockedCheckIdx === idx);
      });
    }
    if (els.ctrlTargets) {
      els.ctrlTargets.querySelectorAll("[data-ctrl-target]").forEach((btn) => {
        const idx = Number(btn.getAttribute("data-ctrl-target"));
        btn.classList.toggle("is-active", state.lockedVerdictIdx === idx);
      });
    }
  }

  function getActivePhase(spec, tSec) {
    for (const p of spec.phases) {
      if (tSec >= p.startSec && tSec <= p.endSec) return p;
    }
    return spec.phases[spec.phases.length - 1];
  }

  function renderKpisAndTicker(spec, tSec) {
    spec.topKpis.forEach((k) => {
      const el = document.getElementById(`kpi-val-${k.id}`);
      if (!el) return;
      if (k.id === "clock") {
        const secTotal = 5 * 60 + Math.floor(tSec);
        const mm = String(Math.floor(secTotal / 60)).padStart(2, "0");
        const ss = String(secTotal % 60).padStart(2, "0");
        el.textContent = `09:${mm}:${ss}`;
      } else if (typeof k.baseValue === "number") {
        const delta = Math.round(Math.sin(tSec * 2.1 + k.baseValue) * (k.jitter || 0));
        const val = (k.baseValue + delta).toLocaleString("en-US");
        el.textContent = `${val}${k.suffix || ""}`;
      } else {
        el.textContent = k.valueText || "";
      }
    });

    // Deterministic marquee scroll
    const singleWidth = els.tickerTrack.scrollWidth / 3 || 900;
    const pxOffset = (tSec * 85) % singleWidth;
    els.tickerTrack.style.transform = `translate3d(${-pxOffset.toFixed(2)}px, 0, 0)`;
  }

  function renderScanner(spec, tSec) {
    spec.scannerStocks.forEach((s, idx) => {
      const bar = document.getElementById(`scan-bar-${idx}`);
      const scoreEl = document.getElementById(`scan-score-${idx}`);
      if (!bar || !scoreEl) return;
      const wave = Math.sin(tSec * 2.4 + s.pulsePhase) * 3.5;
      const dynScore = Math.round(clamp(s.score + wave, 18, 99));
      bar.style.width = `${dynScore}%`;
      scoreEl.textContent = String(dynScore);
    });
  }

  function renderEquityCanvas(spec, tSec) {
    const canvas = els.equityCanvas;
    if (!canvas) return;
    const cssW = canvas.clientWidth || 310;
    const cssH = canvas.clientHeight || 198;
    const dpr = 2;
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const padL = 10;
    const padR = 10;
    const padT = 14;
    const padB = 18;
    const plotW = cssW - padL - padR;
    const plotH = cssH - padT - padB;
    const minY = -14;
    const maxY = 32;

    const toY = (val) => padT + ((maxY - val) / (maxY - minY)) * plotH;

    // Grid lines
    ctx.strokeStyle = "rgba(96, 165, 250, 0.14)";
    ctx.lineWidth = 1;
    [30, 20, 10, 0, -5, -10].forEach((gv) => {
      const y = toY(gv);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(cssW - padR, y);
      ctx.stroke();
    });

    // Safe drawdown zone (-5% to 0%)
    const yZero = toY(0);
    const ySafe = toY(-5);
    ctx.fillStyle = "rgba(52, 211, 153, 0.08)";
    ctx.fillRect(padL, yZero, plotW, ySafe - yZero);
    ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padL, ySafe);
    ctx.lineTo(cssW - padR, ySafe);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw SAFE DD LIMIT label inside a clean dark badge at top-right of safe zone so curves never obscure it
    const ddText = spec.equitySimulator.safeZoneLabel;
    ctx.font = "bold 10.5px Consolas, monospace";
    const ddW = ctx.measureText(ddText).width + 10;
    const ddX = cssW - padR - ddW - 2;
    const ddY = ySafe + 4;
    ctx.fillStyle = "rgba(4, 7, 14, 0.88)";
    ctx.fillRect(ddX, ddY, ddW, 15);
    ctx.fillStyle = "#fde68a";
    ctx.fillText(ddText, ddX + 5, ddY + 11);

    // Animate draw progress smoothly over 0..22s, holding full at end
    const progress = clamp((tSec + 2.5) / 22.0, 0.18, 1.0);

    spec.equitySimulator.curves.forEach((curve, cIdx) => {
      const pts = curve.points;
      const totalSeg = pts.length - 1;
      const exactIdx = progress * totalSeg;
      const maxIdx = Math.floor(exactIdx);
      const frac = exactIdx - maxIdx;

      const coords = [];
      for (let i = 0; i <= maxIdx; i++) {
        const wobble = Math.sin(tSec * 1.8 + i * 0.7 + cIdx) * 0.25;
        const x = padL + (i / totalSeg) * plotW;
        const y = toY(pts[i] + wobble);
        coords.push([x, y]);
      }
      if (maxIdx < totalSeg) {
        const v0 = pts[maxIdx];
        const v1 = pts[maxIdx + 1];
        const v = v0 + (v1 - v0) * frac;
        const x = padL + ((maxIdx + frac) / totalSeg) * plotW;
        coords.push([x, toY(v)]);
      }

      if (coords.length < 2) return;

      // Glow pass
      ctx.save();
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 4.5;
      ctx.globalAlpha = 0.22;
      ctx.beginPath();
      ctx.moveTo(coords[0][0], coords[0][1]);
      for (let i = 1; i < coords.length; i++) {
        const prev = coords[i - 1];
        const curr = coords[i];
        const mx = (prev[0] + curr[0]) / 2;
        ctx.quadraticCurveTo(prev[0], prev[1], mx, (prev[1] + curr[1]) / 2);
      }
      ctx.lineTo(coords[coords.length - 1][0], coords[coords.length - 1][1]);
      ctx.stroke();
      ctx.restore();

      // Core crisp line
      ctx.strokeStyle = curve.color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(coords[0][0], coords[0][1]);
      for (let i = 1; i < coords.length; i++) {
        const prev = coords[i - 1];
        const curr = coords[i];
        const mx = (prev[0] + curr[0]) / 2;
        ctx.quadraticCurveTo(prev[0], prev[1], mx, (prev[1] + curr[1]) / 2);
      }
      ctx.lineTo(coords[coords.length - 1][0], coords[coords.length - 1][1]);
      ctx.stroke();

      // Tip dot
      const last = coords[coords.length - 1];
      ctx.fillStyle = curve.color;
      ctx.beginPath();
      ctx.arc(last[0], last[1], 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function renderTrace(spec, tSec) {
    const visible = spec.disciplineTrace.filter((item) => item.t <= tSec + 0.6);
    const slice = visible.slice(-7);
    const sig = slice.map((x) => x.ts).join("|");
    if (sig === state.lastDomSignature) return;
    state.lastDomSignature = sig;

    els.traceBody.innerHTML = slice
      .map((item, i) => {
        const isNewest = i === slice.length - 1;
        return `
        <div class="trace-line ${isNewest ? "is-newest" : ""}">
          <span class="trace-ts">${escapeHtml(item.ts)}</span>
          <span class="trace-badge ${escapeHtml(item.tag)}">${escapeHtml(item.tag)}</span>
          <span class="trace-msg">${escapeHtml(item.msg)}</span>
        </div>`;
      })
      .join("");
  }

  function renderCenterOverlays(spec, tSec, activePhase) {
    // Highlight left checks
    const activeSet = new Set(
      state.lockedCheckIdx !== null ? [state.lockedCheckIdx] : activePhase.activeChecks
    );
    els.checksList.querySelectorAll(".check-card").forEach((card) => {
      const idx = Number(card.getAttribute("data-check-idx"));
      const isAct = activeSet.has(idx);
      card.classList.toggle("is-active", isAct);
      const st = document.getElementById(`chk-status-${idx}`);
      if (st) {
        st.textContent = isAct ? "ACTIVE" : spec.sixChecks[idx].status;
      }
    });

    // Core overlay labels
    els.corePhasePill.textContent = activePhase.label;

    // Verdict Focus Card (either locked target or timeline rotation)
    let focusData = spec.verdictFocusTimeline[0];
    if (state.lockedVerdictIdx !== null) {
      const reg = spec.verdictRegisters[state.lockedVerdictIdx];
      focusData = {
        code: `#${reg.code}`,
        name: reg.name,
        score: reg.score,
        verdict: reg.verdict,
        tone: reg.tone,
        reason: reg.reason
      };
    } else {
      for (const vf of spec.verdictFocusTimeline) {
        if (tSec >= vf.startSec && tSec <= vf.endSec) {
          focusData = vf;
          break;
        }
      }
    }

    els.coreScore.textContent = `${focusData.code} · ${focusData.score}`;
    els.coreBottomPill.textContent =
      state.lockedCheckIdx !== null
        ? `LOCKED GATE: ${spec.sixChecks[state.lockedCheckIdx].name}`
        : "240+ RISK BEAMS · REAL-TIME CONVERGENCE";

    els.verdictFocus.className = `verdict-focus-card tone-${focusData.tone}`;
    els.verdictFocus.innerHTML = `
      <div class="vf-head">
        <span class="vf-kicker">ACTIVE REGISTER · SIMULATED</span>
        <span class="vf-badge ${focusData.tone}">${escapeHtml(focusData.verdict)}</span>
      </div>
      <div class="vf-main">
        <div class="vf-stock">
          <span class="vf-code">${escapeHtml(focusData.code)}</span>
          <span class="vf-name">${escapeHtml(focusData.name)}</span>
        </div>
        <div class="vf-score ${focusData.tone}">${focusData.score}</div>
      </div>
      <div class="vf-reason">${escapeHtml(focusData.reason)}</div>
    `;

    // Highlight matching verdict row
    const focusCodePlain = focusData.code.replace(/^#/, "");
    els.verdictList.querySelectorAll(".verdict-row").forEach((row) => {
      const idx = Number(row.getAttribute("data-verdict-idx"));
      const reg = spec.verdictRegisters[idx];
      const selected =
        state.lockedVerdictIdx !== null ? state.lockedVerdictIdx === idx : reg.code === focusCodePlain;
      row.classList.toggle("is-selected", selected);
    });

    return { activeSet, focusCodePlain };
  }

  function renderStarburstCanvas(spec, tSec, activeSet, focusCodePlain) {
    const canvas = els.starburstCanvas;
    if (!canvas) return;
    const cssW = canvas.clientWidth || 1028;
    const cssH = canvas.clientHeight || 960;
    const dpr = 2;
    if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
      canvas.width = cssW * dpr;
      canvas.height = cssH * dpr;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const coreX = cssW * 0.49;
    const coreY = cssH * 0.50;

    // Anchor positions inside center-stage (274px left col, 296px right col, 12px pad)
    const leftX = 286;
    const checkStartY = 66;
    const checkEndY = cssH - 42;
    const checkStep = (checkEndY - checkStartY) / 5;
    const leftAnchors = spec.sixChecks.map((_, i) => [leftX, checkStartY + i * checkStep]);

    const rightX = cssW - 308;
    const rightAnchors = [[rightX, 118]]; // focus card
    const rowTop = 248;
    const rowBottom = cssH - 36;
    const rowStep = (rowBottom - rowTop) / (spec.verdictRegisters.length - 1);
    spec.verdictRegisters.forEach((_, i) => {
      rightAnchors.push([rightX, rowTop + i * rowStep]);
    });

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Draw 252 incoming cubic bezier beams
    for (let i = 0; i < state.beams.length; i++) {
      const b = state.beams[i];
      if (b.kind === "in") {
        const isActive = activeSet.has(b.checkIdx);
        const [sx, sy] = leftAnchors[b.checkIdx];
        const yOff = b.spread * 68;
        const cp1x = sx + 108;
        const cp1y = sy + yOff * 0.7 + b.jitterA * 0.4;
        const cp2x = coreX - 96;
        const cp2y = coreY + b.jitterB * 0.65;

        ctx.strokeStyle = isActive ? "rgba(56, 189, 248, 0.55)" : "rgba(59, 130, 246, 0.22)";
        ctx.lineWidth = isActive ? 1.45 : 0.85;
        ctx.globalAlpha = isActive ? 0.48 : b.alphaBase * 0.65;
        ctx.beginPath();
        ctx.moveTo(sx, sy + yOff * 0.32);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, coreX, coreY);
        ctx.stroke();

        // Traveling pulse packet along highlighted beams
        if (isActive && i % 5 === 0) {
          const u = (tSec * b.speed * 0.65 + b.phase) % 1;
          const inv = 1 - u;
          const px =
            inv * inv * inv * sx +
            3 * inv * inv * u * cp1x +
            3 * inv * u * u * cp2x +
            u * u * u * coreX;
          const py =
            inv * inv * inv * (sy + yOff * 0.32) +
            3 * inv * inv * u * cp1y +
            3 * inv * u * u * cp2y +
            u * u * u * coreY;
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = "#e0f2fe";
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const isFocus = b.verdictIdx === 0;
        const reg = b.verdictIdx > 0 ? spec.verdictRegisters[b.verdictIdx - 1] : null;
        const isSelected = isFocus || (reg && reg.code === focusCodePlain);
        const [ex, ey] = rightAnchors[b.verdictIdx];
        const yOff = b.spread * 26;
        const cp1x = coreX + 95;
        const cp1y = coreY + b.jitterA * 0.6;
        const cp2x = ex - 105;
        const cp2y = ey + yOff * 0.7;

        let strokeColor = "rgba(56, 189, 248, 0.25)";
        if (isFocus) strokeColor = "rgba(52, 211, 153, 0.58)";
        else if (reg && reg.tone === "blocked") strokeColor = "rgba(248, 113, 113, 0.32)";
        else if (reg && reg.tone === "watch") strokeColor = "rgba(251, 191, 36, 0.28)";
        else if (isSelected) strokeColor = "rgba(52, 211, 153, 0.48)";

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = isSelected ? 1.85 : 0.95;
        ctx.globalAlpha = isSelected ? 0.72 : 0.28;
        ctx.beginPath();
        ctx.moveTo(coreX, coreY);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, ex, ey + yOff * 0.3);
        ctx.stroke();

        if (isSelected && i % 2 === 0) {
          const u = (tSec * b.speed * 0.75 + b.phase) % 1;
          const inv = 1 - u;
          const px =
            inv * inv * inv * coreX +
            3 * inv * inv * u * cp1x +
            3 * inv * u * u * cp2x +
            u * u * u * ex;
          const py =
            inv * inv * inv * coreY +
            3 * inv * inv * u * cp1y +
            3 * inv * u * u * cp2y +
            u * u * u * (ey + yOff * 0.3);
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = isFocus ? "#a7f3d0" : "#bae6fd";
          ctx.beginPath();
          ctx.arc(px, py, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Starburst Radial Rays & Core Glow
    const pulse = 1 + Math.sin(tSec * 3.8) * 0.08;
    const coreGrad = ctx.createRadialGradient(coreX, coreY, 4, coreX, coreY, 185 * pulse);
    coreGrad.addColorStop(0, "rgba(224, 242, 254, 0.95)");
    coreGrad.addColorStop(0.18, "rgba(56, 189, 248, 0.68)");
    coreGrad.addColorStop(0.45, "rgba(37, 99, 235, 0.25)");
    coreGrad.addColorStop(1, "rgba(4, 7, 14, 0)");

    ctx.globalAlpha = 1;
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 185 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating 72 starburst spikes
    const spikeCount = 72;
    for (let s = 0; s < spikeCount; s++) {
      const ang = (s / spikeCount) * Math.PI * 2 + tSec * 0.22;
      const len = (s % 3 === 0 ? 150 : s % 2 === 0 ? 105 : 68) * pulse;
      ctx.strokeStyle = s % 4 === 0 ? "rgba(186, 230, 253, 0.55)" : "rgba(56, 189, 248, 0.28)";
      ctx.lineWidth = s % 6 === 0 ? 1.6 : 0.9;
      ctx.beginPath();
      ctx.moveTo(coreX + Math.cos(ang) * 18, coreY + Math.sin(ang) * 18);
      ctx.lineTo(coreX + Math.cos(ang) * len, coreY + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Concentric HUD reticle rings
    [46, 86, 134].forEach((rad, rIdx) => {
      ctx.strokeStyle = rIdx === 1 ? "rgba(56, 189, 248, 0.52)" : "rgba(96, 165, 250, 0.28)";
      ctx.lineWidth = rIdx === 1 ? 1.5 : 1;
      if (rIdx === 2) ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(coreX, coreY, rad, tSec * (rIdx % 2 === 0 ? 0.35 : -0.25), tSec * (rIdx % 2 === 0 ? 0.35 : -0.25) + Math.PI * 1.65);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Outward radiating starburst particles
    state.particles.forEach((p) => {
      const prog = (tSec * p.speed + p.phase) % 1;
      const r = 14 + prog * p.radiusMax;
      const ang = p.angle + tSec * 0.14;
      const px = coreX + Math.cos(ang) * r;
      const py = coreY + Math.sin(ang) * r;
      const fade = (1 - prog) * (prog < 0.15 ? prog / 0.15 : 1);
      ctx.globalAlpha = fade * 0.85;
      ctx.fillStyle = p.hue;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
  }

  function renderTerminals(spec, tSec) {
    const cursorOn = Math.floor(tSec * 2.4) % 2 === 0;
    spec.terminals.forEach((term, idx) => {
      let seg = term.segments[0];
      for (const s of term.segments) {
        if (tSec >= s.startSec) seg = s;
      }
      const span = Math.max(0.5, seg.endSec - seg.startSec);
      const localProgress = clamp((tSec - seg.startSec) / Math.min(span * 0.55, 2.3), 0, 1);

      const totalChars = seg.lines.reduce((acc, ln) => acc + ln.length, 0);
      let remaining = Math.floor(totalChars * localProgress);

      const renderedLines = [];
      for (let i = 0; i < seg.lines.length; i++) {
        const line = seg.lines[i];
        if (remaining <= 0 && i > 0) break;
        const take = Math.min(line.length, Math.max(0, remaining));
        remaining -= take;
        const sliceText = line.slice(0, take);
        const cls = line.startsWith("$")
          ? "is-cmd"
          : line.includes("BLOCKED") || line.includes("警告")
          ? "is-alert"
          : line.includes("PASS") || line.includes("APPROVED") || line.includes("核准")
          ? "is-ok"
          : "";
        const isLastVisible = remaining === 0 || i === seg.lines.length - 1;
        renderedLines.push(
          `<div class="term-line ${cls}">${escapeHtml(sliceText)}${
            isLastVisible && cursorOn ? '<span class="term-cursor"></span>' : ""
          }</div>`
        );
      }

      const linesEl = document.getElementById(`term-lines-${idx}`);
      const statusEl = document.getElementById(`term-status-${idx}`);
      const progEl = document.getElementById(`term-prog-${idx}`);
      const stepLabelEl = document.getElementById(`term-step-label-${idx}`);

      if (linesEl) linesEl.innerHTML = renderedLines.join("");
      if (statusEl) statusEl.textContent = seg.status;
      const pct = Math.round(clamp((tSec / spec.meta.durationSec) * 100, 0, 100));
      if (progEl) progEl.style.width = `${pct}%`;
      if (stepLabelEl) stepLabelEl.textContent = `SYNC ${pct}%`;
    });
  }

  function renderAt(tSec) {
    if (!state.spec) return;
    const dur = state.spec.meta.durationSec || 25;
    state.tSec = clamp(tSec, 0, dur);

    const activePhase = getActivePhase(state.spec, state.tSec);
    renderKpisAndTicker(state.spec, state.tSec);
    renderScanner(state.spec, state.tSec);
    renderEquityCanvas(state.spec, state.tSec);
    renderTrace(state.spec, state.tSec);
    const { activeSet, focusCodePlain } = renderCenterOverlays(state.spec, state.tSec, activePhase);
    renderStarburstCanvas(state.spec, state.tSec, activeSet, focusCodePlain);
    renderTerminals(state.spec, state.tSec);
    updateControlsUi();
  }

  function loop(ts) {
    if (state.playing && state.spec) {
      if (state.lastRafTs !== null) {
        const dt = Math.min(0.1, (ts - state.lastRafTs) / 1000) * state.speed;
        let nextT = state.tSec + dt;
        if (nextT >= state.spec.meta.durationSec) {
          nextT = 0;
        }
        renderAt(nextT);
      }
      state.lastRafTs = ts;
    } else {
      state.lastRafTs = null;
    }
    window.requestAnimationFrame(loop);
  }

  window.__HUD_RENDER_AT = function (tSec) {
    state.playing = false;
    renderAt(Number(tSec) || 0);
  };

  window.__HUD_GET_SPEC = function () {
    return state.spec;
  };

  window.addEventListener("resize", () => {
    resizeStageScale();
    if (state.spec) renderAt(state.tSec);
  });

  fetch(specUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Failed to load spec: ${r.status}`);
      return r.json();
    })
    .then((spec) => {
      state.spec = spec;
      initBeamsAndParticles(spec);
      buildStaticDom(spec);
      resizeStageScale();
      renderAt(0);
      if (!isRecordMode) {
        window.requestAnimationFrame(loop);
      }
    })
    .catch((err) => {
      console.error(err);
    });
})();
