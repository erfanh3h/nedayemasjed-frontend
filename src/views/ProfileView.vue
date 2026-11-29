<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Copy } from 'lucide-vue-next'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type {
  CustomFieldSchema,
  EventRegistrationItem,
  FaqItem,
  PaymentItem,
  ProgramEnrollmentItem,
  SubmissionItem,
} from '../types'
import { formatJalaliDate, formatToman } from '../utils/format'

const router = useRouter()
const fullName = ref('')
const email = ref('')
const isYouthMember = ref(false)
const isBasijMember = ref(false)
const youthTrack = ref('')
const basijUnit = ref('')
const youthAnswers = reactive<Record<string, string>>({})
const basijAnswers = reactive<Record<string, string>>({})

const registrations = ref<EventRegistrationItem[]>([])
const payments = ref<PaymentItem[]>([])
const enrollments = ref<ProgramEnrollmentItem[]>([])
const submissions = ref<SubmissionItem[]>([])
const faqs = ref<FaqItem[]>([])
const saving = ref(false)

function isDateField(fld: { field_type: string; name: string; label: string }) {
  if (fld.field_type === 'date' || fld.field_type === 'date_range') return true
  if (fld.field_type === 'text') {
    return /تاریخ|تولد|date|birth/i.test(`${fld.name} ${fld.label}`)
  }
  return false
}

const youthJoinFields = computed<CustomFieldSchema[]>(() => appStore.settings?.youth_join_fields || [])
const basijJoinFields = computed<CustomFieldSchema[]>(() => appStore.settings?.basij_join_fields || [])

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
  Object.assign(youthAnswers, appStore.user.youth_form_answers || {})
  Object.assign(basijAnswers, appStore.user.basij_form_answers || {})

  const [regRes, payRes, enrRes, subRes, faqRes] = await Promise.all([
    PublicApi.getMyRegistrations(),
    PublicApi.getMyPayments(),
    PublicApi.getMyEnrollments(),
    PublicApi.getMySubmissions(),
    PublicApi.getMyFaqs(),
  ])
  registrations.value = regRes.items
  payments.value = payRes.items
  enrollments.value = enrRes.items
  submissions.value = subRes.items
  faqs.value = faqRes.items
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
      youth_form_answers: isYouthMember.value ? { ...youthAnswers } : undefined,
      basij_form_answers: isBasijMember.value ? { ...basijAnswers } : undefined,
    })
    appStore.user = res.user
    appStore.toast('مشخصات پروفایل و فرم‌های عضویت با موفقیت ذخیره شد.', 'success')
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
        <h1 class="section-title">پروفایل کاربری و کارنامه کامل فعالیت‌ها</h1>
        <p class="section-subtitle">مدیریت مشخصات، تکمیل فرم عضویت اختیاری در نوجوانان و بسیج و مشاهده تمام سوابق شما در سایت</p>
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
            <div class="muted small" style="margin-bottom: 10px">عضویت در بخش‌های زیر کاملاً اختیاری است؛ با تیک زدن هر گزینه، فرم مخصوص آن باز می‌شود:</div>

            <!-- Youth Join Form -->
            <label class="opt-row">
              <input v-model="isYouthMember" type="checkbox" />
              <span>عضویت در کانون نوجوانان مسجد</span>
            </label>
            <div v-if="isYouthMember" class="join-subform">
              <template v-for="fld in youthJoinFields" :key="fld.name">
                <div class="field">
                  <label>{{ fld.label }}</label>
                  <select v-if="fld.field_type === 'select' && fld.options?.length" v-model="youthAnswers[fld.name]" class="select">
                    <option value="">انتخاب کنید...</option>
                    <option v-for="opt in fld.options" :key="opt" :value="opt">{{ opt }}</option>
                  </select>
                  <textarea v-else-if="fld.field_type === 'textarea'" v-model="youthAnswers[fld.name]" class="textarea" rows="2" />
                  <PersianDatePicker
                    v-else-if="isDateField(fld)"
                    v-model="youthAnswers[fld.name]"
                    :range="fld.field_type === 'date_range'"
                    :allow-range="fld.field_type !== 'date_range'"
                    :placeholder="fld.field_type === 'date_range' ? 'انتخاب بازه تاریخ شمسی...' : 'انتخاب تاریخ شمسی...'"
                  />
                  <input v-else v-model="youthAnswers[fld.name]" :type="fld.field_type === 'number' ? 'number' : 'text'" class="input" />
                </div>
              </template>
              <div v-if="!youthJoinFields.length" class="field">
                <label>رشته یا علاقه‌مندی</label>
                <input v-model="youthTrack" class="input" placeholder="مثلاً ورزش، حلقه معرفت" />
              </div>
            </div>

            <!-- Basij Join Form -->
            <label class="opt-row" style="margin-top: 12px">
              <input v-model="isBasijMember" type="checkbox" />
              <span>عضویت در پایگاه مقاومت بسیج مسجد</span>
            </label>
            <div v-if="isBasijMember" class="join-subform">
              <template v-for="fld in basijJoinFields" :key="fld.name">
                <div class="field">
                  <label>{{ fld.label }}</label>
                  <select v-if="fld.field_type === 'select' && fld.options?.length" v-model="basijAnswers[fld.name]" class="select">
                    <option value="">انتخاب کنید...</option>
                    <option v-for="opt in fld.options" :key="opt" :value="opt">{{ opt }}</option>
                  </select>
                  <textarea v-else-if="fld.field_type === 'textarea'" v-model="basijAnswers[fld.name]" class="textarea" rows="2" />
                  <PersianDatePicker
                    v-else-if="isDateField(fld)"
                    v-model="basijAnswers[fld.name]"
                    :range="fld.field_type === 'date_range'"
                    :allow-range="fld.field_type !== 'date_range'"
                    :placeholder="fld.field_type === 'date_range' ? 'انتخاب بازه تاریخ شمسی...' : 'انتخاب تاریخ شمسی...'"
                  />
                  <input v-else v-model="basijAnswers[fld.name]" :type="fld.field_type === 'number' ? 'number' : 'text'" class="input" />
                </div>
              </template>
              <div v-if="!basijJoinFields.length" class="field">
                <label>بخش / حلقه همکاری</label>
                <input v-model="basijUnit" class="input" placeholder="بخش / حلقه (اختیاری)" />
              </div>
            </div>
          </div>

          <button type="submit" class="btn btn-primary" :disabled="saving">
            {{ saving ? 'در حال ذخیره...' : 'ذخیره مشخصات و فرم عضویت' }}
          </button>
        </form>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">ثبت‌نام رویدادها و برنامه‌ها ({{ registrations.length + enrollments.length }})</h3>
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
              {{ r.status === 'confirmed' ? 'تاییدشده' : r.status === 'checked_in' ? 'حضور ثبت‌شده' : r.status }}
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

    <div class="grid grid-2" style="margin-top: 20px">
      <div class="card">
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
                {{ p.status === 'paid' ? 'پرداخت‌شده' : p.status === 'pending_review' ? 'در حال بررسی' : p.status }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">پیام‌ها، درخواست‌ها و سوالات شما ({{ submissions.length + faqs.length }})</h3>
        <div v-if="submissions.length === 0 && faqs.length === 0" class="muted">هنوز پیام یا سوالی ارسال نکرده‌اید.</div>
        <div v-else class="list-stack">
          <div v-for="s in submissions" :key="s.id" class="list-row">
            <div>
              <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap">
                <span v-if="s.type === 'admin_message'" class="badge badge-accent">پیام از مدیریت مسجد</span>
                <strong>{{ s.subject }}</strong>
              </div>
              <div v-if="s.message" class="small" style="margin-top: 4px; color: var(--text-main); white-space: pre-line">{{ s.message }}</div>
              <div class="muted small" style="margin-top: 3px">{{ formatJalaliDate(s.created_at) }} • کد: <span dir="ltr">{{ s.tracking_code }}</span></div>
              <div v-if="s.admin_note" class="small" style="color: var(--primary); margin-top: 4px">پاسخ مدیر: {{ s.admin_note }}</div>
            </div>
            <span class="badge" :class="s.type === 'admin_message' ? 'badge-success' : 'badge-neutral'">
              {{ s.type === 'admin_message' ? 'دریافت‌شده' : s.status === 'resolved' ? 'پاسخ‌داده‌شده' : s.status === 'in_progress' ? 'در بررسی' : 'جدید' }}
            </span>
          </div>

          <div v-for="f in faqs" :key="f.id" class="list-row">
            <div>
              <strong>سوال: {{ f.question }}</strong>
              <div class="muted small">{{ f.category }} • {{ formatJalaliDate(f.created_at) }}</div>
              <div v-if="f.answer" class="small" style="color: var(--primary); margin-top: 4px">پاسخ: {{ f.answer }}</div>
            </div>
            <span class="badge" :class="f.answer ? 'badge-success' : ''">{{ f.answer ? 'پاسخ‌داده‌شده' : 'در انتظار پاسخ' }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.form-stack { display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.opt-box { padding: 14px; border-radius: 12px; background: var(--bg-subtle); }
.opt-row { display: flex; align-items: center; gap: 8px; font-weight: 700; font-size: 0.92rem; cursor: pointer; }
.join-subform {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 10px;
  padding: 12px;
  border-radius: 10px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}
.list-stack { display: flex; flex-direction: column; gap: 10px; }
.list-row { display: flex; justify-content: space-between; align-items: center; padding-bottom: 10px; border-bottom: 1px solid var(--border-color); gap: 12px; }
.muted { color: var(--text-muted); }
.small { font-size: 0.81rem; }
</style>
