<script setup lang="ts">
import { computed, reactive, watch } from 'vue';
import { ArrowRight, Minus, Plus, RotateCcw } from 'lucide-vue-next';
import type { PlayerView, TokenColor } from '@shared/types';
import GemIcon from './GemIcon.vue';
import ModalShell from './ModalShell.vue';
import { GEM_LABELS, MAX_TOKENS, totalTokens } from '@shared/engine';
import { TOKEN_ORDER } from '@/lib/ui';

const props = defineProps<{
  open: boolean;
  player: PlayerView | null;
  count: number;
}>();
const emit = defineEmits<{ confirm: [tokens: Partial<Record<TokenColor, number>>] }>();

const selected = reactive<Partial<Record<TokenColor, number>>>({});

function reset(): void {
  for (const color of TOKEN_ORDER) selected[color] = 0;
}

watch(
  () => [props.open, props.count],
  () => reset(),
  { immediate: true },
);

const available = computed(() =>
  TOKEN_ORDER.filter((color) => (props.player?.tokens[color] ?? 0) > 0),
);
const selectedTotal = computed(() =>
  TOKEN_ORDER.reduce((sum, color) => sum + (selected[color] ?? 0), 0),
);
const canConfirm = computed(() => selectedTotal.value === props.count && props.count > 0);
const handTotal = computed(() => (props.player ? totalTokens(props.player) : 0));

function maximumFor(color: TokenColor): number {
  return Math.min(
    props.player?.tokens[color] ?? 0,
    (selected[color] ?? 0) + (props.count - selectedTotal.value),
  );
}

function adjust(color: TokenColor, delta: number): void {
  const next = Math.max(0, Math.min(maximumFor(color), (selected[color] ?? 0) + delta));
  selected[color] = next;
}

function confirm(): void {
  if (!canConfirm.value) return;
  const tokens: Partial<Record<TokenColor, number>> = {};
  for (const color of TOKEN_ORDER) {
    const count = selected[color] ?? 0;
    if (count > 0) tokens[color] = count;
  }
  emit('confirm', tokens);
}
</script>

<template>
  <ModalShell
    :open="open"
    eyebrow="Return to the Bank"
    title="手里，拿不下这么多宝石"
    size="md"
    variant="sheet"
    :closable="false"
  >
    <div v-if="player" class="discard">
      <p class="discard__lead">
        <b>{{ player.name }}</b>，你的宝石超过了 {{ MAX_TOKENS }} 枚的手牌上限。请把多出的
        <strong>{{ count }}</strong> 枚放回银行，才能结束这次行动。
      </p>

      <div class="discard__meter" aria-label="手牌计数">
        <div class="discard__meter-block">
          <span>现在持有</span>
          <b>{{ handTotal }}</b>
          <small>枚</small>
        </div>
        <div class="discard__meter-divider">
          <ArrowRight :size="17" :stroke-width="1.5" aria-hidden="true" />
        </div>
        <div class="discard__meter-block discard__meter-block--goal">
          <span>需要归还</span>
          <b>{{ count }}</b>
          <small>枚</small>
        </div>
        <div class="discard__meter-divider">
          <ArrowRight :size="17" :stroke-width="1.5" aria-hidden="true" />
        </div>
        <div class="discard__meter-block">
          <span>留在手中</span>
          <b>{{ MAX_TOKENS }}</b>
          <small>枚</small>
        </div>
      </div>

      <div class="discard__rows">
        <div v-for="color in available" :key="color" class="discard__row" :class="{ 'is-selected': (selected[color] ?? 0) > 0 }">
          <span class="discard__gem">
            <GemIcon :color="color" size="27" />
            <span>
              <b>{{ GEM_LABELS[color] }}</b>
              <small>持有 {{ player.tokens[color] }} 枚</small>
            </span>
          </span>
          <span class="discard__stepper">
            <button
              type="button"
              class="discard__step"
              :disabled="(selected[color] ?? 0) <= 0"
              :aria-label="`少归还一枚${GEM_LABELS[color]}`"
              @click="adjust(color, -1)"
            >
              <Minus :size="15" :stroke-width="1.8" aria-hidden="true" />
            </button>
            <b class="discard__number">{{ selected[color] ?? 0 }}</b>
            <button
              type="button"
              class="discard__step"
              :disabled="selectedTotal >= count || (selected[color] ?? 0) >= player.tokens[color]"
              :aria-label="`多归还一枚${GEM_LABELS[color]}`"
              @click="adjust(color, 1)"
            >
              <Plus :size="15" :stroke-width="1.8" aria-hidden="true" />
            </button>
          </span>
        </div>
      </div>

      <div class="discard__status" :class="{ 'is-ready': canConfirm }">
        <RotateCcw :size="14" :stroke-width="1.6" aria-hidden="true" />
        <span v-if="canConfirm">已选好要归还的 {{ count }} 枚宝石。</span>
        <span v-else>还需选择 {{ count - selectedTotal }} 枚放回银行。</span>
        <small>若超时未选，系统会自动替你归还。</small>
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn btn--primary" :disabled="!canConfirm" @click="confirm">
        确认归还 {{ selectedTotal || '' }} 枚
        <ArrowRight :size="16" :stroke-width="1.7" aria-hidden="true" />
      </button>
    </template>
  </ModalShell>
</template>

<style scoped>
.discard {
  display: flex;
  flex-direction: column;
  gap: 17px;
}

.discard__lead {
  color: rgba(235, 220, 195, 0.72);
  font-size: 12px;
  line-height: 1.8;
}

.discard__lead b {
  color: #f0ddbf;
  font-weight: 600;
}

.discard__lead strong {
  color: var(--gold-bright);
  font-weight: 650;
}

.discard__meter {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 11px;
  padding: 13px 10px;
  border: 1px solid rgba(229, 200, 150, 0.11);
  border-radius: 15px;
  background:
    radial-gradient(100% 160% at 50% 0%, rgba(59, 131, 101, 0.16), transparent 60%),
    rgba(3, 13, 9, 0.34);
}

.discard__meter-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-width: 66px;
}

.discard__meter-block span {
  color: rgba(233, 213, 181, 0.4);
  font-size: 8px;
  letter-spacing: 0.08em;
}

.discard__meter-block b {
  color: #f0e0c7;
  font-family: var(--font-serif);
  font-size: 30px;
  font-weight: 600;
  line-height: 0.9;
}

.discard__meter-block small {
  color: rgba(233, 213, 181, 0.35);
  font-size: 8px;
}

.discard__meter-block--goal b {
  color: #f0cb91;
}

.discard__meter-divider {
  color: rgba(224, 188, 126, 0.27);
}

.discard__rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 300px;
  overflow-y: auto;
}

.discard__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 8px 11px;
  border: 1px solid transparent;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.027);
  transition:
    border-color 160ms ease,
    background 160ms ease;
}

.discard__row.is-selected {
  border-color: rgba(226, 190, 129, 0.2);
  background: rgba(214, 173, 105, 0.06);
}

.discard__gem {
  display: inline-flex;
  align-items: center;
  gap: 9px;
}

.discard__gem > span {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.discard__gem b {
  color: #f0e3cf;
  font-size: 12px;
  font-weight: 600;
}

.discard__gem small {
  color: rgba(233, 215, 183, 0.38);
  font-size: 9px;
}

.discard__stepper {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.discard__step {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  padding: 0;
  border: 1px solid rgba(230, 203, 154, 0.18);
  border-radius: 50%;
  color: #ead8bc;
  background: rgba(255, 255, 255, 0.035);
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background 160ms ease,
    opacity 160ms ease;
}

.discard__step:hover:not(:disabled) {
  border-color: rgba(230, 192, 126, 0.5);
  background: rgba(230, 192, 126, 0.11);
}

.discard__step:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

.discard__number {
  min-width: 19px;
  color: #f0d7ae;
  font-family: var(--font-serif);
  font-size: 24px;
  font-weight: 600;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.discard__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 9px;
  padding: 10px 11px;
  border: 1px solid rgba(231, 178, 101, 0.13);
  border-radius: 11px;
  color: rgba(236, 205, 159, 0.75);
  font-size: 10.5px;
  line-height: 1.5;
  background: rgba(144, 92, 39, 0.08);
}

.discard__status.is-ready {
  border-color: rgba(112, 183, 148, 0.2);
  color: #a7d5bd;
  background: rgba(52, 120, 93, 0.1);
}

.discard__status small {
  margin-left: auto;
  color: rgba(231, 213, 183, 0.32);
  font-size: 9px;
}

@media (max-width: 560px) {
  .discard__meter {
    gap: 6px;
    padding: 11px 5px;
  }

  .discard__meter-block {
    min-width: 51px;
  }

  .discard__meter-block b {
    font-size: 26px;
  }

  .discard__status small {
    flex-basis: 100%;
    margin-left: 0;
  }
}
</style>
