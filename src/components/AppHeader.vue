<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { LogOut, Menu, Moon, Shield, Sparkles, Sun, User, Users, X } from 'lucide-vue-next'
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

const highlights = computed(() => appStore.settings?.resolved_header_highlights || [])
const siteName = computed(() => appStore.settings?.site_name || 'ندای مسجد')
const logoUrl = computed(() => resolveMediaUrl(appStore.settings?.logo_url))
const youthEnabled = computed(() => appStore.settings?.features?.youth_enabled !== false)
const basijEnabled = computed(() => appStore.settings?.features?.basij_enabled !== false)
</script>

<template>
  <header class="site-header">
    <!-- Top Announcement Strip (no Eitaa 'مشاهده' link) -->
    <div
      v-if="!hideAnnouncement && appStore.settings?.theme?.announcement_enabled && appStore.settings?.theme?.announcement_text"
      class="announcement-bar"
    >
      <div class="container announcement-inner">
        <span class="announcement-text">{{ appStore.settings.theme.announcement_text }}</span>
        <button class="close-ann" aria-label="بستن اطلاعیه" @click="hideAnnouncement = true">
          <X :size="14" />
        </button>
      </div>
    </div>

    <!-- Main Navbar -->
    <div class="container nav-inner">
      <div class="nav-right-group">
        <RouterLink to="/" class="brand" :title="siteName">
          <img :src="logoUrl || '/logo.jpg'" :alt="siteName" class="brand-logo" />
        </RouterLink>

        <RouterLink v-if="youthEnabled" to="/youth" class="youth-pill" active-class="youth-active">
          <Users :size="15" />
          <span>نوجوانان</span>
        </RouterLink>

        <RouterLink v-if="basijEnabled" to="/basij" class="basij-pill" active-class="basij-active">
          <Shield :size="15" />
          <span>بسیج</span>
        </RouterLink>
      </div>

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

    <!-- Important Events / News / Campaigns Pinned in Main Header -->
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

    <div v-if="mobileOpen" class="mobile-drawer">
      <div class="container mobile-links">
        <RouterLink v-if="youthEnabled" to="/youth" class="mobile-link" active-class="mobile-active">
          بخش ویژه نوجوانان
        </RouterLink>
        <RouterLink v-if="basijEnabled" to="/basij" class="mobile-link" active-class="mobile-active">
          پایگاه مقاومت بسیج
        </RouterLink>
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
  background: color-mix(in srgb, var(--bg-card) 94%, transparent);
  border-bottom: 1px solid var(--border-color);
  backdrop-filter: blur(12px);
}
.announcement-bar {
  background: linear-gradient(90deg, var(--primary), #0b5a54);
  color: #fff;
  font-size: 0.81rem;
  padding: 5px 0;
}
.announcement-inner { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.close-ann {
  background: rgba(255, 255, 255, 0.14); border: none; color: #fff;
  width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; cursor: pointer;
}
.nav-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 64px; }
.nav-right-group { display: flex; align-items: center; gap: 10px; }
.brand { display: flex; align-items: center; }
.brand-logo { width: 42px; height: 42px; border-radius: 11px; object-fit: cover; box-shadow: var(--shadow-sm); }
.youth-pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 12px; border-radius: 999px;
  background: var(--accent-soft); color: #8c5e04;
  border: 1px solid rgba(212, 168, 71, 0.35);
  font-size: 0.84rem; font-weight: 800; transition: all 0.15s; white-space: nowrap;
}
[data-theme='dark'] .youth-pill { color: var(--accent); }
.youth-pill:hover, .youth-active {
  background: var(--accent); color: #141108;
}
.basij-pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 6px 12px; border-radius: 999px;
  background: var(--primary-soft); color: var(--primary);
  border: 1px solid rgba(15, 118, 110, 0.35);
  font-size: 0.84rem; font-weight: 800; transition: all 0.15s; white-space: nowrap;
}
.basij-pill:hover, .basij-active {
  background: var(--primary); color: #ffffff;
}
.desktop-nav { display: flex; align-items: center; gap: 3px; overflow-x: auto; scrollbar-width: none; }
.desktop-nav::-webkit-scrollbar { display: none; }
.nav-link {
  padding: 7px 10px; border-radius: 9px; font-size: 0.86rem; font-weight: 600;
  color: var(--text-muted); transition: all 0.15s; white-space: nowrap;
}
.nav-link:hover, .nav-active { color: var(--primary); background: var(--primary-soft); }
.header-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.icon-btn {
  width: 36px; height: 36px; border-radius: 10px; border: 1px solid var(--border-color);
  background: transparent; color: var(--text-main); display: grid; place-items: center; cursor: pointer;
}
.icon-btn:hover { background: var(--bg-subtle); }
.mobile-toggle { display: none; }

.highlights-bar { background: var(--bg-subtle); border-top: 1px solid var(--border-color); padding: 6px 0; }
.highlights-inner { display: flex; align-items: center; gap: 10px; overflow: hidden; }
.hl-label {
  display: inline-flex; align-items: center; gap: 4px; font-size: 0.78rem;
  font-weight: 800; color: var(--primary); white-space: nowrap;
}
.hl-scroll { display: flex; align-items: center; gap: 8px; overflow-x: auto; scrollbar-width: none; }
.hl-scroll::-webkit-scrollbar { display: none; }
.hl-chip {
  display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px; border-radius: 999px;
  background: var(--bg-card); border: 1px solid var(--border-color); font-size: 0.79rem; font-weight: 600;
  white-space: nowrap; transition: border-color 0.15s;
}
.hl-chip:hover { border-color: var(--primary); color: var(--primary); }
.hl-badge {
  background: var(--accent-soft); color: #946506; padding: 1px 7px; border-radius: 999px; font-size: 0.72rem; font-weight: 700;
}
[data-theme='dark'] .hl-badge { color: var(--accent); }

.mobile-drawer { border-top: 1px solid var(--border-color); padding: 12px 0; background: var(--bg-card); }
.mobile-links { display: flex; flex-direction: column; gap: 6px; }
.mobile-link { padding: 10px 12px; border-radius: 10px; font-weight: 600; }
.mobile-link:hover, .mobile-active { background: var(--primary-soft); color: var(--primary); }
@media (max-width: 1060px) {
  .desktop-nav { display: none; }
  .mobile-toggle { display: grid; }
}
</style>
