<script setup lang="ts">
import { computed } from 'vue';
import type { Card } from '@shared/types';
import GemIcon from './GemIcon.vue';
import { GEM_META, GEM_ORDER, ROMAN } from '@/lib/ui';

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
const costParts = computed(() =>
  GEM_ORDER.filter((color) => (props.card.cost[color] ?? 0) > 0).map(
    (color) => `${(props.card.cost[color] ?? 0) + ' 枚' + GEM_META[color].label}`,
  ),
);
const label = computed(() => {
  const type = props.mini ? '留牌' : '市场卡牌';
  return `${type}：${meta.value.label}，${props.card.tier} 级，${props.card.points} 分，费用 ${costParts.value.join('、') || '免费'}`;
});

const cardStyle = computed(() => ({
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
    :style="cardStyle"
    :type="interactive ? 'button' : undefined"
    :aria-label="label"
    :aria-pressed="interactive ? selected : undefined"
    @click="interactive && onClick()"
  >
    <span class="gem-card" :class="[`gem-card--${meta.code}`, { 'gem-card--mini': mini }]">
    <template v-if="mini">
      <span class="gem-card__mini-gem">
        <GemIcon :color="card.bonus" size="20" />
      </span>
      <span class="gem-card__mini-copy">
        <span class="gem-card__mini-name">{{ meta.label }}</span>
        <span class="gem-card__mini-tier">TIER {{ ROMAN[card.tier] }}</span>
      </span>
      <span class="gem-card__mini-points">
        <template v-if="card.points > 0">{{ card.points }}<small>分</small></template>
        <template v-else>·</template>
      </span>
    </template>

    <template v-else>
      <span class="gem-card__aura" aria-hidden="true"></span>
      <span class="gem-card__watermark" aria-hidden="true">
        <GemIcon :color="card.bonus" size="9.2em" />
      </span>
      <span class="gem-card__top">
        <span class="gem-card__bonus">
          <GemIcon :color="card.bonus" size="1.75em" />
          <span class="gem-card__bonus-copy">
            <span class="gem-card__bonus-en">{{ meta.english }}</span>
            <span class="gem-card__bonus-cn">{{ meta.label }}</span>
          </span>
        </span>
        <span v-if="card.points > 0" class="gem-card__points">
          <b>{{ card.points }}</b>
          <small>分</small>
        </span>
        <span v-else class="gem-card__zero-tier">{{ ROMAN[card.tier] }}</span>
      </span>

      <span class="gem-card__body">
        <span class="gem-card__title">{{ meta.label }}工匠</span>
        <span class="gem-card__subtitle">Tier {{ ROMAN[card.tier] }} · Atelier</span>
      </span>

      <span class="gem-card__cost" aria-hidden="true">
        <span v-for="color in GEM_ORDER" :key="color">
          <span v-if="(card.cost[color] ?? 0) > 0" class="gem-card__cost-chip">
            <GemIcon :color="color" size="1.14em" />
            <b>{{ card.cost[color] }}</b>
          </span>
        </span>
      </span>
      <span class="gem-card__shine" aria-hidden="true"></span>
    </template>
    </span>
  </component>
</template>

<style scoped>
.gem-card-hit {
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  border-radius: clamp(10px, 2.2cqw, 17px);
  color: inherit;
  font: inherit;
  text-align: left;
  background: none;
  container-type: inline-size;
  appearance: none;
}

.gem-card-hit.is-clickable {
  cursor: pointer;
}

.gem-card-hit:focus-visible {
  outline: 2px solid #f0d29a;
  outline-offset: 3px;
}

.gem-card-hit.is-clickable:hover .gem-card {
  z-index: 2;
  border-color: color-mix(in srgb, var(--gem-accent) 68%, #fff 8%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.15),
    0 15px 32px rgba(0, 0, 0, 0.38),
    0 0 0 1px color-mix(in srgb, var(--gem-accent) 22%, transparent);
  transform: translateY(-3px);
}

.gem-card-hit.is-clickable:active .gem-card {
  transform: translateY(-1px) scale(0.992);
}

.gem-card-hit.is-selected .gem-card {
  border-color: var(--gem-light);
  box-shadow:
    0 0 0 2px color-mix(in srgb, var(--gem-accent) 60%, transparent),
    0 16px 32px rgba(0, 0, 0, 0.38);
  transform: translateY(-3px);
}

.gem-card-hit.is-dimmed .gem-card {
  filter: saturate(0.68) brightness(0.8);
}

.gem-card-hit.is-quiet .gem-card {
  pointer-events: none;
}

.gem-card {
  --gem-accent: #e2b46a;
  --gem-light: #ffe2a9;
  position: relative;
  display: flex;
  width: 100%;
  aspect-ratio: 1.44;
  flex-direction: column;
  overflow: hidden;
  padding: 0.95em;
  border: 1px solid color-mix(in srgb, var(--gem-accent) 33%, rgba(255, 255, 255, 0.08));
  border-radius: clamp(10px, 2.2cqw, 17px);
  color: #f4eddf;
  font-family: "Manrope Variable", "Manrope", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 5.2cqw;
  line-height: 1.2;
  text-align: left;
  text-decoration: none;
  background:
    radial-gradient(120% 120% at 100% 0%, color-mix(in srgb, var(--gem-accent) 30%, transparent), transparent 52%),
    radial-gradient(90% 100% at 0% 100%, rgba(0, 0, 0, 0.28), transparent 62%),
    linear-gradient(148deg, #182c23 0%, #0c1a14 54%, #07110d 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.1),
    0 10px 24px rgba(0, 0, 0, 0.25);
  isolation: isolate;
  transition:
    transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1),
    border-color 220ms ease,
    box-shadow 220ms ease,
    filter 220ms ease;
  appearance: none;
}

.gem-card::after {
  position: absolute;
  top: 0;
  left: 12%;
  width: 56%;
  height: 1px;
  content: "";
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--gem-accent) 85%, #fff), transparent);
  opacity: 0.65;
}

.gem-card__aura {
  position: absolute;
  top: -30%;
  right: -26%;
  width: 60%;
  aspect-ratio: 1;
  border-radius: 999px;
  background: var(--gem-accent);
  filter: blur(30px);
  opacity: 0.14;
  z-index: -1;
}

.gem-card__watermark {
  position: absolute;
  right: -0.3em;
  bottom: 0.25em;
  display: block;
  opacity: 0.13;
  transform: rotate(12deg);
  pointer-events: none;
  z-index: -1;
}

.gem-card__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5em;
}

.gem-card__bonus {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.46em;
}

.gem-card__bonus-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.16em;
  line-height: 1;
}

.gem-card__bonus-en {
  overflow: hidden;
  max-width: 8.5em;
  color: color-mix(in srgb, var(--gem-light) 76%, #fff);
  font-size: 0.62em;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.gem-card__bonus-cn {
  color: rgba(248, 241, 227, 0.86);
  font-size: 0.84em;
  font-weight: 600;
  letter-spacing: 0.05em;
  white-space: nowrap;
}

.gem-card__points {
  display: flex;
  flex: none;
  align-items: baseline;
  gap: 0.15em;
  color: #f7e5c1;
  font-family: "Cormorant Garamond", Georgia, serif;
  line-height: 0.8;
  text-shadow: 0 2px 16px rgba(0, 0, 0, 0.3);
}

.gem-card__points b {
  font-size: 2.7em;
  font-weight: 600;
  letter-spacing: -0.04em;
}

.gem-card__points small {
  color: rgba(243, 226, 194, 0.64);
  font-family: "Manrope Variable", "PingFang SC", sans-serif;
  font-size: 0.62em;
  font-weight: 600;
}

.gem-card__zero-tier {
  display: grid;
  width: 1.8em;
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--gem-accent) 34%, transparent);
  border-radius: 50%;
  color: color-mix(in srgb, var(--gem-light) 72%, transparent);
  font-family: "Cormorant Garamond", serif;
  font-size: 0.85em;
  font-weight: 600;
}

.gem-card__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  justify-content: center;
  gap: 0.3em;
  padding: 0.15em 0 0.4em;
}

.gem-card__title {
  overflow: hidden;
  color: #fbf3e4;
  font-family: "Songti SC", "STSong", "Noto Serif CJK SC", Georgia, serif;
  font-size: 1.55em;
  font-weight: 600;
  letter-spacing: 0.03em;
  line-height: 1.1;
  text-overflow: ellipsis;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.26);
  white-space: nowrap;
}

.gem-card__subtitle {
  color: rgba(237, 223, 198, 0.45);
  font-size: 0.6em;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  white-space: nowrap;
}

.gem-card__cost {
  display: flex;
  align-items: center;
  gap: 0.3em;
  min-height: 1.55em;
}

.gem-card__cost > span {
  display: contents;
}

.gem-card__cost-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.24em;
  padding: 0.18em 0.46em 0.18em 0.32em;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 999px;
  color: #f4ead9;
  font-size: 0.84em;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;
  background: rgba(2, 10, 7, 0.48);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
}

.gem-card__cost-chip b {
  font-weight: 700;
}

.gem-card__shine {
  position: absolute;
  top: -80%;
  left: -65%;
  width: 46%;
  height: 260%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.1), transparent);
  transform: rotate(24deg) translateX(-20%);
  opacity: 0;
  pointer-events: none;
  transition:
    transform 650ms ease,
    opacity 250ms ease;
}

.gem-card-hit.is-clickable:hover .gem-card__shine {
  opacity: 1;
  transform: rotate(24deg) translateX(470%);
}

/* Compact card used for reserved cards and player collections. */
.gem-card--mini {
  box-sizing: border-box;
  display: grid;
  width: 100%;
  aspect-ratio: auto;
  min-height: 3.5rem;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem 0.72rem;
  border-radius: 0.72rem;
  font-size: 0.75rem;
  background:
    radial-gradient(100% 160% at 100% 0%, color-mix(in srgb, var(--gem-accent) 24%, transparent), transparent 55%),
    linear-gradient(140deg, #16271f, #08130e);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.gem-card--mini::after {
  left: 18%;
  width: 50%;
}

.gem-card__mini-gem {
  display: grid;
  width: 2.05rem;
  height: 2.05rem;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--gem-accent) 22%, transparent);
  border-radius: 0.62rem;
  background: rgba(0, 0, 0, 0.22);
}

.gem-card__mini-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.15rem;
  text-align: left;
}

.gem-card__mini-name {
  overflow: hidden;
  color: #f7eedf;
  font-family: "Songti SC", "STSong", Georgia, serif;
  font-size: 0.92rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gem-card__mini-tier {
  color: color-mix(in srgb, var(--gem-light) 50%, rgba(255, 255, 255, 0.38));
  font-size: 0.56rem;
  font-weight: 650;
  letter-spacing: 0.1em;
}

.gem-card__mini-points {
  color: #f3dfb9;
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 1.25rem;
  font-weight: 600;
  line-height: 1;
}

.gem-card__mini-points small {
  margin-left: 0.12rem;
  color: rgba(243, 226, 194, 0.6);
  font-family: "Manrope Variable", "PingFang SC", sans-serif;
  font-size: 0.55rem;
  font-weight: 600;
}

.gem-card-hit--mini.is-clickable:hover .gem-card--mini {
  transform: translateY(-2px);
}

@media (prefers-reduced-motion: reduce) {
  .gem-card {
    transition: none;
  }
  .gem-card__shine {
    display: none;
  }
}
</style>
