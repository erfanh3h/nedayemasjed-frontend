<script setup lang="ts">
import { computed, nextTick, onActivated, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Maximize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-vue-next'
import PaginationBar from '../components/PaginationBar.vue'
import RelatedTagStrip from '../components/RelatedTagStrip.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { PublicApi } from '../services/api'
import { audioStore } from '../stores/audioStore'
import type { MediaItem } from '../types'
import { formatJalaliDate, formatNumberFa, mediaCategoryLabel, mediaTypeLabel, resolveMediaUrl } from '../utils/format'
import { useDialogA11y } from '../utils/useDialogA11y'

defineOptions({ name: 'MediaGalleryView' })

const route = useRoute()
const router = useRouter()
const items = ref<MediaItem[]>([])
const sectionTags = ref<string[]>([])
const currentPage = ref(1)
const PAGE_SIZE = 9
const loading = ref(true)
const mediaType = ref('')
const categoryFilter = ref('')
const selectedTag = ref(typeof route.query.tag === 'string' ? route.query.tag : '')
const search = ref('')
function toggleMediaAudio(m: MediaItem) {
  audioStore.playTrack({
    id: `media-${m.id}`,
    type: 'media',
    url: resolveMediaUrl(m.url),
    title: m.title,
    subtitle: mediaCategoryLabel(m.category),
    badge: 'آرشیو صوت',
    route: `/media?mediaId=${encodeURIComponent(m.id)}`,
  })
}

const lightboxItem = ref<MediaItem | null>(null)
const lightboxRef = ref<HTMLElement | null>(null)
const isLightboxOpen = computed(() => Boolean(lightboxItem.value))
useDialogA11y(isLightboxOpen, lightboxRef, () => {
  lightboxItem.value = null
})

const filters = [
  { key: '', label: 'همه' },
  { key: 'image', label: 'تصاویر' },
  { key: 'audio', label: 'صوت' },
  { key: 'video', label: 'ویدئو' },
  { key: 'document', label: 'جزوات' },
]

const categoryFilters = [
  { key: '', label: 'همه موضوعات' },
  { key: 'gallery', label: 'گالری تصاویر' },
  { key: 'speech', label: 'سخنرانی و صوت' },
  { key: 'quran', label: 'تلاوت و قرآنی' },
  { key: 'maddahi', label: 'مداحی و روضه' },
  { key: 'youth', label: 'نوجوانان' },
  // Hidden for now: { key: 'basij', label: 'بسیج' },
  { key: 'video_report', label: 'گزارش ویدئویی' },
  { key: 'document', label: 'سند و جزوه' },
  { key: 'banner', label: 'بنر و پوستر' },
  { key: 'general', label: 'عمومی' },
]

const filteredItems = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return items.value
  return items.value.filter((m) =>
    `${m.title || ''} ${m.description || ''} ${(m.tags || []).join(' ')}`.toLowerCase().includes(q),
  )
})

const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredItems.value.slice(start, start + PAGE_SIZE)
})

const hasActiveFilters = computed(() => Boolean(mediaType.value || categoryFilter.value || selectedTag.value || search.value.trim()))

watch(filteredItems, () => {
  currentPage.value = 1
})

async function loadMedia() {
  loading.value = true
  try {
    const res = await PublicApi.getMedia(
      mediaType.value || undefined,
      categoryFilter.value || undefined,
      selectedTag.value || undefined,
    )
    items.value = res.items
  } finally {
    loading.value = false
  }
}

async function loadMediaTags() {
  try {
    const res = await PublicApi.getTags(80)
    sectionTags.value = (res.items || [])
      .filter((t) => (t.sections?.media || 0) > 0)
      .map((t) => t.tag)
  } catch {
    // non-fatal
  }
}

function resetAllFilters() {
  mediaType.value = ''
  categoryFilter.value = ''
  selectedTag.value = ''
  search.value = ''
}

async function restoreMediaFromRouteOrPlayer() {
  const qMediaId = String(route.query.mediaId || '')
  const targetId =
    qMediaId ||
    (audioStore.track?.type === 'media' ? audioStore.track.id.replace(/^media-/, '') : '')
  if (!targetId) return

  let idx = filteredItems.value.findIndex((m) => m.id === targetId)
  if (idx === -1 && hasActiveFilters.value) {
    mediaType.value = ''
    categoryFilter.value = ''
    search.value = ''
    await loadMedia()
    idx = filteredItems.value.findIndex((m) => m.id === targetId)
  }
  if (idx !== -1) {
    currentPage.value = Math.floor(idx / PAGE_SIZE) + 1
    await nextTick()
    window.requestAnimationFrame(() => {
      document.getElementById(`media-card-${targetId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  }
}

watch([mediaType, categoryFilter, selectedTag], loadMedia)
watch(selectedTag, (val) => {
  const nextQuery = { ...route.query }
  if (val) {
    nextQuery.tag = val
  } else {
    delete nextQuery.tag
  }
  router.replace({ query: nextQuery }).catch(() => {})
})
watch(
  () => route.query.tag,
  (val) => {
    const clean = typeof val === 'string' ? val : ''
    if (clean !== selectedTag.value) selectedTag.value = clean
  },
)
watch(
  () => route.query.mediaId,
  () => {
    if (route.query.mediaId) restoreMediaFromRouteOrPlayer()
  },
)
watch(
  () => audioStore.restoreSeq,
  () => {
    if (audioStore.track?.type === 'media') restoreMediaFromRouteOrPlayer()
  },
)
onActivated(() => {
  if (route.query.mediaId) restoreMediaFromRouteOrPlayer()
})
onMounted(async () => {
  loadMediaTags()
  await loadMedia()
  if (route.query.mediaId) await restoreMediaFromRouteOrPlayer()
})
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">آرشیو رسانه ندای مسجد</h1>
        <p class="section-subtitle">صوت سخنرانی‌ها، مداحی، ویدئوها و گالری تصاویر میزبانی‌شده روی سرور مسجد</p>
      </div>
    </div>

    <div class="card filter-header-card" style="margin-bottom: 22px">
      <div class="filter-top-row">
        <div class="filter-search-wrap">
          <Search :size="16" class="filter-search-ico" />
          <input
            v-model="search"
            class="filter-search-input"
            aria-label="جستجو در آرشیو رسانه‌ای"
            placeholder="جستجو در عنوان یا توضیحات رسانه..."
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
          <div class="segmented-control" role="group" aria-label="نوع فایل">
            <button
              v-for="f in filters"
              :key="f.key"
              type="button"
              class="seg-btn"
              :class="{ active: mediaType === f.key }"
              @click="mediaType = f.key"
            >
              {{ f.label }}
            </button>
          </div>

          <div class="filter-meta-actions">
            <span v-if="!loading" class="filter-count tabular">{{ formatNumberFa(filteredItems.length) }} فایل</span>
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
          موضوع:
        </span>
        <div class="filter-chips-strip">
          <button
            v-for="cat in categoryFilters"
            :key="cat.key"
            type="button"
            class="filter-chip"
            :class="{ active: categoryFilter === cat.key }"
            @click="categoryFilter = cat.key"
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

    <div v-if="loading" class="grid grid-3">
      <div class="skeleton" style="height: 240px" />
      <div class="skeleton" style="height: 240px" />
      <div class="skeleton" style="height: 240px" />
    </div>

    <div v-else-if="filteredItems.length === 0" class="card empty-state">رسانه‌ای در این بخش یافت نشد.</div>

    <div v-else class="grid grid-3">
      <div
        v-for="m in paginatedItems"
        :id="`media-card-${m.id}`"
        :key="m.id"
        class="card card-interactive media-card"
      >
        <button
          v-if="m.media_type === 'image'"
          type="button"
          class="img-wrap"
          :aria-label="`بزرگنمایی ${m.title}`"
          @click="lightboxItem = m"
        >
          <img :src="resolveMediaUrl(m.url)" :alt="m.title" class="media-img" loading="lazy" decoding="async" />
          <span class="zoom-badge" aria-hidden="true"><Maximize2 :size="14" /></span>
        </button>
        <video v-else-if="m.media_type === 'video'" controls :src="resolveMediaUrl(m.url)" class="media-video" />
        <div
          v-else-if="m.media_type === 'audio'"
          class="audio-wrap"
          :class="{ 'audio-active': audioStore.isTrackActive(`media-${m.id}`) }"
        >
          <Music :size="28" color="var(--primary)" aria-hidden="true" />
          <div class="audio-actions-row">
            <button
              type="button"
              class="btn btn-sm"
              :class="audioStore.isTrackPlaying(`media-${m.id}`) ? 'btn-primary' : 'btn-outline'"
              @click="toggleMediaAudio(m)"
            >
              <Pause v-if="audioStore.isTrackPlaying(`media-${m.id}`)" :size="15" aria-hidden="true" />
              <Play v-else :size="15" aria-hidden="true" />
              <span>
                {{
                  audioStore.isTrackPlaying(`media-${m.id}`)
                    ? 'در حال پخش · توقف'
                    : audioStore.isTrackActive(`media-${m.id}`)
                      ? 'ادامه پخش'
                      : 'پخش فایل صوتی'
                }}
              </span>
            </button>
            <a
              :href="resolveMediaUrl(m.url)"
              :download="m.title || true"
              target="_blank"
              rel="noopener"
              class="btn btn-outline btn-sm"
              :aria-label="`دانلود ${m.title}`"
            >
              <Download :size="14" aria-hidden="true" />
              <span>دانلود</span>
            </a>
          </div>
        </div>
        <div v-else class="doc-wrap">
          <FileText :size="28" color="var(--primary)" />
          <a :href="resolveMediaUrl(m.url)" :download="m.title || true" target="_blank" rel="noopener" class="btn btn-outline btn-sm">
            <Download :size="15" /> دریافت فایل
          </a>
        </div>

        <div class="meta-top">
          <span class="badge">
            <ImageIcon v-if="m.media_type === 'image'" :size="12" />
            <Film v-else-if="m.media_type === 'video'" :size="12" />
            <Music v-else-if="m.media_type === 'audio'" :size="12" />
            <FileText v-else :size="12" />
            {{ mediaTypeLabel(m.media_type) }} · {{ mediaCategoryLabel(m.category) }}
          </span>
          <span class="muted">{{ formatJalaliDate(m.created_at) }}</span>
        </div>
        <h3 style="margin: 0; font-size: 1.02rem">{{ m.title }}</h3>
        <p v-if="m.description" class="muted">{{ m.description }}</p>
        <TagChipsRow :tags="m.tags" :active-tag="selectedTag" compact :max="4" />

        <div v-if="m.media_type === 'image' || m.media_type === 'video'" class="media-card-foot">
          <a
            :href="resolveMediaUrl(m.url)"
            :download="m.title || true"
            target="_blank"
            rel="noopener"
            class="btn btn-outline btn-sm"
          >
            <Download :size="14" aria-hidden="true" />
            <span>دانلود فایل</span>
          </a>
        </div>
      </div>

      <template v-if="sectionTags.length || selectedTag">
        <div class="filter-divider" />
        <RelatedTagStrip v-model="selectedTag" :tags="sectionTags" />
      </template>
    </div>

    <!-- Image Lightbox -->
    <div v-if="lightboxItem" ref="lightboxRef" class="lightbox" role="dialog" aria-modal="true" :aria-label="lightboxItem.title" tabindex="-1" @click.self="lightboxItem = null">
      <div class="lightbox-inner">
        <button type="button" class="lightbox-close" aria-label="بستن" @click="lightboxItem = null"><X :size="20" aria-hidden="true" /></button>
        <img :src="resolveMediaUrl(lightboxItem.url)" :alt="lightboxItem.title" />
        <div class="lightbox-caption">{{ lightboxItem.title }}</div>
      </div>
    </div>

    <PaginationBar
      v-if="!loading && filteredItems.length > 0"
      v-model:page="currentPage"
      :total-items="filteredItems.length"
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
  flex-wrap: wrap;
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

.media-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.img-wrap {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: inherit;
  cursor: zoom-in;
}

.media-img,
.media-video {
  width: 100%;
  height: 200px;
  object-fit: cover;
  border-radius: 12px;
  display: block;
}

.zoom-badge {
  position: absolute;
  bottom: 10px;
  left: 10px;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  display: grid;
  place-items: center;
}

.audio-wrap,
.doc-wrap {
  padding: 20px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid transparent;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.audio-wrap.audio-active {
  background: var(--primary-soft);
  border-color: color-mix(in srgb, var(--primary) 35%, transparent);
}

.audio-actions-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.media-card-foot {
  margin-top: auto;
  padding-top: 6px;
  display: flex;
  justify-content: flex-end;
}

.meta-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.muted {
  color: var(--text-muted);
  font-size: 0.85rem;
  margin: 0;
}

.lightbox {
  position: fixed;
  inset: 0;
  z-index: 2500;
  background: rgba(0, 0, 0, 0.82);
  display: grid;
  place-items: center;
  padding: 20px;
}

.lightbox-inner {
  position: relative;
  max-width: 920px;
  width: 100%;
  text-align: center;
}

.lightbox-inner img {
  max-width: 100%;
  max-height: 80vh;
  border-radius: 14px;
}

.lightbox-caption {
  color: #fff;
  margin-top: 10px;
  font-weight: 600;
}

.lightbox-close {
  position: absolute;
  top: -14px;
  left: -14px;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: #fff;
  color: #111;
  border: none;
  display: grid;
  place-items: center;
  cursor: pointer;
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
