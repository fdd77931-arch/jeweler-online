<script setup lang="ts">
import { computed } from 'vue';
import type { Card } from '@shared/types';
import GemIcon from './GemIcon.vue';
import { GEM_META, GEM_ORDER, ROMAN } from '@/lib/ui';
import { cardArtwork } from '@/lib/art';

const props = withDefaults(
  defineProps<{
    card: Card;
    mini?: boolean;
    interactive?: boolean;
    selected?: boolean;
    dimmed?: boolean;
    quiet?: boolean;
  }>(),
  {
    mini: false,
    interactive: true,
    selected: false,
    dimmed: false,
    quiet: false,
  },
);

const emit = defineEmits<{ click: [] }>();

const meta = computed(() => GEM_META[props.card.bonus]);
const artwork = computed(() => cardArtwork(props.card.bonus, props.card.tier));
const costParts = computed(() =>
  GEM_ORDER.filter((color) => (props.card.cost[color] ?? 0) > 0).map(
    (color) => `${(props.card.cost[color] ?? 0) + ' 枚' + GEM_META[color].label}`,
  ),
);
const label = computed(() => {
  const prefix = props.mini ? '留牌' : '市场发展卡';
  return `${prefix}：${meta.value.label}主题，${props.card.tier} 级，${props.card.points} 分，费用 ${
    costParts.value.join('、') || '免费'
  }`;
});
const style = computed(() => ({
  '--gem-accent': meta.value.accent,
  '--gem-light': meta.value.light,
}));

function onClick(): void {
  emit('click');
}
</script>

<template>
  <component
    :is="interactive ? 'button' : 'div'"
    class="gem-card-hit"
    :class="[
      {
        'gem-card-hit--mini': mini,
        'is-selected': selected,
        'is-dimmed': dimmed,
        'is-quiet': quiet,
        'is-clickable': interactive,
      },
    ]"
    :style="style"
    :type="interactive ? 'button' : undefined"
    :aria-label="label"
    :aria-pressed="interactive ? selected : undefined"
    @click="interactive && onClick()"
  >
    <span class="art-card" :class="[`art-card--${meta.code}`, { 'art-card--mini': mini }]">
      <template v-if="mini">
        <span class="art-card__mini-art">
          <img :src="artwork.src" alt="" loading="lazy" decoding="async" draggable="false" />
        </span>
        <span class="art-card__mini-copy">
          <b>{{ meta.label }}</b>
          <small>{{ ROMAN[card.tier] }} 级</small>
        </span>
        <span v-if="card.points > 0" class="art-card__mini-points">
          <b>{{ card.points }}</b>
          <small>分</small>
        </span>
      </template>

      <template v-else>
        <span class="art-card__media">
          <img :src="artwork.src" alt="" loading="lazy" decoding="async" draggable="false" />
        </span>
        <span class="art-card__shade" aria-hidden="true"></span>
        <span class="art-card__frame" aria-hidden="true"></span>
        <span class="art-card__grain" aria-hidden="true"></span>

        <span v-if="card.points > 0" class="art-card__points">
          <b>{{ card.points }}</b>
        </span>
        <span class="art-card__bonus">
          <GemIcon :color="card.bonus" size="2.65em" cut="facet" />
        </span>

        <span class="art-card__cost" aria-hidden="true">
          <span
            v-for="color in GEM_ORDER"
            v-show="(card.cost[color] ?? 0) > 0"
            :key="color"
            class="art-card__token"
            :style="{ '--token-accent': GEM_META[color].accent, '--token-light': GEM_META[color].light }"
          >
            <b>{{ card.cost[color] }}</b>
            <GemIcon :color="color" size="1.2em" />
          </span>
        </span>

        <span class="art-card__tier" aria-hidden="true">
          <i v-for="dot in 3" :key="dot" :class="{ 'is-filled': dot <= card.tier }"></i>
        </span>
        <span class="art-card__shine" aria-hidden="true"></span>
      </template>
    </span>
  </component>
</template>

<style scoped>
.gem-card-hit {
  --gem-accent: #e2b46a;
  --gem-light: #ffe2a9;
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 0.72;
  padding: 0;
  border: 0;
  border-radius: 13px;
  color: inherit;
  font: inherit;
  text-align: left;
  background: none;
  container-type: inline-size;
  appearance: none;
  transition: transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.gem-card-hit--mini {
  aspect-ratio: auto;
}

.gem-card-hit.is-clickable {
  cursor: pointer;
}

.gem-card-hit:focus-visible {
  outline: 2px solid #f0d29a;
  outline-offset: 3px;
}

.gem-card-hit.is-clickable:hover {
  z-index: 4;
  transform: translateY(-3px);
}

.gem-card-hit.is-selected {
  z-index: 3;
  transform: translateY(-3px);
}

.gem-card-hit.is-dimmed {
  filter: saturate(0.68) brightness(0.8);
}

.gem-card-hit.is-quiet {
  pointer-events: none;
}

.art-card {
  --gem-accent: #e2b46a;
  --gem-light: #ffe2a9;
  position: absolute;
  display: block;
  overflow: hidden;
  inset: 0;
  border: 1px solid rgba(228, 197, 143, 0.5);
  border-radius: 13px;
  color: #f7eedf;
  font-family: "Manrope Variable", "Manrope", "PingFang SC", sans-serif;
  font-size: 5.65cqw;
  line-height: 1.2;
  background:
    radial-gradient(circle at 80% 12%, color-mix(in srgb, var(--gem-accent) 32%, transparent), transparent 46%),
    linear-gradient(155deg, #243327, #0a1510 70%);
  box-shadow:
    0 12px 28px rgba(0, 0, 0, 0.28),
    inset 0 0 0 1px rgba(0, 0, 0, 0.42);
  transition:
    box-shadow 220ms ease,
    border-color 220ms ease;
  isolation: isolate;
}

.gem-card-hit.is-clickable:hover .art-card,
.gem-card-hit.is-selected .art-card {
  border-color: color-mix(in srgb, var(--gem-light) 78%, #fff 12%);
  box-shadow:
    0 19px 36px rgba(0, 0, 0, 0.4),
    0 0 0 1px color-mix(in srgb, var(--gem-light) 28%, transparent),
    inset 0 0 0 1px rgba(0, 0, 0, 0.42);
}

.gem-card-hit.is-selected .art-card {
  box-shadow:
    0 19px 36px rgba(0, 0, 0, 0.4),
    0 0 0 2px color-mix(in srgb, var(--gem-light) 72%, transparent),
    inset 0 0 0 1px rgba(0, 0, 0, 0.42);
}

.art-card__media,
.art-card__shade,
.art-card__frame,
.art-card__grain {
  position: absolute;
  display: block;
  pointer-events: none;
}

.art-card__media {
  z-index: -3;
  inset: 0;
}

.art-card__media img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: saturate(0.95) contrast(1.05) brightness(0.95);
  transition:
    transform 700ms cubic-bezier(0.2, 0.8, 0.2, 1),
    filter 500ms ease;
}

.gem-card-hit.is-clickable:hover .art-card__media img {
  filter: saturate(1.04) contrast(1.06) brightness(1);
  transform: scale(1.035);
}

.art-card__shade {
  z-index: -2;
  inset: 0;
  background:
    linear-gradient(180deg, rgba(3, 9, 6, 0.72) 0%, rgba(4, 10, 7, 0.06) 30%, rgba(4, 10, 7, 0.08) 56%, rgba(3, 8, 5, 0.88) 100%),
    radial-gradient(circle at 86% 15%, color-mix(in srgb, var(--gem-accent) 23%, transparent), transparent 37%),
    radial-gradient(ellipse at 14% 88%, color-mix(in srgb, var(--gem-accent) 14%, transparent), transparent 48%);
}

.art-card__frame {
  z-index: 4;
  inset: 0.55em;
  border: 1px solid rgba(244, 221, 182, 0.68);
  border-radius: 0.62em;
  box-shadow:
    inset 0 0 0 0.12em rgba(5, 13, 9, 0.28),
    0 0 0 1px rgba(4, 9, 7, 0.35);
}

.art-card__frame::before {
  position: absolute;
  inset: 0.22em;
  border: 1px solid rgba(234, 199, 140, 0.24);
  border-radius: 0.38em;
  content: "";
}

.art-card__grain {
  z-index: 5;
  inset: 0;
  opacity: 0.05;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 120 120' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  mix-blend-mode: overlay;
}

.art-card__points {
  position: absolute;
  z-index: 7;
  top: 0.58em;
  left: 0.58em;
  display: grid;
  width: 4.15em;
  height: 4.45em;
  place-items: center;
  padding-bottom: 0.25em;
  border: 1px solid rgba(246, 223, 183, 0.85);
  border-radius: 0.67em 0.67em 1.9em 1.9em;
  color: #fff5e2;
  background:
    linear-gradient(145deg, rgba(255, 255, 255, 0.23), transparent 30%),
    linear-gradient(160deg, #3b291b 0%, #1c140d 50%, #0a0c09 100%);
  box-shadow:
    0 0.28em 0.62em rgba(0, 0, 0, 0.45),
    inset 0 0 0 0.18em rgba(0, 0, 0, 0.3),
    0 0 0 0.06em rgba(0, 0, 0, 0.42);
  text-shadow: 0 0.08em 0.2em rgba(0, 0, 0, 0.55);
}

.art-card__points::after {
  position: absolute;
  bottom: 0.28em;
  width: 0.42em;
  height: 0.42em;
  border: 1px solid rgba(236, 199, 138, 0.65);
  content: "";
  transform: rotate(45deg);
}

.art-card__points b {
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 3.75em;
  font-weight: 600;
  letter-spacing: -0.04em;
  line-height: 0.82;
}

.art-card__bonus {
  position: absolute;
  z-index: 7;
  top: 0.58em;
  right: 0.58em;
  display: grid;
  width: 4.15em;
  height: 4.15em;
  place-items: center;
  border: 1px solid rgba(247, 218, 170, 0.9);
  border-radius: 50%;
  background:
    radial-gradient(circle at 30% 22%, rgba(255, 255, 255, 0.37), transparent 28%),
    radial-gradient(circle at 52% 55%, color-mix(in srgb, var(--gem-accent) 38%, #0a1510), #07110c 74%);
  box-shadow:
    0 0.28em 0.62em rgba(0, 0, 0, 0.42),
    inset 0 0 0 0.18em rgba(4, 11, 8, 0.32),
    0 0 0 0.07em rgba(0, 0, 0, 0.35);
}

.art-card__bonus::before {
  position: absolute;
  inset: 0.3em;
  border: 1px solid rgba(239, 202, 140, 0.32);
  border-radius: 50%;
  content: "";
}

.art-card__cost {
  position: absolute;
  z-index: 8;
  bottom: 0.64em;
  left: 0.62em;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.26em;
}

.art-card__token {
  --token-accent: #e2b46a;
  --token-light: #ffe2a9;
  position: relative;
  display: grid;
  width: 4.1em;
  height: 4.1em;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--token-light) 62%, rgba(255, 255, 255, 0.2));
  border-radius: 50%;
  color: #fff9eb;
  background:
    radial-gradient(circle at 32% 23%, rgba(255, 255, 255, 0.5), transparent 27%),
    radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--token-accent) 54%, #13241b), color-mix(in srgb, var(--token-accent) 22%, #07100c));
  box-shadow:
    inset 0 0 0 0.14em rgba(3, 11, 7, 0.25),
    0 0.18em 0.36em rgba(0, 0, 0, 0.38);
  text-shadow: 0 0.06em 0.15em rgba(0, 0, 0, 0.65);
}

.art-card__token b {
  font-family: "Manrope Variable", "Manrope", sans-serif;
  font-size: 2.4em;
  font-weight: 800;
  line-height: 1;
}

.art-card__token :deep(.gem-icon) {
  position: absolute;
  right: -0.14em;
  bottom: -0.15em;
  filter: drop-shadow(0 0.08em 0.15em rgba(0, 0, 0, 0.45));
}

.art-card__tier {
  position: absolute;
  z-index: 7;
  right: 0.85em;
  bottom: 0.76em;
  display: flex;
  align-items: center;
  gap: 0.26em;
}

.art-card__tier i {
  display: block;
  width: 0.5em;
  height: 0.5em;
  border: 1px solid rgba(237, 207, 153, 0.55);
  transform: rotate(45deg);
  background: rgba(3, 10, 7, 0.42);
}

.art-card__tier i.is-filled {
  border-color: rgba(247, 221, 174, 0.9);
  background: linear-gradient(135deg, #f3d7a5, #c38f4d);
  box-shadow: 0 0 0.3em rgba(231, 181, 102, 0.3);
}

.art-card__shine {
  position: absolute;
  z-index: 6;
  top: -70%;
  left: -60%;
  width: 45%;
  height: 250%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.12), transparent);
  opacity: 0;
  transform: rotate(22deg) translateX(-30%);
  pointer-events: none;
  transition:
    transform 650ms ease,
    opacity 250ms ease;
}

.gem-card-hit.is-clickable:hover .art-card__shine {
  opacity: 1;
  transform: rotate(22deg) translateX(490%);
}

/* Gem-color grading keeps each painting recognizable while giving the card a family tint. */
.art-card--white { --gem-accent: #ffffff; --gem-light: #ffffff; }
.art-card--white .art-card__media img { filter: saturate(0.76) contrast(1.04) brightness(1.03); }
.art-card--white .art-card__shade {
  background:
    linear-gradient(180deg, rgba(3, 9, 6, 0.74) 0%, rgba(7, 12, 9, 0.05) 30%, rgba(5, 9, 7, 0.08) 56%, rgba(4, 8, 6, 0.9) 100%),
    radial-gradient(circle at 86% 15%, rgba(243, 236, 222, 0.3), transparent 37%);
}

.art-card--blue { --gem-accent: #5b91f5; --gem-light: #a8c7ff; }
.art-card--blue .art-card__media img { filter: saturate(0.96) contrast(1.04) brightness(0.9) hue-rotate(-3deg); }

.art-card--green { --gem-accent: #2cba86; --gem-light: #8ef0c4; }
.art-card--green .art-card__media img { filter: saturate(0.98) contrast(1.05) brightness(0.93) hue-rotate(2deg); }

.art-card--red { --gem-accent: #e85a6c; --gem-light: #ffa6ae; }
.art-card--red .art-card__media img { filter: saturate(1.03) contrast(1.05) brightness(0.93) hue-rotate(-3deg); }

.art-card--black { --gem-accent: #08090c; --gem-light: #252932; }
.art-card--black .art-card__media img { filter: saturate(0.76) contrast(1.08) brightness(0.82); }
.art-card--black .art-card__shade {
  background:
    linear-gradient(180deg, rgba(2, 6, 4, 0.82) 0%, rgba(4, 9, 6, 0.1) 30%, rgba(4, 9, 6, 0.08) 56%, rgba(2, 7, 4, 0.94) 100%),
    radial-gradient(circle at 86% 15%, rgba(170, 184, 210, 0.22), transparent 38%);
}

/* Compact upright card used inside collections and the reserved-card tray. */
.gem-card-hit--mini {
  border-radius: 9px;
}

.art-card--mini {
  position: relative;
  inset: auto;
  display: grid;
  min-height: 3.85rem;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  padding: 0.36rem 0.55rem 0.36rem 0.38rem;
  border: 1px solid color-mix(in srgb, var(--gem-accent) 32%, rgba(255, 255, 255, 0.08));
  border-radius: 9px;
  color: #f4eddf;
  font-family: "Manrope Variable", "Manrope", "PingFang SC", sans-serif;
  font-size: 0.75rem;
  line-height: 1.15;
  background:
    radial-gradient(100% 150% at 100% 0%, color-mix(in srgb, var(--gem-accent) 19%, transparent), transparent 55%),
    linear-gradient(145deg, #172a20, #08140e);
  box-shadow:
    0 7px 17px rgba(0, 0, 0, 0.2),
    inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.art-card__mini-art {
  display: block;
  width: 2.45rem;
  height: 3.25rem;
  overflow: hidden;
  border: 1px solid rgba(236, 208, 158, 0.45);
  border-radius: 0.36rem;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
}

.art-card__mini-art img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: saturate(0.9) contrast(1.04) brightness(0.94);
}

.art-card__mini-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.2rem;
}

.art-card__mini-copy b {
  overflow: hidden;
  color: #f7eedf;
  font-family: "Songti SC", "STSong", Georgia, serif;
  font-size: 0.92rem;
  font-weight: 600;
  letter-spacing: 0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.art-card__mini-copy small {
  color: color-mix(in srgb, var(--gem-light) 48%, rgba(255, 255, 255, 0.3));
  font-size: 0.64rem;
  font-weight: 650;
  letter-spacing: 0.07em;
  white-space: nowrap;
}

.art-card__mini-points {
  display: flex;
  align-items: baseline;
  gap: 0.1rem;
  color: #f3dfb9;
  line-height: 1;
}

.art-card__mini-points b {
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 1.5rem;
  font-weight: 600;
}

.art-card__mini-points small {
  color: rgba(243, 226, 194, 0.54);
  font-size: 0.64rem;
}

.gem-card-hit--mini.is-clickable:hover .art-card--mini,
.gem-card-hit--mini.is-selected .art-card--mini {
  border-color: color-mix(in srgb, var(--gem-light) 70%, transparent);
  box-shadow:
    0 10px 20px rgba(0, 0, 0, 0.3),
    0 0 0 1px color-mix(in srgb, var(--gem-light) 26%, transparent);
}

@media (prefers-reduced-motion: reduce) {
  .gem-card-hit,
  .art-card,
  .art-card__media img,
  .art-card__shine {
    transition: none;
  }
  .art-card__shine {
    display: none;
  }
}
</style>
