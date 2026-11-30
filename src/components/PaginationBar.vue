<script setup lang="ts">
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { toPersianDigits } from '../utils/jalali'

const props = withDefaults(
  defineProps<{
    page: number
    totalItems: number
    pageSize: number
    scrollOnChange?: boolean
  }>(),
  {
    scrollOnChange: false,
  },
)

const emit = defineEmits<{
  'update:page': [value: number]
}>()

const totalPages = computed(() => Math.max(1, Math.ceil(props.totalItems / Math.max(1, props.pageSize))))

const safePage = computed(() => Math.min(Math.max(1, props.page), totalPages.value))

const startItem = computed(() => (props.totalItems === 0 ? 0 : (safePage.value - 1) * props.pageSize + 1))
const endItem = computed(() => Math.min(props.totalItems, safePage.value * props.pageSize))

const pageTokens = computed<Array<number | 'dots'>>(() => {
  const total = totalPages.value
  const current = safePage.value
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }
  const out: Array<number | 'dots'> = [1]
  const left = Math.max(2, current - 1)
  const right = Math.min(total - 1, current + 1)
  if (left > 2) out.push('dots')
  for (let p = left; p <= right; p++) out.push(p)
  if (right < total - 1) out.push('dots')
  out.push(total)
  return out
})

function goTo(p: number) {
  const next = Math.min(Math.max(1, p), totalPages.value)
  if (next === safePage.value) return
  emit('update:page', next)
  if (props.scrollOnChange && typeof window !== 'undefined') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}
</script>

<template>
  <nav v-if="totalPages > 1" class="pagination-bar" aria-label="صفحه‌بندی فهرست">
    <div class="pagination-meta muted small tabular">
      نمایش {{ toPersianDigits(startItem) }} تا {{ toPersianDigits(endItem) }} از {{ toPersianDigits(totalItems) }} مورد
    </div>
    <div class="pagination-controls">
      <button
        type="button"
        class="pg-btn pg-nav"
        :disabled="safePage <= 1"
        @click="goTo(safePage - 1)"
      >
        <ChevronRight :size="15" />
        <span>قبلی</span>
      </button>

      <template v-for="(token, idx) in pageTokens" :key="`${token}-${idx}`">
        <span v-if="token === 'dots'" class="pg-dots" aria-hidden="true">…</span>
        <button
          v-else
          type="button"
          class="pg-btn pg-num tabular"
          :class="{ active: token === safePage }"
          :aria-current="token === safePage ? 'page' : undefined"
          @click="goTo(token)"
        >
          {{ toPersianDigits(token) }}
        </button>
      </template>

      <button
        type="button"
        class="pg-btn pg-nav"
        :disabled="safePage >= totalPages"
        @click="goTo(safePage + 1)"
      >
        <span>بعدی</span>
        <ChevronLeft :size="15" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
.pagination-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 20px;
  padding-top: 14px;
  border-top: 1px solid var(--border-color);
}
.pagination-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.pg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 34px;
  height: 34px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--border-color);
  background: var(--bg-card);
  color: var(--text-main);
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.pg-btn:hover:not(:disabled) {
  border-color: var(--primary);
  color: var(--primary);
  background: var(--primary-soft);
}
.pg-btn.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
}
.pg-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.pg-dots {
  padding: 0 4px;
  color: var(--text-muted);
  font-weight: 700;
}
.muted { color: var(--text-muted); }
.small { font-size: 0.8rem; }
</style>
