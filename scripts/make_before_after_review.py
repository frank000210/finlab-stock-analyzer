"""Generate a standalone, eye-friendly 16:9 Before & After visual review HTML page."""

from __future__ import annotations

import argparse
import base64
import html
import mimetypes
import os
import sys
from datetime import datetime
from pathlib import Path

DEFAULT_DASHBOARD_URL = "https://dashboard.43-133-44-216.sslip.io/sprint"

HTML_TEMPLATE = """<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>__PAGE_TITLE__ — 改前 vs 改後視覺驗收</title>
<style>
  :root {
    --bg-paper: #F7F5EE;
    --bg-card: #FFFFFF;
    --bg-bar: #1E293B;
    --bg-subtle: #EFECE3;
    --ink: #1A202C;
    --ink-muted: #475569;
    --border: #D6D3C9;
    --before: #B45309;
    --before-bg: #FEF3C7;
    --after: #166534;
    --after-bg: #DCFCE7;
    --accent: #0F766E;
    --accent-hover: #115E59;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: var(--bg-paper);
    color: var(--ink);
    font-family: "Noto Sans TC", "Microsoft JhengHei", "PingFang TC", system-ui, -apple-system, sans-serif;
    font-size: 16px;
    line-height: 1.55;
    overflow-x: hidden;
  }
  .topbar {
    background: var(--bg-bar);
    color: #F8FAFC;
    padding: 16px 28px;
    border-bottom: 3px solid #0F766E;
  }
  .topbar-inner {
    max-width: 1560px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .title-block h1 {
    margin: 0 0 4px 0;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.01em;
    color: #FFFFFF;
  }
  .meta-line {
    font-size: 14px;
    color: #CBD5E1;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }
  .btn-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 18px;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 700;
    text-decoration: none;
    cursor: pointer;
    border: 2px solid transparent;
    transition: background-color 0.15s ease;
  }
  .btn-primary {
    background: #0F766E;
    color: #FFFFFF;
  }
  .btn-primary:hover { background: #115E59; }
  .btn-secondary {
    background: #F8FAFC;
    color: #0F172A;
    border-color: #CBD5E1;
  }
  .btn-secondary:hover { background: #E2E8F0; }
  .btn-disabled {
    opacity: 0.45;
    pointer-events: none;
  }
  .container {
    max-width: 1560px;
    margin: 0 auto;
    padding: 20px 28px 36px;
  }
  .summary-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-left: 5px solid var(--accent);
    border-radius: 10px;
    padding: 14px 20px;
    margin-bottom: 18px;
    font-size: 15.5px;
    color: var(--ink);
  }
  .summary-label {
    font-weight: 700;
    color: var(--accent);
    margin-right: 8px;
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 12px 18px;
    margin-bottom: 18px;
  }
  .toggle-group {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: var(--bg-subtle);
    padding: 4px;
    border-radius: 8px;
    border: 1px solid var(--border);
  }
  .toggle-btn {
    border: none;
    background: transparent;
    color: var(--ink);
    padding: 8px 16px;
    border-radius: 6px;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
    font-family: inherit;
  }
  .toggle-btn.active {
    background: var(--bg-bar);
    color: #FFFFFF;
  }
  .toggle-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
  .legend-note {
    font-size: 14.5px;
    color: var(--ink-muted);
    display: flex;
    flex-wrap: wrap;
    gap: 14px;
    align-items: center;
  }
  .pill {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 13.5px;
    font-weight: 700;
  }
  .pill-before { background: var(--before-bg); color: var(--before); border: 1px solid #F59E0B; }
  .pill-after { background: var(--after-bg); color: var(--after); border: 1px solid #22C55E; }

  /* Side-by-side grid */
  .side-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }
  .shot-card {
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .shot-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    border-bottom: 1px solid var(--border);
    background: #FAF8F3;
  }
  .shot-head h2 {
    margin: 0;
    font-size: 17px;
    font-weight: 700;
  }
  .shot-frame {
    padding: 14px;
    background: #EAE6DA;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    min-height: 360px;
  }
  .shot-frame img {
    max-width: 100%;
    height: auto;
    display: block;
    border: 1px solid #CBD5E1;
    border-radius: 6px;
    background: #FFFFFF;
    cursor: zoom-in;
  }
  .shot-frame.mobile-frame img {
    max-width: 410px;
  }

  /* Slider compare mode */
  .slider-panel {
    display: none;
    background: var(--bg-card);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 18px;
  }
  .slider-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 14px;
  }
  .slider-range-wrap {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1 1 320px;
  }
  .slider-range-wrap input[type="range"] {
    flex: 1;
    height: 8px;
    accent-color: var(--accent);
    cursor: pointer;
  }
  .quick-jumps {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .jump-btn {
    border: 1px solid var(--border);
    background: var(--bg-subtle);
    color: var(--ink);
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    font-family: inherit;
  }
  .jump-btn:hover { background: #E2DFD3; }
  .compare-stage-wrap {
    display: flex;
    justify-content: center;
    background: #EAE6DA;
    border-radius: 8px;
    padding: 16px;
    border: 1px solid var(--border);
  }
  .compare-stage {
    position: relative;
    width: 100%;
    max-width: 1440px;
    overflow: hidden;
    border-radius: 6px;
    border: 1px solid #94A3B8;
    background: #FFFFFF;
    user-select: none;
  }
  .compare-stage.mobile-stage {
    max-width: 420px;
  }
  .compare-stage img.base-after {
    display: block;
    width: 100%;
    height: auto;
  }
  .compare-overlay-before {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    width: 50%;
    overflow: hidden;
    border-right: 3px solid #0F766E;
  }
  .compare-overlay-before img {
    display: block;
    height: 100%;
    width: auto;
    max-width: none;
  }
  .divider-handle {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: #0F766E;
    color: #FFFFFF;
    border: 2px solid #FFFFFF;
    font-weight: 700;
    font-size: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: ew-resize;
    pointer-events: auto;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.35);
  }
  .stage-badge {
    position: absolute;
    top: 12px;
    z-index: 4;
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 13.5px;
    font-weight: 700;
    pointer-events: none;
  }
  .stage-badge.left { left: 12px; background: var(--before-bg); color: var(--before); border: 1px solid #F59E0B; }
  .stage-badge.right { right: 12px; background: var(--after-bg); color: var(--after); border: 1px solid #22C55E; }

  /* Lightbox modal */
  .lightbox {
    display: none;
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.88);
    z-index: 999;
    padding: 24px;
    overflow: auto;
    align-items: center;
    justify-content: center;
  }
  .lightbox.open { display: flex; }
  .lightbox img {
    max-width: 96vw;
    max-height: 92vh;
    border-radius: 6px;
    border: 2px solid #FFFFFF;
    background: #FFFFFF;
  }
  .lightbox-close {
    position: fixed;
    top: 16px;
    right: 22px;
    background: #FFFFFF;
    color: #0F172A;
    border: none;
    border-radius: 8px;
    padding: 8px 16px;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
  }

  @media (max-width: 960px) {
    .topbar { padding: 14px 16px; }
    .container { padding: 16px; }
    .side-grid { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div class="title-block">
      <h1>__PAGE_TITLE__</h1>
      <div class="meta-line">產出時間：__GENERATED_AT__ ｜ 視覺驗收模式（改前 Before vs 改後 After）</div>
    </div>
    <div class="actions">
      __LIVE_URL_BTN__
      <a class="btn-link btn-secondary" href="__DASHBOARD_URL__" target="_blank" rel="noopener">前往 Scrum 看板審核</a>
    </div>
  </div>
</header>

<main class="container">
  __SUMMARY_BLOCK__

  <section class="toolbar" aria-label="對比檢視控制列">
    <div class="toggle-group" role="group" aria-label="對比模式切換">
      <button type="button" class="toggle-btn active" id="btnModeSide" data-mode="side">並排對比</button>
      <button type="button" class="toggle-btn" id="btnModeSlider" data-mode="slider">滑桿疊圖</button>
    </div>

    <div class="toggle-group" role="group" aria-label="裝置尺寸切換">
      <button type="button" class="toggle-btn active" id="btnDevDesktop" data-device="desktop">桌機版</button>
      <button type="button" class="toggle-btn" id="btnDevMobile" data-device="mobile" __MOBILE_DISABLED_ATTR__>手機版__MOBILE_STATUS_LABEL__</button>
    </div>

    <div class="legend-note">
      <span class="pill pill-before">左／上：改前 Before</span>
      <span class="pill pill-after">右／底：改後 After</span>
      <span>點擊圖片可放大檢視</span>
    </div>
  </section>

  <section id="sidePanel" class="side-grid">
    <article class="shot-card">
      <div class="shot-head">
        <h2>改前（Before）</h2>
        <span class="pill pill-before" id="sideBeforeTag">桌機版</span>
      </div>
      <div class="shot-frame" id="sideBeforeFrame">
        <img id="sideBeforeImg" src="" alt="改前截圖">
      </div>
    </article>

    <article class="shot-card">
      <div class="shot-head">
        <h2>改後（After）</h2>
        <span class="pill pill-after" id="sideAfterTag">桌機版</span>
      </div>
      <div class="shot-frame" id="sideAfterFrame">
        <img id="sideAfterImg" src="" alt="改後截圖">
      </div>
    </article>
  </section>

  <section id="sliderPanel" class="slider-panel" aria-label="滑桿疊圖對比">
    <div class="slider-controls">
      <div class="slider-range-wrap">
        <label for="splitSlider"><strong>改前顯示比例：</strong><span id="splitPct">50%</span></label>
        <input id="splitSlider" type="range" min="0" max="100" value="50">
      </div>
      <div class="quick-jumps">
        <button type="button" class="jump-btn" data-jump="0">0% 全看改後</button>
        <button type="button" class="jump-btn" data-jump="50">50% 對半</button>
        <button type="button" class="jump-btn" data-jump="100">100% 全看改前</button>
      </div>
    </div>

    <div class="compare-stage-wrap">
      <div class="compare-stage" id="compareStage">
        <span class="stage-badge left">改前 Before</span>
        <span class="stage-badge right">改後 After</span>
        <img class="base-after" id="sliderAfterImg" src="" alt="改後疊圖底層">
        <div class="compare-overlay-before" id="sliderBeforeClip">
          <img id="sliderBeforeImg" src="" alt="改前疊圖上層">
        </div>
        <div class="divider-handle" id="dividerHandle" title="左右拖曳切換比例">&harr;</div>
      </div>
    </div>
  </section>
</main>

<div class="lightbox" id="lightbox" role="dialog" aria-modal="true" aria-label="放大圖片">
  <button type="button" class="lightbox-close" id="lightboxClose">關閉 (ESC)</button>
  <img id="lightboxImg" src="" alt="放大預覽">
</div>

<script>
(function () {
  var SHOTS = __SHOTS_JSON__;
  var currentMode = "side";
  var currentDevice = "desktop";
  var currentPct = 50;

  var btnModeSide = document.getElementById("btnModeSide");
  var btnModeSlider = document.getElementById("btnModeSlider");
  var btnDevDesktop = document.getElementById("btnDevDesktop");
  var btnDevMobile = document.getElementById("btnDevMobile");

  var sidePanel = document.getElementById("sidePanel");
  var sliderPanel = document.getElementById("sliderPanel");
  var sideBeforeImg = document.getElementById("sideBeforeImg");
  var sideAfterImg = document.getElementById("sideAfterImg");
  var sideBeforeFrame = document.getElementById("sideBeforeFrame");
  var sideAfterFrame = document.getElementById("sideAfterFrame");
  var sideBeforeTag = document.getElementById("sideBeforeTag");
  var sideAfterTag = document.getElementById("sideAfterTag");

  var compareStage = document.getElementById("compareStage");
  var sliderAfterImg = document.getElementById("sliderAfterImg");
  var sliderBeforeImg = document.getElementById("sliderBeforeImg");
  var sliderBeforeClip = document.getElementById("sliderBeforeClip");
  var dividerHandle = document.getElementById("dividerHandle");
  var splitSlider = document.getElementById("splitSlider");
  var splitPct = document.getElementById("splitPct");

  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightboxImg");
  var lightboxClose = document.getElementById("lightboxClose");

  function syncOverlayWidth() {
    var w = sliderAfterImg.clientWidth;
    if (w > 0) {
      sliderBeforeImg.style.width = w + "px";
      sliderBeforeImg.style.height = "auto";
    }
  }

  function applySplit(pct) {
    currentPct = Math.max(0, Math.min(100, Number(pct)));
    splitSlider.value = String(currentPct);
    splitPct.textContent = currentPct + "%";
    sliderBeforeClip.style.width = currentPct + "%";
    dividerHandle.style.left = currentPct + "%";
  }

  function render() {
    var pair = SHOTS[currentDevice] || SHOTS.desktop;
    var label = currentDevice === "mobile" ? "手機版" : "桌機版";

    sideBeforeImg.src = pair.before;
    sideAfterImg.src = pair.after;
    sideBeforeTag.textContent = label;
    sideAfterTag.textContent = label;
    sideBeforeFrame.classList.toggle("mobile-frame", currentDevice === "mobile");
    sideAfterFrame.classList.toggle("mobile-frame", currentDevice === "mobile");

    sliderAfterImg.src = pair.after;
    sliderBeforeImg.src = pair.before;
    compareStage.classList.toggle("mobile-stage", currentDevice === "mobile");

    sidePanel.style.display = currentMode === "side" ? "grid" : "none";
    sliderPanel.style.display = currentMode === "slider" ? "block" : "none";

    btnModeSide.classList.toggle("active", currentMode === "side");
    btnModeSlider.classList.toggle("active", currentMode === "slider");
    btnDevDesktop.classList.toggle("active", currentDevice === "desktop");
    btnDevMobile.classList.toggle("active", currentDevice === "mobile");

    requestAnimationFrame(syncOverlayWidth);
  }

  btnModeSide.addEventListener("click", function () {
    currentMode = "side";
    render();
  });

  btnModeSlider.addEventListener("click", function () {
    currentMode = "slider";
    render();
    applySplit(currentPct);
  });

  btnDevDesktop.addEventListener("click", function () {
    currentDevice = "desktop";
    render();
  });

  btnDevMobile.addEventListener("click", function () {
    if (btnDevMobile.disabled) return;
    currentDevice = "mobile";
    render();
  });

  splitSlider.addEventListener("input", function (e) {
    applySplit(e.target.value);
  });

  document.querySelectorAll(".jump-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applySplit(btn.getAttribute("data-jump"));
    });
  });

  sliderAfterImg.addEventListener("load", syncOverlayWidth);
  window.addEventListener("resize", syncOverlayWidth);

  var dragging = false;
  function updateFromPointer(clientX) {
    var rect = compareStage.getBoundingClientRect();
    if (!rect.width) return;
    var pct = Math.round(((clientX - rect.left) / rect.width) * 100);
    applySplit(pct);
  }
  dividerHandle.addEventListener("pointerdown", function (e) {
    dragging = true;
    dividerHandle.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX);
  });
  dividerHandle.addEventListener("pointermove", function (e) {
    if (dragging) updateFromPointer(e.clientX);
  });
  dividerHandle.addEventListener("pointerup", function () { dragging = false; });
  dividerHandle.addEventListener("pointercancel", function () { dragging = false; });

  [sideBeforeImg, sideAfterImg].forEach(function (img) {
    img.addEventListener("click", function () {
      lightboxImg.src = img.src;
      lightbox.classList.add("open");
    });
  });
  lightboxClose.addEventListener("click", function () { lightbox.classList.remove("open"); });
  lightbox.addEventListener("click", function (e) {
    if (e.target === lightbox) lightbox.classList.remove("open");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") lightbox.classList.remove("open");
  });

  render();
  applySplit(50);
})();
</script>
</body>
</html>
"""


def _resolve_image_src(path_str: str, out_dir: Path, embed: bool) -> str:
    """Return a base64 data URI when embed=True, else a relative/file path."""
    path = Path(path_str).expanduser().resolve()
    if not path.is_file():
        raise FileNotFoundError(f"找不到圖片檔案：{path}")
    if not embed:
        try:
            return os.path.relpath(path, start=out_dir).replace("\\", "/")
        except ValueError:
            return path.as_uri()
    mime, _ = mimetypes.guess_type(str(path))
    if not mime or not mime.startswith("image/"):
        mime = "image/png"
    encoded = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{encoded}"


def build_review_html(
    *,
    title: str,
    before_desktop: str,
    after_desktop: str,
    before_mobile: str = "",
    after_mobile: str = "",
    url: str = "",
    summary: str = "",
    dashboard_url: str = DEFAULT_DASHBOARD_URL,
    out_path: Path,
    embed: bool = True,
) -> str:
    """Build complete standalone Before & After HTML content."""
    import json

    out_dir = out_path.parent.resolve()
    shots: dict[str, dict[str, str]] = {
        "desktop": {
            "before": _resolve_image_src(before_desktop, out_dir, embed),
            "after": _resolve_image_src(after_desktop, out_dir, embed),
        }
    }
    has_mobile = bool(before_mobile and after_mobile)
    if (before_mobile and not after_mobile) or (after_mobile and not before_mobile):
        raise ValueError("手機版截圖需同時提供 --before-mobile 與 --after-mobile")
    if has_mobile:
        shots["mobile"] = {
            "before": _resolve_image_src(before_mobile, out_dir, embed),
            "after": _resolve_image_src(after_mobile, out_dir, embed),
        }

    live_btn = ""
    if url.strip():
        safe_url = html.escape(url.strip(), quote=True)
        live_btn = f'<a class="btn-link btn-primary" href="{safe_url}" target="_blank" rel="noopener">開啟正式站</a>'

    summary_block = ""
    if summary.strip():
        safe_summary = html.escape(summary.strip()).replace("\n", "<br>")
        summary_block = (
            '<div class="summary-card">'
            '<span class="summary-label">本次改版重點：</span>'
            f"{safe_summary}"
            "</div>"
        )

    replacements = {
        "__PAGE_TITLE__": html.escape(title.strip()),
        "__GENERATED_AT__": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "__LIVE_URL_BTN__": live_btn,
        "__DASHBOARD_URL__": html.escape(dashboard_url.strip(), quote=True),
        "__SUMMARY_BLOCK__": summary_block,
        "__MOBILE_DISABLED_ATTR__": "" if has_mobile else "disabled",
        "__MOBILE_STATUS_LABEL__": "" if has_mobile else "（未提供）",
        "__SHOTS_JSON__": json.dumps(shots, ensure_ascii=False),
    }

    content = HTML_TEMPLATE
    for token, value in replacements.items():
        content = content.replace(token, value)
    return content


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="產出獨立、護眼 16:9 的改前 vs 改後視覺對比驗收 HTML 頁面"
    )
    parser.add_argument("--title", required=True, help="驗收頁面標題")
    parser.add_argument("--before-desktop", required=True, help="改前桌機版截圖路徑")
    parser.add_argument("--after-desktop", required=True, help="改後桌機版截圖路徑")
    parser.add_argument("--before-mobile", default="", help="選配：改前手機版截圖路徑")
    parser.add_argument("--after-mobile", default="", help="選配：改後手機版截圖路徑")
    parser.add_argument("--url", default="", help="選配：正式站預覽連結")
    parser.add_argument("--summary", default="", help="選配：一句話改版重點摘要")
    parser.add_argument("--dashboard-url", default=DEFAULT_DASHBOARD_URL, help="Scrum 看板審核連結")
    parser.add_argument("--out", default="before_after_review.html", help="輸出 HTML 檔案路徑")
    parser.add_argument(
        "--no-embed",
        action="store_true",
        help="不內嵌 base64 圖片，改用相對路徑（預設為內嵌以利單檔離線瀏覽）",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    args = parse_args(argv)
    out_path = Path(args.out).expanduser().resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    html_doc = build_review_html(
        title=args.title,
        before_desktop=args.before_desktop,
        after_desktop=args.after_desktop,
        before_mobile=args.before_mobile,
        after_mobile=args.after_mobile,
        url=args.url,
        summary=args.summary,
        dashboard_url=args.dashboard_url,
        out_path=out_path,
        embed=not args.no_embed,
    )
    out_path.write_text(html_doc, encoding="utf-8")
    print(f"[OK] 已產出改前/改後視覺驗收頁：{out_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
