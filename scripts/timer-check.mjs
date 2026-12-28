// Integration check for server-side turn clocks and automatic skipping.
// Usage: BASE_URL=http://127.0.0.1:8787 node scripts/timer-check.mjs
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
const WS_BASE = BASE.replace(/^http/, 'ws');
const TURN_SECONDS = 30;

async function api(path, init) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`);
  return data;
}

function connect(session) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`${WS_BASE}/api/ws?room=${session.roomId}`);
    let lastState = null;
    const waiters = new Set();
    const failTimer = setTimeout(() => reject(new Error('WebSocket auth timeout')), 8000);
    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'auth', playerId: session.playerId, token: session.token }));
    };
    socket.onmessage = (event) => {
      const message = JSON.parse(String(event.data));
      if (message.type === 'auth-ok') {
        clearTimeout(failTimer);
        resolve(client);
      } else if (message.type === 'auth-failed') {
        clearTimeout(failTimer);
        reject(new Error(message.message));
      } else if (message.type === 'state') {
        lastState = message.state;
        for (const waiter of [...waiters]) {
          if (waiter.predicate(lastState)) {
            waiters.delete(waiter);
            clearTimeout(waiter.timer);
            waiter.resolve(lastState);
          }
        }
      } else if (message.type === 'error') {
        console.error('Server error:', message.message);
      }
    };
    socket.onerror = () => {
      clearTimeout(failTimer);
      reject(new Error('WebSocket connection failed'));
    };
    const client = {
      socket,
      get state() {
        return lastState;
      },
      send(message) {
        socket.send(JSON.stringify(message));
      },
      waitFor(predicate, timeoutMs, label) {
        if (lastState && predicate(lastState)) return Promise.resolve(lastState);
        return new Promise((resolveWait, rejectWait) => {
          const waiter = { predicate, resolve: resolveWait };
          waiter.timer = setTimeout(() => {
            waiters.delete(waiter);
            rejectWait(new Error(`Timed out waiting for ${label}`));
          }, timeoutMs);
          waiters.add(waiter);
        });
      },
      close() {
        socket.close();
      },
    };
  });
}

const hostName = `计时东家${Date.now() % 10000}`;
const host = await api('/api/rooms', {
  method: 'POST',
  body: JSON.stringify({
    hostName,
    title: '回合计时验收',
    maxPlayers: 2,
    turnSeconds: TURN_SECONDS,
    isPublic: false,
  }),
});
const guest = await api(`/api/rooms/${host.roomId}/join`, {
  method: 'POST',
  body: JSON.stringify({ playerName: '计时宾客' }),
});
const sockets = [await connect(host), await connect(guest)];
const hostSocket = sockets[0];
const guestSocket = sockets[1];
try {
  await hostSocket.waitFor((state) => state.phase === 'waiting' && state.players.length === 2, 5000, 'lobby');
  hostSocket.send({ type: 'start' });
  let state = await hostSocket.waitFor((value) => value.phase === 'playing', 5000, 'game start');
  const firstId = state.players[state.turn].id;
  const first = firstId === host.playerId ? hostSocket : guestSocket;
  const second = firstId === host.playerId ? guestSocket : hostSocket;
  const beforeActions = state.logs.length;
  first.send({ type: 'action', action: { type: 'take', tokens: { white: 1, blue: 1, green: 1 } } });
  state = await second.waitFor(
    (value) =>
      value.phase === 'playing' &&
      value.players[value.turn].id !== firstId &&
      value.logs.some((log) => log.text.includes('拿取了')),
    5000,
    'first action',
  );
  const idleId = state.players[state.turn].id;
  const idleName = state.players[state.turn].name;
  console.log(`Turn passed to ${idleName}; leaving them idle for ${TURN_SECONDS + 3}s…`);
  const skipped = await second.waitFor(
    (value) =>
      value.phase === 'playing' &&
      value.logs.slice(beforeActions).some((log) => log.text.includes(`${idleName} 思考超时`)) &&
      value.players[value.turn].id !== idleId,
    (TURN_SECONDS + 6) * 1000,
    'timeout skip',
  );
  console.log(`PASS: ${skipped.logs.at(-1).text}`);
} finally {
  for (const client of sockets) client.close();
}
