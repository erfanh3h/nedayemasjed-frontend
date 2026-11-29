<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { ArrowLeft, LogOut, Menu, Moon, Sun, User, X } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'
import { resolveMediaUrl } from '../utils/format'

const route = useRoute()
const mobileOpen = ref(false)

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
  },
)

const visibleLinks = computed(() => {
  const links = appStore.settings?.navigation_links || []
  const sorted = [...links].filter((l) => l.visible).sort((a, b) => a.order - b.order)
  if (sorted.length > 0) return sorted
  return [
    { id: 'home', label: 'خانه', path: '/', visible: true, open_new_tab: false, order: 1 },
    { id: 'news', label: 'اخبار', path: '/news', visible: true, open_new_tab: false, order: 2 },
    { id: 'events', label: 'رویدادها', path: '/events', visible: true, open_new_tab: false, order: 3 },
    { id: 'donations', label: 'نذورات', path: '/donations', visible: true, open_new_tab: false, order: 4 },
    { id: 'quran', label: 'قرآن و ادعیه', path: '/quran', visible: true, open_new_tab: false, order: 5 },
    { id: 'youth', label: 'نوجوانان', path: '/youth', visible: true, open_new_tab: false, order: 6 },
    { id: 'basij', label: 'بسیج', path: '/basij', visible: true, open_new_tab: false, order: 7 },
    { id: 'qa', label: 'پرسش و پاسخ', path: '/qa', visible: true, open_new_tab: false, order: 8 },
  ]
})

const youthEnabled = computed(() => appStore.settings?.features?.youth_enabled !== false)
const basijEnabled = computed(() => appStore.settings?.features?.basij_enabled !== false)

const navItems = computed(() => {
  const list = [...visibleLinks.value]
  if (youthEnabled.value && !list.some((i) => i.path === '/youth')) {
    list.push({ id: 'hub_youth', label: 'نوجوانان', path: '/youth', visible: true, open_new_tab: false, order: 90 })
  }
  if (basijEnabled.value && !list.some((i) => i.path === '/basij')) {
    list.push({ id: 'hub_basij', label: 'بسیج', path: '/basij', visible: true, open_new_tab: false, order: 91 })
  }
  return list
})

const highlights = computed(() => appStore.settings?.resolved_header_highlights || [])
const announcement = computed(() => {
  const th = appStore.settings?.theme
  if (!th?.announcement_enabled || !th?.announcement_text) return null
  return { text: th.announcement_text, link: th.announcement_link || '' }
})

const siteName = computed(() => appStore.settings?.site_name || 'ندای مسجد')
const logoUrl = computed(() => resolveMediaUrl(appStore.settings?.logo_url))

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && mobileOpen.value) {
    mobileOpen.value = false
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <!-- Compact Single-Row Sticky Header (3-Zone Top Bar Contract) -->
  <header class="site-header">
    <div class="container header-inner">
      <!-- Zone 1: Clean Single-Line Brand Wordmark -->
      <RouterLink to="/" class="brand-link" :title="siteName">
        <img :src="logoUrl || '/logo.jpg'" :alt="siteName" class="brand-logo" />
        <span class="brand-title">{{ siteName }}</span>
      </RouterLink>

      <!-- Zone 2: Clean Typographic Single-Line Navigation -->
      <nav class="desktop-nav" aria-label="منوی اصلی سایت">
        <template v-for="item in navItems" :key="item.id">
          <a
            v-if="item.open_new_tab || item.path.startsWith('http')"
            :href="item.path"
            target="_blank"
            rel="noopener"
            class="nav-link"
          >
            {{ item.label }}
          </a>
          <RouterLink
            v-else
            :to="item.path"
            class="nav-link"
            :class="{ 'nav-active': item.path === '/' ? route.path === '/' : route.path.startsWith(item.path) }"
          >
            {{ item.label }}
          </RouterLink>
        </template>
      </nav>

      <!-- Zone 3: Theme + Primary Account Action -->
      <div class="header-actions">
        <button
          class="icon-btn"
          type="button"
          :title="appStore.themeMode === 'dark' ? 'حالت روشن' : 'حالت تیره'"
          :aria-label="appStore.themeMode === 'dark' ? 'حالت روشن' : 'حالت تیره'"
          @click="appStore.toggleTheme()"
        >
          <Sun v-if="appStore.themeMode === 'dark'" :size="17" />
          <Moon v-else :size="17" />
        </button>

        <template v-if="appStore.user">
          <RouterLink to="/profile" class="btn btn-primary btn-sm user-btn" :title="appStore.user.full_name">
            <User :size="15" />
            <span class="user-name-text">{{ appStore.user.full_name }}</span>
          </RouterLink>
          <button
            class="icon-btn logout-btn"
            type="button"
            title="خروج از حساب"
            aria-label="خروج از حساب"
            @click="appStore.logout()"
          >
            <LogOut :size="16" />
          </button>
        </template>

        <RouterLink v-else to="/auth" class="btn btn-primary btn-sm user-btn">
          <User :size="15" />
          <span>ورود / عضویت</span>
        </RouterLink>

        <button
          class="icon-btn mobile-toggle"
          type="button"
          :aria-expanded="mobileOpen"
          aria-label="باز کردن منوی ناوبری"
          @click="mobileOpen = !mobileOpen"
        >
          <X v-if="mobileOpen" :size="20" />
          <Menu v-else :size="20" />
        </button>
      </div>
    </div>
  </header>

  <!-- Non-Sticky Editorial Notice / Admin Highlights Ribbon -->
  <div v-if="announcement || highlights.length" class="editorial-ribbon">
    <div class="container ribbon-inner">
      <template v-if="announcement">
        <RouterLink v-if="announcement.link && !announcement.link.startsWith('http')" :to="announcement.link" class="ribbon-announcement">
          <span class="ribbon-kicker">اطلاعیه</span>
          <span>{{ announcement.text }}</span>
          <ArrowLeft :size="13" />
        </RouterLink>
        <span v-else class="ribbon-announcement">
          <span class="ribbon-kicker">اطلاعیه</span>
          <span>{{ announcement.text }}</span>
        </span>
      </template>

      <div v-if="highlights.length" class="ribbon-highlights">
        <span class="ribbon-kicker">برگزیده‌ها</span>
        <template v-for="(hl, idx) in highlights" :key="hl.id">
          <span v-if="idx > 0" class="meta-sep" aria-hidden="true">·</span>
          <a v-if="hl.url.startsWith('http')" :href="hl.url" target="_blank" rel="noopener" class="hl-link">
            <span class="hl-tag">{{ hl.badge }}</span>
            <span>{{ hl.title }}</span>
          </a>
          <RouterLink v-else :to="hl.url" class="hl-link">
            <span class="hl-tag">{{ hl.badge }}</span>
            <span>{{ hl.title }}</span>
          </RouterLink>
        </template>
      </div>
    </div>
  </div>

  <!-- Mobile Navigation Drawer with Scrim -->
  <div v-if="mobileOpen" class="mobile-backdrop" aria-hidden="true" @click="mobileOpen = false" />
  <aside v-if="mobileOpen" class="mobile-drawer" aria-label="منوی موبایل">
    <div class="drawer-head">
      <div class="brand-link">
        <img :src="logoUrl || '/logo.jpg'" :alt="siteName" class="brand-logo" />
        <span class="brand-title">{{ siteName }}</span>
      </div>
      <button type="button" class="icon-btn" aria-label="بستن منو" @click="mobileOpen = false">
        <X :size="19" />
      </button>
    </div>
    <nav class="mobile-links">
      <template v-for="item in navItems" :key="item.id">
        <RouterLink
          v-if="!item.path.startsWith('http')"
          :to="item.path"
          class="mobile-link"
          :class="{ 'mobile-active': item.path === '/' ? route.path === '/' : route.path.startsWith(item.path) }"
        >
          {{ item.label }}
        </RouterLink>
        <a v-else :href="item.path" target="_blank" rel="noopener" class="mobile-link">
          {{ item.label }}
        </a>
      </template>
    </nav>
  </aside>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 120;
  height: 64px;
  display: flex;
  align-items: center;
  background: color-mix(in srgb, var(--bg-card) 94%, transparent);
  border-bottom: 1px solid var(--border-color);
  backdrop-filter: blur(14px);
}

.header-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  white-space: nowrap;
  flex-shrink: 0;
}

.brand-logo {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  object-fit: cover;
  border: 1px solid var(--border-color);
  flex-shrink: 0;
}

.brand-title {
  font-size: 1.04rem;
  font-weight: 800;
  letter-spacing: -0.015em;
  color: var(--text-main);
  white-space: nowrap;
}

.desktop-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  min-width: 0;
}

.desktop-nav::-webkit-scrollbar {
  display: none;
}

.nav-link {
  position: relative;
  padding: 8px 11px;
  font-size: 0.87rem;
  font-weight: 600;
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
  border-radius: 8px;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.nav-link:hover {
  color: var(--text-main);
  background: var(--bg-subtle);
}

.nav-active {
  color: var(--primary);
  font-weight: 700;
}

.nav-active::after {
  content: '';
  position: absolute;
  right: 11px;
  left: 11px;
  bottom: 1px;
  height: 2px;
  border-radius: 2px;
  background: var(--primary);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.user-btn {
  min-height: 38px;
}

.user-name-text {
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.icon-btn {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  color: var(--text-main);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.icon-btn:hover {
  background: var(--bg-subtle);
  border-color: var(--border-strong);
}

.logout-btn:hover {
  color: var(--danger);
  border-color: color-mix(in srgb, var(--danger) 40%, transparent);
}

.mobile-toggle {
  display: none;
}

/* Non-Sticky Editorial Ribbon */
.editorial-ribbon {
  background: var(--bg-subtle);
  border-bottom: 1px solid var(--border-color);
  padding: 8px 0;
}

.ribbon-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 0.82rem;
}

.ribbon-announcement,
.ribbon-highlights {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  max-width: 100%;
}

.ribbon-kicker {
  font-weight: 800;
  color: var(--primary);
  white-space: nowrap;
}

.hl-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  color: var(--text-main);
  font-weight: 600;
}

.hl-link:hover {
  color: var(--primary);
}

.hl-tag {
  color: var(--accent);
  font-weight: 800;
  font-size: 0.76rem;
}

/* Mobile Drawer */
.mobile-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(3px);
  z-index: 190;
}

.mobile-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(300px, 84vw);
  background: var(--bg-card);
  border-left: 1px solid var(--border-color);
  z-index: 200;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--shadow-md);
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-color);
}

.mobile-links {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
}

.mobile-link {
  min-height: 44px;
  display: flex;
  align-items: center;
  padding: 0 14px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.94rem;
  color: var(--text-main);
}

.mobile-link:hover,
.mobile-active {
  background: var(--primary-soft);
  color: var(--primary);
  font-weight: 700;
}

@media (max-width: 1024px) {
  .desktop-nav {
    display: none;
  }
  .mobile-toggle {
    display: grid;
    width: 42px;
    height: 42px;
  }
  .site-header {
    height: 60px;
  }
}

@media (max-width: 640px) {
  .editorial-ribbon {
    padding: 6px 0;
  }
  .ribbon-inner {
    gap: 6px;
    font-size: 0.78rem;
  }
}

@media (max-width: 560px) {
  .user-name-text {
    max-width: 74px;
  }
}
</style>
