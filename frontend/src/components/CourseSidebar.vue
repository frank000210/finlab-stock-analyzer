<template>
  <div v-if="mobileOpen" class="sidebar-backdrop" @click="closeMobile"></div>

  <aside
    class="course-sidebar"
    :class="{ collapsed, 'mobile-open': mobileOpen }"
    aria-label="課程綱要導覽"
    data-testid="course-sidebar"
  >
    <div class="sidebar-header">
      <router-link v-if="mode === 'learn'" to="/learn" class="course-brand" @click="closeMobile">
        <GraduationCap :size="18" class="brand-ico" aria-hidden="true" />
        <span v-if="showFull" class="brand-copy">
          <strong>學習中心</strong>
          <small>AI Agent 到 Claude Code</small>
        </span>
      </router-link>
      <a
        v-else
        href="#overview"
        class="course-brand"
        @click.prevent="selectChapter(buildGuide.chapters[0].id)"
      >
        <Hammer :size="18" class="brand-ico" aria-hidden="true" />
        <span v-if="showFull" class="brand-copy">
          <strong>從零開始建站教學</strong>
          <small>給非 IT 人員的實戰指南</small>
        </span>
      </a>

      <button
        type="button"
        class="collapse-btn"
        @click="toggleCollapsed"
        :title="collapsed ? '展開課程綱要' : '收合課程綱要'"
        aria-label="收合或展開課程綱要"
      >
        <ChevronRight v-if="collapsed" :size="14" />
        <ChevronLeft v-else :size="14" />
      </button>
    </div>

    <!-- 課程 03：學習中心綱要 -->
    <template v-if="mode === 'learn'">
      <nav class="course-nav" aria-label="課程綱要" data-testid="course-outline">
        <div class="outline-top">
          <router-link
            to="/learn"
            class="course-nav-item"
            exact-active-class="active"
            :title="!showFull ? '課程總覽' : ''"
            @click="closeMobile"
          >
            <BookOpen :size="15" class="nav-ico" aria-hidden="true" />
            <span v-if="showFull" class="nav-label">課程總覽</span>
          </router-link>
          <router-link
            to="/learn/placement"
            class="course-nav-item"
            active-class="active"
            :title="!showFull ? '程度檢測（12 題）' : ''"
            @click="closeMobile"
          >
            <Compass :size="15" class="nav-ico" aria-hidden="true" />
            <span v-if="showFull" class="nav-label">程度檢測（12 題）</span>
          </router-link>
        </div>

        <p v-if="courseOutline.error && showFull" class="outline-msg">{{ courseOutline.error }}</p>
        <p v-else-if="courseOutline.loading && !stages.length && showFull" class="outline-msg">載入課程綱要…</p>

        <div v-for="stage in stages" :key="stage.id" class="outline-stage">
          <div v-if="showFull" class="stage-heading">{{ stage.title }}</div>
          <router-link
            v-for="unit in unitsOf(stage.id)"
            :key="unit.id"
            :to="`/learn/u/${unit.id}`"
            class="course-nav-item unit-link"
            active-class="active"
            :title="!showFull ? `${unit.code} ${unit.title}` : ''"
            @click="closeMobile"
          >
            <span class="unit-code">{{ unit.code }}</span>
            <span v-if="showFull" class="nav-label">{{ unit.title }}</span>
            <span v-if="showFull && courseOutline.passedIds.has(unit.id)" class="unit-done" aria-label="已完成">✓</span>
          </router-link>
        </div>
      </nav>
    </template>

    <!-- 課程 04：建站教學章節綱要與進度 -->
    <template v-else>
      <nav class="course-nav" aria-label="本頁章節" data-testid="toc">
        <div v-if="showFull" class="guide-progress" data-testid="overall-progress">
          <div class="progress-head">
            <span>我的進度</span>
            <b>{{ buildGuide.overall.done }} / {{ buildGuide.overall.total }}</b>
          </div>
          <div
            class="progress-bar"
            role="progressbar"
            aria-label="完成進度"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="buildGuide.overall.pct"
          >
            <i :style="{ width: buildGuide.overall.pct + '%' }"></i>
          </div>
          <button
            v-if="buildGuide.overall.done"
            type="button"
            class="reset-link"
            data-testid="reset-progress"
            @click="buildGuide.resetProgress()"
          >
            清除勾選
          </button>
        </div>

        <div v-if="showFull" class="stage-heading">課程綱要（8 章）</div>
        <ol class="chapter-list">
          <li v-for="(c, i) in buildGuide.chapters" :key="c.id">
            <a
              :href="'#' + c.id"
              data-testid="toc-link"
              class="course-nav-item chapter-link"
              :class="{ active: buildGuide.activeId === c.id }"
              :aria-current="buildGuide.activeId === c.id ? 'true' : undefined"
              :title="!showFull ? `${i + 1}. ${c.title}` : ''"
              @click.prevent="selectChapter(c.id)"
            >
              <span class="chapter-no">{{ i + 1 }}</span>
              <span v-if="showFull" class="nav-label">{{ c.title }}</span>
              <span v-if="showFull && c.track" class="chapter-prog">
                {{ buildGuide.chapterProgress[c.id].done }}/{{ buildGuide.chapterProgress[c.id].total }}
              </span>
            </a>
          </li>
        </ol>
      </nav>
    </template>

    <div class="course-footer" v-if="showFull">
      <router-link v-if="mode === 'learn'" to="/build-guide" class="footer-switch-link" @click="closeMobile">
        <Hammer :size="14" aria-hidden="true" />
        <span>切換：從零開始建站教學</span>
      </router-link>
      <router-link v-else to="/learn" class="footer-switch-link" @click="closeMobile">
        <GraduationCap :size="14" aria-hidden="true" />
        <span>切換：學習中心課程</span>
      </router-link>

      <a v-if="portfolioUrl" :href="portfolioUrl" class="footer-portfolio-link">
        <ArrowLeft :size="14" aria-hidden="true" />
        <span>回公開作品集</span>
      </a>
    </div>
  </aside>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Compass, GraduationCap, Hammer,
} from 'lucide-vue-next'
import { useCourseOutlineStore } from '../stores/courseOutline.js'
import { useBuildGuideStore } from '../stores/buildGuide.js'

const props = defineProps({
  mode: { type: String, required: true },
  mobileOpen: { type: Boolean, default: false },
})
const emit = defineEmits(['update:mobileOpen'])

const route = useRoute()
const courseOutline = useCourseOutlineStore()
const buildGuide = useBuildGuideStore()

const COLLAPSE_KEY = 'finlab_course_sidebar_collapsed'
const collapsed = ref(localStorage.getItem(COLLAPSE_KEY) === '1')
const showFull = computed(() => !collapsed.value || props.mobileOpen)

function toggleCollapsed() {
  collapsed.value = !collapsed.value
  try { localStorage.setItem(COLLAPSE_KEY, collapsed.value ? '1' : '0') } catch {}
}

function closeMobile() {
  if (props.mobileOpen) emit('update:mobileOpen', false)
}

watch(() => route.path, closeMobile)

const stages = computed(() => courseOutline.catalog?.stages || [])
function unitsOf(stageId) {
  return (courseOutline.catalog?.units || []).filter(u => u.stage === stageId)
}

function selectChapter(id) {
  buildGuide.requestScroll(id)
  closeMobile()
}

const portfolioUrl = computed(() => {
  if (typeof window === 'undefined') return ''
  const host = window.location.hostname || ''
  if (host.startsWith('finlab.')) {
    return `${window.location.protocol}//${host.slice(7)}/portfolio/`
  }
  return ''
})

onMounted(() => {
  if (props.mode === 'learn') {
    courseOutline.ensureCatalog()
  }
})
watch(() => props.mode, (next) => {
  if (next === 'learn') courseOutline.ensureCatalog()
})
</script>

<style scoped>
.sidebar-backdrop {
  display: none;
}

.course-sidebar {
  --sidebar-w: 256px;
  --sidebar-w-collapsed: 60px;
  width: var(--sidebar-w);
  flex-shrink: 0;
  height: 100vh;
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-secondary);
  border-right: 1px solid var(--border-color);
  overflow: hidden;
  transition: width 0.18s ease;
  z-index: 250;
}
.course-sidebar.collapsed {
  width: var(--sidebar-w-collapsed);
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px;
  border-bottom: 1px solid var(--border-color);
  flex-shrink: 0;
}

.course-brand {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  text-decoration: none;
  color: var(--text-primary);
}
.brand-ico {
  flex-shrink: 0;
  color: var(--accent-blue);
}
.brand-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}
.brand-copy strong {
  font-size: 0.9rem;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.brand-copy small {
  font-size: 0.72rem;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.collapse-btn {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.collapse-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.course-nav {
  flex: 1;
  overflow-y: auto;
  padding: 10px 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.outline-top {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 8px;
  margin-bottom: 4px;
  border-bottom: 1px dashed var(--border-color);
}

.outline-stage {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
}

.stage-heading {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--text-muted);
  padding: 4px 8px 2px;
  letter-spacing: 0.04em;
}

.outline-msg {
  font-size: 0.8rem;
  color: var(--text-muted);
  padding: 6px 8px;
  margin: 0;
}

.chapter-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.course-nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 8px;
  text-decoration: none;
  color: var(--text-secondary);
  font-size: 0.83rem;
  line-height: 1.35;
}
.course-nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.course-nav-item.active,
.course-nav-item.router-link-active {
  background: color-mix(in srgb, var(--blue) 14%, transparent);
  color: var(--accent-blue);
  font-weight: 600;
}

.nav-ico {
  flex-shrink: 0;
}

.unit-code,
.chapter-no {
  flex-shrink: 0;
  min-width: 24px;
  text-align: center;
  padding: 1px 4px;
  border-radius: 5px;
  background: var(--bg-well);
  color: var(--accent-cyan);
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 0.72rem;
  font-weight: 700;
}

.nav-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.unit-done {
  flex-shrink: 0;
  font-size: 0.76rem;
  font-weight: 700;
  color: var(--down);
}

.chapter-prog {
  flex-shrink: 0;
  font-size: 0.72rem;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.guide-progress {
  padding: 10px;
  margin-bottom: 8px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.progress-head {
  display: flex;
  justify-content: space-between;
  font-size: 0.78rem;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}
.progress-head b {
  color: var(--text-primary);
}

.progress-bar {
  height: 6px;
  background: var(--bg-well);
  border-radius: 999px;
  overflow: hidden;
}
.progress-bar i {
  display: block;
  height: 100%;
  background: var(--accent-blue);
  border-radius: 999px;
  transition: width 0.25s ease;
}

.reset-link {
  align-self: flex-start;
  background: none;
  border: none;
  padding: 0;
  font-size: 0.74rem;
  color: var(--text-muted);
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}
.reset-link:hover {
  color: var(--text-primary);
}

.course-sidebar.collapsed .course-nav-item {
  justify-content: center;
}

.course-footer {
  padding: 10px;
  border-top: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex-shrink: 0;
}

.footer-switch-link,
.footer-portfolio-link {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 10px;
  border-radius: 8px;
  text-decoration: none;
  font-size: 0.8rem;
  color: var(--text-secondary);
  background: var(--bg-well);
  border: 1px solid var(--border-color);
}
.footer-switch-link:hover,
.footer-portfolio-link:hover {
  background: var(--bg-hover);
  color: var(--accent-blue);
  border-color: var(--accent-blue);
}

@media (max-width: 1024px) {
  .collapse-btn {
    display: none;
  }
  .course-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    width: 272px;
    transform: translateX(-100%);
    visibility: hidden;
    pointer-events: none;
    box-shadow: 0 0 0 rgba(0, 0, 0, 0);
  }
  .course-sidebar.collapsed {
    width: 272px;
  }
  .course-sidebar.mobile-open {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
    box-shadow: 10px 0 40px rgba(0, 0, 0, 0.5);
  }
  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(2, 6, 23, 0.55);
    z-index: 240;
  }
}

@media print {
  .course-sidebar,
  .sidebar-backdrop {
    display: none !important;
  }
}
</style>
