<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { HeartHandshake, UserCheck } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { CampaignItem } from '../types'
import { formatJalaliDate, formatToman, resolveMediaUrl } from '../utils/format'

const route = useRoute()
const campaigns = ref<CampaignItem[]>([])
const recentDonors = ref<Array<{ id: string; donor_name: string; target_title: string; amount_toman: number; verified_at: string }>>([])
const selectedCampaignId = ref('')
const amount = ref<number>(100000)
const guestName = ref('')
const guestMobile = ref('')
const isAnonymous = ref(false)
const note = ref('')
const submitting = ref(false)

const selectedCampaign = computed(() =>
  campaigns.value.find((c) => c.id === selectedCampaignId.value || c.slug === selectedCampaignId.value) || campaigns.value[0] || null,
)

onMounted(async () => {
  const [cRes, rRes] = await Promise.all([PublicApi.getCampaigns(), PublicApi.getRecentDonations()])
  campaigns.value = cRes.items
  recentDonors.value = rRes.items
  const querySlug = String(route.query.campaign || '')
  const matched = campaigns.value.find((c) => c.slug === querySlug || c.id === querySlug)
  if (matched) {
    selectedCampaignId.value = matched.id
  } else if (campaigns.value.length > 0) {
    selectedCampaignId.value = campaigns.value[0].id
  }
})

async function handleDonate() {
  if (!selectedCampaign.value) return
  submitting.value = true
  try {
    const res = await PublicApi.initiatePayment({
      purpose: 'donation',
      target_id: selectedCampaign.value.id,
      amount_toman: Number(amount.value),
      description: note.value || `حمایت از ${selectedCampaign.value.title}`,
      guest_name: appStore.user ? undefined : guestName.value,
      guest_mobile: appStore.user ? undefined : guestMobile.value,
      is_anonymous_public: isAnonymous.value,
      callback_url: `${window.location.origin}/payment/callback`,
    })
    window.location.href = res.payment_url
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در اتصال به درگاه', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">نذورات، صدقات و حمایت‌های مردمی</h1>
        <p class="section-subtitle">پرداخت آنلاین با قابلیت مشارکت به نام عضو یا مهمان (بدون نیاز به ثبت‌نام)</p>
      </div>
    </div>

    <div class="donations-layout">
      <div class="campaigns-col">
        <div
          v-for="camp in campaigns"
          :key="camp.id"
          class="card camp-box"
          :class="{ active: selectedCampaign?.id === camp.id }"
          @click="selectedCampaignId = camp.id"
        >
          <img v-if="camp.cover_image_url" :src="resolveMediaUrl(camp.cover_image_url)" :alt="camp.title" class="thumb" />
          <div class="camp-head">
            <span class="badge">{{ camp.category }}</span>
            <span class="badge badge-accent">{{ camp.allow_guest ? 'مهمان و عضو' : 'ویژه اعضا' }}</span>
          </div>
          <h3>{{ camp.title }}</h3>
          <p class="muted">{{ camp.description }}</p>
          <div class="progress-track">
            <div
              class="progress-fill"
              :style="{
                width: `${
                  camp.goal_amount_toman > 0
                    ? Math.min(100, (camp.collected_amount_toman / camp.goal_amount_toman) * 100)
                    : 100
                }%`,
              }"
            />
          </div>
          <div class="progress-nums">
            <span>جمع‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
            <span v-if="camp.goal_amount_toman > 0">هدف: {{ formatToman(camp.goal_amount_toman) }}</span>
          </div>
        </div>

        <div class="card" style="margin-top: 20px">
          <h3 style="margin-top: 0">تازه‌ترین مشارکت‌های تاییدشده</h3>
          <div v-if="recentDonors.length === 0" class="muted">هنوز مشارکتی ثبت نشده است.</div>
          <div v-else class="donor-list">
            <div v-for="d in recentDonors" :key="d.id" class="donor-row">
              <div>
                <strong>{{ d.donor_name }}</strong>
                <div class="muted small">{{ d.target_title }} • {{ formatJalaliDate(d.verified_at) }}</div>
              </div>
              <span class="badge">{{ formatToman(d.amount_toman) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card checkout-box">
        <h3 style="margin-top: 0">فرم پرداخت نذر و حمایت</h3>
        <form v-if="selectedCampaign" class="pay-form" @submit.prevent="handleDonate">
          <div class="selected-banner">پویش انتخاب‌شده: <strong>{{ selectedCampaign.title }}</strong></div>

          <div class="preset-grid">
            <button
              v-for="preset in selectedCampaign.preset_amounts"
              :key="preset"
              type="button"
              class="btn"
              :class="amount === preset ? 'btn-primary' : 'btn-outline'"
              @click="amount = preset"
            >
              {{ formatToman(preset) }}
            </button>
          </div>

          <div class="field">
            <label>مبلغ دلخواه (تومان)</label>
            <input v-model.number="amount" type="number" min="1000" step="1000" class="input" required />
          </div>

          <div v-if="appStore.user" class="logged-info">
            <UserCheck :size="18" />
            <span>پرداخت با نام: {{ appStore.user.full_name }} ({{ appStore.user.mobile }})</span>
          </div>
          <template v-else>
            <div class="field">
              <label>نام و نام خانوادگی (مهمان) *</label>
              <input v-model="guestName" class="input" required placeholder="نام خیر گرامی" />
            </div>
            <div class="field">
              <label>شماره موبایل (مهمان) *</label>
              <input v-model="guestMobile" class="input" dir="ltr" required placeholder="09123456789" />
            </div>
          </template>

          <label class="check-row">
            <input v-model="isAnonymous" type="checkbox" />
            <span>نام من در فهرست عمومی خیرین به صورت «نیکوکار ناشناس» نمایش داده شود</span>
          </label>

          <div class="field">
            <label>نیت یا یادداشت (اختیاری)</label>
            <input v-model="note" class="input" placeholder="مثلاً به نیت سلامتی و تعجیل در فرج" />
          </div>

          <button type="submit" class="btn btn-primary" :disabled="submitting">
            <HeartHandshake :size="18" />
            {{ submitting ? 'در حال انتقال به درگاه...' : `پرداخت ${formatToman(amount)}` }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<style scoped>
.donations-layout { display: grid; grid-template-columns: 1.25fr 1fr; gap: 24px; align-items: start; }
@media (max-width: 920px) { .donations-layout { grid-template-columns: 1fr; } }
.campaigns-col { display: flex; flex-direction: column; gap: 16px; }
.camp-box { cursor: pointer; display: flex; flex-direction: column; gap: 10px; transition: border-color 0.2s; }
.camp-box.active { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-soft); }
.camp-head { display: flex; gap: 8px; }
.thumb { width: 100%; height: 160px; object-fit: cover; border-radius: 12px; }
.progress-nums { display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--text-muted); }
.checkout-box { position: sticky; top: 90px; }
.pay-form { display: flex; flex-direction: column; gap: 14px; }
.selected-banner { padding: 10px 12px; border-radius: 10px; background: var(--primary-soft); color: var(--primary); font-size: 0.9rem; }
.preset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; font-weight: 600; }
.logged-info { display: flex; align-items: center; gap: 8px; padding: 10px; border-radius: 10px; background: var(--bg-subtle); font-size: 0.9rem; }
.check-row { display: flex; align-items: center; gap: 8px; font-size: 0.86rem; }
.donor-list { display: flex; flex-direction: column; gap: 10px; }
.donor-row { display: flex; justify-content: space-between; align-items: center; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); gap: 10px; }
.muted { color: var(--text-muted); margin: 0; }
.small { font-size: 0.8rem; }
</style>
