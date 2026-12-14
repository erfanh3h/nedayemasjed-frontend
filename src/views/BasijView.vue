<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Calendar, Clock, Shield, User, Users } from 'lucide-vue-next'
import ProgramEnrollModal from '../components/ProgramEnrollModal.vue'
import PaginationBar from '../components/PaginationBar.vue'
import RelatedTagStrip from '../components/RelatedTagStrip.vue'
import ShareBar from '../components/ShareBar.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { PublicApi } from '../services/api'
import type { BasijProgramItem, EventItem } from '../types'
import { formatNumberFa, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'BasijView' })

const route = useRoute()
const router = useRouter()
const loading = ref(true)
const config = ref({ enabled: true, title: 'پایگاه مقاومت بسیج مسجد', subtitle: '' })
const programs = ref<BasijProgramItem[]>([])
const events = ref<EventItem[]>([])
const sectionTags = ref<string[]>([])
const selectedCategory = ref('')
const selectedTag = ref(typeof route.query.tag === 'string' ? route.query.tag : '')
const activeProgram = ref<BasijProgramItem | null>(null)

const categories = computed(() => Array.from(new Set(programs.value.map((p) => p.category))))
const progPage = ref(1)
const PROG_PAGE_SIZE = 6
const eventPage = ref(1)
const EVENT_PAGE_SIZE = 4
const filteredPrograms = computed(() =>
  selectedCategory.value ? programs.value.filter((p) => p.category === selectedCategory.value) : programs.value,
)
const paginatedPrograms = computed(() => {
  const start = (progPage.value - 1) * PROG_PAGE_SIZE
  return filteredPrograms.value.slice(start, start + PROG_PAGE_SIZE)
})
const paginatedEvents = computed(() => {
  const start = (eventPage.value - 1) * EVENT_PAGE_SIZE
  return events.value.slice(start, start + EVENT_PAGE_SIZE)
})
watch(selectedCategory, () => { progPage.value = 1 })

async function loadBasijHub() {
  loading.value = true
  try {
    const res = await PublicApi.getBasij(undefined, selectedTag.value || undefined)
    config.value = res.config
    programs.value = res.programs
    events.value = res.events
  } finally {
    loading.value = false
  }
}

watch(selectedTag, (val) => {
  progPage.value = 1
  eventPage.value = 1
  const nextQuery = { ...route.query }
  if (val) {
    nextQuery.tag = val
  } else {
    delete nextQuery.tag
  }
  router.replace({ query: nextQuery }).catch(() => {})
  loadBasijHub()
})

watch(
  () => route.query.tag,
  (val) => {
    const clean = typeof val === 'string' ? val : ''
    if (clean !== selectedTag.value) selectedTag.value = clean
  },
)

onMounted(async () => {
  PublicApi.getTags(80)
    .then((res) => {
      sectionTags.value = (res.items || [])
        .filter((t) => (t.sections?.basij || 0) > 0 || (t.sections?.events || 0) > 0)
        .map((t) => t.tag)
    })
    .catch(() => {})
  await loadBasijHub()
})
</script>

<template>
  <div class="container section">
    <div class="card basij-hero">
      <span class="badge"><Shield :size="13" /> قرارگاه فرهنگی، جهادی و اجتماعی محله</span>
      <h1 style="margin: 10px 0 8px">{{ config.title }}</h1>
      <p class="muted" style="max-width: 64ch; margin: 0 0 18px">{{ config.subtitle }}</p>
      <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center; justify-content: space-between">
        <div style="display: flex; gap: 10px; flex-wrap: wrap">
          <RouterLink to="/events" class="btn btn-primary">ثبت‌نام اردو و مراسمات</RouterLink>
          <RouterLink to="/donations" class="btn btn-accent">کمک مومنانه و جهادی</RouterLink>
        </div>
        <ShareBar :title="config.title" :summary="config.subtitle" />
      </div>
    </div>

    <div v-if="categories.length || sectionTags.length || selectedTag" class="card" style="margin-block: 20px">
      <div v-if="categories.length" class="filter-pills">
        <button class="pill-btn" :class="{ active: selectedCategory === '' }" @click="selectedCategory = ''">همه فعالیت‌ها</button>
        <button
          v-for="cat in categories"
          :key="cat"
          class="pill-btn"
          :class="{ active: selectedCategory === cat }"
          @click="selectedCategory = cat"
        >
          {{ cat }}
        </button>
      </div>
      <template v-if="sectionTags.length || selectedTag">
        <div v-if="categories.length" style="height: 1px; background: var(--border-color); margin-block: 12px" />
        <RelatedTagStrip v-model="selectedTag" :tags="sectionTags" />
      </template>
    </div>

    <div v-if="loading" class="grid grid-3">
      <div class="skeleton" style="height: 220px" />
      <div class="skeleton" style="height: 220px" />
      <div class="skeleton" style="height: 220px" />
    </div>

    <div v-else class="grid grid-3">
      <div v-for="p in paginatedPrograms" :key="p.id" class="card card-interactive prog-card">
        <img v-if="p.cover_image_url" :src="resolveMediaUrl(p.cover_image_url)" :alt="p.title" class="thumb" loading="lazy" decoding="async" />
        <div style="display: flex; gap: 6px; flex-wrap: wrap">
          <span class="badge">{{ p.category }}</span>
          <span v-if="p.badge" class="badge badge-accent">{{ p.badge }}</span>
        </div>
        <h3 style="margin: 4px 0">{{ p.title }}</h3>
        <p class="muted">{{ p.description }}</p>
        <TagChipsRow :tags="p.tags" :active-tag="selectedTag" compact :max="4" />
        <div class="prog-meta">
          <span v-if="p.event_date"><Calendar :size="14" /> {{ p.event_date }}</span>
          <span v-if="p.schedule"><Clock :size="14" /> {{ p.schedule }}</span>
          <span v-if="p.coordinator_name"><User :size="14" /> {{ p.coordinator_name }}</span>
        </div>

        <RouterLink v-if="p.linked_event_slug" :to="`/events/${p.linked_event_slug}`" class="btn btn-primary btn-sm">
          {{ p.action_label || 'ثبت‌نام در رویداد' }}
        </RouterLink>
        <button v-else class="btn btn-primary btn-sm" @click="activeProgram = p">
          {{ p.action_label || 'اعلام آمادگی / عضویت' }}
        </button>
      </div>
    </div>

    <PaginationBar
      v-if="!loading && filteredPrograms.length > 0"
      v-model:page="progPage"
      :total-items="filteredPrograms.length"
      :page-size="PROG_PAGE_SIZE"
    />

    <div v-if="events.length" style="margin-top: 34px">
      <h2 class="section-title" style="margin-bottom: 16px">رویدادهای پایگاه مقاومت بسیج</h2>
      <div class="grid grid-2">
        <RouterLink v-for="evt in paginatedEvents" :key="evt.id" :to="`/events/${evt.slug}`" class="card card-interactive evt-mini">
          <h3 style="margin: 0">{{ evt.title }}</h3>
          <p class="muted">{{ evt.summary }}</p>
          <TagChipsRow :tags="evt.tags" :active-tag="selectedTag" compact :max="3" />
          <div class="prog-meta">
            <span><Calendar :size="14" /> {{ evt.start_at }}<template v-if="evt.end_at"> تا {{ evt.end_at }}</template></span>
            <span v-if="evt.event_type === 'poll'"><Users :size="14" /> {{ formatNumberFa(evt.poll_total_votes || 0) }} رأی</span>
            <span v-else><Users :size="14" /> {{ formatNumberFa(evt.registered_count) }} ثبت‌نام</span>
          </div>
        </RouterLink>
      </div>

      <PaginationBar
        v-if="events.length > 0"
        v-model:page="eventPage"
        :total-items="events.length"
        :page-size="EVENT_PAGE_SIZE"
      />
    </div>

    <div v-else-if="!loading && !filteredPrograms.length" class="card" style="margin-top: 20px; text-align: center; padding: 28px">
      <p class="muted">در حال حاضر برنامه یا رویداد فعالی برای پایگاه بسیج ثبت نشده است.</p>
    </div>

    <ProgramEnrollModal
      v-if="activeProgram"
      kind="basij"
      :program-id="activeProgram.id"
      :program-title="activeProgram.title"
      @close="activeProgram = null"
    />
  </div>
</template>

<style scoped>
.basij-hero { background: linear-gradient(135deg, var(--bg-card), var(--primary-soft)); padding: 30px; }
.prog-card, .evt-mini { display: flex; flex-direction: column; gap: 10px; }
.thumb { width: 100%; height: 155px; object-fit: cover; border-radius: 12px; }
.prog-meta { display: flex; gap: 12px; flex-wrap: wrap; font-size: 0.83rem; color: var(--text-muted); margin-top: auto; }
.prog-meta span { display: inline-flex; align-items: center; gap: 5px; }
.muted { color: var(--text-muted); margin: 0; font-size: 0.9rem; }
</style>
