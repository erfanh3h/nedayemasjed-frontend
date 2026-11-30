<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Calendar, Lock, MapPin, Users } from 'lucide-vue-next'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import PaginationBar from '../components/PaginationBar.vue'
import { PublicApi } from '../services/api'
import type { EventItem } from '../types'
import { eventCategoryLabel, formatNumberFa, formatToman, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'EventsListView' })

const events = ref<EventItem[]>([])
const loading = ref(true)
const category = ref('')
const accessFilter = ref<'all' | 'guest' | 'auth'>('all')
const fromDate = ref('')
const toDate = ref('')

const categories = [
  { key: '', label: 'همه' },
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

const currentPage = ref(1)
const PAGE_SIZE = 6
const filteredEvents = computed(() => {
  if (accessFilter.value === 'guest') return events.value.filter((e) => !e.requires_auth)
  if (accessFilter.value === 'auth') return events.value.filter((e) => e.requires_auth)
  return events.value
})

async function loadEvents() {
  loading.value = true
  try {
    const res = await PublicApi.getEvents({
      category: category.value || undefined,
      from_date: fromDate.value || undefined,
      to_date: toDate.value || undefined,
    })
    events.value = res.items
  } finally {
    loading.value = false
  }
}

watch(category, loadEvents)
const paginatedEvents = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredEvents.value.slice(start, start + PAGE_SIZE)
})
watch(filteredEvents, () => { currentPage.value = 1 })
onMounted(loadEvents)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">رویدادها، مراسمات و کلاس‌ها</h1>
        <p class="section-subtitle">برخی برنامه‌ها برای عموم (مهمان و عضو) و برخی ویژه کاربران عضو مسجد است</p>
      </div>
    </div>

    <div class="card toolbar-card" style="margin-bottom: 24px">
      <div class="filter-pills">
        <button
          v-for="cat in categories"
          :key="cat.key"
          type="button"
          class="pill-btn"
          :class="{ active: category === cat.key }"
          @click="category = cat.key"
        >
          {{ cat.label }}
        </button>
      </div>
      <div class="filter-pills">
        <button type="button" class="pill-btn" :class="{ active: accessFilter === 'all' }" @click="accessFilter = 'all'">همه</button>
        <button type="button" class="pill-btn" :class="{ active: accessFilter === 'guest' }" @click="accessFilter = 'guest'">مهمان مجاز</button>
        <button type="button" class="pill-btn" :class="{ active: accessFilter === 'auth' }" @click="accessFilter = 'auth'">ویژه اعضا</button>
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
        <img v-if="evt.cover_image_url" :src="resolveMediaUrl(evt.cover_image_url)" :alt="evt.title" class="thumb" />
        <div class="meta-inline">
          <span class="meta-cat">{{ eventCategoryLabel(evt.category) }}</span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span v-if="evt.requires_auth" class="meta-accent inline-ico"><Lock :size="12" /> ویژه اعضا</span>
          <span v-else class="meta-success">مهمان و عضو</span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span class="tabular">{{ evt.is_paid && evt.price_toman > 0 ? formatToman(evt.price_toman) : 'رایگان' }}</span>
        </div>
        <h3>{{ evt.title }}</h3>
        <p class="muted">{{ evt.summary }}</p>
        <div v-if="evt.capacity > 0" class="cap-wrap">
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${Math.min(100, (evt.registered_count / evt.capacity) * 100)}%` }" />
          </div>
        </div>
        <div class="meta tabular">
          <span><Calendar :size="14" /> {{ evt.start_at }}<template v-if="evt.end_at"> تا {{ evt.end_at }}</template></span>
          <span><MapPin :size="14" /> {{ evt.location }}</span>
          <span>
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
.toolbar-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 16px 20px;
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
</style>
