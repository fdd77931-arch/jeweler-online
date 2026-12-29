<script setup lang="ts">
import { computed } from 'vue';
import type { TokenColor } from '@shared/types';
import { GEM_META } from '@/lib/ui';

const props = withDefaults(
  defineProps<{
    color: TokenColor;
    size?: number | string;
    muted?: boolean;
    cut?: 'round' | 'facet';
  }>(),
  { size: 28, muted: false, cut: 'round' },
);

const meta = computed(() => GEM_META[props.color]);
// Callers pass either a CSS length ("2.65em") or a bare number (32 / "19").
// A bare number must become a px length, otherwise the browser ignores the style
// and the bitmap falls back to its intrinsic (256px) size.
const pixelSize = computed(() => {
  if (typeof props.size === 'number') return `${props.size}px`;
  return /^\d+(\.\d+)?$/.test(props.size.trim()) ? `${props.size.trim()}px` : props.size;
});
const src = computed(() => `/art/gems/${props.cut}/${props.color}.webp`);
</script>

<template>
  <img
    class="gem-icon"
    :class="{ 'gem-icon--muted': muted }"
    :src="src"
    :alt="meta.label"
    :style="{ width: pixelSize, height: pixelSize }"
    loading="lazy"
    decoding="async"
    draggable="false"
  />
</template>

<style scoped>
.gem-icon {
  display: inline-block;
  flex: none;
  object-fit: contain;
  filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.34));
  vertical-align: middle;
}

.gem-icon--muted {
  filter: saturate(0.45) brightness(0.75);
  opacity: 0.5;
}
</style>
