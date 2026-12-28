<script setup lang="ts">
import { computed } from 'vue';
import { Bot, Crown, Gem, Lock, ScrollText, Sparkles, Trophy, Users } from 'lucide-vue-next';
import type { PlayerView } from '@shared/types';
import GameCard from './GameCard.vue';
import GemIcon from './GemIcon.vue';
import ModalShell from './ModalShell.vue';
import NobleCard from './NobleCard.vue';
import PlayerAvatar from './PlayerAvatar.vue';
import { GEM_LABELS } from '@shared/engine';
import { GEM_META, GEM_ORDER, TOKEN_ORDER } from '@/lib/ui';

const props = defineProps<{
  open: boolean;
  player: PlayerView | null;
  self: boolean;
}>();
const emit = defineEmits<{ close: [] }>();

const tokenCount = computed(() =>
  props.player ? Object.values(props.player.tokens).reduce((sum, count) => sum + count, 0) : 0,
);
const eyebrow = computed(() => (props.self ? 'Your Tableau · 你的牌桌' : 'Guest Tableau · 宾客牌桌'));
</script>

<template>
  <ModalShell
    :open="open && !!player"
    :title="player?.name ?? ''"
    :eyebrow="eyebrow"
    size="lg"
    @close="emit('close')"
  >
    <div v-if="player" class="tableau">
      <section class="tableau__hero">
        <PlayerAvatar :name="player.name" :seat="player.seat" :size="60" />
        <div class="tableau__identity">
          <div class="tableau__name-row">
            <h3>{{ player.name }}</h3>
            <span v-if="self" class="tableau__tag tableau__tag--self">你</span>
            <span v-if="player.isHost" class="tableau__tag"><Crown :size="11" aria-hidden="true" /> 房主</span>
            <span v-if="player.isBot" class="tableau__tag"><Bot :size="11" aria-hidden="true" /> 电脑</span>
            <span v-if="!player.connected" class="tableau__tag tableau__tag--offline">暂时离线</span>
          </div>
          <p>{{ self ? '这是你正在经营的牌桌版图。' : '工匠加成、宝石与贵族对所有人公开；留牌牌面是私密信息。' }}</p>
        </div>
        <div class="tableau__score">
          <span class="tableau__score-label">声望</span>
          <b>{{ player.score }}</b>
          <small>分</small>
        </div>
      </section>

      <div class="tableau__stats">
        <div>
          <Gem :size="17" :stroke-width="1.5" aria-hidden="true" />
          <span><b>{{ tokenCount }}</b><small>枚宝石在握</small></span>
        </div>
        <div>
          <ScrollText :size="17" :stroke-width="1.5" aria-hidden="true" />
          <span><b>{{ player.purchased.length }}</b><small>张发展卡</small></span>
        </div>
        <div>
          <Trophy :size="17" :stroke-width="1.5" aria-hidden="true" />
          <span><b>{{ player.nobles.length }}</b><small>位贵族</small></span>
        </div>
        <div>
          <Lock :size="17" :stroke-width="1.5" aria-hidden="true" />
          <span><b>{{ player.reservedCount }}</b><small>张留牌</small></span>
        </div>
      </div>

      <div class="tableau__grid">
        <section class="tableau__block">
          <header class="tableau__block-title">
            <span><Sparkles :size="14" :stroke-width="1.5" aria-hidden="true" /> 永久工匠加成</span>
            <small>每次购买都会自动抵扣</small>
          </header>
          <div class="tableau__gems">
            <div v-for="color in GEM_ORDER" :key="color" class="tableau__gem" :class="{ 'is-zero': player.bonuses[color] === 0 }">
              <GemIcon :color="color" size="24" />
              <b>{{ player.bonuses[color] }}</b>
              <small>{{ GEM_META[color].label }}</small>
            </div>
          </div>
        </section>

        <section class="tableau__block">
          <header class="tableau__block-title">
            <span><Gem :size="14" :stroke-width="1.5" aria-hidden="true" /> 手中的宝石</span>
            <small>含万能黄金</small>
          </header>
          <div class="tableau__tokens">
            <div
              v-for="color in TOKEN_ORDER"
              :key="color"
              class="tableau__token"
              :class="{ 'is-zero': player.tokens[color] === 0 }"
            >
              <GemIcon :color="color" size="20" :muted="player.tokens[color] === 0" />
              <span>{{ GEM_LABELS[color] }}</span>
              <b>×{{ player.tokens[color] }}</b>
            </div>
          </div>
        </section>

        <section class="tableau__block tableau__block--full">
          <header class="tableau__block-title">
            <span><Trophy :size="14" :stroke-width="1.5" aria-hidden="true" /> 受邀的贵族</span>
            <small>{{ player.nobles.length }} 位</small>
          </header>
          <div v-if="player.nobles.length" class="tableau__nobles">
            <NobleCard v-for="noble in player.nobles" :key="noble.id" :noble="noble" quiet />
          </div>
          <p v-else class="tableau__empty">还没有贵族来访。集齐永久工匠加成，他们会不请自来。</p>
        </section>

        <section class="tableau__block tableau__block--full">
          <header class="tableau__block-title">
            <span><ScrollText :size="14" :stroke-width="1.5" aria-hidden="true" /> 已购得的发展卡</span>
            <small>{{ player.purchased.length }} 张</small>
          </header>
          <div v-if="player.purchased.length" class="tableau__cards">
            <GameCard v-for="card in player.purchased" :key="card.id" :card="card" mini :interactive="false" />
          </div>
          <p v-else class="tableau__empty">还没有购得发展卡。第一张工匠卡，往往决定整晚的节奏。</p>
        </section>

        <section class="tableau__block tableau__block--full">
          <header class="tableau__block-title">
            <span><Lock :size="14" :stroke-width="1.5" aria-hidden="true" /> 预留的卡牌</span>
            <small>{{ self ? '只有你能看到牌面' : '牌面对你保密' }}</small>
          </header>
          <template v-if="self">
            <div v-if="player.reserved.length" class="tableau__cards">
              <GameCard v-for="card in player.reserved" :key="card.id" :card="card" mini :interactive="false" />
            </div>
            <p v-else class="tableau__empty">还没有留牌。点击市场卡牌或牌堆，可以为未来预留一张。</p>
          </template>
          <template v-else>
            <div v-if="player.reservedCount" class="tableau__backs" aria-label="对手的留牌背面">
              <div v-for="index in player.reservedCount" :key="index" class="tableau__back">
                <Lock :size="16" :stroke-width="1.4" aria-hidden="true" />
                <span>MAISON JADE</span>
              </div>
              <p>对方保留了 {{ player.reservedCount }} 张牌。牌面会在对方购买时揭晓。</p>
            </div>
            <p v-else class="tableau__empty">对方没有预留卡牌。</p>
          </template>
        </section>
      </div>
    </div>
  </ModalShell>
</template>

<style scoped>
.tableau {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.tableau__hero {
  display: flex;
  align-items: center;
  gap: 14px;
}

.tableau__identity {
  min-width: 0;
  flex: 1;
}

.tableau__name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
  margin-bottom: 4px;
}

.tableau__name-row h3 {
  color: #f5ebda;
  font-family: var(--font-cn-serif);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.25;
}

.tableau__tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  border: 1px solid rgba(231, 201, 149, 0.17);
  border-radius: 99px;
  color: rgba(237, 217, 183, 0.68);
  font-size: 8.5px;
  font-weight: 650;
  letter-spacing: 0.04em;
  line-height: 1;
  background: rgba(255, 255, 255, 0.035);
}

.tableau__tag--self {
  border-color: rgba(223, 187, 125, 0.32);
  color: #ecd0a3;
  background: rgba(223, 187, 125, 0.1);
}

.tableau__tag--offline {
  border-color: rgba(236, 138, 150, 0.24);
  color: #f1a7af;
}

.tableau__identity p {
  color: rgba(232, 215, 186, 0.46);
  font-size: 10.5px;
  line-height: 1.55;
}

.tableau__score {
  display: flex;
  flex: none;
  align-items: baseline;
  gap: 4px;
  color: #eed2a2;
  line-height: 0.9;
}

.tableau__score-label {
  align-self: center;
  margin-right: 3px;
  color: rgba(232, 212, 177, 0.4);
  font-size: 9px;
  letter-spacing: 0.08em;
  writing-mode: vertical-rl;
}

.tableau__score b {
  font-family: var(--font-serif);
  font-size: 41px;
  font-weight: 600;
  letter-spacing: -0.04em;
}

.tableau__score small {
  color: rgba(232, 211, 175, 0.5);
  font-size: 9px;
}

.tableau__stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 1px;
  overflow: hidden;
  border: 1px solid rgba(231, 205, 161, 0.1);
  border-radius: 13px;
  background: rgba(231, 205, 161, 0.08);
}

.tableau__stats > div {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 12px;
  color: rgba(229, 190, 128, 0.74);
  background: #0c1e16;
}

.tableau__stats span {
  display: flex;
  min-width: 0;
  flex-direction: column;
  line-height: 1.15;
}

.tableau__stats b {
  color: #f0dfc3;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 600;
}

.tableau__stats small {
  color: rgba(231, 213, 181, 0.4);
  font-size: 8.5px;
  white-space: nowrap;
}

.tableau__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
}

.tableau__block {
  min-width: 0;
  padding: 14px;
  border: 1px solid rgba(231, 205, 161, 0.11);
  border-radius: 15px;
  background: rgba(3, 13, 9, 0.28);
}

.tableau__block--full {
  grid-column: 1 / -1;
}

.tableau__block-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 11px;
}

.tableau__block-title > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: rgba(243, 228, 203, 0.82);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.045em;
}

.tableau__block-title > span svg {
  color: #dab373;
}

.tableau__block-title small {
  color: rgba(231, 213, 181, 0.34);
  font-size: 9px;
}

.tableau__gems {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
}

.tableau__gem {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 2px 5px;
  border: 1px solid rgba(255, 255, 255, 0.045);
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.025);
}

.tableau__gem b {
  color: #f0dab7;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 600;
  line-height: 1;
}

.tableau__gem small {
  color: rgba(232, 214, 184, 0.4);
  font-size: 8px;
  white-space: nowrap;
}

.tableau__gem.is-zero {
  opacity: 0.46;
}

.tableau__tokens {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px 8px;
}

.tableau__token {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px;
  border-radius: 8px;
  color: rgba(235, 220, 195, 0.63);
  font-size: 9.5px;
  background: rgba(255, 255, 255, 0.025);
}

.tableau__token b {
  margin-left: auto;
  color: #e6cfa9;
  font-size: 10px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.tableau__token.is-zero {
  opacity: 0.42;
}

.tableau__nobles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

.tableau__cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.tableau__empty {
  padding: 7px 0 4px;
  color: rgba(231, 214, 183, 0.4);
  font-size: 10.5px;
  line-height: 1.7;
}

.tableau__backs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px;
}

.tableau__back {
  display: flex;
  width: 70px;
  aspect-ratio: 1.44;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid rgba(228, 194, 136, 0.27);
  border-radius: 8px;
  color: rgba(232, 200, 148, 0.55);
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 6px;
  letter-spacing: 0.1em;
  background:
    repeating-linear-gradient(45deg, transparent 0 7px, rgba(229, 193, 131, 0.06) 7px 8px),
    linear-gradient(145deg, #173128, #071710);
}

.tableau__backs p {
  flex: 1;
  min-width: 180px;
  color: rgba(231, 214, 183, 0.4);
  font-size: 10.5px;
  line-height: 1.65;
}

@media (max-width: 620px) {
  .tableau__hero {
    flex-wrap: wrap;
  }

  .tableau__score {
    margin-left: auto;
  }

  .tableau__stats {
    grid-template-columns: repeat(2, 1fr);
  }

  .tableau__grid {
    grid-template-columns: 1fr;
  }

  .tableau__block--full {
    grid-column: auto;
  }

  .tableau__cards {
    grid-template-columns: 1fr;
  }

  .tableau__nobles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
