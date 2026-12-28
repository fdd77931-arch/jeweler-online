import type { SessionInfo } from '@shared/types';

const ROOM_PREFIX = 'maisonjade.session.';
const LAST_ROOM_KEY = 'maisonjade.lastRoom';
const NAME_KEY = 'maisonjade.playerName';
const PREFS_KEY = 'maisonjade.preferences';

export interface Preferences {
  sound: boolean;
  motion: boolean;
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable in private mode. The game still works.
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore.
  }
}

export function getSession(roomId: string): SessionInfo | null {
  const raw = read(`${ROOM_PREFIX}${roomId.toUpperCase()}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SessionInfo;
    if (!parsed.playerId || !parsed.token || parsed.roomId !== roomId.toUpperCase()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSession(session: SessionInfo): void {
  const normalized = { ...session, roomId: session.roomId.toUpperCase() };
  write(`${ROOM_PREFIX}${normalized.roomId}`, JSON.stringify(normalized));
  write(LAST_ROOM_KEY, normalized.roomId);
  if (normalized.name) write(NAME_KEY, normalized.name);
}

export function clearSession(roomId: string): void {
  const id = roomId.toUpperCase();
  remove(`${ROOM_PREFIX}${id}`);
  if (read(LAST_ROOM_KEY) === id) remove(LAST_ROOM_KEY);
}

export function getLastSession(): SessionInfo | null {
  const id = read(LAST_ROOM_KEY);
  return id ? getSession(id) : null;
}

export function getPlayerName(): string {
  return read(NAME_KEY) ?? '';
}

export function rememberPlayerName(name: string): void {
  write(NAME_KEY, name);
}

export function getPreferences(): Preferences {
  const raw = read(PREFS_KEY);
  if (raw) {
    try {
      const value = JSON.parse(raw) as Partial<Preferences>;
      return {
        sound: value.sound !== false,
        motion: value.motion !== false,
      };
    } catch {
      // Use defaults.
    }
  }
  return { sound: true, motion: true };
}

export function savePreferences(value: Preferences): void {
  write(PREFS_KEY, JSON.stringify(value));
}
