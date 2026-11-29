<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Copy } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { EventRegistrationItem, PaymentItem, ProgramEnrollmentItem } from '../types'
import { formatJalaliDate, formatToman } from '../utils/format'

const router = useRouter()
const fullName = ref('')
const email = ref('')
const isYouthMember = ref(false)
const isBasijMember = ref(false)
const youthTrack = ref('')
const basijUnit = ref('')

const registrations = ref<EventRegistrationItem[]>([])
const payments = ref<PaymentItem[]>([])
const enrollments = ref<ProgramEnrollmentItem[]>([])
const saving = ref(false)

function copyCode(code: string) {
  navigator.clipboard.writeText(code)
  appStore.toast('کد پیگیری کپی شد.', 'info')
}

onMounted(async () => {
  if (!appStore.user) {
    router.replace('/auth?redirect=/profile')
    return
  }
  fullName.value = appStore.user.full_name
  email.value = appStore.user.email || ''
  isYouthMember.value = Boolean(appStore.user.is_youth_member)
  isBasijMember.value = Boolean(appStore.user.is_basij_member)
  youthTrack.value = appStore.user.youth_track || ''
  basijUnit.value = appStore.user.basij_unit || ''

  const [regRes, payRes, enrRes] = await Promise.all([
    PublicApi.getMyRegistrations(),
    PublicApi.getMyPayments(),
    PublicApi.getMyEnrollments(),
  ])
  registrations.value = regRes.items
  payments.value = payRes.items
  enrollments.value = enrRes.items
})

async function saveProfile() {
  saving.value = true
  try {
    const res = await PublicApi.updateMe({
      full_name: fullName.value,
      email: email.value,
      is_youth_member: isYouthMember.value,
      is_basij_member: isBasijMember.value,
      youth_track: youthTrack.value,
      basij_unit: basijUnit.value,
    })
    appStore.user = res.user
    appStore.toast('مشخصات پروفایل و عضویت‌ها به‌روزرسانی شد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ذخیره', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="container section" v-if="appStore.user">
    <div class="section-header">
      <div>
        <h1 class="section-title">پروفایل کاربری و سوابق</h1>
        <p class="section-subtitle">مدیریت مشخصات، عضویت اختیاری در بخش نوجوانان/بسیج و پیگیری سوابق</p>
      </div>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <h3 style="margin-top: 0">اطلاعات حساب و عضویت‌های اختیاری</h3>
        <form class="form-stack" @submit.prevent="saveProfile">
          <div class="field">
            <label>نام و نام خانوادگی</label>
            <input v-model="fullName" class="input" required />
          </div>
          <div class="field">
            <label>شماره موبایل</label>
            <input :value="appStore.user.mobile" class="input" dir="ltr" disabled />
          </div>
          <div class="field">
            <label>ایمیل (اختیاری)</label>
            <input v-model="email" class="input" dir="ltr" />
          </div>

          <div class="opt-box">
            <div class="muted small" style="margin-bottom: 8px">عضویت در بخش‌های زیر کاملاً اختیاری است:</div>
            <label class="opt-row">
              <input v-model="isYouthMember" type="checkbox" />
              <span>عضویت در کانون نوجوانان مسجد</span>
            </label>
            <input v-if="isYouthMember" v-model="youthTrack" class="input" placeholder="علاقه‌مندی (مثلاً ورزش، رسانه، حلقه معرفت)" style="margin-top: 6px" />

            <label class="opt-row" style="margin-top: 10px">
              <input v-model="isBasijMember" type="checkbox" />
              <span>عضویت در پایگاه مقاومت بسیج مسجد</span>
            </label>
            <input v-if="isBasijMember" v-model="basijUnit" class="input" placeholder="بخش / حلقه (اختیاری)" style="margin-top: 6px" />
          </div>

          <button type="submit" class="btn btn-primary" :disabled="saving">
            {{ saving ? 'در حال ذخیره...' : 'ذخیره تغییرات' }}
          </button>
        </form>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">ثبت‌نام‌های رویداد و برنامه‌ها ({{ registrations.length + enrollments.length }})</h3>
        <div v-if="registrations.length === 0 && enrollments.length === 0" class="muted">ثبت‌نامی ثبت نشده است.</div>
        <div v-else class="list-stack">
          <div v-for="r in registrations" :key="r.id" class="list-row">
            <div>
              <strong>{{ r.event_title }}</strong>
              <div class="muted small" style="display: flex; align-items: center; gap: 6px; margin-top: 3px">
                <span>کد:</span>
                <span dir="ltr">{{ r.tracking_code }}</span>
                <button class="btn btn-ghost btn-sm" style="padding: 2px 6px" @click="copyCode(r.tracking_code)">
                  <Copy :size="12" />
                </button>
              </div>
            </div>
            <span class="badge" :class="r.status === 'confirmed' || r.status === 'checked_in' ? 'badge-success' : ''">
              {{ r.status }}
            </span>
          </div>

          <div v-for="e in enrollments" :key="e.id" class="list-row">
            <div>
              <strong>{{ e.program_title }}</strong>
              <div class="muted small">{{ e.kind === 'youth' ? 'نوجوانان' : 'بسیج' }} • کد: <span dir="ltr">{{ e.tracking_code }}</span></div>
            </div>
            <span class="badge badge-accent">ثبت‌شده</span>
          </div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top: 20px">
      <h3 style="margin-top: 0">سوابق پرداخت و نذورات ({{ payments.length }})</h3>
      <div v-if="payments.length === 0" class="muted">پرداختی ثبت نشده است.</div>
      <div v-else class="list-stack">
        <div v-for="p in payments" :key="p.id" class="list-row">
          <div>
            <strong>{{ p.target_title }}</strong>
            <div class="muted small">{{ formatJalaliDate(p.created_at) }} • کد: <span dir="ltr">{{ p.tracking_code }}</span></div>
          </div>
          <div style="display: flex; align-items: center; gap: 10px">
            <strong>{{ formatToman(p.amount_toman) }}</strong>
            <span class="badge" :class="p.status === 'paid' ? 'badge-success' : p.status === 'failed' ? 'badge-danger' : ''">
              {{ p.status }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.form-stack { display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.opt-box { padding: 12px; border-radius: 12px; background: var(--bg-subtle); }
.opt-row { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 0.9rem; }
.list-stack { display: flex; flex-direction: column; gap: 10px; }
.list-row { display: flex; justify-content: space-between; align-items: center; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); gap: 12px; }
.muted { color: var(--text-muted); }
.small { font-size: 0.81rem; }
</style>
