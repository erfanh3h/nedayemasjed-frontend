<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowUpLeft,
  BookHeart,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Music,
  Newspaper,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  X,
} from 'lucide-vue-next'
import { audioStore } from '../stores/audioStore'

const audioElRef = ref<HTMLAudioElement | null>(null)

const track = computed(() => audioStore.track)
const quranCtx = computed(() => audioStore.quran)

function onSeekInput(ev: Event) {
  const val = Number((ev.target as HTMLInputElement).value)
  if (Number.isFinite(val)) {
    audioStore.seek(val)
  }
}

onMounted(() => {
  audioStore.bindAudioElement(audioElRef.value)
})

onBeforeUnmount(() => {
  audioStore.bindAudioElement(null)
})
</script>

<template>
  <!-- Single Persistent Site-Wide Audio Element -->
  <audio
    ref="audioElRef"
    preload="metadata"
    class="sr-audio"
    @play="audioStore.onPlay()"
    @pause="audioStore.onPause()"
    @ended="audioStore.onEnded()"
    @error="audioStore.onError()"
    @timeupdate="audioStore.onTimeUpdate()"
    @loadedmetadata="audioStore.onLoadedMetadata()"
  />

  <!-- Persistent Floating Global Audio Dock -->
  <Transition name="dock-slide">
    <div
      v-if="track"
      class="global-audio-dock"
      role="region"
      aria-label="پخش‌کننده صوتی سایت"
    >
      <div class="dock-progress-line" :style="{ width: `${audioStore.progressPercent}%` }" aria-hidden="true" />

      <div class="dock-inner">
        <!-- Zone 1: Transport -->
        <div class="dock-transport">
          <button
            type="button"
            class="dock-play-btn"
            :aria-label="audioStore.isPlaying ? 'توقف موقت' : 'پخش'"
            @click="audioStore.togglePlayPause()"
          >
            <Pause v-if="audioStore.isPlaying" :size="18" aria-hidden="true" />
            <Play v-else :size="18" aria-hidden="true" />
          </button>

          <template v-if="quranCtx">
            <button
              type="button"
              class="btn btn-outline btn-sm dock-step-btn"
              aria-label="آیه قبلی"
              :disabled="quranCtx.ayahIndex <= 0"
              @click="audioStore.stepQuranAyah(-1)"
            >
              <ChevronRight :size="15" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="btn btn-outline btn-sm dock-step-btn"
              aria-label="آیه بعدی"
              :disabled="quranCtx.ayahIndex >= quranCtx.ayahs.length - 1"
              @click="audioStore.stepQuranAyah(1)"
            >
              <ChevronLeft :size="15" aria-hidden="true" />
            </button>
          </template>

          <template v-else>
            <button
              type="button"
              class="btn btn-outline btn-sm dock-step-btn"
              aria-label="۱۵ ثانیه به عقب"
              title="۱۵ ثانیه عقب"
              @click="audioStore.skipBy(-15)"
            >
              <RotateCw :size="14" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="btn btn-outline btn-sm dock-step-btn"
              aria-label="۱۵ ثانیه به جلو"
              title="۱۵ ثانیه جلو"
              @click="audioStore.skipBy(15)"
            >
              <RotateCcw :size="14" aria-hidden="true" />
            </button>
          </template>
        </div>

        <!-- Zone 2: Track Metadata & Scrubber -->
        <div class="dock-info">
          <div class="dock-meta-row">
            <span class="type-pill" :class="`type-${track.type}`">
              <BookOpen v-if="track.type === 'quran'" :size="12" aria-hidden="true" />
              <BookHeart v-else-if="track.type === 'sahifa'" :size="12" aria-hidden="true" />
              <Music v-else-if="track.type === 'media'" :size="12" aria-hidden="true" />
              <Newspaper v-else :size="12" aria-hidden="true" />
              <span>{{ track.badge }}</span>
            </span>

            <RouterLink
              :to="track.route"
              class="dock-title-link"
              :title="`مشاهده در ${track.badge}`"
              @click="audioStore.triggerRestore()"
            >
              <span class="dock-title-text">{{ track.title }}</span>
              <ArrowUpLeft :size="13" class="dock-jump-ico" aria-hidden="true" />
            </RouterLink>

            <span v-if="track.subtitle" class="dock-subtitle muted">· {{ track.subtitle }}</span>
          </div>

          <div class="dock-scrubber" dir="ltr">
            <span class="time-label tabular">{{ audioStore.formatTime(audioStore.currentTime) }}</span>
            <input
              type="range"
              class="audio-range"
              min="0"
              :max="audioStore.duration || 1"
              step="0.2"
              :value="audioStore.currentTime"
              aria-label="نوار پیشرفت صوت"
              @input="onSeekInput"
            />
            <span class="time-label tabular">{{ audioStore.formatTime(audioStore.duration) }}</span>
          </div>
        </div>

        <!-- Zone 3: Mode / Speed / Close -->
        <div class="dock-controls">
          <template v-if="quranCtx">
            <div class="dock-mode-pills" role="group" aria-label="حالت پخش صوت قرآن">
              <button
                type="button"
                class="dock-mode-btn"
                :class="{ active: quranCtx.playMode === 'arabic' }"
                @click="audioStore.setQuranPlayMode('arabic')"
              >
                تلاوت
              </button>
              <button
                type="button"
                class="dock-mode-btn"
                :class="{ active: quranCtx.playMode === 'both' }"
                @click="audioStore.setQuranPlayMode('both')"
              >
                هر دو
              </button>
              <button
                type="button"
                class="dock-mode-btn"
                :class="{ active: quranCtx.playMode === 'translation' }"
                @click="audioStore.setQuranPlayMode('translation')"
              >
                ترجمه
              </button>
            </div>

            <button
              type="button"
              class="btn btn-sm dock-chip-btn"
              :class="quranCtx.autoAdvance ? 'btn-primary' : 'btn-outline'"
              :aria-pressed="quranCtx.autoAdvance"
              @click="audioStore.toggleQuranAutoAdvance()"
            >
              <Repeat :size="13" aria-hidden="true" />
              <span>پیوسته</span>
            </button>
          </template>

          <button
            type="button"
            class="btn btn-outline btn-sm dock-chip-btn tabular"
            title="تغییر سرعت پخش"
            @click="audioStore.cycleSpeed()"
          >
            <Gauge :size="13" aria-hidden="true" />
            <span dir="ltr">{{ audioStore.playbackRate }}×</span>
          </button>

          <button
            type="button"
            class="btn btn-ghost btn-sm dock-close-btn"
            aria-label="بستن پخش‌کننده"
            @click="audioStore.stop()"
          >
            <X :size="16" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.sr-audio {
  display: none;
}

.global-audio-dock {
  position: fixed;
  bottom: 14px;
  inset-inline: 0;
  margin-inline: auto;
  width: min(1160px, calc(100vw - 24px));
  z-index: 960;
  border-radius: 16px;
  overflow: hidden;
  background: color-mix(in srgb, var(--bg-card) 94%, transparent);
  backdrop-filter: blur(18px);
  border: 1px solid color-mix(in srgb, var(--primary) 30%, var(--border-color));
  box-shadow: 0 16px 38px rgba(0, 0, 0, 0.16);
}

.dock-progress-line {
  height: 3px;
  background: linear-gradient(90deg, var(--primary), var(--accent));
  transition: width 0.25s ease;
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
  flex-shrink: 0;
}

.dock-play-btn {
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

[data-theme='dark'] .dock-play-btn {
  color: #042f2e;
}

.dock-play-btn:hover {
  background: var(--primary-hover);
  transform: scale(1.04);
}

.dock-step-btn {
  min-height: 34px;
  padding: 6px 9px;
}

.dock-info {
  flex: 1 1 240px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dock-meta-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex-wrap: wrap;
}

.type-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 99px;
  font-size: 0.72rem;
  font-weight: 800;
  flex-shrink: 0;
}

.type-pill.type-quran {
  background: var(--primary-soft);
  color: var(--primary);
}

.type-pill.type-sahifa {
  background: var(--accent-soft);
  color: #8f6518;
}

[data-theme='dark'] .type-pill.type-sahifa {
  color: var(--accent);
}

.type-pill.type-media {
  background: color-mix(in srgb, #0369a1 14%, transparent);
  color: #0369a1;
}

[data-theme='dark'] .type-pill.type-media {
  color: #38bdf8;
}

.type-pill.type-news {
  background: var(--bg-subtle);
  color: var(--text-main);
}

.dock-title-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 0.84rem;
  font-weight: 800;
  color: var(--text-main);
  transition: color 0.14s ease;
}

.dock-title-link:hover {
  color: var(--primary);
}

.dock-title-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320px;
}

.dock-jump-ico {
  opacity: 0.65;
  flex-shrink: 0;
}

.dock-subtitle {
  font-size: 0.77rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 220px;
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
  font-size: 0.73rem;
  color: var(--text-muted);
  min-width: 34px;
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
}

.dock-slide-enter-active,
.dock-slide-leave-active {
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.2s ease;
}

.dock-slide-enter-from,
.dock-slide-leave-to {
  opacity: 0;
  transform: translateY(16px);
}

@media (max-width: 680px) {
  .global-audio-dock {
    bottom: 10px;
    width: calc(100vw - 16px);
  }
  .dock-inner {
    gap: 8px 10px;
    padding: 9px 12px;
  }
  .dock-subtitle {
    display: none;
  }
  .dock-title-text {
    max-width: 190px;
  }
  .dock-controls {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
