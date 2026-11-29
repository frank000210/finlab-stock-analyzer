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

function buildMockSprintFixture() {
  const raw = JSON.parse(fs.readFileSync(path.join(DASH_ROOT, 'dashboard-data.json'), 'utf8'))

  const goals = [
    { id: 'G-01', title: '建立多 Agent 協作與三套即時工作儀表板', poRequest: '交辦：1 位工頭管理專屬 Agent、雙風格→3D夜市→Spline3D→Sprint駕駛艙。', status: 'achieved', dateLabel: '11/19–11/27' },
    { id: 'G-02', title: '強化 FinLab 穩定性、省額度與全站 UI/UX 優化', poRequest: '交辦：讀庫省額度、風控圖表修繕、急跌虛線框及全站 T-021 UI/UX 檢視。', status: 'achieved', dateLabel: '11/19–11/26' },
    { id: 'G-03', title: '重製晨興聖言第 1–6 週並整合影音閱讀體驗', poRequest: '交辦：依序製作第 1–6 週，納入 Flow Music 配樂與 Google Flow 意象影片。', status: 'achieved', dateLabel: '11/19–11/27' },
    { id: 'G-04', title: '打造雙旗艦系統課與課程生成 Skill', poRequest: '交辦：AI Agent 18 堂＋200 萬行電信重構 12 堂、產出 course-digest-builder。', status: 'achieved', dateLabel: '11/22–11/23' },
    { id: 'G-05', title: '建立公開作品集與雙入口 Google Flow 動畫字卡', poRequest: '交辦：對外公開 /portfolio/ 與入口頁改實景預覽＋Google Flow 動畫字卡。', status: 'achieved', dateLabel: '11/23–11/27' },
    { id: 'G-06', title: '驗證作品集推廣模式、三風格宣傳短片與正職對齊調整', poRequest: '交辦：非同步交流表單、3 支 lemo-opuscar 短片上網並移除企業服務方案。', status: 'achieved', dateLabel: '11/27–11/28' },
  ]

  const increments = [
    {
      id: 'INC-01',
      goalId: 'G-01',
      title: '11 人 Agent 外掛與三套雲端即時儀表板',
      summary: '整合 1 工頭 + 9 專員 + 實習生 TONG，串接雲端 MongoDB 與 SSE 並上線 3D 夜市、Spline 3D 與 Sprint 駕駛艙。',
      deliverables: ['3D 夜市、/spline 3D 工作室與 /sprint 雙週駕駛艙上線', '雲端 MongoDB + SSE 即時推播'],
      links: [{ label: '3D 儀表板', url: 'https://dashboard.43-133-44-216.sslip.io/' }],
      taskIds: ['T-001', 'T-002', 'T-003'],
      dateLabel: '11/27',
    },
    {
      id: 'INC-02',
      goalId: 'G-02',
      title: 'FinLab 讀庫省額度、風控圖表與全站 UX 優化',
      summary: '落實 md_*/od_* 讀庫優先與風控 6 頁色彩對比修復，完成 T-021 跨站體驗改造與自動化 E2E。',
      deliverables: ['md_*/od_* 讀庫快取策略落地', '急跌虛線框與全站 UI/UX 優化上線'],
      links: [{ label: 'FinLab 主站', url: 'https://finlab.example.test/' }],
      taskIds: ['T-004', 'T-005', 'T-006'],
      dateLabel: '11/26',
    },
    {
      id: 'INC-03',
      goalId: 'G-03',
      title: '晨興聖言第 1–6 週完整重製與影音陪伴升級',
      summary: '完成第 1–6 週鳥瞰脈絡圖、生活應用與恢復本經文對照，並導入 Flow Music 與 Google Flow 短片。',
      deliverables: ['第 1–6 週樹狀圖與經文對照上線', 'Flow Music 配樂播放器上線'],
      links: [{ label: '晨興聖言', url: '/morning-revival/' }],
      taskIds: ['T-015', 'T-016', 'T-017'],
      dateLabel: '11/27',
    },
    {
      id: 'INC-04',
      goalId: 'G-04',
      title: '兩門旗艦實戰課程與自動化製課 Skill 落地',
      summary: '製作 AI Agent 18 堂與電信系統重構 12 堂全中文互動教材，提煉出 course-digest-builder Skill。',
      deliverables: ['/ai-agents/ 18 堂互動課程', '/telco-refactor/ 12 堂重構課程'],
      links: [{ label: '電信重構課程', url: '/telco-refactor/' }],
      taskIds: ['T-030', 'T-031'],
      dateLabel: '11/23',
    },
    {
      id: 'INC-05',
      goalId: 'G-05',
      title: '公開作品集與雙入口 Google Flow 動畫字卡改版',
      summary: '建立對外 /portfolio/ 隔離隱私連結，並為入口頁與作品集 20 張字卡換上 Google Flow 摘要動畫。',
      deliverables: ['公開版 /portfolio/＋Spline 3D', '20 張實景字卡換上 5s MP4 動畫'],
      links: [{ label: '公開作品集', url: '/portfolio/' }],
      taskIds: ['T-032', 'T-044', 'T-045'],
      dateLabel: '11/27',
    },
    {
      id: 'INC-06',
      goalId: 'G-06',
      title: '非同步交流表單與 3 風格宣傳短片試看上線',
      summary: '依正職節奏移除 /portfolio/ 企業服務區塊改為技術交流表單，並上架 3 支 30 秒宣傳短片至 /portfolio-promos/。',
      deliverables: ['/portfolio-promos/ 三風格試看頁上線', '/portfolio/ 改為純教學分享與非同步交流表單'],
      links: [{ label: '短片試看頁', url: '/portfolio-promos/' }],
      taskIds: ['T-046'],
      dateLabel: '11/28',
    },
  ]

  const taipeiNowMs = Date.now() + 8 * 3600000
  const todayStr = new Date(taipeiNowMs).toISOString().slice(0, 10)
  const yestStr = new Date(taipeiNowMs - 86400000).toISOString().slice(0, 10)

  const members = [
    { id: 'frank', name: 'Frank', role: 'PO / 工頭', color: '#0EA5E9', active: true, hasToken: true, tokenHint: 'agm_mock...1234', deviceCount: 2, onlineDeviceCount: 1 },
    { id: 'alex', name: 'Alex', role: '後端協作夥伴', color: '#10B981', active: true, hasToken: true, tokenHint: 'agm_alex...9876', deviceCount: 1, onlineDeviceCount: 1 },
  ]
  const devices = [
    { id: 'frank-nb', memberId: 'frank', label: 'Frank NB', clientType: 'antigravity', osName: 'Windows 11', lastSeenAt: `${todayStr} 10:00`, online: true },
    { id: 'frank-pc', memberId: 'frank', label: 'Frank PC', clientType: 'antigravity', osName: 'Windows 11', lastSeenAt: `${yestStr} 23:00`, online: false },
    { id: 'alex-nb', memberId: 'alex', label: 'Alex NB', clientType: 'claude-code', osName: 'macOS', lastSeenAt: `${todayStr} 09:45`, online: true },
  ]

  const bundledSet = new Set(increments.flatMap((inc) => inc.taskIds))
  const mockTasks = raw.tasks
    .filter((t) => bundledSet.has(t.id))
    .map((t) => {
      let upd = `${yestStr} 22:00`
      if (t.id === 'T-046') upd = `${todayStr} 10:30`
      return { ...t, assigneeId: 'frank', status: 'done', sprintId: 'S-2026W47-48', updatedAt: upd }
    })

  mockTasks.push({
    id: 'T-901',
    title: 'Alex 測試跨裝置工單（NB 進行中）',
    agentId: 'finlab-platform-agent',
    assigneeId: 'alex',
    claimedByMember: 'alex',
    claimedByDevice: 'alex-nb',
    handoffNote: '已開好 feature/alex 分支，交棒下一台裝置接續測試。',
    status: 'in_progress',
    priority: 'P0',
    sprintId: 'S-2026W49-50',
    updatedAt: `${todayStr} 10:15`,
  })

  const sprintMain = {
    sprintId: 'S-2026W47-48',
    startDate: '2026-11-16',
    endDate: '2026-11-29',
    rangeLabel: '11/16 (一) - 11/29 (日) · 2週',
    lengthDays: 14,
    daysLeft: 2,
    goal: '共 6 項 PO 目標（已達成 6 項）',
    goals,
    increments,
    retro: {
      good: [{ id: 'g1', text: '多 Agent 分工加上自動化測試有效守住品質', at: '2026-11-28 12:00' }],
      improve: [{ id: 'i1', text: '成果欄應以目標綁定交付價值呈現，而非直接列出工單', at: '2026-11-28 12:00' }],
      tryNext: [{ id: 't1', text: '雙週 Sprint 立項即綁定 PO 目標與成果卡', at: '2026-11-28 12:00' }],
    },
  }

  const sprintNext = {
    sprintId: 'S-2026W49-50',
    startDate: '2026-11-30',
    endDate: '2026-12-13',
    rangeLabel: '11/30 (一) - 12/13 (日) · 2週',
    lengthDays: 14,
    daysLeft: 14,
    goal: '',
    goals: [
      { id: 'G-01', title: '持續優化公開作品集閱讀與互動體驗', poRequest: '下一雙週規劃預備', status: 'planned', dateLabel: '11/30' },
    ],
    increments: [],
    retro: { good: [], improve: [], tryNext: [] },
  }

  return {
    meta: raw.meta,
    sprint: sprintMain,
    sprints: [sprintNext, sprintMain],
    members,
    devices,
    agents: raw.agents,
    tasks: mockTasks,
    activityLog: raw.activityLog || [],
  }
}

function createSprintServer() {
  const fixture = buildMockSprintFixture()
  const sockets = new Set()

  const server = http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
      const pathname = decodeURIComponent(reqUrl.pathname)

      if (pathname === '/api/auth/status') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ writeProtected: false, unlocked: true, isAdmin: true, memberId: 'frank', memberName: 'Frank', storage: 'local' }))
        return
      }

      if (pathname === '/api/onboarding.md') {
        const mdPath = path.join(DASH_ROOT, 'SCRUM-TEAM-ONBOARDING.md')
        const mid = (reqUrl.searchParams.get('memberId') || 'frank').replace(/[^a-z0-9._-]/gi, '') || 'frank'
        const did = (reqUrl.searchParams.get('deviceId') || `${mid}-nb`).replace(/[^a-zA-Z0-9._-]/g, '') || `${mid}-nb`
        const u = (reqUrl.searchParams.get('url') || 'http://127.0.0.1').replace(/[^a-zA-Z0-9:/._-]/g, '')
        const txt = fs.readFileSync(mdPath, 'utf8')
          .replaceAll('<DASHBOARD_URL>', u)
          .replaceAll('<MEMBER_ID>', mid)
          .replaceAll('<DEVICE_ID>', did)
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' })
        res.end(txt)
        return
      }

      if (pathname === '/api/state') {
        const reqSid = reqUrl.searchParams.get('sprintId')
        const picked = reqSid ? (fixture.sprints.find((s) => s.sprintId === reqSid) || fixture.sprint) : fixture.sprint
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ ...fixture, sprint: picked }))
        return
      }

      if (pathname === '/api/sprints') {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ count: fixture.sprints.length, sprints: fixture.sprints }))
        return
      }

      if (pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        })
        res.write(`event: hello\ndata: ${JSON.stringify({ revision: fixture.meta.revision })}\n\n`)
        return
      }

      const reportMatch = pathname.match(/^\/api\/tasks\/([^/]+)\/report$/)
      if (reportMatch) {
        const taskId = decodeURIComponent(reportMatch[1])
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({
          taskId,
          title: `${taskId} 驗收報告`,
          markdown: `# ${taskId} 驗收紀錄\n\n- 確認雙週 Sprint 駕駛艙可由關聯工單開啟明細報告。`,
        }))
        return
      }

      let rel = pathname.replace(/^\/+/, '')
      if (!rel || rel === 'sprint') rel = 'sprint.html'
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
    closeAll: () =>
      new Promise((resolve) => {
        for (const s of sockets) s.destroy()
        server.close(resolve)
      }),
  }
}

async function setupOfflineRoutes(page) {
  await page.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/|localhost(?::\d+)?\/).*/, (route) =>
    route.abort(),
  )
}

test.describe('雙週制 Sprint 駕駛艙 (/sprint) 煙霧測試', () => {
  /** @type {ReturnType<typeof createSprintServer>} */
  let ctx
  let baseUrl = ''

  test.beforeAll(async () => {
    ctx = createSprintServer()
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

  test('/sprint 雙週制、PO 目標看板、目標綁定成果篩選、關聯工單收合與主題響應式', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await setupOfflineRoutes(page)

    await page.goto(`${baseUrl}/sprint`)
    await expect(page.locator('#sp-meta-sub')).toContainText('S-2026W47-48')
    await expect(page.locator('#sp-meta-sub')).toContainText('2週')
    await expect(page.locator('#sp-goal-text')).toContainText('6/6')

    // 驗證 6 項 PO 目標卡存在，且 2 週燃盡圖 SVG 正常渲染
    await expect(page.locator('#sp-goals-grid .sp-goal-chip')).toHaveCount(6)
    await expect(page.locator('#sp-burndown-wrap svg')).toBeVisible()
    await expect(page.locator('#sp-burndown-legend')).toContainText('14 天制')

    // 驗證每日站會「今天要做／已完成」包含今日完工工單 T-046（綠框 .is-done-today），且昨天完成僅顯示昨天（T-045）
    const teamBRow = page.locator('#sp-standup-body tr').filter({ hasText: 'B 入口門面' })
    await expect(teamBRow.locator('td:nth-child(2)')).toContainText('T-045')
    await expect(teamBRow.locator('td:nth-child(2)')).not.toContainText('T-046')
    await expect(teamBRow.locator('td:nth-child(3) button.sp-chip-link.is-done-today')).toContainText('T-046')

    // 驗證「成果 Increment」僅顯示目標綁定成果卡，不直接傾倒原始工作清單
    const incCards = page.locator('#sp-increment-list .sp-inc-card')
    await expect(incCards).toHaveCount(6)
    await expect(page.locator('#sp-increment-list .sp-inc-goal-tag')).toHaveCount(6)
    await expect(page.locator('#sp-increment-list .sp-deliverables li')).toHaveCount(12)
    await expect(page.locator('#sp-increment-list .sp-task-item')).toHaveCount(0)
    await expect(page.locator('#sp-increment-list .sp-prov-chips')).toHaveCount(0)

    // 點選 PO 目標卡 G-06，成果應即時聚焦為 1 項
    await page.locator('#sp-goals-grid .sp-goal-chip[data-filter-goal="G-06"]').click()
    await expect(incCards).toHaveCount(1)
    await expect(incCards.first()).toContainText('G-06')
    await expect(page.locator('#btn-clear-goal-filter')).toBeVisible()
    await page.locator('#btn-clear-goal-filter').click()
    await expect(incCards).toHaveCount(6)

    // 展開「關聯 N 項工單」並開啟工單明細報告視窗
    const firstProvToggle = page.locator('#sp-increment-list [data-toggle-prov="INC-01"]')
    await firstProvToggle.click()
    await expect(page.locator('#sp-increment-list .sp-prov-chips')).toHaveCount(1)
    await page.locator('#sp-increment-list .sp-prov-chips button[data-open-task="T-001"]').click()
    await expect(page.locator('#sp-modal')).toBeVisible()
    await expect(page.locator('#t-report-box')).toContainText('確認雙週 Sprint 駕駛艙可由關聯工單開啟明細報告')
    await page.locator('#sp-modal-close').click()
    await expect(page.locator('#sp-modal')).toBeHidden()

    // 開啟 PO 目標管理視窗與歷期 Sprint 總覽視窗
    await page.locator('#btn-edit-goal').click()
    await expect(page.locator('#sp-modal-title')).toContainText('PO 目標管理')
    await page.locator('#sp-modal-close').click()

    await page.locator('#btn-show-history').click()
    await expect(page.locator('#sp-modal-title')).toContainText('歷期雙週 Sprint')
    await expect(page.locator('.sp-hist-block')).toHaveCount(2)
    await page.locator('#sp-modal-close').click()

    // 切換 Sprint 週期選單並測試多人多裝置篩選、成員管理與入列指南彈窗
    await page.locator('#sp-sprint-select').selectOption('S-2026W49-50')
    await expect(page.locator('#sp-meta-sub')).toContainText('S-2026W49-50')
    await expect(page.locator('#sp-goals-grid .sp-goal-chip')).toHaveCount(1)
    await expect(page.locator('#sp-team-strip')).toContainText('Frank NB')
    await expect(page.locator('#sp-team-strip')).toContainText('Alex NB')
    await expect(page.locator('#sp-active-list')).toContainText('T-901')
    await page.locator('#sp-member-filter').selectOption('alex')
    await expect(page.locator('#sp-active-list')).toContainText('Alex')
    await expect(page.locator('#sp-active-list')).toContainText('alex-nb')
    await page.locator('#sp-member-filter').selectOption('')

    await page.locator('#btn-manage-team').click()
    await expect(page.locator('#sp-modal-title')).toContainText('Scrum 團隊成員與多裝置管理')
    await expect(page.locator('#sp-modal-body')).toContainText('Alex NB')
    await page.locator('#sp-modal-close').click()

    await page.locator('#btn-onboarding-md').click()
    await expect(page.locator('#sp-modal-title')).toContainText('團隊入列指南')
    await expect(page.locator('#ob-preview')).toContainText('dashboard_client.py')
    await page.locator('#sp-modal-close').click()

    await page.locator('#sp-sprint-select').selectOption('S-2026W47-48')
    await expect(page.locator('#sp-goals-grid .sp-goal-chip')).toHaveCount(6)

    // 驗證 4 套色彩主題切換並於重整後維持
    for (const themeId of ['bento', 'dark', 'notebook', 'sticker']) {
      await page.locator('#sp-theme-select').selectOption(themeId)
      expect(await page.evaluate(() => document.documentElement.getAttribute('data-theme'))).toBe(themeId)
      expect(await page.evaluate(() => localStorage.getItem('frank.sprintDash.theme.v1'))).toBe(themeId)
    }

    // 手機寬度 390×844 無水平捲動溢位
    await page.setViewportSize(MOBILE_VIEWPORT)
    const metrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }))
    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth)

    expect(errors).toEqual([])
  })
})
