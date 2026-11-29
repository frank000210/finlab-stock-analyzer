<template>
  <div class="mk-kline-wrap" data-testid="market-kline-chart">
    <div class="mk-controls">
      <div class="range-tabs" role="tablist" aria-label="大盤K線天數">
        <button
          v-for="r in RANGES"
          :key="r.key"
          type="button"
          class="rng-btn"
          :class="{ active: rangeKey === r.key }"
          :data-testid="`mk-range-${r.key}`"
          @click="setRange(r.key)"
        >
          {{ r.label }}
        </button>
      </div>
      <div class="act-btns">
        <button type="button" class="act-btn" data-testid="mk-fit-btn" @click="applyVisibleRange">
          適中畫面
        </button>
        <button
          type="button"
          class="act-btn"
          :class="{ active: showTable }"
          data-testid="mk-toggle-table"
          @click="showTable = !showTable"
        >
          {{ showTable ? '🕯️ 返回K線圖' : '📋 價位明細表' }}
        </button>
      </div>
    </div>

    <div v-show="!showTable" class="kline-stage">
      <div class="legend-strip">
        <span class="leg"><i class="sq up"></i>紅漲</span>
        <span class="leg"><i class="sq down"></i>綠跌</span>
        <span class="leg"><i class="ln ma5"></i>MA5</span>
        <span class="leg"><i class="ln ma20"></i>MA20</span>
        <span class="leg"><i class="ln ma60"></i>MA60</span>
        <span class="leg"><i class="ln ma200"></i>MA200</span>
        <span class="leg"><i class="ln res"></i>最近壓力</span>
        <span class="leg"><i class="ln sup"></i>最近支撐</span>
      </div>

      <div v-if="hoverBar" class="hover-bar" data-testid="mk-hover-bar">
        <strong>{{ hoverBar.time }}</strong>
        <span>開 {{ fmtIdx(hoverBar.open) }} / 高 {{ fmtIdx(hoverBar.high) }} / 低 {{ fmtIdx(hoverBar.low) }} / 收 {{ fmtIdx(hoverBar.close) }}</span>
        <span :class="hoverBar.chgPct >= 0 ? 'up-txt' : 'down-txt'">
          ({{ hoverBar.chgPct >= 0 ? '+' : '' }}{{ hoverBar.chgPct.toFixed(2) }}%)
        </span>
        <span v-if="hoverBar.amount_yi != null" class="amt-txt">
          成交 {{ fmtInt(hoverBar.amount_yi) }} 億
        </span>
      </div>

      <div ref="chartEl" class="tv-canvas" data-testid="mk-canvas-box"></div>
    </div>

    <div v-show="showTable" class="table-wrap" data-testid="mk-levels-table">
      <table v-if="levels?.levels?.length" class="data-table">
        <thead>
          <tr>
            <th>關鍵價位</th>
            <th class="num">指數點位</th>
            <th class="num">距離現價</th>
            <th>位置</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="lv in levels.levels" :key="lv.label">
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
      <p v-else class="empty-note">尚無大盤均線與波段區間資料。</p>
    </div>
  </div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createChart } from 'lightweight-charts'
import { useChartTheme, themeVersion } from '../composables/useChartTheme.js'

const props = defineProps({
  kline: { type: Object, default: () => ({ candles: [], ma5: [], ma20: [], ma60: [], ma200: [] }) },
  levels: { type: Object, default: () => ({}) },
})

const RANGES = [
  { key: '60', label: '60日', count: 60 },
  { key: '120', label: '120日', count: 120 },
  { key: 'all', label: '全期', count: 9999 },
]

const rangeKey = ref('60')
const showTable = ref(false)
const hoverBar = ref(null)
const chartEl = ref(null)

const theme = useChartTheme()
let chart = null
let candleSeries = null
let priceLines = []
let resizeObs = null

function chartHeight() {
  return window.innerWidth <= 640 ? 250 : 310
}

function seedLatestHover() {
  const candles = props.kline?.candles || []
  if (!candles.length) {
    hoverBar.value = null
    return
  }
  const idx = candles.length - 1
  const cur = candles[idx]
  const prevC = idx > 0 ? candles[idx - 1].close : cur.open
  hoverBar.value = {
    ...cur,
    chgPct: prevC > 0 ? ((cur.close - prevC) / prevC) * 100 : 0,
  }
}

function clearPriceLines() {
  if (candleSeries && priceLines.length) {
    for (const pl of priceLines) {
      try { candleSeries.removePriceLine(pl) } catch {}
    }
  }
  priceLines = []
}

function applyPriceLines() {
  clearPriceLines()
  if (!candleSeries || !props.levels) return
  const added = []

  const addLine = (price, color, lineStyle, title) => {
    const p = Number(price)
    if (!p || Number.isNaN(p) || added.some(x => Math.abs(x - p) < 0.5)) return
    added.push(p)
    priceLines.push(candleSeries.createPriceLine({
      price: p,
      color,
      lineWidth: 1.8,
      lineStyle,
      axisLabelVisible: true,
      title,
    }))
  }

  if (props.levels.nearest_resistance?.price) {
    addLine(props.levels.nearest_resistance.price, '#DC2626', 2, '最近壓力')
  }
  if (props.levels.nearest_support?.price) {
    addLine(props.levels.nearest_support.price, '#16A34A', 2, '最近支撐')
  }
  if (props.levels.res_20) {
    addLine(props.levels.res_20, '#F97316', 3, '20日壓力')
  }
  if (props.levels.sup_20) {
    addLine(props.levels.sup_20, '#10B981', 3, '20日支撐')
  }
}

function applyVisibleRange() {
  if (!chart) return
  const total = props.kline?.candles?.length || 0
  const cfg = RANGES.find(r => r.key === rangeKey.value) || RANGES[0]
  if (cfg.count < total) {
    chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, total - cfg.count), to: total + 3 })
  } else {
    chart.timeScale().fitContent()
  }
}

function setRange(k) {
  rangeKey.value = k
  if (showTable.value) showTable.value = false
  nextTick(applyVisibleRange)
}

function destroyChart() {
  clearPriceLines()
  if (chart) {
    try { chart.remove() } catch {}
    chart = null
  }
  candleSeries = null
}

function renderChart() {
  destroyChart()
  seedLatestHover()
  const candles = props.kline?.candles || []
  if (!chartEl.value || !candles.length) return

  const width = Math.max(280, chartEl.value.clientWidth || 560)
  chart = createChart(chartEl.value, {
    width,
    height: chartHeight(),
    layout: { background: { color: theme.well }, textColor: theme.textSoft },
    grid: { vertLines: { color: theme.grid }, horzLines: { color: theme.grid } },
    rightPriceScale: { borderColor: theme.border },
    timeScale: { borderColor: theme.border, rightOffset: 6, barSpacing: 7 },
    crosshair: { vertLine: { color: theme.border }, horzLine: { color: theme.border } },
  })

  candleSeries = chart.addCandlestickSeries({
    upColor: theme.up,
    downColor: theme.down,
    wickUpColor: theme.up,
    wickDownColor: theme.down,
    borderVisible: false,
  })
  candleSeries.setData(candles.map(c => ({
    time: c.time, open: c.open, high: c.high, low: c.low, close: c.close,
  })))

  const maDefs = [
    ['ma5', '#0EA5E9', 'MA5', 1.4],
    ['ma20', '#2563EB', 'MA20', 2.0],
    ['ma60', '#9333EA', 'MA60', 1.8],
    ['ma200', '#EA580C', 'MA200', 1.8],
  ]
  for (const [key, color, title, lw] of maDefs) {
    const pts = props.kline?.[key] || []
    if (!pts.length) continue
    const ls = chart.addLineSeries({
      color,
      lineWidth: lw,
      priceLineVisible: false,
      lastValueVisible: false,
      title,
    })
    ls.setData(pts)
  }

  applyPriceLines()

  const idxMap = new Map()
  candles.forEach((c, idx) => idxMap.set(c.time, idx))

  chart.subscribeCrosshairMove((param) => {
    if (!param?.time) {
      seedLatestHover()
      return
    }
    const idx = idxMap.get(param.time)
    if (idx == null) return
    const cur = candles[idx]
    const prevC = idx > 0 ? candles[idx - 1].close : cur.open
    hoverBar.value = {
      ...cur,
      chgPct: prevC > 0 ? ((cur.close - prevC) / prevC) * 100 : 0,
    }
  })

  applyVisibleRange()
}

onMounted(() => {
  renderChart()
  if (typeof ResizeObserver !== 'undefined' && chartEl.value) {
    resizeObs = new ResizeObserver(() => {
      if (!chartEl.value || !chart) return
      const w = chartEl.value.clientWidth
      if (w > 40) chart.resize(w, chartHeight())
    })
    resizeObs.observe(chartEl.value)
  }
})

onBeforeUnmount(() => {
  if (resizeObs) {
    resizeObs.disconnect()
    resizeObs = null
  }
  destroyChart()
})

watch(() => props.kline, () => nextTick(renderChart), { deep: true })
watch(() => props.levels, () => applyPriceLines(), { deep: true })
watch(themeVersion, () => nextTick(renderChart))
watch(showTable, (v) => {
  if (!v) {
    nextTick(() => {
      if (chartEl.value && chart) {
        const w = chartEl.value.clientWidth
        if (w > 40) chart.resize(w, chartHeight())
        applyVisibleRange()
      }
    })
  }
})

function fmtIdx(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const num = Number(n)
  return num >= 1000 ? num.toLocaleString('en-US', { maximumFractionDigits: 2 }) : num.toFixed(2)
}
function fmtInt(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  return Math.round(Number(n)).toLocaleString('en-US')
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
</script>

<style scoped>
.mk-kline-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mk-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.range-tabs, .act-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.rng-btn, .act-btn {
  padding: 4px 11px;
  border-radius: 7px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
}
.rng-btn.active, .act-btn.active {
  background: #2563EB;
  border-color: #2563EB;
  color: #FFFFFF;
}

.legend-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 0.8rem;
  color: var(--text-secondary);
}
.leg { display: inline-flex; align-items: center; gap: 4px; }
.sq { display: inline-block; width: 9px; height: 9px; border-radius: 2px; }
.sq.up { background: var(--chart-up); }
.sq.down { background: var(--chart-down); }
.ln { display: inline-block; width: 14px; height: 2.5px; }
.ln.ma5 { background: #0EA5E9; }
.ln.ma20 { background: #2563EB; }
.ln.ma60 { background: #9333EA; }
.ln.ma200 { background: #EA580C; }
.ln.res { border-top: 2px dashed #DC2626; }
.ln.sup { border-top: 2px dashed #16A34A; }

.hover-bar {
  padding: 5px 10px;
  border-radius: 7px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 0.84rem;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.amt-txt { color: var(--text-secondary); }
.tv-canvas { width: 100%; min-height: 250px; border-radius: 8px; overflow: hidden; }

.table-wrap { width: 100%; overflow-x: auto; }
.data-table { width: 100%; border-collapse: collapse; font-size: 0.92rem; font-variant-numeric: tabular-nums; }
.data-table th {
  text-align: left;
  padding: 8px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: 0.86rem;
  white-space: nowrap;
}
.data-table td {
  padding: 8px;
  border-bottom: 1px dashed var(--border-color);
  color: var(--text-primary);
  white-space: nowrap;
}
.data-table th.num, .data-table td.num { text-align: right; font-family: var(--font-mono); }
.data-table td.strong { font-weight: 800; }
.pos-tag { display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 0.82rem; font-weight: 700; }
.pos-tag.above { background: rgba(220, 38, 38, 0.14); color: var(--chart-up); }
.pos-tag.below { background: rgba(22, 163, 74, 0.14); color: var(--chart-down); }
.up-txt { color: var(--chart-up); font-weight: 700; }
.down-txt { color: var(--chart-down); font-weight: 700; }
.empty-note { color: var(--text-muted); margin: 0; font-size: 0.9rem; }
</style>
