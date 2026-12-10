window.GSAT_ZH_SVG_MAPS = {
  typeToCls: { C: 'def', V: 'axm', R: 'thm', S: 'lem', W: 'cor' },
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
    w: 980, h: 430, arrId: 'arr-zh-g1', aria: '高一古文脈絡與虛詞心智圖',
    nodes: [
      { id: 'C1', x: 95, y: 42, label: '燭之武退秦師' },
      { id: 'C2', x: 260, y: 42, label: '大同與小康' },
      { id: 'C3', x: 425, y: 42, label: '諫逐客書' },
      { id: 'C4', x: 590, y: 42, label: '鴻門宴' },
      { id: 'C5', x: 755, y: 42, label: '出師表' },
      { id: 'C6', x: 900, y: 42, label: '桃花源記' },
      { id: 'V1', x: 130, y: 168, label: '字音字形秒判' },
      { id: 'V2', x: 320, y: 168, label: '虛詞：之其以' },
      { id: 'V3', x: 510, y: 168, label: '虛詞：於而乃' },
      { id: 'V4', x: 700, y: 168, label: '古今異義偏義' },
      { id: 'S1', x: 875, y: 168, label: '高頻修辭辨析' },
      { id: 'S2', x: 240, y: 292, label: '判斷與被動句' },
      { id: 'S3', x: 490, y: 292, label: '倒裝句四型' },
      { id: 'R1', x: 740, y: 378, label: '文言斷句補主語' }
    ],
    edges: [
      ['C1', 'V2'], ['C3', 'S1'], ['C4', 'S2'], ['C5', 'V3'], ['C6', 'V4'],
      ['V2', 'S2'], ['V2', 'S3'], ['V3', 'S2'], ['V3', 'R1'], ['V4', 'R1'],
      ['S2', 'R1'], ['S3', 'R1'], ['C2', 'V2']
    ]
  },
  g2: {
    w: 980, h: 440, arrId: 'arr-zh-g2', aria: '高二修辭閱讀與文白對讀心智圖',
    nodes: [
      { id: 'C7', x: 95, y: 42, label: '師說' },
      { id: 'C8', x: 255, y: 42, label: '赤壁賦' },
      { id: 'C9', x: 415, y: 42, label: '虯髯客傳' },
      { id: 'C10', x: 575, y: 42, label: '項脊軒志' },
      { id: 'C11', x: 735, y: 42, label: '晚遊六橋待月' },
      { id: 'C12', x: 895, y: 42, label: '勞山道士' },
      { id: 'C13', x: 115, y: 168, label: '台灣古典三篇' },
      { id: 'C14', x: 290, y: 168, label: '韻文小說流變' },
      { id: 'C15', x: 465, y: 168, label: '季節稱謂常識' },
      { id: 'V5', x: 640, y: 168, label: '詞類活用公設' },
      { id: 'V6', x: 820, y: 168, label: '成語典故陷阱' },
      { id: 'S4', x: 240, y: 292, label: '承轉邏輯訊號' },
      { id: 'S5', x: 510, y: 292, label: '意象視角用典' },
      { id: 'R2', x: 320, y: 392, label: '文白對讀互證' },
      { id: 'R3', x: 700, y: 392, label: '雙文比較交集' }
    ],
    edges: [
      ['C7', 'V5'], ['C7', 'S4'], ['C8', 'S5'], ['C9', 'C14'], ['C10', 'R2'],
      ['C11', 'S5'], ['C12', 'C14'], ['C13', 'R3'], ['C14', 'R2'], ['C15', 'R2'],
      ['V5', 'R2'], ['S4', 'R2'], ['S4', 'R3'], ['S5', 'R2'], ['S5', 'R3']
    ]
  },
  g3: {
    w: 980, h: 430, arrId: 'arr-zh-g3', aria: '高三國綜混合題與國寫高分輸出心智圖',
    nodes: [
      { id: 'V7', x: 110, y: 42, label: '學術跨域詞群' },
      { id: 'V8', x: 290, y: 42, label: '應用文書題辭' },
      { id: 'S6', x: 480, y: 42, label: '圖表引文訊號' },
      { id: 'R4', x: 680, y: 42, label: '萬字長文速讀' },
      { id: 'R5', x: 875, y: 42, label: '誘答五殺刪去' },
      { id: 'R6', x: 200, y: 174, label: '混合題擷取表格' },
      { id: 'R7', x: 420, y: 174, label: '混合題觀點推論' },
      { id: 'W1', x: 650, y: 174, label: '知性80字摘要' },
      { id: 'W4', x: 865, y: 174, label: '情意具體畫面' },
      { id: 'W2', x: 260, y: 310, label: '知性正反論證' },
      { id: 'W3', x: 490, y: 382, label: '知性三維思辨' },
      { id: 'W5', x: 700, y: 310, label: '情意情感轉折' },
      { id: 'W6', x: 870, y: 382, label: '情意深度昇華' }
    ],
    edges: [
      ['V7', 'R4'], ['S6', 'R6'], ['R4', 'R5'], ['R4', 'R6'], ['R6', 'R7'],
      ['S6', 'W1'], ['R6', 'W1'], ['W1', 'W2'], ['R7', 'W2'], ['V7', 'W3'],
      ['W2', 'W3'], ['W4', 'W5'], ['W5', 'W6']
    ]
  }
};
