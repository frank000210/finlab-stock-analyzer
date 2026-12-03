// @ts-check
const { test, expect } = require('@playwright/test')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const DASH_ROOT = path.resolve(__dirname, '../../agent-dashboard')
const MOBILE_VIEWPORT = { width: 390, height: 844 }

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
}

/** 建立自給自足的模擬 agent-dashboard 伺服器（含 /spline 與 MongoDB API Mock） */
function createDashboardServer() {
  const rawJson = fs.readFileSync(path.join(DASH_ROOT, 'dashboard-data.json'), 'utf8')
  const stateData = JSON.parse(rawJson)
  const sockets = new Set()

  const server = http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
      const pathname = decodeURIComponent(reqUrl.pathname)

      if (pathname === '/api/auth/status') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ writeProtected: false, unlocked: true, storage: 'local' }))
        return
      }

      if (pathname === '/api/state') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(rawJson)
        return
      }

      if (pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        })
        res.write(`event: hello\ndata: ${JSON.stringify({ revision: stateData.meta.revision })}\n\n`)
        return
      }

      const reportMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/report$/)
      if (reportMatch) {
        const taskId = decodeURIComponent(reportMatch[1])
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(
          JSON.stringify({
            taskId,
            title: `${taskId} 驗證報告`,
            filePath: `agent-dashboard/reports/${taskId}.md`,
            markdown: `# ${taskId} 驗收紀錄\n\n- 確認獨立 Spline 3D 儀表板可開啟 MongoDB 報告。\n- 包含 **表格** 檢查：\n\n| 項目 | 狀態 |\n|---|---|\n| Spline 階段 | Pass |`,
          }),
        )
        return
      }

      let rel = pathname.replace(/^\/+/, '')
      if (!rel) rel = 'index.html'
      if (rel === 'spline') rel = 'spline.html'

      const filePath = path.resolve(DASH_ROOT, rel)
      const relCheck = path.relative(DASH_ROOT, filePath)
      if (relCheck.startsWith('..') || path.isAbsolute(relCheck) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not Found')
        return
      }

      const ext = path.extname(filePath).toLowerCase()
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      })
      res.end(fs.readFileSync(filePath))
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(String(err))
    }
  })

  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })

  return {
    server,
    stateData,
    closeAll: () =>
      new Promise((resolve) => {
        for (const s of sockets) s.destroy()
        server.close(resolve)
      }),
  }
}

/** 離線攔截外網（確保不依賴 Spline CDN 與網路） */
async function setupOfflineRoutes(page) {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/|localhost(?::\d+)?\/).*/, (route) =>
    route.abort(),
  )
}

test.describe('獨立 Spline 3D 工作儀表板 (/spline) 煙霧測試', () => {
  /** @type {ReturnType<typeof createDashboardServer>} */
  let ctx
  let baseUrl = ''

  test.beforeAll(async () => {
    ctx = createDashboardServer()
    await new Promise((resolve, reject) => {
      ctx.server.once('error', reject)
      ctx.server.listen(0, '127.0.0.1', resolve)
    })
    const addr = ctx.server.address()
    if (!addr || typeof addr === 'string') {
      throw new Error('無法取得暫時伺服器連接埠')
    }
    baseUrl = `http://127.0.0.1:${addr.port}`
  })

  test.afterAll(async () => {
    if (ctx) await ctx.closeAll()
  })

  test('/spline 預設 3D Agent 實景、演練派工流、11 位成員連動與雙模式切換皆正常', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/spline`)
    await expect(page.locator('h1')).toContainText('Spline 3D 工作儀表板')

    // 確認完全獨立，不包含舊版 SimuLab / 像素 / 手帳舞台元素
    await expect(page.locator('#lab-canvas')).toHaveCount(0)
    await expect(page.locator('#btn-style-lab')).toHaveCount(0)
    await expect(page.locator('#btn-style-pixel')).toHaveCount(0)
    await expect(page.locator('#btn-style-notebook')).toHaveCount(0)

    // 預設應為 studio3d 模式且畫布可見
    const stageCard = page.locator('#sp-stage-card')
    await expect(stageCard).toBeVisible()
    await expect(stageCard).toHaveAttribute('data-stage-mode', 'studio3d')
    await expect(page.locator('#sp-studio-canvas')).toBeVisible()

    // 測試「演練派工流」與「切換活躍管線」
    const demoBtn = page.locator('#sp-btn-demo')
    await expect(demoBtn).toBeVisible()
    await demoBtn.click()
    await expect(demoBtn).toHaveText('⏹ 停止演練')
    await expect(page.locator('#sp-demo-banner')).toBeVisible()
    await demoBtn.click()
    await expect(demoBtn).toHaveText('🚶 演練派工流')
    await expect(page.locator('#sp-demo-banner')).toBeHidden()

    const pipesBtn = page.locator('#sp-btn-active-pipes')
    await pipesBtn.click()
    await expect(pipesBtn).toHaveText('⚡ 只看活躍管線')
    await pipesBtn.click()
    await expect(pipesBtn).toHaveText('⚡ 全部管線')

    // 驗證 11 位成員與軟陶圓頭像渲染完整、點擊焦點篩選與「全局視角」重設
    const expectedAgents = ctx.stateData.agents.length
    expect(expectedAgents).toBe(11)
    await expect(page.locator('#sp-agent-list .sp-agent-pill')).toHaveCount(expectedAgents)
    await expect(page.locator('#sp-agent-list .sp-agent-pill img.avatar-clay')).toHaveCount(expectedAgents)
    const splineAvatarsOk = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#sp-agent-list img.avatar-clay')).every((img) => img.complete && img.naturalWidth > 0)
    )
    expect(splineAvatarsOk).toBe(true)
    await expect(page.locator('#sp-stat-members')).toHaveText(`👥 ${expectedAgents} 位成員`)
    await expect(page.locator('#sp-agent-list')).toContainText('實習生-TONG')
    await expect(page.locator('#sp-3d-overlay')).not.toContainText('TONG-TONG')

    const firstAgent = page.locator('#sp-agent-list .sp-agent-pill[data-agent-id="foreman"]')
    await firstAgent.click()
    await expect(firstAgent).toHaveClass(/selected/)
    await expect(page.locator('#sp-inspector')).toBeVisible()
    await expect(page.locator('#sp-inspector')).toContainText('工頭')
    await page.locator('#sp-btn-reset-cam').click()
    await expect(page.locator('#sp-inspector')).toBeHidden()

    // 收合／展開成員列
    await page.locator('#sp-btn-dock-toggle').click()
    await expect(page.locator('#sp-agent-list')).toBeHidden()
    await page.locator('#sp-btn-dock-toggle').click()
    await expect(page.locator('#sp-agent-list')).toBeVisible()

    // 開啟設定視窗、切換為原生 .splinecode 模式、阻擋無效 URL、記憶自訂 URL 與重設回 studio3d
    await page.locator('#sp-btn-spline-config').click()
    const spModal = page.locator('#sp-spline-modal')
    await expect(spModal).toBeVisible()

    await page.locator('.sp-preset-btn[data-sp-preset="robot"]').click()
    await expect(page.locator('.sp-preset-btn[data-sp-preset="robot"]')).toHaveClass(/is-active/)
    await expect(stageCard).toHaveAttribute('data-stage-mode', 'spline-url')
    expect(await page.evaluate(() => localStorage.getItem('frank.splineDash.splineUrl.v1'))).toBe(
      'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode',
    )

    await page.locator('#sp-custom-url').fill('javascript:alert(1)')
    await page.locator('#sp-spline-form button[type="submit"]').click()
    await expect(page.locator('#sp-url-error')).toBeVisible()
    await expect(spModal).toBeVisible()

    const customSplineUrl = 'https://prod.spline.design/LEvjG3OETYd2GsRw/scene.splinecode'
    await page.locator('#sp-custom-url').fill(customSplineUrl)
    await page.locator('#sp-spline-form button[type="submit"]').click()
    await expect(spModal).toBeHidden()
    expect(await page.evaluate(() => localStorage.getItem('frank.splineDash.splineUrl.v1'))).toBe(customSplineUrl)

    // 深／淺主題切換（預設暖米白淺色）並於重整後保留
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light')
    await page.locator('#sp-btn-theme').click()
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark')
    expect(await page.evaluate(() => localStorage.getItem('frank.splineDash.theme.v2'))).toBe('dark')

    await page.reload()
    await expect(stageCard).toHaveAttribute('data-stage-mode', 'spline-url')
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark')
    expect(await page.evaluate(() => localStorage.getItem('frank.splineDash.splineUrl.v1'))).toBe(customSplineUrl)

    // 點擊重設按鈕切回預設 3D Agent 實景模式
    await page.locator('#sp-btn-stage-config').click()
    await page.locator('#sp-btn-reset-url').click()
    expect(await page.evaluate(() => localStorage.getItem('frank.splineDash.splineUrl.v1'))).toBeNull()
    await expect(stageCard).toHaveAttribute('data-stage-mode', 'studio3d')
    await page.locator('#sp-btn-modal-done').click()
    await expect(spModal).toBeHidden()

    // 點擊具報告任務開啟報告 Modal
    const reportBtn = page.locator('[data-report-task-id="T-005"]')
    await expect(reportBtn).toBeVisible()
    await reportBtn.click()
    const reportModal = page.locator('#sp-report-modal')
    await expect(reportModal).toBeVisible()
    await expect(page.locator('#sp-report-body')).toContainText('確認獨立 Spline 3D 儀表板可開啟 MongoDB 報告')
    await page.locator('#sp-report-close-btn').click()
    await expect(reportModal).toBeHidden()

    // 手機寬度 390×844 無水平溢位
    await page.setViewportSize(MOBILE_VIEWPORT)
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)

    expect(errors).toEqual([])
  })

  test('/spline.html 直接路徑與主頁 🏛️ 3D 軟陶實驗室預設及 🏺 軟陶微縮棚切換皆正常', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/spline.html`)
    await expect(page.locator('h1')).toContainText('Spline 3D 工作儀表板')

    await page.goto(`${baseUrl}/`)
    await expect(page.locator('a[href="/spline"]')).toBeVisible()
    await expect(page.locator('#btn-style-lab')).toBeVisible()
    await expect(page.locator('#btn-style-clay')).toBeVisible()
    await expect(page.locator('#btn-style-pixel')).toBeVisible()
    await expect(page.locator('#btn-style-notebook')).toBeVisible()

    // 預設應為 3D 軟陶實驗室（lab + 暖燕麥淺色 light）
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-style'))).toBe('lab')
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('light')
    await expect(page.locator('#lab-stage-wrap')).toBeVisible()
    await expect(page.locator('#lab-canvas')).toBeVisible()
    await expect(page.locator('#jarvis-wall')).toBeVisible()
    await expect(page.locator('#lab-overlay')).not.toContainText('TONG-TONG')

    // 測試主頁 3D 軟陶實驗室演練派工流按鈕與橫幅
    const labDemoBtn = page.locator('#btn-lab-demo')
    await expect(labDemoBtn).toBeVisible()
    await labDemoBtn.click()
    await expect(labDemoBtn).toHaveText('⏹ 停止演練')
    await expect(page.locator('#lab-demo-banner')).toBeVisible()
    await labDemoBtn.click()
    await expect(labDemoBtn).toHaveText('🚶 演練派工流')
    await expect(page.locator('#lab-demo-banner')).toBeHidden()

    // 自動漫遊鏡頭開關
    const tourBtn = page.locator('#btn-lab-tour')
    await tourBtn.click()
    await expect(tourBtn).toHaveText('⏹ 停止漫遊')
    await tourBtn.click()
    await expect(tourBtn).toHaveText('🎥 自動漫遊')

    // 切換深色暖光與切換至 🏺 軟陶微縮棚（確認 11 位軟陶圖資載入完整）
    await page.locator('#pixel-theme-btn').click()
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe('dark')
    await page.locator('#btn-style-clay').click()
    await expect(page.locator('#clay-stage-wrap')).toBeVisible()
    await expect(page.locator('#clay-stage-wrap .clay-unit')).toHaveCount(11)
    const clayImgsOk = await page.evaluate(() =>
      Array.from(document.querySelectorAll('#clay-stage-wrap img.clay-figurine-img')).every((img) => img.complete && img.naturalWidth > 0)
    )
    expect(clayImgsOk).toBe(true)

    // 切回 3D 軟陶實驗室並驗證手機寬度 390×844 無水平溢位
    await page.locator('#btn-style-lab').click()
    await expect(page.locator('#lab-stage-wrap')).toBeVisible()
    await page.setViewportSize(MOBILE_VIEWPORT)
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)

    expect(errors).toEqual([])
  })
})
