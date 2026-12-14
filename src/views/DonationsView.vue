<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router' // Hidden for now: RouterLink
import {
  CheckCircle2,
  HeartHandshake,
  Infinity as InfinityIcon,
  Share2,
  ShieldCheck,
} from 'lucide-vue-next'
/* Hidden for now (checkout box):
import { onBeforeUnmount } from 'vue'
import { Check, Copy, CreditCard, Lock, Upload, UserCheck } from 'lucide-vue-next'
*/
import PaginationBar from '../components/PaginationBar.vue'
import RelatedTagStrip from '../components/RelatedTagStrip.vue'
import ShareBar from '../components/ShareBar.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { CampaignItem } from '../types'
import { formatJalaliDate, formatToman, resolveMediaUrl } from '../utils/format'
import { toPersianDigits } from '../utils/jalali'
// Hidden for now: import { toEnglishDigits } from '../utils/jalali'

defineOptions({ name: 'DonationsView' })

const route = useRoute()
const router = useRouter()
const campaigns = ref<CampaignItem[]>([])
const recentDonations = ref<Array<{ id: string; target_title: string; amount_toman: number; verified_at: string }>>([])
const selectedStatus = ref<'active' | 'all' | 'finished'>('active')
const selectedCategory = ref('')
const selectedTag = ref(typeof route.query.tag === 'string' ? route.query.tag : '')
const sectionTags = ref<string[]>([])
const campaignPage = ref(1)
const CAMPAIGNS_PER_PAGE = 6
const recentPage = ref(1)
const RECENT_PER_PAGE = 5
/* Hidden for now (checkout box):
const selectedCampaignId = ref('')
const amount = ref(100000)
const guestName = ref('')
const guestMobile = ref('')
const note = ref('')
const paymentMethod = ref<'card_transfer' | 'gateway'>('card_transfer')
const receiptFile = ref<File | null>(null)
const receiptPreview = ref('')
const trackingRef = ref('')
const submitting = ref(false)
const cardResult = ref<{
  payment: { tracking_code: string; status: string }
  auto_approved: boolean
  message: string
} | null>(null)
*/

const dynamicCharityCategories = ref<string[]>([])

const categoryOptions = computed(() => {
  const set = new Set<string>(dynamicCharityCategories.value)
  campaigns.value.forEach((c) => {
    if (c.category) set.add(c.category)
  })
  return Array.from(set)
})

const statusCounts = computed(() => {
  let active = 0
  let finished = 0
  for (const c of campaigns.value) {
    if (isCampaignFinished(c)) finished += 1
    else active += 1
  }
  return { active, finished, all: campaigns.value.length }
})

const filteredCampaigns = computed(() => {
  return campaigns.value.filter((c) => {
    const finished = isCampaignFinished(c)
    if (selectedStatus.value === 'active' && finished) return false
    if (selectedStatus.value === 'finished' && !finished) return false
    if (selectedCategory.value && c.category !== selectedCategory.value) return false
    if (selectedTag.value) {
      const target = selectedTag.value.toLowerCase()
      if (!(c.tags || []).some((t) => t.toLowerCase() === target)) return false
    }
    return true
  })
})

function resetFilters() {
  selectedStatus.value = 'all'
  selectedCategory.value = ''
  selectedTag.value = ''
}

const paginatedCampaigns = computed(() => {
  const start = (campaignPage.value - 1) * CAMPAIGNS_PER_PAGE
  return filteredCampaigns.value.slice(start, start + CAMPAIGNS_PER_PAGE)
})

const paginatedRecentDonations = computed(() => {
  const start = (recentPage.value - 1) * RECENT_PER_PAGE
  return recentDonations.value.slice(start, start + RECENT_PER_PAGE)
})

watch([selectedStatus, selectedCategory, selectedTag], () => {
  campaignPage.value = 1
})

watch(selectedTag, (val) => {
  const nextQuery = { ...route.query }
  if (val) {
    nextQuery.tag = val
  } else {
    delete nextQuery.tag
  }
  router.replace({ query: nextQuery }).catch(() => {})
})

watch(
  () => route.query.tag,
  (val) => {
    const clean = typeof val === 'string' ? val : ''
    if (clean !== selectedTag.value) selectedTag.value = clean
  },
)

function isCampaignFinished(c: CampaignItem): boolean {
  return c.is_active === false || isCampaignFilled(c)
}

/* Hidden for now (checkout box):
const selectedCampaign = computed(
  () => filteredCampaigns.value.find((c) => c.id === selectedCampaignId.value) || filteredCampaigns.value[0] || null,
)

const cardNumber = computed(() => appStore.settings?.features?.card_number || '6037997750024359')
const formattedCard = computed(() => {
  const digits = cardNumber.value.replace(/\D/g, '')
  return digits.length === 16 ? digits.replace(/(\d{4})(?=\d)/g, '$1 - ') : cardNumber.value
})
const directGatewayReady = computed(() => Boolean(appStore.settings?.features?.enable_direct_gateway))

const selectedRemaining = computed<number | null>(() =>
  selectedCampaign.value ? campaignRemaining(selectedCampaign.value) : null,
)
const selectedIsFilled = computed<boolean>(() =>
  selectedCampaign.value ? isCampaignFilled(selectedCampaign.value) : false,
)
const amountExceedsRemaining = computed<boolean>(
  () => selectedRemaining.value !== null && Number(amount.value || 0) > selectedRemaining.value,
)
const firstOpenCampaign = computed(() => campaigns.value.find((c) => !isCampaignFilled(c)) || null)
const requiresAuthForDonation = computed(() => {
  if (!selectedCampaign.value) return false
  return !selectedCampaign.value.allow_guest || appStore.settings?.features?.allow_guest_donations === false
})

const canSubmit = computed(() => {
  if (submitting.value || !selectedCampaign.value) return false
  if (requiresAuthForDonation.value && !appStore.user) return false
  if (selectedIsFilled.value) return false
  if (amountExceedsRemaining.value) return false
  if (paymentMethod.value === 'gateway' && !directGatewayReady.value) return false
  return true
})

watch(selectedCampaign, (camp) => {
  if (!camp) return
  const rem = campaignRemaining(camp)
  if (rem !== null && rem > 0 && Number(amount.value || 0) > rem) {
    amount.value = rem
  }
})

watch(directGatewayReady, (ready) => {
  if (!ready && paymentMethod.value === 'gateway') {
    paymentMethod.value = 'card_transfer'
  }
}, { immediate: true })

watch(filteredCampaigns, (list) => {
  if (list.length && !list.some((c) => c.id === selectedCampaignId.value)) {
    selectedCampaignId.value = list[0].id
  }
})
*/

function isCampaignUnlimited(c: CampaignItem): boolean {
  return Boolean(c.is_unlimited || !c.goal_amount_toman || c.goal_amount_toman <= 0)
}

function campaignRemaining(c: CampaignItem): number | null {
  if (isCampaignUnlimited(c)) return null
  if (typeof c.remaining_amount_toman === 'number') return Math.max(0, c.remaining_amount_toman)
  if (c.remaining_amount_toman === null) return null
  const reserved = c.reserved_amount_toman || 0
  return Math.max(0, c.goal_amount_toman - (c.collected_amount_toman || 0) - reserved)
}

function isCampaignFilled(c: CampaignItem): boolean {
  if (isCampaignUnlimited(c)) return false
  if (c.is_completed) return true
  const rem = campaignRemaining(c)
  return rem !== null && rem <= 0
}

function pct(collected: number, goal: number): number {
  if (!goal || goal <= 0) return 0
  return Math.min(100, Math.round((collected / goal) * 100))
}

/* Hidden for now (checkout box):
function copyText(text: string, msg: string) {
  navigator.clipboard.writeText(text)
  appStore.toast(msg, 'info')
}

function handleReceiptSelect(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (receiptPreview.value) {
    URL.revokeObjectURL(receiptPreview.value)
  }
  receiptFile.value = file
  receiptPreview.value = URL.createObjectURL(file)
}

onBeforeUnmount(() => {
  if (receiptPreview.value) {
    URL.revokeObjectURL(receiptPreview.value)
  }
})

function selectPaymentMethod(method: 'card_transfer' | 'gateway') {
  if (method === 'gateway' && !directGatewayReady.value) return
  paymentMethod.value = method
}
*/

const highlightedSlug = computed(() => String(route.query.campaign || ''))

async function shareCampaign(camp: CampaignItem) {
  const url = `${window.location.origin}/donations?campaign=${encodeURIComponent(camp.slug)}`
  const text = `${camp.title}${camp.description ? `\n${camp.description.slice(0, 140)}` : ''}`
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title: camp.title, text, url })
      return
    } catch {
      // Cancelled or unsupported; fall back to clipboard
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    appStore.toast('لینک اشتراک‌گذاری پویش کپی شد.', 'success')
  } catch {
    appStore.toast('امکان کپی خودکار لینک وجود ندارد.', 'error')
  }
}

async function loadData() {
  const [cRes, rRes, catRes, tagsRes] = await Promise.all([
    PublicApi.getCampaigns(),
    PublicApi.getRecentDonations(),
    PublicApi.getCategories('charity').catch(() => ({ items: [] })),
    PublicApi.getTags(80).catch(() => ({ items: [] })),
  ])
  dynamicCharityCategories.value = (catRes.items || []).map((c) => c.label).filter(Boolean)
  sectionTags.value = (tagsRes.items || [])
    .filter((t) => (t.sections?.campaigns || 0) > 0)
    .map((t) => t.tag)
  campaigns.value = cRes.items
  recentDonations.value = rRes.items
  if (highlightedSlug.value) {
    const matched = cRes.items.find((c) => c.slug === highlightedSlug.value)
    if (matched) {
      if (isCampaignFinished(matched)) {
        selectedStatus.value = 'all'
      }
      const idx = filteredCampaigns.value.findIndex((c) => c.id === matched.id)
      if (idx !== -1) {
        campaignPage.value = Math.floor(idx / CAMPAIGNS_PER_PAGE) + 1
      }
    }
  }
}

/* Hidden for now (checkout box):
async function handleDonate() {
  if (!selectedCampaign.value) return
  if (selectedIsFilled.value) {
    appStore.toast('سقف مبلغ این پویش تکمیل شده است و امکان ثبت مشارکت جدید وجود ندارد.', 'error')
    return
  }
  const intAmount = Math.floor(Number(amount.value))
  if (!Number.isFinite(intAmount) || intAmount < 1000) {
    appStore.toast('حداقل مبلغ مشارکت ۱٬۰۰۰ تومان است.', 'error')
    return
  }
  if (selectedRemaining.value !== null && intAmount > selectedRemaining.value) {
    appStore.toast(
      `حداکثر مبلغ قابل واریز برای تکمیل این پویش ${formatToman(selectedRemaining.value)} است.`,
      'error',
    )
    return
  }

  const normalizedName = guestName.value.trim()
  const normalizedMobile = toEnglishDigits(guestMobile.value.trim()).replace(/[\s-]/g, '')

  if (!appStore.user) {
    if (normalizedName.length < 2) {
      appStore.toast('لطفاً نام و نام خانوادگی خود را وارد کنید.', 'error')
      return
    }
    if (!/^09\d{9}$/.test(normalizedMobile)) {
      appStore.toast('لطفاً شماره موبایل معتبر (۱۱ رقم با شروع ۰۹) وارد کنید.', 'error')
      return
    }
  }

  if (paymentMethod.value === 'card_transfer') {
    if (!receiptFile.value) {
      appStore.toast('لطفاً تصویر فیش واریزی کارت به کارت را انتخاب کنید.', 'error')
      return
    }
    submitting.value = true
    try {
      const fd = new FormData()
      fd.append('purpose', 'donation')
      fd.append('target_id', selectedCampaign.value.id)
      fd.append('amount_toman', String(intAmount))
      fd.append('description', note.value || `حمایت از ${selectedCampaign.value.title}`)
      fd.append('tracking_ref', trackingRef.value.trim())
      fd.append('is_anonymous_public', 'true')
      if (!appStore.user) {
        fd.append('guest_name', normalizedName)
        fd.append('guest_mobile', normalizedMobile)
      }
      fd.append('receipt_file', receiptFile.value)
      const res = await PublicApi.submitCardTransfer(fd)
      cardResult.value = res
      receiptFile.value = null
      if (receiptPreview.value) {
        URL.revokeObjectURL(receiptPreview.value)
      }
      receiptPreview.value = ''
      trackingRef.value = ''
      appStore.toast(res.message, 'success')
      await loadData()
    } catch (err) {
      appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت فیش واریزی', 'error')
      await loadData().catch(() => {})
    } finally {
      submitting.value = false
    }
    return
  }

  if (!directGatewayReady.value) {
    appStore.toast(
      appStore.settings?.features?.direct_gateway_note || 'درگاه پرداخت مستقیم بانکی در حال حاضر غیرفعال است.',
      'info',
    )
    return
  }

  submitting.value = true
  try {
    const res = await PublicApi.initiatePayment({
      purpose: 'donation',
      target_id: selectedCampaign.value.id,
      amount_toman: Number(amount.value),
      description: note.value || `حمایت از ${selectedCampaign.value.title}`,
      guest_name: appStore.user ? undefined : normalizedName,
      guest_mobile: appStore.user ? undefined : normalizedMobile,
      is_anonymous_public: true,
      callback_url: `${window.location.origin}/payment/callback`,
    })
    window.location.href = res.payment_url
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در اتصال به درگاه', 'error')
    await loadData().catch(() => {})
  } finally {
    submitting.value = false
  }
}
*/

onMounted(loadData)
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">نذورات، صدقات و حمایت‌های مردمی</h1>
        <p class="section-subtitle">
          مشارکت آنلاین در پویش‌های مسجد
          <!-- Hidden for now:
          —
          <RouterLink to="/transparency" style="color: var(--primary); font-weight: 700">
            مشاهده کارنامه شفافیت مالی
          </RouterLink>
          -->
        </p>
      </div>
      <ShareBar title="نذورات و پویش‌های مردمی ندای مسجد" />
    </div>

    <div class="card filter-card" style="margin-bottom: 22px">
      <div class="filter-group">
        <span class="filter-label">وضعیت پویش:</span>
        <div class="filter-pills">
          <button type="button" class="pill-btn" :class="{ active: selectedStatus === 'active' }" @click="selectedStatus = 'active'">
            پویش‌های فعال ({{ toPersianDigits(statusCounts.active) }})
          </button>
          <button type="button" class="pill-btn" :class="{ active: selectedStatus === 'all' }" @click="selectedStatus = 'all'">
            همه پویش‌ها ({{ toPersianDigits(statusCounts.all) }})
          </button>
          <button type="button" class="pill-btn" :class="{ active: selectedStatus === 'finished' }" @click="selectedStatus = 'finished'">
            تکمیل‌شده / پایان‌یافته ({{ toPersianDigits(statusCounts.finished) }})
          </button>
        </div>
      </div>

      <div style="height: 1px; background: var(--border-color); margin-block: 12px" />

      <div class="filter-group">
        <span class="filter-label">نوع پویش:</span>
        <div class="filter-pills">
          <button type="button" class="pill-btn" :class="{ active: selectedCategory === '' }" @click="selectedCategory = ''">
            همه موضوعات
          </button>
          <button
            v-for="cat in categoryOptions"
            :key="cat"
            type="button"
            class="pill-btn"
            :class="{ active: selectedCategory === cat }"
            @click="selectedCategory = cat"
          >
            {{ cat }}
          </button>
        </div>
      </div>

      <template v-if="sectionTags.length || selectedTag">
        <div style="height: 1px; background: var(--border-color); margin-block: 12px" />
        <RelatedTagStrip v-model="selectedTag" :tags="sectionTags" />
      </template>
    </div>

    <div class="donations-layout">
      <div class="campaigns-col">
        <div v-if="filteredCampaigns.length === 0" class="card empty-filter-state">
          <HeartHandshake :size="30" color="var(--primary)" />
          <strong>پویشی با این فیلتر یافت نشد</strong>
          <p class="muted small">می‌توانید فیلتر وضعیت یا نوع پویش را تغییر دهید.</p>
          <button type="button" class="btn btn-outline btn-sm" @click="resetFilters">نمایش همه پویش‌ها</button>
        </div>

        <div v-else class="campaigns-grid">
          <div
            v-for="camp in paginatedCampaigns"
            :key="camp.id"
            class="card camp-box"
            :class="{ 'camp-highlight': highlightedSlug === camp.slug }"
          >
            <img v-if="camp.cover_image_url" :src="resolveMediaUrl(camp.cover_image_url)" :alt="camp.title" class="thumb" loading="lazy" decoding="async" />
            <div class="camp-head">
              <div class="meta-inline">
                <span class="meta-cat">{{ camp.category }}</span>
                <span class="meta-sep" aria-hidden="true">·</span>
                <span v-if="isCampaignUnlimited(camp)" class="unlimited-meta-tag">
                  <InfinityIcon :size="13" />
                  بدون سقف
                </span>
                <span v-else class="meta-accent tabular">{{ toPersianDigits(isCampaignFilled(camp) ? 100 : pct(camp.collected_amount_toman, camp.goal_amount_toman)) }}٪</span>
              </div>
              <div class="camp-head-actions">
                <span v-if="isCampaignFinished(camp)" class="filled-tag"><CheckCircle2 :size="13" /> تکمیل شد</span>
                <button
                  type="button"
                  class="btn btn-outline btn-sm share-camp-btn"
                  :aria-label="`اشتراک‌گذاری پویش ${camp.title}`"
                  @click="shareCampaign(camp)"
                >
                  <Share2 :size="13" />
                  <span>اشتراک‌گذاری</span>
                </button>
              </div>
            </div>
            <h3 style="margin: 0">{{ camp.title }}</h3>
            <p class="muted" style="margin: 0">{{ camp.description }}</p>
            <TagChipsRow :tags="camp.tags" :active-tag="selectedTag" compact :max="4" />
            <template v-if="isCampaignUnlimited(camp)">
              <div class="unlimited-box tabular">
                <span>مشارکت ثبت‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
                <span class="muted small">نذر و هدیه آزاد — بدون محدودیت سقف</span>
              </div>
            </template>
            <template v-else>
              <div class="progress-track">
                <div class="progress-fill" :style="{ width: `${pct(camp.collected_amount_toman, camp.goal_amount_toman)}%` }" />
              </div>
              <div class="progress-nums">
                <span>جمع‌آوری‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
                <span v-if="camp.goal_amount_toman > 0">هدف: {{ formatToman(camp.goal_amount_toman) }}</span>
              </div>
              <div v-if="campaignRemaining(camp) !== null" class="remaining-line tabular">
                <span v-if="isCampaignFilled(camp)" class="remaining-done">سقف این پویش به‌طور کامل تکمیل شده است</span>
                <span v-else>باقیمانده تا تکمیل سقف: <strong>{{ formatToman(campaignRemaining(camp) || 0) }}</strong></span>
              </div>
            </template>
          </div>
        </div>

        <PaginationBar
          v-model:page="campaignPage"
          :total-items="filteredCampaigns.length"
          :page-size="CAMPAIGNS_PER_PAGE"
        />

        <!-- Hidden for now: recent approved donations -->
        <div v-if="false" class="card" style="margin-top: 8px">
          <div class="recent-head">
            <h3 style="margin: 0">تازه‌ترین مشارکت‌های تاییدشده</h3>
            <span class="privacy-chip">
              <ShieldCheck :size="14" />
              بدون نمایش نام پرداخت‌کننده
            </span>
          </div>
          <div v-if="recentDonations.length === 0" class="muted">هنوز مشارکتی ثبت نشده است.</div>
          <div v-else class="donor-list">
            <div v-for="d in paginatedRecentDonations" :key="d.id" class="donor-row">
              <div class="donor-info">
                <div class="contrib-icon" aria-hidden="true">
                  <HeartHandshake :size="17" />
                </div>
                <div>
                  <strong class="contrib-title">{{ d.target_title }}</strong>
                  <div class="muted small">{{ formatJalaliDate(d.verified_at) }}</div>
                </div>
              </div>
              <span class="badge badge-success tabular">{{ formatToman(d.amount_toman) }}</span>
            </div>
          </div>
          <PaginationBar
            v-model:page="recentPage"
            :total-items="recentDonations.length"
            :page-size="RECENT_PER_PAGE"
          />
        </div>
      </div>

      <!-- Hidden for now: left box that users can send receipt / donate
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

        <div v-else-if="selectedCampaign && selectedIsFilled" class="filled-notice">
          <CheckCircle2 :size="36" color="var(--success)" />
          <strong>سقف این پویش تکمیل شده است</strong>
          <p class="muted">
            مبلغ هدف پویش «{{ selectedCampaign.title }}» ({{ formatToman(selectedCampaign.goal_amount_toman) }}) با همراهی خیرین گرامی تکمیل گردیده و امکان ثبت واریز جدید برای آن وجود ندارد.
          </p>
          <button
            v-if="firstOpenCampaign"
            type="button"
            class="btn btn-primary btn-sm"
            @click="selectedCampaignId = firstOpenCampaign.id"
          >
            انتخاب پویش فعال: {{ firstOpenCampaign.title }}
          </button>
        </div>

        <div v-else-if="selectedCampaign && requiresAuthForDonation && !appStore.user" class="auth-gate">
          <div class="gate-icon"><Lock :size="24" /></div>
          <strong>ویژه کاربران عضو</strong>
          <p class="muted">
            مشارکت در پویش «{{ selectedCampaign.title }}» تنها برای کاربران ثبت‌نام‌شده مجاز است. برای پرداخت ابتدا با شماره موبایل خود وارد شوید.
          </p>
          [Hidden for now: auth link]
          <RouterLink
            :to="`/auth?redirect=${encodeURIComponent(`/donations?campaign=${selectedCampaign.slug}`)}`"
            class="btn btn-primary"
          >
            ورود / عضویت سریع با موبایل
          </RouterLink>
        </div>

        <form v-else-if="selectedCampaign" class="pay-form" @submit.prevent="handleDonate">
          <div class="selected-banner">
            <div>پویش انتخاب‌شده: <strong>{{ selectedCampaign.title }}</strong></div>
            <div v-if="isCampaignUnlimited(selectedCampaign)" class="cap-hint">
              نذر و هدیه آزاد — بدون محدودیت سقف مبلغ (امکان واریز هر مبلغ دلخواه)
            </div>
            <div v-else-if="selectedRemaining !== null" class="cap-hint tabular">
              حداکثر مبلغ قابل واریز تا تکمیل سقف: <strong>{{ formatToman(selectedRemaining) }}</strong>
            </div>
          </div>

          <div class="preset-grid">
            <button
              v-for="preset in selectedCampaign.preset_amounts"
              :key="preset"
              type="button"
              class="preset-pill"
              :class="{ active: amount === preset }"
              :disabled="selectedRemaining !== null && preset > selectedRemaining"
              @click="amount = preset"
            >
              {{ formatToman(preset) }}
            </button>
            <button
              v-if="selectedRemaining !== null && selectedRemaining >= 1000 && !selectedCampaign.preset_amounts?.includes(selectedRemaining)"
              type="button"
              class="preset-pill preset-fill-rest"
              :class="{ active: amount === selectedRemaining }"
              @click="amount = selectedRemaining"
            >
              تکمیل کل باقیمانده ({{ formatToman(selectedRemaining) }})
            </button>
          </div>

          <div class="field">
            <div style="display: flex; justify-content: space-between">
              <label for="donation-amount">مبلغ دلخواه (تومان)</label>
              <span class="muted small">{{ formatToman(amount) }}</span>
            </div>
            <input
              id="donation-amount"
              v-model.number="amount"
              type="number"
              min="1000"
              :max="selectedRemaining ?? undefined"
              step="1000"
              class="input"
              required
            />
            <span v-if="amountExceedsRemaining && selectedRemaining !== null" class="cap-error">
              حداکثر مبلغ مجاز برای این پویش {{ formatToman(selectedRemaining) }} است.
            </span>
          </div>

          <div v-if="appStore.user" class="logged-info">
            <UserCheck :size="18" />
            <span>اطلاعات ثبت‌شده: <strong>{{ appStore.user.full_name }}</strong> ({{ appStore.user.mobile }})</span>
          </div>
          <template v-else>
            <div class="field">
              <label for="donor-full-name">نام و نام خانوادگی *</label>
              <input
                id="donor-full-name"
                v-model="guestName"
                class="input"
                required
                minlength="2"
                placeholder="مثلاً علی رضایی"
              />
            </div>
            <div class="field">
              <label for="donor-mobile">شماره موبایل *</label>
              <input
                id="donor-mobile"
                v-model="guestMobile"
                class="input"
                dir="ltr"
                type="tel"
                inputmode="numeric"
                required
                placeholder="09123456789"
              />
            </div>
          </template>

          <div class="privacy-note">
            <ShieldCheck :size="15" />
            <span>اطلاعات شما صرفاً برای ثبت و پیگیری رسید محفوظ می‌ماند و نام هیچ پرداخت‌کننده‌ای در صفحات عمومی نمایش داده نمی‌شود.</span>
          </div>

          <div class="field">
            <label for="donation-note">نیت یا یادداشت (اختیاری)</label>
            <input id="donation-note" v-model="note" class="input" placeholder="مثلاً به نیت سلامتی و تعجیل در فرج" />
          </div>

          [2 Payment Modes]
          <div class="method-tabs">
            <button
              type="button"
              class="pill-btn"
              :class="{ active: paymentMethod === 'card_transfer' }"
              @click="selectPaymentMethod('card_transfer')"
            >
              <CreditCard :size="14" /> کارت به کارت (فعال)
            </button>
            <button
              type="button"
              class="pill-btn gateway-tab"
              :class="{ active: paymentMethod === 'gateway', 'is-disabled': !directGatewayReady }"
              :disabled="!directGatewayReady"
              :title="directGatewayReady ? 'پرداخت آنلاین از طریق درگاه بانکی' : 'درگاه پرداخت مستقیم در حال حاضر غیرفعال است'"
              @click="selectPaymentMethod('gateway')"
            >
              <Lock v-if="!directGatewayReady" :size="13" />
              <span>{{ directGatewayReady ? 'درگاه پرداخت مستقیم' : 'درگاه مستقیم (غیرفعال)' }}</span>
            </button>
          </div>

          <div v-if="paymentMethod === 'card_transfer'" class="card-transfer-box">
            <div class="card-num-row">
              <span dir="ltr" class="card-digits">{{ formattedCard }}</span>
              <button type="button" class="btn btn-outline btn-sm" @click="copyText(cardNumber, 'شماره کارت کپی شد.')">
                <Copy :size="13" /> کپی شماره کارت
              </button>
            </div>
            <div class="muted small">به نام: {{ appStore.settings?.features?.card_holder_name || 'مسجد امام سجاد علیه السلام' }}</div>
            <label class="receipt-upload">
              <Upload :size="16" />
              <span>تصویر فیش واریزی را انتخاب کنید *</span>
              <input type="file" accept="image/*" required @change="handleReceiptSelect" />
            </label>
            <img v-if="receiptPreview" :src="receiptPreview" alt="پیش‌نمایش فیش" class="receipt-preview" />
            <input v-model="trackingRef" class="input" dir="ltr" aria-label="کد پیگیری بانکی یا ۴ رقم آخر کارت" placeholder="کد پیگیری بانکی یا ۴ رقم آخر کارت (اختیاری)" />
          </div>

          <div v-else class="gateway-notice">
            {{
              directGatewayReady
                ? 'با کلیک بر روی دکمه زیر به صفحه درگاه پرداخت منتقل می‌شوید.'
                : appStore.settings?.features?.direct_gateway_note || 'درگاه پرداخت مستقیم بانکی هنوز متصل نشده است (به‌زودی فعال می‌شود). لطفاً از روش کارت به کارت استفاده کنید.'
            }}
          </div>

          <button type="submit" class="btn btn-primary" :disabled="!canSubmit">
            <HeartHandshake :size="18" />
            {{
              submitting
                ? 'در حال ثبت و بررسی...'
                : paymentMethod === 'card_transfer'
                  ? `ثبت فیش ${formatToman(amount)}`
                  : !directGatewayReady
                    ? 'درگاه پرداخت مستقیم غیرفعال است'
                    : `پرداخت آنلاین ${formatToman(amount)}`
            }}
          </button>
        </form>
      </div>
      -->
    </div>
  </div>
</template>

<style scoped>
.filter-card { display: flex; flex-direction: column; }
.filter-group { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.filter-label { font-size: 0.84rem; font-weight: 700; color: var(--text-muted); min-width: 82px; }
.empty-filter-state {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 8px; padding: 36px 20px; text-align: center;
}
.donations-layout { display: flex; flex-direction: column; gap: 24px; }
.campaigns-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; align-items: stretch; }
@media (max-width: 820px) {
  .campaigns-grid { grid-template-columns: 1fr; }
}
@media (max-width: 480px) {
  .preset-grid, .method-tabs { grid-template-columns: 1fr; }
}
.campaigns-col { display: flex; flex-direction: column; gap: 18px; }
.camp-box { display: flex; flex-direction: column; gap: 10px; height: 100%; }
.camp-box.camp-highlight { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-soft); }
.camp-box.active { border-color: var(--primary); box-shadow: 0 0 0 2px var(--primary-soft); }
.camp-head { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; justify-content: space-between; }
.camp-head-actions { display: inline-flex; align-items: center; gap: 6px; margin-right: auto; }
.share-camp-btn { padding: 4px 9px; font-size: 0.76rem; }
.selected-tag {
  margin-right: auto; display: inline-flex; align-items: center; gap: 4px;
  font-size: 0.78rem; font-weight: 700; color: var(--primary);
}
.thumb { width: 100%; height: 170px; object-fit: cover; border-radius: 12px; }
.progress-nums { display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--text-muted); }
.checkout-box { position: sticky; top: 112px; }
.pay-form { display: flex; flex-direction: column; gap: 14px; }
.selected-banner { padding: 10px 12px; border-radius: 10px; background: var(--primary-soft); color: var(--primary); font-size: 0.9rem; }
.preset-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.preset-pill {
  padding: 10px; border-radius: 10px; border: 1px solid var(--border-strong); background: var(--bg-page);
  color: var(--text-main); font-weight: 700; font-size: 0.88rem; cursor: pointer; transition: all 0.15s;
}
.preset-pill.active { background: var(--primary); border-color: var(--primary); color: #fff; }
.preset-pill:disabled { opacity: 0.42; cursor: not-allowed; text-decoration: line-through; }
.preset-fill-rest { grid-column: 1 / -1; border-style: dashed; border-color: var(--primary); color: var(--primary); }
.filled-tag {
  margin-right: auto; display: inline-flex; align-items: center; gap: 4px;
  font-size: 0.76rem; font-weight: 700; padding: 3px 9px; border-radius: 999px;
  background: var(--success-soft, rgba(22, 163, 74, 0.12)); color: var(--success, #15803d);
}
.remaining-line { font-size: 0.82rem; color: var(--primary); padding-top: 2px; }
.remaining-done { color: var(--success, #15803d); font-weight: 700; }
.cap-hint { margin-top: 4px; font-size: 0.82rem; color: var(--text-main); }
.cap-error { font-size: 0.8rem; color: var(--danger, #dc2626); font-weight: 600; }
.filled-notice {
  display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px;
  padding: 24px 16px; border-radius: 14px; background: var(--bg-subtle); border: 1px solid var(--border-color);
}
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.logged-info { display: flex; align-items: center; gap: 8px; padding: 10px; border-radius: 10px; background: var(--bg-subtle); font-size: 0.88rem; }
.privacy-note {
  display: flex; align-items: flex-start; gap: 8px; padding: 10px 12px; border-radius: 10px;
  background: var(--primary-soft); color: var(--primary); font-size: 0.8rem; line-height: 1.65;
}
.privacy-note svg { flex-shrink: 0; margin-top: 2px; }
.method-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.gateway-tab.is-disabled,
.gateway-tab:disabled {
  opacity: 0.52;
  cursor: not-allowed;
  background: var(--bg-subtle);
  color: var(--text-muted);
  border-color: var(--border-color);
}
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
.recent-head {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px;
  margin-bottom: 14px;
}
.privacy-chip {
  display: inline-flex; align-items: center; gap: 5px; font-size: 0.76rem; font-weight: 700;
  padding: 4px 10px; border-radius: 8px; background: var(--primary-soft); color: var(--primary);
}
.donor-list { display: flex; flex-direction: column; gap: 12px; }
.donor-row {
  display: flex; justify-content: space-between; align-items: center;
  padding-bottom: 11px; border-bottom: 1px solid var(--border-color); gap: 10px;
}
.donor-row:last-child { border-bottom: none; padding-bottom: 0; }
.donor-info { display: flex; align-items: center; gap: 10px; }
.contrib-icon {
  width: 36px; height: 36px; border-radius: 10px; background: var(--primary-soft); color: var(--primary);
  display: grid; place-items: center; flex-shrink: 0;
}
.contrib-title { display: block; font-size: 0.92rem; color: var(--text-main); }
.muted { color: var(--text-muted); margin: 0; }
.small { font-size: 0.8rem; }

.unlimited-meta-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--primary);
  font-weight: 700;
}

.unlimited-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--primary-soft);
  border: 1px dashed var(--primary);
  font-size: 0.86rem;
}

.auth-gate {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
  padding: 24px 16px;
  border-radius: 14px;
  background: var(--bg-subtle);
  border: 1px dashed var(--border-strong);
}

.gate-icon {
  width: 50px;
  height: 50px;
  border-radius: 14px;
  background: var(--primary-soft);
  color: var(--primary);
  display: grid;
  place-items: center;
}
</style>