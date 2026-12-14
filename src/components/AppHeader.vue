<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ArrowLeft,
  Calendar,
  // Hidden for now: LogIn,
  Menu,
  Moon,
  Pin,
  Shield,
  Sparkles,
  Sun,
  X,
} from 'lucide-vue-next'
import { appStore } from '../stores/appStore'
import { resolveMediaUrl } from '../utils/format'
import { useDialogA11y } from '../utils/useDialogA11y'

const route = useRoute()
const mobileOpen = ref(false)
const drawerRef = ref<HTMLElement | null>(null)
useDialogA11y(mobileOpen, drawerRef, () => {
  mobileOpen.value = false
})

const youthEnabled = computed(() => appStore.settings?.features?.youth_enabled !== false)
// Hidden for now: const basijEnabled = computed(() => appStore.settings?.features?.basij_enabled !== false)
const basijEnabled = computed(() => false)

const DEFAULT_NAV_LINKS = [
  { id: 'home', label: 'خانه', path: '/', open_new_tab: false, visible: true, order: 1 },
  { id: 'news', label: 'اخبار', path: '/news', open_new_tab: false, visible: true, order: 2 },
  { id: 'events', label: 'رویدادها', path: '/events', open_new_tab: false, visible: true, order: 3 },
  { id: 'donations', label: 'نذورات و حمایت', path: '/donations', open_new_tab: false, visible: true, order: 4 },
  { id: 'transparency', label: 'شفافیت مالی', path: '/transparency', open_new_tab: false, visible: true, order: 5 },
  { id: 'quran', label: 'قرآن و ادعیه', path: '/quran', open_new_tab: false, visible: true, order: 6 },
  { id: 'qa', label: 'پرسش و پاسخ', path: '/qa', open_new_tab: false, visible: true, order: 7 },
  { id: 'contact', label: 'تماس و پیگیری', path: '/contact', open_new_tab: false, visible: true, order: 8 },
]

const HIDDEN_PATHS = new Set(['/basij', '/transparency', '/contact', '/track', '/auth', '/profile'])

// Normal main navigation items (excludes /basij & /youth since they are stacked to the top priority bar)
const mainNavItems = computed(() => {
  const raw = appStore.settings?.navigation_links
  const links = raw && raw.length > 0 ? raw : DEFAULT_NAV_LINKS
  const filtered = [...links]
    .filter((l) => l.visible && l.path !== '/basij' && l.path !== '/youth' && !HIDDEN_PATHS.has(l.path))
    .sort((a, b) => a.order - b.order)
  if (!filtered.some((l) => l.path === '/qa')) {
    filtered.push({ id: 'qa', label: 'پرسش و پاسخ', path: '/qa', open_new_tab: false, visible: true, order: 99 })
  }
  return filtered
})

// Admin-pinned special events & header highlights stacked at the top alongside Basij & Youth
const pinnedHighlights = computed(() =>
  (appStore.settings?.resolved_header_highlights || []).filter((hl) => !HIDDEN_PATHS.has(hl.url)),
)

const announcement = computed(() => {
  const th = appStore.settings?.theme
  if (!th?.announcement_enabled || !th?.announcement_text) return null
  return { text: th.announcement_text, link: th.announcement_link || '' }
})

const hasTopStack = computed(
  () => basijEnabled.value || youthEnabled.value || pinnedHighlights.value.length > 0 || Boolean(announcement.value),
)

const siteName = computed(() => appStore.settings?.site_name || 'ندای مسجد')
const logoUrl = computed(() => resolveMediaUrl(appStore.settings?.logo_url))

function isSafeUrl(url: string): boolean {
  const u = (url || '').trim()
  return u.startsWith('/') || u.startsWith('https://') || u.startsWith('http://')
}
</script>

<template>
  <div class="header-shell">
    <!-- Top Stacked Priority Strip: Basij + Youth + Admin-Pinned Special Events -->
    <div v-if="hasTopStack" class="top-stack-bar" role="region" aria-label="دسترسی سریع و رویدادهای ویژه">
      <div class="container top-stack-inner">
        <div class="top-hubs">
          <RouterLink
            v-if="basijEnabled"
            to="/basij"
            class="top-hub-link"
            :class="{ 'hub-active': route.path.startsWith('/basij') }"
          >
            <Shield :size="13" />
            <span>پایگاه بسیج</span>
          </RouterLink>

          <RouterLink
            v-if="youthEnabled"
            to="/youth"
            class="top-hub-link"
            :class="{ 'hub-active': route.path.startsWith('/youth') }"
          >
            <Sparkles :size="13" />
            <span>واحد نوجوانان</span>
          </RouterLink>
        </div>

        <span
          v-if="(basijEnabled || youthEnabled) && (pinnedHighlights.length || announcement)"
          class="top-divider"
          aria-hidden="true"
        />

        <div v-if="pinnedHighlights.length || announcement" class="top-pinned-scroll">
          <template v-for="hl in pinnedHighlights" :key="hl.id">
            <a
              v-if="hl.url.startsWith('http') && isSafeUrl(hl.url)"
              :href="hl.url"
              target="_blank"
              rel="noopener noreferrer"
              class="pinned-event-link"
              :class="{ 'is-event': hl.kind === 'event' }"
            >
              <Calendar v-if="hl.kind === 'event'" :size="12" class="pinned-ico" />
              <Pin v-else :size="12" class="pinned-ico" />
              <span class="pinned-tag">{{ hl.badge || 'ویژه' }}</span>
              <span class="pinned-title">{{ hl.title }}</span>
              <ArrowLeft :size="11" class="pinned-arrow" />
            </a>
            <RouterLink
              v-else-if="isSafeUrl(hl.url)"
              :to="hl.url"
              class="pinned-event-link"
              :class="{ 'is-event': hl.kind === 'event', 'pinned-active': route.path === hl.url }"
            >
              <Calendar v-if="hl.kind === 'event'" :size="12" class="pinned-ico" />
              <Pin v-else :size="12" class="pinned-ico" />
              <span class="pinned-tag">{{ hl.badge || 'ویژه' }}</span>
              <span class="pinned-title">{{ hl.title }}</span>
              <ArrowLeft :size="11" class="pinned-arrow" />
            </RouterLink>
          </template>

          <a
            v-if="announcement && announcement.link && isSafeUrl(announcement.link)"
            :href="announcement.link"
            class="top-announcement-link"
          >
            <span class="ann-kicker">اطلاعیه:</span>
            <span>{{ announcement.text }}</span>
          </a>
          <span v-else-if="announcement" class="top-announcement-link">
            <span class="ann-kicker">اطلاعیه:</span>
            <span>{{ announcement.text }}</span>
          </span>
        </div>
      </div>
    </div>

    <!-- Main Sticky Navigation Bar (Clean 3-Zone Layout for Normal Site Items) -->
    <header class="site-header">
      <div class="container header-inner">
        <!-- Zone 1: Brand Wordmark -->
        <RouterLink to="/" class="brand-link" :title="siteName">
          <img :src="logoUrl || '/logo.jpg'" :alt="siteName" class="brand-logo" />
          <span class="brand-copy">
            <span class="brand-title">{{ siteName }}</span>
            <span class="brand-sub">پایگاه فرهنگی و خدماتی</span>
          </span>
        </RouterLink>

        <!-- Zone 2: Balanced Normal Navigation Links -->
        <nav class="desktop-nav" aria-label="منوی اصلی سایت">
          <template v-for="item in mainNavItems" :key="item.id">
            <a
              v-if="(item.open_new_tab || item.path.startsWith('http')) && isSafeUrl(item.path)"
              :href="item.path"
              target="_blank"
              rel="noopener noreferrer"
              class="nav-link"
            >
              {{ item.label }}
            </a>
            <RouterLink
              v-else-if="isSafeUrl(item.path)"
              :to="item.path"
              class="nav-link"
              :class="{ 'nav-active': item.path === '/' ? route.path === '/' : route.path.startsWith(item.path) }"
            >
              {{ item.label }}
            </RouterLink>
          </template>
        </nav>

        <!-- Zone 3: Theme + Primary Account CTA + Mobile Drawer Trigger -->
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

          <!-- Hidden for now: Authentication / Profile CTA
          <RouterLink
            v-if="appStore.user"
            to="/profile"
            class="user-pill"
            :title="`پروفایل کاربری: ${appStore.user.full_name}`"
          >
            <span class="user-avatar" aria-hidden="true">{{ appStore.user.full_name?.trim().slice(0, 1) || 'ک' }}</span>
            <span class="user-name-text">{{ appStore.user.full_name }}</span>
          </RouterLink>
          <RouterLink v-else to="/auth" class="btn btn-primary btn-sm">
            <LogIn :size="15" />
            <span>ورود / عضویت</span>
          </RouterLink>
          -->

          <button
            class="icon-btn mobile-toggle"
            type="button"
            :aria-expanded="mobileOpen"
            aria-label="منوی موبایل"
            @click="mobileOpen = !mobileOpen"
          >
            <X v-if="mobileOpen" :size="20" />
            <Menu v-else :size="20" />
          </button>
        </div>
      </div>
    </header>
  </div>

  <!-- Slide-over Mobile Drawer -->
  <Teleport to="body">
    <div v-if="mobileOpen" class="mobile-backdrop" @click="mobileOpen = false" />
    <aside v-if="mobileOpen" ref="drawerRef" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="منوی ناوبری" tabindex="-1">
      <div class="drawer-head">
        <RouterLink to="/" class="brand-link" @click="mobileOpen = false">
          <img :src="logoUrl || '/logo.jpg'" :alt="siteName" class="brand-logo" />
          <span class="brand-title">{{ siteName }}</span>
        </RouterLink>
        <button type="button" class="icon-btn" aria-label="بستن منو" @click="mobileOpen = false">
          <X :size="18" />
        </button>
      </div>

      <!-- Priority Stacked Section in Mobile Drawer -->
      <div v-if="basijEnabled || youthEnabled || pinnedHighlights.length" class="drawer-priority">
        <div class="drawer-kicker">بخش‌های ویژه و رویدادهای منتخب</div>
        <div class="drawer-hubs-grid">
          <RouterLink
            v-if="basijEnabled"
            to="/basij"
            class="drawer-hub-btn"
            :class="{ 'mobile-active': route.path.startsWith('/basij') }"
            @click="mobileOpen = false"
          >
            <Shield :size="15" />
            <span>پایگاه بسیج</span>
          </RouterLink>
          <RouterLink
            v-if="youthEnabled"
            to="/youth"
            class="drawer-hub-btn"
            :class="{ 'mobile-active': route.path.startsWith('/youth') }"
            @click="mobileOpen = false"
          >
            <Sparkles :size="15" />
            <span>واحد نوجوانان</span>
          </RouterLink>
        </div>
        <template v-for="hl in pinnedHighlights" :key="hl.id">
          <RouterLink
            v-if="!hl.url.startsWith('http') && isSafeUrl(hl.url)"
            :to="hl.url"
            class="drawer-pinned-link"
            @click="mobileOpen = false"
          >
            <Calendar v-if="hl.kind === 'event'" :size="14" />
            <Pin v-else :size="14" />
            <span>{{ hl.title }}</span>
          </RouterLink>
        </template>
      </div>

      <nav class="mobile-links">
        <template v-for="item in mainNavItems" :key="item.id">
          <a
            v-if="(item.open_new_tab || item.path.startsWith('http')) && isSafeUrl(item.path)"
            :href="item.path"
            target="_blank"
            rel="noopener noreferrer"
            class="mobile-link"
            @click="mobileOpen = false"
          >
            {{ item.label }}
          </a>
          <RouterLink
            v-else-if="isSafeUrl(item.path)"
            :to="item.path"
            class="mobile-link"
            :class="{ 'mobile-active': item.path === '/' ? route.path === '/' : route.path.startsWith(item.path) }"
            @click="mobileOpen = false"
          >
            {{ item.label }}
          </RouterLink>
        </template>
      </nav>
    </aside>
  </Teleport>
</template>

<style scoped>
.header-shell {
  position: sticky;
  top: 0;
  z-index: 100;
}

/* Tier 1: Stacked Top Priority Strip (Basij + Youth + Admin-Pinned Special Events) */
.top-stack-bar {
  background: var(--primary);
  color: rgba(255, 255, 255, 0.94);
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
}

[data-theme='dark'] .top-stack-bar {
  background: #0b2421;
  border-bottom: 1px solid rgba(20, 184, 166, 0.22);
}

.top-stack-inner {
  width: min(1340px, calc(100% - 32px));
  margin-inline: auto;
  min-height: 40px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding-block: 5px;
}

.top-hubs {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.top-hub-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 11px;
  border-radius: 7px;
  font-size: 0.79rem;
  font-weight: 700;
  color: #ffffff;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.18);
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.top-hub-link:hover,
.top-hub-link.hub-active {
  background: rgba(255, 255, 255, 0.26);
  border-color: rgba(255, 255, 255, 0.42);
}

.top-divider {
  width: 1px;
  height: 18px;
  background: rgba(255, 255, 255, 0.25);
  flex-shrink: 0;
}

.top-pinned-scroll {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow-x: auto;
  scrollbar-width: none;
  flex: 1;
  min-width: 0;
}

.top-pinned-scroll::-webkit-scrollbar {
  display: none;
}

.pinned-event-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 7px;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.95);
  background: rgba(0, 0, 0, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.14);
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.pinned-event-link:hover,
.pinned-event-link.pinned-active {
  background: rgba(0, 0, 0, 0.3);
  border-color: rgba(224, 179, 84, 0.55);
}

.pinned-ico {
  color: #f4d382;
  flex-shrink: 0;
}

.pinned-tag {
  font-size: 0.72rem;
  font-weight: 800;
  color: #f4d382;
}

.pinned-title {
  font-weight: 600;
}

.pinned-arrow {
  opacity: 0.75;
}

.top-announcement-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.78rem;
  color: rgba(255, 255, 255, 0.88);
  white-space: nowrap;
  margin-right: auto;
}

.ann-kicker {
  color: #f4d382;
  font-weight: 800;
}

/* Tier 2: Main Navigation Bar */
.site-header {
  height: 66px;
  background: color-mix(in srgb, var(--bg-card) 94%, transparent);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border-color);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.035);
  display: flex;
  align-items: center;
}

.header-inner {
  width: min(1340px, calc(100% - 32px));
  margin-inline: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.brand-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  padding: 4px 6px 4px 8px;
  border-radius: 12px;
  transition: background-color 0.16s ease;
}

.brand-link:hover {
  background: var(--bg-subtle);
}

.brand-logo {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  object-fit: cover;
  border: 1.5px solid color-mix(in srgb, var(--primary) 26%, var(--border-color));
  box-shadow: 0 2px 6px rgba(13, 110, 99, 0.12);
}

.brand-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
}

.brand-title {
  font-size: 1rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text-main);
  white-space: nowrap;
}

.brand-sub {
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--text-muted);
  white-space: nowrap;
}

.desktop-nav {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 2px;
  min-width: 0;
  flex: 0 1 auto;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 4px;
  border-radius: 13px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
}

.desktop-nav::-webkit-scrollbar {
  display: none;
}

.nav-link {
  position: relative;
  flex-shrink: 0;
  padding: 7px 11px;
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-muted);
  white-space: nowrap;
  border-radius: 9px;
  transition: color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
}

.nav-link:hover {
  color: var(--text-main);
  background: color-mix(in srgb, var(--bg-card) 70%, transparent);
}

.nav-active {
  color: var(--primary);
  background: var(--bg-card);
  font-weight: 700;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}

.nav-active::after {
  content: '';
  position: absolute;
  bottom: 3px;
  right: 14px;
  left: 14px;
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

.icon-btn {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.icon-btn:hover {
  background: var(--bg-subtle);
  border-color: var(--border-strong);
}

.user-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  max-width: 165px;
  padding: 3px 4px 3px 12px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--primary) 26%, var(--border-color));
  background: color-mix(in srgb, var(--primary) 6%, var(--bg-card));
  color: var(--text-main);
  font-size: 0.82rem;
  font-weight: 700;
  transition: background-color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}

.user-pill:hover {
  background: color-mix(in srgb, var(--primary) 12%, var(--bg-card));
  border-color: color-mix(in srgb, var(--primary) 42%, var(--border-color));
  box-shadow: 0 2px 8px rgba(11, 102, 94, 0.1);
}

.user-avatar {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  background: var(--primary);
  color: #ffffff;
  font-size: 0.8rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

[data-theme='dark'] .user-avatar {
  color: #051614;
}

.user-name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 108px;
}

.mobile-toggle {
  display: none;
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
  width: min(310px, 86vw);
  background: var(--bg-card);
  border-left: 1px solid var(--border-color);
  z-index: 200;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--shadow-md);
  overflow-y: auto;
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.drawer-priority {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.drawer-kicker {
  font-size: 0.74rem;
  font-weight: 700;
  color: var(--text-muted);
}

.drawer-hubs-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.drawer-hub-btn {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 0 10px;
  border-radius: 9px;
  font-size: 0.84rem;
  font-weight: 700;
  background: var(--primary-soft);
  color: var(--primary);
  border: 1px solid color-mix(in srgb, var(--primary) 24%, transparent);
}

.drawer-pinned-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 0.84rem;
  font-weight: 600;
  background: var(--accent-soft);
  color: var(--text-main);
}

.mobile-links {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.mobile-link {
  min-height: 42px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  border-radius: 9px;
  font-weight: 600;
  font-size: 0.92rem;
  color: var(--text-main);
}

.mobile-link:hover,
.mobile-active {
  background: var(--primary-soft);
  color: var(--primary);
  font-weight: 700;
}

@media (max-width: 1260px) {
  .brand-sub {
    display: none;
  }
  .nav-link {
    padding: 6px 8px;
    font-size: 0.79rem;
  }
  .user-name-text {
    max-width: 88px;
  }
}

@media (max-width: 1080px) {
  .desktop-nav {
    display: none;
  }
  .mobile-toggle {
    display: grid;
    width: 40px;
    height: 40px;
  }
  .site-header {
    height: 58px;
  }
}

@media (max-width: 768px) {
  .header-shell {
    display: contents;
  }
  .site-header {
    position: sticky;
    top: 0;
    z-index: 100;
  }
}

@media (max-width: 640px) {
  .site-header {
    height: 54px;
  }
  .header-inner,
  .top-stack-inner {
    width: calc(100% - 24px);
    gap: 8px;
  }
  .top-stack-inner {
    min-height: 36px;
  }
  .top-hub-link {
    padding: 3px 8px;
    font-size: 0.74rem;
  }
  .pinned-event-link {
    padding: 3px 8px;
    font-size: 0.74rem;
  }
  .user-pill {
    max-width: 132px;
    padding: 3px 3px 3px 9px;
  }
  .user-name-text {
    max-width: 78px;
  }
}
</style>
