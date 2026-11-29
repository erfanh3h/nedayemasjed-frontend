<script setup lang="ts">
import { computed, onActivated, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Clock,
  HeartHandshake,
  HelpCircle,
  Lock,
  Newspaper,
  Phone,
  Play,
  Quote,
  Search,
  Sparkles,
  Users,
} from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import { appStore } from '../stores/appStore'
import type { HomeBundle } from '../types'
import {
  eventCategoryLabel,
  formatJalaliDate,
  formatNumberFa,
  formatToman,
  postCategoryLabel,
  resolveMediaUrl,
} from '../utils/format'
import { calculateIranPrayerTimes, IRAN_PROVINCES } from '../utils/prayerTimes'

defineOptions({ name: 'HomeView' })

const PROVINCE_KEY = 'nedayemasjed_province_id'
const selectedProvinceId = ref<string>(localStorage.getItem(PROVINCE_KEY) || 'qom')

const loading = ref(true)
const loadError = ref('')
const bundle = ref<HomeBundle | null>(null)
const zikrCount = ref(0)
const zikrBusy = ref(false)

const prayerData = computed(() => calculateIranPrayerTimes(selectedProvinceId.value))

function onProvinceChange() {
  localStorage.setItem(PROVINCE_KEY, selectedProvinceId.value)
}

const orderedSections = computed(() => {
  const list = bundle.value?.settings?.home_sections || []
  return [...list]
    .filter((s) => s.enabled && String(s.type) !== 'eitaa_banner')
    .sort((a, b) => a.order - b.order)
})

function campaignPct(collected: number, goal: number): number {
  if (!goal || goal <= 0) return 100
  return Math.min(100, Math.round((collected / goal) * 100))
}

async function sendSalavat(amount = 1) {
  if (zikrBusy.value) return
  zikrBusy.value = true
  try {
    const res = await PublicApi.incrementZikr(amount)
    zikrCount.value = res.count
    appStore.toast('التماس دعا — ذکر شما ثبت شد.', 'success')
  } finally {
    zikrBusy.value = false
  }
}

async function loadHome(retries = 2) {
  loading.value = true
  loadError.value = ''
  try {
    bundle.value = await PublicApi.getHome()
    zikrCount.value = bundle.value.zikr_count || 0
  } catch (err) {
    if (retries > 0) {
      setTimeout(() => loadHome(retries - 1), 1500)
      return
    }
    loadError.value = err instanceof Error ? err.message : 'خطا در دریافت اطلاعات از سرور'
  } finally {
    if (bundle.value || loadError.value) {
      loading.value = false
    }
  }
}

onMounted(() => loadHome(2))
onActivated(() => {
  if (!bundle.value && !loading.value) {
    loadHome(1)
  }
})
</script>

<template>
  <div v-if="loading" class="container section">
    <div class="skeleton" style="height: 280px; margin-bottom: 24px" />
    <div class="grid grid-3">
      <div class="skeleton" style="height: 180px" />
      <div class="skeleton" style="height: 180px" />
      <div class="skeleton" style="height: 180px" />
    </div>
  </div>

  <div v-else-if="loadError" class="container section">
    <div class="card empty-state">
      <h3 style="margin-top: 0">ارتباط با سرور برقرار نشد</h3>
      <p class="muted">{{ loadError }}</p>
      <button class="btn btn-primary" style="margin-top: 12px" @click="loadHome(1)">تلاش مجدد</button>
    </div>
  </div>

  <div v-else-if="bundle" class="home-wrap">
    <template v-for="sec in orderedSections" :key="sec.id">
      <!-- 1. HERO -->
      <section v-if="sec.type === 'hero'" class="hero-section">
        <div class="container hero-card">
          <div class="hero-content">
            <div class="hero-eyebrow">
              <Sparkles :size="14" />
              <span>{{ bundle.settings.site_name }}</span>
            </div>
            <h1 class="hero-title">{{ bundle.settings.theme.hero_title || bundle.settings.site_name }}</h1>
            <p class="hero-subtitle">{{ bundle.settings.theme.hero_subtitle || bundle.settings.site_subtitle }}</p>
            <div class="hero-actions">
              <RouterLink :to="bundle.settings.theme.hero_cta_link || '/events'" class="btn btn-primary">
                {{ bundle.settings.theme.hero_cta_text || 'مشاهده رویدادها' }}
                <ArrowLeft :size="16" />
              </RouterLink>
              <RouterLink :to="bundle.settings.theme.secondary_cta_link || '/donations'" class="btn btn-accent">
                <HeartHandshake :size="17" />
                {{ bundle.settings.theme.secondary_cta_text || 'حمایت و نذورات' }}
              </RouterLink>
              <RouterLink v-if="bundle.settings.features.quran_enabled !== false" to="/quran" class="btn btn-outline">
                <BookOpen :size="16" />
                قرآن و ادعیه
              </RouterLink>
              <RouterLink to="/track" class="btn btn-outline">
                <Search :size="16" />
                پیگیری کد
              </RouterLink>
            </div>
          </div>

          <div v-if="bundle.settings.theme.hero_image_url" class="hero-media">
            <img :src="resolveMediaUrl(bundle.settings.theme.hero_image_url)" alt="ندای مسجد" />
          </div>
          <div v-else class="hero-spotlight">
            <img src="/logo.jpg" alt="ندای مسجد" class="spotlight-emblem" />
            <div class="spotlight-stats">
              <div class="stat-pill">
                <strong>{{ formatNumberFa(bundle.events.length) }}</strong>
                <span>رویداد فعال</span>
              </div>
              <div class="stat-pill">
                <strong>{{ formatNumberFa(bundle.campaigns.length) }}</strong>
                <span>پویش نذورات</span>
              </div>
              <div class="stat-pill">
                <strong>{{ formatNumberFa(bundle.posts.length) }}</strong>
                <span>خبر و اطلاعیه</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 2. REAL ASTRONOMICAL PRAYER TIMES (Default: Qom + User Province Selector + Countdown) -->
      <section v-else-if="sec.type === 'prayer_times'" class="container section-tight">
        <div class="card prayer-card">
          <div class="prayer-head">
            <div class="prayer-title-row">
              <div class="icon-circle"><Clock :size="18" /></div>
              <div>
                <h3>{{ sec.title || 'اوقات شرعی امروز' }} — افق {{ prayerData.province.name }}</h3>
                <span class="muted small">{{ prayerData.jalaliDate }}</span>
              </div>
            </div>

            <div class="prayer-controls">
              <span class="badge badge-accent">
                {{ prayerData.nextPrayerCountdown }} تا {{ prayerData.nextPrayerLabel }}
              </span>
              <div class="province-picker">
                <label for="prov-select" class="muted small">استان:</label>
                <select id="prov-select" v-model="selectedProvinceId" class="select province-select" @change="onProvinceChange">
                  <option v-for="p in IRAN_PROVINCES" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
              </div>
            </div>
          </div>
          <div class="prayer-grid">
            <div class="prayer-pill"><span>اذان صبح</span><strong>{{ prayerData.fajr }}</strong></div>
            <div class="prayer-pill"><span>طلوع آفتاب</span><strong>{{ prayerData.sunrise }}</strong></div>
            <div class="prayer-pill"><span>اذان ظهر</span><strong>{{ prayerData.dhuhr }}</strong></div>
            <div class="prayer-pill"><span>عصر</span><strong>{{ prayerData.asr }}</strong></div>
            <div class="prayer-pill"><span>اذان مغرب</span><strong>{{ prayerData.maghrib }}</strong></div>
            <div class="prayer-pill"><span>عشا</span><strong>{{ prayerData.isha }}</strong></div>
            <div class="prayer-pill"><span>نیمه‌شب شرعی</span><strong>{{ prayerData.midnight }}</strong></div>
          </div>
        </div>
      </section>

      <!-- 3. DAILY HADITH (کلام نور) -->
      <section v-else-if="sec.type === 'hadith_daily' && bundle.daily_hadith" class="container section-tight">
        <div class="card hadith-card">
          <div class="hadith-head">
            <span class="badge"><Quote :size="13" /> {{ sec.title || 'کلام نور' }}</span>
            <span class="muted small">{{ bundle.daily_hadith.source }}</span>
          </div>
          <p v-if="bundle.daily_hadith.text_ar" class="hadith-ar">{{ bundle.daily_hadith.text_ar }}</p>
          <p class="hadith-fa">«{{ bundle.daily_hadith.text_fa }}»</p>
        </div>
      </section>

      <!-- 4. QUICK DONATIONS -->
      <section v-else-if="sec.type === 'quick_donations' && bundle.campaigns.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/donations" class="btn btn-outline btn-sm">همه پویش‌ها ←</RouterLink>
        </div>

        <div class="grid grid-3">
          <div v-for="camp in bundle.campaigns.slice(0, sec.limit || 3)" :key="camp.id" class="card card-interactive camp-card">
            <div class="card-top-badges">
              <span class="badge">{{ camp.category }}</span>
              <span class="badge badge-accent">{{ campaignPct(camp.collected_amount_toman, camp.goal_amount_toman) }}٪ تکمیل</span>
            </div>
            <h3>{{ camp.title }}</h3>
            <p class="muted">{{ camp.description }}</p>
            <div class="progress-wrap">
              <div class="progress-track">
                <div
                  class="progress-fill"
                  :style="{ width: `${campaignPct(camp.collected_amount_toman, camp.goal_amount_toman)}%` }"
                />
              </div>
              <div class="progress-meta">
                <span>جمع‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
                <span v-if="camp.goal_amount_toman > 0">هدف: {{ formatToman(camp.goal_amount_toman) }}</span>
              </div>
            </div>
            <RouterLink :to="`/donations?campaign=${camp.slug}`" class="btn btn-primary">
              <HeartHandshake :size="17" />
              مشارکت آنلاین
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- 5. UPCOMING EVENTS -->
      <section v-else-if="sec.type === 'upcoming_events' && bundle.events.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/events" class="btn btn-outline btn-sm">همه رویدادها ←</RouterLink>
        </div>

        <div class="grid grid-2">
          <RouterLink
            v-for="evt in bundle.events.slice(0, sec.limit || 4)"
            :key="evt.id"
            :to="`/events/${evt.slug}`"
            class="card card-interactive event-card"
          >
            <div class="card-top-badges">
              <span class="badge">{{ eventCategoryLabel(evt.category) }}</span>
              <span v-if="evt.requires_auth" class="badge badge-accent"><Lock :size="12" /> ویژه اعضا</span>
              <span v-else class="badge badge-success">مهمان و عضو</span>
              <span v-if="evt.is_paid && evt.price_toman > 0" class="badge badge-neutral">{{ formatToman(evt.price_toman) }}</span>
            </div>
            <h3>{{ evt.title }}</h3>
            <p class="muted">{{ evt.summary }}</p>
            <div class="meta-row">
              <span><Calendar :size="15" /> {{ evt.start_at }}</span>
              <span>
                <Users :size="15" />
                {{ formatNumberFa(evt.registered_count) }}
                <template v-if="evt.capacity > 0">از {{ formatNumberFa(evt.capacity) }} نفر</template>
                <template v-else>ثبت‌نام</template>
              </span>
            </div>
          </RouterLink>
        </div>
      </section>

      <!-- 6. LATEST NEWS -->
      <section v-else-if="sec.type === 'latest_news' && bundle.posts.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/news" class="btn btn-outline btn-sm">آرشیو اخبار ←</RouterLink>
        </div>

        <div class="grid grid-3">
          <RouterLink
            v-for="post in bundle.posts.slice(0, sec.limit || 6)"
            :key="post.id"
            :to="`/news/${post.slug}`"
            class="card card-interactive post-card"
          >
            <img
              v-if="post.cover_image_url"
              :src="resolveMediaUrl(post.cover_image_url)"
              :alt="post.title"
              class="post-thumb"
            />
            <div v-else class="post-placeholder">
              <Newspaper :size="26" />
              <span>{{ postCategoryLabel(post.category) }}</span>
            </div>
            <div class="card-top-badges">
              <span class="badge">{{ postCategoryLabel(post.category) }}</span>
              <span v-if="post.is_pinned" class="badge badge-accent">ویژه</span>
            </div>
            <h3>{{ post.title }}</h3>
            <p class="muted">{{ post.summary }}</p>
            <span class="date-text">{{ formatJalaliDate(post.created_at) }}</span>
          </RouterLink>
        </div>
      </section>

      <!-- 7. MOSQUE FIGURES (امام جماعت و شخصیت‌های شاخص مسجد) -->
      <section v-else-if="sec.type === 'mosque_figures' && bundle.figures?.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/contact" class="btn btn-outline btn-sm">ارسال پیام و تماس ←</RouterLink>
        </div>

        <div class="grid grid-3">
          <div v-for="fig in bundle.figures.slice(0, sec.limit || 6)" :key="fig.id" class="card figure-card">
            <div class="figure-head">
              <img v-if="fig.photo_url" :src="resolveMediaUrl(fig.photo_url)" :alt="fig.full_name" class="figure-avatar" />
              <div v-else class="figure-avatar-fallback">{{ fig.full_name.slice(0, 1) }}</div>
              <div>
                <h3 style="margin: 0; font-size: 1.03rem">{{ fig.full_name }}</h3>
                <span class="badge" style="margin-top: 4px">{{ fig.role_title }}</span>
              </div>
            </div>
            <p v-if="fig.bio" class="muted">{{ fig.bio }}</p>
            <div class="figure-meta">
              <div v-if="fig.office_hours" class="muted small"><Clock :size="13" /> {{ fig.office_hours }}</div>
              <div v-if="fig.mobile || fig.phone" class="muted small" dir="ltr">
                <Phone :size="13" /> {{ fig.mobile || fig.phone }}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 8. ZIKR / SALAVAT COUNTER -->
      <section v-else-if="sec.type === 'zikr_counter' && bundle.settings.features.zikr_enabled" class="container section-tight">
        <div class="card zikr-card">
          <div>
            <span class="badge badge-accent">{{ bundle.settings.features.zikr_title }}</span>
            <h3 style="margin: 8px 0 4px">{{ bundle.settings.features.zikr_phrase }}</h3>
            <p class="muted">
              تاکنون <strong>{{ formatNumberFa(zikrCount) }}</strong> ذکر ثبت شده
              (هدف: {{ formatNumberFa(bundle.settings.features.zikr_goal) }})
            </p>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap">
            <button class="btn btn-primary" :disabled="zikrBusy" @click="sendSalavat(1)">+۱ صلوات</button>
            <button class="btn btn-accent" :disabled="zikrBusy" @click="sendSalavat(5)">+۵ صلوات</button>
          </div>
        </div>
      </section>

      <!-- 9. Q&A HIGHLIGHTS -->
      <section v-else-if="sec.type === 'qa_highlights' && bundle.faqs?.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/qa" class="btn btn-outline btn-sm">پرسش و پاسخ کامل ←</RouterLink>
        </div>
        <div class="grid grid-2">
          <div v-for="faq in bundle.faqs.slice(0, sec.limit || 4)" :key="faq.id" class="card">
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px">
              <HelpCircle :size="16" color="var(--primary)" />
              <span class="badge">{{ faq.category }}</span>
            </div>
            <h4 style="margin: 0 0 8px">{{ faq.question }}</h4>
            <p class="muted">{{ faq.answer }}</p>
          </div>
        </div>
      </section>

      <!-- 10. MEDIA SHOWCASE -->
      <section v-else-if="sec.type === 'media_showcase' && bundle.media.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/media" class="btn btn-outline btn-sm">گالری کامل رسانه ←</RouterLink>
        </div>

        <div class="grid grid-3">
          <div v-for="m in bundle.media.slice(0, sec.limit || 4)" :key="m.id" class="card card-interactive">
            <img v-if="m.media_type === 'image'" :src="resolveMediaUrl(m.url)" :alt="m.title" class="post-thumb" />
            <div v-else class="media-icon-box">
              <Play :size="28" />
              <span>{{ m.media_type }}</span>
            </div>
            <h4 style="margin: 10px 0 6px">{{ m.title }}</h4>
            <audio v-if="m.media_type === 'audio'" controls :src="resolveMediaUrl(m.url)" style="width: 100%" />
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.hero-section { padding: 26px 0 12px; }
.section-tight { padding-block: 14px; }
.hero-card {
  background: linear-gradient(135deg, var(--bg-card) 0%, var(--primary-soft) 100%);
  border: 1px solid var(--border-color);
  border-radius: 24px;
  padding: 36px;
  display: grid;
  grid-template-columns: 1.35fr 0.9fr;
  gap: 28px;
  align-items: center;
  box-shadow: var(--shadow-sm);
}
@media (max-width: 860px) {
  .hero-card { grid-template-columns: 1fr; padding: 24px; }
}
.hero-eyebrow {
  display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px;
  border-radius: 999px; background: var(--accent-soft); color: #946506; font-size: 0.8rem; font-weight: 700;
}
[data-theme='dark'] .hero-eyebrow { color: var(--accent); }
.hero-title { font-size: clamp(1.65rem, 3vw, 2.35rem); margin: 14px 0 10px; line-height: 1.35; }
.hero-subtitle { color: var(--text-muted); margin: 0 0 22px; font-size: 0.98rem; max-width: 58ch; }
.hero-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.hero-media img { width: 100%; border-radius: 18px; max-height: 310px; object-fit: cover; }

.hero-spotlight {
  background: var(--bg-card); border: 1px solid var(--border-color); border-radius: 20px;
  padding: 22px; display: flex; flex-direction: column; align-items: center; gap: 18px; box-shadow: var(--shadow-sm);
}
.spotlight-emblem { width: 148px; height: 148px; border-radius: 24px; object-fit: cover; box-shadow: var(--shadow-md); }
.spotlight-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; }
.stat-pill {
  background: var(--bg-subtle); border-radius: 12px; padding: 10px 8px; text-align: center;
  display: flex; flex-direction: column; gap: 2px;
}
.stat-pill strong { font-size: 1.15rem; color: var(--primary); }
.stat-pill span { font-size: 0.76rem; color: var(--text-muted); }

.prayer-card { display: flex; flex-direction: column; gap: 14px; }
.prayer-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.prayer-title-row { display: flex; align-items: center; gap: 12px; }
.prayer-title-row h3 { margin: 0; font-size: 1.05rem; }
.prayer-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.province-picker { display: flex; align-items: center; gap: 8px; }
.province-select { width: auto; min-width: 180px; padding: 7px 12px; }
.icon-circle {
  width: 38px; height: 38px; border-radius: 11px; background: var(--primary-soft);
  color: var(--primary); display: grid; place-items: center; flex-shrink: 0;
}
.prayer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(115px, 1fr)); gap: 10px; }
.prayer-pill {
  background: var(--bg-subtle); border-radius: 12px; padding: 11px 8px;
  display: flex; flex-direction: column; align-items: center; gap: 3px;
}
.prayer-pill span { font-size: 0.79rem; color: var(--text-muted); }
.prayer-pill strong { font-size: 1.08rem; color: var(--primary); }

.hadith-card {
  background: linear-gradient(120deg, var(--bg-card), var(--primary-soft));
  display: flex; flex-direction: column; gap: 8px;
}
.hadith-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.hadith-ar { margin: 4px 0 0; font-size: 1.15rem; font-weight: 700; color: var(--primary); }
.hadith-fa { margin: 0; font-size: 0.98rem; font-weight: 600; }

.camp-card, .event-card, .post-card, .figure-card { display: flex; flex-direction: column; gap: 10px; }
.camp-card h3, .event-card h3, .post-card h3 { margin: 2px 0 0; font-size: 1.06rem; }
.figure-head { display: flex; align-items: center; gap: 12px; }
.figure-avatar { width: 54px; height: 54px; border-radius: 14px; object-fit: cover; }
.figure-avatar-fallback {
  width: 54px; height: 54px; border-radius: 14px; background: var(--primary-soft); color: var(--primary);
  display: grid; place-items: center; font-size: 1.3rem; font-weight: 800; flex-shrink: 0;
}
.figure-meta { margin-top: auto; display: flex; flex-direction: column; gap: 4px; padding-top: 6px; border-top: 1px solid var(--border-color); }
.figure-meta div { display: flex; align-items: center; gap: 6px; }

.progress-wrap { margin-top: auto; display: flex; flex-direction: column; gap: 6px; padding-top: 6px; }
.progress-meta { display: flex; justify-content: space-between; font-size: 0.82rem; color: var(--text-muted); flex-wrap: wrap; gap: 6px; }
.card-top-badges { display: flex; gap: 6px; flex-wrap: wrap; }
.meta-row { display: flex; gap: 16px; font-size: 0.84rem; color: var(--text-muted); margin-top: auto; flex-wrap: wrap; }
.meta-row span { display: inline-flex; align-items: center; gap: 5px; }
.post-thumb { width: 100%; height: 165px; object-fit: cover; border-radius: 12px; }
.post-placeholder {
  height: 110px; border-radius: 12px;
  background: linear-gradient(135deg, var(--primary-soft), var(--accent-soft));
  color: var(--primary); display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 700;
}
.date-text { font-size: 0.79rem; color: var(--text-muted); margin-top: auto; }
.muted { color: var(--text-muted); font-size: 0.9rem; margin: 0; }
.small { font-size: 0.8rem; }
.media-icon-box {
  height: 120px; border-radius: 12px; background: var(--bg-subtle);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
}
.zikr-card {
  display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap;
  background: linear-gradient(120deg, var(--bg-card), var(--accent-soft));
}
</style>
