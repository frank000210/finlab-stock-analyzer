<template>
  <div class="ignition-desk" data-testid="ignition-desk-page">
    <!-- 頂部大盤狀態與全域操作列 -->
    <header class="top-bar card">
      <div class="top-left">
        <router-link to="/" class="hub-back-link" data-testid="desk-to-market-hub">🌐 大盤一頁通</router-link>
        <div class="idx-item" data-testid="idx-taiex">
          <span class="idx-lbl">加權</span>
          <strong class="idx-val">{{ fmtIdx(market?.taiex?.close) }}</strong>
          <span v-if="market?.taiex?.change_pct != null" :class="market.taiex.change_pct >= 0 ? 'up-txt' : 'down-txt'">
            {{ fmtSigned(market.taiex.change_pct) }}%
          </span>
        </div>
        <div class="idx-item" data-testid="idx-tpex">
          <span class="idx-lbl">櫃買</span>
          <strong class="idx-val">{{ fmtIdx(market?.tpex?.close) }}</strong>
          <span v-if="market?.tpex?.change_pct != null" :class="market.tpex.change_pct >= 0 ? 'up-txt' : 'down-txt'">
            {{ fmtSigned(market.tpex.change_pct) }}%
          </span>
        </div>
        <button
          v-if="market?.badge"
          type="button"
          class="regime-pill"
          :class="'tone-' + (market.tone || 'neutral')"
          data-testid="regime-pill"
          :title="`點擊套用大盤建議單筆風險 ${market.suggested_risk_pct}%`"
          @click="applySuggestedRisk"
        >
          ● {{ market.badge }}
        </button>
      </div>

      <div class="top-right">
        <div class="search-wrap">
          <input
            v-model="searchQ"
            type="text"
            class="inp search-inp"
            data-testid="desk-search-input"
            placeholder="🔍 搜尋代碼 / 名稱 (Enter)"
            @input="onSearchInput"
            @keydown.enter.prevent="onSearchEnter"
            @focus="searchOpen = true"
            @blur="onSearchBlur"
          />
          <ul v-if="searchOpen && searchHits.length" class="search-menu">
            <li v-for="h in searchHits" :key="h.symbol" @mousedown.prevent="pickSearchSymbol(h.symbol, h.name_zh)">
              <strong>{{ h.symbol }}</strong>
              <span>{{ h.name_zh }}</span>
            </li>
          </ul>
        </div>
        <span class="asof-lbl" v-if="asOf">資料日 {{ asOf }}</span>
        <button
          type="button"
          class="btn btn-primary"
          data-testid="scan-refresh-btn"
          :disabled="scanLoading"
          @click="loadScan(true)"
        >
          {{ scanLoading ? '掃描中…' : '↻ 更新掃描' }}
        </button>
        <div class="settings-anchor">
          <button
            type="button"
            class="btn"
            data-testid="desk-settings-btn"
            @click="showSettings = !showSettings"
          >
            ⚙ 設定
          </button>
          <div v-if="showSettings" class="settings-popover card" data-testid="desk-settings-popover">
            <div class="set-head">
              <strong>四關與箱型門檻</strong>
              <button type="button" class="link-btn" @click="resetCfg">重設預設</button>
            </div>
            <label class="set-row">
              <span>最低高點回檔 (%)</span>
              <input v-model.number="cfg.min_drawdown_pct" type="number" min="0" max="90" step="1" class="inp xs-inp" />
            </label>
            <label class="set-row">
              <span>30日最大箱幅 (%)</span>
              <input v-model.number="cfg.max_box_amp_pct" type="number" min="5" max="80" step="1" class="inp xs-inp" />
            </label>
            <label class="set-row">
              <span>停損支撐緩衝 (%)</span>
              <input v-model.number="cfg.stop_buffer_pct" type="number" min="0" max="15" step="0.5" class="inp xs-inp" />
            </label>
            <label class="set-row">
              <span>安全買進停損上限 (%)</span>
              <input v-model.number="cfg.max_safe_stop_pct" type="number" min="2" max="30" step="1" class="inp xs-inp" />
            </label>
            <label class="set-row">
              <span>20日法人最少買超天</span>
              <input v-model.number="cfg.min_inst_buy_days" type="number" min="1" max="20" step="1" class="inp xs-inp" />
            </label>
            <div class="set-actions">
              <button type="button" class="btn btn-primary xs" @click="applySettings">套用並重掃</button>
              <button type="button" class="btn xs" @click="showSettings = false">關閉</button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <p v-if="errorMsg" class="err-banner">{{ errorMsg }}</p>

    <!-- 三欄主工作區 -->
    <div class="desk-grid">
      <!-- 左欄：四分頁掃描名單 ＋ 篩選漏斗 -->
      <aside class="left-col card" data-testid="desk-left-panel">
        <div class="left-tabs" role="tablist">
          <button
            v-for="tb in tabs"
            :key="tb.id"
            type="button"
            class="ltab"
            :class="{ active: activeTab === tb.id }"
            :data-testid="`tab-${tb.id}`"
            @click="activeTab = tb.id"
          >
            {{ tb.label }} ({{ tb.count }})
          </button>
        </div>

        <div class="sort-bar">
          <label class="sort-lbl">
            排序：
            <select v-model="sortBy" class="sort-sel" aria-label="清單排序">
              <option value="gates">四關符合數 高 → 低</option>
              <option value="box">箱幅由窄到寬</option>
              <option value="drawdown">回檔由深到淺</option>
              <option value="vol">均量由高到低</option>
            </select>
          </label>
          <button
            type="button"
            class="only4-btn"
            :class="{ active: onlyFourOfFour }"
            data-testid="filter-four-btn"
            @click="onlyFourOfFour = !onlyFourOfFour"
          >
            4/4 滿分點火
          </button>
        </div>

        <div class="stock-list" data-testid="desk-stock-list">
          <div v-if="scanLoading && !items.length" class="list-empty">載入掃描結果中…</div>
          <div v-else-if="!displayedItems.length" class="list-empty">
            此分頁目前無符合標的。
            <span v-if="activeTab === 'watch' && onlyFourOfFour">（可先關閉「4/4 滿分點火」篩選）</span>
          </div>
          <button
            v-for="item in displayedItems"
            :key="item.symbol"
            type="button"
            class="stock-card"
            :class="{ selected: item.symbol === activeSymbol }"
            :data-testid="`stock-card-${item.symbol}`"
            @click="selectSymbol(item.symbol)"
          >
            <div class="sc-top">
              <span class="sc-title">
                <i class="tier-dot" :class="'tier-' + item.ai_tier"></i>
                <strong>{{ item.symbol }}</strong>
                <span class="sc-name">{{ item.name }}</span>
              </span>
              <span class="sc-score" :class="item.gates_passed >= 4 ? 'full' : (item.gates_passed >= 3 ? 'good' : '')">
                {{ item.gates_passed }}/4
              </span>
            </div>
            <div class="sc-mid">
              <span class="sc-price" :class="item.change_pct >= 0 ? 'up-txt' : 'down-txt'">
                {{ fmt(item.close) }}
                <span class="chg-pill" :class="item.change_pct >= 0 ? 'up-pill' : 'down-pill'">
                  {{ item.change_pct >= 0 ? '▲' : '▼' }}{{ Math.abs(item.change_pct).toFixed(2) }}%
                </span>
              </span>
              <span class="sc-date">{{ item.as_of }}</span>
            </div>
            <div class="sc-foot">
              <span>回檔 {{ item.drawdown_pct }}%</span>
              <span>箱幅 {{ item.box_amp_pct }}%</span>
              <span>均量 {{ item.avg_vol_lots }}張</span>
            </div>
          </button>
        </div>

        <footer class="left-foot">
          <div class="funnel-row" v-if="funnel" data-testid="desk-funnel">
            活躍 {{ funnel.active }} ▸ 跌幅 {{ funnel.drawdown }} ▸ 箱型 {{ funnel.box }} ▸ 均線 {{ funnel.ssl }} ▸ 籌碼 {{ funnel.chip }} ▸ 點火 {{ funnel.ignited }}
          </div>
          <div class="legend-row">
            <span>
              AI 評級
              <i>●</i> 低
              <i class="d-mid">●</i> 中
              <i class="d-high">●</i> 高
              <i class="d-none">○</i> 未測
            </span>
            <strong>{{ displayedItems.length }} 檔</strong>
          </div>
        </footer>
      </aside>

      <!-- 中欄：個股關鍵價位摘要 ＋ 雙同步 Lightweight Charts -->
      <section class="center-col" data-testid="desk-center-panel">
        <div class="detail-head card" v-if="activeDetail">
          <div class="dh-top">
            <div class="dh-price-box">
              <div class="dh-meta-row">
                <span class="dh-sym-title">{{ activeDetail.symbol }} {{ activeDetail.name }}</span>
                <span class="dh-cap">最新收盤價</span>
                <span class="date-pill">{{ activeDetail.as_of }} 收盤</span>
                <button
                  type="button"
                  class="watch-toggle-btn"
                  :class="{ on: isInWatchlist(activeDetail.symbol) }"
                  data-testid="toggle-watchlist-btn"
                  @click="toggleWatchlist(activeDetail.symbol)"
                >
                  {{ isInWatchlist(activeDetail.symbol) ? '★ 已在自選' : '☆ 加入自選' }}
                </button>
                <router-link :to="`/stocks/${activeDetail.symbol}`" class="detail-ext-link">個股分析 ↗</router-link>
              </div>
              <div class="dh-price-row">
                <strong class="big-price" :class="activeDetail.change >= 0 ? 'up-txt' : 'down-txt'">
                  {{ fmt(activeDetail.close) }}
                </strong>
                <span class="big-chg-pill" :class="activeDetail.change >= 0 ? 'up-pill' : 'down-pill'">
                  {{ activeDetail.change >= 0 ? '▲' : '▼' }} {{ fmt(Math.abs(activeDetail.change)) }}
                  ({{ fmtSigned(activeDetail.change_pct) }}%)
                </span>
              </div>
            </div>

            <div class="box-range-card">
              <div class="brc-title">箱型支撐 / 壓力區間 (30日)</div>
              <div class="brc-val">
                支撐 {{ fmt(activeDetail.box_support) }} ~ 壓力 {{ fmt(activeDetail.box_resistance) }}
                (振幅 {{ activeDetail.box_amp_pct }}%)
              </div>
            </div>
          </div>

          <div class="dh-metrics">
            <span>EMA200: <strong class="ema-hl">{{ fmt(activeDetail.ema200) }} ({{ fmtSigned(activeDetail.ema200_gap_pct) }}%)</strong></span>
            <span>停損參考: <strong class="stop-hl">{{ fmt(activeDetail.stop_price) }} ({{ activeDetail.stop_dist_pct }}%)</strong></span>
            <span>距離回檔: <strong>{{ activeDetail.drawdown_pct }}%</strong></span>
            <span>
              SSL / QQE:
              <strong :class="activeDetail.ssl_state === 'bull' ? 'ssl-bull-txt' : 'ssl-bear-txt'">{{ activeDetail.ssl_label }}</strong>
              /
              <span class="muted">{{ activeDetail.qqe_label }} ({{ activeDetail.qqe_value }})</span>
            </span>
          </div>
        </div>

        <div class="detail-head card skeleton" v-else>
          <span>{{ detailLoading ? '載入個股 K 線與四關指標中…' : '請從左側清單選擇或搜尋一檔股票' }}</span>
        </div>

        <IgnitionChartsPanel
          v-if="activeDetail"
          v-model:period="chartPeriod"
          :symbol="activeDetail.symbol"
          :stock-name="activeDetail.name"
          :chart="activeDetail.chart"
          :stop-price="Number(calcStop) || 0"
          :safe-buy-cap="riskCalc.safeBuyCap"
          :target-price="riskCalc.targetPrice"
        />
      </section>

      <!-- 右欄：四關買進邏輯檢核 ＋ 部位風控計算機 -->
      <aside class="right-col" data-testid="desk-right-panel" v-if="activeDetail">
        <!-- 上卡：四關買進邏輯檢核 -->
        <section class="card gates-card" data-testid="gates-checklist-card">
          <div class="card-head-row">
            <h2>● 四關買進邏輯檢核</h2>
            <span class="stage-pill" :class="activeDetail.gates_passed >= 4 ? 'full' : ''">
              {{ activeDetail.gates_passed }} / 4 {{ activeDetail.stage_label }}
            </span>
          </div>

          <div class="gates-list">
            <div
              v-for="g in activeDetail.gates"
              :key="g.key"
              class="gate-item"
              :class="{ passed: g.passed }"
              :data-testid="`gate-${g.key}`"
            >
              <div class="gate-main">
                <span class="gate-ico" :class="{ ok: g.passed }">{{ g.passed ? '✓' : '−' }}</span>
                <div class="gate-copy">
                  <div class="gate-title">{{ g.title }}</div>
                  <div class="gate-detail">{{ g.detail }}</div>
                </div>
              </div>
              <span class="gate-badge" :class="{ ok: g.passed }">
                {{ g.passed ? '達標' : '未達標' }}
              </span>
            </div>
          </div>

          <div class="gates-foot">
            <span>參考：距離 EMA 200 空間</span>
            <strong class="ema-hl">距上方 EMA200 {{ fmtSigned(activeDetail.ema200_gap_pct) }}%</strong>
          </div>
        </section>

        <!-- 下卡：部位風控計算機 -->
        <section class="card calc-card" data-testid="risk-calc-card">
          <div class="card-head-row">
            <h2>● 部位風控計算機</h2>
            <span class="rr-pill" data-testid="calc-rr-pill">風報比 1 : {{ riskCalc.rrRatio }}</span>
          </div>

          <div v-if="riskCalc.isStopTooWide" class="wide-stop-warn" data-testid="wide-stop-banner">
            停損過寬 ({{ riskCalc.stopDistPct.toFixed(1) }}%) ｜ 安全買進上限：<strong>{{ fmt(riskCalc.safeBuyCap) }}</strong>
          </div>

          <div class="calc-top-inputs">
            <label class="calc-field">
              <span>總本金 (TWD)</span>
              <input
                v-model.number="capital"
                type="number"
                min="10000"
                step="10000"
                class="inp"
                data-testid="calc-capital-input"
                @change="persistCapital"
              />
            </label>
            <label class="calc-field">
              <span>單筆最大虧損 (%)</span>
              <input
                v-model.number="riskPct"
                type="number"
                min="0.2"
                max="20"
                step="0.2"
                class="inp"
                data-testid="calc-risk-input"
                @change="persistRiskPct"
              />
            </label>
          </div>

          <div class="calc-inner">
            <div class="calc-pair-row">
              <div>
                <div class="sub-lbl">參考進場 / 停損</div>
                <div class="entry-stop-inputs">
                  <input v-model.number="calcEntry" type="number" step="0.05" class="inp sm-num" data-testid="calc-entry-input" />
                  <span class="slash">/</span>
                  <input v-model.number="calcStop" type="number" step="0.05" class="inp sm-num stop-inp" data-testid="calc-stop-input" />
                </div>
              </div>
              <div class="text-right">
                <div class="sub-lbl">停損風險幅度</div>
                <div class="stop-dist-val down-txt" data-testid="calc-stop-dist">
                  {{ riskCalc.stopDistPct.toFixed(2) }}%
                </div>
              </div>
            </div>

            <div class="target-row">
              <span class="sub-lbl">
                目標停利價
                <em class="mode-tag">{{ targetModeLabel }}</em>
              </span>
              <div class="mode-btns">
                <button type="button" class="m-btn" :class="{ active: targetMode === 'ema200' }" @click="targetMode = 'ema200'">EMA200</button>
                <button type="button" class="m-btn" :class="{ active: targetMode === '2r' }" @click="targetMode = '2r'">2R</button>
                <button type="button" class="m-btn" :class="{ active: targetMode === '3r' }" @click="targetMode = '3r'">3R</button>
              </div>
            </div>

            <div class="target-summary">
              <strong class="up-txt">目標 {{ fmt(riskCalc.targetPrice) }} ({{ fmtSigned(riskCalc.targetPct) }}%)</strong>
              <strong class="rr-txt">風報比 1 : {{ riskCalc.rrRatio }}</strong>
            </div>

            <div class="calc-outputs">
              <div class="out-cell">
                <span class="out-lbl">建議買進股數 / 張數</span>
                <strong class="out-val primary" data-testid="calc-shares">
                  {{ fmtInt(riskCalc.shares) }} 股 ({{ riskCalc.lots.toFixed(2) }} 張)
                </strong>
              </div>
              <div class="out-cell">
                <span class="out-lbl">預計投入金額</span>
                <strong class="out-val" data-testid="calc-invested">
                  ${{ fmtInt(riskCalc.investedAmount) }} ({{ riskCalc.investedPct.toFixed(1) }}%)
                </strong>
              </div>
              <div class="out-cell">
                <span class="out-lbl">預估目標獲利</span>
                <strong class="out-val up-txt" data-testid="calc-profit">+${{ fmtInt(riskCalc.estProfit) }}</strong>
              </div>
              <div class="out-cell">
                <span class="out-lbl">預估停損金額</span>
                <strong class="out-val down-txt" data-testid="calc-loss">-${{ fmtInt(Math.abs(riskCalc.estLoss)) }}</strong>
              </div>
            </div>
          </div>

          <div class="calc-foot">
            <span>
              允許最大虧損 ${{ fmtInt(riskCalc.maxLossAmount) }} ｜ 整張 {{ riskCalc.wholeLots }} 張 + 零股 {{ riskCalc.oddShares }} 股
            </span>
            <button
              type="button"
              class="btn btn-primary xs"
              data-testid="save-journal-btn"
              :disabled="riskCalc.shares <= 0"
              @click="saveToJournal"
            >
              📝 寫入交易日誌
            </button>
          </div>
          <p v-if="journalSavedMsg" class="journal-msg" data-testid="journal-saved-msg">{{ journalSavedMsg }}</p>
        </section>
      </aside>
    </div>

    <!-- 全寬個股深度情資 4 分頁（視覺與大盤一頁通對齊） -->
    <StockExtrasTabs
      v-if="activeDetail"
      :symbol="activeDetail.symbol"
      :stock-name="activeDetail.name"
      :close-price="activeDetail.close"
      :entry-price="Number(calcEntry) || 0"
      :stop-price="Number(calcStop) || 0"
      :safe-buy-cap="riskCalc.safeBuyCap"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import IgnitionChartsPanel from '../components/IgnitionChartsPanel.vue'
import StockExtrasTabs from '../components/StockExtrasTabs.vue'
import { useStockStore } from '../stores/stock.js'
import { calcPositionRisk } from '../lib/ignitionMath.js'
import { loadWatchlist, addToWatchlist, removeFromWatchlist } from '../lib/watchlist.js'
import { loadJournal, saveJournal, localDateStr } from '../lib/tradeMath.js'

const API_BASE = import.meta.env.VITE_API_BASE ?? ''
const CFG_KEY = 'finlab_ignition_cfg_v1'
const ACCOUNT_KEY = 'portfolio_heat_account'
const RISK_KEY = 'finlab_ignition_risk_pct'

const DEFAULT_CFG = {
  min_drawdown_pct: 20,
  max_box_amp_pct: 25,
  stop_buffer_pct: 2,
  max_safe_stop_pct: 10,
  min_inst_buy_days: 8,
}

function loadCfg() {
  try {
    const raw = localStorage.getItem(CFG_KEY)
    if (raw) return { ...DEFAULT_CFG, ...JSON.parse(raw) }
  } catch {}
  return { ...DEFAULT_CFG }
}

const route = useRoute()
const stockStore = useStockStore()

const cfg = ref(loadCfg())
const showSettings = ref(false)
const scanLoading = ref(false)
const detailLoading = ref(false)
const errorMsg = ref('')

const market = ref(null)
const funnel = ref(null)
const items = ref([])
const asOf = ref('')

const activeTab = ref('watch')
const sortBy = ref('gates')
const onlyFourOfFour = ref(false)
const activeSymbol = ref('')
const activeDetail = ref(null)
const chartPeriod = ref('1d')

const watchlistSymbols = ref(loadWatchlist())
const journalTrades = ref(loadJournal())

const searchQ = ref('')
const searchHits = ref([])
const searchOpen = ref(false)
let searchTimer = null

const storedCapital = Number(localStorage.getItem(ACCOUNT_KEY))
const capital = ref(storedCapital > 0 ? storedCapital : 300000)
const storedRisk = Number(localStorage.getItem(RISK_KEY))
const riskPct = ref(storedRisk > 0 ? storedRisk : 2)
const calcEntry = ref(0)
const calcStop = ref(0)
const targetMode = ref('ema200')
const journalSavedMsg = ref('')

const holdingSymbolsSet = computed(() => new Set(
  journalTrades.value.filter(t => t.status === 'open').map(t => String(t.symbol || '').toUpperCase())
))
const watchlistSet = computed(() => new Set(watchlistSymbols.value))

const ignitedItems = computed(() => items.value.filter(i => i.gates_passed >= 4))
const watchlistItems = computed(() => items.value.filter(i => watchlistSet.value.has(i.symbol)))
const holdingItems = computed(() => items.value.filter(i => holdingSymbolsSet.value.has(i.symbol)))

const tabs = computed(() => [
  { id: 'ignited', label: '點火', count: ignitedItems.value.length },
  { id: 'watch', label: '觀察', count: items.value.length },
  { id: 'fav', label: '自選', count: watchlistItems.value.length },
  { id: 'holding', label: '持股', count: holdingItems.value.length },
])

const displayedItems = computed(() => {
  let pool = items.value
  if (activeTab.value === 'ignited') pool = ignitedItems.value
  else if (activeTab.value === 'fav') pool = watchlistItems.value
  else if (activeTab.value === 'holding') pool = holdingItems.value

  if (onlyFourOfFour.value) {
    pool = pool.filter(i => i.gates_passed >= 4)
  }

  return [...pool].sort((a, b) => {
    if (sortBy.value === 'box') return (a.box_amp_pct ?? 999) - (b.box_amp_pct ?? 999)
    if (sortBy.value === 'drawdown') return (b.drawdown_pct ?? 0) - (a.drawdown_pct ?? 0)
    if (sortBy.value === 'vol') return (b.avg_vol_lots ?? 0) - (a.avg_vol_lots ?? 0)
    if (b.gates_passed !== a.gates_passed) return b.gates_passed - a.gates_passed
    return (a.box_amp_pct ?? 999) - (b.box_amp_pct ?? 999)
  })
})

const riskCalc = computed(() => calcPositionRisk({
  capital: capital.value,
  riskPct: riskPct.value,
  entryPrice: calcEntry.value,
  stopPrice: calcStop.value,
  ema200: activeDetail.value?.ema200 || 0,
  targetMode: targetMode.value,
  maxSafeStopPct: cfg.value.max_safe_stop_pct,
}))

const targetModeLabel = computed(() => {
  if (targetMode.value === '2r') return '依 2R 盈虧比'
  if (targetMode.value === '3r') return '依 3R 盈虧比'
  return '依 EMA200'
})

function fmt(n) { return n == null || Number.isNaN(Number(n)) ? '—' : Number(n).toFixed(2) }
function fmtInt(n) { return n == null || Number.isNaN(Number(n)) ? '0' : Math.round(Number(n)).toLocaleString('en-US') }
function fmtIdx(n) {
  if (n == null || Number.isNaN(Number(n))) return '—'
  const num = Number(n)
  return num >= 1000 ? Math.round(num).toLocaleString('en-US') : num.toFixed(2)
}
function fmtSigned(n) {
  if (n == null || Number.isNaN(Number(n))) return '0'
  const num = Number(n)
  return `${num >= 0 ? '+' : ''}${num.toFixed(2).replace(/\.00$/, '.0')}`
}

function buildCfgQuery() {
  const p = new URLSearchParams()
  p.set('min_drawdown', String(cfg.value.min_drawdown_pct))
  p.set('max_box_amp', String(cfg.value.max_box_amp_pct))
  p.set('stop_buffer', String(cfg.value.stop_buffer_pct))
  p.set('max_safe_stop', String(cfg.value.max_safe_stop_pct))
  p.set('min_inst_days', String(cfg.value.min_inst_buy_days))
  return p
}

async function loadScan(force = false, preferredSymbol = '') {
  scanLoading.value = true
  errorMsg.value = ''
  try {
    const p = buildCfgQuery()
    if (force) p.set('force', 'true')
    const resp = await fetch(`${API_BASE}/api/v1/ignition-desk/scan?${p.toString()}`)
    const payload = await resp.json()
    if (!resp.ok || !payload?.success) throw new Error(payload?.detail || '掃描載入失敗')
    const data = payload.data
    market.value = data.market
    funnel.value = data.funnel
    asOf.value = data.as_of
    items.value = data.items || []
    const target = String(preferredSymbol || '').trim().toUpperCase()
    if (target) {
      await selectSymbol(target)
    } else if (items.value.length && (!activeSymbol.value || !items.value.some(i => i.symbol === activeSymbol.value))) {
      await selectSymbol(items.value[0].symbol)
    } else if (activeSymbol.value) {
      await loadDetail(activeSymbol.value, force)
    }
  } catch (e) {
    errorMsg.value = e?.message || '掃描失敗'
  } finally {
    scanLoading.value = false
  }
}

async function loadDetail(symbol, force = false) {
  if (!symbol) return
  detailLoading.value = true
  errorMsg.value = ''
  journalSavedMsg.value = ''
  try {
    const p = buildCfgQuery()
    p.set('period', chartPeriod.value)
    if (force) p.set('force', 'true')
    const resp = await fetch(`${API_BASE}/api/v1/ignition-desk/detail/${encodeURIComponent(symbol)}?${p.toString()}`)
    const payload = await resp.json()
    if (!resp.ok || !payload?.success) throw new Error(payload?.detail || `載入 ${symbol} 失敗`)
    activeDetail.value = payload.data
    calcEntry.value = payload.data.close
    calcStop.value = payload.data.stop_price
    stockStore.setStock(payload.data.symbol, payload.data.name || '')
    // 若此股由右側搜尋加入，補入清單並同步更新欄位
    const existingIdx = items.value.findIndex(i => i.symbol === payload.data.symbol)
    const summaryItem = { ...payload.data }
    delete summaryItem.chart
    if (existingIdx >= 0) items.value.splice(existingIdx, 1, summaryItem)
    else items.value = [summaryItem, ...items.value]
  } catch (e) {
    errorMsg.value = e?.message || '載入個股失敗'
  } finally {
    detailLoading.value = false
  }
}

async function selectSymbol(symbol) {
  activeSymbol.value = symbol
  await loadDetail(symbol, false)
}

watch(chartPeriod, () => {
  if (activeSymbol.value) loadDetail(activeSymbol.value, false)
})

function persistCapital() {
  try { localStorage.setItem(ACCOUNT_KEY, String(capital.value)) } catch {}
}
function persistRiskPct() {
  try { localStorage.setItem(RISK_KEY, String(riskPct.value)) } catch {}
}
function applySuggestedRisk() {
  if (market.value?.suggested_risk_pct) {
    riskPct.value = market.value.suggested_risk_pct
    persistRiskPct()
  }
}

function resetCfg() {
  cfg.value = { ...DEFAULT_CFG }
}
async function applySettings() {
  try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg.value)) } catch {}
  showSettings.value = false
  await loadScan(true)
}

function isInWatchlist(sym) {
  return watchlistSet.value.has(String(sym || '').toUpperCase())
}
function toggleWatchlist(sym) {
  if (isInWatchlist(sym)) watchlistSymbols.value = removeFromWatchlist(sym)
  else watchlistSymbols.value = addToWatchlist(sym)
}

function saveToJournal() {
  if (!activeDetail.value || riskCalc.value.shares <= 0) return
  const list = loadJournal()
  list.unshift({
    id: `${activeDetail.value.symbol}-${Date.now()}`,
    symbol: activeDetail.value.symbol,
    name: activeDetail.value.name,
    side: 'long',
    status: 'open',
    openDate: localDateStr(),
    entry: Number(calcEntry.value),
    stop: Number(calcStop.value),
    target: riskCalc.value.targetPrice,
    lots: riskCalc.value.lots,
    shares: riskCalc.value.shares,
    tag: `四關${activeDetail.value.gates_passed}/4`,
    catalyst: `箱型 ${fmt(activeDetail.value.box_support)}~${fmt(activeDetail.value.box_resistance)} · ${activeDetail.value.ssl_summary}`,
  })
  saveJournal(list)
  journalTrades.value = loadJournal()
  journalSavedMsg.value = `已寫入交易日誌：${activeDetail.value.symbol} ${riskCalc.value.lots.toFixed(2)} 張`
}

function onSearchInput() {
  clearTimeout(searchTimer)
  const q = searchQ.value.trim()
  if (!q) { searchHits.value = []; return }
  searchTimer = setTimeout(async () => {
    try {
      const resp = await fetch(`${API_BASE}/api/v1/stocks/search?q=${encodeURIComponent(q)}`)
      const payload = await resp.json()
      searchHits.value = (payload?.data?.items || []).slice(0, 8)
    } catch { searchHits.value = [] }
  }, 200)
}
function pickSearchSymbol(sym) {
  searchOpen.value = false
  searchQ.value = ''
  searchHits.value = []
  selectSymbol(sym)
}
async function onSearchEnter() {
  if (searchHits.value.length) {
    pickSearchSymbol(searchHits.value[0].symbol)
    return
  }
  const q = searchQ.value.trim().toUpperCase()
  if (q) {
    searchOpen.value = false
    searchQ.value = ''
    await selectSymbol(q)
  }
}
function onSearchBlur() {
  setTimeout(() => { searchOpen.value = false }, 200)
}

watch(() => route.query.symbol, (sym) => {
  const s = String(sym || '').trim().toUpperCase()
  if (s && s !== activeSymbol.value) {
    selectSymbol(s)
  }
})

onMounted(() => {
  const initialSym = String(route.query.symbol || '').trim().toUpperCase()
  loadScan(false, initialSym)
})
</script>

<style scoped>
.ignition-desk {
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 0.94rem;
}

.top-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
}
.top-left, .top-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.hub-back-link {
  display: inline-flex;
  align-items: center;
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--accent-blue);
  font-size: 0.85rem;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
}
.hub-back-link:hover {
  border-color: var(--accent-blue);
  background: color-mix(in srgb, var(--accent-blue) 12%, var(--bg-well));
}
.idx-item {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
.idx-lbl { color: var(--text-muted); font-weight: 700; font-size: 0.88rem; }
.idx-val { color: var(--heading); font-size: 1rem; }

.regime-pill {
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, #9333EA 40%, transparent);
  background: color-mix(in srgb, #9333EA 12%, var(--bg-card));
  color: var(--text-primary);
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}
.regime-pill.tone-bull { border-color: color-mix(in srgb, var(--chart-up) 45%, transparent); background: var(--chart-up-soft, rgba(192,57,54,0.12)); }

.search-wrap { position: relative; }
.search-inp { width: 220px; }
.search-menu {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 40;
  margin: 4px 0 0;
  padding: 4px 0;
  list-style: none;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  box-shadow: var(--shadow-md, 0 8px 24px rgba(0,0,0,0.15));
}
.search-menu li {
  display: flex;
  justify-content: space-between;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 0.88rem;
}
.search-menu li:hover { background: var(--bg-hover); }
.asof-lbl { color: var(--text-muted); font-size: 0.86rem; font-family: var(--font-mono); }

.settings-anchor { position: relative; }
.settings-popover {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  z-index: 60;
  width: 280px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.set-head { display: flex; justify-content: space-between; align-items: center; }
.set-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.86rem; gap: 8px; }
.xs-inp { width: 76px; text-align: right; }
.set-actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px; }

.err-banner {
  padding: 10px 14px;
  border-radius: 10px;
  background: rgba(220, 38, 38, 0.12);
  color: var(--chart-up);
  font-weight: 700;
  margin: 0;
}

/* 三欄佈局 */
.desk-grid {
  display: grid;
  grid-template-columns: 286px minmax(0, 1fr) 340px;
  gap: 12px;
  align-items: start;
}

/* 左欄 */
.left-col {
  display: flex;
  flex-direction: column;
  padding: 10px;
  gap: 8px;
}
.left-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2px;
  border-bottom: 1px solid var(--border-color);
  padding-bottom: 4px;
}
.ltab {
  padding: 6px 2px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
}
.ltab.active {
  color: #2563EB;
  border-bottom-color: #2563EB;
}
.sort-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
}
.sort-lbl { display: flex; align-items: center; gap: 4px; color: var(--text-muted); }
.sort-sel {
  border: 0;
  background: transparent;
  color: var(--text-primary);
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
}
.only4-btn {
  border: 0;
  background: transparent;
  color: #2563EB;
  font-weight: 700;
  font-size: 0.8rem;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
}
.only4-btn.active { background: #2563EB; color: #FFFFFF; }

.stock-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 540px;
  overflow-y: auto;
}
.list-empty { padding: 24px 8px; text-align: center; color: var(--text-muted); font-size: 0.88rem; }
.stock-card {
  width: 100%;
  text-align: left;
  padding: 10px 10px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.stock-card.selected {
  border-color: #2563EB;
  background: color-mix(in srgb, #2563EB 10%, var(--bg-card));
}
.sc-top, .sc-mid, .sc-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
}
.sc-title { display: inline-flex; align-items: center; gap: 5px; font-size: 0.95rem; }
.sc-name { font-weight: 700; }
.tier-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; background: #94A3B8; }
.tier-high { background: #9333EA; }
.tier-mid { background: #D97706; }
.tier-low { background: #2563EB; }
.sc-score {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 6px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}
.sc-score.full { background: #2563EB; color: #FFFFFF; border-color: #2563EB; }
.sc-score.good { color: #2563EB; }
.sc-price { font-family: var(--font-mono); font-weight: 800; font-size: 0.98rem; display: inline-flex; align-items: center; gap: 5px; }
.chg-pill, .big-chg-pill {
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 0.78rem;
  font-weight: 700;
  font-family: var(--font-mono);
}
.up-txt { color: var(--chart-up); }
.down-txt { color: var(--chart-down); }
.up-pill { background: var(--chart-up-soft, rgba(192,57,54,0.14)); color: var(--chart-up); }
.down-pill { background: var(--chart-down-soft, rgba(28,110,59,0.14)); color: var(--chart-down); }
.sc-date { color: var(--text-muted); font-size: 0.78rem; font-family: var(--font-mono); }
.sc-foot { color: var(--text-muted); font-size: 0.8rem; font-family: var(--font-mono); }

.left-foot {
  border-top: 1px solid var(--border-color);
  padding-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 0.78rem;
  color: var(--text-muted);
}
.funnel-row { line-height: 1.45; }
.legend-row { display: flex; justify-content: space-between; align-items: center; }
.legend-row i { font-style: normal; color: #2563EB; margin-left: 4px; }
.legend-row i.d-mid { color: #D97706; }
.legend-row i.d-high { color: #9333EA; }
.legend-row i.d-none { color: var(--text-muted); }

/* 中欄標頭卡 */
.center-col { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.detail-head { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
.dh-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; }
.dh-meta-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 0.88rem; }
.dh-sym-title { font-size: 1.12rem; font-weight: 800; color: var(--heading); }
.dh-cap { color: var(--text-muted); }
.date-pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, #2563EB 14%, transparent);
  color: #2563EB;
  font-size: 0.78rem;
  font-weight: 700;
}
.watch-toggle-btn {
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.watch-toggle-btn.on { border-color: #D97706; color: #D97706; }
.detail-ext-link { font-size: 0.82rem; font-weight: 700; text-decoration: none; color: #2563EB; }

.dh-price-row { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.big-price { font-size: 1.75rem; font-family: var(--font-mono); font-weight: 800; }
.big-chg-pill { font-size: 0.9rem; padding: 3px 9px; }

.box-range-card {
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
}
.brc-title { font-size: 0.8rem; color: var(--text-muted); }
.brc-val { font-size: 0.92rem; font-weight: 800; font-family: var(--font-mono); margin-top: 2px; }

.dh-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 14px;
  padding-top: 8px;
  border-top: 1px solid var(--border-color);
  font-size: 0.86rem;
  font-family: var(--font-mono);
}
.ema-hl { color: #EA580C; }
.stop-hl { color: #9333EA; }
.ssl-bull-txt { color: #2563EB; }
.ssl-bear-txt { color: #64748B; }

/* 右欄 */
.right-col { display: flex; flex-direction: column; gap: 12px; }
.gates-card, .calc-card { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
.card-head-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.card-head-row h2 { margin: 0; font-size: 1.02rem; }
.stage-pill, .rr-pill {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 800;
  background: color-mix(in srgb, #2563EB 14%, transparent);
  color: #2563EB;
}
.stage-pill.full { background: #2563EB; color: #FFFFFF; }

.gates-list { display: flex; flex-direction: column; gap: 8px; }
.gate-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
}
.gate-item.passed {
  border-color: color-mix(in srgb, #2563EB 40%, var(--border-color));
  background: color-mix(in srgb, #2563EB 6%, var(--bg-card));
}
.gate-main { display: flex; align-items: flex-start; gap: 8px; }
.gate-ico {
  width: 22px; height: 22px; border-radius: 50%; flex: 0 0 22px;
  display: inline-flex; align-items: center; justify-content: center;
  border: 1px solid var(--border-color); font-size: 0.78rem; font-weight: 800; color: var(--text-muted);
}
.gate-ico.ok { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }
.gate-title { font-weight: 800; font-size: 0.9rem; color: var(--text-primary); }
.gate-detail { font-size: 0.82rem; color: #2563EB; margin-top: 2px; }
.gate-item:not(.passed) .gate-detail { color: var(--text-muted); }
.gate-badge {
  padding: 2px 9px; border-radius: 6px; font-size: 0.78rem; font-weight: 800; flex: 0 0 auto;
  border: 1px solid var(--border-color); color: var(--text-muted);
}
.gate-badge.ok { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }

.gates-foot {
  display: flex;
  justify-content: space-between;
  font-size: 0.84rem;
  color: var(--text-muted);
  padding-top: 6px;
  border-top: 1px solid var(--border-color);
}

.wide-stop-warn {
  padding: 7px 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--chart-warn, #D97706) 14%, var(--bg-card));
  border: 1px solid color-mix(in srgb, var(--chart-warn, #D97706) 40%, transparent);
  color: var(--chart-warn, #B45309);
  font-size: 0.84rem;
  font-weight: 700;
}
.calc-top-inputs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.calc-field { display: flex; flex-direction: column; gap: 4px; font-size: 0.82rem; color: var(--text-muted); }
.calc-field .inp { font-family: var(--font-mono); font-weight: 700; }

.calc-inner {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.calc-pair-row, .target-row, .target-summary {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.sub-lbl { font-size: 0.82rem; color: var(--text-muted); }
.entry-stop-inputs { display: flex; align-items: center; gap: 4px; margin-top: 4px; }
.sm-num { width: 78px; padding: 4px 6px; font-family: var(--font-mono); font-weight: 700; }
.stop-inp { color: #9333EA; }
.stop-dist-val { font-family: var(--font-mono); font-weight: 800; font-size: 1rem; margin-top: 4px; }
.text-right { text-align: right; }

.mode-tag {
  font-style: normal;
  padding: 1px 6px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--chart-warn, #D97706) 16%, transparent);
  color: var(--chart-warn, #B45309);
  font-weight: 700;
  font-size: 0.76rem;
  margin-left: 4px;
}
.mode-btns { display: flex; gap: 4px; }
.m-btn {
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}
.m-btn.active { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }
.target-summary { font-family: var(--font-mono); font-size: 0.9rem; }
.rr-txt { color: #2563EB; }

.calc-outputs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--border-color);
}
.out-cell { display: flex; flex-direction: column; gap: 2px; }
.out-lbl { font-size: 0.78rem; color: var(--text-muted); }
.out-val { font-family: var(--font-mono); font-size: 0.94rem; font-weight: 800; }
.out-val.primary { color: #2563EB; }

.calc-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
  color: var(--text-muted);
}
.journal-msg {
  margin: 0;
  font-size: 0.84rem;
  font-weight: 700;
  color: #2563EB;
}
.link-btn {
  border: 0; background: transparent; color: #2563EB; cursor: pointer; font-weight: 700; font-size: 0.82rem;
}

@media (max-width: 1280px) {
  .desk-grid { grid-template-columns: 260px minmax(0, 1fr); }
  .right-col { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; }
}
@media (max-width: 900px) {
  .desk-grid, .right-col, .dh-metrics { grid-template-columns: 1fr; }
  .search-inp { width: 100%; }
  .stock-list { max-height: 260px; }
}
</style>
