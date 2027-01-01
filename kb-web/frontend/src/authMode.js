import { ref } from 'vue'

// 後端 KB_WEB_PUBLIC=1 時為公開模式：公開領域瀏覽與問答免登入，
// 私密領域（如 gratitude_journal）與資料匯入仍須有效管理員 JWT 或 API Token。
let modePromise = null
let verifiedToken = null

export const isAuthenticated = ref(false)
export const privateLoginOpen = ref(false)

export const DOMAIN_LABELS = {
  gratitude_journal: 'gratitude_journal（感恩日記）',
}

export function formatDomainLabel(domain, isPrivate = false) {
  const base = DOMAIN_LABELS[domain] || domain
  return isPrivate ? `🔒 ${base}` : base
}

export function isPublicMode() {
  if (!modePromise) {
    modePromise = fetch('/api/auth-mode')
      .then((r) => (r.ok ? r.json() : { public: false }))
      .then((d) => d.public === true)
      .catch(() => false)
  }
  return modePromise
}

export async function syncAuthFromStorage() {
  const token = localStorage.getItem('kb_token')
  if (!token) {
    verifiedToken = null
    isAuthenticated.value = false
    return false
  }
  if (verifiedToken === token && isAuthenticated.value) {
    return true
  }
  try {
    const resp = await fetch('/api/auth/status', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (resp.ok) {
      const data = await resp.json()
      if (data.authenticated === true) {
        verifiedToken = token
        isAuthenticated.value = true
        return true
      }
      // Token 已過期或無效，靜默清除避免公開瀏覽異常
      localStorage.removeItem('kb_token')
      verifiedToken = null
      isAuthenticated.value = false
      return false
    }
  } catch {
    // 離線或測試環境未 mock /api/auth/status 時，依本地 token 存在與否維持狀態
  }
  isAuthenticated.value = !!localStorage.getItem('kb_token')
  return isAuthenticated.value
}

export function setAuthToken(token) {
  localStorage.setItem('kb_token', token)
  verifiedToken = token
  isAuthenticated.value = true
}

export function clearAuthToken() {
  localStorage.removeItem('kb_token')
  verifiedToken = null
  isAuthenticated.value = false
}

export function openPrivateLogin() {
  privateLoginOpen.value = true
}

export function closePrivateLogin() {
  privateLoginOpen.value = false
}
