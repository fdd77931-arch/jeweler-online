import { CLASSIC_CARDS, CLASSIC_NOBLES } from './cards';
import {
  GEM_COLORS,
  TOKEN_COLORS,
  type Card,
  type Endgame,
  type GameAction,
  type GameView,
  type GemColor,
  type GemCounts,
  type GemRecord,
  type LogEntry,
  type Noble,
  type Pending,
  type Player,
  type PlayerView,
  type Room,
  type ScoreRow,
  type TokenColor,
  type TokenRecord,
} from './types';

export const WINNING_SCORE = 15;
export const MAX_TOKENS = 10;
export const MAX_RESERVED = 3;
export const PENDING_GRACE_MS = 30_000;
export const BOT_DELAY_MS = 1_050;
export const MIN_TURN_SECONDS = 30;
export const MAX_TURN_SECONDS = 180;
export const MAX_LOGS = 90;
export const MAX_CHATS = 100;

export const AVATARS = [
  { id: 'amber', name: '琥珀', initial: '琥' },
  { id: 'emerald', name: '翡翠', initial: '翠' },
  { id: 'sapphire', name: '蓝宝', initial: '蓝' },
  { id: 'ruby', name: '红宝', initial: '红' },
  { id: 'amethyst', name: '紫晶', initial: '紫' },
  { id: 'pearl', name: '珍珠', initial: '珠' },
] as const;

export const GEM_LABELS: Record<TokenColor, string> = {
  white: '钻石',
  blue: '蓝宝石',
  green: '祖母绿',
  red: '红宝石',
  black: '缟玛瑙',
  gold: '黄金',
};

const BOT_NAMES = ['奥黛丽', '朱利安', '索菲亚', '塞西尔', '玛格丽特', '维克多'];

export class GameError extends Error {
  code: string;

  constructor(message: string, code = 'INVALID_ACTION') {
    super(message);
    this.name = 'GameError';
    this.code = code;
  }
}

export function emptyTokenRecord(): TokenRecord {
  return { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
}

export function emptyGemRecord(): GemRecord {
  return { white: 0, blue: 0, green: 0, red: 0, black: 0 };
}

export function emptyGemCounts(): GemCounts {
  return {};
}

export function totalTokens(player: Pick<Player, 'tokens'>): number {
  return TOKEN_COLORS.reduce((sum, color) => sum + player.tokens[color], 0);
}

export function playerScore(player: Pick<Player, 'purchased' | 'nobles'>): number {
  return (
    player.purchased.reduce((sum, card) => sum + card.points, 0) +
    player.nobles.reduce((sum, noble) => sum + noble.points, 0)
  );
}

export function cardCost(card: Card): number {
  return GEM_COLORS.reduce((sum, color) => sum + (card.cost[color] ?? 0), 0);
}

export function describeCard(card: Card): string {
  return `${card.tier} 级${GEM_LABELS[card.bonus]}卡`;
}

export function describeTokens(tokens: Partial<Record<TokenColor, number>>): string {
  return TOKEN_COLORS.filter((color) => (tokens[color] ?? 0) > 0)
    .map((color) => `${tokens[color]} 枚${GEM_LABELS[color]}`)
    .join('、');
}

export function sanitizeName(value: unknown, maxLength = 16): string {
  const name = String(value ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) throw new GameError('请输入昵称', 'INVALID_NAME');
  if (Array.from(name).length > maxLength) {
    throw new GameError(`昵称不能超过 ${maxLength} 个字`, 'INVALID_NAME');
  }
  return name;
}

export function sanitizeTitle(value: unknown, fallback: string): string {
  const title = String(value ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(title || fallback).slice(0, 28).join('');
}

function assertConfig(maxPlayers: number, turnSeconds: number): void {
  if (![2, 3, 4].includes(maxPlayers)) {
    throw new GameError('牌局人数必须为 2–4 人', 'INVALID_CONFIG');
  }
  if (!Number.isInteger(turnSeconds) || turnSeconds < MIN_TURN_SECONDS || turnSeconds > MAX_TURN_SECONDS) {
    throw new GameError(`回合时限需在 ${MIN_TURN_SECONDS}–${MAX_TURN_SECONDS} 秒之间`, 'INVALID_CONFIG');
  }
}

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function createPlayer(id: string, name: string, avatar: string, isBot: boolean, seat: number): Player {
  return {
    id,
    name,
    avatar,
    isBot,
    seat,
    tokens: emptyTokenRecord(),
    bonuses: emptyGemRecord(),
    purchased: [],
    reserved: [],
    nobles: [],
  };
}

function pushLog(
  room: Room,
  kind: LogEntry['kind'],
  text: string,
  at: number,
  playerId?: string,
): void {
  room.logs.push({ id: newId('log'), at, kind, text, ...(playerId ? { playerId } : {}) });
  if (room.logs.length > MAX_LOGS) room.logs.splice(0, room.logs.length - MAX_LOGS);
}

function touch(room: Room, now: number): void {
  room.updatedAt = now;
  room.version += 1;
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function avatarFor(room: Room): string {
  const used = new Set(room.players.map((player) => player.avatar));
  return AVATARS.find((avatar) => !used.has(avatar.id))?.id ?? AVATARS[room.players.length % AVATARS.length].id;
}

function reseat(players: Player[]): void {
  players.forEach((player, index) => {
    player.seat = index;
  });
}

function currentPlayer(room: Room): Player {
  const player = room.players[room.turn];
  if (!player) throw new GameError('当前玩家不存在', 'CORRUPT_ROOM');
  return player;
}

export function currentPlayerOf(room: Room): Player {
  return currentPlayer(room);
}

export interface NewRoomInput {
  id: string;
  title?: string;
  hostId: string;
  hostName: string;
  maxPlayers: number;
  turnSeconds: number;
  isPublic: boolean;
  now: number;
}

export function createWaitingRoom(input: NewRoomInput): Room {
  assertConfig(input.maxPlayers, input.turnSeconds);
  const hostName = sanitizeName(input.hostName);
  const room: Room = {
    id: input.id,
    title: sanitizeTitle(input.title, `${hostName} 的牌局`),
    hostId: input.hostId,
    phase: 'waiting',
    config: {
      maxPlayers: input.maxPlayers as 2 | 3 | 4,
      turnSeconds: input.turnSeconds,
      isPublic: input.isPublic,
    },
    players: [createPlayer(input.hostId, hostName, AVATARS[0].id, false, 0)],
    round: 1,
    turn: 0,
    bank: emptyTokenRecord(),
    market: { 1: [], 2: [], 3: [] },
    decks: { 1: [], 2: [], 3: [] },
    nobles: [],
    turnStartedAt: null,
    turnDeadline: null,
    botActAt: null,
    pending: null,
    endgame: null,
    winners: [],
    finalScores: [],
    logs: [],
    chats: [],
    createdAt: input.now,
    updatedAt: input.now,
    version: 0,
  };
  pushLog(room, 'system', `${hostName} 开设了牌局`, input.now);
  touch(room, input.now);
  return room;
}

function assertWaiting(room: Room): void {
  if (room.phase !== 'waiting') throw new GameError('对局已经开始，无法更改座位', 'ROOM_LOCKED');
}

function assertHost(room: Room, actorId: string): void {
  if (room.hostId !== actorId) throw new GameError('只有房主可以执行这个操作', 'NOT_HOST');
}

function nameInUse(room: Room, name: string): boolean {
  const lowered = name.toLocaleLowerCase();
  return room.players.some((player) => player.name.toLocaleLowerCase() === lowered);
}

export function joinWaitingRoom(
  room: Room,
  input: { playerId: string; name: string; now: number },
): Room {
  const next = structuredClone(room);
  assertWaiting(next);
  if (next.players.length >= next.config.maxPlayers) {
    throw new GameError('房间已经坐满了', 'ROOM_FULL');
  }
  const name = sanitizeName(input.name);
  if (nameInUse(next, name)) throw new GameError('这个昵称已被使用，请换一个', 'NAME_TAKEN');
  if (next.players.some((player) => player.id === input.playerId)) {
    throw new GameError('你已经在房间中', 'ALREADY_JOINED');
  }
  next.players.push(
    createPlayer(input.playerId, name, avatarFor(next), false, next.players.length),
  );
  reseat(next.players);
  pushLog(next, 'system', `${name} 加入了牌局`, input.now, input.playerId);
  touch(next, input.now);
  return next;
}

export function leaveWaitingRoom(room: Room, playerId: string, now: number): Room {
  const next = structuredClone(room);
  assertWaiting(next);
  const index = next.players.findIndex((player) => player.id === playerId);
  if (index < 0) throw new GameError('你不在这个牌局中', 'NOT_IN_ROOM');
  const [removed] = next.players.splice(index, 1);
  reseat(next.players);
  pushLog(next, 'system', `${removed.name} 离开了牌局`, now, removed.id);
  if (next.hostId === removed.id) {
    const newHost = next.players.find((player) => !player.isBot) ?? next.players[0];
    next.hostId = newHost?.id ?? '';
    if (newHost) pushLog(next, 'system', `${newHost.name} 成为新房主`, now, newHost.id);
  }
  touch(next, now);
  return next;
}

export function kickWaitingPlayer(room: Room, actorId: string, targetId: string, now: number): Room {
  const next = structuredClone(room);
  assertWaiting(next);
  assertHost(next, actorId);
  if (actorId === targetId) throw new GameError('房主不能移出自己', 'INVALID_TARGET');
  const index = next.players.findIndex((player) => player.id === targetId);
  if (index < 0) throw new GameError('该玩家已不在房间中', 'NOT_IN_ROOM');
  const [removed] = next.players.splice(index, 1);
  reseat(next.players);
  pushLog(next, 'system', `${removed.name} 被房主请出了牌局`, now, removed.id);
  touch(next, now);
  return next;
}

export function addBotToRoom(room: Room, actorId: string, now: number): Room {
  const next = structuredClone(room);
  assertWaiting(next);
  assertHost(next, actorId);
  if (next.players.length >= next.config.maxPlayers) {
    throw new GameError('房间已经坐满了', 'ROOM_FULL');
  }
  const name = BOT_NAMES.find((candidate) => !nameInUse(next, candidate));
  if (!name) throw new GameError('已经没有可用的电脑对手', 'NO_BOT_NAMES');
  const bot = createPlayer(`bot-${crypto.randomUUID().slice(0, 8)}`, name, avatarFor(next), true, next.players.length);
  next.players.push(bot);
  reseat(next.players);
  pushLog(next, 'system', `${name}（电脑）入座了`, now, bot.id);
  touch(next, now);
  return next;
}

function beginTurn(room: Room, now: number): void {
  const player = currentPlayer(room);
  room.turnStartedAt = now;
  room.turnDeadline = now + room.config.turnSeconds * 1000;
  room.botActAt = player.isBot ? now + BOT_DELAY_MS : null;
  room.pending = null;
}

function resetTable(room: Room, now: number, rng: () => number): void {
  for (const player of room.players) {
    player.tokens = emptyTokenRecord();
    player.bonuses = emptyGemRecord();
    player.purchased = [];
    player.reserved = [];
    player.nobles = [];
  }
  reseat(room.players);

  const deckFor = (tier: 1 | 2 | 3): Card[] =>
    shuffle(
      CLASSIC_CARDS.filter((card) => card.tier === tier).map((card) => structuredClone(card)),
      rng,
    );
  room.decks = { 1: deckFor(1), 2: deckFor(2), 3: deckFor(3) };
  room.market = { 1: [], 2: [], 3: [] };
  for (const tier of [1, 2, 3] as const) {
    for (let i = 0; i < 4; i += 1) {
      const card = room.decks[tier].pop();
      if (card) room.market[tier].push(card);
    }
  }

  room.nobles = shuffle(
    CLASSIC_NOBLES.map((noble) => structuredClone(noble)),
    rng,
  ).slice(0, room.players.length + 1);

  const gemTokens = room.players.length === 2 ? 4 : room.players.length === 3 ? 5 : 7;
  room.bank = {
    white: gemTokens,
    blue: gemTokens,
    green: gemTokens,
    red: gemTokens,
    black: gemTokens,
    gold: 5,
  };

  room.phase = 'playing';
  room.round = 1;
  room.turn = Math.min(room.players.length - 1, Math.floor(rng() * room.players.length));
  room.pending = null;
  room.endgame = null;
  room.winners = [];
  room.finalScores = [];
  room.logs = [];
  room.chats = [];
  beginTurn(room, now);
  pushLog(room, 'system', `新的一局开始了 · ${currentPlayer(room).name} 先手`, now);
  touch(room, now);
}

export function startGame(room: Room, actorId: string, now: number, rng: () => number = Math.random): Room {
  const next = structuredClone(room);
  assertWaiting(next);
  assertHost(next, actorId);
  if (next.players.length < 2) throw new GameError('至少需要 2 位玩家才能开始', 'NOT_ENOUGH_PLAYERS');
  if (next.players.length > next.config.maxPlayers) throw new GameError('玩家数量超过房间上限', 'ROOM_FULL');
  resetTable(next, now, rng);
  return next;
}

export function rematch(room: Room, actorId: string, now: number, rng: () => number = Math.random): Room {
  const next = structuredClone(room);
  assertHost(next, actorId);
  if (next.phase !== 'finished') throw new GameError('当前牌局还没有结束', 'NOT_FINISHED');
  if (next.players.length < 2) throw new GameError('至少需要 2 位玩家才能开始', 'NOT_ENOUGH_PLAYERS');
  resetTable(next, now, rng);
  return next;
}

function nonEmptyGemColors(room: Room): GemColor[] {
  return GEM_COLORS.filter((color) => room.bank[color] > 0);
}

function normalizeGemCounts(input: unknown): Partial<Record<GemColor, number>> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new GameError('请选择要拿取的宝石', 'INVALID_GEMS');
  }
  const raw = input as Record<string, unknown>;
  const counts: Partial<Record<GemColor, number>> = {};
  for (const key of Object.keys(raw)) {
    if (!GEM_COLORS.includes(key as GemColor)) throw new GameError('不能直接拿取黄金', 'INVALID_GEMS');
    const value = raw[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new GameError('宝石数量不合法', 'INVALID_GEMS');
    }
    if (value > 0) counts[key as GemColor] = value;
  }
  return counts;
}

function validateTake(room: Room, tokens: Partial<Record<GemColor, number>>): void {
  const entries = GEM_COLORS.filter((color) => (tokens[color] ?? 0) > 0).map(
    (color) => [color, tokens[color] ?? 0] as const,
  );
  if (entries.length === 0) throw new GameError('请选择要拿取的宝石', 'INVALID_GEMS');
  for (const [color, count] of entries) {
    if (count > room.bank[color]) {
      throw new GameError(`${GEM_LABELS[color]}库存不足`, 'INSUFFICIENT_BANK');
    }
  }
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  const availableColors = nonEmptyGemColors(room).length;

  if (entries.length === 3) {
    if (total !== 3 || entries.some(([, count]) => count !== 1)) {
      throw new GameError('拿取三色宝石时，每种只能拿 1 枚', 'INVALID_GEMS');
    }
    return;
  }
  if (entries.length === 2) {
    if (total !== 2 || entries.some(([, count]) => count !== 1)) {
      throw new GameError('拿取两色宝石时，每种只能拿 1 枚', 'INVALID_GEMS');
    }
    if (availableColors >= 3) {
      throw new GameError('牌库中还有三种以上宝石，请拿取三枚不同颜色的宝石', 'INVALID_GEMS');
    }
    return;
  }
  if (entries.length === 1) {
    const [color, count] = entries[0];
    if (count === 2 && room.bank[color] < 4) {
      throw new GameError('只有该颜色至少剩 4 枚时，才能一次拿 2 枚', 'INVALID_GEMS');
    }
    if (count === 2) return;
    if (count === 1 && availableColors === 1 && room.bank[color] < 4) return;
    throw new GameError('拿取宝石的组合不符合规则', 'INVALID_GEMS');
  }
  throw new GameError('单次最多拿取 3 枚宝石', 'INVALID_GEMS');
}

function requirePending<T extends Pending['type']>(
  room: Room,
  type: T,
): Extract<Pending, { type: T }> {
  if (!room.pending || room.pending.type !== type) {
    throw new GameError('当前需要先处理上一步的选择', 'PENDING_REQUIRED');
  }
  return room.pending as Extract<Pending, { type: T }>;
}

function enterPendingDiscard(room: Room, player: Player, now: number): boolean {
  const excess = totalTokens(player) - MAX_TOKENS;
  if (excess <= 0) return false;
  room.pending = { type: 'discard', playerId: player.id, count: excess };
  room.turnDeadline = now + PENDING_GRACE_MS;
  room.botActAt = player.isBot ? now + BOT_DELAY_MS : null;
  return true;
}

function applyTake(room: Room, player: Player, rawTokens: unknown, now: number): void {
  const tokens = normalizeGemCounts(rawTokens);
  validateTake(room, tokens);
  for (const color of GEM_COLORS) {
    const count = tokens[color] ?? 0;
    room.bank[color] -= count;
    player.tokens[color] += count;
  }
  pushLog(room, 'action', `${player.name} 拿取了 ${describeTokens(tokens)}`, now, player.id);
  if (!enterPendingDiscard(room, player, now)) advanceTurn(room, now);
}

function applyReserve(
  room: Room,
  player: Player,
  action: Extract<GameAction, { type: 'reserve' }>,
  now: number,
): void {
  if (player.reserved.length >= MAX_RESERVED) {
    throw new GameError(`最多只能预留 ${MAX_RESERVED} 张卡牌`, 'RESERVED_LIMIT');
  }
  const tier = action.tier;
  if (![1, 2, 3].includes(tier)) throw new GameError('卡牌等级不合法', 'INVALID_CARD');
  let card: Card | undefined;
  let blind = false;
  if (action.cardId) {
    const index = room.market[tier].findIndex((candidate) => candidate.id === action.cardId);
    if (index < 0) throw new GameError('这张卡牌已经不在市场上', 'CARD_UNAVAILABLE');
    [card] = room.market[tier].splice(index, 1);
    const replacement = room.decks[tier].pop();
    if (replacement) room.market[tier].splice(index, 0, replacement);
  } else {
    card = room.decks[tier].pop();
    if (!card) throw new GameError('这一等级的牌堆已经空了', 'DECK_EMPTY');
    blind = true;
  }
  player.reserved.push(card);
  let goldText = '';
  if (room.bank.gold > 0) {
    room.bank.gold -= 1;
    player.tokens.gold += 1;
    goldText = '，并获得 1 枚黄金';
  }
  pushLog(
    room,
    'action',
    blind
      ? `${player.name} 从 ${tier} 级牌堆秘密预留了一张牌${goldText}`
      : `${player.name} 预留了 ${describeCard(card)}${goldText}`,
    now,
    player.id,
  );
  if (!enterPendingDiscard(room, player, now)) advanceTurn(room, now);
}

export interface PaymentPreview {
  affordable: boolean;
  tokens: GemRecord;
  goldUsed: number;
  shortfall: number;
}

export function calculatePayment(player: Pick<Player, 'bonuses' | 'tokens'>, card: Card): PaymentPreview {
  const tokens = emptyGemRecord();
  let goldUsed = 0;
  let shortfall = 0;
  for (const color of GEM_COLORS) {
    const need = Math.max(0, (card.cost[color] ?? 0) - player.bonuses[color]);
    const paid = Math.min(player.tokens[color], need);
    tokens[color] = paid;
    const missing = need - paid;
    goldUsed += missing;
    shortfall += missing;
  }
  const affordable = goldUsed <= player.tokens.gold;
  return {
    affordable,
    tokens,
    goldUsed,
    shortfall: affordable ? 0 : Math.max(0, shortfall - player.tokens.gold),
  };
}

function findQualifyingNobles(room: Room, player: Player): Noble[] {
  return room.nobles.filter((noble) =>
    GEM_COLORS.every((color) => (player.bonuses[color] ?? 0) >= (noble.requirement[color] ?? 0)),
  );
}

function awardNoble(room: Room, player: Player, noble: Noble, now: number): void {
  const index = room.nobles.findIndex((candidate) => candidate.id === noble.id);
  if (index < 0) throw new GameError('这位贵族已经离开了', 'NOBLE_UNAVAILABLE');
  room.nobles.splice(index, 1);
  player.nobles.push(noble);
  pushLog(room, 'action', `${player.name} 迎来了一位贵族（+${noble.points} 分）`, now, player.id);
}

function applyBuy(
  room: Room,
  player: Player,
  action: Extract<GameAction, { type: 'buy' }>,
  now: number,
): void {
  let card: Card | undefined;
  let marketTier: 1 | 2 | 3 | null = null;
  let marketIndex = -1;
  if (action.source === 'reserved') {
    const index = player.reserved.findIndex((candidate) => candidate.id === action.cardId);
    if (index < 0) throw new GameError('你没有预留这张卡牌', 'CARD_UNAVAILABLE');
    card = player.reserved[index];
  } else if (action.source === 'market') {
    for (const tier of [1, 2, 3] as const) {
      const index = room.market[tier].findIndex((candidate) => candidate.id === action.cardId);
      if (index >= 0) {
        marketTier = tier;
        marketIndex = index;
        card = room.market[tier][index];
        break;
      }
    }
  } else {
    throw new GameError('购买来源不合法', 'INVALID_CARD');
  }
  if (!card) throw new GameError('这张卡牌已经不在原位置', 'CARD_UNAVAILABLE');

  const payment = calculatePayment(player, card);
  if (!payment.affordable) {
    throw new GameError(`还缺少 ${payment.shortfall} 枚宝石（可用黄金替代）`, 'CANNOT_AFFORD');
  }
  for (const color of GEM_COLORS) {
    player.tokens[color] -= payment.tokens[color];
    room.bank[color] += payment.tokens[color];
  }
  player.tokens.gold -= payment.goldUsed;
  room.bank.gold += payment.goldUsed;

  if (marketTier !== null) {
    room.market[marketTier].splice(marketIndex, 1);
    const replacement = room.decks[marketTier].pop();
    if (replacement) room.market[marketTier].splice(marketIndex, 0, replacement);
  } else {
    player.reserved = player.reserved.filter((candidate) => candidate.id !== card!.id);
  }
  player.purchased.push(card);
  player.bonuses[card.bonus] += 1;
  pushLog(
    room,
    'action',
    `${player.name} 购入了 ${describeCard(card)}${card.points > 0 ? `（+${card.points} 分）` : ''}`,
    now,
    player.id,
  );

  const qualifying = findQualifyingNobles(room, player);
  if (qualifying.length === 0) {
    checkEndgameAndAdvance(room, now);
  } else if (qualifying.length === 1 || player.isBot) {
    awardNoble(room, player, qualifying[0], now);
    checkEndgameAndAdvance(room, now);
  } else {
    room.pending = {
      type: 'noble',
      playerId: player.id,
      choices: qualifying.map((noble) => noble.id),
    };
    room.turnDeadline = now + PENDING_GRACE_MS;
    room.botActAt = null;
  }
}

function applyNobleChoice(room: Room, player: Player, nobleId: string, now: number): void {
  const pending = requirePending(room, 'noble');
  if (pending.playerId !== player.id || !pending.choices.includes(nobleId)) {
    throw new GameError('请选择一位符合条件的贵族', 'INVALID_NOBLE');
  }
  const noble = room.nobles.find((candidate) => candidate.id === nobleId);
  if (!noble) throw new GameError('这位贵族已经离开了', 'NOBLE_UNAVAILABLE');
  awardNoble(room, player, noble, now);
  room.pending = null;
  checkEndgameAndAdvance(room, now);
}

function normalizeDiscard(input: unknown): Partial<Record<TokenColor, number>> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new GameError('请选择要归还的宝石', 'INVALID_DISCARD');
  }
  const raw = input as Record<string, unknown>;
  const result: Partial<Record<TokenColor, number>> = {};
  for (const key of Object.keys(raw)) {
    if (!TOKEN_COLORS.includes(key as TokenColor)) throw new GameError('宝石类型不合法', 'INVALID_DISCARD');
    const value = raw[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new GameError('归还数量不合法', 'INVALID_DISCARD');
    }
    if (value > 0) result[key as TokenColor] = value;
  }
  return result;
}

function applyDiscard(room: Room, player: Player, rawTokens: unknown, now: number): void {
  const pending = requirePending(room, 'discard');
  const tokens = normalizeDiscard(rawTokens);
  const total = TOKEN_COLORS.reduce((sum, color) => sum + (tokens[color] ?? 0), 0);
  if (total !== pending.count) {
    throw new GameError(`需要归还 ${pending.count} 枚宝石`, 'INVALID_DISCARD');
  }
  for (const color of TOKEN_COLORS) {
    const count = tokens[color] ?? 0;
    if (count > player.tokens[color]) throw new GameError('归还数量超过了持有数量', 'INVALID_DISCARD');
  }
  for (const color of TOKEN_COLORS) {
    const count = tokens[color] ?? 0;
    player.tokens[color] -= count;
    room.bank[color] += count;
  }
  room.pending = null;
  pushLog(room, 'action', `${player.name} 归还了 ${describeTokens(tokens)}`, now, player.id);
  advanceTurn(room, now);
}

export function autoPendingAction(room: Room): GameAction {
  if (!room.pending) throw new GameError('当前没有待处理的决策', 'NO_PENDING');
  if (room.pending.type === 'noble') {
    return { type: 'noble', nobleId: room.pending.choices[0] };
  }
  const player = currentPlayer(room);
  let remaining = room.pending.count;
  const order = [...GEM_COLORS].sort((a, b) => player.tokens[b] - player.tokens[a]);
  const tokens: Partial<Record<TokenColor, number>> = {};
  for (const color of order) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, player.tokens[color]);
    if (take > 0) {
      tokens[color] = take;
      remaining -= take;
    }
  }
  if (remaining > 0 && player.tokens.gold > 0) {
    tokens.gold = Math.min(remaining, player.tokens.gold);
    remaining -= tokens.gold;
  }
  return { type: 'discard', tokens };
}

export function applyAction(
  room: Room,
  playerId: string,
  action: GameAction,
  now: number,
): Room {
  const next = structuredClone(room);
  if (next.phase !== 'playing') throw new GameError('当前没有正在进行的对局', 'NOT_PLAYING');
  const player = currentPlayer(next);
  if (player.id !== playerId) throw new GameError('还没轮到你行动', 'NOT_YOUR_TURN');

  if (next.pending) {
    const pending = next.pending;
    if (pending.playerId !== playerId) throw new GameError('请等待对方完成选择', 'PENDING_REQUIRED');
    if (pending.type === 'discard' && action.type === 'discard') {
      applyDiscard(next, player, action.tokens, now);
    } else if (pending.type === 'noble' && action.type === 'noble') {
      applyNobleChoice(next, player, action.nobleId, now);
    } else {
      throw new GameError(
        pending.type === 'discard'
          ? `请先归还 ${pending.count} 枚宝石`
          : '请先选择一位贵族',
        'PENDING_REQUIRED',
      );
    }
  } else {
    switch (action.type) {
      case 'take':
        applyTake(next, player, action.tokens, now);
        break;
      case 'reserve':
        applyReserve(next, player, action, now);
        break;
      case 'buy':
        applyBuy(next, player, action, now);
        break;
      case 'discard':
      case 'noble':
        throw new GameError('当前没有需要处理的决策', 'NO_PENDING');
      default:
        throw new GameError('未知的操作', 'INVALID_ACTION');
    }
  }
  touch(next, now);
  return next;
}

function advanceTurn(room: Room, now: number): void {
  room.pending = null;
  const nextIndex = (room.turn + 1) % room.players.length;
  if (room.endgame && nextIndex === room.endgame.turnIndex) {
    finishGame(room, now);
    return;
  }
  if (nextIndex === 0) room.round += 1;
  room.turn = nextIndex;
  beginTurn(room, now);
}

function checkEndgameAndAdvance(room: Room, now: number): void {
  const player = currentPlayer(room);
  if (!room.endgame && playerScore(player) >= WINNING_SCORE) {
    room.endgame = { playerId: player.id, turnIndex: room.turn } satisfies Endgame;
    pushLog(
      room,
      'round',
      `${player.name} 率先达到 ${WINNING_SCORE} 分，其余玩家完成本轮后结算`,
      now,
      player.id,
    );
  }
  advanceTurn(room, now);
}

function finishGame(room: Room, now: number): void {
  const rows: ScoreRow[] = room.players
    .map((player) => ({
      playerId: player.id,
      name: player.name,
      avatar: player.avatar,
      isBot: player.isBot,
      score: playerScore(player),
      cardCount: player.purchased.length,
      nobleCount: player.nobles.length,
    }))
    .sort((a, b) => b.score - a.score || a.cardCount - b.cardCount || a.name.localeCompare(b.name));
  const best = rows[0];
  room.winners = rows
    .filter((row) => row.score === best.score && row.cardCount === best.cardCount)
    .map((row) => row.playerId);
  room.finalScores = rows;
  room.phase = 'finished';
  room.pending = null;
  room.endgame = null;
  room.turnDeadline = null;
  room.botActAt = null;
  room.turnStartedAt = null;
  const winners = rows.filter((row) => room.winners.includes(row.playerId));
  pushLog(
    room,
    'final',
    `对局结束 · ${winners.map((winner) => winner.name).join('、')} 获胜（${winningTieText(winners)}）`,
    now,
  );
}

function winningTieText(winners: ScoreRow[]): string {
  if (winners.length > 1) return `${winners[0].score} 分并列`;
  return `${winners[0].score} 分`;
}

export function skipTurnOnTimeout(room: Room, now: number): Room {
  const next = structuredClone(room);
  if (next.phase !== 'playing') return next;
  if (next.pending) {
    throw new GameError('请先处理待定决策', 'PENDING');
  }
  const player = currentPlayer(next);
  pushLog(next, 'system', `${player.name} 思考超时，跳过了本回合`, now, player.id);
  advanceTurn(next, now);
  touch(next, now);
  return next;
}

export function addChatMessage(
  room: Room,
  playerId: string,
  rawText: string,
  now: number,
): Room {
  const next = structuredClone(room);
  const player = next.players.find((candidate) => candidate.id === playerId);
  if (!player) throw new GameError('你不在这个牌局中', 'NOT_IN_ROOM');
  const text = String(rawText ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (!text) throw new GameError('消息不能为空', 'EMPTY_CHAT');
  if (Array.from(text).length > 180) throw new GameError('消息不能超过 180 个字', 'CHAT_TOO_LONG');
  next.chats.push({
    id: newId('chat'),
    at: now,
    playerId,
    name: player.name,
    avatar: player.avatar,
    text,
  });
  if (next.chats.length > MAX_CHATS) next.chats.splice(0, next.chats.length - MAX_CHATS);
  touch(next, now);
  return next;
}

export function buildView(
  room: Room,
  viewerId: string,
  connectedIds: Iterable<string>,
  serverNow: number,
): GameView {
  const connected = new Set(connectedIds);
  const players: PlayerView[] = room.players.map((player) => ({
    id: player.id,
    name: player.name,
    avatar: player.avatar,
    isBot: player.isBot,
    isHost: player.id === room.hostId,
    connected: player.isBot || connected.has(player.id),
    seat: player.seat,
    tokens: { ...player.tokens },
    bonuses: { ...player.bonuses },
    purchased: player.purchased,
    reserved: player.id === viewerId ? player.reserved : [],
    reservedCount: player.reserved.length,
    nobles: player.nobles,
    score: playerScore(player),
  }));
  return {
    id: room.id,
    title: room.title,
    hostId: room.hostId,
    phase: room.phase,
    config: room.config,
    players,
    round: room.round,
    turn: room.turn,
    bank: { ...room.bank },
    market: {
      1: [...room.market[1]],
      2: [...room.market[2]],
      3: [...room.market[3]],
    },
    deckCounts: {
      1: room.decks[1].length,
      2: room.decks[2].length,
      3: room.decks[3].length,
    },
    nobles: room.nobles,
    turnStartedAt: room.turnStartedAt,
    turnDeadline: room.turnDeadline,
    pending: room.pending,
    endgame: room.endgame,
    winners: room.winners,
    finalScores: room.finalScores,
    logs: room.logs,
    chats: room.chats,
    version: room.version,
    serverNow,
  };
}

export function makeRoomId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 5; i += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
}

export function roomSummary(room: Room): {
  id: string;
  title: string;
  hostName: string;
  playerCount: number;
  maxPlayers: 2 | 3 | 4;
  turnSeconds: number;
  createdAt: number;
  updatedAt: number;
} {
  return {
    id: room.id,
    title: room.title,
    hostName: room.players.find((player) => player.id === room.hostId)?.name ?? '房主',
    playerCount: room.players.length,
    maxPlayers: room.config.maxPlayers,
    turnSeconds: room.config.turnSeconds,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}
