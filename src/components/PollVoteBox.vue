<script setup lang="ts">
import { computed, ref } from 'vue'
// Hidden for now: import { useRouter } from 'vue-router'
import { BarChart3, CheckCircle2, Lock, Vote } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { EventItem } from '../types'
import { formatNumberFa } from '../utils/format'
import { jalaliToGregorian, parseDateStringToJalali } from '../utils/jalali'

const props = defineProps<{
  event: EventItem
}>()

const emit = defineEmits<{
  voted: [updatedEvent: EventItem]
}>()

// Hidden for now: const router = useRouter()
const selectedIds = ref<string[]>([])
const submitting = ref(false)

function getOrCreateVoterToken(): string {
  const key = 'ndy_poll_voter_id'
  let token = localStorage.getItem(key)
  if (!token) {
    token = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `v_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`
    localStorage.setItem(key, token)
  }
  return token
}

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

const hasVoted = computed(() => (props.event.user_voted_option_ids?.length || 0) > 0)
const isClosed = computed(() => props.event.status !== 'published' || isDeadlinePassed.value)
const showResults = computed(() => {
  if (props.event.poll_show_results === false) return false
  return hasVoted.value || isClosed.value
})

const resultMap = computed(() => {
  const map = new Map<string, { votes_count: number | null; percentage: number | null }>()
  for (const r of props.event.poll_results || []) {
    map.set(r.id, { votes_count: r.votes_count, percentage: r.percentage })
  }
  return map
})

function toggleOption(optId: string) {
  if (hasVoted.value || isClosed.value) return
  if (props.event.poll_allow_multiple) {
    if (selectedIds.value.includes(optId)) {
      selectedIds.value = selectedIds.value.filter((id) => id !== optId)
    } else {
      selectedIds.value = [...selectedIds.value, optId]
    }
  } else {
    selectedIds.value = [optId]
  }
}

async function submitVote() {
  if (!selectedIds.value.length) {
    appStore.toast('لطفاً حداقل یک گزینه را انتخاب کنید.', 'error')
    return
  }
  submitting.value = true
  try {
    const voterToken = getOrCreateVoterToken()
    const updated = await PublicApi.votePoll(props.event.slug || props.event.id, {
      option_ids: selectedIds.value,
      voter_token: voterToken,
    })
    appStore.toast('رأی شما با موفقیت ثبت شد.', 'success')
    emit('voted', updated)
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت رأی', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="card poll-card">
    <div class="poll-head">
      <div class="poll-badge">
        <BarChart3 :size="15" />
        <span>نظرسنجی</span>
      </div>
      <span class="muted tabular text-sm">{{ formatNumberFa(event.poll_total_votes || 0) }} رأی</span>
    </div>

    <h3 class="poll-question">{{ event.poll_question || event.title }}</h3>
    <p v-if="!hasVoted && !isClosed" class="muted text-sm" style="margin: 0 0 14px">
      {{ event.poll_allow_multiple ? 'می‌توانید چند گزینه را انتخاب کنید.' : 'یک گزینه را انتخاب کرده و رأی خود را ثبت کنید.' }}
    </p>

    <div v-if="event.requires_auth && !appStore.user && !hasVoted && !isClosed" class="auth-gate">
      <Lock :size="20" style="color: var(--accent)" />
      <p>برای شرکت در این نظرسنجی باید وارد حساب کاربری خود شوید.</p>
      <!-- Hidden for now:
      <button type="button" class="btn btn-primary" @click="router.push(`/auth?redirect=/events/${event.slug}`)">
        ورود / ثبت‌نام با موبایل
      </button>
      -->
    </div>

    <template v-else>
      <div class="poll-options">
        <button
          v-for="opt in event.poll_options || []"
          :key="opt.id"
          type="button"
          class="poll-option"
          :class="{
            selected: selectedIds.includes(opt.id) || event.user_voted_option_ids?.includes(opt.id),
            voted: hasVoted || isClosed,
          }"
          :disabled="hasVoted || isClosed || submitting"
          @click="toggleOption(opt.id)"
        >
          <div
            v-if="showResults && resultMap.get(opt.id)?.percentage !== null && resultMap.get(opt.id)?.percentage !== undefined"
            class="poll-option-fill"
            :style="{ width: `${resultMap.get(opt.id)?.percentage || 0}%` }"
          />
          <div class="poll-option-content">
            <div class="poll-option-left">
              <span
                class="poll-indicator"
                :class="{
                  multi: event.poll_allow_multiple,
                  checked: selectedIds.includes(opt.id) || event.user_voted_option_ids?.includes(opt.id),
                }"
              />
              <span class="poll-option-text">{{ opt.text }}</span>
              <CheckCircle2
                v-if="event.user_voted_option_ids?.includes(opt.id)"
                :size="15"
                class="voted-check"
              />
            </div>
            <span
              v-if="showResults && resultMap.get(opt.id)?.percentage !== null && resultMap.get(opt.id)?.percentage !== undefined"
              class="poll-option-pct tabular"
            >
              {{ formatNumberFa(resultMap.get(opt.id)?.percentage || 0) }}٪
              <small v-if="resultMap.get(opt.id)?.votes_count !== null" class="muted">
                ({{ formatNumberFa(resultMap.get(opt.id)?.votes_count || 0) }})
              </small>
            </span>
          </div>
        </button>
      </div>

      <div v-if="hasVoted" class="voted-banner">
        <CheckCircle2 :size="16" />
        <span>
          {{
            event.poll_show_results === false
              ? 'رأی شما با موفقیت ثبت شد. نتایج پس از پایان نظرسنجی منتشر می‌شود.'
              : 'رأی شما در این نظرسنجی ثبت شده است.'
          }}
        </span>
      </div>

      <div v-else-if="isClosed" class="closed-banner">
        {{ isDeadlinePassed ? 'مهلت شرکت در این نظرسنجی به پایان رسیده است.' : 'این نظرسنجی بسته شده است.' }}
      </div>

      <button
        v-else
        type="button"
        class="btn btn-primary poll-submit-btn"
        :disabled="submitting || selectedIds.length === 0"
        @click="submitVote"
      >
        <Vote :size="16" />
        <span>{{ submitting ? 'در حال ثبت رأی...' : 'ثبت رأی' }}</span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.poll-card {
  display: flex;
  flex-direction: column;
}

.poll-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.poll-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--primary);
  background: color-mix(in srgb, var(--primary) 10%, transparent);
  padding: 4px 10px;
  border-radius: 999px;
}

.poll-question {
  margin: 0 0 8px;
  font-size: 1.08rem;
  font-weight: 800;
  line-height: 1.5;
}

.poll-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.poll-option {
  position: relative;
  width: 100%;
  text-align: right;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1.5px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.poll-option:hover:not(:disabled) {
  border-color: var(--primary);
}

.poll-option.selected {
  border-color: var(--primary);
  background: color-mix(in srgb, var(--primary) 6%, var(--bg-card));
}

.poll-option:disabled {
  cursor: default;
}

.poll-option-fill {
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  background: color-mix(in srgb, var(--primary) 14%, transparent);
  transition: width 0.35s ease;
  pointer-events: none;
}

.poll-option-content {
  position: relative;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.poll-option-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.poll-indicator {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 2px solid var(--border-color);
  flex-shrink: 0;
  position: relative;
}

.poll-indicator.multi {
  border-radius: 5px;
}

.poll-indicator.checked {
  border-color: var(--primary);
  background: var(--primary);
}

.poll-indicator.checked::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-radius: inherit;
  background: #fff;
}

.poll-option-text {
  font-weight: 600;
  font-size: 0.94rem;
}

.voted-check {
  color: var(--primary);
  flex-shrink: 0;
}

.poll-option-pct {
  font-weight: 700;
  font-size: 0.88rem;
  white-space: nowrap;
}

.poll-submit-btn {
  margin-top: 16px;
  width: 100%;
  justify-content: center;
}

.voted-banner {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--primary) 10%, transparent);
  color: var(--primary);
  font-size: 0.88rem;
  font-weight: 600;
}

.closed-banner {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  color: var(--text-muted);
  font-size: 0.88rem;
  text-align: center;
}

.auth-gate {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 10px;
  padding: 18px 12px;
  border-radius: 12px;
  background: var(--bg-subtle);
}

.auth-gate p {
  margin: 0;
  font-size: 0.9rem;
}

.muted {
  color: var(--text-muted);
}

.text-sm {
  font-size: 0.84rem;
}
</style>
