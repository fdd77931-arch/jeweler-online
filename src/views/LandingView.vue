<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowRight,
  Check,
  LoaderCircle,
  RefreshCw,
  Search,
  Users,
} from 'lucide-vue-next';
import GameRules from '@/components/GameRules.vue';
import ModalShell from '@/components/ModalShell.vue';
import { ApiRequestError, createRoom, fetchRooms, joinRoom, previewRoom, type RoomPreview } from '@/lib/api';
import {
  getLastSession,
  getPlayerName,
  getSession,
  rememberPlayerName,
  saveSession,
} from '@/lib/storage';
import { notify } from '@/lib/toast';
import type { RoomSummary, SessionInfo } from '@shared/types';

const router = useRouter();

const rooms = ref<RoomSummary[]>([]);
const roomsLoading = ref(true);
const roomsRefreshing = ref(false);
const roomsError = ref(false);
const lastSession = ref<SessionInfo | null>(null);
let pollTimer: number | null = null;
let visibilityHandler: (() => void) | null = null;

const rulesOpen = ref(false);

const createOpen = ref(false);
const creating = ref(false);
const createError = ref('');
const createForm = reactive({
  name: getPlayerName(),
  title: '',
  maxPlayers: 4 as 2 | 3 | 4,
  turnSeconds: 60,
  isPublic: true,
});

const joinOpen = ref(false);
const joinCode = ref('');
const joinName = ref(getPlayerName());
const joinPreview = ref<RoomPreview | null>(null);
const joinError = ref('');
const joinLookupError = ref('');
const lookupLoading = ref(false);
const joining = ref(false);

const previewSeats = computed(() =>
  joinPreview.value
    ? Array.from({ length: joinPreview.value.maxPlayers }, (_, index) => index < (joinPreview.value?.playerCount ?? 0))
    : [],
);
const canJoin = computed(
  () =>
    !!joinPreview.value &&
    joinPreview.value.phase === 'waiting' &&
    joinPreview.value.playerCount < joinPreview.value.maxPlayers,
);
const previewBlockedMessage = computed(() => {
  const room = joinPreview.value;
  if (!room) return '';
  if (room.phase === 'playing') return '牌局已经开始。只有原来的玩家可以重新进入。';
  if (room.phase === 'finished') return '牌局已经结束，可以开设一张新牌桌。';
  if (room.playerCount >= room.maxPlayers) return '这张牌桌已经满了，去看看其他牌桌吧。';
  return '';
});

async function loadRooms(quiet = false): Promise<void> {
  if (quiet && document.visibilityState === 'hidden') return;
  if (!quiet) roomsRefreshing.value = true;
  try {
    const result = await fetchRooms();
    rooms.value = result.rooms;
    roomsError.value = false;
  } catch {
    roomsError.value = true;
  } finally {
    roomsLoading.value = false;
    if (!quiet) roomsRefreshing.value = false;
  }
}

function openCreate(): void {
  createForm.name = getPlayerName() || createForm.name;
  createError.value = '';
  createOpen.value = true;
}

async function submitCreate(): Promise<void> {
  if (creating.value) return;
  createError.value = '';
  const name = createForm.name.trim();
  if (!name) {
    createError.value = '先留下你的称呼，牌桌会记住它。';
    return;
  }
  if (Array.from(name).length > 16) {
    createError.value = '昵称请控制在 16 个字以内。';
    return;
  }
  creating.value = true;
  try {
    const session = await createRoom({
      hostName: name,
      title: createForm.title.trim() || undefined,
      maxPlayers: createForm.maxPlayers,
      turnSeconds: createForm.turnSeconds,
      isPublic: createForm.isPublic,
    });
    saveSession(session);
    rememberPlayerName(session.name);
    createOpen.value = false;
    notify('牌桌已创建，正在进入…', 'success');
    await router.push({ name: 'table', params: { code: session.roomId } });
  } catch (error) {
    createError.value = error instanceof Error ? error.message : '没能开设牌桌，请稍后再试。';
  } finally {
    creating.value = false;
  }
}

function openJoin(code = ''): void {
  joinCode.value = code.toUpperCase();
  joinName.value = getPlayerName() || joinName.value;
  joinPreview.value = null;
  joinError.value = '';
  joinLookupError.value = '';
  joinOpen.value = true;
  if (code.length === 5) void lookupRoom();
}

async function lookupRoom(): Promise<void> {
  if (lookupLoading.value) return;
  joinLookupError.value = '';
  joinError.value = '';
  const code = joinCode.value.trim().toUpperCase();
  if (!/^[A-Z0-9]{5}$/.test(code)) {
    joinPreview.value = null;
    joinLookupError.value = '房间码为 5 位字母或数字，请检查后重试。';
    return;
  }
  const existing = getSession(code);
  if (existing) {
    joinOpen.value = false;
    await router.push({ name: 'table', params: { code } });
    return;
  }
  lookupLoading.value = true;
  try {
    joinPreview.value = await previewRoom(code);
  } catch (error) {
    joinPreview.value = null;
    joinLookupError.value =
      error instanceof ApiRequestError && error.status === 404
        ? '没有找到这个房间，请检查房间码。'
        : error instanceof Error
          ? error.message
          : '暂时无法加载牌桌。';
  } finally {
    lookupLoading.value = false;
  }
}

async function submitJoin(): Promise<void> {
  if (joining.value || !joinPreview.value || !canJoin.value) return;
  joinError.value = '';
  const name = joinName.value.trim();
  if (!name) {
    joinError.value = '请填写你的称呼。';
    return;
  }
  if (Array.from(name).length > 16) {
    joinError.value = '昵称请控制在 16 个字以内。';
    return;
  }
  joining.value = true;
  try {
    const session = await joinRoom(joinPreview.value.roomId, name);
    saveSession(session);
    rememberPlayerName(session.name);
    joinOpen.value = false;
    notify('已加入牌桌。', 'success');
    await router.push({ name: 'table', params: { code: session.roomId } });
  } catch (error) {
    joinError.value = error instanceof Error ? error.message : '加入失败，请稍后再试。';
    if (error instanceof ApiRequestError && ['ROOM_FULL', 'ROOM_LOCKED', 'ROOM_EXISTS'].includes(error.code ?? '')) {
      joinPreview.value = null;
      joinLookupError.value = joinError.value;
      joinError.value = '';
    }
  } finally {
    joining.value = false;
  }
}

function resumeGame(): void {
  if (!lastSession.value) return;
  void router.push({ name: 'table', params: { code: lastSession.value.roomId } });
}

watch(joinCode, (value) => {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
  if (clean !== value) {
    joinCode.value = clean;
    return;
  }
  if (joinPreview.value && joinPreview.value.roomId !== clean) {
    joinPreview.value = null;
    joinError.value = '';
  }
  if (!joinPreview.value) joinLookupError.value = '';
});

onMounted(() => {
  lastSession.value = getLastSession();
  void loadRooms(true);
  pollTimer = window.setInterval(() => void loadRooms(true), 6000);
  visibilityHandler = () => {
    if (document.visibilityState === 'visible') void loadRooms(true);
  };
  document.addEventListener('visibilitychange', visibilityHandler);
});

onBeforeUnmount(() => {
  if (pollTimer !== null) window.clearInterval(pollTimer);
  if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
});
</script>

<template>
  <div class="landing">
    <main class="entry">
      <h1 class="entry__sr">宝石商人</h1>
      <img
        class="entry__cover"
        src="/art/backgrounds/cover.webp"
        width="1600"
        height="1000"
        alt="宝石商人封面：三张发展卡扇形叠放，前景是一颗钻石与彩色宝石"
        fetchpriority="high"
        decoding="async"
      />
      <div class="entry__bar">
        <div class="entry__actions">
          <button
            v-if="lastSession"
            type="button"
            class="btn entry__btn entry__btn--primary"
            :aria-label="`继续房间 ${lastSession.roomId} 的牌局`"
            @click="resumeGame"
          >
            继续牌局
          </button>
          <button
            type="button"
            class="btn entry__btn"
            :class="{ 'entry__btn--primary': !lastSession }"
            @click="openCreate"
          >
            开设牌桌
          </button>
          <button type="button" class="btn entry__btn" @click="openJoin()">加入牌局</button>
        </div>
        <nav class="entry__links" aria-label="更多">
          <button type="button" class="entry__link" @click="rulesOpen = true">玩法规则</button>
          <a v-if="rooms.length" href="#tables" class="entry__link">公开牌桌</a>
        </nav>
      </div>
    </main>

    <section v-if="rooms.length" id="tables" class="public-rooms" aria-label="公开牌桌">
      <div class="public-rooms__head">
        <h2>公开牌桌</h2>
        <button
          type="button"
          class="public-rooms__refresh"
          :disabled="roomsRefreshing"
          aria-label="刷新公开牌桌"
          title="刷新"
          @click="loadRooms()"
        >
          <RefreshCw
            :size="16"
            :stroke-width="1.6"
            :class="{ 'is-spinning': roomsRefreshing }"
            aria-hidden="true"
          />
        </button>
      </div>
      <div class="public-rooms__list">
        <button
          v-for="room in rooms"
          :key="room.id"
          type="button"
          class="public-room"
          :aria-label="`加入 ${room.title}，房主 ${room.hostName}，${room.playerCount}/${room.maxPlayers} 人`"
          @click="openJoin(room.id)"
        >
          <span class="public-room__copy">
            <b class="public-room__title">{{ room.title }}</b>
            <span class="public-room__meta">房主 {{ room.hostName }} · {{ room.playerCount }}/{{ room.maxPlayers }} 人</span>
          </span>
          <span class="public-room__enter">加入</span>
        </button>
      </div>
    </section>

    <ModalShell
      :open="rulesOpen"
      title="玩法规则"
      size="lg"
      @close="rulesOpen = false"
    >
      <GameRules />
      <template #footer>
        <button type="button" class="btn btn--primary" @click="rulesOpen = false; openCreate()">
          知道了，去开桌
          <ArrowRight :size="16" :stroke-width="1.7" aria-hidden="true" />
        </button>
      </template>
    </ModalShell>

    <ModalShell
      :open="createOpen"
      title="开设牌桌"
      size="md"
      @close="createOpen = false"
    >
      <form id="create-room-form" class="form-stack" @submit.prevent="submitCreate">
        <label class="field">
          <span class="field-label">你的称呼</span>
          <input
            v-model="createForm.name"
            class="field-input"
            type="text"
            maxlength="16"
            autocomplete="nickname"
            placeholder="例如：林先生"
            autofocus
          />
        </label>
        <label class="field">
          <span class="field-label">牌桌名称（选填）</span>
          <input
            v-model="createForm.title"
            class="field-input"
            type="text"
            maxlength="28"
            placeholder="例如：周五夜 · 老友局"
          />
        </label>
        <div class="field">
          <span class="field-label">牌桌人数</span>
          <div class="segmented" role="group" aria-label="牌桌人数">
            <button
              v-for="count in [2, 3, 4]"
              :key="count"
              type="button"
              class="segmented__item"
              :class="{ 'is-active': createForm.maxPlayers === count }"
              :aria-pressed="createForm.maxPlayers === count"
              @click="createForm.maxPlayers = count as 2 | 3 | 4"
            >
              <b>{{ count }}</b>
              <small>人</small>
            </button>
          </div>
        </div>
        <div class="field">
          <span class="field-label">每回合时限</span>
          <div class="segmented segmented--three" role="group" aria-label="每回合时限">
            <button
              v-for="seconds in [45, 60, 90]"
              :key="seconds"
              type="button"
              class="segmented__item"
              :class="{ 'is-active': createForm.turnSeconds === seconds }"
              :aria-pressed="createForm.turnSeconds === seconds"
              @click="createForm.turnSeconds = seconds"
            >
              <b>{{ seconds }}</b>
              <small>秒</small>
            </button>
          </div>
        </div>
        <div class="switch-row">
          <div>
            <span class="switch-row__title">公开牌桌</span>
          </div>
          <button
            type="button"
            class="switch"
            :class="{ 'is-on': createForm.isPublic }"
            role="switch"
            :aria-checked="createForm.isPublic"
            aria-label="公开牌桌"
            @click="createForm.isPublic = !createForm.isPublic"
          >
            <span></span>
          </button>
        </div>
        <p v-if="createError" class="form-error" role="alert">{{ createError }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn btn--quiet" @click="createOpen = false">取消</button>
        <button type="submit" form="create-room-form" class="btn btn--primary" :disabled="creating">
          <LoaderCircle v-if="creating" class="is-spinning" :size="16" aria-hidden="true" />
          {{ creating ? '正在创建…' : '开设牌桌' }}
          <ArrowRight v-if="!creating" :size="16" :stroke-width="1.7" aria-hidden="true" />
        </button>
      </template>
    </ModalShell>

    <ModalShell
      :open="joinOpen"
      title="加入牌局"
      size="md"
      @close="joinOpen = false"
    >
      <form id="join-room-form" class="form-stack" @submit.prevent="submitJoin">
        <div class="field">
          <label class="field-label" for="join-code">房间码</label>
          <div class="code-row">
            <input
              id="join-code"
              v-model="joinCode"
              class="field-input code-input"
              type="text"
              maxlength="5"
              autocapitalize="characters"
              autocomplete="off"
              spellcheck="false"
              placeholder="例如：J4D7M"
              @keydown.enter.prevent="lookupRoom"
            />
            <button
              type="button"
              class="btn btn--ghost"
              :disabled="lookupLoading || joinCode.length !== 5"
              @click="lookupRoom"
            >
              <LoaderCircle v-if="lookupLoading" class="is-spinning" :size="15" aria-hidden="true" />
              <Search v-else :size="15" :stroke-width="1.7" aria-hidden="true" />
              查找
            </button>
          </div>
          <p v-if="joinLookupError" class="field-error" role="alert">{{ joinLookupError }}</p>
        </div>

        <div v-if="joinPreview" class="join-preview">
          <div class="join-preview__head">
            <div>
              <span class="join-preview__label">{{ joinPreview.isPublic ? '公开牌桌' : '私人牌桌' }} · #{{ joinPreview.roomId }}</span>
              <h3>{{ joinPreview.roomTitle }}</h3>
              <p>房主 {{ joinPreview.hostName }} · 每回合 {{ joinPreview.turnSeconds }} 秒</p>
            </div>
            <div class="join-preview__seats">
              <span
                v-for="(filled, index) in previewSeats"
                :key="index"
                :class="{ 'is-filled': filled }"
                aria-hidden="true"
              ></span>
            </div>
          </div>
          <div class="join-preview__meta">
            <span><Users :size="13" :stroke-width="1.6" aria-hidden="true" /> {{ joinPreview.playerCount }} / {{ joinPreview.maxPlayers }} 人</span>
            <span v-if="joinPreview.phase === 'waiting'"><Check :size="13" :stroke-width="1.8" aria-hidden="true" /> 正在等人加入</span>
          </div>
          <p v-if="previewBlockedMessage" class="join-preview__blocked">{{ previewBlockedMessage }}</p>
        </div>
        <label v-if="joinPreview && joinPreview.phase === 'waiting'" class="field">
          <span class="field-label">你的称呼</span>
          <input
            v-model="joinName"
            class="field-input"
            type="text"
            maxlength="16"
            autocomplete="nickname"
            placeholder="例如：苏小姐"
          />
        </label>
        <p v-if="joinError && joinPreview" class="form-error" role="alert">{{ joinError }}</p>
      </form>
      <template #footer>
        <button type="button" class="btn btn--quiet" @click="joinOpen = false">返回</button>
        <button
          type="submit"
          form="join-room-form"
          class="btn btn--primary"
          :disabled="!canJoin || joining || lookupLoading"
        >
          <LoaderCircle v-if="joining" class="is-spinning" :size="16" aria-hidden="true" />
          {{ joining ? '正在加入…' : '加入牌桌' }}
          <ArrowRight v-if="!joining" :size="16" :stroke-width="1.7" aria-hidden="true" />
        </button>
      </template>
    </ModalShell>
  </div>
</template>

<style scoped>
.landing {
  position: relative;
  min-height: 100dvh;
  overflow: hidden;
  background:
    radial-gradient(1200px 800px at 87% 9%, rgba(38, 97, 73, 0.24), transparent 58%),
    radial-gradient(900px 700px at 0% 25%, rgba(76, 54, 28, 0.14), transparent 60%),
    linear-gradient(180deg, #07130e 0%, #06100c 46%, #07120e 100%);
}

.landing__grain {
  position: absolute;
  z-index: 0;
  inset: 0;
  opacity: 0.035;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.9'/%3E%3C/svg%3E");
}

.landing__ambient {
  position: absolute;
  z-index: 0;
  border-radius: 50%;
  filter: blur(110px);
  pointer-events: none;
  opacity: 0.35;
}

.landing__ambient--one {
  top: 6%;
  right: -8%;
  width: 44vw;
  height: 44vw;
  background: rgba(38, 132, 96, 0.28);
}

.landing__ambient--two {
  top: 40%;
  left: -18%;
  width: 36vw;
  height: 36vw;
  background: rgba(125, 83, 38, 0.16);
}

.landing > header,
.landing > main,
.landing > footer {
  position: relative;
  z-index: 1;
}

.landing-nav {
  display: flex;
  max-width: 1410px;
  height: 92px;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  margin: 0 auto;
  padding: 0 48px;
}

.brand {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 13px;
}

.brand__copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  line-height: 1;
}

.brand__copy b {
  color: #f3e4ca;
  font-family: var(--font-cn-serif);
  font-size: 21px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.brand__copy small {
  color: rgba(229, 204, 165, 0.55);
  font-family: "Songti SC", "STSong", Georgia, serif;
  font-size: 10px;
  letter-spacing: 0.36em;
}

.landing-nav__links {
  display: flex;
  align-items: center;
  gap: 34px;
  margin-left: auto;
  margin-right: 26px;
}

.landing-nav__links a,
.landing-nav__links button {
  position: relative;
  padding: 8px 0;
  border: 0;
  color: rgba(237, 223, 199, 0.65);
  font: inherit;
  font-size: 12px;
  font-weight: 550;
  letter-spacing: 0.08em;
  background: none;
  cursor: pointer;
  transition: color 180ms ease;
}

.landing-nav__links a::after,
.landing-nav__links button::after {
  position: absolute;
  right: 0;
  bottom: 2px;
  left: 0;
  height: 1px;
  content: "";
  background: var(--gold);
  transform: scaleX(0);
  transform-origin: right;
  transition: transform 220ms var(--ease-out);
}

.landing-nav__links a:hover,
.landing-nav__links button:hover {
  color: #f7eddb;
}

.landing-nav__links a:hover::after,
.landing-nav__links button:hover::after {
  transform: scaleX(1);
  transform-origin: left;
}

.landing-nav__actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.landing-nav__github {
  width: 38px;
  height: 38px;
}

.resume-pill {
  display: inline-flex;
  min-height: 42px;
  align-items: center;
  gap: 10px;
  padding: 0 14px 0 12px;
  border: 1px solid rgba(223, 188, 126, 0.28);
  border-radius: 999px;
  color: #f4e7d0;
  background: rgba(217, 178, 111, 0.08);
  cursor: pointer;
  transition:
    border-color 180ms ease,
    background 180ms ease,
    transform 180ms ease;
}

.resume-pill:hover {
  border-color: rgba(223, 188, 126, 0.54);
  background: rgba(217, 178, 111, 0.13);
  transform: translateY(-1px);
}

.resume-pill__dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #8edab7;
  box-shadow: 0 0 0 4px rgba(117, 203, 165, 0.13);
}

.resume-pill__copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  line-height: 1;
  text-align: left;
}

.resume-pill__copy small {
  color: rgba(234, 214, 184, 0.55);
  font-size: 8px;
  letter-spacing: 0.1em;
}

.resume-pill__copy b {
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.12em;
}

.hero {
  display: grid;
  max-width: 1410px;
  min-height: min(760px, calc(100dvh - 160px));
  grid-template-columns: minmax(0, 1.02fr) minmax(0, 0.98fr);
  align-items: center;
  gap: 28px;
  margin: 0 auto;
  padding: 30px 48px 58px;
}

.hero__copy {
  position: relative;
  z-index: 2;
  max-width: 650px;
  padding-top: 12px;
}

.hero__eyebrow {
  margin-bottom: 27px;
}

.hero__title {
  color: #f4eddf;
  font-family: var(--font-cn-serif);
  font-size: clamp(54px, 6.15vw, 98px);
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.06;
  text-shadow: 0 18px 40px rgba(0, 0, 0, 0.2);
  text-wrap: balance;
}

.hero__title em {
  color: #e4bd7d;
  font-style: normal;
  text-shadow: 0 10px 36px rgba(184, 134, 68, 0.24);
}

.hero__word {
  position: relative;
  display: inline-block;
  margin: 0 0.08em;
  color: #ecd09f;
}

.hero__word::after {
  position: absolute;
  right: 0.02em;
  bottom: -0.04em;
  left: 0.06em;
  height: 0.06em;
  border-radius: 99px;
  content: "";
  background: linear-gradient(90deg, rgba(228, 188, 123, 0.85), rgba(228, 188, 123, 0.12));
}

.hero__description {
  max-width: 500px;
  margin-top: 27px;
  color: rgba(235, 221, 200, 0.63);
  font-size: 14.5px;
  font-weight: 400;
  letter-spacing: 0.015em;
  line-height: 1.95;
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 34px;
}

.hero__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 13px;
  margin-top: 27px;
  color: rgba(231, 210, 178, 0.48);
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.035em;
}

.hero__meta span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.hero__meta i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(223, 188, 126, 0.48);
}

.hero__art {
  position: relative;
  justify-self: end;
  width: min(100%, 660px);
}

.hero__art::before {
  position: absolute;
  top: 15%;
  right: 16%;
  bottom: 15%;
  left: 16%;
  border: 1px solid rgba(218, 181, 115, 0.1);
  border-radius: 50%;
  content: "";
  pointer-events: none;
}

.hero-painting {
  position: relative;
  z-index: 1;
  margin: 0;
}

.hero-painting__frame {
  position: relative;
  aspect-ratio: 5 / 4;
  overflow: hidden;
  border: 1px solid rgba(238, 210, 159, 0.42);
  border-radius: 28px;
  background: #091710;
  box-shadow:
    0 30px 62px rgba(0, 0, 0, 0.4),
    0 0 0 6px rgba(221, 183, 116, 0.045);
}

.hero-painting__frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 72% 50%;
  filter: saturate(1.02) contrast(1.02);
}

.hero-painting__frame::after {
  position: absolute;
  inset: 0;
  content: "";
  pointer-events: none;
  background: linear-gradient(180deg, rgba(3, 10, 7, 0.1), transparent 34%, rgba(3, 10, 7, 0.3));
  box-shadow: inset 0 0 0 1px rgba(240, 213, 167, 0.16);
}

.hero-painting figcaption {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 19px;
  color: rgba(232, 209, 171, 0.42);
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.22em;
  line-height: 1;
  white-space: nowrap;
}

.hero-painting figcaption i {
  width: 48px;
  height: 1px;
  background: rgba(223, 188, 126, 0.18);
}

.ledger {
  display: grid;
  max-width: 1314px;
  grid-template-columns: repeat(4, 1fr);
  margin: 8px auto 0;
  padding: 0 6px;
  border-top: 1px solid rgba(225, 195, 146, 0.13);
  border-bottom: 1px solid rgba(225, 195, 146, 0.13);
}

.ledger__item {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 10px;
  padding: 25px 16px;
  border-right: 1px solid rgba(225, 195, 146, 0.1);
}

.ledger__item:last-child {
  border-right: 0;
}

.ledger__value {
  color: #e9c98f;
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 36px;
  font-weight: 500;
  letter-spacing: -0.02em;
  line-height: 0.9;
}

.ledger__value--range {
  font-size: 31px;
  letter-spacing: 0.02em;
}

.ledger__label {
  color: rgba(233, 214, 183, 0.5);
  font-size: 11px;
  letter-spacing: 0.08em;
}

.intro {
  max-width: 860px;
  margin: 0 auto;
  padding: 84px 48px 36px;
  text-align: center;
}

.intro h1 {
  color: #f4eddf;
  font-family: var(--font-cn-serif);
  font-size: clamp(56px, 7vw, 92px);
  font-weight: 600;
  letter-spacing: 0.06em;
  line-height: 1.05;
  text-wrap: balance;
}

.intro__lead {
  max-width: 620px;
  margin: 24px auto 0;
  color: rgba(235, 221, 200, 0.67);
  font-size: 16px;
  line-height: 1.9;
  text-wrap: balance;
}

.intro__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
  margin-top: 32px;
}

.intro__meta {
  margin: 16px 0 0;
  color: rgba(231, 210, 178, 0.46);
  font-size: 12px;
  letter-spacing: 0.03em;
}

.intro__rules {
  display: none;
  margin: 14px auto 0;
}

.tables-section {
  max-width: 1410px;
  margin: 0 auto;
  padding: 44px 48px 86px;
}

.section-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 28px;
}

.section-heading h2 {
  color: #f3ebdc;
  font-family: var(--font-cn-serif);
  font-size: clamp(31px, 3vw, 42px);
  font-weight: 600;
  letter-spacing: 0.015em;
  line-height: 1.25;
}

.refresh-button {
  color: rgba(233, 214, 183, 0.55);
  font-size: 11px;
  font-weight: 550;
}

.rooms-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.room-card {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 230px;
  flex-direction: column;
  align-items: stretch;
  gap: 15px;
  overflow: hidden;
  padding: 21px 22px 18px;
  border: 1px solid rgba(231, 208, 168, 0.13);
  border-radius: 20px;
  color: var(--ink);
  font: inherit;
  text-align: left;
  background:
    radial-gradient(100% 140% at 100% 0%, rgba(66, 128, 101, 0.14), transparent 53%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.044), transparent 44%),
    rgba(8, 23, 17, 0.64);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.045),
    0 12px 30px rgba(0, 0, 0, 0.14);
  cursor: pointer;
  transition:
    transform 220ms var(--ease-out),
    border-color 220ms ease,
    box-shadow 220ms ease,
    background 220ms ease;
  appearance: none;
}

.room-card::before {
  position: absolute;
  top: 0;
  left: 22px;
  width: 52px;
  height: 1px;
  content: "";
  background: linear-gradient(90deg, transparent, rgba(229, 188, 123, 0.72), transparent);
}

.room-card:hover {
  border-color: rgba(229, 188, 123, 0.33);
  background:
    radial-gradient(100% 140% at 100% 0%, rgba(71, 144, 112, 0.2), transparent 53%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.06), transparent 44%),
    rgba(10, 28, 21, 0.8);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.065),
    0 20px 40px rgba(0, 0, 0, 0.24);
  transform: translateY(-4px);
}

.room-card:focus-visible {
  outline: 2px solid #f0d29a;
  outline-offset: 3px;
}

.room-card__top,
.room-card__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.room-card__status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: #a7e1c5;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.09em;
}

.room-card__status i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #8ddbb6;
  box-shadow: 0 0 0 3px rgba(112, 197, 160, 0.14);
}

.room-card__timer {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: rgba(233, 214, 183, 0.44);
  font-size: 10px;
  letter-spacing: 0.025em;
  white-space: nowrap;
}

.room-card__title {
  display: block;
  overflow: hidden;
  color: #f4ebdc;
  font-family: var(--font-cn-serif);
  font-size: 25px;
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.room-card__host {
  display: flex;
  align-items: center;
  gap: 8px;
  color: rgba(233, 215, 186, 0.56);
  font-size: 11px;
}

.room-card__host-avatar {
  display: grid;
  width: 22px;
  height: 22px;
  flex: none;
  place-items: center;
  border: 1px solid rgba(231, 195, 131, 0.28);
  border-radius: 50%;
  color: #e8ca98;
  font-family: var(--font-cn-serif);
  font-size: 10px;
  background: rgba(215, 174, 107, 0.1);
}

.room-card__host-code {
  margin-left: auto;
  color: rgba(231, 207, 169, 0.3);
  font-size: 9px;
  letter-spacing: 0.13em;
}

.room-card__footer {
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid rgba(229, 204, 165, 0.09);
}

.room-card__seats {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: rgba(234, 215, 185, 0.51);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.room-card__seats b {
  color: #f0d8ae;
  font-weight: 650;
}

.room-card__seats-dots {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.room-card__seats-dots i {
  width: 13px;
  height: 5px;
  border: 1px solid rgba(232, 200, 147, 0.22);
  border-radius: 99px;
  background: transparent;
}

.room-card__seats-dots i.is-filled {
  border-color: rgba(235, 199, 135, 0.72);
  background: linear-gradient(90deg, #d6a866, #f0d5a6);
}

.room-card__enter {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: #e6bf83;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.04em;
  opacity: 0.74;
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.room-card:hover .room-card__enter {
  opacity: 1;
  transform: translateX(2px);
}

.room-card--skeleton {
  cursor: default;
  gap: 18px;
}

.room-card--skeleton:hover {
  border-color: rgba(231, 208, 168, 0.13);
  transform: none;
}

.skeleton {
  display: block;
  height: 11px;
  border-radius: 99px;
  background: linear-gradient(90deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.1), rgba(255, 255, 255, 0.045));
  background-size: 220% 100%;
  animation: shimmer 1.6s ease infinite;
}

.skeleton--short {
  width: 26%;
  height: 8px;
}

.skeleton--title {
  width: 54%;
  height: 23px;
}

.skeleton--wide {
  width: 82%;
}

.lobby-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid rgba(230, 160, 128, 0.2);
  border-radius: 14px;
  color: rgba(239, 213, 187, 0.72);
  font-size: 12px;
  background: rgba(135, 73, 44, 0.08);
}

.empty-saloon {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 28px 30px;
  border: 1px dashed rgba(230, 203, 159, 0.18);
  border-radius: 20px;
  background:
    radial-gradient(100% 130% at 0% 0%, rgba(61, 125, 98, 0.12), transparent 55%),
    rgba(8, 22, 16, 0.4);
}

.empty-saloon__mark {
  flex: none;
  opacity: 0.7;
}

.empty-saloon > div {
  flex: 1;
  min-width: 0;
}

.empty-saloon h3 {
  margin-bottom: 5px;
  color: #f0e5d3;
  font-family: var(--font-cn-serif);
  font-size: 21px;
  font-weight: 600;
}

.empty-saloon p {
  color: rgba(233, 215, 186, 0.5);
  font-size: 12px;
}

.tables-section__hint {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 18px;
  color: rgba(230, 208, 174, 0.35);
  font-size: 10px;
  letter-spacing: 0.025em;
}

.experience-section {
  display: grid;
  max-width: 1410px;
  grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
  gap: clamp(48px, 8vw, 140px);
  margin: 0 auto;
  padding: 82px 48px 104px;
  border-top: 1px solid rgba(226, 197, 148, 0.1);
}

.experience-section__intro h2 {
  margin-top: 19px;
  color: #f3ebdd;
  font-family: var(--font-cn-serif);
  font-size: clamp(33px, 3.4vw, 48px);
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.35;
}

.experience-section__intro p {
  max-width: 450px;
  margin: 22px 0 29px;
  color: rgba(234, 219, 196, 0.54);
  font-size: 13px;
  line-height: 1.9;
}

.feature-list {
  display: flex;
  flex-direction: column;
}

.feature {
  display: grid;
  grid-template-columns: 52px minmax(0, 1fr);
  gap: 20px;
  padding: 25px 0;
  border-bottom: 1px solid rgba(225, 195, 146, 0.11);
}

.feature:first-child {
  padding-top: 7px;
}

.feature:last-child {
  border-bottom: 0;
}

.feature__icon {
  display: grid;
  width: 48px;
  height: 48px;
  place-items: center;
  border: 1px solid rgba(226, 191, 130, 0.22);
  border-radius: 50%;
  color: #dfb87a;
  background: rgba(223, 183, 117, 0.055);
  box-shadow: inset 0 0 0 4px rgba(4, 14, 10, 0.2);
}

.feature__art {
  width: 32px;
  height: 32px;
  object-fit: contain;
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.32));
}

.feature__index {
  color: rgba(225, 188, 124, 0.54);
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.08em;
}

.feature h3 {
  margin: 5px 0 8px;
  color: #f1e7d6;
  font-family: var(--font-cn-serif);
  font-size: 21px;
  font-weight: 600;
  letter-spacing: 0.015em;
}

.feature p {
  color: rgba(234, 218, 194, 0.49);
  font-size: 12.5px;
  line-height: 1.85;
}

.closing {
  position: relative;
  display: flex;
  max-width: 1314px;
  flex-direction: column;
  align-items: center;
  gap: 0;
  margin: 0 auto 80px;
  padding: 66px 28px 68px;
  overflow: hidden;
  border: 1px solid rgba(226, 193, 137, 0.17);
  border-radius: 25px;
  text-align: center;
  background:
    radial-gradient(100% 150% at 50% 120%, rgba(53, 131, 99, 0.28), transparent 58%),
    radial-gradient(70% 100% at 50% -20%, rgba(190, 146, 82, 0.12), transparent 58%),
    linear-gradient(150deg, rgba(18, 42, 31, 0.9), rgba(5, 16, 11, 0.92));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.075),
    0 26px 70px rgba(0, 0, 0, 0.22);
}

.closing::before {
  position: absolute;
  inset: 10px;
  border: 1px solid rgba(228, 197, 148, 0.1);
  border-radius: 17px;
  content: "";
  pointer-events: none;
}

.closing h2 {
  margin: 17px 0 13px;
  color: #f4ebdc;
  font-family: var(--font-cn-serif);
  font-size: clamp(30px, 3.4vw, 43px);
  font-weight: 600;
  letter-spacing: 0.015em;
  line-height: 1.38;
}

.closing p {
  margin-bottom: 25px;
  color: rgba(232, 213, 181, 0.52);
  font-size: 12px;
}

.closing > * {
  position: relative;
  z-index: 1;
}

.closing__ornament {
  position: absolute;
  top: 24px;
  width: 150px;
  height: 150px;
  border: 1px solid rgba(224, 185, 123, 0.12);
  transform: rotate(45deg);
  pointer-events: none;
}

.closing__ornament--left {
  left: -94px;
}

.closing__ornament--right {
  right: -94px;
  top: auto;
  bottom: -70px;
  border-radius: 50%;
  transform: none;
}

.landing-footer {
  display: flex;
  max-width: 1410px;
  align-items: center;
  justify-content: space-between;
  gap: 26px;
  margin: 0 auto;
  padding: 26px 48px 38px;
  border-top: 1px solid rgba(225, 195, 146, 0.1);
}

.landing-footer__brand {
  display: flex;
  align-items: center;
  gap: 11px;
}

.landing-footer__brand > span {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.landing-footer__brand b {
  color: #e8d2ac;
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.14em;
}

.landing-footer__brand small {
  color: rgba(232, 211, 176, 0.4);
  font-size: 9px;
  letter-spacing: 0.12em;
}

.landing-footer__note {
  color: rgba(231, 210, 177, 0.35);
  font-size: 10px;
  text-align: center;
}

.landing-footer__note a {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 8px;
  color: rgba(229, 191, 130, 0.64);
  text-decoration: underline;
  text-decoration-color: rgba(229, 191, 130, 0.25);
  text-underline-offset: 3px;
}

.landing-footer__copyright {
  color: rgba(231, 210, 177, 0.3);
  font-size: 9px;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

/* Shared inline form pieces for the lobby dialogs. */
.form-stack {
  display: flex;
  flex-direction: column;
  gap: 19px;
}

.field {
  display: block;
  min-width: 0;
}

.segmented {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 4px;
  border: 1px solid rgba(230, 203, 156, 0.1);
  border-radius: 15px;
  background: rgba(2, 11, 7, 0.35);
}

.segmented__item {
  display: flex;
  min-height: 48px;
  align-items: baseline;
  justify-content: center;
  gap: 3px;
  border: 1px solid transparent;
  border-radius: 11px;
  color: rgba(236, 219, 192, 0.56);
  font: inherit;
  background: transparent;
  cursor: pointer;
  transition:
    border-color 180ms ease,
    background 180ms ease,
    color 180ms ease,
    transform 180ms ease;
}

.segmented__item b {
  font-family: "Cormorant Garamond", Georgia, serif;
  font-size: 25px;
  font-weight: 600;
  line-height: 1;
}

.segmented__item small {
  font-size: 10px;
  font-weight: 550;
}

.segmented__item:hover {
  color: #f3e7d2;
  background: rgba(255, 255, 255, 0.035);
}

.segmented__item.is-active {
  border-color: rgba(226, 190, 129, 0.38);
  color: #f1d9b0;
  background:
    linear-gradient(145deg, rgba(230, 193, 130, 0.16), rgba(230, 193, 130, 0.05));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
}

.segmented__item:focus-visible {
  outline: 2px solid #efd199;
  outline-offset: 2px;
}

.switch-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 3px 0 0;
}

.switch-row__title {
  display: block;
  margin-bottom: 3px;
  color: #f0e4d0;
  font-size: 12px;
  font-weight: 600;
}

.switch-row__hint {
  display: block;
  color: rgba(233, 215, 185, 0.4);
  font-size: 10.5px;
  line-height: 1.55;
}

.switch {
  position: relative;
  width: 45px;
  height: 25px;
  flex: none;
  padding: 0;
  border: 1px solid rgba(232, 208, 168, 0.18);
  border-radius: 99px;
  background: rgba(2, 10, 7, 0.5);
  cursor: pointer;
  transition:
    background 180ms ease,
    border-color 180ms ease;
}

.switch span {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: rgba(235, 220, 193, 0.56);
  box-shadow: 0 2px 5px rgba(0, 0, 0, 0.3);
  transition:
    transform 200ms var(--ease-out),
    background 180ms ease;
}

.switch.is-on {
  border-color: rgba(227, 187, 119, 0.5);
  background: rgba(192, 143, 76, 0.38);
}

.switch.is-on span {
  background: #f2dab1;
  transform: translateX(20px);
}

.form-error {
  margin: -4px 0 0;
  padding: 10px 12px;
  border: 1px solid rgba(238, 138, 150, 0.22);
  border-radius: 11px;
  color: #f6b2ba;
  font-size: 12px;
  line-height: 1.55;
  background: rgba(162, 50, 65, 0.1);
}

.code-row {
  display: flex;
  gap: 9px;
}

.code-row .btn {
  flex: none;
  min-height: 48px;
  border-radius: 14px;
  padding: 0 17px;
}

.code-input {
  flex: 1;
  font-family: "Cormorant Garamond", var(--font-sans);
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.code-input::placeholder {
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 450;
  letter-spacing: 0.02em;
}

.join-preview {
  position: relative;
  padding: 17px 18px 14px;
  border: 1px solid rgba(227, 197, 146, 0.17);
  border-radius: 16px;
  background:
    radial-gradient(100% 140% at 100% 0%, rgba(56, 139, 105, 0.16), transparent 55%),
    rgba(3, 14, 9, 0.38);
}

.join-preview__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}

.join-preview__label {
  color: rgba(222, 188, 130, 0.65);
  font-size: 9px;
  font-weight: 650;
  letter-spacing: 0.1em;
}

.join-preview h3 {
  margin: 5px 0 3px;
  color: #f3e7d3;
  font-family: var(--font-cn-serif);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.3;
}

.join-preview p {
  color: rgba(232, 215, 186, 0.48);
  font-size: 11px;
}

.join-preview__seats {
  display: flex;
  flex: none;
  gap: 5px;
  padding-top: 4px;
}

.join-preview__seats span {
  width: 10px;
  height: 10px;
  border: 1px solid rgba(228, 197, 142, 0.24);
  border-radius: 50%;
}

.join-preview__seats span.is-filled {
  border-color: rgba(230, 192, 125, 0.7);
  background: #dab374;
  box-shadow: 0 0 0 2px rgba(218, 179, 116, 0.1);
}

.join-preview__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  padding-top: 11px;
  border-top: 1px solid rgba(228, 203, 161, 0.09);
  color: rgba(234, 215, 183, 0.54);
  font-size: 10px;
}

.join-preview__meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.join-preview__meta span:last-child {
  color: #9ed7bd;
}

.join-preview__blocked {
  margin-top: 11px;
  padding-top: 10px;
  border-top: 1px solid rgba(228, 203, 161, 0.09);
  color: #e8bb8c !important;
  line-height: 1.65;
}

.join-preview--empty {
  display: flex;
  align-items: center;
  gap: 11px;
  color: rgba(232, 214, 185, 0.38);
  font-size: 11px;
  line-height: 1.65;
}

.is-spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes shimmer {
  to {
    background-position: -220% 0;
  }
}

@media (max-width: 1140px) {
  .landing-nav,
  .intro,
  .hero,
  .tables-section,
  .experience-section,
  .landing-footer {
    padding-right: 32px;
    padding-left: 32px;
  }

  .landing-nav__links {
    gap: 22px;
    margin-right: 8px;
  }

  .hero__title {
    font-size: clamp(50px, 6vw, 78px);
  }

  .rooms-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .experience-section {
    gap: 54px;
  }
}

@media (max-width: 960px) {
  .landing-nav {
    height: 80px;
  }

  .landing-nav__links {
    display: none;
  }

  .landing-nav__actions {
    margin-left: auto;
  }

  .intro {
    padding: 60px 32px 28px;
  }

  .intro__rules {
    display: inline-flex;
  }

  .hero {
    min-height: 0;
    grid-template-columns: 1fr;
    padding-top: 42px;
    padding-bottom: 28px;
  }

  .hero__copy {
    max-width: 690px;
    padding-top: 0;
  }

  .hero__title {
    font-size: clamp(52px, 9.2vw, 86px);
  }

  .hero__art {
    width: min(100%, 520px);
    justify-self: center;
    margin-top: 4px;
  }

  .ledger {
    margin: 20px 32px 0;
  }

  .experience-section {
    grid-template-columns: 1fr;
    gap: 42px;
  }

  .experience-section__intro p {
    max-width: 560px;
  }

  .feature-list {
    max-width: 660px;
  }
}

@media (max-width: 700px) {
  .landing-nav,
  .intro,
  .hero,
  .tables-section,
  .experience-section,
  .landing-footer {
    padding-right: 20px;
    padding-left: 20px;
  }

  .landing-nav {
    height: 75px;
    gap: 14px;
  }

  .brand {
    gap: 9px;
  }

  .brand__copy b {
    font-size: 16px;
    letter-spacing: 0.09em;
  }

  .brand__copy small {
    font-size: 8px;
    letter-spacing: 0.25em;
  }

  .landing-nav__github {
    display: none;
  }

  .resume-pill {
    padding: 0 11px;
  }

  .intro {
    padding: 44px 20px 22px;
  }

  .intro h1 {
    font-size: clamp(46px, 15vw, 64px);
  }

  .intro__lead {
    margin-top: 18px;
    font-size: 14px;
    line-height: 1.85;
  }

  .intro__actions {
    flex-direction: column;
    align-items: stretch;
    max-width: 320px;
    margin: 26px auto 0;
  }

  .intro__meta {
    margin-top: 14px;
    font-size: 11px;
  }

  .hero {
    gap: 6px;
    padding-top: 32px;
    padding-bottom: 30px;
  }

  .hero__eyebrow {
    margin-bottom: 21px;
    font-size: 8.5px;
    letter-spacing: 0.18em;
  }

  .hero__title {
    font-size: clamp(45px, 12.4vw, 62px);
    line-height: 1.09;
  }

  .hero__description {
    margin-top: 20px;
    font-size: 13px;
    line-height: 1.85;
  }

  .hero__actions {
    margin-top: 26px;
    gap: 9px;
  }

  .hero__actions .btn {
    flex: 1 1 auto;
  }

  .hero__meta {
    margin-top: 20px;
    gap: 9px;
    font-size: 10px;
  }

  .hero__meta i {
    display: none;
  }

  .hero__meta span {
    flex: 1 1 100%;
  }

  .hero__art {
    width: min(100%, 390px);
    margin-top: 0;
  }

  .ledger {
    grid-template-columns: repeat(2, 1fr);
    margin: 10px 20px 0;
  }

  .ledger__item {
    justify-content: flex-start;
    gap: 8px;
    padding: 17px 10px;
  }

  .ledger__item:nth-child(2) {
    border-right: 0;
  }

  .ledger__item:nth-child(-n + 2) {
    border-bottom: 1px solid rgba(225, 195, 146, 0.1);
  }

  .ledger__value {
    font-size: 29px;
  }

  .ledger__value--range {
    font-size: 25px;
  }

  .ledger__label {
    font-size: 10px;
  }

  .tables-section {
    padding-top: 48px;
    padding-bottom: 60px;
  }

  .section-heading {
    align-items: flex-start;
    margin-bottom: 21px;
  }

  .section-heading h2 {
    margin-top: 9px;
    font-size: 29px;
  }

  .refresh-button {
    margin-top: 20px;
    padding-right: 7px;
    padding-left: 7px;
    font-size: 0;
  }

  .refresh-button svg {
    width: 16px;
    height: 16px;
  }

  .rooms-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }

  .room-card {
    min-height: 207px;
    padding: 18px 18px 15px;
    border-radius: 17px;
  }

  .room-card__title {
    font-size: 23px;
  }

  .empty-saloon {
    flex-direction: column;
    align-items: flex-start;
    gap: 15px;
    padding: 24px 21px;
  }

  .empty-saloon .btn {
    width: 100%;
  }

  .tables-section__hint {
    align-items: flex-start;
    line-height: 1.55;
  }

  .tables-section__hint svg {
    flex: none;
    margin-top: 2px;
  }

  .experience-section {
    padding-top: 52px;
    padding-bottom: 60px;
    gap: 31px;
  }

  .experience-section__intro h2 {
    margin-top: 14px;
    font-size: 32px;
  }

  .experience-section__intro p {
    margin: 17px 0 23px;
    font-size: 12.5px;
  }

  .feature {
    grid-template-columns: 39px minmax(0, 1fr);
    gap: 13px;
    padding: 19px 0;
  }

  .feature__icon {
    width: 37px;
    height: 37px;
  }

  .feature__icon svg {
    width: 18px;
    height: 18px;
  }

  .feature h3 {
    margin-top: 3px;
    font-size: 18px;
  }

  .closing {
    margin: 0 20px 48px;
    padding: 48px 24px;
    border-radius: 21px;
  }

  .closing h2 {
    font-size: 30px;
  }

  .closing p {
    font-size: 11px;
    line-height: 1.7;
  }

  .landing-footer {
    flex-direction: column;
    align-items: flex-start;
    gap: 17px;
    padding-top: 21px;
  }

  .landing-footer__note {
    text-align: left;
    line-height: 1.75;
  }

  .form-stack {
    gap: 16px;
  }

  .segmented__item {
    min-height: 44px;
  }

  .segmented__item b {
    font-size: 22px;
  }

  .join-preview {
    padding: 14px;
  }

  .join-preview h3 {
    font-size: 20px;
  }

  .code-row .btn {
    padding: 0 13px;
  }
}

/* Cover entry */
.landing {
  overflow-x: hidden;
  overflow-y: auto;
  background: #001111;
}

.entry {
  position: relative;
  z-index: 1;
  display: flex;
  min-height: 100dvh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0;
  text-align: center;
}

.entry__sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  white-space: nowrap;
  border: 0;
  clip: rect(0 0 0 0);
}

.entry__cover {
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: calc(100dvh - 100px);
  object-fit: contain;
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.26);
}

.entry__bar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 22px;
  width: 100%;
  padding: 14px 24px 16px;
}

.entry__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  width: auto;
  margin-top: 0;
}

.entry__btn {
  width: auto;
  min-width: 154px;
  min-height: 46px;
  padding: 0 24px;
  overflow: visible;
  border: 1px solid rgba(236, 218, 188, 0.2);
  border-radius: 10px;
  color: #f0e7d8;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.08em;
  background: rgba(255, 255, 255, 0.025);
  box-shadow: none;
}

.entry__btn:hover {
  border-color: rgba(236, 218, 188, 0.36);
  background: rgba(255, 255, 255, 0.06);
  transform: none;
}

.entry__btn--primary {
  border-color: transparent;
  color: #142016;
  background: #d9b678;
}

.entry__btn--primary:hover {
  background: #e6c58b;
}

.entry__btn:active {
  transform: translateY(1px);
}

.entry__links {
  display: flex;
  align-items: center;
  gap: 18px;
}

.entry__link {
  padding: 4px 0;
  border: 0;
  color: rgba(236, 222, 199, 0.62);
  font: inherit;
  font-size: 12.5px;
  font-weight: 550;
  letter-spacing: 0.03em;
  text-decoration: none;
  background: none;
  cursor: pointer;
  transition: color 160ms ease;
}

.entry__link:hover {
  color: #f2e6d2;
}

.public-rooms {
  position: relative;
  z-index: 1;
  width: min(100%, 840px);
  margin: 0 auto;
  padding: 0 24px 64px;
}

.public-rooms__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.public-rooms__head h2 {
  margin: 0;
  color: #e8dcc6;
  font-family: var(--font-cn-serif);
  font-size: 24px;
  font-weight: 500;
  letter-spacing: 0.04em;
}

.public-rooms__refresh {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border: 1px solid rgba(236, 218, 188, 0.16);
  border-radius: 50%;
  color: rgba(236, 218, 188, 0.68);
  background: transparent;
  cursor: pointer;
}

.public-rooms__refresh:hover {
  border-color: rgba(236, 218, 188, 0.34);
  color: #f5ead8;
}

.public-rooms__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.public-room {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 18px;
  border: 1px solid rgba(236, 218, 188, 0.12);
  border-radius: 12px;
  color: #f0e6d5;
  font: inherit;
  text-align: left;
  background: rgba(255, 255, 255, 0.025);
  cursor: pointer;
}

.public-room:hover {
  border-color: rgba(236, 218, 188, 0.3);
  background: rgba(255, 255, 255, 0.05);
}

.public-room__copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 5px;
}

.public-room__title {
  overflow: hidden;
  font-family: var(--font-cn-serif);
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.public-room__meta {
  color: rgba(233, 218, 194, 0.5);
  font-size: 12.5px;
}

.public-room__enter {
  flex: none;
  color: #dfbd84;
  font-size: 13px;
  font-weight: 600;
}

@media (max-width: 700px) {
  .entry__bar {
    flex-direction: column;
    gap: 12px;
    padding: 12px 20px 18px;
  }

  .entry__actions {
    flex-direction: column;
    width: 100%;
    max-width: 280px;
  }

  .entry__btn {
    width: 100%;
  }

  .public-rooms {
    padding: 0 18px 48px;
  }
}
</style>
