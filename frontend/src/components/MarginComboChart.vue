<template>
  <div class="combo-wrap" data-testid="margin-combo-chart">
    <div class="legend-row">
      <span class="leg-item"><i class="leg-line"></i> 融資餘額（左軸・億元）</span>
      <span class="leg-item"><i class="leg-bar up"></i>/<i class="leg-bar down"></i> 單日增減幅度（右軸・%）</span>
    </div>

    <div class="svg-shell" @mouseleave="hoverIdx = -1">
      <svg
        v-if="days.length"
        :viewBox="`0 0 ${W} ${H}`"
        class="combo-svg"
        role="img"
        aria-label="近 5 日融資餘額折線與單日增減幅度柱狀組合圖"
      >
        <!-- 左軸水平網格（餘額） -->
        <g v-for="(tick, ti) in balTicks" :key="'bt-' + ti">
          <line
            :x1="PAD.l"
            :x2="W - PAD.r"
            :y1="yBal(tick)"
            :y2="yBal(tick)"
            stroke="var(--border-color)"
            stroke-dasharray="3 3"
            stroke-width="1"
          />
          <text
            :x="PAD.l - 6"
            :y="yBal(tick) + 4"
            text-anchor="end"
            class="axis-txt"
          >
            {{ tick.toFixed(0) }}
          </text>
        </g>

        <!-- 右軸刻度（漲跌幅 %） -->
        <g v-for="(pt, pi) in pctTicks" :key="'pt-' + pi">
          <text
            :x="W - PAD.r + 6"
            :y="yPct(pt) + 4"
            text-anchor="start"
            class="axis-txt"
          >
            {{ pt > 0 ? `+${pt.toFixed(1)}%` : `${pt.toFixed(1)}%` }}
          </text>
        </g>

        <!-- 0% 基準線 -->
        <line
          :x1="PAD.l"
          :x2="W - PAD.r"
          :y1="yPct(0)"
          :y2="yPct(0)"
          stroke="var(--text-muted)"
          stroke-opacity="0.45"
          stroke-width="1"
        />

        <!-- 柱狀圖：單日增減% -->
        <g v-for="(d, idx) in days" :key="'bar-' + d.date">
          <rect
            v-if="d.chg_pct != null"
            :x="xCenter(idx) - barW / 2"
            :y="d.chg_pct >= 0 ? yPct(d.chg_pct) : yPct(0)"
            :width="barW"
            :height="Math.max(3, Math.abs(yPct(d.chg_pct) - yPct(0)))"
            :fill="d.chg_pct >= 0 ? 'var(--chart-up)' : 'var(--chart-down)'"
            fill-opacity="0.34"
            :stroke="d.chg_pct >= 0 ? 'var(--chart-up)' : 'var(--chart-down)'"
            stroke-width="1.2"
            rx="4"
          />
          <text
            v-if="d.chg_pct != null"
            :x="xCenter(idx)"
            :y="d.chg_pct >= 0 ? yPct(d.chg_pct) - 5 : yPct(d.chg_pct) + 13"
            text-anchor="middle"
            class="bar-val-txt"
            :fill="d.chg_pct >= 0 ? 'var(--chart-up)' : 'var(--chart-down)'"
          >
            {{ fmtPct(d.chg_pct) }}
          </text>
        </g>

        <!-- 折線圖：融資餘額 -->
        <polyline
          v-if="linePoints"
          :points="linePoints"
          fill="none"
          stroke="#2563EB"
          stroke-width="2.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <g v-for="(d, idx) in days" :key="'dot-' + d.date">
          <circle
            :cx="xCenter(idx)"
            :cy="yBal(d.balance_yi)"
            :r="hoverIdx === idx ? 6 : 4.5"
            fill="#FFFFFF"
            stroke="#2563EB"
            stroke-width="2.5"
          />
          <text
            :x="xCenter(idx)"
            :y="yBal(d.balance_yi) - 10"
            text-anchor="middle"
            class="line-val-txt"
          >
            {{ d.balance_yi.toFixed(0) }}
          </text>
          <!-- X 軸日期 -->
          <text
            :x="xCenter(idx)"
            :y="H - 8"
            text-anchor="middle"
            class="axis-txt date"
          >
            {{ shortDate(d.date) }}
          </text>
          <!-- 透明感應區 -->
          <rect
            :x="idx * stepW + PAD.l"
            y="0"
            :width="stepW"
            :height="H"
            fill="transparent"
            class="hit-rect"
            @mouseenter="hoverIdx = idx"
          />
        </g>
      </svg>

      <div v-if="hoverDay" class="hover-readout">
        <strong>{{ hoverDay.date }}</strong>
        <span>餘額 <b>{{ hoverDay.balance_yi.toFixed(1) }} 億</b></span>
        <span :class="(hoverDay.chg_yi ?? 0) >= 0 ? 'up-txt' : 'down-txt'">
          增減 {{ hoverDay.chg_yi != null ? `${hoverDay.chg_yi > 0 ? '+' : ''}${hoverDay.chg_yi.toFixed(1)} 億` : '—' }}
          （{{ hoverDay.chg_pct != null ? fmtPct(hoverDay.chg_pct) : '—' }}）
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  days: { type: Array, default: () => [] },
})

const W = 500
const H = 205
const PAD = { t: 24, r: 52, b: 28, l: 50 }
const plotW = W - PAD.l - PAD.r
const plotH = H - PAD.t - PAD.b

const hoverIdx = ref(-1)
const hoverDay = computed(() => (hoverIdx.value >= 0 ? props.days[hoverIdx.value] : null))

const stepW = computed(() => (props.days.length ? plotW / props.days.length : plotW))
const barW = computed(() => Math.min(34, Math.max(16, stepW.value * 0.46)))

function xCenter(idx) {
  return PAD.l + stepW.value * (idx + 0.5)
}

const balRange = computed(() => {
  const vals = props.days.map(d => Number(d.balance_yi)).filter(n => !Number.isNaN(n))
  if (!vals.length) return { min: 0, max: 100 }
  const mn = Math.min(...vals)
  const mx = Math.max(...vals)
  const span = Math.max(10, mx - mn)
  return { min: mn - span * 0.35, max: mx + span * 0.35 }
})

const balTicks = computed(() => {
  const { min, max } = balRange.value
  return [min, (min + max) / 2, max]
})

function yBal(val) {
  const { min, max } = balRange.value
  const ratio = max > min ? (Number(val) - min) / (max - min) : 0.5
  return PAD.t + plotH * (1 - ratio)
}

const pctMaxAbs = computed(() => {
  const vals = props.days.map(d => Math.abs(Number(d.chg_pct || 0)))
  return Math.max(1.2, ...vals) * 1.25
})

const pctTicks = computed(() => {
  const m = pctMaxAbs.value
  return [m, 0, -m]
})

function yPct(val) {
  const m = pctMaxAbs.value
  const ratio = (Number(val) + m) / (2 * m)
  return PAD.t + plotH * (1 - ratio)
}

const linePoints = computed(() =>
  props.days.map((d, i) => `${xCenter(i).toFixed(1)},${yBal(d.balance_yi).toFixed(1)}`).join(' '),
)

function shortDate(d) {
  return String(d || '').slice(5) || '—'
}
function fmtPct(v) {
  const n = Number(v)
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}%`
}
</script>

<style scoped>
.combo-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.legend-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 0.84rem;
  color: var(--text-secondary);
}
.leg-item { display: inline-flex; align-items: center; gap: 5px; }
.leg-line {
  display: inline-block;
  width: 16px;
  height: 3px;
  border-radius: 2px;
  background: #2563EB;
}
.leg-bar {
  display: inline-block;
  width: 9px;
  height: 11px;
  border-radius: 2px;
}
.leg-bar.up { background: var(--chart-up); opacity: 0.65; }
.leg-bar.down { background: var(--chart-down); opacity: 0.65; }

.svg-shell { position: relative; width: 100%; }
.combo-svg { width: 100%; height: auto; display: block; overflow: visible; }
.axis-txt {
  fill: var(--text-muted);
  font-size: 11px;
  font-family: var(--font-mono);
}
.axis-txt.date { fill: var(--text-secondary); font-weight: 700; font-size: 11.5px; }
.line-val-txt {
  fill: #2563EB;
  font-size: 11.5px;
  font-weight: 800;
  font-family: var(--font-mono);
}
.bar-val-txt {
  font-size: 10.5px;
  font-weight: 700;
  font-family: var(--font-mono);
}
.hit-rect { cursor: crosshair; }

.hover-readout {
  margin-top: 4px;
  padding: 6px 10px;
  border-radius: 7px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 0.86rem;
  font-family: var(--font-mono);
}
.up-txt { color: var(--chart-up); font-weight: 700; }
.down-txt { color: var(--chart-down); font-weight: 700; }
</style>
