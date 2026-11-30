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
  jalaliToKey,
  pad2,
  parseDateRangeString,
  parseDateStringToJalali,
  shiftJalaliDays,
  toPersianDigits,
  todayJalali,
  type JalaliDate,
} from '../utils/jalali'

const props = withDefaults(
  defineProps<{
    modelValue?: string
    fromValue?: string
    toValue?: string
    mode?: 'jalali' | 'iso'
    range?: boolean
    allowRange?: boolean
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
    fromValue: undefined,
    toValue: undefined,
    mode: 'jalali',
    range: false,
    allowRange: false,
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
  (e: 'update:fromValue', value: string): void
  (e: 'update:toValue', value: string): void
  (e: 'change', value: string): void
  (e: 'rangeChange', payload: { from: string; to: string }): void
}>()

const rootRef = ref<HTMLElement | null>(null)
const open = ref(false)
const today = todayJalali()

const viewYear = ref(today.jy)
const viewMonth = ref(today.jm)
const selectedHour = ref(20)
const selectedMinute = ref(0)
const endHour = ref(21)
const endMinute = ref(30)

const isRangeActive = ref(
  props.range || (props.allowRange && Boolean(props.fromValue && props.toValue && props.fromValue !== props.toValue)),
)
const draftStart = ref<JalaliDate | null>(null)
const draftEnd = ref<JalaliDate | null>(null)
const hoverDate = ref<JalaliDate | null>(null)

const usesSplitRangeProps = computed(() => props.fromValue !== undefined || props.toValue !== undefined)

const parsedSingle = computed(() => parseDateStringToJalali(props.modelValue || ''))

const resolvedRange = computed<{ start: JalaliDate | null; end: JalaliDate | null }>(() => {
  if (usesSplitRangeProps.value) {
    const s = parseDateStringToJalali(props.fromValue || '')
    const e = parseDateStringToJalali(props.toValue || '')
    return {
      start: s ? { jy: s.jy, jm: s.jm, jd: s.jd } : null,
      end: e ? { jy: e.jy, jm: e.jm, jd: e.jd } : null,
    }
  }
  const parsed = parseDateRangeString(props.modelValue || '')
  return {
    start: parsed.start ? { jy: parsed.start.jy, jm: parsed.start.jm, jd: parsed.start.jd } : null,
    end: parsed.end ? { jy: parsed.end.jy, jm: parsed.end.jm, jd: parsed.end.jd } : null,
  }
})

watch(
  () => [props.modelValue, props.fromValue, props.toValue, props.range] as const,
  () => {
    if (props.range) {
      isRangeActive.value = true
    }
    if (usesSplitRangeProps.value) {
      const s = parseDateStringToJalali(props.fromValue || '')
      const e = parseDateStringToJalali(props.toValue || '')
      draftStart.value = s ? { jy: s.jy, jm: s.jm, jd: s.jd } : null
      draftEnd.value = e ? { jy: e.jy, jm: e.jm, jd: e.jd } : null
      if (s) {
        viewYear.value = s.jy
        viewMonth.value = s.jm
        if (s.hour !== undefined) selectedHour.value = s.hour
        if (s.minute !== undefined) selectedMinute.value = s.minute
      }
      if (e) {
        if (e.hour !== undefined) endHour.value = e.hour
        if (e.minute !== undefined) endMinute.value = e.minute
      }
      return
    }

    const r = parseDateRangeString(props.modelValue || '')
    if (r.start && r.end) {
      if (props.allowRange) isRangeActive.value = true
      draftStart.value = { jy: r.start.jy, jm: r.start.jm, jd: r.start.jd }
      draftEnd.value = { jy: r.end.jy, jm: r.end.jm, jd: r.end.jd }
      viewYear.value = r.start.jy
      viewMonth.value = r.start.jm
      if (r.start.hour !== undefined) selectedHour.value = r.start.hour
      if (r.start.minute !== undefined) selectedMinute.value = r.start.minute
      if (r.end.hour !== undefined) endHour.value = r.end.hour
      if (r.end.minute !== undefined) endMinute.value = r.end.minute
    } else if (r.start) {
      draftStart.value = { jy: r.start.jy, jm: r.start.jm, jd: r.start.jd }
      draftEnd.value = props.range ? { jy: r.start.jy, jm: r.start.jm, jd: r.start.jd } : null
      viewYear.value = r.start.jy
      viewMonth.value = r.start.jm
      if (r.start.hour !== undefined) selectedHour.value = r.start.hour
      if (r.start.minute !== undefined) selectedMinute.value = r.start.minute
    } else {
      draftStart.value = null
      draftEnd.value = null
    }
  },
  { immediate: true },
)

function formatBound(j: JalaliDate, isEnd = false): string {
  if (props.mode === 'iso') {
    return jalaliToIso(j.jy, j.jm, j.jd)
  }
  return formatJalaliDisplay(j.jy, j.jm, j.jd, {
    hour: isEnd ? endHour.value : selectedHour.value,
    minute: isEnd ? endMinute.value : selectedMinute.value,
    includeTime: props.enableTime,
    longMonth: props.longMonth,
  })
}

const displayText = computed(() => {
  if (isRangeActive.value || usesSplitRangeProps.value) {
    const s = resolvedRange.value.start
    const e = resolvedRange.value.end
    if (!s && !e) return ''
    if (s && e) {
      const sTxt = formatJalaliDisplay(s.jy, s.jm, s.jd, { longMonth: props.longMonth })
      const eTxt = formatJalaliDisplay(e.jy, e.jm, e.jd, { longMonth: props.longMonth })
      if (sTxt === eTxt && !props.enableTime) return sTxt
      if (props.mode === 'jalali' && props.enableTime) {
        return `${formatBound(s, false)} تا ${formatBound(e, true)}`
      }
      return `${sTxt} تا ${eTxt}`
    }
    if (s) {
      const singleLabel = formatJalaliDisplay(s.jy, s.jm, s.jd, { longMonth: props.longMonth })
      return isRangeActive.value ? `${singleLabel} تا ...` : singleLabel
    }
  }
  if (!props.modelValue) return ''
  const parsed = parsedSingle.value
  if (!parsed) return props.modelValue
  if (props.mode === 'iso') {
    return formatJalaliDisplay(parsed.jy, parsed.jm, parsed.jd, { longMonth: props.longMonth })
  }
  return props.modelValue
})

const hasAnyValue = computed(() => {
  if (usesSplitRangeProps.value) {
    return Boolean(props.fromValue || props.toValue)
  }
  return Boolean(props.modelValue)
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
  isRangeStart: boolean
  isRangeEnd: boolean
  isInRange: boolean
  isFriday: boolean
}

const calendarCells = computed<CalendarCell[]>(() => {
  const firstWd = jalaliFirstWeekday(viewYear.value, viewMonth.value)
  const totalDays = jalaliMonthLength(viewYear.value, viewMonth.value)
  const sel = parsedSingle.value
  const cells: CalendarCell[] = []

  let rStartKey: number | null = null
  let rEndKey: number | null = null
  if (isRangeActive.value && draftStart.value) {
    const k1 = jalaliToKey(draftStart.value.jy, draftStart.value.jm, draftStart.value.jd)
    const endTarget = draftEnd.value || hoverDate.value
    if (endTarget) {
      const k2 = jalaliToKey(endTarget.jy, endTarget.jm, endTarget.jd)
      rStartKey = Math.min(k1, k2)
      rEndKey = Math.max(k1, k2)
    } else {
      rStartKey = k1
      rEndKey = k1
    }
  }

  for (let i = 0; i < firstWd; i += 1) {
    cells.push({
      key: `pad-${i}`,
      day: null,
      isToday: false,
      isSelected: false,
      isRangeStart: false,
      isRangeEnd: false,
      isInRange: false,
      isFriday: false,
    })
  }

  for (let d = 1; d <= totalDays; d += 1) {
    const col = (firstWd + d - 1) % 7
    const cellKey = jalaliToKey(viewYear.value, viewMonth.value, d)
    const isStart = isRangeActive.value && rStartKey !== null && cellKey === rStartKey
    const isEnd = isRangeActive.value && rEndKey !== null && cellKey === rEndKey
    const inRange = isRangeActive.value && rStartKey !== null && rEndKey !== null && cellKey > rStartKey && cellKey < rEndKey
    const singleSelected =
      !isRangeActive.value && Boolean(sel && sel.jy === viewYear.value && sel.jm === viewMonth.value && sel.jd === d)

    cells.push({
      key: `${viewYear.value}-${viewMonth.value}-${d}`,
      day: d,
      isToday: viewYear.value === today.jy && viewMonth.value === today.jm && d === today.jd,
      isSelected: singleSelected || isStart || isEnd,
      isRangeStart: isStart,
      isRangeEnd: isEnd,
      isInRange: inRange,
      isFriday: col === 6,
    })
  }
  return cells
})

function emitSingle(jy: number, jm: number, jd: number, closeAfter = true) {
  const value = formatBound({ jy, jm, jd }, false)
  emit('update:modelValue', value)
  emit('change', value)
  if (usesSplitRangeProps.value) {
    emit('update:fromValue', value)
    emit('update:toValue', '')
  }
  emit('rangeChange', { from: value, to: value })
  if (closeAfter && !props.enableTime) {
    open.value = false
  }
}

function emitRange(s: JalaliDate, e: JalaliDate, closeAfter = true) {
  const k1 = jalaliToKey(s.jy, s.jm, s.jd)
  const k2 = jalaliToKey(e.jy, e.jm, e.jd)
  const start = k1 <= k2 ? s : e
  const end = k1 <= k2 ? e : s

  const fromStr = formatBound(start, false)
  const toStr = formatBound(end, true)
  const combined =
    props.mode === 'iso'
      ? fromStr === toStr
        ? fromStr
        : `${fromStr}..${toStr}`
      : fromStr === toStr
        ? fromStr
        : `${fromStr} تا ${toStr}`

  if (usesSplitRangeProps.value) {
    emit('update:fromValue', fromStr)
    emit('update:toValue', toStr)
  }
  emit('update:modelValue', combined)
  emit('change', combined)
  emit('rangeChange', { from: fromStr, to: toStr })
  if (closeAfter && !props.enableTime) {
    open.value = false
  }
}

function selectDay(day: number | null) {
  if (!day) return
  const picked: JalaliDate = { jy: viewYear.value, jm: viewMonth.value, jd: day }

  if (!isRangeActive.value) {
    draftStart.value = picked
    draftEnd.value = null
    emitSingle(picked.jy, picked.jm, picked.jd, !props.enableTime)
    return
  }

  if (!draftStart.value || (draftStart.value && draftEnd.value)) {
    draftStart.value = picked
    draftEnd.value = null
    hoverDate.value = null
  } else {
    const k1 = jalaliToKey(draftStart.value.jy, draftStart.value.jm, draftStart.value.jd)
    const k2 = jalaliToKey(picked.jy, picked.jm, picked.jd)
    const start = k1 <= k2 ? draftStart.value : picked
    const end = k1 <= k2 ? picked : draftStart.value
    draftStart.value = start
    draftEnd.value = end
    hoverDate.value = null
    emitRange(start, end, !props.enableTime)
  }
}

function onHoverDay(day: number | null) {
  if (!day || !isRangeActive.value || !draftStart.value || draftEnd.value) {
    hoverDate.value = null
    return
  }
  hoverDate.value = { jy: viewYear.value, jm: viewMonth.value, jd: day }
}

function updateTime() {
  if (isRangeActive.value && draftStart.value) {
    emitRange(draftStart.value, draftEnd.value || draftStart.value, false)
    return
  }
  const sel = parsedSingle.value || { jy: viewYear.value, jm: viewMonth.value, jd: today.jd }
  emitSingle(sel.jy, sel.jm, sel.jd, false)
}

function applyPreset(daysBack: number) {
  const end = today
  const start = daysBack === 0 ? today : shiftJalaliDays(today, -daysBack)
  isRangeActive.value = true
  draftStart.value = start
  draftEnd.value = end
  viewYear.value = end.jy
  viewMonth.value = end.jm
  emitRange(start, end, !props.enableTime)
}

function applyCurrentMonth() {
  const start: JalaliDate = { jy: today.jy, jm: today.jm, jd: 1 }
  const end: JalaliDate = { jy: today.jy, jm: today.jm, jd: jalaliMonthLength(today.jy, today.jm) }
  isRangeActive.value = true
  draftStart.value = start
  draftEnd.value = end
  viewYear.value = today.jy
  viewMonth.value = today.jm
  emitRange(start, end, !props.enableTime)
}

function pickToday() {
  viewYear.value = today.jy
  viewMonth.value = today.jm
  if (isRangeActive.value) {
    draftStart.value = today
    draftEnd.value = today
    emitRange(today, today, !props.enableTime)
  } else {
    emitSingle(today.jy, today.jm, today.jd, !props.enableTime)
  }
}

function confirmSelection() {
  if (isRangeActive.value && draftStart.value && !draftEnd.value) {
    draftEnd.value = draftStart.value
    emitRange(draftStart.value, draftStart.value, true)
  }
  open.value = false
}

function switchRangeMode(enable: boolean) {
  isRangeActive.value = enable
  hoverDate.value = null
  if (!enable && draftStart.value) {
    draftEnd.value = null
    emitSingle(draftStart.value.jy, draftStart.value.jm, draftStart.value.jd, false)
  }
}

function clearValue() {
  draftStart.value = null
  draftEnd.value = null
  hoverDate.value = null
  if (usesSplitRangeProps.value) {
    emit('update:fromValue', '')
    emit('update:toValue', '')
  }
  emit('update:modelValue', '')
  emit('change', '')
  emit('rangeChange', { from: '', to: '' })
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
        :value="modelValue || displayText"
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
        v-if="clearable && hasAnyValue && !disabled"
        type="button"
        class="pdp-clear-btn"
        aria-label="پاک کردن تاریخ"
        @click.stop="clearValue"
      >
        <X :size="13" />
      </button>
    </div>

    <div v-if="open" class="pdp-popover" role="dialog" aria-label="تقویم شمسی">
      <div v-if="allowRange && !range" class="pdp-mode-switch">
        <button
          type="button"
          class="pdp-mode-btn"
          :class="{ active: !isRangeActive }"
          @click="switchRangeMode(false)"
        >
          تک‌روز
        </button>
        <button
          type="button"
          class="pdp-mode-btn"
          :class="{ active: isRangeActive }"
          @click="switchRangeMode(true)"
        >
          بازه تاریخ
        </button>
      </div>

      <div v-if="isRangeActive" class="pdp-range-banner">
        <span v-if="draftStart && !draftEnd">
          شروع: <strong>{{ formatJalaliDisplay(draftStart.jy, draftStart.jm, draftStart.jd) }}</strong> — تاریخ پایان را انتخاب کنید
        </span>
        <span v-else-if="draftStart && draftEnd">
          از <strong>{{ formatJalaliDisplay(draftStart.jy, draftStart.jm, draftStart.jd) }}</strong>
          تا <strong>{{ formatJalaliDisplay(draftEnd.jy, draftEnd.jm, draftEnd.jd) }}</strong>
        </span>
        <span v-else>تاریخ شروع و پایان بازه را روی تقویم انتخاب کنید</span>
      </div>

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

      <div class="pdp-days" @mouseleave="hoverDate = null">
        <template v-for="cell in calendarCells" :key="cell.key">
          <span v-if="cell.day === null" class="pdp-empty" />
          <button
            v-else
            type="button"
            class="pdp-day"
            :class="{
              'is-today': cell.isToday,
              'is-selected': cell.isSelected,
              'is-range-start': cell.isRangeStart,
              'is-range-end': cell.isRangeEnd,
              'is-in-range': cell.isInRange,
              'is-friday': cell.isFriday,
            }"
            @mouseenter="onHoverDay(cell.day)"
            @click="selectDay(cell.day)"
          >
            {{ toPersianDigits(cell.day) }}
          </button>
        </template>
      </div>

      <div v-if="isRangeActive" class="pdp-presets">
        <button type="button" class="pdp-preset-chip" @click="applyPreset(0)">امروز</button>
        <button type="button" class="pdp-preset-chip" @click="applyPreset(6)">۷ روز اخیر</button>
        <button type="button" class="pdp-preset-chip" @click="applyPreset(29)">۳۰ روز اخیر</button>
        <button type="button" class="pdp-preset-chip" @click="applyCurrentMonth">این ماه</button>
      </div>

      <div v-if="enableTime" class="pdp-time-row">
        <span class="pdp-time-label"><Clock :size="13" /> {{ isRangeActive ? 'شروع / پایان:' : 'ساعت:' }}</span>
        <div class="pdp-time-col">
          <div class="pdp-time-inputs" dir="ltr">
            <select v-model.number="selectedHour" class="pdp-time-select" aria-label="ساعت شروع" @change="updateTime">
              <option v-for="h in 24" :key="h - 1" :value="h - 1">{{ toPersianDigits(pad2(h - 1)) }}</option>
            </select>
            <span class="pdp-colon">:</span>
            <select v-model.number="selectedMinute" class="pdp-time-select" aria-label="دقیقه شروع" @change="updateTime">
              <option v-for="m in [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]" :key="m" :value="m">
                {{ toPersianDigits(pad2(m)) }}
              </option>
            </select>
          </div>
          <div v-if="isRangeActive" class="pdp-time-inputs" dir="ltr">
            <select v-model.number="endHour" class="pdp-time-select" aria-label="ساعت پایان" @change="updateTime">
              <option v-for="h in 24" :key="h - 1" :value="h - 1">{{ toPersianDigits(pad2(h - 1)) }}</option>
            </select>
            <span class="pdp-colon">:</span>
            <select v-model.number="endMinute" class="pdp-time-select" aria-label="دقیقه پایان" @change="updateTime">
              <option v-for="m in [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]" :key="m" :value="m">
                {{ toPersianDigits(pad2(m)) }}
              </option>
            </select>
          </div>
        </div>
      </div>

      <div class="pdp-footer">
        <button type="button" class="pdp-action-btn" @click="pickToday">امروز</button>
        <div class="pdp-footer-end">
          <button v-if="clearable && hasAnyValue" type="button" class="pdp-action-ghost" @click="clearValue">پاک کردن</button>
          <button type="button" class="pdp-action-primary" @click="confirmSelection">تایید</button>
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
  min-width: 196px;
}

@media (max-width: 640px) {
  .pdp-compact {
    min-width: 0;
    width: 100%;
  }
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
  font-size: 0.86rem;
  font-variant-numeric: tabular-nums;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.pdp-compact .pdp-input {
  min-height: 36px;
  padding: 6px 30px 6px 26px;
  font-size: 0.8rem;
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
  width: 304px;
  max-width: calc(100vw - 24px);
  background: var(--bg-card, var(--bg-surface, #ffffff));
  border: 1px solid var(--border-strong, var(--border, rgba(148, 163, 184, 0.3)));
  border-radius: 14px;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.22);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.pdp-mode-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 3px;
  border-radius: 9px;
  background: var(--bg-subtle, var(--bg-surface-2, rgba(148, 163, 184, 0.12)));
}

.pdp-mode-btn {
  border: none;
  background: transparent;
  color: var(--text-muted, var(--text-secondary, #64748b));
  font-family: inherit;
  font-size: 0.76rem;
  font-weight: 700;
  padding: 5px 8px;
  border-radius: 7px;
  cursor: pointer;
}

.pdp-mode-btn.active {
  background: var(--primary, #0b665e);
  color: #ffffff;
}

.pdp-range-banner {
  font-size: 0.75rem;
  padding: 6px 9px;
  border-radius: 8px;
  background: var(--primary-soft, rgba(11, 102, 94, 0.1));
  color: var(--text-main, var(--text-primary, inherit));
  text-align: center;
  font-variant-numeric: tabular-nums;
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
  gap: 2px;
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

.pdp-day.is-in-range {
  background: var(--primary-soft, rgba(11, 102, 94, 0.14));
  color: var(--primary, #0b665e);
  border-radius: 4px;
}

.pdp-day.is-selected,
.pdp-day.is-range-start,
.pdp-day.is-range-end {
  background: var(--primary, #0b665e);
  border-color: var(--primary, #0b665e);
  color: #ffffff;
  font-weight: 800;
}

.pdp-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  padding-top: 4px;
}

.pdp-preset-chip {
  flex: 1;
  min-width: 60px;
  padding: 4px 6px;
  border-radius: 7px;
  border: 1px solid var(--border-color, var(--border, rgba(148, 163, 184, 0.25)));
  background: var(--bg-subtle, var(--bg-surface-2, transparent));
  color: var(--text-main, var(--text-primary, inherit));
  font-family: inherit;
  font-size: 0.72rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.pdp-preset-chip:hover {
  border-color: var(--primary, #0b665e);
  color: var(--primary, #0b665e);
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

.pdp-time-col {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-items: flex-end;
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
