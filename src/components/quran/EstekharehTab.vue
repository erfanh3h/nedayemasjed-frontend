<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  BookOpen,
  Briefcase,
  Check,
  Compass,
  Copy,
  HeartHandshake,
  ImageDown,
  Link2,
  RotateCcw,
  Scale,
  Send,
  Share2,
  Sparkles,
} from 'lucide-vue-next'
import {
  buildEstekharehShareText,
  ESTEKHAREH_DUA,
  ESTEKHAREH_STEPS,
  ESTEKHAREH_TOTAL_PAGES,
  getEstekharehByPageAsync,
  pickRandomEstekharehAsync,
  type EstekharehEntry,
  type EstekharehLevel,
} from '../../data/estekhareh'
import { appStore } from '../../stores/appStore'
import { renderEstekharehCardBlob } from '../../utils/estekharehCard'
import { toPersianDigits } from '../../utils/jalali'

const emit = defineEmits<{
  (e: 'open-surah', surahNumber: number): void
}>()

const route = useRoute()
const router = useRouter()

const QUICK_INTENTS = ['کار و معامله', 'امر ازدواج', 'سفر و جابه‌جایی', 'تصمیم مهم زندگی']

const estekharehNiyyat = ref('')
const estekharehResult = ref<EstekharehEntry | null>(null)
const estekharehOpening = ref(false)
const estekharehLookupPage = ref('')
const estekharehStageRef = ref<HTMLElement | null>(null)
const verdictBoxRef = ref<HTMLElement | null>(null)
const generatingCard = ref(false)
const copiedKind = ref<'' | 'text' | 'link' | 'ayah'>('')
const prepConfirmed = ref(false)
const supportsNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

function syncEstekharehUrl(page?: number) {
  const nextQuery: Record<string, string> = {}
  for (const [k, v] of Object.entries(route.query)) {
    if (typeof v === 'string') nextQuery[k] = v
  }
  nextQuery.tab = 'estekhareh'
  if (page) {
    nextQuery.page = String(page)
  } else {
    delete nextQuery.page
  }
  router.replace({ query: nextQuery }).catch(() => {})
}

function scrollToElement(el: HTMLElement | null, mode: 'center' | 'top') {
  if (!el) return
  const headerEl = document.querySelector('.header-shell') as HTMLElement | null
  const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 0
  const rect = el.getBoundingClientRect()
  const usableHeight = Math.max(240, window.innerHeight - headerHeight)
  const desiredTop =
    mode === 'center' && rect.height < usableHeight
      ? headerHeight + (usableHeight - rect.height) / 2
      : headerHeight + 14
  const targetY = Math.max(0, window.scrollY + rect.top - desiredTop)
  window.scrollTo({ top: targetY, behavior: 'smooth' })
}

function scrollToStage() {
  nextTick(() => {
    window.requestAnimationFrame(() => {
      scrollToElement(estekharehStageRef.value, 'top')
    })
  })
}

function scrollToResultCenter() {
  nextTick(() => {
    window.requestAnimationFrame(() => {
      scrollToElement(verdictBoxRef.value || estekharehStageRef.value, 'center')
    })
  })
}

function resetEstekhareh() {
  estekharehResult.value = null
  estekharehNiyyat.value = ''
  estekharehLookupPage.value = ''
  copiedKind.value = ''
  syncEstekharehUrl()
  scrollToStage()
}

function getShareUrl(entry: EstekharehEntry): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/quran?tab=estekhareh&page=${entry.page}`
}

async function performEstekhareh() {
  if (estekharehOpening.value) return
  estekharehOpening.value = true
  try {
    const [chosen] = await Promise.all([
      pickRandomEstekharehAsync(),
      new Promise((resolve) => window.setTimeout(resolve, 320)),
    ])
    estekharehResult.value = chosen
    syncEstekharehUrl(chosen.page)
    scrollToResultCenter()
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
  scrollToResultCenter()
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

async function copyAyahOnly() {
  if (!estekharehResult.value) return
  const e = estekharehResult.value
  const text = `${e.arabic}\n${e.translation}\n— سوره ${e.surah}، آیه ${toPersianDigits(e.ayah)}`
  if (await copyToClipboard(text)) {
    copiedKind.value = 'ayah'
    appStore.toast('متن آیه استخاره کپی شد.', 'success')
    window.setTimeout(() => {
      if (copiedKind.value === 'ayah') copiedKind.value = ''
    }, 2000)
  }
}

async function copyEstekharehText() {
  if (!estekharehResult.value) return
  const text = buildEstekharehShareText(
    estekharehResult.value,
    estekharehNiyyat.value,
    getShareUrl(estekharehResult.value),
  )
  if (await copyToClipboard(text)) {
    copiedKind.value = 'text'
    appStore.toast('متن کامل نتیجه استخاره کپی شد.', 'success')
    window.setTimeout(() => {
      if (copiedKind.value === 'text') copiedKind.value = ''
    }, 2200)
  }
}

async function copyEstekharehLink() {
  if (!estekharehResult.value) return
  const url = getShareUrl(estekharehResult.value)
  if (await copyToClipboard(url)) {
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
  const url = getShareUrl(entry)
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
  const url = getShareUrl(entry)
  const text = buildEstekharehShareText(entry, estekharehNiyyat.value, url)
  try {
    await navigator.share({
      title: `استخاره با قرآن — ${entry.result} (سوره ${entry.surah})`,
      text,
      url,
    })
  } catch {
    // cancelled
  }
}

function verdictToneClass(level: EstekharehLevel): string {
  return `verdict-${level}`
}

async function loadFromQueryPage() {
  const qPage = Number(route.query.page || 0)
  if (qPage >= 1 && qPage <= 604) {
    const found = await getEstekharehByPageAsync(qPage)
    if (found) estekharehResult.value = found
  }
}

watch(() => route.query.page, loadFromQueryPage)

onMounted(() => {
  try {
    localStorage.removeItem('nedayemasjed_estekhareh_history_v1')
    localStorage.removeItem('ndy_estekhareh_history_v1')
  } catch {
    // ignore
  }
  loadFromQueryPage()
})
</script>

<template>
  <div ref="estekharehStageRef" class="estekhareh-stage">
    <!-- STATE 1: NIYYAT & PREPARATION -->
    <div v-if="!estekharehResult" class="estekhareh-top-grid">
      <div class="card estekhareh-action-card">
        <div class="estekhareh-hero-badge">
          <Sparkles :size="15" aria-hidden="true" />
          <span>بانک کامل {{ toPersianDigits(ESTEKHAREH_TOTAL_PAGES) }} صفحه فرد قرآن</span>
        </div>

        <div class="bismillah-estekhareh">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</div>

        <div class="dua-quote-box">
          <p class="dua-quote-ar">{{ ESTEKHAREH_DUA.arabic }}</p>
          <p class="muted small" style="line-height: 1.85; margin: 0">{{ ESTEKHAREH_DUA.persian }}</p>
        </div>

        <div class="niyyat-box">
          <label for="estekhareh-niyyat" class="niyyat-label">نیت استخاره (اختیاری و محرمانه — بدون ذخیره در سایت)</label>
          <input
            id="estekhareh-niyyat"
            v-model="estekharehNiyyat"
            class="input"
            placeholder="نیت خود را با حضور قلب در ذهن بیاورید یا اینجا بنویسید..."
            @keyup.enter="performEstekhareh"
          />
          <div class="quick-intents">
            <button
              v-for="intent in QUICK_INTENTS"
              :key="intent"
              type="button"
              class="intent-chip"
              :class="{ active: estekharehNiyyat === intent }"
              @click="estekharehNiyyat = estekharehNiyyat === intent ? '' : intent"
            >
              {{ intent }}
            </button>
          </div>
        </div>

        <label class="prep-check">
          <input v-model="prepConfirmed" type="checkbox" />
          <span>سوره حمد، سه مرتبه توحید و سه صلوات قرائت کردم</span>
        </label>

        <div class="estekhareh-cta-row">
          <button
            type="button"
            class="btn btn-primary estekhareh-main-btn"
            :disabled="estekharehOpening"
            @click="performEstekhareh"
          >
            <Compass :size="20" :class="{ 'spin-compass': estekharehOpening }" aria-hidden="true" />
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
              class="input lookup-input tabular"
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
        <h3 class="guide-title">آداب و شرایط استخاره با قرآن</h3>
        <div class="etiquette-list">
          <div v-for="st in ESTEKHAREH_STEPS" :key="st.step" class="etiquette-item">
            <span class="et-num tabular">{{ toPersianDigits(st.step) }}</span>
            <div>
              <strong>{{ st.title }}</strong>
              <p class="muted small" style="margin-top: 4px; line-height: 1.8">{{ st.text }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- STATE 2: DEDICATED ESTEKHAREH RESULT VIEW -->
    <article v-else class="card estekhareh-result-card estekhareh-result-focused">
      <div class="estekhareh-result-topbar">
        <button type="button" class="btn btn-outline btn-sm" @click="resetEstekhareh">
          <RotateCcw :size="15" aria-hidden="true" />
          <span>بازگشت و استخاره جدید</span>
        </button>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          :disabled="generatingCard"
          @click="downloadEstekharehCard"
        >
          <ImageDown :size="15" aria-hidden="true" />
          <span>{{ generatingCard ? 'در حال ساخت تصویر...' : 'ذخیره تصویر نتیجه' }}</span>
        </button>
      </div>

      <!-- Unified Verdict + 3 Interpretations Single Box -->
      <section ref="verdictBoxRef" class="verdict-unified-box" :class="verdictToneClass(estekharehResult.level)">
        <div class="verdict-banner">
          <div class="verdict-main">
            <span class="verdict-kicker">نتیجه استخاره شما</span>
            <h2 class="verdict-title">{{ estekharehResult.result }}</h2>
            <p v-if="estekharehNiyyat.trim()" class="verdict-niyyat">
              نیت: {{ estekharehNiyyat.trim() }}
            </p>
          </div>
          <div class="verdict-meta-chips">
            <span class="verdict-chip tabular">صفحه {{ toPersianDigits(estekharehResult.page) }}</span>
            <span class="verdict-chip tabular">جزء {{ toPersianDigits(estekharehResult.juz) }}</span>
            <span class="verdict-chip">سوره {{ estekharehResult.surah }} — آیه {{ toPersianDigits(estekharehResult.ayah) }}</span>
          </div>
        </div>

        <div class="verdict-interp-grid">
          <div class="interp-col">
            <div class="interp-head">
              <span class="interp-ico interp-ico-primary">
                <Scale :size="17" aria-hidden="true" />
              </span>
              <h3>نتیجه کلی</h3>
            </div>
            <p>{{ estekharehResult.general }}</p>
          </div>

          <div class="interp-col">
            <div class="interp-head">
              <span class="interp-ico interp-ico-accent">
                <HeartHandshake :size="17" aria-hidden="true" />
              </span>
              <h3>نتیجه ازدواج</h3>
            </div>
            <p>{{ estekharehResult.marriage }}</p>
          </div>

          <div class="interp-col">
            <div class="interp-head">
              <span class="interp-ico interp-ico-primary">
                <Briefcase :size="17" aria-hidden="true" />
              </span>
              <h3>نتیجه معامله و کار</h3>
            </div>
            <p>{{ estekharehResult.business }}</p>
          </div>
        </div>
      </section>

      <!-- Quranic Ayah Block -->
      <div class="estekhareh-ayah-box">
        <div class="estekhareh-ayah-head">
          <div>
            <strong class="surah-mini-ar">{{ estekharehResult.surahAr || `سوره ${estekharehResult.surah}` }}</strong>
            <span class="muted small"> • سوره {{ estekharehResult.surah }}، آیه {{ toPersianDigits(estekharehResult.ayah) }}</span>
          </div>
          <div class="ayah-box-btns">
            <button type="button" class="btn btn-ghost btn-sm" @click="copyAyahOnly">
              <Check v-if="copiedKind === 'ayah'" :size="14" aria-hidden="true" />
              <Copy v-else :size="14" aria-hidden="true" />
              <span>{{ copiedKind === 'ayah' ? 'کپی شد' : 'کپی آیه' }}</span>
            </button>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              @click="emit('open-surah', estekharehResult.surahNumber)"
            >
              <BookOpen :size="14" aria-hidden="true" />
              <span>مطالعه کامل سوره</span>
            </button>
          </div>
        </div>
        <p class="ayah-ar">{{ estekharehResult.arabic }}</p>
        <p class="ayah-fa">{{ estekharehResult.translation }}</p>
      </div>

      <!-- Share Bar -->
      <div class="estekhareh-share-bar">
        <div class="estekhareh-share-lead">
          <Share2 :size="16" aria-hidden="true" />
          <span>اشتراک‌گذاری نتیجه این استخاره:</span>
        </div>
        <div class="estekhareh-share-actions">
          <button
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="generatingCard"
            @click="downloadEstekharehCard"
          >
            <ImageDown :size="15" aria-hidden="true" />
            <span>{{ generatingCard ? 'در حال ساخت تصویر...' : 'دانلود تصویر نتیجه' }}</span>
          </button>
          <button type="button" class="btn btn-outline btn-sm" @click="copyEstekharehText">
            <Check v-if="copiedKind === 'text'" :size="15" aria-hidden="true" />
            <Copy v-else :size="15" aria-hidden="true" />
            <span>{{ copiedKind === 'text' ? 'متن کپی شد' : 'کپی متن کامل' }}</span>
          </button>
          <button type="button" class="btn btn-outline btn-sm" @click="copyEstekharehLink">
            <Check v-if="copiedKind === 'link'" :size="15" aria-hidden="true" />
            <Link2 v-else :size="15" aria-hidden="true" />
            <span>{{ copiedKind === 'link' ? 'لینک کپی شد' : 'کپی لینک' }}</span>
          </button>
          <button type="button" class="btn btn-outline btn-sm eitaa-btn" @click="shareEstekharehEitaa">
            <Send :size="14" aria-hidden="true" />
            <span>ارسال در ایتا</span>
          </button>
          <button
            v-if="supportsNativeShare"
            type="button"
            class="btn btn-outline btn-sm"
            @click="nativeShareEstekhareh"
          >
            <Share2 :size="14" aria-hidden="true" />
            <span>اشتراک سریع</span>
          </button>
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.estekhareh-stage {
  scroll-margin-top: 112px;
}

.estekhareh-top-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 18px;
}

.estekhareh-action-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 14px;
  padding: 26px;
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
}

.bismillah-estekhareh {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.75rem;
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

.niyyat-box {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  text-align: right;
}

.niyyat-label {
  font-size: 0.84rem;
  font-weight: 600;
}

.quick-intents {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.intent-chip {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.14s ease;
}

.intent-chip:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.intent-chip.active {
  background: var(--primary-soft);
  border-color: var(--primary);
  color: var(--primary);
}

.prep-check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.84rem;
  color: var(--text-muted);
  cursor: pointer;
}

.prep-check input {
  accent-color: var(--primary);
  width: 16px;
  height: 16px;
}

.estekhareh-cta-row {
  display: flex;
  justify-content: center;
  width: 100%;
}

.estekhareh-main-btn {
  min-width: 260px;
  padding-inline: 26px;
  min-height: 48px;
  font-size: 1rem;
  font-weight: 700;
}

.spin-compass {
  animation: compassSpin 0.8s linear infinite;
}

@keyframes compassSpin {
  to {
    transform: rotate(360deg);
  }
}

.page-lookup-bar {
  width: 100%;
  padding-top: 14px;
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

.guide-title {
  margin: 0 0 16px;
  font-size: 1.06rem;
}

.etiquette-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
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

/* Result Card */
.estekhareh-result-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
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
  border-bottom: 1px solid var(--border-color);
}

.verdict-unified-box {
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid var(--border-color);
  background: var(--bg-page);
}

.verdict-unified-box.verdict-very_good,
.verdict-unified-box.verdict-good {
  border-color: color-mix(in srgb, #059669 36%, transparent);
}

.verdict-unified-box.verdict-neutral {
  border-color: color-mix(in srgb, #d97706 38%, transparent);
}

.verdict-unified-box.verdict-bad,
.verdict-unified-box.verdict-very_bad {
  border-color: color-mix(in srgb, #dc2626 36%, transparent);
}

.verdict-banner {
  padding: 20px 22px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  border-bottom: 1px solid var(--border-color);
}

.verdict-very_good .verdict-banner,
.verdict-good .verdict-banner {
  background: color-mix(in srgb, #059669 12%, var(--bg-card));
  border-bottom-color: color-mix(in srgb, #059669 24%, transparent);
  color: #065f46;
}

[data-theme='dark'] .verdict-very_good .verdict-banner,
[data-theme='dark'] .verdict-good .verdict-banner {
  color: #6ee7b7;
}

.verdict-neutral .verdict-banner {
  background: color-mix(in srgb, #d97706 13%, var(--bg-card));
  border-bottom-color: color-mix(in srgb, #d97706 26%, transparent);
  color: #92400e;
}

[data-theme='dark'] .verdict-neutral .verdict-banner {
  color: #fcd34d;
}

.verdict-bad .verdict-banner,
.verdict-very_bad .verdict-banner {
  background: color-mix(in srgb, #dc2626 11%, var(--bg-card));
  border-bottom-color: color-mix(in srgb, #dc2626 24%, transparent);
  color: #991b1b;
}

[data-theme='dark'] .verdict-bad .verdict-banner,
[data-theme='dark'] .verdict-very_bad .verdict-banner {
  color: #fca5a5;
}

.verdict-kicker {
  display: block;
  font-size: 0.78rem;
  font-weight: 700;
  opacity: 0.85;
}

.verdict-title {
  margin: 3px 0 0;
  font-size: clamp(1.35rem, 2.5vw, 1.7rem);
  line-height: 1.35;
}

.verdict-niyyat {
  margin: 8px 0 0;
  font-size: 0.88rem;
  background: color-mix(in srgb, var(--bg-card) 74%, transparent);
  color: var(--text-main);
  display: inline-block;
  padding: 4px 12px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
}

.verdict-meta-chips {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}

.verdict-chip {
  padding: 5px 11px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--bg-card) 82%, transparent);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  font-size: 0.8rem;
  font-weight: 700;
}

.verdict-interp-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  background: var(--bg-page);
}

.interp-col {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-inline-start: 1px solid var(--border-color);
}

.interp-col:first-child {
  border-inline-start: none;
}

.interp-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.interp-ico {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.interp-ico-primary {
  background: var(--primary-soft);
  color: var(--primary);
}

.interp-ico-accent {
  background: var(--accent-soft);
  color: var(--accent);
}

.interp-head h3 {
  margin: 0;
  font-size: 0.98rem;
  color: var(--text-main);
}

.interp-col p {
  margin: 0;
  font-size: 0.91rem;
  line-height: 1.88;
  color: var(--text-main);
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

.ayah-box-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.surah-mini-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.25rem;
  color: var(--primary);
}

.ayah-ar {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: clamp(1.35rem, 2.6vw, 1.6rem);
  line-height: 2.3;
  margin: 14px 0 8px;
  color: var(--text-main);
}

.ayah-fa {
  margin: 0;
  font-size: 0.95rem;
  color: var(--text-muted);
  line-height: 1.95;
}

.estekhareh-share-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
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
  border-color: rgba(234, 88, 12, 0.42);
  color: #c2410c;
}

[data-theme='dark'] .eitaa-btn {
  color: #fb923c;
  border-color: rgba(251, 146, 60, 0.4);
}

.eitaa-btn:hover {
  border-color: #ea580c;
  background: rgba(234, 88, 12, 0.1);
}

.muted {
  color: var(--text-muted);
  margin: 0;
}

.small {
  font-size: 0.8rem;
}

@media (max-width: 900px) {
  .estekhareh-top-grid,
  .verdict-interp-grid {
    grid-template-columns: 1fr;
  }
  .interp-col {
    border-inline-start: none;
    border-top: 1px solid var(--border-color);
    padding: 15px 16px;
  }
  .interp-col:first-child {
    border-top: none;
  }
}

@media (max-width: 640px) {
  .estekhareh-action-card,
  .estekhareh-result-card {
    padding: 18px 14px;
  }
  .verdict-banner {
    padding: 16px;
  }
  .estekhareh-main-btn {
    width: 100%;
    min-width: 0;
  }
  .estekhareh-share-actions .btn {
    flex: 1 1 auto;
  }
}
</style>
