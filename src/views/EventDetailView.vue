<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { BarChart3, Calendar, Clock, Lock, MapPin, Users } from 'lucide-vue-next'
import DynamicEventForm from '../components/DynamicEventForm.vue'
import PollVoteBox from '../components/PollVoteBox.vue'
import RelatedByTagBox from '../components/RelatedByTagBox.vue'
import ShareBar from '../components/ShareBar.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { PublicApi } from '../services/api'
import type { EventItem } from '../types'
import { eventCategoryLabel, formatNumberFa, formatToman, resolveMediaUrl } from '../utils/format'

const route = useRoute()
const event = ref<EventItem | null>(null)
const loading = ref(true)

async function fetchEvent() {
  loading.value = true
  try {
    const voterToken = localStorage.getItem('ndy_poll_voter_id') || undefined
    event.value = await PublicApi.getEvent(String(route.params.slug), voterToken)
  } finally {
    loading.value = false
  }
}

function onPollVoted(updated: EventItem) {
  event.value = updated
}

watch(() => route.params.slug, fetchEvent)
onMounted(fetchEvent)
</script>

<template>
  <div class="container section">
    <div v-if="loading" class="skeleton" style="height: 360px" />

    <template v-else-if="event">
    <div class="evt-layout">
      <div class="card">
        <nav class="breadcrumb" aria-label="مسیر صفحه">
          <RouterLink to="/">خانه</RouterLink>
          <span>/</span>
          <RouterLink to="/events">رویدادها</RouterLink>
          <span>/</span>
          <span class="muted">{{ event.title }}</span>
        </nav>

        <div class="meta-inline" style="margin-bottom: 10px">
          <span class="meta-cat">{{ eventCategoryLabel(event.category) }}</span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span v-if="event.requires_auth" class="meta-accent inline-ico"><Lock :size="12" /> نیازمند ورود کاربر</span>
          <span v-else class="meta-success">{{ event.event_type === 'poll' ? 'قابل شرکت برای مهمان و عضو' : 'قابل ثبت‌نام برای مهمان و عضو' }}</span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span v-if="event.event_type === 'poll'" class="meta-accent inline-ico"><BarChart3 :size="12" /> نظرسنجی</span>
          <span v-else class="tabular">{{ event.is_paid && event.price_toman > 0 ? formatToman(event.price_toman) : 'رایگان' }}</span>
        </div>

        <h1 class="evt-title">{{ event.title }}</h1>
        <p class="muted">{{ event.summary }}</p>

        <img v-if="event.cover_image_url" :src="resolveMediaUrl(event.cover_image_url)" :alt="event.title" class="cover" />

        <div class="info-grid tabular">
          <div v-if="event.start_at" class="info-item"><Calendar :size="16" class="info-ico" /> <span>{{ event.start_at }}<template v-if="event.end_at"> تا {{ event.end_at }}</template></span></div>
          <div v-if="event.location" class="info-item"><MapPin :size="16" class="info-ico" /> <span>{{ event.location }}</span></div>
          <div class="info-item">
            <BarChart3 v-if="event.event_type === 'poll'" :size="16" class="info-ico" />
            <Users v-else :size="16" class="info-ico" />
            <span v-if="event.event_type === 'poll'">
              {{ formatNumberFa(event.poll_total_votes || 0) }} رأی ثبت‌شده
            </span>
            <span v-else>
              {{ formatNumberFa(event.registered_count) }} ثبت‌نام
              <template v-if="event.capacity > 0">از {{ formatNumberFa(event.capacity) }}</template>
            </span>
          </div>
          <div
            v-if="event.registration_deadline"
            class="info-item"
            :class="{ 'info-item-expired': event.is_registration_expired }"
          >
            <Clock :size="16" class="info-ico" />
            <span v-if="event.is_registration_expired">
              {{ event.event_type === 'poll' ? 'پایان مهلت نظرسنجی' : 'پایان مهلت ثبت‌نام' }} ({{ event.registration_deadline }})
            </span>
            <span v-else>
              {{ event.event_type === 'poll' ? 'مهلت نظرسنجی:' : 'مهلت ثبت‌نام:' }} {{ event.registration_deadline }}
            </span>
          </div>
        </div>

        <div v-if="event.event_type !== 'poll' && event.capacity > 0" style="margin-block: 14px">
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${Math.min(100, (event.registered_count / event.capacity) * 100)}%` }" />
          </div>
        </div>

        <div class="desc">{{ event.description }}</div>

        <div v-if="event.tags?.length" style="margin-top: 18px">
          <TagChipsRow :tags="event.tags" />
        </div>

        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--border-color)">
          <ShareBar :title="event.title" :summary="event.summary" />
        </div>
      </div>

      <PollVoteBox v-if="event.event_type === 'poll'" :event="event" @voted="onPollVoted" />
      <DynamicEventForm v-else :event="event" @registered="fetchEvent" />
    </div>

    <RelatedByTagBox v-if="event.tags?.length" :tags="event.tags" :exclude-id="event.id" />
    </template>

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
  .evt-layout {
    grid-template-columns: 1fr;
  }
}

.breadcrumb {
  display: flex;
  gap: 8px;
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-bottom: 14px;
  flex-wrap: wrap;
}

.breadcrumb a:hover {
  color: var(--primary);
}

.inline-ico {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.evt-title {
  margin: 0 0 10px;
  font-size: clamp(1.4rem, 2.4vw, 1.9rem);
  font-weight: 800;
  line-height: 1.35;
}

.muted {
  color: var(--text-muted);
  margin: 0;
}

.cover {
  width: 100%;
  max-height: 340px;
  object-fit: cover;
  border-radius: 13px;
  margin-block: 16px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
  margin-block: 18px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 10px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  font-size: 0.86rem;
  font-weight: 600;
}

.info-ico {
  color: var(--primary);
  flex-shrink: 0;
}

.desc {
  white-space: pre-line;
  line-height: 2;
  margin-top: 16px;
  font-size: 0.98rem;
}

.info-item-expired {
  border-color: rgba(185, 28, 28, 0.35);
  background: rgba(185, 28, 28, 0.06);
  color: var(--danger, #b91c1c);
}

.info-item-expired .info-ico {
  color: var(--danger, #b91c1c);
}
</style>