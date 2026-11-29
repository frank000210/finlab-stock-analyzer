<template>
  <div class="charts-card-wrap" :class="{ 'is-expanded': expanded }">
    <div v-if="expanded" class="expanded-header">
      <strong>{{ symbol }} {{ stockName }} — 四關技術與動能圖表</strong>
      <button type="button" class="btn xs" @click="toggleExpand">✕ 關閉放大（Esc）</button>
    </div>

    <div class="chart-controls-bar">
      <div class="tf-tabs" role="tablist" aria-label="K線週期">
        <button
          v-for="tf in PERIODS"
          :key="tf.value"
          type="button"
          class="tf-btn"
          :class="{ active: period === tf.value }"
          :data-testid="`tf-${tf.value}`"
          @click="$emit('update:period', tf.value)"
        >
          {{ tf.label }}
        </button>
      </div>
      <div class="view-actions">
        <button type="button" class="act-btn" data-testid="chart-fit-btn" @click="fitView">適中畫面</button>
        <button type="button" class="act-btn" data-testid="chart-expand-btn" @click="toggleExpand">
          {{ expanded ? '還原大小' : '放大圖表' }}
        </button>
      </div>
    </div>

    <!-- 主圖：日/週/月 K 線 ＋ SSL ＋ EMA200 ＋ 箱型 ＋ 風控價位線 -->
    <div class="chart-panel card-inner">
      <div class="legend-strip">
        <span class="chart-tag">{{ periodTitle }}主圖</span>
        <span class="leg"><i class="sq up"></i>紅漲</span>
        <span class="leg"><i class="sq down"></i>綠跌</span>
        <span class="leg"><i class="ln ssl-bull"></i>SSL多</span>
        <span class="leg"><i class="ln ssl-bear"></i>SSL空</span>
        <span class="leg"><i class="ln ema"></i>EMA200</span>
        <span class="leg"><i class="ln box"></i>箱型</span>
        <span class="leg"><i class="ln stop"></i>停損</span>
        <span class="leg"><i class="ln tp"></i>停利參考線</span>
        <span class="leg"><i class="ln cap"></i>安全買進上限</span>
      </div>

      <div class="crosshair-bar" v-if="hoverBar" data-testid="chart-hover-bar">
        <strong>{{ hoverBar.time }}</strong>
        <span>開 {{ fmt(hoverBar.open) }} / 高 {{ fmt(hoverBar.high) }} / 低 {{ fmt(hoverBar.low) }} / 收 {{ fmt(hoverBar.close) }}</span>
        <span :class="hoverBar.chgPct >= 0 ? 'up-text' : 'down-text'">({{ hoverBar.chgPct >= 0 ? '+' : '' }}{{ hoverBar.chgPct.toFixed(2) }}%)</span>
        <span>量 {{ fmtInt(hoverBar.volume) }}張</span>
        <span :class="hoverBar.sslState === 'bull' ? 'ssl-bull-txt' : 'ssl-bear-txt'">
          SSL {{ hoverBar.sslState === 'bull' ? '多頭' : '空頭' }}
        </span>
        <span class="ema-txt" v-if="hoverBar.ema200 != null">EMA200 {{ fmt(hoverBar.ema200) }}</span>
      </div>

      <div ref="mainEl" class="tv-canvas main-canvas" data-testid="ignition-main-chart"></div>
    </div>

    <!-- 副圖 1：QQE MOD -->
    <div class="chart-panel card-inner qqe-panel">
      <div class="legend-strip qqe-legend">
        <span class="chart-tag">副圖 1：QQE MOD</span>
        <span class="leg"><i class="sq qqe-bull"></i>多頭</span>
        <span class="leg"><i class="sq qqe-neu"></i>盤整</span>
        <span class="leg"><i class="sq qqe-bear"></i>空頭</span>
        <span v-if="hoverQqe" class="qqe-readout" data-testid="qqe-hover-bar">
          {{ hoverQqe.time }} ｜
          <strong :class="'qqe-' + hoverQqe.state">
            {{ hoverQqe.value >= 0 ? '+' : '' }}{{ hoverQqe.value.toFixed(2) }} ({{ hoverQqe.label }})
          </strong>
        </span>
      </div>
      <div ref="qqeEl" class="tv-canvas qqe-canvas" data-testid="ignition-qqe-chart"></div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createChart } from 'lightweight-charts'
import { useChartTheme, themeVersion } from '../composables/useChartTheme.js'

const props = defineProps({
  symbol: { type: String, default: '' },
  stockName: { type: String, default: '' },
  period: { type: String, default: '1d' },
  chart: { type: Object, default: null },
  stopPrice: { type: Number, default: 0 },
  safeBuyCap: { type: Number, default: 0 },
  targetPrice: { type: Number, default: 0 },
})
defineEmits(['update:period'])

const PERIODS = [
  { value: '1d', label: '日K' },
  { value: '1w', label: '週K' },
  { value: '1mo', label: '月K' },
]

const periodTitle = computed(() => PERIODS.find(p => p.value === props.period)?.label || '日K')

const theme = useChartTheme()
const mainEl = ref(null)
const qqeEl = ref(null)
const expanded = ref(false)
const hoverBar = ref(null)
const hoverQqe = ref(null)

let mainChart = null
let qqeChart = null
let candleSeries = null
let qqeSeries = null
let resizeObs = null
let syncing = false
let priceLines = []

function fmt(n) {
  return n == null || Number.isNaN(Number(n)) ? '—' : Number(n).toFixed(2)
}
function fmtInt(n) {
  return n == null ? '0' : Number(n).toLocaleString('en-US')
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
  if (!candleSeries) return
  if (props.targetPrice > 0) {
    priceLines.push(candleSeries.createPriceLine({
      price: Number(props.targetPrice),
      color: '#0D9488',
      lineWidth: 1.8,
      lineStyle: 2,
      axisLabelVisible: true,
      title: '停利參考',
    }))
  }
  if (props.safeBuyCap > 0) {
    priceLines.push(candleSeries.createPriceLine({
      price: Number(props.safeBuyCap),
      color: '#D97706',
      lineWidth: 1.8,
      lineStyle: 3,
      axisLabelVisible: true,
      title: '安全買進上限',
    }))
  }
  if (props.stopPrice > 0) {
    priceLines.push(candleSeries.createPriceLine({
      price: Number(props.stopPrice),
      color: '#9333EA',
      lineWidth: 1.8,
      lineStyle: 2,
      axisLabelVisible: true,
      title: '停損參考線',
    }))
  }
}

function seedLatestHover() {
  const c = props.chart?.candles || []
  const e = props.chart?.ema200 || []
  const s = props.chart?.ssl || []
  const q = props.chart?.qqe || []
  if (c.length) {
    const idx = c.length - 1
    const cur = c[idx]
    const prevClose = idx > 0 ? c[idx - 1].close : cur.open
    hoverBar.value = {
      ...cur,
      chgPct: prevClose > 0 ? ((cur.close - prevClose) / prevClose) * 100 : 0,
      sslState: s[idx]?.state || 'bear',
      ema200: e[idx]?.value ?? null,
    }
  } else {
    hoverBar.value = null
  }
  hoverQqe.value = q.length ? q[q.length - 1] : null
}

function destroyCharts() {
  clearPriceLines()
  if (mainChart) { try { mainChart.remove() } catch {} mainChart = null }
  if (qqeChart) { try { qqeChart.remove() } catch {} qqeChart = null }
  candleSeries = null
  qqeSeries = null
}

function renderCharts() {
  destroyCharts()
  seedLatestHover()
  if (!mainEl.value || !qqeEl.value || !props.chart?.candles?.length) return

  const width = Math.max(280, mainEl.value.clientWidth || 640)
  const mainH = expanded.value ? 420 : 320
  const qqeH = expanded.value ? 180 : 140

  const commonOpts = {
    width,
    layout: { background: { color: theme.well }, textColor: theme.textSoft },
    grid: { vertLines: { color: theme.grid }, horzLines: { color: theme.grid } },
    rightPriceScale: { borderColor: theme.border },
    timeScale: { borderColor: theme.border, rightOffset: 8, barSpacing: 7 },
    crosshair: { vertLine: { color: theme.border }, horzLine: { color: theme.border } },
  }

  mainChart = createChart(mainEl.value, { ...commonOpts, height: mainH })
  qqeChart = createChart(qqeEl.value, { ...commonOpts, height: qqeH })

  const candles = props.chart.candles
  candleSeries = mainChart.addCandlestickSeries({
    upColor: theme.up,
    downColor: theme.down,
    wickUpColor: theme.up,
    wickDownColor: theme.down,
    borderVisible: false,
  })
  candleSeries.setData(candles.map(d => ({
    time: d.time, open: d.open, high: d.high, low: d.low, close: d.close,
  })))

  // 疊加 EMA200 橘線
  if (props.chart.ema200?.length) {
    const emaS = mainChart.addLineSeries({
      color: '#EA580C',
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: true,
      title: 'EMA200',
    })
    emaS.setData(props.chart.ema200)
  }

  // 疊加 SSL 多藍/空灰通道線
  if (props.chart.ssl?.length) {
    const sslS = mainChart.addLineSeries({
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    sslS.setData(props.chart.ssl.map(p => ({
      time: p.time,
      value: p.value,
      color: p.state === 'bull' ? '#2563EB' : '#64748B',
    })))
  }

  // 30 日箱型支撐／壓力水平段
  if (props.chart.box_resistance_line?.length) {
    const resS = mainChart.addLineSeries({
      color: '#64748B',
      lineWidth: 1.2,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    resS.setData(props.chart.box_resistance_line)
  }
  if (props.chart.box_support_line?.length) {
    const supS = mainChart.addLineSeries({
      color: '#64748B',
      lineWidth: 1.2,
      lineStyle: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    supS.setData(props.chart.box_support_line)
  }

  // 標記 SSL 翻多與點火箭頭
  if (props.chart.markers?.length) {
    candleSeries.setMarkers(props.chart.markers.map(m => ({
      time: m.time,
      position: 'belowBar',
      color: m.kind === 'ignition' ? '#1D4ED8' : '#3B82F6',
      shape: 'arrowUp',
      text: m.text,
    })))
  }

  applyPriceLines()

  // 副圖 1：QQE MOD
  qqeSeries = qqeChart.addHistogramSeries({
    priceLineVisible: false,
    lastValueVisible: true,
  })
  qqeSeries.setData((props.chart.qqe || []).map(p => ({
    time: p.time,
    value: p.value,
    color: p.state === 'bull' ? '#2563EB' : (p.state === 'bear' ? '#475569' : '#CBD5E1'),
  })))

  // 時間軸雙向同步 + 預設顯示近 100 根（或fitContent）
  mainChart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
    if (syncing || !range || !qqeChart) return
    syncing = true
    qqeChart.timeScale().setVisibleLogicalRange(range)
    syncing = false
  })
  qqeChart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
    if (syncing || !range || !mainChart) return
    syncing = true
    mainChart.timeScale().setVisibleLogicalRange(range)
    syncing = false
  })

  // 十字線即時讀數同步
  const idxMap = new Map()
  candles.forEach((c, idx) => idxMap.set(c.time, idx))

  mainChart.subscribeCrosshairMove((param) => {
    if (!param?.time) { seedLatestHover(); return }
    const idx = idxMap.get(param.time)
    if (idx == null) return
    const cur = candles[idx]
    const prevC = idx > 0 ? candles[idx - 1].close : cur.open
    hoverBar.value = {
      ...cur,
      chgPct: prevC > 0 ? ((cur.close - prevC) / prevC) * 100 : 0,
      sslState: props.chart.ssl?.[idx]?.state || 'bear',
      ema200: props.chart.ema200?.[idx]?.value ?? null,
    }
    hoverQqe.value = props.chart.qqe?.[idx] || null
  })

  fitView()
}

function fitView() {
  if (!mainChart || !qqeChart) return
  const total = props.chart?.candles?.length || 0
  if (total > 110) {
    mainChart.timeScale().setVisibleLogicalRange({ from: total - 105, to: total + 4 })
  } else {
    mainChart.timeScale().fitContent()
  }
}

async function toggleExpand() {
  expanded.value = !expanded.value
  await nextTick()
  renderCharts()
}

function onKey(e) {
  if (e.key === 'Escape' && expanded.value) {
    expanded.value = false
    nextTick().then(renderCharts)
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey)
  renderCharts()
  if (typeof ResizeObserver !== 'undefined' && mainEl.value) {
    resizeObs = new ResizeObserver(() => {
      if (!mainEl.value || !mainChart || !qqeChart) return
      const w = Math.max(280, mainEl.value.clientWidth)
      mainChart.resize(w, expanded.value ? 420 : 320)
      qqeChart.resize(w, expanded.value ? 180 : 140)
    })
    resizeObs.observe(mainEl.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  if (resizeObs) resizeObs.disconnect()
  destroyCharts()
})

watch(() => [props.chart, props.period, themeVersion.value], () => {
  nextTick().then(renderCharts)
})

watch(() => [props.stopPrice, props.safeBuyCap, props.targetPrice], () => {
  applyPriceLines()
})
</script>

<style scoped>
.charts-card-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.charts-card-wrap.is-expanded {
  position: fixed;
  inset: 14px;
  z-index: 1000;
  background: var(--bg-card);
  border: 2px solid var(--border-color);
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
  overflow-y: auto;
}
.expanded-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-color);
  font-size: 1rem;
  color: var(--heading);
}
.chart-controls-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.tf-tabs, .view-actions {
  display: flex;
  gap: 6px;
  align-items: center;
}
.tf-btn, .act-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}
.tf-btn.active {
  background: #2563EB;
  border-color: #2563EB;
  color: #FFFFFF;
}
.act-btn:hover, .tf-btn:not(.active):hover {
  background: var(--bg-hover);
}
.card-inner {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 10px 12px;
}
.legend-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 0.82rem;
  color: var(--text-secondary);
  margin-bottom: 6px;
}
.chart-tag {
  font-weight: 800;
  color: var(--text-primary);
}
.leg {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.sq {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;
}
.sq.up { background: var(--chart-up); }
.sq.down { background: var(--chart-down); }
.sq.qqe-bull { background: #2563EB; }
.sq.qqe-neu { background: #CBD5E1; }
.sq.qqe-bear { background: #475569; }
.ln {
  width: 14px;
  height: 0;
  border-top: 2px solid;
  display: inline-block;
}
.ln.ssl-bull { border-color: #2563EB; }
.ln.ssl-bear { border-color: #64748B; }
.ln.ema { border-color: #EA580C; }
.ln.box { border-top-style: dashed; border-color: #64748B; }
.ln.stop { border-top-style: dashed; border-color: #9333EA; }
.ln.tp { border-top-style: dashed; border-color: #0D9488; }
.ln.cap { border-top-style: dotted; border-color: #D97706; }

.crosshair-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 0.84rem;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
  margin-bottom: 6px;
}
.up-text { color: var(--chart-up); font-weight: 700; }
.down-text { color: var(--chart-down); font-weight: 700; }
.ssl-bull-txt { color: #2563EB; font-weight: 700; }
.ssl-bear-txt { color: #64748B; font-weight: 700; }
.ema-txt { color: #EA580C; font-weight: 700; }
.qqe-readout { margin-left: auto; font-family: var(--font-mono); }
.qqe-bull { color: #2563EB; }
.qqe-bear { color: #475569; }
.qqe-neutral { color: var(--text-muted); }

.tv-canvas {
  width: 100%;
  border-radius: 8px;
  overflow: hidden;
}
.main-canvas { min-height: 320px; }
.qqe-canvas { min-height: 140px; }
</style>
