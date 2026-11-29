<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { PaymentItem } from '../types'
import { formatToman } from '../utils/format'

const route = useRoute()
const authority = String(route.query.authority || route.query.Authority || '')
const mode = String(route.query.mode || '')
const statusQuery = String(route.query.Status || '')

const loading = ref(true)
const payment = ref<PaymentItem | null>(null)
const errorMsg = ref('')

onMounted(async () => {
  if (!authority) {
    errorMsg.value = 'شناسه تراکنش یافت نشد.'
    loading.value = false
    return
  }
  try {
    if (mode === 'sandbox' && !statusQuery) {
      const res = await PublicApi.getSandboxPayment(authority)
      payment.value = res.payment
    } else {
      const ok = statusQuery.toUpperCase() === 'OK' || statusQuery === ''
      const res = await PublicApi.verifyPayment(authority, ok ? 'OK' : 'NOK')
      payment.value = res.payment
    }
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'خطا در بررسی تراکنش'
  } finally {
    loading.value = false
  }
})

async function confirmSandbox(outcome: 'OK' | 'NOK') {
  loading.value = true
  try {
    const res = await PublicApi.verifyPayment(authority, outcome)
    payment.value = res.payment
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'خطا در تایید پرداخت'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="container section">
    <div class="card pay-card">
      <div v-if="loading">در حال بررسی تراکنش...</div>
      <div v-else-if="errorMsg" class="state-box error">
        <XCircle :size="36" />
        <p>{{ errorMsg }}</p>
        <RouterLink to="/" class="btn btn-outline">بازگشت به صفحه اصلی</RouterLink>
      </div>

      <div v-else-if="payment && payment.status === 'pending'" class="state-box">
        <ShieldAlert :size="40" color="var(--accent)" />
        <h2>درگاه پرداخت آزمایشی (Sandbox)</h2>
        <p>موضوع: <strong>{{ payment.target_title }}</strong></p>
        <p>مبلغ: <strong>{{ formatToman(payment.amount_toman) }}</strong></p>
        <p>پرداخت‌کننده: {{ payment.full_name }} ({{ payment.mobile }})</p>
        <div class="btn-row">
          <button class="btn btn-primary" @click="confirmSandbox('OK')">تایید و پرداخت موفق</button>
          <button class="btn btn-outline" @click="confirmSandbox('NOK')">انصراف / پرداخت ناموفق</button>
        </div>
      </div>

      <div v-else-if="payment && payment.status === 'paid'" class="state-box">
        <CheckCircle2 :size="44" color="#059669" />
        <h2>پرداخت با موفقیت انجام شد</h2>
        <p>موضوع: <strong>{{ payment.target_title }}</strong></p>
        <p>مبلغ: <strong>{{ formatToman(payment.amount_toman) }}</strong></p>
        <p>کد پیگیری: <strong dir="ltr">{{ payment.tracking_code }}</strong></p>
        <p>شماره ارجاع بانکی: <strong dir="ltr">{{ payment.ref_id }}</strong></p>
        <RouterLink to="/" class="btn btn-primary">بازگشت به صفحه اصلی</RouterLink>
      </div>

      <div v-else class="state-box">
        <XCircle :size="44" color="#dc2626" />
        <h2>پرداخت ناموفق یا لغو شد</h2>
        <p v-if="payment">کد پیگیری: <span dir="ltr">{{ payment.tracking_code }}</span></p>
        <RouterLink to="/donations" class="btn btn-outline">تلاش مجدد</RouterLink>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pay-card { max-width: 520px; margin-inline: auto; padding: 32px; text-align: center; }
.state-box { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.btn-row { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 10px; }
</style>
