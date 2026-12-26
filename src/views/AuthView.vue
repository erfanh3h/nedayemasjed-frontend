<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'

const route = useRoute()
const router = useRouter()

const mobile = ref('')
const fullName = ref('')
const otpCode = ref('')
const otpSent = ref(false)
const sandboxCode = ref('')
const loading = ref(false)

function finishAuth(token: string, user: NonNullable<typeof appStore.user>) {
  appStore.setSession(token, user)
  appStore.toast(`خوش آمدید، ${user.full_name}`, 'success')
  const redirect = String(route.query.redirect || '/profile')
  router.push(redirect)
}

async function handleRequestOtp() {
  loading.value = true
  try {
    const res = await PublicApi.requestOtp(mobile.value)
    otpSent.value = true
    sandboxCode.value = res.sandbox_code || ''
    appStore.toast('کد تایید ارسال شد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ارسال کد', 'error')
  } finally {
    loading.value = false
  }
}

async function handleVerifyOtp() {
  loading.value = true
  try {
    const res = await PublicApi.verifyOtp({
      mobile: mobile.value,
      code: otpCode.value,
      full_name: fullName.value || undefined,
    })
    finishAuth(res.access_token, res.user)
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'کد تایید نادرست است', 'error')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="container section">
    <div class="card auth-card">
      <img src="/logo.webp" alt="ندای مسجد" class="auth-logo" />
      <h2 style="margin: 8px 0 4px; text-align: center">ورود و عضویت با شماره موبایل</h2>
      <p class="muted" style="text-align: center; margin: 0 0 20px; font-size: 0.86rem">
        کافی است شماره همراه خود را وارد کنید و کد یک‌بارمصرف تایید را بنویسید
      </p>

      <form class="form-stack" @submit.prevent="otpSent ? handleVerifyOtp() : handleRequestOtp()">
        <div class="field">
          <label for="auth-mobile">شماره موبایل</label>
          <input id="auth-mobile" v-model="mobile" class="input" dir="ltr" required placeholder="09123456789" :disabled="otpSent" />
        </div>
        <template v-if="otpSent">
          <div v-if="sandboxCode" class="sandbox-hint">
            کد تایید آزمایشی (تا زمان اتصال پنل پیامک): <strong dir="ltr">{{ sandboxCode }}</strong>
          </div>
          <div class="field">
            <label for="auth-otp">کد ۴ رقمی تایید</label>
            <input id="auth-otp" v-model="otpCode" class="input" dir="ltr" required placeholder="1234" />
          </div>
          <div class="field">
            <label for="auth-fullname">نام و نام خانوادگی (اختیاری برای تکمیل پروفایل)</label>
            <input id="auth-fullname" v-model="fullName" class="input" placeholder="نام و نام خانوادگی" />
          </div>
          <button type="button" class="btn btn-ghost btn-sm" @click="otpSent = false; otpCode = ''">تغییر شماره موبایل</button>
        </template>
        <button type="submit" class="btn btn-primary" :disabled="loading">
          {{ otpSent ? 'تایید کد و ورود' : 'دریافت کد تایید' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.auth-card { max-width: 440px; margin-inline: auto; padding: 30px; }
.auth-logo { width: 72px; height: 72px; object-fit: contain; display: block; margin: 0 auto 4px; filter: drop-shadow(0 3px 8px rgba(11, 102, 94, 0.2)); }
.form-stack { display: flex; flex-direction: column; gap: 14px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.sandbox-hint { padding: 10px 12px; border-radius: 10px; background: var(--accent-soft); font-size: 0.88rem; }
.muted { color: var(--text-muted); }
</style>
