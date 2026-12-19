window.GSAT_SVG_MAPS = {
  typeToCls: { G: 'def', V: 'axm', P: 'thm', S: 'lem', W: 'cor' },
  buildSvg: function (cfg) {
    var clsMap = this.typeToCls;
    var nodeMap = {};
    cfg.nodes.forEach(function (n) { nodeMap[n.id] = n; });
    var nw = 148, nh = 50;
    var edgesHtml = cfg.edges.map(function (e) {
      var a = nodeMap[e[0]], b = nodeMap[e[1]];
      if (!a || !b) return '';
      var x1 = a.x, y1 = a.y + nh / 2;
      var x2 = b.x, y2 = b.y - nh / 2 - 2;
      if (Math.abs(a.y - b.y) < 12) {
        x1 = a.x + (b.x > a.x ? nw / 2 : -nw / 2);
        y1 = a.y;
        x2 = b.x + (b.x > a.x ? -nw / 2 - 2 : nw / 2 + 2);
        y2 = b.y;
        return '<path class="edge" d="M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 + '" marker-end="url(#' + cfg.arrId + ')"/>';
      }
      var my = Math.round((y1 + y2) / 2);
      return '<path class="edge" d="M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + my + ' ' + x2 + ' ' + my + ' ' + x2 + ' ' + y2 + '" marker-end="url(#' + cfg.arrId + ')"/>';
    }).join('');

    var nodesHtml = cfg.nodes.map(function (n) {
      var cls = clsMap[n.id.charAt(0)] || 'def';
      var rx = Math.round(n.x - nw / 2);
      var ry = Math.round(n.y - nh / 2);
      return '<a href="#item-' + n.id + '" class="' + cls + '" data-jump="' + n.id + '">'
        + '<title>' + n.id + ' ' + n.label + '</title>'
        + '<rect x="' + rx + '" y="' + ry + '" width="' + nw + '" height="' + nh + '" rx="10"/>'
        + '<text class="code" x="' + n.x + '" y="' + (n.y - 5) + '" text-anchor="middle">' + n.id + '</text>'
        + '<text class="label" x="' + n.x + '" y="' + (n.y + 14) + '" text-anchor="middle">' + n.label + '</text>'
        + '</a>';
    }).join('');

    return '<div class="map-shell">'
      + '<div class="map-hint" aria-hidden="true">← 左右滑動看完整心智圖 →</div>'
      + '<div class="map-frame"><div class="mapwrap" tabindex="0">'
      + '<svg class="map" viewBox="0 0 ' + cfg.w + ' ' + cfg.h + '" role="img" aria-label="' + cfg.aria + '">'
      + '<defs><marker id="' + cfg.arrId + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="arrow" d="M0 0L10 5L0 10z"/></marker></defs>'
      + edgesHtml + nodesHtml
      + '</svg></div></div></div>';
  },
  g1: {
    w: 960, h: 430, arrId: 'arr-g1', aria: '高一打底 14 條關聯心智圖',
    nodes: [
      { id: 'G1', x: 160, y: 42, label: '五大基本句型' },
      { id: 'V1', x: 460, y: 42, label: '動詞固定搭配' },
      { id: 'V4', x: 650, y: 42, label: '可數不可數陷阱' },
      { id: 'S2', x: 850, y: 42, label: '詞性後綴秒判' },
      { id: 'G2', x: 100, y: 152, label: '主詞動詞一致' },
      { id: 'G3', x: 270, y: 152, label: '時態與時間軸' },
      { id: 'G4', x: 440, y: 152, label: '名詞子句' },
      { id: 'G5', x: 610, y: 152, label: '形容詞子句' },
      { id: 'V2', x: 780, y: 152, label: '介系詞 to+V-ing' },
      { id: 'V3', x: 100, y: 268, label: '情緒分詞三態' },
      { id: 'G6', x: 270, y: 268, label: '副詞子句/介系詞' },
      { id: 'S3', x: 460, y: 268, label: '標點與插入語' },
      { id: 'S1', x: 650, y: 268, label: '轉折因果訊號' },
      { id: 'W1', x: 370, y: 382, label: '單句中譯英骨架' }
    ],
    edges: [
      ['G1', 'G2'], ['G1', 'G3'], ['G1', 'G4'], ['G1', 'G5'], ['G1', 'V3'], ['G1', 'S3'],
      ['V1', 'V2'], ['V4', 'G2'], ['G3', 'G6'], ['G6', 'S1'],
      ['G3', 'W1'], ['G6', 'W1'], ['V1', 'W1'], ['V3', 'W1'], ['V4', 'W1']
    ]
  },
  g2: {
    w: 980, h: 430, arrId: 'arr-g2', aria: '高二進階 15 條關聯心智圖',
    nodes: [
      { id: 'G7', x: 95, y: 42, label: '分詞構句' },
      { id: 'G8', x: 255, y: 42, label: '關代簡化/with' },
      { id: 'G9', x: 415, y: 42, label: '假設與倒裝' },
      { id: 'G10', x: 575, y: 42, label: '否定/Only 倒裝' },
      { id: 'G11', x: 735, y: 42, label: '分裂句/so...that' },
      { id: 'G12', x: 895, y: 42, label: '使役感官被動' },
      { id: 'G13', x: 110, y: 170, label: '比較級/越…越' },
      { id: 'V5', x: 280, y: 170, label: '字根字首拆字' },
      { id: 'V6', x: 450, y: 170, label: '熟詞僻義破題' },
      { id: 'V7', x: 620, y: 170, label: '易混形似字' },
      { id: 'S4', x: 790, y: 170, label: '代名詞回指' },
      { id: 'S5', x: 900, y: 292, label: '長難句括號法' },
      { id: 'P1', x: 240, y: 360, label: '克漏字三步驟' },
      { id: 'P2', x: 510, y: 360, label: '文意選填分堆' },
      { id: 'P3', x: 760, y: 360, label: '篇章結構鎖鏈' }
    ],
    edges: [
      ['G7', 'P1'], ['G8', 'P1'], ['G9', 'P1'], ['G10', 'P1'], ['G12', 'P1'], ['G13', 'P1'],
      ['V6', 'P1'], ['V7', 'P1'], ['V6', 'P2'], ['V7', 'P2'], ['S4', 'P3'], ['G8', 'S5']
    ]
  },
  g3: {
    w: 960, h: 430, arrId: 'arr-g3', aria: '高三實戰輸出 13 條關聯心智圖',
    nodes: [
      { id: 'G14', x: 110, y: 42, label: '多層長難句拆解' },
      { id: 'G15', x: 290, y: 42, label: '平行與省略結構' },
      { id: 'V8', x: 490, y: 42, label: 'AI與科技倫理詞' },
      { id: 'V9', x: 680, y: 42, label: '氣候永續詞群' },
      { id: 'V10', x: 865, y: 42, label: '高齡心理文化詞' },
      { id: 'P4', x: 240, y: 176, label: '閱讀定位同義字' },
      { id: 'P5', x: 440, y: 176, label: '主旨與合理推論' },
      { id: 'W2', x: 710, y: 176, label: '中譯英零扣分' },
      { id: 'P6', x: 240, y: 300, label: '作者態度判別' },
      { id: 'P7', x: 440, y: 382, label: '混合題四步 SOP' },
      { id: 'W3', x: 640, y: 300, label: '兩段式作文骨架' },
      { id: 'W4', x: 830, y: 300, label: '作文句型升級' },
      { id: 'W5', x: 750, y: 388, label: '四大題型破題庫' }
    ],
    edges: [
      ['G14', 'P4'], ['G15', 'P4'], ['V8', 'P4'], ['V9', 'P4'], ['V10', 'P4'],
      ['P4', 'P5'], ['P5', 'P6'], ['P4', 'P7'], ['P6', 'P7'], ['V8', 'P7'], ['V9', 'P7'],
      ['G15', 'W2'], ['V9', 'W2'], ['W2', 'W3'], ['V8', 'W3'], ['V10', 'W3'],
      ['G14', 'W4'], ['W3', 'W4'], ['W3', 'W5'], ['W4', 'W5']
    ]
  }
};
