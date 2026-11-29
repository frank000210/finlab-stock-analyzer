<template>
  <div class="inst-chart-wrap">
    <div class="chart-toolbar">
      <div class="legend-items">
        <span v-for="s in series" :key="s.key" class="leg-chip">
          <i class="swatch" :style="{ background: s.color }"></i>
          {{ s.label }}
        </span>
      </div>
      <button
        type="button"
        class="table-toggle-btn"
        @click="showTable = !showTable"
      >
        {{ showTable ? '📊 收合明細' : '📋 切換明細表' }}
      </button>
    </div>

    <div v-if="!showTable" class="svg-shell" @mouseleave="hoverIdx = -1">
      <svg
        v-if="days.length && series.length"
        :viewBox="`0 0 ${W} ${H}`"
        class="inst-svg"
        role="img"
        :aria-label="ariaLabel"
      >
        <!-- Y 軸刻度與虛線 -->
        <g v-for="(tk, ti) in yTicks" :key="'yt-' + ti">
          <line
            :x1="PAD.l"
            :x2="W - PAD.r"
            :y1="yPos(tk)"
            :y2="yPos(tk)"
            :stroke="tk === 0 ? 'var(--text-muted)' : 'var(--border-color)'"
            :stroke-dasharray="tk === 0 ? '' : '3 3'"
            :stroke-width="tk === 0 ? 1.2 : 1"
          />
          <text
            :x="PAD.l - 6"
            :y="yPos(tk) + 4"
            text-anchor="end"
            class="axis-txt"
          >
            {{ formatTick(tk) }}
          </text>
        </g>

        <!-- 每日群組柱狀圖 -->
        <g v-for="(d, dIdx) in days" :key="d.date || dIdx">
          <rect
            v-if="hoverIdx === dIdx"
            :x="PAD.l + dIdx * groupW"
            :y="PAD.t"
            :width="groupW"
            :height="plotH"
            fill="var(--text-muted)"
            fill-opacity="0.08"
            rx="4"
          />

          <template v-for="(s, sIdx) in series" :key="`${dIdx}-${s.key}`">
            <rect
              v-if="numVal(d[s.key]) !== null"
              :x="barX(dIdx, sIdx)"
              :y="numVal(d[s.key]) >= 0 ? yPos(numVal(d[s.key])) : zeroY"
              :width="barW"
              :height="Math.max(2, Math.abs(yPos(numVal(d[s.key])) - zeroY))"
              :fill="s.color"
              fill-opacity="0.88"
              rx="3"
            />
          </template>

          <text
            :x="PAD.l + groupW * (dIdx + 0.5)"
            :y="H - 8"
            text-anchor="middle"
            class="axis-txt date"
          >
            {{ shortDate(d.date) }}
          </text>

          <rect
            :x="PAD.l + dIdx * groupW"
            y="0"
            :width="groupW"
            :height="H"
            fill="transparent"
            class="hit-rect"
            @mouseenter="hoverIdx = dIdx"
          />
        </g>
      </svg>

      <div class="tooltip-bar">
        <template v-if="activeRow">
          <strong>{{ activeRow.date }}</strong>
          <span v-for="s in series" :key="'tt-' + s.key" class="tt-val">
            <i class="swatch" :style="{ background: s.color }"></i>
            {{ s.label }}:
            <b :class="signedClass(activeRow[s.key])">{{ formatVal(activeRow[s.key]) }} {{ unit }}</b>
          </span>
        </template>
        <span v-else class="muted">滑鼠移至長條上可檢視該日完整精確數據</span>
      </div>
    </div>

    <div v-else class="table-wrap">
      <table class="mini-table">
        <thead>
          <tr>
            <th>日期</th>
            <th v-for="s in series" :key="'th-' + s.key" class="num">{{ s.label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in [...days].reverse()" :key="'tr-' + d.date">
            <td>{{ shortDate(d.date) }}</td>
            <td
              v-for="s in series"
              :key="'td-' + d.date + '-' + s.key"
              class="num"
              :class="signedClass(d[s.key])"
            >
              {{ formatVal(d[s.key]) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  days: { type: Array, default: () => [] },
  series: { type: Array, default: () => [] },
  unit: { type: String, default: '' },
  decimals: { type: Number, default: 0 },
  signedColors: { type: Boolean, default: true },
  ariaLabel: { type: String, default: '近 5 日三大法人分色柱狀圖' },
})

const W = 540
const H = 225
const PAD = { t: 16, r: 12, b: 28, l: 64 }
const plotW = W - PAD.l - PAD.r
const plotH = H - PAD.t - PAD.b

const showTable = ref(false)
const hoverIdx = ref(-1)
const activeRow = computed(() => {
  if (hoverIdx.value >= 0 && props.days[hoverIdx.value]) return props.days[hoverIdx.value]
  return props.days.length ? props.days[props.days.length - 1] : null
})

function numVal(v) {
  if (v == null || v === '' || Number.isNaN(Number(v))) return null
  return Number(v)
}

const bounds = computed(() => {
  let mn = 0
  let mx = 0
  for (const d of props.days) {
    for (const s of props.series) {
      const v = numVal(d[s.key])
      if (v !== null) {
        if (v < mn) mn = v
        if (v > mx) mx = v
      }
    }
  }
  if (mn === 0 && mx === 0) return { min: -10, max: 10 }
  const padTop = mx > 0 ? mx * 0.14 : 0
  const padBot = mn < 0 ? Math.abs(mn) * 0.14 : 0
  return { min: mn - padBot, max: mx + padTop }
})

const yTicks = computed(() => {
  const { min, max } = bounds.value
  const ticks = [max, 0, min]
  return [...new Set(ticks.map(t => Number(t.toFixed(2))))]
})

function yPos(val) {
  const { min, max } = bounds.value
  const ratio = max > min ? (Number(val) - min) / (max - min) : 0.5
  return PAD.t + plotH * (1 - ratio)
}

const zeroY = computed(() => yPos(0))
const groupW = computed(() => (props.days.length ? plotW / props.days.length : plotW))
const barW = computed(() => {
  const cnt = Math.max(1, props.series.length)
  const usable = groupW.value * 0.74
  return Math.min(24, Math.max(6, usable / cnt - 3))
})

function barX(dIdx, sIdx) {
  const cnt = Math.max(1, props.series.length)
  const gap = 3
  const totalW = cnt * barW.value + (cnt - 1) * gap
  const start = PAD.l + groupW.value * (dIdx + 0.5) - totalW / 2
  return start + sIdx * (barW.value + gap)
}

function shortDate(d) {
  return String(d || '').slice(5) || '—'
}
function formatTick(v) {
  const abs = Math.abs(v)
  if (abs >= 10000) return `${(v / 1000).toFixed(0)}k`
  return props.decimals > 0 ? v.toFixed(0) : Math.round(v).toLocaleString('en-US')
}
function formatVal(v) {
  const n = numVal(v)
  if (n === null) return '—'
  const sign = props.signedColors && n > 0 ? '+' : ''
  return `${sign}${n.toLocaleString('en-US', {
    minimumFractionDigits: props.decimals,
    maximumFractionDigits: props.decimals,
  })}`
}
function signedClass(v) {
  if (!props.signedColors) return ''
  const n = numVal(v)
  if (n === null || n === 0) return ''
  return n > 0 ? 'up-txt' : 'down-txt'
}
</script>

<style scoped>
.inst-chart-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.chart-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.legend-items {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 0.85rem;
  color: var(--text-secondary);
}
.leg-chip { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; }
.swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
}
.table-toggle-btn {
  padding: 3px 10px;
  border-radius: 7px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-secondary);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}
.table-toggle-btn:hover { color: var(--accent-blue); border-color: var(--accent-blue); }

.svg-shell { width: 100%; }
.inst-svg { width: 100%; height: auto; display: block; overflow: visible; }
.axis-txt {
  fill: var(--text-muted);
  font-size: 11px;
  font-family: var(--font-mono);
}
.axis-txt.date { fill: var(--text-secondary); font-weight: 700; font-size: 11.5px; }
.hit-rect { cursor: pointer; }

.tooltip-bar {
  margin-top: 4px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 0.85rem;
  font-family: var(--font-mono);
}
.tt-val { display: inline-flex; align-items: center; gap: 4px; }
.muted { color: var(--text-muted); font-family: inherit; }

.table-wrap { width: 100%; overflow-x: auto; }
.mini-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
.mini-table th {
  text-align: left;
  padding: 7px 8px;
  border-bottom: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: 0.84rem;
}
.mini-table td { padding: 7px 8px; border-bottom: 1px dashed var(--border-color); white-space: nowrap; }
.mini-table th.num, .mini-table td.num { text-align: right; font-family: var(--font-mono); }
.up-txt { color: var(--chart-up); }
.down-txt { color: var(--chart-down); }
</style>
