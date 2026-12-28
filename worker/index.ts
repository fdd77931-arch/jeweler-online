import { DurableObject } from 'cloudflare:workers';
import {
  GameError,
  addBotToRoom,
  addChatMessage,
  applyAction,
  autoPendingAction,
  buildView,
  createWaitingRoom,
  joinWaitingRoom,
  kickWaitingPlayer,
  leaveWaitingRoom,
  makeRoomId,
  rematch,
  roomSummary,
  skipTurnOnTimeout,
  startGame,
} from '../shared/engine';
import { chooseBotAction } from '../shared/bot';
import type {
  ClientMessage,
  GameAction,
  Room,
  RoomSummary,
  ServerMessage,
} from '../shared/types';

interface Env {
  GAME_ROOM: DurableObjectNamespace;
  LOBBY: DurableObjectNamespace;
  ASSETS: Fetcher;
}

const WAITING_TTL_MS = 30 * 60 * 1000;
const FINISHED_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_BODY_BYTES = 16_384;
const CHAT_COOLDOWN_MS = 550;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function apiError(error: unknown): Response {
  if (error instanceof GameError) {
    return json({ error: error.message, code: error.code }, 400);
  }
  console.error('Unexpected game error', error);
  return json({ error: '服务暂时不可用，请稍后再试' }, 500);
}

async function readJson<T>(request: Request): Promise<T> {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new GameError('请求内容过长', 'BODY_TOO_LARGE');
  try {
    return JSON.parse(text || '{}') as T;
  } catch {
    throw new GameError('请求格式不正确', 'INVALID_JSON');
  }
}

function isRoomCode(value: string): boolean {
  return /^[A-Z0-9]{5}$/.test(value);
}

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function roomPath(request: Request): string {
  return new URL(request.url).pathname;
}

// ---------------------------------------------------------------------------
// Lobby: a tiny SQLite-backed directory of public waiting rooms.
// ---------------------------------------------------------------------------

export class Lobby extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `);
  }

  private async upsert(summary: RoomSummary): Promise<void> {
    this.ctx.storage.sql.exec(
      `INSERT INTO rooms (id, data, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
      summary.id,
      JSON.stringify(summary),
      summary.updatedAt,
    );
  }

  private async remove(id: string): Promise<void> {
    this.ctx.storage.sql.exec('DELETE FROM rooms WHERE id = ?', id);
  }

  private async list(): Promise<RoomSummary[]> {
    const rows = this.ctx.storage.sql
      .exec('SELECT data FROM rooms ORDER BY updated_at DESC LIMIT 50')
      .toArray() as { data: string }[];
    const cutoff = Date.now() - 12 * 60 * 60 * 1000;
    return rows
      .map((row) => JSON.parse(row.data) as RoomSummary)
      .filter((summary) => summary.updatedAt >= cutoff);
  }

  async fetch(request: Request): Promise<Response> {
    const path = roomPath(request);
    try {
      if (path === '/upsert' && request.method === 'POST') {
        const summary = await readJson<RoomSummary>(request);
        await this.upsert(summary);
        return json({ ok: true });
      }
      if (path === '/remove' && request.method === 'POST') {
        const body = await readJson<{ id?: string }>(request);
        if (body.id) await this.remove(body.id);
        return json({ ok: true });
      }
      if (path === '/list' && request.method === 'GET') {
        return json({ rooms: await this.list() });
      }
      return json({ error: 'Not found' }, 404);
    } catch (error) {
      return apiError(error);
    }
  }
}

// ---------------------------------------------------------------------------
// GameRoom: one isolated, persistent authority for each table.
// ---------------------------------------------------------------------------

export class GameRoom extends DurableObject<Env> {
  private room: Room | null = null;
  private sessions: Record<string, string> = {};
  private lastChatAt: Record<string, number> = {};

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<Room>('room')) ?? null;
      this.sessions = (await ctx.storage.get<Record<string, string>>('sessions')) ?? {};
    });
  }

  private async persist(): Promise<void> {
    await this.ctx.storage.put('sessions', this.sessions);
    if (this.room) await this.ctx.storage.put('room', this.room);
  }

  private lobbyStub() {
    return this.env.LOBBY.get(this.env.LOBBY.idFromName('global'));
  }

  private async updateLobby(): Promise<void> {
    try {
      if (this.room && this.room.config.isPublic && this.room.phase === 'waiting') {
        await this.lobbyStub().fetch('https://lobby.internal/upsert', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(roomSummary(this.room)),
        });
      } else if (this.room) {
        await this.removeLobby(this.room.id);
      }
    } catch (error) {
      console.error('Unable to update lobby', error);
    }
  }

  private async removeLobby(id: string): Promise<void> {
    try {
      await this.lobbyStub().fetch('https://lobby.internal/remove', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id }),
      });
    } catch (error) {
      console.error('Unable to remove lobby entry', error);
    }
  }

  private async destroyRoom(): Promise<void> {
    const id = this.room?.id;
    if (id) await this.removeLobby(id);
    for (const socket of this.ctx.getWebSockets()) {
      try {
        this.send(socket, { type: 'left', message: '牌局已关闭' });
        socket.close(4004, '牌局已关闭');
      } catch {
        // The socket may already be closing.
      }
    }
    await this.ctx.storage.deleteAll();
    this.room = null;
    this.sessions = {};
  }

  private connectedPlayerIds(): Set<string> {
    const connected = new Set<string>();
    if (!this.room) return connected;
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as { playerId?: string | null } | null;
      const playerId = attachment?.playerId;
      if (playerId && this.room.players.some((player) => player.id === playerId)) {
        connected.add(playerId);
      }
    }
    return connected;
  }

  private send(socket: WebSocket, message: ServerMessage): void {
    try {
      socket.send(JSON.stringify(message));
    } catch (error) {
      console.error('WebSocket send failed', error);
    }
  }

  private broadcastState(): void {
    if (!this.room) return;
    const now = Date.now();
    const connected = this.connectedPlayerIds();
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as { playerId?: string | null } | null;
      const playerId = attachment?.playerId;
      if (!playerId || !this.room.players.some((player) => player.id === playerId)) continue;
      const view = buildView(this.room, playerId, connected, now);
      this.send(socket, { type: 'state', state: view, you: playerId, serverNow: now });
    }
  }

  private sendError(socket: WebSocket, error: unknown): void {
    if (error instanceof GameError) {
      this.send(socket, { type: 'error', message: error.message, code: error.code });
    } else {
      console.error('Unexpected action error', error);
      this.send(socket, { type: 'error', message: '操作失败，请稍后再试' });
    }
  }

  private async ensureAlarm(): Promise<void> {
    if (!this.room) {
      await this.ctx.storage.deleteAlarm();
      return;
    }
    const now = Date.now();
    let wakeAt: number;
    if (this.room.phase === 'waiting') {
      wakeAt = now + WAITING_TTL_MS;
    } else if (this.room.phase === 'finished') {
      wakeAt = now + FINISHED_TTL_MS;
    } else {
      const player = this.room.players[this.room.turn];
      wakeAt = this.room.turnDeadline ?? now + 60_000;
      if (player?.isBot) {
        wakeAt = Math.min(wakeAt, this.room.botActAt ?? now);
      }
    }
    await this.ctx.storage.setAlarm(Math.max(now + 50, wakeAt));
  }

  private async abandonIfIdle(ttl: number): Promise<void> {
    if (!this.room) return;
    const connected = this.connectedPlayerIds();
    if (connected.size > 0 || Date.now() < this.room.updatedAt + ttl) {
      await this.ensureAlarm();
      return;
    }
    await this.destroyRoom();
  }

  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    if (room.phase === 'waiting') {
      await this.abandonIfIdle(WAITING_TTL_MS);
      return;
    }
    if (room.phase === 'finished') {
      await this.abandonIfIdle(FINISHED_TTL_MS);
      return;
    }

    const now = Date.now();
    const player = room.players[room.turn];
    try {
      if (player?.isBot) {
        const due = room.botActAt ?? now;
        if (now < due) {
          await this.ensureAlarm();
          return;
        }
        if (room.pending) {
          this.room = applyAction(room, player.id, autoPendingAction(room), now);
        } else {
          const action = chooseBotAction(room);
          this.room = action ? applyAction(room, player.id, action, now) : skipTurnOnTimeout(room, now);
        }
      } else if (room.turnDeadline !== null && now >= room.turnDeadline) {
        if (room.pending) {
          this.room = applyAction(room, player.id, autoPendingAction(room), now);
        } else {
          this.room = skipTurnOnTimeout(room, now);
        }
        if (this.room.pending) {
          // This branch is not expected for timeout resolution, but never leave
          // a timed-out human waiting on a hidden decision.
          this.room = applyAction(this.room, player.id, autoPendingAction(this.room), now);
        }
      } else {
        await this.ensureAlarm();
        return;
      }
      await this.persist();
      if (this.room?.phase === 'finished') await this.updateLobby();
      this.broadcastState();
      await this.ensureAlarm();
    } catch (error) {
      console.error('Alarm processing failed', error);
      await this.ensureAlarm();
    }
  }

  private async handleAuth(socket: WebSocket, message: { playerId?: string; token?: string }): Promise<void> {
    if (!this.room) {
      this.send(socket, { type: 'auth-failed', message: '牌局不存在或已关闭' });
      socket.close(4004, 'Room not found');
      return;
    }
    const playerId = String(message.playerId ?? '');
    const token = String(message.token ?? '');
    const expected = this.sessions[playerId];
    const exists = this.room.players.some((player) => player.id === playerId);
    if (!expected || !exists || expected !== token) {
      this.send(socket, { type: 'auth-failed', message: '座位凭证已失效，请重新加入牌局' });
      socket.close(4003, 'Invalid session');
      return;
    }
    for (const other of this.ctx.getWebSockets()) {
      if (other === socket) continue;
      const attachment = other.deserializeAttachment() as { playerId?: string | null } | null;
      if (attachment?.playerId === playerId) {
        this.send(other, { type: 'left', message: '你已在另一个窗口进入牌局' });
        other.close(4001, 'Replaced by newer connection');
      }
    }
    socket.serializeAttachment({ playerId });
    this.send(socket, { type: 'auth-ok', playerId });
    // A new socket changes the public "connected" flags for everyone at the
    // table, not just for this player. Broadcast so a host waiting in the
    // lobby immediately sees their guest arrive (and later go offline).
    this.broadcastState();
    await this.ensureAlarm();
  }

  private async handleAction(playerId: string, action: GameAction, socket: WebSocket): Promise<void> {
    if (!this.room) throw new GameError('牌局不存在或已关闭', 'ROOM_NOT_FOUND');
    const before = this.room.phase;
    this.room = applyAction(this.room, playerId, action, Date.now());
    await this.persist();
    if (before === 'playing' && this.room.phase === 'finished') await this.updateLobby();
    this.broadcastState();
    await this.ensureAlarm();
  }

  private async handleStart(socket: WebSocket, playerId: string): Promise<void> {
    if (!this.room) throw new GameError('牌局不存在或已关闭', 'ROOM_NOT_FOUND');
    this.room = startGame(this.room, playerId, Date.now());
    await this.persist();
    await this.updateLobby();
    this.broadcastState();
    await this.ensureAlarm();
  }

  private async handleRematch(playerId: string): Promise<void> {
    if (!this.room) throw new GameError('牌局不存在或已关闭', 'ROOM_NOT_FOUND');
    this.room = rematch(this.room, playerId, Date.now());
    await this.persist();
    await this.updateLobby();
    this.broadcastState();
    await this.ensureAlarm();
  }

  private async handleAddBot(playerId: string): Promise<void> {
    if (!this.room) throw new GameError('牌局不存在或已关闭', 'ROOM_NOT_FOUND');
    this.room = addBotToRoom(this.room, playerId, Date.now());
    await this.persist();
    await this.updateLobby();
    this.broadcastState();
    await this.ensureAlarm();
  }

  private async closeKickedPlayer(room: Room, playerId: string, message: string): Promise<void> {
    delete this.sessions[playerId];
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = socket.deserializeAttachment() as { playerId?: string | null } | null;
      if (attachment?.playerId === playerId) {
        this.send(socket, { type: 'left', message });
        socket.close(4003, 'Removed from room');
      }
    }
  }

  private async handleKick(playerId: string, targetId: string): Promise<void> {
    if (!this.room) throw new GameError('牌局不存在或已关闭', 'ROOM_NOT_FOUND');
    const target = this.room.players.find((player) => player.id === targetId);
    this.room = kickWaitingPlayer(this.room, playerId, targetId, Date.now());
    await this.closeKickedPlayer(this.room, targetId, `${target?.name ?? '玩家'} 已被房主移出牌局`);
    await this.persist();
    await this.updateLobby();
    this.broadcastState();
    await this.ensureAlarm();
  }

  private async handleLeave(socket: WebSocket, playerId: string): Promise<void> {
    if (!this.room) {
      this.send(socket, { type: 'left', message: '牌局已关闭' });
      socket.close(4004, 'Room not found');
      return;
    }
    if (this.room.phase !== 'waiting') {
      this.send(socket, { type: 'left', message: '已离开牌局，座位会为你保留' });
      socket.close(4000, 'Left voluntarily');
      await this.ensureAlarm();
      return;
    }
    this.room = leaveWaitingRoom(this.room, playerId, Date.now());
    delete this.sessions[playerId];
    const humans = this.room.players.filter((player) => !player.isBot);
    if (this.room.players.length === 0 || humans.length === 0) {
      await this.destroyRoom();
      return;
    }
    this.send(socket, { type: 'left', message: '你已离开牌局' });
    socket.close(4004, 'Left lobby');
    await this.persist();
    await this.updateLobby();
    this.broadcastState();
    await this.ensureAlarm();
  }

  private async handleChat(playerId: string, rawText: string): Promise<void> {
    if (!this.room) throw new GameError('牌局不存在或已关闭', 'ROOM_NOT_FOUND');
    const now = Date.now();
    if (now - (this.lastChatAt[playerId] ?? 0) < CHAT_COOLDOWN_MS) {
      throw new GameError('消息发得太快啦，稍等一下', 'CHAT_RATE_LIMIT');
    }
    this.room = addChatMessage(this.room, playerId, rawText, now);
    this.lastChatAt[playerId] = now;
    await this.persist();
    this.broadcastState();
  }

  async webSocketMessage(socket: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string') return;
    let message: ClientMessage;
    try {
      message = JSON.parse(raw) as ClientMessage;
    } catch {
      return;
    }
    if (!message || typeof message !== 'object') return;

    try {
      if (message.type === 'auth') {
        await this.handleAuth(socket, message);
        return;
      }
      if (message.type === 'ping') {
        this.send(socket, { type: 'pong' });
        return;
      }
      const attachment = socket.deserializeAttachment() as { playerId?: string | null } | null;
      const playerId = attachment?.playerId;
      if (!playerId) {
        this.send(socket, { type: 'auth-required' });
        return;
      }
      switch (message.type) {
        case 'action':
          await this.handleAction(playerId, message.action, socket);
          break;
        case 'chat':
          await this.handleChat(playerId, message.text);
          break;
        case 'start':
          await this.handleStart(socket, playerId);
          break;
        case 'rematch':
          await this.handleRematch(playerId);
          break;
        case 'add-bot':
          await this.handleAddBot(playerId);
          break;
        case 'kick':
          await this.handleKick(playerId, message.playerId);
          break;
        case 'leave':
          await this.handleLeave(socket, playerId);
          break;
        default:
          this.sendError(socket, new GameError('未知的消息类型', 'UNKNOWN_MESSAGE'));
      }
    } catch (error) {
      this.sendError(socket, error);
    }
  }

  async webSocketClose(socket: WebSocket, code: number, reason: string, wasClean: boolean): Promise<void> {
    if (this.room) {
      try {
        await this.ensureAlarm();
        // Presence is part of the table state. Without this broadcast the
        // remaining players would keep seeing a disconnected guest as online
        // until somebody happened to perform another action.
        this.broadcastState();
      } catch (error) {
        console.error('Unable to schedule cleanup', error);
      }
    }
  }

  async webSocketError(socket: WebSocket, error: unknown): Promise<void> {
    console.error('WebSocket error', error);
  }

  async fetch(request: Request): Promise<Response> {
    const path = roomPath(request);
    try {
      if (path === '/init' && request.method === 'POST') {
        if (this.room) return json({ error: '房间码已被占用', code: 'ROOM_EXISTS' }, 409);
        const body = await readJson<{
          id: string;
          title?: string;
          hostId: string;
          hostName: string;
          token: string;
          maxPlayers: number;
          turnSeconds: number;
          isPublic: boolean;
        }>(request);
        if (!isRoomCode(body.id)) throw new GameError('房间码格式不正确', 'INVALID_ROOM_CODE');
        const now = Date.now();
        this.room = createWaitingRoom({
          id: body.id,
          title: body.title,
          hostId: body.hostId,
          hostName: body.hostName,
          maxPlayers: body.maxPlayers,
          turnSeconds: body.turnSeconds,
          isPublic: body.isPublic !== false,
          now,
        });
        this.sessions = { [body.hostId]: body.token };
        await this.persist();
        await this.updateLobby();
        await this.ensureAlarm();
        return json(
          {
            roomId: body.id,
            roomTitle: this.room.title,
            playerId: body.hostId,
            token: body.token,
            name: this.room.players[0].name,
          },
          201,
        );
      }

      if (path === '/join' && request.method === 'POST') {
        if (!this.room) return json({ error: '没有找到这个房间，请检查房间码' }, 404);
        const body = await readJson<{ playerId: string; token: string; name: string }>(request);
        this.room = joinWaitingRoom(this.room, {
          playerId: body.playerId,
          name: body.name,
          now: Date.now(),
        });
        this.sessions[body.playerId] = body.token;
        await this.persist();
        await this.updateLobby();
        this.broadcastState();
        await this.ensureAlarm();
        const player = this.room.players.find((candidate) => candidate.id === body.playerId)!;
        return json(
          {
            roomId: this.room.id,
            roomTitle: this.room.title,
            playerId: body.playerId,
            token: body.token,
            name: player.name,
          },
          200,
        );
      }

      if (path === '/preview' && request.method === 'GET') {
        if (!this.room) return json({ error: '没有找到这个房间，请检查房间码' }, 404);
        const host = this.room.players.find((player) => player.id === this.room!.hostId);
        return json({
          roomId: this.room.id,
          roomTitle: this.room.title,
          hostName: host?.name ?? '房主',
          phase: this.room.phase,
          playerCount: this.room.players.length,
          maxPlayers: this.room.config.maxPlayers,
          turnSeconds: this.room.config.turnSeconds,
          isPublic: this.room.config.isPublic,
        });
      }

      if (path === '/ws') {
        if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
          return json({ error: '需要 WebSocket 连接' }, 426);
        }
        if (!this.room) return json({ error: '没有找到这个房间' }, 404);
        const pair = new WebSocketPair();
        const client = pair[0];
        const server = pair[1];
        this.ctx.acceptWebSocket(server);
        server.serializeAttachment({ playerId: null });
        return new Response(null, { status: 101, webSocket: client });
      }

      return json({ error: 'Not found' }, 404);
    } catch (error) {
      return apiError(error);
    }
  }
}

// ---------------------------------------------------------------------------
// Public edge: REST API + WebSocket hand-off + static assets.
// ---------------------------------------------------------------------------

function roomStub(env: Env, roomId: string): DurableObjectStub {
  return env.GAME_ROOM.get(env.GAME_ROOM.idFromName(roomId));
}

function lobbyStub(env: Env): DurableObjectStub {
  return env.LOBBY.get(env.LOBBY.idFromName('global'));
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  const body = await readJson<{
    hostName?: string;
    title?: string;
    maxPlayers?: number;
    turnSeconds?: number;
    isPublic?: boolean;
  }>(request);
  const playerId = `p-${crypto.randomUUID()}`;
  const token = randomToken();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const roomId = makeRoomId();
    const response = await roomStub(env, roomId).fetch('https://room.internal/init', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        id: roomId,
        title: body.title,
        hostId: playerId,
        hostName: body.hostName,
        token,
        maxPlayers: Number(body.maxPlayers ?? 4),
        turnSeconds: Number(body.turnSeconds ?? 60),
        isPublic: body.isPublic !== false,
      }),
    });
    if (response.status === 409) continue;
    if (response.ok) {
      const data = (await response.json()) as Record<string, unknown>;
      return json({ ...data, roomId }, 201);
    }
    return response;
  }
  return json({ error: '暂时无法分配房间，请稍后再试' }, 503);
}

async function joinRoom(request: Request, env: Env, roomId: string): Promise<Response> {
  const body = await readJson<{ playerName?: string }>(request);
  const playerId = `p-${crypto.randomUUID()}`;
  const token = randomToken();
  return roomStub(env, roomId).fetch('https://room.internal/join', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ playerId, token, name: body.playerName }),
  });
}

function secureAssetResponse(response: Response, html: boolean): Response {
  const secured = new Response(response.body, response);
  secured.headers.set('x-content-type-options', 'nosniff');
  secured.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  secured.headers.set('x-frame-options', 'DENY');
  secured.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  if (html) {
    secured.headers.set(
      'content-security-policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ws: wss:; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    );
  }
  return secured;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (!path.startsWith('/api/')) {
        const response = await env.ASSETS.fetch(request);
        return secureAssetResponse(
          response,
          (response.headers.get('content-type') ?? '').includes('text/html'),
        );
      }
      if (path === '/api/health' && request.method === 'GET') {
        return json({ ok: true, service: 'jeweler-online', time: Date.now() });
      }
      if (path === '/api/rooms' && request.method === 'GET') {
        const response = await lobbyStub(env).fetch('https://lobby.internal/list');
        return json(await response.json(), response.status);
      }
      if (path === '/api/rooms' && request.method === 'POST') {
        return await createRoom(request, env);
      }

      const previewMatch = /^\/api\/rooms\/([A-Za-z0-9]{5})\/preview$/.exec(path);
      if (previewMatch && request.method === 'GET') {
        const roomId = previewMatch[1].toUpperCase();
        return roomStub(env, roomId).fetch('https://room.internal/preview');
      }
      const joinMatch = /^\/api\/rooms\/([A-Za-z0-9]{5})\/join$/.exec(path);
      if (joinMatch && request.method === 'POST') {
        const roomId = joinMatch[1].toUpperCase();
        return await joinRoom(request, env, roomId);
      }
      if (path === '/api/ws' && request.method === 'GET') {
        const roomId = (url.searchParams.get('room') ?? '').toUpperCase();
        if (!isRoomCode(roomId)) return json({ error: '房间码不正确' }, 400);
        return roomStub(env, roomId).fetch(new Request('https://room.internal/ws', request));
      }
      return json({ error: '接口不存在' }, 404);
    } catch (error) {
      return apiError(error);
    }
  },
};
