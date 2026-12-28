import {
  GEM_COLORS,
  type Card,
  type GameAction,
  type GemColor,
  type GemCounts,
  type Player,
  type Room,
} from './types';
import {
  MAX_RESERVED,
  autoPendingAction,
  calculatePayment,
  cardCost,
  currentPlayerOf,
  totalTokens,
} from './engine';

interface Candidate {
  card: Card;
  source: 'market' | 'reserved';
}

function effectiveCost(player: Player, card: Card): number {
  return GEM_COLORS.reduce(
    (sum, color) => sum + Math.max(0, (card.cost[color] ?? 0) - player.bonuses[color]),
    0,
  );
}

function bonusDiversity(player: Player, card: Card): number {
  return 4 - Math.min(3, player.bonuses[card.bonus]);
}

interface PlanStats {
  card: Card;
  reserved: boolean;
  remaining: number;
  availableTake: number;
}

function planStats(room: Room, player: Player, card: Card, reserved: boolean): PlanStats {
  let remaining = 0;
  let availableTake = 0;
  for (const color of GEM_COLORS) {
    const need = Math.max(0, (card.cost[color] ?? 0) - player.bonuses[color]);
    remaining += Math.max(0, need - player.tokens[color]);
    if (room.bank[color] > 0) {
      availableTake += Math.min(need, room.bank[color]);
    }
  }
  return {
    card,
    reserved,
    remaining: Math.max(0, remaining - player.tokens.gold),
    availableTake,
  };
}

function planningTarget(room: Room, player: Player): Card | null {
  const candidates: PlanStats[] = [
    ...player.reserved.map((card) => planStats(room, player, card, true)),
    ...[1, 2, 3].flatMap((tier) =>
      room.market[tier as 1 | 2 | 3].map((card) => planStats(room, player, card, false)),
    ),
  ];
  return (
    candidates
      .filter((candidate) => candidate.remaining > 0)
      .slice()
      .sort(
        (a, b) =>
          Number(b.availableTake > 0) - Number(a.availableTake > 0) ||
          a.remaining - b.remaining ||
          b.card.points - a.card.points ||
          bonusDiversity(player, b.card) - bonusDiversity(player, a.card) ||
          effectiveCost(player, a.card) - effectiveCost(player, b.card) ||
          a.card.id.localeCompare(b.card.id),
      )[0]?.card ?? null
  );
}

function choosePurchase(room: Room, player: Player): GameAction | null {
  const candidates: Candidate[] = [
    ...player.reserved.map((card) => ({ card, source: 'reserved' as const })),
    ...[1, 2, 3].flatMap((tier) =>
      room.market[tier as 1 | 2 | 3].map((card) => ({ card, source: 'market' as const })),
    ),
  ].filter(({ card }) => calculatePayment(player, card).affordable);
  if (candidates.length === 0) return null;
  candidates.sort(
    (a, b) =>
      b.card.points - a.card.points ||
      effectiveCost(player, a.card) - effectiveCost(player, b.card) ||
      bonusDiversity(player, b.card) - bonusDiversity(player, a.card) ||
      cardCost(a.card) - cardCost(b.card) ||
      a.card.id.localeCompare(b.card.id),
  );
  const best = candidates[0];
  return { type: 'buy', cardId: best.card.id, source: best.source };
}

function chooseReservation(room: Room, player: Player, lastResort = false): GameAction | null {
  if (player.reserved.length >= MAX_RESERVED) return null;
  const target = [1, 2, 3]
    .flatMap((tier) => room.market[tier as 1 | 2 | 3])
    .filter((card) => lastResort || card.points >= 4)
    .sort(
      (a, b) =>
        (lastResort
          ? planStats(room, player, a, false).remaining - planStats(room, player, b, false).remaining
          : remainingOnly(player, a) - remainingOnly(player, b)) ||
        effectiveCost(player, a) - effectiveCost(player, b) ||
        a.id.localeCompare(b.id),
    )[0];
  if (!target || player.reserved.length >= MAX_RESERVED) return null;
  return { type: 'reserve', tier: target.tier, cardId: target.id };
}

function remainingOnly(player: Player, card: Card): number {
  let remaining = 0;
  for (const color of GEM_COLORS) {
    remaining += Math.max(
      0,
      (card.cost[color] ?? 0) - player.bonuses[color] - player.tokens[color],
    );
  }
  return Math.max(0, remaining - player.tokens.gold);
}

function chooseGemTake(room: Room, player: Player): GameAction | null {
  const available = GEM_COLORS.filter((color) => room.bank[color] > 0);
  if (available.length === 0) return null;
  const target = planningTarget(room, player);
  const deficit = (color: GemColor): number =>
    Math.max(
      0,
      (target?.cost[color] ?? 0) - player.bonuses[color] - player.tokens[color],
    );
  const ranked = available
    .slice()
    .sort(
      (a, b) =>
        deficit(b) - deficit(a) ||
        room.bank[b] - room.bank[a] ||
        player.tokens[a] - player.tokens[b] ||
        GEM_COLORS.indexOf(a) - GEM_COLORS.indexOf(b),
    );
  const tokens: GemCounts = {};
  if (ranked.length >= 3) {
    for (const color of ranked.slice(0, 3)) tokens[color] = 1;
  } else if (ranked.length === 2) {
    for (const color of ranked) tokens[color] = 1;
  } else {
    const color = ranked[0];
    tokens[color] = room.bank[color] >= 4 ? 2 : 1;
  }
  return { type: 'take', tokens };
}

/**
 * Deterministic greedy opponent. It prioritizes immediate points, then works
 * toward the most valuable visible card. It only returns legal actions.
 */
export function chooseBotAction(room: Room): GameAction | null {
  if (room.phase !== 'playing') return null;
  const player = currentPlayerOf(room);
  if (!player.isBot) return null;
  if (room.pending) return autoPendingAction(room);
  const purchase = choosePurchase(room, player);
  if (purchase) return purchase;
  // A single trophy reservation is worthwhile, but only while the bot has
  // almost no tokens. After that it should collect gems and buy cards so the
  // bank keeps circulating.
  if (player.reserved.length === 0 && totalTokens(player) <= 3 && room.bank.gold > 0) {
    const trophy = chooseReservation(room, player);
    if (trophy) return trophy;
  }
  const take = chooseGemTake(room, player);
  if (take) return take;
  // If the colored bank is empty and nothing is affordable, use a reserve
  // action to take gold. Gold is a legal substitute and often reopens a
  // stalled endgame.
  return chooseReservation(room, player, true);
}
