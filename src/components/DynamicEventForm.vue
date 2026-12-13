<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
// Hidden for now: import { RouterLink, useRouter } from 'vue-router'
import { CheckCircle2, Copy, CreditCard, Lock, Upload, UserCheck, UserPlus } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import PersianDatePicker from './PersianDatePicker.vue'
import { appStore } from '../stores/appStore'
import type { EventItem, EventRegistrationItem, PaymentItem } from '../types'
import { formatToman, resolveMediaUrl } from '../utils/format'
import { jalaliToGregorian, parseDateStringToJalali } from '../utils/jalali'

const props = defineProps<{
  event: EventItem
}>()

const emit = defineEmits<{
  registered: [reg: EventRegistrationItem]
}>()

// Hidden for now: const router = useRouter()
const guestName = ref('')
const guestMobile = ref('')
const note = ref('')
const answers = reactive<Record<string, unknown>>({})
const uploadingField = ref<string | null>(null)

function isDateField(field: { field_type: string; name: string; label: string }) {
  if (field.field_type === 'date' || field.field_type === 'date_range') return true
  if (field.field_type === 'text') {
    return /تاریخ|تولد|date|birth/i.test(`${field.name} ${field.label}`)
  }
  return false
}

const paymentMethod = ref<'card_transfer' | 'gateway'>('card_transfer')
const receiptFile = ref<File | null>(null)
const receiptPreview = ref('')
const trackingRef = ref('')

const submitting = ref(false)
const resultReg = ref<EventRegistrationItem | null>(null)
const resultPayment = ref<PaymentItem | null>(null)
const resultMessage = ref('')


const isDeadlinePassed = computed(() => {
  if (props.event.is_registration_expired) return true
  const raw = (props.event.registration_deadline || '').trim()
  if (!raw) return false
  const parsed = parseDateStringToJalali(raw)
  if (!parsed) return false
  const { gy, gm, gd } = jalaliToGregorian(parsed.jy, parsed.jm, parsed.jd)
  const hh = parsed.hour !== undefined ? parsed.hour : 23
  const mm = parsed.minute !== undefined ? parsed.minute : 59
  const pad = (n: number) => String(n).padStart(2, '0')
  const isoIran = `${gy}-${pad(gm)}-${pad(gd)}T${pad(hh)}:${pad(mm)}:59+03:30`
  const deadlineMs = Date.parse(isoIran)
  return Number.isFinite(deadlineMs) && Date.now() > deadlineMs
})

const cardNumber = computed(() => appStore.settings?.features?.card_number || '6037997750024359')
const formattedCard = computed(() => cardNumber.value.replace(/(\d{4})(?=\d)/g, '$1-'))
const directGatewayReady = computed(
  () =>
    Boolean(appStore.settings?.features?.enable_direct_gateway) ||
    appStore.settings?.features?.active_payment_gateway === 'sandbox',
)

function copyText(val: string, msg = 'کپی شد.') {
  navigator.clipboard.writeText(val)
  appStore.toast(msg, 'info')
}

async function handleCustomFile(fieldName: string, kind: 'image' | 'file', ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  uploadingField.value = fieldName
  try {
    const res = await PublicApi.uploadAttachment(file, kind)
    answers[fieldName] = res.url
    appStore.toast('فایل با موفقیت پیوست شد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در آپلود فایل', 'error')
    input.value = ''
  } finally {
    uploadingField.value = null
  }
}

function handleReceiptSelect(ev: Event) {
  if (receiptPreview.value) {
    URL.revokeObjectURL(receiptPreview.value)
  }
  const file = (ev.target as HTMLInputElement).files?.[0] || null
  receiptFile.value = file
  receiptPreview.value = file ? URL.createObjectURL(file) : ''
}

onBeforeUnmount(() => {
  if (receiptPreview.value) {
    URL.revokeObjectURL(receiptPreview.value)
  }
})

async function handleSubmit() {
  if (props.event.is_paid && props.event.price_toman > 0) {
    if (paymentMethod.value === 'card_transfer' && !receiptFile.value) {
      appStore.toast('لطفاً تصویر فیش واریزی را انتخاب کنید.', 'error')
      return
    }
    if (paymentMethod.value === 'gateway' && !directGatewayReady.value) {
      appStore.toast(appStore.settings?.features?.direct_gateway_note || 'درگاه مستقیم هنوز فعال نیست.', 'info')
      return
    }
  }

  submitting.value = true
  try {
    const res = await PublicApi.registerEvent(props.event.slug, {
      guest_name: appStore.user ? undefined : guestName.value,
      guest_mobile: appStore.user ? undefined : guestMobile.value,
      note: note.value,
      answers: { ...answers },
    })

    if (res.requires_payment && props.event.price_toman > 0) {
      if (paymentMethod.value === 'card_transfer' && receiptFile.value) {
        const fd = new FormData()
        fd.append('purpose', 'event')
        fd.append('target_id', res.registration.id)
        fd.append('amount_toman', String(props.event.price_toman))
        fd.append('receipt_file', receiptFile.value)
        fd.append('tracking_ref', trackingRef.value)
        if (!appStore.user) {
          fd.append('guest_name', guestName.value)
          fd.append('guest_mobile', guestMobile.value)
        }
        const cardRes = await PublicApi.submitCardTransfer(fd)
        resultReg.value = res.registration
        resultPayment.value = cardRes.payment
        resultMessage.value = cardRes.message
        appStore.toast(cardRes.message, cardRes.auto_approved ? 'success' : 'info')
        emit('registered', res.registration)
        return
      }

      const pay = await PublicApi.initiatePayment({
        purpose: 'event',
        target_id: res.registration.id,
        amount_toman: props.event.price_toman,
        description: `ثبت‌نام در ${props.event.title}`,
        guest_name: appStore.user ? undefined : guestName.value,
        guest_mobile: appStore.user ? undefined : guestMobile.value,
        callback_url: `${window.location.origin}/payment/callback`,
      })
      window.location.href = pay.payment_url
      return
    }

    resultReg.value = res.registration
    appStore.toast('ثبت‌نام شما با موفقیت انجام شد.', 'success')
    emit('registered', res.registration)
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت‌نام', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="card sticky-card">
    <h3 class="form-title">{{ event.action_label || 'ثبت‌نام در رویداد' }}</h3>

    <div v-if="event.registration_deadline && !isDeadlinePassed" class="deadline-pill">
      <span>مهلت ثبت‌نام:</span>
      <strong class="tabular">{{ event.registration_deadline }}</strong>
    </div>

    <div v-if="isDeadlinePassed || event.status === 'closed'" class="closed-box">
      <strong>{{ isDeadlinePassed ? 'مهلت ثبت‌نام این رویداد به پایان رسیده است' : 'ثبت‌نام این رویداد بسته شده است' }}</strong>
      <p v-if="event.registration_deadline" class="muted small" style="margin: 6px 0 0">
        آخرین مهلت ثبت‌نام: {{ event.registration_deadline }}
      </p>
    </div>

    <div v-else-if="resultReg" class="success-box">
      <CheckCircle2 :size="28" />
      <div style="flex: 1">
        <strong>{{ resultMessage || 'ثبت‌نام شما با موفقیت ثبت شد' }}</strong>
        <div class="code-row">
          <span>کد پیگیری:</span>
          <span class="code-pill">{{ resultPayment?.tracking_code || resultReg.tracking_code }}</span>
          <button
            type="button"
            class="btn btn-outline btn-sm"
            @click="copyText(resultPayment?.tracking_code || resultReg.tracking_code, 'کد پیگیری کپی شد.')"
          >
            <Copy :size="13" /> کپی
          </button>
        </div>
        <p class="muted">
          وضعیت:
          <strong>{{ resultPayment ? (resultPayment.status === 'paid' ? 'تاییدشده' : 'در انتظار بررسی فیش') : 'تاییدشده' }}</strong>
        </p>
      </div>
    </div>

    <div v-else-if="event.status !== 'published'" class="warn-box">
      ثبت‌نام این رویداد در حال حاضر بسته است.
    </div>

    <div v-else-if="event.requires_auth && !appStore.user" class="auth-gate">
      <div class="gate-icon"><Lock :size="24" /></div>
      <strong>ویژه کاربران عضو</strong>
      <p class="muted">برای ثبت‌نام در این رویداد ابتدا با شماره موبایل خود وارد شوید.</p>
      <!-- Hidden for now:
      <button class="btn btn-primary" @click="router.push(`/auth?redirect=/events/${event.slug}`)">
        ورود / عضویت سریع با موبایل
      </button>
      -->
    </div>

    <form v-else class="reg-form" @submit.prevent="handleSubmit">
      <div v-if="appStore.user" class="logged-banner">
        <UserCheck :size="18" />
        <span>در حال ثبت به نام: <strong>{{ appStore.user.full_name }}</strong> ({{ appStore.user.mobile }})</span>
      </div>

      <template v-else>
        <div class="guest-notice">
          <div style="display: flex; align-items: center; gap: 6px; font-weight: 700; margin-bottom: 4px">
            <UserPlus :size="16" /> ثبت‌نام سریع مهمان (بدون نیاز به حساب)
          </div>
          <span>فقط نام و شماره موبایل خود را وارد کنید.</span>
          <!-- Hidden for now:
          <span>فقط نام و شماره موبایل خود را وارد کنید، یا </span>
          <RouterLink :to="`/auth?redirect=/events/${event.slug}`" class="inline-link">وارد حساب شوید</RouterLink>.
          -->
        </div>
        <div class="field-group">
          <label for="ev-guest-name">نام و نام خانوادگی *</label>
          <input id="ev-guest-name" v-model="guestName" class="input" required placeholder="مثلاً علی رضایی" />
        </div>
        <div class="field-group">
          <label for="ev-guest-mobile">شماره موبایل *</label>
          <input id="ev-guest-mobile" v-model="guestMobile" class="input" dir="ltr" required placeholder="09123456789" />
        </div>
      </template>

      <div v-for="field in event.custom_fields" :key="field.name" class="field-group">
        <label :for="`ev-fld-${field.name}`">{{ field.label }} <span v-if="field.required">*</span></label>
        <select
          v-if="field.field_type === 'select'"
          :id="`ev-fld-${field.name}`"
          v-model="answers[field.name]"
          class="select"
          :required="field.required"
        >
          <option value="" disabled>انتخاب کنید...</option>
          <option v-for="opt in field.options" :key="opt" :value="opt">{{ opt }}</option>
        </select>
        <textarea
          v-else-if="field.field_type === 'textarea'"
          :id="`ev-fld-${field.name}`"
          v-model="answers[field.name] as string"
          class="textarea"
          rows="3"
          :required="field.required"
          :placeholder="field.placeholder"
        />
        <label v-else-if="field.field_type === 'checkbox'" class="check-row">
          <input :id="`ev-fld-${field.name}`" v-model="answers[field.name]" type="checkbox" :required="field.required" />
          <span>{{ field.placeholder || 'تایید می‌کنم' }}</span>
        </label>

        <!-- New: Image or Document upload field -->
        <div v-else-if="field.field_type === 'image' || field.field_type === 'file'" class="upload-box">
          <input
            :id="`ev-fld-${field.name}`"
            type="file"
            :accept="field.field_type === 'image' ? 'image/*' : 'image/*,.pdf'"
            :required="field.required && !answers[field.name]"
            @change="handleCustomFile(field.name, field.field_type, $event)"
          />
          <div v-if="uploadingField === field.name" class="muted">در حال آپلود...</div>
          <div v-else-if="answers[field.name]" class="uploaded-preview">
            <img
              v-if="field.field_type === 'image'"
              :src="resolveMediaUrl(String(answers[field.name]))"
              alt="پیوست"
              class="mini-thumb"
            />
            <span class="badge badge-success">فایل پیوست شد</span>
          </div>
        </div>

        <PersianDatePicker
          v-else-if="isDateField(field)"
          :model-value="String(answers[field.name] ?? '')"
          @update:model-value="answers[field.name] = $event"
          :range="field.field_type === 'date_range'"
          :allow-range="field.field_type !== 'date_range'"
          :required="field.required"
          :placeholder="field.placeholder || (field.field_type === 'date_range' ? 'انتخاب بازه تاریخ شمسی...' : 'انتخاب تاریخ شمسی...')"
        />
        <input
          v-else
          :id="`ev-fld-${field.name}`"
          v-model="answers[field.name]"
          class="input"
          :type="field.field_type === 'number' ? 'number' : 'text'"
          :required="field.required"
          :placeholder="field.placeholder"
        />
      </div>

      <div class="field-group">
        <label for="ev-note">توضیحات (اختیاری)</label>
        <textarea id="ev-note" v-model="note" class="textarea" rows="2" placeholder="اگر نکته‌ای دارید بنویسید..." />
      </div>

      <!-- Paid event: 2 payment methods -->
      <div v-if="event.is_paid && event.price_toman > 0" class="pay-section">
        <div class="price-box">
          <span>شهریه رویداد:</span>
          <strong>{{ formatToman(event.price_toman) }}</strong>
        </div>

        <div class="method-tabs">
          <button
            type="button"
            class="pill-btn"
            :class="{ active: paymentMethod === 'card_transfer' }"
            @click="paymentMethod = 'card_transfer'"
          >
            <CreditCard :size="14" /> کارت به کارت
          </button>
          <button
            type="button"
            class="pill-btn"
            :class="{ active: paymentMethod === 'gateway' }"
            :disabled="!directGatewayReady"
            :title="directGatewayReady ? 'پرداخت آنلاین از طریق درگاه بانکی' : 'درگاه پرداخت مستقیم در حال حاضر غیرفعال است'"
            @click="directGatewayReady && (paymentMethod = 'gateway')"
          >
            {{ directGatewayReady ? 'درگاه مستقیم' : 'درگاه مستقیم (غیرفعال)' }}
          </button>
        </div>

        <div v-if="paymentMethod === 'card_transfer'" class="card-box">
          <div class="card-num-row">
            <span dir="ltr" class="card-digits">{{ formattedCard }}</span>
            <button type="button" class="btn btn-outline btn-sm" @click="copyText(cardNumber, 'شماره کارت کپی شد.')">
              <Copy :size="13" /> کپی
            </button>
          </div>
          <div class="muted" style="font-size: 0.8rem">به نام: {{ appStore.settings?.features?.card_holder_name || 'مسجد امام سجاد علیه السلام' }}</div>
          <label class="receipt-label">
            <Upload :size="15" />
            <span>آپلود تصویر فیش واریزی *</span>
            <input type="file" accept="image/*" required @change="handleReceiptSelect" />
          </label>
          <img v-if="receiptPreview" :src="receiptPreview" alt="پیش‌نمایش فیش" class="receipt-preview" />
          <input v-model="trackingRef" class="input" dir="ltr" aria-label="شماره پیگیری یا ۴ رقم آخر کارت" placeholder="شماره پیگیری / ۴ رقم آخر (اختیاری)" />
        </div>

        <div v-else class="warn-box" style="font-size: 0.85rem">
          {{
            directGatewayReady
              ? 'پس از ثبت فرم، به صفحه درگاه پرداخت هدایت می‌شوید.'
              : appStore.settings?.features?.direct_gateway_note || 'درگاه پرداخت مستقیم بانکی هنوز متصل نشده است. لطفاً از روش کارت به کارت استفاده کنید.'
          }}
        </div>
      </div>

      <button type="submit" class="btn btn-primary" :disabled="submitting || Boolean(uploadingField) || (event.is_paid && event.price_toman > 0 && paymentMethod === 'gateway' && !directGatewayReady)">
        {{ submitting ? 'در حال ثبت...' : event.action_label || 'تایید و ثبت' }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.sticky-card { position: sticky; top: 105px; }
.form-title { margin: 0 0 16px; font-size: 1.15rem; }
.reg-form { display: flex; flex-direction: column; gap: 14px; }
.field-group { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.logged-banner {
  display: flex; align-items: center; gap: 8px; padding: 10px 12px;
  border-radius: 10px; background: var(--primary-soft); color: var(--primary); font-size: 0.88rem;
}
.guest-notice { padding: 11px 13px; border-radius: 11px; background: var(--accent-soft); font-size: 0.84rem; }
.inline-link { color: var(--primary); font-weight: 700; text-decoration: underline; }
.auth-gate {
  display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10px;
  padding: 26px 16px; border-radius: 14px; background: var(--bg-subtle);
}
.gate-icon {
  width: 48px; height: 48px; border-radius: 14px; background: var(--accent-soft);
  color: #946506; display: grid; place-items: center;
}
.success-box {
  display: flex; gap: 12px; align-items: flex-start; padding: 16px; border-radius: 12px;
  background: var(--success-soft); color: var(--success);
}
.code-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-block: 8px; }
.code-pill {
  font-family: monospace; font-weight: 800; background: var(--bg-card); color: var(--text-main);
  padding: 3px 9px; border-radius: 7px; direction: ltr; display: inline-block;
}
.muted { font-size: 0.84rem; margin: 0; color: var(--text-muted); }
.pay-section { display: flex; flex-direction: column; gap: 10px; }
.price-box {
  display: flex; justify-content: space-between; align-items: center; padding: 12px;
  border-radius: 10px; background: var(--bg-subtle);
}
.method-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.card-box {
  padding: 12px; border-radius: 12px; background: var(--bg-subtle);
  display: flex; flex-direction: column; gap: 10px;
}
.card-num-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.card-digits { font-family: monospace; font-weight: 800; font-size: 1rem; letter-spacing: 0.5px; }
.receipt-label {
  display: flex; flex-direction: column; gap: 6px; padding: 10px; border-radius: 10px;
  border: 1px dashed var(--border-strong); background: var(--bg-card); cursor: pointer; font-size: 0.84rem;
}
.receipt-preview { width: 100%; max-height: 150px; object-fit: contain; border-radius: 8px; }
.upload-box {
  padding: 10px; border-radius: 10px; border: 1px dashed var(--border-strong);
  background: var(--bg-page); display: flex; flex-direction: column; gap: 8px;
}
.uploaded-preview { display: flex; align-items: center; gap: 8px; }
.mini-thumb { width: 48px; height: 48px; object-fit: cover; border-radius: 8px; }
.check-row { display: flex; align-items: center; gap: 8px; font-weight: 500; }
.warn-box { padding: 12px; border-radius: 10px; background: var(--bg-subtle); color: var(--text-muted); }
.deadline-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--primary-soft);
  border: 1px solid rgba(15, 118, 110, 0.2);
  color: var(--primary);
  font-size: 0.86rem;
  margin-bottom: 14px;
}
.closed-box {
  padding: 20px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  text-align: center;
  color: var(--text-main);
}
</style>
