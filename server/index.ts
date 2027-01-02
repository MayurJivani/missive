import express from 'express';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
import { existsSync } from 'node:fs';
import { Server, type Socket } from 'socket.io';
import { env } from './env.ts';
import * as R from './rooms.ts';
import * as A from './accounts.ts';
import { authRoutes } from './auth-routes.ts';
import { Throttle, clientIp } from './throttle.ts';
import { clubRoutes } from './club.ts';
import { createClubSso } from './club-sso.js';
import { createMailer } from './mail/mailer.js';
import { nextRound } from '../shared/engine.ts';
import type { Ack } from '../shared/protocol.ts';

const DATA = resolve(env.DATA_DIR, 'rooms.json');
R.load(DATA);
A.load(resolve(env.DATA_DIR, 'accounts.json'));

const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.set({
    // blob: scripts for Knock's audio worklet; inline styles because React and Motion write style attributes
    'Content-Security-Policy': "default-src 'self'; script-src 'self' blob: https://club.futile.studio; connect-src 'self' https://club.futile.studio; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  });
  next();
});
app.get('/health', (_req, res) => res.send('ok'));
const mailer = createMailer({ apiKey: env.BREVO_API_KEY, from: env.MAIL_FROM, app: 'Love Letter' });
app.use('/api/auth', authRoutes({ mailer, publicUrl: env.PUBLIC_URL, trustProxy: env.TRUST_PROXY }));
// without PUBLIC_URL (dev) Club returns to the Vite origin, which proxies /auth/club here
app.use(clubRoutes(createClubSso({ client: 'love-letter', publicUrl: env.PUBLIC_URL || 'http://localhost:5173', clubUrl: env.CLUB_URL })));
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));
const dist = resolve('dist');
if (existsSync(dist)) {
  app.use('/assets', express.static(resolve(dist, 'assets'), { immutable: true, maxAge: '1y' })); // hashed names
  app.use(express.static(dist));
  app.get('/{*path}', (req, res, next) => (extname(req.path) ? next() : res.sendFile(resolve(dist, 'index.html'))));
}
const http = createServer(app);
const io = new Server(http, { maxHttpBufferSize: 16_000 });
// Wrong codes count per address, generously: a party shares one NAT. Seat holders skip the gate,
// so a lockout never blocks a reconnect or the host.
const joinMisses = new Throttle(60, 10 * 60_000);
const creates = new Throttle(30, 10 * 60_000);
class Pending extends Error {}

function broadcast(room: R.Room) {
  room.touched = Date.now();
  for (const s of io.sockets.sockets.values())
    if (s.data.code === room.code) s.emit('state', R.stateFor(room, s.data.id));
  R.save(DATA);
}

// ---------- between rounds and at the end of a match ----------
const pauses = new Map<string, NodeJS.Timeout>();
const unpause = (code: string) => { clearTimeout(pauses.get(code)); pauses.delete(code); };

function settle(room: R.Room) {
  const g = room.game;
  if (g?.phase === 'roundOver' && !pauses.has(room.code))
    pauses.set(room.code, setTimeout(() => {
      pauses.delete(room.code);
      if (room.game !== g || g.phase !== 'roundOver') return;
      nextRound(g, R.rng);
      broadcast(room);
    }, env.ROUND_PAUSE_MS));
  if (g?.phase === 'matchOver' && !room.credited) {
    room.credited = true;
    for (const m of room.members)
      if (m.userId && g.players[m.id]) A.credit(m.userId, { won: g.matchWinners.includes(m.id), tokens: g.players[m.id].tokens });
    R.save(DATA);
  }
}
for (const room of R.rooms.values()) settle(room);

io.on('connection', (socket: Socket) => {
  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || token.length < 16 || token.length > 64) return void socket.disconnect();
  const { cookie, origin, host } = socket.handshake.headers;
  // a cross-site page can open a websocket with our cookie; it plays, but never as the account
  const session = !origin || A.sameOrigin(origin, host) ? A.parseCookies(cookie)[A.SESSION_COOKIE] : undefined;
  const account = () => A.userForSession(session);
  const who = clientIp(socket.request, env.TRUST_PROXY) ?? socket.id;
  const limit = (t: Throttle) => { if (t.retryAfter(who)) throw new Error('Too many tries. Wait a few minutes and try again.'); };

  const current = (): R.Room => {
    const room = R.rooms.get(socket.data.code);
    if (!room) throw new Error('You are not in a room.');
    return room;
  };
  /** Every handler goes through here: errors become an ack, success re-broadcasts. */
  const on = (ev: string, fn: (arg: any) => R.Room | void) =>
    socket.on(ev, (arg: unknown, ack?: Ack) => {
      const reply: Ack = typeof ack === 'function' ? ack : () => {};
      try {
        const room = fn(arg) ?? current();
        broadcast(room);
        reply({ ok: true, code: room.code });
      } catch (e) {
        reply({ ok: false, error: (e as Error).message, ...(e instanceof Pending && { pending: true }) });
      }
    });
  const enter = (room: R.Room, id: string) => seat(socket, room, id);

  on('room:create', (a) => {
    limit(creates);
    creates.fail(who);
    const u = account();
    const n = R.cleanName(a?.name) || R.cleanName(u?.name);
    if (!n) throw new Error('Choose a name first.');
    const room = R.createRoom(token, n, u?.id);
    enter(room, room.hostId);
    return room;
  });
  on('room:join', (a) => {
    const room = R.rooms.get(String(a?.code ?? '').toUpperCase().trim());
    if (!room?.members.some((m) => m.token === token)) limit(joinMisses);
    if (!room) {
      joinMisses.fail(who);
      throw new Error('No room with that code. Check the letters.');
    }
    const u = account();
    const name = R.cleanName(a?.name) || R.cleanName(u?.name);
    // a new device naming a dropped seat: the host decides, and nothing private is sent until then
    const claimed = a?.resume ? undefined : R.claimable(room, token, name, u?.id);
    if (claimed) {
      const host = room.members.find((m) => m.id === room.hostId);
      if (!host?.connected || host.id === claimed.id) throw new Error('Nobody at the table can let you back in. Use the device or account you joined with.');
      if (R.claims.has(claimed.id)) throw new Error('Someone already asked for that seat. Wait for the host.');
      const timer = setTimeout(() => endClaim(claimed.id, 'The host did not answer. Ask again.'), env.CLAIM_MS);
      R.claims.set(claimed.id, { code: room.code, token, socket: socket.id, timer });
      broadcast(room);
      throw new Pending(`Asked the host to give ${claimed.name} their seat back. Wait here.`);
    }
    const m = R.joinRoom(room, token, name, u?.id);
    enter(room, m.id);
    endClaim(m.id, 'That player is back at the table.');
    return room;
  });
  on('claim:answer', (a) => {
    const room = current();
    if (room.hostId !== socket.data.id) throw new Error('Only the host can do that.');
    const id = String(a?.id);
    const c = R.claims.get(id);
    if (c?.code !== room.code) throw new Error('That request has ended.');
    const m = room.members.find((x) => x.id === id);
    const s = io.sockets.sockets.get(c.socket);
    if (!a?.allow || !m || m.connected || !s || room.members.some((x) => x.token === c.token))
      return void endClaim(id, 'The host did not let you back in.');
    endClaim(id);
    m.token = c.token; // the old device's token no longer opens this seat
    m.connected = true;
    seat(s, room, m.id);
  });
  on('room:leave', () => {
    const room = current();
    R.leaveRoom(room, socket.data.id);
    socket.data.code = null;
    socket.emit('left');
    return room;
  });
  on('room:ready', (ready) => {
    const m = current().members.find((x) => x.id === socket.data.id);
    if (!m) throw new Error('You are not in a room.');
    m.ready = !!ready;
  });
  on('room:start', () => R.startGame(current(), socket.data.id));
  on('room:lobby', () => {
    const room = current();
    R.backToLobby(room, socket.data.id);
    unpause(room.code);
  });
  on('room:rematch', () => {
    const room = current();
    R.rematch(room, socket.data.id);
    unpause(room.code);
  });
  // Node runs one handler at a time and every play carries the turn number, so a doubled emit
  // finds the turn already moved on and is refused.
  on('game:act', (a) => {
    const room = current();
    R.act(room, socket.data.id, String(a?.action), a?.arg);
    settle(room);
  });

  socket.on('disconnect', () => {
    for (const [id, c] of R.claims) if (c.socket === socket.id) endClaim(id);
    away(socket.data.code, socket.data.id);
  });
});

/** Puts a socket in a seat. */
function seat(socket: Socket, room: R.Room, id: string) {
  const { code: was, id: wasId } = socket.data;
  socket.data.code = room.code; // set before kicking, or the kicked socket's disconnect empties this seat
  socket.data.id = id;
  for (const s of io.sockets.sockets.values()) // one live socket per seat
    if (s.id !== socket.id && s.data.code === room.code && s.data.id === id) s.disconnect();
  if (was && (was !== room.code || wasId !== id)) away(was, wasId);
}

/** Ends a pending seat claim; the requester hears `no` when given. */
function endClaim(seatId: string, no?: string) {
  const c = R.claims.get(seatId);
  if (!c) return;
  clearTimeout(c.timer);
  R.claims.delete(seatId);
  if (no) io.sockets.sockets.get(c.socket)?.emit('claim:no', no);
  const room = R.rooms.get(c.code);
  if (room) broadcast(room); // the host's prompt goes away
}

/** A seat lost its socket (closed, or that socket moved to another room). */
function away(code: string, id: string) {
  const room = R.rooms.get(code);
  const m = room?.members.find((x) => x.id === id);
  if (!room || !m) return;
  const stillHere = [...io.sockets.sockets.values()].some((s) => s.data.code === room.code && s.data.id === m.id);
  if (stillHere) return;
  m.connected = false;
  broadcast(room);
  setTimeout(() => {
    if (m.connected) return;
    if (!room.game) R.leaveRoom(room, m.id); // stale lobby seats would block the start
    else R.passHost(room);
    if (!room.members.includes(m)) endClaim(m.id, 'That seat has closed.');
    if (room.members.length) broadcast(room);
    else { R.rooms.delete(room.code); unpause(room.code); }
  }, env.HOST_GRACE_MS);
}

setInterval(() => R.sweep(6 * 3600_000), 600_000).unref();
http.listen(env.PORT, () => console.log(`love letter server on :${env.PORT}`));
