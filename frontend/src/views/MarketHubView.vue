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
      載入大盤支撐壓力、三大法人現貨／期貨、夜盤 ADR、亞幣匯率與三個月行事曆中…
    </div>

    <template v-if="overview">
      <!-- 第一列：大盤最近支撐壓力點 + 融資組合圖 / 美股夜盤ADR / 強弱類股 -->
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

          <MarketKlineChart
            v-if="overview.kline?.candles?.length"
            :kline="overview.kline"
            :levels="overview.levels"
          />
          <div v-else-if="overview.levels?.levels?.length" class="table-wrap">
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

        <!-- 右側欄：融資組合圖、前夜美股／夜盤／自選ADR、強弱類股 -->
        <aside class="side-stack" data-testid="mh-macro-card">
          <article class="card panel-card" data-testid="mh-margin-card">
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
                  <small v-if="overview.margin_5d.latest.chg_5d_pct != null">
                    ({{ fmtSignedPct(overview.margin_5d.latest.chg_5d_pct) }})
                  </small>
                </strong>
              </div>
            </div>
            <MarginComboChart v-if="overview.margin_5d?.days?.length" :days="overview.margin_5d.days" />
            <p v-else class="empty-note">目前無融資餘額資料（非交易日或外部配額受限）。</p>
          </article>

          <article class="card panel-card" data-testid="mh-us-card">
            <div class="panel-head">
              <h2>🇺🇸 前夜美股、台指期夜盤與台股 ADR</h2>
              <button
                type="button"
                class="mini-btn"
                :class="{ active: adrEditOpen }"
                data-testid="adr-custom-btn"
                @click="adrEditOpen = !adrEditOpen"
              >
                ⚙ 自選 ADR
              </button>
            </div>

            <div v-if="overview.us_pulse?.length" class="us-grid">
              <div v-for="u in overview.us_pulse" :key="u.symbol" class="us-tile">
                <span class="us-lbl">{{ u.label }}</span>
                <strong class="us-val">{{ u.close != null ? fmtIdx(u.close) : '—' }}</strong>
                <span class="us-chg" :class="u.symbol === '^VIX' ? 'vix-txt' : chgClass(u.change_pct)">
                  {{ fmtSignedPct(u.change_pct) }}
                </span>
              </div>
            </div>

            <!-- 可自選台股重要 ADR -->
            <div class="adr-block">
              <div class="adr-subhead">
                <span>台股重要 ADR（可自選）</span>
                <small v-if="adrLoading" class="muted">更新報價中…</small>
              </div>

              <div v-if="adrEditOpen" class="adr-picker" data-testid="adr-custom-panel">
                <div class="adr-checks">
                  <label v-for="p in adrPresetList" :key="p.symbol" class="adr-chk">
                    <input
                      type="checkbox"
                      :checked="selectedAdrs.includes(p.symbol)"
                      @change="toggleAdrSymbol(p.symbol)"
                    />
                    <span>{{ p.label }} ({{ p.symbol }})</span>
                  </label>
                </div>
                <div class="adr-add-row">
                  <input
                    v-model="customAdrInput"
                    type="text"
                    class="adr-input"
                    placeholder="自訂美股代號如 NVDA、AAPL"
                    data-testid="adr-custom-input"
                    @keyup.enter="addCustomAdr"
                  />
                  <button type="button" class="mini-btn" data-testid="adr-add-btn" @click="addCustomAdr">＋加入</button>
                  <button type="button" class="mini-btn" @click="resetAdrs">重設預設</button>
                </div>
              </div>

              <div v-if="displayedAdrs.length" class="us-grid adr-grid" data-testid="adr-quotes-grid">
                <div v-for="a in displayedAdrs" :key="a.symbol" class="us-tile">
                  <div class="adr-tile-top">
                    <span class="us-lbl">{{ a.label }}</span>
                    <button
                      v-if="adrEditOpen"
                      type="button"
                      class="adr-rm-btn"
                      :title="`移除 ${a.symbol}`"
                      @click="removeAdrSymbol(a.symbol)"
                    >
                      ✕
                    </button>
                  </div>
                  <strong class="us-val">{{ a.close != null ? fmtNum(a.close, 2) : '—' }}</strong>
                  <span class="us-chg" :class="chgClass(a.change_pct)">
                    {{ fmtSignedPct(a.change_pct) }}
                  </span>
                </div>
              </div>
              <p v-else class="empty-note">尚未勾選 ADR，請點上方「⚙ 自選 ADR」。</p>
            </div>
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

      <!-- 第二列：已過一週三大法人現貨分色柱狀圖 ＋ 已過一週台指期分色柱狀圖 -->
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

          <InstBarChart
            v-if="overview.spot_5d?.days?.length"
            data-testid="mh-spot-chart"
            :days="overview.spot_5d.days"
            :series="spotSeries"
            unit="億"
            :decimals="1"
            aria-label="近一週三大法人現貨買賣超柱狀圖"
          />
          <p v-else class="empty-note">近 5 日三大法人買賣超資料暫時無法取得。</p>
        </article>

        <article class="card panel-card" data-testid="mh-futures-card">
          <div class="panel-head">
            <h2>📊 近一週外資與三大法人台指期多／空變化（口）</h2>
            <div class="seg-btns">
              <button
                type="button"
                class="mini-btn"
                :class="{ active: futuresMode === 'net' }"
                data-testid="fut-mode-net"
                @click="futuresMode = 'net'"
              >
                法人淨口數
              </button>
              <button
                type="button"
                class="mini-btn"
                :class="{ active: futuresMode === 'ls' }"
                data-testid="fut-mode-ls"
                @click="futuresMode = 'ls'"
              >
                外資多空對照
              </button>
            </div>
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

          <InstBarChart
            v-if="overview.futures_5d?.days?.length"
            data-testid="mh-futures-chart"
            :days="overview.futures_5d.days"
            :series="futuresMode === 'ls' ? futuresLsSeries : futuresNetSeries"
            :signed-colors="futuresMode !== 'ls'"
            unit="口"
            :decimals="0"
            aria-label="近一週台指期三大法人多空變化柱狀圖"
          />
          <p v-else class="empty-note">近 5 日台指期法人未平倉明細暫時無法取得。</p>
        </article>
      </section>

      <!-- 第三列：台幣／韓幣／日幣／人民幣 對美元近一個月匯率變化折線圖 -->
      <FxRatesChart v-if="overview.fx_30d" :fx="overview.fx_30d" />

      <!-- 第四列：重大新聞與總經焦點（多空持平標註） + 上月/本月/次月行事曆表格 -->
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

          <div v-if="overview.news?.length" class="news-filter-bar">
            <button
              v-for="nf in newsFilters"
              :key="nf.id"
              type="button"
              class="mini-btn"
              :class="{ active: newsFilter === nf.id }"
              :data-testid="`news-filter-${nf.id}`"
              @click="newsFilter = nf.id"
            >
              {{ nf.label }} ({{ nf.count }})
            </button>
          </div>

          <div v-if="aiSummary" class="ai-box" data-testid="mh-news-ai-box">
            <div class="ai-box-title">AI 盤勢重點摘要（僅依下方標題整理）</div>
            <p class="ai-box-body">{{ aiSummary }}</p>
          </div>
          <p v-if="aiError" class="ai-err">{{ aiError }}</p>

          <ul v-if="filteredNews.length" class="news-list">
            <li v-for="(item, idx) in filteredNews" :key="idx" class="news-row">
              <div class="news-title-line">
                <span
                  class="sent-pill"
                  :class="item.sentiment || 'neutral'"
                  data-testid="news-sentiment-badge"
                >
                  {{ item.sentiment_label || '持平' }}
                </span>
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
              </div>
              <span class="news-meta">
                {{ item.source || '焦點' }}
                <template v-if="item.published"> · {{ item.published }}</template>
              </span>
            </li>
          </ul>
          <p v-else class="empty-note">目前無符合條件的大盤新聞標題。</p>
        </article>

        <MarketCalendarMonth
          :calendar-months="calendarMonthsPayload"
          :watchlist-set="watchlistSet"
        />
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { loadWatchlist, WATCHLIST_STORAGE_KEY } from '../lib/watchlist.js'
import MarketKlineChart from '../components/MarketKlineChart.vue'
import MarginComboChart from '../components/MarginComboChart.vue'
import InstBarChart from '../components/InstBarChart.vue'
import FxRatesChart from '../components/FxRatesChart.vue'
import MarketCalendarMonth from '../components/MarketCalendarMonth.vue'

const API_BASE = import.meta.env.VITE_API_BASE ?? ''
const ADR_STORAGE_KEY = 'finlab_custom_adrs_v1'
const DEFAULT_ADRS = ['TSM', 'UMC', 'ASX', 'CHT']

const spotSeries = [
  { key: 'foreign_yi', label: '外資', color: '#2563EB' },
  { key: 'trust_yi', label: '投信', color: '#EA580C' },
  { key: 'dealer_yi', label: '自營商', color: '#9333EA' },
  { key: 'total_yi', label: '三大合計', color: '#0D9488' },
]

const futuresNetSeries = [
  { key: 'foreign_net', label: '外資淨口數', color: '#2563EB' },
  { key: 'trust_net', label: '投信淨口數', color: '#EA580C' },
  { key: 'dealer_net', label: '自營淨口數', color: '#9333EA' },
  { key: 'total_net', label: '三大合計', color: '#0D9488' },
]

const futuresLsSeries = [
  { key: 'foreign_long', label: '外資多單', color: '#DC2626' },
  { key: 'foreign_short', label: '外資空單', color: '#16A34A' },
]

const overview = ref(null)
const loading = ref(false)
const errorMsg = ref('')

const aiLoading = ref(false)
const aiSummary = ref('')
const aiError = ref('')

const futuresMode = ref('net')
const newsFilter = ref('all')

function loadStoredAdrs() {
  try {
    const raw = localStorage.getItem(ADR_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) {
        return parsed.map(s => String(s).trim().toUpperCase()).filter(Boolean)
      }
    }
  } catch { /* ignore */ }
  return [...DEFAULT_ADRS]
}

const selectedAdrs = ref(loadStoredAdrs())
const customAdrList = ref(null)
const adrEditOpen = ref(false)
const adrLoading = ref(false)
const customAdrInput = ref('')

const adrPresetList = computed(() => overview.value?.adr_presets || [
  { symbol: 'TSM', label: '台積電 ADR' },
  { symbol: 'UMC', label: '聯電 ADR' },
  { symbol: 'ASX', label: '日月光 ADR' },
  { symbol: 'CHT', label: '中華電 ADR' },
  { symbol: 'IMOS', label: '南茂 ADR' },
  { symbol: 'HIMX', label: '奇景光電 ADR' },
])

const displayedAdrs = computed(() => {
  if (customAdrList.value) return customAdrList.value
  return overview.value?.adr_quotes || []
})

async function refreshAdrQuotes(syms) {
  const list = (syms || []).filter(Boolean)
  try {
    localStorage.setItem(ADR_STORAGE_KEY, JSON.stringify(list))
  } catch { /* ignore */ }
  if (!list.length) {
    customAdrList.value = []
    return
  }
  adrLoading.value = true
  try {
    const resp = await fetch(`${API_BASE}/api/v1/market-hub/adr-quotes?symbols=${encodeURIComponent(list.join(','))}`)
    const payload = await resp.json()
    if (resp.ok && payload?.success) {
      customAdrList.value = payload.data?.items || []
    }
  } catch { /* keep existing */ } finally {
    adrLoading.value = false
  }
}

function toggleAdrSymbol(sym) {
  const s = String(sym).toUpperCase()
  const cur = new Set(selectedAdrs.value)
  if (cur.has(s)) cur.delete(s)
  else cur.add(s)
  selectedAdrs.value = [...cur]
  refreshAdrQuotes(selectedAdrs.value)
}

function addCustomAdr() {
  const raw = customAdrInput.value.trim().toUpperCase()
  if (!raw) return
  if (!selectedAdrs.value.includes(raw)) {
    selectedAdrs.value = [...selectedAdrs.value, raw]
  }
  customAdrInput.value = ''
  refreshAdrQuotes(selectedAdrs.value)
}

function removeAdrSymbol(sym) {
  selectedAdrs.value = selectedAdrs.value.filter(s => s !== sym)
  refreshAdrQuotes(selectedAdrs.value)
}

function resetAdrs() {
  selectedAdrs.value = [...DEFAULT_ADRS]
  refreshAdrQuotes(selectedAdrs.value)
}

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

const newsFilters = computed(() => {
  const all = overview.value?.news || []
  const bull = all.filter(n => n.sentiment === 'bull').length
  const bear = all.filter(n => n.sentiment === 'bear').length
  const neutral = all.filter(n => !n.sentiment || n.sentiment === 'neutral').length
  return [
    { id: 'all', label: '全部', count: all.length },
    { id: 'bull', label: '利多', count: bull },
    { id: 'bear', label: '利空', count: bear },
    { id: 'neutral', label: '持平', count: neutral },
  ]
})

const filteredNews = computed(() => {
  const all = overview.value?.news || []
  if (newsFilter.value === 'all') return all
  return all.filter(n => (n.sentiment || 'neutral') === newsFilter.value)
})

const calendarMonthsPayload = computed(() => {
  if (overview.value?.calendar_months?.months?.length) {
    return overview.value.calendar_months
  }
  // 向下相容舊回應
  const c30 = overview.value?.calendar_30d
  if (!c30) return null
  const today = new Date().toISOString().slice(0, 10)
  const [y, m] = today.split('-').map(Number)
  return {
    months: [{ key: `${y}-${String(m).padStart(2, '0')}`, year: y, month: m, tag: '本月' }],
    current_month: `${y}-${String(m).padStart(2, '0')}`,
    today,
    events: c30.events || [],
    ex_dividends: c30.ex_dividends || [],
  }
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
    const differsFromDefault = JSON.stringify(selectedAdrs.value) !== JSON.stringify(DEFAULT_ADRS)
    if (differsFromDefault) {
      await refreshAdrQuotes(selectedAdrs.value)
    } else {
      customAdrList.value = null
    }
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
  min-width: 0;
  max-width: 100%;
}

.mh-hero {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
}
.hero-left { display: flex; flex-direction: column; gap: 10px; }
.hero-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.hero-title-row h1 { margin: 0; font-size: 1.45rem; font-weight: 800; color: var(--heading); }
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
.refresh-btn:hover:not(:disabled) { border-color: var(--accent-blue); color: var(--accent-blue); }

.hero-indices { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; }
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
.idx-chg { padding: 2px 8px; border-radius: 6px; font-size: 0.88rem; font-weight: 700; }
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

.hero-right { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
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
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.15fr);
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
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.3fr);
  gap: 14px;
  align-items: start;
}

.side-stack { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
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

.sr-highlights { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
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
.data-table { width: 100%; border-collapse: collapse; font-size: 0.92rem; font-variant-numeric: tabular-nums; }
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

.pos-tag { display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 0.82rem; font-weight: 700; }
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
.mk-val, .sum-cell strong { font-size: 1.02rem; font-family: var(--font-mono); font-weight: 800; white-space: nowrap; }
.mk-val small { font-size: 0.78rem; font-weight: 700; margin-left: 2px; }

.seg-btns, .news-filter-bar { display: flex; flex-wrap: wrap; gap: 6px; }
.mini-btn {
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
}
.mini-btn.active { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }

.us-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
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
.us-lbl { font-size: 0.83rem; color: var(--text-secondary); font-family: inherit; }
.us-val { font-size: 1.02rem; font-weight: 800; color: var(--heading); }
.us-chg { font-size: 0.88rem; font-weight: 700; }
.vix-txt { color: #D97706; }

.adr-block {
  border-top: 1px dashed var(--border-color);
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.adr-subhead { display: flex; justify-content: space-between; align-items: center; font-size: 0.9rem; font-weight: 700; color: var(--heading); }
.adr-picker {
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.adr-checks { display: flex; flex-wrap: wrap; gap: 8px 14px; font-size: 0.86rem; }
.adr-chk { display: inline-flex; align-items: center; gap: 5px; cursor: pointer; }
.adr-add-row { display: flex; flex-wrap: wrap; gap: 6px; }
.adr-input {
  flex: 1 1 160px;
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 0.88rem;
}
.adr-tile-top { display: flex; justify-content: space-between; align-items: center; gap: 4px; }
.adr-rm-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 0.82rem;
  padding: 0 3px;
}
.adr-rm-btn:hover { color: var(--chart-up); }

.sectors-split { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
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

.ai-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--accent-blue);
  background: color-mix(in srgb, var(--accent-blue) 12%, var(--bg-card));
  color: var(--accent-blue);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}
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
  gap: 4px;
}
.news-title-line { display: flex; align-items: baseline; gap: 8px; }
.sent-pill {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 5px;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.02em;
}
.sent-pill.bull { background: rgba(220, 38, 38, 0.14); color: var(--chart-up); border: 1px solid rgba(220, 38, 38, 0.3); }
.sent-pill.bear { background: rgba(22, 163, 74, 0.14); color: var(--chart-down); border: 1px solid rgba(22, 163, 74, 0.3); }
.sent-pill.neutral { background: var(--bg-well); color: var(--text-secondary); border: 1px solid var(--border-color); }

.news-link { color: var(--text-primary); text-decoration: none; font-weight: 700; font-size: 0.98rem; line-height: 1.45; }
.news-link:hover { color: var(--accent-blue); text-decoration: underline; }
.news-meta { font-size: 0.84rem; color: var(--text-muted); }

.up-txt { color: var(--chart-up); }
.down-txt { color: var(--chart-down); }
.up-pill { background: var(--chart-up-soft, rgba(192, 57, 54, 0.14)); color: var(--chart-up); }
.down-pill { background: var(--chart-down-soft, rgba(28, 110, 59, 0.14)); color: var(--chart-down); }
.muted, .empty-note { color: var(--text-muted); margin: 0; font-size: 0.92rem; }

@media (max-width: 1100px) {
  .grid-two-wide, .grid-two-equal, .grid-news-cal { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .sr-highlights, .sectors-split { grid-template-columns: 1fr; }
  .mh-hero { padding: 12px 14px; }
  .panel-card { padding: 14px; }
}
</style>
