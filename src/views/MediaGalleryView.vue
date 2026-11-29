<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { FileText, Film, Image as ImageIcon, Music } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { MediaItem } from '../types'
import { formatJalaliDate, resolveMediaUrl } from '../utils/format'

const items = ref<MediaItem[]>([])
const loading = ref(true)
const mediaType = ref('')

async function loadMedia() {
  loading.value = true
  try {
    const res = await PublicApi.getMedia(mediaType.value || undefined)
    items.value = res.items
  } finally {
    loading.value = false
  }
}

watch(mediaType, loadMedia)
onMounted(loadMedia)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">آرشیو رسانه ندای مسجد</h1>
        <p class="section-subtitle">صوت سخنرانی‌ها، مداحی، ویدئوها و گالری تصاویر میزبانی‌شده روی سرور مسجد</p>
      </div>
      <select v-model="mediaType" class="select" style="max-width: 200px">
        <option value="">همه فایل‌ها</option>
        <option value="image">تصاویر</option>
        <option value="audio">صوت و سخنرانی</option>
        <option value="video">ویدئو</option>
        <option value="document">جزوات و اسناد</option>
      </select>
    </div>

    <div v-if="loading" class="card">در حال بارگذاری آرشیو...</div>
    <div v-else-if="items.length === 0" class="card">هنوز فایل رسانه‌ای در گالری عمومی منتشر نشده است.</div>
    <div v-else class="grid grid-3">
      <div v-for="m in items" :key="m.id" class="card media-card">
        <img v-if="m.media_type === 'image'" :src="resolveMediaUrl(m.url)" :alt="m.title" class="media-img" />
        <video v-else-if="m.media_type === 'video'" controls :src="resolveMediaUrl(m.url)" class="media-video" />
        <div v-else-if="m.media_type === 'audio'" class="audio-wrap">
          <Music :size="28" />
          <audio controls :src="resolveMediaUrl(m.url)" style="width: 100%" />
        </div>
        <div v-else class="doc-wrap">
          <FileText :size="28" />
          <a :href="resolveMediaUrl(m.url)" target="_blank" rel="noopener" class="btn btn-outline">دانلود فایل</a>
        </div>

        <div class="meta-top">
          <span class="badge">
            <ImageIcon v-if="m.media_type === 'image'" :size="12" />
            <Film v-else-if="m.media_type === 'video'" :size="12" />
            <Music v-else-if="m.media_type === 'audio'" :size="12" />
            <FileText v-else :size="12" />
            {{ m.category }}
          </span>
          <span class="muted">{{ formatJalaliDate(m.created_at) }}</span>
        </div>
        <h3 style="margin: 0">{{ m.title }}</h3>
        <p v-if="m.description" class="muted">{{ m.description }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.media-card { display: flex; flex-direction: column; gap: 10px; }
.media-img, .media-video { width: 100%; height: 200px; object-fit: cover; border-radius: 12px; }
.audio-wrap, .doc-wrap {
  padding: 18px; border-radius: 12px; background: var(--bg-subtle);
  display: flex; flex-direction: column; align-items: center; gap: 10px;
}
.meta-top { display: flex; justify-content: space-between; align-items: center; }
.muted { color: var(--text-muted); font-size: 0.85rem; margin: 0; }
</style>
