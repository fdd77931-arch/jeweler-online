export const GEM_COLORS = ['white', 'blue', 'green', 'red', 'black'] as const;
export type GemColor = (typeof GEM_COLORS)[number];

export const TOKEN_COLORS = [...GEM_COLORS, 'gold'] as const;
export type TokenColor = (typeof TOKEN_COLORS)[number];

export type GemCounts = Partial<Record<GemColor, number>>;
export type GemRecord = Record<GemColor, number>;
export type TokenRecord = Record<TokenColor, number>;

export interface Card {
  id: string;
  tier: 1 | 2 | 3;
  points: number;
  bonus: GemColor;
  cost: GemCounts;
}

export interface Noble {
  id: string;
  points: number;
  requirement: GemCounts;
}

export type Phase = 'waiting' | 'playing' | 'finished';

export interface Avatar {
  id: string;
  name: string;
  initial: string;
}

export interface Player {
  id: string;
  name: string;
  avatar: string;
  isBot: boolean;
  seat: number;
  tokens: TokenRecord;
  bonuses: GemRecord;
  purchased: Card[];
  reserved: Card[];
  nobles: Noble[];
}

export interface RoomConfig {
  maxPlayers: 2 | 3 | 4;
  turnSeconds: number;
  isPublic: boolean;
}

export type Pending =
  | { type: 'discard'; playerId: string; count: number }
  | { type: 'noble'; playerId: string; choices: string[] };

export interface LogEntry {
  id: string;
  at: number;
  kind: 'action' | 'system' | 'round' | 'final';
  text: string;
  playerId?: string;
}

export interface ChatMessage {
  id: string;
  at: number;
  playerId: string;
  name: string;
  avatar: string;
  text: string;
}

export interface Endgame {
  playerId: string;
  turnIndex: number;
}

export interface ScoreRow {
  playerId: string;
  name: string;
  avatar: string;
  isBot: boolean;
  score: number;
  cardCount: number;
  nobleCount: number;
}

export interface Room {
  id: string;
  title: string;
  hostId: string;
  phase: Phase;
  config: RoomConfig;
  players: Player[];
  round: number;
  turn: number;
  bank: TokenRecord;
  market: Record<1 | 2 | 3, Card[]>;
  decks: Record<1 | 2 | 3, Card[]>;
  nobles: Noble[];
  turnStartedAt: number | null;
  turnDeadline: number | null;
  botActAt: number | null;
  pending: Pending | null;
  endgame: Endgame | null;
  winners: string[];
  finalScores: ScoreRow[];
  logs: LogEntry[];
  chats: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  version: number;
}

export interface PlayerView {
  id: string;
  name: string;
  avatar: string;
  isBot: boolean;
  isHost: boolean;
  connected: boolean;
  seat: number;
  tokens: TokenRecord;
  bonuses: GemRecord;
  purchased: Card[];
  reserved: Card[];
  reservedCount: number;
  nobles: Noble[];
  score: number;
}

export interface GameView {
  id: string;
  title: string;
  hostId: string;
  phase: Phase;
  config: RoomConfig;
  players: PlayerView[];
  round: number;
  turn: number;
  bank: TokenRecord;
  market: Record<1 | 2 | 3, Card[]>;
  deckCounts: Record<1 | 2 | 3, number>;
  nobles: Noble[];
  turnStartedAt: number | null;
  turnDeadline: number | null;
  pending: Pending | null;
  endgame: Endgame | null;
  winners: string[];
  finalScores: ScoreRow[];
  logs: LogEntry[];
  chats: ChatMessage[];
  version: number;
  serverNow: number;
}

export type GameAction =
  | { type: 'take'; tokens: GemCounts }
  | { type: 'reserve'; tier: 1 | 2 | 3; cardId?: string | null }
  | { type: 'buy'; cardId: string; source: 'market' | 'reserved' }
  | { type: 'discard'; tokens: Partial<Record<TokenColor, number>> }
  | { type: 'noble'; nobleId: string };

export type ClientMessage =
  | { type: 'auth'; playerId: string; token: string }
  | { type: 'action'; action: GameAction }
  | { type: 'chat'; text: string }
  | { type: 'leave' }
  | { type: 'kick'; playerId: string }
  | { type: 'add-bot' }
  | { type: 'start' }
  | { type: 'rematch' }
  | { type: 'ping' };

export type ServerMessage =
  | { type: 'auth-ok'; playerId: string }
  | { type: 'auth-failed'; message: string }
  | { type: 'auth-required' }
  | { type: 'state'; state: GameView; you: string; serverNow: number }
  | { type: 'error'; message: string; code?: string }
  | { type: 'left'; message?: string }
  | { type: 'pong' };

export interface RoomSummary {
  id: string;
  title: string;
  hostName: string;
  playerCount: number;
  maxPlayers: 2 | 3 | 4;
  turnSeconds: number;
  createdAt: number;
  updatedAt: number;
}

export interface SessionInfo {
  roomId: string;
  playerId: string;
  token: string;
  name: string;
  roomTitle?: string;
}

export interface ApiError {
  error: string;
  code?: string;
}
