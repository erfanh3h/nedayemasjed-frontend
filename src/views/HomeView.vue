<script setup lang="ts">
import { computed, onActivated, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  Calendar,
  Clock,
  Hash,
  HeartHandshake,
  Infinity as InfinityIcon,
  Lock,
  Newspaper,
  Phone,
  Users,
} from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import PersianDatePicker from '../components/PersianDatePicker.vue'
import TagChipsRow from '../components/TagChipsRow.vue'
import { appStore } from '../stores/appStore'
import type { CampaignItem, HomeBundle } from '../types'
import {
  eventCategoryLabel,
  formatJalaliDate,
  formatNumberFa,
  formatToman,
  postCategoryLabel,
  resolveMediaUrl,
} from '../utils/format'
import { calculateIranPrayerTimes, IRAN_PROVINCES } from '../utils/prayerTimes'
import { enumerateIsoRange } from '../utils/jalali'
import { getTodayDhikr } from '../data/dailyDhikr'

defineOptions({ name: 'HomeView' })

const PROVINCE_KEY = 'nedayemasjed_province_id'
const selectedProvinceId = ref<string>(localStorage.getItem(PROVINCE_KEY) || 'qom')
const todayIso = new Date().toISOString().slice(0, 10)
const prayerFromIso = ref<string>(todayIso)
const prayerToIso = ref<string>('')
const loading = ref(true)
const loadError = ref('')
const bundle = ref<HomeBundle | null>(null)
const todayDhikr = getTodayDhikr()
const zikrCount = ref(0)
const zikrCompletedCycles = ref(0)
const zikrBusy = ref(false)
const dynamicNewsCatMap = ref<Record<string, string>>({})
const dynamicEventCatMap = ref<Record<string, string>>({})

function resolvePostCategoryLabel(cat: string): string {
  return dynamicNewsCatMap.value[cat] || postCategoryLabel(cat)
}

function resolveEventCategoryLabel(cat: string): string {
  return dynamicEventCatMap.value[cat] || eventCategoryLabel(cat)
}

const prayerData = computed(() => {
  const iso = prayerFromIso.value || todayIso
  const d = iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T12:00:00`) : new Date()
  return calculateIranPrayerTimes(selectedProvinceId.value, d)
})

const isPrayerRangeMode = computed(
  () => Boolean(prayerFromIso.value && prayerToIso.value && prayerToIso.value !== prayerFromIso.value),
)

const prayerRangeRows = computed(() => {
  if (!isPrayerRangeMode.value) return []
  return enumerateIsoRange(prayerFromIso.value, prayerToIso.value, 31).map((iso) => ({
    iso,
    times: calculateIranPrayerTimes(selectedProvinceId.value, new Date(`${iso}T12:00:00`)),
  }))
})

const prayerItems = computed(() => {
  const p = prayerData.value
  return [
    { key: 'fajr', label: 'اذان صبح', time: p.fajr },
    { key: 'sunrise', label: 'طلوع آفتاب', time: p.sunrise },
    { key: 'dhuhr', label: 'اذان ظهر', time: p.dhuhr },
    { key: 'asr', label: 'عصر', time: p.asr },
    { key: 'maghrib', label: 'اذان مغرب', time: p.maghrib },
    { key: 'isha', label: 'عشا', time: p.isha },
    { key: 'midnight', label: 'نیمه‌شب شرعی', time: p.midnight },
  ]
})

function postThumbUrl(post: HomeBundle['posts'][number]): string {
  if (post.cover_image_url) return resolveMediaUrl(post.cover_image_url)
  const firstImg = (post.attachments || []).find((a) => a.file_type === 'image' && a.url)
  return firstImg ? resolveMediaUrl(firstImg.url) : ''
}

function onProvinceChange() {
  localStorage.setItem(PROVINCE_KEY, selectedProvinceId.value)
}

const orderedSections = computed(() => {
  const list = bundle.value?.settings?.home_sections || []
  return [...list]
    .filter((s) => s.enabled && String(s.type) !== 'eitaa_banner' && String(s.type) !== 'media_showcase')
    .sort((a, b) => a.order - b.order)
})

function isCampaignUnlimited(camp: CampaignItem): boolean {
  return Boolean(camp.is_unlimited || !camp.goal_amount_toman || camp.goal_amount_toman <= 0)
}

function isCampaignCompleted(camp: CampaignItem): boolean {
  if (isCampaignUnlimited(camp)) return false
  return Boolean(
    camp.is_completed ||
      (camp.goal_amount_toman > 0 && camp.collected_amount_toman + (camp.reserved_amount_toman || 0) >= camp.goal_amount_toman),
  )
}

function campaignPct(collected: number, goal: number): number {
  if (!goal || goal <= 0) return 0
  return Math.min(100, Math.round((collected / goal) * 100))
}

const zikrGoal = computed(() => bundle.value?.zikr_goal || bundle.value?.settings?.features?.zikr_goal || 124000)

const zikrPct = computed(() => {
  const goal = zikrGoal.value
  if (goal <= 0) return 100
  return Math.min(100, Math.round((zikrCount.value / goal) * 100))
})

async function sendSalavat(amount = 1) {
  if (zikrBusy.value) return
  zikrBusy.value = true
  try {
    const res = await PublicApi.incrementZikr(amount)
    zikrCount.value = res.count
    zikrCompletedCycles.value = res.completed_cycles || 0
    if (res.just_completed) {
      appStore.toast('ماشاءالله! هدف ۱۲۴٬۰۰۰ صلوات کامل شد و دوره جدید آغاز گردید. التماس دعا.', 'success')
    } else {
      appStore.toast('التماس دعا — ذکر شما با موفقیت ثبت شد.', 'success')
    }
  } finally {
    zikrBusy.value = false
  }
}

async function loadHome(retries = 2) {
  loading.value = true
  loadError.value = ''
  try {
    const [homeRes, newsCats, eventCats] = await Promise.all([
      PublicApi.getHome(),
      PublicApi.getCategories('news').catch(() => ({ items: [] })),
      PublicApi.getCategories('events').catch(() => ({ items: [] })),
    ])
    bundle.value = homeRes
    zikrCount.value = bundle.value.zikr_count || 0
    zikrCompletedCycles.value = bundle.value.zikr_completed_cycles || 0
    dynamicNewsCatMap.value = Object.fromEntries((newsCats.items || []).map((c) => [c.key, c.label]))
    dynamicEventCatMap.value = Object.fromEntries((eventCats.items || []).map((c) => [c.key, c.label]))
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
    <div class="skeleton" style="height: 320px; margin-bottom: 24px" />
    <div class="skeleton" style="height: 120px; margin-bottom: 24px" />
    <div class="grid grid-3">
      <div class="skeleton" style="height: 200px" />
      <div class="skeleton" style="height: 200px" />
      <div class="skeleton" style="height: 200px" />
    </div>
  </div>

  <div v-else-if="loadError" class="container section">
    <div class="card empty-state">
      <h2 style="margin-top: 0">ارتباط با سرور برقرار نشد</h2>
      <p class="muted">{{ loadError }}</p>
      <button type="button" class="btn btn-primary" style="margin-top: 14px" @click="loadHome(1)">
        تلاش مجدد
      </button>
    </div>
  </div>

  <div v-else-if="bundle" class="home-wrap">
    <template v-for="sec in orderedSections" :key="sec.id">
      <!-- 1. ARCHITECTURAL EDITORIAL HERO -->
      <section v-if="sec.type === 'hero'" class="hero-section">
        <div class="container">
          <div class="hero-shell">
            <div class="hero-content">
              <div class="hero-kicker">
                <span>{{ bundle.settings.site_name }}</span>
                <span class="meta-sep" aria-hidden="true">·</span>
                <span>{{ prayerData.jalaliDate }}</span>
              </div>

              <h1 class="hero-title">
                {{ bundle.settings.theme.hero_title || bundle.settings.site_name }}
              </h1>
              <p class="hero-subtitle">
                {{ bundle.settings.theme.hero_subtitle || bundle.settings.site_subtitle }}
              </p>

              <div class="hero-actions">
                <RouterLink :to="bundle.settings.theme.hero_cta_link || '/events'" class="btn btn-primary">
                  <span>{{ bundle.settings.theme.hero_cta_text || 'مشاهده رویدادها' }}</span>
                  <ArrowLeft :size="16" />
                </RouterLink>
                <RouterLink :to="bundle.settings.theme.secondary_cta_link || '/donations'" class="btn btn-outline">
                  <HeartHandshake :size="17" />
                  <span>{{ bundle.settings.theme.secondary_cta_text || 'حمایت و نذورات' }}</span>
                </RouterLink>
              </div>

            </div>

            <div class="hero-visual">
              <img
                v-if="bundle.settings.theme.hero_image_url"
                :src="resolveMediaUrl(bundle.settings.theme.hero_image_url)"
                :alt="bundle.settings.site_name"
                class="hero-photo"
              />
              <div v-else class="hero-emblem-stage">
                <div class="arch-frame">
                  <img src="/logo.jpg" :alt="bundle.settings.site_name" class="emblem-img" />
                </div>
                <div class="emblem-caption">{{ bundle.settings.site_subtitle }}</div>
              </div>
            </div>
          </div>

          <!-- Full-Width Operational Summary Strip (Clean 3-Column Metrics) -->
          <div class="hero-metrics-strip">
            <RouterLink to="/events" class="metric-cell">
              <strong class="tabular">{{ formatNumberFa(bundle.events.length) }}</strong>
              <span>رویداد و مراسم فعال</span>
            </RouterLink>
            <RouterLink to="/donations" class="metric-cell">
              <strong class="tabular">{{ formatNumberFa(bundle.campaigns.length) }}</strong>
              <span>پویش نذورات مردمی</span>
            </RouterLink>
            <RouterLink to="/news" class="metric-cell">
              <strong class="tabular">{{ formatNumberFa(bundle.posts.length) }}</strong>
              <span>خبر و اطلاعیه منتشرشده</span>
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- 2. ASTRONOMICAL PRAYER TIMES RIBBON -->
      <section v-else-if="sec.type === 'prayer_times'" class="container section-tight">
        <div class="card prayer-card">
          <div class="prayer-head">
            <div class="prayer-title-row">
              <div class="prayer-icon"><Clock :size="18" /></div>
              <div>
                <h2 class="prayer-heading">{{ sec.title || 'اوقات شرعی امروز' }} — افق {{ prayerData.province.name }}</h2>
                <div class="meta-inline">
                  <span>{{ prayerData.jalaliDate }}</span>
                </div>
              </div>
            </div>

            <div class="province-picker">
              <PersianDatePicker
                v-model:from-value="prayerFromIso"
                v-model:to-value="prayerToIso"
                mode="iso"
                allow-range
                compact
                :clearable="false"
                placeholder="انتخاب تاریخ یا بازه شمسی"
              />
              <label for="prov-select" class="muted small">افق استان:</label>
              <select
                id="prov-select"
                v-model="selectedProvinceId"
                class="select province-select"
                @change="onProvinceChange"
              >
                <option v-for="p in IRAN_PROVINCES" :key="p.id" :value="p.id">{{ p.name }}</option>
              </select>
            </div>
          </div>

          <div v-if="isPrayerRangeMode" class="prayer-range-wrap">
            <table class="prayer-range-table tabular">
              <thead>
                <tr>
                  <th>تاریخ</th>
                  <th>اذان صبح</th>
                  <th>طلوع آفتاب</th>
                  <th>اذان ظهر</th>
                  <th>عصر</th>
                  <th>اذان مغرب</th>
                  <th>عشا</th>
                  <th>نیمه‌شب شرعی</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in prayerRangeRows" :key="row.iso">
                  <td><strong>{{ row.times.jalaliDate }}</strong></td>
                  <td>{{ row.times.fajr }}</td>
                  <td>{{ row.times.sunrise }}</td>
                  <td>{{ row.times.dhuhr }}</td>
                  <td>{{ row.times.asr }}</td>
                  <td>{{ row.times.maghrib }}</td>
                  <td>{{ row.times.isha }}</td>
                  <td>{{ row.times.midnight }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else class="prayer-grid">
            <div
              v-for="item in prayerItems"
              :key="item.key"
              class="prayer-tile"
            >
              <span class="prayer-name">{{ item.label }}</span>
              <strong class="prayer-time tabular">{{ item.time }}</strong>
            </div>
          </div>

          <div v-if="bundle.settings.features.zikr_enabled" class="prayer-zikr-band">
            <div class="today-dhikr-mini">
              <div class="meta-inline">
                <span class="meta-cat">ذکر امروز ({{ todayDhikr.dayName }})</span>
                <span class="meta-sep" aria-hidden="true">·</span>
                <span class="tabular">{{ formatNumberFa(todayDhikr.count) }} مرتبه</span>
                <RouterLink to="/quran?tab=salavat" class="dhikr-hub-link">تسبیحات و ادعیه ←</RouterLink>
              </div>
              <p class="today-dhikr-ar arabic-text">{{ todayDhikr.arabic }}</p>
              <p class="muted small" style="margin: 0; line-height: 1.7">{{ todayDhikr.translation }}</p>
            </div>

            <div class="salavat-inline-panel">
              <div class="salavat-inline-top">
                <div class="zikr-info">
                  <div class="meta-inline">
                    <span class="meta-accent">{{ bundle.settings.features.zikr_title || 'صلوات‌شمار جمعی' }}</span>
                    <span class="meta-sep" aria-hidden="true">·</span>
                    <span class="tabular">{{ formatNumberFa(zikrPct) }}٪ از هدف {{ formatNumberFa(zikrGoal) }}</span>
                    <template v-if="zikrCompletedCycles > 0">
                      <span class="meta-sep" aria-hidden="true">·</span>
                      <span class="meta-accent tabular">{{ formatNumberFa(zikrCompletedCycles) }} دوره تکمیل‌شده</span>
                    </template>
                  </div>
                  <h3 class="zikr-phrase arabic-text">{{ bundle.settings.features.zikr_phrase }}</h3>
                </div>
                <div class="zikr-actions">
                  <button type="button" class="btn btn-primary btn-sm" :disabled="zikrBusy" @click="sendSalavat(1)">+۱ صلوات</button>
                  <button type="button" class="btn btn-accent btn-sm" :disabled="zikrBusy" @click="sendSalavat(5)">+۵ صلوات</button>
                </div>
              </div>
              <div class="salavat-inline-foot">
                <div class="progress-track" style="flex: 1">
                  <div class="progress-fill" :style="{ width: `${zikrPct}%` }" />
                </div>
                <span class="muted small tabular" style="white-space: nowrap">
                  <strong>{{ formatNumberFa(zikrCount) }}</strong> / {{ formatNumberFa(zikrGoal) }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3. DAILY HADITH (EDITORIAL PULL-QUOTE) -->
      <section v-else-if="sec.type === 'hadith_daily' && bundle.daily_hadith" class="container section-tight">
        <div class="hadith-editorial">
          <div class="meta-inline" style="justify-content: center; margin-bottom: 10px">
            <span class="meta-cat">{{ sec.title || 'کلام نور' }}</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span>{{ bundle.daily_hadith.source }}</span>
          </div>
          <p v-if="bundle.daily_hadith.text_ar" class="hadith-ar arabic-text">
            {{ bundle.daily_hadith.text_ar }}
          </p>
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
          <RouterLink to="/donations" class="btn btn-outline btn-sm">
            <span>همه پویش‌ها</span>
            <ArrowLeft :size="14" />
          </RouterLink>
        </div>

        <div class="grid grid-3">
          <div v-for="camp in bundle.campaigns.slice(0, sec.limit || 3)" :key="camp.id" class="card camp-card">
            <div class="meta-inline">
              <span class="meta-cat">{{ camp.category }}</span>
              <span class="meta-sep" aria-hidden="true">·</span>
              <span v-if="isCampaignUnlimited(camp)" class="unlimited-tag">
                <InfinityIcon :size="13" />
                بدون سقف
              </span>
              <span v-else class="meta-accent tabular">{{ campaignPct(camp.collected_amount_toman, camp.goal_amount_toman) }}٪ تحقق</span>
            </div>
            <h3 class="card-h3">{{ camp.title }}</h3>
            <p class="muted card-body-text">{{ camp.description }}</p>
            <TagChipsRow :tags="camp.tags" compact :max="3" />

            <div v-if="isCampaignUnlimited(camp)" class="unlimited-summary tabular">
              <span>مشارکت ثبت‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
              <span class="muted small">نذر و هدیه آزاد (بدون محدودیت سقف)</span>
            </div>
            <div v-else class="progress-wrap">
              <div class="progress-track">
                <div
                  class="progress-fill"
                  :style="{ width: `${campaignPct(camp.collected_amount_toman, camp.goal_amount_toman)}%` }"
                />
              </div>
              <div class="progress-meta tabular">
                <span>جمع‌آوری‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
                <span v-if="camp.goal_amount_toman > 0">هدف: {{ formatToman(camp.goal_amount_toman) }}</span>
              </div>
            </div>

            <RouterLink
              :to="`/donations?campaign=${camp.slug}`"
              class="btn"
              :class="isCampaignCompleted(camp) ? 'btn-outline' : 'btn-primary'"
              style="width: 100%; margin-top: 6px"
            >
              <HeartHandshake :size="16" />
              <span>{{ isCampaignCompleted(camp) ? 'سقف پویش تکمیل شده است' : 'مشارکت در پویش' }}</span>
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
          <RouterLink to="/events" class="btn btn-outline btn-sm">
            <span>همه رویدادها</span>
            <ArrowLeft :size="14" />
          </RouterLink>
        </div>

        <div class="grid grid-2">
          <RouterLink
            v-for="evt in bundle.events.slice(0, sec.limit || 4)"
            :key="evt.id"
            :to="`/events/${evt.slug}`"
            class="card card-interactive event-card"
          >
            <div v-if="evt.cover_image_url" class="event-media">
              <img
                :src="resolveMediaUrl(evt.cover_image_url)"
                :alt="evt.title"
                class="event-img"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div class="meta-inline">
              <span class="meta-cat">{{ resolveEventCategoryLabel(evt.category) }}</span>
              <span class="meta-sep" aria-hidden="true">·</span>
              <span v-if="evt.requires_auth" class="meta-accent inline-flex-ico"><Lock :size="12" /> ویژه اعضا</span>
              <span v-else class="meta-success">مهمان و عضو</span>
              <template v-if="evt.event_type === 'poll'">
                <span class="meta-sep" aria-hidden="true">·</span>
                <span class="meta-accent">نظرسنجی</span>
              </template>
              <template v-else-if="evt.is_paid && evt.price_toman > 0">
                <span class="meta-sep" aria-hidden="true">·</span>
                <span class="tabular">{{ formatToman(evt.price_toman) }}</span>
              </template>
            </div>

            <h3 class="card-h3">{{ evt.title }}</h3>
            <p class="muted card-body-text">{{ evt.summary }}</p>
            <TagChipsRow :tags="evt.tags" compact :max="3" />

            <div class="meta-row tabular">
              <span v-if="evt.start_at"><Calendar :size="14" /> {{ evt.start_at }}<template v-if="evt.end_at"> تا {{ evt.end_at }}</template></span>
              <span v-if="evt.event_type === 'poll'">
                <Users :size="14" />
                {{ formatNumberFa(evt.poll_total_votes || 0) }} رأی
              </span>
              <span v-else>
                <Users :size="14" />
                {{ formatNumberFa(evt.registered_count) }}
                <template v-if="evt.capacity > 0">از {{ formatNumberFa(evt.capacity) }} نفر</template>
                <template v-else>ثبت‌نام</template>
              </span>
            </div>
            <div
              v-if="evt.registration_deadline"
              class="deadline-line tabular"
              :class="{ 'deadline-expired': evt.is_registration_expired }"
            >
              <Clock :size="13" />
              <span v-if="evt.is_registration_expired">
                {{ evt.event_type === 'poll' ? 'پایان مهلت نظرسنجی' : 'پایان مهلت ثبت‌نام' }} ({{ evt.registration_deadline }})
              </span>
              <span v-else>
                {{ evt.event_type === 'poll' ? 'مهلت نظرسنجی:' : 'مهلت ثبت‌نام:' }} {{ evt.registration_deadline }}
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
          <RouterLink to="/news" class="btn btn-outline btn-sm">
            <span>آرشیو اخبار</span>
            <ArrowLeft :size="14" />
          </RouterLink>
        </div>

        <div class="grid grid-3">
          <RouterLink
            v-for="post in bundle.posts.slice(0, sec.limit || 6)"
            :key="post.id"
            :to="`/news/${post.slug}`"
            class="card card-interactive post-card"
          >
            <div class="post-media">
              <img
                v-if="postThumbUrl(post)"
                :src="postThumbUrl(post)"
                :alt="post.title"
                class="post-thumb"
                loading="lazy"
                decoding="async"
              />
              <div v-else class="post-placeholder">
                <Newspaper :size="22" />
                <span>{{ resolvePostCategoryLabel(post.category) }}</span>
              </div>
            </div>

            <div class="meta-inline">
              <span class="meta-cat">{{ resolvePostCategoryLabel(post.category) }}</span>
              <span class="meta-sep" aria-hidden="true">·</span>
              <span class="tabular">{{ formatJalaliDate(post.created_at) }}</span>
              <template v-if="post.attachments?.length">
                <span class="meta-sep" aria-hidden="true">·</span>
                <span class="meta-accent tabular">{{ formatNumberFa(post.attachments.length) }} فایل پیوست</span>
              </template>
              <template v-if="post.is_pinned">
                <span class="meta-sep" aria-hidden="true">·</span>
                <span class="meta-accent">برگزیده</span>
              </template>
            </div>

            <h3 class="card-h3">{{ post.title }}</h3>
            <p class="muted card-body-text">{{ post.summary }}</p>
            <TagChipsRow :tags="post.tags" compact :max="3" />
          </RouterLink>
        </div>
      </section>

      <!-- 7. MOSQUE FIGURES -->
      <section v-else-if="sec.type === 'mosque_figures' && bundle.figures?.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <!-- Hidden for now:
          <RouterLink to="/contact" class="btn btn-outline btn-sm">
            <span>ارسال پیام و تماس</span>
            <ArrowLeft :size="14" />
          </RouterLink>
          -->
        </div>

        <div class="grid grid-3">
          <div v-for="fig in bundle.figures.slice(0, sec.limit || 6)" :key="fig.id" class="card figure-card">
            <div class="figure-head">
              <img v-if="fig.photo_url" :src="resolveMediaUrl(fig.photo_url)" :alt="fig.full_name" class="figure-avatar" loading="lazy" decoding="async" />
              <div v-else class="figure-avatar-fallback">{{ fig.full_name.slice(0, 1) }}</div>
              <div>
                <h3 class="figure-name">{{ fig.full_name }}</h3>
                <div class="meta-cat small">{{ fig.role_title }}</div>
              </div>
            </div>
            <p v-if="fig.bio" class="muted card-body-text">{{ fig.bio }}</p>
            <div class="figure-meta">
              <div v-if="fig.office_hours" class="muted small"><Clock :size="13" /> {{ fig.office_hours }}</div>
              <div v-if="fig.mobile || fig.phone" class="muted small tabular" dir="ltr">
                <Phone :size="13" /> {{ fig.mobile || fig.phone }}
              </div>
            </div>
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
          <RouterLink to="/qa" class="btn btn-outline btn-sm">
            <span>پرسش و پاسخ کامل</span>
            <ArrowLeft :size="14" />
          </RouterLink>
        </div>

        <div class="grid grid-2">
          <div v-for="faq in bundle.faqs.slice(0, sec.limit || 4)" :key="faq.id" class="card qa-card">
            <div class="meta-inline" style="margin-bottom: 6px">
              <span class="meta-cat">{{ faq.category }}</span>
            </div>
            <h3 class="card-h3">{{ faq.question }}</h3>
            <p class="muted card-body-text">{{ faq.answer }}</p>
            <TagChipsRow :tags="faq.tags" compact :max="3" />
          </div>
        </div>
      </section>

    </template>

    <!-- Popular Cross-Section Hashtags Strip -->
    <section v-if="bundle.popular_tags?.length" class="container section-tight">
      <div class="card topics-card">
        <div class="topics-head">
          <div class="topics-title-row">
            <Hash :size="17" class="topics-ico" />
            <div>
              <h2 class="topics-heading">مرور موضوعی و هشتگ‌های سایت</h2>
              <p class="muted small" style="margin: 2px 0 0">مشاهده مطالب، رویدادها، پویش‌ها و رسانه‌های مرتبط ذیل هر هشتگ</p>
            </div>
          </div>
          <RouterLink to="/tags" class="btn btn-outline btn-sm">
            <span>همه هشتگ‌ها</span>
            <ArrowLeft :size="14" />
          </RouterLink>
        </div>
        <div class="topics-cloud">
          <RouterLink
            v-for="t in bundle.popular_tags"
            :key="t.tag"
            :to="`/tags/${encodeURIComponent(t.tag)}`"
            class="topic-pill"
          >
            <span class="topic-hash">#</span>
            <span>{{ t.tag }}</span>
            <span class="topic-count tabular">{{ formatNumberFa(t.count) }}</span>
          </RouterLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero-section {
  padding: 28px 0 16px;
}

.section-tight {
  padding-block: 16px;
}

.hero-shell {
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 20px;
  padding: 40px 42px;
  display: grid;
  grid-template-columns: 1.35fr 0.85fr;
  gap: 36px;
  align-items: stretch;
  position: relative;
  overflow: hidden;
}

.hero-content {
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--primary);
}

.hero-title {
  font-size: clamp(1.85rem, 3.2vw, 2.65rem);
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: -0.02em;
  margin: 12px 0 14px;
  text-wrap: balance;
  color: var(--text-main);
}

.hero-subtitle {
  color: var(--text-muted);
  margin: 0 0 26px;
  font-size: 1rem;
  max-width: 54ch;
  line-height: 1.85;
}

.hero-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.hero-utility-links {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 22px;
  padding-top: 18px;
  border-top: 1px solid var(--border-color);
}

.utility-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--text-muted);
  transition: color 0.15s ease;
}

.utility-link:hover {
  color: var(--primary);
}

.hero-visual {
  display: flex;
  align-items: center;
  justify-content: center;
}

.hero-photo {
  width: 100%;
  height: 100%;
  min-height: 280px;
  max-height: 360px;
  border-radius: 14px;
  object-fit: cover;
}

.hero-emblem-stage {
  width: 100%;
  height: 100%;
  min-height: 260px;
  border-radius: 16px;
  border: 1px solid var(--border-color);
  background: radial-gradient(circle at 50% 35%, var(--primary-soft) 0%, var(--bg-subtle) 85%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 28px;
  text-align: center;
}

.arch-frame {
  padding: 6px;
  border-radius: 22px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-md);
}

.emblem-img {
  width: 140px;
  height: 140px;
  border-radius: 16px;
  object-fit: cover;
  display: block;
}

.emblem-caption {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-muted);
  max-width: 28ch;
}

.hero-metrics-strip {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 14px;
  overflow: hidden;
}

.metric-cell {
  padding: 16px 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border-left: 1px solid var(--border-color);
  transition: background-color 0.15s ease;
}

.metric-cell:last-child {
  border-left: none;
}

.metric-cell:hover {
  background: var(--bg-subtle);
}

.metric-cell strong {
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--primary);
}

.metric-cell span {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--text-muted);
}

/* Prayer Times */
.prayer-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.prayer-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.prayer-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.prayer-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--primary-soft);
  color: var(--primary);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.prayer-heading {
  margin: 0 0 3px;
  font-size: 1.04rem;
  font-weight: 800;
}

.province-picker {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.province-select {
  width: auto;
  min-width: 190px;
  min-height: 38px;
  padding: 6px 12px;
}

.prayer-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 10px;
}

.prayer-range-wrap {
  overflow-x: auto;
  max-height: 300px;
  border: 1px solid var(--border-color);
  border-radius: 12px;
}

.prayer-range-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.84rem;
}

.prayer-range-table th,
.prayer-range-table td {
  padding: 9px 10px;
  text-align: center;
  border-bottom: 1px solid var(--border-color);
  white-space: nowrap;
}

.prayer-range-table th {
  position: sticky;
  top: 0;
  background: var(--bg-subtle);
  font-weight: 800;
  color: var(--primary);
}

.prayer-tile {
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 14px 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  text-align: center;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}

.prayer-next {
  background: linear-gradient(145deg, #0b665e, #084d47);
  border-color: #0e7c72;
  color: #ffffff;
  box-shadow: 0 8px 20px rgba(11, 102, 94, 0.24);
  transform: translateY(-2px);
}

.prayer-name {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-muted);
}

.prayer-next .prayer-name {
  color: rgba(255, 255, 255, 0.9);
  font-weight: 700;
}

.prayer-time {
  font-size: 1.12rem;
  font-weight: 800;
  color: var(--text-main);
}

.prayer-next .prayer-time {
  color: #ffffff;
  font-size: 1.18rem;
}

/* Daily Hadith Editorial Block */
.hadith-editorial {
  padding: 28px 32px;
  text-align: center;
  border-top: 1px solid var(--border-strong);
  border-bottom: 1px solid var(--border-strong);
  background: transparent;
}

.hadith-ar {
  margin: 0 0 8px;
  font-size: clamp(1.3rem, 2.2vw, 1.65rem);
  font-weight: 700;
  color: var(--primary);
}

.hadith-fa {
  margin: 0 auto;
  font-size: 1rem;
  font-weight: 600;
  color: var(--text-main);
  max-width: 68ch;
  line-height: 1.85;
}

/* Shared Cards Typography */
.camp-card,
.event-card,
.post-card,
.figure-card,
.qa-card,
.media-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card-h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.45;
  color: var(--text-main);
}

.card-body-text {
  margin: 0;
  font-size: 0.89rem;
  line-height: 1.75;
}

.inline-flex-ico {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.progress-wrap {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 8px;
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 0.81rem;
  color: var(--text-muted);
  flex-wrap: wrap;
  gap: 6px;
}

.meta-row {
  display: flex;
  gap: 18px;
  font-size: 0.83rem;
  color: var(--text-muted);
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--border-color);
  flex-wrap: wrap;
}

.meta-row span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.post-media {
  margin-bottom: 4px;
}

.post-thumb {
  width: 100%;
  height: 180px;
  object-fit: cover;
  border-radius: 11px;
  display: block;
}

.post-placeholder {
  height: 130px;
  border-radius: 11px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 700;
  font-size: 0.88rem;
}

.figure-head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.figure-avatar {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  object-fit: cover;
}

.figure-avatar-fallback {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  background: var(--primary-soft);
  color: var(--primary);
  display: grid;
  place-items: center;
  font-size: 1.25rem;
  font-weight: 800;
  flex-shrink: 0;
}

.figure-name {
  margin: 0;
  font-size: 1rem;
  font-weight: 800;
}

.figure-meta {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 10px;
  border-top: 1px solid var(--border-color);
}

.figure-meta div {
  display: flex;
  align-items: center;
  gap: 6px;
}

.zikr-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.zikr-info {
  flex: 1;
  min-width: 0;
  width: 100%;
}

.zikr-phrase {
  margin: 8px 0 6px;
  font-size: 1.45rem;
  font-weight: 700;
  color: var(--text-main);
}

.zikr-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.prayer-zikr-band {
  margin-top: 4px;
  padding-top: 16px;
  border-top: 1px solid var(--border-color);
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 14px;
  align-items: stretch;
}

.today-dhikr-mini,
.salavat-inline-panel {
  padding: 14px 16px;
  border-radius: 13px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}

.today-dhikr-ar {
  margin: 2px 0 0;
  font-size: 1.22rem;
  font-weight: 700;
  color: var(--primary);
}

.dhikr-hub-link {
  margin-right: auto;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--primary);
}

.dhikr-hub-link:hover {
  text-decoration: underline;
}

.salavat-inline-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.salavat-inline-top .zikr-phrase {
  margin: 4px 0 0;
  font-size: 1.18rem;
}

.salavat-inline-foot {
  display: flex;
  align-items: center;
  gap: 10px;
}

@media (max-width: 860px) {
  .prayer-zikr-band {
    grid-template-columns: 1fr;
  }
}

.media-icon-box {
  height: 140px;
  border-radius: 11px;
  background: var(--bg-subtle);
  color: var(--primary);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-weight: 700;
}

.muted {
  color: var(--text-muted);
}

.small {
  font-size: 0.81rem;
}

@media (max-width: 960px) {
  .hero-shell {
    grid-template-columns: 1fr;
    padding: 28px 24px;
  }
  .prayer-grid {
    grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
  }
}

@media (max-width: 640px) {
  .hero-shell {
    padding: 20px 16px;
    gap: 20px;
  }
  .emblem-img {
    width: 112px;
    height: 112px;
  }
  .province-picker,
  .province-select {
    width: 100%;
    min-width: 0;
  }
  .zikr-actions {
    width: 100%;
  }
  .zikr-actions .btn {
    flex: 1;
  }
  .hero-metrics-strip {
    grid-template-columns: 1fr;
  }
  .metric-cell {
    border-left: none;
    border-bottom: 1px solid var(--border-color);
    justify-content: space-between;
  }
  .metric-cell:last-child {
    border-bottom: none;
  }
  .hadith-editorial {
    padding: 22px 16px;
  }
}
@media (max-width: 520px) {
  .hero-actions {
    flex-direction: column;
  }
  .hero-actions .btn {
    width: 100%;
  }
}

.event-media {
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background: var(--bg-subtle);
  margin-bottom: 4px;
}

.event-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.35s ease;
}

.event-card:hover .event-img {
  transform: scale(1.03);
}

.daily-dhikr-card {
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: linear-gradient(135deg, var(--bg-card) 0%, var(--primary-soft) 100%);
  border: 1px solid var(--border-color);
}

.daily-dhikr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.daily-dhikr-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.daily-dhikr-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--primary-soft);
  color: var(--primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.dhikr-days-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.dhikr-day-btn {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-muted);
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.16s ease;
}

.dhikr-day-btn:hover {
  border-color: var(--primary);
  color: var(--primary);
}

.dhikr-day-btn.today {
  border-style: dashed;
  border-color: var(--primary);
}

.dhikr-day-btn.active {
  background: var(--primary);
  border-color: var(--primary);
  border-style: solid;
  color: #fff;
}

.daily-dhikr-body {
  text-align: center;
  padding: 12px 16px;
  border-radius: 14px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
}

.daily-dhikr-ar {
  font-size: clamp(1.35rem, 2.5vw, 1.85rem);
  line-height: 2;
  color: var(--primary-dark, var(--primary));
  margin: 0 0 6px;
}

.daily-dhikr-fa {
  margin: 0;
  color: var(--text-muted);
  font-size: 0.94rem;
}

.daily-dhikr-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.dhikr-counter-progress {
  flex: 1;
  min-width: 210px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dhikr-counter-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.dhikr-counter-meta strong {
  color: var(--text-main);
}

.dhikr-counter-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.unlimited-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--primary);
  font-weight: 700;
}

.unlimited-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  font-size: 0.85rem;
}

.deadline-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--primary);
  font-weight: 600;
  margin-top: 6px;
}

.deadline-line.deadline-expired {
  color: var(--danger, #b91c1c);
}

@media (max-width: 640px) {
  .daily-dhikr-card {
    padding: 16px;
  }
  .dhikr-counter-actions {
    width: 100%;
  }
  .dhikr-counter-actions .btn {
    flex: 1;
  }
}

.topics-card {
  padding: 20px 24px;
}

.topics-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.topics-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.topics-ico {
  color: var(--primary);
  flex-shrink: 0;
}

.topics-heading {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
}

.topics-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.topic-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 13px;
  border-radius: 999px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  font-size: 0.84rem;
  font-weight: 700;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease, transform 0.14s ease;
}

.topic-pill:hover {
  border-color: var(--primary);
  background: var(--primary-soft);
  color: var(--primary);
  transform: translateY(-1px);
}

.topic-hash {
  color: var(--primary);
  opacity: 0.8;
}

.topic-count {
  font-size: 0.74rem;
  color: var(--text-muted);
  background: var(--bg-subtle);
  padding: 1px 6px;
  border-radius: 999px;
}
</style>