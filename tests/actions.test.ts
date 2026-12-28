import { describe, expect, it } from 'vitest';
import { CLASSIC_NOBLES } from '../shared/cards';
import {
  GameError,
  MAX_TOKENS,
  applyAction,
  autoPendingAction,
  buildView,
  calculatePayment,
  playerScore,
  skipTurnOnTimeout,
  totalTokens,
} from '../shared/engine';
import { TOKEN_COLORS, type GemColor, type TokenColor } from '../shared/types';
import {
  NOW,
  act,
  actor,
  currentId,
  forceTurn,
  makeCard,
  makeGame,
  marketCard,
  resetTokens,
} from './support';

describe('taking gem tokens', () => {
  it('takes three different colors and passes the turn', () => {
    let game = forceTurn(makeGame({ players: 3 }), 0);
    game.bank = { white: 7, blue: 7, green: 7, red: 7, black: 7, gold: 5 };
    const before = actor(game).tokens;
    const next = act(game, { type: 'take', tokens: { red: 1, blue: 1, green: 1 } });
    expect(actor(next).id).toBe('p1');
    const player = next.players[0];
    expect(player.tokens.red).toBe(before.red + 1);
    expect(player.tokens.blue).toBe(before.blue + 1);
    expect(player.tokens.green).toBe(before.green + 1);
    expect(next.bank.red).toBe(6);
    expect(next.round).toBe(1);
    expect(next.logs.at(-1)?.text).toContain('拿取了 1 枚蓝宝石、1 枚祖母绿、1 枚红宝石');
  });

  it.each([
    [{ red: 1, blue: 1 }],
    [{ red: 1, blue: 1, green: 1, black: 1 }],
    [{ red: 2, blue: 1 }],
    [{ red: 1 }],
    [{ red: 1, blue: 1, green: 1, black: 1, white: 1 }],
  ])('rejects invalid standard take %j', (tokens) => {
    const game = forceTurn(makeGame({ players: 3 }), 0);
    game.bank = { white: 7, blue: 7, green: 7, red: 7, black: 7, gold: 5 };
    expect(() => act(game, { type: 'take', tokens: tokens as Record<GemColor, number> })).toThrowError(
      GameError,
    );
    expect(game.turn).toBe(0);
  });

  it('never allows gold to be taken directly', () => {
    const game = forceTurn(makeGame({ players: 3 }), 0);
    game.bank = { white: 7, blue: 7, green: 7, red: 7, black: 7, gold: 5 };
    expect(() =>
      act(game, { type: 'take', tokens: { gold: 1 } as unknown as Record<GemColor, number> }),
    ).toThrowError(/不能直接拿取黄金/);
  });

  it('only allows two of a color when at least four remain', () => {
    const game = forceTurn(makeGame({ players: 3 }), 0);
    game.bank = { white: 7, blue: 7, green: 7, red: 4, black: 7, gold: 5 };
    const next = act(game, { type: 'take', tokens: { red: 2 } });
    expect(next.players[0].tokens.red).toBe(2);
    expect(next.bank.red).toBe(2);

    const blocked = forceTurn(makeGame({ players: 3 }), 0);
    blocked.bank = { white: 7, blue: 7, green: 7, red: 3, black: 7, gold: 5 };
    expect(() => act(blocked, { type: 'take', tokens: { red: 2 } })).toThrowError(/至少剩 4 枚/);
  });

  it('handles depleted banks with the allowed fewer-color rules', () => {
    const twoColors = forceTurn(makeGame({ players: 3 }), 0);
    twoColors.bank = { white: 0, blue: 2, green: 0, red: 2, black: 0, gold: 5 };
    const next = act(twoColors, { type: 'take', tokens: { blue: 1, red: 1 } });
    expect(next.players[0].tokens.blue).toBe(1);
    expect(next.players[0].tokens.red).toBe(1);

    const oneColor = forceTurn(makeGame({ players: 3 }), 0);
    oneColor.bank = { white: 0, blue: 0, green: 0, red: 3, black: 0, gold: 5 };
    const single = act(oneColor, { type: 'take', tokens: { red: 1 } });
    expect(single.players[0].tokens.red).toBe(1);
    expect(() => act(oneColor, { type: 'take', tokens: { red: 2 } })).toThrowError(/至少剩 4 枚/);
  });

  it('rejects taking more than the bank holds', () => {
    const game = forceTurn(makeGame({ players: 3 }), 0);
    game.bank = { white: 0, blue: 0, green: 3, red: 0, black: 0, gold: 5 };
    expect(() => act(game, { type: 'take', tokens: { green: 1 } })).not.toThrow();
    const empty = forceTurn(makeGame({ players: 3 }), 0);
    empty.bank.red = 0;
    expect(() => act(empty, { type: 'take', tokens: { red: 2, blue: 1 } })).toThrowError(/库存不足|不符合规则/);
  });
});

describe('the ten-token hand limit', () => {
  it('pauses the turn and requires returning exactly the excess', () => {
    let game = forceTurn(makeGame({ players: 2 }), 0);
    resetTokens(game, 0, { white: 5, blue: 4 });
    game.bank = { white: 2, blue: 2, green: 4, red: 4, black: 4, gold: 5 };
    const pending = act(game, { type: 'take', tokens: { green: 1, red: 1, black: 1 } });
    expect(pending.pending).toEqual({ type: 'discard', playerId: 'p0', count: 2 });
    expect(pending.turn).toBe(0);
    expect(totalTokens(pending.players[0])).toBe(12);
    expect(() => applyAction(pending, 'p1', { type: 'take', tokens: { white: 1 } }, NOW)).toThrowError(
      /还没轮到/,
    );
    expect(() => act(pending, { type: 'take', tokens: { red: 1 } })).toThrowError(/请先归还 2 枚/);
    expect(() => act(pending, { type: 'discard', tokens: { white: 1 } })).toThrowError(/需要归还 2 枚/);
    const resolved = act(pending, { type: 'discard', tokens: { white: 2 } }, NOW + 30_000);
    expect(resolved.pending).toBeNull();
    expect(totalTokens(resolved.players[0])).toBe(MAX_TOKENS);
    expect(resolved.turn).toBe(1);
    const view = buildView(pending, 'p0', ['p0'], NOW);
    expect(view.pending?.type).toBe('discard');
  });

  it('produces a valid automatic discard for timeouts', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    resetTokens(game, 0, { white: 5, blue: 4 });
    game.bank = { white: 2, blue: 2, green: 4, red: 4, black: 4, gold: 5 };
    const pending = act(game, { type: 'take', tokens: { green: 1, red: 1, black: 1 } });
    const automatic = autoPendingAction(pending);
    expect(automatic.type).toBe('discard');
    const resolved = applyAction(pending, 'p0', automatic, NOW + 30_000);
    expect(totalTokens(resolved.players[0])).toBe(10);
    expect(resolved.turn).toBe(1);
  });

  it('also enforces the limit after reserving a gold', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    resetTokens(game, 0, { white: 4, blue: 3, green: 3 });
    const pending = act(game, { type: 'reserve', tier: 1, cardId: game.market[1][0].id });
    expect(pending.pending?.type).toBe('discard');
    expect(pending.pending).toMatchObject({ count: 1 });
    expect(pending.players[0].tokens.gold).toBe(1);
  });
});

describe('reserving cards', () => {
  it('reserves a face-up card, replaces it, takes a gold and ends the turn', () => {
    const game = forceTurn(makeGame({ players: 3 }), 0);
    const original = game.market[2][1];
    const deckBefore = game.decks[2].length;
    const topDeck = game.decks[2].at(-1)!;
    const next = act(game, { type: 'reserve', tier: 2, cardId: original.id });
    const player = next.players[0];
    expect(player.reserved.map((card) => card.id)).toEqual([original.id]);
    expect(player.tokens.gold).toBe(1);
    expect(next.bank.gold).toBe(4);
    expect(next.market[2][1].id).toBe(topDeck.id);
    expect(next.decks[2]).toHaveLength(deckBefore - 1);
    expect(actor(next).id).toBe('p1');
    expect(next.logs.at(-1)?.text).toContain('预留了');
  });

  it('supports a blind reserve without leaking the card in logs or public state', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    const topDeck = game.decks[3].at(-1)!;
    const next = act(game, { type: 'reserve', tier: 3, cardId: null });
    expect(next.players[0].reserved[0].id).toBe(topDeck.id);
    expect(next.logs.at(-1)?.text).not.toContain(topDeck.id);
    expect(next.logs.at(-1)?.text).toContain('秘密预留');
    const self = buildView(next, 'p0', ['p0'], NOW);
    const other = buildView(next, 'p1', ['p0', 'p1'], NOW);
    expect(self.players[0].reserved[0].id).toBe(topDeck.id);
    expect(other.players[0].reserved).toEqual([]);
    expect(other.players[0].reservedCount).toBe(1);
  });

  it('enforces the three-card reserve limit and still allows reserving without gold', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    game.players[0].reserved = game.market[1].slice(0, 3);
    game.market[1] = [];
    expect(() => act(game, { type: 'reserve', tier: 2, cardId: null })).toThrowError(/最多只能预留 3 张/);
    const noGold = forceTurn(makeGame({ players: 2 }), 0);
    noGold.bank.gold = 0;
    const next = act(noGold, { type: 'reserve', tier: 1, cardId: noGold.market[1][0].id });
    expect(next.players[0].tokens.gold).toBe(0);
    expect(next.players[0].reserved).toHaveLength(1);
  });

  it('rejects reserving from an empty deck', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    game.decks[1] = [];
    expect(() => act(game, { type: 'reserve', tier: 1, cardId: null })).toThrowError(/牌堆已经空了/);
  });
});

describe('purchasing cards', () => {
  it('applies bonuses and takes colored gems before gold', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    const card = marketCard(game, makeCard(2, 'TEST-1', 2, 'red', { white: 2, blue: 2, black: 1 }));
    game.decks[2] = [];
    game.players[0].bonuses = { white: 2, blue: 0, green: 0, red: 0, black: 0 };
    resetTokens(game, 0, { blue: 1, black: 1, gold: 1 });
    const bankBefore = { ...game.bank };
    const next = act(game, { type: 'buy', cardId: card.id, source: 'market' });
    const player = next.players[0];
    expect(player.purchased.map((item) => item.id)).toEqual(['TEST-1']);
    expect(player.bonuses.red).toBe(1);
    expect(player.tokens).toMatchObject({ white: 0, blue: 0, black: 0, gold: 0 });
    expect(playerScore(player)).toBe(2);
    expect(next.bank).toEqual({
      ...bankBefore,
      blue: bankBefore.blue + 1,
      black: bankBefore.black + 1,
      gold: bankBefore.gold + 1,
    });
    expect(next.market[2]).toHaveLength(0);
    expect(actor(next).id).toBe('p1');
  });

  it('checks affordability and reports the shortfall', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    const card = marketCard(game, makeCard(1, 'TEST-2', 0, 'green', { red: 3 }));
    resetTokens(game, 0, { red: 1, gold: 1 });
    expect(calculatePayment(game.players[0], card)).toMatchObject({
      affordable: false,
      goldUsed: 2,
      shortfall: 1,
    });
    expect(() => act(game, { type: 'buy', cardId: card.id, source: 'market' })).toThrowError(
      /还缺少 1 枚宝石/,
    );
    expect(game.players[0].purchased).toHaveLength(0);
  });

  it('buys a reserved card and does not refill the market', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    const reserved = game.market[1][0];
    game.players[0].reserved = [reserved];
    game.market[1] = game.market[1].slice(1);
    resetTokens(game, 0, { white: 10 });
    game.players[0].bonuses = { white: 10, blue: 10, green: 10, red: 10, black: 10 };
    const next = act(game, { type: 'buy', cardId: reserved.id, source: 'reserved' });
    expect(next.players[0].reserved).toHaveLength(0);
    expect(next.players[0].purchased[0].id).toBe(reserved.id);
    expect(next.market[1]).toHaveLength(3);
  });

  it('rejects buying a reserved card from the market and vice versa', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    const market = game.market[1][0];
    expect(() => act(game, { type: 'buy', cardId: market.id, source: 'reserved' })).toThrowError(
      /没有预留/,
    );
    game.players[0].reserved = [market];
    game.market[1] = game.market[1].filter((card) => card.id !== market.id);
    expect(() => act(game, { type: 'buy', cardId: market.id, source: 'market' })).toThrowError(
      /不在原位置/,
    );
  });

  it('keeps the total gem supply constant through takes, reserves and purchases', () => {
    let game = forceTurn(makeGame({ players: 2 }), 0);
    const totalSupply = () => {
      const held = game.players.reduce(
        (sum, player) =>
          sum + TOKEN_COLORS.reduce((tokens, color) => tokens + player.tokens[color], 0),
        0,
      );
      return held + TOKEN_COLORS.reduce((sum, color) => sum + game.bank[color], 0);
    };
    const initialSupply = totalSupply();
    game = act(game, { type: 'take', tokens: { white: 1, blue: 1, green: 1 } });
    expect(totalSupply()).toBe(initialSupply);
    game = forceTurn(game, 0);
    game = act(game, { type: 'reserve', tier: 1, cardId: game.market[1][0].id });
    expect(totalSupply()).toBe(initialSupply);
    game = forceTurn(game, 0);
    game.players[0].bonuses = { white: 10, blue: 10, green: 10, red: 10, black: 10 };
    const reserved = game.players[0].reserved[0];
    game = act(game, { type: 'buy', cardId: reserved.id, source: 'reserved' });
    expect(totalSupply()).toBe(initialSupply);
  });
});

describe('nobles', () => {
  it('automatically awards the only qualifying noble', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    const noble = CLASSIC_NOBLES[0];
    game.nobles = [structuredClone(noble)];
    game.players[0].bonuses = { white: 3, blue: 3, green: 3, red: 0, black: 0 };
    const card = marketCard(game, makeCard(1, 'NOBLE-1', 0, 'red'));
    const next = act(game, { type: 'buy', cardId: card.id, source: 'market' });
    expect(next.players[0].nobles.map((item) => item.id)).toEqual([noble.id]);
    expect(next.nobles).toHaveLength(0);
    expect(next.logs.some((log) => log.text.includes('迎来了一位贵族'))).toBe(true);
    expect(next.pending).toBeNull();
  });

  it('lets a human choose when several nobles qualify', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    game.nobles = [structuredClone(CLASSIC_NOBLES[0]), structuredClone(CLASSIC_NOBLES[1])];
    game.players[0].bonuses = { white: 3, blue: 3, green: 3, red: 3, black: 3 };
    const card = marketCard(game, makeCard(1, 'NOBLE-2', 0, 'red'));
    const pending = act(game, { type: 'buy', cardId: card.id, source: 'market' });
    expect(pending.pending).toEqual({
      type: 'noble',
      playerId: 'p0',
      choices: [CLASSIC_NOBLES[0].id, CLASSIC_NOBLES[1].id],
    });
    expect(pending.turn).toBe(0);
    expect(() => act(pending, { type: 'take', tokens: { white: 1 } })).toThrowError(/请先选择一位贵族/);
    const chosen = act(pending, { type: 'noble', nobleId: CLASSIC_NOBLES[1].id });
    expect(chosen.players[0].nobles.map((item) => item.id)).toEqual([CLASSIC_NOBLES[1].id]);
    expect(chosen.nobles.map((item) => item.id)).toEqual([CLASSIC_NOBLES[0].id]);
    expect(chosen.pending).toBeNull();
    expect(chosen.turn).toBe(1);
  });

  it('awards a noble automatically to a bot when several qualify', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    game.players[0].isBot = true;
    game.nobles = [structuredClone(CLASSIC_NOBLES[0]), structuredClone(CLASSIC_NOBLES[1])];
    game.players[0].bonuses = { white: 3, blue: 3, green: 3, red: 3, black: 3 };
    const card = marketCard(game, makeCard(1, 'NOBLE-3', 0, 'red'));
    const next = act(game, { type: 'buy', cardId: card.id, source: 'market' });
    expect(next.players[0].nobles).toHaveLength(1);
    expect(next.pending).toBeNull();
  });
});

describe('timeouts', () => {
  it('skips the turn, records it and advances the clock', () => {
    const game = forceTurn(makeGame({ players: 3 }), 0);
    const next = skipTurnOnTimeout(game, NOW + 61_000);
    expect(next.turn).toBe(1);
    expect(next.logs.at(-1)?.text).toContain('思考超时');
    expect(next.turnDeadline).toBe(NOW + 61_000 + 60_000);
  });

  it('rejects skipping during a pending decision', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    resetTokens(game, 0, { white: 5, blue: 4 });
    game.bank = { white: 2, blue: 2, green: 4, red: 4, black: 4, gold: 5 };
    const pending = act(game, { type: 'take', tokens: { green: 1, red: 1, black: 1 } });
    expect(() => skipTurnOnTimeout(pending, NOW + 100_000)).toThrowError(/待定决策/);
  });
});
