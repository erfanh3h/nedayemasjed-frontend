<script setup lang="ts">
import { Share2, Copy, Send } from 'lucide-vue-next'
import { appStore } from '../stores/appStore'

const props = defineProps<{
  title: string
  summary?: string
  url?: string
}>()

function targetUrl(): string {
  if (props.url) {
    return props.url.startsWith('http') ? props.url : `${window.location.origin}${props.url}`
  }
  return window.location.href
}

async function copyLink() {
  const link = targetUrl()
  await navigator.clipboard.writeText(link)
  appStore.toast('لینک صفحه برای اشتراک‌گذاری کپی شد.', 'success')
}

function shareEitaa() {
  const link = targetUrl()
  const text = encodeURIComponent(`${props.title}\n${link}`)
  window.open(`https://eitaa.com/share/url?url=${encodeURIComponent(link)}&text=${text}`, '_blank', 'noopener')
}

async function nativeShare() {
  const link = targetUrl()
  if (navigator.share) {
    try {
      await navigator.share({ title: props.title, text: props.summary || props.title, url: link })
      return
    } catch {
      // User cancelled native share
    }
  }
  await copyLink()
}
</script>

<template>
  <div class="share-bar">
    <span class="share-label"><Share2 :size="14" /> اشتراک‌گذاری:</span>
    <button type="button" class="btn btn-outline btn-sm" @click="copyLink">
      <Copy :size="14" /> کپی لینک
    </button>
    <button type="button" class="btn btn-outline btn-sm eitaa-share" @click="shareEitaa">
      <Send :size="14" /> ارسال در ایتا
    </button>
    <button type="button" class="btn btn-ghost btn-sm" @click="nativeShare">
      اشتراک سریع
    </button>
  </div>
</template>

<style scoped>
.share-bar {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.share-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--text-muted);
}
.eitaa-share {
  color: #c2410c;
  border-color: rgba(234, 88, 12, 0.35);
}
[data-theme='dark'] .eitaa-share {
  color: #fb923c;
}
</style>
