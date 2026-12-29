<script setup lang="ts">
import { computed } from 'vue';
import { Bot, Crown, Home, RotateCcw, Sparkles, Trophy } from 'lucide-vue-next';
import type { GameView, ScoreRow } from '@shared/types';
import ModalShell from './ModalShell.vue';
import PlayerAvatar from './PlayerAvatar.vue';

const props = defineProps<{
  open: boolean;
  state: GameView;
  selfId: string;
  isHost: boolean;
}>();
const emit = defineEmits<{
  rematch: [];
  leave: [];
  review: [];
}>();

const winners = computed(() => props.state.finalScores.filter((row) => props.state.winners.includes(row.playerId)));
const winnerNames = computed(() => winners.value.map((row) => row.name).join('、'));
const selfWon = computed(() => props.state.winners.includes(props.selfId));
const headline = computed(() => {
  if (winners.value.length > 1) return `${winnerNames.value} 共享今晚的荣耀`;
  if (selfWon.value) return '今晚，你是最耀眼的宝石商人';
  return `${winnerNames.value} 成为今晚最耀眼的宝石商人`;
});
const subline = computed(() => {
  if (winners.value.length > 1) return '同样的声望，同样少的发展卡——这是一场势均力敌的胜利。';
  if (winners.value[0]?.isBot) return '电脑对手赢得了这一局。牌桌还在，下一局再把它赢回来。';
  if (selfWon.value) return '贵族、奖励与每一次取舍，都在此刻为你加冕。';
  return '牌局已经落定。握一握对手的手，下一局的故事由你重新开篇。';
});
const winnerScore = computed(() => winners.value[0]?.score ?? 0);
const ranks = computed(() => {
  let previousScore: number | null = null;
  let previousCards: number | null = null;
  let previousRank = 0;
  return props.state.finalScores.map((row, index) => {
    if (row.score === previousScore && row.cardCount === previousCards) {
      return { ...row, rank: previousRank };
    }
    previousScore = row.score;
    previousCards = row.cardCount;
    previousRank = index + 1;
    return { ...row, rank: previousRank };
  });
});

const confetti = Array.from({ length: 26 }, (_, index) => ({
  left: `${(index * 37 + 9) % 98}%`,
  delay: `${(index % 7) * 0.28}s`,
  duration: `${2.8 + (index % 5) * 0.42}s`,
  rotate: `${(index * 53) % 180}deg`,
  color: ['#e5bd7e', '#79c9a5', '#f0d9af', '#879ee0', '#df8a92'][index % 5],
  width: index % 3 === 0 ? '5px' : '3px',
  height: index % 4 === 0 ? '14px' : '9px',
}));

function isWinner(row: ScoreRow): boolean {
  return props.state.winners.includes(row.playerId);
}
</script>

<template>
  <ModalShell
    :open="open"
    eyebrow="The Finale"
    title="对局落幕"
    size="lg"
    :closable="false"
  >
    <div class="finale">
      <section class="finale__winner">
        <div class="finale__confetti" aria-hidden="true">
          <i
            v-for="(piece, index) in confetti"
            :key="index"
            :style="{
              left: piece.left,
              width: piece.width,
              height: piece.height,
              background: piece.color,
              animationDelay: piece.delay,
              animationDuration: piece.duration,
              '--confetti-rotate': piece.rotate,
            }"
          ></i>
        </div>
        <div class="finale__halo" aria-hidden="true"></div>
        <span class="finale__crown"><Crown :size="28" :stroke-width="1.35" aria-hidden="true" /></span>
        <div class="finale__avatars">
          <PlayerAvatar
            v-for="winner in winners"
            :key="winner.playerId"
            :name="winner.name"
            :seat="state.players.find((player) => player.id === winner.playerId)?.seat ?? 0"
            :size="winners.length > 1 ? 54 : 68"
          />
        </div>
        <span class="finale__eyebrow">{{ winners.length > 1 ? 'SHARED VICTORY' : 'THE WINNER' }}</span>
        <h3>{{ headline }}</h3>
        <p>{{ subline }}</p>
        <div class="finale__score">
          <b>{{ winnerScore }}</b>
          <span>分 · 声望</span>
          <em v-if="winners.length > 1">并列</em>
        </div>
      </section>

      <section class="finale__ranking" aria-label="最终排名">
        <div class="finale__ranking-head">
          <span>最终排名</span>
          <small>同分时，发展卡更少者优先</small>
        </div>
        <div class="finale__table">
          <div class="finale__row finale__row--header">
            <span>名次</span>
            <span>玩家</span>
            <span>声望</span>
            <span>发展卡</span>
            <span>贵族</span>
          </div>
          <div
            v-for="row in ranks"
            :key="row.playerId"
            class="finale__row"
            :class="{ 'is-winner': isWinner(row), 'is-self': row.playerId === selfId }"
          >
            <span class="finale__rank">
              <Trophy v-if="row.rank === 1" :size="15" :stroke-width="1.6" aria-hidden="true" />
              <b v-else>{{ row.rank }}</b>
            </span>
            <span class="finale__player">
              <PlayerAvatar
                :name="row.name"
                :seat="state.players.find((player) => player.id === row.playerId)?.seat ?? 0"
                :size="31"
              />
              <span>
                <b>{{ row.name }}</b>
                <small>
                  {{ row.playerId === selfId ? '你' : row.isBot ? '电脑对手' : '宾客' }}
                  <template v-if="row.playerId === state.hostId"> · 房主</template>
                </small>
              </span>
              <Sparkles v-if="isWinner(row)" class="finale__spark" :size="13" aria-hidden="true" />
            </span>
            <span class="finale__points"><b>{{ row.score }}</b> 分</span>
            <span>{{ row.cardCount }} 张</span>
            <span>{{ row.nobleCount }} 位</span>
          </div>
        </div>
      </section>
    </div>

    <template #footer>
      <button type="button" class="btn btn--quiet finale__review" @click="emit('review')">回看牌桌</button>
      <button type="button" class="btn btn--ghost" @click="emit('leave')">
        <Home :size="15" :stroke-width="1.7" aria-hidden="true" />
        返回大厅
      </button>
      <button v-if="isHost" type="button" class="btn btn--primary" @click="emit('rematch')">
        <RotateCcw :size="15" :stroke-width="1.7" aria-hidden="true" />
        原班人马，再开一局
      </button>
      <span v-else class="finale__waiting">
        <Bot :size="14" :stroke-width="1.6" aria-hidden="true" />
        等待房主开启下一局
      </span>
    </template>
  </ModalShell>
</template>

<style scoped>
.finale {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.finale__winner {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  overflow: hidden;
  padding: 25px 24px 24px;
  border: 1px solid rgba(229, 195, 138, 0.18);
  border-radius: 19px;
  text-align: center;
  background:
    radial-gradient(80% 120% at 50% -5%, rgba(193, 142, 75, 0.19), transparent 60%),
    radial-gradient(100% 130% at 50% 115%, rgba(48, 128, 96, 0.19), transparent 65%),
    rgba(4, 16, 11, 0.48);
}

.finale__winner::before {
  position: absolute;
  inset: 8px;
  border: 1px solid rgba(229, 195, 138, 0.09);
  border-radius: 13px;
  content: "";
  pointer-events: none;
}

.finale__halo {
  position: absolute;
  top: -70px;
  left: 50%;
  width: 250px;
  height: 210px;
  border-radius: 50%;
  background: rgba(229, 183, 112, 0.15);
  filter: blur(54px);
  transform: translateX(-50%);
  pointer-events: none;
}

.finale__winner > :not(.finale__confetti) {
  position: relative;
  z-index: 1;
}

.finale__confetti {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.finale__confetti i {
  position: absolute;
  top: -18px;
  border-radius: 2px;
  opacity: 0;
  animation: confetti-fall 3.4s ease-in infinite;
}

.finale__crown {
  display: grid;
  width: 53px;
  height: 53px;
  place-items: center;
  margin-bottom: 6px;
  border: 1px solid rgba(231, 196, 137, 0.3);
  border-radius: 50%;
  color: #edcd99;
  background: rgba(223, 181, 112, 0.08);
  box-shadow:
    inset 0 0 0 5px rgba(4, 15, 10, 0.35),
    0 10px 30px rgba(0, 0, 0, 0.2);
}

.finale__avatars {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.3));
}

.finale__eyebrow {
  margin-bottom: 7px;
  color: rgba(226, 190, 128, 0.68);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.27em;
}

.finale__winner h3 {
  max-width: 560px;
  color: #f6eddd;
  font-family: var(--font-cn-serif);
  font-size: clamp(25px, 3.2vw, 35px);
  font-weight: 600;
  letter-spacing: 0.015em;
  line-height: 1.36;
  text-wrap: balance;
}

.finale__winner p {
  max-width: 470px;
  margin-top: 9px;
  color: rgba(234, 218, 194, 0.52);
  font-size: 11.5px;
  line-height: 1.75;
}

.finale__score {
  display: flex;
  align-items: baseline;
  gap: 7px;
  margin-top: 13px;
  color: rgba(236, 215, 180, 0.54);
  font-size: 9px;
  letter-spacing: 0.08em;
}

.finale__score b {
  color: #f0d19b;
  font-family: var(--font-serif);
  font-size: 37px;
  font-weight: 600;
  line-height: 0.8;
}

.finale__score em {
  padding: 3px 7px;
  border: 1px solid rgba(229, 192, 129, 0.25);
  border-radius: 99px;
  color: #e9c38a;
  font-size: 8px;
  font-style: normal;
  letter-spacing: 0.06em;
}

.finale__ranking {
  min-width: 0;
}

.finale__ranking-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 9px;
  color: rgba(241, 226, 202, 0.78);
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.06em;
}

.finale__ranking-head small {
  color: rgba(231, 212, 180, 0.34);
  font-size: 9px;
  font-weight: 500;
  letter-spacing: 0;
}

.finale__table {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.finale__row {
  display: grid;
  grid-template-columns: 38px minmax(160px, 1.7fr) 0.6fr 0.6fr 0.55fr;
  align-items: center;
  gap: 10px;
  min-height: 49px;
  padding: 5px 11px;
  border: 1px solid transparent;
  border-radius: 11px;
  color: rgba(233, 216, 186, 0.6);
  font-size: 10.5px;
}

.finale__row--header {
  min-height: 25px;
  padding-top: 0;
  padding-bottom: 3px;
  color: rgba(231, 211, 178, 0.32);
  font-size: 8.5px;
  letter-spacing: 0.08em;
}

.finale__row:not(.finale__row--header) {
  background: rgba(255, 255, 255, 0.027);
}

.finale__row.is-winner {
  border-color: rgba(227, 190, 128, 0.2);
  color: rgba(241, 226, 201, 0.78);
  background: linear-gradient(90deg, rgba(214, 171, 103, 0.1), rgba(255, 255, 255, 0.027) 70%);
}

.finale__row.is-self {
  box-shadow: inset 2px 0 0 rgba(224, 188, 127, 0.7);
}

.finale__rank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: rgba(232, 202, 150, 0.62);
  font-family: var(--font-serif);
  font-size: 16px;
}

.finale__row.is-winner .finale__rank {
  color: #ebc88d;
}

.finale__player {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.finale__player > span {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.finale__player b {
  overflow: hidden;
  color: #f1e5d2;
  font-size: 11.5px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.finale__player small {
  color: rgba(231, 212, 179, 0.34);
  font-size: 8.5px;
}

.finale__spark {
  flex: none;
  color: #e3b874;
}

.finale__points b {
  color: #efd4a6;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 600;
}

.finale__waiting {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(233, 215, 184, 0.45);
  font-size: 10.5px;
}

.finale__review {
  margin-right: auto;
  padding-left: 4px;
  padding-right: 10px;
}

@keyframes confetti-fall {
  0% {
    opacity: 0;
    transform: translateY(-10px) rotate(var(--confetti-rotate));
  }
  10% {
    opacity: 0.8;
  }
  70% {
    opacity: 0.65;
  }
  100% {
    opacity: 0;
    transform: translateY(330px) rotate(calc(var(--confetti-rotate) + 240deg));
  }
}

@media (max-width: 600px) {
  .finale__winner {
    padding: 20px 15px 19px;
  }

  .finale__ranking-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 3px;
  }

  .finale__row {
    grid-template-columns: 27px minmax(120px, 1fr) 0.55fr 0.55fr;
    gap: 7px;
    padding: 5px 8px;
  }

  .finale__row > :nth-child(5) {
    display: none;
  }

  .finale__row--header > :nth-child(5) {
    display: none;
  }

  .finale__review {
    margin-right: 0;
  }

  .finale__waiting {
    flex-basis: 100%;
    justify-content: center;
    text-align: center;
  }
}
</style>
