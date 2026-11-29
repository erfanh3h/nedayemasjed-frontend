<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BookOpen, RotateCcw, Sparkles } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { QuranSurahDetail, QuranSurahMeta } from '../types'
import { formatNumberFa } from '../utils/format'

defineOptions({ name: 'QuranView' })

const surahs = ref<QuranSurahMeta[]>([])
const selectedSurahNum = ref(1)
const translationEdition = ref<'fa.makarem' | 'fa.ansarian'>('fa.makarem')
const surahDetail = ref<QuranSurahDetail | null>(null)
const loading = ref(true)
const fontSize = ref(24)

// Interactive Tasbih Hazrat Zahra (34 - 33 - 33)
const tasbihCount = ref(0)
const tasbihStage = computed(() => {
  if (tasbihCount.value < 34) return { label: 'الله أکبر', target: 34, step: tasbihCount.value }
  if (tasbihCount.value < 67) return { label: 'الحمد لله', target: 33, step: tasbihCount.value - 34 }
  if (tasbihCount.value < 100) return { label: 'سبحان الله', target: 33, step: tasbihCount.value - 67 }
  return { label: 'تسبیحات کامل شد — التماس دعا', target: 100, step: 100 }
})

function tapTasbih() {
  if (tasbihCount.value >= 100) {
    tasbihCount.value = 0
    return
  }
  tasbihCount.value += 1
}

async function loadSurah(num: number) {
  loading.value = true
  selectedSurahNum.value = num
  try {
    surahDetail.value = await PublicApi.getQuranSurah(num, translationEdition.value)
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  const defaultNum = appStore.settings?.features?.quran_default_surah || 1
  const defaultEd = appStore.settings?.features?.quran_translation || 'fa.makarem'
  translationEdition.value = defaultEd
  const metaRes = await PublicApi.getQuranSurahs()
  surahs.value = metaRes.items
  await loadSurah(defaultNum)
})
</script>

<template>
  <div class="container section">
    <div class="section-header">
      <div>
        <h1 class="section-title"><BookOpen :size="24" style="vertical-align: middle" /> تلاوت قرآن کریم و تسبیحات</h1>
        <p class="section-subtitle">متن قرآن کریم همراه با ترجمه فارسی و تسبیحات حضرت زهرا (سلام‌الله‌علیها)</p>
      </div>
    </div>

    <div class="quran-layout">
      <!-- Main Quran Reader -->
      <div class="card">
        <div class="quran-toolbar">
          <div class="tool-group">
            <label class="small muted">سوره:</label>
            <select
              :value="selectedSurahNum"
              class="select"
              style="min-width: 190px"
              @change="loadSurah(Number(($event.target as HTMLSelectElement).value))"
            >
              <option v-for="s in surahs" :key="s.number" :value="s.number">
                {{ formatNumberFa(s.number) }}. {{ s.persianName }} ({{ formatNumberFa(s.ayahCount) }} آیه)
              </option>
            </select>
          </div>

          <div class="tool-group">
            <label class="small muted">ترجمه:</label>
            <select v-model="translationEdition" class="select" @change="loadSurah(selectedSurahNum)">
              <option value="fa.makarem">آیت‌الله مکارم شیرازی</option>
              <option value="fa.ansarian">استاد حسین انصاریان</option>
            </select>
          </div>

          <div class="tool-group">
            <button class="btn btn-outline btn-sm" @click="fontSize = Math.max(18, fontSize - 2)">آ-</button>
            <button class="btn btn-outline btn-sm" @click="fontSize = Math.min(36, fontSize + 2)">آ+</button>
          </div>
        </div>

        <div v-if="loading" class="skeleton" style="height: 320px; margin-top: 16px" />
        <div v-else-if="surahDetail" class="ayah-list">
          <h2 class="surah-heading">{{ surahDetail.name }}</h2>
          <div v-for="ay in surahDetail.ayahs" :key="ay.numberInSurah" class="ayah-item">
            <div class="ayah-top">
              <span class="badge">آیه {{ formatNumberFa(ay.numberInSurah) }}</span>
              <audio
                v-if="ay.audio && appStore.settings?.features?.quran_show_audio !== false"
                controls
                preload="none"
                :src="ay.audio"
                style="height: 32px; max-width: 240px"
              />
            </div>
            <p class="ayah-arabic" :style="{ fontSize: `${fontSize}px` }">{{ ay.arabic }}</p>
            <p class="ayah-fa">{{ ay.translation }}</p>
          </div>
        </div>
      </div>

      <!-- Tasbih Hazrat Zahra Widget -->
      <div class="card tasbih-card">
        <span class="badge badge-accent"><Sparkles :size="13" /> تسبیحات حضرت زهرا (س)</span>
        <h3 style="margin: 10px 0 4px">{{ tasbihStage.label }}</h3>
        <p class="muted">{{ formatNumberFa(tasbihStage.step) }} از {{ formatNumberFa(tasbihStage.target) }} (کل: {{ formatNumberFa(tasbihCount) }})</p>
        <div class="progress-track" style="margin-block: 14px">
          <div class="progress-fill" :style="{ width: `${tasbihCount}%` }" />
        </div>
        <div style="display: flex; gap: 10px">
          <button class="btn btn-primary" style="flex: 1; padding-block: 14px; font-size: 1.05rem" @click="tapTasbih">
            {{ tasbihCount >= 100 ? 'شروع مجدد' : 'ثبت ذکر' }}
          </button>
          <button class="btn btn-outline" title="بازنشانی" @click="tasbihCount = 0">
            <RotateCcw :size="17" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.quran-layout { display: grid; grid-template-columns: 1.7fr 0.9fr; gap: 22px; align-items: start; }
@media (max-width: 960px) { .quran-layout { grid-template-columns: 1fr; } }
.quran-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding-bottom: 14px; border-bottom: 1px solid var(--border-color); }
.tool-group { display: flex; align-items: center; gap: 8px; }
.surah-heading { text-align: center; color: var(--primary); margin: 16px 0; font-size: 1.5rem; }
.ayah-list { display: flex; flex-direction: column; gap: 14px; }
.ayah-item { padding: 14px; border-radius: 14px; background: var(--bg-subtle); }
.ayah-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.ayah-arabic { line-height: 2.1; margin: 6px 0; font-weight: 600; }
.ayah-fa { margin: 0; color: var(--text-muted); font-size: 0.94rem; line-height: 1.85; }
.tasbih-card { position: sticky; top: 105px; }
.muted { color: var(--text-muted); }
.small { font-size: 0.82rem; }
</style>
