import type { RoomSummary, SessionInfo } from '@shared/types';

export class ApiRequestError extends Error {
  code?: string;
  status: number;

  constructor(message: string, code: string | undefined, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers: {
        ...(init?.body ? { 'content-type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiRequestError('无法连接到牌桌服务，请检查网络后重试', 'NETWORK', 0);
  }
  let payload: unknown = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }
  if (!response.ok) {
    const data = (payload ?? {}) as { error?: string; code?: string };
    throw new ApiRequestError(data.error ?? '服务暂时不可用，请稍后再试', data.code, response.status);
  }
  return payload as T;
}

export interface CreateRoomInput {
  hostName: string;
  title?: string;
  maxPlayers: number;
  turnSeconds: number;
  isPublic: boolean;
}

export interface RoomPreview {
  roomId: string;
  roomTitle: string;
  hostName: string;
  phase: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  turnSeconds: number;
  isPublic: boolean;
}

export function fetchRooms(): Promise<{ rooms: RoomSummary[] }> {
  return request('/api/rooms', { cache: 'no-store' });
}

export function createRoom(input: CreateRoomInput): Promise<SessionInfo> {
  return request('/api/rooms', { method: 'POST', body: JSON.stringify(input) });
}

export function joinRoom(roomId: string, playerName: string): Promise<SessionInfo> {
  return request(`/api/rooms/${encodeURIComponent(roomId)}/join`, {
    method: 'POST',
    body: JSON.stringify({ playerName }),
  });
}

export function previewRoom(roomId: string): Promise<RoomPreview> {
  return request(`/api/rooms/${encodeURIComponent(roomId)}/preview`, { cache: 'no-store' });
}
