<script setup lang="ts">
import { onMounted, ref, watch, computed } from 'vue'
import { RouterLink } from 'vue-router'
import { Newspaper, Paperclip, Search, X } from 'lucide-vue-next'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import PaginationBar from '../components/PaginationBar.vue'
import { PublicApi } from '../services/api'
import type { PostItem } from '../types'
import { formatJalaliDate, formatNumberFa, postCategoryLabel, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'NewsListView' })

const posts = ref<PostItem[]>([])
const currentPage = ref(1)
const PAGE_SIZE = 9
const paginatedPosts = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return posts.value.slice(start, start + PAGE_SIZE)
})
watch(posts, () => { currentPage.value = 1 })
const loading = ref(true)
const search = ref('')
const category = ref('')
const fromDate = ref('')
const toDate = ref('')

const categories = [
  { key: '', label: 'همه مطالب' },
  { key: 'news', label: 'اخبار' },
  { key: 'announcement', label: 'اطلاعیه' },
  { key: 'cultural', label: 'فرهنگی' },
  { key: 'speech', label: 'سخنرانی' },
  { key: 'eitaa', label: 'بازنشر ایتا' },
  { key: 'quran', label: 'قرآنی و معارف' },
  { key: 'youth', label: 'نوجوانان' },
  { key: 'basij', label: 'بسیج' },
  { key: 'charity', label: 'خیریه و مواسات' },
  { key: 'report', label: 'گزارش تصویری' },
]

function postThumbUrl(post: PostItem): string {
  if (post.cover_image_url) return resolveMediaUrl(post.cover_image_url)
  const firstImg = (post.attachments || []).find((a) => a.file_type === 'image' && a.url)
  return firstImg ? resolveMediaUrl(firstImg.url) : ''
}

async function loadPosts() {
  loading.value = true
  try {
    const res = await PublicApi.getPosts({
      category: category.value || undefined,
      q: search.value.trim() || undefined,
      from_date: fromDate.value || undefined,
      to_date: toDate.value || undefined,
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
        <p class="section-subtitle">گزارش برنامه‌ها، اطلاعیه‌های کانال ایتا و مطالب چندرسانه‌ای مسجد</p>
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
      <div class="toolbar-right">
        <PersianDatePicker
          v-model:from-value="fromDate"
          v-model:to-value="toDate"
          range
          mode="iso"
          compact
          placeholder="بازه تاریخ..."
          @range-change="loadPosts"
        />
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
      <RouterLink v-for="post in paginatedPosts" :key="post.id" :to="`/news/${post.slug}`" class="card card-interactive post-item">
        <img v-if="postThumbUrl(post)" :src="postThumbUrl(post)" :alt="post.title" class="thumb" />
        <div v-else class="thumb-placeholder">
          <Newspaper :size="22" />
          <span>{{ postCategoryLabel(post.category) }}</span>
        </div>
        <div class="meta-inline">
          <span class="meta-cat">{{ postCategoryLabel(post.category) }}</span>
          <template v-if="post.attachments?.length">
            <span class="meta-sep" aria-hidden="true">·</span>
            <span class="meta-att tabular"><Paperclip :size="12" /> {{ formatNumberFa(post.attachments.length) }} فایل</span>
          </template>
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
    <PaginationBar
      v-if="!loading && posts.length > 0"
      v-model:page="currentPage"
      :total-items="posts.length"
      :page-size="PAGE_SIZE"
      scroll-on-change
    />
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

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  flex: 1;
  justify-content: flex-end;
}

.search-box {
  display: flex;
  gap: 8px;
  flex: 1;
  min-width: 220px;
  max-width: 360px;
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

.meta-att {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--primary);
  font-weight: 700;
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

@media (max-width: 640px) {
  .toolbar-right {
    width: 100%;
    justify-content: stretch;
  }
  .search-box {
    min-width: 0;
    max-width: none;
    width: 100%;
  }
}
</style>
