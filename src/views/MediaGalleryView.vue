<script setup lang="ts">
import { onMounted, ref, watch, computed } from 'vue'
import { Download, FileText, Film, Image as ImageIcon, Maximize2, Music, X } from 'lucide-vue-next'
import PaginationBar from '../components/PaginationBar.vue'
import { PublicApi } from '../services/api'
import type { MediaItem } from '../types'
import { formatJalaliDate, mediaCategoryLabel, mediaTypeLabel, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'MediaGalleryView' })

const items = ref<MediaItem[]>([])
const currentPage = ref(1)
const PAGE_SIZE = 9
const paginatedItems = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return items.value.slice(start, start + PAGE_SIZE)
})
watch(items, () => { currentPage.value = 1 })
const loading = ref(true)
const mediaType = ref('')
const categoryFilter = ref('')
const lightboxItem = ref<MediaItem | null>(null)

const filters = [
  { key: '', label: 'همه فایل‌ها' },
  { key: 'image', label: 'تصاویر' },
  { key: 'audio', label: 'صوت و سخنرانی' },
  { key: 'video', label: 'ویدئو' },
  { key: 'document', label: 'جزوات و اسناد' },
]

const categoryFilters = [
  { key: '', label: 'همه دسته‌ها' },
  { key: 'gallery', label: 'گالری تصاویر' },
  { key: 'speech', label: 'سخنرانی و صوت' },
  { key: 'quran', label: 'تلاوت و قرآنی' },
  { key: 'maddahi', label: 'مداحی و روضه' },
  { key: 'youth', label: 'نوجوانان' },
  { key: 'basij', label: 'بسیج' },
  { key: 'video_report', label: 'گزارش ویدئویی' },
  { key: 'document', label: 'سند و جزوه' },
  { key: 'banner', label: 'بنر و پوستر' },
  { key: 'general', label: 'عمومی' },
]

async function loadMedia() {
  loading.value = true
  try {
    const res = await PublicApi.getMedia(mediaType.value || undefined, categoryFilter.value || undefined)
    items.value = res.items
  } finally {
    loading.value = false
  }
}

watch([mediaType, categoryFilter], loadMedia)
onMounted(loadMedia)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">آرشیو رسانه ندای مسجد</h1>
        <p class="section-subtitle">صوت سخنرانی‌ها، مداحی، ویدئوها و گالری تصاویر میزبانی‌شده روی سرور مسجد</p>
      </div>
    </div>

    <div class="card" style="margin-bottom: 20px; display: flex; flex-direction: column; gap: 10px">
      <div class="filter-pills">
        <button
          v-for="f in filters"
          :key="f.key"
          class="pill-btn"
          :class="{ active: mediaType === f.key }"
          @click="mediaType = f.key"
        >
          {{ f.label }}
        </button>
      </div>
      <div class="filter-pills">
        <button
          v-for="cat in categoryFilters"
          :key="cat.key"
          class="pill-btn"
          :class="{ active: categoryFilter === cat.key }"
          @click="categoryFilter = cat.key"
        >
          {{ cat.label }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="grid grid-3">
      <div class="skeleton" style="height: 240px" />
      <div class="skeleton" style="height: 240px" />
      <div class="skeleton" style="height: 240px" />
    </div>
    <div v-else-if="items.length === 0" class="card empty-state">هنوز فایل رسانه‌ای در این بخش منتشر نشده است.</div>
    <div v-else class="grid grid-3">
      <div v-for="m in paginatedItems" :key="m.id" class="card card-interactive media-card">
        <div v-if="m.media_type === 'image'" class="img-wrap" @click="lightboxItem = m">
          <img :src="resolveMediaUrl(m.url)" :alt="m.title" class="media-img" />
          <span class="zoom-badge"><Maximize2 :size="14" /></span>
        </div>
        <video v-else-if="m.media_type === 'video'" controls :src="resolveMediaUrl(m.url)" class="media-video" />
        <div v-else-if="m.media_type === 'audio'" class="audio-wrap">
          <Music :size="28" color="var(--primary)" />
          <audio controls :src="resolveMediaUrl(m.url)" style="width: 100%" />
        </div>
        <div v-else class="doc-wrap">
          <FileText :size="28" color="var(--primary)" />
          <a :href="resolveMediaUrl(m.url)" target="_blank" rel="noopener" class="btn btn-outline btn-sm">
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
      </div>
    </div>

    <!-- Image Lightbox -->
    <div v-if="lightboxItem" class="lightbox" @click.self="lightboxItem = null">
      <div class="lightbox-inner">
        <button class="lightbox-close" @click="lightboxItem = null"><X :size="20" /></button>
        <img :src="resolveMediaUrl(lightboxItem.url)" :alt="lightboxItem.title" />
        <div class="lightbox-caption">{{ lightboxItem.title }}</div>
      </div>
    </div>
    <PaginationBar
      v-if="!loading && items.length > 0"
      v-model:page="currentPage"
      :total-items="items.length"
      :page-size="PAGE_SIZE"
      scroll-on-change
    />
  </div>
</template>

<style scoped>
.media-card { display: flex; flex-direction: column; gap: 10px; }
.img-wrap { position: relative; cursor: zoom-in; }
.media-img, .media-video { width: 100%; height: 200px; object-fit: cover; border-radius: 12px; display: block; }
.zoom-badge {
  position: absolute; bottom: 10px; left: 10px; width: 30px; height: 30px; border-radius: 8px;
  background: rgba(0, 0, 0, 0.55); color: #fff; display: grid; place-items: center;
}
.audio-wrap, .doc-wrap {
  padding: 20px; border-radius: 12px; background: var(--bg-subtle);
  display: flex; flex-direction: column; align-items: center; gap: 12px;
}
.meta-top { display: flex; justify-content: space-between; align-items: center; }
.muted { color: var(--text-muted); font-size: 0.85rem; margin: 0; }
.lightbox {
  position: fixed; inset: 0; z-index: 2500; background: rgba(0, 0, 0, 0.82);
  display: grid; place-items: center; padding: 20px;
}
.lightbox-inner { position: relative; max-width: 920px; width: 100%; text-align: center; }
.lightbox-inner img { max-width: 100%; max-height: 80vh; border-radius: 14px; }
.lightbox-caption { color: #fff; margin-top: 10px; font-weight: 600; }
.lightbox-close {
  position: absolute; top: -14px; left: -14px; width: 38px; height: 38px; border-radius: 50%;
  background: #fff; color: #111; border: none; display: grid; place-items: center; cursor: pointer;
}
</style>
