<script setup lang="ts">
import { computed } from 'vue';
import { Clock, Copy, Crown, Link2, Lock, Play, Plus, UserMinus, UserPlus, Users } from 'lucide-vue-next';
import type { GameView } from '@shared/types';
import BrandMark from './BrandMark.vue';
import PlayerAvatar from './PlayerAvatar.vue';

const props = defineProps<{
  state: GameView;
  you: string;
}>();
const emit = defineEmits<{
  start: [];
  addBot: [];
  kick: [playerId: string];
  copy: [];
}>();

const me = computed(() => props.state.players.find((player) => player.id === props.you));
const isHost = computed(() => props.state.hostId === props.you);
const canStart = computed(() => props.state.players.length >= 2);
const full = computed(() => props.state.players.length >= props.state.config.maxPlayers);
const humanCount = computed(() => props.state.players.filter((player) => !player.isBot).length);
const spacedCode = computed(() => props.state.id.split('').join(' '));
const emptySeats = computed(() => Math.max(0, props.state.config.maxPlayers - props.state.players.length));
const startHint = computed(() => {
  if (props.state.players.length < 2) return '至少需要 2 位玩家才能开局';
  if (isHost.value) return '所有准备都已就绪，随时可以开局';
  return `等待房主 ${props.state.players.find((player) => player.id === props.state.hostId)?.name ?? ''} 开始对局`;
});
</script>

<template>
  <div class="waiting">
    <div class="waiting__ambient" aria-hidden="true"></div>
    <div class="waiting__inner">
      <header class="waiting__head">
        <span class="eyebrow">The Private Salon</span>
        <h1>{{ state.title }}</h1>
        <p>牌桌已备好，灯光已就位。等宾客坐满，第一枚宝石便会落上桌面。</p>
      </header>

      <section class="waiting__invite">
        <div class="waiting__invite-mark">
          <BrandMark :size="48" />
        </div>
        <div class="waiting__invite-copy">
          <span>凭此房间码入席</span>
          <b>{{ spacedCode }}</b>
        </div>
        <button type="button" class="btn btn--primary" @click="emit('copy')">
          <Link2 :size="15" :stroke-width="1.7" aria-hidden="true" />
          复制邀请链接
        </button>
      </section>

      <div class="waiting__meta">
        <span><Users :size="14" :stroke-width="1.6" aria-hidden="true" /> {{ state.players.length }} / {{ state.config.maxPlayers }} 席已定</span>
        <span><Clock :size="14" :stroke-width="1.6" aria-hidden="true" /> 每回合 {{ state.config.turnSeconds }} 秒</span>
        <span>
          <Lock v-if="!state.config.isPublic" :size="13" :stroke-width="1.6" aria-hidden="true" />
          <Users v-else :size="14" :stroke-width="1.6" aria-hidden="true" />
          {{ state.config.isPublic ? '公开牌桌' : '私人牌桌' }}
        </span>
      </div>

      <section class="waiting__seats" aria-label="牌桌席位">
        <div
          v-for="seat in state.config.maxPlayers"
          :key="seat"
          class="wait-seat"
          :class="{
            'is-filled': !!state.players[seat - 1],
            'is-self': state.players[seat - 1]?.id === you,
          }"
        >
          <template v-if="state.players[seat - 1]">
            <div class="wait-seat__top">
              <PlayerAvatar
                :name="state.players[seat - 1].name"
                :seat="seat - 1"
                :size="49"
                :muted="!state.players[seat - 1].connected"
              />
              <div class="wait-seat__name">
                <span>
                  <b>{{ state.players[seat - 1].name }}</b>
                  <em v-if="state.players[seat - 1].id === you">你</em>
                </span>
                <small>
                  <template v-if="state.players[seat - 1].isBot">电脑对手</template>
                  <template v-else-if="!state.players[seat - 1].connected">连接中断，座位会保留</template>
                  <template v-else>已入席</template>
                </small>
              </div>
              <span v-if="state.players[seat - 1].isHost" class="wait-seat__host" title="房主">
                <Crown :size="15" :stroke-width="1.5" aria-hidden="true" />
              </span>
            </div>
            <div class="wait-seat__bottom">
              <span class="wait-seat__state">
                <i :class="{ 'is-offline': !state.players[seat - 1].connected }"></i>
                {{ state.players[seat - 1].isHost ? '房主 · 负责开局' : state.players[seat - 1].isBot ? '由电脑托管' : '等待开局' }}
              </span>
              <button
                v-if="isHost && state.players[seat - 1].id !== you"
                type="button"
                class="wait-seat__remove"
                :aria-label="`请出 ${state.players[seat - 1].name}`"
                title="请出牌局"
                @click="emit('kick', state.players[seat - 1].id)"
              >
                <UserMinus :size="14" :stroke-width="1.6" aria-hidden="true" />
              </button>
            </div>
          </template>
          <template v-else>
            <div class="wait-seat__empty">
              <span class="wait-seat__plus"><Plus :size="19" :stroke-width="1.5" aria-hidden="true" /></span>
              <b>虚位以待</b>
              <small>把邀请链接递给朋友</small>
            </div>
          </template>
        </div>
      </section>

      <section class="waiting__actions">
        <div class="waiting__action-copy">
          <span class="waiting__action-kicker">{{ isHost ? 'Host’s Table' : 'Waiting for the Host' }}</span>
          <p>{{ startHint }}</p>
          <small v-if="isHost && !full">也可以再邀请 {{ emptySeats }} 位朋友，或让电脑对手先补上空位。</small>
          <small v-else-if="!isHost">牌局开始后，页面会自动切换到牌桌，无需刷新。</small>
        </div>
        <div v-if="isHost" class="waiting__action-buttons">
          <button
            type="button"
            class="btn btn--ghost"
            :disabled="full"
            @click="emit('addBot')"
          >
            <UserPlus :size="16" :stroke-width="1.6" aria-hidden="true" />
            添加电脑对手
          </button>
          <button type="button" class="btn btn--primary btn--lg" :disabled="!canStart" @click="emit('start')">
            <Play :size="16" :stroke-width="1.7" fill="currentColor" aria-hidden="true" />
            开始对局
          </button>
        </div>
        <div v-else class="waiting__waiting-pill">
          <span class="waiting__waiting-dot"></span>
          等待房主开始对局
        </div>
      </section>

      <p class="waiting__note">
        <Copy :size="11" :stroke-width="1.7" aria-hidden="true" />
        房间码 {{ state.id }} · 最多 {{ state.config.maxPlayers }} 人 · 每位玩家最多预留 3 张卡牌
      </p>
    </div>
  </div>
</template>

<style scoped>
.waiting {
  position: relative;
  min-height: calc(100dvh - 68px);
  overflow-y: auto;
  background:
    radial-gradient(900px 500px at 50% -5%, rgba(52, 125, 96, 0.17), transparent 60%),
    radial-gradient(600px 400px at 5% 110%, rgba(126, 82, 36, 0.1), transparent 65%);
}

.waiting__ambient {
  position: absolute;
  top: 14%;
  left: 50%;
  width: 560px;
  height: 560px;
  border: 1px solid rgba(223, 188, 126, 0.08);
  border-radius: 50%;
  transform: translateX(-50%);
  pointer-events: none;
}

.waiting__ambient::before {
  position: absolute;
  inset: 46px;
  border: 1px dashed rgba(223, 188, 126, 0.09);
  border-radius: 50%;
  content: "";
}

.waiting__inner {
  position: relative;
  z-index: 1;
  width: min(100%, 1010px);
  margin: 0 auto;
  padding: 33px 30px 46px;
}

.waiting__head {
  text-align: center;
}

.waiting__head .eyebrow {
  margin-bottom: 14px;
  font-size: 9px;
}

.waiting__head h1 {
  color: #f4ebdc;
  font-family: var(--font-cn-serif);
  font-size: clamp(34px, 4.1vw, 51px);
  font-weight: 600;
  letter-spacing: 0.015em;
  line-height: 1.28;
  text-wrap: balance;
}

.waiting__head p {
  max-width: 470px;
  margin: 12px auto 0;
  color: rgba(233, 216, 187, 0.5);
  font-size: 12px;
  line-height: 1.8;
}

.waiting__invite {
  display: flex;
  align-items: center;
  gap: 15px;
  margin: 27px auto 0;
  padding: 14px 17px;
  border: 1px solid rgba(230, 198, 144, 0.2);
  border-radius: 18px;
  background:
    radial-gradient(100% 160% at 0% 0%, rgba(56, 131, 99, 0.17), transparent 58%),
    rgba(7, 22, 16, 0.58);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.055),
    0 12px 25px rgba(0, 0, 0, 0.16);
  backdrop-filter: blur(12px);
}

.waiting__invite-mark {
  flex: none;
}

.waiting__invite-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 5px;
}

.waiting__invite-copy span {
  color: rgba(231, 212, 181, 0.4);
  font-size: 9px;
  letter-spacing: 0.08em;
}

.waiting__invite-copy b {
  color: #edd2a3;
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.2em;
  line-height: 1;
  white-space: nowrap;
}

.waiting__invite .btn {
  flex: none;
}

.waiting__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 9px 22px;
  margin-top: 14px;
  color: rgba(232, 214, 183, 0.43);
  font-size: 10px;
  letter-spacing: 0.025em;
}

.waiting__meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.waiting__seats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 13px;
  margin-top: 27px;
}

.wait-seat {
  min-height: 128px;
  padding: 15px 17px;
  border: 1px dashed rgba(229, 204, 162, 0.17);
  border-radius: 18px;
  background: rgba(4, 15, 10, 0.27);
}

.wait-seat.is-filled {
  border-style: solid;
  border-color: rgba(231, 205, 161, 0.15);
  background:
    linear-gradient(140deg, rgba(255, 255, 255, 0.048), transparent 48%),
    rgba(9, 25, 18, 0.68);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.05),
    0 10px 23px rgba(0, 0, 0, 0.13);
}

.wait-seat.is-self {
  border-color: rgba(224, 189, 129, 0.35);
  background:
    linear-gradient(140deg, rgba(224, 187, 123, 0.08), transparent 50%),
    rgba(10, 28, 20, 0.75);
}

.wait-seat__top {
  display: flex;
  align-items: center;
  gap: 11px;
}

.wait-seat__name {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
}

.wait-seat__name > span {
  display: flex;
  align-items: center;
  gap: 6px;
}

.wait-seat__name b {
  overflow: hidden;
  color: #f3e7d3;
  font-family: var(--font-cn-serif);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0.02em;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wait-seat__name em {
  flex: none;
  padding: 3px 6px;
  border: 1px solid rgba(227, 189, 125, 0.3);
  border-radius: 99px;
  color: #eac993;
  font-size: 8px;
  font-style: normal;
  line-height: 1;
  background: rgba(224, 187, 123, 0.08);
}

.wait-seat__name small {
  color: rgba(231, 214, 183, 0.4);
  font-size: 9.5px;
}

.wait-seat__host {
  display: grid;
  width: 28px;
  height: 28px;
  flex: none;
  place-items: center;
  border: 1px solid rgba(226, 191, 129, 0.21);
  border-radius: 50%;
  color: #e3bf84;
  background: rgba(224, 186, 121, 0.07);
}

.wait-seat__bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 9px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid rgba(231, 205, 161, 0.08);
}

.wait-seat__state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: rgba(233, 215, 183, 0.43);
  font-size: 9.5px;
}

.wait-seat__state i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #7bc7a4;
  box-shadow: 0 0 0 3px rgba(112, 193, 154, 0.11);
}

.wait-seat__state i.is-offline {
  background: #e8949e;
  box-shadow: 0 0 0 3px rgba(220, 120, 132, 0.1);
}

.wait-seat__remove {
  display: grid;
  width: 27px;
  height: 27px;
  place-items: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 50%;
  color: rgba(233, 211, 179, 0.34);
  background: transparent;
  cursor: pointer;
  transition:
    color 160ms ease,
    border-color 160ms ease,
    background 160ms ease;
}

.wait-seat__remove:hover {
  border-color: rgba(236, 138, 150, 0.22);
  color: #f2a3ae;
  background: rgba(208, 80, 96, 0.1);
}

.wait-seat__empty {
  display: flex;
  min-height: 96px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: rgba(232, 212, 178, 0.37);
  text-align: center;
}

.wait-seat__plus {
  display: grid;
  width: 34px;
  height: 34px;
  margin-bottom: 2px;
  place-items: center;
  border: 1px dashed rgba(229, 195, 139, 0.31);
  border-radius: 50%;
  color: rgba(231, 193, 130, 0.59);
}

.wait-seat__empty b {
  font-family: var(--font-cn-serif);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.wait-seat__empty small {
  color: rgba(232, 212, 178, 0.25);
  font-size: 9px;
}

.waiting__actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 26px;
  margin-top: 24px;
  padding: 18px 20px;
  border: 1px solid rgba(229, 202, 157, 0.12);
  border-radius: 18px;
  background: rgba(3, 14, 9, 0.38);
}

.waiting__action-copy {
  min-width: 0;
}

.waiting__action-kicker {
  display: block;
  margin-bottom: 4px;
  color: rgba(222, 186, 126, 0.63);
  font-size: 8.5px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.waiting__action-copy p {
  color: rgba(239, 224, 200, 0.81);
  font-family: var(--font-cn-serif);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.4;
}

.waiting__action-copy small {
  display: block;
  margin-top: 5px;
  color: rgba(232, 214, 184, 0.38);
  font-size: 10px;
  line-height: 1.6;
}

.waiting__action-buttons {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 9px;
}

.waiting__waiting-pill {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border: 1px solid rgba(231, 201, 148, 0.16);
  border-radius: 99px;
  color: rgba(232, 211, 174, 0.61);
  font-size: 10px;
  background: rgba(224, 185, 119, 0.045);
}

.waiting__waiting-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #ddb779;
  animation: waiting-pulse 1.8s ease-in-out infinite;
}

.waiting__note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 17px;
  color: rgba(231, 212, 180, 0.29);
  font-size: 9px;
  letter-spacing: 0.025em;
  text-align: center;
}

@keyframes waiting-pulse {
  0%,
  100% {
    opacity: 0.4;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.1);
  }
}

@media (max-width: 700px) {
  .waiting__inner {
    padding: 28px 18px 38px;
  }

  .waiting__head p {
    font-size: 11.5px;
  }

  .waiting__invite {
    flex-wrap: wrap;
    justify-content: center;
    padding: 14px;
  }

  .waiting__invite-copy {
    flex: 1 1 auto;
  }

  .waiting__invite .btn {
    flex-basis: 100%;
  }

  .waiting__seats {
    gap: 9px;
    margin-top: 21px;
  }

  .wait-seat {
    min-height: 114px;
    padding: 12px;
    border-radius: 15px;
  }

  .wait-seat__top {
    gap: 8px;
  }

  .wait-seat__name b {
    font-size: 15px;
  }

  .wait-seat__host {
    display: none;
  }

  .wait-seat__bottom {
    margin-top: 9px;
    padding-top: 8px;
  }

  .wait-seat__remove {
    width: 24px;
    height: 24px;
  }

  .wait-seat__empty {
    min-height: 86px;
  }

  .waiting__actions {
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
    margin-top: 18px;
    padding: 15px;
  }

  .waiting__action-buttons {
    flex-direction: column-reverse;
  }

  .waiting__action-buttons .btn {
    width: 100%;
  }

  .waiting__waiting-pill {
    align-self: flex-start;
  }
}
</style>
