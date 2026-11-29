<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { Send } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { PostItem } from '../types'
import { formatJalaliDate, postCategoryLabel, resolveMediaUrl } from '../utils/format'

const route = useRoute()
const post = ref<PostItem | null>(null)
const loading = ref(true)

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
    <div v-if="loading" class="card">در حال بارگذاری...</div>
    <article v-else-if="post" class="card article-card">
      <div class="top-meta">
        <span class="badge">{{ postCategoryLabel(post.category) }}</span>
        <span class="muted">{{ formatJalaliDate(post.created_at) }}</span>
        <span class="muted">{{ post.views_count }} بازدید</span>
      </div>
      <h1>{{ post.title }}</h1>
      <p class="lead">{{ post.summary }}</p>
      <img v-if="post.cover_image_url" :src="resolveMediaUrl(post.cover_image_url)" :alt="post.title" class="cover" />
      <div class="content-body">{{ post.content }}</div>

      <div class="article-actions">
        <a v-if="post.eitaa_message_url" :href="post.eitaa_message_url" target="_blank" rel="noopener" class="btn btn-accent">
          <Send :size="16" /> مشاهده در ایتا
        </a>
        <RouterLink to="/news" class="btn btn-outline">بازگشت به اخبار</RouterLink>
      </div>
    </article>
    <div v-else class="card">مطلب مورد نظر یافت نشد.</div>
  </div>
</template>

<style scoped>
.article-card { max-width: 860px; margin-inline: auto; padding: 28px; }
.top-meta { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.muted { color: var(--text-muted); font-size: 0.85rem; }
.lead { font-size: 1.05rem; color: var(--text-muted); }
.cover { width: 100%; max-height: 400px; object-fit: cover; border-radius: 14px; margin-block: 14px; }
.content-body { white-space: pre-line; line-height: 1.95; font-size: 1rem; margin-block: 18px; }
.article-actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 24px; }
</style>
