import { reactive } from 'vue';
import type {
  ClientMessage,
  GameAction,
  GameView,
  ServerMessage,
  SessionInfo,
} from '@shared/types';
import { playSound, setSoundEnabled } from './audio';
import { clearSession, getPreferences, savePreferences, type Preferences } from './storage';
import { notify } from './toast';

export const preferences = reactive<Preferences>(getPreferences());
setSoundEnabled(preferences.sound);

export interface ConnectionState {
  roomCode: string;
  session: SessionInfo | null;
  state: GameView | null;
  you: string;
  connected: boolean;
  connecting: boolean;
  reconnecting: boolean;
  authenticated: boolean;
  replaced: boolean;
  fatal: boolean;
  fatalMessage: string;
  serverOffset: number;
  lastMessageAt: number;
}

export const connection = reactive<ConnectionState>({
  roomCode: '',
  session: null,
  state: null,
  you: '',
  connected: false,
  connecting: false,
  reconnecting: false,
  authenticated: false,
  replaced: false,
  fatal: false,
  fatalMessage: '',
  serverOffset: 0,
  lastMessageAt: 0,
});

let socket: WebSocket | null = null;
let generation = 0;
let reconnectTimer: number | null = null;
let heartbeatTimer: number | null = null;
let reconnectAttempts = 0;
let lastChatSeenAt = 0;
let onlineHandler: (() => void) | null = null;

export function updatePreference<K extends keyof Preferences>(key: K, value: Preferences[K]): void {
  preferences[key] = value;
  savePreferences({ ...preferences });
  if (key === 'sound') setSoundEnabled(Boolean(value));
}

function wsUrl(roomCode: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/api/ws?room=${encodeURIComponent(roomCode)}`;
}

function clearTimers(): void {
  if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
  if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
  reconnectTimer = null;
  heartbeatTimer = null;
}

function teardown(): void {
  generation += 1;
  clearTimers();
  if (socket) {
    socket.onopen = null;
    socket.onmessage = null;
    socket.onerror = null;
    socket.onclose = null;
    try {
      socket.close(1000, 'Client closed');
    } catch {
      // Already closed.
    }
  }
  socket = null;
  if (onlineHandler) {
    window.removeEventListener('online', onlineHandler);
    onlineHandler = null;
  }
}

export function detachGame(): void {
  teardown();
  connection.roomCode = '';
  connection.session = null;
  connection.state = null;
  connection.you = '';
  connection.connected = false;
  connection.connecting = false;
  connection.reconnecting = false;
  connection.authenticated = false;
  connection.replaced = false;
  connection.fatal = false;
  connection.fatalMessage = '';
  connection.serverOffset = 0;
  connection.lastMessageAt = 0;
  reconnectAttempts = 0;
  lastChatSeenAt = 0;
}

function sendRaw(message: ClientMessage): boolean {
  if (!socket || socket.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify(message));
  return true;
}

export function sendGameMessage(message: ClientMessage): boolean {
  if (!connection.authenticated) {
    notify('连接正在恢复，请稍后再试', 'warning');
    return false;
  }
  return sendRaw(message);
}

export function sendAction(action: GameAction): boolean {
  return sendGameMessage({ type: 'action', action });
}

export function sendChat(text: string): boolean {
  return sendGameMessage({ type: 'chat', text });
}

function scheduleReconnect(): void {
  if (reconnectTimer !== null) return;
  if (!connection.session || connection.fatal || connection.replaced) return;
  const delay = Math.min(6000, 450 * 2 ** Math.min(reconnectAttempts, 4));
  reconnectAttempts += 1;
  reconnectTimer = window.setTimeout(() => {
    reconnectTimer = null;
    if (!connection.session || connection.fatal || connection.replaced) return;
    openSocket();
  }, delay);
}

function handleMessage(message: ServerMessage): void {
  if (!message || typeof message !== 'object') return;
  switch (message.type) {
    case 'auth-required':
      if (connection.session) {
        sendRaw({ type: 'auth', playerId: connection.session.playerId, token: connection.session.token });
      }
      break;
    case 'auth-ok':
      connection.authenticated = true;
      connection.connecting = false;
      connection.reconnecting = false;
      connection.fatal = false;
      connection.fatalMessage = '';
      reconnectAttempts = 0;
      break;
    case 'auth-failed':
      connection.fatal = true;
      connection.fatalMessage = message.message;
      connection.connecting = false;
      connection.reconnecting = false;
      connection.authenticated = false;
      if (connection.roomCode) clearSession(connection.roomCode);
      break;
    case 'state': {
      const previous = connection.state;
      const wasChatSeen = lastChatSeenAt;
      connection.state = message.state;
      connection.you = message.you;
      connection.serverOffset = message.serverNow - Date.now();
      connection.connected = true;
      connection.connecting = false;
      connection.reconnecting = false;
      connection.fatal = false;
      connection.fatalMessage = '';
      connection.lastMessageAt = Date.now();
      reconnectAttempts = 0;
      const phase = message.state.phase;
      if (previous && previous.phase !== 'finished' && phase === 'finished') {
        playSound('win');
      } else if (
        phase === 'playing' &&
        message.state.players[message.state.turn]?.id === message.you &&
        (!previous || previous.phase !== 'playing' || previous.turn !== message.state.turn || previous.version === 0)
      ) {
        playSound('turn');
      }
      const latestChat = message.state.chats.at(-1);
      if (latestChat && latestChat.at > wasChatSeen) {
        if (wasChatSeen > 0 && latestChat.playerId !== message.you) {
          playSound('chat');
        }
        lastChatSeenAt = Math.max(wasChatSeen, ...message.state.chats.map((chat) => chat.at));
      }
      break;
    }
    case 'error':
      notify(message.message, 'error');
      playSound('error');
      break;
    case 'left':
      connection.fatalMessage = message.message ?? '';
      break;
    case 'pong':
      connection.lastMessageAt = Date.now();
      break;
  }
}

function openSocket(): void {
  if (!connection.session) return;
  if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) return;
  const thisGeneration = ++generation;
  const activeSession = connection.session;
  let ws: WebSocket;
  try {
    ws = new WebSocket(wsUrl(activeSession.roomId));
  } catch {
    scheduleReconnect();
    return;
  }
  socket = ws;
  connection.connecting = true;
  ws.onopen = () => {
    if (thisGeneration !== generation) return;
    connection.connecting = false;
    sendRaw({ type: 'auth', playerId: activeSession.playerId, token: activeSession.token });
  };
  ws.onmessage = (event) => {
    if (thisGeneration !== generation) return;
    try {
      handleMessage(JSON.parse(String(event.data)) as ServerMessage);
    } catch {
      // Ignore malformed server frames.
    }
  };
  ws.onerror = () => {
    // The close event that follows handles reconnection.
  };
  ws.onclose = (event) => {
    if (thisGeneration !== generation) return;
    if (socket === ws) socket = null;
    connection.connected = false;
    connection.authenticated = false;
    connection.connecting = false;
    if (!connection.session) return;
    if (event.code === 4001) {
      connection.replaced = true;
      connection.reconnecting = false;
      connection.fatalMessage = '这个座位已在另一个窗口打开';
      return;
    }
    if (event.code === 4003) {
      connection.fatal = true;
      connection.reconnecting = false;
      connection.fatalMessage =
        connection.fatalMessage || '你的座位凭证已失效，请重新加入牌局';
      clearSession(activeSession.roomId);
      return;
    }
    if (event.code === 4004) {
      connection.fatal = true;
      connection.reconnecting = false;
      connection.fatalMessage = connection.fatalMessage || '牌局已关闭';
      clearSession(activeSession.roomId);
      return;
    }
    if (connection.fatal) return;
    connection.reconnecting = true;
    const firstDrop = reconnectAttempts === 0;
    if (firstDrop) notify('连接中断，正在为你重连…', 'warning');
    scheduleReconnect();
  };
}

export function attachGame(session: SessionInfo): void {
  if (
    socket &&
    connection.session?.roomId === session.roomId &&
    connection.session?.playerId === session.playerId &&
    connection.session?.token === session.token &&
    (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }
  teardown();
  connection.roomCode = session.roomId.toUpperCase();
  connection.session = { ...session, roomId: session.roomId.toUpperCase() };
  connection.state = null;
  connection.you = session.playerId;
  connection.connected = false;
  connection.connecting = false;
  connection.reconnecting = false;
  connection.authenticated = false;
  connection.replaced = false;
  connection.fatal = false;
  connection.fatalMessage = '';
  connection.serverOffset = 0;
  connection.lastMessageAt = 0;
  reconnectAttempts = 0;
  lastChatSeenAt = 0;
  socket = null;
  openSocket();
  heartbeatTimer = window.setInterval(() => {
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    if (Date.now() - connection.lastMessageAt > 45_000) {
      try {
        socket.close();
      } catch {
        // The close handler reconnects.
      }
      return;
    }
    sendRaw({ type: 'ping' });
  }, 20_000);
  onlineHandler = () => {
    if (connection.session && !connection.fatal && !connection.replaced && !socket) {
      reconnectAttempts = 0;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      openSocket();
    }
  };
  window.addEventListener('online', onlineHandler);
}

/** Force a fresh socket, used after "continue in this window" on takeover. */
export function reconnectHere(): void {
  if (!connection.session) return;
  teardown();
  connection.replaced = false;
  connection.fatal = false;
  connection.fatalMessage = '';
  connection.reconnecting = false;
  socket = null;
  openSocket();
  if (!onlineHandler) {
    onlineHandler = () => {
      if (connection.session && !connection.fatal && !connection.replaced && !socket) openSocket();
    };
    window.addEventListener('online', onlineHandler);
  }
  if (heartbeatTimer === null) {
    heartbeatTimer = window.setInterval(() => {
      if (socket?.readyState === WebSocket.OPEN) sendRaw({ type: 'ping' });
    }, 20_000);
  }
}

export function manualClose(): void {
  teardown();
  connection.connected = false;
  connection.authenticated = false;
  connection.connecting = false;
  connection.reconnecting = false;
}
