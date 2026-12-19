window.PHYS_MAPS = [
  {
    id: 'map-mech',
    title: '心智圖一｜力學、運動與天體關聯圖（高一基礎核心）',
    aria: '力學與天體誰推出誰關聯心智圖',
    w: 760, h: 420,
    nodes: [
      { id: 'p-d1', code: 'D1', label: 'SI單位與因次', cls: 'def', x: 20, y: 20 },
      { id: 'p-d3', code: 'D3', label: '位移速度加速度', cls: 'def', x: 210, y: 20 },
      { id: 'p-m1', code: 'M1', label: 'x-t與v-t圖模型', cls: 'lem', x: 400, y: 20 },
      { id: 'p-f1', code: 'F1', label: '等加速度三式', cls: 'thm', x: 590, y: 20 },
      { id: 'p-l1', code: 'L1', label: '牛頓第一定律', cls: 'axm', x: 20, y: 140 },
      { id: 'p-l2', code: 'L2', label: '牛頓第二定律', cls: 'axm', x: 210, y: 140 },
      { id: 'p-l3', code: 'L3', label: '牛頓第三定律', cls: 'axm', x: 400, y: 140 },
      { id: 'p-m2', code: 'M2', label: '自由體圖與摩擦', cls: 'lem', x: 590, y: 140 },
      { id: 'p-f2', code: 'F2', label: '等速圓周向心力', cls: 'thm', x: 20, y: 260 },
      { id: 'p-l4', code: 'L4', label: '四大基本交互力', cls: 'axm', x: 210, y: 260 },
      { id: 'p-l5', code: 'L5', label: '萬有引力定律', cls: 'axm', x: 400, y: 260 },
      { id: 'p-l6', code: 'L6', label: '克卜勒三定律', cls: 'axm', x: 590, y: 260 },
      { id: 'p-f3', code: 'F3', label: '人造衛星速率', cls: 'thm', x: 210, y: 350 },
      { id: 'p-e6', code: 'E6', label: '低軌衛星與失重', cls: 'cor', x: 495, y: 350 }
    ],
    edges: [
      ['p-d1', 'p-d3'], ['p-d3', 'p-m1'], ['p-m1', 'p-f1'],
      ['p-d3', 'p-l1'], ['p-l1', 'p-l2'], ['p-l2', 'p-l3'], ['p-l3', 'p-m2'],
      ['p-l2', 'p-f2'], ['p-l4', 'p-l5'], ['p-l5', 'p-l6'],
      ['p-f2', 'p-f3'], ['p-l5', 'p-f3'], ['p-l6', 'p-f3'], ['p-f3', 'p-e6']
    ]
  },
  {
    id: 'map-emwave',
    title: '心智圖二｜電磁統一、波動與光學關聯圖（高二高頻核心）',
    aria: '電磁與光波誰推出誰關聯心智圖',
    w: 760, h: 410,
    nodes: [
      { id: 'p-l7', code: 'L7', label: '庫侖與電場', cls: 'axm', x: 20, y: 20 },
      { id: 'p-l8', code: 'L8', label: '電流磁效應', cls: 'axm', x: 210, y: 20 },
      { id: 'p-l9', code: 'L9', label: '磁力開掌定則', cls: 'axm', x: 400, y: 20 },
      { id: 'p-l10', code: 'L10', label: '法拉第與冷次', cls: 'axm', x: 590, y: 20 },
      { id: 'p-m3', code: 'M3', label: '馬克士威電磁波', cls: 'lem', x: 210, y: 140 },
      { id: 'p-e7', code: 'E7', label: '電動車再生煞車', cls: 'cor', x: 590, y: 140 },
      { id: 'p-d4', code: 'D4', label: '波動量與v=fλ', cls: 'def', x: 20, y: 245 },
      { id: 'p-l11', code: 'L11', label: '干涉與繞射條件', cls: 'axm', x: 210, y: 245 },
      { id: 'p-f4', code: 'F4', label: '楊氏雙狹縫', cls: 'thm', x: 400, y: 245 },
      { id: 'p-l12', code: 'L12', label: '都卜勒與紅移', cls: 'axm', x: 590, y: 245 },
      { id: 'p-e4', code: 'E4', label: 'EUV薄膜干涉', cls: 'cor', x: 305, y: 340 },
      { id: 'p-e8', code: 'E8', label: '生醫超音波血流', cls: 'cor', x: 590, y: 340 }
    ],
    edges: [
      ['p-l7', 'p-l8'], ['p-l8', 'p-l9'], ['p-l9', 'p-l10'],
      ['p-l7', 'p-m3'], ['p-l8', 'p-m3'], ['p-l10', 'p-m3'], ['p-l10', 'p-e7'],
      ['p-m3', 'p-d4'], ['p-d4', 'p-l11'], ['p-l11', 'p-f4'], ['p-d4', 'p-l12'],
      ['p-f4', 'p-e4'], ['p-l11', 'p-e4'], ['p-l12', 'p-e8']
    ]
  },
  {
    id: 'map-quantum',
    title: '心智圖三｜能量、量子與探究實作關聯圖（高二至高三衝刺）',
    aria: '能量量子與探究實作誰推出誰關聯心智圖',
    w: 760, h: 410,
    nodes: [
      { id: 'p-d5', code: 'D5', label: '功、功率與度電', cls: 'def', x: 20, y: 20 },
      { id: 'p-l13', code: 'L13', label: '功能與力學能', cls: 'axm', x: 210, y: 20 },
      { id: 'p-m4', code: 'M4', label: '效率與冷氣COP', cls: 'lem', x: 400, y: 20 },
      { id: 'p-f5', code: 'F5', label: '質能互換與核能', cls: 'thm', x: 590, y: 20 },
      { id: 'p-l14', code: 'L14', label: '量子論與光電', cls: 'axm', x: 20, y: 140 },
      { id: 'p-f6', code: 'F6', label: '能階與物質波', cls: 'thm', x: 210, y: 140 },
      { id: 'p-e5', code: 'E5', label: '再生能源與儲能', cls: 'cor', x: 495, y: 140 },
      { id: 'p-e1', code: 'E1', label: '探究三變因控制', cls: 'cor', x: 20, y: 250 },
      { id: 'p-m5', code: 'M5', label: '斜率截距面積法', cls: 'lem', x: 210, y: 250 },
      { id: 'p-e2', code: 'E2', label: '誤差與數量級', cls: 'cor', x: 400, y: 250 },
      { id: 'p-m6', code: 'M6', label: '混合題科學作圖', cls: 'lem', x: 590, y: 250 },
      { id: 'p-e9', code: 'E9', label: 'CER非選說理公式', cls: 'cor', x: 305, y: 340 }
    ],
    edges: [
      ['p-d5', 'p-l13'], ['p-l13', 'p-m4'], ['p-m4', 'p-e5'], ['p-f5', 'p-e5'],
      ['p-l14', 'p-f6'], ['p-l14', 'p-m5'], ['p-e1', 'p-m5'], ['p-e1', 'p-e2'],
      ['p-m5', 'p-m6'], ['p-e2', 'p-e5'], ['p-e5', 'p-e9'], ['p-m6', 'p-e9'], ['p-e1', 'p-e9']
    ]
  }
];
