<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  FileText,
  Film,
  Hash,
  HeartHandshake,
  HelpCircle,
  Image as ImageIcon,
  MapPin,
  Music,
  Newspaper,
  Search,
  // Hidden for now: Shield,
  Sparkles,
  Users,
} from 'lucide-vue-next'
import TagChipsRow from '../components/TagChipsRow.vue'
import { PublicApi } from '../services/api'
import type { TagHubResponse, TagSummaryItem } from '../types'
import {
  eventCategoryLabel,
  formatJalaliDate,
  formatNumberFa,
  formatToman,
  mediaCategoryLabel,
  mediaTypeLabel,
  postCategoryLabel,
  resolveMediaUrl,
} from '../utils/format'

defineOptions({ name: 'HashtagView' })

type SectionKey = 'all' | 'posts' | 'events' | 'campaigns' | 'media' | 'youth' | 'basij' | 'faqs' | 'devotional'

const route = useRoute()
const router = useRouter()

const activeTag = computed(() => {
  const raw = route.params.tag
  return typeof raw === 'string' ? decodeURIComponent(raw).trim().replace(/^#+/, '') : ''
})

const loading = ref(true)
const hub = ref<TagHubResponse | null>(null)
const allTags = ref<TagSummaryItem[]>([])
const activeSection = ref<SectionKey>('all')
const tagSearch = ref('')

const SECTION_META: Array<{ key: Exclude<SectionKey, 'all'>; label: string; routePath: string }> = [
  { key: 'posts', label: 'اخبار و اطلاعیه‌ها', routePath: '/news' },
  { key: 'events', label: 'رویدادها و نظرسنجی‌ها', routePath: '/events' },
  { key: 'campaigns', label: 'پویش‌ها و نذورات', routePath: '/donations' },
  { key: 'media', label: 'آرشیو رسانه', routePath: '/media' },
  { key: 'youth', label: 'کانون نوجوانان', routePath: '/youth' },
  // Hidden for now: { key: 'basij', label: 'پایگاه بسیج', routePath: '/basij' },
  { key: 'faqs', label: 'پرسش و پاسخ', routePath: '/qa' },
  { key: 'devotional', label: 'ادعیه و متون معنوی', routePath: '/quran?tab=sahifa' },
]

const availableTabs = computed(() => {
  if (!hub.value) return []
  const tabs: Array<{ key: SectionKey; label: string; count: number }> = [
    { key: 'all', label: 'همه بخش‌ها', count: hub.value.total },
  ]
  for (const s of SECTION_META) {
    const cnt = hub.value.counts[s.key] || 0
    if (cnt > 0) {
      tabs.push({ key: s.key, label: s.label, count: cnt })
    }
  }
  return tabs
})

const filteredDirectoryTags = computed(() => {
  const q = tagSearch.value.trim().toLowerCase()
  if (!q) return allTags.value
  return allTags.value.filter((t) => t.tag.toLowerCase().includes(q))
})

function sectionCountSummary(item: TagSummaryItem): string {
  const secs = item.sections || {}
  const labels: string[] = []
  for (const s of SECTION_META) {
    if (secs[s.key]) {
      labels.push(`${s.label.split(' ')[0]} (${formatNumberFa(secs[s.key])})`)
    }
  }
  return labels.slice(0, 3).join(' · ')
}

function showSection(key: Exclude<SectionKey, 'all'>): boolean {
  if (!hub.value) return false
  if ((hub.value.counts[key] || 0) === 0) return false
  return activeSection.value === 'all' || activeSection.value === key
}

async function loadData() {
  loading.value = true
  activeSection.value = 'all'
  try {
    const [tagsRes, hubRes] = await Promise.all([
      PublicApi.getTags(120).catch(() => ({ items: [] as TagSummaryItem[] })),
      activeTag.value ? PublicApi.getTagItems(activeTag.value) : Promise.resolve(null),
    ])
    allTags.value = tagsRes.items || []
    hub.value = hubRes
  } finally {
    loading.value = false
  }
}

function goToTagSearch() {
  const clean = tagSearch.value.trim().replace(/^#+/, '')
  if (!clean) {
    router.push('/tags')
    return
  }
  router.push(`/tags/${encodeURIComponent(clean)}`)
}

watch(activeTag, loadData)
onMounted(loadData)
</script>

<template>
  <div class="container section">
    <!-- Hero Header -->
    <div class="card tag-hero">
      <div class="tag-hero-top">
        <div>
          <div class="tag-kicker">
            <Hash :size="15" />
            <span>{{ activeTag ? 'مرور موضوعی بر اساس هشتگ' : 'فهرست هشتگ‌ها و موضوعات سایت' }}</span>
          </div>
          <h1 class="tag-hero-title">
            <template v-if="activeTag">#{{ activeTag }}</template>
            <template v-else>موضوعات و هشتگ‌های ندای مسجد</template>
          </h1>
          <p class="muted" style="margin: 6px 0 0">
            <template v-if="activeTag && hub">
              {{ formatNumberFa(hub.total) }} مطلب و برنامه مرتبط در بخش‌های مختلف سایت ذیل این هشتگ یافت شد.
            </template>
            <template v-else>
              تمام اخبار، رویدادها، پویش‌های نذورات، رسانه‌ها، برنامه‌های نوجوانان و بسیج و پرسش‌ها بر اساس موضوع دسته‌بندی شده‌اند.
            </template>
          </p>
        </div>

        <div class="tag-search-box">
          <Search :size="15" class="tag-search-ico" />
          <input
            v-model="tagSearch"
            class="tag-search-input"
            placeholder="جستجوی هشتگ..."
            aria-label="جستجوی هشتگ"
            @keyup.enter="goToTagSearch"
          />
          <button type="button" class="btn btn-primary btn-sm" @click="goToTagSearch">مشاهده</button>
        </div>
      </div>

      <div v-if="activeTag" style="margin-top: 14px; display: flex; gap: 10px; flex-wrap: wrap; align-items: center">
        <RouterLink to="/tags" class="btn btn-outline btn-sm">همه هشتگ‌ها</RouterLink>
        <TagChipsRow v-if="hub?.related_tags?.length" :tags="hub.related_tags.map((r) => r.tag)" compact />
      </div>
    </div>

    <div v-if="loading" class="grid grid-3" style="margin-top: 22px">
      <div class="skeleton" style="height: 200px" />
      <div class="skeleton" style="height: 200px" />
      <div class="skeleton" style="height: 200px" />
    </div>

    <!-- Directory View (/tags) -->
    <template v-else-if="!activeTag">
      <div v-if="filteredDirectoryTags.length === 0" class="card empty-state" style="margin-top: 22px">
        هنوز هشتگی در بخش‌های سایت ثبت نشده است.
      </div>
      <div v-else class="tags-directory-grid" style="margin-top: 22px">
        <RouterLink
          v-for="item in filteredDirectoryTags"
          :key="item.tag"
          :to="`/tags/${encodeURIComponent(item.tag)}`"
          class="card card-interactive tag-dir-card"
        >
          <div class="tag-dir-head">
            <span class="tag-dir-name"><Hash :size="15" /> {{ item.tag }}</span>
            <span class="badge tabular">{{ formatNumberFa(item.count) }} مورد</span>
          </div>
          <div class="muted small">{{ sectionCountSummary(item) }}</div>
        </RouterLink>
      </div>
    </template>

    <!-- Specific Hashtag Results View (/tags/:tag) -->
    <template v-else-if="hub">
      <div v-if="hub.total === 0" class="card empty-state" style="margin-top: 22px">
        <p style="margin: 0 0 12px">مطلبی با هشتگ <strong>#{{ activeTag }}</strong> یافت نشد.</p>
        <RouterLink to="/tags" class="btn btn-primary btn-sm">مشاهده همه هشتگ‌ها</RouterLink>
      </div>

      <template v-else>
        <!-- Section Filter Tabs -->
        <div class="section-tabs" role="tablist" aria-label="فیلتر بخش‌های مرتبط">
          <button
            v-for="tab in availableTabs"
            :key="tab.key"
            type="button"
            role="tab"
            class="section-tab-btn"
            :class="{ active: activeSection === tab.key }"
            @click="activeSection = tab.key"
          >
            <span>{{ tab.label }}</span>
            <span class="tab-count tabular">{{ formatNumberFa(tab.count) }}</span>
          </button>
        </div>

        <div class="hub-sections-stack">
          <!-- 1. Posts / News -->
          <section v-if="showSection('posts')" class="hub-section">
            <div class="hub-sec-head">
              <h2><Newspaper :size="18" /> اخبار و اطلاعیه‌ها ({{ formatNumberFa(hub.counts.posts) }})</h2>
              <RouterLink :to="`/news?tag=${encodeURIComponent(activeTag)}`" class="btn btn-outline btn-sm">
                <span>فیلتر در بخش اخبار</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-3">
              <RouterLink v-for="p in hub.posts" :key="p.id" :to="`/news/${p.slug}`" class="card card-interactive hub-card">
                <img v-if="p.cover_image_url" :src="resolveMediaUrl(p.cover_image_url)" :alt="p.title" class="hub-thumb" loading="lazy" />
                <div class="meta-inline">
                  <span class="meta-cat">{{ postCategoryLabel(p.category) }}</span>
                  <span class="meta-sep" aria-hidden="true">·</span>
                  <span class="tabular">{{ formatJalaliDate(p.created_at) }}</span>
                </div>
                <h3 class="hub-card-title">{{ p.title }}</h3>
                <p v-if="p.summary" class="muted hub-card-desc">{{ p.summary }}</p>
                <TagChipsRow :tags="p.tags" :active-tag="activeTag" compact :max="4" />
              </RouterLink>
            </div>
          </section>

          <!-- 2. Events & Polls -->
          <section v-if="showSection('events')" class="hub-section">
            <div class="hub-sec-head">
              <h2><Calendar :size="18" /> رویدادها، مراسمات و نظرسنجی‌ها ({{ formatNumberFa(hub.counts.events) }})</h2>
              <RouterLink :to="`/events?tag=${encodeURIComponent(activeTag)}`" class="btn btn-outline btn-sm">
                <span>فیلتر در بخش رویدادها</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-2">
              <RouterLink v-for="e in hub.events" :key="e.id" :to="`/events/${e.slug}`" class="card card-interactive hub-card">
                <img v-if="e.cover_image_url" :src="resolveMediaUrl(e.cover_image_url)" :alt="e.title" class="hub-thumb" loading="lazy" />
                <div class="meta-inline">
                  <span class="meta-cat">{{ eventCategoryLabel(e.category) }}</span>
                  <span v-if="e.start_at" class="meta-sep" aria-hidden="true">·</span>
                  <span v-if="e.start_at">{{ e.start_at }}</span>
                </div>
                <h3 class="hub-card-title">{{ e.title }}</h3>
                <p v-if="e.summary" class="muted hub-card-desc">{{ e.summary }}</p>
                <div class="meta-inline tabular">
                  <span v-if="e.location"><MapPin :size="13" /> {{ e.location }}</span>
                  <span v-if="e.event_type !== 'poll'"><Users :size="13" /> {{ formatNumberFa(e.registered_count) }} ثبت‌نام</span>
                </div>
                <TagChipsRow :tags="e.tags" :active-tag="activeTag" compact :max="4" />
              </RouterLink>
            </div>
          </section>

          <!-- 3. Campaigns / Donations -->
          <section v-if="showSection('campaigns')" class="hub-section">
            <div class="hub-sec-head">
              <h2><HeartHandshake :size="18" /> پویش‌ها و نذورات ({{ formatNumberFa(hub.counts.campaigns) }})</h2>
              <RouterLink :to="`/donations?tag=${encodeURIComponent(activeTag)}`" class="btn btn-outline btn-sm">
                <span>مشاهده در نذورات</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-3">
              <RouterLink
                v-for="c in hub.campaigns"
                :key="c.id"
                :to="`/donations?campaign=${encodeURIComponent(c.slug)}&tag=${encodeURIComponent(activeTag)}`"
                class="card card-interactive hub-card"
              >
                <div class="meta-inline">
                  <span class="meta-cat">{{ c.category }}</span>
                </div>
                <h3 class="hub-card-title">{{ c.title }}</h3>
                <p v-if="c.description" class="muted hub-card-desc">{{ c.description }}</p>
                <div class="meta-inline tabular">
                  <span>جمع‌آوری‌شده: <strong>{{ formatToman(c.collected_amount_toman) }}</strong></span>
                </div>
                <TagChipsRow :tags="c.tags" :active-tag="activeTag" compact :max="4" />
              </RouterLink>
            </div>
          </section>

          <!-- 4. Media Gallery -->
          <section v-if="showSection('media')" class="hub-section">
            <div class="hub-sec-head">
              <h2><ImageIcon :size="18" /> آرشیو رسانه ({{ formatNumberFa(hub.counts.media) }})</h2>
              <RouterLink :to="`/media?tag=${encodeURIComponent(activeTag)}`" class="btn btn-outline btn-sm">
                <span>فیلتر در آرشیو رسانه</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-3">
              <RouterLink
                v-for="m in hub.media"
                :key="m.id"
                :to="`/media?mediaId=${encodeURIComponent(m.id)}&tag=${encodeURIComponent(activeTag)}`"
                class="card card-interactive hub-card"
              >
                <img v-if="m.media_type === 'image'" :src="resolveMediaUrl(m.url)" :alt="m.title" class="hub-thumb" loading="lazy" />
                <div v-else class="hub-media-box">
                  <Music v-if="m.media_type === 'audio'" :size="24" />
                  <Film v-else-if="m.media_type === 'video'" :size="24" />
                  <FileText v-else :size="24" />
                  <span>{{ mediaTypeLabel(m.media_type) }}</span>
                </div>
                <div class="meta-inline">
                  <span class="meta-cat">{{ mediaCategoryLabel(m.category) }}</span>
                </div>
                <h3 class="hub-card-title">{{ m.title }}</h3>
                <p v-if="m.description" class="muted hub-card-desc">{{ m.description }}</p>
                <TagChipsRow :tags="m.tags" :active-tag="activeTag" compact :max="4" />
              </RouterLink>
            </div>
          </section>

          <!-- 5. Youth Programs -->
          <section v-if="showSection('youth')" class="hub-section">
            <div class="hub-sec-head">
              <h2><Sparkles :size="18" /> کانون نوجوانان ({{ formatNumberFa(hub.counts.youth) }})</h2>
              <RouterLink :to="`/youth?tag=${encodeURIComponent(activeTag)}`" class="btn btn-outline btn-sm">
                <span>فیلتر در بخش نوجوانان</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-3">
              <RouterLink
                v-for="y in hub.youth"
                :key="y.id"
                :to="y.linked_event_slug ? `/events/${y.linked_event_slug}` : `/youth?tag=${encodeURIComponent(activeTag)}`"
                class="card card-interactive hub-card"
              >
                <div class="meta-inline"><span class="meta-cat">{{ y.category }}</span></div>
                <h3 class="hub-card-title">{{ y.title }}</h3>
                <p v-if="y.description" class="muted hub-card-desc">{{ y.description }}</p>
                <TagChipsRow :tags="y.tags" :active-tag="activeTag" compact :max="4" />
              </RouterLink>
            </div>
          </section>

          <!-- 6. Basij Programs (Hidden for now)
          <section v-if="showSection('basij')" class="hub-section">
            <div class="hub-sec-head">
              <h2><Shield :size="18" /> پایگاه بسیج ({{ formatNumberFa(hub.counts.basij) }})</h2>
              <RouterLink :to="`/basij?tag=${encodeURIComponent(activeTag)}`" class="btn btn-outline btn-sm">
                <span>فیلتر در پایگاه بسیج</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-3">
              <RouterLink
                v-for="b in hub.basij"
                :key="b.id"
                :to="b.linked_event_slug ? `/events/${b.linked_event_slug}` : `/basij?tag=${encodeURIComponent(activeTag)}`"
                class="card card-interactive hub-card"
              >
                <div class="meta-inline"><span class="meta-cat">{{ b.category }}</span></div>
                <h3 class="hub-card-title">{{ b.title }}</h3>
                <p v-if="b.description" class="muted hub-card-desc">{{ b.description }}</p>
                <TagChipsRow :tags="b.tags" :active-tag="activeTag" compact :max="4" />
              </RouterLink>
            </div>
          </section>
          -->

          <!-- 7. FAQs -->
          <section v-if="showSection('faqs')" class="hub-section">
            <div class="hub-sec-head">
              <h2><HelpCircle :size="18" /> پرسش و پاسخ ({{ formatNumberFa(hub.counts.faqs) }})</h2>
              <RouterLink :to="`/qa?tag=${encodeURIComponent(activeTag)}`" class="btn btn-outline btn-sm">
                <span>فیلتر در پرسش و پاسخ</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-2">
              <div v-for="f in hub.faqs" :key="f.id" class="card hub-card">
                <div class="meta-inline"><span class="meta-cat">{{ f.category }}</span></div>
                <h3 class="hub-card-title">{{ f.question }}</h3>
                <p class="muted hub-card-desc">{{ f.answer }}</p>
                <TagChipsRow :tags="f.tags" :active-tag="activeTag" compact :max="4" />
              </div>
            </div>
          </section>

          <!-- 8. Devotional Texts -->
          <section v-if="showSection('devotional')" class="hub-section">
            <div class="hub-sec-head">
              <h2><BookOpen :size="18" /> ادعیه و متون معنوی ({{ formatNumberFa(hub.counts.devotional) }})</h2>
              <RouterLink to="/quran?tab=sahifa" class="btn btn-outline btn-sm">
                <span>بخش قرآن و ادعیه</span>
                <ArrowLeft :size="14" />
              </RouterLink>
            </div>
            <div class="grid grid-2">
              <div v-for="d in hub.devotional" :key="d.id" class="card hub-card">
                <div class="meta-inline">
                  <span class="meta-cat">{{ d.category }}</span>
                  <span v-if="d.source" class="meta-sep" aria-hidden="true">·</span>
                  <span v-if="d.source">{{ d.source }}</span>
                </div>
                <h3 class="hub-card-title">{{ d.title }}</h3>
                <p class="muted hub-card-desc">{{ d.text_fa }}</p>
                <TagChipsRow :tags="d.tags" :active-tag="activeTag" compact :max="4" />
              </div>
            </div>
          </section>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.tag-hero {
  background: linear-gradient(135deg, var(--bg-card), var(--primary-soft));
  padding: 26px;
}

.tag-hero-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
}

.tag-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 800;
  color: var(--primary);
  margin-bottom: 6px;
}

.tag-hero-title {
  margin: 0;
  font-size: clamp(1.35rem, 2.5vw, 1.95rem);
  font-weight: 800;
}

.tag-search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: min(100%, 300px);
  background: var(--bg-card);
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  padding: 4px 10px 4px 5px;
}

.tag-search-ico {
  color: var(--text-muted);
  flex-shrink: 0;
}

.tag-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--text-main);
  font: inherit;
  font-size: 0.88rem;
  padding: 6px 4px;
  outline: none;
}

.tags-directory-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 14px;
}

.tag-dir-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
}

.tag-dir-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tag-dir-name {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 800;
  font-size: 1rem;
  color: var(--primary);
}

.section-tabs {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-block: 20px;
}

.section-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-muted);
  font: inherit;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.section-tab-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.section-tab-btn.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #ffffff;
}

[data-theme='dark'] .section-tab-btn.active {
  color: #042f2e;
}

.tab-count {
  font-size: 0.76rem;
  opacity: 0.85;
}

.hub-sections-stack {
  display: flex;
  flex-direction: column;
  gap: 30px;
  margin-top: 10px;
}

.hub-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.hub-sec-head h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.hub-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hub-thumb {
  width: 100%;
  height: 155px;
  object-fit: cover;
  border-radius: 10px;
}

.hub-media-box {
  height: 120px;
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-weight: 700;
  font-size: 0.85rem;
}

.hub-card-title {
  margin: 0;
  font-size: 1.02rem;
  line-height: 1.5;
}

.hub-card-desc {
  margin: 0;
  font-size: 0.86rem;
  line-height: 1.7;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
