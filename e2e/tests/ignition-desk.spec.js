// @ts-check
const { test, expect } = require('@playwright/test')

function buildFakeChart(base = 11.15) {
  const candles = []
  const ema200 = []
  const ssl = []
  const qqe = []
  const start = new Date('2026-07-01T00:00:00Z')
  for (let i = 0; i < 60; i++) {
    const d = new Date(start.getTime() + i * 86400_000).toISOString().slice(0, 10)
    const c = Number((base - 0.5 + Math.sin(i / 4) * 0.4 + i * 0.01).toFixed(2))
    candles.push({
      time: d,
      open: Number((c - 0.1).toFixed(2)),
      high: Number((c + 0.2).toFixed(2)),
      low: Number((c - 0.25).toFixed(2)),
      close: c,
      volume: 2762,
    })
    ema200.push({ time: d, value: Number((base + 1.2 - i * 0.007).toFixed(2)) })
    ssl.push({ time: d, value: Number((c - 0.18).toFixed(2)), state: i > 45 ? 'bull' : 'bear' })
    qqe.push({
      time: d,
      value: Number((Math.sin(i / 5) * 18).toFixed(2)),
      state: i > 50 && i < 57 ? 'bull' : 'neutral',
      label: i > 50 && i < 57 ? '藍柱多頭' : '灰柱盤整',
    })
  }
  const boxSlice = candles.slice(-30)
  return {
    candles,
    ema200,
    ssl,
    qqe,
    box_support_line: boxSlice.map(b => ({ time: b.time, value: 10.10 })),
    box_resistance_line: boxSlice.map(b => ({ time: b.time, value: 11.65 })),
    markers: [{ time: candles[52].time, kind: 'ignition', text: '點火' }],
  }
}

const FAKE_SCAN = {
  as_of: '2026-11-27',
  market: {
    taiex: { label: '加權', symbol: '^TWII', close: 39308, change_pct: 0.4 },
    tpex: { label: '櫃買', symbol: '^TWOII', close: 285.77, change_pct: -1.4 },
    regime: 'defense',
    badge: '空頭警戒・建議風險 ≤ 1%',
    suggested_risk_pct: 1.0,
    tone: 'bear',
  },
  funnel: { active: 576, drawdown: 280, box: 23, ssl: 3, chip: 3, ignited: 1 },
  items: [
    {
      symbol: '5521',
      name: '工信',
      as_of: '2026-11-27',
      close: 11.15,
      prev_close: 11.40,
      change: -0.25,
      change_pct: -2.19,
      drawdown_pct: 60.2,
      box_support: 10.10,
      box_resistance: 11.65,
      box_amp_pct: 15.3,
      avg_vol_lots: 2762,
      ema200: 11.92,
      ema200_gap_pct: 6.9,
      stop_price: 9.90,
      stop_dist_pct: -11.2,
      safe_buy_cap: 11.00,
      ssl_state: 'bull',
      ssl_label: '多頭(藍)',
      ssl_summary: '多頭 (近3日翻多)',
      qqe_value: 4.6,
      qqe_state: 'neutral',
      qqe_label: '灰柱盤整',
      gates: [
        { key: 'box', title: '1. 右下角橫盤箱型', passed: true, detail: '距離回檔 60.2% · 30日箱幅 15.3%' },
        { key: 'chip', title: '2. 籌碼積累', passed: true, detail: '400張大戶 +2.16% · 20日法人買超 9天' },
        { key: 'ssl', title: '3. SSL 趨勢翻多', passed: true, detail: '多頭 (近3日翻多)' },
        { key: 'qqe', title: '4. QQE 動能點火', passed: false, detail: '灰柱盤整 (+4.6)' },
      ],
      gates_passed: 3,
      stage_label: '蓄勢待發',
      ai_tier: 'mid',
      is_ignited: false,
    },
    {
      symbol: '2548',
      name: '華固',
      as_of: '2026-11-27',
      close: 93.70,
      prev_close: 93.30,
      change: 0.40,
      change_pct: 0.43,
      drawdown_pct: 25.8,
      box_support: 88.0,
      box_resistance: 98.4,
      box_amp_pct: 11.8,
      avg_vol_lots: 1576,
      ema200: 104.2,
      ema200_gap_pct: 11.2,
      stop_price: 86.24,
      stop_dist_pct: -7.96,
      safe_buy_cap: 95.82,
      ssl_state: 'bull',
      ssl_label: '多頭(藍)',
      ssl_summary: '多頭 (近2日翻多)',
      qqe_value: 9.4,
      qqe_state: 'bull',
      qqe_label: '藍柱多頭',
      gates: [
        { key: 'box', title: '1. 右下角橫盤箱型', passed: true, detail: '距離回檔 25.8% · 30日箱幅 11.8%' },
        { key: 'chip', title: '2. 籌碼積累', passed: true, detail: '400張大戶 +1.10% · 20日法人買超 10天' },
        { key: 'ssl', title: '3. SSL 趨勢翻多', passed: true, detail: '多頭 (近2日翻多)' },
        { key: 'qqe', title: '4. QQE 動能點火', passed: true, detail: '藍柱多頭 (+9.4)' },
      ],
      gates_passed: 4,
      stage_label: '滿分點火',
      ai_tier: 'high',
      is_ignited: true,
    },
  ],
}

test('四關看盤台 /ignition-desk：三欄佈局、雙圖表、四關檢核、部位風控精準計算與手機響應式', async ({ page }) => {
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))

  await page.addInitScript(() => {
    localStorage.setItem('portfolio_heat_account', '300000')
    localStorage.setItem('finlab_ignition_risk_pct', '2')
  })

  await page.route('**/api/v1/settings', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }))
  await page.route('**/api/v1/analytics/pageview', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) }))
  await page.route('**/api/v1/ignition-desk/scan*', r => r.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: FAKE_SCAN }),
  }))
  await page.route('**/api/v1/ignition-desk/detail/*', r => {
    const url = new URL(r.request().url())
    const sym = url.pathname.split('/').pop()
    const item = FAKE_SCAN.items.find(i => i.symbol === sym) || FAKE_SCAN.items[0]
    r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { ...item, period: url.searchParams.get('period') || '1d', chart: buildFakeChart(item.close) } }),
    })
  })

  await page.goto('/ignition-desk')

  // 頂部大盤狀態與建議風險
  await expect(page.getByTestId('idx-taiex')).toContainText('39,308')
  await expect(page.getByTestId('idx-tpex')).toContainText('285.77')
  await expect(page.getByTestId('regime-pill')).toContainText('空頭警戒・建議風險 ≤ 1%')

  // 左欄四分頁、漏斗與候選卡
  await expect(page.getByTestId('tab-watch')).toContainText('觀察 (2)')
  await expect(page.getByTestId('tab-ignited')).toContainText('點火 (1)')
  await expect(page.getByTestId('desk-funnel')).toContainText('活躍 576 ▸ 跌幅 280 ▸ 箱型 23')

  // 右欄四關檢核與部位風控計算機對照附圖 2 精確數值
  await expect(page.getByTestId('gates-checklist-card')).toContainText('3 / 4 蓄勢待發')
  await expect(page.getByTestId('gate-box')).toContainText('達標')
  await expect(page.getByTestId('gate-qqe')).toContainText('未達標')
  await expect(page.getByTestId('wide-stop-banner')).toContainText('安全買進上限：11.00')
  await expect(page.getByTestId('calc-rr-pill')).toContainText('風報比 1 : 0.6')
  await expect(page.getByTestId('calc-shares')).toContainText('4,800 股 (4.80 張)')
  await expect(page.getByTestId('calc-invested')).toContainText('$53,520 (17.8%)')
  await expect(page.getByTestId('calc-profit')).toContainText('+$3,696')
  await expect(page.getByTestId('calc-loss')).toContainText('-$6,000')

  // 切換目標停利模式為 2R
  await page.getByRole('button', { name: '2R', exact: true }).click()
  await expect(page.getByTestId('calc-rr-pill')).toContainText('風報比 1 : 2')

  // 中欄 Lightweight Charts 主副圖 canvas 正常繪製 + 放大圖表切換
  await expect.poll(async () => {
    const b1 = await page.locator('[data-testid="ignition-main-chart"] canvas').first().boundingBox()
    const b2 = await page.locator('[data-testid="ignition-qqe-chart"] canvas').first().boundingBox()
    return Boolean(b1 && b1.height > 150 && b2 && b2.height > 80)
  }).toBeTruthy()
  await page.getByTestId('tf-1w').click()
  await page.getByTestId('chart-expand-btn').click()
  await expect(page.locator('.charts-card-wrap.is-expanded')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.charts-card-wrap.is-expanded')).toHaveCount(0)

  // 寫入交易日誌後，持股分頁數即時 +1
  await page.getByTestId('save-journal-btn').click()
  await expect(page.getByTestId('journal-saved-msg')).toContainText('已寫入交易日誌：5521')
  await expect(page.getByTestId('tab-holding')).toContainText('持股 (1)')

  // 點擊左側 2548 華固切換標的
  await page.getByTestId('stock-card-2548').click()
  await expect(page.getByTestId('gates-checklist-card')).toContainText('4 / 4 滿分點火')

  // 手機視口 390×844 無水平溢位且無 JS 錯誤
  await page.setViewportSize({ width: 390, height: 844 })
  const mob = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    cw: document.documentElement.clientWidth,
  }))
  expect(mob.sw).toBeLessThanOrEqual(mob.cw)
  expect(errors).toEqual([])
})
