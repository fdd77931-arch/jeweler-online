<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Crown, Lock, ShieldCheck, Sparkles } from 'lucide-vue-next';
import type { Card, PlayerView } from '@shared/types';
import { calculatePayment, cardCost, MAX_RESERVED } from '@shared/engine';
import GameCard from './GameCard.vue';
import GemIcon from './GemIcon.vue';
import ModalShell from './ModalShell.vue';
import { GEM_LABELS } from '@shared/engine';
import { GEM_META, GEM_ORDER, ROMAN } from '@/lib/ui';
import { cardArtwork } from '@/lib/art';

const props = defineProps<{
  open: boolean;
  mode: 'card' | 'deck';
  card: Card | null;
  source: 'market' | 'reserved' | 'deck';
  tier: 1 | 2 | 3 | null;
  player: PlayerView | null;
  bankGold: number;
  blockedReason: string;
}>();

const emit = defineEmits<{
  close: [];
  buy: [card: Card, source: 'market' | 'reserved'];
  reserve: [card: Card];
  reserveBlind: [tier: 1 | 2 | 3];
}>();

const confirmingReserve = ref(false);
const hasCard = computed(() => !!props.card);
const artwork = computed(() => (props.card ? cardArtwork(props.card.bonus, props.card.tier) : null));
const title = computed(() => {
  if (props.mode === 'deck') return '秘密预留一张牌';
  if (!props.card) return '';
  return `${GEM_META[props.card.bonus].label}发展卡`;
});
const eyebrow = computed(() => {
  if (props.mode === 'deck') return `Tier ${ROMAN[props.tier ?? 1]} · Blind Reserve`;
  if (props.source === 'reserved') return 'Your Reserved Card';
  return 'At the Market';
});

const payment = computed(() => {
  if (!props.card || !props.player) return null;
  return calculatePayment(props.player, props.card);
});
const affordable = computed(() => !!payment.value?.affordable);
const costRows = computed(() => {
  const card = props.card;
  const player = props.player;
  if (!card || !player) return [];
  return GEM_ORDER.filter((color) => (card.cost[color] ?? 0) > 0).map((color) => {
    const required = card.cost[color] ?? 0;
    const discount = Math.min(required, player.bonuses[color]);
    const need = required - discount;
    const fromTokens = Math.min(need, player.tokens[color]);
    const fromGold = need - fromTokens;
    return {
      color,
      label: GEM_LABELS[color],
      required,
      discount,
      need,
      fromTokens,
      fromGold,
    };
  });
});
const tokenPayment = computed(() =>
  costRows.value.map((row) => ({ ...row })).filter((row) => row.fromTokens > 0),
);
const goldUsed = computed(() => payment.value?.goldUsed ?? 0);
const discountCount = computed(() =>
  costRows.value.reduce((sum, row) => sum + row.discount, 0),
);
const reserveFull = computed(() => (props.player?.reservedCount ?? 0) >= MAX_RESERVED);
const reserveDisabled = computed(
  () => !!props.blockedReason || reserveFull.value || !props.card || props.source !== 'market',
);
const buyDisabled = computed(
  () => !!props.blockedReason || !affordable.value || !props.card,
);
const goldAvailable = computed(() => props.bankGold > 0);
const deckDisabled = computed(
  () =>
    !!props.blockedReason ||
    (props.player?.reservedCount ?? 0) >= MAX_RESERVED ||
    !props.tier,
);

watch(
  () => [props.open, props.card?.id, props.tier],
  () => {
    confirmingReserve.value = false;
  },
);

function doBuy(): void {
  if (!props.card || buyDisabled.value) return;
  if (props.source === 'market' || props.source === 'reserved') {
    emit('buy', props.card, props.source);
  }
}

function doReserve(): void {
  if (!props.card || reserveDisabled.value) return;
  emit('reserve', props.card);
}

function doReserveBlind(): void {
  if (!props.tier || deckDisabled.value) return;
  if (!confirmingReserve.value) {
    confirmingReserve.value = true;
    return;
  }
  emit('reserveBlind', props.tier);
}

function close(): void {
  emit('close');
}
</script>

<template>
  <ModalShell
    :open="open"
    :title="title"
    :eyebrow="eyebrow"
    size="lg"
    variant="sheet"
    panel-class="action-panel"
    @close="close"
  >
    <template v-if="mode === 'card' && card">
      <div class="card-action">
        <div class="card-action__preview">
          <div class="card-action__card">
            <GameCard :card="card" :interactive="false" />
          </div>
          <div class="card-action__preview-meta">
            <span>TIER {{ ROMAN[card.tier] }}</span>
            <i></i>
            <span>{{ card.points }} 分</span>
            <i></i>
            <span>原始费用 {{ cardCost(card) }}</span>
          </div>
          <span v-if="source === 'reserved'" class="card-action__owner">
            <Lock :size="12" :stroke-width="1.7" aria-hidden="true" />
            只有你能看到这张留牌
          </span>
          <p v-if="artwork" class="card-action__credit">
            <span>{{ artwork.title }}</span>
            {{ artwork.artist }}<template v-if="artwork.date">，{{ artwork.date }}</template> · {{ artwork.sourceLabel }}
          </p>
        </div>

        <div class="card-action__details">
          <div class="card-action__headline">
            <span class="card-action__emoji">
              <GemIcon :color="card.bonus" size="27" />
            </span>
            <div>
              <h3>{{ GEM_META[card.bonus].label }}发展卡</h3>
              <p>
                购得后获得 <b>1 枚{{ GEM_META[card.bonus].label }}永久奖励</b>
                <template v-if="card.points > 0">与 <b>{{ card.points }} 分</b></template>。
              </p>
            </div>
          </div>

          <div class="pay-ledger">
            <div class="pay-ledger__title">
              <span>支付方案</span>
              <span v-if="player" class="pay-ledger__player">以 <b>{{ player.name }}</b> 的牌桌计算</span>
            </div>
            <div v-if="costRows.length === 0" class="pay-ledger__free">
              <Sparkles :size="14" :stroke-width="1.6" aria-hidden="true" />
              这张卡牌不需要支付任何宝石。
            </div>
            <div v-else class="pay-ledger__rows">
              <div v-for="row in costRows" :key="row.color" class="pay-ledger__row">
                <span class="pay-ledger__gem">
                  <GemIcon :color="row.color" size="19" />
                  <span>{{ row.label }}</span>
                </span>
                <span class="pay-ledger__math">
                  <span class="pay-ledger__cost">{{ row.required }}</span>
                  <span v-if="row.discount > 0" class="pay-ledger__discount">−{{ row.discount }} 奖励</span>
                  <span class="pay-ledger__arrow">→</span>
                  <span v-if="row.fromTokens > 0" class="pay-ledger__pay">
                    {{ row.fromTokens }} 枚
                  </span>
                  <span v-if="row.fromGold > 0" class="pay-ledger__gold">
                    {{ row.fromGold }} 黄金
                  </span>
                  <span v-if="row.need === 0" class="pay-ledger__done">已覆盖</span>
                </span>
              </div>
            </div>
            <div v-if="player" class="pay-ledger__summary">
              <span v-if="discountCount > 0"><ShieldCheck :size="12" :stroke-width="1.7" aria-hidden="true" /> 奖励抵扣 {{ discountCount }} 枚</span>
              <span v-if="goldUsed > 0" class="pay-ledger__summary-gold">
                <GemIcon color="gold" size="13" /> 黄金补足 {{ goldUsed }} 枚
              </span>
              <span v-if="costRows.length > 0 && discountCount === 0 && goldUsed === 0">
                全部以彩色宝石支付
              </span>
              <span v-if="player.tokens.gold > 0" class="pay-ledger__held">
                持有黄金 {{ player.tokens.gold }}
              </span>
            </div>
            <p v-if="!affordable" class="pay-ledger__short">
              还缺少 {{ payment?.shortfall }} 枚宝石。先拿取或预留一些宝石，再回来将它收入囊中。
            </p>
          </div>

          <div v-if="blockedReason" class="card-action__notice">
            <Lock :size="13" :stroke-width="1.7" aria-hidden="true" />
            {{ blockedReason }}
          </div>
          <div v-else-if="source === 'market' && reserveFull" class="card-action__notice">
            <Lock :size="13" :stroke-width="1.7" aria-hidden="true" />
            你的留牌位已满（3 / 3）。购买一张留牌后，才能再次预留。
          </div>
        </div>
      </div>
    </template>

    <template v-else-if="mode === 'deck' && tier">
      <div class="deck-action">
        <div class="deck-action__visual" :class="`deck-action__visual--${tier}`" aria-hidden="true">
          <div class="deck-fan deck-fan--back1"><span>MAISON</span></div>
          <div class="deck-fan deck-fan--back2"><span>JADE</span></div>
          <div class="deck-fan deck-fan--front">
            <span class="deck-fan__roman">{{ ROMAN[tier] }}</span>
            <span class="deck-fan__brand">MAISON JADE</span>
            <span class="deck-fan__caption">TIER {{ ROMAN[tier] }} · ATELIER</span>
          </div>
        </div>
        <div class="deck-action__copy">
          <span class="eyebrow eyebrow--plain">{{ ROMAN[tier] === 'I' ? '初阶' : ROMAN[tier] === 'II' ? '名家' : '传奇' }}牌堆的秘密</span>
          <h3>盲选一张，留给自己。</h3>
          <p>
            从 {{ tier }} 级牌堆顶取走一张牌，正面朝下放入你的留牌区。在你购买它之前，对手只能看到你的留牌数量，永远看不到牌面。
          </p>
          <div class="deck-action__facts">
            <div>
              <GemIcon color="gold" size="23" />
              <span>
                <b>{{ goldAvailable ? '可领取 1 枚黄金' : '黄金已被领完' }}</b>
                <small>黄金会随这次预留一并进入你的手牌</small>
              </span>
            </div>
            <div>
              <Lock :size="20" :stroke-width="1.4" aria-hidden="true" />
              <span>
                <b>留牌位 {{ player?.reservedCount ?? 0 }} / 3</b>
                <small>最多同时保留三张卡牌</small>
              </span>
            </div>
          </div>
          <p v-if="blockedReason" class="deck-action__notice">{{ blockedReason }}</p>
          <p v-else-if="reserveFull" class="deck-action__notice">你的留牌位已满（3 / 3）。</p>
          <p v-if="confirmingReserve" class="deck-action__confirm">
            再按一次，确认从 {{ tier }} 级牌堆秘密预留。
          </p>
        </div>
      </div>
    </template>

    <template #footer>
      <template v-if="mode === 'card'">
        <div class="card-action__footer">
          <button type="button" class="btn btn--quiet" @click="close">再想想</button>
          <button
            v-if="source === 'market'"
            type="button"
            class="btn btn--ghost"
            :disabled="reserveDisabled"
            @click="doReserve"
          >
            <Lock :size="14" :stroke-width="1.7" aria-hidden="true" />
            预留卡牌
          </button>
          <button type="button" class="btn btn--primary" :disabled="buyDisabled" @click="doBuy">
            <Crown :size="15" :stroke-width="1.7" aria-hidden="true" />
            {{ affordable ? `购买卡牌${card?.points ? ` · +${card.points} 分` : ''}` : '宝石不足' }}
          </button>
        </div>
      </template>
      <template v-else>
        <button type="button" class="btn btn--quiet" @click="close">返回牌桌</button>
        <button type="button" class="btn btn--primary" :disabled="deckDisabled" @click="doReserveBlind">
          <Lock :size="14" :stroke-width="1.7" aria-hidden="true" />
          {{ confirmingReserve ? '确认秘密预留' : '秘密预留' }}
        </button>
      </template>
    </template>
  </ModalShell>
</template>

<style scoped>
.card-action {
  display: grid;
  grid-template-columns: minmax(200px, 0.72fr) minmax(0, 1.28fr);
  gap: 28px;
  align-items: start;
}

.card-action__preview {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
}

.card-action__card {
  width: min(100%, 278px);
  margin: 0 auto;
  filter: drop-shadow(0 22px 32px rgba(0, 0, 0, 0.25));
}

.card-action__preview-meta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: rgba(233, 213, 182, 0.5);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.11em;
  text-transform: uppercase;
}

.card-action__preview-meta i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(229, 192, 133, 0.44);
}

.card-action__owner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  color: rgba(232, 214, 181, 0.46);
  font-size: 11.5px;
}

.card-action__credit {
  margin: 0 auto;
  color: rgba(230, 212, 180, 0.36);
  font-size: 10.5px;
  line-height: 1.65;
  text-align: center;
}

.card-action__credit span {
  display: block;
  overflow: hidden;
  color: rgba(235, 218, 189, 0.58);
  font-family: var(--font-serif);
  font-size: 12px;
  font-style: italic;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 560px) {
  .card-action__footer {
    display: grid;
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .card-action__footer .btn {
    width: 100%;
    min-width: 0;
    padding: 0 10px;
  }

  .card-action__footer .btn--primary {
    grid-column: 1 / -1;
  }
}

.card-action__details {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 17px;
}

.card-action__headline {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}

.card-action__emoji {
  display: grid;
  width: 42px;
  height: 42px;
  flex: none;
  place-items: center;
  border: 1px solid rgba(232, 200, 144, 0.18);
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.04);
}

.card-action__headline h3 {
  margin: 1px 0 4px;
  color: #f4ebdc;
  font-family: var(--font-cn-serif);
  font-size: 23px;
  font-weight: 600;
  line-height: 1.25;
}

.card-action__headline p {
  color: rgba(234, 218, 194, 0.56);
  font-size: 13px;
  line-height: 1.7;
}

.card-action__headline p b {
  color: #e8c693;
  font-weight: 600;
}

.pay-ledger {
  padding: 15px 15px 12px;
  border: 1px solid rgba(231, 205, 161, 0.13);
  border-radius: 15px;
  background: rgba(2, 11, 7, 0.33);
}

.pay-ledger__title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 11px;
  color: rgba(238, 221, 194, 0.78);
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: 0.07em;
}

.pay-ledger__player {
  color: rgba(233, 213, 181, 0.4);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0;
}

.pay-ledger__player b {
  color: rgba(234, 212, 176, 0.74);
  font-weight: 600;
}

.pay-ledger__rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pay-ledger__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 32px;
  padding: 5px 9px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.027);
}

.pay-ledger__gem {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: rgba(239, 226, 206, 0.8);
  font-size: 12.5px;
  font-weight: 550;
  white-space: nowrap;
}

.pay-ledger__math {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  color: rgba(236, 220, 194, 0.55);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.pay-ledger__cost {
  color: #e1d1b7;
  font-weight: 700;
}

.pay-ledger__discount {
  color: #8fd3b2;
  font-weight: 600;
}

.pay-ledger__arrow {
  color: rgba(234, 213, 179, 0.25);
}

.pay-ledger__pay {
  color: #eed9b4;
  font-weight: 650;
}

.pay-ledger__gold {
  color: #e7bd77;
  font-weight: 650;
}

.pay-ledger__done {
  color: #8fd3b2;
}

.pay-ledger__summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px 13px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(231, 205, 161, 0.09);
  color: rgba(230, 213, 184, 0.4);
  font-size: 11px;
}

.pay-ledger__summary span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.pay-ledger__summary > span:first-child {
  color: #9dd8bb;
}

.pay-ledger__summary-gold {
  color: #dfb36f !important;
}

.pay-ledger__held {
  margin-left: auto;
  color: rgba(231, 211, 176, 0.34) !important;
}

.pay-ledger__free {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  color: #a8dac1;
  font-size: 12px;
}

.pay-ledger__short {
  margin-top: 10px;
  color: #eab38e;
  font-size: 12px;
  line-height: 1.65;
}

.card-action__notice,
.deck-action__notice {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 10px 11px;
  border: 1px solid rgba(231, 182, 108, 0.16);
  border-radius: 11px;
  color: #e7c393;
  font-size: 12px;
  line-height: 1.6;
  background: rgba(147, 96, 40, 0.1);
}

.deck-action {
  display: grid;
  grid-template-columns: minmax(190px, 0.72fr) minmax(0, 1.28fr);
  align-items: center;
  gap: 28px;
}

.deck-action__visual {
  position: relative;
  width: min(100%, 190px);
  aspect-ratio: 0.72;
  margin: 0 auto;
}

.deck-fan {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  overflow: hidden;
  border: 1px solid rgba(233, 201, 144, 0.46);
  border-radius: 15px;
  color: #f1dfc0;
  font-family: "Cormorant Garamond", Georgia, serif;
  background:
    repeating-linear-gradient(45deg, transparent 0 10px, rgba(229, 193, 131, 0.06) 10px 11px),
    repeating-linear-gradient(-45deg, transparent 0 10px, rgba(229, 193, 131, 0.045) 10px 11px),
    radial-gradient(circle at 50% 40%, rgba(57, 124, 96, 0.5), transparent 55%),
    linear-gradient(145deg, #173128, #071710);
  box-shadow:
    0 18px 30px rgba(0, 0, 0, 0.35),
    inset 0 0 0 5px rgba(5, 18, 13, 0.35),
    inset 0 0 0 6px rgba(233, 201, 144, 0.16);
}

.deck-fan::after {
  position: absolute;
  inset: 15px;
  border: 1px solid rgba(230, 196, 137, 0.23);
  border-radius: 8px;
  content: "";
  pointer-events: none;
}

.deck-fan--back1 {
  transform: translate(-14px, 15px) rotate(-8deg);
  opacity: 0.36;
}

.deck-fan--back2 {
  transform: translate(13px, 10px) rotate(7deg);
  opacity: 0.5;
}

.deck-fan--front {
  z-index: 2;
}

.deck-action__visual--2 .deck-fan {
  background:
    repeating-linear-gradient(45deg, transparent 0 10px, rgba(190, 218, 238, 0.06) 10px 11px),
    repeating-linear-gradient(-45deg, transparent 0 10px, rgba(190, 218, 238, 0.045) 10px 11px),
    radial-gradient(circle at 50% 40%, rgba(55, 106, 134, 0.55), transparent 55%),
    linear-gradient(145deg, #17303f, #07151f);
}

.deck-action__visual--3 .deck-fan {
  border-color: rgba(236, 196, 130, 0.58);
  background:
    repeating-linear-gradient(45deg, transparent 0 10px, rgba(240, 204, 146, 0.06) 10px 11px),
    repeating-linear-gradient(-45deg, transparent 0 10px, rgba(240, 204, 146, 0.045) 10px 11px),
    radial-gradient(circle at 50% 40%, rgba(137, 64, 58, 0.62), transparent 55%),
    linear-gradient(145deg, #3a211f, #170b0a);
}

.deck-fan__roman {
  color: #ebd0a0;
  font-size: 70px;
  font-weight: 500;
  line-height: 0.85;
}

.deck-fan__brand {
  color: rgba(236, 207, 160, 0.7);
  font-family: "Manrope Variable", sans-serif;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.28em;
}

.deck-fan__caption {
  color: rgba(234, 209, 168, 0.38);
  font-family: "Manrope Variable", sans-serif;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.17em;
}

.deck-fan > span {
  position: relative;
  z-index: 1;
}

.deck-fan--back1 > span,
.deck-fan--back2 > span {
  font-family: "Manrope Variable", sans-serif;
  font-size: 9.5px;
  letter-spacing: 0.25em;
}

.deck-action__copy .eyebrow {
  margin-bottom: 12px;
  color: rgba(228, 195, 139, 0.7);
  font-size: 11px;
}

.deck-action__copy h3 {
  margin-bottom: 10px;
  color: #f4ebdc;
  font-family: var(--font-cn-serif);
  font-size: 25px;
  font-weight: 600;
  line-height: 1.3;
}

.deck-action__copy > p {
  color: rgba(234, 218, 194, 0.57);
  font-size: 13.5px;
  line-height: 1.85;
}

.deck-action__facts {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 18px 0 14px;
}

.deck-action__facts > div {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
  border: 1px solid rgba(231, 205, 161, 0.11);
  border-radius: 12px;
  background: rgba(2, 11, 7, 0.3);
}

.deck-action__facts > div > span {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.deck-action__facts b {
  color: #eeddc4;
  font-size: 12.5px;
  font-weight: 600;
}

.deck-action__facts small {
  color: rgba(232, 214, 181, 0.38);
  font-size: 11px;
}

.deck-action__confirm {
  margin-top: 11px;
  padding: 9px 11px;
  border: 1px solid rgba(231, 183, 109, 0.2);
  border-radius: 10px;
  color: #e9c18b !important;
  font-size: 12px !important;
  background: rgba(139, 90, 40, 0.12);
}

@media (max-width: 680px) {
  .card-action,
  .deck-action {
    grid-template-columns: 1fr;
    gap: 19px;
  }

  .card-action__card {
    width: min(72%, 220px);
  }

  .card-action__preview {
    gap: 8px;
  }

  .card-action__headline h3 {
    font-size: 21px;
  }

  .deck-action__visual {
    display: none;
  }

  .deck-action__copy h3 {
    font-size: 23px;
  }

  .pay-ledger {
    padding: 13px 12px 11px;
  }
}
</style>
