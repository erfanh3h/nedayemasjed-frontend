<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { LogOut, Menu, Moon, Sun, User, X } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'
import { resolveMediaUrl } from '../utils/format'

const route = useRoute()
const mobileOpen = ref(false)
const hideAnnouncement = ref(false)

watch(
  () => route.fullPath,
  () => {
    mobileOpen.value = false
  },
)

const visibleLinks = computed(() => {
  const links = appStore.settings?.navigation_links || []
  return [...links].filter((l) => l.visible).sort((a, b) => a.order - b.order)
})

const siteName = computed(() => appStore.settings?.site_name || 'ندای مسجد')
const logoUrl = computed(() => resolveMediaUrl(appStore.settings?.logo_url))
</script>

<template>
  <header class="site-header">
    <div
      v-if="!hideAnnouncement && appStore.settings?.theme?.announcement_enabled && appStore.settings?.theme?.announcement_text"
      class="announcement-bar"
    >
      <div class="container announcement-inner">
        <span class="announcement-text">{{ appStore.settings.theme.announcement_text }}</span>
        <div class="announcement-right">
          <a
            v-if="appStore.settings.theme.announcement_link"
            :href="appStore.settings.theme.announcement_link"
            target="_blank"
            rel="noopener"
            class="announcement-link"
          >
            عضویت در ایتا ←
          </a>
          <button class="close-ann" aria-label="بستن اطلاعیه" @click="hideAnnouncement = true">
            <X :size="14" />
          </button>
        </div>
      </div>
    </div>

    <div class="container nav-inner">
      <RouterLink to="/" class="brand">
        <img :src="logoUrl || '/logo.jpg'" :alt="siteName" class="brand-logo" />
        <div>
          <div class="brand-title">{{ siteName }}</div>
          <div class="brand-sub">{{ appStore.settings?.contact?.eitaa_id || '@nedayemasjed' }}</div>
        </div>
      </RouterLink>

      <nav class="desktop-nav">
        <template v-for="item in visibleLinks" :key="item.id">
          <a
            v-if="item.open_new_tab || item.path.startsWith('http')"
            :href="item.path"
            target="_blank"
            rel="noopener"
            class="nav-link"
          >
            {{ item.label }}
          </a>
          <RouterLink v-else :to="item.path" class="nav-link" active-class="nav-active">
            {{ item.label }}
          </RouterLink>
        </template>
      </nav>

      <div class="header-actions">
        <button class="icon-btn" title="تغییر تم روشن/تاریک" @click="appStore.toggleTheme()">
          <Sun v-if="appStore.themeMode === 'dark'" :size="18" />
          <Moon v-else :size="18" />
        </button>

        <template v-if="appStore.user">
          <RouterLink to="/profile" class="btn btn-primary btn-sm">
            <User :size="15" />
            <span>{{ appStore.user.full_name }}</span>
          </RouterLink>
          <button class="icon-btn" title="خروج از حساب" @click="appStore.logout()">
            <LogOut :size="16" />
          </button>
        </template>
        <RouterLink v-else to="/auth" class="btn btn-primary btn-sm">
          <User :size="15" />
          <span>ورود / عضویت</span>
        </RouterLink>

        <button class="icon-btn mobile-toggle" aria-label="منو" @click="mobileOpen = !mobileOpen">
          <X v-if="mobileOpen" :size="20" />
          <Menu v-else :size="20" />
        </button>
      </div>
    </div>

    <div v-if="mobileOpen" class="mobile-drawer">
      <div class="container mobile-links">
        <template v-for="item in visibleLinks" :key="item.id">
          <RouterLink v-if="!item.path.startsWith('http')" :to="item.path" class="mobile-link" active-class="mobile-active">
            {{ item.label }}
          </RouterLink>
          <a v-else :href="item.path" target="_blank" rel="noopener" class="mobile-link">
            {{ item.label }}
          </a>
        </template>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: color-mix(in srgb, var(--bg-card) 92%, transparent);
  border-bottom: 1px solid var(--border-color);
  backdrop-filter: blur(12px);
}
.announcement-bar {
  background: linear-gradient(90deg, var(--primary), #0b5a54);
  color: #fff;
  font-size: 0.82rem;
  padding: 6px 0;
}
.announcement-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.announcement-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.announcement-link {
  font-weight: 700;
  color: var(--accent);
}
.close-ann {
  background: rgba(255, 255, 255, 0.14);
  border: none;
  color: #fff;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  cursor: pointer;
}
.nav-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 68px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}
.brand-logo {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  object-fit: cover;
  box-shadow: var(--shadow-sm);
}
.brand-title {
  font-weight: 800;
  font-size: 1.05rem;
  line-height: 1.2;
}
.brand-sub {
  font-size: 0.75rem;
  color: var(--text-muted);
  direction: ltr;
  text-align: right;
}
.desktop-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}
.nav-link {
  padding: 7px 12px;
  border-radius: 9px;
  font-size: 0.89rem;
  font-weight: 600;
  color: var(--text-muted);
  transition: all 0.15s;
}
.nav-link:hover,
.nav-active {
  color: var(--primary);
  background: var(--primary-soft);
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-main);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 0.15s;
}
.icon-btn:hover {
  background: var(--bg-subtle);
}
.mobile-toggle {
  display: none;
}
.mobile-drawer {
  border-top: 1px solid var(--border-color);
  padding: 12px 0;
  background: var(--bg-card);
}
.mobile-links {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.mobile-link {
  padding: 10px 12px;
  border-radius: 10px;
  font-weight: 600;
}
.mobile-link:hover,
.mobile-active {
  background: var(--primary-soft);
  color: var(--primary);
}
@media (max-width: 980px) {
  .desktop-nav {
    display: none;
  }
  .mobile-toggle {
    display: grid;
  }
}
</style>
