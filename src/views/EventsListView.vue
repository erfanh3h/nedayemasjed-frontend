<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Calendar, Lock, MapPin, Users } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { EventItem } from '../types'
import { eventCategoryLabel, formatNumberFa, formatToman, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'EventsListView' })

const events = ref<EventItem[]>([])
const loading = ref(true)
const category = ref('')
const accessFilter = ref<'all' | 'guest' | 'auth'>('all')

const categories = [
  { key: '', label: 'همه' },
  { key: 'ceremony', label: 'مراسم مذهبی' },
  { key: 'class', label: 'دوره آموزشی' },
  { key: 'volunteer', label: 'خادمی و جهادی' },
  { key: 'conference', label: 'نشست' },
  { key: 'camp', label: 'اردو' },
]

const filteredEvents = computed(() => {
  if (accessFilter.value === 'guest') return events.value.filter((e) => !e.requires_auth)
  if (accessFilter.value === 'auth') return events.value.filter((e) => e.requires_auth)
  return events.value
})

async function loadEvents() {
  loading.value = true
  try {
    const res = await PublicApi.getEvents(category.value || undefined)
    events.value = res.items
  } finally {
    loading.value = false
  }
}

watch(category, loadEvents)
onMounted(loadEvents)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">رویدادها، مراسمات و کلاس‌ها</h1>
        <p class="section-subtitle">برخی رویدادها برای عموم (مهمان و عضو) و برخی ویژه کاربران واردشده است</p>
      </div>
    </div>

    <div class="card toolbar-card" style="margin-bottom: 20px">
      <div class="filter-pills">
        <button
          v-for="cat in categories"
          :key="cat.key"
          class="pill-btn"
          :class="{ active: category === cat.key }"
          @click="category = cat.key"
        >
          {{ cat.label }}
        </button>
      </div>
      <div class="filter-pills">
        <button class="pill-btn" :class="{ active: accessFilter === 'all' }" @click="accessFilter = 'all'">همه</button>
        <button class="pill-btn" :class="{ active: accessFilter === 'guest' }" @click="accessFilter = 'guest'">مهمان مجاز</button>
        <button class="pill-btn" :class="{ active: accessFilter === 'auth' }" @click="accessFilter = 'auth'">ویژه اعضا</button>
      </div>
    </div>

    <div v-if="loading" class="grid grid-2">
      <div class="skeleton" style="height: 210px" />
      <div class="skeleton" style="height: 210px" />
    </div>
    <div v-else-if="filteredEvents.length === 0" class="card empty-state">رویدادی با فیلتر انتخابی یافت نشد.</div>
    <div v-else class="grid grid-2">
      <RouterLink v-for="evt in filteredEvents" :key="evt.id" :to="`/events/${evt.slug}`" class="card card-interactive evt-card">
        <img v-if="evt.cover_image_url" :src="resolveMediaUrl(evt.cover_image_url)" :alt="evt.title" class="thumb" />
        <div class="badges">
          <span class="badge">{{ eventCategoryLabel(evt.category) }}</span>
          <span v-if="evt.requires_auth" class="badge badge-accent"><Lock :size="12" /> ویژه اعضا</span>
          <span v-else class="badge badge-success">مهمان و عضو</span>
          <span class="badge badge-neutral">
            {{ evt.is_paid && evt.price_toman > 0 ? formatToman(evt.price_toman) : 'رایگان' }}
          </span>
        </div>
        <h3>{{ evt.title }}</h3>
        <p class="muted">{{ evt.summary }}</p>

        <div v-if="evt.capacity > 0" class="cap-wrap">
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${Math.min(100, (evt.registered_count / evt.capacity) * 100)}%` }" />
          </div>
        </div>

        <div class="meta">
          <span><Calendar :size="15" /> {{ evt.start_at }}</span>
          <span><MapPin :size="15" /> {{ evt.location }}</span>
          <span>
            <Users :size="15" />
            {{ formatNumberFa(evt.registered_count) }}
            <template v-if="evt.capacity > 0">/ {{ formatNumberFa(evt.capacity) }}</template>
          </span>
        </div>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.toolbar-card { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.evt-card { display: flex; flex-direction: column; gap: 10px; }
.evt-card h3 { margin: 0; font-size: 1.1rem; }
.thumb { width: 100%; height: 180px; object-fit: cover; border-radius: 12px; }
.badges { display: flex; gap: 6px; flex-wrap: wrap; }
.muted { color: var(--text-muted); margin: 0; font-size: 0.91rem; }
.cap-wrap { margin-top: 2px; }
.meta { display: flex; gap: 14px; flex-wrap: wrap; font-size: 0.84rem; color: var(--text-muted); margin-top: auto; }
.meta span { display: inline-flex; align-items: center; gap: 5px; }
</style>
