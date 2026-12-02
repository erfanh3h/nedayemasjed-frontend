import { reactive } from 'vue'
import { PublicApi } from '../services/api'
import type { PublicUser, SiteSettings } from '../types'

interface ToastItem {
  id: number
  message: string
  type: 'success' | 'error' | 'info'
}

const THEME_STORAGE_KEY = 'nedayemasjed_public_theme'

export const appStore = reactive({
  settings: null as SiteSettings | null,
  user: null as PublicUser | null,
  themeMode: (localStorage.getItem(THEME_STORAGE_KEY) as 'light' | 'dark' | null) || 'light',
  loadingInit: true,
  toasts: [] as ToastItem[],

  toast(message: string, type: 'success' | 'error' | 'info' = 'info') {
    const id = Date.now() + Math.random()
    this.toasts.push({ id, message, type })
    setTimeout(() => {
      const idx = this.toasts.findIndex((t) => t.id === id)
      if (idx !== -1) this.toasts.splice(idx, 1)
    }, 4000)
  },

  applyTheme() {
    document.documentElement.setAttribute('data-theme', this.themeMode)
    if (this.settings?.theme && this.themeMode === 'light') {
      document.documentElement.style.setProperty('--primary', this.settings.theme.primary_color || '#0f766e')
      document.documentElement.style.setProperty('--accent', this.settings.theme.accent_color || '#d4a847')
    } else {
      document.documentElement.style.removeProperty('--primary')
      document.documentElement.style.removeProperty('--accent')
    }
    if (this.settings?.site_name) {
      document.title = `${this.settings.site_name} | ${this.settings.site_subtitle || 'پایگاه فرهنگی'}`
    }
  },

  toggleTheme() {
    this.themeMode = this.themeMode === 'dark' ? 'light' : 'dark'
    localStorage.setItem(THEME_STORAGE_KEY, this.themeMode)
    this.applyTheme()
  },

  async init() {
    this.loadingInit = true
    this.applyTheme()
    try {
      this.settings = await PublicApi.getSettings()
      if (!localStorage.getItem(THEME_STORAGE_KEY) && this.settings.theme?.default_mode) {
        this.themeMode = this.settings.theme.default_mode
      }
      this.applyTheme()
    } catch {
      // Fallback gracefully if backend isn't up yet
    }

    if (PublicApi.getToken()) {
      try {
        const res = await PublicApi.getMe()
        this.user = res.user
      } catch {
        PublicApi.setToken(null)
        this.user = null
      }
    }
    this.loadingInit = false
  },

  setSession(token: string, user: PublicUser) {
    PublicApi.setToken(token)
    this.user = user
  },

  logout() {
    PublicApi.setToken(null)
    this.user = null
    this.toast('از حساب کاربری خارج شدید.', 'info')
  },
})
