<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Newspaper, Search, X } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { PostItem } from '../types'
import { formatJalaliDate, formatNumberFa, postCategoryLabel, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'NewsListView' })

const posts = ref<PostItem[]>([])
const loading = ref(true)
const search = ref('')
const category = ref('')

const categories = [
  { key: '', label: 'همه مطالب' },
  { key: 'news', label: 'اخبار' },
  { key: 'announcement', label: 'اطلاعیه' },
  { key: 'cultural', label: 'فرهنگی' },
  { key: 'speech', label: 'سخنرانی' },
  { key: 'eitaa', label: 'بازنشر ایتا' },
]

async function loadPosts() {
  loading.value = true
  try {
    const res = await PublicApi.getPosts({
      category: category.value || undefined,
      q: search.value.trim() || undefined,
    })
    posts.value = res.items
  } finally {
    loading.value = false
  }
}

function clearSearch() {
  search.value = ''
  loadPosts()
}

watch(category, loadPosts)
onMounted(loadPosts)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">اخبار و اطلاعیه‌های ندای مسجد</h1>
        <p class="section-subtitle">گزارش برنامه‌ها، اطلاعیه‌های کانال ایتا و مطالب فرهنگی مسجد</p>
      </div>
    </div>

    <div class="card toolbar-card">
      <div class="filter-pills">
        <button
          v-for="cat in categories"
          :key="cat.key"
          type="button"
          class="pill-btn"
          :class="{ active: category === cat.key }"
          @click="category = cat.key"
        >
          {{ cat.label }}
        </button>
      </div>
      <div class="search-box">
        <input
          v-model="search"
          class="input"
          placeholder="جستجو در عنوان یا خلاصه خبر..."
          @keyup.enter="loadPosts"
        />
        <button v-if="search" type="button" class="btn btn-outline btn-sm" title="پاک کردن" aria-label="پاک کردن جستجو" @click="clearSearch">
          <X :size="15" />
        </button>
        <button type="button" class="btn btn-primary btn-sm" @click="loadPosts">
          <Search :size="15" /> جستجو
        </button>
      </div>
    </div>

    <div v-if="loading" class="grid grid-3" style="margin-top: 22px">
      <div class="skeleton" style="height: 250px" />
      <div class="skeleton" style="height: 250px" />
      <div class="skeleton" style="height: 250px" />
    </div>

    <div v-else-if="posts.length === 0" class="card empty-state" style="margin-top: 22px">
      مطلبی با فیلتر انتخاب‌شده یافت نشد.
    </div>

    <div v-else class="grid grid-3" style="margin-top: 22px">
      <RouterLink v-for="post in posts" :key="post.id" :to="`/news/${post.slug}`" class="card card-interactive post-item">
        <img v-if="post.cover_image_url" :src="resolveMediaUrl(post.cover_image_url)" :alt="post.title" class="thumb" />
        <div v-else class="thumb-placeholder">
          <Newspaper :size="22" />
          <span>{{ postCategoryLabel(post.category) }}</span>
        </div>
        <div class="meta-inline">
          <span class="meta-cat">{{ postCategoryLabel(post.category) }}</span>
          <template v-if="post.is_pinned">
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="meta-accent">سنجاق‌شده</span>
          </template>
        </div>
        <h3>{{ post.title }}</h3>
        <p class="muted">{{ post.summary }}</p>
        <div class="foot tabular">
          {{ formatJalaliDate(post.created_at) }} · {{ formatNumberFa(post.views_count) }} بازدید
        </div>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.toolbar-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 16px 20px;
}

.search-box {
  display: flex;
  gap: 8px;
  flex: 1;
  min-width: 240px;
  max-width: 390px;
}

.post-item {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.post-item h3 {
  margin: 0;
  font-size: 1.06rem;
  font-weight: 800;
  line-height: 1.45;
}

.thumb {
  width: 100%;
  height: 175px;
  object-fit: cover;
  border-radius: 11px;
}

.thumb-placeholder {
  height: 125px;
  border-radius: 11px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 700;
  font-size: 0.88rem;
}

.muted {
  color: var(--text-muted);
  font-size: 0.9rem;
  margin: 0;
}

.foot {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--border-color);
  font-size: 0.8rem;
  color: var(--text-muted);
}
</style>
