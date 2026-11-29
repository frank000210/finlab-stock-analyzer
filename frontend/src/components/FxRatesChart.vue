<template>
  <article class="card panel-card" data-testid="fx-rates-card">
    <div class="panel-head">
      <div>
        <h2>💱 亞幣對美元近一個月匯率變化（台幣／韓幣／日幣／人民幣）</h2>
        <p class="fx-subnote">美元兌亞幣走升＝亞幣貶值（外資匯出壓力）；走跌＝亞幣升值（有利外資回流）。</p>
      </div>
      <div class="fx-controls">
        <button
          type="button"
          class="mode-btn"
          :class="{ active: mode === 'pct' }"
          data-testid="fx-mode-pct"
          @click="mode = 'pct'"
        >
          四幣累計變動 (%)
        </button>
        <button
          type="button"
          class="mode-btn"
          :class="{ active: mode === 'rate' }"
          data-testid="fx-mode-rate"
          @click="mode = 'rate'"
        >
          單幣原值走勢
        </button>
      </div>
    </div>

    <div v-if="currencies.length" class="fx-kpis">
      <button
        v-for="c in currencies"
        :key="c.code"
        type="button"
        class="fx-kpi"
        :class="{ selected: mode === 'rate' && selectedCode === c.code }"
        @click="selectCurrency(c.code)"
      >
        <div class="fk-top">
          <span class="fk-lbl"><i class="dot" :style="{ background: colorOf(c.code) }"></i>{{ c.label }}</span>
          <span class="trend-pill" :class="trendClass(c.chg_30d_pct)">{{ c.trend_label }}</span>
        </div>
        <div class="fk-nums">
          <strong>{{ c.latest != null ? c.latest.toFixed(c.digits) : '—' }}</strong>
          <span :class="chgClass(c.chg_30d_pct)">
            近月 {{ c.chg_30d_pct != null ? fmtSignedPct(c.chg_30d_pct) : '—' }}
          </span>
        </div>
      </button>
    </div>

    <div v-if="hasSeries" class="svg-shell" data-testid="fx-rates-chart" @mouseleave="hoverDate = ''">
      <svg :viewBox="`0 0 ${W} ${H}`" class="fx-svg" role="img" aria-label="台幣韓幣日幣人民幣對美元近一個月折線圖">
        <g v-for="(tk, ti) in yTicks" :key="'fxy-' + ti">
          <line
            :x1="PAD.l"
            :x2="W - PAD.r"
            :y1="yPos(tk)"
            :y2="yPos(tk)"
            :stroke="mode === 'pct' && Math.abs(tk) < 0.001 ? 'var(--text-muted)' : 'var(--border-color)'"
            :stroke-dasharray="mode === 'pct' && Math.abs(tk) < 0.001 ? '' : '3 3'"
            stroke-width="1"
          />
          <text :x="PAD.l - 8" :y="yPos(tk) + 4" text-anchor="end" class="axis-txt">
            {{ formatYTick(tk) }}
          </text>
        </g>

        <!-- 四幣相對變動% 多折線 OR 單幣原值折線 -->
        <g v-for="c in activeSeriesList" :key="'line-' + c.code">
          <polyline
            v-if="polylineFor(c)"
            :points="polylineFor(c)"
            fill="none"
            :stroke="colorOf(c.code)"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle
            v-if="lastPointFor(c)"
            :cx="lastPointFor(c).x"
            :cy="lastPointFor(c).y"
            r="4"
            :fill="colorOf(c.code)"
          />
        </g>

        <!-- X 軸稀疏日期刻度 -->
        <g v-for="tick in xAxisTicks" :key="'x-' + tick.date">
          <text :x="tick.x" :y="H - 8" text-anchor="middle" class="axis-txt">
            {{ tick.date.slice(5) }}
          </text>
        </g>

        <!-- 滑鼠準線與感應條 -->
        <line
          v-if="hoverDate && xMap[hoverDate] != null"
          :x1="xMap[hoverDate]"
          :x2="xMap[hoverDate]"
          :y1="PAD.t"
          :y2="H - PAD.b"
          stroke="var(--text-muted)"
          stroke-dasharray="3 3"
          stroke-width="1"
        />
        <rect
          v-for="(d, idx) in chartDates"
          :key="'hr-' + d"
          :x="xStartFor(idx)"
          :y="PAD.t"
          :width="slotW"
          :height="plotH"
          fill="transparent"
          class="hit-rect"
          @mouseenter="hoverDate = d"
        />
      </svg>

      <div class="fx-readout">
        <strong>{{ displayDate || '—' }}</strong>
        <span v-for="item in displayReadout" :key="'rd-' + item.code" class="rd-chip">
          <i class="dot" :style="{ background: colorOf(item.code) }"></i>
          {{ item.code }}: <b>{{ item.rate.toFixed(item.digits) }}</b>
          <small :class="chgClass(item.pct)">({{ fmtSignedPct(item.pct) }})</small>
        </span>
      </div>
    </div>
    <p v-else class="empty-note">近一個月亞幣匯率歷史資料暫時無法取得。</p>
  </article>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  fx: { type: Object, default: () => ({ dates: [], currencies: [] }) },
})

const W = 980
const H = 230
const PAD = { t: 16, r: 20, b: 28, l: 58 }
const plotW = W - PAD.l - PAD.r
const plotH = H - PAD.t - PAD.b

const COLOR_MAP = {
  TWD: '#2563EB',
  KRW: '#EA580C',
  JPY: '#9333EA',
  CNY: '#0D9488',
}
function colorOf(code) { return COLOR_MAP[code] || '#64748B' }

const mode = ref('pct')
const selectedCode = ref('TWD')
const hoverDate = ref('')

const currencies = computed(() => props.fx?.currencies || [])
const chartDates = computed(() => props.fx?.dates || [])
const hasSeries = computed(() => chartDates.value.length >= 2 && currencies.value.some(c => c.series?.length))

function selectCurrency(code) {
  selectedCode.value = code
  mode.value = 'rate'
}

const activeSeriesList = computed(() => {
  if (mode.value === 'rate') {
    const found = currencies.value.find(c => c.code === selectedCode.value)
    return found ? [found] : currencies.value.slice(0, 1)
  }
  return currencies.value
})

const slotW = computed(() => (chartDates.value.length > 1 ? plotW / chartDates.value.length : plotW))
const xMap = computed(() => {
  const m = {}
  const n = chartDates.value.length
  chartDates.value.forEach((d, i) => {
    m[d] = n > 1 ? PAD.l + (plotW * i) / (n - 1) : PAD.l + plotW / 2
  })
  return m
})
function xStartFor(idx) {
  if (chartDates.value.length <= 1) return PAD.l
  const cx = xMap.value[chartDates.value[idx]]
  return Math.max(PAD.l, cx - slotW.value / 2)
}

const yBounds = computed(() => {
  const vals = []
  for (const c of activeSeriesList.value) {
    for (const pt of c.series || []) {
      vals.push(mode.value === 'pct' ? Number(pt.pct_from_start) : Number(pt.rate))
    }
  }
  if (!vals.length) return { min: -1, max: 1 }
  const mn = Math.min(...vals, mode.value === 'pct' ? 0 : Infinity)
  const mx = Math.max(...vals, mode.value === 'pct' ? 0 : -Infinity)
  const span = Math.max(mode.value === 'pct' ? 0.5 : 0.05, mx - mn)
  return { min: mn - span * 0.14, max: mx + span * 0.14 }
})

const yTicks = computed(() => {
  const { min, max } = yBounds.value
  if (mode.value === 'pct') return [max, 0, min]
  return [max, (min + max) / 2, min]
})

function yPos(val) {
  const { min, max } = yBounds.value
  const r = max > min ? (Number(val) - min) / (max - min) : 0.5
  return PAD.t + plotH * (1 - r)
}

function polylineFor(c) {
  const pts = (c.series || [])
    .filter(pt => xMap.value[pt.date] != null)
    .map(pt => {
      const yVal = mode.value === 'pct' ? pt.pct_from_start : pt.rate
      return `${xMap.value[pt.date].toFixed(1)},${yPos(yVal).toFixed(1)}`
    })
  return pts.join(' ')
}

function lastPointFor(c) {
  const s = c.series || []
  if (!s.length) return null
  const last = s[s.length - 1]
  if (xMap.value[last.date] == null) return null
  const yVal = mode.value === 'pct' ? last.pct_from_start : last.rate
  return { x: xMap.value[last.date], y: yPos(yVal) }
}

const xAxisTicks = computed(() => {
  const ds = chartDates.value
  if (!ds.length) return []
  const idxs = [...new Set([0, Math.floor(ds.length * 0.33), Math.floor(ds.length * 0.66), ds.length - 1])]
  return idxs.map(i => ({ date: ds[i], x: xMap.value[ds[i]] }))
})

const displayDate = computed(() => hoverDate.value || chartDates.value[chartDates.value.length - 1] || '')
const displayReadout = computed(() => {
  const target = displayDate.value
  if (!target) return []
  const out = []
  for (const c of currencies.value) {
    const pt = (c.series || []).find(p => p.date === target) || (c.series || [])[c.series.length - 1]
    if (pt) out.push({ code: c.code, digits: c.digits, rate: pt.rate, pct: pt.pct_from_start })
  }
  return out
})

function formatYTick(v) {
  if (mode.value === 'pct') return `${v > 0 ? '+' : ''}${v.toFixed(1)}%`
  const digits = activeSeriesList.value[0]?.digits ?? 2
  return v.toFixed(Math.min(2, digits))
}
function fmtSignedPct(v) {
  const n = Number(v)
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`
}
function chgClass(v) {
  if (v == null || Number(v) === 0) return ''
  return Number(v) > 0 ? 'up-txt' : 'down-txt'
}
function trendClass(v) {
  if (v == null) return ''
  if (Number(v) >= 0.1) return 'weak'
  if (Number(v) <= -0.1) return 'strong'
  return ''
}
</script>

<style scoped>
.panel-card { padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.panel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px; }
.panel-head h2 { margin: 0; font-size: 1.12rem; font-weight: 800; color: var(--heading); }
.fx-subnote { margin: 3px 0 0; font-size: 0.88rem; color: var(--text-secondary); }
.fx-controls { display: flex; gap: 6px; flex-wrap: wrap; }
.mode-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}
.mode-btn.active { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }

.fx-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.fx-kpi {
  text-align: left;
  padding: 9px 12px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fx-kpi.selected { border-color: #2563EB; box-shadow: 0 0 0 1px #2563EB; }
.fk-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
.fk-lbl { font-size: 0.86rem; font-weight: 700; display: inline-flex; align-items: center; gap: 5px; }
.dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; }
.trend-pill {
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  background: var(--bg-card);
  color: var(--text-secondary);
}
.trend-pill.weak { color: var(--chart-up); }
.trend-pill.strong { color: var(--chart-down); }
.fk-nums {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.fk-nums strong { font-size: 1.08rem; color: var(--heading); }
.fk-nums span { font-size: 0.85rem; font-weight: 700; }

.svg-shell { width: 100%; }
.fx-svg { width: 100%; height: auto; display: block; overflow: visible; }
.axis-txt { fill: var(--text-muted); font-size: 11px; font-family: var(--font-mono); }
.hit-rect { cursor: crosshair; }

.fx-readout {
  margin-top: 6px;
  padding: 7px 12px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 0.88rem;
  font-family: var(--font-mono);
}
.rd-chip { display: inline-flex; align-items: center; gap: 5px; }
.up-txt { color: var(--chart-up); }
.down-txt { color: var(--chart-down); }
.empty-note { margin: 0; color: var(--text-muted); font-size: 0.92rem; }

@media (max-width: 900px) {
  .fx-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
