<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  LayoutList,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Search,
  Volume2,
  X,
} from 'lucide-vue-next'
import { QURAN_JUZ_LIST } from '../../data/khatmQuran'
import { PublicApi } from '../../services/api'
import { appStore } from '../../stores/appStore'
import { audioStore } from '../../stores/audioStore'
import type { QuranAyah, QuranPageDetail, QuranSurahDetail, QuranSurahMeta } from '../../types'
import { toPersianDigits } from '../../utils/jalali'

const props = defineProps<{
  surahs: QuranSurahMeta[]
  externalSurahTrigger?: { surah: number; seq: number } | null
}>()

const route = useRoute()

type QuranMode = 'surah' | 'page'
type ReadingStyle = 'cards' | 'mushaf'
type AudioPlayMode = 'arabic' | 'both' | 'translation'
type PlayingStage = 'arabic' | 'translation'

interface QuranBookmark {
  mode: QuranMode
  surah: number
  page: number
  ayahInSurah?: number
  surahName?: string
  updatedAt: number
}

const PREFS_KEY = 'nedayemasjed_quran_prefs_v1'
const BOOKMARK_KEY = 'nedayemasjed_quran_bookmark_v1'

const QUICK_SURAHS = [
  { number: 1, label: 'حمد' },
  { number: 36, label: 'یس' },
  { number: 55, label: 'الرحمن' },
  { number: 56, label: 'واقعه' },
  { number: 67, label: 'ملک' },
  { number: 97, label: 'قدر' },
  { number: 112, label: 'توحید' },
]

const RECITERS = [
  { id: 'ar.alafasy', label: 'مشاری راشد العفاسی' },
  { id: 'ar.abdulbasitmurattal', label: 'عبدالباسط عبدالصمد (مرتل)' },
  { id: 'ar.minshawi', label: 'محمد صدیق منشاوی' },
  { id: 'ar.husary', label: 'محمود خلیل الحصری' },
  { id: 'ar.parhizgar', label: 'شهریار پرهیزگار' },
  { id: 'ar.mahermuaiqly', label: 'ماهر المعیقلی' },
]

const translationEdition = 'fa.makarem'
const quranMode = ref<QuranMode>('surah')
const readingStyle = ref<ReadingStyle>('cards')
const selectedSurahNum = ref(1)
const selectedPageNum = ref(1)
const pageInput = ref(1)
const juzJumpVal = ref('')
const selectedReciter = ref('ar.alafasy')
const audioPlayMode = ref<AudioPlayMode>('arabic')
const fontSize = ref(25)
const showQuranTranslation = ref(true)

const surahSearch = ref('')
const surahPickerOpen = ref(false)
const surahDetail = ref<QuranSurahDetail | null>(null)
const pageDetail = ref<QuranPageDetail | null>(null)
const loadingQuran = ref(true)
const copiedAyahIdx = ref<number | null>(null)
const savedBookmark = ref<QuranBookmark | null>(null)

// Derive active Quran audio state from global audioStore
const isCurrentViewPlaying = computed(() => {
  const q = audioStore.quran
  if (!q || audioStore.track?.type !== 'quran') return false
  if (quranMode.value === 'page') {
    return q.mode === 'page' && q.pageNumber === selectedPageNum.value
  }
  return q.mode === 'surah' && q.surahNumber === selectedSurahNum.value
})

const showBismillahBanner = computed(() => {
  if (quranMode.value !== 'surah' || !surahDetail.value) return false
  return surahDetail.value.number !== 1 && surahDetail.value.number !== 9
})

const bismillahOffset = computed(() => (showBismillahBanner.value ? 1 : 0))

const playingAyahIdx = computed<number | null>(() => {
  if (!isCurrentViewPlaying.value || !audioStore.quran) return null
  const idx = audioStore.quran.ayahIndex - bismillahOffset.value
  return idx >= 0 ? idx : null
})

const isBismillahPlaying = computed(
  () => isCurrentViewPlaying.value && showBismillahBanner.value && audioStore.quran?.ayahIndex === 0 && audioStore.isPlaying,
)

const playingStage = computed<PlayingStage>(() =>
  isCurrentViewPlaying.value && audioStore.quran ? audioStore.quran.stage : 'arabic',
)
const isAudioPlaying = computed(() => isCurrentViewPlaying.value && audioStore.isPlaying)

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (typeof parsed.fontSize === 'number') fontSize.value = Math.min(38, Math.max(18, parsed.fontSize))
      if (typeof parsed.showTranslation === 'boolean') showQuranTranslation.value = parsed.showTranslation
      if (parsed.readingStyle === 'cards' || parsed.readingStyle === 'mushaf') readingStyle.value = parsed.readingStyle
      if (parsed.reciter && RECITERS.some((r) => r.id === parsed.reciter)) selectedReciter.value = parsed.reciter
      if (parsed.audioMode === 'arabic' || parsed.audioMode === 'both' || parsed.audioMode === 'translation') {
        audioPlayMode.value = parsed.audioMode
      }
    }
    const bm = localStorage.getItem(BOOKMARK_KEY)
    if (bm) {
      savedBookmark.value = JSON.parse(bm) as QuranBookmark
    }
  } catch {
    // ignore storage failures
  }
}

function savePrefs() {
  try {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        fontSize: fontSize.value,
        showTranslation: showQuranTranslation.value,
        readingStyle: readingStyle.value,
        reciter: selectedReciter.value,
        audioMode: audioPlayMode.value,
      }),
    )
  } catch {
    // ignore
  }
}

watch([fontSize, showQuranTranslation, readingStyle, selectedReciter, audioPlayMode], savePrefs)
watch(audioPlayMode, (mode) => {
  if (audioStore.quran) {
    audioStore.setQuranPlayMode(mode)
  }
})

const filteredSurahs = computed(() => {
  const q = surahSearch.value.trim().toLowerCase()
  if (!q) return props.surahs
  return props.surahs.filter(
    (s) =>
      s.name.toLowerCase().includes(q) ||
      s.persianName.toLowerCase().includes(q) ||
      String(s.number) === q ||
      toPersianDigits(s.number) === q,
  )
})

const currentSurahMeta = computed(() => props.surahs.find((s) => s.number === selectedSurahNum.value) || null)

const BISMILLAH_PREFIX_RE =
  /^ب[\u064B-\u065F\u0670]*س[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*\s+[\u0627\u0671]ل[\u064B-\u065F\u0670]*ل[\u064B-\u065F\u0670]*ه[\u064B-\u065F\u0670]*\s+[\u0627\u0671]ل[\u064B-\u065F\u0670]*ر[\u064B-\u065F\u0670]*ح[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*ن[\u064B-\u065F\u0670]*\s+[\u0627\u0671]ل[\u064B-\u065F\u0670]*ر[\u064B-\u065F\u0670]*ح[\u064B-\u065F\u0670]*ي[\u064B-\u065F\u0670]*م[\u064B-\u065F\u0670]*\s*/u

const activeAyahs = computed<QuranAyah[]>(() => {
  if (quranMode.value === 'page') return pageDetail.value?.ayahs || []
  const raw = surahDetail.value?.ayahs || []
  const surahNum = surahDetail.value?.number
  if (!surahNum || surahNum === 1 || surahNum === 9) return raw
  return raw.map((a, i) =>
    i === 0 && a.numberInSurah === 1
      ? { ...a, arabic: a.arabic.replace(BISMILLAH_PREFIX_RE, '').trimStart() }
      : a,
  )
})

const hasActiveAudio = computed(() => activeAyahs.value.some((a) => Boolean(a.audio || a.translationAudio)))
const activeReciterLabel = computed(() => RECITERS.find((r) => r.id === selectedReciter.value)?.label || '')

function resolveBismillahAudioUrl(): string {
  if (surahDetail.value?.bismillahAudio) return surahDetail.value.bismillahAudio
  const reciter = selectedReciter.value
  if (reciter === 'ar.minshawi') return 'https://cdn.islamic.network/quran/audio/128/ar.minshawi/1.mp3'
  if (reciter === 'ar.parhizgar') return 'https://cdn.islamic.network/quran/audio/48/ar.parhizgar/1.mp3'
  return `https://cdn.islamic.network/quran/audio/64/${reciter}/1.mp3`
}

const playbackQueue = computed<QuranAyah[]>(() => {
  if (!showBismillahBanner.value) return activeAyahs.value
  return [
    {
      numberInSurah: 0,
      surahNumber: selectedSurahNum.value,
      arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
      translation: 'به نام خداوند بخشنده بخشایشگر',
      audio: resolveBismillahAudioUrl(),
      translationAudio:
        surahDetail.value?.bismillahTranslationAudio ||
        'https://everyayah.com/data/translations/Makarem_Kabiri_16Kbps/001001.mp3',
    },
    ...activeAyahs.value,
  ]
})

function bookmarkPosition(ayah?: QuranAyah) {
  const surahTitle =
    ayah?.surahName?.replace('سُورَةُ ', '') ||
    surahDetail.value?.persianName ||
    currentSurahMeta.value?.persianName ||
    `سوره ${toPersianDigits(selectedSurahNum.value)}`

  const bm: QuranBookmark = {
    mode: quranMode.value,
    surah: ayah?.surahNumber || selectedSurahNum.value,
    page: selectedPageNum.value,
    ayahInSurah: ayah?.numberInSurah,
    surahName: surahTitle,
    updatedAt: Date.now(),
  }
  savedBookmark.value = bm
  try {
    localStorage.setItem(BOOKMARK_KEY, JSON.stringify(bm))
  } catch {
    // ignore
  }
  appStore.toast(
    ayah
      ? `آیه ${toPersianDigits(ayah.numberInSurah)} از سوره ${surahTitle} نشانه‌گذاری شد.`
      : quranMode.value === 'page'
        ? `صفحه ${toPersianDigits(selectedPageNum.value)} نشانه‌گذاری شد.`
        : `سوره ${surahTitle} نشانه‌گذاری شد.`,
    'success',
  )
}

function isAyahBookmarked(ayah: QuranAyah): boolean {
  if (!savedBookmark.value || !savedBookmark.value.ayahInSurah) return false
  const surahNum = ayah.surahNumber || selectedSurahNum.value
  return savedBookmark.value.surah === surahNum && savedBookmark.value.ayahInSurah === ayah.numberInSurah
}

async function resumeBookmark() {
  if (!savedBookmark.value) return
  const bm = savedBookmark.value
  if (bm.mode === 'page') {
    quranMode.value = 'page'
    await loadPage(bm.page)
  } else {
    quranMode.value = 'surah'
    await loadSurah(bm.surah)
  }
  if (bm.ayahInSurah) {
    await nextTick()
    const idx = activeAyahs.value.findIndex(
      (a) => a.numberInSurah === bm.ayahInSurah && (!a.surahNumber || a.surahNumber === bm.surah),
    )
    if (idx !== -1) {
      document.getElementById(`ayah-row-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }
}

async function copyAyah(ayah: QuranAyah, idx: number) {
  const surahName =
    ayah.surahName?.replace('سُورَةُ ', '') || surahDetail.value?.persianName || surahDetail.value?.name || ''
  const parts = [ayah.arabic]
  if (ayah.translation) parts.push(ayah.translation)
  parts.push(`— سوره ${surahName}، آیه ${toPersianDigits(ayah.numberInSurah)}`)
  try {
    await navigator.clipboard.writeText(parts.join('\n'))
    copiedAyahIdx.value = idx
    appStore.toast('متن آیه کپی شد.', 'success')
    setTimeout(() => {
      if (copiedAyahIdx.value === idx) copiedAyahIdx.value = null
    }, 1800)
  } catch {
    appStore.toast('امکان کپی خودکار وجود ندارد.', 'error')
  }
}

function getAyahSpanClass(ayah: QuranAyah): string {
  const arLen = ayah.arabic?.length || 0
  const faLen = showQuranTranslation.value ? ayah.translation?.length || 0 : 0
  if (arLen <= 75 && faLen <= 115) return 'ayah-span-sm'
  if (arLen <= 165 && faLen <= 230) return 'ayah-span-md'
  return 'ayah-span-full'
}

function scrollToReaderTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function resolveStageUrl(ayah: QuranAyah, stage: PlayingStage): string {
  return stage === 'translation' ? ayah.translationAudio || '' : ayah.audio || ''
}

function currentSurahDisplayTitle(): string {
  return (
    surahDetail.value?.persianName ||
    currentSurahMeta.value?.persianName ||
    surahDetail.value?.name ||
    `سوره ${toPersianDigits(selectedSurahNum.value)}`
  )
}

async function playQueueIndex(queueIdx: number, stageOverride?: PlayingStage) {
  await audioStore.playQuranAyah(
    {
      mode: quranMode.value,
      surahNumber: selectedSurahNum.value,
      pageNumber: selectedPageNum.value,
      surahTitle: quranMode.value === 'page' ? `صفحه ${toPersianDigits(selectedPageNum.value)}` : `سوره ${currentSurahDisplayTitle()}`,
      reciterLabel: activeReciterLabel.value,
      ayahs: playbackQueue.value,
      ayahIndex: queueIdx,
      playMode: audioPlayMode.value,
      autoAdvance: true,
    },
    stageOverride,
  )
  const displayIdx = queueIdx - bismillahOffset.value
  if (displayIdx >= 0) {
    document.getElementById(`ayah-row-${displayIdx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
}

async function playBismillah() {
  if (!showBismillahBanner.value) return
  await playQueueIndex(0)
}

async function playAyahAtIndex(idx: number, stageOverride?: PlayingStage) {
  await playQueueIndex(idx + bismillahOffset.value, stageOverride)
}

async function toggleAyahAudio(idx: number) {
  await playAyahAtIndex(idx, 'arabic')
}

async function toggleAyahTranslationAudio(idx: number) {
  await playAyahAtIndex(idx, 'translation')
}

async function playAllActiveAyahs() {
  if (isAudioPlaying.value) {
    audioStore.stop()
    return
  }
  const startStage: PlayingStage = audioPlayMode.value === 'translation' ? 'translation' : 'arabic'
  const firstQueueIdx = playbackQueue.value.findIndex((a) => Boolean(resolveStageUrl(a, startStage)))
  if (firstQueueIdx !== -1) {
    await playQueueIndex(firstQueueIdx, startStage)
  }
}

watch(playingAyahIdx, (idx) => {
  if (idx !== null) {
    document.getElementById(`ayah-row-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
})

async function loadSurah(num: number) {
  loadingQuran.value = true
  quranMode.value = 'surah'
  selectedSurahNum.value = num
  surahPickerOpen.value = false
  try {
    surahDetail.value = await PublicApi.getQuranSurah(num, translationEdition, selectedReciter.value)
  } finally {
    loadingQuran.value = false
  }
}

async function loadPage(pageNum: number) {
  const safePage = Math.max(1, Math.min(604, Math.floor(pageNum) || 1))
  loadingQuran.value = true
  quranMode.value = 'page'
  selectedPageNum.value = safePage
  pageInput.value = safePage
  try {
    pageDetail.value = await PublicApi.getQuranPage(safePage, translationEdition, selectedReciter.value)
  } finally {
    loadingQuran.value = false
  }
}

function reloadCurrentQuran() {
  if (quranMode.value === 'page') {
    loadPage(selectedPageNum.value)
  } else {
    loadSurah(selectedSurahNum.value)
  }
}

function switchQuranMode(mode: QuranMode) {
  if (quranMode.value === mode) return
  quranMode.value = mode
  if (mode === 'page' && !pageDetail.value) {
    loadPage(selectedPageNum.value)
  } else if (mode === 'surah' && !surahDetail.value) {
    loadSurah(selectedSurahNum.value)
  }
}

function jumpToJuzStartPage(juzNum: number) {
  if (!juzNum) return
  const approxPage = juzNum === 1 ? 1 : (juzNum - 1) * 20 + 2
  juzJumpVal.value = ''
  loadPage(approxPage)
}

watch(
  () => props.externalSurahTrigger,
  (val) => {
    if (val && val.surah >= 1 && val.surah <= 114) {
      loadSurah(val.surah)
    }
  },
  { deep: true },
)

function scrollToAyahByIndex(idx: number) {
  nextTick(() => {
    window.requestAnimationFrame(() => {
      document.getElementById(`ayah-row-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    })
  })
}

async function restoreFromAudioOrQuery() {
  const q = audioStore.quran
  const qMode = String(route.query.mode || '')
  const qSurah = Number(route.query.surah || 0)
  const qPage = Number(route.query.page || 0)
  const qAyah = Number(route.query.ayah || 0)
  const qIdxRaw = route.query.idx !== undefined ? Number(route.query.idx) : NaN

  // Priority 1: explicit query params or active audioStore quran context
  if (qMode === 'page' && qPage >= 1 && qPage <= 604) {
    if (quranMode.value !== 'page' || pageDetail.value?.page !== qPage) {
      await loadPage(qPage)
    }
    if (q && q.mode === 'page' && q.pageNumber === qPage) {
      scrollToAyahByIndex(q.ayahIndex)
    } else if (Number.isInteger(qIdxRaw) && qIdxRaw >= 0 && qIdxRaw < activeAyahs.value.length) {
      scrollToAyahByIndex(qIdxRaw)
    } else if (qAyah > 0) {
      const idx = activeAyahs.value.findIndex((a) => a.numberInSurah === qAyah)
      if (idx !== -1) scrollToAyahByIndex(idx)
    }
    return
  }

  if (qSurah >= 1 && qSurah <= 114) {
    if (quranMode.value !== 'surah' || surahDetail.value?.number !== qSurah) {
      await loadSurah(qSurah)
    }
    if (q && q.mode === 'surah' && q.surahNumber === qSurah) {
      const displayIdx = q.ayahIndex - bismillahOffset.value
      if (displayIdx >= 0) scrollToAyahByIndex(displayIdx)
    } else if (qAyah > 0) {
      const idx = activeAyahs.value.findIndex((a) => a.numberInSurah === qAyah)
      if (idx !== -1) scrollToAyahByIndex(idx)
    }
    return
  }

  // Fallback: restore directly from active audioStore.quran if triggered via player click
  if (q && audioStore.track?.type === 'quran') {
    if (q.mode === 'page') {
      if (quranMode.value !== 'page' || pageDetail.value?.page !== q.pageNumber) {
        await loadPage(q.pageNumber)
      }
      scrollToAyahByIndex(q.ayahIndex)
    } else {
      if (quranMode.value !== 'surah' || surahDetail.value?.number !== q.surahNumber) {
        await loadSurah(q.surahNumber)
      }
      const displayIdx = q.ayahIndex - bismillahOffset.value
      if (displayIdx >= 0) scrollToAyahByIndex(displayIdx)
    }
  }
}

watch(
  () => [route.query.mode, route.query.surah, route.query.page, route.query.ayah, route.query.idx],
  () => {
    if (route.query.surah || route.query.mode === 'page') {
      restoreFromAudioOrQuery()
    }
  },
)

watch(
  () => audioStore.restoreSeq,
  () => {
    if (audioStore.track?.type === 'quran') {
      restoreFromAudioOrQuery()
    }
  },
)

onMounted(async () => {
  loadPrefs()
  const extSurah = props.externalSurahTrigger?.surah
  if (extSurah && extSurah >= 1 && extSurah <= 114) {
    await loadSurah(extSurah)
    return
  }
  if (route.query.surah || (route.query.mode === 'page' && route.query.page)) {
    await restoreFromAudioOrQuery()
    return
  }
  await loadSurah(selectedSurahNum.value)
})

defineExpose({ loadSurah })
</script>

<template>
  <div class="quran-reader-wrap">
    <!-- Bookmark Resume Strip -->
    <div v-if="savedBookmark" class="resume-bar">
      <div class="resume-info">
        <Bookmark :size="16" class="resume-ico" aria-hidden="true" />
        <span>
          آخرین نشان شما:
          <strong>
            <template v-if="savedBookmark.mode === 'page'">صفحه {{ toPersianDigits(savedBookmark.page) }}</template>
            <template v-else>سوره {{ savedBookmark.surahName }}</template>
            <template v-if="savedBookmark.ayahInSurah"> — آیه {{ toPersianDigits(savedBookmark.ayahInSurah) }}</template>
          </strong>
        </span>
      </div>
      <div class="resume-actions">
        <button type="button" class="btn btn-primary btn-sm" @click="resumeBookmark">
          ادامه تلاوت
        </button>
        <button
          type="button"
          class="btn btn-ghost btn-sm"
          aria-label="حذف نشان"
          @click="savedBookmark = null"
        >
          <X :size="15" aria-hidden="true" />
        </button>
      </div>
    </div>

    <!-- Compact Control Deck -->
    <div class="card quran-controls-card">
      <div class="mode-switch-row">
        <div class="mode-switch" role="group" aria-label="نحوه نمایش قرآن کریم">
          <button
            type="button"
            class="mode-switch-btn"
            :class="{ active: quranMode === 'surah' }"
            :aria-pressed="quranMode === 'surah'"
            @click="switchQuranMode('surah')"
          >
            بر اساس سوره (۱۱۴)
          </button>
          <button
            type="button"
            class="mode-switch-btn"
            :class="{ active: quranMode === 'page' }"
            :aria-pressed="quranMode === 'page'"
            @click="switchQuranMode('page')"
          >
            صفحه مصحف (۶۰۴)
          </button>
        </div>

        <div class="quran-reading-tools">
          <div class="style-toggle" role="group" aria-label="حالت چیدمان آیات">
            <button
              type="button"
              class="style-toggle-btn"
              :class="{ active: readingStyle === 'cards' }"
              :aria-pressed="readingStyle === 'cards'"
              title="نمایش آیه به آیه با ترجمه"
              @click="readingStyle = 'cards'"
            >
              <LayoutList :size="14" aria-hidden="true" />
              <span>آیه‌ای</span>
            </button>
            <button
              type="button"
              class="style-toggle-btn"
              :class="{ active: readingStyle === 'mushaf' }"
              :aria-pressed="readingStyle === 'mushaf'"
              title="نمایش پیوسته مصحف"
              @click="readingStyle = 'mushaf'"
            >
              <ScrollText :size="14" aria-hidden="true" />
              <span>مصحف پیوسته</span>
            </button>
          </div>

          <div class="zoom-row">
            <button
              type="button"
              class="btn btn-outline btn-sm tool-icon-btn"
              aria-label="کاهش اندازه خط عربی"
              @click="fontSize = Math.max(18, fontSize - 2)"
            >
              A-
            </button>
            <span class="tabular muted small font-size-label">{{ toPersianDigits(fontSize) }}</span>
            <button
              type="button"
              class="btn btn-outline btn-sm tool-icon-btn"
              aria-label="افزایش اندازه خط عربی"
              @click="fontSize = Math.min(38, fontSize + 2)"
            >
              A+
            </button>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              :aria-pressed="showQuranTranslation"
              @click="showQuranTranslation = !showQuranTranslation"
            >
              <Eye v-if="showQuranTranslation" :size="14" aria-hidden="true" />
              <EyeOff v-else :size="14" aria-hidden="true" />
              <span>{{ showQuranTranslation ? 'ترجمه روشن' : 'بدون ترجمه' }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Quick Surah Chips -->
      <div v-if="quranMode === 'surah'" class="quick-surahs-row" aria-label="دسترسی سریع سوره‌های پرکاربرد">
        <span class="quick-label muted small">سوره‌های منتخب:</span>
        <div class="quick-chips">
          <button
            v-for="qs in QUICK_SURAHS"
            :key="qs.number"
            type="button"
            class="quick-chip"
            :class="{ active: selectedSurahNum === qs.number }"
            @click="loadSurah(qs.number)"
          >
            {{ qs.label }}
          </button>
        </div>
      </div>

      <div class="controls-bar">
        <!-- Surah Selector with Searchable Drawer Trigger -->
        <div v-if="quranMode === 'surah'" class="control-item">
          <label for="quran-surah-select">انتخاب سوره</label>
          <div class="surah-select-wrap">
            <select
              id="quran-surah-select"
              class="select"
              :value="selectedSurahNum"
              @change="loadSurah(Number(($event.target as HTMLSelectElement).value))"
            >
              <option v-for="s in surahs" :key="s.number" :value="s.number">
                {{ toPersianDigits(s.number) }}. {{ s.name }} ({{ toPersianDigits(s.ayahCount) }} آیه)
              </option>
            </select>
            <button
              type="button"
              class="btn btn-outline btn-sm search-surah-btn"
              :aria-expanded="surahPickerOpen"
              title="جستجوی سوره"
              @click="surahPickerOpen = !surahPickerOpen"
            >
              <Search :size="15" aria-hidden="true" />
              <span>فهرست</span>
            </button>
          </div>
        </div>

        <!-- Page Stepper & Juz Quick Jump -->
        <div v-else class="control-item">
          <label for="quran-page-input">صفحه مصحف (۱ تا ۶۰۴)</label>
          <div class="page-stepper">
            <button
              type="button"
              class="btn btn-outline btn-sm"
              aria-label="صفحه قبلی"
              :disabled="selectedPageNum <= 1"
              @click="loadPage(selectedPageNum - 1)"
            >
              <ChevronRight :size="15" aria-hidden="true" />
            </button>
            <input
              id="quran-page-input"
              v-model.number="pageInput"
              type="number"
              min="1"
              max="604"
              class="input page-num-input tabular"
              dir="ltr"
              @keyup.enter="loadPage(pageInput)"
              @change="loadPage(pageInput)"
            />
            <button
              type="button"
              class="btn btn-outline btn-sm"
              aria-label="صفحه بعدی"
              :disabled="selectedPageNum >= 604"
              @click="loadPage(selectedPageNum + 1)"
            >
              <ChevronLeft :size="15" aria-hidden="true" />
            </button>
            <select
              v-model="juzJumpVal"
              class="select juz-jump-select"
              aria-label="پرش به ابتدای جزء"
              @change="jumpToJuzStartPage(Number(juzJumpVal))"
            >
              <option value="" disabled>پرش به جزء...</option>
              <option v-for="j in QURAN_JUZ_LIST" :key="j.juz" :value="j.juz">
                جزء {{ toPersianDigits(j.juz) }}
              </option>
            </select>
          </div>
        </div>

        <div class="control-item">
          <label for="quran-reciter-select">قاری تلاوت</label>
          <select id="quran-reciter-select" v-model="selectedReciter" class="select" @change="reloadCurrentQuran">
            <option v-for="r in RECITERS" :key="r.id" :value="r.id">{{ r.label }}</option>
          </select>
        </div>

        <div class="control-item">
          <label for="quran-audio-mode-select">حالت پخش و ترجمه گویا</label>
          <select id="quran-audio-mode-select" v-model="audioPlayMode" class="select">
            <option value="arabic">فقط تلاوت عربی</option>
            <option value="both">تلاوت عربی + ترجمه گویا (مکارم - کبیری)</option>
            <option value="translation">فقط ترجمه گویا (مکارم - کبیری)</option>
          </select>
        </div>
      </div>

      <!-- Collapsible Searchable Surah Directory -->
      <div v-if="surahPickerOpen && quranMode === 'surah'" class="surah-directory">
        <div class="surah-dir-head">
          <div class="search-inline">
            <Search :size="15" class="search-ico" aria-hidden="true" />
            <input
              v-model="surahSearch"
              class="input search-inp"
              placeholder="جستجوی نام یا شماره سوره (مثلاً: یاسین، رحمن، ۱۸)..."
            />
          </div>
          <button type="button" class="btn btn-ghost btn-sm" @click="surahPickerOpen = false">
            <X :size="16" aria-hidden="true" />
          </button>
        </div>
        <div class="surah-dir-grid">
          <button
            v-for="s in filteredSurahs"
            :key="s.number"
            type="button"
            class="surah-dir-item"
            :class="{ active: s.number === selectedSurahNum }"
            @click="loadSurah(s.number)"
          >
            <span class="surah-dir-num tabular">{{ toPersianDigits(s.number) }}</span>
            <span class="surah-dir-copy">
              <strong>{{ s.name }}</strong>
              <small>{{ toPersianDigits(s.ayahCount) }} آیه · {{ s.revelationType }}</small>
            </span>
          </button>
        </div>
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="loadingQuran" class="card quran-loading-card">
      <div class="skeleton" style="height: 84px; margin-bottom: 18px" />
      <div class="skeleton" style="height: 110px; margin-bottom: 12px" />
      <div class="skeleton" style="height: 110px; margin-bottom: 12px" />
      <div class="skeleton" style="height: 110px" />
    </div>

    <!-- Quran Sheet -->
    <div
      v-else-if="(quranMode === 'surah' && surahDetail) || (quranMode === 'page' && pageDetail)"
      class="card surah-sheet"
    >
      <!-- Surah Header -->
      <div v-if="quranMode === 'surah' && surahDetail" class="surah-head">
        <div class="dua-badges">
          <span class="badge">سوره {{ toPersianDigits(surahDetail.number) }}</span>
          <span v-if="currentSurahMeta?.revelationType" class="badge badge-neutral">{{ currentSurahMeta.revelationType }}</span>
          <span class="badge badge-neutral">{{ toPersianDigits(surahDetail.ayahs.length) }} آیه</span>
          <span class="badge badge-accent">ترجمه آیت‌الله مکارم شیرازی</span>
        </div>
        <h2 class="surah-arabic">{{ surahDetail.name }}</h2>
        <p class="muted">{{ surahDetail.persianName }} · قاری: {{ activeReciterLabel }}</p>

        <div class="surah-head-actions">
          <button
            v-if="hasActiveAudio"
            type="button"
            class="btn btn-sm"
            :class="isAudioPlaying ? 'btn-outline' : 'btn-primary'"
            @click="playAllActiveAyahs"
          >
            <Pause v-if="isAudioPlaying" :size="15" aria-hidden="true" />
            <Play v-else :size="15" aria-hidden="true" />
            <span>{{ isAudioPlaying ? 'توقف پخش سوره' : 'پخش کل سوره' }}</span>
          </button>
          <button type="button" class="btn btn-outline btn-sm" @click="bookmarkPosition()">
            <Bookmark :size="14" aria-hidden="true" />
            <span>نشانه‌گذاری سوره</span>
          </button>
        </div>

        <button
          v-if="showBismillahBanner"
          type="button"
          class="bismillah-ornament"
          :class="{ 'is-playing-bismillah': isBismillahPlaying }"
          aria-label="پخش یا توقف بسم الله الرحمن الرحیم"
          @click="playBismillah"
        >
          <span>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>
          <span class="bismillah-play-badge" aria-hidden="true">
            <Pause v-if="isBismillahPlaying" :size="14" />
            <Play v-else :size="14" />
          </span>
        </button>
      </div>

      <!-- Page Header -->
      <div v-else-if="quranMode === 'page' && pageDetail" class="surah-head">
        <div class="dua-badges">
          <span class="badge">صفحه {{ toPersianDigits(pageDetail.page) }} از ۶۰۴</span>
          <span class="badge badge-neutral">جزء {{ toPersianDigits(pageDetail.juz) }}</span>
          <span class="badge badge-neutral">{{ toPersianDigits(pageDetail.ayahs.length) }} آیه</span>
          <span class="badge badge-accent">ترجمه آیت‌الله مکارم شیرازی</span>
        </div>
        <h2 class="surah-arabic">صفحه {{ toPersianDigits(pageDetail.page) }} مصحف شریف</h2>
        <p class="muted">{{ pageDetail.surahNames.join(' · ') }} — {{ activeReciterLabel }}</p>
        <div class="surah-head-actions">
          <button
            v-if="hasActiveAudio"
            type="button"
            class="btn btn-sm"
            :class="isAudioPlaying ? 'btn-outline' : 'btn-primary'"
            @click="playAllActiveAyahs"
          >
            <Pause v-if="isAudioPlaying" :size="15" aria-hidden="true" />
            <Play v-else :size="15" aria-hidden="true" />
            <span>{{ isAudioPlaying ? 'توقف پخش صفحه' : 'پخش کل صفحه' }}</span>
          </button>
          <button type="button" class="btn btn-outline btn-sm" @click="bookmarkPosition()">
            <Bookmark :size="14" aria-hidden="true" />
            <span>نشانه‌گذاری صفحه</span>
          </button>
        </div>
      </div>

      <!-- Continuous Reading Mode (Each Ayah with Translation directly beneath, multi-ayah rows for short verses) -->
      <div v-if="readingStyle === 'mushaf'" class="mushaf-sahifa-flow">
        <template
          v-for="(ayah, idx) in activeAyahs"
          :key="`m-${ayah.surahNumber || selectedSurahNum}-${ayah.numberInSurah}-${idx}`"
        >
          <div
            v-if="quranMode === 'page' && ayah.surahName && (idx === 0 || ayah.surahNumber !== activeAyahs[idx - 1]?.surahNumber)"
            class="page-surah-divider"
          >
            <span class="page-surah-divider-title">{{ ayah.surahName }}</span>
          </div>

          <div
            :id="`ayah-row-${idx}`"
            class="mushaf-verse-unit"
            :class="[getAyahSpanClass(ayah), { 'is-playing-row': playingAyahIdx === idx }]"
            role="button"
            tabindex="0"
            :title="`پخش یا توقف آیه ${toPersianDigits(ayah.numberInSurah)}`"
            @click="ayah.audio ? toggleAyahAudio(idx) : undefined"
            @keydown.enter.prevent="ayah.audio ? toggleAyahAudio(idx) : undefined"
          >
            <p class="mushaf-verse-ar" :style="{ fontSize: `${fontSize}px` }">
              {{ ayah.arabic }}
              <span class="mushaf-medallion">﴿{{ toPersianDigits(ayah.numberInSurah) }}﴾</span>
            </p>
            <p
              v-if="showQuranTranslation && ayah.translation"
              class="verse-fa-below"
              :class="{ 'is-playing-fa': playingAyahIdx === idx && playingStage === 'translation' }"
            >
              <span class="verse-fa-num tabular">({{ toPersianDigits(ayah.numberInSurah) }})</span>
              {{ ayah.translation }}
            </p>
          </div>
        </template>
      </div>

      <!-- Card-by-Card Verse Mode (Sahifa-style translation under each Ayah + multi-ayah rows) -->
      <div v-else class="ayah-list">
        <template
          v-for="(ayah, idx) in activeAyahs"
          :key="`${ayah.surahNumber || selectedSurahNum}-${ayah.numberInSurah}-${idx}`"
        >
          <div
            v-if="quranMode === 'page' && ayah.surahName && (idx === 0 || ayah.surahNumber !== activeAyahs[idx - 1]?.surahNumber)"
            class="page-surah-divider"
          >
            <span class="page-surah-divider-title">{{ ayah.surahName }}</span>
          </div>

          <div
            :id="`ayah-row-${idx}`"
            class="ayah-row"
            :class="[getAyahSpanClass(ayah), { 'is-playing-row': playingAyahIdx === idx }]"
          >
            <div class="ayah-top">
              <span class="ayah-medallion">﴿{{ toPersianDigits(ayah.numberInSurah) }}﴾</span>
              <div class="ayah-actions">
                <button
                  type="button"
                  class="btn btn-ghost btn-sm ayah-ico-btn"
                  :class="{ 'is-bookmarked': isAyahBookmarked(ayah) }"
                  :aria-label="`نشانه‌گذاری آیه ${toPersianDigits(ayah.numberInSurah)}`"
                  :title="isAyahBookmarked(ayah) ? 'نشان‌شده' : 'نشانه‌گذاری این آیه'"
                  @click="bookmarkPosition(ayah)"
                >
                  <Bookmark :size="14" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  class="btn btn-ghost btn-sm ayah-ico-btn"
                  :aria-label="`کپی متن آیه ${toPersianDigits(ayah.numberInSurah)}`"
                  :title="copiedAyahIdx === idx ? 'کپی شد' : 'کپی آیه'"
                  @click="copyAyah(ayah, idx)"
                >
                  <Check v-if="copiedAyahIdx === idx" :size="14" aria-hidden="true" />
                  <Copy v-else :size="14" aria-hidden="true" />
                </button>
                <button
                  v-if="ayah.translationAudio"
                  type="button"
                  class="btn btn-outline btn-sm ayah-play-btn ayah-trans-btn"
                  :class="{ 'is-playing-trans': playingAyahIdx === idx && playingStage === 'translation' && isAudioPlaying }"
                  :aria-label="
                    playingAyahIdx === idx && playingStage === 'translation' && isAudioPlaying
                      ? `توقف ترجمه گویا آیه ${toPersianDigits(ayah.numberInSurah)}`
                      : `پخش ترجمه گویا آیه ${toPersianDigits(ayah.numberInSurah)}`
                  "
                  title="ترجمه گویا"
                  @click="toggleAyahTranslationAudio(idx)"
                >
                  <Pause
                    v-if="playingAyahIdx === idx && playingStage === 'translation' && isAudioPlaying"
                    :size="13"
                    aria-hidden="true"
                  />
                  <Volume2 v-else :size="13" aria-hidden="true" />
                  <span class="play-btn-label">{{ playingAyahIdx === idx && playingStage === 'translation' && isAudioPlaying ? 'توقف' : 'ترجمه' }}</span>
                </button>
                <button
                  v-if="ayah.audio"
                  type="button"
                  class="btn btn-outline btn-sm ayah-play-btn"
                  :class="{ 'is-playing': playingAyahIdx === idx && playingStage === 'arabic' && isAudioPlaying }"
                  :aria-label="
                    playingAyahIdx === idx && playingStage === 'arabic' && isAudioPlaying
                      ? `توقف تلاوت آیه ${toPersianDigits(ayah.numberInSurah)}`
                      : `پخش تلاوت آیه ${toPersianDigits(ayah.numberInSurah)}`
                  "
                  title="پخش تلاوت"
                  @click="toggleAyahAudio(idx)"
                >
                  <Pause
                    v-if="playingAyahIdx === idx && playingStage === 'arabic' && isAudioPlaying"
                    :size="13"
                    aria-hidden="true"
                  />
                  <Play v-else :size="13" aria-hidden="true" />
                  <span>{{ playingAyahIdx === idx && playingStage === 'arabic' && isAudioPlaying ? 'توقف' : 'تلاوت' }}</span>
                </button>
              </div>
            </div>

            <p class="ayah-ar" :style="{ fontSize: `${fontSize}px` }">{{ ayah.arabic }}</p>
            <p
              v-if="showQuranTranslation && ayah.translation"
              class="verse-fa-below"
              :class="{ 'is-playing-fa': playingAyahIdx === idx && playingStage === 'translation' }"
            >
              <span class="verse-fa-num tabular">({{ toPersianDigits(ayah.numberInSurah) }})</span>
              {{ ayah.translation }}
            </p>
          </div>
        </template>
      </div>

      <!-- Footer Prev/Next Navigation -->
      <div v-if="quranMode === 'surah'" class="dua-nav-footer">
        <button
          type="button"
          class="btn btn-outline btn-sm"
          :disabled="selectedSurahNum <= 1"
          @click="loadSurah(selectedSurahNum - 1); scrollToReaderTop()"
        >
          <ChevronRight :size="16" aria-hidden="true" />
          <span>سوره قبلی</span>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" @click="scrollToReaderTop">
          <RotateCcw :size="14" aria-hidden="true" />
          <span>ابتدای سوره</span>
        </button>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          :disabled="selectedSurahNum >= 114"
          @click="loadSurah(selectedSurahNum + 1); scrollToReaderTop()"
        >
          <span>سوره بعدی</span>
          <ChevronLeft :size="16" aria-hidden="true" />
        </button>
      </div>

      <div v-else class="dua-nav-footer">
        <button
          type="button"
          class="btn btn-outline btn-sm"
          :disabled="selectedPageNum <= 1"
          @click="loadPage(selectedPageNum - 1); scrollToReaderTop()"
        >
          <ChevronRight :size="16" aria-hidden="true" />
          <span>صفحه قبلی</span>
        </button>
        <button type="button" class="btn btn-ghost btn-sm" @click="scrollToReaderTop">
          <RotateCcw :size="14" aria-hidden="true" />
          <span>بالای صفحه</span>
        </button>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          :disabled="selectedPageNum >= 604"
          @click="loadPage(selectedPageNum + 1); scrollToReaderTop()"
        >
          <span>صفحه بعدی</span>
          <ChevronLeft :size="16" aria-hidden="true" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.quran-reader-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.resume-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 16px;
  border-radius: 13px;
  background: color-mix(in srgb, var(--primary) 8%, var(--bg-card));
  border: 1px solid color-mix(in srgb, var(--primary) 26%, var(--border-color));
}

.resume-info {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.88rem;
  color: var(--text-main);
}

.resume-ico {
  color: var(--primary);
  flex-shrink: 0;
}

.resume-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.quran-controls-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mode-switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.mode-switch,
.style-toggle {
  display: inline-flex;
  padding: 4px;
  border-radius: 11px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  gap: 4px;
}

.mode-switch-btn,
.style-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 13px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.83rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease;
}

.mode-switch-btn:hover,
.style-toggle-btn:hover {
  color: var(--text-main);
}

.mode-switch-btn.active,
.style-toggle-btn.active {
  background: var(--primary);
  color: #ffffff;
}

[data-theme='dark'] .mode-switch-btn.active,
[data-theme='dark'] .style-toggle-btn.active {
  color: #042f2e;
}

.quran-reading-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.zoom-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.tool-icon-btn {
  min-width: 36px;
  padding-inline: 10px;
}

.font-size-label {
  min-width: 24px;
  text-align: center;
  font-weight: 700;
}

.quick-surahs-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.quick-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.quick-chip {
  padding: 4px 11px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  color: var(--text-muted);
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.quick-chip:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.quick-chip.active {
  background: var(--primary-soft);
  border-color: color-mix(in srgb, var(--primary) 45%, transparent);
  color: var(--primary);
}

.controls-bar {
  display: grid;
  grid-template-columns: minmax(220px, 1.3fr) minmax(175px, 1fr) minmax(200px, 1.1fr);
  gap: 14px;
  align-items: end;
}

.control-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.84rem;
  font-weight: 600;
}

.surah-select-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.surah-select-wrap .select {
  flex: 1;
  min-width: 0;
}

.search-surah-btn {
  min-height: 42px;
}

.page-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
}

.page-num-input {
  text-align: center;
  font-weight: 700;
  width: 72px;
  flex-shrink: 0;
}

.juz-jump-select {
  flex: 1;
  min-width: 110px;
}

.surah-directory {
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.surah-dir-head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.surah-dir-head .search-inline {
  flex: 1;
}

.search-inline {
  position: relative;
  display: flex;
  align-items: center;
}

.search-ico {
  position: absolute;
  right: 12px;
  color: var(--text-muted);
  pointer-events: none;
}

.search-inp {
  padding-right: 36px;
}

.surah-dir-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 8px;
  max-height: 280px;
  overflow-y: auto;
  padding: 2px;
}

.surah-dir-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  text-align: right;
  cursor: pointer;
  color: var(--text-main);
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.surah-dir-item:hover {
  border-color: var(--primary);
  background: var(--bg-subtle);
}

.surah-dir-item.active {
  background: var(--primary-soft);
  border-color: var(--primary);
}

.surah-dir-num {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--primary);
  font-size: 0.78rem;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.surah-dir-item.active .surah-dir-num {
  background: var(--primary);
  color: #ffffff;
}

[data-theme='dark'] .surah-dir-item.active .surah-dir-num {
  color: #042f2e;
}

.surah-dir-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.surah-dir-copy strong {
  font-size: 0.86rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.surah-dir-copy small {
  font-size: 0.73rem;
  color: var(--text-muted);
}

.surah-sheet {
  padding: 28px;
}

.surah-head {
  text-align: center;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-color);
  margin-bottom: 22px;
}

.dua-badges {
  display: flex;
  justify-content: center;
  gap: 7px;
  flex-wrap: wrap;
}

.surah-arabic {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: clamp(1.75rem, 3vw, 2.25rem);
  margin: 12px 0 4px;
  color: var(--primary);
  line-height: 1.65;
}

.surah-head-actions {
  margin-top: 14px;
  display: flex;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.bismillah-ornament {
  margin: 18px auto 0;
  max-width: 460px;
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 10px 20px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--accent) 10%, var(--bg-subtle));
  border: 1px solid color-mix(in srgb, var(--accent) 26%, var(--border-color));
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.55rem;
  color: var(--primary);
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.bismillah-ornament:hover,
.bismillah-ornament.is-playing-bismillah {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.bismillah-play-badge {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--primary);
  color: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

[data-theme='dark'] .bismillah-play-badge {
  color: #042f2e;
}

/* Mushaf Flow with Translation directly under each Ayah */
.mushaf-sahifa-flow {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: stretch;
}

.mushaf-verse-unit {
  padding: 14px 16px;
  border-radius: 13px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  scroll-margin-top: 130px;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.mushaf-verse-unit:hover {
  border-color: color-mix(in srgb, var(--primary) 34%, var(--border-color));
}

.mushaf-verse-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  line-height: 2.35;
  color: var(--text-main);
  margin: 0;
}

.mushaf-medallion {
  color: var(--accent);
  font-size: 0.85em;
  margin-inline: 4px;
  user-select: none;
}

.verse-fa-below {
  margin: 10px 0 0;
  padding-top: 9px;
  border-top: 1px dashed var(--border-color);
  font-size: 0.92rem;
  color: var(--text-muted);
  line-height: 1.9;
}

.verse-fa-below.is-playing-fa {
  color: var(--text-main);
  padding-inline-start: 8px;
  border-inline-start: 2px solid var(--accent);
}

.verse-fa-num {
  color: var(--accent);
  font-weight: 700;
  margin-left: 5px;
}

/* Card-by-card ayahs */
.page-surah-divider {
  flex: 1 1 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 6px 0 2px;
  padding: 10px 16px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--accent) 11%, var(--bg-subtle));
  border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--border-color));
}

.page-surah-divider-title {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--primary);
}

.ayah-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: stretch;
}

.ayah-row {
  padding: 14px 16px 16px;
  border-radius: 14px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  scroll-margin-top: 130px;
  display: flex;
  flex-direction: column;
  transition: background-color 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.ayah-span-sm {
  flex: 1 1 260px;
}

.ayah-span-md {
  flex: 1 1 400px;
}

.ayah-span-full {
  flex: 1 1 100%;
}

.ayah-row.is-playing-row,
.mushaf-verse-unit.is-playing-row {
  background: color-mix(in srgb, var(--primary) 7%, var(--bg-card));
  border-color: color-mix(in srgb, var(--primary) 40%, transparent);
  border-inline-start: 4px solid var(--primary);
  box-shadow: var(--shadow-sm);
}

.ayah-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.ayah-medallion {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.02rem;
  font-weight: 700;
  padding: 1px 10px;
  border-radius: 99px;
  background: var(--primary-soft);
  color: var(--primary);
}

.ayah-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.ayah-ico-btn {
  min-height: 30px;
  min-width: 30px;
  padding: 4px 7px;
}

.ayah-ico-btn.is-bookmarked {
  color: var(--accent);
  background: var(--accent-soft);
}

.ayah-play-btn {
  min-height: 30px;
  padding: 4px 10px;
  font-size: 0.77rem;
}

.ayah-play-btn.is-playing {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary);
}

.ayah-trans-btn.is-playing-trans {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: #8f6518;
}

[data-theme='dark'] .ayah-trans-btn.is-playing-trans {
  color: var(--accent);
}

.ayah-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  line-height: 2.35;
  margin: 0 0 10px;
  color: var(--text-main);
}

.ayah-fa {
  margin: 0;
  font-size: 0.95rem;
  color: var(--text-muted);
  line-height: 1.95;
}

.ayah-fa.is-playing-fa {
  color: var(--text-main);
  padding-inline-start: 10px;
  border-inline-start: 2px solid var(--accent);
}

.dua-nav-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
  flex-wrap: wrap;
}

.sr-audio {
  display: none;
}

/* Floating Bottom Audio Dock */
.floating-audio-dock {
  position: fixed;
  bottom: 14px;
  inset-inline: 0;
  margin-inline: auto;
  width: min(1140px, calc(100vw - 24px));
  z-index: 950;
  border-radius: 16px;
  overflow: hidden;
  background: color-mix(in srgb, var(--bg-card) 94%, transparent);
  backdrop-filter: blur(18px);
  border: 1px solid color-mix(in srgb, var(--primary) 32%, var(--border-color));
  box-shadow: 0 16px 38px rgba(0, 0, 0, 0.16);
}

.dock-progress-line {
  height: 3px;
  background: linear-gradient(90deg, var(--primary), var(--accent));
  transition: width 0.3s ease;
}

.dock-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 14px;
  flex-wrap: wrap;
}

.dock-transport {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.player-play-circle {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: var(--primary);
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.14s ease, background-color 0.16s ease;
}

[data-theme='dark'] .player-play-circle {
  color: #042f2e;
}

.player-play-circle:hover {
  background: var(--primary-hover);
  transform: scale(1.04);
}

.player-step-btn {
  min-height: 34px;
  padding: 6px 9px;
}

.dock-info {
  flex: 1 1 230px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dock-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--primary);
  flex-wrap: wrap;
}

.stage-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 99px;
  font-size: 0.72rem;
  font-weight: 800;
}

.stage-pill.stage-ar {
  background: var(--primary-soft);
  color: var(--primary);
}

.stage-pill.stage-fa {
  background: var(--accent-soft);
  color: #8f6518;
}

[data-theme='dark'] .stage-pill.stage-fa {
  color: var(--accent);
}

.dock-scrubber {
  display: flex;
  align-items: center;
  gap: 8px;
}

.audio-range {
  flex: 1;
  min-width: 80px;
  height: 4px;
  accent-color: var(--primary);
  cursor: pointer;
}

.time-label {
  font-size: 0.74rem;
  color: var(--text-muted);
  min-width: 32px;
  text-align: center;
}

.dock-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.dock-mode-pills {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  gap: 2px;
}

.dock-mode-btn {
  padding: 4px 9px;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.dock-mode-btn.active {
  background: var(--primary);
  color: #ffffff;
}

[data-theme='dark'] .dock-mode-btn.active {
  color: #042f2e;
}

.dock-chip-btn {
  min-height: 32px;
  padding: 4px 9px;
  font-size: 0.76rem;
}

.dock-close-btn {
  min-height: 32px;
  padding: 4px 8px;
}

.muted {
  color: var(--text-muted);
  margin: 0;
}

.small {
  font-size: 0.8rem;
}

@media (max-width: 1080px) {
  .controls-bar {
    grid-template-columns: 1fr 1fr;
  }
}

@media (max-width: 680px) {
  .controls-bar {
    grid-template-columns: 1fr;
  }
  .surah-sheet {
    padding: 18px 14px;
  }
  .ayah-row,
  .mushaf-verse-unit {
    padding: 12px 12px 14px;
  }
  .ayah-span-sm {
    flex: 1 1 180px;
  }
  .ayah-span-md {
    flex: 1 1 100%;
  }
  .play-btn-label {
    display: none;
  }
  .mode-switch {
    width: 100%;
  }
  .mode-switch-btn {
    flex: 1 1 0;
  }
}
</style>
