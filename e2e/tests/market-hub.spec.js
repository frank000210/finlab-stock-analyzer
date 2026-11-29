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
      { date: '2026-11-26', balance_yi: 3120.5, chg_yi: -8.2 },
      { date: '2026-11-27', balance_yi: 3125.0, chg_yi: 4.5 },
    ],
    latest: { date: '2026-11-27', balance_yi: 3125.0, chg_yi: 4.5, chg_5d_yi: -3.7 },
  },
  calendar_30d: {
    range: { start: '2026-11-29', end: '2026-12-29' },
    revenue_deadline: { id: 'twrev-2026-12', date: '2026-12-10', title: '11月合併營收公告截止日', category: 'revenue', importance: 3 },
    events: [
      { id: 'fomc-12', date: '2026-12-10', title: 'FOMC 利率決策會議', category: 'macro', importance: 3 },
    ],
    ex_dividends: [
      { date: '2026-12-08', symbol: '5521', name: '工信', kind: '除息', cash_dividend: 0.85, stock_dividend: 0, market: 'TWSE' },
      { date: '2026-12-12', symbol: '2330', name: '台積電', kind: '除息', cash_dividend: 4.5, stock_dividend: 0, market: 'TWSE' },
    ],
  },
  news: [
    { title: '台股穩站 39,000 點之上 外資回補權值電子股', link: 'https://example.com/n1', source: '經濟日報', published: '2026-11-27' },
  ],
  us_pulse: [
    { symbol: '^SOX', label: '費城半導體', close: 5120.4, change_pct: 1.45 },
    { symbol: '^VIX', label: '恐慌指數 VIX', close: 14.8, change_pct: -3.2 },
  ],
  sectors: {
    date: '2026-11-27',
    top: [{ id: 'semi', name: '半導體', pct_change: 1.85 }],
    bottom: [{ id: 'auto', name: '汽車工業', pct_change: -1.12 }],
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
  inst_5d: {
    days: [{ date: '2026-11-27', foreign_lots: 680, trust_lots: 0, dealer_lots: 45, total_lots: 725 }],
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
    flags: [
      { label: '月營收年增', value: '+24.5%', tone: 'good', note: '年增雙位數屬動能強' },
    ],
  },
  calendar_30d: {
    ex_dividends: [{ date: '2026-12-08', market: 'TWSE', cash_dividend: 0.85, stock_dividend: 0 }],
    revenue_deadlines: [{ date: '2026-12-10', title: '11月合併營收公告截止日' }],
    events: [{ date: '2026-12-10', title: '工信 法說會', matched_stock: true }],
  },
  news: {
    buzz_score: 68,
    buzz_level: '偏熱',
    sentiment_label: '偏多',
    ptt_posts: [{ title: '[標的] 5521 工信 公共工程概念股', date: '11/27' }],
    news_articles: [{ title: '工信在手訂單創高 Q4 入帳旺季', published: '2026-11-27', link: 'https://example.com/s1' }],
    finance_articles: [],
  },
}

test('雙主頁架構：/ 進入大盤一頁通、精簡側邊欄、除權息跳轉個股看盤台 4 分頁與手機響應式', async ({ page }) => {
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

  // 1. 驗證大盤一頁通核心區塊與真實格式化數值
  await expect(page.getByTestId('market-hub-page')).toBeVisible()
  await expect(page.getByTestId('mh-taiex-quote')).toContainText('39,308.08')
  await expect(page.getByTestId('mh-tpex-quote')).toContainText('285.77')
  await expect(page.getByTestId('mh-lights-summary')).toContainText('站上年線(偏多)')
  await expect(page.getByTestId('mh-lights-summary')).toContainText('極端淨空')
  await expect(page.getByTestId('mh-levels-card')).toContainText('月線 (MA20)')
  await expect(page.getByTestId('mh-spot-card')).toContainText('+115.2 億')
  await expect(page.getByTestId('mh-futures-card')).toContainText('-34,500 口')

  // AI 重點整理按鈕
  await page.getByTestId('mh-news-ai-btn').click()
  await expect(page.getByTestId('mh-news-ai-box')).toContainText('電子權值領漲')

  // 自選股過濾切換（僅 2330 符合）
  await page.getByTestId('mh-cal-watch-filter').click()
  await expect(page.getByTestId('mh-calendar-card')).toContainText('2330')
  await page.getByTestId('mh-cal-watch-filter').click()

  // 2. 驗證精簡側邊欄（頂部雙主頁 + 3個釘選 + 5大舊組全數預設收合）
  const hubs = page.getByTestId('sidebar-hubs')
  await expect(hubs).toContainText('大盤一頁通')
  await expect(hubs).toContainText('個股看盤台')
  await expect(page.getByTestId('sidebar-pinned').locator('.nav-item')).toHaveCount(3)
  for (const gid of ['decision', 'stock', 'rotation', 'risk', 'other']) {
    const toggle = page.getByTestId(`sidebar-group-${gid}`).locator('.nav-group-toggle')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  }

  // 3. 點擊行事曆除權息股票 5521 跳轉到個股看盤台并切換 4 分頁
  await page.getByTestId('cal-stock-link').first().click()
  await expect(page).toHaveURL(/\/ignition-desk\?symbol=5521/)
  const extrasCard = page.getByTestId('stock-extras-card')
  await expect(extrasCard).toBeVisible()
  await expect(page.getByTestId('extras-pane-inst')).toContainText('+1,250 張')
  await expect(page.getByTestId('extras-pane-inst')).toContainText('44.2%')

  await page.getByTestId('extras-tab-levels').click()
  await expect(page.getByTestId('extras-pane-levels')).toContainText('年線 (EMA200)')
  await expect(page.getByTestId('extras-alert-link')).toBeVisible()

  await page.getByTestId('extras-tab-cal').click()
  await expect(page.getByTestId('extras-pane-cal')).toContainText('本股除權息預告')

  await page.getByTestId('extras-tab-news').click()
  await expect(page.getByTestId('extras-pane-news')).toContainText('工信在手訂單創高')

  // 4. 手機視口 390×844 無水平溢位且無 JS 錯誤
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.getByTestId('market-hub-page')).toBeVisible()
  const mhOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(mhOverflow).toBeLessThanOrEqual(2)

  await page.goto('/ignition-desk?symbol=5521')
  await expect(page.getByTestId('stock-extras-card')).toBeVisible()
  const deskOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(deskOverflow).toBeLessThanOrEqual(2)

  expect(errors).toEqual([])
})
