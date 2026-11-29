<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Calendar, Lock, MapPin, Users } from 'lucide-vue-next'
import DynamicEventForm from '../components/DynamicEventForm.vue'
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
    <div v-if="loading" class="card">در حال دریافت اطلاعات رویداد...</div>
    <div v-else-if="event" class="evt-layout">
      <div class="card">
        <div class="badges">
          <span class="badge">{{ eventCategoryLabel(event.category) }}</span>
          <span v-if="event.requires_auth" class="badge badge-accent"><Lock :size="12" /> نیازمند ورود کاربر</span>
          <span v-else class="badge">قابل ثبت‌نام برای مهمان و عضو</span>
        </div>
        <h1>{{ event.title }}</h1>
        <p class="muted">{{ event.summary }}</p>
        <img v-if="event.cover_image_url" :src="resolveMediaUrl(event.cover_image_url)" :alt="event.title" class="cover" />
        <div class="info-grid">
          <div class="info-pill"><Calendar :size="16" /> {{ event.start_at }}</div>
          <div class="info-pill"><MapPin :size="16" /> {{ event.location }}</div>
          <div class="info-pill">
            <Users :size="16" /> {{ formatNumberFa(event.registered_count) }} ثبت‌نام
            <template v-if="event.capacity > 0">از {{ formatNumberFa(event.capacity) }}</template>
          </div>
          <div v-if="event.is_paid" class="info-pill">شهریه: {{ formatToman(event.price_toman) }}</div>
        </div>
        <div class="desc">{{ event.description }}</div>
      </div>

      <DynamicEventForm :event="event" @registered="fetchEvent" />
    </div>
    <div v-else class="card">رویداد یافت نشد.</div>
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
.badges { display: flex; gap: 8px; flex-wrap: wrap; }
.muted { color: var(--text-muted); }
.cover { width: 100%; max-height: 320px; object-fit: cover; border-radius: 14px; margin-block: 14px; }
.info-grid { display: flex; flex-wrap: wrap; gap: 10px; margin-block: 14px; }
.info-pill {
  display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px;
  border-radius: 10px; background: var(--bg-subtle); font-size: 0.88rem;
}
.desc { white-space: pre-line; line-height: 1.9; margin-top: 16px; }
</style>
