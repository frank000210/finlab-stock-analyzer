<template>
  <div class="starburst-shell" data-testid="hud-starburst-core">
    <canvas ref="canvasRef" class="starburst-canvas"></canvas>

    <div class="core-overlay">
      <div class="core-top-pill" :class="alertToneClass">
        <span class="pulse-dot"></span>
        <span>{{ activePreAlertLabel || `${selectedStock?.verdict || 'WATCH'} · 6 道風控閘門即時共振` }}</span>
      </div>

      <div class="core-center-readout">
        <div class="core-sym-line">
          <span class="core-code">#{{ selectedStock?.symbol || '----' }}</span>
          <span class="core-name">{{ selectedStock?.name || '載入中' }}</span>
        </div>
        <div class="core-price-line">
          <span class="core-price" :class="chgToneClass">{{ fmtPrice(selectedStock?.price) }}</span>
          <span class="core-chg" :class="chgToneClass">{{ fmtSignedPct(selectedStock?.change_pct) }}</span>
        </div>
        <div class="core-score-badge" :class="verdictToneClass">
          <span>AI 紀律評分 {{ selectedStock?.score ?? '--' }}</span>
          <span class="sep">·</span>
          <strong>{{ selectedStock?.verdict || 'WATCH' }}</strong>
        </div>
      </div>

      <div class="core-bottom-pill">
        <span v-if="lockedGateName">鎖定檢核光束：{{ lockedGateName }}</span>
        <span v-else>{{ selectedStock?.verdict_reason || '等待即時報價同步中…' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  selectedStock: { type: Object, default: null },
  gates: { type: Array, default: () => [] },
  lockedGateIdx: { type: Number, default: null },
  pulseTrigger: { type: Number, default: 0 },
})

const canvasRef = ref(null)
let rafId = null
let startTs = performance.now()
let shockwaveStart = -999

const lockedGateName = computed(() => {
  if (props.lockedGateIdx === null || !props.gates[props.lockedGateIdx]) return ''
  const g = props.gates[props.lockedGateIdx]
  return `${g.code} ${g.name}`
})

const activePreAlertLabel = computed(() => props.selectedStock?.pre_alert_label || '')

const chgToneClass = computed(() => {
  const chg = Number(props.selectedStock?.change_pct || 0)
  if (chg > 0) return 'is-up'
  if (chg < 0) return 'is-down'
  return 'is-flat'
})

const verdictToneClass = computed(() => {
  const v = props.selectedStock?.verdict
  if (v === 'BUY') return 'tone-buy'
  if (v === 'BLOCKED') return 'tone-blocked'
  return 'tone-watch'
})

const alertToneClass = computed(() => {
  const pa = props.selectedStock?.pre_alert
  if (pa === 'UP_PRE_ALERT') return 'alert-up'
  if (pa === 'DOWN_PRE_ALERT') return 'alert-down'
  if (props.selectedStock?.verdict === 'BUY') return 'alert-buy'
  if (props.selectedStock?.verdict === 'BLOCKED') return 'alert-blocked'
  return 'alert-neutral'
})

function fmtPrice(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '--'
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })
}

function fmtSignedPct(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '--'
  const n = Number(v)
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`
}

// 預先產生穩定的 120 顆放射粒子
const particles = Array.from({ length: 120 }, (_, i) => {
  const seed = Math.sin(i * 12.9898 + 78.233) * 43758.5453
  const r1 = seed - Math.floor(seed)
  const r2 = ((i * 37) % 100) / 100
  const r3 = ((i * 73) % 100) / 100
  return {
    angle: r1 * Math.PI * 2,
    speed: 0.22 + r2 * 0.42,
    radiusMax: 58 + r3 * 168,
    size: 1.3 + r2 * 2.2,
    phase: r3,
  }
})

function getPalette() {
  const pa = props.selectedStock?.pre_alert
  const verdict = props.selectedStock?.verdict
  if (pa === 'UP_PRE_ALERT') {
    return { primary: '244, 63, 94', secondary: '245, 158, 11', core: '254, 205, 211' }
  }
  if (pa === 'DOWN_PRE_ALERT') {
    return { primary: '16, 185, 129', secondary: '245, 158, 11', core: '167, 243, 208' }
  }
  if (verdict === 'BUY') {
    return { primary: '34, 211, 238', secondary: '244, 63, 94', core: '224, 242, 254' }
  }
  if (verdict === 'BLOCKED') {
    return { primary: '245, 158, 11', secondary: '239, 68, 68', core: '254, 243, 199' }
  }
  return { primary: '56, 189, 248', secondary: '96, 165, 250', core: '224, 242, 254' }
}

function drawFrame(now) {
  const canvas = canvasRef.value
  if (!canvas) {
    rafId = requestAnimationFrame(drawFrame)
    return
  }
  const cssW = canvas.clientWidth || 520
  const cssH = canvas.clientHeight || 320
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr)
    canvas.height = Math.round(cssH * dpr)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)

  const tSec = (now - startTs) / 1000
  const cx = cssW * 0.5
  const cy = cssH * 0.5
  const pal = getPalette()
  const surge = Math.min(2.5, Math.max(0.8, Number(props.selectedStock?.vol_surge_ratio || 1.0)))
  const pulse = 1 + Math.sin(tSec * (2.6 + surge * 0.6)) * 0.065

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // 左側 6 道風控閘門匯入光束
  const gateCount = Math.max(6, props.gates.length)
  for (let g = 0; g < gateCount; g++) {
    const gate = props.gates[g]
    const isLocked = props.lockedGateIdx === g
    const isActive = isLocked || (props.lockedGateIdx === null && gate?.passed !== false)
    const sy = (cssH * 0.14) + (g / Math.max(1, gateCount - 1)) * (cssH * 0.72)
    for (let s = 0; s < 5; s++) {
      const spread = (s - 2) * 9
      ctx.strokeStyle = isActive
        ? `rgba(${pal.primary}, ${isLocked ? 0.65 : 0.34})`
        : `rgba(100, 116, 139, 0.14)`
      ctx.lineWidth = isLocked ? 2.0 : 1.1
      ctx.beginPath()
      ctx.moveTo(8, sy + spread * 0.5)
      ctx.bezierCurveTo(cx * 0.36, sy + spread, cx * 0.66, cy + spread * 0.6, cx, cy)
      ctx.stroke()

      if (isActive && s === 2) {
        const u = (tSec * (0.45 + g * 0.07)) % 1
        const inv = 1 - u
        const px = inv ** 3 * 8 + 3 * inv ** 2 * u * (cx * 0.36) + 3 * inv * u ** 2 * (cx * 0.66) + u ** 3 * cx
        const py = inv ** 3 * sy + 3 * inv ** 2 * u * sy + 3 * inv * u ** 2 * cy + u ** 3 * cy
        ctx.fillStyle = `rgba(${pal.core}, 0.92)`
        ctx.beginPath()
        ctx.arc(px, py, isLocked ? 3.2 : 2.1, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  // 右側輸出導引光束
  for (let r = 0; r < 8; r++) {
    const ey = (cssH * 0.18) + (r / 7) * (cssH * 0.64)
    ctx.strokeStyle = `rgba(${pal.secondary}, ${r % 2 === 0 ? 0.32 : 0.16})`
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.bezierCurveTo(cx + (cssW - cx) * 0.35, cy, cx + (cssW - cx) * 0.68, ey, cssW - 8, ey)
    ctx.stroke()
  }

  // 中心徑向光暈
  const maxR = Math.min(cssW, cssH) * 0.48 * pulse
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR)
  grad.addColorStop(0, `rgba(${pal.core}, 0.55)`)
  grad.addColorStop(0.24, `rgba(${pal.primary}, 0.32)`)
  grad.addColorStop(0.55, `rgba(${pal.secondary}, 0.12)`)
  grad.addColorStop(1, 'rgba(6, 11, 22, 0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, maxR, 0, Math.PI * 2)
  ctx.fill()

  // 72 條星爆射線
  const spikeCount = 72
  for (let i = 0; i < spikeCount; i++) {
    const ang = (i / spikeCount) * Math.PI * 2 + tSec * 0.18
    const len = (i % 3 === 0 ? maxR * 0.92 : i % 2 === 0 ? maxR * 0.66 : maxR * 0.44)
    ctx.strokeStyle = i % 4 === 0 ? `rgba(${pal.core}, 0.42)` : `rgba(${pal.primary}, 0.20)`
    ctx.lineWidth = i % 6 === 0 ? 1.5 : 0.9
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20)
    ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len)
    ctx.stroke()
  }

  // 同心準星環
  ;[0.22, 0.36, 0.52].forEach((ratio, idx) => {
    const rad = Math.min(cssW, cssH) * ratio
    ctx.strokeStyle = idx === 1 ? `rgba(${pal.primary}, 0.45)` : `rgba(${pal.secondary}, 0.26)`
    ctx.lineWidth = idx === 1 ? 1.4 : 1
    if (idx === 2) ctx.setLineDash([6, 8])
    const startA = tSec * (idx % 2 === 0 ? 0.32 : -0.22)
    ctx.beginPath()
    ctx.arc(cx, cy, rad, startA, startA + Math.PI * 1.6)
    ctx.stroke()
    ctx.setLineDash([])
  })

  // 放射粒子
  particles.forEach((p, idx) => {
    const prog = (tSec * p.speed + p.phase) % 1
    const rad = 16 + prog * Math.min(maxR, p.radiusMax)
    const ang = p.angle + tSec * 0.12
    const px = cx + Math.cos(ang) * rad
    const py = cy + Math.sin(ang) * rad
    const alpha = (1 - prog) * (prog < 0.18 ? prog / 0.18 : 1) * 0.78
    ctx.fillStyle = idx % 3 === 0 ? `rgba(${pal.secondary}, ${alpha})` : `rgba(${pal.core}, ${alpha})`
    ctx.beginPath()
    ctx.arc(px, py, p.size, 0, Math.PI * 2)
    ctx.fill()
  })

  // 切股或爆量時的擴散脈衝光波
  const waveAge = (now - shockwaveStart) / 1000
  if (waveAge >= 0 && waveAge < 1.1) {
    const wProg = waveAge / 1.1
    const wRad = 22 + wProg * Math.min(cssW, cssH) * 0.55
    ctx.strokeStyle = `rgba(${pal.core}, ${(1 - wProg) * 0.85})`
    ctx.lineWidth = 3 * (1 - wProg) + 0.5
    ctx.beginPath()
    ctx.arc(cx, cy, wRad, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.restore()
  rafId = requestAnimationFrame(drawFrame)
}

watch(() => props.pulseTrigger, () => {
  shockwaveStart = performance.now()
})

onMounted(() => {
  shockwaveStart = performance.now()
  rafId = requestAnimationFrame(drawFrame)
})

onBeforeUnmount(() => {
  if (rafId !== null) cancelAnimationFrame(rafId)
})
</script>

<style scoped>
.starburst-shell {
  position: relative;
  width: 100%;
  min-height: 295px;
  border-radius: 14px;
  overflow: hidden;
  background: radial-gradient(circle at 50% 50%, #0e1c38 0%, #060b16 74%);
  border: 1px solid rgba(56, 189, 248, 0.28);
  box-shadow: inset 0 0 40px rgba(34, 211, 238, 0.08);
}

.starburst-canvas {
  display: block;
  width: 100%;
  height: 295px;
}

.core-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  pointer-events: none;
}

.core-top-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 14.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  background: rgba(6, 11, 22, 0.84);
  border: 1px solid rgba(56, 189, 248, 0.45);
  color: #e0f2fe;
}
.core-top-pill.alert-up {
  border-color: rgba(244, 63, 94, 0.8);
  color: #fecdd3;
  box-shadow: 0 0 18px rgba(244, 63, 94, 0.35);
}
.core-top-pill.alert-down {
  border-color: rgba(16, 185, 129, 0.8);
  color: #a7f3d0;
  box-shadow: 0 0 18px rgba(16, 185, 129, 0.35);
}
.core-top-pill.alert-blocked {
  border-color: rgba(245, 158, 11, 0.8);
  color: #fde68a;
}

.pulse-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: currentColor;
  box-shadow: 0 0 10px currentColor;
}

.core-center-readout {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 22px;
  border-radius: 16px;
  background: rgba(6, 11, 22, 0.72);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(148, 163, 184, 0.25);
}

.core-sym-line {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.core-code {
  font-family: var(--font-mono);
  font-size: 16px;
  font-weight: 700;
  color: #38bdf8;
}
.core-name {
  font-size: 20px;
  font-weight: 800;
  color: #f8fafc;
}

.core-price-line {
  display: flex;
  align-items: baseline;
  gap: 12px;
  font-family: var(--font-mono);
}
.core-price {
  font-size: 32px;
  font-weight: 800;
  line-height: 1.1;
}
.core-chg {
  font-size: 18px;
  font-weight: 700;
}
.is-up { color: #fb7185; }
.is-down { color: #34d399; }
.is-flat { color: #e2e8f0; }

.core-score-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  border-radius: 8px;
  font-size: 14.5px;
  font-weight: 700;
}
.core-score-badge.tone-buy {
  background: rgba(244, 63, 94, 0.22);
  border: 1px solid rgba(251, 113, 133, 0.6);
  color: #fecdd3;
}
.core-score-badge.tone-watch {
  background: rgba(34, 211, 238, 0.16);
  border: 1px solid rgba(34, 211, 238, 0.5);
  color: #bae6fd;
}
.core-score-badge.tone-blocked {
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(245, 158, 11, 0.6);
  color: #fde68a;
}

.core-bottom-pill {
  max-width: 96%;
  padding: 5px 14px;
  border-radius: 8px;
  background: rgba(6, 11, 22, 0.84);
  border: 1px solid rgba(148, 163, 184, 0.26);
  font-size: 14.5px;
  color: #cbd5e1;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
