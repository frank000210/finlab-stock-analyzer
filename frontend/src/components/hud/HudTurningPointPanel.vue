<template>
  <section class="tp-panel" data-testid="hud-turning-panel">
    <div class="tp-head">
      <div>
        <h3 class="tp-title">當沖轉折特徵雷達</h3>
        <p class="tp-sub">
          模型：{{ modelModeLabel }}（{{ selectedStock?.sample_counts?.up || 0 }} 買 / {{ selectedStock?.sample_counts?.down || 0 }} 賣）
        </p>
      </div>
      <span v-if="selectedStock?.pre_alert" class="pre-alert-pill" :class="selectedStock.pre_alert === 'UP_PRE_ALERT' ? 'is-up' : 'is-down'">
        {{ selectedStock.pre_alert === 'UP_PRE_ALERT' ? '▲ 買點預警' : '▼ 賣點預警' }}
      </span>
    </div>

    <!-- 向上／向下相似度雙儀表 -->
    <div class="sim-meters">
      <div class="sim-row">
        <div class="sim-label-row">
          <span class="sim-name up">▲ 向上轉折相似度</span>
          <strong class="sim-val up" data-testid="up-similarity-val">{{ selectedStock?.up_turn_similarity ?? 0 }}%</strong>
        </div>
        <div class="sim-track">
          <div class="sim-fill up" :style="{ width: `${selectedStock?.up_turn_similarity ?? 0}%` }"></div>
          <div class="sim-th-mark" :style="{ left: `${threshold}%` }" :title="`告警門檻 ${threshold}%`"></div>
        </div>
      </div>

      <div class="sim-row">
        <div class="sim-label-row">
          <span class="sim-name down">▼ 向下轉折相似度</span>
          <strong class="sim-val down" data-testid="down-similarity-val">{{ selectedStock?.down_turn_similarity ?? 0 }}%</strong>
        </div>
        <div class="sim-track">
          <div class="sim-fill down" :style="{ width: `${selectedStock?.down_turn_similarity ?? 0}%` }"></div>
          <div class="sim-th-mark" :style="{ left: `${threshold}%` }" :title="`告警門檻 ${threshold}%`"></div>
        </div>
      </div>
    </div>

    <!-- 觸發原因標籤 -->
    <div class="reasons-box" v-if="displayReasons.length">
      <span class="reason-kicker">關鍵共振特徵：</span>
      <div class="reason-chips">
        <span v-for="(r, idx) in displayReasons" :key="idx" class="reason-chip">{{ r }}</span>
      </div>
    </div>

    <div class="discipline-note">
      ⚠ 當沖輔助預警，進出場仍嚴守單筆風險上限（2×ATR 停損 {{ selectedStock?.stop_2atr_price ?? '--' }}）
    </div>

    <!-- 一鍵記錄轉折點 -->
    <div class="record-box">
      <input
        v-model="noteInput"
        type="text"
        class="note-input"
        placeholder="轉折備註（選填，如：破底翻站回均價）"
        maxlength="120"
      />
      <div class="record-btns">
        <button
          type="button"
          class="tp-btn up"
          data-testid="record-up-turn-btn"
          :disabled="saving || !selectedStock"
          @click="handleRecord('UP_TURN')"
        >
          ▲ 記錄此刻為向上轉折
        </button>
        <button
          type="button"
          class="tp-btn down"
          data-testid="record-down-turn-btn"
          :disabled="saving || !selectedStock"
          @click="handleRecord('DOWN_TURN')"
        >
          ▼ 記錄此刻為向下轉折
        </button>
      </div>
      <p v-if="feedbackMsg" class="tp-feedback" data-testid="tp-feedback">{{ feedbackMsg }}</p>
    </div>

    <!-- 歷史特徵統計對照卡 -->
    <div class="profile-card" v-if="profile && profile.comparisons?.length">
      <div class="sub-head">
        <span>歷史特徵統計對照（{{ profile.symbol }}）</span>
        <span class="sub-meta">{{ profile.up_count }} 買 / {{ profile.down_count }} 賣樣本</span>
      </div>
      <div class="prof-grid">
        <div class="prof-row head">
          <span>特徵指標</span>
          <span class="up">▲ 向上均值</span>
          <span class="down">▼ 向下均值</span>
        </div>
        <div v-for="c in profile.comparisons.slice(0, 5)" :key="c.key" class="prof-row">
          <span class="prof-lbl">{{ c.label }}</span>
          <span class="prof-num up">{{ c.up_mean }}</span>
          <span class="prof-num down">{{ c.down_mean }}</span>
        </div>
      </div>
    </div>

    <!-- 近期轉折點記錄清單 -->
    <div class="history-box">
      <div class="sub-head">
        <span>近期轉折紀錄（{{ records.length }}）</span>
      </div>
      <div v-if="!records.length" class="empty-tp">尚無轉折點紀錄，可於盤中或模擬演練一鍵標記。</div>
      <ul v-else class="tp-list" data-testid="turning-points-list">
        <li v-for="item in records" :key="item.id" class="tp-item">
          <span class="tp-dir" :class="item.direction === 'UP_TURN' ? 'up' : 'down'">
            {{ item.direction === 'UP_TURN' ? '▲ 買轉' : '▼ 賣轉' }}
          </span>
          <span class="tp-sym">{{ item.symbol }}</span>
          <span class="tp-px">{{ item.price }}</span>
          <span class="tp-src">{{ item.source === 'auto' ? '自動' : '手動' }}</span>
          <span class="tp-time">{{ shortTime(item.created_at) }}</span>
          <button
            type="button"
            class="tp-del-btn"
            :data-testid="`delete-tp-${item.id}`"
            title="刪除這筆轉折紀錄"
            aria-label="刪除轉折紀錄"
            @click="$emit('delete-record', item.id)"
          >
            ✕
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  selectedStock: { type: Object, default: null },
  threshold: { type: Number, default: 75 },
  records: { type: Array, default: () => [] },
  profile: { type: Object, default: null },
  saving: { type: Boolean, default: false },
  feedbackMsg: { type: String, default: '' },
})

const emit = defineEmits(['record-turn', 'delete-record'])
const noteInput = ref('')

const modelModeLabel = computed(() => {
  const m = props.selectedStock?.model_mode
  if (m === 'symbol_specific') return '個股專屬模型'
  if (m === 'watchlist_blended') return '觀察名單平滑融合'
  return '量化基準先驗'
})

const displayReasons = computed(() => {
  const s = props.selectedStock
  if (!s) return []
  if (s.active_reasons?.length) return s.active_reasons
  return (s.up_turn_similarity || 0) >= (s.down_turn_similarity || 0)
    ? (s.up_reasons || [])
    : (s.down_reasons || [])
})

function shortTime(iso) {
  if (!iso) return ''
  return String(iso).slice(11, 19) || String(iso).slice(0, 10)
}

function handleRecord(direction) {
  emit('record-turn', { direction, note: noteInput.value.trim() })
  noteInput.value = ''
}
</script>

<style scoped>
.tp-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: 14px;
  background: rgba(11, 19, 36, 0.94);
  border: 1px solid rgba(56, 189, 248, 0.26);
}

.tp-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}
.tp-title {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: #f8fafc;
}
.tp-sub {
  margin: 2px 0 0;
  font-size: 14.5px;
  color: #cbd5e1;
}

.pre-alert-pill {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 14.5px;
  font-weight: 800;
  white-space: nowrap;
}
.pre-alert-pill.is-up {
  background: rgba(244, 63, 94, 0.24);
  border: 1px solid #fb7185;
  color: #fecdd3;
}
.pre-alert-pill.is-down {
  background: rgba(16, 185, 129, 0.24);
  border: 1px solid #34d399;
  color: #a7f3d0;
}

.sim-meters {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sim-label-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 4px;
  font-size: 15px;
}
.sim-name.up, .sim-val.up { color: #fb7185; }
.sim-name.down, .sim-val.down { color: #34d399; }
.sim-val { font-family: var(--font-mono); font-size: 18px; }

.sim-track {
  position: relative;
  height: 12px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.9);
  overflow: visible;
}
.sim-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.35s ease;
}
.sim-fill.up { background: linear-gradient(90deg, #e11d48, #fb7185); }
.sim-fill.down { background: linear-gradient(90deg, #059669, #34d399); }
.sim-th-mark {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2.5px;
  background: #fbbf24;
  box-shadow: 0 0 6px #fbbf24;
}

.reasons-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.reason-kicker {
  font-size: 14.5px;
  color: #94a3b8;
  font-weight: 600;
}
.reason-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.reason-chip {
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(30, 41, 59, 0.95);
  border: 1px solid rgba(56, 189, 248, 0.35);
  color: #e0f2fe;
  font-size: 14.5px;
  font-weight: 600;
}

.discipline-note {
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(245, 158, 11, 0.45);
  color: #fde68a;
  font-size: 14.5px;
  line-height: 1.45;
}

.record-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.note-input {
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  background: #060b16;
  border: 1px solid rgba(148, 163, 184, 0.35);
  color: #f8fafc;
  font-size: 14.5px;
}
.record-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.tp-btn {
  padding: 10px 8px;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 14.5px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.12s, filter 0.15s;
}
.tp-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.1); }
.tp-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.tp-btn.up {
  background: rgba(225, 29, 72, 0.28);
  border-color: #fb7185;
  color: #ffe4e6;
}
.tp-btn.down {
  background: rgba(5, 150, 105, 0.28);
  border-color: #34d399;
  color: #d1fae5;
}
.tp-feedback {
  margin: 0;
  font-size: 14.5px;
  color: #38bdf8;
  font-weight: 600;
}

.profile-card, .history-box {
  padding-top: 8px;
  border-top: 1px solid rgba(148, 163, 184, 0.2);
}
.sub-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
  font-size: 14.5px;
  font-weight: 700;
  color: #e2e8f0;
}
.sub-meta {
  font-size: 14px;
  color: #94a3b8;
}

.prof-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.prof-row {
  display: grid;
  grid-template-columns: 1.35fr 1fr 1fr;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 6px;
  font-size: 14.5px;
  color: #cbd5e1;
}
.prof-row.head {
  color: #94a3b8;
  font-weight: 700;
  font-size: 13.5px;
  white-space: nowrap;
}
.prof-row:not(.head) {
  background: rgba(15, 23, 42, 0.72);
}
.prof-num { font-family: var(--font-mono); font-weight: 700; text-align: right; }
.prof-num.up, .prof-row .up { color: #fb7185; text-align: right; }
.prof-num.down, .prof-row .down { color: #34d399; text-align: right; }

.empty-tp {
  font-size: 14.5px;
  color: #94a3b8;
}
.tp-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 180px;
  overflow-y: auto;
}
.tp-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.18);
  font-size: 14.5px;
  color: #e2e8f0;
}
.tp-dir { font-weight: 800; white-space: nowrap; }
.tp-dir.up { color: #fb7185; }
.tp-dir.down { color: #34d399; }
.tp-sym { font-family: var(--font-mono); font-weight: 700; color: #38bdf8; }
.tp-px { font-family: var(--font-mono); font-weight: 700; }
.tp-src { font-size: 13.5px; color: #94a3b8; }
.tp-time { margin-left: auto; font-family: var(--font-mono); font-size: 13.5px; color: #94a3b8; }
.tp-del-btn {
  background: none;
  border: none;
  color: #f87171;
  cursor: pointer;
  font-size: 15px;
  padding: 2px 6px;
}
.tp-del-btn:hover { color: #fecaca; }
</style>
