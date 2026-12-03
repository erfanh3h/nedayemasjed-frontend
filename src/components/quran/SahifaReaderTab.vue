<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  BookHeart,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Gauge,
  Heart,
  List,
  Pause,
  Play,
  RefreshCw,
  Search,
  Volume2,
  X,
} from 'lucide-vue-next'
import type { SahifaDua, SahifaVerse } from '../../data/sahifaSajjadiya'
import { PublicApi } from '../../services/api'
import { appStore } from '../../stores/appStore'
import type { DevotionalTextItem } from '../../types'
import { toPersianDigits } from '../../utils/jalali'
import { useDialogA11y } from '../../utils/useDialogA11y'

const SAHIFA_PREFS_KEY = 'nedayemasjed_sahifa_prefs_v1'
const SAHIFA_FAVS_KEY = 'nedayemasjed_sahifa_favs_v1'

const sahifaDuas = ref<SahifaDua[]>([])
const sahifaCategories = ref<string[]>(['همه دعاها'])
const loadingSahifa = ref(false)
const sahifaCategory = ref<string>('همه دعاها')
const onlyFavorites = ref(false)
const sahifaSearch = ref('')
const selectedDuaNumber = ref(1)
const sahifaFontSize = ref(23)
const showSahifaTranslation = ref(true)
const favoriteDuas = ref<number[]>([])
const extraSahifaItems = ref<DevotionalTextItem[]>([])
const copiedKey = ref<string>('')
const mobileDrawerOpen = ref(false)
const mobileDrawerRef = ref<HTMLElement | null>(null)

// Sahifa Audio & Per-Dua Server Fetch state
const duaCache = new Map<number, { audio_url: string; verses: SahifaVerse[] }>()
const activeDuaVerses = ref<SahifaVerse[]>([])
const activeDuaAudioUrl = ref('')
const loadingDuaContent = ref(false)
const syncingAudios = ref(false)
const sahifaAudioRef = ref<HTMLAudioElement | null>(null)
const isAudioPlaying = ref(false)
const audioCurrentTime = ref(0)
const audioDuration = ref(0)
const audioPlaybackRate = ref(1)
const SPEED_OPTIONS = [0.85, 1, 1.2]

const currentDuaAudioUrl = computed(() => activeDuaAudioUrl.value)

function formatAudioTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '۰:۰۰'
  const total = Math.floor(sec)
  const mins = Math.floor(total / 60)
  const secs = total % 60
  return `${toPersianDigits(mins)}:${toPersianDigits(String(secs).padStart(2, '0'))}`
}

function stopSahifaAudio() {
  if (sahifaAudioRef.value) {
    sahifaAudioRef.value.pause()
    sahifaAudioRef.value.currentTime = 0
  }
  isAudioPlaying.value = false
  audioCurrentTime.value = 0
  audioDuration.value = 0
}

async function toggleSahifaAudio() {
  if (!sahifaAudioRef.value || !currentDuaAudioUrl.value) return
  if (sahifaAudioRef.value.paused) {
    sahifaAudioRef.value.playbackRate = audioPlaybackRate.value
    await sahifaAudioRef.value.play().catch(() => {
      appStore.toast('امکان پخش فایل صوتی این دعا وجود ندارد.', 'error')
    })
  } else {
    sahifaAudioRef.value.pause()
  }
}

function cycleAudioSpeed() {
  const idx = SPEED_OPTIONS.indexOf(audioPlaybackRate.value)
  audioPlaybackRate.value = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]
  if (sahifaAudioRef.value) {
    sahifaAudioRef.value.playbackRate = audioPlaybackRate.value
  }
}

function seekSahifaAudio(ev: Event) {
  if (!sahifaAudioRef.value) return
  const val = Number((ev.target as HTMLInputElement).value)
  if (Number.isFinite(val)) {
    sahifaAudioRef.value.currentTime = val
    audioCurrentTime.value = val
  }
}

async function loadDuaFromServer(duaNumber: number, forceRefresh = false) {
  if (!forceRefresh && duaCache.has(duaNumber)) {
    const cached = duaCache.get(duaNumber)!
    activeDuaVerses.value = cached.verses
    activeDuaAudioUrl.value = cached.audio_url
    return
  }
  loadingDuaContent.value = true
  try {
    const res = await PublicApi.getSahifaDua(duaNumber)
    const verses = res.verses?.length ? res.verses : selectedDua.value?.verses || []
    const audioUrl = res.audio_url || ''
    duaCache.set(duaNumber, { audio_url: audioUrl, verses })
    if (selectedDuaNumber.value === duaNumber) {
      activeDuaVerses.value = verses
      activeDuaAudioUrl.value = audioUrl
    }
  } catch {
    if (selectedDuaNumber.value === duaNumber) {
      activeDuaVerses.value = selectedDua.value?.verses || []
      activeDuaAudioUrl.value = ''
    }
  } finally {
    loadingDuaContent.value = false
  }
}

async function syncSahifaAudiosWithServer() {
  if (syncingAudios.value) return
  syncingAudios.value = true
  try {
    await PublicApi.syncSahifaDuas()
    duaCache.clear()
    await loadDuaFromServer(selectedDuaNumber.value, true)
    appStore.toast('متن کامل و صوت ۵۴ دعای صحیفه با سرور همگام‌سازی شد.', 'success')
  } catch (err) {
    appStore.toast(err instanceof Error ? err.message : 'خطا در همگام‌سازی با سرور', 'error')
  } finally {
    syncingAudios.value = false
  }
}

useDialogA11y(mobileDrawerOpen, mobileDrawerRef, () => {
  mobileDrawerOpen.value = false
})

function loadLocalPrefs() {
  try {
    const raw = localStorage.getItem(SAHIFA_PREFS_KEY)
    if (raw) {
      const p = JSON.parse(raw)
      if (typeof p.fontSize === 'number') sahifaFontSize.value = Math.min(34, Math.max(18, p.fontSize))
      if (typeof p.showTranslation === 'boolean') showSahifaTranslation.value = p.showTranslation
      if (typeof p.lastDua === 'number' && p.lastDua >= 1 && p.lastDua <= 54) selectedDuaNumber.value = p.lastDua
    }
    const favRaw = localStorage.getItem(SAHIFA_FAVS_KEY)
    if (favRaw) {
      const arr = JSON.parse(favRaw)
      if (Array.isArray(arr)) favoriteDuas.value = arr.filter((n) => typeof n === 'number')
    }
  } catch {
    // ignore
  }
}

function saveLocalPrefs() {
  try {
    localStorage.setItem(
      SAHIFA_PREFS_KEY,
      JSON.stringify({
        fontSize: sahifaFontSize.value,
        showTranslation: showSahifaTranslation.value,
        lastDua: selectedDuaNumber.value,
      }),
    )
  } catch {
    // ignore
  }
}

watch([sahifaFontSize, showSahifaTranslation, selectedDuaNumber], saveLocalPrefs)

function toggleFavorite(num: number) {
  if (favoriteDuas.value.includes(num)) {
    favoriteDuas.value = favoriteDuas.value.filter((n) => n !== num)
  } else {
    favoriteDuas.value = [...favoriteDuas.value, num]
  }
  try {
    localStorage.setItem(SAHIFA_FAVS_KEY, JSON.stringify(favoriteDuas.value))
  } catch {
    // ignore
  }
}

async function ensureSahifaLoaded() {
  if (sahifaDuas.value.length || loadingSahifa.value) return
  loadingSahifa.value = true
  try {
    const mod = await import('../../data/sahifaSajjadiya')
    sahifaDuas.value = mod.SAHIFA_DUAS
    sahifaCategories.value = [...mod.SAHIFA_CATEGORIES]
  } finally {
    loadingSahifa.value = false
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

const filteredSahifaDuas = computed(() => {
  const q = sahifaSearch.value.trim().toLowerCase()
  return sahifaDuas.value.filter((dua) => {
    if (onlyFavorites.value && !favoriteDuas.value.includes(dua.number)) return false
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

function selectDua(num: number) {
  stopSahifaAudio()
  selectedDuaNumber.value = num
  mobileDrawerOpen.value = false
  loadDuaFromServer(num)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function prevSahifaDua() {
  if (currentDuaIndex.value > 0) {
    selectDua(filteredSahifaDuas.value[currentDuaIndex.value - 1].number)
  }
}

function nextSahifaDua() {
  if (currentDuaIndex.value >= 0 && currentDuaIndex.value < filteredSahifaDuas.value.length - 1) {
    selectDua(filteredSahifaDuas.value[currentDuaIndex.value + 1].number)
  }
}

async function copyFullDua(dua: SahifaDua) {
  const lines = [
    dua.titleFa,
    dua.titleAr,
    'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    '',
    ...dua.verses.flatMap((v) => [`${v.arabic}`, showSahifaTranslation.value ? v.persian : '', ''].filter(Boolean)),
  ]
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    copiedKey.value = 'full'
    appStore.toast('متن کامل دعا کپی شد.', 'success')
    setTimeout(() => {
      if (copiedKey.value === 'full') copiedKey.value = ''
    }, 1800)
  } catch {
    appStore.toast('امکان کپی خودکار وجود ندارد.', 'error')
  }
}

onMounted(async () => {
  loadLocalPrefs()
  await ensureSahifaLoaded()
  loadDuaFromServer(selectedDuaNumber.value)
  loadExtraSahifa()
})

onBeforeUnmount(() => {
  stopSahifaAudio()
})
</script>

<template>
  <div class="sahifa-wrap">
    <!-- Controls & Filter Header -->
    <div class="card sahifa-controls">
      <div class="sahifa-cat-row">
        <div class="filter-pills">
          <button
            v-for="cat in sahifaCategories"
            :key="cat"
            type="button"
            class="pill-btn"
            :class="{ active: !onlyFavorites && sahifaCategory === cat }"
            @click="onlyFavorites = false; sahifaCategory = cat"
          >
            {{ cat }}
          </button>
          <button
            type="button"
            class="pill-btn fav-filter-pill"
            :class="{ active: onlyFavorites }"
            @click="onlyFavorites = !onlyFavorites"
          >
            <Heart :size="13" aria-hidden="true" />
            <span>نشان‌شده‌ها ({{ toPersianDigits(favoriteDuas.length) }})</span>
          </button>
        </div>
      </div>

      <div class="controls-bar-inner">
        <div class="control-item mobile-index-row">
          <label for="sahifa-dua-select">انتخاب دعا ({{ toPersianDigits(filteredSahifaDuas.length) }} از ۵۴)</label>
          <div class="dua-select-wrap">
            <select
              id="sahifa-dua-select"
              class="select"
              :value="selectedDua?.number"
              @change="selectDua(Number(($event.target as HTMLSelectElement).value))"
            >
              <option v-for="dua in filteredSahifaDuas" :key="dua.number" :value="dua.number">
                دعای {{ toPersianDigits(dua.number) }} — {{ dua.titleFa }}
              </option>
            </select>
            <button
              type="button"
              class="btn btn-outline btn-sm mobile-drawer-trigger"
              @click="mobileDrawerOpen = true"
            >
              <List :size="15" aria-hidden="true" />
              <span>فهرست</span>
            </button>
          </div>
        </div>

        <div class="control-item">
          <label for="sahifa-search-input">جستجو در عنوان و متن دعاها</label>
          <div class="search-inline">
            <Search :size="16" class="search-ico" aria-hidden="true" />
            <input
              id="sahifa-search-input"
              v-model="sahifaSearch"
              class="input search-inp"
              placeholder="مثلاً: مکارم اخلاق، توبه، والدین..."
            />
          </div>
        </div>

        <div class="control-item">
          <label>تنظیمات خوانش</label>
          <div class="zoom-row">
            <button
              type="button"
              class="btn btn-outline btn-sm tool-icon-btn"
              aria-label="کاهش اندازه خط دعا"
              @click="sahifaFontSize = Math.max(18, sahifaFontSize - 2)"
            >
              A-
            </button>
            <span class="tabular font-size-label">{{ toPersianDigits(sahifaFontSize) }}</span>
            <button
              type="button"
              class="btn btn-outline btn-sm tool-icon-btn"
              aria-label="افزایش اندازه خط دعا"
              @click="sahifaFontSize = Math.min(34, sahifaFontSize + 2)"
            >
              A+
            </button>
            <button
              type="button"
              class="btn btn-outline btn-sm"
              :aria-pressed="showSahifaTranslation"
              @click="showSahifaTranslation = !showSahifaTranslation"
            >
              <Eye v-if="showSahifaTranslation" :size="14" aria-hidden="true" />
              <EyeOff v-else :size="14" aria-hidden="true" />
              <span>{{ showSahifaTranslation ? 'ترجمه روشن' : 'بدون ترجمه' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="loadingSahifa" class="card">
      <div class="skeleton" style="height: 80px; margin-bottom: 14px" />
      <div class="skeleton" style="height: 120px; margin-bottom: 12px" />
      <div class="skeleton" style="height: 120px" />
    </div>

    <div v-else-if="filteredSahifaDuas.length === 0 || !selectedDua" class="card empty-state">
      <BookHeart :size="30" style="color: var(--primary); margin-bottom: 8px" aria-hidden="true" />
      <p style="margin: 0 0 12px">دعایی با این جستجو یا فیلتر یافت نشد.</p>
      <button
        type="button"
        class="btn btn-outline btn-sm"
        @click="onlyFavorites = false; sahifaCategory = 'همه دعاها'; sahifaSearch = ''"
      >
        نمایش همه ۵۴ دعا
      </button>
    </div>

    <!-- Desktop 2-Col Reader + Mobile Focused Sheet -->
    <div v-else class="sahifa-layout">
      <!-- Desktop 54-Dua Index Sidebar -->
      <aside class="card sahifa-index" aria-label="فهرست ۵۴ دعای صحیفه سجادیه">
        <div class="index-head">
          <strong>فهرست ۵۴ دعا</strong>
          <span class="muted small tabular">{{ toPersianDigits(filteredSahifaDuas.length) }} مورد</span>
        </div>
        <div class="index-list">
          <button
            v-for="dua in filteredSahifaDuas"
            :key="dua.number"
            type="button"
            class="index-item"
            :class="{ active: dua.number === selectedDua.number }"
            @click="selectDua(dua.number)"
          >
            <span class="index-num tabular">{{ toPersianDigits(dua.number) }}</span>
            <span class="index-text">
              <strong>{{ dua.titleFa }}</strong>
              <small>{{ dua.category }}</small>
            </span>
            <Heart
              v-if="favoriteDuas.includes(dua.number)"
              :size="13"
              class="index-fav-dot"
              aria-hidden="true"
            />
          </button>
        </div>
      </aside>

      <!-- Calligraphic Dua Sheet -->
      <article class="card surah-sheet sahifa-sheet">
        <div class="surah-head">
          <div class="dua-badges">
            <span class="badge">دعای {{ toPersianDigits(selectedDua.number) }} از ۵۴</span>
            <span class="badge badge-accent">{{ selectedDua.category }}</span>
            <span class="badge badge-neutral">{{ toPersianDigits(selectedDua.verses.length) }} فراز</span>
          </div>
          <h2 class="surah-arabic">{{ selectedDua.titleAr }}</h2>
          <h3 class="dua-title-fa">{{ selectedDua.titleFa }}</h3>
          <p class="muted">{{ selectedDua.summary }}</p>

          <div class="dua-head-actions">
            <button
              type="button"
              class="btn btn-outline btn-sm"
              :class="{ 'is-fav-btn': favoriteDuas.includes(selectedDua.number) }"
              @click="toggleFavorite(selectedDua.number)"
            >
              <Heart :size="14" aria-hidden="true" />
              <span>{{ favoriteDuas.includes(selectedDua.number) ? 'نشان‌شده' : 'افزودن به نشان‌ها' }}</span>
            </button>
            <button type="button" class="btn btn-outline btn-sm" @click="copyFullDua(selectedDua)">
              <Check v-if="copiedKey === 'full'" :size="14" aria-hidden="true" />
              <Copy v-else :size="14" aria-hidden="true" />
              <span>{{ copiedKey === 'full' ? 'کپی شد' : 'کپی متن کامل دعا' }}</span>
            </button>
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              :disabled="syncingAudios"
              title="همگام‌سازی لینک‌های صوتی صحیفه با سرور"
              @click="syncSahifaAudiosWithServer"
            >
              <RefreshCw :size="14" :class="{ 'spin-sync': syncingAudios }" aria-hidden="true" />
              <span>{{ syncingAudios ? 'در حال همگام‌سازی...' : 'همگام‌سازی صوت' }}</span>
            </button>
          </div>

          <!-- Sahifa Dua Audio Player -->
          <div v-if="currentDuaAudioUrl" class="sahifa-audio-bar" role="region" aria-label="پخش صوت دعا">
            <audio
              ref="sahifaAudioRef"
              :src="currentDuaAudioUrl"
              preload="none"
              class="sr-audio"
              @play="isAudioPlaying = true"
              @pause="isAudioPlaying = false"
              @ended="isAudioPlaying = false"
              @timeupdate="audioCurrentTime = sahifaAudioRef?.currentTime || 0"
              @loadedmetadata="audioDuration = sahifaAudioRef?.duration || 0"
            />
            <button
              type="button"
              class="sahifa-play-btn"
              :aria-label="isAudioPlaying ? 'توقف پخش دعا' : 'پخش صوت دعا'"
              @click="toggleSahifaAudio"
            >
              <Pause v-if="isAudioPlaying" :size="16" aria-hidden="true" />
              <Play v-else :size="16" aria-hidden="true" />
            </button>
            <span class="sahifa-audio-label">
              <Volume2 :size="14" aria-hidden="true" />
              <span>پخش صوت دعا</span>
            </span>
            <div class="sahifa-scrubber" dir="ltr">
              <span class="time-label tabular">{{ formatAudioTime(audioCurrentTime) }}</span>
              <input
                type="range"
                class="audio-range"
                min="0"
                :max="audioDuration || 1"
                step="0.5"
                :value="audioCurrentTime"
                aria-label="نوار پیشرفت صوت دعا"
                @input="seekSahifaAudio"
              />
              <span class="time-label tabular">{{ formatAudioTime(audioDuration) }}</span>
            </div>
            <button
              type="button"
              class="btn btn-outline btn-sm sahifa-speed-btn tabular"
              title="سرعت پخش"
              @click="cycleAudioSpeed"
            >
              <Gauge :size="13" aria-hidden="true" />
              <span dir="ltr">{{ audioPlaybackRate }}×</span>
            </button>
          </div>

          <div class="bismillah-line">بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ</div>
        </div>

        <!-- Part-by-Part Dua Text (Arabic + Persian Translation right below each part) -->
        <div v-if="loadingDuaContent" class="dua-full-body">
          <div class="skeleton" style="height: 110px" />
          <div class="skeleton" style="height: 110px" />
          <div class="skeleton" style="height: 110px" />
        </div>
        <div v-else class="sahifa-verses-list">
          <div
            v-for="verse in activeDuaVerses.length ? activeDuaVerses : selectedDua.verses"
            :key="verse.id"
            class="sahifa-verse-item"
          >
            <div class="verse-ar-row">
              <span class="verse-num-badge tabular">({{ toPersianDigits(verse.id) }})</span>
              <p class="verse-ar-text" :style="{ fontSize: `${sahifaFontSize}px` }">{{ verse.arabic }}</p>
            </div>
            <p v-if="showSahifaTranslation && verse.persian" class="verse-fa-text">
              <span class="verse-fa-num tabular">({{ toPersianDigits(verse.id) }})</span>
              {{ verse.persian }}
            </p>
          </div>
        </div>

        <div class="dua-nav-footer">
          <button
            type="button"
            class="btn btn-outline btn-sm"
            :disabled="currentDuaIndex <= 0"
            @click="prevSahifaDua"
          >
            <ChevronRight :size="16" aria-hidden="true" />
            <span>دعای قبلی</span>
          </button>
          <span class="muted small tabular">
            دعای {{ toPersianDigits(selectedDua.number) }} از ۵۴
          </span>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            :disabled="currentDuaIndex < 0 || currentDuaIndex >= filteredSahifaDuas.length - 1"
            @click="nextSahifaDua"
          >
            <span>دعای بعدی</span>
            <ChevronLeft :size="16" aria-hidden="true" />
          </button>
        </div>
      </article>
    </div>

    <!-- Optional Extra Admin-Managed Sahifa Notes -->
    <div v-if="extraSahifaItems.length" class="card extra-sahifa-card">
      <h3 style="margin-top: 0">شرح‌ها و فرازهای منتخب پایگاه مسجد</h3>
      <div class="extra-list">
        <div v-for="item in extraSahifaItems" :key="item.id" class="extra-item">
          <div class="meta-inline">
            <span class="meta-cat">{{ item.category || 'صحیفه سجادیه' }}</span>
            <span v-if="item.source" class="muted small">· {{ item.source }}</span>
          </div>
          <h4>{{ item.title }}</h4>
          <p v-if="item.text_ar" class="ayah-ar" style="font-size: 1.35rem">{{ item.text_ar }}</p>
          <p class="ayah-fa">{{ item.text_fa }}</p>
        </div>
      </div>
    </div>

    <!-- Mobile Index Drawer -->
    <Teleport to="body">
      <div v-if="mobileDrawerOpen" class="sahifa-drawer-backdrop" @click="mobileDrawerOpen = false" />
      <aside
        v-if="mobileDrawerOpen"
        ref="mobileDrawerRef"
        class="sahifa-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="فهرست ۵۴ دعای صحیفه سجادیه"
        tabindex="-1"
      >
        <div class="drawer-head">
          <strong>فهرست ۵۴ دعای صحیفه</strong>
          <button type="button" class="btn btn-ghost btn-sm" aria-label="بستن فهرست" @click="mobileDrawerOpen = false">
            <X :size="18" aria-hidden="true" />
          </button>
        </div>
        <div class="drawer-body">
          <button
            v-for="dua in filteredSahifaDuas"
            :key="`m-${dua.number}`"
            type="button"
            class="index-item"
            :class="{ active: dua.number === selectedDua?.number }"
            @click="selectDua(dua.number)"
          >
            <span class="index-num tabular">{{ toPersianDigits(dua.number) }}</span>
            <span class="index-text">
              <strong>{{ dua.titleFa }}</strong>
              <small>{{ dua.category }}</small>
            </span>
          </button>
        </div>
      </aside>
    </Teleport>
  </div>
</template>

<style scoped>
.sahifa-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.sahifa-controls {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.fav-filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.controls-bar-inner {
  display: grid;
  grid-template-columns: 1.3fr 1fr auto;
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

.dua-select-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dua-select-wrap .select {
  flex: 1;
  min-width: 0;
}

.mobile-drawer-trigger {
  display: none;
  min-height: 42px;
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

.sahifa-layout {
  display: grid;
  grid-template-columns: 310px 1fr;
  gap: 18px;
  align-items: start;
}

.sahifa-index {
  position: sticky;
  top: 118px;
  max-height: 74vh;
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
  color: #ffffff;
}

[data-theme='dark'] .index-item.active .index-num {
  color: #042f2e;
}

.index-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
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

.index-fav-dot {
  color: var(--accent);
  flex-shrink: 0;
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
  gap: 8px;
  flex-wrap: wrap;
}

.surah-arabic {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: clamp(1.6rem, 2.8vw, 2rem);
  margin: 10px 0 4px;
  color: var(--primary);
  line-height: 1.65;
}

.dua-title-fa {
  margin: 2px 0 8px;
  font-size: 1.08rem;
  color: var(--text-main);
}

.dua-head-actions {
  margin-top: 12px;
  display: flex;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.is-fav-btn {
  border-color: color-mix(in srgb, var(--accent) 55%, transparent);
  background: var(--accent-soft);
  color: var(--accent);
}

.spin-sync {
  animation: spinSync 0.8s linear infinite;
}

@keyframes spinSync {
  to {
    transform: rotate(360deg);
  }
}

.sr-audio {
  display: none;
}

.sahifa-audio-bar {
  margin: 14px auto 0;
  max-width: 620px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 12px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
}

.sahifa-play-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: var(--primary);
  color: #ffffff;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

[data-theme='dark'] .sahifa-play-btn {
  color: #042f2e;
}

.sahifa-audio-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--primary);
  white-space: nowrap;
}

.sahifa-scrubber {
  flex: 1 1 160px;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 140px;
}

.audio-range {
  flex: 1;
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

.sahifa-speed-btn {
  min-height: 30px;
  padding: 4px 9px;
  font-size: 0.76rem;
}

.bismillah-line {
  font-family: 'Amiri', 'Vazirmatn', serif;
  font-size: 1.45rem;
  color: var(--accent);
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--border-color);
}

.dua-full-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sahifa-verses-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sahifa-verse-item {
  padding: 16px 18px;
  border-radius: 14px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  transition: border-color 0.16s ease;
}

.sahifa-verse-item:hover {
  border-color: color-mix(in srgb, var(--primary) 28%, var(--border-color));
}

.verse-ar-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.verse-num-badge {
  flex-shrink: 0;
  font-size: 0.85rem;
  font-weight: 800;
  color: var(--primary);
}

.verse-ar-text {
  margin: 0;
  font-family: 'Amiri', 'Vazirmatn', serif;
  line-height: 2.35;
  color: var(--text-main);
  flex: 1;
}

.verse-fa-text {
  margin: 10px 0 0;
  padding-top: 10px;
  border-top: 1px dashed var(--border-color);
  font-size: 0.94rem;
  line-height: 1.95;
  color: var(--text-muted);
}

.verse-fa-num {
  color: var(--accent);
  font-weight: 700;
  margin-left: 6px;
}

.dua-nav-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
  flex-wrap: wrap;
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

.muted {
  color: var(--text-muted);
  margin: 0;
}

.small {
  font-size: 0.8rem;
}

/* Mobile Drawer */
.sahifa-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(3px);
}

.sahifa-drawer {
  position: fixed;
  top: 0;
  bottom: 0;
  right: 0;
  width: min(360px, 88vw);
  z-index: 1210;
  background: var(--bg-card);
  border-left: 1px solid var(--border-color);
  box-shadow: var(--shadow-md);
  display: flex;
  flex-direction: column;
}

.drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-color);
}

.drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

@media (max-width: 980px) {
  .controls-bar-inner {
    grid-template-columns: 1fr;
  }
  .sahifa-layout {
    grid-template-columns: 1fr;
  }
  .sahifa-index {
    display: none;
  }
  .mobile-drawer-trigger {
    display: inline-flex;
  }
}

@media (max-width: 640px) {
  .surah-sheet {
    padding: 18px 14px;
  }
  .sahifa-verse-item {
    padding: 14px 12px;
  }
  .verse-ar-row {
    gap: 7px;
  }
  .dua-head-actions .btn {
    flex: 1 1 auto;
  }
  .sahifa-audio-bar {
    padding: 10px 12px;
    gap: 8px 10px;
  }
  .sahifa-audio-label {
    flex: 1;
  }
  .sahifa-scrubber {
    order: 3;
    flex: 1 0 100%;
    min-width: 0;
  }
}
</style>
