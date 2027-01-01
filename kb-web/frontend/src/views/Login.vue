<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import api from '../api.js'
import { setAuthToken } from '../authMode.js'

const password = ref('')
const error = ref('')
const loading = ref(false)
const route = useRoute()
const router = useRouter()

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const { data } = await api.post('/login', { password: password.value })
    setAuthToken(data.token)
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/'
    router.push(redirect)
  } catch (e) {
    error.value = e.response?.status === 429
      ? (e.response?.data?.detail || '登入失敗次數過多，請稍後再試')
      : '密碼錯誤'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-screen">
    <form class="card login-card" @submit.prevent="submit">
      <div class="brand">
        <span class="brand-dot"></span>
        知識庫 · 私密登入
      </div>
      <p class="subtitle">輸入管理員密碼以解鎖私密領域與匯入功能</p>
      <div class="field">
        <input v-model="password" type="password" placeholder="管理員密碼" autofocus />
      </div>
      <button type="submit" :disabled="!password || loading" style="width: 100%">
        {{ loading ? '驗證中…' : '🔒 登入解鎖' }}
      </button>
      <p v-if="error" class="error-text">{{ error }}</p>
      <router-link to="/" class="back-public">← 返回公開知識庫</router-link>
    </form>
  </div>
</template>

<style scoped>
.login-screen {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.login-card {
  width: 100%;
  max-width: 380px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 19px;
  margin-bottom: 8px;
}

.brand-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 8px var(--accent);
}

.subtitle {
  font-size: 14.5px;
  margin-bottom: 20px;
}

.back-public {
  display: block;
  margin-top: 14px;
  text-align: center;
  font-size: 14.5px;
  color: var(--text-dim);
}

.back-public:hover {
  color: var(--accent);
}
</style>
