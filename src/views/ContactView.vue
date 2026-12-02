<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Clock, Copy, MapPin, Phone, Search, Send, Smartphone } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { MosqueFigureItem } from '../types'
import { formatJalaliDate, formatToman, resolveMediaUrl } from '../utils/format'

const type = ref<'contact' | 'prayer' | 'volunteer' | 'suggestion'>('contact')
const subject = ref('')
const message = ref('')
const guestName = ref('')
const guestMobile = ref('')
const submitting = ref(false)
const createdCode = ref('')

const types = [
  { key: 'contact', label: 'تماس با مدیریت' },
  { key: 'prayer', label: 'التماس دعا' },
  { key: 'volunteer', label: 'اعلام خادمی' },
  { key: 'suggestion', label: 'پیشنهاد / انتقاد' },
] as const

const trackInput = ref('')
const trackLoading = ref(false)
const trackResult = ref<Record<string, unknown> | null>(null)
const figures = ref<MosqueFigureItem[]>([])

onMounted(async () => {
  try {
    figures.value = (await PublicApi.getFigures()).items
  } catch {
    figures.value = []
  }
})

function copyText(text: string) {
  navigator.clipboard.writeText(text)
  appStore.toast('کد پیگیری کپی شد.', 'info')
}

async function submitForm() {
  submitting.value = true
  try {
    const res = await PublicApi.createSubmission({
      type: type.value,
      subject: subject.value,
      message: message.value,
      guest_name: appStore.user ? undefined : guestName.value,
      guest_mobile: appStore.user ? undefined : guestMobile.value,
    })
    createdCode.value = res.submission.tracking_code
    subject.value = ''
    message.value = ''
    appStore.toast('پیام شما با موفقیت ثبت شد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ارسال', 'error')
  } finally {
    submitting.value = false
  }
}

async function lookupTracking() {
  if (!trackInput.value.trim()) return
  trackLoading.value = true
  trackResult.value = null
  try {
    trackResult.value = await PublicApi.trackCode(trackInput.value.trim())
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'کد پیگیری یافت نشد', 'error')
  } finally {
    trackLoading.value = false
  }
}
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">ارتباط با مسجد و استعلام کد پیگیری</h1>
        <p class="section-subtitle">کاربران عضو و مهمان (با نام و موبایل) می‌توانند پیام ارسال یا ثبت‌نام و پرداخت خود را پیگیری کنند</p>
      </div>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <h2 style="margin-top: 0; font-size: 1.2rem">ارسال پیام، التماس دعا یا درخواست همکاری</h2>

        <div class="filter-pills" style="margin-bottom: 14px">
          <button
            v-for="t in types"
            :key="t.key"
            type="button"
            class="pill-btn"
            :class="{ active: type === t.key }"
            @click="type = t.key"
          >
            {{ t.label }}
          </button>
        </div>

        <div v-if="createdCode" class="success-pill">
          <span>پیام شما ثبت شد. کد پیگیری: <strong dir="ltr">{{ createdCode }}</strong></span>
          <button type="button" class="btn btn-outline btn-sm" @click="copyText(createdCode)">
            <Copy :size="13" /> کپی
          </button>
        </div>

        <form class="form-stack" @submit.prevent="submitForm">
          <template v-if="!appStore.user">
            <div class="grid-inputs">
              <div class="field">
                <label for="contact-name">نام و نام خانوادگی *</label>
                <input id="contact-name" v-model="guestName" class="input" required placeholder="نام شما" />
              </div>
              <div class="field">
                <label for="contact-mobile">شماره موبایل *</label>
                <input id="contact-mobile" v-model="guestMobile" class="input" dir="ltr" required placeholder="09123456789" />
              </div>
            </div>
          </template>

          <div class="field">
            <label for="contact-subject">موضوع *</label>
            <input id="contact-subject" v-model="subject" class="input" required placeholder="موضوع پیام" />
          </div>

          <div class="field">
            <label for="contact-message">متن پیام *</label>
            <textarea id="contact-message" v-model="message" class="textarea" rows="4" required placeholder="متن کامل..." />
          </div>

          <button type="submit" class="btn btn-primary" :disabled="submitting">
            <Send :size="16" />
            {{ submitting ? 'در حال ارسال...' : 'ارسال درخواست' }}
          </button>
        </form>
      </div>

      <div class="card">
        <h2 style="margin-top: 0; font-size: 1.2rem">استعلام وضعیت کد پیگیری</h2>
        <p class="muted">کد پیگیری ثبت‌نام رویداد (<code>NDY-EV-...</code>) یا پرداخت نذورات (<code>NDY-PAY-...</code>) را وارد کنید.</p>

        <div class="track-row">
          <input v-model="trackInput" class="input" dir="ltr" aria-label="کد پیگیری" placeholder="NDY-PAY-XXXXXXXX" @keyup.enter="lookupTracking" />
          <button class="btn btn-primary" :disabled="trackLoading" @click="lookupTracking">
            <Search :size="16" /> استعلام
          </button>
        </div>

        <div v-if="trackResult" class="result-box">
          <div class="res-row"><span>نوع درخواست:</span><strong>{{ trackResult.kind === 'payment' ? 'تراکنش پرداخت' : 'ثبت‌نام رویداد' }}</strong></div>
          <div class="res-row"><span>عنوان:</span><strong>{{ trackResult.title }}</strong></div>
          <div v-if="trackResult.amount_toman" class="res-row"><span>مبلغ:</span><strong>{{ formatToman(Number(trackResult.amount_toman)) }}</strong></div>
          <div v-if="trackResult.kind !== 'payment' && trackResult.full_name" class="res-row"><span>نام:</span><strong>{{ trackResult.full_name }} ({{ trackResult.actor_type === 'user' ? 'عضو' : 'مهمان' }})</strong></div>
          <div class="res-row"><span>وضعیت:</span><span class="badge badge-success">{{ trackResult.status }}</span></div>
          <div v-if="trackResult.ref_id" class="res-row"><span>کد ارجاع بانکی:</span><strong dir="ltr">{{ trackResult.ref_id }}</strong></div>
          <div v-if="trackResult.created_at" class="res-row"><span>تاریخ:</span><span>{{ formatJalaliDate(String(trackResult.created_at)) }}</span></div>
        </div>

        <div class="contact-box" style="margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--border-color)">
          <h3 style="margin: 0 0 10px; font-size: 1.05rem">نشانی و تلفن‌های تماس مسجد</h3>
          <div class="res-row"><span style="display: flex; align-items: center; gap: 6px"><MapPin :size="15" /> {{ appStore.settings?.contact?.address }}</span></div>
          <div v-if="appStore.settings?.contact?.phone" class="res-row"><span style="display: flex; align-items: center; gap: 6px"><Phone :size="15" /> تلفن:</span><strong dir="ltr">{{ appStore.settings.contact.phone }}</strong></div>
          <div v-if="appStore.settings?.contact?.mobile" class="res-row"><span style="display: flex; align-items: center; gap: 6px"><Smartphone :size="15" /> موبایل:</span><strong dir="ltr">{{ appStore.settings.contact.mobile }}</strong></div>
        </div>
      </div>
    </div>

    <div v-if="figures.length" style="margin-top: 32px">
      <h2 class="section-title" style="margin-bottom: 16px">امام جماعت و مسئولین پاسخگویی مسجد</h2>
      <div class="grid grid-3">
        <div v-for="fig in figures" :key="fig.id" class="card">
          <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 10px">
            <img v-if="fig.photo_url" :src="resolveMediaUrl(fig.photo_url)" :alt="fig.full_name" loading="lazy" decoding="async" style="width: 48px; height: 48px; border-radius: 12px; object-fit: cover" />
            <div>
              <strong>{{ fig.full_name }}</strong>
              <div><span class="badge">{{ fig.role_title }}</span></div>
            </div>
          </div>
          <p v-if="fig.bio" class="muted">{{ fig.bio }}</p>
          <div v-if="fig.office_hours" class="muted" style="font-size: 0.82rem"><Clock :size="13" /> {{ fig.office_hours }}</div>
          <div v-if="fig.mobile || fig.phone" class="muted" dir="ltr" style="font-size: 0.84rem">{{ fig.mobile || fig.phone }}</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.grid-inputs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
@media (max-width: 600px) { .grid-inputs { grid-template-columns: 1fr; } }
.form-stack { display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.muted { color: var(--text-muted); font-size: 0.9rem; }
.success-pill {
  display: flex; justify-content: space-between; align-items: center; gap: 8px;
  padding: 12px; border-radius: 10px; background: var(--success-soft); color: var(--success); margin-bottom: 12px;
}
.track-row { display: flex; gap: 10px; margin-top: 14px; }
.result-box {
  margin-top: 18px; padding: 16px; border-radius: 14px; background: var(--bg-subtle);
  display: flex; flex-direction: column; gap: 10px;
}
.res-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 0.9rem; }
</style>
