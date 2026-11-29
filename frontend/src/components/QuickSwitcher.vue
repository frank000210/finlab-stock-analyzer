<template>
  <Teleport to="body">
    <div v-if="open" class="qs-backdrop" @click.self="close" role="dialog" aria-label="快速切換">
      <div class="qs-panel">
        <input
          ref="inputEl"
          v-model="query"
          class="qs-input"
          placeholder="輸入頁面名稱或股票代號/名稱…（↑↓ 選擇、Enter 前往、Esc 關閉）"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.enter.prevent="go(activeIndex)"
          @keydown.esc.prevent="close"
        />
        <div class="qs-list" v-if="results.length">
          <div
            v-for="(item, i) in results"
            :key="item.key"
            class="qs-item"
            :class="{ active: i === activeIndex }"
            @mouseenter="activeIndex = i"
            @mousedown.prevent="go(i)"
          >
            <span class="qs-icon">{{ item.icon }}</span>
            <span class="qs-main">{{ item.title }}</span>
            <span class="qs-sub">{{ item.sub }}</span>
          </div>
        </div>
        <div v-else-if="query" class="qs-empty">查無「{{ query }}」——試試頁面名稱（作戰台、日誌…）或股票代號/名稱。</div>
        <div v-else class="qs-hint">頁面：作戰台、訊號、交易日誌、投組風險…　個股：輸入代號或名稱</div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { useStockStore } from '../stores/stock.js'

const props = defineProps({
  openTrigger: { type: Number, default: 0 },
})

const API_BASE = import.meta.env.VITE_API_BASE ?? ''
const router = useRouter()
const stockStore = useStockStore()

const open = ref(false)
const query = ref('')
const activeIndex = ref(0)
const inputEl = ref(null)
const stockHits = ref([])
let debounceTimer = null

// Y9 + T-026：頁面捷徑（含常用別名，補齊 /kb-qa、/feedback 等全部站內路由；公開教學已獨立側欄）
const PAGES = [
  { icon: '🌐', title: '大盤一頁通', sub: '/', to: '/', alias: 'home market hub 大盤 一頁通 首頁 支撐 壓力 法人 期貨 行事曆' },
  { icon: '🎯', title: '個股看盤台', sub: '/ignition-desk', to: '/ignition-desk', alias: 'ignition desk 四關 點火 右側 SSL QQE EMA200 風控 看盤' },
  { icon: '🏠', title: '舊版首頁', sub: '/legacy-home', to: '/legacy-home', alias: 'legacy home 舊版首頁 最近瀏覽' },
  { icon: '🎯', title: '決策面板', sub: '/decision', to: '/decision', alias: 'decision 決策' },
  { icon: '⭐', title: '觀察清單', sub: '/watchlist', to: '/watchlist', alias: 'watchlist 觀察清單 自選股' },
  { icon: '⚡', title: '作戰台', sub: '/command', to: '/command', alias: 'command 作戰 儀表板' },
  { icon: '📡', title: '訊號', sub: '/signals', to: '/signals', alias: 'signals 觀察清單訊號' },
  { icon: '🤖', title: 'AI 交易信號', sub: '/ai-signals', to: '/ai-signals', alias: 'ai signals AI訊號' },
  { icon: '✅', title: '交易核准中心', sub: '/trade-approval', to: '/trade-approval', alias: 'trade approval 核准 紙上交易' },
  { icon: '📋', title: '盤後日報', sub: '/daily-brief', to: '/daily-brief', alias: 'daily brief 日報' },
  { icon: '🗓️', title: '事件研究台', sub: '/events', to: '/events', alias: 'events 事件 日曆 行事曆 簡報 FOMC 財報 法說 論點 逐字稿 youtube' },
  { icon: '📊', title: '總覽', sub: '/overview', to: '/overview', alias: 'overview 總覽' },
  { icon: '🕸️', title: '關聯圖', sub: '/graph', to: '/graph', alias: 'graph 關聯' },
  { icon: '🔄', title: '類股輪動', sub: '/rotation', to: '/rotation', alias: 'rotation 輪動 rrg' },
  { icon: '⚖️', title: '多股比較', sub: '/compare', to: '/compare', alias: 'compare 比較 多股' },
  { icon: '🧬', title: 'ETF 綜合比較', sub: '/etf-compare', to: '/etf-compare', alias: 'etf compare 比較 ETF 高股息 市值型 主動型 配息 填息 殖利率 雷達' },
  { icon: '🚦', title: '大盤多空', sub: '/market-lights', to: '/market-lights', alias: 'market lights 大盤 多空 三燈號' },
  { icon: '🔍', title: '新聞可信度', sub: '/news-checker', to: '/news-checker', alias: 'news checker 新聞查核' },
  { icon: '🔎', title: 'AI 選股', sub: '/screener', to: '/screener', alias: 'screener 選股 自然語言' },
  { icon: '🛡️', title: '部位風控', sub: '/risk-sizing', to: '/risk-sizing', alias: 'risk sizing 凱利 部位' },
  { icon: '🔥', title: '投組風險', sub: '/portfolio-heat', to: '/portfolio-heat', alias: 'portfolio heat 熱度 組合' },
  { icon: '🚨', title: '風控監控', sub: '/risk-monitor', to: '/risk-monitor', alias: 'risk monitor 風控監控' },
  { icon: '🧮', title: '交易儀表板', sub: '/trade-dashboard', to: '/trade-dashboard', alias: 'trade dashboard 交易儀表板' },
  { icon: '📓', title: '交易日誌', sub: '/journal', to: '/journal', alias: 'journal 日誌 複盤' },
  { icon: '🎲', title: '風險模擬', sub: '/monte-carlo', to: '/monte-carlo', alias: 'monte carlo 蒙地卡羅 破產 模擬' },
  { icon: '🔔', title: '價格警報', sub: '/price-alerts', to: '/price-alerts', alias: 'price alerts 警報 提醒' },
  { icon: '🚀', title: '新手上路', sub: '/guide', to: '/guide', alias: 'guide 導覽 教學' },
  { icon: '📰', title: '資料爬蟲與新聞檢查', sub: '/data-agent', to: '/data-agent', alias: 'data agent 爬蟲 新聞檢查' },
  { icon: '🧩', title: '信號規則編輯器', sub: '/signal-rules', to: '/signal-rules', alias: 'signal rules 規則編輯器' },
  { icon: '⚙️', title: '設定', sub: '/settings', to: '/settings', alias: 'settings 設定' },
  { icon: '🔧', title: '後台', sub: '/admin', to: '/admin', alias: 'admin 後台 管理' },
  { icon: '🧠', title: '知識庫問答', sub: '/kb-qa', to: '/kb-qa', alias: 'kb qa 知識庫 問答 ai rag' },
  { icon: '💡', title: '意見回饋', sub: '/feedback', to: '/feedback', alias: 'feedback 意見 回饋 建議 問題回報' },
]

const pageHits = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return PAGES.slice(0, 8)
  return PAGES.filter(p => (p.title + ' ' + p.sub + ' ' + p.alias).toLowerCase().includes(q))
})

const results = computed(() => {
  const pages = pageHits.value.map(p => ({ key: 'p:' + p.to, icon: p.icon, title: p.title, sub: p.sub, to: p.to }))
  const stocks = stockHits.value.map(s => ({
    key: 's:' + s.symbol, icon: '📈',
    title: `${s.symbol} ${s.name_zh || ''}`.trim(),
    sub: s.industry || '個股分析', to: `/stocks/${s.symbol}`,
    symbol: s.symbol,
    name: s.name_zh || '',
  }))
  return [...pages, ...stocks].slice(0, 12)
})

watch(query, (q) => {
  activeIndex.value = 0
  clearTimeout(debounceTimer)
  const term = q.trim()
  if (!term || !/[0-9a-zA-Z一-鿿]/.test(term)) { stockHits.value = []; return }
  debounceTimer = setTimeout(async () => {
    try {
      const resp = await fetch(`${API_BASE}/api/v1/stocks/search?q=${encodeURIComponent(term)}`)
      const payload = await resp.json().catch(() => ({}))
      stockHits.value = (payload?.data?.items || []).slice(0, 8)
    } catch { stockHits.value = [] }
  }, 250)
})

function move(step) {
  const n = results.value.length
  if (!n) return
  activeIndex.value = (activeIndex.value + step + n) % n
}

function go(i) {
  const item = results.value[i]
  if (!item) return
  if (item.symbol) stockStore.setStock(item.symbol, item.name || '')
  close()
  router.push(item.to)
}

function openPanel() {
  open.value = true
  query.value = ''
  stockHits.value = []
  activeIndex.value = 0
  nextTick(() => inputEl.value?.focus())
}

function close() { open.value = false }

function onKeydown(e) {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault()
    open.value ? close() : openPanel()
  }
}

function onGlobalOpen() {
  openPanel()
}

watch(() => props.openTrigger, (v) => {
  if (v > 0) openPanel()
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('finlab:open-quick-switcher', onGlobalOpen)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('finlab:open-quick-switcher', onGlobalOpen)
})

defineExpose({ openPanel, close })
</script>

<style scoped>
.qs-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(2, 6, 23, 0.6);
  backdrop-filter: blur(2px);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: 14vh;
}
.qs-panel {
  width: min(560px, 92vw);
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.5);
  overflow: hidden;
}
.qs-input {
  width: 100%;
  background: transparent;
  border: none;
  outline: none;
  color: var(--text-primary);
  padding: 14px 16px;
  font-size: 0.95rem;
  border-bottom: 1px solid var(--border-color);
}
.qs-list { max-height: 46vh; overflow-y: auto; padding: 6px; }
.qs-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 9px;
  cursor: pointer;
  font-size: 0.88rem;
}
.qs-item.active { background: color-mix(in srgb, var(--purple) 16%, transparent); }
.qs-icon { width: 22px; text-align: center; }
.qs-main { font-weight: 600; }
.qs-sub { margin-left: auto; color: var(--text-muted); font-size: 0.74rem; }
.qs-empty, .qs-hint { padding: 14px 16px; color: var(--text-muted); font-size: 0.82rem; }
</style>
