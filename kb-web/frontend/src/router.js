import { createRouter, createWebHistory } from 'vue-router'
import Login from './views/Login.vue'
import Notebooks from './views/Notebooks.vue'
import NotebookDetail from './views/NotebookDetail.vue'
import Import from './views/Import.vue'
import Ask from './views/Ask.vue'
import PatentReport from './views/PatentReport.vue'
import PatentPlan from './views/PatentPlan.vue'
import PatentReview from './views/PatentReview.vue'
import { isPublicMode } from './authMode'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', component: Login },
    { path: '/', component: Notebooks },
    { path: '/notebooks/:domain', component: NotebookDetail },
    { path: '/import', component: Import },
    { path: '/ask', component: Ask },
    { path: '/patent-plan', component: PatentPlan },
    { path: '/patent-report', component: PatentReport },
    { path: '/patent-review', component: PatentReview },
  ],
})

router.beforeEach(async (to) => {
  const hasToken = !!localStorage.getItem('kb_token')
  if (await isPublicMode()) {
    // 公開模式下：未登入者不可直接進入 /import，導回首頁；已登入者可正常使用匯入與私密領域
    if (to.path === '/import' && !hasToken) return '/'
    return
  }
  if (to.path !== '/login' && !hasToken) {
    return '/login'
  }
})

export default router
