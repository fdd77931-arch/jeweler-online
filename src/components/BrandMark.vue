<script setup lang="ts">
withDefaults(defineProps<{ size?: number; tone?: 'gold' | 'ink' }>(), {
  size: 42,
  tone: 'gold',
});
</script>

<template>
  <svg
    class="brand-mark"
    :class="`brand-mark--${tone}`"
    :width="size"
    :height="size"
    viewBox="0 0 48 48"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="brandGold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#f5dfb4" />
        <stop offset="0.5" stop-color="#d3a861" />
        <stop offset="1" stop-color="#9d7438" />
      </linearGradient>
    </defs>
    <rect x="2.3" y="2.3" width="43.4" height="43.4" rx="13.2" fill="none" stroke="url(#brandGold)" stroke-width="1.2" />
    <rect x="7.2" y="7.2" width="33.6" height="33.6" rx="9.6" fill="none" stroke="url(#brandGold)" stroke-opacity="0.3" stroke-width="0.7" />
    <path d="M14 32.5V16.6l10 8.3 10-8.3v15.9" fill="none" stroke="url(#brandGold)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M24 9.2 27.4 13 24 16.8 20.6 13Z" fill="url(#brandGold)" />
    <path d="M22.5 34.8h3M24 33.2v3.2" stroke="url(#brandGold)" stroke-width="1.1" stroke-linecap="round" />
    <circle cx="14" cy="35" r="1.25" fill="url(#brandGold)" />
    <circle cx="34" cy="35" r="1.25" fill="url(#brandGold)" />
  </svg>
</template>

<style scoped>
.brand-mark {
  display: block;
  flex: none;
  overflow: visible;
  filter: drop-shadow(0 3px 12px rgba(0, 0, 0, 0.25));
}
</style>
