<template>
  <div class="market-hub" data-testid="market-hub-page">
    <!-- 頂部大盤總覽與體制條 -->
    <header class="card mh-hero" data-testid="mh-hero">
      <div class="hero-left">
        <div class="hero-title-row">
          <h1>大盤一頁通</h1>
          <span v-if="overview?.as_of" class="asof-pill">資料 {{ overview.as_of }}</span>
          <button
            type="button"
            class="refresh-btn"
            :disabled="loading"
            data-testid="mh-refresh-btn"
            @click="loadOverview(true)"
          >
            {{ loading ? '更新中…' : '↻ 重新整理' }}
          </button>
        </div>

        <div class="hero-indices" v-if="overview">
          <div class="idx-box" data-testid="mh-taiex-quote">
            <span class="idx-lbl">加權指數</span>
            <strong class="idx-val" :class="chgClass(taiexQuote?.change_pct)">
              {{ fmtIdx(taiexQuote?.close) }}
            </strong>
            <span class="idx-chg" :class="chgPillClass(taiexQuote?.change_pct)">
              {{ fmtSignedPct(taiexQuote?.change_pct) }}
            </span>
            <small v-if="overview.levels?.amount_yi" class="idx-amt">
              成交 {{ fmtNum(overview.levels.amount_yi, 0) }} 億
            </small>
          </div>

          <div class="idx-box" data-testid="mh-tpex-quote">
            <span class="idx-lbl">櫃買指數</span>
            <strong class="idx-val" :class="chgClass(tpexQuote?.change_pct)">
              {{ fmtIdx(tpexQuote?.close) }}
            </strong>
            <span class="idx-chg" :class="chgPillClass(tpexQuote?.change_pct)">
              {{ fmtSignedPct(tpexQuote?.change_pct) }}
            </span>
          </div>

          <div class="regime-chip" v-if="overview.market?.badge">
            <span class="regime-badge">{{ overview.market.badge }}</span>
            <span class="risk-hint">建議單筆風險 <strong>{{ overview.market.suggested_risk_pct ?? 2 }}%</strong></span>
          </div>
        </div>
      </div>

      <div class="hero-right">
        <div v-if="overview?.lights?.combined" class="lights-summary" data-testid="mh-lights-summary">
          <div class="lights-head">
            <span class="lights-tag">多空三燈</span>
            <strong>{{ overview.lights.combined.label }}</strong>
          </div>
          <div class="lights-dots" v-if="lightItems.length">
            <span v-for="lt in lightItems" :key="lt.key" class="light-pill" :class="`tone-${lt.tone}`">
              ● {{ lt.title }}：{{ lt.short }}
            </span>
          </div>
        </div>
        <router-link to="/ignition-desk" class="cta-desk-btn" data-testid="go-ignition-desk-btn">
          🎯 個股看盤台 →
        </router-link>
      </div>
    </header>

    <p v-if="errorMsg" class="err-banner" data-testid="mh-error">{{ errorMsg }}</p>

    <div v-if="loading && !overview" class="card loading-box">
      載入大盤支撐壓力、三大法人現貨／期貨與 30 天行事曆中…
    </div>

    <template v-if="overview">
      <!-- 第一列：大盤最近支撐壓力點 + 融資/美股/強弱類股 -->
      <section class="grid-two-wide">
        <article class="card panel-card" data-testid="mh-levels-card">
          <div class="panel-head">
            <h2>📍 最近支撐點與壓力點</h2>
            <span class="panel-sub" v-if="overview.levels?.close">
              現價 {{ fmtIdx(overview.levels.close) }}
            </span>
          </div>

          <div class="sr-highlights">
            <div class="sr-box res">
              <span class="sr-kicker">最近上方壓力</span>
              <template v-if="overview.levels?.nearest_resistance">
                <strong class="sr-price">{{ fmtIdx(overview.levels.nearest_resistance.price) }}</strong>
                <span class="sr-meta">
                  {{ overview.levels.nearest_resistance.label }}
                  （{{ fmtSignedPts(overview.levels.nearest_resistance.gap_pts) }} 點 / {{ fmtSignedPct(overview.levels.nearest_resistance.gap_pct) }}）
                </span>
              </template>
              <span v-else class="muted">目前高於主要均線壓力區</span>
            </div>

            <div class="sr-box sup">
              <span class="sr-kicker">最近下方支撐</span>
              <template v-if="overview.levels?.nearest_support">
                <strong class="sr-price">{{ fmtIdx(overview.levels.nearest_support.price) }}</strong>
                <span class="sr-meta">
                  {{ overview.levels.nearest_support.label }}
                  （{{ fmtSignedPts(overview.levels.nearest_support.gap_pts) }} 點 / {{ fmtSignedPct(overview.levels.nearest_support.gap_pct) }}）
                </span>
              </template>
              <span v-else class="muted">暫無近距均線支撐資料</span>
            </div>
          </div>

          <div v-if="overview.levels?.levels?.length" class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>關鍵價位</th>
                  <th class="num">指數點位</th>
                  <th class="num">距離現價</th>
                  <th>位置</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="lv in overview.levels.levels"
                  :key="lv.label"
                  :class="lv.relation === 'above' ? 'row-above' : 'row-below'"
                >
                  <td>{{ lv.label }}</td>
                  <td class="num strong">{{ fmtIdx(lv.price) }}</td>
                  <td class="num" :class="lv.relation === 'above' ? 'up-txt' : 'down-txt'">
                    {{ fmtSignedPts(lv.gap_pts) }}（{{ fmtSignedPct(lv.gap_pct) }}）
                  </td>
                  <td>
                    <span class="pos-tag" :class="lv.relation">
                      {{ lv.relation === 'above' ? '壓力' : '支撐' }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="empty-note">尚無大盤均線與波段區間資料。</p>
        </article>

        <!-- 補充：融資餘額、前夜美股、強弱類股 -->
        <aside class="side-stack" data-testid="mh-macro-card">
          <article class="card panel-card">
            <div class="panel-head">
              <h2>💵 近 5 日融資餘額變化</h2>
              <span v-if="overview.margin_5d?.latest" class="panel-sub">
                {{ overview.margin_5d.latest.date }}
              </span>
            </div>
            <div v-if="overview.margin_5d?.latest" class="margin-kpi-row">
              <div class="mk-cell">
                <span class="mk-lbl">目前融資餘額</span>
                <strong class="mk-val">{{ fmtNum(overview.margin_5d.latest.balance_yi, 1) }} 億</strong>
              </div>
              <div class="mk-cell">
                <span class="mk-lbl">單日增減</span>
                <strong class="mk-val" :class="chgClass(overview.margin_5d.latest.chg_yi)">
                  {{ fmtSignedNum(overview.margin_5d.latest.chg_yi, 1) }} 億
                </strong>
              </div>
              <div class="mk-cell">
                <span class="mk-lbl">近 5 日累計</span>
                <strong class="mk-val" :class="chgClass(overview.margin_5d.latest.chg_5d_yi)">
                  {{ fmtSignedNum(overview.margin_5d.latest.chg_5d_yi, 1) }} 億
                </strong>
              </div>
            </div>
            <div v-if="overview.margin_5d?.days?.length" class="mini-days-row">
              <div v-for="d in overview.margin_5d.days" :key="d.date" class="mini-day-chip">
                <span>{{ shortDate(d.date) }}</span>
                <strong :class="chgClass(d.chg_yi)">{{ fmtSignedNum(d.chg_yi, 1) }}億</strong>
              </div>
            </div>
            <p v-else class="empty-note">目前無融資餘額資料（非交易日或外部配額受限）。</p>
          </article>

          <article class="card panel-card">
            <div class="panel-head">
              <h2>🇺🇸 前夜美股與波動指標</h2>
            </div>
            <div v-if="overview.us_pulse?.length" class="us-grid">
              <div v-for="u in overview.us_pulse" :key="u.symbol" class="us-tile">
                <span class="us-lbl">{{ u.label }}</span>
                <strong class="us-val">{{ fmtNum(u.close, 2) }}</strong>
                <span class="us-chg" :class="u.symbol === '^VIX' ? 'vix-txt' : chgClass(u.change_pct)">
                  {{ fmtSignedPct(u.change_pct) }}
                </span>
              </div>
            </div>
            <p v-else class="empty-note">前夜美股報價暫時無法取得。</p>
          </article>

          <article class="card panel-card">
            <div class="panel-head">
              <h2>🔥 類股資金強弱（前 3 ／ 後 3）</h2>
              <span v-if="overview.sectors?.date" class="panel-sub">{{ overview.sectors.date }}</span>
            </div>
            <div v-if="overview.sectors?.top?.length || overview.sectors?.bottom?.length" class="sectors-split">
              <div>
                <div class="sec-kicker up-txt">領漲類股</div>
                <ul class="sec-list">
                  <li v-for="s in overview.sectors.top" :key="'top-' + s.id">
                    <span>{{ s.name }}</span>
                    <strong class="up-txt">{{ fmtSignedPct(s.pct_change) }}</strong>
                  </li>
                </ul>
              </div>
              <div>
                <div class="sec-kicker down-txt">弱勢類股</div>
                <ul class="sec-list">
                  <li v-for="s in overview.sectors.bottom" :key="'bot-' + s.id">
                    <span>{{ s.name }}</span>
                    <strong class="down-txt">{{ fmtSignedPct(s.pct_change) }}</strong>
                  </li>
                </ul>
              </div>
            </div>
            <p v-else class="empty-note">暫無類股輪動排行資料。</p>
          </article>
        </aside>
      </section>

      <!-- 第二列：已過一週三大法人現貨買賣超 ＋ 已過一週台指期多空變化 -->
      <section class="grid-two-equal">
        <article class="card panel-card" data-testid="mh-spot-card">
          <div class="panel-head">
            <h2>🏦 近一週三大法人現貨買賣超（億元）</h2>
          </div>

          <div v-if="overview.spot_5d?.sum_5d" class="sum-strip">
            <div class="sum-cell">
              <span>外資 5 日</span>
              <strong :class="chgClass(overview.spot_5d.sum_5d.foreign_yi)">
                {{ fmtSignedNum(overview.spot_5d.sum_5d.foreign_yi, 1) }} 億
              </strong>
            </div>
            <div class="sum-cell">
              <span>投信 5 日</span>
              <strong :class="chgClass(overview.spot_5d.sum_5d.trust_yi)">
                {{ fmtSignedNum(overview.spot_5d.sum_5d.trust_yi, 1) }} 億
              </strong>
            </div>
            <div class="sum-cell">
              <span>自營 5 日</span>
              <strong :class="chgClass(overview.spot_5d.sum_5d.dealer_yi)">
                {{ fmtSignedNum(overview.spot_5d.sum_5d.dealer_yi, 1) }} 億
              </strong>
            </div>
            <div class="sum-cell total">
              <span>合計 5 日</span>
              <strong :class="chgClass(overview.spot_5d.sum_5d.total_yi)">
                {{ fmtSignedNum(overview.spot_5d.sum_5d.total_yi, 1) }} 億
              </strong>
            </div>
          </div>

          <div v-if="overview.spot_5d?.days?.length" class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th class="num">外資</th>
                  <th class="num">投信</th>
                  <th class="num">自營商</th>
                  <th class="num">三大合計</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="d in spotDaysDesc" :key="d.date">
                  <td>{{ shortDate(d.date) }}</td>
                  <td class="num" :class="chgClass(d.foreign_yi)">{{ fmtSignedNum(d.foreign_yi, 1) }}</td>
                  <td class="num" :class="chgClass(d.trust_yi)">{{ fmtSignedNum(d.trust_yi, 1) }}</td>
                  <td class="num" :class="chgClass(d.dealer_yi)">{{ fmtSignedNum(d.dealer_yi, 1) }}</td>
                  <td class="num strong" :class="chgClass(d.total_yi)">{{ fmtSignedNum(d.total_yi, 1) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="empty-note">近 5 日三大法人買賣超資料暫時無法取得。</p>
        </article>

        <article class="card panel-card" data-testid="mh-futures-card">
          <div class="panel-head">
            <h2>📊 近一週外資與三大法人台指期多／空變化（口）</h2>
          </div>

          <div v-if="overview.futures_5d?.latest" class="sum-strip">
            <div class="sum-cell">
              <span>外資淨未平倉</span>
              <strong :class="chgClass(overview.futures_5d.latest.foreign_net)">
                {{ fmtSignedInt(overview.futures_5d.latest.foreign_net) }} 口
              </strong>
            </div>
            <div class="sum-cell">
              <span>外資較前日</span>
              <strong :class="chgClass(overview.futures_5d.latest.foreign_chg_1d)">
                {{ fmtSignedInt(overview.futures_5d.latest.foreign_chg_1d) }} 口
              </strong>
            </div>
            <div class="sum-cell">
              <span>外資近 5 日變化</span>
              <strong :class="chgClass(overview.futures_5d.latest.foreign_chg_5d)">
                {{ fmtSignedInt(overview.futures_5d.latest.foreign_chg_5d) }} 口
              </strong>
            </div>
            <div class="sum-cell total">
              <span>三大法人合計</span>
              <strong :class="chgClass(overview.futures_5d.latest.total_net)">
                {{ fmtSignedInt(overview.futures_5d.latest.total_net) }} 口
              </strong>
            </div>
          </div>

          <div v-if="overview.futures_5d?.days?.length" class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>日期</th>
                  <th class="num">外資多單</th>
                  <th class="num">外資空單</th>
                  <th class="num">外資淨口數</th>
                  <th class="num">日變化</th>
                  <th class="num">三大合計</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="d in futuresDaysDesc" :key="d.date">
                  <td>{{ shortDate(d.date) }}</td>
                  <td class="num">{{ d.has_contracts ? fmtInt(d.foreign_long) : '—' }}</td>
                  <td class="num">{{ d.has_contracts ? fmtInt(d.foreign_short) : '—' }}</td>
                  <td class="num strong" :class="chgClass(d.foreign_net)">
                    {{ d.has_contracts ? fmtSignedInt(d.foreign_net) : '—' }}
                  </td>
                  <td class="num" :class="chgClass(d.foreign_chg_1d)">
                    {{ fmtSignedInt(d.foreign_chg_1d) }}
                  </td>
                  <td class="num" :class="chgClass(d.total_net)">
                    {{ fmtSignedInt(d.total_net) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-else class="empty-note">近 5 日台指期法人未平倉明細暫時無法取得。</p>
        </article>
      </section>

      <!-- 第三列：重大新聞與總經焦點 + 未來 30 天重大行事曆 -->
      <section class="grid-news-cal">
        <article class="card panel-card" data-testid="mh-news-card">
          <div class="panel-head">
            <h2>📰 大盤重大新聞與總經焦點</h2>
            <button
              type="button"
              class="ai-btn"
              :disabled="aiLoading || !overview.news?.length"
              data-testid="mh-news-ai-btn"
              @click="summarizeNews"
            >
              {{ aiLoading ? 'AI 整理中…' : '✨ AI 重點整理' }}
            </button>
          </div>

          <div v-if="aiSummary" class="ai-box" data-testid="mh-news-ai-box">
            <div class="ai-box-title">AI 盤勢重點摘要（僅依下方標題整理）</div>
            <p class="ai-box-body">{{ aiSummary }}</p>
          </div>
          <p v-if="aiError" class="ai-err">{{ aiError }}</p>

          <ul v-if="overview.news?.length" class="news-list">
            <li v-for="(item, idx) in overview.news" :key="idx" class="news-row">
              <a
                v-if="item.link"
                :href="item.link"
                target="_blank"
                rel="noopener noreferrer"
                class="news-link"
              >
                {{ item.title }}
              </a>
              <span v-else class="news-link">{{ item.title }}</span>
              <span class="news-meta">
                {{ item.source || '焦點' }}
                <template v-if="item.published"> · {{ item.published }}</template>
              </span>
            </li>
          </ul>
          <p v-else class="empty-note">目前暫無大盤頭條新聞。</p>
        </article>

        <article class="card panel-card" data-testid="mh-calendar-card">
          <div class="panel-head">
            <h2>📅 未來 30 天重大行事曆（營收＋除權息）</h2>
            <button
              type="button"
              class="filter-pill-btn"
              :class="{ active: onlyWatchlist }"
              data-testid="mh-cal-watch-filter"
              @click="onlyWatchlist = !onlyWatchlist"
            >
              {{ onlyWatchlist ? `★ 只看自選 (${watchlistSet.size})` : '顯示全部' }}
            </button>
          </div>

          <div v-if="overview.calendar_30d?.revenue_deadline" class="rev-banner">
            <strong>📌 月營收公告截止：{{ overview.calendar_30d.revenue_deadline.date }}</strong>
            <span>{{ overview.calendar_30d.revenue_deadline.title }}</span>
          </div>

          <div class="cal-section">
            <h3 class="cal-subhead">重要事件／法規日期（未來 30 天）</h3>
            <ul v-if="overview.calendar_30d?.events?.length" class="event-list">
              <li v-for="ev in overview.calendar_30d.events" :key="ev.id || ev.title" class="event-row">
                <span class="ev-date">{{ shortDate(ev.date) }}</span>
                <span class="ev-cat">{{ categoryLabel(ev.category) }}</span>
                <span class="ev-title">{{ ev.title }}</span>
              </li>
            </ul>
            <p v-else class="empty-note">未來 30 天無內建重大總經事件。</p>
          </div>

          <div class="cal-section">
            <h3 class="cal-subhead">
              上市櫃除權息預告
              <small v-if="filteredExDividends.length">（共 {{ filteredExDividends.length }} 筆，點個股直接看盤）</small>
            </h3>
            <div v-if="filteredExDividends.length" class="table-wrap cal-table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>市場</th>
                    <th>個股</th>
                    <th class="num">現金股利</th>
                    <th class="num">股票股利</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="ex in filteredExDividends.slice(0, 40)" :key="`${ex.date}-${ex.symbol}`">
                    <td>{{ shortDate(ex.date) }}</td>
                    <td><span class="mkt-badge">{{ ex.market || 'TWSE' }}</span></td>
                    <td>
                      <router-link
                        :to="`/ignition-desk?symbol=${encodeURIComponent(ex.symbol)}`"
                        class="sym-jump-link"
                        data-testid="cal-stock-link"
                      >
                        <span v-if="watchlistSet.has(ex.symbol)" class="star-mark">★</span>
                        <strong>{{ ex.symbol }}</strong> {{ ex.name }}
                      </router-link>
                    </td>
                    <td class="num strong">{{ ex.cash_dividend > 0 ? `${fmtNum(ex.cash_dividend, 2)} 元` : '—' }}</td>
                    <td class="num">{{ ex.stock_dividend > 0 ? `${fmtNum(ex.stock_dividend, 2)} 股` : '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty-note">
              {{ onlyWatchlist ? '未來 30 天內自選股無除權息排程（點右上角切回「顯示全部」）。' : '未來 30 天暫無已公告之除權息資料。' }}
            </p>
          </div>
        </article>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { loadWatchlist, WATCHLIST_STORAGE_KEY } from '../lib/watchlist.js'

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

const overview = ref(null)
const loading = ref(false)
const errorMsg = ref('')

const aiLoading = ref(false)
const aiSummary = ref('')
const aiError = ref('')

const onlyWatchlist = ref(false)
const watchlistList = ref(loadWatchlist())
const watchlistSet = computed(() => new Set(watchlistList.value))

const taiexQuote = computed(() => overview.value?.market?.taiex || null)
const tpexQuote = computed(() => overview.value?.market?.tpex || null)

const lightItems = computed(() => {
  const lt = overview.value?.lights?.lights
  if (!lt) return []
  const statusMap = {
    extreme_short: '極端淨空',
    bullish_shift: '部位轉多',
    neutral: '中性',
    insufficient: '資料不足',
    shock: '斷頭潮',
    sharp_decline: '急減',
    stabilizing: '止穩',
    overheated: '過熱',
    deleveraging: '去槓桿',
    normal: '正常',
  }
  const map = [
    { key: 'trend', title: '趨勢' },
    { key: 'foreign_futures', title: '期貨' },
    { key: 'margin', title: '融資' },
  ]
  return map
    .filter(m => lt[m.key])
    .map(m => {
      const node = lt[m.key]
      const short = m.key === 'trend'
        ? (node.above_ma200 === true ? '站上年線(偏多)' : (node.above_ma200 === false ? '跌破年線(偏空)' : (node.label || '—')))
        : (statusMap[node.status] || node.label || '—')
      return {
        key: m.key,
        title: m.title,
        tone: node.tone || 'flat',
        short,
      }
    })
})

const spotDaysDesc = computed(() => [...(overview.value?.spot_5d?.days || [])].reverse())
const futuresDaysDesc = computed(() => [...(overview.value?.futures_5d?.days || [])].reverse())

const filteredExDividends = computed(() => {
  const list = overview.value?.calendar_30d?.ex_dividends || []
  if (!onlyWatchlist.value) return list
  return list.filter(ex => watchlistSet.value.has(String(ex.symbol || '').toUpperCase()))
})

function onStorage(e) {
  if (!e || e.key === WATCHLIST_STORAGE_KEY) {
    watchlistList.value = loadWatchlist()
  }
}

async function loadOverview(force = false) {
  loading.value = true
  errorMsg.value = ''
  try {
    const qs = force ? '?force=true' : ''
    const resp = await fetch(`${API_BASE}/api/v1/market-hub/overview${qs}`)
    const payload = await resp.json()
    if (!resp.ok || !payload?.success) {
      throw new Error(payload?.detail || '載入大盤一頁通失敗')
    }
    overview.value = payload.data
  } catch (err) {
    errorMsg.value = err?.message || '無法取得大盤總覽資料'
  } finally {
    loading.value = false
  }
}

async function summarizeNews() {
  if (!overview.value?.news?.length) return
  aiLoading.value = true
  aiError.value = ''
  try {
    const resp = await fetch(`${API_BASE}/api/v1/market-hub/news-summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articles: overview.value.news }),
    })
    const payload = await resp.json()
    if (!resp.ok || !payload?.success) {
      throw new Error(payload?.detail || 'AI 整理失敗')
    }
    aiSummary.value = payload.data?.summary || ''
  } catch (err) {
    aiError.value = err?.message || 'AI 服務暫時無法使用'
  } finally {
    aiLoading.value = false
  }
}

function fmtIdx(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const num = Number(n)
  return num >= 1000 ? num.toLocaleString('en-US', { maximumFractionDigits: 2 }) : num.toFixed(2)
}
function fmtNum(n, digits = 2) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}
function fmtInt(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return Math.round(Number(n)).toLocaleString('en-US')
}
function fmtSignedInt(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Math.round(Number(n))
  return `${v > 0 ? '+' : ''}${v.toLocaleString('en-US')}`
}
function fmtSignedNum(n, digits = 1) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}`
}
function fmtSignedPts(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Math.round(Number(n))
  return `${v > 0 ? '+' : ''}${v.toLocaleString('en-US')}`
}
function fmtSignedPct(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`
}
function chgClass(n) {
  if (n == null || Number.isNaN(Number(n)) || Number(n) === 0) return ''
  return Number(n) > 0 ? 'up-txt' : 'down-txt'
}
function chgPillClass(n) {
  if (n == null || Number.isNaN(Number(n)) || Number(n) === 0) return ''
  return Number(n) > 0 ? 'up-pill' : 'down-pill'
}
function shortDate(d) {
  return String(d || '').slice(5) || '—'
}
function categoryLabel(cat) {
  const map = {
    macro: '總經',
    settlement: '結算',
    dividend: '除權息',
    revenue: '營收',
    earnings: '財報',
    holiday: '休市',
  }
  return map[cat] || '事件'
}

onMounted(() => {
  window.addEventListener('storage', onStorage)
  loadOverview(false)
})

onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
})
</script>

<style scoped>
.market-hub {
  display: flex;
  flex-direction: column;
  gap: 14px;
  font-size: 0.98rem;
  line-height: 1.55;
}

.mh-hero {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
}
.hero-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hero-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.hero-title-row h1 {
  margin: 0;
  font-size: 1.45rem;
  font-weight: 800;
  color: var(--heading);
}
.asof-pill {
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: 0.85rem;
  font-family: var(--font-mono);
}
.refresh-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}
.refresh-btn:hover:not(:disabled) {
  border-color: var(--accent-blue);
  color: var(--accent-blue);
}

.hero-indices {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}
.idx-box {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.idx-lbl { color: var(--text-secondary); font-weight: 700; font-size: 0.92rem; }
.idx-val { font-size: 1.32rem; font-weight: 800; color: var(--heading); }
.idx-chg {
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.88rem;
  font-weight: 700;
}
.idx-amt { color: var(--text-muted); font-size: 0.85rem; }

.regime-chip {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent-blue) 12%, var(--bg-well));
  border: 1px solid color-mix(in srgb, var(--accent-blue) 35%, transparent);
  font-size: 0.9rem;
}
.regime-badge { font-weight: 800; color: var(--heading); }
.risk-hint { color: var(--text-secondary); }

.hero-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.lights-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
}
.lights-head { display: flex; align-items: center; gap: 8px; font-size: 0.9rem; }
.lights-tag {
  padding: 1px 7px;
  border-radius: 5px;
  background: var(--bg-card);
  color: var(--text-secondary);
  font-size: 0.8rem;
  font-weight: 700;
}
.lights-dots { display: flex; flex-wrap: wrap; gap: 8px; font-size: 0.84rem; }
.light-pill { color: var(--text-secondary); }
.light-pill.tone-good { color: var(--chart-down); font-weight: 700; }
.light-pill.tone-warn { color: #D97706; font-weight: 700; }
.light-pill.tone-bad { color: var(--chart-up); font-weight: 700; }

.cta-desk-btn {
  display: inline-flex;
  align-items: center;
  padding: 10px 18px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--accent-blue), var(--accent-purple));
  color: var(--on-accent);
  font-weight: 800;
  font-size: 0.96rem;
  text-decoration: none;
  white-space: nowrap;
}

.err-banner {
  margin: 0;
  padding: 12px 16px;
  border-radius: 10px;
  background: rgba(220, 38, 38, 0.14);
  color: var(--chart-up);
  font-weight: 700;
}
.loading-box { padding: 36px; text-align: center; color: var(--text-secondary); font-size: 1rem; }

.grid-two-wide {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.grid-two-equal {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}
.grid-news-cal {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.25fr);
  gap: 14px;
  align-items: start;
}

.side-stack { display: flex; flex-direction: column; gap: 14px; }
.panel-card { padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.panel-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.panel-head h2 { margin: 0; font-size: 1.12rem; font-weight: 800; color: var(--heading); }
.panel-sub { font-size: 0.88rem; color: var(--text-secondary); font-family: var(--font-mono); }

.sr-highlights {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.sr-box {
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.sr-box.res { border-left: 4px solid var(--chart-up); }
.sr-box.sup { border-left: 4px solid var(--chart-down); }
.sr-kicker { font-size: 0.85rem; font-weight: 700; color: var(--text-secondary); }
.sr-price { font-size: 1.28rem; font-family: var(--font-mono); color: var(--heading); }
.sr-meta { font-size: 0.88rem; color: var(--text-secondary); font-family: var(--font-mono); }

.table-wrap { width: 100%; overflow-x: auto; }
.cal-table-scroll { max-height: 360px; overflow-y: auto; }
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.92rem;
  font-variant-numeric: tabular-nums;
}
.data-table th {
  text-align: left;
  padding: 8px 8px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: 0.86rem;
  font-weight: 700;
  white-space: nowrap;
}
.data-table td {
  padding: 8px 8px;
  border-bottom: 1px dashed var(--border-color);
  color: var(--text-primary);
  white-space: nowrap;
}
.data-table th.num, .data-table td.num { text-align: right; font-family: var(--font-mono); }
.data-table td.strong { font-weight: 800; }

.pos-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.82rem;
  font-weight: 700;
}
.pos-tag.above { background: rgba(220, 38, 38, 0.14); color: var(--chart-up); }
.pos-tag.below { background: rgba(22, 163, 74, 0.14); color: var(--chart-down); }

.margin-kpi-row, .sum-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 8px;
}
.mk-cell, .sum-cell {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mk-lbl, .sum-cell span { font-size: 0.84rem; color: var(--text-secondary); }
.mk-val, .sum-cell strong { font-size: 1.04rem; font-family: var(--font-mono); font-weight: 800; white-space: nowrap; }

.mini-days-row { display: flex; flex-wrap: wrap; gap: 6px; }
.mini-day-chip {
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--bg-well);
  font-size: 0.84rem;
  font-family: var(--font-mono);
  display: inline-flex;
  gap: 6px;
}

.us-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.us-tile {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-family: var(--font-mono);
}
.us-lbl { font-size: 0.84rem; color: var(--text-secondary); font-family: inherit; }
.us-val { font-size: 1.02rem; font-weight: 800; color: var(--heading); }
.us-chg { font-size: 0.88rem; font-weight: 700; }
.vix-txt { color: #D97706; }

.sectors-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.sec-kicker { font-size: 0.88rem; font-weight: 800; margin-bottom: 6px; }
.sec-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
.sec-list li {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  font-size: 0.9rem;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--bg-well);
}

.ai-btn, .filter-pill-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--accent-blue);
  background: color-mix(in srgb, var(--accent-blue) 12%, var(--bg-card));
  color: var(--accent-blue);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}
.filter-pill-btn.active { background: var(--accent-blue); color: var(--on-accent); }
.ai-box {
  padding: 12px 14px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--accent-blue) 10%, var(--bg-well));
  border: 1px solid color-mix(in srgb, var(--accent-blue) 35%, transparent);
}
.ai-box-title { font-weight: 800; font-size: 0.9rem; color: var(--accent-blue); margin-bottom: 4px; }
.ai-box-body { margin: 0; white-space: pre-line; font-size: 0.94rem; }
.ai-err { margin: 0; color: var(--chart-up); font-size: 0.9rem; font-weight: 700; }

.news-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
.news-row {
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.news-link {
  color: var(--text-primary);
  text-decoration: none;
  font-weight: 700;
  font-size: 0.98rem;
  line-height: 1.45;
}
.news-link:hover { color: var(--accent-blue); text-decoration: underline; }
.news-meta { font-size: 0.84rem; color: var(--text-muted); }

.rev-banner {
  padding: 10px 12px;
  border-radius: 9px;
  background: color-mix(in srgb, #D97706 14%, var(--bg-well));
  border: 1px solid color-mix(in srgb, #D97706 40%, transparent);
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 0.92rem;
}
.cal-section { display: flex; flex-direction: column; gap: 8px; }
.cal-subhead { margin: 0; font-size: 0.95rem; font-weight: 800; color: var(--heading); }
.cal-subhead small { font-weight: 500; color: var(--text-secondary); }
.event-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
.event-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--bg-well);
  font-size: 0.92rem;
}
.ev-date { font-family: var(--font-mono); font-weight: 800; color: var(--heading); }
.ev-cat, .mkt-badge {
  padding: 2px 7px;
  border-radius: 5px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--text-secondary);
}
.sym-jump-link { color: var(--accent-blue); text-decoration: none; font-size: 0.94rem; }
.sym-jump-link:hover { text-decoration: underline; }
.star-mark { color: #D97706; margin-right: 4px; }

.up-txt { color: var(--chart-up); }
.down-txt { color: var(--chart-down); }
.up-pill { background: var(--chart-up-soft, rgba(192, 57, 54, 0.14)); color: var(--chart-up); }
.down-pill { background: var(--chart-down-soft, rgba(28, 110, 59, 0.14)); color: var(--chart-down); }
.muted, .empty-note { color: var(--text-muted); margin: 0; font-size: 0.92rem; }

@media (max-width: 1100px) {
  .grid-two-wide, .grid-two-equal, .grid-news-cal { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .sr-highlights, .us-grid, .sectors-split { grid-template-columns: 1fr; }
  .mh-hero { padding: 12px 14px; }
  .panel-card { padding: 14px; }
}
</style>
