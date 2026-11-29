<template>
  <section class="card stock-extras" data-testid="stock-extras-card">
    <header class="extras-head">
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
      <div class="extras-tools">
        <span v-if="extras?.as_of" class="asof-txt">{{ extras.as_of }}</span>
        <button
          type="button"
          class="mini-refresh-btn"
          :disabled="loading"
          data-testid="extras-refresh-btn"
          @click="fetchExtras(symbol, true)"
        >
          {{ loading ? '更新中…' : '↻' }}
        </button>
      </div>
    </header>

    <div v-if="loading && !extras" class="extras-state">載入近 5 日法人籌碼、支撐防雷、行事曆與新聞中…</div>
    <p v-else-if="errorMsg" class="extras-err">{{ errorMsg }}</p>

    <div v-else-if="extras" class="extras-body">
      <!-- 分頁 1：近5日法人與籌碼 -->
      <div v-show="activeTab === 'inst'" class="tab-pane" data-testid="extras-pane-inst">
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

        <div v-if="extras.inst_5d?.days?.length" class="table-wrap">
          <table class="ext-table">
            <thead>
              <tr>
                <th>日期</th>
                <th class="num">外資 (張)</th>
                <th class="num">投信 (張)</th>
                <th class="num">自營 (張)</th>
                <th class="num">合計 (張)</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in instDaysDesc" :key="d.date">
                <td>{{ shortDate(d.date) }}</td>
                <td class="num" :class="chgClass(d.foreign_lots)">{{ fmtSignedInt(d.foreign_lots) }}</td>
                <td class="num" :class="chgClass(d.trust_lots)">{{ fmtSignedInt(d.trust_lots) }}</td>
                <td class="num" :class="chgClass(d.dealer_lots)">{{ fmtSignedInt(d.dealer_lots) }}</td>
                <td class="num strong" :class="chgClass(d.total_lots)">{{ fmtSignedInt(d.total_lots) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else class="empty-msg">近 5 日三大法人個股買賣超暫無資料。</p>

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
            <span class="ck-lbl">籌碼健檢</span>
            <strong class="ck-val">
              {{ extras.chip_deep.chip_health.score }} 分 · {{ extras.chip_deep.chip_health.verdict }}
            </strong>
          </div>
        </div>
      </div>

      <!-- 分頁 2：支撐壓力與防雷 -->
      <div v-show="activeTab === 'levels'" class="tab-pane" data-testid="extras-pane-levels">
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

      <!-- 分頁 3：30天事件與行事曆 -->
      <div v-show="activeTab === 'cal'" class="tab-pane" data-testid="extras-pane-cal">
        <div class="cal-blocks">
          <div v-if="extras.calendar_30d?.ex_dividends?.length" class="cal-blk">
            <h3>💰 本股除權息預告（未來 30 天）</h3>
            <ul class="simple-list">
              <li v-for="ex in extras.calendar_30d.ex_dividends" :key="ex.date">
                <strong>{{ ex.date }}</strong>
                <span>{{ ex.market }} 除權息：現金 {{ fmtNum(ex.cash_dividend, 2) }} 元
                  <template v-if="ex.stock_dividend > 0"> ／ 股票 {{ fmtNum(ex.stock_dividend, 2) }} 股</template>
                </span>
              </li>
            </ul>
          </div>

          <div v-if="extras.calendar_30d?.revenue_deadlines?.length" class="cal-blk">
            <h3>📌 月營收公告截止</h3>
            <ul class="simple-list">
              <li v-for="rv in extras.calendar_30d.revenue_deadlines" :key="rv.date">
                <strong>{{ rv.date }}</strong>
                <span>{{ rv.title }}</span>
              </li>
            </ul>
          </div>

          <div class="cal-blk">
            <h3>🗓️ 關聯總經與重大事件（未來 30 天）</h3>
            <ul v-if="extras.calendar_30d?.events?.length" class="simple-list">
              <li v-for="ev in extras.calendar_30d.events" :key="`${ev.date}-${ev.title}`">
                <strong>{{ shortDate(ev.date) }}</strong>
                <span v-if="ev.matched_stock" class="match-pill">本股直接相關</span>
                <span>{{ ev.title }}</span>
              </li>
            </ul>
            <p v-else class="empty-msg">未來 30 天無特別命中之行事曆事件。</p>
          </div>
        </div>
      </div>

      <!-- 分頁 4：新聞與輿情 -->
      <div v-show="activeTab === 'news'" class="tab-pane" data-testid="extras-pane-news">
        <div class="buzz-bar">
          <div class="buzz-pills">
            <span class="bpill">熱度分數 <strong>{{ extras.news?.buzz_score ?? '—' }}</strong></span>
            <span class="bpill">等級 <strong>{{ extras.news?.buzz_level || '—' }}</strong></span>
            <span class="bpill">輿情傾向 <strong>{{ extras.news?.sentiment_label || '—' }}</strong></span>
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

        <div v-if="aiSummary" class="ai-summary-card">
          <strong>AI 輿情整理</strong>
          <p>{{ aiSummary }}</p>
        </div>
        <p v-if="aiError" class="extras-err">{{ aiError }}</p>

        <div class="news-cols">
          <div>
            <h4>新聞標題（一般／財經媒體）</h4>
            <ul v-if="combinedNews.length" class="title-list">
              <li v-for="(n, idx) in combinedNews.slice(0, 10)" :key="idx">
                <a v-if="n.link || n.url" :href="n.link || n.url" target="_blank" rel="noopener noreferrer">
                  {{ n.title }}
                </a>
                <span v-else>{{ n.title }}</span>
                <small v-if="n.date || n.published">{{ n.date || n.published }}</small>
              </li>
            </ul>
            <p v-else class="empty-msg">近幾日暫無新聞文章標題。</p>
          </div>

          <div>
            <h4>PTT 股板討論</h4>
            <ul v-if="extras.news?.ptt_posts?.length" class="title-list">
              <li v-for="(p, idx) in extras.news.ptt_posts.slice(0, 8)" :key="idx">
                <a v-if="p.link || p.url" :href="p.link || p.url" target="_blank" rel="noopener noreferrer">
                  {{ p.title }}
                </a>
                <span v-else>{{ p.title }}</span>
                <small v-if="p.date">{{ p.date }}</small>
              </li>
            </ul>
            <p v-else class="empty-msg">近期 PTT 股板無顯著集中討論。</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  symbol: { type: String, required: true },
  entryPrice: { type: Number, default: 0 },
  stopPrice: { type: Number, default: 0 },
  safeBuyCap: { type: Number, default: 0 },
})

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

const tabs = [
  { id: 'inst', label: '🏦 近5日法人與籌碼' },
  { id: 'levels', label: '🛡️ 支撐壓力與防雷' },
  { id: 'cal', label: '📅 30天事件與行事曆' },
  { id: 'news', label: '📰 新聞與輿情' },
]

const activeTab = ref('inst')
const extras = ref(null)
const loading = ref(false)
const errorMsg = ref('')

const aiLoading = ref(false)
const aiSummary = ref('')
const aiError = ref('')

let reqSeq = 0

const instDaysDesc = computed(() => [...(extras.value?.inst_5d?.days || [])].reverse())
const combinedNews = computed(() => {
  const n1 = extras.value?.news?.news_articles || []
  const n2 = extras.value?.news?.finance_articles || []
  return [...n1, ...n2]
})

async function fetchExtras(sym, force = false) {
  const s = String(sym || '').trim().toUpperCase()
  if (!s) return
  const seq = ++reqSeq
  loading.value = true
  errorMsg.value = ''
  aiSummary.value = ''
  aiError.value = ''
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
function shortDate(d) {
  return String(d || '').slice(5) || '—'
}
</script>

<style scoped>
.stock-extras {
  min-width: 0;
  max-width: 100%;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 0.94rem;
  line-height: 1.5;
}
.extras-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 8px;
}
.tab-bar { display: flex; flex-wrap: wrap; gap: 6px; }
.etab {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-secondary);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}
.etab.active {
  background: #2563EB;
  border-color: #2563EB;
  color: #FFFFFF;
}
.extras-tools { display: flex; align-items: center; gap: 8px; }
.asof-txt { font-size: 0.82rem; color: var(--text-muted); font-family: var(--font-mono); }
.mini-refresh-btn {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  cursor: pointer;
  font-weight: 700;
}

.extras-state { padding: 18px; text-align: center; color: var(--text-secondary); }
.extras-err { margin: 0; color: var(--chart-up); font-weight: 700; }
.empty-msg { margin: 0; color: var(--text-muted); font-size: 0.9rem; }

.kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 10px;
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
.kpi-box span { font-size: 0.82rem; color: var(--text-secondary); }
.kpi-box strong { font-size: 1rem; font-family: var(--font-mono); font-weight: 800; white-space: nowrap; }

.table-wrap { width: 100%; overflow-x: auto; }
.ext-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}
.ext-table th {
  text-align: left;
  padding: 7px 8px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: 0.84rem;
  white-space: nowrap;
}
.ext-table td {
  padding: 7px 8px;
  border-bottom: 1px dashed var(--border-color);
  white-space: nowrap;
}
.ext-table th.num, .ext-table td.num { text-align: right; font-family: var(--font-mono); }
.ext-table td.strong { font-weight: 800; }

.chip-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
}
.chip-card {
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.chip-card.wide { grid-column: 1 / -1; }
.ck-lbl { font-size: 0.82rem; color: var(--text-secondary); }
.ck-val { font-size: 0.96rem; font-family: var(--font-mono); color: var(--heading); }
.ck-val small { font-weight: 600; }

.sub-split {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 14px;
}
.sub-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.sub-head h3 { margin: 0; font-size: 0.98rem; font-weight: 800; color: var(--heading); }
.alert-jump-btn {
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid #D97706;
  color: #D97706;
  text-decoration: none;
  font-size: 0.84rem;
  font-weight: 700;
}
.dir-tag {
  display: inline-block;
  padding: 1px 7px;
  border-radius: 5px;
  font-size: 0.8rem;
  font-weight: 700;
}
.dir-tag.above { background: rgba(220, 38, 38, 0.14); color: var(--chart-up); }
.dir-tag.below { background: rgba(22, 163, 74, 0.14); color: var(--chart-down); }

.rev-tag { font-size: 0.84rem; color: var(--text-secondary); font-family: var(--font-mono); }
.flags-grid { display: flex; flex-direction: column; gap: 8px; }
.flag-card {
  padding: 8px 12px;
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

.cal-blocks { display: flex; flex-direction: column; gap: 12px; }
.cal-blk h3 { margin: 0 0 6px; font-size: 0.96rem; color: var(--heading); }
.simple-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px; }
.simple-list li {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--bg-well);
  font-size: 0.9rem;
}
.match-pill {
  padding: 1px 7px;
  border-radius: 5px;
  background: color-mix(in srgb, #2563EB 16%, transparent);
  color: #2563EB;
  font-size: 0.8rem;
  font-weight: 700;
}

.buzz-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.buzz-pills { display: flex; flex-wrap: wrap; gap: 8px; }
.bpill {
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  font-size: 0.86rem;
}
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
.ai-summary-card p { margin: 4px 0 0; white-space: pre-line; font-size: 0.92rem; }
.news-cols {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.news-cols h4 { margin: 0 0 6px; font-size: 0.94rem; color: var(--heading); }
.title-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 7px; }
.title-list li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 6px;
  border-bottom: 1px dashed var(--border-color);
}
.title-list a { color: var(--text-primary); text-decoration: none; font-weight: 600; font-size: 0.92rem; }
.title-list a:hover { color: #2563EB; text-decoration: underline; }
.title-list small { color: var(--text-muted); font-size: 0.8rem; }

.up-txt { color: var(--chart-up); }
.down-txt { color: var(--chart-down); }

@media (max-width: 900px) {
  .kpi-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .chip-grid, .sub-split, .news-cols { grid-template-columns: 1fr; }
}
</style>
