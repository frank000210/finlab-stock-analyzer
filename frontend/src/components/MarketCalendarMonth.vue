<template>
  <article
    class="card panel-card"
    data-testid="mh-calendar-card"
    tabindex="0"
    @keydown.left.prevent="prevMonth"
    @keydown.right.prevent="nextMonth"
  >
    <div class="panel-head">
      <h2>📅 重大行事曆（月曆切換：上月／本月／次月）</h2>
      <div class="cal-tools">
        <button
          type="button"
          class="filter-pill-btn"
          :class="{ active: onlyWatchlist }"
          data-testid="mh-cal-watch-filter"
          @click="onlyWatchlist = !onlyWatchlist"
        >
          {{ onlyWatchlist ? `★ 只看自選 (${watchlistSet.size})` : '顯示全部' }}
        </button>
      </div>
    </div>

    <div v-if="activeMonth" class="month-nav">
      <button
        type="button"
        class="nav-arrow-btn"
        :disabled="monthIdx <= 0"
        data-testid="cal-prev-month"
        @click="prevMonth"
      >
        ◀ 上個月
      </button>
      <div class="month-title-box">
        <strong data-testid="cal-active-month">{{ activeMonth.year }} 年 {{ activeMonth.month }} 月</strong>
        <span class="month-tag" :class="activeMonth.tag === '本月' ? 'cur' : ''">{{ activeMonth.tag }}</span>
      </div>
      <button
        type="button"
        class="nav-arrow-btn"
        :disabled="monthIdx >= months.length - 1"
        data-testid="cal-next-month"
        @click="nextMonth"
      >
        下個月 ▶
      </button>
    </div>

    <div class="cal-grid-wrap" v-if="weeks.length">
      <table class="cal-grid-table" data-testid="cal-month-table">
        <thead>
          <tr>
            <th v-for="wd in ['日', '一', '二', '三', '四', '五', '六']" :key="wd">{{ wd }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(wk, wi) in weeks" :key="wi">
            <td
              v-for="(cell, ci) in wk"
              :key="ci"
              class="day-cell"
              :class="{
                empty: !cell,
                today: cell && cell.date === todayStr,
                selected: cell && cell.date === selectedDate,
                hasItems: cell && (cell.events.length || cell.exdivs.length),
              }"
              :data-testid="cell ? `cal-day-${cell.date}` : undefined"
              @click="cell && selectDay(cell.date)"
            >
              <template v-if="cell">
                <div class="cell-head">
                  <span class="day-num">{{ cell.day }}</span>
                  <span v-if="cell.exdivs.length" class="ex-badge" :class="{ watch: cell.hasWatch }">
                    {{ cell.hasWatch ? '★除權息' : '除權息' }} {{ cell.exdivs.length }}
                  </span>
                </div>
                <div class="cell-events">
                  <span
                    v-for="ev in cell.events.slice(0, 2)"
                    :key="ev.id || ev.title"
                    class="ev-chip"
                    :class="evClass(ev.category)"
                    :title="ev.title"
                  >
                    {{ shortEvTitle(ev) }}
                  </span>
                  <span v-if="cell.events.length > 2" class="ev-more">+{{ cell.events.length - 2 }}</span>
                </div>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 點選日期詳細清單 -->
    <div v-if="selectedDate" class="selected-detail" data-testid="cal-selected-detail">
      <div class="sd-head">
        <strong>📌 {{ selectedDate }} 事件與除權息明細</strong>
        <span class="muted">點擊下方代碼直接開啟個股看盤台</span>
      </div>

      <ul v-if="selectedEvents.length" class="sd-events">
        <li v-for="ev in selectedEvents" :key="ev.id || ev.title">
          <span class="ev-cat" :class="evClass(ev.category)">{{ categoryLabel(ev.category) }}</span>
          <span class="ev-name">{{ ev.title }}</span>
          <small v-if="ev.time_note" class="muted">{{ ev.time_note }}</small>
        </li>
      </ul>

      <div v-if="selectedExdivs.length" class="sd-exdiv-wrap">
        <table class="sd-table">
          <thead>
            <tr>
              <th>市場</th>
              <th>個股（點跳看盤台）</th>
              <th class="num">現金股利</th>
              <th class="num">股票股利</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ex in selectedExdivs" :key="`${ex.date}-${ex.symbol}`">
              <td><span class="mkt-badge">{{ ex.market || 'TWSE' }}</span></td>
              <td>
                <router-link
                  :to="`/ignition-desk?symbol=${encodeURIComponent(ex.symbol)}`"
                  class="sym-jump-link"
                  data-testid="cal-stock-link"
                >
                  <span v-if="watchlistSet.has(ex.symbol)" class="star-mark">★</span>
                  <strong>{{ ex.symbol }}</strong> {{ ex.name }}
                </router-link>
              </td>
              <td class="num strong">{{ ex.cash_dividend > 0 ? `${ex.cash_dividend.toFixed(2)} 元` : '—' }}</td>
              <td class="num">{{ ex.stock_dividend > 0 ? `${ex.stock_dividend.toFixed(2)} 股` : '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p v-if="!selectedEvents.length && !selectedExdivs.length" class="empty-note">
        {{ selectedDate }} 當日無重大事件或符合條件之除權息，可點選月曆內標有事件的日期。
      </p>
    </div>

    <!-- 當月快速跳轉列：當月重要事件 ＋ 除權息列表 -->
    <div v-if="monthEvents.length || monthExdivs.length" class="month-digest">
      <span class="digest-lbl">本月焦點快選：</span>
      <button
        v-for="ev in monthEvents.slice(0, 5)"
        :key="'qk-' + (ev.id || ev.title)"
        type="button"
        class="digest-chip"
        @click="selectDay(ev.date)"
      >
        {{ ev.date.slice(5) }} {{ shortEvTitle(ev) }}
      </button>
      <router-link
        v-for="ex in monthExdivs.slice(0, 6)"
        :key="`qex-${ex.date}-${ex.symbol}`"
        :to="`/ignition-desk?symbol=${encodeURIComponent(ex.symbol)}`"
        class="digest-chip stock"
        data-testid="cal-stock-link"
      >
        {{ ex.date.slice(5) }} {{ ex.symbol }} {{ ex.name }}
      </router-link>
    </div>
  </article>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  calendarMonths: { type: Object, default: null },
  watchlistSet: { type: Object, default: () => new Set() },
})

const onlyWatchlist = ref(false)
const monthIdx = ref(1)
const selectedDate = ref('')

const months = computed(() => props.calendarMonths?.months || [])
const todayStr = computed(() => props.calendarMonths?.today || new Date().toISOString().slice(0, 10))
const activeMonth = computed(() => months.value[monthIdx.value] || months.value[0] || null)

const allEvents = computed(() => props.calendarMonths?.events || [])
const allExdivs = computed(() => {
  const list = props.calendarMonths?.ex_dividends || []
  if (!onlyWatchlist.value) return list
  return list.filter(ex => props.watchlistSet.has(String(ex.symbol || '').toUpperCase()))
})

const eventsByDate = computed(() => {
  const m = {}
  for (const ev of allEvents.value) {
    if (!ev.date) continue
    ;(m[ev.date] ||= []).push(ev)
  }
  return m
})

const exdivsByDate = computed(() => {
  const m = {}
  for (const ex of allExdivs.value) {
    if (!ex.date) continue
    ;(m[ex.date] ||= []).push(ex)
  }
  return m
})

const monthPrefix = computed(() => (activeMonth.value ? activeMonth.value.key : ''))
const monthEvents = computed(() => allEvents.value.filter(e => String(e.date || '').startsWith(monthPrefix.value)))
const monthExdivs = computed(() => allExdivs.value.filter(e => String(e.date || '').startsWith(monthPrefix.value)))

const weeks = computed(() => {
  if (!activeMonth.value) return []
  const { year, month } = activeMonth.value
  const firstDow = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const grid = []
  let row = new Array(firstDow).fill(null)

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const exdivs = exdivsByDate.value[iso] || []
    const events = eventsByDate.value[iso] || []
    const hasWatch = exdivs.some(ex => props.watchlistSet.has(String(ex.symbol || '').toUpperCase()))
    row.push({ day: d, date: iso, events, exdivs, hasWatch })
    if (row.length === 7) {
      grid.push(row)
      row = []
    }
  }
  if (row.length) {
    while (row.length < 7) row.push(null)
    grid.push(row)
  }
  return grid
})

function pickDefaultDateForActiveMonth() {
  if (!activeMonth.value) return
  if (todayStr.value.startsWith(monthPrefix.value)) {
    selectedDate.value = todayStr.value
    return
  }
  const firstEv = monthEvents.value[0]?.date || monthExdivs.value[0]?.date
  selectedDate.value = firstEv || `${monthPrefix.value}-01`
}

watch(
  () => props.calendarMonths,
  (val) => {
    if (!val?.months?.length) return
    const curIdx = val.months.findIndex(m => m.key === val.current_month)
    monthIdx.value = curIdx >= 0 ? curIdx : 0
    pickDefaultDateForActiveMonth()
  },
  { immediate: true },
)

watch(monthIdx, () => {
  pickDefaultDateForActiveMonth()
})

function prevMonth() {
  if (monthIdx.value > 0) monthIdx.value -= 1
}
function nextMonth() {
  if (monthIdx.value < months.value.length - 1) monthIdx.value += 1
}
function selectDay(iso) {
  selectedDate.value = iso
}

const selectedEvents = computed(() => eventsByDate.value[selectedDate.value] || [])
const selectedExdivs = computed(() => exdivsByDate.value[selectedDate.value] || [])

function evClass(cat) {
  if (cat === 'revenue') return 'rev'
  if (cat === 'futures_settlement' || cat === 'settlement') return 'settle'
  if (cat === 'holiday') return 'hol'
  return 'macro'
}
function categoryLabel(cat) {
  const map = {
    macro: '總經',
    settlement: '結算',
    futures_settlement: '期貨結算',
    revenue: '營收截止',
    earnings: '財報',
    holiday: '休市',
  }
  return map[cat] || '事件'
}
function shortEvTitle(ev) {
  const t = String(ev.title || '')
  if (ev.category === 'revenue') return '營收截止'
  if (ev.category === 'futures_settlement' || ev.category === 'settlement') return '台指結算'
  if (ev.category === 'holiday') return '休市'
  if (t.includes('FOMC')) return 'FOMC'
  if (t.includes('CPI')) return '美國CPI'
  if (t.includes('非農')) return '非農就業'
  return t.length > 8 ? t.slice(0, 8) + '…' : t
}
</script>

<style scoped>
.panel-card { padding: 16px 18px; display: flex; flex-direction: column; gap: 12px; min-width: 0; outline: none; }
.panel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; }
.panel-head h2 { margin: 0; font-size: 1.12rem; font-weight: 800; color: var(--heading); }
.filter-pill-btn {
  padding: 5px 12px;
  border-radius: 8px;
  border: 1px solid var(--accent-blue);
  background: color-mix(in srgb, var(--accent-blue) 12%, var(--bg-card));
  color: var(--accent-blue);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}
.filter-pill-btn.active { background: var(--accent-blue); color: var(--on-accent); }

.month-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
}
.nav-arrow-btn {
  padding: 5px 12px;
  border-radius: 7px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-primary);
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}
.nav-arrow-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.month-title-box { display: flex; align-items: center; gap: 8px; font-size: 1.05rem; color: var(--heading); }
.month-tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  font-size: 0.8rem;
  color: var(--text-secondary);
}
.month-tag.cur { background: #2563EB; border-color: #2563EB; color: #FFFFFF; }

.cal-grid-wrap { width: 100%; overflow-x: auto; }
.cal-grid-table { width: 100%; table-layout: fixed; border-collapse: collapse; }
.cal-grid-table th {
  padding: 6px 4px;
  text-align: center;
  font-size: 0.85rem;
  font-weight: 800;
  color: var(--text-secondary);
  border-bottom: 1px solid var(--border-color);
}
.day-cell {
  vertical-align: top;
  height: 70px;
  padding: 4px 5px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  cursor: pointer;
}
.day-cell.empty { background: var(--bg-well); opacity: 0.45; cursor: default; }
.day-cell.today { background: color-mix(in srgb, #2563EB 8%, var(--bg-card)); }
.day-cell.selected { outline: 2px solid #2563EB; outline-offset: -2px; }

.cell-head { display: flex; justify-content: space-between; align-items: center; gap: 2px; margin-bottom: 3px; }
.day-num { font-family: var(--font-mono); font-size: 0.86rem; font-weight: 800; color: var(--heading); }
.ex-badge {
  padding: 1px 4px;
  border-radius: 4px;
  background: color-mix(in srgb, #16A34A 16%, transparent);
  color: var(--chart-down);
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}
.ex-badge.watch { background: color-mix(in srgb, #D97706 20%, transparent); color: #B45309; }

.cell-events { display: flex; flex-direction: column; gap: 2px; }
.ev-chip {
  display: block;
  padding: 1px 4px;
  border-radius: 4px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ev-chip.rev, .ev-cat.rev { background: color-mix(in srgb, #D97706 18%, transparent); color: #B45309; }
.ev-chip.settle, .ev-cat.settle { background: color-mix(in srgb, #9333EA 16%, transparent); color: #7E22CE; }
.ev-chip.hol, .ev-cat.hol { background: color-mix(in srgb, #64748B 18%, transparent); color: var(--text-secondary); }
.ev-chip.macro, .ev-cat.macro { background: color-mix(in srgb, #2563EB 15%, transparent); color: #2563EB; }
.ev-more { font-size: 0.72rem; color: var(--text-muted); font-family: var(--font-mono); }

.selected-detail {
  padding: 12px 14px;
  border-radius: 10px;
  background: var(--bg-well);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sd-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 6px; font-size: 0.94rem; }
.sd-events { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 5px; }
.sd-events li { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 0.9rem; }
.ev-cat { padding: 1px 7px; border-radius: 5px; font-size: 0.8rem; font-weight: 700; }
.ev-name { font-weight: 700; color: var(--heading); }

.sd-exdiv-wrap { max-height: 220px; overflow-y: auto; }
.sd-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; font-variant-numeric: tabular-nums; }
.sd-table th { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--border-color); font-size: 0.84rem; color: var(--text-secondary); }
.sd-table td { padding: 6px 8px; border-bottom: 1px dashed var(--border-color); white-space: nowrap; }
.sd-table th.num, .sd-table td.num { text-align: right; font-family: var(--font-mono); }
.sd-table td.strong { font-weight: 800; }
.mkt-badge {
  padding: 1px 6px;
  border-radius: 5px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  font-size: 0.78rem;
  font-weight: 700;
}
.sym-jump-link { color: var(--accent-blue); text-decoration: none; font-weight: 700; }
.sym-jump-link:hover { text-decoration: underline; }
.star-mark { color: #D97706; margin-right: 3px; }

.month-digest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px dashed var(--border-color);
}
.digest-lbl { font-size: 0.84rem; font-weight: 700; color: var(--text-secondary); }
.digest-chip {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-well);
  color: var(--text-primary);
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
}
.digest-chip.stock { color: var(--accent-blue); border-color: color-mix(in srgb, var(--accent-blue) 40%, var(--border-color)); }
.muted, .empty-note { color: var(--text-muted); margin: 0; font-size: 0.88rem; }

@media (max-width: 640px) {
  .day-cell { height: 58px; padding: 3px; }
  .ex-badge { font-size: 0.66rem; }
}
</style>
