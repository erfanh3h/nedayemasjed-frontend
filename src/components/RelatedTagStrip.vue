<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeft, Hash, X } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    modelValue: string
    tags: string[]
    label?: string
  }>(),
  {
    modelValue: '',
    tags: () => [],
    label: 'هشتگ‌ها:',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const uniqueTags = computed(() => {
  const seen = new Set<string>()
  const out: string[] = []
  if (props.modelValue) {
    seen.add(props.modelValue.toLowerCase())
    out.push(props.modelValue)
  }
  for (const t of props.tags || []) {
    const clean = (t || '').trim()
    if (!clean) continue
    const k = clean.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push(clean)
  }
  return out.slice(0, 18)
})

function toggleTag(tag: string) {
  if (props.modelValue.toLowerCase() === tag.toLowerCase()) {
    emit('update:modelValue', '')
  } else {
    emit('update:modelValue', tag)
  }
}
</script>

<template>
  <div v-if="uniqueTags.length || modelValue" class="tag-filter-wrap">
    <div class="tag-filter-row">
      <span class="tag-row-label">
        <Hash :size="14" />
        <span>{{ label }}</span>
      </span>

      <div class="tag-chips-strip">
        <button
          type="button"
          class="tag-filter-chip"
          :class="{ active: !modelValue }"
          @click="emit('update:modelValue', '')"
        >
          همه
        </button>
        <button
          v-for="tag in uniqueTags"
          :key="tag"
          type="button"
          class="tag-filter-chip"
          :class="{ active: modelValue.toLowerCase() === tag.toLowerCase() }"
          @click="toggleTag(tag)"
        >
          <span class="hash-prefix">#</span>{{ tag }}
        </button>
      </div>
    </div>

    <div v-if="modelValue" class="active-tag-banner">
      <div class="active-tag-copy">
        <span class="active-tag-pill">
          <Hash :size="13" />
          <strong>{{ modelValue }}</strong>
        </span>
        <span class="muted">در حال نمایش مطالب این بخش با هشتگ انتخاب‌شده</span>
      </div>
      <div class="active-tag-actions">
        <RouterLink :to="`/tags/${encodeURIComponent(modelValue)}`" class="hub-jump-link">
          <span>همه بخش‌های مرتبط با #{{ modelValue }}</span>
          <ArrowLeft :size="13" />
        </RouterLink>
        <button
          type="button"
          class="clear-tag-btn"
          aria-label="حذف فیلتر هشتگ"
          @click="emit('update:modelValue', '')"
        >
          <X :size="13" />
          <span>حذف</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.tag-filter-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tag-filter-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.tag-row-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--text-muted);
  white-space: nowrap;
}

.tag-chips-strip {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.tag-filter-chip {
  border: 1px solid var(--border-color);
  background: var(--bg-page);
  color: var(--text-muted);
  border-radius: 999px;
  padding: 4px 11px;
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
}

.tag-filter-chip:hover {
  border-color: var(--primary);
  color: var(--primary);
  background: var(--primary-soft);
}

.tag-filter-chip.active {
  background: var(--primary);
  border-color: var(--primary);
  color: #ffffff;
}

[data-theme='dark'] .tag-filter-chip.active {
  color: #042f2e;
}

.hash-prefix {
  opacity: 0.72;
  margin-left: 1px;
}

.active-tag-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 13px;
  border-radius: 11px;
  background: var(--primary-soft);
  border: 1px solid color-mix(in srgb, var(--primary) 28%, var(--border-color));
  font-size: 0.82rem;
}

.active-tag-copy {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.active-tag-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--primary);
  font-weight: 800;
}

.active-tag-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hub-jump-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--primary);
  font-weight: 700;
  padding: 3px 9px;
  border-radius: 8px;
  background: var(--bg-card);
  border: 1px solid color-mix(in srgb, var(--primary) 26%, var(--border-color));
  transition: background-color 0.14s ease;
}

.hub-jump-link:hover {
  background: var(--bg-subtle);
}

.clear-tag-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--bg-card);
  color: var(--text-muted);
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.clear-tag-btn:hover {
  color: var(--danger);
  border-color: var(--danger);
}
</style>
