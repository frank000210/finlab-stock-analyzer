// @ts-check
const { test, expect } = require('@playwright/test')
const { getAdminToken } = require('../helpers/admin-token')

test('未登入管理員開啟 /trade-approval 顯示 Google 驗證鎖定且 API 回 401', async ({ page, request }) => {
  const unauthResp = await request.get('/api/v1/auto-trade/overview')
  expect(unauthResp.status()).toBe(401)

  await page.goto('/trade-approval')
  await expect(page.getByTestId('auto-trade-login-gate')).toBeVisible()
  await expect(page.getByTestId('google-login-btn')).toBeVisible()
})

test('管理員登入 /trade-approval 顯示模擬模式、三道硬風控與 AI 提案流程', async ({ page, request }) => {
  const token = await getAdminToken(request)
  const headers = { 'X-Admin-Token': token }

  // 驗證硬風控攔截（非白名單 2330 / 單筆超額 / 缺少停損）
  const badSymbol = await request.post('/api/v1/auto-trade/orders/manual', {
    headers,
    data: { symbol: '2330', condition_op: '<=', trigger_price: 1000, quantity: 50, stop_loss_price: 950 },
  })
  expect(badSymbol.status()).toBe(400)

  const overCap = await request.post('/api/v1/auto-trade/orders/manual', {
    headers,
    data: { symbol: '0050', condition_op: '<=', trigger_price: 200, quantity: 1000, stop_loss_price: 190 },
  })
  expect(overCap.status()).toBe(400)

  const noStop = await request.post('/api/v1/auto-trade/orders/manual', {
    headers,
    data: { symbol: '3041', condition_op: '<=', trigger_price: 28, quantity: 1000 },
  })
  expect(noStop.status()).toBe(400)

  // 產生 AI 盤前提案並開啟頁面驗證 UI
  const genResp = await request.post('/api/v1/auto-trade/proposals/generate', { headers })
  expect(genResp.ok()).toBe(true)

  await page.addInitScript(({ adminToken }) => {
    localStorage.setItem('admin_token', adminToken)
    localStorage.setItem('admin_user', JSON.stringify({
      is_admin: true,
      email: 'frank210@gmail.com',
      name: 'Frank',
      avatar: '',
    }))
  }, { adminToken: token })

  const pageErrors = []
  const badApiResponses = []
  page.on('pageerror', (err) => pageErrors.push(err.message))
  page.on('response', (res) => {
    if (res.url().includes('/api/v1/auto-trade/') && res.status() >= 400) {
      badApiResponses.push(`${res.status()} ${res.url()}`)
    }
  })

  await page.goto('/trade-approval')
  await expect(page.getByTestId('sim-mode-badge')).toContainText('SIMULATION')
  await expect(page.getByTestId('pc-heartbeat-pill')).toBeVisible()
  await expect(page.getByTestId('kill-switch-btn')).toBeVisible()
  await expect(page.getByTestId('risk-config-bar')).toContainText('0050')
  await expect(page.getByTestId('risk-config-bar')).toContainText('3041')
  await expect(page.getByTestId('risk-config-bar')).toContainText('2498')
  await expect(page.getByTestId('pending-card-0050')).toBeVisible()

  // 測試 3 大分頁切換
  await page.getByTestId('tab-armed').click()
  await expect(page.getByTestId('panel-armed')).toBeVisible()
  await page.getByTestId('tab-ledger').click()
  await expect(page.getByTestId('panel-ledger')).toBeVisible()
  await page.getByTestId('tab-pending').click()

  // 測試無水平溢位與零 Page Error / Auto-Trade API Error
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflow).toBe(false)
  expect(pageErrors).toEqual([])
  expect(badApiResponses).toEqual([])
})
