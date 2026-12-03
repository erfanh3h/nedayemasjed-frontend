<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { CalendarDays, Check, Heart, RotateCcw, Sparkles } from 'lucide-vue-next'
import { getTodayDhikr, WEEKLY_DHIKRS } from '../../data/dailyDhikr'
import { PublicApi } from '../../services/api'
import { appStore } from '../../stores/appStore'
import { formatNumberFa } from '../../utils/format'
import { toPersianDigits } from '../../utils/jalali'

const TASBIH_STORAGE_KEY = 'nedayemasjed_tasbih_zahra_v1'
const DHIKR_STORAGE_KEY = 'nedayemasjed_daily_dhikr_count_v1'

// Tasbih Hazrat Zahra (34 - 33 - 33)
const tasbihCount = ref(0)
const tasbihPulse = ref(false)

// Today's Weekday Dhikr (100 count)
const todayDhikr = getTodayDhikr()
const activeDhikrDay = ref(todayDhikr.dayIndex)
const dhikrCount = ref(0)

// Global Salavat Counter (124,000 goal with auto-reset)
const personalSalavat = ref(0)
const globalSalavat = ref(0)
const zikrGoal = ref(124000)
const zikrCompletedCycles = ref(0)
const zikrTotalAllTime = ref(0)
const sendingSalavat = ref(false)

const currentDhikr = computed(() => WEEKLY_DHIKRS.find((d) => d.dayIndex === activeDhikrDay.value) || todayDhikr)
const dhikrPercent = computed(() => Math.min(100, Math.round((dhikrCount.value / currentDhikr.value.count) * 100)))

const zikrProgressPercent = computed(() => {
  if (!zikrGoal.value || zikrGoal.value <= 0) return 0
  return Math.min(100, Math.round((globalSalavat.value / zikrGoal.value) * 100))
})

const tasbihStage = computed(() => {
  if (tasbihCount.value < 34) {
    return { index: 1, label: 'الله أکبر', target: 34, step: tasbihCount.value }
  }
  if (tasbihCount.value < 67) {
    return { index: 2, label: 'الحمد لله', target: 33, step: tasbihCount.value - 34 }
  }
  if (tasbihCount.value < 100) {
    return { index: 3, label: 'سبحان الله', target: 33, step: tasbihCount.value - 67 }
  }
  return { index: 4, label: 'تسبیحات کامل شد — التماس دعا', target: 100, step: 100 }
})

const RING_RADIUS = 70
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
const tasbihStrokeOffset = computed(() => {
  const ratio = Math.min(1, tasbihCount.value / 100)
  return RING_CIRCUMFERENCE * (1 - ratio)
})

function triggerHaptic() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10)
    }
  } catch {
    // ignore
  }
}

function tapTasbih() {
  triggerHaptic()
  tasbihPulse.value = true
  window.setTimeout(() => {
    tasbihPulse.value = false
  }, 160)

  if (tasbihCount.value >= 100) {
    tasbihCount.value = 0
    return
  }
  tasbihCount.value += 1
}

function tapDailyDhikr() {
  triggerHaptic()
  if (dhikrCount.value >= currentDhikr.value.count) {
    dhikrCount.value = 0
    return
  }
  dhikrCount.value += 1
}

function selectDhikrDay(dayIndex: number) {
  activeDhikrDay.value = dayIndex
  dhikrCount.value = 0
}

async function sendSalavat(amount = 1) {
  if (sendingSalavat.value) return
  sendingSalavat.value = true
  triggerHaptic()
  try {
    const res = await PublicApi.incrementZikr(amount)
    globalSalavat.value = res.count
    zikrGoal.value = res.goal || 124000
    zikrCompletedCycles.value = res.completed_cycles || 0
    zikrTotalAllTime.value = res.total_all_time || res.count
    personalSalavat.value += amount
    if (res.just_completed) {
      appStore.toast('ماشاءالله! پویش ۱۲۴٬۰۰۰ صلوات کامل و دوره جدید از نو آغاز شد. التماس دعا!', 'success')
    }
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت صلوات', 'error')
  } finally {
    sendingSalavat.value = false
  }
}

watch(tasbihCount, (val) => {
  try {
    localStorage.setItem(TASBIH_STORAGE_KEY, String(val))
  } catch {
    // ignore
  }
})

watch(dhikrCount, (val) => {
  try {
    localStorage.setItem(DHIKR_STORAGE_KEY, JSON.stringify({ day: activeDhikrDay.value, count: val }))
  } catch {
    // ignore
  }
})

onMounted(async () => {
  try {
    const savedTasbih = Number(localStorage.getItem(TASBIH_STORAGE_KEY) || 0)
    if (Number.isFinite(savedTasbih) && savedTasbih >= 0 && savedTasbih <= 100) {
      tasbihCount.value = savedTasbih
    }
    const savedDhikr = localStorage.getItem(DHIKR_STORAGE_KEY)
    if (savedDhikr) {
      const parsed = JSON.parse(savedDhikr)
      if (parsed?.day === todayDhikr.dayIndex && typeof parsed.count === 'number') {
        dhikrCount.value = Math.min(todayDhikr.count, Math.max(0, parsed.count))
      }
    }
  } catch {
    // ignore
  }

  try {
    const res = await PublicApi.getZikr()
    globalSalavat.value = res.count
    zikrGoal.value = res.goal || 124000
    zikrCompletedCycles.value = res.completed_cycles || 0
    zikrTotalAllTime.value = res.total_all_time || res.count
  } catch {
    // ignore
  }
})
</script>

<template>
  <div class="zikr-hub">
    <div class="zikr-grid">
      <!-- Card 1: Tasbih Hazrat Zahra (AS) with SVG Progress Ring -->
      <div class="card zikr-card">
        <span class="badge">تسبیحات حضرت فاطمه زهرا (س)</span>

        <div class="tasbih-stages" aria-label="مراحل سه‌گانه تسبیحات">
          <span class="stage-chip" :class="{ active: tasbihStage.index === 1, done: tasbihCount >= 34 }">
            <Check v-if="tasbihCount >= 34" :size="12" aria-hidden="true" />
            <span>الله أکبر (۳۴)</span>
          </span>
          <span class="stage-chip" :class="{ active: tasbihStage.index === 2, done: tasbihCount >= 67 }">
            <Check v-if="tasbihCount >= 67" :size="12" aria-hidden="true" />
            <span>الحمد لله (۳۳)</span>
          </span>
          <span class="stage-chip" :class="{ active: tasbihStage.index === 3, done: tasbihCount >= 100 }">
            <Check v-if="tasbihCount >= 100" :size="12" aria-hidden="true" />
            <span>سبحان الله (۳۳)</span>
          </span>
        </div>

        <h3 class="tasbih-stage-title">{{ tasbihStage.label }}</h3>

        <button
          type="button"
          class="tasbih-ring-btn"
          :class="{ pulse: tasbihPulse, complete: tasbihCount >= 100 }"
          aria-label="ثبت یک ذکر تسبیح حضرت زهرا"
          @click="tapTasbih"
        >
          <svg class="tasbih-svg" viewBox="0 0 164 164" aria-hidden="true">
            <circle class="ring-track" cx="82" cy="82" :r="RING_RADIUS" />
            <circle
              class="ring-fill"
              cx="82"
              cy="82"
              :r="RING_RADIUS"
              :stroke-dasharray="RING_CIRCUMFERENCE"
              :stroke-dashoffset="tasbihStrokeOffset"
            />
          </svg>
          <span class="ring-content">
            <span class="zikr-num tabular">{{ formatNumberFa(tasbihStage.step) }}</span>
            <span class="muted small tabular">از {{ formatNumberFa(tasbihStage.target) }} · کل {{ toPersianDigits(tasbihCount) }}٪</span>
          </span>
        </button>

        <div class="zikr-actions">
          <button type="button" class="btn btn-primary" @click="tapTasbih">
            {{ tasbihCount >= 100 ? 'شروع دور جدید' : 'ثبت ذکر (+۱)' }}
          </button>
          <button type="button" class="btn btn-outline" @click="tasbihCount = 0">
            <RotateCcw :size="15" aria-hidden="true" />
            <span>صفر کردن</span>
          </button>
        </div>
      </div>

      <!-- Card 2: Global 124,000 Salavat Campaign -->
      <div class="card zikr-card">
        <span class="badge badge-accent">پویش {{ formatNumberFa(zikrGoal) }} صلوات جمعی</span>
        <h3 class="salavat-phrase arabic-text">اللّهُمَّ صَلِّ عَلی مُحَمَّدٍ وَ آلِ مُحَمَّدٍ</h3>

        <div class="global-count-box">
          <div class="muted small">شمارش زنده دوره فعلی از هدف {{ formatNumberFa(zikrGoal) }}</div>
          <div class="global-num tabular">
            {{ formatNumberFa(globalSalavat) }}
            <small>/ {{ formatNumberFa(zikrGoal) }}</small>
          </div>
          <div class="progress-track" style="width: 100%; height: 10px; margin-block: 6px">
            <div class="progress-fill" :style="{ width: `${zikrProgressPercent}%` }" />
          </div>
          <div class="salavat-stats-row muted small tabular">
            <span>سهم این نشست شما: <strong>{{ formatNumberFa(personalSalavat) }}</strong> صلوات</span>
            <span>{{ toPersianDigits(zikrProgressPercent) }}٪ تکمیل‌شده</span>
          </div>
          <div v-if="zikrCompletedCycles > 0" class="muted small tabular">
            دوره‌های کامل‌شده: <strong>{{ formatNumberFa(zikrCompletedCycles) }}</strong> · مجموع کل:
            <strong>{{ formatNumberFa(zikrTotalAllTime) }}</strong>
          </div>
        </div>

        <div class="zikr-actions">
          <button type="button" class="btn btn-primary" :disabled="sendingSalavat" @click="sendSalavat(1)">
            <Heart :size="16" aria-hidden="true" />
            <span>+۱ صلوات</span>
          </button>
          <button type="button" class="btn btn-accent" :disabled="sendingSalavat" @click="sendSalavat(10)">
            +۱۰ صلوات
          </button>
          <button type="button" class="btn btn-outline" :disabled="sendingSalavat" @click="sendSalavat(14)">
            +۱۴ (چهارده معصوم)
          </button>
          <button type="button" class="btn btn-outline" :disabled="sendingSalavat" @click="sendSalavat(100)">
            +۱۰۰ صلوات
          </button>
        </div>

        <p class="muted small" style="text-align: center; margin-top: auto">
          شمارنده با رسیدن به {{ formatNumberFa(zikrGoal) }} صلوات به‌صورت خودکار دور جدید را آغاز می‌کند.
        </p>
      </div>
    </div>

    <!-- Card 3: Weekly Daily Dhikr (100x) -->
    <div class="card daily-dhikr-card">
      <div class="daily-dhikr-head">
        <div class="daily-dhikr-title-wrap">
          <span class="daily-dhikr-icon">
            <CalendarDays :size="19" aria-hidden="true" />
          </span>
          <div>
            <h3 style="margin: 0">ذکر روزهای هفته ({{ currentDhikr.dayName }})</h3>
            <p class="muted small">مستحب است هر روز هفته این ذکر نورانی ۱۰۰ مرتبه قرائت شود</p>
          </div>
        </div>

        <div class="dhikr-days-strip" role="group" aria-label="انتخاب روز هفته">
          <button
            v-for="d in WEEKLY_DHIKRS"
            :key="d.dayIndex"
            type="button"
            class="dhikr-day-btn"
            :class="{ today: d.dayIndex === todayDhikr.dayIndex, active: d.dayIndex === activeDhikrDay }"
            @click="selectDhikrDay(d.dayIndex)"
          >
            {{ d.dayName }}
          </button>
        </div>
      </div>

      <div class="daily-dhikr-body">
        <p class="daily-dhikr-ar arabic-text">{{ currentDhikr.arabic }}</p>
        <p class="daily-dhikr-fa">{{ currentDhikr.translation }}</p>
      </div>

      <div class="daily-dhikr-foot">
        <div class="dhikr-counter-progress">
          <div class="dhikr-counter-meta tabular">
            <span>پیشرفت ذکر {{ currentDhikr.dayName }}</span>
            <strong>{{ toPersianDigits(dhikrCount) }} از {{ toPersianDigits(currentDhikr.count) }}</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${dhikrPercent}%` }" />
          </div>
        </div>
        <div class="dhikr-counter-actions">
          <button type="button" class="btn btn-primary btn-sm" @click="tapDailyDhikr">
            <Sparkles :size="15" aria-hidden="true" />
            <span>{{ dhikrCount >= currentDhikr.count ? 'تکمیل شد (شروع مجدد)' : 'شمارش ذکر (+۱)' }}</span>
          </button>
          <button type="button" class="btn btn-outline btn-sm" @click="dhikrCount = 0">
            <RotateCcw :size="14" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.zikr-hub {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.zikr-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}

.zikr-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 24px;
  text-align: center;
}

.tasbih-stages {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
}

.stage-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.76rem;
  font-weight: 700;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  color: var(--text-muted);
}

.stage-chip.active {
  background: var(--primary-soft);
  border-color: var(--primary);
  color: var(--primary);
}

.stage-chip.done {
  background: var(--success-soft);
  border-color: color-mix(in srgb, var(--success) 40%, transparent);
  color: var(--success);
}

.tasbih-stage-title {
  margin: 0;
  font-size: 1.25rem;
  color: var(--text-main);
}

.tasbih-ring-btn {
  position: relative;
  width: 172px;
  height: 172px;
  border-radius: 50%;
  border: none;
  padding: 0;
  background: var(--bg-page);
  cursor: pointer;
  display: grid;
  place-items: center;
  user-select: none;
  transition: transform 0.14s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease;
  box-shadow: var(--shadow-sm);
}

.tasbih-ring-btn:hover {
  box-shadow: var(--shadow-md);
}

.tasbih-ring-btn.pulse {
  transform: scale(0.96);
}

.tasbih-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-track {
  fill: none;
  stroke: var(--bg-subtle);
  stroke-width: 10;
}

.ring-fill {
  fill: none;
  stroke: var(--primary);
  stroke-width: 10;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.22s ease;
}

.tasbih-ring-btn.complete .ring-fill {
  stroke: var(--accent);
}

.ring-content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.zikr-num {
  font-size: 2.55rem;
  font-weight: 800;
  line-height: 1.1;
  color: var(--primary);
}

.salavat-phrase {
  margin: 0;
  font-size: 1.45rem;
  color: var(--primary);
}

.global-count-box {
  width: 100%;
  padding: 18px;
  border-radius: 14px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.global-num {
  font-size: clamp(1.8rem, 3vw, 2.25rem);
  font-weight: 800;
  color: var(--primary);
}

.global-num small {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-muted);
}

.salavat-stats-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.zikr-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
  width: 100%;
}

/* Weekly Dhikr Card */
.daily-dhikr-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: linear-gradient(135deg, var(--bg-card) 0%, var(--primary-soft) 100%);
}

.daily-dhikr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.daily-dhikr-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.daily-dhikr-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--primary-soft);
  color: var(--primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.dhikr-days-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.dhikr-day-btn {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.dhikr-day-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.dhikr-day-btn.today {
  border-style: dashed;
  border-color: var(--primary);
}

.dhikr-day-btn.active {
  background: var(--primary);
  border-color: var(--primary);
  border-style: solid;
  color: #ffffff;
}

[data-theme='dark'] .dhikr-day-btn.active {
  color: #042f2e;
}

.daily-dhikr-body {
  text-align: center;
  padding: 16px 18px;
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}

.daily-dhikr-ar {
  font-size: clamp(1.35rem, 2.5vw, 1.85rem);
  line-height: 2;
  color: var(--primary);
  margin: 0 0 6px;
}

.daily-dhikr-fa {
  margin: 0;
  color: var(--text-muted);
  font-size: 0.94rem;
}

.daily-dhikr-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.dhikr-counter-progress {
  flex: 1;
  min-width: 210px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dhikr-counter-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.dhikr-counter-meta strong {
  color: var(--text-main);
}

.dhikr-counter-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.muted {
  color: var(--text-muted);
  margin: 0;
}

.small {
  font-size: 0.8rem;
}

@media (max-width: 840px) {
  .zikr-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .zikr-card {
    padding: 18px 14px;
  }
  .zikr-actions .btn {
    flex: 1 1 calc(50% - 8px);
  }
  .dhikr-counter-actions {
    width: 100%;
  }
  .dhikr-counter-actions .btn:first-child {
    flex: 1;
  }
}
</style>
