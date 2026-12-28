<script setup lang="ts">
import { computed } from 'vue';
import { Bot, Crown, WifiOff } from 'lucide-vue-next';
import type { PlayerView } from '@shared/types';
import GemIcon from './GemIcon.vue';
import { GEM_ORDER, seatAccent } from '@/lib/ui';

const props = defineProps<{
  player: PlayerView;
  active: boolean;
  self: boolean;
}>();

const emit = defineEmits<{ inspect: [player: PlayerView] }>();
const initial = computed(() => Array.from(props.player.name)[0] ?? '宾');
const accent = computed(() => seatAccent(props.player.seat));
const tokenCount = computed(() =>
  Object.values(props.player.tokens).reduce((sum, count) => sum + count, 0),
);
</script>

<template>
  <button
    type="button"
    class="player-card"
    :class="{ 'is-active': active, 'is-self': self, 'is-offline': !player.connected }"
    :style="{ '--seat-accent': accent }"
    :aria-label="`查看 ${player.name} 的牌桌，${player.score} 分${active ? '，正在行动' : ''}`"
    @click="emit('inspect', player)"
  >
    <span class="player-card__accent" aria-hidden="true"></span>
    <span class="player-card__avatar" aria-hidden="true">
      <span>{{ initial }}</span>
    </span>
    <span class="player-card__body">
      <span class="player-card__name-row">
        <span class="player-card__name">{{ player.name }}</span>
        <span v-if="self" class="player-card__self-tag">你</span>
        <Crown
          v-if="player.isHost"
          class="player-card__host"
          :size="12"
          :stroke-width="1.7"
          aria-label="房主"
        />
        <Bot v-if="player.isBot" :size="13" :stroke-width="1.8" aria-label="电脑对手" />
        <WifiOff
          v-if="!player.connected"
          class="player-card__offline-icon"
          :size="12"
          aria-label="暂时离线"
        />
      </span>
      <span class="player-card__bonuses" aria-label="永久宝石加成">
        <span
          v-for="color in GEM_ORDER"
          :key="color"
          class="player-card__bonus"
          :class="{ 'is-zero': player.bonuses[color] === 0 }"
        >
          <GemIcon :color="color" size="13" :muted="player.bonuses[color] === 0" />
          <b>{{ player.bonuses[color] }}</b>
        </span>
      </span>
      <span class="player-card__meta">
        <span>手牌 {{ tokenCount }}</span>
        <i></i>
        <span>留牌 {{ player.reservedCount }}</span>
        <i></i>
        <span v-if="player.isBot">电脑</span>
        <span v-else-if="!player.connected" class="player-card__offline-text">离线</span>
        <span v-else>{{ active ? '行动中' : '在场' }}</span>
      </span>
    </span>
    <span class="player-card__score">
      <b>{{ player.score }}</b>
      <small>分</small>
    </span>
    <span v-if="active" class="player-card__turn-dot" aria-hidden="true"></span>
  </button>
</template>

<style scoped>
.player-card {
  --seat-accent: #e2b46a;
  position: relative;
  display: flex;
  width: 100%;
  min-height: 88px;
  align-items: center;
  gap: 10px;
  overflow: hidden;
  padding: 11px 12px 10px 14px;
  border: 1px solid rgba(233, 215, 184, 0.09);
  border-radius: 14px;
  color: #f2eadc;
  font: inherit;
  text-align: left;
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.045), transparent 58%),
    rgba(7, 21, 16, 0.58);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.045),
    0 8px 18px rgba(0, 0, 0, 0.14);
  cursor: pointer;
  transition:
    border-color 180ms ease,
    background 180ms ease,
    transform 180ms ease;
  backdrop-filter: blur(12px);
  appearance: none;
  -webkit-tap-highlight-color: transparent;
}

.player-card:hover {
  border-color: rgba(228, 192, 132, 0.28);
  background:
    linear-gradient(135deg, rgba(255, 255, 255, 0.065), transparent 58%),
    rgba(9, 27, 20, 0.72);
  transform: translateX(2px);
}

.player-card:focus-visible {
  outline: 2px solid #f0d29a;
  outline-offset: 2px;
}

.player-card.is-active {
  border-color: color-mix(in srgb, var(--seat-accent) 60%, #f3dfb9 15%);
  background:
    radial-gradient(110% 150% at 0% 0%, color-mix(in srgb, var(--seat-accent) 16%, transparent), transparent 60%),
    linear-gradient(135deg, rgba(255, 255, 255, 0.075), transparent 62%),
    rgba(12, 33, 25, 0.82);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.08),
    0 10px 24px rgba(0, 0, 0, 0.22),
    0 0 0 1px color-mix(in srgb, var(--seat-accent) 16%, transparent);
}

.player-card.is-offline {
  opacity: 0.78;
}

.player-card__accent {
  position: absolute;
  top: 18%;
  bottom: 18%;
  left: 0;
  width: 2px;
  border-radius: 0 2px 2px 0;
  background: var(--seat-accent);
  opacity: 0.45;
}

.player-card.is-active .player-card__accent {
  opacity: 1;
  box-shadow: 0 0 12px var(--seat-accent);
}

.player-card__avatar {
  position: relative;
  display: grid;
  width: 39px;
  height: 39px;
  flex: none;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--seat-accent) 58%, #fff 10%);
  border-radius: 50%;
  color: #1a201a;
  font-family: "Songti SC", "STSong", Georgia, serif;
  font-size: 16px;
  font-weight: 700;
  background:
    radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.9), transparent 32%),
    linear-gradient(145deg, color-mix(in srgb, var(--seat-accent) 82%, #fff 18%), color-mix(in srgb, var(--seat-accent) 55%, #08120d 45%));
  box-shadow:
    inset 0 0 0 3px rgba(5, 18, 13, 0.18),
    0 6px 14px rgba(0, 0, 0, 0.26);
}

.player-card__body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 5px;
}

.player-card__name-row {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 4px;
  color: rgba(237, 221, 194, 0.72);
}

.player-card__name {
  overflow: hidden;
  margin-right: 1px;
  color: #f7f0e3;
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.015em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.player-card__self-tag {
  flex: none;
  padding: 2px 5px;
  border: 1px solid rgba(227, 188, 123, 0.3);
  border-radius: 99px;
  color: #efd5aa;
  font-size: 8px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.08em;
  background: rgba(227, 188, 123, 0.1);
}

.player-card__host {
  flex: none;
  color: #e7c68d;
}

.player-card__offline-icon,
.player-card__offline-text {
  color: #ef9cab;
}

.player-card__bonuses {
  display: flex;
  align-items: center;
  gap: 7px;
}

.player-card__bonus {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: #e9d9bd;
  font-size: 9px;
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  line-height: 1;
}

.player-card__bonus.is-zero {
  color: rgba(234, 221, 199, 0.28);
}

.player-card__bonus b {
  font-weight: 700;
}

.player-card__meta {
  display: flex;
  align-items: center;
  gap: 5px;
  color: rgba(232, 218, 192, 0.45);
  font-size: 9px;
  font-weight: 550;
  letter-spacing: 0.03em;
  white-space: nowrap;
}

.player-card__meta i {
  width: 2px;
  height: 2px;
  border-radius: 50%;
  background: rgba(232, 218, 192, 0.26);
}

.player-card__score {
  display: flex;
  flex: none;
  align-items: baseline;
  gap: 2px;
  color: #f2dbae;
  font-family: "Cormorant Garamond", Georgia, serif;
  line-height: 0.85;
}

.player-card__score b {
  font-size: 29px;
  font-weight: 600;
  letter-spacing: -0.04em;
}

.player-card__score small {
  color: rgba(235, 212, 174, 0.55);
  font-family: "Manrope Variable", "PingFang SC", sans-serif;
  font-size: 8px;
  font-weight: 600;
}

.player-card__turn-dot {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #f2d7a3;
  box-shadow: 0 0 0 3px rgba(240, 211, 162, 0.13);
  animation: turn-pulse 2s ease-in-out infinite;
}

@keyframes turn-pulse {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .player-card {
    transition: none;
  }
  .player-card__turn-dot {
    animation: none;
  }
}
</style>
