<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Menu, Moon, Sun, User, X, Send, LogOut } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'
import { resolveMediaUrl } from '../utils/format'

const mobileOpen = ref(false)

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
      v-if="appStore.settings?.theme?.announcement_enabled && appStore.settings?.theme?.announcement_text"
      class="announcement-bar"
    >
      <div class="container announcement-inner">
        <span>{{ appStore.settings.theme.announcement_text }}</span>
        <a
          v-if="appStore.settings.theme.announcement_link"
          :href="appStore.settings.theme.announcement_link"
          target="_blank"
          rel="noopener"
          class="announcement-link"
        >
          مشاهده در ایتا ←
        </a>
      </div>
    </div>

    <div class="container nav-inner">
      <RouterLink to="/" class="brand">
        <img v-if="logoUrl" :src="logoUrl" :alt="siteName" class="brand-logo" />
        <img v-else src="/favicon.svg" :alt="siteName" class="brand-logo" />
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
        <button class="icon-btn" title="تغییر تم" @click="appStore.toggleTheme()">
          <Sun v-if="appStore.themeMode === 'dark'" :size="18" />
          <Moon v-else :size="18" />
        </button>

        <a
          v-if="appStore.settings?.contact?.eitaa_channel_url"
          :href="appStore.settings.contact.eitaa_channel_url"
          target="_blank"
          rel="noopener"
          class="btn btn-outline btn-sm eitaa-btn"
        >
          <Send :size="15" />
          <span>ایتا</span>
        </a>

        <template v-if="appStore.user">
          <RouterLink to="/profile" class="btn btn-primary btn-sm">
            <User :size="15" />
            <span>{{ appStore.user.full_name }}</span>
          </RouterLink>
          <button class="icon-btn" title="خروج" @click="appStore.logout()">
            <LogOut :size="17" />
          </button>
        </template>
        <RouterLink v-else to="/auth" class="btn btn-primary btn-sm">
          <User :size="15" />
          <span>ورود / عضویت</span>
        </RouterLink>

        <button class="icon-btn mobile-toggle" @click="mobileOpen = !mobileOpen">
          <X v-if="mobileOpen" :size="20" />
          <Menu v-else :size="20" />
        </button>
      </div>
    </div>

    <div v-if="mobileOpen" class="mobile-drawer">
      <div class="container mobile-links">
        <template v-for="item in visibleLinks" :key="item.id">
          <RouterLink
            v-if="!item.path.startsWith('http')"
            :to="item.path"
            class="mobile-link"
            @click="mobileOpen = false"
          >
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
  background: var(--bg-card);
  border-bottom: 1px solid var(--border-color);
  backdrop-filter: blur(10px);
}
.announcement-bar {
  background: var(--primary);
  color: #fff;
  font-size: 0.84rem;
  padding: 6px 0;
}
.announcement-inner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.announcement-link {
  font-weight: 700;
  color: var(--accent);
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
  width: 40px;
  height: 40px;
  border-radius: 10px;
  object-fit: cover;
}
.brand-badge {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--primary), var(--accent));
  color: #fff;
  font-weight: 800;
  font-size: 1.2rem;
  display: grid;
  place-items: center;
}
.brand-title {
  font-weight: 800;
  font-size: 1.05rem;
}
.brand-sub {
  font-size: 0.76rem;
  color: var(--text-muted);
  direction: ltr;
  text-align: right;
}
.desktop-nav {
  display: flex;
  align-items: center;
  gap: 6px;
}
.nav-link {
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 0.9rem;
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
.btn-sm {
  padding: 7px 12px;
  font-size: 0.85rem;
}
.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-main);
  display: grid;
  place-items: center;
  cursor: pointer;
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
  border-radius: 8px;
  font-weight: 600;
}
.mobile-link:hover {
  background: var(--bg-subtle);
}
@media (max-width: 960px) {
  .desktop-nav,
  .eitaa-btn {
    display: none;
  }
  .mobile-toggle {
    display: grid;
  }
}
</style>
