<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute, RouterLink } from 'vue-router'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  File as FileIcon,
  FileText,
  Maximize2,
  Paperclip,
  Pause,
  Play,
  Send,
  X,
} from 'lucide-vue-next'
import RelatedByTagBox from '../components/RelatedByTagBox.vue'
import ShareBar from '../components/ShareBar.vue'
import { PublicApi } from '../services/api'
import { audioStore } from '../stores/audioStore'
import type { PostAttachment, PostItem } from '../types'
import { formatJalaliDate, formatNumberFa, postCategoryLabel, resolveMediaUrl } from '../utils/format'
import { useDialogA11y } from '../utils/useDialogA11y'

const route = useRoute()
const post = ref<PostItem | null>(null)
const loading = ref(true)
const lightboxIndex = ref<number | null>(null)
const lightboxRef = ref<HTMLElement | null>(null)

function getVoiceCardDomId(aud: PostAttachment): string {
  const key = aud.id || aud.url
  return `voice-card-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`
}

function toggleNewsAudio(aud: PostAttachment) {
  const key = aud.id || aud.url
  const slug = post.value?.slug || String(route.params.slug)
  audioStore.playTrack({
    id: `news-${post.value?.id || 'post'}-${key}`,
    type: 'news',
    url: resolveMediaUrl(aud.url),
    title: aud.title || aud.original_filename || 'فایل صوتی خبر',
    subtitle: post.value?.title || aud.caption || 'خبر و اطلاعیه مسجد',
    badge: 'صوت خبر',
    route: `/news/${encodeURIComponent(slug)}?aud=${encodeURIComponent(key)}`,
  })
}

const readingMinutes = computed(() => {
  const words = (post.value?.content || '').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 180))
})

const allAttachments = computed<PostAttachment[]>(() => post.value?.attachments || [])
const imageAttachments = computed(() => allAttachments.value.filter((a) => a.file_type === 'image'))
const videoAttachments = computed(() => allAttachments.value.filter((a) => a.file_type === 'video'))
const audioAttachments = computed(() => allAttachments.value.filter((a) => a.file_type === 'audio'))
const otherFileAttachments = computed(() =>
  allAttachments.value.filter((a) => a.file_type === 'document' || a.file_type === 'file'),
)

const lightboxImages = computed(() => {
  const imgs: Array<{ url: string; title: string; caption?: string }> = []
  if (post.value?.cover_image_url) {
    imgs.push({
      url: resolveMediaUrl(post.value.cover_image_url),
      title: post.value.title,
    })
  }
  for (const a of imageAttachments.value) {
    const resolved = resolveMediaUrl(a.url)
    if (!imgs.some((x) => x.url === resolved)) {
      imgs.push({
        url: resolved,
        title: a.title || a.original_filename || post.value?.title || 'تصویر',
        caption: a.caption,
      })
    }
  }
  return imgs
})

const currentLightbox = computed(() => {
  if (lightboxIndex.value === null) return null
  return lightboxImages.value[lightboxIndex.value] || null
})

const isLightboxOpen = computed(() => Boolean(currentLightbox.value))
useDialogA11y(isLightboxOpen, lightboxRef, () => {
  lightboxIndex.value = null
})

function openLightboxByUrl(rawUrl: string) {
  const resolved = resolveMediaUrl(rawUrl)
  const idx = lightboxImages.value.findIndex((i) => i.url === resolved)
  lightboxIndex.value = idx >= 0 ? idx : 0
}

function stepLightbox(delta: -1 | 1) {
  if (lightboxIndex.value === null || lightboxImages.value.length === 0) return
  lightboxIndex.value = (lightboxIndex.value + delta + lightboxImages.value.length) % lightboxImages.value.length
}

function formatSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function scrollToActiveAudioAttachment() {
  const qAud = String(route.query.aud || '')
  let targetAud: PostAttachment | undefined
  if (qAud) {
    targetAud = audioAttachments.value.find((a) => (a.id || a.url) === qAud)
  } else if (audioStore.track?.type === 'news' && post.value) {
    targetAud = audioAttachments.value.find(
      (a) => audioStore.track?.id === `news-${post.value?.id || 'post'}-${a.id || a.url}`,
    )
  }
  if (!targetAud) return
  await nextTick()
  window.requestAnimationFrame(() => {
    document.getElementById(getVoiceCardDomId(targetAud!))?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

async function loadPost() {
  loading.value = true
  try {
    post.value = await PublicApi.getPost(String(route.params.slug))
  } finally {
    loading.value = false
  }
  if (route.query.aud) {
    await scrollToActiveAudioAttachment()
  }
}

watch(
  () => route.params.slug,
  () => {
    loadPost()
  },
)

watch(
  () => [route.query.aud, audioStore.restoreSeq],
  () => {
    if (route.query.aud || audioStore.track?.type === 'news') {
      scrollToActiveAudioAttachment()
    }
  },
)

onMounted(loadPost)
</script>

<template>
  <div class="container section">
    <div v-if="loading" class="skeleton" style="height: 360px; max-width: 780px; margin-inline: auto" />

    <template v-else-if="post">
    <article class="card channel-post-card">
      <nav class="breadcrumb" aria-label="مسیر صفحه">
        <RouterLink to="/">خانه</RouterLink>
        <span>/</span>
        <RouterLink to="/news">اخبار و اطلاعیه‌ها</RouterLink>
        <span>/</span>
        <span class="muted">{{ postCategoryLabel(post.category) }}</span>
      </nav>

      <!-- Channel Post Header -->
      <div class="channel-head">
        <div class="channel-avatar">
          <img src="/logo.webp" alt="کانال ندای مسجد" loading="lazy" decoding="async" />
        </div>
        <div class="channel-meta-col">
          <div class="channel-name-row">
            <strong>کانال رسمی ندای مسجد</strong>
            <span class="meta-cat">{{ postCategoryLabel(post.category) }}</span>
          </div>
          <div class="meta-inline tabular">
            <span>{{ formatJalaliDate(post.created_at) }}</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span>{{ formatNumberFa(post.views_count) }} بازدید</span>
            <span class="meta-sep" aria-hidden="true">·</span>
            <span>مطالعه {{ formatNumberFa(readingMinutes) }} دقیقه</span>
            <template v-if="allAttachments.length">
              <span class="meta-sep" aria-hidden="true">·</span>
              <span class="att-count-pill"><Paperclip :size="12" /> {{ formatNumberFa(allAttachments.length) }} فایل پیوست</span>
            </template>
          </div>
        </div>
      </div>

      <h1 class="article-title">{{ post.title }}</h1>
      <p v-if="post.summary" class="lead">{{ post.summary }}</p>

      <!-- Cover Image -->
      <button
        v-if="post.cover_image_url"
        type="button"
        class="cover-wrap"
        :aria-label="`بزرگنمایی تصویر ${post.title}`"
        @click="openLightboxByUrl(post.cover_image_url)"
      >
        <img :src="resolveMediaUrl(post.cover_image_url)" :alt="post.title" class="cover" />
        <span class="zoom-badge" title="بزرگنمایی" aria-hidden="true"><Maximize2 :size="15" /></span>
      </button>

      <!-- Channel Album (Images) -->
      <div v-if="imageAttachments.length" class="media-album" :class="{ 'single-album': imageAttachments.length === 1 }">
        <button
          v-for="img in imageAttachments"
          :key="img.id || img.url"
          type="button"
          class="album-tile"
          :aria-label="`بزرگنمایی ${img.caption || img.title || post.title}`"
          @click="openLightboxByUrl(img.url)"
        >
          <img :src="resolveMediaUrl(img.url)" :alt="img.title || post.title" class="album-img" loading="lazy" decoding="async" />
          <div v-if="img.caption || img.title" class="album-caption">
            {{ img.caption || img.title }}
          </div>
        </button>
      </div>

      <!-- Video Attachments -->
      <div v-if="videoAttachments.length" class="channel-media-stack">
        <div v-for="vid in videoAttachments" :key="vid.id || vid.url" class="video-card">
          <video controls preload="metadata" :src="resolveMediaUrl(vid.url)" class="channel-video" />
          <div v-if="vid.title || vid.caption" class="media-caption-bar">
            <strong>{{ vid.title }}</strong>
            <span v-if="vid.caption" class="muted">{{ vid.caption }}</span>
          </div>
        </div>
      </div>

      <!-- Audio / Voice Attachments -->
      <div v-if="audioAttachments.length" class="channel-media-stack">
        <div
          v-for="aud in audioAttachments"
          :id="getVoiceCardDomId(aud)"
          :key="aud.id || aud.url"
          class="voice-card"
          :class="{ 'voice-active': audioStore.isTrackActive(`news-${post?.id || 'post'}-${aud.id || aud.url}`) }"
        >
          <div class="voice-head">
            <button
              type="button"
              class="voice-play-circle"
              :aria-label="
                audioStore.isTrackPlaying(`news-${post?.id || 'post'}-${aud.id || aud.url}`)
                  ? 'توقف پخش'
                  : 'پخش فایل صوتی'
              "
              @click="toggleNewsAudio(aud)"
            >
              <Pause
                v-if="audioStore.isTrackPlaying(`news-${post?.id || 'post'}-${aud.id || aud.url}`)"
                :size="17"
                aria-hidden="true"
              />
              <Play v-else :size="17" aria-hidden="true" />
            </button>
            <div class="voice-meta">
              <strong>{{ aud.title || aud.original_filename || 'فایل صوتی' }}</strong>
              <span class="muted small tabular">
                {{ formatSize(aud.size_bytes) }}
                <template v-if="aud.caption"> · {{ aud.caption }}</template>
                <template v-if="audioStore.isTrackActive(`news-${post?.id || 'post'}-${aud.id || aud.url}`) && audioStore.duration">
                  · {{ audioStore.formatTime(audioStore.currentTime) }} / {{ audioStore.formatTime(audioStore.duration) }}
                </template>
              </span>
            </div>
            <a :href="resolveMediaUrl(aud.url)" :download="aud.original_filename || true" class="btn btn-outline btn-sm">
              <Download :size="14" aria-hidden="true" /> دریافت
            </a>
          </div>
        </div>
      </div>

      <!-- Document & Any-Type File Attachments -->
      <div v-if="otherFileAttachments.length" class="channel-media-stack">
        <a
          v-for="doc in otherFileAttachments"
          :key="doc.id || doc.url"
          :href="resolveMediaUrl(doc.url)"
          :download="doc.original_filename || true"
          target="_blank"
          rel="noopener"
          class="file-card"
        >
          <div class="file-ico">
            <FileText v-if="doc.file_type === 'document'" :size="20" />
            <FileIcon v-else :size="20" />
          </div>
          <div class="file-info">
            <strong>{{ doc.title || doc.original_filename || 'فایل پیوست' }}</strong>
            <div class="muted small tabular">
              <span dir="ltr">{{ doc.original_filename }}</span> · {{ formatSize(doc.size_bytes) }}
              <template v-if="doc.caption"> · {{ doc.caption }}</template>
            </div>
          </div>
          <span class="btn btn-primary btn-sm">
            <Download :size="14" /> دانلود فایل
          </span>
        </a>
      </div>

      <!-- Post Text Body -->
      <div class="content-body">{{ post.content }}</div>

      <div v-if="post.tags?.length" class="tags-row">
        <RouterLink
          v-for="t in post.tags"
          :key="t"
          :to="`/tags/${encodeURIComponent(t)}`"
          class="tag-pill"
          :title="`مشاهده همه مطالب دارای هشتگ #${t}`"
        >
          #{{ t }}
        </RouterLink>
      </div>

      <div class="article-actions">
        <a v-if="post.eitaa_message_url" :href="post.eitaa_message_url" target="_blank" rel="noopener" class="btn btn-accent">
          <Send :size="16" /> مشاهده در ایتا
        </a>
        <ShareBar :title="post.title" :summary="post.summary" />
        <RouterLink to="/news" class="btn btn-ghost" style="margin-right: auto">
          <ArrowRight :size="16" /> بازگشت به اخبار
        </RouterLink>
      </div>
    </article>

    <RelatedByTagBox v-if="post.tags?.length" :tags="post.tags" :exclude-id="post.id" />
    </template>

    <div v-else class="card empty-state">مطلب مورد نظر یافت نشد.</div>

    <!-- Image Lightbox Modal -->
    <div v-if="currentLightbox" ref="lightboxRef" class="lightbox" role="dialog" aria-modal="true" :aria-label="currentLightbox.title" tabindex="-1" @click.self="lightboxIndex = null">
      <div class="lightbox-inner">
        <button type="button" class="lightbox-close" aria-label="بستن" @click="lightboxIndex = null"><X :size="20" /></button>
        <button
          v-if="lightboxImages.length > 1"
          type="button"
          class="lightbox-nav lightbox-prev"
          aria-label="تصویر قبلی"
          @click="stepLightbox(-1)"
        >
          <ChevronRight :size="22" />
        </button>
        <img :src="currentLightbox.url" :alt="currentLightbox.title" />
        <button
          v-if="lightboxImages.length > 1"
          type="button"
          class="lightbox-nav lightbox-next"
          aria-label="تصویر بعدی"
          @click="stepLightbox(1)"
        >
          <ChevronLeft :size="22" />
        </button>
        <div class="lightbox-caption">
          <strong>{{ currentLightbox.title }}</strong>
          <span v-if="currentLightbox.caption"> — {{ currentLightbox.caption }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.channel-post-card {
  max-width: 780px;
  margin-inline: auto;
  padding: 30px 34px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (max-width: 640px) {
  .channel-post-card {
    padding: 20px 16px;
  }
}

.breadcrumb {
  display: flex;
  gap: 8px;
  font-size: 0.82rem;
  color: var(--text-muted);
}

.breadcrumb a:hover {
  color: var(--primary);
}

.channel-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
}

.channel-avatar {
  width: 46px;
  height: 46px;
  border-radius: 12px;
  padding: 3px;
  background: var(--primary-soft);
  border: 1px solid var(--border-color);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.channel-avatar img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.channel-meta-col {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.channel-name-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.att-count-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--primary);
  font-weight: 700;
}

.article-title {
  margin: 4px 0 0;
  font-size: clamp(1.45rem, 2.7vw, 2rem);
  font-weight: 800;
  line-height: 1.38;
  text-wrap: balance;
}

.lead {
  font-size: 1.02rem;
  color: var(--text-muted);
  line-height: 1.85;
  margin: 0;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-color);
}

.cover-wrap {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  text-align: inherit;
  cursor: zoom-in;
}

.cover {
  width: 100%;
  max-height: 440px;
  object-fit: cover;
  border-radius: 14px;
  display: block;
}

.zoom-badge {
  position: absolute;
  bottom: 12px;
  left: 12px;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: rgba(0, 0, 0, 0.58);
  color: #ffffff;
  display: grid;
  place-items: center;
}

.media-album {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.media-album.single-album {
  grid-template-columns: 1fr;
}

@media (max-width: 560px) {
  .media-album {
    grid-template-columns: 1fr;
  }
}

.album-tile {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  text-align: inherit;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border-color);
  cursor: zoom-in;
  background: var(--bg-subtle);
}

.album-img {
  width: 100%;
  height: 230px;
  object-fit: cover;
  display: block;
}

.single-album .album-img {
  height: auto;
  max-height: 420px;
}

.album-caption {
  padding: 7px 11px;
  font-size: 0.82rem;
  color: var(--text-muted);
  background: var(--bg-card);
  border-top: 1px solid var(--border-color);
}

.channel-media-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.video-card {
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
}

.channel-video {
  width: 100%;
  max-height: 420px;
  display: block;
  background: #000;
}

.media-caption-bar {
  padding: 9px 13px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 0.86rem;
}

.voice-card {
  padding: 12px 14px;
  border-radius: 13px;
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: border-color 0.16s ease, background-color 0.16s ease;
}

.voice-card.voice-active {
  background: var(--primary-soft);
  border-color: color-mix(in srgb, var(--primary) 38%, transparent);
}

.voice-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.voice-play-circle {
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

[data-theme='dark'] .voice-play-circle {
  color: #042f2e;
}

.voice-play-circle:hover {
  background: var(--primary-hover);
  transform: scale(1.04);
}

.voice-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.voice-player {
  width: 100%;
  height: 38px;
}

.file-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 13px;
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.file-card:hover {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.file-ico {
  width: 42px;
  height: 42px;
  border-radius: 10px;
  background: var(--primary);
  color: #ffffff;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.file-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.small {
  font-size: 0.8rem;
}

.content-body {
  white-space: pre-line;
  line-height: 2.08;
  font-size: 1.02rem;
  color: var(--text-main);
}

.tags-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.tag-pill {
  padding: 4px 11px;
  border-radius: 999px;
  background: var(--primary-soft);
  color: var(--primary);
  border: 1px solid color-mix(in srgb, var(--primary) 24%, transparent);
  font-size: 0.8rem;
  font-weight: 700;
  transition: background-color 0.14s ease, border-color 0.14s ease, transform 0.14s ease;
}

.tag-pill:hover {
  border-color: var(--primary);
  background: var(--primary);
  color: #ffffff;
  transform: translateY(-1px);
}

[data-theme='dark'] .tag-pill:hover {
  color: #042f2e;
}

.article-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
  margin-top: 8px;
  padding-top: 18px;
  border-top: 1px solid var(--border-color);
}

.lightbox {
  position: fixed;
  inset: 0;
  z-index: 2500;
  background: rgba(0, 0, 0, 0.86);
  display: grid;
  place-items: center;
  padding: 20px;
}

.lightbox-inner {
  position: relative;
  max-width: 940px;
  width: 100%;
  text-align: center;
}

.lightbox-inner img {
  max-width: 100%;
  max-height: 80vh;
  border-radius: 14px;
}

.lightbox-caption {
  color: #ffffff;
  margin-top: 10px;
  font-size: 0.94rem;
}

.lightbox-close {
  position: absolute;
  top: -14px;
  left: -14px;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: #ffffff;
  color: #111111;
  border: none;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.lightbox-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.9);
  color: #111111;
  border: none;
  display: grid;
  place-items: center;
  cursor: pointer;
}

.lightbox-prev {
  right: 12px;
}

.lightbox-next {
  left: 12px;
}
</style>
