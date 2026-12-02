<script setup lang="ts">
import { ref } from 'vue'
import { CheckCircle2, UserCheck, X } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import { useDialogA11y } from '../utils/useDialogA11y'

const props = defineProps<{
  kind: 'youth' | 'basij'
  programId: string
  programTitle: string
}>()

const emit = defineEmits<{
  close: []
}>()

const guestName = ref('')
const guestMobile = ref('')
const note = ref('')
const optIn = ref(true)
const submitting = ref(false)
const trackingCode = ref('')
const modalRef = ref<HTMLElement | null>(null)
const isOpen = ref(true)

useDialogA11y(isOpen, modalRef, () => emit('close'))

async function submit() {
  submitting.value = true
  try {
    const res = await PublicApi.enrollProgram(props.kind, props.programId, {
      guest_name: appStore.user ? undefined : guestName.value,
      guest_mobile: appStore.user ? undefined : guestMobile.value,
      note: note.value,
      opt_in_membership: optIn.value,
    })
    trackingCode.value = res.enrollment.tracking_code
    if (appStore.user && optIn.value) {
      if (props.kind === 'youth') appStore.user.is_youth_member = true
      else appStore.user.is_basij_member = true
    }
    appStore.toast('اعلام آمادگی شما با موفقیت ثبت شد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div ref="modalRef" class="card modal-card" role="dialog" aria-modal="true" :aria-label="programTitle" tabindex="-1">
      <div class="modal-head">
        <h3 style="margin: 0; font-size: 1.05rem">{{ programTitle }}</h3>
        <button type="button" class="close-btn" aria-label="بستن" @click="emit('close')"><X :size="18" aria-hidden="true" /></button>
      </div>

      <div v-if="trackingCode" class="success-box">
        <CheckCircle2 :size="30" color="var(--success)" />
        <strong>ثبت‌نام / اعلام آمادگی شما ثبت شد</strong>
        <p class="muted">کد پیگیری: <strong dir="ltr">{{ trackingCode }}</strong></p>
        <button class="btn btn-primary btn-sm" @click="emit('close')">بستن</button>
      </div>

      <form v-else class="form-stack" @submit.prevent="submit">
        <div v-if="appStore.user" class="logged-pill">
          <UserCheck :size="17" />
          <span>ثبت به نام: <strong>{{ appStore.user.full_name }}</strong></span>
        </div>
        <template v-else>
          <div class="field">
            <label for="enroll-guest-name">نام و نام خانوادگی *</label>
            <input id="enroll-guest-name" v-model="guestName" class="input" required placeholder="نام کامل" />
          </div>
          <div class="field">
            <label for="enroll-guest-mobile">شماره موبایل *</label>
            <input id="enroll-guest-mobile" v-model="guestMobile" class="input" dir="ltr" required placeholder="09123456789" />
          </div>
        </template>

        <div class="field">
          <label for="enroll-note">یادداشت یا حوزه علاقه‌مندی (اختیاری)</label>
          <input id="enroll-note" v-model="note" class="input" placeholder="توضیح کوتاه..." />
        </div>

        <label v-if="appStore.user" class="check-row">
          <input v-model="optIn" type="checkbox" />
          <span>عضویت اختیاری من در بخش {{ kind === 'youth' ? 'نوجوانان' : 'بسیج مسجد' }} نیز ثبت شود</span>
        </label>

        <button type="submit" class="btn btn-primary" :disabled="submitting">
          {{ submitting ? 'در حال ثبت...' : 'تایید و ثبت' }}
        </button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed; inset: 0; z-index: 2100; background: rgba(0, 0, 0, 0.55);
  display: grid; place-items: center; padding: 16px;
}
.modal-card { width: min(440px, 100%); }
.modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; gap: 10px; }
.close-btn { background: transparent; border: none; color: var(--text-muted); cursor: pointer; }
.form-stack { display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 0.88rem; font-weight: 600; }
.logged-pill {
  display: flex; align-items: center; gap: 8px; padding: 10px; border-radius: 10px;
  background: var(--primary-soft); color: var(--primary); font-size: 0.88rem;
}
.check-row { display: flex; align-items: center; gap: 8px; font-size: 0.84rem; }
.success-box { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 8px; padding: 12px; }
.muted { color: var(--text-muted); margin: 0; }
</style>
