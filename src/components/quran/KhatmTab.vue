<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BookCheck, BookOpen, Check, Copy, Shuffle } from 'lucide-vue-next'
import { KHATM_DUA_VERSES, KHATM_ETIQUETTE, KHATM_HADITHS, QURAN_JUZ_LIST } from '../../data/khatmQuran'
import { PublicApi } from '../../services/api'
import { appStore } from '../../stores/appStore'
import type { KhatmSummary } from '../../types'
import { formatJalaliDate, formatNumberFa } from '../../utils/format'
import { toPersianDigits } from '../../utils/jalali'

const emit = defineEmits<{
  (e: 'open-surah', surahNumber: number): void
}>()

type JuzFilter = 'all' | 'remaining' | 'covered'

const juzFilter = ref<JuzFilter>('all')
const khatmSummary = ref<KhatmSummary>({
  round_number: 1,
  completed_rounds: 0,
  total_pledges_count: 0,
  juz_counts: {},
  covered_count: 0,
  remaining_juzs: Array.from({ length: 30 }, (_, i) => i + 1),
  recent_contributions: [],
})
const selectedJuzs = ref<number[]>([])
const customReading = ref('')
const savingKhatm = ref(false)
const copiedDua = ref(false)

const khatmProgressPercent = computed(() => Math.round(((khatmSummary.value.covered_count || 0) / 30) * 100))

const filteredJuzList = computed(() => {
  if (juzFilter.value === 'all') return QURAN_JUZ_LIST
  return QURAN_JUZ_LIST.filter((item) => {
    const isCovered = (khatmSummary.value.juz_counts[String(item.juz)] || 0) > 0
    return juzFilter.value === 'covered' ? isCovered : !isCovered
  })
})

const hasPendingSelection = computed(() => selectedJuzs.value.length > 0 || customReading.value.trim().length > 0)

function toggleJuz(juzNum: number) {
  if (selectedJuzs.value.includes(juzNum)) {
    selectedJuzs.value = selectedJuzs.value.filter((n) => n !== juzNum)
  } else {
    selectedJuzs.value = [...selectedJuzs.value, juzNum].sort((a, b) => a - b)
  }
}

function pickRandomRemainingJuz() {
  const remaining = khatmSummary.value.remaining_juzs?.length
    ? khatmSummary.value.remaining_juzs.filter((n) => !selectedJuzs.value.includes(n))
    : []
  const pool = remaining.length
    ? remaining
    : QURAN_JUZ_LIST.map((j) => j.juz).filter((n) => !selectedJuzs.value.includes(n))
  if (!pool.length) return
  const pick = pool[Math.floor(Math.random() * pool.length)]
  toggleJuz(pick)
  appStore.toast(`جزء ${toPersianDigits(pick)} به انتخاب شما اضافه شد.`, 'info')
}

async function loadKhatm() {
  try {
    khatmSummary.value = await PublicApi.getKhatm()
  } catch {
    // ignore transient error
  }
}

async function submitKhatmPledge() {
  if (savingKhatm.value) return
  if (!hasPendingSelection.value) {
    appStore.toast('لطفاً حداقل یک جزء انتخاب کنید یا بخش مورد نظر برای قرائت را بنویسید.', 'error')
    return
  }
  savingKhatm.value = true
  try {
    const res = await PublicApi.pledgeKhatm({
      juz_numbers: selectedJuzs.value,
      custom_reading: customReading.value.trim(),
    })
    khatmSummary.value = res
    selectedJuzs.value = []
    customReading.value = ''
    if (res.just_completed_round) {
      appStore.toast('ماشاءالله! یک دوره کامل ختم جمعی ۳۰ جزء تکمیل شد و دور جدید آغاز گردید.', 'success')
    } else {
      appStore.toast('مشارکت قرآنی شما به صورت جمعی ثبت شد. قبول درگاه حق!', 'success')
    }
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در ثبت ختم قرآن', 'error')
  } finally {
    savingKhatm.value = false
  }
}

async function copyKhatmDua() {
  const text = [
    'دعای ختم قرآن کریم',
    ...KHATM_DUA_VERSES.flatMap((v) => [v.arabic, v.persian, '']),
  ].join('\n')
  try {
    await navigator.clipboard.writeText(text)
    copiedDua.value = true
    appStore.toast('دعای ختم قرآن کپی شد.', 'success')
    window.setTimeout(() => {
      copiedDua.value = false
    }, 1800)
  } catch {
    appStore.toast('امکان کپی خودکار وجود ندارد.', 'error')
  }
}

onMounted(() => {
  loadKhatm()
})
</script>

<template>
  <div class="khatm-wrap">
    <!-- Top Progress & Pledge Form -->
    <div class="khatm-top-grid">
      <div class="card khatm-progress-card">
        <div class="khatm-card-head">
          <div>
            <h3 style="margin: 0">پیشرفت ختم جمعی فعلی (دور {{ toPersianDigits(khatmSummary.round_number) }})</h3>
            <p class="muted small">مشارکت همگانی کاربران و مهمانان روی سرور — بدون نیاز به ثبت‌نام</p>
          </div>
          <span v-if="khatmSummary.completed_rounds > 0" class="badge badge-accent tabular">
            {{ toPersianDigits(khatmSummary.completed_rounds) }} ختم کامل‌شده
          </span>
        </div>

        <div class="khatm-big-stat">
          <strong class="tabular">
            {{ toPersianDigits(khatmSummary.covered_count) }}
            <small>/ ۳۰ جزء پوشش‌داده‌شده</small>
          </strong>
          <span class="badge tabular">{{ toPersianDigits(khatmProgressPercent) }}٪ این دور</span>
        </div>

        <div class="progress-track" style="height: 11px">
          <div class="progress-fill" :style="{ width: `${khatmProgressPercent}%` }" />
        </div>

        <div class="planner-summary">
          <div class="plan-stat">
            <span class="muted small">کل مشارکت‌های ثبت‌شده</span>
            <strong class="tabular">{{ formatNumberFa(khatmSummary.total_pledges_count) }} مشارکت</strong>
          </div>
          <div class="plan-stat">
            <span class="muted small">اجزاء باقی‌مانده این دور</span>
            <strong class="tabular">{{ toPersianDigits(khatmSummary.remaining_juzs.length) }} جزء</strong>
          </div>
        </div>

        <div v-if="khatmSummary.recent_contributions.length" class="recent-khatm-list">
          <div class="muted small" style="font-weight: 700; margin-bottom: 4px">آخرین قرائت‌های ثبت‌شده (عمومی):</div>
          <div v-for="c in khatmSummary.recent_contributions.slice(0, 5)" :key="c.id" class="recent-khatm-row">
            <span>{{ toPersianDigits(c.label) }}</span>
            <span class="muted small">{{ formatJalaliDate(c.created_at) }}</span>
          </div>
        </div>
      </div>

      <div class="card khatm-planner-card">
        <div class="planner-title">
          <BookCheck :size="19" color="var(--primary)" aria-hidden="true" />
          <h3 style="margin: 0">ثبت سهم شما در ختم جمعی</h3>
        </div>
        <p class="muted small">
          هر بخش یا جزء که قصد قرائت آن را دارید از جدول پایین انتخاب کنید یا بنویسید و ثبت نمایید:
        </p>

        <div class="niyyat-field">
          <label for="custom-khatm-reading">سوره، صفحه یا بخش دلخواه (اختیاری)</label>
          <input
            id="custom-khatm-reading"
            v-model="customReading"
            class="input"
            placeholder="مثلاً: سوره یاسین، ۵ صفحه از سوره بقره، جزء ۳۰..."
          />
        </div>

        <div v-if="selectedJuzs.length" class="selected-juz-summary">
          <span class="muted small">اجزاء انتخاب‌شده شما:</span>
          <strong>{{ selectedJuzs.map((n) => `جزء ${toPersianDigits(n)}`).join('، ') }}</strong>
        </div>

        <div class="pledge-actions">
          <button
            type="button"
            class="btn btn-primary"
            :disabled="savingKhatm"
            @click="submitKhatmPledge"
          >
            <Check :size="15" aria-hidden="true" />
            <span>{{ savingKhatm ? 'در حال ثبت...' : 'ثبت مشارکت در ختم جمعی' }}</span>
          </button>
          <button type="button" class="btn btn-outline btn-sm" @click="pickRandomRemainingJuz">
            <Shuffle :size="14" aria-hidden="true" />
            <span>انتخاب تصادفی جزء</span>
          </button>
          <button
            v-if="hasPendingSelection"
            type="button"
            class="btn btn-ghost btn-sm"
            @click="selectedJuzs = []; customReading = ''"
          >
            پاک کردن
          </button>
        </div>
      </div>
    </div>

    <!-- 30-Juz Selection Grid -->
    <div class="card">
      <div class="juz-header-bar">
        <div>
          <h3 style="margin: 0">انتخاب از بین ۳۰ جزء قرآن کریم</h3>
          <p class="muted small">روی هر جزء برای انتخاب یا لغو انتخاب خود کلیک کنید</p>
        </div>

        <div class="juz-toolbar">
          <div class="filter-pills">
            <button
              type="button"
              class="pill-btn"
              :class="{ active: juzFilter === 'all' }"
              @click="juzFilter = 'all'"
            >
              همه ({{ toPersianDigits(30) }})
            </button>
            <button
              type="button"
              class="pill-btn"
              :class="{ active: juzFilter === 'remaining' }"
              @click="juzFilter = 'remaining'"
            >
              باقی‌مانده ({{ toPersianDigits(khatmSummary.remaining_juzs.length) }})
            </button>
            <button
              type="button"
              class="pill-btn"
              :class="{ active: juzFilter === 'covered' }"
              @click="juzFilter = 'covered'"
            >
              تکمیل‌شده ({{ toPersianDigits(khatmSummary.covered_count) }})
            </button>
          </div>
        </div>
      </div>

      <div class="juz-legend">
        <span class="legend-item"><span class="legend-dot dot-selected" /> انتخاب شما</span>
        <span class="legend-item"><span class="legend-dot dot-covered" /> سهم‌گیری‌شده در این دور</span>
        <span class="legend-item"><span class="legend-dot dot-open" /> آماده انتخاب</span>
      </div>

      <div v-if="filteredJuzList.length === 0" class="empty-state" style="padding: 28px 16px">
        در این فیلتر جزئی وجود ندارد.
      </div>

      <div v-else class="juz-grid">
        <div
          v-for="item in filteredJuzList"
          :key="item.juz"
          class="juz-card"
          :class="{
            selected: selectedJuzs.includes(item.juz),
            covered: (khatmSummary.juz_counts[String(item.juz)] || 0) > 0 && !selectedJuzs.includes(item.juz),
          }"
        >
          <button
            type="button"
            class="juz-select-area"
            :aria-pressed="selectedJuzs.includes(item.juz)"
            @click="toggleJuz(item.juz)"
          >
            <div class="juz-head">
              <span class="juz-badge tabular">
                <Check v-if="selectedJuzs.includes(item.juz)" :size="14" aria-hidden="true" />
                <span v-else>{{ toPersianDigits(item.juz) }}</span>
              </span>
              <strong>{{ item.title }}</strong>
            </div>
            <div class="juz-range">{{ item.rangeLabel }}</div>
          </button>

          <div class="juz-foot">
            <span class="muted small tabular">
              <template v-if="(khatmSummary.juz_counts[String(item.juz)] || 0) > 0">
                {{ toPersianDigits(khatmSummary.juz_counts[String(item.juz)]) }} بار ثبت‌شده
              </template>
              <template v-else>آماده انتخاب</template>
            </span>
            <button
              type="button"
              class="juz-read-btn"
              @click="emit('open-surah', item.startSurah)"
            >
              <BookOpen :size="12" aria-hidden="true" />
              <span>تلاوت</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Etiquette & Hadiths -->
    <div class="khatm-info-grid">
      <div class="card">
        <h3 style="margin-top: 0">آداب و مستحبات ختم قرآن</h3>
        <div class="etiquette-list">
          <div v-for="(et, idx) in KHATM_ETIQUETTE" :key="et.title" class="etiquette-item">
            <span class="et-num tabular">{{ toPersianDigits(idx + 1) }}</span>
            <div>
              <strong>{{ et.title }}</strong>
              <p class="muted small" style="margin-top: 4px; line-height: 1.75">{{ et.text }}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 style="margin-top: 0">فضیلت ختم و تلاوت قرآن در روایات</h3>
        <div class="hadith-list">
          <blockquote v-for="h in KHATM_HADITHS" :key="h.source" class="hadith-box">
            <p>«{{ h.text }}»</p>
            <footer>— {{ h.source }}</footer>
          </blockquote>
        </div>
      </div>
    </div>

    <!-- Khatm-e-Quran Dua -->
    <div class="card surah-sheet">
      <div class="surah-head">
        <span class="badge badge-accent">پس از اتمام ختم</span>
        <h2 class="surah-arabic">دُعَاءُ خَتْمِ الْقُرْآنِ الْكَرِيمِ</h2>
        <p class="muted">دعای نورانی و مستحب پس از پایان تلاوت کل قرآن مجید</p>
        <div style="margin-top: 12px">
          <button type="button" class="btn btn-outline btn-sm" @click="copyKhatmDua">
            <Check v-if="copiedDua" :size="14" aria-hidden="true" />
            <Copy v-else :size="14" aria-hidden="true" />
            <span>{{ copiedDua ? 'کپی شد' : 'کپی متن دعای ختم' }}</span>
          </button>
        </div>
      </div>
      <div class="ayah-list">
        <div v-for="v in KHATM_DUA_VERSES" :key="v.id" class="ayah-row">
          <div class="ayah-top">
            <span class="ayah-num">فراز {{ toPersianDigits(v.id) }}</span>
          </div>
          <p class="ayah-ar">{{ v.arabic }}</p>
          <p class="ayah-fa">{{ v.persian }}</p>
        </div>
      </div>
    </div>

    <!-- Sticky Selection Bar when user picks Juzs below the fold -->
    <Teleport to="body">
      <div v-if="selectedJuzs.length" class="khatm-sticky-bar" role="region" aria-label="ثبت سریع انتخاب ختم">
        <div class="khatm-sticky-info">
          <strong>{{ toPersianDigits(selectedJuzs.length) }} جزء انتخاب شده:</strong>
          <span class="muted small">{{ selectedJuzs.map((n) => `جزء ${toPersianDigits(n)}`).join('، ') }}</span>
        </div>
        <div class="khatm-sticky-actions">
          <button type="button" class="btn btn-ghost btn-sm" @click="selectedJuzs = []">انصراف</button>
          <button type="button" class="btn btn-primary btn-sm" :disabled="savingKhatm" @click="submitKhatmPledge">
            <Check :size="15" aria-hidden="true" />
            <span>{{ savingKhatm ? 'در حال ثبت...' : 'ثبت مشارکت' }}</span>
          </button>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.khatm-wrap {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.khatm-top-grid {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 18px;
}

.khatm-progress-card,
.khatm-planner-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.khatm-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
}

.khatm-big-stat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.khatm-big-stat strong {
  font-size: 1.85rem;
  color: var(--primary);
}

.khatm-big-stat small {
  font-size: 0.95rem;
  color: var(--text-muted);
  font-weight: 600;
}

.planner-summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.plan-stat {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.recent-khatm-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px dashed var(--border-color);
}

.recent-khatm-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 0.83rem;
  padding: 6px 10px;
  border-radius: 8px;
  background: var(--bg-subtle);
  flex-wrap: wrap;
}

.planner-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.niyyat-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.84rem;
  font-weight: 600;
}

.selected-juz-summary {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--primary-soft);
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.85rem;
}

.pledge-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: auto;
}

.juz-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.juz-legend {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-bottom: 14px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.legend-dot {
  width: 11px;
  height: 11px;
  border-radius: 4px;
  border: 1px solid var(--border-strong);
}

.dot-selected {
  background: var(--primary);
  border-color: var(--primary);
}

.dot-covered {
  background: var(--success-soft);
  border-color: var(--success);
}

.dot-open {
  background: var(--bg-page);
}

.juz-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 178px), 1fr));
  gap: 10px;
}

.juz-card {
  border-radius: 12px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: border-color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
}

.juz-card:hover {
  border-color: var(--primary);
  transform: translateY(-1px);
}

.juz-card.selected {
  background: var(--primary-soft);
  border-color: var(--primary);
}

.juz-card.covered {
  border-color: color-mix(in srgb, var(--success) 45%, transparent);
  background: color-mix(in srgb, var(--success) 6%, var(--bg-page));
}

.juz-select-area {
  border: none;
  background: transparent;
  padding: 12px 12px 6px;
  text-align: right;
  color: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex: 1;
}

.juz-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
}

.juz-badge {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--primary);
  font-size: 0.78rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.juz-card.selected .juz-badge {
  background: var(--primary);
  color: #ffffff;
}

[data-theme='dark'] .juz-card.selected .juz-badge {
  color: #042f2e;
}

.juz-card.covered .juz-badge {
  background: var(--success-soft);
  color: var(--success);
}

.juz-range {
  font-size: 0.78rem;
  color: var(--text-muted);
  line-height: 1.5;
}

.juz-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 12px 10px;
  gap: 6px;
}

.juz-read-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: transparent;
  color: var(--primary);
  font-size: 0.77rem;
  font-weight: 700;
  cursor: pointer;
  padding: 3px 7px;
  border-radius: 6px;
}

.juz-read-btn:hover {
  background: color-mix(in srgb, var(--primary) 12%, transparent);
}

.khatm-info-grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 18px;
}

.etiquette-list,
.hadith-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.etiquette-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.et-num {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--primary-soft);
  color: var(--primary);
  font-weight: 800;
  font-size: 0.8rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.hadith-box {
  margin: 0;
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border-right: 3px solid var(--accent);
}

.hadith-box p {
  margin: 0 0 8px;
  line-height: 1.85;
  font-size: 0.94rem;
}

.hadith-box footer {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--primary);
}

.surah-sheet {
  padding: 26px;
}

.surah-head {
  text-align: center;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 20px;
}

.surah-arabic {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: clamp(1.6rem, 2.8vw, 2rem);
  margin: 10px 0 4px;
  color: var(--primary);
}

.ayah-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ayah-row {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
}

.ayah-top {
  margin-bottom: 10px;
}

.ayah-num {
  padding: 3px 10px;
  border-radius: 99px;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.78rem;
  font-weight: 700;
}

.ayah-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.42rem;
  line-height: 2.25;
  margin: 0 0 8px;
  color: var(--text-main);
}

.ayah-fa {
  margin: 0;
  font-size: 0.94rem;
  color: var(--text-muted);
  line-height: 1.9;
}

/* Sticky bottom submit bar */
.khatm-sticky-bar {
  position: fixed;
  bottom: 14px;
  inset-inline: 0;
  margin-inline: auto;
  width: min(760px, calc(100vw - 24px));
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 11px 16px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--bg-card) 94%, transparent);
  backdrop-filter: blur(14px);
  border: 1px solid color-mix(in srgb, var(--primary) 35%, var(--border-color));
  box-shadow: var(--shadow-md);
}

.khatm-sticky-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 0.86rem;
}

.khatm-sticky-actions {
  display: inline-flex;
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

@media (max-width: 860px) {
  .khatm-top-grid,
  .khatm-info-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .juz-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .surah-sheet {
    padding: 18px 14px;
  }
}
</style>
