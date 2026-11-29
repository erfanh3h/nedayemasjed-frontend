<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Calendar, Lock, MapPin, Users } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { EventItem } from '../types'
import { eventCategoryLabel, formatNumberFa, formatToman, resolveMediaUrl } from '../utils/format'

const events = ref<EventItem[]>([])
const loading = ref(true)
const category = ref('')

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
      <select v-model="category" class="select" style="max-width: 220px">
        <option value="">همه دسته‌ها</option>
        <option value="ceremony">مراسم مذهبی</option>
        <option value="class">دوره آموزشی</option>
        <option value="volunteer">خادمی و جهادی</option>
        <option value="conference">نشست و همایش</option>
        <option value="camp">اردو</option>
      </select>
    </div>

    <div v-if="loading" class="card">در حال بارگذاری رویدادها...</div>
    <div v-else class="grid grid-2">
      <RouterLink v-for="evt in events" :key="evt.id" :to="`/events/${evt.slug}`" class="card evt-card">
        <img v-if="evt.cover_image_url" :src="resolveMediaUrl(evt.cover_image_url)" :alt="evt.title" class="thumb" />
        <div class="badges">
          <span class="badge">{{ eventCategoryLabel(evt.category) }}</span>
          <span v-if="evt.requires_auth" class="badge badge-accent"><Lock :size="12" /> ویژه اعضای واردشده</span>
          <span v-else class="badge">امکان ثبت‌نام مهمان</span>
          <span v-if="evt.is_paid && evt.price_toman > 0" class="badge">{{ formatToman(evt.price_toman) }}</span>
        </div>
        <h3>{{ evt.title }}</h3>
        <p class="muted">{{ evt.summary }}</p>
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
.evt-card { display: flex; flex-direction: column; gap: 10px; }
.evt-card h3 { margin: 0; font-size: 1.12rem; }
.thumb { width: 100%; height: 180px; object-fit: cover; border-radius: 12px; }
.badges { display: flex; gap: 6px; flex-wrap: wrap; }
.muted { color: var(--text-muted); margin: 0; font-size: 0.92rem; }
.meta { display: flex; gap: 14px; flex-wrap: wrap; font-size: 0.84rem; color: var(--text-muted); margin-top: auto; }
.meta span { display: inline-flex; align-items: center; gap: 5px; }
</style>
