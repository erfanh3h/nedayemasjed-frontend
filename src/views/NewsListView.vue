<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { PublicApi } from '../services/api'
import type { PostItem } from '../types'
import { formatJalaliDate, postCategoryLabel, resolveMediaUrl } from '../utils/format'

const posts = ref<PostItem[]>([])
const loading = ref(true)
const search = ref('')
const category = ref('')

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

    <div class="card filter-bar">
      <input v-model="search" class="input" placeholder="جستجو در اخبار..." @keyup.enter="loadPosts" />
      <select v-model="category" class="select">
        <option value="">همه دسته‌ها</option>
        <option value="news">اخبار</option>
        <option value="announcement">اطلاعیه</option>
        <option value="cultural">فرهنگی</option>
        <option value="speech">سخنرانی</option>
        <option value="eitaa">بازنشر ایتا</option>
      </select>
      <button class="btn btn-primary" @click="loadPosts">جستجو</button>
    </div>

    <div v-if="loading" class="card" style="margin-top: 20px">در حال دریافت اخبار...</div>
    <div v-else-if="posts.length === 0" class="card" style="margin-top: 20px">مطلبی یافت نشد.</div>
    <div v-else class="grid grid-3" style="margin-top: 20px">
      <RouterLink v-for="post in posts" :key="post.id" :to="`/news/${post.slug}`" class="card post-item">
        <img v-if="post.cover_image_url" :src="resolveMediaUrl(post.cover_image_url)" :alt="post.title" class="thumb" />
        <div class="badges">
          <span class="badge">{{ postCategoryLabel(post.category) }}</span>
          <span v-if="post.is_pinned" class="badge badge-accent">ویژه</span>
        </div>
        <h3>{{ post.title }}</h3>
        <p class="muted">{{ post.summary }}</p>
        <div class="foot">{{ formatJalaliDate(post.created_at) }} • {{ post.views_count }} بازدید</div>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped>
.filter-bar { display: grid; grid-template-columns: 2fr 1fr auto; gap: 12px; }
@media (max-width: 720px) { .filter-bar { grid-template-columns: 1fr; } }
.post-item { display: flex; flex-direction: column; gap: 10px; }
.post-item h3 { margin: 0; font-size: 1.08rem; }
.thumb { width: 100%; height: 170px; object-fit: cover; border-radius: 12px; }
.badges { display: flex; gap: 6px; }
.muted { color: var(--text-muted); font-size: 0.9rem; margin: 0; }
.foot { margin-top: auto; font-size: 0.8rem; color: var(--text-muted); }
</style>
