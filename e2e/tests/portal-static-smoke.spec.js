// @ts-check
const { test, expect } = require('@playwright/test')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const PORTAL_ROOT = path.resolve(__dirname, '../../deploy/portal')
const BASE_HOST = 'example.test'
const THEME_KEY = 'finlab.colorTheme.v1'
const THEMES = ['notebook', 'dark', 'solarized', 'nord', 'dracula', 'gruvbox']
const MOBILE_VIEWPORT = { width: 390, height: 844 }

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.srt': 'text/plain; charset=utf-8',
  '.vtt': 'text/vtt; charset=utf-8',
}

const CORE_PAGES = [
  { name: '入口頁', path: '/' },
  { name: '知識分享目錄', path: '/share/' },
  { name: 'Antigravity 實戰教學', path: '/share/antigravity-guide/' },
  { name: '數學讀書法課程頁', path: '/share/math-study-method/' },
  { name: '晨興聖言製作教學', path: '/share/morning-revival-guide/' },
  { name: '晨興聖言', path: '/morning-revival/' },
]

/** 建立自給自足的暫時靜態伺服器，模擬 Caddy templates 替換 {{env "BASE_HOST"}} */
function createPortalServer() {
  return http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
      if (req.method === 'POST' && reqUrl.pathname === '/api/public/inquiries') {
        let rawBody = ''
        req.on('data', (chunk) => { rawBody += chunk })
        req.on('end', () => {
          try {
            const body = JSON.parse(rawBody || '{}')
            const email = String(body.email || '').trim()
            const name = String(body.name || '').trim()
            const message = String(body.message || '').trim()
            if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || message.length < 5) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
              res.end(JSON.stringify({ detail: '欄位驗證失敗' }))
              return
            }
            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({
              ok: true,
              id: 'INQ-TEST-0001',
              message: `已收到您的合作洽談（編號 INQ-TEST-0001），將於 1～2 個工作天內回覆至 ${email}。`,
            }))
          } catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({ detail: 'JSON 格式錯誤' }))
          }
        })
        return
      }
      const relPath = decodeURIComponent(reqUrl.pathname).replace(/^\/+/, '')
      let filePath = path.resolve(PORTAL_ROOT, relPath)

      const relCheck = path.relative(PORTAL_ROOT, filePath)
      if (relCheck.startsWith('..') || path.isAbsolute(relCheck)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Forbidden')
        return
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html')
      }

      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
        res.end('Not Found')
        return
      }

      const ext = path.extname(filePath).toLowerCase()
      const contentType = MIME_TYPES[ext] || 'application/octet-stream'

      if (ext === '.html') {
        const html = fs.readFileSync(filePath, 'utf8')
          .replaceAll('{{env "BASE_HOST"}}', BASE_HOST)
        res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-store' })
        res.end(html)
        return
      }

      const stat = fs.statSync(filePath)
      const range = req.headers.range
      if (range) {
        const m = String(range).match(/bytes=(\d+)-(\d*)/)
        const start = m ? parseInt(m[1], 10) : 0
        const end = m && m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
        })
        fs.createReadStream(filePath, { start, end }).pipe(res)
        return
      }

      const data = fs.readFileSync(filePath)
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': data.length,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
      })
      res.end(data)
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end(String(err))
    }
  })
}

const MOCK_VERSES = Array.from({ length: 60 }, (_, idx) => ({
  segment_code: idx + 1,
  content: `測試經文第 ${idx + 1} 節內容。`,
}))

/** 攔截所有外部請求，確保煙霧測試完全離線、不依賴外網 */
async function setupOfflineRoutes(page) {
  // 兜底：阻擋所有非本機請求（Playwright route 採後註冊優先，故先註冊兜底）
  await page.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/|localhost(?::\d+)?\/).*/, (route) =>
    route.abort(),
  )

  // 數學讀書法外部 KaTeX CDN：回空 200 避免依賴外網
  await page.route('https://cdn.jsdelivr.net/**', (route) => {
    const isCss = route.request().url().endsWith('.css')
    return route.fulfill({
      status: 200,
      contentType: isCss ? 'text/css; charset=utf-8' : 'application/javascript; charset=utf-8',
      body: '',
    })
  })

  // 入口頁服務健康檢查：回 200 模擬所有跨子網域服務正常
  await page.route(`https://*.${BASE_HOST}/**`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/plain; charset=utf-8',
      body: 'ok',
    }),
  )

  // Google Fonts（/portfolio/ 使用）：回空 200 CSS 避免離線請求失敗
  await page.route(/^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/css; charset=utf-8',
      body: '',
    }),
  )

  // 晨興聖言恢復本經文 API：回模擬 JSON，避免打外網
  await page.route('https://www.recoveryversion.com.tw/api/getVerses**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json; charset=utf-8',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(MOCK_VERSES),
    }),
  )
}

/** 等待各頁面主要內容渲染完成 */
async function waitPageReady(page, pagePath) {
  await expect(page.getByTestId('theme-picker-btn')).toBeVisible()
  if (pagePath === '/morning-revival/') {
    await expect(page.locator('#menu a[data-id]').first()).toBeAttached()
    await expect(page.locator('#content h2.week-title')).toBeVisible()
  }
}

test.describe('入口頁與靜態子站煙霧測試', () => {
  /** @type {http.Server} */
  let server
  let baseUrl = ''

  test.beforeAll(async () => {
    server = createPortalServer()
    await new Promise((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', resolve)
    })
    const addr = server.address()
    if (!addr || typeof addr === 'string') {
      throw new Error('無法取得暫時靜態伺服器連接埠')
    }
    baseUrl = `http://127.0.0.1:${addr.port}`
  })

  test.afterAll(async () => {
    if (!server) return
    await new Promise((resolve) => server.close(resolve))
  })

  test('入口頁 /：所有服務卡片存在、不殘留模板字面、健康檢查離線通過', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/`)
    await waitPageReady(page, '/')

    // 不殘留任何 Caddy 模板雙左大括號
    const html = await page.content()
    expect(html).not.toContain('{{')

    // 驗證全部 15 張字卡存在、連結已正確替換 BASE_HOST、且均含實景預覽圖與關鍵字標籤
    const expectedCards = [
      { title: 'FinLab 選股分析', href: `https://finlab.${BASE_HOST}/` },
      { title: 'FinLab 後台', href: `https://finlab.${BASE_HOST}/admin` },
      { title: 'Frank 個人作品集（公開版）', href: '/portfolio/' },
      { title: '企業顧問宣傳短片（3 風格試看）', href: '/portfolio-promos/' },
      { title: '電信系統 AI 重構實戰', href: '/telco-refactor/' },
      { title: 'AI Agent 18 堂課筆記', href: '/ai-agents/' },
      { title: '學習中心', href: `https://finlab.${BASE_HOST}/learn` },
      { title: '建站教學', href: `https://finlab.${BASE_HOST}/build-guide` },
      { title: '知識分享', href: '/share/' },
      { title: '晨興聖言', href: '/morning-revival/' },
      { title: 'JARVIS 自主進化與技能', href: '/share/jarvis-evolution/' },
      { title: '非工程師的 AI 實作筆記', href: '/share/ai-beginner-course/' },
      { title: '知識庫 kb-web', href: `https://kb.${BASE_HOST}/` },
      { title: 'Agent 工作儀表板', href: `https://dashboard.${BASE_HOST}/` },
      { title: 'Sprint 駕駛艙', href: `https://dashboard.${BASE_HOST}/sprint` },
      { title: '訂餐前台', href: `https://food.${BASE_HOST}/` },
      { title: '訂餐後台', href: `https://food-admin.${BASE_HOST}/admin/` },
    ]

    const cards = page.locator('a.card')
    await expect(cards).toHaveCount(expectedCards.length)

    for (const item of expectedCards) {
      const card = page.locator(`a.card[href="${item.href}"]`)
      await expect(card).toBeVisible()
      await expect(card).toContainText(item.title)
      await expect(card.locator('.kw-pill').first()).toBeVisible()
    }

    // 驗證全部 15 支預覽動畫與海報均可存取、且視訊盒尺寸正常
    const previewChecks = await page.evaluate(async () => {
      const vids = Array.from(document.querySelectorAll('a.card video.card-preview'))
      const results = []
      for (const v of vids) {
        const poster = v.getAttribute('poster') || ''
        const src = v.querySelector('source')?.getAttribute('src') || ''
        const rect = v.getBoundingClientRect()
        const pOk = poster ? (await fetch(poster)).ok : false
        const mOk = src ? (await fetch(src)).ok : false
        results.push({ poster, src, h: rect.height, pOk, mOk })
      }
      return results
    })
    expect(previewChecks).toHaveLength(expectedCards.length)
    expect(previewChecks.every((x) => x.pOk && x.mOk && x.h > 80)).toBe(true)

    // 健康檢查攔截回 200 後，全部狀態點變正常、移除 aria-hidden 盲點、提供無障礙文字
    await expect(page.locator('a.card .dot[aria-hidden="true"]')).toHaveCount(0)
    await expect(page.locator('a.card .dot.ok')).toHaveCount(expectedCards.length)
    await expect(page.locator('a.card .dot .sr-only')).toHaveCount(expectedCards.length)
    await expect(page.locator('a.card .dot .sr-only').first()).toHaveText('運作正常')
    await expect(page.locator('a.card .status-badge:visible')).toHaveCount(0)
    await expect(page.locator('#up-count')).toHaveText(`${expectedCards.length} / ${expectedCards.length}`)
    await expect(page.locator('#up-label')).toHaveText('全部服務正常')

    // 模擬單一服務異常，點擊便利貼「↻ 重測」驗證三重編碼（菱形＋紅字標籤＋無障礙文字）
    const retestBtn = page.locator('#retest-btn')
    await expect(retestBtn).toBeVisible()
    await expect(retestBtn).toContainText('重測')

    let failFood = true
    await page.route(`https://food.${BASE_HOST}/**`, (route) => {
      if (failFood) return route.abort()
      return route.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', body: 'ok' })
    })

    await retestBtn.click()
    const foodCard = page.locator(`a.card[href="https://food.${BASE_HOST}/"]`)
    await expect(foodCard.locator('.dot.down')).toBeVisible()
    await expect(foodCard.locator('.dot .sr-only')).toHaveText('暫時連不上')
    await expect(foodCard.locator('.status-badge')).toBeVisible()
    await expect(foodCard.locator('.status-badge')).toHaveText('連不上')
    await expect(page.locator('#up-count')).toHaveText(`${expectedCards.length - 1} / ${expectedCards.length}`)
    await expect(page.locator('#up-label')).toHaveText('1 個服務連不上')

    const downShape = await foodCard.locator('.dot.down').evaluate((el) => {
      const cs = getComputedStyle(el)
      return { transform: cs.transform, borderRadius: cs.borderRadius }
    })
    expect(downShape.transform).not.toBe('none')
    expect(downShape.borderRadius).not.toBe('50%')

    // 恢復正常後再次重測，所有燈號與摘要應恢復全部正常
    failFood = false
    await retestBtn.click()
    await expect(page.locator('a.card .dot.ok')).toHaveCount(expectedCards.length)
    await expect(page.locator('a.card .status-badge:visible')).toHaveCount(0)
    await expect(page.locator('#up-count')).toHaveText(`${expectedCards.length} / ${expectedCards.length}`)
    await expect(page.locator('#up-label')).toHaveText('全部服務正常')

    expect(errors).toEqual([])
  })

  test('知識分享目錄 /share/：目錄卡片與返回入口連結正常渲染，多行標題不壓住摘要', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/share/`)
    await waitPageReady(page, '/share/')

    expect(await page.content()).not.toContain('{{')
    await expect(page.locator('h1')).toHaveText('知識分享')
    await expect(page.locator('nav.crumbs a[href="/"]')).toBeVisible()

    const agyGuideCard = page.locator('a.card[href="/share/antigravity-guide/"]')
    await expect(agyGuideCard).toBeVisible()
    await expect(agyGuideCard).toContainText('Antigravity 零基礎實戰與工作儀表板')

    const guideCard = page.locator('a.card[href="/share/morning-revival-guide/"]')
    await expect(guideCard).toBeVisible()
    await expect(guideCard).toContainText('用 Antigravity 製作晨興聖言')

    const courseCard = page.locator('a.card[href="/share/math-study-method/"]')
    await expect(courseCard).toBeVisible()
    await expect(courseCard).toContainText('讀書方法分享 — 高等數學')

    // 模擬窄螢幕下 3 行長標題，驗證標題底部絕對不重疊下方摘要頂部
    await page.setViewportSize(MOBILE_VIEWPORT)
    const overlapCheck = await page.evaluate(() => {
      const title = document.querySelector('.card .title')
      const desc = document.querySelector('.card .desc')
      if (!title || !desc) return null
      title.textContent = '超長課程標題測試：微積分、高等微積分、線性代數與實數完備性系統化讀書與筆記整理方法完整示範'
      const tRect = title.getBoundingClientRect()
      const dRect = desc.getBoundingClientRect()
      return {
        titleHeight: tRect.height,
        titleBottom: tRect.bottom,
        descTop: dRect.top,
      }
    })
    expect(overlapCheck).not.toBeNull()
    expect(overlapCheck.titleHeight).toBeGreaterThan(50)
    expect(overlapCheck.titleBottom).toBeLessThanOrEqual(overlapCheck.descTop)

    expect(errors).toEqual([])
  })

  test('數學讀書法課程頁 /share/math-study-method/：目錄、便利貼、條目、浮動閱讀列與心智圖滑動提示', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/share/math-study-method/`)
    await waitPageReady(page, '/share/math-study-method/')

    expect(await page.content()).not.toContain('{{')
    await expect(page.locator('h1')).toHaveText('讀書方法分享 — 高等數學')
    await expect(page.locator('aside.sticky')).toBeVisible()
    await expect(page.locator('nav.toc a')).toHaveCount(6)
    expect(await page.locator('article.item').count()).toBeGreaterThanOrEqual(10)
    expect(await page.locator('.mapwrap svg').count()).toBeGreaterThanOrEqual(2)

    // 浮動閱讀列：預設顯示「目錄」「回頂部」，隱藏「回上一處」
    const tocBtn = page.locator('#read-toc-btn')
    const topBtn = page.locator('#read-top')
    const backBtn = page.locator('#read-back')
    const tocPanel = page.locator('#read-toc')
    await expect(tocBtn).toBeVisible()
    await expect(topBtn).toBeVisible()
    await expect(backBtn).toBeHidden()
    await expect(tocPanel).toBeHidden()

    // 點擊目錄開啟抽屜，驗證自動收集 6 個章節並可跳轉
    await tocBtn.click()
    await expect(tocPanel).toBeVisible()
    await expect(tocBtn).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('#read-toc-list a')).toHaveCount(6)
    await page.locator('#read-toc-list a[href="#practice"]').click()
    await expect(tocPanel).toBeHidden()
    await expect(backBtn).toBeVisible()

    // 模擬閱讀條目 T4 時點擊前置晶片 T3，驗證「↩ 回上一處」捲回原閱讀位置並自動收起
    await page.locator('#a-t4').scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    const beforeChipY = await page.evaluate(() => window.scrollY)
    expect(beforeChipY).toBeGreaterThan(200)

    await page.locator('#a-t4 a.chip[href="#a-t3"]').click()
    await expect(backBtn).toBeVisible()
    await backBtn.click()
    await expect(backBtn).toBeHidden()
    await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - beforeChipY)).toBeLessThan(80)

    // 從心智圖 SVG 節點跳轉去看前置定義，也應浮現「↩ 回上一處」並可返回
    const firstMapNode = page.locator('svg.map a[href="#a-d1"]').first()
    await firstMapNode.scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    const beforeMapY = await page.evaluate(() => window.scrollY)
    await firstMapNode.click()
    await expect(backBtn).toBeVisible()
    await backBtn.click()
    await expect(backBtn).toBeHidden()
    await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - beforeMapY)).toBeLessThan(80)

    // 點擊「↑ 回頂部」應回到頁面最上方
    await topBtn.click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(20)

    // 手機寬度下驗證心智圖容器顯示水平滑動提示，滑動後淡出
    await page.setViewportSize(MOBILE_VIEWPORT)
    const firstShell = page.locator('.map-shell').first()
    const firstHint = firstShell.locator('.map-hint')
    await firstShell.scrollIntoViewIfNeeded()
    await expect(firstShell).toHaveClass(/is-scrollable/)
    await expect(firstHint).toBeVisible()
    await expect(firstHint).toContainText('左右滑動')

    await firstShell.locator('.mapwrap').evaluate((el) => {
      el.scrollLeft = 80
      el.dispatchEvent(new Event('scroll'))
    })
    await expect(firstShell).toHaveClass(/is-scrolled/)

    expect(errors).toEqual([])
  })

  test('晨興聖言 /morning-revival/：weeks.json 載入、攔截經文 API 與切換週次正常渲染', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    const weeksJson = JSON.parse(
      fs.readFileSync(path.join(PORTAL_ROOT, 'morning-revival', 'weeks.json'), 'utf8'),
    )
    const allWeeks = weeksJson.trainings.flatMap((t) => t.weeks)
    const latestWeek = allWeeks.find((w) => w.id === weeksJson.latest) || allWeeks[0]
    const otherWeek =
      allWeeks.find((w) => w.id !== latestWeek.id && /^20\d\d-/.test(w.id)) ||
      allWeeks.find((w) => w.id !== latestWeek.id)
    expect(otherWeek, 'weeks.json 至少需有兩週可供切換測試').toBeTruthy()
    const normalizeHeading = (title) => title.replace(/（[^）]*）$/, '').trim()

    await page.goto(`${baseUrl}/morning-revival/`)
    await waitPageReady(page, '/morning-revival/')

    expect(await page.content()).not.toContain('{{')

    // 確認選單依照 weeks.json 載入
    await expect(page.locator('#menu details.group')).toHaveCount(weeksJson.trainings.length)
    await expect(page.locator('#menu a[data-id]')).toHaveCount(allWeeks.length)

    // 預設載入最新一週並正確填入模擬經文
    const latestLink = page.locator(`#menu a[data-id="${latestWeek.id}"]`)
    await expect(latestLink).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('#content h2.week-title')).toContainText(normalizeHeading(latestWeek.title))
    await expect(page.locator('#content')).not.toContainText('載入失敗')
    const firstVerse = page.locator('#content .verse-text').first()
    if (await firstVerse.count() > 0) {
      await expect(firstVerse).toContainText('測試經文')
      await expect(page.locator('#content .verse-text.failed')).toHaveCount(0)
    }

    // 點擊另一週切換並驗證畫面與標題更新
    const otherLink = page.locator(`#menu a[data-id="${otherWeek.id}"]`)
    await otherLink.click()

    await expect(otherLink).toHaveAttribute('aria-current', 'page')
    await expect(latestLink).not.toHaveAttribute('aria-current', 'page')
    await expect(page).toHaveURL(new RegExp(`#${otherWeek.id}$`))
    await expect(page.locator('#content h2.week-title')).toContainText(normalizeHeading(otherWeek.title))
    await expect(page.locator('#content')).not.toContainText('載入失敗')
    expect(await page.title()).toContain(otherWeek.title)

    expect(errors).toEqual([])
  })

  test('Antigravity 實戰教學 /share/antigravity-guide/：置頂 60s 短片、Google Flow 架構圖與 4 張互動 SVG', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/share/antigravity-guide/`)
    await waitPageReady(page, '/share/antigravity-guide/')

    expect(await page.content()).not.toContain('{{')
    await expect(page.locator('h1')).toHaveText('Antigravity 零基礎入門與工作儀表板實戰')
    await expect(page.locator('aside.sticky')).toBeVisible()
    await expect(page.locator('nav.toc a')).toHaveCount(7)
    await expect(page.locator('#what-is')).toBeVisible()
    await expect(page.locator('#dashboard')).toBeVisible()
    await expect(page.locator('#onboarding')).toBeVisible()

    // 置頂 60s 短片應位於目錄 nav.toc 上方，且 poster / MP4 Range 206 / VTT 皆可載入
    const promoBox = await page.locator('#promo-video-card').boundingBox()
    const tocBox = await page.locator('nav.toc').boundingBox()
    expect(promoBox && tocBox && promoBox.y < tocBox.y).toBeTruthy()
    await expect(page.locator('#guide-promo-video')).toBeVisible()
    const posterResp = await page.request.get(`${baseUrl}/share/media/antigravity-guide-promo-poster.jpg`)
    expect(posterResp.status()).toBe(200)
    const mp4Resp = await page.request.get(`${baseUrl}/share/media/antigravity-guide-promo.mp4`, {
      headers: { Range: 'bytes=0-1023' },
    })
    expect(mp4Resp.status()).toBe(206)
    const vttResp = await page.request.get(`${baseUrl}/share/media/antigravity-guide-promo.vtt`)
    expect(vttResp.status()).toBe(200)
    expect(await vttResp.text()).toContain('WEBVTT')

    // 第 5 章 Google Flow 人物與元件架構圖 + 燈箱放大檢查
    const archImg = page.locator('#google-flow-arch img')
    await archImg.scrollIntoViewIfNeeded()
    await expect(archImg).toBeVisible()
    await expect.poll(() => archImg.evaluate((el) => el.complete && el.naturalWidth > 600)).toBeTruthy()
    await page.locator('[data-arch-open]').first().click()
    await expect(page.locator('#arch-lightbox')).toBeVisible()
    await page.locator('#arch-lightbox-close').click()
    await expect(page.locator('#arch-lightbox')).toBeHidden()

    expect(await page.locator('a[href="https://dashboard.43-133-44-216.sslip.io/sprint"]').count()).toBeGreaterThanOrEqual(2)
    expect(await page.locator('a[href="https://dashboard.43-133-44-216.sslip.io/api/onboarding.md"]').count()).toBeGreaterThanOrEqual(2)
    expect(await page.locator('.mapwrap svg').count()).toBe(4)
    expect(await page.locator('[data-copy-prev]').count()).toBeGreaterThanOrEqual(4)
    const bodyText = await page.locator('main').innerText()
    for (const kw of ['雲端 MongoDB', 'Google Antigravity', 'Claude Code', 'GitHub Copilot', 'SSE 即時推播']) {
      expect(bodyText).toContain(kw)
    }
    expect(bodyText).not.toContain('`/sprint`')

    await expect(page.locator('#read-toc-btn')).toBeVisible()
    await page.locator('#read-toc-btn').click()
    await expect(page.locator('#read-toc')).toBeVisible()
    await page.locator('#read-toc-list a[href="#onboarding"]').click()
    await expect(page.locator('#read-toc')).toBeHidden()
    await expect(page.locator('#read-back')).toBeVisible()

    // 驗證手機寬度不水平溢位
    await page.setViewportSize(MOBILE_VIEWPORT)
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)

    expect(errors).toEqual([])
  })

  test('晨興聖言製作教學 /share/morning-revival-guide/：章節目錄、流程心智圖、成品示範連結與浮動閱讀列', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/share/morning-revival-guide/`)
    await waitPageReady(page, '/share/morning-revival-guide/')

    expect(await page.content()).not.toContain('{{')
    await expect(page.locator('h1')).toHaveText('用 Antigravity 製作晨興聖言')
    await expect(page.locator('aside.sticky')).toBeVisible()
    await expect(page.locator('nav.toc a')).toHaveCount(6)
    expect(await page.locator('article.item').count()).toBeGreaterThanOrEqual(6)
    expect(await page.locator('.mapwrap svg').count()).toBeGreaterThanOrEqual(1)
    expect(await page.locator('a[href="/morning-revival/"]').count()).toBeGreaterThanOrEqual(1)

    const tocBtn = page.locator('#read-toc-btn')
    const topBtn = page.locator('#read-top')
    const backBtn = page.locator('#read-back')
    const tocPanel = page.locator('#read-toc')
    await expect(tocBtn).toBeVisible()
    await expect(topBtn).toBeVisible()
    await expect(backBtn).toBeHidden()
    await expect(tocPanel).toBeHidden()

    await tocBtn.click()
    await expect(tocPanel).toBeVisible()
    await expect(page.locator('#read-toc-list a')).toHaveCount(6)
    await page.locator('#read-toc-list a[href="#workflow"]').click()
    await expect(tocPanel).toBeHidden()
    await expect(backBtn).toBeVisible()

    const mapNode = page.locator('svg.map a[href="#step-5"]').first()
    await mapNode.scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    const beforeMapY = await page.evaluate(() => window.scrollY)
    await mapNode.click()
    await expect(backBtn).toBeVisible()
    await backBtn.click()
    await expect(backBtn).toBeHidden()
    await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - beforeMapY)).toBeLessThan(80)

    await topBtn.click()
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(20)

    await page.setViewportSize(MOBILE_VIEWPORT)
    const shell = page.locator('.map-shell').first()
    const hint = shell.locator('.map-hint')
    await shell.scrollIntoViewIfNeeded()
    await expect(shell).toHaveClass(/is-scrollable/)
    await expect(hint).toBeVisible()
    await shell.locator('.mapwrap').evaluate((el) => {
      el.scrollLeft = 80
      el.dispatchEvent(new Event('scroll'))
    })
    await expect(shell).toHaveClass(/is-scrolled/)

    expect(errors).toEqual([])
  })

  test('公開作品集入口 /portfolio/：僅保留教學與知識分享、篩選搜尋、雙主題與手機無溢位', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/portfolio/`)
    await expect(page.locator('#theme-toggle')).toBeVisible()

    const html = await page.content()
    expect(html).not.toContain('{{')

    // 驗證 6 張作品與 2 條知識分享精選連結存在
    const expectedLinks = [
      '/telco-refactor/',
      '/ai-agents/',
      `https://finlab.${BASE_HOST}/learn`,
      `https://finlab.${BASE_HOST}/build-guide`,
      '/share/',
      '/morning-revival/',
    ]
    for (const href of expectedLinks) {
      await expect(page.locator(`a.card-link[href="${href}"]`)).toBeVisible()
    }
    await expect(page.locator('a.sub-link[href="/share/morning-revival-guide/"]')).toBeVisible()
    await expect(page.locator('a.sub-link[href="/share/math-study-method/"]')).toBeVisible()

    // 驗證 6 張作品字卡皆含 Google Flow 主題動畫（MP4＋海報可存取）與關鍵字標籤
    const portfolioPreviews = await page.evaluate(async () => {
      const vids = Array.from(document.querySelectorAll('.work-card video.work-preview-video'))
      const results = []
      for (const v of vids) {
        const poster = v.getAttribute('poster') || ''
        const src = v.querySelector('source')?.getAttribute('src') || ''
        const rect = v.getBoundingClientRect()
        const pOk = poster ? (await fetch(poster)).ok : false
        const mOk = src ? (await fetch(src)).ok : false
        results.push({ poster, src, h: rect.height, pOk, mOk })
      }
      return results
    })
    expect(portfolioPreviews).toHaveLength(6)
    expect(portfolioPreviews.every((x) => x.pOk && x.mOk && x.h > 80)).toBe(true)
    await expect(page.locator('.work-card .work-tags')).toHaveCount(6)

    // 驗證 Spline 3D 舞台與建築藍圖備援／模型切換互動
    await expect(page.locator('.hero-stats .hero-stat-item')).toHaveCount(4)
    const splineCard = page.locator('#hero-spline-card')
    await expect(splineCard).toBeVisible()
    await expect(splineCard).toHaveAttribute('data-spline-state', 'fallback')
    await expect(page.locator('#spline-fallback')).toBeVisible()

    await page.locator('#btn-spline-toggle').click()
    await expect(splineCard).toHaveAttribute('data-spline-state', 'paused')
    await expect(page.locator('#btn-spline-toggle')).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#btn-spline-toggle').click()
    await expect(splineCard).toHaveAttribute('data-spline-state', 'fallback')

    await page.locator('#btn-spline-config').click()
    const splineModal = page.locator('#spline-config-modal')
    await expect(splineModal).toBeVisible()

    await page.locator('.spline-preset-btn[data-spline-preset="grid"]').click()
    await expect(page.locator('.spline-preset-btn[data-spline-preset="grid"]')).toHaveClass(/is-active/)
    expect(await page.evaluate(() => localStorage.getItem('frank.portfolio.splineUrl.v1'))).toBe(
      'https://prod.spline.design/DGI6oWLNcrhyDwvi/scene.splinecode',
    )

    await page.locator('#spline-custom-url').fill('javascript:alert(1)')
    await page.locator('#spline-custom-form button[type="submit"]').click()
    await expect(page.locator('#spline-url-error')).toBeVisible()
    await expect(splineModal).toBeVisible()

    const customUrl = 'https://prod.spline.design/6Wq1Q7YGyM-iab9i/scene.splinecode'
    await page.locator('#spline-custom-url').fill(customUrl)
    await page.locator('#spline-custom-form button[type="submit"]').click()
    await expect(splineModal).toBeHidden()
    expect(await page.evaluate(() => localStorage.getItem('frank.portfolio.splineUrl.v1'))).toBe(customUrl)

    await page.reload()
    await expect(page.locator('#btn-spline-config')).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('frank.portfolio.splineUrl.v1'))).toBe(customUrl)
    await page.locator('#btn-spline-config').click()
    await expect(page.locator('#spline-custom-url')).toHaveValue(customUrl)
    await page.locator('#btn-spline-reset').click()
    expect(await page.evaluate(() => localStorage.getItem('frank.portfolio.splineUrl.v1'))).toBeNull()
    await page.locator('#btn-spline-modal-done').click()
    await expect(splineModal).toBeHidden()

    // 嚴格驗證零內部／私人連結與字串外洩
    const leakCheck = await page.evaluate((host) => {
      const hrefs = Array.from(document.querySelectorAll('a[href]')).map((a) => a.getAttribute('href') || '')
      const badHrefs = hrefs.filter((h) => (
        h === '/' ||
        h.includes('/admin') ||
        h.includes('/portfolio-promos') ||
        h === `https://finlab.${host}/` ||
        h.includes(`kb.${host}`) ||
        h.includes(`dashboard.${host}`) ||
        h.includes(`food.${host}`) ||
        h.includes(`food-admin.${host}`)
      ))
      const text = document.body.innerText || ''
      const forbiddenWords = ['訂餐', '選股分析', 'FinLab 後台', 'Agent 工作儀表板', '知識庫 kb-web', '騰訊雲', 'Docker Compose']
      const badWords = forbiddenWords.filter((w) => text.includes(w))
      return { badHrefs, badWords }
    }, BASE_HOST)
    expect(leakCheck.badHrefs).toEqual([])
    expect(leakCheck.badWords).toEqual([])

    // 分類篩選
    await page.locator('.filter-tab[data-filter="teaching"]').click()
    await expect(page.locator('.work-card:not([hidden])')).toHaveCount(4)
    await expect(page.locator('#sharing')).toBeHidden()

    await page.locator('.filter-tab[data-filter="sharing"]').click()
    await expect(page.locator('.work-card:not([hidden])')).toHaveCount(2)
    await expect(page.locator('#teaching')).toBeHidden()

    await page.locator('.filter-tab[data-filter="all"]').click()
    await expect(page.locator('.work-card:not([hidden])')).toHaveCount(6)
    await expect(page.locator('#teaching')).toBeVisible()
    await expect(page.locator('#sharing')).toBeVisible()

    // 關鍵字搜尋與空狀態重設
    const searchInput = page.locator('#work-search')
    await searchInput.fill('Antigravity')
    await expect(page.locator('.work-card:not([hidden])')).toHaveCount(1)
    await expect(page.locator('.work-card:not([hidden]) a.sub-link[href="/share/morning-revival-guide/"]')).toBeVisible()

    await searchInput.fill('5G')
    await expect(page.locator('.work-card:not([hidden])')).toHaveCount(1)
    await expect(page.locator('.work-card:not([hidden]) a.card-link[href="/telco-refactor/"]')).toBeVisible()

    await searchInput.fill('絕對找不到XYZ')
    await expect(page.locator('.work-card:not([hidden])')).toHaveCount(0)
    await expect(page.locator('#empty-state')).toBeVisible()

    await page.locator('#btn-reset-filters').click()
    await expect(page.locator('#empty-state')).toBeHidden()
    await expect(page.locator('.work-card:not([hidden])')).toHaveCount(6)

    // 驗證已移除企業服務區塊，並保留直接聯絡信箱與非同步交流表單
    await expect(page.locator('#services')).toHaveCount(0)
    const bodyText = await page.locator('body').innerText()
    for (const removed of ['ENTERPRISE SERVICES', '企業內訓', '破冰工作坊', '月費架構', 'xxxxx']) {
      expect(bodyText).not.toContain(removed)
    }
    await expect(page.locator('#contact a[href="mailto:frank210@gmail.com"]')).toBeVisible()

    // 驗證交流留言表單前端檢核與送出成功狀態
    await page.locator('#inq-topic').selectOption('tech-exchange')
    await page.locator('#btn-inquiry-submit').click()
    await expect(page.locator('#inquiry-status')).toBeVisible()
    await expect(page.locator('#inquiry-status')).toHaveClass(/is-error/)

    await page.locator('#inq-name').fill('林技術同業')
    await page.locator('#inq-company').fill('Full-stack SA')
    await page.locator('#inq-email').fill('peer@testcorp.example')
    await page.locator('#inq-message').fill('對 200 萬行重構課程的 Spec 拆解流程很有興趣，想請教細節。')
    await page.locator('#btn-inquiry-submit').click()
    await expect(page.locator('#inquiry-status')).toBeVisible()
    await expect(page.locator('#inquiry-status')).toHaveClass(/is-success/)
    await expect(page.locator('#inquiry-status')).toContainText('INQ-TEST-0001')

    // 深／淺主題切換並於重整後維持
    const initialTheme = await page.evaluate(() => document.documentElement.dataset.theme)
    const toggledTheme = initialTheme === 'dark' ? 'light' : 'dark'
    await page.locator('#theme-toggle').click()
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(toggledTheme)
    expect(await page.evaluate(() => localStorage.getItem('frank.portfolio.theme.v1'))).toBe(toggledTheme)

    await page.reload()
    await expect(page.locator('#theme-toggle')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(toggledTheme)

    // 手機寬度 390×844 無水平捲動溢位
    await page.setViewportSize(MOBILE_VIEWPORT)
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)

    expect(errors).toEqual([])
  })

  test('宣傳短片試看頁 /portfolio-promos/：3 支影片與海報可存取、版面切換與手機無溢位', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/portfolio-promos/`)
    await expect(page.locator('#video-grid .card')).toHaveCount(6)

    const html = await page.content()
    expect(html).not.toContain('{{')
    expect(html).not.toContain('C:\\Users')
    await expect(page.locator('meta[name="robots"][content="noindex, nofollow"]')).toHaveCount(1)

    await expect(page.locator('nav.top-nav a[href="/"]')).toBeVisible()
    await expect(page.locator('nav.top-nav a[href="/portfolio/"]')).toBeVisible()

    // 驗證 6 支影片海報與 MP4（含 Range 206）均可存取
    const videoChecks = await page.evaluate(async () => {
      const vids = Array.from(document.querySelectorAll('#video-grid video'))
      const results = []
      for (const v of vids) {
        const poster = v.getAttribute('poster') || ''
        const src = v.querySelector('source')?.getAttribute('src') || ''
        const pOk = poster ? (await fetch(poster)).ok : false
        const rResp = src ? await fetch(src, { headers: { Range: 'bytes=0-1023' } }) : null
        results.push({ poster, src, pOk, rStatus: rResp ? rResp.status : 0 })
      }
      return results
    })
    expect(videoChecks).toHaveLength(6)
    expect(videoChecks.every((x) => x.pOk && x.rStatus === 206)).toBe(true)

    // 切換單欄／三欄檢視模式
    const grid = page.locator('#video-grid')
    await page.locator('.layout-btn[data-layout="single"]').click()
    await expect(grid).toHaveClass(/is-single/)
    await page.locator('.layout-btn[data-layout="grid"]').click()
    await expect(grid).not.toHaveClass(/is-single/)

    // 手機寬度 390×844 無水平捲動溢位
    await page.setViewportSize(MOBILE_VIEWPORT)
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)

    expect(errors).toEqual([])
  })

  for (const target of CORE_PAGES) {
    test(`${target.name}（${target.path}）：切換 6 組色彩主題、重整記住偏好且 0 pageerror`, async ({ page }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(String(e)))
      await setupOfflineRoutes(page)

      await page.goto(`${baseUrl}${target.path}`)
      await waitPageReady(page, target.path)

      const pickerBtn = page.getByTestId('theme-picker-btn')
      const menu = page.locator('.tp-menu[role="listbox"]')
      await expect(pickerBtn).toBeVisible()

      for (const themeId of THEMES) {
        await pickerBtn.click()
        await expect(menu).toBeVisible()
        await page.locator(`.tp-item[data-theme-id="${themeId}"]`).click()
        await expect(menu).toBeHidden()

        const applied = await page.evaluate(() => document.documentElement.dataset.theme)
        expect(applied).toBe(themeId)

        const stored = await page.evaluate((k) => localStorage.getItem(k), THEME_KEY)
        expect(stored).toBe(themeId)
      }

      // 重新整理後仍保留最後切換的主題（gruvbox）
      await page.reload()
      await waitPageReady(page, target.path)
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('gruvbox')
      expect(await page.evaluate((k) => localStorage.getItem(k), THEME_KEY)).toBe('gruvbox')

      expect(errors).toEqual([])
    })

    test(`${target.name}（${target.path}）：手機寬度 390×844 無水平捲動溢位且 0 pageerror`, async ({ page }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(String(e)))
      await setupOfflineRoutes(page)
      await page.setViewportSize(MOBILE_VIEWPORT)

      await page.goto(`${baseUrl}${target.path}`)
      await waitPageReady(page, target.path)

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(
        metrics.scrollWidth,
        `${target.path} 在 390×844 水平溢位：scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth}`,
      ).toBeLessThanOrEqual(metrics.clientWidth)

      expect(errors).toEqual([])
    })
  }

  test('動態返回入口連結：從 Frank 主頁進入回 /，從公開作品集 /portfolio/ 進入回 /portfolio/', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    // 1. 從 Frank 主頁 (/) 進入教學頁
    await page.goto(`${baseUrl}/`)
    await waitPageReady(page, '/')
    await page.locator('a.card[href="/share/ai-beginner-course/"]').click()
    await waitPageReady(page, '/share/ai-beginner-course/')
    const homeBtn = page.locator('.topbar a.home-btn')
    await expect(homeBtn).toHaveAttribute('href', '/')
    await expect(homeBtn).toContainText('回 Frank 主頁')

    // 2. 從公開作品集 (/portfolio/) 經 /share/ 進入教學頁，左上角應改回 /portfolio/
    await page.goto(`${baseUrl}/portfolio/`)
    await expect(page.locator('a.card-link[href="/share/"]')).toBeVisible()
    await page.locator('a.card-link[href="/share/"]').click()
    await waitPageReady(page, '/share/')
    await expect(page.locator('nav.crumbs a[href="/portfolio/"]')).toHaveText('公開作品集')

    await page.locator('a.card[href="/share/ai-beginner-course/"]').click()
    await waitPageReady(page, '/share/ai-beginner-course/')
    await expect(homeBtn).toHaveAttribute('href', '/portfolio/')
    await expect(homeBtn).toHaveText('← 回公開作品集')

    // 3. /ai-agents/ 同樣依來源回到 /portfolio/
    await page.goto(`${baseUrl}/ai-agents/`)
    await waitPageReady(page, '/ai-agents/')
    await expect(page.locator('.crumbs a[href="/portfolio/"]')).toHaveText('← 回公開作品集')

    expect(errors).toEqual([])
  })

  test('動態返回入口連結：從 LinkGoods（?from=linkgoods 或 Referer）進入導回 https://linkgoods.com/frank210', async ({ browser }) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    // 1. 以 ?from=linkgoods 開啟教學頁，左上角與頁尾返回連結皆改回 LinkGoods
    await page.goto(`${baseUrl}/share/ai-beginner-course/?from=linkgoods`)
    await waitPageReady(page, '/share/ai-beginner-course/')
    const homeBtn = page.locator('.topbar a.home-btn')
    await expect(homeBtn).toHaveAttribute('href', 'https://linkgoods.com/frank210')
    await expect(homeBtn).toHaveText('← 回 LinkGoods')
    const footerLink = page.locator('footer a')
    await expect(footerLink).toHaveAttribute('href', 'https://linkgoods.com/frank210')
    await expect(footerLink).toHaveText('← 回 LinkGoods')
    expect(await page.evaluate(() => sessionStorage.getItem('frank.entryOrigin.v1'))).toBe('linkgoods')

    // 2. 同分頁後續切換至 /share/ 與 /ai-agents/，應透過 sessionStorage 維持導回 LinkGoods
    await page.goto(`${baseUrl}/share/`)
    await waitPageReady(page, '/share/')
    await expect(page.locator('nav.crumbs a[href="https://linkgoods.com/frank210"]')).toHaveText('LinkGoods')

    await page.goto(`${baseUrl}/ai-agents/`)
    await waitPageReady(page, '/ai-agents/')
    await expect(page.locator('.crumbs a[href="https://linkgoods.com/frank210"]')).toHaveText('← 回 LinkGoods')

    expect(errors).toEqual([])
    await context.close()

    // 3. 全新 context 透過 document.referrer（Referer: https://linkgoods.com/frank210）進入 /share/
    const refContext = await browser.newContext()
    const refPage = await refContext.newPage()
    const refErrors = []
    refPage.on('pageerror', (e) => refErrors.push(String(e)))
    await setupOfflineRoutes(refPage)

    await refPage.goto(`${baseUrl}/share/`, { referer: 'https://linkgoods.com/frank210' })
    await waitPageReady(refPage, '/share/')
    await expect(refPage.locator('nav.crumbs a[href="https://linkgoods.com/frank210"]')).toHaveText('LinkGoods')
    expect(await refPage.evaluate(() => sessionStorage.getItem('frank.entryOrigin.v1'))).toBe('linkgoods')

    expect(refErrors).toEqual([])
    await refContext.close()
  })

  test('16:9 寬螢幕配置與教學頁左側可縮合課程大綱：桌面 1920×1080、展開單元與手機無溢位', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)
    await page.setViewportSize({ width: 1920, height: 1080 })

    // 1. 入口頁 / 在 1920×1080 應善用 16:9 寬螢幕（main >= 1300px）
    await page.goto(`${baseUrl}/`)
    await waitPageReady(page, '/')
    const portalMainWidth = await page.locator('main').evaluate((el) => el.getBoundingClientRect().width)
    expect(portalMainWidth).toBeGreaterThanOrEqual(1300)

    // 2. /share/ai-beginner-course/ 具 16:9 雙欄殼層、左側可縮合大綱，點擊大綱可展開對應 <details>
    await page.goto(`${baseUrl}/share/ai-beginner-course/`)
    await waitPageReady(page, '/share/ai-beginner-course/')

    const shell = page.locator('.lesson-shell')
    const aside = page.locator('.lesson-toc-aside')
    const collapseBtn = page.getByTestId('toc-collapse-btn')
    const expandBtn = page.getByTestId('toc-expand-btn')

    await expect(shell).toBeVisible()
    await expect(aside).toBeVisible()
    await expect(expandBtn).toBeHidden()

    const shellWidth = await shell.evaluate((el) => el.getBoundingClientRect().width)
    const expandedMainWidth = await page.locator('main').evaluate((el) => el.getBoundingClientRect().width)
    expect(shellWidth).toBeGreaterThanOrEqual(1300)
    expect(expandedMainWidth).toBeGreaterThanOrEqual(1300)

    // 點擊預設收合的 1-2 單元，應自動打開對應 <details>
    const lesson12Link = aside.locator('a.lesson-toc-link', { hasText: '1-2 護眼與去 AI 味' })
    await expect(lesson12Link).toBeVisible()
    await lesson12Link.click()
    await expect(lesson12Link).toHaveClass(/is-active/)
    const lesson12Open = await page.locator('details.lesson').nth(1).evaluate((el) => el.open)
    expect(lesson12Open).toBe(true)

    // 驗證 1920×1080 桌機上 Hero 與單元插圖皆採左右並排（消除右側大片空白）
    const sideBySide = await page.evaluate(() => {
      const heroCopy = document.querySelector('.hero-copy')?.getBoundingClientRect()
      const heroMedia = document.querySelector('.hero-media')?.getBoundingClientRect()
      const body = document.querySelector('details.lesson[open] .lesson-body')
      const fig = body?.querySelector('figure')?.getBoundingClientRect()
      const para = body?.querySelector('p')?.getBoundingClientRect()
      return {
        heroSideBySide: Boolean(heroCopy && heroMedia && heroMedia.left >= heroCopy.right - 2 && Math.abs(heroMedia.top - heroCopy.top) < 160),
        lessonSideBySide: Boolean(fig && para && para.left >= fig.right - 2 && Math.abs(para.top - fig.top) < 40),
      }
    })
    expect(sideBySide.heroSideBySide).toBe(true)
    expect(sideBySide.lessonSideBySide).toBe(true)

    // 收合左側大綱後，右側主內容應撐寬並顯示展開按鈕
    await collapseBtn.click()
    await expect(shell).toHaveClass(/is-toc-collapsed/)
    await expect(aside).toBeHidden()
    await expect(expandBtn).toBeVisible()
    const collapsedMainWidth = await page.locator('main').evaluate((el) => el.getBoundingClientRect().width)
    expect(collapsedMainWidth).toBeGreaterThan(expandedMainWidth + 200)

    // 重新整理後仍記住收合狀態，再點擊展開恢復
    await page.reload()
    await waitPageReady(page, '/share/ai-beginner-course/')
    await expect(aside).toBeHidden()
    await expect(expandBtn).toBeVisible()
    await expandBtn.click()
    await expect(aside).toBeVisible()
    await expect(expandBtn).toBeHidden()

    // 3. /share/jarvis-evolution/ 同樣自動掛載左側可縮合大綱且大綱點選可捲動定位
    await page.goto(`${baseUrl}/share/jarvis-evolution/`)
    await waitPageReady(page, '/share/jarvis-evolution/')
    await expect(page.locator('.lesson-toc-aside')).toBeVisible()
    expect(await page.locator('.lesson-toc-aside a.lesson-toc-link').count()).toBeGreaterThanOrEqual(5)
    await page.getByTestId('toc-collapse-btn').click()
    await expect(page.locator('.lesson-toc-aside')).toBeHidden()
    await page.getByTestId('toc-expand-btn').click()
    await expect(page.locator('.lesson-toc-aside')).toBeVisible()

    // 3b. /share/antigravity-plugins/：16:9 雙欄大綱、兩張實圖載入、零雙左大括號與複製按鈕
    await page.goto(`${baseUrl}/share/antigravity-plugins/`)
    await waitPageReady(page, '/share/antigravity-plugins/')
    expect(await page.content()).not.toContain('{{')
    await expect(page.locator('h1')).toContainText('Antigravity Plugins 完全指南')
    await expect(page.locator('.lesson-toc-aside')).toBeVisible()
    expect(await page.locator('.lesson-toc-aside a.lesson-toc-link').count()).toBeGreaterThanOrEqual(8)
    const pluginImgs = page.locator('main figure.share-figure img')
    await expect(pluginImgs).toHaveCount(2)
    for (let i = 0; i < 2; i++) {
      await pluginImgs.nth(i).scrollIntoViewIfNeeded()
      await expect.poll(() => pluginImgs.nth(i).evaluate((el) => el.complete && el.naturalWidth > 600)).toBeTruthy()
    }
    const firstCopyBtn = page.locator('.copy-btn[data-copy-target]').first()
    await firstCopyBtn.scrollIntoViewIfNeeded()
    await firstCopyBtn.click()
    await expect(firstCopyBtn).toContainText('已複製')

    // 4. 手機寬度 390×844：所有新增教學頁與長課程均零水平溢位、0 pageerror
    await page.setViewportSize(MOBILE_VIEWPORT)
    for (const mobilePath of ['/share/ai-beginner-course/', '/share/jarvis-evolution/', '/share/antigravity-plugins/', '/ai-agents/', '/telco-refactor/']) {
      await page.goto(`${baseUrl}${mobilePath}`)
      await waitPageReady(page, mobilePath)
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }))
      expect(
        metrics.scrollWidth,
        `${mobilePath} 在 390×844 水平溢位：scrollWidth=${metrics.scrollWidth}, clientWidth=${metrics.clientWidth}`,
      ).toBeLessThanOrEqual(metrics.clientWidth)
    }

    expect(errors).toEqual([])
  })

  test('小晴線上版 /xiaoqing/ v6.2：6支說話片＋收尾片＋雙軸微光＋脈動抽屜＋手機無溢位', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)
    await page.setViewportSize({ width: 1440, height: 900 })

    await page.goto(`${baseUrl}/xiaoqing/`)
    await page.waitForSelector('#btnSoulPulse')

    // 1. 驗證雙軸微光屬性與呼吸動畫就緒
    const ambientCheck = await page.evaluate(() => {
      const root = document.getElementById('cinemaRoot')
      const amb = document.querySelector('.portrait-ambient')
      const ambInfo = window.XIAOQING_STAGE ? window.XIAOQING_STAGE.getAmbientInfo() : null
      const stageState = window.XIAOQING_STAGE ? window.XIAOQING_STAGE.getState() : null
      return {
        circadian: root?.dataset.circadian || '',
        mood: root?.dataset.mood || '',
        coreVar: amb ? getComputedStyle(amb).getPropertyValue('--ambient-core').trim() : '',
        breathDur: amb ? getComputedStyle(amb).getPropertyValue('--ambient-breath-dur').trim() : '',
        ambInfo,
        activePanelId: stageState?.activePanelId || '',
        pool: window.XIAOQING_ONLINE_DATA?.wardrobes?.hanfu?.idleCareListenPool || [],
      }
    })
    expect(['morning_glow', 'focused_day', 'warm_dusk', 'quiet_night']).toContain(ambientCheck.circadian)
    expect(ambientCheck.mood.length).toBeGreaterThan(0)
    expect(ambientCheck.coreVar).toContain('rgba(')
    expect(ambientCheck.breathDur).toMatch(/^\d+(\.\d+)?s$/)
    expect(ambientCheck.ambInfo?.generation).toBe(7)
    expect(ambientCheck.pool).toContain(ambientCheck.activePanelId)

    // 2. 驗證 6 支說話影片與 7 支還原待機/收尾影片皆支援 Range 206
    const mediaChecks = await page.evaluate(async () => {
      const urls = [
        'media/hanfu/speaking/hanfu_speak_explain.mp4',
        'media/hanfu/speaking/hanfu_speak_points.mp4',
        'media/hanfu/speaking/hanfu_speak_greet.mp4',
        'media/hanfu/speaking/hanfu_speak_think.mp4',
        'media/hanfu/speaking/hanfu_speak_care.mp4',
        'media/hanfu/speaking/hanfu_speak_warm.mp4',
        'media/hanfu/hanfu_01_wave_hello.mp4',
        'media/hanfu/hanfu_03_nod_listen.mp4',
        'media/hanfu/hanfu_04_explain_palm.mp4',
        'media/hanfu/hanfu_05_thinking_eureka.mp4',
        'media/hanfu/hanfu_10_finger_heart.mp4',
        'media/hanfu/hanfu_16_care_lean_in.mp4',
        'media/hanfu/hanfu_19_count_points.mp4',
        'media/hanfu/hanfu_24_wave_bye_goodnight.mp4',
      ]
      const out = []
      for (const u of urls) {
        const r = await fetch(u, { headers: { Range: 'bytes=0-1023' } })
        out.push({ url: u, status: r.status })
      }
      return out
    })
    expect(mediaChecks.every((x) => x.status === 206)).toBe(true)

    // 3. 驗證 6 支說話語境映射與非說話收尾影片選擇
    const sceneCoverage = await page.evaluate(() => {
      const st = window.XIAOQING_STAGE
      const scenes = [
        st.selectSpeakingVideo('整理重點如下', '', 'explain').id,
        st.selectSpeakingVideo('第一點是…第二點是…', '', 'count').id,
        st.selectSpeakingVideo('早安呀', '', 'greet').id,
        st.selectSpeakingVideo('讓我想想看點子', '', 'think_eureka').id,
        st.selectSpeakingVideo('辛苦了記得喝水', '', 'care').id,
        st.selectSpeakingVideo('你真棒喔！', '', 'praise').id,
      ]
      const closing = st.selectClosingPanel('已經完成囉', '', 'ok')
      return { uniqueCount: new Set(scenes).size, scenes, closingId: closing?.id || '' }
    })
    expect(sceneCoverage.uniqueCount).toBe(6)
    expect(sceneCoverage.closingId).toBe('hanfu_18_ok_done')

    // 4. 驗證進化脈動抽屜開啟與護眼字級 (>= 14px)
    await page.locator('#btnSoulPulse').click()
    await expect(page.locator('#drawerSoul')).toHaveClass(/open/)
    await expect(page.locator('#soulDrawerBody')).toContainText('Gen 7')
    const thoughtFontPx = await page.locator('#soulDrawerBody .soul-thought').evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    expect(thoughtFontPx).toBeGreaterThanOrEqual(14)

    // 5. 點擊快捷情境觸發說話階段
    await page.locator('#tabQuick').click()
    await expect(page.locator('#drawerQuick')).toHaveClass(/open/)
    await page.locator('#quickSceneList button[data-scene-id="praise"]').click()
    await expect.poll(async () => {
      return await page.evaluate(() => window.XIAOQING_STAGE.getState().speakingMode)
    }).toBe('speaking')
    await expect(page.locator('#subtitleText')).toContainText('很棒')

    // 5b. 驗證點歌台 /media/songs/ 資產與演唱/停止流程
    const songAssetChecks = await page.evaluate(async () => {
      const rJson = await fetch('media/songs/songs.json')
      const rLrc = await fetch('media/songs/beigang_wind/lyrics.lrc')
      const rMp3 = await fetch('media/songs/beigang_wind/song.mp3', { headers: { Range: 'bytes=0-1023' } })
      return { jsonOk: rJson.ok, lrcOk: rLrc.ok, mp3Status: rMp3.status }
    })
    expect(songAssetChecks.jsonOk).toBe(true)
    expect(songAssetChecks.lrcOk).toBe(true)
    expect(songAssetChecks.mp3Status).toBe(206)

    await page.locator('#tabSinging').click()
    await expect(page.locator('#drawerSinging')).toHaveClass(/open/)
    await expect(page.locator('#singingBody')).toContainText('北港線的風')
    const singTitlePx = await page.locator('#singingBody .sing-title').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    expect(singTitlePx).toBeGreaterThanOrEqual(14)

    await page.locator('#singingBody .sing-card button').first().click()
    await expect.poll(async () => {
      return await page.evaluate(() => Boolean(window.XIAOQING_APP?.singing?.isSinging()))
    }).toBe(true)
    await expect(page.locator('#cinemaRoot')).toHaveClass(/singing/)
    await expect(page.locator('#speakerPill')).toContainText('北港線的風')

    await page.locator('#btnStop').click()
    await expect(page.locator('#cinemaRoot')).not.toHaveClass(/singing/)

    // 6. 手機 390×844 無水平溢位、頂部膠囊不重疊、底部工具列含點歌鈕完整在螢幕內
    await page.setViewportSize(MOBILE_VIEWPORT)
    const mobileMetrics = await page.evaluate(() => {
      const linksRect = document.querySelector('.corner-links')?.getBoundingClientRect()
      const hudRect = document.querySelector('.storyboard-badge')?.getBoundingClientRect()
      const toolsRect = document.querySelector('.corner-tools')?.getBoundingClientRect()
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        linksRight: linksRect ? linksRect.right : 0,
        hudLeft: hudRect ? hudRect.left : 9999,
        toolsLeft: toolsRect ? toolsRect.left : 0,
        toolsRight: toolsRect ? toolsRect.right : 0,
      }
    })
    expect(mobileMetrics.scrollWidth).toBeLessThanOrEqual(mobileMetrics.clientWidth)
    expect(mobileMetrics.linksRight).toBeLessThanOrEqual(mobileMetrics.hudLeft + 2)
    expect(mobileMetrics.toolsLeft).toBeGreaterThanOrEqual(0)
    expect(mobileMetrics.toolsRight).toBeLessThanOrEqual(MOBILE_VIEWPORT.width)

    expect(errors).toEqual([])
  })
})
