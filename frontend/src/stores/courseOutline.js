import { ref } from 'vue'
import { defineStore } from 'pinia'
import { courseFetch } from '../lib/courseApi.js'

export const useCourseOutlineStore = defineStore('courseOutline', () => {
  const catalog = ref(null)
  const loading = ref(false)
  const error = ref('')
  const passedIds = ref(new Set())

  function setCatalog(data) {
    if (!data) return
    catalog.value = data
    error.value = ''
  }

  function syncProgress(me) {
    const units = me?.progress?.units || {}
    const next = new Set()
    for (const [id, info] of Object.entries(units)) {
      if (info?.passed) next.add(id)
    }
    passedIds.value = next
  }

  async function ensureCatalog(force = false) {
    if (catalog.value && !force) return catalog.value
    if (loading.value) return catalog.value
    loading.value = true
    error.value = ''
    try {
      const data = await courseFetch('/catalog')
      catalog.value = data
      return data
    } catch (e) {
      error.value = e.message || '無法載入課程綱要'
      return null
    } finally {
      loading.value = false
    }
  }

  return {
    catalog,
    loading,
    error,
    passedIds,
    setCatalog,
    syncProgress,
    ensureCatalog,
  }
})
