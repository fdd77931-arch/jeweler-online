<script setup lang="ts">
import { computed } from 'vue';
import { Check, Crown } from 'lucide-vue-next';
import type { Noble } from '@shared/types';
import GemIcon from './GemIcon.vue';
import { GEM_META, GEM_ORDER } from '@/lib/ui';
import { nobleArtwork } from '@/lib/art';

const props = withDefaults(
  defineProps<{
    noble: Noble;
    met?: boolean;
    quiet?: boolean;
  }>(),
  { met: false, quiet: false },
);

const requirement = computed(() =>
  GEM_ORDER.filter((color) => (props.noble.requirement[color] ?? 0) > 0).map((color) => ({
    color,
    count: props.noble.requirement[color] ?? 0,
    label: GEM_META[color].label,
  })),
);
const artwork = computed(() => nobleArtwork(props.noble.id));
const ariaLabel = computed(
  () =>
    `贵族图版，${props.noble.points} 分，需要 ${requirement.value
      .map((item) => `${item.count} 张${item.label}发展卡`)
      .join('、')}${props.met ? '，条件已满足' : ''}`,
);
</script>

<template>
  <div class="noble-card" :class="{ 'is-met': met, 'is-quiet': quiet }" role="group" :aria-label="ariaLabel">
    <span class="noble-card__media">
      <img :src="artwork.src" alt="" loading="lazy" decoding="async" draggable="false" />
    </span>
    <span class="noble-card__shade" aria-hidden="true"></span>
    <span class="noble-card__frame" aria-hidden="true"></span>
    <span class="noble-card__points">
      <b>{{ noble.points }}</b>
    </span>
    <span v-if="!met" class="noble-card__crown" aria-hidden="true">
      <Crown :size="16" :stroke-width="1.5" />
    </span>
    <span class="noble-card__requirements">
      <span
        v-for="item in requirement"
        :key="item.color"
        class="noble-card__requirement"
        :style="{ '--token-accent': GEM_META[item.color].accent, '--token-light': GEM_META[item.color].light }"
      >
        <b>{{ item.count }}</b>
        <GemIcon :color="item.color" size="0.82em" />
      </span>
    </span>
    <span v-if="met" class="noble-card__met">
      <Check :size="12" :stroke-width="2.6" aria-hidden="true" />
      已满足
    </span>
  </div>
</template>

<style scoped>
.noble-card {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  border: 1px solid rgba(228, 198, 143, 0.55);
  border-radius: 12px;
  color: #f6ebd8;
  font-family: "Manrope Variable", "Manrope", "PingFang SC", sans-serif;
  font-size: 7.4cqw;
  line-height: 1;
  background:
    radial-gradient(circle at 50% 32%, #496551, transparent 50%),
    #0d1b14;
  box-shadow:
    0 11px 24px rgba(0, 0, 0, 0.3),
    inset 0 0 0 1px rgba(0, 0, 0, 0.45);
  container-type: inline-size;
  isolation: isolate;
  transition:
    transform 200ms ease,
    border-color 200ms ease,
    box-shadow 200ms ease;
}

.noble-card::after {
  position: absolute;
  z-index: 5;
  inset: 0;
  content: "";
  opacity: 0.045;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
  pointer-events: none;
}

.noble-card:hover {
  border-color: rgba(243, 213, 161, 0.85);
  box-shadow:
    0 15px 29px rgba(0, 0, 0, 0.4),
    0 0 0 1px rgba(238, 203, 143, 0.2);
  transform: translateY(-2px);
}

.noble-card.is-met {
  border-color: rgba(235, 204, 149, 0.94);
  box-shadow:
    0 14px 30px rgba(0, 0, 0, 0.36),
    0 0 0 2px rgba(109, 199, 159, 0.65),
    0 0 24px rgba(84, 184, 139, 0.25);
}

.noble-card.is-quiet {
  pointer-events: none;
}

.noble-card__media,
.noble-card__shade,
.noble-card__frame {
  position: absolute;
  display: block;
  pointer-events: none;
}

.noble-card__media {
  z-index: -3;
  inset: 0;
}

.noble-card__media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: saturate(0.88) contrast(1.04) brightness(0.9);
  transition:
    filter 300ms ease,
    transform 600ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.noble-card:hover .noble-card__media img {
  filter: saturate(0.96) contrast(1.05) brightness(0.96);
  transform: scale(1.035);
}

.noble-card__shade {
  z-index: -2;
  inset: 0;
  background:
    linear-gradient(180deg, rgba(3, 9, 6, 0.72) 0%, transparent 27%, transparent 55%, rgba(3, 9, 6, 0.94) 100%),
    radial-gradient(circle at 82% 13%, rgba(198, 178, 135, 0.2), transparent 36%);
}

.noble-card__frame {
  z-index: 4;
  inset: 4.2cqw;
  border: 1px solid rgba(242, 217, 173, 0.66);
  border-radius: 5.2cqw;
  box-shadow:
    inset 0 0 0 1.4cqw rgba(4, 11, 8, 0.24),
    0 0 0 1px rgba(0, 0, 0, 0.35);
}

.noble-card__frame::after {
  position: absolute;
  inset: 3.2cqw;
  border: 1px solid rgba(235, 203, 147, 0.2);
  border-radius: 3.1cqw;
  content: "";
}

.noble-card__points {
  position: absolute;
  z-index: 7;
  top: 5.6cqw;
  left: 5.6cqw;
  display: grid;
  width: 25cqw;
  height: 27cqw;
  place-items: center;
  padding-bottom: 1.4cqw;
  border: 1px solid rgba(247, 225, 187, 0.86);
  border-radius: 5cqw 5cqw 12cqw 12cqw;
  color: #fff4e0;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.22), transparent 30%),
    linear-gradient(160deg, #3d2b1c 0%, #1d150d 55%, #0a0c09 100%);
  box-shadow:
    0 2cqw 4.2cqw rgba(0, 0, 0, 0.42),
    inset 0 0 0 1.2cqw rgba(0, 0, 0, 0.3);
  text-shadow: 0 0.6cqw 1.6cqw rgba(0, 0, 0, 0.55);
}

.noble-card__points b {
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 19cqw;
  font-weight: 600;
  line-height: 0.8;
}

.noble-card__crown {
  position: absolute;
  z-index: 7;
  top: 6.2cqw;
  right: 6cqw;
  display: grid;
  width: 19cqw;
  height: 19cqw;
  place-items: center;
  border: 1px solid rgba(238, 208, 155, 0.65);
  border-radius: 50%;
  color: #efcd95;
  background: rgba(5, 14, 9, 0.78);
  box-shadow: 0 1.5cqw 3.4cqw rgba(0, 0, 0, 0.36);
  font-size: 6.8cqw;
}

.noble-card__crown :deep(svg) {
  width: 50%;
  height: 50%;
}

.noble-card__requirements {
  position: absolute;
  z-index: 7;
  bottom: 7.2cqw;
  left: 7.5cqw;
  display: flex;
  align-items: center;
  gap: 5.2cqw;
}

.noble-card__requirement {
  --token-accent: #e2b46a;
  --token-light: #ffe2a9;
  position: relative;
  display: grid;
  width: 24cqw;
  height: 24cqw;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--token-light) 65%, rgba(255, 255, 255, 0.2));
  border-radius: 50%;
  color: #fff9eb;
  background:
    radial-gradient(circle at 32% 23%, rgba(255, 255, 255, 0.5), transparent 27%),
    radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--token-accent) 55%, #12241b), color-mix(in srgb, var(--token-accent) 22%, #06100b));
  box-shadow:
    inset 0 0 0 1.4cqw rgba(3, 11, 7, 0.25),
    0 1.5cqw 3.2cqw rgba(0, 0, 0, 0.34);
  text-shadow: 0 0.5cqw 1.2cqw rgba(0, 0, 0, 0.65);
}

.noble-card__requirement b {
  font-family: "Manrope Variable", "Manrope", sans-serif;
  font-size: 11.8cqw;
  font-weight: 800;
  line-height: 1;
}

.noble-card__requirement :deep(.gem-icon) {
  position: absolute;
  right: -1cqw;
  bottom: -1.1cqw;
  filter: drop-shadow(0 0.6cqw 1.4cqw rgba(0, 0, 0, 0.45));
}

.noble-card__met {
  position: absolute;
  z-index: 8;
  top: 6.4cqw;
  right: 5.8cqw;
  display: inline-flex;
  align-items: center;
  gap: 1.4cqw;
  padding: 2cqw 3.2cqw;
  border: 1px solid rgba(241, 213, 160, 0.5);
  border-radius: 99px;
  color: #184b37;
  font-size: 6.2cqw;
  font-weight: 750;
  line-height: 1;
  white-space: nowrap;
  background: linear-gradient(135deg, #e8c98d, #c89955);
  box-shadow: 0 1.4cqw 3cqw rgba(0, 0, 0, 0.32);
}

.noble-card__met :deep(svg) {
  flex: none;
  width: 5.2cqw;
  height: 5.2cqw;
}

@media (prefers-reduced-motion: reduce) {
  .noble-card,
  .noble-card__media img {
    transition: none;
  }
}
</style>
