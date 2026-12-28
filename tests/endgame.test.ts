import { describe, expect, it } from 'vitest';
import { CLASSIC_CARDS } from '../shared/cards';
import { chooseBotAction } from '../shared/bot';
import {
  applyAction,
  autoPendingAction,
  buildView,
  playerScore,
  rematch,
  skipTurnOnTimeout,
} from '../shared/engine';
import type { Player, Room } from '../shared/types';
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

function setScore(player: Player, points: number[], withNoble = 0): void {
  player.purchased = points.map((value, index) =>
    makeCard(1, `SCORE-${player.id}-${index}`, value, 'white'),
  );
  if (withNoble) {
    player.nobles = Array.from({ length: withNoble }, (_, index) => ({
      id: `NOBLE-${player.id}-${index}`,
      points: 3,
      requirement: {},
    }));
  }
}

describe('endgame', () => {
  it('finishes the round, then awards victory to the highest score', () => {
    let game = forceTurn(makeGame({ players: 2, seed: 10 }), 0);
    const third = CLASSIC_CARDS.find((card) => card.id === 'L3-09')!;
    game.players[0].purchased = [
      structuredClone(CLASSIC_CARDS.find((card) => card.id === 'L3-01')!),
      structuredClone(CLASSIC_CARDS.find((card) => card.id === 'L3-05')!),
    ];
    game.nobles = [];
    game.players[0].bonuses = { white: 10, blue: 10, green: 10, red: 10, black: 10 };
    game.players[0].tokens = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
    marketCard(game, structuredClone(third));
    game.decks[3] = [];
    const reached = act(game, { type: 'buy', cardId: third.id, source: 'market' });
    expect(playerScore(reached.players[0])).toBe(15);
    expect(reached.phase).toBe('playing');
    expect(reached.endgame).toEqual({ playerId: 'p0', turnIndex: 0 });
    expect(reached.turn).toBe(1);
    expect(reached.logs.some((log) => log.text.includes('率先达到 15 分'))).toBe(true);
    expect(reached.winners).toEqual([]);

    const final = act(reached, { type: 'take', tokens: { white: 1, blue: 1, green: 1 } }, NOW + 9_000);
    expect(final.phase).toBe('finished');
    expect(final.winners).toEqual(['p0']);
    expect(final.finalScores[0].score).toBe(15);
    expect(final.pending).toBeNull();
    expect(final.turnDeadline).toBeNull();
    expect(final.logs.at(-1)?.text).toContain('对局结束');
    const view = buildView(final, 'p0', ['p0', 'p1'], NOW);
    expect(view.phase).toBe('finished');
    expect(view.winners).toEqual(['p0']);

    const fresh = rematch(final, 'p0', NOW + 10_000);
    expect(fresh.phase).toBe('playing');
    expect(fresh.players.every((player) => playerScore(player) === 0)).toBe(true);
    expect(fresh.endgame).toBeNull();
  });

  it('uses fewer purchased cards as the tie-breaker', () => {
    const game = forceTurn(makeGame({ players: 2 }), 1);
    setScore(game.players[0], [5, 5, 5]);
    setScore(game.players[1], [10, 5]);
    game.endgame = { playerId: 'p0', turnIndex: 0 };
    game.turn = 1;
    game.decks[1] = [];
    game.bank = { white: 5, blue: 5, green: 5, red: 5, black: 5, gold: 5 };
    resetTokens(game, 1, {});
    const final = act(game, { type: 'take', tokens: { white: 1, blue: 1, green: 1 } });
    expect(final.phase).toBe('finished');
    expect(final.players.map((player) => playerScore(player))).toEqual([15, 15]);
    expect(final.winners).toEqual(['p1']);
    expect(final.finalScores.map((row) => row.playerId)).toEqual(['p1', 'p0']);
  });

  it('shares the win when both score and card count are equal', () => {
    const game = forceTurn(makeGame({ players: 2 }), 1);
    setScore(game.players[0], [10, 5]);
    setScore(game.players[1], [10, 5]);
    game.endgame = { playerId: 'p0', turnIndex: 0 };
    game.turn = 1;
    game.decks[1] = [];
    game.bank = { white: 5, blue: 5, green: 5, red: 5, black: 5, gold: 5 };
    resetTokens(game, 1, {});
    const final = act(game, { type: 'take', tokens: { white: 1, blue: 1, green: 1 } });
    expect(final.phase).toBe('finished');
    expect(final.winners.sort()).toEqual(['p0', 'p1']);
    expect(final.finalScores.every((row) => row.score === 15)).toBe(true);
  });

  it('does not count the final action as an immediate victory before the round closes', () => {
    let game = forceTurn(makeGame({ players: 3 }), 0);
    setScore(game.players[0], [5, 5, 5]);
    setScore(game.players[2], [10, 5]);
    game.nobles = [];
    game.endgame = { playerId: 'p0', turnIndex: 0 };
    game.turn = 1;
    game.decks[1] = [];
    game.bank = { white: 5, blue: 5, green: 5, red: 5, black: 5, gold: 5 };
    resetTokens(game, 1, {});
    const afterP1 = act(game, { type: 'take', tokens: { white: 1, blue: 1, green: 1 } });
    expect(afterP1.phase).toBe('playing');
    expect(afterP1.turn).toBe(2);
    const final = act(afterP1, { type: 'take', tokens: { white: 1, blue: 1, green: 1 } });
    expect(final.phase).toBe('finished');
    expect(final.winners).toEqual(['p2']);
  });
});

describe('computer opponents', () => {
  it('buys an affordable card before taking gems', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    game.players[0].isBot = true;
    game.nobles = [];
    game.players[0].bonuses = { white: 10, blue: 10, green: 10, red: 10, black: 10 };
    const card = marketCard(game, makeCard(1, 'BOT-BUY', 1, 'red', { white: 2 }));
    game.market[2] = [];
    game.market[3] = [];
    game.players[0].reserved = [];
    game.decks[1] = [];
    const action = chooseBotAction(game);
    expect(action).toEqual({ type: 'buy', cardId: card.id, source: 'market' });
    const next = act(game, action!);
    expect(next.players[0].purchased.map((item) => item.id)).toEqual(['BOT-BUY']);
    expect(next.turn).toBe(1);
  });

  it('reserves a valuable card it cannot yet afford', () => {
    const game = forceTurn(makeGame({ players: 2 }), 0);
    game.players[0].isBot = true;
    game.players[0].tokens = { white: 0, blue: 0, green: 0, red: 0, black: 0, gold: 0 };
    game.players[0].bonuses = { white: 0, blue: 0, green: 0, red: 0, black: 0 };
    const card = makeCard(3, 'BOT-RESERVE', 5, 'red', { white: 7, red: 3 });
    game.market = { 1: [], 2: [], 3: [card] };
    game.nobles = [];
    const action = chooseBotAction(game);
    expect(action).toEqual({ type: 'reserve', tier: 3, cardId: 'BOT-RESERVE' });
    const next = act(game, action!);
    expect(next.players[0].reserved[0].id).toBe('BOT-RESERVE');
  });

  it.each([2, 3, 4])('plays a full %i-bot table to completion with only legal moves', (players) => {
    let game = makeGame({ players, maxPlayers: 4, seed: 40 + players });
    game = forceTurn(game, 0);
    game.players.forEach((player) => {
      player.isBot = true;
    });
    game.pending = null;
    let now = NOW + 1_000;
    let steps = 0;
    const maxSteps = 3000;
    while (game.phase === 'playing' && steps < maxSteps) {
      now += 1_200;
      const current = actor(game);
      if (game.pending) {
        game = applyAction(game, current.id, autoPendingAction(game), now);
      } else {
        const action = chooseBotAction(game);
        if (action) {
          game = applyAction(game, current.id, action, now);
        } else {
          game = skipTurnOnTimeout(game, now);
        }
      }
      steps += 1;
      if (game.phase === 'finished') break;
    }
    expect(game.phase).toBe('finished');
    expect(game.winners.length).toBeGreaterThanOrEqual(1);
    expect(game.finalScores[0].score).toBeGreaterThanOrEqual(15);
    expect(game.finalScores).toHaveLength(players);
    expect(game.logs.at(-1)?.kind).toBe('final');
    expect(steps).toBeLessThan(maxSteps);
  });
});
