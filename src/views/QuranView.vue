<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { BookHeart, BookOpen, Compass, Heart, RotateCcw, Search, Sparkles } from 'lucide-vue-next'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { DevotionalTextItem, QuranSurahDetail, QuranSurahMeta } from '../types'
import { formatNumberFa } from '../utils/format'

defineOptions({ name: 'QuranView' })

type HubTab = 'quran' | 'sahifa' | 'mafatih' | 'nahj' | 'salavat'
const activeTab = ref<HubTab>('quran')

// Quran state
const surahs = ref<QuranSurahMeta[]>([])
const selectedSurahNum = ref(1)
const translationEdition = ref<'fa.makarem' | 'fa.ansarian'>('fa.makarem')
const surahDetail = ref<QuranSurahDetail | null>(null)
const loadingQuran = ref(true)
const fontSize = ref(24)

// Devotional Texts state
const devotionalItems = ref<DevotionalTextItem[]>([])
const loadingDevotional = ref(false)
const devotionalSearch = ref('')

// Tasbih Hazrat Zahra (34 - 33 - 33) & Global Salavat Counter
const tasbihCount = ref(0)
const personalSalavat = ref(0)
const globalSalavat = ref(0)
const sendingSalavat = ref(false)

const tasbihStage = computed(() => {
  if (tasbihCount.value < 34) return { label: 'الله أکبر', target: 34, step: tasbihCount.value }
  if (tasbihCount.value < 67) return { label: 'الحمد لله', target: 33, step: tasbihCount.value - 34 }
  if (tasbihCount.value < 100) return { label: 'سبحان الله', target: 33, step: tasbihCount.value - 67 }
  return { label: 'تسبیحات کامل شد — التماس دعا', target: 100, step: 100 }
})

const visibleDevotional = computed(() => {
  if (!['sahifa', 'mafatih', 'nahj'].includes(activeTab.value)) return []
  const q = devotionalSearch.value.trim().toLowerCase()
  return devotionalItems.value.filter(
    (item) =>
      item.collection === activeTab.value &&
      (!q ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.text_fa.toLowerCase().includes(q)),
  )
})

const tabMeta = computed(() => {
  const map: Record<HubTab, { title: string; subtitle: string; badge: string }> = {
    quran: {
      title: 'قرآن کریم (متن عربی + ترجمه فارسی)',
      subtitle: 'انتخاب تمام ۱۱۴ سوره همراه با صوت تلاوت و بزرگنمایی خوانا',
      badge: 'وحی الهی',
    },
    sahifa: {
      title: 'صحیفه سجادیه (زبور آل محمد)',
      subtitle: 'منتخب نیایش‌های عارفانه و دعاهای امام سجاد (ع) قابل مدیریت از پنل',
      badge: 'نیایش و اخلاق',
    },
    mafatih: {
      title: 'مفاتیح الجنان (دعاها و زیارات برگزیده)',
      subtitle: 'دعاهای روزانه، دعای فرج، عهد، کمیل و زیارت عاشورا با ترجمه',
      badge: 'ادعیه و زیارات',
    },
    nahj: {
      title: 'نهج‌البلاغه (خطبه‌ها، نامه‌ها و حکمت‌ها)',
      subtitle: 'گزیده‌های راهبردی و اخلاقی از کلام امیرالمؤمنین امام علی (ع)',
      badge: 'کلام علوی',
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
    personalSalavat.value += amount
  } finally {
    sendingSalavat.value = false
  }
}

async function loadSurah(num: number) {
  loadingQuran.value = true
  selectedSurahNum.value = num
  try {
    surahDetail.value = await PublicApi.getQuranSurah(num, translationEdition.value)
  } finally {
    loadingQuran.value = false
  }
}

async function loadDevotional() {
  loadingDevotional.value = true
  try {
    const res = await PublicApi.getDevotional()
    devotionalItems.value = res.items
  } finally {
    loadingDevotional.value = false
  }
}

onMounted(async () => {
  const defaultNum = appStore.settings?.features?.quran_default_surah || 1
  const defaultEd = appStore.settings?.features?.quran_translation || 'fa.makarem'
  translationEdition.value = defaultEd
  const [metaRes, zikrRes] = await Promise.all([
    PublicApi.getQuranSurahs(),
    PublicApi.getZikr(),
    loadDevotional(),
  ])
  surahs.value = metaRes.items
  globalSalavat.value = zikrRes.count
  await loadSurah(defaultNum)
})
</script>

<template>
  <div class="container section">
    <div class="card spiritual-hero">
      <div class="hero-top">
        <div>
          <span class="badge badge-accent"><Sparkles :size="13" /> کتابخانه نور و معنویت ندای مسجد</span>
          <h1 style="margin: 10px 0 6px">قرآن کریم، صحیفه سجادیه، مفاتیح، نهج‌البلاغه و صلوات‌شمار</h1>
          <p class="muted" style="max-width: 66ch; margin: 0">{{ tabMeta.subtitle }}</p>
        </div>
        <ShareBar title="قرآن کریم، ادعیه و صلوات‌شمار ندای مسجد" />
      </div>

      <div class="spiritual-tabs">
        <button class="tab-pill" :class="{ active: activeTab === 'quran' }" @click="activeTab = 'quran'">
          <BookOpen :size="16" /> قرآن کریم
        </button>
        <button class="tab-pill" :class="{ active: activeTab === 'sahifa' }" @click="activeTab = 'sahifa'">
          <BookHeart :size="16" /> صحیفه سجادیه
        </button>
        <button class="tab-pill" :class="{ active: activeTab === 'mafatih' }" @click="activeTab = 'mafatih'">
          <Compass :size="16" /> مفاتیح الجنان
        </button>
        <button class="tab-pill" :class="{ active: activeTab === 'nahj' }" @click="activeTab = 'nahj'">
          <Sparkles :size="16" /> نهج‌البلاغه
        </button>
        <button class="tab-pill" :class="{ active: activeTab === 'salavat' }" @click="activeTab = 'salavat'">
          <Heart :size="16" /> صلوات‌شمار ({{ formatNumberFa(globalSalavat) }})
        </button>
      </div>
    </div>

    <!-- Tab 1: Quran -->
    <div v-if="activeTab === 'quran'" class="quran-layout">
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

        <div v-if="loadingQuran" class="skeleton" style="height: 320px; margin-top: 16px" />
        <div v-else-if="surahDetail" class="ayah-list">
          <h2 class="surah-heading">{{ surahDetail.name }}</h2>
          <div v-for="ay in surahDetail.ayahs" :key="ay.numberInSurah" class="ayah-item">
            <div class="ayah-top">
              <span class="badge">آیه {{ formatNumberFa(ay.numberInSurah) }}</span>
              <audio
                v-if="appStore.settings?.features?.quran_show_audio !== false && ay.audio"
                :src="ay.audio"
                controls
                preload="none"
                style="height: 32px"
              />
            </div>
            <p class="ayah-arabic" dir="rtl" :style="{ fontSize: `${fontSize}px` }">{{ ay.arabic }}</p>
            <p class="ayah-fa">{{ ay.translation }}</p>
          </div>
        </div>
      </div>

      <!-- Compact Tasbih Widget in sidebar -->
      <div class="card tasbih-card">
        <div style="display: flex; align-items: center; gap: 8px">
          <Sparkles :size="20" color="var(--accent)" />
          <h3 style="margin: 0">تسبیحات حضرت زهرا (س)</h3>
        </div>
        <h2 style="color: var(--primary); margin: 14px 0 6px">{{ tasbihStage.label }}</h2>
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

    <!-- Tabs 2, 3, 4: Sahifa Sajjadiya / Mafatih / Nahj -->
    <div v-else-if="activeTab !== 'salavat'">
      <div class="card dev-toolbar">
        <div>
          <h2 style="margin: 0">{{ tabMeta.title }}</h2>
          <span class="muted small">{{ formatNumberFa(visibleDevotional.length) }} فراز آماده مطالعه</span>
        </div>
        <div class="search-wrap">
          <Search :size="16" class="muted" />
          <input v-model="devotionalSearch" class="input" placeholder="جستجو در عنوان یا متن فارسی..." />
        </div>
      </div>

      <div v-if="loadingDevotional" class="skeleton" style="height: 240px" />
      <div v-else-if="visibleDevotional.length === 0" class="card muted">هنوز فرازی برای این جستجو یا بخش ثبت نشده است.</div>
      <div v-else class="dev-grid">
        <article v-for="item in visibleDevotional" :key="item.id" class="card dev-card">
          <div class="dev-head">
            <span class="badge badge-accent">{{ item.category }}</span>
            <span class="muted small">{{ item.source }}</span>
          </div>
          <h3 style="margin: 8px 0 10px; color: var(--primary)">{{ item.title }}</h3>
          <p v-if="item.text_ar" class="dev-arabic" dir="rtl">{{ item.text_ar }}</p>
          <p class="dev-fa">{{ item.text_fa }}</p>
        </article>
      </div>
    </div>

    <!-- Tab 5: Collective Salavat & Tasbih -->
    <div v-else class="salavat-grid">
      <div class="card salavat-card">
        <span class="badge badge-success">ذکر جمعی زنده نمازگزاران</span>
        <h2 style="margin: 12px 0 4px">{{ appStore.settings?.features?.zikr_title || 'صلوات‌شمار جمعی ندای مسجد' }}</h2>
        <p class="salavat-phrase">{{ appStore.settings?.features?.zikr_phrase || 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَآلِ مُحَمَّدٍ وَعَجِّلْ فَرَجَهُمْ' }}</p>

        <div class="counter-display">
          <div>
            <span class="muted small">مجموع صلوات ثبت‌شده مسجد</span>
            <strong class="counter-num">{{ formatNumberFa(globalSalavat) }}</strong>
          </div>
          <div>
            <span class="muted small">سهم امروز شما در این نشست</span>
            <strong class="counter-sub">{{ formatNumberFa(personalSalavat) }}</strong>
          </div>
        </div>

        <div class="salavat-actions">
          <button class="btn btn-primary salavat-main-btn" :disabled="sendingSalavat" @click="sendSalavat(1)">
            <Heart :size="20" /> فرستادن ۱ صلوات
          </button>
          <button class="btn btn-accent" :disabled="sendingSalavat" @click="sendSalavat(10)">
            +۱۰ صلوات
          </button>
          <button class="btn btn-outline" :disabled="sendingSalavat" @click="sendSalavat(100)">
            +۱۰۰ صلوات
          </button>
        </div>
      </div>

      <div class="card">
        <div style="display: flex; align-items: center; gap: 8px">
          <Sparkles :size="20" color="var(--accent)" />
          <h3 style="margin: 0">تسبیحات حضرت زهرا (سلام‌الله‌علیها)</h3>
        </div>
        <h2 style="color: var(--primary); margin: 16px 0 6px">{{ tasbihStage.label }}</h2>
        <p class="muted">{{ formatNumberFa(tasbihStage.step) }} از {{ formatNumberFa(tasbihStage.target) }} (کل: {{ formatNumberFa(tasbihCount) }})</p>
        <div class="progress-track" style="margin-block: 16px">
          <div class="progress-fill" :style="{ width: `${tasbihCount}%` }" />
        </div>
        <div style="display: flex; gap: 10px">
          <button class="btn btn-primary" style="flex: 1; padding-block: 14px; font-size: 1.05rem" @click="tapTasbih">
            {{ tasbihCount >= 100 ? 'شروع مجدد تسبیحات' : 'ثبت ذکر تسبیح' }}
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
.spiritual-hero {
  background: linear-gradient(135deg, color-mix(in srgb, var(--primary) 11%, var(--bg-card)), color-mix(in srgb, var(--accent) 8%, var(--bg-card)));
  border: 1px solid color-mix(in srgb, var(--primary) 28%, var(--border-color));
  margin-bottom: 22px;
}
.hero-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 14px;
  flex-wrap: wrap;
}
.spiritual-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 20px;
}
.tab-pill {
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
  transition: all 0.16s;
}
.tab-pill:hover { border-color: var(--primary); color: var(--primary); }
.tab-pill.active {
  background: var(--primary);
  color: #ffffff;
  border-color: var(--primary);
  box-shadow: var(--shadow-sm);
}
.quran-layout { display: grid; grid-template-columns: 1.7fr 0.9fr; gap: 22px; align-items: start; }
@media (max-width: 960px) { .quran-layout { grid-template-columns: 1fr; } }
.quran-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding-bottom: 14px; border-bottom: 1px solid var(--border-color); }
.tool-group { display: flex; align-items: center; gap: 8px; }
.surah-heading { font-family: "Amiri", "Vazirmatn", serif; text-align: center; color: var(--primary); margin: 18px 0; font-size: 1.85rem; }
.ayah-list { display: flex; flex-direction: column; gap: 14px; }
.ayah-item { padding: 14px; border-radius: 14px; background: var(--bg-subtle); }
.ayah-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.ayah-arabic { font-family: "Amiri", "Vazirmatn", serif; line-height: 2.25; margin: 8px 0; font-weight: 700; }
.ayah-fa { margin: 0; color: var(--text-muted); font-size: 0.94rem; line-height: 1.85; }
.tasbih-card { position: sticky; top: 84px; }
.dev-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 18px; }
.search-wrap { display: flex; align-items: center; gap: 8px; min-width: 260px; flex: 1; max-width: 380px; }
.dev-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 18px; }
.dev-card { display: flex; flex-direction: column; }
.dev-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.dev-arabic {
  font-family: "Amiri", "Vazirmatn", serif;
  font-size: 1.45rem;
  line-height: 2.2;
  padding: 14px;
  border-radius: 12px;
  background: var(--bg-subtle);
  margin: 4px 0 12px;
  font-weight: 600;
}
.dev-fa { margin: 0; line-height: 1.95; color: var(--text-main); }
.salavat-grid { display: grid; grid-template-columns: 1.2fr 0.8fr; gap: 22px; align-items: start; }
@media (max-width: 900px) { .salavat-grid { grid-template-columns: 1fr; } }
.salavat-card { text-align: center; }
.salavat-phrase { font-size: 1.2rem; font-weight: 700; color: var(--primary); margin: 12px 0 18px; }
.counter-display {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 16px;
  border-radius: 14px;
  background: var(--bg-subtle);
  margin-bottom: 18px;
}
.counter-num { display: block; font-size: 2rem; color: var(--primary); margin-top: 4px; }
.counter-sub { display: block; font-size: 1.6rem; color: var(--accent); margin-top: 4px; }
.salavat-actions { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.salavat-main-btn { padding: 12px 24px; font-size: 1.05rem; }
.muted { color: var(--text-muted); }
.small { font-size: 0.82rem; }
</style>
