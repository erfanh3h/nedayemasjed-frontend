<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'

const route = useRoute()
const router = useRouter()

const mode = ref<'password' | 'otp' | 'register'>('otp')
const mobile = ref('')
const password = ref('')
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

async function handlePasswordLogin() {
  loading.value = true
  try {
    const res = await PublicApi.login({ mobile: mobile.value, password: password.value })
    finishAuth(res.access_token, res.user)
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ورود', 'error')
  } finally {
    loading.value = false
  }
}

async function handleRegister() {
  loading.value = true
  try {
    const res = await PublicApi.register({
      full_name: fullName.value,
      mobile: mobile.value,
      password: password.value,
    })
    finishAuth(res.access_token, res.user)
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت‌نام', 'error')
  } finally {
    loading.value = false
  }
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
      <img src="/logo.jpg" alt="ندای مسجد" class="auth-logo" />
      <h2 style="margin: 8px 0 4px; text-align: center">حساب کاربری ندای مسجد</h2>
      <p class="muted" style="text-align: center; margin: 0 0 18px; font-size: 0.86rem">
        برای شرکت در رویدادهای ویژه اعضا و مشاهده سوابق نذورات وارد شوید
      </p>

      <div class="tabs">
        <button class="tab-btn" :class="{ active: mode === 'otp' }" @click="mode = 'otp'">کد یک‌بارمصرف</button>
        <button class="tab-btn" :class="{ active: mode === 'password' }" @click="mode = 'password'">ورود با رمز</button>
        <button class="tab-btn" :class="{ active: mode === 'register' }" @click="mode = 'register'">ثبت‌نام</button>
      </div>

      <form v-if="mode === 'otp'" class="form-stack" @submit.prevent="otpSent ? handleVerifyOtp() : handleRequestOtp()">
        <div class="field">
          <label>شماره موبایل</label>
          <input v-model="mobile" class="input" dir="ltr" required placeholder="09123456789" :disabled="otpSent" />
        </div>
        <template v-if="otpSent">
          <div v-if="sandboxCode" class="sandbox-hint">
            کد تایید آزمایشی (تا زمان اتصال پنل پیامک): <strong dir="ltr">{{ sandboxCode }}</strong>
          </div>
          <div class="field">
            <label>کد ۴ رقمی تایید</label>
            <input v-model="otpCode" class="input" dir="ltr" required placeholder="1234" />
          </div>
          <div class="field">
            <label>نام و نام خانوادگی (اگر اولین بار است وارد می‌شوید)</label>
            <input v-model="fullName" class="input" placeholder="اختیاری" />
          </div>
          <button type="button" class="btn btn-ghost btn-sm" @click="otpSent = false; otpCode = ''">تغییر شماره موبایل</button>
        </template>
        <button type="submit" class="btn btn-primary" :disabled="loading">
          {{ otpSent ? 'تایید کد و ورود' : 'دریافت کد تایید' }}
        </button>
      </form>

      <form v-else-if="mode === 'password'" class="form-stack" @submit.prevent="handlePasswordLogin">
        <div class="field">
          <label>شماره موبایل</label>
          <input v-model="mobile" class="input" dir="ltr" required placeholder="09123456789" />
        </div>
        <div class="field">
          <label>رمز عبور</label>
          <input v-model="password" type="password" class="input" required />
        </div>
        <button type="submit" class="btn btn-primary" :disabled="loading">ورود به حساب</button>
      </form>

      <form v-else class="form-stack" @submit.prevent="handleRegister">
        <div class="field">
          <label>نام و نام خانوادگی</label>
          <input v-model="fullName" class="input" required placeholder="نام کامل" />
        </div>
        <div class="field">
          <label>شماره موبایل</label>
          <input v-model="mobile" class="input" dir="ltr" required placeholder="09123456789" />
        </div>
        <div class="field">
          <label>رمز عبور (حداقل ۶ کاراکتر)</label>
          <input v-model="password" type="password" minlength="6" class="input" required />
        </div>
        <button type="submit" class="btn btn-primary" :disabled="loading">ایجاد حساب کاربری</button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.auth-card { max-width: 460px; margin-inline: auto; padding: 30px; }
.auth-logo { width: 58px; height: 58px; border-radius: 15px; display: block; margin: 0 auto; }
.tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 18px; background: var(--bg-subtle); padding: 4px; border-radius: 12px; }
.tab-btn {
  border: none; background: transparent; color: var(--text-muted); padding: 9px; border-radius: 9px;
  font-size: 0.83rem; font-weight: 600; cursor: pointer;
}
.tab-btn.active { background: var(--bg-card); color: var(--primary); box-shadow: var(--shadow-sm); }
.form-stack { display: flex; flex-direction: column; gap: 14px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.sandbox-hint { padding: 10px 12px; border-radius: 10px; background: var(--accent-soft); font-size: 0.88rem; }
.muted { color: var(--text-muted); }
</style>
