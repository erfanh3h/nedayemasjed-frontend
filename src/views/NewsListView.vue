<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Newspaper, Paperclip, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-vue-next'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import PaginationBar from '../components/PaginationBar.vue'
import RelatedTagStrip from '../components/RelatedTagStrip.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { PublicApi } from '../services/api'
import type { CategoryItem, PostItem } from '../types'
import { formatJalaliDate, formatNumberFa, postCategoryLabel, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'NewsListView' })

const DEFAULT_CATEGORIES: Array<{ key: string; label: string }> = [
  { key: 'news', label: 'اخبار' },
  { key: 'announcement', label: 'اطلاعیه' },
  { key: 'speech', label: 'سخنرانی' },
  { key: 'cultural', label: 'فرهنگی' },
  { key: 'eitaa', label: 'بازنشر ایتا' },
  { key: 'quran', label: 'قرآنی و معارف' },
  { key: 'youth', label: 'نوجوانان' },
  // Hidden for now: { key: 'basij', label: 'بسیج' },
  { key: 'charity', label: 'خیریه و مواسات' },
  { key: 'report', label: 'گزارش تصویری' },
]

const route = useRoute()
const router = useRouter()
const posts = ref<PostItem[]>([])
const dynamicCategories = ref<CategoryItem[]>([])
const sectionTags = ref<string[]>([])
const loading = ref(true)
const category = ref('')
const selectedTag = ref(typeof route.query.tag === 'string' ? route.query.tag : '')
const search = ref('')
const fromDate = ref('')
const toDate = ref('')
const currentPage = ref(1)
const PAGE_SIZE = 9

const categories = computed(() => {
  const map = new Map<string, string>()
  const list = dynamicCategories.value.length
    ? dynamicCategories.value.map((c) => ({ key: c.key, label: c.label }))
    : DEFAULT_CATEGORIES
  for (const item of list) {
    if (item.key) map.set(item.key, item.label)
  }
  return [{ key: '', label: 'همه اخبار' }, ...Array.from(map.entries()).map(([key, label]) => ({ key, label }))]
})

const hasActiveFilters = computed(() => Boolean(category.value || selectedTag.value || search.value.trim() || fromDate.value || toDate.value))

function resolveCategoryLabel(cat: string): string {
  const found = dynamicCategories.value.find((c) => c.key === cat || c.label === cat)
  return found ? found.label : postCategoryLabel(cat)
}

const paginatedPosts = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return posts.value.slice(start, start + PAGE_SIZE)
})

watch(posts, () => {
  currentPage.value = 1
})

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
      tag: selectedTag.value || undefined,
      q: search.value.trim() || undefined,
      from_date: fromDate.value || undefined,
      to_date: toDate.value || undefined,
    })
    posts.value = res.items
  } finally {
    loading.value = false
  }
}

async function loadCategories() {
  try {
    const [catRes, tagsRes] = await Promise.all([
      PublicApi.getCategories('news'),
      PublicApi.getTags(80).catch(() => ({ items: [] })),
    ])
    dynamicCategories.value = catRes.items || []
    sectionTags.value = (tagsRes.items || [])
      .filter((t) => (t.sections?.posts || 0) > 0)
      .map((t) => t.tag)
  } catch {
    // fallback to defaults
  }
}

function clearSearch() {
  search.value = ''
  loadPosts()
}

function resetAllFilters() {
  category.value = ''
  selectedTag.value = ''
  search.value = ''
  fromDate.value = ''
  toDate.value = ''
  router.replace({ query: {} }).catch(() => {})
  loadPosts()
}

watch(category, loadPosts)
watch(selectedTag, (val) => {
  const nextQuery = { ...route.query }
  if (val) {
    nextQuery.tag = val
  } else {
    delete nextQuery.tag
  }
  router.replace({ query: nextQuery }).catch(() => {})
  loadPosts()
})
watch(
  () => route.query.tag,
  (val) => {
    const clean = typeof val === 'string' ? val : ''
    if (clean !== selectedTag.value) selectedTag.value = clean
  },
)
onMounted(() => {
  loadCategories()
  loadPosts()
})
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">اخبار و اطلاعیه‌های ندای مسجد</h1>
        <p class="section-subtitle">گزارش برنامه‌ها، اطلاعیه‌های کانال ایتا و مطالب چندرسانه‌ای مسجد</p>
      </div>
    </div>

    <div class="card filter-header-card">
      <div class="filter-top-row">
        <div class="filter-search-wrap">
          <Search :size="16" class="filter-search-ico" />
          <input
            v-model="search"
            class="filter-search-input"
            aria-label="جستجو در اخبار"
            placeholder="جستجو در عنوان یا خلاصه خبر..."
            @keyup.enter="loadPosts"
          />
          <button
            v-if="search"
            type="button"
            class="filter-clear-btn"
            title="پاک کردن جستجو"
            aria-label="پاک کردن جستجو"
            @click="clearSearch"
          >
            <X :size="14" />
          </button>
          <button type="button" class="btn btn-primary btn-sm filter-search-submit" @click="loadPosts">
            جستجو
          </button>
        </div>

        <div class="filter-controls-group">
          <PersianDatePicker
            v-model:from-value="fromDate"
            v-model:to-value="toDate"
            range
            mode="iso"
            compact
            placeholder="بازه تاریخ انتشار..."
            @range-change="loadPosts"
          />
          <div class="filter-meta-actions">
            <span v-if="!loading" class="filter-count tabular">{{ formatNumberFa(posts.length) }} مطلب</span>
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
          دسته‌بندی:
        </span>
        <div class="filter-chips-strip">
          <button
            v-for="cat in categories"
            :key="cat.key"
            type="button"
            class="filter-chip"
            :class="{ active: category === cat.key }"
            @click="category = cat.key"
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
        <img v-if="postThumbUrl(post)" :src="postThumbUrl(post)" :alt="post.title" class="thumb" loading="lazy" decoding="async" />
        <div v-else class="thumb-placeholder">
          <Newspaper :size="22" />
          <span>{{ resolveCategoryLabel(post.category) }}</span>
        </div>
        <div class="meta-inline">
          <span class="meta-cat">{{ resolveCategoryLabel(post.category) }}</span>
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
        <TagChipsRow :tags="post.tags" :active-tag="selectedTag" compact :max="3" />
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
  flex: 1 1 280px;
  min-width: 240px;
  max-width: 440px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 4px 10px 4px 5px;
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

.filter-clear-btn:hover {
  color: var(--text-main);
  background: var(--bg-subtle);
}

.filter-search-submit {
  flex-shrink: 0;
  border-radius: 8px;
}

.filter-controls-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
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
