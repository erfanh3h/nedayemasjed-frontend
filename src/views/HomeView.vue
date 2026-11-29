<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Calendar, Clock, HeartHandshake, Lock, Newspaper, Play, Send, Users } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { HomeBundle } from '../types'
import {
  eventCategoryLabel,
  formatJalaliDate,
  formatNumberFa,
  formatToman,
  postCategoryLabel,
  resolveMediaUrl,
} from '../utils/format'

const loading = ref(true)
const bundle = ref<HomeBundle | null>(null)

const orderedSections = computed(() => {
  const list = bundle.value?.settings?.home_sections || []
  return [...list].filter((s) => s.enabled).sort((a, b) => a.order - b.order)
})

onMounted(async () => {
  try {
    bundle.value = await PublicApi.getHome()
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-if="loading" class="container section">
    <div class="card">در حال بارگذاری اطلاعات پایگاه ندای مسجد...</div>
  </div>

  <div v-else-if="bundle" class="home-wrap">
    <template v-for="sec in orderedSections" :key="sec.id">
      <!-- 1. HERO -->
      <section v-if="sec.type === 'hero'" class="hero-section">
        <div class="container hero-card">
          <div class="hero-content">
            <span class="badge badge-accent">{{ bundle.settings.contact.eitaa_id }}</span>
            <h1 class="hero-title">{{ bundle.settings.theme.hero_title || bundle.settings.site_name }}</h1>
            <p class="hero-subtitle">{{ bundle.settings.theme.hero_subtitle || bundle.settings.site_subtitle }}</p>
            <div class="hero-actions">
              <RouterLink :to="bundle.settings.theme.hero_cta_link || '/events'" class="btn btn-primary">
                {{ bundle.settings.theme.hero_cta_text || 'مشاهده رویدادها' }}
              </RouterLink>
              <RouterLink :to="bundle.settings.theme.secondary_cta_link || '/donations'" class="btn btn-accent">
                <HeartHandshake :size="18" />
                {{ bundle.settings.theme.secondary_cta_text || 'حمایت و نذورات' }}
              </RouterLink>
            </div>
          </div>
          <div v-if="bundle.settings.theme.hero_image_url" class="hero-media">
            <img :src="resolveMediaUrl(bundle.settings.theme.hero_image_url)" alt="ندای مسجد" />
          </div>
        </div>
      </section>

      <!-- 2. PRAYER TIMES -->
      <section v-else-if="sec.type === 'prayer_times'" class="container section">
        <div class="card prayer-card">
          <div class="prayer-head">
            <div class="prayer-title-row">
              <Clock :size="20" />
              <h3>{{ sec.title || 'اوقات شرعی امروز' }} — افق {{ bundle.settings.prayer_times.city }}</h3>
            </div>
            <span class="muted">{{ bundle.settings.prayer_times.note }}</span>
          </div>
          <div class="prayer-grid">
            <div class="prayer-pill"><span>اذان صبح</span><strong>{{ bundle.settings.prayer_times.fajr }}</strong></div>
            <div class="prayer-pill"><span>طلوع آفتاب</span><strong>{{ bundle.settings.prayer_times.sunrise }}</strong></div>
            <div class="prayer-pill"><span>اذان ظهر</span><strong>{{ bundle.settings.prayer_times.dhuhr }}</strong></div>
            <div class="prayer-pill"><span>عصر</span><strong>{{ bundle.settings.prayer_times.asr }}</strong></div>
            <div class="prayer-pill"><span>اذان مغرب</span><strong>{{ bundle.settings.prayer_times.maghrib }}</strong></div>
            <div class="prayer-pill"><span>عشا</span><strong>{{ bundle.settings.prayer_times.isha }}</strong></div>
          </div>
        </div>
      </section>

      <!-- 3. QUICK DONATIONS -->
      <section v-else-if="sec.type === 'quick_donations' && bundle.campaigns.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/donations" class="btn btn-outline">مشاهده همه پویش‌ها ←</RouterLink>
        </div>

        <div class="grid grid-3">
          <div v-for="camp in bundle.campaigns.slice(0, sec.limit || 3)" :key="camp.id" class="card camp-card">
            <span class="badge">{{ camp.category }}</span>
            <h3>{{ camp.title }}</h3>
            <p class="muted">{{ camp.description }}</p>
            <div class="progress-wrap">
              <div class="progress-track">
                <div
                  class="progress-fill"
                  :style="{
                    width: `${
                      camp.goal_amount_toman > 0
                        ? Math.min(100, (camp.collected_amount_toman / camp.goal_amount_toman) * 100)
                        : 100
                    }%`,
                  }"
                />
              </div>
              <div class="progress-meta">
                <span>جمع‌آوری‌شده: <strong>{{ formatToman(camp.collected_amount_toman) }}</strong></span>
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

      <!-- 4. UPCOMING EVENTS -->
      <section v-else-if="sec.type === 'upcoming_events' && bundle.events.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/events" class="btn btn-outline">همه رویدادها ←</RouterLink>
        </div>

        <div class="grid grid-2">
          <RouterLink
            v-for="evt in bundle.events.slice(0, sec.limit || 4)"
            :key="evt.id"
            :to="`/events/${evt.slug}`"
            class="card event-card"
          >
            <div class="card-top-badges">
              <span class="badge">{{ eventCategoryLabel(evt.category) }}</span>
              <span v-if="evt.requires_auth" class="badge badge-accent">
                <Lock :size="12" /> ویژه اعضا
              </span>
              <span v-else class="badge">مهمان و عضو</span>
            </div>
            <h3>{{ evt.title }}</h3>
            <p class="muted">{{ evt.summary }}</p>
            <div class="meta-row">
              <span><Calendar :size="15" /> {{ evt.start_at }}</span>
              <span><Users :size="15" /> {{ formatNumberFa(evt.registered_count) }} ثبت‌نام</span>
            </div>
          </RouterLink>
        </div>
      </section>

      <!-- 5. LATEST NEWS -->
      <section v-else-if="sec.type === 'latest_news' && bundle.posts.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/news" class="btn btn-outline">آرشیو اخبار ←</RouterLink>
        </div>

        <div class="grid grid-3">
          <RouterLink
            v-for="post in bundle.posts.slice(0, sec.limit || 6)"
            :key="post.id"
            :to="`/news/${post.slug}`"
            class="card post-card"
          >
            <img
              v-if="post.cover_image_url"
              :src="resolveMediaUrl(post.cover_image_url)"
              :alt="post.title"
              class="post-thumb"
            />
            <div class="card-top-badges">
              <span class="badge"><Newspaper :size="12" /> {{ postCategoryLabel(post.category) }}</span>
              <span v-if="post.is_pinned" class="badge badge-accent">سنجاق‌شده</span>
            </div>
            <h3>{{ post.title }}</h3>
            <p class="muted">{{ post.summary }}</p>
            <span class="date-text">{{ formatJalaliDate(post.created_at) }}</span>
          </RouterLink>
        </div>
      </section>

      <!-- 6. MEDIA SHOWCASE -->
      <section v-else-if="sec.type === 'media_showcase' && bundle.media.length" class="container section">
        <div class="section-header">
          <div>
            <h2 class="section-title">{{ sec.title }}</h2>
            <p class="section-subtitle">{{ sec.subtitle }}</p>
          </div>
          <RouterLink to="/media" class="btn btn-outline">گالری کامل رسانه ←</RouterLink>
        </div>

        <div class="grid grid-3">
          <div v-for="m in bundle.media.slice(0, sec.limit || 4)" :key="m.id" class="card">
            <img v-if="m.media_type === 'image'" :src="resolveMediaUrl(m.url)" :alt="m.title" class="post-thumb" />
            <div v-else class="media-icon-box">
              <Play :size="28" />
              <span>{{ m.media_type }}</span>
            </div>
            <h4>{{ m.title }}</h4>
            <audio v-if="m.media_type === 'audio'" controls :src="resolveMediaUrl(m.url)" style="width: 100%" />
          </div>
        </div>
      </section>

      <!-- 7. EITAA BANNER -->
      <section v-else-if="sec.type === 'eitaa_banner'" class="container section">
        <div class="card eitaa-banner">
          <div>
            <h2>{{ sec.title }}</h2>
            <p class="muted">{{ sec.subtitle }}</p>
          </div>
          <a
            :href="bundle.settings.contact.eitaa_channel_url"
            target="_blank"
            rel="noopener"
            class="btn btn-accent"
          >
            <Send :size="18" />
            عضویت در کانال ایتا {{ bundle.settings.contact.eitaa_id }}
          </a>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.hero-section { padding: 28px 0 12px; }
.hero-card {
  background: linear-gradient(135deg, var(--bg-card), var(--primary-soft));
  border: 1px solid var(--border-color);
  border-radius: 22px;
  padding: 36px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 28px;
  align-items: center;
}
.hero-title { font-size: clamp(1.6rem, 3vw, 2.3rem); margin: 12px 0; line-height: 1.35; }
.hero-subtitle { color: var(--text-muted); margin: 0 0 22px; font-size: 1rem; }
.hero-actions { display: flex; gap: 12px; flex-wrap: wrap; }
.hero-media img { width: 100%; border-radius: 16px; max-height: 320px; object-fit: cover; }

.prayer-card { display: flex; flex-direction: column; gap: 16px; }
.prayer-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
.prayer-title-row { display: flex; align-items: center; gap: 8px; }
.prayer-title-row h3 { margin: 0; }
.prayer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}
.prayer-pill {
  background: var(--bg-subtle);
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.prayer-pill span { font-size: 0.82rem; color: var(--text-muted); }
.prayer-pill strong { font-size: 1.15rem; color: var(--primary); }

.camp-card, .event-card, .post-card { display: flex; flex-direction: column; gap: 10px; }
.camp-card h3, .event-card h3, .post-card h3 { margin: 4px 0 0; font-size: 1.08rem; }
.progress-wrap { margin-top: auto; display: flex; flex-direction: column; gap: 6px; }
.progress-meta { display: flex; justify-content: space-between; font-size: 0.82rem; color: var(--text-muted); flex-wrap: wrap; gap: 6px; }
.card-top-badges { display: flex; gap: 8px; flex-wrap: wrap; }
.meta-row { display: flex; gap: 16px; font-size: 0.85rem; color: var(--text-muted); margin-top: auto; flex-wrap: wrap; }
.meta-row span { display: inline-flex; align-items: center; gap: 5px; }
.post-thumb { width: 100%; height: 170px; object-fit: cover; border-radius: 12px; }
.date-text { font-size: 0.8rem; color: var(--text-muted); margin-top: auto; }
.muted { color: var(--text-muted); font-size: 0.9rem; margin: 0; }
.media-icon-box {
  height: 120px; border-radius: 12px; background: var(--bg-subtle);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
}
.eitaa-banner {
  display: flex; justify-content: space-between; align-items: center; gap: 20px; flex-wrap: wrap;
  background: linear-gradient(120deg, var(--primary-soft), var(--accent-soft));
}
.eitaa-banner h2 { margin: 0 0 6px; font-size: 1.3rem; }
</style>
