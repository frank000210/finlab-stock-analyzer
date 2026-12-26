<template>
  <div class="intraday-panel" data-testid="hud-intraday-chart">
    <div class="chart-head">
      <div class="chart-title-wrap">
        <span class="chart-title">分時量價與 VWAP 均價線</span>
        <span class="chart-sub" v-if="stock">
          開 {{ fmt(stock.open) }} · 高 {{ fmt(stock.high) }} · 低 {{ fmt(stock.low) }} · VWAP {{ fmt(stock.vwap_est) }}
        </span>
      </div>
      <div class="chart-legend">
        <span class="leg-item"><i class="dot price"></i>即時價</span>
        <span class="leg-item"><i class="dot vwap"></i>VWAP</span>
        <span class="leg-item"><i class="mark up">▲</i>向上轉折</span>
        <span class="leg-item"><i class="mark down">▼</i>向下轉折</span>
      </div>
    </div>

    <canvas ref="chartRef" class="intraday-canvas"></canvas>
  </div>
</template>

<script setup>
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps({
  stock: { type: Object, default: null },
})

const chartRef = ref(null)

function fmt(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '--'
  return Number(v).toFixed(2)
}

function drawChart() {
  const canvas = chartRef.value
  if (!canvas) return
  const cssW = canvas.clientWidth || 520
  const cssH = canvas.clientHeight || 195
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)

  const stock = props.stock
  if (!stock) return

  const rawSeries = Array.isArray(stock.intraday_series) ? stock.intraday_series : []
  const series = rawSeries.length >= 2
    ? rawSeries
    : [
        { t: '開盤', price: Number(stock.prev_close || stock.open || stock.price), vwap: Number(stock.vwap_est || stock.price), delta_vol: 10 },
        { t: stock.quote_time || '最新', price: Number(stock.price), vwap: Number(stock.vwap_est || stock.price), delta_vol: Number(stock.delta_vol || 20) },
      ]

  const padL = 56
  const padR = 16
  const padT = 18
  const padB = 26
  const plotW = Math.max(80, cssW - padL - padR)
  const plotH = Math.max(60, cssH - padT - padB)

  const prices = series.map((p) => Number(p.price))
  const vwaps = series.map((p) => Number(p.vwap || p.price))
  const prevClose = Number(stock.prev_close || prices[0])
  const allVals = [...prices, ...vwaps, prevClose]
  let minV = Math.min(...allVals)
  let maxV = Math.max(...allVals)
  const padV = Math.max((maxV - minV) * 0.25, prevClose * 0.004, 0.5)
  minV -= padV
  maxV += padV

  const toX = (i) => padL + (i / Math.max(1, series.length - 1)) * plotW
  const toY = (v) => padT + ((maxV - v) / Math.max(0.01, maxV - minV)) * plotH

  // 背景網格線
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)'
  ctx.lineWidth = 1
  ctx.font = '12.5px "JetBrains Mono", monospace'
  ctx.fillStyle = '#94a3b8'
  for (let i = 0; i <= 3; i++) {
    const v = minV + ((maxV - minV) * i) / 3
    const y = toY(v)
    ctx.beginPath()
    ctx.moveTo(padL, y)
    ctx.lineTo(cssW - padR, y)
    ctx.stroke()
    ctx.fillText(v.toFixed(1), 6, y + 4)
  }

  // 昨收參考虛線
  const yPrev = toY(prevClose)
  ctx.save()
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.moveTo(padL, yPrev)
  ctx.lineTo(cssW - padR, yPrev)
  ctx.stroke()
  ctx.restore()

  // 底部 5 秒量能柱
  const maxVol = Math.max(1, ...series.map((p) => Number(p.delta_vol || 0)))
  const barW = Math.max(3, Math.min(12, plotW / Math.max(8, series.length) - 2))
  series.forEach((pt, idx) => {
    const v = Number(pt.delta_vol || 0)
    const h = (v / maxVol) * (plotH * 0.28)
    const x = toX(idx) - barW / 2
    const y = padT + plotH - h
    const up = idx === 0 ? pt.price >= prevClose : pt.price >= series[idx - 1].price
    ctx.fillStyle = up ? 'rgba(244, 63, 94, 0.35)' : 'rgba(16, 185, 129, 0.35)'
    ctx.fillRect(x, y, barW, h)
  })

  // VWAP 均價虛線
  ctx.save()
  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 1.8
  ctx.setLineDash([6, 4])
  ctx.beginPath()
  series.forEach((pt, i) => {
    const x = toX(i)
    const y = toY(Number(pt.vwap || pt.price))
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.stroke()
  ctx.restore()

  // 即時價格折線 + 漸層填充
  const lastPrice = prices[prices.length - 1]
  const lineColor = lastPrice >= prevClose ? '#fb7185' : '#34d399'
  const fillGrad = ctx.createLinearGradient(0, padT, 0, padT + plotH)
  fillGrad.addColorStop(0, lastPrice >= prevClose ? 'rgba(244, 63, 94, 0.26)' : 'rgba(16, 185, 129, 0.26)')
  fillGrad.addColorStop(1, 'rgba(6, 11, 22, 0)')

  ctx.beginPath()
  series.forEach((pt, i) => {
    const x = toX(i)
    const y = toY(Number(pt.price))
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.lineTo(toX(series.length - 1), padT + plotH)
  ctx.lineTo(toX(0), padT + plotH)
  ctx.closePath()
  ctx.fillStyle = fillGrad
  ctx.fill()

  ctx.strokeStyle = lineColor
  ctx.lineWidth = 2.4
  ctx.beginPath()
  series.forEach((pt, i) => {
    const x = toX(i)
    const y = toY(Number(pt.price))
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.stroke()

  // 繪製轉折點 ▲ / ▼ 標記
  const markers = Array.isArray(stock.turning_markers) ? stock.turning_markers : []
  markers.slice(0, 8).forEach((mk, idx) => {
    const mp = Number(mk.price)
    if (!mp || mp < minV || mp > maxV) return
    // 在分時點中找到最接近價格的位置，若無則置於右側對應價位
    let bestIdx = series.length - 1
    let bestDiff = Infinity
    series.forEach((pt, sIdx) => {
      const diff = Math.abs(Number(pt.price) - mp)
      if (diff < bestDiff) {
        bestDiff = diff
        bestIdx = sIdx
      }
    })
    const mx = toX(bestIdx) - (idx % 2) * 4
    const my = toY(mp)
    const isUp = mk.direction === 'UP_TURN'
    ctx.fillStyle = isUp ? '#f43f5e' : '#10b981'
    ctx.font = 'bold 15px sans-serif'
    ctx.fillText(isUp ? '▲' : '▼', mx - 7, isUp ? my + 14 : my - 6)
  })

  // 最新點光點 + X 軸首尾時間
  const lx = toX(series.length - 1)
  const ly = toY(lastPrice)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(lx, ly, 4, 0, Math.PI * 2)
  ctx.fill()

  ctx.font = '12px "JetBrains Mono", monospace'
  ctx.fillStyle = '#94a3b8'
  ctx.fillText(series[0].t || '', padL, cssH - 6)
  const endLbl = series[series.length - 1].t || ''
  const wEnd = ctx.measureText(endLbl).width
  ctx.fillText(endLbl, cssW - padR - wEnd, cssH - 6)
}

let resizeTimer = null
function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(drawChart, 80)
}

watch(() => props.stock, async () => {
  await nextTick()
  drawChart()
}, { deep: true })

onMounted(() => {
  drawChart()
  window.addEventListener('resize', onResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
})
</script>

<style scoped>
.intraday-panel {
  border-radius: 14px;
  padding: 12px 14px;
  background: rgba(11, 19, 36, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.24);
}

.chart-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.chart-title-wrap {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px;
}
.chart-title {
  font-size: 16px;
  font-weight: 700;
  color: #f1f5f9;
}
.chart-sub {
  font-family: var(--font-mono);
  font-size: 14.5px;
  color: #cbd5e1;
}

.chart-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 14.5px;
  color: #cbd5e1;
}
.leg-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.dot {
  width: 12px;
  height: 3px;
  display: inline-block;
}
.dot.price { background: #fb7185; }
.dot.vwap { border-top: 2px dashed #fbbf24; }
.mark.up { color: #f43f5e; font-style: normal; }
.mark.down { color: #10b981; font-style: normal; }

.intraday-canvas {
  display: block;
  width: 100%;
  height: 190px;
}
</style>
