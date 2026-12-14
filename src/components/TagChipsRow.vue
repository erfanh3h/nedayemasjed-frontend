<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { formatNumberFa } from '../utils/format'

const props = withDefaults(
  defineProps<{
    tags?: string[]
    mode?: 'link' | 'select'
    activeTag?: string
    max?: number
    compact?: boolean
  }>(),
  {
    tags: () => [],
    mode: 'link',
    activeTag: '',
    max: 0,
    compact: false,
  },
)

const emit = defineEmits<{
  select: [tag: string]
}>()

const visibleTags = computed(() => {
  const list = (props.tags || []).filter(Boolean)
  if (props.max > 0 && list.length > props.max) {
    return list.slice(0, props.max)
  }
  return list
})

const extraCount = computed(() => {
  const list = (props.tags || []).filter(Boolean)
  if (props.max > 0 && list.length > props.max) {
    return list.length - props.max
  }
  return 0
})

function isActive(tag: string): boolean {
  return Boolean(props.activeTag && props.activeTag.toLowerCase() === tag.toLowerCase())
}
</script>

<template>
  <div v-if="visibleTags.length" class="tag-chips-row" :class="{ 'is-compact': compact }">
    <template v-if="mode === 'link'">
      <RouterLink
        v-for="t in visibleTags"
        :key="t"
        :to="`/tags/${encodeURIComponent(t)}`"
        class="tag-chip"
        :class="{ active: isActive(t) }"
        :title="`مشاهده همه مطالب دارای هشتگ #${t}`"
        @click.stop
      >
        <span class="tag-hash" aria-hidden="true">#</span>
        <span>{{ t }}</span>
      </RouterLink>
    </template>
    <template v-else>
      <button
        v-for="t in visibleTags"
        :key="t"
        type="button"
        class="tag-chip"
        :class="{ active: isActive(t) }"
        @click.stop="emit('select', isActive(t) ? '' : t)"
      >
        <span class="tag-hash" aria-hidden="true">#</span>
        <span>{{ t }}</span>
      </button>
    </template>
    <span v-if="extraCount > 0" class="tag-more tabular">+{{ formatNumberFa(extraCount) }}</span>
  </div>
</template>

<style scoped>
.tag-chips-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  color: var(--text-muted);
  font-size: 0.77rem;
  font-weight: 600;
  line-height: 1.5;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease, transform 0.14s ease;
}

.is-compact .tag-chip {
  padding: 2px 8px;
  font-size: 0.73rem;
}

.tag-chip:hover {
  border-color: color-mix(in srgb, var(--primary) 45%, var(--border-color));
  background: var(--primary-soft);
  color: var(--primary);
}

.tag-chip.active {
  border-color: var(--primary);
  background: var(--primary);
  color: #ffffff;
}

[data-theme='dark'] .tag-chip.active {
  color: #042f2e;
}

.tag-hash {
  opacity: 0.72;
}

.tag-more {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--text-tertiary);
  padding-inline: 4px;
}
</style>
