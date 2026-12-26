<template>
  <div class="ai-hud-warroom" data-testid="ai-hud-page">
    <!-- 頂部狀態與戰情控制列 -->
    <header class="hud-topbar">
      <div class="top-status-group">
        <span class="status-pill" :class="statusClass" data-testid="hud-market-status">
          <span class="st-dot"></span>
          <span>{{ statusLabel }}</span>
        </span>
        <span class="clock-pill" v-if="snapshot?.taipei_time">台北 {{ snapshot.taipei_time }}</span>
        <button
          type="button"
          class="sim-toggle-btn"
          :class="{ active: simulate }"
          data-testid="hud-simulate-toggle"
          @click="toggleSimulate"
        >
          {{ simulate ? '🧪 模擬演練中（點此切回真實）' : '🧪 開啟盤中模擬演練' }}
        </button>
        <button
          v-if="simulate"
          type="button"
          class="sim-step-btn"
          data-testid="hud-simulate-step"
          @click="fetchRealtime(true)"
        >
          ⏭ 跳一盤模擬
        </button>
      </div>

      <div class="top-controls-group">
        <div class="symbol-add-box">
          <input
            v-model="tickerInput"
            type="text"
            class="hud-input"
            data-testid="hud-symbol-input"
            placeholder="輸入台股代號如 3017"
            maxlength="8"
            @keydown.enter.prevent="addCustomSymbol"
          />
          <button type="button" class="hud-btn-sm" data-testid="hud-add-symbol-btn" @click="addCustomSymbol">
            + 追蹤
          </button>
        </div>

        <div class="filter-pills" role="tablist" aria-label="篩選觀察標的">
          <button
            v-for="f in FILTERS"
            :key="f.id"
            type="button"
            class="filter-pill"
            :class="{ active: activeFilter === f.id }"
            :data-testid="`hud-filter-${f.id}`"
            @click="activeFilter = f.id"
          >
            {{ f.label }}
            <span class="pill-cnt" v-if="filterCount(f.id) > 0">{{ filterCount(f.id) }}</span>
          </button>
        </div>

        <label class="th-slider-wrap" :title="`相似度達 ${threshold}% 觸發預警`">
          <span>預警門檻 <strong>{{ threshold }}%</strong></span>
          <input
            v-model.number="threshold"
            type="range"
            min="60"
            max="90"
            step="1"
            data-testid="hud-threshold-slider"
            @change="fetchRealtime(false)"
          />
        </label>

        <button
          type="button"
          class="sound-btn"
          :class="{ active: soundEnabled }"
          data-testid="hud-sound-toggle"
          @click="toggleSound"
        >
          {{ soundEnabled ? '🔔 提示音開' : '🔕 靜音' }}
        </button>
      </div>
    </header>

    <!-- 盤中預先告警跑馬快訊（有預警時高亮顯示） -->
    <div v-if="alerts.length" class="alert-strip" data-testid="hud-alert-strip">
      <span class="alert-strip-title">⚡ 即時轉折預警</span>
      <button
        v-for="al in alerts"
        :key="al.symbol"
        type="button"
        class="alert-chip"
        :class="al.pre_alert === 'UP_PRE_ALERT' ? 'is-up' : 'is-down'"
        @click="selectSymbol(al.symbol)"
      >
        <strong>{{ al.symbol }} {{ al.name }}</strong>
        <span>{{ al.pre_alert === 'UP_PRE_ALERT' ? '▲ 買點預警' : '▼ 賣點預警' }} {{ al.similarity }}%</span>
      </button>
    </div>

    <!-- 16:9 三欄主戰情區 -->
    <div class="warroom-grid">
      <!-- 左欄：觀察名單即時量價 ＋ 6 道風控閘門 ＋ 本金停損計算 -->
      <aside class="hud-col left-col">
        <section class="hud-panel">
          <div class="panel-head">
            <h2 class="panel-title">觀察名單即時量價</h2>
            <span class="panel-badge">{{ filteredStocks.length }} 檔</span>
          </div>
          <div class="tape-list" data-testid="hud-watchlist-tape">
            <button
              v-for="st in filteredStocks"
              :key="st.symbol"
              type="button"
              class="tape-row"
              :class="{ selected: st.symbol === selectedSymbol }"
              :data-testid="`tape-row-${st.symbol}`"
              @click="selectSymbol(st.symbol)"
            >
              <div class="tape-main">
                <div class="tape-sym-col">
                  <span class="tape-code">{{ st.symbol }}</span>
                  <span class="tape-name">{{ st.name }}</span>
                </div>
                <div class="tape-price-col">
                  <strong class="tape-price" :class="chgClass(st.change_pct)">{{ fmtPrice(st.price) }}</strong>
                  <span class="tape-chg" :class="chgClass(st.change_pct)">{{ fmtSignedPct(st.change_pct) }}</span>
                </div>
              </div>
              <div class="tape-sub">
                <span class="tape-metric">Δ量 {{ st.delta_vol }}</span>
                <span class="tape-surge" v-if="st.vol_surge_ratio >= 1.4">爆 {{ st.vol_surge_ratio }}×</span>
                <span class="tape-metric">量比 {{ st.est_vol_ratio }}×</span>
                <span
                  v-if="st.pre_alert"
                  class="tape-alert-tag"
                  :class="st.pre_alert === 'UP_PRE_ALERT' ? 'up' : 'down'"
                >
                  {{ st.pre_alert === 'UP_PRE_ALERT' ? '▲買' : '▼賣' }}
                </span>
                <span v-else class="tape-verdict" :class="`v-${st.verdict?.toLowerCase()}`">{{ st.verdict }}</span>
              </div>
            </button>
          </div>
        </section>

        <!-- 6 道風控閘門 -->
        <section class="hud-panel">
          <div class="panel-head">
            <h2 class="panel-title">六道風控閘門</h2>
            <span class="panel-hint">點選點亮光束</span>
          </div>
          <div class="gates-grid">
            <button
              v-for="(g, idx) in selectedGates"
              :key="g.id"
              type="button"
              class="gate-card"
              :class="{ locked: lockedGateIdx === idx, fail: !g.passed }"
              :data-testid="`gate-card-${idx}`"
              @click="toggleGateLock(idx)"
            >
              <div class="gate-top">
                <span class="gate-code">{{ g.code }}</span>
                <span class="gate-st" :class="g.passed ? 'ok' : 'bad'">{{ g.status }}</span>
              </div>
              <div class="gate-name">{{ g.name }}</div>
              <div class="gate-metric">{{ g.metric }}</div>
            </button>
          </div>
        </section>

        <!-- 本金 / 單筆風險% 滑桿與 2×ATR 停損張數試算 -->
        <section class="hud-panel sizing-panel" data-testid="hud-sizing-panel">
          <div class="panel-head">
            <h2 class="panel-title">2×ATR 風控部位試算</h2>
            <span class="panel-badge">{{ selectedStock?.symbol || '--' }}</span>
          </div>
          <div class="sizing-sliders">
            <label class="sz-row">
              <span>總資金：<strong>{{ (capitalWan).toLocaleString('en-US') }} 萬</strong></span>
              <input v-model.number="capitalWan" type="range" min="10" max="1000" step="10" data-testid="hud-capital-slider" />
            </label>
            <label class="sz-row">
              <span>單筆風險上限：<strong>{{ riskPct.toFixed(1) }}%</strong>（{{ fmtMoney(riskBudgetNtd) }}）</span>
              <input v-model.number="riskPct" type="range" min="0.5" max="3.0" step="0.1" data-testid="hud-risk-slider" />
            </label>
          </div>
          <div class="sizing-results" v-if="selectedStock">
            <div class="sz-stat">
              <span class="sz-lbl">2×ATR 停損價</span>
              <strong class="sz-val warn" data-testid="hud-stop-price">{{ fmtPrice(selectedStock.stop_2atr_price) }}</strong>
              <small>-{{ selectedStock.stop_2atr_dist_pct }}%（ATR {{ selectedStock.atr_14 }}）</small>
            </div>
            <div class="sz-stat">
              <span class="sz-lbl">最大可買張數</span>
              <strong class="sz-val cyan" data-testid="hud-max-lots">{{ maxBuyLots }} 張</strong>
              <small>零股 {{ maxOddShares }} 股 · 總市值 {{ fmtMoney(positionValueNtd) }}</small>
            </div>
          </div>
        </section>
      </aside>

      <!-- 中欄：即時星爆核心 ＋ 7 維量化儀表 ＋ 分時量價與轉折圖 -->
      <main class="hud-col center-col">
        <HudStarburstCanvas
          :selected-stock="selectedStock"
          :gates="selectedGates"
          :locked-gate-idx="lockedGateIdx"
          :pulse-trigger="pulseCounter"
        />

        <!-- 7 維即時量化遙測條 -->
        <section class="telemetry-strip" v-if="selectedStock" data-testid="hud-telemetry-strip">
          <div class="tel-cell">
            <span class="tel-lbl">5秒 Δ量</span>
            <strong class="tel-val">{{ selectedStock.delta_vol }} 張</strong>
          </div>
          <div class="tel-cell">
            <span class="tel-lbl">爆量倍數</span>
            <strong class="tel-val" :class="selectedStock.vol_surge_ratio >= 1.8 ? 'up' : ''">
              {{ selectedStock.vol_surge_ratio }}×
            </strong>
          </div>
          <div class="tel-cell">
            <span class="tel-lbl">預估量比</span>
            <strong class="tel-val">{{ selectedStock.est_vol_ratio }}×</strong>
          </div>
          <div class="tel-cell">
            <span class="tel-lbl">VWAP 偏離</span>
            <strong class="tel-val" :class="chgClass(selectedStock.vwap_dev_pct)">
              {{ fmtSignedPct(selectedStock.vwap_dev_pct) }}
            </strong>
          </div>
          <div class="tel-cell">
            <span class="tel-lbl">3盤斜率</span>
            <strong class="tel-val" :class="chgClass(selectedStock.price_velocity_pct)">
              {{ fmtSignedPct(selectedStock.price_velocity_pct) }}
            </strong>
          </div>
          <div class="tel-cell">
            <span class="tel-lbl">五檔失衡</span>
            <strong class="tel-val" :class="chgClass(selectedStock.orderbook_imbalance)">
              {{ Number(selectedStock.orderbook_imbalance) >= 0 ? '+' : '' }}{{ selectedStock.orderbook_imbalance }}
            </strong>
          </div>
          <div class="tel-cell">
            <span class="tel-lbl">月線乖離</span>
            <strong class="tel-val" :class="chgClass(selectedStock.ma20_bias_pct)">
              {{ fmtSignedPct(selectedStock.ma20_bias_pct) }}
            </strong>
          </div>
        </section>

        <HudIntradayChart :stock="selectedStock" />
      </main>

      <!-- 右欄：觀察名單轉折特徵庫＆當沖預先告警面板 -->
      <aside class="hud-col right-col">
        <HudTurningPointPanel
          :selected-stock="selectedStock"
          :threshold="threshold"
          :records="turningRecords"
          :profile="turningProfile"
          :saving="savingTurn"
          :feedback-msg="turnFeedback"
          @record-turn="onRecordTurn"
          @delete-record="onDeleteTurn"
        />
      </aside>
    </div>

    <!-- 底部三欄即時專員診斷 -->
    <section class="specialists-strip" v-if="selectedStock" data-testid="hud-specialists-strip">
      <article class="spec-card">
        <div class="spec-head">
          <span class="spec-dot cyan"></span>
          <h3>個股分析師 · {{ selectedStock.symbol }} {{ selectedStock.name }}</h3>
          <span class="spec-tag">ANALYST</span>
        </div>
        <p class="spec-body">{{ analystSummary }}</p>
      </article>

      <article class="spec-card">
        <div class="spec-head">
          <span class="spec-dot amber"></span>
          <h3>風控紀律官 · {{ selectedStock.verdict }}</h3>
          <span class="spec-tag">RISK GUARD</span>
        </div>
        <p class="spec-body">{{ riskOfficerSummary }}</p>
      </article>

      <article class="spec-card">
        <div class="spec-head">
          <span class="spec-dot rose"></span>
          <h3>當沖轉折雷達 · {{ selectedStock.pre_alert || '監控中' }}</h3>
          <span class="spec-tag">RADAR</span>
        </div>
        <p class="spec-body">{{ turningRadarSummary }}</p>
      </article>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useStockStore } from '../stores/stock.js'
import { loadWatchlist } from '../lib/watchlist.js'
import HudStarburstCanvas from '../components/hud/HudStarburstCanvas.vue'
import HudIntradayChart from '../components/hud/HudIntradayChart.vue'
import HudTurningPointPanel from '../components/hud/HudTurningPointPanel.vue'

const API_BASE = import.meta.env.VITE_API_BASE ?? ''
const stockStore = useStockStore()

const FILTERS = [
  { id: 'ALL', label: '觀察名單' },
  { id: 'ALERT', label: '預警中' },
  { id: 'BUY', label: 'BUY' },
  { id: 'BLOCKED', label: 'BLOCKED' },
]

const customSymbols = ref([])
const tickerInput = ref('')
const activeFilter = ref('ALL')
const simulate = ref(false)
const threshold = ref(75)
const soundEnabled = ref(false)

const capitalWan = ref(Number(localStorage.getItem('finlab_hud_capital_wan') || 100))
const riskPct = ref(Number(localStorage.getItem('finlab_hud_risk_pct') || 1.5))

const snapshot = ref(null)
const selectedSymbol = ref('')
const lockedGateIdx = ref(null)
const pulseCounter = ref(0)

const turningRecords = ref([])
const turningProfile = ref(null)
const savingTurn = ref(false)
const turnFeedback = ref('')

let pollTimer = null
let lastAlertKey = ''

function syncInitialSymbols() {
  const wl = loadWatchlist().filter((s) => /^[0-9A-Z]{4,6}$/.test(s))
  const cur = String(stockStore.symbol || '').trim().toUpperCase()
  const base = [...wl]
  if (cur && /^[0-9]{4,6}$/.test(cur) && !base.includes(cur)) {
    base.unshift(cur)
  }
  customSymbols.value = base
}

const stocks = computed(() => snapshot.value?.stocks || [])
const alerts = computed(() => snapshot.value?.alerts || [])

const filteredStocks = computed(() => {
  const list = stocks.value
  if (activeFilter.value === 'ALERT') return list.filter((s) => Boolean(s.pre_alert))
  if (activeFilter.value === 'BUY') return list.filter((s) => s.verdict === 'BUY')
  if (activeFilter.value === 'BLOCKED') return list.filter((s) => s.verdict === 'BLOCKED')
  return list
})

function filterCount(id) {
  if (id === 'ALL') return stocks.value.length
  if (id === 'ALERT') return stocks.value.filter((s) => Boolean(s.pre_alert)).length
  if (id === 'BUY') return stocks.value.filter((s) => s.verdict === 'BUY').length
  if (id === 'BLOCKED') return stocks.value.filter((s) => s.verdict === 'BLOCKED').length
  return 0
}

const selectedStock = computed(() => {
  if (!stocks.value.length) return null
  return stocks.value.find((s) => s.symbol === selectedSymbol.value) || stocks.value[0]
})

const selectedGates = computed(() => selectedStock.value?.gates || [])

const statusLabel = computed(() => {
  const st = snapshot.value?.market_status || 'CLOSED_DB'
  if (st === 'LIVE_MIS') return '🟢 盤中即時 MIS (5s)'
  if (st === 'LIVE_CNYES') return '🟡 盤中備援 CNYES (5s)'
  if (st === 'SIMULATED') return '🧪 盤中模擬演練 (即時跳價)'
  return '⚪ 盤後讀庫模式'
})

const statusClass = computed(() => {
  const st = snapshot.value?.market_status || 'CLOSED_DB'
  if (st === 'LIVE_MIS') return 'st-live'
  if (st === 'LIVE_CNYES') return 'st-cnyes'
  if (st === 'SIMULATED') return 'st-sim'
  return 'st-closed'
})

// 2×ATR 停損張數試算
const riskBudgetNtd = computed(() => capitalWan.value * 10000 * (riskPct.value / 100))
const maxBuyShares = computed(() => {
  const st = selectedStock.value
  if (!st || !st.price || !st.atr_14) return 0
  const stopDistPerShare = Math.max(0.01, Number(st.atr_14) * 2)
  const byRisk = Math.floor(riskBudgetNtd.value / stopDistPerShare)
  const byCapital = Math.floor((capitalWan.value * 10000) / Number(st.price))
  return Math.max(0, Math.min(byRisk, byCapital))
})
const maxBuyLots = computed(() => Math.floor(maxBuyShares.value / 1000))
const maxOddShares = computed(() => maxBuyShares.value % 1000)
const positionValueNtd = computed(() => {
  const px = Number(selectedStock.value?.price || 0)
  return Math.round(maxBuyShares.value * px)
})

const analystSummary = computed(() => {
  const s = selectedStock.value
  if (!s) return ''
  return `${s.symbol} 現價 ${s.price}（${fmtSignedPct(s.change_pct)}），VWAP 偏離 ${fmtSignedPct(s.vwap_dev_pct)}、月線乖離 ${fmtSignedPct(s.ma20_bias_pct)}；預估量比 ${s.est_vol_ratio}×，綜合評分 ${s.score}/100。`
})

const riskOfficerSummary = computed(() => {
  const s = selectedStock.value
  if (!s) return ''
  return `依本金 ${capitalWan.value} 萬、單筆風險 ${riskPct.value.toFixed(1)}%（上限 ${fmtMoney(riskBudgetNtd.value)}），2×ATR 停損 ${s.stop_2atr_price}（-${s.stop_2atr_dist_pct}%），建議上限 ${maxBuyLots.value} 張；判定 ${s.verdict}。`
})

const turningRadarSummary = computed(() => {
  const s = selectedStock.value
  if (!s) return ''
  const reasons = (s.active_reasons?.length ? s.active_reasons : s.up_reasons || []).join(' · ')
  return `向上相似度 ${s.up_turn_similarity}% ／ 向下相似度 ${s.down_turn_similarity}%（門檻 ${threshold.value}%）。${s.pre_alert_label || '尚未達觸發門檻'}；關鍵特徵：${reasons}。`
})

function chgClass(v) {
  const n = Number(v || 0)
  if (n > 0) return 'up'
  if (n < 0) return 'down'
  return 'flat'
}
function fmtPrice(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '--'
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })
}
function fmtSignedPct(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '--'
  const n = Number(v)
  return `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`
}
function fmtMoney(v) {
  return `${Math.round(Number(v || 0)).toLocaleString('en-US')} 元`
}

function playAlertChime(isUp) {
  if (!soundEnabled.value) return
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = isUp ? 784 : 440
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.36)
  } catch { /* ignore audio policy */ }
}

function toggleSound() {
  soundEnabled.value = !soundEnabled.value
  if (soundEnabled.value) playAlertChime(true)
}

function toggleSimulate() {
  simulate.value = !simulate.value
  pulseCounter.value++
  fetchRealtime(true)
}

function toggleGateLock(idx) {
  lockedGateIdx.value = lockedGateIdx.value === idx ? null : idx
  pulseCounter.value++
}

function selectSymbol(sym) {
  if (selectedSymbol.value !== sym) {
    selectedSymbol.value = sym
    pulseCounter.value++
    const found = stocks.value.find((s) => s.symbol === sym)
    if (found) stockStore.setStock(found.symbol, found.name || '')
    fetchTurningDetails(sym)
  }
}

async function addCustomSymbol() {
  const raw = tickerInput.value.trim().toUpperCase().replace(/\.(TW|TWO)$/i, '')
  if (!/^[0-9A-Z]{4,6}$/.test(raw)) return
  if (!customSymbols.value.includes(raw)) {
    customSymbols.value = [raw, ...customSymbols.value]
  }
  tickerInput.value = ''
  selectedSymbol.value = raw
  pulseCounter.value++
  await fetchRealtime(true)
  await fetchTurningDetails(raw)
}

async function fetchRealtime(triggerPulse = false) {
  try {
    const params = new URLSearchParams()
    if (customSymbols.value.length) params.set('symbols', customSymbols.value.join(','))
    if (simulate.value) params.set('simulate', '1')
    params.set('threshold', String(threshold.value))
    const resp = await fetch(`${API_BASE}/api/hud/realtime?${params.toString()}`)
    const payload = await resp.json().catch(() => ({}))
    if (!resp.ok || !payload?.data) return
    snapshot.value = payload.data
    const list = payload.data.stocks || []
    if (list.length && (!selectedSymbol.value || !list.some((s) => s.symbol === selectedSymbol.value))) {
      selectedSymbol.value = list[0].symbol
    }
    const topAlert = (payload.data.alerts || [])[0]
    if (topAlert) {
      const aKey = `${topAlert.symbol}:${topAlert.pre_alert}`
      if (aKey !== lastAlertKey) {
        lastAlertKey = aKey
        pulseCounter.value++
        playAlertChime(topAlert.pre_alert === 'UP_PRE_ALERT')
      }
    }
    if (triggerPulse || list.some((s) => Number(s.vol_surge_ratio) >= 2.0)) {
      pulseCounter.value++
    }
  } catch (err) {
    console.warn('hud realtime fetch failed:', err)
  }
}

async function fetchTurningDetails(sym) {
  const target = sym || selectedSymbol.value
  if (!target) return
  try {
    const [rList, rProf] = await Promise.all([
      fetch(`${API_BASE}/api/hud/turning-points?symbol=${encodeURIComponent(target)}&limit=20`),
      fetch(`${API_BASE}/api/hud/turning-points/profile?symbol=${encodeURIComponent(target)}`),
    ])
    const pList = await rList.json().catch(() => ({}))
    const pProf = await rProf.json().catch(() => ({}))
    if (rList.ok && pList?.data?.items) turningRecords.value = pList.data.items
    if (rProf.ok && pProf?.data) turningProfile.value = pProf.data
  } catch { /* ignore */ }
}

async function onRecordTurn({ direction, note }) {
  const st = selectedStock.value
  if (!st || savingTurn.value) return
  savingTurn.value = true
  turnFeedback.value = ''
  try {
    const resp = await fetch(`${API_BASE}/api/hud/turning-points`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbol: st.symbol,
        direction,
        price: st.price,
        source: 'manual',
        note,
        features: st.features || {},
      }),
    })
    const payload = await resp.json().catch(() => ({}))
    if (!resp.ok || !payload?.data) {
      turnFeedback.value = payload?.detail || '寫入失敗'
      return
    }
    turnFeedback.value = `已記錄 ${st.symbol} ${direction === 'UP_TURN' ? '▲ 向上轉折' : '▼ 向下轉折'} @ ${st.price}`
    pulseCounter.value++
    await Promise.all([fetchTurningDetails(st.symbol), fetchRealtime(false)])
  } finally {
    savingTurn.value = false
  }
}

async function onDeleteTurn(recordId) {
  if (!recordId) return
  try {
    const resp = await fetch(`${API_BASE}/api/hud/turning-points/${encodeURIComponent(recordId)}`, {
      method: 'DELETE',
    })
    if (resp.ok) {
      turningRecords.value = turningRecords.value.filter((r) => r.id !== recordId)
      turnFeedback.value = '已刪除該筆轉折紀錄'
      await Promise.all([fetchTurningDetails(selectedSymbol.value), fetchRealtime(false)])
    }
  } catch { /* ignore */ }
}

watch(capitalWan, (v) => localStorage.setItem('finlab_hud_capital_wan', String(v)))
watch(riskPct, (v) => localStorage.setItem('finlab_hud_risk_pct', String(v)))

onMounted(async () => {
  syncInitialSymbols()
  await fetchRealtime(true)
  await fetchTurningDetails(selectedSymbol.value)
  pollTimer = setInterval(() => {
    fetchRealtime(false)
  }, 5000)
})

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
})
</script>

<style scoped>
.ai-hud-warroom {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: 16px;
  background: radial-gradient(circle at 20% 0%, #0d1b36 0%, #060b16 65%);
  border: 1px solid rgba(56, 189, 248, 0.28);
  color: #f1f5f9;
  font-size: 15px;
  line-height: 1.5;
  overflow-x: hidden;
}

.hud-topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(11, 19, 36, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.24);
}

.top-status-group, .top-controls-group {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 14.5px;
  font-weight: 700;
}
.status-pill.st-live { background: rgba(16, 185, 129, 0.2); border: 1px solid #34d399; color: #a7f3d0; }
.status-pill.st-cnyes { background: rgba(245, 158, 11, 0.2); border: 1px solid #fbbf24; color: #fde68a; }
.status-pill.st-sim { background: rgba(139, 92, 246, 0.24); border: 1px solid #a78bfa; color: #ddd6fe; }
.status-pill.st-closed { background: rgba(71, 85, 105, 0.35); border: 1px solid #94a3b8; color: #e2e8f0; }

.clock-pill {
  font-family: var(--font-mono);
  font-size: 14.5px;
  color: #cbd5e1;
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.85);
}

.sim-toggle-btn, .sim-step-btn, .hud-btn-sm, .sound-btn, .filter-pill {
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  font-size: 14.5px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.sim-toggle-btn.active {
  background: rgba(139, 92, 246, 0.28);
  border-color: #a78bfa;
  color: #ede9fe;
}
.sim-step-btn {
  border-color: #38bdf8;
  color: #bae6fd;
}
.hud-btn-sm {
  background: rgba(34, 211, 238, 0.18);
  border-color: #22d3ee;
  color: #cffafe;
}
.sound-btn.active {
  border-color: #fbbf24;
  color: #fef3c7;
}

.symbol-add-box {
  display: inline-flex;
  gap: 6px;
}
.hud-input {
  width: 150px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: #060b16;
  color: #f8fafc;
  font-size: 14.5px;
}

.filter-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.filter-pill.active {
  background: rgba(34, 211, 238, 0.2);
  border-color: #22d3ee;
  color: #cffafe;
}
.pill-cnt {
  margin-left: 4px;
  font-family: var(--font-mono);
  font-size: 13.5px;
  color: #38bdf8;
}

.th-slider-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14.5px;
  color: #cbd5e1;
}
.th-slider-wrap input { width: 88px; accent-color: #fbbf24; }

.alert-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(244, 63, 94, 0.12);
  border: 1px solid rgba(244, 63, 94, 0.45);
}
.alert-strip-title {
  font-weight: 800;
  font-size: 15px;
  color: #fecdd3;
}
.alert-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 14.5px;
  cursor: pointer;
}
.alert-chip.is-up { background: rgba(244, 63, 94, 0.25); border-color: #fb7185; color: #ffe4e6; }
.alert-chip.is-down { background: rgba(16, 185, 129, 0.25); border-color: #34d399; color: #d1fae5; }

/* 16:9 三欄主網格 */
.warroom-grid {
  display: grid;
  grid-template-columns: minmax(300px, 1.05fr) minmax(420px, 1.45fr) minmax(320px, 1.05fr);
  gap: 12px;
  align-items: start;
}

.hud-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.hud-panel {
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(11, 19, 36, 0.94);
  border: 1px solid rgba(56, 189, 248, 0.24);
}

.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.panel-title {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: #f8fafc;
}
.panel-badge, .panel-hint {
  font-size: 14px;
  color: #94a3b8;
  font-weight: 600;
}

.tape-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 295px;
  overflow-y: auto;
}
.tape-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
  text-align: left;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 23, 42, 0.78);
  color: #f1f5f9;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.tape-row:hover { border-color: rgba(56, 189, 248, 0.5); }
.tape-row.selected {
  border-color: #22d3ee;
  background: rgba(14, 116, 144, 0.24);
  box-shadow: inset 3px 0 0 #22d3ee;
}

.tape-main, .tape-sub {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.tape-sym-col { display: flex; align-items: baseline; gap: 7px; }
.tape-code { font-family: var(--font-mono); font-weight: 700; font-size: 15.5px; color: #38bdf8; }
.tape-name { font-size: 15px; font-weight: 700; color: #f8fafc; }
.tape-price-col { display: flex; align-items: baseline; gap: 8px; font-family: var(--font-mono); }
.tape-price { font-size: 16px; }
.tape-chg { font-size: 14.5px; font-weight: 700; }

.up { color: #fb7185; }
.down { color: #34d399; }
.flat { color: #e2e8f0; }

.tape-sub { font-size: 14px; color: #cbd5e1; }
.tape-surge {
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(244, 63, 94, 0.24);
  color: #fecdd3;
  font-weight: 700;
}
.tape-alert-tag {
  padding: 1px 7px;
  border-radius: 6px;
  font-weight: 800;
}
.tape-alert-tag.up { background: rgba(244, 63, 94, 0.3); color: #ffe4e6; }
.tape-alert-tag.down { background: rgba(16, 185, 129, 0.3); color: #d1fae5; }
.tape-verdict { font-family: var(--font-mono); font-weight: 700; }
.v-buy { color: #fb7185; }
.v-watch { color: #38bdf8; }
.v-blocked { color: #fbbf24; }

.gates-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.gate-card {
  text-align: left;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.22);
  background: rgba(15, 23, 42, 0.8);
  color: #f1f5f9;
  cursor: pointer;
}
.gate-card.locked {
  border-color: #22d3ee;
  background: rgba(34, 211, 238, 0.16);
}
.gate-card.fail {
  border-color: rgba(245, 158, 11, 0.55);
}
.gate-top {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 13.5px;
}
.gate-code { color: #94a3b8; }
.gate-st.ok { color: #34d399; font-weight: 700; }
.gate-st.bad { color: #fbbf24; font-weight: 700; }
.gate-name { font-size: 14.5px; font-weight: 700; margin-top: 2px; color: #f8fafc; }
.gate-metric { font-size: 14px; color: #cbd5e1; margin-top: 2px; }

.sizing-sliders {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sz-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14.5px;
  color: #e2e8f0;
}
.sz-row input { width: 100%; accent-color: #22d3ee; }

.sizing-results {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 10px;
}
.sz-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.22);
}
.sz-lbl { font-size: 14px; color: #94a3b8; }
.sz-val { font-family: var(--font-mono); font-size: 20px; font-weight: 800; }
.sz-val.warn { color: #fbbf24; }
.sz-val.cyan { color: #22d3ee; }
.sz-stat small { font-size: 13.5px; color: #cbd5e1; }

.telemetry-strip {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 8px;
}
.tel-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 8px;
  border-radius: 10px;
  background: rgba(11, 19, 36, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.22);
  text-align: center;
}
.tel-lbl { font-size: 13.5px; color: #94a3b8; }
.tel-val { font-family: var(--font-mono); font-size: 15.5px; font-weight: 800; color: #f8fafc; }

.specialists-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.spec-card {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(11, 19, 36, 0.92);
  border: 1px solid rgba(56, 189, 248, 0.22);
}
.spec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.spec-head h3 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  color: #f8fafc;
}
.spec-tag {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 13px;
  color: #94a3b8;
}
.spec-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: 0 0 auto;
}
.spec-dot.cyan { background: #22d3ee; box-shadow: 0 0 8px #22d3ee; }
.spec-dot.amber { background: #fbbf24; box-shadow: 0 0 8px #fbbf24; }
.spec-dot.rose { background: #fb7185; box-shadow: 0 0 8px #fb7185; }
.spec-body {
  margin: 0;
  font-size: 14.5px;
  color: #cbd5e1;
  line-height: 1.55;
}

@media (max-width: 1240px) {
  .warroom-grid {
    grid-template-columns: 1fr;
  }
  .telemetry-strip {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .specialists-strip {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .ai-hud-warroom { padding: 10px; }
  .telemetry-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .sizing-results {
    grid-template-columns: 1fr;
  }
  .gates-grid {
    grid-template-columns: 1fr;
  }
}
</style>
