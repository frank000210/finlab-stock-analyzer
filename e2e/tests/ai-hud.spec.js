// @ts-check
const { test, expect } = require('@playwright/test')

test('AI 戰情室 HUD：載入 16:9 戰情室、切換標的、盤中模擬、轉折紀錄與刪除清理', async ({ page }) => {
  const consoleErrors = []
  const pageErrors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text()
      // PageCounter 未登入時向 /api/v1/analytics/pageviews/* 取數會回 401（全站預期行為）
      if (!txt.includes('401')) consoleErrors.push(txt)
    }
  })
  page.on('pageerror', (err) => pageErrors.push(String(err)))

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/ai-hud')

  await expect(page.getByTestId('ai-hud-page')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('hud-starburst-core')).toBeVisible()
  await expect(page.getByTestId('hud-intraday-chart')).toBeVisible()
  await expect(page.getByTestId('hud-turning-panel')).toBeVisible()
  await expect(page.getByTestId('hud-specialists-strip')).toBeVisible()

  // 1. 觀察名單即時量價至少顯示一檔標的
  const tapeRows = page.locator('[data-testid^="tape-row-"]')
  await expect(tapeRows.first()).toBeVisible({ timeout: 20_000 })

  // 2. 開啟盤中模擬演練並跳一盤
  await page.getByTestId('hud-simulate-toggle').click()
  await expect(page.getByTestId('hud-market-status')).toContainText('盤中模擬演練', { timeout: 15_000 })
  await page.getByTestId('hud-simulate-step').click()

  // 3. 切換觀察名單第二檔股票
  if ((await tapeRows.count()) >= 2) {
    await tapeRows.nth(1).click()
  }

  // 4. 拖動總資金滑桿確認 2×ATR 停損與張數試算不報錯
  const lotsBefore = await page.getByTestId('hud-max-lots').textContent()
  await page.getByTestId('hud-capital-slider').fill('500')
  await page.getByTestId('hud-capital-slider').dispatchEvent('change')
  const lotsAfter = await page.getByTestId('hud-max-lots').textContent()
  expect(lotsAfter).not.toBe('')
  expect(lotsBefore).not.toBe('')

  // 5. 記錄一筆向上轉折並立即刪除清理，確保不留測試垃圾資料
  await page.getByTestId('record-up-turn-btn').click()
  await expect(page.getByTestId('tp-feedback')).toContainText('已記錄', { timeout: 15_000 })
  const delBtn = page.locator('[data-testid^="delete-tp-"]').first()
  await expect(delBtn).toBeVisible()
  await delBtn.click()
  await expect(page.getByTestId('tp-feedback')).toContainText('已刪除', { timeout: 15_000 })

  // 6. 桌機無水平溢位與零錯誤
  const desktopOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(desktopOverflow).toBe(false)

  // 7. 手機版 390×844 無水平溢位
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(200)
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(mobileOverflow).toBe(false)

  expect(consoleErrors).toEqual([])
  expect(pageErrors).toEqual([])
})
