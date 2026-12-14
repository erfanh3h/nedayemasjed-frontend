<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PaginationBar from '../components/PaginationBar.vue'
import RelatedTagStrip from '../components/RelatedTagStrip.vue'
import ShareBar from '../components/ShareBar.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { HelpCircle, Send, Share2 } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { FaqItem } from '../types'

defineOptions({ name: 'QaView' })

const route = useRoute()
const router = useRouter()
const faqs = ref<FaqItem[]>([])
const sectionTags = ref<string[]>([])
const selectedCategory = ref('')
const selectedTag = ref(typeof route.query.tag === 'string' ? route.query.tag : '')
const highlightedFaqId = ref(typeof route.query.q === 'string' ? route.query.q : '')
const currentPage = ref(1)
const PAGE_SIZE = 6
const faqCategories = computed(() => Array.from(new Set(faqs.value.map((f) => f.category).filter(Boolean))))
const filteredFaqs = computed(() =>
  selectedCategory.value ? faqs.value.filter((f) => f.category === selectedCategory.value) : faqs.value,
)
const paginatedFaqs = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return filteredFaqs.value.slice(start, start + PAGE_SIZE)
})
const loading = ref(true)
const question = ref('')
const category = ref('احکام و معارف')
const guestName = ref('')
const guestMobile = ref('')
const showAskerName = ref(false)
const submitting = ref(false)

function focusLinkedFaq() {
  if (!highlightedFaqId.value) return
  const idx = filteredFaqs.value.findIndex((f) => f.id === highlightedFaqId.value)
  if (idx !== -1) {
    currentPage.value = Math.floor(idx / PAGE_SIZE) + 1
  }
}

async function shareFaq(f: FaqItem) {
  const url = `${window.location.origin}/qa?q=${encodeURIComponent(f.id)}`
  const text = `${f.question}\n\n${f.answer ? f.answer.slice(0, 180) + (f.answer.length > 180 ? '…' : '') : ''}`
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: f.question, text, url })
      return
    } catch {
      // User cancelled or share not supported; fallback to clipboard
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    appStore.toast('لینک اشتراک‌گذاری این پرسش کپی شد.', 'success')
  } catch {
    appStore.toast('امکان کپی خودکار لینک وجود ندارد.', 'error')
  }
}

async function loadFaqs() {
  loading.value = true
  try {
    faqs.value = (await PublicApi.getFaqs(undefined, selectedTag.value || undefined)).items
    focusLinkedFaq()
  } finally {
    loading.value = false
  }
}

watch(selectedCategory, () => {
  currentPage.value = 1
})

watch(selectedTag, (val) => {
  currentPage.value = 1
  const nextQuery = { ...route.query }
  if (val) {
    nextQuery.tag = val
  } else {
    delete nextQuery.tag
  }
  router.replace({ query: nextQuery }).catch(() => {})
  loadFaqs()
})

watch(
  () => route.query.tag,
  (val) => {
    const clean = typeof val === 'string' ? val : ''
    if (clean !== selectedTag.value) selectedTag.value = clean
  },
)

async function submitQuestion() {
  submitting.value = true
  try {
    await PublicApi.askFaq({
      question: question.value,
      category: category.value,
      guest_name: appStore.user ? undefined : guestName.value.trim() || undefined,
      guest_mobile: appStore.user ? undefined : guestMobile.value.trim() || undefined,
      show_asker_name: showAskerName.value,
    })
    question.value = ''
    showAskerName.value = false
    appStore.toast('پرسش شما ثبت شد و پس از پاسخ مدیر منتشر می‌گردد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت پرسش', 'error')
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  PublicApi.getTags(80)
    .then((res) => {
      sectionTags.value = (res.items || [])
        .filter((t) => (t.sections?.faqs || 0) > 0)
        .map((t) => t.tag)
    })
    .catch(() => {})
  await loadFaqs()
})
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">پرسش و پاسخ</h1>
        <p class="section-subtitle">پاسخ سوالات متداول، اشتراک‌گذاری عمومی و ارسال پرسش جدید</p>
      </div>
      <ShareBar title="پرسش و پاسخ ندای مسجد" />
    </div>

    <div class="qa-layout">
      <div class="faq-list">
        <div v-if="faqCategories.length || sectionTags.length || selectedTag" class="card" style="padding: 16px">
          <div v-if="faqCategories.length" class="filter-pills">
            <button type="button" class="pill-btn" :class="{ active: selectedCategory === '' }" @click="selectedCategory = ''">
              همه موضوعات
            </button>
            <button
              v-for="cat in faqCategories"
              :key="cat"
              type="button"
              class="pill-btn"
              :class="{ active: selectedCategory === cat }"
              @click="selectedCategory = cat"
            >
              {{ cat }}
            </button>
          </div>
          <template v-if="sectionTags.length || selectedTag">
            <div v-if="faqCategories.length" style="height: 1px; background: var(--border-color); margin-block: 12px" />
            <RelatedTagStrip v-model="selectedTag" :tags="sectionTags" />
          </template>
        </div>

        <div v-if="loading" class="skeleton" style="height: 220px" />
        <div v-else-if="filteredFaqs.length === 0" class="card empty-state">پرسشی با این فیلتر یافت نشد.</div>
        <div v-else v-for="f in paginatedFaqs" :key="f.id" class="card" :class="{ 'faq-highlight': highlightedFaqId === f.id }">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; flex-wrap: wrap">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
              <HelpCircle :size="17" color="var(--primary)" />
              <span class="badge">{{ f.category }}</span>
              <span class="muted" style="font-size: 0.78rem">
                {{ f.show_asker_name && f.asked_by ? `پرسش از: ${f.asked_by}` : 'پرسش عمومی (ناشناس)' }}
              </span>
            </div>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              style="padding: 4px 10px; font-size: 0.78rem"
              :aria-label="`اشتراک‌گذاری پرسش: ${f.question}`"
              @click="shareFaq(f)"
            >
              <Share2 :size="13" />
              <span>اشتراک‌گذاری</span>
            </button>
          </div>
          <h3 style="margin: 0 0 8px; font-size: 1.05rem">{{ f.question }}</h3>
          <p class="muted" style="white-space: pre-line; margin: 0">{{ f.answer }}</p>
          <div v-if="f.tags?.length" style="margin-top: 12px">
            <TagChipsRow :tags="f.tags" :active-tag="selectedTag" compact :max="4" />
          </div>
        </div>
        <PaginationBar
          v-if="!loading && filteredFaqs.length > 0"
          v-model:page="currentPage"
          :total-items="filteredFaqs.length"
          :page-size="PAGE_SIZE"
        />
      </div>

      <div class="card ask-card">
        <h3 style="margin-top: 0">ارسال پرسش جدید</h3>
        <form class="form-stack" @submit.prevent="submitQuestion">
          <div class="field">
            <label for="qa-category">موضوع</label>
            <select id="qa-category" v-model="category" class="select">
              <option value="احکام و معارف">احکام و معارف</option>
              <option value="برنامه‌های مسجد">برنامه‌های مسجد</option>
              <option value="نذورات و پرداخت">نذورات و پرداخت</option>
              <option value="راهنمای سایت">راهنمای سایت</option>
            </select>
          </div>
          <template v-if="!appStore.user">
            <div class="field">
              <label for="qa-guest-name">نام و نام خانوادگی (اختیاری)</label>
              <input id="qa-guest-name" v-model="guestName" class="input" placeholder="در صورت خالی ماندن به صورت ناشناس ثبت می‌شود" />
            </div>
            <div class="field">
              <label for="qa-guest-mobile">شماره موبایل (اختیاری)</label>
              <input id="qa-guest-mobile" v-model="guestMobile" class="input" dir="ltr" placeholder="09123456789" />
            </div>
          </template>
          <label class="consent-check">
            <input v-model="showAskerName" type="checkbox" />
            <span>نمایش نام من در صورت انتشار عمومی پرسش (شماره موبایل هرگز نمایش داده نمی‌شود)</span>
          </label>
          <div class="field">
            <label for="qa-question">متن پرسش *</label>
            <textarea id="qa-question" v-model="question" class="textarea" rows="4" required placeholder="سوال خود را بنویسید..." />
          </div>
          <button type="submit" class="btn btn-primary" :disabled="submitting">
            <Send :size="16" /> {{ submitting ? 'در حال ارسال...' : 'ثبت پرسش' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qa-layout { display: grid; grid-template-columns: 1.4fr 1fr; gap: 22px; align-items: start; }
@media (max-width: 900px) { .qa-layout { grid-template-columns: 1fr; } }
.faq-list { display: flex; flex-direction: column; gap: 14px; }
.ask-card { position: sticky; top: 105px; }
.form-stack { display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.consent-check { display: flex; align-items: flex-start; gap: 8px; font-size: 0.82rem; color: var(--text-muted); cursor: pointer; line-height: 1.5; }
.consent-check input { margin-top: 3px; }
.faq-highlight { border-color: var(--primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary) 22%, transparent); }
.muted { color: var(--text-muted); }
</style>
