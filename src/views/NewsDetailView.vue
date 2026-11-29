<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { ArrowRight, Send } from 'lucide-vue-next'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import type { PostItem } from '../types'
import { formatJalaliDate, formatNumberFa, postCategoryLabel, resolveMediaUrl } from '../utils/format'

const route = useRoute()
const post = ref<PostItem | null>(null)
const loading = ref(true)

const readingMinutes = computed(() => {
  const words = (post.value?.content || '').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 180))
})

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
    <div v-if="loading" class="skeleton" style="height: 360px; max-width: 780px; margin-inline: auto" />

    <article v-else-if="post" class="card article-card">
      <nav class="breadcrumb" aria-label="مسیر صفحه">
        <RouterLink to="/">خانه</RouterLink>
        <span>/</span>
        <RouterLink to="/news">اخبار و اطلاعیه‌ها</RouterLink>
        <span>/</span>
        <span class="muted">{{ postCategoryLabel(post.category) }}</span>
      </nav>

      <div class="meta-inline" style="margin-bottom: 12px">
        <span class="meta-cat">{{ postCategoryLabel(post.category) }}</span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span class="tabular">{{ formatJalaliDate(post.created_at) }}</span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span class="tabular">{{ formatNumberFa(post.views_count) }} بازدید</span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span class="tabular">مطالعه {{ formatNumberFa(readingMinutes) }} دقیقه</span>
      </div>

      <h1 class="article-title">{{ post.title }}</h1>
      <p v-if="post.summary" class="lead">{{ post.summary }}</p>

      <img v-if="post.cover_image_url" :src="resolveMediaUrl(post.cover_image_url)" :alt="post.title" class="cover" />

      <div class="content-body">{{ post.content }}</div>

      <div v-if="post.tags?.length" class="tags-row">
        <span v-for="(t, i) in post.tags" :key="t" class="tag-text">
          <span v-if="i > 0" class="meta-sep">·</span> #{{ t }}
        </span>
      </div>

      <div class="article-actions">
        <a v-if="post.eitaa_message_url" :href="post.eitaa_message_url" target="_blank" rel="noopener" class="btn btn-accent">
          <Send :size="16" /> مشاهده در ایتا
        </a>
        <ShareBar :title="post.title" :summary="post.summary" />
        <RouterLink to="/news" class="btn btn-ghost" style="margin-right: auto">
          <ArrowRight :size="16" /> بازگشت به اخبار
        </RouterLink>
      </div>
    </article>

    <div v-else class="card empty-state">مطلب مورد نظر یافت نشد.</div>
  </div>
</template>

<style scoped>
.article-card {
  max-width: 780px;
  margin-inline: auto;
  padding: 36px 40px;
}

@media (max-width: 640px) {
  .article-card {
    padding: 24px 20px;
  }
}

.breadcrumb {
  display: flex;
  gap: 8px;
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-bottom: 18px;
}

.breadcrumb a:hover {
  color: var(--primary);
}

.article-title {
  margin: 0 0 12px;
  font-size: clamp(1.5rem, 2.8vw, 2.1rem);
  font-weight: 800;
  line-height: 1.38;
  text-wrap: balance;
}

.lead {
  font-size: 1.04rem;
  color: var(--text-muted);
  line-height: 1.9;
  margin: 0 0 22px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--border-color);
}

.cover {
  width: 100%;
  max-height: 420px;
  object-fit: cover;
  border-radius: 14px;
  margin-bottom: 22px;
}

.content-body {
  white-space: pre-line;
  line-height: 2.08;
  font-size: 1.02rem;
  color: var(--text-main);
}

.tags-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 24px;
  font-size: 0.84rem;
  color: var(--text-muted);
}

.article-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
  margin-top: 26px;
  padding-top: 20px;
  border-top: 1px solid var(--border-color);
}
</style>
