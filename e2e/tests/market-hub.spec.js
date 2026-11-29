// @ts-check
const { test, expect } = require('@playwright/test')

const FAKE_OVERVIEW = {
  as_of: '2026-11-27',
  market: {
    taiex: { label: '加權', symbol: 'TAIEX', close: 39308.08, change_pct: 0.4 },
    tpex: { label: '櫃買', symbol: 'TPEX', close: 285.77, change_pct: -1.4 },
    regime: 'defense',
    badge: '空頭警戒・建議風險 ≤ 1%',
    suggested_risk_pct: 1.0,
    tone: 'bear',
  },
  lights: {
    combined: { regime: 'stalemate', label: '僵持', confidence: 'low', narrative: '測試三燈敘事' },
    lights: {
      trend: { above_ma200: true, label: '多方', tone: 'good' },
      foreign_futures: { status: 'extreme_short', tone: 'bad' },
      margin: { status: 'deleveraging', tone: 'flat' },
    },
  },
  levels: {
    as_of: '2026-11-27',
    close: 39308.08,
    change: 156.27,
    change_pct: 0.4,
    amount_yi: 6946.6,
    ma5: 39100,
    ma20: 39550,
    ma60: 38600,
    ma200: 36200,
    nearest_resistance: { label: '月線 (MA20)', price: 39550, gap_pts: 242, gap_pct: 0.62 },
    nearest_support: { label: '季線 (MA60)', price: 38600, gap_pts: -708, gap_pct: -1.8 },
    levels: [
      { label: '60日高點', price: 40120, kind: 'resistance', relation: 'above', gap_pts: 812, gap_pct: 2.07 },
      { label: '月線 (MA20)', price: 39550, kind: 'ma', relation: 'above', gap_pts: 242, gap_pct: 0.62 },
      { label: '5日線 (MA5)', price: 39100, kind: 'ma', relation: 'below', gap_pts: -208, gap_pct: -0.53 },
      { label: '季線 (MA60)', price: 38600, kind: 'ma', relation: 'below', gap_pts: -708, gap_pct: -1.8 },
    ],
  },
  kline: (() => {
    const candles = []
    const ma5 = []
    const ma20 = []
    const ma60 = []
    const ma200 = []
    const start = new Date('2026-08-01T00:00:00Z')
    for (let i = 0; i < 80; i++) {
      const d = new Date(start.getTime() + i * 86400_000).toISOString().slice(0, 10)
      const c = Number((38500 + Math.sin(i / 4) * 350 + i * 10).toFixed(2))
      candles.push({ time: d, open: c - 40, high: c + 90, low: c - 80, close: c, amount_yi: 5800 })
      if (i >= 4) ma5.push({ time: d, value: Number((c - 20).toFixed(2)) })
      if (i >= 19) ma20.push({ time: d, value: Number((c + 120).toFixed(2)) })
      if (i >= 59) ma60.push({ time: d, value: Number((c - 400).toFixed(2)) })
    }
    return { candles, ma5, ma20, ma60, ma200 }
  })(),
  spot_5d: {
    days: [
      { date: '2026-11-26', foreign_yi: -82.4, trust_yi: 31.2, dealer_yi: -12.0, total_yi: -63.2 },
      { date: '2026-11-27', foreign_yi: 124.5, trust_yi: 45.8, dealer_yi: 8.1, total_yi: 178.4 },
    ],
    sum_5d: { foreign_yi: 42.1, trust_yi: 77.0, dealer_yi: -3.9, total_yi: 115.2 },
  },
  futures_5d: {
    days: [
      { date: '2026-11-26', foreign_long: 32000, foreign_short: 69000, foreign_net: -37000, trust_net: 12000, dealer_net: -1500, total_net: -26500, foreign_chg_1d: null, foreign_net_yi: -900, has_contracts: true },
      { date: '2026-11-27', foreign_long: 33500, foreign_short: 68000, foreign_net: -34500, trust_net: 12400, dealer_net: -1200, total_net: -23300, foreign_chg_1d: 2500, foreign_net_yi: -840, has_contracts: true },
    ],
    latest: {
      date: '2026-11-27',
      foreign_long: 33500,
      foreign_short: 68000,
      foreign_net: -34500,
      total_net: -23300,
      foreign_chg_1d: 2500,
      foreign_chg_5d: 2500,
    },
  },
  margin_5d: {
    days: [
      { date: '2026-11-25', balance_yi: 4280.0, chg_yi: -15.0, chg_pct: -0.35 },
      { date: '2026-11-26', balance_yi: 4305.0, chg_yi: 25.0, chg_pct: 0.58 },
      { date: '2026-11-27', balance_yi: 4301.7, chg_yi: -3.3, chg_pct: -0.08 },
    ],
    latest: { date: '2026-11-27', balance_yi: 4301.7, chg_yi: -3.3, chg_5d_yi: 6.7, chg_5d_pct: 0.16 },
  },
  us_pulse: [
    { symbol: 'TXF_NIGHT', label: '台指期夜盤', close: 39153.0, change_pct: -0.5 },
    { symbol: '^SOX', label: '費城半導體', close: 9186.71, change_pct: 4.69 },
    { symbol: '^IXIC', label: '那斯達克', close: 24129.5, change_pct: 2.31 },
    { symbol: '^DJI', label: '道瓊指數', close: 50774.94, change_pct: 1.18 },
    { symbol: '^VIX', label: 'VIX 恐慌', close: 23.81, change_pct: -11.16 },
  ],
  adr_presets: [
    { symbol: 'TSM', label: '台積電 ADR' },
    { symbol: 'UMC', label: '聯電 ADR' },
    { symbol: 'ASX', label: '日月光 ADR' },
    { symbol: 'CHT', label: '中華電 ADR' },
  ],
  adr_quotes: [
    { symbol: 'TSM', label: '台積電 ADR', close: 353.34, change_pct: 3.21 },
    { symbol: 'UMC', label: '聯電 ADR', close: 13.44, change_pct: 1.9 },
  ],
  sectors: {
    date: '2026-11-27',
    top: [{ id: 'semi', name: '半導體', pct_change: 1.85 }],
    bottom: [{ id: 'auto', name: '汽車工業', pct_change: -1.12 }],
  },
  fx_30d: {
    dates: ['2026-11-01', '2026-11-15', '2026-11-27'],
    currencies: [
      { code: 'TWD', label: '台幣 TWD', digits: 3, latest: 32.935, chg_1d_pct: -0.04, chg_30d_pct: 1.34, trend_label: '亞幣貶值', series: [{ date: '2026-11-01', rate: 32.5, pct_from_start: 0 }, { date: '2026-11-15', rate: 32.7, pct_from_start: 0.62 }, { date: '2026-11-27', rate: 32.935, pct_from_start: 1.34 }] },
      { code: 'KRW', label: '韓幣 KRW', digits: 1, latest: 1333.0, chg_1d_pct: -0.74, chg_30d_pct: -0.56, trend_label: '亞幣升值', series: [{ date: '2026-11-01', rate: 1340.5, pct_from_start: 0 }, { date: '2026-11-15', rate: 1338.0, pct_from_start: -0.19 }, { date: '2026-11-27', rate: 1333.0, pct_from_start: -0.56 }] },
      { code: 'JPY', label: '日幣 JPY', digits: 2, latest: 159.55, chg_1d_pct: 0.19, chg_30d_pct: 1.01, trend_label: '亞幣貶值', series: [{ date: '2026-11-01', rate: 157.96, pct_from_start: 0 }, { date: '2026-11-15', rate: 158.6, pct_from_start: 0.41 }, { date: '2026-11-27', rate: 159.55, pct_from_start: 1.01 }] },
      { code: 'CNY', label: '人民幣 CNY', digits: 4, latest: 6.6541, chg_1d_pct: -0.08, chg_30d_pct: -0.18, trend_label: '亞幣升值', series: [{ date: '2026-11-01', rate: 6.6664, pct_from_start: 0 }, { date: '2026-11-15', rate: 6.658, pct_from_start: -0.13 }, { date: '2026-11-27', rate: 6.6541, pct_from_start: -0.18 }] },
    ],
  },
  news: [
    { title: '台股勁揚大漲站上三萬九 外資回補權值電子股', link: 'https://example.com/n1', source: '經濟日報', published: '2026-11-27', sentiment: 'bull', sentiment_label: '利多' },
    { title: '外資連日提款賣超千億 市場留意美債殖利率飆升', link: 'https://example.com/n2', source: '工商時報', published: '2026-11-27', sentiment: 'bear', sentiment_label: '利空' },
    { title: '下週證交所法人座談會時程公布', link: 'https://example.com/n3', source: '鉅亨網', published: '2026-11-27', sentiment: 'neutral', sentiment_label: '持平' },
  ],
  calendar_months: {
    months: [
      { key: '2026-10', year: 2026, month: 10, tag: '上月' },
      { key: '2026-11', year: 2026, month: 11, tag: '本月' },
      { key: '2026-12', year: 2026, month: 12, tag: '次月' },
    ],
    current_month: '2026-11',
    today: '2026-11-29',
    events: [
      { id: 'oct-rev', date: '2026-10-12', title: '9月合併營收公告截止日', category: 'revenue', importance: 3 },
      { id: 'nov-settle', date: '2026-11-18', title: '2026/11 台指期月結算日', category: 'futures_settlement', importance: 3 },
      { id: 'dec-rev', date: '2026-12-10', title: '11月合併營收公告截止日', category: 'revenue', importance: 3 },
      { id: 'fomc-12', date: '2026-12-09', title: 'FOMC 利率決議會議', category: 'macro', importance: 3 },
    ],
    ex_dividends: [
      { date: '2026-10-01', symbol: '9927', name: '泰銘', kind: '息', cash_dividend: 5.0, stock_dividend: 0, market: 'TWSE' },
      { date: '2026-11-30', symbol: '2543', name: '皇昌', kind: '息', cash_dividend: 0.5, stock_dividend: 0, market: 'TWSE' },
      { date: '2026-12-08', symbol: '5521', name: '工信', kind: '息', cash_dividend: 0.85, stock_dividend: 0, market: 'TWSE' },
      { date: '2026-12-08', symbol: '2330', name: '台積電', kind: '息', cash_dividend: 4.5, stock_dividend: 0, market: 'TWSE' },
    ],
  },
}

function buildFakeChart(base = 11.15) {
  const candles = []
  const ema200 = []
  const ssl = []
  const qqe = []
  const start = new Date('2026-07-01T00:00:00Z')
  for (let i = 0; i < 60; i++) {
    const d = new Date(start.getTime() + i * 86400_000).toISOString().slice(0, 10)
    const c = Number((base + i * 0.01).toFixed(2))
    candles.push({ time: d, open: c - 0.1, high: c + 0.2, low: c - 0.2, close: c, volume: 2200 })
    ema200.push({ time: d, value: Number((base + 1.0).toFixed(2)) })
    ssl.push({ time: d, value: Number((c - 0.1).toFixed(2)), state: 'bull' })
    qqe.push({ time: d, value: 8.2, state: 'bull', label: '藍柱多頭' })
  }
  const boxSlice = candles.slice(-30)
  return {
    candles,
    ema200,
    ssl,
    qqe,
    box_support_line: boxSlice.map(b => ({ time: b.time, value: 10.1 })),
    box_resistance_line: boxSlice.map(b => ({ time: b.time, value: 11.6 })),
    markers: [],
  }
}

const FAKE_SCAN_ITEM = {
  symbol: '5521',
  name: '工信',
  as_of: '2026-11-27',
  close: 11.15,
  prev_close: 11.0,
  change: 0.15,
  change_pct: 1.36,
  drawdown_pct: 42.1,
  box_support: 10.1,
  box_resistance: 11.6,
  box_amp_pct: 14.8,
  avg_vol_lots: 2400,
  ema200: 12.1,
  ema200_gap_pct: 8.5,
  stop_price: 9.9,
  stop_dist_pct: -11.2,
  safe_buy_cap: 11.0,
  ssl_state: 'bull',
  ssl_label: '多頭(藍)',
  ssl_summary: '多頭 (近3日翻多)',
  qqe_value: 8.2,
  qqe_state: 'bull',
  qqe_label: '藍柱多頭',
  gates: [
    { key: 'box', title: '1. 右下角橫盤箱型', passed: true, detail: '達標' },
    { key: 'chip', title: '2. 籌碼積累', passed: true, detail: '達標' },
    { key: 'ssl', title: '3. SSL 趨勢翻多', passed: true, detail: '達標' },
    { key: 'qqe', title: '4. QQE 動能點火', passed: true, detail: '達標' },
  ],
  gates_passed: 4,
  stage_label: '滿分點火',
  ai_tier: 'high',
  is_ignited: true,
}

const FAKE_EXTRAS = {
  symbol: '5521',
  name: '工信',
  as_of: '2026-11-27',
  close: 11.15,
  nearest_resistance: { label: '年線 (EMA200)', price: 12.1, kind: 'ma', relation: 'above', gap_pct: 8.52 },
  nearest_support: { label: '主力估計成本', price: 10.75, kind: 'chip', relation: 'below', gap_pct: -3.59 },
  inst_5d: {
    days: [
      { date: '2026-11-26', foreign_lots: 570, trust_lots: 0, dealer_lots: 75, total_lots: 645 },
      { date: '2026-11-27', foreign_lots: 680, trust_lots: 0, dealer_lots: 45, total_lots: 725 },
    ],
    sum_5d: { foreign_lots: 1250, trust_lots: 0, dealer_lots: 120, total_lots: 1370 },
  },
  chip_deep: {
    data_date: '2026-11-27',
    whale_400_pct: 44.2,
    mega_1000_pct: 33.8,
    whale_400_change: 1.35,
    mega_1000_change: 0.9,
    major_cost: { cost: 10.75, deviation: 3.7 },
    margin_ratio: { maintenance_ratio: 172.4 },
    day_trade: { ratio_5d: 18.2 },
    chip_health: { score: 82, tone: 'good', verdict: '大戶續增且低於安全上限' },
  },
  levels_table: [
    { label: '年線 (EMA200)', price: 12.1, kind: 'ma', relation: 'above', gap_pct: 8.52 },
    { label: '主力估計成本', price: 10.75, kind: 'chip', relation: 'below', gap_pct: -3.59 },
  ],
  fundamentals: {
    rev_month: '2026-10',
    rev_yi: 4.82,
    flags: [{ label: '月營收年增', value: '+24.5%', tone: 'good', note: '年增雙位數屬動能強' }],
  },
  calendar_30d: {
    ex_dividends: [{ date: '2026-12-08', market: 'TWSE', cash_dividend: 0.85, stock_dividend: 0 }],
    revenue_deadlines: [{ date: '2026-12-10', title: '11月合併營收公告截止日' }],
    events: [{ date: '2026-12-10', title: '工信 法說會', matched_stock: true }],
  },
  calendar_months: {
    months: [
      { key: '2026-10', year: 2026, month: 10, tag: '上月' },
      { key: '2026-11', year: 2026, month: 11, tag: '本月' },
      { key: '2026-12', year: 2026, month: 12, tag: '次月' },
    ],
    current_month: '2026-11',
    today: '2026-11-29',
    events: [{ id: 'ev1', date: '2026-12-10', title: '11月合併營收公告截止日', category: 'revenue', importance: 3 }],
    ex_dividends: [{ date: '2026-12-08', symbol: '5521', name: '工信', kind: '息', cash_dividend: 0.85, stock_dividend: 0, market: 'TWSE' }],
  },
  news: {
    buzz_score: 68,
    buzz_level: '偏熱',
    sentiment_label: '偏多',
    ptt_posts: [{ title: '[標的] 5521 工信 公共工程概念股大漲', date: '11/27', sentiment: 'bull', sentiment_label: '利多' }],
    news_articles: [
      { title: '工信在手訂單創高 Q4 入帳旺季大漲', published: '2026-11-27', link: 'https://example.com/s1', sentiment: 'bull', sentiment_label: '利多' },
      { title: '工信法說會時程公布', published: '2026-11-26', link: 'https://example.com/s2', sentiment: 'neutral', sentiment_label: '持平' },
    ],
    finance_articles: [],
  },
}

test('大盤一頁通 v2：全部 8 項升級與個股看盤台聯動及手機響應式', async ({ page }) => {
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))

  await page.addInitScript(() => {
    localStorage.setItem('finlab_watchlist', JSON.stringify(['2330']))
  })

  await page.route('**/api/v1/settings', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }))
  await page.route('**/api/v1/analytics/pageview', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) }))
  await page.route('**/api/v1/market-hub/overview*', r => r.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: FAKE_OVERVIEW }),
  }))
  await page.route('**/api/v1/market-hub/adr-quotes*', r => {
    const url = new URL(r.request().url())
    const syms = (url.searchParams.get('symbols') || '').split(',').filter(Boolean)
    const items = syms.map(s => ({ symbol: s, label: s === 'TSM' ? '台積電 ADR' : `${s} ADR`, close: s === 'NVDA' ? 148.5 : 353.34, change_pct: 2.15 }))
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { items } }) })
  })
  await page.route('**/api/v1/market-hub/news-summary*', r => r.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { summary: '1.今日焦點：電子權值領漲' } }),
  }))
  await page.route('**/api/v1/ignition-desk/scan*', r => r.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { as_of: '2026-11-27', market: FAKE_OVERVIEW.market, funnel: { active: 100, drawdown: 40, box: 10, ssl: 4, chip: 2, ignited: 1 }, items: [FAKE_SCAN_ITEM] } }),
  }))
  await page.route('**/api/v1/ignition-desk/detail/*', r => r.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { ...FAKE_SCAN_ITEM, period: '1d', chart: buildFakeChart(11.15) } }),
  }))
  await page.route('**/api/v1/ignition-desk/extras/*', r => r.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: FAKE_EXTRAS }),
  }))

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')

  // 0. 大盤最近支撐與壓力 K 線圖 (#1 本輪)
  await expect(page.getByTestId('market-kline-chart')).toBeVisible()
  await expect.poll(async () => {
    const box = await page.locator('[data-testid="mk-canvas-box"] canvas').first().boundingBox()
    return Boolean(box && box.height >= 200)
  }).toBeTruthy()
  await page.getByTestId('mk-range-120').click()
  await page.getByTestId('mk-toggle-table').click()
  await expect(page.getByTestId('mk-levels-table')).toContainText('季線 (MA60)')
  await page.getByTestId('mk-toggle-table').click()

  // 1. 融資折線 + 柱狀組合圖 (#1)
  await expect(page.getByTestId('margin-combo-chart').locator('polyline')).toHaveCount(1)
  await expect(page.getByTestId('margin-combo-chart').locator('rect')).toHaveCount(6)

  // 2 & 3. 美股 + 台指期夜盤 + 可自選 ADR (#2, #3)
  await expect(page.getByTestId('mh-us-card')).toContainText('台指期夜盤')
  await expect(page.getByTestId('mh-us-card')).toContainText('39,153')
  await expect(page.getByTestId('mh-us-card')).toContainText('費城半導體')
  await expect(page.getByTestId('mh-us-card')).toContainText('9,186.71')
  await expect(page.getByTestId('adr-quotes-grid')).toContainText('台積電 ADR')

  await page.getByTestId('adr-custom-btn').click()
  await page.getByTestId('adr-custom-input').fill('NVDA')
  await page.getByTestId('adr-add-btn').click()
  await expect(page.getByTestId('adr-quotes-grid')).toContainText('NVDA ADR')
  await expect(page.getByTestId('adr-quotes-grid')).toContainText('148.50')

  // 4 & 5. 現貨 & 台指期分色柱狀圖 (#4, #5)
  await expect(page.getByTestId('mh-spot-chart').locator('rect').first()).toBeVisible()
  await expect(page.getByTestId('mh-futures-chart').locator('rect').first()).toBeVisible()
  await page.getByTestId('fut-mode-ls').click()
  await expect(page.getByTestId('mh-futures-chart')).toContainText('外資多單')

  // 8. 台/韓/日/人民幣近 30 天匯率折線圖 (#8)
  const fxCard = page.getByTestId('fx-rates-card')
  await expect(fxCard).toContainText('台幣 TWD')
  await expect(fxCard).toContainText('韓幣 KRW')
  await expect(fxCard).toContainText('日幣 JPY')
  await expect(fxCard).toContainText('人民幣 CNY')
  await expect(page.getByTestId('fx-rates-chart').locator('polyline')).toHaveCount(4)
  await page.getByTestId('fx-mode-rate').click()
  await expect(page.getByTestId('fx-rates-chart').locator('polyline')).toHaveCount(1)

  // 6. 新聞多/空/持平標註與過濾 (#6)
  await expect(page.getByTestId('news-sentiment-badge').first()).toContainText('利多')
  await page.getByTestId('news-filter-bear').click()
  await expect(page.getByTestId('mh-news-card')).toContainText('賣超千億')
  await page.getByTestId('news-filter-all').click()

  // 7. 上月/本月/次月行事曆切換 (#7)
  await expect(page.getByTestId('cal-active-month')).toContainText('2026 年 11 月')
  await page.getByTestId('cal-prev-month').click()
  await expect(page.getByTestId('cal-active-month')).toContainText('2026 年 10 月')
  await page.getByTestId('cal-next-month').click()
  await page.getByTestId('cal-next-month').click()
  await expect(page.getByTestId('cal-active-month')).toContainText('2026 年 12 月')
  await page.getByTestId('cal-day-2026-12-08').click()
  await expect(page.getByTestId('cal-selected-detail')).toContainText('5521')

  // 點除權息代碼跳至個股看盤台並驗證對齊大盤一頁通的全寬 4 分頁 (#2 本輪)
  await page.getByTestId('cal-selected-detail').locator('[data-testid="cal-stock-link"]', { hasText: '5521' }).click()
  await expect(page).toHaveURL(/\/ignition-desk\?symbol=5521/)
  await expect(page.getByTestId('desk-to-market-hub')).toBeVisible()
  await expect(page.getByTestId('stock-extras-card')).toBeVisible()

  await expect(page.getByTestId('stock-inst-chart').locator('rect').first()).toBeVisible()
  await page.getByTestId('extras-tab-levels').click()
  await expect(page.getByTestId('stock-range-gauge')).toBeVisible()
  await expect(page.getByTestId('extras-pane-levels')).toContainText('最近上方壓力')
  await expect(page.getByTestId('extras-alert-link')).toBeVisible()

  await page.getByTestId('extras-tab-cal').click()
  const stockCal = page.getByTestId('extras-pane-cal')
  await expect(stockCal.getByTestId('cal-month-table')).toBeVisible()
  await stockCal.getByTestId('cal-next-month').click()
  await expect(stockCal.getByTestId('cal-active-month')).toContainText('2026 年 12 月')

  await page.getByTestId('extras-tab-news').click()
  await expect(page.getByTestId('stock-news-sentiment').first()).toContainText('利多')
  await page.getByTestId('stock-news-filter-neutral').click()
  await expect(page.getByTestId('extras-pane-news')).toContainText('法說會時程公布')

  // 手機視口 390x844 無水平溢位與 JS 錯誤（大盤＋個股看盤台雙驗）
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByTestId('fx-rates-card')).toBeVisible()
  const mhOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(mhOverflow).toBeLessThanOrEqual(2)

  await page.goto('/ignition-desk?symbol=5521')
  await expect(page.getByTestId('stock-extras-card')).toBeVisible()
  const deskOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(deskOverflow).toBeLessThanOrEqual(2)

  expect(errors).toEqual([])
})
