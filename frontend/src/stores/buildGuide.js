import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { CHAPTERS, CHECKLIST, GITHUB, HOSTING } from '../lib/buildGuideContent.js'

const DONE_KEY = 'finlab.buildGuide.done'
const TRACKED = {
  github: GITHUB.steps.map(s => s.id),
  hosting: HOSTING.steps.map(s => s.id),
  faq: CHECKLIST.map(c => c.id),
}
const KNOWN_IDS = new Set(Object.values(TRACKED).flat())

function loadDone() {
  try {
    const raw = JSON.parse(localStorage.getItem(DONE_KEY) || '[]')
    return Array.isArray(raw) ? raw.filter(id => KNOWN_IDS.has(id)) : []
  } catch {
    return []
  }
}

export const useBuildGuideStore = defineStore('buildGuide', () => {
  const doneSet = ref(new Set(loadDone()))
  const activeId = ref(CHAPTERS[0].id)
  const scrollRequest = ref({ id: '', seq: 0 })

  function saveDone() {
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify([...doneSet.value]))
    } catch {
      /* 無痕或儲存空間受限時略過寫入 */
    }
  }

  function reloadFromStorage() {
    doneSet.value = new Set(loadDone())
  }

  function isDone(id) {
    return doneSet.value.has(id)
  }

  function toggle(id) {
    const next = new Set(doneSet.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    doneSet.value = next
    saveDone()
  }

  function resetProgress() {
    doneSet.value = new Set()
    saveDone()
  }

  function setActiveId(id) {
    activeId.value = id
  }

  function requestScroll(id) {
    scrollRequest.value = { id, seq: scrollRequest.value.seq + 1 }
  }

  const chapterProgress = computed(() => Object.fromEntries(
    Object.entries(TRACKED).map(([k, ids]) => [k, { done: ids.filter(isDone).length, total: ids.length }]),
  ))

  const overall = computed(() => {
    let done = 0
    let total = 0
    for (const p of Object.values(chapterProgress.value)) {
      done += p.done
      total += p.total
    }
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 }
  })

  return {
    chapters: CHAPTERS,
    doneSet,
    isDone,
    toggle,
    resetProgress,
    reloadFromStorage,
    chapterProgress,
    overall,
    activeId,
    setActiveId,
    scrollRequest,
    requestScroll,
  }
})
