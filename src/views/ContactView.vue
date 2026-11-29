<script setup lang="ts">
import { ref } from 'vue'
import { Search, Send } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'

const type = ref<'contact' | 'prayer' | 'volunteer' | 'suggestion'>('contact')
const subject = ref('')
const message = ref('')
const guestName = ref('')
const guestMobile = ref('')
const submitting = ref(false)
const createdCode = ref('')

const trackInput = ref('')
const trackLoading = ref(false)
const trackResult = ref<Record<string, unknown> | null>(null)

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
    <div class="grid grid-2">
      <div class="card">
        <h2 style="margin-top: 0">ارسال پیام، التماس دعا یا درخواست همکاری</h2>
        <p class="muted">کاربران عضو و مهمان (با نام و موبایل) می‌توانند درخواست خود را ثبت کنند.</p>

        <div v-if="createdCode" class="success-pill">
          پیام شما ثبت شد. کد پیگیری: <strong dir="ltr">{{ createdCode }}</strong>
        </div>

        <form class="form-stack" @submit.prevent="submitForm">
          <div class="field">
            <label>نوع درخواست</label>
            <select v-model="type" class="select">
              <option value="contact">تماس با مدیریت مسجد</option>
              <option value="prayer">التماس دعا و نذر معنوی</option>
              <option value="volunteer">اعلام آمادگی همکاری و خادمی</option>
              <option value="suggestion">پیشنهاد و انتقاد</option>
            </select>
          </div>

          <template v-if="!appStore.user">
            <div class="field">
              <label>نام و نام خانوادگی (مهمان) *</label>
              <input v-model="guestName" class="input" required placeholder="نام شما" />
            </div>
            <div class="field">
              <label>شماره موبایل (مهمان) *</label>
              <input v-model="guestMobile" class="input" dir="ltr" required placeholder="09123456789" />
            </div>
          </template>

          <div class="field">
            <label>موضوع *</label>
            <input v-model="subject" class="input" required placeholder="موضوع پیام" />
          </div>

          <div class="field">
            <label>متن پیام *</label>
            <textarea v-model="message" class="textarea" rows="4" required placeholder="متن کامل..." />
          </div>

          <button type="submit" class="btn btn-primary" :disabled="submitting">
            <Send :size="16" />
            {{ submitting ? 'در حال ارسال...' : 'ارسال درخواست' }}
          </button>
        </form>
      </div>

      <div class="card">
        <h2 style="margin-top: 0">استعلام وضعیت کد پیگیری</h2>
        <p class="muted">کد پیگیری ثبت‌نام رویداد (NDY-EV-...) یا پرداخت نذورات (NDY-PAY-...) را وارد کنید.</p>

        <div class="track-row">
          <input v-model="trackInput" class="input" dir="ltr" placeholder="NDY-PAY-XXXXXXXX" @keyup.enter="lookupTracking" />
          <button class="btn btn-primary" :disabled="trackLoading" @click="lookupTracking">
            <Search :size="16" /> استعلام
          </button>
        </div>

        <div v-if="trackResult" class="result-box">
          <div><strong>نوع:</strong> {{ trackResult.kind === 'payment' ? 'تراکنش پرداخت' : 'ثبت‌نام رویداد' }}</div>
          <div><strong>عنوان:</strong> {{ trackResult.title }}</div>
          <div><strong>نام:</strong> {{ trackResult.full_name }} ({{ trackResult.actor_type === 'user' ? 'عضو' : 'مهمان' }})</div>
          <div><strong>وضعیت:</strong> <span class="badge">{{ trackResult.status }}</span></div>
          <div v-if="trackResult.ref_id"><strong>کد ارجاع:</strong> <span dir="ltr">{{ trackResult.ref_id }}</span></div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.form-stack { display: flex; flex-direction: column; gap: 12px; margin-top: 14px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; font-weight: 600; }
.muted { color: var(--text-muted); font-size: 0.9rem; }
.success-pill { padding: 12px; border-radius: 10px; background: rgba(16, 185, 129, 0.14); color: #047857; margin-bottom: 12px; }
.track-row { display: flex; gap: 10px; margin-top: 14px; }
.result-box {
  margin-top: 18px; padding: 16px; border-radius: 12px; background: var(--bg-subtle);
  display: flex; flex-direction: column; gap: 8px;
}
</style>
