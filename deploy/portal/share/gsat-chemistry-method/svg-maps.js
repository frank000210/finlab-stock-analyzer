window.CHEM_MAPS = [
  {
    id: 'map-micro',
    title: '心智圖一｜微觀構造、週期律與化學鍵結圖（高一基礎核心）',
    aria: '微觀構造與化學鍵結誰推出誰關聯心智圖',
    w: 760, h: 420,
    nodes: [
      { id: 'c-d1', code: 'D1', label: '物質分類與同素', cls: 'def', x: 20, y: 20 },
      { id: 'c-s1', code: 'S1', label: '分離與純化技術', cls: 'lem', x: 210, y: 20 },
      { id: 'c-p1', code: 'P1', label: '定比與倍比定律', cls: 'axm', x: 400, y: 20 },
      { id: 'c-p2', code: 'P2', label: '亞佛加厥定律', cls: 'axm', x: 590, y: 20 },
      { id: 'c-d2', code: 'D2', label: '原子模型發展史', cls: 'def', x: 20, y: 140 },
      { id: 'c-d3', code: 'D3', label: '同位素與原子量', cls: 'def', x: 210, y: 140 },
      { id: 'c-p3', code: 'P3', label: '波耳能階與光譜', cls: 'axm', x: 400, y: 140 },
      { id: 'c-d4', code: 'D4', label: '電子組態八隅體', cls: 'def', x: 590, y: 140 },
      { id: 'c-p4', code: 'P4', label: '元素週期性趨勢', cls: 'axm', x: 20, y: 260 },
      { id: 'c-d5', code: 'D5', label: '離子鍵與晶體', cls: 'def', x: 210, y: 260 },
      { id: 'c-d6', code: 'D6', label: '共價鍵與極性', cls: 'def', x: 400, y: 260 },
      { id: 'c-d7', code: 'D7', label: '金屬與共價網狀', cls: 'def', x: 590, y: 260 },
      { id: 'c-p5', code: 'P5', label: '分子間力與氫鍵', cls: 'axm', x: 210, y: 350 },
      { id: 'c-s2', code: 'S2', label: '固體判別與互溶', cls: 'lem', x: 495, y: 350 }
    ],
    edges: [
      ['c-d1', 'c-s1'], ['c-d1', 'c-p1'], ['c-p1', 'c-p2'],
      ['c-p1', 'c-d2'], ['c-d2', 'c-d3'], ['c-d2', 'c-p3'], ['c-p3', 'c-d4'],
      ['c-d4', 'c-p4'], ['c-p4', 'c-d5'], ['c-d4', 'c-d6'], ['c-p4', 'c-d7'],
      ['c-d6', 'c-p5'], ['c-d5', 'c-s2'], ['c-d7', 'c-s2'], ['c-p5', 'c-s2']
    ]
  },
  {
    id: 'map-rxn',
    title: '心智圖二｜化學計量、水溶液反應與電化學圖（高二高頻核心）',
    aria: '計量與水溶液反應誰推出誰關聯心智圖',
    w: 760, h: 420,
    nodes: [
      { id: 'c-r1', code: 'R1', label: '莫耳與氣體體積', cls: 'thm', x: 20, y: 20 },
      { id: 'c-r2', code: 'R2', label: '實驗式燃燒分析', cls: 'thm', x: 210, y: 20 },
      { id: 'c-r3', code: 'R3', label: '限量試劑與產率', cls: 'thm', x: 400, y: 20 },
      { id: 'c-p9', code: 'P9', label: '反應熱與速率', cls: 'axm', x: 590, y: 20 },
      { id: 'c-d8', code: 'D8', label: '溶液濃度與稀釋', cls: 'def', x: 20, y: 140 },
      { id: 'c-p6', code: 'P6', label: '溶解度與再結晶', cls: 'axm', x: 210, y: 140 },
      { id: 'c-r4', code: 'R4', label: '沉澱規則與離子', cls: 'thm', x: 400, y: 140 },
      { id: 'c-s3', code: 'S3', label: '離子檢驗與焰色', cls: 'lem', x: 590, y: 140 },
      { id: 'c-p7', code: 'P7', label: '酸鹼理論與強弱', cls: 'axm', x: 20, y: 260 },
      { id: 'c-r5', code: 'R5', label: 'Kw與pH值計算', cls: 'thm', x: 210, y: 260 },
      { id: 'c-r6', code: 'R6', label: '酸鹼中和與滴定', cls: 'thm', x: 400, y: 260 },
      { id: 'c-r7', code: 'R7', label: '氧化數與平衡', cls: 'thm', x: 590, y: 260 },
      { id: 'c-p8', code: 'P8', label: '金屬活性與置換', cls: 'axm', x: 210, y: 350 },
      { id: 'c-r8', code: 'R8', label: '化學與鋰電池', cls: 'thm', x: 400, y: 350 },
      { id: 'c-r9', code: 'R9', label: '電解與法拉第', cls: 'thm', x: 590, y: 350 }
    ],
    edges: [
      ['c-r1', 'c-r2'], ['c-r2', 'c-r3'], ['c-r3', 'c-p9'],
      ['c-r1', 'c-d8'], ['c-d8', 'c-p6'], ['c-d8', 'c-r4'], ['c-r4', 'c-s3'],
      ['c-d8', 'c-p7'], ['c-p7', 'c-r5'], ['c-r5', 'c-r6'],
      ['c-r3', 'c-r7'], ['c-r7', 'c-p8'], ['c-p8', 'c-r8'], ['c-r8', 'c-r9']
    ]
  },
  {
    id: 'map-org',
    title: '心智圖三｜有機生活、綠色永續與探究實作圖（高三衝刺核心）',
    aria: '有機永續與探究實作誰推出誰關聯心智圖',
    w: 760, h: 410,
    nodes: [
      { id: 'c-e1', code: 'E1', label: '烴類與同分異構', cls: 'cor', x: 20, y: 20 },
      { id: 'c-e2', code: 'E2', label: '常見有機官能基', cls: 'cor', x: 210, y: 20 },
      { id: 'c-e3', code: 'E3', label: '聚合物生物分子', cls: 'cor', x: 400, y: 20 },
      { id: 'c-e4', code: 'E4', label: '皂化與界面活性', cls: 'cor', x: 590, y: 20 },
      { id: 'c-e5', code: 'E5', label: '綠色化學與經濟', cls: 'cor', x: 20, y: 140 },
      { id: 'c-e6', code: 'E6', label: '碳捕捉與環境', cls: 'cor', x: 260, y: 140 },
      { id: 'c-e7', code: 'E7', label: '新電池與半導體', cls: 'cor', x: 520, y: 140 },
      { id: 'c-s4', code: 'S4', label: '滴定器材與誤差', cls: 'lem', x: 20, y: 250 },
      { id: 'c-s5', code: 'S5', label: '比色法比爾定律', cls: 'lem', x: 260, y: 250 },
      { id: 'c-s6', code: 'S6', label: '探究變因與數據', cls: 'lem', x: 520, y: 250 },
      { id: 'c-e8', code: 'E8', label: '混合題CER與係數', cls: 'cor', x: 305, y: 340 }
    ],
    edges: [
      ['c-e1', 'c-e2'], ['c-e2', 'c-e3'], ['c-e2', 'c-e4'],
      ['c-e3', 'c-e5'], ['c-e5', 'c-e6'], ['c-e6', 'c-e7'],
      ['c-s4', 'c-s6'], ['c-s5', 'c-s6'],
      ['c-e5', 'c-e8'], ['c-e6', 'c-e8'], ['c-e7', 'c-e8'], ['c-s6', 'c-e8']
    ]
  }
];
