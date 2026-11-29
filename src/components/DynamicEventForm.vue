<script setup lang="ts">
import { reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { CheckCircle2, Lock, UserCheck } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { EventItem, EventRegistrationItem } from '../types'
import { formatToman } from '../utils/format'

const props = defineProps<{
  event: EventItem
}>()

const emit = defineEmits<{
  registered: [reg: EventRegistrationItem]
}>()

const router = useRouter()
const guestName = ref('')
const guestMobile = ref('')
const note = ref('')
const answers = reactive<Record<string, unknown>>({})
const submitting = ref(false)
const resultReg = ref<EventRegistrationItem | null>(null)

async function handleSubmit() {
  submitting.value = true
  try {
    const res = await PublicApi.registerEvent(props.event.slug, {
      guest_name: appStore.user ? undefined : guestName.value,
      guest_mobile: appStore.user ? undefined : guestMobile.value,
      note: note.value,
      answers: { ...answers },
    })

    if (res.requires_payment && props.event.price_toman > 0) {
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
  <div class="card">
    <h3 class="form-title">{{ event.action_label || 'ثبت‌نام در رویداد' }}</h3>

    <div v-if="resultReg" class="success-box">
      <CheckCircle2 :size="28" />
      <div>
        <strong>ثبت‌نام شما ثبت شد</strong>
        <p>کد پیگیری: <span class="code-pill">{{ resultReg.tracking_code }}</span></p>
        <p class="muted">این کد را جهت پیگیری نزد خود نگه دارید.</p>
      </div>
    </div>

    <div v-else-if="event.status !== 'published'" class="warn-box">
      ثبت‌نام این رویداد در حال حاضر بسته است.
    </div>

    <div v-else-if="event.requires_auth && !appStore.user" class="auth-gate">
      <Lock :size="24" />
      <p>این رویداد ویژه کاربران عضو است. برای انجام این عملیات لطفاً وارد حساب خود شوید.</p>
      <button class="btn btn-primary" @click="router.push(`/auth?redirect=/events/${event.slug}`)">
        ورود / ثبت‌نام سریع با موبایل
      </button>
    </div>

    <form v-else class="reg-form" @submit.prevent="handleSubmit">
      <div v-if="appStore.user" class="logged-banner">
        <UserCheck :size="18" />
        <span>در حال ثبت به نام: <strong>{{ appStore.user.full_name }}</strong> ({{ appStore.user.mobile }})</span>
      </div>

      <template v-else>
        <div class="guest-notice">
          می‌توانید بدون ساخت حساب کاربری (به عنوان مهمان) با وارد کردن نام و شماره موبایل ثبت‌نام کنید، یا
          <RouterLink :to="`/auth?redirect=/events/${event.slug}`" class="inline-link">وارد شوید</RouterLink>.
        </div>
        <div class="field-group">
          <label>نام و نام خانوادگی (الزامی) *</label>
          <input v-model="guestName" class="input" required placeholder="مثلاً علی رضایی" />
        </div>
        <div class="field-group">
          <label>شماره موبایل (الزامی) *</label>
          <input v-model="guestMobile" class="input" dir="ltr" required placeholder="09123456789" />
        </div>
      </template>

      <div v-for="field in event.custom_fields" :key="field.name" class="field-group">
        <label>{{ field.label }} <span v-if="field.required">*</span></label>
        <select
          v-if="field.field_type === 'select'"
          v-model="answers[field.name]"
          class="select"
          :required="field.required"
        >
          <option value="" disabled>انتخاب کنید...</option>
          <option v-for="opt in field.options" :key="opt" :value="opt">{{ opt }}</option>
        </select>
        <textarea
          v-else-if="field.field_type === 'textarea'"
          v-model="answers[field.name] as string"
          class="textarea"
          rows="3"
          :required="field.required"
          :placeholder="field.placeholder"
        />
        <label v-else-if="field.field_type === 'checkbox'" class="check-row">
          <input v-model="answers[field.name]" type="checkbox" :required="field.required" />
          <span>{{ field.placeholder || 'تایید می‌کنم' }}</span>
        </label>
        <input
          v-else
          v-model="answers[field.name]"
          class="input"
          :type="field.field_type === 'number' ? 'number' : 'text'"
          :required="field.required"
          :placeholder="field.placeholder"
        />
      </div>

      <div class="field-group">
        <label>توضیحات یا یادداشت اختیاری</label>
        <textarea v-model="note" class="textarea" rows="2" placeholder="توضیحات تکمیلی..." />
      </div>

      <div v-if="event.is_paid && event.price_toman > 0" class="price-box">
        <span>مبلغ قابل پرداخت:</span>
        <strong>{{ formatToman(event.price_toman) }}</strong>
      </div>

      <button type="submit" class="btn btn-primary" :disabled="submitting">
        {{ submitting ? 'در حال ثبت...' : event.action_label || 'تایید و ثبت' }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.form-title { margin: 0 0 16px; font-size: 1.15rem; }
.reg-form { display: flex; flex-direction: column; gap: 14px; }
.field-group { display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; font-weight: 600; }
.logged-banner {
  display: flex; align-items: center; gap: 8px; padding: 10px 12px;
  border-radius: 10px; background: var(--primary-soft); color: var(--primary); font-size: 0.9rem;
}
.guest-notice {
  padding: 10px 12px; border-radius: 10px; background: var(--accent-soft); font-size: 0.86rem;
}
.inline-link { color: var(--primary); font-weight: 700; text-decoration: underline; }
.auth-gate {
  display: flex; flex-direction: column; align-items: center; text-align: center; gap: 12px;
  padding: 24px 16px; border-radius: 12px; background: var(--bg-subtle);
}
.success-box {
  display: flex; gap: 12px; align-items: flex-start; padding: 16px; border-radius: 12px;
  background: rgba(16, 185, 129, 0.12); color: #047857;
}
.code-pill {
  font-family: monospace; font-weight: 800; background: var(--bg-card);
  padding: 2px 8px; border-radius: 6px; direction: ltr; display: inline-block;
}
.muted { font-size: 0.85rem; margin: 4px 0 0; opacity: 0.85; }
.price-box {
  display: flex; justify-content: space-between; align-items: center; padding: 12px;
  border-radius: 10px; background: var(--bg-subtle);
}
.check-row { display: flex; align-items: center; gap: 8px; font-weight: 500; }
.warn-box { padding: 14px; border-radius: 10px; background: var(--bg-subtle); color: var(--text-muted); }
</style>
