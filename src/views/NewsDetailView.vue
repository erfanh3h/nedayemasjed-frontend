<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ArrowRight, Send, Share2 } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { PostItem } from '../types'
import { formatJalaliDate, postCategoryLabel, resolveMediaUrl } from '../utils/format'

const route = useRoute()
const post = ref<PostItem | null>(null)
const loading = ref(true)

const readingMinutes = computed(() => {
  const words = (post.value?.content || '').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 180))
})

function copyLink() {
  navigator.clipboard.writeText(window.location.href)
  appStore.toast('لینک خبر کپی شد.', 'info')
}

onMounted(async () => {
  try {
    post.value = await PublicApi.getPost(String(route.params.slug))
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="container section">
    <div v-if="loading" class="skeleton" style="height: 360px; max-width: 840px; margin-inline: auto" />
    <article v-else-if="post" class="card article-card">
      <div class="breadcrumb">
        <RouterLink to="/">خانه</RouterLink>
        <span>/</span>
        <RouterLink to="/news">اخبار</RouterLink>
        <span>/</span>
        <span class="muted">{{ postCategoryLabel(post.category) }}</span>
      </div>

      <div class="top-meta">
        <span class="badge">{{ postCategoryLabel(post.category) }}</span>
        <span class="muted">{{ formatJalaliDate(post.created_at) }}</span>
        <span class="muted">{{ post.views_count }} بازدید</span>
        <span class="muted">زمان مطالعه: {{ readingMinutes }} دقیقه</span>
      </div>

      <h1>{{ post.title }}</h1>
      <p class="lead">{{ post.summary }}</p>
      <img v-if="post.cover_image_url" :src="resolveMediaUrl(post.cover_image_url)" :alt="post.title" class="cover" />
      <div class="content-body">{{ post.content }}</div>

      <div v-if="post.tags?.length" class="tags-row">
        <span v-for="t in post.tags" :key="t" class="badge badge-neutral">#{{ t }}</span>
      </div>

      <div class="article-actions">
        <a v-if="post.eitaa_message_url" :href="post.eitaa_message_url" target="_blank" rel="noopener" class="btn btn-accent">
          <Send :size="16" /> مشاهده در ایتا
        </a>
        <button class="btn btn-outline" @click="copyLink">
          <Share2 :size="16" /> کپی لینک
        </button>
        <RouterLink to="/news" class="btn btn-ghost">
          <ArrowRight :size="16" /> بازگشت به اخبار
        </RouterLink>
      </div>
    </article>
    <div v-else class="card empty-state">مطلب مورد نظر یافت نشد.</div>
  </div>
</template>

<style scoped>
.article-card { max-width: 840px; margin-inline: auto; padding: 30px; }
.breadcrumb { display: flex; gap: 8px; font-size: 0.83rem; color: var(--text-muted); margin-bottom: 14px; }
.breadcrumb a:hover { color: var(--primary); }
.top-meta { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.muted { color: var(--text-muted); font-size: 0.85rem; }
.lead { font-size: 1.03rem; color: var(--text-muted); line-height: 1.8; }
.cover { width: 100%; max-height: 400px; object-fit: cover; border-radius: 14px; margin-block: 14px; }
.content-body { white-space: pre-line; line-height: 2; font-size: 1rem; margin-block: 18px; }
.tags-row { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 16px; }
.article-actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--border-color); }
</style>
