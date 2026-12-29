<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { connection } from '@/lib/gameSession';

const props = defineProps<{
  deadline: number | null;
  active: boolean;
  turnName: string;
  pending?: 'discard' | 'noble' | null;
}>();

const now = ref(Date.now());
let timer: number | null = null;

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = Date.now();
  }, 200);
});
onBeforeUnmount(() => {
  if (timer !== null) window.clearInterval(timer);
});

const remainingMs = computed(() => {
  if (props.deadline === null) return 0;
  return Math.max(0, props.deadline - (now.value + connection.serverOffset));
});
const seconds = computed(() => Math.ceil(remainingMs.value / 1000));
const totalSeconds = computed(() => Math.max(1, props.pending ? 30 : 60));
const fraction = computed(() => {
  const max = (props.pending ? 30 : 60) * 1000;
  return Math.min(1, Math.max(0, remainingMs.value / max));
});
const radius = 23;
const circumference = 2 * Math.PI * radius;
const dashOffset = computed(() => circumference * (1 - fraction.value));
const urgent = computed(() => remainingMs.value > 0 && seconds.value <= 10);
const label = computed(() => {
  if (props.pending === 'discard') return '请归还多余的宝石';
  if (props.pending === 'noble') return '请选择一位贵族';
  return props.active ? '轮到你了' : `等待 ${props.turnName}`;
});
</script>

<template>
  <div
    class="timer-ring"
    :class="{ 'is-active': active, 'is-urgent': urgent, 'is-pending': pending }"
    role="timer"
    :aria-label="`${label}，剩余 ${seconds} 秒`"
  >
    <div class="timer-ring__dial">
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" :r="radius" class="timer-ring__track" />
        <circle
          cx="28"
          cy="28"
          :r="radius"
          class="timer-ring__progress"
          :style="{
            strokeDasharray: circumference,
            strokeDashoffset: dashOffset,
          }"
        />
      </svg>
      <span class="timer-ring__seconds">{{ seconds }}</span>
    </div>
    <img class="timer-ring__hourglass" src="/art/ui/hourglass.webp" alt="" draggable="false" />
    <div class="timer-ring__copy">
      <span class="timer-ring__eyebrow">{{ pending ? 'DECISION' : active ? 'YOUR TURN' : 'TABLE CLOCK' }}</span>
      <strong class="timer-ring__label">{{ label }}</strong>
    </div>
  </div>
</template>

<style scoped>
.timer-ring {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: rgba(239, 224, 198, 0.78);
  white-space: nowrap;
}

.timer-ring__dial {
  position: relative;
  width: 46px;
  height: 46px;
  flex: none;
}

.timer-ring__dial svg {
  width: 100%;
  height: 100%;
  overflow: visible;
  transform: rotate(-90deg);
}

.timer-ring__track,
.timer-ring__progress {
  fill: none;
  stroke-width: 2.2;
}

.timer-ring__track {
  stroke: rgba(229, 207, 168, 0.14);
}

.timer-ring__progress {
  stroke: #dbb57d;
  stroke-linecap: round;
  transition:
    stroke-dashoffset 250ms linear,
    stroke 200ms ease;
}

.timer-ring__seconds {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: #f5e8d0;
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 22px;
  font-weight: 600;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.timer-ring__copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  line-height: 1;
}

.timer-ring__hourglass {
  width: 24px;
  height: 24px;
  flex: none;
  object-fit: contain;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.34));
}

.timer-ring__eyebrow {
  color: rgba(231, 201, 153, 0.52);
  font-family: "Manrope Variable", "Manrope", sans-serif;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.2em;
}

.timer-ring__label {
  max-width: 150px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-overflow: ellipsis;
}

@media (max-width: 560px) {
  .timer-ring__hourglass {
    display: none;
  }
}

.timer-ring.is-active .timer-ring__progress {
  stroke: #f1ce93;
}

.timer-ring.is-urgent .timer-ring__progress {
  stroke: #ee7888;
}

.timer-ring.is-urgent .timer-ring__seconds {
  color: #ff9eaa;
}

.timer-ring.is-pending .timer-ring__progress {
  stroke: #e8b06d;
}

@media (max-width: 1050px) {
  .timer-ring__copy {
    display: none;
  }
}
</style>
