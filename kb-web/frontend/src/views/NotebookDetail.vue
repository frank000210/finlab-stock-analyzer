<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import MarkdownIt from 'markdown-it'
import api from '../api.js'
import {
  formatDomainLabel,
  isAuthenticated,
  openPrivateLogin,
} from '../authMode.js'

const md = new MarkdownIt({ html: false, linkify: true, breaks: true })
const route = useRoute()

const domain = computed(() => String(route.params.domain || '').trim())
const loading = ref(true)
const locked = ref(false)
const error = ref('')
const isPrivate = ref(false)
const docs = ref([])
const expandedId = ref(null)

function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10)
  return d.toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

function renderMarkdown(text) {
  return text ? md.render(text) : ''
}

function toggleDoc(docId) {
  expandedId.value = expandedId.value === docId ? null : docId
}

async function loadDomain() {
  if (!domain.value) return
  loading.value = true
  locked.value = false
  error.value = ''
  docs.value = []
  try {
    const { data } = await api.get(`/notebooks/${encodeURIComponent(domain.value)}`, {
      params: { include_content: true },
    })
    isPrivate.value = Boolean(data.is_private)
    docs.value = Array.isArray(data.docs) ? data.docs : []
    expandedId.value = docs.value.length ? docs.value[0].doc_id : null
  } catch (e) {
    if (e.response?.status === 401) {
      locked.value = true
      isPrivate.value = true
    } else {
      error.value = e.response?.data?.detail || '無法載入領域文章，請稍後再試。'
    }
  } finally {
    loading.value = false
  }
}

watch(domain, () => {
  loadDomain()
})

watch(isAuthenticated, () => {
  loadDomain()
})

onMounted(() => {
  loadDomain()
})
</script>

<template>
  <div class="page">
    <div class="detail-nav">
      <router-link to="/" class="back-link">← 回到 Notebook 總覽</router-link>
      <router-link
        v-if="!locked && !loading && !error"
        :to="{ path: '/ask', query: { domain } }"
        class="ask-domain-btn"
      >
        前往此領域提問 →
      </router-link>
    </div>

    <div class="page-header">
      <h1>{{ formatDomainLabel(domain, isPrivate) }}</h1>
      <p v-if="!locked && !loading && !error" class="header-desc">
        共 {{ docs.length }} 篇文章<template v-if="isPrivate"> · 僅限已登入管理員檢視</template>
      </p>
    </div>

    <p v-if="loading" class="hint">載入中…</p>

    <!-- 未登入直接存取私密領域時的友善鎖頭提示卡片 -->
    <section v-else-if="locked" class="card lock-card" data-testid="private-lock-card">
      <div class="lock-icon" aria-hidden="true">🔒</div>
      <h2>此領域為私密內容</h2>
      <p class="lock-desc">
        「{{ formatDomainLabel(domain) }}」僅限管理員登入後瀏覽與問答，未登入時不會顯示任何標題或內容。
      </p>
      <div class="lock-actions">
        <button
          type="button"
          class="unlock-btn"
          data-testid="unlock-domain-btn"
          @click="openPrivateLogin"
        >
          🔒 立即私密登入解鎖
        </button>
        <router-link to="/" class="back-home-link">返回公開知識庫</router-link>
      </div>
    </section>

    <p v-else-if="error" class="error-text">{{ error }}</p>

    <div v-else-if="!docs.length" class="card empty-state">
      <p>此領域目前尚無文章。</p>
    </div>

    <div v-else class="doc-list">
      <article
        v-for="doc in docs"
        :key="doc.doc_id"
        class="card doc-card"
        :class="{ expanded: expandedId === doc.doc_id }"
      >
        <button
          type="button"
          class="doc-head"
          :aria-expanded="expandedId === doc.doc_id ? 'true' : 'false'"
          @click="toggleDoc(doc.doc_id)"
        >
          <div class="doc-head-main">
            <h2 class="doc-title">{{ doc.title }}</h2>
            <p v-if="doc.summary && expandedId !== doc.doc_id" class="doc-summary">{{ doc.summary }}</p>
          </div>
          <div class="doc-meta">
            <span class="doc-date">{{ formatDate(doc.updated_at) }}</span>
            <span class="doc-toggle-icon" aria-hidden="true">
              {{ expandedId === doc.doc_id ? '收合 ▲' : '閱讀 ▼' }}
            </span>
          </div>
        </button>

        <div
          v-if="expandedId === doc.doc_id"
          class="doc-body"
          v-html="renderMarkdown(doc.content || doc.summary)"
        ></div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.detail-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.back-link {
  font-size: 14.5px;
  font-weight: 500;
  color: var(--text-dim);
  padding: 6px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--surface-2);
}

.back-link:hover {
  color: var(--text);
  border-color: var(--accent);
}

.ask-domain-btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 16px;
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: var(--on-accent);
  font-size: 14.5px;
  font-weight: 600;
}

.ask-domain-btn:hover {
  background: var(--accent-hover);
}

.header-desc {
  font-size: 15px;
}

.hint {
  font-size: 15px;
}

.lock-card {
  text-align: center;
  padding: 40px 28px;
  max-width: 560px;
  margin: 16px auto;
}

.lock-icon {
  font-size: 40px;
  margin-bottom: 10px;
}

.lock-card h2 {
  font-size: 20px;
  margin-bottom: 10px;
}

.lock-desc {
  font-size: 15.5px;
  line-height: 1.7;
  color: var(--text);
  margin-bottom: 24px;
}

.lock-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
}

.unlock-btn {
  font-size: 15px;
  padding: 10px 20px;
}

.back-home-link {
  font-size: 15px;
  padding: 10px 16px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  color: var(--text);
  background: var(--surface-2);
}

.back-home-link:hover {
  border-color: var(--accent);
}

.empty-state {
  text-align: center;
  padding: 40px 24px;
  font-size: 15px;
}

.doc-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.doc-card {
  padding: 0;
  overflow: hidden;
}

.doc-head {
  width: 100%;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 18px 20px;
  background: transparent;
  color: inherit;
  border: none;
  text-align: left;
  cursor: pointer;
}

.doc-head:hover {
  background: var(--surface-2);
}

.doc-head:active {
  transform: none;
}

.doc-head-main {
  min-width: 0;
  flex: 1;
}

.doc-title {
  font-size: 17px;
  color: var(--text);
  margin-bottom: 4px;
  overflow-wrap: anywhere;
}

.doc-summary {
  font-size: 14.5px;
  color: var(--text-dim);
  line-height: 1.55;
}

.doc-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  flex-shrink: 0;
}

.doc-date {
  font-size: 13px;
  color: var(--text-dim);
}

.doc-toggle-icon {
  font-size: 13px;
  font-weight: 600;
  color: var(--accent);
}

.doc-body {
  padding: 18px 22px 24px;
  border-top: 1px dashed var(--border);
  font-size: 15.5px;
  line-height: 1.75;
  color: var(--text);
  overflow-wrap: anywhere;
}

.doc-body :deep(h1),
.doc-body :deep(h2),
.doc-body :deep(h3),
.doc-body :deep(h4) {
  color: var(--heading);
  margin: 16px 0 8px;
}

.doc-body :deep(h1:first-child),
.doc-body :deep(h2:first-child) {
  margin-top: 0;
}

.doc-body :deep(p) {
  color: var(--text);
  margin: 0 0 12px;
}

.doc-body :deep(blockquote) {
  margin: 12px 0;
  padding: 10px 14px;
  border-left: 3px solid var(--accent);
  background: var(--surface-2);
  color: var(--text);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
}

.doc-body :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 12px 0;
  font-size: 14.5px;
  display: block;
  overflow-x: auto;
}

.doc-body :deep(th),
.doc-body :deep(td) {
  border: 1px solid var(--border);
  padding: 8px 12px;
  text-align: left;
}

.doc-body :deep(th) {
  background: var(--surface-2);
}

.doc-body :deep(hr) {
  border: none;
  border-top: 1px solid var(--border);
  margin: 16px 0;
}
</style>
