<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Check, CheckCircle2, Copy, CreditCard, HeartHandshake, Upload, UserCheck } from 'lucide-vue-next'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { CampaignItem, PaymentItem } from '../types'
import { formatJalaliDate, formatToman, resolveMediaUrl } from '../utils/format'

defineOptions({ name: 'DonationsView' })

const route = useRoute()
const campaigns = ref<CampaignItem[]>([])
const recentDonors = ref<Array<{ id: string; donor_name: string; target_title: string; amount_toman: number; verified_at: string }>>([])
const selectedCategory = ref('')
const selectedCampaignId = ref('')
const amount = ref<number>(100000)
const guestName = ref('')
const guestMobile = ref('')
const isAnonymous = ref(false)
const note = ref('')

const paymentMethod = ref<'card_transfer' | 'gateway'>('card_transfer')
const receiptFile = ref<File | null>(null)
const receiptPreview = ref('')
const trackingRef = ref('')
const submitting = ref(false)
const cardResult = ref<{ payment: PaymentItem; auto_approved: boolean; message: string } | null>(null)

const categoryOptions = computed(() => {
  const fromSettings = appStore.settings?.campaign_categories || []
  if (fromSettings.length) return [...fromSettings].sort((a, b) => a.order - b.order).map((c) => c.label)
  return Array.from(new Set(campaigns.value.map((c) => c.category)))
})

const filteredCampaigns = computed(() => {
  if (!selectedCategory.value) return campaigns.value
  return campaigns.value.filter((c) => c.category === selectedCategory.value)
})

const selectedCampaign = computed(
  () =>
    filteredCampaigns.value.find((c) => c.id === selectedCampaignId.value || c.slug === selectedCampaignId.value) ||
    filteredCampaigns.value[0] ||
    null,
)

const cardNumber = computed(() => appStore.settings?.features?.card_number || '6037997750024359')
const formattedCard = computed(() => cardNumber.value.replace(/(\d{4})(?=\d)/g, '$1-'))
const directGatewayReady = computed(
  () =>
    Boolean(appStore.settings?.features?.enable_direct_gateway) ||
    appStore.settings?.features?.active_payment_gateway === 'sandbox',
)

function pct(collected: number, goal: number): number {
  if (!goal || goal <= 0) return 100
  return Math.min(100, Math.round((collected / goal) * 100))
}

function copyText(val: string, msg = 'کپی شد.') {
  navigator.clipboard.writeText(val)
  appStore.toast(msg, 'info')
}

function handleReceiptSelect(ev: Event) {
  const file = (ev.target as HTMLInputElement).files?.[0] || null
  receiptFile.value = file
  receiptPreview.value = file ? URL.createObjectURL(file) : ''
}

async function loadData() {
  const [cRes, rRes] = await Promise.all([PublicApi.getCampaigns(), PublicApi.getRecentDonations()])
  campaigns.value = cRes.items
  recentDonors.value = rRes.items
  const querySlug = String(route.query.campaign || '')
  const matched = campaigns.value.find((c) => c.slug === querySlug || c.id === querySlug)
  if (matched) {
    selectedCampaignId.value = matched.id
  } else if (campaigns.value.length > 0 && !selectedCampaignId.value) {
    selectedCampaignId.value = campaigns.value[0].id
  }
}

onMounted(loadData)

async function handleDonate() {
  if (!selectedCampaign.value) return
  if (paymentMethod.value === 'card_transfer') {
    if (!receiptFile.value) {
      appStore.toast('لطفاً تصویر فیش واریزی را بارگذاری کنید.', 'error')
      return
    }
    submitting.value = true
    try {
      const fd = new FormData()
      fd.append('purpose', 'donation')
      fd.append('target_id', selectedCampaign.value.id)
      fd.append('amount_toman', String(Number(amount.value)))
      fd.append('receipt_file', receiptFile.value)
      fd.append('tracking_ref', trackingRef.value)
      fd.append('description', note.value || `حمایت از ${selectedCampaign.value.title}`)
      fd.append('is_anonymous_public', String(isAnonymous.value))
      if (!appStore.user) {
        fd.append('guest_name', guestName.value)
        fd.append('guest_mobile', guestMobile.value)
      }
      const res = await PublicApi.submitCardTransfer(fd)
      cardResult.value = res
      receiptFile.value = null
      receiptPreview.value = ''
      trackingRef.value = ''
      appStore.toast(res.message, res.auto_approved ? 'success' : 'info')
      await loadData()
    } catch (err) {
      appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت فیش', 'error')
    } finally {
      submitting.value = false
    }
    return
  }

  if (!directGatewayReady.value) {
    appStore.toast(appStore.settings?.features?.direct_gateway_note || 'درگاه مستقیم هنوز فعال نشده است.', 'info')
    return
  }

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
        <p class="section-subtitle">مشارکت آنلاین به روش کارت به کارت یا درگاه بانکی — <RouterLink to="/transparency" style="color: var(--primary); font-weight: 700">مشاهده کارنامه شفافیت مالی</RouterLink></p>
      </div>
      <ShareBar title="نذورات و پویش‌های مردمی ندای مسجد" />
    </div>

    <div class="card" style="margin-bottom: 20px">
      <div class="filter-pills">
        <button class="pill-btn" :class="{ active: selectedCategory === '' }" @click="selectedCategory = ''">
          همه پویش‌ها
        </button>
        <button
          v-for="cat in categoryOptions"
          :key="cat"
          class="pill-btn"
          :class="{ active: selectedCategory === cat }"
          @click="selectedCategory = cat"
        >
          {{ cat }}
        </button>
      </div>
    </div>

    <div class="donations-layout">
      <div class="campaigns-col">
        <div
          v-for="camp in filteredCampaigns"
          :key="camp.id"
          class="card card-interactive camp-box"
          :class="{ active: selectedCampaign?.id === camp.id }"
          @click="selectedCampaignId = camp.id; cardResult = null"
        >
          <img v-if="camp.cover_image_url" :src="resolveMediaUrl(camp.cover_image_url)" :alt="camp.title" class="thumb" />
          <div class="camp-head">
            <div class="meta-inline">
              <span class="meta-cat">{{ camp.category }}</span>
              <span class="meta-sep" aria-hidden="true">·</span>
              <span class="meta-success">{{ camp.allow_guest ? 'مهمان و عضو' : 'ویژه اعضا' }}</span>
              <span class="meta-sep" aria-hidden="true">·</span>
              <span class="meta-accent tabular">{{ pct(camp.collected_amount_toman, camp.goal_amount_toman) }}٪</span>
            </div>
            <span v-if="selectedCampaign?.id === camp.id" class="selected-tag"><Check :size="13" /> انتخاب‌شده</span>
          </div>
          <h3>{{ camp.title }}</h3>
          <p class="muted">{{ camp.description }}</p>
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${pct(camp.collected_amount_toman, camp.goal_amount_toman)}%` }" />
          </div>
          <div class="progress-nums">
            <span>جمع‌آوری‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
            <span v-if="camp.goal_amount_toman > 0">هدف: {{ formatToman(camp.goal_amount_toman) }}</span>
          </div>
        </div>

        <div class="card" style="margin-top: 8px">
          <h3 style="margin-top: 0">تازه‌ترین مشارکت‌های تاییدشده</h3>
          <div v-if="recentDonors.length === 0" class="muted">هنوز مشارکتی ثبت نشده است.</div>
          <div v-else class="donor-list">
            <div v-for="d in recentDonors" :key="d.id" class="donor-row">
              <div style="display: flex; align-items: center; gap: 10px">
                <div class="avatar-dot">{{ d.donor_name.slice(0, 1) }}</div>
                <div>
                  <strong>{{ d.donor_name }}</strong>
                  <div class="muted small">{{ d.target_title }} • {{ formatJalaliDate(d.verified_at) }}</div>
                </div>
              </div>
              <span class="badge badge-success">{{ formatToman(d.amount_toman) }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="card checkout-box">
        <h3 style="margin-top: 0">پرداخت نذر و حمایت</h3>

        <div v-if="cardResult" class="success-result">
          <CheckCircle2 :size="32" color="var(--success)" />
          <strong>{{ cardResult.auto_approved ? 'واریز شما تایید و ثبت شد!' : 'فیش دریافت شد (در انتظار بررسی)' }}</strong>
          <p class="muted">{{ cardResult.message }}</p>
          <div class="code-box">
            <span>کد پیگیری:</span>
            <strong dir="ltr">{{ cardResult.payment.tracking_code }}</strong>
            <button class="btn btn-outline btn-sm" @click="copyText(cardResult.payment.tracking_code, 'کد پیگیری کپی شد.')">
              <Copy :size="13" />
            </button>
          </div>
          <button class="btn btn-primary btn-sm" @click="cardResult = null">ثبت مشارکت جدید</button>
        </div>

        <form v-else-if="selectedCampaign" class="pay-form" @submit.prevent="handleDonate">
          <div class="selected-banner">پویش انتخاب‌شده: <strong>{{ selectedCampaign.title }}</strong></div>

          <div class="preset-grid">
            <button
              v-for="preset in selectedCampaign.preset_amounts"
              :key="preset"
              type="button"
              class="preset-pill"
              :class="{ active: amount === preset }"
              @click="amount = preset"
            >
              {{ formatToman(preset) }}
            </button>
          </div>

          <div class="field">
            <div style="display: flex; justify-content: space-between">
              <label>مبلغ دلخواه (تومان)</label>
              <span class="muted small">{{ formatToman(amount) }}</span>
            </div>
            <input v-model.number="amount" type="number" min="1000" step="1000" class="input" required />
          </div>

          <div v-if="appStore.user" class="logged-info">
            <UserCheck :size="18" />
            <span>پرداخت با نام: <strong>{{ appStore.user.full_name }}</strong> ({{ appStore.user.mobile }})</span>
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
            <span>نام من در فهرست عمومی به صورت «نیکوکار ناشناس» نمایش داده شود</span>
          </label>

          <div class="field">
            <label>نیت یا یادداشت (اختیاری)</label>
            <input v-model="note" class="input" placeholder="مثلاً به نیت سلامتی و تعجیل در فرج" />
          </div>

          <!-- 2 Payment Modes -->
          <div class="method-tabs">
            <button
              type="button"
              class="pill-btn"
              :class="{ active: paymentMethod === 'card_transfer' }"
              @click="paymentMethod = 'card_transfer'"
            >
              <CreditCard :size="14" /> کارت به کارت (فعال)
            </button>
            <button
              type="button"
              class="pill-btn"
              :class="{ active: paymentMethod === 'gateway' }"
              @click="paymentMethod = 'gateway'"
            >
              درگاه پرداخت مستقیم
            </button>
          </div>

          <div v-if="paymentMethod === 'card_transfer'" class="card-transfer-box">
            <div class="card-num-row">
              <div>
                <div class="muted small">شماره کارت جهت واریز:</div>
                <div class="card-digits" dir="ltr">{{ formattedCard }}</div>
              </div>
              <button type="button" class="btn btn-outline btn-sm" @click="copyText(cardNumber, 'شماره کارت کپی شد.')">
                <Copy :size="14" /> کپی شماره کارت
              </button>
            </div>
            <div class="muted small">به نام: <strong>{{ appStore.settings?.features?.card_holder_name || 'پایگاه فرهنگی ندای مسجد' }}</strong></div>

            <label class="receipt-upload">
              <Upload :size="16" />
              <span>تصویر فیش واریزی را انتخاب کنید *</span>
              <input type="file" accept="image/*" required @change="handleReceiptSelect" />
            </label>
            <img v-if="receiptPreview" :src="receiptPreview" alt="پیش‌نمایش فیش" class="receipt-preview" />
            <input v-model="trackingRef" class="input" dir="ltr" placeholder="کد پیگیری بانکی یا ۴ رقم آخر کارت (اختیاری)" />
          </div>

          <div v-else class="gateway-notice">
            {{
              directGatewayReady
                ? 'با کلیک بر روی دکمه زیر به صفحه درگاه پرداخت منتقل می‌شوید.'
                : appStore.settings?.features?.direct_gateway_note || 'درگاه پرداخت مستقیم بانکی هنوز متصل نشده است (به‌زودی فعال می‌شود). لطفاً از روش کارت به کارت استفاده کنید.'
            }}
          </div>

          <button type="submit" class="btn btn-primary" :disabled="submitting">
            <HeartHandshake :size="18" />
            {{
              submitting
                ? 'در حال ثبت و بررسی...'
                : paymentMethod === 'card_transfer'
                  ? `ثبت فیش ${formatToman(amount)}`
                  : `پرداخت آنلاین ${formatToman(amount)}`
            }}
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
.camp-box { cursor: pointer; display: flex; flex-direction: column; gap: 10px; }
.camp-box.active { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-soft); }
.camp-head { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.selected-tag {
  margin-right: auto; display: inline-flex; align-items: center; gap: 4px;
  font-size: 0.78rem; font-weight: 700; color: var(--primary);
}
.thumb { width: 100%; height: 160px; object-fit: cover; border-radius: 12px; }
.progress-nums { display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--text-muted); }
.checkout-box { position: sticky; top: 105px; }
.pay-form { display: flex; flex-direction: column; gap: 14px; }
.selected-banner { padding: 10px 12px; border-radius: 10px; background: var(--primary-soft); color: var(--primary); font-size: 0.9rem; }
.preset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.preset-pill {
  padding: 10px; border-radius: 10px; border: 1px solid var(--border-strong); background: var(--bg-page);
  color: var(--text-main); font-weight: 700; font-size: 0.88rem; cursor: pointer; transition: all 0.15s;
}
.preset-pill.active { background: var(--primary); border-color: var(--primary); color: #fff; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.logged-info { display: flex; align-items: center; gap: 8px; padding: 10px; border-radius: 10px; background: var(--bg-subtle); font-size: 0.88rem; }
.check-row { display: flex; align-items: center; gap: 8px; font-size: 0.84rem; }
.method-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.card-transfer-box {
  padding: 14px; border-radius: 14px; background: var(--bg-subtle);
  display: flex; flex-direction: column; gap: 10px;
}
.card-num-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.card-digits { font-family: monospace; font-size: 1.08rem; font-weight: 800; color: var(--primary); }
.receipt-upload {
  display: flex; flex-direction: column; gap: 6px; padding: 11px; border-radius: 10px;
  border: 1px dashed var(--border-strong); background: var(--bg-card); cursor: pointer; font-size: 0.84rem;
}
.receipt-preview { width: 100%; max-height: 170px; object-fit: contain; border-radius: 10px; }
.gateway-notice { padding: 12px; border-radius: 10px; background: var(--accent-soft); font-size: 0.86rem; }
.success-result { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px; padding: 16px 8px; }
.code-box { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-radius: 10px; background: var(--bg-subtle); }
.donor-list { display: flex; flex-direction: column; gap: 12px; }
.donor-row { display: flex; justify-content: space-between; align-items: center; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); gap: 10px; }
.avatar-dot {
  width: 34px; height: 34px; border-radius: 10px; background: var(--primary-soft); color: var(--primary);
  display: grid; place-items: center; font-weight: 800; flex-shrink: 0;
}
.muted { color: var(--text-muted); margin: 0; }
.small { font-size: 0.8rem; }
</style>
