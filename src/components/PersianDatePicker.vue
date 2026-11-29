<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-vue-next'
import {
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  formatJalaliDisplay,
  jalaliFirstWeekday,
  jalaliMonthLength,
  jalaliToIso,
  pad2,
  parseDateStringToJalali,
  toPersianDigits,
  todayJalali,
} from '../utils/jalali'

const props = withDefaults(
  defineProps<{
    modelValue: string
    mode?: 'jalali' | 'iso'
    enableTime?: boolean
    allowManualText?: boolean
    placeholder?: string
    required?: boolean
    clearable?: boolean
    compact?: boolean
    disabled?: boolean
    longMonth?: boolean
    minYear?: number
    maxYear?: number
  }>(),
  {
    modelValue: '',
    mode: 'jalali',
    enableTime: false,
    allowManualText: false,
    placeholder: 'انتخاب تاریخ شمسی...',
    required: false,
    clearable: true,
    compact: false,
    disabled: false,
    longMonth: false,
    minYear: 1320,
    maxYear: 1425,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
}>()

const rootRef = ref<HTMLElement | null>(null)
const open = ref(false)
const today = todayJalali()

const viewYear = ref(today.jy)
const viewMonth = ref(today.jm)
const selectedHour = ref(20)
const selectedMinute = ref(0)

const parsedValue = computed(() => parseDateStringToJalali(props.modelValue))

watch(
  () => props.modelValue,
  (val) => {
    const parsed = parseDateStringToJalali(val)
    if (parsed) {
      viewYear.value = parsed.jy
      viewMonth.value = parsed.jm
      if (parsed.hour !== undefined) selectedHour.value = parsed.hour
      if (parsed.minute !== undefined) selectedMinute.value = parsed.minute
    }
  },
  { immediate: true },
)

const displayText = computed(() => {
  if (!props.modelValue) return ''
  const parsed = parsedValue.value
  if (!parsed) return props.modelValue
  if (props.mode === 'iso') {
    return formatJalaliDisplay(parsed.jy, parsed.jm, parsed.jd, { longMonth: props.longMonth })
  }
  return props.modelValue
})

const yearsList = computed(() => {
  const arr: number[] = []
  for (let y = props.maxYear; y >= props.minYear; y -= 1) {
    arr.push(y)
  }
  return arr
})

interface CalendarCell {
  key: string
  day: number | null
  isToday: boolean
  isSelected: boolean
  isFriday: boolean
}

const calendarCells = computed<CalendarCell[]>(() => {
  const firstWd = jalaliFirstWeekday(viewYear.value, viewMonth.value)
  const totalDays = jalaliMonthLength(viewYear.value, viewMonth.value)
  const sel = parsedValue.value
  const cells: CalendarCell[] = []

  for (let i = 0; i < firstWd; i += 1) {
    cells.push({ key: `pad-${i}`, day: null, isToday: false, isSelected: false, isFriday: false })
  }

  for (let d = 1; d <= totalDays; d += 1) {
    const col = (firstWd + d - 1) % 7
    cells.push({
      key: `${viewYear.value}-${viewMonth.value}-${d}`,
      day: d,
      isToday: viewYear.value === today.jy && viewMonth.value === today.jm && d === today.jd,
      isSelected: Boolean(sel && sel.jy === viewYear.value && sel.jm === viewMonth.value && sel.jd === d),
      isFriday: col === 6,
    })
  }
  return cells
})

function emitDate(jy: number, jm: number, jd: number, closeAfter = true) {
  const value =
    props.mode === 'iso'
      ? jalaliToIso(jy, jm, jd)
      : formatJalaliDisplay(jy, jm, jd, {
          hour: selectedHour.value,
          minute: selectedMinute.value,
          includeTime: props.enableTime,
          longMonth: props.longMonth,
        })
  emit('update:modelValue', value)
  emit('change', value)
  if (closeAfter && !props.enableTime) {
    open.value = false
  }
}

function selectDay(day: number | null) {
  if (!day) return
  emitDate(viewYear.value, viewMonth.value, day, !props.enableTime)
}

function updateTime() {
  const sel = parsedValue.value || { jy: viewYear.value, jm: viewMonth.value, jd: today.jd }
  emitDate(sel.jy, sel.jm, sel.jd, false)
}

function pickToday() {
  viewYear.value = today.jy
  viewMonth.value = today.jm
  emitDate(today.jy, today.jm, today.jd, !props.enableTime)
}

function clearValue() {
  emit('update:modelValue', '')
  emit('change', '')
  open.value = false
}

function prevMonth() {
  if (viewMonth.value === 1) {
    viewMonth.value = 12
    viewYear.value = Math.max(props.minYear, viewYear.value - 1)
  } else {
    viewMonth.value -= 1
  }
}

function nextMonth() {
  if (viewMonth.value === 12) {
    viewMonth.value = 1
    viewYear.value = Math.min(props.maxYear, viewYear.value + 1)
  } else {
    viewMonth.value += 1
  }
}

function onManualInput(e: Event) {
  const val = (e.target as HTMLInputElement).value
  emit('update:modelValue', val)
  emit('change', val)
}

function toggleOpen() {
  if (props.disabled) return
  open.value = !open.value
}

function handleDocumentClick(e: MouseEvent) {
  if (open.value && rootRef.value && !rootRef.value.contains(e.target as Node)) {
    open.value = false
  }
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    open.value = false
  }
}

onMounted(() => {
  document.addEventListener('mousedown', handleDocumentClick)
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleDocumentClick)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<template>
  <div ref="rootRef" class="pdp-root" :class="{ 'pdp-compact': compact, 'pdp-disabled': disabled }">
    <div class="pdp-input-wrap">
      <button
        type="button"
        class="pdp-cal-btn"
        :disabled="disabled"
        aria-label="باز کردن تقویم شمسی"
        @click="toggleOpen"
      >
        <Calendar :size="compact ? 14 : 16" />
      </button>

      <input
        v-if="allowManualText"
        type="text"
        class="pdp-input"
        :value="modelValue"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        autocomplete="off"
        @focus="open = true"
        @click="open = true"
        @input="onManualInput"
      />
      <input
        v-else
        type="text"
        readonly
        class="pdp-input pdp-readonly"
        :value="displayText"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        autocomplete="off"
        @click="toggleOpen"
        @keydown.enter.prevent="toggleOpen"
        @keydown.space.prevent="toggleOpen"
      />

      <button
        v-if="clearable && modelValue && !disabled"
        type="button"
        class="pdp-clear-btn"
        aria-label="پاک کردن تاریخ"
        @click.stop="clearValue"
      >
        <X :size="13" />
      </button>
    </div>

    <div v-if="open" class="pdp-popover" role="dialog" aria-label="تقویم شمسی">
      <div class="pdp-head">
        <button type="button" class="pdp-nav-btn" aria-label="ماه قبل" @click="prevMonth">
          <ChevronRight :size="16" />
        </button>

        <div class="pdp-selectors">
          <select v-model.number="viewMonth" class="pdp-select" aria-label="انتخاب ماه">
            <option v-for="(mName, idx) in JALALI_MONTHS" :key="mName" :value="idx + 1">
              {{ mName }}
            </option>
          </select>
          <select v-model.number="viewYear" class="pdp-select pdp-year-select" aria-label="انتخاب سال">
            <option v-for="y in yearsList" :key="y" :value="y">
              {{ toPersianDigits(y) }}
            </option>
          </select>
        </div>

        <button type="button" class="pdp-nav-btn" aria-label="ماه بعد" @click="nextMonth">
          <ChevronLeft :size="16" />
        </button>
      </div>

      <div class="pdp-weekdays">
        <span
          v-for="(wd, idx) in JALALI_WEEKDAYS_SHORT"
          :key="wd"
          class="pdp-wd"
          :class="{ 'pdp-friday': idx === 6 }"
        >
          {{ wd }}
        </span>
      </div>

      <div class="pdp-days">
        <template v-for="cell in calendarCells" :key="cell.key">
          <span v-if="cell.day === null" class="pdp-empty" />
          <button
            v-else
            type="button"
            class="pdp-day"
            :class="{
              'is-today': cell.isToday,
              'is-selected': cell.isSelected,
              'is-friday': cell.isFriday,
            }"
            @click="selectDay(cell.day)"
          >
            {{ toPersianDigits(cell.day) }}
          </button>
        </template>
      </div>

      <div v-if="enableTime" class="pdp-time-row">
        <span class="pdp-time-label"><Clock :size="13" /> ساعت:</span>
        <div class="pdp-time-inputs" dir="ltr">
          <select v-model.number="selectedHour" class="pdp-time-select" aria-label="ساعت" @change="updateTime">
            <option v-for="h in 24" :key="h - 1" :value="h - 1">{{ toPersianDigits(pad2(h - 1)) }}</option>
          </select>
          <span class="pdp-colon">:</span>
          <select v-model.number="selectedMinute" class="pdp-time-select" aria-label="دقیقه" @change="updateTime">
            <option v-for="m in [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]" :key="m" :value="m">
              {{ toPersianDigits(pad2(m)) }}
            </option>
          </select>
        </div>
      </div>

      <div class="pdp-footer">
        <button type="button" class="pdp-action-btn" @click="pickToday">امروز</button>
        <div class="pdp-footer-end">
          <button v-if="clearable && modelValue" type="button" class="pdp-action-ghost" @click="clearValue">پاک کردن</button>
          <button type="button" class="pdp-action-primary" @click="open = false">تایید</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pdp-root {
  position: relative;
  width: 100%;
  font-family: inherit;
}

.pdp-compact {
  width: auto;
  min-width: 158px;
}

.pdp-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
}

.pdp-cal-btn {
  position: absolute;
  right: 9px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  background: transparent;
  color: var(--primary, #0b665e);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  border-radius: 6px;
  cursor: pointer;
  z-index: 2;
}

.pdp-cal-btn:hover:not(:disabled) {
  background: var(--primary-soft, rgba(11, 102, 94, 0.1));
}

.pdp-input {
  width: 100%;
  min-height: 40px;
  padding: 8px 34px 8px 30px;
  border-radius: 10px;
  border: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.25)));
  background: var(--bg-card, var(--bg-surface, #ffffff));
  color: var(--text-main, var(--text-primary, #14201e));
  font-family: inherit;
  font-size: 0.88rem;
  font-variant-numeric: tabular-nums;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.pdp-compact .pdp-input {
  min-height: 36px;
  padding: 6px 30px 6px 26px;
  font-size: 0.82rem;
}

.pdp-readonly {
  cursor: pointer;
}

.pdp-input:focus {
  outline: none;
  border-color: var(--primary, #0b665e);
  box-shadow: 0 0 0 3px var(--primary-soft, rgba(11, 102, 94, 0.14));
}

.pdp-clear-btn {
  position: absolute;
  left: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-muted, var(--text-secondary, #64748b));
  display: grid;
  place-items: center;
  cursor: pointer;
}

.pdp-clear-btn:hover {
  background: var(--bg-subtle, var(--bg-surface-2, rgba(148, 163, 184, 0.15)));
  color: var(--text-main, var(--text-primary, #14201e));
}

.pdp-popover {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 1200;
  width: 292px;
  max-width: calc(100vw - 24px);
  background: var(--bg-card, var(--bg-surface, #ffffff));
  border: 1px solid var(--border-strong, var(--border, rgba(148, 163, 184, 0.3)));
  border-radius: 14px;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.22);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pdp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.pdp-nav-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.25)));
  background: var(--bg-subtle, var(--bg-surface-2, transparent));
  color: var(--text-main, var(--text-primary, inherit));
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.pdp-nav-btn:hover {
  border-color: var(--primary, #0b665e);
  color: var(--primary, #0b665e);
}

.pdp-selectors {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
}

.pdp-select {
  flex: 1;
  height: 30px;
  border-radius: 8px;
  border: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.25)));
  background: var(--bg-subtle, var(--bg-surface-2, transparent));
  color: var(--text-main, var(--text-primary, inherit));
  font-family: inherit;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 0 6px;
  cursor: pointer;
}

.pdp-year-select {
  max-width: 82px;
}

.pdp-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-muted, var(--text-secondary, #64748b));
  padding-bottom: 4px;
  border-bottom: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.15)));
}

.pdp-friday {
  color: var(--accent, #b98a2f);
}

.pdp-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
}

.pdp-empty {
  height: 32px;
}

.pdp-day {
  height: 32px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-main, var(--text-primary, inherit));
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;
}

.pdp-day:hover {
  background: var(--primary-soft, rgba(11, 102, 94, 0.12));
  color: var(--primary, #0b665e);
}

.pdp-day.is-friday {
  color: var(--accent, #b98a2f);
}

.pdp-day.is-today {
  border-color: var(--primary, #0b665e);
  color: var(--primary, #0b665e);
  font-weight: 800;
}

.pdp-day.is-selected {
  background: var(--primary, #0b665e);
  border-color: var(--primary, #0b665e);
  color: #ffffff;
  font-weight: 800;
}

.pdp-time-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.15)));
}

.pdp-time-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-muted, var(--text-secondary, #64748b));
}

.pdp-time-inputs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pdp-time-select {
  height: 30px;
  min-width: 56px;
  border-radius: 7px;
  border: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.25)));
  background: var(--bg-subtle, var(--bg-surface-2, transparent));
  color: var(--text-main, var(--text-primary, inherit));
  font-family: inherit;
  font-size: 0.82rem;
  font-weight: 700;
  text-align: center;
  padding: 0 4px;
}

.pdp-colon {
  font-weight: 800;
  color: var(--text-muted, var(--text-secondary, #64748b));
}

.pdp-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.15)));
}

.pdp-footer-end {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pdp-action-btn,
.pdp-action-ghost,
.pdp-action-primary {
  border-radius: 7px;
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 700;
  padding: 5px 10px;
  cursor: pointer;
  border: 1px solid transparent;
}

.pdp-action-btn {
  background: var(--primary-soft, rgba(11, 102, 94, 0.12));
  color: var(--primary, #0b665e);
}

.pdp-action-ghost {
  background: transparent;
  color: var(--text-muted, var(--text-secondary, #64748b));
}

.pdp-action-primary {
  background: var(--primary, #0b665e);
  color: #ffffff;
}
</style>
