import {
  addChatMessage,
  applyAction,
  createWaitingRoom,
  joinWaitingRoom,
  playerScore,
  startGame,
} from '../shared/engine';
import type { Card, GameAction, Player, Room } from '../shared/types';

export const NOW = 1_760_000_000_000;

export function seededRng(seed = 2026): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export interface LobbyOptions {
  players?: number;
  maxPlayers?: number;
  turnSeconds?: number;
  isPublic?: boolean;
  seed?: number;
}

export function makeLobby(options: LobbyOptions = {}): Room {
  const players = options.players ?? 3;
  let room = createWaitingRoom({
    id: 'ABCDE',
    title: '测试牌局',
    hostId: 'p0',
    hostName: '玩家一',
    maxPlayers: options.maxPlayers ?? 4,
    turnSeconds: options.turnSeconds ?? 60,
    isPublic: options.isPublic ?? true,
    now: NOW,
  });
  for (let i = 1; i < players; i += 1) {
    room = joinWaitingRoom(room, {
      playerId: `p${i}`,
      name: `玩家${i + 1}`,
      now: NOW + i,
    });
  }
  return room;
}

export function makeGame(options: LobbyOptions = {}): Room {
  const lobby = makeLobby(options);
  return startGame(lobby, 'p0', NOW + 100, seededRng(options.seed));
}

export function forceTurn(room: Room, index: number, now = NOW + 1_000): Room {
  room.turn = index;
  room.turnStartedAt = now;
  room.turnDeadline = now + room.config.turnSeconds * 1000;
  room.botActAt = room.players[index].isBot ? now + 1_050 : null;
  room.pending = null;
  return room;
}

export function actor(room: Room): Player {
  return room.players[room.turn];
}

export function currentId(room: Room): string {
  return actor(room).id;
}

export function resetTokens(room: Room, playerIndex: number, tokens: Partial<Player['tokens']>): void {
  room.players[playerIndex].tokens = {
    white: 0,
    blue: 0,
    green: 0,
    red: 0,
    black: 0,
    gold: 0,
    ...tokens,
  };
}

export function marketCard(room: Room, card: Card): Card {
  room.market[card.tier] = [card];
  return card;
}

export function makeCard(tier: 1 | 2 | 3, id: string, points: number, bonus: Card['bonus'], cost: Card['cost'] = {}): Card {
  return { id, tier, points, bonus, cost };
}

export function act(room: Room, action: GameAction, now = NOW + 5_000): Room {
  return applyAction(room, currentId(room), action, now);
}

export function scoreOf(room: Room, playerId: string): number {
  return playerScore(room.players.find((player) => player.id === playerId)!);
}

export function addChat(room: Room, playerId: string, text: string): Room {
  return addChatMessage(room, playerId, text, NOW + 10_000);
}
