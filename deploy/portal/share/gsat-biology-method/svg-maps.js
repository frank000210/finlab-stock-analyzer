window.BIO_MAPS = [
  {
    id: 'map-cell',
    title: '心智圖一｜細胞構造、膜運輸、代謝與分裂關聯圖（高一基礎核心）',
    aria: '細胞與代謝誰推出誰關聯心智圖',
    w: 760, h: 420,
    nodes: [
      { id: 'b-d1', code: 'D1', label: '細胞學說與生命', cls: 'def', x: 20, y: 20 },
      { id: 'b-d2', code: 'D2', label: '原核vs真核構造', cls: 'def', x: 210, y: 20 },
      { id: 'b-d3', code: 'D3', label: '真核胞器與內膜', cls: 'def', x: 400, y: 20 },
      { id: 'b-d4', code: 'D4', label: '細胞膜流體鑲嵌', cls: 'def', x: 590, y: 20 },
      { id: 'b-m1', code: 'M1', label: '擴散與促進擴散', cls: 'axm', x: 20, y: 140 },
      { id: 'b-m2', code: 'M2', label: '滲透與張力變化', cls: 'axm', x: 210, y: 140 },
      { id: 'b-m3', code: 'M3', label: '主動運輸與胞吞吐', cls: 'axm', x: 400, y: 140 },
      { id: 'b-d5', code: 'D5', label: '酵素專一與活性', cls: 'def', x: 590, y: 140 },
      { id: 'b-m4', code: 'M4', label: 'ATP能量貨幣', cls: 'axm', x: 20, y: 255 },
      { id: 'b-m5', code: 'M5', label: '光合光與碳反應', cls: 'axm', x: 210, y: 255 },
      { id: 'b-m6', code: 'M6', label: '有氧呼吸與發酵', cls: 'axm', x: 400, y: 255 },
      { id: 'b-d6', code: 'D6', label: '染色體與套數2n', cls: 'def', x: 590, y: 255 },
      { id: 'b-m7', code: 'M7', label: '細胞週期與有絲', cls: 'axm', x: 210, y: 350 },
      { id: 'b-m8', code: 'M8', label: '減數分裂與重組', cls: 'axm', x: 495, y: 350 }
    ],
    edges: [
      ['b-d1', 'b-d2'], ['b-d2', 'b-d3'], ['b-d3', 'b-d4'],
      ['b-d4', 'b-m1'], ['b-d4', 'b-m2'], ['b-d4', 'b-m3'],
      ['b-m4', 'b-m3'], ['b-d5', 'b-m5'], ['b-d5', 'b-m6'],
      ['b-m5', 'b-m4'], ['b-m6', 'b-m4'], ['b-d3', 'b-m5'], ['b-d3', 'b-m6'],
      ['b-d6', 'b-m7'], ['b-d6', 'b-m8'], ['b-m7', 'b-m8']
    ]
  },
  {
    id: 'map-gene',
    title: '心智圖二｜遺傳法則、中心法則與現代生技關聯圖（高二高頻核心）',
    aria: '遺傳與分子生技誰推出誰關聯心智圖',
    w: 760, h: 420,
    nodes: [
      { id: 'b-m8', code: 'M8', label: '減數分裂與重組', cls: 'axm', x: 20, y: 20 },
      { id: 'b-m9', code: 'M9', label: '分離律與測交', cls: 'axm', x: 210, y: 20 },
      { id: 'b-m10', code: 'M10', label: '獨立分配律', cls: 'axm', x: 400, y: 20 },
      { id: 'b-m12', code: 'M12', label: '性聯與族譜判讀', cls: 'axm', x: 590, y: 20 },
      { id: 'b-d7', code: 'D7', label: 'DNA雙股螺旋', cls: 'def', x: 20, y: 140 },
      { id: 'b-l1', code: 'L1', label: 'DNA半保留複製', cls: 'lem', x: 210, y: 140 },
      { id: 'b-e1', code: 'E1', label: '轉錄與RNA剪接', cls: 'cor', x: 400, y: 140 },
      { id: 'b-e2', code: 'E2', label: '轉譯與密碼子', cls: 'cor', x: 590, y: 140 },
      { id: 'b-e3', code: 'E3', label: '基因調控與表觀', cls: 'cor', x: 20, y: 255 },
      { id: 'b-e4', code: 'E4', label: '點突變與框移', cls: 'cor', x: 210, y: 255 },
      { id: 'b-l2', code: 'L2', label: '重組DNA與載體', cls: 'lem', x: 400, y: 255 },
      { id: 'b-l3', code: 'L3', label: 'PCR與凝膠電泳', cls: 'lem', x: 590, y: 255 },
      { id: 'b-e5', code: 'E5', label: 'CRISPR基因編輯', cls: 'cor', x: 115, y: 350 },
      { id: 'b-e6', code: 'E6', label: 'mRNA疫苗與免疫', cls: 'cor', x: 355, y: 350 },
      { id: 'b-e7', code: 'E7', label: '腸道菌與AI蛋白', cls: 'cor', x: 590, y: 350 }
    ],
    edges: [
      ['b-m8', 'b-m9'], ['b-m9', 'b-m10'], ['b-m9', 'b-m12'],
      ['b-d7', 'b-l1'], ['b-d7', 'b-e1'], ['b-e1', 'b-e2'],
      ['b-e1', 'b-e3'], ['b-l1', 'b-e4'], ['b-e2', 'b-e4'],
      ['b-d7', 'b-l2'], ['b-l1', 'b-l3'], ['b-l2', 'b-e5'],
      ['b-e4', 'b-e5'], ['b-e2', 'b-e6'], ['b-e2', 'b-e7'], ['b-e3', 'b-e7']
    ]
  },
  {
    id: 'map-eco',
    title: '心智圖三｜演化親緣樹、生態循環與探究實作關聯圖（高三衝刺）',
    aria: '演化生態與探究實作誰推出誰關聯心智圖',
    w: 760, h: 410,
    nodes: [
      { id: 'b-p1', code: 'P1', label: '達爾文天擇說', cls: 'thm', x: 20, y: 20 },
      { id: 'b-p2', code: 'P2', label: '演化證據與分子', cls: 'thm', x: 210, y: 20 },
      { id: 'b-p3', code: 'P3', label: '生殖隔離與種化', cls: 'thm', x: 400, y: 20 },
      { id: 'b-p4', code: 'P4', label: '三域與親緣樹', cls: 'thm', x: 590, y: 20 },
      { id: 'b-p5', code: 'P5', label: '族群成長與K值', cls: 'thm', x: 20, y: 140 },
      { id: 'b-p6', code: 'P6', label: '能量金字塔10%', cls: 'thm', x: 260, y: 140 },
      { id: 'b-p7', code: 'P7', label: '碳氮循環與保育', cls: 'thm', x: 520, y: 140 },
      { id: 'b-l4', code: 'L4', label: '顯微鏡與測微器', cls: 'lem', x: 20, y: 250 },
      { id: 'b-l5', code: 'L5', label: '經典實驗試劑原理', cls: 'lem', x: 260, y: 250 },
      { id: 'b-l6', code: 'L6', label: '探究變因與對照組', cls: 'lem', x: 520, y: 250 },
      { id: 'b-e8', code: 'E8', label: '圖表判讀與CER', cls: 'cor', x: 305, y: 340 }
    ],
    edges: [
      ['b-p1', 'b-p2'], ['b-p1', 'b-p3'], ['b-p2', 'b-p4'], ['b-p3', 'b-p4'],
      ['b-p1', 'b-p5'], ['b-p5', 'b-p6'], ['b-p6', 'b-p7'],
      ['b-l4', 'b-l5'], ['b-l5', 'b-l6'], ['b-p7', 'b-l6'],
      ['b-l6', 'b-e8'], ['b-p4', 'b-e8'], ['b-p7', 'b-e8']
    ]
  }
];
