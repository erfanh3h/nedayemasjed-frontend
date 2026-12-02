<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import PaginationBar from '../components/PaginationBar.vue'
import { HelpCircle, Send } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { FaqItem } from '../types'

defineOptions({ name: 'QaView' })

const faqs = ref<FaqItem[]>([])
const currentPage = ref(1)
const PAGE_SIZE = 6
const paginatedFaqs = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return faqs.value.slice(start, start + PAGE_SIZE)
})
const loading = ref(true)
const question = ref('')
const category = ref('احکام و معارف')
const guestName = ref('')
const guestMobile = ref('')
const submitting = ref(false)

async function loadFaqs() {
  loading.value = true
  try {
    faqs.value = (await PublicApi.getFaqs()).items
  } finally {
    loading.value = false
  }
}

async function submitQuestion() {
  submitting.value = true
  try {
    await PublicApi.askFaq({
      question: question.value,
      category: category.value,
      guest_name: appStore.user ? undefined : guestName.value,
      guest_mobile: appStore.user ? undefined : guestMobile.value,
    })
    question.value = ''
    appStore.toast('پرسش شما ثبت شد و پس از پاسخ مدیر منتشر می‌گردد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت پرسش', 'error')
  } finally {
    submitting.value = false
  }
}

onMounted(loadFaqs)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">پرسش و پاسخ شرعی، فرهنگی و راهنما</h1>
        <p class="section-subtitle">پاسخ سوالات متداول و امکان ارسال پرسش جدید توسط اعضا و مهمانان</p>
      </div>
    </div>

    <div class="qa-layout">
      <div class="faq-list">
        <div v-if="loading" class="skeleton" style="height: 220px" />
        <div v-else-if="faqs.length === 0" class="card empty-state">هنوز پرسشی منتشر نشده است.</div>
        <div v-else v-for="f in paginatedFaqs" :key="f.id" class="card">
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px">
            <HelpCircle :size="17" color="var(--primary)" />
            <span class="badge">{{ f.category }}</span>
          </div>
          <h3 style="margin: 0 0 8px; font-size: 1.05rem">{{ f.question }}</h3>
          <p class="muted" style="white-space: pre-line; margin: 0">{{ f.answer }}</p>
        </div>
        <PaginationBar
          v-if="!loading && faqs.length > 0"
          v-model:page="currentPage"
          :total-items="faqs.length"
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
            <div class="field"><label for="qa-guest-name">نام و نام خانوادگی *</label><input id="qa-guest-name" v-model="guestName" class="input" required /></div>
            <div class="field"><label for="qa-guest-mobile">شماره موبایل *</label><input id="qa-guest-mobile" v-model="guestMobile" class="input" dir="ltr" required placeholder="09123456789" /></div>
          </template>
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
.muted { color: var(--text-muted); }
</style>
