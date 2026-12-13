<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, Calendar, FileText, Hash, HeartHandshake, HelpCircle, Newspaper, Shield, Sparkles } from 'lucide-vue-next'
import { PublicApi } from '../services/api'
import type { TagHubResponse } from '../types'
import { formatNumberFa } from '../utils/format'

const props = withDefaults(
  defineProps<{
    tags?: string[]
    excludeId?: string
  }>(),
  {
    tags: () => [],
    excludeId: '',
  },
)

const primaryTag = computed(() => (props.tags || []).find((t) => Boolean(t?.trim())) || '')
const hub = ref<TagHubResponse | null>(null)
const loading = ref(false)

interface RelatedCard {
  id: string
  sectionLabel: string
  kind: 'post' | 'event' | 'campaign' | 'media' | 'youth' | 'basij' | 'faq'
  title: string
  subtitle: string
  to: string
}

const relatedCards = computed<RelatedCard[]>(() => {
  if (!hub.value) return []
  const list: RelatedCard[] = []
  const skip = props.excludeId

  for (const p of hub.value.posts) {
    if (p.id === skip) continue
    list.push({
      id: `p-${p.id}`,
      sectionLabel: 'خبر و اطلاعیه',
      kind: 'post',
      title: p.title,
      subtitle: p.summary || '',
      to: `/news/${p.slug}`,
    })
  }
  for (const e of hub.value.events) {
    if (e.id === skip) continue
    list.push({
      id: `e-${e.id}`,
      sectionLabel: e.event_type === 'poll' ? 'نظرسنجی' : 'رویداد',
      kind: 'event',
      title: e.title,
      subtitle: e.summary || e.start_at || '',
      to: `/events/${e.slug}`,
    })
  }
  for (const c of hub.value.campaigns) {
    if (c.id === skip) continue
    list.push({
      id: `c-${c.id}`,
      sectionLabel: 'پویش و نذورات',
      kind: 'campaign',
      title: c.title,
      subtitle: c.description || '',
      to: `/donations?campaign=${encodeURIComponent(c.slug)}`,
    })
  }
  for (const m of hub.value.media) {
    if (m.id === skip) continue
    list.push({
      id: `m-${m.id}`,
      sectionLabel: 'آرشیو رسانه',
      kind: 'media',
      title: m.title,
      subtitle: m.description || '',
      to: `/media?mediaId=${encodeURIComponent(m.id)}`,
    })
  }
  for (const y of hub.value.youth) {
    if (y.id === skip) continue
    list.push({
      id: `y-${y.id}`,
      sectionLabel: 'کانون نوجوانان',
      kind: 'youth',
      title: y.title,
      subtitle: y.description || y.schedule || '',
      to: y.linked_event_slug ? `/events/${y.linked_event_slug}` : `/youth?tag=${encodeURIComponent(primaryTag.value)}`,
    })
  }
  /* Hidden for now: Basij
  for (const b of hub.value.basij) {
    if (b.id === skip) continue
    list.push({
      id: `b-${b.id}`,
      sectionLabel: 'پایگاه بسیج',
      kind: 'basij',
      title: b.title,
      subtitle: b.description || b.schedule || '',
      to: b.linked_event_slug ? `/events/${b.linked_event_slug}` : `/basij?tag=${encodeURIComponent(primaryTag.value)}`,
    })
  }
  */
  for (const f of hub.value.faqs) {
    if (f.id === skip) continue
    list.push({
      id: `f-${f.id}`,
      sectionLabel: 'پرسش و پاسخ',
      kind: 'faq',
      title: f.question,
      subtitle: f.answer || '',
      to: `/qa?tag=${encodeURIComponent(primaryTag.value)}`,
    })
  }

  return list.slice(0, 6)
})

async function fetchRelated() {
  if (!primaryTag.value) {
    hub.value = null
    return
  }
  loading.value = true
  try {
    hub.value = await PublicApi.getTagItems(primaryTag.value)
  } catch {
    hub.value = null
  } finally {
    loading.value = false
  }
}

watch(primaryTag, fetchRelated, { immediate: true })
</script>

<template>
  <section v-if="primaryTag && !loading && relatedCards.length" class="related-tag-section card">
    <div class="related-head">
      <div>
        <div class="related-kicker">
          <Hash :size="14" />
          <span>مطالب مرتبط ذیل هشتگ #{{ primaryTag }}</span>
        </div>
        <p class="muted small" style="margin: 4px 0 0">
          موارد مرتبط از بخش‌های مختلف سایت ({{ formatNumberFa(hub?.total || relatedCards.length) }} مورد)
        </p>
      </div>
      <RouterLink :to="`/tags/${encodeURIComponent(primaryTag)}`" class="btn btn-outline btn-sm">
        <span>مشاهده همه در صفحه هشتگ</span>
        <ArrowLeft :size="14" />
      </RouterLink>
    </div>

    <div class="related-grid">
      <RouterLink v-for="item in relatedCards" :key="item.id" :to="item.to" class="related-item">
        <div class="related-type">
          <Newspaper v-if="item.kind === 'post'" :size="13" />
          <Calendar v-else-if="item.kind === 'event'" :size="13" />
          <HeartHandshake v-else-if="item.kind === 'campaign'" :size="13" />
          <Sparkles v-else-if="item.kind === 'youth'" :size="13" />
          <Shield v-else-if="item.kind === 'basij'" :size="13" />
          <HelpCircle v-else-if="item.kind === 'faq'" :size="13" />
          <FileText v-else :size="13" />
          <span>{{ item.sectionLabel }}</span>
        </div>
        <strong class="related-title">{{ item.title }}</strong>
        <p v-if="item.subtitle" class="related-sub muted">{{ item.subtitle }}</p>
      </RouterLink>
    </div>
  </section>
</template>

<style scoped>
.related-tag-section {
  margin-top: 24px;
  max-width: 780px;
  margin-inline: auto;
}

.related-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.related-kicker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 1rem;
  font-weight: 800;
  color: var(--primary);
}

.related-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.related-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 13px 14px;
  border-radius: 12px;
  background: var(--bg-page);
  border: 1px solid var(--border-color);
  transition: border-color 0.15s ease, transform 0.15s ease, background-color 0.15s ease;
}

.related-item:hover {
  border-color: var(--primary);
  background: var(--bg-subtle);
  transform: translateY(-2px);
}

.related-type {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--primary);
}

.related-title {
  font-size: 0.9rem;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.related-sub {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
