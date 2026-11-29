<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { Newspaper, Search, X } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { PostItem } from '../types'
import { formatJalaliDate, postCategoryLabel, resolveMediaUrl } from '../utils/format'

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

watch([category], loadPosts)
onMounted(loadPosts)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">اخبار و اطلاعیه‌های ندای مسجد</h1>
        <p class="section-subtitle">گزارش برنامه‌ها، اطلاعیه‌های کانال ایتا و مطالب فرهنگی</p>
      </div>
    </div>

    <div class="card toolbar-card">
      <div class="filter-pills">
        <button
          v-for="cat in categories"
          :key="cat.key"
          class="pill-btn"
          :class="{ active: category === cat.key }"
          @click="category = cat.key"
        >
          {{ cat.label }}
        </button>
      </div>

      <div class="search-box">
        <input v-model="search" class="input" placeholder="جستجو در عنوان یا خلاصه خبر..." @keyup.enter="loadPosts" />
        <button v-if="search" class="btn btn-outline btn-sm" @click="clearSearch" title="پاک کردن">
          <X :size="15" />
        </button>
        <button class="btn btn-primary btn-sm" @click="loadPosts">
          <Search :size="15" /> جستجو
        </button>
      </div>
    </div>

    <div v-if="loading" class="grid grid-3" style="margin-top: 20px">
      <div class="skeleton" style="height: 240px" />
      <div class="skeleton" style="height: 240px" />
      <div class="skeleton" style="height: 240px" />
    </div>
    <div v-else-if="posts.length === 0" class="card empty-state" style="margin-top: 20px">
      مطلبی با فیلتر انتخاب‌شده یافت نشد.
    </div>
    <div v-else class="grid grid-3" style="margin-top: 20px">
      <RouterLink v-for="post in posts" :key="post.id" :to="`/news/${post.slug}`" class="card card-interactive post-item">
        <img v-if="post.cover_image_url" :src="resolveMediaUrl(post.cover_image_url)" :alt="post.title" class="thumb" />
        <div v-else class="thumb-placeholder">
          <Newspaper :size="24" />
          <span>{{ postCategoryLabel(post.category) }}</span>
        </div>
        <div class="badges">
          <span class="badge">{{ postCategoryLabel(post.category) }}</span>
          <span v-if="post.is_pinned" class="badge badge-accent">سنجاق‌شده</span>
        </div>
        <h3>{{ post.title }}</h3>
        <p class="muted">{{ post.summary }}</p>
        <div class="foot">{{ formatJalaliDate(post.created_at) }} • {{ post.views_count }} بازدید</div>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.toolbar-card { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; }
.search-box { display: flex; gap: 8px; flex: 1; min-width: 250px; max-width: 380px; }
.post-item { display: flex; flex-direction: column; gap: 10px; }
.post-item h3 { margin: 0; font-size: 1.06rem; }
.thumb { width: 100%; height: 170px; object-fit: cover; border-radius: 12px; }
.thumb-placeholder {
  height: 115px; border-radius: 12px; background: linear-gradient(135deg, var(--primary-soft), var(--accent-soft));
  color: var(--primary); display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 700;
}
.badges { display: flex; gap: 6px; }
.muted { color: var(--text-muted); font-size: 0.9rem; margin: 0; }
.foot { margin-top: auto; font-size: 0.8rem; color: var(--text-muted); }
</style>
