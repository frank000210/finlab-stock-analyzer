// 3 張可點擊跳轉的 SVG「誰推出誰」關聯心智圖（沿用 math-study-method 原生樣式與色系）
window.GSAT_MATH_MAPS = {
  renderAll: function () {
    this.mount('map-g1', '高一必修 15 條邏輯關聯心智圖（點方塊跳轉條目）', 'arr-g1', 900, 440, [
      { id: 'g1-d1', code: 'D1 數與式', label: '絕對值與距離', cls: 'def', x: 95, y: 46 },
      { id: 'g1-t1', code: 'T1 數與式', label: '算幾不等式', cls: 'thm', x: 95, y: 156 },
      { id: 'g1-d2', code: 'D2 直線圓', label: '斜率與直線式', cls: 'def', x: 280, y: 46 },
      { id: 'g1-t2', code: 'T2 直線圓', label: '點線距與切線', cls: 'thm', x: 280, y: 156 },
      { id: 'g1-d5', code: 'D5 三角比', label: '廣義角三角比', cls: 'def', x: 280, y: 266 },
      { id: 'g1-t6', code: 'T6 三角比', label: '正餘弦與面積', cls: 'thm', x: 280, y: 376 },
      { id: 'g1-d3', code: 'D3 數據', label: '平均與標準差', cls: 'def', x: 465, y: 46 },
      { id: 'g1-t4', code: 'T4 數據', label: '相關係數迴歸', cls: 'thm', x: 465, y: 156 },
      { id: 'g1-t3', code: 'T3 多項式', label: '餘式因式定理', cls: 'thm', x: 465, y: 266 },
      { id: 'g1-c1', code: 'C1 多項式', label: '三次對稱中心', cls: 'cor', x: 465, y: 376 },
      { id: 'g1-a1', code: 'A1 數列', label: '等差等比歸納', cls: 'axm', x: 650, y: 46 },
      { id: 'g1-l1', code: 'L1 數列', label: '遞迴與Σ求和', cls: 'lem', x: 650, y: 156 },
      { id: 'g1-a2', code: 'A2 排組', label: '計數與排容', cls: 'axm', x: 810, y: 46 },
      { id: 'g1-t5', code: 'T5 排組', label: '排組與二項式', cls: 'thm', x: 810, y: 156 },
      { id: 'g1-d4', code: 'D4 機率', label: '古典機率期望', cls: 'def', x: 810, y: 266 }
    ], [
      ['g1-d1', 'g1-t1'], ['g1-d1', 'g1-d2'], ['g1-d2', 'g1-t2'], ['g1-d2', 'g1-d5'],
      ['g1-d2', 'g1-t4'], ['g1-d5', 'g1-t6'], ['g1-d3', 'g1-t4'], ['g1-t3', 'g1-c1'],
      ['g1-a1', 'g1-l1'], ['g1-a2', 'g1-t5'], ['g1-t5', 'g1-d4']
    ]);

    this.mount('map-g2', '高二必修 16 條邏輯關聯心智圖（含數A 空間／矩陣主線）', 'arr-g2', 920, 460, [
      { id: 'g2-d6', code: 'D6 三角', label: '弧度與週期圖', cls: 'def', x: 95, y: 48 },
      { id: 'g2-t7', code: 'T7 數A三角', label: '和差與倍角', cls: 'thm', x: 95, y: 158 },
      { id: 'g2-l2', code: 'L2 數A三角', label: '正餘弦疊合', cls: 'lem', x: 95, y: 268 },
      { id: 'g2-d7', code: 'D7 指對數', label: '指對數圖對稱', cls: 'def', x: 275, y: 48 },
      { id: 'g2-t8', code: 'T8 指對數', label: '對數律與首尾', cls: 'thm', x: 275, y: 158 },
      { id: 'g2-c2', code: 'C2 指對數', label: '成長與半衰期', cls: 'cor', x: 275, y: 268 },
      { id: 'g2-t12', code: 'T12 機率', label: '條件機率貝氏', cls: 'thm', x: 275, y: 382 },
      { id: 'g2-d8', code: 'D8 平面向量', label: '線性組合分點', cls: 'def', x: 465, y: 48 },
      { id: 'g2-t9', code: 'T9 平面向量', label: '內積投影柯西', cls: 'thm', x: 465, y: 158 },
      { id: 'g2-l3', code: 'L3 數A向量', label: '二階行列面積', cls: 'lem', x: 465, y: 268 },
      { id: 'g2-d10', code: 'D10 矩陣', label: '反矩陣方程組', cls: 'def', x: 465, y: 382 },
      { id: 'g2-d9', code: 'D9 數A空間', label: '空間坐標外積', cls: 'def', x: 660, y: 158 },
      { id: 'g2-t10', code: 'T10 數A空間', label: '三階行列體積', cls: 'thm', x: 660, y: 268 },
      { id: 'g2-t13', code: 'T13 數A矩陣', label: '旋轉鏡射變換', cls: 'thm', x: 660, y: 382 },
      { id: 'g2-t11', code: 'T11 數A平直', label: '平面法向點距', cls: 'thm', x: 830, y: 158 },
      { id: 'g2-l4', code: 'L4 數A平直', label: '參數式歪斜距', cls: 'lem', x: 830, y: 268 }
    ], [
      ['g2-d6', 'g2-t7'], ['g2-t7', 'g2-l2'], ['g2-d7', 'g2-t8'], ['g2-t8', 'g2-c2'],
      ['g2-d8', 'g2-t9'], ['g2-t9', 'g2-l3'], ['g2-t9', 'g2-d9'], ['g2-l3', 'g2-d9'],
      ['g2-l3', 'g2-d10'], ['g2-d9', 'g2-t10'], ['g2-d9', 'g2-t11'], ['g2-t10', 'g2-l4'],
      ['g2-t11', 'g2-l4'], ['g2-d10', 'g2-t13'], ['g2-t7', 'g2-t13']
    ]);

    this.mount('map-g3', '高三衝刺與數A／數B 分流整合心智圖（11 條收斂至混合非選）', 'arr-g3', 900, 360, [
      { id: 'g3-t14', code: 'T14 數A空間', label: '投影對稱折線', cls: 'thm', x: 100, y: 50 },
      { id: 'g3-c4', code: 'C4 數A空間', label: '三垂線兩面角', cls: 'cor', x: 100, y: 165 },
      { id: 'g3-l5', code: 'L5 數A矩陣', label: '面積倍率順序', cls: 'lem', x: 280, y: 50 },
      { id: 'g3-c3', code: 'C3 共通整合', label: '馬可夫穩定態', cls: 'cor', x: 280, y: 165 },
      { id: 'g3-d11', code: 'D11 數B專屬', label: '圓錐截痕四類', cls: 'def', x: 470, y: 50 },
      { id: 'g3-t15', code: 'T15 數B專屬', label: '經緯度大圓弧', cls: 'thm', x: 470, y: 165 },
      { id: 'g3-t16', code: 'T16 數B專屬', label: '單點透視比例', cls: 'thm', x: 650, y: 50 },
      { id: 'g3-c5', code: 'C5 數B專屬', label: '成長週期圖表', cls: 'cor', x: 650, y: 165 },
      { id: 'g3-l6', code: 'L6 共通整合', label: '幾何代數轉譯', cls: 'lem', x: 280, y: 285 },
      { id: 'g3-c6', code: 'C6 考場推論', label: '多選反例檢驗', cls: 'cor', x: 470, y: 285 },
      { id: 'g3-c7', code: 'C7 混合非選', label: '條件引理結論', cls: 'cor', x: 740, y: 285 }
    ], [
      ['g3-t14', 'g3-c7'], ['g3-c4', 'g3-l6'], ['g3-l5', 'g3-c3'],
      ['g3-l6', 'g3-c6'], ['g3-l6', 'g3-c7'], ['g3-t15', 'g3-c7'],
      ['g3-t16', 'g3-c7'], ['g3-c5', 'g3-c7'], ['g3-c6', 'g3-c7']
    ]);
  },

  mount: function (containerId, ariaLabel, markerId, width, height, nodes, edges) {
    var box = document.getElementById(containerId);
    if (!box) return;
    var byId = {};
    nodes.forEach(function (n) { byId[n.id] = n; });
    var nw = 148, nh = 54;
    var edgeSvg = edges.map(function (e) {
      var a = byId[e[0]], b = byId[e[1]];
      if (!a || !b) return '';
      var dx = b.x - a.x, dy = b.y - a.y;
      var x1 = a.x, y1 = a.y, x2 = b.x, y2 = b.y;
      if (Math.abs(dy) >= Math.abs(dx)) {
        y1 = dy > 0 ? a.y + nh / 2 : a.y - nh / 2;
        y2 = dy > 0 ? b.y - nh / 2 - 2 : b.y + nh / 2 + 2;
        var my = (y1 + y2) / 2;
        return '<path class="edge" d="M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + my + ' ' + x2 + ' ' + my + ' ' + x2 + ' ' + y2 + '" marker-end="url(#' + markerId + ')"/>';
      } else {
        x1 = dx > 0 ? a.x + nw / 2 : a.x - nw / 2;
        x2 = dx > 0 ? b.x - nw / 2 - 2 : b.x + nw / 2 + 2;
        var mx = (x1 + x2) / 2;
        return '<path class="edge" d="M' + x1 + ' ' + y1 + 'C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" marker-end="url(#' + markerId + ')"/>';
      }
    }).join('');

    var nodeSvg = nodes.map(function (n) {
      var rx = n.x - nw / 2, ry = n.y - nh / 2;
      return '<a href="#' + n.id + '" class="' + n.cls + '"><title>' + n.code + ' ' + n.label + '</title>' +
        '<rect x="' + rx + '" y="' + ry + '" width="' + nw + '" height="' + nh + '" rx="10"/>' +
        '<text class="code" x="' + n.x + '" y="' + (n.y - 6) + '" text-anchor="middle">' + n.code + '</text>' +
        '<text class="label" x="' + n.x + '" y="' + (n.y + 15) + '" text-anchor="middle">' + n.label + '</text></a>';
    }).join('');

    box.innerHTML =
      '<div class="map-shell">' +
      '<div class="map-hint" aria-hidden="true">← 左右滑動看完整心智圖，點擊方塊直接跳轉 →</div>' +
      '<div class="map-frame"><div class="mapwrap" tabindex="0">' +
      '<svg class="map" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="' + ariaLabel + '">' +
      '<defs><marker id="' + markerId + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
      '<path class="arrow" d="M0 0L10 5L0 10z"/></marker></defs>' +
      edgeSvg + nodeSvg +
      '</svg></div></div></div>' +
      '<div class="legend"><span class="def"><i></i>D 定義</span><span class="axm"><i></i>A 公設</span><span class="thm"><i></i>T 定理</span><span class="lem"><i></i>L 工具</span><span class="cor"><i></i>C 推論</span><span>箭頭 A → B 表示 B 會用到 A；點擊任一方塊跳轉至該條。</span></div>';
  }
};
