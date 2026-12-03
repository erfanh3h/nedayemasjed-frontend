<script setup lang="ts">
import { computed, onActivated, onDeactivated, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BookCheck, BookHeart, BookOpen, Compass, Sparkles } from 'lucide-vue-next'
import ShareBar from '../components/ShareBar.vue'
import EstekharehTab from '../components/quran/EstekharehTab.vue'
import KhatmTab from '../components/quran/KhatmTab.vue'
import QuranReaderTab from '../components/quran/QuranReaderTab.vue'
import SahifaReaderTab from '../components/quran/SahifaReaderTab.vue'
import ZikrSalavatTab from '../components/quran/ZikrSalavatTab.vue'
import { PublicApi } from '../services/api'
import type { QuranSurahMeta } from '../types'

defineOptions({ name: 'QuranView' })

type HubTab = 'quran' | 'sahifa' | 'estekhareh' | 'khatm' | 'salavat'

const VALID_TABS: HubTab[] = ['quran', 'sahifa', 'estekhareh', 'khatm', 'salavat']

const TAB_ITEMS: Array<{ id: HubTab; label: string; shortDesc: string }> = [
  { id: 'quran', label: 'قرآن کریم', shortDesc: 'قرائت و صوت ۱۱۴ سوره و ۶۰۴ صفحه مصحف با ترجمه مکارم' },
  { id: 'sahifa', label: 'صحیفه سجادیه', shortDesc: '۵۴ دعای امام سجاد (ع) با متن عربی، ترجمه و نشانه‌گذاری' },
  { id: 'estekhareh', label: 'استخاره با قرآن', shortDesc: 'استخاره آنلاین بر پایه ۳۰۲ صفحه فرد مصحف با تصویر قابل اشتراک' },
  { id: 'khatm', label: 'ختم جمعی قرآن', shortDesc: 'مشارکت همگانی در قرائت ۳۰ جزء قرآن کریم بدون نیاز به ثبت‌نام' },
  { id: 'salavat', label: 'ذکر و صلوات', shortDesc: 'تسبیحات حضرت زهرا (س)، ذکر روز هفته و پویش ۱۲۴٬۰۰۰ صلوات' },
]

const route = useRoute()
const router = useRouter()

const activeTab = ref<HubTab>('quran')
const surahs = ref<QuranSurahMeta[]>([])
const quranReaderRef = ref<InstanceType<typeof QuranReaderTab> | null>(null)
const externalSurahTrigger = ref<{ surah: number; seq: number } | null>(null)
let triggerSeq = 0

const activeMeta = computed(() => TAB_ITEMS.find((t) => t.id === activeTab.value) || TAB_ITEMS[0])

function resolveTabFromRoute(): HubTab | null {
  const qTab = String(route.query.tab || '').toLowerCase()
  if (VALID_TABS.includes(qTab as HubTab)) return qTab as HubTab
  const qPage = Number(route.query.page || 0)
  if (qPage >= 1 && qPage <= 604) return 'estekhareh'
  return null
}

function selectTab(tab: HubTab) {
  if (activeTab.value === tab) return
  if (activeTab.value === 'quran') {
    quranReaderRef.value?.stopSharedAudio()
  }
  activeTab.value = tab

  const nextQuery: Record<string, string> = {}
  for (const [k, v] of Object.entries(route.query)) {
    if (typeof v === 'string' && k !== 'page') nextQuery[k] = v
  }
  if (tab === 'quran') {
    delete nextQuery.tab
  } else {
    nextQuery.tab = tab
  }
  router.replace({ query: nextQuery }).catch(() => {})
}

function openSurahFromChild(surahNumber: number) {
  triggerSeq += 1
  externalSurahTrigger.value = { surah: surahNumber, seq: triggerSeq }
  selectTab('quran')
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

watch(
  () => [route.query.tab, route.query.page],
  () => {
    const resolved = resolveTabFromRoute()
    if (resolved && resolved !== activeTab.value) {
      if (activeTab.value === 'quran') quranReaderRef.value?.stopSharedAudio()
      activeTab.value = resolved
    }
  },
)

onDeactivated(() => {
  quranReaderRef.value?.stopSharedAudio()
})

onActivated(() => {
  const resolved = resolveTabFromRoute()
  if (resolved) activeTab.value = resolved
})

onMounted(async () => {
  const resolved = resolveTabFromRoute()
  if (resolved) activeTab.value = resolved

  try {
    const res = await PublicApi.getQuranSurahs()
    surahs.value = res.items || []
  } catch {
    surahs.value = []
  }
})
</script>

<template>
  <div class="container section quran-hub-page">
    <!-- Unified Editorial Hub Header -->
    <header class="hub-header">
      <div class="hub-title-row">
        <div>
          <h1 class="section-title">قرآن کریم و ادعیه</h1>
          <p class="section-subtitle">{{ activeMeta.shortDesc }}</p>
        </div>
        <ShareBar title="قرآن کریم، صحیفه سجادیه و ختم قرآن — ندای مسجد" />
      </div>

      <!-- Responsive Scroll-Snap Spiritual Navigation Tabs -->
      <nav class="hub-tabs" role="tablist" aria-label="بخش‌های قرآن و ادعیه">
        <button
          v-for="tab in TAB_ITEMS"
          :key="tab.id"
          type="button"
          role="tab"
          class="hub-tab"
          :class="{ active: activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          @click="selectTab(tab.id)"
        >
          <BookOpen v-if="tab.id === 'quran'" :size="16" aria-hidden="true" />
          <BookHeart v-else-if="tab.id === 'sahifa'" :size="16" aria-hidden="true" />
          <Compass v-else-if="tab.id === 'estekhareh'" :size="16" aria-hidden="true" />
          <BookCheck v-else-if="tab.id === 'khatm'" :size="16" aria-hidden="true" />
          <Sparkles v-else :size="16" aria-hidden="true" />
          <span>{{ tab.label }}</span>
        </button>
      </nav>
    </header>

    <!-- Tab Panels -->
    <section aria-live="polite">
      <QuranReaderTab
        v-if="activeTab === 'quran'"
        ref="quranReaderRef"
        :surahs="surahs"
        :external-surah-trigger="externalSurahTrigger"
      />

      <SahifaReaderTab v-else-if="activeTab === 'sahifa'" />

      <EstekharehTab
        v-else-if="activeTab === 'estekhareh'"
        @open-surah="openSurahFromChild"
      />

      <KhatmTab
        v-else-if="activeTab === 'khatm'"
        @open-surah="openSurahFromChild"
      />

      <ZikrSalavatTab v-else />
    </section>
  </div>
</template>

<style scoped>
.quran-hub-page {
  padding-bottom: 92px;
}

.hub-header {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 20px;
}

.hub-title-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.hub-tabs {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
  padding: 6px;
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}

.hub-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 42px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-weight: 700;
  font-size: 0.88rem;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.hub-tab:hover {
  color: var(--text-main);
  background: var(--bg-subtle);
}

.hub-tab.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(11, 102, 94, 0.2);
}

[data-theme='dark'] .hub-tab.active {
  color: #042f2e;
}

@media (max-width: 820px) {
  .hub-tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    padding: 6px;
  }
  .hub-tab {
    padding: 9px 10px;
    font-size: 0.83rem;
  }
  .hub-tab:last-child {
    grid-column: 1 / -1;
  }
}
</style>
