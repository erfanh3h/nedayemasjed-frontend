<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  BookCheck,
  BookHeart,
  BookOpen,
  Briefcase,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Heart,
  HeartHandshake,
  ImageDown,
  Link2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Scale,
  Search,
  Send,
  Share2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-vue-next'
import ShareBar from '../components/ShareBar.vue'
import {
  buildEstekharehShareText,
  ESTEKHAREH_DUA,
  ESTEKHAREH_STEPS,
  ESTEKHAREH_TOTAL_PAGES,
  getEstekharehByPageAsync,
  pickRandomEstekharehAsync,
  type EstekharehEntry,
  type EstekharehLevel,
} from '../data/estekhareh'
import { KHATM_DUA_VERSES, KHATM_ETIQUETTE, KHATM_HADITHS, QURAN_JUZ_LIST } from '../data/khatmQuran'
import type { SahifaDua } from '../data/sahifaSajjadiya'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { DevotionalTextItem, KhatmSummary, QuranAyah, QuranPageDetail, QuranSurahDetail, QuranSurahMeta } from '../types'
import { renderEstekharehCardBlob } from '../utils/estekharehCard'
import { formatJalaliDate, formatNumberFa } from '../utils/format'
import { toPersianDigits } from '../utils/jalali'

defineOptions({ name: 'QuranView' })

type HubTab = 'quran' | 'estekhareh' | 'sahifa' | 'khatm' | 'salavat'

const route = useRoute()
const router = useRouter()
const activeTab = ref<HubTab>('quran')

// Quran state
type QuranMode = 'surah' | 'page'
type AudioPlayMode = 'arabic' | 'both' | 'translation'
type PlayingStage = 'arabic' | 'translation'

const quranMode = ref<QuranMode>('surah')
const surahs = ref<QuranSurahMeta[]>([])
const selectedSurahNum = ref(1)
const selectedPageNum = ref(1)
const pageInput = ref(1)
const translationEdition = 'fa.makarem'
const selectedReciter = ref('ar.alafasy')
const audioPlayMode = ref<AudioPlayMode>('arabic')
const RECITERS = [
  { id: 'ar.alafasy', label: 'مشاری راشد العفاسی' },
  { id: 'ar.abdulbasitmurattal', label: 'عبدالباسط عبدالصمد (مرتل)' },
  { id: 'ar.minshawi', label: 'محمد صدیق منشاوی' },
  { id: 'ar.husary', label: 'محمود خلیل الحصری' },
  { id: 'ar.parhizgar', label: 'شهریار پرهیزگار' },
  { id: 'ar.mahermuaiqly', label: 'ماهر المعیقلی' },
]
const surahDetail = ref<QuranSurahDetail | null>(null)
const pageDetail = ref<QuranPageDetail | null>(null)
const loadingQuran = ref(true)
const fontSize = ref(25)
const showQuranTranslation = ref(true)
const copiedAyahIdx = ref<number | null>(null)

// Single shared audio player state for Quran ayahs (works for both Surah & Page modes)
const sharedAudioRef = ref<HTMLAudioElement | null>(null)
const activeAudioUrl = ref('')
const playingAyahIdx = ref<number | null>(null)
const playingStage = ref<PlayingStage>('arabic')
const isAudioPlaying = ref(false)
const autoAdvance = ref(true)
const audioCurrentTime = ref(0)
const audioDuration = ref(0)

const activeAyahs = computed<QuranAyah[]>(() =>
  quranMode.value === 'page' ? pageDetail.value?.ayahs || [] : surahDetail.value?.ayahs || [],
)
const activePlayingAyah = computed<QuranAyah | null>(() =>
  playingAyahIdx.value !== null ? activeAyahs.value[playingAyahIdx.value] || null : null,
)
const hasActiveAudio = computed(() =>
  activeAyahs.value.some((a) => Boolean(a.audio || a.translationAudio)),
)
const activeReciterLabel = computed(() => RECITERS.find((r) => r.id === selectedReciter.value)?.label || '')
const quranProgressPercent = computed(() => {
  if (playingAyahIdx.value === null || activeAyahs.value.length === 0) return 0
  return Math.min(100, Math.round(((playingAyahIdx.value + 1) / activeAyahs.value.length) * 100))
})

function formatAudioTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '۰:۰۰'
  const total = Math.floor(sec)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${toPersianDigits(mins)}:${toPersianDigits(String(secs).padStart(2, '0'))}`
}

function onAudioTimeUpdate() {
  if (!sharedAudioRef.value) return
  audioCurrentTime.value = sharedAudioRef.value.currentTime || 0
}

function onAudioLoadedMetadata() {
  if (!sharedAudioRef.value) return
  audioDuration.value = sharedAudioRef.value.duration || 0
}

function seekAudio(ev: Event) {
  if (!sharedAudioRef.value) return
  const val = Number((ev.target as HTMLInputElement).value)
  if (Number.isFinite(val)) {
    sharedAudioRef.value.currentTime = val
    audioCurrentTime.value = val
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

function stopSharedAudio() {
  if (sharedAudioRef.value) {
    sharedAudioRef.value.pause()
    sharedAudioRef.value.currentTime = 0
  }
  activeAudioUrl.value = ''
  playingAyahIdx.value = null
  playingStage.value = 'arabic'
  isAudioPlaying.value = false
  audioCurrentTime.value = 0
  audioDuration.value = 0
}

async function toggleCurrentPlayPause() {
  if (!sharedAudioRef.value) return
  if (sharedAudioRef.value.paused) {
    await sharedAudioRef.value.play().catch(() => {})
  } else {
    sharedAudioRef.value.pause()
  }
}

function scrollToSurahTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function resolveStageUrl(ayah: QuranAyah, stage: PlayingStage): string {
  return stage === 'translation' ? ayah.translationAudio || '' : ayah.audio || ''
}

async function playAyahAtIndex(idx: number, stageOverride?: PlayingStage) {
  const ayah = activeAyahs.value[idx]
  if (!ayah) return
  const targetStage: PlayingStage =
    stageOverride ?? (audioPlayMode.value === 'translation' ? 'translation' : 'arabic')
  const url = resolveStageUrl(ayah, targetStage) || resolveStageUrl(ayah, targetStage === 'arabic' ? 'translation' : 'arabic')
  if (!url) return

  playingAyahIdx.value = idx
  playingStage.value = url === ayah.translationAudio ? 'translation' : 'arabic'
  activeAudioUrl.value = url
  audioCurrentTime.value = 0
  audioDuration.value = 0
  await nextTick()
  if (sharedAudioRef.value) {
    sharedAudioRef.value.load()
    await sharedAudioRef.value.play().catch(() => {})
  }
  const el = document.getElementById(`ayah-row-${idx}`)
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function toggleAyahAudio(idx: number) {
  const ayah = activeAyahs.value[idx]
  if (!ayah?.audio) return
  if (playingAyahIdx.value === idx && playingStage.value === 'arabic' && sharedAudioRef.value) {
    if (sharedAudioRef.value.paused) {
      await sharedAudioRef.value.play().catch(() => {})
    } else {
      sharedAudioRef.value.pause()
    }
    return
  }
  await playAyahAtIndex(idx, 'arabic')
}

async function toggleAyahTranslationAudio(idx: number) {
  const ayah = activeAyahs.value[idx]
  if (!ayah?.translationAudio) return
  if (playingAyahIdx.value === idx && playingStage.value === 'translation' && sharedAudioRef.value) {
    if (sharedAudioRef.value.paused) {
      await sharedAudioRef.value.play().catch(() => {})
    } else {
      sharedAudioRef.value.pause()
    }
    return
  }
  await playAyahAtIndex(idx, 'translation')
}

async function playAllActiveAyahs() {
  if (isAudioPlaying.value && activeAudioUrl.value) {
    stopSharedAudio()
    return
  }
  autoAdvance.value = true
  const startStage: PlayingStage = audioPlayMode.value === 'translation' ? 'translation' : 'arabic'
  const firstIdx = activeAyahs.value.findIndex((a) => Boolean(resolveStageUrl(a, startStage)))
  if (firstIdx !== -1) {
    await playAyahAtIndex(firstIdx, startStage)
  }
}

async function stepAyahAudio(delta: -1 | 1) {
  if (playingAyahIdx.value === null) return
  const stage: PlayingStage = audioPlayMode.value === 'translation' ? 'translation' : 'arabic'
  let nextIdx = playingAyahIdx.value + delta
  while (nextIdx >= 0 && nextIdx < activeAyahs.value.length && !resolveStageUrl(activeAyahs.value[nextIdx], stage)) {
    nextIdx += delta
  }
  if (nextIdx >= 0 && nextIdx < activeAyahs.value.length) {
    await playAyahAtIndex(nextIdx, stage)
  }
}

async function handleAyahAudioEnded() {
  isAudioPlaying.value = false
  if (playingAyahIdx.value === null) return
  const curAyah = activeAyahs.value[playingAyahIdx.value]

  // If playing Arabic first and mode is 'both', seamlessly play the Persian translation next
  if (playingStage.value === 'arabic' && audioPlayMode.value === 'both' && curAyah?.translationAudio) {
    await playAyahAtIndex(playingAyahIdx.value, 'translation')
    return
  }

  if (!autoAdvance.value) return
  const nextStage: PlayingStage = audioPlayMode.value === 'translation' ? 'translation' : 'arabic'
  for (let i = playingAyahIdx.value + 1; i < activeAyahs.value.length; i++) {
    if (resolveStageUrl(activeAyahs.value[i], nextStage)) {
      await playAyahAtIndex(i, nextStage)
      return
    }
  }
}

async function handleAyahAudioError() {
  isAudioPlaying.value = false
  if (autoAdvance.value && playingAyahIdx.value !== null) {
    await handleAyahAudioEnded()
  }
}

onBeforeUnmount(() => {
  stopSharedAudio()
})

// Sahifa Sajjadiya reader state (lazy-loaded 54 Duas — Quran-like reader)
const sahifaDuas = ref<SahifaDua[]>([])
const sahifaCategories = ref<string[]>(['همه دعاها'])
const loadingSahifa = ref(false)
const sahifaCategory = ref<string>('همه دعاها')
const sahifaSearch = ref('')
const selectedDuaNumber = ref(1)
const sahifaFontSize = ref(23)
const showSahifaTranslation = ref(true)
const extraSahifaItems = ref<DevotionalTextItem[]>([])

async function ensureSahifaLoaded() {
  if (sahifaDuas.value.length || loadingSahifa.value) return
  loadingSahifa.value = true
  try {
    const mod = await import('../data/sahifaSajjadiya')
    sahifaDuas.value = mod.SAHIFA_DUAS
    sahifaCategories.value = [...mod.SAHIFA_CATEGORIES]
  } finally {
    loadingSahifa.value = false
  }
}

watch(activeTab, (tab) => {
  if (tab === 'sahifa') {
    ensureSahifaLoaded()
  }
})

const filteredSahifaDuas = computed(() => {
  const q = sahifaSearch.value.trim().toLowerCase()
  return sahifaDuas.value.filter((dua) => {
    const matchCat = sahifaCategory.value === 'همه دعاها' || dua.category === sahifaCategory.value
    if (!matchCat) return false
    if (!q) return true
    return (
      dua.titleFa.toLowerCase().includes(q) ||
      dua.titleAr.toLowerCase().includes(q) ||
      dua.summary.toLowerCase().includes(q) ||
      String(dua.number) === q ||
      toPersianDigits(dua.number) === q ||
      dua.verses.some((v) => v.arabic.includes(q) || v.persian.toLowerCase().includes(q))
    )
  })
})

const selectedDua = computed<SahifaDua | undefined>(() => {
  return (
    filteredSahifaDuas.value.find((d) => d.number === selectedDuaNumber.value) ||
    sahifaDuas.value.find((d) => d.number === selectedDuaNumber.value) ||
    sahifaDuas.value[0]
  )
})

const currentDuaIndex = computed(() =>
  selectedDua.value ? filteredSahifaDuas.value.findIndex((d) => d.number === selectedDua.value!.number) : -1,
)

watch(filteredSahifaDuas, (list) => {
  if (list.length && !list.some((d) => d.number === selectedDuaNumber.value)) {
    selectedDuaNumber.value = list[0].number
  }
})

function prevSahifaDua() {
  if (currentDuaIndex.value > 0) {
    selectedDuaNumber.value = filteredSahifaDuas.value[currentDuaIndex.value - 1].number
  }
}

function nextSahifaDua() {
  if (currentDuaIndex.value >= 0 && currentDuaIndex.value < filteredSahifaDuas.value.length - 1) {
    selectedDuaNumber.value = filteredSahifaDuas.value[currentDuaIndex.value + 1].number
  }
}

// Global anonymous Khatm-e-Quran state (persisted on server)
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

function toggleJuz(juzNum: number) {
  if (selectedJuzs.value.includes(juzNum)) {
    selectedJuzs.value = selectedJuzs.value.filter((n) => n !== juzNum)
  } else {
    selectedJuzs.value = [...selectedJuzs.value, juzNum].sort((a, b) => a - b)
  }
}

const khatmProgressPercent = computed(() => Math.round(((khatmSummary.value.covered_count || 0) / 30) * 100))

async function loadKhatm() {
  try {
    khatmSummary.value = await PublicApi.getKhatm()
  } catch {
    // ignore transient error
  }
}

async function submitKhatmPledge() {
  if (savingKhatm.value) return
  if (selectedJuzs.value.length === 0 && !customReading.value.trim()) {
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

async function jumpToJuzRecitation(startSurah: number) {
  activeTab.value = 'quran'
  await loadSurah(startSurah)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// Estekhareh with Quran (complete 302 odd pages — lazy-loaded & shareable, no personal history stored)
const estekharehNiyyat = ref('')
const estekharehResult = ref<EstekharehEntry | null>(null)
const estekharehOpening = ref(false)
const estekharehLookupPage = ref('')
const estekharehStageRef = ref<HTMLElement | null>(null)
const generatingCard = ref(false)
const copiedKind = ref<'' | 'text' | 'link'>('')
const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

function syncEstekharehUrl(page?: number) {
  const nextQuery: Record<string, any> = { ...route.query, tab: 'estekhareh' }
  if (page) {
    nextQuery.page = String(page)
  } else {
    delete nextQuery.page
  }
  router.replace({ query: nextQuery }).catch(() => {})
}

function scrollToEstekharehStage() {
  nextTick(() => {
    estekharehStageRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

function resetEstekhareh() {
  estekharehResult.value = null
  estekharehNiyyat.value = ''
  estekharehLookupPage.value = ''
  copiedKind.value = ''
  syncEstekharehUrl()
  scrollToEstekharehStage()
}

function getEstekharehShareUrl(entry: EstekharehEntry): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/quran?tab=estekhareh&page=${entry.page}`
}

async function performEstekhareh() {
  if (estekharehOpening.value) return
  estekharehOpening.value = true
  try {
    const [chosen] = await Promise.all([
      pickRandomEstekharehAsync(),
      new Promise((resolve) => window.setTimeout(resolve, 260)),
    ])
    estekharehResult.value = chosen
    syncEstekharehUrl(chosen.page)
    scrollToEstekharehStage()
  } catch {
    appStore.toast('خطا در بارگذاری اطلاعات استخاره. لطفاً دوباره تلاش کنید.', 'error')
  } finally {
    estekharehOpening.value = false
  }
}

async function lookupEstekharehByPage() {
  const rawStr = String(estekharehLookupPage.value ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  const num = Number(rawStr.replace(/[^\d]/g, ''))
  if (!num || num < 1 || num > 604) {
    appStore.toast('لطفاً شماره صفحه معتبر بین ۱ تا ۶۰۳ وارد کنید.', 'error')
    return
  }
  const found = await getEstekharehByPageAsync(num)
  if (!found) {
    appStore.toast('صفحه مورد نظر یافت نشد.', 'error')
    return
  }
  estekharehResult.value = found
  syncEstekharehUrl(found.page)
  scrollToEstekharehStage()
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  }
}

async function copyEstekharehText() {
  if (!estekharehResult.value) return
  const text = buildEstekharehShareText(
    estekharehResult.value,
    estekharehNiyyat.value,
    getEstekharehShareUrl(estekharehResult.value),
  )
  const ok = await copyToClipboard(text)
  if (ok) {
    copiedKind.value = 'text'
    appStore.toast('متن کامل نتیجه استخاره کپی شد.', 'success')
    window.setTimeout(() => {
      if (copiedKind.value === 'text') copiedKind.value = ''
    }, 2200)
  }
}

async function copyEstekharehLink() {
  if (!estekharehResult.value) return
  const url = getEstekharehShareUrl(estekharehResult.value)
  const ok = await copyToClipboard(url)
  if (ok) {
    copiedKind.value = 'link'
    appStore.toast('لینک مستقیم نتیجه استخاره کپی شد.', 'success')
    window.setTimeout(() => {
      if (copiedKind.value === 'link') copiedKind.value = ''
    }, 2200)
  }
}

function shareEstekharehEitaa() {
  if (!estekharehResult.value) return
  const entry = estekharehResult.value
  const url = getEstekharehShareUrl(entry)
  const text = buildEstekharehShareText(entry, estekharehNiyyat.value, url)
  const eitaaUrl = `https://eitaa.com/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`
  window.open(eitaaUrl, '_blank', 'noopener,noreferrer')
}

async function downloadEstekharehCard() {
  if (!estekharehResult.value || generatingCard.value) return
  generatingCard.value = true
  try {
    const entry = estekharehResult.value
    const blob = await renderEstekharehCardBlob(entry, estekharehNiyyat.value)
    const objUrl = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = objUrl
    a.download = `estekhareh-page-${entry.page}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 2000)
    appStore.toast('کارت تصویری استخاره آماده و ذخیره شد.', 'success')
  } catch {
    appStore.toast('خطا در ساخت تصویر کارت استخاره.', 'error')
  } finally {
    generatingCard.value = false
  }
}

async function nativeShareEstekhareh() {
  if (!estekharehResult.value || !supportsNativeShare) return
  const entry = estekharehResult.value
  const url = getEstekharehShareUrl(entry)
  const text = buildEstekharehShareText(entry, estekharehNiyyat.value, url)
  try {
    await navigator.share({
      title: `استخاره با قرآن — ${entry.result} (سوره ${entry.surah})`,
      text,
      url,
    })
  } catch {
    // user cancelled share dialog
  }
}

function verdictToneClass(level: EstekharehLevel): string {
  return `verdict-${level}`
}

function verdictToneLabel(level: EstekharehLevel): string {
  const map: Record<EstekharehLevel, string> = {
    very_good: 'بسیار خوب',
    good: 'خوب',
    neutral: 'میانه / مشروط',
    bad: 'بد',
    very_bad: 'بسیار بد / ترک شود',
  }
  return map[level]
}

// Tasbih Hazrat Zahra (34 - 33 - 33) & Global Salavat Counter (124,000 goal with auto-reset)
const tasbihCount = ref(0)
const personalSalavat = ref(0)
const globalSalavat = ref(0)
const zikrGoal = ref(124000)
const zikrCompletedCycles = ref(0)
const zikrTotalAllTime = ref(0)
const sendingSalavat = ref(false)

const zikrProgressPercent = computed(() => {
  if (!zikrGoal.value || zikrGoal.value <= 0) return 0
  return Math.min(100, Math.round((globalSalavat.value / zikrGoal.value) * 100))
})

const tasbihStage = computed(() => {
  if (tasbihCount.value < 34) return { label: 'الله أکبر', target: 34, step: tasbihCount.value }
  if (tasbihCount.value < 67) return { label: 'الحمد لله', target: 33, step: tasbihCount.value - 34 }
  if (tasbihCount.value < 100) return { label: 'سبحان الله', target: 33, step: tasbihCount.value - 67 }
  return { label: 'تسبیحات کامل شد — التماس دعا', target: 100, step: 100 }
})

const tabMeta = computed(() => {
  const map: Record<HubTab, { title: string; subtitle: string; badge: string }> = {
    quran: {
      title: 'قرآن کریم (متن عربی + ترجمه فارسی)',
      subtitle: 'انتخاب تمام ۱۱۴ سوره همراه با صوت تلاوت و تنظیم اندازه خط',
      badge: 'وحی الهی',
    },
    estekhareh: {
      title: 'استخاره آنلاین با قرآن کریم (کامل ۳۰۲ صفحه فرد)',
      subtitle: 'بر پایه تفسیر کامل تمام ۳۰۲ صفحه فرد قرآن کریم شامل نتیجه کلی، ازدواج، معامله همراه با متن عربی و ترجمه آیه',
      badge: 'استخاره قرآنی',
    },
    sahifa: {
      title: 'صحیفه سجادیه کامل (۵۴ دعای امام سجاد ع)',
      subtitle: 'مطالعه بندبه‌بند متن عربی و ترجمه روان فارسی همانند قرائت‌گر قرآن کریم',
      badge: 'زبور آل محمد',
    },
    khatm: {
      title: 'ختم جمعی قرآن کریم (ساده و همگانی)',
      subtitle: 'هر کاربر یا مهمان جزء یا بخش مورد نظر خود را انتخاب و ثبت می‌کند تا به صورت جمعی تکمیل شود',
      badge: 'ختم جمعی',
    },
    salavat: {
      title: 'صلوات‌شمار جمعی مسجد و تسبیحات حضرت زهرا (س)',
      subtitle: 'همراهی زنده با نمازگزاران در ثبت ذکر و تسبیحات معنوی',
      badge: 'ذکر جمعی',
    },
  }
  return map[activeTab.value]
})

function tapTasbih() {
  if (tasbihCount.value >= 100) {
    tasbihCount.value = 0
    return
  }
  tasbihCount.value += 1
}

async function sendSalavat(amount = 1) {
  if (sendingSalavat.value) return
  sendingSalavat.value = true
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
  } finally {
    sendingSalavat.value = false
  }
}

async function loadSurah(num: number) {
  stopSharedAudio()
  loadingQuran.value = true
  selectedSurahNum.value = num
  try {
    surahDetail.value = await PublicApi.getQuranSurah(num, translationEdition, selectedReciter.value)
  } finally {
    loadingQuran.value = false
  }
}

async function loadPage(pageNum: number) {
  const safePage = Math.max(1, Math.min(604, Math.floor(pageNum) || 1))
  stopSharedAudio()
  loadingQuran.value = true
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
  stopSharedAudio()
  quranMode.value = mode
  if (mode === 'page' && !pageDetail.value) {
    loadPage(selectedPageNum.value)
  } else if (mode === 'surah' && !surahDetail.value) {
    loadSurah(selectedSurahNum.value)
  }
}

async function loadExtraSahifa() {
  try {
    const res = await PublicApi.getDevotional('sahifa')
    extraSahifaItems.value = res.items || []
  } catch {
    extraSahifaItems.value = []
  }
}

onMounted(async () => {
  // Remove any legacy browser-stored Estekhareh history
  try {
    localStorage.removeItem('nedayemasjed_estekhareh_history_v1')
    localStorage.removeItem('ndy_estekhareh_history_v1')
  } catch {
    // ignore
  }

  // Deep-link support: /quran?tab=estekhareh&page=297
  const qTab = String(route.query.tab || '').toLowerCase()
  const validTabs: HubTab[] = ['quran', 'sahifa', 'estekhareh', 'khatm', 'salavat']
  if (validTabs.includes(qTab as HubTab)) {
    activeTab.value = qTab as HubTab
  }
  const qPage = Number(route.query.page || 0)
  if (qPage >= 1 && qPage <= 604) {
    activeTab.value = 'estekhareh'
    getEstekharehByPageAsync(qPage).then((found) => {
      if (found) estekharehResult.value = found
    })
  }
  if (activeTab.value === 'sahifa') {
    ensureSahifaLoaded()
  }

  const [surahRes, zikrRes] = await Promise.all([
    PublicApi.getQuranSurahs().catch(() => ({ items: [] })),
    PublicApi.getZikr().catch(() => ({ count: 0, goal: 124000, completed_cycles: 0, total_all_time: 0 })),
    loadKhatm(),
  ])
  surahs.value = surahRes.items
  globalSalavat.value = zikrRes.count
  zikrGoal.value = zikrRes.goal || 124000
  zikrCompletedCycles.value = zikrRes.completed_cycles || 0
  zikrTotalAllTime.value = zikrRes.total_all_time || zikrRes.count
  await Promise.all([loadSurah(1), loadExtraSahifa()])
})
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title">قرآن کریم، استخاره، صحیفه سجادیه و ختم قرآن</h1>
        <p class="section-subtitle">همراه معنوی جامع برای تلاوت قرآن، مطالعه ۵۴ دعای صحیفه سجادیه و برنامه‌ریزی ختم قرآن</p>
      </div>
      <ShareBar title="قرآن کریم، صحیفه سجادیه و ختم قرآن — ندای مسجد" />
    </div>

    <!-- Spiritual Hub Tabs -->
    <div class="hub-tabs">
      <button type="button" class="hub-tab" :class="{ active: activeTab === 'quran' }" @click="activeTab = 'quran'">
        <BookOpen :size="17" />
        <span>قرآن کریم</span>
      </button>
      <button type="button" class="hub-tab" :class="{ active: activeTab === 'sahifa' }" @click="activeTab = 'sahifa'">
        <BookHeart :size="17" />
        <span>صحیفه سجادیه (۵۴ دعا)</span>
      </button>
      <button type="button" class="hub-tab" :class="{ active: activeTab === 'estekhareh' }" @click="activeTab = 'estekhareh'">
        <Compass :size="17" />
        <span>استخاره با قرآن</span>
      </button>
      <button type="button" class="hub-tab" :class="{ active: activeTab === 'khatm' }" @click="activeTab = 'khatm'">
        <BookCheck :size="17" />
        <span>ختم قرآن</span>
      </button>
      <button type="button" class="hub-tab" :class="{ active: activeTab === 'salavat' }" @click="activeTab = 'salavat'">
        <Sparkles :size="17" />
        <span>صلوات‌شمار و تسبیحات</span>
      </button>
    </div>

    <!-- Active Tab Hero Banner -->
    <div class="card tab-banner">
      <div class="tab-banner-head">
        <span class="badge badge-accent">{{ tabMeta.badge }}</span>
        <span v-if="activeTab === 'estekhareh'" class="muted small tabular">
          بانک کامل {{ toPersianDigits(ESTEKHAREH_TOTAL_PAGES) }} صفحه فرد قرآن (۱ تا ۶۰۳)
        </span>
        <span v-else-if="activeTab === 'sahifa'" class="muted small">
          {{ toPersianDigits(filteredSahifaDuas.length) }} از ۵۴ دعا
        </span>
        <span v-else-if="activeTab === 'khatm'" class="muted small">
          دور {{ toPersianDigits(khatmSummary.round_number) }}: {{ toPersianDigits(khatmSummary.covered_count) }} از ۳۰ جزء ({{ toPersianDigits(khatmProgressPercent) }}٪)
        </span>
      </div>
      <h2>{{ tabMeta.title }}</h2>
      <p class="muted">{{ tabMeta.subtitle }}</p>
    </div>

    <!-- TAB 1: QURAN READER -->
    <template v-if="activeTab === 'quran'">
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
              بر اساس سوره (۱۱۴ سوره)
            </button>
            <button
              type="button"
              class="mode-switch-btn"
              :class="{ active: quranMode === 'page' }"
              :aria-pressed="quranMode === 'page'"
              @click="switchQuranMode('page')"
            >
              بر اساس صفحه مصحف (۱ تا ۶۰۴)
            </button>
          </div>

          <div class="quran-reading-tools">
            <div class="zoom-row">
              <button type="button" class="btn btn-outline btn-sm" aria-label="کاهش اندازه خط عربی" @click="fontSize = Math.max(18, fontSize - 2)">A-</button>
              <span class="tabular muted small">{{ toPersianDigits(fontSize) }}px</span>
              <button type="button" class="btn btn-outline btn-sm" aria-label="افزایش اندازه خط عربی" @click="fontSize = Math.min(36, fontSize + 2)">A+</button>
              <button
                type="button"
                class="btn btn-outline btn-sm"
                :aria-pressed="showQuranTranslation"
                @click="showQuranTranslation = !showQuranTranslation"
              >
                <Eye v-if="showQuranTranslation" :size="14" aria-hidden="true" />
                <EyeOff v-else :size="14" aria-hidden="true" />
                <span>{{ showQuranTranslation ? 'مخفی‌کردن ترجمه' : 'نمایش ترجمه' }}</span>
              </button>
            </div>
          </div>
        </div>

        <div class="controls-bar">
          <div v-if="quranMode === 'surah'" class="control-item">
            <label for="quran-surah-select">انتخاب سوره</label>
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
          </div>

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
      </div>

      <div v-if="loadingQuran" class="card empty-state">
        {{ quranMode === 'page' ? 'در حال بارگذاری صفحه مصحف و آیات...' : 'در حال بارگذاری سوره و آیات...' }}
      </div>

      <div v-else-if="(quranMode === 'surah' && surahDetail) || (quranMode === 'page' && pageDetail)" class="card surah-sheet">
        <div v-if="quranMode === 'surah' && surahDetail" class="surah-head">
          <div class="dua-badges">
            <span class="badge badge-primary">سوره شماره {{ toPersianDigits(surahDetail.number) }}</span>
            <span class="badge badge-neutral">{{ toPersianDigits(surahDetail.ayahs.length) }} آیه</span>
            <span class="badge badge-neutral">ترجمه آیت‌الله مکارم شیرازی</span>
            <span v-if="activeReciterLabel" class="badge badge-accent">قاری: {{ activeReciterLabel }}</span>
          </div>
          <h2 class="surah-arabic">{{ surahDetail.name }}</h2>
          <p class="muted">{{ surahDetail.persianName }}</p>
          <div v-if="hasActiveAudio" class="surah-head-actions">
            <button
              type="button"
              class="btn btn-sm"
              :class="isAudioPlaying ? 'btn-outline' : 'btn-primary'"
              @click="playAllActiveAyahs"
            >
              <Pause v-if="isAudioPlaying" :size="15" aria-hidden="true" />
              <Play v-else :size="15" aria-hidden="true" />
              <span>{{ isAudioPlaying ? 'توقف پخش سوره' : 'پخش کل سوره' }}</span>
            </button>
          </div>
        </div>

        <div v-else-if="quranMode === 'page' && pageDetail" class="surah-head">
          <div class="dua-badges">
            <span class="badge badge-primary">صفحه {{ toPersianDigits(pageDetail.page) }} از ۶۰۴</span>
            <span class="badge badge-neutral">جزء {{ toPersianDigits(pageDetail.juz) }}</span>
            <span class="badge badge-neutral">{{ toPersianDigits(pageDetail.ayahs.length) }} آیه</span>
            <span class="badge badge-neutral">ترجمه آیت‌الله مکارم شیرازی</span>
            <span v-if="activeReciterLabel" class="badge badge-accent">قاری: {{ activeReciterLabel }}</span>
          </div>
          <h2 class="surah-arabic">صفحه {{ toPersianDigits(pageDetail.page) }} مصحف شریف</h2>
          <p class="muted">
            {{ pageDetail.surahNames.join(' · ') }}
          </p>
          <div v-if="hasActiveAudio" class="surah-head-actions">
            <button
              type="button"
              class="btn btn-sm"
              :class="isAudioPlaying ? 'btn-outline' : 'btn-primary'"
              @click="playAllActiveAyahs"
            >
              <Pause v-if="isAudioPlaying" :size="15" aria-hidden="true" />
              <Play v-else :size="15" aria-hidden="true" />
              <span>{{ isAudioPlaying ? 'توقف پخش صفحه' : 'پخش کل صفحه' }}</span>
            </button>
          </div>
        </div>

        <audio
          v-if="activeAudioUrl"
          ref="sharedAudioRef"
          :src="activeAudioUrl"
          preload="auto"
          class="sr-audio"
          @play="isAudioPlaying = true"
          @pause="isAudioPlaying = false"
          @ended="handleAyahAudioEnded"
          @error="handleAyahAudioError"
          @timeupdate="onAudioTimeUpdate"
          @loadedmetadata="onAudioLoadedMetadata"
        />

        <div v-if="activeAudioUrl" class="shared-audio-bar" role="region" aria-label="پخش‌کننده تلاوت و ترجمه آیه">
          <div class="shared-audio-progress-line" :style="{ width: `${quranProgressPercent}%` }" aria-hidden="true" />

          <div class="shared-audio-main">
            <div class="shared-audio-transport">
              <button
                type="button"
                class="player-play-circle"
                :aria-label="isAudioPlaying ? 'توقف موقت' : 'ادامه پخش'"
                @click="toggleCurrentPlayPause"
              >
                <Pause v-if="isAudioPlaying" :size="17" aria-hidden="true" />
                <Play v-else :size="17" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="btn btn-outline btn-sm player-step-btn"
                aria-label="آیه قبلی"
                :disabled="playingAyahIdx === null || playingAyahIdx <= 0"
                @click="stepAyahAudio(-1)"
              >
                <ChevronRight :size="15" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="btn btn-outline btn-sm player-step-btn"
                aria-label="آیه بعدی"
                :disabled="playingAyahIdx === null || playingAyahIdx >= activeAyahs.length - 1"
                @click="stepAyahAudio(1)"
              >
                <ChevronLeft :size="15" aria-hidden="true" />
              </button>
            </div>

            <div class="shared-audio-info">
              <div class="shared-audio-meta">
                <span class="stage-pill" :class="playingStage === 'translation' ? 'stage-fa' : 'stage-ar'">
                  {{ playingStage === 'translation' ? 'ترجمه گویا (کبیری)' : 'تلاوت عربی' }}
                </span>
                <span>
                  <template v-if="quranMode === 'page' && activePlayingAyah?.surahName">
                    {{ activePlayingAyah.surahName.replace('سُورَةُ ', 'سوره ') }} • آیه {{ toPersianDigits(activePlayingAyah.numberInSurah) }}
                  </template>
                  <template v-else>
                    آیه {{ playingAyahIdx !== null ? toPersianDigits(playingAyahIdx + 1) : '' }} از
                    {{ toPersianDigits(activeAyahs.length) }}
                  </template>
                </span>
                <span v-if="playingStage === 'arabic'" class="shared-audio-reciter muted">• {{ activeReciterLabel }}</span>
              </div>
              <div class="shared-audio-scrubber" dir="ltr">
                <span class="time-label tabular">{{ formatAudioTime(audioCurrentTime) }}</span>
                <input
                  type="range"
                  class="audio-range"
                  min="0"
                  :max="audioDuration || 1"
                  step="0.1"
                  :value="audioCurrentTime"
                  aria-label="نوار پیشرفت صوت"
                  @input="seekAudio"
                />
                <span class="time-label tabular">{{ formatAudioTime(audioDuration) }}</span>
              </div>
            </div>

            <div class="shared-audio-controls">
              <div class="dock-mode-pills" role="group" aria-label="حالت پخش صوت">
                <button
                  type="button"
                  class="dock-mode-btn"
                  :class="{ active: audioPlayMode === 'arabic' }"
                  @click="audioPlayMode = 'arabic'"
                >
                  تلاوت
                </button>
                <button
                  type="button"
                  class="dock-mode-btn"
                  :class="{ active: audioPlayMode === 'both' }"
                  @click="audioPlayMode = 'both'"
                >
                  تلاوت + ترجمه
                </button>
                <button
                  type="button"
                  class="dock-mode-btn"
                  :class="{ active: audioPlayMode === 'translation' }"
                  @click="audioPlayMode = 'translation'"
                >
                  ترجمه
                </button>
              </div>
              <button
                type="button"
                class="btn btn-sm"
                :class="autoAdvance ? 'btn-primary' : 'btn-outline'"
                :aria-pressed="autoAdvance"
                @click="autoAdvance = !autoAdvance"
              >
                <Repeat :size="14" aria-hidden="true" />
                <span>پیوسته</span>
              </button>
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                aria-label="بستن پخش‌کننده"
                @click="stopSharedAudio"
              >
                <X :size="16" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div class="ayah-list">
          <template v-for="(ayah, idx) in activeAyahs" :key="`${ayah.surahNumber || selectedSurahNum}-${ayah.numberInSurah}-${idx}`">
            <div
              v-if="quranMode === 'page' && ayah.surahName && (idx === 0 || ayah.surahNumber !== activeAyahs[idx - 1]?.surahNumber)"
              class="page-surah-divider"
            >
              <span class="page-surah-divider-title">{{ ayah.surahName }}</span>
            </div>

            <div
              :id="`ayah-row-${idx}`"
              class="ayah-row"
              :class="{ 'is-playing-row': playingAyahIdx === idx }"
            >
              <div class="ayah-top">
                <span class="ayah-medallion">﴿{{ toPersianDigits(ayah.numberInSurah) }}﴾</span>
                <div class="ayah-actions">
                  <button
                    type="button"
                    class="btn btn-ghost btn-sm ayah-action-btn"
                    :aria-label="`کپی متن آیه ${toPersianDigits(ayah.numberInSurah)}`"
                    @click="copyAyah(ayah, idx)"
                  >
                    <Check v-if="copiedAyahIdx === idx" :size="14" aria-hidden="true" />
                    <Copy v-else :size="14" aria-hidden="true" />
                    <span>{{ copiedAyahIdx === idx ? 'کپی شد' : 'کپی' }}</span>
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
                    @click="toggleAyahTranslationAudio(idx)"
                  >
                    <Pause v-if="playingAyahIdx === idx && playingStage === 'translation' && isAudioPlaying" :size="14" aria-hidden="true" />
                    <Volume2 v-else :size="14" aria-hidden="true" />
                    <span>{{ playingAyahIdx === idx && playingStage === 'translation' && isAudioPlaying ? 'توقف ترجمه' : 'ترجمه گویا' }}</span>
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
                    @click="toggleAyahAudio(idx)"
                  >
                    <Pause v-if="playingAyahIdx === idx && playingStage === 'arabic' && isAudioPlaying" :size="14" aria-hidden="true" />
                    <Play v-else :size="14" aria-hidden="true" />
                    <span>{{ playingAyahIdx === idx && playingStage === 'arabic' && isAudioPlaying ? 'توقف' : 'پخش تلاوت' }}</span>
                  </button>
                </div>
              </div>
              <p class="ayah-ar" :style="{ fontSize: `${fontSize}px` }">{{ ayah.arabic }}</p>
              <p
                v-if="showQuranTranslation"
                class="ayah-fa"
                :class="{ 'is-playing-fa': playingAyahIdx === idx && playingStage === 'translation' }"
              >
                {{ ayah.translation }}
              </p>
            </div>
          </template>
        </div>

        <div v-if="quranMode === 'surah'" class="dua-nav-footer">
          <button
            type="button"
            class="btn btn-outline btn-sm"
            :disabled="selectedSurahNum <= 1"
            @click="loadSurah(selectedSurahNum - 1); scrollToSurahTop()"
          >
            <ChevronRight :size="16" aria-hidden="true" />
            <span>سوره قبلی</span>
          </button>
          <button type="button" class="btn btn-ghost btn-sm" @click="scrollToSurahTop">
            بازگشت به بالا
          </button>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="selectedSurahNum >= 114"
            @click="loadSurah(selectedSurahNum + 1); scrollToSurahTop()"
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
            @click="loadPage(selectedPageNum - 1); scrollToSurahTop()"
          >
            <ChevronRight :size="16" aria-hidden="true" />
            <span>صفحه قبلی</span>
          </button>
          <button type="button" class="btn btn-ghost btn-sm" @click="scrollToSurahTop">
            بازگشت به بالا
          </button>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="selectedPageNum >= 604"
            @click="loadPage(selectedPageNum + 1); scrollToSurahTop()"
          >
            <span>صفحه بعدی</span>
            <ChevronLeft :size="16" aria-hidden="true" />
          </button>
        </div>
      </div>
    </template>

    <!-- TAB 2: ESTEKHAREH WITH QURAN (ALL 302 ODD PAGES — CLEAN TWO-STATE FLOW) -->
    <template v-else-if="activeTab === 'estekhareh'">
      <div ref="estekharehStageRef" class="estekhareh-stage">
        <!-- STATE 1: NIYYAT & START -->
        <div v-if="!estekharehResult" class="estekhareh-top-grid">
          <div class="card estekhareh-action-card">
            <div class="estekhareh-hero-badge">
              <Sparkles :size="15" />
              <span>استخاره آنلاین با قرآن کریم</span>
            </div>
            <div class="bismillah-estekhareh">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</div>
            <div class="dua-quote-box">
              <p class="dua-quote-ar">{{ ESTEKHAREH_DUA.arabic }}</p>
              <p class="muted small" style="line-height: 1.85; margin: 0">{{ ESTEKHAREH_DUA.persian }}</p>
            </div>

            <div class="field" style="width: 100%; text-align: right">
              <label for="estekhareh-niyyat">نیت استخاره (اختیاری — محرمانه نزد خودتان)</label>
              <input
                id="estekhareh-niyyat"
                v-model="estekharehNiyyat"
                class="input"
                placeholder="نیت خود را با حضور قلب در ذهن بیاورید یا اینجا بنویسید..."
                @keyup.enter="performEstekhareh"
              />
            </div>

            <div class="estekhareh-cta-row">
              <button
                type="button"
                class="btn btn-primary estekhareh-main-btn"
                :disabled="estekharehOpening"
                @click="performEstekhareh"
              >
                <Compass :size="20" />
                <span>{{ estekharehOpening ? 'در حال گشودن مصحف شریف...' : 'انجام استخاره با قرآن کریم' }}</span>
              </button>
            </div>

            <div class="page-lookup-bar">
              <span class="muted small">یا مشاهده مستقیم بر اساس شماره صفحه فرد مصحف (۱ تا ۶۰۳):</span>
              <div class="lookup-controls">
                <input
                  v-model="estekharehLookupPage"
                  type="number"
                  min="1"
                  max="603"
                  class="input lookup-input"
                  dir="ltr"
                  aria-label="شماره صفحه مصحف"
                  placeholder="مثلاً 297"
                  @keyup.enter="lookupEstekharehByPage"
                />
                <button type="button" class="btn btn-outline btn-sm" @click="lookupEstekharehByPage">
                  مشاهده صفحه
                </button>
              </div>
            </div>
          </div>

          <div class="card estekhareh-guide-card">
            <h3 style="margin-top: 0">آداب و شرایط استخاره با قرآن</h3>
            <div class="etiquette-list">
              <div v-for="st in ESTEKHAREH_STEPS" :key="st.step" class="etiquette-item">
                <span class="et-num">{{ toPersianDigits(st.step) }}</span>
                <div>
                  <strong>{{ st.title }}</strong>
                  <p class="muted small" style="margin-top: 4px; line-height: 1.75">{{ st.text }}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- STATE 2: DEDICATED ESTEKHAREH RESULT VIEW -->
        <article v-else class="card estekhareh-result-card estekhareh-result-focused">
          <div class="estekhareh-result-topbar">
            <button type="button" class="btn btn-outline btn-sm" @click="resetEstekhareh">
              <RotateCcw :size="15" />
              <span>بازگشت و استخاره جدید</span>
            </button>
            <div class="estekhareh-result-top-actions">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                :disabled="generatingCard"
                @click="downloadEstekharehCard"
              >
                <ImageDown :size="15" />
                <span>{{ generatingCard ? 'در حال ساخت تصویر...' : 'ذخیره تصویر نتیجه' }}</span>
              </button>
            </div>
          </div>

          <div class="verdict-banner" :class="verdictToneClass(estekharehResult.level)">
            <div class="verdict-main">
              <span class="verdict-kicker">نتیجه استخاره شما</span>
              <h2 class="verdict-title">{{ estekharehResult.result }}</h2>
              <p v-if="estekharehNiyyat.trim()" class="verdict-niyyat">
                نیت: {{ estekharehNiyyat.trim() }}
              </p>
            </div>
            <div class="verdict-meta-chips">
              <span class="verdict-chip">{{ verdictToneLabel(estekharehResult.level) }}</span>
              <span class="verdict-chip tabular">صفحه {{ toPersianDigits(estekharehResult.page) }}</span>
              <span class="verdict-chip tabular">جزء {{ toPersianDigits(estekharehResult.juz) }}</span>
              <span class="verdict-chip">سوره {{ estekharehResult.surah }} — آیه {{ toPersianDigits(estekharehResult.ayah) }}</span>
            </div>
          </div>

          <!-- Quranic Ayah Block -->
          <div class="estekhareh-ayah-box">
            <div class="estekhareh-ayah-head">
              <div>
                <strong class="surah-mini-ar">{{ estekharehResult.surahAr || `سوره ${estekharehResult.surah}` }}</strong>
                <span class="muted small"> • سوره {{ estekharehResult.surah }}، آیه {{ toPersianDigits(estekharehResult.ayah) }}</span>
              </div>
              <button
                type="button"
                class="btn btn-outline btn-sm"
                @click="jumpToJuzRecitation(estekharehResult.surahNumber)"
              >
                <BookOpen :size="14" />
                <span>مطالعه کامل این سوره در قرآن</span>
              </button>
            </div>
            <p class="ayah-ar" style="font-size: 25px; margin-top: 12px">{{ estekharehResult.arabic }}</p>
            <p class="ayah-fa">{{ estekharehResult.translation }}</p>
          </div>

          <!-- 3 Aviny Interpretation Cards: General, Marriage, Business -->
          <div class="interpretation-grid">
            <div class="interp-card">
              <div class="interp-head">
                <Scale :size="18" color="var(--primary)" />
                <h3>نتیجه کلی</h3>
              </div>
              <p>{{ estekharehResult.general }}</p>
            </div>

            <div class="interp-card">
              <div class="interp-head">
                <HeartHandshake :size="18" color="var(--accent)" />
                <h3>نتیجه ازدواج</h3>
              </div>
              <p>{{ estekharehResult.marriage }}</p>
            </div>

            <div class="interp-card">
              <div class="interp-head">
                <Briefcase :size="18" color="var(--primary)" />
                <h3>نتیجه معامله و کار</h3>
              </div>
              <p>{{ estekharehResult.business }}</p>
            </div>
          </div>

          <!-- Dedicated Shareable Result Bar -->
          <div class="estekhareh-share-bar">
            <div class="estekhareh-share-lead">
              <Share2 :size="16" />
              <span>اشتراک‌گذاری نتیجه این استخاره:</span>
            </div>
            <div class="estekhareh-share-actions">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                :disabled="generatingCard"
                @click="downloadEstekharehCard"
              >
                <ImageDown :size="15" />
                <span>{{ generatingCard ? 'در حال ساخت تصویر...' : 'دانلود تصویر نتیجه' }}</span>
              </button>
              <button type="button" class="btn btn-outline btn-sm" @click="copyEstekharehText">
                <Check v-if="copiedKind === 'text'" :size="15" />
                <Copy v-else :size="15" />
                <span>{{ copiedKind === 'text' ? 'متن کپی شد' : 'کپی متن کامل' }}</span>
              </button>
              <button type="button" class="btn btn-outline btn-sm" @click="copyEstekharehLink">
                <Check v-if="copiedKind === 'link'" :size="15" />
                <Link2 v-else :size="15" />
                <span>{{ copiedKind === 'link' ? 'لینک کپی شد' : 'کپی لینک' }}</span>
              </button>
              <button type="button" class="btn btn-outline btn-sm eitaa-btn" @click="shareEstekharehEitaa">
                <Send :size="14" />
                <span>ارسال در ایتا</span>
              </button>
              <button
                v-if="supportsNativeShare"
                type="button"
                class="btn btn-outline btn-sm"
                @click="nativeShareEstekhareh"
              >
                <Share2 :size="14" />
                <span>اشتراک سریع</span>
              </button>
            </div>
          </div>
        </article>
      </div>
    </template>

    <!-- TAB 2: SAHIFA SAJJADIYA — COMPLETE 54 DUAS QURAN-LIKE READER -->
    <template v-else-if="activeTab === 'sahifa'">
      <div class="card sahifa-controls">
        <div class="filter-pills">
          <button
            v-for="cat in sahifaCategories"
            :key="cat"
            type="button"
            class="pill-btn"
            :class="{ active: sahifaCategory === cat }"
            @click="sahifaCategory = cat"
          >
            {{ cat }}
          </button>
        </div>

        <div class="controls-bar-inner">
          <div class="control-item">
            <label for="sahifa-dua-select">انتخاب از ۵۴ دعای صحیفه</label>
            <select
              id="sahifa-dua-select"
              class="select"
              :value="selectedDua?.number"
              @change="selectedDuaNumber = Number(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="dua in filteredSahifaDuas" :key="dua.number" :value="dua.number">
                دعای {{ toPersianDigits(dua.number) }} — {{ dua.titleFa }}
              </option>
            </select>
          </div>

          <div class="control-item">
            <label for="sahifa-search-input">جستجو در عنوان و متن دعاها</label>
            <div class="search-inline">
              <Search :size="16" class="search-ico" />
              <input id="sahifa-search-input" v-model="sahifaSearch" class="input search-inp" placeholder="مثلاً: مکارم اخلاق، توبه، والدین..." />
            </div>
          </div>

          <div class="control-item">
            <label>تنظیمات خوانش</label>
            <div class="zoom-row">
              <button type="button" class="btn btn-outline btn-sm" aria-label="کاهش اندازه خط دعا" @click="sahifaFontSize = Math.max(18, sahifaFontSize - 2)">
                A-
              </button>
              <span class="tabular">{{ toPersianDigits(sahifaFontSize) }}px</span>
              <button type="button" class="btn btn-outline btn-sm" aria-label="افزایش اندازه خط دعا" @click="sahifaFontSize = Math.min(34, sahifaFontSize + 2)">
                A+
              </button>
              <button
                type="button"
                class="btn btn-outline btn-sm"
                :title="showSahifaTranslation ? 'پنهان‌کردن ترجمه' : 'نمایش ترجمه'"
                @click="showSahifaTranslation = !showSahifaTranslation"
              >
                <Eye v-if="showSahifaTranslation" :size="14" />
                <EyeOff v-else :size="14" />
                <span>ترجمه</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="loadingSahifa" class="card empty-state">در حال بارگذاری ۵۴ دعای صحیفه سجادیه...</div>
      <div v-else-if="filteredSahifaDuas.length === 0 || !selectedDua" class="card empty-state">
        دعایی با این جستجو یا دسته‌بندی یافت نشد.
      </div>

      <div v-else class="sahifa-layout">
        <!-- 54-Dua Index Sidebar -->
        <aside class="card sahifa-index" aria-label="فهرست ۵۴ دعای صحیفه سجادیه">
          <div class="index-head">
            <strong>فهرست ۵۴ دعا</strong>
            <span class="muted small">{{ toPersianDigits(filteredSahifaDuas.length) }} مورد</span>
          </div>
          <div class="index-list">
            <button
              v-for="dua in filteredSahifaDuas"
              :key="dua.number"
              type="button"
              class="index-item"
              :class="{ active: dua.number === selectedDua.number }"
              @click="selectedDuaNumber = dua.number"
            >
              <span class="index-num">{{ toPersianDigits(dua.number) }}</span>
              <span class="index-text">
                <strong>{{ dua.titleFa }}</strong>
                <small>{{ dua.category }}</small>
              </span>
            </button>
          </div>
        </aside>

        <!-- Quran-Style Dua Sheet -->
        <article class="card surah-sheet sahifa-sheet">
          <div class="surah-head">
            <div class="dua-badges">
              <span class="badge badge-primary">دعای {{ toPersianDigits(selectedDua.number) }} از ۵۴</span>
              <span class="badge badge-accent">{{ selectedDua.category }}</span>
            </div>
            <h2 class="surah-arabic">{{ selectedDua.titleAr }}</h2>
            <h3 class="dua-title-fa">{{ selectedDua.titleFa }}</h3>
            <p class="muted">{{ selectedDua.summary }}</p>
            <div class="bismillah-line">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</div>
          </div>

          <div class="ayah-list">
            <div v-for="verse in selectedDua.verses" :key="verse.id" class="ayah-row">
              <div class="ayah-top">
                <span class="ayah-num">فراز {{ toPersianDigits(verse.id) }}</span>
              </div>
              <p class="ayah-ar" :style="{ fontSize: `${sahifaFontSize}px` }">{{ verse.arabic }}</p>
              <p v-if="showSahifaTranslation" class="ayah-fa">{{ verse.persian }}</p>
            </div>
          </div>

          <div class="dua-nav-footer">
            <button
              type="button"
              class="btn btn-outline"
              :disabled="currentDuaIndex <= 0"
              @click="prevSahifaDua"
            >
              <ChevronRight :size="16" />
              <span>دعای قبلی</span>
            </button>
            <span class="muted small tabular">
              دعای {{ toPersianDigits(selectedDua.number) }} از ۵۴
            </span>
            <button
              type="button"
              class="btn btn-primary"
              :disabled="currentDuaIndex < 0 || currentDuaIndex >= filteredSahifaDuas.length - 1"
              @click="nextSahifaDua"
            >
              <span>دعای بعدی</span>
              <ChevronLeft :size="16" />
            </button>
          </div>
        </article>
      </div>

      <!-- Optional extra admin-managed Sahifa notes -->
      <div v-if="extraSahifaItems.length" class="card" style="margin-top: 20px">
        <h3 style="margin-top: 0">شرح‌ها و فرازهای منتخب پایگاه مسجد</h3>
        <div class="extra-list">
          <div v-for="item in extraSahifaItems" :key="item.id" class="extra-item">
            <div class="meta-inline">
              <span class="meta-cat">{{ item.category || 'صحیفه سجادیه' }}</span>
              <span v-if="item.source" class="muted small">• {{ item.source }}</span>
            </div>
            <h4>{{ item.title }}</h4>
            <p v-if="item.text_ar" class="ayah-ar" style="font-size: 1.35rem">{{ item.text_ar }}</p>
            <p class="ayah-fa">{{ item.text_fa }}</p>
          </div>
        </div>
      </div>
    </template>

    <!-- TAB 3: KHATM-E-QURAN (Simple Anonymous Global Participation) -->
    <template v-else-if="activeTab === 'khatm'">
      <div class="khatm-top-grid">
        <div class="card khatm-progress-card">
          <div class="khatm-card-head">
            <div>
              <h3 style="margin: 0">پیشرفت ختم جمعی فعلی (دور {{ toPersianDigits(khatmSummary.round_number) }})</h3>
              <p class="muted small">مشارکت همگانی کاربران و مهمانان روی سرور — بدون نیاز به ثبت نام</p>
            </div>
            <span v-if="khatmSummary.completed_rounds > 0" class="badge badge-accent tabular">
              {{ toPersianDigits(khatmSummary.completed_rounds) }} ختم کامل‌شده
            </span>
          </div>

          <div class="khatm-big-stat">
            <strong class="tabular">{{ toPersianDigits(khatmSummary.covered_count) }} <small>/ ۳۰ جزء پوشش‌داده‌شده</small></strong>
            <span class="badge badge-primary tabular">{{ toPersianDigits(khatmProgressPercent) }}٪ این دور</span>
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
            <div class="muted small" style="font-weight: 700; margin-bottom: 6px">آخرین قرائت‌های ثبت‌شده (عمومی):</div>
            <div v-for="c in khatmSummary.recent_contributions.slice(0, 6)" :key="c.id" class="recent-khatm-row">
              <span>{{ toPersianDigits(c.label) }}</span>
              <span class="muted small">{{ formatJalaliDate(c.created_at) }}</span>
            </div>
          </div>
        </div>

        <div class="card khatm-planner-card">
          <div class="planner-title">
            <BookCheck :size="19" color="var(--primary)" />
            <h3 style="margin: 0">ثبت سهم شما در ختم جمعی</h3>
          </div>
          <p class="muted small">هر بخش یا جزء که قصد قرائت آن را دارید از جدول پایین انتخاب کنید یا بنویسید و ثبت نمایید:</p>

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

          <div style="display: flex; gap: 10px; flex-wrap: wrap; margin-top: auto">
            <button
              type="button"
              class="btn btn-primary"
              :disabled="savingKhatm"
              @click="submitKhatmPledge"
            >
              <Check :size="15" />
              <span>{{ savingKhatm ? 'در حال ثبت...' : 'ثبت مشارکت در ختم جمعی' }}</span>
            </button>
            <button
              v-if="selectedJuzs.length || customReading"
              type="button"
              class="btn btn-outline btn-sm"
              @click="selectedJuzs = []; customReading = ''"
            >
              پاک کردن انتخاب
            </button>
          </div>
        </div>
      </div>

      <!-- 30 Juz Global Selection Grid -->
      <div class="card" style="margin-bottom: 20px">
        <div class="khatm-card-head" style="margin-bottom: 14px">
          <div>
            <h3 style="margin: 0">انتخاب از بین ۳۰ جزء قرآن کریم</h3>
            <p class="muted small">اجزایی که سبز شده‌اند در دور فعلی سهم‌گیری شده‌اند؛ روی هر جزء برای انتخاب یا لغو انتخاب خود کلیک کنید</p>
          </div>
        </div>

        <div class="juz-grid">
          <div
            v-for="item in QURAN_JUZ_LIST"
            :key="item.juz"
            class="juz-card"
            :class="{
              done: selectedJuzs.includes(item.juz),
              covered: (khatmSummary.juz_counts[String(item.juz)] || 0) > 0 && !selectedJuzs.includes(item.juz),
            }"
            @click="toggleJuz(item.juz)"
          >
            <div class="juz-head">
              <span class="juz-badge">
                <Check v-if="selectedJuzs.includes(item.juz)" :size="14" />
                <span v-else>{{ toPersianDigits(item.juz) }}</span>
              </span>
              <strong>{{ item.title }}</strong>
            </div>
            <div class="juz-range">{{ item.rangeLabel }}</div>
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
                @click.stop="jumpToJuzRecitation(item.startSurah)"
              >
                تلاوت این جزء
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
              <span class="et-num">{{ toPersianDigits(idx + 1) }}</span>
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

      <!-- Khatm-e-Quran Dua (Quran-style Arabic + Persian) -->
      <div class="card surah-sheet" style="margin-top: 20px">
        <div class="surah-head">
          <span class="badge badge-accent">پس از اتمام ختم</span>
          <h2 class="surah-arabic">دُعَاءُ خَتْمِ الْقُرْآنِ الْكَرِيمِ</h2>
          <p class="muted">دعای نورانی و مستحب پس از پایان تلاوت کل قرآن مجید</p>
        </div>
        <div class="ayah-list">
          <div v-for="v in KHATM_DUA_VERSES" :key="v.id" class="ayah-row">
            <div class="ayah-top">
              <span class="ayah-num">فراز {{ toPersianDigits(v.id) }}</span>
            </div>
            <p class="ayah-ar" style="font-size: 23px">{{ v.arabic }}</p>
            <p class="ayah-fa">{{ v.persian }}</p>
          </div>
        </div>
      </div>
    </template>

    <!-- TAB 4: SALAVAT & TASBIH HAZRAT ZAHRA -->
    <template v-else>
      <div class="zikr-grid">
        <div class="card zikr-card">
          <span class="badge badge-primary">تسبیحات حضرت فاطمه زهرا (س)</span>
          <h3>{{ tasbihStage.label }}</h3>
          <button type="button" class="zikr-circle" aria-label="ثبت یک ذکر تسبیح" @click="tapTasbih">
            <div class="zikr-num">{{ formatNumberFa(tasbihStage.step) }}</div>
            <div class="muted small">از {{ formatNumberFa(tasbihStage.target) }}</div>
          </button>
          <div class="progress-track" style="width: 100%">
            <div class="progress-fill" :style="{ width: `${Math.min(100, tasbihCount)}%` }" />
          </div>
          <div class="zikr-actions">
            <button type="button" class="btn btn-primary" @click="tapTasbih">ثبت ذکر (+۱)</button>
            <button type="button" class="btn btn-outline" @click="tasbihCount = 0">
              <RotateCcw :size="15" /> شروع مجدد
            </button>
          </div>
        </div>

        <div class="card zikr-card">
          <span class="badge badge-accent">پویش {{ formatNumberFa(zikrGoal) }} صلوات جمعی</span>
          <h3>اللّهُمَّ صَلِّ عَلی مُحَمَّدٍ وَ آلِ مُحَمَّدٍ</h3>
          <div class="global-count-box">
            <div class="muted small">شمارش زنده دوره فعلی از هدف {{ formatNumberFa(zikrGoal) }}</div>
            <div class="global-num tabular">
              {{ formatNumberFa(globalSalavat) }}
              <small style="font-size: 0.9rem; font-weight: 600; color: var(--text-muted)">/ {{ formatNumberFa(zikrGoal) }}</small>
            </div>
            <div class="progress-track" style="width: 100%; height: 9px; margin-block: 6px">
              <div class="progress-fill" :style="{ width: `${zikrProgressPercent}%` }" />
            </div>
            <div class="muted small tabular">
              سهم این نشست شما: {{ formatNumberFa(personalSalavat) }} صلوات
              <template v-if="zikrCompletedCycles > 0">
                · دوره‌های کامل‌شده: <strong>{{ formatNumberFa(zikrCompletedCycles) }}</strong> (مجموع کل: {{ formatNumberFa(zikrTotalAllTime) }})
              </template>
            </div>
          </div>
          <div class="zikr-actions">
            <button type="button" class="btn btn-primary" :disabled="sendingSalavat" @click="sendSalavat(1)">
              <Heart :size="16" /> ارسال ۱ صلوات
            </button>
            <button type="button" class="btn btn-accent" :disabled="sendingSalavat" @click="sendSalavat(10)">
              +۱۰ صلوات
            </button>
            <button type="button" class="btn btn-outline" :disabled="sendingSalavat" @click="sendSalavat(100)">
              +۱۰۰ صلوات
            </button>
          </div>
          <p class="muted small" style="text-align: center; margin-top: 8px">
            شمارنده با رسیدن به {{ formatNumberFa(zikrGoal) }} صلوات به‌صورت خودکار دور جدید را آغاز می‌کند.
          </p>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.hub-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}
.hub-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 10px 16px;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  font-weight: 700;
  font-size: 0.9rem;
  cursor: pointer;
  transition: all 0.16s ease;
}
.hub-tab:hover {
  border-color: var(--primary);
  color: var(--primary);
}
.hub-tab.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
  box-shadow: 0 4px 12px rgba(13, 110, 99, 0.18);
}

.tab-banner {
  margin-bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: linear-gradient(135deg, var(--bg-card), var(--bg-subtle));
}
.tab-banner-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.tab-banner h2 {
  margin: 4px 0 0;
  font-size: 1.25rem;
}

.quran-controls-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 20px;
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
.mode-switch {
  display: inline-flex;
  padding: 4px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  gap: 4px;
  flex-wrap: wrap;
}
.mode-switch-btn {
  padding: 7px 14px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease;
}
.mode-switch-btn:hover {
  color: var(--text-main);
}
.mode-switch-btn.active {
  background: var(--primary);
  color: #ffffff;
}
[data-theme='dark'] .mode-switch-btn.active {
  color: #042f2e;
}
.page-stepper {
  display: flex;
  align-items: center;
  gap: 6px;
}
.page-num-input {
  text-align: center;
  font-weight: 700;
  min-width: 72px;
}
.page-surah-divider {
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
.controls-bar {
  display: grid;
  grid-template-columns: minmax(200px, 1.25fr) minmax(175px, 1fr) minmax(210px, 1.1fr);
  gap: 14px;
  align-items: end;
}
.sahifa-controls {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-bottom: 20px;
}
.controls-bar-inner {
  display: grid;
  grid-template-columns: 1.3fr 1fr auto;
  gap: 14px;
  align-items: end;
}
.quran-reading-tools {
  display: flex;
  align-items: center;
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
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}
.dock-mode-btn.active {
  background: var(--primary);
  color: #ffffff;
}
[data-theme='dark'] .dock-mode-btn.active {
  color: #042f2e;
}
.ayah-trans-btn.is-playing-trans {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: #8f6518;
}
[data-theme='dark'] .ayah-trans-btn.is-playing-trans {
  color: var(--accent);
}
.ayah-fa.is-playing-fa {
  color: var(--text-main);
  padding-inline-start: 10px;
  border-inline-start: 2px solid var(--accent);
}
@media (max-width: 1080px) {
  .controls-bar {
    grid-template-columns: 1fr 1fr;
  }
}
@media (max-width: 900px) {
  .controls-bar-inner {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 640px) {
  .controls-bar {
    grid-template-columns: 1fr;
  }
  .surah-sheet {
    padding: 18px 14px;
  }
  .mode-switch {
    width: 100%;
  }
  .mode-switch-btn {
    flex: 1 1 0;
    text-align: center;
    font-size: 0.79rem;
    padding: 7px 10px;
  }
  .shared-audio-controls {
    width: 100%;
    justify-content: space-between;
    flex-wrap: wrap;
  }
}
.control-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.85rem;
  font-weight: 600;
}
.zoom-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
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

/* Sahifa 2-column Quran-like layout */
.sahifa-layout {
  display: grid;
  grid-template-columns: 310px 1fr;
  gap: 18px;
  align-items: start;
}
@media (max-width: 980px) {
  .sahifa-layout {
    grid-template-columns: 1fr;
  }
  .sahifa-index {
    position: static;
    max-height: 290px;
  }
}
.sahifa-index {
  position: sticky;
  top: 112px;
  max-height: 76vh;
  display: flex;
  flex-direction: column;
  padding: 14px;
}
.index-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--border-color);
  font-size: 0.92rem;
}
.index-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
  padding-left: 4px;
}
.index-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  text-align: right;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-main);
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.index-item:hover {
  background: var(--bg-subtle);
}
.index-item.active {
  background: var(--primary-soft);
  border-color: color-mix(in srgb, var(--primary) 35%, transparent);
}
.index-num {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--primary);
  font-weight: 800;
  font-size: 0.8rem;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.index-item.active .index-num {
  background: var(--primary);
  color: #fff;
}
.index-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.index-text strong {
  font-size: 0.84rem;
  line-height: 1.45;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.index-text small {
  font-size: 0.74rem;
  color: var(--text-muted);
}

/* Quran & Sahifa Calligraphic Sheet */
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
  gap: 8px;
  flex-wrap: wrap;
}
.surah-arabic {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 2rem;
  margin: 10px 0 4px;
  color: var(--primary);
  line-height: 1.65;
}
.dua-title-fa {
  margin: 2px 0 8px;
  font-size: 1.08rem;
  color: var(--text-main);
}
.bismillah-line {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.45rem;
  color: var(--accent);
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
}
.ayah-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.ayah-row {
  padding: 14px 16px 18px;
  border-radius: 12px;
  border: 1px solid transparent;
  border-bottom: 1px dashed var(--border-color);
  scroll-margin-top: 210px;
  transition: background-color 0.22s ease, border-color 0.22s ease, box-shadow 0.22s ease;
}
.ayah-row:last-child {
  border-bottom: none;
}
.ayah-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.ayah-num {
  padding: 3px 10px;
  border-radius: 99px;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.78rem;
  font-weight: 700;
}
.ayah-medallion {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.05rem;
  font-weight: 700;
  padding: 2px 11px;
  border-radius: 99px;
  background: var(--primary-soft);
  color: var(--primary);
}
.ayah-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ayah-action-btn {
  min-height: 30px;
  padding: 4px 10px;
  font-size: 0.78rem;
}
.surah-head-actions {
  margin-top: 14px;
  display: flex;
  justify-content: center;
}
.sr-audio {
  display: none;
}
.shared-audio-bar {
  position: sticky;
  top: 114px;
  z-index: 25;
  overflow: hidden;
  margin-bottom: 20px;
  border-radius: 14px;
  background: color-mix(in srgb, var(--bg-card) 92%, transparent);
  backdrop-filter: blur(14px);
  border: 1px solid color-mix(in srgb, var(--primary) 28%, var(--border-color));
  box-shadow: var(--shadow-md);
}
.shared-audio-progress-line {
  height: 3px;
  background: linear-gradient(90deg, var(--primary), var(--accent));
  transition: width 0.3s ease;
}
.shared-audio-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 11px 14px;
}
.shared-audio-transport {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.player-play-circle {
  width: 38px;
  height: 38px;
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
.shared-audio-info {
  flex: 1 1 240px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.shared-audio-scrubber {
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
  font-size: 0.75rem;
  color: var(--text-muted);
  min-width: 32px;
  text-align: center;
}
.shared-audio-reciter {
  font-size: 0.78rem;
  font-weight: 500;
}
.shared-audio-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ayah-row.is-playing-row {
  background: color-mix(in srgb, var(--primary) 6%, var(--bg-card));
  border-color: color-mix(in srgb, var(--primary) 26%, transparent);
  border-inline-start: 3px solid var(--primary);
  box-shadow: var(--shadow-sm);
}
@media (max-width: 768px) {
  .shared-audio-bar {
    top: 60px;
  }
  .ayah-row {
    scroll-margin-top: 175px;
    padding: 12px 10px 16px;
  }
  .shared-audio-reciter {
    display: none;
  }
}
.shared-audio-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--primary);
}
.ayah-audio {
  height: 34px;
  flex: 1 1 240px;
  max-width: 360px;
}
.ayah-play-btn {
  min-height: 32px;
  padding: 5px 12px;
  font-size: 0.8rem;
}
.ayah-play-btn.is-playing {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary);
}
.ayah-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  line-height: 2.35;
  margin: 0 0 8px;
  color: var(--text-main);
}
.ayah-fa {
  margin: 0;
  font-size: 0.96rem;
  color: var(--text-muted);
  line-height: 1.95;
}
.dua-nav-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
}
.extra-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.extra-item {
  padding-bottom: 14px;
  border-bottom: 1px dashed var(--border-color);
}
.extra-item:last-child {
  border-bottom: none;
  padding-bottom: 0;
}
.extra-item h4 {
  margin: 6px 0 8px;
}

/* Khatm-e-Quran Styles */
.khatm-top-grid {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  gap: 18px;
  margin-bottom: 20px;
}
@media (max-width: 860px) {
  .khatm-top-grid {
    grid-template-columns: 1fr;
  }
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
.niyyat-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.84rem;
  font-weight: 600;
}
.planner-title {
  display: flex;
  align-items: center;
  gap: 8px;
}
.pace-pills {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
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
.plan-stat-wide {
  grid-column: 1 / -1;
  background: var(--primary-soft);
}
.finish-date {
  color: var(--primary);
  font-size: 0.98rem;
}

.juz-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 175px), 1fr));
  gap: 10px;
}

@media (max-width: 520px) {
  .juz-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .recent-khatm-row {
    flex-wrap: wrap;
  }
}
.juz-card {
  padding: 12px;
  border-radius: 12px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
}
.juz-card:hover {
  border-color: var(--primary);
  transform: translateY(-1px);
}
.juz-card.done {
  background: var(--primary-soft);
  border-color: color-mix(in srgb, var(--primary) 42%, transparent);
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
.juz-card.done .juz-badge {
  background: var(--primary);
  color: #fff;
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
  margin-top: auto;
  padding-top: 4px;
}
.juz-read-btn {
  border: none;
  background: transparent;
  color: var(--primary);
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  padding: 2px 6px;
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
@media (max-width: 860px) {
  .khatm-info-grid {
    grid-template-columns: 1fr;
  }
}
.etiquette-list {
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
.hadith-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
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

/* Zikr / Salavat styles */
.zikr-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
@media (max-width: 820px) {
  .zikr-grid {
    grid-template-columns: 1fr;
  }
}
.zikr-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 26px;
  text-align: center;
}
.zikr-circle {
  width: 150px;
  height: 150px;
  border-radius: 50%;
  border: 6px solid var(--primary);
  background: var(--primary-soft);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  transition: transform 0.12s;
}
.zikr-circle:active {
  transform: scale(0.95);
}
.zikr-num {
  font-size: 2.5rem;
  font-weight: 800;
  color: var(--primary);
}
.global-count-box {
  width: 100%;
  padding: 18px;
  border-radius: 16px;
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.global-num {
  font-size: 2.2rem;
  font-weight: 800;
  color: var(--primary);
}
.zikr-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: var(--text-muted);
}
.muted {
  color: var(--text-muted);
  margin: 0;
}
.small {
  font-size: 0.8rem;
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
.juz-card.covered {
  border-color: rgba(16, 185, 129, 0.45);
  background: rgba(16, 185, 129, 0.05);
}

/* Estekhareh with Quran styles */
.estekhareh-top-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 18px;
  margin-bottom: 20px;
}
@media (max-width: 900px) {
  .estekhareh-top-grid {
    grid-template-columns: 1fr;
  }
}
.estekhareh-action-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 14px;
  padding: 24px;
}
.bismillah-estekhareh {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.7rem;
  color: var(--primary);
}
.dua-quote-box {
  width: 100%;
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
}
.dua-quote-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.3rem;
  line-height: 2.1;
  color: var(--text-main);
  margin: 0 0 6px;
}
.estekhareh-cta-row {
  display: flex;
  justify-content: center;
  width: 100%;
}
.estekhareh-main-btn {
  min-width: 240px;
  min-height: 46px;
  font-size: 0.96rem;
}
.page-lookup-bar {
  width: 100%;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.lookup-controls {
  display: flex;
  align-items: center;
  gap: 8px;
}
.lookup-input {
  width: 110px;
  text-align: center;
}
.estekhareh-result-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
}
.verdict-banner {
  padding: 18px 20px;
  border-radius: 14px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}
.verdict-very_good,
.verdict-good {
  background: color-mix(in srgb, #059669 13%, var(--bg-card));
  border: 1px solid color-mix(in srgb, #059669 35%, transparent);
  color: #065f46;
}
[data-theme='dark'] .verdict-very_good,
[data-theme='dark'] .verdict-good {
  color: #6ee7b7;
}
.verdict-neutral {
  background: color-mix(in srgb, #d97706 14%, var(--bg-card));
  border: 1px solid color-mix(in srgb, #d97706 38%, transparent);
  color: #92400e;
}
[data-theme='dark'] .verdict-neutral {
  color: #fcd34d;
}
.verdict-bad,
.verdict-very_bad {
  background: color-mix(in srgb, #dc2626 12%, var(--bg-card));
  border: 1px solid color-mix(in srgb, #dc2626 35%, transparent);
  color: #991b1b;
}
[data-theme='dark'] .verdict-bad,
[data-theme='dark'] .verdict-very_bad {
  color: #fca5a5;
}
.verdict-kicker {
  display: block;
  font-size: 0.78rem;
  font-weight: 700;
  opacity: 0.85;
}
.verdict-title {
  margin: 2px 0 0;
  font-size: 1.5rem;
}
.verdict-meta-chips {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}
.verdict-chip {
  padding: 4px 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--bg-card) 76%, transparent);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  font-size: 0.8rem;
  font-weight: 700;
}
.estekhareh-ayah-box {
  padding: 18px 20px;
  border-radius: 14px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
}
.estekhareh-ayah-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.surah-mini-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.25rem;
  color: var(--primary);
}
.interpretation-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
@media (max-width: 860px) {
  .interpretation-grid {
    grid-template-columns: 1fr;
  }
}
.interp-card {
  padding: 16px;
  border-radius: 12px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.interp-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.interp-head h3 {
  margin: 0;
  font-size: 0.98rem;
}
.interp-card p {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.85;
  color: var(--text-main);
}
.history-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}
.history-item {
  text-align: right;
  padding: 12px;
  border-radius: 11px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: border-color 0.14s ease;
}
.history-item:hover {
  border-color: var(--primary);
}
.history-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 0.88rem;
}
.verdict-mini {
  padding: 2px 8px;
  border-radius: 7px;
  font-size: 0.74rem;
  font-weight: 700;
}

.estekhareh-share-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 18px;
  padding: 14px 16px;
  border-radius: 14px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
}

.estekhareh-share-lead {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 0.86rem;
  font-weight: 700;
  color: var(--primary);
}

.estekhareh-share-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.eitaa-btn {
  border-color: rgba(234, 88, 12, 0.35);
  color: #c2410c;
}

.eitaa-btn:hover {
  border-color: #ea580c;
  background: rgba(234, 88, 12, 0.08);
}

.estekhareh-stage {
  scroll-margin-top: 84px;
}

.estekhareh-hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 0.82rem;
  font-weight: 700;
  margin-bottom: 4px;
}

.estekhareh-main-btn {
  min-width: 260px;
  padding-inline: 26px;
  min-height: 48px;
  font-size: 1rem;
  font-weight: 700;
}

.estekhareh-result-focused {
  animation: estekharehFadeIn 0.25s ease-out;
}

@keyframes estekharehFadeIn {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.estekhareh-result-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-bottom: 14px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--border-color);
}

.estekhareh-result-top-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.verdict-niyyat {
  margin: 8px 0 0;
  font-size: 0.9rem;
  opacity: 0.92;
  background: rgba(255, 255, 255, 0.55);
  display: inline-block;
  padding: 4px 12px;
  border-radius: 8px;
}
</style>