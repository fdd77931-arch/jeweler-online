<script setup lang="ts">
import { computed } from 'vue';
import type { TokenColor } from '@shared/types';
import { GEM_META } from '@/lib/ui';

const props = withDefaults(
  defineProps<{
    color: TokenColor;
    size?: number | string;
    muted?: boolean;
  }>(),
  { size: 28, muted: false },
);

const meta = computed(() => GEM_META[props.color]);
const isOnyx = computed(() => props.color === 'black');
const pixelSize = computed(() =>
  typeof props.size === 'number' ? `${props.size}px` : props.size,
);
</script>

<template>
  <svg
    class="gem-icon"
    :class="{ 'gem-icon--muted': muted }"
    :style="{ width: pixelSize, height: pixelSize, color: meta.accent }"
    viewBox="0 0 100 108"
    role="img"
    :aria-label="meta.label"
  >
    <defs>
      <linearGradient :id="`shine-${meta.code}`" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.48" />
        <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.06" />
        <stop offset="1" stop-color="#000000" stop-opacity="0.26" />
      </linearGradient>
    </defs>
    <path d="M22 8h56l18 29L50 104 4 37Z" fill="currentColor" />
    <path d="M22 8h56l-9 29H31Z" fill="#fff" :opacity="isOnyx ? 0.08 : 0.34" />
    <path d="M22 8 4 37h27Zm56 0 18 29H69Z" fill="#fff" :opacity="isOnyx ? 0.04 : 0.17" />
    <path d="M31 37h38L50 104Z" fill="#000" opacity="0.16" />
    <path d="m31 37 19 67-8-40Zm38 0L50 104l8-40Z" fill="#fff" :opacity="isOnyx ? 0.04 : 0.16" />
    <path d="M4 37h27l8 40Zm92 0H69L61 77Z" fill="#000" opacity="0.19" />
    <path d="M22 8h56l18 29L50 104 4 37Z" fill="url(#shine)" :opacity="isOnyx ? 0.16 : 1" />
    <path
      d="M22 8h56l18 29L50 104 4 37Z"
      fill="none"
      :stroke="meta.edge ?? '#ffffff'"
      :stroke-opacity="meta.edge ? 0.82 : 0.38"
      :stroke-width="meta.edge ? 1.8 : 1.4"
      stroke-linejoin="round"
    />
    <path
      d="M31 37h38M22 8l9 29M78 8l-9 29"
      fill="none"
      stroke="#fff"
      :stroke-opacity="isOnyx ? 0.1 : 0.25"
      stroke-width="1"
    />
  </svg>
</template>

<style scoped>
.gem-icon {
  display: inline-block;
  flex: none;
  overflow: visible;
  filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.28));
  vertical-align: middle;
}

.gem-icon--muted {
  filter: saturate(0.6);
  opacity: 0.55;
}
</style>
