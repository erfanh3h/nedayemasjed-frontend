<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { BarChart3, Calendar, Clock, Lock, MapPin, RotateCcw, Search, SlidersHorizontal, Users, X } from 'lucide-vue-next'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import PaginationBar from '../components/PaginationBar.vue'
import RelatedTagStrip from '../components/RelatedTagStrip.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { PublicApi } from '../services/api'
import type { CategoryItem, EventItem } from '../types'
import { eventCategoryLabel, formatNumberFa, formatToman, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'EventsListView' })

const DEFAULT_CATEGORIES: Array<{ key: string; label: string }> = [
  { key: 'ceremony', label: 'مراسم مذهبی' },
  { key: 'class', label: 'دوره آموزشی' },
  { key: 'volunteer', label: 'خادمی و جهادی' },
  { key: 'conference', label: 'نشست و همایش' },
  { key: 'camp', label: 'اردو' },
  { key: 'youth', label: 'نوجوانان' },
  { key: 'basij', label: 'بسیج' },
  { key: 'quran', label: 'قرآنی و دعا' },
  { key: 'charity', label: 'خیریه و مواسات' },
  { key: 'sports', label: 'ورزشی و سلامت' },
]

const route = useRoute()
const router = useRouter()
const events = ref<EventItem[]>([])
const dynamicCategories = ref<CategoryItem[]>([])
const sectionTags = ref<string[]>([])
const loading = ref(true)
const category = ref('')
const selectedTag = ref(typeof route.query.tag === 'string' ? route.query.tag : '')
const accessFilter = ref<'all' | 'guest' | 'auth'>('all')
const search = ref('')
const fromDate = ref('')
const toDate = ref('')

const categories = computed(() => {
  const map = new Map<string, string>()
  const list = dynamicCategories.value.length
    ? dynamicCategories.value.map((c) => ({ key: c.key, label: c.label }))
    : DEFAULT_CATEGORIES
  for (const item of list) {
    if (item.key) map.set(item.key, item.label)
  }
  return [{ key: '', label: 'همه رویدادها' }, ...Array.from(map.entries()).map(([key, label]) => ({ key, label }))]
})

function resolveCategoryLabel(cat: string): string {
  const found = dynamicCategories.value.find((c) => c.key === cat || c.label === cat)
  return found ? found.label : eventCategoryLabel(cat)
}

const currentPage = ref(1)
const PAGE_SIZE = 6

const filteredEvents = computed(() => {
  const q = search.value.trim().toLowerCase()
  return events.value.filter((e) => {
    if (accessFilter.value === 'guest' && e.requires_auth) return false
    if (accessFilter.value === 'auth' && !e.requires_auth) return false
    if (q) {
      const hay = `${e.title || ''} ${e.summary || ''} ${e.location || ''} ${(e.tags || []).join(' ')}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const hasActiveFilters = computed(() =>
  Boolean(category.value || selectedTag.value || accessFilter.value !== 'all' || search.value.trim() || fromDate.value || toDate.value),
)

async function loadEvents() {
  loading.value = true
  try {
    const res = await PublicApi.getEvents({
      category: category.value || undefined,
      tag: selectedTag.value || undefined,
      from_date: fromDate.value || undefined,
      to_date: toDate.value || undefined,
    })
    events.value = res.items
  } finally {
    loading.value = false
  }
}

async function loadCategories() {
  try {
    const [catRes, tagsRes] = await Promise.all([
      PublicApi.getCategories('events'),
      PublicApi.getTags(80).catch(() => ({ items: [] })),
    ])
    dynamicCategories.value = catRes.items || []
    sectionTags.value = (tagsRes.items || [])
      .filter((t) => (t.sections?.events || 0) > 0)
      .map((t) => t.tag)
  } catch {
    // fallback to defaults
  }
}

function resetAllFilters() {
  category.value = ''
  selectedTag.value = ''
  accessFilter.value = 'all'
  search.value = ''
  fromDate.value = ''
  toDate.value = ''
  router.replace({ query: {} }).catch(() => {})
  loadEvents()
}

watch(category, loadEvents)
watch(selectedTag, (val) => {
  const nextQuery = { ...route.query }
  if (val) {
    nextQuery.tag = val
  } else {
    delete nextQuery.tag
  }
  router.replace({ query: nextQuery }).catch(() => {})
  loadEvents()
})
watch(
  () => route.query.tag,
  (val) => {
    const clean = typeof val === 'string' ? val : ''
    if (clean !== selectedTag.value) selectedTag.value = clean
  },
)
const paginatedEvents = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredEvents.value.slice(start, start + PAGE_SIZE)
})
watch(filteredEvents, () => {
  currentPage.value = 1
})
onMounted(() => {
  loadCategories()
  loadEvents()
})
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">رویدادها، مراسمات و کلاس‌ها</h1>
        <p class="section-subtitle">برخی برنامه‌ها برای عموم (مهمان و عضو) و برخی ویژه کاربران عضو مسجد است</p>
      </div>
    </div>

    <div class="card filter-header-card" style="margin-bottom: 24px">
      <div class="filter-top-row">
        <div class="filter-search-wrap">
          <Search :size="16" class="filter-search-ico" />
          <input
            v-model="search"
            class="filter-search-input"
            aria-label="جستجو در رویدادها"
            placeholder="جستجو در عنوان، مکان یا شرح رویداد..."
          />
          <button
            v-if="search"
            type="button"
            class="filter-clear-btn"
            title="پاک کردن جستجو"
            aria-label="پاک کردن جستجو"
            @click="search = ''"
          >
            <X :size="14" />
          </button>
        </div>

        <div class="filter-controls-group">
          <div class="segmented-control" role="group" aria-label="سطح دسترسی ثبت‌نام">
            <button type="button" class="seg-btn" :class="{ active: accessFilter === 'all' }" @click="accessFilter = 'all'">همه</button>
            <button type="button" class="seg-btn" :class="{ active: accessFilter === 'guest' }" @click="accessFilter = 'guest'">عمومی</button>
            <button type="button" class="seg-btn" :class="{ active: accessFilter === 'auth' }" @click="accessFilter = 'auth'">ویژه اعضا</button>
          </div>

          <PersianDatePicker
            v-model:from-value="fromDate"
            v-model:to-value="toDate"
            range
            mode="iso"
            compact
            placeholder="بازه تاریخ..."
            @range-change="loadEvents"
          />

          <div class="filter-meta-actions">
            <span v-if="!loading" class="filter-count tabular">{{ formatNumberFa(filteredEvents.length) }} رویداد</span>
            <button v-if="hasActiveFilters" type="button" class="btn btn-ghost btn-sm" @click="resetAllFilters">
              <RotateCcw :size="14" />
              <span>حذف فیلترها</span>
            </button>
          </div>
        </div>
      </div>

      <div class="filter-divider" />

      <div class="filter-cat-row">
        <span class="filter-row-label">
          <SlidersHorizontal :size="14" />
          دسته‌بندی:
        </span>
        <div class="filter-chips-strip">
          <button
            v-for="cat in categories"
            :key="cat.key"
            type="button"
            class="filter-chip"
            :class="{ active: category === cat.key }"
            @click="category = cat.key"
          >
            {{ cat.label }}
          </button>
        </div>
      </div>

      <template v-if="sectionTags.length || selectedTag">
        <div class="filter-divider" />
        <RelatedTagStrip v-model="selectedTag" :tags="sectionTags" />
      </template>
    </div>

    <div v-if="loading" class="grid grid-2">
      <div class="skeleton" style="height: 220px" />
      <div class="skeleton" style="height: 220px" />
    </div>

    <div v-else-if="filteredEvents.length === 0" class="card empty-state">
      رویدادی با فیلتر انتخابی یافت نشد.
    </div>

    <div v-else class="grid grid-2">
      <RouterLink
        v-for="evt in paginatedEvents"
        :key="evt.id"
        :to="`/events/${evt.slug}`"
        class="card card-interactive evt-card"
      >
        <img v-if="evt.cover_image_url" :src="resolveMediaUrl(evt.cover_image_url)" :alt="evt.title" class="thumb" loading="lazy" decoding="async" />
        <div class="meta-inline">
          <span class="meta-cat">{{ resolveCategoryLabel(evt.category) }}</span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span v-if="evt.requires_auth" class="meta-accent inline-ico"><Lock :size="12" /> ویژه اعضا</span>
          <span v-else class="meta-success">مهمان و عضو</span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span v-if="evt.event_type === 'poll'" class="meta-accent inline-ico"><BarChart3 :size="12" /> نظرسنجی</span>
          <span v-else class="tabular">{{ evt.is_paid && evt.price_toman > 0 ? formatToman(evt.price_toman) : 'رایگان' }}</span>
        </div>
        <h3>{{ evt.title }}</h3>
        <p class="muted">{{ evt.summary }}</p>
        <TagChipsRow :tags="evt.tags" :active-tag="selectedTag" compact :max="3" />

        <div
          v-if="evt.registration_deadline"
          class="deadline-pill tabular"
          :class="{ 'deadline-expired': evt.is_registration_expired }"
        >
          <Clock :size="13" />
          <span v-if="evt.is_registration_expired">
            {{ evt.event_type === 'poll' ? 'مهلت نظرسنجی به پایان رسید' : 'مهلت ثبت‌نام به پایان رسید' }} ({{ evt.registration_deadline }})
          </span>
          <span v-else>
            {{ evt.event_type === 'poll' ? 'مهلت نظرسنجی:' : 'مهلت ثبت‌نام:' }} {{ evt.registration_deadline }}
          </span>
        </div>

        <div v-if="evt.event_type !== 'poll' && evt.capacity > 0" class="cap-wrap">
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${Math.min(100, (evt.registered_count / evt.capacity) * 100)}%` }" />
          </div>
        </div>
        <div class="meta tabular">
          <span v-if="evt.start_at"><Calendar :size="14" /> {{ evt.start_at }}<template v-if="evt.end_at"> تا {{ evt.end_at }}</template></span>
          <span v-if="evt.location"><MapPin :size="14" /> {{ evt.location }}</span>
          <span v-if="evt.event_type === 'poll'">
            <BarChart3 :size="14" />
            {{ formatNumberFa(evt.poll_total_votes || 0) }} رأی
          </span>
          <span v-else>
            <Users :size="14" />
            {{ formatNumberFa(evt.registered_count) }}
            <template v-if="evt.capacity > 0">/ {{ formatNumberFa(evt.capacity) }}</template>
          </span>
        </div>
      </RouterLink>
    </div>

    <PaginationBar
      v-if="!loading && filteredEvents.length > 0"
      v-model:page="currentPage"
      :total-items="filteredEvents.length"
      :page-size="PAGE_SIZE"
      scroll-on-change
    />
  </div>
</template>

<style scoped>
.filter-header-card {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.filter-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.filter-search-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 240px;
  min-width: 220px;
  max-width: 360px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 4px 10px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.filter-search-wrap:focus-within {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.filter-search-ico {
  color: var(--text-muted);
  flex-shrink: 0;
}

.filter-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--text-main);
  font: inherit;
  font-size: 0.9rem;
  padding: 6px 4px;
  outline: none;
}

.filter-clear-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
}

.filter-controls-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.segmented-control {
  display: inline-flex;
  align-items: center;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 3px;
  gap: 2px;
}

.seg-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 5px 11px;
  border-radius: 7px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.seg-btn.active {
  background: var(--bg-card);
  color: var(--primary);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.filter-meta-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-count {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-muted);
  background: var(--bg-subtle);
  padding: 5px 10px;
  border-radius: 8px;
}

.filter-divider {
  height: 1px;
  background: var(--border-color);
}

.filter-cat-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.filter-row-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-muted);
  white-space: nowrap;
}

.filter-chips-strip {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  flex: 1;
}

.filter-chip {
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  color: var(--text-muted);
  border-radius: 9px;
  padding: 6px 12px;
  font: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.filter-chip:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.filter-chip.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
}

.evt-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.evt-card h3 {
  margin: 0;
  font-size: 1.08rem;
  font-weight: 800;
  line-height: 1.45;
}

.thumb {
  width: 100%;
  height: 190px;
  object-fit: cover;
  border-radius: 11px;
}

.inline-ico {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.muted {
  color: var(--text-muted);
  margin: 0;
  font-size: 0.9rem;
}

.deadline-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 5px 10px;
  border-radius: 8px;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.8rem;
  font-weight: 700;
}

.deadline-pill.deadline-expired {
  background: rgba(185, 28, 28, 0.08);
  color: var(--danger, #b91c1c);
}

.cap-wrap {
  margin-top: 4px;
}

.meta {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 0.83rem;
  color: var(--text-muted);
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

@media (max-width: 640px) {
  .filter-header-card {
    padding: 14px;
  }
  .filter-search-wrap {
    max-width: none;
    width: 100%;
  }
  .filter-controls-group {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
