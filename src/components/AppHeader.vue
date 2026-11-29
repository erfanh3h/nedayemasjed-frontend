<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { LogOut, Menu, Moon, Shield, Sparkles, Sun, User, Users, X } from 'lucide-vue-next'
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
  return [...links].filter((l) => l.visible).sort((a, b) => a.order - b.order)
})

const highlights = computed(() => appStore.settings?.resolved_header_highlights || [])
const siteName = computed(() => appStore.settings?.site_name || 'ندای مسجد')
const siteSubtitle = computed(() => appStore.settings?.site_subtitle || 'پایگاه فرهنگی و اطلاع‌رسانی مسجد')
const logoUrl = computed(() => resolveMediaUrl(appStore.settings?.logo_url))
const youthEnabled = computed(() => appStore.settings?.features?.youth_enabled !== false)
const basijEnabled = computed(() => appStore.settings?.features?.basij_enabled !== false)
</script>

<template>
  <header class="site-header">
    <!-- Tier 1: Brand Identity, Community Hubs (Youth / Basij) & User Actions -->
    <div class="header-top">
      <div class="container top-inner">
        <div class="brand-cluster">
          <RouterLink to="/" class="brand-link" :title="siteName">
            <img :src="logoUrl || '/logo.jpg'" :alt="siteName" class="brand-logo" />
            <div class="brand-text">
              <strong class="brand-title">{{ siteName }}</strong>
              <span class="brand-sub">{{ siteSubtitle }}</span>
            </div>
          </RouterLink>

          <div class="hub-pills">
            <RouterLink v-if="youthEnabled" to="/youth" class="hub-pill youth-pill" active-class="youth-active">
              <Users :size="14" />
              <span>نوجوانان</span>
            </RouterLink>
            <RouterLink v-if="basijEnabled" to="/basij" class="hub-pill basij-pill" active-class="basij-active">
              <Shield :size="14" />
              <span>بسیج</span>
            </RouterLink>
          </div>
        </div>

        <div class="header-actions">
          <button
            class="icon-btn"
            type="button"
            title="تغییر تم روشن/تاریک"
            aria-label="تغییر تم"
            @click="appStore.toggleTheme()"
          >
            <Sun v-if="appStore.themeMode === 'dark'" :size="17" />
            <Moon v-else :size="17" />
          </button>

          <template v-if="appStore.user">
            <RouterLink
              to="/profile"
              class="btn btn-primary btn-sm user-profile-btn"
              :title="appStore.user.full_name"
            >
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
          <RouterLink v-else to="/auth" class="btn btn-primary btn-sm user-profile-btn">
            <User :size="15" />
            <span>ورود / عضویت</span>
          </RouterLink>

          <button
            class="icon-btn mobile-toggle"
            type="button"
            aria-label="باز کردن منو"
            @click="mobileOpen = !mobileOpen"
          >
            <X v-if="mobileOpen" :size="20" />
            <Menu v-else :size="20" />
          </button>
        </div>
      </div>
    </div>

    <!-- Tier 2: Dedicated Desktop Navigation Strip (zero crowding or overlap) -->
    <div class="nav-strip">
      <nav class="container desktop-nav" aria-label="منوی اصلی سایت">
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
    </div>

    <!-- Tier 3 (Optional): Admin-Pinned Urgent / Important Highlights -->
    <div v-if="highlights.length" class="highlights-bar">
      <div class="container highlights-inner">
        <span class="hl-label"><Sparkles :size="13" /> برگزیده‌ها:</span>
        <div class="hl-scroll">
          <template v-for="hl in highlights" :key="hl.id">
            <a v-if="hl.url.startsWith('http')" :href="hl.url" target="_blank" rel="noopener" class="hl-chip">
              <span class="hl-badge">{{ hl.badge }}</span>
              <span>{{ hl.title }}</span>
            </a>
            <RouterLink v-else :to="hl.url" class="hl-chip">
              <span class="hl-badge">{{ hl.badge }}</span>
              <span>{{ hl.title }}</span>
            </RouterLink>
          </template>
        </div>
      </div>
    </div>

    <!-- Mobile / Tablet Navigation Drawer -->
    <div v-if="mobileOpen" class="mobile-drawer">
      <div class="container mobile-links">
        <div class="mobile-hubs">
          <RouterLink v-if="youthEnabled" to="/youth" class="hub-pill youth-pill" active-class="youth-active">
            <Users :size="14" /> بخش ویژه نوجوانان
          </RouterLink>
          <RouterLink v-if="basijEnabled" to="/basij" class="hub-pill basij-pill" active-class="basij-active">
            <Shield :size="14" /> پایگاه مقاومت بسیج
          </RouterLink>
        </div>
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
  background: color-mix(in srgb, var(--bg-card) 96%, transparent);
  border-bottom: 1px solid var(--border-color);
  backdrop-filter: blur(14px);
}

/* Tier 1 */
.header-top {
  padding-block: 8px;
}
.top-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 46px;
}
.brand-cluster {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.brand-link {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex-shrink: 0;
}
.brand-logo {
  width: 42px;
  height: 42px;
  border-radius: 11px;
  object-fit: cover;
  box-shadow: var(--shadow-sm);
  flex-shrink: 0;
}
.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}
.brand-title {
  font-size: 1.02rem;
  font-weight: 800;
  color: var(--text-main);
  white-space: nowrap;
}
.brand-sub {
  font-size: 0.74rem;
  color: var(--text-muted);
  white-space: nowrap;
  max-width: 240px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hub-pills {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.hub-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 800;
  transition: all 0.16s ease;
  white-space: nowrap;
}
.youth-pill {
  background: var(--accent-soft);
  color: #8c5e04;
  border: 1px solid rgba(212, 168, 71, 0.38);
}
[data-theme='dark'] .youth-pill { color: var(--accent); }
.youth-pill:hover, .youth-active {
  background: var(--accent);
  color: #141108;
}
.basij-pill {
  background: var(--primary-soft);
  color: var(--primary);
  border: 1px solid rgba(15, 118, 110, 0.35);
}
.basij-pill:hover, .basij-active {
  background: var(--primary);
  color: #ffffff;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.user-profile-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  flex-shrink: 0;
}
.user-name-text {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 0.15s;
}
.icon-btn:hover { background: var(--bg-subtle); }
.logout-btn:hover { color: var(--danger); border-color: rgba(220, 38, 38, 0.3); }
.mobile-toggle { display: none; }

/* Tier 2: Dedicated Navigation Strip */
.nav-strip {
  border-top: 1px solid var(--border-color);
  background: color-mix(in srgb, var(--bg-subtle) 55%, var(--bg-card));
}
.desktop-nav {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 4px;
  padding-block: 5px;
  overflow-x: auto;
  scrollbar-width: none;
}
.desktop-nav::-webkit-scrollbar { display: none; }
.nav-link {
  position: relative;
  padding: 6px 11px;
  border-radius: 9px;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.15s ease;
}
.nav-link:hover {
  color: var(--primary);
  background: var(--bg-card);
}
.nav-active {
  color: var(--primary);
  background: var(--bg-card);
  font-weight: 700;
  box-shadow: var(--shadow-sm);
}

/* Tier 3: Highlights Bar */
.highlights-bar {
  background: var(--bg-subtle);
  border-top: 1px solid var(--border-color);
  padding: 5px 0;
}
.highlights-inner {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow: hidden;
}
.hl-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.78rem;
  font-weight: 800;
  color: var(--primary);
  white-space: nowrap;
  flex-shrink: 0;
}
.hl-scroll {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}
.hl-scroll::-webkit-scrollbar { display: none; }
.hl-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  font-size: 0.78rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  transition: border-color 0.15s;
}
.hl-chip:hover { border-color: var(--primary); color: var(--primary); }
.hl-badge {
  background: var(--accent-soft);
  color: #946506;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
}
[data-theme='dark'] .hl-badge { color: var(--accent); }

/* Mobile / Tablet Drawer */
.mobile-drawer {
  border-top: 1px solid var(--border-color);
  padding: 12px 0 16px;
  background: var(--bg-card);
}
.mobile-hubs {
  display: none;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}
.mobile-links {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mobile-link {
  padding: 10px 12px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.92rem;
}
.mobile-link:hover, .mobile-active {
  background: var(--primary-soft);
  color: var(--primary);
}

@media (max-width: 980px) {
  .nav-strip { display: none; }
  .mobile-toggle { display: grid; }
  .brand-sub { display: none; }
}

@media (max-width: 640px) {
  .brand-cluster .hub-pills { display: none; }
  .mobile-hubs { display: flex; }
  .user-name-text { max-width: 82px; }
}
</style>
