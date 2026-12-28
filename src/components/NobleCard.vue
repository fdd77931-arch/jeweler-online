<script setup lang="ts">
import { computed } from 'vue';
import { Check, Crown } from 'lucide-vue-next';
import type { Noble } from '@shared/types';
import GemIcon from './GemIcon.vue';
import { GEM_META, GEM_ORDER } from '@/lib/ui';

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

const ariaLabel = computed(
  () =>
    `贵族，${props.noble.points} 分，需要 ${requirement.value
      .map((item) => `${item.count} 张${item.label}卡`)
      .join('、')}${props.met ? '，条件已满足' : ''}`,
);
</script>

<template>
  <div class="noble-card" :class="{ 'is-met': met }" role="group" :aria-label="ariaLabel">
    <span class="noble-card__frame" aria-hidden="true"></span>
    <span class="noble-card__header">
      <span class="noble-card__patron">
        <Crown :size="14" :stroke-width="1.5" aria-hidden="true" />
        <span class="noble-card__patron-copy">
          <b>贵族</b>
          <small>PATRON</small>
        </span>
      </span>
      <span class="noble-card__points">
        <b>{{ noble.points }}</b>
        <small>分</small>
      </span>
    </span>
    <span class="noble-card__requirements">
      <span v-for="item in requirement" :key="item.color" class="noble-card__requirement">
        <GemIcon :color="item.color" size="1.15em" />
        <b>×{{ item.count }}</b>
      </span>
      <span v-if="met" class="noble-card__met">
        <Check :size="12" :stroke-width="2.4" aria-hidden="true" />
        已满足
      </span>
    </span>
  </div>
</template>

<style scoped>
.noble-card {
  position: relative;
  display: flex;
  width: 100%;
  aspect-ratio: 2.04;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  padding: 3.2% 3.6%;
  border: 1px solid rgba(126, 93, 46, 0.55);
  border-radius: 11px;
  color: #342e22;
  font-family: "Manrope Variable", "Manrope", "PingFang SC", sans-serif;
  background:
    radial-gradient(circle at 10% 0%, rgba(255, 255, 255, 0.85), transparent 42%),
    radial-gradient(circle at 95% 100%, rgba(142, 102, 47, 0.15), transparent 46%),
    linear-gradient(145deg, #f7efdf 0%, #e9dabb 58%, #d8c096 100%);
  box-shadow:
    0 9px 22px rgba(0, 0, 0, 0.27),
    inset 0 1px 0 rgba(255, 255, 255, 0.72);
  container-type: inline-size;
  transition:
    transform 220ms ease,
    box-shadow 220ms ease;
}

.noble-card::after {
  position: absolute;
  inset: 0;
  content: "";
  background-image:
    radial-gradient(rgba(79, 59, 30, 0.1) 0.55px, transparent 0.55px),
    radial-gradient(rgba(255, 255, 255, 0.18) 0.55px, transparent 0.55px);
  background-position:
    0 0,
    4px 4px;
  background-size: 8px 8px;
  mix-blend-mode: multiply;
  opacity: 0.38;
  pointer-events: none;
}

.noble-card:hover {
  box-shadow:
    0 13px 27px rgba(0, 0, 0, 0.32),
    0 0 0 1px rgba(224, 185, 118, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.72);
  transform: translateY(-2px);
}

.noble-card.is-met {
  border-color: rgba(55, 144, 103, 0.85);
  box-shadow:
    0 13px 27px rgba(0, 0, 0, 0.3),
    0 0 0 2px rgba(80, 179, 134, 0.28),
    0 0 26px rgba(75, 172, 127, 0.15),
    inset 0 1px 0 rgba(255, 255, 255, 0.72);
}

.noble-card__frame {
  position: absolute;
  inset: 2.7cqw;
  border: 1px solid rgba(111, 81, 40, 0.22);
  border-radius: 4cqw;
  pointer-events: none;
}

.noble-card__frame::before,
.noble-card__frame::after {
  position: absolute;
  top: 50%;
  width: 3.5cqw;
  height: 3.5cqw;
  border: 1px solid rgba(111, 81, 40, 0.3);
  content: "";
  transform: translateY(-50%) rotate(45deg);
}

.noble-card__frame::before {
  left: -1.9cqw;
  background: #e9d9b9;
}

.noble-card__frame::after {
  right: -1.9cqw;
  background: #dcc8a2;
}

.noble-card__header {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3cqw;
}

.noble-card__patron {
  display: flex;
  align-items: center;
  gap: 2cqw;
  color: #6c4c22;
  font-size: 4.1cqw;
}

.noble-card__patron-copy {
  display: flex;
  flex-direction: column;
  gap: 0.2cqw;
  line-height: 1;
}

.noble-card__patron-copy b {
  color: #3e3322;
  font-family: "Songti SC", "STSong", Georgia, serif;
  font-size: 1.25em;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.noble-card__patron-copy small {
  color: rgba(98, 71, 35, 0.7);
  font-size: 0.52em;
  font-weight: 700;
  letter-spacing: 0.22em;
}

.noble-card__points {
  display: flex;
  align-items: baseline;
  gap: 0.6cqw;
  color: #7d5727;
  font-family: "Cormorant Garamond", Georgia, serif;
  line-height: 0.8;
}

.noble-card__points b {
  font-size: 9.6cqw;
  font-weight: 700;
  letter-spacing: -0.04em;
}

.noble-card__points small {
  color: rgba(101, 72, 34, 0.72);
  font-family: "Manrope Variable", "PingFang SC", sans-serif;
  font-size: 3.25cqw;
  font-weight: 700;
}

.noble-card__requirements {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 1.6cqw;
  min-width: 0;
}

.noble-card__requirement {
  display: inline-flex;
  align-items: center;
  gap: 0.6cqw;
  padding: 0.7cqw 1.6cqw 0.7cqw 1.1cqw;
  border: 1px solid rgba(85, 62, 31, 0.17);
  border-radius: 99px;
  color: #3c3326;
  font-size: 6.1cqw;
  font-weight: 700;
  line-height: 1;
  background: rgba(78, 56, 28, 0.07);
}

.noble-card__met {
  display: inline-flex;
  align-items: center;
  gap: 0.7cqw;
  margin-left: auto;
  padding: 1cqw 1.9cqw;
  border-radius: 99px;
  color: #174c38;
  font-size: 4.4cqw;
  font-weight: 750;
  line-height: 1;
  white-space: nowrap;
  background: rgba(56, 141, 104, 0.16);
}

@media (prefers-reduced-motion: reduce) {
  .noble-card {
    transition: none;
  }
}
</style>
