<script setup lang="ts">
import { computed } from 'vue';
import { seatAccent } from '@/lib/ui';

const props = withDefaults(
  defineProps<{
    name: string;
    seat: number;
    size?: number;
    muted?: boolean;
  }>(),
  { size: 38, muted: false },
);

const initial = computed(() => Array.from(props.name)[0] ?? '宾');
</script>

<template>
  <span
    class="player-avatar"
    :class="{ 'is-muted': muted }"
    :style="{
      '--seat-accent': seatAccent(seat),
      width: `${size}px`,
      height: `${size}px`,
      fontSize: `${Math.max(11, size * 0.4)}px`,
    }"
    aria-hidden="true"
  >
    {{ initial }}
  </span>
</template>

<style scoped>
.player-avatar {
  --seat-accent: #e2b46a;
  display: inline-grid;
  flex: none;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--seat-accent) 58%, #fff 10%);
  border-radius: 50%;
  color: #182019;
  font-family: var(--font-cn-serif);
  font-weight: 700;
  line-height: 1;
  background:
    radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.9), transparent 32%),
    linear-gradient(145deg, color-mix(in srgb, var(--seat-accent) 82%, #fff 18%), color-mix(in srgb, var(--seat-accent) 55%, #08120d 45%));
  box-shadow:
    inset 0 0 0 3px rgba(5, 18, 13, 0.18),
    0 5px 12px rgba(0, 0, 0, 0.24);
}

.player-avatar.is-muted {
  filter: saturate(0.45) brightness(0.8);
}
</style>
