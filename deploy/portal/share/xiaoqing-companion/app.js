(function () {
  var data = window.XIAOQING_DATA;
  if (!data) return;

  // 1. Hero 小晴即時影片舞台切換
  var stageVideo = document.getElementById("hero-stage-video");
  var stageCaption = document.getElementById("hero-stage-caption");
  var stagePills = document.getElementById("hero-stage-pills");
  if (stageVideo && stagePills) {
    data.stageClips.forEach(function (clip, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stage-pill" + (idx === 0 ? " is-active" : "");
      btn.textContent = clip.label;
      btn.setAttribute("data-clip", clip.id);
      btn.addEventListener("click", function () {
        stagePills.querySelectorAll(".stage-pill").forEach(function (b) {
          b.classList.remove("is-active");
        });
        btn.classList.add("is-active");
        stageVideo.src = clip.src;
        stageVideo.play().catch(function () {});
        if (stageCaption) stageCaption.textContent = "「" + clip.phrase + "」";
      });
      stagePills.appendChild(btn);
    });
  }

  // 2. 互動式端到端技術架構 5 節點
  var archFlow = document.getElementById("arch-flow");
  var archDetail = document.getElementById("arch-detail");
  function renderArchDetail(node) {
    if (!archDetail) return;
    archDetail.innerHTML =
      '<div class="arch-detail-head">' +
        '<h3>' + node.step + '：' + node.title + '</h3>' +
        '<span class="arch-file-pill">' + node.file + '</span>' +
      '</div>' +
      '<div class="arch-col"><h4>輸入與輸出</h4><p>' + node.io + '</p></div>' +
      '<div class="arch-col"><h4>核心運作機制</h4><p>' + node.mechanism + '</p></div>' +
      '<div class="arch-col"><h4>Windows 踩雷對策</h4><p>' + node.pitfall + '</p></div>';
  }
  if (archFlow && archDetail) {
    data.archNodes.forEach(function (node, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "arch-node" + (idx === 0 ? " is-active" : "");
      btn.setAttribute("data-node-id", node.id);
      btn.setAttribute("aria-pressed", idx === 0 ? "true" : "false");
      btn.innerHTML =
        '<span class="arch-step">' + node.step + '</span>' +
        '<span class="arch-title">' + node.title + '</span>' +
        '<span class="arch-sub">' + node.sub + '</span>';
      btn.addEventListener("click", function () {
        archFlow.querySelectorAll(".arch-node").forEach(function (n) {
          n.classList.remove("is-active");
          n.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("is-active");
        btn.setAttribute("aria-pressed", "true");
        renderArchDetail(node);
      });
      archFlow.appendChild(btn);
    });
    renderArchDetail(data.archNodes[0]);
  }

  // 3. 完整素材圖鑑（6 支影片 + 28 張圖片）與分類篩選
  var assetGrid = document.getElementById("asset-grid");
  var galleryCount = document.getElementById("gallery-count");
  var filterTabs = document.getElementById("filter-tabs");
  var catLabels = {
    videos: "預錄影片",
    avatar: "高解析人像",
    compact: "精簡側欄",
    lipsync: "33Hz 嘴形",
    other: "品牌圖示"
  };

  function openLightbox(src, title, caption) {
    var lb = document.getElementById("img-lightbox");
    var img = document.getElementById("lightbox-img");
    var t = document.getElementById("lightbox-title");
    var c = document.getElementById("lightbox-cap");
    if (!lb || !img) return;
    img.src = src;
    img.alt = title;
    if (t) t.textContent = title;
    if (c) c.textContent = caption;
    lb.hidden = false;
  }

  function renderAssets(filterCat) {
    if (!assetGrid) return;
    var items = data.assets.filter(function (item) {
      return filterCat === "all" || item.cat === filterCat;
    });
    if (galleryCount) {
      galleryCount.textContent = "目前顯示 " + items.length + " / " + data.assets.length + " 件素材";
    }
    assetGrid.innerHTML = "";
    items.forEach(function (item) {
      var card = document.createElement("article");
      card.className = "asset-card";
      var mediaEl = document.createElement("div");
      mediaEl.className = "asset-media";
      var badge = document.createElement("span");
      badge.className = "asset-badge";
      badge.textContent = catLabels[item.cat] || item.cat;

      if (item.type === "video") {
        var v = document.createElement("video");
        v.src = "media/" + item.rel;
        v.controls = true;
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.preload = "metadata";
        v.setAttribute("aria-label", item.name + " 預錄影片");
        mediaEl.appendChild(v);
      } else {
        var im = document.createElement("img");
        im.src = "media/" + item.rel;
        im.alt = item.name + "：" + item.usage;
        im.loading = "eager";
        im.addEventListener("click", function () {
          openLightbox("media/" + item.rel, item.name, item.dim + " · " + item.size + " · " + item.trigger + " — " + item.usage);
        });
        mediaEl.appendChild(im);
      }
      mediaEl.appendChild(badge);

      var info = document.createElement("div");
      info.className = "asset-info";
      info.innerHTML =
        '<div class="asset-name">' + item.name + '</div>' +
        '<div class="asset-meta">' + item.dim + ' · ' + item.size + ' · 觸發：' + item.trigger + '</div>' +
        '<p class="asset-usage">' + item.usage + '</p>';

      card.appendChild(mediaEl);
      card.appendChild(info);
      assetGrid.appendChild(card);
    });
  }

  if (filterTabs) {
    filterTabs.querySelectorAll(".filter-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        filterTabs.querySelectorAll(".filter-tab").forEach(function (t) {
          t.classList.remove("is-active");
        });
        tab.classList.add("is-active");
        renderAssets(tab.getAttribute("data-cat") || "all");
      });
    });
  }
  renderAssets("all");

  // 情境卡片與演進對照圖皆支援燈箱放大
  document.querySelectorAll(".scenario-media img, .evo-fig img").forEach(function (img) {
    img.addEventListener("click", function () {
      openLightbox(img.getAttribute("src"), img.getAttribute("alt") || "小晴素材預覽", img.getAttribute("alt") || "");
    });
  });

  // 左側可縮合課程大綱
  var courseShell = document.getElementById("course-shell");
  var tocToggle = document.getElementById("toc-toggle");
  if (courseShell && tocToggle) {
    tocToggle.addEventListener("click", function () {
      var collapsed = courseShell.classList.toggle("is-collapsed");
      tocToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
      tocToggle.textContent = collapsed ? "☰" : "收合";
    });
  }
  var tocLinks = Array.from(document.querySelectorAll(".toc-list a"));
  tocLinks.forEach(function (link) {
    link.addEventListener("click", function () {
      tocLinks.forEach(function (a) { a.classList.remove("is-active"); });
      link.classList.add("is-active");
    });
  });

  // 燈箱關閉
  var lb = document.getElementById("img-lightbox");
  var lbClose = document.getElementById("lightbox-close");
  if (lb && lbClose) {
    lbClose.addEventListener("click", function () { lb.hidden = true; });
    lb.addEventListener("click", function (e) {
      if (e.target === lb) lb.hidden = true;
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !lb.hidden) lb.hidden = true;
    });
  }

  // 4. 複製給 AI Client 的啟動指令
  var promptText = document.getElementById("ai-client-prompt");
  document.querySelectorAll("[data-copy-prompt]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = promptText ? promptText.textContent.trim() : "";
      if (!text) return;
      var done = function () {
        var orig = btn.textContent;
        btn.textContent = "✓ 已複製啟動指令";
        setTimeout(function () { btn.textContent = orig; }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(done);
      } else {
        done();
      }
    });
  });
})();
