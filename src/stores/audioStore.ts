import { reactive } from 'vue'
import { appStore } from './appStore'
import type { QuranAyah } from '../types'
import { toPersianDigits } from '../utils/jalali'

export type GlobalAudioType = 'quran' | 'sahifa' | 'media' | 'news'
export type QuranAudioMode = 'arabic' | 'both' | 'translation'
export type QuranStage = 'arabic' | 'translation'

export interface GlobalTrackMeta {
  id: string
  type: GlobalAudioType
  url: string
  title: string
  subtitle: string
  badge: string
  route: string
  duaNumber?: number
}

export interface QuranPlaybackContext {
  mode: 'surah' | 'page'
  surahNumber: number
  pageNumber: number
  surahTitle: string
  reciterLabel: string
  ayahs: QuranAyah[]
  ayahIndex: number
  playMode: QuranAudioMode
  stage: QuranStage
  autoAdvance: boolean
}

const SPEED_OPTIONS = [0.85, 1, 1.15, 1.3, 1.5]
const PREF_RATE_KEY = 'nedayemasjed_audio_rate_v1'

function loadInitialRate(): number {
  try {
    const val = Number(localStorage.getItem(PREF_RATE_KEY) || 1)
    if (SPEED_OPTIONS.includes(val)) return val
  } catch {
    // ignore
  }
  return 1
}

let audioEl: HTMLAudioElement | null = null

export const audioStore = reactive({
  track: null as GlobalTrackMeta | null,
  isPlaying: false,
  isLoading: false,
  currentTime: 0,
  duration: 0,
  playbackRate: loadInitialRate(),
  quran: null as QuranPlaybackContext | null,
  restoreSeq: 0,

  triggerRestore() {
    this.restoreSeq += 1
  },

  bindAudioElement(el: HTMLAudioElement | null) {
    audioEl = el
    if (audioEl) {
      audioEl.playbackRate = this.playbackRate
    }
  },

  get hasActiveTrack(): boolean {
    return Boolean(this.track && this.track.url)
  },

  get progressPercent(): number {
    if (this.quran && this.quran.ayahs.length > 0) {
      return Math.min(100, Math.round(((this.quran.ayahIndex + 1) / this.quran.ayahs.length) * 100))
    }
    if (!this.duration || !Number.isFinite(this.duration)) return 0
    return Math.min(100, Math.round((this.currentTime / this.duration) * 100))
  },

  formatTime(sec: number): string {
    if (!Number.isFinite(sec) || sec < 0) return '۰:۰۰'
    const total = Math.floor(sec)
    const mins = Math.floor(total / 60)
    const secs = total % 60
    return `${toPersianDigits(mins)}:${toPersianDigits(String(secs).padStart(2, '0'))}`
  },

  isTrackActive(id: string): boolean {
    return this.track?.id === id
  },

  isTrackPlaying(id: string): boolean {
    return this.track?.id === id && this.isPlaying
  },

  async _loadAndPlayUrl(url: string) {
    if (!url) return
    this.isLoading = true
    this.currentTime = 0
    this.duration = 0

    // Wait one microtask if audioEl is mounting after track becomes non-null
    if (!audioEl) {
      await new Promise((r) => setTimeout(r, 20))
    }
    if (!audioEl) {
      this.isLoading = false
      return
    }

    try {
      audioEl.pause()
      audioEl.src = url
      audioEl.playbackRate = this.playbackRate
      audioEl.load()
      await audioEl.play()
      this._updateMediaSession()
    } catch {
      this.isPlaying = false
    } finally {
      this.isLoading = false
    }
  },

  _updateMediaSession() {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !this.track) return
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: this.track.title,
        artist: this.track.subtitle || 'ندای مسجد',
        album: this.track.badge,
      })
      navigator.mediaSession.setActionHandler('play', () => this.togglePlayPause())
      navigator.mediaSession.setActionHandler('pause', () => this.togglePlayPause())
      if (this.quran) {
        navigator.mediaSession.setActionHandler('previoustrack', () => this.stepQuranAyah(-1))
        navigator.mediaSession.setActionHandler('nexttrack', () => this.stepQuranAyah(1))
      } else {
        navigator.mediaSession.setActionHandler('previoustrack', null)
        navigator.mediaSession.setActionHandler('nexttrack', null)
      }
    } catch {
      // ignore unsupported mediaSession actions
    }
  },

  async playTrack(meta: GlobalTrackMeta) {
    if (!meta.url) return
    if (this.track?.id === meta.id && this.track?.url === meta.url && audioEl) {
      await this.togglePlayPause()
      return
    }
    this.quran = null
    this.track = { ...meta }
    await this._loadAndPlayUrl(meta.url)
  },

  async playQuranAyah(ctx: Omit<QuranPlaybackContext, 'stage'>, stageOverride?: QuranStage) {
    const ayah = ctx.ayahs[ctx.ayahIndex]
    if (!ayah) return

    const resolveUrl = (a: QuranAyah, st: QuranStage) =>
      st === 'translation' ? a.translationAudio || '' : a.audio || ''

    const targetStage: QuranStage =
      stageOverride ?? (ctx.playMode === 'translation' ? 'translation' : 'arabic')
    const url =
      resolveUrl(ayah, targetStage) ||
      resolveUrl(ayah, targetStage === 'arabic' ? 'translation' : 'arabic')
    if (!url) return

    const actualStage: QuranStage = url === ayah.translationAudio ? 'translation' : 'arabic'

    // If tapping the exact same ayah while active (matching stage if explicitly overridden), toggle play/pause
    const sameAyah =
      this.track?.type === 'quran' &&
      this.quran &&
      this.quran.surahNumber === ctx.surahNumber &&
      this.quran.pageNumber === ctx.pageNumber &&
      this.quran.mode === ctx.mode &&
      this.quran.ayahIndex === ctx.ayahIndex &&
      (!stageOverride || (this.quran.stage === actualStage && this.track.url === url))

    if (sameAyah && audioEl) {
      await this.togglePlayPause()
      return
    }

    const surahLabel =
      ctx.mode === 'page' && ayah.surahName
        ? ayah.surahName.replace('سُورَةُ ', 'سوره ')
        : ctx.surahTitle

    this.quran = {
      ...ctx,
      stage: actualStage,
    }

    const quranRoute =
      ctx.mode === 'page'
        ? `/quran?tab=quran&mode=page&page=${ctx.pageNumber}&ayah=${ayah.numberInSurah}&idx=${ctx.ayahIndex}`
        : `/quran?tab=quran&mode=surah&surah=${ctx.surahNumber}&ayah=${ayah.numberInSurah}&idx=${ctx.ayahIndex}`

    const ayahTitlePart =
      ayah.numberInSurah === 0
        ? 'بسم الله الرحمن الرحیم'
        : `آیه ${toPersianDigits(ayah.numberInSurah)}`

    this.track = {
      id: `quran-${ctx.mode}-${ctx.surahNumber}-${ctx.pageNumber}-${ctx.ayahIndex}-${actualStage}`,
      type: 'quran',
      url,
      title: `${surahLabel} · ${ayahTitlePart}`,
      subtitle:
        actualStage === 'translation'
          ? 'ترجمه گویا (آیت‌الله مکارم - کبیری)'
          : ctx.reciterLabel || 'تلاوت قرآن کریم',
      badge: actualStage === 'translation' ? 'ترجمه گویا' : 'تلاوت قرآن',
      route: quranRoute,
    }

    await this._loadAndPlayUrl(url)
  },

  async setQuranPlayMode(mode: QuranAudioMode) {
    if (!this.quran) return
    this.quran.playMode = mode
    if (mode === 'translation' && this.quran.stage !== 'translation') {
      await this.playQuranAyah({ ...this.quran, playMode: mode }, 'translation')
    } else if (mode === 'arabic' && this.quran.stage !== 'arabic') {
      await this.playQuranAyah({ ...this.quran, playMode: mode }, 'arabic')
    }
  },

  toggleQuranAutoAdvance() {
    if (this.quran) {
      this.quran.autoAdvance = !this.quran.autoAdvance
    }
  },

  async stepQuranAyah(delta: -1 | 1) {
    if (!this.quran) return
    const { ayahs, ayahIndex, playMode } = this.quran
    const stage: QuranStage = playMode === 'translation' ? 'translation' : 'arabic'
    const resolveUrl = (a: QuranAyah, st: QuranStage) =>
      st === 'translation' ? a.translationAudio || '' : a.audio || ''

    let nextIdx = ayahIndex + delta
    while (nextIdx >= 0 && nextIdx < ayahs.length && !resolveUrl(ayahs[nextIdx], stage)) {
      nextIdx += delta
    }
    if (nextIdx >= 0 && nextIdx < ayahs.length) {
      await this.playQuranAyah({ ...this.quran, ayahIndex: nextIdx }, stage)
    }
  },

  async togglePlayPause() {
    if (!audioEl || !this.track) return
    if (audioEl.paused) {
      try {
        await audioEl.play()
      } catch {
        appStore.toast('امکان پخش این فایل صوتی وجود ندارد.', 'error')
      }
    } else {
      audioEl.pause()
    }
  },

  seek(timeSec: number) {
    if (!audioEl || !Number.isFinite(timeSec)) return
    const clamped = Math.max(0, Math.min(this.duration || timeSec, timeSec))
    audioEl.currentTime = clamped
    this.currentTime = clamped
  },

  skipBy(deltaSec: number) {
    if (!audioEl) return
    this.seek((audioEl.currentTime || 0) + deltaSec)
  },

  cycleSpeed() {
    const idx = SPEED_OPTIONS.indexOf(this.playbackRate)
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length]
    this.playbackRate = nextRate
    if (audioEl) {
      audioEl.playbackRate = nextRate
    }
    try {
      localStorage.setItem(PREF_RATE_KEY, String(nextRate))
    } catch {
      // ignore
    }
  },

  stop() {
    if (audioEl) {
      audioEl.pause()
      audioEl.removeAttribute('src')
      audioEl.load()
    }
    this.track = null
    this.quran = null
    this.isPlaying = false
    this.isLoading = false
    this.currentTime = 0
    this.duration = 0
  },

  // DOM Audio event hooks
  onPlay() {
    this.isPlaying = true
  },

  onPause() {
    this.isPlaying = false
  },

  onTimeUpdate() {
    if (!audioEl) return
    this.currentTime = audioEl.currentTime || 0
  },

  onLoadedMetadata() {
    if (!audioEl) return
    this.duration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0
    audioEl.playbackRate = this.playbackRate
  },

  async onEnded() {
    this.isPlaying = false
    if (!this.quran) return

    const q = this.quran
    const curAyah = q.ayahs[q.ayahIndex]

    // Arabic -> Persian translation seamless transition in 'both' mode
    if (q.stage === 'arabic' && q.playMode === 'both' && curAyah?.translationAudio) {
      await this.playQuranAyah(q, 'translation')
      return
    }

    if (!q.autoAdvance) return

    const nextStage: QuranStage = q.playMode === 'translation' ? 'translation' : 'arabic'
    const resolveUrl = (a: QuranAyah, st: QuranStage) =>
      st === 'translation' ? a.translationAudio || '' : a.audio || ''

    for (let i = q.ayahIndex + 1; i < q.ayahs.length; i++) {
      if (resolveUrl(q.ayahs[i], nextStage)) {
        await this.playQuranAyah({ ...q, ayahIndex: i }, nextStage)
        return
      }
    }
  },

  async onError() {
    this.isPlaying = false
    this.isLoading = false
    if (this.quran && this.quran.autoAdvance) {
      await this.onEnded()
      return
    }
    if (this.track) {
      appStore.toast('خطا در بارگذاری یا پخش فایل صوتی.', 'error')
    }
  },
})
