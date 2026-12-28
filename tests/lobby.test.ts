import { describe, expect, it } from 'vitest';
import { CLASSIC_CARDS, CLASSIC_NOBLES } from '../shared/cards';
import {
  GameError,
  addBotToRoom,
  addChatMessage,
  buildView,
  createWaitingRoom,
  joinWaitingRoom,
  kickWaitingPlayer,
  leaveWaitingRoom,
  rematch,
  startGame,
} from '../shared/engine';
import { NOW, makeLobby, seededRng } from './support';

describe('lobby', () => {
  it('creates a private waiting room with a host', () => {
    const room = createWaitingRoom({
      id: 'QWERT',
      hostId: 'p0',
      hostName: '  林  ',
      maxPlayers: 3,
      turnSeconds: 60,
      isPublic: false,
      now: NOW,
    });
    expect(room.phase).toBe('waiting');
    expect(room.hostId).toBe('p0');
    expect(room.players).toHaveLength(1);
    expect(room.players[0].name).toBe('林');
    expect(room.logs[0].text).toContain('开设了牌局');
  });

  it('validates name, capacity and duplicate names', () => {
    const room = makeLobby({ players: 2, maxPlayers: 2 });
    expect(() => joinWaitingRoom(room, { playerId: 'p9', name: '新玩家', now: NOW })).toThrowError(
      /坐满/,
    );
    const one = makeLobby({ players: 1 });
    expect(() => joinWaitingRoom(one, { playerId: 'p2', name: '玩家一', now: NOW })).toThrowError(
      /昵称已被使用/,
    );
    expect(() => joinWaitingRoom(one, { playerId: 'p2', name: '   ', now: NOW })).toThrowError(
      /请输入昵称/,
    );
    expect(() =>
      joinWaitingRoom(one, { playerId: 'p2', name: '这是一个非常非常非常非常非常长的名字', now: NOW }),
    ).toThrowError(/不能超过/);
    const next = joinWaitingRoom(one, { playerId: 'p2', name: '新玩家', now: NOW });
    expect(next.players.map((player) => player.avatar)).toEqual(['amber', 'emerald']);
  });

  it('removes players, promotes a new host and kicks guests', () => {
    const room = makeLobby({ players: 3 });
    const afterLeave = leaveWaitingRoom(room, 'p0', NOW + 10);
    expect(afterLeave.hostId).toBe('p1');
    expect(afterLeave.players.map((player) => player.seat)).toEqual([0, 1]);
    expect(afterLeave.logs.some((log) => log.text.includes('成为新房主'))).toBe(true);
    expect(() => kickWaitingPlayer(afterLeave, 'p2', 'p1', NOW)).toThrowError(/只有房主/);
    const kicked = kickWaitingPlayer(afterLeave, 'p1', 'p2', NOW + 20);
    expect(kicked.players.map((player) => player.id)).toEqual(['p1']);
  });

  it('adds a bot only when the host asks and a seat is free', () => {
    const room = makeLobby({ players: 2, maxPlayers: 3 });
    expect(() => addBotToRoom(room, 'p1', NOW)).toThrowError(/只有房主/);
    const withBot = addBotToRoom(room, 'p0', NOW + 1);
    expect(withBot.players[2].isBot).toBe(true);
    expect(withBot.players[2].name).toBe('奥黛丽');
    expect(() => addBotToRoom(withBot, 'p0', NOW)).toThrowError(/坐满/);
  });

  it('only starts with two players and the host permission', () => {
    const one = makeLobby({ players: 1 });
    expect(() => startGame(one, 'p0', NOW, seededRng())).toThrowError(/至少需要 2 位/);
    const room = makeLobby({ players: 2 });
    expect(() => startGame(room, 'p1', NOW, seededRng())).toThrowError(/只有房主/);
    expect(() => rematch(room, 'p0', NOW, seededRng())).toThrowError(/还没有结束/);
  });
});

describe('new game setup', () => {
  it.each([
    [2, 4],
    [3, 5],
    [4, 7],
  ])('sets up the bank and full decks for %i players', (players, gemsEach) => {
    const room = makeLobby({ players, maxPlayers: players as 2 | 3 | 4 });
    const game = startGame(room, 'p0', NOW, seededRng(7));
    expect(game.phase).toBe('playing');
    expect(game.nobles).toHaveLength(players + 1);
    for (const color of ['white', 'blue', 'green', 'red', 'black'] as const) {
      expect(game.bank[color]).toBe(gemsEach);
    }
    expect(game.bank.gold).toBe(5);
    for (const tier of [1, 2, 3] as const) {
      const total = game.decks[tier].length + game.market[tier].length;
      expect(total).toBe(CLASSIC_CARDS.filter((card) => card.tier === tier).length);
      expect(game.market[tier]).toHaveLength(4);
    }
    expect(game.decks[1]).toHaveLength(36);
    expect(game.decks[2]).toHaveLength(26);
    expect(game.decks[3]).toHaveLength(16);
    expect(game.players.every((player) => player.purchased.length === 0)).toBe(true);
    expect(game.turnDeadline).toBeGreaterThan(game.turnStartedAt ?? 0);
  });

  it('keeps the classic card and noble catalog intact', () => {
    expect(CLASSIC_CARDS).toHaveLength(90);
    expect(CLASSIC_CARDS.filter((card) => card.tier === 1)).toHaveLength(40);
    expect(CLASSIC_CARDS.filter((card) => card.tier === 2)).toHaveLength(30);
    expect(CLASSIC_CARDS.filter((card) => card.tier === 3)).toHaveLength(20);
    expect(new Set(CLASSIC_CARDS.map((card) => card.id)).size).toBe(90);
    expect(CLASSIC_NOBLES).toHaveLength(10);
    expect(CLASSIC_NOBLES.every((noble) => noble.points === 3)).toBe(true);
    expect(CLASSIC_CARDS.filter((card) => card.points === 5)).toHaveLength(5);
  });

  it('deals a fresh independent table on rematch', () => {
    const lobby = makeLobby({ players: 3 });
    let game = startGame(lobby, 'p0', NOW, seededRng(1));
    const oldTurn = game.turn;
    game.phase = 'finished';
    game.turn = (oldTurn + 1) % 3;
    const next = rematch(game, 'p0', NOW + 100, seededRng(2));
    expect(next.phase).toBe('playing');
    expect(next.logs[0].text).toContain('新的一局');
    expect(next.logs.some((log) => log.text.includes('对局结束'))).toBe(false);
    expect(next.market[1]).toHaveLength(4);
    expect(next.players.every((player) => player.tokens.gold === 0 && player.purchased.length === 0)).toBe(true);
  });
});

describe('privacy and chat', () => {
  it('hides reserved cards and deck order from other players', () => {
    const room = makeLobby({ players: 2 });
    let game = startGame(room, 'p0', NOW, seededRng(3));
    game.turn = 0;
    const card = game.market[1][0];
    const player = game.players[0];
    player.tokens.gold = 1;
    player.reserved = [card];
    game.market[1] = game.market[1].slice(1);
    const self = buildView(game, 'p0', ['p0'], NOW + 20);
    const other = buildView(game, 'p1', ['p0', 'p1'], NOW + 20);
    expect(self.players[0].reserved).toHaveLength(1);
    expect(self.players[0].reservedCount).toBe(1);
    expect(other.players[0].reserved).toEqual([]);
    expect(other.players[0].reservedCount).toBe(1);
    expect(other.players[0].connected).toBe(true);
    expect(other.players[1].connected).toBe(true);
    expect('decks' in other).toBe(false);
    expect(other.deckCounts[1]).toBe(game.decks[1].length);
    expect(JSON.stringify(other)).not.toContain(game.decks[1][0]?.id ?? 'not-there');
  });

  it('rejects empty, oversized and malformed chat messages', () => {
    const room = makeLobby({ players: 2 });
    expect(() => addChatMessage(room, 'p0', '   ', NOW)).toThrowError(/不能为空/);
    expect(() => addChatMessage(room, 'p0', '宝'.repeat(181), NOW)).toThrowError(/180/);
    expect(() => addChatMessage(room, 'nobody', 'hi', NOW)).toThrowError(GameError);
    const next = addChatMessage(room, 'p0', '  今晚手气不错  ', NOW);
    expect(next.chats).toHaveLength(1);
    expect(next.chats[0].text).toBe('今晚手气不错');
    expect(next.chats[0].name).toBe('玩家一');
  });
});
