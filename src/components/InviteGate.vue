<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowLeft, ArrowRight, Check, Clock, LoaderCircle, Lock, RefreshCw, Users } from 'lucide-vue-next';
import type { RoomPreview } from '@/lib/api';
import BrandMark from './BrandMark.vue';
import HeroArt from './HeroArt.vue';
import { getPlayerName } from '@/lib/storage';

const props = defineProps<{
  code: string;
  preview: RoomPreview | null;
  previewLoading: boolean;
  previewError: string;
  blockedMessage: string;
  notice: string;
  joining: boolean;
  joinError: string;
}>();

const emit = defineEmits<{
  join: [name: string];
  retry: [];
}>();

const name = ref(getPlayerName());

const seats = computed(() =>
  props.preview
    ? Array.from(
        { length: props.preview.maxPlayers },
        (_, index) => index < (props.preview?.playerCount ?? 0),
      )
    : [],
);
const canJoin = computed(
  () =>
    !!props.preview &&
    props.preview.phase === 'waiting' &&
    props.preview.playerCount < props.preview.maxPlayers &&
    !props.blockedMessage,
);

function submit(): void {
  if (!canJoin.value || props.joining) return;
  emit('join', name.value.trim());
}
</script>

<template>
  <div class="gate">
    <div class="gate__grain" aria-hidden="true"></div>
    <header class="gate__nav">
      <RouterLink to="/" class="gate__brand">
        <BrandMark :size="42" />
        <span>
          <b>MAISON JADE</b>
          <small>宝石商人</small>
        </span>
      </RouterLink>
      <RouterLink to="/" class="btn btn--ghost btn--sm">
        <ArrowLeft :size="14" :stroke-width="1.7" aria-hidden="true" />
        返回大厅
      </RouterLink>
    </header>

    <main class="gate__main">
      <div class="gate__card">
        <section class="gate__visual">
          <span class="eyebrow">An Invitation</span>
          <h1>{{ preview?.roomTitle ?? '一封来自牌桌的邀请' }}</h1>
          <p>
            有人在这张牌桌上，为你留了一个位置。确认称呼，便可入席。
          </p>
          <div class="gate__art">
            <HeroArt />
          </div>
          <div v-if="preview" class="gate__meta">
            <div>
              <span>房主</span>
              <b>{{ preview.hostName }}</b>
            </div>
            <i></i>
            <div>
              <span>入席</span>
              <b>{{ preview.playerCount }} / {{ preview.maxPlayers }}</b>
            </div>
            <i></i>
            <div>
              <span>回合</span>
              <b>{{ preview.turnSeconds }} 秒</b>
            </div>
          </div>
        </section>

        <section class="gate__form">
          <div class="gate__form-head">
            <span class="gate__kicker">TAKE A SEAT · #{{ code }}</span>
            <h2>{{ preview ? '入席之前，先让我们认识你。' : '正在寻找这张牌桌…' }}</h2>
          </div>

          <div v-if="previewLoading" class="gate__loading" role="status">
            <LoaderCircle class="is-spinning" :size="22" :stroke-width="1.5" aria-hidden="true" />
            <span>正在查看牌桌的席位…</span>
          </div>

          <div v-else-if="previewError" class="gate__error" role="alert">
            <Lock :size="22" :stroke-width="1.4" aria-hidden="true" />
            <h3>这张牌桌暂时无法抵达</h3>
            <p>{{ previewError }}</p>
            <div>
              <button type="button" class="btn btn--ghost btn--sm" @click="emit('retry')">
                <RefreshCw :size="13" :stroke-width="1.7" aria-hidden="true" />
                再试一次
              </button>
              <RouterLink to="/" class="btn btn--quiet btn--sm">回到大厅</RouterLink>
            </div>
          </div>

          <template v-else-if="preview">
            <div v-if="preview" class="gate__room">
              <div class="gate__room-line">
                <span class="gate__room-label">
                  <Lock v-if="!preview.isPublic" :size="12" :stroke-width="1.7" aria-hidden="true" />
                  {{ preview.isPublic ? '公开牌桌' : '私人牌桌' }} · #{{ preview.roomId }}
                </span>
                <span class="gate__room-seats" aria-hidden="true">
                  <i v-for="(filled, index) in seats" :key="index" :class="{ 'is-filled': filled }"></i>
                </span>
              </div>
              <div class="gate__room-title">{{ preview.roomTitle }}</div>
              <div class="gate__room-meta">
                <span><Users :size="13" :stroke-width="1.6" aria-hidden="true" /> {{ preview.playerCount }} / {{ preview.maxPlayers }} 席</span>
                <span><Clock :size="13" :stroke-width="1.6" aria-hidden="true" /> 每回合 {{ preview.turnSeconds }} 秒</span>
                <span v-if="preview.phase === 'waiting'"><Check :size="13" :stroke-width="1.8" aria-hidden="true" /> 正在等待入席</span>
              </div>
            </div>

            <div v-if="notice && !blockedMessage" class="gate__notice">{{ notice }}</div>
            <div v-if="blockedMessage" class="gate__blocked" role="alert">
              <Lock :size="18" :stroke-width="1.5" aria-hidden="true" />
              <div>
                <b>暂时无法入席</b>
                <p>{{ blockedMessage }}</p>
              </div>
            </div>

            <form v-if="canJoin" class="gate__join" @submit.prevent="submit">
              <label class="gate__field">
                <span class="field-label">你的称呼 <small>会展示在牌桌上</small></span>
                <input
                  v-model="name"
                  class="field-input"
                  type="text"
                  maxlength="16"
                  autocomplete="nickname"
                  placeholder="例如：林先生"
                  autofocus
                />
              </label>
              <p v-if="joinError" class="gate__inline-error" role="alert">{{ joinError }}</p>
              <button type="submit" class="btn btn--primary btn--lg btn--block" :disabled="joining || !name.trim()">
                <LoaderCircle v-if="joining" class="is-spinning" :size="17" aria-hidden="true" />
                {{ joining ? '正在为你拉开椅子…' : '确认入席' }}
                <ArrowRight v-if="!joining" :size="17" :stroke-width="1.7" aria-hidden="true" />
              </button>
              <p class="gate__fineprint">
                <Lock :size="11" :stroke-width="1.7" aria-hidden="true" />
                无需注册。入席后，请不要关闭这个页面，牌桌会为你保留座位。
              </p>
            </form>

            <div v-else-if="blockedMessage" class="gate__back">
              <RouterLink to="/" class="btn btn--ghost btn--block">回到大厅，另开一桌</RouterLink>
            </div>
          </template>
        </section>
      </div>
    </main>
  </div>
</template>

<style scoped>
.gate {
  position: relative;
  display: flex;
  min-height: 100dvh;
  flex-direction: column;
  overflow: hidden;
  background:
    radial-gradient(900px 700px at 80% 8%, rgba(37, 104, 78, 0.25), transparent 60%),
    radial-gradient(700px 700px at 5% 90%, rgba(96, 66, 35, 0.15), transparent 62%),
    linear-gradient(180deg, #07130e, #050e0a);
}

.gate__grain {
  position: absolute;
  z-index: 0;
  inset: 0;
  opacity: 0.035;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.9'/%3E%3C/svg%3E");
}

.gate__nav {
  position: relative;
  z-index: 1;
  display: flex;
  width: 100%;
  max-width: 1280px;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin: 0 auto;
  padding: 25px 40px;
}

.gate__brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
}

.gate__brand > span {
  display: flex;
  flex-direction: column;
  gap: 4px;
  line-height: 1;
}

.gate__brand b {
  color: #f0dfc4;
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 0.13em;
}

.gate__brand small {
  color: rgba(231, 207, 167, 0.5);
  font-family: var(--font-cn-serif);
  font-size: 9px;
  letter-spacing: 0.3em;
}

.gate__main {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 25px 24px 60px;
}

.gate__card {
  display: grid;
  width: min(100%, 1110px);
  grid-template-columns: minmax(0, 1.03fr) minmax(0, 0.97fr);
  overflow: hidden;
  border: 1px solid rgba(230, 198, 143, 0.2);
  border-radius: 28px;
  background:
    radial-gradient(100% 100% at 0% 0%, rgba(53, 127, 97, 0.17), transparent 55%),
    linear-gradient(150deg, rgba(20, 43, 32, 0.93), rgba(5, 16, 11, 0.97));
  box-shadow:
    0 50px 130px rgba(0, 0, 0, 0.48),
    inset 0 1px 0 rgba(255, 255, 255, 0.065);
}

.gate__visual {
  position: relative;
  display: flex;
  min-height: 590px;
  flex-direction: column;
  padding: 47px 44px 34px;
  overflow: hidden;
  border-right: 1px solid rgba(231, 203, 157, 0.1);
}

.gate__visual .eyebrow {
  margin-bottom: 20px;
  font-size: 9px;
}

.gate__visual h1 {
  position: relative;
  z-index: 1;
  max-width: 390px;
  color: #f4ebdc;
  font-family: var(--font-cn-serif);
  font-size: clamp(34px, 3.8vw, 53px);
  font-weight: 600;
  letter-spacing: 0.015em;
  line-height: 1.28;
  text-wrap: balance;
}

.gate__visual > p {
  position: relative;
  z-index: 1;
  max-width: 310px;
  margin-top: 14px;
  color: rgba(233, 216, 188, 0.5);
  font-size: 12px;
  line-height: 1.85;
}

.gate__art {
  position: relative;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  margin: -35px -27px -31px;
}

.gate__art :deep(.hero-art) {
  width: min(100%, 475px);
}

.gate__art :deep(.hero-art__caption) {
  display: none;
}

.gate__meta {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 15px 18px;
  border: 1px solid rgba(231, 201, 149, 0.13);
  border-radius: 15px;
  background: rgba(3, 13, 9, 0.38);
  backdrop-filter: blur(12px);
}

.gate__meta div {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.gate__meta span {
  color: rgba(231, 212, 181, 0.36);
  font-size: 8.5px;
  letter-spacing: 0.08em;
}

.gate__meta b {
  overflow: hidden;
  color: rgba(241, 226, 201, 0.86);
  font-size: 11px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gate__meta i {
  width: 1px;
  height: 24px;
  background: rgba(231, 203, 156, 0.12);
}

.gate__form {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 45px 46px;
}

.gate__form-head {
  margin-bottom: 24px;
}

.gate__kicker {
  display: block;
  margin-bottom: 12px;
  color: rgba(225, 188, 127, 0.62);
  font-size: 9px;
  font-weight: 650;
  letter-spacing: 0.19em;
}

.gate__form h2 {
  color: #f2e9da;
  font-family: var(--font-cn-serif);
  font-size: 27px;
  font-weight: 600;
  letter-spacing: 0.015em;
  line-height: 1.4;
  text-wrap: balance;
}

.gate__loading {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 26px 0;
  color: rgba(233, 215, 184, 0.55);
  font-size: 12px;
}

.gate__error {
  padding: 23px;
  border: 1px solid rgba(231, 180, 110, 0.15);
  border-radius: 17px;
  background: rgba(130, 85, 39, 0.08);
}

.gate__error > svg {
  margin-bottom: 11px;
  color: rgba(229, 187, 123, 0.74);
}

.gate__error h3 {
  margin-bottom: 6px;
  color: #efdfc7;
  font-family: var(--font-cn-serif);
  font-size: 20px;
  font-weight: 600;
}

.gate__error p {
  margin-bottom: 17px;
  color: rgba(234, 216, 185, 0.5);
  font-size: 11.5px;
  line-height: 1.7;
}

.gate__error > div {
  display: flex;
  gap: 8px;
}

.gate__room {
  margin-bottom: 18px;
  padding: 15px 16px;
  border: 1px solid rgba(230, 200, 150, 0.14);
  border-radius: 16px;
  background: rgba(2, 11, 7, 0.33);
}

.gate__room-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.gate__room-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: rgba(225, 188, 127, 0.6);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.09em;
}

.gate__room-seats {
  display: inline-flex;
  gap: 4px;
}

.gate__room-seats i {
  width: 8px;
  height: 8px;
  border: 1px solid rgba(229, 195, 140, 0.24);
  border-radius: 50%;
}

.gate__room-seats i.is-filled {
  border-color: rgba(229, 190, 123, 0.7);
  background: #dbb577;
}

.gate__room-title {
  margin-bottom: 8px;
  color: #f0e4d1;
  font-family: var(--font-cn-serif);
  font-size: 21px;
  font-weight: 600;
  line-height: 1.35;
}

.gate__room-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px 13px;
  color: rgba(232, 213, 181, 0.48);
  font-size: 9.5px;
}

.gate__room-meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.gate__room-meta span:last-child {
  color: #9bd5b9;
}

.gate__notice {
  margin-bottom: 14px;
  padding: 10px 12px;
  border: 1px solid rgba(231, 183, 112, 0.16);
  border-radius: 11px;
  color: rgba(233, 197, 143, 0.76);
  font-size: 10.5px;
  line-height: 1.6;
  background: rgba(140, 90, 38, 0.1);
}

.gate__blocked {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 15px;
  border: 1px solid rgba(233, 163, 126, 0.18);
  border-radius: 14px;
  color: #e6bb96;
  background: rgba(124, 70, 43, 0.12);
}

.gate__blocked svg {
  flex: none;
  margin-top: 2px;
}

.gate__blocked b {
  display: block;
  margin-bottom: 3px;
  color: #f0d4b5;
  font-size: 11.5px;
  font-weight: 600;
}

.gate__blocked p {
  font-size: 10.5px;
  line-height: 1.65;
}

.gate__join {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.gate__field {
  display: block;
}

.gate__inline-error {
  margin: -4px 0 0;
  color: #f2a3ad;
  font-size: 11px;
  line-height: 1.5;
}

.gate__fineprint {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  color: rgba(232, 213, 181, 0.34);
  font-size: 9.5px;
  line-height: 1.6;
  text-align: center;
  justify-content: center;
}

.gate__fineprint svg {
  flex: none;
  margin-top: 2px;
}

.gate__back {
  margin-top: 10px;
}

@media (max-width: 900px) {
  .gate__card {
    grid-template-columns: 1fr;
    width: min(100%, 570px);
  }

  .gate__visual {
    min-height: 0;
    padding: 32px 30px 0;
    border-right: 0;
    border-bottom: 1px solid rgba(231, 203, 157, 0.1);
  }

  .gate__visual h1 {
    font-size: 37px;
  }

  .gate__art {
    margin: -28px auto -34px;
    width: 260px;
    flex: none;
  }

  .gate__meta {
    margin-bottom: 23px;
  }

  .gate__form {
    padding: 30px 30px 34px;
  }
}

@media (max-width: 560px) {
  .gate__nav {
    padding: 18px 18px;
  }

  .gate__brand b {
    font-size: 16px;
  }

  .gate__main {
    align-items: flex-start;
    padding: 8px 14px 36px;
  }

  .gate__card {
    border-radius: 22px;
  }

  .gate__visual {
    padding: 25px 21px 0;
  }

  .gate__visual h1 {
    font-size: 31px;
  }

  .gate__visual > p {
    font-size: 11px;
  }

  .gate__art {
    width: 225px;
  }

  .gate__meta {
    padding: 12px 13px;
  }

  .gate__form {
    padding: 25px 21px 27px;
  }

  .gate__form h2 {
    font-size: 23px;
  }
}
</style>
