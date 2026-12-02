<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CheckCheck, Copy, Mail, MailOpen } from 'lucide-vue-next'
import PaginationBar from '../components/PaginationBar.vue'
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
import { toPersianDigits } from '../utils/jalali'

const router = useRouter()

const fullName = ref('')
const email = ref('')
const isYouthMember = ref(false)
const isBasijMember = ref(false)
const youthTrack = ref('')
const basijUnit = ref('')
const youthAnswers = reactive<Record<string, string>>({})
const basijAnswers = reactive<Record<string, string>>({})

const receivedMessages = ref<SubmissionItem[]>([])
const registrations = ref<EventRegistrationItem[]>([])
const payments = ref<PaymentItem[]>([])
const enrollments = ref<ProgramEnrollmentItem[]>([])
const submissions = ref<SubmissionItem[]>([])
const faqs = ref<FaqItem[]>([])
const saving = ref(false)
const markingId = ref<string | null>(null)

// Pagination state for all profile lists
const msgPage = ref(1)
const regPage = ref(1)
const payPage = ref(1)
const sentPage = ref(1)
const LIST_PAGE_SIZE = 5

function isDateField(fld: { field_type: string; name: string; label: string }) {
  if (fld.field_type === 'date' || fld.field_type === 'date_range') return true
  if (fld.field_type === 'text') {
    return /تاریخ|تولد|date|birth/i.test(`${fld.name} ${fld.label}`)
  }
  return false
}

const youthJoinFields = computed<CustomFieldSchema[]>(() => appStore.settings?.youth_join_fields || [])
const basijJoinFields = computed<CustomFieldSchema[]>(() => appStore.settings?.basij_join_fields || [])

const unreadMessagesCount = computed(() => receivedMessages.value.filter((m) => !m.is_read).length)

const paginatedMessages = computed(() => {
  const start = (msgPage.value - 1) * LIST_PAGE_SIZE
  return receivedMessages.value.slice(start, start + LIST_PAGE_SIZE)
})

const combinedActivities = computed(() => [
  ...registrations.value.map((r) => ({ kind: 'registration' as const, id: r.id, item: r })),
  ...enrollments.value.map((e) => ({ kind: 'enrollment' as const, id: e.id, item: e })),
])

const paginatedActivities = computed(() => {
  const start = (regPage.value - 1) * LIST_PAGE_SIZE
  return combinedActivities.value.slice(start, start + LIST_PAGE_SIZE)
})

const paginatedPayments = computed(() => {
  const start = (payPage.value - 1) * LIST_PAGE_SIZE
  return payments.value.slice(start, start + LIST_PAGE_SIZE)
})

// Sent contact/support messages & FAQs (excluding pure admin_message items shown in Inbox above)
const sentSubmissions = computed(() => submissions.value.filter((s) => s.type !== 'admin_message'))

const combinedSent = computed(() => [
  ...sentSubmissions.value.map((s) => ({ kind: 'submission' as const, id: s.id, item: s })),
  ...faqs.value.map((f) => ({ kind: 'faq' as const, id: f.id, item: f })),
])

const paginatedSent = computed(() => {
  const start = (sentPage.value - 1) * LIST_PAGE_SIZE
  return combinedSent.value.slice(start, start + LIST_PAGE_SIZE)
})

function copyCode(code: string) {
  navigator.clipboard.writeText(code)
  appStore.toast('کد پیگیری کپی شد.', 'info')
}

async function markRead(msg: SubmissionItem) {
  if (msg.is_read || markingId.value) return
  markingId.value = msg.id
  try {
    await PublicApi.markMessageRead(msg.id)
    msg.is_read = true
  } catch {
    msg.is_read = true
  } finally {
    markingId.value = null
  }
}

onMounted(async () => {
  if (!appStore.user && PublicApi.getToken()) {
    try {
      const me = await PublicApi.getMe()
      appStore.user = me.user
    } catch {
      PublicApi.setToken(null)
    }
  }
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

  const [msgRes, regRes, payRes, enrRes, subRes, faqRes] = await Promise.all([
    PublicApi.getMyMessages().catch(() => null),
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
  if (msgRes) {
    receivedMessages.value = msgRes.items
  } else {
    receivedMessages.value = subRes.items.filter(
      (s) => s.type === 'admin_message' || Boolean(s.admin_note && s.admin_note.trim()),
    )
  }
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
        <p class="section-subtitle">
          پیام‌های دریافتی از مسجد، مدیریت مشخصات، تکمیل فرم عضویت اختیاری در نوجوانان و بسیج و مشاهده تمام سوابق شما
        </p>
      </div>
    </div>

    <!-- Dedicated Received Messages Inbox Card (Prominent Top Section) -->
    <div class="card inbox-card" style="margin-bottom: 20px">
      <div class="inbox-head">
        <div class="inbox-title-row">
          <div class="inbox-icon"><Mail :size="19" /></div>
          <div>
            <h2 class="inbox-title">پیام‌های دریافتی از مدیریت مسجد</h2>
            <p class="muted small" style="margin: 0">
              اطلاعیه‌های اختصاصی و پاسخ‌های مدیران مسجد به درخواست‌های شما
            </p>
          </div>
        </div>
        <div class="inbox-badges">
          <span class="badge badge-neutral tabular">کل پیام‌ها: {{ toPersianDigits(receivedMessages.length) }}</span>
          <span v-if="unreadMessagesCount > 0" class="badge badge-accent tabular">
            {{ toPersianDigits(unreadMessagesCount) }} پیام جدید
          </span>
        </div>
      </div>

      <div v-if="receivedMessages.length === 0" class="empty-inbox muted">
        هنوز پیامی از سوی مدیریت مسجد برای حساب کاربری شما ارسال نشده است.
      </div>

      <template v-else>
        <div class="inbox-list">
          <div
            v-for="msg in paginatedMessages"
            :key="msg.id"
            class="inbox-item"
            :class="{ unread: !msg.is_read }"
          >
            <div class="inbox-item-top">
              <div class="inbox-item-title">
                <MailOpen v-if="msg.is_read" :size="15" class="muted" />
                <Mail v-else :size="15" color="var(--primary)" />
                <span class="badge" :class="msg.type === 'admin_message' ? 'badge-primary' : 'badge-accent'">
                  {{ msg.type === 'admin_message' ? 'پیام مدیریت مسجد' : 'پاسخ به درخواست شما' }}
                </span>
                <strong>{{ msg.subject || 'پیام از پایگاه مسجد' }}</strong>
              </div>
              <div class="inbox-item-meta">
                <span class="muted small">{{ formatJalaliDate(msg.created_at) }}</span>
                <button
                  v-if="!msg.is_read"
                  type="button"
                  class="btn btn-outline btn-sm"
                  :disabled="markingId === msg.id"
                  @click="markRead(msg)"
                >
                  <CheckCheck :size="13" />
                  <span>خوانده شد</span>
                </button>
                <span v-else class="badge badge-success">خوانده‌شده</span>
              </div>
            </div>

            <div v-if="msg.type === 'admin_message' && msg.message" class="inbox-body">
              {{ msg.message }}
            </div>
            <template v-else>
              <div v-if="msg.message" class="muted small" style="margin-top: 6px">
                پیام شما: {{ msg.message }}
              </div>
              <div v-if="msg.admin_note" class="inbox-reply">
                <strong>پاسخ مدیریت:</strong> {{ msg.admin_note }}
              </div>
            </template>

            <div v-if="msg.tracking_code" class="inbox-foot muted small">
              <span>کد پیگیری:</span>
              <span dir="ltr">{{ msg.tracking_code }}</span>
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                style="padding: 2px 6px"
                @click="copyCode(msg.tracking_code)"
              >
                <Copy :size="12" />
              </button>
            </div>
          </div>
        </div>

        <PaginationBar
          v-model:page="msgPage"
          :total-items="receivedMessages.length"
          :page-size="LIST_PAGE_SIZE"
        />
      </template>
    </div>

    <div class="grid grid-2">
      <div class="card">
        <h3 style="margin-top: 0">اطلاعات حساب و عضویت‌های اختیاری</h3>
        <form class="form-stack" @submit.prevent="saveProfile">
          <div class="field">
            <label for="prof-fullname">نام و نام خانوادگی</label>
            <input id="prof-fullname" v-model="fullName" class="input" required />
          </div>
          <div class="field">
            <label for="prof-mobile">شماره موبایل (غیرقابل تغییر)</label>
            <input id="prof-mobile" :value="appStore.user.mobile" class="input" dir="ltr" disabled />
          </div>
          <div class="field">
            <label for="prof-email">ایمیل (اختیاری)</label>
            <input id="prof-email" v-model="email" class="input" dir="ltr" type="email" />
          </div>

          <div class="opt-box">
            <label class="opt-row">
              <input v-model="isYouthMember" type="checkbox" />
              <span>عضویت اختیاری در بخش نوجوانان مسجد</span>
            </label>
            <div v-if="isYouthMember" class="join-subform">
              <template v-for="fld in youthJoinFields" :key="fld.name">
                <div class="field">
                  <label :for="`youth-fld-${fld.name}`">{{ fld.label }} <span v-if="fld.required">*</span></label>
                  <select v-if="fld.field_type === 'select'" :id="`youth-fld-${fld.name}`" v-model="youthAnswers[fld.name]" class="select">
                    <option value="">انتخاب کنید...</option>
                    <option v-for="opt in fld.options" :key="opt" :value="opt">{{ opt }}</option>
                  </select>
                  <textarea v-else-if="fld.field_type === 'textarea'" :id="`youth-fld-${fld.name}`" v-model="youthAnswers[fld.name]" class="textarea" rows="2" />
                  <PersianDatePicker
                    v-else-if="isDateField(fld)"
                    v-model="youthAnswers[fld.name]"
                    :range="fld.field_type === 'date_range'"
                    :allow-range="fld.field_type !== 'date_range'"
                    :placeholder="fld.field_type === 'date_range' ? 'انتخاب بازه تاریخ شمسی...' : 'انتخاب تاریخ شمسی...'"
                  />
                  <input v-else :id="`youth-fld-${fld.name}`" v-model="youthAnswers[fld.name]" :type="fld.field_type === 'number' ? 'number' : 'text'" class="input" />
                </div>
              </template>
              <div v-if="!youthJoinFields.length" class="field">
                <label for="prof-youth-track">حوزه علاقه‌مندی</label>
                <input id="prof-youth-track" v-model="youthTrack" class="input" placeholder="مثلاً قرآنی، ورزشی، اردو..." />
              </div>
            </div>
          </div>

          <div class="opt-box">
            <label class="opt-row">
              <input v-model="isBasijMember" type="checkbox" />
              <span>عضویت اختیاری در پایگاه مقاومت بسیج مسجد</span>
            </label>
            <div v-if="isBasijMember" class="join-subform">
              <template v-for="fld in basijJoinFields" :key="fld.name">
                <div class="field">
                  <label :for="`basij-fld-${fld.name}`">{{ fld.label }} <span v-if="fld.required">*</span></label>
                  <select v-if="fld.field_type === 'select'" :id="`basij-fld-${fld.name}`" v-model="basijAnswers[fld.name]" class="select">
                    <option value="">انتخاب کنید...</option>
                    <option v-for="opt in fld.options" :key="opt" :value="opt">{{ opt }}</option>
                  </select>
                  <textarea v-else-if="fld.field_type === 'textarea'" :id="`basij-fld-${fld.name}`" v-model="basijAnswers[fld.name]" class="textarea" rows="2" />
                  <PersianDatePicker
                    v-else-if="isDateField(fld)"
                    v-model="basijAnswers[fld.name]"
                    :range="fld.field_type === 'date_range'"
                    :allow-range="fld.field_type !== 'date_range'"
                    :placeholder="fld.field_type === 'date_range' ? 'انتخاب بازه تاریخ شمسی...' : 'انتخاب تاریخ شمسی...'"
                  />
                  <input v-else :id="`basij-fld-${fld.name}`" v-model="basijAnswers[fld.name]" :type="fld.field_type === 'number' ? 'number' : 'text'" class="input" />
                </div>
              </template>
              <div v-if="!basijJoinFields.length" class="field">
                <label for="prof-basij-unit">بخش / حلقه همکاری</label>
                <input id="prof-basij-unit" v-model="basijUnit" class="input" placeholder="بخش / حلقه (اختیاری)" />
              </div>
            </div>
          </div>

          <button type="submit" class="btn btn-primary" :disabled="saving">
            {{ saving ? 'در حال ذخیره...' : 'ذخیره مشخصات و فرم عضویت' }}
          </button>
        </form>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">
          ثبت‌نام رویدادها و برنامه‌ها ({{ toPersianDigits(combinedActivities.length) }})
        </h3>
        <div v-if="combinedActivities.length === 0" class="muted">ثبت‌نامی ثبت نشده است.</div>
        <template v-else>
          <div class="list-stack">
            <template v-for="entry in paginatedActivities" :key="`${entry.kind}-${entry.id}`">
              <div v-if="entry.kind === 'registration'" class="list-row">
                <div>
                  <strong>{{ entry.item.event_title }}</strong>
                  <div class="muted small" style="display: flex; align-items: center; gap: 6px; margin-top: 3px">
                    <span>کد:</span>
                    <span dir="ltr">{{ entry.item.tracking_code }}</span>
                    <button type="button" class="btn btn-ghost btn-sm" style="padding: 2px 6px" aria-label="کپی کد پیگیری" @click="copyCode(entry.item.tracking_code)">
                      <Copy :size="12" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <span class="badge" :class="entry.item.status === 'confirmed' || entry.item.status === 'checked_in' ? 'badge-success' : ''">
                  {{ entry.item.status === 'confirmed' ? 'تاییدشده' : entry.item.status === 'checked_in' ? 'حضور ثبت‌شده' : entry.item.status }}
                </span>
              </div>
              <div v-else class="list-row">
                <div>
                  <strong>{{ entry.item.program_title }}</strong>
                  <div class="muted small">
                    {{ entry.item.kind === 'youth' ? 'نوجوانان' : 'بسیج' }} • کد: <span dir="ltr">{{ entry.item.tracking_code }}</span>
                  </div>
                </div>
                <span class="badge badge-accent">ثبت‌شده</span>
              </div>
            </template>
          </div>
          <PaginationBar
            v-model:page="regPage"
            :total-items="combinedActivities.length"
            :page-size="LIST_PAGE_SIZE"
          />
        </template>
      </div>
    </div>

    <div class="grid grid-2" style="margin-top: 20px">
      <div class="card">
        <h3 style="margin-top: 0">سوابق پرداخت و نذورات ({{ toPersianDigits(payments.length) }})</h3>
        <div v-if="payments.length === 0" class="muted">پرداختی ثبت نشده است.</div>
        <template v-else>
          <div class="list-stack">
            <div v-for="p in paginatedPayments" :key="p.id" class="list-row">
              <div>
                <strong>{{ p.target_title }}</strong>
                <div class="muted small">{{ formatJalaliDate(p.created_at) }} • کد: <span dir="ltr">{{ p.tracking_code }}</span></div>
              </div>
              <div style="display: flex; align-items: center; gap: 10px">
                <strong class="tabular">{{ formatToman(p.amount_toman) }}</strong>
                <span class="badge" :class="p.status === 'paid' ? 'badge-success' : p.status === 'failed' ? 'badge-danger' : ''">
                  {{ p.status === 'paid' ? 'پرداخت‌شده' : p.status === 'pending_review' ? 'در حال بررسی' : p.status }}
                </span>
              </div>
            </div>
          </div>
          <PaginationBar
            v-model:page="payPage"
            :total-items="payments.length"
            :page-size="LIST_PAGE_SIZE"
          />
        </template>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">درخواست‌ها و سوالات ارسالی شما ({{ toPersianDigits(combinedSent.length) }})</h3>
        <div v-if="combinedSent.length === 0" class="muted">هنوز درخواست یا سوالی ارسال نکرده‌اید.</div>
        <template v-else>
          <div class="list-stack">
            <template v-for="entry in paginatedSent" :key="`${entry.kind}-${entry.id}`">
              <div v-if="entry.kind === 'submission'" class="list-row">
                <div>
                  <strong>{{ entry.item.subject }}</strong>
                  <div v-if="entry.item.message" class="small" style="margin-top: 4px; color: var(--text-main); white-space: pre-line">
                    {{ entry.item.message }}
                  </div>
                  <div class="muted small" style="margin-top: 3px">
                    {{ formatJalaliDate(entry.item.created_at) }} • کد: <span dir="ltr">{{ entry.item.tracking_code }}</span>
                  </div>
                  <div v-if="entry.item.admin_note" class="small" style="color: var(--primary); margin-top: 4px">
                    پاسخ مدیر: {{ entry.item.admin_note }}
                  </div>
                </div>
                <span class="badge badge-neutral">
                  {{ entry.item.status === 'resolved' ? 'پاسخ‌داده‌شده' : entry.item.status === 'in_progress' ? 'در بررسی' : 'جدید' }}
                </span>
              </div>
              <div v-else class="list-row">
                <div>
                  <strong>سوال: {{ entry.item.question }}</strong>
                  <div class="muted small">{{ entry.item.category }} • {{ formatJalaliDate(entry.item.created_at) }}</div>
                  <div v-if="entry.item.answer" class="small" style="color: var(--primary); margin-top: 4px">
                    پاسخ: {{ entry.item.answer }}
                  </div>
                </div>
                <span class="badge" :class="entry.item.answer ? 'badge-success' : ''">
                  {{ entry.item.answer ? 'پاسخ‌داده‌شده' : 'در انتظار پاسخ' }}
                </span>
              </div>
            </template>
          </div>
          <PaginationBar
            v-model:page="sentPage"
            :total-items="combinedSent.length"
            :page-size="LIST_PAGE_SIZE"
          />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.inbox-card {
  border-color: color-mix(in srgb, var(--primary) 26%, var(--border-color));
  background: linear-gradient(135deg, color-mix(in srgb, var(--primary) 5%, var(--bg-card)), var(--bg-card));
}
.inbox-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--border-color);
}
.inbox-title-row {
  display: flex;
  align-items: center;
  gap: 11px;
}
.inbox-icon {
  width: 40px;
  height: 40px;
  border-radius: 11px;
  background: var(--primary-soft);
  color: var(--primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.inbox-title {
  margin: 0 0 2px;
  font-size: 1.08rem;
}
.inbox-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.empty-inbox {
  padding: 18px 8px;
  text-align: center;
  font-size: 0.9rem;
}
.inbox-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.inbox-item {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.inbox-item.unread {
  border-right: 4px solid var(--primary);
  background: color-mix(in srgb, var(--primary) 4%, var(--bg-card));
}
.inbox-item-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.inbox-item-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.inbox-item-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.inbox-body {
  font-size: 0.92rem;
  line-height: 1.85;
  color: var(--text-main);
  white-space: pre-line;
}
.inbox-reply {
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.88rem;
  line-height: 1.75;
}
.inbox-foot {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-top: 4px;
}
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
