<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  Activity,
  Check,
  Clock,
  Copy,
  Crown,
  Gem as GemGlyph,
  Link2,
  LoaderCircle,
  Lock,
  LogOut,
  MessageCircle,
  Plus,
  ScrollText,
  Send,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-vue-next';
import type { Card, GameView, GemColor, PlayerView, SessionInfo, TokenColor } from '@shared/types';
import { GEM_LABELS, MAX_RESERVED } from '@shared/engine';
import BrandMark from '@/components/BrandMark.vue';
import CardActionModal from '@/components/CardActionModal.vue';
import DiscardModal from '@/components/DiscardModal.vue';
import EndGameModal from '@/components/EndGameModal.vue';
import GameCard from '@/components/GameCard.vue';
import GameRules from '@/components/GameRules.vue';
import GemIcon from '@/components/GemIcon.vue';
import InviteGate from '@/components/InviteGate.vue';
import ModalShell from '@/components/ModalShell.vue';
import NobleCard from '@/components/NobleCard.vue';
import NobleChoiceModal from '@/components/NobleChoiceModal.vue';
import PlayerAvatar from '@/components/PlayerAvatar.vue';
import PlayerCard from '@/components/PlayerCard.vue';
import PlayerDetailModal from '@/components/PlayerDetailModal.vue';
import TimerRing from '@/components/TimerRing.vue';
import WaitingRoom from '@/components/WaitingRoom.vue';
import { ApiRequestError, joinRoom, previewRoom, type RoomPreview } from '@/lib/api';
import { playSound } from '@/lib/audio';
import {
  attachGame,
  connection,
  detachGame,
  preferences,
  reconnectHere,
  sendAction,
  sendChat,
  sendGameMessage,
  updatePreference,
} from '@/lib/gameSession';
import {
  clearSession,
  getPlayerName,
  getSession,
  rememberPlayerName,
  saveSession,
} from '@/lib/storage';
import { notify } from '@/lib/toast';
import { GEM_META, GEM_ORDER, QUICK_CHATS, ROMAN, formatTime, seatAccent } from '@/lib/ui';

const route = useRoute();
const router = useRouter();
const code = computed(() => String(route.params.code ?? '').toUpperCase());
const validCode = computed(() => /^[A-Z0-9]{5}$/.test(code.value));

const sessionState = ref<SessionInfo | null>(getSession(code.value));

const preview = ref<RoomPreview | null>(null);
const previewLoading = ref(!sessionState.value);
const previewError = ref('');
const gateError = ref('');
const gateJoining = ref(false);

const state = computed<GameView | null>(() => connection.state);
const phase = computed(() => state.value?.phase ?? 'waiting');
const currentPlayer = computed<PlayerView | null>(
  () => state.value?.players[state.value.turn] ?? null,
);
const me = computed<PlayerView | null>(
  () => state.value?.players.find((player) => player.id === connection.you) ?? null,
);
const opponents = computed(
  () => state.value?.players.filter((player) => player.id !== connection.you) ?? [],
);
const online = computed(() => connection.connected && connection.authenticated);
const isHost = computed(() => !!state.value && state.value.hostId === connection.you);
const myTurn = computed(() => phase.value === 'playing' && currentPlayer.value?.id === connection.you);
const pendingForMe = computed(() =>
  state.value?.pending && state.value.pending.playerId === connection.you ? state.value.pending : null,
);
const canAct = computed(
  () => phase.value === 'playing' && myTurn.value && online.value && !state.value?.pending,
);
const blockedReason = computed(() => {
  if (!online.value) return '连接中断，正在重连牌桌…';
  if (phase.value === 'finished') return '对局已经结束';
  if (phase.value === 'waiting') return '等待房主开始对局';
  if (!myTurn.value) return `等待 ${currentPlayer.value?.name ?? '其他玩家'} 行动`;
  if (state.value?.pending?.type === 'discard') return '请先归还多余的宝石';
  if (state.value?.pending?.type === 'noble') return '请先选择一位贵族';
  return '';
});
const boardPrompt = computed(() => {
  if (phase.value === 'finished') return '对局已落幕 · 这一晚的故事已经写完';
  if (!online.value) return '正在重新连接牌桌…';
  if (pendingForMe.value?.type === 'discard') return '请先归还多余的宝石';
  if (pendingForMe.value?.type === 'noble') return '请选择一位贵族';
  if (myTurn.value) return '轮到你了 · 请选择这一回合的行动';
  return `等待 ${currentPlayer.value?.name ?? '其他玩家'} 行动中`;
});
const boardEyebrow = computed(() => {
  if (phase.value === 'finished') return 'The Finale';
  if (state.value?.endgame) return 'The Final Round';
  return 'The Table';
});
const pendingNobles = computed(() => {
  if (!state.value || pendingForMe.value?.type !== 'noble') return [];
  const choices = new Set(pendingForMe.value.choices);
  return state.value.nobles.filter((noble) => choices.has(noble.id));
});
const actionTier = computed<1 | 2 | 3 | null>(
  () => selectedCard.value?.card.tier ?? deckTier.value,
);
const deckBlockedReason = computed(() => {
  if (blockedReason.value) return blockedReason.value;
  if (!deckTier.value) return '';
  if ((state.value?.deckCounts[deckTier.value] ?? 0) <= 0) return '这一等级的牌堆已经空了';
  if ((me.value?.reservedCount ?? 0) >= MAX_RESERVED) return '你的留牌位已满（3 / 3）';
  return '';
});

const selectedCard = ref<{ card: Card; source: 'market' | 'reserved' } | null>(null);
const deckTier = ref<1 | 2 | 3 | null>(null);
const actionModalOpen = computed(() => !!selectedCard.value || deckTier.value !== null);
const actionMode = computed<'card' | 'deck'>(() => (selectedCard.value ? 'card' : 'deck'));
const actionSource = computed<'market' | 'reserved' | 'deck'>(
  () => selectedCard.value?.source ?? 'deck',
);

const detailPlayerId = ref<string | null>(null);
const detailPlayer = computed<PlayerView | null>(
  () => state.value?.players.find((player) => player.id === detailPlayerId.value) ?? null,
);
const detailSelf = computed(() => detailPlayer.value?.id === connection.you);

const rulesOpen = ref(false);
const settingsOpen = ref(false);
const leaveOpen = ref(false);
const endDismissed = ref(false);
const endOpen = computed(() => phase.value === 'finished' && !endDismissed.value);
const copied = ref(false);
let copiedTimer: number | null = null;

const sideTab = ref<'activity' | 'chat'>('activity');
const sideOpen = ref(false);
const chatText = ref('');
const unreadChats = ref(0);
const chatList = ref<HTMLElement | null>(null);
const logList = ref<HTMLElement | null>(null);
const knownChatIds = new Set<string>();
let chatInitialized = false;
const chatVisible = computed(() => sideTab.value === 'chat' && sideOpen.value);

const marketOrder = [3, 2, 1] as const;
const marketSlots = [0, 1, 2, 3] as const;
const TIER_NAMES: Record<1 | 2 | 3, string> = { 1: '初阶', 2: '名家', 3: '传奇' };

const gemSelection = reactive<Record<GemColor, number>>({
  white: 0,
  blue: 0,
  green: 0,
  red: 0,
  black: 0,
});
const selectedGemTotal = computed(() =>
  GEM_ORDER.reduce((sum, color) => sum + gemSelection[color], 0),
);
const selectedGemColors = computed(() => GEM_ORDER.filter((color) => gemSelection[color] > 0));
const availableGemColors = computed(() =>
  GEM_ORDER.filter((color) => (state.value?.bank[color] ?? 0) > 0),
);
const gemValidation = computed<{ valid: boolean; message: string }>(() => {
  const bank = state.value?.bank;
  if (!bank) return { valid: false, message: '' };
  const total = selectedGemTotal.value;
  const colors = selectedGemColors.value;
  if (total === 0) {
    return {
      valid: false,
      message: '选 3 种不同宝石，或同色 2 枚（库存≥4 枚）',
    };
  }
  if (colors.length === 3) {
    const valid = colors.every((color) => gemSelection[color] === 1);
    return { valid, message: valid ? '将拿取三枚不同颜色的宝石' : '拿取三色宝石时，每种只能拿 1 枚' };
  }
  if (colors.length === 2) {
    const valid =
      colors.every((color) => gemSelection[color] === 1) && availableGemColors.value.length <= 2;
    return {
      valid,
      message: valid ? '银行只余两种颜色，可以各拿一枚' : '银行还有三种以上宝石，请拿三枚不同颜色',
    };
  }
  const color = colors[0];
  const count = gemSelection[color];
  if (count === 2) {
    const valid = bank[color] >= 4;
    return {
      valid,
      message: valid ? `将拿取 2 枚${GEM_META[color].label}` : `该颜色只剩 ${bank[color]} 枚，不能一次拿 2 枚`,
    };
  }
  if (availableGemColors.value.length === 1 && bank[color] < 4) {
    return { valid: true, message: '银行只余一种颜色，可以拿 1 枚' };
  }
  return { valid: false, message: '再选两种不同颜色，或取消后改为同色 2 枚' };
});
const bankHint = computed(() => {
  if (!online.value || blockedReason.value) return blockedReason.value || '正在连接牌桌…';
  if (!canAct.value && selectedGemTotal.value === 0) return blockedReason.value;
  return gemValidation.value.message;
});
const selectionHeld = computed(() =>
  GEM_ORDER.some((color) => gemSelection[color] > 0),
);

const emptyReservedSlots = computed(() =>
  Math.max(0, MAX_RESERVED - (me.value?.reservedCount ?? 0)),
);

function seatFor(playerId: string): number {
  return state.value?.players.find((player) => player.id === playerId)?.seat ?? 0;
}

function nobleMet(noble: { requirement: Partial<Record<GemColor, number>> }): boolean {
  const bonuses = me.value?.bonuses;
  if (!bonuses) return false;
  return GEM_ORDER.every((color) => (bonuses[color] ?? 0) >= (noble.requirement[color] ?? 0));
}

async function loadPreview(): Promise<void> {
  if (!validCode.value) return;
  previewLoading.value = true;
  previewError.value = '';
  try {
    preview.value = await previewRoom(code.value);
  } catch (error) {
    preview.value = null;
    previewError.value =
      error instanceof ApiRequestError && error.status === 404
        ? '没有找到这个房间。请核对邀请链接，或回到大厅另开一桌。'
        : error instanceof Error
          ? error.message
          : '暂时无法查看牌桌，请稍后再试。';
  } finally {
    previewLoading.value = false;
  }
}

const gateBlockedMessage = computed(() => {
  if (connection.fatalMessage.includes('移出')) return connection.fatalMessage;
  const room = preview.value;
  if (!room) return '';
  if (room.phase === 'playing') return '这场牌局已经开始。只有原座位的玩家，才能通过自己的设备重返牌局。';
  if (room.phase === 'finished') return '这场牌局已经结束，请回到大厅另开一桌。';
  if (room.playerCount >= room.maxPlayers) return '这张牌桌已经座无虚席。回到大厅看看其他牌桌吧。';
  return '';
});
const gateNotice = computed(() =>
  connection.fatal && connection.fatalMessage && !gateBlockedMessage.value ? connection.fatalMessage : '',
);

async function joinFromGate(name: string): Promise<void> {
  if (gateJoining.value) return;
  gateError.value = '';
  if (!name) {
    gateError.value = '先留下你的称呼，牌桌会记住它。';
    return;
  }
  if (Array.from(name).length > 16) {
    gateError.value = '昵称请控制在 16 个字以内。';
    return;
  }
  gateJoining.value = true;
  try {
    const session = await joinRoom(code.value, name);
    saveSession(session);
    rememberPlayerName(session.name);
    sessionState.value = session;
    preview.value = null;
    gateError.value = '';
    attachGame(session);
    notify('入席成功，牌桌见。', 'success');
  } catch (error) {
    gateError.value = error instanceof Error ? error.message : '入席失败，请稍后再试。';
    if (error instanceof ApiRequestError && ['ROOM_FULL', 'ROOM_LOCKED'].includes(error.code ?? '')) {
      void loadPreview();
    }
  } finally {
    gateJoining.value = false;
  }
}

function openMarketCard(card: Card): void {
  deckTier.value = null;
  selectedCard.value = { card, source: 'market' };
  playSound('tap');
}

function openReservedCard(card: Card): void {
  deckTier.value = null;
  selectedCard.value = { card, source: 'reserved' };
  playSound('tap');
}

function openDeck(tier: 1 | 2 | 3): void {
  if ((state.value?.deckCounts[tier] ?? 0) <= 0) return;
  selectedCard.value = null;
  deckTier.value = tier;
  playSound('tap');
}

function closeActionModal(): void {
  selectedCard.value = null;
  deckTier.value = null;
}

function handleBuy(card: Card, source: 'market' | 'reserved'): void {
  if (!canAct.value) return;
  if (sendAction({ type: 'buy', cardId: card.id, source })) {
    playSound('buy');
    closeActionModal();
  }
}

function handleReserve(card: Card): void {
  if (!canAct.value) return;
  if (sendAction({ type: 'reserve', tier: card.tier, cardId: card.id })) {
    playSound('reserve');
    closeActionModal();
  }
}

function handleReserveBlind(tier: 1 | 2 | 3): void {
  if (!canAct.value) return;
  if (sendAction({ type: 'reserve', tier, cardId: null })) {
    playSound('reserve');
    closeActionModal();
  }
}

function clearGemSelection(): void {
  for (const color of GEM_ORDER) gemSelection[color] = 0;
}

function toggleGem(color: GemColor): void {
  if (!canAct.value) return;
  const current = gemSelection[color];
  const colors = selectedGemColors.value;
  if (current === 2) {
    gemSelection[color] = 0;
    playSound('tap');
    return;
  }
  if (current === 1) {
    if (colors.length === 1) {
      if ((state.value?.bank[color] ?? 0) >= 4) {
        gemSelection[color] = 2;
        playSound('select');
      } else {
        notify('该颜色库存不足 4 枚，不能一次拿 2 枚。', 'warning');
      }
    } else {
      gemSelection[color] = 0;
      playSound('tap');
    }
    return;
  }
  if (colors.some((selected) => gemSelection[selected] === 2)) {
    notify('同色两枚已是完整的一次拿取；先取消它，再换其他颜色。', 'info');
    return;
  }
  if (colors.length >= 3) {
    notify('已选满三种颜色，点击已选中的宝石可以取消。', 'info');
    return;
  }
  gemSelection[color] = 1;
  playSound('select');
}

function confirmTake(): void {
  if (!canAct.value || !gemValidation.value.valid) return;
  const tokens: Partial<Record<GemColor, number>> = {};
  for (const color of GEM_ORDER) {
    if (gemSelection[color] > 0) tokens[color] = gemSelection[color];
  }
  if (sendAction({ type: 'take', tokens })) {
    playSound('gem');
    clearGemSelection();
  }
}

function handleDiscard(tokens: Partial<Record<TokenColor, number>>): void {
  if (sendAction({ type: 'discard', tokens })) playSound('gem');
}

function handleChooseNoble(nobleId: string): void {
  if (sendAction({ type: 'noble', nobleId })) playSound('noble');
}

function inspectPlayer(player: PlayerView): void {
  detailPlayerId.value = player.id;
  playSound('tap');
}

function startFromLobby(): void {
  if (!online.value) return;
  sendGameMessage({ type: 'start' });
  playSound('tap');
}

function addBot(): void {
  if (!online.value) return;
  sendGameMessage({ type: 'add-bot' });
  playSound('tap');
}

function kickPlayer(playerId: string): void {
  if (!online.value) return;
  sendGameMessage({ type: 'kick', playerId });
  playSound('tap');
}

async function copyInvite(): Promise<void> {
  const url = `${window.location.origin}/table/${code.value}`;
  let done = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      done = true;
    }
  } catch {
    done = false;
  }
  if (!done) {
    try {
      const input = document.createElement('textarea');
      input.value = url;
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      input.select();
      done = document.execCommand('copy');
      document.body.removeChild(input);
    } catch {
      done = false;
    }
  }
  if (done) {
    copied.value = true;
    notify('邀请链接已复制，递给朋友们吧。', 'success');
    playSound('tap');
    if (copiedTimer !== null) window.clearTimeout(copiedTimer);
    copiedTimer = window.setTimeout(() => {
      copied.value = false;
    }, 1800);
  } else {
    notify(`复制失败，请手动分享房间码 ${code.value}`, 'warning');
  }
}

function exitToLobby(): void {
  detachGame();
  void router.push('/');
}

function confirmLeave(): void {
  leaveOpen.value = false;
  if (phase.value === 'waiting') {
    sendGameMessage({ type: 'leave' });
    clearSession(code.value);
    window.setTimeout(() => {
      detachGame();
      void router.push('/');
    }, 90);
  } else {
    // The seat stays reserved on the server. The session is kept so the
    // player can return through the invite link or the lobby resume button.
    detachGame();
    void router.push('/');
  }
}

function leaveFromFinale(): void {
  endDismissed.value = true;
  detachGame();
  void router.push('/');
}

function rematch(): void {
  if (!online.value) return;
  sendGameMessage({ type: 'rematch' });
  playSound('tap');
}

function closeSidePanel(): void {
  sideOpen.value = false;
}

async function scrollChat(): Promise<void> {
  await nextTick();
  if (chatList.value) chatList.value.scrollTop = chatList.value.scrollHeight;
}

async function scrollLogs(): Promise<void> {
  await nextTick();
  if (logList.value) logList.value.scrollTop = logList.value.scrollHeight;
}

function selectSideTab(tab: 'activity' | 'chat'): void {
  sideTab.value = tab;
  sideOpen.value = true;
  if (tab === 'chat') {
    unreadChats.value = 0;
    void scrollChat();
  } else {
    void scrollLogs();
  }
}

function openChatPanel(): void {
  selectSideTab('chat');
  playSound('tap');
}

function openActivityPanel(): void {
  selectSideTab('activity');
  playSound('tap');
}

function syncChats(): void {
  const chats = state.value?.chats ?? [];
  if (!chatInitialized) {
    if (state.value) {
      chats.forEach((chat) => knownChatIds.add(chat.id));
      chatInitialized = true;
      if (chatVisible.value) void scrollChat();
    }
    return;
  }
  let fresh = 0;
  for (const chat of chats) {
    if (knownChatIds.has(chat.id)) continue;
    knownChatIds.add(chat.id);
    if (chat.playerId !== connection.you) fresh += 1;
  }
  if (fresh > 0 && !chatVisible.value) unreadChats.value += fresh;
  if (chatVisible.value) {
    unreadChats.value = 0;
    void scrollChat();
  }
}

function submitChat(): void {
  const text = chatText.value.trim();
  if (!text) return;
  if (sendChat(text)) {
    chatText.value = '';
    playSound('tap');
  }
}

function quickChat(text: string): void {
  if (sendChat(text)) playSound('tap');
}

function toggleSound(): void {
  updatePreference('sound', !preferences.sound);
  playSound('tap');
}

function toggleMotion(): void {
  updatePreference('motion', !preferences.motion);
}

function selectEndReview(): void {
  endDismissed.value = true;
  playSound('tap');
}

function closeAllOnFinish(): void {
  closeActionModal();
  detailPlayerId.value = null;
  leaveOpen.value = false;
  settingsOpen.value = false;
  rulesOpen.value = false;
  sideOpen.value = false;
}

watch(
  () => connection.fatal,
  async (fatal) => {
    if (!fatal) return;
    const stored = getSession(code.value);
    if (!stored) sessionState.value = null;
    if (!stored) await loadPreview();
  },
);

watch(
  () => gemValidation.value.valid,
  () => {
    // Kept as a computed dependency hook for the take button.
  },
);

watch(canAct, (allowed) => {
  if (!allowed) clearGemSelection();
});

watch(phase, (next, previous) => {
  if (previous === 'waiting' && next === 'playing') {
    notify(`牌局开始，${currentPlayer.value?.name ?? '第一位宾客'} 先手。`, 'success');
    unreadChats.value = 0;
    sideTab.value = 'activity';
    sideOpen.value = false;
    void scrollLogs();
  }
  if (next === 'playing' && previous === 'finished') {
    notify('新的一局开始了，愿宝石与好运都站在你这边。', 'success');
    unreadChats.value = 0;
    sideTab.value = 'activity';
    sideOpen.value = false;
    void scrollLogs();
  }
  if (next === 'playing') endDismissed.value = false;
  if (next === 'finished') {
    endDismissed.value = false;
    closeAllOnFinish();
  }
});

watch(
  () => state.value?.chats.map((chat) => chat.id).join('|') ?? '',
  syncChats,
  { immediate: true },
);

watch(
  () => state.value?.logs.map((log) => log.id).join('|') ?? '',
  () => {
    if (sideTab.value === 'activity' && sideOpen.value) void scrollLogs();
  },
);

watch(
  () =>
    [
      ...(state.value?.market[1].map((card) => card.id) ?? []),
      ...(state.value?.market[2].map((card) => card.id) ?? []),
      ...(state.value?.market[3].map((card) => card.id) ?? []),
      ...(me.value?.reserved.map((card) => card.id) ?? []),
    ].join('|'),
  () => {
    const selected = selectedCard.value;
    if (!selected || !state.value) return;
    if (selected.source === 'market') {
      const exists = marketOrder.some((tier) =>
        state.value?.market[tier].some((card) => card.id === selected.card.id),
      );
      if (!exists) closeActionModal();
    } else if (!me.value?.reserved.some((card) => card.id === selected.card.id)) {
      closeActionModal();
    }
  },
);

onMounted(async () => {
  if (!validCode.value) {
    notify('房间码格式不正确，已为你返回大厅。', 'error');
    await router.replace('/');
    return;
  }
  const session = getSession(code.value);
  if (session) {
    sessionState.value = session;
    attachGame(session);
  } else {
    sessionState.value = null;
    await loadPreview();
  }
});

onBeforeUnmount(() => {
  if (copiedTimer !== null) window.clearTimeout(copiedTimer);
  detachGame();
});
</script>

<template>
  <div class="table-view">
    <InviteGate
      v-if="!sessionState"
      :code="code"
      :preview="preview"
      :preview-loading="previewLoading"
      :preview-error="previewError"
      :blocked-message="gateBlockedMessage"
      :notice="gateNotice"
      :joining="gateJoining"
      :join-error="gateError"
      @join="joinFromGate"
      @retry="loadPreview"
    />

    <div v-else-if="connection.replaced && !state" class="table-takeover">
      <span class="table-takeover__icon"><Lock :size="25" :stroke-width="1.4" aria-hidden="true" /></span>
      <span class="eyebrow eyebrow--plain">Seat Taken Over</span>
      <h1>这个座位，已在另一个窗口打开。</h1>
      <p>为避免两边同时操作，当前窗口已经暂停牌桌画面。</p>
      <button type="button" class="btn btn--primary" @click="reconnectHere">继续在这个窗口游戏</button>
    </div>

    <div v-else-if="sessionState && !state" class="table-loading">
      <BrandMark :size="58" />
      <span class="eyebrow eyebrow--plain">Maison Jade</span>
      <h1>正在为你拉开椅子…</h1>
      <p v-if="connection.reconnecting">网络有些波动，正在重新连接牌桌。</p>
      <p v-else>牌桌正在摆放宝石，请稍等片刻。</p>
      <LoaderCircle class="is-spinning" :size="20" :stroke-width="1.5" aria-hidden="true" />
    </div>

    <div v-else-if="sessionState && state" class="table-screen">
      <header class="table-topbar">
        <div class="table-topbar__left">
          <BrandMark :size="37" />
          <div class="table-topbar__room">
            <b>{{ state.title }}</b>
            <button type="button" class="table-topbar__code" title="复制邀请链接" @click="copyInvite">
              <span>#{{ state.id }}</span>
              <Check v-if="copied" :size="11" :stroke-width="2" aria-hidden="true" />
              <Copy v-else :size="11" :stroke-width="1.7" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="table-topbar__center">
          <TimerRing
            v-if="phase === 'playing'"
            :deadline="state.turnDeadline"
            :active="myTurn"
            :turn-name="currentPlayer?.name ?? ''"
            :pending="pendingForMe?.type ?? null"
          />
          <button
            v-else-if="phase === 'finished' && endDismissed"
            type="button"
            class="topbar-result-pill"
            @click="endDismissed = false"
          >
            <Trophy :size="14" :stroke-width="1.5" aria-hidden="true" />
            查看结算
          </button>
        </div>

        <div class="table-topbar__right">
          <button
            type="button"
            class="icon-button topbar-activity"
            aria-label="打开对局动态"
            title="对局动态"
            :aria-expanded="sideOpen && sideTab === 'activity'"
            @click="openActivityPanel"
          >
            <Activity :size="18" :stroke-width="1.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="icon-button topbar-chat"
            :class="{ 'has-unread': unreadChats > 0 }"
            aria-label="打开桌边闲谈"
            title="桌边闲谈"
            :aria-expanded="sideOpen && sideTab === 'chat'"
            @click="openChatPanel"
          >
            <MessageCircle :size="18" :stroke-width="1.5" aria-hidden="true" />
            <span v-if="unreadChats > 0" class="topbar-chat__badge">{{ unreadChats > 9 ? '9+' : unreadChats }}</span>
          </button>
          <button type="button" class="icon-button topbar-hide-mobile" aria-label="复制邀请链接" title="复制邀请链接" @click="copyInvite">
            <Check v-if="copied" :size="17" :stroke-width="1.8" aria-hidden="true" />
            <Link2 v-else :size="17" :stroke-width="1.5" aria-hidden="true" />
          </button>
          <button type="button" class="icon-button" aria-label="玩法规则" title="玩法规则" @click="rulesOpen = true">
            <ScrollText :size="17" :stroke-width="1.5" aria-hidden="true" />
          </button>
          <button type="button" class="icon-button" aria-label="牌桌设置" title="牌桌设置" @click="settingsOpen = true">
            <Settings :size="17" :stroke-width="1.5" aria-hidden="true" />
          </button>
          <button type="button" class="icon-button topbar-leave" aria-label="离开牌桌" title="离开牌桌" @click="leaveOpen = true">
            <LogOut :size="17" :stroke-width="1.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div v-if="!online && !connection.replaced" class="table-reconnect" role="status">
        <LoaderCircle class="is-spinning" :size="14" :stroke-width="1.7" aria-hidden="true" />
        连接中断，正在为你重连牌桌。你的座位和已选宝石都会保留，计时仍在继续。
      </div>

      <WaitingRoom
        v-if="state.phase === 'waiting'"
        :state="state"
        :you="connection.you"
        @start="startFromLobby"
        @add-bot="addBot"
        @kick="kickPlayer"
        @copy="copyInvite"
      />

      <template v-else>
        <main class="table-layout">
          <aside class="players-rail">
            <div class="rail-heading">
              <span class="eyebrow eyebrow--plain">At This Table</span>
              <small>{{ state.players.length }} 位宾客</small>
            </div>
            <p class="rail-legend">宝石数字 = 永久奖励 + 手牌</p>
            <div class="rail-list">
              <PlayerCard
                v-if="me"
                :player="me"
                :active="phase === 'playing' && currentPlayer?.id === me.id"
                self
                @inspect="inspectPlayer"
              />
              <p v-if="opponents.length" class="rail-subtitle">其他宝石商人</p>
              <PlayerCard
                v-for="player in opponents"
                :key="player.id"
                :player="player"
                :active="phase === 'playing' && currentPlayer?.id === player.id"
                :self="false"
                @inspect="inspectPlayer"
              />
            </div>
            <div class="rail-note">
              <span class="rail-note__line"></span>
              <p>点击任意一位宾客，<br />查看对方的奖励、贵族与留牌。</p>
            </div>
          </aside>

          <section class="board">
            <header class="board__masthead">
              <div class="board__prompt-wrap">
                <span class="eyebrow eyebrow--plain">{{ boardEyebrow }}</span>
                <p class="board__prompt" :class="{ 'is-mine': canAct }">{{ boardPrompt }}</p>
              </div>
              <div class="board__round">
                <span>Round</span>
                <b>{{ state.round }}</b>
              </div>
            </header>

            <div class="board__objective" role="note">
              <span class="board__objective-main">
                <Trophy :size="15" :stroke-width="1.6" aria-hidden="true" />
                获胜条件：率先达到 <b>15 声望</b>
              </span>
              <span class="board__objective-note">同分时，发展卡更少者获胜</span>
            </div>

            <section class="nobles">
              <div class="section-label">
                <span><Crown :size="14" :stroke-width="1.5" aria-hidden="true" /> 贵族的青睐</span>
                <small>满足任意一位的条件，即可受邀 · 每位 3 分</small>
              </div>
              <div class="nobles__row">
                <NobleCard
                  v-for="noble in state.nobles"
                  :key="noble.id"
                  :noble="noble"
                  :met="nobleMet(noble)"
                />
                <p v-if="state.nobles.length === 0" class="nobles__empty">所有贵族都已受邀入席。</p>
              </div>
            </section>

            <section class="market" aria-label="发展卡市场">
              <div v-for="tier in marketOrder" :key="tier" class="market-tier">
                <div class="market-tier__sign" :class="`market-tier__sign--${tier}`">
                  <b>{{ ROMAN[tier] }}</b>
                  <span>{{ TIER_NAMES[tier] }}</span>
                </div>
                <div class="market-tier__cards">
                  <button
                    type="button"
                    class="deck-tile"
                    :class="[`deck-tile--${tier}`, { 'is-empty': state.deckCounts[tier] === 0 }]"
                    :disabled="state.deckCounts[tier] === 0"
                    :aria-label="`${tier} 级牌堆，余 ${state.deckCounts[tier]} 张，点击秘密预留`"
                    @click="openDeck(tier)"
                  >
                    <span class="deck-tile__stack deck-tile__stack--back" aria-hidden="true"></span>
                    <span class="deck-tile__stack deck-tile__stack--mid" aria-hidden="true"></span>
                    <span class="deck-tile__cover">
                      <BrandMark class="deck-tile__crest" :size="25" />
                      <span class="deck-tile__roman">{{ ROMAN[tier] }}</span>
                      <span class="deck-tile__label">{{ state.deckCounts[tier] > 0 ? '秘密预留' : '牌堆已空' }}</span>
                      <span class="deck-tile__count">余 {{ state.deckCounts[tier] }} 张</span>
                    </span>
                  </button>
                  <template v-for="slot in marketSlots" :key="slot">
                    <GameCard
                      v-if="state.market[tier][slot]"
                      :card="state.market[tier][slot]"
                      @click="openMarketCard(state.market[tier][slot])"
                    />
                    <div v-else class="market-empty" aria-label="此位置已售罄">
                      <span>已售罄</span>
                    </div>
                  </template>
                </div>
              </div>
            </section>

            <div class="board__bottom">
            <section v-if="me" class="reserved-zone">
              <div class="section-label section-label--inline">
                <span><Lock :size="13" :stroke-width="1.5" aria-hidden="true" /> 我的留牌</span>
                <small>{{ me.reservedCount }} / 3{{ me.reservedCount >= 3 ? ' · 留牌位已满' : ' · 点击查看或购买' }}</small>
              </div>
              <div class="reserved-zone__cards">
                <GameCard
                  v-for="card in me.reserved"
                  :key="card.id"
                  :card="card"
                  mini
                  @click="openReservedCard(card)"
                />
                <span v-for="index in emptyReservedSlots" :key="`empty-${index}`" class="reserved-empty">
                  <span><Plus :size="13" :stroke-width="1.5" aria-hidden="true" /></span>
                  留牌空位
                </span>
              </div>
            </section>

            <section class="bank" :class="{ 'is-locked': !canAct }" aria-label="宝石银行">
              <div class="bank__head">
                <div class="bank__copy">
                  <span class="bank__title">宝石银行</span>
                  <small :class="{ 'is-invalid': selectedGemTotal > 0 && !gemValidation.valid }">{{ bankHint }}</small>
                </div>
                <div class="bank__actions">
                  <button
                    v-if="selectionHeld"
                    type="button"
                    class="btn btn--quiet btn--sm bank__clear"
                    :disabled="!canAct"
                    @click="clearGemSelection"
                  >
                    清空
                  </button>
                  <button
                    type="button"
                    class="btn btn--primary btn--sm bank__confirm"
                    :disabled="!canAct || !gemValidation.valid"
                    @click="confirmTake"
                  >
                    确认拿取
                    <span v-if="selectedGemTotal > 0">{{ selectedGemTotal }}</span>
                  </button>
                </div>
              </div>
              <div class="bank__tokens">
                <button
                  v-for="color in GEM_ORDER"
                  :key="color"
                  type="button"
                  class="bank-token"
                  :class="{
                    'is-selected': gemSelection[color] > 0,
                    'is-empty': state.bank[color] === 0,
                  }"
                  :style="{ '--token-accent': GEM_META[color].accent }"
                  :disabled="!canAct || state.bank[color] === 0"
                  :aria-label="`${GEM_META[color].label}，银行余 ${state.bank[color]} 枚，已选 ${gemSelection[color]} 枚`"
                  :aria-pressed="gemSelection[color] > 0"
                  :title="canAct ? `选择${GEM_META[color].label}` : blockedReason"
                  @click="toggleGem(color)"
                >
                  <span class="bank-token__disc">
                    <GemIcon :color="color" :size="32" :muted="state.bank[color] === 0" />
                    <b>{{ state.bank[color] }}</b>
                    <em v-if="gemSelection[color] > 0">−{{ gemSelection[color] }}</em>
                  </span>
                  <span class="bank-token__name">{{ GEM_META[color].label }}</span>
                </button>
                <div
                  class="bank-token bank-token--gold"
                  :class="{ 'is-empty': state.bank.gold === 0 }"
                  :style="{ '--token-accent': GEM_META.gold.accent }"
                  title="黄金只能通过预留卡牌获得"
                >
                  <span class="bank-token__disc">
                    <GemIcon color="gold" :size="32" :muted="state.bank.gold === 0" />
                    <b>{{ state.bank.gold }}</b>
                  </span>
                  <span class="bank-token__name">黄金 <i>万能</i></span>
                </div>
              </div>
            </section>
            </div>
          </section>

          <button
            v-if="sideOpen"
            type="button"
            class="side-backdrop"
            aria-label="关闭侧栏"
            @click="sideOpen = false"
          ></button>
          <aside
            class="side-panel"
            :class="{ 'is-open': sideOpen }"
            :inert="!sideOpen"
            :aria-hidden="!sideOpen"
          >
            <header class="side-panel__head">
              <div class="side-tabs" role="tablist" aria-label="牌桌侧栏">
                <button
                  type="button"
                  class="side-tab"
                  :class="{ 'is-active': sideTab === 'activity' }"
                  role="tab"
                  :aria-selected="sideTab === 'activity'"
                  @click="selectSideTab('activity')"
                >
                  <Activity :size="14" :stroke-width="1.6" aria-hidden="true" />
                  动态
                </button>
                <button
                  type="button"
                  class="side-tab"
                  :class="{ 'is-active': sideTab === 'chat' }"
                  role="tab"
                  :aria-selected="sideTab === 'chat'"
                  @click="selectSideTab('chat')"
                >
                  <MessageCircle :size="14" :stroke-width="1.6" aria-hidden="true" />
                  闲谈
                  <i v-if="unreadChats > 0" class="side-tab__unread">{{ unreadChats > 9 ? '9+' : unreadChats }}</i>
                </button>
              </div>
              <button
                type="button"
                class="icon-button side-panel__close"
                aria-label="收起侧栏"
                @click="closeSidePanel"
              >
                <X :size="16" :stroke-width="1.6" aria-hidden="true" />
              </button>
            </header>

            <div v-if="sideTab === 'activity'" class="side-panel__body feed-wrap">
              <div ref="logList" class="feed">
                <div
                  v-for="log in state.logs"
                  :key="log.id"
                  class="feed-item"
                  :class="`feed-item--${log.kind}`"
                >
                  <span class="feed-item__marker" aria-hidden="true">
                    <Trophy v-if="log.kind === 'final'" :size="13" :stroke-width="1.6" />
                    <Sparkles v-else-if="log.kind === 'round'" :size="13" :stroke-width="1.6" />
                    <Clock v-else-if="log.kind === 'system'" :size="12" :stroke-width="1.6" />
                    <GemGlyph v-else :size="12" :stroke-width="1.7" />
                  </span>
                  <div class="feed-item__copy">
                    <p>{{ log.text }}</p>
                    <time>{{ formatTime(log.at) }}</time>
                  </div>
                </div>
              </div>
            </div>

            <div v-else class="side-panel__body side-panel__body--chat">
              <div ref="chatList" class="chat-list">
                <div v-if="state.chats.length === 0" class="chat-empty">
                  <span class="chat-empty__mark"><MessageCircle :size="18" :stroke-width="1.4" aria-hidden="true" /></span>
                  <b>茶歇时间</b>
                  <p>牌桌边还很安静。说句话，或者按下方的快捷短语，向对手致意。</p>
                </div>
                <div
                  v-for="chat in state.chats"
                  :key="chat.id"
                  class="chat-message"
                  :class="{ 'is-self': chat.playerId === connection.you }"
                >
                  <PlayerAvatar
                    v-if="chat.playerId !== connection.you"
                    :name="chat.name"
                    :seat="seatFor(chat.playerId)"
                    :size="25"
                  />
                  <div class="chat-message__body">
                    <div class="chat-message__meta">
                      <b>{{ chat.playerId === connection.you ? '你' : chat.name }}</b>
                      <time>{{ formatTime(chat.at) }}</time>
                    </div>
                    <p>{{ chat.text }}</p>
                  </div>
                </div>
              </div>
              <div class="chat-composer">
                <div class="quick-chats no-scrollbar" aria-label="快捷短语">
                  <button
                    v-for="quick in QUICK_CHATS"
                    :key="quick"
                    type="button"
                    class="quick-chat"
                    :disabled="!online"
                    @click="quickChat(quick)"
                  >
                    {{ quick }}
                  </button>
                </div>
                <form class="chat-form" @submit.prevent="submitChat">
                  <input
                    v-model="chatText"
                    class="field-input chat-input"
                    type="text"
                    maxlength="180"
                    autocomplete="off"
                    placeholder="和牌桌上的人说点什么…"
                    aria-label="聊天消息"
                  />
                  <button
                    type="submit"
                    class="icon-button chat-send"
                    :disabled="!chatText.trim() || !online"
                    aria-label="发送消息"
                  >
                    <Send :size="16" :stroke-width="1.6" aria-hidden="true" />
                  </button>
                </form>
              </div>
            </div>
          </aside>
        </main>
      </template>

      <div v-if="connection.replaced" class="table-takeover table-takeover--overlay">
        <span class="table-takeover__icon"><Lock :size="25" :stroke-width="1.4" aria-hidden="true" /></span>
        <span class="eyebrow eyebrow--plain">Seat Taken Over</span>
        <h1>这个座位，已在另一个窗口打开。</h1>
        <p>为避免两边同时操作，当前窗口已经暂停牌桌画面。</p>
        <button type="button" class="btn btn--primary" @click="reconnectHere">继续在这个窗口游戏</button>
      </div>

      <EndGameModal
        v-if="phase === 'finished'"
        :open="endOpen"
        :state="state"
        :self-id="connection.you"
        :is-host="isHost"
        @rematch="rematch"
        @leave="leaveFromFinale"
        @review="selectEndReview"
      />

      <CardActionModal
        :open="actionModalOpen"
        :mode="actionMode"
        :card="selectedCard?.card ?? null"
        :source="actionSource"
        :tier="actionTier"
        :player="me"
        :bank-gold="state.bank.gold"
        :blocked-reason="selectedCard ? blockedReason : deckBlockedReason"
        @close="closeActionModal"
        @buy="handleBuy"
        @reserve="handleReserve"
        @reserve-blind="handleReserveBlind"
      />

      <PlayerDetailModal
        :open="!!detailPlayer"
        :player="detailPlayer"
        :self="detailSelf"
        @close="detailPlayerId = null"
      />

      <DiscardModal
        :open="pendingForMe?.type === 'discard' && !!me"
        :player="me"
        :count="pendingForMe?.type === 'discard' ? pendingForMe.count : 0"
        @confirm="handleDiscard"
      />

      <NobleChoiceModal
        :open="pendingForMe?.type === 'noble'"
        :nobles="pendingNobles"
        @choose="handleChooseNoble"
      />

      <ModalShell
        :open="rulesOpen"
        eyebrow="The Rules"
        title="一局宝石商人，如何开始？"
        size="lg"
        @close="rulesOpen = false"
      >
        <GameRules />
      </ModalShell>

      <ModalShell
        :open="settingsOpen"
        eyebrow="Table Settings"
        title="调校你的牌桌体验"
        size="sm"
        @close="settingsOpen = false"
      >
        <div class="settings-list">
          <div class="setting-row">
            <span class="setting-icon">
              <Volume2 v-if="preferences.sound" :size="18" :stroke-width="1.5" aria-hidden="true" />
              <VolumeX v-else :size="18" :stroke-width="1.5" aria-hidden="true" />
            </span>
            <div>
              <b>牌桌音效</b>
              <small>拿取、购买、轮到你时的轻提示音</small>
            </div>
            <button
              type="button"
              class="switch"
              :class="{ 'is-on': preferences.sound }"
              role="switch"
              :aria-checked="preferences.sound"
              aria-label="牌桌音效"
              @click="toggleSound"
            >
              <span></span>
            </button>
          </div>
          <div class="setting-row">
            <span class="setting-icon">
              <Sparkles :size="18" :stroke-width="1.5" aria-hidden="true" />
            </span>
            <div>
              <b>界面动效</b>
              <small>关闭后，卡牌与柔光不再随时间移动</small>
            </div>
            <button
              type="button"
              class="switch"
              :class="{ 'is-on': preferences.motion }"
              role="switch"
              :aria-checked="preferences.motion"
              aria-label="界面动效"
              @click="toggleMotion"
            >
              <span></span>
            </button>
          </div>
          <p class="settings-note">
            偏好只保存在这台设备上。对局进度由服务器保管，换一台设备也可以凭邀请链接重新入席。
          </p>
        </div>
      </ModalShell>

      <ModalShell
        :open="leaveOpen"
        :eyebrow="phase === 'waiting' ? 'Leave the Salon' : phase === 'finished' ? 'Until Next Time' : 'Stand Up for a Moment'"
        :title="phase === 'waiting' ? '要离开这张还未开局的牌桌吗？' : phase === 'finished' ? '要回到大厅了吗？' : '要暂时离开牌桌吗？'"
        size="sm"
        @close="leaveOpen = false"
      >
        <p class="leave-copy">
          <template v-if="phase === 'waiting'">
            你正在等待入席。离开后，这张牌桌上的座位会空出来；若你是房主，房主身份会自动移交给下一位宾客。若牌桌因此无人，房间会关闭。
          </template>
          <template v-else-if="phase === 'finished'">
            对局已经结束。你仍可凭邀请链接回到这里，回看最后的牌桌与结算。
          </template>
          <template v-else>
            对局仍会继续，你的座位会被保留。倒计时到你的回合时，若你不在，系统会为你跳过；你可以在之后通过邀请链接重新入席。
          </template>
        </p>
        <template #footer>
          <button type="button" class="btn btn--quiet" @click="leaveOpen = false">留下</button>
          <button type="button" class="btn btn--ghost" @click="confirmLeave">
            <LogOut :size="15" :stroke-width="1.6" aria-hidden="true" />
            {{ phase === 'waiting' ? '离开并让出席位' : phase === 'finished' ? '返回大厅' : '暂时离开' }}
          </button>
        </template>
      </ModalShell>
    </div>
  </div>
</template>

<style scoped>
.table-view {
  min-height: 100dvh;
  background:
    radial-gradient(1100px 600px at 70% -10%, rgba(34, 93, 70, 0.2), transparent 60%),
    linear-gradient(180deg, #07130e, #050e0a);
}

.table-loading,
.table-takeover {
  display: flex;
  min-height: 100dvh;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 13px;
  padding: 30px;
  color: rgba(236, 218, 187, 0.65);
  text-align: center;
}

.table-loading .eyebrow,
.table-takeover .eyebrow {
  margin-top: 4px;
  color: rgba(224, 187, 124, 0.55);
  font-size: 10.5px;
}

.table-loading h1,
.table-takeover h1 {
  color: #f1e5d1;
  font-family: var(--font-cn-serif);
  font-size: clamp(25px, 3vw, 36px);
  font-weight: 600;
  line-height: 1.35;
}

.table-loading p,
.table-takeover p {
  color: rgba(233, 215, 184, 0.43);
  font-size: 11.5px;
}

.table-takeover {
  background:
    radial-gradient(700px 500px at 50% 10%, rgba(40, 101, 77, 0.2), transparent 60%),
    #06110c;
}

.table-takeover__icon {
  display: grid;
  width: 54px;
  height: 54px;
  place-items: center;
  margin-bottom: 4px;
  border: 1px solid rgba(225, 188, 125, 0.25);
  border-radius: 50%;
  color: #dcb77e;
  background: rgba(220, 180, 112, 0.06);
}

.table-takeover .btn {
  margin-top: 8px;
}

.table-takeover--overlay {
  position: fixed;
  z-index: 80;
  inset: 0;
  background: rgba(2, 10, 7, 0.9);
  backdrop-filter: blur(16px);
}

.table-screen {
  display: flex;
  height: 100dvh;
  flex-direction: column;
  overflow: hidden;
}

.table-topbar {
  position: relative;
  z-index: 20;
  display: grid;
  height: 68px;
  flex: none;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  padding: 0 22px;
  border-bottom: 1px solid rgba(230, 204, 160, 0.1);
  background: rgba(5, 17, 12, 0.72);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
}

.table-topbar__left {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 11px;
}

.table-topbar__room {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
  line-height: 1.1;
}

.table-topbar__room > b {
  overflow: hidden;
  color: #f1e5d2;
  font-family: var(--font-cn-serif);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.025em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-topbar__code {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  gap: 4px;
  padding: 0;
  border: 0;
  color: rgba(231, 198, 139, 0.57);
  font-family: "Manrope Variable", var(--font-sans);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.12em;
  line-height: 1.2;
  background: transparent;
  cursor: pointer;
  transition: color 160ms ease;
}

.table-topbar__code:hover {
  color: #ecd0a0;
}

.table-topbar__center {
  display: flex;
  align-items: center;
  justify-content: center;
}

.table-topbar__right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 7px;
}

.table-topbar__right .icon-button {
  width: 36px;
  height: 36px;
}

.topbar-chat {
  position: relative;
}

.topbar-chat.has-unread {
  border-color: rgba(228, 188, 124, 0.4);
  color: #f1d6a8;
}

.topbar-chat__badge {
  position: absolute;
  top: -3px;
  right: -3px;
  display: grid;
  min-width: 15px;
  height: 15px;
  place-items: center;
  padding: 0 4px;
  border: 1px solid #0b1d15;
  border-radius: 99px;
  color: #251c10;
  font-size: 10px;
  font-weight: 800;
  line-height: 1;
  background: linear-gradient(135deg, #f0d3a0, #ca9651);
}

.topbar-leave:hover {
  border-color: rgba(239, 135, 149, 0.28);
  color: #f5b2bb;
  background: rgba(190, 70, 85, 0.1);
}

.topbar-result-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border: 1px solid rgba(228, 193, 130, 0.26);
  border-radius: 99px;
  color: #ecd0a2;
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  background: rgba(217, 178, 110, 0.07);
  cursor: pointer;
}

.topbar-result-pill:hover {
  border-color: rgba(228, 193, 130, 0.5);
  background: rgba(217, 178, 110, 0.13);
}

.table-reconnect {
  position: relative;
  z-index: 15;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 8px 14px;
  border-bottom: 1px solid rgba(229, 177, 108, 0.11);
  color: #e5bf8b;
  font-size: 11.5px;
  line-height: 1.5;
  text-align: center;
  background: rgba(120, 78, 34, 0.32);
}

.table-reconnect svg {
  flex: none;
}

.table-layout {
  --rail-w: 384px;
  --rail-inline: 18px;
  --market-card-w: clamp(92px, min(7.9vw, 11.5vh), 128px);
  --noble-tile-size: clamp(92px, min(7.8vw, 10.6vh), 112px);
  display: grid;
  min-height: 0;
  flex: 1;
  grid-template-columns: minmax(0, 1fr) var(--rail-w);
  grid-template-areas: "board rail";
  gap: 13px;
  padding: 12px 18px 17px;
}

.players-rail {
  display: flex;
  grid-area: rail;
  min-height: 0;
  flex-direction: column;
  overflow-y: auto;
  margin-bottom: 152px;
  padding: 3px 1px 0;
  scrollbar-width: none;
}

.players-rail::-webkit-scrollbar {
  display: none;
}

.rail-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 4px 10px;
}

.rail-heading .eyebrow {
  color: rgba(225, 189, 126, 0.62);
  font-size: 11px;
  letter-spacing: 0.18em;
}

.rail-heading small {
  color: rgba(233, 216, 187, 0.55);
  font-size: 12.5px;
}

.rail-legend {
  margin: 0 4px 10px;
  color: rgba(236, 220, 191, 0.7);
  font-size: 12.5px;
  line-height: 1.45;
}

.rail-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rail-subtitle {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 2px 4px 0;
  color: rgba(235, 216, 181, 0.54);
  font-size: 12px;
  letter-spacing: 0.05em;
}

.rail-subtitle::after {
  height: 1px;
  flex: 1;
  content: "";
  background: rgba(229, 199, 148, 0.12);
}

.rail-note {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  margin-top: auto;
  padding: 19px 5px 0;
  color: rgba(231, 211, 176, 0.28);
  font-size: 11.5px;
  line-height: 1.75;
}

.rail-note__line {
  width: 18px;
  height: 1px;
  flex: none;
  margin-top: 8px;
  background: rgba(226, 189, 128, 0.32);
}

.board {
  display: flex;
  grid-area: board;
  min-width: 0;
  min-height: 0;
  flex-direction: column;
  gap: 9px;
  overflow-y: auto;
  padding: 1px 4px 8px 2px;
  scrollbar-color: rgba(224, 188, 126, 0.28) transparent;
  scrollbar-width: thin;
}

.board__masthead {
  display: flex;
  flex: none;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding: 1px 3px 0;
}

.board__prompt-wrap {
  min-width: 0;
}

.board__prompt-wrap .eyebrow {
  margin-bottom: 4px;
  color: rgba(224, 187, 123, 0.58);
  font-size: 10.5px;
  letter-spacing: 0.2em;
}

.board__prompt {
  color: rgba(243, 230, 209, 0.8);
  font-family: var(--font-cn-serif);
  font-size: 21px;
  font-weight: 600;
  letter-spacing: 0.015em;
  line-height: 1.3;
}

.board__prompt.is-mine {
  color: #f0d19e;
  text-shadow: 0 0 28px rgba(222, 176, 102, 0.18);
}

.board__round {
  display: flex;
  flex: none;
  align-items: baseline;
  gap: 6px;
  color: rgba(232, 207, 165, 0.36);
  line-height: 1;
}

.board__round span {
  font-size: 10.5px;
  font-weight: 650;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}

.board__round b {
  color: rgba(236, 211, 168, 0.82);
  font-family: var(--font-serif);
  font-size: 27px;
  font-weight: 600;
}

.board__objective {
  display: flex;
  min-width: 0;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 18px;
  padding: 7px 12px;
  border: 1px solid rgba(228, 193, 130, 0.2);
  border-radius: 11px;
  color: rgba(243, 227, 200, 0.86);
  background:
    linear-gradient(90deg, rgba(191, 144, 76, 0.13), transparent 62%),
    rgba(4, 16, 11, 0.42);
  line-height: 1.35;
}

.board__objective-main {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: 0.02em;
}

.board__objective-main svg {
  flex: none;
  color: #e0b36e;
}

.board__objective-main b {
  color: #f3d59f;
  font-size: 13.5px;
  font-weight: 800;
}

.board__objective-note {
  color: rgba(235, 217, 185, 0.58);
  font-size: 11.5px;
  letter-spacing: 0.015em;
}

.section-label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  padding: 0 2px;
}

.section-label > span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: rgba(239, 224, 200, 0.77);
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: 0.06em;
}

.section-label > span svg {
  color: rgba(224, 185, 121, 0.77);
}

.section-label small {
  color: rgba(232, 212, 178, 0.31);
  font-size: 11.5px;
  letter-spacing: 0.015em;
}

.nobles {
  flex: none;
}

.nobles__row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 9px;
}

.nobles__row > * {
  flex: 0 0 var(--noble-tile-size);
  width: var(--noble-tile-size);
}

.nobles__empty {
  flex: 1 1 100% !important;
  width: auto !important;
  padding: 12px;
  border: 1px dashed rgba(226, 194, 137, 0.15);
  border-radius: 10px;
  color: rgba(233, 212, 177, 0.36);
  font-size: 12px;
  text-align: center;
}

.market {
  display: flex;
  flex-direction: column;
  flex: none;
  gap: 8px;
}

.market-tier {
  display: grid;
  grid-template-columns: 38px auto;
  justify-content: center;
  align-items: stretch;
  gap: 8px;
}

.market-tier__sign {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid rgba(231, 204, 159, 0.1);
  border-radius: 11px;
  color: rgba(232, 203, 152, 0.36);
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.032), transparent),
    rgba(4, 15, 10, 0.3);
}

.market-tier__sign b {
  color: rgba(237, 209, 163, 0.76);
  font-family: var(--font-serif);
  font-size: 23px;
  font-weight: 500;
  letter-spacing: 0.02em;
  line-height: 0.9;
}

.market-tier__sign span {
  font-family: var(--font-cn-serif);
  font-size: 10.5px;
  letter-spacing: 0.18em;
  writing-mode: vertical-rl;
}

.market-tier__sign--3 {
  border-color: rgba(224, 183, 113, 0.25);
  background:
    radial-gradient(100% 100% at 50% 0%, rgba(196, 143, 79, 0.15), transparent 70%),
    rgba(15, 24, 16, 0.45);
}

.market-tier__sign--3 b {
  color: #ecc989;
}

.market-tier__cards {
  display: grid;
  grid-template-columns: repeat(5, var(--market-card-w));
  justify-content: center;
  gap: 8px;
  min-width: 0;
}

.deck-tile {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 0.72;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
  container-type: inline-size;
  appearance: none;
}

.deck-tile:focus-visible {
  outline: 2px solid #efd19a;
  outline-offset: 3px;
}

.deck-tile__stack,
.deck-tile__cover {
  position: absolute;
  inset: 0;
  display: flex;
  border: 1px solid rgba(224, 189, 129, 0.42);
  border-radius: 12px;
  overflow: hidden;
}

.deck-tile__stack {
  background: linear-gradient(145deg, #1b362b, #081b13);
}

.deck-tile__stack--back {
  inset: 2.5% -3% -2.5% 3%;
  opacity: 0.3;
  transform: rotate(3deg);
}

.deck-tile__stack--mid {
  inset: 1% -1% -1% 1%;
  opacity: 0.48;
  transform: rotate(-2deg);
}

.deck-tile__cover {
  z-index: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3.4cqw;
  padding: 5cqw 4cqw;
  color: #efd5a6;
  text-align: center;
  background:
    repeating-linear-gradient(45deg, transparent 0 8px, rgba(228, 190, 124, 0.05) 8px 9px),
    repeating-linear-gradient(-45deg, transparent 0 8px, rgba(228, 190, 124, 0.04) 8px 9px),
    radial-gradient(circle at 50% 38%, rgba(66, 137, 106, 0.52), transparent 58%),
    linear-gradient(145deg, #1a372c, #071a12);
  box-shadow:
    inset 0 0 0 5px rgba(4, 16, 11, 0.32),
    inset 0 0 0 6px rgba(231, 197, 138, 0.13),
    0 7px 16px rgba(0, 0, 0, 0.2);
  transition:
    transform 220ms var(--ease-out),
    border-color 220ms ease,
    box-shadow 220ms ease;
}

.deck-tile:hover:not(:disabled) .deck-tile__cover {
  border-color: rgba(236, 202, 145, 0.72);
  box-shadow:
    inset 0 0 0 5px rgba(4, 16, 11, 0.32),
    inset 0 0 0 6px rgba(231, 197, 138, 0.2),
    0 12px 22px rgba(0, 0, 0, 0.32);
  transform: translateY(-3px);
}

.deck-tile__crest {
  flex: none;
  opacity: 0.95;
  filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.28));
}

.deck-tile__roman {
  font-family: var(--font-serif);
  font-size: 29cqw;
  font-weight: 500;
  letter-spacing: 0.01em;
  line-height: 0.8;
}

.deck-tile__label {
  color: rgba(240, 213, 169, 0.66);
  font-size: 9.3cqw;
  font-weight: 550;
  letter-spacing: 0.07em;
  white-space: nowrap;
}

.deck-tile__count {
  width: 66%;
  padding-top: 2.5cqw;
  border-top: 1px solid rgba(230, 199, 144, 0.14);
  color: rgba(236, 207, 162, 0.39);
  font-size: 8.8cqw;
  font-weight: 550;
  letter-spacing: 0.07em;
  white-space: nowrap;
}

.deck-tile.is-empty {
  cursor: default;
  filter: grayscale(0.45);
  opacity: 0.48;
}

.deck-tile--2 .deck-tile__cover {
  background:
    repeating-linear-gradient(45deg, transparent 0 8px, rgba(180, 210, 230, 0.05) 8px 9px),
    repeating-linear-gradient(-45deg, transparent 0 8px, rgba(180, 210, 230, 0.04) 8px 9px),
    radial-gradient(circle at 50% 38%, rgba(55, 106, 134, 0.55), transparent 58%),
    linear-gradient(145deg, #183445, #071822);
}

.deck-tile--2 .deck-tile__stack {
  background: linear-gradient(145deg, #1a3544, #071822);
}

.deck-tile--3 .deck-tile__cover {
  border-color: rgba(236, 196, 130, 0.58);
  background:
    repeating-linear-gradient(45deg, transparent 0 8px, rgba(240, 204, 146, 0.055) 8px 9px),
    repeating-linear-gradient(-45deg, transparent 0 8px, rgba(240, 204, 146, 0.045) 8px 9px),
    radial-gradient(circle at 50% 38%, rgba(137, 64, 58, 0.62), transparent 58%),
    linear-gradient(145deg, #3a211f, #170b0a);
}

.deck-tile--3 .deck-tile__stack {
  background: linear-gradient(145deg, #38201e, #160b0a);
}

.market-empty {
  display: grid;
  aspect-ratio: 0.72;
  place-items: center;
  border: 1px dashed rgba(228, 196, 142, 0.11);
  border-radius: 12px;
  color: rgba(230, 207, 170, 0.22);
  background: rgba(255, 255, 255, 0.012);
  font-size: 11.5px;
  letter-spacing: 0.1em;
}

.board__bottom {
  display: grid;
  min-width: 0;
  flex: none;
  grid-template-columns: minmax(0, 1fr);
  align-items: stretch;
  gap: 10px;
}

.board__bottom > * {
  min-width: 0;
}

.market-empty span {
  padding: 3px 7px;
  border: 1px solid rgba(228, 196, 142, 0.09);
  border-radius: 99px;
}

.reserved-zone {
  flex: none;
  padding: 0 2px;
}

.section-label--inline {
  margin-bottom: 6px;
}

.reserved-zone__cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.board__bottom .reserved-zone {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
}

.board__bottom .bank {
  align-self: end;
}

.reserved-empty {
  display: flex;
  min-height: 3.5rem;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px dashed rgba(229, 196, 139, 0.13);
  border-radius: 11px;
  color: rgba(231, 208, 172, 0.25);
  font-size: 11px;
  letter-spacing: 0.03em;
}

.reserved-empty span {
  display: grid;
  width: 19px;
  height: 19px;
  place-items: center;
  border: 1px solid rgba(229, 192, 133, 0.18);
  border-radius: 50%;
  color: rgba(229, 192, 133, 0.5);
}

.bank {
  position: fixed;
  z-index: 30;
  bottom: 17px;
  right: var(--rail-inline);
  width: var(--rail-w);
  flex: none;
  padding: 10px 12px 11px;
  border: 1px solid rgba(229, 199, 149, 0.14);
  border-radius: 16px;
  background:
    radial-gradient(100% 140% at 100% 0%, rgba(48, 113, 86, 0.15), transparent 52%),
    linear-gradient(145deg, rgba(255, 255, 255, 0.04), transparent 48%),
    rgba(4, 16, 11, 0.96);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.045),
    0 18px 38px rgba(0, 0, 0, 0.38);
}

.bank__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.bank__copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.bank__title {
  color: rgba(240, 226, 204, 0.82);
  font-size: 13px;
  font-weight: 650;
  letter-spacing: 0.07em;
}

.bank__copy small {
  overflow: hidden;
  color: rgba(235, 219, 189, 0.56);
  font-size: 12px;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bank__copy small.is-invalid {
  color: #e7b48c;
}

.bank__actions {
  display: flex;
  flex: none;
  align-items: center;
  gap: 5px;
}

.bank__clear {
  min-height: 31px;
  padding: 0 7px;
  font-size: 11.5px;
}

.bank__confirm {
  min-height: 32px;
  padding: 0 12px;
  font-size: 11.5px;
}

.bank__confirm span {
  display: inline-grid;
  min-width: 15px;
  height: 15px;
  place-items: center;
  border-radius: 99px;
  color: #2e2415;
  font-size: 10px;
  background: rgba(255, 247, 228, 0.38);
}

.bank__tokens {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 4px;
}

.bank-token {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  color: inherit;
  font: inherit;
  background: transparent;
  cursor: pointer;
  transition:
    opacity 180ms ease,
    transform 180ms var(--ease-out);
  appearance: none;
}

.bank-token:hover:not(:disabled) {
  transform: translateY(-2px);
}

.bank-token:disabled {
  cursor: default;
  opacity: 0.55;
}

.bank-token:focus-visible {
  outline: 2px solid #edd19b;
  outline-offset: 3px;
  border-radius: 10px;
}

.bank-token__disc {
  position: relative;
  display: grid;
  width: clamp(42px, 3.8vw, 48px);
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--token-accent) 52%, rgba(255, 255, 255, 0.2));
  border-radius: 50%;
  background:
    radial-gradient(circle at 32% 24%, rgba(255, 255, 255, 0.55), transparent 25%),
    radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--token-accent) 28%, #0b1b14), color-mix(in srgb, var(--token-accent) 11%, #06110c));
  box-shadow:
    inset 0 0 0 3px rgba(4, 16, 10, 0.35),
    inset 0 0 0 4px rgba(255, 255, 255, 0.08),
    0 6px 12px rgba(0, 0, 0, 0.25);
  transition:
    box-shadow 180ms ease,
    border-color 180ms ease;
}

.bank-token__disc > b {
  position: absolute;
  right: -4px;
  bottom: -5px;
  display: grid;
  min-width: 24px;
  height: 24px;
  place-items: center;
  padding: 0 4px;
  border: 1px solid rgba(6, 19, 13, 0.9);
  border-radius: 99px;
  color: #f2e4ca;
  font-family: "Manrope Variable", var(--font-sans);
  font-size: 13px;
  font-weight: 750;
  line-height: 1;
  background: #122a20;
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.24);
}

.bank-token__disc > em {
  position: absolute;
  top: -4px;
  left: -4px;
  display: grid;
  min-width: 23px;
  height: 23px;
  place-items: center;
  padding: 0 4px;
  border: 1px solid rgba(255, 232, 195, 0.45);
  border-radius: 99px;
  color: #241b11;
  font-size: 11.5px;
  font-style: normal;
  font-weight: 800;
  line-height: 1;
  background: linear-gradient(135deg, #f5dfb7, #d1a263);
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.25);
}

.bank-token.is-selected .bank-token__disc {
  border-color: #f1d5a4;
  box-shadow:
    inset 0 0 0 3px rgba(4, 16, 10, 0.35),
    inset 0 0 0 4px rgba(255, 255, 255, 0.11),
    0 0 0 2px rgba(235, 197, 132, 0.42),
    0 8px 17px rgba(0, 0, 0, 0.3);
}

.bank-token__name {
  overflow: hidden;
  max-width: 100%;
  color: rgba(237, 221, 193, 0.7);
  font-size: 12.5px;
  font-weight: 550;
  letter-spacing: 0.015em;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.bank-token__name i {
  color: rgba(235, 201, 141, 0.68);
  font-size: 10px;
  font-style: normal;
}

.bank-token.is-empty .bank-token__name {
  opacity: 0.55;
}

.bank-token--gold {
  cursor: default;
}

.bank-token--gold:hover {
  transform: none;
}

.bank-token--gold .bank-token__disc {
  border-color: rgba(229, 186, 112, 0.45);
}

.bank.is-locked .bank-token__disc {
  filter: saturate(0.8);
}

.bank.is-locked .bank-token__disc > em {
  filter: none;
}

.players-rail::-webkit-scrollbar,
.side-panel__body::-webkit-scrollbar {
  width: 4px;
}

.side-panel {
  position: fixed;
  z-index: 60;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  min-width: 0;
  min-height: 0;
  width: min(90vw, 380px);
  max-height: 100dvh;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid rgba(231, 203, 156, 0.12);
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
  border-top-left-radius: 19px;
  border-bottom-left-radius: 19px;
  background:
    radial-gradient(100% 110% at 100% 0%, rgba(49, 112, 86, 0.13), transparent 50%),
    rgba(7, 21, 15, 0.98);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.04),
    -20px 0 60px rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  transform: translateX(103%);
  transition: transform 280ms var(--ease-out);
}

.side-panel.is-open {
  transform: translateX(0);
}

.side-panel__head {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 9px;
  padding: 11px 11px 8px 14px;
  border-bottom: 1px solid rgba(231, 203, 156, 0.08);
}

.side-tabs {
  display: flex;
  align-items: center;
  gap: 16px;
}

.side-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 1px 7px;
  border: 0;
  color: rgba(233, 214, 182, 0.43);
  font: inherit;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.03em;
  background: transparent;
  cursor: pointer;
  transition: color 160ms ease;
}

.side-tab::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 1px;
  content: "";
  background: #deb87a;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 200ms var(--ease-out);
}

.side-tab:hover {
  color: rgba(244, 231, 209, 0.82);
}

.side-tab.is-active {
  color: #f1dfc3;
}

.side-tab.is-active::after {
  transform: scaleX(1);
}

.side-tab__unread {
  display: inline-grid;
  min-width: 15px;
  height: 15px;
  place-items: center;
  padding: 0 4px;
  border-radius: 99px;
  color: #261b0f;
  font-size: 10px;
  font-style: normal;
  font-weight: 800;
  line-height: 1;
  background: linear-gradient(135deg, #efd3a2, #c99652);
}

.side-panel__close {
  display: inline-grid;
  width: 29px;
  height: 29px;
}

.side-panel__body {
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-color: rgba(226, 190, 128, 0.25) transparent;
  scrollbar-width: thin;
}

.feed-wrap {
  padding: 10px 13px 14px 15px;
}

.feed {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.feed-item {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 7px 0;
  border-bottom: 1px solid rgba(231, 205, 160, 0.055);
}

.feed-item:last-child {
  border-bottom: 0;
}

.feed-item__marker {
  display: grid;
  width: 23px;
  height: 23px;
  flex: none;
  place-items: center;
  margin-top: 1px;
  border: 1px solid rgba(230, 197, 140, 0.12);
  border-radius: 50%;
  color: rgba(222, 185, 120, 0.65);
  background: rgba(220, 178, 108, 0.045);
}

.feed-item--system .feed-item__marker {
  color: rgba(233, 213, 181, 0.42);
  background: rgba(255, 255, 255, 0.025);
}

.feed-item--round .feed-item__marker {
  border-color: rgba(231, 191, 123, 0.24);
  color: #e9c283;
  background: rgba(220, 178, 108, 0.1);
}

.feed-item--final .feed-item__marker {
  border-color: rgba(229, 188, 118, 0.37);
  color: #f0ce97;
  background: rgba(220, 178, 108, 0.15);
  box-shadow: 0 0 18px rgba(220, 178, 108, 0.12);
}

.feed-item__copy {
  min-width: 0;
  flex: 1;
}

.feed-item__copy p {
  color: rgba(235, 219, 193, 0.65);
  font-size: 12.5px;
  line-height: 1.65;
}

.feed-item--round .feed-item__copy p,
.feed-item--final .feed-item__copy p {
  color: rgba(240, 219, 184, 0.82);
}

.feed-item__copy time {
  display: block;
  margin-top: 2px;
  color: rgba(229, 207, 170, 0.28);
  font-size: 10.5px;
  letter-spacing: 0.05em;
}

.side-panel__body--chat {
  display: flex;
  overflow: hidden;
  flex-direction: column;
}

.chat-list {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 13px;
  overflow-y: auto;
  padding: 14px 13px 10px;
  scrollbar-color: rgba(226, 190, 128, 0.25) transparent;
  scrollbar-width: thin;
}

.chat-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px 16px;
  color: rgba(231, 213, 181, 0.36);
  text-align: center;
}

.chat-empty__mark {
  display: grid;
  width: 44px;
  height: 44px;
  margin-bottom: 3px;
  place-items: center;
  border: 1px solid rgba(226, 193, 137, 0.18);
  border-radius: 50%;
  color: rgba(226, 187, 121, 0.62);
  background: rgba(221, 180, 111, 0.05);
}

.chat-empty b {
  color: rgba(240, 224, 198, 0.69);
  font-family: var(--font-cn-serif);
  font-size: 15px;
  font-weight: 600;
}

.chat-empty p {
  max-width: 210px;
  font-size: 12px;
  line-height: 1.75;
}

.chat-message {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}

.chat-message.is-self {
  flex-direction: row-reverse;
}

.chat-message__body {
  max-width: calc(100% - 33px);
}

.chat-message__meta {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 3px;
  color: rgba(232, 213, 181, 0.3);
  font-size: 10.5px;
  line-height: 1.2;
}

.chat-message__meta b {
  color: rgba(237, 219, 188, 0.58);
  font-size: 11px;
  font-weight: 600;
}

.chat-message.is-self .chat-message__meta {
  justify-content: flex-end;
}

.chat-message__meta time {
  font-size: 10.5px;
}

.chat-message__body p {
  padding: 8px 10px;
  border: 1px solid rgba(231, 205, 161, 0.1);
  border-radius: 3px 12px 12px 12px;
  color: rgba(240, 227, 205, 0.82);
  font-size: 12.5px;
  line-height: 1.65;
  overflow-wrap: anywhere;
  background: rgba(255, 255, 255, 0.038);
}

.chat-message.is-self .chat-message__body p {
  border-color: rgba(222, 185, 122, 0.17);
  border-radius: 12px 3px 12px 12px;
  color: #f0dfc4;
  background: rgba(204, 158, 91, 0.1);
}

.chat-composer {
  flex: none;
  padding: 7px 10px 11px;
  border-top: 1px solid rgba(231, 203, 156, 0.08);
  background: rgba(3, 13, 9, 0.25);
}

.quick-chats {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding-bottom: 7px;
  scrollbar-width: none;
}

.quick-chat {
  flex: none;
  padding: 5px 8px;
  border: 1px solid rgba(229, 196, 140, 0.14);
  border-radius: 99px;
  color: rgba(233, 214, 182, 0.52);
  font: inherit;
  font-size: 11px;
  line-height: 1.2;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.025);
  cursor: pointer;
  transition:
    color 160ms ease,
    border-color 160ms ease,
    background 160ms ease;
}

.quick-chat:hover:not(:disabled) {
  border-color: rgba(229, 193, 132, 0.37);
  color: #edd8b8;
  background: rgba(215, 174, 106, 0.08);
}

.quick-chat:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.chat-form {
  display: flex;
  gap: 6px;
}

.chat-input {
  height: 34px;
  flex: 1;
  padding: 0 10px;
  border-radius: 10px;
  font-size: 12.5px;
}

.chat-send {
  width: 34px;
  height: 34px;
  border-radius: 10px;
}

.chat-send:not(:disabled) {
  border-color: rgba(225, 187, 124, 0.3);
  color: #e9c793;
  background: rgba(216, 173, 102, 0.1);
}

.side-backdrop {
  position: fixed;
  z-index: 50;
  display: block;
  inset: 0;
  padding: 0;
  border: 0;
  background: rgba(1, 8, 5, 0.68);
  backdrop-filter: blur(5px);
}

.settings-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.setting-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 0;
  border-bottom: 1px solid rgba(231, 207, 164, 0.08);
}

.setting-row:first-child {
  padding-top: 0;
}

.setting-icon {
  display: grid;
  width: 35px;
  height: 35px;
  flex: none;
  place-items: center;
  border: 1px solid rgba(226, 192, 134, 0.16);
  border-radius: 10px;
  color: rgba(227, 189, 125, 0.74);
  background: rgba(219, 176, 107, 0.045);
}

.setting-row > div {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.setting-row b {
  color: rgba(242, 228, 207, 0.87);
  font-size: 12px;
  font-weight: 600;
}

.setting-row small {
  color: rgba(232, 213, 181, 0.38);
  font-size: 11.5px;
  line-height: 1.5;
}

.switch {
  position: relative;
  width: 43px;
  height: 24px;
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
  width: 16px;
  height: 16px;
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
  transform: translateX(19px);
}

.settings-note {
  margin-top: 11px;
  color: rgba(231, 211, 176, 0.32);
  font-size: 11.5px;
  line-height: 1.7;
}

.leave-copy {
  color: rgba(235, 220, 195, 0.7);
  font-size: 12px;
  line-height: 1.85;
}

.is-spinning {
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1400px) {
  .table-layout {
    --rail-w: 368px;
    --rail-inline: 13px;
    gap: 11px;
    padding-right: 13px;
    padding-left: 13px;
  }

  .market-tier {
    grid-template-columns: 34px auto;
    gap: 6px;
  }

  .market-tier__cards {
    gap: 6px;
  }

  .market {
    gap: 7px;
  }

  .nobles__row {
    gap: 7px;
  }
}

@media (max-width: 1160px) {
  .table-screen {
    height: auto;
    min-height: 100dvh;
    overflow: visible;
  }

  .table-topbar {
    position: sticky;
    top: 0;
    height: 62px;
    padding: 0 15px;
  }

  .table-layout {
    display: flex;
    flex-direction: column;
    gap: 11px;
    padding: 13px 15px 24px;
  }

  .players-rail {
    display: block;
    overflow: visible;
    margin-bottom: 0;
    padding: 0;
  }

  .bank {
    position: static;
    z-index: auto;
    width: auto;
    left: auto;
    bottom: auto;
  }

  .board__bottom {
    grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
  }

  .rail-heading {
    padding: 0 2px 8px;
  }

  .rail-heading .eyebrow {
    display: none;
  }

  .rail-heading {
    justify-content: flex-end;
  }

  .rail-list {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }

  .rail-subtitle {
    display: none;
  }

  .rail-list :deep(.player-card) {
    min-height: 79px;
    gap: 7px;
    padding: 9px 8px 9px 11px;
  }

  .rail-list :deep(.player-card__avatar) {
    width: 34px;
    height: 34px;
    font-size: 15px;
  }

  .rail-list :deep(.player-card__bonus) {
    flex-direction: column;
    gap: 1px;
  }

  .rail-list :deep(.player-card__meta) {
    display: none;
  }

  .rail-list :deep(.player-card__score b) {
    font-size: 28px;
  }

  .rail-note {
    display: none;
  }

  .board {
    overflow: visible;
    padding: 0;
  }

  .side-panel {
    position: fixed;
    z-index: 60;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(90vw, 330px);
    max-height: 100dvh;
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
    border-top-left-radius: 19px;
    border-bottom-left-radius: 19px;
    background: rgba(7, 21, 15, 0.98);
    box-shadow: -20px 0 60px rgba(0, 0, 0, 0.4);
    transform: translateX(103%);
    transition: transform 280ms var(--ease-out);
  }

  .side-panel.is-open {
    transform: translateX(0);
  }

  .side-panel__close {
    display: inline-grid;
  }

  .side-backdrop {
    position: fixed;
    z-index: 50;
    display: block;
    inset: 0;
    padding: 0;
    border: 0;
    background: rgba(1, 8, 5, 0.68);
    backdrop-filter: blur(5px);
  }

  .rail-list :deep(.player-card) {
    min-width: 0;
  }

  .topbar-hide-mobile {
    display: none;
  }
}

@media (max-width: 800px) {
  .rail-list {
    display: flex;
    flex-direction: row;
    overflow-x: auto;
    padding-bottom: 2px;
    scrollbar-width: none;
  }

  .rail-list::-webkit-scrollbar {
    display: none;
  }

  .rail-list :deep(.player-card) {
    flex: 0 0 176px;
  }

  .rail-list :deep(.player-card__self-tag),
  .rail-list :deep(.player-card__host) {
    display: none;
  }

  .rail-list :deep(.player-card__bonuses) {
    gap: 2px;
  }

  .rail-list :deep(.player-card__bonus) {
    font-size: 13px;
  }

  .rail-list :deep(.player-card__bonus .gem-icon) {
    width: 16px !important;
    height: 16px !important;
  }

  .board__prompt {
    font-size: 18px;
  }

  .nobles__row {
    display: flex;
    flex-wrap: nowrap;
    justify-content: flex-start;
    overflow-x: auto;
    padding: 3px 2px 6px;
    scrollbar-width: none;
  }

  .nobles__row::-webkit-scrollbar {
    display: none;
  }

  .nobles__row > * {
    width: 132px;
    flex: 0 0 132px;
  }

  .market-tier {
    grid-template-columns: 1fr;
    gap: 6px;
    padding: 8px;
    border: 1px solid rgba(230, 200, 148, 0.09);
    border-radius: 15px;
    background: rgba(4, 15, 10, 0.24);
  }

  .market-tier__sign {
    flex-direction: row;
    justify-content: flex-start;
    gap: 7px;
    padding: 0 2px;
    border: 0;
    background: transparent;
  }

  .market-tier__sign b {
    font-size: 20px;
  }

  .market-tier__sign span {
    font-size: 10.5px;
    letter-spacing: 0.1em;
    writing-mode: horizontal-tb;
  }

  .market-tier__cards {
    display: flex;
    gap: 7px;
    margin: -2px -2px -5px;
    padding: 2px 2px 5px;
    overflow-x: auto;
    scroll-padding-inline: 2px;
    scroll-snap-type: x proximity;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }

  .market-tier__cards::-webkit-scrollbar {
    display: none;
  }

  .market-tier__cards > * {
    flex: 0 0 126px;
    scroll-snap-align: start;
  }

  .board__bottom {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  .market {
    gap: 9px;
  }

  .reserved-zone__cards {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .bank {
    padding: 11px 11px 12px;
  }
}

@media (max-width: 560px) {
  .table-topbar {
    height: 58px;
    gap: 8px;
    padding: 0 10px;
  }

  .table-topbar__left {
    gap: 7px;
  }

  .table-topbar__left > :deep(.brand-mark) {
    width: 31px;
    height: 31px;
  }

  .table-topbar__room > b {
    max-width: 118px;
    font-size: 14.5px;
  }

  .table-topbar__room {
    gap: 1px;
  }

  .table-topbar__code {
    font-size: 10px;
  }

  .table-topbar__center {
    margin-left: auto;
  }

  .table-topbar__center :deep(.timer-ring) {
    gap: 0;
  }

  .table-topbar__center :deep(.timer-ring__dial) {
    width: 36px;
    height: 36px;
  }

  .table-topbar__center :deep(.timer-ring__seconds) {
    font-size: 18px;
  }

  .table-topbar__center :deep(.timer-ring__copy) {
    display: none;
  }

  .table-topbar__right {
    gap: 2px;
    margin-left: 0;
  }

  .table-topbar__right .icon-button {
    width: 31px;
    height: 31px;
  }

  .topbar-activity {
    display: none;
  }

  .table-layout {
    gap: 11px;
    padding: 10px 9px 19px;
  }

  .board {
    gap: 10px;
  }

  .board__masthead {
    padding: 0 3px;
  }

  .board__prompt {
    font-size: 17px;
  }

  .board__round b {
    font-size: 24px;
  }

  .market-tier {
    padding: 6px;
    border-radius: 13px;
  }

  .market-tier__cards {
    gap: 5px;
  }

  .deck-tile__label {
    font-size: 4.8cqw;
  }

  .deck-tile__count {
    padding-top: 2.2cqw;
    font-size: 4.6cqw;
  }

  .nobles__row > * {
    width: 122px;
    flex: 0 0 122px;
  }

  .reserved-zone {
    padding: 0 1px;
  }

  .reserved-zone__cards {
    gap: 5px;
  }

  .reserved-zone__cards :deep(.art-card--mini) {
    min-height: 3.1rem;
    gap: 0.34rem;
    padding: 0.3rem 0.4rem 0.3rem 0.3rem;
  }

  .reserved-zone__cards :deep(.art-card__mini-art) {
    width: 1.85rem;
    height: 2.5rem;
  }

  .reserved-zone__cards :deep(.art-card__mini-copy) {
    gap: 0.14rem;
  }

  .reserved-zone__cards :deep(.art-card__mini-copy b) {
    font-size: 0.74rem;
  }

  .reserved-zone__cards :deep(.art-card__mini-copy small) {
    font-size: 0.46rem;
  }

  .reserved-zone__cards :deep(.art-card__mini-points) {
    display: none;
  }

  .reserved-empty {
    min-height: 3.1rem;
    gap: 3px;
    font-size: 10.5px;
  }

  .reserved-empty span {
    display: none;
  }

  .bank {
    border-radius: 15px;
    padding: 10px 9px 11px;
  }

  .bank__head {
    align-items: flex-start;
    gap: 6px;
    margin-bottom: 9px;
  }

  .bank__copy small {
    max-width: 200px;
    font-size: 11px;
    white-space: normal;
  }

  .bank__confirm {
    min-height: 31px;
    padding: 0 9px;
    font-size: 11px;
  }

  .bank__tokens {
    gap: 4px;
  }

  .bank-token__disc {
    width: 42px;
  }

  .bank-token__disc > b {
    right: -2px;
    bottom: -3px;
    min-width: 21px;
    height: 21px;
    font-size: 10.5px;
  }

  .bank-token__disc > em {
    top: -4px;
    left: -3px;
    min-width: 20px;
    height: 20px;
    font-size: 10px;
  }

  .bank-token__name {
    font-size: 10px;
  }

  .bank-token__name i {
    display: none;
  }

  .table-reconnect {
    font-size: 10.5px;
    padding: 7px 11px;
  }
}

@media (max-width: 380px) {
  .table-topbar__room > b {
    max-width: 104px;
  }

  .table-topbar__right .icon-button:nth-child(2) {
    display: none;
  }

  .market-tier__cards {
    gap: 4px;
  }

  .bank-token__disc {
    width: 32px;
  }
}
</style>
