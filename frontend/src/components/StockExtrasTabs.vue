<template>
  <section class="card stock-extras" data-testid="stock-extras-card">
    <header class="extras-head">
      <div class="head-left">
        <h2 class="extras-title">📊 {{ symbol }} {{ stockName }} 深度整合情資</h2>
        <div class="tab-bar" role="tablist" aria-label="個股進階情資分頁">
          <button
            v-for="tb in tabs"
            :key="tb.id"
            type="button"
            role="tab"
            class="etab"
            :class="{ active: activeTab === tb.id }"
            :aria-selected="activeTab === tb.id ? 'true' : 'false'"
            :data-testid="`extras-tab-${tb.id}`"
            @click="activeTab = tb.id"
          >
            {{ tb.label }}
          </button>
        </div>
      </div>
      <div class="extras-tools">
        <span v-if="extras?.as_of" class="asof-txt">資料 {{ extras.as_of }}</span>
        <button
          type="button"
          class="mini-refresh-btn"
          :disabled="loading"
          data-testid="extras-refresh-btn"
          @click="fetchExtras(symbol, true)"
        >
          {{ loading ? '更新中…' : '↻ 重新整理' }}
        </button>
      </div>
    </header>

    <div v-if="loading && !extras" class="extras-state">載入近 5 日法人柱狀圖、支撐壓力梯、三個月行事曆與多空輿情中…</div>
    <p v-else-if="errorMsg" class="extras-err">{{ errorMsg }}</p>

    <div v-else-if="extras" class="extras-body">
      <!-- 分頁 1：近5日法人分色柱狀圖 + 大戶/維持率/當沖籌碼 -->
      <div v-show="activeTab === 'inst'" class="tab-pane" data-testid="extras-pane-inst">
        <div class="inst-two-col">
          <div class="inst-left">
            <div v-if="extras.inst_5d?.sum_5d" class="kpi-strip">
              <div class="kpi-box">
                <span>外資 5 日</span>
                <strong :class="chgClass(extras.inst_5d.sum_5d.foreign_lots)">
                  {{ fmtSignedInt(extras.inst_5d.sum_5d.foreign_lots) }} 張
                </strong>
              </div>
              <div class="kpi-box">
                <span>投信 5 日</span>
                <strong :class="chgClass(extras.inst_5d.sum_5d.trust_lots)">
                  {{ fmtSignedInt(extras.inst_5d.sum_5d.trust_lots) }} 張
                </strong>
              </div>
              <div class="kpi-box">
                <span>自營 5 日</span>
                <strong :class="chgClass(extras.inst_5d.sum_5d.dealer_lots)">
                  {{ fmtSignedInt(extras.inst_5d.sum_5d.dealer_lots) }} 張
                </strong>
              </div>
              <div class="kpi-box">
                <span>三大合計</span>
                <strong :class="chgClass(extras.inst_5d.sum_5d.total_lots)">
                  {{ fmtSignedInt(extras.inst_5d.sum_5d.total_lots) }} 張
                </strong>
              </div>
            </div>

            <InstBarChart
              v-if="extras.inst_5d?.days?.length"
              data-testid="stock-inst-chart"
              :days="extras.inst_5d.days"
              :series="stockInstSeries"
              unit="張"
              :decimals="0"
              aria-label="個股近 5 日三大法人買賣超分色柱狀圖"
            />
            <p v-else class="empty-msg">近 5 日三大法人個股買賣超暫無資料。</p>
          </div>

          <div class="inst-right">
            <div v-if="extras.chip_deep" class="chip-grid">
              <div class="chip-card">
                <span class="ck-lbl">400 張以上大戶</span>
                <strong class="ck-val">
                  {{ fmtPct(extras.chip_deep.whale_400_pct) }}
                  <small v-if="extras.chip_deep.whale_400_change != null" :class="chgClass(extras.chip_deep.whale_400_change)">
                    ({{ fmtSignedPct(extras.chip_deep.whale_400_change) }})
                  </small>
                </strong>
              </div>
              <div class="chip-card">
                <span class="ck-lbl">千張超級大戶</span>
                <strong class="ck-val">
                  {{ fmtPct(extras.chip_deep.mega_1000_pct) }}
                  <small v-if="extras.chip_deep.mega_1000_change != null" :class="chgClass(extras.chip_deep.mega_1000_change)">
                    ({{ fmtSignedPct(extras.chip_deep.mega_1000_change) }})
                  </small>
                </strong>
              </div>
              <div class="chip-card">
                <span class="ck-lbl">主力估計成本</span>
                <strong class="ck-val">
                  {{ extras.chip_deep.major_cost?.cost != null ? fmtNum(extras.chip_deep.major_cost.cost, 2) : '—' }}
                  <small v-if="extras.chip_deep.major_cost?.deviation != null">
                    （乖離 {{ fmtSignedNum(extras.chip_deep.major_cost.deviation, 1) }}%）
                  </small>
                </strong>
              </div>
              <div class="chip-card">
                <span class="ck-lbl">維持率 ／ 當沖比</span>
                <strong class="ck-val">
                  {{ extras.chip_deep.margin_ratio?.maintenance_ratio != null ? `${extras.chip_deep.margin_ratio.maintenance_ratio}%` : '—' }}
                  ／
                  {{ extras.chip_deep.day_trade?.ratio_5d != null ? `${extras.chip_deep.day_trade.ratio_5d}%` : '—' }}
                </strong>
              </div>
              <div v-if="extras.chip_deep.chip_health" class="chip-card wide">
                <div class="health-head">
                  <span class="ck-lbl">籌碼健檢評分</span>
                  <strong class="ck-val">{{ extras.chip_deep.chip_health.score }} / 100</strong>
                </div>
                <div class="health-track">
                  <div
                    class="health-fill"
                    :class="extras.chip_deep.chip_health.score >= 70 ? 'good' : (extras.chip_deep.chip_health.score >= 45 ? 'mid' : 'low')"
                    :style="{ width: `${Math.min(100, Math.max(4, Number(extras.chip_deep.chip_health.score || 0)))}%` }"
                  ></div>
                </div>
                <div class="health-verdict">{{ extras.chip_deep.chip_health.verdict }}</div>
              </div>
            </div>
            <p v-else class="empty-msg">非台股或暫無集保大戶深度籌碼。</p>
          </div>
        </div>
      </div>

      <!-- 分頁 2：支撐壓力梯尺 + 基本面估值與營收防雷 -->
      <div v-show="activeTab === 'levels'" class="tab-pane" data-testid="extras-pane-levels">
        <div class="sr-highlights" v-if="nearestRes || nearestSup">
          <div class="sr-box res">
            <span class="sr-kicker">最近上方壓力</span>
            <template v-if="nearestRes">
              <strong class="sr-price">{{ fmtNum(nearestRes.price, 2) }}</strong>
              <span class="sr-meta">{{ nearestRes.label }}（{{ fmtSignedPct(nearestRes.gap_pct) }}）</span>
            </template>
            <span v-else class="muted">目前高於主要參考壓力線</span>
          </div>
          <div class="sr-box sup">
            <span class="sr-kicker">最近下方支撐</span>
            <template v-if="nearestSup">
              <strong class="sr-price">{{ fmtNum(nearestSup.price, 2) }}</strong>
              <span class="sr-meta">{{ nearestSup.label }}（{{ fmtSignedPct(nearestSup.gap_pct) }}）</span>
            </template>
            <span v-else class="muted">目前低於主要參考支撐線</span>
          </div>
        </div>

        <!-- 視覺位置尺 -->
        <div v-if="priceRangeGauge" class="range-gauge" data-testid="stock-range-gauge">
          <div class="rg-labels">
            <span>區間低點 {{ fmtNum(priceRangeGauge.min, 2) }}</span>
            <strong>現價 {{ fmtNum(effectiveClose, 2) }}（位於 {{ priceRangeGauge.pct }}%）</strong>
            <span>區間高點 {{ fmtNum(priceRangeGauge.max, 2) }}</span>
          </div>
          <div class="rg-track">
            <div class="rg-fill" :style="{ width: `${priceRangeGauge.pct}%` }"></div>
            <div class="rg-pin" :style="{ left: `${priceRangeGauge.pct}%` }"></div>
          </div>
        </div>

        <div class="sub-split">
          <div>
            <div class="sub-head">
              <h3>技術支撐 ／ 壓力價位階梯</h3>
              <router-link
                :to="{ path: '/price-alerts', query: { symbol, target: stopPrice > 0 ? stopPrice : undefined } }"
                class="alert-jump-btn"
                data-testid="extras-alert-link"
              >
                🔔 設價格警報
              </router-link>
            </div>
            <div v-if="extras.levels_table?.length" class="table-wrap">
              <table class="ext-table">
                <thead>
                  <tr>
                    <th>參考線</th>
                    <th class="num">價位</th>
                    <th class="num">距現價</th>
                    <th>方向</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="lv in extras.levels_table" :key="lv.label">
                    <td>{{ lv.label }}</td>
                    <td class="num strong">{{ fmtNum(lv.price, 2) }}</td>
                    <td class="num" :class="lv.relation === 'above' ? 'up-txt' : 'down-txt'">
                      {{ fmtSignedPct(lv.gap_pct) }}
                    </td>
                    <td>
                      <span class="dir-tag" :class="lv.relation">
                        {{ lv.relation === 'above' ? '壓力' : '支撐' }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="empty-msg">尚無價位階梯資料。</p>
          </div>

          <div>
            <div class="sub-head">
              <h3>基本面估值與營收防雷</h3>
              <span v-if="extras.fundamentals?.rev_month" class="rev-tag">
                {{ extras.fundamentals.rev_month }} · {{ fmtNum(extras.fundamentals.rev_yi, 2) }} 億
              </span>
            </div>
            <div v-if="extras.fundamentals?.flags?.length" class="flags-grid">
              <div
                v-for="f in extras.fundamentals.flags"
                :key="f.label"
                class="flag-card"
                :class="`tone-${f.tone}`"
              >
                <div class="fl-top">
                  <span class="fl-lbl">{{ f.label }}</span>
                  <strong class="fl-val">{{ f.value }}</strong>
                </div>
                <div class="fl-note">{{ f.note }}</div>
              </div>
            </div>
            <p v-else class="empty-msg">非台股或暫無估值／月營收資料。</p>
          </div>
        </div>
      </div>

      <!-- 分頁 3：與大盤一頁通完全一致的三個月可切換月曆 -->
      <div v-show="activeTab === 'cal'" class="tab-pane" data-testid="extras-pane-cal">
        <MarketCalendarMonth
          v-if="calendarMonthsPayload"
          :calendar-months="calendarMonthsPayload"
          :watchlist-set="symbolWatchSet"
        />
        <p v-else class="empty-msg">暫無行事曆事件資料。</p>
      </div>

      <!-- 分頁 4：新聞與輿情（含 利多/利空/持平 標籤與篩選 + AI 重點） -->
      <div v-show="activeTab === 'news'" class="tab-pane" data-testid="extras-pane-news">
        <div class="buzz-bar">
          <div class="buzz-pills">
            <span class="bpill">熱度分數 <strong>{{ extras.news?.buzz_score ?? '—' }}</strong></span>
            <span class="bpill">等級 <strong>{{ extras.news?.buzz_level || '—' }}</strong></span>
            <span class="bpill">輿情傾向 <strong>{{ extras.news?.sentiment_label || '—' }}</strong></span>
          </div>
          <div class="news-actions-right">
            <div class="news-filter-strip">
              <button
                v-for="nf in stockNewsFilters"
                :key="nf.id"
                type="button"
                class="mini-btn"
                :class="{ active: newsFilter === nf.id }"
                :data-testid="`stock-news-filter-${nf.id}`"
                @click="newsFilter = nf.id"
              >
                {{ nf.label }} ({{ nf.count }})
              </button>
            </div>
            <button
              type="button"
              class="ai-sum-btn"
              :disabled="aiLoading"
              data-testid="extras-news-ai-btn"
              @click="fetchAiNewsSummary"
            >
              {{ aiLoading ? 'AI 彙整中…' : '✨ AI 輿情重點' }}
            </button>
          </div>
        </div>

        <div v-if="aiSummary" class="ai-summary-card">
          <strong>AI 輿情整理</strong>
          <p>{{ aiSummary }}</p>
        </div>
        <p v-if="aiError" class="extras-err">{{ aiError }}</p>

        <div class="news-cols">
          <div>
            <h4>新聞標題（一般／財經媒體）</h4>
            <ul v-if="filteredMediaNews.length" class="title-list">
              <li v-for="(n, idx) in filteredMediaNews.slice(0, 12)" :key="idx">
                <div class="title-line">
                  <span
                    class="sent-pill"
                    :class="n.sentiment || 'neutral'"
                    data-testid="stock-news-sentiment"
                  >
                    {{ n.sentiment_label || '持平' }}
                  </span>
                  <a v-if="n.link || n.url" :href="n.link || n.url" target="_blank" rel="noopener noreferrer">
                    {{ n.title }}
                  </a>
                  <span v-else>{{ n.title }}</span>
                </div>
                <small v-if="n.date || n.published">{{ n.date || n.published }}</small>
              </li>
            </ul>
            <p v-else class="empty-msg">目前無符合條件之新聞文章標題。</p>
          </div>

          <div>
            <h4>PTT 股板討論</h4>
            <ul v-if="filteredPttPosts.length" class="title-list">
              <li v-for="(p, idx) in filteredPttPosts.slice(0, 10)" :key="idx">
                <div class="title-line">
                  <span
                    class="sent-pill"
                    :class="p.sentiment || 'neutral'"
                    data-testid="stock-news-sentiment"
                  >
                    {{ p.sentiment_label || '持平' }}
                  </span>
                  <a v-if="p.link || p.url" :href="p.link || p.url" target="_blank" rel="noopener noreferrer">
                    {{ p.title }}
                  </a>
                  <span v-else>{{ p.title }}</span>
                </div>
                <small v-if="p.date">{{ p.date }}</small>
              </li>
            </ul>
            <p v-else class="empty-msg">目前無符合條件之 PTT 股板貼文。</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import InstBarChart from './InstBarChart.vue'
import MarketCalendarMonth from './MarketCalendarMonth.vue'

const props = defineProps({
  symbol: { type: String, required: true },
  stockName: { type: String, default: '' },
  closePrice: { type: Number, default: 0 },
  entryPrice: { type: Number, default: 0 },
  stopPrice: { type: Number, default: 0 },
  safeBuyCap: { type: Number, default: 0 },
})

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

const stockInstSeries = [
  { key: 'foreign_lots', label: '外資', color: '#2563EB' },
  { key: 'trust_lots', label: '投信', color: '#EA580C' },
  { key: 'dealer_lots', label: '自營商', color: '#9333EA' },
  { key: 'total_lots', label: '三大合計', color: '#0D9488' },
]

const tabs = [
  { id: 'inst', label: '🏦 近5日法人與籌碼' },
  { id: 'levels', label: '🛡️ 支撐壓力與防雷' },
  { id: 'cal', label: '📅 三個月行事曆' },
  { id: 'news', label: '📰 新聞與輿情' },
]

const activeTab = ref('inst')
const newsFilter = ref('all')
const extras = ref(null)
const loading = ref(false)
const errorMsg = ref('')

const aiLoading = ref(false)
const aiSummary = ref('')
const aiError = ref('')

let reqSeq = 0

const symbolWatchSet = computed(() => new Set([String(props.symbol || '').toUpperCase()]))

const effectiveClose = computed(() => {
  if (props.closePrice > 0) return Number(props.closePrice)
  if (extras.value?.close > 0) return Number(extras.value.close)
  return Number(props.entryPrice || 0)
})

const nearestRes = computed(() => {
  if (extras.value?.nearest_resistance) return extras.value.nearest_resistance
  const above = (extras.value?.levels_table || []).filter(lv => lv.relation === 'above')
  return above.length ? above[above.length - 1] : null
})

const nearestSup = computed(() => {
  if (extras.value?.nearest_support) return extras.value.nearest_support
  const below = (extras.value?.levels_table || []).filter(lv => lv.relation === 'below')
  return below.length ? below[0] : null
})

const priceRangeGauge = computed(() => {
  const prices = (extras.value?.levels_table || []).map(lv => Number(lv.price)).filter(p => p > 0)
  const c = effectiveClose.value
  if (prices.length < 2 || c <= 0) return null
  const mn = Math.min(...prices, c)
  const mx = Math.max(...prices, c)
  if (mx <= mn) return null
  const pct = Math.round(((c - mn) / (mx - mn)) * 100)
  return { min: mn, max: mx, pct: Math.min(100, Math.max(0, pct)) }
})

const calendarMonthsPayload = computed(() => {
  if (extras.value?.calendar_months?.months?.length) {
    return extras.value.calendar_months
  }
  // 向下相容舊回應
  const c30 = extras.value?.calendar_30d
  if (!c30) return null
  const today = new Date().toISOString().slice(0, 10)
  const [y, m] = today.split('-').map(Number)
  const revEvents = (c30.revenue_deadlines || []).map((rv, idx) => ({
    id: `rev-${idx}`,
    date: rv.date,
    title: rv.title,
    category: 'revenue',
  }))
  return {
    months: [{ key: `${y}-${String(m).padStart(2, '0')}`, year: y, month: m, tag: '本月' }],
    current_month: `${y}-${String(m).padStart(2, '0')}`,
    today,
    events: [...revEvents, ...(c30.events || [])],
    ex_dividends: (c30.ex_dividends || []).map(ex => ({
      ...ex,
      symbol: extras.value.symbol,
      name: extras.value.name,
    })),
  }
})

const combinedNews = computed(() => {
  const n1 = extras.value?.news?.news_articles || []
  const n2 = extras.value?.news?.finance_articles || []
  return [...n1, ...n2]
})
const allNewsPool = computed(() => [...combinedNews.value, ...(extras.value?.news?.ptt_posts || [])])

const stockNewsFilters = computed(() => {
  const all = allNewsPool.value
  return [
    { id: 'all', label: '全部', count: all.length },
    { id: 'bull', label: '利多', count: all.filter(x => x.sentiment === 'bull').length },
    { id: 'bear', label: '利空', count: all.filter(x => x.sentiment === 'bear').length },
    { id: 'neutral', label: '持平', count: all.filter(x => !x.sentiment || x.sentiment === 'neutral').length },
  ]
})

const filteredMediaNews = computed(() => {
  if (newsFilter.value === 'all') return combinedNews.value
  return combinedNews.value.filter(x => (x.sentiment || 'neutral') === newsFilter.value)
})

const filteredPttPosts = computed(() => {
  const posts = extras.value?.news?.ptt_posts || []
  if (newsFilter.value === 'all') return posts
  return posts.filter(x => (x.sentiment || 'neutral') === newsFilter.value)
})

async function fetchExtras(sym, force = false) {
  const s = String(sym || '').trim().toUpperCase()
  if (!s) return
  const seq = ++reqSeq
  loading.value = true
  errorMsg.value = ''
  aiSummary.value = ''
  aiError.value = ''
  newsFilter.value = 'all'
  try {
    const qs = force ? '?force=true' : ''
    const resp = await fetch(`${API_BASE}/api/v1/ignition-desk/extras/${encodeURIComponent(s)}${qs}`)
    const payload = await resp.json()
    if (seq !== reqSeq) return
    if (!resp.ok || !payload?.success) {
      throw new Error(payload?.detail || '載入進階情資失敗')
    }
    extras.value = payload.data
  } catch (err) {
    if (seq === reqSeq) errorMsg.value = err?.message || '載入個股進階情資失敗'
  } finally {
    if (seq === reqSeq) loading.value = false
  }
}

async function fetchAiNewsSummary() {
  if (!props.symbol) return
  aiLoading.value = true
  aiError.value = ''
  try {
    const resp = await fetch(`${API_BASE}/api/v1/stocks/${encodeURIComponent(props.symbol)}/social-buzz/ai-summary`)
    const payload = await resp.json()
    if (!resp.ok || !payload?.success) {
      throw new Error(payload?.error || payload?.detail || 'AI 輿情整理失敗')
    }
    aiSummary.value = payload.data?.summary || ''
  } catch (err) {
    aiError.value = err?.message || 'AI 服務暫時無法使用'
  } finally {
    aiLoading.value = false
  }
}

watch(
  () => props.symbol,
  (sym) => {
    if (sym) fetchExtras(sym, false)
  },
  { immediate: true },
)

function fmtNum(n, digits = 2) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}
function fmtPct(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return `${Number(n).toFixed(1)}%`
}
function fmtSignedNum(n, digits = 1) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}`
}
function fmtSignedPct(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Number(n)
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`
}
function fmtSignedInt(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const v = Math.round(Number(n))
  return `${v > 0 ? '+' : ''}${v.toLocaleString('en-US')}`
}
function chgClass(n) {
  if (n == null || Number.isNaN(Number(n)) || Number(n) === 0) return ''
  return Number(n) > 0 ? 'up-txt' : 'down-txt'
}
</script>

<style scoped>
.stock-extras {
  min-width: 0;
  max-width: 100%;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  font-size: 0.96rem;
  line-height: 1.55;
}
.extras-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 10px;
}
.head-left { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.extras-title { margin: 0; font-size: 1.12rem; font-weight: 800; color: var(--heading); }
.tab-bar { display: flex; flex-wrap: wrap; gap: 6px; }
.etab {
  padding: 6px 13px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-secondary);
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
}
.etab.active {
  background: #2563EB;
  border-color: #2563EB;
  color: #FFFFFF;
}
.extras-tools { display: flex; align-items: center; gap: 8px; }
.asof-txt { font-size: 0.84rem; color: var(--text-muted); font-family: var(--font-mono); }
.mini-refresh-btn {
  padding: 5px 12px;
  border-radius: 7px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  cursor: pointer;
  font-size: 0.86rem;
  font-weight: 700;
}

.extras-state { padding: 20px; text-align: center; color: var(--text-secondary); }
.extras-err { margin: 0; color: var(--chart-up); font-weight: 700; }
.empty-msg { margin: 0; color: var(--text-muted); font-size: 0.92rem; }

.inst-two-col {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.inst-left, .inst-right { min-width: 0; display: flex; flex-direction: column; gap: 10px; }

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.kpi-box {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.kpi-box span { font-size: 0.84rem; color: var(--text-secondary); }
.kpi-box strong { font-size: 1.02rem; font-family: var(--font-mono); font-weight: 800; white-space: nowrap; }

.chip-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.chip-card {
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.chip-card.wide { grid-column: 1 / -1; }
.ck-lbl { font-size: 0.84rem; color: var(--text-secondary); }
.ck-val { font-size: 1rem; font-family: var(--font-mono); font-weight: 800; color: var(--heading); }
.ck-val small { font-weight: 600; }

.health-head { display: flex; justify-content: space-between; align-items: baseline; }
.health-track { width: 100%; height: 9px; border-radius: 999px; background: var(--bg-card); border: 1px solid var(--border-color); overflow: hidden; }
.health-fill { height: 100%; border-radius: 999px; }
.health-fill.good { background: #16A34A; }
.health-fill.mid { background: #D97706; }
.health-fill.low { background: #DC2626; }
.health-verdict { font-size: 0.9rem; color: var(--text-primary); }

.sr-highlights {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 10px;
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
.sr-price { font-size: 1.24rem; font-family: var(--font-mono); color: var(--heading); }
.sr-meta { font-size: 0.88rem; color: var(--text-secondary); font-family: var(--font-mono); }

.range-gauge {
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  margin-bottom: 12px;
}
.rg-labels {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 0.86rem;
  font-family: var(--font-mono);
  margin-bottom: 6px;
}
.rg-track {
  position: relative;
  height: 10px;
  border-radius: 999px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}
.rg-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #16A34A, #2563EB, #DC2626); opacity: 0.35; }
.rg-pin {
  position: absolute;
  top: -3px;
  width: 14px;
  height: 14px;
  margin-left: -7px;
  border-radius: 50%;
  background: #2563EB;
  border: 2px solid #FFFFFF;
}

.sub-split { display: grid; grid-template-columns: 1.2fr 1fr; gap: 14px; }
.sub-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
.sub-head h3 { margin: 0; font-size: 1rem; font-weight: 800; color: var(--heading); }
.alert-jump-btn {
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid #D97706;
  color: #D97706;
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 700;
}

.table-wrap { width: 100%; overflow-x: auto; }
.ext-table { width: 100%; border-collapse: collapse; font-size: 0.92rem; font-variant-numeric: tabular-nums; }
.ext-table th {
  text-align: left;
  padding: 7px 8px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: 0.85rem;
  white-space: nowrap;
}
.ext-table td { padding: 7px 8px; border-bottom: 1px dashed var(--border-color); white-space: nowrap; }
.ext-table th.num, .ext-table td.num { text-align: right; font-family: var(--font-mono); }
.ext-table td.strong { font-weight: 800; }

.dir-tag { display: inline-block; padding: 2px 8px; border-radius: 5px; font-size: 0.8rem; font-weight: 700; }
.dir-tag.above { background: rgba(220, 38, 38, 0.14); color: var(--chart-up); }
.dir-tag.below { background: rgba(22, 163, 74, 0.14); color: var(--chart-down); }

.rev-tag { font-size: 0.84rem; color: var(--text-secondary); font-family: var(--font-mono); }
.flags-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.flag-card {
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
}
.flag-card.tone-good { border-left: 4px solid #16A34A; }
.flag-card.tone-bad { border-left: 4px solid #DC2626; }
.fl-top { display: flex; justify-content: space-between; align-items: baseline; }
.fl-lbl { font-size: 0.86rem; color: var(--text-secondary); font-weight: 700; }
.fl-val { font-size: 1rem; font-family: var(--font-mono); color: var(--heading); }
.fl-note { font-size: 0.84rem; color: var(--text-secondary); margin-top: 2px; }

.buzz-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.buzz-pills { display: flex; flex-wrap: wrap; gap: 8px; }
.bpill {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  font-size: 0.88rem;
}
.news-actions-right { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.news-filter-strip { display: flex; flex-wrap: wrap; gap: 5px; }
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
.ai-sum-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid #2563EB;
  background: color-mix(in srgb, #2563EB 12%, var(--bg-card));
  color: #2563EB;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}
.ai-summary-card {
  padding: 10px 12px;
  border-radius: 9px;
  background: color-mix(in srgb, #2563EB 10%, var(--bg-well));
  margin-bottom: 10px;
}
.ai-summary-card p { margin: 4px 0 0; white-space: pre-line; font-size: 0.94rem; }

.news-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.news-cols h4 { margin: 0 0 8px; font-size: 0.96rem; color: var(--heading); }
.title-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
.title-list li {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-bottom: 7px;
  border-bottom: 1px dashed var(--border-color);
}
.title-line { display: flex; align-items: baseline; gap: 7px; }
.sent-pill {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 5px;
  font-size: 0.8rem;
  font-weight: 800;
}
.sent-pill.bull { background: rgba(220, 38, 38, 0.14); color: var(--chart-up); border: 1px solid rgba(220, 38, 38, 0.3); }
.sent-pill.bear { background: rgba(22, 163, 74, 0.14); color: var(--chart-down); border: 1px solid rgba(22, 163, 74, 0.3); }
.sent-pill.neutral { background: var(--bg-well); color: var(--text-secondary); border: 1px solid var(--border-color); }

.title-list a { color: var(--text-primary); text-decoration: none; font-weight: 700; font-size: 0.95rem; }
.title-list a:hover { color: #2563EB; text-decoration: underline; }
.title-list small { color: var(--text-muted); font-size: 0.82rem; }

.up-txt { color: var(--chart-up); }
.down-txt { color: var(--chart-down); }
.muted { color: var(--text-muted); }

@media (max-width: 1024px) {
  .inst-two-col, .sub-split, .news-cols { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .kpi-strip, .chip-grid, .sr-highlights, .flags-grid { grid-template-columns: 1fr; }
}
</style>
