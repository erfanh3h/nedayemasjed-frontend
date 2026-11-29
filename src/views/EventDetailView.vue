<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { Calendar, Lock, MapPin, Users } from 'lucide-vue-next'
import DynamicEventForm from '../components/DynamicEventForm.vue'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import type { EventItem } from '../types'
import { eventCategoryLabel, formatNumberFa, formatToman, resolveMediaUrl } from '../utils/format'

const route = useRoute()
const event = ref<EventItem | null>(null)
const loading = ref(true)

async function fetchEvent() {
  loading.value = true
  try {
    event.value = await PublicApi.getEvent(String(route.params.slug))
  } finally {
    loading.value = false
  }
}

onMounted(fetchEvent)
</script>

<template>
  <div class="container section">
    <div v-if="loading" class="skeleton" style="height: 360px" />
    <div v-else-if="event" class="evt-layout">
      <div class="card">
        <div class="breadcrumb">
          <RouterLink to="/">خانه</RouterLink>
          <span>/</span>
          <RouterLink to="/events">رویدادها</RouterLink>
          <span>/</span>
          <span class="muted">{{ event.title }}</span>
        </div>

        <div class="badges">
          <span class="badge">{{ eventCategoryLabel(event.category) }}</span>
          <span v-if="event.requires_auth" class="badge badge-accent"><Lock :size="12" /> نیازمند ورود کاربر</span>
          <span v-else class="badge badge-success">قابل ثبت‌نام برای مهمان و عضو</span>
          <span class="badge badge-neutral">
            {{ event.is_paid && event.price_toman > 0 ? formatToman(event.price_toman) : 'رایگان' }}
          </span>
        </div>

        <h1 style="margin: 12px 0 8px">{{ event.title }}</h1>
        <p class="muted">{{ event.summary }}</p>
        <img v-if="event.cover_image_url" :src="resolveMediaUrl(event.cover_image_url)" :alt="event.title" class="cover" />

        <div class="info-grid">
          <div class="info-pill"><Calendar :size="16" /> {{ event.start_at }}</div>
          <div class="info-pill"><MapPin :size="16" /> {{ event.location }}</div>
          <div class="info-pill">
            <Users :size="16" /> {{ formatNumberFa(event.registered_count) }} ثبت‌نام
            <template v-if="event.capacity > 0">از {{ formatNumberFa(event.capacity) }}</template>
          </div>
        </div>

        <div v-if="event.capacity > 0" style="margin-block: 12px">
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${Math.min(100, (event.registered_count / event.capacity) * 100)}%` }" />
          </div>
        </div>

        <div class="desc">{{ event.description }}</div>
        <div style="margin-top: 20px; padding-top: 14px; border-top: 1px solid var(--border-color)">
          <ShareBar :title="event.title" :summary="event.summary" />
        </div>
      </div>

      <DynamicEventForm :event="event" @registered="fetchEvent" />
    </div>
    <div v-else class="card empty-state">رویداد یافت نشد.</div>
  </div>
</template>

<style scoped>
.evt-layout {
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 24px;
  align-items: start;
}
@media (max-width: 900px) {
  .evt-layout { grid-template-columns: 1fr; }
}
.breadcrumb { display: flex; gap: 8px; font-size: 0.83rem; color: var(--text-muted); margin-bottom: 12px; flex-wrap: wrap; }
.breadcrumb a:hover { color: var(--primary); }
.badges { display: flex; gap: 8px; flex-wrap: wrap; }
.muted { color: var(--text-muted); margin: 0; }
.cover { width: 100%; max-height: 320px; object-fit: cover; border-radius: 14px; margin-block: 14px; }
.info-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-block: 14px; }
.info-pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px;
  border-radius: 10px; background: var(--bg-subtle); font-size: 0.88rem;
}
.desc { white-space: pre-line; line-height: 1.95; margin-top: 16px; }
</style>
